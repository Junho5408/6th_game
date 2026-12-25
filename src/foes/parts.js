// 적의 무기와 자세 조각
import * as THREE from 'three';
import { V, sin, cos, PI, max, min, pow, lerp, sweepGeo, lathe } from '../util.js';
import { CLIPS } from '../hero.js';
import { blade, rope, tube, ball, flat } from './rig.js';
export const once = f => { let k; return () => k ||= f(); };
// 주인공의 검식에서 윗몸만 빌려 온다
export const up = (c, i, o = {}) => { const { hpR, hpL, knR, knL, anR, anL, ...u } = CLIPS[c].keys[i][1]; return { ...u, ...o }; };
export const BACK = { fR: [-.17, 0, -.34, .2], fL: [.13, 0, .2] }, STEP = { fR: [-.1, 0, .42], fL: [.17, 0, -.4, .6] }, WIDE = { fR: [-.27, 0, -.08], fL: [.27, 0, .1] }, LUNGE = { fR: [-.08, 0, .6], fL: [.17, 0, -.55, .8] }, TUCK = { fR: [-.12, .34, .1, .5], fL: [.12, .22, -.2, .8] };
const Hy = -.05; // 손 안쪽
export function sword(kit, bone, o = {}) { // 날이 +Z
  const { len = 1, w = .023, c = 0x9aa0b4, grip = 0x302a3c, gold = 0xaeb4c4, curve = 0, wide = 0, rev = 1, x = 0 } = o, pts = Array.from({ length: 7 }, (_, i) => { const u = i / 6; return [curve * u * u, 0, (.06 + u * len) * rev]; });
  kit.add(blade(pts, w, .0065, V(0, 1, 0), u => (u > .82 ? pow(max((1 - u) / .18, 0), .75) : 1) * (1 + wide * sin(min(u * 1.25, 1) * PI * .8)), 18), bone, { c, k: 3, m: .55, at: [x, Hy, 0] });
  kit.add(tube([[.001, -.16], [.02, -.155], [.021, -.135], [.013, -.12], [.0145, -.03], [.0135, .04]], 1, 8).rotateX(PI / 2 * rev), bone, { c: grip, at: [x, Hy, 0] }); kit.add(sweepGeo([[-.075, 0, .072 * rev], [-.035, 0, .05 * rev], [0, 0, .052 * rev], [.035, 0, .05 * rev], [.075, 0, .072 * rev]], .017, .014, V(0, 0, 1), 9, 6, u => .5 + sin(u * PI) * .6), bone, { c: gold, m: .7, at: [x, Hy, 0] });
}
export function shaft(kit, bone, a, b, r, c, o = {}) { kit.add(new THREE.CylinderGeometry(r * (o.t || 1), r, b - a, 9, 10).rotateX(PI / 2), bone, { c, k: o.k, at: [0, Hy, (a + b) / 2] }); if (o.rings) for (const z of o.rings) kit.add(new THREE.TorusGeometry(r * 1.12, r * .3, 6, 12), bone, { c: o.rc ?? c, m: o.rm || 0, at: [0, Hy, z] }); }
export { Hy, blade, rope, ball, flat, lathe, lerp };
