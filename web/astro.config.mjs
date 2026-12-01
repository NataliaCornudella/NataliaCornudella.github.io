// @ts-check
import {defineConfig} from 'astro/config'
import sanity from '@sanity/astro'
import sitemap from '@astrojs/sitemap'

export default defineConfig({
  site: 'https://nataliacornudella.com',
  trailingSlash: 'ignore',
  // Outside node_modules so CI can keep optimized images between builds (npm ci wipes node_modules)
  cacheDir: './.astro-cache',
  integrations: [
    sanity({
      projectId: 'xwugtj19',
      dataset: 'production',
      apiVersion: '2026-12-01',
      // Static build: always read fresh, published content
      useCdn: false,
    }),
    // Leave out the legacy redirect pages
    sitemap({filter: (page) => !page.endsWith('.html')}),
  ],
  image: {
    // Photos are downloaded from Sanity at build time and re-encoded locally,
    // so visitors never hit Sanity's CDN (or its bandwidth quota).
    domains: ['cdn.sanity.io'],
  },
  devToolbar: {enabled: false},
  build: {
    inlineStylesheets: 'auto',
  },
})
