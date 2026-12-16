import { loadResourceConfig } from '../utils/resourceConfig'
import { loadBooks } from '../utils/library'

export default defineEventHandler((event) => {
  const resources = loadResourceConfig()
  setResponseHeader(event, 'content-type', 'application/xml; charset=utf-8')

  const baseUrl = resources.site.url.replace(/\/$/, '')
  const defaultLastmod = resources.site.updatedAt
  const books = loadBooks()
  const categories = [...new Set(books.map((book) => book.category).filter(Boolean))] as string[]
  const tags = [...new Set(books.flatMap((book) => book.tags ?? []))]

  const staticPages = [
    '/about/',
    '/feedback/',
    '/infringement/',
    '/search/',
    '/categories/',
    '/tags/',
  ]

  const entries = [
    { loc: `${baseUrl}/`, lastmod: defaultLastmod },
    ...books.flatMap((book) => {
      const bookLastmod = book.updatedAt || defaultLastmod
      return [
        { loc: `${baseUrl}/books/${book.id}/`, lastmod: bookLastmod },
        ...book.chapters.map((chapter) => ({
          loc: `${baseUrl}/books/${book.id}/${chapter.slug}/`,
          lastmod: chapter.updatedAt || bookLastmod,
        })),
      ]
    }),
    ...categories.map((category) => ({
      loc: `${baseUrl}/categories/${encodeURIComponent(category)}/`,
      lastmod: defaultLastmod,
    })),
    ...tags.map((tag) => ({
      loc: `${baseUrl}/tags/${encodeURIComponent(tag)}/`,
      lastmod: defaultLastmod,
    })),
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
