// In-memory sliding-window limiter. Per instance only: good enough to stop a
// single visitor from draining the Groq quota, not a distributed guarantee.

export function createRateLimiter({ perMinute = 8, perDay = 80, globalPerMinute = 40, now = () => Date.now() } = {}) {
  const hits = new Map(); // key -> timestamps (ms)
  const global = [];
  const MINUTE = 60_000;
  const DAY = 86_400_000;

  return function check(key) {
    const t = now();
    while (global.length && t - global[0] > MINUTE) global.shift();
    const list = (hits.get(key) || []).filter((ts) => t - ts < DAY);
    const lastMinute = list.filter((ts) => t - ts < MINUTE).length;

    if (global.length >= globalPerMinute) return { ok: false, retryAfter: 30, reason: 'busy' };
    if (lastMinute >= perMinute) return { ok: false, retryAfter: 60, reason: 'minute' };
    if (list.length >= perDay) return { ok: false, retryAfter: 3600, reason: 'day' };

    list.push(t);
    global.push(t);
    hits.set(key, list);
    if (hits.size > 5000) hits.delete(hits.keys().next().value); // bound memory
    return { ok: true };
  };
}
