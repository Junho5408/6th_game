# 얼굴 입체: 홍길동 모델(VRoid, CC0)의 조각된 얼굴을 원화의 눈·코·입·턱선 자리에 맞춰 늘인다. 옆모습과 반측면의 굴곡은 원본 조각에서 온다
from scipy.interpolate import RBFInterpolator, PchipInterpolator
PXQ = 5.54e-4; qy = lambda Y: .7952 - (np.asarray(Y, float) - 337) * PXQ                       # 얼굴 원화(920px) ↔ q
def load_head():
    M, P, _, _, _, _, F = hero(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../model/gildong/gildong.js'), 'f_skin'); P = P - [b for b in M['bones'] if b[0] == 'head'][0][2:]
    u, i = np.unique(np.round(P, 4), axis=0, return_inverse=True); F = i.ravel()[F]; F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]; m = trimesh.Trimesh(u, F, process=False).subdivide_loop(2); return np.array(m.vertices), np.array(m.faces)
def loops(F):  # 구멍 둘레를 순서대로
    e = np.vstack([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); s = set(map(tuple, e)); nx = {a: b for a, b in s if (b, a) not in s}; out = []
    while nx:
        a, b = nx.popitem(); L_ = [a]
        while b != a: L_.append(b); b = nx.pop(b)
        out.append(np.array(L_))
    return out
hV, hF = load_head(); LP = sorted(loops(hF), key=lambda l: -len(l)); info = [(l, hV[l].mean(0)) for l in LP]
eyeL = max((l for l, c in info if .03 < c[1] < .07 and len(l) < 200), key=lambda l: hV[l][:, 0].mean()); eyeR = min((l for l, c in info if .03 < c[1] < .07 and len(l) < 200), key=lambda l: hV[l][:, 0].mean()); mouth = min((l for l, c in info), key=lambda l: hV[l][:, 1].max() if len(l) < 200 else 9)
# 원화의 눈 트임(화면 오른쪽 눈, 920px)
EU = np.array([[496, 346], [501, 340], [507, 334], [515, 328.5], [524, 325.5], [533, 325], [543, 326.5], [553, 329], [562, 331], [569, 334]], float); EL_ = np.array([[496, 346], [503, 346.8], [512, 347.3], [522, 349], [532, 350], [541, 349.5], [549, 347.5], [557, 343.5], [564, 338.5], [569, 334]], float)
EU[:, 1] += .9 * np.sin(np.linspace(0, np.pi, 10)) ** .7; EL_[:, 1] += 1.1 * np.sin(np.linspace(0, np.pi, 10)) ** .7      # 위 눈꺼풀이 홍채를 누르는 나른한 눈
src, dst = [], []
def eye_target(P):
    x = abs(P[:, 0]); t = (x - x.min()) / (x.max() - x.min()); i, o = P[x.argmin()], P[x.argmax()]; up = P[:, 1] > i[1] + (o[1] - i[1]) * t
    X_ = 496 + 73 * t; return np.stack([np.sign(P[:, 0].mean()) * (X_ - 461.5) * PXQ, np.where(up, qy(np.interp(X_, EU[:, 0], EU[:, 1])), qy(np.interp(X_, EL_[:, 0], EL_[:, 1])))], 1)
for l in (eyeL, eyeR): src.append(hV[l][::3, :2]); dst.append(eye_target(hV[l])[::3])
MP = hV[mouth]; mx = np.abs(MP[:, 0]).max(); lipy = lambda x: qy(454 - 1.5 * np.exp(-((abs(x) / PXQ - 11) / 8) ** 2) + 1.2 * np.exp(-(x / PXQ / 5) ** 2)); up = MP[:, 1] >= np.median(MP[:, 1])
x_ = np.linspace(-mx, mx, 9); src.append(np.stack([x_, 0 * x_ + MP[:, 1].mean()], 1)); dst.append(np.stack([x_ / mx * .0205, lipy(x_ / mx * .0205)], 1))
for (a, b), (c, d) in [((0, .0158), (0, qy(405))), ((0, .004), (0, qy(421))), ((.010, .012), (.0085, qy(411))), ((-.010, .012), (-.0085, qy(411))), ((0, .045), (0, qy(338))), ((0, -.0446), (0, .6905)), ((0, .109), (0, .862)), ((0, .175), (0, .934)), ((.05, .12), (.053, .872)), ((-.05, .12), (-.053, .872))]: src.append([[a, b]]); dst.append([[c, d]])
for y in (-.040, -.034, -.026, -.016, -.004, .010, .025, .045, .070, .100, .130):                    # 정면 윤곽을 원화 턱선에
    e = hV[hF[(np.ptp(hV[hF][:, :, 1], axis=1) >= 0) & (hV[hF][:, :, 1].min(1) <= y) & (hV[hF][:, :, 1].max(1) >= y) & (hV[hF][:, :, 2].min(1) > .012)]].reshape(-1, 3); w_ = np.abs(e[:, 0]).max(); yt = np.interp(y, [-.0446, -.009, .0158, .050, .109, .175], [.6905, .7304, .7575, .794, .862, .934])
    for s in (1, -1): src.append([[s * w_, y]]); dst.append([[s * hwid(yt), yt]])
src, dst = np.vstack(src), np.vstack(dst); g = RBFInterpolator(src, dst, kernel='thin_plate_spline', smoothing=1e-7)
Q2 = g(hV[:, :2])
HV = np.c_[Q2, hV[:, 2] * 1.08 + .133]; HV[:, 0] += HX0
Mx = HV[mouth, 0] - HX0; HV[mouth, 1] = lipy(Mx); HV[mouth, 2] = np.interp(Mx, *(lambda o: (Mx[o], nd.uniform_filter1d(HV[mouth, 2][o], 9)))(np.argsort(Mx)))
# 입술의 도톰함, 아랫입술 밑의 오목, 콧방울
X_, Y_ = HV[:, 0] - HX0, HV[:, 1]; fr_ = HV[:, 2] > .19; mq = np.clip(1 - (X_ / .021) ** 2, 0, 1); bump = lambda c, s: np.exp(-((Y_ - c) / s) ** 2)
HV[:, 2] += fr_ * (mq * (.0030 * bump(qy(447), .0036) + .0034 * bump(qy(462.5), .0044) - .0016 * bump(qy(454), .0014)) - np.exp(-(X_ / .012) ** 2) * .0012 * bump(qy(477), .004))
HV[:, 2] -= fr_ * .0004 * np.exp(-(X_ / .010) ** 2) * bump(qy(400), .012)                         # 코끝을 조금 낮춰 부드럽게
HV[:, 2] -= fr_ * .0018 * np.exp(-(X_ / .017) ** 2) * bump(qy(336), .012)                          # 눈 사이 콧대 뿌리의 오목
HV[:, 2] += fr_ * (.0018 * np.exp(-(X_ / .028) ** 2) * bump(.730, .013) - .0016 * np.exp(-(X_ / .016) ** 2) * bump(.694, .007))      # 입 둘레와 턱끝을 앞으로
HV[:, 2] += ss(.150, .195, HV[:, 2]) * (.0090 * np.exp(-(X_ / .023) ** 2) * np.exp(-((Y_ - .7000) / .0150) ** 2) + .0040 * np.exp(-(X_ / .040) ** 2) * bump(.715, .020)) - fr_ * .0008 * np.exp(-(X_ / .016) ** 2) * bump(.7225, .0045)      # 턱끝을 앞으로 내고 아랫입술 밑을 오목하게
k_ = fr_ * ss(.716, .690, Y_); HV[:, 1] += k_ * .0024; nt_ = qy(403); HV[:, 2] += fr_ * .0030 * np.exp(-(X_ / .026) ** 2) * bump(qy(456), .013); HV[:, 2] -= fr_ * .0012 * np.exp(-(X_ / .011) ** 2) * bump(nt_, .0085)      # 코끝을 둥글린다
e_x = np.abs(X_); e_k = ss(.080, .090, e_x) * (HV[:, 2] < .150); HV[:, 0] = HX0 + np.sign(X_) * (e_x - e_k * (e_x - .082) * .45); HV[:, 1] -= e_k * (HV[:, 1] - .772) * .16; HV[:, 2] -= e_k * (HV[:, 2] - .125) * .1   # 귀를 줄여 머리에 붙인다
e_x = np.abs(HV[:, 0] - HX0); HV[:, 1] += .014 * np.clip((e_x - .068) / .016, 0, 1.2) ** 2 * ss(.802, .772, HV[:, 1]) * (HV[:, 2] < .152)      # 귓불은 바깥으로 갈수록 둥글게 올라간다
# 콧날과 입술 둘레를 문질러 부드럽게
import scipy.sparse as sp
e_ = np.unique(np.sort(np.vstack([hF[:, [0, 1]], hF[:, [1, 2]], hF[:, [2, 0]]]), 1), axis=0); Ad = sp.coo_matrix((np.ones(len(e_) * 2), (np.r_[e_[:, 0], e_[:, 1]], np.r_[e_[:, 1], e_[:, 0]])), shape=(len(HV),) * 2).tocsr(); Ad = sp.diags(1 / np.asarray(Ad.sum(1)).ravel()) @ Ad
lam = fr_ * np.maximum(np.exp(-(X_ / .016) ** 2) * ss(.748, .756, Y_) * (1 - ss(.785, .80, Y_)), .6 * np.exp(-(X_ / .024) ** 4) * bump(.729, .014)); lam[np.r_[eyeL, eyeR]] = 0; keepm = HV[mouth].copy()
for _ in range(13): HV = HV + (lam * .6)[:, None] * (Ad @ HV - HV); HV[mouth, :2] = keepm[:, :2]; o_ = np.argsort(Mx); HV[mouth[o_], 2] = nd.uniform_filter1d(HV[mouth[o_], 2], 5)
# 깊이 조각: 정면 윤곽은 원화 그대로 두고 앞뒤로만 다듬는다 (|x|, y, 너비, 높이, 깊이)
f2_ = ss(.140, .185, HV[:, 2]); X_ = HV[:, 0] - HX0
def relax(m, n):  # 고른 자리만 둥글린다. 앞뒤 깊이만 바꾼다
    for _ in range(n): HV[:, 2] += m * .6 * (Ad @ HV[:, 2] - HV[:, 2])
def blob(cx, cy, sx, sy, a): HV[:, 2] += f2_ * a * np.exp(-((np.abs(X_) - cx) / sx) ** 2 - ((HV[:, 1] - cy) / sy) ** 2)
ml_ = np.zeros(len(HV)); ml_[np.r_[eyeL, eyeR]] = 1; ey_ = np.minimum(1, ml_ + sum(np.exp(-np.min(np.linalg.norm(HV[:, None, :2] - HV[l][None, ::4, :2], axis=2), 1) / .004) for l in (eyeL, eyeR)))
relax(f2_ * (1 - ey_) * np.exp(-(X_ / .030) ** 4) * np.exp(-((HV[:, 1] - .7300) / .0125) ** 4), 60)      # 처마 같던 윗입술을 편 뒤 다시 빚는다
blob(0, .7352, .0125, .0030, .0014); blob(.0045, .7345, .0055, .0026, .0007); blob(0, .7258, .0120, .0040, .0042); blob(0, .7304, .0150, .0013, -.0012); relax(f2_ * np.exp(-(X_ / .022) ** 4) * np.exp(-((HV[:, 1] - .7165) / .0085) ** 4), 30)      # 윗입술, 아랫입술, 입선, 입술 밑
relax(f2_ * (1 - ey_) * np.exp(-(X_ / .014) ** 4) * ss(.7490, .7540, HV[:, 1]) * (1 - ss(.782, .800, HV[:, 1])), 10); blob(.0065, .7640, .0045, .0140, .0028); blob(0, .7560, .0075, .0065, -.0032); blob(0, .7740, .0060, .0080, .0014); blob(0, .7640, .0050, .0045, .0010); blob(.0085, .7535, .0040, .0035, .0016)      # 콧대에 폭을, 코끝과 콧방울에 살을 준다
blob(.0640, .8020, .0150, .0130, -.0040); blob(.0500, .7640, .0150, .0130, .0036); blob(.0470, .7300, .0140, .0130, -.0034); blob(.0240, .7030, .0100, .0100, -.0048); blob(0, .7035, .0110, .0075, .0058); blob(0, .7175, .0130, .0075, .0010)      # 눈가, 광대, 볼 아래, 턱 옆, 턱끝
relax(f2_ * (1 - ey_) * .8 * (np.abs(X_) > .012), 5)
blob(.0400, .7980, .0260, .0210, .0056)      # 눈 둘레를 앞으로: 옆에서 눈이 뒤로 물러나 보이지 않고, 비스듬히 먼 쪽 눈이 콧대에 덜 가린다
HV[:, 2] += f2_ * np.exp(-(X_ / .0095) ** 2) * PchipInterpolator([.40, .745, .752, .7575, .764, .772, .780, .788, .797, .812, 1.1], [0, 0, -.0006, -.0010, -.0032, -.0036, -.0020, 0, .0010, 0, 0])(HV[:, 1])      # 볼록한 콧대를 곧게 펴고 코끝을 작게
# 그림이 놓이는 자리(fcp)에 입체의 눈, 코, 입, 턱끝을 정확히 맞춘다: 입에서 턱끝까지가 원화보다 길지 않게
fy0, fy1 = (fcp(A(HX0, q))[1] * 920 / 2048 for q in (.80, .70)); qf = lambda Y: .80 - (Y - fy0) / (fy1 - fy0) * .10; kx = 1 / ((fcp(A(HX0 + .02, .76))[0] - fcp(A(HX0, .76))[0]) * 920 / 2048 / .02) / PXQ
HV[:, 1] = PchipInterpolator([.40, .6890, qy(454), qy(405), qy(337), .845, 1.10], [.409, qf(526.5), qf(454), qf(405), qf(337), .845, 1.10])(HV[:, 1]); x_ = HV[:, 0] - HX0; HV[:, 0] = HX0 + x_ * (1 - (1 - kx) * f2_ * (1 - ss(.052, .076, np.abs(x_))) * ss(.700, .725, HV[:, 1])) - .022 * x_ * ss(.025, .050, np.abs(x_)) * np.exp(-((HV[:, 1] - .7440) / .0150) ** 2)      # 볼 아래를 원화만큼 갸름하게
jm_ = (1 - ss(.712, .722, HV[:, 1])) * (1 - ss(.030, .040, np.abs(HV[:, 0] - HX0))) * .5
for _ in range(8): HV = HV + jm_[:, None] * (Ad @ HV - HV)      # 턱끝 둘레의 각을 편다
# 옆 윤곽: 턱에서 가장 나온 점을 바닥에서 띄우고 입술 밑까지 S자로 잇는다 (지금 높이별 깊이 → 바라는 깊이)
yc_ = np.arange(.702, .733, .002); w_ = (np.abs(HV[:, 0] - HX0) < .007) & (HV[:, 2] > .17); zc_ = np.array([HV[w_ & (np.abs(HV[:, 1] - q) < .0018), 2].max() for q in yc_])
zt_ = PchipInterpolator([.700, .702, .705, .708, .711, .7145, .718, .7215, .7245, .728, .732, .734], [.2140, .2188, .2250, .2301, .2334, .2351, .2350, .2340, .2333, .2343, .2364, .2367])(yc_); x_ = HV[:, 0] - HX0; y_ = HV[:, 1]
HV[:, 2] += ss(.150, .200, HV[:, 2]) * np.exp(-(x_ / .024) ** 2) * np.interp(y_, yc_, zt_ - zc_) * ss(.698, .702, y_) * (1 - ss(.7300, .7325, y_))
l_ = mouth[::-1]; hF = np.vstack([hF] + [[[l_[i], l_[i + 1], l_[-1 - i]], [l_[i + 1], l_[-2 - i], l_[-1 - i]]] for i in range(len(l_) // 2 - 1)]); hF = hF[(hF[:, 0] != hF[:, 1]) & (hF[:, 1] != hF[:, 2]) & (hF[:, 0] != hF[:, 2])]      # 입선의 틈을 메운다
def hnorm(V, F):
    n = np.zeros_like(V); fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    for k in range(3): np.add.at(n, F[:, k], fn)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
def patch_eye(l, deep):  # 눈알: 눈꺼풀 두께만큼 물러난 볼록한 면
    P = HV[l]; c = P.mean(0); r = [1, .985, .96, .85, .7, .5, .28, 0]; z = [0, -deep * .9, -deep, -deep * .82, -deep * .66, -deep * .5, -deep * .42, -deep * .40]; R_ = []
    qd = lambda Q: np.c_[Q[:, 0], (Q[:, 0] - c[0]) ** 2 * 60, Q[:, 1], np.ones(len(Q))]; pl = np.linalg.lstsq(qd(P), P[:, 2], rcond=None)[0]      # 눈동자가 휘지 않게 가로로만 완만한 면
    for a, b in zip(r, z): q_ = c + (P - c) * a; t = 1 - ss(.84, .985, a); q_[:, 2] = q_[:, 2] * (1 - t) + qd(q_) @ pl * t + b; R_.append(q_)
    n = len(l); V = np.vstack(R_); F = []; i = np.arange(n); j = (i + 1) % n
    for k in range(len(r) - 1): F += [np.c_[k * n + i, (k + 1) * n + i, k * n + j], np.c_[k * n + j, (k + 1) * n + i, (k + 1) * n + j]]
    F = np.vstack(F); nn = hnorm(V, F)
    if nn[:, 2].sum() < 0: F = F[:, ::-1]
    return V, F
q_ = HV[:, 0] - HX0; HV[:, 0] = HX0 + q_ * (1 - .05 * ss(.768, .735, HV[:, 1]) * ss(.012, .045, abs(q_)))      # 볼 아래에서 턱까지 갸름하게
EYES = [patch_eye(l, .0007) for l in (eyeL, eyeR)]; FLAT = [patch_eye(l, 0.) for l in (eyeL, eyeR)]
def join(L_):
    V, F, n = [], [], 0
    for v, f in L_: V.append(v); F.append(f + n); n += len(v)
    return np.vstack(V), np.vstack(F)
RV, RF = join([(HV, hF)] + FLAT); RF = RF[~((abs(RV[RF][:, :, 0] - HX0).max(1) > .066) & (RV[RF][:, :, 2].min(1) < .150))]; HM_ = trimesh.Trimesh(RV, RF, process=False)     # 귀를 뺀 얼굴 표면
def hray(y, a, cz=.135):  # 축에서 (높이, 방향)으로 본 얼굴 표면의 거리. 없으면 nan
    y, a = np.broadcast_arrays(np.asarray(y, float), np.asarray(a, float)); d = np.stack([np.sin(a), 0 * a, np.cos(a)], -1).reshape(-1, 3); o = np.stack([np.full(y.size, HX0), y.ravel(), np.full(y.size, cz)], -1); p, i, _ = HM_.ray.intersects_location(o + d * .4, -d, multiple_hits=False); r = np.full(y.size, np.nan); r[i] = .4 - np.linalg.norm(p - (o + d * .4)[i], axis=1); r[r < .03] = np.nan; return r.reshape(y.shape)
