<script setup>
// Пасхалка «Чай на двоих»: 5 проигрышей подряд — в карточку приходит Нуркен с чаем. Содержимое карточки «Почти!» (LevelShell, SnowGame).
import PixelStage from '../../components/PixelStage.vue';
import { drawHero } from '../../pixel/walker.js';
import { drawMug } from '../../pixel/cozy.js';
import { glow, px } from '../../pixel/util.js';
import { findEgg } from '../../data/eggs.js';
const emit = defineEmits(['together', 'again']);
const fresh = findEgg('tea');
const W = 112, H = 58, FEET = 54, LINES = ['Пять раз подряд? Всё, перерыв на чай.', 'Ну что, опять? Я уже поставил чайник.'];
const line = LINES[fresh ? 0 : 1];
let x = -14;
function draw(ctx, t, dt) {
  px(ctx, '#1c1440', 0, 0, W, H); for (let i = 0; i < W; i += 8) px(ctx, '#241a4e', i, 0, 4, 46);
  px(ctx, '#3a2630', 0, 46, W, 12); px(ctx, '#5a3a40', 0, 46, W, 1); glow(ctx, 56, 26, 46, '#ffb35c', .3);
  const walk = x < 33; if (walk) x = Math.min(33, x + dt * 26);
  // столик между ними
  px(ctx, '#1a0f1c', 47, 39, 20, 3); px(ctx, '#b87a48', 48, 39, 18, 2); px(ctx, '#7a4a30', 50, 42, 2, 11); px(ctx, '#7a4a30', 62, 42, 2, 11);
  px(ctx, 'rgba(5,3,12,.4)', Math.round(x) - 8, FEET - 1, 16, 2); px(ctx, 'rgba(5,3,12,.4)', 73, FEET - 1, 16, 2);
  drawHero(ctx, 'nurken', walk ? 'right' : t % 7 < 5 ? 'down' : 'right', walk ? [0, 1, 2, 1][Math.floor(t * 7) % 4] : 1, x, FEET, 1);
  drawHero(ctx, 'roma', walk || t % 7 > 5 ? 'left' : 'down', 1, 81, FEET, 1);
  if (walk) drawMug(ctx, Math.round(x) + 8, FEET - 21, t, '#e6eeff'); else { drawMug(ctx, 49, 33, t, '#e6eeff'); drawMug(ctx, 58, 33, t + 1, '#ffd0e0'); }
  if (!walk) for (let k = 0; k < 2; k++) { const p = (t * .4 + k * .5) % 1, hx = Math.round(56 + (k ? 5 : -5) + Math.sin(p * 6) * 2), y = Math.round(24 - p * 16); ctx.globalAlpha = 1 - p; px(ctx, '#ff5a8a', hx - 2, y, 2, 2); px(ctx, '#ff5a8a', hx + 1, y, 2, 2); px(ctx, '#ff5a8a', hx - 2, y + 1, 5, 1); px(ctx, '#ff5a8a', hx - 1, y + 2, 3, 1); px(ctx, '#ff5a8a', hx, y + 3); ctx.globalAlpha = 1; }
}
</script>

<template>
  <div class="tea">
    <div v-if="fresh" class="egg">Пасхалка!</div>
    <div class="h">Давай вместе</div>
    <PixelStage class="cv" :width="W" :height="H" :draw="draw" />
    <p>Нуркен: {{ line }}</p>
    <button class="btn gold" @click="emit('together')">Давай! <PixIcon n="heart" /></button>
    <button class="btn link" @click="emit('again')"><PixIcon n="retry" /> нет, я сама</button>
  </div>
</template>

<style scoped>
.egg { font-size: calc(var(--p) * 3.4); color: #ff9ac0; margin-bottom: calc(var(--p) * 2.5); }
.h { font-size: calc(var(--p) * 6); color: #fff0b0; margin-bottom: calc(var(--p) * 4); text-shadow: 0 var(--p) 0 #8a5a1c; }
.cv { width: 100%; image-rendering: pixelated; display: block; border: calc(var(--p) * .6) solid #4a3a80; }
p { font-size: calc(var(--p) * 3.6); line-height: 1.7; color: #dcd6ff; margin: calc(var(--p) * 4) 0 calc(var(--p) * 5); }
.btn { font-size: calc(var(--p) * 4); }
.btn.link { display: block; margin: calc(var(--p) * 1) auto 0; background: none; border: none; box-shadow: none; color: #cfc2ff; font-size: calc(var(--p) * 3.2); padding: calc(var(--p) * 1.5); }
</style>
