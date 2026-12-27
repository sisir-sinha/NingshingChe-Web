<script setup lang="ts">
import AsyncState from '../components/AsyncState.vue';
import { api } from '../api';
import { useAsync } from '../composables/useAsync';
import { useMeta } from '../composables/useMeta';
import { bn, img } from '../../utils';

const { data, status, error, reload } = useAsync(() => api.authors());
useMeta(() => ({ title: 'লেখক', path: '/lekhok' }));
</script>

<template>
  <div class="container page--gap">
    <header class="list-head">
      <h1 class="section-title"><i class="fa-solid fa-users" aria-hidden="true"></i> আমাদের লেখক</h1>
      <p class="text-faint">যাঁরা নিংশিং চে-র জন্য লিখছেন</p>
    </header>

    <AsyncState :status="status" :error="error" variant="authors" @retry="reload">
      <div class="grid grid--authors grid--authors-wide">
        <router-link v-for="author in data ?? []" :key="author.id" class="author-card author-card--wide" :to="`/author/${encodeURIComponent(author.name)}`">
          <span class="author-card__avatar">
            <img v-if="author.image" :src="img(author.image, 240)" :alt="author.name" loading="lazy" width="120" height="120" />
            <span v-else class="avatar avatar--initial avatar--xl">{{ author.name.slice(0, 1) }}</span>
          </span>
          <span class="author-card__name">
            {{ author.name }}
            <i v-if="author.verified" class="fa-solid fa-circle-check" aria-label="যাচাইকৃত" style="color: var(--brand)"></i>
          </span>
          <span class="author-card__role">{{ author.role || 'লেখক' }}</span>
          <span class="author-card__role">{{ bn(author.count) }} টি লেখা</span>
          <p v-if="author.bio" class="card__excerpt">{{ author.bio }}</p>
        </router-link>
      </div>
    </AsyncState>
  </div>
</template>
