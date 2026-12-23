// 벽하의 달리기: 왼손은 칼집을 누르고 오른팔만 크게 흔든다. 발 디딤에 맞춰 몸이 오르내린다
import { sin, cos, PI, max, pow, lerp, clamp, smooth } from './util.js';
/* 한 걸음 주기(두 발짝 = 1). [때, 허벅지, 무릎, 발목] 허벅지 음수 = 앞으로 */
const JOG = [[0, -.50, .26, -.10], [.13, -.16, .46, -.26], [.29, .46, .22, .34], [.42, .44, 1.05, .46], [.58, -.22, 1.42, .16], [.76, -.86, 1.02, -.08], [.89, -.80, .42, -.16]];
const SPR = [[0, -.62, .34, -.06], [.11, -.18, .52, -.24], [.25, .66, .20, .48], [.38, .62, 1.30, .56], [.55, -.34, 1.92, .20], [.74, -1.26, 1.34, -.04], [.88, -1.06, .52, -.14]];
const at = (K, u) => { // 주기적으로 이어지는 곡선
  u -= Math.floor(u); const n = K.length; let i = n - 1; while (i > 0 && u < K[i][0]) i--; const g = j => K[(j + n * 2) % n], t0 = K[i][0], t1 = i === n - 1 ? 1 : K[i + 1][0], t = (u - t0) / (t1 - t0), T = j => g(j)[0] + Math.floor(j / n);
  return [1, 2, 3].map(c => { const p = [g(i - 1)[c], g(i)[c], g(i + 1)[c], g(i + 2)[c]], h = t1 - t0, m1 = (p[2] - p[0]) / (T(i + 1) - T(i - 1)) * h, m2 = (p[3] - p[1]) / (T(i + 2) - T(i)) * h, a = t * t, b = a * t; return (2 * b - 3 * a + 1) * p[1] + (b - 2 * a + t) * m1 + (-2 * b + 3 * a) * p[2] + (b - a) * m2; });
};
const TH = .3928, SH = .4567, FT = .104; // 허벅지·정강이·발 높이
const reach = (l, p, TH, SH) => { const a = l[0] + p, b = a + l[1], f = b + l[2], c = FT * cos(f), s = sin(f); return TH * cos(a) + SH * cos(b) + max(c - .045 * s, c + .125 * s); }; // 골반에서 뒤꿈치·발끝 중 낮은 쪽까지
export function gait(o, s, TA = TH, SA = SH) {
  const w = smooth(1.4, 4.2, s.speed); if (s.mode !== 'ground' || w <= 0) return 0;
  const k = smooth(6.4, 8.8, s.speed), u = s.phase / (PI * 2), leg = v => { const a = at(JOG, v), b = at(SPR, v); return a.map((x, i) => lerp(x, b[i], k)); }, R = leg(u), L = leg(u + .5), c = cos(u * PI * 2 - .25), b2 = cos(u * PI * 4 - 1.25);
  const lean = lerp(.10, .30, k), tip = .04 + k * .06, low = max(reach(R, tip, TA, SA), reach(L, tip, TA, SA)) - (TA + SA + FT), h2 = (u * 2 - Math.floor(u * 2)) / 2, fly = pow(sin(PI * clamp((h2 - .31) / .19, 0, 1)), 1.5) * lerp(.035, .065, k), arm = clamp(c, -1, 1);
  const mine = {
    hips: [tip, -c * lerp(.16, .22, k), sin(u * PI * 2) * .05], spine: [lean * .55, c * lerp(.10, .14, k), -sin(u * PI * 2) * .035], chest: [lean * .45 + b2 * .02, c * lerp(.16, .22, k), 0], head: [-lean * .92 - b2 * .015, -c * lerp(.10, .14, k), 0],
    hpR: [R[0], -.02, -.03], knR: [R[1], 0, 0], anR: [R[2], 0, 0], hpL: [L[0], .02, .03], knL: [L[1], 0, 0], anL: [L[2], 0, 0],
    // 오른팔은 왼다리와 함께 앞으로 나간다. 칼을 들었으면 허리 옆에 낮게 겨눈 채 덜 흔든다
    shR: s.armed ? [.62 + arm * .16 + k * .22, 0, -.36] : [.16 + arm * lerp(.62, .82, k), 0, -.16 - .05 * arm], elR: s.armed ? [-.34 - arm * .08, 0, 0] : [-1.22 + arm * .42, 0, .10], wrR: [s.armed ? -.30 : -.08, 0, 0],
    shL: [.36 + k * .16 - arm * .07, 0, .30], elL: [-.74 - k * .1 + arm * .05, 0, -.22], wrL: [.1, 0, .1], off: [0, low + fly, .02 * k],
  };
  for (const j in mine) { const a = o[j] || [0, 0, 0]; o[j] = mine[j].map((x, i) => lerp(a[i], x, w)); }
  return w;
}
