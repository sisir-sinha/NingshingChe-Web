<script setup lang="ts">
import SiteFooter from './vue/components/SiteFooter.vue';
import SiteHeader from './vue/components/SiteHeader.vue';
</script>

<template>
  <a class="skip-link" href="#main">মূল বিভাগে যান</a>
  <SiteHeader />
  <main id="main" class="page">
    <router-view v-slot="{ Component, route }">
      <!-- Pages arrive as whole units: the old one leaves, the new one rises. -->
      <transition name="page" mode="out-in">
        <component :is="Component" :key="route.path.startsWith('/admin') ? route.name : route.fullPath" />
      </transition>
    </router-view>
  </main>
  <SiteFooter />
</template>
