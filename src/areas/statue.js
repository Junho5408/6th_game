// 무너진 석상: 얼굴, 손, 앉은 장수
import * as THREE from 'three';
import { max, V, sin, cos, PI, min, abs, smooth, noise, fbm } from '../util.js';
import { C } from './common.js';
import { B, Y, S, L, move } from './kit.js';

const G = (a, b, s, t) => Math.exp(-((a / s) ** 2) - ((b / t) ** 2));
// 눈을 감은 얼굴 (앞이 +z, 반지름 1 남짓). crack: 떨어져 나간 자리
export function face(c, crack = 0) {
  const g = new THREE.SphereGeometry(1, 72, 60), p = g.attributes.position, col = new Float32Array(p.count * 3), cc = C(c), t = C(0);
  for (let i = 0; i < p.count; i++) {
    const v = V().fromBufferAttribute(p, i), a = v.x, b = v.y, f = smooth(-.05, .35, v.z), e = abs(a); let d = 1;
    d += f * (.2 * Math.exp(-((a / (.075 + .05 * smooth(.2, -.14, b))) ** 2)) * smooth(.3, -.1, b) * smooth(-.25, -.15, b) + .045 * Math.exp(-(((b - .27 + e * e * .35) / .055) ** 2)) * smooth(.62, .45, e) * smooth(.02, .1, e)
      - .085 * G(e - .27, b - .13, .17, .085) + .065 * G(e - .27, b - .08, .14, .06) - .03 * Math.exp(-(((b - .035 + (e - .27) ** 2 * .6) / .013) ** 2)) * smooth(.44, .38, e)
      + .07 * G(a, b + .36, .2, .045) * (1 - .25 * G(a, 0, .04, 9)) + .06 * G(a, b + .46, .15, .045) - .045 * G(a, b + .41, .24, .016) + .075 * G(a, b + .68, .22, .13) + .035 * G(e - .44, b + .12, .2, .2) - .03 * G(e - .3, b + .42, .08, .2));
    const hair = min(1, smooth(.5, .54, b - v.z * .14 + e * .1) + (1 - smooth(-.18, -.1, v.z)) * smooth(-.6, -.5, b)); d += hair * (.06 + .018 * sin(Math.atan2(v.x, v.z) * 34));
    const ck = crack ? smooth(.54, .6, fbm(a * 1.7 + crack, b * 1.7 + 3, 3) + (a - .15) * .22) : 0; d -= ck * .13 * (1 + noise(a * 9, b * 9)); d += (fbm(a * 5 + 3, b * 5 + v.z * 4, 3) - .5) * .035;
    p.setXYZ(i, a * d * .84, b * d * 1.14, v.z * d * .95); t.copy(cc).multiplyScalar((1 - .35 * ck) * (1 - .3 * hair) * min(1.12, max(.42, 1 + f * (d - 1.015) * 5.5 * (1 - hair)))); col.set([t.r, t.g, t.b], i * 3); // 파인 자리는 짙게
  }
  g.computeVertexNormals(); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); const o = [{ g, k: 'stone' }];
  for (const s of [-1, 1]) o.push(L('stone', [[s * .82, .22, .02], [s * .96, .2, -.06], [s * .95, -.1, -.04], [s * .84, -.42, .06], [s * .8, -.6, .08]], .085, c, { n: 10, seg: 7, t: .13, wf: u => 1.1 - u * .35 })); return o;
}
export const crown = (c, g = 0xc9a050) => [Y('stone', .8, .34, 0, .82, -.05, c, .86, 24), Y('stone', .88, .1, 0, .84, -.05, g, .88, 24), ...[-2, -1, 0, 1, 2].map(i => { const a = i * .42, e = new THREE.ConeGeometry(.17, .62 - abs(i) * .1, 4); e.translate(sin(a) * .82, 1.42 - abs(i) * .05, cos(a) * .82 - .05); return { g: e, c, k: 'stone' }; }), S('stone', .13, 0, 1.12, .84, 0x3f9a92), Y('stone', .4, .5, 0, 1.0, -.2, c, .3, 12)];
// 모래에서 솟은 손: 손바닥이 +z
export function hand(c) {
  const o = [S('stone', 1, 0, 1.1, 0, c, 1.05, 1.25, .5, 16, 12), Y('stone', .72, 1.4, 0, -1.0, 0, c, .78, 14)], dk = C(c).multiplyScalar(.7);
  for (let i = 0; i < 4; i++) { const x = -.78 + i * .52, h = [1.5, 1.95, 1.85, 1.3][i], s = i === 3 ? .6 : 1; o.push(L('stone', [[x * .95, 1.9, 0], [x * 1.12, 2.1 + h * .4 * s, .08], [x * 1.2, 2.1 + h * .75 * s, .35], [x * 1.18, 2.1 + h * .92 * s, .75]], .27, c, { n: 10, seg: 9, wf: u => 1.05 - u * .3 })); for (const q of [.35, .68]) o.push(L('stone', [[x * 1.1 - .2, 2.1 + h * q * s, .36], [x * 1.13, 2.1 + h * q * s, .4], [x * 1.1 + .2, 2.1 + h * q * s, .36]], .035, dk, { n: 4, seg: 4 })); }
  o.push(L('stone', [[.75, .7, .1], [1.35, 1.2, .3], [1.6, 1.75, .55], [1.5, 2.25, .75]], .31, c, { n: 10, seg: 9, wf: u => 1.1 - u * .35 })); return o;
}
// 검을 짚고 선 장수 (높이 약 15, 앞이 +z). 왼팔은 팔꿈치에서 부러졌다
export function king(c) {
  const o = [], d = C(c).multiplyScalar(.8), l = C(c).multiplyScalar(1.08), F = V(0, 0, 1), sw = (p, w, e = {}) => o.push(L('stone', p, w, e.c || c, { n: 14, seg: 14, ...e }));
  o.push(B('block', 9, 1.5, 7, 0, .75, 0, c), B('stone', 9.6, .35, 7.6, 0, 1.55, 0, l), B('stone', 10.4, .4, 8.4, 0, .1, 0, d));
  // 주름진 옷자락: 허리에서 발치로 퍼진다
  const lay = (y0, y1, r0, r1, t, n, amp, q = 0, cc = c) => { const nu = 84, nv = 12, g = new THREE.CylinderGeometry(1, 1, 1, nu, nv, true), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = .5 - p.getY(i), a = Math.atan2(p.getX(i), p.getZ(i)), fo = abs(sin(a * n / 2 + sin(v * 3 + q) * .25)) * amp * (.25 + v), r = (r1 + (r0 - r1) * (1 - v) ** 1.5) * (1 + fo - amp * .4); p.setXYZ(i, sin(a) * r, y1 + (y0 - y1) * v + (v > .98 ? sin(a * n) * .06 : 0), cos(a) * r * t); } g.computeVertexNormals(); o.push({ g, c: cc, k: 'stone' }); };
  lay(1.7, 8.6, 1.55, 2.95, .86, 13, .2); lay(4.6, 8.7, 1.62, 2.5, .88, 9, .14, 1, l); lay(3.2, 8.75, 1.0, 1.25, 1.75, 4, .06, 2, d);
  for (let j = 0; j < 3; j++) { const g = new THREE.TorusGeometry(1.62, .17, 7, 40); g.rotateX(PI / 2); g.scale(1, 1.1, .9); g.translate(0, 8.5 + j * .27, 0); o.push({ g, c: j === 1 ? l : d, k: 'stone' }); } o.push(S('stone', .5, 0, 8.8, 1.45, 0x3f9a92, 1, 1, .45), S('stone', .66, 0, 8.8, 1.32, l, 1, 1, .4));
  // 갑옷 몸통: 가로로 엮은 미늘
  sw([[0, 8.8, 0], [0, 10, .05], [0, 11.4, .02], [0, 12.4, -.05], [0, 13, -.1]], 1.95, { t: 1.35, seg: 24, n: 18, ref: F, wf: u => .84 + .34 * sin(u * 2.5) - u * u * .72 }); for (let j = 0; j < 6; j++) { const y = 9.35 + j * .48, w = 1.72 + .3 * sin(j * .5), pts = []; for (let i = 0; i <= 10; i++) { const a = (i / 10 - .5) * 2.7; pts.push([sin(a) * w * 1.06, y - .1 * cos(a), cos(a) * w * .72 + .06]); } o.push(L('stone', pts, .1, j % 2 ? d : l, { t: .15, n: 18, seg: 5, ref: V(0, 1, .01) })); }
  for (const s of [-1, 1]) for (let j = 0; j < 4; j++) o.push(S('stone', 1.12 - j * .06, s * (1.95 + j * .2), 12.35 - j * .42, -.05, j % 2 ? d : l, 1, .5, 1.08, 18, 8));
  // 팔과 검
  sw([[2.3, 12.1, 0], [3.0, 10.4, .3], [2.5, 9.2, 1.5], [.5, 9.3, 2.75]], .6, { n: 18, wf: u => 1.12 - u * .35 }); o.push(Y('stone', .62, .9, 0, 0, 0, d, .56, 12)); { const e = o.pop(); e.g.rotateX(1.25); e.g.rotateY(-1.05); e.g.translate(1.9, 9.2, 1.75); o.push(e); } sw([[-2.3, 12.1, 0], [-3.0, 10.7, .2], [-3.15, 9.9, .55]], .62, { wf: u => 1.12 - u * .2 }); o.push(S('stone', .5, -3.17, 9.75, .6, d, 1.05, .7, 1, 7, 5));
  o.push(S('stone', .56, .1, 9.35, 2.95, c, 1.1, .85, .9, 12, 9)); for (let i = 0; i < 4; i++) sw([[.5, 9.62 - i * .2, 3.15], [.1, 9.64 - i * .2, 3.5], [-.35, 9.6 - i * .2, 3.2]], .14, { n: 6, seg: 6 });
  o.push(B('stone', .95, 7, .26, 0, 4.9, 3.05, l), B('stone', .2, 6.8, .34, 0, 5, 3.05, d), B('stone', 2.7, .4, .55, 0, 8.4, 3.05, c), Y('stone', .2, 1.9, 0, 8.4, 3.05, d), S('stone', .36, 0, 10.45, 3.05, l)); for (const s of [-1, 1]) o.push(S('stone', .32, s * 1.4, 8.4, 3.05, c, 1, 1, 1));
  // 망토, 머리, 투구
  for (const s of [-1, 0, 1]) sw([[s * 1.3, 12.5, -.8], [s * 2.0, 9.6, -1.5], [s * 2.6, 5.6, -2.1], [s * 3.0, 1.7, -2.3]], 1.5, { t: .32, wf: u => .75 + u * .4, ref: F, c: d }); sw([[0, 12.7, -.1], [0, 13.7, 0]], .62, { n: 5 });
  o.push(...move([...face(c), Y('stone', .93, .42, 0, .5, -.06, l, .95, 24), S('stone', .95, 0, .86, -.08, c, 1, .82, 1, 24, 12), L('stone', [[0, .95, .85], [0, 1.72, .5], [0, 1.95, -.25], [0, 1.5, -1.0]], .09, l, { t: .22, n: 12, seg: 6, ref: V(1, 0, 0) }), ...[-1, 1].flatMap(s => [L('stone', [[s * .55, .8, .7], [s * 1.0, 1.35, .7], [s * 1.12, 2.0, .55], [s * .92, 2.5, .4]], .15, l, { n: 10, seg: 7, wf: u => 1.15 - u }), L('stone', [[s * .92, .6, .1], [s * 1.12, .1, 0], [s * 1.2, -.5, -.05], [s * 1.35, -.85, -.1]], .1, d, { t: .42, n: 8, seg: 6, ref: V(1, 0, .01) })])], 0, 14.75, .05, 0, 1.32, .1)); return o;
}
