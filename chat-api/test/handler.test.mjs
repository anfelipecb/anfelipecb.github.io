import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHandler } from '../src/handler.js';
import { createRateLimiter } from '../src/rate-limit.js';

const ORIGIN = 'https://anfelipecb.github.io';
const GOOD = JSON.stringify({
  status: 'answered',
  answer: 'Andrés holds an MS in Computational Analysis and Public Policy from UChicago.',
  citations: ['profile-education'],
  basis: 'Education section of the CV.',
  followups: [],
});

function post(body, { origin = ORIGIN, ip = '1.2.3.4', raw } = {}) {
  return new Request('http://test/api/chat', {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin, 'x-forwarded-for': ip },
    body: raw ?? JSON.stringify(body),
  });
}

// precomputed: [] keeps these tests independent of the shipped answer cache.
const handlerWith = (opts = {}) => createHandler({ env: {}, complete: async () => GOOD, precomputed: [], ...opts });

test('answers an allowed origin with CORS headers', async () => {
  const res = await handlerWith()(post({ message: 'What is his education?' }));
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('access-control-allow-origin'), ORIGIN);
  const body = await res.json();
  assert.equal(body.status, 'answered');
  assert.equal(body.sources[0].id, 'profile-education');
});

test('preflight succeeds for allowed origins only', async () => {
  const handle = handlerWith();
  const ok = await handle(new Request('http://test/api/chat', { method: 'OPTIONS', headers: { origin: ORIGIN } }));
  assert.equal(ok.status, 204);
  assert.equal(ok.headers.get('access-control-allow-origin'), ORIGIN);
  const bad = await handle(new Request('http://test/api/chat', { method: 'OPTIONS', headers: { origin: 'https://evil.test' } }));
  assert.equal(bad.headers.get('access-control-allow-origin'), null);
});

test('rejects unknown origins, bad methods, bad JSON, and oversized bodies', async () => {
  const handle = handlerWith();
  assert.equal((await handle(post({ message: 'hi' }, { origin: 'https://evil.test' }))).status, 403);
  assert.equal((await handle(new Request('http://test/api/chat', { method: 'PUT', headers: { origin: ORIGIN } }))).status, 405);
  assert.equal((await handle(post(null, { raw: '{nope' }))).status, 400);
  assert.equal((await handle(post({ message: '' }))).status, 400);
  assert.equal((await handle(post(null, { raw: JSON.stringify({ message: 'x'.repeat(9000) }) }))).status, 413);
});

test('ALLOWED_ORIGINS env overrides the defaults', async () => {
  const handle = createHandler({ env: { ALLOWED_ORIGINS: 'https://example.org' }, complete: async () => GOOD });
  assert.equal((await handle(post({ message: 'education?' }))).status, 403);
  assert.equal((await handle(post({ message: 'education?' }, { origin: 'https://example.org' }))).status, 200);
});

test('rate limits per IP with Retry-After', async () => {
  // Distinct questions: repeats would be served from cache without touching the limiter.
  const handle = handlerWith({ rateLimiter: createRateLimiter({ perMinute: 2 }) });
  assert.equal((await handle(post({ message: 'education 1?' }))).status, 200);
  assert.equal((await handle(post({ message: 'education 2?' }))).status, 200);
  const limited = await handle(post({ message: 'education 3?' }));
  assert.equal(limited.status, 429);
  assert.equal(limited.headers.get('retry-after'), '60');
  assert.equal((await handle(post({ message: 'education 4?' }, { ip: '5.6.7.8' }))).status, 200);
});

test('returns 503 with a friendly message when no API key is configured', async () => {
  const handle = createHandler({ env: {}, precomputed: [] });
  const res = await handle(post({ message: 'What is his education?' }));
  assert.equal(res.status, 503);
  assert.match((await res.json()).error, /unavailable/);
});

test('upstream failures do not leak details', async () => {
  const handle = handlerWith({ complete: async () => { throw new Error('secret upstream detail'); } });
  const res = await handle(post({ message: 'What is his education?' }));
  assert.equal(res.status, 502);
  assert.doesNotMatch(await res.text(), /secret/);
});

test('health endpoint reports configuration without secrets', async () => {
  const res = await createHandler({ env: { GROQ_API_KEY: 'gsk_secret' } })(new Request('http://test/api/health'));
  const body = await res.json();
  assert.equal(body.ok, true);
  assert.equal(body.configured, true);
  assert.ok(body.chunks > 30);
  assert.doesNotMatch(JSON.stringify(body), /gsk_/);
});

test('rejects non-JSON content types (cross-site form posts)', async () => {
  const res = await handlerWith()(new Request('http://test/api/chat', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', origin: ORIGIN },
    body: 'message=hi',
  }));
  assert.equal(res.status, 415);
});
