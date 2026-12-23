# ==================================================== 옷
pt = lambda L: np.array([D(*p) for p in L])
TR_ = trimesh.Trimesh(hv, hf[(kd[hf] == 0).all(1) | (kd[hf] == 3).all(1)], process=False)
# 몸통: 매끈한 단면표 (너비, 앞 깊이, 뒤 깊이, 중심). 원화의 허리·가슴 너비를 따른다
BY = [.04, .12, .20, .28, .34, .40, .46, .50, .54, .58, .62]; BW = [.165, .150, .128, .108, .099, .100, .112, .124, .132, .128, .10]; BF = [.150, .143, .132, .118, .110, .118, .140, .150, .140, .115, .08]; BB = [.150, .140, .120, .100, .092, .090, .092, .094, .092, .086, .07]; BZ = [.165, .170, .178, .184, .186, .185, .182, .180, .176, .168, .155]
def body(y, a, off=0.):
    y, a = np.broadcast_arrays(np.asarray(y, float), a); c, s = np.cos(a), np.sin(a); p = 2.25; w_, d_ = ev(y, BW, BY), np.where(c > 0, ev(y, BF, BY), ev(y, BB, BY)); r = (abs(s / w_) ** p + abs(c / d_) ** p) ** (-1 / p)
    bust = .020 * np.exp(-((y - .485) / .055) ** 2) * np.exp(-((abs(a) - .50) / .33) ** 2); r = r + bust + off; return np.stack([r * s, y, ev(y, BZ, BY) + r * c], -1)
# --- 원화에서 옷감 그림 두 장 (앞, 뒤): 머리카락과 배경을 지운다
def clean(img, ylim):
    t = img.copy(); Y = np.arange(HT)[:, None]; lb, _ = nd.label(t.min(-1) > 236); bs = set(np.unique(np.r_[lb[0], lb[-1], lb[:, 0], lb[:, -1]])) - {0}; bg = np.isin(lb, list(bs) + [i + 1 for i, z_ in enumerate(nd.sum(np.ones_like(lb), lb, np.arange(1, lb.max() + 1))) if z_ > 3000 and abs(nd.center_of_mass(lb == i + 1)[1] - 975) > 170]); hl = hairlike(t) & (Y > ylim) & (abs(np.arange(WD)[None] - 975) > (165 if ylim < 400 else 0)); bad = nd.binary_dilation(bg | hl, iterations=5); return feather_fill(t, bad)
FT_, BT_ = clean(FR, 345), clean(BK, 430); bh = np.zeros((HT, WD), bool); Xb = np.arange(WD)[None]; Yb = np.arange(HT)[:, None]
bh |= (abs(Xb - 975) < 262) & (Yb > 380) & (Yb < 1090); k = cv2.GaussianBlur(bh.astype('f4'), (0, 0), 14)[..., None]; BT_ = BT_ * (1 - k) + RED.astype('f4') * k   # 등: 긴 머리와 매듭이 덮은 자리는 다홍 바탕
for n_, im in (('front', FT_), ('back', BT_)): cv2.imwrite(f'{OUT}/{n_}.webp', np.clip(im, 0, 255).astype('u1'), [cv2.IMWRITE_WEBP_QUALITY, 90])
fuv = lambda P: fpx(P) / A(WD, HT); buv = lambda P: bpx(P) / A(WD, HT); Dp = lambda L: np.array(L, float) * 1.15; Bp = lambda L: (np.array(L, float) - A(1240, 0)) * 2
# --- 가슴 옷(모란 무늬)과 허리띠
a = np.linspace(-np.pi, np.pi, 121); aa, Yg = np.meshgrid(a, np.linspace(.572, .425, 22)); top = .556 + .010 * np.cos(aa) + .006 * np.exp(-((abs(aa) - .5) / .3) ** 2); Yg = top + (Yg - .572) / (.572 - .425) * (top - .425); G = body(Yg, aa, .006); U = fuv(np.stack([np.clip(G[..., 0], -.112, .112), np.interp(G[..., 1], [.425, .565], [.452, .572])], -1)); solid('front', G, trunkw, uv=U, out=(G - A(0, 0, .18)) * A(1, 0, 1))
g0 = tube(body(top[0], a, .008), .0032, 8); solid('gold', g0, trunkw)
Yg = np.meshgrid(a, np.linspace(.452, .322, 16))[1]; G = body(Yg, aa[:16], .013 + .004 * np.cos((Yg - .387) / .065 * np.pi / 2)); U = fuv(np.stack([np.clip(np.sin(np.clip(aa[:16], -1.5, 1.5)) * .112, -.098, .098), Yg], -1)); solid('front', G, trunkw, uv=U, out=(G - A(0, 0, .18)) * A(1, 0, 1))
for y_ in (.452, .322): solid('black', tube(body(np.full(121, y_), a, .012), .0045, 8), trunkw)
# --- 안치마: 실제 주름이 잡힌 검은 천
NP = 26; a = np.linspace(-np.pi, np.pi, NP * 8 + 1); y = np.linspace(.335, -.745, 40); aa, Yg = np.meshgrid(a, y); t = (.335 - Yg) / 1.08; pl = np.abs(((aa / (2 * np.pi) * NP) % 1) - .5) * 2; kk = .80 + .02 * t + (pl ** 1.4 - .5) * .085 * ss(.05, .7, t); kk = np.where(Yg > .2, np.interp(Yg, [.2, .335], [.80, .93]), kk); G = coat(Yg, aa, kk); G[..., 1] += .010 * np.sin(aa * 5) * ss(.8, 1, t); solid('black', G, lambda P: skirtw(P), uv=np.stack([aa / (2 * np.pi) * 2, t], -1), out=(G - A(0, 0, .15)) * A(1, 0, 1))
# --- 겉치마: 앞섶에서 옆선까지는 앞 원화, 옆선에서 뒤트임까지와 가운데 뒤판은 뒤 원화
def panel(name, a0, a1, art, y0, y1, flip, off=1., cols=30, rows=44):  # a0(y), a1(y): 위에서 아래로 두 가장자리 방향. art: 같은 모양으로 놓인 원화 좌표 격자
    t = np.linspace(0, 1, rows); u = np.linspace(0, 1, cols); y_ = y0 + (y1 - y0) * t; Yg = np.repeat(y_[:, None], cols, 1); aa = a0(t)[:, None] * (1 - u) + a1(t)[:, None] * u; fo = 1 + .028 * np.sin(aa * 9 + 1) * ss(.25, 1, t)[:, None]; G = coat(Yg, aa, off * fo); G[..., 1] -= .02 * np.cos(aa) * ss(.7, 1, t)[:, None]; solid(name, G, skirtw, False, uv=art / A(WD, HT), out=(G - A(0, 0, .15)) * A(1, 0, 1)); return G
R_, C_ = 44, 30; fedge = lambda t: np.interp(t, [0, .08, .3, .6, 1], [.80, .66, .55, .50, .53]); one = lambda k: (lambda t: np.full(len(t), k)); SL = 2.55
for s in (1, -1):
    fx = (lambda P: P) if s < 0 else (lambda P: np.stack([2 * p0[2] - P[..., 0], P[..., 1]], -1)); e = curve(Dp([(768, 724), (740, 860), (712, 1100), (668, 1400), (620, 1700), (562, 2064)]), R_); si = curve(Dp([(715, 740), (655, 860), (622, 1010), (575, 1200), (500, 1430), (385, 1650), (212, 1872)]), R_); tp = curve(Dp([(768, 724), (715, 740)]), C_); bt = curve(Dp([(562, 2064), (470, 2018), (405, 1985), (365, 1955), (290, 1922), (212, 1872)]), C_)
    G = panel('front', lambda t: s * fedge(t), one(s * 1.61), fx(coons(tp, bt, e, si)), .335, -.905, s > 0); E_ = G[:, 0]
    solid('gold', tube(np.r_[E_, G[-1][1:]] + A(0, 0, .001), .0045, 6, flat=.6), skirtw)
    # 뒤 원화는 좌우가 거울이므로 캐릭터 왼쪽(+x)이 그림 왼쪽
    bx = (lambda P: P) if s > 0 else (lambda P: np.stack([2 * p1[2] - P[..., 0], P[..., 1]], -1)); si = curve(Bp([(1612, 505), (1600, 600), (1575, 700), (1530, 830), (1460, 950), (1360, 1074)]), R_); sl = curve(Bp([(1690, 505), (1672, 640), (1650, 780), (1628, 920), (1605, 1050), (1582, 1178)]), R_); tp = curve(Bp([(1612, 505), (1690, 505)]), C_); bt = curve(Bp([(1360, 1074), (1410, 1110), (1465, 1140), (1520, 1163), (1582, 1178)]), C_)
    G = panel('back', one(s * 1.61), one(s * SL), bx(coons(tp, bt, si, sl)), .335, -.905, s > 0); solid('gold', tube(np.r_[G[-1], G[::-1, -1][1:]] - A(0, 0, .001), np.r_[np.full(C_, .0045), .0045 * ss(.42, .62, np.linspace(1, 0, R_)[1:]) + .0004], 6, flat=.6), skirtw)
tt = np.linspace(0, 1, R_); u = np.linspace(-1, 1, 60); aa = np.pi + u[None] * (np.pi - SL + .10) * np.ones((R_, 1)); Yg = np.repeat((.335 - 1.16 * tt)[:, None], 60, 1); pl = abs(((u * 3.5) % 1) - .5) * 2; G = coat(Yg, aa, .955 + .03 * (pl ** 2 - .5)[None] * ss(.1, .6, tt)[:, None]); l_ = Bp([(1690, 510), (1625, 1050)]); U = np.stack([p1[2] + u[None] * np.linspace(66, 190, R_)[:, None], np.repeat(np.linspace(1090, 2085, R_)[:, None], 60, 1)], -1); solid('back', G, skirtw, False, uv=U / A(WD, HT), out=A(0, 0, -1))
# --- 겉옷 몸판: 등 전체와 옆, 앞은 원화의 깃선까지. 어깨에서 목 뒤로 매끈하게 올라간다
cy = [.655, .62, .585, .55, .50, .455, .40, .335]; ca = np.radians([95, 62, 50, 45, 45, 47, 49, 47]); CY = [.300, .40, .47, .52, .555, .585, .61, .635, .665]; 
def shell(y, a, off=.022):  # 어깨까지 덮는 겉옷 면
    y, a = np.broadcast_arrays(np.asarray(y, float), a); c, s = np.cos(a), np.sin(a); wd = ev(y, [.112, .108, .122, .139, .148, .136, .105, .074, .054][::-1], CY[::-1]); fd = ev(y, [.122, .124, .150, .152, .138, .112, .084, .064, .052][::-1], CY[::-1]); bd = ev(y, [.108, .100, .100, .100, .096, .088, .076, .064, .056][::-1], CY[::-1]); zc_ = ev(y, [.185, .185, .182, .178, .172, .164, .156, .150, .146][::-1], CY[::-1]); p = 2.2; r = (abs(s / wd) ** p + abs(c / np.where(c > 0, fd, bd)) ** p) ** (-1 / p); return np.stack([(r + off) * s, y, zc_ + (r + off) * c], -1)
low = lambda G: np.concatenate([G[..., :1], np.where(G[..., 1:2] > .57, .57 + (G[..., 1:2] - .57) * .64, G[..., 1:2]), G[..., 2:]], -1)   # 깃과 어깨선을 낮춰 목이 길게 드러나게 한다
rows, half_ = 46, 56; yy_ = np.linspace(.665, .322, rows); ae = ev(yy_, ca, cy); u = np.linspace(0, 1, 2 * half_ + 1); aa = ae[:, None] + (2 * np.pi - 2 * ae[:, None]) * u[None]; Yg = np.repeat(yy_[:, None], len(u), 1); G = shell(Yg, aa); k = ss(.44, .335, 0) if 0 else (1 - ss(.335, .44, Yg))[..., None]; G = G * (1 - k) + coat(np.maximum(Yg, .335), aa, 1.004) * k; G[..., 1] = Yg; G = low(G); wsh = lambda P: shoulderw(P, trunkw(P))
fr_ = np.cos(aa) > -.05; U = np.where(fr_[..., None], fuv(np.stack([np.clip(abs(G[..., 0]), .128, .152) * np.sign(G[..., 0]), np.clip(Yg, .47, .60)], -1)), buv(np.stack([G[..., 0], Yg], -1))); 
i = np.where(fr_.all(0) | (np.cos(aa[20]) > -.05))[0]; k1 = [j for j in i if j < half_][-1]; k2 = [j for j in i if j > half_][0]
RD_ = (G - A(0, 0, .165)) * A(1, 0, 1); solid('front', G[:, :k1 + 1], wsh, False, out=RD_[:, :k1 + 1], uv=fuv(np.stack([np.clip(abs(G[:, :k1 + 1, 0]), .130, .150), np.clip(Yg[:, :k1 + 1], .48, .60)], -1))); solid('front', G[:, k2:], wsh, False, out=RD_[:, k2:], uv=fuv(np.stack([-np.clip(abs(G[:, k2:, 0]), .130, .150), np.clip(Yg[:, k2:], .48, .60)], -1))); solid('back', G[:, k1:k2 + 1], wsh, False, out=RD_[:, k1:k2 + 1], uv=buv(np.stack([G[:, k1:k2 + 1, 0], np.clip(Yg[:, k1:k2 + 1], .3, .60)], -1)))
# --- 검은 깃: 앞섶을 따라 올라가 목 뒤에 선다. 두께가 있는 띠와 양쪽 금선
Lc = []; ys = np.linspace(.340, .668, 60)
el_ = np.array([shell(q_, ev(q_, ca, cy), .026) for q_ in ys]); nb = np.linspace(ev(.668, ca, cy), np.pi, 24)[1:]; el2 = np.array([shell(.668 + .012 * np.sin((q_ - nb[0]) / (np.pi - nb[0]) * np.pi / 2), q_, .020) for q_ in nb]); E1 = np.r_[el_, el2]; E1 = np.r_[E1, (E1 * A(-1, 1, 1))[::-1][1:]]; wid = np.interp(E1[:, 1], [.34, .42, .47, .52, .57, .62, .67], [.004, .006, .010, .024, .036, .040, .036])
ang = np.arctan2(E1[:, 0], E1[:, 2] - ev(E1[:, 1], BZ, BY)); inn = np.zeros_like(E1)
for i, p in enumerate(E1): da = wid[i] / .115 * (1 - ss(.60, .665, p[1])); q_ = shell(p[1] + wid[i] * .95 * ss(.60, .665, p[1]), np.arctan2(p[0], p[2] - .165) - np.sign(p[0] or 1) * da, .020 - .012 * ss(.60, .67, p[1])); inn[i] = q_ + A(0, 0, .002)
E1, inn = (nd.gaussian_filter1d(q_, 2.6, axis=0, mode='nearest') for q_ in (E1, inn)); m_ = (E1 + inn) / 2; nrm = np.stack([m_[:, 0], 0 * m_[:, 0], m_[:, 2] - .165], 1); nrm /= np.linalg.norm(nrm, axis=1, keepdims=True); m_ += nrm * .004; G = np.stack([E1, E1 * .75 + inn * .25 + nrm * .004, m_, E1 * .25 + inn * .75 + nrm * .004, inn, m_ - nrm * .010, E1], 1); G, E1, inn = low(G), low(E1), low(inn); solid('black', G, wsh, True, True)
tubes('gold', E1, .0036, wsh); tubes('gold', inn, .0028, wsh)
# --- 소매: 어깨선·위선·밑선·소맷부리 네 곡선으로 뜬 옷본 두 장(앞, 뒤)을 맞붙인다
Rw, Cu = 34, 44
topc = [(712, 420), (668, 446), (615, 498), (560, 560), (500, 628), (400, 712), (304, 806)]; armp = [(712, 420), (710, 490), (704, 590)]; botc = [(704, 590), (672, 730), (640, 850), (622, 960), (580, 1110), (530, 1235), (455, 1345), (382, 1418)]; cufF = [(322, 792), (352, 800), (398, 905), (428, 1050), (432, 1200), (412, 1330), (382, 1418)]; cufB = [(304, 806), (312, 880), (322, 1010), (342, 1190), (382, 1418)]
bt_ = [(1590, 235), (1545, 305), (1500, 370), (1460, 410), (1415, 462)]; ba_ = [(1590, 235), (1598, 300), (1602, 360)]; bb_ = [(1602, 360), (1588, 550), (1560, 650), (1516, 735), (1460, 812)]; bc_ = [(1420, 458), (1452, 500), (1478, 570), (1488, 660), (1484, 740), (1460, 815)]
def sleeve(s):
    S = 'L' if s > 0 else 'R'; sgn = A(-s, 1); wf = lambda P: armw(P, S)
    for side, cu, name in ((1, cufF, 'front'), (-1, cufB, 'back')):
        tq = curve(Dp(topc[:-1] + [cu[0]]), Cu); art = coons(tq, curve(Dp(botc), Cu), curve(Dp(armp), Rw), curve(Dp(cu), Rw)); xy = np.stack([(art[..., 0] - p0[2]) / (p0[0] * 1e3), (p0[3] - art[..., 1]) / (p0[1] * 1e3)], -1) * sgn
        u, w_ = np.meshgrid(np.linspace(0, 1, Cu), np.linspace(0, 1, Rw)); zc_ = np.interp(u, [0, .45, 1], [.150, .156, .172]) - .025 * w_ ** 1.5 * u; hm_ = np.interp(u, [0, .15, .5, 1], [.074, .060, .050, .052]); pr = np.sqrt(np.clip(w_ * (2 * .16 - w_), 0, None)) / .16 * (w_ < .16) + (w_ >= .16) * (1 - .62 * ss(.16, .75, w_)); pr = np.where(u < .25, pr * (u / .25) + np.sqrt(np.clip(1 - (2 * w_ - 1) ** 2, 0, 1)) * (1 - u / .25), pr) * np.sqrt(np.clip((1 - w_) / .06, 0, 1))
        fold = (.0055 * np.sin(u * 17 + w_ * 3.0 * side) + .004 * np.sin(u * 31 - w_ * 5)) * ss(.12, .4, w_) * (1 - ss(.9, 1, w_)); z = zc_ + side * (hm_ * pr + fold); G = np.concatenate([xy, z[..., None]], -1); G[..., 1] += .036 * u ** 1.6 * (1 - ss(0, .5, w_)); G[..., 0] += s * .012 * u ** 1.6 * (1 - ss(0, .5, w_))
        if side > 0: U = art if s < 0 else np.stack([2 * p0[2] - art[..., 0], art[..., 1]], -1)
        else: U = coons(curve(Bp(bt_), Cu), curve(Bp(bb_), Cu), curve(Bp(ba_), Rw), curve(Bp(bc_), Rw)); U = U if s > 0 else np.stack([2 * p1[2] - U[..., 0], U[..., 1]], -1)
        solid(name, G, wf, False, uv=U / A(WD, HT), out=A(0, 0, side)); tubes('gold', G[:, -1], .0034, wf)
    # 손목을 감싸는 검은 속소매와 금테
    sh, el, wr = ARM[S]; d_ = (wr - el) / np.linalg.norm(wr - el); path = np.array([wr + d_ * k for k in np.linspace(-.075, .012, 8)]); solid('black', tube(path, np.linspace(.036, .0275, 8), 20), lambda P: armw(P, S, False)); solid('gold', tube(np.array([wr + d_ * k for k in (.006, .008, .014, .016)]), np.array([.028, .0305, .0305, .028]), 20), lambda P: armw(P, S, False))
sleeve(1); sleeve(-1)
# --- 앞 띠 두 줄과 허리 술, 다리와 장화
def strip(x0, x1, y0, y1, w_, off):
    y_ = np.linspace(y0, y1, 26); c_ = np.linspace(x0, x1, 26); P = []
    for q_, c1 in zip(y_, c_): a_ = [np.arcsin(np.clip((c1 + k * w_) / (ev(q_, SW) * .9), -1, 1)) for k in (-1, 1)]; P.append([coat(np.array(q_), k, .90 + off) for k in a_])
    return np.array(P)
for s in (1, -1):
    G = strip(s * .062, s * .066, .318, -.268, .011, .0); G = np.stack([G[:, 0], G.mean(1) + A(0, 0, .002), G[:, 1]], 1); solid('black', G, skirtw, False, False); solid('black', G[:, ::-1] - A(0, 0, .002), skirtw, False, False)
    for k in (0, 2): tubes('gold', G[:, k], .0012, skirtw, seg=5)
    path = np.array([[s * x_, y_, z_] for x_, y_, z_ in [(.103, -.02, .175), (.110, -.25, .150), (.114, -.44, .124), (.114, -.60, .105)]]); solid('black', tube(curve(path, 14), np.linspace(.075, .045, 14), 16), legw)
    rings = [(-.52, .110, .108, .053, .055), (-.60, .113, .104, .051, .053), (-.70, .115, .098, .046, .048), (-.78, .115, .096, .041, .043), (-.83, .115, .098, .038, .043), (-.87, .116, .108, .038, .055), (-.900, .117, .130, .040, .083), (-.925, .118, .150, .041, .108), (-.945, .119, .158, .040, .118), (-.957, .119, .160, .038, .116), (-.960, .119, .160, .002, .004)]
    rg = curve(np.array(rings), 40); th_ = np.linspace(0, 2 * np.pi, 29); G = np.array([[(s * r[1] + r[3] * np.sin(q_) * (1 - .30 * max(np.cos(q_), 0) * ss(-.86, -.92, r[0]) if 0 else 1), r[0], r[2] + r[4] * np.cos(q_)) for q_ in th_] for r in rg]); toe = np.clip((G[..., 2] - .19) / .09, 0, 1); G[..., 0] = s * .118 + (G[..., 0] - s * .118) * (1 - .55 * toe ** 1.5); G[..., 1] -= .012 * toe * (G[..., 1] > -.94); solid('boot', G, legw)
    for y_, rw_, z_, rd in ((-.575, .0535, .1055, .0555), (-.80, .042, .097, .045)): solid('gold', tube(np.stack([s * .115 + rw_ * np.sin(th_), np.full(29, y_) - .012 * np.cos(th_), z_ + rd * np.cos(th_)], 1), .0032, 6, up=(0, 1, 0)), legw)
