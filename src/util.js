import * as THREE from 'three';
export const { sin, cos, PI, max, min, abs, sqrt, pow, floor, atan2, hypot } = Math;
export const clamp = (x, a = 0, b = 1) => min(b, max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const angDiff = (a, b) => atan2(sin(b - a), cos(b - a));
export function rng(seed) { return () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const h2 = (x, y) => { const s = sin(x * 127.1 + y * 311.7) * 43758.5453; return s - floor(s); };
export function noise(x, y) {
  const i = floor(x), j = floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
  return lerp(lerp(h2(i, j), h2(i + 1, j), u), lerp(h2(i, j + 1), h2(i + 1, j + 1), u), v);
}
export const fbm = (x, y, o = 4) => { let a = .5, s = 0; for (let i = 0; i < o; i++) { s += a * noise(x, y); x = x * 2.03 + 17.1; y = y * 2.03 + 9.2; a *= .5; } return s; };
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export const GLSL_NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+17.;a*=.5;}return s;}
`;
export const uTime = { value: 0 };

// three.js 기본 재질에 셰이더 조각을 끼워 넣는 도우미
export function patch(mat, o) {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uTime }, o.uniforms || {});
    const u = 'uniform float uTime;\n', rep = (k, a, b) => s[k] = s[k].replace(a, b);
    rep('vertexShader', '#include <common>', '#include <common>\n' + u + 'varying vec3 vWp;varying vec2 vU;\n' + GLSL_NOISE + (o.vPars || ''));
    if (o.vNormal) rep('vertexShader', '#include <beginnormal_vertex>', o.vNormal);
    rep('vertexShader', '#include <begin_vertex>', `#include <begin_vertex>
      vU=uv;${o.vBegin || ''}
      {vec4 wq=vec4(transformed,1.);
      #ifdef USE_INSTANCING
      wq=instanceMatrix*wq;
      #endif
      vWp=(modelMatrix*wq).xyz;}`);
    if (o.vSkin) rep('vertexShader', '#include <skinning_vertex>', '#include <skinning_vertex>\n' + o.vSkin);
    if (o.vEnd) rep('vertexShader', '#include <project_vertex>', '#include <project_vertex>\n' + o.vEnd);
    rep('fragmentShader', '#include <common>', '#include <common>\n' + u + 'varying vec3 vWp;varying vec2 vU;\n' + GLSL_NOISE + (o.fPars || ''));
    if (o.fColor) rep('fragmentShader', '#include <color_fragment>', '#include <color_fragment>\n' + o.fColor);
    if (o.noFlip) rep('fragmentShader', '#include <normal_fragment_begin>', 'float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;');
    if (o.fNormal) rep('fragmentShader', '#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + o.fNormal);
    if (o.fOut) rep('fragmentShader', '#include <opaque_fragment>', o.fOut + '\n#include <opaque_fragment>');
  };
  const key = JSON.stringify([o.vPars, o.vNormal, o.vBegin, o.vSkin, o.vEnd, o.fPars, o.fColor, o.noFlip, o.fNormal, o.fOut]);
  mat.customProgramCacheKey = () => key;
  return mat;
}

const grad = new THREE.DataTexture(new Uint8Array([118, 128, 236, 255]), 4, 1, THREE.RedFormat);
grad.minFilter = grad.magFilter = THREE.LinearFilter; grad.needsUpdate = true;
export function toon(color, o = {}) {
  const m = new THREE.MeshToonMaterial({ color, gradientMap: grad, side: o.side ?? THREE.FrontSide, map: o.map || null });
  if (o.emissive) { m.emissive.set(o.emissive); m.emissiveIntensity = o.ei ?? 1; }
  return patch(m, {
    uniforms: o.uniforms, vPars: o.vPars, vBegin: o.vBegin, vSkin: o.vSkin, vEnd: o.vEnd, fPars: o.fPars, fColor: o.fColor, fNormal: o.fNormal,
    fOut: `${o.shade ? `{float sd=1.-clamp(dot(reflectedLight.directDiffuse,vec3(.33))/(dot(diffuseColor.rgb,vec3(.33))*.75+.002),0.,1.);outgoingLight+=diffuseColor.rgb*vec3(${o.shade})*sd;}` : ''}
      ${o.metal ? `{vec3 Rf=reflect(-normalize(vViewPosition),normalize(normal));float e=.22+smoothstep(-.25,.3,Rf.y)*.75+smoothstep(.5,.6,Rf.y)*(1.-smoothstep(.78,.9,Rf.y))*1.5;outgoingLight=diffuseColor.rgb*e+vec3(1.,.95,.85)*pow(max(Rf.y,0.),14.)*.7;}` : ''}
      float rimF=pow(1.-clamp(dot(normalize(normal),normalize(vViewPosition)),0.,1.),3.2);
      outgoingLight+=rimF*vec3(1.,.82,.74)*${(o.rim ?? .3).toFixed(2)};
      ${o.gloss ? `float gl=dot(normalize(normal),normalize(vec3(-.15,.72,.62)));outgoingLight+=smoothstep(.93,.985,gl)*vec3(.22,.3,.55)*${o.gloss.toFixed(2)};` : ''}
      ${o.fOut || ''}`,
  });
}
// 외곽선은 검정이 아니라 재질색을 어둡게 한 색 (color 객체를 공유해 장비 교체에도 따라감)
const outMat = col => new THREE.ShaderMaterial({
  side: THREE.BackSide, uniforms: { w: { value: .0026 }, col: { value: col } },
  vertexShader: `uniform float w;
#include <common>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
void main(){
#include <beginnormal_vertex>
#include <skinbase_vertex>
#include <skinnormal_vertex>
#include <begin_vertex>
#include <morphtarget_vertex>
#include <skinning_vertex>
vec4 p=modelViewMatrix*vec4(transformed,1.);vec3 n=normalize(normalMatrix*objectNormal);p.xyz+=n*w*clamp(-p.z*.42,.6,3.);gl_Position=projectionMatrix*p;}`,
  fragmentShader: `uniform vec3 col;void main(){gl_FragColor=vec4(col*vec3(.17,.1,.13)+vec3(.007,.005,.012),1.);}`,
});
export function mesh(geo, mat, parent, pos, outline = true) {
  const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true;
  if (pos) m.position.set(...pos);
  if (outline) { const o = new THREE.Mesh(outline.isBufferGeometry ? outline : geo, mat.userData.out ||= outMat(mat.color)); o.userData.outline = true; o.frustumCulled = false; m.add(o); }
  parent?.add(m); return m;
}
// 회전체: profile = [[반지름, y], ...] (y 오름차순)
export function lathe(profile, sz = 1, seg = 20) {
  const g = new THREE.LatheGeometry(profile.map(p => new THREE.Vector2(max(p[0], .0001), p[1])), seg);
  if (sz !== 1) { g.scale(1, 1, sz); g.computeVertexNormals(); } return g;
}

// 이음매(첫 열 = 끝 열) 법선까지 맞춘 법선 계산
export function smoothNormals(geo, cols) {
  geo.computeVertexNormals(); const a = geo.attributes.normal; for (let i = 0; i < a.count; i += cols) { const j = i + cols - 1; let x = a.getX(i) + a.getX(j), y = a.getY(i) + a.getY(j), z = a.getZ(i) + a.getZ(j); const l = hypot(x, y, z) || 1; a.setXYZ(i, x / l, y / l, z / l); a.setXYZ(j, x / l, y / l, z / l); } a.needsUpdate = true; return geo;
}
// 점들을 따라 타원 단면을 훑어 만드는 형상 (머리카락, 띠, 나무줄기 공용)
const T = V(), S = V(), N = V();
export class Sweep {
  constructor(n, seg = 6) {
    this.n = n; this.seg = seg; const c = n * (seg + 1);
    this.geo = new THREE.BufferGeometry();
    this.pos = new Float32Array(c * 3); this.nor = new Float32Array(c * 3); const uv = new Float32Array(c * 2), idx = [];
    for (let i = 0; i < n; i++) for (let j = 0; j <= seg; j++) { const k = i * (seg + 1) + j; uv[k * 2] = j / seg; uv[k * 2 + 1] = i / (n - 1); if (i < n - 1 && j < seg) { const b = k + 1, d = k + seg + 1; idx.push(k, b, d, b, d + 1, d); } }
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); this.geo.setAttribute('normal', new THREE.BufferAttribute(this.nor, 3));
    this.geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); this.geo.setIndex(idx);
  }
  // wf/tf: 0..1 위치별 폭·두께, ref: 넓은 면이 향하는 바깥 방향
  fill(pts, wf, tf, ref) {
    const { n, seg, pos, nor } = this; let k = 0;
    for (let i = 0; i < n; i++) {
      T.subVectors(pts[min(i + 1, n - 1)], pts[max(i - 1, 0)]).normalize();
      const r = typeof ref === 'function' ? ref(i) : ref;
      S.crossVectors(r, T); if (S.lengthSq() < 1e-6) S.set(1, 0, 0); S.normalize(); N.crossVectors(T, S);
      const u = i / (n - 1), w = wf(u), t = tf(u), p = pts[i];
      for (let j = 0; j <= seg; j++) {
        const a = j / seg * PI * 2, c = cos(a), s = sin(a);
        pos[k] = p.x + S.x * c * w + N.x * s * t; pos[k + 1] = p.y + S.y * c * w + N.y * s * t; pos[k + 2] = p.z + S.z * c * w + N.z * s * t;
        const nx = S.x * c * t + N.x * s * w, ny = S.y * c * t + N.y * s * w, nz = S.z * c * t + N.z * s * w, l = hypot(nx, ny, nz) || 1;
        nor[k] = nx / l; nor[k + 1] = ny / l; nor[k + 2] = nz / l; k += 3;
      }
    }
    this.geo.attributes.position.needsUpdate = this.geo.attributes.normal.needsUpdate = true; return this;
  }
}
export function sweepGeo(ctrl, w, t, ref = V(0, 0, 1), n = 12, seg = 6, wf) {
  const pts = new THREE.CatmullRomCurve3(ctrl.map(p => V(...p))).getPoints(n - 1);
  const prof = wf || (u => pow(1 - u, .7) * (.55 + .9 * min(u * 3, .5)));
  return new Sweep(n, seg).fill(pts, u => w * prof(u) + .0006, u => t * prof(u) + .0006, ref).geo;
}
export function merge(list) {
  const out = { position: [], normal: [], uv: [], color: [] }, idx = []; let base = 0;
  for (const g0 of list) {
    const g = g0.g || g0, c = new THREE.Color(g0.c ?? 0xffffff), n = g.attributes.position.count;
    for (const k of ['position', 'normal', 'uv']) for (const v of g.attributes[k].array) out[k].push(v);
    if (g.attributes.color) for (const v of g.attributes.color.array) out.color.push(v); else for (let i = 0; i < n; i++) out.color.push(c.r, c.g, c.b);
    if (g.index) for (const i of g.index.array) idx.push(i + base); else for (let i = 0; i < n; i++) idx.push(i + base);
    base += n;
  }
  const g = new THREE.BufferGeometry();
  for (const [k, s] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(out[k], s));
  g.setIndex(idx); return g;
}
