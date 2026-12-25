// 지역 공용: 지금 지역 상태, 잎·나무·지붕 형상
import * as THREE from 'three';
import { V, sin, cos, PI, max, min, abs, pow, sqrt, clamp, lerp, smooth, rng, patch, merge, sweepGeo } from '../util.js';

export const SIZE = 240;
export const SUN = V(-.62, .52, -.74).normalize(), sunView = { value: V() }, colliders = []; // {x,z,r,y}
export const now = { ground: () => 0, path: () => 0 }; // 지금 지은 지역의 땅 높이·길
export const C = h => new THREE.Color(h);

export function leafTex(kind) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d', { willReadFrequently: true }), r = rng(kind.length * 7 + 3); let edge = [190, 190, 190];
  if (kind === 'maple') for (let i = 0; i < 64; i++) {
    const a = r() * 7, d = sqrt(r()) * 104, x = 128 + cos(a) * d, y = 128 + sin(a) * d, s = 13 + r() * 13, v = 175 + r() * 80; g.save(); g.translate(x, y); g.rotate(r() * 7); g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath();
    for (let k = 0; k < 10; k++) { const q = k / 10 * PI * 2, R = k % 2 ? s * .42 : s * (k === 0 ? 1.15 : .95); g.lineTo(cos(q) * R, sin(q) * R); } g.fill(); g.restore();
  } else if (kind === 'pine') { // 위쪽이 가지 밑동
    g.strokeStyle = '#8a7a66'; g.lineWidth = 6; g.beginPath(); g.moveTo(128, 0); g.lineTo(128, 236); g.stroke();
    for (let i = 0; i < 520; i++) { const y = r() * 232, s = r() < .5 ? -1 : 1, w = (1 - pow(y / 250, 2.2)) * 108 * (.55 + r() * .5) + 14, v = 130 + r() * 125, sub = r() * .75; g.strokeStyle = `rgb(${v},${v},${v})`; g.lineWidth = 2.6 + r() * 2.2; const x0 = 128 + s * w * sub; g.beginPath(); g.moveTo(x0, y + w * sub * .35); g.lineTo(x0 + s * (12 + r() * 16), y + w * sub * .35 + 10 + r() * 16); g.stroke(); }
  } else if (kind === 'snowpine') { // 눈 얹힌 침엽: 색을 그림에 직접 담는다
    edge = [150, 175, 205]; g.strokeStyle = '#3a4250'; g.lineWidth = 6; g.beginPath(); g.moveTo(128, 0); g.lineTo(128, 236); g.stroke();
    for (let i = 0; i < 900; i++) { const y = r() * 232, s = r() < .5 ? -1 : 1, w = (1 - pow(y / 250, 2.2)) * 108 * (.55 + r() * .5) + 14, sub = r() * .8, sn = i > 330; const v = r(); g.strokeStyle = sn ? `rgb(${205 + v * 50},${220 + v * 35},${240 + v * 15})` : `rgb(${30 + v * 40},${62 + v * 46},${76 + v * 40})`; g.lineWidth = (sn ? 4.6 : 2.6) + r() * 3; const x0 = 128 + s * w * sub, L = sn ? .8 : 1.15; g.beginPath(); g.moveTo(x0, y + w * sub * .35 - (sn ? 3 : 0)); g.lineTo(x0 + s * (12 + r() * 16) * L, y + w * sub * .35 + (10 + r() * 16) * L); g.stroke(); }
  } else if (kind === 'blossom') { // 다섯 잎 꽃송이
    edge = [235, 190, 205]; for (let i = 0; i < 110; i++) { const a = r() * 7, d = sqrt(r()) * 108, x = 128 + cos(a) * d, y = 128 + sin(a) * d, s = 8 + r() * 9, v = r(); g.save(); g.translate(x, y); g.rotate(r() * 7); g.fillStyle = `rgb(${225 + v * 30},${150 + v * 85},${180 + v * 60})`; for (let k = 0; k < 5; k++) { g.beginPath(); g.ellipse(cos(k * 1.2566) * s * .55, sin(k * 1.2566) * s * .55, s * .52, s * .4, k * 1.2566, 0, 7); g.fill(); } g.fillStyle = '#c4486e'; g.beginPath(); g.arc(0, 0, s * .17, 0, 7); g.fill(); g.restore(); }
  } else if (kind === 'willow') { // 늘어진 버들: 위에서 아래로
    for (let i = 0; i < 9; i++) { let x = 16 + i * 28 + r() * 8, L = 170 + r() * 80, w = (r() - .5) * 22; const v = 120 + r() * 90; g.strokeStyle = `rgb(${v * .8},${v * .8},${v * .6})`; g.lineWidth = 2.5; g.beginPath(); g.moveTo(x, 0); g.quadraticCurveTo(x + w, L * .5, x + w * .4, L); g.stroke(); for (let y = 4; y < L; y += 7) { const u = y / L, px = x + 2 * (1 - u) * u * w + u * u * w * .4, s = r() < .5 ? -1 : 1, q = 150 + r() * 105; g.fillStyle = `rgb(${q},${q},${q})`; g.save(); g.translate(px, y); g.rotate(PI / 2 + s * (.35 + r() * .4)); g.beginPath(); g.ellipse(9, 0, 11, 3.2, 0, 0, 7); g.fill(); g.restore(); } }
  } else if (kind === 'lily') { // 피안화 한 송이 (아래가 줄기)
    edge = [150, 20, 30]; g.strokeStyle = '#5a7a4a'; g.lineWidth = 7; g.beginPath(); g.moveTo(128, 256); g.quadraticCurveTo(118, 170, 128, 92); g.stroke(); g.lineCap = 'round';
    for (let i = 0; i < 26; i++) { const a = i / 26 * PI * 2, l = 58 + r() * 40, v = 170 + r() * 85; g.strokeStyle = i % 3 ? `rgb(${v},${28 + r() * 30},${42 + r() * 20})` : '#ffb0a0'; g.lineWidth = i % 3 ? 9 : 2.6; g.beginPath(); g.moveTo(128, 88); g.quadraticCurveTo(128 + cos(a) * l * .8, 88 - 30 + sin(a) * l * .4, 128 + cos(a) * l * 1.15, 88 - 34 * (i % 2) + sin(a) * l * .62); g.stroke(); }
  } else if (kind === 'poplar') { edge = [225, 170, 70]; for (let i = 0; i < 150; i++) { const a = r() * 7, d = sqrt(r()) * 108, x = 128 + cos(a) * d, y = 128 + sin(a) * d, s = 8 + r() * 7, v = r(); g.fillStyle = `rgb(${215 + v * 40},${140 + v * 85},${45 + v * 50})`; g.beginPath(); g.ellipse(x, y, s, s * .72, r() * 7, 0, 7); g.fill(); }
  } else for (let i = 0; i < 34; i++) { const x = 128 + (r() - .5) * 170, y = 20 + r() * 150, l = 50 + r() * 46, a = PI / 2 + (r() - .5) * 1.7, v = 165 + r() * 90; g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * .35, -8, l, 0); g.quadraticCurveTo(l * .35, 8, 0, 0); g.fill(); g.restore(); }
  // 투명 부분 색 번짐 방지
  const im = g.getImageData(0, 0, 256, 256); for (let i = 0; i < im.data.length; i += 4) if (im.data[i + 3] < 8) { im.data[i] = edge[0]; im.data[i + 1] = edge[1]; im.data[i + 2] = edge[2]; }
  const t = new THREE.DataTexture(new Uint8Array(im.data.buffer), 256, 256); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t;
}
export function cards(list) { // [{p, right, up, n, w, h, c}]
  const pos = [], nor = [], uv = [], col = [], idx = [];
  list.forEach((q, i) => { for (const [a, b] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { const v = q.p.clone().addScaledVector(q.right, a * q.w / 2).addScaledVector(q.up, (q.mid ? b - .5 : b) * q.h); pos.push(v.x, v.y, v.z); nor.push(q.n.x, q.n.y, q.n.z); uv.push((a + 1) / 2, b); col.push(q.c, q.c, q.c); } const k = i * 4; idx.push(k, k + 1, k + 2, k, k + 2, k + 3); });
  const g = new THREE.BufferGeometry(); for (const [k, d, s] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['color', col, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(d, s)); g.setIndex(idx); return g;
}
export const SWAY = `{float ph=position.x*1.3+position.y*.8;
      #ifdef USE_INSTANCING
      ph+=instanceMatrix[3].x;
      #endif
      transformed+=vec3(sin(uTime*1.3+ph),sin(uTime*1.7+ph*1.3)*.5,cos(uTime*1.1+ph))*.05*smoothstep(1.,4.,position.y);}`;
export const leafMat = kind => {
  const m = new THREE.MeshLambertMaterial({ map: leafTex(kind), alphaTest: .42, side: THREE.DoubleSide, vertexColors: true });
  return patch(m, { noFlip: true, uniforms: { sunV: sunView }, fPars: 'uniform vec3 sunV;',
    vBegin: SWAY,
    fOut: `outgoingLight+=diffuseColor.rgb*vec3(1.2,.85,.55)*(.12+.9*pow(clamp(dot(normalize(-vViewPosition),sunV),0.,1.),3.));` });
};

export function roof(W, D, ridge, H, up, rd = 0) { // 처마가 들린 기와지붕 (rd>0 이면 위가 뚫린 아랫지붕)
  const pos = [], uv = [], idx = [], nu = 12, nv = 8; let b = 0;
  for (let s = 0; s < 4; s++) { const lx = s % 2 === 0; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const u = i / nu * 2 - 1, v = j / nv, hx = lerp(W / 2, ridge / 2, v), hz = lerp(D / 2, rd / 2, v), y = pow(v, 1.55) * H + up * pow(abs(u), 3) * pow(1 - v, 2.2), o = 1 + .06 * pow(abs(u), 4) * (1 - v);
    const sg = s < 2 ? 1 : -1; const x = (lx ? u * sg * hx : sg * hx) * o, z = (lx ? sg * hz : -u * sg * hz) * o; pos.push(x, y, z); uv.push(u * (lx ? W : D) / 2 * 1.6, v * 4);
    if (i < nu && j < nv) { const k = b + j * (nu + 1) + i; idx.push(k, k + 1, k + nu + 1, k + 1, k + nu + 2, k + nu + 1); } } b += (nu + 1) * (nv + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
export const box = (w, h, d, x, y, z, c, ry = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (ry) g.rotateY(ry); g.translate(x, y, z); return { g, c }; };
export const cyl = (r, h, x, y, z, c, r2 = r, n = 14) => { const g = new THREE.CylinderGeometry(r2, r, h, n); g.translate(x, y + h / 2, z); return { g, c }; };

/* 나무 형상: [줄기, 잎] */
const bark = 0x4a3530;
export const mapleGeo = (seed, tone = bark) => {
  const r = rng(seed), tr = [], bl = [], c = [], H = 3.4 + r() * .8, lean = (r() - .5) * .8;
  tr.push({ g: sweepGeo([[0, -.3, 0], [lean * .3, H * .4, r() * .3], [lean, H * .8, 0], [lean * 1.3, H * 1.35, 0]], .24, .24, V(0, 0, 1), 9, 8, u => 1.25 - u * 1.0), c: tone });
  for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2 + r(), l = 1.2 + r() * .9, y = H * (.55 + r() * .45), ty = y + .7 + r() * 1.1; tr.push({ g: sweepGeo([[lean * .8, y, 0], [lean * .8 + cos(a) * l * .5, y + .35, sin(a) * l * .5], [lean + cos(a) * l, ty, sin(a) * l]], .09, .09, V(.1, 1, .2), 6, 5, u => 1 - u * .8), c: tone }); bl.push([V(lean + cos(a) * l, ty + .3, sin(a) * l), .95 + r() * .45]); }
  bl.push([V(lean * 1.3, H * 1.5, 0), 1.35], [V(lean, H * 1.22, .2), 1.3]); const ctr = V(lean, H * 1.05, 0);
  for (const [p, s] of bl) for (let i = 0; i < 24; i++) { const d = V(r() - .5, (r() - .42) * .85, r() - .5).normalize(), q = p.clone().addScaledVector(d.clone().multiply(V(1, .72, 1)), s * (.55 + r() * .5)); const n = d.clone().multiplyScalar(.6).add(q.clone().sub(ctr).normalize()).normalize(); const f = V(r() - .5, r() - .5, r() - .5).add(d).normalize(), rt = V().crossVectors(f, V(0, 1, .01)).normalize(), up = V().crossVectors(rt, f).normalize(); const w = .95 + r() * .6; c.push({ p: q, right: rt, up, n, w, h: w, mid: 1, c: .52 + .6 * smooth(H * .8, H * 1.7, q.y) + r() * .14 }); }
  return [merge(tr), cards(c)];
};
export const pineGeo = seed => {
  const r = rng(seed), H = 8.5, tr = [{ g: sweepGeo([[0, -.3, 0], [.08, H * .4, 0], [0, H, 0]], .24, .24, V(0, 0, 1), 7, 8, u => 1.2 - u * 1.12), c: 0x3c2c2a }], c = [];
  for (let l = 0; l < 15; l++) { const f = l / 14, y = lerp(1.7, H + .1, f), len = lerp(2.5, .5, pow(f, .85)) * (.85 + r() * .3), n = Math.floor(lerp(10, 5, f)); for (let i = 0; i < n; i++) { const a = i / n * PI * 2 + l * 1.7 + r() * .4, dr = .42 + r() * .3 - f * .9, up = V(cos(a), -dr, sin(a)).normalize(), rt = V(-sin(a), (r() - .5) * .5, cos(a)).normalize(); c.push({ p: V(0, y, 0), right: rt, up, n: V(cos(a) * .75, .8, sin(a) * .75).normalize(), w: len * .95, h: len * (.85 + r() * .3), c: .5 + f * .4 + r() * .25 }); } }
  return [merge(tr), cards(c)];
};
export const bambooGeo = seed => { const r = rng(seed), tr = [], c = [], H = 8 + r() * 2; for (let s = 0; s < 8; s++) { const g = new THREE.CylinderGeometry(.052, .058, H / 8 - .03, 7); const bend = k => pow(k, 2) * .9; g.translate(bend((s + .5) / 8), (s + .5) * H / 8, 0); tr.push({ g, c: 0x7d8f45 }); const j = new THREE.CylinderGeometry(.066, .066, .03, 7); j.translate(bend(s / 8), s * H / 8, 0); tr.push({ g: j, c: 0xb9b985 }); } for (let i = 0; i < 26; i++) { const y = H * (.42 + r() * .6), a = r() * 7, n = V(cos(a), .4, sin(a)).normalize(); c.push({ p: V(pow(y / H, 2) * .9 + cos(a) * .1, y, sin(a) * .1), right: V(-sin(a), .1, cos(a)), up: V(cos(a), -.25 - r() * .5, sin(a)).normalize(), n, w: 1.15, h: 1.3 + r() * .5, c: .65 + r() * .5 }); } return [merge(tr), cards(c)]; };
export const ROCKCUT = (() => { const r = rng(77); return Array.from({ length: 13 }, () => V(r() - .5, (r() - .3) * .8, r() - .5).normalize()); })();

// 짓는 동안 만든 것을 전부 치운다 (기하·재질·텍스처·조명 그림자)
export function wipe(root) {
  const seen = new Set(), kill = o => { if (o && !seen.has(o)) { seen.add(o); o.dispose?.(); } };
  const mat = m => { if (!m || seen.has(m)) return; for (const k in m) if (m[k]?.isTexture) kill(m[k]); for (const u of Object.values(m.userData?.tex || {})) kill(u); if (m.uniforms) for (const u of Object.values(m.uniforms)) if (u?.value?.isTexture) kill(u.value); kill(m); };
  root.traverse(o => { if (o.isInstancedMesh) o.dispose(); if (o.geometry) kill(o.geometry); if (o.material) [].concat(o.material).forEach(mat); if (o.customDepthMaterial) mat(o.customDepthMaterial); if (o.isLight) { o.shadow?.map?.dispose?.(); o.dispose?.(); } });
  root.removeFromParent(); root.clear();
}
