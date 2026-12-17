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
      <p>目前书库已收录 12411 部经典（共 17067 章），全部为公版文本，主要包含：</p>
      <ul>
        <li><strong>经史子集与诸子百家</strong>：四书五经与十三经主体、二十四史主要典籍、先秦诸子与历代文集笔记。</li>
        <li><strong>诗词与小说</strong>：诗经、楚辞、唐诗三百首、宋词三百首、四大名著与明清小说、诗话词话。</li>
        <li><strong>四库全书系古籍</strong>：史藏、儒藏、易藏、诗藏、集藏、子藏、艺藏、医藏、佛藏中的大量公版古籍。</li>
        <li><strong>专题与艺术</strong>：书论画谱、茶经花谱等古代生活艺术文献，兵家典籍、地理游记、农学科技与中医经典。</li>
        <li><strong>外文公版译本</strong>：《理想国》《君主论》《旧制度与大革命》《联邦党人文集》等西方经典公版英文译本。</li>
      </ul>
      <p>所有章节均提供适合手机、平板和桌面端的阅读排版。古籍原文及外文公版译本来自公开的公有领域文本资源，仅供阅读学习使用；部分现当代作品及现代中文译本仍处于版权保护期，暂未收录全文。</p>

      <h2>技术实现</h2>
      <p>本站基于 Nuxt 4 与 Vue 3 构建，使用 zreader 作为阅读器，通过自动化构建并部署为静态站点。书籍清单、正文、封面与搜索索引存放在 bres.eit.cc 及 bres2.eit.cc～bres10.eit.cc 共 10 个分布式资源站，书站只保留前端程序并通过多资源站配置读取数据；打开章节时按需从对应资源站加载正文，全书下载由浏览器按章节拉取正文后组装保存，书站构建产物不包含章节正文，便于未来扩展更多资源仓库与域名。</p>
      <p>阅读器的主题、字号、高亮、笔记、书签与阅读进度均保存在浏览器本地，不会上传到服务器；同时已预留结构化缓存操作日志与云端同步接口，未来可按需开启跨设备同步。</p>

      <h2>联系站长</h2>
      <p>如果你对站点有任何建议，或者发现内容错误、链接失效等问题，欢迎通过邮箱联系站长。</p>
      <p>
        <a class="btn btn-primary" :href="`mailto:${config.contact.email}`">发送邮件</a>
        <span class="contact-email">{{ config.contact.email }}</span>
      </p>
    </article>
  </div>
</template>
