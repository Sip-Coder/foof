import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://foof.com',
  trailingSlash: 'never',
  compressHTML: true,
});
