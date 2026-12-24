# ==================================================== 머리카락과 머리 장식. 가닥의 길은 얼굴 원화(1240 너비 화면 좌표)를 따라 그렸다
def fd(X, Y): return D(((X * 2048 / 1240) - FM[0, 2]) / FM[0, 0] / 1.15, ((Y * 2048 / 1240) - FM[1, 2]) / FM[1, 1] / 1.15)
def onhead(x, y, off):  # 정면에서 본 자리 (x, y)를 두상 앞면 위로 올린다
    a = 0.
    for _ in range(12): r = float(RS(y, a)[0]) + off; a = np.arcsin(np.clip((x - HX0) / r, -.985, .985))
    return A(HX0 + r * np.sin(a), y, .135 + r * np.cos(a))
headw = lambda P: (lambda w: (w.__setitem__((slice(None), B('head')), 1), w)[1])(Z(P))
def frontw(P): w = Z(P); a = ss(.55, .69, P[:, 1]); w[:, B('head')] = a; w[:, B('upper')] = 1 - a; return w
RR = RR * 1.; q_ = (abs(AZ) < 1.3) & (YY > .72); hh = nd.gaussian_filter(np.where(q_, HRf(YY, np.clip(AZ, -1.7, 1.7)), RR), (2.5, 3)); k_ = (1 - ss(.9, 1.25, abs(AZ))) * ss(.73, .76, YY); RR = RR * (1 - k_) + np.minimum(RR, hh + .001) * k_     # 앞머리는 새 얼굴 곡면을 따라 눕는다
rng = np.random.default_rng(7); LK = [0]; HID = [0, 5, 2, 7, 1, 4, 6]   # 텍스처의 결 번호. 3은 가는 가닥
def lock(path, wd, th=.010, layer=0, wf=headw, n=30, root=.35, tip=.55, axis=None, pw=1.4, bend=0., tips=0, at=.55, fan=1., t0=0., raw=False, sw=.30):
    # 가운데가 도톰하고 끝이 뾰족한 머릿결 한 다발. bend: 머리 둘레를 따라 휘는 정도, tips: at부터 갈라져 나오는 가는 끝의 수, fan: 벌어지는 정도
    from scipy.interpolate import CubicSpline
    p = np.asarray(path, float); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]; s /= s[-1]; C = CubicSpline(s, p)(np.linspace(0, 1, n)); t = np.linspace(0, 1, n); d = np.gradient(C, axis=0); d /= np.linalg.norm(d, axis=1, keepdims=True)
    ax_ = np.stack([np.full(n, HX0), np.where(C[:, 1] > .80, .80 + (C[:, 1] - .80) * .15, C[:, 1]), np.full(n, .125) if axis is None else np.full(n, axis)], 1); O = C - ax_; O -= (O * d).sum(1, keepdims=True) * d; Rd = np.linalg.norm(O, axis=1); O /= Rd[:, None]; W_ = np.cross(d, O)
    wt = wd * (root + (1 - root) * ss(0, .55 if raw else .22, t)) * (1 - ss(tip, 1.0, t) ** pw * .97) / 2; tt = th * np.minimum(1, wt / (wd * .25)) ** .8
    pr = [(-1, 0, 0), (-.78, .52, .11), (-.38, .92, .31), (0, 1.03, .5), (.38, .92, .69), (.78, .52, .89), (1, 0, 1), (.4, -.30, .7), (-.4, -.30, .3), (-1, 0, 0)]; pr = [(-1, 0, 0), (-.5, .88, .25), (.5, .88, .75), (1, 0, 1), (0, -.3, .5), (-1, 0, 0)] if raw else pr; LK[0] += 1; id_ = 3 if raw else HID[LK[0] % 7]
    G = np.stack([C + W_ * (wt * a_)[:, None] + O * (tt * b_ - bend * (wt * a_) ** 2 / (2 * np.maximum(Rd, .05)))[:, None] for a_, b_, _ in pr], 1); uv = np.stack([np.tile([id_ + .02 + .96 * u_ for *_, u_ in pr], (n, 1)), np.repeat(np.minimum(t0 + (1 - t0) * t, .985)[:, None] + layer * 2, len(pr), 1)], -1)
    v, nn, f = grid(G, True); O2 = np.repeat(O[:, None], len(pr), 1).reshape(-1, 3); inn = np.tile([b_ < 0 for _, b_, _ in pr], n); sgn = np.sign((nn * O2)[~inn].sum()); nn, f = (nn, f) if sgn > 0 else (-nn, f[:, ::-1]); nn = np.where(inn[:, None], nn, O2 if raw else nn * .5 + O2 * .75); put('hair', v, nn, uv.reshape(-1, 2), wf(v), f)
    for k in range(tips):      # 다발 위에서 시작해 옆으로 빠져나가는 가는 끝
        q_ = (-1 + 2 * (k + .5) / tips) + rng.uniform(-.12, .12); a0 = max(at + rng.uniform(-.10, .08), .05); e0 = rng.uniform(.86, 1.0) if k % 2 else rng.uniform(.93, 1.0); m = np.linspace(a0, e0, 9); f_ = lambda Q: np.stack([np.interp(m, t, Q[:, c]) for c in range(3)], 1); w0 = np.interp(m, t, wt); g = ss(0, 1, (m - a0) / (e0 - a0)); wa = wd / 2 * (w0 / (wd / 2) * (1 - g) + g * (.42 * fan + .12))
        P = f_(C) + f_(W_) * (wa * q_)[:, None] + f_(O) * (np.interp(m, t, tt) * (1 - q_ ** 2) * (1 - g) + .0002 + .0010 * (k % 2) - bend * (wa * q_) ** 2 / (2 * np.maximum(np.interp(m, t, Rd), .05)))[:, None]
        lock(P, wd * sw * rng.uniform(.75, 1.15), th * .45, layer, wf, 12, .02, .50, axis, 1.0, bend, raw=True, t0=t0 + (1 - t0) * a0)
# --- 두피를 덮는 바탕: 가르마에서 이마선, 귀 뒤, 목덜미까지
a = np.linspace(-np.pi, np.pi, 145); t = np.linspace(0, 1, 34); line = np.interp(abs(a), np.radians([0, 25, 48, 60, 70, 80, 104, 118, 136, 152, 180]), [.888, .884, .862, .828, .800, .790, .785, .780, .755, .675, .665]); aa, tt = np.meshgrid(a, t); Yg = .9445 - (.9445 - line[None]) * tt ** 1.25; Yg = np.where(Yg > .88, .88 + (Yg - .88) * 1.17, Yg); el_h = np.sqrt(np.clip(1 - ((Yg - .845) / .1115) ** 2, 0, None)); R = np.where(Yg > .845, np.maximum(el_h / np.sqrt((np.sin(aa) / .098) ** 2 + (np.cos(aa) / np.where(np.cos(aa) > 0, .112, .118)) ** 2), 0), RS(Yg, aa) + .013 * (1 - ss(.86, 1, tt) * .75)); R = np.where((Yg > .845) & (Yg < .90) & (tt > .7), RS(Yg, aa) + .006, R); G = np.stack([HX0 + R * np.sin(aa), Yg, zc(Yg) + R * np.cos(aa)], -1); solid('hair', G, headw, True, False, uv=np.stack([.02 + .96 * (aa + np.pi) / (2 * np.pi), 4.04 + tt * 0], -1))
O2 = G.reshape(-1, 3) - np.array([HX0, .80, .125]); O2[:, 1] = O2[:, 1] * .7 + .02; PARTS['hair'][1][-len(O2):] = O2 / np.linalg.norm(O2, axis=1, keepdims=True)   # 두피의 법선은 둥근 머리통처럼 고르게(명암이 얼룩지지 않는다)
def face_lock(L, wd, off=(.016, .024), **k):
    q_ = [fd(*p) for p in L]; o_ = np.interp(np.linspace(0, 1, len(L)), [0, .35, 1], [off[0] * .7, off[1], off[1] * .8]); lock([onhead(x, y_, e) for (x, y_), e in zip(q_, o_)], wd * .000409, **k)
# --- 앞머리: 가르마(650,100)에서 양쪽으로
for L, w_, o_ in [
    ([(640, 72), (520, 130), (435, 260), (398, 392), (388, 498), (400, 582)], 104, (.016, .027)), ([(642, 84), (560, 160), (490, 280), (442, 390), (432, 470)], 80, (.018, .031)), ([(646, 96), (590, 175), (545, 275), (500, 365), (466, 408)], 54, (.019, .034)), ([(648, 104), (620, 170), (590, 250), (548, 335), (512, 380)], 34, (.018, .030)),
    ([(662, 72), (780, 130), (850, 250), (880, 390), (886, 500), (868, 590)], 104, (.016, .027)), ([(660, 84), (742, 160), (812, 270), (856, 400), (866, 480), (856, 545)], 84, (.018, .031)), ([(656, 96), (708, 180), (742, 280), (748, 360), (738, 412)], 46, (.019, .034)), ([(654, 100), (681, 180), (694, 275), (672, 375), (618, 476)], 80, (.020, .033)), ([(655, 104), (668, 180), (664, 270), (640, 350), (618, 402)], 34, (.018, .027))]: face_lock(L, w_, o_, th=.0075, tip=.40, tips=1 if w_ > 50 else 0, at=.55, fan=1.1, sw=.34, bend=.5, n=32)
# --- 옆머리: 뺨을 감싸고 가슴 앞으로 흐르는 긴 가닥
def shz(x, y_):  # 겉옷 면의 앞쪽 깊이
    k = shell(np.full(200, y_), np.linspace(0, 1.5, 200), .022); return np.interp(abs(x), k[:, 0], k[:, 2])
def side(s, L, wd, **k): lock([(HX0 + s * x, y_, max(z_, shz(x, y_) + .017) if y_ < .60 and z_ > .15 else z_) for x, y_, z_ in L], wd, **k)
for s in (1, -1):
    side(s, [(.05, .925, .16), (.095, .868, .160), (.108, .80, .152), (.108, .73, .150), (.100, .655, .180), (.103, .57, .270), (.114, .48, .328), (.106, .385, .342)], .031, wf=frontw, n=42, tip=.30, th=.0085, tips=4, at=.54, fan=1.6, sw=.24, bend=.6, pw=1.15)
    side(s, [(.05, .925, .15), (.100, .862, .142), (.114, .78, .136), (.117, .69, .140), (.109, .635, .178), (.113, .56, .264), (.126, .48, .314)], .026, wf=frontw, n=36, tip=.30, th=.0075, tips=3, at=.56, fan=1.5, sw=.24, bend=.6, pw=1.15)
    side(s, [(.044, .93, .146), (.088, .866, .150), (.102, .790, .154), (.106, .73, .168), (.098, .66, .200), (.104, .58, .272), (.124, .50, .318), (.118, .43, .335)], .009, wf=frontw, n=40, tip=.35, th=.003, root=.02)
# --- 관자놀이에서 삐져나와 바깥으로 휘는 잔머리
lk_ = LK[0]
for s, L, wd in [(1, [(.070, .915, .178), (.103, .855, .172), (.121, .790, .166), (.124, .735, .166), (.119, .695, .172), (.130, .662, .172)], .0075), (1, [(.082, .900, .150), (.116, .840, .146), (.136, .780, .144), (.146, .735, .146), (.160, .705, .150)], .0060),
                 (-1, [(.070, .915, .176), (.105, .850, .170), (.125, .785, .164), (.133, .725, .164), (.127, .680, .172), (.139, .645, .174)], .0075), (-1, [(.082, .900, .152), (.113, .845, .150), (.129, .795, .148), (.137, .755, .150), (.151, .732, .156)], .0055)]:
    lock([(HX0 + s * x, y_, z_) for x, y_, z_ in L], wd, .0028, tip=.25, root=.10, n=26, raw=True, t0=.12)
LK[0] = lk_
EY = [.955, .93, .90, .86, .82, .76, .70, .64, .57, .47, .36, .25, .15, .05, -.05, -.18]; EA = [.012, .062, .087, .100, .106, .114, .120, .134, .158, .190, .212, .222, .218, .204, .184, .160]; EB = [.120, .054, .027, .013, .008, .004, .004, .006, .000, -.010, -.016, -.030, -.052, -.080, -.106, -.142]; ES = [.135, .13, .13, .13, .13, .125, .115, .095, .068, .050, .045, .038, .030, .018, .006, -.01]
# --- 뒷머리: 두 겹의 넓은 결과 겉에 얹힌 가는 결
def bl(p, y0, y1, wd, th, off, layer, sd, wave, tips=0):
    t = np.linspace(0, 1, 13); y_ = y0 + (y1 - y0) * t; q_ = p + np.sin(t * 5.2 + sd * 6.3) * wave * t ** 1.3 - p * (.10 * ss(.5, 1, t) + .30 * ss(.72, 1, t) ** 1.3); a_, b_, s_ = (ev(y_, k, EY) for k in (EA, EB, ES)); g = 1 - ss(.67, .80, y_); C = np.stack([HX0 + (a_ + off * g - .012 * (1 - g)) * np.sin(q_), y_, s_ + (b_ - s_ - off * g + .012 * (1 - g)) * np.cos(q_) - .03 * ss(.75, 1, t) ** 2 * sd], 1); lock(C, wd, th, layer, hairw, 34, root=.06, tip=.62, axis=.16, pw=1.9, bend=.8, tips=tips, at=.72, fan=1.0, sw=.34)
end = lambda p: .02 + .12 * abs(p / 1.35) ** 2.2
q_, y_ = np.meshgrid(np.linspace(-1.78, 1.78, 81), np.linspace(0, 1, 26)); y_ = .80 - y_ * (.80 - (.26 + .10 * abs(np.sin(q_ * 6.3 + 1.1 * np.sin(q_ * 3))) + .06 * np.sin(q_ * 2.3))); q_ = q_ * (1 + .04 * ss(.745, .70, y_)); fl_ = .022 * ss(1.25, 1.65, abs(q_)) * ss(.76, .70, y_); a_, b_, s_ = (ev(y_, k, EY) for k in (EA, EB, ES)); g = 1 - ss(.67, .80, y_); G = np.stack([HX0 + (a_ + fl_ - .021 * g - .020 * (1 - g)) * np.sin(q_), y_, s_ + (b_ - s_ + .021 * g + .020 * (1 - g)) * np.cos(q_)], -1); solid('hair', G, hairw, False, uv=np.stack([np.clip((q_ + 1.78) * .842, .01, 2.98), 2.30 + (.80 - y_) * .6], -1), out=np.stack([-np.sin(q_), q_ * 0, np.cos(q_)], -1))      # 목 뒤에서 보이는 안쪽을 한 면으로 덮는다
for p in np.linspace(-1.20, 1.20, 12): bl(p, .80, end(p) + .20 + rng.uniform(-.02, .03), .078, .008, -.0145, 1, rng.random(), .05)
for i, p in enumerate(np.linspace(-1.20, 1.20, 10)): bl(p + rng.uniform(-.03, .03), (.80 + 0 * p), end(p) + .15 + rng.uniform(-.03, .03), rng.uniform(.094, .116), .008, -.0135 + (i % 2) * .001, 1, rng.random(), .06, 0)
# --- 정수리에서 등까지 덮는 겉면: 이웃한 결이 같은 경계선을 나눠 가져 서로 파고들지 않는다. 허리 아래에서만 다발로 갈라져 안으로 휜다
def mane(p, y, off):   # p: 뒤통수 가운데에서 잰 방향, y: .9565(정수리)부터 끝까지 내려가는 길, off: 바깥으로 띄운 거리
    off = off + .0085 - .006 * ss(1.30, 1.80, abs(p)) - .016 * ss(1.40, 1.70, abs(p)) * ss(.85, .77, y); st = .016 * (1 + np.sin(p * 5.3)); e = np.clip((y - .845) / .1115, 0, 1); e = np.arcsin(e); c_, s_ = -np.cos(p), np.sin(p); r = np.cos(e) / np.sqrt((s_ / .100) ** 2 + (c_ / np.where(c_ > 0, .112, .124)) ** 2); o_ = -.004 + (off + .004) * ss(st, st + .10, 1 - np.sin(e)); top = np.stack([HX0 + (r + o_ * np.cos(e)) * s_, .845 + (.1115 + o_) * np.sin(e), .135 + (r + o_ * np.cos(e)) * c_], -1)
    g = ss(0, .10, .845 - y); a_, b_, z_ = (ev(y, k, EY) for k in (EA, EB, ES)); f0 = np.stack([HX0 + (r + off) * s_ * (1 + .5 * (.845 - y)), y, .135 + (r + off) * c_ * 1.02], -1); f1 = np.stack([HX0 + (a_ + off + .007) * s_, y, z_ + (z_ - b_ + off + .007) * c_], -1)
    return np.where((y > .845)[..., None], top, f0 * (1 - g[..., None]) + f1 * g[..., None])
PE = 1.98; pb = np.cumsum(np.r_[0, [.34, .16, .50, .18, .44, .15, .60, .20, .40, .15, .54, .17, .34]]); pb = pb / pb[-1] * 2 * PE - PE; pb[[0, -1]] = -PE, PE
def seam(k, y): p = pb[k]; f = ss(1.45, PE, abs(p)); return p * (1 - .11 * f * ss(.86, .66, y)) + (1 - f) * .022 * np.sin((.95 - y) * 7 + k * 2.3) * ss(.90, .6, y)   # 맨 앞 경계는 귀 뒤로 물러나며 옆머리를 내보낸다
for k in range(len(pb) - 1):
    pm = (pb[k] + pb[k + 1]) / 2; f = ss(1.35, 1.75, abs(pm)); y1 = (.03 + .10 * abs(pm / 1.4) ** 2.4 + [.0, .085, .03, .125][k % 4]) * (1 - f) + .40 * f
    a_ = np.linspace(np.pi / 2, 0, 20); y_ = np.r_[.845 + .1115 * np.sin(a_), np.linspace(.845, .45, 27)[1:], *([np.linspace(.45, y1, 17)[1:]] if f > .01 else [np.linspace(.45, .32, 9)[1:], np.linspace(.32, y1, 14)[1:]])]; y_[0] -= 1e-5; n = len(y_)   # 이웃한 결끼리 같은 높이에서 나눠야 경계에 실금이 안 생긴다
    u = np.clip((.845 - y_) / (.845 - y1), 0, 1); L_, R_ = seam(k, y_), seam(k + 1, y_); m_, h_ = (L_ + R_) / 2, (R_ - L_) / 2
    ts = .66 + .06 * ((k * 7) % 5) / 4; w_ = (1 - .34 * ss(ts, .93, u)) * (1 - np.clip((u - .80) / .20, 0, 1) ** 2.0 * .985); m_ = m_ * (1 - .20 * ss(.45, 1, u)) - np.sign(pm + .02) * (.24 + .22 * ((k * 3) % 4) / 3) * ss(.70, 1, u) ** 1.5 * (1 - .75 * f); up = .0035 * (k % 3) * ss(ts, .9, u)
    row = [(-1, 0), (-.86, .34), (-.6, .70), (-.3, .93), (0, 1), (.3, .93), (.6, .70), (.86, .34), (1, 0), (.4, -.9), (-.4, -.9), (-1, 0)]; dm = [.0030, .0016, .0024][k % 3] * ss(.0, .10, 1 - y_ / .9565 + .02) * np.minimum(1, w_ * 2.2) * (1 + .8 * ss(ts, .8, u))
    G = np.stack([mane(m_ + e * h_ * w_, y_, up + dm * b_) for e, b_ in row], 1); uv = np.stack([np.tile([HID[k * 3 % 7] + .02 + .96 * (e + 1) / 2 for e, _ in row], (n, 1)), np.repeat(np.linspace(.0, .985, n)[:, None], len(row), 1)], -1)
    v, nn, f_ = grid(G, True); O2 = v - np.stack([np.full(len(v), HX0), np.where(v[:, 1] > .80, .80 + (v[:, 1] - .80) * .5, v[:, 1]), np.interp(v[:, 1], EY[::-1], ES[::-1])], 1); O2 /= np.linalg.norm(O2, axis=1, keepdims=True); inn = np.tile([b_ < 0 for _, b_ in row], n); sg = np.sign((nn * O2)[~inn].sum()); nn = nn * sg; f_ = f_ if sg > 0 else f_[:, ::-1]; nn = np.where(inn[:, None], nn, nn * .35 + O2 * .85); put('hair', v, nn, uv.reshape(-1, 2), hairw(v), f_)
    if k % 4 == 2 and f < .5: q_ = np.arange(n - 20, n); P = mane(m_ + h_ * w_ * .5 * (1 if k % 4 else -1), y_, up + .004)[q_]; P[:, 0] += np.linspace(0, 1, 20) ** 2 * .022 * (1 if k % 4 else -1); lock(P, .017, .003, 0, hairw, 16, .02, .6, .14, 1., .8, raw=True, t0=.5)
# --- 틀어 올린 고리 머리 두 개, 붉은 끈. 굵은 머릿결 여러 줄을 고리로 감았다
for s, (X, Y) in ((-1, (382, 118)), (1, (868, 118))):
    x, y_ = fd(X, Y); c = A(x, y_ + .002, .130); ax_ = A(s * .30, .05, .95); ax_ /= np.linalg.norm(ax_); e1 = np.cross((0, 1, 0), ax_); e1 /= np.linalg.norm(e1); e2 = np.cross(ax_, e1); dn = np.arctan2((A(HX0, .86, .13) - c) @ e2, (A(HX0, .86, .13) - c) @ e1); RR_, RT = .0320, .0150
    th_ = np.linspace(0, 2 * np.pi, 57); ci_ = lambda q_: 1 - .26 * ss(1.25, .45, abs((q_ - dn + np.pi) % (2 * np.pi) - np.pi)); pt_ = lambda q_, w1, k=1.: c + ((RR_ + RT * k * ci_(q_) * np.cos(w1) * (1 + .12 * np.cos(q_ - dn)))[..., None] * (e1 * np.cos(q_)[..., None] + e2 * np.sin(q_)[..., None])) + (RT * 1.35 * k * ci_(q_) * np.sin(w1))[..., None] * ax_
    qs = dn + np.linspace(0, 2 * np.pi, 60); wb = np.cumsum([0, 1.25, .7, 1.0, .55, 1.15, .8, .6]); wb = wb / wb[-1] * 2 * np.pi
    for k in range(7):      # 나선으로 감긴 결 일곱 줄이 가장자리를 나눠 갖는다
        e_ = np.linspace(-1, 1, 9); w1 = wb[k] + (wb[k + 1] - wb[k]) * (e_ + 1) / 2 + np.sin(qs[:, None] - dn) * .55 * s; G = pt_(np.repeat(qs[:, None], 9, 1), w1, 1.0 + .17 * (1 - e_ ** 2) ** .8 * np.ones_like(w1)); u_ = np.tile(HID[k] + .02 + .96 * (e_ + 1) / 2, (60, 1)); t_ = np.repeat((.05 + .62 * np.sin(np.clip((qs - dn) / (2 * np.pi), 0, 1) * np.pi) ** .7)[:, None], 9, 1); solid('hair', G, headw, False, uv=np.stack([u_, t_], -1), out=G - (c + RR_ * (e1 * np.cos(qs)[:, None] + e2 * np.sin(qs)[:, None]))[:, None])
    dd = e1 * np.cos(dn) + e2 * np.sin(dn); tg = np.cross(ax_, dd); k_ = np.linspace(0, 2 * np.pi, 49)      # 고리 밑동을 감싸 묶은 얇은 띠
    bd = [(-.0040, .0), (-.0036, .0009), (0, .0013), (.0036, .0009), (.0040, 0), (.0036, -.004), (-.0036, -.004), (-.0040, 0)]; bk_ = np.maximum(ss(-.6, .30, -np.sin(k_)), ss(.55, 1., -np.cos(k_) * np.sign(tg[1]))); solid('red', np.stack([c + dd * (.0215 + h_ * (1 - .8 * bk_))[:, None] + tg * ((.0540 + r_ * (1 - .8 * bk_)) * (1 - .15 * bk_) * np.cos(k_))[:, None] + ax_ * ((.0385 + r_ * (1 - .8 * bk_)) * (1 - .15 * bk_) * np.sin(k_))[:, None] for h_, r_ in bd], 1), headw)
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
# --- 앞에서 본 앞머리 모양. 게임에서 보는 방향에 맞춰 밀어 이마 그림자로 쓴다 (한 변 0.26m)
v_, f_ = PARTS['hair'][0], PARTS['hair'][4]; c_ = v_[f_]; k_ = (c_[:, :, 2].min(1) > .165) & (c_[:, :, 1].max(1) > .70) & (np.abs(c_[:, :, 0] - HX0).max(1) < .13); im_ = np.zeros((1024, 1024), 'u1')
for t_ in np.round(np.stack([((c_[k_][:, :, 0] - HX0) / .26 + .5) * 1024, (.95 - c_[k_][:, :, 1]) / .26 * 1024], -1)).astype(np.int32): cv2.fillConvexPoly(im_, t_, 255)
q_ = (np.abs(v_[:, 0] - HX0) < .035) & (v_[:, 1] > .815) & (v_[:, 1] < .85) & (v_[:, 2] > .165); w_ = (np.abs(HV[:, 0] - HX0) < .035) & (HV[:, 1] > .815) & (HV[:, 1] < .85); print('앞머리와 이마 사이', np.percentile(v_[q_, 2], [5, 50, 95]), np.percentile(HV[w_, 2], [5, 50, 95]))
cv2.imwrite(OUT + '/shade.webp', cv2.resize(cv2.GaussianBlur(im_, (0, 0), 1.6), (512, 512), interpolation=cv2.INTER_AREA), [cv2.IMWRITE_WEBP_QUALITY, 90])
PARTS['hair'][2][:, 0] *= .5; assert PARTS['hair'][2].max() < 4.09   # uv는 4.09까지만 저장된다(1/8000 단위 16비트). 셰이더에서 가로를 두 배로 되돌린다
