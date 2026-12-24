# ==================================================== 옷
pt = lambda L: np.array([D(*p) for p in L])
TR_ = trimesh.Trimesh(hv, hf[(kd[hf] == 0).all(1) | (kd[hf] == 3).all(1)], process=False)
# 몸통: 매끈한 단면표 (너비, 앞 깊이, 뒤 깊이, 중심). 원화의 허리·가슴 너비를 따른다
BY = [.04, .12, .20, .28, .34, .40, .46, .50, .54, .58, .62]; BW = [.165, .150, .128, .104, .092, .093, .108, .124, .132, .128, .10]; BF = [.150, .143, .130, .112, .104, .112, .140, .150, .140, .115, .08]; BB = [.150, .140, .120, .100, .092, .090, .092, .094, .092, .086, .07]; BZ = [.165, .170, .178, .184, .186, .185, .182, .180, .176, .168, .155]
def body(y, a, off=0.):
    y, a = np.broadcast_arrays(np.asarray(y, float), a); c, s = np.cos(a), np.sin(a); p = 2.25; w_, d_ = ev(y, BW, BY), np.where(c > 0, ev(y, BF, BY), ev(y, BB, BY)); r = (abs(s / w_) ** p + abs(c / d_) ** p) ** (-1 / p)
    bust = .020 * np.exp(-((y - .485) / .055) ** 2) * np.exp(-((abs(a) - .50) / .33) ** 2); r = r + bust + off; return np.stack([r * s, y, ev(y, BZ, BY) + r * c], -1)
# --- 원화에서 옷감 그림 두 장 (앞, 뒤): 머리카락과 배경을 지운다
def clean(img, ylim):
    t = img.copy(); Y = np.arange(HT)[:, None]; lb, _ = nd.label(t.min(-1) > 236); bs = set(np.unique(np.r_[lb[0], lb[-1], lb[:, 0], lb[:, -1]])) - {0}; bg = np.isin(lb, list(bs) + [i + 1 for i, z_ in enumerate(nd.sum(np.ones_like(lb), lb, np.arange(1, lb.max() + 1))) if z_ > 400 and (lambda q_: abs(q_[1] - 975) > 170 or q_[0] > 620)(nd.center_of_mass(lb == i + 1))]); hl = hairlike(t) & (Y > ylim) & (abs(np.arange(WD)[None] - 975) > np.where(Y < 620, 165, 105) * (ylim < 400)); bad = nd.binary_dilation(bg | hl, iterations=5); o = feather_fill(t, bad); k = np.clip(nd.distance_transform_edt(bad) / 8, 0, 1)[..., None]; return o * (1 - k) + cv2.GaussianBlur(o, (0, 0), 16) * k
FT_, BT_ = clean(FR, 345), clean(BK, 430); bh = np.zeros((HT, WD), bool); Xb = np.arange(WD)[None]; Yb = np.arange(HT)[:, None]
bh |= (abs(Xb - 975) < 262) & (Yb > 380) & (Yb < 1090); k = cv2.GaussianBlur(bh.astype('f4'), (0, 0), 14)[..., None]; BT_ = BT_ * (1 - k) + RED.astype('f4') * k   # 등: 긴 머리와 매듭이 덮은 자리는 다홍 바탕
HU = HT + 960; FT_, BT_ = (np.concatenate([q_, q_[-960:]]) for q_ in (FT_, BT_))
# 앞 그림의 빈 윗자리에 가슴 옷감(0~440)을, 덧댄 아랫자리에 겉옷 몸판의 다홍 천을 또렷하게 새로 그려 넣는다
PE = cv2.imread(__file__.replace('build.py', 'peony.webp')).astype('f4'); lum = PE.max(-1) / 255; pet = ss(.16, .34, (PE[..., 2] - PE[..., 1]) / (PE[..., 2] + 1)); PE = np.where(pet[..., None] > 0, PE * (1 - pet[..., None]) + (lum[..., None] ** 1.35 * A(48, 42, 214) + ss(.80, 1, lum)[..., None] * A(20, 40, 30)) * pet[..., None], PE)
CL = np.zeros((440, 1400, 3), 'f4') + A(33, 31, 33); cyy, cxx = np.mgrid[0:440, 0:1400].astype('f4'); CL *= (1 + .16 * np.sin(cxx / 47 + cyy / 90))[..., None]
def stamp(cx0, cy0, r, sx, sy, sr, rot_=0, k=1.):  # 모란 그림의 (sx, sy) 둘레 sr를 r 크기로 찍는다
    M = cv2.getRotationMatrix2D((sx, sy), rot_, r / sr); M[:, 2] += A(cx0 - sx, cy0 - sy); w_ = cv2.warpAffine(PE, M, (1400, 440), flags=cv2.INTER_AREA if r < sr else cv2.INTER_CUBIC); m = 1 - ss(.86, 1.0, np.hypot(cxx - cx0, cyy - cy0) / r); a_ = (np.clip(w_.max(-1) / 70, 0, 1) * m * k)[..., None]; CL[:] = CL * (1 - a_) + w_ * a_
for q_ in range(-3, 4): stamp(700 + q_ * 205 + 60, 118 + 22 * (q_ % 2), 62, 250, 262, 70, 20 * q_, .8); stamp(700 + q_ * 205 - 45, 395 - 30 * (q_ % 2), 60, 640, 262, 64, 180 + 25 * q_, .8)
for i, (x_, y_) in enumerate([(-600, 180), (-470, 335), (-330, 165), (-165, 330), (0, 165), (165, 330), (330, 165), (470, 335), (600, 180)]): stamp(700 + x_, y_, 88, *[(158, 358, 128), (532, 352, 138), (905, 352, 132)][i % 3], 23 * i)
CL[:62] = A(226, 232, 238) * (1 - .10 * abs(cyy[:62, :, None] / 31 - 1) ** 3); CL[62:72] = CL[62:72] * .35; FT_[:440, :1400] = CL
ry_, rx_ = np.mgrid[0:320, 0:1984].astype('f4'); RD0 = np.median(FR[540:640, 740:800].reshape(-1, 3), 0); print('다홍', RD0); wst = ss(90, 290, ry_); RDC = RD0 * (1 + (.13 * np.sin(rx_ / 31 + .7 * np.sin(rx_ / 97)) + .07 * np.sin(rx_ / 13.7)) * wst + .05 * np.sin(rx_ / 60 + ry_ / 40) - .10 * ss(230, 319, ry_))[..., None]; FT_[HT:HT + 320] = RDC
# 소매 옷감: 가로 = 어깨선에서 아래로, 세로 = 어깨에서 소매 끝으로. 끝을 따라 모란 덩굴과 검은 띠를 두른다
sy_, sx_ = np.mgrid[0:640, 0:WD].astype('f4'); su, sw = sy_ / 640, sx_ / 1000; fd_ = (.10 * np.sin(sx_ / 58 + 1.4 * su * 3 + .8 * np.sin(sx_ / 170)) + .05 * np.sin(sx_ / 23 - su * 4)) * ss(.05, .35, su) * ss(.02, .12, sw)
# 덩굴은 747픽셀마다 되풀이한다. 셋째 꽃(905)이 다음 마디의 첫 꽃(158) 위에 그대로 포개져 이음매가 꽃 뒤에 숨는다
def vine():
    N, X0 = 5, 300; q_ = PE[40:492]; L_ = np.zeros((452, 747 * N + 1024, 3), 'f4'); yy, xx = np.mgrid[0:452, 0:1024].astype('f4')
    m = np.where(xx < 905, 1, 1 - ss(.94, 1., np.hypot((xx - 912) / 120, (yy - 325) / 106)))[..., None]
    for k in range(N)[::-1]: o = L_[:, 747 * k:747 * k + 1024]; o[:] = o * (1 - m) + q_ * m     # 앞 마디가 뒤 마디를 덮는다
    return cv2.resize(L_[:, X0:X0 + round(WD * 1024 / 700 * .928)], (WD, round(452 * 700 / 1024 * .86)), interpolation=cv2.INTER_AREA)
VINE = vine()
def sleevecloth(c0):
    T_ = (c0 * (1 - ss(0, .4, su))[..., None] + RD0 * ss(0, .4, su)[..., None]) * (1 + fd_ - .10 * ss(.45, .8, su))[..., None]; H_ = round(452 * 700 / 1024 * .86); st = VINE; y1 = round(.868 * 640); a_ = np.clip(st.max(-1) / 60, 0, 1)[..., None]; dk = cv2.GaussianBlur(a_[..., 0], (0, 0), 9)[..., None]; R_ = T_[y1 - H_:y1]; R_[:] = R_ * (1 - .45 * dk); R_[:] = R_ * (1 - a_) + st * a_
    bnd = (ss(.868, .872, su) * (1 - ss(.978, .982, su)))[..., None]; T_ = T_ * (1 - bnd) + A(32, 29, 31) * bnd
    for i in range(18):
        M = cv2.getRotationMatrix2D((345, 383), 40 * i, 30 / 56); M[:, 2] += A(55 + i * 112 - 345, .925 * 640 - 383); w_ = cv2.warpAffine(PE, M, (WD, 640), flags=cv2.INTER_AREA); m = 1 - ss(.85, 1, np.hypot(sx_ - 55 - i * 112, sy_ - .925 * 640) / 31); a_ = (np.clip(w_.max(-1) / 60, 0, 1) * m)[..., None]; T_ = T_ * (1 - a_) + w_ * a_
        x_ = 111 + i * 112; vine = np.exp(-((sy_ - .925 * 640 - 11 * np.sin((sx_ - x_) / 9)) / 1.5) ** 2) * (abs(sx_ - x_) < 24); T_ = T_ * (1 - vine[..., None]) + A(84, 150, 200) * vine[..., None]
    for y_, h_ in ((.868, 3.2), (.980, 3.2)): g_ = (1 - ss(h_ - 1, h_, abs(sy_ - y_ * 640)))[..., None]; T_ = T_ * (1 - g_) + GLD * g_
    return T_
FT_[HT + 320:] = sleevecloth(RD0); BT_[HT + 320:] = sleevecloth(RED.astype('f4'))
for n_, im in (('front', FT_), ('back', BT_)): cv2.imwrite(f'{OUT}/{n_}.webp', np.clip(im, 0, 255).astype('u1'), [cv2.IMWRITE_WEBP_QUALITY, 90])
fuv = lambda P: fpx(P) / A(WD, HU); buv = lambda P: bpx(P) / A(WD, HU); Dp = lambda L: np.array(L, float) * 1.15; Bp = lambda L: (np.array(L, float) - A(1240, 0)) * 2
# --- 가슴 옷(모란 무늬)과 허리띠
a = np.linspace(-np.pi, np.pi, 121); aa, Yg = np.meshgrid(a, np.linspace(.572, .425, 22)); top = .556 + .010 * np.cos(aa) + .006 * np.exp(-((abs(aa) - .5) / .3) ** 2); Yg = top + (Yg - .572) / (.572 - .425) * (top - .425); G = body(Yg, aa, .006); U = np.stack([700 + aa / 1.62 * 690, np.repeat(np.linspace(3, 437, 22)[:, None], 121, 1)], -1) / A(WD, HU); U[..., 0] = np.clip(U[..., 0], .002, 1398 / WD); wch = lambda P: shoulderw(P, trunkw(P)); solid('front', G, wch, uv=U, out=(G - A(0, 0, .18)) * A(1, 0, 1))
g0 = tube(body(top[0], a, .008), .0032, 8); solid('gold', g0, wch)
# --- 안치마: 실제 주름이 잡힌 검은 천
NP = 26; a = np.linspace(-np.pi, np.pi, NP * 8 + 1); y = np.linspace(.335, -.745, 40); aa, Yg = np.meshgrid(a, y); t = (.335 - Yg) / 1.08; pl = np.abs(((aa / (2 * np.pi) * NP) % 1) - .5) * 2; kk = .80 + .02 * t + (pl ** 1.4 - .5) * .085 * ss(.05, .7, t); kk = np.where(Yg > .2, np.interp(Yg, [.2, .335], [.80, .93]), kk); G = coat(Yg, aa, kk); G[..., 1] += .010 * np.sin(aa * 5) * ss(.8, 1, t); solid('black', G, lambda P: skirtw(P), uv=np.stack([2 + pl * .98, t], -1), out=(G - A(0, 0, .15)) * A(1, 0, 1))
# 겉치마 옷감: 가로 = 앞섶에서 옆으로 잰 천의 길이, 세로 = 허리에서 밑단. 앞섶을 타고 오르는 모란과 밑단의 모란 덩굴
PX, CW, CH = 1500, 1728, 1900; ky, kx = np.mgrid[0:CH, 0:CW].astype('f4'); kv, ku = ky / CH, kx / PX
PL = cv2.imread(__file__.replace('build.py', 'peony.webp')).astype('f4'); lu = PL.max(-1) / 255; pt_ = ss(.16, .34, (PL[..., 2] - PL[..., 1]) / (PL[..., 2] + 1)); cur = ss(250, 225, np.mgrid[0:512, 0:1024][0]); PC = np.where((pt_ > .02)[..., None], PL * (1 - pt_[..., None]) + (lu[..., None] ** 1.5 * A(46, 38, 205) + ss(.78, 1, lu)[..., None] * A(26, 46, 34)) * pt_[..., None], PL); lf = (1 - pt_) * (1 - cur) * (lu > .05); gy = A(70, 74, 66) * (lu[..., None] * 1.25) + A(92, 142, 190) * ss(.60, .95, lu)[..., None] * .8; PC = PC * (1 - lf[..., None]) + gy * lf[..., None]; PA = np.clip(PL.max(-1) / 62, 0, 1)
RC = RD0 * A(.96, .92, 1.04); CT = RC * (1 + (.12 * np.sin(kx / 74 + 1.2 * np.sin(kv * 4 + kx / 420)) + .06 * np.sin(kx / 31 - kv * 5)) * ss(.02, .3, kv) - .16 * ss(.55, 1, kv) + .07 * ss(.35, 0, kv))[..., None]
def press(sx, sy, sr, cx, cy, r, rot_=0., k=1., tone=False):  # 그림의 (sx, sy) 둘레 sr를 (cx, cy)에 r 크기로 수놓는다
    global CT
    M = cv2.getRotationMatrix2D((sx, sy), rot_, r / sr); M[:, 2] += A(cx - sx, cy - sy); fl = cv2.INTER_AREA if r < sr else cv2.INTER_CUBIC; c_ = cv2.warpAffine(PC, M, (CW, CH), flags=fl); a_ = cv2.warpAffine(PA.astype('f4'), M, (CW, CH), flags=cv2.INTER_LINEAR) * (1 - ss(.86, 1., np.hypot(kx - cx, ky - cy) / r)) * k
    if tone: CT = CT * (1 + (cv2.warpAffine(lu.astype('f4'), M, (CW, CH)) - .30)[..., None] * (a_ * .34)[..., None]); return
    sh_ = np.clip(cv2.GaussianBlur(a_.astype('f4'), (0, 0), 11), 0, 1); CT = CT * (1 - .42 * sh_[..., None]); CT = CT * (1 - a_[..., None]) + c_ * a_[..., None]
FL = [(158, 358, 128), (532, 352, 138), (905, 352, 132)]; SM = [(347, 382, 62), (747, 405, 64)]; BU = [(786, 310, 40), (602, 462, 34)]
for j in range(7):      # 바탕에 같은 색으로 짠 큰 모란
    for i in range(6): press(*FL[(i + j) % 3], 330 + i * 300 + 150 * (j % 2), 90 + j * 215, 118, 37 * i + 50 * j, 1., True)
H_ = 470; ST = cv2.resize(np.dstack([PC, PA * 255]).astype('f4'), (1160, H_ + 60), interpolation=cv2.INTER_AREA)[:H_ + 50]; ST = np.concatenate([ST[:, 30:850], ST[:, 30:850], ST[:, 30:850]], 1)[:, :CW]; ST[:, 800:840, 3] *= 1; ov = ST[..., 3:] / 255 * ss(0, .25, np.linspace(0, 1, len(ST)))[:, None, None]; R_ = CT[CH - 26 - len(ST):CH - 26]; R_[:] = R_ * (1 - .42 * cv2.GaussianBlur(ov, (0, 0), 13)[..., None]) * (1 - ov) + ST[..., :3] * ov   # 밑단 덩굴
for x_ in (820, 1640): press(*FL[1], x_ - 4, 1745, 122, 15); press(*SM[0], x_ + 6, 1838, 46, 60)      # 되풀이 이음매를 꽃으로 덮는다
for i, (x_, y_, r_) in enumerate([(120, 1660, 150), (105, 1440, 128), (98, 1240, 112), (88, 1068, 96), (80, 918, 80), (74, 796, 64)]): press(*FL[i % 3], x_ + 26 * (i % 2), y_, r_, 28 * i - 20)
for i, (x_, y_, r_) in enumerate([(262, 1545, 66), (236, 1340, 58), (30, 1335, 50), (208, 1150, 50), (188, 985, 44), (28, 990, 40), (90, 706, 40)]): press(*SM[i % 2], x_, y_, r_, 40 * i)
for q_ in ((70, 690, 230, .0), (80, 560, 170, .9)):     # 앞섶 위쪽: 피어오르는 금빛 연기
    x0_, yb, hh, ph = q_; t_ = np.linspace(0, 1, 240); xs = x0_ + 24 * np.sin(t_ * 8.5 + ph) * (1 - .3 * t_) + 34 * np.maximum(t_ - .8, 0) * 5 * np.cos((t_ - .8) * 16); ysn = yb - hh * t_
    for i in range(239): cv2.line(CT, (int(xs[i] * 8), int(ysn[i] * 8)), (int(xs[i + 1] * 8), int(ysn[i + 1] * 8)), (96, 150, 204), max(1, int(1.5 + 5 * np.sin(np.pi * min(t_[i] * 1.05, 1)) ** .8)), cv2.LINE_AA, 3)
CT *= (1 - .30 * ss(22 / PX, 0, abs(ku - 0)) )[..., None]
for d_, w0, w1 in ((kx, 15, 17), (CH - ky, 20, 22)): g_ = (1 - ss(w0, w1, d_))[..., None]; CT = CT * (1 - g_) + GLD * 1.0 * g_
for d_, w_ in ((kx, 27), (CH - ky, 33)): g_ = np.exp(-((d_ - w_) / 2.0) ** 2)[..., None]; CT = CT * (1 - g_) + GLD * g_
cv2.imwrite(OUT + '/coat.webp', np.clip(CT, 0, 255).astype('u1'), [cv2.IMWRITE_WEBP_QUALITY, 88])
# --- 겉치마: 앞섶에서 옆선까지는 앞 원화, 옆선에서 뒤트임까지와 가운데 뒤판은 뒤 원화
def panel(name, a0, a1, art, y0, y1, flip, off=1., cols=30, rows=44, arc0=None):  # a0(y), a1(y): 위에서 아래로 두 가장자리 방향. art: 같은 모양으로 놓인 원화 좌표 격자
    t = np.linspace(0, 1, rows); u = np.linspace(0, 1, cols); y_ = y0 + (y1 - y0) * t; Yg = np.repeat(y_[:, None], cols, 1); aa = a0(t)[:, None] * (1 - u) + a1(t)[:, None] * u; fo = 1 + .028 * np.sin(aa * 9 + 1) * ss(.25, 1, t)[:, None]; G = coat(Yg, aa, off * fo); G[..., 1] -= .02 * np.cos(aa) * ss(.7, 1, t)[:, None]; art = art / A(WD, HU) if arc0 is None else np.stack([(arc0[:, None] + np.c_[np.zeros(rows), np.cumsum(np.linalg.norm(np.diff(G, axis=1), axis=2), 1)]) * PX / CW, np.repeat(t[:, None] * .999, cols, 1)], -1); solid(name, G, skirtw, False, uv=art, out=(G - A(0, 0, .15)) * A(1, 0, 1)); return G
R_, C_ = 44, 30; fedge = lambda t: np.interp(t, [0, .08, .3, .6, 1], [.80, .66, .55, .50, .53]); one = lambda k: (lambda t: np.full(len(t), k)); SL = 2.55
for s in (1, -1):
    fx = (lambda P: P) if s < 0 else (lambda P: np.stack([2 * p0[2] - P[..., 0], P[..., 1]], -1)); e = curve(Dp([(768, 724), (740, 860), (712, 1100), (668, 1400), (620, 1700), (562, 2064)]), R_); si = curve(Dp([(715, 740), (655, 860), (622, 1010), (575, 1200), (500, 1430), (385, 1650), (212, 1872)]), R_); tp = curve(Dp([(768, 724), (715, 740)]), C_); bt = curve(Dp([(562, 2064), (470, 2018), (405, 1985), (365, 1955), (290, 1922), (212, 1872)]), C_)
    G = panel('coat', lambda t: s * fedge(t), one(s * 1.61), None, .335, -.905, s > 0, arc0=np.zeros(R_)); al_ = np.linalg.norm(np.diff(G, axis=1), axis=2).sum(1); E_ = G[:, 0]
    solid('gold', tube(np.r_[E_, G[-1][1:]] + A(0, 0, .001), .0045, 6, flat=.6), skirtw)
    # 뒤 원화는 좌우가 거울이므로 캐릭터 왼쪽(+x)이 그림 왼쪽
    bx = (lambda P: P) if s > 0 else (lambda P: np.stack([2 * p1[2] - P[..., 0], P[..., 1]], -1)); si = curve(Bp([(1612, 505), (1600, 600), (1575, 700), (1530, 830), (1460, 950), (1360, 1074)]), R_); sl = curve(Bp([(1690, 505), (1672, 640), (1650, 780), (1628, 920), (1605, 1050), (1582, 1178)]), R_); tp = curve(Bp([(1612, 505), (1690, 505)]), C_); bt = curve(Bp([(1360, 1074), (1410, 1110), (1465, 1140), (1520, 1163), (1582, 1178)]), C_)
    G = panel('coat', one(s * 1.61), one(s * SL), None, .335, -.905, s > 0, arc0=al_); BE_ = al_ + np.linalg.norm(np.diff(G, axis=1), axis=2).sum(1); solid('gold', tube(np.r_[G[-1], G[::-1, -1][1:]] - A(0, 0, .001), np.r_[np.full(C_, .0045), .0045 * ss(.42, .62, np.linspace(1, 0, R_)[1:]) + .0004], 6, flat=.6), skirtw)
for i, (v_, r_) in enumerate([(.865, 150), (.755, 128), (.655, 108), (.565, 90), (.485, 74), (.415, 60)]):  # 뒤트임을 타고 오르는 모란
    press(*FL[(i + 1) % 3], np.interp(v_, np.linspace(0, 1, R_), BE_) * PX - r_ * .86 - 20 * (i % 2), v_ * CH, r_, 35 * i + 10); press(*SM[i % 2], np.interp(v_ - .05, np.linspace(0, 1, R_), BE_) * PX - r_ * 1.9, (v_ - .05) * CH, r_ * .45, 40 * i)
cv2.imwrite(OUT + '/coat.webp', np.clip(CT, 0, 255).astype('u1'), [cv2.IMWRITE_WEBP_QUALITY, 88]); print('뒤트임 자리', (BE_[[0, 20, -1]] * PX).round())
tt = np.linspace(0, 1, R_); u = np.linspace(-1, 1, 60); aa = np.pi + u[None] * (np.pi - SL + .10) * np.ones((R_, 1)); Yg = np.repeat((.335 - 1.225 * tt)[:, None], 60, 1); pl = abs(((u * 1.5) % 1) - .5) * 2; G = coat(Yg, aa, .950 + .075 * (pl ** 1.5 - .5)[None] * ss(.1, .6, tt)[:, None]); l_ = Bp([(1690, 510), (1625, 1050)]); U = np.stack([p1[2] + u[None] * np.linspace(66, 190, R_)[:, None], np.repeat(np.linspace(1090, 2085, R_)[:, None], 60, 1)], -1); solid('coat', G, skirtw, False, uv=np.stack([(860 + u[None] * np.linspace(150, 420, R_)[:, None]) / CW, np.repeat(tt[:, None] * .999, 60, 1)], -1), out=A(0, 0, -1))
# --- 겉옷 몸판: 등 전체와 옆, 앞은 원화의 깃선까지. 어깨에서 목 뒤로 매끈하게 올라간다
cy = [.655, .62, .585, .55, .50, .455, .40, .335]; ca = np.radians([95, 62, 50, 45, 45, 47, 49, 47]); CY = [.300, .40, .47, .52, .555, .585, .61, .635, .665]; 
def shell(y, a, off=.022):  # 어깨까지 덮는 겉옷 면. 허리에서는 몸에 붙는다
    y, a = np.broadcast_arrays(np.asarray(y, float), a); off = off - .013 * (1 - ss(.42, .495, y)); c, s = np.cos(a), np.sin(a); off = off + .011 * np.exp(-((y - .525) / .045) ** 2) * ss(.45, .80, np.abs(np.arctan2(s, c))) * ss(2.0, 1.5, np.abs(np.arctan2(s, c)));   # 가슴 옆은 안쪽 옷이 비집고 나오지 않게 띄운다
    wd = ev(y, [.092, .088, .110, .134, .148, .136, .105, .074, .054][::-1], CY[::-1]); fd = ev(y, [.100, .102, .138, .150, .138, .112, .084, .064, .052][::-1], CY[::-1]); bd = ev(y, [.092, .086, .094, .098, .096, .088, .076, .064, .056][::-1], CY[::-1]); zc_ = ev(y, [.185, .185, .182, .178, .172, .164, .156, .150, .146][::-1], CY[::-1]); p = 2.2; r = (abs(s / wd) ** p + abs(c / np.where(c > 0, fd, bd)) ** p) ** (-1 / p); return np.stack([(r + off) * s, y, zc_ + (r + off) * c], -1)
low = lambda G: np.concatenate([G[..., :1], np.where(G[..., 1:2] > .57, .57 + (G[..., 1:2] - .57) * .64, G[..., 1:2]), G[..., 2:]], -1)   # 깃과 어깨선을 낮춰 목이 길게 드러나게 한다
rows, half_ = 46, 56; yy_ = np.linspace(.665, .322, rows); ae = ev(yy_, ca, cy); u = np.linspace(0, 1, 2 * half_ + 1); aa = ae[:, None] + (2 * np.pi - 2 * ae[:, None]) * u[None]; Yg = np.repeat(yy_[:, None], len(u), 1); G = shell(Yg, aa); k = ss(.44, .335, 0) if 0 else (1 - ss(.335, .44, Yg))[..., None]; G = G * (1 - k) + coat(np.maximum(Yg, .335), aa, 1.004) * k; G[..., 1] = Yg; G = low(G); wsh = lambda P: shoulderw(P, trunkw(P))
UC = np.stack([992 + (aa / np.pi - 1) * 980, np.interp(Yg, [.322, .665], [HT + 317, HT + 3])], -1); SG = G; solid('front', G, wsh, False, out=(G - A(0, 0, .165)) * A(1, 0, 1), uv=UC / A(WD, HU))
# --- 검은 깃: 앞섶을 따라 올라가 목 뒤에 선다. 두께가 있는 띠와 양쪽 금선
Lc = []; ys = np.linspace(.340, .668, 60)
el_ = np.array([shell(q_, ev(q_, ca, cy), .026) for q_ in ys]); nb = np.linspace(ev(.668, ca, cy), np.pi, 24)[1:]; el2 = np.array([shell(.668 + .012 * np.sin((q_ - nb[0]) / (np.pi - nb[0]) * np.pi / 2), q_, .020) for q_ in nb]); E1 = np.r_[el_, el2]; E1 = np.r_[E1, (E1 * A(-1, 1, 1))[::-1][1:]]; wid = np.interp(E1[:, 1], [.34, .42, .47, .52, .57, .62, .67], [.004, .006, .010, .024, .036, .040, .036])
ang = np.arctan2(E1[:, 0], E1[:, 2] - ev(E1[:, 1], BZ, BY)); inn = np.zeros_like(E1)
for i, p in enumerate(E1): da = wid[i] / .115 * (1 - ss(.60, .665, p[1])); q_ = shell(p[1] + wid[i] * .95 * ss(.60, .665, p[1]), np.arctan2(p[0], p[2] - .165) - np.sign(p[0] or 1) * da, .020 - .012 * ss(.60, .67, p[1])); inn[i] = q_ + A(0, 0, .002)
E1, inn = (nd.gaussian_filter1d(q_, 2.6, axis=0, mode='nearest') for q_ in (E1, inn)); m_ = (E1 + inn) / 2; nrm = np.stack([m_[:, 0], 0 * m_[:, 0], m_[:, 2] - .165], 1); nrm /= np.linalg.norm(nrm, axis=1, keepdims=True); m_ += nrm * .004; G = np.stack([E1, E1 * .75 + inn * .25 + nrm * .004, m_, E1 * .25 + inn * .75 + nrm * .004, inn, m_ - nrm * .010, E1], 1); G, E1, inn = low(G), low(E1), low(inn); OCOL = np.concatenate([G.reshape(-1, 3), E1 + nrm * .0036, inn + nrm * .003]); solid('black', G, wsh, True, True)
tubes('gold', E1, .0036, wsh); tubes('gold', inn, .0028, wsh)
# --- 소매: 어깨선·위선·밑선·소맷부리 네 곡선으로 뜬 옷본 두 장(앞, 뒤)을 맞붙인다
Rw, Cu = 34, 44
topc = [(712, 420), (668, 446), (615, 498), (560, 560), (500, 628), (400, 712), (304, 806)]; armp = [(712, 420), (710, 490), (704, 590)]; botc = [(704, 590), (672, 730), (640, 850), (622, 960), (580, 1110), (530, 1235), (455, 1345), (382, 1418)]; cufF = [(338, 776), (366, 790), (398, 905), (428, 1050), (432, 1200), (412, 1330), (382, 1418)]; cufB = [(338, 776), (340, 860), (322, 1010), (342, 1190), (382, 1418)]
bt_ = [(1590, 235), (1545, 305), (1500, 370), (1460, 410), (1415, 462)]; ba_ = [(1590, 235), (1598, 300), (1602, 360)]; bb_ = [(1602, 360), (1588, 550), (1560, 650), (1516, 735), (1460, 812)]; bc_ = [(1420, 458), (1452, 500), (1478, 570), (1488, 660), (1484, 740), (1460, 815)]
def sleeve(s):
    Rs, Rw = globals()['Rw'], 181; pick = np.unique(np.round(np.linspace(0, 1, Rs + 14) ** 1.7 * (Rw - 1)).astype(int))     # 어깨선과 소매 끝 모서리에 줄을 촘촘히 놓는다
    S = 'L' if s > 0 else 'R'; sgn = A(-s, 1); wf = lambda P: armw(P, S)
    for side, cu, name in ((1, cufF, 'front'), (-1, cufB, 'back')):
        tq = curve(Dp(topc[:-1] + [cu[0]]), Cu); art = coons(tq, curve(Dp(botc), Cu), curve(Dp(armp), Rw), curve(Dp(cu), Rw)); xy = np.stack([(art[..., 0] - p0[2]) / (p0[0] * 1e3), (p0[3] - art[..., 1]) / (p0[1] * 1e3)], -1) * sgn
        u, w_ = np.meshgrid(np.linspace(0, 1, Cu), np.linspace(0, 1, Rw)); zc_ = np.interp(u, [0, .45, 1], [.150, .156, .172]) - .025 * w_ ** 1.5 * u; hm_ = np.interp(u, [0, .15, .5, 1], [.074, .060, .050, .052]); pr = np.sqrt(np.clip(w_ * (2 * .16 - w_), 0, None)) / .16 * (w_ < .16) + (w_ >= .16) * (1 - .62 * ss(.16, .75, w_)); pr = np.where(u < .25, pr * (u / .25) + np.sqrt(np.clip(1 - (2 * w_ - 1) ** 2, 0, 1)) * (1 - u / .25), pr) * np.sqrt(np.clip((1 - w_) / .06, 0, 1))
        fold = (.0055 * np.sin(u * 17 + w_ * 3.0 * side) + .004 * np.sin(u * 31 - w_ * 5)) * ss(.12, .4, w_) * (1 - ss(.9, 1, w_)); z = zc_ + side * (hm_ * pr + fold); G = np.concatenate([xy, z[..., None]], -1); G[..., 1] += .036 * u ** 1.6 * (1 - ss(0, .5, w_)); G[..., 0] += s * .012 * u ** 1.6 * (1 - ss(0, .5, w_))
        if side > 0: U = art if s < 0 else np.stack([2 * p0[2] - art[..., 0], art[..., 1]], -1)
        else: U = coons(curve(Bp(bt_), Cu), curve(Bp(bb_), Cu), curve(Bp(ba_), Rw), curve(Bp(bc_), Rw)); U = U if s > 0 else np.stack([2 * p1[2] - U[..., 0], U[..., 1]], -1)
        ds = np.linalg.norm(np.diff(G, axis=0), axis=2); arc = np.r_[np.zeros((1, G.shape[1])), np.cumsum(ds, 0)]     # 무늬가 늘어나지 않게 천의 실제 길이대로 입힌다
        U = np.stack([4 + np.clip(arc / .5, 0, 1.97) * 1000, HT + 322 + u * 636], -1); assert arc.max() < .985, arc.max(); print('소매 길이', name, arc.max().round(3)); G, U = G[pick], U[pick]
        solid(name, G, wf, False, uv=U / A(WD, HU), out=A(0, 0, side)); tubes('gold', G[:, -1], .0022, wf)
    # 손목을 감싸는 검은 속소매와 금테
    sh, el, wr = ARM[S]; d_ = (wr - el) / np.linalg.norm(wr - el); path = np.array([wr + d_ * k for k in np.linspace(-.066, -.006, 8)]); solid('black', tube(path, np.linspace(.031, .0275, 8), 20), lambda P: armw(P, S, False)); solid('gold', tube(np.array([wr + d_ * k for k in (-.012, -.010, -.005, -.003)]), np.array([.0272, .0292, .0292, .0272]), 20), lambda P: armw(P, S, False))
sleeve(1); sleeve(-1)
# --- 앞 띠 두 줄과 허리 술, 다리와 장화
def strip(x0, x1, y0, y1, w_, off):
    y_ = np.linspace(y0, y1, 26); c_ = np.linspace(x0, x1, 26); P = []
    for q_, c1 in zip(y_, c_): a_ = [np.arcsin(np.clip((c1 + k * w_) / (ev(q_, SW) * .9), -1, 1)) for k in (-1, 1)]; P.append([coat(np.array(q_), k, .90 + off) for k in a_])
    return np.array(P)
for s in (1, -1):
    G = strip(s * .062, s * .066, .318, -.268, .011, .0); G = np.stack([G[:, 0], G.mean(1) + A(0, 0, .002), G[:, 1]], 1); solid('black', G, skirtw, False, False); solid('black', G[:, ::-1] - A(0, 0, .002), skirtw, False, False)
    for k in (0, 2): tubes('gold', G[:, k], .0012, skirtw, seg=5)
    e_ = G[-1]; tubes('gold', e_, .0024, skirtw, seg=6); q_ = e_[1]; solid('gold', tube(np.array([q_ + A(0, -h_, .001) for h_ in (0, .006, .014, .055, .058)]), np.array([.0022, .0052, .0040, .0068, .0010]), 9), skirtw)
    path = np.array([[s * x_, y_, z_] for x_, y_, z_ in [(.103, -.02, .175), (.110, -.25, .150), (.114, -.44, .124), (.114, -.60, .105)]]); solid('black', tube(curve(path, 14), np.linspace(.075, .045, 14), 16), legw)
    rings = [(-.52, .110, .108, .053, .055), (-.60, .113, .104, .051, .053), (-.70, .115, .098, .046, .048), (-.78, .115, .096, .041, .043), (-.83, .115, .098, .038, .043), (-.87, .116, .108, .038, .055), (-.900, .117, .130, .040, .083), (-.925, .118, .150, .041, .108), (-.945, .119, .158, .040, .118), (-.957, .119, .160, .038, .116), (-.960, .119, .160, .002, .004)]
    rg = curve(np.array(rings), 40); th_ = np.linspace(0, 2 * np.pi, 29); G = np.array([[(s * r[1] + r[3] * np.sin(q_), r[0], r[2] + r[4] * np.cos(q_)) for q_ in th_] for r in rg]); toe = np.clip((G[..., 2] - .19) / .09, 0, 1); G[..., 0] = s * .118 + (G[..., 0] - s * .118) * (1 - .55 * toe ** 1.5); G[..., 1] -= .012 * toe * (G[..., 1] > -.94); solid('boot', G, legw)
    rn = np.arange(40); bs = lambda y_, q_, o=.0012: (lambda ii, jj: (lambda P: P + o * np.stack([np.sin(q_), 0 * q_, np.cos(q_)], 1))(np.stack([nd.map_coordinates(G[..., c_], [ii, jj], order=1) for c_ in range(3)], 1)))(np.interp(-np.asarray(y_), -rg[:, 0], rn), (np.asarray(q_) % (2 * np.pi)) / (2 * np.pi) * 28)
    gl = lambda y_, q_, r_=.0020: tubes('gold', bs(*np.broadcast_arrays(np.asarray(y_, float), np.asarray(q_, float))), r_, legw, seg=6)
    q_ = np.linspace(-np.pi, np.pi, 49); gl(-.842 + .020 * np.exp(-(abs(q_) / .55) ** 1.3), q_); gl(np.full(49, -.950), q_, .0026); q_ = np.linspace(-1.75, 1.75, 31); gl(-.936 + .030 * (1 - abs(q_) / 1.75) ** .8, q_)
    gl(np.linspace(-.690, -.808, 14), np.zeros(14), np.interp(np.linspace(0, 1, 14), [0, .12, .5, .62, 1], [.0008, .0034, .0022, .0014, .0010]))
    for m_ in (1, -1): c_ = curve([(-.772, 0), (-.752, .20), (-.728, .36), (-.708, .26), (-.712, .13), (-.722, .16)], 18); gl(c_[:, 0], c_[:, 1] * m_, np.linspace(.0024, .0010, 18))
# --- 허리띠: 겉옷 위로 허리를 조인다. 옷과 몸 어디보다도 바깥에 놓이게 둘레를 잰다
ob = np.linspace(.458, .318, 27); oa = np.linspace(-np.pi, np.pi, 121); OR = np.zeros((27, 121)); polar = lambda P: (np.arctan2(P[:, 0], P[:, 2] - .185), np.hypot(P[:, 0], P[:, 2] - .185))
for i, y_ in enumerate(ob):
    ps = [polar(body(np.full(181, y_), np.linspace(-np.pi, np.pi, 181), .007))]
    for src in (SG, OCOL): yy__ = src[..., 1].reshape(-1); m = abs(yy__ - y_) < .008; ps.append(polar(src.reshape(-1, 3)[m]))
    for a_, r_ in ps: j = np.round((a_ + np.pi) / (2 * np.pi) * 120).astype(int); np.maximum.at(OR[i], j, r_)
OR = np.maximum(OR, OR[:, ::-1]); OR = nd.maximum_filter(OR, (1, 5), mode=('nearest', 'wrap')); OR = nd.gaussian_filter(OR, (3, 5), mode=('nearest', 'wrap')) + .003
v_ = np.linspace(0, 1, 27)[:, None]; OF = OR + .0032 * (((v_ * 4.2 + .22 * np.sin(oa * 1.5)[None]) % 1) ** 2) + .003 * (1 - abs(2 * v_ - 1) ** 6); osurf = lambda y_, a_, o=0.: (lambda y_, a_: (lambda r_: np.stack([r_ * np.sin(a_), y_, .185 + r_ * np.cos(a_)], -1))(nd.map_coordinates(OF, [np.interp(-np.asarray(y_), -ob, np.arange(27)), (np.asarray(a_) + np.pi) / (2 * np.pi) * 120], order=1, mode='nearest') + o))(*np.broadcast_arrays(np.atleast_1d(np.asarray(y_, float)), np.atleast_1d(np.asarray(a_, float))))
G = osurf(np.repeat(ob[:, None], 121, 1), np.repeat(oa[None], 27, 0)); solid('black', G, trunkw, out=(G - A(0, 0, .185)) * A(1, 0, 1))
for i in (0, -1): solid('black', tube(G[i], .0042, 8), trunkw)
print('허리띠 반너비', G[..., 0].max().round(3))
# --- 금 매듭: 맞물린 두 고리, 두 줄 끈, 꽃잎 끝장식
KY = .390; Rf = float(OF[13, 60])
def on(x, y_, o): x, y_ = np.asarray(x, float), np.asarray(y_, float); return osurf(y_, np.arcsin(np.clip(x / Rf, -1, 1)), o)
kn = lambda x, y_, o, r_, seg=8: tubes('gold', on(x, KY + np.asarray(y_), o), r_, trunkw, seg=seg)
for h in (.0125, -.0125): solid('gold', tube(osurf(np.full(121, KY + h), oa, .0018), .0024, 7), trunkw)
q_ = np.linspace(0, 2 * np.pi, 57)
for s in (1, -1):
    kn(s * .0215 + .0340 * np.cos(q_), .0340 * np.sin(q_), .0050 + s * .0022 * np.sin(2 * q_), .0029); kn(s * .0215 + .0262 * np.cos(q_), .0262 * np.sin(q_), .0040 - s * .0018 * np.sin(2 * q_), .0016, 6)
    p_ = np.linspace(-.35, 2.6, 26); kn(s * (.0300 + .0165 * np.cos(p_ - 1.6)), -.0300 + .0150 * np.sin(p_ - 1.6), .0045, .0020, 6)
def gem(c, up, w_, h_): t_ = np.linspace(-1, 1, 9); solid('gold', tube(c + np.outer(t_ * h_, up), np.maximum(w_ * (1 - abs(t_) ** 1.4), .0003), 8, flat=.6), trunkw)
for x_, h, u_ in ((0, .041, (0, 1, 0)), (0, -.041, (0, 1, 0)), (.0560, 0, (1, 0, 0)), (-.0560, 0, (1, 0, 0))): gem(on(x_, KY + h, .007)[0], A(*u_), .0062, .0095)
# --- 허리에서 늘어진 끈과 술
fz = lambda y_, x=0.: ev(y_, SZ) + ev(y_, SD) * .93 * np.sqrt(np.clip(1 - (x / (ev(y_, SW) * .93)) ** 2, 0, 1)) + .006
for s in (1, -1): t_ = np.linspace(0, 1, 18); x_, y_ = s * .060 * (1 - t_), .322 - .020 * np.sin(np.pi * t_ * .62); tubes('gold', np.stack([x_, y_, np.maximum(fz(y_, x_), osurf(y_ * 0 + .32, np.arcsin(x_ / Rf))[:, 2] + .004)], 1), .0020, trunkw, seg=6)
y_ = np.linspace(.330, .118, 44); z_ = np.maximum(fz(y_), np.interp(y_, [.22, .32], [0, osurf(.32, 0.)[0, 2] + .005])); solid('gold', tube(np.stack([0 * y_, y_, z_], 1), .0023 + .0008 * (np.arange(44) % 2), 7), skirtw)
pf = [(.122, .0005), (.120, .0050), (.114, .0058), (.110, .0024), (.107, .0050), (.066, .0088), (.062, .0084), (.0615, .0005)]; q_ = np.linspace(0, 2 * np.pi, 15); solid('gold', np.array([[(r * np.sin(k), h, float(fz(h)) + .003 + r * np.cos(k)) for k in q_] for h, r in pf]), skirtw)
