import { loadBooks, toBookSummary } from '../../../utils/library'

const PAGE_SIZE = 24

export default defineEventHandler((event) => {
  const url = getRequestURL(event)
  const match = url.pathname.match(/^\/api\/categories\/([^/]+)\.json$/)
  if (!match) {
    throw createError({ statusCode: 404, statusMessage: 'Category Not Found' })
  }
  const category = decodeURIComponent(match[1]!)
  const filtered = loadBooks().filter((book) => (book.category || '未分类') === category)
  if (!filtered.length) {
    throw createError({ statusCode: 404, statusMessage: 'Category Not Found' })
  }
  const page = Math.max(1, Number(url.searchParams.get('page')) || 1)
  const total = filtered.length
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const slice = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)
  setResponseHeader(event, 'content-type', 'application/json; charset=utf-8')
  return {
    category,
    total,
    page: safePage,
    pageSize: PAGE_SIZE,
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
