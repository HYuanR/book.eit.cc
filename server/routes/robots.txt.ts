import { loadResourceConfig } from '../utils/resourceConfig'

export default defineEventHandler((event) => {
  const resources = loadResourceConfig()
  setResponseHeader(event, 'content-type', 'text/plain; charset=utf-8')
  return `User-agent: *\nAllow: /\n\nSitemap: ${resources.site.url}/sitemap.xml\n`
})
