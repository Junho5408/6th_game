// 네 발·여러 발 짐승의 걸음. 발은 디딘 동안 몸이 간 만큼만 뒤로 밀린다
import { V, sin, cos, PI, hypot, clamp, lerp, smooth, damp, angDiff } from '../util.js';
const P = V(), W = V(), O = V();
// L: { a, b, c·d(있으면 세 마디와 발), x, z(쉴 때 발자리), ph, gph, L1, L2, L3, lean, pole:[x,y,z], s }
export function crawl(f, dt, legs, o = {}) {
  const R = f.rig, s = f.scale, sy = sin(f.yaw), cy = cos(f.yaw), vx = (f.mv.x * cy - f.mv.z * sy) / s, vz = (f.mv.x * sy + f.mv.z * cy) / s, om = f.lastYaw === undefined || dt <= 0 ? 0 : clamp(angDiff(f.lastYaw, f.yaw) / dt, -4, 4);
  f.lastYaw = f.yaw; f.om = damp(f.om || 0, om, 10, dt); f.sv = damp(f.sv || 0, hypot(vx, vz), 14, dt);
  const eff = f.sv + Math.abs(f.om) * (o.rad || .5), S = (o.stride || .8) * lerp(.4, 1, smooth(.3, o.vmax || 4, eff)), b = lerp(.68, o.dmin || .42, smooth(.6, o.vmax || 4, eff));
  f.gp = (f.gp + dt * eff * b / S) % 1; f.gs = { b, S, eff, vx, vz }; const amp = smooth(.06, .5, eff), gal = o.gallop ? smooth(o.gallop[0], o.gallop[1], eff) : 0; f.gal = gal;
  legs.forEach((L, i) => {
    const p = (f.gp + lerp(L.ph, L.gph ?? L.ph, gal) + 1) % 1, dx = vx + f.om * L.z, dz = vz - f.om * L.x, d = hypot(dx, dz) || 1; let g, h = 0, pit = 0;
    if (p < b) { g = S * (.5 - p / b); pit = smooth(.7, 1, p / b) * .6; } else { const q = (p - b) / (1 - b), e = smooth(0, 1, q); g = S * (e - .5); h = sin(PI * q) * (o.lift || .16) * (1 + gal * .5); pit = lerp(.7, -.35, e); }
    const T = o.feet?.[i], k = o.fw ?? 0; let X = L.x + dx / d * g * amp, Y = h * amp, Z = L.z + dz / d * g * amp; pit *= amp; if (T) { X = lerp(X, T[0], k); Y = lerp(Y, T[1], k); Z = lerp(Z, T[2], k); pit = lerp(pit, T[3] || 0, k); }
    P.set(X, Y + (L.h || 0), Z); if (L.c) { const t = L.lean + pit; W.set(P.x, P.y + cos(t) * L.L3, P.z + sin(t) * L.L3); } else W.copy(P);
    R.reach(L.a, L.b, W.clone(), L.L1, L.L2, O.set(...L.pole), L.s); if (L.c) { R.reach1(L.c, P); if (L.d) R.flatten(L.d, pit * .8); }
  });
}
