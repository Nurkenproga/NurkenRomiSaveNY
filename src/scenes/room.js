// Уютная комната в Алматы: большое окно с ночным городом, ёлка, лампа, кот.
import { makeCanvas, px, ditherV, bayer, glow, makeSnow, drawSnow, mulberry } from '../pixel/util.js';
import { createAlmatySky, phaseAt } from './almaty.js';
import { createTree } from './tree.js';
import { createWalker, drawHero } from '../pixel/walker.js';
import { drawSit, drawPlaid, drawMug, drawFront, drawHug } from '../pixel/cozy.js';
import { DIG } from '../games/shared/kit.js';
import { DAYS, roomUpgrades } from '../data/days.js';

export const ROOM_W = 162, ROOM_H = 288;
const WIN = { x: 14, y: 14, w: 134, h: 132 };
const FLOOR = 200;

// подарки: [x, низ, ширина, высота, глубина крышки, цвет, узор, ярус] — в порядке появления по дням
// ярус 1 — стоит на другом подарке (рисуется после наземных)
const GIFT_POS = [
  [116, 256, 18, 14, 4, 0, 'stripe', 0], [74, 256, 16, 12, 4, 1, 'dots', 0], [134, 262, 20, 13, 4, 2, 'plain', 0],
  [92, 264, 20, 10, 4, 3, 'stars', 0], [146, 252, 14, 16, 4, 4, 'stripe', 0], [56, 262, 14, 10, 3, 5, 'plain', 0],
  [118, 270, 16, 9, 3, 6, 'dots', 0], [77, 243, 11, 8, 3, 7, 'plain', 1], [120, 241, 12, 9, 3, 5, 'dots', 1],
  [97, 253, 12, 8, 3, 0, 'stripe', 1], [149, 274, 12, 10, 3, 2, 'stars', 0], [112, 276, 10, 7, 3, 1, 'plain', 0],
  [132, 277, 14, 8, 3, 4, 'dots', 0], [139, 248, 12, 9, 3, 7, 'stripe', 1], [58, 251, 10, 7, 2, 3, 'dots', 1],
  [122, 231, 8, 6, 2, 6, 'plain', 1]
];
// [бумага, тень бумаги, лента, узор]
const GIFT_COL = [
  ['#d8344a', '#8a1a30', '#ffd25a', '#ff7a8a'], ['#3f78d0', '#1f3f80', '#ffffff', '#8ab8ff'],
  ['#2f9a5a', '#145a34', '#e0384f', '#7fdc9a'], ['#8a4fd0', '#4a2480', '#ffd25a', '#c9a0ff'],
  ['#f2c14e', '#a8761e', '#d8344a', '#fff0b0'], ['#ff8ab8', '#b04a78', '#ffffff', '#ffd0e4'],
  ['#efe6d2', '#a8987a', '#d8344a', '#ffffff'], ['#1f5a5a', '#0c3030', '#f2c46b', '#5cc8c8']
];

function drawGift(ctx, x, y, w, h, d, ci, pat, t) {
  const [c1, c2, rb, pc] = GIFT_COL[ci % GIFT_COL.length];
  const top = y - h;                     // верх передней грани
  const O = '#140e1c';
  // контур
  px(ctx, O, x - 1, top - d - 1, w + 2 + d, h + d + 2);
  // крышка (вид сверху, сдвинута вправо — перспектива)
  for (let k = 0; k < d; k++) px(ctx, k === 0 ? '#ffffff22' : c1, x + d - k, top - d + k, w, 1);
  px(ctx, c1, x + 1, top - d + 1, w - 1, d - 1);
  ctx.globalAlpha = 0.35; px(ctx, '#ffffff', x + d, top - d, w, 1); ctx.globalAlpha = 1;
  // боковая грань справа
  for (let k = 0; k < d; k++) px(ctx, c2, x + w + k, top - k, 1, h);
  // передняя грань: свет слева, тень справа
  px(ctx, c1, x, top, w, h);
  px(ctx, c2, x + w - 2, top, 2, h);
  ctx.globalAlpha = 0.25; px(ctx, '#ffffff', x, top, 1, h); ctx.globalAlpha = 1;
  // узор
  for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 2; i++) {
    const on = pat === 'stripe' ? ((i + j) % 5 === 0) : pat === 'dots' ? (i % 4 === 1 && j % 4 === 1) || (i % 4 === 3 && j % 4 === 3)
      : pat === 'stars' ? ((i % 6 === 2 && j % 6 === 2) || (i % 6 === 2 && j % 6 === 1) || (i % 6 === 1 && j % 6 === 2) || (i % 6 === 3 && j % 6 === 2) || (i % 6 === 2 && j % 6 === 3)) : false;
    if (on) px(ctx, pc, x + i, top + j);
  }
  // лента: крест на передней грани и по крышке
  const mx = x + Math.floor(w / 2);
  px(ctx, rb, mx - 1, top, 2, h); px(ctx, rb, x, top + Math.floor(h / 2) - 1, w, 2);
  for (let k = 0; k < d; k++) px(ctx, rb, mx - 1 + d - k, top - d + k, 2, 1);
  px(ctx, rb, x + w, top + Math.floor(h / 2) - 1, d, 2);
  // бант: две петли, узелок, хвостики
  const bx = mx + Math.floor(d / 2), by = top - d;
  px(ctx, O, bx - 5, by - 4, 11, 5);
  px(ctx, rb, bx - 4, by - 3, 3, 3); px(ctx, rb, bx + 2, by - 3, 3, 3);
  px(ctx, '#ffffff', bx - 4, by - 3, 1, 1); px(ctx, '#ffffff', bx + 2, by - 3, 1, 1);
  px(ctx, O, bx - 3, by - 2, 1, 1); px(ctx, O, bx + 3, by - 2, 1, 1);
  px(ctx, rb, bx - 1, by - 2, 3, 2); px(ctx, c2 === rb ? '#000' : O, bx, by - 1, 1, 1);
  px(ctx, rb, bx - 2, by, 1, 2); px(ctx, rb, bx + 2, by, 1, 2);
}

const CAT = ['..k.....k.', '.kkk...kkk', '.kwkkkkkwk', 'kkkkkkkkkk', 'kkkkkkkkkk', '.kkkkkkkkk.'];

export function createRoom() {
  const view = createAlmatySky({ w: WIN.w, h: WIN.h, base: 96, seed: 21 });
  const tree = createTree({ cx: 100, top: 10 });
  const snow = makeSnow(55, WIN.w, WIN.h, 3);
  const R = mulberry(9);
  // чиби-герои бродят по комнате (×2), иногда смотрят на ёлку
  const FEET = 258;
  const walkN = createWalker('nurken', { x: 30, y: FEET, minX: 18, maxX: 66, scale: 2, seed: 3, lookAt: true });
  const walkR = createWalker('roma', { x: 64, y: FEET + 1, minX: 18, maxX: 100, scale: 2, seed: 8, lookAt: true });

  // --- статичный фон комнаты ---
  const [bg, b] = makeCanvas(ROOM_W, ROOM_H);
  ditherV(b, 0, 0, ROOM_W, FLOOR, ['#1b1536', '#211940', '#271c45']);
  for (let x = 3; x < ROOM_W; x += 7) for (let y = 0; y < FLOOR; y++) if (bayer(x, y) < 0.5) px(b, '#2b2050', x, y); // обои
  // пол — доски
  ditherV(b, 0, FLOOR, ROOM_W, ROOM_H - FLOOR, ['#3a2630', '#2c1d27', '#1d141c']);
  for (let y = FLOOR + 6; y < ROOM_H; y += 7) {
    px(b, '#1a1119', 0, y, ROOM_W, 1);
    let x = Math.floor(R() * 30);
    while (x < ROOM_W) { px(b, '#1a1119', x, y - 6, 1, 6); x += 30 + Math.floor(R() * 25); }
  }
  px(b, '#120d1e', 0, FLOOR - 4, ROOM_W, 4); px(b, '#3a2c55', 0, FLOOR - 4, ROOM_W, 1);
  // коврик
  for (let y = -15; y <= 15; y++) for (let x = -66; x <= 66; x++) {
    const d = (x / 66) ** 2 + (y / 15) ** 2;
    if (d > 1) continue;
    let col = '#5b2638';
    if (d > 0.8) col = '#7a3448';
    else if (d > 0.68) col = (x + y) % 4 === 0 ? '#d8b46a' : '#5b2638';
    else if (d < 0.25 && (x * 3 + y * 5) % 7 === 0) col = '#7a3448';
    px(b, col, 80 + x, 250 + y);
  }
  // подоконник и стена под окном
  px(b, '#0e0b1a', WIN.x - 4, WIN.y + WIN.h, WIN.w + 8, 2);
  px(b, '#6a5a88', WIN.x - 6, WIN.y + WIN.h + 2, WIN.w + 12, 2);
  px(b, '#3c3058', WIN.x - 6, WIN.y + WIN.h + 4, WIN.w + 12, 3);
  // торшер слева
  px(b, '#3a2e3a', 9, 150, 2, FLOOR + 30 - 150);
  px(b, '#2a2030', 5, FLOOR + 28, 10, 3);
  for (let y = 0; y < 12; y++) { const wd = 5 + Math.floor(y / 2); px(b, y < 2 ? '#fff0c8' : '#f0cf8a', 10 - wd, 138 + y, wd * 2, 1); }

  // занавески (поверх окна)
  const [cur, cc] = makeCanvas(ROOM_W, ROOM_H);
  px(cc, '#8a7148', 2, 6, ROOM_W - 4, 2);
  for (const side of [0, 1]) {
    const x0 = side ? ROOM_W - 20 : 2;
    for (let y = 8; y < 168; y++) {
      const sway = Math.round(Math.sin(y * 0.05) * 1.5) * (side ? -1 : 1);
      const wd = 14 + (y > 120 ? Math.floor((y - 120) / 10) : 0);
      for (let x = 0; x < wd; x++) {
        const fold = (x + sway) % 5;
        const col = fold === 0 ? '#2a1d46' : fold === 1 ? '#4d3576' : '#3b2960';
        px(cc, col, side ? x0 + 18 - x : x0 + x, y);
      }
    }
  }

  // шторка: полотно на половину окна, при закрывании складки расправляются (drawImage с разной шириной)
  const PW = 80, PH = 146, [panel, pc] = makeCanvas(PW, PH);
  for (let x = 0; x < PW; x++) for (let y = 0; y < PH; y++) {
    const f = (x + Math.round(Math.sin(y * .04 + x * .1) * 1.2) + 40) % 10, hem = y > PH - 5;
    px(pc, y === PH - 4 || y === PH - 1 ? '#c9a05a' : hem ? '#5a2a5c' : f < 1 ? '#21163a' : f < 3 ? '#33245a' : f < 6 ? '#4a3372' : f < 8 ? '#5a4188' : '#3d2b64', x, y);
    if (!hem && y % 14 === 6 && f === 5) { px(pc, '#d8b46a', x, y); }
  }
  let curt = 0, curtTo = 0, dim = 0; // 0 — открыта, 1 — закрыта; dim — сонный полумрак
  const fireworks = [];
  // --- пасхалки: лампа, падающая звезда, кот, щекотка (src/data/eggs.js) ---
  let lampOff = false, dark = 1, comet = 0, last = { withRoma: false };
  const hearts = [], hop = { nurken: 0, roma: 0 };
  const love = (x, y, n = 3) => { for (let i = 0; i < n; i++) hearts.push({ x: x + (i - (n - 1) / 2) * 7, y: y - (i % 2) * 4, t: 1.2 }); };
  const HSTARS = [[46, 60], [38, 52], [33, 44], [35, 37], [41, 36], [46, 41], [51, 36], [57, 37], [59, 44], [54, 52]];
  // 'hug' — обнимаются, 'dance' — танцуют (нужна Рома); остальные режимы Нуркена: 'sleep' — спит у ёлки, 'sit' — подошёл и сел рядом, 'wish' — загадывает желание в 11:11
  let mode = '', posed = false, modeT = 0, heartT = 0;
  function setMode(m) {
    if (m === mode) return;
    if (mode === 'dance') { walkN.st.x = 34; walkR.st.x = 68; }
    mode = m; posed = false; modeT = 0;
    if (m === 'sleep') { walkN.st.x = last.withRoma ? 32 : 44; }
    if (!m) { walkN.st.wait = 1.5; walkN.st.walking = false; }
  }
  // тап по сцене: что задели — 'lamp-off' | 'lamp-on' | 'moon' | 'cat' | 'nurken' | 'roma' | null
  function tap(x, y) {
    if (x > 20 && x < 49 && y > 151 && y < 168) return 'clock';
    if ((x < 31 && y > 76 && y < 116) || (x > 143 && y > 104 && y < 150) || (curtTo && y > 40 && y < 150 && Math.abs(x - 100) > (y - 10) * .3)) return 'curtain';
    if (x < 24 && y > 128 && y < 170) { lampOff = !lampOff; return !lampOff ? 'lamp-on' : curtTo ? 'lamp-shut' : dark < .6 ? 'lamp-day' : 'lamp-off'; }
    if (dark > .6 && !curtTo && Math.hypot(x - 119, y - 33) < 13) { if (!comet) comet = 0.001; return 'moon'; }
    if (x > 59 && x < 79 && y > 241 && y < 256) { love(69, 242, 2); return 'cat'; }
    for (const [w, who] of [[walkR, 'roma'], [walkN, 'nurken']]) {
      if (who === 'roma' && !last.withRoma) continue;
      const s = w.st;
      if (Math.abs(x - s.x) < 16 && y < s.y && y > s.y - 82) {
        if (mode === 'hug' || mode === 'dance') { love(50, 170, 3); return mode; }
        if (who === 'nurken' && mode && mode !== 'wish') { if (mode === 'sit') love(s.x, s.y - 74, 1); return mode; }
        hop[who] = 0.3; s.walking = false; s.wait = 2.5; s.dir = 'down';
        love(s.x, s.y - 86, who === 'roma' ? 3 : 1); return who;
      }
    }
    return null;
  }

  return {
    tap, setMode, love,
    curtain(shut, now) { curtTo = shut ? 1 : 0; if (now) { curt = curtTo; dim = shut && mode === 'sleep' ? 1 : 0; } },
    get posed() { return posed; },
    get nurX() { return walkN.st.x; },
    hold(sec) { const s = walkN.st; s.walking = false; s.wait = sec; s.dir = 'down'; }, // постоять лицом к нам, пока говорит
    draw(ctx, { done, final, outfit, blink, bob, romaHere, clock }, t, dt) {
      { const [a, b, k] = phaseAt(clock.sky); dark = Math.min(1, (a === 'night' ? 1 - k : 0) + (b === 'night' ? k : 0)); }
      const step = dt * 1.5; curt += Math.max(-step, Math.min(step, curtTo - curt)); dim += Math.max(-dt, Math.min(dt, (mode === 'sleep' ? 1 : 0) - dim));
      const open = 1 - curt * curt * (3 - 2 * curt), sun = (1 - dark) * open; // сколько дневного света в комнате
      const frozen = clock.h === 11 && clock.m === 11, wt = frozen ? 0 : t, wdt = frozen ? 0 : dt; // 11:11 — за окном всё замирает
      const up = roomUpgrades(done, final);
      const withRoma = up.roma || romaHere; last.withRoma = withRoma;
      ctx.drawImage(bg, 0, 0);
      if (sun > 0) { ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = sun; const dl = ctx.createLinearGradient(0, 0, 0, ROOM_H); dl.addColorStop(0, '#4a4668'); dl.addColorStop(.7, '#544a62'); dl.addColorStop(1, '#2c2838'); ctx.fillStyle = dl; ctx.fillRect(0, 0, ROOM_W, ROOM_H); ctx.restore(); }

      // --- окно: Алматы + снег + салют ---
      ctx.save();
      ctx.beginPath(); ctx.rect(WIN.x, WIN.y, WIN.w, WIN.h); ctx.clip();
      view.draw(ctx, clock.sky, wt, WIN.x, WIN.y);
      if (up.fireworks && dark > .8) {
        if (Math.random() < dt * 1.2) fireworks.push({ x: WIN.x + 15 + Math.random() * (WIN.w - 30), y: WIN.y + 15 + Math.random() * 40, life: 0, col: ['#ff5a7a', '#ffd25a', '#7ad8ff', '#b88aff'][Math.floor(Math.random() * 4)] });
        for (const f of fireworks) {
          f.life += dt; const r = f.life * 22;
          ctx.globalAlpha = Math.max(0, 1 - f.life / 1.3);
          for (let k = 0; k < 12; k++) { const a = k / 12 * 6.28; px(ctx, f.col, Math.round(f.x + Math.cos(a) * r), Math.round(f.y + Math.sin(a) * r + f.life * f.life * 6)); }
          ctx.globalAlpha = 1;
        }
        for (let i = fireworks.length - 1; i >= 0; i--) if (fireworks[i].life > 1.3) fireworks.splice(i, 1);
      }
      if (comet) {
        comet += dt / 1.1;
        const cx = 118 - comet * 95, cy = 26 + comet * 42;
        for (let i = 0; i < 16; i++) { ctx.globalAlpha = Math.max(0, 1 - i / 16); px(ctx, i < 3 ? '#ffffff' : '#ffe7a0', Math.round(cx + i * 1.6), Math.round(cy - i * 0.7), i < 2 ? 2 : 1, i < 2 ? 2 : 1); }
        ctx.globalAlpha = 1; glow(ctx, cx, cy, 10, '#ffe7a0', 0.6);
        if (comet > 1) comet = 0;
      }
      ctx.translate(WIN.x, WIN.y);
      drawSnow(ctx, snow, wdt, WIN.w, WIN.h);
      ctx.restore();
      // иней по углам и блики на стекле
      for (let i = 0; i < 18; i++) for (let j = 0; j < 18 - i; j++) {
        if (bayer(i, j) < (1 - (i + j) / 18) * 0.7) { px(ctx, '#c9d8f5', WIN.x + i, WIN.y + WIN.h - 1 - j); px(ctx, '#c9d8f5', WIN.x + WIN.w - 1 - i, WIN.y + WIN.h - 1 - j); }
      }
      ctx.save(); ctx.globalAlpha = 0.06; ctx.fillStyle = '#ffffff';
      for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(WIN.x + 20 + k * 40, WIN.y); ctx.lineTo(WIN.x + 34 + k * 40, WIN.y); ctx.lineTo(WIN.x + 4 + k * 40, WIN.y + WIN.h); ctx.lineTo(WIN.x - 10 + k * 40, WIN.y + WIN.h); ctx.fill(); }
      ctx.restore();
      // рама
      ctx.fillStyle = '#100c1e';
      ctx.fillRect(WIN.x - 3, WIN.y - 3, WIN.w + 6, 3); ctx.fillRect(WIN.x - 3, WIN.y, 3, WIN.h); ctx.fillRect(WIN.x + WIN.w, WIN.y, 3, WIN.h);
      ctx.fillRect(WIN.x + WIN.w / 2 - 1, WIN.y, 2, WIN.h); ctx.fillRect(WIN.x, WIN.y + 44, WIN.w, 2);
      // огоньки на окне
      if (up.windowLights) {
        for (let x = WIN.x; x < WIN.x + WIN.w; x += 4) {
          const y = WIN.y + 2 + Math.round(3 * Math.sin((x - WIN.x) / WIN.w * Math.PI * 3) ** 2);
          const on = (Math.floor(t * 1.6) + x / 4) % 2 < 1;
          px(ctx, on ? '#ffe7a0' : '#5a4a30', x, y);
          if (on) glow(ctx, x + 0.5, y + 0.5, 4, '#ffd27a', 0.3);
        }
      }
      if (curt > 0) { // полотна едут от краёв к середине
        const wd = Math.round(16 + (PW - 1 - 16) * (1 - open)), glowDay = (1 - dark) * .3;
        for (const s of [0, 1]) { ctx.save(); if (s) { ctx.translate(ROOM_W, 0); ctx.scale(-1, 1); } ctx.drawImage(panel, 2, 8, wd, PH); if (glowDay) { ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = glowDay; px(ctx, '#a07a9a', 14, 12, Math.max(0, wd - 12), PH - 8); } ctx.restore(); }
      }
      ctx.drawImage(cur, 0, 0);
      // шнурок с кисточкой — за него шторку закрывают и открывают
      { const sw = Math.round(Math.sin(t * 1.3) * .8), O = '#1a1020'; for (let y = 10; y < 90; y++) px(ctx, y % 3 ? '#c9a05a' : '#8a6a34', 23 + (y > 50 ? sw : 0), y); px(ctx, O, 20 + sw, 89, 7, 12); px(ctx, '#ffd98a', 21 + sw, 90, 5, 3); px(ctx, '#d8344a', 21 + sw, 93, 5, 2); for (let i = 0; i < 5; i++) px(ctx, i % 2 ? '#c9a05a' : '#f2c46b', 21 + sw + i, 95, 1, 5); }

      // часы на стене: время телефона
      px(ctx, '#0a0714', 22, 154, 25, 11); px(ctx, '#4a3a6a', 22, 154, 25, 1); px(ctx, '#1a1230', 23, 155, 23, 9);
      const ck = frozen ? '#ff9ac0' : '#ffb35c', hh = String(clock.h).padStart(2, '0') + String(clock.m).padStart(2, '0');
      [...hh].forEach((ch, k) => [...DIG[+ch]].forEach((v, i) => { if (v === '1') px(ctx, ck, 25 + k * 4 + (k > 1 ? 3 : 0) + i % 3, 157 + Math.floor(i / 3)); }));
      if (frozen || t % 1 < .5) { px(ctx, ck, 34, 158); px(ctx, ck, 34, 160); }
      glow(ctx, 34.5, 159, frozen ? 26 : 14, ck, frozen ? .5 : .22);

      // свечи на подоконнике
      if (up.candles) {
        for (const [x, hgt] of [[30, 6], [36, 4], [42, 5]]) {
          const y = WIN.y + WIN.h + 2 - hgt;
          px(ctx, '#f1e7d6', x, y, 3, hgt);
          const fl = Math.sin(t * 9 + x) > 0 ? 0 : 1;
          px(ctx, '#ffd25a', x + 1, y - 2 + fl, 1, 2);
          glow(ctx, x + 1.5, y - 1, 12, '#ffb35c', 0.4);
        }
      }

      // свет из окна на полу
      ctx.save(); ctx.globalAlpha = (0.07 + sun * .12) * open; ctx.fillStyle = sun > .3 ? '#fff0d8' : '#9fb4ff';
      ctx.beginPath(); ctx.moveTo(WIN.x, FLOOR); ctx.lineTo(WIN.x + WIN.w, FLOOR); ctx.lineTo(WIN.x + WIN.w + 30, ROOM_H); ctx.lineTo(WIN.x - 20, ROOM_H); ctx.fill();
      ctx.restore();

      // огоньки-капли на шторах
      if (up.curtainLights) for (const [x0, ph] of [[5, 0], [11, 1.7], [146, 0.9], [152, 2.6]]) {
        for (let y = 12; y < 160; y += 7) {
          const on = Math.sin(t * 2 + y * 0.3 + ph) > -0.2;
          px(ctx, '#3a2c55', x0, y - 3, 1, 3);
          px(ctx, on ? '#ffe7a0' : '#6a5a40', x0, y);
          if (on) glow(ctx, x0 + 0.5, y + 0.5, 4, '#ffd27a', 0.28);
        }
      }
      // «снег» из ваты под ёлкой
      if (up.snowSkirt) for (let y = -6; y <= 6; y++) for (let x = -40; x <= 40; x++) {
        const d = (x / 40) ** 2 + (y / 6) ** 2; if (d > 1) continue;
        px(ctx, d > 0.75 ? '#b9c6e8' : bayer(x, y) < 0.15 ? '#ffffff' : '#e3ebff', 100 + x, 252 + y);
      }
      // ёлка
      tree.draw(ctx, { done, days: DAYS, garland: up.garland, star: up.star, up }, t);

      // подарки под ёлкой — копятся с каждым днём, к концу — гора
      const shown = GIFT_POS.slice(0, up.presents).sort((p, q) => p[7] - q[7] || p[1] - q[1]);
      for (const g of shown) drawGift(ctx, g[0], g[1], g[2], g[3], g[4], g[5], g[6], t);
      if (up.glow) for (const g of shown) glow(ctx, g[0] + g[2] / 2, g[1] - g[3] / 2, 12, '#ffd27a', 0.07);

      // кот на коврике
      CAT.forEach((r, i) => [...r].forEach((ch, j) => { if (ch !== '.') px(ctx, ch === 'w' ? '#ffd25a' : '#0d0a14', 64 + j, 246 + i + (i > 2 && Math.sin(t * 1.5) > 0.9 ? 0 : 0)); }));
      if (Math.sin(t * 0.8) > 0.6) { px(ctx, '#0d0a14', 63, 249, 1, 1); } // хвост

      // герои
      // в финале Нуркен ходит ближе к окну, Рома — рядом справа
      if (mode) {
        const s = walkN.st, pair = mode === 'hug' || mode === 'dance', goal = pair ? 36 : withRoma ? 32 : 44; modeT += dt;
        if (Math.abs(s.x - goal) > 1) { posed = false; s.tx = goal; s.walking = true; s.wait = 1; walkN.update(pair ? dt * 2.2 : dt); }
        else { s.walking = false; s.dir = 'down'; posed = !withRoma || !walkR.st.walking || Math.abs(walkR.st.x - s.x - (mode === 'hug' ? 18 : 34)) < 3; }
      } else walkN.update(dt);
      if (withRoma && walkN.st.tx > 46) walkN.st.tx = 46;
      const heroes = [walkN];
      if (withRoma) { const p2 = mode === 'hug' || mode === 'dance'; walkR.update(p2 ? dt * 2.2 : dt, walkN, mode === 'hug' ? 18 : 34); heroes.push(walkR); }
      ctx.save(); ctx.globalAlpha = 0.35; ctx.fillStyle = '#05030c';
      if (!(posed && mode === 'dance')) for (const w of heroes) { ctx.beginPath(); ctx.ellipse(w.st.x, w.st.y - 1, 15, 3, 0, 0, 6.29); ctx.fill(); }
      ctx.restore();
      if (posed && withRoma && mode === 'hug') {
        drawHug(ctx, walkN.st.x, FEET, t);
        if ((heartT -= dt) <= 0) { heartT = .55; love(walkN.st.x + 4 + Math.random() * 22, FEET - 86, 1); }
      } else if (posed && withRoma && mode === 'dance') { // кружатся: меняются местами, Рома делает поворот
        const a = modeT * 1.5, cx = 54, fr = [0, 1, 2, 1][Math.floor(modeT * 5) % 4], up = Math.abs(Math.sin(modeT * 5)) > .7 ? 2 : 0;
        const nx = cx - Math.cos(a) * 18, rx = cx + Math.cos(a) * 18, ny = FEET - 2 - Math.sin(a) * 4, ry = FEET - 2 + Math.sin(a) * 4, spin = modeT % 4 > 2.8;
        const N = () => drawHero(ctx, 'nurken', nx < rx ? 'right' : 'left', spin ? 1 : fr, nx, ny - (spin ? 0 : up), 2);
        const Rm = () => drawHero(ctx, 'roma', spin ? ['left', 'up', 'right', 'down'][Math.floor(modeT * 8) % 4] : rx > nx ? 'left' : 'right', spin ? 1 : fr, rx, ry - (spin ? 2 : 2 - up), 2);
        if (ny < ry) { N(); Rm(); } else { Rm(); N(); }
        for (let k = 0; k < 4; k++) { const p = (modeT * .4 + k / 4) % 1, x = Math.round(cx - 34 + k * 22 + Math.sin(p * 6 + k) * 4), y = Math.round(178 - p * 34), c = ['#ffd25a', '#ff8ab8', '#7ad8ff', '#b8f0a0'][k]; ctx.globalAlpha = Math.min(1, p * 5, (1 - p) * 3); px(ctx, c, x, y, 3, 2); px(ctx, c, x + 2, y - 6, 1, 6); px(ctx, c, x + 3, y - 6, 2, 1); px(ctx, c, x + 4, y - 5, 1, 2); ctx.globalAlpha = 1; }
        if ((heartT -= dt) <= 0) { heartT = 1.1; love(cx, FEET - 88, 1); }
      } else if (posed && mode !== 'wish') { // под одним пледом
        const xs = heroes.map(w => Math.round(w.st.x)), y = FEET + 2, breath = Math.sin(t * 1.6) > .2 ? 0 : 1;
        heroes.forEach(w => drawSit(ctx, w.st.who, w.st.x, y, { closed: mode === 'sleep' || t % 4.3 < .14, dy: w.st.who === 'nurken' ? breath : 1 - breath }));
        drawPlaid(ctx, xs, y);
        if (mode === 'sit') xs.forEach((x, i) => drawMug(ctx, x - 7, y - 15, t + i, i ? '#ffd0e0' : '#e6eeff', 2));
        else for (let k = 0; k < 3; k++) { // z-z-z
          const p = (t * .3 + k / 3) % 1, s = p < .45 ? 1 : 2, zx = Math.round(xs[0] - 22 - p * 5 + Math.sin(p * 7) * 2), zy = Math.round(y - 66 - p * 22);
          ctx.globalAlpha = Math.min(1, p * 5, (1 - p) * 3); for (let i = 0; i < 4; i++) { px(ctx, '#cfe0ff', zx + i * s, zy, s, s); px(ctx, '#cfe0ff', zx + i * s, zy + 3 * s, s, s); } px(ctx, '#cfe0ff', zx + 2 * s, zy + s, s, s); px(ctx, '#cfe0ff', zx + s, zy + 2 * s, s, s); ctx.globalAlpha = 1;
        }
      } else heroes.sort((p, q) => p.st.y - q.st.y).forEach(w => {
        const who = w.st.who, y0 = w.st.y; hop[who] = Math.max(0, hop[who] - dt);
        w.st.y = y0 - Math.sin(hop[who] / 0.3 * Math.PI) * 5; if (who === 'nurken' && mode === 'wish' && posed) drawFront(ctx, who, w.st.x, w.st.y, 2, modeT < 6 || t % 4 < .14); else w.draw(ctx); w.st.y = y0;
      });
      for (const h of hearts) {
        h.t -= dt; h.y -= dt * 12; ctx.globalAlpha = Math.max(0, Math.min(1, h.t * 2));
        const x = Math.round(h.x), y = Math.round(h.y); px(ctx, '#ff5a8a', x - 2, y, 2, 2); px(ctx, '#ff5a8a', x + 1, y, 2, 2); px(ctx, '#ff5a8a', x - 2, y + 1, 5, 1); px(ctx, '#ff5a8a', x - 1, y + 2, 3, 1); px(ctx, '#ff5a8a', x, y + 3);
      }
      ctx.globalAlpha = 1;
      for (let i = hearts.length - 1; i >= 0; i--) if (hearts[i].t <= 0) hearts.splice(i, 1);

      // тёплый свет торшера и общая виньетка
      if (dim > 0) { ctx.globalAlpha = dim * .3; px(ctx, '#0a0828', 0, 0, ROOM_W, ROOM_H); ctx.globalAlpha = 1; glow(ctx, 104, 170, 78, '#ffcf8a', dim * .14); } // спит: ровный полумрак, светит только ёлка
      if (!lampOff) glow(ctx, 10, 148, 70, '#ffb35c', (0.28 - sun * .16) * (1 - dim * .55));
      else if (curt > .5 || dark < .6) { ctx.globalAlpha = .12 + .3 * Math.max(dark, 1 - open); px(ctx, '#04031a', 0, 0, ROOM_W, ROOM_H); ctx.globalAlpha = 1; }
      else {
        // темнеет вся комната, а в окне проступает созвездие-сердце
        ctx.save(); ctx.fillStyle = 'rgba(4,3,18,.5)'; ctx.beginPath(); ctx.rect(0, 0, ROOM_W, ROOM_H); ctx.rect(WIN.x, WIN.y, WIN.w, WIN.h); ctx.fill('evenodd'); ctx.restore();
        ctx.fillStyle = 'rgba(180,200,255,.45)';
        HSTARS.forEach((p, i) => { const q = HSTARS[(i + 1) % HSTARS.length], n = Math.max(Math.abs(q[0] - p[0]), Math.abs(q[1] - p[1])); for (let k = 0; k < n; k += 2) ctx.fillRect(Math.round(p[0] + (q[0] - p[0]) * k / n), Math.round(p[1] + (q[1] - p[1]) * k / n), 1, 1); });
        HSTARS.forEach(([x, y], i) => { glow(ctx, x + 0.5, y + 0.5, 6, '#ff9ac0', 0.5 + 0.3 * Math.sin(t * 3 + i)); px(ctx, '#ffffff', x, y - 1, 1, 3); px(ctx, '#ffffff', x - 1, y, 3, 1); });
      }
      glow(ctx, 110, 180, 75, '#ffcf8a', up.garland ? 0.14 : 0.04);
      const v = ctx.createRadialGradient(ROOM_W / 2, ROOM_H * 0.48, ROOM_H * 0.25, ROOM_W / 2, ROOM_H * 0.5, ROOM_H * 0.75);
      v.addColorStop(0, 'rgba(5,4,15,0)'); v.addColorStop(1, `rgba(5,4,15,${.55 - sun * .3})`);
      ctx.fillStyle = v; ctx.fillRect(0, 0, ROOM_W, ROOM_H);
    }
  };
}
