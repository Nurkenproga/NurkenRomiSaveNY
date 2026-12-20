<script setup>
// «История дня» — карточка сюжета перед первым уровнем (src/data/story.js).
import { STORY } from '../data/story.js';
import { DAYS } from '../data/days.js';
const props = defineProps({ day: Number });
const emit = defineEmits(['done']);
const s = STORY[props.day];
const d = DAYS.find(x => x.n === props.day);
const date = d ? new Date(d.date + 'T12:00:00').toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' }) : '';
</script>

<template>
  <div v-if="s" class="story" @pointerdown.stop>
    <div class="k">{{ date }} · история дня</div>
    <div class="bubble">
      <p v-for="(l, i) in s.text.split('\n')" :key="i"><PixText :t="l" /></p>
    </div>
    <button class="btn gold" @click="emit('done')">{{ s.button || 'Вперёд!' }} <PixIcon n="spark" /></button>
  </div>
</template>

<style scoped>
.story {
  position: absolute; left: 6%; right: 6%; top: 26%; z-index: 4; padding: 1.1em 1em 1.2em; text-align: center;
  font-size: clamp(8px, 2.4vmin, 12px); color: #efe6ff; background: #140e2e; border: 3px solid #ff8ab8;
  box-shadow: 0 0 0 3px #05060f, 0 0 30px rgba(255, 138, 184, .3);
}
.k { color: #ff8ab8; font-size: .85em; margin-bottom: .8em; }
.bubble { background: #fff6e8; color: #2a1a3a; padding: .9em 1em; text-align: left; line-height: 1.7; border: 2px solid #c8a060; position: relative; margin-bottom: 1em; }
.bubble p { margin: 0 0 .5em; } .bubble p:last-child { margin: 0; }
</style>
