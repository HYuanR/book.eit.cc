import resources from '../../.resource-cache/resources.json'

export default defineEventHandler((event) => {
  setResponseHeader(event, 'content-type', 'text/plain; charset=utf-8')
  return `User-agent: *\nAllow: /\n\nSitemap: ${resources.site.url}/sitemap.xml\n`
})
