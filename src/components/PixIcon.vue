<script setup>
// Пиксельные иконки (шрифт Press Start 2P не рисует ✦ ♥ ◂ ▸ — браузер подставляет мелкие глифы).
// <PixIcon n="heart" /> — размер 1em, цвет — currentColor или color.
import { computed } from 'vue';
const P = {
  spark: ['...1...', '...1...', '..111..', '1111111', '..111..', '...1...', '...1...'],
  heart: ['.11.11.', '1111111', '1111111', '.11111.', '..111..', '...1...'],
  left: ['...1', '..11', '.111', '1111', '.111', '..11', '...1'],
  right: ['1...', '11..', '111.', '1111', '111.', '11..', '1...'],
  retry: ['..111.1', '.1...11', '1...111', '1......', '1.....1', '.1...1.', '..111..'],
  close: ['11...11', '.11.11.', '..111..', '..111..', '.11.11.', '11...11'],
  check: ['......1', '.....11', '1...11.', '11.11..', '.111...', '..1....'],
  lock: ['..111..', '.1...1.', '.1...1.', '1111111', '111.111', '111.111', '1111111'],
  gift: ['.11.11.', '..111..', '1111111', '1..1..1', '1111111', '1..1..1', '1111111'],
  bulb: ['..111..', '.11111.', '.11111.', '.11111.', '..111..', '..1.1..', '..111..'],
  snow: ['1..1..1', '.1.1.1.', '..111..', '1111111', '..111..', '.1.1.1.', '1..1..1'],
  peony: ['.111.', '11111', '11111', '11111', '.111.', '..1..', '.111.'],
  note: ['...1111', '...1..1', '...1..1', '...1..1', '.111.11', '1111111', '.11..1.'],
  mute: ['1..1111', '.1.1..1', '..11..1', '...1..1', '.1111.1', '1111.1.', '.11...1'],
  bell: ['...1...', '..111..', '.11111.', '.11111.', '.11111.', '1111111', '...1...'],
  dress: ['..1.1..', '..111..', '.11111.', '..111..', '.11111.', '1111111', '1111111']
};
const COLORS = { heart: '#ff6a8a', spark: '#f2c46b', peony: '#f28ab0' };
// сургучная печать с сердцем — многоцветная, 13×13
function seal() {
  const out = [], c = 6;
  for (let y = 0; y < 13; y++) for (let x = 0; x < 13; x++) {
    const d = Math.hypot(x - c, y - c) + (((x * 7 + y * 3) % 5) === 0 ? 0.4 : 0); // неровный край сургуча
    if (d > 6.4) continue;
    const lit = (c - x) + (c - y);
    out.push([x, y, d > 5.5 ? '#4a0614' : d > 4.6 ? (lit > 2 ? '#e04a5c' : '#8a1226') : lit > 5 ? '#c8283e' : lit < -4 ? '#8a1226' : '#a8182e']);
  }
  P.heart.forEach((r, j) => [...r].forEach((v, i) => { if (v === '1') out.push([3 + i, 4 + j, j < 1 ? '#ffd0d8' : '#ff8a9c']); }));
  out.push([4, 5, '#ffffff']);
  return out;
}
const props = defineProps({ n: String, color: String });
const shape = computed(() => (props.n === 'seal' ? Array(13).fill('.'.repeat(13)) : P[props.n] || P.spark));
const rects = computed(() => (props.n === 'seal' ? seal() : shape.value.flatMap((r, y) => [...r].map((v, x) => (v === '1' ? [x, y] : null)).filter(Boolean))));
</script>

<template>
  <svg class="pix" :viewBox="`0 0 ${shape[0].length} ${shape.length}`" shape-rendering="crispEdges"
    :style="{ width: shape[0].length / shape.length + 'em', color: color || COLORS[n] }">
    <rect v-for="([x, y, c], k) in rects" :key="k" :x="x" :y="y" width="1" height="1" :fill="c || 'currentColor'" />
  </svg>
</template>

<style scoped>
.pix { height: 1em; vertical-align: -0.1em; display: inline-block; flex: none; }
</style>
