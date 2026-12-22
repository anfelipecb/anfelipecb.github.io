import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHandler } from '../src/handler.js';
import { cacheKey, createAnswerCache, loadPrecomputed } from '../src/cache.js';
import { KNOWLEDGE } from '../src/kb.generated.js';
import { PRECOMPUTED } from '../src/answers.generated.js';

const ORIGIN = 'https://anfelipecb.github.io';
const GOOD = JSON.stringify({
  status: 'answered',
  answer: 'Andrés holds an MS in Computational Analysis and Public Policy from UChicago.',
  citations: ['profile-education'],
  basis: 'Education section.',
  followups: [],
});
const post = (message, history = []) =>
  new Request('http://test/api/chat', {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: ORIGIN, 'x-forwarded-for': '9.9.9.9' },
    body: JSON.stringify({ message, history }),
  });

function counting() {
  const fn = async () => { fn.calls += 1; return GOOD; };
  fn.calls = 0;
  return fn;
}

test('cache keys ignore case, accents, and punctuation', () => {
  assert.equal(cacheKey('What is his EDUCATION?!'), cacheKey('what is his education'));
  assert.equal(cacheKey('¿Qué educación tiene?'), cacheKey('que educacion tiene'));
});

test('a repeated first question is answered from memory without calling the model', async () => {
  const complete = counting();
  const handle = createHandler({ env: {}, complete, precomputed: [] });
  await handle(post('What is his education?'));
  const second = await (await handle(post('what is his education'))).json();
  assert.equal(complete.calls, 1);
  assert.equal(second.trace.cached, 'memory');
  assert.equal(second.sources[0].id, 'profile-education');
});

test('follow-ups with history are never served from cache', async () => {
  const complete = counting();
  const handle = createHandler({ env: {}, complete, precomputed: [] });
  await handle(post('What is his education?'));
  await handle(post('What is his education?', [{ role: 'user', content: 'hi' }]));
  assert.equal(complete.calls, 2);
});

test('precomputed answers are served instantly, and ones that no longer verify are dropped', async () => {
  const valid = {
    question: 'What is his education?',
    result: { status: 'answered', answer: 'He holds an MS from UChicago (June 2026).', sources: [{ id: 'profile-education' }], basis: '', followups: [], trace: {} },
  };
  const stale = {
    question: 'How many workers?',
    result: { status: 'answered', answer: 'He ran 999 workers.', sources: [{ id: 'justice-railway' }], basis: '', followups: [], trace: {} },
  };
  const missing = { question: 'Old?', result: { ...valid.result, sources: [{ id: 'deleted-chunk' }] } };
  const map = loadPrecomputed([valid, stale, missing], KNOWLEDGE);
  assert.deepEqual([...map.keys()], [cacheKey(valid.question)]);

  const complete = counting();
  const handle = createHandler({ env: {}, complete, precomputed: [valid, stale] });
  const body = await (await handle(post('what is his education?'))).json();
  assert.equal(complete.calls, 0);
  assert.equal(body.trace.cached, 'precomputed');
  assert.equal(body.sources[0].url, '/cv/');
  await handle(post('How many workers?'));
  assert.ok(complete.calls >= 1, 'stale precomputed answer must go to the model');
});

test('every shipped precomputed answer still verifies against the current knowledge base', () => {
  const map = loadPrecomputed(PRECOMPUTED, KNOWLEDGE);
  assert.equal(map.size, PRECOMPUTED.length, 'run `npm run warm-cache` after editing knowledge/');
});

test('memory cache expires and evicts least recently used', () => {
  let t = 0;
  const cache = createAnswerCache({ max: 2, ttlMs: 100, now: () => t });
  cache.set('a', 1);
  cache.set('b', 2);
  cache.get('a');
  cache.set('c', 3);
  assert.equal(cache.get('b'), null);
  assert.equal(cache.get('a'), 1);
  t = 500;
  assert.equal(cache.get('a'), null);
});
