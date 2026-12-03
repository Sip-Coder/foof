import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';

const target = process.argv[2] || 'dist';
const isRemote = /^https?:\/\//i.test(target);
const concurrency = Math.max(1, Number(process.env.LINK_CONCURRENCY) || 8);
const timeoutMs = Math.max(1_000, Number(process.env.LINK_TIMEOUT_MS) || 15_000);
const userAgent = 'Mozilla/5.0';
const fullBrowserUserAgent =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 ' +
  '(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const ignoredSchemes = /^(?:mailto|tel|javascript|data|blob):/i;
const markupAttributes = /\b(?:href|src|poster|action)\s*=\s*(["'])(.*?)\1/gi;
const srcsetAttributes = /\bsrcset\s*=\s*(["'])(.*?)\1/gi;
const cssUrls = /url\(\s*(["']?)(.*?)\1\s*\)/gi;

function decodeEntities(value) {
  return value
    .replaceAll('&amp;', '&')
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'")
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>');
}

function extractLinks(text, includeCss = false) {
  const links = [];
  for (const pattern of [markupAttributes, srcsetAttributes]) {
    pattern.lastIndex = 0;
    let match;
    while ((match = pattern.exec(text))) {
      const raw = decodeEntities(match[2].trim());
      if (pattern === srcsetAttributes) {
        for (const candidate of raw.split(',')) {
          const url = candidate.trim().split(/\s+/)[0];
          if (url) links.push(url);
        }
      } else if (raw) {
        links.push(raw);
      }
    }
  }
  if (includeCss) {
    cssUrls.lastIndex = 0;
    let match;
    while ((match = cssUrls.exec(text))) {
      const raw = decodeEntities(match[2].trim());
      if (raw) links.push(raw);
    }
  }
  return links;
}

async function walk(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const result = [];
  for (const entry of entries) {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) result.push(...(await walk(full)));
    else result.push(full);
  }
  return result;
}

async function exists(file) {
  try {
    return (await stat(file)).isFile();
  } catch {
    return false;
  }
}

function idsIn(html) {
  const ids = new Set();
  const pattern = /\b(?:id|name)\s*=\s*(["'])(.*?)\1/gi;
  let match;
  while ((match = pattern.exec(html))) ids.add(decodeEntities(match[2]));
  return ids;
}

async function mapLimit(items, limit, worker) {
  const results = new Array(items.length);
  let next = 0;
  async function run() {
    while (next < items.length) {
      const index = next++;
      results[index] = await worker(items[index], index);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, run));
  return results;
}

function delay(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

async function request(url, method, agent = userAgent) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      method,
      redirect: 'follow',
      headers: {
        'user-agent': agent,
        accept: method === 'HEAD' ? '*/*' : 'text/html,application/xhtml+xml,image/*;q=0.8,*/*;q=0.5',
      },
      signal: controller.signal,
    });
    if (method === 'GET') {
      // Once response headers arrive, the link has resolved. Some servers close
      // the socket while an unread body is being cancelled; that is not a bad URL.
      try {
        await response.body?.cancel();
      } catch {
        // Ignore cancellation-only socket errors.
      }
    }
    return { ok: response.ok, status: response.status, finalUrl: response.url };
  } catch (error) {
    const detail = error?.cause?.code || error?.cause?.message;
    return {
      ok: false,
      status: 0,
      error: error?.name === 'AbortError' ? 'timeout' : detail || error?.message || String(error),
    };
  } finally {
    clearTimeout(timer);
  }
}

async function checkExternal(url) {
  const head = await request(url, 'HEAD');
  if (head.ok) return { url, ...head, method: 'HEAD' };
  let get = await request(url, 'GET');
  // A second GET smooths over transient DNS/TLS failures and temporary 5xx
  // responses without hiding durable 4xx link failures.
  if (!get.status || get.status >= 500) get = await request(url, 'GET');
  if (!get.status || get.status >= 500 || [403, 406, 429].includes(get.status)) {
    const browserRetry = await request(url, 'GET', fullBrowserUserAgent);
    if (browserRetry.status || !get.status) get = browserRetry;
  }
  if (!get.status) {
    await delay(750);
    get = await request(url, 'GET');
  }
  return { url, ...get, method: 'GET', headStatus: head.status, headError: head.error };
}

function printReport({ pages, internal, external }) {
  const internalBroken = internal.filter((item) => !item.ok);
  const externalBlocked = external.filter((item) => !item.ok && [403, 429].includes(item.status));
  const externalBroken = external.filter((item) => !item.ok && ![403, 429].includes(item.status));

  console.log(`Pages crawled: ${pages}`);
  console.log(`Internal links checked: ${internal.length}`);
  console.log(`Internal links broken: ${internalBroken.length}`);
  console.log(`External links checked: ${external.length}`);
  console.log(`External links broken: ${externalBroken.length}`);
  console.log(`External links blocked (403/429): ${externalBlocked.length}`);

  if (internalBroken.length) {
    console.log('\nBroken internal links:');
    for (const item of internalBroken) console.log(`- ${item.url} (${item.reason})${item.from ? ` from ${item.from}` : ''}`);
  }
  if (externalBroken.length) {
    console.log('\nBroken external links:');
    for (const item of externalBroken) console.log(`- ${item.url} (${item.status || item.error || 'request failed'})`);
  }
  if (externalBlocked.length) {
    console.log('\nBot-blocked external links (GET verified):');
    for (const item of externalBlocked) console.log(`- ${item.url} (${item.status})`);
  }

  if (internalBroken.length || externalBroken.length) process.exitCode = 1;
}

async function checkLocal(root) {
  const absoluteRoot = path.resolve(root);
  const allFiles = await walk(absoluteRoot);
  const htmlFiles = allFiles.filter((file) => file.endsWith('.html'));
  if (!htmlFiles.length) throw new Error(`No HTML files found in ${absoluteRoot}`);

  const htmlByFile = new Map(await Promise.all(htmlFiles.map(async (file) => [file, await readFile(file, 'utf8')])));
  const home = htmlByFile.get(path.join(absoluteRoot, 'index.html')) || htmlByFile.values().next().value;
  const baseMatch = home.match(/\b(?:href|src)=["'](\/[^"']*?)\/favicon\.svg(?:\?[^"']*)?["']/i);
  const base = (process.env.BASE || baseMatch?.[1] || '').replace(/\/$/, '');
  const origin = 'https://foof.local';
  const internal = new Map();
  const external = new Set();

  function routeFor(file) {
    const relative = path.relative(absoluteRoot, file).split(path.sep).join('/');
    if (relative === 'index.html') return `${base}/` || '/';
    if (relative.endsWith('/index.html')) return `${base}/${relative.slice(0, -'/index.html'.length)}`;
    return `${base}/${relative}`;
  }

  for (const [file, html] of htmlByFile) {
    const documentUrl = new URL(routeFor(file), origin);
    for (const raw of extractLinks(html, true)) {
      if (!raw || ignoredSchemes.test(raw)) continue;
      let resolved;
      try {
        resolved = new URL(raw, documentUrl);
      } catch {
        internal.set(`${documentUrl.href} -> ${raw}`, { url: raw, from: documentUrl.pathname, ok: false, reason: 'invalid URL' });
        continue;
      }
      if (!/^https?:$/.test(resolved.protocol)) continue;
      if (resolved.origin !== origin) {
        external.add(resolved.href);
        continue;
      }
      const key = `${resolved.pathname}${resolved.search}${resolved.hash}`;
      if (!internal.has(key)) internal.set(key, { url: key, from: documentUrl.pathname });
    }
  }

  for (const file of allFiles.filter((file) => file.endsWith('.css'))) {
    const assetRoute = `${base}/${path.relative(absoluteRoot, file).split(path.sep).join('/')}`;
    const css = await readFile(file, 'utf8');
    for (const raw of extractLinks(css, true)) {
      if (!raw || ignoredSchemes.test(raw)) continue;
      const resolved = new URL(raw, new URL(assetRoute, origin));
      if (resolved.origin !== origin) external.add(resolved.href);
      else {
        const key = `${resolved.pathname}${resolved.search}${resolved.hash}`;
        if (!internal.has(key)) internal.set(key, { url: key, from: assetRoute });
      }
    }
  }

  const htmlCache = new Map(htmlByFile);
  for (const item of internal.values()) {
    if (item.ok === false) continue;
    const resolved = new URL(item.url, origin);
    if (base && resolved.pathname !== base && !resolved.pathname.startsWith(`${base}/`)) {
      Object.assign(item, { ok: false, reason: `outside configured base ${base}` });
      continue;
    }
    let relative = decodeURIComponent(resolved.pathname.slice(base.length)).replace(/^\//, '');
    const candidates = [];
    if (!relative) candidates.push('index.html');
    else if (path.posix.extname(relative)) candidates.push(relative);
    else candidates.push(`${relative}/index.html`, `${relative}.html`);
    const found = candidates.map((candidate) => path.join(absoluteRoot, candidate)).find((candidate) => allFiles.includes(candidate));
    if (!found) {
      Object.assign(item, { ok: false, reason: 'target not found' });
      continue;
    }
    if (resolved.hash && found.endsWith('.html')) {
      const fragment = decodeURIComponent(resolved.hash.slice(1));
      let targetHtml = htmlCache.get(found);
      if (targetHtml === undefined) {
        targetHtml = await readFile(found, 'utf8');
        htmlCache.set(found, targetHtml);
      }
      if (fragment && !idsIn(targetHtml).has(fragment)) {
        Object.assign(item, { ok: false, reason: `fragment #${fragment} not found` });
        continue;
      }
    }
    item.ok = true;
  }

  const externalResults = await mapLimit([...external].sort(), concurrency, checkExternal);
  printReport({ pages: htmlFiles.length, internal: [...internal.values()], external: externalResults });
}

async function fetchPage(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { redirect: 'follow', headers: { 'user-agent': userAgent }, signal: controller.signal });
    const type = response.headers.get('content-type') || '';
    const body = response.ok && type.includes('text/html') ? await response.text() : '';
    return { response, body };
  } finally {
    clearTimeout(timer);
  }
}

async function checkRemote(start) {
  const startUrl = new URL(start);
  if (!startUrl.pathname.endsWith('/')) startUrl.pathname += '/';
  const basePath = startUrl.pathname;
  const queue = [startUrl.href];
  const seenPages = new Set();
  const internal = new Map();
  const external = new Set();

  while (queue.length) {
    const pageUrl = queue.shift();
    if (seenPages.has(pageUrl)) continue;
    seenPages.add(pageUrl);
    let result;
    try {
      result = await fetchPage(pageUrl);
    } catch (error) {
      internal.set(pageUrl, { url: pageUrl, ok: false, reason: error?.message || String(error) });
      continue;
    }
    if (!result.response.ok) {
      internal.set(pageUrl, { url: pageUrl, ok: false, reason: `HTTP ${result.response.status}` });
      continue;
    }
    for (const raw of extractLinks(result.body, true)) {
      if (!raw || ignoredSchemes.test(raw)) continue;
      const resolved = new URL(raw, result.response.url);
      resolved.hash = '';
      if (resolved.origin !== startUrl.origin) {
        external.add(resolved.href);
        continue;
      }
      const key = resolved.href;
      if (!internal.has(key)) internal.set(key, { url: key });
      if (resolved.pathname.startsWith(basePath) && !path.posix.extname(resolved.pathname) && !seenPages.has(key)) queue.push(key);
    }
  }

  await mapLimit([...internal.values()], concurrency, async (item) => {
    const checked = await request(item.url, 'HEAD');
    if (checked.ok) item.ok = true;
    else {
      const fallback = await request(item.url, 'GET');
      item.ok = fallback.ok;
      item.reason = fallback.status ? `HTTP ${fallback.status}` : fallback.error;
    }
  });
  const externalResults = await mapLimit([...external].sort(), concurrency, checkExternal);
  printReport({ pages: seenPages.size, internal: [...internal.values()], external: externalResults });
}

try {
  if (isRemote) await checkRemote(target);
  else await checkLocal(target);
} catch (error) {
  console.error(error?.stack || error);
  process.exitCode = 1;
}
