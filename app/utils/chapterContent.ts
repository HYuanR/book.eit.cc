import type { BookManifest } from '~/composables/useBook'
import { RESOURCE_SITES } from '~/composables/useResources'

export interface RuntimeChapterContent {
  html: string
  toc: []
  contentHash: string
  sourceUrl: string
}

export function resolveChapterSourceUrl(book: Pick<BookManifest, 'id' | 'resourceSite'>, slug: string) {
  const site = RESOURCE_SITES.find((item) => item.id === book.resourceSite?.id)
    || RESOURCE_SITES.find((item) => item.baseUrl === book.resourceSite?.baseUrl)
    || RESOURCE_SITES[0]
  const configuredBase = site?.contentBase
    || `${(book.resourceSite?.baseUrl || site?.baseUrl || '').replace(/\/+$/, '')}/content/books`
  const base = configuredBase.replace(/\/+$/, '')
  return `${base}/${encodeURIComponent(book.id)}/${encodeURIComponent(slug)}.md`
}

function cyrb53(input: string, seed = 0) {
  let h1 = 3735928559 ^ seed
  let h2 = 1103547991 ^ seed
  for (let i = 0; i < input.length; i += 1) {
    const code = input.charCodeAt(i)
    h1 = Math.imul(h1 ^ code, 2654435761)
    h2 = Math.imul(h2 ^ code, 1597334677)
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  return 4294967296 * (2097151 & h2) + (h1 >>> 0)
}

function hashString(input: string, length = 16) {
  const hex = cyrb53(input, 0).toString(16).padStart(14, '0')
    + cyrb53(input, 2654435769).toString(16).padStart(14, '0')
  return hex.slice(0, length)
}

function sanitizeHtml(html: string) {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  doc.querySelectorAll('script,style,iframe,object,embed,link,meta,form,input,button,textarea,select').forEach((el) => el.remove())
  doc.querySelectorAll('*').forEach((el) => {
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase()
      const value = attr.value.trim()
      if (name.startsWith('on') || name === 'srcdoc' || name === 'style') {
        el.removeAttribute(attr.name)
      } else if ((name === 'href' || name === 'src') && /^(javascript|data:text\/html)/i.test(value)) {
        el.removeAttribute(attr.name)
      }
    }
  })
  return doc.body.innerHTML
}

export async function fetchChapterContent(book: Pick<BookManifest, 'id' | 'resourceSite'>, slug: string): Promise<RuntimeChapterContent> {
  const sourceUrl = resolveChapterSourceUrl(book, slug)
  const response = await fetch(sourceUrl, {
    headers: { Accept: 'text/markdown,text/plain,*/*' },
  })
  if (!response.ok) {
    throw new Error(`章节正文请求失败：HTTP ${response.status}`)
  }
  const markdown = await response.text()
  const { marked } = await import('marked')
  const rawHtml = await marked.parse(markdown, { async: false, gfm: true, breaks: false })
  const html = sanitizeHtml(String(rawHtml))
  return {
    html,
    // TOC 由 zreader 渲染后根据标题自动生成，无需在构建阶段预置正文结构
    toc: [],
    contentHash: hashString(html),
    sourceUrl,
  }
}
