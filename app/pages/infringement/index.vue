<script setup lang="ts">
const config = useResources()
const complaintMailto = computed(
  () => `mailto:${config.contact.email}?subject=${encodeURIComponent('侵权投诉')}`,
)

usePageSeo({
  title: '侵权投诉',
  description: '书站侵权投诉指引与处理流程。',
  path: '/infringement/',
})
</script>

<template>
  <div class="static-page">
    <nav class="breadcrumb" aria-label="面包屑导航">
      <ol>
        <li><NuxtLink to="/">书库</NuxtLink></li>
        <li aria-current="page">侵权投诉</li>
      </ol>
    </nav>

    <article class="prose">
      <h1>侵权投诉</h1>
      <p>本站尊重知识产权。如权利人认为本站收录的内容侵犯了合法权益，请通过邮箱联系站长，我们将及时核实并处理。</p>

      <h2>投诉方式</h2>
      <p>请发送邮件至站长邮箱，并在邮件标题中注明「侵权投诉」：</p>
      <p>
        <a class="btn btn-primary" :href="complaintMailto">发送侵权投诉邮件</a>
        <span class="contact-email">{{ config.contact.email }}</span>
      </p>

      <h2>请提供以下材料</h2>
      <ul>
        <li>权利人的身份信息及联系方式</li>
        <li>涉及作品或内容的名称及权属证明</li>
        <li>涉嫌侵权内容的具体页面链接</li>
        <li>认为构成侵权的具体说明</li>
      </ul>

      <h2>处理说明</h2>
      <p>收到材料后，我们会尽快核实相关内容。对于核实存在问题的内容，将及时采取删除、修正或断开链接等措施。</p>
    </article>
  </div>
</template>
