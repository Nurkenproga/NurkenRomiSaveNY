import { createApp } from 'vue';
import { initMusic } from './audio/music.js';
import { initSfx } from './audio/sfx.js';
import App from './App.vue';
import './style.css';
import PixIcon from './components/PixIcon.vue';
import PixText from './components/PixText.vue';

// пиксельные иконки вместо ✦ ♥ ◂ ▸ — доступны во всех шаблонах
createApp(App).component('PixIcon', PixIcon).component('PixText', PixText).mount('#app');
initMusic();
initSfx();
