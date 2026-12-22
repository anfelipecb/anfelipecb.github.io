// Local / container server: `npm run dev` (reads chat-api/.env or ../.env).
// Also deployable as-is to Railway, Render, or Fly (`npm start`).
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { Readable } from 'node:stream';

for (const file of ['.env', '../.env']) {
  try {
    process.loadEnvFile(fileURLToPath(new URL(file, import.meta.url)));
  } catch {
    /* optional */
  }
}

const { createHandler } = await import('./src/handler.js');
const handle = createHandler({ env: process.env });
const port = Number(process.env.PORT || 8787);

createServer(async (req, res) => {
  const url = `http://${req.headers.host || 'localhost'}${req.url}`;
  const hasBody = req.method !== 'GET' && req.method !== 'HEAD';
  const headers = new Headers(
    Object.entries(req.headers).flatMap(([k, v]) => (Array.isArray(v) ? v.map((x) => [k, x]) : [[k, v]])),
  );
  if (!headers.get('x-forwarded-for')) headers.set('x-forwarded-for', req.socket.remoteAddress || 'local');
  const request = new Request(url, {
    method: req.method,
    headers,
    body: hasBody ? Readable.toWeb(req) : undefined,
    duplex: 'half',
  });
  const response = await handle(request);
  res.writeHead(response.status, Object.fromEntries(response.headers));
  res.end(Buffer.from(await response.arrayBuffer()));
}).listen(port, () => {
  const key = process.env.GROQ_API_KEY ? 'set' : 'MISSING (add it to chat-api/.env)';
  console.log(`ask-me API on http://localhost:${port}/api/chat  (GROQ_API_KEY ${key})`);
});
