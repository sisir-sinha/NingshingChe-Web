<script setup lang="ts">
import { img } from '../../utils';
import type { Article } from '../types';

const props = withDefaults(defineProps<{ article: Article; size?: 'default' | 'wide' | 'compact' }>(), { size: 'default' });
</script>

<template>
  <article :class="['card', size === 'wide' ? 'card--wide' : '', size === 'compact' ? 'card--compact' : '']">
    <router-link class="card__media" :to="article.path" tabindex="-1" aria-hidden="true">
      <img v-if="article.image" :src="img(article.image, size === 'wide' ? 900 : 520)" :alt="article.title" loading="lazy" decoding="async" width="520" height="300" />
      <span v-else class="media media--empty" aria-hidden="true"><i class="fa-regular fa-image"></i></span>
      <span v-if="article.special" class="chip chip--on-media">বিশেষ</span>
    </router-link>
    <div class="card__body">
      <router-link v-if="article.category" class="chip" :to="`/category/${encodeURIComponent(article.category)}`">{{ article.category }}</router-link>
      <h3 class="card__title"><router-link :to="article.path">{{ article.title }}</router-link></h3>
      <p v-if="article.excerpt" class="card__excerpt">{{ article.excerpt }}</p>
      <div class="meta">
        <span><i class="fa-regular fa-user" aria-hidden="true"></i> {{ article.author || 'নিংশিং চে' }}</span>
        <span><i class="fa-regular fa-calendar" aria-hidden="true"></i> {{ article.date }}</span>
        <span><i class="fa-regular fa-clock" aria-hidden="true"></i> {{ article.minutes }} মিনিট</span>
      </div>
    </div>
  </article>
</template>
