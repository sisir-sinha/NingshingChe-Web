<script setup lang="ts">
defineProps<{ status: 'idle' | 'loading' | 'ready' | 'error'; error?: string; rows?: number }>();
defineEmits<{ retry: [] }>();
</script>

<template>
  <div v-if="status === 'loading' || status === 'idle'" class="sk-stack" aria-live="polite" aria-busy="true">
    <div v-for="index in rows ?? 3" :key="index" class="sk-card">
      <div class="sk sk--media"></div>
      <div class="sk-stack">
        <div class="sk sk--title"></div>
        <div class="sk sk--line"></div>
        <div class="sk sk--line"></div>
      </div>
    </div>
  </div>

  <div v-else-if="status === 'error'" class="empty" role="alert">
    <i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i>
    <p>{{ error || 'কিছু একটা ভুল হয়েছে।' }}</p>
    <button type="button" class="btn btn--ghost" @click="$emit('retry')"><i class="fa-solid fa-rotate" aria-hidden="true"></i> আবার চেষ্টা করুন</button>
  </div>

  <slot v-else />
</template>
