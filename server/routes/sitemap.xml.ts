import resources from '../../config/resources.json'
import { loadBooks } from '../utils/library'

export default defineEventHandler((event) => {
  setResponseHeader(event, 'content-type', 'application/xml; charset=utf-8')

  const baseUrl = resources.site.url.replace(/\/$/, '')
  const defaultLastmod = resources.site.updatedAt
  const staticPages = ['/about/', '/sitemap/', '/feedback/', '/infringement/']

  const entries = [
    { loc: `${baseUrl}/`, lastmod: defaultLastmod },
    ...loadBooks().flatMap((book) => {
      const bookLastmod = book.updatedAt || defaultLastmod
      return [
        { loc: `${baseUrl}/books/${book.id}/`, lastmod: bookLastmod },
        ...book.chapters.map((chapter) => ({
          loc: `${baseUrl}/books/${book.id}/${chapter.slug}/`,
          lastmod: chapter.updatedAt || bookLastmod,
        })),
      ]
    }),
    ...staticPages.map((path) => ({
      loc: `${baseUrl}${path}`,
      lastmod: defaultLastmod,
    })),
  ]

  const urls = entries
    .map(
      (entry) =>
        `  <url>\n    <loc>${entry.loc}</loc>\n    <lastmod>${entry.lastmod}</lastmod>\n  </url>`,
    )
    .join('\n')

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`
})
