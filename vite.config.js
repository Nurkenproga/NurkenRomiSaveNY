import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

// base './' — чтобы сайт работал на GitHub Pages из любой папки
export default defineConfig({
  base: './',
  plugins: [vue()],
  server: { port: 5173 }
});
