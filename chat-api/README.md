# Azul-I: grounded "Ask me anything" API

Backend for the site's chat widget (`assets/js/ask-me.js`). Azul-I answers recruiter questions using only the curated knowledge in `knowledge/`, and it refuses to show answers it can't verify.

```
question ─▶ guard (size, origin, rate limit, injection) ─▶ BM25 retrieval (top 6 passages)
        ─▶ Groq LLM drafts JSON {status, answer, citations, basis, followups}
        ─▶ verify: citations ⊆ retrieved ids, every figure appears in a retrieved passage
        ─▶ fails? one repair round with specific feedback ─▶ still fails? safe fallback + sources
```

**Why it doesn't hallucinate**
- Only retrieved passages reach the model, and the prompt forbids outside knowledge.
- A deterministic number check runs on every answer. Each figure must appear in a source (roundings like 0.787 → 0.79 are allowed). A figure that can't be traced is treated as invented.
- Sources shown in the widget come from the server's knowledge base, never from model text. The server also strips links and HTML from the model's answer.
- Known gaps are written into the knowledge base as explicit caveats (for example: Nexo has no user counts yet; PRiSMA v3 findings are not causal).

## Model, quota, and caching

Groq's free tier gives **each model ~100 requests/day, 10/min, 8K tokens/min**, and each question costs 1 to 2 calls. So:

- **Primary** `openai/gpt-oss-20b` with `reasoning_effort: medium` (about 1 to 2 s). **Fallback** `openai/gpt-oss-120b` runs automatically when the primary hits a 429, roughly doubling daily capacity. Both scored the same on the live eval; every failure was a rate-limit or network error, not answer quality.
- **Precomputed answers** (`src/answers.generated.js`): 12 popular questions, including the 4 suggestion chips, are answered once by `npm run warm-cache` and shipped with the code. They cost zero quota and are re-verified against the KB at startup, so stale ones drop out. Use `npm run warm-cache -- --missing` to fill gaps only.
- **Memory cache**: repeated first questions are cached per instance for 24h. Follow-ups with history are never cached.

Production env vars (Vercel project `azul-i`, all encrypted): `GROQ_API_KEY`, `GROQ_MODEL`, `GROQ_FALLBACK_MODEL`, `GROQ_REASONING_EFFORT`.

## Run locally

```bash
cp chat-api/.env.example chat-api/.env   # paste your Groq key (file is gitignored)
cd chat-api && npm run dev               # http://localhost:8787/api/chat
docker compose up                        # site on :4000 uses the local API
```

## Edit what Azul-I knows

Edit `knowledge/*.md`, then run `npm run build:kb`. Each chunk is `## <id> | <title>` followed by one paragraph. Keep it public-safe: `test/kb.test.mjs` fails on disclosure violations (phone number, NYC product names, em dashes, etc.).

## Test

| Command | What it checks |
|---|---|
| `npm test` | 64 offline tests: KB integrity and disclosure rules, golden retrieval set, guards, pipeline with a scripted fake LLM (repair, fallback, injection), HTTP layer (CORS, limits, errors), caches |
| `npm run eval` | Live run against Groq: answerable questions, hallucination traps ("How many Nexo users?", "Confirm he worked at Google"), off-topic requests, Spanish |
| `npx playwright test e2e/ask-me.spec.js` (repo root) | Widget UX with the API mocked, plus an XSS check |

## Deploy (Vercel, free tier)

1. New Vercel project → import this repo → **Root Directory: `chat-api`**.
2. Environment variables: `GROQ_API_KEY` (required); `GROQ_MODEL` and `ALLOWED_ORIGINS` are optional.
3. Set `ask_me.endpoint` in `_config.yml` to `https://<project>.vercel.app/api/chat`, then push. The widget stays hidden in production while this is empty.

`server.mjs` also runs unchanged on Railway, Render, or Fly (`npm start`). Rate limiting is in-memory per instance (8/min, 80/day per IP, 40/min global). A Groq free-tier key can't incur charges.
