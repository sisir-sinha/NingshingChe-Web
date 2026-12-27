<script setup lang="ts">
import { computed } from 'vue';
import AsyncState from '../components/AsyncState.vue';
import { api } from '../api';
import { useAsync } from '../composables/useAsync';
import { useMeta } from '../composables/useMeta';
import { bn } from '../../utils';

const { data, status, error, reload } = useAsync(() => api.forum());
useMeta(() => ({ title: 'ফোরাম', path: '/forum' }));

const categories = computed(() => data.value?.categories ?? []);
const discussions = computed(() => data.value?.discussions ?? []);
const categoryName = (id: string) => categories.value.find((category) => category.id === id)?.title ?? 'সাধারণ';
</script>

<template>
  <div class="container page--gap">
    <header class="list-head">
      <h1 class="section-title"><i class="fa-solid fa-comments" aria-hidden="true"></i> ফোরাম</h1>
      <p class="text-faint">বিষ্ণুপ্রিয়া মণিপুরি ভাষা, সাহিত্য আর সংস্কৃতি নিয়ে আলোচনা</p>
    </header>

    <AsyncState :status="status" :error="error" variant="forum" @retry="reload">
      <div v-if="categories.length" class="pill-row">
        <span v-for="category in categories" :key="category.id" class="chip">
          {{ category.title }}
          <span v-if="category.locked" class="count"><i class="fa-solid fa-lock" aria-hidden="true"></i></span>
        </span>
      </div>

      <ul v-if="discussions.length" class="rows">
        <li v-for="topic in discussions" :key="topic.id" class="row">
          <router-link class="row__title" :to="`/forum/${topic.id}`">
            <i v-if="topic.official" class="fa-solid fa-circle-check" style="color: var(--brand)" aria-label="সরকারি" />
            {{ topic.title }}
          </router-link>
          <p class="row__meta">
            <span><i class="fa-regular fa-user" aria-hidden="true"></i> {{ topic.author }}</span>
            <span><i class="fa-regular fa-comment" aria-hidden="true"></i> {{ bn(topic.replies) }} উত্তর</span>
            <span><i class="fa-regular fa-eye" aria-hidden="true"></i> {{ bn(topic.views) }}</span>
            <span class="chip">{{ categoryName(topic.categoryId) }}</span>
          </p>
          <p class="row__excerpt">{{ topic.excerpt }}</p>
        </li>
      </ul>
      <p v-else class="empty"><i class="fa-regular fa-comments" aria-hidden="true"></i> এখনো কোনো আলোচনা শুরু হয়নি।</p>
    </AsyncState>
  </div>
</template>
