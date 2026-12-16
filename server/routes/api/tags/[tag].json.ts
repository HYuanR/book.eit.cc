import { loadBooks, toBookSummary } from '../../../utils/library'

export default defineEventHandler((event) => {
  const pathname = getRequestURL(event).pathname
  const match = pathname.match(/^\/api\/tags\/([^/]+)\.json$/)
  if (!match) {
    throw createError({ statusCode: 404, statusMessage: 'Tag Not Found' })
  }
  const tag = decodeURIComponent(match[1]!)
  const filtered = loadBooks().filter((book) => (book.tags ?? []).includes(tag))
  if (!filtered.length) {
    throw createError({ statusCode: 404, statusMessage: 'Tag Not Found' })
  }
  setResponseHeader(event, 'content-type', 'application/json; charset=utf-8')
  return {
    tag,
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
