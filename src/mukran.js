// 묵란: 먹빛과 청록 비단을 두른 정보상. 쇠부채와 은실을 쓴다. 얼굴·몸은 model/mukran, 옷은 inkrobe.js, 동작은 fan.js, 기술은 thread.js
import * as THREE from 'three';
import * as DATA from '../model/mukran/mukran.js';
import { V, sin, cos, PI, max, min, abs, pow, lerp, clamp, smooth, damp, toon, mesh, lathe, sweepGeo, merge } from './util.js';
import { loadModel } from './body.js';
import { Hero, Chain } from './hero.js';

import { PipeIK } from './kiseru.js';
import { makeFan, fanTip, fanOpen, FAN_CLIPS, FAN_IK } from './fan.js';
import { gait } from './gait.js';
import { LIGHT, DS } from './cloth.js';
import { wearInk, swing } from './inkrobe.js';

/* ---------- 머리: 조각된 다발(model/mukran)에 붓으로 칠한 듯한 색을 입힌다. 정수리는 짙은 먹, 끝으로 갈수록 물에 풀린 청회색 ---------- */
const KNOT = V(.040, .196, -.070);
const hairMat = (map, y0, z0 = 0) => toon(0x5b6b7e, { side: DS, map, rim: 0, shade: '.76,.73,.71', vPars: 'varying vec3 vR;', vBegin: 'vR=position;', fPars: 'varying vec3 vR;', // y0: 머리뼈 높이 (없으면 틀어 올린 매듭)
  fColor: `{float k=dot(texture2D(map,vMapUv).rgb,vec3(.333)),y=${y0 ? `vR.y-${y0.toFixed(4)}` : '.12'};vec3 c=mix(vec3(.046,.084,.146),vec3(.026,.044,.080),smoothstep(.04,.22,y));c=mix(c,vec3(.055,.215,.270),smoothstep(-.20,-.52,y+k*.06));${y0 ? '{float a=atan(vR.x,vR.z+.01);c*=(.74+.46*smoothstep(.25,.75,vn(vec2(a*7.,vR.y*1.5))))*(.78+.34*smoothstep(.3,.62,vn(vec2(a*17.+vR.y*2.,vR.y*2.+9.))));}' : ''}diffuseColor.rgb=c*mix(.74,1.12,smoothstep(.25,.95,k));}`,
  fOut: `{${LIGHT}vec3 hue=diffuseColor.rgb/(dot(diffuseColor.rgb,vec3(.33))+.002);outgoingLight=mix(outgoingLight,hue*dot(outgoingLight,vec3(.33))*.74,.72);vec3 up=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);float n=vn(vec2(vMapUv.x*34.,1.)),e=dot(Nn,up)+(n-.5)*.10,ring=smoothstep(.40,.50,e)*(1.-smoothstep(.56,.70,e));outgoingLight+=vec3(.060,.085,.110)*ring*(.35+.65*shd)*smoothstep(.15,.6,vn(vec2(vMapUv.x*9.,3.)));${y0 ? `{vec3 q=vR-vec3(0.,${y0.toFixed(4)},${z0.toFixed(4)});float a=atan(q.x,-q.z),b=smoothstep(.0,-.06,q.z),y=q.y-.085+.030*a*a+(vn(vec2(a*15.,2.))-.5)*.016+(vn(vec2(a*48.,5.))-.5)*.006;b*=smoothstep(1.75,.9,abs(a));outgoingLight*=1.-.38*b*smoothstep(.10,.19,q.y);outgoingLight+=vec3(.050,.085,.125)*b*smoothstep(-.026,-.012,y)*(1.-smoothstep(.006,.022,y))*(.45+.55*vn(vec2(a*9.,7.)));}` : ''}}` });

// 관자놀이에서 매듭까지 쓸어 넘긴 머리: 좌우 한 장씩, 두상 위 머리 표면을 매끈하게 따라가는 면
function gather(hair, O, face) {
  { const p = hair.attributes.position, I = hair.index.array, k = []; for (let i = 0; i < I.length; i += 3) if (max(p.getY(I[i]), p.getY(I[i + 1]), p.getY(I[i + 2])) > O.y + .02) k.push(I[i], I[i + 1], I[i + 2]); hair.setIndex(k); } // 두상 부근 면만 검사한다
  const near = f => { const p = f.attributes.position, I = f.index.array, k = [], g = new THREE.BufferGeometry(); for (let i = 0; i < I.length; i += 3) if (abs(p.getX(I[i]) - O.x) > .03 && p.getZ(I[i]) < O.z + .07) k.push(I[i], I[i + 1], I[i + 2]); g.setAttribute('position', p); g.setIndex(k); return g; }; // 귀 둘레 면만
  const C = V(0, .10, -.01), m = new THREE.Mesh(hair, new THREE.MeshBasicMaterial({ side: DS })), ray = new THREE.Raycaster(), L = [], I = [], fm = new THREE.Mesh(near(face), m.material), skin = (a, y) => { const p = V(O.x, O.y + y, O.z - .01), d = V(sin(a), 0, cos(a)); ray.set(d.clone().multiplyScalar(.4).add(p), d.negate()); const h = ray.intersectObject(fm)[0]; return h && h.distance < .36 ? .4 - h.distance : 0; }, o = C.clone().add(O), far = d => { ray.set(d.clone().multiplyScalar(.4).add(o), d.clone().negate()); const h = ray.intersectObject(m)[0]; return h ? .4 - h.distance : .11; };
  const K = KNOT.clone().add(V(0, -.012, -.004)).sub(C).normalize(), N = 22, R = 14, W = N + 1, X = 5; // N: 결 방향, R: 폭 방향, X: 폭 방향을 다시 나누는 수
  for (const g of [1, -1]) {
    const D = [], at = (q, i) => D[q * W + i]; let H = [];
    for (let q = 0; q <= R; q++) for (let i = 0; i <= N; i++) { const s = q / R, u = i / N * .97, e = lerp(.24, .92, s), a = g * lerp(1.24, .98, s), d = V(sin(a) * cos(e), sin(e), cos(a) * cos(e)).multiplyScalar(1 - u).addScaledVector(K, u); d.y -= sin(u * PI) * .16 * pow(1 - s, 2); D.push(d.normalize()); H.push(far(d)); }
    const nb = (A, q, i) => A[clamp(q, 0, R) * W + clamp(i, 0, N)]; H = H.map((_, k) => { const q = (k / W) | 0, i = k % W; return max(nb(H, q, i), nb(H, q - 1, i), nb(H, q + 1, i), nb(H, q, i - 1), nb(H, q, i + 1)); });
    for (let t = 0; t < 14; t++) H = H.map((h, k) => { const q = (k / W) | 0, i = k % W; return h * .4 + .15 * (nb(H, q - 1, i) + nb(H, q + 1, i) + nb(H, q, i - 1) + nb(H, q, i + 1)); });
    const pos = [], uv = [], rad = [], idx = [], M = R * X, d = V();
    for (let q = 0; q <= M; q++) for (let i = 0; i <= N; i++) {
      const f = min(q / X, R - 1e-4), k = f | 0, w = f - k, s = q / M, u = i / N; d.copy(at(k, i)).lerp(at(k + 1, i), w).normalize(); const h = lerp(H[k * W + i], H[(k + 1) * W + i], w), ed = min(s, 1 - s);
      const y = h + .0012 + .0015 * pow(abs(sin((s + .03 * sin(u * 4)) * PI * 4)), .5) * smooth(.02, .4, u) - .016 * (1 - smooth(.02, .22, u)) - .0065 * pow(1 - smooth(0, .06, ed), 2); pos.push(d.x * y + C.x, d.y * y + C.y, d.z * y + C.z); rad.push(d.x, d.y, d.z); uv.push(s * .9 + (g > 0 ? 0 : .37), lerp(.15, .85, u));
      if (q < M && i < N) { const a = q * W + i, b = a + W; g > 0 ? idx.push(a, a + 1, b, b, a + 1, b + 1) : idx.push(a, b, a + 1, b, b + 1, a + 1); }
    }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); G.setIndex(idx); G.computeVertexNormals(); const n = G.attributes.normal, z = 3 * ((M >> 1) * W + (N >> 1));
    if (n.array[z] * rad[z] + n.array[z + 1] * rad[z + 1] + n.array[z + 2] * rad[z + 2] < 0) { for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]]; G.setIndex(idx); G.computeVertexNormals(); }
    for (let i = 0; i < n.count; i++) { d.fromBufferAttribute(n, i).multiplyScalar(.45).add(V(rad[i * 3], rad[i * 3 + 1], rad[i * 3 + 2]).multiplyScalar(.55)).normalize(); n.setXYZ(i, d.x, d.y, d.z); } L.push(G);
  }
  for (const g of [1, -1]) { // 귀 둘레 안감: 옆머리 다발 사이로 살이나 속이 비치지 않게 바로 밑에 까는 면
    const A = 28, B = 16, low = k => -.012 - .075 * pow(abs(sin(k * PI / 4 + .6)), 2) * (.6 + .4 * sin(k * 2.3)), pos = [], uv = [], idx = [], c = V(), d = V(), R = []; let last = Array(A + 1).fill(.085);
    for (let i = 0; i <= B; i++) { const y = lerp(.155, -.012, i / B); for (let k = 0; k <= A; k++) { const a = g * lerp(1.08, 2.05, k / A); d.set(sin(a), 0, cos(a)); c.set(O.x, O.y + y, O.z - .01); ray.set(d.clone().multiplyScalar(.4).add(c), d.clone().negate()); const h = y > .022 && ray.intersectObject(m)[0], v = h ? .4 - h.distance : 0; R.push(v > .06 && v < .14 ? last[k] = v : last[k]); } }
    const SK = R.map((_, n) => { const i = (n / (A + 1)) | 0, k = n % (A + 1); return skin(g * lerp(1.08, 2.05, k / A), lerp(.155, low(k), i / B)); }); // 살 표면은 지점마다 한 번만 잰다
    const nb = (i, k) => R[clamp(i, 0, B) * (A + 1) + clamp(k, 0, A)];
    for (let i = 0; i <= B; i++) for (let k = 0; k <= A; k++) { let v = 9; for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) v = min(v, nb(i + x, k + y)); const a = g * lerp(1.08, 2.05, k / A), sk = max(...[-3, -2, -1, 0, 1, 2, 3].flatMap(x => [-1, 0, 1].map(q => SK[clamp(i + q, 0, B) * (A + 1) + clamp(k + x, 0, A)]))), w = max(v - .0035 - .006 * smooth(.65, 1, i / B) - .003 * (1 - smooth(0, .2, k / A)), sk + .002); pos.push(sin(a) * w, lerp(.155, low(k), i / B), cos(a) * w - .01); uv.push(a * 1.2, lerp(.2, .8, i / B)); if (i < B && k < A) { const z = i * (A + 1) + k, y = z + A + 1; g > 0 ? idx.push(z, y, z + 1, z + 1, y, y + 1) : idx.push(z, z + 1, y, z + 1, y + 1, y); } }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); G.setIndex(idx); G.computeVertexNormals(); I.push(G);
  }
  { // 가르마 끝에서 가닥 사이로 배경이 비치지 않게 바로 밑에 까는 정수리 면
    const A = 24, B = 7, pos = [], uv = [], idx = [], H = [], d = V(), dir = (i, k) => { const t = i / B * .75, a = k / A * PI * 2; return d.set(sin(a) * sin(t), cos(t), cos(a) * sin(t)); };
    for (let i = 0; i <= B; i++) for (let k = 0; k <= A; k++) H.push(far(dir(i, k))); const q = [...H].sort((a, b) => a - b)[H.length >> 1];
    for (let i = 0; i <= B; i++) for (let k = 0; k <= A; k++) { let h = 0, w = 0; for (const [x, y] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const v = H[clamp(i + x, 0, B) * (A + 1) + (k + y + A) % A]; h += abs(v - q) > .02 ? q : v; w++; } dir(i, k).multiplyScalar(h / w - lerp(-.0050, .0045, smooth(.15, .65, i / B)) - .008 * smooth(.7, 1, i / B)); pos.push(d.x + C.x, d.y + C.y, d.z + C.z); uv.push(k / A * 3, .3 + .3 * i / B); if (i < B && k < A) { const z = i * (A + 1) + k, y = z + A + 1; idx.push(z, y, z + 1, z + 1, y, y + 1); } }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); G.setIndex(idx); G.computeVertexNormals(); L.push(G);
  }
  return [merge(L), merge(I)];
}

const THUMB = [[-.19, .65, -.05], [.66, .74, .36], [.35, -.63, -.33]]; // 엄지 세 마디: 자루를 감아 검지와 맞잡는다
export class Mukran extends Hero {
  constructor(parent) { super(parent, loadModel(DATA, 'mukran/')); this.mood = .8; this.clips = FAN_CLIPS; this.ik = new PipeIK(this.J, this.AT.hips.y, this.hipZ, { ...FAN_IK, sole: this.AT.anL.y + .008 }); }
  build(scene, AT, J) {
    const C = c => ({ value: new THREE.Color(c) }), U = this.hemU = { hP: { value: 1 }, rimC: C(0x58d0d0), tr: C(0xaeb9c2), ink: C(0x171b22), silk: C(0x1d6a72), pale: C(0xc9d2d4) }, H = AT.head;
    const M = this.M = { silver: toon(0xaeb9c2, { rim: .25, metal: 1 }), jade: toon(0x2f9aa0, { rim: .7, emissive: 0x0d4a50, ei: .5, gloss: 1.5 }), lac: toon(0x12151a, { rim: .4, gloss: 1. }), blade: new THREE.MeshStandardMaterial(), };
    const B = this.bodyR;
    B.face({ hair: 0x35587e, scalp: 0x2c486f, brow: 0x39434f, line: 0x33202c, lash: 0x1e151f }); Object.assign(M, { ...B.M, ...M }); { const k = B.M.cap, c = toon(0x1c3555, { rim: 0, side: DS, map: k.map, shade: '.80,.78,.76', fColor: 'diffuseColor.rgb=vec3(.034,.066,.122);' }); c.alphaTest = .4; for (const o of B.meshes) if (o.material === k) o.material = c; M.cap = c; M.lining = toon(0x1c3555, { rim: 0, side: DS, shade: '.80,.78,.76', vPars: 'varying vec3 vR;', vBegin: 'vR=position;', fPars: 'varying vec3 vR;', fColor: '{float a=atan(vR.x,vR.z+.01);diffuseColor.rgb=vec3(.034,.066,.120)*mix(.62,1.,smoothstep(-.09,.10,vR.y))*(.72+.40*vn(vec2(a*16.,vR.y*3.)))*(.86+.24*vn(vec2(a*46.,vR.y*4.)));}' }); }
    for (const k of ['face', 'skin']) { const c = { ...B.M[k].userData }, m = toon(k === 'face' ? 0xf6eeee : 0xf4ecee, { rim: .05, shade: '.44,.31,.30', map: B.M[k].map }); m.emissive.set(0x1c1210); for (const o of B.meshes) if (o.material === B.M[k]) o.material = m; m.userData = c; M[k] = m; } // 핏기를 덜어 낸 맑은 피부
    { B.M.hair.map.wrapS = THREE.RepeatWrapping; const h = hairMat(B.M.hair.map, AT.head.y, AT.head.z); for (const o of B.meshes) if (o.material === B.M.hair) o.material = h; h.userData = B.M.hair.userData; M.hair = h; M.lock = hairMat(B.M.hair.map, 0); M.hairUp = hairMat(B.M.hair.map, 0); }
    this.hairdo(scene, J); wearInk(this, scene, AT, J);
    this.sword = makeFan(this); this.sword.position.set(.014, -.048, .056); J.wrR.add(this.sword);
    this.dyn.push(...B.meshes); for (const k of ['lock', 'hair', 'hairUp']) M[k].userData.out && (M[k].userData.out.uniforms.w.value = k === 'hairUp' ? .0004 : .0012);
    this.scene.traverse(o => { const u = o.userData.outline && o.material.uniforms; if (u?.col && ![M.face, M.skin, M.lock, M.hair, M.hairUp].some(m => m.userData.out === o.material)) { u.col.value = new THREE.Color(.10, .13, .19); u.w.value = min(u.w.value, .0014); } }); // 옷의 외곽선은 짙은 먹색
    for (const m of [M.face, M.skin]) if (m.userData.out) { m.userData.out.uniforms.w.value = .0011; m.userData.out.uniforms.col.value = new THREE.Color(1.5, .8, .62); }
  }
  hairdo(scene, J) {
    const { M } = this, H = J.head, G = new THREE.Group(); G.position.set(0, .006, .002); H.add(G); 
    const [up, lining] = gather(this.mdl.geometry('hair'), this.AT.head, this.mdl.geometry('f_skin')); mesh(up, M.hairUp, G); mesh(lining, M.lining, G, null, false);
    // 틀어 올린 매듭과 은비녀
    const K = this.knot = new THREE.Group(); K.position.copy(KNOT).add(V(0, .006, -.012)); K.rotation.set(-.55, 0, -.30); G.add(K);
    { const A = 72, B = 30, pos = [], uv = [], idx = []; // 소용돌이 결로 감아 올린 쪽머리
      for (let i = 0; i <= B; i++) for (let k = 0; k <= A; k++) { const t = i / B * PI * .97 + .03, a = k / A * PI * 2, w = a * 5 + t * 5.2, c = abs(sin(w / 2)), R = .040 * (1 + .13 * pow(c, .6)), rr = pow(sin(t), .8); pos.push(sin(a) * rr * R, cos(t) * R * .68 - .004 * (1 - smooth(0, .5, t)), cos(a) * rr * R); uv.push(w / (PI * 2) * .5, .2 + .6 * i / B); }
      for (let i = 0; i < B; i++) for (let k = 0; k < A; k++) { const q = i * (A + 1) + k, z = q + A + 1; idx.push(q, z, q + 1, q + 1, z, z + 1); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); mesh(g, M.lock, K); }
    for (const [r, y, w, q] of [[.031, -.017, .0095, .10], [.036, -.025, .0085, -.12]]) mesh(new THREE.TorusGeometry(r, w, 10, 48).rotateX(PI / 2 + q).translate(0, y, 0), M.lock, K); // 밑동을 감아 묶은 가닥
    const P = new THREE.Group(); P.position.set(.0, .012, 0); P.rotation.set(0, .28, .16); K.add(P); const z = g => g.rotateZ(PI / 2);
    mesh(z(lathe([[.0008, -.105], [.0030, -.085], [.0036, .06], [.0028, .098]], 1, 12)), M.silver, P); this.pinEnd = new THREE.Group(); this.pinEnd.position.set(-.102, 0, 0); P.add(this.pinEnd); // 비녀 머리: 난초 한 송이
    for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2 + .3, l = i % 2 ? .024 : .030; mesh(sweepGeo([[0, 0, 0], [-.004, cos(a) * l * .5, sin(a) * l * .5], [.003, cos(a) * l, sin(a) * l]], .0062, .0012, V(-1, 0, 0), 12, 6, u => pow(sin(PI * clamp(u * .9 + .1)), .7)), M.silver, this.pinEnd); } mesh(new THREE.SphereGeometry(.0048, 12, 8), M.jade, this.pinEnd, [-.004, 0, 0]);
    for (const [dx, l] of [[0, .085], [.006, .115]]) this.chains.push(new Chain(scene, this.pinEnd, [dx, -.004, 0], 7, l, .0028, .0028, M.silver, { stiff: .02, g: 15, air: .4, dir: [0, -1, 0], wf: u => u < .75 ? .30 + .25 * abs(sin(u * 30)) : 1.3 * sin(PI * min(1, (u - .75) / .25)) + .1 }));
  }
  setArmed(v) { if (this.armed === v) return; this.armed = v; this.bodyR.pose('R', [.90, .90, .93, .97], 1); this.bodyR.pose('L', v ? [.16, .22, .28, .34] : [.50, .56, .60, .62], v ? .25 : .75);
    THUMB.forEach((r, k) => this.J['Thumb' + k + 'R'].rotation.set(...r)); this.J.Thumb2R.scale.setScalar(.88); }
  setGear(w, a) { const u = this.hemU; u.rimC.value.set(w.mid).lerp(new THREE.Color(1, 1, 1), .2); u.tr.value.set(a.trim); u.ink.value.set(a.robe); u.silk.value.set(a.sash); u.pale.value.set(a.inner); this.M.silver.color.set(a.trim); this.fanU.ink.value.set(w.edge); this.fanU.silk.value.set(w.mid); this.fanU.mo.value = w.id === 'wolsa' ? 1 : 0; }
  skinCloth(dt) { // 오른팔만 넓은 소매
    const J = this.J, A = this.arm.R, p = A.pts ||= Array.from({ length: 6 }, () => V()), v = this.sv ||= V(), w = this.sw ||= V(); J.shR.localToWorld(p[0].set(0, -.045, 0)); J.shR.localToWorld(p[1].set(0, -.080, 0)); J.shR.localToWorld(p[2].set(0, -.130, 0)); J.elR.localToWorld(p[3].set(0, 0, 0)); J.elR.localToWorld(p[4].set(0, -.105, 0)); J.wrR.localToWorld(p[5].set(0, .010, 0));
    { const b = clamp((.75 - v.subVectors(p[3], p[2]).normalize().dot(w.subVectors(p[4], p[3]).normalize())) * 1.1, 0, .75); if (b > 0) p[3].lerp(v.addVectors(p[2], p[4]).multiplyScalar(.5), b * .5); }
    if (A.last && dt > 0) { v.subVectors(p[5], A.last).multiplyScalar(-.08 / dt); if (v.length() > .8) v.setLength(.8); v.y -= 1; A.g.lerp(v, 1 - Math.exp(-9 * dt)); } (A.last ||= V()).copy(p[5]);
    A.fill(p, u => lerp(.036, .048, smooth(0, .22, u)) + .018 * smooth(.45, 1, u), u => pow(smooth(.38, 1, u), 1.3) * .24, v.set(0, 0, -1).transformDirection(J.elR.matrixWorld), .05);
  }
  limbs(s, dt) { this.ik.update(s, dt); this.cuff.quaternion.identity().slerp(this.J.wrR.quaternion, .5); }
  living(o, s, dt) { this.keen = gait(o, s, .421, .491); super.living(o, s, dt); }
  update(dt, s) { const o = fanOpen(s), v = this.fanOp; v.value = damp(v.value, o, s.clip ? 40 : 10, dt); super.update(dt, s); swing(this, dt, s); this.turnFan(dt, s); }
  turnFan(dt, s) { // 서 있을 때는 손안에서 부채를 돌려 그림이 앞을 보게 한다
    const g = this.sword, a = this.v1 ||= V(), b = this.v2 ||= V(), c = this.v3 ||= V(); let r = 0; if (!s.clip && s.mode === 'ground' && s.speed < 1.1) { this.J.wrR.updateWorldMatrix(true, false); a.setFromMatrixColumn(this.J.wrR.matrixWorld, 0).normalize(); b.setFromMatrixColumn(this.J.wrR.matrixWorld, 1).normalize(); c.copy(this.fwd).addScaledVector(V(0, 1, 0), .10); r = Math.atan2(c.dot(b), c.dot(a)); r -= PI * Math.round((r - g.rotation.z * .8) / PI); }
    g.rotation.z = damp(g.rotation.z, r, s.clip ? 22 : 7, dt);
  }
  fanEdge(o, k = 0) { return this.sword.localToWorld(fanTip(o, this.fanOp.value, .38, k)); }
  express(dt, s) { // 늘 웃는 얼굴. 부채로 입을 가릴 때는 눈까지 웃는다
    this.blink -= dt; if (this.blink < -.17) this.blink = 2.2 + Math.random() * 3.4; const c = s.clip, w = s.mode === 'dead' ? { close: 1, browSad: .5 } : s.mode === 'hurt' ? { close: .5, browSad: .5, mouthE: .4 } : c?.shout && s.clipT < c.dur * .5 ? { browAngry: .45, eyeAngry: .3, mouthA: .35, smile: .5 } : { smile: s.armed || c ? .42 : .34, close: s.armed || c ? .10 : .17 + .50 * (s.veil || 0), browAngry: s.armed || c ? .22 : 0 };
    if (this.blink < 0) w.close = 1; this.bodyR.express(w, dt);
  }
  bladePoints(a, b) { this.sword.localToWorld(fanTip(a, this.fanOp.value, .14)); this.sword.localToWorld(fanTip(b, this.fanOp.value, .41)); }
}
