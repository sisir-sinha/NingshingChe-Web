<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import AsyncState from '../components/AsyncState.vue';
import { api } from '../api';
import { useAsync } from '../composables/useAsync';
import { useMeta } from '../composables/useMeta';
import { sanitizeHtml } from '../../sanitize';
import { bn } from '../../utils';

const route = useRoute();
const id = computed(() => String(route.params.id ?? ''));
const { data, status, error, reload } = useAsync(() => api.topic(id.value), [id]);

useMeta(() => ({ title: data.value?.title ?? 'আলোচনা', path: route.path }));
const body = computed(() => sanitizeHtml(data.value?.body ?? ''));
</script>

<template>
  <div class="container page--gap">
    <p><router-link class="link-more" to="/forum"><i class="fa-solid fa-arrow-left" aria-hidden="true"></i> ফোরামে ফিরুন</router-link></p>

    <AsyncState :status="status" :error="error" variant="topic" @retry="reload">
      <article v-if="data" class="article">
        <header class="article__head">
          <h1 class="article__title">{{ data.title }}</h1>
          <div class="meta">
            <span><i class="fa-regular fa-user" aria-hidden="true"></i> {{ data.author }}</span>
            <span><i class="fa-regular fa-comment" aria-hidden="true"></i> {{ bn(data.replies.length) }} উত্তর</span>
            <span><i class="fa-regular fa-eye" aria-hidden="true"></i> {{ bn(data.views) }}</span>
          </div>
        </header>
        <div class="article__body" v-html="body"></div>
      </article>

      <section class="section">
        <h2 class="section-title">উত্তর</h2>
        <ul v-if="data?.replies.length" class="comment-list">
          <li v-for="reply in data.replies" :key="reply.id" class="comment">
            <span class="avatar avatar--initial">{{ reply.author.slice(0, 1) }}</span>
            <div>
              <p class="comment__who">
                {{ reply.author }}
                <i v-if="reply.official" class="fa-solid fa-circle-check" style="color: var(--brand)" aria-label="সরকারি" />
                <span class="text-faint">{{ reply.date }}</span>
              </p>
              <p class="comment__text">{{ reply.body }}</p>
            </div>
          </li>
        </ul>
        <p v-else class="empty"><i class="fa-regular fa-comment" aria-hidden="true"></i> এখনো কোনো উত্তর নেই।</p>
      </section>
    </AsyncState>
  </div>
</template>
