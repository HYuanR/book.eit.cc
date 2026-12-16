import { loadBooks, toBookSummary } from '../../../utils/library'

export default defineEventHandler((event) => {
  const pathname = getRequestURL(event).pathname
  const match = pathname.match(/^\/api\/categories\/([^/]+)\.json$/)
  if (!match) {
    throw createError({ statusCode: 404, statusMessage: 'Category Not Found' })
  }
  const category = decodeURIComponent(match[1]!)
  const filtered = loadBooks().filter((book) => (book.category || '未分类') === category)
  if (!filtered.length) {
    throw createError({ statusCode: 404, statusMessage: 'Category Not Found' })
  }
  setResponseHeader(event, 'content-type', 'application/json; charset=utf-8')
  return {
    category,
    total: filtered.length,
    books: filtered.map((book) => {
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
