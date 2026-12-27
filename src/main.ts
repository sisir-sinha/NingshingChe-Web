import './styles/base.css';
import './styles/layout.css';
import './styles/components.css';
import './styles/vue.css';

import { createApp } from 'vue';
import App from './App.vue';
import { router } from './vue/router';

createApp(App).use(router).mount('#app');
