import { readFile } from 'node:fs/promises'
import { chapterFilePath, loadBook } from '../../utils/library'

export default defineEventHandler(async (event) => {
  const pathname = getRequestURL(event).pathname
  const match = pathname.match(/^\/downloads\/([^/]+)\.txt$/)

  if (!match) {
    throw createError({ statusCode: 404, statusMessage: 'Book Not Found' })
  }

  const bookId = decodeURIComponent(match[1]!)
  const book = loadBook(bookId)

  if (!book) {
    throw createError({ statusCode: 404, statusMessage: 'Book Not Found' })
  }

  const sections: string[] = [
    `《${book.title}》`,
    `作者：${book.author}`,
    '',
  ]

  for (const chapter of book.chapters) {
    let content = ''
    try {
      content = (await readFile(chapterFilePath(book.id, chapter.slug), 'utf8')).trim()
    } catch {
      content = ''
    }
    const heading = chapter.label
      ? `${chapter.label} ${chapter.title}`
      : chapter.title
    sections.push(`\n\n========================================\n${heading}\n========================================\n\n${content}`)
  }

  setResponseHeader(event, 'content-type', 'text/plain; charset=utf-8')
  return sections.join('\n')
})
