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
    const objectUrl = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = objectUrl
    link.download = filename
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(objectUrl)
  } catch {
    window.open(url, '_blank', 'noopener')
  }
}
