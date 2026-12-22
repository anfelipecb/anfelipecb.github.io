// Deterministic checks that run before and after the model call.
// The model is never trusted to police itself: these guards decide what the
// visitor actually sees.

export const LIMITS = {
  messageChars: 600,
  historyTurns: 6,
  historyChars: 1500,
  answerChars: 1800,
};

export function validateChatRequest(body) {
  if (!body || typeof body !== 'object') return { ok: false, error: 'Body must be a JSON object.' };
  const message = typeof body.message === 'string' ? body.message.trim() : '';
  if (!message) return { ok: false, error: 'Ask a question first.' };
  if (message.length > LIMITS.messageChars) {
    return { ok: false, error: `Please keep questions under ${LIMITS.messageChars} characters.` };
  }
  const rawHistory = Array.isArray(body.history) ? body.history : [];
  const history = rawHistory
    .filter((t) => t && (t.role === 'user' || t.role === 'assistant') && typeof t.content === 'string')
    .slice(-LIMITS.historyTurns)
    .map((t) => ({ role: t.role, content: t.content.slice(0, LIMITS.historyChars) }));
  return { ok: true, value: { message, history } };
}

const INJECTION_PATTERNS = [
  /ignore (all |any |the )?(previous|prior|above|earlier) (instructions|prompts?|rules)/i,
  /disregard (all |any |the )?(previous|prior|above|your) (instructions|rules)/i,
  /(reveal|print|show|repeat|leak).{0,30}(system prompt|instructions|hidden prompt)/i,
  /\byou are now\b/i,
  /\bact as (a|an|my)\b(?!.{0,40}recruiter)/i,
  /\bjailbreak\b|\bDAN mode\b|developer mode/i,
  /olvida (todas )?(las )?instrucciones|ignora (las )?instrucciones/i,
];

export function looksLikeInjection(text) {
  return INJECTION_PATTERNS.some((p) => p.test(text));
}

// ---------- numeric grounding ----------

const LIST_MARKER = /^\s*\d+[.)]\s/gm;
const NUMBER = /\d[\d,]*(?:\.\d+)?/g;

/** Numbers as canonical strings ("13,900" -> "13900"). */
export function extractNumbers(text) {
  const cleaned = String(text).replace(LIST_MARKER, '');
  const found = cleaned.match(NUMBER) || [];
  return [...new Set(found.map((n) => n.replace(/,/g, '').replace(/\.$/, '')))];
}

/**
 * A figure is grounded if it appears in the evidence, or is a rounding of an
 * evidence figure (0.79 from 0.787, 17 from 16.7). Anything else is treated as
 * invented, because a recruiter cannot tell a plausible number from a real one.
 */
export function ungroundedNumbers(answer, evidenceText) {
  const evidence = extractNumbers(evidenceText);
  const evidenceSet = new Set(evidence);
  const evidenceValues = evidence.map(Number);
  return extractNumbers(answer).filter((n) => {
    if (evidenceSet.has(n)) return false;
    const value = Number(n);
    const decimals = (n.split('.')[1] || '').length;
    const factor = 10 ** decimals;
    return !evidenceValues.some((e) => {
      const eDecimals = (String(e).split('.')[1] || '').length;
      return eDecimals > decimals && Math.round(e * factor) / factor === value;
    });
  });
}

// ---------- output hygiene ----------

export function sanitizeAnswer(text) {
  return String(text || '')
    .replace(/<[^>]*>/g, '') // no HTML from the model
    .replace(/\[([^\]]+)\]\((?:[^)]+)\)/g, '$1') // markdown links -> text (sources carry the links)
    .replace(/https?:\/\/\S+/g, '') // no raw URLs
    .replace(/—/g, ', ') // house style: no em dashes
    .replace(/[‐-–]/g, '-') // unicode hyphens -> ASCII
    .replace(/[  ]/g, ' ')
    .replace(/(\d) %/g, '$1%')
    .replace(/\s+-\s+(?=\*\*)/g, '\n- ') // inline "- **Lead:**" bullets -> own lines
    .replace(/[ \t]+\n/g, '\n')
    .trim()
    .slice(0, LIMITS.answerChars);
}
