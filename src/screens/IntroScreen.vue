<script setup>
// Заставка: камера медленно опускается со звёздного неба на ночную Алматы,
// внизу — Рома и Нуркен на заснеженном балконе, со спины.
import { ref, onMounted, onBeforeUnmount } from 'vue';
import PixelStage from '../components/PixelStage.vue';
import { createAlmaty } from '../scenes/almaty.js';
import { makeSnow, drawSnow, px, glow } from '../pixel/util.js';
import { Pixel } from '../pixel/sprites.js';

const emit = defineEmits(['start']);
const W = 162, H = 288, WORLD = 470, BASE = 380;
const city = createAlmaty({ w: W, h: WORLD, base: BASE, seed: 4 });
const snow = makeSnow(70, W, H, 12);
const PAN = 5.5;
const ease = x => x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x);

let shoot = null, nextShoot = 2.5;

function draw(ctx, t, dt) {
  const cam = Math.round(ease(t / PAN) * (WORLD - H));
  city.draw(ctx, t, 0, -cam);

  // падающая звезда
  nextShoot -= dt;
  if (nextShoot <= 0) { shoot = { x: 40 + Math.random() * 100, y: 10 + Math.random() * 50, life: 0 }; nextShoot = 3 + Math.random() * 4; }
  if (shoot) {
    shoot.life += dt;
    const k = shoot.life / 0.7;
    if (k > 1) shoot = null;
    else for (let i = 0; i < 12; i++) {
      ctx.globalAlpha = (1 - i / 12) * (1 - k);
      px(ctx, '#ffffff', Math.round(shoot.x - k * 50 - i), Math.round(shoot.y + k * 25 + i / 2));
    }
    ctx.globalAlpha = 1;
  }

  // балкон (в координатах мира)
  const by = 426 - cam;
  ctx.fillStyle = '#0b0b1d'; ctx.fillRect(0, by, W, 4);
  ctx.fillStyle = '#dfe8ff'; ctx.fillRect(0, by - 1, W, 1);
  for (let x = 2; x < W; x += 6) { ctx.fillStyle = '#0b0b1d'; ctx.fillRect(x, by + 4, 1, 18); }
  ctx.fillStyle = '#0b0b1d'; ctx.fillRect(0, by + 21, W, 2);
  ctx.fillStyle = '#121228'; ctx.fillRect(0, by + 23, W, WORLD - 426 - 23 + 10);
  ctx.fillStyle = '#c9d4f5'; ctx.fillRect(0, by + 23, W, 1);
  for (let x = 0; x < W; x += 3) { ctx.fillStyle = '#9aa6d0'; ctx.fillRect(x, by + 24 + (x % 2), 2, 1); }

  // герои со спины
  const feet = 462 - cam;
  const bob = Math.floor(t * 1.2) % 2;
  const n = Pixel.getSprite('nurken', { back: true, lean: 1, bob });
  const r = Pixel.getSprite('roma', { back: true, lean: -1, bob: 1 - bob });
  glow(ctx, 81, feet - 30, 50, '#ffb35c', 0.08);
  ctx.drawImage(n, 60, feet - n.feetRow);
  ctx.drawImage(r, 76, feet - r.feetRow);

  drawSnow(ctx, snow, dt, W, H);

  // лёгкая виньетка
  const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.75);
  v.addColorStop(0, 'rgba(3,3,12,0)'); v.addColorStop(1, 'rgba(3,3,12,.55)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
}

const showTitle = ref(false), showTap = ref(false);
const timers = [];
onMounted(() => {
  timers.push(setTimeout(() => (showTitle.value = true), 1800));
  timers.push(setTimeout(() => (showTap.value = true), 4600));
});
onBeforeUnmount(() => timers.forEach(clearTimeout));
function tap() { if (showTap.value) emit('start'); }

const line1 = [...'РОМА'], line2 = [...'НУРКЕН'];
</script>

<template>
  <div class="stage intro" @click="tap">
    <PixelStage :width="W" :height="H" :draw="draw" />
    <div v-if="showTitle" class="title">
      <div class="row">
        <span v-for="(ch, i) in line1" :key="'a' + i" class="ch" :style="{ animationDelay: i * 0.09 + 's' }">{{ ch }}</span>
      </div>
      <div class="and">и</div>
      <div class="row">
        <span v-for="(ch, i) in line2" :key="'b' + i" class="ch" :style="{ animationDelay: 0.5 + i * 0.09 + 's' }">{{ ch }}</span>
      </div>
      <div class="sub"><PixIcon n="spark" /> спасают Новый год <PixIcon n="spark" /></div>
    </div>
    <div v-if="showTap" class="tap"><PixIcon n="right" /> нажми, чтобы начать</div>
  </div>
</template>

<style scoped>
.intro { cursor: pointer; }
.title { position: absolute; left: 0; right: 0; top: 13%; text-align: center; pointer-events: none; }
.row { display: flex; justify-content: center; gap: .08em; font-size: clamp(22px, 8.4vmin, 46px); line-height: 1.15; }
.ch {
  display: inline-block; color: #ffd86b; opacity: 0;
  text-shadow: 0 .09em 0 #c2541f, 0 .18em 0 #6e1a26, 0 .27em 0 #05060f, 0 0 .5em rgba(255, 190, 90, .55);
  animation: drop .7s cubic-bezier(.2, 1.6, .4, 1) forwards, shine 3s ease-in-out 2s infinite;
}
.and { font-size: clamp(10px, 3.4vmin, 18px); color: #ff8ab8; margin: .5em 0 .4em; opacity: 0; animation: pop .5s .45s forwards; text-shadow: 0 2px 0 #05060f; }
.sub {
  margin-top: 1.4em; font-size: clamp(8px, 2.8vmin, 14px); color: #e9f0ff; letter-spacing: .05em; opacity: 0;
  animation: pop .6s 1.3s forwards; text-shadow: 0 2px 0 #05060f, 0 0 12px rgba(160, 200, 255, .8);
}
.tap {
  position: absolute; left: 0; right: 0; top: 47%; text-align: center; font-size: clamp(8px, 2.6vmin, 13px);
  color: #fff; text-shadow: 0 2px 0 #05060f; animation: blink 1.1s steps(2) infinite;
}
@keyframes drop { 0% { opacity: 0; transform: translateY(-120%) scale(1.4); } 100% { opacity: 1; transform: none; } }
@keyframes pop { 0% { opacity: 0; transform: scale(.6); } 100% { opacity: 1; transform: none; } }
@keyframes shine { 0%, 100% { filter: brightness(1); } 50% { filter: brightness(1.35); } }
@keyframes blink { 50% { opacity: 0; } }
</style>
