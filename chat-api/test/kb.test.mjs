import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { renderKnowledgeModule } from '../scripts/build-kb.mjs';
import { KNOWLEDGE } from '../src/kb.generated.js';
import { parseKnowledgeFile } from '../src/kb.js';

const generated = readFileSync(new URL('../src/kb.generated.js', import.meta.url), 'utf8');

test('generated knowledge module is in sync with knowledge/*.md', () => {
  assert.equal(generated, renderKnowledgeModule(), 'run `npm run build:kb`');
});

test('every chunk has a unique id, a site-relative url, and substantive text', () => {
  const ids = KNOWLEDGE.map((c) => c.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const c of KNOWLEDGE) {
    assert.match(c.url, /^\/[a-z0-9_/-]*$/, `${c.id} url`);
    assert.ok(c.text.length > 120, `${c.id} is too thin to ground an answer`);
  }
});

test('project page links point at real project files', () => {
  const projects = new Set(readdirSync(new URL('../../_projects/', import.meta.url)).map((f) => f.replace('.md', '')));
  for (const c of KNOWLEDGE.filter((k) => k.url.startsWith('/projects/') && k.url !== '/projects/')) {
    const slug = c.url.split('/')[2];
    assert.ok(projects.has(slug), `${c.id} links to missing ${c.url}`);
  }
});

// Facts the public assistant must never state (from the private "Do NOT claim" notes).
const FORBIDDEN = [
  [/bypass/i, 'never describe portal access as bypassing security'],
  [/ny-residents|ny-tax-flow|ny-agencies|ny-operations|ny-efficiency/i, 'NYC product names/links are not public'],
  [/master plan|next COGE/i, 'private framing'],
  [/773\)?\s*886|\+1 \(773\)/, 'no phone number'],
  [/—/, 'house style: no em dashes'],
  [/Machine Learning Engineer/i, 'do not use an MLE title'],
  [/funcion-judicial|supercias|Ecuador/i, 'unconfirmed client work'],
];

test('knowledge base respects disclosure rules', () => {
  const all = KNOWLEDGE.map((c) => `${c.title} ${c.text}`).join('\n');
  for (const [pattern, why] of FORBIDDEN) assert.doesNotMatch(all, pattern, why);
});

test('known caveats are stated explicitly so the model cannot overclaim', () => {
  const byId = Object.fromEntries(KNOWLEDGE.map((c) => [c.id, c.text]));
  assert.match(byId['nexo-overview'], /no user counts/i);
  assert.match(byId['nexo-overview'], /does not do profile-to-vacancy matching/i);
  assert.match(byId['justice-pipeline'], /Parquet plus DuckDB/);
  assert.match(byId['justice-results'], /not causal/);
  assert.match(byId['justice-results'], /not peer reviewed/);
});

test('parser rejects malformed files', () => {
  assert.throws(() => parseKnowledgeFile('## a | b\ntext'), /front matter/);
  assert.throws(() => parseKnowledgeFile('---\nlabel: x\n---\n## a | b\n'), /label and url/);
  assert.throws(() => parseKnowledgeFile('---\nlabel: x\nurl: /\n---\n## a | b\n'), /empty/);
});
