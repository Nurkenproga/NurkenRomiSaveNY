// Чиби-герои с ходьбой — общий модуль для комнаты и мини-игр.
// Листы: src/assets/characters/<who>/walk.png (+ walk.json), 4 ряда (вниз, влево, вправо, вверх) × 3 кадра (шаг, стоит, шаг).
// Пересборка листов: python3 tools/imagegen/chibi.py <who> <sheet.jpg>
// все листы-наряды: <who>/walk.png, <who>/walk_hat.png …
const URLS = import.meta.glob('../assets/characters/*/walk*.png', { eager: true, import: 'default' });
const METAS = import.meta.glob('../assets/characters/*/walk*.json', { eager: true, import: 'default' });

const DIRS = { down: 0, left: 1, right: 2, up: 3 };
const CYCLE = [0, 1, 2, 1];

function load(url, meta) { const img = new Image(); img.src = url; return { img, ...meta }; }
const ALL = {}; // ALL[who][id]
for (const path in URLS) {
  const [, who, id] = path.match(/characters\/(\w+)\/(walk\w*)\.png$/);
  const meta = METAS[path.replace('.png', '.json')];
  if (meta) (ALL[who] ||= {})[id] = load(URLS[path], meta);
}
export const SHEETS = { nurken: ALL.nurken.walk, roma: ALL.roma.walk };
export const hasLook = (who, id) => !!ALL[who]?.[id];
// надеть наряд (если лист есть)
export function setLook(who, id) { SHEETS[who] = ALL[who]?.[id] || ALL[who].walk; }

// Нарисовать кадр: (x, y) — точка между ступнями.
export function drawHero(ctx, who, dir = 'down', frame = 1, x = 0, y = 0, scale = 1) {
  const s = SHEETS[who];
  if (!s.img.complete || !s.img.naturalWidth) return;
  const r = DIRS[dir] ?? 0, c = frame % 3;
  const w = s.fw * scale, h = s.fh * scale;
  ctx.drawImage(s.img, c * s.fw, r * s.fh, s.fw, s.fh, Math.round(x - w / 2), Math.round(y - h), w, h);
}

// Бродилка: сам выбирает точку, идёт, стоит, иногда смотрит на ёлку.
export function createWalker(who, { x, y, minX, maxX, scale = 1, speed = 14, seed = 1, lookAt = null }) {
  let rnd = seed;
  const R = () => ((rnd = (rnd * 1664525 + 1013904223) >>> 0) / 4294967296);
  const st = { who, x, y, dir: 'down', tx: x, wait: 1 + R() * 2, t: 0, walking: false };
  return {
    st,
    // follow: другой бродилка — идём рядом с ним на расстоянии gap
    update(dt, follow = null, gap = 34) {
      st.t += dt;
      if (follow) {
        const d = follow.st.x + gap - st.x, step = speed * 1.15 * dt;
        if (Math.abs(d) > 2) { st.walking = true; st.x += Math.sign(d) * Math.min(step, Math.abs(d)); st.dir = d < 0 ? 'left' : 'right'; }
        else { st.walking = false; st.dir = follow.st.walking ? follow.st.dir : follow.st.dir === 'up' ? 'up' : 'down'; }
        return;
      }
      if (st.walking) {
        const d = st.tx - st.x, step = speed * dt;
        if (Math.abs(d) <= step) { st.x = st.tx; st.walking = false; st.wait = 1.5 + R() * 3; st.dir = lookAt && R() < 0.4 ? 'up' : 'down'; }
        else { st.x += Math.sign(d) * step; st.dir = d < 0 ? 'left' : 'right'; }
      } else if ((st.wait -= dt) <= 0) {
        st.tx = minX + R() * (maxX - minX);
        if (Math.abs(st.tx - st.x) < 4) st.wait = 1 + R() * 2; else st.walking = true;
      }
    },
    draw(ctx) {
      const f = st.walking ? CYCLE[Math.floor(st.t * 7) % 4] : 1;
      drawHero(ctx, who, st.dir, f, st.x, st.y, scale);
    }
  };
}
