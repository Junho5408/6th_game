#!/usr/bin/env python3
"""VRoid(VRM 0.x) 캐릭터를 게임용 경량 데이터로 변환한다.
사용법: python3 tools/bake.py 원본.vrm model            (운휘)
        python3 tools/bake.py 원본.vrm model/gildong gildong  (홍길동)
        python3 tools/bake.py 원본.vrm model/mukran mukran 앞머리.vrm   (묵란: 뒷머리는 원본, 앞머리는 두 번째 모델에서 가져온다)
        python3 tools/bake.py 원본.vrm model/seorin seorin          (서린·강무·소소·령아)
        python3 tools/bake.py 원본.vrm model/jeokbi jeokbi 살결.vrm  (적비·연리: 얼굴 무늬가 없는 모델에서 살결 그림만 빌린다)
 - 얼굴/머리/손/몸을 꺼내고 원래 옷은 버린다. 몸 표면을 부풀려 도포 몸판과 바지·장화를 만든다.
 - 성인 검사 비율로 조정(다리 길게, 머리 작게)하고 앞머리를 가운데서 갈라 넘긴다.
필요: numpy, pillow"""
import sys, io, json, struct, base64, math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

src, out, who = sys.argv[1], sys.argv[2].rstrip('/'), (sys.argv[3:] or ['heroine'])[0]
CFG = {  # 비율과 눈동자 색(위 테두리, 위, 아래, 무늬, 반사광, 동공 빛)
    'heroine': dict(scale=.995, leg=1.08, head=.93, comb=True, iris=[(34, 36, 92), (52, 104, 214), (128, 214, 255), (214, 246, 255), (176, 150, 255), (70, 96, 190)]),
    'gildong': dict(scale=1.0, leg=1.1, head=.9, comb=False, iris=[(40, 24, 22), (122, 66, 26), (232, 168, 74), (255, 226, 160), (255, 190, 120), (120, 70, 40)]),
    'mukran': dict(scale=1.02, leg=1.13, head=.90, comb=True, front=[*range(22, 41), *range(42, 46), 49, 50, 53, 54, 55, 57, 58], back=[12, 16, 17, 18, *range(19, 44)], iris=[(16, 30, 38), (30, 78, 88), (112, 178, 176), (206, 236, 230), (150, 210, 214), (46, 92, 98)]),
    # drop: 버릴 머리 다발, bang: 앞머리(끝을 뾰족하게 모으고 길이를 바꾼다), age: 어른스럽게 다듬는 세기, mk: 화장(눈가색·세기·볼·입술색·세기)
    'seorin': dict(bust=0.55, scale=1.03, leg=1.15, head=.885, comb=False, drop=range(53, 58), bang={**{k: 1.30 for k in range(15, 25)}}, age=dict(eu=.21, el=.14, up=.0034, jaw=.0060, slim=.022), mk=((96, 104, 150), .30, .10, (206, 112, 124), .34), iris=[(18, 34, 74), (58, 112, 176), (150, 206, 238), (226, 246, 255), (178, 206, 255), (70, 110, 170)]),
    'jeokbi': dict(bust=0.45, scale=1.05, leg=1.15, head=.875, comb=False, drop=[51, 52, 56, 64], bang={}, age=dict(eu=.16, el=.12, up=.0046, jaw=.0066, slim=.020), mk=((158, 26, 34), .80, .08, (176, 34, 44), .66), iris=[(58, 14, 10), (164, 52, 18), (246, 170, 62), (255, 232, 150), (255, 150, 90), (150, 60, 20)]),
    'gangmu': dict(thin=.0062, scale=.985, leg=1.10, head=.885, comb=False, drop=[82, 16], bang={}, age=dict(eu=.03, el=.03, up=.0004, jaw=.0050, slim=0), mk=None, iris=[(44, 24, 12), (108, 66, 28), (196, 136, 66), (244, 210, 150), (220, 170, 110), (96, 60, 30)]),
    'yeonri': dict(bust=0.45, long=[*range(0, 20), 43, 44], longk=.42, scale=1.02, leg=1.15, head=.885, comb=False, drop=[40, 41, 42], bang={**{k: 1.06 for k in (24, *range(34, 40))}}, age=dict(eu=.14, el=.10, up=.0026, jaw=.0056, slim=.014, ear=0), mk=((90, 116, 70), .26, .12, (214, 122, 110), .34), iris=[(14, 48, 34), (40, 118, 70), (142, 214, 120), (226, 250, 190), (180, 236, 190), (50, 120, 70)]),
    'soso': dict(bust=0.55, scale=.985, leg=1.13, head=.90, comb=False, drop=range(6), bang={}, age=dict(eu=.12, el=.10, up=.0034, jaw=.0050, slim=.012), mk=((206, 70, 118), .46, .18, (220, 84, 118), .48), iris=[(64, 14, 44), (176, 40, 104), (250, 140, 186), (255, 220, 236), (255, 170, 214), (150, 40, 100)]),
    'ryeonga': dict(bust=0.5, scale=1.01, leg=1.15, head=.885, comb=False, drop=[40, 41, 42], bang={**{k: 1.05 for k in (24, *range(34, 40))}}, long=[*range(0, 20), 43, 44, 25, 29], age=dict(eu=.15, el=.11, up=.0020, jaw=.0056, slim=.016), mk=((176, 70, 96), .40, .10, (206, 74, 92), .50), iris=[(44, 26, 92), (112, 76, 190), (196, 166, 246), (244, 232, 255), (226, 190, 255), (110, 80, 180)]),
}[who]; AGE = CFG.get('age')
SCALE, LEG, HEAD, COMB = CFG['scale'], CFG['leg'], CFG['head'], CFG['comb']
b = open(src, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; g = json.loads(b[20:20 + n]); B = b[28 + n:]
CT = {5121: np.uint8, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}
def acc(i):
    a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; c = NC[a['type']]
    return np.frombuffer(B, CT[a['componentType']], a['count'] * c, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, c)
N = g['nodes']; par = {c: i for i, x in enumerate(N) for c in x.get('children', [])}; F = np.array([-1, 1, -1.])  # VRM0은 -Z를 봄 → +Z로
def wpos(i):
    p = np.zeros(3)
    while i is not None: p = p + np.array(N[i].get('translation', [0, 0, 0])); i = par.get(i)
    return p * F

# ---- 뼈대 ----
H = {'hips': 'hips', 'spine': 'spine', 'chest': 'chest', 'upperChest': 'upper', 'neck': 'neck', 'head': 'head'}
for s, S in (('left', 'L'), ('right', 'R')):
    H.update({s + 'Shoulder': 'cl' + S, s + 'UpperArm': 'sh' + S, s + 'LowerArm': 'el' + S, s + 'Hand': 'wr' + S, s + 'UpperLeg': 'hp' + S, s + 'LowerLeg': 'kn' + S, s + 'Foot': 'an' + S})
    for f in ('Thumb', 'Index', 'Middle', 'Ring', 'Little'):
        for k, q in enumerate(('Proximal', 'Intermediate', 'Distal')): H[s + f + q] = f'{f}{k}{S}'
node = {}
for h in g['extensions']['VRM']['humanoid']['humanBones']:
    if h['bone'] in H: node[h['node']] = H[h['bone']]
hc = 0
def walk(i):  # 머리카락 뼈
    global hc
    if 'HairJoint' in N[i].get('name', '') : node[i] = f'hair{hc}'; hc += 1
    for c in N[i].get('children', []): walk(c)
walk(next(i for i, x in enumerate(N) if x.get('name') == 'J_Bip_C_Head'))
order = []
def topo(i):
    if i in node: order.append(i)
    for c in N[i].get('children', []): topo(c)
for r in range(len(N)):
    if r not in par: topo(r)
idx = {i: k for k, i in enumerate(order)}
def up(i):
    while i is not None and i not in idx: i = par.get(i)
    return i
parent = [idx.get(up(par.get(i)), -1) for i in order]; old = np.array([wpos(i) for i in order]); names = [node[i] for i in order]
def lin(nm):
    if nm[:2] in ('hp', 'kn'): return np.array([1, LEG, 1]) * SCALE
    if nm == 'head' or nm.startswith('hair'): return np.array([.97, 1.03, 1]) * SCALE * HEAD
    return np.ones(3) * SCALE
M = np.array([lin(x) for x in names]); new = np.zeros_like(old)
for k, p in enumerate(parent): new[k] = old[k] * SCALE if p < 0 else new[p] + M[p] * (old[k] - old[p])
sole = new[names.index('anL')][1] - old[names.index('anL')][1] * SCALE; new[:, 1] -= sole
def skin(mesh):
    a = mesh['primitives'][0]['attributes']; sk = g['skins'][next(x['skin'] for x in N if 'mesh' in x and g['meshes'][x['mesh']] is mesh)]['joints']
    J = acc(a['JOINTS_0']).astype(int); W = acc(a['WEIGHTS_0']).astype(float); J = np.vectorize(lambda j: idx.get(up(sk[j]), 0))(J); W /= W.sum(1, keepdims=True)
    P = acc(a['POSITION']) * F; Q = sum(W[:, k:k + 1] * ((P - old[J[:, k]]) * M[J[:, k]] + new[J[:, k]]) for k in range(4))
    return dict(P=Q, N=acc(a['NORMAL']) * F, U=acc(a['TEXCOORD_0']).astype(float), J=J, W=W)
def pick(d, tris):
    v, inv = np.unique(tris, return_inverse=True); return {k: x[v] for k, x in d.items()} | {'I': inv.reshape(-1, 3)}
def joinp(L):
    o = {k: np.concatenate([x[k] for x in L]) for k in 'PNUJW'}; c = 0; I = []
    for x in L: I.append(x['I'] + c); c += len(x['P'])
    return o | {'I': np.concatenate(I)}
face, body, hair = g['meshes']; tri = lambda q: acc(q['indices']).astype(int).reshape(-1, 3)
mname = lambda q: g['materials'][q['material']]['name']; parts = {}

# ---- 얼굴 ----
def mature(P, eu=.07, el=.05, up=.0022, jaw=.0040, slim=.012, ear=1):
    """조각된 얼굴을 살리면서 조금만 어른스럽게: 눈꼬리를 살짝 올리고 턱을 조금 길게"""
    ss = lambda a, b2, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b2 - a), 0, 1)); o = P.copy(); q = P - new[names.index('head')]; x, y, z = q.T; ax, sg = abs(x), np.sign(x); fr = ss(.0, .05, z)
    ex, ey = EYE; u = (ax - ex) / .030; v = (y - ey) / .024; w = np.exp(-(np.maximum(abs(u) - .75, 0) ** 2) * 6 - (np.maximum(abs(v) - .8, 0) ** 2) * 3) * fr
    dy = y - ey; y2 = y + (dy * np.where(dy > 0, -eu, -el) + up * np.clip(u, -1.1, 1.4)) * w; x2 = ax + (ax - ex) * .05 * w
    lo = ss(ey - .014, ey - .078, y); y2 = y2 - jaw * lo * fr; ch = ss(ey - .02, ey - .055, y) * ss(.018, .055, ax); x2 = x2 * (1 - slim * ch)
    ear = ear * (1 - ss(.012, .030, z)) * ss(ey - .075, ey - .055, y) * (1 - ss(ey + .035, ey + .055, y)); lim = .068; x2 = np.where(x2 > lim, x2 - (x2 - lim) * .45 * ear, x2)  # 귀는 머리 쪽으로 눕힌다
    ty, bell = TIP[0], lambda c, w: np.exp(-((y - c) / w) ** 2); z2 = z - (.0021 * bell(ty, .0075) * np.exp(-(x / .010) ** 2) - .0016 * bell(ty - .020, .008) * np.exp(-(x / .016) ** 2) - .0030 * bell(ty - .056, .014) * np.exp(-(x / .022) ** 2)) * fr  # 코끝은 둥글게, 입술과 턱 끝은 조금 앞으로
    o[:, 0], o[:, 1], o[:, 2] = x2 * sg, y2, z2; o += new[names.index('head')]; return o
EYE = [0, 0]; TIP = [0]
fd = skin(face); hp = new[names.index('head')]; T = face['primitives'][0]['targets']
TN = (face['primitives'][0].get('extras') or face.get('extras'))['targetNames']
KEEP = {k: next(i for i, x in enumerate(TN) if x.endswith('Fcl_' + v)) for k, v in {'browAngry': 'BRW_Angry', 'browSad': 'BRW_Sorrow', 'eyeAngry': 'EYE_Angry', 'close': 'EYE_Close', 'smile': 'MTH_Fun', 'frown': 'MTH_Angry', 'mouthA': 'MTH_A', 'mouthE': 'MTH_E'}.items()}
D = {k: acc(T[i]['POSITION']) * F * M[names.index('head')] for k, i in KEEP.items()}
_i = np.unique(np.concatenate([tri(q) for q in face['primitives'] if 'EyeIris' in mname(q)])); _q = fd['P'][_i] - hp; _t = fd['P'][np.unique(np.concatenate([tri(q) for q in face['primitives'] if '_Face_00_SKIN' in mname(q)]))] - hp; TIP[0] = _t[_t[:, 2].argmax(), 1]; EYE[:] = [abs(_q[:, 0]).mean(), (_q[:, 1].min() + _q[:, 1].max()) / 2]
for key, m in {'mouth': 'FaceMouth', 'white': 'EyeWhite', 'iris': 'EyeIris', 'skin': '_Face_00_SKIN', 'line': 'FaceEyeline', 'lash': 'FaceEyelash', 'brow': 'FaceBrow', 'spark': 'EyeHighlight'}.items():
    t = np.concatenate([tri(q) for q in face['primitives'] if m in mname(q)]); v = np.unique(t); p = pick(fd, t); p['D'] = {k: x[v] for k, x in D.items()}
    if key == 'skin':  # 코 그림자 얼룩을 막기 위해 매끈한 법선과 섞음
        c = hp + np.array([0, .065, .0]); e = (p['P'] - c) * np.array([1.15, .5, 1.]); e /= np.linalg.norm(e, axis=1, keepdims=True); f = np.clip((p['P'][:, 2:3] - hp[2]) / .05, 0, 1) * .8; p['N'] = p['N'] * (1 - f) + e * f
    if who == 'mukran': q = mature(p['P']); p['D'] = {k: mature(p['P'] + x) - q for k, x in p['D'].items()}; p['P'] = q
    if AGE: q = mature(p['P'], **AGE); p['D'] = {k: mature(p['P'] + x, **AGE) - q for k, x in p['D'].items()}; p['P'] = q
    if who == 'mukran' and key == 'skin':  # 머리에 늘 덮이는 귀는 다발 사이로 비치지 않게 눕힌다
        q = p['P']; h_ = new[names.index('head')]; m = (q[:, 2] < h_[2] + .035) & (q[:, 1] > h_[1] - .02) & (abs(q[:, 0]) > .058); print('귀', m.sum(), round(float(abs(q[m, 0]).max()), 3)); q[m, 0] = np.sign(q[m, 0]) * (.058 + (abs(q[m, 0]) - .058) * .2)
    parts['f_' + key] = p

# ---- 머리카락 ----
SIDE = 1.03
def fringe(path, pick_ids):
    """같은 두상을 쓰는 다른 VRoid 모델에서 앞머리 다발만 가져와 머리뼈에 붙인다"""
    b2 = open(path, 'rb').read(); n2 = struct.unpack('<I', b2[12:16])[0]; g2 = json.loads(b2[20:20 + n2]); B2 = b2[28 + n2:]; N2 = g2['nodes']; pr = {c: i for i, x in enumerate(N2) for c in x.get('children', [])}
    def ac(i): a = g2['accessors'][i]; v = g2['bufferViews'][a['bufferView']]; c = NC[a['type']]; return np.frombuffer(B2, CT[a['componentType']], a['count'] * c, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, c)
    i = next(h['node'] for h in g2['extensions']['VRM']['humanoid']['humanBones'] if h['bone'] == 'head'); o = np.zeros(3)
    while i is not None: o = o + np.array(N2[i].get('translation', [0, 0, 0])); i = pr.get(i)
    m = next(m for m in g2['meshes'] if m['name'].startswith('Hair')); k = names.index('head'); R = []
    for e in pick_ids:
        q = m['primitives'][e]; a = q['attributes']; t = ac(q['indices']).astype(int).reshape(-1, 3); v, iv = np.unique(t, return_inverse=True)
        P = (ac(a['POSITION'])[v] - o) * F * M[k]; lo = np.clip((.18 - P[:, 1]) / .15, 0, 1); lo = lo * lo * (3 - 2 * lo); P[:, 0] *= 1 - .165 * lo  # 귀 옆이 버섯처럼 부풀지 않게 뺨 쪽으로 붙인다
        rear = cheek = None
        if abs(P[:, 0]).max() > .062:
            t = np.clip((P[:, 1].max() - .06 - P[:, 1]) / (np.ptp(P[:, 1]) - .06), 0, 1); P[:, 1] -= [.010, .052, .026, .070][e % 4] * t ** 2; P[:, 0] *= 1 - .05 * t ** 3; z = np.linspace(0, 1, 13); cb = np.array([P[abs(t - v0) < .09].mean(0) if (abs(t - v0) < .09).any() else [np.nan] * 3 for v0 in z]); ok = ~np.isnan(cb[:, 0]); ctr = lambda v0: np.stack([np.interp(v0, z[ok], cb[ok, c]) for c in (0, 2)], 1); kk = np.clip((t - .62) / .38, 0, 1)[:, None]; c0 = ctr(t); P[:, [0, 2]] = c0 + (P[:, [0, 2]] - c0) * (1 - .85 * kk ** 1.4) + (ctr(np.minimum(t, .62)) - c0) * .7 * kk; az = np.arctan2(abs(P[t > .4][:, 0]).mean(), P[t > .4][:, 2].mean() + .012); cv = t[:, None] ** 2.4 * [.5, 1, .75, 1.2][e % 4]
            if az > SIDE: q_ = np.arctan2(P[:, 0], P[:, 2] + .012) + np.sign(P[:, 0].mean()) * ([.16, .30, .23, .12][e % 4] * t ** 1.3 + (.09 * np.clip(t * 6, 0, 1) if e == 45 else 0)); r_ = np.hypot(P[:, 0], P[:, 2] + .012); P[:, 0], P[:, 2] = np.sin(q_) * r_, np.cos(q_) * r_ - .012; P[:, 1] -= [.05, .02, .085, .035][e % 4] * t ** 2; rear = t  # 맨 뒤 다발은 귀 뒤로 흘러 뒷머리와 섞인다
            else: P[:, 0:1] *= 1 - .05 * cv; P[:, 2:3] -= .013 * cv; P[:, 2] += .006 * np.clip((t - .62) / .38, 0, 1) ** 2; cheek = t  # 앞 다발 끝은 눈을 가리지 않게 볼을 따라 감긴다. 갈고리처럼 휜 끝을 아래로 펴고 볼 옆 끝을 톱니 대신 길이가 다른 가닥으로
        P += new[k]; J = np.zeros((len(v), 4), int); J[:, 0] = k; W = np.zeros((len(v), 4)); W[:, 0] = 1
        R.append(dict(P=P, N=ac(a['NORMAL'])[v] * F, U=ac(a['TEXCOORD_0'])[v].astype(float), J=J, W=W, I=iv.reshape(-1, 3), rear=rear, cheek=cheek))
    return R
def lay(R, back):
    """귀 뒤로 넘긴 다발이 뒷머리에 묻히거나 뜨지 않게 그 표면을 따라 얹는다"""
    skinP = parts['f_skin']['P']; B = np.concatenate([q['P'][q['I']] for q in back]); B = np.concatenate([B[:, 0], B[:, 1], B[:, 2], B.mean(1)]); c = new[names.index('head')]; ba = np.arctan2(B[:, 0], B[:, 2] - c[2] + .012); br = np.hypot(B[:, 0], B[:, 2] - c[2] + .012)
    F_ = skinP; fa = np.arctan2(F_[:, 0], F_[:, 2] - c[2] + .012); fr = np.hypot(F_[:, 0], F_[:, 2] - c[2] + .012)
    for q in R:  # 볼 옆 가닥은 볼 살 바깥에 머문다
        t = q.pop('cheek')
        if t is None: continue
        P = q['P']; x, z = P[:, 0], P[:, 2] - c[2] + .012; a = np.arctan2(x, z); h = np.hypot(x, z); zs = np.linspace(0, 1, 15); need = []
        for v in zs:
            d = [fr[n].max() + .0055 - h[i] for i in np.nonzero(abs(t - v) < .06)[0] for n in [(abs(fa - a[i]) < .10) & (abs(F_[:, 1] - P[i, 1]) < .010)] if n.any()]; need.append(max(0., max(d)) if d else 0.)
        need = np.array(need) * (zs > .15); need = np.maximum(need, np.maximum(np.roll(need, 1), np.roll(need, -1)))
        for _ in range(3): need = np.convolve(np.pad(need, 1, 'edge'), [.25, .5, .25], 'valid')
        P[:, 0] = x + np.sign(x) * (np.interp(t, zs, need) * 1.25 + .0018 * np.clip(t * 4, 0, 1))  # 앞으로는 밀지 않아 옆에서 눈이 보인다
    for q in R:
        t = q.pop('rear')
        if t is None: continue
        P = q['P']; x, z = P[:, 0], P[:, 2] - c[2] + .012; a = np.arctan2(x, z); h = np.hypot(x, z); zs = np.linspace(0, 1, 15); need = []
        for v in zs:
            m = abs(t - v) < .06
            if not m.any(): need.append(0.); continue
            n = (abs(ba - a[m].mean()) < .11) & (abs(B[:, 1] - P[m, 1].mean()) < .022); need.append(max(0., np.percentile(br[n], 70) + .0015 - h[m].mean()) if n.sum() > 3 else np.nan)
        need = np.array(need); ok = ~np.isnan(need); need = np.interp(zs, zs[ok], need[ok]); need = np.minimum(np.maximum.accumulate(need * (zs > .25)), .010)
        for _ in range(6): need = np.convolve(np.pad(need, 1, 'edge'), [.25, .5, .25], 'valid')
        k = 1 + np.interp(t, zs, need) / np.maximum(h, .02); P[:, 0] = x * k; P[:, 2] = z * k + c[2] - .012
if who == 'mukran': L0 = fringe(sys.argv[4], CFG['front'])
hd = skin(hair); L = []; wisp = 0; top = hd['P'][:, 1].max(); PART = .012
def shape(P, qi):
    """새 인물의 머리 다발: 앞머리 끝을 붓끝처럼 모으고, long에 든 다발은 등 아래까지 늘인다"""
    P = P.copy(); hi, lo = P[:, 1].max(), P[:, 1].min(); t = (hi - P[:, 1]) / (hi - lo); h_ = hp
    if qi in CFG['bang']:
        z = np.linspace(0, 1, 13); cb = np.array([P[abs(t - v) < .09].mean(0) if (abs(t - v) < .09).any() else [np.nan] * 3 for v in z]); ok = ~np.isnan(cb[:, 0]); ctr = np.stack([np.interp(t, z[ok], cb[ok, k]) for k in range(3)], 1); ctr[:, 1] = P[:, 1]
        k = np.clip((t - .55) / .45, 0, 1)[:, None]; P = ctr + (P - ctr) * (1 - .90 * k ** 1.7); s = np.sign(P[t > .8][:, 0].mean()); mul = CFG['bang'][qi] + [0, .07, -.05, .10, .02][qi % 5]; P[:, 1] = hi - (hi - P[:, 1]) * (1 + (mul - 1) * t); P[:, 0] += s * .006 * t ** 2.5; P[:, 2] -= .006 * (mul - 1) / .3 * t ** 3
    if qi in CFG.get('long', ()):
        y0 = h_[1] + .02; d = np.clip(y0 - P[:, 1], 0, None); m = d.max(); u = d / m; L = [.40, .46, .36, .43, .49][qi % 5] if P[t > .8][:, 2].mean() < h_[2] + .02 else .30; L *= CFG.get('longk', 1); P[:, 1] -= u ** 1.15 * L; c = P[:, 0].mean()
        back = np.clip((h_[2] + .01 - P[:, 2]) / .05, 0, 1); P[:, 2] -= back * (.030 * np.sin(np.clip(u * 1.1, 0, 1) * np.pi * .5)); P[:, 0] *= 1 + .16 * np.sin(u * np.pi * .8); k = np.clip((u - .7) / .3, 0, 1); P[:, 0] += (c * 1.05 - P[:, 0]) * .8 * k ** 1.5
    return P
def thin(p, cell=.0042):
    """가까운 점끼리 묶어 삼각형을 줄인다. 앞뒷면과 결(uv)이 다른 점은 합치지 않는다"""
    key = np.concatenate([np.round(p['P'] / [cell, cell * 1.7, cell]), np.sign(np.round(p['N'] * 1.2)), np.round(p['U'] * 9)], 1); _, inv = np.unique(key, axis=0, return_inverse=True); inv = inv.ravel(); n = inv.max() + 1; c = np.bincount(inv, minlength=n)[:, None]; first = np.zeros(n, int); first[inv[::-1]] = np.arange(len(inv))[::-1]
    av = lambda a: np.stack([np.bincount(inv, a[:, k], n) for k in range(a.shape[1])], 1) / c; I = inv[p['I']]; I = I[(I[:, 0] != I[:, 1]) & (I[:, 1] != I[:, 2]) & (I[:, 0] != I[:, 2])]; _, u = np.unique(np.sort(I, 1), axis=0, return_index=True); I = I[np.sort(u)]
    return dict(P=av(p['P']), N=av(p['N']), U=av(p['U']), J=p['J'][first], W=p['W'][first], I=I)
for qi, q in enumerate(hair['primitives']):
    if AGE:
        if qi not in CFG['drop']: p = pick(hd, tri(q)); p['P'] = shape(p['P'], qi); L.append(thin(p, CFG.get('thin', .0042)))
        continue
    if '_02' in mname(q) or 'back' in CFG and qi not in CFG['back']: continue  # 머리핀 제외
    p = pick(hd, tri(q)); P = p['P']; lo = P[:, 1].min()
    if not COMB:  # 짧은 머리는 모양을 그대로 쓰고 정수리에 솟은 가닥만 뺀다
        if P[:, 1].max() < top - 1e-6: L.append(p)
        continue
    if lo > hp[1] + .01 and P[:, 2].max() < hp[2] + .125 and P[:, 2].max() > hp[2] + .06 and P[:, 2].min() > hp[2] - .02:  # 앞머리
        c = np.array([0, 0, hp[2] - .02]); t = np.clip((top - P[:, 1]) / (top - lo), 0, 1); x = P[t > .8].mean(0)[0]; s = 1 if x > PART else -1; ax = abs(x - PART)
        ctr = np.zeros_like(P); bins = np.linspace(0, 1, 9)  # 끝으로 갈수록 가늘게
        cb = np.array([P[abs(t - z) < .12].mean(0) if (abs(t - z) < .12).any() else [np.nan] * 3 for z in bins])
        for k in range(3): ok = ~np.isnan(cb[:, k]); ctr[:, k] = np.interp(t, bins[ok], cb[ok, k])
        w = 1 - .86 * np.clip((t - .45) / .55, 0, 1)[:, None] ** 1.6; w = np.hstack([w, np.ones_like(w), w]); P0 = P
        def comb(sweep, thin, longer, lift):  # 가르마에서 옆으로 빗어 넘긴다
            q = ctr + (P0 - ctr) * w * np.array([thin, 1, thin]); r = q - c; a = np.arctan2(r[:, 0], r[:, 2]) + s * sweep; R = np.hypot(r[:, 0], r[:, 2]) * (1 + lift * np.sin(t * np.pi)); return np.stack([np.sin(a) * R, top - (top - q[:, 1]) * longer, np.cos(a) * R + c[2]], 1)
        if ax < .03 and wisp < 3: L.append({**p, 'P': comb(t ** 1.5 * (.1 + .07 * wisp), .42, 1 - t * (.04 + .05 * wisp), .06)}); wisp += 1  # 이마에 흘러내린 잔머리
        p['P'] = comb(t ** .95 * (.47 - ax * 1.5), 1, 1 + t * np.clip(.16 + ax * 7.5, 0, .75), .045)
    else:  # 옆·뒷머리: 뭉툭한 끝을 붓끝처럼 모으고 길이를 조금씩 다르게
        _, wl = np.unique(np.round(P, 4), axis=0, return_inverse=True); wl = wl.ravel(); lab = np.arange(wl.max() + 1); T3 = wl[p['I']]
        while True:  # 이어진 조각(가닥)마다 번호 매기기
            m = lab[T3].min(1); nl = lab.copy(); [np.minimum.at(nl, T3[:, k], m) for k in range(3)]
            if (nl == lab).all(): break
            lab = nl
        P = P.copy(); lb = lab[wl]
        for ci, cc in enumerate(np.unique(lb)):
            vi = np.nonzero(lb == cc)[0]; Q = P[vi]; hi, l0 = Q[:, 1].max(), Q[:, 1].min()
            if hi - l0 < .06: continue
            t = (hi - Q[:, 1]) / (hi - l0); z = np.linspace(0, 1, 15); cb = np.array([Q[abs(t - q0) < .07].mean(0) if (abs(t - q0) < .07).any() else [np.nan] * 3 for q0 in z]); ok = ~np.isnan(cb[:, 0]); ctr = np.stack([np.interp(t, z[ok], cb[ok, k]) for k in range(3)], 1); ctr[:, 1] = Q[:, 1]
            k = np.clip((t - .6) / .4, 0, 1)[:, None]; Q = ctr + (Q - ctr) * (1 - .94 * k ** 1.5); Q[:, 1] -= k[:, 0] ** 1.5 * (.01 + .04 * ((len(L) * 7 + ci * 3) % 5) / 4); P[vi] = Q
        if who == 'mukran' and qi >= 19:  # 뒷머리는 굵기와 길이가 다른 다섯 다발로 모은다
            low = P[P[:, 1] < P[:, 1].min() + .05].mean(0); C5 = np.array([-.125, -.062, .006, .058, .118]); ci = abs(C5 - low[0]).argmin(); t = np.clip((hp[1] - .02 - P[:, 1]) / (hp[1] - .02 - P[:, 1].min()), 0, 1); P[:, 0] += (C5[ci] - P[:, 0]) * .62 * t ** 1.5; P[:, 1] -= [.05, .015, .085, .03, .065][ci] * t ** 2 * (.7 + .3 * (qi % 3) / 2); P[:, 2] += [.004, -.012, .004, -.014, .002][ci] * np.sin(t * np.pi); yy = P[:, 1] - hp[1]; P[:, 2] += .020 * np.exp(-((yy + .035) / .075) ** 2) - .012 * np.exp(-((yy + .24) / .09) ** 2)  # 목에서 들어갔다 등에서 나오는 곡선
        p['P'] = P
    L.append(p)
if who == 'mukran':
    for q in L[:4]: h_ = new[names.index('head')]; k_ = 1 - .075 * np.clip((h_[1] + .17 - q['P'][:, 1]) / .08, 0, 1); q['P'][:, 0] *= k_; q['P'][:, 2] = (q['P'][:, 2] - h_[2] + .012) * k_ + h_[2] - .012  # 안쪽 옆머리가 겉 다발을 뚫고 나오지 않게 들인다
    for q, f_ in ((L[27], .17), (L[14], .08)): h_ = new[names.index('head')]; x, z = q['P'][:, 0], q['P'][:, 2] - h_[2] + .012; a_ = np.arctan2(x, z) + f_ * np.clip((h_[1] + .20 - q['P'][:, 1]) / .05, 0, 1) * np.clip((q['P'][:, 1] - h_[1] + .01) / .09, 0, 1); d_ = np.hypot(x, z); q['P'][:, 0] = np.sin(a_) * d_; q['P'][:, 2] = np.cos(a_) * d_ + h_[2] - .012  # 귀 위에서 뒷머리와 옆머리가 벌어지지 않게 당긴다
    lay(L0, L)
parts['hair'] = joinp(L + (L0 if who == 'mukran' else []))
bd = skin(body); cap = [q for q in body['primitives'] if 'HairBack' in mname(q)]
if cap: parts['cap'] = pick(bd, tri(cap[0]))

# ---- 손·목 피부 ----
bp = [tri(q) for q in body['primitives'] if 'Body_00_SKIN' in mname(q)]; main = bp[0]; y = bd['P'][:, 1]; ax = abs(bd['P'][:, 0]); neck = new[names.index('neck')]
cen = lambda t: bd['P'][t].mean(1); c = cen(main)
parts['skin'] = pick(bd, np.concatenate([main[(c[:, 1] > neck[1] - .06) & (abs(c[:, 0]) < .1)], bp[2], main[abs(c[:, 0]) > (.5 if COMB else new[names.index('elL')][0] - .05)]]))
parts['scalp'] = pick(bd, bp[3])

# ---- 몸판: 용접 → 세분 → 매끈하게 → 부풀리기 ----
_, inv = np.unique(np.round(bd['P'], 4), axis=0, return_inverse=True); inv = inv.ravel(); first = np.zeros(inv.max() + 1, int); first[inv] = np.arange(len(inv))
I = inv[np.concatenate([main, bp[1]])]; P = bd['P'][first]; W = np.zeros((len(P), len(names))); np.add.at(W, (np.arange(len(P))[:, None], bd['J'][first]), bd['W'][first])
I = I[(I[:, 0] != I[:, 1]) & (I[:, 1] != I[:, 2]) & (I[:, 0] != I[:, 2])]
def subdiv(P, W, I):
    E = np.sort(np.concatenate([I[:, [0, 1]], I[:, [1, 2]], I[:, [2, 0]]]), 1); u, iv = np.unique(E, axis=0, return_inverse=True); iv = iv.ravel() + len(P); k = len(I); a, b2, c2 = iv[:k], iv[k:2 * k], iv[2 * k:]
    return np.vstack([P, P[u].mean(1)]), np.vstack([W, W[u].mean(1)]), np.concatenate([np.stack(t, 1) for t in ((I[:, 0], a, c2), (a, I[:, 1], b2), (c2, b2, I[:, 2]), (a, b2, c2))])
def normals(P, I):
    f = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]); nn = np.zeros_like(P)
    for k in range(3): np.add.at(nn, I[:, k], f)
    return nn / (np.linalg.norm(nn, axis=1, keepdims=True) + 1e-12)
def relax(P, I, it, lam):
    E = np.unique(np.sort(np.concatenate([I[:, [0, 1]], I[:, [1, 2]], I[:, [2, 0]]]), 1), axis=0); lam = np.broadcast_to(lam, len(P))[:, None]
    for _ in range(it):
        s = np.zeros_like(P); d = np.zeros(len(P))
        for a, b2 in ((0, 1), (1, 0)): np.add.at(s, E[:, a], P[E[:, b2]]); np.add.at(d, E[:, a], 1)
        P = P + lam * (s / np.maximum(d, 1)[:, None] - P)
    return P
hip = new[names.index('hpL')]; knee = new[names.index('knL')]; ank = new[names.index('anL')]
P, W, I = subdiv(P, W, I); torso = (abs(P[:, 0]) < .13) & (P[:, 1] > hip[1]); P = relax(P, I, 14, np.where(torso, .5, .18)); W = relax(W, I, 4, .5)
if AGE and 'bust' in CFG:  # 옷 위로 드러나는 가슴선을 낮추고 옆구리로 이어지게 고른다
    c_ = new[names.index('chest')]; u_ = new[names.index('upper')]; w_ = np.exp(-((P[:, 1] - (c_[1] * .45 + u_[1] * .55)) / .085) ** 4) * (abs(P[:, 0]) < .16); z_ = np.maximum(P[:, 2] - (c_[2] + .070), 0); P[:, 2] -= z_ * w_ * CFG['bust']; P = relax(P, I, 6, w_ * .5)
nn = relax(normals(P, I), I, 3, .5); s = lambda a, b2, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b2 - a), 0, 1)); yy = P[:, 1]
off = np.full(len(P), .011); leg = yy < hip[1] - .02; k = s(knee[1] - .1, knee[1] - .02, yy)
off = np.where(leg, .006 + k * (.012 + .012 * s(knee[1] + .2, knee[1] + .02, yy)), off)  # 바지는 무릎께가 넉넉, 장화는 딱 붙게
P2 = P + nn * off[:, None]; n2 = normals(P2, I); c = P2[I].mean(1); arm = abs(c[:, 0]) > .24
def shell(sel, uv):
    t = I[sel]; v, iv = np.unique(t, return_inverse=True); J4 = np.argsort(-W[v], 1)[:, :4]; w4 = np.take_along_axis(W[v], J4, 1); w4 /= w4.sum(1, keepdims=True)
    return dict(P=P2[v], N=n2[v], U=uv(P2[v]), J=J4, W=w4, I=iv.reshape(-1, 3))
parts['robe'] = shell((c[:, 1] > hip[1] - .05) & (c[:, 1] < neck[1] + .012), lambda p: np.stack([p[:, 0] + p[:, 2] * .5, p[:, 1]], 1))
parts['legs'] = shell(c[:, 1] <= hip[1] + .06, lambda p: np.stack([(p[:, 0] - np.sign(p[:, 0]) * .07) * 4, np.where(p[:, 1] < knee[1], p[:, 1] / knee[1], 1 + (p[:, 1] - knee[1]) / (hip[1] - knee[1]))], 1))
sh = next(q for q in body['primitives'] if 'Shoes' in mname(q)); parts['shoes'] = pick(bd, tri(sh))
if AGE: del parts['shoes']  # 신은 게임에서 만든다

# ---- 저장 ----
buf = bytearray(); meta = {'bones': [[a, p, *np.round(q, 5).tolist()] for a, p, q in zip(names, parent, new)], 'morphs': list(KEEP), 'parts': {}}
def put(a):
    while len(buf) % 4: buf.append(0)
    o = len(buf); buf.extend(a.tobytes()); return o
for key, p in parts.items():
    m = {'v': len(p['P']), 'i': int(p['I'].size)}; w = np.round(p['W'] * 255).astype(int); w[np.arange(len(w)), w.argmax(1)] += 255 - w.sum(1)
    nn = p['N'] / (np.linalg.norm(p['N'], axis=1, keepdims=True) + 1e-9)
    m['o'] = [put(np.round(p['P'] * 16000).astype('<i2')), put(np.round(nn * 127).astype('i1')), put(np.round(p['U'] * 8000).clip(-32767, 32767).astype('<i2')), put(p['J'].astype('u1')), put(w.astype('u1')), put(p['I'].astype('<u2'))]
    if 'D' in p: m['d'] = {k: put(np.round(x * 160000).clip(-32767, 32767).astype('<i2')) for k, x in p['D'].items() if abs(x).max() > 1e-5}
    meta['parts'][key] = m
assert len(names) < 256
open(f'{out}/{who}.js', 'w').write('// tools/bake.py가 만든 파일입니다. 직접 고치지 마세요.\nexport const META = ' + json.dumps(meta, separators=(',', ':')) + ';\nexport const DATA = "' + base64.b64encode(bytes(buf)).decode() + '";\n')
def img(k): i = g['images'][k]; v = g['bufferViews'][i['bufferView']]; return Image.open(io.BytesIO(B[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']])).convert('RGBA')
mp = {t['name']: g['textures'][t['textureProperties']['_MainTex']]['source'] for t in g['extensions']['VRM']['materialProperties']}
def borrow(key):  # 살결.vrm에서 얼굴·몸 그림만 가져온다
    b2 = open(sys.argv[4], 'rb').read(); n2 = struct.unpack('<I', b2[12:16])[0]; g2 = json.loads(b2[20:20 + n2]); m2 = {t['name']: g2['textures'][t['textureProperties']['_MainTex']]['source'] for t in g2['extensions']['VRM']['materialProperties'] if '_MainTex' in t['textureProperties']}; v = g2['bufferViews'][g2['images'][next(v for k, v in m2.items() if key in k)]['bufferView']]; o = 28 + n2 + v.get('byteOffset', 0); return Image.open(io.BytesIO(b2[o:o + v['byteLength']])).convert('RGBA')
def tx(name, key, size, fn=None):
    a = (borrow(key) if AGE and len(sys.argv) > 4 and '_SKIN' in key else img(next(v for k, v in mp.items() if key in k))).resize(size, Image.LANCZOS); a = fn(a) if fn else a; a.save(f'{out}/{name}.webp', quality=90, method=6)
opaque = lambda a: Image.fromarray(np.dstack([np.asarray(a)[..., :3], np.full(a.size[::-1], 255, 'u1')]))
R = [np.array(c, float) for c in CFG['iris']]
def draw_iris(a):  # 눈동자를 새로 그린다: 짙은 테 → 남보라 → 하늘빛, 방사 무늬와 아래쪽 반사광
    q = np.asarray(a).astype(float); A = q[..., 3]; h, wd = A.shape; o = np.zeros((h, wd, 4)); o[..., 3] = A; rnd = np.random.default_rng(3); ray = np.convolve(np.tile(rnd.random(90), 3), [.25, .5, .25], 'same')[90:180]
    mix = lambda a0, b0, t: a0 + (b0 - a0) * t[..., None]; st = lambda a0, b0, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a0) / (b0 - a0), 0, 1))
    for x0, x1 in ((0, wd // 2), (wd // 2, wd)):
        ys, xs = np.nonzero(A[:, x0:x1] > 128); cx, cy, rx, ry = (xs.min() + xs.max()) / 2, (ys.min() + ys.max()) / 2, (xs.max() - xs.min()) / 2, (ys.max() - ys.min()) / 2; Y, X = np.mgrid[0:h, 0:x1 - x0]; u, v = (X - cx) / rx, (Y - cy) / ry; r = np.hypot(u, v); an = (np.arctan2(v, u) / (2 * np.pi) + 1) % 1
        c = mix(R[0], R[1], st(-.7, .15, v)); c = mix(c, R[2], st(.05, .85, v)); rr = ray[(an * 90).astype(int) % 90]
        c = mix(c, c * .62, st(.35, .75, rr) * st(.3, .5, r) * .55); c = mix(c, R[3], st(.6, .9, rr) * st(.38, .55, r) * st(-.1, .4, v) * .6)
        c = mix(c, R[4], st(.2, 0, np.hypot(u + .45, v - .25)) * .5); c = mix(c, np.array([232, 252, 255.]), st(.34, .1, np.hypot(u * .8, (v - .66) * 1.7)) * .8)
        c = mix(c, np.array([14, 14, 44.]), st(.47, .38, np.hypot(u, v * 1.02))); c = mix(c, R[5], st(.2, .05, np.hypot(u, (v - .12) * 1.3)) * .55); c = mix(c, np.array([18, 18, 52.]), st(.8, .93, r)); c = mix(c, c * .5, st(-.15, -.75, v)); o[:, x0:x1, :3] = c
    return Image.fromarray(o.clip(0, 255).astype('u1'))
def draw_spark(a):  # 큰 하이라이트 + 맞은편 작은 점
    q = np.asarray(a).copy(); h, wd = q.shape[:2]; Y, X = np.mgrid[0:h, 0:wd]; o = np.zeros((h, wd)); 
    for x0, x1 in ((0, wd // 2), (wd // 2, wd)):
        c0 = .25 * wd + x0; o += (np.hypot((X - (c0 - .052 * wd)) / (.026 * wd), (Y - .36 * h) / (.075 * h)) < 1) * 1. + (np.hypot((X - (c0 + .042 * wd)) / (.012 * wd), (Y - .64 * h) / (.034 * h)) < 1) * .85
    m = Image.fromarray((o.clip(0, 1) * 255).astype('u1')).filter(ImageFilter.GaussianBlur(1.2)); w = Image.new('RGBA', a.size, (255, 255, 255, 0)); w.putalpha(m); return w
def makeup(a):  # 눈꼬리 붉은 화장, 볼, 입술
    a = opaque(a).convert('RGB'); s = a.size[0]
    def dab(pts, col, al, blur):
        nonlocal a; m = Image.new('L', a.size); ImageDraw.Draw(m).polygon([(x * s, y * s) for x, y in pts], fill=int(255 * al)); a = Image.composite(Image.new('RGB', a.size, col), a, m.filter(ImageFilter.GaussianBlur(blur * s)))
    for f in (lambda x: x, lambda x: 1 - x):
        (c1, c2, c3) = ((92, 40, 74), (150, 92, 128), (244, 158, 150)) if who == 'mukran' else ((208, 40, 52), (214, 92, 88), (246, 132, 124)); el = lambda cx, cy, rx, ry: [(f(cx + rx * math.cos(k / 16 * 2 * math.pi)), cy + ry * math.sin(k / 16 * 2 * math.pi)) for k in range(16)]
        dab([(f(x), y) for x, y in ((.33, .508), (.26, .505), (.195, .472), (.222, .535), (.262, .575), (.30, .582))], c1, .42 if who == 'mukran' else .85, .008); dab(el(.335, .507, .06, .014), c2, .22 if who == 'mukran' else .34, .009); dab(el(.315, .672, .055, .026), c3, .26, .02)
    lip = ((214, 104, 108), .30) if who == 'mukran' else ((206, 66, 76), .6)
    dab([(.462, .757), (.485, .7475), (.5, .751), (.515, .7475), (.538, .757), (.52, .7685), (.5, .7725), (.48, .7685)], *lip, .0028)
    if who == 'mukran':  # 뭉개진 주황 입선을 지우고, 양끝이 가늘어지는 입선을 또렷하게 새로 긋는다
        px = lambda x, y: a.getpixel((int(x * s), int(y * s))); skin_ = tuple((p + q) // 2 for p, q in zip(px(.44, .757), px(.56, .757)))
        for x0 in (.447, .533): dab([(x0, .751), (x0 + .02, .751), (x0 + .02, .7655), (x0, .7655)], skin_, 1, .0016)
        dab([(.466, .7548), (.534, .7548), (.534, .7606), (.466, .7606)], (226, 158, 146), .9, .0014); n = 24; w = lambda k: .0011 * math.sin(math.pi * k / n) ** .5 + .0003; X = lambda k: .4545 + .091 * k / n
        dab([(X(k), .7576 - w(k)) for k in range(n + 1)] + [(X(k), .7576 + w(k)) for k in range(n, -1, -1)], (138, 58, 62), .95, .0006)
    return a
def adult(a):  # 새 인물의 화장: 볼의 붉은 기를 눌러 두고, 눈꼬리와 입술을 어른스럽게
    a = opaque(a).convert('RGB'); s = a.size[0]; q = np.asarray(a).astype(float); Y, X = np.mgrid[0:s, 0:s] / s; base = q[int(.62 * s), int(.5 * s)]
    if not CFG['mk']: return a
    ec, ea, ca, lc, la = CFG['mk']
    if who == 'seorin': w = sum(np.exp(-(((X - c) / .085) ** 2 + ((Y - .635) / .055) ** 2)) for c in (.30, .70)).clip(0, 1)[..., None] * .75; q = q + (np.clip(q[..., :1] * [1, .925, .87], 0, 255) - q) * w; a = Image.fromarray(q.clip(0, 255).astype('u1'))
    def dab(pts, col, al, blur):
        nonlocal a; m = Image.new('L', a.size); ImageDraw.Draw(m).polygon([(x * s, y * s) for x, y in pts], fill=int(255 * al)); a = Image.composite(Image.new('RGB', a.size, col), a, m.filter(ImageFilter.GaussianBlur(blur * s)))
    for f in (lambda x: x, lambda x: 1 - x):
        el = lambda cx, cy, rx, ry: [(f(cx + rx * math.cos(k / 16 * 2 * math.pi)), cy + ry * math.sin(k / 16 * 2 * math.pi)) for k in range(16)]
        dab([(f(x), y) for x, y in ((.33, .508), (.26, .505), (.200, .478), (.226, .533), (.262, .570), (.30, .578))], ec, ea, .008); dab(el(.335, .507, .06, .013), ec, ea * .4, .009); dab(el(.310, .665, .055, .024), (240, 140, 130), ca, .02)
    px = lambda x, y: a.getpixel((int(x * s), int(y * s))); sk = tuple((p + q) // 2 for p, q in zip(px(.43, .757), px(.57, .757)))  # 뭉개진 원래 입선을 지우고 입술과 입선을 새로 그린다
    dab([(.440, .748), (.560, .748), (.560, .768), (.440, .768)], sk, 1, .0022); dab([(.462, .757), (.485, .7475), (.5, .751), (.515, .7475), (.538, .757), (.52, .7685), (.5, .7725), (.48, .7685)], lc, la, .0026)
    n = 24; w = lambda k: .0011 * math.sin(math.pi * k / n) ** .5 + .0003; LX = lambda k: .4545 + .091 * k / n; dab([(LX(k), .7576 - w(k)) for k in range(n + 1)] + [(LX(k), .7576 + w(k)) for k in range(n, -1, -1)], tuple(int(c * .56) for c in lc), .95, .0006); return a
def gray(a):  # 머리색은 게임에서 입힌다: 결만 남긴 흑백으로 밝기를 고르게 맞춘다
    q = np.asarray(a).astype(float)[..., :3].mean(2); lo, hi = np.percentile(q, 1), np.percentile(q, 99); q = np.clip((q - lo) / max(hi - lo, 1), 0, 1); m = q.mean(); q = q ** (math.log(.62) / math.log(min(max(m, .05), .95))); return Image.fromarray((np.dstack([q, q, q]) * 255).astype('u1'))
def bare(a):  # 쓰는 부분(목·손)만 남기고 나머지는 단색
    q = np.asarray(a).copy(); mask = np.zeros(q.shape[:2], bool); u = parts['skin']['U'][parts['skin']['I']] * q.shape[0]
    for t in u: lo, hi = np.floor(t.min(0)).astype(int) - 3, np.ceil(t.max(0)).astype(int) + 4; mask[max(lo[1], 0):hi[1], max(lo[0], 0):hi[0]] = True
    q[~mask] = [240, 200, 178, 255]; q[..., 3] = 255; return Image.fromarray(q)
tx('face', '_Face_00_SKIN', (2048, 2048) if who == 'mukran' else (1024, 1024), adult if AGE else makeup if COMB else opaque); tx('mouth', 'FaceMouth', (256, 256), opaque); tx('white', 'EyeWhite', (256, 128), opaque); tx('iris', 'EyeIris', (1024, 512), draw_iris)
tx('line', 'FaceEyeline', (1024, 256)); tx('lash', 'FaceEyelash', (1024, 256)); tx('brow', 'FaceBrow', (512, 128)); tx('spark', 'EyeHighlight', (512, 256), draw_spark); tx('body', 'Body_00_SKIN', (1024, 1024), bare); tx('hair', 'HAIR_01' if COMB else 'Hair_00_HAIR', (512, 1024), gray if AGE else opaque)
if cap: tx('cap', 'HairBack', (512, 512))
print({k: (v['v'], v['i'] // 3) for k, v in meta['parts'].items()}, 'bones', len(names), 'bytes', len(buf))
