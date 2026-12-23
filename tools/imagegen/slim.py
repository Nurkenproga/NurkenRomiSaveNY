# Подгонка наряда Ромы: свитер у́же и короче, ножки длиннее, подбородок виден (голова — из утверждённого walk.png).
#   python3 tools/imagegen/slim.py <лист из chibi.py> <walk.png с той же сеткой> <куда.png>
import sys, numpy as np
from PIL import Image
src, base, dst = sys.argv[1:4]
FW, FH = 25, 38
A = np.asarray(Image.open(src).convert('RGBA')).copy(); B = np.asarray(Image.open(base).convert('RGBA'))
CHIN = 19          # до этой строки — голова
TOP, HEM = 23, 30  # строки корпуса, которые сужаем (с локтей до подола)
def narrow(row, cuts):  # убрать столбцы внутри корпуса, края сдвинуть к центру
    l, r = cuts; out = np.zeros_like(row); mid = row[l + 1:r]; out[l + 1:r] = mid
    out[1:l + 1] = row[:l]; out[r:FW - 1] = row[r + 1:]; return out
out = np.zeros_like(A)
for rr in range(4):
    for cc in range(3):
        f = A[rr * FH:(rr + 1) * FH, cc * FW:(cc + 1) * FW].copy(); b = B[rr * FH:(rr + 1) * FH, cc * FW:(cc + 1) * FW]
        if rr in (0, 3):
            for y in range(TOP, HEM + 1): f[y] = narrow(f[y], (8, 16))
        if rr == 0:  # подбородок вместо верхней строки воротника
            skin = [x for x in range(8, 16) if b[CHIN, x, 3] and b[CHIN, x, 0] > 200]
            for x in skin: f[CHIN, x] = b[CHIN, x]
        best = min(((dx, dy) for dx in (-1, 0, 1) for dy in (-1, 0, 1)), key=lambda d: np.abs(np.roll(b, d[::-1], (0, 1))[2:18].astype(int) - f[2:18]).sum())
        head = np.roll(b, best[::-1], (0, 1)); f[:19 if rr < 3 else 22] = head[:19 if rr < 3 else 22]  # голова — утверждённая, волосы не мигают
        out[rr * FH:(rr + 1) * FH, cc * FW:(cc + 1) * FW] = f

# --- перекраска ткани: круглый ворот, узор только на груди (кокетка), ниже — гладко, с тенью по бокам ---
RED, DARK, LITE, CREAM, NECK = (174, 44, 54), (126, 30, 46), (196, 62, 68), (246, 224, 186), (226, 150, 114)
def kind(p):
    r, g, b, a = map(int, p)
    if a == 0: return '.'
    if r + g + b < 190: return '#'
    if r > 225 and g > 140 and b < g - 25 and b < 178: return 's'
    if r > 170 and g > 100: return 'c'
    if r > 110 and g < 72: return 'R'
    return 'h'
def cell(rr, cc): return out[rr * FH:(rr + 1) * FH, cc * FW:(cc + 1) * FW]
def put(f, x, y, c): f[y, x] = (*c, 255)
for cc in range(3):  # лицом
    f = cell(0, cc); k = [[kind(f[y, x]) for x in range(FW)] for y in range(FH)]; o = (0, -1, 1)[cc]
    hem = 29 if cc != 1 else 30
    for y in range(20, hem + 1):
        for x in range(8 + max(o, 0), 18 + min(o, 0)):
            if k[y][x] not in 'cRs': continue
            if y == hem: c = CREAM if x % 2 else (214, 184, 150)
            elif y in (22, 23): c = CREAM if (x + y) % 2 else RED
            else: c = RED
            put(f, x, y, c)
        if y >= 25 and y < hem:  # талия: тень по бокам
            xs = [x for x in range(7, 19) if k[y][x] in 'cRs']; xs = [x for x in xs if 8 + max(o, 0) <= x < 18 + min(o, 0)]
            for x in (xs[:1] + xs[-1:]): put(f, x, y, DARK)
            for x in xs[2:4]: put(f, x, y, LITE)
    m = 12 + (1 if o == 1 else 0) - (1 if cc == 1 else 0)
    for x in range(m - 2, m + 2): put(f, x, 20, NECK); put(f, x, 21, CREAM)
    put(f, m - 3, 20, CREAM); put(f, m + 2, 20, CREAM)
    for a, b in ((-1, 0), (1, 0), (-1, 1), (0, 1), (1, 1), (0, 2)): put(f, m + a, 25 + b, CREAM)  # сердечко
    for y in range(22, 28):
        for x in range(7, 19):
            r, g, bb = map(int, f[y, x, :3])
            if f[y, x, 3] and 165 < r < 226 and 95 < g < 180 and tuple(f[y, x, :3]) != CREAM: put(f, x, y, DARK)
    for y in range(22, 27):  # рукава без розовых пятен
        for x in list(range(2, 8)) + list(range(17, 23)):
            if k[y][x] == 'c' and k[y + 1][x] not in 's' and y < 25: put(f, x, y, RED)
for cc in range(3):  # в профиль: узор только на груди; вправо — зеркало
    f = cell(1, cc); k = [[kind(f[y, x]) for x in range(FW)] for y in range(FH)]
    for y in range(20, 29):
        for x in range(6 if cc == 1 else 7, 18):
            if k[y][x] not in 'cR' or (y >= 25 and cc == 2 and x < 10) or (y >= 26 and x > 14): continue
            put(f, x, y, CREAM if y in (22, 23) and (x + y) % 2 and x < 15 else RED)
    out[2 * FH:3 * FH, cc * FW:(cc + 1) * FW] = f[:, ::-1]
for cc in range(3):  # со спины — только чище красный
    f = cell(3, cc)
    for y in range(20, 28):
        for x in range(FW):
            if kind(f[y, x]) == 'R': put(f, x, y, RED if 8 < x < 16 else (158, 40, 50))
Image.fromarray(out).save(dst)
