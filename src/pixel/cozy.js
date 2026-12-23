// Уютные позы без новых листов: закрытые глаза, «сидит под пледом», плед и кружка. Берёт тот наряд, который сейчас надет.
import { SHEETS } from './walker.js';
import { makeCanvas, px } from './util.js';

const cache = new Map();
// кадр «стоит лицом»; closed — глаза закрыты (только Нуркен: лицо на всех его листах стоит на одной сетке)
function front(who, closed) {
  const s = SHEETS[who]; if (!s.img.complete || !s.img.naturalWidth) return null;
  const key = s.img.src + closed; if (cache.has(key)) return cache.get(key);
  const [c, b] = makeCanvas(s.fw, s.fh); b.drawImage(s.img, s.fw, 0, s.fw, s.fh, 0, 0, s.fw, s.fh);
  if (closed && who === 'nurken') for (const x0 of [6, 13]) { px(b, '#ffcc99', x0, 14, 4, 3); px(b, '#3a2028', x0, 16, 4, 1); px(b, '#e8a078', x0, 17, 4, 1); }
  cache.set(key, c); return c;
}
export function drawFront(ctx, who, x, y, scale = 2, closed = false) {
  const c = front(who, closed); if (c) ctx.drawImage(c, Math.round(x - c.width * scale / 2), Math.round(y - c.height * scale), c.width * scale, c.height * scale);
}
// сидит на полу: видно до пояса, ноги — под пледом (drawPlaid рисовать после)
export function drawSit(ctx, who, x, y, { closed = false, dy = 0 } = {}) {
  const c = front(who, closed); if (!c) return;
  const rows = who === 'nurken' ? 32 : 30;
  ctx.drawImage(c, 0, 0, c.width, rows, Math.round(x - c.width), Math.round(y - 11 - rows * 2 + dy), c.width * 2, rows * 2);
}
// плед на коленях: xs — где сидят, y — пол
export function drawPlaid(ctx, xs, y) {
  const x0 = Math.min(...xs) - 24, x1 = Math.max(...xs) + 24, n = (x1 - x0) / 2, O = '#1a0f1c';
  for (let i = 0; i < n; i++) {
    const x = x0 + i * 2, edge = Math.min(i, n - 1 - i);
    const knee = Math.max(...xs.map(c => { const d = Math.abs(x - c); return Math.abs(d - 9) < 8 ? 2 : 0; }));
    const h = Math.min(8 + knee, 3 + edge * 2), top = y - h * 2;
    px(ctx, O, x, top - 2, 2, h * 2 + 4); if (!edge) px(ctx, O, x - 2, top, 2, h * 2);
    if (edge === 0 && i) px(ctx, O, x + 2, top, 2, h * 2);
    for (let j = 0; j < h; j++) {
      const a = i % 7 === 3, b = j % 5 === 3;
      px(ctx, a && b ? '#fff0d8' : a || b ? '#d86a6a' : (i % 7 > 3) !== (j % 5 > 3) ? '#8a2440' : '#a83248', x, top + j * 2, 2, 2);
    }
    if (i % 2) px(ctx, '#f2d8b0', x, y, 2, 2); // бахрома
  }
}
// кружка с паром
export function drawMug(ctx, x, y, t, col = '#f2e6d8', s = 1) {
  px(ctx, '#1a0f1c', x - s, y - s, 9 * s, 8 * s); px(ctx, '#1a0f1c', x + 7 * s, y, 3 * s, 5 * s);
  px(ctx, col, x, y, 7 * s, 6 * s); px(ctx, '#8a4a28', x + s, y, 5 * s, s); px(ctx, '#ff6a8a', x + 2 * s, y + 2 * s, s, s); px(ctx, '#ff6a8a', x + 4 * s, y + 2 * s, s, s); px(ctx, '#ff6a8a', x + 2 * s, y + 3 * s, 3 * s, s); px(ctx, '#ff6a8a', x + 3 * s, y + 4 * s, s, s);
  px(ctx, col, x + 7 * s, y + s, s, 3 * s);
  for (let k = 0; k < 2; k++) for (let i = 0; i < 4; i++) { const p = (t * .5 + i / 4 + k * .13) % 1; ctx.globalAlpha = .35 * (1 - p); px(ctx, '#ffffff', Math.round(x + (2 + k * 3) * s + Math.sin(p * 6 + k * 2 + t) * s), Math.round(y - 2 * s - p * 5 * s), s, s); }
  ctx.globalAlpha = 1;
}
