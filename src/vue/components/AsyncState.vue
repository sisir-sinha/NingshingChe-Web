<script setup lang="ts">
import Skeleton from './Skeleton.vue';

defineProps<{
  status: 'idle' | 'loading' | 'ready' | 'error';
  error?: string;
  /** Which page shape to draw while loading: home, article, cards, books, … */
  variant?: string;
}>();
defineEmits<{ retry: [] }>();
</script>

<template>
  <div v-if="status === 'loading' || status === 'idle'" aria-live="polite" aria-busy="true">
    <Skeleton :variant="variant" />
  </div>

  <div v-else-if="status === 'error'" class="empty" role="alert">
    <i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i>
    <p>{{ error || 'কিছু একটা ভুল হয়েছে।' }}</p>
    <button type="button" class="btn btn--ghost" @click="$emit('retry')"><i class="fa-solid fa-rotate" aria-hidden="true"></i> আবার চেষ্টা করুন</button>
  </div>

  <slot v-else />
</template>
