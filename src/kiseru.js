// 홍연의 동작. 관절 각도가 아니라 손과 발의 자리, 장죽이 향하는 쪽을 정하고 관절은 거꾸로 푼다(IK)
// 각도: az 0 = 정면, + = 왼쪽 / el + = 위. 손은 어깨에서 본 [az, el, 팔 길이 비율]
import * as THREE from 'three';
import { V, sin, cos, PI, min, max, abs, pow, clamp, lerp, smooth } from './util.js';

/* h 골반 이동[좌우, 높이, 앞뒤] · hr 골반 회전[숙임, 돌림, 기울임] · s 척추 회전 합 · l 시선[돌림, 숙임, 갸웃]
 * R/L 손 · Rd 장죽 방향[az, el] · Rp/Lp 팔꿈치가 향하는 쪽 · Lw 왼손목[꺾임, 비틀기, 옆꺾임] · fr/fl 발[좌우, 앞뒤, 돌림, 들기, 뒤꿈치] · up 몸 전체 띄우기 · m 1이면 물부리가 입술에 닿게 손을 옮긴다 */
const BASE = { h: [0, 0, 0], hr: [0, 0, 0], s: [0, 0, 0], l: [0, 0, 0], R: [-.5, -.7, .8], Rd: [-.4, .5], Rp: [-.7, -1, -.4], L: [.9, -.95, .9], Lp: [.7, -1, -.5], Lw: [-.15, 0, 0], fr: [-.10, .05, -.2, 0, 0], fl: [.11, -.06, .3, 0, 0], up: [0], m: [0] };
export const P = o => ({ ...BASE, ...o });
// 물부리를 입술에 대고 한 모금
const sip = { m: [1], h: [.03, -.01, -.05], hr: [0, .15, .07], s: [-.10, -.05, -.10], l: [-.12, .10, -.10], R: [-.30, .19, .80], Rd: [-.80, -.12], Rp: [-1, -.9, .1], L: [.75, -.75, .72], Lp: [1, -.7, -.5], Lw: [-.5, 0, .1], fr: [-.12, .14, -.3, 0, 0], fl: [.10, -.08, .35, 0, 0] };
const K = {
  // 1타: 왼쪽 허리에서 뽑아 오른쪽 바깥으로 털어 낸다
  a1w: P({ h: [.06, -.08, -.10], hr: [.04, .62, -.07], s: [.16, .66, .08], l: [0, .05, .05], R: [.75, -.42, .74], Rd: [1.75, -.25], Rp: [-.9, -.5, .3], L: [1.5, -.55, .8], fr: [-.10, .20, 0, .07, .3], fl: [.13, -.16, .6, 0, 0] }),
  a1h: P({ h: [-.07, -.08, .15], hr: [.20, -.50, .10], s: [.20, -.68, -.16], l: [-.10, .02, -.10], R: [-1.05, .02, .97], Rd: [-1.45, .10], Rp: [-.3, -1, -.6], L: [2.25, -.30, .93], Lw: [-.5, 0, .2], fr: [-.10, .34, -.25, 0, 0], fl: [.16, -.25, .75, 0, .85] }),
  a1e: P({ h: [-.07, -.08, .15], hr: [.17, -.64, .11], s: [.16, -.78, -.20], l: [-.05, .02, -.12], R: [-1.45, .14, .95], Rd: [-1.80, .30], Rp: [-.3, -1, -.6], L: [2.05, -.42, .92], Lw: [-.65, 0, .25], fr: [-.10, .34, -.25, 0, 0], fl: [.16, -.25, .75, 0, .85] }),
  // 2타: 뒤로 돌려 감은 장죽을 낮게 되받아 친다
  a2w: P({ h: [-.05, -.10, -.02], hr: [.06, -.55, .05], s: [.12, -.70, -.10], l: [0, .04, -.06], R: [-1.75, .25, .88], Rd: [-2.7, .30], Rp: [-.4, -1, -.7], L: [.35, -.30, .72], fr: [-.12, .10, -.5, 0, 0], fl: [.12, .16, .1, .08, .3] }),
  a2h: P({ h: [.05, -.10, .13], hr: [.12, .40, -.08], s: [.16, .50, .13], l: [.05, .06, .08], R: [.02, -.16, .96], Rd: [.75, .02], Rp: [-1, -.5, 0], L: [2.0, .10, .92], Lw: [-.45, 0, .1], fr: [-.17, -.27, -.8, 0, .85], fl: [.11, .35, .25, 0, 0] }),
  a2e: P({ h: [.06, -.11, .13], hr: [.12, .52, -.09], s: [.17, .58, .16], l: [0, .05, .10], R: [.28, -.10, .90], Rd: [1.55, .20], Rp: [-1, -.4, .1], L: [2.2, .22, .92], Lw: [-.6, 0, .1], fr: [-.17, -.27, -.8, 0, .85], fl: [.11, .35, .25, 0, 0] }),
  // 3타: 머리 위에서 한 바퀴 감아 대통으로 내려찍는다
  a3w: P({ h: [0, .04, -.08], hr: [-.12, -.20, 0], s: [-.34, -.25, -.05], l: [0, .15, 0], R: [-.55, 1.15, .93], Rd: [-2.9, .15], Rp: [-1, .1, -.3], L: [.55, .75, .85], Lp: [1, -.2, -.2], Lw: [-.4, 0, 0], fr: [-.11, .18, -.1, .24, .7], fl: [.10, -.10, .3, 0, .85], up: [.12] }),
  a3h: P({ h: [0, -.15, .11], hr: [.30, .28, 0], s: [.42, .22, .04], l: [0, .12, .03], R: [-.05, -.42, .97], Rd: [.05, -.50], Rp: [-1, -.3, .2], L: [2.55, .42, .95], Lw: [-.5, 0, .1], fr: [-.10, .42, -.1, 0, 0], fl: [.15, -.28, .6, 0, 1.0] }),
  a3e: P({ h: [0, -.13, .10], hr: [.26, .24, 0], s: [.34, .20, .06], l: [0, .05, .08], R: [-.10, -.46, .95], Rd: [0, -.36], Rp: [-1, -.3, .2], L: [2.45, .25, .93], Lw: [-.75, 0, .1], fr: [-.10, .42, -.1, 0, 0], fl: [.15, -.28, .6, 0, 1.0] }),
  // 4타: 한 발로 서서 도는 회전, 소매와 옷자락이 원을 그린다
  a4w: P({ h: [.03, -.12, 0], hr: [.10, .45, 0], s: [.12, .55, .10], l: [.2, .05, 0], R: [.60, -.30, .80], Rd: [1.5, .10], Rp: [-1, -.4, .2], L: [.95, -.15, .85], fr: [-.12, .20, .2, 0, 0], fl: [.14, -.16, .5, 0, .4] }),
  a4m: P({ h: [.06, .06, 0], hr: [.06, 0, .14], s: [-.06, -.18, -.20], l: [.25, -.05, .05], R: [-1.40, .12, .97], Rd: [-1.75, .20], Rp: [-.2, -1, -.4], L: [1.45, .42, .96], Lp: [.4, -1, -.3], Lw: [-.4, 0, .2], fr: [-.16, .10, -.6, .36, 1.1], fl: [.04, .02, .2, 0, .75], up: [.02] }),
  a4h: P({ h: [-.03, -.17, .08], hr: [.12, -.35, .06], s: [.20, -.45, -.14], l: [.05, .06, -.08], R: [-1.15, -.18, .96], Rd: [-1.75, -.12], Rp: [-.3, -1, -.5], L: [1.75, .30, .95], Lw: [-.6, 0, .1], fr: [-.16, .36, -.3, 0, 0], fl: [.18, -.34, .8, 0, .8] }),
  // 5타: 허리를 틀어 당겼다가 온몸으로 찌른다
  a5w: P({ h: [.02, -.20, -.20], hr: [.02, -.65, .04], s: [.10, -.65, -.08], l: [0, .04, -.08], R: [-2.1, -.42, .62], Rd: [-.10, .18], Rp: [-.6, -.3, -1], L: [.10, .06, .93], Lp: [1, -.8, 0], Lw: [-.9, 0, 0], fr: [-.16, -.26, -1.0, 0, 0], fl: [.08, .32, .1, 0, 0] }),
  a5h: P({ h: [0, -.18, .18], hr: [.26, .42, 0], s: [.26, .48, .05], l: [0, .02, .06], R: [-.02, -.10, .985], Rd: [.02, .20], Rp: [-1, -.7, 0], L: [2.75, .30, .97], Lp: [.3, -1, -.4], Lw: [-.4, 0, .1], fr: [-.08, .58, 0, 0, 0], fl: [.15, -.40, .7, 0, 1.0] }),
  a5e: P({ h: [0, -.16, .16], hr: [.22, .38, 0], s: [.20, .42, .07], l: [0, 0, .10], R: [-.05, -.06, .96], Rd: [.02, .34], Rp: [-1, -.7, 0], L: [2.6, .16, .95], Lp: [.3, -1, -.4], Lw: [-.7, 0, .1], fr: [-.08, .58, 0, 0, 0], fl: [.15, -.40, .7, 0, 1.0] }),
  // 홍연파: 한 모금 머금고, 소매로 연기를 밀어 보낸다
  e0: P({ ...sip, Rd: [-1.25, -.06], R: [-.55, .16, .80] }), e1: P({ ...sip, Rd: [-1.30, .02], R: [-.60, .18, .80], h: [.03, -.06, -.16], hr: [-.04, .46, .08], s: [-.34, .34, -.10], l: [-.08, .12, -.12], L: [.85, -.35, .46], fl: [.12, -.18, .5, 0, 0] }),
  e2: P({ h: [0, -.11, .17], hr: [.20, -.42, -.04], s: [.22, -.46, .10], l: [.02, .04, .08], R: [-2.05, .10, .95], Rd: [-2.35, .42], Rp: [-.3, -1, -.5], L: [.04, .14, .992], Lp: [1, -.6, 0], Lw: [-1.25, 0, .1], fr: [-.16, -.25, -.8, 0, .9], fl: [.08, .40, .1, 0, 0] }),
  e3: P({ h: [0, -.13, .19], hr: [.14, .30, -.05], s: [.12, .06, .14], l: [.02, 0, .13], R: [-1.55, -.10, .93], Rd: [-1.9, .55], Rp: [-.3, -1, -.5], L: [.30, .20, .92], Lp: [1, -.6, 0], Lw: [-.35, 0, .2], fr: [-.16, -.25, -.8, 0, .85], fl: [.08, .40, .1, 0, 0] }),
  // 밀어낸 힘으로 허리가 마저 돌고, 장죽이 머리 위를 지나 앞으로 넘어온다
  e4: P({ h: [0, -.09, .11], hr: [.12, .34, -.05], s: [.10, .44, .14], l: [.05, 0, .12], R: [-1.25, .42, .95], Rd: [-.75, .95], Rp: [-.7, -1, -.3], L: [1.40, .25, .94], Lp: [.8, -.8, -.3], Lw: [-.5, 0, .2], fr: [-.16, -.25, -.8, 0, .85], fl: [.08, .40, .1, 0, 0] }),
  // 만개홍련: 머금고, 돌며 떠올라, 무릎을 낮춰 대통을 두드리면 연꽃이 핀다
  q1: P({ h: [.06, .02, 0], hr: [-.05, 0, .12], s: [-.24, -.20, -.20], l: [.10, -.22, .10], R: [-1.62, .30, .96], Rd: [-1.65, .92], Rp: [-1, -.5, -.3], L: [1.35, .55, .96], Lp: [.5, -1, -.3], Lw: [-.5, 0, .3], fr: [-.12, -.16, -.7, .03, 1.1], fl: [.06, .10, .2, 0, .9], up: [.42] }),
  q2: P({ h: [0, .05, -.03], hr: [-.12, -.25, 0], s: [-.36, -.28, 0], l: [0, .28, 0], R: [-.45, 1.22, .94], Rd: [-2.7, .45], Rp: [-1, .1, -.3], L: [1.35, .10, .94], Lw: [-.4, 0, .1], fr: [-.10, .16, 0, .32, .9], fl: [.12, -.20, .3, .10, 1.2], up: [.50] }),
  q3: P({ h: [0, -.28, .12], hr: [.26, .22, 0], s: [.36, .30, .05], l: [.78, -.04, .06], R: [-.12, -.58, .97], Rd: [.02, -.42], Rp: [-1, -.4, .2], L: [2.45, .30, .96], Lw: [-.45, 0, .1], fr: [-.12, .40, -.2, 0, 0], fl: [.13, -.30, .5, 0, 1.1] }),
  q4: P({ h: [-.05, -.03, 0], hr: [0, .10, -.10], s: [-.08, .10, .16], l: [.95, -.06, .14], R: [-1.15, -.20, .80], Rd: [-1.5, 1.05], Rp: [-1, -.8, -.4], L: [1.2, -.10, .84], Lp: [1, -.6, -.4], Lw: [-.7, 0, .3], fr: [-.10, .02, -.4, 0, 0], fl: [.10, .22, .4, 0, .55] }),
};
for (const k in K) if (/^a\d[hem]$/.test(k)) { const p = K[k]; p.s = p.s.map((x, i) => x * [1.25, 1.12, 1.7][i]); p.hr = p.hr.map((x, i) => x * [1.2, 1.1, 1.6][i]); } // 친 순간의 허리선을 크게
// 대기: 한 팔로 팔꿈치를 받치고 장죽을 든다 / 겨눔: 소매를 앞에 두고 장죽을 낮춘다
const IDLE = P({ h: [-.112, -.034, -.005], hr: [0, -.30, -.29], s: [-.07, .14, .46], l: [.06, .03, .06], R: [-.30, -.30, .60], Rd: [-.95, .62], Rp: [-.75, -1, -.15], L: [-.30, -.72, .70], Lp: [1, -.55, -.1], Lw: [-.05, .4, 0], fr: [-.075, -.02, -.35, 0, 0], fl: [.12, .27, .30, 0, .06] });
const GUARD = P({ h: [0, -.07, -.03], hr: [.05, -.42, 0], s: [.05, -.22, .03], l: [0, .04, -.04], R: [-1.55, -.62, .90], Rd: [-.55, -.10], Rp: [-.8, -.6, -.7], L: [.20, -.22, .74], Lp: [1, -.7, 0], Lw: [-.75, 0, .1], fr: [-.13, -.17, -.8, 0, .1], fl: [.09, .22, .15, 0, 0] });
function stance(s, t, look) {
  const a = s.armed ? GUARD : IDLE, b = sin(t * 1.7), d = sin(t * .62), o = {}; for (const k in a) o[k] = [...a[k]]; o.h[1] += b * .005; o.h[0] += d * .014; o.s[0] -= b * .024; o.s[1] += sin(t * .47) * .07; o.s[2] += d * .045; o.hr[2] -= d * .03; o.R[1] += b * .045; o.L[1] += b * .035; o.Rd[1] += sin(t * 1.7 - .9) * .05; o.l[0] += look + sin(t * .41) * .06; o.l[2] += d * .02;
  if (!s.armed) { const c = t % 9, e = smooth(1.6, 2.5, c) * (1 - smooth(4.2, 5.2, c)), f = smooth(5.0, 5.6, c) * (1 - smooth(7.4, 8.2, c)); s.exhale = c > 5.2 && c < 6.9; o.l[0] += f * .30; o.l[1] -= f * .22; o.l[2] += f * .14; o.s[0] -= f * .09; o.s[1] += f * .10; o.Rd[1] += f * .30; o.R[0] -= f * .55; o.R[2] += f * .14; if (e > 0) for (const k of ['R', 'Rd', 'Rp', 'l', 's', 'm']) o[k] = o[k].map((x, i) => lerp(x, sip[k][i], e)); } // 가끔 한 모금
  return o;
}
function stride(s, base) { // 달릴 때 팔: 장죽은 뒤로 눕혀 들고 왼팔만 흔든다. 두 팔을 조금 옆으로 벌려, 처진 소매가 손과 손목을 지나지 않게 한다. 담뱃대는 뒤끝을 바깥 아래로 내려 소매 앞을 지난다
  if (!s.armed) { const e = smooth(.2, 1.5, s.speed), d = (n, v) => base[n].map((x, i) => lerp(x, v[i], e)); base = { ...base, h: d('h', [-.075, -.022, -.005]), hr: d('hr', [0, -.26, -.15]), s: d('s', [-.07, .12, .25]) }; } // 대기의 짝다리는 달릴 때 풀어, 겉치마가 다리에 걸리지 않게 한다
  const k = smooth(3.0, 5.0, s.speed), u = s.phase, c = cos(u - .25); return { ...base, R: [lerp(-1.25 - c * .50, -1.42 - c * .18, k), lerp(-.78, -.80, k) + sin(u * 2) * .03, lerp(.80, .92, k)], Rd: [lerp(-2.75, -2.38, k), lerp(.42, -.69, k) + sin(u * 2 - 1) * .05], Rp: [-1, -.2, -.6], L: [lerp(1.35 + c * 1.45, 2.02 + c * .62, k), lerp(-1.02 + .28 * c * c, -.55 + c * .12, k), lerp(.80 + c * .10, .92, k)], Lp: [.7, -.4, -1], Lw: [-.25 - k * .3, 0, .1] };
}
export const mix = (a, b, k) => { const o = {}; for (const n in a) o[n] = a[n].map((x, i) => lerp(x, b[n][i], k)); return o; }, rest = (a, k = .6) => ({ ...mix(a, GUARD, k), fr: mix(a, GUARD, k * .5).fr, fl: mix(a, GUARD, k * .5).fl, h: [a.h[0] * .5, a.h[1] * .55, a.h[2] * .5] }); // 친 뒤 허리와 소매가 늦게 풀려 돌아오는 자세
export const PIPE_CLIPS = {
  a1: { dur: .95, cancel: .27, keys: [[0, K.a1w], [.05, K.a1w], [.13, K.a1h], [.30, K.a1e], [.46, K.a1e], [.95, rest(K.a1e)]], move: [.02, .16, 6.5], hits: [{ t: .09, mult: .9, range: 3, arc: 2.6, fx: { thin: 1, roll: .12, arc: 3.0 } }] },
  a2: { dur: .95, cancel: .28, keys: [[0, K.a2w], [.06, K.a2w], [.14, K.a2h], [.32, K.a2e], [.48, K.a2e], [.95, rest(K.a2e, .45)]], move: [.03, .17, 6.5], hits: [{ t: .1, mult: 1, range: 3, arc: 2.6, fx: { thin: 1, roll: .22, arc: 3.0, flip: 1 } }] },
  a3: { dur: 1.1, cancel: .42, shout: 1, keys: [[0, K.a3w], [.15, K.a3w], [.24, K.a3h], [.5, K.a3e], [.66, K.a3e], [1.1, rest(K.a3e, .4)]], move: [.05, .26, 7], hits: [{ t: .2, mult: 1.5, range: 3.2, arc: 1.8, fx: { thin: 1, roll: PI / 2, arc: 3.3, slam: 1 } }] },
  a4: { dur: 1.05, cancel: .5, spin: [.05, .5, -PI * 4], keys: [[0, K.a4w], [.05, K.a4w], [.16, K.a4m], [.38, K.a4m], [.52, K.a4h], [.7, K.a4h], [1.05, rest(K.a4h, .5)]], move: [.05, .42, 4.5], hits: [{ t: .12, mult: .8, range: 3.2, arc: 7, fx: { thin: 1, roll: .08, arc: 6.1, flip: 1 } }, { t: .32, mult: .9, range: 3.3, arc: 7, fx: { thin: 1, roll: -.12, arc: 6.1, flip: 1 } }] },
  a5: { dur: 1.3, cancel: .62, shout: 1, heavy: 1, keys: [[0, K.a5w], [.2, K.a5w], [.28, K.a5h], [.6, K.a5e], [.85, K.a5e], [1.3, rest(K.a5e, .4)]], move: [.2, .34, 16], hits: [{ t: .25, mult: 2.4, range: 4.2, arc: 1.7, fx: { thin: 1, thrust: 1 } }] },
  skill: { smoke: 1, reach: 10, dur: 1.35, cancel: .72, cast: .36, trail: 0, keys: [[0, K.e0], [.12, K.e0], [.26, K.e1], [.34, K.e2], [.50, K.e2], [.78, K.e4], [.92, K.e4], [1.35, rest(K.e4, .5)]], move: [.3, .4, 5] },
  burst: { lotus: 1, ult: 1, cine: [[0, .55, 1.50, 1.15, 1.45, 0], [.28, .42, 1.53, .74, 1.49, 0, 0], [.54, .30, 1.53, .62, 1.50, 0, 0], [.56, .75, .60, 3.1, 1.50, 0, 1], [1.38, .45, .80, 2.9, 1.50, 0, 0], [1.40, 1.74, .62, 2.55, 1.0, .62, 1], [1.58, 1.76, .62, 2.55, .98, .62, 0], [2.30, 1.95, .85, 2.75, 1.22, .72, 0], [2.75, 2.0, .95, 2.95, 1.30, .74, 0]], near: .5, dur: 3.1, cancel: 2.7, cast: .42, spin: [.42, 1.2, -PI * 4], keys: [[0, K.e0], [.16, K.e0], [.38, K.e1], [.62, K.q1], [1.12, K.q1], [1.3, K.q2], [1.46, K.q2], [1.56, K.q3], [2.15, K.q3], [2.55, K.q4], [3.1, K.q4]] },
};

const KEYS = Object.keys(BASE), LAGS = { h: 1.3, hr: 1.25, s: 1.05, l: .8, R: .95, Rd: .72, Rp: .8, L: .85, Lp: .75, Lw: .45, fr: 1.1, fl: 1.1, up: 1, m: .9 };
function sample(c, t) {
  const k = c.keys; let i = 0; while (i < k.length - 2 && t > k[i + 1][0]) i++; const [t0, a] = k[i], [t1, b] = k[i + 1], d = t1 - t0, x = clamp((t - t0) / d), f = d < .13 ? 1 - pow(1 - x, 2.2) : smooth(0, 1, x), o = {};
  for (const n of KEYS) o[n] = a[n].map((v, j) => lerp(v, b[n][j], f)); return o;
}
const Y = V(0, 1, 0), X1 = V(1, 0, 0), Q = () => new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), M = new THREE.Matrix4(), q0 = Q(), q1 = Q(), q2 = Q(), dv = (o, az, el) => o.set(sin(az) * cos(el), sin(el), cos(az) * cos(el)), eul = (o, x, y, z) => o.setFromEuler(E.set(x, y, z, 'YXZ'));
const basis = (o, y, z, x) => { x.crossVectors(y, z).normalize(); z.crossVectors(x, y); return o.setFromRotationMatrix(M.makeBasis(x, y, z)); };

export class PipeIK {
  constructor(J, hipsY, hipZ, o = {}) { // o: 다른 인물의 발 높이와 대기·달리기 자세
    this.J = J; this.sole = o.sole ?? .098; this.stance = o.stance || stance; this.stride = o.stride || stride; this.idle = o.idle || IDLE; this.hy = hipsY; this.hz = hipZ; this.w = 0; this.wa = 0; this.c = null; this.t = 0; const len = n => J[n].position.length(); this.arm = [len('elR'), len('wrR')]; this.leg = [len('knR'), len('anR')]; this.F = {}; for (const n of ['hips', 'spine', 'chest', 'upper', 'neck', 'head', 'clR', 'shR', 'elR', 'wrR', 'clL', 'shL', 'elL', 'wrL', 'hpR', 'knR', 'anR', 'hpL', 'knL', 'anL']) this.F[n] = { p: V(), q: Q() };
    this.v = Array.from({ length: 12 }, () => V());
  }
  // 뼈 n의 회전을 정한다. world가 있으면 그 방향이 되도록, 없으면 제자리 회전. w만큼만 섞는다
  set(n, q, world) { const { J, F } = this, j = J[n], p = F[j.parent.name] || F[this.par[n]]; if (world) q1.copy(p.q).invert().multiply(q); else q1.copy(q); j.quaternion.slerp(q1, this.k); F[n].p.copy(j.position).applyQuaternion(p.q).add(p.p); F[n].q.copy(p.q).multiply(j.quaternion); }
  par = { spine: 'hips', chest: 'spine', upper: 'chest', neck: 'upper', head: 'neck', clR: 'upper', shR: 'clR', elR: 'shR', wrR: 'elR', clL: 'upper', shL: 'clL', elL: 'shL', wrL: 'elL', hpR: 'hips', knR: 'hpR', anR: 'knR', hpL: 'hips', knL: 'hpL', anL: 'knL' };
  update(s, dt) { // w: 몸통·다리, wa: 두 팔. 달릴 때는 팔만, 공중·회피·피격은 기본 동작에 맡긴다
    this.t += dt; const act = s.clip, gr = s.mode === 'ground', still = gr && s.speed < 1.1, body = act || still ? 1 : 0, arms = act || gr ? 1 : 0, go = (x, on, a, b) => on ? min(1, x + dt * a) : max(0, x - dt * b);
    this.w = go(this.w, body, act ? 14 : 5, 6); this.wa = go(this.wa, arms, act ? 14 : 6, 7); if (!this.w && !this.wa) { this.c = null; return; }
    if (arms) { const T = act ? sample(act, s.clipT) : still ? this.stance(s, this.t, 0) : this.stride(s, this.c || this.idle), sp = act ? 30 : still ? 7.5 : 15; if (!this.c) this.c = T; else for (const n of KEYS) { const k = 1 - Math.exp(-sp * LAGS[n] * dt); this.c[n] = this.c[n].map((x, i) => { let y = T[n][i]; if (i === 0 && (n === 'R' || n === 'Rd' || n === 'L') && !act) y = x + Math.atan2(sin(y - x), cos(y - x)); return lerp(x, y, k); }); } }
    // 발밑 땅 높이
    this.g = [0, 0]; if (s.ground && gr) { const a = s.yaw + (s.spin || 0), S = sin(a), C = cos(a); ['fr', 'fl'].forEach((f, i) => { const [x, z] = this.c[f]; this.g[i] = clamp(s.ground(s.pos.x + x * C + z * S, s.pos.z - x * S + z * C) - s.pos.y, -.18, .2) * (1 - min(1, this.c.up[0] * 6)); }); } this.gs = this.gs ? this.gs.map((x, i) => lerp(x, this.g[i], 1 - Math.exp(-14 * dt))) : this.g;
    this.solve(this.c);
  }
  bend(A, B, L1, L2, pole, K) { // 두 마디 관절: A→B, 가운데 관절 K. 닿지 않으면 B를 당긴다
    const [, , , , , , , , , , t] = this.v; t.subVectors(B, A); let d = t.length(); const m = (L1 + L2) * .996; if (d > m) { B.copy(A).addScaledVector(t, m / d); d = m; } t.normalize(); const x = clamp((L1 * L1 - L2 * L2 + d * d) / (2 * d), -L1, L1), h = Math.sqrt(max(L1 * L1 - x * x, 1e-6)); K.copy(pole).addScaledVector(t, -pole.dot(t)).normalize().multiplyScalar(h).addScaledVector(t, x).add(A);
  }
  solve(c) {
    const { J, F, v, w, wa, gs } = this; this.k = w; const [a, b, u, f, z, x, k, d, p, pl] = v, [L1, L2] = this.leg, SOLE = this.sole;
    // 두 발이 모두 땅에 닿을 수 있는 높이까지 골반을 내린다
    eul(q2, ...c.hr); let y = c.h[1]; const foot = (s, o) => { const q = c['f' + s], h = q[4]; return o.set(q[0] + sin(q[2]) * .085 * (1 - cos(h)), SOLE + gs[s === 'r' ? 0 : 1] + q[3] + sin(h) * .115 - (1 - cos(h)) * .02 - this.hy, q[1] + cos(q[2]) * .085 * (1 - cos(h)) + this.hz); };
    for (const s of ['r', 'l']) { if (c['f' + s][3] > .03) continue; foot(s, a); b.copy(J['hp' + s.toUpperCase()].position).applyQuaternion(q2); const dx = b.x + c.h[0] - a.x, dz = b.z + c.h[2] + this.hz - a.z, m = Math.sqrt(max(.01, pow((L1 + L2) * .99, 2) - dx * dx - dz * dz)); y = min(y, a.y + m - b.y); } y = max(y, min(c.h[1], -.34));
    const H = J.hips; H.position.lerp(a.set(c.h[0], y + c.up[0], c.h[2] + this.hz), w); H.quaternion.slerp(q2, w); F.hips.p.copy(H.position); F.hips.q.copy(H.quaternion);
    for (const [n, m] of [['spine', .28], ['chest', .40], ['upper', .32]]) this.set(n, eul(q0, c.s[0] * m, c.s[1] * m, c.s[2] * m));
    // 머리는 몸이 돌아도 볼 곳을 본다(목이 돌아가는 한도 안에서)
    eul(q0, c.l[1], c.l[0], c.l[2]); q2.copy(F.upper.q).invert().multiply(q0); E.setFromQuaternion(q2, 'YXZ'); const hx = clamp(E.x, -.6, .6), hy = clamp(E.y, -1.15, 1.15), hz = clamp(E.z, -.35, .35); this.set('neck', eul(q0, hx * .4, hy * .4, hz * .4)); this.set('head', eul(q0, hx * .6, hy * .6, hz * .6));
    this.k = wa; for (const [S, s] of [['R', -1], ['L', 1]]) {
      const h = c[S]; dv(d, h[0], h[1]); u.copy(d).applyQuaternion(q1.copy(F.upper.q).invert()); this.set('cl' + S, eul(q0, 0, clamp(u.x * -s * .22, -.05, .25) * -s, s * clamp(u.y * .42 + .02, -.05, .42)));
      a.copy(J['sh' + S].position).applyQuaternion(F['cl' + S].q).add(F['cl' + S].p); const [A1, A2] = this.arm; b.copy(a).addScaledVector(d, (A1 + A2) * h[2]); pl.fromArray(c[S + 'p']); const lip = S === 'R' && c.m[0] > .02, B0 = lip && b.clone(); for (let it = lip ? 4 : 1; it--;) { this.bend(a, b, A1, A2, pl, k); u.subVectors(k, a).normalize(); f.subVectors(b, k).normalize();
      // 위팔: 비트는 양을 반으로 줄여 어깨 천이 꼬이지 않게
      z.copy(f).addScaledVector(u, -f.dot(u)); if (z.lengthSq() < 1e-5) z.copy(pl).negate().addScaledVector(u, pl.dot(u)); z.normalize(); basis(q0, x.copy(u).negate(), z, p); const Qe = q0.clone();
      p.set(s * .7071, -.7071, 0).applyQuaternion(F['cl' + S].q); q2.setFromUnitVectors(p, u).multiply(F['cl' + S].q).multiply(q1.setFromAxisAngle(V(0, 0, 1), s * PI / 4)); q2.slerp(Qe, .35); this.set('sh' + S, q2, 1);
      z.copy(f).addScaledVector(u, -f.dot(u)); if (z.lengthSq() < 1e-5) z.copy(pl).negate(); z.normalize(); p.copy(u).multiplyScalar(-z.dot(f)).addScaledVector(z, u.dot(f)).normalize(); basis(q0, x.copy(f).negate(), p, z); const Qf = q0.clone();
      if (S === 'R') { // 장죽을 쥔 손: 손목이 꺾이는 한도 안에서 장죽을 겨눈다
        dv(p, ...c.Rd); let m = p.dot(f); const lim = .84; if (abs(m) > lim) { z.copy(p).addScaledVector(f, -m); if (z.lengthSq() < 1e-4) z.copy(Y).addScaledVector(f, -f.y); z.normalize(); p.copy(z).multiplyScalar(Math.sqrt(1 - lim * lim)).addScaledVector(f, lim * Math.sign(m)); m = lim * Math.sign(m); }
        d.copy(f).addScaledVector(p, -m).normalize(); basis(q2, x.copy(d).negate(), p, z);
        if (it) { p.set(.020, -.055, -.318).applyQuaternion(q2).add(b); u.set(.003, .037, .090).applyQuaternion(F.head.q).add(F.head.p).sub(p); b.add(u); if (it === 1) b.lerpVectors(B0, b, smooth(0, 1, c.m[0])); continue; } // 물부리와 입술의 차이만큼 손목을 옮겨 다시 푼다
      } else q2.copy(Qf).multiply(eul(q1, ...c.Lw));
      const T = q1.copy(Qf).invert().multiply(q2), tw = 2 * Math.atan2(T.y, T.w), t = Math.atan2(sin(tw), cos(tw)), Qh = q2.clone(); this.set('el' + S, Qf.multiply(q0.setFromAxisAngle(Y, t * .6)), 1); this.set('wr' + S, Qh, 1); }
    }
    this.k = w; for (const [S, s] of [['R', 'r'], ['L', 'l']]) {
      const q = c['f' + s]; foot(s, b); b.y += c.up[0]; a.copy(J['hp' + S].position).applyQuaternion(F.hips.q).add(F.hips.p); pl.set(sin(q[2] * .7 + c.hr[1] * .3), .15, cos(q[2] * .7 + c.hr[1] * .3)); this.bend(a, b, L1, L2, pl, k); u.subVectors(k, a).normalize(); f.subVectors(b, k).normalize();
      z.copy(pl).addScaledVector(u, -pl.dot(u)).normalize(); this.set('hp' + S, basis(q0, x.copy(u).negate(), z, p), 1); z.copy(pl).addScaledVector(f, -pl.dot(f)).normalize(); this.set('kn' + S, basis(q0, x.copy(f).negate(), z, p), 1); this.set('an' + S, eul(q0, q[4], q[2], 0), 1);
    }
  }
}
