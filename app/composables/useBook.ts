import type { BookMeta } from 'zreader/react'

export const BOOK_ID = 'main'

export function useBookCatalog() {
  const config = useResources()

  const book: BookMeta = {
    id: BOOK_ID,
    title: config.site.name,
    authors: config.site.author ? [config.site.author] : [],
    description: config.site.description,
    chapters: config.chapters.map((chapter, index) => ({
      id: chapter.slug,
      title: chapter.title,
      order: index + 1,
      description: chapter.description,
      label: chapter.label ?? `第 ${index + 1} 章`,
      number: chapter.number ?? String(index + 1),
    })),
  }

  return {
    book,
    books: [book],
  }
}

export function readerHrefFor(_bookId: string, chapterId?: string, hash?: string) {
  if (!chapterId) return '/chapter/'

  const base = `/chapter/${encodeURIComponent(chapterId)}/`
  return hash ? `${base}#${hash}` : base
}
