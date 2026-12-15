import resources from '../../config/resources.json'

export interface ChapterItem {
  slug: string
  title: string
  description?: string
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
  pages: {
    home: {
      intro: string
      cta: string
    }
    chapters: {
      title: string
      description: string
      empty: string
    }
  }
  chapters: ChapterItem[]
}

export function useResources(): ResourceConfig {
  return resources as ResourceConfig
}

export function assetUrl(path: string): string {
  if (!path) return ''
  const separator = path.includes('?') ? '&' : '?'
  return `${path}${separator}v=${encodeURIComponent(useResources().assets.version)}`
}

export function useGlobalHead() {
  const config = useResources()

  useHead({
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
        content: config.theme.light,
        media: '(prefers-color-scheme: light)',
      },
      {
        name: 'theme-color',
        content: config.theme.dark,
        media: '(prefers-color-scheme: dark)',
      },
    ],
    script: config.assets.scripts.map((script) => ({
      src: assetUrl(script.src),
      defer: script.defer ?? true,
    })),
  })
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
