import '~/utils/chapterBootCore.js'
import { RESOURCE_SITES } from '~/composables/useResources'
import { trackUmamiEvent } from '~/utils/analytics'

interface ChapterBootOptions {
  url?: string
  title?: string
  bookTitle?: string
  bookHref?: string
}

declare global {
  interface Window {
    __startChapterBoot?: (options?: ChapterBootOptions) => unknown
  }
}

const CHAPTER_PATH_RE = /^\/books\/([^/]+)\/([^/]+)\/$/
const CURRENT_SOURCE_RE = /^(.*\/content\/books)\/([^/]+)\/[^/]+\.md$/

function fallbackContentBase() {
  return (RESOURCE_SITES[0]?.contentBase || 'https://bres.eit.cc/content/books').replace(/\/+$/, '')
}

function deriveSourceUrl(anchor: HTMLAnchorElement, bookId: string, slug: string) {
  if (anchor.dataset.sourceUrl) return anchor.dataset.sourceUrl
  const current = document.body.getAttribute('data-chapter-source') || ''
  const match = CURRENT_SOURCE_RE.exec(current)
  if (match && decodeURIComponent(match[2]!) === bookId) {
    return `${match[1]}/${encodeURIComponent(bookId)}/${encodeURIComponent(slug)}.md`
  }
  return `${fallbackContentBase()}/${encodeURIComponent(bookId)}/${encodeURIComponent(slug)}.md`
}

export default defineNuxtPlugin(() => {
  const router = useRouter()

  document.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return
    }
    const target = event.target as Element | null
    const anchor = target?.closest?.('a[href]') as HTMLAnchorElement | null
    if (!anchor) return
    if (anchor.target && anchor.target !== '_self') return
    if (anchor.hasAttribute('download')) return

    const url = new URL(anchor.href, location.href)
    if (url.origin !== location.origin) return
    const match = CHAPTER_PATH_RE.exec(url.pathname)
    if (!match) return
    // 同页锚点（目录/高亮跳转）保持原生行为
    if (url.pathname === location.pathname) return

    const bookId = decodeURIComponent(match[1]!)
    const slug = decodeURIComponent(match[2]!)
    const sourceUrl = deriveSourceUrl(anchor, bookId, slug)
    const title = anchor.dataset.chapterTitle
      || (anchor.textContent || '').trim().replace(/^(上一章|下一章)\s*/, '')
    const bookTitle = anchor.dataset.bookTitle || ''
    const bookHref = anchor.dataset.bookHref || `/books/${bookId}/`

    if (anchor.hasAttribute('data-start-reading')) {
      trackUmamiEvent('start_read', { book: bookTitle, bookId })
    }

    // 点击章节链接立即开始流式请求正文并显示首屏，同时用 SPA 方式切换路由
    window.__startChapterBoot?.({ url: sourceUrl, title, bookTitle, bookHref })

    event.preventDefault()
    event.stopPropagation()
    router.push(url.pathname + url.search + url.hash)
  }, true)
})
