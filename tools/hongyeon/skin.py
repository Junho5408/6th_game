# 얼굴·목·가슴 위: 원기둥 좌표 (방향 a, 높이 y)의 매끈한 한 장. 앞은 AI 입체에서 얻은 깊이를 다듬어 쓰고 나머지는 두상 공식을 쓴다
m3 = np.load(W + '/mesh_apose_1.npz'); hv, hf = m3['v'], m3['f'].astype(int); kd = H['kind']; HX0 = .005
fk = (kd[hf] == 3).all(1) & (hv[hf[:, 0], 1] > .40); MS = trimesh.Trimesh(hv, hf[fk], process=False); NA, NY = 161, 160; az = np.linspace(-np.pi, np.pi, NA); yy = np.r_[np.linspace(.945, .762, 56), np.linspace(.760, .682, 60)[:-1], np.linspace(.682, .44, NY - 115)]; AZ, YY = np.meshgrid(az, yy)
zc = lambda y: np.interp(y, [.44, .56, .62, .68, .72, .95], [.19, .175, .150, .140, .135, .135]); AX = np.stack([np.full_like(YY, HX0) * ss(.56, .66, YY), YY, zc(YY)], -1); DR = np.stack([np.sin(AZ), 0 * AZ, np.cos(AZ)], -1)
L, ri, _ = MS.ray.intersects_location((AX + DR * .5).reshape(-1, 3), -DR.reshape(-1, 3), multiple_hits=False); R0 = np.full(NA * NY, np.nan); R0[ri] = np.linalg.norm(L - (AX + DR * .5).reshape(-1, 3)[ri], axis=1); R0 = .5 - R0.reshape(NY, NA)
# 원화에서 머리카락으로 덮인 자리는 깊이도 색도 믿지 않는다
P3 = AX + DR * np.nan_to_num(R0, nan=.08)[..., None]; col = rs(FC, fcp(P3)); hid = hairlike(col) & (YY > .745); hid = nd.binary_dilation(hid, iterations=1)
# 두상 공식: 정수리는 타원체, 턱은 갸름하게, 목은 관
# 얼굴 윤곽의 반너비: 얼굴 원화의 턱선을 그대로 잰 값
JY, JW = [.6895, .6916, .6966, .7049, .716, .7298, .7437, .760, .795, .84, .88, .915, .945], [.001, .0092, .0182, .0292, .0412, .0545, .0632, .0690, .0755, .0800, .081, .066, .012]
hwid = lambda y: np.interp(y, JY, JW)
def skull(y, a):  # 턱은 앞이 둥근 U자 단면, 위로 갈수록 타원
    n = np.interp(y, [.70, .76], [2.05, 2.05]); d = np.where(np.cos(a) > 0, np.interp(y, [.686, .690, .694, .70, .74, .78, .82, .87, .91, .945], [.050, .078, .091, .097, .105, .102, .104, .101, .078, .012]), np.interp(y, [.68, .72, .76, .82, .87, .91, .945], [.042, .070, .095, .108, .104, .080, .012])); return ((abs(np.sin(a)) / hwid(y - .020 * ss(.45, 1.35, abs(a)) * (1 - ss(.735, .775, y)))) ** n + (abs(np.cos(a)) / d) ** n) ** (-1 / n)
neck = lambda y, a: 1 / np.sqrt((np.sin(a) / np.interp(y, [.44, .50, .54, .57, .60, .63, .66, .72], [.115, .125, .135, .108, .066, .044, .039, .039])) ** 2 + (np.cos(a) / np.where(np.cos(a) > 0, np.interp(y, [.44, .50, .54, .57, .60, .63, .66, .72], [.13, .12, .11, .082, .056, .045, .042, .044]), np.interp(y, [.44, .50, .54, .57, .60, .63, .66, .72], [.09, .095, .095, .085, .066, .050, .044, .044]))) ** 2)
SKL, NK = skull(np.maximum(YY, .6885), AZ) * ss(.684, .690, YY), neck(YY, AZ); F0 = np.where(YY > .745, SKL, (SKL ** 14 + NK ** 14) ** (1 / 14)); F0 = nd.gaussian_filter(F0, (.8, .8), mode=('nearest', 'wrap')); wide = nd.gaussian_filter(F0, (3, 1), mode=('nearest', 'wrap')); F0 = np.where(YY < .675, wide, F0)
good = ~np.isnan(R0) & ~hid & (abs(AZ) < np.interp(YY, [.44, .56, .60, .66, .70, .76, .80], np.radians([62, 62, 60, 70, 40, 46, 52]))) & (YY < .845) & (abs(np.nan_to_num(R0) - F0) < .09)
good &= (YY < .60) | ((YY > .698) & (abs(DR[..., 0] * F0) < .72 * hwid(YY)) & (abs(AZ) < .75)); good &= good[:, ::-1] | (abs(AZ) < .9); Rm = np.where(good, R0, np.nan); Rm = np.nanmean([Rm, Rm[:, ::-1]], 0); good = ~np.isnan(Rm); D0 = np.where(good, Rm - F0, 0.)
X = D0.copy()                                                     # 빈 곳은 가장자리 차이를 부드럽게 이어 0으로 사라지게 채운다
dist = nd.distance_transform_edt(~good); fade = np.exp(-(dist / 16) ** 2)
for it in range(500): X = np.where(good, D0, (np.roll(X, 1, 1) + np.roll(X, -1, 1) + np.r_[X[:1], X[:-1]] + np.r_[X[1:], X[-1:]]) / 4)
X *= fade; sg = np.where((abs(AZ) < .75) & (YY > .70) & (YY < .82), 1.0, 2.2); S1, S2 = (nd.gaussian_filter(X, s, mode=('nearest', 'wrap')) for s in (.9, 3.0)); k = nd.gaussian_filter(((abs(AZ) < .62) & (YY > .69) & (YY < .815)).astype(float), 4); RR = F0 + S1 * k + S2 * (1 - k)
RR += .0065 * np.exp(-((YY - .7585) / .010) ** 2) * np.exp(-(AZ / .10) ** 2) + .003 * np.exp(-((YY - .775) / .014) ** 2) * np.exp(-(AZ / .07) ** 2); RR *= 1 - .30 * (1 - ss(.545, .572, YY))   # 옷에 덮이는 가슴 아래는 안으로 물린다
SK = AX + DR * RR[..., None]; SK[0] = SK[0].mean(0)
def RS(y, a):
    y, a = np.broadcast_arrays(np.atleast_1d(np.asarray(y, float)), np.asarray(a, float)); return nd.map_coordinates(RR[::-1], [np.interp(y, yy[::-1], np.arange(NY)), (a + np.pi) / (2 * np.pi) * (NA - 1)], order=1, mode='nearest')
EGG = .55
# 피부 텍스처: 가로 = 방향(±100도), 세로 = 높이. 이목구비는 원화에서, 머리카락에 가린 곳은 반대쪽과 둘레 살색에서 가져온다
TW, TH_ = 2048, 2048; ta = np.linspace(-1.75, 1.75, TW); ty = np.linspace(.95, .44, TH_); TA, TY = np.meshgrid(ta, ty); TR = nd.map_coordinates(RR[::-1], [np.interp(TY, yy[::-1], np.arange(NY)), (TA + np.pi) / (2 * np.pi) * (NA - 1)], order=1); 
exec(open(__file__.replace('build.py', 'head.py')).read())
gy, ga = np.linspace(.94, .688, 253), np.linspace(-1.75, 1.75, 351); HR = hray(*np.meshgrid(gy, ga, indexing='ij')); ok_ = ~np.isnan(HR); JL = np.array([gy[ok_[:, j]].min() if ok_[:, j].any() else .80 for j in range(len(ga))]); JL = np.where(abs(ga) > 1.25, np.nan, JL); JL = np.interp(abs(ga), ga[175:301], np.fmin(JL[175:301], JL[175:49:-1])); JL = nd.gaussian_filter1d(JL, 1.5)   # 방향마다 턱선의 높이
j_ = nd.distance_transform_edt(~ok_, return_distances=False, return_indices=True); HR = HR[j_[0], j_[1]]; HRf = lambda y, a: nd.map_coordinates(HR, [(.94 - np.asarray(y)) / .001, (np.asarray(a) + 1.75) / .01], order=1, mode='nearest'); JLf = lambda a: np.interp(a, ga, JL)
NKT = nd.map_coordinates(NK[::-1], [np.interp(TY, yy[::-1], np.arange(NY)), (TA + np.pi) / (2 * np.pi) * (NA - 1)], order=1); TR = np.where(TY >= JLf(TA), HRf(TY, TA), np.where(TY > .665, NKT, TR)); TP = np.stack([HX0 * ss(.56, .66, TY) + TR * np.sin(TA), TY], -1)
raw = rs(FC, fcp(TP)); t = raw; r_, g_, b_ = t[..., 2], t[..., 1], t[..., 0]; skin = (r_ > 205) & (g_ > 165) & (b_ > 150) & (r_ - g_ > 8) & (r_ - g_ < 60) & (b_ > g_ - 14) & (abs(TA) < 1.02)
hr = hairlike(raw) & ~((r_ - g_ > 10) & (b_ > g_ - 9) & (r_ > 215)); skin &= ~nd.binary_dilation(hr, iterations=5); skin = nd.binary_erosion(skin, iterations=3)
def smoothfill(img, ok, s0=10):  # 믿을 수 있는 색만 넓게 번지게 해 빈 곳을 채운다
    out, wt = np.zeros_like(img), np.zeros(img.shape[:2], 'f4'); a, k = img[::4, ::4] * ok[::4, ::4, None], ok[::4, ::4].astype('f4'); res = None
    for s in (120, 60, 30, 15, 8): c_ = cv2.GaussianBlur(a, (0, 0), s); w_ = cv2.GaussianBlur(k, (0, 0), s)[..., None]; e = c_ / np.maximum(w_, 1e-6); q_ = np.clip(w_ * 3, 0, 1); res = e if res is None else res * (1 - q_) + e * q_
    return cv2.resize(cv2.GaussianBlur(res, (0, 0), 2), img.shape[1::-1], interpolation=cv2.INTER_CUBIC)
def oval(cx, cy, rx, ry, soft=.35): return 1 - ss(1 - soft, 1, np.hypot((TP[..., 0] - cx) / rx, (TY - cy) / ry))
sym = np.minimum(skin + skin[:, ::-1].astype(int), 1).astype(bool); both = np.where(skin[..., None], raw, raw[:, ::-1]); base = smoothfill(both, sym & ~((TY > .70) & (r_ - g_ > 42))); base = np.where((TY > .69)[..., None], (base + base[:, ::-1]) / 2, base); med = lambda m: np.median(raw[m], 0)
FP = fcp(TP) * 920 / 2048; FX, FY_ = FP[..., 0], FP[..., 1]; X0 = float(fcp(A(HX0, .76))[0]) * 920 / 2048; SKC = med((abs(FX - 385) < 14) & (abs(FY_ - 425) < 14) & (TA < 0)); print('살색', SKC, '중심', X0)
base = np.zeros_like(base) + SKC; dxp = abs(FX - X0)                 # 얼굴과 목은 고른 살색 하나로
blush = (np.exp(-((dxp - 92) / 30) ** 2 - ((FY_ - 385) / 20) ** 2) * .55 + np.exp(-(dxp / 14) ** 2 - ((FY_ - 408) / 12) ** 2) * .25)[..., None]; base = base * (1 - blush * A(.13, .11, .015))
d_ = JLf(TA) - TY; sh = (ss(-.0004, .0012, d_) * (1 - ss(.026, .030, d_ + .012 * abs(TA))))[..., None]; base = base * (1 - sh * A(.215, .205, .125))   # 턱 아래 그림자
# 이목구비: 화면 왼쪽(캐릭터 오른쪽) 눈이 온전하므로 그 절반을 거울로 쓴다. 코와 입술은 원화 그대로
# 눈: 화면 오른쪽 눈의 바깥쪽과 왼쪽 눈의 안쪽이 머리카락에 가리지 않았다. 둘을 이어 온전한 눈 하나를 만들고 좌우에 쓴다
cx = X0 + dxp; samp = lambda x, y_: rs(FC, np.stack([x, y_], -1) * 2048 / 920); eR, eL = samp(cx + (461.5 - X0), FY_), samp(461.5 - dxp, FY_); q_ = ss(508.5, 512.5, cx)[..., None]; E = eL * (1 - q_) + eR * q_
ux = cx + 461.5 - X0; crease = np.interp(ux, [488, 497, 510, 525, 540, 550, 560, 572, 582], [331, 322.5, 313, 310.5, 310, 313, 317.5, 318.5, 321]); em = ss(-1.5, 1.5, FY_ - crease) * (1 - ss(.72, 1, np.hypot((ux - 537) / 58, (FY_ - 328) / 34))) * (1 - ss(579, 583, ux)); wing = (1 - ss(.7, 1.1, abs(FY_ - 329.3) / np.maximum((592 - ux) * .17, .05))) * (ux > 570) * (ux < 592); em = np.maximum(em, wing)
hal = np.exp(-((ux - 556) / 30) ** 2 - ((FY_ - 326) / 13) ** 2)[..., None]; base = base * (1 - hal * A(.30, .27, .06))      # 눈두덩의 붉은 기
def crease_(P, w_, k_):  # 가는 선과 아래쪽 옅은 그늘
    global base
    P = np.array(P, float); y_ = cv2.GaussianBlur(np.interp(dxp, P[:, 0], P[:, 1]).astype('f4'), (0, 0), 8); m = ss(P[0, 0] - 3, P[0, 0] + 12, dxp) * (1 - ss(P[-1, 0] - 45, P[-1, 0], dxp)); d_ = FY_ - y_; base = base * (1 - (m * (np.exp(-(d_ / w_) ** 2) * k_ + (d_ > 0) * np.exp(-d_ / 9) * k_ * .35))[..., None] * A(.44, .42, .30))
crease_([(14, 712), (24, 703), (40, 697), (70, 695), (105, 690), (150, 680)], 1.3, .62)
# 눈은 원화의 자리와 색을 본으로 새로 그린다: 흰자, 홍채, 눈동자, 빛점, 속눈썹 선이 게임 거리에서도 갈라져 보이게
EY = FY_; up_, lo_ = np.interp(ux, EU[:, 0], EU[:, 1]).astype('f4'), np.interp(ux, EL_[:, 0], EL_[:, 1]).astype('f4'); up_, lo_ = cv2.GaussianBlur(up_, (0, 0), 5), cv2.GaussianBlur(lo_, (0, 0), 5); inx = ss(495.5, 497, ux) * (1 - ss(568, 570, ux)); T = base.copy()
def lay(m, c): global T; m = np.clip(m, 0, 1)[..., None]; T = T * (1 - m) + (np.asarray(c, float)[..., ::-1] if np.ndim(c) > 1 else A(*c[::-1])) * m
def stroke(P, w0, w1, c, k=1., soft=.45):  # 양 끝이 가늘어지는 획
    P = curve(P, 40); x0, y0 = P.min(0) - 5; x1, y1 = P.max(0) + 5; box = (ux > x0) & (ux < x1) & (EY > y0) & (EY < y1); q = np.stack([ux[box], EY[box]], 1); d = np.linalg.norm(q[:, None] - P[None], axis=2); j = d.argmin(1); m = np.zeros(ux.shape); w = np.interp(j / 39, [0, 1], [w0, w1]); m[box] = (1 - ss(w - soft, w + soft, d[np.arange(len(j)), j])) * k; lay(m, c)
lay(.85 * np.exp(-((ux - 566) / 19) ** 2 - ((EY - 334) / 11) ** 2) + .50 * np.exp(-((ux - 540) / 30) ** 2 - ((EY - 320) / 7) ** 2), (188, 56, 58))      # 눈꼬리의 붉은 화장
lay(.80 * ss(518, 550, ux) * (1 - ss(566, 582, ux)) * np.exp(-((EY - lo_ - 3.2) / 3.4) ** 2), (196, 66, 66))      # 아래 눈꺼풀 바깥의 화장
op = inx * ss(-.4, .4, EY - up_) * ss(-.4, .4, lo_ - EY); lay(op, (250, 246, 247)); lay(op * .62 * np.exp(-np.maximum(EY - up_, 0) / 3.4), (150, 118, 138)); lay(op * (1 - ss(498, 502.5, ux)) * .8, (222, 140, 136)); lay(op * ss(560, 569, ux) * .35, (205, 130, 130))
IX, IY = 533.4, 334.2; dx_, dy_ = (ux - IX) / 19.6, (EY - IY) / 19.8; ir = np.hypot(dx_, dy_); th_ = np.arctan2(dy_, dx_); sg_ = np.where(TA > 0, 1., -1.); im = op * (1 - ss(.96, 1.03, ir)); gy_ = np.clip(dy_ * .5 + .5, 0, 1)[..., None]
lay(im, A(46, 0, 12) * (1 - gy_) ** 1.3 + A(246, 84, 58) * gy_ ** 1.2); lay(im * np.exp(-((ir - .66) / .20) ** 2) * ss(-.05, .75, dy_) * .62, (255, 132, 100)); lay(im * ss(.40, .55, ir) * (.5 + .5 * np.sin(th_ * 26 + 3 * np.sin(th_ * 5))) * .16, (255, 176, 140)); lay(im * ss(.80, .97, ir) * .88, (74, 6, 18)); lay(im * (1 - ss(.30, .40, ir)), (44, 4, 14)); lay(im * .60 * np.exp(-np.maximum(EY - up_, 0) / 4.2), (52, 4, 16))
hl = lambda x, y, a, b: op * (1 - ss(.75, 1.15, np.hypot((ux - IX - x * sg_) / a, (EY - IY - y) / b))); lay(hl(-3.6, -3.9, 2.8, 2.5), (255, 255, 255)); lay(hl(5.4, 6.0, 1.9, 1.7) * .85, (255, 226, 214))
INK = (40, 14, 20); tl = np.interp(ux, [494, 500, 512, 530, 550, 566, 574], [.4, 1.3, 3.0, 6.4, 7.8, 7.0, 3.8]); lid_ = ss(493.5, 497, ux) * (1 - ss(570, 573, ux)) * ss(-.45, .45, EY - (up_ - tl)) * (1 - ss(.2, 1.1, EY - up_ - .3)); lay(lid_, INK)
stroke([(556, 326), (569, 328), (581, 326.5), (593, 321)], 5.0, .2, INK); stroke([(495.8, 346.5), (493.2, 348.6)], .8, .2, (120, 40, 44))      # 눈꼬리와 눈구석
for x, l, a in [(539, 5.5, .4), (547, 7.5, .55), (554, 9.2, .7), (560, 10.8, .85), (565.5, 12, 1.), (570.5, 12.5, 1.15)]: y = np.interp(x, EU[:, 0], EU[:, 1]) - 5.0; stroke([(x, y), (x + l * a * .5, y - l * .55), (x + l * a * 1.25, y - l * .95)], 1.15, .12, INK)
lay(ss(512, 545, ux) * (1 - ss(568, 571, ux)) * np.exp(-((EY - lo_ - .5) / 1.1) ** 2) * 1., (84, 18, 26)); lay(ss(500, 512, ux) * (1 - ss(530, 548, ux)) * np.exp(-((EY - lo_ - .5) / .6) ** 2) * .55, (160, 78, 78))
for x in (536, 542.5, 549, 555, 561): y = np.interp(x, EL_[:, 0], EL_[:, 1]) + .6; stroke([(x, y), (x + 1.2, y + 2.4), (x + 3, y + 5)], 1.0, .1, (70, 20, 28), .95)
cy_ = np.interp(ux, [500, 510, 525, 540, 555, 568, 578], [324, 315.5, 309, 306.6, 307.5, 311, 315.5]); cy_ = cv2.GaussianBlur(cy_.astype('f4'), (0, 0), 6); lay(ss(501, 516, ux) * (1 - ss(562, 577, ux)) * np.exp(-((EY - cy_) / 1.1) ** 2) * .8, (156, 74, 72))      # 쌍꺼풀
# 얼굴 굴곡의 옅은 그늘: 콧방울 옆, 볼 아래, 관자놀이
fs_ = ss(.700, .712, TY) * (abs(TA) < 1.3); lay(fs_ * (.12 * np.exp(-((dxp - 118) / 20) ** 2 - ((FY_ - 300) / 34) ** 2) + .15 * np.exp(-((dxp - 13) / 7) ** 2 - ((FY_ - 352) / 20) ** 2)), (206, 150, 142))
def paste(cx_, cy_, rx, ry, soft):  # 원화에서 살색과의 차이만 옮겨 둘레에 테두리가 남지 않게 한다
    global T
    d_ = np.hypot((FX - cx_) / rx, (FY_ - cy_) / ry); ref = np.median(raw[(d_ > .9) & (d_ < 1)], 0); k = (1 - ss(1 - soft, 1, d_))[..., None]; e = raw - ref; e = np.where(abs(e).max(-1, keepdims=True) < 5, 0, e); T = T + e * k
paste(X0, 458, 47, 25, .25); paste(X0, 400, 27, 32, .5)
lm_ = (np.maximum(ss(34, 62, T[..., 2] - T[..., 1]), ss(16, 48, base[..., 1] - T[..., 1]) * (abs(FY_ - 453) < 5)) * (np.hypot((FX - X0) / 46, (FY_ - 456) / 22) < 1))[..., None]; T = base * (1 - lm_) + T * A(1.16, 1.10, .84) * lm_ + (T - base) * (1 - lm_) * .35 * (np.hypot((FX - X0) / 46, (FY_ - 456) / 22) < 1)[..., None] + (T - base) * (1 - lm_) * ~(np.hypot((FX - X0) / 46, (FY_ - 456) / 22) < 1)[..., None]      # 입술: 깊은 진홍, 또렷한 가장자리
nx_ = X0 - FX; lay(ss(0, 1.6, nx_) * (1 - ss(-1.5, 1.5, nx_ - np.interp(FY_, [340, 366, 404, 413], [1, 4, 14, 8]))) * ss(344, 372, FY_) * (1 - ss(409, 414, FY_)) * .30, (204, 166, 154))      # 콧대 한쪽의 그림자 면
cb_ = np.interp(FY_, [300, 345, 385, 430, 475, 520], [128, 124, 112, 96, 74, 52]).astype('f4'); lay(fs_ * ss(-6, 16, dxp - cb_) * (1 - ss(.95, 1.25, abs(TA))) * .08, (214, 158, 152))      # 볼 옆의 그림자 면
ch = (TY < .585) & (abs(TA) < 1.02) & nd.binary_erosion(~nd.binary_dilation(hr, iterations=4) & (g_ > 140), iterations=3); k = cv2.GaussianBlur(ch.astype('f4'), (0, 0), 5)[..., None]; CH_ = np.median(raw[ch], 0); T = T * (1 - k) + np.minimum(SKC + (raw - CH_) * .8, 255) * k; T = T * (1 - ss(.0, .012, d_)[..., None] * A(.055, .038, .008))   # 얼굴, 목, 가슴을 한 살색으로 맞춘 쇄골과 가슴의 음영
# 눈썹은 앞머리에 끊겨 있어 원화의 자리와 굵기대로 잇는다: 안쪽이 굵고 거의 평평하게 바깥으로 가늘어진다
bx, bt, bb = [25, 33, 45, 62, 80, 98, 118], [307.4, 300.6, 295.6, 290, 286, 284.4, 286.5], [308.4, 308.8, 305.6, 300, 294.6, 290.2, 288]; tp, bt_ = (cv2.GaussianBlur(np.interp(dxp, bx, v).astype('f4'), (0, 0), 6) for v in (bt, bb))
al = (ss(-.8, .8, FY_ - tp) * ss(-.8, .8, bt_ - FY_) * ss(24.5, 26.5, dxp) * (1 - ss(100, 118, dxp) * .8) * (dxp < 118) * (.8 + .2 * ss(26, 48, dxp)))[..., None]; T = T * (1 - al * .92) + A(62, 64, 80) * al * .92
cv2.imwrite(OUT + '/skin.webp', np.clip(T, 0, 255).astype('u1'), [cv2.IMWRITE_WEBP_QUALITY, 90])
# 목과 가슴: 턱 안쪽까지 올라오는 관
hy = .782; q_ = ss(.655, .675, YY); RN = RR * (1 - q_) + NK * q_; SN = AX + DR * RN[..., None]; SN = SN[YY[:, 0] < hy]; YN, AN = YY[YY[:, 0] < hy], AZ[YY[:, 0] < hy]; tuv = lambda a, y: np.stack([np.clip((a + 1.75) / 3.5, .001, .999), (.95 - y) / .51], -1).reshape(-1, 2)
v, n, f = grid(SN, True); put('skin', v, n, tuv(AN, np.minimum(YN, JLf(AN) - .003)), shoulderw(v, trunkw(v)), f)
# 얼굴: 텍스처는 정면에서 비춘 것과 같은 자리를 읽는다
def faceuv(V):
    a = np.arctan2(V[:, 0] - HX0, V[:, 2] - .135); y = V[:, 1]; b = a.copy()
    for _ in range(14): b = np.where(abs(a) < 1.0, np.arcsin(np.clip((V[:, 0] - HX0) / HRf(y, b), -.97, .97)), a)
    ear = (abs(V[:, 0] - HX0) > .070) & (V[:, 2] < .152); b = np.where(ear, np.sign(b) * .95, b); y = np.where(ear, .765, y); return tuv(b, np.maximum(y, JLf(b) + .0006))
hw = lambda V: (lambda w: (w.__setitem__((slice(None), B('head')), 1), w)[1])(Z(V)); hn_ = hnorm(HV, hF)
egg = (HV - A(HX0, .800, .135)) / A(.080, .125, .105) ** 2; egg /= np.linalg.norm(egg, axis=1, keepdims=True); k = (EGG * ss(-.2, .15, hn_[:, 2]))[:, None]; hn_ = hn_ * (1 - k) + egg * k; hn_ /= np.linalg.norm(hn_, axis=1, keepdims=True); put('skin', HV, hn_, faceuv(HV), hw(HV), hF)
for (V, F_), l in zip(EYES, (eyeL, eyeR)):
    r_e = np.repeat([1, .97, .9, .7, .4, .15, 0, 0], len(l))[:, None]; n_ = hn_[l].mean(0) * A(.35, .6, 1.4); n_ = np.tile(hn_[l], (8, 1)) * r_e + n_ / np.linalg.norm(n_) * (1 - r_e); put('skin', V, n_ / np.linalg.norm(n_, axis=1, keepdims=True), faceuv(V) + A(2, 0), hw(V), F_)      # 테두리의 법선은 눈꺼풀과 이어 감을 때 이음매가 비치지 않게
# 손: hand.py로 조각한 두 손을 손목에 붙인다. 오래 걸려서 같은 코드면 지난 결과를 쓴다
import os, hashlib, pickle; from concurrent.futures import ProcessPoolExecutor
hsrc = open(__file__.replace('build.py', 'hand.py')).read(); HNS = dict(globals()); exec(hsrc, HNS)
def bake_hand(S): return HNS['HANDS'][S].bake()
hkey = f'{W}/hand_{hashlib.md5(hsrc.encode()).hexdigest()[:10]}.pkl'
if not os.path.exists(hkey):
    with ProcessPoolExecutor(2) as ex: r_ = dict(zip('RL', ex.map(bake_hand, 'RL')))
    pickle.dump(r_, open(hkey, 'wb'))
r_ = pickle.load(open(hkey, 'rb')); cv2.imwrite(OUT + '/hand.webp', np.hstack([r_[S][4] for S in 'RL']).clip(0, 255).astype('u1')[..., ::-1], [cv2.IMWRITE_WEBP_QUALITY, 92])
for k, (S, s) in enumerate((('R', -1), ('L', 1))):
    V, n_, uv_, F_, _ = r_[S]; V = np.array([handpos(HB_['wr' + S] + A(s * q[0], q[1], q[2]) / (HK * K), S) for q in V]); n_ = np.array([rot(conj(Q3[S]), A(s * q[0], q[1], q[2])) for q in n_]); w = Z(V); b_ = ss(.002, -.022, r_[S][0][:, 0]); w[:, B('wr' + S)] = 1 - b_; w[:, B('el' + S)] = b_
    put('hand', V, n_, np.stack([(uv_[:, 0] + k) / 2, uv_[:, 1]], 1), w, F_[:, ::-1] if s < 0 else F_)
print('손', [(len(r_[S][0]), len(r_[S][3])) for S in 'RL'])
