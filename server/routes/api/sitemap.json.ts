import { loadBooks } from '../../utils/library'

export default defineEventHandler((event) => {
  setResponseHeader(event, 'content-type', 'application/json; charset=utf-8')
  return loadBooks().map((book) => ({
    id: book.id,
    title: book.title,
    author: book.author,
    chapters: book.chapters.map((chapter) => ({
      slug: chapter.slug,
      title: chapter.title,
      label: chapter.label,
    })),
  }))
})
