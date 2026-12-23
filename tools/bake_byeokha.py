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
    if n == 'iris':                                                                     # 홍채를 조금 키워 흰자위를 줄인다
        for sg in (-1, 1): m = np.sign(p['P'][:, 0]) == sg; c = (p['P'][m].max(0) + p['P'][m].min(0)) / 2; p['P'][m] = c + (p['P'][m] - c) * [1.12, 1.05, 1]
    parts[n] = p

# ---- 속눈썹·쌍꺼풀·눈썹: 각진 원본 대신 매끈한 곡선 띠로 새로 만든다. 깜빡임과 표정은 원본의 가까운 점에서 옮겨 온다 ----
def spline(pts, n):
    p = np.array(pts, float); t = np.r_[0, np.cumsum(np.hypot(*np.diff(p[:, :2], axis=0).T))]; q = np.linspace(0, t[-1], n); m = np.gradient(p, t, axis=0); i = np.clip(np.searchsorted(t, q, 'right') - 1, 0, len(t) - 2)
    h = (t[i + 1] - t[i])[:, None]; u = ((q - t[i]) / (t[i + 1] - t[i]))[:, None]; return (2*u**3-3*u**2+1)*p[i] + (u**3-2*u**2+u)*h*m[i] + (3*u**2-2*u**3)*p[i+1] + (u**3-u**2)*h*m[i+1], q / t[-1]
old = parts['lash']; OP = old['P'] - H; ODD = {k: v for k, v in old['D'].items()}; brow = OP[:, 1] > .075; LP, LU, LI, LD = [], [], [], {k: [] for k in ODD}
FP = parts['face']['P'] - H; FT = FP[parts['face']['I']]; FT = FT[(FT[:, :, 2].min(1) > .02)]
def skin_z(xy):                                                                          # 얼굴 표면의 앞쪽 깊이
    out = np.full(len(xy), -1.); a, b, c = FT[:, 0], FT[:, 1], FT[:, 2]; dt = (b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (c[:, 0] - a[:, 0]) * (b[:, 1] - a[:, 1]); dt[np.abs(dt) < 1e-12] = 1e-12
    for i, (x, y) in enumerate(xy):
        v = ((x - a[:, 0]) * (c[:, 1] - a[:, 1]) - (c[:, 0] - a[:, 0]) * (y - a[:, 1])) / dt; w = ((b[:, 0] - a[:, 0]) * (y - a[:, 1]) - (x - a[:, 0]) * (b[:, 1] - a[:, 1])) / dt; k = (v >= -.001) & (w >= -.001) & (v + w <= 1.001)
        if k.any(): out[i] = (a[k, 2] + v[k] * (b[k, 2] - a[k, 2]) + w[k] * (c[k, 2] - a[k, 2])).max()
    return out
def ribbon(pts, th, tone, src, n=28, lift=.0009, side=1.):                                  # th(u): 아래쪽 선에서 위로 붙는 두께
    c, u = spline(pts, n); d = np.gradient(c, axis=0); nr = np.c_[-d[:, 1], d[:, 0]]; nr /= np.linalg.norm(nr, axis=1)[:, None]; w = np.array([th(x) for x in u])[:, None]
    for sg in (1, -1):
        b = sum(map(len, LP)); xy = np.stack([c - nr * w * (1 - side), c + nr * w * side], 1).reshape(-1, 2) * [sg, 1]; m = src & (np.sign(OP[:, 0]) == sg); S0 = OP[m]
        W = 1 / (((xy[:, None] - S0[None, :, :2]) ** 2).sum(2) + 2e-7) ** 1.2; W /= W.sum(1, keepdims=True); zz = np.maximum(W @ S0[:, 2], skin_z(xy)) + lift; zz = zz.reshape(-1, 2).max(1); zz = np.convolve(np.pad(zz, 2, 'edge'), [.1, .2, .4, .2, .1], 'valid'); LP.append(np.c_[xy, np.repeat(zz, 2)]); LU.append(np.full((n * 2, 2), .5) * [0, 1] + [tone, 0])
        for k in ODD:
            v = (W @ ODD[k][m]).reshape(-1, 2, 3).mean(1); q = c[:, 0]                       # 띠의 위아래가 함께 움직이게 하고, 원본의 각진 계단은 곡선으로 편다
            if side == .5 and n > 14: v = np.stack([np.polyval(np.polyfit(q, v[:, e], 3), q) for e in range(3)], 1)
            else: v = np.stack([np.convolve(np.pad(v[:, e], 3, 'edge'), np.array([1, 2, 3, 4, 3, 2, 1]) / 16, 'valid') for e in range(3)], 1)
            LD[k].append(np.repeat(v, 2, 0))
        for i in range(n - 1): a = b + i * 2; LI.extend([[a, a + 1, a + 2], [a + 1, a + 3, a + 2]])
tap = lambda a, b: lambda u: a * min(1, (u / b) ** .8 if u > 0 else 0) * min(1, ((1 - u) / b) ** .8 if u < 1 else 0)
lid = [(.0192, .0405), (.0215, .0453), (.0285, .0512), (.0350, .0548), (.0420, .0567), (.0495, .0570), (.0565, .0562), (.0635, .0553), (.0705, .0562), (.0785, .0605)]
ribbon(lid, lambda u: .0002 + .0052 * min(1, (u / .55)) ** .8 * (1 - max(0, (u - .72) / .28) ** 1.5), .125, ~brow, 44)
for a, b, c, t in (((.0585, .0600), (.0655, .0625), (.0725, .0668), .0026), ((.0520, .0610), (.0575, .0638), (.0630, .0676), .0019), ((.0640, .0555), (.0690, .0560), (.0765, .0572), .0022)): ribbon([a, b, c], lambda u, t=t: t * (1 - u) ** .8, .125, ~brow, 10, side=.5) # 바깥으로 뻗는 속눈썹
ribbon([(.0645, .0550), (.0630, .0490), (.0600, .0430), (.0560, .0388)], lambda u: .0019 * (1 - u) ** .7, .125, ~brow, 14, side=.5)                                                                                        # 눈꼬리 아래
ribbon([(.0560, .0385), (.0500, .0355), (.0430, .0336), (.0360, .0337), (.0300, .0355)], tap(.0008, .4), .375, ~brow, 20, side=.5)                                                                                    # 아랫눈썹 선
ribbon([(.0235, .0530), (.0300, .0585), (.0380, .0625), (.0470, .0640), (.0560, .0637), (.0640, .0622)], tap(.0010, .45), .375, ~brow, 26, side=.5)                                                                   # 쌍꺼풀
ribbon([(.0170, .0868), (.0240, .0880), (.0330, .0886), (.0430, .0878), (.0540, .0852), (.0640, .0820), (.0725, .0788)], lambda u: .0034 * min(1, (u + .05) / .18) ** .6 * (1 - u) ** .55, .625, brow, 30, lift=.0014, side=.5) # 눈썹
P = np.concatenate(LP) + H; nv = len(P); parts['lash'] = dict(P=P, N=np.tile([0., 0, 1], (nv, 1)), U=np.concatenate(LU), J=np.full((nv, 4), hi, 'u1') * np.array([1, 0, 0, 0], 'u1'), W=np.tile(np.array([255, 0, 0, 0], 'u1'), (nv, 1)), I=np.array(LI), D={k: np.concatenate(v) for k, v in LD.items()})
# 눈 감기: 원본의 close 모프가 비어 있어 직접 만든다. 윗눈꺼풀 언저리의 점을 아랫눈꺼풀 선까지 내린다
UP = spline(lid, 80)[0]; LO = spline([(.0192, .0400), (.0300, .0358), (.0420, .0338), (.0550, .0372), (.0635, .0445), (.0785, .0520)], 80)[0]
def shut(Q, lash):
    x = np.abs(Q[:, 0]); u = np.interp(x, UP[:, 0], UP[:, 1]); l = np.interp(x, LO[:, 0], LO[:, 1]); gap = np.maximum(u - l, 0); h = Q[:, 1] - u
    w = (1 - sm(.0, .013, h)) * sm(.40, .55, (Q[:, 1] - l) / np.maximum(gap, 1e-4)) * sm(.016, .0215, x) * (1 - sm(.072, .082, x)) * (Q[:, 2] > .05)
    if lash: w = np.where((h < .013) & (h > -gap * .5), np.maximum(w, 1 - sm(.0115, .0125, h)), w)
    d = np.zeros_like(Q); d[:, 1] = -gap * w; d[:, 2] = .0022 * w * np.minimum(gap / .015, 1); return d
fc = parts['face']; white = (fc['U'][:, 0] < .075) | (fc['U'][:, 0] > .925); d = shut(fc['P'] - H, False); d[white] = 0; fc['D']['close'] = d; parts['lash']['D']['close'] = shut(P - H, True)
for k in ('iris', 'spark'): parts[k]['D']['close'] = np.tile([0, 0, -.009], (len(parts[k]['P']), 1))                     # 감은 눈 사이로 비치지 않게 물러난다
im = Image.new('RGB', (64, 16)); [im.paste(c, (i * 16, 0, i * 16 + 16, 16)) for i, c in enumerate([(20, 17, 24), (142, 92, 92), (74, 78, 94), (0, 0, 0)])]; im.save(f'{OUT}/lash.webp', lossless=True)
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
tan = np.array([.875, .68, .565]); near = np.exp(-(((a - tan) ** 2).sum(2)) / .035); a = a + (np.array([.95, .885, .85]) - a) * (near * .72)[..., None] # 이마와 볼 옆의 주황빛 덜기
a = a ** np.array([1.0, .97, .86])                                                    # 조금 더 맑은 살빛
for s in (-1, 1):
    e = CX + s * .146; tint(g(e + s * .035, .262, .075, .034), (.86, .55, .55), .55); tint(g(e + s * .055, .30, .04, .02), (.9, .55, .52), .45) # 와인빛 눈두덩과 눈꼬리
m = .4085                                                                              # 입술: 가운데가 진하고 가장자리로 풀린다
lip = np.clip(1 - ((xx - CX) / .036) ** 2, 0, 1); cup = .0045 * np.exp(-((xx - CX) / .006) ** 2)
up = np.clip((yy - (m - .0125 * lip ** .8 + cup)) / .004, 0, 1) * np.clip((m + .0165 * lip ** .7 - yy) / .005, 0, 1) * (np.abs(xx - CX) < .036)
um = np.asarray(Image.fromarray((up * 255).astype('u1')).filter(ImageFilter.GaussianBlur(3))) / 255.; tint(um, (.80, .47, .53), .8)
line = np.exp(-((yy - m - .0012 * np.cos((xx - CX) * 90)) / .0016) ** 2) * lip ** .5 * (np.abs(xx - CX) < .034); tint(line, (.42, .17, .24), .8); a += (g(CX, m + .0085, .011, .0028) * .16)[..., None]
Image.fromarray((a.clip(0, 1) * 255).astype('u1')).save(f'{OUT}/face.webp', quality=92, method=6)

# ---- 눈동자: 비취색. 방사 결, 짙은 테, 아래쪽 반사광 ----
S = 1024; yy, xx = np.mgrid[0:S, 0:S] / S * 2 - 1; ang = np.arctan2(yy, xx); r = np.hypot(xx * 1.06, yy); rng = np.random.default_rng(3)
def fib(n, k): t = np.linspace(-np.pi, np.pi, n + 1); v = rng.random(n + 1); v[-1] = v[0]; return np.interp(ang, t, v) * k
mix = lambda A, B, t: A * (1 - t[..., None]) + B * t[..., None]; C = lambda h: np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)]) / 255.
v = sm(-.75, .8, yy); im = mix(C('062e2c') * np.ones((S, S, 3)), C('149067'), v); im = mix(im, C('7fe8b4'), sm(.25, .95, yy) * (1 - sm(.78, .95, r)) * .8)
fb = fib(150, 1) * .6 + fib(61, 1) * .4; im *= (.72 + .56 * sm(.2, .8, fb) * sm(.25, .5, r) + .1)[..., None]
im = mix(im, C('d8f7a8'), np.exp(-((r - .44) / .06) ** 2) * (.25 + .6 * fb) * sm(-.3, .5, yy))                  # 동공 둘레 금빛 고리
im = mix(im, C('041c1f'), sm(.8, .95, r)); im = mix(im, C('03161a'), sm(.05, -.7, yy) * .72)                   # 짙은 테와 윗눈꺼풀 그늘
pr = np.hypot(xx * 1.25, yy + .02); im = mix(im, C('021214'), 1 - sm(.27, .35, pr)); im = mix(im, C('3f9ea8'), np.exp(-((pr - .2) / .07) ** 2) * sm(0, .3, yy) * .5)
im = mix(im, np.ones(3), 1 - sm(.13, .165, np.hypot((xx + .36) * 1.1, (yy + .4) * .85))); im = mix(im, np.ones(3), (1 - sm(.055, .08, np.hypot(xx - .36, yy - .42))) * .85)
Image.fromarray((im.clip(0, 1) * 255).astype('u1')).resize((512, 512), Image.LANCZOS).save(f'{OUT}/iris.webp', quality=93, method=6)
print({k: v['v'] for k, v in meta['parts'].items()}, len(buf))
