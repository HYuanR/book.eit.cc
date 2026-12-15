import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { renderMarkdown } from 'zreader/content'
import resources from '../../../../config/resources.json'

export default defineEventHandler(async (event) => {
  const params = (event.context.params ?? {}) as Record<string, string>
  const slugParam = params.slug ?? params['slug.json'] ?? Object.values(params)[0] ?? ''
  const slug = slugParam.replace(/\.json$/, '')
  const chapter = resources.chapters.find((item) => item.slug === slug)

  if (!chapter) {
    throw createError({ statusCode: 404, statusMessage: 'Chapter Not Found' })
  }

  let source: string
  try {
    source = await readFile(
      join(process.cwd(), 'content', 'chapters', `${chapter.slug}.md`),
      'utf8',
    )
  } catch {
    throw createError({ statusCode: 404, statusMessage: 'Chapter Content Not Found' })
  }

  const rendered = await renderMarkdown(source)

  return {
    slug: chapter.slug,
    html: rendered.html,
    toc: rendered.toc,
    contentHash: rendered.contentHash,
  }
})
