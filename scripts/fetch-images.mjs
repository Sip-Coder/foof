import { writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';

const UA = 'FoofEncyclopedia/0.1 (educational static site; https://sip-coder.github.io/foof/)';
const titles = {
  greyhound: ['Greyhound'],
  whippet: ['Whippet'],
  'italian-greyhound': ['Italian Greyhound'],
  saluki: ['Saluki'],
  'afghan-hound': ['Afghan Hound'],
  borzoi: ['Borzoi'],
  'irish-wolfhound': ['Irish Wolfhound'],
  'scottish-deerhound': ['Scottish Deerhound'],
  sloughi: ['Sloughi'],
  azawakh: ['Azawakh'],
  'pharaoh-hound': ['Pharaoh Hound'],
  'ibizan-hound': ['Ibizan Hound'],
  cirneco: ["Cirneco dell'Etna"],
  'galgo-espanol': ['Galgo Español', 'Galgo Espanol'],
  'magyar-agar': ['Magyar agár', 'Magyar agar', 'Hungarian Greyhound'],
  'chart-polski': ['Polish Greyhound', 'Chart Polski'],
  'kazakh-tazy': ['Kazakh Tazy', 'Tazy'],
  'silken-windhound': ['Silken Windhound'],
  basenji: ['Basenji'],
  lurcher: ['Lurcher'],
  longdog: ['Longdog'],
  taigan: ['Taigan'],
  hortaya: ['Chortai', 'Hortaya Borzaya'],
  'rampur-greyhound': ['Rampur Greyhound'],
  'mudhol-hound': ['Mudhol Hound', 'Caravan Hound'],
  'banjara-hound': ['Banjara Hound'],
  rajapalayam: ['Rajapalayam dog', 'Rajapalayam'],
  chippiparai: ['Chippiparai'],
  kanni: ['Kanni (dog)', 'Kanni'],
  kaikadi: ['Kaikadi dog', 'Kaikadi'],
  kombai: ['Kombai dog', 'Kombai'],
  'mahratta-greyhound': ['Mahratta Greyhound'],
  'kritikos-lagonikos': ['Kritikos Lagonikos', 'Cretan Hound'],
  'levriero-sardo': ['Levriero Sardo'],
  xigou: ['Xigou'],
  'sarail-hound': ['Sarail Hound'],
  'patagonian-greyhound': ['Patagonian Greyhound'],
  'old-croatian-sighthound': ['Old Croatian Sighthound'],
  bakhmull: ['Bakhmull'],
  'american-staghound': ['American Staghound'],
  'kangaroo-hound': ['Kangaroo dog', 'Kangaroo hound'],
  'silken-windsprite': ['Silken Windsprite', 'Longhaired Whippet'],
  'podenco-canario': ['Podenco Canario'],
  'portuguese-podengo': ['Portuguese Podengo'],
  'podenco-andaluz': ['Andalusian Hound', 'Podenco Andaluz'],
  'peruvian-inca-orchid': ['Peruvian Hairless Dog', 'Peruvian Inca Orchid'],
  'rhodesian-ridgeback': ['Rhodesian Ridgeback'],
  'thai-ridgeback': ['Thai Ridgeback'],
  tesem: ['Tesem'],
};

function strip(html = '') {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

async function getJson(url) {
  const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' } });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.json();
}

async function leadImage(title) {
  const url = new URL('https://en.wikipedia.org/w/api.php');
  url.searchParams.set('action', 'query');
  url.searchParams.set('format', 'json');
  url.searchParams.set('titles', title);
  url.searchParams.set('redirects', '1');
  url.searchParams.set('prop', 'pageimages');
  url.searchParams.set('pithumbsize', '200');
  url.searchParams.set('pilicense', 'any');
  const data = await getJson(url);
  const page = Object.values(data.query.pages)[0];
  if (!page || page.missing !== undefined || !page.pageimage) return null;
  return { file: page.pageimage, resolvedTitle: page.title };
}

function licenseOk(name = '') {
  const n = name.toLowerCase();
  if (!n) return false;
  if (n.includes('non-commercial') || n.includes('noncommercial') || /\bnc\b/.test(n)) return false;
  if (n.includes('fair use')) return false;
  return (
    n.includes('cc0') ||
    n.includes('public domain') ||
    n.includes('cc by') ||
    n.includes('cc-by') ||
    n.includes('gfdl') ||
    n.includes('no restrictions')
  );
}

async function fileInfo(file) {
  const url = new URL('https://commons.wikimedia.org/w/api.php');
  url.searchParams.set('action', 'query');
  url.searchParams.set('format', 'json');
  url.searchParams.set('titles', `File:${file}`);
  url.searchParams.set('prop', 'imageinfo');
  url.searchParams.set('iiprop', 'url|extmetadata|mime|size');
  url.searchParams.set('iiurlwidth', '1400');
  const data = await getJson(url);
  const page = Object.values(data.query.pages)[0];
  if (!page || page.missing !== undefined || !page.imageinfo) return null;
  const ii = page.imageinfo[0];
  const meta = ii.extmetadata || {};
  const license = strip(meta.LicenseShortName?.value || meta.UsageTerms?.value || '');
  return {
    mime: ii.mime,
    size: ii.size,
    width: ii.width,
    height: ii.height,
    url: ii.url,
    thumb: ii.thumburl || ii.url,
    license,
    licenseUrl: meta.LicenseUrl?.value || '',
    artist: strip(meta.Artist?.value || meta.Credit?.value || 'Wikimedia Commons contributor'),
    description: strip(meta.ImageDescription?.value || '').slice(0, 280),
    sourceUrl: `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(file).replace(/%20/g, '_')}`,
  };
}

const credits = {};
const misses = [];
await mkdir('public/images/breeds', { recursive: true });

for (const [slug, attempts] of Object.entries(titles)) {
  let chosen = null;
  let usedTitle = null;
  for (const title of attempts) {
    const lead = await leadImage(title);
    if (!lead) continue;
    const info = await fileInfo(lead.file);
    if (!info) continue;
    if (!licenseOk(info.license)) {
      console.log('LICENSE REJECT', slug, info.license, lead.file);
      continue;
    }
    if (!/^image\/(jpeg|png|webp)$/.test(info.mime || '')) {
      console.log('MIME REJECT', slug, info.mime, lead.file);
      continue;
    }
    chosen = { ...info, file: lead.file };
    usedTitle = lead.resolvedTitle;
    break;
  }
  if (!chosen) {
    misses.push(slug);
    console.log('MISS', slug);
    continue;
  }
  const downloadUrl = chosen.size > 1_600_000 ? chosen.thumb : chosen.url;
  const res = await fetch(downloadUrl, { headers: { 'User-Agent': UA } });
  if (!res.ok) {
    misses.push(slug);
    console.log('DOWNLOAD FAIL', slug, res.status);
    continue;
  }
  const buf = Buffer.from(await res.arrayBuffer());
  const ext = chosen.mime === 'image/png' ? 'png' : chosen.mime === 'image/webp' ? 'webp' : 'jpg';
  const filename = `${slug}.${ext}`;
  await writeFile(path.join('public/images/breeds', filename), buf);
  credits[slug] = {
    src: `/images/breeds/${filename}`,
    author: chosen.artist,
    license: chosen.license,
    licenseUrl: chosen.licenseUrl,
    sourceUrl: `https://commons.wikimedia.org/wiki/File:${chosen.file.replace(/ /g, '_')}`,
    file: chosen.file,
    description: chosen.description,
    wikipediaTitle: usedTitle,
    bytes: buf.length,
  };
  console.log('OK', slug, chosen.license, chosen.file, buf.length);
}

await writeFile('src/data/images.json', JSON.stringify(credits, null, 2));
await writeFile('src/data/image-misses.json', JSON.stringify(misses, null, 2));
console.log('done', Object.keys(credits).length, 'misses', misses.length);
