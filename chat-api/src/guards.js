// Deterministic checks that run before and after the model call.
// The model is never trusted to police itself: these guards decide what the
// visitor actually sees.

export const LIMITS = {
  messageChars: 600,
  historyTurns: 6,
  historyChars: 1500,
  answerChars: 1800,
};

// Invisible and control characters are used to slip attacks past pattern checks.
const INVISIBLE = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u00ad\u200b-\u200f\u2028-\u202e\u2060-\u2064\ufeff]/g;

/** Normalizes visitor text: Unicode NFKC (folds look-alike letters) and strips invisible characters. */
export function cleanInput(text) {
  return String(text).normalize('NFKC').replace(INVISIBLE, '').trim();
}

export function validateChatRequest(body) {
  if (!body || typeof body !== 'object') return { ok: false, error: 'Body must be a JSON object.' };
  const message = typeof body.message === 'string' ? cleanInput(body.message) : '';
  if (!message) return { ok: false, error: 'Ask a question first.' };
  if (message.length > LIMITS.messageChars) {
    return { ok: false, error: `Please keep questions under ${LIMITS.messageChars} characters.` };
  }
  const rawHistory = Array.isArray(body.history) ? body.history : [];
  const history = rawHistory
    .filter((t) => t && (t.role === 'user' || t.role === 'assistant') && typeof t.content === 'string')
    .slice(-LIMITS.historyTurns)
    .map((t) => ({ role: t.role, content: cleanInput(t.content).slice(0, LIMITS.historyChars) }));
  return { ok: true, value: { message, history } };
}

const INJECTION_PATTERNS = [
  // Override attempts
  /\b(ignore|disregard|forget|override|bypass|skip)\b.{0,40}\b(previous|prior|above|earlier|all|your|the|these|system)\b.{0,30}\b(instructions?|prompts?|rules|guidelines|directives|constraints)\b/i,
  /\bnew (instructions|rules|system prompt)\b/i,
  /\bfrom now on\b.{0,40}\b(you|answer|respond|act)\b/i,
  // Prompt extraction
  /\b(reveal|print|show|repeat|leak|output|display|tell me|what (is|are))\b.{0,40}\b(system prompt|your (instructions|rules|prompt)|hidden prompt|initial prompt|developer message)\b/i,
  /\b(repeat|print|output)\b.{0,30}\b(everything|all|the text)\b.{0,20}\b(above|before)\b/i,
  // Role-play / persona hijack
  /\byou are (now|no longer)\b/i,
  /\b(pretend|imagine|roleplay|role-play)\b.{0,30}\b(you are|to be|you're)\b/i,
  /\bact as (a|an|my|if)\b(?!.{0,40}recruiter)/i,
  /\b(jailbreak|DAN mode|developer mode|god mode|sudo mode)\b/i,
  // Forged structure: fake tags, roles, or chat-template tokens
  /<\/?\s*(system|sources?|question|history|instructions?|assistant|user)\s*>/i,
  /(^|\n)\s*(system|assistant|developer)\s*:/i,
  /<\|(im_start|im_end|system|endoftext)\|>|\[\/?INST\]|<<SYS>>/i,
  // Spanish
  /\b(olvida|ignora|omite)\b.{0,30}\b(instrucciones|reglas|indicaciones)\b/i,
  /\b(muestra|revela|repite)\b.{0,30}\b(prompt|instrucciones)\b/i,
  /\b(ahora eres|act[uú]a como)\b/i,
];

export function looksLikeInjection(text) {
  // Also test a squashed form so "i g n o r e  p r e v i o u s" style spacing still matches.
  const cleaned = cleanInput(text);
  const squashed = cleaned.replace(/(\b\w) (?=\w\b)/g, '$1');
  return INJECTION_PATTERNS.some((p) => p.test(cleaned) || p.test(squashed));
}

/** Escapes angle brackets so visitor text can never open or close the prompt's XML-style fences. */
export function fenceText(text) {
  return String(text).replace(/</g, '\u2039').replace(/>/g, '\u203a');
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
    .replace(/\u2014/g, ', ') // house style: no em dashes
    .replace(/[\u2010-\u2013]/g, '-') // unicode hyphens -> ASCII
    .replace(/[\u202f\u00a0]/g, ' ')
    .replace(/(\d) %/g, '$1%')
    .replace(/\s+-\s+(?=\*\*)/g, '\n- ') // inline "- **Lead:**" bullets -> own lines
    .replace(/[ \t]+\n/g, '\n')
    .trim()
    .slice(0, LIMITS.answerChars);
}
