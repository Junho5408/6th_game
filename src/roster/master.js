// 백운선생: 종장에 나오는 노스승. 싸우지 않고 지팡이를 짚고 서 있는다. 몸은 강무의 것을 빌려 흰 머리와 수염, 긴 도포를 입힌다
import * as THREE from 'three';
import * as DATA from '../../model/gangmu/gangmu.js';
import { V, sin, cos, PI, max, abs, pow, lerp, smooth, toon, mesh, sweepGeo } from '../util.js';
import { loadModel } from '../body.js';
import { Chain } from '../hero.js';
import { Cast, P, breathe, face, finish, BUMP, CREASE, dye, gear, blades, tunic, bands, CROSS, LAY, skirts, tail, wide, sleeves, rod, tuft, legwear, mane, robe, blouse, silkO, f3 } from './kit.js';

export const GARB = { id: 'baegun', robe: 0xa3a29e, inner: 0xb4b2ab, trim: 0x9aa4a8, sash: 0x5e6c74, pants: 0x8f9090, leather: 0x4a4640, hem: 0xbfd8e8, hem2: 0x7090b0 }, CANE = { id: 'gomok', core: 0xffffff, mid: 0xbfe0f4, edge: 0x7090b0, blade: 0xe8eef2 };
const IDLE = P({ h: [.01, -.045, -.02], hr: [0, .05, 0], s: [.13, .03, 0], l: [-.02, 0, 0], R: [-.42, -.50, .60], Rd: [0, 1.50], Rp: [-1, -.8, -.2], L: [.25, -.62, .52], Lp: [1, -.6, 0], fr: [-.09, .05, -.3, 0, 0], fl: [.10, -.03, .35, 0, 0] });
const stride = (s, b) => { const c = cos(s.phase - .25); return { ...b, R: [-.5, -.52 + .05 * c, .66], Rd: [.0, 1.42 + .1 * c], L: [.5 + c * .3, -.75, .7] }; };

export default class Master extends Cast {
  constructor(parent) { super(parent, loadModel(DATA, 'gangmu/')); this.start({ clips: {}, idle: IDLE, stance: (s, t) => breathe(IDLE, IDLE)(s, t, 0), stride, air: () => IDLE, moods: { calm: { smile: .35, close: .42 }, fight: { smile: .2, close: .3 } } }); this.setGear(CANE, GARB); this.setArmed(false); }
  build(scene, AT, J) {
    dye(this); const M = this.M = { blade: blades() }, H = this, N = AT.neck.y, W = this.W = AT.hips.y + .090, WR = AT.wrL.x;
    face(this, { hair: { root: 0xb8bcc2, mid: 0xd6d8da, tip: 0xe8e8e6, shine: 0x303236 }, brow: 0xc8cacc, line: 0x4a3a34, lash: 0x6a6460, skin: 0xe6cbb4 });
    Object.assign(M, { metal: toon(0x9aa4a8, { rim: .3, metal: 1 }), gem: toon(0x9fd0e8, { rim: .8, gloss: 1.5 }), wood: toon(0x5a4632, { rim: .3, vPars: 'varying vec2 vH;', vBegin: 'vH=uv;', fPars: 'varying vec2 vH;', fColor: 'diffuseColor.rgb*=.6+.7*vn(vec2(vH.x*9.+sin(vH.y*30.)*.6,vH.y*16.));' }), beard: toon(0xe4e4e2, { rim: .1, side: THREE.DoubleSide, vPars: 'varying vec2 vH;', vBegin: 'vH=uv;', fPars: 'varying vec2 vH;', fColor: 'diffuseColor.rgb*=.86+.20*vn(vec2(vH.x*34.,vH.y*2.));' }), tassel: H.mk({ fColor: 'diffuseColor.rgb=cC;' }), knot: toon(0xd0d2d6, { rim: .1, vPars: 'varying vec2 vH;', vBegin: 'vH=uv;', fPars: 'varying vec2 vH;', fColor: 'diffuseColor.rgb*=.52+.60*smoothstep(.25,.75,vn(vec2(vH.x*44.+vH.y*3.,vH.y*2.)));' }) });
    M.coat = H.mk({ ...LAY, fPars: 'float fh(vec2 t){return .034*rdg(t.x*28.+.7*sin(t.y*4.+t.x*9.),2.1)*smoothstep(.0,.18,t.y)*(.45+.55*t.y);}', fNormal: BUMP, fColor: `{float c=vn(vec2(vH.x*7.,vH.y*5.))*.6+vn(vec2(vH.x*16.,vH.y*11.))*.4;diffuseColor.rgb=mix(cA,cC*1.4,smoothstep(.42,.62,c)*smoothstep(.45,1.,vH.y)*.55);float x=min(vH.x,1.-vH.x)*1.5,y=(1.-vH.y)*.85,e=min(x,y);diffuseColor.rgb=mix(diffuseColor.rgb,cC,step(e,.030));diffuseColor.rgb=mix(diffuseColor.rgb,tr,ln(e-.036,.0013));if(!gl_FrontFacing)diffuseColor.rgb*=.6;}`, fOut: CREASE() + silkO('.25') }, '.3');
    M.skirt = H.mk({ ...LAY, fPars: 'float fh(vec2 t){return .024*rdg(t.x*40.,1.2)*smoothstep(0.,.2,t.y);}', fNormal: BUMP, fColor: 'diffuseColor.rgb=cD*mix(1.1,.9,vH.y);if(!gl_FrontFacing)diffuseColor.rgb*=.5;', fOut: CREASE() }, '.3');
    M.tunic = robe(H, W, 'diffuseColor.rgb=cA;if(vR.z>0.&&x<(y+.120)*.60)diffuseColor.rgb=cB;', { sheen: '.25', folds: 1 }); M.strip = H.mk({ fColor: 'float e=abs(cos(vH.x*6.2832));diffuseColor.rgb=mix(cC,tr,smoothstep(.76,.80,e));', fOut: silkO('.4') }); M.sash = H.mk({ fPars: 'float fh(vec2 t){return .006*rdg(t.x*22.+3.*sin(t.y*19.),.6);}', fNormal: BUMP, fColor: 'diffuseColor.rgb=cC;', fOut: CREASE() + silkO('.6') }); M.tail = M.sash;
    M.sleeve = H.mk({ fPars: 'float fh(vec2 t){return .014*rdg(t.x*30.+t.y*6.,1.1)*t.y;}', fNormal: BUMP, fColor: 'diffuseColor.rgb=cA;{float y=(1.-vH.y);diffuseColor.rgb=mix(diffuseColor.rgb,cC,step(y,.080));diffuseColor.rgb=mix(diffuseColor.rgb,tr,ln(y-.088,.005));if(!gl_FrontFacing)diffuseColor.rgb=cA*.6;}', fOut: CREASE() + silkO('.3') }, '.3');
    legwear(H, { trim: 0 }); const T = tunic(H, blouse(AT, W, { base: .012, waist: .010 }), (x, y) => y < W - .07 || abs(x) > WR - .045 || (y > N + .012 && abs(x) < .06), M.tunic), B = bands(H, T, W), C = CROSS(N, W);
    B.strip(C.slice(0, 6), .0190, .008, M.strip, { k: -1 }); B.strip(C, .0210, .012, M.strip); B.ring(W + .010, .036, .008, .022, M.sash);
    skirts(H, scene, W, { hem: AT.anL.y + .07, fx: .27, fz: .25, mat: M.skirt }, { a0: t => .10 + .22 * t, a1: t => PI * 2 - .10 - .12 * t, hem: () => .10, fx: .34, fz: .33, off: .040, mat: M.coat }); tail(H, scene, .25, .62, .020, M.tail); tail(H, scene, 6.1, .56, .020, M.tail);
    sleeves(H, scene, M.sleeve); this.age(scene, J); const g = this.sword = new THREE.Group(); g.position.set(.013, -.070, .012); J.wrR.add(g); this.cane(g, scene); finish(this, [.16, .15, .16]);
  }
  cane(g, scene) { // 옹이 진 고목 지팡이
    const { M } = this, k = (p, w, wf) => mesh(sweepGeo(p, w, w, V(0, 1, .01), 60, 10, wf), M.wood, g); k([[.0, 0, -1.415], [.004, 0, -1.02], [-.006, .004, -.6], [.004, -.004, -.2], [-.002, .002, .1], [.008, .010, .45], [-.010, .030, .70], [.0, .075, .86], [.0, .115, .84], [.0, .115, .76], [0, .085, .73]], .0165, u => .85 + .22 * sin(u * 34) * sin(u * 13) + .35 * smooth(.6, .8, u) * (1 - .8 * smooth(.85, 1, u))); k([[0, .02, .62], [.012, -.015, .70], [.006, -.045, .80]], .010, u => 1 - u * .85); mesh(new THREE.SphereGeometry(.030, 14, 11), M.wood, g, [0, .060, .775]); this.chains.push(tuft(scene, g, [0, .09, .72], .20, .007, M.tassel));
  }
  age(scene, J) { // 상투, 긴 눈썹, 가슴까지 내려오는 수염
    const { M } = this, h = J.head; { const k = new THREE.Group(); k.position.set(0, .188, -.045); k.rotation.x = -.14; h.add(k); const B = [[.024, 0], [.021, .014], [.031, .026], [.036, .042], [.031, .058], [.018, .068], [.001, .071]]; mesh(new THREE.LatheGeometry(new THREE.SplineCurve(B.map(q => new THREE.Vector2(...q))).getPoints(28), 40), M.knot, k); for (const [a0, y0, y1] of [[.3, .030, .060], [2.4, .056, .032], [4.5, .034, .062]]) mesh(sweepGeo(Array.from({ length: 16 }, (_, i) => { const u = i / 15, a = a0 + u * 2.3, y = lerp(y0, y1, u), r = .0365 * Math.sqrt(max(.05, 1 - pow((y - .042) / .034, 2))) - .001; return [sin(a) * r, y, cos(a) * r]; }), .0085, .0040, V(0, 1, 0), 30, 8, u => sin(PI * min_(u * .9 + .05))), M.knot, k); mesh(rod([[.001, -.072], [.0026, -.066], [.0036, .048], [.0066, .060], [.001, .070]]).rotateY(PI / 2), M.metal, k, [0, .040, 0]); } // 틀어 올린 상투 mesh(new THREE.TorusGeometry(.022, .0055, 8, 24).rotateX(PI / 2), M.sash, h, [0, .202, -.046]); 
    const add = (at, l, w, dir, o = {}) => { const c = new Chain(scene, h, at, 10, l, w, o.t || .006, M.beard, { soft: .3, dir, stiff: .55, g: 11, air: .8, wf: u => (.55 + .45 * smooth(0, .3, u)) * pow(1 - u, .75) + .02, ...o }); this.chains.push(c); };
    mesh(sweepGeo([[-.070, .030, .012], [-.062, -.012, .034], [-.040, -.046, .062], [0, -.062, .084], [.040, -.046, .062], [.062, -.012, .034], [.070, .030, .012]], .026, .013, V(0, .5, 1), 48, 12, u => .25 + .75 * sin(u * PI)), M.beard, h); // 턱선을 덮는 수염 바탕
    for (const [x, l, w] of [[0, .34, .034], [-.012, .36, .030], [.012, .36, .030], [-.024, .32, .030], [.024, .32, .030], [-.036, .26, .026], [.036, .26, .026], [-.048, .20, .022], [.048, .20, .022], [-.058, .13, .016], [.058, .13, .016]]) add([x, -.052 + abs(x) * .75, .078 - abs(x) * .85], l, w, [x * 1.2, -1, .30 - abs(x) * 4.5 + (abs(x) > .01 && abs(x) < .02 ? -.08 : 0)]); for (const s of [-1, 1]) { add([s * .058, .080, .086], .050, .0038, [s * 1.3, -.40, -.15], { stiff: .95, t: .0022 }); } mane(this, scene, [0, .120, -.105], { n: 7, len: .52, w: .034, t: .012, dir: [0, -1, -.4], spread: .05, fan: .25, mat: M.beard });
  }
  skinCloth(dt) { for (const S of ['R', 'L']) wide(this, S, dt, { h: .30, r: [.042, .054, .022] }); }
  grips() { this.fist('R'); this.bodyR.pose('L', [.20, .26, .32, .40], .3); }
  setGear() { gear(this, CANE, GARB); } // 비전투 인물이라 장비는 늘 같다
  bladePoints(a, b) { this.sword.localToWorld(a.set(0, 0, .5)); this.sword.localToWorld(b.set(0, 0, .8)); }
}
const min_ = x => Math.min(1, x); void max; void f3; void lerp;
