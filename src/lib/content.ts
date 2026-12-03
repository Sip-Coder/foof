import type { Breed, ImageCredit, Rescue } from './types';
import { categoryLabel } from './types';
import fullA from '../data/full-a.json';
import fullB from '../data/full-b.json';
import briefs from '../data/briefs.json';
import imagesJson from '../data/images.json';
import rescuesJson from '../data/rescues.json';

export const breeds = [...(fullA as Breed[]), ...(fullB as Breed[]), ...(briefs as Breed[])].sort((a, b) =>
  a.name.localeCompare(b.name),
);

export const images = imagesJson as Record<string, ImageCredit>;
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

export const usStates = [...new Set(rescues.flatMap((rescue) => rescue.states))].sort((a, b) =>
  a.localeCompare(b),
);

export const countries = [...new Set(rescues.map((rescue) => rescue.country))].sort((a, b) =>
  a.localeCompare(b),
);
