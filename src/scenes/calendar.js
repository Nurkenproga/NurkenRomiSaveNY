// Фон адвент-календаря: бархат с узором, золотая рама с вензелями, еловая гирлянда, лента-баннер, снег.
import { makeCanvas, px, ditherV, bayer, glow, makeSnow, drawSnow, mulberry } from '../pixel/util.js';

export const CAL_W = 162, CAL_H = 288;
// область дверок (в пикселях сцены) — HTML-сетка ставится ровно сюда
export const GRID = { x: 8, y: 56, w: 146, h: 210 };

const GOLD = ['#5c3a12', '#8a5a1c', '#c08a32', '#f2c46b', '#fff0b0'];

// узор «дамаск» 12×12
const DAMASK = [
  '.....x......',
  '....xxx.....',
  '...x.x.x....',
  '..x..x..x...',
  '.x..xxx..x..',
  'x..x.x.x..x.',
  '.x..xxx..x..',
  '..x..x..x...',
  '...x.x.x....',
  '....xxx.....',
  '.....x......',
  '............'
];

function goldFrame(c, x, y, w, h) {
  // многослойная золотая рама: тень, тёмное золото, свет сверху-слева
  px(c, '#05030c', x - 3, y - 3, w + 6, h + 6);
  px(c, GOLD[1], x - 2, y - 2, w + 4, h + 4);
  px(c, GOLD[3], x - 2, y - 2, w + 4, 1); px(c, GOLD[3], x - 2, y - 2, 1, h + 4);
  px(c, GOLD[0], x - 2, y + h + 1, w + 4, 1); px(c, GOLD[0], x + w + 1, y - 2, 1, h + 4);
  px(c, GOLD[2], x - 1, y - 1, w + 2, h + 2);
  px(c, '#0a0716', x, y, w, h);
  // бусинки по раме
  for (let i = 2; i < w; i += 6) { px(c, GOLD[4], x + i, y - 2, 1, 1); px(c, GOLD[3], x + i, y + h + 1, 1, 1); }
  for (let j = 2; j < h; j += 6) { px(c, GOLD[4], x - 2, y + j, 1, 1); px(c, GOLD[3], x + w + 1, y + j, 1, 1); }
}

function flourish(c, x, y, sx, sy) {
  // вензель в углу рамы
  const F = ['xxxx..', 'x..x..', 'x.xxx.', 'xxx.x.', '...xx.', '......'];
  F.forEach((r, j) => [...r].forEach((ch, i) => { if (ch === 'x') px(c, j + i < 4 ? GOLD[4] : GOLD[3], x + i * sx, y + j * sy); }));
  px(c, '#e0384f', x + 2 * sx, y + 2 * sy); // рубин
}

export function createCalendarBg() {
  const [bg, b] = makeCanvas(CAL_W, CAL_H);
  // бархат: тёмно-синий с виньеткой и узором
  ditherV(b, 0, 0, CAL_W, CAL_H, ['#120d2e', '#160f36', '#1b1240', '#160f36', '#0e0a24']);
  for (let y = 0; y < CAL_H; y++) for (let x = 0; x < CAL_W; x++) {
    const tx = (x + (Math.floor(y / 12) & 1) * 6) % 12, ty = y % 12;
    if (DAMASK[ty][tx] === 'x') px(b, '#23184e', x, y);
  }
  // рама вокруг дверок
  const g = GRID;
  goldFrame(b, g.x - 3, g.y - 3, g.w + 6, g.h + 6);
  flourish(b, g.x - 5, g.y - 5, 1, 1); flourish(b, g.x + g.w + 4, g.y - 5, -1, 1);
  flourish(b, g.x - 5, g.y + g.h + 4, 1, -1); flourish(b, g.x + g.w + 4, g.y + g.h + 4, -1, -1);

  // лента-баннер под заголовок
  const by = 16, bh = 15;
  for (const s of [-1, 1]) { // хвосты ленты
    const x0 = s < 0 ? 8 : CAL_W - 22;
    px(b, '#5a1020', x0, by + 4, 14, bh);
    for (let k = 0; k < 4; k++) px(b, '#120d2e', s < 0 ? x0 + k : x0 + 13 - k, by + 4 + 6 + (k < 2 ? k : 3 - k) * 2, 1, 2);
    px(b, GOLD[2], x0, by + 4, 14, 1); px(b, GOLD[1], x0, by + 3 + bh, 14, 1);
  }
  px(b, '#05030c', 17, by - 1, CAL_W - 34, bh + 2);
  ditherV(b, 18, by, CAL_W - 36, bh, ['#a8243c', '#8a1a30', '#6e1426']);
  px(b, GOLD[3], 18, by, CAL_W - 36, 1); px(b, GOLD[1], 18, by + bh - 1, CAL_W - 36, 1);
  px(b, GOLD[2], 18, by + 2, CAL_W - 36, 1); px(b, GOLD[2], 18, by + bh - 3, CAL_W - 36, 1);

  // еловая гирлянда сверху
  const R = mulberry(4);
  const swag = x => 3 + Math.round(Math.abs(Math.sin(x / CAL_W * Math.PI * 3)) * 5);
  for (let x = 0; x < CAL_W; x++) {
    const y0 = swag(x);
    for (let k = -3; k <= 3; k++) {
      const yy = y0 + k + Math.round(R() * 2 - 1);
      if (yy < 0) continue;
      px(b, k < -1 ? '#2f7a4f' : k > 1 ? '#0f2f24' : (bayer(x, yy) < .5 ? '#1f5a40' : '#2a6e48'), x, yy);
    }
  }
  const lights = [];
  for (let x = 6; x < CAL_W; x += 9) lights.push({ x, y: swag(x) + 2, c: ['#ff4d5e', '#ffd25a', '#5cc8ff', '#ff8ad8', '#5cff9b'][lights.length % 5] });
  // бантики в точках крепления
  for (const x of [0, 54, 108, 161]) {
    const y = swag(x) - 1;
    px(b, '#d8344a', x - 3, y, 3, 3); px(b, '#d8344a', x + 1, y, 3, 3); px(b, '#ff8a9a', x - 3, y, 1, 1);
    px(b, GOLD[3], x - 1, y + 1, 2, 2); px(b, '#a8243c', x - 2, y + 3, 1, 4); px(b, '#a8243c', x + 1, y + 3, 1, 4);
  }

  const snow = makeSnow(40, CAL_W, CAL_H, 7);

  return {
    draw(ctx, t, dt) {
      ctx.drawImage(bg, 0, 0);
      // мягкий свет от гирлянды
      for (const [i, l] of lights.entries()) {
        const on = Math.sin(t * 2.2 + i * 1.3) > -0.3;
        px(ctx, on ? l.c : '#2a2f3a', l.x, l.y);
        if (on) glow(ctx, l.x + 0.5, l.y + 0.5, 6, l.c, 0.35);
      }
      // блик, бегущий по золотой раме
      const s = (t * 40) % (GRID.w + GRID.h) * 2;
      const gx = GRID.x - 5 + Math.min(s, GRID.w + 10);
      ctx.globalAlpha = 0.85; px(ctx, '#fffbe6', gx, GRID.y - 5, 2, 1); ctx.globalAlpha = 1;
      drawSnow(ctx, snow, dt, CAL_W, CAL_H);
    }
  };
}
