import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { getResourceCacheDir } from './config/resource-cache.mjs'

interface BookConfig {
  id: string
  category?: string
  tags?: string[]
  chapters: Array<{ slug: string }>
}

const cacheDir = getResourceCacheDir()
const booksDir = join(cacheDir, 'books')
if (!existsSync(booksDir)) {
  throw new Error('Missing resource cache books. Run `node scripts/sync-resources.mjs` first (or use npm run generate).')
}
const books = readdirSync(booksDir)
  .filter((file) => file.endsWith('.json'))
  .map((file) => JSON.parse(readFileSync(join(booksDir, file), 'utf8')) as BookConfig)
  .sort((a, b) => (a.order ?? 9999) - (b.order ?? 9999))

const categories = [...new Set(books.map((book) => book.category).filter(Boolean))] as string[]
const tags = [...new Set(books.flatMap((book) => book.tags ?? []))]

const libraryRoutes = books.flatMap((book) => [
  `/books/${book.id}/`,
  ...book.chapters.map((chapter) => `/books/${book.id}/${chapter.slug}/`),
])

const browseRoutes = [
  ...categories.map((category) => `/categories/${encodeURIComponent(category)}/`),
  ...tags.map((tag) => `/tags/${encodeURIComponent(tag)}/`),
]

const BOOKS_PER_PAGE = 24
const libraryPageRoutes = Array.from(
  { length: Math.max(0, Math.ceil(books.length / BOOKS_PER_PAGE) - 1) },
  (_, index) => `/page/${index + 2}/`,
)

export default defineNuxtConfig({
  compatibilityDate: '2026-12-16',
  devtools: { enabled: false },
  // 构建期资源元数据放在系统临时目录，book 目录不落任何书籍数据文件
  alias: {
    '~resource-cache': cacheDir,
  },
  vite: {
    server: {
      fs: {
        allow: [process.cwd(), cacheDir],
      },
    },
  },
  // 页面切换不使用淡入淡出，直接即时切换
  app: {
    pageTransition: false,
  },
  experimental: {
    prerenderErrorPages: [404],
  },
  nitro: {
    preset: 'github_pages',
    prerender: {
      routes: [
        '/',
        ...libraryPageRoutes,
        '/about/',
        '/feedback/',
        '/infringement/',
        '/search/',
        '/categories/',
        '/tags/',
        ...libraryRoutes,
        ...browseRoutes,
        '/robots.txt',
        '/sitemap.xml',
      ],
      ignore: ['/api', '/downloads', '/resources.json'],
      crawlLinks: true,
      failOnError: true,
    },
  },
})
