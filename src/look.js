// 의상 재료: 자수 텍스처, 옷깃, 운견, 관
import * as THREE from 'three';
import { V, sin, cos, PI, max, min, abs, pow, lerp, smooth, rng, lathe, sweepGeo, merge, Sweep } from './util.js';

const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const tex = (c, srgb) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

/* ---------- 자수 ---------- */
function spiral(g, x, y, r, dir, turns = 1.6, a0 = PI) { g.beginPath(); for (let i = 0; i <= 40; i++) { const k = i / 40, a = a0 + dir * k * turns * PI * 2, q = r * (1 - k * .86); g.lineTo(x + cos(a) * q, y + sin(a) * q); } g.stroke(); }
function cloud(g, x, y, s, f = 1) { g.save(); g.translate(x, y); g.scale(s * f, s); g.lineWidth = 5; spiral(g, 0, -14, 30, 1); spiral(g, -44, 8, 20, -1, 1.4, 0); spiral(g, 42, 6, 22, 1, 1.4, PI); for (const [a, l] of [[24, 120], [36, 86], [14, 150]]) { g.beginPath(); g.moveTo(-60, a); g.bezierCurveTo(-10, a + 14, 40, a - 6, l, a + 6); g.stroke(); } g.restore(); }
function crane(g, x, y, s, f) {
  g.save(); g.translate(x, y); g.scale(s * f, s); g.lineWidth = 4; g.beginPath(); g.ellipse(0, 0, 34, 13, -.25, 0, 7); g.fill(); g.lineWidth = 7; g.beginPath(); g.moveTo(26, -8); g.bezierCurveTo(56, -22, 52, -44, 82, -52); g.stroke(); g.beginPath(); g.moveTo(80, -58); g.lineTo(108, -54); g.lineTo(80, -47); g.fill();
  g.lineWidth = 5; for (let i = 0; i < 9; i++) { const k = i / 8; g.beginPath(); g.moveTo(8 - k * 22, -6); g.quadraticCurveTo(10 - k * 50, -60 - 34 * (1 - k), -6 - k * 104, -122 + k * 62); g.stroke(); g.beginPath(); g.moveTo(4 - k * 16, 6); g.quadraticCurveTo(18 - k * 30, 44, 34 - k * 78, 82 - k * 30); g.stroke(); } g.lineWidth = 3; for (const d of [0, 7]) { g.beginPath(); g.moveTo(-30, 6 + d); g.lineTo(-98, 26 + d); g.stroke(); } g.restore();
}
export function embTex() { // 도포 자락 전체에 한 번 펼쳐지는 자수 마스크
  const [c, g] = canvas(2048, 720), r = rng(8); g.fillStyle = '#000'; g.fillRect(0, 0, 2048, 720); g.strokeStyle = g.fillStyle = '#fff'; g.lineCap = 'round';
  g.lineWidth = 3; for (let j = 0; j < 4; j++) for (let i = -1; i < 34; i++) { const x = i * 64 + (j % 2) * 32, y = 690 - j * 20; g.globalAlpha = .95 - j * .16; for (const q of [30, 21, 12]) { g.beginPath(); g.arc(x, y, q, PI, 0); g.stroke(); } } g.globalAlpha = 1;
  for (let i = 0; i < 9; i++) cloud(g, 120 + i * 226 + r() * 50, 560 - (i % 2) * 92 - r() * 20, .78 + r() * .25, i % 2 ? -1 : 1); crane(g, 700, 330, 1.25, 1); crane(g, 1350, 270, 1.4, -1); crane(g, 260, 400, .8, 1); crane(g, 1800, 380, .85, -1); for (const [x, y] of [[960, 380], [1090, 180], [500, 200], [1560, 170]]) cloud(g, x, y, .55, r() < .5 ? -1 : 1);
  return tex(c);
}
export function cloudTex() { // 홍길동: 빨강 채널 = 자락 끝 구름, 초록 채널 = 등의 근두운 문장
  const [c, g] = canvas(512, 512); g.fillStyle = '#000'; g.fillRect(0, 0, 512, 512); g.lineCap = 'round'; g.globalCompositeOperation = 'lighter';
  g.strokeStyle = '#f00'; cloud(g, 170, 400, 1.05, 1); cloud(g, 390, 300, .7, -1); g.strokeStyle = '#0f0'; g.lineWidth = 13; g.beginPath(); g.arc(256, 256, 226, .5, PI * 2 - .1); g.stroke(); g.lineWidth = 5; g.beginPath(); g.arc(256, 256, 204, .7, PI * 2 - .3); g.stroke(); g.save(); g.translate(236, 236); g.scale(2.1, 2.1); cloud(g, 0, 0, 1); g.restore(); return tex(c);
}
export function damaskTex() { const [c, g] = canvas(256, 256); g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#fff'; g.lineCap = 'round'; cloud(g, 62, 68, .5); cloud(g, 190, 196, .5, -1); g.lineWidth = 2.5; for (const [x, y] of [[190, 64], [62, 192]]) { g.beginPath(); g.arc(x, y, 17, 0, 7); g.stroke(); for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(x + cos(i * PI / 2) * 11, y + sin(i * PI / 2) * 11, 9, 0, 7); g.stroke(); } } const t = tex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }

/* ---------- 옷깃·장신구 ---------- */
// 몸판 표면을 따라가는 띠. path = [[높이, 각도], ...], surf = body.js의 surfaceOf
export function band(surf, path, w, t, off, n = 40, tail = 0) {
  const cy = new THREE.CatmullRomCurve3(path.map(([y, a]) => V(y, a, 0))), pts = [], ref = []; for (let i = 0; i < n; i++) { const q = cy.getPoint(i / (n - 1)); pts.push(surf(q.x, q.y, off)); ref.push(V(sin(q.y), .12, cos(q.y)).normalize()); }
  for (let k = 0; k < 3; k++) for (let i = 1; i < n - 1; i++) pts[i].lerp(pts[i - 1].clone().add(pts[i + 1]).multiplyScalar(.5), .5); // 천은 굴곡 사이를 팽팽하게 건너간다
  return new Sweep(n, 6).fill(pts, u => w * (tail >= 0 && (u < .03 || u > .98) ? .7 : 1) * (1 - max(tail, 0) * pow(max(0, (u - .72) / .28), 1.4)), () => t, i => ref[i]).geo;
}
export function mantle(size = 1, lift = 0, col = 72, row = 9) { // 운견(雲肩): 어깨를 덮는 구름 모양 덧옷
  const pos = [], uv = [], idx = [], edge = []; const at = (a, v) => { const s = abs(sin(a)), lobe = .8 + .2 * pow(abs(cos((a - PI) * (size < 1 ? 3.5 : 2.5))), .6), q = v * lobe * size, x = sin(a) * lerp(.055, .262, q), z = cos(a) * lerp(.056, .142, q); return V(x, .279 + lift * smooth(0, .25, v) - lerp(.02 * q + .125 * pow(q, 1.35), .008 * q + .092 * pow(q, 5), pow(s, 1.5)), z - .004); };
  for (let j = 0; j <= row; j++) for (let i = 0; i <= col; i++) { const a = lerp(.5, PI * 2 - .5, i / col), p = at(a, j / row); pos.push(p.x, p.y, p.z); uv.push(i / col, j / row); if (j === row) edge.push(p.clone()); if (j < row && i < col) { const k = j * (col + 1) + i, n = k + col + 1; idx.push(k, n, k + 1, k + 1, n, n + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const side = a => Array.from({ length: 6 }, (_, i) => at(a, i / 5)); const line = [...side(.5), ...edge.slice(1, -1), ...side(PI * 2 - .5).reverse()]; return [g, line];
}
export function crownGeo() { // 불꽃처럼 솟은 연꽃잎 은관
  const L = [lathe([[.026, 0], [.034, .003], [.031, .008], [.034, .013], [.027, .017], [.024, .03]], 1, 28)];
  for (const [n, r, h0, w, off] of [[7, .028, .05, .0135, 0], [6, .02, .066, .011, .5]]) for (let i = 0; i < n; i++) {
    const a = (i + off) / n * PI * 2, f = .5 + .5 * cos(a), h = h0 * (.72 + .42 * f), q = (k, y) => [sin(a) * k, y, cos(a) * k];
    L.push(sweepGeo([q(r, .008), q(r + .009, h * .35), q(r + .007, h * .7), q(r - .002, h)], w, .0022, V(sin(a), .1, cos(a)), 14, 6, u => pow(sin(PI * min(1, u * .8 + .2)), .8) * (1 - u * .35) + .01));
  }
  return merge(L);
}
