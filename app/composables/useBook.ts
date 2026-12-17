import type { BookMeta } from 'zreader/react'

export interface BookChapterItem {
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
  chapters: BookChapterItem[]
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

export function useBookCatalog(book: BookManifest) {
  const meta: BookMeta = {
    id: book.id,
    title: book.title,
    authors: book.author ? [book.author] : [],
    description: book.description,
    cover: book.cover,
    chapters: book.chapters.map((chapter, index) => ({
      id: chapter.slug,
      title: chapter.title,
      order: index + 1,
      description: chapter.description,
      part: chapter.part,
      label: chapter.label ?? `第 ${index + 1} 章`,
      number: chapter.number ?? String(index + 1),
    })),
  }

  return {
    book: meta,
    books: [meta],
  }
}

export function formatChapterCount(count: number) {
  return count <= 1 ? '全文' : `${count} 章`
}
