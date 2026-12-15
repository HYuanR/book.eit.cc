import resources from './config/resources.json'

const chapterRoutes = resources.chapters.flatMap((chapter) => [
  `/chapter/${chapter.slug}/`,
  `/api/chapters/${chapter.slug}.json`,
])

export default defineNuxtConfig({
  compatibilityDate: '2026-12-16',
  devtools: { enabled: false },
  experimental: {
    prerenderErrorPages: [404],
  },
  nitro: {
    preset: 'github_pages',
    prerender: {
      routes: [
        '/',
        '/chapter/',
        ...chapterRoutes,
        '/robots.txt',
        '/sitemap.xml',
        '/resources.json',
      ],
      crawlLinks: true,
      failOnError: true,
    },
  },
})
