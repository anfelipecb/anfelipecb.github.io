// Web-standard request handler (Request -> Response), shared by the local
// Node server and the Vercel function.

import { KNOWLEDGE } from './kb.generated.js';
import { createRetriever } from './retrieval.js';
import { validateChatRequest } from './guards.js';
import { createGroqClient, DEFAULT_MODEL, LlmError } from './llm.js';
import { answerQuestion } from './harness.js';
import { createRateLimiter } from './rate-limit.js';
import { PRECOMPUTED } from './answers.generated.js';
import { cacheKey, createAnswerCache, isCacheable, loadPrecomputed } from './cache.js';
import { createStore } from './store.js';

const DEFAULT_ORIGINS = ['https://anfelipecb.github.io', 'http://localhost:4000', 'http://127.0.0.1:4000'];
const MAX_BODY_BYTES = 8_192;

export function createHandler({ env = process.env, complete, rateLimiter, chunks = KNOWLEDGE, precomputed = PRECOMPUTED, store = createStore(env) } = {}) {
  const origins = new Set(
    (env.ALLOWED_ORIGINS ? env.ALLOWED_ORIGINS.split(',') : DEFAULT_ORIGINS).map((o) => o.trim()).filter(Boolean),
  );
  const model = env.GROQ_MODEL || DEFAULT_MODEL;
  const retrieve = createRetriever(chunks);
  const limit = rateLimiter || createRateLimiter();
  let llm = complete || null;
  const warm = loadPrecomputed(precomputed, chunks);
  const cache = createAnswerCache();

  function headers(origin) {
    const h = {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
      vary: 'Origin',
    };
    if (origin && origins.has(origin)) {
      h['access-control-allow-origin'] = origin;
      h['access-control-allow-methods'] = 'POST, OPTIONS';
      h['access-control-allow-headers'] = 'content-type';
      h['access-control-max-age'] = '600';
    }
    return h;
  }
  const json = (status, body, origin, extra = {}) =>
    new Response(JSON.stringify(body), { status, headers: { ...headers(origin), ...extra } });

  return async function handle(request) {
    const origin = request.headers.get('origin');
    const { pathname } = new URL(request.url);

    if (request.method === 'GET' && pathname.endsWith('/health')) {
      return json(200, { ok: true, model, chunks: chunks.length, precomputed: warm.size, analytics: store.enabled, configured: Boolean(llm || env.GROQ_API_KEY) }, origin);
    }
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: headers(origin) });
    if (request.method !== 'POST') return json(405, { error: 'Method not allowed.' }, origin);
    if (!origin || !origins.has(origin)) return json(403, { error: 'Origin not allowed.' }, origin);

    // JSON only: blocks cross-site HTML form posts, which cannot send application/json.
    if (!(request.headers.get('content-type') || '').includes('application/json')) {
      return json(415, { error: 'Send JSON.' }, origin);
    }
    const length = Number(request.headers.get('content-length') || 0);
    if (length > MAX_BODY_BYTES) return json(413, { error: 'Request too large.' }, origin);
    let body;
    try {
      const text = await request.text();
      if (text.length > MAX_BODY_BYTES) return json(413, { error: 'Request too large.' }, origin);
      body = JSON.parse(text);
    } catch {
      return json(400, { error: 'Invalid JSON.' }, origin);
    }
    const parsed = validateChatRequest(body);
    if (!parsed.ok) return json(400, { error: parsed.error }, origin);

    const ip = (request.headers.get('x-forwarded-for') || '').split(',')[0].trim() || request.headers.get('x-real-ip') || 'anon';
    const { message, history } = parsed.value;
    const record = (result, extra = {}) =>
      store.log({
        question: message,
        key: key || '',
        status: result.status,
        cached: result.trace?.cached || '',
        followUp: history.length > 0,
        blocked: result.trace?.blocked || '',
        model: result.trace?.model || '',
        ms: result.trace?.ms || 0,
        sources: (result.sources || []).map((s) => s.id),
        ip,
        ...extra,
      });

    // Cached first questions cost no quota and skip the rate limiter:
    // precomputed (shipped) -> memory (this instance) -> shared (Redis, all instances).
    const key = history.length ? null : cacheKey(message);
    let hit = null;
    let tier = '';
    if (key) {
      if ((hit = warm.get(key))) tier = 'precomputed';
      else if ((hit = cache.get(key))) tier = 'memory';
      else if ((hit = await store.getCached(key))) {
        tier = 'shared';
        cache.set(key, hit);
      }
    }
    if (hit) {
      const result = { ...hit, trace: { ...hit.trace, cached: tier, ms: 0 } };
      await record(result);
      return json(200, result, origin);
    }

    const gate = limit(ip);
    if (!gate.ok) {
      await record({ status: 'rate_limited' });
      return json(429, { error: 'You are asking faster than I can verify answers. Try again in a minute.' }, origin, {
        'retry-after': String(gate.retryAfter),
      });
    }

    try {
      llm ||= createGroqClient({
        apiKey: env.GROQ_API_KEY,
        model,
        fallbackModel: env.GROQ_FALLBACK_MODEL || '',
        reasoningEffort: env.GROQ_REASONING_EFFORT || 'low',
      });
      const result = await answerQuestion(parsed.value, { retrieve, complete: llm, model: llm.lastModel || model });
      if (llm.lastModel) result.trace.model = llm.lastModel;
      if (key && isCacheable(result)) {
        cache.set(key, result);
        await store.setCached(key, result);
      }
      await record(result);
      console.log(JSON.stringify({ evt: 'chat', status: result.status, retrieved: result.trace.retrieved.length, repaired: result.trace.repaired, ms: result.trace.ms }));
      return json(200, result, origin);
    } catch (err) {
      // Missing key or Groq quota exhausted -> 503 (temporary); anything else -> 502.
      const status = err instanceof LlmError && [429, 503].includes(err.status) ? 503 : 502;
      console.error(JSON.stringify({ evt: 'chat_error', status: err.status, message: String(err.message).slice(0, 200) }));
      await record({ status: status === 503 ? 'unavailable' : 'error' });
      return json(status, { error: 'The assistant is unavailable right now. You can still reach Andrés by email.' }, origin);
    }
  };
}
