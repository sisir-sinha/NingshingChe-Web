<script setup lang="ts">
defineProps<{ title: string; more?: string; icon?: string }>();
</script>

<template>
  <div class="section-head">
    <h2 class="section-title">
      <i v-if="icon" :class="['fa-solid', icon]" aria-hidden="true"></i> {{ title }}
    </h2>
    <router-link v-if="more" class="link-more" :to="more">সব দেখুন <i class="fa-solid fa-arrow-right" aria-hidden="true"></i></router-link>
  </div>
</template>
