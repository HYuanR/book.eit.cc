export default defineNuxtConfig({
  compatibilityDate: '2026-12-16',
  devtools: { enabled: false },
  experimental: {
    prerenderErrorPages: [404],
  },
  nitro: {
    preset: 'github_pages',
    prerender: {
      routes: ['/', '/chapter/', '/robots.txt', '/sitemap.xml', '/resources.json'],
      crawlLinks: true,
      failOnError: true,
    },
  },
})
