// 타일라: Partaevil의 "Taila"(CC BY 4.0)를 원본 디자인 그대로 옮긴 캐릭터. 재질, 검, 공격 박자만 게임용으로 새로 만들었다
import * as THREE from 'three';
import { V, PI, sin, toon, mesh, smooth } from './util.js';
import { loadModel } from './body.js';
import { Hero, CLIPS } from './hero.js';
import * as DATA from '../model/taila/taila.js';

const loader = new THREE.TextureLoader(), tex = n => { const t = loader.load(new URL(`../model/taila/${n}.webp`, import.meta.url).href); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

// 공격 박자: 짧고 빠르게 베고, 낮은 자세로 여운을 길게 둔다. 이어서 누르면 여운은 건너뛴다
const low = (p, d) => ({ ...p, off: [p.off[0], p.off[1] - d, p.off[2]], hpR: [p.hpR[0] - Math.sign(p.hpR[0] || 1) * -d * .9, ...p.hpR.slice(1)], knR: [p.knR[0] + d * 1.7, 0, 0], hpL: [p.hpL[0] + Math.sign(p.hpL[0] || 1) * d * .5, ...p.hpL.slice(1)], knL: [p.knL[0] + d * 1.5, 0, 0] });
const beat = (c, d, hold, fast = .8, o = {}) => { const k = c.keys, n = k.length - 2, hit = k[n], H = hit[0] * fast; return { ...c, ...o, dur: H + hold, cancel: c.cancel, keys: [...k.slice(0, n).map(([t, p]) => [t * fast, p]), [H, hit[1]], [H + .14, low(hit[1], d)], [H + hold, low(hit[1], d * .8)]], hits: c.hits.map(h => ({ ...h, t: h.t * fast })), move: [c.move[0] * fast, c.move[1], c.move[2] * 1.12] }; };
const TCLIPS = { a1: beat(CLIPS.a1, .07, .62), a2: beat(CLIPS.a2, .06, .62), a3: beat(CLIPS.a3, .05, .7, .85, { shout: 1 }), a5: beat(CLIPS.a5, .04, .8, .8, { shout: 1, heavy: 1 }) };

// 날이 +Z. 어두운 외날에 빛나는 날끝
function starblade(parent, M, outline = true) {
  const ex = (pts, t, m, o = outline) => { const s = new THREE.Shape(pts.map(p => new THREE.Vector2(...p))), g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: true, bevelThickness: .0025, bevelSize: .0025, bevelSegments: 1 }); g.translate(0, 0, -t / 2); g.rotateX(PI / 2); return mesh(g, m, parent, null, o); };
  ex([[-.016, .08], [.012, .08], [.012, .8], [-.004, .93], [-.016, .84]], .005, M.dark); ex([[.0145, .12], [.021, .13], [.021, .82], [-.003, .985], [-.004, .955], [.0145, .81]], .002, M.edge, false); ex([[-.011, .13], [-.006, .13], [-.006, .62], [-.011, .6]], .0075, M.edge, false);
  ex([[-.03, .035], [.03, .035], [.036, .06], [.02, .082], [-.024, .1], [-.034, .06]], .022, M.metal); ex([[-.02, .045], [.02, .045], [.02, .062], [-.02, .062]], .029, M.accent, false);
  const g = new THREE.CylinderGeometry(.0125, .0125, .16, 10).rotateX(PI / 2); mesh(g, M.grip, parent, [0, 0, -.045], outline); ex([[-.018, -.15], [.018, -.15], [.014, -.12], [-.014, -.12]], .022, M.metal);
}

export class Taila extends Hero {
  constructor(parent) { super(parent, loadModel(DATA, 'taila/')); this.clips = TCLIPS; this.mood = 1; this.draw = 1; }
  stand(t, br) {
    return { hips: [0, .12, -.05], spine: [-.02, -.06, .05], chest: [-.03 + br * .022, -.04, .02], head: [.02 + sin(t * .6) * .03, sin(t * .37) * .18, -.04], shR: [.1, 0, -.42 - br * .01], elR: [-.3, 0, .16], shL: [.02, 0, .44 + br * .01], elL: [-.36, 0, -.16], hpL: [-.1, .24, .1], knL: [.14, 0, 0], anL: [-.04, 0, 0], hpR: [.02, -.1, .03], off: [.012, -.004 + br * .005, 0] };
  }
  build(scene, AT, J) {
    const B = this.bodyR, { geometry } = this.mdl, U = this.hemU = { hP: { value: 1 }, rimC: { value: new THREE.Color(0xffb27a) }, trim: { value: new THREE.Color() }, tint: { value: new THREE.Color(1, 1, 1) }, dye: { value: 0 } };
    // 빛을 받는 쪽 윤곽에만 얇게 걸리는 역광. 싸울 때 무기 색으로 물든다
    const pars = 'uniform float hP,dye;uniform vec3 rimC,trim,tint;', edge = k => `{vec3 N=normalize(normal),E=normalize(vViewPosition);float f=1.-clamp(dot(N,E),0.,1.);
      #if NUM_DIR_LIGHTS>0
      float l=smoothstep(-.35,.5,dot(N,directionalLights[0].direction));
      #else
      float l=1.;
      #endif
      outgoingLight=mix(outgoingLight,outgoingLight/(1.-min(f,.8)*.75),${k}*.34);outgoingLight+=mix(vec3(1.,.86,.72),rimC,.25+.75*hP)*smoothstep(.66,.78,f)*(.08+l*(.3+.4*hP))*${k};}`;
    const mk = (n, shade, k, o = {}) => toon(0xffffff, { rim: 0, shade, map: tex(n), uniforms: U, fPars: pars, fOut: edge(k), ...o });
    const dye = 'diffuseColor.rgb=diffuseColor.rgb*.9/(1.+max(diffuseColor.rgb-.45,vec3(0.))*.6);{float o=smoothstep(.12,.3,diffuseColor.r-diffuseColor.b);float g=dot(diffuseColor.rgb,vec3(.33));diffuseColor.rgb=mix(diffuseColor.rgb*tint*mix(vec3(1.),vec3(.88,.68,1.15),o),trim*g*2.6,o*dye);}', cl = { fColor: dye, side: THREE.DoubleSide };
    const M = this.M = {
      face: mk('face', '.2,.06,.03', '.25'), body: mk('body', '.16,.05,.04', '.7', { vPars: 'varying vec3 vR;', vBegin: 'vR=position;', fPars: pars + 'varying vec3 vR;', fColor: 'if(vR.y>.79&&abs(vR.x)<.24&&vR.y<1.25)diffuseColor.rgb=mix(vec3(.018,.018,.024),vec3(.1,.1,.13),step(vR.y,.797));' /* 치마 속 반바지 */ }), hair: mk('hair', '.16,.03,.05', '.75', { side: THREE.DoubleSide, fColor: 'diffuseColor.rgb*=vec3(.86,.72,1.05);' }), clothA: mk('clothA', '.03,.05,.16', '1.', cl), clothB: mk('clothB', '.03,.05,.14', '1.', cl), clothC: mk('clothC', '.03,.05,.14', '1.', cl),
      dark: toon(0x161824, { rim: .25 }), metal: toon(0x56607c, { rim: .3 }), accent: toon(0xe08038, { rim: .3 }), grip: toon(0x1c1d26, { rim: .3 }), edge: new THREE.MeshBasicMaterial({ color: 0xffffff }), blade: new THREE.MeshStandardMaterial(),
    };
    M.face.emissive.set(0x1c1210); M.body.emissive.set(0x140d0c);
    const put = (n, m, w) => { const o = B.add(geometry(n), m, !!w, true); if (w) { o.children[0].material.uniforms.w.value = w; } return o; };
    put('face', M.face, .0011); for (const k of ['body', 'hair', 'clothA', 'clothB', 'clothC']) put(k, M[k], .0014);
    M.hair.userData.out.uniforms.col.value = new THREE.Color(1.2, .45, .16); M.face.userData.out.uniforms.col.value = new THREE.Color(1.6, .8, .55);
    const flat = (c, map) => new THREE.MeshBasicMaterial({ color: c, map: map || null, side: THREE.DoubleSide }); for (const [k, m] of [['iris', flat(0xf2e6dc, tex('iris'))], ['spark', flat(0xffffff)], ['lash', flat(0x120b10)]]) B.add(geometry(k), m, false).castShadow = false;
    const ex = B.express.bind(B); B.express = (w, dt) => ex({ browAngry: .3, ...w }, dt); // 평소에도 눈썹이 처지지 않게
    this.dyn.push(...B.meshes);
    this.sword = new THREE.Group(); this.sword.position.set(.018, -.078, .03); J.wrR.add(this.sword); starblade(this.sword, M);
  }
  setGear(w, a) { const u = this.hemU, M = this.M; u.rimC.value.set(w.mid).lerp(new THREE.Color(1, 1, 1), .25); M.edge.color.set(w.mid).multiplyScalar(1.5); u.dye.value = a.dye ? 1 : 0; u.trim.value.set(a.hem); u.tint.value.set(a.tint ?? 0xffffff); M.accent.color.set(a.hem); }
  setArmed(v) { if (this.armed === v) return; this.armed = v; this.sword.visible = v; this.draw = v ? 0 : 1; this.bodyR.pose('R', v ? [1, 1, 1, 1] : [.1, .16, .2, .26], v ? 1 : .2); this.bodyR.pose('L', [.1, .16, .2, .26], .2); }
  update(dt, s) { // 머리카락이 얼굴 앞으로 쏟아지지 않게 막는 구
    if (!this.hairCaps[2]) this.hairCaps.push({ a: V(), b: V(), r: .1 }); const c = this.hairCaps[2]; this.J.head.localToWorld(c.a.set(0, .11, .055)); this.J.head.localToWorld(c.b.set(0, .03, .05)); super.update(dt, s);
  }
  skinCloth(dt) { this.draw = Math.min(1, this.draw + dt * 6); const k = smooth(0, 1, this.draw); this.sword.scale.set(k, k, .02 + .98 * k); } // 검은 빛처럼 손에서 뻗어 나온다
}
