// Общие инструменты для пиксельной графики

export function mulberry(a) {
  return () => {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

export const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
export const bayer = (x, y) => (BAYER[y & 3][x & 3] + 0.5) / 16;

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  return [c, ctx];
}

export function px(ctx, c, x, y, w = 1, h = 1) {
  ctx.fillStyle = c;
  ctx.fillRect(x, y, w, h);
}

// вертикальный градиент с пиксельным дизерингом
export function ditherV(ctx, x0, y0, w, h, cols) {
  for (let y = y0; y < y0 + h; y++) {
    const t = (y - y0) / Math.max(1, h - 1) * (cols.length - 1);
    const i = Math.floor(t), f = t - i;
    for (let x = x0; x < x0 + w; x++) {
      px(ctx, bayer(x, y) < f ? cols[Math.min(i + 1, cols.length - 1)] : cols[i], x, y);
    }
  }
}

// мягкое свечение (не пиксельное — как в «lofi pixel» картинках)
export function glow(ctx, x, y, r, color, alpha = 1) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
}

// снег
export function makeSnow(n, w, h, seed = 7) {
  const R = mulberry(seed);
  return Array.from({ length: n }, () => ({ x: R() * w, y: R() * h, v: 5 + R() * 12, a: R() * 6.28, big: R() < 0.15 }));
}
export function drawSnow(ctx, flakes, dt, w, h, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  for (const f of flakes) {
    f.y += f.v * dt; f.a += dt; f.x += Math.sin(f.a) * 5 * dt;
    if (f.y > h) { f.y = -2; f.x = Math.random() * w; }
    if (f.x < -2) f.x = w; if (f.x > w + 2) f.x = 0;
    ctx.fillStyle = f.big ? '#ffffff' : '#c9d4f5';
    ctx.fillRect(Math.round(f.x), Math.round(f.y), f.big ? 2 : 1, f.big ? 2 : 1);
  }
  ctx.restore();
}
