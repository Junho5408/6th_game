# 손: 거리장(뼈대에 살을 붙인 둥근 원뿔들)으로 조각한다. 쥔 손과 쉬는 손을 그 자세 그대로 만들어 관절이 뭉개지지 않는다.
# 좌표 (d, u, z): d 손목→손끝, u 손등 쪽, z 엄지 쪽. 단위는 게임의 미터
import xatlas, fast_simplification
from skimage import measure
U_ = lambda v: np.asarray(v, float) / np.linalg.norm(v)
def smin(a, b, k): h = np.maximum(k - np.abs(a - b), 0) / k; return np.minimum(a, b) - h * h * k * .25
def cone(p, a, b, r1, r2, up=None, flat=1.):  # 둥근 원뿔. flat < 1이면 up 방향으로 납작하다
    e = b - a; t = np.clip((p - a) @ e / (e @ e), 0, 1); w = p - a - t[:, None] * e
    if up is not None: k = w @ up; w = w + ((1 / flat - 1) * k)[:, None] * up; r = r1 + (r2 - r1) * t; L = np.linalg.norm(w, axis=1); return (L - r) * np.where(L > 1e-9, flat + (1 - flat) * np.sqrt(np.maximum(1 - (k / flat / np.maximum(L, 1e-9)) ** 2, 0)), flat)
    return np.linalg.norm(w, axis=1) - r1 - (r2 - r1) * t
def ball(p, c, r): return np.linalg.norm(p - c, axis=1) - r
def egg(p, c, r, ax=None): q = (p - c) if ax is None else (p - c) @ ax.T; r = np.asarray(r); k0 = np.linalg.norm(q / r, axis=1); k1 = np.linalg.norm(q / r ** 2, axis=1); return k0 * (k0 - 1) / np.maximum(k1, 1e-9)
MCP = [A(.0635, .0030, .0186), A(.0665, .0050, .0042), A(.0640, .0035, -.0098), A(.0590, .0000, -.0226)]; SEG = [(.0345, .0215, .0170), (.0375, .0245, .0178), (.0350, .0225, .0172), (.0298, .0180, .0162)]; FR = [1., 1.03, .96, .80]
class Hand:
    def __init__(h, flex, tilt, thumb, slim, kn, br=1., long=1., mark=1., kj=1., close=1., arch=0., pipe=None):  # kn, br: 마디 돌출과 굵기, kj: 마디 이음의 부풂, close: 손가락 모으기, arch: 너클의 높낮이, long: 손가락 길이, mark: 주름과 붉은 기
        h.pipe = pipe; h.kn = kn; h.br = br; h.mark = mark; h.kj = kj; h.mcp = [m * A(1, 1, close) + A(0, arch * v, 0) for m, v in zip(MCP, (.3, 1., .2, -1.))]; h.F = []
        for i in range(4):
            a = np.cumsum(np.radians(flex[i])); p = [h.mcp[i]]; n = []; D_ = []
            for k in range(3): d = U_([np.cos(a[k]), -np.sin(a[k]), tilt[i][min(k, 1)]]); D_.append(d); n.append(U_(np.cross(np.cross(d, A(np.sin(a[k]), np.cos(a[k]), 0)), d))); p.append(p[-1] + d * SEG[i][k] * long)
            h.F.append((p, D_, n, FR[i] * slim))
        p, n = thumb; p = [A(*q) for q in p]; D_ = [U_(p[k + 1] - p[k]) for k in range(3)]; h.T = (p, D_, [U_(np.cross(np.cross(d, A(*m)), d)) for d, m in zip(D_, n)], slim)
    def nail(h, f, th=False):  # 손톱판의 중심선과 반너비
        p, D_, n, s = f; r = (.0056 if th else .0050) * s; L = np.linalg.norm(p[3] - p[2]); d = D_[2]; m = n[2]; return p[2] + d * L * (.52 if th else .44) + m * r * .90, p[3] + d * (r * .75 + .0004) + m * r * .60, r * .76, r * .42, m, d
    def finger(h, q, f):
        p, D_, n, s = f; r = A(.0082, .0070, .0069, .0060, .0058, .0040) * s; pr = cone(q, p[0], p[1], r[0], r[1], n[0], .97); pr = smin(pr, egg(q, (p[0] + p[1]) / 2 - n[0] * .0022, A(.012, .0066 * s * h.br, .0068 * s * h.br), np.stack([D_[0], n[0], np.cross(D_[0], n[0])])), .003)
        o = U_(n[0] + n[1]); pr = smin(pr, ball(q, p[1] + o * h.kn, .0067 * s * h.br), .005 * h.kj); md = cone(q, p[1], p[2], r[2], r[3], n[1], .95); md = smin(md, egg(q, (p[1] + p[2]) / 2 - n[1] * .0018, A(.0085, .0058 * s * h.br, .0062 * s * h.br), np.stack([D_[1], n[1], np.cross(D_[1], n[1])])), .003)
        ds = cone(q, p[2], p[3] - D_[2] * .001, r[4], r[5], n[2], .90); ds = smin(ds, egg(q, p[2] + (p[3] - p[2]) * .62 - n[2] * .0014, A(.0088, .0046 * s, .0051 * s), np.stack([D_[2], n[2], np.cross(D_[2], n[2])])), .003); ds = smin(ds, ball(q, p[2] + U_(n[1] + n[2]) * h.kn * .5, .0058 * s * h.br), .003)
        return pr, smin(md, ds, .0025 * h.kj)
    def plate(h, q, f, th=False): a, b, r1, r2, m, d = h.nail(f, th); return cone(q, a, b, r1, r2, m, .30)
    def sdf(h, q, nails=True, pipe=False):
        c = [A(.004, .000, z) for z in (.0095, .0035, -.0030, -.0090)]; body = None
        for i in range(4): m = cone(q, c[i], h.mcp[i] - A(.002, .0012, 0), .0112, .0091 * (FR[i] ** .5)); body = m if body is None else smin(body, m, .0065)
        body = smin(body, cone(q, A(-.045, -.001, .0005), A(.004, -.0005, .0005), .0150, .0166, A(0, 1, 0), .74), .016); body = smin(body, egg(q, A(.030, -.0070, -.0150), A(.030, .0098, .0115)), .009); body = smin(body, egg(q, A(.052, -.0055, -.002), A(.012, .0085, .025)), .006)
        for i in range(4):  # 힘줄과 손가락뿌리 관절
            body = smin(body, cone(q, A(.012, .0080, c[i][2] * .8), h.mcp[i] + A(-.006, .0068, 0), .0016, .0024), .0055); fl = h.F[i][2][0]; o = U_(fl + A(0, 1, 0)); body = smin(body, ball(q, h.mcp[i] + o * (.0008 + h.kn), .0088 * FR[i] ** .5), .005)
        p, D_, n, s = h.T; body = smin(body, cone(q, p[0], p[1], .0112, .0092), .013); body = smin(body, egg(q, (p[0] * .55 + p[1] * .45) + A(0, -.004, -.004), A(.021, .0105, .0118), np.stack([D_[0], *(lambda e: (e, np.cross(D_[0], e)))(U_(np.cross(D_[0], A(0, 0, 1))))])), .008)
        tip = []; pr = None
        for i, f in enumerate(h.F): a, b = h.finger(q, f); pr = a if pr is None else smin(pr, a, .0013); tip.append((b, f[0][1]))
        body = smin(body, pr, .0036); pt = cone(q, p[1], p[2], .0088 * s, .0077 * s, n[1], .95); pt = smin(pt, ball(q, p[1] + n[1] * .001, .0090 * s), .003); body = smin(body, pt, .001 + .0065 * np.exp(-(np.linalg.norm(q - p[1], axis=1) / .016) ** 2))
        dt = cone(q, p[2], p[3], .0076 * s, .0058 * s, n[2], .86); dt = smin(dt, egg(q, p[2] + (p[3] - p[2]) * .60 - n[2] * .0016, A(.0125, .0062 * s, .0074 * s), np.stack([D_[2], n[2], np.cross(D_[2], n[2])])), .003); dt = smin(dt, ball(q, p[2] + U_(n[1] + n[2]) * .0004, .0072 * s * h.br), .003); tip.append((dt, p[2]))
        for b, j in tip: body = smin(body, b, .0006 + .0028 * h.kj * np.exp(-(np.linalg.norm(q - j, axis=1) / .009) ** 2))
        if h.pipe is not None: body = smin(body, cone(q, A(.0385, -.0215, -.0160), A(.0385, -.0215, .0165), .0085, .0085), .004)  # 손바닥 살이 대를 받친다
        if nails:
            for f, th in [(f, 0) for f in h.F] + [(h.T, 1)]: body = smin(body, h.plate(q, f, th), .0010)
        if pipe and h.pipe is not None: body = np.minimum(body, np.linalg.norm(q[:, :2] - h.pipe, axis=1) - .0074)
        return body
    def bake(h, step=.00055, tris=15000, N=1024):  # 미리보기는 step=.0009, N=512
        lo, hi = A(-.026, -.066, -.044), A(.150, .024, .070); g = [np.arange(a, b, step * 4) for a, b in zip(lo, hi)]; P = np.stack(np.meshgrid(*g, indexing='ij'), -1).reshape(-1, 3); c = h.sdf(P).reshape([len(k) for k in g]); near = np.abs(c) < step * 9
        f = nd.zoom(c, 4, order=1, grid_mode=False) if 0 else np.kron(c, np.ones((4, 4, 4))); mk = np.kron(near, np.ones((4, 4, 4), bool)); ij = np.argwhere(mk); f[mk] = np.concatenate([h.sdf(lo + q * step) for q in np.array_split(ij, max(len(ij) // 200000, 1))]); v, F, _, _ = measure.marching_cubes(f, 0); v = v * step + lo
        v, F = fast_simplification.simplify(v.astype('f4'), F.astype('i4'), target_count=tris, agg=3); v = v.astype(float); F = F[v[F][..., 0].max(1) > -.0235]; cc = trimesh.graph.connected_components(np.vstack([F[:, :2], F[:, 1:]])); F = F[np.isin(F, max(cc, key=len)).all(1)]
        def grad(q, e=.0003, **k): return np.stack([h.sdf(q + A(*(e * np.eye(3)[a])), **k) - h.sdf(q - A(*(e * np.eye(3)[a])), **k) for a in range(3)], 1)
        n = grad(v); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9); fn = np.cross(v[F[:, 1]] - v[F[:, 0]], v[F[:, 2]] - v[F[:, 0]]); F = F[:, ::-1] if (fn * n[F].mean(1)).sum() < 0 else F
        vm, ix, uv = xatlas.parametrize(v.astype('f4'), F.astype('u4'), n.astype('f4')); ix = ix.astype(int); V, Nn = v[vm], n[vm]
        # 펼친 자리마다 입체 위치를 구해 색을 칠한다
        pos = np.zeros((N, N, 3), 'f4'); cov = np.zeros((N, N), bool); T = uv[ix] * N
        for t, tri in zip(T, ix):
            x0, y0 = np.maximum(np.floor(t.min(0)).astype(int) - 1, 0); x1, y1 = np.minimum(np.ceil(t.max(0)).astype(int) + 2, N); X, Y = np.meshgrid(np.arange(x0, x1) + .5, np.arange(y0, y1) + .5); a, b, c = t; de = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
            if abs(de) < 1e-9: continue
            l0 = ((b[1] - c[1]) * (X - c[0]) + (c[0] - b[0]) * (Y - c[1])) / de; l1 = ((c[1] - a[1]) * (X - c[0]) + (a[0] - c[0]) * (Y - c[1])) / de; l2 = 1 - l0 - l1; m = (np.minimum(np.minimum(l0, l1), l2) > -.02); W_ = np.stack([l0, l1, l2], -1)[m]; pos[y0:y1, x0:x1][m] = W_ @ V[tri]; cov[y0:y1, x0:x1] |= m
        Q = pos[cov].astype(float); C_ = np.concatenate([h.paint(q, grad) for q in np.array_split(Q, max(len(Q) // 60000, 1))]); im = np.zeros((N, N, 3), 'f4'); im[cov] = C_; j = nd.distance_transform_edt(~cov, return_distances=False, return_indices=True); return V, Nn, uv, ix, im[j[0], j[1]]
    def paint(h, q, grad):
        n = grad(q, .0004, nails=False); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9); ao = np.zeros(len(q)); ws = 0
        for t, w in ((.0015, 1.), (.0035, 1.), (.007, .9), (.013, .7), (.022, .5)): ao += w * np.clip(1 - h.sdf(q + n * t, nails=False, pipe=True) / t, 0, 1.2); ws += w
        ao = np.clip(ao / ws, 0, 1); cv = np.zeros(len(q))
        for e in np.eye(3): cv += h.sdf(q + e * .0016, nails=False) + h.sdf(q - e * .0016, nails=False)
        cv = np.clip((cv - 6 * h.sdf(q, nails=False)) / .0016 * .5, -1, 1); C_ = np.tile(A(240, 209, 197), (len(q), 1)); mul = lambda k, c: np.multiply(C_, 1 - k[:, None] * (1 - A(*c)), out=C_); G2 = lambda c, r: np.exp(-(((q - c) / r) ** 2).sum(1))
        red = np.zeros(len(q)); ln = np.zeros(len(q))
        for i, f in enumerate(h.F + [h.T]):
            p, D_, m, s = f; th = i == 4; R_ = .0078 if th else .0066; red += .75 * G2(p[3], .0085) + .28 * G2(p[2] + U_(m[1] + m[2]) * R_, .0055)
            if not th: red += .40 * h.mark * G2(p[1] + U_(m[0] + m[1]) * .0072, .0050) + .30 * G2(p[0] + U_(m[0] + A(0, 1, 0)) * .010, .0052)
            for k, (a, wd) in enumerate(((1, h.mark), (2, .8 * h.mark))):  # 마디 주름: 손등 쪽 가는 줄, 손바닥 쪽 접힌 줄
                e = q - p[a]; ax = U_(D_[a - 1] + D_[a]); N_ = U_(m[a - 1] + m[a]); o = e @ ax; lat = e @ np.cross(ax, N_); hgt = e @ N_; rr = (.0085 if th else .0072) * s; ins = (np.linalg.norm(e, axis=1) < rr * 1.7); bend = float(np.degrees(np.arccos(np.clip(D_[a - 1] @ D_[a], -1, 1)))); dr = max(1 - bend / 70, .0)
                for of, st in ((-.0013, .55), (0., .8), (.0014, .5)): ln += ins * (hgt > 0) * dr * wd * st * np.exp(-((o - of - .10 * (lat / rr) ** 2 * np.sign(of + 1e-9) * .004) / .00026) ** 2) * ss(.85, .25, np.abs(lat) / rr) * .55
                ln += ins * (hgt < 0) * wd * .5 * np.exp(-((o + .0002) / .00050) ** 2) * ss(-.05, -.6, hgt / rr)
        for path in ([(.058, .024), (.046, .012), (.032, .004), (.014, .003)], [(.055, .023), (.048, .008), (.042, -.010), (.038, -.022)], [(.0545, -.026), (.0520, -.012), (.0540, .000), (.0590, .008)]):  # 손금
            c = curve(path, 60); dd = cKDTree(c).query(q[:, [0, 2]])[0]; ln += np.exp(-(dd / .0008) ** 2) * ss(-.25, -.6, n[:, 1]) * .42
        red += .35 * ss(-.2, -.8, n[:, 1]) * (G2(A(.026, -.016, -.016), .014) + G2(A(.024, -.016, .020), .014)); mul(np.clip(red, 0, 1), (1.0, .83, .80)); mul(ss(.10, .80, ao), (.76, .56, .54)); mul(np.clip(cv, 0, 1) * .75, (.80, .55, .50)); C_ += (np.clip(-cv, 0, 1) * 7)[:, None]; mul(np.clip(ln, 0, 1) * .8, (.72, .45, .42))
        fd = np.sort(np.stack([np.minimum(*h.finger(q, f)) for f in h.F]), 0); mul(np.exp(-((fd[1] - fd[0]) / .0009) ** 2) * ss(.0026, .0008, fd[1]) * .75, (.62, .33, .30))  # 맞닿은 손가락 사이의 고른 선
        side = 1 - np.abs(n @ A(0, 1, 0)); mul(ss(.55, 1., side) * .22, (.86, .68, .64))
        for f, th in [(f, 0) for f in h.F] + [(h.T, 1)]:  # 손톱: 다홍 칠, 가장자리 그늘, 세로 윤기
            a, b, r1, r2, m, d = h.nail(f, th); pl = h.plate(q, f, th); e = q - a; L = (b - a) @ d + r2; t = (e @ d) / L; lat = e @ np.cross(d, m) / r1; t = (e @ d + r1) / (L + r1); k = ss(1., .90, (np.abs(lat) / (1.04 - .42 * np.clip(t, 0, 1) ** 2)) ** 2.2 + np.abs(2 * t - 1) ** 3.5) * (e @ m > -.0030) * (np.abs(e @ m) < .0055) * (pl < .0014); base = A(172, 24, 34) * (1 - .30 * ss(.55, 1.05, np.abs(lat)))[:, None] * (1.10 - .28 * ss(.9, -.2, t))[:, None]
            base += (A(255, 176, 170) - base) * (np.exp(-((lat + .30) / .13) ** 2) * ss(-.05, .15, t) * ss(.95, .6, t) * .75)[:, None]; C_ = C_ * (1 - k[:, None]) + base * k[:, None]; rim = np.exp(-((pl - .0002) / .00035) ** 2) * (1 - k) * (e @ m > -.002); C_ *= 1 - .16 * rim[:, None] * A(.5, 1, 1)
        return np.clip(C_, 0, 255)
HANDS = {'R': Hand([(66, 104, 48), (71, 103, 48), (78, 102, 50), (87, 98, 52)], [(-.06, -.07), (-.02, -.02), (.03, .03), (.09, .08)], ([(.009, -.008, .0155), (.0310, -.0280, .0290), (.0470, -.0445, .0215), (.0565, -.0450, .0045)], [(0, 1, 1), (-.5, -.7, .5), (0, -1, .12)]), (.88), .0026, .93, close=.89, arch=.0042, pipe=A(.0550, -.0200)),
         'L': Hand([(5, 12, 7), (11, 19, 10), (15, 24, 13), (21, 28, 15)], [(.08, .05), (.00, .00), (-.02, -.02), (-.085, -.055)], ([(.009, -.006, .0150), (.0350, -.0150, .0350), (.0600, -.0215, .0435), (.0800, -.0275, .0455)], [(0, 1, 1), (-.2, .75, .65), (-.1, .75, .65)]), .88, .0010, .84, 1.14, .45, .35, close=.94, arch=.0016)}
