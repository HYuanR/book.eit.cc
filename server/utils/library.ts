import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

function getResourceCacheDir() {
  return process.env.BOOK_RESOURCE_CACHE || join(tmpdir(), 'book-eit-cc-resource-cache')
}

export interface BookChapter {
  slug: string
  title: string
  description?: string
  label?: string
  number?: string
  part?: string
  updatedAt?: string
}

export interface BookManifest {
  id: string
  title: string
  author: string
  authorRole?: string
  translator?: string
  description: string
  cover?: string
  tags?: string[]
  category?: string
  year?: string
  rating?: number
  language?: string
  highlights?: string[]
  order?: number
  updatedAt?: string
  downloadUrl?: string
  resourceSite?: {
    id: string
    name: string
    baseUrl: string
  }
  chapters: BookChapter[]
}

export interface BookSummary {
  id: string
  title: string
  author: string
  description: string
  cover?: string
  tags: string[]
  category: string
  year: string
  rating: number | null
  language: string
  updatedAt?: string
  chapterCount: number
  downloadUrl?: string
  resourceSite?: {
    id: string
    name: string
    baseUrl: string
  }
}

function booksDirectory() {
  return join(getResourceCacheDir(), 'books')
}

// 书站只保留路由和展示所需元数据：去掉正文摘录类字段，确保章节正文不进入书站构建产物
function projectBookForBookSite(book: BookManifest): BookManifest {
  const { highlights: _highlights, ...rest } = book
  return {
    ...rest,
    chapters: book.chapters.map((chapter) => {
      const { description: _description, ...chapterRest } = chapter
      return chapterRest
    }),
  }
}

// 构建期同一进程会反复调用这些函数渲染上万个页面，必须缓存，避免每次请求都重读全部清单
let booksCache: BookManifest[] | null = null
let booksByIdCache: Map<string, BookManifest> | null = null

export function loadBooks(): BookManifest[] {
  if (booksCache) return booksCache
  const dir = booksDirectory()
  if (!existsSync(dir)) return []

  booksCache = readdirSync(dir)
    .filter((file) => file.endsWith('.json'))
    .map((file) => projectBookForBookSite(JSON.parse(readFileSync(join(dir, file), 'utf8')) as BookManifest))
    .sort(
      (a, b) =>
        (a.order ?? 9999) - (b.order ?? 9999)
        || a.title.localeCompare(b.title, 'zh-CN'),
    )
  return booksCache
}

export function loadBook(bookId: string): BookManifest | undefined {
  if (!booksByIdCache) {
    booksByIdCache = new Map(loadBooks().map((book) => [book.id, book]))
  }
  return booksByIdCache.get(bookId)
}

export function toBookSummary(book: BookManifest): BookSummary {
  return {
    id: book.id,
    title: book.title,
    author: book.author,
    description: book.description,
    cover: book.cover,
    tags: book.tags ?? [],
    category: book.category ?? '未分类',
    year: book.year ?? '',
    rating: book.rating ?? null,
    language: book.language ?? 'zh-CN',
    updatedAt: book.updatedAt,
    chapterCount: book.chapters.length,
    downloadUrl: book.downloadUrl,
    resourceSite: book.resourceSite,
  }
}

