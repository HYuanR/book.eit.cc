import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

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
  return join(process.cwd(), '.resource-cache', 'books')
}

export function loadBooks(): BookManifest[] {
  const dir = booksDirectory()
  if (!existsSync(dir)) return []

  return readdirSync(dir)
    .filter((file) => file.endsWith('.json'))
    .map((file) => JSON.parse(readFileSync(join(dir, file), 'utf8')) as BookManifest)
    .sort(
      (a, b) =>
        (a.order ?? 9999) - (b.order ?? 9999)
        || a.title.localeCompare(b.title, 'zh-CN'),
    )
}

export function loadBook(bookId: string): BookManifest | undefined {
  return loadBooks().find((book) => book.id === bookId)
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

export function chapterFilePath(bookId: string, slug: string) {
  return join(process.cwd(), '.resource-cache', 'content', 'books', bookId, `${slug}.md`)
}
