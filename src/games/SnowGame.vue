<script setup>
// День 1 · «Первый снег». Рома ловит снежинки на ночной улице Стамбула. 5 уровней, ~10 минут.
// Пасхалка: котик на крыше прячет осколок ключа (1/7) — тапнуть по нему.
import { ref, reactive, computed, onMounted, onBeforeUnmount, watch } from 'vue';
import PixelStage from '../components/PixelStage.vue';
import StarsRow from '../components/StarsRow.vue';
import TeaCard from './shared/TeaCard.vue';
import StoryCard from '../components/StoryCard.vue';
import { createStreet, drawCat, lampLight, W, H, GROUND, LAMPS, CAT, HOUSES } from './snow/street.js';
import { drawHero } from '../pixel/walker.js';
import { px, glow, makeCanvas, makeSnow, drawSnow } from '../pixel/util.js';
import { store, gameSave } from '../store.js';
import { sfx } from '../audio/sfx.js';

const emit = defineEmits(['win', 'exit']);

const LEVELS = [
  { name: 'Первые снежинки', text: 'Лови снежинки! Води пальцем по экрану — Рома побежит следом.', goal: 25, time: 70, rate: 1.5, wind: 0 },
  { name: 'Ветер с Босфора', text: 'Ветер сносит снежинки вбок. Следи за стрелкой порывов.', goal: 30, time: 75, rate: 1.7, wind: 14 },
  { name: 'Сосульки', text: 'С крыш срываются сосульки — уворачивайся! Золотая снежинка = +3.', goal: 35, time: 80, rate: 1.8, wind: 6, ice: 0.55, gold: 0.08 },
  { name: 'Ночь', text: 'Свет погас… Снежинки видно только у фонарей. И кто-то сидит на крыше — присмотрись.', goal: 30, time: 85, rate: 1.7, wind: 5, ice: 0.35, gold: 0.1, dark: true },
  { name: 'Метель', text: 'Метель! В ней летят буквы — поймай их все, сложится послание.', letters: 'ЖДУТЕБЯ', time: 120, rate: 2.8, wind: 16, ice: 0.25 }
];

const GLYPH = {
  'Ж': ['1.1.1', '1.1.1', '.111.', '..1..', '.111.', '1.1.1', '1.1.1'],
  'Д': ['.111.', '.1.1.', '.1.1.', '.1.1.', '.1.1.', '11111', '1...1'],
  'У': ['1...1', '1...1', '1...1', '.1111', '....1', '....1', '.111.'],
  'Т': ['11111', '..1..', '..1..', '..1..', '..1..', '..1..', '..1..'],
  'Е': ['11111', '1....', '1....', '1111.', '1....', '1....', '11111'],
  'Б': ['11111', '1....', '1....', '1111.', '1...1', '1...1', '1111.'],
  'Я': ['.1111', '1...1', '1...1', '.1111', '..1.1', '.1..1', '1...1']
};

const street = createStreet();
const ambient = makeSnow(30, W, H, 3);
const [dark, dk] = makeCanvas(W, H);

const save = gameSave(1);
save.n = LEVELS.length;
const replay = store.done.has(1);           // уже проходила — показываем меню уровней
const ui = reactive({ phase: replay ? 'menu' : 'intro', level: replay ? 0 : Math.min(save.reached, 4), single: false, stars: 0, tea: false, helped: false, caught: 0, left: 0, hearts: 3, got: 0, combo: 0, toast: '', windDir: 0 });
const L = () => LEVELS[ui.level];
const story = ref(!replay && save.reached === 0);

let roma, items, piles, spawnT, letterT, flash, t0;
function resetLevel() {
  roma = { x: W / 2, tx: W / 2, dir: 'down', walk: 0, moving: false, hurt: 0 };
  items = []; piles = new Array(W).fill(0); spawnT = 0; letterT = 1.5; flash = 0;
  ui.caught = 0; ui.got = 0; ui.hearts = 3; ui.combo = 0; ui.left = L().time;
}
resetLevel();
// для автотеста в ?dev
if (store.dev) window.__snow = { ui, get items() { return items; }, get roma() { return roma; }, LEVELS };

function startLevel() { if (ui.phase === 'play') return; ui.tea = ui.helped = false; resetLevel(); ui.phase = 'play'; }
function clearLevel() {
  ui.phase = 'clear';
  // ★ = сердечки; на 3★ нужно ещё и успеть: осталось ≥ 30% времени
  ui.stars = ui.helped ? 1 : Math.max(1, ui.hearts - (ui.left < L().time * 0.3 ? 1 : 0)); save.fails = 0;
  save.stars[ui.level] = Math.max(save.stars[ui.level] || 0, ui.stars);
  save.reached = Math.max(save.reached, ui.level + 1);      // прогресс сохраняется после каждого уровня
}
function nextLevel() {
  if (ui.phase !== 'clear') return;
  if (ui.single) return toMenu();
  if (ui.level < LEVELS.length - 1) { ui.level++; resetLevel(); ui.phase = 'intro'; }
  else ui.phase = 'done';
}
function toMenu() { ui.single = false; ui.phase = 'menu'; }
function pick(i) { if (i > save.reached || i > 4) return; ui.level = i; ui.single = true; resetLevel(); ui.phase = 'intro'; }
function playAll() { ui.level = 0; ui.single = false; resetLevel(); ui.phase = 'intro'; }
watch(() => ui.phase, p => { if (p === 'clear') sfx('win', ui.stars); if (p === 'fail') { sfx('lose'); save.fails = (save.fails || 0) + 1; ui.tea = save.fails % 5 === 0; } });
function together() { ui.tea = false; ui.helped = true; clearLevel(); } // Нуркен помог (shared/TeaCard.vue)
let toastT = 0;
function say(m) { ui.toast = m; clearTimeout(toastT); toastT = setTimeout(() => (ui.toast = ''), 2600); }

function wind(t) { const w = L().wind || 0; return w * (0.6 * Math.sin(t * 0.35) + 0.4 * Math.sin(t * 0.9 + 1)); }

function spawn(t) {
  const lv = L(), r = Math.random();
  if (lv.ice && r < lv.ice * 0.25) {
    // под карнизом случайного дома (не у самого края экрана)
    const [hx, hw, top] = HOUSES[Math.floor(Math.random() * HOUSES.length)];
    const x = Math.max(6, Math.min(W - 6, hx + 3 + Math.random() * (hw - 6)));
    items.push({ type: 'ice', x, y: top + 9, vy: 0, warn: 1.0 });
    return;
  }
  const gold = lv.gold && Math.random() < lv.gold;
  items.push({ type: gold ? 'gold' : 'flake', x: Math.random() * W, y: -4, vy: 16 + Math.random() * 14 + ui.level * 2, ph: Math.random() * 6 });
}
function spawnLetter() {
  const word = L().letters, ch = word[ui.got];
  if (!ch || items.some(i => i.type === 'letter')) return;
  items.push({ type: 'letter', ch, x: 20 + Math.random() * (W - 40), y: -8, vy: 28, ph: Math.random() * 6 });
}

function update(t, dt) {
  const lv = L();
  ui.left = Math.max(0, ui.left - dt);
  // Рома бежит к пальцу
  const d = roma.tx - roma.x, sp = 70 * dt;
  roma.moving = Math.abs(d) > 1.5;
  if (roma.moving) { roma.x += Math.sign(d) * Math.min(sp, Math.abs(d)); roma.dir = d < 0 ? 'left' : 'right'; roma.walk += dt; }
  else roma.dir = 'down';
  roma.hurt = Math.max(0, roma.hurt - dt);
  // появление
  spawnT -= dt;
  if (spawnT <= 0) { spawn(t); spawnT = 1 / lv.rate * (0.6 + Math.random() * 0.8); }
  if (lv.letters) { letterT -= dt; if (letterT <= 0) { spawnLetter(); letterT = 2.5; } }
  const w = wind(t); ui.windDir = Math.abs(w) < 3 ? 0 : Math.sign(w);
  // движение и ловля
  for (const it of items) {
    if (it.type === 'ice') {
      if (it.warn > 0) { it.warn -= dt; continue; }
      it.vy += 260 * dt; it.y += it.vy * dt;
    } else {
      it.ph += dt * 2;
      it.y += it.vy * dt;
      it.x += ((it.type === 'letter' ? w * 0.4 : w) + Math.sin(it.ph) * 6) * dt;
      if (it.x < -4) it.x += W + 8; if (it.x > W + 4) it.x -= W + 8;
    }
    const hx = Math.abs(it.x - roma.x), top = GROUND - 40;
    if (!it.gone && hx < (it.type === 'letter' ? 11 : 9) && it.y > top && it.y < GROUND - 14) {
      it.gone = true;
      if (it.type === 'ice') {
        if (roma.hurt <= 0) { ui.hearts--; roma.hurt = 1.2; flash = 0.25; sfx('hit'); ui.combo = 0; if (ui.hearts <= 0) ui.phase = 'fail'; }
      } else if (it.type === 'letter') { ui.got++; ui.combo++; letterT = 0.8; sfx('gold'); if (ui.got >= lv.letters.length) clearLevel(); }
      else { it.type === 'gold' ? sfx('gold') : sfx('tick', ui.combo % 10); ui.caught += it.type === 'gold' ? 3 : 1; ui.combo++; if (ui.combo > 0 && ui.combo % 10 === 0) ui.caught += 2; }
    }
    if (!it.gone && it.y >= GROUND) {
      it.gone = true;
      if (it.type !== 'ice') { ui.combo = 0; const px0 = Math.round(it.x); for (let k = -2; k <= 2; k++) if (piles[px0 + k] !== undefined) piles[px0 + k] = Math.min(6, piles[px0 + k] + (k === 0 ? 0.6 : 0.25)); }
    }
  }
  items = items.filter(i => !i.gone && i.y < H + 10);
  if (!lv.letters && ui.caught >= lv.goal) clearLevel();
  if (ui.phase === 'play' && ui.left <= 0) ui.phase = 'fail';
}

function drawItem(ctx, it, t) {
  const x = Math.round(it.x), y = Math.round(it.y);
  if (it.type === 'flake') {
    // кристаллик 5×5 с подсветкой — отличается от фонового снега
    glow(ctx, x + 0.5, y + 0.5, 5, '#9fd8ff', 0.35);
    px(ctx, '#9fd8ff', x, y - 2, 1, 5); px(ctx, '#9fd8ff', x - 2, y, 5, 1);
    px(ctx, '#ffffff', x - 1, y - 1); px(ctx, '#ffffff', x + 1, y - 1); px(ctx, '#ffffff', x - 1, y + 1); px(ctx, '#ffffff', x + 1, y + 1);
    px(ctx, '#ffffff', x, y);
  } else if (it.type === 'gold') {
    glow(ctx, x + 0.5, y + 0.5, 6, '#ffd27a', 0.5);
    px(ctx, '#ffd25a', x, y - 2, 1, 5); px(ctx, '#ffd25a', x - 2, y, 5, 1);
    px(ctx, '#fff6c8', x - 1, y - 1); px(ctx, '#fff6c8', x + 1, y + 1); px(ctx, '#fff6c8', x, y);
  } else if (it.type === 'ice') {
    if (it.warn > 0) { // висит под карнизом и дрожит, на земле мигает метка
      if (Math.floor(t * 10) % 2) px(ctx, '#e0384f', x - 2, GROUND + 1, 5, 1);
      const sh = it.warn < 0.5 && Math.floor(t * 30) % 2 ? 1 : 0;
      px(ctx, '#5a8ab8', x - 2 + sh, y - 9, 5, 2); px(ctx, '#bfe8ff', x - 1 + sh, y - 9, 3, 6); px(ctx, '#e8f8ff', x + sh, y - 7, 1, 7);
      return;
    }
    px(ctx, '#5a8ab8', x - 2, y - 9, 5, 2); px(ctx, '#bfe8ff', x - 1, y - 9, 3, 6); px(ctx, '#e8f8ff', x, y - 7, 1, 7);
  } else if (it.type === 'letter') {
    glow(ctx, x + 0.5, y + 0.5, 12, '#ff8ab8', 0.45);
    for (let j = -6; j <= 6; j++) for (let i = -6; i <= 6; i++) if (i * i + j * j <= 36) px(ctx, i * i + j * j > 28 ? '#f2c46b' : '#6a1430', x + i, y + j);
    GLYPH[it.ch].forEach((r, j) => [...r].forEach((c, i) => { if (c === '1') px(ctx, '#fff0f4', x - 2 + i, y - 3 + j); }));
  }
}

function draw(ctx, t, dt) {
  const lv = L();
  if (ui.phase === 'play') update(t, dt);
  ctx.drawImage(street, 0, 0);
  if (!lv.dark) lampLight(ctx, t);
  drawCat(ctx, t, store.secrets.has('hat'));
  // сугробы от упавших снежинок
  for (let x = 0; x < W; x++) if (piles[x] >= 1) px(ctx, '#eef3ff', x, GROUND - Math.floor(piles[x]), 1, Math.floor(piles[x]));
  for (const it of items) drawItem(ctx, it, t);
  // Рома
  const blink = roma.hurt > 0 && Math.floor(t * 12) % 2;
  if (!blink) {
    ctx.save(); ctx.globalAlpha = 0.35; ctx.fillStyle = '#1a2040';
    ctx.beginPath(); ctx.ellipse(roma.x, GROUND + 1, 9, 2, 0, 0, 6.29); ctx.fill(); ctx.restore();
    drawHero(ctx, 'roma', roma.dir, roma.moving ? [0, 1, 2, 1][Math.floor(roma.walk * 8) % 4] : 1, roma.x, GROUND + 1, 1);
  }
  drawSnow(ctx, ambient, dt, W, H, lv.dark ? 0.2 : 0.4);
  // ночь: тьма с дырками света у фонарей и вокруг Ромы
  if (lv.dark) {
    dk.globalCompositeOperation = 'source-over'; dk.clearRect(0, 0, W, H);
    dk.fillStyle = 'rgba(4,4,16,0.93)'; dk.fillRect(0, 0, W, H);
    dk.globalCompositeOperation = 'destination-out';
    const hole = (x, y, r) => { const g = dk.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.6, 'rgba(0,0,0,.85)'); g.addColorStop(1, 'rgba(0,0,0,0)'); dk.fillStyle = g; dk.fillRect(x - r, y - r, r * 2, r * 2); };
    for (const l of LAMPS) hole(l.x, l.y + 14, 34 + Math.sin(t * 3 + l.x) * 2);
    hole(roma.x, GROUND - 22, 30);
    hole(112, 60, 18); // луна над башней
    ctx.drawImage(dark, 0, 0);
    lampLight(ctx, t);
    // глаза котика светятся в темноте
    if (Math.sin(t * 1.3) <= 0.95) { px(ctx, '#ffd25a', CAT.x - 2, CAT.y - 1); px(ctx, '#ffd25a', CAT.x + 2, CAT.y - 1); }
    if (!store.secrets.has('hat') && Math.sin(t * 4) > 0) glow(ctx, CAT.x - 5, CAT.y + 2, 4, '#ffd27a', 0.6);
  }
  if (flash > 0) { flash -= dt; ctx.fillStyle = `rgba(224,56,79,${flash})`; ctx.fillRect(0, 0, W, H); }
}

// управление: палец/мышь — Рома бежит к точке; стрелки — на клавиатуре
const root = ref(null);
function toScene(e) { const r = root.value.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H }; }
function down(e) {
  const p = toScene(e);
  if (Math.abs(p.x - CAT.x) < 9 && Math.abs(p.y - CAT.y) < 8 && !store.secrets.has('hat')) {
    store.secrets = new Set([...store.secrets, 'hat']); sfx('egg');
    return say('✦ Котик отдал тебе новогоднюю шапку! Загляни в гардероб 🎅');
  }
  if (ui.phase === 'play') roma.tx = Math.max(6, Math.min(W - 6, p.x));
}
function move(e) { if (ui.phase === 'play' && (e.buttons || e.pointerType === 'touch')) roma.tx = Math.max(6, Math.min(W - 6, toScene(e).x)); }
const keys = e => { if (ui.phase !== 'play') return; if (e.key === 'ArrowLeft') roma.tx = Math.max(6, roma.x - 24); if (e.key === 'ArrowRight') roma.tx = Math.min(W - 6, roma.x + 24); };
onMounted(() => addEventListener('keydown', keys));
onBeforeUnmount(() => removeEventListener('keydown', keys));

const totalStars = computed(() => save.stars.reduce((a, b) => a + (b || 0), 0));
const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
</script>

<template>
  <div class="stage game" ref="root" @pointerdown="down" @pointermove="move">
    <PixelStage :width="W" :height="H" :draw="draw" />

    <div class="hud" v-if="ui.phase === 'play'">
      <div class="row">
        <span class="lv">{{ ui.level + 1 }}/5</span>
        <span v-if="!L().letters" class="cnt"><PixIcon n="snow" /> {{ Math.min(ui.caught, L().goal) }}/{{ L().goal }}</span>
        <span v-else class="word"><i v-for="(c, i) in L().letters" :key="i" :class="{ on: i < ui.got }">{{ i < ui.got ? c : '·' }}</i></span>
        <span class="time" :class="{ low: ui.left < 10 }">{{ fmt(ui.left) }}</span>
      </div>
      <div class="row small">
        <span class="hearts"><PixText :t="'♥'.repeat(ui.hearts)" /><b><PixText :t="'♥'.repeat(3 - ui.hearts)" /></b></span>
        <span v-if="ui.combo >= 5" class="combo">комбо ×{{ ui.combo }}</span>
        <span v-if="ui.windDir" class="wind">ветер {{ ui.windDir > 0 ? '»»' : '««' }}</span>
      </div>
    </div>
    <button class="x" @click.stop="emit('exit')"><PixIcon n="close" /></button>

    <StoryCard v-if="story" :day="1" @done="story = false" />
    <Transition name="fade">
      <div v-if="ui.phase !== 'play' && !story" class="card" @pointerdown.stop>
        <template v-if="ui.phase === 'intro'">
          <div class="k">Уровень {{ ui.level + 1 }} <StarsRow v-if="save.stars[ui.level]" :n="save.stars[ui.level]" class="st" /></div>
          <div class="h">{{ L().name }}</div>
          <p v-if="!replay && !ui.single && ui.level > 0 && ui.level === save.reached" class="cont">Продолжаем с того места, где ты остановилась <PixIcon n="spark" /></p>
          <p><PixText :t="L().text" /></p>
          <p class="three"><StarsRow :n="3" :of="3" /> без потерь и с запасом времени</p>
          <button class="btn gold" @click="startLevel">Поехали <PixIcon n="spark" /></button>
          <button v-if="replay" class="btn link" @click="toMenu"><PixIcon n="left" /> к уровням</button>
        </template>
        <template v-else-if="ui.phase === 'clear'">
          <div class="h">Ура! <PixIcon n="snow" /></div>
          <div class="stars"><StarsRow :n="ui.stars" /></div>
          <p v-if="ui.helped">Вдвоём получилось! За тремя звёздами можно вернуться потом.</p>
          <p v-else-if="L().letters">«ЖДУ ТЕБЯ» — и я правда жду <PixIcon n="heart" /></p>
          <p v-else>Поймано {{ ui.caught }}. Отлично!</p>
          <button class="btn gold" @click="nextLevel">{{ ui.single ? 'К уровням' : ui.level < 4 ? 'Дальше' : replay ? 'Финиш' : 'Забрать подарок' }} <PixIcon n="right" /></button>
          <button v-if="ui.stars < 3" class="btn link" @click="ui.phase = 'intro'"><PixIcon n="retry" /> переиграть на 3 звезды</button>
        </template>
        <TeaCard v-else-if="ui.phase === 'fail' && ui.tea" @together="together" @again="startLevel" />
        <template v-else-if="ui.phase === 'fail'">
          <div class="h">Почти!</div>
          <p>{{ ui.hearts <= 0 ? 'Сосульки победили в этот раз.' : 'Время вышло.' }} Попробуем ещё?</p>
          <button class="btn gold" @click="startLevel">Ещё раз <PixIcon n="retry" /></button>
          <button v-if="save.fails >= 5" class="btn link" @click="together">пройти вместе с Нуркеном <PixIcon n="heart" /></button>
          <button v-if="replay" class="btn link" @click="toMenu"><PixIcon n="left" /> к уровням</button>
        </template>
        <template v-else-if="ui.phase === 'done'">
          <div class="h">Первый снег пойман!</div>
          <p v-if="!replay">Дверка 20 декабря пройдена. Тебя ждёт подарок.</p>
          <p v-else>Снова все пять! <StarsRow :n="1" :of="1" /> {{ totalStars }}/15</p>
          <button v-if="!replay" class="btn gold" @click="emit('win')">Открыть коробочку <PixIcon n="gift" /></button>
          <button v-else class="btn gold" @click="toMenu">К уровням <PixIcon n="right" /></button>
        </template>
        <template v-else-if="ui.phase === 'menu'">
          <div class="k">20 декабря · <StarsRow :n="1" :of="1" /> {{ totalStars }}/15</div>
          <div class="h">Первый снег</div>
          <div class="levels">
            <button v-for="(lv, i) in LEVELS" :key="i" class="lvl" @click="pick(i)">
              <span>{{ i + 1 }}. {{ lv.name }}</span><StarsRow :n="save.stars[i] || 0" />
            </button>
          </div>
          <button class="btn gold" @click="playAll">Пройти всё заново <PixIcon n="spark" /></button>
          <button class="btn link" @click="emit('win')">перечитать записку <PixIcon n="gift" /></button>
        </template>
      </div>
    </Transition>
    <Transition name="fade"><div v-if="ui.toast" class="toast"><PixText :t="ui.toast" /></div></Transition>
  </div>
</template>

<style scoped>
.card p.three { color: #f2c46b; font-size: calc(var(--p) * 3); line-height: 1.6; margin-top: calc(var(--p) * -3); display: flex; gap: .5em; align-items: center; justify-content: center; flex-wrap: wrap; }
.game { container-type: inline-size; --p: calc(100cqw / 162); touch-action: none; }
.hud { position: absolute; top: calc(var(--p) * 3); left: calc(var(--p) * 4); right: calc(var(--p) * 14); pointer-events: none; font-size: calc(var(--p) * 4); text-shadow: 0 var(--p) 0 #05030c; }
.row { display: flex; align-items: center; gap: calc(var(--p) * 4); }
.row.small { margin-top: calc(var(--p) * 3); font-size: calc(var(--p) * 3.2); }
.lv { color: #a9b0d6; }
.cnt { color: #fff; }
.time { margin-left: auto; color: #f2c46b; }
.time.low { color: #ff6a7a; }
.hearts { color: #ff6a7a; } .hearts b { color: #3a2a4a; font-weight: normal; }
.combo { color: #ffd25a; }
.wind { color: #9fd8ff; }
.word i { font-style: normal; color: #5a4a7a; margin-right: calc(var(--p) * .8); }
.word i.on { color: #ffb0c8; }
.x { position: absolute; top: calc(var(--p) * 1.5); right: calc(var(--p) * 2); font: inherit; font-size: calc(var(--p) * 4); color: #a9b0d6; background: none; border: none; padding: calc(var(--p) * 2); }
.card {
  position: absolute; left: 8%; right: 8%; top: 30%; padding: calc(var(--p) * 7) calc(var(--p) * 6); text-align: center;
  background: rgba(10, 8, 30, .94); border: var(--p) solid #f2c46b; box-shadow: 0 0 0 var(--p) #05030c, 0 0 calc(var(--p) * 10) rgba(242, 196, 107, .25);
}
.k { font-size: calc(var(--p) * 3.2); color: #a9b0d6; margin-bottom: calc(var(--p) * 3); }
.h { font-size: calc(var(--p) * 6); color: #fff0b0; margin-bottom: calc(var(--p) * 4); text-shadow: 0 var(--p) 0 #8a5a1c; }
.card p { font-size: calc(var(--p) * 3.6); line-height: 1.7; color: #dcd6ff; margin: 0 0 calc(var(--p) * 6); }
.card .btn { font-size: calc(var(--p) * 4); }
.card .btn.link { display: block; margin-left: auto; margin-right: auto; background: none; border: none; box-shadow: none; color: #cfc2ff; font-size: calc(var(--p) * 3.2); margin-top: calc(var(--p) * 1); padding: calc(var(--p) * 1.5); }
.card .st, .card .stars { color: #f2c46b; }
.card .stars { font-size: calc(var(--p) * 9); letter-spacing: calc(var(--p) * 1); margin: calc(var(--p) * 1) 0 calc(var(--p) * 2); }
.card .cont { color: #f2c46b; }
.levels { display: flex; flex-direction: column; gap: calc(var(--p) * 1.5); margin: calc(var(--p) * 3) 0; }
.lvl { font: inherit; font-size: calc(var(--p) * 3.4); display: flex; justify-content: space-between; gap: calc(var(--p) * 2); align-items: center;
  padding: calc(var(--p) * 2) calc(var(--p) * 2.5); background: #1e1440; color: #efe6ff; border: calc(var(--p) * 0.6) solid #4a3a80; cursor: pointer; text-align: left; }
.lvl .stars-row { font-size: calc(var(--p) * 4.4); flex: none; }
.toast { position: absolute; bottom: calc(var(--p) * 30); left: 6%; right: 6%; text-align: center; font-size: calc(var(--p) * 3.4); line-height: 1.6;
  background: rgba(8, 6, 22, .92); padding: calc(var(--p) * 3); border: var(--p) solid #f2c46b; color: #fff0b0; }
</style>
