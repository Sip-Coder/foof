import { readFile, access } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const images = JSON.parse(await readFile('src/data/images.json', 'utf8'));
const gallery = JSON.parse(await readFile('src/data/gallery.json', 'utf8'));
const misses = JSON.parse(await readFile('src/data/image-misses.json', 'utf8'));
let failed = 0;
const acceptedLicense = /^(?:CC0|Public domain|CC BY(?:-SA)? \d(?:\.\d)?|Original illustration)$/i;

async function checkCredit(label, credit) {
  const relative = credit.src?.replace(/^\//, '');
  const file = path.join('public', relative || '');
  if (!relative || relative.includes('..') || !credit.src.startsWith('/images/')) {
    console.error('PATH', label, credit.src);
    failed += 1;
    return;
  }
  try {
    await access(file);
    const metadata = await sharp(file).metadata();
    if (metadata.width !== credit.width || metadata.height !== credit.height) {
      console.error('DIMENSIONS', label, `${credit.width}x${credit.height}`, `${metadata.width}x${metadata.height}`);
      failed += 1;
    }
  } catch {
    console.error('MISSING', label, file);
    failed += 1;
  }

  const isOriginal = credit.kind === 'illustration' && credit.license === 'Original illustration';
  if (!credit.license || !acceptedLicense.test(credit.license) || !credit.author || !credit.description) {
    console.error('META', label);
    failed += 1;
  }
  if (isOriginal) {
    if (credit.sourceUrl || credit.licenseUrl) {
      console.error('ORIGINAL URL', label);
      failed += 1;
    }
  } else if (!credit.sourceUrl?.startsWith('https://commons.wikimedia.org/wiki/File:') || !credit.licenseUrl?.startsWith('https://')) {
    console.error('CREDIT URL', label);
    failed += 1;
  }
}

const breeds = [
  ...JSON.parse(await readFile('src/data/full-a.json', 'utf8')),
  ...JSON.parse(await readFile('src/data/full-b.json', 'utf8')),
  ...JSON.parse(await readFile('src/data/briefs.json', 'utf8')),
];
const slugs = new Set(breeds.map((breed) => breed.slug));
if (slugs.size !== breeds.length) {
  console.error('DUPLICATE SLUGS');
  failed += 1;
}

for (const breed of breeds) {
  if (!images[breed.slug]) {
    console.error('NO LEAD', breed.slug);
    failed += 1;
  }
}
for (const slug of Object.keys(images)) {
  if (!slugs.has(slug)) {
    console.error('ORPHAN LEAD', slug);
    failed += 1;
  }
}

const actualMisses = breeds.filter((breed) => !images[breed.slug]).map((breed) => breed.slug).sort();
if (JSON.stringify([...misses].sort()) !== JSON.stringify(actualMisses)) {
  console.error('STALE MISSES', misses, 'actual', actualMisses);
  failed += 1;
}

for (const [slug, credit] of Object.entries(images)) await checkCredit(`lead:${slug}`, credit);
for (const [key, items] of Object.entries(gallery)) {
  if (!slugs.has(key) && key !== 'culture' && key !== 'mixes') {
    console.error('ORPHAN GALLERY', key);
    failed += 1;
  }
  if (!Array.isArray(items) || items.length < 1) {
    console.error('EMPTY GALLERY', key);
    failed += 1;
    continue;
  }
  for (const [index, credit] of items.entries()) await checkCredit(`gallery:${key}:${index + 1}`, credit);
}

console.log(
  `breeds ${breeds.length}, leads ${Object.keys(images).length}, gallery images ${Object.values(gallery).flat().length}, misses ${misses.length}, problems ${failed}`,
);
if (failed) process.exit(1);
