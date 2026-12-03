import { readFile, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const PUBLIC_DOMAIN_URL = 'https://commons.wikimedia.org/wiki/Commons:Copyright_tags#Public_domain';
const illustrations = {
  'levriero-sardo': {
    src: '/images/illustrations/levriero-sardo-illustration.webp',
    description: 'Editorial illustration of a short-coated Sardinian sighthound in Mediterranean scrub; no verified breed photograph was available.',
  },
  'old-croatian-sighthound': {
    src: '/images/illustrations/old-croatian-sighthound-illustration.webp',
    description: 'Cautious editorial reconstruction of a generalized historical Balkan sighthound; the extinct breed has no verified photograph or complete standard.',
  },
  'patagonian-greyhound': {
    src: '/images/illustrations/patagonian-greyhound-illustration.webp',
    description: 'Editorial illustration of a wire-coated Patagonian hunting sighthound in open steppe; no licensed verified breed photograph was found.',
  },
  'mahratta-greyhound': {
    src: '/images/illustrations/mahratta-greyhound-illustration.webp',
    description: 'Interpretive natural-history illustration of the short-coated historical Mahratta Greyhound type described in nineteenth-century sporting accounts.',
  },
};

const descriptionOverrides = {
  hortaya: 'A Hortaya Borzaya standing outdoors.',
  tesem: 'Line drawing of two prick-eared, curled-tail Tesem-type dogs known from ancient Egyptian art.',
};

const images = JSON.parse(await readFile('src/data/images.json', 'utf8'));
for (const [slug, illustration] of Object.entries(illustrations)) {
  images[slug] = {
    ...illustration,
    kind: 'illustration',
    author: 'Illustration generated for Foof',
    license: 'Original illustration',
    licenseUrl: '',
    sourceUrl: '',
    file: path.basename(illustration.src),
  };
}

for (const [slug, credit] of Object.entries(images)) {
  delete credit.downloadUrl;
  delete credit.commonsCategories;
  credit.kind ||= 'photograph';
  if (slug === 'kangaroo-hound' || slug === 'tesem' || slug === 'kaikadi') credit.kind = 'illustration';
  if (credit.license === 'Public domain') credit.licenseUrl = PUBLIC_DOMAIN_URL;
  if (credit.sourceUrl) {
    credit.sourceUrl = credit.sourceUrl
      .replace('http://commons.wikimedia.org/', 'https://commons.wikimedia.org/')
      .replace('/wiki/File%3A', '/wiki/File:');
  }
  credit.description ||= descriptionOverrides[slug] || credit.file.replace(/\.[^.]+$/, '').replaceAll('_', ' ');
  const file = path.join('public', credit.src.replace(/^\//, ''));
  const metadata = await sharp(file).metadata();
  credit.width = metadata.width;
  credit.height = metadata.height;
  credit.bytes = (await stat(file)).size;
}

const gallery = JSON.parse(await readFile('src/data/gallery.json', 'utf8'));
for (const [key, items] of Object.entries(gallery)) {
  for (const credit of items) {
    delete credit.downloadUrl;
    delete credit.commonsCategories;
    if (credit.license === 'Public domain') credit.licenseUrl = PUBLIC_DOMAIN_URL;
    credit.sourceUrl = credit.sourceUrl
      .replace('http://commons.wikimedia.org/', 'https://commons.wikimedia.org/')
      .replace('/wiki/File%3A', '/wiki/File:');
    if (key === 'culture') credit.kind = 'artwork';
  }
}

await writeFile('src/data/images.json', `${JSON.stringify(images, null, 2)}\n`);
await writeFile('src/data/gallery.json', `${JSON.stringify(gallery, null, 2)}\n`);
await writeFile('src/data/image-misses.json', '[]\n');
console.log(`normalized ${Object.keys(images).length} leads and ${Object.values(gallery).flat().length} gallery images`);
