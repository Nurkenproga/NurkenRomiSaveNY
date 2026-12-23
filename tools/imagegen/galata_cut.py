# Нарезка страницы комикса «Не жертвы маркетинга» и подготовка двух фото для финала (прохожие обрезаны/размыты).
#   python3 tools/imagegen/galata_cut.py <страница.jpg>
import sys
from PIL import Image, ImageDraw, ImageFilter
import numpy as np
R, OUT = 'tools/refs/galata/', 'src/assets/comic/galata/'
page = Image.open(sys.argv[1]).convert('RGB')
her = Image.open(R + 'roma_galata.jpg').convert('RGB'); him = Image.open(R + 'nurken_galata.jpg').convert('RGB')
# настоящее фото Ромы — в зелёный экран телефона
a = np.asarray(page).astype(int); sub = np.zeros(a.shape[:2], bool); sub[1860:2035, 1262:1362] = True
g = sub & (a[..., 1] > 110) & (a[..., 1] - np.maximum(a[..., 0], a[..., 2]) > 45)
ys, xs = np.where(g); x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
w, h = x1 - x0, y1 - y0; cw = 540; ch = round(cw * h / w); shot = her.crop((330, 20, 330 + cw, 20 + ch)).resize((w, h), Image.LANCZOS)
layer = page.copy(); layer.paste(shot, (int(x0), int(y0))); page = Image.composite(layer, page, Image.fromarray((g * 255).astype('uint8')))
b = np.asarray(page).copy(); z = b[1860:2035, 1262:1362]; mx = np.maximum(z[..., 0], z[..., 2]); z[..., 1] = np.where(z[..., 1].astype(int) - mx > 6, mx, z[..., 1]); page = Image.fromarray(b) # зелёная каёмка
def cut(n, box, width=900):
    im = page.crop(box); im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS) if im.width > width else im
    im.save(f'{OUT}{n}.webp', quality=84, method=6); print(n, im.size)
cut('p1', (330, 78, 1500, 773)); cut('p2', (78, 822, 852, 1514)); cut('p3', (900, 822, 1674, 1384)); cut('p4', (78, 1564, 852, 2255)); cut('p5', (900, 1564, 1674, 2255))
# чизкейк без стола — для облачка «мечта»
c = page.crop((1218, 1388, 1420, 1504)); m = Image.new('L', c.size); d = ImageDraw.Draw(m); d.ellipse((7, 58, 196, 114), fill=255); d.polygon([(45, 49), (81, 29), (95, 19), (101, 9), (110, 8), (152, 25), (160, 34), (161, 82), (46, 92)], fill=255)
c.putalpha(m); c.save(OUT + 'cake.webp', quality=88)
# финал: она у башни и он у башни
k = her.crop((290, 20, 870, 1200)); k.resize((460, 936), Image.LANCZOS).save(OUT + 'her.webp', quality=84)
m = Image.new('L', him.size); ImageDraw.Draw(m).polygon([(200, 1090), (384, 1090), (396, 1190), (408, 1222), (372, 1262), (318, 1303), (200, 1400)], fill=255)
him = Image.composite(him.filter(ImageFilter.GaussianBlur(16)), him, m.filter(ImageFilter.GaussianBlur(3)))
him.crop((265, 140, 835, 1300)).resize((460, 936), Image.LANCZOS).save(OUT + 'him.webp', quality=84)
