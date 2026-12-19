<script setup>
// Тестовый экран (?dev&screen=faces): варианты причёсок для комикса, чтобы выбрать самый похожий.
import { onMounted, ref } from 'vue';
import { figureLayer } from '../pixel/figure.js';

const rows = [
  { who: 'nurken', items: [['A', 'flow', 'по фото: шторка, до скул']], o: { eyes: 'open', mouth: 'smile' } },
  { who: 'roma', items: [['A', 'straight', 'прямой пробор'], ['B', 'wispy', 'лёгкая чёлка'], ['C', 'tucked', 'прядь за ухом']], o: { eyes: 'open', mouth: 'smile' } }
];
const canvases = ref([]);
onMounted(() => {
  rows.forEach((r, ri) => r.items.forEach(([, style], i) => {
    const cv = canvases.value[ri * 3 + i];
    const src = figureLayer(44, 52, r.who, 22, 28, { ...r.o, hair: style, rim: { color: '#7fd4ff', dx: 1 } });
    cv.width = 44; cv.height = 52;
    const g = cv.getContext('2d'); g.fillStyle = '#141a40'; g.fillRect(0, 0, 44, 52); g.drawImage(src, 0, 0);
  }));
});
</script>

<template>
  <div class="faces">
    <template v-for="(r, ri) in rows" :key="r.who">
      <h3>{{ r.who === 'nurken' ? 'Нуркен' : 'Рома' }}</h3>
      <div class="row">
        <figure v-for="(it, i) in r.items" :key="it[0]">
          <canvas :ref="el => canvases[ri * 3 + i] = el"></canvas>
          <figcaption><b>{{ r.who === 'nurken' ? 'Н' : 'Р' }}{{ it[0] }}</b> {{ it[2] }}</figcaption>
        </figure>
      </div>
    </template>
  </div>
</template>

<style scoped>
.faces { width: min(100vw, 480px); height: 100dvh; overflow-y: auto; padding: 16px; background: #0b0f2c; }
h3 { color: #ffd86b; font-size: 12px; margin: 12px 0; }
.row { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
figure { margin: 0; text-align: center; }
canvas { width: 100%; image-rendering: pixelated; border: 2px solid #05060f; }
figcaption { font-size: 8px; line-height: 1.6; color: #cfe0ff; margin-top: 6px; }
b { color: #ff8ab8; }
</style>
