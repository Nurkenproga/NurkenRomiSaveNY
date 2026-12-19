# Лист сравнения: слева исходные фото (референсы задания), справа последние варианты из art/drafts/<job>/.
#   python3 tools/imagegen/compare.py portrait_nurken portrait_roma  → art/drafts/compare.png
import sys, json, glob, os
from PIL import Image, ImageDraw, ImageFont
FONT = ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial Unicode.ttf', 18)
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
H, GAP = 420, 12
rows = []
for job in sys.argv[1:]:
    cfg = json.load(open(f'{ROOT}/tools/imagegen/jobs/{job}.json'))
    refs = [Image.open(f'{ROOT}/{p}').convert('RGB') for p in cfg['refs']]
    outs = sorted(glob.glob(f'{ROOT}/art/drafts/{job}/*.png') + glob.glob(f'{ROOT}/art/drafts/{job}/*.jpg') + glob.glob(f'{ROOT}/art/drafts/{job}/*.webp'))[-3:]
    gens = [Image.open(p).convert('RGB') for p in outs]
    rows.append((job, refs, gens, [os.path.basename(p) for p in outs]))
def fit(im, h): return im.resize((round(im.width * h / im.height), h), Image.Resampling.LANCZOS)
W = max(sum(fit(i, H // 2).width + GAP for i in r) + 40 + sum(fit(g, H).width + GAP for g in gg) for _, r, gg, _ in rows)
sheet = Image.new('RGB', (W, len(rows) * (H + 60) + 20), (12, 11, 34)); d = ImageDraw.Draw(sheet)
y = 20
for job, refs, gens, names in rows:
    d.text((10, y), f'{job}: исходные фото  |  варианты {", ".join(f"#{k+1}" for k in range(len(gens)))}', fill=(255, 216, 107), font=FONT)
    x, yy = 10, y + 20
    for k, r in enumerate(refs):  # фото в 2 ряда мелко
        t = fit(r, H // 2 - 4); sheet.paste(t, (x, yy + (k % 2) * (H // 2))); x += t.width + GAP if k % 2 else 0
    x += 40 if len(refs) % 2 == 0 else 40 + fit(refs[-1], H // 2).width
    for k, g in enumerate(gens):
        t = fit(g, H); sheet.paste(t, (x, yy)); d.text((x + 6, yy + 6), f'#{k+1}', fill=(255, 255, 255), font=FONT); x += t.width + GAP
    y += H + 60
os.makedirs(f'{ROOT}/art/drafts', exist_ok=True)
sheet.save(f'{ROOT}/art/drafts/compare.png'); print('art/drafts/compare.png')
