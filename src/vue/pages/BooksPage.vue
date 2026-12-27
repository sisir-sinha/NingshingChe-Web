<script setup lang="ts">
import AsyncState from '../components/AsyncState.vue';
import { api } from '../api';
import { useAsync } from '../composables/useAsync';
import { useMeta } from '../composables/useMeta';
import { bn, img } from '../../utils';

const { data, status, error, reload } = useAsync(() => api.books());
useMeta(() => ({ title: 'বই ও প্রকাশনা', path: '/pdf' }));
</script>

<template>
  <div class="container page--gap">
    <header class="list-head">
      <h1 class="section-title"><i class="fa-solid fa-book" aria-hidden="true"></i> বই ও প্রকাশনা</h1>
      <p class="text-faint">{{ data ? `${bn(data.length)} টি বই` : 'বিষ্ণুপ্রিয়া মণিপুরি বইপত্র' }}</p>
    </header>

    <AsyncState :status="status" :error="error" variant="books" @retry="reload">
      <div class="grid grid--books">
        <article v-for="book in data ?? []" :key="book.id" class="book">
          <router-link class="book__cover" :to="`/read_pdf/${book.id}`" tabindex="-1" aria-hidden="true">
            <img v-if="book.cover" :src="img(book.cover, 420)" :alt="book.title" loading="lazy" width="300" height="400" />
            <span v-else class="media media--empty"><i class="fa-solid fa-book" aria-hidden="true"></i></span>
          </router-link>
          <h2 class="book__title"><router-link :to="`/read_pdf/${book.id}`">{{ book.title }}</router-link></h2>
          <p v-if="book.author" class="book__date">{{ book.author }}</p>
          <p v-if="book.published" class="book__date">{{ book.published }}</p>
          <router-link class="btn btn--ghost btn--sm" :to="`/read_pdf/${book.id}`">
            <i class="fa-solid fa-book-open" aria-hidden="true"></i> পড়ুন
          </router-link>
        </article>
      </div>
    </AsyncState>
  </div>
</template>
