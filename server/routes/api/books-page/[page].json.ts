import { loadBooks, toBookSummary } from '../../../utils/library'

const PAGE_SIZE = 24

export default defineEventHandler((event) => {
  const pathname = getRequestURL(event).pathname
  const match = pathname.match(/^\/api\/books-page\/(\d+)\.json$/)
  if (!match) {
    throw createError({ statusCode: 404, statusMessage: 'Page Not Found' })
  }
  const page = Number(match[1])
  const books = loadBooks()
  const total = books.length
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  if (!Number.isInteger(page) || page < 1 || page > totalPages) {
    throw createError({ statusCode: 404, statusMessage: 'Page Not Found' })
  }
  const slice = books.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  setResponseHeader(event, 'content-type', 'application/json; charset=utf-8')
  return {
    page,
    pageSize: PAGE_SIZE,
    total,
    totalPages,
    books: slice.map((book) => {
      const summary = toBookSummary(book)
      return {
        id: summary.id,
        title: summary.title,
        author: summary.author,
        description: summary.description,
        cover: summary.cover,
        tags: summary.tags,
        category: summary.category,
        year: summary.year,
        rating: summary.rating,
        language: summary.language,
        updatedAt: summary.updatedAt,
        chapterCount: summary.chapterCount,
      }
    }),
  }
})
