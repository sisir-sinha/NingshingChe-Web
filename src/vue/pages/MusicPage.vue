<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import AsyncState from '../components/AsyncState.vue';
import { api } from '../api';
import { useAsync } from '../composables/useAsync';
import { useMeta } from '../composables/useMeta';
import { bn, img } from '../../utils';
import type { Track } from '../types';

const { data, status, error, reload } = useAsync(() => api.music(80));
useMeta(() => ({ title: 'সঙ্গীত', path: '/music' }));

const audio = ref<HTMLAudioElement | null>(null);
const current = ref<Track | null>(null);
const playing = ref(false);
const position = ref(0);
const duration = ref(0);
const volume = ref(0.9);

const tracks = computed(() => data.value ?? []);

function play(track: Track): void {
  current.value = track;
  playing.value = true;
  void Promise.resolve().then(() => {
    const element = audio.value;
    if (!element) return;
    element.src = track.audio;
    element.volume = volume.value;
    void element.play().catch(() => { playing.value = false; });
  });
}

function toggle(): void {
  const element = audio.value;
  if (!element || !current.value) {
    if (tracks.value[0]) play(tracks.value[0]);
    return;
  }
  if (element.paused) { void element.play().catch(() => {}); } else { element.pause(); }
}

function step(delta: number): void {
  if (!tracks.value.length) return;
  const index = current.value ? tracks.value.findIndex((item) => item.id === current.value?.id) : -1;
  const next = tracks.value[(index + delta + tracks.value.length) % tracks.value.length];
  if (next) play(next);
}

function seek(event: Event): void {
  const value = Number((event.target as HTMLInputElement).value);
  if (audio.value) audio.value.currentTime = value;
}

function changeVolume(event: Event): void {
  volume.value = Number((event.target as HTMLInputElement).value);
  if (audio.value) audio.value.volume = volume.value;
}

const clock = (seconds: number): string =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

watch(audio, (element) => {
  if (!element) return;
  element.addEventListener('timeupdate', () => { position.value = element.currentTime; });
  element.addEventListener('loadedmetadata', () => { duration.value = element.duration || 0; });
  element.addEventListener('play', () => { playing.value = true; });
  element.addEventListener('pause', () => { playing.value = false; });
  element.addEventListener('ended', () => step(1));
});

onBeforeUnmount(() => { audio.value?.pause(); });
</script>

<template>
  <div class="container page--gap">
    <header class="list-head">
      <h1 class="section-title"><i class="fa-solid fa-music" aria-hidden="true"></i> সঙ্গীত</h1>
      <p class="text-faint">বিষ্ণুপ্রিয়া মণিপুরি গান — শুনুন, খুঁজুন, সংগ্রহ করুন</p>
    </header>

    <AsyncState :status="status" :error="error" variant="player" @retry="reload">
      <div class="player card">
        <div class="player__now">
          <img v-if="current?.image" :src="img(current.image, 200)" :alt="current.title" width="72" height="72" />
          <span v-else class="media media--empty"><i class="fa-solid fa-music" aria-hidden="true"></i></span>
          <div>
            <p class="player__title">{{ current?.title || 'একটি গান বেছে নিন' }}</p>
            <p class="player__artist">{{ current?.artist || `${bn(tracks.length)} টি গান` }}</p>
          </div>
        </div>
        <div class="player__controls">
          <button type="button" class="icon-btn icon-btn--plain" aria-label="আগের গান" @click="step(-1)"><i class="fa-solid fa-backward-step" aria-hidden="true"></i></button>
          <button type="button" class="icon-btn player__play" :aria-label="playing ? 'বিরতি' : 'চালান'" @click="toggle">
            <i :class="playing ? 'fa-solid fa-pause' : 'fa-solid fa-play'" aria-hidden="true"></i>
          </button>
          <button type="button" class="icon-btn icon-btn--plain" aria-label="পরের গান" @click="step(1)"><i class="fa-solid fa-forward-step" aria-hidden="true"></i></button>
        </div>
        <div class="player__seek">
          <span>{{ clock(position) }}</span>
          <input type="range" min="0" :max="duration || 0" step="1" :value="position" aria-label="গানের অবস্থান" @input="seek" />
          <span>{{ clock(duration) }}</span>
          <input class="player__volume" type="range" min="0" max="1" step="0.05" :value="volume" aria-label="শব্দ" @input="changeVolume" />
        </div>
        <audio ref="audio" preload="none"></audio>
      </div>

      <ul class="rows">
        <li v-for="track in tracks" :key="track.id" class="row row--track" :class="{ 'is-active': current?.id === track.id }">
          <button type="button" class="row__play" :aria-label="`${track.title} চালান`" @click="play(track)">
            <i :class="current?.id === track.id && playing ? 'fa-solid fa-pause' : 'fa-solid fa-play'" aria-hidden="true"></i>
          </button>
          <div class="row__media">
            <img v-if="track.image" :src="img(track.image, 120)" :alt="track.title" loading="lazy" width="56" height="56" />
          </div>
          <div>
            <p class="row__title">{{ track.title }}</p>
            <p class="row__meta">
              <span>{{ track.artist || 'অজানা শিল্পী' }}</span>
              <span v-if="track.duration">{{ clock(track.duration) }}</span>
              <span v-if="track.loves"><i class="fa-solid fa-heart" aria-hidden="true"></i> {{ bn(track.loves) }}</span>
            </p>
          </div>
        </li>
      </ul>
    </AsyncState>
  </div>
</template>
