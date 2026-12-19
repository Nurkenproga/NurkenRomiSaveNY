# Ассеты комнаты из сгенерированных черновиков: ключ по пурпурному фону → нативная пиксельная сетка → PNG.
#   python3 tools/imagegen/room_assets.py <tree.jpg> <sprites.jpg>
import sys, os, json, numpy as np
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
C = f'{ROOT}/src/assets/characters'; S = f'{ROOT}/src/assets/room'; os.makedirs(S, exist_ok=True)

def key(im):
    a = np.asarray(im.convert('RGB')).astype(int)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    bg = (r > 170) & (b > 170) & (g < 120) & (np.abs(r - b) < 90)
    return a, ~bg

def bbox(m):
    ys, xs = np.where(m); return xs.min(), ys.min(), xs.max() + 1, ys.max() + 1

def grid_size(a, m):
    # размер «арт-пикселя»: при каком шаге клетки самые однородные
    best = None
    g = a.mean(-1)
    for s in np.arange(8, 34, 0.5):
        h = int(g.shape[0] // s); w = int(g.shape[1] // s)
        if h < 10: continue
        errs = []
        for off in (0, s / 2):
            ys = (np.arange(h) * s + off).astype(int); xs = (np.arange(w) * s).astype(int)
            ys = ys[ys + int(s) < g.shape[0]]; xs = xs[xs + int(s) < g.shape[1]]
            e = np.mean([np.std(g[y + 2:y + int(s) - 2, x + 2:x + int(s) - 2]) for y in ys[::3] for x in xs[::3] if m[y + int(s) // 2, x + int(s) // 2]])
            errs.append(e)
        e = min(errs) + 0.15 * s  # лёгкий штраф за крупный шаг
        if best is None or e < best[0]: best = (e, s)
    return best[1]

def phase(a, s, ax):
    d = np.abs(np.diff(a.mean(-1), axis=ax)).sum(axis=1 - ax)
    return int(np.argmax([d[o::s].sum() for o in range(s)])) + 1  # граница клетки → начало следующей

def to_grid(a, m, s):
    s = int(s); px0, py0 = phase(a, s, 1) % s, phase(a, s, 0) % s
    x0, y0, x1, y1 = bbox(m)
    x0 = px0 + ((x0 - px0) // s) * s; y0 = py0 + ((y0 - py0) // s) * s
    W = int(np.ceil((x1 - x0) / s)); H = int(np.ceil((y1 - y0) / s))
    out = np.zeros((H, W, 4), np.uint8)
    for j in range(H):
        for i in range(W):
            ya, yb = int(y0 + j * s + s * .3), int(y0 + j * s + s * .7) + 1
            xa, xb = int(x0 + i * s + s * .3), int(x0 + i * s + s * .7) + 1
            mm = m[ya:yb, xa:xb]
            if mm.mean() < .5: continue
            out[j, i, :3] = np.median(a[ya:yb, xa:xb][mm], axis=0); out[j, i, 3] = 255
    return out

def palette(arr, n):
    rgb = Image.fromarray(arr[..., :3]).quantize(colors=n, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert('RGB')
    arr = arr.copy(); arr[..., :3] = np.asarray(rgb); return arr

tree_src, spr_src = sys.argv[1], sys.argv[2]
# --- герои: делим по пустому столбцу между фигурами ---
a, m = key(Image.open(spr_src))
cols = m.sum(0) > 3
xs = np.where(cols)[0]; gaps = np.where(np.diff(xs) > 10)[0]
cut = (xs[gaps[0]] + xs[gaps[0] + 1]) // 2
s = 16  # измерено автокорреляцией (см. историю); grid_size() — запасной вариант
for who, (l, r) in {'nurken': (0, cut), 'roma': (cut, a.shape[1])}.items():
    mm = m.copy(); mm[:, :l] = False; mm[:, r:] = False
    g = to_grid(a, mm, s)
    ys, xs = np.where(g[..., 3] > 0); g = g[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    out = palette(g, 32)
    Image.fromarray(out).save(f'{C}/{who}/room.png'); print(who, out.shape[:2])
# --- ёлка: уменьшаем до высоты сцены ---
TH = 240
im = Image.open(tree_src).convert('RGB'); a, m = key(im)
x0, y0, x1, y1 = bbox(m); crop = im.crop((x0, y0, x1, y1)); mk = Image.fromarray((m[y0:y1, x0:x1] * 255).astype('uint8'))
TW = round(crop.width * TH / crop.height)
sm = np.asarray(crop.resize((TW, TH), Image.Resampling.BOX)); al = np.asarray(mk.resize((TW, TH), Image.Resampling.BOX)) > 140
smi = sm.astype(int); fringe = (smi[..., 0] - smi[..., 1] > 25) & (smi[..., 2] - smi[..., 1] > 25)
al = al & ~fringe  # пурпурный ореол от фона
out = np.zeros((TH, TW, 4), np.uint8); out[..., :3] = sm; out[..., 3] = al * 255
out = palette(out, 36)
q = out[..., :3].astype(int); pur = (q[..., 0] - q[..., 1] > 25) & (q[..., 2] - q[..., 1] > 25)
out[pur & ~(np.arange(TH)[:, None] > TH * 0.9)] = [0, 0, 0, 0]  # остатки ореола
pad = np.pad(al, 1); ring = (pad[:-2, 1:-1] | pad[2:, 1:-1] | pad[1:-1, :-2] | pad[1:-1, 2:]) & ~al
out = np.pad(out, ((1, 1), (1, 1), (0, 0))); out[np.pad(ring, 1)] = [8, 18, 14, 255]
Image.fromarray(out).save(f'{S}/tree.png')
# ширина хвои по строкам (для игрушек и гирлянды) и низ хвои
A = out[..., 3] > 0; rgbv = out[..., :3].astype(int)
green = (rgbv[..., 1] >= rgbv[..., 0]) & A
cx = None; edges = []; foliage = 0
mid = out.shape[1] // 2
for y in range(out.shape[0]):
    row = np.where(green[y])[0]
    if len(row) > 12 and len(row) > 0.3 * (row.max() - row.min() + 1): foliage = y
    if len(row) == 0: edges.append(0); continue
    edges.append(int(max(0, min(mid - row.min(), row.max() - mid) - 1)))
json.dump({'w': out.shape[1], 'h': out.shape[0], 'cx': mid, 'foliage': foliage, 'edges': edges}, open(f'{S}/tree.json', 'w'))
print('tree', out.shape[:2], 'foliage to', foliage)
