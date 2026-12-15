<script setup lang="ts">
const config = useResources()

usePageSeo({
  title: '反馈建议',
  description: '向书站提交使用反馈、内容纠错和改进建议。',
  path: '/feedback/',
})
</script>

<template>
  <div class="static-page">
    <nav class="breadcrumb" aria-label="面包屑导航">
      <ol>
        <li><NuxtLink to="/">书库</NuxtLink></li>
        <li aria-current="page">反馈建议</li>
      </ol>
    </nav>

    <article class="prose">
      <h1>反馈建议</h1>
      <p>欢迎对书站的阅读体验、页面排版、内容准确性提出建议，或者反馈使用中遇到的问题。</p>

      <h2>反馈方式</h2>
      <p>请通过本站 GitHub 仓库的 Issues 提交反馈：</p>
      <p>
        <a
          class="btn btn-primary"
          :href="config.contact.issues"
          target="_blank"
          rel="noopener noreferrer"
        >提交反馈</a>
      </p>

      <h2>建议包含的信息</h2>
      <ul>
        <li>问题或建议的简要说明</li>
        <li>涉及的页面链接（如果与具体章节有关）</li>
        <li>使用的设备或浏览器类型</li>
        <li>页面截图（如有）</li>
      </ul>
    </article>
  </div>
</template>
