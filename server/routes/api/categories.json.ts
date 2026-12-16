import { loadBooks } from '../../utils/library'

export default defineEventHandler((event) => {
  setResponseHeader(event, 'content-type', 'application/json; charset=utf-8')
  const map = new Map<string, { name: string; count: number; preview: string[] }>()
  for (const book of loadBooks()) {
    const name = book.category || '未分类'
    let item = map.get(name)
    if (!item) {
      item = { name, count: 0, preview: [] }
      map.set(name, item)
    }
    item.count += 1
    if (item.preview.length < 4) item.preview.push(book.title)
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'))
})
