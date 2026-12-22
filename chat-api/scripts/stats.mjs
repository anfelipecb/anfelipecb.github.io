// Usage report for Azul-I: `npm run stats` (or `npm run stats -- 30` for 30 days).
// Reads the Redis credentials from chat-api/.env.local (`vercel env pull .env.local`).
import { fileURLToPath } from 'node:url';

for (const file of ['../.env.local', '../.env']) {
  try {
    process.loadEnvFile(fileURLToPath(new URL(file, import.meta.url)));
  } catch {
    /* optional */
  }
}

const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
if (!url || !token) {
  console.error('No Redis credentials. Run: cd chat-api && vercel env pull .env.local');
  process.exit(1);
}

async function pipeline(commands) {
  const res = await fetch(`${url}/pipeline`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify(commands),
  });
  return (await res.json()).map((r) => r.result);
}

const days = Number(process.argv[2] || 14);
const dates = Array.from({ length: days }, (_, i) => new Date(Date.now() - i * 86400000).toISOString().slice(0, 10)).reverse();
const results = await pipeline([
  ...dates.flatMap((d) => [['HGETALL', `azul:day:${d}`], ['PFCOUNT', `azul:visitors:${d}`]]),
  ['ZREVRANGE', 'azul:popular', '0', '14', 'WITHSCORES'],
  ['LRANGE', 'azul:log', '0', '19'],
]);

const hash = (flat) => Object.fromEntries((flat || []).reduce((acc, v, i) => (i % 2 ? acc[acc.length - 1].push(Number(v)) : acc.push([v]), acc), []));

console.log(`\nAzul-I usage, last ${days} days\n`);
console.log('date        questions  visitors  cached  answered  declined  failed');
let total = 0;
let cachedTotal = 0;
dates.forEach((d, i) => {
  const h = hash(results[i * 2]);
  const visitors = results[i * 2 + 1] || 0;
  const n = h.total || 0;
  if (!n) return;
  const cached = (h['cached:precomputed'] || 0) + (h['cached:memory'] || 0) + (h['cached:shared'] || 0);
  const answered = (h['status:answered'] || 0) + (h['status:partial'] || 0);
  const declined = (h['status:not_in_sources'] || 0) + (h['status:out_of_scope'] || 0);
  const failed = n - answered - declined;
  total += n;
  cachedTotal += cached;
  console.log(`${d}  ${String(n).padStart(9)}  ${String(visitors).padStart(8)}  ${String(cached).padStart(6)}  ${String(answered).padStart(8)}  ${String(declined).padStart(8)}  ${String(failed).padStart(6)}`);
});
console.log(total ? `\n${total} questions, ${Math.round((100 * cachedTotal) / total)}% served from cache (no Groq quota used)` : 'No questions yet.');

const popular = results[dates.length * 2] || [];
if (popular.length) {
  console.log('\nTop first questions');
  for (let i = 0; i < popular.length; i += 2) console.log(`  ${String(popular[i + 1]).padStart(4)}  ${popular[i]}`);
}

const recent = (results[dates.length * 2 + 1] || []).map((e) => JSON.parse(e));
if (recent.length) {
  console.log('\nMost recent');
  for (const e of recent) {
    const tag = [e.status, e.cached && `cache:${e.cached}`, e.blocked && `blocked:${e.blocked}`, e.followUp && 'follow-up'].filter(Boolean).join(' ');
    console.log(`  ${e.t.slice(0, 16).replace('T', ' ')}  ${tag.padEnd(34)} ${e.q}`);
  }
}
