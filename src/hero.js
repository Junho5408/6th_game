import * as THREE from 'three';
import { V, sin, cos, PI, max, min, abs, pow, clamp, lerp, smooth, damp, toon, mesh, lathe, Sweep, sweepGeo, smoothNormals } from './util.js';
import { embTex, damaskTex, band, mantle, crownGeo } from './look.js';
import { Body, loadModel, surfaceOf } from './body.js';
import * as HEROINE from '../model/heroine.js';

const JOINTS = ['hips', 'spine', 'chest', 'neck', 'head', 'shR', 'elR', 'wrR', 'shL', 'elL', 'wrL', 'hpR', 'knR', 'anR', 'hpL', 'knL', 'anL', 'off'];
const Z = [0, 0, 0], tmp = V(), tmp2 = V(), tmp3 = V();

/* ---------- 자세 ----------
 * 정면 +Z, 오른손 -X. 팔/다리는 -Y로 늘어져 있어 x 음수 = 앞으로 들기.
 * 어깨는 YXZ 순서: [들기, 수평 방향(음수=오른쪽), 비틀기] */
const REST = { shR: [0, 0, -.16], shL: [0, 0, .16], elR: [-.2, 0, 0], elL: [-.2, 0, 0] };
const LAG = { hips: 1.25, spine: 1.12, chest: 1, head: .75, shR: 1, elR: .9, wrR: .8, shL: .85, elL: .75, wrL: .65, off: 1.15 }; // 골반이 먼저, 손끝이 나중에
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
    cast: .5, ult: 1, near: 1.2 },
};
// 홍길동의 도술. 분신은 그 순간의 자세를 본뜨므로 베는 자세를 이어 붙인다
{
  const K = (c, i) => CLIPS[c].keys[i][1], seal = { spine: [.05, .1, 0], chest: [0, .1, 0], head: [.1, -.15, 0], shR: [.5, 0, -.35], elR: [-.3, 0, 0], wrR: [-.4, 0, 0], shL: [-.72, -.42, 0], elL: [-1.95, 0, -.12], wrL: [-.05, 0, 0], hpR: [.25, -.2, -.1], knR: [.4, 0, 0], hpL: [-.4, .2, .1], knL: [.55, 0, 0], off: [0, -.1, 0] };
  CLIPS.clones = { dur: .95, cancel: .66, keys: [[0, seal], [.2, seal], [.32, K('a5', 2)], [.95, K('a5', 3)]], move: [.24, .4, 13], cast: .33 };
  CLIPS.octo = { dur: 2.55, cancel: 2.25, ult: 1, near: .5, cast: .45, keys: [[0, seal], [.45, { ...seal, off: [0, -.16, 0] }], [.58, K('a1', 1)], [.7, K('a2', 1)], [.84, K('a5', 2)], [.98, K('a1', 0)], [1.1, K('a2', 1)], [1.22, K('a5', 2)], [1.34, K('a1', 1)], [1.5, K('a3', 0)], [1.72, K('a3', 0)], [1.86, K('a3', 1)], [2.55, K('a3', 2)]] };
}
function sampleClip(c, t) {
  const k = c.keys; let i = 0; while (i < k.length - 2 && t > k[i + 1][0]) i++;
  const [t0, a] = k[i], [t1, b] = k[i + 1], x = clamp((t - t0) / (t1 - t0)), f = t1 - t0 < .17 ? 1 - pow(1 - x, 2.6) : i ? 1 - pow(1 - x, 1.7) : smooth(0, 1, x), o = {};
  for (const j of JOINTS) { const p = a[j] || REST[j] || Z, q = b[j] || REST[j] || Z; o[j] = [lerp(p[0], q[0], f), lerp(p[1], q[1], f), lerp(p[2], q[2], f)]; }
  return o;
}

function locomotion(s, t, stand) {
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
    : stand ? stand(t, br) : { spine: [-.02, 0, 0], chest: [br * .022, 0, 0], head: [.02 + sin(t * .6) * .03, sin(t * .37) * .18, 0], shR: [.03, 0, -.13 - br * .01], elR: [-.22, 0, 0], shL: [.42, 0, .2], elL: [-.45, 0, -1.0], hpR: [.02, -.12, -.05], hpL: [-.03, .12, .05], off: [0, br * .005, 0] };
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
export class Chain {
  constructor(scene, anchor, local, n, len, w, t, mat, o = {}) {
    Object.assign(this, { anchor, local: V(...local), n, seg: len / (n - 1), w, t, o });
    this.p = Array.from({ length: n }, () => V()); this.q = this.p.map(() => V());
    this.fine = Array.from({ length: n * 3 - 2 }, () => V()); this.sw = new Sweep(this.fine.length, 6); this.mesh = mesh(this.sw.geo, mat, scene); this.mesh.frustumCulled = false; this.ref = V(0, 0, 1); this.dir = V(...(o.dir || [0, -1, -.3])).normalize(); this.reset();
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
      if (o.lead && it === 1) { const L = o.lead.p; if (i < L.length) p[i].lerp(tmp.subVectors(p[0], L[0]).multiplyScalar(1 - i / n * .35).add(L[i]), .35); } // 가닥이 흩어지지 않고 한 다발로 움직인다
      if (o.rise !== undefined && p[i].y > p[0].y + o.rise) p[i].y = lerp(p[i].y, p[0].y + o.rise, .3); // 꽁지머리가 뿔처럼 솟지 않게
      if (o.side) { this.anchor.worldToLocal(tmp.copy(p[i])); const sg = Math.sign(o.side); if (tmp.x * sg < o.side * sg && tmp.z > -.03 && tmp.y > -.2) { tmp.x = o.side; this.anchor.localToWorld(p[i].copy(tmp)); } } // 얼굴 앞으로 넘어오지 않게
    }
  }
  draw(fwd) { const { p, fine, n } = this; if (this.o.soft) for (let i = 1; i < n - 1; i++) p[i].lerp(tmp.addVectors(p[i - 1], p[i + 1]).multiplyScalar(.5), this.o.soft); // 점 사이를 곡선으로 채워 꺾임을 없앰
    for (let i = 0; i < fine.length; i++) { const k = (i / 3) | 0, t = (i % 3) / 3; if (!t) { fine[i].copy(p[k]); continue; } const a = p[max(k - 1, 0)], b = p[k], c = p[k + 1], d = p[min(k + 2, n - 1)], t2 = t * t, t3 = t2 * t; fine[i].set(0, 0, 0).addScaledVector(a, -.5 * t3 + t2 - .5 * t).addScaledVector(b, 1.5 * t3 - 2.5 * t2 + 1).addScaledVector(c, -1.5 * t3 + 2 * t2 + .5 * t).addScaledVector(d, .5 * t3 - .5 * t2); }
    this.sw.fill(fine, this.o.wf ? u => this.w * this.o.wf(u) : u => this.w * pow(1 - u, .55) * (.6 + min(u * 3, .5)) + .001, u => this.t * (1 - u * .8) + .0008, this.ref.copy(fwd).negate()); }
}
const ab = V(), ap = V();
function pushOut(p, c, pad = 0) {
  ab.subVectors(c.b, c.a); ap.subVectors(p, c.a); const t = clamp(ap.dot(ab) / ab.lengthSq()); ap.addScaledVector(ab, -t);
  const d = ap.length(), r = c.r + pad; if (d < r && d > 1e-5) p.addScaledVector(ap, (r - d) / d);
}
export class Skirt { // 도포 자락: 앞이 트인 원통형 천
  constructor(scene, anchor, mat, o = {}) {
    const { gap = .2, r0 = .143, r1 = .33, len = .78, pleat = 9, fold = .013, top = .066, z0 = .018, bk = .1 } = o, C = this.C = o.C || 58, R = this.R = o.R || 11, n = C * R; this.anchor = anchor; this.rest = []; this.p = []; this.q = [];
    const uv = new Float32Array(n * 2), idx = [];
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
      const v = r / (R - 1), u = c / (C - 1), a = lerp(o.a0 ?? gap, o.a1 ?? PI * 2 - gap, u), back = .5 - .5 * cos(a), rad = lerp(r0, r1 + back * bk, pow(v, .85)) + cos(u * PI * 2 * pleat) * fold * smooth(.05, .7, v);
      this.rest.push(V(sin(a) * rad, top - v * (len + back * .07), z0 * (1 - v) + cos(a) * rad * lerp(.76, .95, v))); this.p.push(V()); this.q.push(V());
      const k = r * C + c; uv[k * 2] = u; uv[k * 2 + 1] = v; if (r < R - 1 && c < C - 1) idx.push(k, k + C, k + 1, k + 1, k + C, k + C + 1);
    }
    const g = this.geo = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
    this.lv = []; this.lh = [];
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) { const k = r * C + c; this.lv.push(r ? this.rest[k].distanceTo(this.rest[k - C]) : 0); this.lh.push(c ? this.rest[k].distanceTo(this.rest[k - 1]) : 0); }
    this.closed = gap === 0; this.hold = o.hold || .022; this.mesh = mesh(g, mat, scene); this.mesh.frustumCulled = false; this.reset();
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
      a.lerp(tmp2, lerp(.3, this.hold, pow(v, .6)));
    }
    for (let it = 0; it < 3; it++) {
      for (let k = C; k < p.length; k++) {
        tmp.subVectors(p[k], p[k - C]); const l = tmp.length(); p[k].copy(p[k - C]).addScaledVector(tmp, lv[k] / l);
        if (k % C) { tmp.subVectors(p[k], p[k - 1]); const m = tmp.length(), e = (m - lh[k]) / m * .4; if (m > lh[k] * 1.12 || m < lh[k] * .5) { p[k].addScaledVector(tmp, -e); p[k - 1].addScaledVector(tmp, e); } }
      }
      for (let k = C; k < p.length; k++) { for (const c of caps) pushOut(p[k], c, .012); if (p[k].y < floorY + .03) p[k].y = floorY + .03; }
    }
  }
  draw() { const a = this.geo.attributes.position, p = this.p; if (this.closed) for (let r = 0; r < this.R; r++) p[r * this.C + this.C - 1].copy(p[r * this.C].lerp(p[r * this.C + this.C - 1], .5)); for (let i = 0; i < p.length; i++) a.setXYZ(i, p[i].x, p[i].y, p[i].z); a.needsUpdate = true; this.closed ? smoothNormals(this.geo, this.C) : this.geo.computeVertexNormals();
    if (this.closed) { const n = this.geo.attributes.normal; for (let i = 0; i < p.length; i++) { const k = .022; a.setXYZ(i, a.getX(i) - n.getX(i) * k, a.getY(i), a.getZ(i) - n.getZ(i) * k); } } // 속자락은 겉자락보다 안쪽에
  }
}

// 겉자락 위에 덧댄 짧은 자락: 겉자락의 움직임을 그대로 따라 살짝 띄운다
class Overlay {
  constructor(scene, skirt, mat, rows = 5, sub = 3) {
    this.k = skirt; this.sub = sub; const C = skirt.C, R = this.R = (rows - 1) * sub + 1, uv = [], idx = []; for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) { uv.push(c / (C - 1), r / (R - 1)); const k = r * C + c; if (r < R - 1 && c < C - 1) idx.push(k, k + C, k + 1, k + 1, k + C, k + C + 1); }
    const g = this.geo = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(R * C * 3), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); this.mesh = mesh(g, mat, scene); this.mesh.frustumCulled = false;
  }
  draw() {
    const { k, R, sub } = this, C = k.C, P = k.geo.attributes.position.array, N = k.geo.attributes.normal.array, o = this.geo.attributes.position.array;
    for (let r = 0; r < R; r++) { const i = min((r / sub) | 0, (R - 1) / sub - 1), t = r / sub - i, off = .009 + .01 * r / R; for (let c = 0; c < C; c++) { const a = (i * C + c) * 3, b = a + C * 3, q = (r * C + c) * 3; for (let e = 0; e < 3; e++) o[q + e] = lerp(P[a + e], P[b + e], t) + lerp(N[a + e], N[b + e], t) * off; } }
    this.geo.attributes.position.needsUpdate = true; this.geo.computeVertexNormals();
  }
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

// 관절을 따라 매 프레임 다시 훑는 옷감: 어깨·팔꿈치·무릎에 이음새가 없다
export class Limb {
  constructor(scene, mat, n, seg) { this.n = n; this.seg = seg; this.sw = new Sweep(n, seg); this.mesh = mesh(this.sw.geo, mat, scene); this.mesh.frustumCulled = false; this.curve = new THREE.CatmullRomCurve3([], false, 'centripetal'); this.g = V(0, -1, 0); this.last = null; }
  // up/side: 반지름(u), hang: 아래로 늘어지는 길이(u), back: 기본 처짐 방향
  fill(pts, rad, hang, back, ripple = 0) {
    this.curve.points = pts; const { n, seg } = this, P = this.sw.pos; let k = 0;
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1); this.curve.getPoint(u, LC); this.curve.getPoint(min(1, u + .02), LT); this.curve.getPoint(max(0, u - .02), LS); LT.sub(LS).normalize();
      const along = this.g.dot(LT); LH.copy(this.g).addScaledVector(LT, -along); const pm = LH.length(); LH.addScaledVector(back, .45); LH.addScaledVector(LT, -LH.dot(LT)).normalize(); if (i) LH.lerp(LP, .7).addScaledVector(LT, -LH.dot(LT)).normalize(); LP.copy(LH); LS.crossVectors(LH, LT);
      const r = rad(u), h = hang(u) * lerp(.62, 1, clamp(pm)), w = r * (1 - .22 * clamp(h * 4)) ;
      for (let j = 0; j <= seg; j++) { const a = j / seg * PI * 2, c = cos(a), q = sin(a), f = 1 + ripple * smooth(.55, 1, u) * cos(a * 7 + u * 5); const x = c * w * f, y = q > 0 ? pow(q, .8) * (r + h) * f : q * r; P[k++] = LC.x + LS.x * x + LH.x * y; P[k++] = LC.y + LS.y * x + LH.y * y; P[k++] = LC.z + LS.z * x + LH.z * y; }
    }
    this.sw.geo.attributes.position.needsUpdate = true; smoothNormals(this.sw.geo, seg + 1);
  }
}
const tint = new THREE.Color(), LP = V(), LC = V(), LT = V(), LS = V(), LH = V(), LB = V();
const table = t => u => { let i = 0; while (i < t.length - 2 && u > t[i + 1][0]) i++; return lerp(t[i][1], t[i + 1][1], smooth(0, 1, (u - t[i][0]) / (t[i + 1][0] - t[i][0]))); };
const ARM_R = table([[0, .035], [.2, .055], [.4, .053], [.6, .05], [.8, .052], [1, .058]]), ARM_H = u => pow(smooth(.5, 1, u), 1.25) * .23;

export class Hero {
  constructor(parent, mdl = loadModel(HEROINE)) {
    const scene = this.scene = new THREE.Group(), AT = this.AT = mdl.REST; parent.add(scene); this.mdl = mdl; // 옷감까지 모두 이 그룹 안에 있어 통째로 숨길 수 있다
    this.root = new THREE.Group(); scene.add(this.root); this.spinG = new THREE.Group(); this.root.add(this.spinG); this.spinG.position.y = AT.hips.y;
    this.bodyR = new Body(scene, this.spinG, mdl); this.J = this.bodyR.J; this.hipZ = AT.hips.z;
    this.cur = {}; for (const j of JOINTS) this.cur[j] = [...(REST[j] || Z)];
    this.dyn = []; this.chains = []; this.skirts = []; this.build(scene, AT, this.J);
    this.caps = { torso: { a: V(), b: V(), r: .13 }, legs: [0, 1, 2, 3].map(() => ({ a: V(), b: V(), r: .085 })) };
    this.hairCaps = [{ a: V(), b: V(), r: .115 }, { a: V(), b: V(), r: .05 }]; this.sway = { x: 0, z: 0, vx: 0, vz: 0, f: 0, s: 0, y: 0 }; this.idleT = 0;
    this.acc = 0; this.t = 0; this.blink = 2; this.fwd = V(); this.dyn.push(...this.chains.map(c => c.mesh), ...this.skirts.map(k => k.mesh)); if (this.panel) this.dyn.push(this.panel.mesh);
  }
  build(scene, AT, J) { // 재질, 의상, 무기, 흔들리는 파츠
    const hemU = this.hemU = { hA: { value: new THREE.Color() }, hB: { value: new THREE.Color() }, hP: { value: 1 }, tr: { value: new THREE.Color() }, tE: { value: embTex() }, tD: { value: damaskTex() } };
    const hem = `uniform vec3 hA,hB,tr;uniform float hP;uniform sampler2D tE,tD;`;
    const hemF = lo => `{float f=fb(vec2(vU.x*13.,vU.y*5.-uTime*.55));float e=smoothstep(${lo},1.05,vU.y+f*.24-.1);vec3 hc=mix(hB,hA,smoothstep(.72,1.,vU.y+f*.2-.1));outgoingLight+=hc*e*(.75+1.7*hP);}`;
    const dam = (a, b) => `diffuseColor.rgb*=1.+texture2D(tD,vU*vec2(${a}.,${b}.)).r*.34;`, edge = e => `{float b=max(${e},0.);diffuseColor.rgb=mix(diffuseColor.rgb,tr,b);}`;
    const fold = (e, k) => `{float q=${e};diffuseColor.rgb*=1.-${k}*1.5*smoothstep(.47,.54,q)+.22*smoothstep(.36,.27,q);}`; // 붓으로 그린 듯 경계가 또렷한 주름
    const dy = { side: THREE.DoubleSide, uniforms: hemU, fPars: hem }, M = this.M = {
      robe: toon(0x222, { rim: .24, shade: '.03,.05,.2', uniforms: { ...hemU, inC: { value: this.inC = new THREE.Color() } }, vPars: 'varying vec3 vR;', vBegin: 'vR=position;', fPars: hem + 'varying vec3 vR;uniform vec3 inC;', fColor: `{float y=vR.y-${(AT.neck.y - .15).toFixed(3)};if(y>.142)discard;if(vR.z>0.&&abs(vR.x)<y*.5)diffuseColor.rgb=inC*vec3(.42,.5,.82);else ${dam(5, 5)}
        float a=atan(vR.x,vR.z-.02),w=smoothstep(.2,.0,vR.y-${(AT.hips.y + .14).toFixed(3)});${fold("vn(vec2(a*9.,vR.y*7.))*.55*w+.32*w+.1*vn(vec2(a*20.,vR.y*9.))", '.3')}
        ${fold("vn(vec2(vR.x*26.+vR.y*30.*sign(vR.x),vR.y*9.))*smoothstep(.05,.12,abs(vR.x))*.82", '.2')}}` }), inner: toon(0xfff, { rim: .15, shade: '.02,.04,.14' }), trim: toon(0xfff, { rim: .4, metal: 1 }), sash: toon(0xfff, { rim: .3, uniforms: hemU, fPars: hem, fColor: 'diffuseColor.rgb=mix(diffuseColor.rgb,tr,texture2D(tD,vec2(vU.y*9.,vU.x*2.)).r*.5);' }),
      cloth: toon(0x222, { rim: .22, shade: '.03,.05,.2', ...dy, fColor: dam(9, 4) + fold("(.5-.5*cos(vU.x*56.55))*.34+vn(vec2(vU.x*52.,vU.y*2.4+3.))*.52*(1.-vU.y*.35)", '.3') + edge(`max(texture2D(tE,vec2(vU.x,1.-vU.y)).r*.85,max(step(.972,vU.y)*step(vU.y,.985),step(abs(abs(vU.x-.5)-.488),.0028)+step(abs(abs(vU.x-.5)-.478),.0012)))`), fOut: `${hemF('.76')}{float m=texture2D(tE,vec2(vU.x,1.-vU.y)).r;outgoingLight+=mix(tr,hA,.5)*m*smoothstep(.55,.95,vU.y)*(.25+.6*hP);}` }),
      under: toon(0x222, { rim: .15, shade: '.03,.05,.16', ...dy, fColor: 'if(abs(vU.x-.5)<mix(.42,.38,vU.y))discard;' + dam(8, 3) + fold('vn(vec2(vU.x*44.,vU.y*2.))*.85', '.24') + edge('step(.93,vU.y)*step(vU.y,.96)') }),
      collar: toon(0x222, { rim: .2, uniforms: hemU, fPars: hem, fColor: 'diffuseColor.rgb*=1.+texture2D(tD,vU*vec2(1.,7.)).r*.9;' }),
      sleeve: toon(0x222, { rim: .22, shade: '.03,.05,.2', ...dy, fColor: dam(4, 6) + fold("vn(vec2(sin(vU.x*6.2832)*2.2+vU.y*7.,vU.y*11.+cos(vU.x*6.2832)*1.6))*(.72+.3*exp(-pow((vU.y-.55)*7.,2.)))", '.26') + edge('max(step(.93,vU.y)*step(vU.y,.94),max(step(.985,vU.y),step(.94,vU.y)*step(vU.y,.985)*texture2D(tD,vU*vec2(5.,16.)).r))'), fOut: hemF('.84') }),
      mantle: toon(0x222, { rim: .3, ...dy, fColor: edge('max(max(step(.86,vU.y)*step(vU.y,.89),step(vU.y,.06)),texture2D(tD,vU*vec2(7.,1.1)+.1).r*step(.12,vU.y)*step(vU.y,.82)*.75)') }),
      panel: toon(0x222, { rim: .28, shade: '.03,.05,.16', ...dy, fColor: `float hm=.8+.17*pow(abs(cos(vU.x*21.99)),.7);if(vU.y>hm||abs(vU.x-.5)>.455)discard;` + dam(9, 2) + fold("(.5-.5*cos(vU.x*56.55))*.34+vn(vec2(vU.x*52.,vU.y))*.45", '.3') + edge('max(max(step(hm-.055,vU.y),step(hm-.12,vU.y)*step(vU.y,hm-.095)),max(step(.449,abs(vU.x-.5)),texture2D(tD,vU*vec2(10.,1.5)).r*step(.3,vU.y)*step(vU.y,hm-.16)*.8))') }),
      braid: toon(0x323b64, { rim: .2, shade: '.05,.07,.25', uniforms: hemU, fPars: hem, fColor: '{float s=abs(sin(vU.y*47.+(vU.x-.5)*3.));diffuseColor.rgb*=.45+.9*s;float b=step(.80,vU.y)*step(vU.y,.86);diffuseColor.rgb=mix(mix(diffuseColor.rgb,hB*.45,smoothstep(.5,1.,vU.y)*.7),vec3(.5,.56,.72),b);}' }),
      ribbon: toon(0xfff, { rim: .25, uniforms: hemU, fPars: hem, fColor: edge('step(abs(abs(vU.x*2.-floor(vU.x*2.)-.5)-.40),.03)'), fOut: hemF('.5') }),
      boot: toon(0x1b1a26, { rim: .35, gloss: .5 }), legs: toon(0x2a2b3d, { rim: .18, shade: '.02,.03,.1', uniforms: hemU, fPars: hem, fColor: '{float y=vU.y;vec3 bc=vec3(.012,.011,.021);if(y<.86)diffuseColor.rgb=bc;float t=step(.835,y)*step(y,.86)+step(.795,y)*step(y,.805)+step(.4,y)*step(y,.41);diffuseColor.rgb=mix(diffuseColor.rgb,tr*.8,t);}' }), gold: toon(0xd8ab58, { rim: .3, metal: 1 }), silver: toon(0x8794b4, { rim: .4, metal: 1 }), jade: toon(0x59d3a6, { rim: .8, emissive: 0x1f8f6c, ei: .45, gloss: 1.5 }), scab: toon(0x151a33, { rim: .6, gloss: .8 }), grip: toon(0x2b2233, { rim: .3 }),
      blade: new THREE.MeshStandardMaterial({ metalness: .55, roughness: .22, emissiveIntensity: .35 }),
    };
    this.body(); this.head();
    this.sword = new THREE.Group(); this.sword.position.set(.022, -.082, .036); J.wrR.add(this.sword); this.arms(this.sword);
    this.sheath = new THREE.Group(); this.sheath.position.set(.27, -.4, -.6); this.sheath.rotation.set(2.6, .1, 0, 'YXZ'); J.hips.add(this.sheath);
    const put = (g, m) => { g.rotateX(-PI / 2); mesh(g, m, this.sheath); };
    put(lathe([[.001, 0], [.02, .01], [.023, .2], [.026, .9], [.024, .95]], .6, 14), M.scab); for (const [y, l] of [[.0, .09], [.34, .035], [.62, .035], [.86, .09]]) put(lathe([[.001 + (y > 0) * .024, y - .002], [.0285, y + .006], [.0295, y + l * .5], [.0285, y + l - .006], [.024, y + l]], .62, 14), M.gold);
    this.hiltG = new THREE.Group(); this.sheath.add(this.hiltG); const d = this.hilt = new THREE.Group(); this.hiltG.add(d); d.position.z = -.9; this.arms(d); d.children[0].visible = false;
    // 물리 파츠
    const ch = this.chains, H = J.head;
    for (const s of [-1, 1]) ch.push(new Chain(scene, H, [s * .018, .19, -.1], 14, .8, .011, .0022, M.ribbon, { dir: [s * .5, -.6, -.8], stiff: .15, g: 10, air: 1.1, wf: u => .8 + u * .6 }));
    for (const s of [-1, 1]) ch.push(new Chain(scene, J.hips, [.02 + s * .026, .075, .128], 11, .6 + s * .05, .021, .003, M.ribbon, { dir: [s * .15, -1, .25], stiff: .55, g: 16, air: .7, wf: u => .8 + u * .45 }));
    ch.push(new Chain(scene, J.hips, [-.09, .055, .1], 8, .3, .004, .004, M.trim, { dir: [-.1, -1, .2], stiff: .3, wf: u => u < .5 ? .5 : u < .6 ? 3 : 2.6 + sin(u * 30) * .3 }));
    ch.push(this.tassel = new Chain(scene, this.hilt, [0, 0, -.15], 9, .26, .005, .005, M.sash, { stiff: .05, wf: u => u < .35 ? .4 : u < .45 ? 1.9 : 1.5 + u }));
    this.skirts = [new Skirt(scene, J.hips, M.cloth), new Skirt(scene, J.hips, M.under, { gap: 0, C: 41, R: 9, r0: .118, r1: .29, len: .66, pleat: 8, fold: .01, hold: .11 })];
    this.panel = new Overlay(scene, this.skirts[0], M.panel);
    ch.push(new Chain(scene, H, [.088, .045, .045], 11, .4, .0105, .0095, M.braid, { side: .078, dir: [.12, -1, .12], stiff: .4, g: 11, air: .5, wf: u => (u < .8 ? .72 + .28 * abs(sin(u * 47)) : u < .86 ? .95 : 1.25 * (1 - pow((u - .86) / .14, 1.6)) + .05) })); // 옆머리에 땋은 가닥
    for (const s of [-1, 1]) for (const k of [0, 1]) ch.push(new Chain(scene, H, [s * (.088 - k * .02), .205, -.078], 5, .075 + k * .035, .0042, .0042, M.silver, { dir: [0, -1, 0], stiff: .05, g: 12, air: .5, wf: u => u < .72 ? .3 + .35 * abs(sin(u * 26)) : 1.5 * sin(PI * min(1, (u - .72) / .28)) + .1 })); // 비녀 끝에 달린 떨잠
  }
  arms(g) { swordMeshes(g, this.M.blade, this.M.grip, this.M.gold); }
  body() {
    const { J, M, scene, bodyR: B, AT } = this, { geometry } = this.mdl, dyn = (m, n, seg) => { const l = new Limb(scene, m, n, seg); this.dyn.push(l.mesh); return l; };
    // 몸: 피부와 얼굴, 몸판, 바지와 장화
    B.face(); const robe = geometry('robe'), at = surfaceOf(robe, AT), N = AT.neck.y, W = AT.hips.y + .112; B.add(robe, M.robe, true, true); B.add(geometry('legs'), M.legs, true, true); B.add(geometry('shoes'), M.boot);
    const wear = (geo, m) => B.add(B.attach(geo, robe), m);
    // 허리띠: 넓은 비단띠 + 금선, 몸판을 따라 감긴다
    const ring = (y, w, t, off) => band(at, Array.from({ length: 25 }, (_, i) => [y, PI + i / 24 * PI * 2]), w, t, off, 64);
    wear(ring(W, .043, .007, .016), M.sash); for (const h of [0, PI]) wear(band(at, Array.from({ length: 121 }, (_, i) => [W + .004 + sin(i / 120 * PI * 2 * 22 + h) * .0062, PI + i / 120 * PI * 2]), .0046, .0046, .026 + (h ? .002 : 0), 240), M.trim); // 꼬임 끈 for (const s of [-1, 1]) wear(ring(W + s * .041, .0045, .0045, .023), M.gold);
    const P = at(W, 0, .025), buckle = new THREE.Group(); buckle.position.set(P.x, P.y - AT.spine.y, P.z - AT.spine.z); J.spine.add(buckle); mesh(new THREE.CylinderGeometry(.026, .029, .01, 24).rotateX(PI / 2), M.gold, buckle); mesh(new THREE.SphereGeometry(.016, 16, 10).scale(1, 1, .5), M.jade, buckle, [0, 0, .006]); mesh(new THREE.TorusGeometry(.016, .0065, 10, 20), M.jade, J.hips, [-.085, .045, .128]);
    // 옷깃: 안쪽 흰 깃 → 겉깃 → 금선, 왼쪽이 위로 여며짐
    const col = (s, m, w, t, off, dy, da, cut = 9) => wear(band(at, [[.018, PI], [.014, 2.3], [-.002, 1.5], [-.035, .8], [-.09, .42], [-.15, .1], [-.21, -.22], [-.265, -.55], [-.3, -.85]].slice(0, min(cut, 8)).map(([y, a]) => [N + y + dy, (a + da) * s]), w, t, off, 40, cut < 8 ? .95 : 0), m);
    [-1, 1].forEach((s, i) => { const o = i * .005; col(s, M.inner, .015, .003, .006 + o, .012, -.1, 6 + i); col(s, M.collar, .024, .0035, .009 + o, -.011, .06); col(s, M.trim, .0026, .003, .013 + o, .008, .0); col(s, M.trim, .0026, .003, .013 + o, -.031, .15); });
    // 운견
    M.mantle2 = M.mantle.clone(); M.mantle2.onBeforeCompile = M.mantle.onBeforeCompile; M.mantle2.customProgramCacheKey = M.mantle.customProgramCacheKey; M.mantle2.userData = {}; M.mantle2.color = M.mantle.color.clone();
    const [mg, ml] = mantle(); this.mantleG = new THREE.Group(); this.mantleG.position.set(0, N - AT.chest.y - .256, AT.neck.z - AT.chest.z + .012); this.mantleG.scale.set(.9, 1, 1.06); J.chest.add(this.mantleG); mesh(mg, M.mantle, this.mantleG); const c = V(0, .2, 0); mesh(new Sweep(ml.length, 6).fill(ml, () => .0042, () => .0042, i => LB.subVectors(ml[i], c).normalize()).geo, M.trim, this.mantleG);
    const [ug, ul] = mantle(.62, .011); mesh(ug, M.mantle2, this.mantleG); mesh(new Sweep(ul.length, 6).fill(ul, () => .0034, () => .0034, i => LB.subVectors(ul[i], c).normalize()).geo, M.trim, this.mantleG); // 윗단
    for (const [k, dip] of [[4, .014]]) { const e = ul[k], pts = Array.from({ length: 13 }, (_, i) => { const t = i / 6 - 1; return V(e.x * t, e.y + .002 - dip * (1 - t * t), e.z + .004 + .012 * (1 - t * t)); }); mesh(new Sweep(13, 6).fill(pts, u => .0022 + .0014 * abs(sin(u * 37)), () => .0026, V(0, 0, 1)).geo, M.silver, this.mantleG); { const g = new THREE.Group(); g.position.copy(pts[6]); g.position.z += .004; this.mantleG.add(g); mesh(new THREE.CylinderGeometry(.0135, .0155, .006, 20).rotateX(PI / 2), M.gold, g); mesh(new THREE.SphereGeometry(.0095, 14, 10).scale(1, 1, .6), M.jade, g, [0, 0, .003]); } } // 여밈 사슬과 옥 단추
    this.plates = []; this.arm = {};
    for (const [s, x] of [['R', -1], ['L', 1]]) {
      this.arm[s] = dyn(M.sleeve, 30, 30);
      const br = new THREE.Group(); br.position.set(0, .03, 0); br.scale.set(.74, .92, .74); br.rotation.x = -.08; J['el' + s].add(br); mesh(lathe([[.027, -.262], [.034, -.25], [.036, -.19], [.041, -.1], [.036, -.08]], 1, 18), M.boot, br); for (const y of [-.25, -.2, -.105]) mesh(lathe([[.03, y - .005], [.0385 + (y > -.15) * .004, y], [.03, y + .005]], 1, 18), M.trim, br); // 손목 보호대
      const pl = new THREE.Group(); pl.scale.setScalar(.88); J['sh' + s].add(pl); this.plates.push(pl); // 견갑: 겹친 용린
      for (let i = 0; i < 4; i++) { const g = new THREE.SphereGeometry(.1 - i * .005, 24, 10, 0, PI * 2, 0, 1.12); g.scale(1, .8, 1.02); const q = new THREE.Group(); pl.add(q); q.position.set(x * (.0 + i * .014), .012 - i * .042, 0); q.rotation.z = -x * (.2 + i * .24); mesh(g, M.plate ||= Object.assign(toon(0x7d1a28, { rim: .55, gloss: .7, shade: '.06,.0,.05', side: THREE.DoubleSide })), q); const y = cos(1.12) * .8 * (.1 - i * .005), R = sin(1.12) * (.1 - i * .005); const t = new THREE.TorusGeometry(R, .0042, 8, 32).rotateX(PI / 2); mesh(t, M.gold, q, [0, y, 0]); }
      mesh(new THREE.SphereGeometry(.02, 14, 10), M.jade, pl, [x * .03, .088, .02]);
    }
    M.mantle.polygonOffset = true; M.mantle.polygonOffsetFactor = -3; M.mantle.polygonOffsetUnits = -60; // 몸판이 덧옷 위로 비치지 않게
    this.dyn.push(...B.meshes);
  }
  head() { // 반묶음 머리 장식: 연꽃 관과 비녀
    const { M } = this, H = new THREE.Group(); H.position.set(0, .186, -.07); H.rotation.x = -.42; this.J.head.add(H); mesh(crownGeo(), M.silver, H).scale.setScalar(1.05);
    const pin = lathe([[.0012, -.1], [.0042, -.09], [.0042, .08], [.009, .088], [.0035, .098], [.007, .108], [.001, .122]], 1, 10); pin.rotateZ(PI / 2); mesh(pin, M.gold, H, [0, .02, 0]); mesh(new THREE.SphereGeometry(.0085, 12, 8), M.jade, H, [0, .046, .02]);
  }
  setGear(w, a) {
    const M = this.M; for (const k of ['robe', 'cloth', 'sleeve']) M[k].color.set(a.robe); M.under.color.set(a.under); M.mantle.color.set(a.mantle); M.mantle2.color.set(a.sash); M.panel.color.set(a.mantle).lerp(tint.set(a.robe), .25); this.bodyR.hairU.tip.value.set(a.hem2).lerp(tint.set(a.hem), .35).multiplyScalar(1.1); M.collar.color.set(a.mantle); M.inner.color.set(a.inner); M.trim.color.set(a.trim); M.sash.color.set(a.sash); M.ribbon.color.set(a.sash);
    M.legs.color.set(a.pants); this.inC.set(a.inner); this.hemU.tr.value.set(a.trim); this.hemU.hA.value.set(a.hem); this.hemU.hB.value.set(a.hem2); this.plates.forEach(p => p.visible = a.plate); this.mantleG.visible = !a.plate;
    M.blade.color.set(w.blade); M.blade.emissive.set(w.mid);
  }
  setArmed(v) { if (this.armed === v) return; this.armed = v; this.sword.visible = v; this.hiltG.visible = !v; this.bodyR.pose('R', v ? [1, 1, 1, 1] : [.16, .22, .28, .34], v ? 1 : .25); this.bodyR.pose('L', v ? [0, 0, 1, 1] : [.16, .22, .28, .34], v ? 1 : .25); this.tassel.anchor = v ? this.sword : this.hilt; this.tassel.reset(); }
  shift(d, k) { if (!d.lengthSq()) return; for (const c of [...this.skirts, ...this.chains]) for (let i = 0; i < c.p.length; i++) { c.p[i].addScaledVector(d, k); c.q[i].addScaledVector(d, k); } for (const x of this.bodyR.sp || []) { x.a.addScaledVector(d, k); x.b.addScaledVector(d, k); } }
  resetPhysics() { this.root.updateMatrixWorld(true); this.skirts.forEach(k => k.reset()); this.chains.forEach(c => c.reset()); this.bodyR.resetHair(); }
  express(dt, s) { // 표정: 깜빡임 / 전투 / 기합 / 피격
    this.blink -= dt; if (this.blink < -.16) this.blink = 1.8 + Math.random() * 3.2; const c = s.clip, b = this.blink;
    const w = s.mode === 'dead' ? { close: 1, browSad: .5 } : s.mode === 'hurt' ? { close: .6, browSad: .7, browAngry: .4, mouthE: .55 } : c && s.clipT < c.dur * .6 && (c === CLIPS.a3 || c === CLIPS.a5 || c.shout || c.cast && !c.calm) ? { browAngry: 1, eyeAngry: .6, mouthA: .5 } : s.armed || c ? { browAngry: .85, eyeAngry: .5, frown: .35 } : { smile: .35, eyeAngry: .12 };
    if (b < 0) w.close = 1; this.bodyR.express(w, dt);
  }
  skinCloth(dt) {
    const J = this.J;
    for (const [s, x] of [['R', -1], ['L', 1]]) {
      const A = this.arm[s], sh = J['sh' + s], el = J['el' + s], wr = J['wr' + s], p = A.pts ||= Array.from({ length: 6 }, () => V());
      J['cl' + s].localToWorld(p[0].set(x * .045, .012, 0)); sh.localToWorld(p[1].set(0, .004, 0)); sh.localToWorld(p[2].set(0, -.11, 0)); el.localToWorld(p[3].set(0, 0, 0)); el.localToWorld(p[4].set(0, -.105, 0)); wr.localToWorld(p[5].set(0, .004, 0));
      { const b = clamp((.75 - LB.subVectors(p[3], p[2]).normalize().dot(LC.subVectors(p[4], p[3]).normalize())) * 1.1, 0, .75); if (b > 0) { LB.addVectors(p[2], p[4]).multiplyScalar(.5); p[3].lerp(LB, b * .5); } } // 많이 굽힌 팔꿈치는 둥글게
      if (A.last && dt > 0) { LB.subVectors(p[5], A.last).multiplyScalar(-.16 / dt); if (LB.length() > 1.7) LB.setLength(1.7); LB.y -= 1; A.g.lerp(LB, 1 - Math.exp(-9 * dt)); } (A.last ||= V()).copy(p[5]); // 소매는 손목 움직임보다 늦게 따라온다
      A.fill(p, ARM_R, ARM_H, LB.set(0, 0, -1).transformDirection(el.matrixWorld), .045);
    }
  }
  // 이동에 무게를 싣는다: 출발·급정지·방향 전환 쏠림, 발 딛기, 대기 중 잔동작
  living(o, s, dt) {
    const w = this.sway; if (dt <= 0) return; const vf = s.speed, turn = Math.atan2(sin(s.yaw - w.y), cos(s.yaw - w.y)) / dt; w.y = s.yaw;
    const af = clamp((vf - w.f) / dt, -34, 34); w.f = vf; const tx = s.mode === 'ground' ? clamp(af * .011, -.34, .3) : 0, tz = s.mode === 'ground' ? clamp(-turn * vf * .006, -.26, .26) : 0; // 스프링이라 멈춘 뒤 살짝 되돌아온다
    for (const [p, v, t] of [['x', 'vx', tx], ['z', 'vz', tz]]) { w[v] += ((t - w[p]) * 130 - w[v] * 13) * dt; w[p] += w[v] * dt; }
    const add = (j, x, y = 0, z = 0) => { const a = o[j] || REST[j] || Z; o[j] = [a[0] + x, a[1] + y, a[2] + z]; }, stop = max(0, -w.x);
    add('hips', w.x * .35, 0, w.z * .5); add('spine', w.x * .5, 0, w.z * .4); add('chest', w.x * .25, 0, w.z * .2); add('head', -w.x * .7, clamp(turn * .03, -.35, .35), -w.z * .6); add('shR', -w.x * .5, 0, -stop * .9); add('shL', -w.x * .5, 0, stop * .9);
    if (s.mode !== 'ground') return; const still = 1 - smooth(.1, 1.2, vf);
    if (stop > .02 && vf < 4) { add('hpR', -stop * 1.6); add('knR', stop * 1.2); add('hpL', stop * .8); add('knL', stop * 1.6); add('off', 0, -stop * .16, -stop * .1); } // 미끄러지듯 버티며 멈춤
    if (still > .01 && s.ground) { // 발마다 땅 높이를 재서 경사·돌계단에 맞춰 딛는다
      const d = ['R', 'L'].map(q => { this.J['an' + q].getWorldPosition(tmp); return clamp(s.ground(tmp.x, tmp.z) - s.pos.y, -.16, .2); }), lo = min(d[0], d[1], 0); this.drop = damp(this.drop || 0, lo * still, 10, dt); add('off', 0, this.drop);
      ['R', 'L'].forEach((q, i) => { const k = 2 * Math.acos(clamp(1 - max(0, d[i] - lo) / .84)) * still; add('hp' + q, -k * .5); add('kn' + q, k); add('an' + q, -k * .5); });
    } else this.drop = damp(this.drop || 0, 0, 10, dt);
    this.idleT = still > .9 && !s.armed ? this.idleT + dt : 0; const c = this.idleT % 17, e = (a, b) => smooth(a, a + .7, c) * (1 - smooth(b - .7, b, c)); // 숨 고르기 → 소매 살피기 → 먼 곳 보기
    const look = e(5, 8.6), far = e(11, 14.6), mix = (j, v, k) => { const a = o[j] || REST[j] || Z; o[j] = a.map((x, i) => lerp(x, v[i], k)); };
    if (look > 0) { mix('shR', [-.75, .25, -.12], look); mix('elR', [-1.55, 0, .35], look); mix('wrR', [-.1, 0, .2], look); mix('head', [.26, -.22, .05], look); mix('spine', [.04, -.05, 0], look); }
    if (far > 0) { mix('head', [-.1, -.6, .03], far); mix('chest', [-.03, -.18, 0], far); mix('hips', [0, -.08, -.035], far); add('hpL', 0, 0, .05 * far); }
  }
  // s: {pos,yaw,mode,speed,phase,vy,armed,glide,clip,clipT,flip,lean,power}
  update(dt, s) {
    this.t += dt; const J = this.J, cur = this.cur, k = s.clip ? 34 : s.mode === 'dash' ? 26 : 13 + 21 * (this.keen || 0); // keen: 전용 달리기는 자세를 바짝 따라간다
   
    const tgt = s.clip && !s.clip.keys[0][1].fr ? sampleClip(s.clip, s.clipT) : locomotion(s, this.t, this.stand);
    if (!s.clip) this.living(tgt, s, dt);
    for (const j of JOINTS) { const a = cur[j], b = tgt[j] || REST[j] || Z, q = k * (LAG[j] || 1); for (let i = 0; i < 3; i++) a[i] = damp(a[i], b[i], q, dt); if (j !== 'off') J[j].rotation.set(a[0], a[1], a[2]); }
    J.hips.position.set(cur.off[0], cur.off[1], cur.off[2] + this.hipZ);
    for (const [q, x] of [['R', -1], ['L', 1]]) { const up = clamp((-cos(cur['sh' + q][0]) * cos(cur['sh' + q][2]) + .75) * .5, 0, .8); J['cl' + q].rotation.z = damp(J['cl' + q].rotation.z, x * up * .42, 16, dt); } // 팔을 들면 어깨도 따라 올라간다
    this.limbs?.(s, dt); // 손발의 자리로 푸는 동작(홍연)
    let spin = 0; if (s.clip?.spin) spin = smooth(0, 1, (s.clipT - s.clip.spin[0]) / (s.clip.spin[1] - s.clip.spin[0])) * s.clip.spin[2];
    this.spinG.rotation.set(s.flip || 0, spin, s.lean || 0, 'YXZ'); this.root.position.copy(s.pos); this.root.rotation.y = s.yaw;
    this.hemU.hP.value = damp(this.hemU.hP.value, s.power, 6, dt); this.M.blade.emissiveIntensity = .3 + this.hemU.hP.value * .9;
    this.root.updateMatrixWorld(true); this.fwd.set(sin(s.yaw + spin), 0, cos(s.yaw + spin));
    const { torso, legs } = this.caps; J.hips.getWorldPosition(torso.a); J.neck.getWorldPosition(torso.b); torso.a.y += .05;
    ['R', 'L'].forEach((q, i) => { J['hp' + q].getWorldPosition(legs[i * 2].a); J['kn' + q].getWorldPosition(legs[i * 2].b); legs[i * 2 + 1].a.copy(legs[i * 2].b); J['an' + q].getWorldPosition(legs[i * 2 + 1].b); legs[i * 2 + 1].r = .075; });
    const [c0, c1] = this.hairCaps; J.spine.getWorldPosition(c0.a); J.upper.getWorldPosition(c0.b); c1.a.copy(c0.b); J.neck.getWorldPosition(c1.b);
    this.acc = min(this.acc + dt, .05); const h = 1 / 60, wind = { x: 2.6, z: 1.4 };
    // 한 프레임에 여러 단계를 계산할 때는 그동안의 이동을 단계마다 나눠 준다 (느린 화면에서 머리와 옷이 앞으로 튀지 않게)
    const n = Math.floor(this.acc / h + 1e-6), D = this.carry ||= V(), from = this.from ||= s.pos.clone(); if (n) { D.subVectors(s.pos, from).divideScalar(n); from.copy(s.pos); if (n > 1 && D.lengthSq() < 1) this.shift(D, n - 1); else D.set(0, 0, 0); }
    for (let i = 0; i < n; i++) { this.acc -= h; if (i) this.shift(D, -1); for (const k of this.skirts) k.step(h, this.t, legs, wind, s.floor); for (const c of this.chains) c.step(h, this.t, [torso], wind); this.bodyR.stepHair(h, this.t, this.hairCaps, pushOut, legs); }
    this.skinCloth(dt); this.express(dt, s); for (const k of this.skirts) k.draw(); this.panel?.draw(); for (const c of this.chains) c.draw(this.fwd);
  }
  bladePoints(a, b) { this.sword.localToWorld(a.set(0, 0, .15)); this.sword.localToWorld(b.set(0, 0, .98)); }
}
