import './styles/base.css';
import './styles/layout.css';
import './styles/components.css';
import './styles/vue.css';

import { createApp, createSSRApp } from 'vue';
import { createWebHistory } from 'vue-router';
import App from './App.vue';
import { createAppRouter } from './vue/router';
import { hydrate } from './vue/api';

/**
 * The browser half of the app.
 *
 * If the server rendered this page, `#app` already holds its markup and Vue
 * hydrates it — the first paint is the finished page, not a skeleton. If it is
 * empty (the static GitHub Pages copy), the app mounts from scratch and behaves
 * like a plain SPA.
 */
const state = (window as unknown as { __NC_STATE__?: Record<string, unknown> }).__NC_STATE__ ?? {};
hydrate(state);

const host = document.getElementById('app');
// Server-rendered pages arrive with their data and their markup: hydrate them.
// The crawler pages the build writes are plain HTML with no state — mounting
// fresh there renders the app instead of trying to reconcile two documents.
const rendered = Object.keys(state).length > 0 && Boolean(host?.childElementCount);
const app = rendered ? createSSRApp(App) : createApp(App);

app.use(createAppRouter(createWebHistory(import.meta.env.BASE_URL)));
void app.mount('#app');
