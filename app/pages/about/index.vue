<script setup lang="ts">
const config = useResources()

usePageSeo({
  title: '关于站点',
  description: '关于书站：站点定位、收录内容、技术实现与联系方式。',
  path: '/about/',
})
</script>

<template>
  <div class="static-page">
    <nav class="breadcrumb" aria-label="面包屑导航">
      <ol>
        <li><NuxtLink to="/">书库</NuxtLink></li>
        <li aria-current="page">关于站点</li>
      </ol>
    </nav>

    <article class="prose">
      <h1>关于站点</h1>
      <p>{{ config.site.name }}是一个简洁、专注阅读体验的在线书库，致力于收录和整理公有领域的经典文本，让阅读回归内容本身。</p>

      <h2>收录内容</h2>
      <p>目前书库收录《道德经》全文八十一章，后续会陆续增加更多经典书籍。所有章节均提供适合手机、平板和桌面端的阅读排版。</p>

      <h2>技术实现</h2>
      <p>本站基于 Nuxt 4 与 Vue 3 构建，使用 zreader 作为阅读器，通过 GitHub Actions 静态生成并部署到 GitHub Pages。</p>
      <p>阅读器的主题、字号、高亮、笔记、书签与阅读进度均保存在浏览器本地，不会上传到服务器。</p>

      <h2>联系与反馈</h2>
      <p>如果你对站点有任何建议，或者发现内容错误、链接失效等问题，欢迎通过 GitHub Issues 联系我们。</p>
      <p>
        <a
          class="btn btn-primary"
          :href="config.contact.issues"
          target="_blank"
          rel="noopener noreferrer"
        >前往 GitHub Issues</a>
      </p>
    </article>
  </div>
</template>
