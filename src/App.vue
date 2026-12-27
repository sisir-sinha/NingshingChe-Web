<script setup lang="ts">
import SiteHeader from './vue/components/SiteHeader.vue';
import SiteFooter from './vue/components/SiteFooter.vue';
</script>

<template>
  <a class="skip-link" href="#main">মূল বিভাগে যান</a>
  <SiteHeader />
  <main id="main" class="page">
    <router-view v-slot="{ Component }">
      <component :is="Component" />
    </router-view>
  </main>
  <SiteFooter />
</template>
