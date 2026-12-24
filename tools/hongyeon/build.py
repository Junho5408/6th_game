# 홍연 만들기: 얼굴·옷·머리를 각각 따로 만들고 원화(앞, 뒤, 얼굴)의 무늬를 옷본에 맞춰 입힌다
# 쓰는 법: python build.py <원화 폴더> <model/hongyeon 폴더>   (원화 폴더: apose.jpg, back.jpg, face.jpg, col.npz의 p0·p1, face_M.npy, mesh_apose_1.npz)
import sys, numpy as np, cv2, trimesh
from scipy import ndimage as nd
from rig import *
W, OUT = sys.argv[1], sys.argv[2]; H = np.load(W + '/col.npz'); p0, p1 = H['p0'], H['p1']; FM = np.load(W + '/face_M.npy'); FR, BK, FC = (cv2.imread(f'{W}/{n}.jpg').astype('f4') for n in ('apose', 'back', 'face')); HT, WD = FR.shape[:2]
fpx = lambda P: np.stack([p0[2] + P[..., 0] * p0[0] * 1e3, p0[3] - P[..., 1] * p0[1] * 1e3], -1); bpx = lambda P: np.stack([p1[2] - P[..., 0] * p1[0] * 1e3, p1[3] - P[..., 1] * p1[1] * 1e3], -1)
D = lambda X, Y: ((X * 1.15 - p0[2]) / (p0[0] * 1e3), (p0[3] - Y * 1.15) / (p0[1] * 1e3))      # 앞 원화를 1725 너비로 본 화면 좌표 → q
fcp = lambda P: (lambda u: np.stack([FM[0, 0] * u[..., 0] + FM[0, 2], FM[1, 1] * u[..., 1] + FM[1, 2]], -1))(fpx(P))
def rs(img, p): return cv2.remap(img, p[..., 0].astype('f4'), p[..., 1].astype('f4'), cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
PARTS = {}
def put(name, v, n, uv, w, f):
    if name in PARTS: a = PARTS[name]; f = f + len(a[0]); PARTS[name] = tuple(np.concatenate(z) for z in zip(a, (v, n, uv, w, f)))
    else: PARTS[name] = (v, n, uv, w, f)
def grid(P, wrap=False, flip=False):  # (행, 열, 3) 격자 → 점, 법선, 면. wrap: 첫 열과 끝 열이 같은 자리
    r, c = P.shape[:2]; i = np.arange(r * c).reshape(r, c); a, b, d, e = i[:-1, :-1].ravel(), i[:-1, 1:].ravel(), i[1:, :-1].ravel(), i[1:, 1:].ravel(); f = np.r_[np.c_[a, d, b], np.c_[b, d, e]]; f = f[:, ::-1] if flip else f; v = P.reshape(-1, 3); fn = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); n = np.zeros_like(v)
    for k in range(3): np.add.at(n, f[:, k], fn)
    if wrap: n = n.reshape(r, c, 3); s = n[:, 0] + n[:, -1]; n[:, 0] = n[:, -1] = s; n = n.reshape(-1, 3)
    ok = np.linalg.norm(fn, axis=1) > 1e-12; return v, n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12), f[ok]
def curve(pts, n):  # 매끈한 곡선 위의 같은 간격 점
    from scipy.interpolate import PchipInterpolator as PI_
    p = np.array(pts, float); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]; s /= s[-1]; g = PI_(s, p)(np.linspace(0, 1, 400)); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(g, axis=0), axis=1))]; return np.stack([np.interp(np.linspace(0, s[-1], n), s, g[:, k]) for k in range(p.shape[1])], 1)
def coons(top, bot, left, right):  # 네 곡선 안을 채운 격자. top/bot: 왼→오, left/right: 위→아래
    r, c = len(left), len(top); u, w = np.meshgrid(np.linspace(0, 1, c), np.linspace(0, 1, r)); u, w = u[..., None], w[..., None]; return (1 - w) * top[None] + w * bot[None] + (1 - u) * left[:, None] + u * right[:, None] - ((1 - u) * (1 - w) * top[0] + u * (1 - w) * top[-1] + (1 - u) * w * bot[0] + u * w * bot[-1])
def tube(path, rad, seg=8, up=(0, 0, 1), flat=1., cap=True):  # 줄·테두리. rad: 굵기(점마다 또는 하나)
    p = np.asarray(path, float); d = np.gradient(p, axis=0); d /= np.linalg.norm(d, axis=1, keepdims=True); u = np.cross(d, np.broadcast_to(np.asarray(up, float), p.shape)); u /= np.maximum(np.linalg.norm(u, axis=1, keepdims=True), 1e-9); v_ = np.cross(u, d); a = np.linspace(0, 2 * np.pi, seg + 1); rad = np.broadcast_to(rad, len(p))[:, None, None]
    return p[:, None] + rad * (u[:, None] * np.cos(a)[None, :, None] + v_[:, None] * np.sin(a)[None, :, None] * flat)
def solid(name, G, wf, wrap=True, flip=False, uv=None, out=None):  # out: 바깥 방향(점마다). 주면 앞뒷면을 스스로 맞춘다
    v, n, f = grid(G, wrap, flip)
    if out is not None and (n * np.broadcast_to(out, G.shape).reshape(-1, 3)).sum() < 0: n, f = -n, f[:, ::-1]
    r, c = G.shape[:2]; U = np.stack(np.meshgrid(np.linspace(0, 1, c), np.linspace(0, 1, r)), -1).reshape(-1, 2) if uv is None else uv.reshape(-1, 2); put(name, v, n, U, wf(v), f)
def tubes(name, path, rad, wf, **k): solid(name, tube(path, rad, **k), wf)
# ==================================================== 원화 손질
def feather_fill(img, bad):  # 못 쓰는 칸을 가장 가까운 좋은 색으로
    j = nd.distance_transform_edt(bad, return_distances=False, return_indices=True); return img[j[0], j[1]]
def hairlike(t): r, g, b = t[..., 2], t[..., 1], t[..., 0]; mx, mn = t.max(-1), t.min(-1); sat = (mx - mn) / (mx + 1); return (mx > 118) & (sat < .36) & (r - g < 36) & (g >= b - 4)
RED, DRED, BLK, GLD = A(46, 38, 128), A(30, 22, 74), A(30, 28, 30), A(92, 142, 190)
exec(open(__file__.replace('build.py', 'skin.py')).read()); exec(open(__file__.replace('build.py', 'dress.py')).read())
import os
if os.path.exists(__file__.replace('build.py', 'hair.py')): exec(open(__file__.replace('build.py', 'hair.py')).read())
# 앞판과 뒤판이 만나는 솔기의 법선을 맞춰 외곽선이 벌어지지 않게 한다
def weld(names):
    P = np.concatenate([PARTS[k][0] for k in names]); n = np.concatenate([PARTS[k][1] for k in names]).copy(); _, i = np.unique(np.round(P * 4e3).astype(int), axis=0, return_inverse=True); i = i.ravel(); a = np.zeros((i.max() + 1, 3)); np.add.at(a, i, n); m = a[i]; ok = (m * n).sum(1) > .3; n[ok] = (m / np.maximum(np.linalg.norm(m, axis=1, keepdims=True), 1e-9))[ok]; o = 0
    for k in names: p = PARTS[k]; PARTS[k] = (p[0], n[o:o + len(p[0])], *p[2:]); o += len(p[0])
weld(['front', 'back', 'coat'])
# 원화처럼 하관을 길게: 그림 자리는 그대로 두고 코밑에서 턱끝까지 늘린 뒤 목에서 되돌린다
p = PARTS['skin']; y_ = p[0][:, 1]; p[0][:, 1] = y_ - .0036 * np.clip((.754 - y_) / .054, 0, 1) * ss(.640, .690, y_)
save(OUT + '/hongyeon.js', PARTS)
