// 1장 단풍숲 운검문: 가을 해질녘, 돌길과 비무대
import * as THREE from 'three';
import { V, sin, cos, PI, max, min, abs, pow, sqrt, hypot, atan2, clamp, lerp, smooth, rng, noise, fbm, patch, merge, uTime, GLSL_NOISE } from '../util.js';
import { SIZE, SUN, sunView, colliders, C, leafMat, roof, box, cyl, mapleGeo, pineGeo, bambooGeo, ROCKCUT } from './common.js';

const ARENA = 13;
export const pathX = z => sin(z * .07) * 5.5 * smooth(8, 30, abs(z));
const pathMask = (x, z) => (1 - smooth(1.2, 3.2, abs(x - pathX(z)) + (noise(x * .8, z * .8) - .5) * 1.4)) * smooth(-40, -28, z);
function hill(x, z) {
  const r = hypot(x, z); let h = (fbm(x * .022 + 5, z * .022 + 9) - .47) * 13 + (noise(x * .16, z * .16) - .5) * .5;
  h *= smooth(ARENA - 1, 40, r) * .85 + .02; h *= 1 - .82 * (1 - smooth(2, 9, abs(x - pathX(z)))) * smooth(-50, -30, z);
  h += pow(smooth(42, 100, abs(x)), 1.5) * 26 * smooth(-75, -20, z) + smooth(62, 110, z) * 22; return h - smooth(44, 95, -z) * 42;
}
export function groundAt(x, z) { const r = hypot(x, z); let h = hill(x, z); if (r < ARENA) h = max(h, .42); else if (r < ARENA + 1.1) h = max(h, .42 - floorStep((r - ARENA) / 1.1) * .42); return h; }
const floorStep = t => Math.floor(t * 3) / 3; // 보이는 돌단과 같은 높이

const GROUND = `
vec3 groundCol(vec2 p,float path){
  float a=fb(p*.09),b=fb(p*.5+7.),c=vn(p*3.1);
  vec3 g=mix(vec3(.17,.135,.055),vec3(.115,.125,.045),smoothstep(.35,.65,a));
  g=mix(g,vec3(.25,.105,.045),smoothstep(.5,.75,b)*.75);
  vec3 d=mix(vec3(.21,.145,.115),vec3(.32,.235,.19),b*.7+c*.3);
  return mix(g,d,path);}`;

function* build(scene, W) {
  const R = rng(42);
  /* 하늘 */
  const sky = new THREE.Mesh(new THREE.SphereGeometry(700, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { sun: { value: SUN }, uTime },
    vertexShader: `varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec3 d;uniform vec3 sun;uniform float uTime;${GLSL_NOISE}
      void main(){vec3 r=normalize(d);float h=max(r.y,0.);float s=max(dot(r,sun),0.);
      vec3 c=mix(vec3(.62,.45,.42),vec3(.33,.36,.55),smoothstep(0.,.32,h));c=mix(c,vec3(.13,.2,.42),smoothstep(.25,.9,h));
      vec2 q=r.xz/(h+.16);float n=fb(q*.9+uTime*.006),m=fb(q*2.3-uTime*.01+4.);float cl=smoothstep(.46,.8,n*.75+m*.4)*smoothstep(.02,.22,h);
      vec3 cc=mix(vec3(.44,.36,.46),vec3(1.05,.82,.68),smoothstep(.3,.75,m)+s*.35);c=mix(c,cc,cl*.8);
      c+=vec3(1.,.62,.36)*(pow(s,5.)*.35+pow(s,40.)*.6)+vec3(1.,.86,.65)*smoothstep(.9988,.9995,s)*9.;gl_FragColor=vec4(c,1.);}` }));
  sky.renderOrder = -10; scene.add(sky); W.sky = sky;
  scene.fog = new THREE.FogExp2(new THREE.Color(.5, .385, .4), .0125);
  scene.add(new THREE.HemisphereLight(0xb9bfe8, 0x8a5a48, 1.55));
  const sun = W.sun = new THREE.DirectionalLight(0xffd3a0, 3.9); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .035; Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 150 }); scene.add(sun, sun.target);

  /* 지형 + 풀 밀도 지도 */
  const N = 512, bake = new Uint16Array(N * N * 4), hf = THREE.DataUtils.toHalfFloat;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = ((i + .5) / N - .5) * SIZE, z = ((j + .5) / N - .5) * SIZE, k = (j * N + i) * 4, r = hypot(x, z), pm = pathMask(x, z); bake[k] = hf(hill(x, z)); bake[k + 1] = hf((1 - pm) * smooth(ARENA + 1.3, ARENA + 2.6, r) * smooth(.32, .55, fbm(x * .11 + 3, z * .11, 3))); bake[k + 2] = hf(max(pm, 1 - smooth(ARENA + .5, ARENA + 3.2, r + noise(x, z) * 1.5))); bake[k + 3] = hf(1); }
  const map = new THREE.DataTexture(bake, N, N, THREE.RGBAFormat, THREE.HalfFloatType); map.minFilter = map.magFilter = THREE.LinearFilter; map.needsUpdate = true;
  const mapU = { uMap: { value: map } };
  const tg = new THREE.PlaneGeometry(SIZE, SIZE, 240, 240); tg.rotateX(-PI / 2); const tp = tg.attributes.position; for (let i = 0; i < tp.count; i++) tp.setY(i, hill(tp.getX(i), tp.getZ(i))); tg.computeVertexNormals();
  const terrain = new THREE.Mesh(tg, patch(new THREE.MeshLambertMaterial(), { uniforms: mapU, fPars: `uniform sampler2D uMap;${GROUND}`,
    fColor: `{vec4 b=texture2D(uMap,vWp.xz/${SIZE}.+.5);vec3 c=groundCol(vWp.xz,b.b);
      float e=.025,h0=vn(vWp.xz*5.)*.6+vn(vWp.xz*17.)*.5+vn(vWp.xz*41.)*.3,h1=vn((vWp.xz+vec2(e,e))*5.)*.6+vn((vWp.xz+vec2(e,e))*17.)*.5+vn((vWp.xz+vec2(e,e))*41.)*.3;c*=1.+(h1-h0)*.9; // 잔돌 요철
      vec2 q=vWp.xz*3.2,iq=floor(q);float rr=h21(iq);vec2 f=fract(q)-.5+vec2(rr-.5,h21(iq+9.)-.5)*.5;float lf=(1.-smoothstep(.14,.2,abs(f.x+f.y*(rr*2.-1.))+abs(f.y)*.7))*step(.62,rr); // 낙엽
      c=mix(c,mix(vec3(.5,.13,.03),vec3(.55,.33,.06),h21(iq+3.)),lf*.8);diffuseColor.rgb=c*1.25;}` }));
  terrain.receiveShadow = true; terrain.material.userData.tex = { map }; scene.add(terrain);

  yield;
  /* 풀: 카메라 주변만 따라다니는 인스턴스 */
  const T = 46, gc = 42000, bl = [], bi = [], BL = 4;
  for (let b = 0; b < BL; b++) { const a = b / BL * PI * 2 + .4, o = .05; const cx = cos(a) * o, cz = sin(a) * o, rx = cos(a + 1.3), rz = sin(a + 1.3), k = bl.length / 3; [[-1, 0], [1, 0], [-.75, .5], [.75, .5], [0, 1]].forEach(([s, y]) => bl.push(cx * (1 + y * 2.6) + rx * s * .019, y, cz * (1 + y * 2.6) + rz * s * .019)); bi.push(k, k + 1, k + 2, k + 1, k + 3, k + 2, k + 2, k + 3, k + 4); }
  const gg = new THREE.InstancedBufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(bl, 3)); gg.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(bl.length).fill(0).map((_, i) => i % 3 === 1 ? 1 : 0), 3)); gg.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(bl.length / 3 * 2), 2)); gg.setIndex(bi);
  const off = new Float32Array(gc * 4); for (let i = 0; i < gc; i++) { off[i * 4] = R() * T; off[i * 4 + 1] = R() * T; off[i * 4 + 2] = R(); off[i * 4 + 3] = R(); } gg.setAttribute('aO', new THREE.InstancedBufferAttribute(off, 4)); gg.instanceCount = gc;
  W.grassU = { uC: { value: V() }, uP: { value: V() } };
  const grass = W.grass = new THREE.Mesh(gg, patch(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), { noFlip: true, uniforms: { ...mapU, ...W.grassU, sunV: sunView },
    vPars: `uniform sampler2D uMap;uniform vec3 uC,uP;attribute vec4 aO;varying float vY,vR;`,
    vBegin: `{vec2 w=mod(aO.xy-uC.xz+${T / 2}.,${T}.)-${T / 2}.+uC.xz;vec4 b=texture2D(uMap,w/${SIZE}.+.5);
      float ds=distance(w,uC.xz)/${T / 2}.;float big=fb(w*.35);float sz=step(aO.z*.92,b.g)*(1.-smoothstep(.75,1.,ds))*(.45+.55*b.g);
      float H=(.2+.42*aO.w*aO.w+.3*smoothstep(.45,.75,big))*sz;float an=aO.z*41.;vec3 l=position;l.xz=mat2(cos(an),sin(an),-sin(an),cos(an))*l.xz*(.7+.6*aO.w)*min(sz*3.,1.);
      float y=position.y,wv=sin(uTime*1.6+w.x*.35+w.y*.25)*.5+sin(uTime*3.1+w.x*1.1+aO.z*6.)*.22+.35;
      vec2 bd=vec2(.32,.18)*wv;vec2 dp=w-uP.xz;float pd=length(dp);bd+=dp/max(pd,.01)*(1.-smoothstep(.25,1.05,pd))*1.3*(1.-smoothstep(.5,1.5,abs(uP.y-b.r)));
      l.y=y*H*(1.-.25*dot(bd,bd));l.xz+=bd*y*y*H;transformed=vec3(w.x,b.r-.02,w.y)+l;vY=y;vR=aO.w*.5+big*.5;}`,
    fPars: `varying float vY,vR;uniform vec3 sunV;${GROUND}`,
    fColor: `{vec3 b=groundCol(vWp.xz,0.)*1.25;vec3 tip=mix(vec3(.62,.42,.15),vec3(.36,.37,.12),smoothstep(.4,.62,fb(vWp.xz*.09)));tip=mix(tip,vec3(.66,.28,.12),smoothstep(.62,.8,vR));diffuseColor.rgb=mix(b*.8,tip,vY*vY*.85+.1*vY);}`,
    fOut: `outgoingLight+=diffuseColor.rgb*vec3(1.3,.95,.6)*vY*.7*pow(clamp(dot(normalize(-vViewPosition),sunV),0.,1.),4.);` }));
  grass.frustumCulled = false; grass.receiveShadow = true; scene.add(grass);

  yield;
  /* 나무 */
  const barkM = patch(new THREE.MeshLambertMaterial({ vertexColors: true }), { fColor: `diffuseColor.rgb*=.65+.6*fb(vec2(vWp.x*7.+vWp.z*7.,vWp.y*1.3));` });
  const place = (geoT, geoL, matL, list, tint) => {
    const mk = (g, m) => { const im = new THREE.InstancedMesh(g, m, list.length); im.castShadow = im.receiveShadow = true; const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(); list.forEach((t, i) => { e.set(t.tx || 0, t.r, t.tz || 0); M.compose(V(t.x, hill(t.x, t.z) - .12, t.z), q.setFromEuler(e), V(t.s, t.s * (t.sy || 1), t.s)); im.setMatrixAt(i, M); }); scene.add(im); return im; };
    mk(geoT, barkM); const l = mk(geoL, matL); list.forEach((t, i) => l.setColorAt(i, tint(t)));
  };
  const spots = []; const free = (x, z, d) => hypot(x, z) > ARENA + 4 && pathMask(x, z) < .05 && abs(x - pathX(z)) > (z > 12 ? 6.5 : 3.8) && spots.every(s => hypot(s.x - x, s.z - z) > d) && z > -62;
  const scatter = (n, d, cond, s0, s1, tag) => { const out = []; for (let k = 0; k < 6000 && out.length < n; k++) { const a = R() * PI * 2, q = 12 + sqrt(R()) * 88, x = cos(a) * q, z = sin(a) * q; if (!free(x, z, d) || !cond(x, z)) continue; const o = { x, z, r: R() * 7, s: lerp(s0, s1, R()), tx: (R() - .5) * .1, tz: (R() - .5) * .1, v: R() }; spots.push(o); out.push(o); colliders.push({ x, z, r: tag === 'bamboo' ? .12 : .34 * o.s }); } return out; };
  const inB = (x, z) => hypot(x + 27, z - 16) < 11;
  // 구도를 위해 직접 심은 나무
  const hand = [[-7.5, 31, 1.15], [14.5, 28, 1.15], [-17, 9, 1.2], [16.5, -8, 1.25], [-15, -13, 1.1], [17, 10, 1.0]].map(([x, z, s]) => { const o = { x, z, r: R() * 7, s, v: R() }; spots.push(o); colliders.push({ x, z, r: .36 }); return o; });
  const mp = [...hand, ...scatter(62, 5, (x, z) => !inB(x, z), .85, 1.45)], pn = scatter(78, 4.2, (x, z) => !inB(x, z) && hypot(x, z) > 24, .85, 1.6), bm = scatter(95, 1.05, inB, .85, 1.15, 'bamboo');
  const mm = leafMat('maple'), pm = leafMat('pine'), mapleC = [C(0xb5532f), C(0xc9743a), C(0xd69a4c), C(0x9c4a38)];
  [3, 8, 21].forEach((s, i) => { const [a, b] = mapleGeo(s); place(a, b, mm, mp.filter((_, k) => k % 3 === i), t => mapleC[(t.v * 4) | 0].clone().multiplyScalar(.95)); });
  [5, 9].forEach((s, i) => { const [a, b] = pineGeo(s); place(a, b, pm, pn.filter((_, k) => k % 2 === i), t => C(0x4c6a3a).lerp(C(0x6d7435), t.v)); });
  { const [a, b] = bambooGeo(4); place(a, b, leafMat('bamboo'), bm, t => C(0x8fa845).lerp(C(0xc2b25a), t.v)); }

  /* 바위 */
  const stoneM = patch(new THREE.MeshLambertMaterial({ vertexColors: true }), { vPars: 'varying vec3 vN;', vNormal: `vec3 objectNormal=vec3(normal);
      #ifdef USE_INSTANCING
      vN=normalize(mat3(instanceMatrix)*normal);
      #else
      vN=normal;
      #endif`, fPars: 'varying vec3 vN;', fColor: `{float n=fb(vWp.xz*1.7+vWp.y*2.3),m=fb(vWp.zy*5.+vWp.x*4.);diffuseColor.rgb*=.62+.75*(n*.5+m*.5);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.15,.155,.05),smoothstep(.52,.7,n)*smoothstep(.35,.9,normalize(vN).y)*.5);}` });
  for (const seed of [1, 2]) { const g = new THREE.IcosahedronGeometry(1, 4), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = V().fromBufferAttribute(p, i).normalize(); let d = 1; for (const c of ROCKCUT) { const k = v.dot(c) * 1.0; d = min(d, (seed === 1 ? .72 : .8) / max(k, .01)); } d += (fbm(v.x * 3 + seed * 9 + v.y * 2, v.z * 3 + v.y) - .5) * .22; p.setXYZ(i, v.x * d, v.y * d * .75, v.z * d); } g.computeVertexNormals(); g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(p.count * 3).fill(.36).map((v, i) => i % 3 === 2 ? .37 : i % 3 ? .325 : .36), 3));
    const L = []; for (let k = 0; k < 900 && L.length < 60; k++) { const a = R() * 7, q = 15 + sqrt(R()) * 65, x = cos(a) * q, z = sin(a) * q, s = pow(R(), 3) * 2.3 + .18; if (abs(x - pathX(z)) < 2.6 + s || hypot(x, z) < ARENA + 2 + s) continue; L.push([x, z, s]); if (s > .5) colliders.push({ x, z, r: s * .85 }); }
    const im = new THREE.InstancedMesh(g, stoneM, L.length), M = new THREE.Matrix4(); L.forEach(([x, z, s], i) => { M.compose(V(x, hill(x, z) + s * .12, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(R() * .5, R() * 7, R() * .5)), V(s, s * (.8 + R() * .5), s)); im.setMatrixAt(i, M); }); im.castShadow = im.receiveShadow = true; scene.add(im); }

  yield;
  /* 비무대 */
  const st = [], sc = [0x8d8288, 0x9a8d8e, 0x7f757c, 0xa39590];
  for (let i = 0; i < 3; i++) st.push(cyl(ARENA + 1.1 - i * .37, .42 - (2 - i) * .14 + .5, 0, -.5, 0, sc[i % 2 + 1], ARENA + 1.1 - i * .37 - .02, 72));
  let ring = 0; for (const [r0, r1, n] of [[0, 1.7, 1], [1.76, 4.2, 10], [4.26, 6.9, 18], [6.96, 9.6, 26], [9.66, 12.2, 34]]) { ring++; for (let i = 0; i < n; i++) { const a = PI * 2 / n, gp = n > 1 ? .035 / r1 : 0; const g = new THREE.RingGeometry(r0, r1, n > 1 ? 5 : 40, 1, i * a + ring * .3 + gp, a - gp * 2); g.rotateX(-PI / 2); g.translate(0, .425 + (R() < .15 ? .012 : 0), 0); st.push({ g, c: C(sc[(R() * 4) | 0]).multiplyScalar(ring === 1 ? .62 : .8 + R() * .3) }); } }
  const red_ = [], lant = [], lamp = (x, z, y = hill(x, z)) => { st.push(cyl(.3, .22, x, y - .1, z, 0x857c82, .26, 8), cyl(.11, .85, x, y + .1, z, 0x938a8e, .1, 8), cyl(.12, .16, x, y + .9, z, 0x857c82, .3, 6), cyl(.4, .3, x, y + 1.42, z, 0x7a7078, .05, 6), cyl(.05, .16, x, y + 1.7, z, 0x857c82, .01, 6)); for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; st.push(cyl(.03, .38, x + cos(a) * .22, y + 1.05, z + sin(a) * .22, 0x857c82, .03, 5)); } const g = new THREE.SphereGeometry(.13, 12, 10); g.translate(x, y + 1.24, z); lant.push(g); colliders.push({ x, z, r: .3 }); };
  for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2 + PI / 6; lamp(cos(a) * 12.3, sin(a) * 12.3, .5); } for (const z of [17, 28, 38, 50]) for (const s of [-1, 1]) lamp(pathX(z) + s * 3.1, z);
  for (let i = 0; i < 46; i++) { const z = 52 - i * .82; if (z < ARENA + 1.4) break; const x = pathX(z) + (R() - .5) * 1.3; const g = new THREE.CylinderGeometry(.5 + R() * .25, .6, .12, 7); g.scale(1.25, 1, .72); g.rotateY(R() * .7); g.translate(x, hill(x, z) + .015, z); st.push({ g, c: sc[(R() * 4) | 0] }); }

  /* 패루(문)와 정자 */
  const wood = [], tile = [], add = (list, o, x, y, z, ry) => list.forEach(e => { e.g.rotateY(ry); e.g.translate(x, y, z); o.push(e); });
  { const z = 23, x = pathX(z), y = hill(x, z), w = [], red = 0x7c2a24, dk = 0x3b2325, gd = 0xb08a4a;
    for (const px of [-4.6, -2.35, 2.35, 4.6]) { const h = abs(px) < 3 ? 5.3 : 3.9; w.push(cyl(.19, h, px, -.2, 0, red, .17)); st.push(cyl(.36, .55, x + px, y - .2, z, 0x857c82, .28, 10)); colliders.push({ x: x + px, z, r: .4 }); }
    w.push(box(5.6, .32, .26, 0, 4.7, 0, dk), box(5.2, .2, .2, 0, 3.95, 0, red), box(2.2, .74, .12, 0, 4.33, .02, 0x1b1d2c), box(2.34, .06, .16, 0, 4.72, .02, gd), box(2.34, .06, .16, 0, 3.96, .02, gd));
    for (const s of [-1, 1]) w.push(box(2.9, .26, .22, s * 3.6, 3.3, 0, dk), box(2.6, .16, .16, s * 3.5, 2.75, 0, red)); for (let i = -4; i <= 4; i++) w.push(box(.16, .3, .8, i * .62, 5.0, 0, i % 2 ? 0x2d5360 : gd));
    for (const s of [-1, 1]) for (let i = -1; i <= 1; i++) w.push(box(.14, .24, .6, s * 3.6 + i * .7, 3.55, 0, i % 2 ? 0x2d5360 : gd));
    add(w, wood, x, y, z, 0); add([{ g: roof(7, 2.3, 5.2, 1.0, .42).translate(0, 5.12, 0) }, { g: roof(3.5, 1.7, 2.4, .7, .3).translate(-3.7, 3.65, 0) }, { g: roof(3.5, 1.7, 2.4, .7, .3).translate(3.7, 3.65, 0) }], tile, x, y, z, 0); wood.push(box(5.3, .16, .2, x, y + 6.15, z, dk));
    for (const s of [-1, 1]) { const g = new THREE.SphereGeometry(.24, 14, 10); g.scale(1, 1.15, 1); g.translate(x + s * 1.55, y + 3.45, z); red_.push(g); wood.push(cyl(.012, .3, x + s * 1.55, y + 3.65, z, dk), cyl(.09, .05, x + s * 1.55, y + 3.7, z, gd), cyl(.09, .05, x + s * 1.55, y + 3.14, z, gd), cyl(.03, .4, x + s * 1.55, y + 2.76, z, 0xb02a24)); }
    const c = document.createElement('canvas'); c.width = 512; c.height = 160; const g = c.getContext('2d'); g.fillStyle = '#1b1d2c'; g.fillRect(0, 0, 512, 160); g.fillStyle = '#e6c67c'; g.font = '700 118px "Noto Serif KR","Nanum Myeongjo","Noto Serif CJK KR",serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('雲 劍 門', 256, 86); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Mesh(new THREE.PlaneGeometry(2.1, .656), new THREE.MeshLambertMaterial({ map: t })); s.position.set(x, y + 4.33, z + .09); scene.add(s); }
  { const x = 21, z = -21, y = hill(x, z) + .1, w = []; st.push(cyl(3.6, .7, x, y - .45, z, 0x857c82, 3.5, 6), cyl(3.2, .2, x, y + .25, z, 0x9a8d8e, 3.15, 6)); for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; w.push(cyl(.14, 3.1, cos(a) * 2.5, .3, sin(a) * 2.5, 0x7c2a24)); for (const h of [.75, 3.05]) if (h > 1 || i !== 4) w.push(box(2.5, .13, .1, cos(a + PI / 6) * 2.17, h, sin(a + PI / 6) * 2.17, 0x3b2325, -a - PI / 6 + PI / 2)); }
    add(w, wood, x, y, z, 0); add([{ g: roof(7.2, 7.2, .1, 2.3, .8).translate(0, 3.35, 0) }], tile, x, y, z, .5); wood.push(cyl(.16, .7, x, y + 5.5, z, 0xb08a4a, .02)); colliders.push({ x, z, r: 3.9 }); }
  const sm = (g, m) => { const q = new THREE.Mesh(g, m); q.castShadow = q.receiveShadow = true; scene.add(q); return q; };
  sm(merge(st), stoneM); sm(merge(wood), patch(new THREE.MeshLambertMaterial({ vertexColors: true }), { fColor: 'diffuseColor.rgb*=.7+.55*fb(vec2((vWp.x+vWp.z)*3.,vWp.y*9.));' }));
  sm(merge(tile), patch(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), { fColor: `{float r=abs(fract(vU.x*2.)-.5)*2.;float s=fract(vU.y*2.5);diffuseColor.rgb=vec3(.105,.125,.165)*(.45+.95*r)*(.75+.35*s)*(.7+.6*fb(vWp.xz*2.));}` }));
  const glow = (gs, c, i) => scene.add(new THREE.Mesh(merge(gs), new THREE.MeshBasicMaterial({ color: C(c).multiplyScalar(i) }))); glow(lant, 0xffa040, 2.6); glow(red_, 0xff3a1c, 1.7);

  yield;
  /* 먼 산: 안개 속 석봉 */
  const km = new THREE.ShaderMaterial({ fog: false, vertexColors: true, uniforms: { sun: { value: SUN } }, vertexShader: `varying vec3 n,w,c;void main(){n=normalize(normal);w=position;c=color;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec3 n,w,c;uniform vec3 sun;${GLSL_NOISE} void main(){float far=c.r;float r=fb(vec2(atan(w.x,w.z)*60.,w.y*.05))*.6+fb(w.xy*.16)*.5;vec3 k=mix(vec3(.13,.115,.15),vec3(.3,.2,.17),r);k=mix(k,vec3(.13,.14,.06),smoothstep(.35,.75,n.y+r*.4));k*=.75+1.25*max(dot(n,sun),0.);
      vec3 mist=mix(vec3(.55,.42,.42),vec3(.4,.39,.5),smoothstep(0.,120.,w.y));k=mix(k,mist,clamp(far+(1.-smoothstep(-32.,48.+far*40.,w.y+fb(w.xz*.03)*20.))*.95,0.,1.));gl_FragColor=vec4(k,1.);}` });
  const ks = []; for (let i = 0; i < 46; i++) { const a = PI + (i / 45 - .5) * 4.6 + (R() - .5) * .08, d = 135 + R() * 230, h = (55 + R() * 85) * (d / 230 * .6 + .5), r = 9 + R() * 17, g = new THREE.CylinderGeometry(r * .62, r * 1.25, h + 50, 22, 18), p = g.attributes.position, sd = R() * 99;
    for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k), t = y / (h + 50) + .5, an = atan2(z, x), q = 1 + (fbm(cos(an) * 1.6 + sd, sin(an) * 1.6 + t * 2.4, 4) - .5) * 1.15 - smooth(.8, 1, t) * .35; p.setXYZ(k, x * q, y + (t > .97 ? fbm(x * .2 + sd, z * .2) * 16 : 0), z * q); }
    g.computeVertexNormals(); g.translate(sin(a) * d, h / 2 - 45, cos(a) * d); ks.push({ g, c: C(0).setRGB(smooth(110, 400, d) * .72, 0, 0) }); }
  const kr = new THREE.Mesh(merge(ks), km); kr.frustumCulled = false; scene.add(kr);

  /* 흩날리는 단풍잎 */
  const lg = new THREE.InstancedBufferGeometry(), q0 = new THREE.PlaneGeometry(.11, .11); lg.index = q0.index; lg.setAttribute('position', q0.attributes.position); lg.setAttribute('uv', q0.attributes.uv); const la = new Float32Array(260 * 4).map(() => R()); lg.setAttribute('a', new THREE.InstancedBufferAttribute(la, 4)); lg.instanceCount = 260;
  const lm = new THREE.Mesh(lg, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uTime, uC: W.grassU.uC }, vertexShader: `attribute vec4 a;uniform float uTime;uniform vec3 uC;varying vec2 u;varying float r;void main(){u=uv-.5;r=a.w;vec3 B=vec3(34.,11.,34.);vec3 p=a.xyz*B+vec3(uTime*(.7+a.w),-uTime*(.45+a.x*.5),uTime*.4);p.x+=sin(uTime*.9+a.y*20.)*.8;p=mod(p-uC,B)-B*.5+uC+vec3(0.,3.,0.);float t=uTime*(1.5+a.z*2.)+a.x*9.;vec3 q=position;q.yz=mat2(cos(t),sin(t),-sin(t),cos(t))*q.yz;q.xy=mat2(cos(t*.7),sin(t*.7),-sin(t*.7),cos(t*.7))*q.xy;gl_Position=projectionMatrix*viewMatrix*vec4(p+q,1.);}`,
    fragmentShader: `varying vec2 u;varying float r;void main(){float an=atan(u.y,u.x),d=length(u);if(d>.28+.2*abs(cos(an*2.5)))discard;gl_FragColor=vec4(mix(vec3(.75,.13,.03),vec3(.95,.5,.1),r)*1.1,1.);}` })); lm.frustumCulled = false; scene.add(lm);
}

export default {
  info: { id: 'danpung', name: '단풍숲 운검문', hanja: '丹楓', spawn: [pathX(41), 41, PI], arena: [0, 0, ARENA], camps: [[19, 42], [-10, 19], [14, 17], [-20, -4], [-6, -24]],
    npc: [[pathX(37) - 3.4, 38.5, 2.2], [pathX(35) + 3.6, 35.5, -2.1], [-4.5, 26, 2.6]], chests: [[21, 53], [-24, 44], [25, 14], [-31, -33]], limit: 64, exit: [0, -30],
    pois: [{ x: pathX(23), z: 23, label: '운검문' }, { x: 21, z: -21, label: '단풍정' }, { x: -27, z: 16, label: '대숲' }],
    grade: { tint: [1, 1, 1], lift: [0, 0, 0], sat: 1 }, light: 1 },
  ground: groundAt, path: pathX, build,
  minimap(c) {
    c.fillStyle = '#4b3a30'; c.fillRect(0, 0, 400, 400); c.strokeStyle = '#a88a6c'; c.lineWidth = 9; c.beginPath(); for (let z = 95; z > -30; z -= 2) c.lineTo(200 + pathX(z) * 2, 200 + z * 2); c.stroke();
    c.fillStyle = '#8f8088'; c.beginPath(); c.arc(200, 200, ARENA * 2, 0, 7); c.fill(); c.strokeStyle = '#e0b96a'; c.lineWidth = 3; c.strokeRect(200 + pathX(23) * 2 - 10, 244, 20, 4); c.strokeRect(234, 150, 16, 16);
    for (const t of colliders) { c.fillStyle = t.r > .3 ? '#8e4527' : '#76803c'; c.beginPath(); c.arc(200 + t.x * 2, 200 + t.z * 2, 3.4, 0, 7); c.fill(); }
  },
};
