import { loadBook } from '../../../utils/library'

export default defineEventHandler((event) => {
  const pathname = getRequestURL(event).pathname
  const match = pathname.match(/^\/api\/books\/([^/]+)\.json$/)

  if (!match) {
    throw createError({ statusCode: 404, statusMessage: 'Book Not Found' })
  }

  const bookId = decodeURIComponent(match[1]!)
  const book = loadBook(bookId)

  if (!book) {
    throw createError({ statusCode: 404, statusMessage: 'Book Not Found' })
  }

  setResponseHeader(event, 'content-type', 'application/json; charset=utf-8')
  return book
})
