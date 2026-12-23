// 벽하: 은발에 청록 롱코트를 걸친 호위무사. 얼굴·몸은 model/byeokha, 머리카락과 의상은 여기서 만든다
import * as THREE from 'three';
import * as DATA from '../model/byeokha/byeokha.js';
import { V, sin, cos, PI, max, min, abs, pow, lerp, smooth, toon, mesh, lathe, Sweep, sweepGeo, merge } from './util.js';
import { band } from './look.js';
import { loadModel, surfaceOf } from './body.js';
import { Hero, Chain, Skirt, swordMeshes } from './hero.js';
import { TCLIPS } from './beat.js';
import { JADE_CLIPS } from './jade.js';

const loader = new THREE.TextureLoader(), tex = n => { const t = loader.load(new URL(`../model/${n}.webp`, import.meta.url).href); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const atan2 = Math.atan2, DS = THREE.DoubleSide, f3 = x => x.toFixed(3);

/* ---------- 재질: 빛을 받는 방식 자체를 다르게 해서 가죽·모직·비단·금속을 구분한다 ---------- */
const LIGHT = `vec3 Nn=normalize(normal),Vv=normalize(vViewPosition),Ld=vec3(.2,.8,.55);
#if NUM_DIR_LIGHTS>0
Ld=directionalLights[0].direction;
#endif
vec3 Hh=normalize(Vv+Ld);float shd=clamp(dot(reflectedLight.directDiffuse,vec3(.33))/(dot(diffuseColor.rgb,vec3(.33))*.75+.002),0.,1.);`;
// 가죽: 잔주름이 하이라이트를 흐트러뜨리고, 하늘빛이 넓게 비친다
const leatherC = uv => `{vec2 g=${uv};float n=vn(g*170.)*.5+vn(g*60.)*.5;diffuseColor.rgb*=.92+n*.16;}`;
const leatherO = (uv, k = 1) => `{${LIGHT}vec2 g=${uv};float fw=1.-smoothstep(.002,.006,fwidth(g.x)+fwidth(g.y));vec3 b=(vec3(vn(g*240.),vn(g*240.+31.),.5)-.5)*.05*fw+(vec3(vn(g*vec2(22.,34.)),vn(g*vec2(30.,18.)+7.),.5)-.5)*.2;vec3 n=normalize(Nn+b);float d=max(dot(n,Hh),0.);vec3 R=reflect(-Vv,n);
  outgoingLight+=(vec3(.75,.8,.82)*pow(d,60.)*.55*shd+vec3(.3,.34,.38)*pow(d,9.)*.2+vec3(.12,.17,.19)*smoothstep(.0,1.,R.y)*.5+vec3(.14,.13,.16)*smoothstep(.55,.95,1.-abs(dot(n,Vv)))*.7)*${k.toFixed(2)};}`;
// 모직: 사선 짜임, 빛나지 않고 가장자리에 잔털이 뜬다
const wool = uv => `{vec2 g=${uv}*300.;float a=1.-smoothstep(.04,.14,max(fwidth(g.x),fwidth(g.y)));diffuseColor.rgb*=1.+(abs(fract((g.x+g.y)*.5)-.5)*2.-.5)*.32*a+(vn(${uv}*28.)-.5)*.18;}`;
const woolO = `{${LIGHT}float f=1.-abs(dot(Nn,Vv));outgoingLight+=(diffuseColor.rgb*.9+vec3(.02,.03,.032))*pow(f,2.2)*.55;}`;
// 그림으로 그린 옷 주름: 골은 깊게, 등은 밝게. ln: 재봉선
const crease = (e, k) => `{float q=${e};float dn=smoothstep(.50,.60,q),up=smoothstep(.46,.36,q)*smoothstep(.2,.34,q);diffuseColor.rgb*=1.-${k}*dn;diffuseColor.rgb+=(diffuseColor.rgb*.9+vec3(.004,.010,.010))*up*${k};}`;
const LN = 'float ln(float d,float w){float f=fwidth(d);return (1.-smoothstep(w,w+f*1.2,abs(d)))*(1.-smoothstep(w*3.,w*9.,f));}float dash(float s,float n){return step(.38,fract(s*n));}';
const fold = (e, k) => `{float q=${e};diffuseColor.rgb*=1.-${k}*smoothstep(.45,.62,q)+${k}*.6*smoothstep(.4,.22,q);}`;
// 비단: 좁고 부드러운 띠 모양 광택
const silkO = k => `{${LIGHT}float s=pow(clamp(1.-abs(dot(Nn,Hh)-.86)*3.4,0.,1.),2.);outgoingLight+=diffuseColor.rgb*s*${k};}`;
// 얇은 역광: 싸울 때 무기 색으로 물든다
const edge = k => `{vec3 N=normalize(normal),E=normalize(vViewPosition);float f=1.-clamp(dot(N,E),0.,1.);
#if NUM_DIR_LIGHTS>0
float l=smoothstep(-.35,.5,dot(N,directionalLights[0].direction));
#else
float l=1.;
#endif
outgoingLight+=mix(vec3(1.,.88,.76),rimC,.2+.8*hP)*smoothstep(.68,.8,f)*(.05+l*(.24+.4*hP))*${k};}`;

function cut(geo, drop) { const p = geo.attributes.position, a = geo.index.array, out = [], d = i => drop(p.getX(i), p.getY(i), p.getZ(i)); for (let i = 0; i < a.length; i += 3) if (!(d(a[i]) && d(a[i + 1]) && d(a[i + 2]))) out.push(a[i], a[i + 1], a[i + 2]); geo.setIndex(out); return geo; }

// 삼각형을 넷으로 쪼갠다 (가중치는 양 끝을 섞어 큰 것 넷만 남긴다)
function split(geo) {
  const P = geo.attributes.position.array, N = geo.attributes.normal.array, I = geo.attributes.skinIndex.array, W = geo.attributes.skinWeight.array, ix = geo.index.array, id = new Map(), p = [], n = [], si = [], sw = [], out = [];
  const old = i => { let k = id.get(i); if (k === undefined) { id.set(i, k = p.length / 3); for (let c = 0; c < 3; c++) { p.push(P[i * 3 + c]); n.push(N[i * 3 + c]); } for (let c = 0; c < 4; c++) { si.push(I[i * 4 + c]); sw.push(W[i * 4 + c]); } } return k; };
  const mid = (a, b) => { const key = a < b ? `${a}_${b}` : `${b}_${a}`; let k = id.get(key); if (k === undefined) { id.set(key, k = p.length / 3); for (let c = 0; c < 3; c++) { p.push((P[a * 3 + c] + P[b * 3 + c]) / 2); n.push((N[a * 3 + c] + N[b * 3 + c]) / 2); }
    const m = new Map(); for (const v of [a, b]) for (let c = 0; c < 4; c++) if (W[v * 4 + c]) m.set(I[v * 4 + c], (m.get(I[v * 4 + c]) || 0) + W[v * 4 + c]); const t = [...m].sort((x, y) => y[1] - x[1] || x[0] - y[0]).slice(0, 4), sum = t.reduce((x, y) => x + y[1], 0), q = t.map(x => Math.floor(x[1] / sum * 255)); q[0] += 255 - q.reduce((x, y) => x + y, 0); for (let c = 0; c < 4; c++) { si.push(t[c] ? t[c][0] : 0); sw.push(q[c] || 0); } } return k; };
  for (let i = 0; i < ix.length; i += 3) { const [a, b, c] = [ix[i], ix[i + 1], ix[i + 2]], d = mid(a, b), e = mid(b, c), f = mid(c, a), A = old(a), B = old(b), C = old(c); out.push(A, d, f, d, B, e, f, e, C, d, e, f); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(si), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(sw), 4, true)); g.setIndex(out); return g;
}
// 이음매에서 갈라지지 않게 같은 자리의 법선을 합친다
function weld(geo) { geo.computeVertexNormals(); const p = geo.attributes.position, n = geo.attributes.normal, m = new Map(), key = i => `${Math.round(p.getX(i) * 2e4)},${Math.round(p.getY(i) * 2e4)},${Math.round(p.getZ(i) * 2e4)}`; for (let i = 0; i < p.count; i++) { const k = key(i), v = m.get(k) || V(); v.x += n.getX(i); v.y += n.getY(i); v.z += n.getZ(i); m.set(k, v); } for (let i = 0; i < p.count; i++) { const v = m.get(key(i)), l = v.length() || 1; n.setXYZ(i, v.x / l, v.y / l, v.z / l); } return geo; }

/* ---------- 부츠 ---------- */
const BOOT = [[0, -.07, .158, .032], [.012, -.079, .176, .039], [.026, -.082, .176, .042], [.04, -.08, .15, .042], [.056, -.077, .11, .04], [.076, -.073, .068, .038], [.1, -.069, .032, .0355], [.125, -.065, .015, .032], [.15, -.061, .006, .0295]];
function bootGeo(AT, side) {
  const cy = new THREE.CatmullRomCurve3(BOOT.map(b => V(b[1], b[2], b[3]))), R = 30, S = 36, pos = [], uv = [], idx = [], a = AT.anL;
  const at = v => { const i = min(v * (BOOT.length - 1), BOOT.length - 1.001), k = i | 0; return [lerp(BOOT[k][0], BOOT[k + 1][0], i - k), cy.getPoint(v)]; };
  for (let r = -1; r <= R; r++) for (let j = 0; j <= S; j++) {
    const v = max(r, 0) / R, [y, q] = at(v), t = j / S * PI * 2, s = .5 - .5 * cos(t), lw = 1 - smooth(.03, .09, y), z = lerp(q.x, q.y, s), arch = lw * (1 - smooth(0, .02, y)) * smooth(.22, .34, s) * (1 - smooth(.5, .62, s));
    const x = r < 0 ? 0 : q.z * Math.sign(sin(t)) * pow(abs(sin(t)), .8) * (1 - .55 * lw * smooth(.6, 1, s)) + .006 * lw * smooth(.3, .9, s);
    pos.push((.052 - a.x + x) * side, y + .014 * arch + .012 * lw * pow(smooth(.72, 1, s), 1.6) - a.y, z - a.z); uv.push(s, v); if (r < R && j < S) { const k = (r + 1) * (S + 1) + j, n = k + S + 1; side > 0 ? idx.push(k, n, k + 1, k + 1, n, n + 1) : idx.push(k, k + 1, n, k + 1, n + 1, n); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

/* ---------- 머리카락: 가마에서 두상을 타고 흘러내리는 다발들 (머리 관절 기준) ---------- */
const SK = V(0, .088, -.001), RX = .092, RY = .104, RZ = .099;
// 두상을 감싸는 이어진 면. a: 방향(0=앞, +=왼쪽), th: 가르마에서 내려온 각, off: 두께층
const PART = V(sin(.5), 0, cos(.5)).multiplyScalar(.5);
const eqAt = a => lerp(1.12, 1.42, smooth(.55, 1.25, abs(a > PI ? a - PI * 2 : a))); // 앞머리는 이마 위에서 두상을 벗어난다
function onHead(a, th, off) { const k = pow(max(1 - th / 1.1, 0), 2), r = pow(max(sin(th), 0), .88), u = V(r * sin(a), cos(th), r * cos(a)).addScaledVector(PART, k); u.multiplyScalar(lerp(1, 1 / u.length(), k)); return V(SK.x + (RX + off) * u.x, SK.y + (RY + off) * u.y, SK.z + (RZ + off) * u.z); }
// 다발 하나: a0~a1 폭으로 가르마에서 시작해 이웃과 붙어 내려오다가 split부터 갈라져 y1에서 뾰족하게 모인다
// lean: 끝이 옆으로 쏠리는 각, curl: 안으로 말림, up: 이웃 위로 겹치는 높이, th0>0: 중간에서 돋아나는 겉다발
function sheet(a0, a1, y1, o = {}) {
  const { off = .015, lean = 0, curl = 0, up = 0, split = .6, th0 = 0, t = .0045, id = 0, p = 2.6, slant = 0, flare = 0, n = 34, lap = 1.05 } = o, C = 12, c = (a0 + a1) / 2, hw = (a1 - a0) / 2, pos = [], uv = [], hn = [], fade = [], idx = [], fl = [], R = C * 2 + 1, W0 = hw * .115;
  const eq = eqAt(c), HL = (eq - th0) * .13, top = onHead(c, eq, off).y, D = top - y1, L = HL + D;
  for (let i = 0; i <= n; i++) {
    const v = i / n, s = v * L, k = max((v - split) / (1 - split), 0), grow = th0 ? smooth(0, .3, v) : 1, w = (1 - pow(k, p)) * lerp(1, lap, smooth(.1, .4, v)) * (th0 ? .25 + .75 * grow : 1), lay = th0 ? up * grow - .004 * (1 - grow) : up * smooth(.12, .45, v), lf = lean * pow(smooth(.25, 1, v), 1.5);
    for (let q = 0; q <= C * 2; q++) {
      const back = q > C, x = -cos((back ? C * 2 - q : q) / C * PI), a = c + lf + x * hw * w, e = eqAt(a), th = th0 + (e - th0) * min(s / HL, 1), d = max(s - HL, 0);
      const h = off + lay + (back ? -.0016 : t * (1 - pow(x, 4)) * smooth(.12, .5, v) * (1 - pow(k, 3))) - .0013 * pow(x, 6) * (1 - smooth(split - .1, split + .15, v)), P = onHead(a, th, h), O = V(sin(a), 0, cos(a));
      P.y += slant * x * smooth(.35, 1, v) * w; if (d > 0) { const m = RZ * cos(e) / (RY * sin(e)); P.y -= d; P.addScaledVector(O, m * .026 * (1 - Math.exp(-d / .026)) + flare * sin(min(d / D, 1) * PI * .7) - curl * pow(d / D, 2.2)); }
      const N = V((P.x - SK.x) / RX ** 2, max((P.y - SK.y) / RY ** 2, -.5), (P.z - SK.z) / RZ ** 2).normalize(), edge = (1 - abs(x)) * hw * w * .115, f = .25 * (1 - Math.exp(-edge / .0062));
      pos.push(P.x, P.y, P.z); fl.push(x * W0, v, x); hn.push(N.x, N.y, N.z); fade.push(back ? -1 : 1, smooth(split * .7, split + .1, v), P.y); uv.push(id + (back ? .5 + (x > 0 ? f : .5 - f) : x < 0 ? f : .5 - f) * .998, v);
      if (i < n && q < C * 2) { const A = i * R + q, B = A + R; idx.push(A, B, A + 1, A + 1, B, B + 1); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  // 외곽선용 법선은 갈라진 끝에서만 다발 모양을 따르고, 음영용 법선(aN)은 늘 두상을 따른다
  const N = g.attributes.normal, col = new Float32Array(pos.length); for (let i = 0; i < N.count; i++) { const H = V(hn[i * 3], hn[i * 3 + 1], hn[i * 3 + 2]), r = V(N.getX(i), N.getY(i), N.getZ(i)), sg = fade[i * 3], f = fade[i * 3 + 1], q = H.clone().multiplyScalar(sg).lerp(r, f).normalize(); N.setXYZ(i, q.x, q.y, q.z); if (sg > 0) H.addScaledVector(r, .16 * f + .05).normalize(); col.set([H.x, H.y, H.z], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.userData.fl = fl; return g;
}
// 뒤로 넘겨 묶은 머리: 이마~귀 위~목덜미의 머리선에서 두상을 타고 묶은 자리로 모이는 면. [머리선 위치(SK 기준), 거쳐 가는 방향]
const TIE = V(0, -.008, -.122), LINE = [[0, .045, .094, 0, 1.3, -.35], [.045, .04, .08, .45, 1.2, -.4], [.077, .012, .048, .95, .8, -.5], [.091, -.018, .022, 1.1, .3, -.5], [.096, -.018, -.014, 1.05, .1, -.7], [.095, -.062, -.034, .85, -.35, -.9], [.066, -.104, -.050, .42, -.7, -.9], [0, -.114, -.074, 0, -.8, -.9]];
const lineAt = u => { const f = min(max(abs(u), 0), 1) * (LINE.length - 1), i = min(f | 0, LINE.length - 2), k = f - i, sg = u < 0 ? -1 : 1, G = j => LINE[min(max(j < 0 ? -j : j, 0), LINE.length - 1)], q = [0, 1, 2, 3, 4, 5].map(e => { const a = G(i - 1)[e] * (i < 1 && e % 3 === 0 ? -1 : 1), b = G(i)[e], c = G(i + 1)[e], d = i + 2 < LINE.length ? G(i + 2)[e] : G(LINE.length - 2)[e] * (e % 3 === 0 ? -1 : 1); return .5 * (2 * b + (c - a) * k + (2 * a - 5 * b + 4 * c - d) * k * k + (3 * b - a - 3 * c + d) * k * k * k); }); return [V(q[0] * sg, q[1], q[2]), V(q[3] * sg, q[4], q[5])]; };
function sweep(u0, u1, o = {}) {
  const { off = .010, up = 0, t = .0022, id = 0, n = 40, lap = 1.04 } = o, C = 10, c = (u0 + u1) / 2, hw = (u1 - u0) / 2 * lap, pos = [], uv = [], hn = [], idx = [], fl = [], R = C + 1, K = V((TIE.x - SK.x) / RX, (TIE.y - SK.y) / RY, (TIE.z - SK.z) / RZ).normalize(), P = [];
  for (let i = 0; i <= n; i++) for (let q = 0; q <= C; q++) {
    const v = i / n, x = -cos(q / C * PI); let u = c + x * hw; if (u > 1) u -= 2; if (u < -1) u += 2; const [S, M] = lineAt(u), d = V(S.x / RX, S.y / RY, S.z / RZ).normalize().multiplyScalar((1 - v) ** 2).addScaledVector(M.normalize(), 2 * v * (1 - v)).addScaledVector(K, v * v).normalize();
    const h = off + (up + t * (1 - pow(x, 4)) - .001 * pow(x, 6)) * smooth(0, .22, v) * (1 - smooth(.8, 1, v)), e = V(SK.x + (RX + h) * d.x, SK.y + (RY + h) * d.y, SK.z + (RZ + h) * d.z), p = S.add(SK).lerp(e, smooth(-.06, .24, v)), g = pow(smooth(.62, 1, v), 1.3); p.lerp(V(TIE.x + .015 * sin(u * PI), TIE.y + .015 * cos(u * PI), TIE.z), g);
    P.push(p); pos.push(p.x, p.y, p.z); fl.push(x * hw * .24, v, x); hn.push(V(d.x / RX, d.y / RY, d.z / RZ).normalize());
    if (i < n && q < C) { const A = i * R + q, B = A + R; idx.push(A, B, A + 1, A + 1, B, B + 1); }
  }
  for (let i = 0; i <= n; i++) for (let q = 0; q <= C; q++) { const A = i * R, x = -cos(q / C * PI), w = P[A].distanceTo(P[A + C]) / 2, f = .25 * (1 - Math.exp(-(1 - abs(x)) * w / .0062)); uv.push(id + (x < 0 ? f : .5 - f) * .998, i / n); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); const N = g.attributes.normal, col = [];
  let sg = 0; for (let i = 0; i < N.count; i++) sg += N.getX(i) * hn[i].x + N.getY(i) * hn[i].y + N.getZ(i) * hn[i].z; if (sg < 0) { for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]]; g.setIndex(idx); g.computeVertexNormals(); }
  for (let i = 0; i < N.count; i++) { const q = V(g.attributes.normal.getX(i), g.attributes.normal.getY(i), g.attributes.normal.getZ(i)).lerp(hn[i], .45).normalize(); col.push(q.x, q.y, q.z); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.userData.fl = fl; return g;
}
function hairGeo() {
  const L = []; let id = 1; const add = (a, b, y, o = {}) => L.push(sheet(a, b, y, { id: id++ % 90, ...o }));
  // 뒤로 넘긴 머리: 밑면 하나와 그 위의 굵기가 다른 다발들
  for (const [a, b] of [[-.5, .5], [.5, 1.5]]) L.push(sweep(a, b, { off: .0075, t: 0, id: id++ }));
  const cut = [0, .13, .25, .34, .46, .55, .64, .76, .87, 1]; for (const s of [-1, 1]) for (let i = 0; i < cut.length - 1; i++) L.push(sweep(s > 0 ? cut[i] : -cut[i + 1], s > 0 ? cut[i + 1] : -cut[i], { id: id++, up: [0, .0012, .0004][i % 3] }));
  // 앞머리: 가르마에서 오른쪽으로 쓸어내린 면과 왼쪽으로 넘긴 면
  add(-1.12, -.84, .006, { lean: -.04, up: .002, split: .5, slant: .008, p: 2.4 }); add(-.86, -.56, .030, { lean: -.03, up: .003, split: .55, slant: .012, p: 2.8 }); add(-.56, -.27, .056, { lean: -.07, up: .001, split: .58, slant: .013, p: 2.6 }); add(-.29, .20, .043, { lean: .02, up: .004, split: .5, slant: .006, p: 4 }); add(.18, .36, .070, { lean: -.05, split: .45, slant: .010, p: 2.6 });
  add(.36, .78, .028, { lean: .24, up: .003, split: .4, slant: -.016, p: 3 }); add(.76, 1.12, .004, { lean: .06, split: .5, slant: -.008, p: 2.4 });
  // 얼굴 옆으로 내려와 턱 쪽으로 모이는 긴 가닥
  for (const s of [-1, 1]) { const f = (a, b, y, o) => add(...(s > 0 ? [a, b] : [-b, -a]), y, { ...o, lean: (o.lean || 0) * s }); f(1.06, 1.36, -.098, { off: .017, curl: .030, flare: .004, lean: -.10, split: .35, p: 1.9 }); f(1.0, 1.16, -.050, { off: .019, curl: .020, lean: -.06, split: .4, p: 2 }); }
  const F = new Float32Array(L.reduce((a, q) => a + q.userData.fl.length, 0)); { let o = 0; for (const q of L) { F.set(q.userData.fl, o); o += q.userData.fl.length; } } const g = merge(L); g.setAttribute('aF', new THREE.BufferAttribute(F, 3)); g.setAttribute('aN', g.attributes.color); g.deleteAttribute('color'); return g;
}

export class Byeokha extends Hero {
  constructor(parent) { super(parent, loadModel(DATA, 'byeokha/')); this.clips = { ...TCLIPS, ...JADE_CLIPS }; this.mood = 1; }
  stand(t, br) { // 한 손은 칼집에, 체중은 뒷다리에
    return { hips: [0, .16, .05], spine: [-.03, -.06, -.05], chest: [-.02 + br * .02, -.07, -.02], head: [.0 + sin(t * .6) * .025, -.02 + sin(t * .37) * .16, .035], shR: [.1, 0, -.2 - br * .01], elR: [-.22, 0, .06], shL: [.32, 0, .36], elL: [-.62, 0, -.2], wrL: [.1, 0, .1], hpR: [-.08, -.24, -.08], knR: [.12, 0, 0], anR: [-.03, 0, 0], hpL: [.02, .1, -.03], off: [0, -.004 + br * .005, 0] };
  }
  build(scene, AT, J) {
    const U = this.hemU = { hP: { value: 1 }, mO: { value: 0 }, rimC: { value: new THREE.Color(0x5fe0b8) }, tr: { value: new THREE.Color() }, lin: { value: new THREE.Color() }, inC: { value: new THREE.Color() }, lea: { value: new THREE.Color() } };
    const pars = LN + 'uniform float hP;uniform float mO;uniform vec3 rimC,tr,lin,inC,lea;', W = this.W = AT.hips.y + .105, N = AT.neck.y, KN = AT.knL.y, r3 = { vPars: 'varying vec3 vR;', vBegin: 'vR=position;', fPars: pars + 'varying vec3 vR;' }, SH = '.02,.035,.06';
    const mk = (c, o) => toon(c, { rim: 0, shade: SH, uniforms: U, fPars: pars, ...o, fOut: (o.fOut || '') + edge(o.edge ?? '1.') });
    // 코트 앞섶: 목에서 넓게, 허리에서 좁게 벌어진다
    const OPEN = `float ya=vR.y-${f3(N)};float lim=mix(.06,.078,smoothstep(-.36,-.22,ya));lim=mix(lim,.062,smoothstep(-.16,-.03,ya));`;
    const lR = 'vec2(vR.x+vR.z*.7,vR.y+vR.z*.2)', lU = 'vec2(vU.x*.35,vU.y*.3)';
    // 코트 주름 높이(0..1 산, 가운데 .4): 팔꿈치에 몰리고 소매 끝에서 접히며, 허리에서 모인다. x는 어깨 바깥 방향, w는 팔 둘레 각
    const E = f3(AT.elL.x), FH = `float ridge(float p){return pow(.5+.5*cos(p),1.7)-.38;}
      float sleeveH(float x,float w,float s){float e=x-${E},a=.55*exp(-e*e/.0022)*(.65+.35*cos(w-1.2))+.42*smoothstep(${f3(AT.wrL.x - .17)},${f3(AT.wrL.x - .06)},x)+.20*smoothstep(${f3(AT.shL.x + .03)},${f3(AT.shL.x + .09)},x);return min(a,.8)*(.12+.88*smoothstep(-.35,.75,sin(w+e*24.+s*1.7)))*ridge(e*112.+2.8*sin(w+s*.9+.4)+1.1*sin(w*2.+e*21.+s));}
      float waistH(float a,float y){return .5*smoothstep(${f3(W + .15)},${f3(W + .02)},y)*ridge(a*9.+1.3*sin(y*26.+a*2.));}`;
    this.foldH = (x, w, s) => { const e = x - AT.elL.x, a = .55 * Math.exp(-e * e / .0022) * (.65 + .35 * cos(w - 1.2)) + .42 * smooth(AT.wrL.x - .17, AT.wrL.x - .06, x) + .20 * smooth(AT.shL.x + .03, AT.shL.x + .09, x); return min(a, .8) * (.12 + .88 * smooth(-.35, .75, sin(w + e * 24 + s * 1.7))) * (pow(.5 + .5 * cos(e * 112 + 2.8 * sin(w + s * .9 + .4) + 1.1 * sin(w * 2 + e * 21 + s)), 1.7) - .38); };
    this.waistH = (a, y) => .5 * (1 - smooth(W + .02, W + .15, y)) * (pow(.5 + .5 * cos(a * 9 + 1.3 * sin(y * 26 + a * 2)), 1.7) - .38);
    const M = this.M = {
      // 얼굴: 앞머리 그늘, 볼·턱 아래의 장밋빛 그늘, 콧대와 입술의 작은 빛을 손그림처럼 얹는다
      face: mk(0xe6d9dd, { ...r3, fColor: `{vec3 q=vR-vec3(0.,${f3(AT.head.y)},0.);float fr=step(.03,vR.z),ax=abs(q.x);
        float b=smoothstep(.074,.098,q.y+.016*smoothstep(.02,.07,ax))*fr;float sd=smoothstep(.054,.082,ax+max(-q.y,0.)*.35);float ch=smoothstep(-.03,-.056,q.y);
        vec3 k=mix(vec3(1.),vec3(.86,.74,.77),b);k*=mix(vec3(1.),vec3(.92,.79,.79),max(sd*(1.-b),ch*.6));
        float ns=1.-smoothstep(.25,1.,length((q.xy-vec2(-.0014,.0165))/vec2(.0011,.0024)));k*=1.-vec3(.3,.45,.45)*ns*fr;float nb=1.-smoothstep(.0,1.,length((q.xy-vec2(-.0052,.0235))/vec2(.0042,.013)));k*=1.-vec3(.02,.06,.055)*nb*fr;{vec2 e=vec2(vR.z+.0165,q.y-.040);float r=length(e/vec2(.0125,.021)),r2=length((e-vec2(-.002,-.003))/vec2(.0075,.0125));float er=step(.079,ax)*step(vR.z,.004);k*=1.-vec3(.10,.26,.25)*er*max((1.-smoothstep(.0,.16,abs(r-.95)))*step(-.012,e.y)*.8,1.-smoothstep(.55,1.05,r2));}diffuseColor.rgb*=k;if(diffuseColor.g<diffuseColor.r*.36&&q.y<.01)diffuseColor.rgb=mix(vec3(.69,.48,.43),vec3(.2,.065,.065),mO); // 입 안
        float mx=(q.x-.0004)/.0122,ml=abs(q.y+.0080-.0002*mx*mx);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.74,.53,.47),(1.-smoothstep(.0008,.0011,ml))*step(abs(mx),1.)*fr*(1.-mO));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.24,.085,.08),(1.-smoothstep(.00012,.0004,ml))*(1.-smoothstep(.55,1.,abs(mx)))*fr*(1.-mO)); // 다문 입의 선
        
        if((vU.x<.075||vU.x>.925)&&diffuseColor.b>=diffuseColor.r*.80){float g=max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b));diffuseColor.rgb=mix(vec3(.86,.855,.87),vec3(.47,.50,.60),smoothstep(.040,.0525,q.y))*g;}}`,
        fOut: `{vec3 q=vR-vec3(0.,${f3(AT.head.y)},0.);float fr=step(.06,vR.z);float h=1.-smoothstep(.2,1.,length((q.xy-vec2(.0009,.0218))/vec2(.0016,.0028)));outgoingLight+=vec3(.17,.16,.15)*h*fr;}`, map: tex('byeokha/face'), shade: '.50,.36,.24', edge: '.2' }), skin: mk(0xe2d5dc, { ...r3, fColor: `if(vR.y<${f3(N + .001)})diffuseColor.rgb=inC;else diffuseColor.rgb*=mix(vec3(1.),vec3(.74,.64,.70),smoothstep(${f3(N + .012)},${f3(N + .04)},vR.y));`, map: tex('body'), shade: '.46,.34,.28', edge: '.4' }),
      glove: mk(0x111111, { ...r3, fColor: 'diffuseColor.rgb=lea;' + leatherC(lR), fOut: leatherO(lR) }),
      ...Object.fromEntries(['hair', 'tress'].map(k => [k, mk(0x9ba6bd, { side: DS, shade: '.40,.32,.20', edge: '.4', ...(k === 'hair' ? { noFlip: 1, vPars: 'varying vec3 vR,vF;attribute vec3 aN,aF;', vBegin: 'vR=position;vF=aF;', vNormal: 'vec3 objectNormal=aN;' } : { vPars: 'varying vec3 vR,vF;', vBegin: 'vR=position;vF=vec3((uv.x-.5)*.10,uv.y,cos(uv.x*12.566));' }),
        // 결: 다발마다 끝에서 올라오거나 뿌리에서 내려오는 가는 갈래선(x)과 그 옆의 부드러운 그늘(y), 넓은 농담(z)
        fPars: pars + `varying vec3 vR,vF;float h1(float n){return fract(sin(n*12.9898)*43758.547);}
          vec3 flow(float id,float cw,float sd){float v=vF.y,q=vF.x/cw+id*3.71+sd+.16*sin(v*4.+id),n=floor(q),r=h1(n+id*17.+sd),k=h1(n*1.7+id*5.+sd),z=h1(n*2.3+id+sd);float d=fract(q)-.3-.4*r-.07*sin(v*5.+r*6.);
            float t=k<.42?smoothstep(mix(.3,.7,z),1.,v):k>.74?(1.-smoothstep(mix(.12,.3,z),mix(.34,.72,z),v))*smoothstep(.0,.1,v):0.;float fw=fwidth(q),w=.05*t;
            return vec3((1.-smoothstep(w,w+max(fw,.03)*1.2,abs(d)))*smoothstep(0.,.25,t)*(1.-smoothstep(.25,.7,fw)),smoothstep(0.,.02,d)*exp(-max(d,0.)*3.6)*smoothstep(0.,.4,t),vn(vec2(q*.8,v*1.3)));}`,
        fColor: `{float id=floor(vU.x+.0005),v=vF.y,ed=abs(cos(fract(vU.x+.0005)*6.2832));vec3 a=flow(id,.0135,0.),b=flow(id,.0088,9.),c=diffuseColor.rgb;
          c*=mix(.90,1.07,a.z)*(.96+.07*h1(id))*(1.+.05*vF.z);                                       // 다발마다 다른 밝기, 한쪽이 밝다
          c*=mix(vec3(1.05,1.045,1.03),vec3(.62,.71,.86),smoothstep(.25,1.,v));                      // 끝으로 갈수록 깊어지는 색
          c*=mix(vec3(.84,.85,.93),vec3(1.),smoothstep(0.,.16,v));${k === 'hair' ? 'if(!gl_FrontFacing)c*=vec3(.42,.46,.60);' : ''}                                   // 가르마 뿌리의 그늘
          c=mix(c,c*vec3(.74,.75,.86),clamp(a.y*.8+b.y*.22,0.,1.));c=mix(c,c*vec3(.44,.45,.58),clamp(a.x*.85+b.x*.26,0.,1.));
          float fw=fwidth(ed);c=mix(c,c*vec3(.5,.5,.62),smoothstep(.93-fw,.99,ed)*smoothstep(.05,.4,v)*.8);c=mix(c,c*vec3(.78,.79,.89),smoothstep(.3,1.,ed)*.55*smoothstep(.1,.6,v));
          float d=smoothstep(.02,-.14,vR.y);diffuseColor.rgb=${k === 'hair' ? 'c' : 'mix(c,c*.6+lin*.5+vec3(.02,.04,.04),smoothstep(.45,1.,v)*.6)'};}`,
        fOut: `{${LIGHT}float id=floor(vU.x+.0005);vec3 a=flow(id,.0135,0.),up=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);float n1=vn(vec2(vF.x/.0045+id*7.,1.)),n2=vn(vec2(vF.x/.013+id*3.,4.));
          float e=dot(Nn,up)+(n1-.5)*.13,f=smoothstep(.15,.65,dot(Nn,Vv));${k === 'hair' ? 'float ring=smoothstep(.40,.50,e)*(1.-smoothstep(.56,.72,e))*smoothstep(.25,.6,n2);' : 'float ring=smoothstep(.45,.7,n1)*smoothstep(.05,.15,vF.y)*(1.-smoothstep(.2,.4,vF.y))*.7;'}outgoingLight+=vec3(.125,.13,.14)*ring*f*(.35+.65*shd)*(1.-a.x);${k === 'hair' ? 'if(!gl_FrontFacing)outgoingLight*=vec3(.66,.68,.78);' : ''}}` })])),
      // 몸판: 상아색 비단 블라우스 + 검은 가죽 코르셋
      robe: mk(0x111111, { ...r3, fColor: `{float y=vR.y-${f3(W)},a=atan(vR.x,vR.z-.01);if(vR.y>${f3(N + .002)}&&abs(vR.x)<.07)discard;float top=.098+.022*cos(a*2.)-.02*exp(-a*a*22.);
        if(y<top&&y>-.075){diffuseColor.rgb=lea*1.15;${leatherC(lR)}float sm=min(abs(abs(a)-.52),min(abs(abs(a)-1.05),abs(abs(a)-1.75)));float px=fwidth(a)*1.2;diffuseColor.rgb*=1.-.6*(1.-smoothstep(.006,.012+px,sm));float st=step(.5,fract(vR.y*170.))*(1.-smoothstep(.004,.008,abs(sm-.035)));diffuseColor.rgb+=tr*.35*st;if(y>top-.007)diffuseColor.rgb=tr*.75;}
        else if(y<=-.075){diffuseColor.rgb=lea;${leatherC(lR)}}
        else{diffuseColor.rgb=inC;float ax=abs(vR.x);${fold('vn(vec2(a*11.+vR.y*4.,vR.y*6.))*.62', '.10')}diffuseColor.rgb*=mix(vec3(1.),vec3(.80,.77,.84),smoothstep(.035,.085,ax)*.8);diffuseColor.rgb*=mix(vec3(.80,.77,.84),vec3(1.),smoothstep(top,top+.035,y));
          if(vR.z>0.){float yn=vR.y-${f3(N)},cb=ax<.043?.003-(ax-.010)*1.8:-.056+(ax-.043)*1.7,cs=cb-yn;diffuseColor.rgb*=mix(vec3(1.),vec3(.60,.56,.68),smoothstep(-.004,.002,cs)*smoothstep(.017,.003,cs)*step(.008,ax));float k=ln(ax-.0125,.0006)*.55+ln(ax-.0145,.0003)*dash(vR.y,230.)*.35;for(int i=0;i<3;i++){float d=ax-.026-.0085*float(i);k+=ln(d,.0005)*.42+smoothstep(.004,.0,d)*step(0.,d)*.10;}diffuseColor.rgb*=1.-vec3(.62,.66,.56)*min(k,1.);
            float by=(fract(vR.y/.028)-.5)*.028,br=length(vec2(vR.x,by));diffuseColor.rgb=mix(diffuseColor.rgb,tr*(.55+.5*smoothstep(-.003,.003,by)),1.-smoothstep(.0030,.0036,br));diffuseColor.rgb*=1.-.35*(1.-smoothstep(.0036,.0060,length(vec2(vR.x,by+.0012))))*step(.0034,br);}if(vR.z<.01&&y>.2)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.004,.016,.015),smoothstep(${f3(N - .045)},${f3(N - .035)},vR.y));}}`,
        fOut: `{float y=vR.y-${f3(W)},a=atan(vR.x,vR.z-.01),top=.098+.022*cos(a*2.)-.02*exp(-a*a*22.);if(y<top-.007)${leatherO(lR)}else ${silkO('.55')}}` }),
      // 바지(가죽) → 무릎 아래 부츠
      legs: mk(0x111111, { ...r3, fColor: `{float a=atan(vR.x-sign(vR.x)*.085,vR.z);float b=step(vR.y,${f3(KN - .05)});diffuseColor.rgb=lea*mix(1.,.72,b);${leatherC(lR)}float so=sign(vR.x)*a;float s1=abs(so-1.55-.25*sin(vR.y*5.));diffuseColor.rgb*=1.-.55*(1.-smoothstep(.02,.05,s1))*(1.-b);float k=smoothstep(.035,.0,abs(abs(vR.y-${f3(KN + .02)})-.052))*step(abs(so),1.2);diffuseColor.rgb*=1.-.3*k;float g=(1.-smoothstep(.012,.02,abs(so-1.3)))*b;diffuseColor.rgb=mix(diffuseColor.rgb,tr*.55,g);}`, fOut: `{float b=step(vR.y,${f3(KN - .05)});${leatherO(lR, 1)}outgoingLight*=1.+b*.12;}` }),
      coat: mk(0x222222, { side: DS, vPars: 'varying vec3 vR;attribute vec3 aO;', vBegin: 'vR=aO;', fPars: pars + 'varying vec3 vR;' + FH, fColor: `{${OPEN}if(vR.z>0.&&abs(vR.x)<lim)discard;if(vR.y>${f3(N - .004)}&&abs(vR.x)<.075)discard;if(!gl_FrontFacing)diffuseColor.rgb=lin;else{${wool('vec2(vR.x+vR.z,vR.y)')}float x=abs(vR.x);float el=smoothstep(${f3(AT.elL.x - .11)},${f3(AT.elL.x)},x)*smoothstep(${f3(AT.elL.x + .13)},${f3(AT.elL.x + .02)},x),sl=smoothstep(${f3(AT.shL.x)},${f3(AT.shL.x + .05)},x);
        {float w=atan(vR.z-(${f3(AT.elL.z)}),vR.y-(${f3(AT.elL.y)})),s=sign(vR.x),h=mix(waistH(atan(vR.x,vR.z),vR.y),sleeveH(x,w,s),sl);diffuseColor.rgb*=1.-.62*smoothstep(-.02,-.20,h);diffuseColor.rgb+=(diffuseColor.rgb*.8+vec3(.004,.010,.010))*smoothstep(.06,.34,h)*.75;}
        float an=atan(-ya*.9,x),rr=length(vec2(x,ya*.9)),r0=.118+.013*abs(sin(an*3.+.35))+.004*smoothstep(.0,.5,an),yd=rr-r0;if(ya<.03){diffuseColor.rgb=mix(diffuseColor.rgb,lin*.34+vec3(.004,.008,.01),smoothstep(.001,-.001,yd));diffuseColor.rgb*=1.-.45*smoothstep(.014,.0,yd)*step(0.,yd);
          float g=ln(yd+.0016,.0011)+ln(yd+.0075,.0005)*.8;float cq=an*3.+.35,cr=abs(sin(cq));vec2 cp=vec2((fract(cq/3.1416)-.5)*.115,yd+.026);float ca=length(cp);g+=(ln(ca-.0085-.0012*atan(cp.y,cp.x),.0006)+ln(ca-.0035,.0006)*step(-.8,atan(cp.y,cp.x)))*.85*step(yd,-.009);diffuseColor.rgb=mix(diffuseColor.rgb,tr*.78,min(g,1.));}
        float cu=x-${f3(AT.wrL.x - .118)},wa=atan(vR.z-${f3(AT.wrL.z)},vR.y-${f3(AT.wrL.y)});float em=ln(cu,.0007)+ln(cu+.006+.004*sin(wa*5.),.0008)+ln(cu+.014+.004*sin(wa*5.+1.),.0005);diffuseColor.rgb=mix(diffuseColor.rgb,tr*.72,min(em,1.)*step(${f3(AT.elL.x)},x));
        float ap=abs(x-${f3(AT.shL.x + .004)}-.03*(vR.y-${f3(AT.shL.y)}));diffuseColor.rgb*=1.-.5*(1.-smoothstep(.001,.003,ap))*step(${f3(AT.shL.y - .1)},vR.y);float bs=abs(abs(atan(vR.x,-vR.z))-.55-.5*smoothstep(-.35,-.02,ya));if(vR.z<0.&&x<.17)diffuseColor.rgb*=1.-.4*(1.-smoothstep(.006,.014,bs));}}`, fOut: `if(gl_FrontFacing)${woolO}else ${silkO('.7')}` }),
      tail: mk(0x222222, { side: DS, fColor: `{float e=min(min(vU.x,1.-vU.x)*.55,(1.-vU.y)*.72);if(gl_FrontFacing){${wool('vU*vec2(.5,.7)')}${crease('vn(vec2(vU.x*11.,vU.y*1.5+2.))', '.5')}float p=step(.012,e)*step(e,.0165)+step(.021,e)*step(e,.0228);diffuseColor.rgb=mix(diffuseColor.rgb,tr*.8,min(p,1.));
        vec2 q=vec2(vU.x*7.,(1.-vU.y)*9.);float v=abs(sin(q.x*3.1416+sin(q.y*2.2)*.9))*step(.0228,e);float vine=(1.-smoothstep(.04,.1,abs(v-.5)))*smoothstep(.24,.06,1.-vU.y)*step(.0228,e);diffuseColor.rgb=mix(diffuseColor.rgb,tr*.7,vine*.55);}else{diffuseColor.rgb=lin*.55;${fold('vn(vec2(vU.x*8.,vU.y*1.4))*.8', '.3')}if(e<.02)diffuseColor.rgb*=.45;}}`, fOut: `if(gl_FrontFacing)${woolO}else ${silkO('.8')}outgoingLight+=rimC*hP*.55*smoothstep(.8,1.,vU.y+(fb(vec2(vU.x*9.,vU.y*4.-uTime*.6))-.5)*.3);`, edge: '.3' }),
      satin: mk(0x111111, { side: DS, fColor: 'diffuseColor.rgb=lin*.62;{vec2 q=vec2(vU.x*2.2,vU.y*15.);vec2 c=abs(fract(q)-.5);float d=c.x+c.y;float m=ln(d-.42,.022)+ln(length(fract(q)-.5)-.16,.02);diffuseColor.rgb*=1.+.42*min(m,1.);float e=min(vU.x,1.-vU.x);diffuseColor.rgb=mix(diffuseColor.rgb,tr*.5,ln(e-.13,.012)*dash(vU.y,64.));diffuseColor.rgb*=mix(.72,1.,smoothstep(0.,.35,vU.x));}' + fold('vn(vec2(vU.y*14.,vU.x*3.))*.7', '.16'), fOut: silkO('.9') }), wool: mk(0x222222, { side: DS, fColor: wool('vU*vec2(.08,.7)'), fOut: woolO }),
      blouse: mk(0x222222, { side: DS, fColor: 'diffuseColor.rgb=inC;' + fold('vn(vec2(vU.y*30.,vU.x*4.))*.75', '.12'), fOut: silkO('.5') }), ribbon: mk(0x222222, { side: DS, fColor: 'diffuseColor.rgb=lin*.8;{float e=abs(cos(vU.x*6.2832));diffuseColor.rgb=mix(diffuseColor.rgb,tr*.8,smoothstep(.78,.82,e)*(1.-smoothstep(.90,.94,e)));}if(vU.y>.9)diffuseColor.rgb=tr;' + fold('vn(vec2(vU.x*5.,vU.y*8.))*.8', '.2'), fOut: silkO('.9') }),
      collar: mk(0x222222, { side: DS, fColor: 'diffuseColor.rgb=inC*1.04;{float e=min(vU.x*2.6,1.-vU.y);diffuseColor.rgb*=mix(vec3(.42,.38,.46),vec3(1.),smoothstep(.02,.05,e));diffuseColor.rgb*=1.-vec3(.5,.54,.46)*(ln(e-.13,.012)*.7+ln(e-.19,.008)*dash(vU.x+vU.y,26.)*.5);diffuseColor.rgb*=mix(vec3(.84,.81,.87),vec3(1.),smoothstep(.0,.3,vU.y));if(!gl_FrontFacing)diffuseColor.rgb*=vec3(.72,.69,.78);}', fOut: silkO('.3') }),
      lea: mk(0x111111, { fColor: 'diffuseColor.rgb=lea*1.1;' + leatherC(lU), fOut: leatherO(lU, 1.1) }), boot: mk(0x111111, { fColor: `diffuseColor.rgb=lea*.85;${leatherC(lU)}{float t=vU.x-.68-.08*sin(vU.y*9.);diffuseColor.rgb*=1.-.55*(1.-smoothstep(.004,.012,abs(t)));diffuseColor.rgb=mix(diffuseColor.rgb,tr*.7,step(abs(vU.y-.13),.011));if(vU.y<.1)diffuseColor.rgb=vec3(.008);}`, fOut: `if(vU.y>.1)${leatherO(lU, 1.1)}`, edge: '.4' }), sole: toon(0x0b0b0e, { rim: .1 }),
      gold: toon(0xc79a4e, { rim: .3, metal: 1 }), jade: toon(0x2fc79a, { rim: .7, emissive: 0x0f8f6c, ei: .4, gloss: 1.6 }), scab: toon(0x101a1b, { rim: .5, gloss: .9 }), grip: toon(0x14322d, { rim: .2, fColor: '{float k=abs(sin(vU.x*25.13+vU.y*46.))*abs(sin(vU.x*25.13-vU.y*46.));diffuseColor.rgb*=.5+1.3*smoothstep(.1,.5,k);}' }), blade: new THREE.MeshStandardMaterial({ metalness: .55, roughness: .2, emissiveIntensity: .35 }),
    };
    M.face.emissive.set(0x1c1210); M.skin.emissive.set(0x1c1210);
    this.face(J); this.clothes(scene, AT, J); this.hair(scene, J); this.gear(scene, AT, J);
    this.dyn.push(...this.bodyR.meshes); this.scene.traverse(o => { const u = o.userData.outline && o.material.uniforms?.w; if (u) u.value = .0014; });
    for (const m of [M.hair, M.tress]) m.userData.out.uniforms.col.value = new THREE.Color(.9, 1.45, 1.3); for (const m of [M.face, M.skin]) m.userData.out?.uniforms && (m.userData.out.uniforms.col.value = new THREE.Color(1.5, .8, .62));
  }
  face() {
    const { M, bodyR: B } = this, { geometry } = this.mdl; { const f = geometry('face'), h = this.AT.head, o = B.add(f, M.face, true, true).children[0]; o.geometry = cut(f.clone(), (x, y, z) => (abs(x) < .03 && y - h.y < .03 && z - h.z > .06) || (abs(x) > .068 && z - h.z < .03)); } // 입 둘레와 귀 안쪽에는 외곽선을 긋지 않는다
    const flat = (c, map) => new THREE.MeshBasicMaterial({ color: c, map: map || null, side: DS, transparent: true, depthWrite: false }), put = (g, m, order) => { const o = B.add(g, m, false); o.castShadow = false; o.renderOrder = order; };
    // 앞머리 너머로 눈과 눈썹이 비친다: 깊이를 6.5cm 앞당겨 앞머리는 뚫되 손이나 머리 뒤쪽은 뚫지 못하게 한다
    const [up, lo] = this.mdl.META.lid, poly = c => c.reduce((a, k) => a ? `(${a}*t+(${k.toFixed(5)}))` : `(${k.toFixed(5)})`, ''), veils = []; const veil = (m, clip) => { m = m.clone(); m.opacity = .42; m.onBeforeCompile = s => { s.vertexShader = 'varying vec2 vE;varying float vF;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\nvE=vec2(abs(position.x),position.y-${f3(this.AT.head.y)});`).replace('#include <project_vertex>', '#include <project_vertex>\n{vec3 fw=vec3(0.,0.,1.),sw=vec3(sign(position.x),0.,0.);\n#ifdef USE_SKINNING\nfw=mat3(skinMatrix)*fw;sw=mat3(skinMatrix)*sw;\n#endif\nvF=smoothstep(.42,.72,dot(normalize(normalMatrix*fw),normalize(-mvPosition.xyz)))*smoothstep(-.36,-.16,dot(normalize(normalMatrix*sw),normalize(-mvPosition.xyz)));vec4 q=projectionMatrix*(mvPosition+vec4(0.,0.,.065,0.));gl_Position.z=q.z/q.w*gl_Position.w;}');
      s.fragmentShader = 'varying vec2 vE;varying float vF;\n' + s.fragmentShader.replace('#include <opaque_fragment>', 'diffuseColor.a*=vF;\n#include <opaque_fragment>'); // 옆에서 볼 때와 먼 쪽 눈은 비치지 않는다
      if (clip) s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>\n{float t=(vE.x-.044)/.025;if(vE.x<${clip > 1 ? '.0300' : '.0255'}||vE.x>.0640||vE.y>${poly(up)}||vE.y<${poly(lo)})discard;}`); }; m.customProgramCacheKey = () => 'veil' + clip; veils.push(m); return m; };
    const eye = geometry('face').clone(), uv = eye.attributes.uv, ps = eye.attributes.position, ix = [...eye.index.array], keep = [], hy = this.AT.head.y; for (let i = 0; i < ix.length; i += 3) { const a = ix[i], u = uv.getX(a); if ((u < .075 || u > .925) && ps.getZ(a) > .05 && ps.getY(a) - hy > .025 && ps.getY(a) - hy < .066) keep.push(a, ix[i + 1], ix[i + 2]); } eye.setIndex(keep); put(eye, veil(flat(0xb4b8c6), 2), -6);
    for (const [k, m] of [['iris', flat(0xe4e6e4, tex('byeokha/iris'))], ['lash', flat(0xffffff, tex('byeokha/lash'))]]) { put(geometry(k), veil(m, +(k === 'iris')), k === 'iris' ? -5 : -4); put(geometry(k), m, k === 'iris' ? -3 : -2); }
    // 얼굴과 머리는 그림자를 한 덩어리로 받는다: 머리카락 그림자가 얼룩지지 않고, 처마 밑에 들어가면 통째로 어두워진다
    const at = this.shadeP = { value: V() }; for (const m of [M.face, M.hair]) { const f = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { f(s, r); s.uniforms.shP = at; s.vertexShader = 'uniform vec3 shP;\n' + s.vertexShader.replace('#include <shadowmap_vertex>', '#ifdef USE_SHADOWMAP\nworldPosition=vec4(shP,1.);\n#endif\n#include <shadowmap_vertex>'); }; }
    const ex = B.express.bind(B); B.express = (w, dt) => { veils.forEach((m, i) => i < 2 && (m.opacity = .42 * max(1 - (w.close || 0) * 1.6, 0))); const o = max(w.mouthA || 0, w.mouthE || 0); this.hemU.mO.value += (min(o * 4, 1) - this.hemU.mO.value) * min(dt * 14, 1); return ex({ browAngry: .2, eyeAngry: .12, ...w, close: max(w.close || 0, .06), smile: (w.smile || 0) * .25 }, dt); }; // 차분하고 단단한 표정
  }
  clothes(scene, AT, J) {
    const { M, bodyR: B, W } = this, { geometry } = this.mdl, N = AT.neck.y, robe = geometry('robe'), legs = geometry('legs'), skin = geometry('skin'), WR = AT.wrL.x;
    const neck = skin.clone(); B.add(cut(neck, x => abs(x) > .3), M.skin, true, true); B.add(cut(skin, x => abs(x) < .3), M.glove, true, true);
    // 코트 몸판: 블라우스 몸판을 바깥으로 띄우고 어깨를 각지게 세운다
    const coat = robe.clone(); { const p = coat.attributes.position, n = coat.attributes.normal, sx = AT.shL.x + .012; for (let i = 0; i < p.count; i++) { const x = abs(p.getX(i)), y = p.getY(i), arm = smooth(AT.shL.x - .01, AT.shL.x + .05, x), up = smooth(W + .04, W + .2, y), cuff = smooth(WR - .14, WR - .04, x), o = lerp(.0135 + .005 * up, .0165, arm) + .006 * cuff;
      const pad = (x < sx ? pow(smooth(.055, sx, x), 1.2) : 1 - .42 * smooth(sx, sx + .03, x) - .58 * smooth(sx + .02, AT.elL.x, x)) * smooth(AT.shL.y - .015, AT.shL.y + .04, y); p.setXYZ(i, p.getX(i) + n.getX(i) * o + Math.sign(p.getX(i)) * pad * .008, y + n.getY(i) * o + pad * .024, p.getZ(i) + n.getZ(i) * o); } weld(coat); }
    const lim = y => { const q = y - N; return lerp(lerp(.06, .078, smooth(-.36, -.22, q)), .062, smooth(-.16, -.03, q)); };
    const at = surfaceOf(robe, AT), atC = surfaceOf(coat, AT), fm = new THREE.Mesh(coat.clone(), new THREE.MeshBasicMaterial({ side: DS })), ray = new THREE.Raycaster(), front = (x, y, o) => { ray.set(V(x, y, .6), V(0, 0, -1)); const h = ray.intersectObject(fm)[0]; return V(x, y, (h ? .6 - h.distance : 0) + o); }; cut(coat, (x, y, z) => y < W - .075 || abs(x) > WR - .012 || (z > 0 && abs(x) < lim(y) - .006) || (y > N && abs(x) < .07));
    const coatF = split(coat); { const p = coatF.attributes.position, n = coatF.attributes.normal; coatF.setAttribute('aO', new THREE.BufferAttribute(p.array.slice(), 3)); for (let i = 0; i < p.count; i++) { const X = p.getX(i), x = abs(X), y = p.getY(i), z = p.getZ(i), sl = smooth(AT.shL.x, AT.shL.x + .05, x), h = lerp(this.waistH(atan2(X, z), y) * .010, this.foldH(x, atan2(z - AT.elL.z, y - AT.elL.y), Math.sign(X)) * .026, sl); p.setXYZ(i, X + n.getX(i) * h, y + n.getY(i) * h, z + n.getZ(i) * h); } weld(coatF); }
    cut(robe, (x, y) => abs(x) > AT.shL.x + .06 || (y > N + .012 && abs(x) < .06)); B.add(robe, M.robe, true, true); B.add(cut(legs, (x, y) => y < .1), M.legs, true, true); B.add(coatF, M.coat, true, true);
    const wear = (geo, m, ref = robe) => B.add(B.attach(geo, ref), m), ring = (s, y, w, t, off, a0 = 0, tilt = 0) => band(s, Array.from({ length: 25 }, (_, i) => { const a = lerp(a0, PI * 2 - a0, i / 24); return [y + cos(a) * tilt, a]; }), w, t, off, 64, -1);
    // 블라우스 깃과 목걸이 띠, 브로치
    const atN = surfaceOf(neck, AT); wear(ring(atN, N - .002, .012, .003, .005, 0, -.006), M.blouse, neck);
    for (const s of [-1, 1]) { // 뾰족한 셔츠 깃: 목선에서 접혀 앞섶 위로 떨어진다
      const U = 22, K = 8, pos = [], uv = [], idx = [], fz = (x, y) => front(x, y, .0005), end = new THREE.CatmullRomCurve3([fz(.043, N - .056), fz(.056, N - .036), V(.069, N - .012, AT.neck.z + .034), V(.066, N + .002, AT.neck.z), V(.049, N + .010, AT.neck.z - .034), V(.025, N + .012, AT.neck.z - .049)]);
      for (let q = 0; q <= U; q++) { const u = q / U, a = lerp(.16, 2.7, pow(u, .85)), t = atN(N + .013 + .006 * smooth(.3, 2.4, a) - .010 * (1 - smooth(0, .5, a)), a, .007), e = end.getPoint(pow(u, 1.15)); for (let k = 0; k <= K; k++) { const v = k / K, c = t.clone().lerp(e, v), o = sin(v * PI) * .0065 * (.5 + .5 * smooth(0, .25, u)), d = V(c.x, .02, c.z - AT.neck.z).normalize(); c.addScaledVector(d, o); c.y += o * .7; pos.push(c.x * s, c.y, c.z); uv.push(u, v); if (q < U && k < K) { const A = q * (K + 1) + k, B = A + K + 1; s > 0 ? idx.push(A, A + 1, B, B, A + 1, B + 1) : idx.push(A, B, A + 1, A + 1, B, B + 1); } } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); wear(g, M.collar);
    } wear(ring(atN, N + .022, .0065, .003, .0095, 0, -.008), M.lea, neck);
    const bro = new THREE.Group(), bp = at(N - .046, 0, .016); bro.scale.setScalar(.82); bro.position.copy(bp).sub(AT.upper); J.upper.add(bro); mesh(new THREE.TorusGeometry(.0125, .003, 8, 6), M.gold, bro); mesh(new THREE.SphereGeometry(.0098, 6, 5).scale(1, 1.15, .6), M.jade, bro, [0, 0, .002]); for (const s of [-1, 1]) mesh(sweepGeo([[s * .012, .002, 0], [s * .03, .009, -.004], [s * .047, .004, -.014]], .0055, .002, V(0, 0, 1), 10, 6), M.gold, bro);
    for (const s of [-1, 1]) this.chains.push(new Chain(scene, J.upper, [bp.x - AT.upper.x + s * .008, bp.y - AT.upper.y - .01, bp.z - AT.upper.z + .008], 12, .150 - (s > 0) * .035, .0098, .0018, M.ribbon, { dir: [s * .14, -1, .2], stiff: .6, soft: .3, g: 15, air: .4, wf: u => (.5 + u * .8) * (1 - .85 * smooth(.86, 1, u)) }));
    // 코르셋 여밈쇠와 벨트
    for (let i = 0; i < 5; i++) { const y = W + .068 - i * .029, q = at(y, 0, .006), g = new THREE.Group(); g.position.copy(q).sub(AT.spine); J.spine.add(g); mesh(new THREE.BoxGeometry(.022, .0045, .003), M.gold, g); for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(.0036, 8, 6), M.gold, g, [s * .012, 0, .001]); }
    wear(ring(at, W - .062, .0165, .005, .014), M.lea); wear(ring(at, W - .045, .0016, .003, .018), M.gold); wear(ring(at, W - .079, .0016, .003, .018), M.gold);
    { const q = at(W - .062, 0, .022), g = new THREE.Group(); g.position.copy(q).sub(AT.hips); J.hips.add(g); const r = new THREE.TorusGeometry(.021, .0038, 8, 4).rotateZ(PI / 4); r.scale(1.25, .95, 1); mesh(r, M.gold, g); mesh(new THREE.OctahedronGeometry(.0095).scale(1, 1, .5), M.jade, g, [0, 0, .002]); }
    // 코트 깃: 비단 라펠 → 금선 → 세운 뒷깃
    for (const s of [-1, 1]) {
      const vs = [...Array.from({ length: 11 }, (_, i) => i / 10 * .3), ...Array.from({ length: 24 }, (_, i) => .301 + i / 23 * .699)], R = vs.length - 1, K = 9, wd = v => (v <= .3 ? lerp(.030, .055, v / .3) : lerp(.040, .003, smooth(.3, 1, v))), pos = [], uv = [], idx = [], rim = [], inr = [];
      // 접힌 선에서 둥글게 솟고, 끝은 몸판 위에 떠 있다가 두께만큼 꺾여 내려간다
      for (let q = 0; q <= R; q++) { const v = vs[q], y = N - .008 - v * .35, x0 = lim(y) - .004, fat = 1 - .75 * smooth(.35, 1, v); for (let k = 0; k <= K; k++) { const u = min(max(k - 1, 0) / (K - 2), 1), c = front((x0 + wd(v) * u) * s, y - .016 * u * (v <= .3 ? -1 : .35), k === K ? .001 : !k ? -.012 : .005 + fat * (.013 * pow(sin(min(u * 1.9, PI / 2)), .8) - .003 * u)); pos.push(c.x, c.y, c.z); uv.push(u, v); if (k === K - 1) rim.push(c); if (k === 1) inr.push(c); if (q < R && k < K) { const a = q * (K + 1) + k, b = a + K + 1; s > 0 ? idx.push(a, b, a + 1, a + 1, b, b + 1) : idx.push(a, a + 1, b, a + 1, b + 1, b); } } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); wear(g, M.satin, coat);
      const nt = Array.from({ length: 9 }, (_, i) => rim[10].clone().lerp(rim[11], i / 8)), lift = l => l.map(c => c.clone().add(V(0, 0, .0016)));
      for (const l of [lift(rim.slice(0, 11)), lift(nt), lift(rim.slice(11)), inr]) wear(new Sweep(l.length, 6).fill(l, () => .0021, () => .0018, V(0, 0, 1)).geo, M.gold, coat);
    }
    const solid = (geo, m) => { const n = geo.attributes.position.count, si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4), b = B.skeleton.bones.indexOf(J.upper); for (let i = 0; i < n; i++) { si[i * 4] = b; sw[i * 4] = 255; } geo.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4, true)); return B.add(geo, m); };
    { // 세웠다가 바깥으로 접어 내린 깃: 안쪽 단 → 둥근 접힘 → 어깨 위로 떨어지는 자락
      const seg = 48, prof = new THREE.CatmullRomCurve3([[0, -.004], [.004, .026], [.009, .050], [.017, .060], [.026, .054], [.035, .032], [.043, .001]].map(q => V(q[0], q[1], 0))), K = 16, pos = [], uv = [], idx = [], down = (x, z) => { ray.set(V(x, N + .2, z), V(0, -1, 0)); const h = ray.intersectObject(fm)[0]; return h ? N + .2 - h.distance : -9; };
      const M0 = 9, sec = Array.from({ length: seg + 1 }, (_, i) => { const a = lerp(.92, PI * 2 - .92, i / seg), back = .5 - .5 * cos(a), h = lerp(.55, 1, smooth(.18, .7, back)), w = lerp(.80, 1.08, smooth(.18, .5, back)), P = j => { const q = prof.getPoint(j / K), dr = q.x * w; return V(sin(a) * (.073 + dr), N - .010 + q.y * h - .010 * cos(a), AT.neck.z + .003 + cos(a) * (.069 + dr * .9)); }; return { P, e: P(K) }; });
      let low = sec.map(q => max(q.e.y, down(q.e.x, q.e.z) + .004)); for (let t = 0; t < 10; t++) low = low.map((y, i) => (low[max(i - 1, 0)] + y * 2 + low[min(i + 1, seg)]) / 4);
      for (let j = 0; j <= K; j++) for (let i = 0; i <= seg; i++) { const c = sec[i].P(j), top = max(sec[i].P(M0).y, low[i] + .016), base = sec[i].P(0).y; c.y = j <= M0 ? lerp(base, top, (c.y - base) / (sec[i].P(M0).y - base)) : lerp(low[i] + .005, top, 1 - pow((j - M0) / (K - M0), 1.5)); pos.push(c.x, c.y, c.z); uv.push(i / seg, j / K); if (j < K && i < seg) { const q = j * (seg + 1) + i, w = q + seg + 1; idx.push(q, w, q + 1, q + 1, w, w + 1); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); solid(g, M.wool);
      const at3 = k => V(pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]), e = []; for (let j = M0 + 1; j < K; j++) e.push(at3(j * (seg + 1))); for (let i = 0; i <= seg; i++) e.push(at3(K * (seg + 1) + i)); for (let j = K - 1; j > M0; j--) e.push(at3(j * (seg + 1) + seg)); solid(new Sweep(e.length, 6).fill(e, () => .0024, () => .0024, V(0, 1, .01)).geo, M.gold); }
    // 허리 뒤 장식 띠와 단추, 두 갈래 자락
    wear(ring(atC, W - .055, .017, .004, .006, .62), M.wool, coat); for (const a of [2.5, -2.5]) { const q = atC(W - .055, a, .012), g = new THREE.Group(); g.position.copy(q).sub(AT.hips); g.rotation.y = a; J.hips.add(g); mesh(new THREE.CylinderGeometry(.0085, .0095, .005, 14).rotateX(PI / 2), M.gold, g); }
    const flap = (a0, a1, o) => this.skirts.push(new Skirt(scene, J.hips, M.tail, { a0, a1, C: 27, R: 12, r0: .139, r1: .245, len: .7, bk: .05, pleat: 2.5, fold: .019, top: .082, hold: .024, ...o })); flap(.6, PI - .02, {}); flap(PI + .02, PI * 2 - .6, {});
    for (const [s, x] of [['R', -1], ['L', 1]]) {
      const el = J['el' + s], len = AT.wrL.x - AT.elL.x, c = new THREE.Group(); el.add(c); const y = -len + .014, g = lathe([[.041, y - .003], [.0465, y], [.0475, y + .05], [.0445, y + .055]], 1.08, 28); mesh(g, M.wool, c); for (const q of [y + .001, y + .053]) { const t = new THREE.TorusGeometry(q > y + .02 ? .0462 : .0455, .0018, 6, 32).rotateX(PI / 2); t.scale(1, 1, 1.08); mesh(t, M.gold, c, [0, q, 0]); } for (let i = 0; i < 3; i++) mesh(new THREE.SphereGeometry(.0042, 10, 8), M.gold, c, [x * .044, y + .012 + i * .014, -.02]); // 접은 소매
      const w = J['wr' + s], b = new THREE.TorusGeometry(.0265, .003, 8, 24).rotateX(PI / 2); b.scale(.82, 1, 1.12); mesh(b, M.gold, w, [0, -.012, .002]);
      const an = J['an' + s]; mesh(bootGeo(AT, x), M.boot, an); const hx = (.052 - AT.anL.x) * x, sole = y => y - AT.anL.y; mesh(new THREE.BoxGeometry(.05, .022, .046), M.sole, an, [hx, sole(.007), -.05 - AT.anL.z]); { const t = new THREE.TorusGeometry(.0365, .0042, 6, 28).rotateX(PI / 2); t.scale(1, 1, 1.24); const m = mesh(t, M.lea, an, [hx, sole(.105), -.02 - AT.anL.z]); m.rotation.x = .16; mesh(new THREE.BoxGeometry(.016, .016, .004).rotateY(PI / 2), M.gold, an, [hx + x * .038, sole(.104), -.015 - AT.anL.z]); }
      const kn = J['kn' + s], bt = new THREE.Group(); bt.position.set(0, -.058, -.006); bt.rotation.x = -.06; kn.add(bt); mesh(lathe([[.05, -.02], [.0565, -.016], [.0595, .008], [.0555, .012]], 1.02, 30), M.lea, bt); for (const q of [-.016, .009]) mesh(new THREE.TorusGeometry(q > 0 ? .0595 : .0567, .0017, 6, 34).rotateX(PI / 2), M.gold, bt, [0, q, 0]); // 부츠 목
    }
    { const hp = J.hpL, g = new THREE.Group(); g.position.set(.004, -.2, .002); g.rotation.set(0, -1.2, 0); hp.add(g); const t = new THREE.CylinderGeometry(.0815, .0785, .024, 36, 1, true); mesh(t, M.lea, g); mesh(new THREE.BoxGeometry(.004, .034, .026), M.gold, g, [.0815, 0, .012]); } // 허벅지 띠
  }
  hair(scene, J) {
    const { M } = this, H = J.head, ch = this.chains; mesh(hairGeo(), M.hair, H); 
    // 목덜미에서 묶어 늘어뜨린 긴 머리와 비취 장식
    const knot = new THREE.Group(); knot.position.set(0, -.012, -.128); knot.rotation.x = .5; H.add(knot); mesh(lathe([[.012, -.02], [.0185, -.016], [.0205, 0], [.0185, .016], [.012, .02]], .9, 20), M.gold, knot); mesh(new THREE.TorusGeometry(.0195, .0042, 8, 24).rotateX(PI / 2), M.jade, knot);
    this.locks = []; for (let i = 0; i < 7; i++) { const a = [0, -.5, .5, -1, 1, -.25, .25][i], b = i > 4, c = new Chain(scene, H, [a * .009, -.026, -.13 - (b ? .008 : 0)], 14, .74 - abs(a) * .12 - (b ? .1 : 0), .021 - abs(a) * .005, .0095, M.tress, { soft: .3, lead: this.locks[0], dir: [a * .2, -.9, -.45], stiff: .35, g: 13, air: .9, rise: .03, wf: u => (.45 + .85 * smooth(0, .3, u)) * pow(1 - u, .55) + .012 }); this.locks.push(c); ch.push(c); }
    for (const s of [-1, 1]) ch.push(new Chain(scene, H, [s * .012, -.012, -.142], 12, .5 + s * .05, .0095, .002, M.ribbon, { dir: [s * .6, -.6, -.7], stiff: .2, soft: .3, g: 10, air: 1.1, rise: .05, wf: u => .8 + u * .5 }));
    // 옆머리 핀과 귀걸이
    const pin = new THREE.Group(); pin.position.set(-.1045, .096, .046); pin.rotation.set(0, -1.05, .25); H.add(pin); for (const r of [-.5, 0, .5]) mesh(sweepGeo([[0, 0, .004], [.016 * cos(r), .016 * sin(r), .009], [.036 * cos(r), .036 * sin(r), .004]], .0042, .0018, V(0, 0, 1), 10, 6), M.gold, pin); mesh(new THREE.SphereGeometry(.0062, 10, 8), M.jade, pin, [0, 0, .007]);
    for (const s of [-1, 1]) { const e = new THREE.Group(); e.position.set(s * .0935, .006, -.014); H.add(e); mesh(new THREE.TorusGeometry(.0042, .0011, 6, 16).rotateY(PI / 2), M.gold, e); mesh(new THREE.SphereGeometry(.0042, 10, 8).scale(.8, 1.7, .8), M.jade, e, [0, -.0115, 0]); }
  }
  gear(scene, AT, J) {
    const { M } = this; this.sword = new THREE.Group(); this.sword.position.set(.022, -.082, .036); J.wrR.add(this.sword); swordMeshes(this.sword, M.blade, M.grip, M.gold); mesh(new THREE.SphereGeometry(.0085, 10, 8).scale(1, .7, 1), M.jade, this.sword, [0, .008, .06]);
    const sh = this.sheath = new THREE.Group(); sh.position.set(.27, -.36, -.6); sh.rotation.set(2.62, .1, 0, 'YXZ'); J.hips.add(sh); const o = sh;
    const put = (g, m) => { g.rotateX(-PI / 2); mesh(g, m, o); }; put(lathe([[.001, 0], [.02, .01], [.023, .2], [.0255, .9], [.0235, .95]], .6, 14), M.scab); for (const [y, l] of [[0, .1], [.36, .03], [.62, .03], [.85, .1]]) put(lathe([[.001 + (y > 0) * .024, y - .002], [.028, y + .006], [.029, y + l * .5], [.028, y + l - .006], [.024, y + l]], .62, 14), M.gold);
    { sh.updateMatrix(); for (const [a, z] of [[1.2, -.84], [1.95, -.6]]) { const e = V(0, 0, z).applyMatrix4(sh.matrix), b = V(sin(a) * .165, .045, cos(a) * .15), m = b.clone().lerp(e, .55); m.x += .012; m.y -= .02; mesh(sweepGeo([b.toArray(), m.toArray(), e.toArray()], .0065, .0022, V(1, 0, 0), 14, 6), M.lea, J.hips); } } // 칼집을 매단 가죽끈
    this.hiltG = new THREE.Group(); o.add(this.hiltG); const d = this.hilt = new THREE.Group(); this.hiltG.add(d); d.position.z = -.9; swordMeshes(d, M.blade, M.grip, M.gold); d.children[0].visible = false;
    this.chains.push(this.tassel = new Chain(scene, this.hilt, [0, 0, -.15], 9, .24, .005, .005, M.ribbon, { stiff: .05, wf: u => u < .35 ? .4 : u < .45 ? 1.9 : 1.5 + u }));
  }
  update(...a) { const r = super.update(...a); if (!this.sun) this.scene.parent?.traverse(o => { if (o.isDirectionalLight && o.castShadow) this.sun = o; }); const P = this.shadeP.value; this.J.head.localToWorld(P.set(0, .08, 0)); if (this.sun) P.addScaledVector(V().subVectors(this.sun.position, this.sun.target.position).normalize(), .34); return r; }
  setGear(w, a) {
    const u = this.hemU, M = this.M; u.rimC.value.set(w.mid).lerp(new THREE.Color(1, 1, 1), .2); u.tr.value.set(a.trim); u.lin.value.set(a.lining); u.inC.value.set(a.inner); u.lea.value.set(a.leather); for (const k of ['coat', 'tail', 'wool']) M[k].color.set(a.robe); M.satin.color.set(a.lining); M.ribbon.color.set(a.lining); M.gold.color.set(a.trim); M.blade.color.set(w.blade); M.blade.emissive.set(w.mid);
  }
  skinCloth() { }
}
