import * as THREE from 'three';
import { V, sin, cos, PI, max, min, abs, pow, clamp, lerp, smooth, damp, rng, toon, mesh, lathe, Sweep, sweepGeo } from './util.js';

const JOINTS = ['hips', 'spine', 'chest', 'neck', 'head', 'shR', 'elR', 'wrR', 'shL', 'elL', 'wrL', 'hpR', 'knR', 'anR', 'hpL', 'knL', 'anL', 'off'];
const Z = [0, 0, 0], tmp = V(), tmp2 = V(), tmp3 = V();

/* ---------- 자세 ----------
 * 정면 +Z, 오른손 -X. 팔/다리는 -Y로 늘어져 있어 x 음수 = 앞으로 들기.
 * 어깨는 YXZ 순서: [들기, 수평 방향(음수=오른쪽), 비틀기] */
const REST = { shR: [0, 0, -.16], shL: [0, 0, .16], elR: [-.2, 0, 0], elL: [-.2, 0, 0] };
export const CLIPS = {
  a1: { dur: .46, cancel: .27, keys: [
    [0, { spine: [.05, -.35, 0], chest: [0, -.45, 0], head: [0, .6, 0], shR: [-1.5, -1.7, 0], elR: [-.7, 0, 0], wrR: [.9, 0, 0], shL: [-.9, .5, 0], elL: [-1.1, 0, 0], hpR: [.45, 0, 0], knR: [.35, 0, 0], hpL: [-.55, 0, 0], knL: [.6, 0, 0], off: [0, -.09, 0] }],
    [.13, { spine: [.15, .35, 0], chest: [.05, .55, 0], head: [0, -.6, 0], shR: [-1.4, .75, 0], elR: [-.1, 0, 0], wrR: [1.4, 0, 0], shL: [.5, 0, .6], elL: [-.5, 0, 0], hpR: [.65, 0, 0], knR: [.3, 0, 0], hpL: [-.85, 0, 0], knL: [.85, 0, 0], off: [0, -.15, .06] }],
    [.46, { spine: [.12, .4, 0], chest: [.05, .5, 0], head: [0, -.55, 0], shR: [-1.1, .9, 0], elR: [-.4, 0, 0], wrR: [1.2, 0, 0], shL: [.5, 0, .5], elL: [-.6, 0, 0], hpR: [.6, 0, 0], knR: [.35, 0, 0], hpL: [-.75, 0, 0], knL: [.8, 0, 0], off: [0, -.13, .04] }]],
    move: [.0, .16, 6], hits: [{ t: .09, mult: .9, range: 3, arc: 2.6, fx: { roll: .18, arc: 3.0 } }] },
  a2: { dur: .46, cancel: .27, keys: [
    [0, { spine: [.12, .5, 0], chest: [.05, .5, 0], head: [0, -.6, 0], shR: [-.9, 1.1, 0], elR: [-.9, 0, 0], wrR: [1.2, 0, 0], shL: [.4, 0, .5], elL: [-.6, 0, 0], hpR: [-.4, 0, 0], knR: [.6, 0, 0], hpL: [.3, 0, 0], knL: [.4, 0, 0], off: [0, -.12, 0] }],
    [.14, { spine: [-.05, -.4, 0], chest: [-.05, -.5, 0], head: [0, .6, 0], shR: [-1.95, -1.35, 0], elR: [-.08, 0, 0], wrR: [1.4, 0, 0], shL: [-.5, .3, .5], elL: [-.8, 0, 0], hpR: [-.9, 0, 0], knR: [.85, 0, 0], hpL: [.65, 0, 0], knL: [.25, 0, 0], off: [0, -.12, .08] }],
    [.46, { spine: [0, -.35, 0], chest: [0, -.45, 0], head: [0, .5, 0], shR: [-1.7, -1.5, 0], elR: [-.3, 0, 0], wrR: [1.2, 0, 0], shL: [-.4, .3, .5], elL: [-.8, 0, 0], hpR: [-.8, 0, 0], knR: [.8, 0, 0], hpL: [.6, 0, 0], knL: [.3, 0, 0], off: [0, -.1, .05] }]],
    move: [0, .16, 6], hits: [{ t: .1, mult: 1.0, range: 3, arc: 2.6, fx: { roll: .5, arc: 3.0, flip: 1 } }] },
  a3: { dur: .6, cancel: .38, keys: [
    [0, { spine: [-.2, 0, 0], chest: [-.25, 0, 0], shR: [-2.9, -.2, 0], elR: [-1.1, 0, 0], wrR: [.6, 0, 0], shL: [-2.6, .3, 0], elL: [-1.1, 0, 0], hpR: [-.9, 0, 0], knR: [1.4, 0, 0], hpL: [.2, 0, 0], knL: [.9, 0, 0], off: [0, .28, 0] }],
    [.14, { spine: [-.2, 0, 0], chest: [-.3, 0, 0], shR: [-3.1, -.1, 0], elR: [-.6, 0, 0], wrR: [.8, 0, 0], shL: [-2.7, .2, 0], elL: [-.8, 0, 0], hpR: [-1.1, 0, 0], knR: [1.5, 0, 0], hpL: [.3, 0, 0], knL: [1.1, 0, 0], off: [0, .42, 0] }],
    [.24, { spine: [.45, 0, 0], chest: [.35, 0, 0], head: [-.5, 0, 0], shR: [-.75, .1, 0], elR: [-.05, 0, 0], wrR: [1.25, 0, 0], shL: [.7, 0, .7], elL: [-.4, 0, 0], hpR: [-1.25, 0, 0], knR: [1.45, 0, 0], hpL: [.7, 0, 0], knL: [.75, 0, 0], off: [0, -.3, .12] }],
    [.6, { spine: [.35, 0, 0], chest: [.25, 0, 0], head: [-.4, 0, 0], shR: [-.7, .1, 0], elR: [-.2, 0, 0], wrR: [1.2, 0, 0], shL: [.6, 0, .6], elL: [-.5, 0, 0], hpR: [-1.1, 0, 0], knR: [1.3, 0, 0], hpL: [.6, 0, 0], knL: [.7, 0, 0], off: [0, -.25, .1] }]],
    move: [.02, .26, 7], hits: [{ t: .2, mult: 1.5, range: 3.2, arc: 1.8, fx: { roll: PI / 2, arc: 3.3, slam: 1 } }] },
  a4: { dur: .66, cancel: .46, spin: [.05, .45, -PI * 4], keys: [
    [0, { spine: [.2, -.3, 0], chest: [.1, -.3, 0], shR: [-1.3, -1.2, 0], elR: [-.3, 0, 0], wrR: [1.4, 0, 0], shL: [-1.3, 1.2, 0], elL: [-.3, 0, 0], hpR: [-.5, 0, 0], knR: [.9, 0, 0], hpL: [.2, 0, 0], knL: [.6, 0, 0], off: [0, -.1, 0] }],
    [.12, { spine: [.1, 0, .12], chest: [0, 0, .1], shR: [-1.55, -1.5, 0], elR: [0, 0, 0], wrR: [1.5, 0, 0], shL: [-1.5, 1.4, 0], elL: [-.1, 0, 0], hpR: [-.7, 0, 0], knR: [1.3, 0, 0], hpL: [.1, 0, 0], knL: [.25, 0, 0], off: [0, .16, 0] }],
    [.45, { spine: [.2, -.2, 0], chest: [.1, -.3, 0], shR: [-1.45, -1.4, 0], elR: [0, 0, 0], wrR: [1.4, 0, 0], shL: [-1.2, 1.2, 0], elL: [-.3, 0, 0], hpR: [-.9, 0, 0], knR: [1.1, 0, 0], hpL: [.5, 0, 0], knL: [.5, 0, 0], off: [0, -.16, 0] }],
    [.66, { spine: [.15, -.2, 0], chest: [.1, -.2, 0], shR: [-1.0, -1.3, 0], elR: [-.2, 0, 0], wrR: [1.3, 0, 0], shL: [-.6, .8, 0], elL: [-.5, 0, 0], hpR: [-.7, 0, 0], knR: [.9, 0, 0], hpL: [.4, 0, 0], knL: [.5, 0, 0], off: [0, -.12, 0] }]],
    move: [.04, .4, 5], hits: [{ t: .1, mult: .8, range: 3.2, arc: 7, fx: { roll: .1, arc: 6.1, flip: 1 } }, { t: .3, mult: .9, range: 3.3, arc: 7, fx: { roll: -.16, arc: 6.1, flip: 1 } }] },
  a5: { dur: .85, cancel: .6, keys: [
    [0, { spine: [.1, -.7, 0], chest: [0, -.6, 0], head: [0, 1.1, 0], shR: [-1.2, -1.2, 0], elR: [-2.0, 0, 0], wrR: [.5, 0, 0], shL: [-1.5, .1, 0], elL: [-.05, 0, 0], hpR: [.5, 0, 0], knR: [.9, 0, 0], hpL: [-.7, 0, 0], knL: [1.0, 0, 0], off: [0, -.24, -.12] }],
    [.2, { spine: [.1, -.75, 0], chest: [0, -.65, 0], head: [0, 1.2, 0], shR: [-1.2, -1.3, 0], elR: [-2.1, 0, 0], wrR: [.5, 0, 0], shL: [-1.5, .1, 0], elL: [-.05, 0, 0], hpR: [.5, 0, 0], knR: [1.0, 0, 0], hpL: [-.7, 0, 0], knL: [1.1, 0, 0], off: [0, -.28, -.16] }],
    [.3, { spine: [.35, .55, 0], chest: [.15, .5, 0], head: [-.3, -.8, 0], shR: [-1.45, -.45, 0], elR: [0, 0, 0], wrR: [1.55, 0, 0], shL: [.9, 0, .8], elL: [-.1, 0, 0], hpR: [-1.3, 0, 0], knR: [1.35, 0, 0], hpL: [.95, 0, 0], knL: [.15, 0, 0], off: [0, -.3, .2] }],
    [.85, { spine: [.3, .45, 0], chest: [.1, .4, 0], head: [-.25, -.7, 0], shR: [-1.35, -.4, 0], elR: [-.1, 0, 0], wrR: [1.45, 0, 0], shL: [.8, 0, .7], elL: [-.2, 0, 0], hpR: [-1.2, 0, 0], knR: [1.25, 0, 0], hpL: [.85, 0, 0], knL: [.2, 0, 0], off: [0, -.27, .15] }]],
    move: [.2, .36, 17], hits: [{ t: .26, mult: 2.4, range: 4.2, arc: 1.7, fx: { thrust: 1 } }] },
  skill: { dur: .8, cancel: .58, keys: [
    [0, { spine: [.1, .55, 0], chest: [.05, .6, 0], head: [0, -.9, 0], shR: [-1.1, 1.2, 0], elR: [-1.0, 0, 0], wrR: [1.2, 0, 0], shL: [-1.4, .3, 0], elL: [-1.7, 0, 0], hpR: [.4, 0, 0], knR: [.6, 0, 0], hpL: [-.5, 0, 0], knL: [.9, 0, 0], off: [0, -.18, 0] }],
    [.24, { spine: [.12, .7, 0], chest: [.05, .7, 0], head: [0, -1.1, 0], shR: [-1.0, 1.35, 0], elR: [-1.1, 0, 0], wrR: [1.2, 0, 0], shL: [-1.4, .3, 0], elL: [-1.8, 0, 0], hpR: [.45, 0, 0], knR: [.7, 0, 0], hpL: [-.6, 0, 0], knL: [1.0, 0, 0], off: [0, -.24, 0] }],
    [.36, { spine: [-.05, -.45, 0], chest: [-.1, -.5, 0], head: [0, .8, 0], shR: [-1.9, -1.1, 0], elR: [0, 0, 0], wrR: [1.45, 0, 0], shL: [.6, 0, .9], elL: [-.1, 0, 0], hpR: [-.95, 0, 0], knR: [.9, 0, 0], hpL: [.75, 0, 0], knL: [.15, 0, 0], off: [0, -.16, .1] }],
    [.8, { spine: [0, -.4, 0], chest: [0, -.4, 0], head: [0, .7, 0], shR: [-1.7, -1.2, 0], elR: [-.1, 0, 0], wrR: [1.4, 0, 0], shL: [.5, 0, .8], elL: [-.2, 0, 0], hpR: [-.85, 0, 0], knR: [.85, 0, 0], hpL: [.65, 0, 0], knL: [.2, 0, 0], off: [0, -.13, .06] }]],
    move: [.26, .36, 4], cast: .32 },
  burst: { dur: 2.5, cancel: 2.2, keys: [
    [0, { spine: [.2, 0, 0], shR: [-1.2, .4, 0], elR: [-1.4, 0, 0], wrR: [-.6, 0, 0], shL: [-1.2, -.4, 0], elL: [-1.5, 0, 0], hpR: [-.4, 0, 0], knR: [.8, 0, 0], hpL: [-.2, 0, 0], knL: [.7, 0, 0], off: [0, -.2, 0] }],
    [.35, { spine: [-.15, 0, 0], chest: [-.2, 0, 0], head: [-.3, 0, 0], shR: [-3.0, 0, 0], elR: [0, 0, 0], wrR: [1.5, 0, 0], shL: [-.3, 0, .8], elL: [-.3, 0, 0], hpR: [-.5, 0, 0], knR: [.9, 0, 0], hpL: [.15, 0, 0], knL: [.35, 0, 0], off: [0, .9, 0] }],
    [1.35, { spine: [-.2, 0, 0], chest: [-.25, 0, 0], head: [-.3, 0, 0], shR: [-3.05, 0, 0], elR: [0, 0, 0], wrR: [1.5, 0, 0], shL: [-.4, 0, .95], elL: [-.3, 0, 0], hpR: [-.6, 0, 0], knR: [1.0, 0, 0], hpL: [.2, 0, 0], knL: [.4, 0, 0], off: [0, 1.25, 0] }],
    [1.55, { spine: [.45, .2, 0], chest: [.3, .2, 0], head: [-.5, 0, 0], shR: [-1.1, .1, 0], elR: [0, 0, 0], wrR: [1.4, 0, 0], shL: [.9, 0, .9], elL: [-.1, 0, 0], hpR: [-1.2, 0, 0], knR: [1.4, 0, 0], hpL: [.6, 0, 0], knL: [.7, 0, 0], off: [0, -.26, .1] }],
    [2.5, { spine: [.35, .2, 0], chest: [.2, .1, 0], head: [-.4, 0, 0], shR: [-1, .1, 0], elR: [-.1, 0, 0], wrR: [1.3, 0, 0], shL: [.7, 0, .8], elL: [-.2, 0, 0], hpR: [-1, 0, 0], knR: [1.2, 0, 0], hpL: [.5, 0, 0], knL: [.6, 0, 0], off: [0, -.2, .08] }]],
    cast: .5 },
};
function sampleClip(c, t) {
  const k = c.keys; let i = 0; while (i < k.length - 2 && t > k[i + 1][0]) i++;
  const [t0, a] = k[i], [t1, b] = k[i + 1], f = smooth(0, 1, (t - t0) / (t1 - t0)), o = {};
  for (const j of JOINTS) { const p = a[j] || REST[j] || Z, q = b[j] || REST[j] || Z; o[j] = [lerp(p[0], q[0], f), lerp(p[1], q[1], f), lerp(p[2], q[2], f)]; }
  return o;
}

function locomotion(s, t) {
  const o = {}, br = sin(t * 1.9);
  if (s.mode === 'air') {
    const g = s.glide, up = s.vy > 0;
    return g ? { spine: [.35, 0, 0], chest: [.2, 0, 0], head: [-.45, 0, 0], shR: [-1.35, -1.45 + sin(t * 3) * .06, 0], elR: [-.1, 0, 0], wrR: [1.3, 0, 0], shL: [-1.35, 1.45 + sin(t * 3) * .06, 0], elL: [-.1, 0, 0], hpR: [.45, 0, 0], knR: [.35, 0, 0], hpL: [-.25, 0, 0], knL: [1.1, 0, 0] }
      : up ? { spine: [.1, 0, 0], shR: [.7, 0, -.5], elR: [-.4, 0, 0], wrR: [.7, 0, 0], shL: [-1.2, .5, .3], elL: [-.7, 0, 0], hpR: [-1.15, 0, 0], knR: [1.5, 0, 0], hpL: [.35, 0, 0], knL: [.5, 0, 0], anL: [.6, 0, 0] }
        : { spine: [.15, 0, 0], head: [.1, 0, 0], shR: [-.9, -1.3, 0], elR: [-.4, 0, 0], wrR: [.9, 0, 0], shL: [-1.2, 1.2, 0], elL: [-.4, 0, 0], hpR: [-.6, 0, 0], knR: [.9, 0, 0], hpL: [.05, 0, 0], knL: [.55, 0, 0] };
  }
  if (s.mode === 'dash') return { spine: [.6, 0, 0], chest: [.25, 0, 0], head: [-.65, 0, 0], shR: [1.1, 0, -.35], elR: [-.1, 0, 0], wrR: [-.2, 0, 0], shL: [1.1, 0, .35], elL: [-.1, 0, 0], hpR: [-1.1, 0, 0], knR: [1.2, 0, 0], hpL: [.9, 0, 0], knL: [.35, 0, 0], off: [0, -.24, 0] };
  if (s.mode === 'hurt') return { spine: [-.25, .2, 0], chest: [-.3, 0, 0], head: [.4, 0, 0], shR: [-.5, -.6, 0], elR: [-.8, 0, 0], shL: [-.6, .5, 0], elL: [-1, 0, 0], hpR: [.3, 0, 0], knR: [.5, 0, 0], hpL: [-.4, 0, 0], knL: [.6, 0, 0], off: [0, -.1, 0] };
  if (s.mode === 'dead') return { spine: [.6, 0, 0], chest: [.5, 0, 0], head: [.5, 0, 0], shR: [-.9, -.3, 0], elR: [-.3, 0, 0], shL: [-.4, .1, 0], elL: [-.9, 0, 0], hpR: [-1.45, 0, 0], knR: [1.5, 0, 0], hpL: [.05, 0, 0], knL: [1.6, 0, 0], off: [0, -.48, 0] };
  const v = s.speed, w = smooth(.15, 3, v), sp = smooth(6.5, 8.5, v), ph = s.phase, A = lerp(.35, .85, smooth(1, 6, v)) + sp * .15;
  const leg = p => [[(-sin(p) * A - .16) * w, 0, 0], [(.18 + max(0, cos(p)) * (1.1 + sp * .3)) * w, 0, 0], [(sin(p) * .3 + .1) * w, 0, 0]];
  [o.hpR, o.knR, o.anR] = leg(ph);[o.hpL, o.knL, o.anL] = leg(ph + PI);
  const sw = sin(ph);
  const idle = s.armed
    ? { hips: [0, -.5, 0], spine: [.08 + br * .015, .1, 0], chest: [br * .02, .1, 0], head: [-.02, .3, 0], shR: [-.32, -.5, -.12], elR: [-.55, 0, 0], wrR: [.75, 0, 0], shL: [-.15, 0, .3], elL: [-.75, 0, -.2], hpR: [.22, -.3, -.12], knR: [.32, 0, 0], hpL: [-.36, .3, .12], knL: [.42, 0, 0], off: [0, -.06 + br * .008, 0] }
    : { spine: [-.02, 0, 0], chest: [br * .022, 0, 0], head: [.02 + sin(t * .6) * .03, sin(t * .37) * .18, 0], shR: [.03, 0, -.13 - br * .01], elR: [-.22, 0, 0], shL: [.5, 0, .2], elL: [-.35, 0, -1.35], hpR: [.02, -.12, -.05], hpL: [-.03, .12, .05], off: [0, br * .005, 0] };
  const run = {
    hips: [0, sw * .12, 0], spine: [.14 + sp * .22, -sw * .1, 0], chest: [.1 + sp * .16, -sw * .16, 0], head: [-.18 - sp * .3, sw * .16, 0],
    shR: s.armed ? [.55 + sw * .12 + sp * .3, 0, -.4] : [lerp(sw * .75, .62 + sw * .1, sp), 0, lerp(-.14, -.32, sp)], elR: [lerp(-.85, -.15, max(sp, s.armed ? .7 : 0)), 0, 0], wrR: [s.armed ? -.35 : 0, 0, 0],
    shL: [lerp(-sw * .75, .62 - sw * .1, sp), 0, lerp(.14, .32, sp)], elL: [lerp(-.95, -.15, sp), 0, 0],
    off: [0, (abs(cos(ph)) * .075 - .06) - sp * .04, 0],
  };
  for (const j of JOINTS) {
    const a = idle[j] || REST[j] || Z, b = run[j] || Z, l = o[j];
    o[j] = [0, 1, 2].map(i => l ? l[i] + a[i] * (1 - w) : lerp(a[i], b[i], w));
  }
  return o;
}

/* ---------- 흔들림 물리 ---------- */
class Chain {
  constructor(scene, anchor, local, n, len, w, t, mat, o = {}) {
    Object.assign(this, { anchor, local: V(...local), n, seg: len / (n - 1), w, t, o });
    this.p = Array.from({ length: n }, () => V()); this.q = this.p.map(() => V());
    this.sw = new Sweep(n, 6); this.mesh = mesh(this.sw.geo, mat, scene); this.mesh.frustumCulled = false; this.ref = V(0, 0, 1); this.dir = V(...(o.dir || [0, -1, -.3])).normalize(); this.reset();
  }
  reset() { this.anchor.localToWorld(tmp.copy(this.local)); this.p.forEach((p, i) => { p.copy(tmp); p.y -= i * this.seg; this.q[i].copy(p); }); }
  step(h, time, caps, wind) {
    const { p, q, n, seg, o } = this; this.anchor.localToWorld(p[0].copy(this.local));
    if (p[0].distanceToSquared(p[1]) > 4) this.reset();
    tmp3.copy(this.dir).transformDirection(this.anchor.matrixWorld);
    for (let i = 1; i < n; i++) {
      const a = p[i], b = q[i], f = i / n, k = .925;
      tmp.subVectors(a, b).multiplyScalar(k); b.copy(a); a.add(tmp);
      a.y -= (o.g ?? 9) * h * h; const g = sin(time * 2.1 + i * .7 + this.local.x * 9) * .5 + .5;
      a.x += wind.x * g * f * h * h * (o.air ?? 1); a.z += wind.z * g * f * h * h * (o.air ?? 1); a.y += g * f * h * h * 1.4;
      const st = (o.stiff ?? .25) * pow(1 - f, 2); // 뿌리 쪽은 형태를 유지
      a.lerp(tmp2.copy(p[i - 1]).addScaledVector(tmp3, seg), st);
    }
    for (let it = 0; it < 3; it++) for (let i = 1; i < n; i++) {
      tmp.subVectors(p[i], p[i - 1]); const l = tmp.length() || 1e-5; p[i].copy(p[i - 1]).addScaledVector(tmp, seg / l);
      if (it === 2) for (const c of caps) pushOut(p[i], c, this.t);
    }
  }
  draw(fwd) { this.sw.fill(this.p, this.o.wf ? u => this.w * this.o.wf(u) : u => this.w * pow(1 - u, .55) * (.6 + min(u * 3, .5)) + .001, u => this.t * (1 - u * .8) + .0008, this.ref.copy(fwd).negate()); }
}
const ab = V(), ap = V();
function pushOut(p, c, pad = 0) {
  ab.subVectors(c.b, c.a); ap.subVectors(p, c.a); const t = clamp(ap.dot(ab) / ab.lengthSq()); ap.addScaledVector(ab, -t);
  const d = ap.length(), r = c.r + pad; if (d < r && d > 1e-5) p.addScaledVector(ap, (r - d) / d);
}
class Skirt { // 도포 자락: 앞이 트인 원통형 천
  constructor(scene, anchor, mat) {
    const C = this.C = 26, R = this.R = 9, n = C * R; this.anchor = anchor; this.rest = []; this.p = []; this.q = [];
    const uv = new Float32Array(n * 2), idx = [];
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
      const v = r / (R - 1), u = c / (C - 1), a = lerp(.2, PI * 2 - .2, u), back = .5 - .5 * cos(a), rad = lerp(.132, .33 + back * .09, pow(v, .85));
      this.rest.push(V(sin(a) * rad, .05 - v * (.74 + back * .07), cos(a) * rad * lerp(.8, .95, v))); this.p.push(V()); this.q.push(V());
      const k = r * C + c; uv[k * 2] = u; uv[k * 2 + 1] = v; if (r < R - 1 && c < C - 1) idx.push(k, k + C, k + 1, k + 1, k + C, k + C + 1);
    }
    const g = this.geo = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
    this.lv = []; this.lh = [];
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) { const k = r * C + c; this.lv.push(r ? this.rest[k].distanceTo(this.rest[k - C]) : 0); this.lh.push(c ? this.rest[k].distanceTo(this.rest[k - 1]) : 0); }
    this.mesh = mesh(g, mat, scene); this.mesh.frustumCulled = false; this.reset();
  }
  reset() { this.rest.forEach((r, i) => { this.anchor.localToWorld(this.p[i].copy(r)); this.q[i].copy(this.p[i]); }); }
  step(h, time, caps, wind, floorY) {
    const { C, R, p, q, rest, lv, lh, anchor } = this;
    if (anchor.localToWorld(tmp.copy(rest[0])).distanceToSquared(p[0]) > 4) this.reset();
    for (let k = 0; k < p.length; k++) {
      const r = (k / C) | 0, v = r / (R - 1), a = p[k], b = q[k]; anchor.localToWorld(tmp2.copy(rest[k]));
      if (!r) { a.copy(tmp2); b.copy(a); continue; }
      tmp.subVectors(a, b).multiplyScalar(.9); b.copy(a); a.add(tmp); a.y -= 5 * h * h;
      const g = sin(time * 1.7 + (k % C) * .5 + r * .4) * .5 + .5; a.x += wind.x * g * v * h * h * .7; a.z += wind.z * g * v * h * h * .7;
      a.lerp(tmp2, lerp(.3, .022, pow(v, .6)));
    }
    for (let it = 0; it < 3; it++) {
      for (let k = C; k < p.length; k++) {
        tmp.subVectors(p[k], p[k - C]); const l = tmp.length(); p[k].copy(p[k - C]).addScaledVector(tmp, lv[k] / l);
        if (k % C) { tmp.subVectors(p[k], p[k - 1]); const m = tmp.length(), e = (m - lh[k]) / m * .4; if (m > lh[k] * 1.12 || m < lh[k] * .5) { p[k].addScaledVector(tmp, -e); p[k - 1].addScaledVector(tmp, e); } }
      }
      for (let k = C; k < p.length; k++) { for (const c of caps) pushOut(p[k], c, .012); if (p[k].y < floorY + .03) p[k].y = floorY + .03; }
    }
  }
  draw() { const a = this.geo.attributes.position, p = this.p; for (let i = 0; i < p.length; i++) a.setXYZ(i, p[i].x, p[i].y, p[i].z); a.needsUpdate = true; this.geo.computeVertexNormals(); }
}

function faceTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d');
  g.fillStyle = '#ffe6d6'; g.fillRect(0, 0, 512, 512);
  for (const s of [-1, 1]) {
    g.save(); g.translate(256 + s * 88, 268); g.scale(s, 1);
    let b = g.createRadialGradient(20, 66, 4, 20, 66, 52); b.addColorStop(0, 'rgba(255,140,130,.32)'); b.addColorStop(1, 'rgba(255,140,130,0)'); g.fillStyle = b; g.fillRect(-60, 0, 150, 130);
    g.beginPath(); g.moveTo(-42, 8); g.quadraticCurveTo(-14, -30, 24, -24); g.quadraticCurveTo(50, -16, 54, -4); g.quadraticCurveTo(38, 30, 2, 31); g.quadraticCurveTo(-28, 28, -42, 8); g.fillStyle = '#fbfbff'; g.fill(); g.save(); g.clip();
    const i = g.createLinearGradient(0, -30, 0, 34); i.addColorStop(0, '#132050'); i.addColorStop(.5, '#2f6fd6'); i.addColorStop(1, '#8fe6ff'); g.fillStyle = i; g.beginPath(); g.ellipse(4, 1, 24, 33, 0, 0, 7); g.fill();
    g.fillStyle = '#0b1026'; g.beginPath(); g.ellipse(4, 0, 9, 15, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(-5, -12, 7, 9, 0, 0, 7); g.fill(); g.beginPath(); g.arc(13, 15, 4, 0, 7); g.fill();
    g.fillStyle = 'rgba(20,20,50,.28)'; g.fillRect(-60, -40, 130, 24); g.restore();
    g.strokeStyle = '#17131f'; g.lineCap = 'round'; g.lineWidth = 9; g.beginPath(); g.moveTo(-44, 9); g.quadraticCurveTo(-16, -31, 24, -26); g.quadraticCurveTo(50, -19, 66, -14); g.stroke();
    g.lineWidth = 3; g.beginPath(); g.moveTo(-14, 32); g.quadraticCurveTo(22, 34, 44, 14); g.stroke();
    g.lineWidth = 9; g.strokeStyle = '#1c1a2c'; g.beginPath(); g.moveTo(-46, -44); g.quadraticCurveTo(8, -72, 64, -54); g.stroke(); g.restore();
  }
  g.strokeStyle = '#c98a78'; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(253, 330); g.lineTo(260, 336); g.stroke();
  g.strokeStyle = '#a5524f'; g.lineWidth = 5; g.beginPath(); g.moveTo(232, 376); g.quadraticCurveTo(256, 384, 282, 374); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export function swordMeshes(parent, bladeMat, gripMat, goldMat, outline = true) { // 날이 +Z
  const g = new THREE.BufferGeometry(), w = .021, t = .006, L = .98, z0 = .07;
  const P = [[w, 0, z0], [0, t, z0], [-w, 0, z0], [0, -t, z0], [w * .72, 0, L - .07], [0, t * .8, L - .07], [-w * .72, 0, L - .07], [0, -t * .8, L - .07], [0, 0, L]], F = [];
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; F.push(P[i], P[i + 4], P[j], P[j], P[i + 4], P[j + 4], P[i + 4], P[8], P[j + 4]); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(F.flat(), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(F.length * 2), 2)); g.computeVertexNormals();
  bladeMat.side = THREE.DoubleSide; mesh(g, bladeMat, parent, null, false);
  const grip = lathe([[.001, -.14], [.02, -.135], [.022, -.115], [.012, -.105], [.0135, -.03], [.0125, .03], [.016, .045]], 1, 10); grip.rotateX(PI / 2); mesh(grip, gripMat, parent, null, outline);
  const guard = sweepGeo([[-.07, 0, .075], [-.035, 0, .052], [0, 0, .056], [.035, 0, .052], [.07, 0, .075]], .016, .014, V(0, 0, 1), 9, 6, u => .5 + sin(u * PI) * .6); mesh(guard, goldMat, parent, null, outline);
  mesh(new THREE.SphereGeometry(.02, 10, 8), goldMat, parent, [0, 0, -.14], outline);
}

export class Hero {
  constructor(scene) {
    this.scene = scene; this.root = new THREE.Group(); scene.add(this.root); this.spinG = new THREE.Group(); this.root.add(this.spinG); this.spinG.position.y = .95;
    const J = this.J = {}, mk = (n, p, x, y, z, ord) => { const g = J[n] = new THREE.Group(); g.position.set(x, y, z); if (ord) g.rotation.order = ord; p.add(g); return g; };
    mk('hips', this.spinG, 0, 0, 0, 'YXZ'); mk('spine', J.hips, 0, .06, 0, 'YXZ'); mk('chest', J.spine, 0, .16, 0, 'YXZ'); mk('neck', J.chest, 0, .26, 0); mk('head', J.neck, 0, .06, 0, 'YXZ');
    for (const [s, x] of [['R', -1], ['L', 1]]) { mk('sh' + s, J.chest, x * .155, .19, 0, 'YXZ'); mk('el' + s, J['sh' + s], 0, -.265, 0); mk('wr' + s, J['el' + s], 0, -.25, 0); mk('hp' + s, J.hips, x * .078, -.02, 0, 'YXZ'); mk('kn' + s, J['hp' + s], 0, -.44, 0); mk('an' + s, J['kn' + s], 0, -.42, 0); }
    this.cur = {}; for (const j of JOINTS) this.cur[j] = [...(REST[j] || Z)];
    const hemU = this.hemU = { hA: { value: new THREE.Color() }, hB: { value: new THREE.Color() }, hP: { value: 1 } };
    const hem = `uniform vec3 hA,hB;uniform float hP;`, hemF = lo => `{float f=fb(vec2(vU.x*13.,vU.y*5.-uTime*.55));float e=smoothstep(${lo},1.03,vU.y+f*.24-.1);vec3 hc=mix(hB,hA,smoothstep(.72,1.,vU.y+f*.2-.1));outgoingLight+=hc*e*(1.1+1.5*hP)+hc*smoothstep(.975,.99,vU.y)*1.6;}`;
    const M = this.M = {
      skin: toon(0xffe2d0, { rim: .25 }), robe: toon(0x222, { rim: .26 }), inner: toon(0xfff, { rim: .2 }), trim: toon(0xfff, { rim: .5 }), sash: toon(0xfff, { rim: .4 }),
      cloth: toon(0x222, { rim: .3, side: THREE.DoubleSide, uniforms: hemU, fPars: hem, fOut: hemF('.66') }), sleeve: toon(0x222, { rim: .26, side: THREE.DoubleSide, uniforms: hemU, fPars: hem, fOut: hemF('.74') }),
      ribbon: toon(0xfff, { rim: .3, uniforms: hemU, fPars: hem, fOut: hemF('.35') }), hair: toon(0x232b55, { rim: .14, gloss: .55 }), boot: toon(0x17161f, { rim: .4 }), pants: toon(0x2a2b3d, { rim: .2 }),
      gold: toon(0xd9b56a, { rim: .8, gloss: 1.4 }), jade: toon(0x66d9b0, { rim: .8, emissive: 0x1f8f6c, ei: .5 }), scab: toon(0x15172a, { rim: .7 }), grip: toon(0x2b2233, { rim: .3 }),
      face: toon(0xffffff, { rim: .15, map: faceTexture() }), blade: new THREE.MeshStandardMaterial({ metalness: .55, roughness: .22, emissiveIntensity: .35 }),
    };
    M.face.emissive.set(0x3a2a28); M.skin.emissive.set(0x2a1c1a);
    this.body(); this.head();
    // 검: 손에 쥔 것 / 칼집에 든 것
    this.sword = new THREE.Group(); this.sword.position.set(0, -.045, .01); J.wrR.add(this.sword); swordMeshes(this.sword, M.blade, M.grip, M.gold);
    this.sheath = new THREE.Group(); this.sheath.position.set(.27, -.42, -.62); this.sheath.rotation.set(2.6, .1, 0, 'YXZ'); J.hips.add(this.sheath);
    const sc = lathe([[.001, 0], [.02, .01], [.023, .2], [.026, .9], [.029, .93], [.024, .95]], .6, 10); sc.rotateX(-PI / 2); mesh(sc, M.scab, this.sheath);
    this.hiltG = new THREE.Group(); this.sheath.add(this.hiltG);
    { const d = new THREE.Group(); this.hiltG.add(d); d.position.z = -.9; swordMeshes(d, M.blade, M.grip, M.gold); d.children[0].visible = false; }
    // 물리 파츠
    const ch = this.chains = [], r = rng(5), H = J.head;
    for (let i = 0; i < 7; i++) { const a = (i / 6 - .5) * 2; ch.push(new Chain(scene, H, [a * .022, .2 - abs(a) * .02, -.108 + abs(a) * .012 + (i % 2) * .014], 10, .76 - abs(a) * .16 + r() * .06, .058, .024, M.hair, { dir: [a * .22, -.8, -.7], stiff: .3, air: .8 })); }
    for (const s of [-1, 1]) ch.push(new Chain(scene, H, [s * .02, .22, -.09], 11, .82, .013, .0025, M.ribbon, { dir: [s * .8, -.4, -.6], stiff: .15, g: 6, air: 2, wf: u => .8 + u * .5 }));
    for (const s of [-1, 1]) ch.push(new Chain(scene, J.hips, [.03 + s * .025, .04, .125], 9, .56 + s * .05, .021, .003, M.ribbon, { dir: [s * .15, -1, .22], stiff: .35, air: 1, wf: u => .8 + u * .45 }));
    for (const s of [-1, 1]) ch.push(new Chain(scene, H, [s * .118, .1, .062], 8, .3, .014, .009, M.hair, { dir: [s * .1, -1, .1], stiff: .55 }));
    this.skirt = new Skirt(scene, J.hips, M.cloth);
    this.caps = { torso: { a: V(), b: V(), r: .125 }, legs: [0, 1, 2, 3].map(() => ({ a: V(), b: V(), r: .085 })) };
    this.acc = 0; this.t = 0; this.fwd = V(); this.dyn = [...ch.map(c => c.mesh), this.skirt.mesh];
  }
  body() {
    const { J, M } = this;
    mesh(lathe([[.05, -.1], [.12, -.06], [.128, .02], [.112, .1]], .82), M.robe, J.hips);
    mesh(lathe([[.112, 0], [.122, .015], [.122, .075], [.112, .09]], .84), M.sash, J.hips, [0, .02, 0]);
    mesh(lathe([[.121, 0], [.125, .004], [.125, .012], [.121, .016]], .84), M.gold, J.hips, [0, .045, 0]);
    mesh(new THREE.TorusGeometry(.018, .008, 8, 16), M.jade, J.hips, [-.05, .0, .112]);
    mesh(lathe([[.108, -.02], [.108, .08], [.118, .17], [.122, .19]], .8), M.robe, J.spine);
    mesh(lathe([[.112, -.02], [.128, .05], [.144, .12], [.142, .17], [.112, .22], [.06, .255], [.048, .262]], .74, 24), M.robe, J.chest);
    // 겹쳐 여민 깃 (y자 옷깃)
    const col = (s, m, w, d, x) => mesh(sweepGeo([[s * .05, .275, -.03], [s * .062, .262, .02], [s * .046, .22, .076 + d], [s * .01, .13, .104 + d], [-s * x, .02, .1 + d], [-s * (x + .03), -.07, .088 + d]], w, .006, V(s * .3, .15, 1).normalize(), 16, 6, u => .85), m, J.chest);
    col(-1, M.inner, .02, .004, .035); col(1, M.inner, .02, .008, .035); col(-1, M.trim, .011, .007, .056); col(1, M.trim, .011, .011, .056);
    mesh(lathe([[.052, .215], [.057, .25], [.056, .29]], .95), M.inner, J.chest);
    mesh(lathe([[.036, -.02], [.034, .08]], 1, 14), M.skin, J.neck);
    this.plates = [];
    for (const [s, x] of [['R', -1], ['L', 1]]) {
      mesh(lathe([[.044, -.28], [.05, -.2], [.057, -.08], [.06, 0], [.045, .045], [.01, .062]], 1, 16), M.robe, J['sh' + s]);
      // 넓은 소매: 팔꿈치에서 손목으로 퍼짐 (uv.y 0→1 위에서 아래로 뒤집음)
      const sl = lathe([[.128, -.235], [.112, -.19], [.086, -.12], [.062, -.04], [.052, .03], [.02, .05]], 1.12, 20); const uv = sl.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
      const sm = mesh(sl, M.sleeve, J['el' + s]); sm.position.z = -.012;
      mesh(lathe([[.028, -.255], [.034, -.2], [.036, -.1]], 1, 12), M.trim, J['el' + s]);
      const hand = new THREE.SphereGeometry(.034, 12, 10); hand.scale(.72, 1.15, 1); mesh(hand, M.skin, J['wr' + s], [0, -.035, .004]);
      const th = new THREE.SphereGeometry(.013, 8, 6); th.scale(1, 1.9, 1); mesh(th, M.skin, J['wr' + s], [-x * .012, -.03, .032]);
      mesh(lathe([[.05, -.46], [.058, -.36], [.074, -.15], [.082, 0], [.05, .06]], 1.06, 16), M.pants, J['hp' + s]);
      mesh(lathe([[.036, -.43], [.044, -.34], [.057, -.18], [.06, -.09], [.055, -.075], [.05, .02], [.03, .05]], 1.08, 16), M.boot, J['kn' + s]);
      mesh(lathe([[.0585, -.012], [.062, 0], [.0585, .012]], 1.08, 16), M.trim, J['kn' + s], [0, -.09, 0]);
      const f = new THREE.SphereGeometry(.05, 16, 10); f.scale(.86, .82, 2.05); { const p = f.attributes.position; for (let i = 0; i < p.count; i++) { if (p.getY(i) < -.026) p.setY(i, -.026); if (p.getZ(i) > .06) p.setY(i, p.getY(i) + (p.getZ(i) - .06) * .3); } f.computeVertexNormals(); }
      mesh(f, M.boot, J['an' + s], [0, -.03, .04]);
      // 견갑 (적룡갑)
      const pl = new THREE.Group(); J['sh' + s].add(pl); this.plates.push(pl);
      for (let i = 0; i < 3; i++) { const g = new THREE.SphereGeometry(.088 - i * .006, 16, 8, 0, PI * 2, 0, 1.15); const m = mesh(g, i % 2 ? M.robe : M.gold, pl, [x * (.012 + i * .012), .012 - i * .05, 0]); m.rotation.z = -x * (.25 + i * .22); m.material.side = THREE.DoubleSide; }
    }
  }
  head() {
    const { M } = this, H = new THREE.Group(); H.position.y = .115; this.J.head.add(H); H.scale.setScalar(1.06);
    const g = new THREE.SphereGeometry(.112, 36, 28), p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const d = clamp(-y / .112); // 아래로 갈수록 갸름하게
      x *= .95 * (1 - .42 * pow(d, 1.7)); y *= y < 0 ? 1.14 : 1.05; z = z * (z > 0 ? .95 : 1.02) * (1 - .3 * pow(d, 2)) + d * d * .024;
      p.setXYZ(i, x, y, z); uv.setXY(i, z > -.005 ? .5 + x / .24 : (x < 0 ? 0 : 1), .5 + y / .27);
    }
    g.computeVertexNormals(); mesh(g, M.face, H);
    for (const s of [-1, 1]) { const e = new THREE.SphereGeometry(.024, 10, 8); e.scale(.4, 1.1, .7); mesh(e, M.skin, H, [s * .106, -.012, -.004]); }
    const cap = new THREE.SphereGeometry(.123, 30, 22), q = cap.attributes.position;
    for (let i = 0; i < q.count; i++) { let x = q.getX(i), y = q.getY(i), z = q.getZ(i); let k = 1; const line = .062 - abs(x) * .5; if (z > .012 && y < line) k = .8; if (z <= .012 && y < -.075) k = .72; q.setXYZ(i, x * k, y * k * 1.07 + .004, z * k * (z < 0 ? 1.07 : 1)); }
    cap.computeVertexNormals(); mesh(cap, M.hair, H);
    const r = rng(11), L = (pts, w, t, ref) => mesh(sweepGeo(pts, w, t, ref, 12, 6), M.hair, H);
    for (let i = -6; i <= 6; i++) { // 앞머리: 가운데 가르마
      if (!i) continue; const s = Math.sign(i), k = abs(i) / 6, a = s * (.12 + k * 1.15), a2 = s * (.3 + k * 1.25), len = lerp(.012, -.115, pow(k, 1.6)) - (abs(i) % 2) * .018 + r() * .01;
      L([[s * .008, .125, .035], [sin(a) * .092, .108, cos(a) * .1], [sin(a2) * .126, .058, cos(a2) * .128], [sin(a2 + s * .1) * .13, lerp(.05, len, .6), cos(a2 + s * .1) * .134], [sin(a2 + s * .04) * .122, len, cos(a2 + s * .04) * .137]], .034, .013, V(sin(a2), .25, cos(a2)));
    }
    L([[.004, .13, .03], [.012, .122, .108], [.02, .07, .136], [.008, .015, .143], [.016, -.018, .138]], .016, .008, V(0, .2, 1));
    for (let i = 0; i < 12; i++) { const a = PI * .5 + (i + .5) / 12 * PI; // 뒤로 쓸어 올린 결
      L([[sin(a) * .1, -.09 - r() * .02, cos(a) * .105], [sin(a) * .128, -.02, cos(a) * .137], [sin(a) * .112, .07, cos(a) * .122], [sin(a) * .03, .128, -.075]], .036, .012, V(sin(a), .1, cos(a))); }
    for (let i = 0; i < 6; i++) { const a = PI * .7 + i / 5 * PI * .6; L([[sin(a) * .1, -.075, cos(a) * .11], [sin(a) * .104, -.115, cos(a) * .115], [sin(a) * .1, -.15 - r() * .03, cos(a) * .125]], .02, .008, V(sin(a), 0, cos(a))); }
    // 상투관과 비녀
    const cr = lathe([[.036, 0], [.042, .012], [.034, .024], [.036, .05], [.046, .07], [.04, .072]], 1, 14), cm = mesh(cr, M.gold, H, [0, .108, -.082]); cm.rotation.x = -.62;
    const pin = lathe([[.0012, -.11], [.005, -.1], [.005, .09], [.012, .105], [.001, .125]], 1, 8); pin.rotateZ(PI / 2); mesh(pin, M.gold, H, [0, .142, -.105]); mesh(new THREE.SphereGeometry(.013, 10, 8), M.jade, H, [0, .152, -.063]);
  }
  setGear(w, a) {
    const M = this.M; M.robe.color.set(a.robe); M.cloth.color.set(a.robe); M.sleeve.color.set(a.robe); M.inner.color.set(a.inner); M.trim.color.set(a.trim); M.sash.color.set(a.sash); M.ribbon.color.set(a.sash);
    M.pants.color.set(a.robe).multiplyScalar(a.id === 'baekhak' ? .55 : .8); this.hemU.hA.value.set(a.hem); this.hemU.hB.value.set(a.hem2); this.plates.forEach(p => p.visible = a.plate);
    M.blade.color.set(w.blade); M.blade.emissive.set(w.mid);
  }
  setArmed(v) { this.sword.visible = v; this.hiltG.visible = !v; }
  resetPhysics() { this.root.updateMatrixWorld(true); this.skirt.reset(); this.chains.forEach(c => c.reset()); }
  // s: {pos,yaw,mode,speed,phase,vy,armed,glide,clip,clipT,flip,lean,power}
  update(dt, s) {
    this.t += dt; const J = this.J, cur = this.cur, k = s.clip ? 34 : s.mode === 'dash' ? 26 : 13;
    const tgt = s.clip ? sampleClip(s.clip, s.clipT) : locomotion(s, this.t);
    for (const j of JOINTS) { const a = cur[j], b = tgt[j] || REST[j] || Z; for (let i = 0; i < 3; i++) a[i] = damp(a[i], b[i], k, dt); if (j !== 'off') J[j].rotation.set(a[0], a[1], a[2]); }
    J.hips.position.set(cur.off[0], cur.off[1], cur.off[2]);
    let spin = 0; if (s.clip?.spin) spin = smooth(0, 1, (s.clipT - s.clip.spin[0]) / (s.clip.spin[1] - s.clip.spin[0])) * s.clip.spin[2];
    this.spinG.rotation.set(s.flip || 0, spin, s.lean || 0, 'YXZ'); this.root.position.copy(s.pos); this.root.rotation.y = s.yaw;
    this.hemU.hP.value = damp(this.hemU.hP.value, s.power, 6, dt); this.M.blade.emissiveIntensity = .3 + this.hemU.hP.value * .9;
    this.root.updateMatrixWorld(true); this.fwd.set(sin(s.yaw + spin), 0, cos(s.yaw + spin));
    const { torso, legs } = this.caps; J.hips.getWorldPosition(torso.a); J.neck.getWorldPosition(torso.b); torso.a.y += .05;
    ['R', 'L'].forEach((q, i) => { J['hp' + q].getWorldPosition(legs[i * 2].a); J['kn' + q].getWorldPosition(legs[i * 2].b); legs[i * 2 + 1].a.copy(legs[i * 2].b); J['an' + q].getWorldPosition(legs[i * 2 + 1].b); legs[i * 2 + 1].r = .075; });
    this.acc = min(this.acc + dt, .05); const h = 1 / 60, wind = { x: 2.6, z: 1.4 };
    while (this.acc >= h) { this.acc -= h; this.skirt.step(h, this.t, legs, wind, s.floor); for (const c of this.chains) c.step(h, this.t, [torso], wind); }
    this.skirt.draw(); for (const c of this.chains) c.draw(this.fwd);
  }
  bladePoints(a, b) { this.sword.localToWorld(a.set(0, 0, .15)); this.sword.localToWorld(b.set(0, 0, .98)); }
}
