// Minimal Groq client (OpenAI-compatible chat completions). No SDK dependency.

export const DEFAULT_MODEL = 'openai/gpt-oss-20b';
const ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions';

export class LlmError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

/**
 * @param {object} opts
 * @param {string} opts.apiKey
 * @param {string} [opts.model] primary model
 * @param {string} [opts.fallbackModel] used when the primary is rate-limited (429) or overloaded (5xx).
 *   Groq's free tier limits each model separately, so a fallback roughly doubles daily capacity.
 * @param {'low'|'medium'|'high'} [opts.reasoningEffort] for gpt-oss models
 */
export function createGroqClient({
  apiKey,
  model = DEFAULT_MODEL,
  fallbackModel = '',
  reasoningEffort = 'low',
  fetchImpl = fetch,
  timeoutMs = 25000,
}) {
  if (!apiKey) throw new LlmError('GROQ_API_KEY is not set', 503);

  async function call(modelId, messages, { jsonMode }) {
    const reasoning = modelId.startsWith('openai/gpt-oss');
    const body = {
      model: modelId,
      messages,
      temperature: 0.2,
      // Reasoning tokens count against this budget, so leave room above the ~300-token answer.
      max_completion_tokens: reasoning && reasoningEffort !== 'low' ? 2500 : 1200,
      ...(jsonMode ? { response_format: { type: 'json_object' } } : {}),
      ...(reasoning ? { reasoning_effort: reasoningEffort } : {}),
    };
    const res = await fetchImpl(ENDPOINT, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${apiKey}` },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      throw new LlmError(`Groq ${res.status}: ${detail.slice(0, 300)}`, res.status);
    }
    const data = await res.json();
    return data.choices?.[0]?.message?.content ?? '';
  }

  async function callWithJsonFallback(modelId, messages) {
    try {
      return await call(modelId, messages, { jsonMode: true });
    } catch (err) {
      // Transient network failure (DNS/TLS/reset): retry once.
      if (!(err instanceof LlmError) && err?.name !== 'TimeoutError') {
        return call(modelId, messages, { jsonMode: true });
      }
      if (err instanceof LlmError && err.status === 400 && /response_format|json/i.test(err.message)) {
        return call(modelId, messages, { jsonMode: false });
      }
      throw err;
    }
  }

  /** Returns the raw completion text; `complete.lastModel` records which model answered. */
  async function complete(messages) {
    try {
      const text = await callWithJsonFallback(model, messages);
      complete.lastModel = model;
      return text;
    } catch (err) {
      const retryable = err instanceof LlmError && (err.status === 429 || err.status >= 500);
      if (!fallbackModel || !retryable) throw err;
      const text = await callWithJsonFallback(fallbackModel, messages);
      complete.lastModel = fallbackModel;
      return text;
    }
  }
  complete.lastModel = model;
  return complete;
}

/** Pulls the first JSON object out of a completion, tolerating stray prose or fences. */
export function parseModelJson(text) {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end <= start) return null;
  try {
    return JSON.parse(text.slice(start, end + 1));
  } catch {
    return null;
  }
}
