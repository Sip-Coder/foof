import { readFile, access } from 'node:fs/promises';
import path from 'node:path';

const images = JSON.parse(await readFile('src/data/images.json', 'utf8'));
let failed = 0;
for (const [slug, credit] of Object.entries(images)) {
  const file = path.join('public', credit.src);
  try {
    await access(file);
    if (!credit.license || !credit.author || !credit.sourceUrl) {
      console.error('META', slug);
      failed += 1;
    }
  } catch {
    console.error('MISSING', slug, file);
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
console.log(`breeds ${breeds.length}, images ${Object.keys(images).length}, problems ${failed}`);
if (failed) process.exit(1);
