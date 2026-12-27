<script setup lang="ts">
import { useMeta } from '../composables/useMeta';
useMeta(() => ({ title: 'পাতাটি পাওয়া যায়নি' }));
</script>

<template>
  <div class="container container--narrow page--gap">
    <div class="empty">
      <i class="fa-solid fa-compass" aria-hidden="true"></i>
      <h1 class="section-title">৪০৪ — পাতাটি পাওয়া যায়নি</h1>
      <p>ঠিকানাটি ভুল হতে পারে, অথবা লেখাটি সরানো হয়েছে।</p>
      <div class="pill-row pill-row--center">
        <router-link class="btn btn--primary" to="/">হোমে ফিরুন</router-link>
        <router-link class="btn btn--ghost" to="/search">খুঁজুন</router-link>
      </div>
    </div>
  </div>
</template>
