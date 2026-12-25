// 묵란: 먹빛과 청록 비단을 두른 정보상. 쇠부채와 은실을 쓴다. 얼굴·몸은 model/mukran, 옷은 inkrobe.js, 동작은 fan.js, 기술은 thread.js
import * as THREE from 'three';
import * as DATA from '../model/mukran/mukran.js';
import { V, sin, cos, PI, max, min, abs, pow, lerp, clamp, smooth, damp, toon, mesh, lathe, sweepGeo, merge } from './util.js';
import { loadModel } from './body.js';
import { Hero, Chain, Skirt } from './hero.js';
import { sheet, sweep } from './byeokha.js';
import { PipeIK } from './kiseru.js';
import { makeFan, fanTip, fanOpen, FAN_CLIPS, FAN_IK } from './fan.js';
import { gait } from './gait.js';
import { LIGHT, DS, f3 } from './cloth.js';
import { wearInk, swing } from './inkrobe.js';

/* ---------- 머리: 앞은 가르마에서 비스듬히 흘러내리고, 위쪽 절반만 틀어 올려 은비녀로 꽂는다. 나머지는 허리까지 곧게 늘어뜨린다 ---------- */
const KNOT = V(0, .112, -.112);
function crownHair() {
  const L = []; let id = 1; const add = (a, b, y, o = {}) => L.push(sheet(a, b, y, { id: id++ % 90, ...o }));
  L.push(sweep(-1, 1, { off: .0065, t: 0, id: 0, tie: KNOT })); // 틀어 올린 밑면
  const cut = [0, .10, .19, .30, .39, .50, .60]; for (const s of [-1, 1]) for (let i = 0; i < cut.length - 1; i++) L.push(sweep(s > 0 ? cut[i] : -cut[i + 1], s > 0 ? cut[i + 1] : -cut[i], { id: id++, up: [.0010, 0, .0016][i % 3], tie: KNOT }));
  // 뒷머리: 두상에 붙어 목덜미까지 내려오는 곧은 다발들 (그 아래는 흔들리는 긴 머리가 잇는다)
  const n = 11; for (let i = 0; i < n; i++) { const a = lerp(1.42, PI * 2 - 1.42, i / n), b = lerp(1.42, PI * 2 - 1.42, (i + 1) / n); add(a, b, [-.10, -.055, -.125, -.08][i % 4], { th0: .95, up: .001 + (i % 2) * .0025, split: .50, p: 2.4, off: .008, curl: .020, lap: 1.25 }); }
  // 앞머리: 왼쪽 가르마에서 오른쪽 눈 위를 스치는 긴 다발, 왼쪽은 짧게 넘긴다
  add(-1.18, -.86, -.030, { lean: -.03, up: .003, split: .45, slant: .008, p: 2.0, curl: .008 }); add(-.94, -.60, .036, { lean: -.06, up: .0045, split: .45, slant: .014, p: 2.2 }); add(-.62, -.28, .064, { lean: -.12, up: .003, split: .5, slant: .016, p: 2.3 }); add(-.36, .15, .064, { lean: -.16, up: .005, split: .5, slant: .012, p: 2.6 }); add(.00, .36, .076, { lean: -.08, up: .002, split: .5, slant: .008, p: 2.4 });
  add(.36, .74, .050, { lean: .26, up: .0035, split: .42, slant: -.016, p: 2.4 }); add(.70, 1.08, .008, { lean: .10, up: .002, split: .45, slant: -.010, p: 2.2 });
  add(.74, 1.30, -.050, { lean: .20, up: .006, split: .30, slant: -.026, p: 2.0, curl: -.012 }); add(-1.40, -.98, -.066, { lean: -.05, up: .005, split: .35, slant: .018, p: 2.0, curl: .010 }); // 관자놀이에서 귀 위를 덮고 비녀 쪽으로 넘어간다
  // 얼굴 옆으로 길게 내려오는 가닥
  for (const s of [-1, 1]) { const f = (a, b, y, o) => add(...(s > 0 ? [a, b] : [-b, -a]), y, { ...o, lean: (o.lean || 0) * s }); f(1.04, 1.36, s > 0 ? -.120 : -.165, { off: .016, curl: .030, flare: .010, lean: -.12, split: .25, p: 1.6 }); f(1.24, 1.52, -.105, { off: .014, curl: .006, split: .4, p: 2.2 }); }
  for (const [a, y, w, o] of [[-1.06, -.006, .06, { lean: -.10, up: .008, curl: -.010 }], [-.76, .066, .05, { lean: -.14, up: .009 }], [-.44, .066, .050, { lean: -.20, up: .009 }], [-.10, .036, .05, { lean: -.26, up: .010 }], [.52, .020, .055, { lean: .30, up: .008 }], [.92, -.040, .06, { lean: .10, up: .007, curl: .012 }], [1.30, -.185, .06, { up: .007, curl: .018 }], [-1.28, -.215, .07, { up: .007, curl: .026 }], [1.75, -.13, .07, { up: .008, flare: .012 }], [-1.85, -.15, .07, { up: .008, flare: .014 }]]) add(a - w, a + w, y, { split: .30, p: 1.5, off: .015, th0: .35, ...o });
  const F = new Float32Array(L.reduce((a, q) => a + q.userData.fl.length, 0)); let o = 0; for (const q of L) { F.set(q.userData.fl, o); o += q.userData.fl.length; }
  const g = merge(L); g.setAttribute('aF', new THREE.BufferAttribute(F, 3)); g.deleteAttribute('color'); return g;
}

export class Mukran extends Hero {
  constructor(parent) { super(parent, loadModel(DATA, 'mukran/')); this.mood = .8; this.clips = FAN_CLIPS; this.ik = new PipeIK(this.J, this.AT.hips.y, this.hipZ, { ...FAN_IK, sole: this.AT.anL.y + .008 }); }
  build(scene, AT, J) {
    const C = c => ({ value: new THREE.Color(c) }), U = this.hemU = { hP: { value: 1 }, rimC: C(0x58d0d0), tr: C(0xaeb9c2), ink: C(0x171b22), silk: C(0x1d6a72), pale: C(0xc9d2d4) }, H = AT.head;
    const strand = tress => ({ side: DS, rim: 0, shade: '.10,.16,.20', uniforms: U, vPars: `varying vec3 vR,vF;${tress ? '' : 'attribute vec3 aF;'}`, vBegin: `vR=position;vF=${tress ? 'vec3((uv.x-.5)*.62,uv.y,0.)' : 'aF'};`, fPars: 'varying vec3 vR,vF;uniform vec3 silk;float h1(float n){return fract(sin(n*12.9898)*43758.547);}',
      fColor: `{float id=floor(vU.x+.0005),v=vF.y,q=vF.x/.0062+id*3.7,a=vn(vec2(q,v*2.2)),b=vn(vec2(q*2.7+9.,v*3.1));float st=smoothstep(.62,.78,vn(vec2(q*1.9+4.,v*1.4)));vec3 c=diffuseColor.rgb*(.62+.50*a)*(.86+.30*b)*(.88+.24*h1(id))*(1.-.45*st);${tress ? '' : 'float ed=abs(cos(fract(vU.x+.0005)*6.2832));c*=1.-.55*smoothstep(.55,1.,ed)*smoothstep(.03,.4,v);'}c=mix(c,c*vec3(.75,1.25,1.35)+silk*.035,smoothstep(.45,1.,v)*${tress ? '1.' : '.4'});if(!gl_FrontFacing)c=mix(c*.4,silk*.3,.25);diffuseColor.rgb=c;
        ${tress ? `{float k=vU.x*13.,f=abs(fract(k)-.5)*2.,r=h1(floor(k)+3.);if(vU.y>1.-(.08+.34*r)*(.12+f*f)-.02*vn(vec2(vU.x*160.,1.)))discard;}` : ''}}`,
      fOut: `{${LIGHT}vec3 up=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);float n1=vn(vec2(vF.x/.0040+floor(vU.x)*7.,1.)),n2=vn(vec2(vF.x/.015+3.,4.)),f=smoothstep(.1,.6,abs(dot(Nn,Vv)));${tress ? 'float ring=(smoothstep(.10,.17,vF.y+(n1-.5)*.05)*(1.-smoothstep(.20,.30,vF.y+(n1-.5)*.10))*.75+smoothstep(.48,.56,vF.y+(n1-.5)*.07)*(1.-smoothstep(.58,.70,vF.y))*.30)*smoothstep(.2,.6,n2);' : 'float e=dot(Nn,up)+(n1-.5)*.12,ring=smoothstep(.34,.44,e)*(1.-smoothstep(.52,.66,e))*smoothstep(.30,.75,n2)*(.25+1.1*vn(vec2(vF.x/.0021+floor(vU.x)*5.,2.)));'}outgoingLight+=vec3(.13,.18,.21)*ring*f*(.35+.65*shd);}` });
    const M = this.M = { silver: toon(0xaeb9c2, { rim: .25, metal: 1 }), jade: toon(0x2f9aa0, { rim: .7, emissive: 0x0d4a50, ei: .5, gloss: 1.5 }), lac: toon(0x12151a, { rim: .4, gloss: 1. }), blade: new THREE.MeshStandardMaterial(), lock: toon(0x2b333f, strand(0)), tress: toon(0x2b333f, strand(1)) };
    const B = this.bodyR, geo = this.mdl.geometry; this.mdl.geometry = n => { const g = geo(n); if (n === 'hair' || n === 'cap') g.setIndex([]); return g; }; // 원본의 머리카락은 쓰지 않는다
    B.face({ hair: 0x2b333f, scalp: 0x10141a, brow: 0x2a2f3a }); this.mdl.geometry = geo; Object.assign(M, { ...B.M, ...M });
    for (const k of ['face', 'skin']) { const c = { ...B.M[k].userData }, m = toon(k === 'face' ? 0xf6eeee : 0xf4ecee, { rim: .05, shade: '.44,.31,.30', map: B.M[k].map }); m.emissive.set(0x1c1210); for (const o of B.meshes) if (o.material === B.M[k]) o.material = m; m.userData = c; M[k] = m; } // 핏기를 덜어 낸 맑은 피부
    this.hairdo(scene, J); wearInk(this, scene, AT, J);
    this.sword = makeFan(this); this.sword.position.set(.039, -.062, .012); J.wrR.add(this.sword);
    this.dyn.push(...B.meshes); for (const k of ['lock', 'tress']) M[k].userData.out && (M[k].userData.out.uniforms.w.value = .0012);
    this.scene.traverse(o => { const u = o.userData.outline && o.material.uniforms; if (u?.col && ![M.face, M.skin, M.lock, M.tress].some(m => m.userData.out === o.material)) { u.col.value = new THREE.Color(.10, .13, .19); u.w.value = min(u.w.value, .0014); } }); // 옷의 외곽선은 짙은 먹색
    for (const m of [M.face, M.skin]) if (m.userData.out) { m.userData.out.uniforms.w.value = .0011; m.userData.out.uniforms.col.value = new THREE.Color(1.5, .8, .62); }
  }
  hairdo(scene, J) {
    const { M } = this, H = J.head, G = new THREE.Group(); G.position.set(0, .006, .002); H.add(G); mesh(crownHair(), M.lock, G);
    // 틀어 올린 매듭과 은비녀
    const K = this.knot = new THREE.Group(); K.position.copy(KNOT).add(V(0, .006, -.012)); K.rotation.x = -.95; G.add(K);
    const coil = (r, y, w, a0) => { const p = Array.from({ length: 26 }, (_, i) => { const a = a0 + i / 25 * PI * 2.15; return [sin(a) * r * (1 - i / 25 * .25), y + i / 25 * .012, cos(a) * r * (1 - i / 25 * .25)]; }), g = sweepGeo(p, w, w * .8, V(0, 1, 0), 60, 10, u => pow(sin(PI * clamp(u * .92 + .04)), .4)); const c = g.attributes.position.count; g.setAttribute('aF', new THREE.BufferAttribute(Float32Array.from({ length: c * 3 }, (_, i) => i % 3 === 0 ? g.attributes.uv.getX((i / 3) | 0) * .05 : i % 3 === 1 ? g.attributes.uv.getY((i / 3) | 0) : 0), 3)); return g; };
    mesh(coil(.024, .000, .0155, .4), M.lock, K); mesh(coil(.017, .014, .0135, 2.6), M.lock, K); mesh(new THREE.TorusGeometry(.030, .0032, 8, 40).rotateX(PI / 2), M.silver, K, [0, -.010, 0]);
    const P = new THREE.Group(); P.position.set(.0, .012, 0); P.rotation.set(0, .28, .16); K.add(P); const z = g => g.rotateZ(PI / 2);
    mesh(z(lathe([[.0008, -.105], [.0030, -.085], [.0036, .06], [.0028, .098]], 1, 12)), M.silver, P); this.pinEnd = new THREE.Group(); this.pinEnd.position.set(-.102, 0, 0); P.add(this.pinEnd); // 비녀 머리: 난초 한 송이
    for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2 + .3, l = i % 2 ? .024 : .030; mesh(sweepGeo([[0, 0, 0], [-.004, cos(a) * l * .5, sin(a) * l * .5], [.003, cos(a) * l, sin(a) * l]], .0062, .0012, V(-1, 0, 0), 12, 6, u => pow(sin(PI * clamp(u * .9 + .1)), .7)), M.silver, this.pinEnd); } mesh(new THREE.SphereGeometry(.0048, 12, 8), M.jade, this.pinEnd, [-.004, 0, 0]);
    for (const [dx, l] of [[0, .085], [.006, .115]]) this.chains.push(new Chain(scene, this.pinEnd, [dx, -.004, 0], 7, l, .0028, .0028, M.silver, { stiff: .02, g: 15, air: .4, dir: [0, -1, 0], wf: u => u < .75 ? .30 + .25 * abs(sin(u * 30)) : 1.3 * sin(PI * min(1, (u - .75) / .25)) + .1 }));
    // 늘어뜨린 긴 머리: 뒤통수에서 허리 아래까지 한 폭으로 흐르는 결
    const k = this.mane = new Skirt(scene, H, M.tress, { C: 27, R: 17, a0: 1.52, a1: PI * 2 - 1.52, r0: .082, r1: .112, len: .80, bk: .01, pleat: 6.5, fold: .006, top: -.012, z0: -.010, hold: .026 }); this.skirts.push(k);
    { const st = k.step, m = new THREE.Matrix4(), ch = this.J.chest; k.step = function (...a) { st.apply(this, a); m.copy(ch.matrixWorld).invert(); const n = this.p.length, C = this.C; for (let i = C; i < n; i++) { const p = this.p[i].applyMatrix4(m), l = -.045 - .035 * smooth(0, .4, i / n); if (p.z > l) p.z = l; p.applyMatrix4(ch.matrixWorld); } }; } // 몸을 틀어도 뒷머리는 어깨 앞으로 넘어오지 않는다
  }
  setArmed(v) { if (this.armed === v) return; this.armed = v; this.bodyR.pose('R', [1, 1, 1, 1], 1); this.bodyR.pose('L', [.16, .22, .28, .34], .25); }
  setGear(w, a) { const u = this.hemU; u.rimC.value.set(w.mid).lerp(new THREE.Color(1, 1, 1), .2); u.tr.value.set(a.trim); u.ink.value.set(a.robe); u.silk.value.set(a.sash); u.pale.value.set(a.inner); this.M.silver.color.set(a.trim); }
  skinCloth(dt) { // 오른팔만 넓은 소매
    const J = this.J, A = this.arm.R, p = A.pts ||= Array.from({ length: 6 }, () => V()), v = this.sv ||= V(), w = this.sw ||= V(); J.clR.localToWorld(p[0].set(-.052, .012, 0)); J.shR.localToWorld(p[1].set(0, .002, 0)); J.shR.localToWorld(p[2].set(0, -.11, 0)); J.elR.localToWorld(p[3].set(0, 0, 0)); J.elR.localToWorld(p[4].set(0, -.105, 0)); J.wrR.localToWorld(p[5].set(0, .010, 0));
    { const b = clamp((.75 - v.subVectors(p[3], p[2]).normalize().dot(w.subVectors(p[4], p[3]).normalize())) * 1.1, 0, .75); if (b > 0) p[3].lerp(v.addVectors(p[2], p[4]).multiplyScalar(.5), b * .5); }
    if (A.last && dt > 0) { v.subVectors(p[5], A.last).multiplyScalar(-.08 / dt); if (v.length() > .8) v.setLength(.8); v.y -= 1; A.g.lerp(v, 1 - Math.exp(-9 * dt)); } (A.last ||= V()).copy(p[5]);
    A.fill(p, u => lerp(.050, .046, smooth(0, .4, u)) + .018 * smooth(.45, 1, u), u => pow(smooth(.38, 1, u), 1.3) * .24, v.set(0, 0, -1).transformDirection(J.elR.matrixWorld), .05);
  }
  limbs(s, dt) { this.ik.update(s, dt); }
  living(o, s, dt) { this.keen = gait(o, s, .421, .491); super.living(o, s, dt); }
  update(dt, s) { const o = fanOpen(s), v = this.fanOp; v.value = damp(v.value, o, s.clip ? 40 : 10, dt); super.update(dt, s); swing(this, dt, s); this.turnFan(dt, s); }
  turnFan(dt, s) { // 서 있을 때는 손안에서 부채를 돌려 그림이 앞을 보게 한다
    const g = this.sword, a = this.v1 ||= V(), b = this.v2 ||= V(), c = this.v3 ||= V(); let r = 0; if (!s.clip && s.mode === 'ground' && s.speed < 1.1) { this.J.wrR.updateWorldMatrix(true, false); a.setFromMatrixColumn(this.J.wrR.matrixWorld, 0).normalize(); b.setFromMatrixColumn(this.J.wrR.matrixWorld, 1).normalize(); c.copy(this.fwd).addScaledVector(V(0, 1, 0), .10); r = Math.atan2(c.dot(b), c.dot(a)); r -= PI * Math.round((r - g.rotation.z * .8) / PI); }
    g.rotation.z = damp(g.rotation.z, r, s.clip ? 22 : 7, dt);
  }
  fanEdge(o, k = 0) { return this.sword.localToWorld(fanTip(o, this.fanOp.value, .38, k)); }
  express(dt, s) { // 늘 웃는 얼굴. 부채로 입을 가릴 때는 눈까지 웃는다
    this.blink -= dt; if (this.blink < -.17) this.blink = 2.2 + Math.random() * 3.4; const c = s.clip, w = s.mode === 'dead' ? { close: 1, browSad: .5 } : s.mode === 'hurt' ? { close: .5, browSad: .5, mouthE: .4 } : c?.shout && s.clipT < c.dur * .5 ? { browAngry: .45, eyeAngry: .3, mouthA: .35, smile: .5 } : { smile: s.armed || c ? .75 : .62, close: s.armed || c ? .08 : .14 + .50 * (s.veil || 0), browAngry: s.armed || c ? .22 : 0 };
    if (this.blink < 0) w.close = 1; this.bodyR.express(w, dt);
  }
  bladePoints(a, b) { this.sword.localToWorld(fanTip(a, this.fanOp.value, .14)); this.sword.localToWorld(fanTip(b, this.fanOp.value, .41)); }
}
