// 적 공용 몸: 부품을 한 장의 스킨 메시로 합치고(몸 1 + 외곽선 1), 뼈대·발 딛기·옷자락 출렁임을 계산한다
import * as THREE from 'three';
import { V, sin, cos, PI, max, min, abs, hypot, clamp, lerp, smooth, damp, toon, lathe, sweepGeo, GLSL_NOISE, uTime } from '../util.js';

const Q = () => new THREE.Quaternion(), COL = new THREE.Color();
/* ---------- 형상 모으기 ----------
 * bones: [이름, 부모, x, y, z] (부모 기준, 기본 자세는 모두 회전 없음, 팔다리는 -Y로 늘어짐)
 * add(geo, 뼈, 옵션): geo는 그 뼈 기준 좌표. c 색, g 빛남, h 자락(0~1, 1 = 끝) , m 쇠, k 결(1 천, 2 거친 결, 3 날), w 가중치 함수 */
export class Kit {
  constructor(bones) { this.bones = bones; this.i = {}; this.rest = bones.map(([n, p, x, y, z], i) => { this.i[n] = i; const o = p ? this.rest0[this.i[p]] : V(); const r = V(x + o.x, y + o.y, z + o.z); (this.rest0 ||= []).push(r); return r; }); this.P = []; this.N = []; this.C = []; this.F = []; this.S = []; this.W = []; this.I = []; this.n = 0; }
  add(geo, bone, o = {}) {
    const B = this.i[bone], r = this.rest[B], p = geo.attributes.position, nr = geo.attributes.normal, base = this.n, f = v => typeof v === 'function';
    if (o.at || o.rot || o.scale) { const m = new THREE.Matrix4().compose(V(...(o.at || [0, 0, 0])), Q().setFromEuler(new THREE.Euler(...(o.rot || [0, 0, 0]), 'YXZ')), typeof o.scale === 'number' ? V(o.scale, o.scale, o.scale) : V(...(o.scale || [1, 1, 1]))); geo.applyMatrix4(m); }
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i); this.P.push(x + r.x, y + r.y, z + r.z); this.N.push(nr.getX(i), nr.getY(i), nr.getZ(i));
      COL.set(f(o.c) ? o.c(x, y, z) : o.c ?? 0xffffff); this.C.push(COL.r, COL.g, COL.b); this.F.push(f(o.g) ? o.g(x, y, z) : o.g || 0, f(o.h) ? o.h(x, y, z) : o.h || 0, o.m || 0, o.k || 0);
      const w = o.w ? o.w(x, y, z) : null, s = [0, 0, 0, 0], q = [0, 0, 0, 0]; if (!w) { s[0] = B; q[0] = 1; } else { let t = 0; w.sort((a, b) => b[1] - a[1]); for (let k = 0; k < 4 && k < w.length; k++) { s[k] = this.i[w[k][0]]; q[k] = w[k][1]; t += q[k]; } for (let k = 0; k < 4; k++) q[k] /= t; } this.S.push(...s); this.W.push(...q);
    }
    const flip = o.scale && typeof o.scale !== 'number' && o.scale[0] * o.scale[1] * o.scale[2] < 0; const ix = geo.index ? geo.index.array : null, n = ix ? ix.length : p.count; for (let i = 0; i < n; i += 3) { const a = ix ? ix[i] : i, b = ix ? ix[i + 1] : i + 1, c = ix ? ix[i + 2] : i + 2; flip ? this.I.push(base + a, base + c, base + b) : this.I.push(base + a, base + b, base + c); } this.n += p.count; geo.dispose(); return this;
  }
  build() {
    const g = new THREE.BufferGeometry(), A = (n, a, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, s)); A('position', this.P, 3); A('normal', this.N, 3); A('color', this.C, 3); A('aF', this.F, 4); A('uv', new Float32Array(this.n * 2), 2); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.S, 4)); A('skinWeight', this.W, 4); g.setIndex(this.I);
    this.P = this.N = this.C = this.F = this.S = this.W = this.I = null; this.geo = g; return this;
  }
}
/* ---------- 재질 ---------- */
export const newU = (em, k = 1) => ({ dis: { value: 0 }, hit: { value: 0 }, em: { value: new THREE.Color(em) }, warn: { value: 0 }, gk: { value: k }, ice: { value: 0 } });
const HEM = `if(vF.y>.01){float f=fb(vec2(vR.x*12.+vR.z*9.,vR.y*2.+uTime*.8));if(vF.y>1.05-f*.34)discard;`;
export const DITHER = `{float d=length(vViewPosition);if(d<3.6){vec2 q=mod(floor(gl_FragCoord.xy),4.);float b=fract((q.x*5.+q.y*7.+mod(q.x+q.y,2.)*3.)/16.);if(b>.12+.88*smoothstep(2.6,3.6,d))discard;}}`;
export const STATE = `outgoingLight+=(vec3(.09,.065,.05)+vec3(.8,.62,.5)*rimF)*hit;outgoingLight+=vec3(1.,.12,.05)*warn*rimF*2.;`;
export const DISSOLVE = `if(dis>0.){float n=fb(vWp.xy*5.+vWp.z*4.);if(n<dis*.95)discard;outgoingLight+=em*4.*(1.-smoothstep(0.,.07,n-dis*.95));}`;
export function foeMat(U) {
  const m = toon(0xffffff, {
    rim: .5, side: THREE.DoubleSide, uniforms: U, vPars: 'attribute vec4 aF;varying vec4 vF;varying vec3 vR;', vBegin: 'vF=aF;vR=position;', fPars: 'uniform float dis,hit,warn,gk,ice;uniform vec3 em;varying vec4 vF;varying vec3 vR;',
    fColor: `if(vF.w>.5&&vF.w<1.5){float q=vn(vec2(atan(vR.x,vR.z)*7.,vR.y*2.6))*.7+vn(vec2(vR.x*13.+vR.z*9.,vR.y*7.))*.3;diffuseColor.rgb*=1.-.34*smoothstep(.47,.54,q)+.2*smoothstep(.36,.27,q);}
      else if(vF.w>1.5&&vF.w<2.5){float q=fb(vR.xy*6.+vR.z*5.);diffuseColor.rgb*=.62+.75*q;}`,
    fOut: `if(vF.z>.01){vec3 Rf=reflect(-normalize(vViewPosition),normalize(normal));float e=.25+smoothstep(-.25,.3,Rf.y)*.7+smoothstep(.5,.6,Rf.y)*(1.-smoothstep(.78,.9,Rf.y))*1.3;outgoingLight=mix(outgoingLight,diffuseColor.rgb*e+vec3(1.,.95,.88)*pow(max(Rf.y,0.),14.)*.5,vF.z);}
      ${HEM}outgoingLight+=em*pow(smoothstep(.36,1.02,vF.y+f*.5-.2),1.5)*2.1*(.4+.6*gk);}
      outgoingLight+=diffuseColor.rgb*vF.x*gk;outgoingLight+=em*rimF*.16*gk;if(vF.w>2.5)outgoingLight+=vec3(1.,.2,.07)*warn*warn*2.6;
      if(ice>0.)outgoingLight=mix(outgoingLight,vec3(.5,.75,1.)*(dot(outgoingLight,vec3(.33))+.25),ice*.6);` + DITHER + STATE + DISSOLVE,
  }); m.vertexColors = true; return m;
}
const outMat = U => new THREE.ShaderMaterial({
  side: THREE.BackSide, uniforms: { w: { value: .0026 }, uTime }, vertexShader: `uniform float w;attribute vec4 aF;attribute vec3 color;varying vec4 vF;varying vec3 vR,vC;\n#include <common>\n#include <skinning_pars_vertex>\nvoid main(){vF=aF;vR=position;vC=color;\n#include <beginnormal_vertex>\n#include <skinbase_vertex>\n#include <skinnormal_vertex>\n#include <begin_vertex>\n#include <skinning_vertex>\nvec4 p=modelViewMatrix*vec4(transformed,1.);vec3 n=normalize(normalMatrix*objectNormal);p.xyz+=n*w*clamp(-p.z*.42,.6,3.);gl_Position=projectionMatrix*p;}`,
  fragmentShader: `uniform float uTime;varying vec4 vF;varying vec3 vR,vC;${GLSL_NOISE}void main(){if(vF.x>.4)discard;${HEM}}gl_FragColor=vec4(vC*vec3(.17,.1,.13)+vec3(.007,.005,.012),1.);}`,
});
let sharedOut;
/* ---------- 뼈대 ---------- */
const v1 = V(), v2 = V(), v3 = V(), X = V(), Y = V(), Zv = V(), q1 = Q(), q2 = Q(), M4 = new THREE.Matrix4(), EU = new THREE.Euler(0, 0, 0, 'YXZ'), AX = V(1, 0, 0);
// 두 마디 관절 풀기. v: 부모 좌표에서 뿌리→끝, pole: 가운데 관절이 나올 방향, s: +1 무릎 / -1 팔꿈치. qa에 윗마디 회전, 돌려주는 값은 아랫마디 x 회전
export function solve2(qa, v, L1, L2, pole, s) {
  let d = v.length(); d = clamp(d, abs(L1 - L2) + .02, L1 + L2 - .004); const a = Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1)), k = PI - Math.acos(clamp((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2), -1, 1));
  Y.copy(v).normalize().negate(); Zv.copy(pole).multiplyScalar(s).addScaledVector(Y, -Y.dot(pole) * s); if (Zv.lengthSq() < 1e-5) Zv.set(0, .01, s); Zv.normalize(); X.crossVectors(Y, Zv); M4.makeBasis(X, Y, Zv); qa.setFromRotationMatrix(M4).multiply(q2.setFromAxisAngle(AX, -s * a)); return s * k;
}
export class Rig {
  constructor(kit, U, parent, radius = 2.4) {
    this.kit = kit; this.U = U; this.J = {}; this.list = kit.bones.map(([n, p, x, y, z]) => { const j = new THREE.Bone(); j.rotation.order = 'YXZ'; j.position.set(x, y, z); (p ? this.J[p] : parent).add(j); this.J[n] = j; j.userData.p = p ? kit.i[p] : -1; return j; });
    this.sk = new THREE.Skeleton(this.list, kit.rest.map(r => new THREE.Matrix4().makeTranslation(-r.x, -r.y, -r.z))); this.mat = foeMat(U); const S = new THREE.Sphere(V(0, 1, 0), radius);
    const mk = m => { const o = new THREE.SkinnedMesh(kit.geo, m); o.bind(this.sk, new THREE.Matrix4()); o.boundingSphere = S; parent.add(o); return o; }; this.mesh = mk(this.mat); this.mesh.castShadow = this.mesh.receiveShadow = true; this.out = mk(sharedOut ||= outMat()); this.out.userData.outline = true;
    this.qw = this.list.map(Q); this.pw = this.list.map(() => V()); this.sw = []; this.yaw = null; this.vel = V(); this.t = Math.random() * 9;
  }
  fk(from = 0, to = this.list.length) { const { list, qw, pw } = this; for (let i = from; i < to; i++) { const j = list[i], p = j.userData.p; if (p < 0) { qw[i].copy(j.quaternion); pw[i].copy(j.position); } else { qw[i].multiplyQuaternions(qw[p], j.quaternion); pw[i].copy(j.position).applyQuaternion(qw[p]).add(pw[p]); } } }
  at(n, out, x = 0, y = 0, z = 0) { const i = this.kit.i[n]; return out.set(x, y, z).applyQuaternion(this.qw[i]).add(this.pw[i]); } // 몸 기준 좌표
  world(n, out, x = 0, y = 0, z = 0) { return this.J[n].localToWorld(out.set(x, y, z)); }
  // 끝 뼈를 몸 기준 목표점에 갖다 댄다
  reach(a, b, target, L1, L2, pole, s) { const i = this.kit.i[a], p = this.list[i].userData.p; q1.copy(this.qw[p]).invert(); v1.copy(target).sub(v2.copy(this.list[i].position).applyQuaternion(this.qw[p]).add(this.pw[p])).applyQuaternion(q1); const k = solve2(this.J[a].quaternion, v1, L1, L2, v3.copy(pole).applyQuaternion(q1), s); this.J[b].quaternion.setFromAxisAngle(AX, k); this.fk(i, i + 1); this.fk(this.kit.i[b], this.kit.i[b] + 1); }
  // 한 마디 뼈의 끝을 목표로 / 발바닥을 땅과 나란히
  reach1(n, target) { const i = this.kit.i[n], p = this.list[i].userData.p; q1.copy(this.qw[p]).invert(); v1.copy(this.list[i].position).applyQuaternion(this.qw[p]).add(this.pw[p]).negate().add(target).applyQuaternion(q1).normalize(); this.list[i].quaternion.setFromUnitVectors(v2.set(0, -1, 0), v1); this.fk(i, i + 1); }
  flatten(n, pitch) { const i = this.kit.i[n], p = this.list[i].userData.p; this.list[i].quaternion.copy(this.qw[p]).invert().multiply(q2.setFromAxisAngle(AX, pitch)); this.fk(i, i + 1); }
  // 늘어진 것(자락·끈·머리카락): 방향이 용수철처럼 뒤따른다. 뼈 목록은 뿌리부터, 부모가 먼저 온다
  sway(bones, o = {}) { this.sw.push({ o: { k: 90, c: 9, st: 1, gr: .5, air: .05, lim: .2, wind: .12, ...o }, b: bones.map((n, i) => { const id = this.kit.i[n], nx = bones[i + 1], r = nx ? V(...this.kit.bones[this.kit.i[nx]].slice(2)) : V(...(o.tip || [0, -1, 0])); r.normalize(); return { id, r, d: r.clone(), v: V(), i }; }) }); }
  swing(dt, yaw, vel, legs) { // vel: 세계 속도(크기 보정됨)
    this.t += dt; const dy = this.yaw === null ? 0 : yaw - this.yaw; this.yaw = yaw; const c = cos(dy), s = sin(dy), cy = cos(yaw), sy = sin(yaw), lv = v3.set(vel.x * cy - vel.z * sy, vel.y || 0, vel.x * sy + vel.z * cy); if (dt <= 0) return; const n = Math.ceil(dt / .02), h = min(dt / n, .02);
    for (const w of this.sw) for (const b of w.b) {
      const { o } = w, i = b.id, p = this.list[i].userData.p; { const { x, z } = b.d; b.d.x = x * c - z * s; b.d.z = x * s + z * c; } // 몸이 도는 만큼 뒤에 남는다
      v1.copy(b.r).applyQuaternion(this.qw[p]); X.copy(v1); v1.multiplyScalar(o.st); v1.y -= o.gr; v1.addScaledVector(lv, -o.air * (1 + b.i * .5)); const wn = sin(this.t * 1.9 + i * 1.7 + b.i) * o.wind; v1.x += wn; v1.z += wn * .6 * sin(this.t * 1.3 + i);
      if (legs && o.n) for (const L of legs) { const f = o.n.x * L.x + o.n.z * L.z; if (f > 0) v1.addScaledVector(o.n, f * (b.i ? .5 : 1.7) * clamp(1 - abs(o.sx - L.s) * .55)); } v1.normalize();
      const K = o.k / (1 + b.i * .55); for (let q = 0; q < n; q++) { b.v.addScaledVector(v2.subVectors(v1, b.d), K * h).multiplyScalar(Math.exp(-o.c * h)); b.d.addScaledVector(b.v, h); } b.d.normalize(); const dt1 = b.d.dot(X); if (dt1 < o.lim) { b.d.addScaledVector(X, o.lim - dt1).normalize(); b.v.multiplyScalar(.5); } if (!(b.d.x === b.d.x)) { b.d.copy(X); b.v.set(0, 0, 0); }
      q1.copy(this.qw[p]).invert(); this.list[i].quaternion.setFromUnitVectors(b.r, v2.copy(b.d).applyQuaternion(q1)); this.fk(i, i + 1);
    }
  }
  dispose() { this.sk.dispose(); this.mat.dispose(); this.mesh.removeFromParent(); this.out.removeFromParent(); }
}
/* ---------- 사람 뼈대 ---------- */
export const DIM = { hip: .95, sp: .12, ch: .17, nk: .25, hd: .09, shx: .19, shy: .2, ua: .28, fa: .26, hx: .1, th: .43, sn: .43, an: .09, legs: true };
export function human(o = {}, extra = []) {
  const d = { ...DIM, ...o }, b = [['hips', null, 0, d.hip, 0], ['spine', 'hips', 0, d.sp, 0], ['chest', 'spine', 0, d.ch, 0], ['neck', 'chest', 0, d.nk, 0], ['head', 'neck', 0, d.hd, .01]];
  for (const [s, x] of [['R', -1], ['L', 1]]) b.push(['sh' + s, 'chest', x * d.shx, d.shy, 0], ['el' + s, 'sh' + s, 0, -d.ua, 0], ['wr' + s, 'el' + s, 0, -d.fa, 0]);
  for (const [s, x] of [['R', -1], ['L', 1]]) b.push(['hp' + s, 'hips', x * d.hx, 0, 0], ['kn' + s, 'hp' + s, 0, -d.th, 0], ['an' + s, 'kn' + s, 0, -d.sn, 0]);
  return Object.assign(new Kit([...b, ...extra]), { d });
}
// 자락 뼈: 허리에 N줄, 줄마다 두 마디
export function skirtBones(N, r0, r1, len, top = .02, sz = .86) { const b = []; for (let i = 0; i < N; i++) { const a = i / N * PI * 2, rm = lerp(r0, r1, .5); b.push([`k${i}a`, 'hips', sin(a) * r0, top, cos(a) * r0 * sz], [`k${i}b`, `k${i}a`, sin(a) * (rm - r0), -len * .5, cos(a) * (rm - r0) * sz]); } return b; }
export const skirtW = (N, top, len) => (x, y, z) => { const a = (Math.atan2(x, z) / (PI * 2) + 1) % 1 * N, i = Math.floor(a), f = a - i, t = clamp((top - y) / len), h = 1 - smooth(0, .16, t), lo = smooth(.38, .62, t) * (1 - h), md = (1 - h) - lo, A = i % N, B = (i + 1) % N, w = [[`k${A}a`, md * (1 - f)], [`k${B}a`, md * f], [`k${A}b`, lo * (1 - f)], [`k${B}b`, lo * f]]; if (h > .01) { w.sort((p, q) => q[1] - p[1]); w.length = 3; w.push(['hips', h]); } return w; };
export function skirtSway(rig, N, r0, r1, len, o = {}, sz = .86) { for (let i = 0; i < N; i++) { const a = i / N * PI * 2, dr = (r1 - r0) * .5; rig.sway([`k${i}a`, `k${i}b`], { k: 110, c: 10, st: 1.3, gr: .3, air: .07, lim: .3, wind: .05, tip: [sin(a) * dr, -len * .5, cos(a) * dr * sz], n: V(sin(a), 0, cos(a)), sx: sin(a), ...o }); } }
export const strip = (name, parent, at, n, seg, dir = [0, -1, 0]) => Array.from({ length: n }, (_, i) => [name + i, i ? name + (i - 1) : parent, ...(i ? dir.map(x => x * seg) : at)]);
export const stripW = (name, n, seg, dir = [0, -1, 0]) => (x, y, z) => { const t = (x * dir[0] + y * dir[1] + z * dir[2]) / seg, i = clamp(Math.floor(t - .5), 0, n - 2), f = clamp(t - .5 - i); return [[name + i, 1 - f], [name + (i + 1), f]]; };
// 팔다리: 마디 경계에서 부드럽게 섞는다
export const limbW = (a, b, y0, e = .06) => (x, y) => { const f = smooth(y0 + e, y0 - e, y); return [[a, 1 - f], [b, f]]; };
export const torsoW = d => (x, y) => { const a = d.sp, b = d.sp + d.ch, k1 = smooth(a * .3, a + .06, y), k2 = smooth(b - .06, b + .06, y); return [['hips', 1 - k1], ['spine', k1 * (1 - k2)], ['chest', k1 * k2]]; };
// 부드러운 원통(가운데 줄기를 따라). 점은 위에서 아래로 [r, y]
export const tube = (p, sz = 1, seg = 12) => lathe([...p].sort((a, b) => a[1] - b[1]), sz, seg);
export const ball = (r, s = [1, 1, 1], a = 14, b = 10) => new THREE.SphereGeometry(r, a, b).scale(...s);
export const box = (x, y, z) => new THREE.BoxGeometry(x, y, z).toNonIndexed();
export const flat = g => { const n = g.index ? g.toNonIndexed() : g; n.computeVertexNormals(); return n; };
// 납작한 날: 점들을 따라 폭 w, 두께 t
export const blade = (pts, w, t, ref = V(0, 1, 0), wf = u => u < .06 ? .7 + u * 5 : u > .8 ? pow1((1 - u) / .2, .7) : 1, n = 16) => flat(sweepGeo(pts, w, t, ref, n, 4, wf));
const pow1 = (x, p) => Math.pow(max(x, 0), p);
export const rope = (pts, r, n = 14, seg = 6, wf = () => 1) => sweepGeo(pts, r, r, V(.01, .02, 1), n, seg, wf);

/* ---------- 사람 부품 ---------- */
export function arm(kit, s, o = {}) { // 소매 한 장: 어깨 → 손목
  const { d } = kit, L = d.ua + d.fa, r = o.r || [.075, .066, .052, .05, .058], n = r.length - 1, p = []; for (let i = 0; i <= 14; i++) { const u = i / 14, k = u * n, a = min(Math.floor(k), n - 1); p.push([lerp(r[a], r[a + 1], smooth(0, 1, k - a)), -L * (o.len ?? .96) * u]); } p.unshift([r[0] * .8, .035], [r[0] * .3, .062]);
  kit.add(tube(p, o.sz || 1, 14), 'sh' + s, { c: o.c, k: o.k ?? 1, h: o.h, g: o.g, m: o.m, w: limbW('sh' + s, 'el' + s, -d.ua) }); if (!o.noHand) hand(kit, s, o.hand ?? 0x1a1720);
}
export function hand(kit, s, c) { const x = s === 'R' ? -1 : 1; kit.add(ball(.04, [.8, 1.25, 1.05], 10, 8), 'wr' + s, { c, at: [0, -.045, .004] }); kit.add(ball(.02, [.8, 1.6, .9], 8, 6), 'wr' + s, { c, at: [-x * .02, -.045, .036], rot: [-.5, 0, 0] }); }
export function leg(kit, s, o = {}) {
  const { d } = kit, L = d.th + d.sn; const r = o.r || [.105, .1, .085, .062, .066, .045], n = r.length - 1, p = []; for (let i = 0; i <= 14; i++) { const u = i / 14, k = u * n, a = min(Math.floor(k), n - 1); p.push([lerp(r[a], r[a + 1], smooth(0, 1, k - a)), .04 - (L + .04) * u]); }
  kit.add(tube(p, 1.05, 14), 'hp' + s, { c: o.c, k: o.k ?? 1, h: o.h, w: limbW('hp' + s, 'kn' + s, -d.th) }); if (o.foot !== false) { const g = ball(1, [.052, .042, .13], 12, 8); kit.add(g, 'an' + s, { c: o.foot ?? 0x1a1720, at: [0, -d.an + .036, .045], h: o.fh }); } if (o.wrap) for (let i = 0; i < 5; i++) kit.add(new THREE.TorusGeometry(lerp(.064, .05, i / 4), .009, 6, 16).rotateX(PI / 2 + .12 * (i % 2 ? 1 : -1)), 'kn' + s, { c: o.wrap, at: [0, -d.sn * (.35 + i * .14), 0] });
}
// 얼굴 없는 탈: 뒤통수 + 흰 탈 + 빛나는 눈 (head 뼈의 원점 = 턱 뒤)
export function face(kit, o = {}) {
  const Y0 = .11, e = o.eye ?? 0xff2a3a; kit.add(ball(.1, [1, 1.12, 1.05], 16, 12), 'head', { c: o.skull ?? 0x302a3c, at: [0, Y0, 0] }); const g = new THREE.SphereGeometry(.1, 18, 12, 0, PI * 2, 0, 1.25); g.rotateX(PI / 2); kit.add(g, 'head', { c: o.mask ?? 0xe9e2da, scale: [.9, 1.16, .62], at: [0, Y0 - .012, .056] });
  if (o.eyes !== false) for (const s of [-1, 1]) kit.add(sweepGeo([[s * .017, -.012, 0], [s * .037, -.002, -.003], [s * .06, .013, -.017]], .0095, .004, V(0, 0, 1), 7, 5, u => sin(u * PI * .85 + .3)), 'head', { c: e, g: 4, at: [0, Y0 + .005, .1245] });
  if (o.mark) kit.add(sweepGeo(o.mark, .006, .003, V(0, 0, 1), 8, 5, u => sin(u * PI) + .15), 'head', { c: o.markC ?? e, g: o.markG ?? 2, at: [0, Y0, .122] });
}
export const robe = (kit, N, prof, o) => { const top = .02, len = o.len; kit.add(tube(prof, o.sz || .86, 32), 'hips', { c: o.c, k: 1, h: (x, y) => clamp((top - y) / len) * (o.hem ?? 1), w: (x, y, z) => y > top - .01 ? torsoW(kit.d)(x, y, z) : skirtW(N, top, len)(x, y, z) }); };
