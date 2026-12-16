import resources from '../../.resource-cache/resources.json'
import sites from '../../.resource-cache/sites.json'

export interface ResourceSiteInfo {
  id: string
  name: string
  baseUrl: string
  bookSite?: string
  schemaVersion?: number
  contract?: string
  catalogUrl: string
  resourcesUrl: string
  searchLiteUrl: string
  searchIndexUrl: string
  searchManifestUrl?: string
  coversBase: string
  contentBase: string
  downloadsBase: string
  bookCount?: number
  chapterCount?: number
  updatedAt?: string
  generatedAt?: string
}

export const RESOURCE_SITES = sites as ResourceSiteInfo[]

export interface ChapterItem {
  slug: string
  title: string
  description?: string
  label?: string
  number?: string
  part?: string
  href: string
  updatedAt?: string
}

export interface ResourceConfig {
  site: {
    name: string
    url: string
    lang: string
    locale: string
    description: string
    launchedAt: string
    copyright: string
    updatedAt: string
  }
  theme: {
    light: string
    dark: string
  }
  assets: {
    version: string
    favicon: string
    stylesheets: string[]
    scripts: Array<{
      src: string
      defer?: boolean
    }>
  }
  navigation: Array<{
    label: string
    to: string
  }>
  footerNavigation: Array<{
    title: string
    links: Array<{
      label: string
      to: string
    }>
  }>
  contact: {
    email: string
  }
  sync: {
    enabled: boolean
    endpoint: string
    autoSync: boolean
    batchSize: number
  }
  pages: {
    library: {
      title: string
      heading: string
      description: string
      searchPlaceholder: string
      empty: string
    }
    book: {
      chaptersTitle: string
      startReading: string
    }
  }
}

export function useResources(): ResourceConfig {
  return resources as ResourceConfig
}

export function assetUrl(path: string): string {
  if (!path) return ''
  const separator = path.includes('?') ? '&' : '?'
  return `${path}${separator}v=${encodeURIComponent(useResources().assets.version)}`
}

const THEME_INIT_SCRIPT =
  '(function(){try{var k="book-theme";var s=localStorage.getItem(k);' +
  'var t=(s==="light"||s==="dark")?s:(window.matchMedia&&' +
  'window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light");' +
  'var e=document.documentElement;e.dataset.theme=t;' +
  'e.classList.toggle("dark",t==="dark");e.classList.toggle("light",t==="light");' +
  '}catch(e){document.documentElement.dataset.theme="light";}})();'

export function useGlobalHead() {
  const config = useResources()
  const { theme } = useTheme()

  useHead(() => ({
    htmlAttrs: { lang: config.site.lang },
    link: [
      {
        rel: 'icon',
        type: 'image/svg+xml',
        href: assetUrl(config.assets.favicon),
      },
      ...config.assets.stylesheets.map((href) => ({
        rel: 'stylesheet',
        href: assetUrl(href),
      })),
    ],
    meta: [
      {
        name: 'viewport',
        content: 'width=device-width, initial-scale=1, viewport-fit=cover',
      },
      {
        name: 'theme-color',
        content: theme.value === 'dark' ? config.theme.dark : config.theme.light,
      },
    ],
    script: [
      {
        key: 'theme-init',
        innerHTML: THEME_INIT_SCRIPT,
      },
      ...config.assets.scripts.map((script) => ({
        src: assetUrl(script.src),
        defer: script.defer ?? true,
      })),
    ],
  }))
}

export function usePageSeo(input: {
  title: string
  description: string
  path: string
}) {
  const config = useResources()
  const fullTitle = input.title === config.site.name
    ? input.title
    : `${input.title} - ${config.site.name}`
  const url = new URL(input.path, config.site.url).href

  useHead({
    title: fullTitle,
    link: [
      { rel: 'canonical', href: url },
    ],
  })

  useSeoMeta({
    title: fullTitle,
    description: input.description,
    ogType: 'website',
    ogSiteName: config.site.name,
    ogTitle: fullTitle,
    ogDescription: input.description,
    ogUrl: url,
    ogLocale: config.site.locale,
  })

  return { url, fullTitle }
}
