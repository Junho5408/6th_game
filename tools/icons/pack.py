# 찍은 그림을 다듬어 art/ 에 넣는다. 무기는 여백을 잘라 크게, 가늘고 긴 것은 비스듬히 놓는다
import sys, glob, os
import numpy as np
from PIL import Image
def box(im, bg):
    d = np.abs(np.asarray(im).astype(int) - bg).max(2) > 34; y, x = np.where(d); return x.min(), y.min(), x.max(), y.max()
for f in sorted(glob.glob(sys.argv[1] + '/*.png')):
    im = Image.open(f).convert('RGB'); n = os.path.basename(f)[:-4]
    if '.w' in n:
        bg = np.asarray(im)[14, 240].astype(int); x0, y0, x1, y1 = box(im, bg)
        if y1 - y0 < 478 and x1 - x0 < 478:
            c = im.crop((x0 - 3, y0 - 3, x1 + 4, y1 + 4)); w, h = c.size
            if min(w, h) < .5 * max(w, h): c = c.rotate(-45 if h > w else 45, expand=True, resample=Image.BICUBIC, fillcolor=tuple(int(v) for v in bg)); w, h = c.size
            s = int(max(w, h) * 1.12); im = Image.new('RGB', (s, s), tuple(int(v) for v in bg)); im.paste(c, ((s - w) // 2, (s - h) // 2))
    im.resize((168, 168) if '.' in n else (208, 208), Image.LANCZOS).save(f'art/{n}.webp', quality=82, method=6)
