# Чиби-спрайты с ходьбой: лист 4×3 от генератора → кадры в нативной пиксельной сетке → src/assets/characters/<who>/walk.png (+ .json)
#   python3 tools/imagegen/chibi.py <who> <sheet.jpg>
# Ряды: вниз, влево, вправо, вверх. Колонки: шаг, стоит, шаг.
import sys, os, json, numpy as np
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
who, src = sys.argv[1], sys.argv[2]
SHORTEN = int(sys.argv[3]) if len(sys.argv) > 3 and sys.argv[3].isdigit() else 0  # убрать N строк корпуса/ног (Рома ниже Нуркена)
# --eyes y0:y1:x0:x1 — глаза кадра «стоит, лицом к нам» заменить глазами из кадра шага (генератор их портит)
EYES = next((tuple(map(int, v.split(':'))) for k, v in zip(sys.argv, sys.argv[1:]) if k == '--eyes'), None)
LOCAL = '--local' in sys.argv  # подгонять пиксельную сетку отдельно для каждого кадра
im = Image.open(src).convert('RGB'); a = np.asarray(im).astype(int)
r, g, b = a[..., 0], a[..., 1], a[..., 2]
m = ~((r > 150) & (b > 150) & (g < 130))
m &= ~((r - g > 60) & (b - g > 60))  # пурпурный ореол

def bands(v, minlen):
    out, i = [], 0
    while i < len(v):
        if v[i]:
            s = i
            while i < len(v) and v[i]: i += 1
            if i - s >= minlen: out.append((s, i))
        i += 1
    return out

def cell(a, ax):
    d = np.abs(np.diff(a.mean(-1), axis=ax)).sum(axis=1 - ax); d = d - d.mean()
    ac = np.correlate(d, d, 'full')[len(d) - 1:]
    return max(range(6, 40), key=lambda k: ac[k])

S = int(round((cell(a, 1) + cell(a, 0)) / 2)); print('cell', S)
rows = bands(m.sum(1) > 2, S * 4)
assert len(rows) == 4, rows
frames = []
for (y0, y1) in rows:
    cols = bands(m[y0:y1].sum(0) > 1, S * 3)
    assert len(cols) == 3, cols
    for (x0, x1) in cols: frames.append((x0, y0, x1, y1))

def phase(lo, ax):
    d = np.abs(np.diff(a.mean(-1), axis=ax)).sum(axis=1 - ax)
    return (int(np.argmax([d[o::S].sum() for o in range(S)])) + 1) % S

PX, PY = phase(0, 1), phase(0, 0)
out = []
for (x0, y0, x1, y1) in frames:
    if LOCAL:  # сетка своя у каждого кадра (у генератора она плывёт между колонками)
        sub = a[y0:y1, x0:x1].mean(-1)
        lx, ly = np.abs(np.diff(sub, axis=1)).sum(0), np.abs(np.diff(sub, axis=0)).sum(1)
        PX = x0 + (int(np.argmax([lx[o::S].sum() for o in range(S)])) + 1) % S
        PY = y0 + (int(np.argmax([ly[o::S].sum() for o in range(S)])) + 1) % S
    gx0 = PX + ((x0 - PX) // S) * S; gy0 = PY + ((y0 - PY) // S) * S
    W = int(np.ceil((x1 - gx0) / S)); H = int(np.ceil((y1 - gy0) / S))
    f = np.zeros((H, W, 4), np.uint8)
    for j in range(H):
        for i in range(W):
            ya, yb = int(gy0 + j * S + S * .3), int(gy0 + j * S + S * .7) + 1
            xa, xb = int(gx0 + i * S + S * .3), int(gx0 + i * S + S * .7) + 1
            mm = m[ya:yb, xa:xb]
            if mm.size == 0 or mm.mean() < .5: continue
            f[j, i, :3] = np.median(a[ya:yb, xa:xb][mm], axis=0); f[j, i, 3] = 255
    ys, xs = np.where(f[..., 3]); f = f[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    out.append(f)
# ореол фона: тёмно-пурпурные пиксели на краю силуэта
for f in out:
    q = f[..., :3].astype(int); A = f[..., 3] > 0
    pad = np.pad(A, 1); edge = A & ~(pad[:-2, 1:-1] & pad[2:, 1:-1] & pad[1:-1, :-2] & pad[1:-1, 2:])
    bad = edge & (q[..., 0] - q[..., 1] > 45) & (q[..., 2] - q[..., 1] > 15)
    f[bad] = 0
if SHORTEN:
    # убираем строки, которые меньше всего отличаются от соседней (по всем кадрам сразу), в зоне 45–90% высоты
    H0 = max(f.shape[0] for f in out)
    out = [np.pad(f, ((H0 - f.shape[0], 0), (0, 0), (0, 0))) for f in out]
    Wm = max(f.shape[1] for f in out); out = [np.pad(f, ((0, 0), (0, Wm - f.shape[1]), (0, 0))) for f in out]
    st = np.stack(out).astype(int)
    diff = np.abs(st[:, 1:] - st[:, :-1]).sum(axis=(0, 2, 3))
    lo, hi = int(H0 * .45), int(H0 * .9)
    drop = []
    for y in sorted(range(lo, hi), key=lambda y: diff[y - 1]):
        if all(abs(y - d) > 2 for d in drop): drop.append(y)
        if len(drop) == SHORTEN: break
    keep = [y for y in range(H0) if y not in drop]
    out = [f[keep] for f in out]
    out = [f[np.where(f[..., 3].any(1))[0].min():] for f in out]
FW = max(f.shape[1] for f in out) + 2; FH = max(f.shape[0] for f in out) + 1
sheet = np.zeros((FH * 4, FW * 3, 4), np.uint8)
for k, f in enumerate(out):
    rr, cc = divmod(k, 3); h, w = f.shape[:2]
    oy = rr * FH + FH - h; ox = cc * FW + (FW - w) // 2
    sheet[oy:oy + h, ox:ox + w] = f
# без квантования: медиана клетки уже даёт чистые цвета (квантование съедало белую футболку)
sheet[sheet[..., 3] == 0] = 0
if EYES:
    y0, y1, x0, x1 = EYES
    sheet[y0:y1, FW + x0:FW + x1] = sheet[y0:y1, x0:x1]
d = f'{ROOT}/src/assets/characters/{who}'
NAME = next((v for k, v in zip(sys.argv, sys.argv[1:]) if k == '--name'), 'walk')  # walk_hat и т.п. — наряды
Image.fromarray(sheet).save(f'{d}/{NAME}.png')
json.dump({'fw': FW, 'fh': FH, 'rows': ['down', 'left', 'right', 'up'], 'cols': 3}, open(f'{d}/{NAME}.json', 'w'))
print(who, 'frame', FW, FH)
