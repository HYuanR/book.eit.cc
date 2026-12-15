<script setup lang="ts">
import type { BookMeta, TocEntry } from 'zreader/react'
import type { Root } from 'react-dom/client'
import { getReaderSyncAdapter, readClientPreference, writeClientPreference } from '../utils/clientCache'

const props = defineProps<{
  books: BookMeta[]
  bookId: string
  chapterId: string
  html: string
  toc: TocEntry[]
  contentHash: string
  initialTheme: 'light' | 'dark'
}>()

const emit = defineEmits<{
  ready: []
  failed: []
  themeChange: [theme: 'light' | 'dark']
}>()

const hostEl = ref<HTMLElement | null>(null)
let reactRoot: Root | null = null
let themeObserver: MutationObserver | null = null

function hrefFor(_bookId: string, chapterId?: string, hash?: string) {
  const base = chapterId
    ? `/books/${encodeURIComponent(props.bookId)}/${encodeURIComponent(chapterId)}/`
    : `/books/${encodeURIComponent(props.bookId)}/`
  return hash ? `${base}#${hash}` : base
}

function backHref() {
  return `/books/${encodeURIComponent(props.bookId)}/`
}

function syncThemeFromClass() {
  const root = document.documentElement
  const mode = root.classList.contains('dark')
    ? 'dark'
    : root.classList.contains('light')
      ? 'light'
      : null

  if (!mode) return

  if (root.dataset.theme !== mode) {
    root.dataset.theme = mode
  }

  if (readClientPreference('theme') !== mode) {
    writeClientPreference('theme', mode)
  }

  emit('themeChange', mode)
}

onMounted(async () => {
  if (!hostEl.value) return

  try {
    await import('zreader/styles.css')
    const React = (await import('react')).default
    const { flushSync } = await import('react-dom')
    const { createRoot } = await import('react-dom/client')
    const { ReaderProvider, Reader } = await import('zreader/react')

    // 所有 zreader 数据写入都通过可同步的存储适配器：保留 book:v1:* 旧缓存，
    // 同时把高亮/笔记、书签、进度、草稿等变更记录到 outbox，供后续云端同步使用。
    const readerAdapter = getReaderSyncAdapter()

    // 进入阅读器时让 zreader 主题与当前站点主题保持一致
    try {
      localStorage.setItem('book:v1:theme', props.initialTheme)
    } catch {
      // 忽略本地存储异常
    }

    document.documentElement.classList.toggle('dark', props.initialTheme === 'dark')
    document.documentElement.classList.toggle('light', props.initialTheme === 'light')

    const options = {
      basePath: '/books',
      storagePrefix: 'book',
      themes: ['light', 'dark'],
      defaultTheme: props.initialTheme,
    }

    const root = createRoot(hostEl.value)
    reactRoot = root
    // 同步提交首次渲染，避免在后台标签页中 requestAnimationFrame 被挂起导致加载条不结束
    flushSync(() => {
      root.render(
        React.createElement(
          ReaderProvider,
          {
            books: props.books,
            options,
            adapter: readerAdapter,
            hrefFor,
            manageTheme: true,
          },
          React.createElement(Reader, {
            book: props.bookId,
            chapter: props.chapterId,
            html: props.html,
            toc: props.toc,
            contentHash: props.contentHash,
            backHref: backHref(),
          }),
        ),
      )
    })

    themeObserver = new MutationObserver(syncThemeFromClass)
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    })
    syncThemeFromClass()

    queueMicrotask(() => emit('ready'))
  } catch (error) {
    console.error('[ReaderIsland] zreader 加载失败，保留静态阅读内容。', error)
    emit('failed')
  }
})

onBeforeUnmount(() => {
  themeObserver?.disconnect()
  reactRoot?.unmount()
  reactRoot = null
})
</script>

<template>
  <div ref="hostEl" class="zreader-island" />
</template>
