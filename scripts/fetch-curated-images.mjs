import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const UA = 'FoofEncyclopedia/0.2 (image curation; https://sip-coder.github.io/foof/)';
const COMMONS_API = 'https://commons.wikimedia.org/w/api.php';
const PUBLIC_DOMAIN_URL = 'https://commons.wikimedia.org/wiki/Commons:Copyright_tags#Public_domain';

const leads = {
  'american-staghound': 'Custer Staghounds.jpg',
  bakhmull: 'Christopher-el-Bark.jpg',
  chippiparai: 'Nipper. 14 months old Chippiparai dog.jpg',
  'kritikos-lagonikos': 'The female Kritikos Lagonikos Artemis.jpg',
  'podenco-andaluz': 'Podenco andaluz.jpg',
  'silken-windsprite': 'Windsprite-red1.jpg',
};

const galleries = {
  greyhound: [
    'A greyhound sights geese.jpg',
    'A male domestic greyhound.jpg',
  ],
  whippet: [
    'Fireworks Whippets.jpg',
    'A whippet in the forests of Sweden.jpg',
  ],
  'italian-greyhound': [
    '00000 Charcik Włoski błękitny.jpg',
    'Charciki Włoskie - siwy i czarny.jpg',
  ],
  saluki: [
    'Chart perski bieg licencyjny 19.09.09 p.jpg',
    'Baby saluki.jpg',
  ],
  'afghan-hound': [
    'Afghan Hound blond portrait.jpg',
    'Afghan Hound (46041201775).jpg',
  ],
  borzoi: [
    '0C2A9965.jpg',
    'Black and white borzoi.jpg',
  ],
  'irish-wolfhound': [
    'Coursing irish wolfhounds.jpg',
    'Cuthbert & Ceileidh (2424792099).jpg',
  ],
  'scottish-deerhound': [
    'Deerhound w biegu.jpg',
    'Carmen Festina, Doris Daniela Festina.jpg',
  ],
  azawakh: [
    'Azawakh bieg finałowy 19.09.09 p.jpg',
    'Azawakh 2018.jpg',
  ],
  sloughi: [
    'Palestine, Wadi Qelt, Landscape with the dog Sloughi.jpg',
    'Sloughi at show.jpg',
  ],
  'galgo-espanol': [
    'Galga à poils durs.JPG',
    'Galga Galguitos Galguitas.jpg',
  ],
  'pharaoh-hound': [
    'Klieb tal-Fenek hunting.jpg',
    'Malta - Mellieha - Triq Selmun - Pharaoh Hound 01 ies.jpg',
  ],
  'ibizan-hound': [
    'Ibizaduro-piebald1.jpg',
    'Ibizaliso-piebald1.jpg',
  ],
  cirneco: [
    "CIRNECO DELL'ETNA, FEMMINA 3 ANNI.jpg",
    "Agata Cirneco dell'Etna.jpg",
  ],
  'magyar-agar': [
    "Lévrier hongrois dans l'eau.jpg",
    'Brindle Hungarian Greyhound.jpg',
  ],
  'chart-polski': [
    'Chart polski bieg finałowy Luk full seed 33,75 p.jpg',
    'Chart Polski.jpg',
  ],
  taigan: [
    'Taigan 1.jpg',
    'Tajgan MB 002.jpg',
  ],
  'kazakh-tazy': [
    'Chart środkowoazjatycki Unur 1.jpg',
    'Kazakh Tazies compete at the World Dog Show 2026, Bologna, Italy (55331763862).jpg',
  ],
  lurcher: [
    'Full stretch.jpg',
    'Brown lurcher.jpg',
  ],
  'silken-windhound': [
    'Silkenwindhoundsilken-b&w1.jpg',
    'Silkenwindhoundsilken-r&w2.jpg',
  ],
  'mudhol-hound': [
    'Pashmi Hound Dog Show 2026 Ooty May26 A7CR 10774.jpg',
  ],
  culture: [
    'A Greyhound in a Landscape.jpg',
    'Carl Reichert Persian Greyhounds.jpg',
  ],
  mixes: [
    'Hi Dad.jpg',
    'Brindlelurcher.jpg',
  ],
};

const captionOverrides = {
  'A Greyhound in a Landscape.jpg': 'A Greyhound in a Landscape, painted by Charles Henry Schwanfelder.',
  'Carl Reichert Persian Greyhounds.jpg': 'Persian Greyhounds, painted by Carl Reichert.',
  'Hi Dad.jpg': 'A first-cross Greyhound–Collie lurcher.',
  'Custer Staghounds.jpg': 'General Custer with documented American Staghounds in the foreground.',
  'Pashmi Hound Dog Show 2026 Ooty May26 A7CR 10774.jpg': 'A Pashmi (feathered Mudhol/Caravan) hound at a 2026 Ooty dog show.',
};

const authorOverrides = {
  'Pashmi Hound Dog Show 2026 Ooty May26 A7CR 10774.jpg': 'Timothy A. Gonsalves',
};

function strip(html = '') {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

function acceptedLicense(name = '') {
  const normalized = name.toLowerCase().replaceAll('-', ' ');
  return (
    normalized === 'cc0' ||
    normalized === 'public domain' ||
    normalized.startsWith('cc by ') ||
    normalized.startsWith('cc by sa ')
  );
}

async function commons(params) {
  const url = new URL(COMMONS_API);
  for (const [key, value] of Object.entries({ action: 'query', format: 'json', ...params })) {
    url.searchParams.set(key, value);
  }
  const response = await fetch(url, {
    headers: { 'User-Agent': UA, Accept: 'application/json' },
  });
  if (!response.ok) throw new Error(`Commons API ${response.status}: ${url}`);
  return response.json();
}

function delay(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

async function downloadResponse(url) {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const response = await fetch(url, { headers: { 'User-Agent': UA } });
    if (response.ok || response.status !== 429) return response;
    await delay(1_000 * (attempt + 1));
  }
  return fetch(url, { headers: { 'User-Agent': UA } });
}

async function getFile(file) {
  const data = await commons({
    titles: `File:${file}`,
    prop: 'imageinfo|categories',
    iiprop: 'url|extmetadata|mime|size',
    iiurlwidth: '1600',
    cllimit: 'max',
  });
  const page = Object.values(data.query?.pages || {})[0];
  const info = page?.imageinfo?.[0];
  if (!info || page.missing !== undefined) throw new Error(`Commons file not found: ${file}`);
  if (!/^image\/(?:jpeg|png|webp)$/.test(info.mime || '')) throw new Error(`Unsupported image type for ${file}: ${info.mime}`);

  const metadata = info.extmetadata || {};
  const license = strip(metadata.LicenseShortName?.value || metadata.UsageTerms?.value || '');
  if (!acceptedLicense(license)) throw new Error(`Rejected license for ${file}: ${license || '(none)'}`);

  const categories = (page.categories || []).map(({ title }) => title.replace(/^Category:/, ''));
  return {
    downloadUrl: info.thumburl || info.url,
    author: authorOverrides[file] || strip(metadata.Artist?.value || metadata.Credit?.value || 'Wikimedia Commons contributor'),
    license,
    licenseUrl: (metadata.LicenseUrl?.value || (license === 'Public domain' ? PUBLIC_DOMAIN_URL : '')).replace(/^http:/, 'https:'),
    sourceUrl: `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(file).replaceAll('%20', '_')}`,
    file,
    description: captionOverrides[file] || strip(metadata.ImageDescription?.value || '') || file.replace(/\.[^.]+$/, ''),
    commonsCategories: categories,
  };
}

async function download(file, destination) {
  const metadata = await getFile(file);
  if (!metadata.licenseUrl.startsWith('https://')) throw new Error(`Missing HTTPS license URL for ${file}`);
  const response = await downloadResponse(metadata.downloadUrl);
  if (!response.ok) throw new Error(`Download ${response.status}: ${file}`);
  const input = Buffer.from(await response.arrayBuffer());
  const output = await sharp(input)
    .rotate()
    .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 80, effort: 5 })
    .toBuffer();
  const dimensions = await sharp(output).metadata();
  await writeFile(destination, output);
  const { downloadUrl: _downloadUrl, commonsCategories: _commonsCategories, ...credit } = metadata;
  return {
    src: `/${path.relative('public', destination).split(path.sep).join('/')}`,
    kind: 'photograph',
    ...credit,
    width: dimensions.width,
    height: dimensions.height,
    bytes: output.length,
  };
}

await mkdir('public/images/breeds', { recursive: true });
await mkdir('public/images/gallery', { recursive: true });

const images = JSON.parse(await readFile('src/data/images.json', 'utf8'));
for (const [slug, file] of Object.entries(leads)) {
  const destination = path.join('public/images/breeds', `${slug}.webp`);
  images[slug] = await download(file, destination);
  console.log('LEAD', slug, images[slug].license, images[slug].bytes, file);
}

const gallery = {};
for (const [key, files] of Object.entries(galleries)) {
  gallery[key] = [];
  for (const [index, file] of files.entries()) {
    const filename = key === 'mudhol-hound'
      ? 'mudhol-hound-pashmi-ooty.webp'
      : `${key}-${index + 1}.webp`;
    const destination = path.join('public/images/gallery', filename);
    const item = await download(file, destination);
    if (key === 'culture') item.kind = 'artwork';
    gallery[key].push(item);
    console.log('GALLERY', key, index + 1, item.license, item.bytes, file);
  }
}

await writeFile('src/data/images.json', `${JSON.stringify(images, null, 2)}\n`);
await writeFile('src/data/gallery.json', `${JSON.stringify(gallery, null, 2)}\n`);
console.log('done', Object.keys(leads).length, 'leads and', Object.values(gallery).flat().length, 'gallery images');
