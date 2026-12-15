import type { BookMeta } from 'zreader/react'

export function useBookCatalog() {
  const config = useResources()

  const book: BookMeta = {
    id: config.book.id,
    title: config.book.title,
    authors: config.book.author ? [config.book.author] : [],
    description: config.book.description,
    chapters: config.chapters.map((chapter, index) => ({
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
    book,
    books: [book],
  }
}

export function readerHrefFor(_bookId: string, chapterId?: string, hash?: string) {
  if (!chapterId) return '/chapter/'

  const base = `/chapter/${encodeURIComponent(chapterId)}/`
  return hash ? `${base}#${hash}` : base
}
