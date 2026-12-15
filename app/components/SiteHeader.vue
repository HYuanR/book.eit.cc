<script setup lang="ts">
const config = useResources()
</script>

<template>
  <header class="site-header">
    <NuxtLink class="site-title" to="/">{{ config.site.name }}</NuxtLink>
    <nav class="site-nav" aria-label="主导航">
      <ul>
        <li v-for="item in config.navigation" :key="item.to">
          <NuxtLink :to="item.to">{{ item.label }}</NuxtLink>
        </li>
      </ul>
    </nav>
  </header>
</template>
