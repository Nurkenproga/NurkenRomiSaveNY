// Пиксельная ёлка: 22 места под игрушки, гирлянда, звезда.
import { mulberry, makeCanvas, px, bayer, glow } from '../pixel/util.js';
import treeUrl from '../assets/room/tree.png';
import META from '../assets/room/tree.json';

const ORN = {
  ball: ['.kk.', '.oo.', 'owoo', 'oooO', '.OO.'],
  heart: ['oo.oo', 'owooo', 'ooooO', '.ooO.', '..O..'],
  star: ['..w..', '.owo.', 'ooooo', '.ooo.', '.o.o.'],
  snowflake: ['o.o.o', '.ooo.', 'oowoo', '.ooo.', 'o.o.o'],
  bell: ['..k..', '.ooo.', '.owo.', 'ooooo', '..O..'],
  candy: ['.wo', 'o.w', '..o', '..w', '..o'],
  gift: ['.w.w.', 'oowoo', 'wwwww', 'oowoo', 'oowOO'],
  photo: ['..k..', 'wwwww', 'wpqpw', 'wqppw', 'wwwww'],
  gingerbread: ['.ooo.', '.wow.', 'ooooo', '.ooo.', '.o.o.'],
  cabin: ['..k..', '..k..', 'ooooo', 'owwwo', 'ooooO'],
  cat: ['o...o', 'ooooo', 'okoko', 'ooooo', '.OOO.'],
  mandarin: ['..g.', '.oo.', 'owoo', 'oooO', '.OO.'],
  cup: ['wwww.', 'oooow', 'oooo.', 'oooo.', '.OO..'],
  plane: ['..o..', '.ooo.', 'ooooo', '..o..', '.ooo.']
};

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.round((n >> 16 & 255) * f)), g = Math.min(255, Math.round((n >> 8 & 255) * f)), b = Math.min(255, Math.round((n & 255) * f));
  return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
}

export function drawOrnament(ctx, type, color, x, y) {
  const g = ORN[type] || ORN.ball;
  const pal = { o: color, O: shade(color, 0.65), w: type === 'candy' || type === 'gift' || type === 'photo' || type === 'cup' ? '#ffffff' : shade(color, 1.5), k: '#c9b27a', g: '#4fbf6a', p: '#f7b2bd', q: '#9fd8ff' };
  const ox = x - Math.floor(g[0].length / 2), oy = y - Math.floor(g.length / 2);
  // тень-контур, чтобы игрушка читалась на хвое
  for (let r = 0; r < g.length; r++) for (let c = 0; c < g[r].length; c++) if (g[r][c] !== '.') {
    ctx.fillStyle = 'rgba(5,10,8,.55)'; ctx.fillRect(ox + c + 1, oy + r + 1, 1, 1);
  }
  for (let r = 0; r < g.length; r++) for (let c = 0; c < g[r].length; c++) {
    const ch = g[r][c]; if (ch === '.') continue;
    ctx.fillStyle = pal[ch]; ctx.fillRect(ox + c, oy + r, 1, 1);
  }
}

// Ёлка — сгенерированный спрайт (tools/imagegen/room_assets.py), контур хвои — из tree.json.
export function createTree({ cx, top, seed = 5 }) {
  const R = mulberry(seed);
  const sprite = new Image(); sprite.src = treeUrl;
  const h = META.foliage, edges = META.edges;
  const ox = cx - META.cx, oy = top;

  // места под 22 игрушки: равномерно (самая дальняя точка от уже выбранных)
  const cand = [];
  for (let y = 14; y < h - 8; y += 2) {
    const wd = Math.floor(edges[y] * 0.8) - 3;
    for (let x = -wd; x <= wd; x += 2) cand.push({ x, y });
  }
  const all = [cand[Math.floor(cand.length * 0.5)]];
  while (all.length < 66) {
    let best = null, bd = -1;
    for (const p of cand) {
      let m = Infinity;
      for (const s of all) m = Math.min(m, Math.hypot(s.x - p.x, (s.y - p.y) * 1.2));
      m += R() * 2;
      if (m > bd) { bd = m; best = p; }
    }
    all.push(best);
  }
  // первые 22 (самые разнесённые) — под игрушки дней, остальные 44 — под шарики
  const slots = all.slice(0, 22), small = all.slice(22);
  slots.sort((a, b) => a.y - b.y);
  // перемешиваем, чтобы игрушки дней не шли сверху вниз по порядку
  for (let i = slots.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [slots[i], slots[j]] = [slots[j], slots[i]]; }

  for (let i = small.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [small[i], small[j]] = [small[j], small[i]]; }
  const BAUBLE = ['#e0384f', '#ffd25a', '#c9d8f5', '#5cc8ff', '#ff8ab8', '#b88aff', '#4fbf6a'];

  // бусы-«качели» между точками крепления
  function swags(rows, phase) {
    const out = [];
    for (const fy of rows) {
      const y0 = Math.round(h * fy), wd = Math.floor(edges[y0] * 0.92);
      const n = Math.max(2, Math.round(wd / 14)), step = (2 * wd) / n;
      for (let k = 0; k < n; k++) for (let x = 0; x <= step; x += 1.6) {
        const xx = -wd + k * step + x, u = x / step;
        out.push({ x: Math.round(xx), y: Math.round(y0 + Math.sin(u * Math.PI) * (3 + step / 9) + phase + xx * 0.06) });
      }
    }
    return out;
  }
  const tinsel = swags([0.22, 0.45, 0.68, 0.88], 0);
  const beads = swags([0.33, 0.56, 0.78], 2);
  const sparks = all.map(p => ({ x: p.x + Math.round(R() * 6 - 3), y: p.y + Math.round(R() * 6 - 3), ph: R() * 6.28 }));

  // гирлянда — спираль по ёлке (8 витков, плотно)
  const bulbs = [];
  for (let k = 0; k < 8; k++) {
    const y0 = 10 + k * (h - 14) / 8;
    for (let i = 0; i <= 20; i++) {
      const y = Math.round(y0 + i * ((h - 14) / 8) / 20 + 3);
      if (y >= h) continue;
      const wd = Math.floor(edges[y] * 0.85), x = Math.round(-wd + (2 * wd) * i / 20);
      bulbs.push({ x, y, i: bulbs.length });
    }
  }

  const BULB = ['#ff4d5e', '#ffd25a', '#5cff9b', '#5cc8ff', '#ff8ad8'];

  return {
    slots,
    draw(ctx, { done, days, garland, star, up = {} }, t) {
      if (up.glow) glow(ctx, cx, top + h * 0.55, 95 + Math.sin(t * 1.3) * 4, '#ffcf7a', 0.22);
      if (sprite.complete && sprite.naturalWidth) ctx.drawImage(sprite, ox, oy);
      const chain = (pts, a, b) => {
        ctx.fillStyle = 'rgba(5,10,8,.5)'; for (const p of pts) ctx.fillRect(cx + p.x, top + p.y + 1, 1, 1);
        pts.forEach((p, i) => { ctx.fillStyle = i % 3 ? a : b; ctx.fillRect(cx + p.x, top + p.y, 1, 1); });
      };
      if (up.tinsel) chain(tinsel, '#e8b64a', '#fff0b0');
      if (up.beads) chain(beads, '#d8344a', '#ff9aa8');
      for (let i = 0; i < Math.min(small.length, up.baubles || 0); i++) {
        const p = small[i], c = BAUBLE[i % BAUBLE.length], X = cx + p.x, Y = top + p.y;
        ctx.fillStyle = 'rgba(5,10,8,.55)'; ctx.fillRect(X, Y + 1, 3, 3);
        ctx.fillStyle = c; ctx.fillRect(X - 1, Y, 3, 2); ctx.fillRect(X, Y - 1, 1, 4);
        ctx.fillStyle = '#ffffff'; ctx.fillRect(X - 1, Y - 1 + 1, 1, 1);
      }
      if (garland) {
        ctx.fillStyle = 'rgba(30,20,10,.6)';
        for (const b of bulbs) ctx.fillRect(cx + b.x, top + b.y + 1, 1, 1);
      }
      days.forEach((d, i) => {
        if (!done.has(d.n)) return;
        const s = slots[i];
        drawOrnament(ctx, d.ornament.type, d.ornament.color, cx + s.x, top + s.y);
      });
      if (garland) {
        for (const b of bulbs) {
          const on = (Math.floor(t * 2.4) + b.i) % 3 !== 0;
          const col = BULB[b.i % BULB.length];
          ctx.fillStyle = on ? col : '#2a2f3a';
          ctx.fillRect(cx + b.x, top + b.y, 1, 1);
          if (on) glow(ctx, cx + b.x + 0.5, top + b.y + 0.5, 4, col, 0.35);
        }
      }
      if (up.sparkle) for (const sp of sparks) {
        const v = Math.sin(t * 2.2 + sp.ph);
        if (v < 0.82) continue;
        const X = cx + sp.x, Y = top + sp.y;
        ctx.fillStyle = '#ffffff'; ctx.fillRect(X, Y, 1, 1);
        if (v > 0.93) { ctx.fillStyle = '#fff6c8'; ctx.fillRect(X - 1, Y, 3, 1); ctx.fillRect(X, Y - 1, 1, 3); }
      }
      if (star) {
        const sx = cx, sy = top + 4;
        glow(ctx, sx + 0.5, sy, 18 + Math.sin(t * 3) * 3, '#ffd25a', 0.55);
        const S = ['...w...', '..www..', 'wwwwwww', '.wwwww.', '..w.w..', '.w...w.'];
        S.forEach((r, i) => [...r].forEach((ch, j) => { if (ch !== '.') px(ctx, i === 0 || j === 3 ? '#fff6c8' : '#ffd25a', sx - 3 + j, sy - 3 + i); }));
      }
    }
  };
}
