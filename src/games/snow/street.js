// Фон игры «Первый снег»: ночная улица Стамбула — Галатская башня, дома с огнями, фонари, снег на земле.
import { makeCanvas, px, ditherV, bayer, glow, mulberry } from '../../pixel/util.js';

export const W = 162, H = 288, GROUND = 266;
export const LAMPS = [{ x: 22, y: 224 }, { x: 140, y: 224 }];
// дома: [x, ширина, верх крыши] — сосульки висят под их карнизами
export const HOUSES = [[-4, 34, 204], [28, 30, 214], [56, 30, 198], [84, 22, 220], [128, 38, 208]];
export const CAT = { x: 44, y: 205 }; // котик на крыше (пасхалка) — центр

export function createStreet() {
  const [bg, b] = makeCanvas(W, H);
  const R = mulberry(12);
  ditherV(b, 0, 0, W, GROUND, ['#0b0b2a', '#141440', '#1f1b52', '#2c2160', '#3a2766']);
  // звёзды
  for (let i = 0; i < 50; i++) px(b, R() < 0.3 ? '#ffffff' : '#8c93d8', Math.floor(R() * W), Math.floor(R() * 110));
  // дальние холмы с огнями (азиатский берег)
  for (let x = 0; x < W; x++) {
    const hy = 150 + Math.round(Math.sin(x * 0.05) * 4 + Math.sin(x * 0.13) * 2);
    px(b, '#1a1640', x, hy, 1, 40);
    if (R() < 0.25) px(b, R() < 0.5 ? '#ffcf7a' : '#ffe9b0', x, hy + 2 + Math.floor(R() * 10));
  }
  // Галатская башня
  const tx = 104;
  px(b, '#120e2c', tx - 9, 96, 18, 80);
  ditherV(b, tx - 8, 98, 16, 78, ['#2e2860', '#26204e', '#1c1840']);
  for (let y = 0; y < 22; y++) { const w = Math.max(1, Math.round(y * 0.45)); px(b, y < 2 ? '#b8a0ff' : '#3a2f78', tx - w, 74 + y, w * 2, 1); }
  px(b, '#120e2c', tx - 10, 95, 20, 2); px(b, '#4a3d8e', tx - 10, 95, 20, 1);
  for (let k = 0; k < 4; k++) { px(b, '#ffd27a', tx - 6 + k * 4, 101, 2, 4); }
  for (let y = 112; y < 170; y += 14) for (const dx of [-4, 3]) px(b, R() < 0.7 ? '#ffcf7a' : '#3a2f78', tx + dx, y, 2, 3);
  px(b, '#fff6c8', tx, 71, 1, 3);
  // ряд домов
  for (const [x0, w, top] of HOUSES) {
    px(b, '#0c0a20', x0 - 1, top - 1, w + 2, GROUND - top + 1);
    ditherV(b, x0, top, w, GROUND - top, ['#3a2a5a', '#2f2350', '#251c44']);
    // крыша со снегом
    for (let k = 0; k < 7; k++) px(b, k < 3 ? '#eef3ff' : '#5a3446', x0 - 2 + k, top - 7 + k, w + 4 - k * 2, 1);
    // окна
    for (let y = top + 6; y < GROUND - 20; y += 13) for (let x = x0 + 4; x < x0 + w - 6; x += 9) {
      const lit = R() < 0.6;
      px(b, '#0c0a20', x - 1, y - 1, 6, 8);
      px(b, lit ? (R() < 0.5 ? '#ffcf7a' : '#ffb35c') : '#1e1a3a', x, y, 4, 6);
      if (lit) { px(b, '#7a4a20', x + 2, y, 1, 6); px(b, '#eef3ff', x - 1, y + 6, 6, 1); }
    }
  }
  // двери и вывеска «simit»
  px(b, '#140e1c', 66, GROUND - 16, 10, 16); px(b, '#6a3a1e', 67, GROUND - 15, 8, 15);
  px(b, '#c94a4a', 60, GROUND - 24, 22, 6); px(b, '#ffe9b0', 62, GROUND - 22, 18, 2);
  // земля
  ditherV(b, 0, GROUND, W, H - GROUND, ['#c8d4f5', '#a8b6e0', '#7d89be']);
  px(b, '#eef3ff', 0, GROUND, W, 1);
  // фонари
  for (const l of LAMPS) {
    px(b, '#140e1c', l.x - 1, l.y, 3, GROUND - l.y);
    px(b, '#2a2440', l.x, l.y, 1, GROUND - l.y);
    px(b, '#140e1c', l.x - 3, l.y - 6, 7, 6);
    px(b, '#ffe9a0', l.x - 2, l.y - 5, 5, 4);
    px(b, '#eef3ff', l.x - 3, l.y - 7, 7, 1);
  }
  return bg;
}

// Котик на крыше: светящиеся глаза, хвост покачивается
export function drawCat(ctx, t, found) {
  const { x, y } = CAT;
  const C = ['..k...k.', '.kkk.kkk', '.kwkkkwk', 'kkkkkkkk', 'kkkkkkkk', '.kkkkkk.'];
  C.forEach((r, j) => [...r].forEach((ch, i) => { if (ch !== '.') px(ctx, ch === 'w' ? (Math.sin(t * 1.3) > 0.95 ? '#0d0a14' : '#ffd25a') : '#0d0a14', x - 4 + i, y - 3 + j); }));
  const tail = Math.round(Math.sin(t * 2) * 1.5);
  px(ctx, '#0d0a14', x + 4, y + 1 + tail, 1, 2); px(ctx, '#0d0a14', x + 5, y + tail, 1, 2);
  if (!found) {
    // золотой осколок ключа под лапкой
    const s = Math.sin(t * 4) > 0;
    px(ctx, '#f2c46b', x - 6, y + 2, 2, 1); px(ctx, '#fff0b0', x - 6, y + 1, 1, 1);
    if (s) glow(ctx, x - 5, y + 2, 5, '#ffd27a', 0.5);
  }
}

export function lampLight(ctx, t) {
  for (const l of LAMPS) glow(ctx, l.x, l.y - 2, 34 + Math.sin(t * 3 + l.x) * 1.5, '#ffcf7a', 0.32);
}
