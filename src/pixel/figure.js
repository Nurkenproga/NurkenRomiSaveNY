// Персонажи комикса в стиле pixosly: реальные пропорции, чёткие тени,
// крупные формы — векторно, а глаза/нос/губы — пиксель в пиксель (штампы).
// Масштаб 1:1, начало координат — точка между глаз.
import { makeCanvas } from './util.js';
import { quantize, outlineLayer, rimLight, stamp, shape, line, ell, rr, toPalette } from './paint.js';

export const FIG = {
  nurken: {
    hair: '#15100f', hairMid: '#2a201c', hairHi: '#4a3a33',
    skin: '#efcaa8', sh: '#d6a684', sh2: '#b07c62', lips: '#b4706a', lipsD: '#8e4e4e',
    iris: '#2a1a14', irisLo: '#4a3024', lash: '#120b0c', white: '#f4efe8',
    coat: '#1c2030', coatD: '#10131d', coatHi: '#2e354a',
    scarf: '#6d707b', scarfD: '#4a4d5a', scarfHi: '#9a9daa'
  },
  roma: {
    hair: '#24140f', hairMid: '#3e2219', hairHi: '#7a4128', tip: '#6a3420', tipHi: '#94502c', brow: '#5a3426',
    skin: '#f3cfb0', sh: '#e0ab8a', sh2: '#c08068', lips: '#d8848a', lipsD: '#a85a66', blush: '#f09a92',
    iris: '#3a2016', irisLo: '#7a4a30', lash: '#120b0c', white: '#f4efe8',
    coat: '#4b3023', coatD: '#2c1a13', coatHi: '#654031'
  }
};
export let NURKEN_HAIR = 'flow', ROMA_HAIR = 'straight';
export function setHairStyles(n, r) { if (n) NURKEN_HAIR = n; if (r) ROMA_HAIR = r; }
export const FIG_COLORS = [...new Set(Object.values(FIG).flatMap(o => Object.values(o)))];
// реквизит: ёлка, телефон, снег
export const PROP_COLORS = ['#fff0e4', '#f3b0b0', '#5a1e28', '#0f2f24', '#1f5a40', '#2f7a4f', '#4f9a5c', '#4d2c1f', '#1d1218', '#9fd8ff', '#5fb4ff', '#d8f2ff', '#ffffff', '#ffd27a', '#e0384f', '#ff8ab8'];
const CHAR_PAL = toPalette([...FIG_COLORS, ...PROP_COLORS]);

// ---------- глаза (левый глаз; правый — зеркально). L ресницы, w белок, I радужка, J светлая радужка, h блик, s тень века ----------
const EYES = {
  nurken: {
    open: ['LLLLL.', '.wIhI.', '..sss.'],
    down: ['......', 'LLLLL.', '.wIIs.'],
    closed: ['......', 'LLLLL.', '......'],
    happy: ['.LLL..', 'L...L.', '......'],
    sparkle: ['LLLLL.', '.whhI.', '..sss.']
  },
  roma: {
    open: ['..LLL..', '.LIhIL.', 'LwIIIw.', '.wIJIw.', '..sss..'],
    down: ['.......', '..LLL..', '.LIIIL.', 'LwIJIw.', '..sss..'],
    closed: ['.......', '.......', 'LLLLLL.', '.......', '.......'],
    happy: ['.......', '..LLL..', '.L...L.', '.......', '.......'],
    sparkle: ['..LLL..', '.LhIhL.', 'LwIhIw.', '.wIJIw.', '..sss..']
  }
};

const BROWS = {
  normal: [[0, 0], [1, 0], [2, 0], [3, 0]],
  worried: [[0, -1], [1, -1], [2, 0], [3, 1]],      // внутренний конец выше — грусть/растерянность
  determined: [[0, 1], [1, 0], [2, 0], [3, -1]]     // внутренний конец ниже — решимость
};

function body(ctx, C, who) {
  if (who === 'nurken') {
    const torso = c => { c.moveTo(-4, 19); c.bezierCurveTo(-14, 19, -21, 22, -22.5, 30); c.lineTo(-25, 110); c.lineTo(25, 110); c.lineTo(22.5, 30); c.bezierCurveTo(21, 22, 14, 19, 4, 19); c.closePath(); };
    shape(ctx, C.coat, torso);
    ctx.save(); ctx.beginPath(); torso(ctx); ctx.clip();
    for (let y = 33; y < 110; y += 10) {
      line(ctx, C.coatHi, 1.2, c => { c.moveTo(-20, y - 4); c.quadraticCurveTo(0, y - 1, 20, y - 4); });
      line(ctx, C.coatD, 1.2, c => { c.moveTo(-26, y); c.quadraticCurveTo(0, y + 3, 26, y); });
    }
    line(ctx, C.coatD, 1.2, c => { c.moveTo(-15, 25); c.quadraticCurveTo(-17, 60, -16, 110); c.moveTo(15, 25); c.quadraticCurveTo(17, 60, 16, 110); });
    line(ctx, C.coatHi, 0.9, c => { c.moveTo(0.5, 24); c.lineTo(0.5, 110); });
    ctx.restore();
    shape(ctx, C.sh, c => c.rect(-3.5, 8, 7, 14));
    shape(ctx, C.sh2, c => c.rect(-3.5, 9, 7, 3));
    shape(ctx, C.scarf, c => rr(c, -9, 16.5, 18, 6.5, 3));
    line(ctx, C.scarfD, 1, c => { c.moveTo(-7, 20); c.quadraticCurveTo(-1, 22, 5, 19); });
    line(ctx, C.scarfHi, 0.8, c => { c.moveTo(-6, 17.5); c.lineTo(5, 17.5); });
    shape(ctx, C.scarf, c => { c.moveTo(-6, 21); c.lineTo(-1.5, 21); c.lineTo(-2, 42); c.lineTo(-6.5, 41); c.closePath(); });
    line(ctx, C.scarfD, 0.9, c => { c.moveTo(-4, 24); c.lineTo(-4.3, 40); });
  } else {
    const torso = c => { c.moveTo(-4, 18); c.bezierCurveTo(-12, 18, -18, 21, -19, 29); c.lineTo(-21, 110); c.lineTo(21, 110); c.lineTo(19, 29); c.bezierCurveTo(18, 21, 12, 18, 4, 18); c.closePath(); };
    shape(ctx, C.coat, torso);
    ctx.save(); ctx.beginPath(); torso(ctx); ctx.clip();
    line(ctx, C.coatD, 1.2, c => { c.moveTo(-3, 20); c.lineTo(5, 60); c.lineTo(5, 110); });       // запах пальто
    line(ctx, C.coatHi, 1, c => { c.moveTo(-16, 26); c.quadraticCurveTo(-13, 23, -8, 22); c.moveTo(10, 22); c.quadraticCurveTo(14, 23, 16, 26); });
    line(ctx, C.coatD, 1, c => { c.moveTo(-13, 25); c.quadraticCurveTo(-15, 60, -14, 110); c.moveTo(13, 25); c.quadraticCurveTo(15, 60, 14, 110); });
    for (const [x, y] of [[-1, 34], [8, 34], [-1, 46], [8, 46]]) ell(ctx, x, y, 1.1, 1.1, C.coatD);
    ctx.restore();
    shape(ctx, C.sh, c => c.rect(-3.2, 8, 6.4, 12));
    shape(ctx, C.sh2, c => c.rect(-3.2, 8, 6.4, 3));
    // высокий воротник-стойка
    shape(ctx, C.coat, c => { c.moveTo(-7, 15); c.lineTo(7, 15); c.lineTo(8.5, 24); c.lineTo(-8.5, 24); c.closePath(); });
    line(ctx, C.coatHi, 0.9, c => { c.moveTo(-6.5, 15.5); c.lineTo(6.5, 15.5); });
    line(ctx, C.coatD, 0.9, c => { c.moveTo(-2, 16); c.lineTo(3, 24); });
  }
}

function faceShape(ctx, C, who, ls) {
  const f = who === 'nurken'
    ? c => { c.moveTo(-9.4, -12); c.lineTo(-9.6, 1); c.quadraticCurveTo(-9, 8.5, -3.6, 13.6); c.quadraticCurveTo(-1.2, 16.2, 0, 16.4); c.quadraticCurveTo(1.2, 16.2, 3.6, 13.6); c.quadraticCurveTo(9, 8.5, 9.6, 1); c.lineTo(9.4, -12); c.closePath(); }
    : c => { c.moveTo(-10.2, -12); c.lineTo(-10.7, 2); c.quadraticCurveTo(-10.4, 10, -5, 13); c.quadraticCurveTo(0, 15, 5, 13); c.quadraticCurveTo(10.4, 10, 10.7, 2); c.lineTo(10.2, -12); c.closePath(); };
  ell(ctx, -10.2, 1.5, 1.7, 2.8, C.skin); ell(ctx, 10.2, 1.5, 1.7, 2.8, C.skin);
  shape(ctx, C.skin, f);
  ctx.save(); ctx.beginPath(); f(ctx); ctx.clip();
  if (who === 'nurken') shape(ctx, C.sh, c => c.rect(-12, -14, 24, 6.5));   // тень от чёлки
  else shape(ctx, C.sh, c => { c.moveTo(-11, -14); c.lineTo(-1, -14); c.quadraticCurveTo(-7, -11, -10.4, -2); c.closePath(); c.moveTo(11, -14); c.lineTo(1, -14); c.quadraticCurveTo(7, -11, 10.4, -2); c.closePath(); });
  ell(ctx, -ls * 10.5, 4, 3.6, 12, C.sh);                            // теневая сторона
  ctx.restore();
}

function hairBack(ctx, C, who) {
  if (who === 'nurken') {
    // волосы сзади: падают вниз до линии челюсти, закрывают уши
    shape(ctx, C.hair, c => { c.moveTo(-13, -10); c.bezierCurveTo(-13.5, -24.5, 13.5, -24.5, 13, -10); c.lineTo(12.6, 0); c.lineTo(-12.6, 0); c.closePath(); });
    return;
  }
  ell(ctx, 0, -11, 12.8, 13.2, C.hair);
  const back = c => { c.moveTo(-12.8, -8); c.bezierCurveTo(-15, 10, -17, 30, -16.5, 47); c.lineTo(16.5, 47); c.bezierCurveTo(17, 30, 15, 10, 12.8, -8); c.closePath(); };
  shape(ctx, C.hair, back);
  ctx.save(); ctx.beginPath(); back(ctx); ctx.clip();
  shape(ctx, C.tip, c => { c.moveTo(-20, 50); for (let x = -20; x <= 20; x += 3) c.lineTo(x, 27 + ((x / 3) & 1 ? 3 : 0)); c.lineTo(20, 50); c.closePath(); });
  shape(ctx, C.tipHi, c => { c.moveTo(-20, 50); for (let x = -20; x <= 20; x += 3) c.lineTo(x, 39 + ((x / 3) & 1 ? 2 : 0)); c.lineTo(20, 50); c.closePath(); });
  ctx.restore();
}

function hairFront(ctx, C, who, style) {
  if (who === 'nurken') {
    // как на фото: сверху ровно, пробор-шторка, пряди падают вниз до скул, кончики разделены
    const top = c => {
      c.moveTo(-12.4, -1); c.lineTo(-14, -7);
      c.bezierCurveTo(-15, -20, -8, -26, 1, -25.6); c.bezierCurveTo(10, -25.6, 15, -20, 13.8, -7);
      c.lineTo(12.4, -1); c.lineTo(11.4, -3.5); c.lineTo(10.6, -1.5); c.lineTo(10, -4.5);
      c.lineTo(9.6, -3.4); c.lineTo(8.2, -5.6); c.lineTo(6.8, -3.8); c.lineTo(5.4, -5.2);
      c.quadraticCurveTo(4.6, -9, 3, -14);                        // пробор
      c.quadraticCurveTo(1, -8.5, -1, -5);
      c.lineTo(-2.6, -6.2); c.lineTo(-4.4, -3.4); c.lineTo(-6, -5.4); c.lineTo(-8, -3.2); c.lineTo(-9.4, -5);
      c.lineTo(-10.2, -2.5); c.lineTo(-10.8, -4.2); c.lineTo(-11.6, -1.5); c.closePath();
    };
    shape(ctx, C.hair, top);
    ctx.save(); ctx.beginPath(); top(ctx); ctx.clip();
    for (const st of [[3, -14, -3, -12, -7.5, -3.5], [3, -14, 8, -11, 8.4, -4.5], [-2, -24, -13, -19, -12.5, -2], [6, -24, 14, -18, 12, -2], [0, -24, -6, -15, -4.5, -3.8], [3, -24.5, 6, -18, 6.5, -4.5]])
      line(ctx, C.hairMid, 1, c => { c.moveTo(st[0], st[1]); c.quadraticCurveTo(st[2], st[3], st[4], st[5]); });
    line(ctx, C.hairHi, 1.1, c => { c.moveTo(-10.5, -15); c.quadraticCurveTo(-3, -22, 8.5, -19); });     // блик-кольцо
    line(ctx, C.hairHi, 0.9, c => { c.moveTo(-13, -4); c.quadraticCurveTo(-12.5, -9, -10.5, -12); });
    line(ctx, C.hairMid, 0.9, c => { c.moveTo(3, -14); c.lineTo(2, -24); });                            // линия пробора
    ctx.restore();
    return;
  }
  // Рома: пробор посередине, пряди обрамляют лицо
  shape(ctx, C.hair, c => {
    c.moveTo(-12.6, -2); c.bezierCurveTo(-14, -20, -8, -26, 0, -25.5); c.bezierCurveTo(8, -26, 14, -20, 12.6, -2);
    c.lineTo(10.4, -1); c.quadraticCurveTo(8, -10, 0.8, -14); c.lineTo(-0.8, -14); c.quadraticCurveTo(-8, -10, -10.4, -1); c.closePath();
  });
  for (const s of [-1, 1]) {
    if (style === 'tucked' && s === 1) continue; // эта сторона заправлена за ухо
    // правая (для зрителя) прядь перекинута вперёд через плечо — длиннее и шире, с волной на конце
    const fw = s > 0 ? 1 : 0, len = s > 0 ? 56 : 44;
    const strand = c => { c.moveTo(s * 10.4, -2); c.quadraticCurveTo(s * 11.8, 10, s * (10 - fw * 2), 20); c.quadraticCurveTo(s * (9 - fw * 3), 34, s * (11 - fw * 2), len - 6); c.quadraticCurveTo(s * (9 - fw * 1), len - 2, s * (12 - fw), len); c.lineTo(s * (16 + fw * 2), len - 1); c.quadraticCurveTo(s * (17.5 + fw * 2), len - 6, s * (16 + fw * 2), len - 10); c.quadraticCurveTo(s * 15.5, 18, s * 12.8, -3); c.closePath(); };
    shape(ctx, C.hair, strand);
    ctx.save(); ctx.beginPath(); strand(ctx); ctx.clip();
    shape(ctx, C.tip, c => c.rect(-22, 30, 44, 40)); shape(ctx, C.tipHi, c => c.rect(-22, 42, 44, 30));
    line(ctx, C.hairHi, 1, c => { c.moveTo(s * 12.5, 6); c.quadraticCurveTo(s * 13.5, 16, s * 12.5, 26); });
    ctx.restore();
    line(ctx, C.hairMid, 0.9, c => { c.moveTo(s * 12, 2); c.quadraticCurveTo(s * 13.5, 20, s * 13.3, 40); });
    line(ctx, C.hairHi, 0.8, c => { c.moveTo(s * 4, -23.5); c.quadraticCurveTo(s * 8.5, -22, s * 11, -16); });
    line(ctx, C.hairMid, 0.9, c => { c.moveTo(s * 1.5, -22); c.quadraticCurveTo(s * 8, -16, s * 11, -3); });
  }
  if (style === 'wispy') {
    // лёгкая прозрачная чёлка-шторка
    for (const [x0, x1, y1] of [[-1.5, -5, -8.5], [-3, -8, -7.5], [-4.5, -10, -5], [1.5, 5, -8.5], [3, 8, -7.5], [4.5, 10, -5]])
      line(ctx, C.hair, 1.1, c => { c.moveTo(x0, -14); c.quadraticCurveTo(x0 + (x1 - x0) * 0.3, -10, x1, y1); });
  }
  if (style === 'tucked') {
    // пробор сбоку, левая прядь закрывает часть лба, правая заправлена за ухо
    shape(ctx, C.hair, c => { c.moveTo(4, -14.5); c.quadraticCurveTo(-4, -12, -10.6, -2); c.lineTo(-12, -6); c.quadraticCurveTo(-8, -16, 4, -16); c.closePath(); });
    shape(ctx, C.skin, c => c.ellipse(10.2, 1.5, 1.7, 2.8, 0, 0, 6.3));
  }
  if (style !== 'tucked') line(ctx, C.sh, 0.6, c => { c.moveTo(0, -14.5); c.lineTo(0, -20); });  // пробор
}

// Персонаж: векторные массы. Возвращает якоря для штампов.
function drawFigure(ctx, who, x, y, o) {
  const C = FIG[who];
  ctx.save(); ctx.translate(x, y);
  if (o.scale) ctx.scale(o.scale, o.scale);
  hairBack(ctx, C, who);
  body(ctx, C, who);
  faceShape(ctx, C, who, o.lightSide || 1);
  hairFront(ctx, C, who, o.hair || (who === 'nurken' ? NURKEN_HAIR : ROMA_HAIR));
  if (o.props) o.props(ctx, C);
  if (o.scale > 1.5) vecFeatures(ctx, who, o);
  ctx.restore();
}

// ---------- детальное лицо для крупных планов (рисуется векторно в масштабе, потом сводится к палитре) ----------
function vecEye(ctx, C, who, sd, kind) {
  const N = who === 'nurken';
  const ix = sd * 1.7, ox = sd * (N ? 7.6 : 7.6), cx = sd * 4.6;
  const lidTop = N ? -1.5 : -1.8, low = N ? 1.4 : 1.7;
  const lidDrop = kind === 'sleepy' ? 1.1 : kind === 'down' ? 1.2 : 0;
  if (kind === 'closed' || kind === 'happy') {
    line(ctx, C.lash, 0.8, c => { c.moveTo(ix, 0.4); c.quadraticCurveTo(cx, kind === 'happy' ? -1.6 : 1.4, ox, -0.2); });
    return;
  }
  const upper = c => { c.moveTo(ix, 0.3); c.quadraticCurveTo(cx - sd * 0.5, lidTop + lidDrop - 0.4, ox, -0.6 + lidDrop * 0.4); };
  const almond = c => { upper(c); c.quadraticCurveTo(cx + sd * 0.6, low + 0.2, ix, 0.3); c.closePath(); };
  shape(ctx, C.white, almond);
  ctx.save(); ctx.beginPath(); almond(ctx); ctx.clip();
  const iy = kind === 'down' ? 0.9 : 0.25, ir = N ? 1.3 : 1.55;
  ell(ctx, cx - sd * 0.1, iy, ir, ir * 1.1, C.iris);
  ell(ctx, cx - sd * 0.1, iy + ir * 0.5, ir * 0.8, ir * 0.45, C.irisLo);
  shape(ctx, C.sh2, c => c.rect(-20, -5, 40, lidTop + lidDrop + 0.4 + 5));   // тень века на белке
  if (kind !== 'down' && kind !== 'sleepy') ell(ctx, cx - sd * 0.6, iy - 0.5, 0.45, 0.45, '#ffffff');
  if (kind === 'sparkle') { ell(ctx, cx + sd * 0.4, iy + 0.5, 0.3, 0.3, '#ffffff'); }
  ctx.restore();
  line(ctx, C.lash, N ? 0.75 : 0.95, upper);                                        // верхнее веко
  if (!N) line(ctx, C.lash, 0.7, c => { c.moveTo(ox - sd * 0.6, -0.5 + lidDrop * 0.4); c.lineTo(ox + sd * 0.9, -1.4 + lidDrop * 0.3); }); // стрелочка
  line(ctx, C.sh2, 0.35, c => { c.moveTo(ix + sd * 0.8, 0.9); c.quadraticCurveTo(cx + sd * 0.6, low + 0.4, ox - sd * 0.4, 0); }); // нижнее веко
}

function vecFeatures(ctx, who, o) {
  const C = FIG[who], N = who === 'nurken';
  const kind = o.eyes || 'open';
  vecEye(ctx, C, who, -1, kind); vecEye(ctx, C, who, 1, kind);
  // брови: ровные, мягкие
  const bt = o.brows || 'normal';
  for (const sd of [-1, 1]) {
    const inner = bt === 'worried' ? -1.1 : bt === 'determined' ? 0.8 : 0;
    const by = N ? -4.3 : -4.6;
    shape(ctx, N ? C.hairMid : C.brow, c => {
      c.moveTo(sd * 2, by + inner + 0.5); c.quadraticCurveTo(sd * 4.6, by - 0.4, sd * 7.6, by + 0.5);
      c.lineTo(sd * 7.4, by + 0.95); c.quadraticCurveTo(sd * 4.6, by + 0.35, sd * 2, by + inner + 1.35); c.closePath();
    });
  }
  // нос
  if (N) {
    line(ctx, C.sh, 0.6, c => { c.moveTo(-0.9, -0.5); c.quadraticCurveTo(-1.2, 3, -1.1, 5.2); });       // прямая спинка
    line(ctx, C.sh2, 0.55, c => { c.moveTo(-1.6, 6); c.quadraticCurveTo(0, 7, 1.6, 6); });
  } else {
    line(ctx, C.sh2, 0.5, c => { c.moveTo(-1.1, 5.4); c.quadraticCurveTo(0, 6.1, 1.1, 5.4); });
    ell(ctx, 0.2, 4.3, 0.45, 0.45, '#fff0e4');
  }
  // губы
  const m = o.mouth || 'neutral', my = N ? 10.2 : 9.4;
  if (m === 'open' || m === 'o') {
    ell(ctx, 0, my + 0.5, m === 'o' ? 1.2 : 2, m === 'o' ? 1.3 : 1.2, '#5a1e28');
    if (!N) ell(ctx, 0, my + 1.6, 1.4, 0.45, C.lips);
  } else if (m === 'kiss') {
    ell(ctx, 0, my + 0.2, 1.7, 1.5, C.lips); line(ctx, C.lipsD, 0.45, c => { c.moveTo(-0.9, my + 0.1); c.lineTo(0.9, my + 0.1); });
  } else {
    const curve = m === 'smile' ? -0.9 : m === 'sad' ? 0.7 : 0, w = N ? 2.6 : 2.8;
    if (!N) {
      shape(ctx, C.lips, c => { c.moveTo(-w, my + curve * 0.5); c.quadraticCurveTo(-1, my - 1.3, 0, my - 0.7); c.quadraticCurveTo(1, my - 1.3, w, my + curve * 0.5); c.quadraticCurveTo(0, my + 2.6 + curve * 0.3, -w, my + curve * 0.5); c.closePath(); });
      ell(ctx, 0.3, my + 1, 0.9, 0.3, '#f3b0b0');
    } else ell(ctx, 0, my + 0.9, 1.7, 0.55, C.sh);
    line(ctx, C.lipsD, N ? 0.55 : 0.5, c => {
      if (m === 'smirk') { c.moveTo(-w, my); c.quadraticCurveTo(0, my + 0.5, w, my - 1); }
      else { c.moveTo(-w, my + curve); c.quadraticCurveTo(0, my - curve * 0.6 + 0.4, w, my + curve); }
    });
  }
  if (!N || o.blush) { ell(ctx, -6.2, 4.4, 1.7, 0.75, FIG.roma.blush); ell(ctx, 6.2, 4.4, 1.7, 0.75, FIG.roma.blush); }
}

function features(ctx, who, x, y, o) {
  const C = FIG[who];
  const pal = { L: C.lash, w: C.white, I: C.iris, J: C.irisLo, h: '#ffffff', s: C.sh2 };
  const e = EYES[who][o.eyes || 'open'];
  const ew = e[0].length;
  const ey = who === 'roma' ? -3 : -1;
  stamp(ctx, e, x - 2 - ew, y + ey, pal);
  stamp(ctx, e, x + 2, y + ey, pal, true);
  // брови
  const by = y + (who === 'roma' ? -6 : -4);
  const br = who === 'roma' && !o.brows ? [[0, 0], [1, 0], [2, 0], [3, 0], [4, 1]] : BROWS[o.brows || 'normal'];
  ctx.fillStyle = C.hairMid;
  for (const [i, dy] of br) { ctx.fillRect(x - 3 - i, by + dy, 1, 1); ctx.fillRect(x + 2 + i, by + dy, 1, 1); }
  // нос
  ctx.fillStyle = C.sh2;
  if (who === 'nurken') { ctx.fillRect(x + 1, y + 4, 1, 2); ctx.fillRect(x, y + 6, 2, 1); }
  else { ctx.fillRect(x + 1, y + 5, 1, 1); ctx.fillRect(x, y + 6, 2, 1); }
  // рот
  const my = y + (who === 'roma' ? 9 : 10);
  const m = o.mouth || 'neutral';
  if (m === 'open') {
    ctx.fillStyle = '#5a1e28'; ctx.fillRect(x - 1, my, 3, 2);
    ctx.fillStyle = C.lipsD; ctx.fillRect(x - 2, my, 1, 1); ctx.fillRect(x + 2, my, 1, 1);
  } else if (m === 'o') {
    ctx.fillStyle = '#5a1e28'; ctx.fillRect(x, my, 2, 2);
  } else {
    ctx.fillStyle = C.lipsD; ctx.fillRect(x - 1, my, 3, 1);
    if (m === 'smile') { ctx.fillRect(x - 2, my - 1, 1, 1); ctx.fillRect(x + 2, my - 1, 1, 1); }
    if (m === 'sad') { ctx.fillRect(x - 2, my + 1, 1, 1); ctx.fillRect(x + 2, my + 1, 1, 1); }
    if (m === 'smirk') ctx.fillRect(x + 2, my - 1, 1, 1);
    if (who === 'roma') { ctx.fillStyle = C.lips; ctx.fillRect(x - 1, my + 1, 3, 1); if (m !== 'smile') ctx.fillRect(x - 2, my, 1, 1), ctx.fillRect(x + 2, my, 1, 1); }
  }
  if (who === 'roma' || o.blush) {
    ctx.fillStyle = FIG.roma.blush;
    ctx.fillRect(x - 8, y + 4, 2, 1); ctx.fillRect(x + 7, y + 4, 2, 1);
  }
  if (o.sweat) { ctx.fillStyle = '#9fd8ff'; ctx.fillRect(x + 11, y - 9, 1, 2); ctx.fillRect(x + 10, y - 7, 2, 2); ctx.fillStyle = '#ffffff'; ctx.fillRect(x + 10, y - 7, 1, 1); }
}

// Готовый слой персонажа: векторные массы → чёткие цвета → контровой свет → обводка → лицо.
// o: { eyes, mouth, brows, lightSide, rim:{color,dx,dy}, rim2, props, clip, after }
export function figureLayer(w, h, who, x, y, o = {}) {
  const [cv, ctx] = makeCanvas(w, h);
  if (o.clip) { ctx.save(); ctx.beginPath(); o.clip(ctx); ctx.clip(); }
  if (o.behind) o.behind(ctx);
  drawFigure(ctx, who, x, y, o);
  if (o.front) o.front(ctx);
  if (o.clip) ctx.restore();
  quantize(cv, { palette: CHAR_PAL });
  const skin = [FIG[who].skin, FIG[who].sh, FIG[who].sh2, FIG[who].white, FIG[who].lips, FIG[who].blush].filter(Boolean);
  if (o.rim) rimLight(cv, o.rim.color, o.rim.dx, o.rim.dy || 0, { skip: o.rim.skinToo ? [] : skin });
  if (o.rim2) rimLight(cv, o.rim2.color, o.rim2.dx, o.rim2.dy || 0, { skip: skin });
  outlineLayer(cv, '#0b0814');
  if (!(o.scale > 1.5)) features(ctx, who, x, y, o);
  if (o.after) o.after(ctx);
  return cv;
}
