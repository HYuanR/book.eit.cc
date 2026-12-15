import resources from '../../config/resources.json'

export default defineEventHandler((event) => {
  setResponseHeader(event, 'content-type', 'application/xml; charset=utf-8')

  const baseUrl = resources.site.url.replace(/\/$/, '')
  const defaultLastmod = resources.site.updatedAt
  const entries = [
    { loc: `${baseUrl}/`, lastmod: defaultLastmod },
    { loc: `${baseUrl}/chapter/`, lastmod: defaultLastmod },
    ...resources.chapters.map((chapter) => ({
      loc: chapter.href.startsWith('http')
        ? chapter.href
        : `${baseUrl}${chapter.href.startsWith('/') ? '' : '/'}${chapter.href}`,
      lastmod: chapter.updatedAt || defaultLastmod,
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
