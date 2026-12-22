// Parses the curated knowledge/*.md files into retrievable chunks.
//
// File format:
//   ---            front matter: `label` (source chip text) and `url` (site path)
//   ## <id> | <title>
//   <one paragraph of facts>
//
// A chunk may override the file url with a "Project page: /projects/N/" line.

const FRONT_MATTER = /^---\n([\s\S]*?)\n---\n/;
const HEADING = /^## ([a-z0-9-]+) \| (.+)$/;
const PAGE_LINE = /^Project page: (\/\S+?)\.?\s/;

export function parseKnowledgeFile(source, filename = 'unknown') {
  const fm = source.match(FRONT_MATTER);
  if (!fm) throw new Error(`${filename}: missing front matter`);
  const meta = Object.fromEntries(
    fm[1].split('\n').map((line) => {
      const i = line.indexOf(':');
      return [line.slice(0, i).trim(), line.slice(i + 1).trim()];
    }),
  );
  if (!meta.label || !meta.url) throw new Error(`${filename}: front matter needs label and url`);

  const chunks = [];
  let current = null;
  for (const line of source.slice(fm[0].length).split('\n')) {
    const h = line.match(HEADING);
    if (h) {
      current = { id: h[1], title: h[2].trim(), label: meta.label, url: meta.url, text: '' };
      chunks.push(current);
    } else if (current && line.trim()) {
      current.text += (current.text ? ' ' : '') + line.trim();
    }
  }
  for (const c of chunks) {
    const page = c.text.match(PAGE_LINE);
    if (page) c.url = page[1];
    if (!c.text) throw new Error(`${filename}: chunk ${c.id} is empty`);
  }
  return chunks;
}

export function buildKnowledgeBase(files) {
  const chunks = files.flatMap(({ name, source }) => parseKnowledgeFile(source, name));
  const seen = new Set();
  for (const c of chunks) {
    if (seen.has(c.id)) throw new Error(`duplicate chunk id: ${c.id}`);
    seen.add(c.id);
  }
  return chunks;
}
