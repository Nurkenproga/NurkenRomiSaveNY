<script setup>
// Пиксельный холст фиксированного размера + цикл кадров.
import { ref, onMounted, onBeforeUnmount } from 'vue';

const props = defineProps({ width: Number, height: Number, draw: Function });
const cv = ref(null);
let raf = 0, last = 0, t = 0;

onMounted(() => {
  const c = cv.value;
  c.width = props.width; c.height = props.height;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  last = performance.now();
  const frame = now => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
    props.draw(ctx, t, dt);
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
});
onBeforeUnmount(() => cancelAnimationFrame(raf));
</script>

<template><canvas ref="cv"></canvas></template>
