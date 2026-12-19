# Игровые спрайты для комнаты из утверждённых фигур (body_front.png): уменьшение → палитра → обводка.
#   python3 tools/imagegen/sprites.py
import os, numpy as np
from PIL import Image, ImageFilter
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
C = f'{ROOT}/src/assets/characters'
HEIGHT = {'nurken': 140, 'roma': 122}   # Нуркен на голову выше
for who, H in HEIGHT.items():
    im = Image.open(f'{C}/{who}/body_front.png').convert('RGBA')
    W = round(im.width * H / im.height)
    # уменьшаем через промежуточный ×2 для чёткости
    big = im.resize((W * 2, H * 2), Image.Resampling.LANCZOS).filter(ImageFilter.UnsharpMask(1.2, 80, 2))
    sm = big.resize((W, H), Image.Resampling.BOX)
    a = np.asarray(sm).copy()
    alpha = a[..., 3] > 110
    rgb = Image.fromarray(a[..., :3]).quantize(colors=40, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert('RGB')
    out = np.zeros((H, W, 4), np.uint8); out[..., :3] = np.asarray(rgb); out[..., 3] = alpha * 255
    # обводка снаружи силуэта
    pad = np.pad(alpha, 1)
    ring = (pad[:-2, 1:-1] | pad[2:, 1:-1] | pad[1:-1, :-2] | pad[1:-1, 2:]) & ~alpha
    out = np.pad(out, ((1, 1), (1, 1), (0, 0))); ring = np.pad(ring, 1)
    out[ring] = [10, 8, 20, 255]
    Image.fromarray(out).save(f'{C}/{who}/room.png')
    print(who, out.shape)
