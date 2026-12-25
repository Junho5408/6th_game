// 2~6장 지역이 함께 쓰는 짓기 도구: 높이밭, 땅·풀·물·하늘·먼 산, 등불 빛 지도, 재질, 배치
import * as THREE from 'three';
import { V, sin, cos, PI, max, min, abs, pow, sqrt, hypot, atan2, floor, clamp, lerp, smooth, rng, noise, fbm, patch, sweepGeo, uTime, GLSL_NOISE } from '../util.js';
import { SIZE, SUN, sunView, colliders, now, C, leafTex, SWAY, ROCKCUT } from './common.js';

export const N = 512; const hf = THREE.DataUtils.toHalfFloat;
/* ---------- 형상 조각: {g 형상, c 색, k 재질 이름} ---------- */
export const B = (k, w, h, d, x, y, z, c, ry = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (ry) g.rotateY(ry); g.translate(x, y, z); return { g, c, k }; };
export const Y = (k, r, h, x, y, z, c, r2 = r, n = 12, open = false) => { const g = new THREE.CylinderGeometry(r2, r, h, n, 1, open); g.translate(x, y + h / 2, z); return { g, c, k }; };
export const S = (k, r, x, y, z, c, sx = 1, sy = 1, sz = 1, a = 12, b = 9) => { const g = new THREE.SphereGeometry(r, a, b); g.scale(sx, sy, sz); g.translate(x, y, z); return { g, c, k }; };
export const L = (k, pts, w, c, o = {}) => ({ g: sweepGeo(pts, w, o.t ?? w, o.ref || V(.13, .2, 1), o.n || 8, o.seg || 6, o.wf || (() => 1)), c, k });
const E3 = new THREE.Euler(), Q4 = new THREE.Quaternion(), M4 = new THREE.Matrix4(), P3 = V(), S3 = V();
export const mtx = (x, y, z, ry = 0, s = 1, rx = 0, rz = 0) => M4.compose(P3.set(x, y, z), Q4.setFromEuler(E3.set(rx, ry, rz, 'YXZ')), typeof s === 'number' ? S3.set(s, s, s) : S3.set(...s));
export const move = (list, x, y, z, ry = 0, s = 1, rx = 0, rz = 0) => { const m = mtx(x, y, z, ry, s, rx, rz).clone(); list.forEach(e => e.g.applyMatrix4(m)); return list; };
// 위아래로 색을 물들인다
export const shade = (e, y0, c0, y1, c1) => { const p = e.g.attributes.position, a = C(c0), b = C(c1), o = new Float32Array(p.count * 3), t = C(0); for (let i = 0; i < p.count; i++) { t.copy(a).lerp(b, smooth(y0, y1, p.getY(i))); o.set([t.r, t.g, t.b], i * 3); } e.g.setAttribute('color', new THREE.BufferAttribute(o, 3)); return e; };
export function fuse(list) { // util 의 merge 와 같지만 큰 묶음에 빠르다
  let n = 0, m = 0; for (const e of list) { const g = e.g || e; n += g.attributes.position.count; m += g.index ? g.index.count : g.attributes.position.count; }
  const P = new Float32Array(n * 3), O = new Float32Array(n * 3), U = new Float32Array(n * 2), K = new Float32Array(n * 3), I = new Uint32Array(m); let b = 0, q = 0; const t = C(0);
  for (const e of list) {
    const g = e.g || e, a = g.attributes, c = a.position.count; P.set(a.position.array, b * 3); O.set(a.normal.array, b * 3); if (a.uv) U.set(a.uv.array, b * 2);
    if (a.color) K.set(a.color.array, b * 3); else { t.set(e.c ?? 0xffffff); for (let i = 0; i < c; i++) { K[(b + i) * 3] = t.r; K[(b + i) * 3 + 1] = t.g; K[(b + i) * 3 + 2] = t.b; } }
    if (g.index) { const x = g.index.array; for (let i = 0; i < x.length; i++) I[q++] = x[i] + b; } else for (let i = 0; i < c; i++) I[q++] = i + b; b += c;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(O, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setAttribute('color', new THREE.BufferAttribute(K, 3)); g.setIndex(new THREE.BufferAttribute(I, 1)); return g;
}

const vN = `vec3 objectNormal=vec3(normal);
      #ifdef USE_INSTANCING
      vNw=normalize(mat3(instanceMatrix)*normal);
      #else
      vNw=normal;
      #endif`;
const FOG = `
#ifdef USE_FOG
{vec3 vd=vWp-cameraPosition;float ds=length(vd);vd/=max(ds,.001);float f=1.-exp(-fogDensity*fogDensity*ds*ds);
 f=max(f,(1.-exp(-ds*uMist.x))*uMist.y*smoothstep(uMist.w,uMist.z,vWp.y));gl_FragColor.rgb=mix(gl_FragColor.rgb,skyFog(vd),f);}
#endif`;

export class Kit {
  // def: {seed, path:[[x,z]..], pathW, flats:[{x,z,r,y,soft}], height(x,z,d), sky(GLSL), ground(GLSL), rock(GLSL), lamp:[r,g,b], mist:[밀도,최대,짙은 높이,옅은 높이], ...}
  constructor(root, W, def) {
    Object.assign(this, { root, W, def, R: rng(def.seed), parts: {}, decks: [], bins: new Map(), lamps: [], halos: [], flames: [], glints: [], spots: [], keeps: [], marks: [], mats: {} });
    SUN.set(...def.sunDir).normalize();
    const bake = this.bake = new Uint16Array(N * N * 4), map = this.map = new THREE.DataTexture(bake, N, N, THREE.RGBAFormat, THREE.HalfFloatType); map.minFilter = map.magFilter = THREE.LinearFilter;
    this.U = { uMap: { value: map }, uSun: { value: SUN }, sunV: sunView, uLamp: { value: V(...(def.lamp || [0, 0, 0])) }, uMist: { value: new THREE.Vector4(...(def.mist || [0, 0, 0, 1])) }, uFlash: W.flash = { value: 0 } };
    this.SKY = `uniform vec3 uSun;uniform float uFlash;${def.sky}
      vec3 skyFog(vec3 d){d.y=max(d.y,0.)+.015;return skyBase(normalize(d));}`;
    this.PARS = `uniform sampler2D uMap;uniform vec3 uLamp,sunV;uniform vec4 uMist;varying vec3 vNw;${this.SKY}
      vec4 mapAt(vec2 p){return texture2D(uMap,p/${SIZE}.+.5);}`;
    W.grassU = { uC: { value: V() }, uP: { value: V() } };
    now.ground = this.ground = (x, z) => this.at(x, z);
    this.field();
    // 진터·사람·상자 사이를 곧장 걸어도 막히지 않게 비워 두는 선분
    const I = def.info, sp = [I.spawn, ...I.camps, I.arena], near = p => sp.reduce((a, b) => hypot(b[0] - p[0], b[1] - p[1]) < hypot(a[0] - p[0], a[1] - p[1]) ? b : a); this.links = [...sp.slice(1).map((p, i) => [sp[i], p]), ...[...I.npc, ...I.chests, I.exit].map(p => [near(p), p])];
  }
  linkD(x, z) { let m = 1e9; for (const [a, b] of this.links) { const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)); m = min(m, hypot(x - a[0] - dx * t, z - a[1] - dz * t)); } return m; }
  /* ---- 높이밭 ---- */
  field() {
    const { def } = this, H = this.H = new Float32Array(N * N), D = this.D = new Float32Array(N * N), cr = def.path.length > 2 ? new THREE.CatmullRomCurve3(def.path.map(p => V(p[0], 0, p[1])), false, 'centripetal').getPoints(def.path.length * 7) : def.path.map(p => V(p[0], 0, p[1])); this.line = cr;
    const seg = cr.slice(1).map((b, i) => { const a = cr[i], dx = b.x - a.x, dz = b.z - a.z; return [a.x, a.z, dx, dz, 1 / (dx * dx + dz * dz || 1)]; });
    // 길까지 거리: 성긴 격자에서 구해 늘린다
    const G = 129, dg = new Float32Array(G * G); for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const x = (i / (G - 1) - .5) * SIZE, z = (j / (G - 1) - .5) * SIZE; let m = 1e9; for (const s of seg) { const t = clamp(((x - s[0]) * s[2] + (z - s[1]) * s[3]) * s[4]), ex = x - s[0] - s[2] * t, ez = z - s[1] - s[3] * t, d = ex * ex + ez * ez; if (d < m) m = d; } dg[j * G + i] = sqrt(m); }
    this.pd = (x, z) => { const u = clamp(x / SIZE + .5) * (G - 1), v = clamp(z / SIZE + .5) * (G - 1), i = min(floor(u), G - 2), j = min(floor(v), G - 2), f = u - i, g = v - j, k = j * G + i; return lerp(lerp(dg[k], dg[k + 1], f), lerp(dg[k + G], dg[k + G + 1], f), g); };
    const F = def.flats; for (const f of F) f.y ??= def.height(f.x, f.z, this.pd(f.x, f.z));
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = ((i + .5) / N - .5) * SIZE, z = ((j + .5) / N - .5) * SIZE, k = j * N + i, d = D[k] = this.pd(x, z); let h = def.height(x, z, d); for (const f of F) { const q = hypot(x - f.x, z - f.z), so = f.soft ?? 5; if (q < f.r + so) h = lerp(f.y, h, smooth(f.r, f.r + so, q)); } H[k] = def.carve ? def.carve(x, z, h) : h; }
    now.path = z => { let b = cr[0], m = 1e9; for (const p of cr) { const d = abs(p.z - z); if (d < m) { m = d; b = p; } } return b.x; };
  }
  hAt(x, z) { const H = this.H, u = clamp((x / SIZE + .5) * N - .5, 0, N - 1.001), v = clamp((z / SIZE + .5) * N - .5, 0, N - 1.001), i = floor(u), j = floor(v), f = u - i, g = v - j, k = j * N + i; return lerp(lerp(H[k], H[k + 1], f), lerp(H[k + N], H[k + N + 1], f), g); }
  at(x, z) { let h = this.hAt(x, z); const b = this.bins.get(floor(x / 8) * 1000 + floor(z / 8)); if (b) for (const d of b) { const y = d.at(x, z); if (y > h) h = y; } return h; }
  slope(x, z, e = .8) { return hypot(this.hAt(x + e, z) - this.hAt(x - e, z), this.hAt(x, z + e) - this.hAt(x, z - e)) / (2 * e); }
  // 디딜 수 있는 판: 네모(w,d,ry) 또는 원(r). y 는 숫자나 (lx,lz)=>높이
  deck({ x, z, w, d, r, ry = 0, y }) {
    const c = cos(ry), s = sin(ry), Yf = typeof y === 'function' ? y : () => y, o = { x, z, w, d, r, ry, at: (px, pz) => { const dx = px - x, dz = pz - z; if (r) return dx * dx + dz * dz <= r * r ? Yf(dx, dz) : -1e9; const lx = dx * c - dz * s, lz = dx * s + dz * c; return abs(lx) <= w / 2 && abs(lz) <= d / 2 ? Yf(lx, lz) : -1e9; } };
    this.decks.push(o); const R = r || hypot(w, d) / 2; for (let i = floor((x - R) / 8); i <= floor((x + R) / 8); i++) for (let j = floor((z - R) / 8); j <= floor((z + R) / 8); j++) { const k = i * 1000 + j; this.bins.has(k) ? this.bins.get(k).push(o) : this.bins.set(k, [o]); }
    this.marks.push(o); return o;
  }
  /* ---- 배치 ---- */
  col(x, z, r) { colliders.push({ x, z, r }); }
  // 제 좌표(ox,oz,ry) 안의 선분을 따라 충돌 원을 늘어놓는다
  wall(x0, z0, x1, z1, r, O) { const l = hypot(x1 - x0, z1 - z0), n = max(1, Math.ceil(l / (r * 1.7))); for (let i = 0; i <= n; i++) { const p = this.loc(lerp(x0, x1, i / n), lerp(z0, z1, i / n), O); this.col(p[0], p[1], r); } }
  loc(x, z, O) { if (!O) return [x, z]; const c = cos(O[2] || 0), s = sin(O[2] || 0); return [O[0] + x * c + z * s, O[1] - x * s + z * c]; }
  // 네모난 건물 둘레를 막는다
  block(x, z, w, d, ry = 0, r = .55) { const O = [x, z, ry], a = w / 2 - r * .6, b = d / 2 - r * .6; this.wall(-a, -b, a, -b, r, O); this.wall(-a, b, a, b, r, O); this.wall(-a, -b, -a, b, r, O); this.wall(a, -b, a, b, r, O); this.keep(x, z, hypot(w, d) / 2 + .8); this.marks.push({ x, z, w, d, ry, color: this.def.map.house || '#6a5140' }); }
  add(list, x = 0, y = 0, z = 0, ry = 0, s = 1, rx = 0, rz = 0) { if (x || y || z || ry || s !== 1 || rx || rz) move(list, x, y, z, ry, s, rx, rz); for (const e of list) (this.parts[e.k] ||= []).push(e); }
  keep(x, z, r) { this.keeps.push([x, z, r]); }
  free(x, z, d, pw = 4) { return this.pd(x, z) > pw && this.linkD(x, z) > 1.7 && this.def.flats.every(f => f.wild || hypot(f.x - x, f.z - z) > f.r + .8 + d * .2) && this.keeps.every(k => hypot(k[0] - x, k[1] - z) > k[2]) && this.spots.every(s => hypot(s.x - x, s.z - z) > d); }
  scatter(n, d, cond, o = {}) {
    const R = this.R, out = [], [s0, s1] = o.s || [1, 1], area = o.box || [-100, -100, 100, 100]; for (let k = 0; k < (o.tries || n * 40) && out.length < n; k++) {
      const x = lerp(area[0], area[2], R()), z = lerp(area[1], area[3], R()); if (!this.free(x, z, d, o.path ?? 4) || cond && !cond(x, z)) continue;
      const q = { x, z, r: R() * 7, s: lerp(s0, s1, pow(R(), o.pow || 1)), tx: (R() - .5) * (o.tilt ?? .1), tz: (R() - .5) * (o.tilt ?? .1), v: R() }; if (o.y) q.y = o.y(x, z, q); if (!o.loose) this.spots.push(q); out.push(q); if (o.col) this.col(x, z, o.col * q.s);
    } return out;
  }
  inst(geo, mat, list, tint, o = {}) {
    if (!list.length) return null; const im = new THREE.InstancedMesh(geo, mat, list.length); im.castShadow = o.cast !== false; im.receiveShadow = true;
    list.forEach((t, i) => { im.setMatrixAt(i, mtx(t.x, (t.y ?? this.hAt(t.x, t.z)) - (o.sink ?? .1) * (typeof t.s === 'number' ? t.s : 1), t.z, t.r || 0, t.sy ? [t.s, t.s * t.sy, t.s] : t.s ?? 1, t.tx || 0, t.tz || 0)); if (tint) im.setColorAt(i, tint(t)); }); if (o.order) im.renderOrder = o.order; this.root.add(im); return im;
  }
  mesh(g, m, cast = true, recv = true) { const q = new THREE.Mesh(g, m); q.castShadow = cast; q.receiveShadow = recv; this.root.add(q); return q; }
  /* ---- 재질 ---- */
  env(m, o = {}) { // 등불 빛, 밑동 그늘, 하늘색 안개를 함께 입힌 재질
    patch(m, { ...o, vNormal: vN, vPars: 'varying vec3 vNw;' + (o.vPars || ''), uniforms: { ...this.U, ...o.uniforms }, fPars: this.PARS + (o.fPars || ''),
      fColor: `${o.fColor || ''}${o.ao === 0 ? '' : `{float ao=smoothstep(-.1,${(o.aoH || 1.1).toFixed(2)},vWp.y-mapAt(vWp.xz).r);diffuseColor.rgb*=mix(${(o.ao ?? .55).toFixed(2)},1.,ao);}`}`,
      fOut: `${o.fOut || ''}${o.lamp === 0 ? '' : `{vec4 mb=mapAt(vWp.xz);outgoingLight+=diffuseColor.rgb*uLamp*mb.a*exp(-max(vWp.y-mb.r-2.2,0.)*.42);}`}${o.rim === 0 ? '' : `{float rf=pow(1.-abs(dot(normalize(normal),normalize(vViewPosition))),4.);outgoingLight+=skyBase(vec3(0.,.25,-.97))*rf*${(o.rim ?? .16).toFixed(2)};}`}` });
    const f = m.onBeforeCompile, key = this.def.id + (o.fog === 0 ? 'x' : 'f') + m.customProgramCacheKey(); m.onBeforeCompile = s => { f(s); s.fragmentShader = s.fragmentShader.replace('#include <fog_fragment>', FOG); }; m.customProgramCacheKey = () => key; (m.userData.tex ||= {}).map = this.map; return m;
  }
  lam(o = {}, m = {}) { return this.env(new THREE.MeshLambertMaterial({ vertexColors: true, ...m }), o); }
  leaf(kind, o = {}) {
    return this.env(new THREE.MeshLambertMaterial({ map: leafTex(kind), alphaTest: o.cut || .42, side: THREE.DoubleSide, vertexColors: true }), { noFlip: true, ao: 0, rim: 0, vBegin: o.sway === 0 ? '' : o.sway || SWAY, fColor: o.fColor,
      fOut: `outgoingLight+=diffuseColor.rgb*vec3(${(o.trans || [1.2, 1.1, .6]).map(x => x.toFixed(2))})*(${(o.amb ?? .14).toFixed(2)}+${(o.back ?? .9).toFixed(2)}*pow(clamp(dot(normalize(-vViewPosition),sunV),0.,1.),3.));` });
  }
  std() { // 지역마다 같은 이름으로 쓰는 기본 재질
    const d = this.def, top = d.top ? `{float tn=fb(vWp.xz*1.3+vWp.y);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(${d.top.c}),smoothstep(${d.top.k},normalize(vNw).y+(tn-.5)*${d.top.n ?? '.9'})*${d.top.a ?? '1.'});}` : '';
    const M = this.mats;
    M.stone ||= this.lam({ fColor: `{float n=.5*(fb(vWp.xy*1.4+vWp.z*.3)+fb(vWp.zy*1.4-vWp.x*.3)),m=fb(vWp.zy*5.+vWp.x*4.);diffuseColor.rgb*=.62+.75*(n*.5+m*.5);}${d.stoneFx || ''}${top}` });
    M.floor ||= this.lam({ fColor: `{float n=fb(vWp.xz*1.7),m=fb(vWp.xz*6.+4.);diffuseColor.rgb*=.6+.8*(n*.5+m*.5);${d.floorTop ? `diffuseColor.rgb=mix(diffuseColor.rgb,vec3(${d.floorTop}),smoothstep(.56,.72,fb(vWp.xz*.7+9.)+(m-.5)*.35)*.8);` : ''}}${d.floorFx || ''}` });
    M.block ||= this.lam({ fColor: `{float yy=vWp.y/.56,ry=floor(yy);vec2 ax=abs(vNw.x)>abs(vNw.z)?vWp.zy:vWp.xy;float xx=ax.x/1.35+h21(vec2(ry,3.))*.8;float jl=min(abs(fract(yy)-.5),abs(fract(xx)-.5)*2.2);jl=.5-jl;float n=fb(vWp.xz*1.7+vWp.y*2.3),q=h21(vec2(floor(xx),ry));float jn=smoothstep(.44,.49,max(abs(fract(yy)-.5),0.))+smoothstep(.465,.495,abs(fract(xx)-.5));diffuseColor.rgb*=(.7+.5*n)*(.84+.3*q)*(1.-.45*clamp(jn,0.,1.)*step(abs(vNw.y),.6));}${top}` });
    M.wood ||= this.lam({ fColor: `diffuseColor.rgb*=.7+.55*fb(vec2((vWp.x+vWp.z)*3.,vWp.y*9.));${d.woodTop ? top : ''}` });
    M.plank ||= this.lam({ ao: .8, fColor: `{float n=fb(vWp.xz*vec2(6.,6.))*.6+fb(vWp.zx*1.3)*.5;diffuseColor.rgb*=.6+.7*n;}${d.woodTop ? top : ''}` });
    M.tile ||= this.lam({ ao: 0, fColor: `{float r=abs(fract(vU.x*2.)-.5)*2.;float s=fract(vU.y*2.5);diffuseColor.rgb*=(.45+.95*r)*(.75+.35*s)*(.7+.6*fb(vWp.xz*2.));}${d.tileFx || ''}${d.tileTop ? top : ''}` }, { side: THREE.DoubleSide });
    M.thatch ||= this.lam({ ao: 0, fColor: `{float n=vn(vec2(vU.x*26.,vU.y*3.))*.6+vn(vec2(vU.x*70.,vU.y*5.))*.4;float s=smoothstep(.75,1.,fract(vU.y*5.+vn(vU.xx*9.)*.35));diffuseColor.rgb*=(.55+.75*n)*(1.-.35*s)*(.8+.4*fb(vWp.xz*1.2));}${d.thatchFx || ''}` }, { side: THREE.DoubleSide });
    M.cloth ||= this.lam({ ao: 0, noFlip: true, vBegin: `{float a=uv.y*uv.y,p=uTime*2.2+position.x*.9+position.z*.9-uv.y*3.;transformed+=vec3(sin(p)*.22,sin(p*1.3)*.05,cos(p*.8)*.22)*a;}`, fColor: `diffuseColor.rgb*=.82+.3*fb(vWp.xy*2.+vWp.z);${d.clothFx || ''}`, fOut: `outgoingLight+=diffuseColor.rgb*.18;` }, { side: THREE.DoubleSide });
    for (const k in this.parts) if (k[0] === '*' && !M[k]) { const [, c, i] = k.split('*'); M[k] = new THREE.MeshBasicMaterial({ color: C('#' + c).multiplyScalar(+i), fog: true }); }
  }
  flush(o = {}) { this.std(); const T = this.tris = {}; for (const [k, l] of Object.entries(this.parts)) { if (!l.length) continue; const g = fuse(l), m = this.mesh(g, this.mats[k] || this.mats.stone, k[0] !== '*' && !o.nocast?.includes(k)); m.name = k; T[k] = g.index.count / 3; l.forEach(e => e.g.dispose()); } this.parts = {}; }
  /* ---- 빛 ---- */
  lights({ sun, si, sky, gnd, hi, fog, density }) {
    const r = this.root; r.fog = new THREE.FogExp2(new THREE.Color(...fog), density); r.add(new THREE.HemisphereLight(sky, gnd, hi));
    const s = this.W.sun = new THREE.DirectionalLight(sun, si); s.castShadow = true; s.shadow.mapSize.set(2048, 2048); s.shadow.bias = -.0004; s.shadow.normalBias = .035; Object.assign(s.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 150 }); r.add(s, s.target);
  }
  // 등불 하나: 바닥에 번지는 빛 + 둘레 빛무리 + 물에 비친 줄기
  lamp(x, y, z, o = {}) { const l = { x, y, z, r: o.r ?? 6, i: o.i ?? 1, c: o.c || this.def.lampC || [1, .55, .2], h: o.h ?? 1 }; if (o.bake !== 0) this.lamps.push(l); if (l.h) this.halos.push(l); if (o.glint) this.glints.push(l); return l; }
  halo(k = 1) {
    this.blaze();
    if (!this.halos.length) return; const g = quads(this.halos.length, (i, a, b) => { const l = this.halos[i]; a.set([l.x, l.y, l.z, l.h], i * 4); b.set(l.c, i * 3); });
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime }, vertexShader: `attribute vec4 a;attribute vec3 b;uniform float uTime;varying vec2 u;varying vec3 c;void main(){u=uv*2.-1.;vec4 p=viewMatrix*vec4(a.xyz,1.);float f=.92+.08*sin(uTime*3.+a.x*7.+a.z*3.);c=b*f*smoothstep(.6,2.5,-p.z)*exp(p.z*.008);p.xy+=position.xy*a.w*1.7;p.z+=.25;gl_Position=projectionMatrix*p;}`, fragmentShader: `varying vec2 u;varying vec3 c;void main(){float d=length(u),q=pow(max(1.-d,0.),2.6);gl_FragColor=vec4(c*q*${(.55 * k).toFixed(2)},1.);}` })); m.frustumCulled = false; m.renderOrder = 6; this.root.add(m);
  }
  // 불꽃: 이글거리는 세로 빌보드. 색은 [바깥, 가운데]
  fire(x, y, z, s = 1, c = [1, .3, .05], hot = [1, .85, .4], o = {}) { this.flames.push([x, y, z, s, c, hot]); this.lamp(x, y + .4 * s, z, { h: 1.9 * s, r: 7 * s, i: 1.1, c: [lerp(c[0], hot[0], .35), lerp(c[1], hot[1], .35), lerp(c[2], hot[2], .35)], ...o }); }
  blaze() {
    if (!this.flames.length) return; const F = this.flames, g = quads(F.length, (i, a, b) => { a.set(F[i].slice(0, 4), i * 4); b.set(F[i][4], i * 3); }); g.setAttribute('b2', new THREE.InstancedBufferAttribute(new Float32Array(F.flatMap(f => f[5])), 3));
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTime }, vertexShader: `attribute vec4 a;attribute vec3 b,b2;varying vec2 u;varying vec3 c,d;varying float s;void main(){u=uv;c=b;d=b2;s=a.x*3.+a.z;vec3 v=cameraPosition-a.xyz;vec2 r=normalize(vec2(v.z,-v.x));vec3 p=a.xyz+vec3(r.x,0.,r.y)*position.x*a.w*.62+vec3(0.,(position.y+1.)*a.w*.95-.12*a.w,0.);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader: `varying vec2 u;varying vec3 c,d;varying float s;uniform float uTime;${GLSL_NOISE}void main(){float y=u.y,t=uTime*1.9;vec2 q=vec2((u.x-.5)*2.,y);q.x+=(vn(vec2(q.x*1.4+s,y*2.4-t))-.5)*1.1*y;float n=fb(vec2(q.x*2.2+s*7.,y*2.3-t*1.25));float w=.72*sqrt(max(0.,y+.02)*2.2)*(1.-y)+.16*(1.-y);float e=smoothstep(0.,.34,w-abs(q.x)+(n-.5)*.62*smoothstep(.1,.7,y))*smoothstep(0.,.1,y)*smoothstep(1.,.75,y);float k=smoothstep(.35,1.,e)*(1.-y*.8);gl_FragColor=vec4(mix(c*1.5,d*2.6,k)*e,1.);}` })); m.frustumCulled = false; m.renderOrder = 5; this.root.add(m);
  }
  // 물 위의 등불 반사 줄기: 눈과 거울상 등불을 잇는 선이 물을 만나는 자리에 눕힌다
  glint(y, k = 1) {
    if (!this.glints.length) return; const g = quads(this.glints.length, (i, a, b) => { const l = this.glints[i]; a.set([l.x, l.y, l.z, l.h], i * 4); b.set(l.c, i * 3); });
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime, uY: { value: y } }, vertexShader: `attribute vec4 a;attribute vec3 b;uniform float uY;varying vec2 u,w;varying vec3 c;void main(){u=uv*2.-1.;float ch=cameraPosition.y-uY,lh=a.y-uY,t=ch/(ch+lh);vec2 q=mix(cameraPosition.xz,a.xz,t),f=normalize(a.xz-cameraPosition.xz),s=vec2(-f.y,f.x);float D=distance(cameraPosition.xz,q);
      vec2 p=q+s*position.x*a.w*(.32+D*.006)+f*position.y*(1.1+D*.16+lh*.5)*a.w;w=p;c=b*exp(-D*.012)*step(0.,ch);gl_Position=projectionMatrix*viewMatrix*vec4(p.x,uY+.025,p.y,1.);}`, fragmentShader: `varying vec2 u,w;varying vec3 c;uniform float uTime;${GLSL_NOISE}void main(){float n=vn(w*vec2(2.2)+vec2(uTime*.5,-uTime*.7))*.6+vn(w*6.+uTime)*.4;float q=pow(max(1.-length(u*vec2(1.+n*.8,1.)),0.),1.5)*smoothstep(.25,.62,n+.2*(1.-abs(u.y)));gl_FragColor=vec4(c*q*${(1.1 * k).toFixed(2)},1.);}` })); m.frustumCulled = false; m.renderOrder = 4; this.root.add(m);
  }
  /* ---- 하늘 ---- */
  dome(col) { // col: vec3 skyCol(vec3 r) 를 이루는 GLSL (없으면 skyBase)
    const s = new THREE.Mesh(new THREE.SphereGeometry(700, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uSun: this.U.uSun, uFlash: this.U.uFlash, uTime }, vertexShader: `varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 d;uniform float uTime;${GLSL_NOISE}${this.SKY}${col}void main(){gl_FragColor=vec4(max(skyCol(normalize(d)),vec3(0.)),1.);}` })); s.renderOrder = -10; s.frustumCulled = false; this.root.add(s); return this.W.sky = s;
  }
  /* ---- 땅 ---- */
  // 풀 밀도, 길, 등불 빛을 지도에 굽는다. 모든 배치가 끝난 뒤에 부른다
  finish() {
    const { bake, H, D, def, R } = this, w = def.pathW ?? 2.6, LM = new Float32Array(N * N), cell = SIZE / N; let k = 0;
    for (const l of this.lamps) { const r = l.r, i0 = max(0, floor((l.x - r) / cell + N / 2)), i1 = min(N - 1, floor((l.x + r) / cell + N / 2)), j0 = max(0, floor((l.z - r) / cell + N / 2)), j1 = min(N - 1, floor((l.z + r) / cell + N / 2)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = (i + .5) * cell - SIZE / 2, z = (j + .5) * cell - SIZE / 2, q = 1 - ((x - l.x) ** 2 + (z - l.z) ** 2) / (r * r); if (q > 0) LM[j * N + i] = min(2.2, LM[j * N + i] + q * q * q * l.i); } }
    const pm = def.pathMask || ((x, z, d) => 1 - smooth(w * .55, w * 1.3, d + (noise(x * .8, z * .8) - .5) * 1.4)), dens = def.grass || (() => 0);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++, k++) { const x = (i + .5) * cell - SIZE / 2, z = (j + .5) * cell - SIZE / 2, p = clamp(pm(x, z, D[k])); let g = def.grass ? dens(x, z, D[k], H[k]) * (1 - p) : 0; if (g > 0) { const b = this.bins.get(floor(x / 8) * 1000 + floor(z / 8)); if (b) for (const d of b) if (d.at(x, z) > H[k] - .1) g = 0; } bake[k * 4] = hf(H[k]); bake[k * 4 + 1] = hf(clamp(g)); bake[k * 4 + 2] = hf(p); bake[k * 4 + 3] = hf(LM[k]); }
    this.map.needsUpdate = true;
  }
  terrain(o = {}) { // def.ground: vec3 groundCol(vec2 p,float path) / def.rock: vec3 rockCol(vec3 p,vec3 n)
    const n = o.seg || 240, g = new THREE.PlaneGeometry(SIZE, SIZE, n, n); g.rotateX(-PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, this.hAt(p.getX(i), p.getZ(i)));
    if (o.drop) { const ix = g.index.array, out = []; for (let i = 0; i < ix.length; i += 3) if (max(p.getY(ix[i]), p.getY(ix[i + 1]), p.getY(ix[i + 2])) > o.drop) out.push(ix[i], ix[i + 1], ix[i + 2]); g.setIndex(out); }
    g.computeVertexNormals(); const [r0, r1] = o.slope || [.6, .82];
    const m = this.mesh(g, this.env(new THREE.MeshLambertMaterial(), { ao: 0, rim: o.rim ?? .1, fPars: this.def.ground + (this.def.rock || 'vec3 rockCol(vec3 p,vec3 n){return vec3(.3);}'),
      fColor: `{vec4 b=mapAt(vWp.xz);vec3 nw=normalize(vNw);vec3 c=groundCol(vWp.xz,b.b);
      float e=.025,h0=vn(vWp.xz*5.)*.6+vn(vWp.xz*17.)*.5+vn(vWp.xz*41.)*.3,h1=vn((vWp.xz+vec2(e,e))*5.)*.6+vn((vWp.xz+vec2(e,e))*17.)*.5+vn((vWp.xz+vec2(e,e))*41.)*.3;c*=1.+(h1-h0)*${(o.bump ?? .9).toFixed(2)};
      c=mix(rockCol(vWp,nw),c,smoothstep(${r0},${r1},nw.y));${o.fx || ''}diffuseColor.rgb=c;}`, fOut: o.fOut }), false); m.name = 'terrain'; return m;
  }
  grass({ n = 42000, T = 46, tip, h = [.2, .42, .3], w = .019, trans = [1.3, 1.1, .6], base = '.8', blades = 4 }) { // tip: vec3 tip 을 정하는 GLSL (vR, vWp)
    const R = this.R, bl = [], bi = []; for (let b = 0; b < blades; b++) { const a = b / blades * PI * 2 + .4, cx = cos(a) * .05, cz = sin(a) * .05, rx = cos(a + 1.3), rz = sin(a + 1.3), k = bl.length / 3;[[-1, 0], [1, 0], [-.75, .5], [.75, .5], [0, 1]].forEach(([s, y]) => bl.push(cx * (1 + y * 2.6) + rx * s * w, y, cz * (1 + y * 2.6) + rz * s * w)); bi.push(k, k + 1, k + 2, k + 1, k + 3, k + 2, k + 2, k + 3, k + 4); }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(bl, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(bl.length).map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(bl.length / 3 * 2), 2)); g.setIndex(bi);
    const off = new Float32Array(n * 4); for (let i = 0; i < n; i++) { off[i * 4] = R() * T; off[i * 4 + 1] = R() * T; off[i * 4 + 2] = R(); off[i * 4 + 3] = R(); } g.setAttribute('aO', new THREE.InstancedBufferAttribute(off, 4)); g.instanceCount = n;
    const m = this.W.grass = new THREE.Mesh(g, this.env(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), { noFlip: true, ao: 0, rim: 0, uniforms: this.W.grassU, vPars: `uniform sampler2D uMap;uniform vec3 uC,uP;attribute vec4 aO;varying float vY,vR;`,
      vBegin: `{vec2 w=mod(aO.xy-uC.xz+${T / 2}.,${T}.)-${T / 2}.+uC.xz;vec4 b=texture2D(uMap,w/${SIZE}.+.5);
      float ds=distance(w,uC.xz)/${T / 2}.;float big=fb(w*.35);float sz=step(aO.z*.92,b.g)*(1.-smoothstep(.75,1.,ds))*(.45+.55*b.g);
      float H=(${h[0]}+${h[1]}*aO.w*aO.w+${h[2]}*smoothstep(.45,.75,big))*sz;float an=aO.z*41.;vec3 l=position;l.xz=mat2(cos(an),sin(an),-sin(an),cos(an))*l.xz*(.7+.6*aO.w)*min(sz*3.,1.);
      float y=position.y,wv=sin(uTime*1.6+w.x*.35+w.y*.25)*.5+sin(uTime*3.1+w.x*1.1+aO.z*6.)*.22+.35;
      vec2 bd=vec2(.32,.18)*wv;vec2 dp=w-uP.xz;float pd=length(dp);bd+=dp/max(pd,.01)*(1.-smoothstep(.25,1.05,pd))*1.3*(1.-smoothstep(.5,1.5,abs(uP.y-b.r)));
      l.y=y*H*(1.-.25*dot(bd,bd));l.xz+=bd*y*y*H;transformed=vec3(w.x,b.r-.02,w.y)+l;vY=y;vR=aO.w*.5+big*.5;}`,
      fPars: `varying float vY,vR;${this.def.ground}`, fColor: `{vec3 b=groundCol(vWp.xz,0.);vec3 tip;${tip}diffuseColor.rgb=mix(b*${base},tip,vY*vY*.85+.1*vY);}`,
      fOut: `outgoingLight+=diffuseColor.rgb*vec3(${trans.map(x => x.toFixed(2))})*vY*.7*pow(clamp(dot(normalize(-vViewPosition),sunV),0.,1.),4.);` })); m.frustumCulled = false; m.receiveShadow = true; this.root.add(m); return m;
  }
  /* ---- 물 ---- */
  water({ y, shallow, deep, den = 1.6, foam = [.8, .9, .95], light = 1, refl = 1, sun = [1, .95, .85], flow = [.12, .2], alpha = [.35, .96], foamA = .8, line = .1, seg = 1, size = SIZE, lampK = 1 }) {
    const f = a => a.map(x => x.toFixed(3)).join(','), m = new THREE.Mesh(new THREE.PlaneGeometry(size, size, seg, seg).rotateX(-PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...this.U, uTime, fd: { value: this.root.fog.density } }, vertexShader: `varying vec3 vWp;void main(){vWp=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vWp,1.);}`,
      fragmentShader: `varying vec3 vWp;uniform sampler2D uMap;uniform vec3 uLamp;uniform float uTime,fd;${GLSL_NOISE}${this.SKY}
      float wv(vec2 p){vec2 f=vec2(${f(flow)})*uTime;return vn(p*.55+f)*1.1+vn(p*1.7-f*1.6+3.)*.5+vn(p*4.6+f*3.)*.2;}
      void main(){vec4 b=texture2D(uMap,vWp.xz/${SIZE}.+.5);float dep=vWp.y-b.r;if(abs(vWp.x)>119.||abs(vWp.z)>119.)dep=3.;if(dep<0.)discard;
      vec3 vd=vWp-cameraPosition;float ds=length(vd);vd/=ds;float e=.09+ds*.004,k=.55/(1.+ds*.035);float h=wv(vWp.xz);vec2 g=vec2(wv(vWp.xz+vec2(e,0.))-h,wv(vWp.xz+vec2(0.,e))-h)/e*k*.3;vec3 n=normalize(vec3(-g.x,1.,-g.y));
      vec3 r=reflect(vd,n);r.y=abs(r.y)+.01;r=normalize(r);float F=.03+.97*pow(1.-max(dot(-vd,n),0.),4.);
      float sh=1.-exp(-dep*${den.toFixed(2)});vec3 c=mix(vec3(${f(shallow)}),vec3(${f(deep)}),sh)*(${light.toFixed(2)}+.25*(h-.8));
      float rl=smoothstep(.5,.0,abs(fract(h*2.2+.2)-.5)*9.);c+=vec3(${f(foam)})*rl*${line.toFixed(2)}*(1.-smoothstep(10.,45.,ds));
      vec3 R=skyBase(r);c=mix(c,R,clamp(F*${refl.toFixed(2)},0.,1.));float s=max(dot(r,uSun),0.);c+=vec3(${f(sun)})*(pow(s,420.)*5.+pow(s,60.)*.35);
      float lm=texture2D(uMap,(vWp.xz+n.xz*5.)/${SIZE}.+.5).a;c+=uLamp*lm*(.05+.3*pow(vn(vWp.xz*vec2(3.1)+uTime*.6),3.))*${lampK.toFixed(2)};
      float fo=smoothstep(.16,.02,dep+(vn(vWp.xz*3.+uTime*.35)-.5)*.16);c=mix(c,vec3(${f(foam)})*${light.toFixed(2)},fo*${foamA.toFixed(2)});
      float a=mix(${alpha[0].toFixed(2)},${alpha[1].toFixed(2)},sh);a=max(a,F*.9)*smoothstep(0.,.05,dep);float fg=1.-exp(-fd*fd*ds*ds);c=mix(c,skyFog(vd),fg);gl_FragColor=vec4(c,max(a,fg));}` })); m.position.y = y; m.renderOrder = 2; this.root.add(m); return m;
  }
  /* ---- 바위 ---- */
  rocks(n, { s = [.18, 2.4], col = [.36, .33, .37], path = 3, cond, sy = [.8, 1.3], tint, box, mat, pw = 3 } = {}) {
    const R = this.R; for (const seed of [1, 2]) {
      const g = new THREE.IcosahedronGeometry(1, 4), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = V().fromBufferAttribute(p, i).normalize(); let d = 1; for (const c of ROCKCUT) d = min(d, (seed === 1 ? .72 : .8) / max(v.dot(c), .01)); d += (fbm(v.x * 3 + seed * 9 + v.y * 2, v.z * 3 + v.y) - .5) * .22; p.setXYZ(i, v.x * d, v.y * d * .75, v.z * d); } g.computeVertexNormals(); g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(p.count * 3).map((_, i) => col[i % 3]), 3));
      const ls = []; for (let k = 0; k < n * 20 && ls.length < n; k++) { const b = box || [-95, -95, 95, 95], x = lerp(b[0], b[2], R()), z = lerp(b[1], b[3], R()), q = pow(R(), pw) * (s[1] - s[0]) + s[0]; if (this.pd(x, z) < path + q || q > .45 && this.linkD(x, z) < q + 1 || this.def.flats.some(f => !f.wild && hypot(f.x - x, f.z - z) < f.r + q + .5) || this.keeps.some(o => hypot(o[0] - x, o[1] - z) < o[2] + q) || cond && !cond(x, z, q)) continue; if (q > .5) { this.col(x, z, q * .85); this.spots.push({ x, z }); } ls.push({ x, z, y: this.hAt(x, z) + q * .12, s: q, sy: lerp(sy[0], sy[1], R()), r: R() * 7, tx: R() * .5, tz: R() * .5 }); }
      this.std(); this.inst(g, mat || this.mats.stone, ls, tint, { sink: 0 });
    }
  }
  /* ---- 먼 산 ---- */
  // shape(t,ang,sd): 높이 비율 t 에서 반지름 배율. haze: 먼 정도에 따른 흐려짐, base: 아래쪽을 덮는 안개 높이
  far({ n, d, h, r, arc = [0, PI * 2], shape, col, haze = [.25, .8], base = [-20, 45], y = -45, segs = [22, 18], top = 0, lit = 1.1 }) {
    const R = this.R, ks = []; for (let i = 0; i < n; i++) {
      const q = n > 1 ? i / (n - 1) : .5, a = lerp(arc[0], arc[1], q) + (R() - .5) * .16, D0 = lerp(d[0], d[1], R()), hh = lerp(h[0], h[1], R()) * (D0 / d[1] * .6 + .5), rr = lerp(r[0], r[1], R()), g = new THREE.CylinderGeometry(1, 1, hh - y, segs[0], segs[1]), p = g.attributes.position, sd = R() * 99, sx = lerp(.8, 1.5, R()), D = max(D0, 126 + rr * sx); // 걸을 수 있는 땅으로 파고들지 않게
      for (let k = 0; k < p.count; k++) { const x = p.getX(k), z = p.getZ(k), t = p.getY(k) / (hh - y) + .5, an = atan2(z, x), l = hypot(x, z), m = rr * shape(t, an, sd) * l; p.setXYZ(k, cos(an) * m * sx, p.getY(k) + (t > .97 ? fbm(x * 3 + sd, z * 3) * top : 0), sin(an) * m); }
      g.rotateY(-a); g.computeVertexNormals(); g.translate(sin(a) * D, (hh + y) / 2, cos(a) * D); ks.push({ g, c: C(0).setRGB(lerp(haze[0], haze[1], smooth(d[0], d[1], D)), R(), 0) });
    }
    const m = new THREE.Mesh(fuse(ks), new THREE.ShaderMaterial({ fog: false, vertexColors: true, uniforms: { uSun: this.U.uSun, uFlash: this.U.uFlash, uTime }, vertexShader: `varying vec3 n,w,c;void main(){n=normalize(normal);w=position;c=color;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 n,w,c;uniform float uTime;${GLSL_NOISE}${this.SKY}${col}void main(){vec3 N=normalize(n);float s=max(dot(N,uSun),0.);vec3 vd=normalize(w-cameraPosition);vec3 k=farCol(w,N,c.g)*(.55+${lit.toFixed(2)}*s);float f=clamp(c.r+(1.-smoothstep(${base[0].toFixed(1)},${base[1].toFixed(1)}+c.r*40.,w.y+fb(w.xz*.03)*20.))*.95,0.,1.);gl_FragColor=vec4(mix(k,skyFog(vd),f),1.);}` })); m.frustumCulled = false; m.renderOrder = -5; this.root.add(m); return m;
  }
  /* ---- 떠다니는 것: 꽃잎·눈·모래·불티 ---- */
  drift({ n = 260, box = [34, 11, 34], size = [.06, .12], vel = [.7, -.45, .4], sway = .8, tumble = 1, shape, a, b, glow = 1, alpha = 1, up = 3, add = false, stretch = 1 }) {
    const R = this.R, g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); g.setAttribute('a', new THREE.InstancedBufferAttribute(new Float32Array(n * 4).map(() => R()), 4)); g.instanceCount = n; const v3 = v => `vec3(${v.map(x => x.toFixed(3)).join(',')})`;
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: alpha < 1 || add, depthWrite: !(alpha < 1 || add), blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { uTime, uC: this.W.grassU.uC }, vertexShader: `attribute vec4 a;uniform float uTime;uniform vec3 uC;varying vec2 u;varying float r,q0;void main(){u=uv-.5;r=a.w;vec3 B=${v3(box)};vec3 p=a.xyz*B+${v3(vel)}*uTime*(.6+.8*a.w);p.x+=sin(uTime*.9+a.y*20.)*${sway.toFixed(2)};p.z+=cos(uTime*.7+a.x*20.)*${sway.toFixed(2)}*.6;p=mod(p-uC,B)-B*.5+uC+vec3(0.,${up.toFixed(2)},0.);float s=mix(${size[0].toFixed(3)},${size[1].toFixed(3)},a.z*a.z);q0=.55+.45*sin(uTime*(1.+a.x*2.)+a.y*30.);
      ${tumble ? `float t=uTime*(1.5+a.z*2.)+a.x*9.;vec3 q=position*s;q.yz=mat2(cos(t),sin(t),-sin(t),cos(t))*q.yz;q.xy=mat2(cos(t*.7),sin(t*.7),-sin(t*.7),cos(t*.7))*q.xy;gl_Position=projectionMatrix*viewMatrix*vec4(p+q,1.);` : `vec4 c=viewMatrix*vec4(p,1.);c.xy+=position.xy*s*vec2(${stretch.toFixed(2)},1.)*smoothstep(.3,1.6,-c.z);gl_Position=projectionMatrix*c;`}}`,
      fragmentShader: `varying vec2 u;varying float r,q0;void main(){float an=atan(u.y,u.x),d=length(u),al=1.;${shape}gl_FragColor=vec4(mix(${v3(a)},${v3(b)},r)*${glow.toFixed(2)},al*${alpha.toFixed(2)});}` })); m.frustumCulled = false; m.renderOrder = 7; this.root.add(m); return m;
  }
  // 빛기둥: 해 쪽으로 기운 반투명 띠
  rays(list, col, k = .1) { // [x,y,z,길이,폭]
    const g = quads(list.length, (i, a, b) => { const l = list[i]; a.set([l[0], l[1], l[2], l[3]], i * 4); b.set([l[4], this.R(), 0], i * 3); });
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTime, uSun: this.U.uSun }, vertexShader: `attribute vec4 a;attribute vec3 b;uniform vec3 uSun;varying vec2 u;varying float s,al;void main(){u=uv;s=b.y;vec3 c=a.xyz+uSun*a.w*(uv.y);vec3 v=normalize(cameraPosition-c),r=normalize(cross(uSun,v));c+=r*(uv.x-.5)*b.x;al=smoothstep(3.,12.,distance(cameraPosition,a.xyz));gl_Position=projectionMatrix*viewMatrix*vec4(c,1.);}`,
      fragmentShader: `varying vec2 u;varying float s,al;uniform float uTime;${GLSL_NOISE}void main(){float e=smoothstep(0.,.35,u.x)*smoothstep(1.,.65,u.x)*smoothstep(0.,.3,u.y)*smoothstep(1.,.45,u.y);float n=.45+.75*vn(vec2(u.x*5.+s*30.,uTime*.12+s*9.));gl_FragColor=vec4(${`vec3(${col.map(x => x.toFixed(3)).join(',')})`}*e*n*al*${k.toFixed(3)},1.);}` })); m.frustumCulled = false; m.renderOrder = 8; this.root.add(m); return m;
  }
  // 물 아래 거꾸로 선 그림자: 물결이 덮어 반사처럼 보인다
  mirror(y, k = .55, fade = .05) {
    for (const o of [...this.root.children]) { if (!o.isMesh || o.isInstancedMesh && !o.userData.mirror || !o.name || o.name === 'terrain' || o.name === 'floor' || o.name === 'plank') continue; const glow = o.name[0] === '*', pap = o.name === 'paper', q = new THREE.Mesh(o.geometry, new THREE.ShaderMaterial({ vertexColors: true, side: o.name === 'cloth' || o.name === 'tile' ? THREE.DoubleSide : THREE.FrontSide, uniforms: { uTime, uY: { value: y }, col: { value: glow ? o.material.color : C(0xffffff) } }, vertexShader: `uniform float uTime,uY;varying vec3 c,w;varying vec2 u;void main(){c=color;u=uv;vec4 p=modelMatrix*vec4(position,1.);p.x+=sin(p.y*5.+uTime*1.6+p.z*.6)*.05*min(uY-p.y,3.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
      fragmentShader: `uniform vec3 col;uniform float uY;varying vec3 c,w;varying vec2 u;void main(){float d=uY-w.y;if(d<.02)discard;vec3 k=${glow ? 'col*.8' : pap ? 'vec3(1.,.55,.2)*(.55+.45*step(.12,fract(u.x*4.))*step(.12,fract(u.y*5.)))' : `c*vec3(.3,.32,.5)`};gl_FragColor=vec4(k*${k.toFixed(2)}*exp(-d*${fade.toFixed(3)}),1.);}` })); q.scale.y = -1; q.position.y = 2 * y; q.frustumCulled = false; this.root.add(q); }
  }
  // 가장 가까운 등불이 인물을 물들인다 (밤 지역)
  glowNear(col, i = 10, dist = 9) { const l = new THREE.PointLight(col, 0, dist, 1.5), W = this.W, f = this.W.update; this.root.add(l); let cur = null; W.update = (dt, hero, cam) => { f?.(dt, hero, cam); const p = hero.pos; let b = null, m = 49; for (const q of this.lamps) { const e = (q.x - p.x) ** 2 + (q.z - p.z) ** 2; if (e < m && abs(q.y - p.y) < 6) { m = e; b = q; } } if (b !== cur) { l.intensity *= Math.exp(-dt * 9); if (l.intensity < .4) { cur = b; if (b) { l.position.set(b.x, max(b.y, p.y + 1.6), b.z); l.color.setRGB(...b.c); } } } else if (b) l.intensity += (i * (.94 + .06 * sin(uTime.value * 7)) - l.intensity) * (1 - Math.exp(-dt * 5)); }; }
  // 한자 현판
  sign(text, w, h, x, y, z, ry = 0, o = {}) {
    const vert = h > w, c = document.createElement('canvas'), P = 160; c.width = vert ? P : 512; c.height = vert ? 512 : P; const g = c.getContext('2d'); g.fillStyle = o.bg || '#1b1d2c'; g.fillRect(0, 0, c.width, c.height); g.strokeStyle = o.fg || '#e6c67c'; g.lineWidth = 6; g.strokeRect(7, 7, c.width - 14, c.height - 14); g.fillStyle = o.fg || '#e6c67c'; const n = [...text].length, fs = min(112, (vert ? 470 : 480) / n); g.font = `700 ${fs}px "Noto Serif KR","Nanum Myeongjo","Noto Serif CJK KR",serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (vert)[...text].forEach((t, i) => g.fillText(t, P / 2, 256 + (i - (n - 1) / 2) * fs * 1.05)); else g.fillText([...text].join(' '), 256, 84);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: o.glow ?? .15 })); m.position.set(x, y, z); m.rotation.y = ry; this.root.add(m); return m;
  }
  /* ---- 작은 지도 ---- */
  minimap(c) {
    const { def, H, D } = this, m = def.map, cv = document.createElement('canvas'), n = 200; cv.width = cv.height = n; const g = cv.getContext('2d'), im = g.createImageData(n, n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = i - 100 + .5, z = j - 100 + .5, h = this.hAt(x, z), d = this.pd(x, z), sl = this.hAt(x - 1, z - 1) - this.hAt(x + 1, z + 1), wet = m.wl !== undefined && h < m.wl; let q = wet ? m.water : d < (def.pathW ?? 2.6) + .4 ? m.path : m.land; const s = wet ? 1 : clamp(1 - sl * .16, .55, 1.4) * (m.high && h > m.high ? 1.18 : 1), k = (j * n + i) * 4; im.data[k] = q[0] * s; im.data[k + 1] = q[1] * s; im.data[k + 2] = q[2] * s; im.data[k + 3] = 255; }
    g.putImageData(im, 0, 0); c.save(); c.imageSmoothingEnabled = true; c.drawImage(cv, 0, 0, 400, 400);
    for (const o of this.marks) { if (o.hide) continue; c.save(); c.translate(200 + o.x * 2, 200 + o.z * 2); c.rotate(-o.ry || 0); c.fillStyle = o.color || m.deck || '#a08a6a'; c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 1.5; c.beginPath(); o.r ? c.arc(0, 0, o.r * 2, 0, 7) : c.rect(-o.w, -o.d, o.w * 2, o.d * 2); c.fill(); c.stroke(); c.restore(); }
    c.fillStyle = m.tree || 'rgba(60,90,50,.8)'; for (const s of this.spots) if (s.r !== undefined && abs(s.x) < 100 && abs(s.z) < 100) { c.beginPath(); c.arc(200 + s.x * 2, 200 + s.z * 2, 3, 0, 7); c.fill(); }
    const [ax, az, ar] = def.info.arena; c.strokeStyle = '#e0b96a'; c.lineWidth = 3; c.beginPath(); c.arc(200 + ax * 2, 200 + az * 2, ar * 2, 0, 7); c.stroke(); c.restore();
  }
}
function quads(n, fill) { const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(2, 2), a = new Float32Array(n * 4), b = new Float32Array(n * 3); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); for (let i = 0; i < n; i++) fill(i, a, b); g.setAttribute('a', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('b', new THREE.InstancedBufferAttribute(b, 3)); g.instanceCount = n; return g; }
export const mapFor = k => c => k().minimap(c);
