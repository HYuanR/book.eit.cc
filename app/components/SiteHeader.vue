<script setup lang="ts">
const config = useResources()
const { toggleTheme } = useTheme()
</script>

<template>
  <header class="site-header">
    <NuxtLink class="site-title" to="/">{{ config.site.name }}</NuxtLink>

    <div class="site-actions">
      <nav class="site-nav" aria-label="主导航">
        <ul>
          <li v-for="item in config.navigation" :key="item.to">
            <NuxtLink :to="item.to">{{ item.label }}</NuxtLink>
          </li>
        </ul>
      </nav>

      <button
        class="theme-toggle"
        type="button"
        aria-label="切换明暗主题"
        title="切换明暗主题"
        @click="toggleTheme"
      >
        <svg
          class="theme-icon theme-icon-sun"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
        </svg>
        <svg
          class="theme-icon theme-icon-moon"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
        </svg>
      </button>
    </div>
  </header>
</template>
