# 찍은 그림을 다듬어 art/ 에 넣는다. 무기는 바탕을 걷어 내고 비스듬히 놓아 새 종이 위에 올린다
import sys, glob, os
import numpy as np
from PIL import Image, ImageFilter
PAPER = (214, 203, 182)
def cut(im):  # 가장자리 색으로 바탕의 밝기 흐름을 맞추고, 그와 다른 곳만 남긴다
    a = np.asarray(im).astype(float); h, w, _ = a.shape; y, x = np.mgrid[0:h, 0:w]; x, y = x / w - .5, y / h - .5; A = np.stack([np.ones_like(x), x, y, x * x, y * y, x * y, x**4, y**4, x * x * y * y], -1).reshape(-1, 9); P = a.reshape(-1, 3); ok = np.ones(len(P), bool)
    for t in (60, 30, 16, 10): F = np.linalg.lstsq(A[ok], P[ok], rcond=None)[0]; R = np.abs(P - A @ F).max(1); ok = R < t
    m = np.clip((R.reshape(h, w) - 9) / 16, 0, 1); return Image.fromarray(np.dstack([a, m * 255]).astype('uint8'), 'RGBA')
for f in sorted(glob.glob(sys.argv[1] + '/*.png')):
    im = Image.open(f).convert('RGB'); n = os.path.basename(f)[:-4]
    if n.startswith('area.'): im.crop((0, 50, 480, 444)).resize((224, 184), Image.LANCZOS).save(f'art/{n}.webp', quality=80, method=6); continue
    if '.w' in n:
        c = cut(im); box = c.getchannel('A').filter(ImageFilter.MedianFilter(3)).point(lambda v: 255 * (v > 110)).getbbox(); x0, y0, x1, y1 = box; big = y1 - y0 < 478 and x1 - x0 < 478
        if big:
            c = c.crop((x0 - 2, y0 - 2, x1 + 2, y1 + 2)); w, h = c.size
            if min(w, h) < .5 * max(w, h):
                c = c.rotate(-45 if h > w else 45, expand=True, resample=Image.BICUBIC); w, h = c.size
            s = int(max(w, h) * 1.1); im = Image.new('RGB', (s, s), PAPER); im.paste(c, ((s - w) // 2, (s - h) // 2), c)
            q = int(s * .60); k = n.split('.')[0]  # 긴 무기는 생김새가 드러나는 쪽을 크게: 칼은 자루, 창과 지팡이는 머리
            if k in ('unhwi', 'gildong', 'taila', 'byeokha'): im = im.crop((0, s - q, q, s))
            elif k == 'hongyeon': im = im.crop((0, 0, q, q))
            elif k in ('seorin', 'ryeonga'): im = im.crop((s - q, 0, s, q))
    im.resize((168, 168) if '.' in n else (208, 208), Image.LANCZOS).save(f'art/{n}.webp', quality=82, method=6)
