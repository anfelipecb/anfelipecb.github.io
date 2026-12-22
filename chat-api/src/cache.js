// Answer caching. Groq's free tier allows ~100 requests/day per model, so
// popular first questions should never hit the model twice.
//
// 1. Precomputed answers (src/answers.generated.js, built by scripts/warm-cache.mjs)
//    ship with the API. At startup each one is re-verified against the current
//    knowledge base; any that no longer verify are dropped, so a KB edit can
//    never serve a stale figure.
// 2. A per-instance LRU with TTL catches repeats of any other first question.
// Only questions without history are cached: follow-ups depend on context.

import { normalize } from './retrieval.js';
import { verifyDraft } from './harness.js';

export function cacheKey(question) {
  return normalize(question)
    .replace(/[^a-z0-9ñ ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Keeps only precomputed answers that still verify against the given chunks. */
export function loadPrecomputed(entries, chunks) {
  const byId = new Map(chunks.map((c) => [c.id, c]));
  const map = new Map();
  for (const entry of entries) {
    const { result } = entry;
    const cited = (result.sources || []).map((s) => byId.get(s.id)).filter(Boolean);
    if (!cited.length || cited.length !== result.sources.length) continue;
    const { problems } = verifyDraft(
      { status: result.status, answer: result.answer, citations: cited.map((c) => c.id), basis: result.basis, followups: result.followups },
      cited.map((chunk) => ({ chunk })),
      entry.question,
    );
    if (problems.length) continue;
    const sources = cited.map((c) => ({ id: c.id, title: c.title, label: c.label, url: c.url }));
    map.set(cacheKey(entry.question), { ...result, sources });
  }
  return map;
}

export function createAnswerCache({ max = 200, ttlMs = 24 * 3600 * 1000, now = () => Date.now() } = {}) {
  const store = new Map();
  return {
    get(key) {
      const hit = store.get(key);
      if (!hit) return null;
      if (now() - hit.at > ttlMs) {
        store.delete(key);
        return null;
      }
      store.delete(key); // refresh LRU order
      store.set(key, hit);
      return hit.value;
    },
    set(key, value) {
      store.delete(key);
      store.set(key, { value, at: now() });
      if (store.size > max) store.delete(store.keys().next().value);
    },
    get size() {
      return store.size;
    },
  };
}

const CACHEABLE = new Set(['answered', 'partial', 'not_in_sources', 'out_of_scope']);
export const isCacheable = (result) => CACHEABLE.has(result.status) && !result.trace?.blocked;
