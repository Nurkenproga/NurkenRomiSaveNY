<script setup>
// Комикс после игры дня (src/data/comics.js): тап — следующий кадр, в конце — настоящие фото и дальше к коробочке.
import { ref, nextTick } from 'vue';
import { store } from '../store.js';
import { COMICS } from '../data/comics.js';
import { sfx } from '../audio/sfx.js';

const props = defineProps({ day: Number });
const emit = defineEmits(['done']);
const c = COMICS[props.day], total = c.panels.length + 1;
const shown = ref(store.done.has(props.day) ? total : 1); // перечитывает — сразу всё
for (const p of c.panels) new Image().src = p.img;
for (const [src] of c.final.photos) new Image().src = src;

const scroller = ref(null);
async function next() {
  if (shown.value >= total) return;
  shown.value++; sfx(shown.value === total ? 'gold' : 'pop');
  await nextTick();
  const s = scroller.value, el = s.querySelector(`[data-n="${shown.value}"]`);
  // кадр влезает — показать целиком снизу, не влезает — начать с его верха
  const top = el.offsetTop - 12, bottom = el.offsetTop + el.offsetHeight + s.clientWidth * .1 - s.clientHeight;
  s.scrollTo({ top: Math.min(top, bottom), behavior: 'smooth' });
}
</script>

<template>
  <div class="stage sc" @click="next">
    <div class="scroller" ref="scroller">
      <div class="title">{{ c.title }}</div>
      <div v-for="(p, i) in c.panels.slice(0, shown)" :key="i" class="panel" :data-n="i + 1">
        <div v-if="p.caption" class="cap">{{ p.caption }}</div>
        <div class="frame">
          <img :src="p.img" :width="p.w" :height="p.h" alt="" />
          <div v-if="p.dream" class="dream"><img :src="p.dream" alt="" /></div>
        </div>
        <div v-for="([who, text, side], j) in p.say" :key="j" class="say" :class="side" :style="{ animationDelay: .35 + j * .7 + 's' }"><b>{{ who }}</b>{{ text }}</div>
        <div v-if="p.after" class="cap after">{{ p.after }}</div>
      </div>
      <div v-if="shown === total" class="panel fin" :data-n="total">
        <div class="photos"><figure v-for="[src, name] in c.final.photos" :key="name"><img :src="src" width="460" height="936" alt="" /><figcaption>{{ name }}</figcaption></figure></div>
        <div class="paper">
          <p v-for="(l, i) in c.final.text.split('\n')" :key="i"><PixText :t="l" /></p>
          <p class="ps">{{ c.final.ps }}</p>
        </div>
        <button class="btn gold" @click.stop="emit('done')">Открыть коробочку <PixIcon n="gift" /></button>
      </div>
    </div>
    <div v-if="shown < total" class="hint">тапни — дальше</div>
  </div>
</template>

<style scoped>
.sc { container-type: inline-size; --p: calc(100cqw / 162); background: #0c0b22; cursor: pointer; font-size: calc(var(--p) * 3.6); line-height: 1.75; }
.scroller { position: absolute; inset: 0; overflow-y: auto; padding: calc(var(--p) * 9) calc(var(--p) * 8) calc(var(--p) * 16); scrollbar-width: none; }
.scroller::-webkit-scrollbar { display: none; }
.title { text-align: center; color: #ffd86b; font-size: calc(var(--p) * 5); margin-bottom: calc(var(--p) * 7); text-shadow: 0 var(--p) 0 #6e1a26; }
.panel { margin-bottom: calc(var(--p) * 10); animation: rise .45s steps(6) both; }
.cap { display: inline-block; position: relative; z-index: 1; background: #ffd86b; color: #1a1020; padding: calc(var(--p) * 1.5) calc(var(--p) * 3); border: var(--p) solid #05060f; margin-bottom: calc(var(--p) * -1); font-size: calc(var(--p) * 3.3); }
.cap.after { display: table; margin: calc(var(--p) * 3) auto 0; }
.frame { position: relative; border: var(--p) solid #05060f; box-shadow: 0 0 0 var(--p) #f7efdc; }
.frame > img { display: block; width: 100%; height: auto; }
.dream { position: absolute; left: 3%; top: 4%; width: 27%; padding: 3% 2%; background: #fff; border: var(--p) solid #05060f; border-radius: 45%; animation: pop .45s cubic-bezier(.2, 1.6, .4, 1) .6s both; }
.dream img { display: block; width: 100%; height: auto; }
.dream::after { content: ''; position: absolute; right: -14%; bottom: -14%; width: 12%; aspect-ratio: 1; background: #fff; border: var(--p) solid #05060f; border-radius: 50%; }
.say { position: relative; z-index: 1; width: fit-content; max-width: 86%; background: #fff; color: #1a1020; border: var(--p) solid #05060f; padding: calc(var(--p) * 2) calc(var(--p) * 3); margin-top: calc(var(--p) * 3); animation: pop .4s cubic-bezier(.2, 1.6, .4, 1) both; }
.frame + .say { margin-top: calc(var(--p) * -4); }
.say b { display: block; color: #c2304a; font-weight: 400; font-size: calc(var(--p) * 3); }
.say.left { margin-left: calc(var(--p) * 4); } .say.right { margin-left: auto; margin-right: calc(var(--p) * 4); background: #ffe6f0; }
.photos { display: flex; justify-content: center; gap: calc(var(--p) * 5); }
figure { margin: 0; width: 42%; background: #fbf6ea; padding: calc(var(--p) * 2.5) calc(var(--p) * 2.5) 0; box-shadow: 0 calc(var(--p) * 2) 0 rgba(0, 0, 0, .45); rotate: -2deg; }
figure + figure { rotate: 2deg; }
figure img { display: block; width: 100%; height: auto; } figcaption { text-align: center; color: #3a2430; padding: calc(var(--p) * 1.5) 0; }
.paper { margin: calc(var(--p) * 8) 0; background: #f6ecd6; color: #3a2430; padding: calc(var(--p) * 5); box-shadow: 0 0 0 var(--p) #8a5a1c, 0 0 0 calc(var(--p) * 2) #f2c46b; }
.paper p { margin: 0 0 calc(var(--p) * 3); } .paper .ps { margin: 0; color: #a8243c; }
.fin { text-align: center; } .paper { text-align: left; }
.fin .btn { font-size: calc(var(--p) * 3.8); }
.hint { position: absolute; left: 0; right: 0; bottom: 0; padding: calc(var(--p) * 8) 0 calc(var(--p) * 4); text-align: center; color: #cfc2ff; font-size: calc(var(--p) * 3.4); background: linear-gradient(transparent, #0c0b22 60%); pointer-events: none; animation: tw 1.6s steps(2) infinite; }
@keyframes tw { 50% { color: #6a5f90; } }
@keyframes rise { from { transform: translateY(calc(var(--p) * 12)); opacity: 0; } }
@keyframes pop { from { opacity: 0; transform: scale(.6); } }
</style>
