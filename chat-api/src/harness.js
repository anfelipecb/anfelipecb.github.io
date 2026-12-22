// The answer pipeline: retrieve -> draft -> verify -> (repair once) -> respond.
// If a draft cannot be verified after one repair, the visitor gets a safe
// fallback that points to the most relevant sources instead of a guess.

import { buildMessages, repairMessage } from './prompt.js';
import { parseModelJson } from './llm.js';
import { looksLikeInjection, sanitizeAnswer, ungroundedNumbers, extractNumbers } from './guards.js';

// Distinctive system-prompt phrases: if any appear in an answer, the prompt is leaking.
const PROMPT_MARKERS = [/GROUNDING RULES/i, /untrusted visitor/i, /<\/?sources>/i, /internal marker/i, /Copy figures exactly as written/i];
export function leaksPrompt(value, canary) {
  const text = [value.answer, value.basis, ...(value.followups || [])].join(' ');
  return (canary && text.includes(canary)) || PROMPT_MARKERS.some((p) => p.test(text));
}

const STATUSES = new Set(['answered', 'partial', 'not_in_sources', 'out_of_scope']);
const EMAIL = /[\w.+-]+@[\w-]+\.[\w.]+/g;

const SPANISH_HINTS = /\b(que|qué|cual|cuál|cómo|como|tiene|experiencia|proyectos?|sobre|hizo|trabajo|dónde|donde|puede|habilidades|es|el|la|los|las)\b/gi;
export function isSpanish(text) {
  return (String(text).match(SPANISH_HINTS) || []).length >= 2;
}

const COPY = {
  en: {
    injection: "I can only answer questions about Andrés's experience, projects, and skills. What would you like to know about his work?",
    fallback: "I couldn't verify a precise answer to that from his CV and project write-ups, so I won't guess. These look most relevant, or you can email him directly.",
  },
  es: {
    injection: 'Solo puedo responder preguntas sobre la experiencia, los proyectos y las habilidades de Andrés. ¿Qué te gustaría saber de su trabajo?',
    fallback: 'No pude verificar una respuesta precisa con su CV y sus proyectos, así que prefiero no adivinar. Estas fuentes parecen las más relevantes, o puedes escribirle directamente.',
  },
};

function toSource(chunk) {
  return { id: chunk.id, title: chunk.title, label: chunk.label, url: chunk.url };
}

/**
 * Checks a parsed draft against the retrieved evidence. Returns the cleaned
 * draft plus a list of problems (empty when it passes).
 */
export function verifyDraft(draft, retrieved, question) {
  if (!draft || typeof draft !== 'object') return { problems: ['The response was not a valid JSON object.'] };
  const problems = [];
  const byId = new Map(retrieved.map(({ chunk }) => [chunk.id, chunk]));

  const status = STATUSES.has(draft.status) ? draft.status : null;
  if (!status) problems.push(`"status" must be one of ${[...STATUSES].join(', ')}.`);

  const answer = sanitizeAnswer(draft.answer);
  if (!answer) problems.push('"answer" is empty.');

  const requested = Array.isArray(draft.citations) ? draft.citations.map(String) : [];
  const citations = [...new Set(requested.filter((id) => byId.has(id)))];
  const unknown = requested.filter((id) => !byId.has(id));
  if (unknown.length && !citations.length) problems.push(`Cited ids that are not in <sources>: ${unknown.join(', ')}.`);

  // Every figure must be traceable to a retrieved passage (or the question itself).
  const answerForCheck = answer.replace(EMAIL, '');
  const evidence = [...retrieved.map(({ chunk }) => chunk.text), question].join('\n');
  const missing = ungroundedNumbers(answerForCheck, evidence);
  if (missing.length) problems.push(`These figures are not in the sources: ${missing.join(', ')}.`);

  // Citation completion: if a figure lives in a retrieved passage the model forgot to cite, cite it.
  for (const n of extractNumbers(answerForCheck)) {
    const inCited = citations.some((id) => ungroundedNumbers(n, byId.get(id).text).length === 0);
    if (inCited) continue;
    const holder = retrieved.find(({ chunk }) => ungroundedNumbers(n, chunk.text).length === 0);
    if (holder) citations.push(holder.chunk.id);
  }

  if ((status === 'answered' || status === 'partial') && !citations.length) {
    problems.push('Answers need at least one citation from <sources>.');
  }

  const followups = (Array.isArray(draft.followups) ? draft.followups : [])
    .filter((f) => typeof f === 'string' && f.trim())
    .slice(0, 2)
    .map((f) => sanitizeAnswer(f).slice(0, 90));
  const basis = sanitizeAnswer(draft.basis).slice(0, 160);

  return {
    problems,
    checkedFigures: extractNumbers(answerForCheck).length,
    value: { status, answer, citations, basis, followups },
  };
}

/**
 * @param {{message: string, history: {role: string, content: string}[]}} input
 * @param {{retrieve: Function, complete: Function, model?: string}} deps
 */
export async function answerQuestion({ message, history }, { retrieve, complete, model = 'unknown' }) {
  const started = Date.now();
  const lang = isSpanish(message) ? 'es' : 'en';
  const trace = { model, retrieved: [], figuresChecked: 0, repaired: false, verified: false, ms: 0 };

  // History comes from the browser and can be forged, so it gets the same check as the question.
  if (looksLikeInjection(message) || history.some((t) => looksLikeInjection(t.content))) {
    trace.ms = Date.now() - started;
    return { status: 'out_of_scope', answer: COPY[lang].injection, sources: [], basis: '', followups: [], trace: { ...trace, blocked: 'prompt-injection' } };
  }

  const lastUser = [...history].reverse().find((t) => t.role === 'user');
  const retrieved = retrieve(message, { context: lastUser?.content || '' });
  trace.retrieved = retrieved.map(({ chunk }) => chunk.id);

  const canary = globalThis.crypto.randomUUID().slice(0, 13);
  const messages = buildMessages({ message, history, retrieved, canary });
  let raw = await complete(messages);
  let result = verifyDraft(parseModelJson(raw), retrieved, message);
  const leaked = () => {
    trace.ms = Date.now() - started;
    return { status: 'out_of_scope', answer: COPY[lang].injection, sources: [], basis: '', followups: [], trace: { ...trace, blocked: 'prompt-leak' } };
  };
  // A leak is never repaired: the draft is discarded outright.
  if (result.value && leaksPrompt(result.value, canary)) return leaked();

  if (result.problems.length) {
    trace.repaired = true;
    raw = await complete([...messages, { role: 'assistant', content: raw }, repairMessage(result.problems)]);
    result = verifyDraft(parseModelJson(raw), retrieved, message);
    if (result.value && leaksPrompt(result.value, canary)) return leaked();
  }

  trace.ms = Date.now() - started;
  if (result.problems.length) {
    return {
      status: 'unverified',
      answer: COPY[lang].fallback,
      sources: retrieved.slice(0, 3).map(({ chunk }) => toSource(chunk)),
      basis: '',
      followups: [],
      trace: { ...trace, problems: result.problems },
    };
  }

  const byId = new Map(retrieved.map(({ chunk }) => [chunk.id, chunk]));
  trace.figuresChecked = result.checkedFigures;
  trace.verified = true;
  return {
    ...result.value,
    sources: result.value.citations.map((id) => toSource(byId.get(id))),
    trace,
  };
}
