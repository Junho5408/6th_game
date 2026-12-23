# 홍연의 뼈대와 가중치 함수. 원화의 A자 자세(q 좌표: 배꼽 근처가 0, 키 약 1.9) 기준
import json, re, base64, numpy as np
from scipy.spatial import cKDTree
K, FY, CZ = .92, .953, .14   # 게임 배율, 발바닥, 몸 중심
A = lambda *p: np.array(p, float)
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
bones, idx = [], {}
def quat(a, b): a, b = a / np.linalg.norm(a), b / np.linalg.norm(b); q = np.append(np.cross(a, b), 1 + a @ b); return q / np.linalg.norm(q)
def rot(q, p): u = q[:3]; return p + 2 * np.cross(u, np.cross(u, p) + q[3] * np.asarray(p))
I4 = A(0, 0, 0, 1); conj = lambda q: q * A(-1, -1, -1, 1)
def bone(name, par, p, q=None):
    P = bones[idx[par]] if par else None; p = np.asarray(p, float); q = I4 if q is None else q; idx[name] = len(bones); bones.append([name, par, p, q, p if P is None else P[4] + rot(P[3], p - P[2])])
B = lambda s: idx[s]
bone('hips', None, A(0, .03, .165)); bone('spine', 'hips', A(0, .10, .17)); bone('chest', 'spine', A(0, .24, .185)); bone('upper', 'chest', A(0, .40, .195)); bone('neck', 'upper', A(0, .60, .15)); bone('head', 'neck', A(0, .695, .145))
SLV = [('sh', [(.300, .425, .150), (.268, .30, .145), (.248, .18, .14), (.236, .06, .135)]), ('el', [(.405, .335, .160), (.368, .19, .15), (.335, .05, .14), (.310, -.09, .13)]), ('el', [(.492, .245, .165), (.468, .07, .15), (.445, -.11, .14), (.425, -.29, .13)])]
# 손은 운휘 모델(VRoid, CC0)의 손을 원화 자세로 돌려 쓴다
def hero(path, part):
    s = open(path).read(); M = json.loads(re.search(r'META ?= ?(\{.*?\});?\n', s, re.S).group(1)); R = base64.b64decode(re.search(r'DATA ?= ?[\'"`](.*?)[\'"`]', s, re.S).group(1)); p = M['parts'][part]; o, V = p['o'], p['v']
    return M, np.frombuffer(R, '<i2', V * 3, o[0]).reshape(-1, 3) / 16000, np.frombuffer(R, 'i1', V * 3, o[1]).reshape(-1, 3) / 127, np.frombuffer(R, '<i2', V * 2, o[2]).reshape(-1, 2) / 8000, np.frombuffer(R, 'u1', V * 4, o[3]).reshape(-1, 4), np.frombuffer(R, 'u1', V * 4, o[4]).reshape(-1, 4) / 255, np.frombuffer(R, '<u2', p['i'], o[5]).reshape(-1, 3).astype(int)
import os; HM = hero(os.path.join(os.path.dirname(__file__), '../../model/heroine.js'), 'skin'); HB_ = {b[0]: A(*b[2:]) for b in HM[0]['bones']}; HK = 1.08
def hshape1(p, W0, s): q = p - W0; x = abs(q[0]); k = max(x - .062, 0) * .14; return W0 + A(q[0] + s * k, q[1], q[2] * (1 - .13 * ss(.0, .03, x)))
Q3 = {}
def handpos(P, S): return ARM[S][2] + rot(conj(Q3[S]), (P - HB_['wr' + S]) * HK)
ARM = {}
for S, s in (('L', 1), ('R', -1)):
    m = A(s, 1, 1); X = A(s, 0, 0); sh, el, wr, tip = A(.160, .560, .145) * m, A(.330, .412, .155) * m, A(.505, .258, .175) * m, A(.60, .13, .20) * m; ARM[S] = sh, el, wr
    q1, q2, q3 = quat(el - sh, X), quat(wr - el, X), quat(tip - wr, X); Q3[S] = q3
    bone('cl' + S, 'upper', A(.03, .56, .165) * m); bone('sh' + S, 'cl' + S, sh, q1); bone('el' + S, 'sh' + S, el, q2); bone('wr' + S, 'el' + S, wr, q3)
    for F in ('Thumb', 'Index', 'Middle', 'Ring', 'Little'):
        for k in range(3): bone(f'{F}{k}{S}', f'wr{S}' if k == 0 else f'{F}{k-1}{S}', handpos(hshape1(HB_[f'{F}{k}{S}'], HB_['wr' + S], s), S), q3)
    bone('hp' + S, 'hips', A(.103, -.02, .182) * m); bone('kn' + S, 'hp' + S, A(.114, -.44, .124) * m); bone('an' + S, 'kn' + S, A(.113, -.855, .095) * m)
    for c, (p, P) in enumerate(SLV):
        for k in range(4): bone(f'sleeve{c}{k}{S}', p + S if k == 0 else f'sleeve{c}{k-1}{S}', A(*P[k]) * m, q1 if p == 'sh' else q2)
# 겉치마 단면: 타원. 옷과 뼈가 같은 식을 쓴다
SY = [.36, .28, .20, .10, 0, -.12, -.30, -.49, -.69, -.92]; SW = [.104, .134, .156, .188, .214, .240, .290, .362, .455, .575]; SD = [.114, .136, .148, .160, .172, .188, .218, .262, .318, .385]; SZ = [.189, .184, .175, .165, .158, .152, .145, .138, .130, .122]
def ev(y, tab, Y=SY): Y, tab = np.asarray(Y, float), np.asarray(tab, float); o = np.argsort(Y); return np.interp(np.asarray(y, float), Y[o], tab[o])
def coat(y, a, k=1.): return np.stack([ev(y, SW) * k * np.sin(a), y, ev(y, SZ) + ev(y, SD) * k * np.cos(a)], -1)
NC, LV = 12, [.05, -.12, -.30, -.49, -.69, -.90]; TH = np.arange(NC) / NC * 2 * np.pi
for c in range(NC):
    for k, y in enumerate(LV): bone(f'skirt{c}_{k}', 'hips' if k == 0 else f'skirt{c}_{k-1}', coat(np.array(y), TH[c], .96))
HY = [.64, .53, .41, .29, .17, .05, -.08]; HZ = [.03, -.01, -.035, -.045, -.05, -.05, -.05]; HX = [[-.12, -.17, -.20, -.21, -.20, -.18, -.16], [-.06, -.09, -.105, -.11, -.10, -.09, -.08], [0] * 7]; HX += [[-a for a in HX[1]], [-a for a in HX[0]]]; HP = np.zeros((5, 7, 3))
for c in range(5):
    for k in range(7): HP[c, k] = (HX[c][k], HY[k], HZ[k] + (.04 if c in (0, 4) else 0) * (k > 0)); bone(f'hair{c}_{k}', 'head' if k == 0 else f'hair{c}_{k-1}', HP[c, k])
# 머리 장식 술, 가슴 앞 머리 가닥
NB = len(bones); Z = lambda P: np.zeros((len(P), NB), 'f4')
def add(w, r, c, val): np.add.at(w, (r, c), val)
def trunkw(P):
    w = Z(P); y = P[:, 1]; r = np.arange(len(P)); Y = [.06, .12, .27, .42, .625, .700]; nm = ['hips', 'spine', 'chest', 'upper', 'neck', 'head']; wd = [0, .05, .07, .07, .035, .022]; cum = [np.ones(len(P))] + [ss(Y[i] - wd[i], Y[i] + wd[i], y) for i in range(1, 6)]
    for i in range(6): w[:, B(nm[i])] += cum[i] * (1 - (cum[i + 1] if i < 5 else 0))
    return w
SB = np.array([[B(f'skirt{c}_{k}') for k in range(len(LV) - 1)] for c in range(NC)])
def skirtw(P, lo=.0, hi=.10):
    w = trunkw(P); y = P[:, 1]; s0 = 1 - ss(lo, hi, y); w *= (1 - s0)[:, None]; r = np.arange(len(P)); a = (np.arctan2(P[:, 0] / ev(y, SW), (P[:, 2] - ev(y, SZ)) / ev(y, SD)) % (2 * np.pi)) / (2 * np.pi) * NC; c0 = np.floor(a).astype(int) % NC; fr = ss(0, 1, a - np.floor(a)); t = np.interp(-y, -np.array(LV), np.arange(6))
    for c, g in ((c0, 1 - fr), ((c0 + 1) % NC, fr)):
        i = np.clip(np.floor(t + .5).astype(int), 0, 5); b = ss(-.5, .5, t - i); add(w, r, SB[c, np.clip(i - 1, 0, 4)], s0 * g * (1 - b)); add(w, r, SB[c, np.clip(i, 0, 4)], s0 * g * b)
    return w
def legw(P):
    w = Z(P); y = P[:, 1]; kn, an = 1 - ss(-.50, -.38, y), 1 - ss(-.885, -.825, y)
    for s, S in enumerate('LR'): m = (P[:, 0] < 0) == s; w[m, B('hp' + S)] = (1 - kn)[m]; w[m, B('kn' + S)] = (kn * (1 - an))[m]; w[m, B('an' + S)] = an[m]
    return w
HBn = np.array([[B(f'hair{c}_{k}') for k in range(6)] for c in range(5)]); hx = np.array([[np.interp(k, range(7), HP[c, :, 0]) for c in range(5)] for k in np.linspace(0, 6, 61)])
def hairw(P):
    w = Z(P); t = np.interp(-P[:, 1], -np.asarray(HY), np.arange(7)); g = np.stack([np.interp(t, np.linspace(0, 6, 61), hx[:, c]) for c in range(5)], 1); pos = np.array([np.interp(a, b, range(5)) for a, b in zip(P[:, 0], g)]); c0 = np.minimum(np.floor(pos).astype(int), 3); fr = ss(0, 1, pos - c0); top = ss(.60, .68, P[:, 1]); r = np.arange(len(P)); w[:, B('head')] = top
    for c, g in ((c0, 1 - fr), (c0 + 1, fr)):
        i = np.clip(np.floor(t + .5).astype(int), 0, 6); b = ss(-.5, .5, t - i); add(w, r, HBn[c, np.clip(i - 1, 0, 5)], (1 - top) * g * (1 - b)); add(w, r, HBn[c, np.clip(i, 0, 5)], (1 - top) * g * b)
    return w
def shoulderw(P, w):  # 어깨 둘레를 쇄골과 위팔로 부드럽게 넘긴다
    ax = abs(P[:, 0]); k = ss(.085, .185, ax) * ss(.44, .53, P[:, 1]); w *= (1 - k)[:, None]
    for s, S in enumerate('LR'): m = (P[:, 0] < 0) == s; t = ss(.125, .195, ax[m]); w[m, B('upper')] += (k[m] * (1 - t) * .45); w[m, B('cl' + S)] += k[m] * (1 - t) * .55; w[m, B('sh' + S)] += k[m] * t
    return w
def armw(P, S, cloth=True):
    m = A(1 if S == 'L' else -1, 1, 1); w = Z(P); r = np.arange(len(P)); sh, el, wr = ARM[S]; a1, a2 = el - sh, wr - el; L1, L2 = np.linalg.norm(a1), np.linalg.norm(a2); Q = [[A(*p) * m for p in c[1]] for c in SLV]
    lines = [[sh + a1 * .10, A(.185, .33, .145) * m, A(.200, .16, .14) * m, A(.225, .04, .135) * m]] + Q; G = np.array(lines)[:, :, :2]; U, T = np.meshgrid(np.linspace(0, 3, 121), np.linspace(0, 3, 121), indexing='ij')
    a, b = np.minimum(U.astype(int), 2), np.minimum(T.astype(int), 2); fu, ft = (U - a)[..., None], (T - b)[..., None]; g = ((G[a, b] * (1 - fu) + G[a + 1, b] * fu) * (1 - ft) + (G[a, b + 1] * (1 - fu) + G[a + 1, b + 1] * fu) * ft).reshape(-1, 2); _, j = cKDTree(g).query(P[:, :2]); uu, tt = U.ravel()[j], T.ravel()[j]
    t1 = ss(.12, .195, abs(P[:, 0])); g2 = ((P - el) @ a2) / L2; dr = (ss(.10, .55, tt) * np.maximum(ss(.15, .8, uu), ss(.5, 1.4, tt))) if cloth else np.zeros(len(P)); elb = ss(-.05, .05, g2); ar = 1 - dr; shw = 1 - elb
    w[:, B('sh' + S)] += ar * shw * t1; w[:, B('upper')] += ar * shw * (1 - t1) * .45; w[:, B('cl' + S)] += ar * shw * (1 - t1) * .55; w[:, B('el' + S)] += ar * elb
    SBn = np.array([[B(f'sleeve{c}{k}{S}') for k in range(3)] for c in range(3)]); uc = np.clip(uu - 1, 0, 2); c0 = np.minimum(np.floor(uc).astype(int), 1); fr = ss(0, 1, uc - c0)
    for c, gg in ((c0, 1 - fr), (c0 + 1, fr)): i = np.clip(np.floor(tt + .5).astype(int), 0, 3); b = ss(-.5, .5, tt - i); k = dr * gg; add(w, r, SBn[c, np.clip(i - 1, 0, 2)], k * (1 - b)); add(w, r, SBn[c, np.clip(i, 0, 2)], k * b)
    return w
def pack(w):
    o = np.argsort(-w, 1)[:, :4]; ww = np.take_along_axis(w, o, 1); ww[ww < .012] = 0; ww /= ww.sum(1, keepdims=True); iw = np.floor(ww * 255 + 1e-4).astype(int); iw[:, 0] += 255 - iw.sum(1); o[iw == 0] = 0; return o, iw
tr = lambda p: (np.asarray(p) + A(0, FY, -CZ)) * K
def save(out, parts):  # parts: 이름 → (점, 법선, uv, 가중치, 면)
    raw, M = b'', {}
    for k, (v, n, uv, w, f) in parts.items():
        o, iw = pack(w); off = []; assert len(v) < 65536
        for b in (np.round(tr(v) * 16000).astype('<i2').tobytes(), np.round(n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9) * 127).astype('i1').tobytes(), np.round(uv * 8000).astype('<i2').tobytes(), o.astype('u1').tobytes(), iw.astype('u1').tobytes(), f.astype('<u2').tobytes()): raw += b'\0' * (-len(raw) % 4); off.append(len(raw)); raw += b
        M[k] = {'v': len(v), 'i': int(f.size), 'o': off}
    r5 = lambda a: [round(float(t), 5) for t in a]; meta = {'bones': [[b[0], idx[b[1]] if b[1] else -1, *r5(tr(b[4]))] for b in bones], 'bind': [[*r5(tr(b[2])), *r5(b[3])] for b in bones], 'parts': M}
    open(out, 'w').write('// tools/hongyeon/build.py가 만든 파일\nexport const META = ' + json.dumps(meta, separators=(',', ':')) + ';\nexport const DATA = "' + base64.b64encode(raw).decode() + '";\n'); print({k: (p['v'], p['i'] // 3) for k, p in M.items()}, len(raw) // 1024, 'KB')
