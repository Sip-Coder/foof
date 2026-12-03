import { defineConfig } from 'astro/config';

/** Project site is https://sip-coder.github.io/foof/ (SITE + BASE). */
function normalizeBase(raw) {
  if (!raw || raw === '/') return '/';
  let value = String(raw).trim();
  if (!value.startsWith('/')) value = `/${value}`;
  if (value.length > 1 && value.endsWith('/')) value = value.slice(0, -1);
  return value;
}

const site = process.env.SITE || 'https://sip-coder.github.io';
const base = normalizeBase(process.env.BASE ?? '/foof');

export default defineConfig({
  site,
  base,
  trailingSlash: 'never',
  compressHTML: true,
});
