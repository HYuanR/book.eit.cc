import { readFile } from 'node:fs/promises'
import { renderMarkdown } from 'zreader/content'
import { chapterFilePath, loadBook } from '../../../../../utils/library'

export default defineEventHandler(async (event) => {
  const pathname = getRequestURL(event).pathname
  const match = pathname.match(/^\/api\/books\/([^/]+)\/chapters\/([^/]+)\.json$/)

  if (!match) {
    throw createError({ statusCode: 404, statusMessage: 'Chapter Not Found' })
  }

  const bookId = decodeURIComponent(match[1]!)
  const slug = decodeURIComponent(match[2]!)
  const book = loadBook(bookId)
  const chapter = book?.chapters.find((item) => item.slug === slug)

  if (!book || !chapter) {
    throw createError({ statusCode: 404, statusMessage: 'Chapter Not Found' })
  }

  let source: string
  try {
    source = await readFile(chapterFilePath(bookId, slug), 'utf8')
  } catch {
    throw createError({ statusCode: 404, statusMessage: 'Chapter Content Not Found' })
  }

  const rendered = await renderMarkdown(source)

  setResponseHeader(event, 'content-type', 'application/json; charset=utf-8')
  return {
    bookId,
    slug,
    html: rendered.html,
    toc: rendered.toc,
    contentHash: rendered.contentHash,
  }
})
