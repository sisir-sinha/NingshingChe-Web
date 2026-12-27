<script setup lang="ts">
/**
 * A skeleton shaped like the page it stands in for — the hero is hero-shaped,
 * the book grid is cover-shaped, an article is headline-then-prose. Loading
 * should look like the page arriving, not like a different page.
 */
defineProps<{ variant?: string }>();
</script>

<template>
  <!-- Home ------------------------------------------------------------- -->
  <div v-if="variant === 'home'" class="sk-page" aria-hidden="true">
    <div class="sk sk--hero"></div>
    <div class="sk-row">
      <span v-for="n in 6" :key="n" class="sk sk--chip" style="width: 104px"></span>
    </div>
    <div class="sk-head">
      <div class="sk sk--title" style="width: 220px"></div>
    </div>
    <div class="grid grid--cards">
      <div v-for="n in 6" :key="n" class="sk-card">
        <div class="sk sk--media"></div>
        <div class="sk-stack">
          <div class="sk sk--line" style="width: 40%"></div>
          <div class="sk sk--title"></div>
          <div class="sk sk--line"></div>
          <div class="sk sk--line" style="width: 70%"></div>
        </div>
      </div>
    </div>
    <div class="sk-head"><div class="sk sk--title" style="width: 180px"></div></div>
    <div class="grid grid--authors">
      <div v-for="n in 4" :key="n" class="sk-stack sk-center">
        <div class="sk sk--portrait" style="border-radius: 50%"></div>
        <div class="sk sk--line" style="width: 70%"></div>
        <div class="sk sk--line" style="width: 45%"></div>
      </div>
    </div>
  </div>

  <!-- Article ---------------------------------------------------------- -->
  <div v-else-if="variant === 'article'" class="sk-page sk-page--narrow" aria-hidden="true">
    <div class="sk-stack sk-article-head">
      <div class="sk sk--chip" style="width: 96px"></div>
      <div class="sk sk--title" style="height: 2.4rem"></div>
      <div class="sk sk--title" style="width: 62%; height: 2.4rem"></div>
      <div class="sk-row">
        <div class="sk sk--avatar" style="border-radius: 50%"></div>
        <div class="sk-stack" style="flex: 1">
          <div class="sk sk--line" style="width: 30%"></div>
          <div class="sk sk--line" style="width: 20%"></div>
        </div>
      </div>
    </div>
    <div class="sk sk--cover"></div>
    <div class="sk-stack sk-prose" style="margin-top: 1.6rem">
      <div v-for="n in 12" :key="n" class="sk sk--line" :style="{ width: n % 5 === 0 ? '64%' : '100%' }"></div>
    </div>
  </div>

  <!-- Book grid / author grid / forum rows ------------------------------ -->
  <div v-else-if="variant === 'books'" class="grid grid--books" aria-hidden="true">
    <div v-for="n in 8" :key="n" class="sk-stack">
      <div class="sk sk--book"></div>
      <div class="sk sk--line" style="width: 80%"></div>
    </div>
  </div>

  <div v-else-if="variant === 'authors'" class="grid grid--authors" aria-hidden="true">
    <div v-for="n in 8" :key="n" class="sk-stack sk-center">
      <div class="sk sk--portrait" style="border-radius: 50%"></div>
      <div class="sk sk--line" style="width: 72%"></div>
      <div class="sk sk--line" style="width: 46%"></div>
    </div>
  </div>

  <div v-else-if="variant === 'forum'" class="sk-stack" aria-hidden="true">
    <div v-for="n in 5" :key="n" class="sk sk--pill" style="height: 3.4rem; border-radius: 14px"></div>
  </div>

  <div v-else-if="variant === 'topic'" class="sk-stack" aria-hidden="true">
    <div class="sk sk--title" style="width: 55%"></div>
    <div class="sk sk--line" style="width: 30%"></div>
    <div v-for="n in 4" :key="n" class="sk-row sk-row--card">
      <div class="sk sk--avatar" style="border-radius: 50%"></div>
      <div class="sk-stack" style="flex: 1">
        <div class="sk sk--line" style="width: 34%"></div>
        <div class="sk sk--line"></div>
        <div class="sk sk--line" style="width: 80%"></div>
      </div>
    </div>
  </div>

  <div v-else-if="variant === 'player'" class="sk-stack" aria-hidden="true">
    <div class="sk-row sk-row--card">
      <div class="sk sk--thumb" style="width: 96px; height: 96px"></div>
      <div class="sk-stack" style="flex: 1">
        <div class="sk sk--title" style="width: 45%"></div>
        <div class="sk sk--line" style="width: 30%"></div>
        <div class="sk sk--line" style="height: 6px; border-radius: 999px"></div>
      </div>
    </div>
    <div v-for="n in 6" :key="n" class="sk-row">
      <div class="sk sk--thumb"></div>
      <div class="sk-stack" style="flex: 1">
        <div class="sk sk--line" style="width: 46%"></div>
        <div class="sk sk--line" style="width: 24%"></div>
      </div>
    </div>
  </div>

  <div v-else-if="variant === 'prose'" class="sk-page sk-page--narrow" aria-hidden="true">
    <div class="sk sk--title" style="width: 50%"></div>
    <div class="sk-stack sk-prose" style="margin-top: 1.2rem">
      <div v-for="n in 10" :key="n" class="sk sk--line" :style="{ width: n % 4 === 0 ? '68%' : '100%' }"></div>
    </div>
  </div>

  <!-- Listing / default ------------------------------------------------ -->
  <div v-else-if="variant === 'cards'" class="sk-page" aria-hidden="true">
    <div class="sk-head">
      <div class="sk sk--title" style="width: 240px"></div>
      <div class="sk sk--line" style="width: 160px"></div>
    </div>
    <div class="grid grid--cards">
      <div v-for="n in 9" :key="n" class="sk-card">
        <div class="sk sk--media"></div>
        <div class="sk-stack">
          <div class="sk sk--line" style="width: 38%"></div>
          <div class="sk sk--title"></div>
          <div class="sk sk--line"></div>
          <div class="sk sk--line" style="width: 65%"></div>
        </div>
      </div>
    </div>
  </div>

  <!-- Reader / dashboard rows ------------------------------------------ -->
  <div v-else class="sk-stack" aria-hidden="true">
    <div v-for="n in 6" :key="n" class="sk-row">
      <div class="sk sk--line" :style="{ width: `${28 + (n % 3) * 6}%` }"></div>
    </div>
  </div>
</template>
