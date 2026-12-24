# 만들어 둔 모델에서 치마 천 계산용 성긴 격자 두 장(안치마, 겉치마)을 뽑는다. build.py 다음에: python tools/hongyeon/skirt.py model/hongyeon
import sys, json, base64, numpy as np
D = sys.argv[1]; src = open(D + '/hongyeon.js').read(); META = json.loads(src[src.index('{'):src.index(';\n')]); RAW = base64.b64decode(src[src.index('DATA = "') + 8:src.rindex('"')]); SK = np.array([b[0].startswith('skirt') for b in META['bones']]); ZC = .03
def geo(n):  # 점, 치마 뼈의 무게, uv
    m = META['parts'][n]; v, o = m['v'], m['o']; g = lambda k, t, c: np.frombuffer(RAW, t, v * c, o[k]).reshape(v, c); return g(0, '<i2', 3) / 16000, (g(4, 'u1', 4) / 255 * SK[g(3, 'u1', 4)]).sum(1), g(2, '<i2', 2) / 8000
def radial(P, ys, na=72):  # 높이와 방향마다 중심축에서의 거리
    a = np.arctan2(P[:, 0], P[:, 2] - ZC); r = np.hypot(P[:, 0], P[:, 2] - ZC); T = np.full((len(ys), na), np.nan)
    for i, y in enumerate(ys):
        for j in range(na):
            c = -np.pi + (j + .5) / na * 2 * np.pi; w = np.exp(-(((a - c + np.pi) % (2 * np.pi) - np.pi) / .10) ** 2 - ((P[:, 1] - y) / .02) ** 2); T[i, j] = (w * r).sum() / w.sum() if w.sum() > 1e-3 else np.nan
        m = ~np.isnan(T[i]); T[i] = np.interp(np.arange(na), np.arange(na)[m], T[i][m], period=na)
    def at(y, a):
        j = ((a + np.pi) / (2 * np.pi) * na - .5) % na; j0 = np.floor(j).astype(int); fj = j - j0; i = np.clip(np.interp(-y, -ys, np.arange(len(ys))), 0, len(ys) - 1.001); i0 = i.astype(int); fi = i - i0; g = lambda p, q: T[p, q % na]; return (g(i0, j0) * (1 - fj) + g(i0, j0 + 1) * fj) * (1 - fi) + (g(i0 + 1, j0) * (1 - fj) + g(i0 + 1, j0 + 1) * fj) * fi
    return at
pos = lambda r, y, a: np.stack([r * np.sin(a), y, ZC + r * np.cos(a)], -1)
IC, IR, OC, OR = 72, 20, 65, 22
P, s, uv = geo('black'); P = P[(s > .01) & (uv[:, 0] >= 2)]; rad = radial(P, np.linspace(.955, .182, 24)); y, a = np.meshgrid(np.linspace(.945, .186, IR), np.linspace(-np.pi, np.pi, IC + 1)[:-1], indexing='ij'); t = (.945 - y) / .759
inner = pos(rad(y, a) * (1 + .03 * np.sin(a * 9) * np.clip(t * 1.6, 0, 1)), y, a)     # 주름이 잡힐 여분을 물결로 준다
P, s, _ = geo('coat'); P = P[s > .01]; rad = radial(P, np.linspace(.949, .034, 26)); ac = np.abs(np.arctan2(P[:, 0], P[:, 2] - ZC)); edge = [ac[np.abs(P[:, 1] - y_) < .03].min() for y_ in (.95, .90, .70, .40, .06)]; hem = [P[np.abs(ac - k) < .15][:, 1].min() for k in (.92, 1.6, 3.05)]
outer = np.zeros((OR, OC, 3)); u = np.linspace(0, 1, OC)
for i, t in enumerate(np.linspace(0, 1, OR)):    # 왼 앞섶에서 등을 돌아 오른 앞섶까지
    e = np.interp(-(.945 - t * .90), [-.95, -.90, -.70, -.40, -.04], edge); a = e + (2 * np.pi - 2 * e) * u; aw = np.where(a > np.pi, a - 2 * np.pi, a); y = .945 + (np.interp(np.abs(aw), [.8, 1.6, np.pi], hem) + .004 - .945) * t; outer[i] = pos(rad(y, aw) * (1 + .02 * np.sin(a * 9) * t), y, a)
q = lambda G: base64.b64encode(np.round(G * 16000).astype('<i2').tobytes()).decode()
open(D + '/skirt.js', 'w').write(f'// tools/hongyeon/skirt.py가 만든 파일: 치마 천 계산용 격자 (행, 열, 점)\nexport const INNER = [{IR}, {IC}, "{q(inner)}"];\nexport const OUTER = [{OR}, {OC}, "{q(outer)}"];\n'); print('앞섶', np.round(edge, 2), '밑단', np.round(hem, 3), inner.shape, outer.shape)
