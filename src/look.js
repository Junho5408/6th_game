// 캐릭터 외형 재료: 얼굴 표정·자수 텍스처, 머리, 손, 장신구 형상
import * as THREE from 'three';
import { V, sin, cos, PI, max, min, abs, pow, sqrt, clamp, lerp, smooth, rng, lathe, sweepGeo, merge } from './util.js';

const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const tex = (c, srgb) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

/* ---------- 얼굴 ---------- */
// open: 눈 뜬 정도, brow: 눈썹 화난 정도, mouth: smile | firm | shout
function faceTex({ open = 1, brow = 0, mouth = 'smile' }) {
  const [c, g] = canvas(1024, 1024); g.lineCap = g.lineJoin = 'round'; g.fillStyle = '#ffe4d3'; g.fillRect(0, 0, 1024, 1024);
  let q = g.createLinearGradient(0, 250, 0, 455); q.addColorStop(0, 'rgba(214,128,118,.75)'); q.addColorStop(.55, 'rgba(226,146,132,.34)'); q.addColorStop(1, 'rgba(226,146,132,0)'); g.fillStyle = q; g.fillRect(0, 0, 1024, 460); // 앞머리 그늘
  for (const s of [-1, 1]) {
    g.save(); g.translate(512 + s * 168, 545); g.scale(s * 1.06, 1.06);
    q = g.createRadialGradient(34, 128, 6, 34, 128, 104); q.addColorStop(0, 'rgba(255,122,112,.34)'); q.addColorStop(1, 'rgba(255,122,112,0)'); g.fillStyle = q; g.fillRect(-100, 10, 280, 240);
    q = g.createRadialGradient(0, -10, 30, 0, -10, 130); q.addColorStop(0, 'rgba(206,110,104,.3)'); q.addColorStop(1, 'rgba(206,110,104,0)'); g.fillStyle = q; g.fillRect(-140, -140, 280, 180); // 눈두덩
    const o = open, up = -58 * o + 14 * (1 - o), lo = 52 * (.35 + .65 * o) - 6 * (1 - o);
    const eye = () => { g.beginPath(); g.moveTo(-82, 20); g.bezierCurveTo(-52, lerp(24, -40, o), -8, up - 6, 34, up + 2); g.bezierCurveTo(72, up + 8, 92, lerp(22, -26, o), 100, -14 + 26 * (1 - o)); g.bezierCurveTo(88, lerp(34, 26, o), 56, lo, 8, lo); g.bezierCurveTo(-34, lo, -66, 40, -82, 20); };
    if (o > .1) {
      eye(); g.fillStyle = '#f7f6fb'; g.fill(); g.save(); g.clip();
      q = g.createLinearGradient(0, -62, 0, 60); q.addColorStop(0, '#0d1638'); q.addColorStop(.38, '#1d4699'); q.addColorStop(.72, '#3fa2ea'); q.addColorStop(1, '#b6f4ff'); g.fillStyle = q; g.beginPath(); g.ellipse(10, 0, 47, 62, 0, 0, 7); g.fill();
      g.strokeStyle = '#0b1230'; g.lineWidth = 7; g.stroke(); g.strokeStyle = 'rgba(190,240,255,.5)'; g.lineWidth = 2.5; for (let i = 0; i < 15; i++) { const a = .35 + i / 14 * 2.45; g.beginPath(); g.moveTo(10 + cos(a) * 23, 2 + sin(a) * 31); g.lineTo(10 + cos(a) * 39, 2 + sin(a) * 52); g.stroke(); }
      g.fillStyle = '#070b1e'; g.beginPath(); g.ellipse(10, -2, 17, 27, 0, 0, 7); g.fill();
      g.fillStyle = 'rgba(16,14,50,.42)'; g.beginPath(); g.moveTo(-90, -90); g.lineTo(110, -90); g.lineTo(110, up + 32); g.quadraticCurveTo(10, up + 22, -90, 30); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.ellipse(10 - s * 17, -24, 13, 17, .3, 0, 7); g.fill(); g.beginPath(); g.ellipse(10 + s * 16, 28, 7, 8, 0, 0, 7); g.fill(); g.restore();
      g.strokeStyle = 'rgba(120,52,58,.75)'; g.lineWidth = 5; g.beginPath(); g.moveTo(-30, lo - 3); g.quadraticCurveTo(28, lo + 8, 78, 27); g.stroke();
    }
    // 윗속눈썹: 바깥으로 갈수록 두꺼운 붓 모양
    g.fillStyle = '#15101c'; g.beginPath(); g.moveTo(-88, 25); g.bezierCurveTo(-52, lerp(24, -44, o), -8, up - 12, 34, up - 8); g.bezierCurveTo(78, up - 6, 100, lerp(12, -34, o), 128, lerp(6, -40, o)); g.bezierCurveTo(118, lerp(20, -18, o), 108, lerp(28, -6, o), 100, lerp(32, 2, o)); g.bezierCurveTo(94, lerp(28, -18, o), 74, up + 22, 32, up + 12); g.bezierCurveTo(-8, up + 8, -50, lerp(33, -26, o), -88, 25); g.fill();
    if (o > .1) { g.strokeStyle = 'rgba(150,72,74,.7)'; g.lineWidth = 4.5; g.beginPath(); g.moveTo(-46, up + 6); g.quadraticCurveTo(24, up - 32, 92, up + 6); g.stroke(); }
    const b = brow; g.fillStyle = '#1b1a33'; g.beginPath(); g.moveTo(-92, -86 + b * 32); g.quadraticCurveTo(0, -132 - b * 4, 124, -108 - b * 22); g.quadraticCurveTo(10, -110 + b * 2, -84, -66 + b * 34); g.closePath(); g.fill(); g.restore();
  }
  g.strokeStyle = 'rgba(178,96,84,.85)'; g.lineWidth = 6; g.beginPath(); g.moveTo(503, 668); g.quadraticCurveTo(512, 678, 526, 672); g.stroke(); g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.ellipse(510, 640, 5, 12, 0, 0, 7); g.fill();
  g.strokeStyle = '#97413f'; g.lineWidth = 8;
  if (mouth === 'shout') { g.fillStyle = '#7a2530'; g.beginPath(); g.moveTo(470, 748); g.quadraticCurveTo(512, 736, 556, 748); g.quadraticCurveTo(540, 796, 512, 797); g.quadraticCurveTo(482, 795, 470, 748); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.fillRect(488, 746, 50, 9); }
  else { const k = mouth === 'smile' ? 1 : -.45; g.beginPath(); g.moveTo(466, 756 - 5 * k); g.quadraticCurveTo(490, 763 + 5 * k, 512, 760 + 3 * k); g.quadraticCurveTo(536, 763 + 5 * k, 560, 755 - 6 * k); g.stroke(); q = g.createRadialGradient(512, 784, 2, 512, 784, 34); q.addColorStop(0, 'rgba(220,120,110,.45)'); q.addColorStop(1, 'rgba(220,120,110,0)'); g.fillStyle = q; g.fillRect(460, 764, 110, 50); }
  return tex(c, true);
}
export const faceSet = () => ({ calm: faceTex({}), half: faceTex({ open: .45 }), shut: faceTex({ open: 0 }), fierce: faceTex({ open: .84, brow: 1, mouth: 'firm' }), shout: faceTex({ open: .95, brow: 1.1, mouth: 'shout' }), hurt: faceTex({ open: .3, brow: .8, mouth: 'shout' }) });
export function headGeo() { // [보이는 얼굴, 외곽선용]
  const g = new THREE.SphereGeometry(.112, 64, 56), p = g.attributes.position, uv = g.attributes.uv, G = (x, y, cx, cy, sx, sy) => Math.exp(-(((x - cx) / sx) ** 2) - ((y - cy) / sy) ** 2);
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const f = smooth(0, .07, z), d = clamp(-y / .112);
    x *= .93 * (1 - .5 * pow(d, 2.1) - .05 * d); y *= y < 0 ? 1.17 : 1.06; z = z * (z > 0 ? .93 : 1.04) * (1 - .24 * pow(d, 2.4)) + d * d * .022; const ax = abs(x);
    z += f * (.0125 * G(x, y, 0, -.036, .0085, .013) + .006 * G(x, y, 0, -.012, .007, .03) - .0065 * G(ax, y, .037, -.004, .022, .017) + .003 * G(x, y, 0, -.066, .02, .008) - .0025 * G(x, y, 0, -.079, .02, .005) + .005 * G(x, y, 0, -.108, .02, .014) + .0025 * G(ax, y, .05, -.04, .02, .02));
    p.setXYZ(i, x, y, z); uv.setXY(i, z > -.005 ? .5 + x / .23 : x < 0 ? .01 : .99, .5 + y / .27);
  }
  g.computeVertexNormals(); const line = g.clone(), n = g.attributes.normal, v = V(); // 얼굴 음영은 매끈한 타원 법선으로 (코 그림자 얼룩 방지)
  for (let i = 0; i < p.count; i++) { v.set(p.getX(i) * 1.15, p.getY(i) * .45, p.getZ(i)).normalize(); v.lerp(V(n.getX(i), n.getY(i), n.getZ(i)), .12).normalize(); n.setXYZ(i, v.x, v.y, v.z); } return [g, line];
}

/* ---------- 머리카락 ---------- */
const on = ([az, el, l]) => { const side = 1 - .3 * abs(sin(az)), r = .113 + l * side, c = cos(el); return [sin(az) * c * r * .97, sin(el) * r * 1.07, cos(az) * c * r * 1.0]; };
const tip = u => (u < .22 ? .55 + u * 2.05 : 1 - pow((u - .22) / .78, 2.1)) + .004;
export function hairGeo() {
  const L = [], r = rng(21), lock = (k, w, t = .013, n = 18) => { const pts = k.map(on), m = k[k.length >> 1]; L.push(sweepGeo(pts, w, t, V(sin(m[0]), sin(m[1]) * .5 + .1, cos(m[0])), n, 8, tip)); };
  const part = .1;
  for (const s of [1, -1]) {
    const A = a => part + s * a;
    lock([[A(.03), 1.32, .014], [A(.2), .98, .034], [A(.42), .58, .041], [A(.58), .24, .036], [A(.6), -.04, .03]], .026);
    lock([[A(.06), 1.36, .016], [A(.42), 1.0, .038], [A(.7), .55, .044], [A(.86), .1, .038], [A(.86), -.32, .024]], .036);
    lock([[A(.1), 1.4, .016], [A(.72), 1.02, .04], [A(1.04), .52, .045], [A(1.16), 0, .036], [A(1.08), -.55, .02]], .04);
    lock([[A(.16), 1.42, .016], [A(1.05), 1.02, .038], [A(1.4), .5, .04], [A(1.5), .02, .032], [A(1.42), -.38, .02]], .042);
    lock([[A(.3), 1.45, .014], [A(1.35), 1.05, .034], [A(1.75), .55, .036], [A(1.9), .1, .028], [A(1.95), -.3, .014]], .044);
    lock([[A(.12), 1.3, .02], [A(.5), .92, .047], [A(.62), .6, .052], [A(.76), .34, .05], [A(.98), .16, .054]], .011, .006); // 삐친 가닥
    lock([[A(.9), 1.05, .036], [A(1.12), .6, .05], [A(1.27), .1, .046], [A(1.24), -.35, .04], [A(1.36), -.72, .044]], .012, .006);
    for (let i = 0; i < 6; i++) { const a = s * (1.72 + i * .27); lock([[a, -.62 - r() * .06, .003], [a, -.22, .02], [lerp(a, s * PI, .25), .3, .034], [lerp(a, s * PI, .7), .78, .04], [s * PI, 1.02, .046]], .031, .012); }
    for (let i = 0; i < 3; i++) { const a = s * (2.2 + i * .33); lock([[a, -.45, .008], [a + .05 * s, -.75, .018], [a - .04 * s, -1.0, .046 + r() * .02]], .014, .006, 10); }
  }
  lock([[part - .02, 1.25, .018], [part + .06, .92, .046], [part + .02, .55, .054], [part - .12, .22, .05], [part - .1, -.1, .046]], .0135, .007); // 이마를 가로지르는 한 가닥
  const cap = new THREE.SphereGeometry(.12, 32, 24), q = cap.attributes.position;
  for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i), k = z > 0 && y < .078 ? .8 : y < -.07 ? .76 : 1; q.setXYZ(i, x * k * .97, y * k * 1.07, z * k * (z < 0 ? 1.05 : 1)); } cap.computeVertexNormals(); { const u = cap.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, .5, .12); }
  return merge([cap, ...L]);
}

/* ---------- 손 ---------- */
// x: -1 오른손 / 1 왼손, kind: grip 검 쥠 | relax 힘 뺌 | point 검결지
export function handGeo(x, kind) {
  const L = [], m = p => p.map(([a, b, c]) => [a * -x, b, c]), f = (pts, r) => L.push(sweepGeo(m(pts), r, r, V(.2, .1, 1), 12, 8, u => (1 - .28 * u) * (u > .85 ? sqrt(max(0, 1 - ((u - .85) / .152) ** 2)) : 1)));
  // 좌표는 오른손 기준: 손바닥이 +x(몸 안쪽), 손가락 네 개가 z 방향으로 나란함
  const palm = new THREE.SphereGeometry(1, 16, 12); palm.scale(.0165, .036, .037); palm.translate(.013 * x, -.026, .001); L.push(palm); L.push(sweepGeo([[0, .035, 0], [0, .005, 0], [.005 * x, -.02, 0]], .025, .02, V(1, 0, 0), 8, 10, () => 1));
  for (let i = 0; i < 4; i++) {
    const z = .027 - i * .0178, r = [.0092, .0096, .0092, .0078][i], l = [.95, 1.05, 1, .82][i], y0 = -.048 + (i === 3 ? .006 : 0);
    const fold = [[-.017, y0 + .008, z], [-.02, y0 - .019, z], [-.004, y0 - .034, z], [.017, y0 - .025, z], [.021, y0 - .005, z], [.009, y0 + .009, z]];
    if (kind === 'grip' || kind === 'point' && i > 1) f(fold, r); else if (kind === 'point') f([[-.013, y0 + .01, z], [-.014, y0 - .025, z * .8 + .004], [-.013, y0 - .055, z * .7 + .006], [-.011, y0 - .083 * l, z * .62 + .007]], r);
    else { const c = .5 + i * .22; f([[-.013, y0 + .01, z], [-.013, y0 - .016 * l, z * 1.04], [-.006 + .004 * c, y0 - .04 * l, z * 1.05], [.004 + .012 * c, y0 - .058 * l, z], [.012 + .015 * c, y0 - .066 * l, z * .96]], r); }
  }
  f(kind === 'relax' ? [[-.004, -.012, .026], [.004, -.03, .041], [.01, -.05, .045], [.013, -.066, .041]] : [[-.006, -.01, .027], [.012, -.022, .041], [.027, -.042, .034], [.029, -.058, .018]], .0108);
  return merge(L);
}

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
export function damaskTex() { const [c, g] = canvas(256, 256); g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#fff'; g.lineCap = 'round'; cloud(g, 62, 68, .5); cloud(g, 190, 196, .5, -1); g.lineWidth = 2.5; for (const [x, y] of [[190, 64], [62, 192]]) { g.beginPath(); g.arc(x, y, 17, 0, 7); g.stroke(); for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(x + cos(i * PI / 2) * 11, y + sin(i * PI / 2) * 11, 9, 0, 7); g.stroke(); } } const t = tex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }

/* ---------- 몸통 단면표: [관절, y, 폭, 두께] ---------- */
export const TORSO = [['hips', -.1, .112, .098], ['hips', -.04, .126, .104], ['hips', .03, .116, .094], ['spine', .02, .105, .083], ['spine', .08, .109, .085], ['chest', 0, .124, .092], ['chest', .06, .139, .1], ['chest', .12, .146, .1], ['chest', .17, .138, .09], ['chest', .21, .108, .074], ['chest', .243, .066, .058], ['chest', .275, .049, .05]];
const CH = TORSO.slice(3).map(([j, y, w, d]) => [y - (j === 'spine' ? .16 : 0), w, d]);
export function surf(y, a, o = 0) { let i = 0; while (i < CH.length - 2 && y > CH[i + 1][0]) i++; const A = CH[i], B = CH[i + 1], k = clamp((y - A[0]) / (B[0] - A[0]), 0, 1.4), w = lerp(A[1], B[1], k) + o, d = lerp(A[2], B[2], k) + o; return V(sin(a) * w, y, cos(a) * d); }
export function band(path, w, t, off) { // 몸통 표면을 따라가는 띠 (옷깃)
  const cy = new THREE.CatmullRomCurve3(path.map(([y, a]) => V(y, a, 0))), n = 34, pts = [], ref = []; for (let i = 0; i < n; i++) { const q = cy.getPoint(i / (n - 1)); pts.push(surf(q.x, q.y, off)); ref.push(V(sin(q.y), q.x > .2 ? .5 : .05, cos(q.y)).normalize()); } return [pts, ref, u => w * (u < .04 || u > .97 ? .7 : 1), () => t, n];
}
export function mantle(col = 72, row = 9) { // 운견(雲肩): 어깨를 덮는 구름 모양 덧옷
  const pos = [], uv = [], idx = [], edge = []; const at = (a, v) => { const s = abs(sin(a)), lobe = .8 + .2 * pow(abs(cos((a - PI) * 2.5)), .6), q = v * lobe, x = sin(a) * lerp(.055, .262, q), z = cos(a) * lerp(.056, .142, q); return V(x, .279 - lerp(.02 * q + .125 * pow(q, 1.35), .008 * q + .092 * pow(q, 5), pow(s, 1.5)), z - .004); };
  for (let j = 0; j <= row; j++) for (let i = 0; i <= col; i++) { const a = lerp(.5, PI * 2 - .5, i / col), p = at(a, j / row); pos.push(p.x, p.y, p.z); uv.push(i / col, j / row); if (j === row) edge.push(p.clone()); if (j < row && i < col) { const k = j * (col + 1) + i, n = k + col + 1; idx.push(k, n, k + 1, k + 1, n, n + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const side = a => Array.from({ length: 6 }, (_, i) => at(a, i / 5)); const line = [...side(.5), ...edge.slice(1, -1), ...side(PI * 2 - .5).reverse()]; return [g, line];
}
export function crownGeo() { // 은은한 연꽃잎 관
  const L = [lathe([[.026, 0], [.033, .004], [.033, .012], [.027, .016], [.027, .03]], 1, 20)]; for (let i = 0; i < 7; i++) { const a = i / 7 * PI * 2, h = i === 0 ? .066 : .044, d = V(sin(a), .1, cos(a)); L.push(sweepGeo([[sin(a) * .028, .01, cos(a) * .028], [sin(a) * .038, .028, cos(a) * .038], [sin(a) * .036, h * .8, cos(a) * .036], [sin(a) * .029, h, cos(a) * .029]], .0165, .0035, d, 10, 6, u => sin(PI * min(1, u * .86 + .14)) + .02)); } return merge(L);
}
