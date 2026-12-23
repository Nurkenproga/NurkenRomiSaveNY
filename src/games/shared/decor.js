// Общие украшения мини-игр: ёлки, коты, огоньки. Всё рисуется один раз в картинку — в кадре только drawImage.
import { box, canvas, sprite } from './kit.js';

export const BULB = ['#ff5a7a', '#ffe95a', '#7ad8ff', '#7dd05a'];
// мягкий огонёк из готовой картинки (дешевле, чем glow() с градиентом каждый кадр)
const halos = {};
export function light(ctx, x, y, r, c, a = 1) {
  r = Math.round(r);
  const im = halos[c + r] ||= canvas(r * 2, r * 2, q => { const g = q.createRadialGradient(r, r, 0, r, r, r); g.addColorStop(0, c); g.addColorStop(1, 'rgba(0,0,0,0)'); q.fillStyle = g; q.fillRect(0, 0, r * 2, r * 2); });
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.max(0, Math.min(1, a)); ctx.drawImage(im, Math.round(x - r), Math.round(y - r)); ctx.restore();
}
// гирлянда дугами: провод и мигающие лампочки
export function garland(ctx, t, x0, x1, y, { step = 8, sag = 5, span = 54, seed = 0 } = {}) {
  const at = x => y + Math.round(Math.sin(((x - x0) % span) / span * Math.PI) * sag);
  for (let x = x0; x < x1; x++) box(ctx, '#1e3a34', x, at(x), 1, 1);
  for (let x = x0 + 4, i = seed; x < x1; x += step, i++) { const c = BULB[i & 3], on = Math.sin(t * 2.2 + i * 1.9) > -.35; box(ctx, '#140e1c', x - 1, at(x) + 1, 3, 1); box(ctx, on ? c : '#4a3a5e', x - 1, at(x) + 2, 3, 3); if (on) { box(ctx, '#ffffff', x - 1, at(x) + 2, 1, 1); light(ctx, x, at(x) + 3, 8, c, .4); } }
}
// ёлка в снегу
export const fir = (h, w) => canvas(w * 2 + 5, h + 6, x => { const m = w + 2; box(x, '#140e1c', m - 2, h - 2, 6, 7); box(x, '#5a3424', m - 1, h - 2, 4, 6); for (let k = 0; k < 4; k++) { const y0 = k * h * .2, hh = h * .36, ww = w * (.42 + k * .19); for (let j = 0; j < hh; j++) { const q = Math.round(ww * (j + 1) / hh); box(x, '#140e1c', m - q - 1, y0 + j, q * 2 + 3, 1); box(x, '#1c5248', m - q, y0 + j, q * 2 + 1, 1); box(x, '#2a7460', m - q, y0 + j, q, 1); if (j < hh * .4) for (let i = -q; i <= q; i++) if (j < hh * .22 || (i & 3) < 2) box(x, i > q * .3 ? '#b9c8f4' : '#ffffff', m + i, y0 + j, 1, 1); } } });

// коты: шерсть [основной, полоски, светлый]
export const FUR = [['#f2a65a', '#c8742e', '#ffe6c4'], ['#aab0cc', '#7e84a6', '#e8ebf8'], ['#fff2e0', '#e0c4a8', '#ffffff'], ['#a8785a', '#754e36', '#e8c8a8'], ['#ffd08a', '#e09a4e', '#fff2d8']];
const BLACK = ['#3a3050', '#282038', '#5a4c78'], SCARF = ['#e0384f', '#3fae78', '#a06ae8', '#4a9ae0', '#ff8ab8'];
const pal = (f, i) => ({ o: f[0], s: f[1], w: f[2], e: f === BLACK ? '#ffd25a' : '#1a1020', n: '#e0687a', p: '#ff9aa8', c: SCARF[i % 5], k: '#1a1020', l: '#8ee07a' });
const WALK = ['o...o........o.', 'oo.oo.......oo.', 'ooooo........o.', 'oeoeo.......oo.', 'opnpoooooooooo.', '.wwwoosoosoo...', '.cccooosoosoo..', '..wcooooooooo..', '..wwwooooooso..'];
const LEGS = [['..oo.oo..oo.oo.', '..oo.o....o.oo.'], ['...oo.....oo...', '...oo.....oo...']];
const HAT = ['..rr.', '.rrrf', 'fffff'];
// котик сбоку, смотрит влево: [кадр 1, кадр 2]; fur 9 — чёрный, hat — новогодний колпак
const walkers = {};
export function catWalk(fur, i = 0, hat = false) {
  return walkers[`${fur}${i % 5}${hat}`] ||= LEGS.map(l => { const c = sprite([...WALK, ...l], pal(FUR[fur] || BLACK, i)); if (!hat) return c; const h = sprite(HAT, { r: '#e0384f', f: '#ffffff' }); return canvas(c.width, c.height + 3, x => { x.drawImage(c, 0, 3); x.drawImage(h, 0, 0); }); });
}
// сидит лицом к нам / спиной
export const catSit = (fur, i = 0, blink = false) => sprite(['..o.......o..', '..oo.....oo..', '..opo...opo..', '..ooosososo..', '.oooososoooo.', blink ? '.ooooooooooo.' : '.ollooooollo.', blink ? '.okkooooookk.' : '.olkooooolko.', '.opoownwoopo.', '..oowwwwwoo..', '...ccccccc...', '..oocwwwooo..', '..oocwwwwoo..', '.sooowwwooos.', '.ooowwwwwooo.', '.sooowwwooos.', '.owwoooooww..'].map(r => r.padEnd(13, '.')), pal(FUR[fur] || BLACK, i));
export const catBack = (fur, i = 0) => sprite(['..o.....o..', '..oo...oo..', '..ooooooo..', '..osososo..', '..ooooooo..', '..ccccccc..', '..oosssoo..', '.ooooooooo.', '.oosssssoo.', '.ooooooooo.', '.oosssssoo.', '.ooooooooo.', '..ooooooo..'], pal(FUR[fur] || BLACK, i));
export const DOG = LEGS.map((l, k) => sprite(['.dd............', 'dddddd.......d.', 'ddkddd......dd.', 'nddddddddddddd.', 'nwwddddddddddd.', '.wwrrrddddddd..', '...rrwwddddwd..', '...wwwwwdddwd..', k ? '...dd.....dd...' : '..dd.dd..dd.dd.', k ? '...ww.....ww...' : '..ww.w....w.ww.'], { d: '#c08448', k: '#1a1020', n: '#1a1020', w: '#fff0d8', r: '#e0384f' }));
