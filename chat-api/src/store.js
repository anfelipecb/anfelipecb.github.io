// Optional Redis store (Upstash REST, free tier via the Vercel Marketplace) for
//   1. usage analytics: what visitors ask, daily volume, unique visitors
//   2. a cache shared by every serverless instance (the memory cache is per instance)
// Without credentials every method is a no-op, so local dev and tests need nothing.
//
// Privacy: no raw IPs are stored. Visitors are counted with a salted, per-day
// SHA-256 hash, so the same person cannot be linked across days.

const DAY_TTL = 90 * 86400; // keep daily counters ~3 months
const LOG_MAX = 5000; // most recent events kept
const TIMEOUT_MS = 1200; // never let analytics slow an answer down

export function createStore(env = {}, { fetchImpl = fetch, now = () => new Date() } = {}) {
  const url = env.KV_REST_API_URL || env.UPSTASH_REDIS_REST_URL;
  const token = env.KV_REST_API_TOKEN || env.UPSTASH_REDIS_REST_TOKEN;
  const salt = env.ANALYTICS_SALT || token || '';
  if (!url || !token) {
    return { enabled: false, async getCached() { return null; }, async setCached() {}, async log() {} };
  }

  async function pipeline(commands) {
    try {
      const res = await fetchImpl(`${url}/pipeline`, {
        method: 'POST',
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        body: JSON.stringify(commands),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      return res.ok ? await res.json() : null;
    } catch {
      return null; // analytics and cache are best-effort
    }
  }

  async function visitorId(ip, day) {
    const bytes = new TextEncoder().encode(`${salt}|${day}|${ip}`);
    const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
    return [...new Uint8Array(digest)].slice(0, 8).map((b) => b.toString(16).padStart(2, '0')).join('');
  }

  return {
    enabled: true,

    async getCached(key) {
      const out = await pipeline([['GET', `azul:cache:${key}`]]);
      const raw = out?.[0]?.result;
      try {
        return raw ? JSON.parse(raw) : null;
      } catch {
        return null;
      }
    },

    async setCached(key, value, ttlSeconds = 86400) {
      await pipeline([['SET', `azul:cache:${key}`, JSON.stringify(value), 'EX', String(ttlSeconds)]]);
    },

    /**
     * @param {object} e
     * @param {string} e.question
     * @param {string} e.key normalized question (cache key), or '' for follow-ups
     * @param {string} e.status answered | partial | not_in_sources | out_of_scope | unverified | error | rate_limited
     * @param {string} [e.cached] precomputed | memory | shared
     * @param {string} e.ip
     */
    async log({ question, key, status, cached = '', followUp = false, blocked = '', model = '', ms = 0, sources = [], ip }) {
      const ts = now();
      const day = ts.toISOString().slice(0, 10);
      const visitor = await visitorId(ip || 'anon', day);
      const event = JSON.stringify({
        t: ts.toISOString(),
        q: String(question).slice(0, 300),
        status,
        cached,
        followUp,
        blocked,
        model,
        ms,
        sources,
        v: visitor,
      });
      await pipeline([
        ['LPUSH', 'azul:log', event],
        ['LTRIM', 'azul:log', '0', String(LOG_MAX - 1)],
        ['HINCRBY', `azul:day:${day}`, 'total', '1'],
        ['HINCRBY', `azul:day:${day}`, `status:${status}`, '1'],
        ...(cached ? [['HINCRBY', `azul:day:${day}`, `cached:${cached}`, '1']] : []),
        ['EXPIRE', `azul:day:${day}`, String(DAY_TTL)],
        ['PFADD', `azul:visitors:${day}`, visitor],
        ['EXPIRE', `azul:visitors:${day}`, String(DAY_TTL)],
        ...(key && !blocked ? [['ZINCRBY', 'azul:popular', '1', key]] : []),
      ]);
    },
  };
}
