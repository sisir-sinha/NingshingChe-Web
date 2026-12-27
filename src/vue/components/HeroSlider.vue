<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import Swiper from 'swiper';
import { A11y, Autoplay, EffectFade, Keyboard, Navigation, Pagination } from 'swiper/modules';
import 'swiper/css';
import 'swiper/css/effect-fade';
import 'swiper/css/pagination';
import { img } from '../../utils';
import type { Article } from '../types';

const props = defineProps<{ slides: Article[] }>();
const host = ref<HTMLElement | null>(null);
const prev = ref<HTMLElement | null>(null);
const next = ref<HTMLElement | null>(null);
let instance: Swiper | null = null;

onMounted(() => {
  if (!host.value || !props.slides.length) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  instance = new Swiper(host.value, {
    modules: [A11y, Autoplay, EffectFade, Keyboard, Navigation, Pagination],
    effect: 'fade',
    fadeEffect: { crossFade: true },
    loop: props.slides.length > 1,
    speed: reduced ? 0 : 650,
    autoplay: reduced ? false : { delay: 6500, disableOnInteraction: false, pauseOnMouseEnter: true },
    keyboard: { enabled: true, onlyInViewport: true },
    navigation: { prevEl: prev.value, nextEl: next.value },
    pagination: { el: '.hero-slider__dots', clickable: true },
    a11y: { prevSlideMessage: 'আগের', nextSlideMessage: 'পরের' },
  });
});

onBeforeUnmount(() => { instance?.destroy(true, true); instance = null; });
</script>

<template>
  <section class="hero-slider" aria-roledescription="carousel" aria-label="নির্বাচিত লেখা">
    <div ref="host" class="swiper">
      <div class="swiper-wrapper">
        <div v-for="(slide, index) in slides" :key="slide.id" class="swiper-slide hero-slide">
          <img v-if="slide.image" class="hero-slide__media" :src="img(slide.image, 1400)" :alt="slide.title" :loading="index === 0 ? 'eager' : 'lazy'" :fetchpriority="index === 0 ? 'high' : 'auto'" decoding="async" />
          <div class="hero-slide__body">
            <router-link v-if="slide.category" class="chip chip--on-media" :to="`/category/${encodeURIComponent(slide.category)}`">{{ slide.category }}</router-link>
            <h2 class="hero-slide__title"><router-link :to="slide.path">{{ slide.title }}</router-link></h2>
            <p class="hero-slide__excerpt">{{ slide.excerpt }}</p>
            <div class="hero-slide__foot">
              <router-link class="btn btn--primary" :to="slide.path">পড়ুন <i class="fa-solid fa-arrow-right" aria-hidden="true"></i></router-link>
              <span class="hero-slide__by">{{ slide.author }} · {{ slide.date }}</span>
            </div>
          </div>
        </div>
      </div>
      <div class="hero-slider__dots"></div>
    </div>
    <div class="slider-nav hero-slider__nav">
      <button ref="prev" type="button" class="icon-btn icon-btn--glass" aria-label="আগের স্লাইড"><i class="fa-solid fa-chevron-left" aria-hidden="true"></i></button>
      <button ref="next" type="button" class="icon-btn icon-btn--glass" aria-label="পরের স্লাইড"><i class="fa-solid fa-chevron-right" aria-hidden="true"></i></button>
    </div>
  </section>
</template>
