<script setup lang="ts">
import { computed } from 'vue';
import AsyncState from '../components/AsyncState.vue';
import ArticleCard from '../components/ArticleCard.vue';
import HeroSlider from '../components/HeroSlider.vue';
import SectionHead from '../components/SectionHead.vue';
import { api } from '../api';
import { useAsync } from '../composables/useAsync';
import { useMeta } from '../composables/useMeta';
import { bn, img } from '../../utils';

const { data, status, error, reload } = useAsync(() => api.home());

useMeta(() => ({
  title: '',
  description: 'ইমার ঠারে বিষ্ণুপ্রিয়া মণিপুরি সাহিত্য, সংস্কৃতি, ইতিহাস চর্চার অনলাইন প্লাটফর্ম নিংশিং চে',
  path: '/',
}));

const latest = computed(() => data.value?.latest ?? []);
const featured = computed(() => data.value?.featured ?? []);
const special = computed(() => data.value?.special ?? []);
const categories = computed(() => data.value?.categories ?? []);
const authors = computed(() => data.value?.authors ?? []);
const books = computed(() => data.value?.books ?? []);
</script>

<template>
  <div class="container page--gap">
    <h1 class="sr-only">নিংশিং চে — বিষ্ণুপ্রিয়া মণিপুরি তথ্যকোষ</h1>
    <AsyncState :status="status" :error="error" variant="home" @retry="reload">
      <HeroSlider v-if="data?.sliders?.length" :slides="data.sliders" />

      <section v-if="categories.length" class="section">
        <div class="pill-row">
          <router-link v-for="category in categories.slice(0, 12)" :key="category.slug || category.name" class="chip" :to="`/category/${encodeURIComponent(category.name)}`">
            {{ category.name }} <span class="count">{{ bn(category.count) }}</span>
          </router-link>
        </div>
      </section>

      <section class="section">
        <SectionHead title="সাম্প্রতিক লেখা" icon="fa-newspaper" more="/recent" />
        <div class="grid grid--cards">
          <ArticleCard v-for="article in latest.slice(0, 6)" :key="article.id" :article="article" />
        </div>
      </section>

      <section v-if="featured.length" class="section">
        <SectionHead title="ফিচার্ড" icon="fa-star" more="/featured" />
        <div class="grid grid--cards">
          <ArticleCard v-for="article in featured.slice(0, 3)" :key="article.id" :article="article" size="wide" />
        </div>
      </section>

      <section v-if="special.length" class="section">
        <SectionHead title="বিশেষ নিবন্ধ" icon="fa-bookmark" />
        <div class="grid grid--cards">
          <ArticleCard v-for="article in special.slice(0, 4)" :key="article.id" :article="article" size="compact" />
        </div>
      </section>

      <section v-if="authors.length" class="section">
        <SectionHead title="আমাদের লেখক" icon="fa-users" more="/lekhok" />
        <div class="grid grid--authors">
          <router-link v-for="author in authors.slice(0, 8)" :key="author.name" class="author-card" :to="`/author/${encodeURIComponent(author.name)}`">
            <span class="author-card__avatar">
              <img v-if="author.image" :src="img(author.image, 200)" :alt="author.name" loading="lazy" width="96" height="96" />
              <span v-else class="avatar avatar--initial">{{ author.name.slice(0, 1) }}</span>
            </span>
            <span class="author-card__name">{{ author.name }}</span>
            <span class="author-card__role">{{ bn(author.count) }} টি লেখা</span>
          </router-link>
        </div>
      </section>

      <section v-if="books.length" class="section">
        <SectionHead title="বই ও প্রকাশনা" icon="fa-book" more="/pdf" />
        <div class="grid grid--books">
          <article v-for="book in books.slice(0, 6)" :key="book.id" class="book">
            <router-link class="book__cover" :to="`/read_pdf/${book.id}`" tabindex="-1" aria-hidden="true">
              <img v-if="book.cover" :src="img(book.cover, 420)" :alt="book.title" loading="lazy" width="300" height="400" />
              <span v-else class="media media--empty"><i class="fa-solid fa-book" aria-hidden="true"></i></span>
            </router-link>
            <h3 class="book__title"><router-link :to="`/read_pdf/${book.id}`">{{ book.title }}</router-link></h3>
            <p v-if="book.published" class="book__date">{{ book.published }}</p>
          </article>
        </div>
      </section>

      <section class="section">
        <div class="app-cta">
          <div>
            <h2 class="section-title">সঙ্গীত আর আলোচনা</h2>
            <p>বিষ্ণুপ্রিয়া মণিপুরি গান শুনুন, ফোরামে আলোচনায় যোগ দিন — দুটোই এক জায়গায়।</p>
          </div>
          <div class="pill-row pill-row--center">
            <router-link class="btn btn--primary" to="/music"><i class="fa-solid fa-music" aria-hidden="true"></i> সঙ্গীত</router-link>
            <router-link class="btn btn--ghost" to="/forum"><i class="fa-solid fa-comments" aria-hidden="true"></i> ফোরাম</router-link>
          </div>
        </div>
      </section>
    </AsyncState>
  </div>
</template>
