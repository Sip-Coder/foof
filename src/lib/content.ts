import type { Breed, ImageCredit, Rescue } from './types';
import { categoryLabel } from './types';
import fullA from '../data/full-a.json';
import fullB from '../data/full-b.json';
import briefs from '../data/briefs.json';
import imagesJson from '../data/images.json';
import galleryJson from '../data/gallery.json';
import rescuesJson from '../data/rescues.json';

export const breeds = [...(fullA as Breed[]), ...(fullB as Breed[]), ...(briefs as Breed[])].sort((a, b) =>
  a.name.localeCompare(b.name),
);

export const images = imagesJson as Record<string, ImageCredit>;
export const galleries = galleryJson as Record<string, ImageCredit[]>;
export const rescues = rescuesJson as Rescue[];

export function getBreed(slug: string) {
  return breeds.find((breed) => breed.slug === slug);
}

export function labelFor(breed: Breed) {
  return categoryLabel[breed.category];
}

export function rescuesFor(slug: string) {
  const specific = rescues.filter((rescue) => rescue.breeds.includes(slug));
  const specificIds = new Set(specific.map((rescue) => rescue.id));
  const general = rescues.filter((rescue) => rescue.generalSighthound && !specificIds.has(rescue.id));
  return { specific, general };
}

/**
 * Rank related entries from the encyclopedia's existing classification data.
 * Shared regions carry the most weight, followed by the same category/type.
 * Name order makes ties stable across builds.
 */
export function relatedBreedsFor(breed: Breed, limit = 5) {
  const regions = new Set(breed.regions);
  return breeds
    .filter((candidate) => candidate.slug !== breed.slug)
    .map((candidate) => {
      const sharedRegions = candidate.regions.filter((region) => regions.has(region)).length;
      const sameCategory = candidate.category === breed.category;
      return {
        breed: candidate,
        score: sharedRegions * 4 + (sameCategory ? 3 : 0),
      };
    })
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score || a.breed.name.localeCompare(b.breed.name))
    .slice(0, Math.max(3, Math.min(6, limit)))
    .map(({ breed: candidate }) => candidate);
}

export const usStates = [...new Set(rescues.flatMap((rescue) => rescue.states))].sort((a, b) =>
  a.localeCompare(b),
);

export const countries = [...new Set(rescues.map((rescue) => rescue.country))].sort((a, b) =>
  a.localeCompare(b),
);
