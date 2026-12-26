// 새 인물들이 함께 쓰는 도구: 두 손으로 쥐는 무기의 관절 풀이, 머리·살결 칠, 몸에 맞는 저고리, 깃과 띠, 두 겹 치마, 칼날
import * as THREE from 'three';
import { V, sin, cos, PI, max, min, abs, pow, lerp, clamp, smooth, damp, toon, mesh, lathe, Sweep, sweepGeo } from '../util.js';
import { band } from '../look.js';
import { Hero, Chain, Limb } from '../hero.js';
import { PipeIK } from '../kiseru.js';
import { gait } from '../gait.js';
import { LN, LIGHT, silkO, edge, leatherC, leatherO, cut, split, weld, DS, f3 } from '../cloth.js';
import { bootGeo } from '../cloth.js';
import { Sheet, Garment } from '../garment.js';
import { Drape, GLSL_GARMENT } from '../drape.js';
import { swing } from '../inkrobe.js';

/* ================= 동작 ================= */
/* kiseru.js의 자세 표기에 셋을 더한다.
 * g 왼손을 무기에 올린다[오른손에서 떨어진 거리, 비중, 엄지 방향(1 = 날 쪽)] · Ld 왼손에 쥔 것의 방향[az, el, 비중] · dr 시위를 당긴 정도 */
export const BASE = { h: [0, 0, 0], hr: [0, 0, 0], s: [0, 0, 0], l: [0, 0, 0], R: [-.5, -.7, .8], Rd: [-.4, .5], Rp: [-.7, -1, -.4], L: [.9, -.95, .9], Lp: [.7, -1, -.5], Lw: [-.15, 0, 0], fr: [-.10, .05, -.2, 0, 0], fl: [.11, -.06, .3, 0, 0], up: [0], m: [0], g: [0, 0, 1], Ld: [0, 0, 0], dr: [0] };
export const P = (o, b = BASE) => ({ ...b, ...o });
const KEYS = Object.keys(BASE), LAGS = { h: 1.3, hr: 1.25, s: 1.05, l: .8, R: .95, Rd: .85, Rp: .8, L: .85, Lp: .75, Lw: .45, fr: 1.1, fl: 1.1, up: 1, m: .9, g: 1, Ld: .8, dr: 1.6 };
export const mix = (a, b, k) => { const o = {}; for (const n of KEYS) o[n] = a[n].map((x, i) => lerp(x, b[n][i], k)); return o; };
// 친 뒤 겨눈 자세로 돌아가는 중간 자세
export const ease = (a, guard, k = .6) => ({ ...mix(a, guard, k), fr: mix(a, guard, k * .5).fr, fl: mix(a, guard, k * .5).fl, h: [a.h[0] * .5, a.h[1] * .55, a.h[2] * .5] });
function sample(c, t) {
  const k = c.keys; let i = 0; while (i < k.length - 2 && t > k[i + 1][0]) i++; const [t0, a] = k[i], [t1, b] = k[i + 1], d = t1 - t0, x = clamp((t - t0) / d), f = d < .13 ? 1 - pow(1 - x, 2.2) : smooth(0, 1, x), o = {};
  for (const n of KEYS) o[n] = a[n].map((v, j) => lerp(v, b[n][j], f)); return o;
}
const Q = () => new THREE.Quaternion(), YY = V(0, 1, 0), ZZ = V(0, 0, 1), MB = new THREE.Matrix4(), dv = (o, az, el) => o.set(sin(az) * cos(el), sin(el), cos(az) * cos(el));
const basis = (o, y, z, x) => { x.crossVectors(y, z).normalize(); z.crossVectors(x, y); return o.setFromRotationMatrix(MB.makeBasis(x, y, z)); };

export class Arms extends PipeIK { // o: {stance, stride, idle, air(s, t), sole, grip: 오른손 안 무기 자리, reach: [자루 끝, 자루 앞], lim, nock(c, out)}
  constructor(J, hy, hz, o) { super(J, hy, hz, o); this.o = o; this.grip = o.grip || V(.014, -.066, .03); this.u = Array.from({ length: 12 }, () => V()); this.qs = Array.from({ length: 6 }, Q); this.wa = 1; }
  update(s, dt) {
    this.t += dt; const act = s.clip, gr = s.mode === 'ground', still = gr && s.speed < 1.1, body = act || still ? 1 : 0, go = (x, on, a, b) => on ? min(1, x + dt * a) : max(0, x - dt * b);
    this.w = go(this.w, body, act ? 14 : 5, 6); this.wa = go(this.wa, 1, 14, 7);
    const T = act ? sample(act, s.clipT) : !gr ? this.o.air(s, this.t) : still ? this.stance(s, this.t, 0) : this.stride(s, this.c || this.idle), sp = act ? 32 : !gr ? 13 : still ? 7.5 : 15;
    if (!this.c) this.c = T; else for (const n of KEYS) { const k = 1 - Math.exp(-sp * LAGS[n] * dt); this.c[n] = this.c[n].map((x, i) => { let y = T[n][i]; if (i === 0 && (n === 'R' || n === 'Rd' || n === 'L' || n === 'Ld') && !act) y = x + Math.atan2(sin(y - x), cos(y - x)); return lerp(x, y, k); }); }
    this.g = [0, 0]; if (s.ground && gr) { const a = s.yaw + (s.spin || 0), S = sin(a), C = cos(a); ['fr', 'fl'].forEach((f, i) => { const [x, z, w] = this.c[f]; let y = -9; for (const k of [-.05, .03, .12]) { const X = x + sin(w) * k, Z = z + cos(w) * k; y = max(y, s.ground(s.pos.x + X * C + Z * S, s.pos.z - X * S + Z * C)); } /* 뒤꿈치부터 앞코까지 가장 높은 단에 얹는다 */ this.g[i] = clamp(y - s.pos.y, -.18, .3) * (1 - min(1, this.c.up[0] * 6)); }); } this.gs = this.gs ? this.gs.map((x, i) => lerp(x, this.g[i], 1 - Math.exp(-(this.g[i] > x ? 45 : 14) * dt))) : this.g;
    this.solve(this.c);
  }
  solve(c) {
    super.solve(c); const { F, u } = this, [H, dir, G] = u; if (c.Ld[2] > .01) { dv(dir, c.Ld[0], c.Ld[1]); this.k = this.wa * c.Ld[2]; this.turn('L', dir); }
    if (c.g[1] <= .01) return;
    const q = F.wrR.q; dir.copy(ZZ).applyQuaternion(q); H.copy(this.grip).applyQuaternion(q).add(F.wrR.p); const a = this.shoulder('L', u[3]), R = (this.arm[0] + this.arm[1]) * .985 + .045; let t = c.g[0];
    if (this.o.nock) this.o.nock(c, G).applyQuaternion(q).add(F.wrR.p); else { u[4].subVectors(a, H); const p = u[4].dot(dir), h = u[4].lengthSq() - p * p, e = h < R * R ? Math.sqrt(R * R - h) : 0; t = clamp(clamp(t, p - e, p + e), ...this.o.reach); G.copy(H).addScaledVector(dir, t); }
    this.k = this.wa * c.g[1]; this.grab('L', G, dir.multiplyScalar(c.g[2] < 0 ? -1 : 1), u[5].fromArray(c.Lp));
  }
  shoulder(S, o) { const { J, F } = this; return o.copy(J['sh' + S].position).applyQuaternion(F['cl' + S].q).add(F['cl' + S].p); }
  hand(q, f, dir, lim = this.o.lim ?? .86) { // 팔뚝 방향 f에서 손목이 꺾이는 한도 안으로 dir을 겨눈 손의 회전
    const [, , , , , , p, z, d, x] = this.u; p.copy(dir); let m = p.dot(f); if (abs(m) > lim) { z.copy(p).addScaledVector(f, -m); if (z.lengthSq() < 1e-4) z.copy(YY).addScaledVector(f, -f.y); z.normalize(); p.copy(z).multiplyScalar(Math.sqrt(1 - lim * lim)).addScaledVector(f, lim * Math.sign(m)); m = lim * Math.sign(m); } d.copy(p).multiplyScalar(m).sub(f).normalize(); /* 손끝은 -Y: 팔뚝이 뻗은 쪽으로 */ return basis(q, d, p, x);
  }
  grab(S, G, dir, pole) { // 손바닥이 G에 닿도록 팔을 푼다
    const s = S === 'R' ? -1 : 1, { u, qs } = this, [qh] = qs, a = this.shoulder(S, u[3]), b = u[10], k = u[11], f = u[4], W = V(), [A1, A2] = this.arm; b.copy(this.F['wr' + S].p);
    for (let i = 0; i < 4; i++) { f.subVectors(b, this.F['el' + S].p); if (i) f.subVectors(b, k); f.normalize(); this.hand(qh, f, dir); W.set(this.grip.x * -s, this.grip.y, this.o.lz ?? 0).applyQuaternion(qh); b.copy(G).sub(W); this.bend(a, b, A1, A2, pole, k); }
    this.put(S, a, k, b, pole, qh);
  }
  turn(S, dir) { const { u, qs } = this, a = this.shoulder(S, u[3]), k = u[11].copy(this.F['el' + S].p), b = u[10].copy(this.F['wr' + S].p), f = u[4].subVectors(b, k).normalize(); this.hand(qs[0], f, dir); this.put(S, a, k, b, u[5].fromArray(this.c[S + 'p']), qs[0]); }
  put(S, a, k, b, pl, qh) { // 어깨·팔꿈치·손목 회전을 정한다(위팔 비틀림은 반만)
    const s = S === 'R' ? -1 : 1, { F, u, qs } = this, up = u[6].subVectors(k, a).normalize(), f = u[7].subVectors(b, k).normalize(), z = u[8], x = u[9], p = u[2], [, q0, q1, q2, qf, qe] = qs;
    z.copy(f).addScaledVector(up, -f.dot(up)); if (z.lengthSq() < 1e-5) z.copy(pl).negate().addScaledVector(up, pl.dot(up)); z.normalize(); const zz = z.clone(); basis(q0, p.copy(up).negate(), z, x); qe.copy(q0);
    p.set(s * .7071, -.7071, 0).applyQuaternion(F['cl' + S].q); q2.setFromUnitVectors(p, up).multiply(F['cl' + S].q).multiply(q1.setFromAxisAngle(ZZ, s * PI / 4)); q2.slerp(qe, .35); this.set('sh' + S, q2, 1);
    p.copy(up).multiplyScalar(-zz.dot(f)).addScaledVector(zz, up.dot(f)).normalize(); basis(qf, x.copy(f).negate(), p, z); const T = q1.copy(qf).invert().multiply(qh), t = 2 * Math.atan2(T.y, T.w); this.set('el' + S, qf.multiply(q0.setFromAxisAngle(YY, Math.atan2(sin(t), cos(t)) * .6)), 1); this.set('wr' + S, qh, 1);
  }
}
// 대기·겨눔 자세에 숨결을 얹는다
export const breathe = (IDLE, GUARD, more) => (s, t, look) => { const a = s.armed ? GUARD : IDLE, b = sin(t * 1.7), d = sin(t * .62), o = {}; for (const k in a) o[k] = [...a[k]]; o.h[1] += b * .005; o.h[0] += d * .010; o.s[0] -= b * .022; o.s[1] += sin(t * .47) * .05; o.s[2] += d * .03; o.hr[2] -= d * .02; o.R[1] += b * .03; o.L[1] += b * .03; o.l[0] += look + sin(t * .41) * .07; o.l[2] += d * .02; more?.(o, s, t); return o; };

/* ================= 바탕 인물 ================= */
export const THUMB = [[-.19, .65, -.05], [.66, .74, .36], [.35, -.63, -.33]];
export class Cast extends Hero {
  start(o) { const { J, AT } = this; this.clips = o.clips; this.legLen = [AT.hpL.y - AT.knL.y, AT.knL.y - AT.anL.y]; this.ik = new Arms(J, AT.hips.y, this.hipZ, { ...o, sole: AT.anL.y + .008 }); this.moods = o.moods || {}; }
  limbs(s, dt) { this.ik.update(s, dt); }
  living(o, s, dt) { this.keen = gait(o, s, ...this.legLen); super.living(o, s, dt); }
  update(dt, s) { super.update(dt, s); if (this.garm) swing(this, dt, s); }
  fist(S, c = [.92, .93, .96, 1], th = 1) { this.bodyR.pose(S, c, 1); if (th) THUMB.forEach((r, k) => this.J['Thumb' + k + S].rotation.set(r[0], S === 'R' ? r[1] : -r[1], S === 'R' ? r[2] : -r[2])); }
  setArmed(v) { if (this.armed === v) return; this.armed = v; this.grips?.(v); }
  skinCloth() { }
  express(dt, s) {
    this.blink -= dt; if (s.clip && !s.clip.calm) this.blink = max(this.blink, .5); if (this.blink < -.17) this.blink = 2.0 + Math.random() * 3.4; const c = s.clip, m = this.moods; const w = { ...(s.mode === 'dead' ? { close: 1, browSad: .5 } : s.mode === 'hurt' ? { close: .55, browSad: .4, browAngry: .4, mouthE: .5 } : c?.shout && s.clipT < c.dur * .55 ? m.shout || { browAngry: .9, eyeAngry: .5, mouthA: .5 } : s.armed || c ? m.fight || { browAngry: .7, eyeAngry: .4, frown: .25 } : m.calm || { smile: .3 }) };
    if (this.blink < 0) w.close = 1; this.bodyR.express(w, dt);
  }
}

/* ================= 머리와 살결 ================= */
const v3 = c => { const k = new THREE.Color(c); return `vec3(${f3(k.r)},${f3(k.g)},${f3(k.b)})`; };
// h: {root, mid, tip, shine, y: [색이 바뀌는 위, 아래]}. y0가 없으면 따로 붙인 가닥
function hairMat(map, h, y0, z0 = 0) {
  const up = y0 !== undefined, y = up ? `vR.y-${y0.toFixed(4)}` : h.ly ?? '-vU.y*.5'; return toon(h.mid, { side: DS, map, rim: 0, shade: h.shade || '.62,.58,.62', vPars: 'varying vec3 vR;', vBegin: 'vR=position;', fPars: 'varying vec3 vR;',
    fColor: `{float k=${up || map ? 'texture2D(map,vMapUv).r' : 'vn(vec2(vU.x*20.,vU.y*1.5))'},y=${y};vec3 c=mix(${v3(h.mid)},${v3(h.root)},smoothstep(.02,.22,y));c=mix(c,${v3(h.tip)},smoothstep(${f3(h.y?.[0] ?? -.10)},${f3(h.y?.[1] ?? -.45)},y+k*.06));${up ? '{float a=atan(vR.x,vR.z+.01);c*=(.80+.34*smoothstep(.25,.75,vn(vec2(a*7.,vR.y*1.5))))*(.84+.26*smoothstep(.3,.62,vn(vec2(a*17.+vR.y*2.,vR.y*2.+9.))));}' : ''}diffuseColor.rgb=c*mix(.62,1.18,smoothstep(.15,.95,k));}`,
    fOut: `{${LIGHT}vec3 up=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);float n=vn(vec2(vMapUv.x*34.,1.)),e=dot(Nn,up)+(n-.5)*.12,ring=smoothstep(.40,.50,e)*(1.-smoothstep(.56,.70,e));outgoingLight+=${v3(h.shine)}*ring*(.35+.65*shd)*smoothstep(.15,.6,vn(vec2(vMapUv.x*9.,3.)));${up ? `{vec3 q=vR-vec3(0.,${y0.toFixed(4)},${z0.toFixed(4)});float a=atan(q.x,-q.z),b=smoothstep(.0,-.06,q.z),y=q.y-.085+.030*a*a+(vn(vec2(a*15.,2.))-.5)*.016;b*=smoothstep(1.75,.9,abs(a));outgoingLight+=${v3(h.shine)}*.9*b*smoothstep(-.026,-.012,y)*(1.-smoothstep(.006,.022,y))*(.45+.55*vn(vec2(a*9.,7.)));}` : ''}}` });
}
export function face(H, o) { // o: {hair, brow, line, lash, skin, cap(머리 바탕을 머리색으로 칠해 가르마 옆이 비어 보이지 않게)}
  const B = H.bodyR, AT = H.AT, M = H.M; B.face({ hair: o.hair.mid, scalp: o.hair.root, brow: o.brow, line: o.line ?? 0x3a2028, lash: o.lash ?? 0x1e151f }); const map = B.M.hair.map; map.wrapS = map.wrapT = THREE.RepeatWrapping; const swap = (a, b) => { for (const m of B.meshes) if (m.material === a) m.material = b; b.userData = { ...b.userData, out: a.userData.out }; return b; };
  for (const k of ['face', 'skin']) { const m = toon(o.skin ?? 0xf8efed, { rim: .05, shade: '.42,.29,.27', map: B.M[k].map }); m.emissive.set(0x1c1210); M[k] = swap(B.M[k], m); }
  M.hair = swap(B.M.hair, hairMat(map, o.hair, AT.head.y, AT.head.z)); M.lock = hairMat(null, { ...o.hair, ...o.lock }); M.lock.map = map; const c = toon(o.hair.root, { rim: 0, side: DS, map: B.M.cap.map, fColor: `diffuseColor.rgb=${o.cap ? v3(o.hair.mid) + '*.85' : v3(o.hair.root) + '*.8'};` }); c.alphaTest = .4; if (B.M.cap.map) M.cap = swap(B.M.cap, c); B.M.scalp.color.set(o.cap ? o.hair.mid : o.hair.root).multiplyScalar(.75);
}
export function finish(H, ink = [.10, .10, .15]) { // 외곽선: 살은 붉은 갈색, 머리는 가늘게, 옷은 짙은 색
  seams(H); const { M, bodyR: B } = H; H.dyn.push(...B.meshes); const own = [M.face, M.skin, M.lock, M.hair]; for (const k of ['lock', 'hair']) if (M[k].userData.out) M[k].userData.out.uniforms.w.value = .0012;
  H.scene.traverse(o => { const u = o.userData.outline && o.material.uniforms; if (u?.col && !own.some(m => m.userData.out === o.material)) { u.col.value = new THREE.Color(...ink); u.w.value = min(u.w.value, .0015); } });
  for (const m of [M.face, M.skin]) if (m.userData.out) { m.userData.out.uniforms.w.value = .0011; m.userData.out.uniforms.col.value = new THREE.Color(1.5, .8, .62); }
}

/* ================= 옷감 ================= */
export const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.lineCap = g.lineJoin = 'round'; return [c, g]; }, ctex = c => { const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t; };
export const BUMP = 'float fd=0.;{vec3 n0=normal,sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx);float dt=dot(sx,r1)*faceDirection,h=fh(vH);vec3 gr=sign(dt)*((fh(vH+dFdx(vH))-h)*r1+(fh(vH+dFdy(vH))-h)*r2);normal=normalize(abs(dt)*normal-gr);fd=dot(normal-n0,normalize(vec3(-.55,.70,.30)));}';
// 자리로 만든 높이용: fh가 vec2 대신 vR을 받는다
export const BUMPR = BUMP.replaceAll('vH', 'vR');
export const CREASE = (dk = '.46,.48,.60', up = '.14') => `if(gl_FrontFacing)outgoingLight*=mix(vec3(1.),vec3(${dk}),smoothstep(-.10,-.17,fd));if(gl_FrontFacing)outgoingLight+=diffuseColor.rgb*${up}*smoothstep(.10,.24,fd);`;
const RIDGE = 'float rdg(float p,float s){float a=.5+.5*sin(p),b=.5+.5*sin(p*1.73+s);return a*a*.7+b*b*.45;}';
// 색 이름: cA 겉옷, cB 속옷, cC 띠, cD 치마·바지, tr 금은 테, cE 가죽·보조, hA 싸울 때 빛
export function dye(H, tex = {}) { const C = () => ({ value: new THREE.Color(1, 1, 1) }), U = H.hemU = { hP: { value: 1 }, rimC: C(), tr: C(), cA: C(), cB: C(), cC: C(), cD: C(), cE: C(), hA: C() }; for (const k in tex) U[k] = { value: tex[k] }; H.texPars = Object.keys(tex).map(k => `uniform sampler2D ${k};`).join('');
  H.mk = (o, e = '.45') => toon(0xffffff, { rim: 0, side: DS, shade: o.sh || '.18,.20,.27', uniforms: U, ...o, vPars: 'varying vec2 vH;' + (o.vPars || ''), vBegin: 'vH=uv;' + (o.vBegin || ''), fPars: LN + RIDGE + 'uniform float hP;uniform vec3 rimC,tr,cA,cB,cC,cD,cE,hA;varying vec2 vH;' + H.texPars + (o.fPars || ''), fOut: (o.fOut || '') + edge(e) }); H.edges = []; return U; }
export function gear(H, w, a) { const u = H.hemU; u.rimC.value.set(w.mid).lerp(new THREE.Color(1, 1, 1), .2); u.hA.value.set(w.mid); u.tr.value.set(a.trim); u.cA.value.set(a.robe); u.cB.value.set(a.inner); u.cC.value.set(a.sash); u.cD.value.set(a.pants ?? a.under ?? a.robe); u.cE.value.set(a.leather ?? a.sash); const M = H.M; M.metal?.color.set(a.trim); M.blade.color.set(w.blade); M.blade.emissive.set(w.mid); M.gem?.color.set(w.mid); M.gem?.emissive.set(w.mid).multiplyScalar(.4); }
export const blades = () => new THREE.MeshStandardMaterial({ metalness: .6, roughness: .22, emissiveIntensity: .12, side: DS });
// 외날 도검: 칼등은 어둡고 날은 희게, 물결 담금질 자국과 비스듬한 반사광 두 줄. uv.x가 칼등 0에서 날 1, uv.y가 길이
export const forged = (steel = 0x7a727a, edge = .74) => { const m = blades(); m.onBeforeCompile = s => { s.vertexShader = 'varying vec2 vB;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvB=uv;'); s.fragmentShader = 'varying vec2 vB;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
{vec3 st=${v3(steel)},k=diffuseColor.rgb;float w=.030*sin(vB.y*46.)+.012*sin(vB.y*81.+1.3),e=smoothstep(${f3(edge - .015)},${f3(edge + .015)},vB.x+w),b=1.-smoothstep(.20,.24,vB.x);diffuseColor.rgb=mix(mix(st,k,.34)*(.80+.35*vB.x),k*.30+vec3(.62),e);diffuseColor.rgb=mix(diffuseColor.rgb,st*.30,b);
float d=vB.y-vB.x*.13,g=smoothstep(.050,.044,abs(d-.40))+smoothstep(.014,.010,abs(d-.49));diffuseColor.rgb+=vec3(.34)*g*(1.-b);}`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n{float e=smoothstep(.70,.95,vB.x);float d=vB.y-vB.x*.13,g=smoothstep(.050,.044,abs(d-.40))+smoothstep(.014,.010,abs(d-.49));totalEmissiveRadiance=totalEmissiveRadiance*(.05+.25*e)+vec3(.34,.33,.34)*smoothstep(${f3(edge - .015)},${f3(edge + .015)},vB.x+.030*sin(vB.y*46.)+.012*sin(vB.y*81.+1.3))+vec3(.17)*g*smoothstep(.20,.24,vB.x);}`).replace('#include <metalnessmap_fragment>', 'float metalnessFactor=metalness*.4;'); }; m.customProgramCacheKey = () => 'forged' + steel + edge; return m; };
export const REST3 = { vPars: 'varying vec3 vR;attribute vec3 aO;', vBegin: 'vR=aO;', fPars: 'varying vec3 vR;' };
// 저고리 주름: 허리에서 퍼지고, 겨드랑이로 모이고, 팔꿈치에 몰린다
export const FOLDS = (AT, W, k = 1) => { const N = AT.neck.y; return `float fh(vec3 vR){float x=abs(vR.x),y=vR.y,sl=smoothstep(${f3(AT.shL.x)},${f3(AT.shL.x + .05)},x),a=atan(vR.x,vR.z),e=x-${f3(AT.elL.x)},w=atan(vR.z,y-${f3(AT.elL.y)});return ${k.toFixed(2)}*mix(.022*rdg(a*9.+y*14.*sign(vR.x)+sin(y*21.),.7)*smoothstep(${f3(W + .20)},${f3(W + .03)},y)+.018*rdg((x*.8+y)*46.,.9)*smoothstep(.05,.10,x)*smoothstep(${f3(N - .19)},${f3(N - .10)},y),.016*rdg(e*62.+1.8*sin(w+.4),1.7)*(.25+exp(-e*e/.006)),sl);}`; };

/* 몸판을 부풀려 만든 저고리와, 그 위에 묻히지 않게 얹는 띠 */
export function tunic(H, puff, drop, mat, name = 'robe') {
  const { bodyR: B, AT } = H, WR = AT.wrL.x; let g = cut(H.mdl.geometry(name), drop); g.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from({ length: g.attributes.normal.count * 3 }, (_, i) => g.attributes.normal.getComponent((i / 3) | 0, i % 3)), 3)); g = split(g);
  const p = g.attributes.position, n = g.attributes.normal; g.setAttribute('aO', new THREE.BufferAttribute(Float32Array.from(p.array), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(p.count * 2), 2));
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), o = puff(abs(x), y, z, x); p.setXYZ(i, clamp(x + n.getX(i) * o, -WR, WR), y + n.getY(i) * o, z + n.getZ(i) * o); } weld(g); return B.add(g, mat, true, true);
}
// 몸 표면 찾기. body.js의 surfaceOf와 같은 답을 내지만, 가로로만 쏘므로 높이 칸마다 걸치는 삼각형만 본다
export function skinAt(geo, REST) {
  const P = geo.attributes.position.array, I = geo.index.array, H = .004, B = new Map(), spine = ['hips', 'spine', 'chest', 'upper', 'neck'].map(n => REST[n]);
  for (let t = 0; t < I.length; t += 3) { const a = P[I[t] * 3 + 1], b = P[I[t + 1] * 3 + 1], c = P[I[t + 2] * 3 + 1]; for (let k = Math.floor(Math.min(a, b, c) / H), e = Math.floor(Math.max(a, b, c) / H); k <= e; k++) { const L = B.get(k); L ? L.push(t) : B.set(k, [t]); } }
  return (y, a, off = 0) => { let i = 0; while (i < 3 && y > spine[i + 1].y) i++; const A = spine[i], C = spine[i + 1], z = A.z + (C.z - A.z) * max(0, Math.min(1, (y - A.y) / (C.y - A.y))), dx = sin(a), dz = cos(a); let best = Infinity;
    for (const t of B.get(Math.floor(y / H)) || []) { const q = []; for (let e = 0; e < 3; e++) { const u = I[t + e] * 3, v = I[t + (e + 1) % 3] * 3, y0 = P[u + 1], y1 = P[v + 1]; if ((y0 > y) !== (y1 > y)) { const k = (y - y0) / (y1 - y0); q.push(P[u] + (P[v] - P[u]) * k, P[u + 2] + (P[v + 2] - P[u + 2]) * k - z); } }
      if (q.length < 4) continue; const s0 = q[0] * dz - q[1] * dx, s1 = q[2] * dz - q[3] * dx; if ((s0 > 0) === (s1 > 0)) continue; const k = s0 / (s0 - s1), d = (q[0] + (q[2] - q[0]) * k) * dx + (q[1] + (q[3] - q[1]) * k) * dz; if (d >= 0 && d < best) best = d; }
    const r = Math.min(best < Infinity ? best : .05, .19) + off; return V(dx * r, y, z + dz * r); };
}
export function bands(H, over, W) { // over: 얹을 저고리 메시
  const { bodyR: B, AT } = H, base = H.mdl.geometry('robe'), at = H.at ||= skinAt(H.mdl.geometry('robe'), AT), L = [], p = over.geometry.attributes.position, n = over.geometry.attributes.normal; for (let i = 0; i < p.count; i++) if (p.getY(i) > W - .05 && abs(p.getX(i)) < .19) L.push(p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i));
  const near = (x, y, z, C) => { let b = 9, k = 0; if (!C) { C = []; for (let i = 0; i < L.length; i += 6) if ((L[i] - x) ** 2 + (L[i + 1] - y) ** 2 + (L[i + 2] - z) ** 2 < .0025) C.push(i); return C; } for (const i of C) { const d = (L[i] - x) ** 2 + (L[i + 1] - y) ** 2 + (L[i + 2] - z) ** 2; if (d < b) { b = d; k = i; } } return b > 8 ? [1, 0, 0, 0] : [(x - L[k]) * L[k + 3] + (y - L[k + 1]) * L[k + 4] + (z - L[k + 2]) * L[k + 5], L[k + 3], L[k + 4], L[k + 5]]; };
  const lift = (sw, h) => { const { n, seg, pos } = sw, q = seg + 1, up = Array.from({ length: q }, () => []); for (let i = 0; i < n; i++) for (let j = 0, C = near(...pos.slice(i * q * 3 + 6, i * q * 3 + 9)); j < q; j++) { const k = (i * q + j) * 3, [d, x, y, z] = near(pos[k], pos[k + 1], pos[k + 2], C), l = max(0, h + .0034 * (1 + sin(j / seg * PI * 2)) - d); up[j].push([x * l, y * l, z * l]); }
    for (let i = 0; i < n; i++) for (let j = 0; j < q; j++) for (let c = 0; c < 3; c++) { let t = 0, w = 0; for (let e = -6; e <= 6; e++) { const u = up[j][i + e]; if (u) { const g = 7 - abs(e); t += u[c] * g; w += g; } } pos[(i * q + j) * 3 + c] += t / w; } sw.geo.computeVertexNormals(); return sw.geo; };
  const melt = (geo, q) => { const I = geo.attributes.skinIndex.array, B0 = geo.attributes.skinWeight.array, w = new Float32Array(B0.length), n = w.length / 4 / q, A = I.slice(); for (let i = 0; i < n; i++) for (let j = 0; j < q; j++) { const m = new Map(); for (let e = -8; e <= 8; e += 2) for (let d = -2; d <= 2; d += 2) { if (i + e < 0 || i + e >= n) continue; const k = ((i + e) * q + (j + d + q - 1) % (q - 1)) * 4; for (let c = 0; c < 4; c++) if (B0[k + c]) m.set(A[k + c], (m.get(A[k + c]) || 0) + B0[k + c] * (9 - abs(e))); }
    const t = [...m].sort((a, b) => b[1] - a[1]).slice(0, 4), z = t.reduce((a, b) => a + b[1], 0), k = (i * q + j) * 4; for (let c = 0; c < 4; c++) { I[k + c] = t[c]?.[0] ?? 0; w[k + c] = (t[c]?.[1] ?? 0) / z; } } geo.setAttribute('skinWeight', new THREE.BufferAttribute(w, 4)); return geo; };
  return { at,
    // path [[높이, 각도], ...], w 너비, h 옷에서 뜨는 높이, k 각도 부호, s0 시작·끝을 가늘게
    strip(path, w, h, mat, { k = 1, n = 72, t = .0042, seg = 10, wf = null, lie = 1 } = {}) { const c = new THREE.CatmullRomCurve3(path.map(([y, a]) => at(y, a * k, .010 + h))).getPoints(n), N = AT.neck.y; return B.add(melt(B.attach(lift(new Sweep(c.length, seg).fill(c, wf ? u => w * wf(u) : () => w, () => t, i => V(c[i].x, .012 + .085 * lie * smooth(N - .085, N - .015, c[i].y), c[i].z - .005).normalize()), h), base), seg + 1), mat); },
    ring(y, w, t, off, mat, tilt = 0, ph = .6) { return B.add(B.attach(band(at, Array.from({ length: 33 }, (_, i) => { const a = i / 32 * PI * 2 + PI; return [y + cos(a - ph) * tilt, a]; }), w, t, off, 96, -1), base), mat); },
    pin(y, a, off, bone) { const q = at(y, a, off), g = new THREE.Group(); g.position.copy(q).sub(AT[bone]); g.rotation.y = a; H.J[bone].add(g); return g; } };
}
export const CROSS = (N, W) => [[N + .012, 2.7], [N + .012, 2.0], [N + .004, 1.35], [N - .028, .74], [N - .082, .30], [N - .145, -.10], [N - .215, -.58], [W + .01, -1.2]]; // 여미는 깃의 길

/* 허리에 매달린 두 겹 치마. inner: {hem, fx, fz, wave, mat} 닫힌 통, outer: {a0(t), a1(t), hem(a), fx, fz, wave, mat, slit} 열린 폭 */
const IC = 64, IR = 19, OC = 61, OR = 22, GB = 'vec3 gP,gN;garment(gP,gN);transformed=gP;vNormal=normalize(normalMatrix*gN);transformedNormal=vNormal;';
export const LAY = { vPars: GLSL_GARMENT + '\n', vBegin: GB };
export function skirts(H, scene, W, inner, outer) {
  const { AT, J } = H, at = H.at ||= skinAt(H.mdl.geometry('robe'), AT), Y0 = AT.hips.y - .02;
  const shape = (y, a, off, fx, fz, hem) => { const s = clamp((Y0 - y) / (Y0 - hem)), c = smooth(Y0 - .01, Y0 + .06, y), ex = (.168 + off) + (fx - .168) * pow(s, .85), ez = (.112 + off) + (fz - .112) * pow(s, .8), p = V(sin(a) * ex, y, .004 + cos(a) * ez); return c > 0 ? p.lerp(at(min(y, W), a, off), c) : p; };
  const A = new Float32Array(IR * IC * 3), B = new Float32Array(OR * OC * 3), hi = inner.hem;
  for (let r = 0; r < IR; r++) for (let c = 0; c < IC; c++) { const t = r / (IR - 1), a = c / IC * PI * 2 - PI, he = typeof hi === 'function' ? hi(a) : hi, p = shape(lerp(W, he, t), a, (inner.off ?? .006) + (inner.wave ?? .006) * sin(a * 9) * t, inner.fx, inner.fz, min(he, .4)); A.set([p.x, p.y, p.z], (r * IC + c) * 3); }
  for (let r = 0; r < OR; r++) for (let c = 0; c < OC; c++) { const t = r / (OR - 1), u = c / (OC - 1), a = lerp(outer.a0(t), outer.a1(t), u), h = outer.hem(a), y = lerp(outer.top ?? W, h, t), p = shape(y, a, (outer.off ?? .030) + (outer.wave ?? .007) * sin(a * 9) * t, outer.fx, outer.fz, min(h, .4)); B.set([p.x, p.y, p.z], (r * OC + c) * 3); }
  const sb = new Sheet(B, OR, OC, false, { shape: 90, damp: 5, vmax: 4.5, be: .30, sh: .35, pl: 1.15, fold: .5, ...outer.o });
  if (outer.slit) { // 트임: 그 열을 건너는 실을 끊는다. 보이는 틈은 셰이더에서 삼각으로 벌린다
    const cs = outer.slit.map(([u]) => u * (OC - 1)), keep = []; for (let i = 0; i < sb.la.length; i++) { const a = sb.la[i], b = sb.lb[i], r = max(a / OC | 0, b / OC | 0) / (OR - 1); if (!outer.slit.some(([, v0], k) => r > v0 && (a % OC < cs[k]) !== (b % OC < cs[k]))) keep.push(i); } for (const n of ['la', 'lb', 'll', 'lk', 'lm']) sb[n] = sb[n].constructor.from(keep, i => sb[n][i]);
  }
  const G = H.garm = new Garment(new Sheet(A, IR, IC, true, { fold: .25, ...inner.o }), sb), L = H.lay = new Drape(G);
  L.fine = k => { const s = k ? G.b : G.a, nu = (s.C - (k ? 1 : 0)) * 4, nv = (s.R - 1) * 4, n = (nu + 1) * (nv + 1), uv = new Float32Array(n * 2), gu = new Float32Array(n * 3), gn = new Float32Array(n * 3), I = []; for (let r = 0; r <= nv; r++) for (let c = 0; c <= nu; c++) { const i = r * (nu + 1) + c, u = c / nu, v = r / nv; uv.set([u, v], i * 2); gu.set([min(u * (k ? s.C - 1 : s.C), (k ? s.C - 1 : s.C) - .001), min(v * (s.R - 1), s.R - 1.001), L.base[k]], i * 3); gn[i * 3 + 2] = 1; if (r < nv && c < nu) I.push(i, i + nu + 1, i + 1, i + 1, i + nu + 1, i + nu + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(gn, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('gu', new THREE.BufferAttribute(gu, 3)); g.setAttribute('go', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('gn', new THREE.BufferAttribute(gn, 3)); g.setIndex(I); return g; };
  H.hemU.gTex = L.u; H.garMesh = [];
  [inner, outer].forEach((o, k) => { const mat = o.mat; mat.userData.gar = 1; const m = mesh(L.fine(k), mat, scene), g2 = m.children[0].material, hole = o.hole ? `varying vec2 vH;` : ''; m.frustumCulled = false; Object.assign(g2.uniforms, { gTex: L.u }); g2.uniforms.w.value = .0013; g2.vertexShader = LAY.vPars + hole + g2.vertexShader.replace('#include <skinning_vertex>', `vec3 gP,gN;garment(gP,gN);transformed=gP;objectNormal=gN;${hole ? 'vH=uv;' : ''}`); if (hole) g2.fragmentShader = hole + g2.fragmentShader.replace('void main(){', `void main(){${o.hole}`);
    const d = m.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: DS }); d.onBeforeCompile = s => { s.uniforms.gTex = L.u; s.vertexShader = LAY.vPars + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvec3 gP,gN;garment(gP,gN);transformed=gP;'); }; H.garMesh.push(m); });
  { const q = new THREE.BufferGeometry(), s = G.b, I = []; for (let r = 0; r < s.R - 1; r++) for (let c = 0; c < s.C - 1; c++) { const i = r * s.C + c; I.push(i, i + s.C, i + 1, i + 1, i + s.C, i + s.C + 1); } q.setAttribute('position', new THREE.BufferAttribute(s.x, 3)); q.setAttribute('normal', new THREE.BufferAttribute(s.nm, 3)); q.setIndex(I); const o = H.shade2 = new THREE.Mesh(q); o.updateMatrixWorld(); H.dyn.push(o); }
  H.tails = [];
}
export const tail = (H, scene, c, l, w, mat, th = 0) => { const sw = new Sweep(36, 8), o = mesh(sw.geo, mat, scene); o.frustumCulled = false; H.dyn.push(o); H.tails.push({ c, l, w, th, sw, P: Array.from({ length: 12 }, () => V()), N: Array.from({ length: 12 }, () => V()) }); }; // 겉자락 위에 얹혀 흐르는 띠
export function hang(H, c) { const over = H.over ||= [0, 1].map(() => ({ a: V(), b: V(), r: .125 })), step = c.step; c.step = (h, t, caps, wind) => { over.forEach((o, i) => { const l = H.caps.legs[i * 2]; o.a.copy(l.a); o.b.copy(l.b); }); step.call(c, h, t, [...caps, ...over], wind); }; H.chains.push(c); return c; } // 허벅지 바깥에 늘어지는 것

/* ================= 소매·토시·소품 ================= */
// 반장갑: 손 살갗을 그대로 부풀려 손목부터 손가락 첫 마디까지 덮는다. 손가락과 함께 굽는다
export function glove(H, color, { from = .090, tip = .016, puff = .0016 } = {}) {
  const R = H.mdl.REST, W = H.AT.wrL.x, K = R.Index0L.x + tip, A = R.Thumb1L, D = R.Thumb2L.clone().sub(A).normalize(), th = (x, z) => (x - A.x) * D.x + (z - A.z) * D.z, zi = R.Index0L.z + .010;
  const g = cut(H.mdl.geometry('skin'), (x, y, z) => { x = Math.abs(x); return x < W - from || (z > zi && th(x, z) > .010) || (z <= zi + .012 && x > K + .002) || (y < R.wrL.y - .006 && x > R.Index0L.x - .026 && z > R.Index0L.z - .016); }), p = g.attributes.position, n = g.attributes.normal; g.setAttribute('aO', new THREE.BufferAttribute(Float32Array.from(p.array), 3)); for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + n.getX(i) * puff, p.getY(i) + n.getY(i) * puff, p.getZ(i) + n.getZ(i) * puff);
  H.M.glove = H.mk({ ...REST3, side: THREE.FrontSide, fColor: `{float x=abs(vR.x),t=(x-${f3(A.x)})*${f3(D.x)}+(vR.z-${f3(A.z)})*${f3(D.z)},e=vR.z>${f3(zi)}&&x<${f3(K)}&&t>-.03?-t:${f3(K)}-x;if(e<0.||vR.y<${f3(R.wrL.y - .008)}&&x>${f3(R.Index0L.x - .024)}&&vR.z>${f3(R.Index0L.z - .014)})discard;${color}diffuseColor.rgb=mix(diffuseColor.rgb,tr*.9,step(e,.0022));}`, fOut: leatherO('vec2(vR.x+vR.y,vR.z)*3.', .4) }); H.bodyR.add(g, H.M.glove, true, true);
}
// 머리에서 늘어진 가닥이 얼굴 앞으로 못 나오게 옆(x)과 앞(z)을 막는다
export function veil(H, c, x, z) { const h = H.J.head, step = c.step, sg = Math.sign(x), v = V(); c.step = (dt, t, caps, w) => { step.call(c, dt, t, caps, w); for (let i = 1; i < c.p.length; i++) { h.worldToLocal(v.copy(c.p[i])); if (v.y < -.17) continue; const a = v.z > z, b = v.z > -.05 && v.x * sg < x * sg; if (a) v.z = z; if (b) v.x = x; if (a || b) c.p[i].copy(h.localToWorld(v)); } }; return c; }
// 손가락 사이 골과 마디 주름. 멀리서도 네 손가락이 갈라져 보이게 살갗 위에 옅게 얹는다
function seams(H) {
  const R = H.mdl.REST, L = ['Index', 'Middle', 'Ring', 'Little'], g = cut(H.mdl.geometry('skin'), x => Math.abs(x) < R.Index0L.x - .004), p = g.attributes.position, n = g.attributes.normal; g.setAttribute('aO', new THREE.BufferAttribute(Float32Array.from(p.array), 3)); for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + n.getX(i) * .0021, p.getY(i) + n.getY(i) * .0021, p.getZ(i) + n.getZ(i) * .0021);
  const at = f => { const a = R[f + '0L'], b = R[f + '1L']; return `(${f3(a.z)}+(x-${f3(a.x)})*${f3((b.z - a.z) / (b.x - a.x))})`; }, gap = L.slice(1).map((f, i) => `a=max(a,smoothstep(.0022,.0006,abs(vR.z-.5*(${at(L[i])}+${at(f)}))));`).join(''), kn = L.map((f, i) => `if(${i ? `vR.z<.5*(${at(L[i - 1])}+${at(f)})` : `vR.z<${at(f)}+.011`}){j=${f3(R[f + '1L'].x)};k=${f3((R[f + '2L'] || R[f + '1L']).x)};}`).join('');
  const m = H.mk({ ...REST3, side: THREE.FrontSide, fColor: `{float x=abs(vR.x),a=0.,j=9.,k=9.;if(vR.z>${at('Index')}+.004)discard;${gap}a*=smoothstep(${f3(R.Index0L.x + .014)},${f3(R.Index0L.x + .026)},x);${kn}a=max(a,.45*max(smoothstep(.0020,.0006,abs(x-j)),smoothstep(.0020,.0006,abs(x-k))));if(a<.02)discard;diffuseColor.rgb=vec3(.20,.075,.05);diffuseColor.a=a*.65;}` }); m.transparent = true; m.depthWrite = false; H.bodyR.add(g, m, false).castShadow = false;
}
// 묶은 머리: 앞(z)으로 넘어오지 못하고, 뿌리에서 멀수록 처져 막대처럼 뻗지 않는다
export function tame(H, c, z, droop) { const h = H.J.head, step = c.step, v = V(), d = V(); c.step = (dt, t, caps, w) => { step.call(c, dt, t, caps, w); const p = c.p; for (let i = 1; i < p.length; i++) { const l = i * c.seg, top = p[0].y + .012 - droop * l * l; d.subVectors(p[i], p[i - 1]).setLength(c.seg); p[i].copy(p[i - 1]).add(d); if (p[i].y > top) p[i].y = top; h.worldToLocal(v.copy(p[i])); if (v.z > z && v.y > -.12) { v.z = z; p[i].copy(h.localToWorld(v)); } } }; return c; }
export const wrapY = AT => -(AT.wrL.x - AT.elL.x); // 팔꿈치에서 손목까지
// 손목은 팔꿈치 바로 아래가 아니라 2cm쯤 앞에 있고 단면도 앞뒤로 길다. 토시와 고리를 그 축과 단면에 맞춘다
const onArm = (H, g, y0) => { const p = g.attributes.position, w = H.J.wrL.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setZ(i, p.getZ(i) * lerp(1.34, 1.12, smooth(-.012, .035, y - y0)) + w.z * clamp(y / w.y, 0, 1.1)); } g.computeVertexNormals(); return g; };
export function brace(H, S, mat, trim, prof, rings = []) { const el = H.J['el' + S], y = wrapY(H.AT) + .008; mesh(onArm(H, lathe(prof.map(([r, d]) => [r, y + d]), 1, 40), y), mat, el); for (const [d, r, t] of rings) mesh(onArm(H, new THREE.TorusGeometry(r, t, 8, 40).rotateX(PI / 2).translate(0, y + d, 0), y), trim, el); return y; }
export function wide(H, S, dt, { from = -.045, r = [.036, .048, .018], h = .24, h0 = .38, wrist = .010, swingK = .08 } = {}) { // 넓은 소매 한쪽을 이번 프레임의 팔에 맞춘다
  const J = H.J, A = H.arm[S], sh = J['sh' + S], el = J['el' + S], wr = J['wr' + S], p = A.pts ||= Array.from({ length: 6 }, () => V()), v = TA, w = TB; sh.localToWorld(p[0].set(0, from, 0)); sh.localToWorld(p[1].set(0, from - .035, 0)); sh.localToWorld(p[2].set(0, min(-.130, from - .08), 0)); el.localToWorld(p[3].set(0, 0, 0)); el.localToWorld(p[4].set(0, -.105, 0)); wr.localToWorld(p[5].set(0, wrist, 0));
  { const b = clamp((.75 - v.subVectors(p[3], p[2]).normalize().dot(w.subVectors(p[4], p[3]).normalize())) * 1.1, 0, .75); if (b > 0) p[3].lerp(v.addVectors(p[2], p[4]).multiplyScalar(.5), b * .5); }
  if (A.last && dt > 0) { v.subVectors(p[5], A.last).multiplyScalar(-swingK / dt); if (v.length() > .8) v.setLength(.8); v.y -= 1; A.g.lerp(v, 1 - Math.exp(-9 * dt)); } (A.last ||= V()).copy(p[5]);
  A.fill(p, u => lerp(r[0], r[1], smooth(0, .22, u)) + r[2] * smooth(.45, 1, u), u => pow(smooth(h0, 1, u), 1.3) * h, v.set(0, 0, -1).transformDirection(el.matrixWorld), .05);
}
const TA = V(), TB = V();
export const sleeves = (H, scene, mat, S = ['R', 'L']) => { H.arm = {}; for (const s of S) { H.arm[s] = new Limb(scene, mat, 34, 34); H.dyn.push(H.arm[s].mesh); } };
// 칼날: rows = u → [z, 등, 골, 날, 두께]. 등·골·날은 x, 두께는 y
export function bladeGeo(n, row) {
  const p = [], uv = [], idx = []; for (let i = 0; i <= n; i++) { const [z, b, m, e, h, y = 0] = row(i / n), c = (m - b) / (e - b || 1); uv.push(0, i / n, c, i / n, 1, i / n, c, i / n); p.push(b, y, z, m, y + h, z, e, y, z, m, y - h, z); if (i < n) for (let k = 0; k < 4; k++) { const a = i * 4 + k, c = i * 4 + (k + 1) % 4; idx.push(a, a + 4, c, c, a + 4, c + 4); } }
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g = g.toNonIndexed(); g.computeVertexNormals(); return g;
}
export const rod = (prof, sz = 1, seg = 18) => lathe(prof, sz, seg).rotateX(PI / 2); // +Z로 누운 회전체. prof의 y가 z가 된다
export const tuft = (scene, anchor, at, len, w, mat, o = {}) => new Chain(scene, anchor, at, 8, len, w, w, mat, { stiff: .05, g: 13, air: .7, wf: u => u < .14 ? .4 : u < .24 ? 1.5 : 1.1 + u * .7 - (u > .94 ? (u - .94) * 9 : 0), ...o }); // 술
export { LN, LIGHT, silkO, edge, leatherC, leatherO, cut, split, weld, DS, f3 };

// 털: 관 하나에 끝이 뾰족한 털 뭉치를 촘촘히 심는다. pts 중심선, R 굵기, out(i) 바깥 방향
export function furGeo(pts, R, n, len, out, seed = 3, closed = false) {
  let q = seed; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647, cv = new THREE.CatmullRomCurve3(pts, closed), L = 64, pos = [], nor = [], uv = [], idx = [], T = V(), A = V(), B = V(), C = V(), D = V();
  const f = u => { cv.getPoint(u, C); cv.getTangent(u, T); A.copy(out(u)).addScaledVector(T, -out(u).dot(T)).normalize(); B.crossVectors(T, A); };
  for (let i = 0; i <= L; i++) { f(i / L); for (let j = 0; j <= 10; j++) { const a = j / 10 * PI * 2, w = R * .8; D.copy(A).multiplyScalar(cos(a)).addScaledVector(B, sin(a)); pos.push(C.x + D.x * w, C.y + D.y * w, C.z + D.z * w); nor.push(D.x, D.y, D.z); uv.push(0, .1); if (i < L && j < 10) { const k = i * 11 + j; idx.push(k, k + 11, k + 1, k + 1, k + 11, k + 12); } } }
  for (let i = 0; i < n; i++) { f(rnd()); const a = (rnd() - .5) * PI * 1.7, l = len * (.6 + .7 * rnd()), w = R * (.26 + .16 * rnd()); D.copy(A).multiplyScalar(cos(a)).addScaledVector(B, sin(a)); const base = pos.length / 3, S1 = V().crossVectors(D, T).normalize(), tipv = V().copy(D).multiplyScalar(R * .7 + l).addScaledVector(T, (rnd() - .5) * l * 1.3).add(V(0, -l * .45, 0)).add(C), ro = V().copy(D).multiplyScalar(R * .55).add(C);
    for (const [x, y] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) { const v = V().copy(ro).addScaledVector(S1, x * w).addScaledVector(T, y * w); pos.push(v.x, v.y, v.z); nor.push(D.x, D.y, D.z); uv.push(rnd(), .1); } pos.push(tipv.x, tipv.y, tipv.z); nor.push(D.x, D.y, D.z); uv.push(rnd(), 1); for (let k = 0; k < 4; k++) idx.push(base + k, base + (k + 1) % 4, base + 4); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}
export const furMat = (H, col) => H.mk({ sh: '.30,.33,.42', fColor: `diffuseColor.rgb=${col}*mix(.62,1.08,smoothstep(0.,.8,vH.y));`, fOut: `{${LIGHT}outgoingLight+=vec3(.10,.12,.16)*pow(1.-abs(dot(Nn,Vv)),2.)*.8;}` }, '.2');
// 다리와 장화: 무릎 아래는 가죽 장화, 위는 바지. sole 밑창 색
export function legwear(H, { top = .035, trim = 1, puff = 0 } = {}) {
  const { M, AT, J } = H;
  M.leg = H.mk({ ...REST3, side: THREE.FrontSide, fColor: `{float a=atan(vR.x-sign(vR.x)*${f3(AT.anL.x)},vR.z+.02),d=vR.y-${f3(AT.knL.y - top)}-.035*cos(a);diffuseColor.rgb=d>0.?cD:cE*(1.-.10*step(.5,fract(vR.y*26.+.06*cos(a))));diffuseColor.rgb=mix(diffuseColor.rgb,tr,max(ln(d+.006,.003),ln(d+.022,.0012))*${f3(trim)});}`, fOut: leatherO('vec2(vR.x+vR.z,vR.y)', .35) });
  M.boot = H.mk({ side: THREE.FrontSide, fColor: `diffuseColor.rgb=cE;${leatherC('vH*.3')}{float t=vH.x-.68-.08*sin(vH.y*9.);diffuseColor.rgb=mix(diffuseColor.rgb,tr,ln(t,.008)*${f3(trim)});if(t>0.&&vH.y<.6)diffuseColor.rgb=mix(diffuseColor.rgb,tr*.75,.8*${f3(trim)});if(vH.y<.1)diffuseColor.rgb=cE*.35;}`, fOut: leatherO('vH*.3', .5) });
  const g = H.mdl.geometry('legs'), o = new THREE.BufferAttribute(Float32Array.from(g.attributes.position.array), 3); g.setAttribute('aO', o); if (puff) { const p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { const k = puff * (typeof puff === 'number' ? smooth(AT.knL.y - .09, AT.knL.y + .02, p.getY(i)) * (1 - .8 * smooth(AT.knL.y + .16, AT.hpL.y - .06, p.getY(i))) : 1); p.setXYZ(i, p.getX(i) + n.getX(i) * k, p.getY(i), p.getZ(i) + n.getZ(i) * k); } }
  H.bodyR.add(g, M.leg, true, true); for (const [S, x] of [['R', -1], ['L', 1]]) mesh(bootGeo(AT, x), M.boot, J['an' + S]);
}
// 묶은 머리 다발: 첫 가닥을 따라 나머지가 한 덩어리로 흐른다
export function mane(H, scene, at, { n = 8, len = .6, w = .030, t = .012, dir = [0, -.7, -.7], spread = .035, fan = .3, g = 13, taper = .9, mat, seg = 13, o = {} } = {}) {
  const L = []; for (let i = 0; i < n; i++) { const a = i ? i * 2.4 : 0, r = i ? Math.sqrt(i / n) : 0, x = cos(a) * r, y = sin(a) * r, c = new Chain(scene, H.J.head, [at[0] + x * spread, at[1] + y * spread * .5, at[2] - y * spread * .4], seg, len * (1 - .26 * r * (.6 + .4 * sin(i * 3.1))), w * (1 - .3 * r), t, mat || H.M.lock, { soft: .3, rise: .015, lead: L[0], dir: [dir[0] + x * fan, dir[1], dir[2] + y * fan * .4], stiff: .4, g, air: .9, wf: u => (.55 + .75 * smooth(0, .28, u)) * pow(max(0, 1 - u), taper) + .02, ...o }); L.push(c); H.chains.push(c); } return L;
}
// 가르마에서 관자놀이로 넘긴 가는 옆머리. 가르마 옆 머리선의 어두운 톱니를 덮는다
export const sweptBang = (H, hair) => { const m = hairMat(null, { ...hair, ly: '.09', shine: 0 }); m.map = H.M.lock.map; for (let k = 0; k < 6; k++) mesh(sweepGeo([[.006 + k * .003, .186 - k * .002, .040 + k * .002], [.024 + k * .005, .172 - k * .003, .074 - k * .002], [.045 + k * .005, .146 - k * .003, .086 - k * .004], [.063 + k * .004, .112 - k * .001, .080 - k * .006], [.076 + k * .002, .070 + k * .004, .060 - k * .008], [.081 + k * .001, .020 + k * .012, .038 - k * .008]], .0085, .0032, i => V(.6, .3, 1), 36, 8, u => (.45 + .65 * sin(PI * min(1, u * .8 + .12))) * pow(1 - u, .4) + .02), m, H.J.head); };
// 저고리 바탕 재질. color는 diffuseColor를 고치는 GLSL(x = |vR.x|, y = 목에서 잰 높이, WR 손목까지)
export const robe = (H, W, color, { folds = .8, sheen = '.6', pars = '' } = {}) => { const N = H.AT.neck.y; return H.mk({ ...REST3, fPars: REST3.fPars + 'float sv=0.;' + pars + FOLDS(H.AT, W, folds), fNormal: BUMPR, fColor: `{float x=abs(vR.x),y=vR.y-${f3(N)},sh=${f3(H.AT.shL.x)},c=x-${f3(H.AT.wrL.x)};if(y>.004&&x<.07)discard;${color}if(!gl_FrontFacing)diffuseColor.rgb*=.5;}`, fOut: `${CREASE()}${silkO(sheen)}outgoingLight+=tr*sv*.12;` }); };
// 허리에서 부풀고 소매가 조금 넓은 몸판
export const blouse = (AT, W, { base = .007, waist = .007, arm = .006 } = {}) => (x, y) => { const sl = smooth(AT.shL.x, AT.shL.x + .05, x), bl = smooth(W - .01, W + .035, y) * (1 - smooth(W + .05, W + .15, y)); return base + waist * bl * (1 - sl) + sl * arm * smooth(AT.elL.x - .1, AT.elL.x + .02, x) * (1 - smooth(AT.wrL.x - .16, AT.wrL.x - .11, x)); };
