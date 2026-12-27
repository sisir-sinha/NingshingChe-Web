<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import AsyncState from '../components/AsyncState.vue';
import ArticleCard from '../components/ArticleCard.vue';
import { api } from '../api';
import { useAsync } from '../composables/useAsync';
import { useMeta } from '../composables/useMeta';
import { bn } from '../../utils';

const props = defineProps<{ mode: 'recent' | 'featured' | 'category' | 'tag' | 'author' | 'search'; name?: string }>();
const route = useRoute();
const router = useRouter();
const page = ref(Number(route.query.page) || 1);

const titles: Record<string, string> = {
  recent: 'সাম্প্রতিক লেখা',
  featured: 'ফিচার্ড লেখা',
  category: 'বিভাগ',
  tag: 'ট্যাগ',
  author: 'লেখক',
  search: 'খোঁজার ফল',
};

const heading = computed(() => {
  const base = titles[props.mode] ?? 'লেখা';
  return props.name ? `${base} · ${props.name}` : base;
});

const params = computed(() => ({
  page: page.value,
  limit: 12,
  ...(props.mode === 'category' ? { category: props.name } : {}),
  ...(props.mode === 'tag' ? { tag: String(props.name ?? '').replace(/_/g, ' ') } : {}),
  ...(props.mode === 'author' ? { author: props.name } : {}),
  ...(props.mode === 'search' ? { q: props.name } : {}),
}));

const { data, status, error, reload } = useAsync(
  () => (props.mode === 'search' && !props.name
    ? Promise.resolve({ items: [], total: 0, page: 1, pages: 1 })
    : api.articles(params.value)),
  [params]
);

useMeta(() => ({ title: heading.value, path: route.path, noindex: props.mode === 'search' }));

watch(page, (value) => {
  void router.replace({ query: { ...route.query, page: value > 1 ? String(value) : undefined } });
  void reload();
});
watch(() => props.name, () => { page.value = 1; void reload(); });
</script>

<template>
  <div class="container page--gap">
    <header class="list-head">
      <h1 class="section-title">{{ heading }}</h1>
      <p v-if="data" class="text-faint">{{ bn(data.total) }} টি লেখা</p>
    </header>

    <AsyncState :status="status" :error="error" variant="cards" @retry="reload">
      <div v-if="data?.items?.length" class="grid grid--cards">
        <ArticleCard v-for="article in data.items" :key="article.id" :article="article" />
      </div>
      <p v-else class="empty"><i class="fa-regular fa-folder-open" aria-hidden="true"></i> এখানে এখনো কিছু নেই।</p>

      <nav v-if="data && data.pages > 1" class="pagination" aria-label="পৃষ্ঠা">
        <button type="button" class="btn btn--ghost btn--sm" :disabled="page <= 1" @click="page = Math.max(1, page - 1)">
          <i class="fa-solid fa-chevron-left" aria-hidden="true"></i> আগের
        </button>
        <span>পৃষ্ঠা {{ bn(page) }} / {{ bn(data.pages) }}</span>
        <button type="button" class="btn btn--ghost btn--sm" :disabled="page >= data.pages" @click="page = Math.min(data.pages, page + 1)">
          পরের <i class="fa-solid fa-chevron-right" aria-hidden="true"></i>
        </button>
      </nav>
    </AsyncState>
  </div>
</template>
