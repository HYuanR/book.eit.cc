#!/usr/bin/env node
/**
 * Sync site/book metadata from configured resource sites into the OS temp cache directory.
 * 书站目录本身不保存任何书籍数据文件。
 *
 * Resource site contract: book-resource-site/v1
 *   GET <base>/site.json
 *   GET <base>/resources.json
 *   GET <base>/api/books.json
 *   GET <base>/api/books/<bookId>.json
 *   GET <base>/content/books/<bookId>/<slug>.md
 *   GET <base>/api/search-index-lite.json
 *   GET <base>/api/search-index.json
 *   GET <base>/downloads/<bookId>.txt
 *   GET <base>/assets/images/books/<id>.svg
 *
 * Usage:
 *   node scripts/sync-resources.mjs              # only site/resource/catalog/manifests
 *   node scripts/sync-resources.mjs --full       # meta + all chapter markdown (not used by site build)
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { getResourceCacheDir } from '../config/resource-cache.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const cacheDir = getResourceCacheDir()
const fullContent = process.argv.includes('--full')
const metaOnly = !fullContent
const concurrency = Math.max(1, Number(process.env.SYNC_RESOURCE_CONCURRENCY || 24))
const overrideBase = process.env.RESOURCE_BASE_OVERRIDE || ''

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'))
}

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true })
}

async function fetchWithRetry(url, as = 'text', attempts = 8) {
  let lastErr
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await fetch(url, { headers: { 'Cache-Control': 'no-cache' } })
      if (!res.ok) {
        const error = new Error(`HTTP ${res.status} ${url}`)
        error.status = res.status
        const retryAfter = Number(res.headers.get('retry-after'))
        if (Number.isFinite(retryAfter) && retryAfter > 0) error.retryAfterMs = retryAfter * 1000
        throw error
      }
      return as === 'json' ? await res.json() : await res.text()
    } catch (error) {
      lastErr = error
      if (i < attempts - 1) {
        const rateLimited = error && (error.status === 429 || error.status === 503)
        const baseDelay = rateLimited ? 1500 * 2 ** i : 800 * (i + 1)
        const delay = Math.min(30000, Math.max(baseDelay, error?.retryAfterMs || 0)) + Math.floor(Math.random() * 400)
        await new Promise((r) => setTimeout(r, delay))
      }
    }
  }
  throw lastErr
}

function resolveUrl(base, value) {
  if (!value) return value
  if (/^https?:\/\//i.test(value)) return value
  return new URL(value, base.replace(/\/+$/, '') + '/').href
}

async function runPool(items, worker, limit = concurrency) {
  let index = 0
  const results = new Array(items.length)
  async function next() {
    while (true) {
      const i = index++
      if (i >= items.length) break
      results[i] = await worker(items[i], i)
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, next))
  return results
}

async function main() {
  const registry = readJson(path.join(root, 'config', 'resource-sites.json'))
  const configuredSites = (registry.sites || []).filter((site) => site.enabled !== false && site.baseUrl)
  if (!configuredSites.length) throw new Error('config/resource-sites.json has no enabled resource site')

  ensureDir(cacheDir)
  ensureDir(path.join(cacheDir, 'books'))
  const contentDir = path.join(cacheDir, 'content', 'books')
  if (!metaOnly) {
    fs.rmSync(contentDir, { recursive: true, force: true })
    ensureDir(contentDir)
  }

  const sites = []
  const catalog = []
  const seenBookIds = new Set()
  let resourcesConfig = null
  let totalChapters = 0

  for (let siteIndex = 0; siteIndex < configuredSites.length; siteIndex++) {
    const siteConfig = configuredSites[siteIndex]
    const base = (overrideBase && configuredSites.length === 1 ? overrideBase : siteConfig.baseUrl).replace(/\/+$/, '')
    const siteMeta = await fetchWithRetry(`${base}/site.json`, 'json')
    if (siteMeta.contract !== 'book-resource-site/v1') {
      throw new Error(`Resource site ${siteConfig.id} has unsupported contract: ${siteMeta.contract}`)
    }

    const resourceUrl = resolveUrl(base, siteMeta.resourcesUrl || '/resources.json')
    if (!resourcesConfig) resourcesConfig = await fetchWithRetry(resourceUrl, 'json')

    const catalogUrl = resolveUrl(base, siteMeta.catalogUrl || '/api/books.json')
    const summaries = await fetchWithRetry(catalogUrl, 'json')
    if (!Array.isArray(summaries)) throw new Error(`Invalid catalog from ${catalogUrl}`)

    const resolvedSite = {
      id: siteConfig.id,
      name: siteMeta.name || siteConfig.name || siteConfig.id,
      baseUrl: base,
      bookSite: siteMeta.bookSite || '',
      schemaVersion: siteMeta.schemaVersion || 1,
      contract: siteMeta.contract,
      catalogUrl,
      libraryUrl: siteMeta.libraryUrl ? resolveUrl(base, siteMeta.libraryUrl) : '',
      resourcesUrl: resourceUrl,
      searchLiteUrl: resolveUrl(base, siteMeta.searchLiteUrl || '/api/search-index-lite.json'),
      searchIndexUrl: resolveUrl(base, siteMeta.searchIndexUrl || '/api/search-index.json'),
      searchManifestUrl: resolveUrl(base, siteMeta.searchManifestUrl || '/api/search-manifest.json'),
      coversBase: resolveUrl(base, siteMeta.coversBase || '/assets/images/books'),
      contentBase: resolveUrl(base, siteMeta.contentBase || '/content/books'),
      sourceBundleBase: siteMeta.sourceBundleBase ? resolveUrl(base, siteMeta.sourceBundleBase) : '',
      downloadsBase: resolveUrl(base, siteMeta.downloadsBase || '/downloads'),
      bookCount: siteMeta.bookCount ?? summaries.length,
      chapterCount: siteMeta.chapterCount ?? 0,
      updatedAt: siteMeta.updatedAt || '',
      generatedAt: siteMeta.generatedAt || '',
    }
    sites.push(resolvedSite)

    const contentBase = resolvedSite.contentBase.replace(/\/+$/, '')
    const downloadsBase = resolvedSite.downloadsBase.replace(/\/+$/, '')
    const sourceBundleBase = resolvedSite.sourceBundleBase?.replace(/\/+$/, '') || ''
    const contentJobs = []
    const bundleJobs = []

    const manifestRequests = summaries.map((summary) => {
      const id = summary.id
      if (!id) throw new Error(`Catalog entry without id from ${catalogUrl}`)
      if (seenBookIds.has(id)) throw new Error(`Duplicate book id across resource sites: ${id}`)
      seenBookIds.add(id)
      return {
        summary,
        id,
        manifestUrl: resolveUrl(base, `/api/books/${encodeURIComponent(id)}.json`),
      }
    })

    // 优先使用资源站的打包清单（library.json）一次请求同步全部元数据；缺失时回退逐个清单拉取
    let manifests = null
    if (resolvedSite.libraryUrl) {
      try {
        const bundle = await fetchWithRetry(resolvedSite.libraryUrl, 'json', 6)
        if (Array.isArray(bundle)) {
          const byId = new Map(bundle.map((item) => [item && item.id, item]))
          if (manifestRequests.every(({ id }) => byId.has(id))) {
            manifests = manifestRequests.map(({ id }) => byId.get(id))
          }
        }
        if (!manifests) console.warn(`[sync-resources] ${resolvedSite.id}: library bundle incomplete, falling back to per-book manifests`)
      } catch (error) {
        console.warn(`[sync-resources] ${resolvedSite.id}: library bundle unavailable (${error.message}), falling back to per-book manifests`)
      }
    }
    if (!manifests) {
      manifests = await runPool(manifestRequests, async ({ id, manifestUrl }) => {
        const manifest = await fetchWithRetry(manifestUrl, 'json')
        if (manifest.id !== id) throw new Error(`Manifest id mismatch for ${id}`)
        return manifest
      }, Math.min(concurrency, 8))
    }

    for (let manifestIndex = 0; manifestIndex < manifestRequests.length; manifestIndex++) {
      const { summary, id } = manifestRequests[manifestIndex]
      const manifest = manifests[manifestIndex]

      const cover = resolveUrl(base, manifest.cover || `/assets/images/books/${id}.svg`)
      const downloadUrl = `${downloadsBase}/${encodeURIComponent(id)}.txt`
      const resolvedManifest = {
        ...manifest,
        cover,
        downloadUrl,
        resourceSite: { id: resolvedSite.id, name: resolvedSite.name, baseUrl: base },
      }
      fs.writeFileSync(path.join(cacheDir, 'books', `${id}.json`), JSON.stringify(resolvedManifest, null, 2) + '\n', 'utf8')

      catalog.push({
        ...summary,
        cover,
        downloadUrl,
        resourceSite: resolvedManifest.resourceSite,
      })
      totalChapters += manifest.chapters?.length || 0

      if (!metaOnly) {
        if (sourceBundleBase) {
          bundleJobs.push({
            id,
            bundleUrl: `${sourceBundleBase}/${encodeURIComponent(id)}/source.json`,
            manifest,
          })
        } else {
          for (const chapter of manifest.chapters || []) {
            const chapterUrl = `${contentBase}/${encodeURIComponent(id)}/${encodeURIComponent(chapter.slug)}.md`
            const file = path.join(contentDir, id, `${chapter.slug}.md`)
            ensureDir(path.dirname(file))
            contentJobs.push({ url: chapterUrl, file })
          }
        }
      }
    }

    if (!metaOnly && bundleJobs.length) {
      let done = 0
      const logEvery = Math.max(1, Math.floor(bundleJobs.length / 4))
      await runPool(bundleJobs, async (job) => {
        const bundle = await fetchWithRetry(job.bundleUrl, 'json')
        if (!bundle || bundle.id !== job.id || !bundle.content) {
          throw new Error(`Invalid source bundle for ${job.id}`)
        }
        const bookDir = path.join(contentDir, job.id)
        ensureDir(bookDir)
        for (const chapter of job.manifest.chapters || []) {
          const text = bundle.content[chapter.slug]
          if (typeof text !== 'string') throw new Error(`Missing chapter ${job.id}/${chapter.slug} in source bundle`)
          fs.writeFileSync(path.join(bookDir, `${chapter.slug}.md`), text, 'utf8')
        }
        done++
        if (done % logEvery === 0 || done === bundleJobs.length) {
          console.log(`[sync-resources] ${resolvedSite.id}: ${done}/${bundleJobs.length} books`)
        }
      }, 4)
    }

    if (!metaOnly && contentJobs.length) {
      let done = 0
      const logEvery = Math.max(1, Math.floor(contentJobs.length / 8))
      await runPool(contentJobs, async (job) => {
        const text = await fetchWithRetry(job.url, 'text')
        fs.writeFileSync(job.file, text, 'utf8')
        done++
        if (done % logEvery === 0 || done === contentJobs.length) {
          console.log(`[sync-resources] ${resolvedSite.id}: ${done}/${contentJobs.length} chapters`)
        }
      })
    }
    console.log(`[sync-resources] ${resolvedSite.id}: ${summaries.length} books`)
  }

  // Remove stale cached book manifests not present in current catalog
  for (const file of fs.readdirSync(path.join(cacheDir, 'books'))) {
    if (!file.endsWith('.json')) continue
    const id = file.slice(0, -5)
    if (!seenBookIds.has(id)) fs.rmSync(path.join(cacheDir, 'books', file))
  }

  fs.writeFileSync(path.join(cacheDir, 'resources.json'), JSON.stringify(resourcesConfig, null, 2) + '\n', 'utf8')
  fs.writeFileSync(path.join(cacheDir, 'sites.json'), JSON.stringify(sites, null, 2) + '\n', 'utf8')
  fs.writeFileSync(path.join(cacheDir, 'catalog.json'), JSON.stringify(catalog, null, 2) + '\n', 'utf8')
  console.log(`[sync-resources] done: ${sites.length} site(s), ${catalog.length} books, ${totalChapters} chapters${metaOnly ? ' (meta only)' : ''}`)
}

main().catch((error) => {
  console.error('[sync-resources] failed:', error)
  process.exit(1)
})
