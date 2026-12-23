<script setup>
// Карточки уровней поверх игры: интро, победа, неудача, финал, меню переигровки. Логика — useLevels.js.
import { ref } from 'vue';
import StarsRow from '../../components/StarsRow.vue';
import TeaCard from './TeaCard.vue';
import StoryCard from '../../components/StoryCard.vue';
import { COMICS } from '../../data/comics.js';
const props = defineProps({
  g: Object,             // из useLevels
  title: String,         // «Гирлянда»
  date: String,          // «21 декабря»
  clearText: String,     // текст на «Ура!» (необязательно)
  failText: String,
  doneText: String,
  three: String,         // за что дают 3 звезды (показывается в карточке уровня)
  low: Boolean,          // карточки «Ура!» и финала — внизу, чтобы был виден результат
  endlessText: String    // есть — значит у игры есть бесконечный режим (правила для его карточки)
});
// история дня — только при самом первом запуске игры
const story = ref(!props.g.replay && props.g.save.reached === 0 && props.g.ui.level === 0);
const emit = defineEmits(['win']);
</script>

<template>
  <StoryCard v-if="story" :day="g.day" @done="story = false" />
  <Transition name="fade">
    <div v-if="g.ui.phase !== 'play' && !story" class="card" :class="{ low: low && ['clear', 'done'].includes(g.ui.phase) }" @pointerdown.stop>
      <template v-if="g.ui.phase === 'intro'">
        <div class="k">{{ g.ui.level > g.last ? `Бонус ${g.ui.level - g.last}/${g.bonus}` : `Уровень ${g.ui.level + 1}/${g.last + 1}` }} <StarsRow v-if="g.save.stars[g.ui.level]" :n="g.save.stars[g.ui.level]" /></div>
        <div class="h">{{ g.L().name }}</div>
        <p v-if="!g.replay && !g.ui.single && g.ui.level > 0 && g.ui.level === g.save.reached" class="cont">Продолжаем с того места, где ты остановилась <PixIcon n="spark" /></p>
        <p><PixText :t="g.L().text" /></p>
        <p v-if="three" class="three"><StarsRow :n="3" :of="3" /> {{ three }}</p>
        <button class="btn gold" @click="g.start()">Поехали <PixIcon n="spark" /></button>
        <button v-if="g.replay" class="btn link" @click="g.toMenu()"><PixIcon n="left" /> к уровням</button>
      </template>
      <template v-else-if="g.ui.phase === 'clear'">
        <div class="h">Ура! <PixIcon n="spark" /></div>
        <div class="stars"><StarsRow :n="g.ui.stars" /></div>
        <p v-if="g.ui.helped">Вдвоём получилось! За тремя звёздами можно вернуться потом.</p>
        <p v-else><PixText :t="clearText || 'Отлично!'" /></p>
        <button class="btn gold" @click="g.next()">{{ g.more() ? 'Дальше' : g.ui.single ? 'К уровням' : g.ui.level < g.last ? 'Дальше' : g.replay ? 'Финиш' : 'Забрать подарок' }} <PixIcon n="right" /></button>
        <button v-if="g.ui.stars < 3" class="btn link" @click="g.ui.phase = 'intro'"><PixIcon n="retry" /> переиграть на 3 звезды</button>
        <button v-if="g.more()" class="btn link" @click="g.toMenu()"><PixIcon n="left" /> к уровням</button>
      </template>
      <TeaCard v-else-if="g.ui.phase === 'fail' && g.ui.tea" @together="g.together()" @again="g.start()" />
      <template v-else-if="g.ui.phase === 'fail'">
        <div class="h">Почти!</div>
        <p><PixText :t="failText || 'Попробуем ещё?'" /></p>
        <button class="btn gold" @click="g.start()">Ещё раз <PixIcon n="retry" /></button>
        <button v-if="g.canHelp()" class="btn link" @click="g.together()">пройти вместе с Нуркеном <PixIcon n="heart" /></button>
        <button v-if="g.replay" class="btn link" @click="g.toMenu()"><PixIcon n="left" /> к уровням</button>
      </template>
      <template v-else-if="g.ui.phase === 'done'">
        <div class="h">{{ title }} <PixIcon n="spark" /></div>
        <p v-if="!g.replay"><PixText :t="doneText || 'Дверка пройдена. Тебя ждёт подарок.'" /></p>
        <p v-else>Снова все уровни! <StarsRow :n="1" :of="1" /> {{ g.totalStars.value }}/{{ g.levels.length * 3 }}</p>
        <button v-if="!g.replay" class="btn gold" @click="emit('win')">{{ COMICS[g.day] ? 'Что было дальше' : 'Открыть коробочку' }} <PixIcon :n="COMICS[g.day] ? 'right' : 'gift'" /></button>
        <button v-if="g.bonus && !g.replay" class="btn link" @click="g.toMenu()">открылись бонусные уровни: {{ g.bonus }} <PixIcon n="right" /></button>
        <button v-if="endlessText && !g.replay" class="btn link" @click="g.endlessIntro()">открылся бесконечный режим <PixIcon n="right" /></button>
        <button v-else class="btn gold" @click="g.toMenu()">К уровням <PixIcon n="right" /></button>
      </template>
      <template v-else-if="g.ui.phase === 'menu'">
        <div class="k">{{ date }} · <StarsRow :n="1" :of="1" /> {{ g.totalStars.value }}/{{ g.levels.length * 3 }}</div>
        <div class="h">{{ title }}</div>
        <div class="levels">
          <button v-for="(lv, i) in g.levels" :key="i" class="lvl" :class="{ bonus: lv.bonus, shut: lv.bonus && !g.endlessOpen() }" @click="g.pick(i)">
            <span><PixIcon v-if="lv.bonus" n="gift" /><template v-else>{{ i + 1 }}.</template> {{ lv.name }}</span><StarsRow :n="g.save.stars[i] || 0" />
          </button>
        </div>
        <button v-if="endlessText && g.endlessOpen()" class="btn endl" @click="g.endlessIntro()">Бесконечный режим<small v-if="g.save.best">рекорд {{ g.save.best }}</small></button>
        <button class="btn gold" @click="g.playAll()">Пройти всё заново <PixIcon n="spark" /></button>
        <button class="btn link" @click="emit('win')">{{ COMICS[g.day] ? 'комикс и записка' : g.replay ? 'перечитать записку' : 'открыть коробочку' }} <PixIcon n="gift" /></button>
      </template>
      <template v-else-if="g.ui.phase === 'endless'">
        <div class="k">рекорд: {{ g.save.best || 0 }}</div>
        <div class="h">Бесконечный режим</div>
        <p><PixText :t="endlessText" /></p>
        <button class="btn gold" @click="g.startEndless()">Поехали <PixIcon n="spark" /></button>
        <button class="btn link" @click="g.toMenu()"><PixIcon n="left" /> к уровням</button>
      </template>
      <template v-else-if="g.ui.phase === 'over'">
        <div class="h">{{ g.ui.newBest ? 'Новый рекорд!' : 'Игра окончена' }} <PixIcon v-if="g.ui.newBest" n="spark" /></div>
        <div class="score">{{ g.ui.score }}</div>
        <p><PixText :t="g.ui.newBest ? 'Лучший результат — сохранён ♥' : `рекорд: ${g.save.best || 0}`" /></p>
        <button v-if="!g.replay && g.save.reached >= g.levels.length" class="btn gold" @click="emit('win')">Открыть коробочку <PixIcon n="gift" /></button>
        <button class="btn gold" @click="g.startEndless()">Ещё раз <PixIcon n="retry" /></button>
        <button class="btn link" @click="g.toMenu()"><PixIcon n="left" /> к уровням</button>
      </template>
    </div>
  </Transition>
</template>

<style scoped>
.card p.three { color: #f2c46b; font-size: calc(var(--p) * 3); line-height: 1.6; margin-top: calc(var(--p) * -3); display: flex; gap: .5em; align-items: center; justify-content: center; flex-wrap: wrap; }
.card {
  position: absolute; left: 8%; right: 8%; top: 28%; padding: calc(var(--p) * 7) calc(var(--p) * 6); text-align: center; z-index: 3;
  background: rgba(10, 8, 30, .94); border: var(--p) solid #f2c46b; box-shadow: 0 0 0 var(--p) #05030c, 0 0 calc(var(--p) * 10) rgba(242, 196, 107, .25);
}
.card.fade-leave-active { pointer-events: none; }
.card.low { top: auto; bottom: 3%; padding: calc(var(--p) * 5) calc(var(--p) * 6) calc(var(--p) * 4); } .card.low .stars { font-size: calc(var(--p) * 7); margin: 0; } .card.low .h { margin-bottom: calc(var(--p) * 2.5); } .card.low p { margin-bottom: calc(var(--p) * 3.5); }
.k { font-size: calc(var(--p) * 3.2); color: #a9b0d6; margin-bottom: calc(var(--p) * 3); }
.k .stars-row { font-size: calc(var(--p) * 4); }
.h { font-size: calc(var(--p) * 6); color: #fff0b0; margin-bottom: calc(var(--p) * 4); text-shadow: 0 var(--p) 0 #8a5a1c; }
p { font-size: calc(var(--p) * 3.6); line-height: 1.7; color: #dcd6ff; margin: 0 0 calc(var(--p) * 6); }
.btn { font-size: calc(var(--p) * 4); }
.btn.link { display: block; margin: calc(var(--p) * 1) auto 0; background: none; border: none; box-shadow: none; color: #cfc2ff; font-size: calc(var(--p) * 3.2); padding: calc(var(--p) * 1.5); }
.score { font-size: calc(var(--p) * 10); color: #ffd24a; margin: calc(var(--p) * 2) 0 calc(var(--p) * 4); text-shadow: 0 var(--p) 0 #8a5a1c; }
.btn.endl { display: flex; flex-direction: column; align-items: center; gap: calc(var(--p) * 1.5); margin: 0 auto calc(var(--p) * 3); background: #2a1a5a; color: #ffd0da; border-color: #ff8ab8; }
.btn.endl small { font-size: .75em; color: #f2c46b; }
.stars { font-size: calc(var(--p) * 9); margin: calc(var(--p) * 1) 0 calc(var(--p) * 2); }
.cont { color: #f2c46b; }
.levels { display: flex; flex-direction: column; gap: calc(var(--p) * 1.5); margin: calc(var(--p) * 3) 0; }
.lvl { font: inherit; font-size: calc(var(--p) * 3.4); display: flex; justify-content: space-between; gap: calc(var(--p) * 2); align-items: center;
  padding: calc(var(--p) * 2) calc(var(--p) * 2.5); background: #1e1440; color: #efe6ff; border: calc(var(--p) * 0.6) solid #4a3a80; cursor: pointer; text-align: left; }
.levels { max-height: calc(var(--p) * 130); overflow-y: auto; touch-action: pan-y; } .lvl.bonus { border-color: #a8803a; color: #ffd98a; } .lvl.shut { opacity: .45; }
.lvl .stars-row { font-size: calc(var(--p) * 4.4); flex: none; }
</style>
