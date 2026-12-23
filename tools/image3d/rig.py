# 뼈대 넣기: low2.npz(6만 4천 면 메시), k.npy(부위 이름표)를 읽어 뼈와 가중치를 계산하고 게임용 모듈로 저장한다
# 쓰는 법: python rig.py <작업 폴더> <저장할 .js>
import sys, json, base64, numpy as np
from scipy.sparse import coo_matrix, diags
W, OUT = sys.argv[1], sys.argv[2]; K, FY, CZ = .92, .953, .14   # 배율, 발바닥, 몸 중심
d = np.load(W + '/low2.npz'); v, f, uv, n = d['v'], d['f'].astype(int), d['uv'], d['n']; kind = np.load(W + '/k.npy')
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
A = lambda *p: np.array(p, float)
bones = []  # 이름, 부모, 묶는 자리, 곧게 펴는 회전(팔), 기준(T) 자리
idx = {}
def quat(a, b):
    a, b = a / np.linalg.norm(a), b / np.linalg.norm(b); q = np.append(np.cross(a, b), 1 + a @ b); return q / np.linalg.norm(q)
def rot(q, p): u = q[:3]; return p + 2 * np.cross(u, np.cross(u, p) + q[3] * p)
I = A(0, 0, 0, 1)
def bone(name, par, p, q=None):
    P = bones[idx[par]] if par else None; p = np.asarray(p, float); q = I if q is None else q
    t = p if P is None else P[4] + rot(P[3], p - P[2]); idx[name] = len(bones); bones.append([name, par, p, q, t])
bone('hips', None, A(0, .03, .165)); bone('spine', 'hips', A(0, .10, .17)); bone('chest', 'spine', A(0, .24, .185)); bone('upper', 'chest', A(0, .40, .195)); bone('neck', 'upper', A(0, .60, .15)); bone('head', 'neck', A(0, .695, .145))
FT = {'Thumb': [(.525, .205, .222), (.530, .168, .243), (.536, .135, .254), (.540, .105, .262)], 'Index': [(.590, .165, .222), (.605, .138, .229), (.616, .114, .234), (.625, .093, .238)], 'Middle': [(.590, .155, .205), (.611, .122, .208), (.624, .098, .210), (.635, .073, .212)], 'Ring': [(.578, .150, .186), (.592, .122, .187), (.603, .102, .187), (.610, .083, .187)], 'Little': [(.560, .150, .166), (.570, .120, .163), (.576, .098, .160), (.581, .075, .158)]}
SLV = [('sh', [(.300, .425, .150), (.268, .30, .145), (.248, .18, .14), (.236, .06, .135)]), ('el', [(.405, .335, .160), (.368, .19, .15), (.335, .05, .14), (.310, -.09, .13)]), ('el', [(.492, .245, .165), (.468, .07, .15), (.445, -.11, .14), (.425, -.29, .13)])]
for S, s in (('L', 1), ('R', -1)):
    m = A(s, 1, 1); X = A(s, 0, 0); sh, el, wr, tip = A(.160, .560, .145) * m, A(.330, .412, .155) * m, A(.505, .258, .175) * m, A(.60, .13, .20) * m
    q1, q2, q3 = quat(el - sh, X), quat(wr - el, X), quat(tip - wr, X)
    bone('cl' + S, 'upper', A(.03, .56, .165) * m); bone('sh' + S, 'cl' + S, sh, q1); bone('el' + S, 'sh' + S, el, q2); bone('wr' + S, 'el' + S, wr, q3)
    for F, P in FT.items():
        for k in range(3): bone(f'{F}{k}{S}', f'wr{S}' if k == 0 else f'{F}{k-1}{S}', A(*P[k]) * m, q3)
    bone('hp' + S, 'hips', A(.103, -.02, .182) * m); bone('kn' + S, 'hp' + S, A(.114, -.44, .124) * m); bone('an' + S, 'kn' + S, A(.113, -.855, .095) * m)
    for c, (p, P) in enumerate(SLV):
        for k in range(4): bone(f'sleeve{c}{k}{S}', p + S if k == 0 else f'sleeve{c}{k-1}{S}', A(*P[k]) * m, q1 if p == 'sh' else q2)
# 같은 자리의 점을 하나로
u, inv = np.unique(np.round(v * 1e5).astype('i8'), axis=0, return_inverse=True); inv = inv.ravel(); N = len(u); first = np.zeros(N, int); first[inv] = np.arange(len(v)); q = v[first]; F = inv[f]
kd = np.zeros(N, int); kd[inv] = kind; x, y, z = q.T; ax = abs(x); sg = np.where(x >= 0, 0, 1)
# ---- 부위 나누기
gap = np.interp(y, [-.30, -.28, -.2, -.12, -.04, .04, .1, .18, .24, .28, .32, .36, .40, .44, .48, .62], [.37, .36, .312, .276, .248, .228, .205, .19, .177, .166, .152, .142, .138, .134, .130, .130])
zl = np.interp(y, [-.13, -.12, 0, .1, .2, .3, .62, .68], [-9, -.055, -.012, .02, .045, .08, .078, .1]); zl = np.where((ax > .18) & (y > .565), np.maximum(zl, .108), zl)
hair = (y > -.16) & (y < .70) & ((kd == 1) | (z < zl - .004)) & (z < zl + .03)
arm = ~hair & (ax > gap) & (y > -.34) & (y < .70) & (z > .03) & ~((y > .60) & (ax < .13))
ly = [-.96, -.85, -.75, -.6, -.5, -.4, -.3, -.2, -.1, -.03]; cx = np.interp(y, ly, [.113, .113, .112, .119, .117, .113, .10, .1035, .1045, .11]); cz = np.interp(y, ly, [.15, .131, .126, .119, .119, .13, .161, .178, .184, .19])
rx = np.interp(y, ly, [.058, .05, .045, .053, .058, .056, .054, .063, .078, .092]); rz = np.interp(y, ly, [.2, .13, .05, .053, .063, .063, .060, .078, .096, .105])
leg = ~hair & ~arm & (y < -.06) & (((ax - cx) / rx) ** 2 + ((z - cz) / rz) ** 2 < np.interp(y, [-.3, -.1], [1, .85]))
skirt = ~hair & ~arm & ~leg & (y < .08)
trunk = ~hair & ~arm & ~leg
# ---- 치마 뼈: 겉옷과 속치마를 한 고리로 함께 움직인다
NC, LV = 12, [.05, -.12, -.30, -.49, -.69, -.90]; th = np.arctan2(x, z - .15); TH = np.arange(NC) / NC * 2 * np.pi
rad = np.hypot(x, z - .15); SK = np.zeros((NC, len(LV), 3))
for c in range(NC):
    r0 = []
    for l in LV:
        dd = abs((th - TH[c] + np.pi) % (2 * np.pi) - np.pi) < .3; m = skirt & dd & (abs(y - min(max(l, -.70), .03)) < .05); r0.append(np.percentile(rad[m], 60) if m.sum() > 4 else np.nan)
    r0 = np.array(r0); ok = ~np.isnan(r0); r0 = np.interp(range(len(LV)), np.where(ok)[0], r0[ok]); r0 = np.maximum.accumulate(r0) * .96
    SK[c] = np.stack([np.sin(TH[c]) * r0, LV, .15 + np.cos(TH[c]) * r0], 1)
    for k in range(len(LV)): bone(f'skirt{c}_{k}', 'hips' if k == 0 else f'skirt{c}_{k-1}', SK[c, k])
# ---- 뒷머리 뼈: 머리통에서 다섯 가닥
HY = [.64, .53, .41, .29, .17, .05, -.08]; HZ = [.03, -.03, -.085, -.12, -.12, -.10, -.09]; HX = [[-.13, -.21, -.255, -.25, -.22, -.20, -.18], [-.07, -.105, -.125, -.125, -.11, -.10, -.09], [0] * 7]; HX += [[-a for a in HX[1]], [-a for a in HX[0]]]; HP = np.zeros((5, 7, 3))
for c in range(5):
    for k in range(7): HP[c, k] = (HX[c][k], HY[k], HZ[k] + (.05 if c in (0, 4) else 0) * (k > 0)); bone(f'hair{c}_{k}', 'head' if k == 0 else f'hair{c}_{k-1}', HP[c, k])
w = np.zeros((N, len(bones)), 'f4'); B = lambda s: idx[s]
def chain(m, names, t):  # t: 마디 번호(실수). 마디 둘레에서 부드럽게 섞는다
    i = np.clip(np.floor(t + .5).astype(int), 0, len(names)); a = ss(-.5, .5, t - i)   # i번째 관절 둘레
    lo, hi = np.clip(i - 1, 0, len(names) - 1), np.clip(i, 0, len(names) - 1); nm = np.array([B(s) for s in names]); return [(nm[lo], 1 - a), (nm[hi], a)]
def put(rows, cols, val): np.add.at(w, (rows, cols), val)
def along(P, m):  # 높이로 마디 번호를 구한다 (P는 위에서 아래로)
    return np.interp(-y[m], -np.asarray(P), np.arange(len(P)))
# 몸통
r = np.where(trunk)[0]; yy = y[r]; Y = [.06, .12, .27, .42, .625, .700]; nm = ['hips', 'spine', 'chest', 'upper', 'neck', 'head']; wd = [0, .05, .07, .07, .035, .022]; cum = [np.ones(len(r))] + [ss(Y[i] - wd[i], Y[i] + wd[i], yy) for i in range(1, 6)]
sk = 1 - ss(.0, .075, yy)
for i in range(6): put(r, B(nm[i]), cum[i] * (1 - (cum[i + 1] if i < 5 else 0)) * (1 - sk))
# 치마
r = np.where(trunk & (y < .08))[0]; s0 = 1 - ss(.0, .075, y[r]); a = (th[r] % (2 * np.pi)) / (2 * np.pi) * NC; c0 = np.floor(a).astype(int) % NC; fr = ss(0, 1, a - np.floor(a)); t = along(LV, r)
SB = np.array([[B(f'skirt{c}_{k}') for k in range(len(LV) - 1)] for c in range(NC)])
for c, g in ((c0, 1 - fr), ((c0 + 1) % NC, fr)):
    i = np.clip(np.floor(t + .5).astype(int), 0, 5); b = ss(-.5, .5, t - i); put(r, SB[c, np.clip(i - 1, 0, 4)], s0 * g * (1 - b)); put(r, SB[c, np.clip(i, 0, 4)], s0 * g * b)
# 다리
r = np.where(leg)[0]; kn, an = 1 - ss(-.50, -.38, y[r]), 1 - ss(-.885, -.825, y[r])
for s, S in enumerate('LR'):
    m = sg[r] == s; put(r[m], B('hp' + S), (1 - kn)[m]); put(r[m], B('kn' + S), (kn * (1 - an))[m]); put(r[m], B('an' + S), an[m])
# 머리카락
r = np.where(hair)[0]; t = along(HY, r); hx = np.array([[np.interp(k, range(7), HP[c, :, 0]) for c in range(5)] for k in np.linspace(0, 6, 61)]); g = np.stack([np.interp(t, np.linspace(0, 6, 61), hx[:, c]) for c in range(5)], 1); pos = np.array([np.interp(a, b, range(5)) for a, b in zip(x[r], g)]); c0 = np.minimum(np.floor(pos).astype(int), 3); fr = ss(0, 1, pos - c0); HB = np.array([[B(f'hair{c}_{k}') for k in range(6)] for c in range(5)]); top = ss(.60, .68, y[r])
put(r, B('head'), top)
for c, g in ((c0, 1 - fr), (c0 + 1, fr)):
    i = np.clip(np.floor(t + .5).astype(int), 0, 6); b = ss(-.5, .5, t - i); put(r, HB[c, np.clip(i - 1, 0, 5)], (1 - top) * g * (1 - b)); put(r, HB[c, np.clip(i, 0, 5)], (1 - top) * g * b)
# 앞으로 내려온 옆머리는 머리를 따르다 가슴에서 멎는다
fl = trunk & ((kd == 1) | (kd == 5)) & (y > .5) & (y < .76); r = np.where(fl)[0]; w[r] = 0; a = ss(.56, .68, y[r]); put(r, B('head'), a); put(r, B('upper'), 1 - a)
# 팔, 소매, 손
for s, S in enumerate('LR'):
    m = A(1 - 2 * s, 1, 1); r = np.where(arm & (sg == s))[0]; P = q[r]; sh, el, wr = (bones[B(j + S)][2] for j in ('sh', 'el', 'wr')); ax1 = el - sh; L1 = np.linalg.norm(ax1); ax2 = wr - el; L2 = np.linalg.norm(ax2)
    # 팔 축 위의 자리와, 소매가 처진 깊이
    fan = []; Q = [[A(*p) * m for p in c[1]] for c in SLV]
    lines = [[sh + (el - sh) * .10, A(.185, .33, .145) * m, A(.200, .16, .14) * m, A(.225, .04, .135) * m]] + Q   # 겨드랑이쪽 선 + 소매 세 줄
    G = np.array(lines)[:, :, :2]; U, T = np.meshgrid(np.linspace(0, 3, 121), np.linspace(0, 3, 121), indexing='ij')
    def bil(U, T): a, b = np.minimum(U.astype(int), 2), np.minimum(T.astype(int), 2); fu, ft = (U - a)[..., None], (T - b)[..., None]; return (G[a, b] * (1 - fu) + G[a + 1, b] * fu) * (1 - ft) + (G[a, b + 1] * (1 - fu) + G[a + 1, b + 1] * fu) * ft
    from scipy.spatial import cKDTree
    g = bil(U, T).reshape(-1, 2); _, j = cKDTree(g).query(P[:, :2]); uu, tt = U.ravel()[j], T.ravel()[j]
    e = ((P - sh) @ ax1) / L1; t1 = ss(.0, .055, ax[r] - .125 - .10 * np.clip(.56 - y[r], 0, 1) * 0); g2 = ((P - el) @ ax2) / L2
    drape = ss(.10, .55, tt) * ss(.15, .8, uu)            # 팔에서 떨어진 천만 소매 뼈를 따른다
    elb = ss(-.05, .05, g2); shw = 1 - elb
    hand = (kd[r] == 2) & ~((ax[r] < .519) & (z[r] < .152)) & (((P - wr) @ (ax2 / L2)) > -.035); hw = np.where(hand, ss(-.03, .012, (P - wr) @ (ax2 / L2)), 0); drape = np.where(hand, 0, drape); ar = (1 - drape) * (1 - hw)
    put(r, B('sh' + S), ar * shw * t1); put(r, B('upper'), ar * shw * (1 - t1) * .55); put(r, B('cl' + S), ar * shw * (1 - t1) * .45); put(r, B('el' + S), ar * elb)
    SBn = np.array([[B(f'sleeve{c}{k}{S}') for k in range(3)] for c in range(3)]); uc = np.clip(uu - 1, 0, 2); c0 = np.minimum(np.floor(uc).astype(int), 1); fr = ss(0, 1, uc - c0); near = 1 - ss(0, 1, uu)
    for c, gg in ((c0, 1 - fr), (c0 + 1, fr)):
        i = np.clip(np.floor(tt + .5).astype(int), 0, 3); b = ss(-.5, .5, tt - i); k = drape * gg; put(r, SBn[c, np.clip(i - 1, 0, 2)], k * (1 - b)); put(r, SBn[c, np.clip(i, 0, 2)], k * b)
    h = np.where(hand)[0]; best = np.full(len(h), 9.); sel = [None] * len(h)
    names = list(FT); D = []
    for Fn in names:
        pl = [A(*p) * m for p in FT[Fn]]; dist = np.full(len(h), 9.); par = np.zeros(len(h))
        for k in range(3):
            a, b = pl[k], pl[k + 1]; ab = b - a; tl = ((P[h] - a) @ ab) / (ab @ ab); tc = np.clip(tl, 0 if k else -1, 1 if k < 2 else 1.5); dd = np.linalg.norm(P[h] - a - tc[:, None] * ab, axis=1); mm = dd < dist; dist[mm] = dd[mm]; par[mm] = k + tc[mm]
        D.append((dist, par))
    dist = np.array([a for a, _ in D]); par = np.array([b for _, b in D]); bf = dist.argmin(0); pr = par[bf, range(len(h))]; fw = ss(-.25, .25, pr) * (hw[h] > .99)
    put(r[h], B('wr' + S), hw[h] * (1 - fw)); FB = np.array([[B(f'{Fn}{k}{S}') for k in range(3)] for Fn in names]); i = np.clip(np.floor(pr + .5).astype(int), 1, 2); b = ss(-.3, .3, pr - i); put(r[h], FB[bf, i - 1], hw[h] * fw * (1 - b)); put(r[h], FB[bf, i], hw[h] * fw * b)
# ---- 서로 다른 부위를 잇는 면은 끊는다 (소매와 몸, 머리와 옷이 달라붙어 늘어나지 않게)
part = np.select([hair, arm, leg], [1, 2, 3], 0); pf = part[F]; fy = y[F].mean(1); mix = pf.max(1) != pf.min(1); has = lambda k: (pf == k).any(1)
bad = mix & ((has(2) & has(1)) | (has(2) & has(3)) | (has(1) & has(3)) | (has(2) & has(0) & (fy < .47)) | (has(1) & has(0) & (fy < .60)) | (has(3) & has(0) & (fy < -.075))); seam = bad & (fy > -.12); keep = (f[seam], F[seam]); f, F = f[~bad], F[~bad]; print('끊은 면', bad.sum())
from scipy.sparse.csgraph import connected_components
_, lab = connected_components(coo_matrix((np.ones(len(F) * 2), (np.r_[F[:, 0], F[:, 1]], np.r_[F[:, 1], F[:, 2]])), (N, N)), directed=False); crumb = (np.bincount(lab[F[:, 0]], minlength=lab.max() + 1)[lab[F[:, 0]]] < 45) & (kd[F] != 2).all(1) & (y[F].mean(1) < .78); f, F = f[~crumb], F[~crumb]; print('버린 부스러기', crumb.sum())
print('빈 점', (w.sum(1) < .01).sum(), '부위', hair.sum(), arm.sum(), leg.sum(), trunk.sum())
# ---- 이음매를 고르게: 어깨 둘레는 많이, 나머지는 조금
e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); G = coo_matrix((np.ones(len(e) * 2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (N, N)).tocsr(); G.data[:] = 1; deg = np.asarray(G.sum(1)).ravel(); G = diags(1 / np.maximum(deg, 1)) @ G
fing = np.zeros(N, bool); fing[(kd == 2)] = 1; sho = ss(.09, .13, ax) * (1 - ss(.24, .30, ax)) * ss(.38, .46, y) * (y < .68)
for it in range(14): k = np.maximum(.5 * sho, .35 if it < 3 else 0) * ~fing * ~leg * (deg > 0); w += (G @ w - w) * k[:, None].astype('f4')
o = np.argsort(-w, 1)[:, :4]; ww = np.take_along_axis(w, o, 1); ww[ww < .012] = 0; ww /= ww.sum(1, keepdims=True); iw = np.floor(ww * 255).astype(int); iw[:, 0] += 255 - iw.sum(1); o[iw == 0] = 0
# ---- 옷 안쪽과 겉옷에 가린 속치마는 원화에 없는 곳이라 얼룩진다. 어두운 안감 색으로 덮는다
import trimesh, cv2
M = trimesh.Trimesh(q, F, process=False); fn, fc = M.face_normals, M.triangles_center; pf = part[F]; rr = np.stack([fc[:, 0], fc[:, 2] - .15], 1); R = np.linalg.norm(rr, axis=1); out = (fn[:, [0, 2]] * rr).sum(1) / R; an = abs(np.arctan2(rr[:, 0], rr[:, 1]))
isc = (pf == 0).all(1) & (fc[:, 1] < .02); isa = (pf == 2).all(1) & (kd[F] != 2).all(1); fth = np.arctan2(rr[:, 0], rr[:, 1]); fyy = fc[:, 1]
# 같은 방향·높이에서 가장 바깥 겹이 겉옷이다. 앞이 트인 곳(opening)은 속치마가 바깥이다
si = np.where(isc)[0]; pc = np.stack([np.cos(fth[si]) * .5, np.sin(fth[si]) * .5, fyy[si] * 2], 1); nb = cKDTree(pc).query_ball_point(pc, .07); mx = np.full(len(F), 9.); mx[si] = [np.percentile(R[si[k]], 96) for k in nb]
opening = np.interp(fyy, [-.9, -.7, -.45, -.3, -.15, .02], [1.15, 1.0, .84, .70, .46, .20]); coat = isc & (an > opening - .10) & (R > mx - np.interp(fyy, [-.7, -.3, 0], [.10, .045, .022])); under = isc & ~coat
L, ri, ti = M.ray.intersects_location(fc + fn * .002, fn, multiple_hits=False); dist = np.full(len(F), 9.); dist[ri] = np.linalg.norm(L - fc[ri], axis=1); hp = np.full(len(F), -1); hp[ri] = pf[ti].max(1)
lin = np.zeros(len(F), int); lin[coat & (out < -.1)] = 1; lin[under & ((out < 0) | (an > opening + .05))] = 2; lin[isa & (dist < .13) & (hp == 2)] = 1; lin[(pf == 3).all(1) & (fyy > -.70)] = 2
T = cv2.imread(W + '/tex.png'); H4 = T.shape[0]; pt = np.round((uv * H4 - .5)[f] * 16).astype('i4')
red = np.zeros(T.shape[:2], 'u1')  # 겉옷과 소매, 옆구리: 살색으로 번진 곳을 다홍으로 되돌린다
for i in np.where((abs(fn[:, 2]) < .45) & (coat | isa | ((pf == 0).all(1) & (fyy < .52) & (abs(fc[:, 0]) > .085) & ~under)))[0]: cv2.fillConvexPoly(red, pt[i], 1, cv2.LINE_8, 4)
t = T.astype('f4'); mxc = t.max(2); pink = np.clip((np.minimum(t[:, :, 1], t[:, :, 0] * 1.12) / np.maximum(t[:, :, 2], 1) - .42) / .16, 0, 1) * np.clip((mxc - 62) / 30, 0, 1) * red; pink = cv2.GaussianBlur(pink, (0, 0), 1.5)[..., None] * (red[..., None] > 0); l = t.mean(2, keepdims=True) / 255
T = np.clip(t * (1 - pink) + np.array([36, 30, 118], 'f4') * (.62 + .45 * l) * pink, 0, 255).astype('u1')
chk = np.zeros(T.shape[:2], 'u1'); fk = (kd[F] == 3).all(1) & (fyy > .672) & (fyy < .795) & (abs(fc[:, 0]) < .068) & (fc[:, 2] > .12) & ((abs(fc[:, 0]) > .024) | (fyy < .718)) & ~((fyy > .775) & (abs(fc[:, 0]) < .073) & (fn[:, 2] > .2))  # 볼과 턱선: 머리카락 색이 번진 곳을 살색으로
for i in np.where(fk)[0]: cv2.fillConvexPoly(chk, pt[i], 1, cv2.LINE_8, 4)
t = T.astype('f4'); dk = np.clip((205 - t[:, :, 1]) / 22, 0, 1) * chk; dk = cv2.GaussianBlur(cv2.dilate(dk, np.ones((5, 5))), (0, 0), 3)[..., None] * (chk[..., None] > 0); T = (t * (1 - dk) + np.array([204, 210, 234], 'f4') * dk).astype('u1')
for i in np.where(lin > 0)[0]: cv2.fillConvexPoly(T, pt[i], (30, 22, 62) if lin[i] == 1 else (25, 21, 23), cv2.LINE_8, 4)
use = np.zeros(T.shape[:2], 'u1')
for q4 in pt: cv2.fillConvexPoly(use, q4, 1, cv2.LINE_8, 4)
from scipy import ndimage as nd
j = nd.distance_transform_edt(use[::2, ::2] == 0, return_distances=False, return_indices=True); T = np.where(use[..., None] > 0, T, np.repeat(np.repeat(T[::2, ::2][j[0], j[1]], 2, 0), 2, 1))  # 조각 둘레의 여백도 새 색으로
cv2.imwrite(OUT.rsplit('/', 1)[0] + '/tex.webp', T, [cv2.IMWRITE_WEBP_QUALITY, 88]); print('안감', np.bincount(lin), '겉옷', coat.sum(), '속치마', under.sum())
cu = np.where(coat & (lin == 0) & (fyy < -.1) & (fyy > -.3))[0]; cc = np.array([T[tuple(np.minimum((uv[f[i]].mean(0) * H4).astype(int), H4 - 1)[::-1])] for i in cu], 'f4'); RED = uv[f[cu[np.linalg.norm(cc - A(30, 24, 118), axis=1).argmin()]]].mean(0)
hide = (out < -.25) & (fyy < -.03) & ((coat & (an > opening + .10) & (fyy > -.68)) | (under & (fyy > -.66))); f, F = f[~hide], F[~hide]  # 안쪽 겹은 버리고 바깥 겹의 뒷면을 안감으로 쓴다
# 끊은 자리에 구멍이 나지 않게 몸 쪽에 한 장 남긴다
add, kf = {}, []; trees = {k: (np.where(part == k)[0], cKDTree(q[part == k])) for k in (0, 2, 3)}
for tri, un in zip(*keep):  # (소매 밑면이 몸 쪽 조각이 되면 뒤집는다)
    K1 = {part[i] for i in un}
    for k in ([0] if 0 in K1 else sorted(K1 - {1})[:1]):  # 몸이 있으면 몸에, 없으면 소매에
        kf.append([(c if part[i] == k else add.setdefault((c, k), len(v) + len(add))) for c, i in zip(tri, un)])
kf = np.array(kf); own = np.array([trees[k][0][trees[k][1].query(q[inv[c]])[1]] for c, k in add], int)
src = np.array([c for c, _ in add], int); v, uv, n, inv = np.r_[v, v[src]], np.r_[uv, uv[src]], np.r_[n, n[src]], np.r_[inv, own]; f = np.r_[f, kf]; n_kf = len(kf);
kf = np.array([t for t in kf if not (.02 < v[t][:, 1].mean() < .28 and (part[inv[t]] == 0).all())]); f = f[:len(f) - n_kf]; f = np.r_[f, kf]; flat = np.array([(part[inv[t]] == 0).all() and v[t][:, 1].mean() < .47 for t in kf]); fc2 = kf[flat].ravel(); base = len(v); v, uv, n, inv = np.r_[v, v[fc2]], np.r_[uv, np.tile(RED, (len(fc2), 1))], np.r_[n, n[fc2]], np.r_[inv, inv[fc2]]; kn = np.cross(v[fc2[1::3]] - v[fc2[::3]], v[fc2[2::3]] - v[fc2[::3]]); turn = kn[:, 0] * np.sign(v[fc2[::3], 0]) < 0; new = base + np.arange(len(fc2)).reshape(-1, 3); new[turn] = new[turn][:, ::-1]; n[new[turn].ravel()] *= -1; f = np.r_[f[:len(f) - len(kf)], kf[~flat], new]; print('덧댄 면', len(kf), '점', len(src))
# 소매가 붙어 있던 골반 옆 구멍: 둘레 옷 면을 이어 붉은 천을 한 겹 받친다
from scipy.interpolate import griddata
from scipy.ndimage import gaussian_filter
for sd in (1, -1):
    m = np.where((part == 0) & (x * sd > .13) & (y > -.12) & (y < .40) & (z > -.03) & (z < .36) & (np.abs(x) < gap + .012))[0]; YY, ZZ = np.meshgrid(np.linspace(.03, .24, 22), np.linspace(.12, .265, 16), indexing='ij')
    cell = np.round(np.stack([y[m], z[m]], 1) / .012).astype(int); _, ci = np.unique(cell, axis=0, return_inverse=True); ci = ci.ravel(); top = np.full(ci.max() + 1, 0.); np.maximum.at(top, ci, x[m] * sd); m = m[x[m] * sd > top[ci] - .004]   # 가장 바깥 면만
    XX = griddata(q[m][:, 1:], x[m] * sd, (YY, ZZ), 'linear'); XX = np.where(np.isnan(XX), griddata(q[m][:, 1:], x[m] * sd, (YY, ZZ), 'nearest'), XX); XX = gaussian_filter(XX, 1.2) - .005
    G2 = np.stack([XX * sd, YY, ZZ], -1).reshape(-1, 3); near = np.where(trunk)[0]; W1 = near[cKDTree(q[near]).query(G2)[1]]; base = len(v); r0, c0 = YY.shape; t = np.array([k for i in range(r0 - 1) for j in range(c0 - 1) for k in ((i * c0 + j, i * c0 + j + 1, (i + 1) * c0 + j), (i * c0 + j + 1, (i + 1) * c0 + j + 1, (i + 1) * c0 + j))])
    tn = np.cross(G2[t[:, 1]] - G2[t[:, 0]], G2[t[:, 2]] - G2[t[:, 0]]); t = t if tn[:, 0].sum() * sd > 0 else t[:, ::-1]; gn = np.zeros((len(G2), 3)); [np.add.at(gn, t[:, k], np.cross(G2[t[:, 1]] - G2[t[:, 0]], G2[t[:, 2]] - G2[t[:, 0]])) for k in range(3)]
    v, uv, n, inv, f = np.r_[v, G2], np.r_[uv, np.tile(RED, (len(G2), 1))], np.r_[n, gn / np.linalg.norm(gn, axis=1, keepdims=True)], np.r_[inv, W1], np.r_[f, t + base]
# ---- 저장
tr = lambda p: (np.asarray(p) + A(0, FY, -CZ)) * K; V = tr(v); ok = np.linalg.norm(np.cross(V[f[:, 1]] - V[f[:, 0]], V[f[:, 2]] - V[f[:, 0]]), axis=1) > 1e-10; f = f[ok]; nn = n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-6)
buf = [np.round(V * 16000).astype('<i2').tobytes(), np.round(nn * 127).astype('i1').tobytes(), np.round(uv * 8000).astype('<i2').tobytes(), o[inv].astype('u1').tobytes(), iw[inv].astype('u1').tobytes(), f.astype('<u2').tobytes()]; off, raw = [], b''
for b in buf: raw += b'\0' * (-len(raw) % 4); off.append(len(raw)); raw += b
r5 = lambda a: [round(float(t), 5) for t in a]
meta = {'bones': [[b[0], idx[b[1]] if b[1] else -1, *r5(tr(b[4]))] for b in bones], 'bind': [[*r5(tr(b[2])), *r5(b[3])] for b in bones], 'parts': {'all': {'v': len(v), 'i': int(f.size), 'o': off}}}
open(OUT, 'w').write('// tools/image3d/rig.py가 만든 파일\nexport const META = ' + json.dumps(meta, separators=(',', ':')) + ';\nexport const DATA = "' + base64.b64encode(raw).decode() + '";\n'); print('뼈', len(bones), '점', len(v), '면', len(f), len(raw) // 1024, 'KB')
np.savez(W + '/w.npz', w=w, q=q, F=F, hair=hair, arm=arm, leg=leg, trunk=trunk)
