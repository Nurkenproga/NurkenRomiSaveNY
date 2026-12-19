# Нарезка утверждённых листов: эмоции 3×2 → отдельные портреты; лист персонажа → фигура в полный рост (прозрачный фон).
#   python3 tools/imagegen/slice.py
import os, numpy as np
from PIL import Image, ImageDraw, ImageFilter
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
C = f'{ROOT}/src/assets/characters'
EMO = {'nurken': ['neutral', 'smile', 'laugh', 'sad', 'surprised', 'sleepy'],
       'roma': ['smile', 'laugh', 'kiss', 'worried', 'surprised', 'determined']}

def cuts(profile, n, lo, hi):
    # n-1 разрезов: самые тёмные полосы (щели между клетками) в окрестности равных долей
    L = len(profile); out = [0]
    for k in range(1, n):
        c = L * k // n; w = L // 12
        seg = profile[c - w:c + w]; out.append(c - w + int(np.argmin(seg)))
    return out + [L]

def remove_bg(im, tol=34):
    # фон — всё, что связано с краями и близко к цвету углов
    a = np.asarray(im.convert('RGB')).astype(int)
    m = Image.new('L', im.size, 0)
    rgb = im.convert('RGB')
    for seed in [(0, 0), (im.width - 1, 0), (0, im.height - 1), (im.width - 1, im.height - 1), (im.width // 2, 0)]:
        ImageDraw.floodfill(rgb, seed, (255, 0, 255), thresh=tol)
    bg = np.all(np.asarray(rgb) == [255, 0, 255], axis=-1)
    alpha = Image.fromarray(((~bg) * 255).astype('uint8')).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MaxFilter(3))
    out = im.convert('RGBA'); out.putalpha(alpha); return out

for who in EMO:
    os.makedirs(f'{C}/{who}', exist_ok=True)
    ex = Image.open(f'{C}/{who}_expressions.jpg').convert('RGB'); g = np.asarray(ex.convert('L')).astype(float)
    xs = cuts(g.mean(0), 3, 0, ex.width); ys = cuts(g.mean(1), 2, 0, ex.height)
    k = 0
    for r in range(2):
        for c in range(3):
            cell = ex.crop((xs[c] + 6, ys[r] + 6, xs[c + 1] - 6, ys[r + 1] - 6))
            cell.save(f'{C}/{who}/face_{EMO[who][k]}.jpg', quality=93); k += 1
    # фигура спереди в полный рост = 4-й объект слева на листе
    sh = Image.open(f'{C}/{who}_sheet.jpg').convert('RGB')
    cut = remove_bg(sh)
    al = np.asarray(cut)[..., 3] > 0
    cols = al.any(0); segs = []; x = 0
    while x < len(cols):
        if cols[x]:
            s = x
            while x < len(cols) and cols[x]: x += 1
            if x - s > 40: segs.append((s, x))
        x += 1
    s, e = segs[3]
    rows = np.where(al[:, s:e].any(1))[0]
    body = cut.crop((s, rows[0], e, rows[-1] + 1)); body.save(f'{C}/{who}/body_front.png')
    s, e = segs[4]; rows = np.where(al[:, s:e].any(1))[0]
    cut.crop((s, rows[0], e, rows[-1] + 1)).save(f'{C}/{who}/body_back.png')
    print(who, 'cells', xs, ys, 'segments', len(segs), 'body', body.size)
