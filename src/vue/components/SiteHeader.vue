<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { currentTheme, toggleTheme } from '../theme';
import { todayBn } from '../../utils';

const router = useRouter();
const open = ref(false);
const term = ref('');
const theme = ref<'light' | 'dark'>('light');
// Filled on the client: the server's date and the reader's date are not always
// the same day, and a server-rendered date would flash and then correct itself.
const today = ref('');
onMounted(() => {
  theme.value = currentTheme();
  today.value = todayBn();
});

const nav = computed(() => [
  { to: '/', label: 'হোম', icon: 'fa-house' },
  { to: '/recent', label: 'নতুন', icon: 'fa-clock' },
  { to: '/featured', label: 'ফিচার্ড', icon: 'fa-star' },
  { to: '/lekhok', label: 'লেখক', icon: 'fa-users' },
  { to: '/pdf', label: 'বই', icon: 'fa-book' },
  { to: '/forum', label: 'ফোরাম', icon: 'fa-comments' },
  { to: '/music', label: 'সঙ্গীত', icon: 'fa-music' },
]);

function search(): void {
  const q = term.value.trim();
  if (!q) return;
  open.value = false;
  void router.push({ name: 'search', query: { q } });
}

function flip(): void {
  theme.value = toggleTheme();
}
</script>

<template>
  <header class="topbar">
    <div class="topbar__inner container">
      <span class="topbar__date"><i class="fa-regular fa-calendar" aria-hidden="true"></i> {{ today }}</span>
      <nav class="topbar__links" aria-label="সংক্ষিপ্ত লিংক">
        <router-link to="/about-us">আমাদের কথা</router-link>
        <router-link to="/contact">যোগাযোগ</router-link>
        <router-link to="/admin"><i class="fa-solid fa-shield-halved" aria-hidden="true"></i> কোষাধ্যক্ষ</router-link>
        <button type="button" class="icon-btn icon-btn--plain" :aria-label="theme === 'dark' ? 'দিনের রঙ' : 'রাতের রঙ'" @click="flip">
          <i :class="theme === 'dark' ? 'fa-regular fa-sun' : 'fa-regular fa-moon'" aria-hidden="true"></i>
        </button>
      </nav>
    </div>
  </header>

  <div class="bar">
    <div class="bar__inner container">
      <router-link class="brand" to="/">
        <img class="brand__logo" src="https://surajit-singha-sisir.github.io/NingshingCheNew/NingshingChe-Logo.png" alt="নিংশিং চে" width="48" height="48" />
        <span class="brand__text">
          <span class="brand__name">নিংশিং চে</span>
          <span class="brand__tag">বিষ্ণুপ্রিয়া মণিপুরি তথ্যকোষ</span>
        </span>
      </router-link>

      <nav class="nav" aria-label="প্রধান মেনু">
        <router-link v-for="item in nav" :key="item.to" class="nav__link" :to="item.to" active-class="is-active" exact-active-class="is-active">
          <i :class="['fa-solid', item.icon]" aria-hidden="true"></i> {{ item.label }}
        </router-link>
      </nav>

      <div class="bar__tools">
        <form class="inline-search" role="search" @submit.prevent="search">
          <label class="sr-only" for="site-search">খুঁজুন</label>
          <i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
          <input id="site-search" v-model="term" type="search" placeholder="খুঁজুন…" enterkeyhint="search" />
        </form>
        <button type="button" class="icon-btn" :aria-expanded="open" aria-controls="mobile-nav" @click="open = !open">
          <i :class="open ? 'fa-solid fa-xmark' : 'fa-solid fa-bars'" aria-hidden="true"></i>
          <span class="sr-only">মেনু</span>
        </button>
      </div>
    </div>

    <nav v-show="open" id="mobile-nav" class="nav nav--stacked container" aria-label="মোবাইল মেনু">
      <router-link v-for="item in nav" :key="item.to" class="nav__link" :to="item.to" @click="open = false">
        <i :class="['fa-solid', item.icon]" aria-hidden="true"></i> {{ item.label }}
      </router-link>
      <router-link class="nav__link" to="/about-us" @click="open = false"><i class="fa-solid fa-circle-info" aria-hidden="true"></i> আমাদের কথা</router-link>
      <router-link class="nav__link" to="/contact" @click="open = false"><i class="fa-solid fa-envelope" aria-hidden="true"></i> যোগাযোগ</router-link>
    </nav>
  </div>
</template>
