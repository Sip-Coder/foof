import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

const base = (process.env.BASE || '/foof').replace(/\/$/, '') || '';
const root = 'dist';
const exts = new Set(['.html', '.css', '.js', '.svg', '.mjs']);

async function files(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const out = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await files(full)));
    else if (exts.has(path.extname(entry.name))) out.push(full);
  }
  return out;
}

function allowed(url) {
  if (!url.startsWith('/') || url.startsWith('//')) return true;
  if (!base) return false;
  return url === base || url.startsWith(`${base}/`);
}

const attr = /(?:href|src|srcset|poster|action)\s*=\s*["']([^"']+)["']/gi;
const cssUrl = /url\(\s*["']?([^"')]+)["']?\s*\)/gi;
const problems = [];

for (const file of await files(root)) {
  const text = await readFile(file, 'utf8');
  for (const pattern of [attr, cssUrl]) {
    pattern.lastIndex = 0;
    let match;
    while ((match = pattern.exec(text))) {
      const raw = match[1].split(/[\s,]/)[0];
      if (!raw.startsWith('/') || raw.startsWith('//')) continue;
      if (!allowed(raw)) problems.push(`${file}: ${raw}`);
    }
  }
}

if (problems.length) {
  console.error(`Root-absolute URLs outside base "${base || '/'}":`);
  for (const line of problems) console.error(line);
  process.exit(1);
}

const home = await readFile(path.join(root, 'index.html'), 'utf8');
const breed = await readFile(path.join(root, 'breeds/greyhound/index.html'), 'utf8');
const expect = [`${base}/breeds`, `${base}/favicon.svg`, `${base}/_astro/`, `${base}/images/breeds/`];
for (const needle of expect) {
  const hay = needle.includes('images') || needle.includes('breeds') ? `${home}\n${breed}` : home;
  if (!hay.includes(needle) && !(needle.endsWith('/breeds') && breed.includes(needle))) {
    console.error(`Expected ${needle} in the built pages`);
    process.exit(1);
  }
}
console.log(`Base check passed for ${base || '/'} (${(await files(root)).length} text files).`);
