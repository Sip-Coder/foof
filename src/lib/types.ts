export type Category =
  | 'fci'
  | 'provisional'
  | 'landrace'
  | 'primitive'
  | 'mix'
  | 'modern'
  | 'historical'
  | 'contested';

export type Source = { title: string; url?: string; note?: string };
export type CultureLink = { href: string; label: string };
export type Section = { id: string; heading: string; paragraphs: string[] };

export type Breed = {
  slug: string;
  name: string;
  aka: string[];
  status: 'full' | 'brief';
  category: Category;
  regions: string[];
  originPlace: string;
  originNote: string;
  recognition: string;
  summary: string;
  temperament: string;
  size: string;
  weight: string;
  coat: string;
  lifespan: string;
  use: string;
  sections: Section[];
  facts: string[];
  sources: Source[];
  culture?: CultureLink[];
  gsod?: boolean;
};

export type ImageCredit = {
  src: string;
  kind?: 'photograph' | 'illustration' | 'artwork';
  author: string;
  license: string;
  licenseUrl: string;
  sourceUrl: string;
  file: string;
  description: string;
  width: number;
  height: number;
  bytes?: number;
};

export type Rescue = {
  id: string;
  name: string;
  url: string;
  country: string;
  states: string[];
  area: string;
  breeds: string[];
  generalSighthound: boolean;
  summary: string;
  lastVerified: string;
};

export const categoryLabel: Record<Category, string> = {
  fci: 'FCI Group 10',
  provisional: 'FCI provisional',
  landrace: 'Landrace',
  primitive: 'Primitive & podenco',
  mix: 'Lurchers & mixes',
  modern: 'Modern breed',
  historical: 'Historical',
  contested: 'Contested grouping',
};

export const regions = [
  'British Isles',
  'Europe',
  'Mediterranean',
  'Middle East',
  'Central Asia',
  'Africa',
  'South Asia',
  'East Asia',
  'Americas',
  'Australia',
];
