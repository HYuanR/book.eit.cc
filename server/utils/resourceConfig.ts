import { readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

function getResourceCacheDir() {
  return process.env.BOOK_RESOURCE_CACHE || join(tmpdir(), 'book-eit-cc-resource-cache')
}

export interface ResourceSiteConfig {
  site: {
    name: string
    url: string
    lang: string
    updatedAt: string
  }
  [key: string]: unknown
}

export function loadResourceConfig(): ResourceSiteConfig {
  const file = join(getResourceCacheDir(), 'resources.json')
  return JSON.parse(readFileSync(file, 'utf8')) as ResourceSiteConfig
}
