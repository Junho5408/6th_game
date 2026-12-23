# 얼굴·목·가슴 위: 원기둥 좌표 (방향 a, 높이 y)의 매끈한 한 장. 앞은 AI 입체에서 얻은 깊이를 다듬어 쓰고 나머지는 두상 공식을 쓴다
m3 = np.load(W + '/mesh_apose_1.npz'); hv, hf = m3['v'], m3['f'].astype(int); kd = H['kind']; HX0 = .005
fk = (kd[hf] == 3).all(1) & (hv[hf[:, 0], 1] > .40); MS = trimesh.Trimesh(hv, hf[fk], process=False); NA, NY = 161, 160; az = np.linspace(-np.pi, np.pi, NA); yy = np.r_[np.linspace(.945, .762, 56), np.linspace(.760, .682, 60)[:-1], np.linspace(.682, .44, NY - 115)]; AZ, YY = np.meshgrid(az, yy)
zc = lambda y: np.interp(y, [.44, .56, .62, .68, .72, .95], [.19, .175, .150, .140, .135, .135]); AX = np.stack([np.full_like(YY, HX0) * ss(.56, .66, YY), YY, zc(YY)], -1); DR = np.stack([np.sin(AZ), 0 * AZ, np.cos(AZ)], -1)
L, ri, _ = MS.ray.intersects_location((AX + DR * .5).reshape(-1, 3), -DR.reshape(-1, 3), multiple_hits=False); R0 = np.full(NA * NY, np.nan); R0[ri] = np.linalg.norm(L - (AX + DR * .5).reshape(-1, 3)[ri], axis=1); R0 = .5 - R0.reshape(NY, NA)
# 원화에서 머리카락으로 덮인 자리는 깊이도 색도 믿지 않는다
P3 = AX + DR * np.nan_to_num(R0, nan=.08)[..., None]; col = rs(FC, fcp(P3)); hid = hairlike(col) & (YY > .745); hid = nd.binary_dilation(hid, iterations=1)
# 두상 공식: 정수리는 타원체, 턱은 갸름하게, 목은 관
# 얼굴 윤곽의 반너비: 얼굴 원화의 턱선을 그대로 잰 값
JY, JW = [.6895, .6916, .6966, .7049, .716, .7298, .7437, .760, .795, .84, .88, .915, .945], [.001, .0098, .0190, .0297, .0415, .0545, .0632, .0690, .0755, .0800, .081, .066, .012]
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
face_ = ss(.60, .64, TY)[..., None]; base = base * (1 - face_) + SKC * face_; dxp = abs(FX - X0)                 # 얼굴과 목은 고른 살색 하나로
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
T = base * (1 - em[..., None]) + E * em[..., None]
def paste(cx_, cy_, rx, ry, soft):  # 원화에서 살색과의 차이만 옮겨 둘레에 테두리가 남지 않게 한다
    global T
    d_ = np.hypot((FX - cx_) / rx, (FY_ - cy_) / ry); ref = np.median(raw[(d_ > .9) & (d_ < 1)], 0); k = (1 - ss(1 - soft, 1, d_))[..., None]; e = raw - ref; e = np.where(abs(e).max(-1, keepdims=True) < 5, 0, e); T = T + e * k
paste(X0, 458, 47, 25, .25); paste(X0, 400, 27, 32, .5)
ch = (TY < .585) & (abs(TA) < 1.02) & nd.binary_erosion(~nd.binary_dilation(hr, iterations=4) & (g_ > 140), iterations=3); k = cv2.GaussianBlur(ch.astype('f4'), (0, 0), 5)[..., None]; T = T * (1 - k) + raw * k   # 쇄골과 가슴의 음영
# 눈썹은 앞머리에 끊겨 있어 원화의 자리와 굵기대로 잇는다: 안쪽이 굵고 거의 평평하게 바깥으로 가늘어진다
bx, bt, bb = [25, 33, 45, 62, 80, 98, 118], [305, 299.5, 296, 291.5, 288, 286.5, 288], [307, 308.5, 306.5, 301.5, 296, 291.5, 289]; tp, bt_ = (cv2.GaussianBlur(np.interp(dxp, bx, v).astype('f4'), (0, 0), 6) for v in (bt, bb))
al = (ss(-.8, .8, FY_ - tp) * ss(-.8, .8, bt_ - FY_) * ss(24, 29, dxp) * (1 - ss(100, 118, dxp) * .8) * (dxp < 118) * (.72 + .28 * ss(30, 60, dxp)))[..., None]; T = T * (1 - al * .92) + A(116, 132, 156) * al * .92
cv2.imwrite(OUT + '/skin.webp', np.clip(T, 0, 255).astype('u1'), [cv2.IMWRITE_WEBP_QUALITY, 90])
# 목과 가슴: 턱 안쪽까지 올라오는 관
hy = .748; q_ = ss(.655, .675, YY); RN = RR * (1 - q_) + NK * q_; SN = AX + DR * RN[..., None]; SN = SN[YY[:, 0] < hy]; YN, AN = YY[YY[:, 0] < hy], AZ[YY[:, 0] < hy]; tuv = lambda a, y: np.stack([np.clip((a + 1.75) / 3.5, .001, .999), (.95 - y) / .51], -1).reshape(-1, 2)
v, n, f = grid(SN, True); put('skin', v, n, tuv(AN, YN), trunkw(v), f)
# 얼굴: 텍스처는 정면에서 비춘 것과 같은 자리를 읽는다
def faceuv(V):
    a = np.arctan2(V[:, 0] - HX0, V[:, 2] - .135); y = V[:, 1]; b = a.copy()
    for _ in range(14): b = np.where(abs(a) < 1.0, np.arcsin(np.clip((V[:, 0] - HX0) / HRf(y, b), -.97, .97)), a)
    ear = (abs(V[:, 0] - HX0) > .070) & (V[:, 2] < .152); b = np.where(ear, np.sign(b) * .95, b); y = np.where(ear, .765, y); return tuv(b, np.maximum(y, JLf(b) + .0006))
hw = lambda V: (lambda w: (w.__setitem__((slice(None), B('head')), 1), w)[1])(Z(V)); hn_ = hnorm(HV, hF)
egg = (HV - A(HX0, .800, .135)) / A(.080, .125, .105) ** 2; egg /= np.linalg.norm(egg, axis=1, keepdims=True); k = (EGG * ss(-.2, .15, hn_[:, 2]))[:, None]; hn_ = hn_ * (1 - k) + egg * k; hn_ /= np.linalg.norm(hn_, axis=1, keepdims=True); put('skin', HV, hn_, faceuv(HV), hw(HV), hF)
for (V, F_), l in zip(EYES, (eyeL, eyeR)):
    put('skin', V, np.tile(hn_[l].mean(0), (len(V), 1)), faceuv(V), hw(V), F_); P = HV[l]; s_ = np.sign(P[:, 0].mean() - HX0); x = abs(P[:, 0] - HX0); t = (x - x.min()) / (x.max() - x.min()); i_, o_ = P[x.argmin()], P[x.argmax()]; u_ = (P[:, 1] > i_[1] + (o_[1] - i_[1]) * t) & (t > .12); o = np.argsort(t[u_]); P, t = P[u_][o], t[u_][o]        # 속눈썹: 눈꺼풀에서 앞으로 나온 띠
    tip = P + np.stack([s_ * .0030 * t ** 2, .0008 + .0022 * t, .0004 + .0040 * ss(.25, .75, t) * (1 - .4 * t)], 1); base_ = P + A(0, .0016, -.0004); G = np.stack([base_, (base_ + tip) / 2 + A(0, .0006, .0004), tip]); gv, gn, gf = grid(G); gn = np.tile(hn_[l].mean(0), (len(gv), 1)); put('lash', np.r_[gv, gv], np.r_[gn, gn], np.zeros((2 * len(gv), 2)), hw(np.r_[gv, gv]), np.r_[gf, gf[:, ::-1] + len(gv)])
# 손: 운휘의 손(CC0)을 갸름하게 고치고 두 번 매끈하게 나눈다. uv는 손톱 자리(가로, 세로)
M_, hp, hn, hu, hsi, hsw, hfa = HM; bn = [b[0] for b in M_['bones']]; W0 = HB_['wrL']; FG = ('Thumb', 'Index', 'Middle', 'Ring', 'Little'); lp = hp.copy(); fa = hfa[(hp[:, 0] > .50)[hfa].all(1)]
u, i = np.unique(np.round(lp, 4), axis=0, return_inverse=True); i = i.ravel(); HW = np.zeros((len(u), NB)); 
for k in range(4):
    for a, (b, q_) in enumerate(zip(hsi[:, k], hsw[:, k])):
        nm = bn[b]
        if lp[a, 0] > .49 and q_ > 0: HW[i[a], B(nm if nm in idx else 'elL')] += q_
HW /= np.maximum(HW.sum(1, keepdims=True), 1e-9); F = i[fa]; F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]; _, keep_ = np.unique(np.sort(F, 1), axis=0, return_index=True); F = F[np.sort(keep_)]
cc = trimesh.graph.connected_components(np.vstack([F[:, [0, 1]], F[:, [1, 2]]])); big = max(cc, key=len); F = F[np.isin(F, big).all(1)]; us, F = np.unique(F, return_inverse=True); F = F.reshape(-1, 3); m_ = trimesh.Trimesh(u[us], F, process=False); P, HW, Fs = u[us], HW[us], F
for _ in range(2):  # 위치와 가중치를 같은 규칙(면의 이어짐)으로 나눈다
    C_ = np.hstack([P, HW, np.zeros((len(P), -(3 + HW.shape[1]) % 3))]); r_ = [trimesh.remesh.subdivide_loop(C_[:, q:q + 3], Fs, iterations=1) for q in range(0, C_.shape[1], 3)]; Fs = np.array(r_[0][1]); C_ = np.hstack([q[0] for q in r_]); P, HW = C_[:, :3], np.maximum(C_[:, 3:3 + HW.shape[1]], 0)
nr = hnorm(P, Fs); huv = np.tile(A(3., -4.), (len(P), 1)); P0 = P.copy()
for fi, Fn in enumerate(FG):
    j = [HB_[f'{Fn}{k}L'] for k in range(3)]; own = HW[:, [B(f'{Fn}{k}L') for k in range(3)]].sum(1); d = (j[2] - j[1]) / np.linalg.norm(j[2] - j[1]); far = ((P0 - j[2]) @ d)[own > .6].max(); j.append(j[2] + d * far); L_ = np.cumsum([0] + [np.linalg.norm(j[k + 1] - j[k]) for k in range(3)])
    c, s_ = np.zeros_like(P), np.zeros(len(P)); best = np.full(len(P), 9.)
    for k in range(3): e = j[k + 1] - j[k]; t = np.clip((P0 - j[k]) @ e / (e @ e), 0 if k else -1, 1); q_ = j[k] + t[:, None] * e; dd = np.linalg.norm(P0 - q_, axis=1); m = dd < best; best[m] = dd[m]; c[m] = q_[m]; s_[m] = (L_[k] + t * np.linalg.norm(e))[m]
    r = np.interp(s_, [L_[0], L_[0] + .45 * (L_[1] - L_[0]), L_[1], (L_[1] + L_[2]) / 2, L_[2], L_[2] + .6 * far, L_[3]], [1., .92, 1.03, .92, .97, .92, .96]) * (.95 if fi else .97); g_k = ss(.35, .9, own) * ss(L_[0] - .002, L_[0] + .006, s_); P = P + (c - P0) * ((1 - r) * g_k)[:, None]
    up_ = A(0, 1, 0) if fi else np.cross(d, A(.3, .1, -.95)); up_ = up_ - d * (up_ @ d); up_ /= np.linalg.norm(up_); sd = np.cross(d, up_); hw_ = np.abs((P0 - c) @ sd)[(own > .9) & (s_ > L_[2]) & (s_ < L_[2] + far * .7)].max(); m = own > .5; facing = nr @ up_
    huv[m, 0] = np.minimum(np.abs((P0 - c) @ sd) / (hw_ * (.80 if fi else .66)) + 2.5 * np.clip(.15 - facing, 0, 1), 3.9)[m]; huv[m, 1] = np.maximum((s_ - (L_[3] - far * .40)) / (far * .50), -4)[m]
    if fi: kn = np.exp(-((P0 - (j[0] + A(.002, .006, 0))) ** 2 / A(.0085, .02, .0052) ** 2).sum(1)) * (nr[:, 1] > 0); P[:, 1] += .0022 * kn
def hshape(p): q = p - W0; x = q[:, 0]; z = q[:, 2]; return W0 + np.stack([x + np.maximum(x - .062, 0) * .14, q[:, 1], z * (1 - .13 * ss(.0, .03, x))], 1)
q = P - W0; rs_ = q[:, 0] < .004; mid = np.array([(q[rs_, k].max() + q[rs_, k].min()) / 2 for k in (1, 2)]); t = 1 - ss(.0, .042, q[:, 0]); P[:, 1:] -= mid * t[:, None]; P[:, 1:] = W0[1:] + (P[:, 1:] - W0[1:]) * (1 - .24 * (1 - ss(.004, .040, q[:, 0])))[:, None]     # 가는 손목
P = hshape(P)
for S, s in (('L', 1), ('R', -1)):
    V = np.array([handpos(p * A(s, 1, 1), S) for p in P]); w = HW.astype('f4').copy()
    if S == 'R':
        w = Z(V)
        for nm in list(idx):
            if nm.endswith('L') and HW[:, idx[nm]].any(): w[:, idx[nm[:-1] + 'R']] = HW[:, idx[nm]]
    F_ = Fs if s > 0 else Fs[:, ::-1]; n_ = hnorm(V, F_); put('hand', V, n_, huv, w, F_)
    if (n_ * (V - V.mean(0))).sum() < 0: print('손 면이 뒤집힘', S)
print('손', len(P), len(Fs))
