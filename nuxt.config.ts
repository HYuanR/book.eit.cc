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

const BOOKS_PER_PAGE = 24
const categoryCounts = new Map<string, number>()
const tagCounts = new Map<string, number>()
for (const book of books) {
  const category = book.category || '未分类'
  categoryCounts.set(category, (categoryCounts.get(category) || 0) + 1)
  for (const tag of new Set(book.tags ?? [])) {
    tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1)
  }
}
const categories = [...categoryCounts.keys()]
const tags = [...tagCounts.keys()]
const browsePageCount = (count: number) => Math.max(1, Math.ceil(count / BOOKS_PER_PAGE))

const libraryRoutes = books.flatMap((book) => [
  `/books/${book.id}/`,
  ...book.chapters.map((chapter) => `/books/${book.id}/${chapter.slug}/`),
])

const browseRoutes = [
  ...categories.flatMap((category) => {
    const pages = browsePageCount(categoryCounts.get(category) || 0)
    return [
      `/categories/${encodeURIComponent(category)}/`,
      ...Array.from({ length: pages - 1 }, (_, index) => `/categories/${encodeURIComponent(category)}/page/${index + 2}/`),
    ]
  }),
  ...tags.flatMap((tag) => {
    const pages = browsePageCount(tagCounts.get(tag) || 0)
    return [
      `/tags/${encodeURIComponent(tag)}/`,
      ...Array.from({ length: pages - 1 }, (_, index) => `/tags/${encodeURIComponent(tag)}/page/${index + 2}/`),
    ]
  }),
]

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
    head: {
      script: [
        {
          src: 'https://cloud.umami.is/script.js',
          defer: true,
          'data-website-id': '935b2942-55e8-4700-a6af-0e9187ef207a',
        },
      ],
    },
  },
  experimental: {
    prerenderErrorPages: [404],
  },
  // 中文动态路由在客户端 SPA 跳转时需要显式声明已预渲染，确保加载对应 _payload.json 而不是请求不存在的 /api
  routeRules: {
    '/categories/**': { prerender: true },
    '/tags/**': { prerender: true },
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
