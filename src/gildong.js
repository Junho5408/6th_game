// 홍길동: 가벼운 쾌자와 행전 차림의 의적. 몸·머리는 model/gildong, 의상·환도·삿갓은 여기서 만든다
import * as THREE from 'three';
import * as DATA from '../model/gildong/gildong.js';
import { V, sin, cos, PI, max, min, abs, pow, clamp, lerp, smooth, toon, mesh, lathe, Sweep, sweepGeo } from './util.js';
import { band, cloudTex } from './look.js';
import { loadModel, surfaceOf } from './body.js';
import { Hero, Chain, Skirt, Limb } from './hero.js';

/* ---------- 재질: 삼베, 비단, 가죽, 금속을 눈으로 구분되게 ---------- */
// 삼베: 씨실·날실이 보이는 거친 짜임. 멀어지면 서서히 사라져 자글거리지 않는다
const hemp = (uv, f, k = .3) => `{vec2 g=${uv}*${f.toFixed(1)};float a=1.-smoothstep(.25,.9,max(fwidth(g.x),fwidth(g.y))),w=abs(sin(g.x*3.1416))*.5+abs(sin(g.y*3.1416))*.5;float sl=vn(vec2(g.x*.9,g.y*.05))*.5+vn(vec2(g.x*.05,g.y*.9))*.5;diffuseColor.rgb*=1.+(w-.6)*${(k * 1.5).toFixed(2)}*a+(sl-.5)*${k.toFixed(2)}*1.4;}`;
const fold = (e, k) => `{float q=${e};diffuseColor.rgb*=1.-${k}*1.5*smoothstep(.47,.54,q)+.2*smoothstep(.36,.27,q);}`;
const LEATHER = uv => `{vec2 g=${uv};float n=vn(g*90.)*.6+vn(g*31.)*.4,c=smoothstep(.62,.7,vn(g*vec2(24.,60.)));diffuseColor.rgb*=.78+n*.42+c*.35;}`;
const SILK = `{vec3 n=normalize(normal),v=normalize(vViewPosition);float s=pow(clamp(1.-abs(dot(n,normalize(v+vec3(.1,.9,.3)))-.72)*2.6,0.,1.),3.);outgoingLight+=diffuseColor.rgb*s*1.5+vec3(.1,.07,.06)*pow(s,4.);}`;

/* ---------- 환도 ---------- */
const CURVE = z => -.075 * pow(clamp((z - .05) / .9), 2); // 칼등 쪽으로 살짝 휜 날
function hwando(g, M, blade = true) { // 날이 +Z, 칼날 쪽이 +X
  const N = 40, L = .86, z0 = .045, P = [], idx = [];
  for (let i = 0; i <= N; i++) { const u = i / N, z = z0 + u * L, x = CURVE(z), tip = u > .88 ? 1 - pow((u - .88) / .12, 1.6) : 1, w = .0165; const bk = x - w * .8, ed = bk + w * 1.75 * tip, md = bk + w * .55 * tip, h = .0058 * max(tip, .08); P.push(bk, 0, z, md, h, z, ed, 0, z, md, -h, z); if (i < N) for (let k = 0; k < 4; k++) { const a = i * 4 + k, b = i * 4 + (k + 1) % 4; idx.push(a, a + 4, b, b, a + 4, b + 4); } }
  let b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); b.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); b.setIndex(idx); b = b.toNonIndexed(); b.computeVertexNormals(); M.blade.side = THREE.DoubleSide; const bm = mesh(b, M.blade, g, null, false); bm.visible = blade;
  const put = (geo, m, p) => { geo.rotateX(PI / 2); return mesh(geo, m, g, p); };
  put(lathe([[.001, -.158], [.0135, -.155], [.0145, -.13], [.0125, -.06], [.0135, .022]], .78, 16), M.grip); // 끈 감은 자루
  put(lathe([[.001, -.178], [.012, -.174], [.0162, -.165], [.0162, -.15], [.0145, -.146]], .8, 16), M.gold); put(lathe([[.0145, .008], [.0165, .012], [.0165, .03], [.012, .034]], .8, 16), M.gold);
  const d = lathe([[.012, .03], [.034, .031], [.037, .0335], [.034, .036], [.012, .037]], 1, 40), a = d.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), z = a.getZ(i), r = Math.hypot(x, z), t = Math.atan2(z, x), k = r > .02 ? 1 + .1 * abs(cos(t * 2)) : 1; a.setX(i, x * k); a.setZ(i, z * k); } d.computeVertexNormals(); put(d, M.gold); // 꽃잎꼴 코등이
}
const hatGeo = () => lathe([[.292, .0], [.297, .004], [.29, .012], [.2, .062], [.11, .118], [.04, .163], [.012, .176], [.001, .178]], 1, 56);

export class Gildong extends Hero {
  constructor(parent) { super(parent, loadModel(DATA, 'gildong/')); }
  stand(t, br) { // 짝다리를 짚고 한 손은 허리띠에
    return { hips: [0, .1, .045], spine: [-.03, -.04, -.05], chest: [br * .022, -.05, -.02], head: [.03 + sin(t * .6) * .03, .08 + sin(t * .37) * .2, .05], shR: [.06, 0, -.2 - br * .01], elR: [-.3, 0, 0], shL: [.28, .1, .62], elL: [-1.42, 0, -.62], wrL: [.25, 0, .1], hpR: [-.12, -.28, -.13], knR: [.16, 0, 0], anR: [-.05, 0, 0], hpL: [.02, .16, -.02], off: [0, -.008 + br * .005, 0] };
  }
  build(scene, AT, J) {
    const hemU = this.hemU = { hA: { value: new THREE.Color() }, hB: { value: new THREE.Color() }, hP: { value: 1 }, tr: { value: new THREE.Color() }, inC: { value: new THREE.Color() }, lt: { value: new THREE.Color() }, tC: { value: cloudTex() } }, hem = 'uniform vec3 hA,hB,tr,inC,lt;uniform float hP;uniform sampler2D tC;', vr = { vPars: 'varying vec3 vR;', vBegin: 'vR=position;' }, DS = THREE.DoubleSide, U = { uniforms: hemU, fPars: hem };
    const glow = (y, lo) => `{float f=fb(vec2(vU.x*9.,${y}*4.-uTime*.5));float e=smoothstep(${lo},1.08,${y}+f*.22-.1);outgoingLight+=mix(hB,hA,e)*e*(.12+1.5*hP);}`; // 싸울 때만 자락 끝에서 기운이 오른다
    const N = AT.neck.y, SH = AT.shL.x, EL = AT.elL.x, WR = AT.wrL.x, KN = AT.knL.y, f3 = x => x.toFixed(3);
    const M = this.M = {
      // 몸판 하나에 저고리(소매)와 쾌자를 함께 그린다: 어깨선 바깥은 바랜 흰 저고리
      robe: toon(0x222, { rim: .2, shade: '.03,.04,.1', ...U, ...vr, fPars: hem + 'varying vec3 vR;', fColor: `{float x=abs(vR.x),y=vR.y-${f3(N - .15)};if(y>.142||x>${f3(EL + .035)})discard;float ar=smoothstep(${f3(SH + .012)},${f3(SH + .016)},x);bool neck=vR.z>0.&&x<y*.34;if(vR.z>0.&&x<(y-.092)*1.15)discard;
        if(ar>.5||neck){diffuseColor.rgb=inC;${hemp('vec2(vR.x,vR.y+vR.z)', 230, .22)}${fold('vn(vec2(vR.x*34.+vR.z*20.,vR.z*26.+vR.y*8.))*(.72+.25*smoothstep(' + f3(EL - .1) + ',' + f3(EL) + ',abs(vR.x)))', '.26')}if(neck)diffuseColor.rgb*=vec3(.8,.78,.78);}
        else{${hemp('vec2(vR.x+vR.z*.6,vR.y)', 210, .34)}float a=atan(vR.x,vR.z-.02),w=smoothstep(.2,.0,vR.y-${f3(AT.hips.y + .14)});${fold('vn(vec2(a*8.,vR.y*7.))*.55*w+.3*w+.12*vn(vec2(a*20.,vR.y*9.))', '.3')}${fold('vn(vec2(vR.x*24.+vR.y*28.*sign(vR.x),vR.y*9.))*smoothstep(.05,.12,x)*.8', '.2')}
          if(vR.z<-.02){vec2 q=(vec2(-vR.x,vR.y-${f3(AT.upper.y + .0)})/.17)+.5;if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.)diffuseColor.rgb=mix(diffuseColor.rgb,hA*.75+tr*.12,texture2D(tC,q).g*.85);}}}` }),
      cloth: toon(0x222, { rim: .2, shade: '.03,.04,.1', side: DS, ...U, fColor: hemp('vU*vec2(.3,.62)', 210, .34) + fold('(.5+.5*cos(vU.x*18.85))*.3+vn(vec2(vU.x*13.,vU.y*2.2+3.))*.6*(1.-vU.y*.3)', '.3') + `{float e=abs(vU.x-.5),r=texture2D(tC,vec2(vU.x,1.-vU.y)).r;float b=max(step(.965,vU.y)*step(vU.y,.985),step(.45,e)*step(e,.472));diffuseColor.rgb=mix(diffuseColor.rgb,tr,max(b*.72,r*.5));if(e>.484||vU.y>.991)diffuseColor.rgb*=.5;if(!gl_FrontFacing)diffuseColor.rgb=mix(diffuseColor.rgb,hB,.35)*.9;}`, fOut: glow('vU.y', '.8') }),
      under: toon(0x222, { rim: .12, shade: '.03,.04,.1', side: DS, ...U, fColor: hemp('vU*vec2(1.6,.26)', 230, .24) + fold('vn(vec2(vU.x*46.,vU.y*1.6))*.85', '.24') + 'if(vU.y>.93)diffuseColor.rgb*=.72;' }),
      cap: toon(0x222, { rim: .22, shade: '.03,.04,.1', side: DS, ...U, fColor: hemp('vU*vec2(.45,.14)', 210, .34) + 'if(vU.y>.9&&vU.y<.955)diffuseColor.rgb=mix(diffuseColor.rgb,tr,.9);' }),
      inner: toon(0xfff, { rim: .15, shade: '.03,.04,.1', fColor: hemp('vU*vec2(.05,.8)', 230, .2) }), collar: toon(0x222, { rim: .2, fColor: hemp('vU*vec2(.06,.8)', 210, .3) }), trim: toon(0xfff, { rim: .25 }),
      cuff: toon(0xfff, { rim: .15, shade: '.03,.04,.1', fColor: hemp('vU*vec2(.6,.2)', 230, .1) + fold('vn(vec2(vU.x*14.,vU.y*3.))*.8', '.08') }),
      sash: toon(0xfff, { rim: .22, shade: '.05,.0,.05', fColor: fold('vn(vec2(vU.y*7.,vU.x*13.+vU.y*3.))*.92', '.22'), fOut: SILK }), ribbon: toon(0xfff, { rim: .25, ...U, side: DS, fColor: 'if(vU.y>.955)diffuseColor.rgb*=1.6*step(.5,fract(vU.x*14.));', fOut: SILK + glow('vU.y', '.7') }),
      leather: toon(0xfff, { rim: .06, ...vr, fPars: 'varying vec3 vR;', fColor: LEATHER('vec2(vR.x+vR.z*.7,vR.y)') }), shoe: toon(0xfff, { rim: .12, ...vr, fPars: 'varying vec3 vR;', fColor: 'diffuseColor.rgb*=.42;' + LEATHER('vec2(vR.x+vR.z,vR.y)') + 'if(vR.y<.016)diffuseColor.rgb=vec3(.42,.39,.33);' }), leatherU: toon(0xfff, { rim: .06, fColor: LEATHER('vec2(vU.x*.4,vU.y*.9)') + '{float e=abs(vU.x-.25);float s=step(.18,e)*step(e,.2)*step(.45,fract(vU.y*46.));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.34,.26,.17),s);}' }),
      // 바지 → 행전(각반) → 가죽신
      legs: toon(0x222, { rim: .16, shade: '.02,.03,.08', ...U, ...vr, fPars: hem + 'varying vec3 vR;uniform vec3 wrC;', uniforms: { ...hemU, wrC: { value: this.wrC = new THREE.Color() } }, fColor: `{float y=vR.y,a=atan(vR.x-sign(vR.x)*${f3(AT.anL.x)},vR.z-(${f3(AT.anL.z)}));if(y<${f3(KN - .055)}){float t=(y+a*.012)*24.,k=fract(t);diffuseColor.rgb=wrC*(.78+.3*smoothstep(0.,.5,k))*(1.-.55*smoothstep(.93,1.,k));${hemp('vec2(a*.05,vR.y)', 230, .3)}}else{${hemp('vec2(a*.07,vR.y)', 210, .26)}${fold('vn(vec2(a*2.2,vR.y*13.))*(.58+.4*smoothstep(' + f3(KN + .16) + ',' + f3(KN - .03) + ',vR.y))', '.15')}}
        if(y<${f3(AT.anL.y + .035)}){diffuseColor.rgb=lt*.42;${LEATHER('vec2(vR.x+vR.z,vR.y)')}}}` }),
      gold: toon(0xa98a55, { rim: .3, metal: 1 }), silver: toon(0x8f98a4, { rim: .4, metal: 1 }), jade: toon(0x59d3a6, { rim: .8, emissive: 0x1f8f6c, ei: .3, gloss: 1.5 }), scab: toon(0x14151b, { rim: .5, gloss: .9 }),
      grip: toon(0x3a1218, { rim: .2, fColor: '{float k=abs(sin(vU.x*25.13+vU.y*46.))*abs(sin(vU.x*25.13-vU.y*46.));diffuseColor.rgb*=.5+1.3*smoothstep(.1,.5,k);}' }),
      lock: toon(0x1d1d27, { rim: .18, shade: '.03,.035,.07', side: DS, fColor: '{float s=vn(vec2(vU.x*22.,vU.y*1.5));diffuseColor.rgb*=.6+.95*s;}', fOut: '{float b=abs(vU.y-.2-(vn(vec2(vU.x*30.,2.))-.5)*.08);outgoingLight+=vec3(.16,.18,.26)*(1.-smoothstep(0.,.05,b))*.8;}' }),
      straw: toon(0x6f5a3a, { rim: .15, shade: '.05,.03,.03', side: DS, fColor: `{float v=1.-vU.y,x=vU.x*56.;float s=abs(fract(x)-.5)*2.,r=abs(fract(v*26.+floor(x)*.5)-.5)*2.;diffuseColor.rgb*=(.55+.5*smoothstep(0.,.35,s))*(.72+.4*smoothstep(0.,.4,r))*(.8+.4*vn(vec2(x*.7,v*30.)));if(!gl_FrontFacing)diffuseColor.rgb*=.35;}` }),
      blade: new THREE.MeshStandardMaterial({ metalness: .6, roughness: .2, emissiveIntensity: .3 }),
    };
    this.dress(scene, AT, J); this.dyn.push(...this.bodyR.meshes); this.gear(scene, AT, J);
  }
  dress(scene, AT, J) {
    const { M, bodyR: B } = this, { geometry } = this.mdl; B.face({ hair: 0x1f1f2a, sheen: '.2,.22,.3', glow: '.06,.07,.1', shine: '.03,.035,.07', scalp: 0x101016, brow: 0x1c1a22 });
    B.M.hair.color.set(0x1f1f2a); this.hairTip = B.hairU.tip.value;
    const robe = geometry('robe'), at = surfaceOf(robe, AT), N = AT.neck.y, W = AT.hips.y + .105, legs = geometry('legs'); B.add(robe, M.robe, true, true); B.add(legs, M.legs, true, true); B.add(geometry('shoes'), M.shoe);
    const wear = (geo, m, ref = robe) => B.add(B.attach(geo, ref), m), ring = (y, w, t, off, tilt = 0) => band(at, Array.from({ length: 25 }, (_, i) => { const a = PI + i / 24 * PI * 2; return [y + sin(a) * tilt, a]; }), w, t, off, 64, -1);
    // 허리: 넓은 붉은 비단띠 위에 가죽 벨트
    wear(ring(W, .05, .006, .013), M.sash); wear(ring(W - .004, .017, .005, .021, .006), M.leather); for (const a of [.55, -.5, 1.9, -1.9]) { const p = at(W - .004 + sin(a) * .006, a, .026), s = new THREE.Group(); s.position.copy(p).sub(AT.spine); s.rotation.y = a; J.spine.add(s); mesh(new THREE.CylinderGeometry(.0085, .0095, .005, 12).rotateX(PI / 2), M.gold, s); }
    { const p = at(W - .004, 0, .026), s = new THREE.Group(); s.position.copy(p).sub(AT.spine); J.spine.add(s); const r = new THREE.TorusGeometry(.021, .0042, 8, 4).rotateZ(PI / 4); r.scale(1.15, .95, 1); mesh(r, M.gold, s); mesh(new THREE.CylinderGeometry(.0022, .0022, .036, 8).rotateZ(PI / 2), M.gold, s, [0, 0, .003]); }
    // 옷깃: 바랜 흰 깃과 동정 → 쾌자의 검은 깃
    const col = (s, m, w, t, off, dy, da, cut) => wear(band(at, [[.02, PI], [.016, 2.3], [.0, 1.5], [-.035, .8], [-.09, .42], [-.15, .1], [-.21, -.22], [-.265, -.55]].slice(0, cut).map(([y, a]) => [N + y + dy, (a + da) * s]), w, t, off, 40, .95), m);
    [-1, 1].forEach((s, i) => { const o = i * .005; col(s, M.inner, .017, .0032, .006 + o, .012, -.12, 6 + i); });
    [-1, 1].forEach(s => { const p = [[.022, PI], [.016, 2.3], [-.004, 1.45], [-.05, .95], [-.12, .78], [-.2, .66], [-.27, .5], [-.33, .38]].map(([y, a]) => [N + y - .006, a * s]); wear(band(at, p, .021, .0035, .014, 40, .3), M.collar); wear(band(at, p.map(([y, a]) => [y + .004, a - s * .125]), .0026, .003, .018, 40), M.trim); }); // 쾌자는 여미지 않고 앞이 벌어진다
    // 등 뒤 환도를 메는 가죽 끈: 오른 어깨 → 왼 옆구리
    wear(band(at, [[-.16, -2.95], [-.06, -2.5], [-.006, -1.95], [-.004, -1.45], [-.045, -.95], [-.1, -.6], [-.17, -.25], [-.24, .25], [-.3, .75], [-.325, 1.35], [-.3, 2.0], [-.24, 2.7], [-.16, 3.33]].map(([y, a]) => [N + y, a]), .0145, .0036, .021, 70), M.leather);
    { const p = at(N - .2, -.05, .026), s = new THREE.Group(); s.position.copy(p).sub(AT.chest); s.rotation.z = .85; J.chest.add(s); const r = new THREE.TorusGeometry(.019, .0035, 8, 4).rotateZ(PI / 4); r.scale(1, 1.2, 1); mesh(r, M.gold, s); }
    // 허리에서 흘러나온 저고리 끝단과 네 갈래 쾌자 자락 (앞·뒤·양옆을 허리까지 튼다)
    this.skirts.push(new Skirt(scene, J.hips, M.under, { gap: 0, C: 37, R: 4, r0: .122, r1: .16, bk: 0, len: .19, pleat: 7, fold: .005, top: .07, hold: .22 }));
    const flap = (a0, a1, len, o) => this.skirts.push(new Skirt(scene, J.hips, M.cloth, { a0, a1, C: 13, R: 10, r0: .146, r1: .25, len, pleat: 6, fold: .008, top: .078, hold: .03, ...o }));
    flap(.2, 1.36, .56); flap(PI * 2 - 1.36, PI * 2 - .2, .56); flap(1.52, PI - .03, .68, { r1: .27 }); flap(PI + .03, PI * 2 - 1.52, .68, { r1: .27 });
    // 어깨 덧단, 걷어 올린 소매, 가죽 팔토시
    this.capL = {};
    for (const [s, x] of [['R', -1], ['L', 1]]) {
      const l = this.capL[s] = new Limb(scene, M.cap, 12, 22); this.dyn.push(l.mesh);
      const e = new THREE.Group(); e.position.y = -.012; J['el' + s].add(e); for (const [y, r, t] of [[-.004, .047, .0115], [.013, .0495, .0105]]) { const g = new THREE.TorusGeometry(r, t, 10, 28).rotateX(PI / 2); g.scale(1, 1.25, 1.04); mesh(g, M.cuff, e, [0, y, 0]); }
      const len = WRIST(AT), br = new THREE.Group(); J['el' + s].add(br); const y1 = -len + .012, y0 = -len * .4; const g = lathe([[.03, y1 - .002], [.0365, y1 + .004], [.038, y1 + .04], [.049, lerp(y1, y0, .6)], [.0555, y0 - .006], [.052, y0]], 1.04, 24); mesh(g, M.leatherU, br);
      for (const k of [.12, .34, .56, .78]) { const y = lerp(y1, y0, k), r = lerp(.0378, .0542, k); mesh(new THREE.TorusGeometry(r, .0026, 6, 24).rotateX(PI / 2), M.sash, br, [0, y, 0]); } mesh(lathe([[.048, y0 - .004], [.0575, y0], [.048, y0 + .004]], 1.04, 24), M.gold, br);
      // 무릎 아래 행전 끈
      const kn = J['kn' + s], q = new THREE.Group(); kn.add(q); const t = new THREE.TorusGeometry(.056, .0042, 8, 28).rotateX(PI / 2); q.position.set(0, -.062, -.006); mesh(t, M.sash, q); mesh(new THREE.SphereGeometry(.0085, 10, 8), M.sash, q, [x * .055, 0, .01]);
      this.chains.push(new Chain(scene, kn, [x * .057, -.064, .006], 5, .1, .0045, .002, M.ribbon, { dir: [x * .4, -1, .1], stiff: .3, g: 10, air: .8, wf: () => 1 }));
    }
  }
  gear(scene, AT, J) {
    const { M } = this, H = J.head, ch = this.chains;
    // 상투와 동곳, 흩날리는 꽁지머리
    const top = this.topknot = new THREE.Group(); top.position.set(0, .178, -.052); top.rotation.x = -.42; H.add(top); mesh(lathe([[.012, -.012], [.026, -.004], [.021, .012], [.03, .024], [.034, .04], [.027, .056], [.012, .064], [.001, .066]], .95, 20), M.lock, top); mesh(lathe([[.02, .004], [.0265, .007], [.0265, .017], [.02, .02]], .95, 20), M.sash, top);
    const pin = lathe([[.001, -.07], [.003, -.066], [.003, .05], [.006, .056], [.0075, .064], [.001, .072]], 1, 10); pin.rotateZ(PI / 2 + .12); mesh(pin, M.silver, top, [0, .034, 0]); mesh(new THREE.SphereGeometry(.0062, 10, 8), M.jade, top, [-.071, .026, 0]);
    this.locks = []; for (let i = 0; i < 9; i++) { const a = [0, -.3, .3, -.62, .62, -.9, .9, -.15, .15][i], b = i > 6 ? 1 : 0, c = new Chain(scene, H, [a * .04, .15 - abs(a) * .03 + b * .012, -.108 + abs(a) * .02 - b * .006], 13, .6 - abs(a) * .16 - b * .16, .031 - abs(a) * .008, .013, M.lock, { soft: .3, lead: this.locks[0], dir: [a * .3, -.6, -.75], stiff: .4, g: 17, air: .9, wf: u => (.4 + .6 * smooth(0, .3, u)) * pow(1 - u, .7) + .015 }); this.locks.push(c); ch.push(c); }
    for (const s of [-1, 1]) ch.push(new Chain(scene, H, [s * .012, .178, -.112], 11, .46 + s * .04, .0088, .002, M.ribbon, { dir: [s * .6, -.4, -.9], soft: .3, stiff: .2, g: 10, air: 1.1, wf: u => .85 + u * .4 }));
    // 삿갓: 따로 벗고 쓴다
    const hat = this.hat = new THREE.Group(); hat.position.set(0, .128, -.012); hat.rotation.x = .1; H.add(hat); mesh(hatGeo(), M.straw, hat); mesh(new THREE.TorusGeometry(.2935, .0042, 6, 64).rotateX(PI / 2), M.leather, hat, [0, .005, 0]); mesh(lathe([[.0, .172], [.017, .166], [.013, .18], [.001, .188]], 1, 12), M.leather, hat); hat.visible = false; this.hatCords = [];
    for (const s of [-1, 1]) { const c = new Chain(scene, H, [s * .27, .135, -.01], 9, .3, .0035, .0035, M.ribbon, { dir: [0, -1, 0], stiff: .05, g: 12, air: .7, wf: u => u < .7 ? .6 : u < .78 ? 2.2 : 1.8 }); c.mesh.visible = false; this.hatCords.push(c); ch.push(c); }
    // 붉은 띠 매듭과 늘어진 자락, 옥 노리개
    const kn = new THREE.Group(); kn.position.set(.098, .1, .098); kn.rotation.y = .75; J.hips.add(kn); mesh(new THREE.SphereGeometry(.018, 14, 10).scale(1, 1.1, .75), M.sash, kn); for (const s of [-1, 1]) mesh(sweepGeo([[0, 0, 0], [s * .03, .022, .006], [s * .052, .004, .004], [s * .026, -.014, .006], [0, 0, .004]], .0125, .0035, V(0, 0, 1), 18, 6, u => .4 + .8 * sin(u * PI)), M.sash, kn);
    for (const s of [0, 1]) ch.push(new Chain(scene, J.hips, [.096 + s * .012, .092, .106 - s * .012], 11, .5 - s * .09, .019, .0026, M.ribbon, { dir: [.25 + s * .15, -1, .3], soft: .35, stiff: .6, g: 17, air: .8, wf: u => .75 + u * .45 }));
    mesh(new THREE.TorusGeometry(.0145, .006, 10, 20), M.jade, J.hips, [-.092, .022, .124]); ch.push(new Chain(scene, J.hips, [-.092, .008, .126], 8, .22, .0042, .0042, M.ribbon, { dir: [-.05, -1, .15], stiff: .3, wf: u => u < .3 ? .5 : u < .4 ? 2.6 : 2 + sin(u * 30) * .3 }));
    // 환도: 손에 쥔 것과 등에 멘 것
    this.sword = new THREE.Group(); this.sword.position.set(.02, -.086, .032); J.wrR.add(this.sword); hwando(this.sword, M);
    const sh = this.sheath = new THREE.Group(); sh.position.set(-.15, AT.neck.y - AT.chest.y + .0, -.155); sh.rotation.set(0, 0, 0); sh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(.74, .68, 0).normalize(), V(0, 0, 1), V(.68, -.74, 0).normalize())); J.chest.add(sh); // +Z가 왼쪽 아래로
    const pt = (a, b) => Array.from({ length: 7 }, (_, i) => { const z = lerp(a, b, i / 6); return [CURVE(z), 0, z]; }), full = u => u < .02 || u > .985 ? .75 : 1;
    mesh(sweepGeo(pt(.04, .94), .0235, .0125, V(0, 1, 0), 26, 12, full), M.scab, sh); for (const [z, l] of [[.04, .05], [.22, .022], [.46, .022], [.86, .085]]) mesh(sweepGeo(pt(z, z + l), .0262, .0148, V(0, 1, 0), 8, 12, () => 1), M.gold, sh); for (const z of [.232, .472]) { const r = new THREE.TorusGeometry(.012, .0034, 8, 16); mesh(r, M.gold, sh, [CURVE(z) + .034, 0, z]); }
    this.hiltG = new THREE.Group(); sh.add(this.hiltG); this.hilt = new THREE.Group(); this.hiltG.add(this.hilt); hwando(this.hilt, M, false);
    ch.push(this.tassel = new Chain(scene, this.hilt, [0, 0, -.176], 8, .2, .0042, .0042, M.ribbon, { stiff: .05, wf: u => u < .3 ? .5 : u < .42 ? 2.2 : 1.7 + u }));
  }
  setArmed(v) { if (this.armed === v) return; super.setArmed(v); if (!v) this.bodyR.pose('L', [.5, .56, .62, .68], .5); }
  wearHat(v) { this.hat.visible = v; this.topknot.visible = !v; this.hatCords.forEach(c => { c.mesh.visible = v; c.reset(); }); }
  setGear(w, a) {
    const M = this.M, u = this.hemU; for (const k of ['robe', 'cloth', 'cap', 'collar']) M[k].color.set(a.robe); u.inC.value.set(a.inner); for (const k of ['inner', 'cuff']) M[k].color.set(a.inner); M.under.color.set(a.under); M.trim.color.set(a.trim); u.tr.value.set(a.trim); M.sash.color.set(a.sash); M.ribbon.color.set(a.sash);
    for (const k of ['leather', 'leatherU', 'shoe']) M[k].color.set(a.leather); u.lt.value.set(a.leather); M.legs.color.set(a.pants); this.wrC.set(a.wrap); M.jade.color.set(a.jade); M.jade.emissive.set(a.jade).multiplyScalar(.35); u.hA.value.set(a.hem); u.hB.value.set(a.hem2); this.hairTip.set(0x1f1f2a); M.blade.color.set(w.blade); M.blade.emissive.set(w.mid);
  }
  skinCloth() {
    const J = this.J; for (const [s, x] of [['R', -1], ['L', 1]]) {
      const A = this.capL[s], p = A.pts ||= Array.from({ length: 4 }, () => V()); J['cl' + s].localToWorld(p[0].set(x * .062, .006, 0)); J['sh' + s].localToWorld(p[1].set(x * -.004, .0, 0)); J['sh' + s].localToWorld(p[2].set(0, -.055, 0)); J['sh' + s].localToWorld(p[3].set(0, -.105, 0));
      A.fill(p, u => lerp(.05, .073, smooth(0, .75, u)), u => .012 * u, T.set(0, 0, -1).transformDirection(J['sh' + s].matrixWorld));
    }
  }
}
const T = V(), WRIST = AT => abs(AT.wrL.x - AT.elL.x);
