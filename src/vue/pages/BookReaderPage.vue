<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import AsyncState from '../components/AsyncState.vue';
import { api } from '../api';
import { useAsync } from '../composables/useAsync';
import { useMeta } from '../composables/useMeta';

const route = useRoute();
const id = computed(() => String(route.params.id ?? ''));
const { data, status, error, reload } = useAsync(async () => {
  const books = await api.books();
  return books.find((book) => book.id === id.value) ?? null;
}, [id]);

const book = computed(() => data.value);
useMeta(() => ({ title: book.value?.title ?? 'বই', path: route.path }));
</script>

<template>
  <div class="container page--gap">
    <p><router-link class="link-more" to="/pdf"><i class="fa-solid fa-arrow-left" aria-hidden="true"></i> সব বই</router-link></p>

    <AsyncState :status="status" :error="error" variant="reader" @retry="reload">
      <template v-if="book">
        <header class="list-head">
          <h1 class="section-title">{{ book.title }}</h1>
          <p v-if="book.author" class="text-faint">{{ book.author }}</p>
          <div class="pill-row">
            <a v-if="book.file" class="btn btn--primary btn--sm" :href="book.file" target="_blank" rel="noopener noreferrer">
              <i class="fa-solid fa-download" aria-hidden="true"></i> ডাউনলোড
            </a>
            <a v-if="book.file" class="btn btn--ghost btn--sm" :href="book.file" target="_blank" rel="noopener noreferrer">
              <i class="fa-solid fa-up-right-from-square" aria-hidden="true"></i> নতুন ট্যাবে
            </a>
          </div>
        </header>

        <div v-if="book.file" class="pdf-frame">
          <iframe :src="book.file" :title="book.title" loading="lazy"></iframe>
        </div>
        <p v-else class="empty"><i class="fa-solid fa-file-pdf" aria-hidden="true"></i> এই বইয়ের ফাইল এখনো যুক্ত হয়নি।</p>
      </template>
      <p v-else class="empty"><i class="fa-regular fa-circle-question" aria-hidden="true"></i> এই বইটি পাওয়া যায়নি।</p>
    </AsyncState>
  </div>
</template>
