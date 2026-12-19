<script setup>
// Игрушка дня крупным пикселем (для открытых дверок календаря и коробочки).
import { ref, onMounted } from 'vue';
import { drawOrnament } from '../scenes/tree.js';
const props = defineProps({ type: String, color: String });
const cv = ref(null);
onMounted(() => {
  const c = cv.value; c.width = 9; c.height = 11;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#c9b27a'; ctx.fillRect(4, 0, 1, 3); // ниточка
  drawOrnament(ctx, props.type, props.color, 4, 6);
});
</script>

<template><canvas ref="cv" class="orn"></canvas></template>

<style scoped>
.orn { image-rendering: pixelated; width: 100%; height: 100%; object-fit: contain; }
</style>
