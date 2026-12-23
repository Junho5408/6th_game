# 얼굴·목·가슴 위: 원기둥 좌표 (방향 a, 높이 y)의 매끈한 한 장. 앞은 AI 입체에서 얻은 깊이를 다듬어 쓰고 나머지는 두상 공식을 쓴다
m3 = np.load(W + '/mesh_apose_1.npz'); hv, hf = m3['v'], m3['f'].astype(int); kd = H['kind']; HX0 = .005
fk = (kd[hf] == 3).all(1) & (hv[hf[:, 0], 1] > .40); MS = trimesh.Trimesh(hv, hf[fk], process=False); NA, NY = 133, 134; az = np.linspace(-np.pi, np.pi, NA); yy = np.r_[np.linspace(.945, .66, 100), np.linspace(.657, .44, NY - 100)]; AZ, YY = np.meshgrid(az, yy)
zc = lambda y: np.interp(y, [.44, .56, .62, .68, .72, .95], [.19, .175, .150, .140, .135, .135]); AX = np.stack([np.full_like(YY, HX0) * ss(.56, .66, YY), YY, zc(YY)], -1); DR = np.stack([np.sin(AZ), 0 * AZ, np.cos(AZ)], -1)
L, ri, _ = MS.ray.intersects_location((AX + DR * .5).reshape(-1, 3), -DR.reshape(-1, 3), multiple_hits=False); R0 = np.full(NA * NY, np.nan); R0[ri] = np.linalg.norm(L - (AX + DR * .5).reshape(-1, 3)[ri], axis=1); R0 = .5 - R0.reshape(NY, NA)
# 원화에서 머리카락으로 덮인 자리는 깊이도 색도 믿지 않는다
P3 = AX + DR * np.nan_to_num(R0, nan=.08)[..., None]; col = rs(FC, fcp(P3)); hid = hairlike(col) & (YY > .745); hid = nd.binary_dilation(hid, iterations=1)
# 두상 공식: 정수리는 타원체, 턱은 갸름하게, 목은 관
skull = lambda y, a: 1 / np.sqrt((np.sin(a) / np.interp(y, [.70, .72, .74, .765, .80, .84, .88, .915, .945], [.014, .034, .051, .064, .073, .080, .081, .066, .012])) ** 2 + (np.cos(a) / np.where(np.cos(a) > 0, np.interp(y, [.70, .74, .78, .82, .87, .91, .945], [.095, .106, .102, .104, .101, .078, .012]), np.interp(y, [.68, .72, .76, .82, .87, .91, .945], [.042, .070, .095, .108, .104, .080, .012]))) ** 2)
neck = lambda y, a: 1 / np.sqrt((np.sin(a) / np.interp(y, [.44, .50, .54, .57, .60, .63, .66, .72], [.115, .125, .135, .120, .083, .052, .041, .040])) ** 2 + (np.cos(a) / np.where(np.cos(a) > 0, np.interp(y, [.44, .50, .54, .57, .60, .63, .66, .72], [.13, .12, .11, .085, .062, .048, .042, .046]), np.interp(y, [.44, .50, .54, .57, .60, .63, .66, .72], [.09, .095, .095, .085, .066, .050, .044, .044]))) ** 2)
F0 = np.where(YY > .69, skull(YY, AZ), neck(YY, AZ)); F0 = nd.gaussian_filter(F0, (2.2, 1), mode=('nearest', 'wrap'))
good = ~np.isnan(R0) & ~hid & (abs(AZ) < np.interp(YY, [.44, .56, .60, .66, .70, .76, .80], np.radians([62, 62, 60, 70, 40, 46, 52]))) & (YY < .845) & (abs(np.nan_to_num(R0) - F0) < .09)
good &= good[:, ::-1] | (abs(AZ) < .9); Rm = np.where(good, R0, np.nan); Rm = np.nanmean([Rm, Rm[:, ::-1]], 0); good = ~np.isnan(Rm); D0 = np.where(good, Rm - F0, 0.)
X = D0.copy()                                                     # 빈 곳은 가장자리 차이를 부드럽게 이어 0으로 사라지게 채운다
dist = nd.distance_transform_edt(~good); fade = np.exp(-(dist / 16) ** 2)
for it in range(500): X = np.where(good, D0, (np.roll(X, 1, 1) + np.roll(X, -1, 1) + np.r_[X[:1], X[:-1]] + np.r_[X[1:], X[-1:]]) / 4)
X *= fade; sg = np.where((abs(AZ) < .75) & (YY > .70) & (YY < .82), 1.0, 2.2); S1, S2 = (nd.gaussian_filter(X, s, mode=('nearest', 'wrap')) for s in (.9, 3.0)); k = nd.gaussian_filter(((abs(AZ) < .62) & (YY > .69) & (YY < .815)).astype(float), 4); RR = F0 + S1 * k + S2 * (1 - k)
RR += .0065 * np.exp(-((YY - .7585) / .010) ** 2) * np.exp(-(AZ / .10) ** 2) + .003 * np.exp(-((YY - .775) / .014) ** 2) * np.exp(-(AZ / .07) ** 2); RR *= 1 - .30 * (1 - ss(.545, .572, YY))   # 옷에 덮이는 가슴 아래는 안으로 물린다
SK = AX + DR * RR[..., None]; SK[0] = SK[0].mean(0)
def RS(y, a):
    y, a = np.broadcast_arrays(np.atleast_1d(np.asarray(y, float)), np.asarray(a, float)); return nd.map_coordinates(RR[::-1], [np.interp(y, yy[::-1], np.arange(NY)), (a + np.pi) / (2 * np.pi) * (NA - 1)], order=1, mode='nearest')
# 피부 텍스처: 가로 = 방향(±100도), 세로 = 높이. 이목구비는 원화에서, 머리카락에 가린 곳은 반대쪽과 둘레 살색에서 가져온다
TW, TH_ = 2048, 2048; ta = np.linspace(-1.75, 1.75, TW); ty = np.linspace(.95, .44, TH_); TA, TY = np.meshgrid(ta, ty); TR = nd.map_coordinates(RR[::-1], [np.interp(TY, yy[::-1], np.arange(NY)), (TA + np.pi) / (2 * np.pi) * (NA - 1)], order=1); TP = np.stack([HX0 * ss(.56, .66, TY) + TR * np.sin(TA), TY], -1)
raw = rs(FC, fcp(TP)); t = raw; r_, g_, b_ = t[..., 2], t[..., 1], t[..., 0]; skin = (r_ > 205) & (g_ > 165) & (b_ > 150) & (r_ - g_ > 8) & (r_ - g_ < 60) & (b_ > g_ - 14) & (abs(TA) < 1.02)
hr = hairlike(raw) & ~((r_ - g_ > 10) & (b_ > g_ - 9) & (r_ > 215)); skin &= ~nd.binary_dilation(hr, iterations=5); skin = nd.binary_erosion(skin, iterations=3)
def smoothfill(img, ok, s0=10):  # 믿을 수 있는 색만 넓게 번지게 해 빈 곳을 채운다
    out, wt = np.zeros_like(img), np.zeros(img.shape[:2], 'f4'); a, k = img[::4, ::4] * ok[::4, ::4, None], ok[::4, ::4].astype('f4'); res = None
    for s in (120, 60, 30, 15, 8): c_ = cv2.GaussianBlur(a, (0, 0), s); w_ = cv2.GaussianBlur(k, (0, 0), s)[..., None]; e = c_ / np.maximum(w_, 1e-6); q_ = np.clip(w_ * 3, 0, 1); res = e if res is None else res * (1 - q_) + e * q_
    return cv2.resize(cv2.GaussianBlur(res, (0, 0), 2), img.shape[1::-1], interpolation=cv2.INTER_CUBIC)
def oval(cx, cy, rx, ry, soft=.35): return 1 - ss(1 - soft, 1, np.hypot((TP[..., 0] - cx) / rx, (TY - cy) / ry))
sym = np.minimum(skin + skin[:, ::-1].astype(int), 1).astype(bool); both = np.where(skin[..., None], raw, raw[:, ::-1]); base = smoothfill(both, sym & ~((TY > .70) & (r_ - g_ > 42))); base = np.where((TY > .69)[..., None], (base + base[:, ::-1]) / 2, base); med = lambda m: np.median(raw[m], 0)
SKC = med(skin & (TY > .715) & (TY < .775) & (abs(TA) < .6)); print('살색', SKC); base = SKC + (base - SKC) * .30; blush = np.maximum(oval(HX0 - .050, .768, .026, .018, 1), oval(HX0 + .050, .768, .026, .018, 1))[..., None]; base = base * (1 - blush * .10) + A(150, 150, 236) * blush * .10; ns_ = ss(.700, .688, TY)[..., None] * ss(.60, .66, TY)[..., None] * 0; jaw = (ss(-.697, -.688, -TY) * (1 - ss(-.665, -.640, -TY)))[..., None]; base = base * (1 - jaw * A(.17, .15, .06))
# 이목구비: 화면 왼쪽(캐릭터 오른쪽) 눈이 온전하므로 그 절반을 거울로 쓴다. 코와 입술은 원화 그대로
left = raw.copy(); mir = raw[:, ::-1]; half = np.where((TA < 0)[..., None], left, mir)
ex, ey = .0400, .7965; eye = np.maximum(oval(HX0 - ex, ey, .0335, .0205, .22), oval(HX0 + ex, ey, .0335, .0205, .22)); strand = nd.binary_dilation(hairlike(half) & (abs(TP[..., 0] - HX0) > .060), iterations=4) | nd.binary_dilation(hairlike(half) & (abs(TP[..., 0] - HX0) < .026) & (TY > .783) & (half[..., 2] - half[..., 1] < 34), iterations=6); eye = eye * (1 - cv2.GaussianBlur(strand.astype('f4'), (0, 0), 3))
T = base * (1 - eye[..., None]) + half * eye[..., None]
ns = oval(HX0, .7345, .034, .0135)[..., None]; T = T * (1 - ns) + raw * ns; ns = oval(HX0, .7600, .0185, .0185, .8); q_ = np.median(raw[ns > .3], 0); T = T + np.clip(raw - q_, -90, 12) * ns[..., None]
ch = (TY < .585) & (abs(TA) < 1.02) & nd.binary_erosion(~nd.binary_dilation(hr, iterations=4) & (g_ > 140), iterations=3); k = cv2.GaussianBlur(ch.astype('f4'), (0, 0), 5)[..., None]; T = T * (1 - k) + raw * k   # 쇄골과 가슴의 음영
# 눈썹은 앞머리에 가려 있어 원화의 자리·굵기대로 그린다
for s in (-1, 1): bx = np.linspace(.016, .066, 200); by = .8115 + .0135 * ss(.016, .052, bx) - .006 * ss(.052, .068, bx); bw = .0021 * (1 - ss(.045, .066, bx) * .75) * (.55 + .45 * ss(.016, .024, bx)); dx = (TP[..., 0] - HX0) * s; m = (dx > .014) & (dx < .068) & (TY > .795) & (TY < .84); d_ = abs(TY[m] - np.interp(dx[m], bx, by)) / np.interp(dx[m], bx, bw); al = (1 - ss(.55, 1.15, d_)) * ss(.0145, .018, dx[m]) * (1 - ss(.064, .067, dx[m])) * .82; T[m] = T[m] * (1 - al[:, None]) + A(72, 92, 116) * al[:, None]
k = (np.exp(-((TY - .684) / .014) ** 2) * (1 - ss(.55, 1.2, abs(TA))))[..., None]; T = T * (1 - k * A(.16, .15, .07)); cv2.imwrite(OUT + '/skin.webp', np.clip(T, 0, 255).astype('u1'), [cv2.IMWRITE_WEBP_QUALITY, 90])
v, n, f = grid(SK, True); uv = np.stack([np.clip((AZ + 1.75) / 3.5, .001, .999), (.95 - YY) / .51], -1).reshape(-1, 2); keep = ~((np.abs(AZ) > 1.9) & (YY > .70)).reshape(-1)[f].all(1); put('skin', v, n, uv, trunkw(v), f)
print('얼굴 좌우 끝', RS(.75, 1.57), '코끝', SK[np.argmin(abs(yy - .757)), 66].round(3), '턱', SK[np.argmin(abs(yy - .70)), 66].round(3))
# 손
M_, hp, hn, hu, hsi, hsw, hfa = HM; bn = [b[0] for b in M_['bones']]
for S, s in (('L', 1), ('R', -1)):
    keepv = (hp[:, 0] * s > .50); fa = hfa[keepv[hfa].all(1)]; us = np.unique(fa); rm = np.zeros(len(hp), int); rm[us] = np.arange(len(us)); P = np.array([handpos(p, S) for p in hp[us]]); N_ = np.array([rot(conj(Q3[S]), a) for a in hn[us]]); w = Z(P)
    for k in range(4):
        for i, (b, q_) in enumerate(zip(hsi[us][:, k], hsw[us][:, k])):
            if q_ > 0: nm = bn[b]; w[i, B(nm if nm in idx else 'el' + S)] += q_
    put('hand', P, N_, np.tile([[.5, .5]], (len(P), 1)), w, rm[fa])
