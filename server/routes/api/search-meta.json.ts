import { loadBooks } from '../../utils/library'

export default defineEventHandler((event) => {
  setResponseHeader(event, 'content-type', 'application/json; charset=utf-8')
  const books = loadBooks()
  return {
    total: books.length,
    categories: [...new Set(books.map((book) => book.category).filter(Boolean))],
    authors: [...new Set(books.map((book) => book.author).filter(Boolean))],
    tags: [...new Set(books.flatMap((book) => book.tags ?? []))],
    years: [...new Set(books.map((book) => book.year).filter(Boolean))],
  }
})
