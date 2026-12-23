// 옷감 도구: 가죽·비단·모직의 빛, 옷 주름, 메시 자르기·잇기, 부츠
import * as THREE from 'three';
import { V, sin, cos, PI, max, min, abs, pow, lerp, smooth } from './util.js';

export const atan2 = Math.atan2, DS = THREE.DoubleSide, f3 = x => x.toFixed(3);

/* ---------- 재질: 빛을 받는 방식 자체를 다르게 해서 가죽·모직·비단·금속을 구분한다 ---------- */
export const LIGHT = `vec3 Nn=normalize(normal),Vv=normalize(vViewPosition),Ld=vec3(.2,.8,.55);
#if NUM_DIR_LIGHTS>0
Ld=directionalLights[0].direction;
#endif
vec3 Hh=normalize(Vv+Ld);float shd=clamp(dot(reflectedLight.directDiffuse,vec3(.33))/(dot(diffuseColor.rgb,vec3(.33))*.75+.002),0.,1.);`;
// 가죽: 잔주름이 하이라이트를 흐트러뜨리고, 하늘빛이 넓게 비친다
export const leatherC = uv => `{vec2 g=${uv};float n=vn(g*170.)*.5+vn(g*60.)*.5;diffuseColor.rgb*=.92+n*.16;}`;
export const leatherO = (uv, k = 1) => `{${LIGHT}vec2 g=${uv};float fw=1.-smoothstep(.002,.006,fwidth(g.x)+fwidth(g.y));vec3 b=(vec3(vn(g*240.),vn(g*240.+31.),.5)-.5)*.05*fw+(vec3(vn(g*vec2(22.,34.)),vn(g*vec2(30.,18.)+7.),.5)-.5)*.2;vec3 n=normalize(Nn+b);float d=max(dot(n,Hh),0.);vec3 R=reflect(-Vv,n);
  outgoingLight+=(vec3(.75,.8,.82)*pow(d,60.)*.55*shd+vec3(.3,.34,.38)*pow(d,9.)*.2+vec3(.12,.17,.19)*smoothstep(.0,1.,R.y)*.5+vec3(.14,.13,.16)*smoothstep(.55,.95,1.-abs(dot(n,Vv)))*.7)*${k.toFixed(2)};}`;
// 모직: 사선 짜임, 빛나지 않고 가장자리에 잔털이 뜬다
export const wool = uv => `{vec2 g=${uv}*300.;float a=1.-smoothstep(.04,.14,max(fwidth(g.x),fwidth(g.y)));diffuseColor.rgb*=1.+(abs(fract((g.x+g.y)*.5)-.5)*2.-.5)*.32*a+(vn(${uv}*28.)-.5)*.18;}`;
export const woolO = `{${LIGHT}float f=1.-abs(dot(Nn,Vv));outgoingLight+=(diffuseColor.rgb*.9+vec3(.02,.03,.032))*pow(f,2.2)*.55;}`;
// 그림으로 그린 옷 주름: 골은 깊게, 등은 밝게. ln: 재봉선
export const crease = (e, k) => `{float q=${e};float dn=smoothstep(.50,.60,q),up=smoothstep(.46,.36,q)*smoothstep(.2,.34,q);diffuseColor.rgb*=1.-${k}*dn;diffuseColor.rgb+=(diffuseColor.rgb*.9+vec3(.004,.010,.010))*up*${k};}`;
export const LN = 'float ln(float d,float w){float f=fwidth(d);return (1.-smoothstep(w,w+f*1.2,abs(d)))*(1.-smoothstep(w*3.,w*9.,f));}float dash(float s,float n){return step(.38,fract(s*n));}';
export const fold = (e, k) => `{float q=${e};diffuseColor.rgb*=1.-${k}*smoothstep(.45,.62,q)+${k}*.6*smoothstep(.4,.22,q);}`;
// 비단: 좁고 부드러운 띠 모양 광택
export const silkO = k => `{${LIGHT}float s=pow(clamp(1.-abs(dot(Nn,Hh)-.86)*3.4,0.,1.),2.);outgoingLight+=diffuseColor.rgb*s*${k};}`;
// 얇은 역광: 싸울 때 무기 색으로 물든다
export const edge = k => `{vec3 N=normalize(normal),E=normalize(vViewPosition);float f=1.-clamp(dot(N,E),0.,1.);
#if NUM_DIR_LIGHTS>0
float l=smoothstep(-.35,.5,dot(N,directionalLights[0].direction));
#else
float l=1.;
#endif
outgoingLight+=mix(vec3(1.,.88,.76),rimC,.2+.8*hP)*smoothstep(.68,.8,f)*(.05+l*(.24+.4*hP))*${k};}`;

export function cut(geo, drop) { const p = geo.attributes.position, a = geo.index.array, out = [], d = i => drop(p.getX(i), p.getY(i), p.getZ(i)); for (let i = 0; i < a.length; i += 3) if (!(d(a[i]) && d(a[i + 1]) && d(a[i + 2]))) out.push(a[i], a[i + 1], a[i + 2]); geo.setIndex(out); return geo; }

// 삼각형을 넷으로 쪼갠다 (가중치는 양 끝을 섞어 큰 것 넷만 남긴다)
export function split(geo) {
  const P = geo.attributes.position.array, N = geo.attributes.normal.array, I = geo.attributes.skinIndex.array, W = geo.attributes.skinWeight.array, ix = geo.index.array, id = new Map(), p = [], n = [], si = [], sw = [], out = [];
  const old = i => { let k = id.get(i); if (k === undefined) { id.set(i, k = p.length / 3); for (let c = 0; c < 3; c++) { p.push(P[i * 3 + c]); n.push(N[i * 3 + c]); } for (let c = 0; c < 4; c++) { si.push(I[i * 4 + c]); sw.push(W[i * 4 + c]); } } return k; };
  const mid = (a, b) => { const key = a < b ? `${a}_${b}` : `${b}_${a}`; let k = id.get(key); if (k === undefined) { id.set(key, k = p.length / 3); for (let c = 0; c < 3; c++) { p.push((P[a * 3 + c] + P[b * 3 + c]) / 2); n.push((N[a * 3 + c] + N[b * 3 + c]) / 2); }
    const m = new Map(); for (const v of [a, b]) for (let c = 0; c < 4; c++) if (W[v * 4 + c]) m.set(I[v * 4 + c], (m.get(I[v * 4 + c]) || 0) + W[v * 4 + c]); const t = [...m].sort((x, y) => y[1] - x[1] || x[0] - y[0]).slice(0, 4), sum = t.reduce((x, y) => x + y[1], 0), q = t.map(x => Math.floor(x[1] / sum * 255)); q[0] += 255 - q.reduce((x, y) => x + y, 0); for (let c = 0; c < 4; c++) { si.push(t[c] ? t[c][0] : 0); sw.push(q[c] || 0); } } return k; };
  for (let i = 0; i < ix.length; i += 3) { const [a, b, c] = [ix[i], ix[i + 1], ix[i + 2]], d = mid(a, b), e = mid(b, c), f = mid(c, a), A = old(a), B = old(b), C = old(c); out.push(A, d, f, d, B, e, f, e, C, d, e, f); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(si), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(sw), 4, true)); g.setIndex(out); return g;
}
// 이음매에서 갈라지지 않게 같은 자리의 법선을 합친다
export function weld(geo) { geo.computeVertexNormals(); const p = geo.attributes.position, n = geo.attributes.normal, m = new Map(), key = i => `${Math.round(p.getX(i) * 2e4)},${Math.round(p.getY(i) * 2e4)},${Math.round(p.getZ(i) * 2e4)}`; for (let i = 0; i < p.count; i++) { const k = key(i), v = m.get(k) || V(); v.x += n.getX(i); v.y += n.getY(i); v.z += n.getZ(i); m.set(k, v); } for (let i = 0; i < p.count; i++) { const v = m.get(key(i)), l = v.length() || 1; n.setXYZ(i, v.x / l, v.y / l, v.z / l); } return geo; }

/* ---------- 부츠 ---------- */
export const BOOT = [[0, -.07, .158, .032], [.012, -.079, .176, .039], [.026, -.082, .176, .042], [.04, -.08, .15, .042], [.056, -.077, .11, .04], [.076, -.073, .068, .038], [.1, -.069, .032, .0355], [.125, -.065, .015, .032], [.15, -.061, .006, .0295]];
export function bootGeo(AT, side) {
  const cy = new THREE.CatmullRomCurve3(BOOT.map(b => V(b[1], b[2], b[3]))), R = 30, S = 36, pos = [], uv = [], idx = [], a = AT.anL;
  const at = v => { const i = min(v * (BOOT.length - 1), BOOT.length - 1.001), k = i | 0; return [lerp(BOOT[k][0], BOOT[k + 1][0], i - k), cy.getPoint(v)]; };
  for (let r = -1; r <= R; r++) for (let j = 0; j <= S; j++) {
    const v = max(r, 0) / R, [y, q] = at(v), t = j / S * PI * 2, s = .5 - .5 * cos(t), lw = 1 - smooth(.03, .09, y), z = lerp(q.x, q.y, s), arch = lw * (1 - smooth(0, .02, y)) * smooth(.22, .34, s) * (1 - smooth(.5, .62, s));
    const x = r < 0 ? 0 : q.z * Math.sign(sin(t)) * pow(abs(sin(t)), .8) * (1 - .55 * lw * smooth(.6, 1, s)) + .006 * lw * smooth(.3, .9, s);
    pos.push((.052 - a.x + x) * side, y + .014 * arch + .012 * lw * pow(smooth(.72, 1, s), 1.6) - a.y, z - a.z); uv.push(s, v); if (r < R && j < S) { const k = (r + 1) * (S + 1) + j, n = k + S + 1; side > 0 ? idx.push(k, n, k + 1, k + 1, n, n + 1) : idx.push(k, k + 1, n, k + 1, n + 1, n); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

