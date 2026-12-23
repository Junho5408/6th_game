#!/usr/bin/env python3
"""벽하: 운휘의 몸(CC0) + Taila(Partaevil, CC BY 4.0)의 얼굴 메시·표정을 고쳐 한 모델로 묶고, 얼굴·눈동자 텍스처를 새로 그린다.
사용법: python3 tools/bake_byeokha.py   (저장소 루트에서 실행. numpy, pillow 필요)"""
import re, json, base64
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
OUT = 'model/byeokha'
def load(f):
    s = open(f).read(); return json.loads(re.search(r'META = (\{.*?\});\n', s).group(1)), base64.b64decode(re.search(r'DATA = "(.*?)"', s).group(1))
def part(M, D, n):
    p = M['parts'][n]; v = p['v']; g = lambda t, c, o: np.frombuffer(D, t, v * c, o).reshape(-1, c)
    return dict(P=g('<i2', 3, p['o'][0]) / 16000, N=g('i1', 3, p['o'][1]) / 127, U=g('<i2', 2, p['o'][2]) / 8000, J=g('u1', 4, p['o'][3]).copy(), W=g('u1', 4, p['o'][4]).copy(), I=np.frombuffer(D, '<u2', p['i'], p['o'][5]).reshape(-1, 3), D={k: g('<i2', 3, o) / 160000 for k, o in p.get('d', {}).items()})
HM, HD = load('model/heroine.js'); TM, TD = load('model/taila/taila.js')
keep = [i for i, b in enumerate(HM['bones']) if not b[0].startswith('hair')]; new = {o: n for n, o in enumerate(keep)}; bones = [[b[0], new.get(b[1], -1), *b[2:]] for b in (HM['bones'][i] for i in keep)]  # 머리카락 뼈는 쓰지 않는다
RE = np.full(256, next(new[i] for i in keep if HM['bones'][i][0] == 'head'), 'u1'); RE[keep] = [new[i] for i in keep]
H = np.array(next(b for b in bones if b[0] == 'head')[2:]); hi = [b[0] for b in bones].index('head'); T0 = np.array(next(b for b in TM['bones'] if b[0] == 'head')[2:])

# ---- 얼굴: 눈은 가늘고 눈꼬리는 올라가게, 얼굴은 갸름하게 ----
EYE = np.array([.05, 1.4735 + .0, .07]); iris = part(TM, TD, 'iris'); L = iris['P'][iris['P'][:, 0] > 0]; EYE = L.mean(0); print('eye', EYE, 'head', T0)
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def shape(P):
    q = P.copy(); s = np.where(P[:, 0] >= 0, 1, -1); x = np.abs(P[:, 0]); dy = P[:, 1] - EYE[1]; front = sm(.0, .035, P[:, 2] - T0[2])
    w = (1 - sm(.014, .04, np.abs(dy))) * front; q[:, 1] -= dy * .17 * w                                      # 눈 높이를 줄이고
    q[:, 1] += (x - EYE[0]) * .16 * w * sm(-.012, .02, x - EYE[0] + .012)                                      # 눈꼬리를 든다
    lo = sm(.0, .075, EYE[1] - P[:, 1]); q[:, 0] = s * x * (1 - .075 * lo * front); q[:, 1] -= .006 * lo * front # 턱선은 갸름하고 살짝 길게
    return (q - T0) * np.array([.9, .945, .93]) + H + np.array([0, -.004, .004])
parts = {}
for n in ('face', 'iris', 'spark', 'lash'):
    p = part(TM, TD, n); B = shape(p['P']); D = {k: shape(p['P'] + d) - B for k, d in p['D'].items()}
    p['P'] = B; p['D'] = D; p['J'][:] = 0; p['W'][:] = 0; p['J'][:, 0] = hi; p['W'][:, 0] = 255
    if n == 'face': keep = ~((B[:, 1] < H[1] - .012) & (B[:, 2] < H[2] + .03)); p['I'] = p['I'][keep[p['I']].any(1)]
    parts[n] = p
for n in ('robe', 'legs', 'skin'): parts[n] = part(HM, HD, n); parts[n]['J'] = RE[parts[n]['J']]
print('face y', parts['face']['P'][:, 1].min(), parts['face']['P'][:, 1].max(), 'z', parts['face']['P'][:, 2].max(), 'eye out', shape(EYE[None])[0] - H)

buf = bytearray(); meta = {'bones': bones, 'parts': {}}
def put(a):
    while len(buf) % 4: buf.append(0)
    o = len(buf); buf.extend(a.tobytes()); return o
for k, p in parts.items():
    m = {'v': len(p['P']), 'i': int(p['I'].size), 'o': [put(np.round(p['P'] * 16000).astype('<i2')), put(np.round(p['N'] * 127).astype('i1')), put(np.round(p['U'] * 8000).astype('<i2')), put(p['J']), put(p['W']), put(p['I'].astype('<u2'))]}
    if p['D']: m['d'] = {j: put(np.round(x * 160000).clip(-32767, 32767).astype('<i2')) for j, x in p['D'].items()}
    meta['parts'][k] = m
open(f'{OUT}/byeokha.js', 'w').write('// tools/bake_byeokha.py가 만든 파일입니다. 직접 고치지 마세요. 얼굴 원작: "Taila" by Partaevil (CC BY 4.0), 변형함. 몸: CC0\nexport const META = ' + json.dumps(meta, separators=(',', ':')) + ';\nexport const DATA = "' + base64.b64encode(bytes(buf)).decode() + '";\n')

# ---- 얼굴 텍스처: 입술, 눈화장, 홍조를 덧그린다 ----
S = 2048; f = Image.open('model/taila/face.webp').convert('RGB').resize((S, S), Image.LANCZOS); a = np.asarray(f).astype(float) / 255
yy, xx = np.mgrid[0:S, 0:S] / S; g = lambda cx, cy, rx, ry, p=1.: np.exp(-(((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2) ** p)
def tint(m, c, k): global a; a = a * (1 - (m * k)[..., None]) + a * np.array(c) * (m * k)[..., None]
CX = .5035
a = a ** np.array([1.0, .97, .93])                                                    # 조금 더 맑은 살빛
for s in (-1, 1):
    e = CX + s * .146; tint(g(e + s * .035, .262, .075, .034), (.86, .55, .55), .55); tint(g(e + s * .055, .30, .04, .02), (.9, .55, .52), .45) # 와인빛 눈두덩과 눈꼬리
m = .4085                                                                              # 입술: 가운데가 진하고 가장자리로 풀린다
lip = np.clip(1 - ((xx - CX) / .036) ** 2, 0, 1); cup = .0045 * np.exp(-((xx - CX) / .006) ** 2)
up = np.clip((yy - (m - .0125 * lip ** .8 + cup)) / .004, 0, 1) * np.clip((m + .0165 * lip ** .7 - yy) / .005, 0, 1) * (np.abs(xx - CX) < .036)
um = np.asarray(Image.fromarray((up * 255).astype('u1')).filter(ImageFilter.GaussianBlur(3))) / 255.; tint(um, (.86, .42, .44), .85)
line = np.exp(-((yy - m - .0012 * np.cos((xx - CX) * 90)) / .0016) ** 2) * lip ** .5 * (np.abs(xx - CX) < .034); tint(line, (.45, .2, .22), .75); a += (g(CX, m + .0085, .011, .0028) * .16)[..., None]
Image.fromarray((a.clip(0, 1) * 255).astype('u1')).save(f'{OUT}/face.webp', quality=92, method=6)

# ---- 눈동자: 비취색. 방사 결, 짙은 테, 아래쪽 반사광 ----
S = 1024; yy, xx = np.mgrid[0:S, 0:S] / S * 2 - 1; ang = np.arctan2(yy, xx); r = np.hypot(xx * 1.06, yy); rng = np.random.default_rng(3)
def fib(n, k): t = np.linspace(-np.pi, np.pi, n + 1); v = rng.random(n + 1); v[-1] = v[0]; return np.interp(ang, t, v) * k
mix = lambda A, B, t: A * (1 - t[..., None]) + B * t[..., None]; C = lambda h: np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)]) / 255.
v = sm(-.75, .8, yy); im = mix(C('0a3f3a') * np.ones((S, S, 3)), C('27b48c'), v); im = mix(im, C('b9ffd9'), sm(.25, .95, yy) * (1 - sm(.78, .95, r)) * .8)
fb = fib(150, 1) * .6 + fib(61, 1) * .4; im *= (.72 + .56 * sm(.2, .8, fb) * sm(.25, .5, r) + .1)[..., None]
im = mix(im, C('d8f7a8'), np.exp(-((r - .44) / .06) ** 2) * (.25 + .6 * fb) * sm(-.3, .5, yy))                  # 동공 둘레 금빛 고리
im = mix(im, C('041c1f'), sm(.8, .95, r)); im = mix(im, C('03161a'), sm(.05, -.7, yy) * .72)                   # 짙은 테와 윗눈꺼풀 그늘
pr = np.hypot(xx * 1.25, yy + .02); im = mix(im, C('021214'), 1 - sm(.27, .35, pr)); im = mix(im, C('3f9ea8'), np.exp(-((pr - .2) / .07) ** 2) * sm(0, .3, yy) * .5)
im = mix(im, np.ones(3), 1 - sm(.13, .165, np.hypot((xx + .36) * 1.1, (yy + .4) * .85))); im = mix(im, np.ones(3), (1 - sm(.055, .08, np.hypot(xx - .36, yy - .42))) * .85)
Image.fromarray((im.clip(0, 1) * 255).astype('u1')).resize((512, 512), Image.LANCZOS).save(f'{OUT}/iris.webp', quality=93, method=6)
print({k: v['v'] for k, v in meta['parts'].items()}, len(buf))
