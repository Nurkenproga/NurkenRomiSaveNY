<script setup>
// Ряд пиксельных звёзд ★★☆ (шрифт рисует ★ слишком мелко).
defineProps({ n: { type: Number, default: 0 }, of: { type: Number, default: 3 } });
// звезда 7×7
const PIX = ['...1...', '..111..', '1111111', '.11111.', '..111..', '.11.11.', '.1...1.'];
const rects = PIX.flatMap((r, y) => [...r].map((v, x) => (v === '1' ? { x, y } : null)).filter(Boolean));
</script>

<template>
  <span class="stars-row">
    <svg v-for="i in of" :key="i" viewBox="0 0 7 7" shape-rendering="crispEdges" :class="{ on: i <= n }">
      <rect v-for="(r, k) in rects" :key="k" :x="r.x" :y="r.y" width="1" height="1" />
    </svg>
  </span>
</template>

<style scoped>
.stars-row { display: inline-flex; gap: 0.18em; vertical-align: middle; }
svg { width: 1.1em; height: 1.1em; fill: #3a2f66; }
svg.on { fill: #f2c46b; filter: drop-shadow(0 0 2px rgba(242, 196, 107, .6)); }
</style>
