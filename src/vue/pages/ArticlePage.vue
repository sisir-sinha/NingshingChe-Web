<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import AsyncState from '../components/AsyncState.vue';
import ArticleCard from '../components/ArticleCard.vue';
import { api } from '../api';
import { useAsync } from '../composables/useAsync';
import { useMeta } from '../composables/useMeta';
import { sanitizeHtml } from '../../sanitize';
import { bn, img, toast } from '../../utils';
import type { Article, Comment } from '../types';

const route = useRoute();
const slug = computed(() => decodeURIComponent(String(route.params.slug ?? '')));

const { data, status, error, reload } = useAsync(() => api.article(slug.value), [slug]);

const comments = ref<Comment[]>([]);
const related = ref<Article[]>([]);
const fontSize = ref(100);

const html = computed(() => sanitizeHtml(data.value?.content ?? ''));
const loaded = computed(() => (status.value === 'ready' && Boolean(data.value)));

useMeta(() => ({
  title: data.value?.title ?? '',
  description: data.value?.seoDescription || data.value?.excerpt || '',
  image: data.value?.image || undefined,
  path: data.value?.path ?? route.path,
  type: 'article',
  publishedTime: data.value?.iso,
}));

watch(
  data,
  async (article) => {
    if (!article) return;
    comments.value = await api.comments(article.id).catch(() => []);
    const list = await api.articles({ category: article.category, limit: 4 }).catch(() => null);
    related.value = (list?.items ?? []).filter((item) => item.id !== article.id).slice(0, 3);
  },
  // A hydrating article already has its body: the comments and related links
  // are the one part that still arrives after paint.
  { immediate: true }
);

async function copyLink(): Promise<void> {
  try {
    await navigator.clipboard.writeText(location.href);
    toast('লিংক কপি করা হয়েছে');
  } catch {
    window.prompt('লিংক', location.href);
  }
}

function printPage(): void {
  window.print();
}
</script>

<template>
  <div class="container page--gap">
    <AsyncState :status="status" :error="error" variant="article" @retry="reload">
      <article v-if="loaded && data" class="article">
        <header class="article__head">
          <router-link v-if="data.category" class="chip" :to="`/category/${encodeURIComponent(data.category)}`">{{ data.category }}</router-link>
          <h1 class="article__title">{{ data.title }}</h1>
          <p v-if="data.subtitle" class="article__subtitle">{{ data.subtitle }}</p>
          <div class="meta">
            <span><i class="fa-regular fa-user" aria-hidden="true"></i> {{ data.author || 'নিংশিং চে' }}</span>
            <span><i class="fa-regular fa-calendar" aria-hidden="true"></i> {{ data.date }}</span>
            <span><i class="fa-regular fa-clock" aria-hidden="true"></i> {{ bn(data.minutes) }} মিনিট পাঠ</span>
            <span v-if="data.views"><i class="fa-regular fa-eye" aria-hidden="true"></i> {{ bn(data.views) }}</span>
          </div>
          <div class="article__tools">
            <button type="button" class="icon-btn icon-btn--plain" aria-label="লেখা ছোট করুন" @click="fontSize = Math.max(85, fontSize - 10)"><i class="fa-solid fa-minus" aria-hidden="true"></i></button>
            <button type="button" class="icon-btn icon-btn--plain" aria-label="লেখা বড় করুন" @click="fontSize = Math.min(140, fontSize + 10)"><i class="fa-solid fa-plus" aria-hidden="true"></i></button>
            <button type="button" class="icon-btn icon-btn--plain" aria-label="লিংক কপি করুন" @click="copyLink"><i class="fa-solid fa-link" aria-hidden="true"></i></button>
            <button type="button" class="icon-btn icon-btn--plain" aria-label="প্রিন্ট" @click="printPage"><i class="fa-solid fa-print" aria-hidden="true"></i></button>
          </div>
        </header>

        <img v-if="data.image" class="article__image" :src="img(data.image, 1200)" :alt="data.title" width="1200" height="630" decoding="async" />

        <!-- Sanitised by sanitizeHtml: scripts, event handlers and javascript: URLs are removed. -->
        <div class="article__body" :style="{ fontSize: `${fontSize}%` }" v-html="html"></div>

        <div v-if="data.tags.length" class="pill-row">
          <router-link v-for="tag in data.tags" :key="tag" class="tag" :to="`/tag/${encodeURIComponent(tag)}`">#{{ tag }}</router-link>
        </div>
      </article>

      <section v-if="loaded" class="section">
        <h2 class="section-title"><i class="fa-regular fa-comments" aria-hidden="true"></i> মন্তব্য ({{ bn(comments.length) }})</h2>
        <ul v-if="comments.length" class="comment-list">
          <li v-for="comment in comments" :key="comment.id" class="comment">
            <span class="avatar avatar--initial">{{ comment.name.slice(0, 1) }}</span>
            <div>
              <p class="comment__who">{{ comment.name }} <span class="text-faint">{{ comment.date }}</span></p>
              <p class="comment__text">{{ comment.text }}</p>
            </div>
          </li>
        </ul>
        <p v-else class="empty"><i class="fa-regular fa-comment" aria-hidden="true"></i> এখনো কোনো মন্তব্য নেই।</p>
      </section>

      <section v-if="related.length" class="section">
        <h2 class="section-title">একই বিভাগে</h2>
        <div class="grid grid--cards">
          <ArticleCard v-for="article in related" :key="article.id" :article="article" />
        </div>
      </section>
    </AsyncState>
  </div>
</template>
