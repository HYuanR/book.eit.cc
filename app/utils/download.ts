function triggerBlobDownload(blob: Blob, filename: string) {
  const objectUrl = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = objectUrl
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(objectUrl)
}

/**
 * Trigger a file download from a resource site URL.
 * Resource sites are cross-origin, so `download` attributes are ignored by browsers;
 * fetch -> Blob keeps the original filename and works with GitHub Pages CORS (`*`).
 */
export async function downloadRemoteFile(url: string | undefined, filename: string) {
  if (!url || typeof window === 'undefined') return

  try {
    const res = await fetch(url)
    if (!res.ok) throw new Error(String(res.status))
    const blob = await res.blob()
    triggerBlobDownload(blob, filename)
  } catch {
    window.open(url, '_blank', 'noopener')
  }
}

export interface DownloadableBook {
  title: string
  author: string
  chapters: Array<{ slug: string; title: string; label?: string }>
}

/**
 * Assemble and download the whole book as TXT on the client.
 * Chapters are fetched directly from each resource site's content URL,
 * avoiding duplicate download files in resource site builds.
 */
export async function downloadBookAsTxt(
  book: DownloadableBook,
  resolveChapterUrl: (slug: string) => string,
) {
  if (typeof window === 'undefined' || !book.chapters?.length) return
  const contents = new Array<string>(book.chapters.length).fill('')
  let nextIndex = 0
  const worker = async () => {
    while (true) {
      const index = nextIndex++
      if (index >= book.chapters.length) return
      try {
        const res = await fetch(resolveChapterUrl(book.chapters[index]!.slug))
        if (res.ok) contents[index] = await res.text()
      } catch {
        // 忽略单章失败，继续组装其余章节
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(6, book.chapters.length) }, worker))

  const sections = [`《${book.title}》`, `作者：${book.author}`, '']
  book.chapters.forEach((chapter, index) => {
    const source = contents[index]
    if (!source) return
    const heading = chapter.label ? `${chapter.label} ${chapter.title}` : chapter.title
    sections.push(`\n\n========================================\n${heading}\n========================================\n\n${source.trim()}`)
  })
  const filename = `${book.title}.txt`.replace(/[\\/:*?"<>|]/g, '_')
  triggerBlobDownload(new Blob([sections.join('\n') + '\n'], { type: 'text/plain;charset=utf-8' }), filename)
}
