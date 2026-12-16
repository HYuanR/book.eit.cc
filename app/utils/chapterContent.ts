import type { BookManifest } from '~/composables/useBook'
import { RESOURCE_SITES } from '~/composables/useResources'

export interface RuntimeChapterContent {
  html: string
  toc: []
  contentHash: string
  sourceUrl: string
}

export interface ChapterStreamInfo {
  loaded: number
  total: number | null
}

export interface FetchChapterOptions {
  onPartial?: (html: string, info: ChapterStreamInfo) => void
}

interface ChapterBootState {
  url: string
  markdown: string
  loaded: number
  total: number | null
  done: boolean
  error: string | null
  used?: boolean
  overlay?: HTMLElement | null
  subscribe: (listener: () => void) => () => void
  close?: () => void
}

declare global {
  interface Window {
    __chapterBoot?: ChapterBootState
  }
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

function sanitizeHtml(html: string, sourceUrl: string) {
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
  // 章节插图：相对路径基于资源站 Markdown 地址解析，并标记为 zreader 可点击放大图片
  doc.querySelectorAll('img').forEach((img) => {
    const rawSrc = img.getAttribute('src') || ''
    if (!rawSrc) return
    if (!/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(rawSrc)) {
      try {
        img.setAttribute('src', new URL(rawSrc, sourceUrl).href)
      } catch {
        // 保持原地址
      }
    }
    const parent = img.parentElement
    const siblings = parent
      ? Array.from(parent.childNodes).filter((node) => node !== img && !(node.nodeType === Node.TEXT_NODE && !node.textContent?.trim()))
      : []
    const standalone = Boolean(parent && parent.tagName === 'P' && siblings.length === 0)
    img.setAttribute('loading', 'lazy')
    img.setAttribute('decoding', 'async')
    img.setAttribute('data-zr-image', standalone ? 'block' : 'inline')
    if (standalone) img.setAttribute('data-zr-zoom', '')
    if (!img.getAttribute('alt')) img.setAttribute('alt', '插图')
  })
  return doc.body.innerHTML
}

function stablePrefix(markdown: string) {
  const cut = markdown.lastIndexOf('\n') + 1
  return cut > 0 ? markdown.slice(0, cut) : ''
}

async function consumeBootStream(
  sourceUrl: string,
  boot: ChapterBootState,
  options: FetchChapterOptions,
) {
  const { marked } = await import('marked')
  const render = async (markdown: string) => {
    const rawHtml = await marked.parse(markdown, { async: false, gfm: true, breaks: false })
    return sanitizeHtml(String(rawHtml), sourceUrl)
  }

  return new Promise<RuntimeChapterContent>((resolve, reject) => {
    let finished = false
    let lastRenderAt = 0
    let latestHtml = ''
    let unsub = () => {}
    let chain = Promise.resolve()

    const finish = (error?: Error) => {
      if (finished) return
      finished = true
      unsub()
      if (error) {
        reject(error)
      } else {
        resolve({ html: latestHtml, toc: [], contentHash: hashString(latestHtml), sourceUrl })
      }
    }

    const handle = () => {
      chain = chain.then(async () => {
        if (finished) return
        if (boot.error) {
          finish(new Error(boot.error))
          return
        }
        if (boot.done) {
          latestHtml = await render(boot.markdown)
          options.onPartial?.(latestHtml, { loaded: boot.loaded, total: boot.total })
          finish()
          return
        }
        const now = performance.now()
        if (now - lastRenderAt < 80) return
        const prefix = stablePrefix(boot.markdown)
        if (!prefix) return
        lastRenderAt = now
        latestHtml = await render(prefix)
        options.onPartial?.(latestHtml, { loaded: boot.loaded, total: boot.total })
      }).catch((error) => finish(error instanceof Error ? error : new Error(String(error))))
    }

    unsub = boot.subscribe(handle)
    handle()
  })
}

export async function fetchChapterContent(
  book: Pick<BookManifest, 'id' | 'resourceSite'>,
  slug: string,
  options: FetchChapterOptions = {},
): Promise<RuntimeChapterContent> {
  const sourceUrl = resolveChapterSourceUrl(book, slug)

  // 复用页内联引导脚本已经启动的流式请求，避免重复请求和二次等待
  if (typeof window !== 'undefined') {
    const boot = window.__chapterBoot
    if (boot && boot.url === sourceUrl && !boot.used) {
      boot.used = true
      return consumeBootStream(sourceUrl, boot, options)
    }
  }

  const markedPromise = import('marked')
  const response = await fetch(sourceUrl, {
    headers: { Accept: 'text/markdown,text/plain,*/*' },
  })
  if (!response.ok) {
    throw new Error(`章节正文请求失败：HTTP ${response.status}`)
  }

  const totalHeader = Number(response.headers.get('content-length') || 0)
  const total = Number.isFinite(totalHeader) && totalHeader > 0 ? totalHeader : null
  const { marked } = await markedPromise
  const render = async (markdown: string) => {
    const rawHtml = await marked.parse(markdown, { async: false, gfm: true, breaks: false })
    return sanitizeHtml(String(rawHtml), sourceUrl)
  }

  // 流式读取并渲染：网络数据到达多少就展示多少，不再等待完整正文下载和解析
  if (!response.body) {
    const markdown = await response.text()
    const html = await render(markdown)
    options.onPartial?.(html, { loaded: markdown.length, total: total ?? markdown.length })
    return { html, toc: [], contentHash: hashString(html), sourceUrl }
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder('utf-8')
  let markdown = ''
  let loaded = 0
  let lastRenderedPos = 0
  let lastRenderAt = 0
  const minRenderInterval = 80

  const emitPartial = async (text: string, force = false) => {
    const now = performance.now()
    if (!force && lastRenderAt > 0 && now - lastRenderAt < minRenderInterval) return
    lastRenderAt = now
    const html = await render(text)
    options.onPartial?.(html, { loaded, total })
  }

  while (true) {
    const { done, value } = await reader.read()
    if (value) {
      loaded += value.byteLength
      markdown += decoder.decode(value, { stream: true })
      // 只在完整行边界切分，避免把 Markdown 语法（例如强调符号）截断
      const cut = markdown.lastIndexOf('\n') + 1
      if (cut > lastRenderedPos) {
        lastRenderedPos = cut
        await emitPartial(markdown.slice(0, cut))
      }
    }
    if (done) break
  }

  markdown += decoder.decode()
  const html = await render(markdown)
  options.onPartial?.(html, { loaded, total: total ?? loaded })
  return {
    html,
    // TOC 由 zreader 渲染后根据标题自动生成，无需在构建阶段预置正文结构
    toc: [],
    contentHash: hashString(html),
    sourceUrl,
  }
}
