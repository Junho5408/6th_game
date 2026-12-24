# ==================================================== 머리카락과 머리 장식. 가닥의 길은 얼굴 원화(1240 너비 화면 좌표)를 따라 그렸다
def fd(X, Y): return D(((X * 2048 / 1240) - FM[0, 2]) / FM[0, 0] / 1.15, ((Y * 2048 / 1240) - FM[1, 2]) / FM[1, 1] / 1.15)
def onhead(x, y, off):  # 정면에서 본 자리 (x, y)를 두상 앞면 위로 올린다
    a = 0.
    for _ in range(12): r = float(RS(y, a)[0]) + off; a = np.arcsin(np.clip((x - HX0) / r, -.985, .985))
    return A(HX0 + r * np.sin(a), y, .135 + r * np.cos(a))
headw = lambda P: (lambda w: (w.__setitem__((slice(None), B('head')), 1), w)[1])(Z(P))
def frontw(P): w = Z(P); a = ss(.55, .69, P[:, 1]); w[:, B('head')] = a; w[:, B('upper')] = 1 - a; return w
RR = RR * 1.; q_ = (abs(AZ) < 1.3) & (YY > .72); hh = nd.gaussian_filter(np.where(q_, HRf(YY, np.clip(AZ, -1.7, 1.7)), RR), (2.5, 3)); k_ = (1 - ss(.9, 1.25, abs(AZ))) * ss(.73, .76, YY); RR = RR * (1 - k_) + np.minimum(RR, hh + .001) * k_     # 앞머리는 새 얼굴 곡면을 따라 눕는다
rng = np.random.default_rng(7); LK = [0]
def lock(path, wd, th=.010, layer=0, wf=headw, n=30, root=.35, tip=.55, axis=None, pw=1.4):  # 가운데가 도톰하고 끝이 뾰족한 머릿결 한 다발
    from scipy.interpolate import CubicSpline
    p = np.asarray(path, float); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]; s /= s[-1]; C = CubicSpline(s, p)(np.linspace(0, 1, n)); t = np.linspace(0, 1, n); d = np.gradient(C, axis=0); d /= np.linalg.norm(d, axis=1, keepdims=True)
    ax_ = np.stack([np.full(n, HX0), np.where(C[:, 1] > .80, .80 + (C[:, 1] - .80) * .15, C[:, 1]), np.full(n, .125) if axis is None else np.full(n, axis)], 1); O = C - ax_; O -= (O * d).sum(1, keepdims=True) * d; O /= np.linalg.norm(O, axis=1, keepdims=True); W_ = np.cross(d, O)
    wt = wd * (root + (1 - root) * ss(0, .22, t)) * (1 - ss(tip, 1.0, t) ** pw * .97) / 2; tt = th * np.minimum(1, wt / (wd * .25)) ** .8
    pr = [(-1, 0, 0), (-.78, .52, .11), (-.38, .92, .31), (0, 1.03, .5), (.38, .92, .69), (.78, .52, .89), (1, 0, 1), (.4, -.30, .7), (-.4, -.30, .3), (-1, 0, 0)]; LK[0] += 1; id_ = LK[0] % 3
    G = np.stack([C + W_ * (wt * a_)[:, None] + O * (tt * b_)[:, None] for a_, b_, _ in pr], 1); uv = np.stack([np.tile([id_ + .02 + .96 * u_ for *_, u_ in pr], (n, 1)), np.repeat(np.minimum(t, .985)[:, None] + layer * 2, len(pr), 1)], -1)
    v, nn, f = grid(G, True); O2 = np.repeat(O[:, None], len(pr), 1).reshape(-1, 3); inn = np.tile([b_ < 0 for _, b_, _ in pr], n); sgn = np.sign((nn * O2)[~inn].sum()); nn, f = (nn, f) if sgn > 0 else (-nn, f[:, ::-1]); nn = np.where(inn[:, None], nn, nn * .7 + O2 * .5); put('hair', v, nn, uv.reshape(-1, 2), wf(v), f)
# --- 두피를 덮는 바탕: 가르마에서 이마선, 귀 뒤, 목덜미까지
a = np.linspace(-np.pi, np.pi, 145); t = np.linspace(0, 1, 34); line = np.interp(abs(a), np.radians([0, 25, 48, 66, 80, 100, 130, 180]), [.888, .884, .862, .812, .760, .715, .675, .665]); aa, tt = np.meshgrid(a, t); Yg = .9445 - (.9445 - line[None]) * tt ** 1.25; Yg = np.where(Yg > .88, .88 + (Yg - .88) * 1.17, Yg); el_h = np.sqrt(np.clip(1 - ((Yg - .845) / .1115) ** 2, 0, None)); R = np.where(Yg > .845, np.maximum(el_h / np.sqrt((np.sin(aa) / .098) ** 2 + (np.cos(aa) / np.where(np.cos(aa) > 0, .112, .118)) ** 2), 0), RS(Yg, aa) + .013 * (1 - ss(.86, 1, tt) * .75)); R = np.where((Yg > .845) & (Yg < .90) & (tt > .7), RS(Yg, aa) + .006, R); G = np.stack([HX0 + R * np.sin(aa), Yg, zc(Yg) + R * np.cos(aa)], -1); solid('hair', G, headw, True, False, uv=np.stack([.02 + .96 * (aa + np.pi) / (2 * np.pi), 6 + tt * .98], -1))
def face_lock(L, wd, off=(.016, .024), **k):
    q_ = [fd(*p) for p in L]; o_ = np.interp(np.linspace(0, 1, len(L)), [0, .35, 1], [off[0] * .7, off[1], off[1] * .8]); lock([onhead(x, y_, e) for (x, y_), e in zip(q_, o_)], wd * .000409, **k)
# --- 앞머리: 가르마(650,100)에서 양쪽으로
for L, w_, o_ in [
    ([(640, 72), (520, 130), (435, 260), (398, 392), (388, 498), (400, 582)], 104, (.016, .027)), ([(642, 84), (560, 160), (490, 280), (442, 390), (432, 470)], 80, (.018, .031)), ([(646, 96), (590, 175), (545, 275), (500, 365), (466, 408)], 54, (.019, .034)), ([(648, 104), (620, 170), (590, 250), (548, 335), (512, 380)], 34, (.018, .030)),
    ([(662, 72), (780, 130), (850, 250), (880, 390), (886, 500), (868, 590)], 104, (.016, .027)), ([(660, 84), (742, 160), (812, 270), (856, 400), (866, 480), (856, 545)], 84, (.018, .031)), ([(656, 96), (708, 180), (742, 280), (748, 360), (738, 412)], 46, (.019, .034)), ([(654, 100), (679, 180), (686, 262), (664, 345), (630, 408)], 58, (.020, .033)), ([(655, 104), (668, 180), (664, 270), (640, 350), (618, 402)], 34, (.018, .027))]: face_lock(L, w_, o_, th=.0085, tip=.42)
# --- 옆머리: 뺨을 감싸고 가슴 앞으로 흐르는 긴 가닥
def shz(x, y_):  # 겉옷 면의 앞쪽 깊이
    k = shell(np.full(200, y_), np.linspace(0, 1.5, 200), .022); return np.interp(abs(x), k[:, 0], k[:, 2])
def side(s, L, wd, **k): lock([(HX0 + s * x, y_, max(z_, shz(x, y_) + .017) if y_ < .60 and z_ > .15 else z_) for x, y_, z_ in L], wd, **k)
for s in (1, -1):
    side(s, [(.045, .925, .175), (.088, .872, .185), (.103, .80, .180), (.100, .72, .185), (.088, .645, .205), (.098, .56, .275), (.112, .47, .330), (.106, .39, .340)], .036, wf=frontw, n=40, tip=.5); side(s, [(.05, .925, .16), (.097, .865, .160), (.112, .78, .155), (.114, .69, .155), (.108, .625, .190), (.122, .555, .262), (.134, .49, .310)], .030, wf=frontw, n=36, tip=.45)
    for dx, dz, wd_, y_e in ((.010, .012, .009, .36), (-.010, .014, .006, .44), (.018, .004, .007, .43)): side(s, [(.09 + dx, .86, .182), (.104 + dx, .80, .182 + dz), (.101 + dx, .72, .187 + dz), (.090 + dx, .645, .207 + dz), (.100 + dx * 1.6, .56, .279 + dz), (.113 + dx * 2, (y_e + .56) / 2, .325 + dz), (.106 + dx * 2.6, y_e, .336 + dz)], wd_, wf=frontw, n=36, tip=.4, th=.004)   # 옆머리 위의 가는 가닥
    side(s, [(.05, .93, .15), (.100, .87, .140), (.115, .79, .130), (.121, .73, .118), (.126, .685, .110), (.131, .655, .104)], .044, wf=hairw, n=34, tip=.22, pw=.95); 0 and side(s, [(.095, .82, .185), (.108, .775, .185), (.120, .72, .178), (.112, .665, .182), (.128, .635, .185)], .012, wf=headw, n=22, th=.005)
EY = [.955, .93, .90, .86, .82, .76, .70, .64, .57, .47, .36, .25, .15, .05, -.05, -.18]; EA = [.012, .062, .087, .100, .106, .114, .120, .134, .158, .190, .212, .222, .218, .204, .184, .160]; EB = [.120, .054, .027, .013, .008, .004, .004, .006, .000, -.010, -.014, -.022, -.036, -.056, -.078, -.110]; ES = [.135, .13, .13, .13, .13, .125, .115, .095, .068, .050, .045, .038, .030, .018, .006, -.01]
# --- 뒷머리: 두 겹의 넓은 결과 겉에 얹힌 가는 결
def bl(p, y0, y1, wd, th, off, layer, sd, wave):
    t = np.linspace(0, 1, 13); y_ = y0 + (y1 - y0) * t; q_ = p + np.sin(t * 5.2 + sd * 6.3) * wave * t ** 1.3 - p * .24 * ss(.5, 1, t); a_, b_, s_ = (ev(y_, k, EY) for k in (EA, EB, ES)); g = 1 - ss(.67, .80, y_); C = np.stack([HX0 + (a_ + off * g - .012 * (1 - g)) * np.sin(q_), y_, s_ + (b_ - s_ - off * g + .012 * (1 - g)) * np.cos(q_) - .03 * ss(.75, 1, t) ** 2 * sd], 1); lock(C, wd, th, layer, hairw, 34, root=.06, tip=.62, axis=.16, pw=1.8)
end = lambda p: .00 + .12 * abs(p / 1.35) ** 1.6
for p in np.linspace(-1.34, 1.34, 13): bl(p, .80, end(p) + .04 + rng.uniform(-.02, .03), .078, .010, -.012, 1, rng.random(), .05)
for i, p in enumerate(np.linspace(-1.40, 1.40, 11)): bl(p + rng.uniform(-.03, .03), .938 - .085 * abs(p / 1.42) + rng.uniform(-.01, .01), end(p) + rng.uniform(-.035, .035), rng.uniform(.104, .126), .017, -.003 + (i % 2) * .006, 0, rng.random(), .08)
for p in np.linspace(-1.30, 1.30, 9): bl(p + rng.uniform(-.1, .1), .80 + rng.uniform(-.05, .05), end(p) + rng.uniform(-.09, .12), rng.uniform(.022, .036), .008, .004, 0, rng.random(), .16)
# --- 정수리에서 사방으로 빗어 내린 결: 뒷머리의 뿌리를 덮는다
def crown(p, y1, wd, off, sd):
    P = []; back = np.pi - abs(p); sg = np.sign(p)
    for k, e in zip(np.linspace(0, 1, 13), np.interp(np.linspace(0, 1, 13), [0, .5, 1], [np.pi / 2, .66, .0])):
        o_ = -.010 + (off + .010) * ss(.12, .42, k); s_, c_ = np.sin(p), np.cos(p); r = np.cos(e) / np.sqrt((s_ / .100) ** 2 + (c_ / (.112 if c_ > 0 else .124)) ** 2); y_ = .845 + .1115 * np.sin(e); P.append((HX0 + (r + o_ * np.cos(e)) * s_, y_ + o_ * np.sin(e), .135 + (r + o_ * np.cos(e)) * c_))
    b_ = np.array(P[-1])
    for y_ in np.linspace(.845, y1, 9)[1:]:
        g = ss(0, .10, .845 - y_); f_ = np.array([HX0 + (b_[0] - HX0) * (1 + .12 * (.845 - y_) / .2), y_, .135 + (b_[2] - .135) * 1.03])
        if back < 1.75: q_ = back + .07 * sd * np.sin((.845 - y_) * 9); a_, bb_, s_ = (ev(y_, k, EY) for k in (EA, EB, ES)); t_ = np.array([HX0 + sg * (a_ + off + .007) * np.sin(q_), y_, s_ + (bb_ - s_ - off - .007) * np.cos(q_)]); f_ = f_ * (1 - g) + t_ * g
        P.append(tuple(f_))
    lock(P, wd, .0085, 0, hairw, 46, root=.12, tip=.16, axis=.14, pw=.95)
for s in (1, -1):
    for i, p in enumerate(np.linspace(1.22, 3.02, 11)): crown(s * p, (.665 if p < 1.33 else .40 if p < 1.5 else .20 - .24 * rng.random() - .10 * (i % 2)), .058, .002 + .015 * ss(1.3, 1.9, p) + .003 * (i % 2), rng.uniform(-1, 1))
crown(3.1415, .30, .055, .018, 0.)
# --- 바깥으로 흩날리는 가는 가닥
for s in (1, -1):
    for x1, y1, z1, wd in ((.215, .42, .13, .010), (.235, .30, .07, .009)): lock([(HX0 + s * .100, .83, .13), (HX0 + s * .125, .75, .135), (HX0 + s * (.12 + (x1 - .1) * .35), .66, (.13 + z1) / 2), (HX0 + s * (x1 - .012), y1 + .10, z1), (HX0 + s * x1, y1, z1), (HX0 + s * (x1 - .015), y1 - .07, z1)], wd, .004, 0, hairw, 34, root=.4, tip=.5)
# --- 틀어 올린 고리 머리 두 개, 붉은 끈. 굵은 머릿결 여러 줄을 고리로 감았다
for s, (X, Y) in ((-1, (382, 118)), (1, (868, 118))):
    x, y_ = fd(X, Y); c = A(x, y_ + .002, .130); ax_ = A(s * .30, .05, .95); ax_ /= np.linalg.norm(ax_); e1 = np.cross((0, 1, 0), ax_); e1 /= np.linalg.norm(e1); e2 = np.cross(ax_, e1); dn = np.arctan2((A(HX0, .86, .13) - c) @ e2, (A(HX0, .86, .13) - c) @ e1); RR_, RT = .0320, .0150
    th_ = np.linspace(0, 2 * np.pi, 57); pt_ = lambda q_, w1, k=1.: c + ((RR_ + RT * k * np.cos(w1) * (1 + .12 * np.cos(q_ - dn)))[..., None] * (e1 * np.cos(q_)[..., None] + e2 * np.sin(q_)[..., None])) + (RT * 1.35 * k * np.sin(w1))[..., None] * ax_
    q2, w2 = np.meshgrid(th_, np.linspace(0, 2 * np.pi, 25), indexing='ij'); lob = 1 + .055 * abs(np.sin(w2 * 3.5 + q2 * 1.0)) ** .6; G = pt_(q2, w2, .93 * lob); solid('hair', G, headw, True, False, uv=np.stack([.02 + .96 * ((w2 / (2 * np.pi) + q2 * .045) % 1.0) * 0 + .02 + .30 * (1 + np.sin(w2 + .3 * q2)), 6 + .98 * abs(q2 / np.pi - 1)], -1))
    for k in range(11): q0 = dn + .25 + (k % 3) * .35; q_ = q0 + np.linspace(0, 4.6 - (k % 3) * .5, 17); w1 = k / 11 * 2 * np.pi + np.linspace(0, 2.6, 17); lock(pt_(q_, w1, .97), .0215, .0042, n=34, root=.25, tip=.6, axis=None)
    dd = e1 * np.cos(dn) + e2 * np.sin(dn); tg = np.cross(ax_, dd); k_ = np.linspace(0, 2 * np.pi, 49)      # 고리 밑동을 감싸 묶은 얇은 띠
    for h_, r_ in ((.0165, 1.0), (.0235, .985), (.0300, .95)): solid('red', tube(c + dd * h_ + tg * (.0485 * r_ * np.cos(k_))[:, None] + ax_ * (.0305 * r_ * np.sin(k_))[:, None], .0032, 8, up=dd), headw)
# --- 붉은 잎 비녀 세 장과 금 술
z0 = .165
for L, w_ in (([(300, 175), (262, 135), (215, 95), (186, 48)], .021), ([(312, 205), (260, 232), (195, 232), (134, 193)], .021), ([(368, 235), (330, 268), (280, 292), (222, 300)], .019)):
    P = curve([(*fd(*p), z0 + .012 * i) for i, p in enumerate(L)], 22); d_ = np.gradient(P, axis=0); d_ /= np.linalg.norm(d_, axis=1, keepdims=True); sd = np.cross(d_, (0, 0, 1)); t = np.linspace(0, 1, 22); wt = w_ * np.sin(np.pi * np.clip(t * .97 + .02, 0, 1) ** .8) ** .8; row = np.linspace(-1, 1, 9); G = P[:, None] + sd[:, None] * (wt[:, None] * row[None])[..., None] + np.array([0, 0, 1.]) * (.006 * (1 - row ** 2)[None] * (wt / w_)[:, None])[..., None]; solid('leaf', G, headw, False); solid('leaf', G[:, ::-1] - A(0, 0, .002), headw, False)
    tubes('gold', np.r_[G[:, 0], G[::-1, -1]], .0016, headw, seg=6); tubes('gold', P + A(0, 0, .0068), .0010, headw, seg=5)
    for k in (6, 9, 12, 15):
        for q_ in (-1, 1): e = P[k] + A(0, 0, .0065); g = e + d_[k] * .006 + sd[k] * q_ * wt[k] * .5 - A(0, 0, .0012); tubes('gold', np.stack([e, (e + g) / 2, g]), np.array([.0008, .0013, .0006]), headw, seg=5)
save_t = [(fd(208, 246), fd(208, 432), fd(208, 560)), (fd(256, 240), fd(256, 378), fd(256, 496))]
for (x, a0), (_, a1), (_, a2) in save_t:
    y_ = np.linspace(a0, a1, 30); tubes('gold', np.stack([np.full(30, x), y_, np.full(30, .185)], 1), .0011 + .0008 * (np.sin(np.arange(30) * 2.1) > 0), headw, seg=5); prof = [(a1 + .003, .0005), (a1 + .001, .0036), (a1 - .004, .0040), (a1 - .007, .0016), (a1 - .010, .0034), (a2 + .003, .0066), (a2, .0066), (a2 - .0005, .0005)]; q_ = np.linspace(0, 2 * np.pi, 17); solid('gold', np.array([[(x + r * np.cos(k), h, .185 + r * np.sin(k)) for k in q_] for h, r in prof]), headw)
# --- 앞머리가 이마와 관자놀이에 드리우는 그림자: 앞에서 본 머리 모양을 왼쪽 위 빛의 반대로 밀어 살색에 칠한다
v_, f_ = PARTS['hair'][0], PARTS['hair'][4]; c_ = v_[f_]; k_ = (c_[:, :, 2].min(1) > .165) & (c_[:, :, 1].max(1) > .70) & (np.abs(c_[:, :, 0] - HX0).max(1) < .13); im_ = np.zeros((1300, 1300), 'u1')      # 0.2mm 한 칸
for t_ in np.round(np.stack([(c_[k_][:, :, 0] - HX0) / .0002 + 650, (.95 - c_[k_][:, :, 1]) / .0002], -1)).astype(np.int32): cv2.fillConvexPoly(im_, t_, 255)
hx_, hy_ = TR * np.sin(TA), TY; sh_ = cv2.GaussianBlur(cv2.remap(im_, ((hx_ - .0035) / .0002 + 650).astype('f4'), ((.95 - hy_ - .0085) / .0002).astype('f4'), cv2.INTER_LINEAR), (0, 0), 1.6).astype(float) / 255
sh_ = (sh_ * ss(.8075, .8125, TY) * (np.abs(TA) < 1.3))[..., None]; SKT = SKT * (1 - sh_ * A(.150, .170, .085))
cv2.imwrite(OUT + '/skin.webp', np.clip(SKT, 0, 255).astype('u1'), [cv2.IMWRITE_WEBP_QUALITY, 90])
