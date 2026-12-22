// Lexical retrieval (BM25) over the knowledge chunks.
// The corpus is small (~45 passages), so BM25 with light normalization and a
// domain alias table beats embeddings on cost, latency, and debuggability.

const STOPWORDS = new Set(
  (
    'a an and are as at be but by can could did do does for from had has have he her his how i ' +
    'in is it its me my of on or our she so than that the their them then there these they this ' +
    'to was we were what when where which who whom why will with would you your about tell more ' +
    'any some much many also just him andres andrés camacho felipe ' +
    'el la los las un una y o de del en que con por para su sus es son como qué cual cuál ' +
    'cuales sobre más mas le lo al se ha hizo tiene'
  ).split(' '),
);

// Query-side expansions so recruiter vocabulary reaches the right passages.
const ALIASES = {
  scraping: ['scraper', 'portals', 'railway', 'workers', 'httpx'],
  scraper: ['scraping', 'portals', 'railway'],
  scrape: ['scraping', 'portals', 'railway', 'workers'],
  scraped: ['scraping', 'portals', 'railway'],
  pipeline: ['pipelines', 'etl'],
  etl: ['pipeline', 'parquet', 'duckdb'],
  'data-engineering': ['pipeline', 'railway', 'parquet', 'duckdb', 'queue', 'workers'],
  engineering: ['pipeline', 'infrastructure'],
  infrastructure: ['railway', 'docker', 'terraform'],
  cloud: ['aws', 'railway', 'vercel', 'docker'],
  llm: ['groq', 'claude', 'agents', 'prompt', 'gpt-oss'],
  genai: ['llm', 'groq', 'claude'],
  ai: ['llm', 'agents', 'groq', 'claude'],
  agents: ['multi-agent', 'agentic', 'personas'],
  agentic: ['agents', 'multi-agent'],
  rag: ['embeddings', 'pgvector', 'search', 'retrieval'],
  chatbot: ['assistant', 'llm'],
  hallucination: ['assistant', 'evaluation', 'verified'],
  evaluation: ['eval', 'judge', 'golden', 'benchmark'],
  eval: ['evaluation', 'judge'],
  bias: ['discriminatory', 'fairness'],
  fairness: ['bias'],
  frontend: ['react', 'vite', 'd3', 'next.js'],
  fullstack: ['react', 'supabase', 'next.js', 'frontend'],
  'full-stack': ['react', 'supabase', 'next.js'],
  react: ['vite', 'next.js', 'frontend'],
  typescript: ['javascript', 'next.js', 'vite'],
  devops: ['ci', 'docker', 'kubernetes', 'jenkins', 'terraform', 'github'],
  ci: ['github', 'actions', 'tests'],
  testing: ['tests', 'pytest', 'playwright', 'vitest'],
  tests: ['testing', 'pytest'],
  kubernetes: ['terraform', 'jenkins'],
  geospatial: ['spatial', 'satellite', 'raster', 'gis', 'maps'],
  gis: ['spatial', 'arcgis', 'qgis', 'geospatial'],
  satellite: ['imagery', 'raster', 'earth'],
  climate: ['heat', 'temperature', 'era5'],
  visualization: ['d3', 'viz', 'maps', 'dashboard', 'scrollytelling'],
  viz: ['visualization', 'd3'],
  dashboard: ['dashboards', 'visualization'],
  award: ['winner', 'challenge'],
  government: ['public', 'city', 'agency', 'attorney'],
  gov: ['government', 'public'],
  justice: ['criminal', 'prosecutor', 'court', 'recidivism'],
  criminal: ['justice', 'recidivism', 'prosecutor'],
  recidivism: ['prisma', 'pretrial'],
  nyc: ['york', 'city', 'mayor'],
  employment: ['nexo', 'job'],
  leadership: ['led', 'team', 'supervising', 'founder', 'managed'],
  manage: ['team', 'supervising', 'led'],
  management: ['team', 'supervising', 'led'],
  team: ['led', 'supervising'],
  education: ['degree', 'master', 'university'],
  degree: ['master', 'bachelor', 'university'],
  school: ['university', 'master'],
  teaching: ['teaching', 'lecturer', 'assistant'],
  papers: ['publications', 'journal'],
  publications: ['journal', 'papers'],
  research: ['publications', 'causal'],
  contact: ['email', 'linkedin'],
  email: ['contact'],
  skills: ['languages', 'python', 'stack'],
  stack: ['skills', 'tools'],
  python: ['pandas', 'polars', 'pytorch'],
  sql: ['postgres', 'duckdb', 'postgresql'],
  causal: ['inference', 'econometric'],
  nlp: ['ner', 'transformers', 'embeddings', 'llm'],
  experience: ['years', 'roles'],
  strengths: ['strongest', 'recurring'],
  hire: ['strengths', 'strongest', 'summary'],
  // Spanish recruiter vocabulary
  experiencia: ['experience', 'roles'],
  proyectos: ['project'],
  ingeniería: ['engineering', 'pipeline', 'railway', 'parquet', 'duckdb', 'queue', 'workers'],
  datos: ['data'],
  educación: ['education', 'university'],
  habilidades: ['skills'],
  contacto: ['contact', 'email'],
  liderazgo: ['leadership', 'team'],
};

export function normalize(text) {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
}

function stem(token) {
  if (token.length > 4 && token.endsWith('ies')) return token.slice(0, -3) + 'y';
  if (token.length > 5 && token.endsWith('ing')) return token.slice(0, -3);
  if (token.length > 5 && token.endsWith('ed')) return token.slice(0, -2);
  if (token.length > 3 && token.endsWith('s') && !token.endsWith('ss')) token = token.slice(0, -1);
  if (token.length > 4 && token.endsWith('e')) token = token.slice(0, -1);
  return token;
}

export function tokenize(text) {
  return (normalize(text).match(/[a-z0-9][a-z0-9.+#-]*[a-z0-9+#]|[a-z0-9]/g) || [])
    .filter((t) => !STOPWORDS.has(t))
    .map(stem);
}

function expandQuery(text) {
  const raw = normalize(text);
  const tokens = tokenize(text);
  const words = new Set(raw.match(/[a-z0-9][a-z0-9.+#-]*/g) || []);
  const extra = [];
  for (const [key, values] of Object.entries(ALIASES)) {
    const k = normalize(key);
    const hit = words.has(k) || words.has(`${k}s`) || (k.includes('-') && raw.includes(k.replace('-', ' ')));
    if (hit) extra.push(...values);
  }
  return [...tokens, ...tokenize(extra.join(' '))];
}

export function createRetriever(chunks, { k1 = 1.4, b = 0.7 } = {}) {
  // Titles are repeated so a title hit outweighs a passing mention.
  const docs = chunks.map((c) => tokenize(`${c.title} ${c.title} ${c.title} ${c.label} ${c.text}`));
  const avgLen = docs.reduce((s, d) => s + d.length, 0) / docs.length;
  const df = new Map();
  const tfs = docs.map((tokens) => {
    const tf = new Map();
    for (const t of tokens) tf.set(t, (tf.get(t) || 0) + 1);
    for (const t of tf.keys()) df.set(t, (df.get(t) || 0) + 1);
    return tf;
  });
  const N = docs.length;
  const idf = (t) => Math.log(1 + (N - (df.get(t) || 0) + 0.5) / ((df.get(t) || 0) + 0.5));

  function score(queryTokens) {
    const counts = new Map();
    for (const t of queryTokens) counts.set(t, (counts.get(t) || 0) + 1);
    return tfs.map((tf, i) => {
      let s = 0;
      for (const [t, qf] of counts) {
        const f = tf.get(t);
        if (!f) continue;
        s += idf(t) * ((f * (k1 + 1)) / (f + k1 * (1 - b + (b * docs[i].length) / avgLen))) * Math.min(qf, 2);
      }
      return s;
    });
  }

  /**
   * @param {string} query current user question
   * @param {object} opts
   * @param {string} [opts.context] previous user turn, used at half weight for follow-ups
   * @param {number} [opts.k] max passages
   * @param {string[]} [opts.always] chunk ids always included (lowest priority)
   */
  return function retrieve(query, { context = '', k = 6, always = ['profile-summary'] } = {}) {
    const main = score(expandQuery(query));
    const prev = context ? score(expandQuery(context)) : main.map(() => 0);
    const combined = main.map((s, i) => s + 0.5 * prev[i]);
    const best = Math.max(...combined);
    const ranked = combined
      .map((s, i) => ({ chunk: chunks[i], score: s }))
      .filter((r) => r.score > 0 && r.score >= best * 0.25)
      .sort((a, b) => b.score - a.score)
      .slice(0, k);
    for (const id of always) {
      if (ranked.length < k + 1 && !ranked.some((r) => r.chunk.id === id)) {
        const chunk = chunks.find((c) => c.id === id);
        if (chunk) ranked.push({ chunk, score: 0 });
      }
    }
    return ranked;
  };
}
