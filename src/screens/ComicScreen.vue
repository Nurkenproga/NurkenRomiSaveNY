<script setup>
// Вступительный комикс: 4 кадра в детальном пиксель-стиле, появляются по тапу.
import { ref, nextTick } from 'vue';
import PixelStage from '../components/PixelStage.vue';
import { buildIntroComic } from '../comic/panels.js';

const emit = defineEmits(['done']);
const panels = buildIntroComic();

const shown = ref(1);
const scroller = ref(null);
async function next() {
  if (shown.value < panels.length) {
    shown.value++;
    await nextTick();
    scroller.value.scrollTo({ top: scroller.value.scrollHeight, behavior: 'smooth' });
  }
}
</script>

<template>
  <div class="stage comic" @click="next">
    <div class="paper"></div>
    <div class="scroller" ref="scroller">
      <div class="chapter">ГЛАВА 0 · ЁЛКА</div>
      <TransitionGroup name="panel">
        <div v-for="(p, i) in panels.slice(0, shown)" :key="i" class="panel" :class="{ right: i % 2 === 1 }">
          <div class="caption">{{ p.caption }}</div>
          <div class="frame" :class="{ art: p.art }" :style="p.art ? null : { aspectRatio: p.w + '/' + p.h }">
            <img v-if="p.art" :src="p.art" alt="" />
            <PixelStage v-else :width="p.w" :height="p.h" :draw="p.draw" />
            <div v-for="(b, j) in p.bubbles" :key="j" class="bubble" :class="[b.tail, { wide: b.wide }]"
                 :style="{ left: b.x + '%', top: b.y + '%' }">
              <b>{{ b.who }}:</b> {{ b.text }}
            </div>
          </div>
        </div>
      </TransitionGroup>
      <div class="end">
        <div v-if="shown < panels.length" class="hint">▼ тап</div>
        <button v-else class="btn gold" @click.stop="emit('done')">Начать <PixIcon n="right" /></button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.comic { background: #0c0b22; cursor: pointer; }
.paper { position: absolute; inset: 0; background:
  radial-gradient(circle at 20% 10%, rgba(120, 90, 200, .18), transparent 50%),
  repeating-linear-gradient(45deg, rgba(255,255,255,.025) 0 2px, transparent 2px 6px); }
.scroller { position: absolute; inset: 0; overflow-y: auto; padding: 6% 5% 10%; scrollbar-width: none; }
.scroller::-webkit-scrollbar { display: none; }
.chapter { text-align: center; color: #ffd86b; font-size: clamp(9px, 2.8vmin, 14px); margin-bottom: 1.4em; text-shadow: 0 2px 0 #6e1a26, 0 4px 0 #05060f; }
.panel { margin-bottom: 1.5em; }
.panel.right .caption { text-align: right; }
.caption { display: inline-block; font-size: clamp(6px, 1.9vmin, 9px); line-height: 1.7; color: #1a1020; background: #ffd86b;
  padding: .5em .8em; border: 2px solid #05060f; position: relative; z-index: 2; margin-bottom: -2px; }
.panel.right .caption { float: right; }
.frame { position: relative; clear: both; width: 100%; border: 3px solid #05060f; box-shadow: 0 0 0 2px #f7efdc, 5px 5px 0 2px #05060f; overflow: hidden; }
.frame.art img { display: block; width: 100%; height: auto; }
.frame canvas { position: absolute; inset: 0; width: 100%; height: 100%; image-rendering: pixelated; }
.bubble {
  position: absolute; max-width: 62%; background: #fff; color: #1a1020; border: 2px solid #05060f;
  font-size: clamp(6px, 1.9vmin, 9px); line-height: 1.7; padding: .6em .8em; box-shadow: 3px 3px 0 rgba(5, 6, 15, .5);
  animation: pop .45s cubic-bezier(.2, 1.6, .4, 1) .35s both;
}
.bubble.wide { max-width: 92%; }
.bubble b { color: #c2304a; }
.bubble.right { left: auto !important; right: 4%; }
.bubble::after { content: ''; position: absolute; bottom: -8px; width: 8px; height: 8px; background: #fff; border-right: 2px solid #05060f; border-bottom: 2px solid #05060f; transform: skewX(30deg); }
.bubble.left::after { left: 14px; }
.bubble.right::after { right: 14px; transform: skewX(-30deg); border-right: 0; border-left: 2px solid #05060f; }
.end { text-align: center; padding: 1em 0 2em; }
.hint { font-size: 9px; color: #cfe0ff; animation: blink 1s steps(2) infinite; }
.panel-enter-active { transition: transform .45s cubic-bezier(.2, 1.4, .4, 1), opacity .3s; }
.panel-enter-from { transform: translateX(-30%) rotate(-3deg); opacity: 0; }
.panel.right.panel-enter-from { transform: translateX(30%) rotate(3deg); }
@keyframes pop { 0% { opacity: 0; transform: scale(.5); } 100% { opacity: 1; transform: none; } }
@keyframes blink { 50% { opacity: 0; } }
</style>
