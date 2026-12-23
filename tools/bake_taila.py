#!/usr/bin/env python3
"""Taila.blend(Partaevil, CC BY 4.0)를 게임용 경량 데이터로 변환한다.
사용법: python3 tools/bake_taila.py Taila.blend model/taila
 - 모양과 자세(A자)는 그대로 두고, 뼈대만 게임 이름으로 묶어 '기준 자세 → T자' 회전을 함께 저장한다.
 - 파일 속 스크립트는 실행하지 않는다.
필요: bpy, numpy, pillow"""
import sys, os, json, base64
import numpy as np, bpy
from PIL import Image, ImageDraw
src, out = os.path.abspath(sys.argv[1]), sys.argv[2].rstrip('/')
bpy.ops.wm.open_mainfile(filepath=src, use_scripts=False, load_ui=False)
SCALE = 1.04; ax = lambda p: np.stack([p[..., 0], p[..., 2], -p[..., 1]], -1)  # Blender(-Y 정면) → 게임(+Z 정면)
rig = bpy.data.objects['rig'].data.bones; H = lambda n: ax(np.array(rig['DEF-' + n].head_local)); E = lambda n: ax(np.array(rig['DEF-' + n].tail_local))

# ---- 뼈대: [이름, 부모, 기준 자세 위치] ----
B = [('hips', None, np.array([0, .955, -.012])), ('spine', 'hips', H('spine.001')), ('chest', 'spine', H('spine.002')), ('upper', 'chest', H('spine.003')), ('neck', 'upper', H('spine.004')), ('head', 'neck', H('spine.006'))]
MAP = {'spine': 'hips', 'spine.001': 'spine', 'spine.002': 'chest', 'spine.003': 'upper', 'spine.004': 'neck', 'spine.005': 'neck', 'spine.006': 'head', 'pelvis.L': 'hips', 'pelvis.R': 'hips'}
DIR = {}  # T자로 펼 때의 방향
for s in 'LR':
    B += [('cl' + s, 'upper', H('shoulder.' + s)), ('sh' + s, 'cl' + s, H('upper_arm.' + s)), ('el' + s, 'sh' + s, H('forearm.' + s)), ('wr' + s, 'el' + s, H('hand.' + s)), ('hp' + s, 'hips', H('thigh.' + s)), ('kn' + s, 'hp' + s, H('shin.' + s)), ('an' + s, 'kn' + s, H('foot.' + s))]
    DIR.update({'sh' + s: (H('upper_arm.' + s), H('forearm.' + s)), 'el' + s: (H('forearm.' + s), H('hand.' + s)), 'wr' + s: (H('hand.' + s), H('f_middle.01.' + s))})
    for a, b in {'shoulder': 'cl', 'upper_arm': 'sh', 'forearm': 'el', 'thigh': 'hp', 'shin': 'kn'}.items(): MAP[f'{a}.{s}'] = MAP[f'{a}.{s}.001'] = b + s
    MAP.update({'hand.' + s: 'wr' + s, 'foot.' + s: 'an' + s, 'toe.' + s: 'an' + s}); MAP.update({f'palm.0{k}.{s}': 'wr' + s for k in range(1, 5)})
    for f, g in {'thumb': 'Thumb', 'f_index': 'Index', 'f_middle': 'Middle', 'f_ring': 'Ring', 'f_pinky': 'Little'}.items():
        for k in range(3): B.append((f'{g}{k}{s}', f'{g}{k - 1}{s}' if k else 'wr' + s, H(f'{f}.0{k + 1}.{s}'))); MAP[f'{f}.0{k + 1}.{s}'] = f'{g}{k}{s}'
SK = [['skirt', 'skirt.011', 'skirt.002'], ['skirt.003', 'skirt.005', 'skirt.006'], ['skirt.007', 'skirt.009', 'skirt.010']] + [[f'skirt.{s}' + x for x in t] for s in 'LR' for t in (('', '.001', '.002'), ('.003', '.004', '.005'))]
names = [b.name[4:] for b in rig if b.use_deform and b.name.startswith('DEF-hair')]; HR = []
for n in names:
    p = rig['DEF-' + n].parent
    while p and not p.use_deform: p = p.parent
    if p is None: HR.append([n])
    else: next(c for c in HR if c[-1] == p.name[4:]).append(n)
for pre, root, chains in (('hair', 'head', HR), ('skirt', 'hips', SK)):
    c = 0
    for ch in chains:
        prev = root
        for n in ch + [None]:  # 마지막은 끝점 표시용 뼈
            nm = f'{pre}{c}'; c += 1; B.append((nm, prev, H(n) if n else E(ch[-1]))); prev = nm
            if n: MAP[n] = nm
NM = [b[0] for b in B]; idx = {n: i for i, n in enumerate(NM)}; par = [idx[b[1]] if b[1] else -1 for b in B]; A = np.array([b[2] for b in B]) * SCALE
def quat(a, b):  # a → b 최소 회전 (x, y, z, w)
    a, b = a / np.linalg.norm(a), b / np.linalg.norm(b); q = np.append(np.cross(a, b), 1 + a @ b); return q / np.linalg.norm(q)
def rot(q, v): u = q[:3]; return v + 2 * np.cross(u, np.cross(u, v) + q[3] * v)
Q = np.tile([0, 0, 0, 1.], (len(B), 1)); T = A.copy()
for i, n in enumerate(NM):
    p = par[i]
    if n in DIR: a, b = DIR[n]; Q[i] = quat(b - a, np.array([1. if n[-1] == 'L' else -1., 0, 0]))
    elif p >= 0: Q[i] = Q[p]
    if p >= 0: T[i] = T[p] + rot(Q[p], A[i] - A[p])

# ---- 메시 ----
MORPH = {'browAngry': ['BPurpose.L', 'BPurpose.R'], 'browSad': ['BSad.L', 'BSad.R'], 'eyeAngry': ['EyeSerious.L', 'EyeSerious.R'], 'close': ['EyeCloseNeutral.L', 'EyeCloseNeutral.R'], 'smile': ['Mouth.L', 'Mouth.R'], 'frown': ['MouthSinCos'], 'mouthA': ['A'], 'mouthE': ['E']}
def grab(name, sub, mats=None, morph=False, layer='UVMap'):
    o = bpy.data.objects[name]
    for m in o.modifiers:
        if m.type == 'SUBSURF': m.levels = sub
        else: m.show_viewport = False
    for k in (o.data.shape_keys.key_blocks if o.data.shape_keys else []): k.driver_remove('value'); k.value = 0
    bpy.context.view_layer.update(); e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); me = e.to_mesh(); me.calc_loop_triangles(); mw = np.array(o.matrix_world); G = [g.name for g in o.vertex_groups]
    P = np.array([v.co for v in me.vertices]) @ mw[:3, :3].T + mw[:3, 3]; N = np.array([v.normal for v in me.vertices]) @ mw[:3, :3].T; uv = np.array([l.uv for l in me.uv_layers[layer].data]); W = np.zeros((len(P), len(B)))
    for i, v in enumerate(me.vertices):
        for g in v.groups:
            n = G[g.group]
            if n.startswith('DEF-') and g.weight > 0: W[i, idx[MAP.get(n[4:], 'head')]] += g.weight
        if not W[i].any(): W[i, idx['head' if name in ('Body', 'Hair') else 'hips']] = 1
    D = {}
    if morph:
        kb = o.data.shape_keys.key_blocks; co = lambda k: np.array([x.co for x in kb[k].data])
        for k, L in MORPH.items(): D[k] = ax(sum(co(n) - co(kb[n].relative_key.name) for n in L) @ mw[:3, :3].T) * SCALE
    tri = [t for t in me.loop_triangles if mats is None or t.material_index in mats]; key = {}; ix = []; pv = []; pu = []
    for t in tri:
        for v, l in zip(t.vertices, t.loops):
            k = (v, round(uv[l][0], 5), round(uv[l][1], 5))
            if k not in key: key[k] = len(pv); pv.append(v); pu.append(uv[l])
            ix.append(key[k])
    pv = np.array(pv); pu = np.array(pu); pu[:, 1] = 1 - pu[:, 1]; w = W[pv]; J = np.argsort(-w, 1)[:, :4]; w4 = np.take_along_axis(w, J, 1); w4 /= w4.sum(1, keepdims=True); e.to_mesh_clear()
    return dict(P=ax(P[pv]) * SCALE, N=ax(N[pv]), U=pu, J=J, W=w4, I=np.array(ix).reshape(-1, 3), D={k: d[pv] for k, d in D.items()})
def join(L):
    o = {k: np.concatenate([x[k] for x in L]) for k in 'PNUJW'}; c = 0; I = []
    for x in L: I.append(x['I'] + c); c += len(x['P'])
    return o | {'I': np.concatenate(I), 'D': {}}
parts = {'face': grab('Body', 0, [0], True), 'body': grab('Body', 0, [1]), 'iris': grab('Body', 0, [2], True), 'spark': grab('Body', 0, [4], True), 'lash': grab('Body', 0, [5], True),
         'hair': grab('Hair', 1, layer='UVMap.001'), 'clothA': join([grab('ClothA', 2), grab('ClothA.001', 0), grab('ClothA.002', 0)]), 'clothB': grab('ClothB', 1), 'clothC': join([grab('ClothC', 0), grab('ClothC.001', 1), grab('ClothC.002', 0)])}
# 얼굴 그림자가 얼룩지지 않게 매끈한 타원 법선과 섞는다
f = parts['face']; c = A[idx['head']] + np.array([0, .055, -.0]); e = (f['P'] - c) * np.array([1.1, .5, 1.]); e /= np.linalg.norm(e, axis=1, keepdims=True); f['N'] = f['N'] * .15 + e * .85

# ---- 저장 ----
buf = bytearray(); meta = {'bones': [[n, p, *np.round(t, 5).tolist()] for n, p, t in zip(NM, par, T)], 'bind': [[*np.round(a, 5).tolist(), *np.round(q, 6).tolist()] for a, q in zip(A, Q)], 'parts': {}}
def put(a):
    while len(buf) % 4: buf.append(0)
    o = len(buf); buf.extend(a.tobytes()); return o
for k, p in parts.items():
    w = np.round(p['W'] * 255).astype(int); w[np.arange(len(w)), w.argmax(1)] += 255 - w.sum(1); n = p['N'] / (np.linalg.norm(p['N'], axis=1, keepdims=True) + 1e-9); assert len(p['P']) < 65536
    m = {'v': len(p['P']), 'i': int(p['I'].size), 'o': [put(np.round(p['P'] * 16000).astype('<i2')), put(np.round(n * 127).astype('i1')), put(np.round(p['U'] * 8000).clip(-32767, 32767).astype('<i2')), put(p['J'].astype('u1')), put(w.astype('u1')), put(p['I'].astype('<u2'))]}
    if p['D']: m['d'] = {j: put(np.round(x * 160000).clip(-32767, 32767).astype('<i2')) for j, x in p['D'].items() if abs(x).max() > 1e-5}
    meta['parts'][k] = m
assert len(NM) < 256
open(f'{out}/taila.js', 'w').write('// tools/bake_taila.py가 만든 파일입니다. 직접 고치지 마세요. 원작: "Taila" by Partaevil (CC BY 4.0)\nexport const META = ' + json.dumps(meta, separators=(',', ':')) + ';\nexport const DATA = "' + base64.b64encode(bytes(buf)).decode() + '";\n')
def tex(name, file, size, used):  # 조각 바깥으로 색을 번지게 해 멀리서 검은 틈이 보이지 않게 한다
    a = Image.open(f'{os.path.dirname(src)}/textures/{file}.png').convert('RGB').resize((size, size), Image.LANCZOS); q = np.asarray(a).astype(float); m = Image.new('L', (size, size)); d = ImageDraw.Draw(m)
    for k in used:
        for t in parts[k]['U'][parts[k]['I']] * size: d.polygon([tuple(x) for x in t], fill=255)
    m = np.asarray(m) > 0; er = m.copy()
    for s, x in ((1, 0), (-1, 0), (1, 1), (-1, 1)): er &= np.roll(m, s, x)
    m = er; q = q * m[..., None]
    for _ in range(16):
        s = np.zeros_like(q); n = np.zeros(m.shape)
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1): s += np.roll(q, (dy, dx), (0, 1)); n += np.roll(m, (dy, dx), (0, 1))
        g = ~m & (n > 0); q[g] = s[g] / n[g][:, None]; m = m | g
    q[~m] = q[m].mean(0); Image.fromarray(q.clip(0, 255).astype('u1')).save(f'{out}/{name}.webp', quality=90, method=6)
tex('face', 'HeadLight', 1024, ['face']); tex('body', 'Body', 1024, ['body']); tex('iris', 'Eye', 512, ['iris']); tex('hair', 'Hair', 2048, ['hair']); tex('clothA', 'ClothA', 2048, ['clothA']); tex('clothB', 'ClothB', 2048, ['clothB']); tex('clothC', 'ClothC_W', 1024, ['clothC'])
print({k: (v['v'], v['i'] // 3) for k, v in meta['parts'].items()}, 'bones', len(NM), 'bytes', len(buf)); print({n: np.round(T[idx[n]], 3).tolist() for n in ('hips', 'neck', 'head', 'shL', 'elL', 'wrL', 'hpL', 'knL', 'anL')}, 'top', parts['hair']['P'][:, 1].max(), 'low', parts['clothC']['P'][:, 1].min())
