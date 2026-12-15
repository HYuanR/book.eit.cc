import { readFile } from 'node:fs/promises'
import { chapterFilePath, loadBooks } from '../../utils/library'

function markdownToText(markdown: string) {
  return markdown
    .replace(/```[\s\S]*?```/g, (block) => block.replace(/```[^\n]*\n?/g, ''))
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^>\s?/gm, '')
    .replace(/[*_`~]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

export default defineEventHandler(async (event) => {
  const entries = []

  for (const book of loadBooks()) {
    for (const chapter of book.chapters) {
      let source = ''
      try {
        source = await readFile(chapterFilePath(book.id, chapter.slug), 'utf8')
      } catch {
        source = ''
      }

      entries.push({
        bookId: book.id,
        bookTitle: book.title,
        author: book.author,
        category: book.category ?? '未分类',
        tags: book.tags ?? [],
        year: book.year ?? '',
        rating: book.rating ?? null,
        language: book.language ?? 'zh-CN',
        slug: chapter.slug,
        title: chapter.title,
        label: chapter.label ?? '',
        part: chapter.part ?? '',
        description: chapter.description ?? '',
        highlights: book.highlights ?? [],
        content: markdownToText(source),
        comments: [],
      })
    }
  }

  setResponseHeader(event, 'content-type', 'application/json; charset=utf-8')
  return entries
})
