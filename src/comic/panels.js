// Кадры вступительного комикса (стиль pixosly): сцена + персонажи 1:1 с контровым светом.
import { px, glow, makeSnow, drawSnow, mulberry } from '../pixel/util.js';
import { layer, shape, line, ell, rr, radial, linear } from '../pixel/paint.js';
import { figureLayer, FIG } from '../pixel/figure.js';
import { createAlmaty } from '../scenes/almaty.js';
// пиксель-портреты, сделанные из ваших фото (tools/portraits/build.py)
import nurkenUrl from '../assets/comic/nurken.png';
import nurkenSUrl from '../assets/comic/nurken_s.png';
import romaUrl from '../assets/comic/roma.png';
import romaSUrl from '../assets/comic/roma_s.png';
import romaCloseUrl from '../assets/comic/roma_close.png';

function pic(url) { const i = new Image(); i.src = url; return i; }
function drawPic(ctx, im, x, y) { if (im.complete && im.naturalWidth) ctx.drawImage(im, x, y); }

const CYAN = '#7fd4ff', WARM = '#ffb35c', PINK = '#ff8ab8';

// голая ёлка (чёткие ярусы)
function bareTree(ctx, cx, top, h, w) {
  shape(ctx, '#4d2c1f', c => c.rect(cx - 1.5, top + h - 8, 3, 12));
  const tiers = 6;
  for (let i = 0; i < tiers; i++) {
    const t0 = top + h * 0.88 * (i / tiers), t1 = top + h * 0.88 * ((i + 1.6) / tiers);
    const half = w * (0.25 + 0.75 * (i + 1) / tiers);
    shape(ctx, '#1f5a40', c => { c.moveTo(cx, t0); c.lineTo(cx - half, t1); for (let k = -half; k <= half; k += 3) c.lineTo(cx + k, t1 - ((k / 3) & 1 ? 2 : 0)); c.lineTo(cx + half, t1); c.closePath(); });
    shape(ctx, '#0f2f24', c => { c.moveTo(cx + 1, t0 + 3); c.lineTo(cx + half, t1); c.lineTo(cx + half * 0.35, t1); c.closePath(); });
    shape(ctx, '#2f7a4f', c => { c.moveTo(cx - 1, t0 + 3); c.lineTo(cx - half * 0.75, t1 - 2); c.lineTo(cx - half * 0.45, t1 - 2); c.closePath(); });
  }
}

function phoneInHand(ctx, x, y, rot, skin) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  shape(ctx, '#1d1218', c => rr(c, -3.5, -6, 7, 11, 1.5));
  shape(ctx, '#9fd8ff', c => c.rect(-2.5, -5, 5, 8));
  shape(ctx, '#2f7a4f', c => { c.moveTo(0, -3.5); c.lineTo(-1.8, 1); c.lineTo(1.8, 1); c.closePath(); });
  ctx.restore();
  ell(ctx, x - 1, y + 5, 3.5, 2.8, skin);
}

function sleeve(ctx, C, x0, y0, x1, y1, wdt = 7) {
  line(ctx, C.coat, wdt, c => { c.moveTo(x0, y0); c.lineTo(x1, y1); });
  line(ctx, C.coatD, 1, c => { c.moveTo(x0 + 2, y0 + 1); c.lineTo(x1 + 1, y1 - 1); });
}

function blinker(min = 2, max = 5) {
  let t = 0, next = min + Math.random() * (max - min);
  return dt => { next -= dt; if (next < 0) { t = 0.13; next = min + Math.random() * (max - min); } t -= dt; return t > 0; };
}

// ---------- 1. Алматы: Нуркен принёс ёлку ----------
function panelAlmaty() {
  const W = 192, H = 120, WX = 96, WY = 6, WW = 90, WH = 96;
  const city = createAlmaty({ w: WW, h: WH, base: 62, seed: 21 });
  const bg = layer(W, H, ctx => {
    ctx.fillStyle = linear(ctx, 0, 0, 0, H, [[0, '#141a40'], [1, '#0b0f2c']]); ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = radial(ctx, 16, 30, 80, '#e0843a'); ctx.globalAlpha = 0.35; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1;
    shape(ctx, '#2b2d38', c => c.rect(15, 30, 2, H));
    shape(ctx, '#ffd27a', c => { c.moveTo(7, 28); c.lineTo(25, 28); c.lineTo(21, 12); c.lineTo(11, 12); c.closePath(); });
    shape(ctx, '#fff0c4', c => { c.moveTo(10, 26); c.lineTo(22, 26); c.lineTo(19.5, 15); c.lineTo(12.5, 15); c.closePath(); });
    shape(ctx, '#2a2f66', c => c.rect(30, 22, 34, 2));
    [['#9e1f2b', 4], ['#3b3d7c', 3], ['#c9b691', 4], ['#2f6fb0', 3], ['#6a5aa3', 4]].reduce((x, [col, wd]) => { shape(ctx, col, c => c.rect(x, 12 + (wd === 3 ? 2 : 0), wd, 10 - (wd === 3 ? 2 : 0))); return x + wd + 1; }, 34);
  });
  const b = bg.getContext('2d');
  b.drawImage(city.canvas, WX, WY);
  px(b, '#05061a', WX - 3, WY - 3, WW + 6, 3); px(b, '#05061a', WX - 3, WY + WH, WW + 6, 4);
  px(b, '#05061a', WX - 3, WY, 3, WH); px(b, '#05061a', WX + WW, WY, 3, WH); px(b, '#05061a', WX + 44, WY, 2, WH);
  px(b, '#3b3d7c', WX - 3, WY + WH + 3, WW + 6, 1);

  const C = FIG.nurken, R = mulberry(5);
  const snowOn = [...Array(16)].map(() => [Math.round(30 + R() * 50), Math.round(4 + R() * 9)]);
  const tree = layer(W, H, ctx => bareTree(ctx, 124, 22, 100, 34));
  const me = pic(nurkenUrl);
  const snow = makeSnow(24, WW, WH, 4), blink = blinker();
  return {
    w: W, h: H,
    draw(ctx, t, dt) {
      ctx.drawImage(bg, 0, 0);
      ctx.save(); ctx.beginPath(); ctx.rect(WX, WY, WW, WH); ctx.clip();
      city.draw(ctx, t, WX, WY); ctx.translate(WX, WY); drawSnow(ctx, snow, dt, WW, WH); ctx.restore();
      ctx.drawImage(tree, 0, 0);
      drawPic(ctx, me, 22, 2);
      glow(ctx, 16, 22, 30, '#ffd27a', 0.25);
    }
  };
}

// ---------- 2. Стамбул: Рома на балконе ----------
function panelIstanbul() {
  const W = 192, H = 120, R = mulberry(8);
  const cable = [];
  const bg = layer(W, H, ctx => {
    ctx.fillStyle = linear(ctx, 0, 0, 0, 74, [[0, '#05061a'], [0.6, '#1e2452'], [1, '#4f4a8f']]); ctx.fillRect(0, 0, W, 74);
    ctx.fillStyle = radial(ctx, 52, 64, 60, '#e0843a'); ctx.globalAlpha = 0.35; ctx.fillRect(0, 0, W, 80); ctx.globalAlpha = 1;
    shape(ctx, '#141a40', c => { c.moveTo(0, 68); for (let x = 0; x <= W; x += 10) c.lineTo(x, 64 + Math.sin(x * 0.07) * 3); c.lineTo(W, 74); c.lineTo(0, 74); });
    const mx = 50;
    shape(ctx, '#e0843a', c => c.rect(mx - 22, 54, 44, 14));
    shape(ctx, '#e0843a', c => c.ellipse(mx, 54, 15, 13, 0, Math.PI, 0));
    shape(ctx, '#ffb35c', c => { c.ellipse(mx, 54, 15, 13, 0, Math.PI, Math.PI * 1.5); c.lineTo(mx, 54); });
    for (const dx of [-15, 15]) shape(ctx, '#e0843a', c => c.ellipse(mx + dx, 57, 7, 6, 0, Math.PI, 0));
    for (const dx of [-26, 26, -34, 34]) {
      const top = Math.abs(dx) > 30 ? 26 : 20;
      shape(ctx, '#ffd27a', c => c.rect(mx + dx - 1, top, 2, 68 - top));
      shape(ctx, '#ffd27a', c => { c.moveTo(mx + dx - 1.5, top); c.lineTo(mx + dx, top - 7); c.lineTo(mx + dx + 1.5, top); });
      shape(ctx, '#fff0c4', c => c.rect(mx + dx - 2, top + 12, 4, 1.5));
    }
    for (let x = mx - 18; x < mx + 20; x += 5) shape(ctx, '#9a4a2a', c => rr(c, x, 60, 2, 4, 1));
    ctx.fillStyle = linear(ctx, 0, 74, 0, H, [[0, '#1e2452'], [1, '#05061a']]); ctx.fillRect(0, 74, W, H - 74);
    for (let y = 76; y < H; y += 2) shape(ctx, '#ffb35c', c => c.rect(mx - 14 + R() * 6, y, 22 + R() * 8, 1), (1 - (y - 74) / 40) * 0.7);
    shape(ctx, '#2a2f66', c => c.rect(0, 72, W, 2));
    for (const tx of [14, 160]) shape(ctx, '#3b3d7c', c => c.rect(tx, 42, 3, 32));
    for (let x = 0; x <= W; x += 3) {
      const y = x < 15 ? 43 + (15 - x) * 1.6 : x > 161 ? 43 + (x - 161) * 1.6 : 43 + 26 * Math.sin(Math.PI * (x - 15) / 146);
      cable.push([Math.round(x), Math.round(y)]);
    }
  });
  const b = bg.getContext('2d');
  for (let i = 0; i < 40; i++) px(b, R() < 0.3 ? '#ffffff' : '#8d78c0', Math.floor(R() * W), Math.floor(R() * 38));
  const rail = layer(W, H, ctx => {
    shape(ctx, '#9fd8ff', c => c.rect(0, 100, W, 20), 0.18);
    shape(ctx, '#b5b7c3', c => c.rect(0, 98, W, 2));
    shape(ctx, '#6d707b', c => c.rect(0, 100, W, 1));
    for (const x of [8, 70, 132, 186]) shape(ctx, '#6d707b', c => c.rect(x, 100, 2, 20));
  });
  const C = FIG.roma;
  const her = pic(romaUrl);
  const phone = layer(W, H, ctx => { ctx.save(); ctx.translate(112, 104); ctx.scale(1.6, 1.6); phoneInHand(ctx, 0, 0, -0.25, '#f0c4a2'); ctx.restore(); });
  const snow = makeSnow(26, W, H, 5), blink = blinker();
  const LED = ['#ff8ab8', '#b8a6e0', '#5fb4ff', '#9fd8ff', '#ffd27a'];
  return {
    w: W, h: H,
    draw(ctx, t, dt) {
      ctx.drawImage(bg, 0, 0);
      cable.forEach(([x, y], i) => px(ctx, LED[(Math.floor(t * 3) + Math.floor(i / 6)) % LED.length], x, y));
      drawPic(ctx, her, 104, 2);
      ctx.drawImage(phone, 0, 0);
      glow(ctx, 112, 100, 20 + Math.sin(t * 4), '#5fb4ff', 0.3);
      ctx.drawImage(rail, 0, 0);
      drawSnow(ctx, snow, dt, W, H, 0.8);
    }
  };
}

// ---------- 3. Видеозвонок ----------
function panelCall() {
  const W = 192, H = 96, R = mulberry(31);
  const leftClip = c => { c.moveTo(0, 0); c.lineTo(102, 0); c.lineTo(86, H); c.lineTo(0, H); c.closePath(); };
  const rightClip = c => { c.moveTo(102, 0); c.lineTo(W, 0); c.lineTo(W, H); c.lineTo(86, H); c.closePath(); };
  const bg = layer(W, H, ctx => {
    ctx.save(); ctx.beginPath(); leftClip(ctx); ctx.clip();
    ctx.fillStyle = linear(ctx, 0, 0, 0, H, [[0, '#3a1c1c'], [1, '#141a40']]); ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = radial(ctx, 14, 20, 60, '#e0843a'); ctx.globalAlpha = 0.4; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1;
    bareTree(ctx, 16, 24, 80, 16);
    ctx.restore();
    ctx.save(); ctx.beginPath(); rightClip(ctx); ctx.clip();
    ctx.fillStyle = linear(ctx, 0, 0, 0, H, [[0, '#05061a'], [1, '#2a2f66']]); ctx.fillRect(0, 0, W, H);
    for (let i = 0, n = 0; n < 12 && i < 200; i++) {
      const x = 100 + R() * 92, y = R() * 70, r = 2 + R() * 4;
      if (Math.hypot(x - 146, (y - 30) * 0.9) < 26) continue;
      ell(ctx, x, y, r, r, ['#ffd27a', '#ff8ab8', '#5fb4ff'][n++ % 3], 0.35);
    }
    ctx.restore();
  });
  const N = FIG.nurken, Rm = FIG.roma;
  const me = pic(nurkenSUrl), her = pic(romaSUrl);
  return {
    w: W, h: H,
    draw(ctx, t, dt) {
      ctx.drawImage(bg, 0, 0);
      ctx.save(); ctx.beginPath(); leftClip(ctx); ctx.clip(); drawPic(ctx, me, 18, 2); ctx.restore();
      ctx.save(); ctx.beginPath(); rightClip(ctx); ctx.clip(); drawPic(ctx, her, 112, 2); ctx.restore();
      glow(ctx, 46, 96, 30, '#5fb4ff', 0.2); glow(ctx, 146, 96, 30, '#5fb4ff', 0.2);
      ctx.save(); ctx.strokeStyle = '#f7efdc'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(103, -2); ctx.lineTo(85, H + 2); ctx.stroke(); ctx.restore();
      if (Math.sin(t * 4) > -0.3) {
        ['.rr.rr.', 'rRRrRRr', 'rRRRRRr', '.rRRRr.', '..rRr..', '...r...'].forEach((row, i) => [...row].forEach((ch, j) => {
          if (ch !== '.') px(ctx, ch === 'R' ? PINK : '#0b0814', 91 + j, 45 + i);
        }));
      }
    }
  };
}

// ---------- 4. Решимость Ромы (крупный план) ----------
function panelDetermined() {
  const W = 192, H = 120;
  const bg = layer(W, H, ctx => {
    ctx.fillStyle = '#141a40'; ctx.fillRect(0, 0, W, H);
    const cx = 96, cy = 50;
    for (let k = 0; k < 24; k++) {
      const a0 = k / 24 * 6.283, a1 = a0 + 6.283 / 48;
      shape(ctx, k % 2 ? '#2a2f66' : '#1e2452', c => { c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a0) * 120, cy + Math.sin(a0) * 120); c.lineTo(cx + Math.cos(a1) * 120, cy + Math.sin(a1) * 120); });
    }
    ctx.fillStyle = radial(ctx, cx, cy, 50, '#ff8ab8'); ctx.globalAlpha = 0.4; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1;
  });
  const her = pic(romaCloseUrl);
  const R = mulberry(2);
  const sparks = Array.from({ length: 60 }, () => ({ x: Math.round(6 + R() * 180), y: Math.round(4 + R() * 100), p: R() * 6.28 }))
    .filter(s => Math.abs(s.x - 96) > 60).slice(0, 12); // не на лице
  const blink = blinker(2.5, 5);
  return {
    w: W, h: H,
    draw(ctx, t, dt) {
      ctx.drawImage(bg, 0, 0);
      for (let i = 0; i < 4; i++) {
        const y = Math.floor((i * 17 + t * 40) % H);
        ctx.fillStyle = 'rgba(184,166,224,.35)'; ctx.fillRect(i % 2 ? 0 : 168, y, 24, 1);
      }
      drawPic(ctx, her, 45, 0);
      for (const s of sparks) {
        const v = Math.sin(t * 3 + s.p);
        if (v < 0) continue;
        px(ctx, '#fff0c4', s.x, s.y);
        if (v > 0.6) { px(ctx, '#ffd27a', s.x - 1, s.y); px(ctx, '#ffd27a', s.x + 1, s.y); px(ctx, '#ffd27a', s.x, s.y - 1); px(ctx, '#ffd27a', s.x, s.y + 1); }
      }
    }
  };
}

// Готовые иллюстрации (src/assets/comic/art/panelN.png|jpg|webp) заменяют пиксельный кадр с тем же номером.
const ART = import.meta.glob('../assets/comic/art/panel*.{png,jpg,jpeg,webp}', { eager: true, import: 'default' });
function artFor(n) {
  const k = Object.keys(ART).find(f => new RegExp(`/panel${n}\\.(png|jpe?g|webp)$`).test(f));
  return k ? ART[k] : null;
}

export function buildIntroComic() {
  return withArt([
    { ...panelAlmaty(), caption: 'Алматы. 20 декабря.', bubbles: [{ who: 'Нуркен', text: 'Ром! Я ёлку принёс!', x: 3, y: 76, tail: 'left' }] },
    { ...panelIstanbul(), caption: 'Стамбул. В это же время.', bubbles: [{ who: 'Рома', text: 'Лысая ёлка? Так не пойдёт.', x: 3, y: 6, tail: 'left' }] },
    { ...panelCall(), caption: 'До Нового года — 12 дней. До встречи — 22.', bubbles: [{ who: 'Нуркен', text: 'Без тебя тут не праздник…', x: 3, y: 74, tail: 'left' }] },
    { ...panelDetermined(), caption: 'Операция «Новый год» начинается!', bubbles: [{ who: 'Рома', text: 'Каждый день я добываю подарок, а ты наряжаешь ёлку. Спасём наш Новый год!', x: 3, y: 78, tail: 'right', wide: true }] }
  ]);
}

function withArt(panels) {
  return panels.map((p, i) => ({ ...p, art: artFor(i + 1) }));
}
