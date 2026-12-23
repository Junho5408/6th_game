# ==================================================== 머리카락과 머리 장식. 가닥의 길은 얼굴 원화(1240 너비 화면 좌표)를 따라 그렸다
def fd(X, Y): return D(((X * 2048 / 1240) - FM[0, 2]) / FM[0, 0] / 1.15, ((Y * 2048 / 1240) - FM[1, 2]) / FM[1, 1] / 1.15)
def onhead(x, y, off):  # 정면에서 본 자리 (x, y)를 두상 앞면 위로 올린다
    a = 0.
    for _ in range(12): r = float(RS(y, a)[0]) + off; a = np.arcsin(np.clip((x - HX0) / r, -.985, .985))
    return A(HX0 + r * np.sin(a), y, .135 + r * np.cos(a))
headw = lambda P: (lambda w: (w.__setitem__((slice(None), B('head')), 1), w)[1])(Z(P))
def frontw(P): w = Z(P); a = ss(.55, .69, P[:, 1]); w[:, B('head')] = a; w[:, B('upper')] = 1 - a; return w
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
    ([(640, 72), (520, 130), (435, 260), (408, 400), (430, 520), (462, 585)], 104, (.016, .027)), ([(642, 84), (560, 160), (490, 280), (442, 390), (432, 470)], 80, (.018, .031)), ([(646, 96), (590, 175), (545, 275), (500, 365), (466, 408)], 54, (.019, .034)), ([(648, 104), (620, 170), (590, 250), (548, 335), (512, 380)], 34, (.018, .030)),
    ([(662, 72), (780, 130), (850, 250), (868, 400), (835, 520), (772, 598)], 104, (.016, .027)), ([(660, 84), (735, 160), (792, 270), (818, 400), (800, 500), (768, 560)], 88, (.018, .031)), ([(656, 96), (708, 180), (742, 280), (748, 360), (738, 412)], 46, (.019, .034)), ([(654, 100), (680, 180), (690, 270), (655, 370), (590, 462)], 62, (.020, .033)), ([(655, 104), (668, 180), (664, 270), (640, 350), (618, 402)], 34, (.018, .027))]: face_lock(L, w_, o_, th=.0085, tip=.42)
# --- 옆머리: 뺨을 감싸고 가슴 앞으로 흐르는 긴 가닥
def shz(x, y_):  # 겉옷 면의 앞쪽 깊이
    k = shell(np.full(200, y_), np.linspace(0, 1.5, 200), .022); return np.interp(abs(x), k[:, 0], k[:, 2])
def side(s, L, wd, **k): lock([(HX0 + s * x, y_, max(z_, shz(x, y_) + .017) if y_ < .60 and z_ > .15 else z_) for x, y_, z_ in L], wd, **k)
for s in (1, -1):
    side(s, [(.045, .925, .175), (.088, .872, .185), (.103, .80, .180), (.100, .72, .185), (.088, .645, .205), (.098, .56, .275), (.112, .47, .330), (.106, .39, .340)], .036, wf=frontw, n=40, tip=.5); side(s, [(.05, .925, .16), (.097, .865, .160), (.112, .78, .155), (.114, .69, .155), (.108, .625, .190), (.122, .555, .262), (.134, .49, .310)], .030, wf=frontw, n=36, tip=.45)
    side(s, [(.05, .93, .15), (.100, .87, .140), (.115, .79, .130), (.122, .70, .115), (.135, .62, .098), (.155, .55, .07)], .046, wf=hairw, n=30, tip=.55); side(s, [(.095, .82, .185), (.108, .775, .185), (.120, .72, .178), (.112, .665, .182), (.128, .635, .185)], .012, wf=headw, n=22, th=.005)
for s in (1, -1):  # 관자놀이에서 귀를 덮는 결
    for a_, y1, wd, o_ in ((.98, .705, .046, .010), (1.28, .69, .052, .012), (1.60, .67, .054, .010)):
        P = []
        for y_ in np.linspace(.925, y1, 9): e = float(RS(y_, s * a_)[0]); g_ = 1 - ss(.88, .925, y_); e = max(e, .098 * np.sqrt(max(1 - ((y_ - .845) / .112) ** 2, 0)) if y_ > .845 else .080) + o_ - .020 * (1 - g_); k = a_ + .10 * np.sin((.925 - y_) * 14); P.append((HX0 + e * np.sin(s * k), y_, .135 + e * np.cos(k)))
        lock(P, wd, .010, tip=.72, root=.08)
# --- 뒷머리: 두 겹의 넓은 결과 겉에 얹힌 가는 결
EY = [.955, .93, .90, .86, .82, .76, .70, .64, .57, .47, .36, .25, .15, .05, -.05, -.18]; EA = [.012, .062, .087, .100, .106, .114, .120, .134, .158, .190, .212, .222, .218, .204, .184, .160]; EB = [.120, .054, .027, .013, .008, .004, .004, .006, .000, -.010, -.014, -.022, -.036, -.056, -.078, -.110]; ES = [.135, .13, .13, .13, .13, .125, .115, .095, .068, .050, .045, .038, .030, .018, .006, -.01]
def bl(p, y0, y1, wd, th, off, layer, sd, wave):
    t = np.linspace(0, 1, 13); y_ = y0 + (y1 - y0) * t; q_ = p + np.sin(t * 5.2 + sd * 6.3) * wave * t ** 1.3 - p * .10 * ss(.55, 1, t); a_, b_, s_ = (ev(y_, k, EY) for k in (EA, EB, ES)); g = ss(0, .07, t); C = np.stack([HX0 + (a_ + off * g - .007 * (1 - g)) * np.sin(q_), y_, s_ + (b_ - s_ - off * g + .007 * (1 - g)) * np.cos(q_) - .03 * ss(.75, 1, t) ** 2 * sd], 1); lock(C, wd, th, layer, hairw, 34, root=.06, tip=.62, axis=.16, pw=1.8)
end = lambda p: .02 + .14 * abs(p / 1.35) ** 1.6
for p in np.linspace(-1.34, 1.34, 13): bl(p, .80, end(p) + .04 + rng.uniform(-.02, .03), .078, .010, -.012, 1, rng.random(), .05)
for i, p in enumerate(np.linspace(-1.42, 1.42, 15)): bl(p + rng.uniform(-.03, .03), .938 - .085 * abs(p / 1.42) + rng.uniform(-.01, .01), end(p) + rng.uniform(-.06, .06), rng.uniform(.066, .088), .015, .002 + (i % 2) * .007, 0, rng.random(), .11)
for p in np.linspace(-1.30, 1.30, 9): bl(p + rng.uniform(-.1, .1), .80 + rng.uniform(-.05, .05), end(p) + rng.uniform(-.09, .12), rng.uniform(.022, .036), .010, .016, 0, rng.random(), .20)
# --- 틀어 올린 머리 두 개, 붉은 끈
b0_ = {}
for s, (X, Y) in ((-1, (382, 118)), (1, (868, 118))):
    x, y_ = fd(X, Y); c = A(x, y_, .128); ax_ = A(s * .62, .12, .78); ax_ /= np.linalg.norm(ax_); e1 = np.cross((0, 1, 0), ax_); e1 /= np.linalg.norm(e1); e2 = np.cross(ax_, e1); q_ = np.linspace(0, 2 * np.pi, 49); ph = np.linspace(0, 2 * np.pi, 21)
    for rr, rt, dz in ((.0235, .0190, 0.), ):
        cen = c + rr * (e1 * np.cos(q_)[:, None] + e2 * np.sin(q_)[:, None]); ra = (cen - c) / rr; r_t = rt * (1 + .10 * np.sin(q_ + .8)); G = cen[:, None] + (r_t[:, None] * np.cos(ph)[None])[..., None] * ra[:, None] + (r_t[:, None] * 1.25 * np.sin(ph)[None])[..., None] * ax_; solid('hair', G, headw, True, False, uv=np.stack([np.tile(.02 + .96 * ph / (2 * np.pi), (49, 1)), np.repeat(6 + .98 * abs(q_ / np.pi - 1)[:, None], 21, 1)], -1))
    u_, v_ = np.meshgrid(np.linspace(0, 2 * np.pi, 13), np.linspace(.01, np.pi - .01, 8)); solid('hair', c + .017 * np.stack([np.sin(v_) * np.cos(u_), np.sin(v_) * np.sin(u_), np.cos(v_)], -1), headw, uv=np.stack([.1 + u_ * .1, 2.4 + 0 * v_], -1), out=np.stack([np.sin(v_) * np.cos(u_), np.sin(v_) * np.sin(u_), np.cos(v_)], -1))
    for k in range(9):  # 고리를 감아 도는 머릿결
        q0 = k * .70 + s; tw = np.linspace(-.6, 2.6, 11) + k * .5; arc = q0 + np.linspace(0, 1.9, 11); lock([c + (.0235 + .0215 * np.cos(w1)) * (e1 * np.cos(b_) + e2 * np.sin(b_)) + ax_ * (.0265 * np.sin(w1)) for b_, w1 in zip(arc, tw)], .020, .0050, n=22, root=.10, tip=.5)
    for k in range(2): b1 = b0_[s] = A(HX0 + s * (.085 + .012 * k), .885, .115 - .01 * k); lock([b1, b1 + A(s * .020, -.03, .0), b1 + A(s * .030, -.10, -.004), b1 + A(s * (.026 + .012 * k), -.17 - .03 * k, .004)], .014, .005, n=24, root=.3)
    b0 = A(HX0 + s * .072, .895, .130); d_ = c - b0; d_ /= np.linalg.norm(d_); u1 = np.cross(d_, (0, 0, 1)); u1 /= np.linalg.norm(u1); u2 = np.cross(d_, u1); m = b0 + d_ * .002; solid('red', tube(np.array([m + .030 * (u1 * np.cos(k) + u2 * 1.15 * np.sin(k)) for k in np.linspace(0, 2 * np.pi, 33)]), .0048, 8, up=d_), headw)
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
