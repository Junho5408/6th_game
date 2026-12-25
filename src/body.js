// tools/bake.py가 만든 몸 데이터를 읽어 뼈대에 입힌다: 스킨 메시, 표정, 손 모양, 머리카락 스프링
import * as THREE from 'three';
import { V, PI, sin, cos, min, max, abs, clamp, smooth, damp, toon, mesh } from './util.js';

const loader = new THREE.TextureLoader();
const tex = (dir, n) => { const t = loader.load(new URL(`../model/${dir}${n}.webp`, import.meta.url).href); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const side = n => /^(sh|el|wr|sleeve|Thumb|Index|Middle|Ring|Little)/.test(n) ? (n.endsWith('L') ? 1 : -1) : 0;
const HANG = { 1: new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), -PI / 2), [-1]: new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), PI / 2), 0: new THREE.Quaternion() };

// 캐릭터 한 명의 데이터. REST = T자 기준 관절 위치, geometry(이름) = 파츠
export function loadModel({ META, DATA }, dir = '') {
  const raw = Uint8Array.from(atob(DATA), c => c.charCodeAt(0)).buffer;
  return { META, dir, REST: Object.fromEntries(META.bones.map(([n, , x, y, z]) => [n, V(x, y, z)])), geometry: n => geometry(META, raw, n) };
}
function geometry(META, raw, name) {
  const p = META.parts[name], g = new THREE.BufferGeometry(), [a, b, c, d, e, f] = p.o, fl = (o, n, s) => Float32Array.from(new Int16Array(raw, o, n), x => x / s);
  g.setAttribute('position', new THREE.BufferAttribute(fl(a, p.v * 3, 16000), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(raw.slice(b, b + p.v * 3)), 3, true)); g.setAttribute('uv', new THREE.BufferAttribute(fl(c, p.v * 2, 8000), 2));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(raw.slice(d, d + p.v * 4)), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(raw.slice(e, e + p.v * 4)), 4, true)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(raw.slice(f, f + p.i * 2)), 1));
  if (p.d && Object.keys(p.d).length) { const k = Object.keys(p.d); g.morphTargetsRelative = true; g.morphAttributes.position = k.map(n => Object.assign(new THREE.BufferAttribute(fl(p.d[n], p.v * 3, 160000), 3), { name: n })); }
  return g;
}

export class Body {
  constructor(scene, hips, mdl) { // hips를 담을 부모
    this.scene = scene; this.mdl = mdl; const { META } = mdl; this.J = {}; this.meshes = []; this.faces = [];
    const bones = [], inv = [], q = V();
    const TB = new THREE.Quaternion(); for (const [i, [n, p, x, y, z]] of META.bones.entries()) {
      const B = META.bind?.[i], // 기준 자세가 T자가 아닌 모델: [위치, T자로 펴는 회전]
         j = this.J[n] = new THREE.Bone(), P = META.bones[p]; if (P) { j.position.set(x - P[2], y - P[3], z - P[4]).applyQuaternion(HANG[side(P[0])]); this.J[P[0]].add(j); } else hips.add(j);
      if (!/^hair|^skirt|Thumb|Index|Middle|Ring|Little|upper|cl/.test(n)) j.rotation.order = 'YXZ'; j.userData.base = j.position.clone();
      inv.push(new THREE.Matrix4().makeRotationFromQuaternion(B ? TB.set(B[3], B[4], B[5], B[6]).premultiply(HANG[side(n)]) : HANG[side(n)]).multiply(new THREE.Matrix4().makeTranslation(...(B ? [-B[0], -B[1], -B[2]] : [-x, -y, -z])))); bones.push(j);
    }
    this.skeleton = new THREE.Skeleton(bones, inv); this.springs(); this.hand = { L: {}, R: {} };
  }
  add(geo, mat, outline = true, ghost = false) {
    const m = new THREE.SkinnedMesh(geo, mat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.bind(this.skeleton, new THREE.Matrix4()); this.scene.add(m);
    if (outline) { const t = mesh(geo, mat, null).children[0].material, o = new THREE.SkinnedMesh(geo, t); o.bind(this.skeleton, new THREE.Matrix4()); o.frustumCulled = false; o.userData.outline = true; m.add(o); if (geo.morphAttributes.position) o.morphTargetInfluences = m.morphTargetInfluences; }
    if (geo.morphAttributes.position) this.faces.push([m, geo.morphAttributes.position.map(a => a.name)]); if (ghost) this.meshes.push(m); return m;
  }
  face(c = {}) { // c: 머리·눈썹 색
    const { META, REST, geometry, dir } = this.mdl, { hair = 0x323b64, sheen = '.24,.34,.66', glow = '.1,.14,.28', scalp = 0x1b2140, brow = 0x303a6a, shine = '.05,.07,.25', lift = '' } = c;
    const T = Object.fromEntries(['face', 'mouth', 'white', 'iris', 'line', 'lash', 'brow', 'spark', 'body', 'hair', ...(META.parts.cap ? ['cap'] : [])].map(n => [n, tex(dir, n)])), shade = '.2,.03,.03';
    const M = this.M = {
      face: toon(0xfff3f3, { rim: .08, shade, map: T.face }), skin: toon(0xfff3f3, { rim: .15, shade, map: T.body }),
      hair: toon(hair, { rim: .14, shade: shine, map: T.hair, uniforms: this.hairU = { tip: { value: new THREE.Color() } }, vPars: 'varying vec3 vR;', vBegin: 'vR=position;', fPars: 'varying vec3 vR;uniform vec3 tip;', fColor: `{float k=dot(texture2D(map,vMapUv).rgb,vec3(.333));diffuseColor.rgb*=.62+.75*k*k;float g=smoothstep(${(REST.head.y - .02).toFixed(3)},${(REST.head.y - .46).toFixed(3)},vR.y+k*.05);diffuseColor.rgb=mix(diffuseColor.rgb,tip*(.35+.75*k),g*.8);}`, fOut: `{float n=normalize(normal).y,b=abs(vR.y-${(REST.head.y + .155).toFixed(3)}-(vn(vec2(atan(vR.x,vR.z)*26.,1.))-.5)*.022);outgoingLight+=vec3(${sheen})*(1.-smoothstep(.002,.017,b))*smoothstep(-.1,.5,n)*.55;float b2=abs(vR.y-${(REST.head.y - .13).toFixed(3)}-(vn(vec2(atan(vR.x,vR.z)*34.,4.))-.5)*.05);outgoingLight+=(vec3(${glow})+tip*.12)*(1.-smoothstep(.0,.03,b2))*.6;}${lift ? `{float s=vn(vec2(atan(vR.x,vR.z-.01)*30.,vR.y*7.))*.7+vn(vec2(atan(vR.x,vR.z-.01)*75.,vR.y*5.))*.3;outgoingLight+=vec3(${lift})*(.35+1.1*smoothstep(.35,.75,s));}` : ''}` }),
      cap: toon(hair, { rim: 0, map: T.cap || null }),
    };
    M.cap.alphaTest = .4; M.cap.side = THREE.DoubleSide; M.scalp = toon(scalp, { rim: 0 }); M.face.emissive.set(0x1c1210); M.skin.emissive.set(0x1c1210);
    const flat = (map, color, order) => { const m = new THREE.MeshBasicMaterial({ map, color }); if (order) { m.transparent = true; m.depthWrite = false; m.userData.order = order; } return m; };
    this.add(geometry('f_skin'), M.face, true, true); this.add(geometry('skin'), M.skin, true, true); this.add(geometry('hair'), M.hair, true, true); if (META.parts.cap) this.add(geometry('cap'), M.cap, false); this.add(geometry('scalp'), M.scalp, false);
    for (const [k, m] of [['mouth', flat(T.mouth, 0xd8c0c0)], ['white', flat(T.white, 0xd9d6e2)], ['iris', flat(T.iris, 0xffffff, 1)], ['spark', flat(T.spark, 0xffffff, 2)], ['line', flat(T.line, c.line ?? 0x57303a, 3)], ['lash', flat(T.lash, c.lash ?? 0x3a2030, 4)], ['brow', flat(T.brow, brow, 5)]]) { const o = this.add(geometry('f_' + k), m, false); o.castShadow = false; o.renderOrder = m.userData.order || 0; }
  }
  express(w, dt) { for (const [m, names] of this.faces) names.forEach((n, i) => m.morphTargetInfluences[i] = damp(m.morphTargetInfluences[i], w[n] || 0, n === 'close' ? 38 : 14, dt)); }
  // 치마는 앞으로 든 허벅지(뒤쪽 가닥은 뒤로 뻗은 허벅지)를 따라 들린다
  followLeg(s, d) {
    const J = this.J, p = s.j.position, f = p.z > .05 ? 1 : p.z < -.05 ? -1 : 0; let q = null, m = 0;
    for (const [k, x] of [['hpL', 1], ['hpR', -1]]) { if (p.x * x < -.03) continue; const z = T.set(0, -1, 0).applyQuaternion(J[k].quaternion).z, w = f ? z * f : abs(z) * .6; if (w > m) { m = w; q = J[k].quaternion; } }
    if (q) d.applyQuaternion(QL.identity().slerp(q, min(1, m * 4) * (abs(p.x) < .03 ? .7 : 1)));
  }
  // 손가락 굽힘: [검지, 중지, 약지, 소지], 엄지
  pose(s, curl, thumb) {
    const x = s === 'L' ? -1 : 1, J = this.J; ['Index', 'Middle', 'Ring', 'Little'].forEach((f, i) => { const c = curl[i]; for (let k = 0; k < 3; k++) J[f + k + s].rotation.set(k ? 0 : (1.5 - i) * (c < .5 ? .05 : 0), 0, x * c * [1.35, 1.5, 1.0][k]); });
    for (let k = 0; k < 3; k++) J['Thumb' + k + s].rotation.set(thumb * [.35, .3, .2][k], x * thumb * [-.5, -.2, -.1][k], x * thumb * [.55, .5, .7][k]);
  }
  springs() {
    const { META, REST } = this.mdl;
    this.sp = []; for (const [n, p] of META.bones) { const j = this.J[n]; if (!/^(hair|skirt|sleeve)/.test(n)) continue; const c = j.children[0]; if (!c) continue; const len = c.position.length(), skirt = n.startsWith('skirt'), depth = !/^(hair|skirt|sleeve)/.test(META.bones[p][0]) ? 0 : this.sp.find(s => s.j === this.J[META.bones[p][0]]).depth + 1; this.sp.push({ j, name: n, len, depth, skirt, sleeve: n.startsWith('sleeve'), dir: c.position.clone().normalize(), a: V(), b: V(), root: depth ? this.sp.find(s => s.j === this.J[META.bones[p][0]]).root : n, tip: REST[c.name || META.bones.find(b => this.J[b[0]] === c)[0]].y }); }
    const low = {}; for (const s of this.sp) low[s.root] = min(low[s.root] ?? 9, s.tip); for (const s of this.sp) s.front = !s.skirt && !s.sleeve && low[s.root] > REST.head.y - .1; // 앞머리·짧은 가닥은 단단하게
  }
  resetHair() { for (const s of this.sp) { s.j.quaternion.identity(); s.j.updateMatrixWorld(true); s.j.children[0].getWorldPosition(s.a); s.b.copy(s.a); } }
  stepHair(h, t, caps, push, legs = []) {
    if (this.hairBack) IU.copy(this.J.upper.matrixWorld).invert();
    for (const s of this.sp) {
      const { j, len } = s, P = j.parent; j.updateWorldMatrix(false, false); P.matrixWorld.decompose(X, QP, S); X.setFromMatrixPosition(j.matrixWorld); if (X.distanceToSquared(s.a) > 4) return this.resetHair();
      D.copy(s.dir); if (s.skirt && !s.depth) this.followLeg(s, D); D.applyQuaternion(QP); const fall = s.sleeve ? .8 : s.skirt && s.depth ? this.drape || 0 : !s.front && s.depth ? (this.drape || 0) * .8 : 0; if (fall) { D.lerp(DOWN, fall).normalize(); } // 넓은 소매와 긴 치마는 땅 쪽으로 늘어진다
      const st = (s.sleeve ? .09 : s.skirt ? (s.depth ? .06 : .16) : s.front ? .5 : s.depth ? .035 : .12) * (s.front || s.sleeve ? 1 : this.weight || 1); T.subVectors(s.a, s.b).multiplyScalar(s.front ? .8 : s.skirt ? .87 : .93); s.b.copy(s.a); s.a.add(T); s.a.y -= 6 * h * h;
      const g = sin(t * 2.1 + s.depth * .8 + X.x * 6) * .5 + .5; if (!s.front) { s.a.x += 2.4 * g * h * h; s.a.z += 1.3 * g * h * h; }
      s.a.lerp(T.copy(D).multiplyScalar(len).add(X), st); for (const c of s.skirt ? legs : s.sleeve ? this.sleeveCaps || caps : this.hairCaps || caps) push(s.a, c, s.skirt ? .05 : .012);
      if (this.hairBack && !s.front && !s.skirt && !s.sleeve) { T.copy(s.a).applyMatrix4(IU); const z = this.hairBack - .016 * s.depth; if (T.z > z) { T.z = z; s.a.copy(T.applyMatrix4(this.J.upper.matrixWorld)); s.b.lerp(s.a, .3); } } // 뒷머리는 등 뒤에 머문다
      T.subVectors(s.a, X).normalize(); const lim = s.sleeve ? .6 : s.skirt ? (s.depth ? .9 : .7) : s.front ? .93 : this.hairBack ? (s.depth > 1 ? .972 : .93) : s.depth ? .72 : .8, d = T.dot(D); if (d < lim) { T.addScaledVector(D, -d).normalize().multiplyScalar(Math.sqrt(1 - lim * lim)).addScaledVector(D, lim); s.b.lerp(s.a, .5); } // 꺾임 한계: 머리가 얼굴을 덮지 않게
      if (s.sleeve && this.armAxis) { const ax = this.armAxis[s.j.name.endsWith('L') ? 'L' : 'R'], f = T.dot(ax), m = .05 + .95 * smooth(.35, .8, -ax.y); if (f > m) { T.addScaledVector(ax, m - f).normalize(); s.b.lerp(s.a, .5); } } // 뻗은 팔에서 소매가 손을 덮지 않게
      s.a.copy(X).addScaledVector(T, len); T.applyQuaternion(QP.invert()); j.quaternion.setFromUnitVectors(s.dir, T); j.updateMatrixWorld(true);
    }
    if (this.hairBack) { // 뒷머리는 이웃 가닥과 함께 휘어 종이처럼 접히지 않게 한다
      const R = this.locks ||= (() => { const o = []; for (const s of this.sp) { const m = s.name.match(/^hair(\d+)_/); if (m && !s.front) (o[s.depth] ||= [])[+m[1]] = s; } return o.map(r => r.filter(Boolean)); })();
      for (const r of R) for (let k = 0; k < 2; k++) { const q = r.map(s => s.j.quaternion.clone()); r.forEach((s, i) => { const o = s.j.quaternion, a = q[max(i - 1, 0)], b = q[min(i + 1, r.length - 1)]; o.slerp(HQ.copy(a).slerp(b, .5), .5); }); }
      for (const s of R[0]) s.j.updateMatrixWorld(true); for (const r of R) for (const s of r) { T.setFromMatrixPosition(s.j.children[0].matrixWorld); s.b.add(T).sub(s.a); s.a.copy(T); }
    }
    if (this.ring) { // 이웃한 치마 가닥끼리 당겨 천이 한 장처럼 움직이게 한다
      const R = this.rings ||= (() => { const o = []; for (const s of this.sp) if (s.skirt) { const [, c] = s.name.match(/skirt(\d+)_/); (o[s.depth] ||= [])[+c] = s; } return o; })(), n = this.ring;
      for (const r of R) { for (let k = 0; k < 2; k++) { const q = r.map(s => s.j.quaternion.clone()); r.forEach((s, i) => { const a = q[(i + n - 1) % n], b = q[(i + 1) % n], c = q[i], o = s.j.quaternion, w = x => x.dot(c) < 0 ? -.25 : .25, u = w(a), v = w(b); o.set(c.x * .5 + a.x * u + b.x * v, c.y * .5 + a.y * u + b.y * v, c.z * .5 + a.z * u + b.z * v, c.w * .5 + a.w * u + b.w * v).normalize(); }); } }
      for (const s of R[0]) s.j.updateMatrixWorld(true); for (const r of R) for (const s of r) { T.setFromMatrixPosition(s.j.children[0].matrixWorld); s.b.add(T).sub(s.a); s.a.copy(T); }
    }
  }
  // 장신구를 가장 가까운 옷감에 붙여 몸을 따라 휘게 한다
  attach(geo, ref) {
    const p = geo.attributes.position, r = ref.attributes.position, n = p.count, si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4), a = r.array;
    for (let i = 0; i < n; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); let b = 0, m = 9; for (let k = 0, o = 0; k < r.count; k++, o += 3) { const d = (a[o] - x) ** 2 + (a[o + 1] - y) ** 2 + (a[o + 2] - z) ** 2; if (d < m) { m = d; b = k; } } for (let k = 0; k < 4; k++) { si[i * 4 + k] = ref.attributes.skinIndex.array[b * 4 + k]; sw[i * 4 + k] = ref.attributes.skinWeight.array[b * 4 + k]; } }
    geo.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4, true)); return geo;
  }
}
const IU = new THREE.Matrix4(), DOWN = V(0, -1, 0), X = V(), D = V(), T = V(), S = V(), QP = new THREE.Quaternion(), QL = new THREE.Quaternion(), HQ = new THREE.Quaternion();
// 몸판 표면 위의 점: 높이 y, 각도 a (0 = 정면, + = 왼쪽)
export function surfaceOf(geo, REST) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', geo.attributes.position); g.setIndex(geo.index); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), ray = new THREE.Raycaster(), spine = ['hips', 'spine', 'chest', 'upper', 'neck'].map(n => REST[n]);
  return (y, a, off = 0) => { let i = 0; while (i < 3 && y > spine[i + 1].y) i++; const A = spine[i], B = spine[i + 1], z = A.z + (B.z - A.z) * clamp((y - A.y) / (B.y - A.y)); const d = V(sin(a), 0, cos(a)), o = V(0, y, z); ray.set(o, d); const h = ray.intersectObject(m)[0]; return o.addScaledVector(d, min(h ? h.distance : .05, .19) + off); };
}
