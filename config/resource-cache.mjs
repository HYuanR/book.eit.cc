import os from 'node:os'
import path from 'node:path'

// 构建期资源元数据缓存放在系统临时目录，book 仓库/目录只保留壳子源码，不落任何书籍数据
export function getResourceCacheDir() {
  return process.env.BOOK_RESOURCE_CACHE || path.join(os.tmpdir(), 'book-eit-cc-resource-cache')
}
