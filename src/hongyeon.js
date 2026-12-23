// 홍연(紅煙): 장죽의 연기술사. 얼굴·옷·머리를 따로 만들어 원화의 무늬를 입힌 모델(tools/hongyeon)
import * as THREE from 'three';
import { V, sin, cos, PI, max, min, abs, pow, lerp, clamp, smooth, damp, patch, toon, mesh, lathe } from './util.js';
import { loadModel } from './body.js';
import { Hero, Chain } from './hero.js';
import { PIPE_CLIPS, PipeIK } from './kiseru.js';
import { gait } from './gait.js';
import { edge, DS, f3 } from './cloth.js';
import * as DATA from '../model/hongyeon/hongyeon.js';

const T = Object.fromEntries(['skin', 'hand', 'front', 'back', 'coat'].map(n => { const t = new THREE.TextureLoader().load(new URL(`../model/hongyeon/${n}.webp`, import.meta.url).href); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return [n, t]; }));

// 눈은 텍스처에 그려져 있으므로, 눈꺼풀을 셰이더로 덧그려 감는다
// 안치마 주름: uv.x = 2 + 주름의 깊이
export const PLEAT = `{float k=vH.x-2.;if(k>-.01)diffuseColor.rgb*=mix(.55,1.55,smoothstep(.40,1.,k))*(1.-.35*(1.-smoothstep(0.,.10,vH.y)));}`;
const LID = `if(lid>.01&&vR.z>.02&&vR.y>1.590&&vR.y<1.627){float r=step(0.,vR.x),u=(vR.x-mix(-.0335,.0425,r))/.0250;float o=u*(r*2.-1.),k=1.-u*u*u*u;if(k>0.){float top=1.6112+.0072*k+.0022*max(o,0.),low=1.6052-.0057*(1.-u*u)+.0012*o,y=mix(top,low,lid);float a=smoothstep(.0,.12,k);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.565,.55),smoothstep(y-.0006,y+.0004,vR.y)*(1.-smoothstep(top-.0004,top+.0016,vR.y))*a);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.03,.008,.010),(1.-smoothstep(.0007,.0015,abs(vR.y-y)))*a*smoothstep(.05,.4,lid));}}`;
// 머릿결: uv.x = 다발 번호 + 너비 방향, uv.y = 뿌리 0에서 끝 1 (+2 안쪽 겹, +6 두피와 틀어 올린 머리)
export const HAIR = `{float l=floor(vH.y*.5),t=vH.y-l*2.,cp=step(2.5,l),id=floor(vH.x),u=fract(vH.x),e=abs(u*2.-1.),a=mix(u*7.+id*17.+floor(t*.01),u*170.,cp);
  float n=vn(vec2(a,t*1.6+id*5.)),m=vn(vec2(a*3.3+7.,t*4.+id*3.));vec3 c=mix(vec3(.50,.40,.315),vec3(.64,.53,.43),smoothstep(.18,.60,n*.7+m*.3));c=mix(c,vec3(.80,.71,.62),smoothstep(.62,.85,n)*.6);
  c*=mix(1.,.50,(1.-cp)*pow(e,3.));c*=mix(1.,.86,smoothstep(.12,-.02,vR.z));c*=mix(.74,1.,mix(smoothstep(0.,.30,t),1.,cp));float y=vR.y+.014*(vn(vec2(a*1.6,3.))-.5);c=mix(c,vec3(.93,.88,.82),(smoothstep(1.628,1.645,y)-smoothstep(1.655,1.675,y))*smoothstep(.25,.6,n)*.65*step(l,.5));
  float ln=vn(vec2(mix(u*15.+id*9.,u*150.,cp),t*1.1+id));c*=1.-.13*smoothstep(.54,.70,ln);float l2=vn(vec2(mix(u*34.+id*5.,u*330.,cp),t*.8+id*2.));c*=1.-.12*smoothstep(.55,.75,l2);c+=vec3(.05,.045,.04)*smoothstep(.62,.8,1.-l2);c*=vec3(.95,.935,.96);if(l>.5&&l<1.5)c*=vec3(.52,.44,.43);diffuseColor.rgb=c;}`;
// 치마가 다리를 피해 덮인다: 몸 중심축에서 옷감 쪽으로 쏜 선이 다리를 지나면 그 바깥까지 천을 밀어낸다
const DRAPE = `varying float vFo;uniform vec3 la[6],lb[6];uniform float lr[6],opn[2];uniform vec3 ax0,ax1;attribute float sk,ct;`, drape = mg => `vFo=0.;if(sk>.01){vec3 P=transformed;float sq=max(opn[0],opn[1]);float ya=clamp((ax0.y-P.y)/max(ax0.y-ax1.y,.1),0.,1.);vec3 AX=vec3(mix(ax0.xz,ax1.xz,ya),P.y).xzy;vec2 dv=P.xz-AX.xz;float R=max(length(dv),1e-4);R*=1.-.13*sq*smoothstep(.0,.35,ya)*(1.-smoothstep(.40,1.,ya))*smoothstep(0.,.6,sk);float N=R;vec3 o=vec3(dv.x,0.,dv.y)/R;
  if(ct>.5){float a=atan(position.x,position.z),op=smoothstep(2.3,.2,abs(a))*opn[a<0.?1:0]*smoothstep(.05,.55,ya)*smoothstep(.1,.6,sk)*(a<0.?-1.:1.),C=cos(op),Z=sin(op);o=vec3(o.x*C+o.z*Z,0.,o.z*C-o.x*Z);}
  for(int i=0;i<6;i++){vec3 d2=lb[i]-la[i],r=AX-la[i];float e=dot(d2,d2),f=dot(d2,r),c=dot(o,r),b=dot(o,d2),dn=e-b*b,s=dn>1e-5?max((b*f-c*e)/dn,0.):0.;float t=clamp((b*s+f)/e,0.,1.);s=t*b-c;if(s<.02)continue;vec3 q=AX+o*s-la[i]-d2*t;float rr=lr[i],h=length(q.xz),v=max(abs(q.y)-rr,0.),m=length(vec2(max(h-rr,0.)/.19,q.y<0.?smoothstep(.45,1.15,v):v/.32));float k=1.-smoothstep(0.,1.,m);N=max(N,mix(R,max(R,s+rr+${mg}+R*.06),k));}
  float fo=sin(atan(position.x,position.z+.02)*13.+.6*sin(position.y*5.))*smoothstep(.92,.25,position.y)*(1.+.5*sq);transformed.xz=AX.xz+o.xz*(mix(R,N,smoothstep(0.,.6,sk))+fo*.017*smoothstep(.1,.8,sk));vFo=fo*smoothstep(.1,.8,sk);}`, MARGIN = { black: '.006', back: '.018', coat: '.028', gold: '.031' };

// 겉치마의 바깥면을 시점 쪽으로 살짝 당겨 깊이만 앞세운다: 겹친 안치마가 구멍처럼 뚫고 나오지 않는다
const LIFT = d => `{float fc=dot(normalize(transformedNormal),normalize(-mvPosition.xyz));vec4 q=mvPosition;q.xyz*=1.-${d}*smoothstep(.0,.25,fc)*smoothstep(.0,.3,sk)*step(.5,ct)/max(-q.z,.2);vec4 g2=projectionMatrix*q;gl_Position.z=g2.z/g2.w*gl_Position.w;}`;
// 겉치마의 금선은 겉치마와 함께 벌어져야 한다: 겉치마 가까이 붙은 금선을 고른다
let nearCoat;
export class Hongyeon extends Hero {
  constructor(parent) { super(parent, loadModel(DATA, 'hongyeon/')); this.mood = .6; this.clips = PIPE_CLIPS; this.ik = new PipeIK(this.J, this.AT.hips.y, this.hipZ); this.bodyR.drape = .35; this.bodyR.weight = 2.2; this.bodyR.ring = 12; this.bodyR.hairBack = -.095; }
  build(scene, AT, J) {
    nearCoat = g => { const P = this.mdl.geometry('coat').attributes.position, Q = g.attributes.position, c = .02, S = new Set(), k = (x, y, z) => x * 73856093 ^ y * 19349663 ^ z * 83492791, f = v => Math.floor(v / c); for (let i = 0; i < P.count; i++) { const x = f(P.getX(i)), y = f(P.getY(i)), z = f(P.getZ(i)); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let d = -1; d < 2; d++) S.add(k(x + a, y + b, z + d)); } return (() => { // 이어진 금선 한 줄은 통째로 한쪽 옷에만 붙인다(중간에 갈리면 막대처럼 늘어난다)
      const n = Q.count, U = Int32Array.from({ length: n }, (_, i) => i), r = i => { while (U[i] !== i) i = U[i] = U[U[i]]; return i; }, I = g.index.array, seen = new Map(); for (let i = 0; i < n; i++) { const q = k(Math.round(Q.getX(i) * 2e4), Math.round(Q.getY(i) * 2e4), Math.round(Q.getZ(i) * 2e4)); if (seen.has(q)) U[r(i)] = r(seen.get(q)); else seen.set(q, i); } for (let i = 0; i < I.length; i += 3) { U[r(I[i])] = r(I[i + 1]); U[r(I[i + 2])] = r(I[i + 1]); }
      const a = new Float32Array(n), c0 = new Map(); for (let i = 0; i < n; i++) { const o = c0.get(r(i)) || [0, 0]; o[0] += S.has(k(f(Q.getX(i)), f(Q.getY(i)), f(Q.getZ(i)))) ? 1 : 0; o[1]++; c0.set(r(i), o); } for (let i = 0; i < n; i++) { const o = c0.get(r(i)); a[i] = o[0] > o[1] * .55 ? 1 : 0; } return a; })(); };
    const U = this.hemU = { hP: { value: 1 }, rimC: { value: new THREE.Color(0xffa070) }, tint: { value: new THREE.Color(1, 1, 1) }, dye: { value: 0 }, lid: { value: 0 }, la: { value: Array.from({ length: 6 }, () => V()) }, lb: { value: Array.from({ length: 6 }, () => V()) }, lr: { value: [.062, .062, .058, .058, .066, .066] }, opn: { value: [0, 0] }, ax0: { value: V() }, ax1: { value: V() } }, B = this.bodyR, skirtB = new Set(this.mdl.META.bones.flatMap((b, i) => b[0].startsWith('skirt') ? [i] : [])), G = n => { const g = this.mdl.geometry(n), I = g.attributes.skinIndex.array, W = g.attributes.skinWeight.array; if (MARGIN[n]) g.setAttribute('sk', new THREE.BufferAttribute(Float32Array.from({ length: I.length / 4 }, (_, i) => { let s = 0; for (let k = 0; k < 4; k++) if (skirtB.has(I[i * 4 + k])) s += W[i * 4 + k] / 255; return s; }), 1)); if (MARGIN[n]) g.setAttribute('ct', new THREE.BufferAttribute(n === 'gold' ? nearCoat(g) : new Float32Array(I.length / 4).fill(n === 'coat' ? 1 : 0), 1)); return g; };
    const vR = { uniforms: U, vPars: 'varying vec3 vR;varying vec2 vH;', vBegin: 'vR=position;vH=uv;', fPars: 'varying vec3 vR;varying vec2 vH;uniform float hP,dye,lid;uniform vec3 rimC,tint;' };
    // 두 번째 의상은 다홍만 다른 색으로 물들인다. 옷 안쪽은 어두운 안감
    const DYE = '{vec3 c=diffuseColor.rgb;float k=smoothstep(.45,.75,(c.r-max(c.g,c.b))/max(c.r,.001))*dye;diffuseColor.rgb=mix(c,tint*dot(c,vec3(.5,.3,.2))*2.2,k);if(!gl_FrontFacing)diffuseColor.rgb=mix(vec3(.120,.012,.020),tint*.10,dye)*(.72+.5*vn(vec2(vU.x*42.,vU.y*3.)));}', dr = n => ({ ...vR, vPars: vR.vPars + DRAPE, fPars: vR.fPars + 'varying float vFo;', vSkin: drape(MARGIN[n]), ...(n === 'coat' || n === 'gold' ? { vEnd: LIFT(n === 'gold' ? '.044' : '.040') } : {}) }), silk = (map, n) => toon(0xffffff, { rim: 0, side: DS, shade: '.34,.24,.28', map, ...(n ? dr(n) : vR), fColor: 'if(gl_FrontFacing){vec3 c=diffuseColor.rgb;diffuseColor.rgb=mix(vec3(dot(c,vec3(.4,.4,.2))),c,.90)*vec3(.70,.80,.84);}' + (n ? 'diffuseColor.rgb*=1.+.34*vFo;' : '') + DYE, fOut: 'if(gl_FrontFacing)' + edge(n ? '.018' : '.10') });
    const M = this.M = {
      skin: toon(0xfbebf6, { rim: .05, shade: '.38,.24,.25', map: T.skin, ...vR, fColor: LID }), hand: toon(0xfff2ea, { rim: .05, shade: '.40,.27,.22', map: T.hand, ...vR }), lash: new THREE.MeshBasicMaterial({ color: 0x1c0a0c }),
      front: silk(T.front), back: silk(T.back, 'back'), coat: silk(T.coat, 'coat'), black: toon(0x1f1d21, { rim: .04, side: DS, shade: '.10,.09,.14', ...dr('black'), fColor: PLEAT, fOut: edge('.012') }), boot: toon(0x17151a, { rim: .2 }), red: toon(0x8a1c22, { rim: .1 }), leaf: toon(0x8c161e, { rim: .2, side: DS, ...vR, fColor: DYE }),
      hair: toon(0xffffff, { rim: .04, shade: '.42,.31,.20', ...vR, fColor: HAIR }),
      gold: toon(0xb38a58, { rim: .12, metal: 1 }), trim: toon(0xb38a58, { rim: .12, metal: 1, ...dr('gold') }), lac: toon(0x1a1216, { rim: .6, gloss: 1.5 }), cord: toon(0x8a1a22, { rim: .3 }), blade: new THREE.MeshStandardMaterial(),
    };
    M.skin.emissive.set(0x1c1210); M.hand.emissive.set(0x1c1210);
    for (const n of ['skin', 'hand', 'black', 'front', 'back', 'coat', 'boot', 'hair', 'red', 'leaf', 'gold', 'lash']) { const o = B.add(G(n), M[n === 'gold' ? 'trim' : n], n !== 'gold' && n !== 'lash', n !== 'gold' && n !== 'lash'); if (n === 'lash') this.lash = o; if (n === 'skin') o.receiveShadow = false; /* 앞머리 그림자가 얼굴을 덮지 않게 */ if (o.children[0]) o.children[0].material.uniforms.w.value = n === 'skin' ? .0010 : n === 'hair' ? .0009 : n === 'front' || n === 'back' ? .0009 : .0013; if (M[n].userData.out) M[n].userData.out.uniforms.col.value = new THREE.Color(...(n === 'hair' ? [.62, .40, .27] : n === 'skin' || n === 'hand' ? [.28, .10, .09] : [.05, .02, .025])); }
    for (const k of ['black', 'back', 'coat']) { const o = M[k].userData.out; Object.assign(o.uniforms, U); o.vertexShader = DRAPE + o.vertexShader.replace('#include <skinning_vertex>', '#include <skinning_vertex>\n' + drape(MARGIN[k])); }
    for (const k of ['front', 'back']) { const o = M[k].userData.out, f = o.vertexShader, i = f.lastIndexOf('}'); o.vertexShader = f.slice(0, i) + 'gl_Position=projectionMatrix*(inverse(projectionMatrix)*gl_Position*(1./(inverse(projectionMatrix)*gl_Position).w)+vec4(0.,0.,-.045,0.));' + f.slice(i); } // 겹친 소매 사이로 뒷겹의 외곽선이 비치지 않게 뒤로 물린다
    this.dyn.push(...B.meshes); this.pipe(scene, J);
  }
  pipe(scene, J) { // 장죽: 먹칠한 대, 금 물부리와 대통, 대통 속의 불씨
    const { M } = this, R = this.sword = new THREE.Group(), P = new THREE.Group(), z = g => g.rotateX(PI / 2); R.position.set(.020, -.055, .012); J.wrR.add(R); R.add(P); P.position.z = .13; /* 대의 뒤쪽을 쥐어 물부리가 몸을 찌르지 않게 */
    mesh(z(lathe([[.0068, -.34], [.0074, .0], [.0070, .60]], 1, 14)), M.lac, P); mesh(z(lathe([[.0022, -.46], [.0048, -.455], [.0052, -.40], [.0086, -.37], [.0090, -.33], [.0068, -.325]], 1, 16)), M.gold, P); mesh(z(lathe([[.0070, .58], [.0100, .585], [.0100, .615], [.0080, .66], [.0086, .71], [.0066, .725]], 1, 16)), M.gold, P); for (const y of [-.10, .14, .36]) mesh(z(lathe([[.0068, y], [.0090, y + .003], [.0090, y + .012], [.0068, y + .015]], 1, 14)), M.gold, P);
    const bowl = this.bowl = new THREE.Group(); bowl.position.set(0, .004, .712); P.add(bowl); mesh(lathe([[.004, -.008], [.012, .0], [.0185, .018], [.0195, .034], [.0165, .035], [.0145, .025], [.001, .022]], 1, 22), M.gold, bowl); this.coal = mesh(new THREE.SphereGeometry(.0138, 12, 8).scale(1, .45, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, .75, .16) }), bowl, [0, .026, 0], false);
    const smoke = ph => patch(new THREE.MeshBasicMaterial({ color: 0xe6dfe6, transparent: true, depthWrite: false, side: DS }), { fColor: `{float e=abs(cos(vU.x*6.2832)),v=vU.y,n=vn(vec2(vU.x*9.+${f3(ph)},v*7.-uTime*.9));float h=vn(vec2(vU.x*5.+${f3(ph)}*2.,v*15.-uTime*1.5));diffuseColor.a=smk*.42*pow(1.-e*e,1.4)*smoothstep(0.,.05,v)*pow(1.-v,1.6)*(.3+.9*n)*smoothstep(.10+v*.45,.45+v*.45,h);}`, fPars: 'uniform float smk;', uniforms: { smk: this.smk ||= { value: 1 } } });
    for (const [x, l, w, t, ph] of [[0, .75, .030, .3, 0], [.004, .55, .020, -.2, 2.1], [-.004, .95, .044, .1, 4.4]]) { const c = new Chain(scene, bowl, [x, .034, 0], 20, l, w, .001, smoke(ph), { dir: [t, 1, 0], stiff: .02, soft: .4, g: -4.2, air: 2.2, wf: u => .12 + 2.3 * u }); c.mesh.castShadow = false; c.mesh.children.forEach(o => o.visible = false); this.chains.push(c); }
    this.chains.push(this.tassel = new Chain(scene, P, [0, -.006, -.30], 9, .19, .0042, .0042, M.cord, { stiff: .05, wf: u => u < .35 ? .4 : u < .45 ? 1.9 : 1.5 + u }));
  }
  living(o, s, dt) { const w = this.keen = gait(o, s, .386, .382), u = s.phase; if (w) { const c = cos(u - .25); o.hips[1] -= c * .12 * w; o.hips[0] += .05 * w; o.spine[0] += .18 * w; o.chest[0] += .13 * w; o.head[0] -= .30 * w; o.chest[1] += c * .22 * w; o.off[1] += (cos(u * 2 - 1.2) * .018 - .012) * w; } super.living(o, s, dt); }
  limbs(s, dt) { this.ik.update(s, dt); }
  setArmed() { this.armed = true; } // 손은 쥔 모양 그대로 조각되어 있다(tools/hongyeon/hand.py)
  setGear(w, a) { const u = this.hemU; u.rimC.value.set(w.mid).lerp(new THREE.Color(1, 1, 1), .25); u.dye.value = a.tint ? 1 : 0; u.tint.value.set(a.tint ?? 0xffffff); this.coal.material.color.set(w.mid).multiplyScalar(2.4); }
  update(dt, s) { // 소매가 몸통과 허벅지를 파고들지 않게
    const C = this.bodyR.sleeveCaps ||= [.175, .135, .135].map(r => ({ a: V(), b: V(), r })), J = this.J; J.hips.getWorldPosition(C[0].a); J.upper.getWorldPosition(C[0].b); ['R', 'L'].forEach((q, i) => { J['hp' + q].getWorldPosition(C[i + 1].a); J['kn' + q].getWorldPosition(C[i + 1].b); });
    const A = this.bodyR.armAxis ||= { L: V(), R: V() }, e = this.elP ||= V(); for (const q of ['L', 'R']) { J['wr' + q].getWorldPosition(A[q]).sub(J['el' + q].getWorldPosition(e)).normalize(); }
    this.smk.value = damp(this.smk.value, s.clip ? 0 : 1 - .6 * smooth(1, 5, s.speed), s.clip ? 16 : 3, dt);
    super.update(dt, s); const u = this.hemU; ['R', 'L'].forEach((q, i) => { const A = u.la.value, B = u.lb.value; J['hp' + q].getWorldPosition(A[i]); J['kn' + q].getWorldPosition(B[i]); A[i + 2].copy(B[i]); J['an' + q].getWorldPosition(B[i + 2]); A[i + 4].copy(B[i + 2]); J['an' + q].localToWorld(B[i + 4].set(0, -.05, .075)); });
    { const f = this.fwd ||= V(); J.hips.parent.getWorldDirection(f); u.la.value.slice(0, 2).forEach((a, i) => { const b = u.lb.value[i], k = smooth(.07, .30, (b.x - a.x) * f.x + (b.z - a.z) * f.z) * .85, j = 1 - i; u.opn.value[j] = damp(u.opn.value[j], k, 14, dt); }); } // 앞으로 나온 무릎만큼 겉자락이 옆으로 벌어진다. [왼쪽, 오른쪽]
    J.hips.getWorldPosition(u.ax0.value); u.ax1.value.addVectors(u.lb.value[2], u.lb.value[3]).multiplyScalar(.5); u.ax1.value.lerp(u.ax0.value, .35).setY(u.ax0.value.y - .8);
  }
  express(dt, s) { // 눈 깜빡임, 맞거나 쓰러지면 감는다
    this.blink -= dt; if (this.blink < -.17) this.blink = 2 + Math.random() * 3.4; const u = this.hemU.lid, b = this.blink; if (this.lash) this.lash.visible = u.value < .3; u.value = s.mode === 'dead' ? damp(u.value, 1, 8, dt) : s.mode === 'hurt' ? damp(u.value, .7, 20, dt) : b < 0 ? sin(clamp(-b / .17) * PI) : damp(u.value, 0, 20, dt);
  }
  skinCloth() { }
  bladePoints(a, b) { this.sword.localToWorld(a.set(0, 0, .58)); this.sword.localToWorld(b.set(0, 0, .86)); }
}
