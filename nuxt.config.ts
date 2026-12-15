import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

interface BookConfig {
  id: string
  chapters: Array<{ slug: string }>
}

const booksDir = join(process.cwd(), 'config', 'books')
const books = readdirSync(booksDir)
  .filter((file) => file.endsWith('.json'))
  .map((file) => JSON.parse(readFileSync(join(booksDir, file), 'utf8')) as BookConfig)

const libraryRoutes = books.flatMap((book) => [
  `/books/${book.id}/`,
  `/api/books/${book.id}.json`,
  ...book.chapters.flatMap((chapter) => [
    `/books/${book.id}/${chapter.slug}/`,
    `/api/books/${book.id}/chapters/${chapter.slug}.json`,
  ]),
])

export default defineNuxtConfig({
  compatibilityDate: '2026-12-16',
  devtools: { enabled: false },
  app: {
    pageTransition: { name: 'page', mode: 'out-in' },
  },
  experimental: {
    prerenderErrorPages: [404],
  },
  nitro: {
    preset: 'github_pages',
    prerender: {
      routes: [
        '/',
        '/about/',
        '/feedback/',
        '/infringement/',
        '/api/books.json',
        ...libraryRoutes,
        '/robots.txt',
        '/sitemap.xml',
        '/resources.json',
      ],
      crawlLinks: true,
      failOnError: true,
    },
  },
})
