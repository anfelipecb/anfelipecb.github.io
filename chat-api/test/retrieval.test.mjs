import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KNOWLEDGE } from '../src/kb.generated.js';
import { createRetriever, tokenize } from '../src/retrieval.js';

const retrieve = createRetriever(KNOWLEDGE);

// Golden set: recruiter question -> a passage that must be in the top 3.
const GOLDEN = [
  ['What data engineering has he done?', 'justice-railway'],
  ['How did he scrape court records at scale?', 'justice-portals'],
  ['How did the Railway workers avoid processing the same job twice?', 'justice-railway'],
  ['What AUC did PRiSMA v3 get on the holdout?', 'justice-results'],
  ['How was the Nexo bias check evaluated?', 'nexo-llm'],
  ['How does Nexo send data to SISE without an API?', 'nexo-architecture'],
  ['Does he have management experience?', 'exp-icfes'],
  ['Tell me about his role at the City of New York', 'exp-nyc'],
  ['What is his education?', 'profile-education'],
  ['How can I contact him?', 'profile-contact'],
  ['Has he won any awards?', 'roots-removals'],
  ['Kubernetes and Terraform experience?', 'devops-pipeline'],
  ['multi-agent LLM projects', 'delib-committee'],
  ['What did he do at the World Bank?', 'exp-worldbank'],
  ['satellite imagery and conflict prediction', 'conflict-ml'],
  ['Which papers has he published?', 'exp-publications'],
  ['What did he teach at UChicago?', 'exp-teaching'],
  ['OCR and NER work', 'exp-mansueto'],
  ['¿Qué experiencia tiene en ingeniería de datos?', 'justice-railway'],
  ['¿Cómo lo contacto?', 'profile-contact'],
  ['How does this chatbot avoid hallucinations?', 'profile-site-assistant'],
];

for (const [question, expected] of GOLDEN) {
  test(`retrieves ${expected} for "${question}"`, () => {
    const top = retrieve(question).slice(0, 3).map((r) => r.chunk.id);
    assert.ok(top.includes(expected), `top 3 was ${top.join(', ')}`);
  });
}

test('profile summary is always available as background', () => {
  assert.ok(retrieve('qwertyuiop').some((r) => r.chunk.id === 'profile-summary'));
});

test('follow-ups borrow context from the previous question', () => {
  const ids = retrieve('tell me more about that', { context: 'How was the Nexo bias check evaluated?' }).map((r) => r.chunk.id);
  assert.ok(ids.includes('nexo-llm'), ids.join(', '));
});

test('short aliases match whole words only', () => {
  // "ai" must not fire inside "chain"; "ci" must not fire inside "science".
  const ids = retrieve('supply chain science').map((r) => r.chunk.id);
  assert.ok(!ids.includes('nexo-llm') && !ids.includes('devops-pipeline'), ids.join(', '));
});

test('tokenizer folds accents and stems plurals consistently', () => {
  assert.deepEqual(tokenize('Ingeniería pipelines'), tokenize('ingenieria pipeline'));
  assert.deepEqual(tokenize('scrape'), tokenize('scraping'));
});
