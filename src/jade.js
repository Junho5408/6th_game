// 벽하의 기술: 벽하참(뽑으며 꿰뚫고 지나간 뒤 납도에 맞춰 베인 자국이 터진다), 비취검림(땅에서 솟은 비취검 숲을 납도와 함께 깨뜨린다)
import * as THREE from 'three';
import { V, sin, cos, PI, min, max, abs, lerp, smooth, atan2, hypot } from './util.js';
import { CLIPS } from './hero.js';

/* ---------- 자세 ---------- */
const K = (c, i) => CLIPS[c].keys[i][1];
const crouch = { spine: [.38, .42, 0], chest: [.12, .38, 0], head: [-.38, -.78, 0], shR: [-.62, .92, 0], elR: [-1.02, 0, 0], wrR: [-.2, 0, 0], shL: [.34, 0, .34], elL: [-.78, 0, -.2], hpR: [-1.15, 0, 0], knR: [1.35, 0, 0], hpL: [.62, 0, 0], knL: [1.0, 0, 0], off: [0, -.31, 0] }; // 칼집에 손을 얹고 낮게 앉는다
const drawn = { spine: [.24, -.42, 0], chest: [.05, -.5, 0], head: [-.12, .55, 0], shR: [-1.45, -1.5, 0], elR: [-.05, 0, 0], wrR: [1.45, 0, 0], shL: [.55, 0, .5], elL: [-.5, 0, 0], hpR: [-1.15, 0, 0], knR: [1.25, 0, 0], hpL: [.85, 0, 0], knL: [.45, 0, 0], off: [0, -.3, .06] }; // 뽑아 벤 채 멈춘다
const sheathe = { spine: [.1, .2, 0], chest: [.04, .2, 0], head: [.12, -.3, 0], shR: [-.42, 1.15, 0], elR: [-1.3, 0, 0], wrR: [1.75, 0, 0], shL: [.32, 0, .34], elL: [-.72, 0, -.2], hpR: [-.42, 0, 0], knR: [.5, 0, 0], hpL: [.28, 0, 0], knL: [.35, 0, 0], off: [0, -.07, 0] };
const calm = { ...sheathe, spine: [.02, .06, 0], chest: [0, .06, 0], head: [.1, -.1, 0], shR: [-.36, .66, 0], elR: [-1.15, 0, 0], wrR: [-.3, 0, 0], hpR: [-.16, 0, 0], knR: [.2, 0, 0], hpL: [.1, 0, 0], knL: [.14, 0, 0], off: [0, -.015, 0] };
const PASS = .15, RUN = .8, CAST = .45, SNAP = 2.1; // 숲이 솟은 뒤: 엇갈려 베기 시작, 한 번에 걸리는 시간, 납도
export const JADE_CLIPS = {
  skill: { rift: 1, calm: 1, reach: 9.5, trail: .4, dur: 1.2, cancel: .8, quick: .5, cast: .18, sheath: t => t < .17 || t >= .67, keys: [[0, sheathe], [.09, crouch], [.17, { ...crouch, off: [0, -.36, -.06] }], [.24, drawn], [.45, drawn], [.65, sheathe], [1.2, calm]] },
  burst: { grove: 1, calm: 1, ult: 1, near: .42, dur: 3.2, cancel: 2.8, cast: CAST, sheath: t => t >= CAST + SNAP, keys: [[0, K('a3', 0)], [.3, K('a3', 1)], [.42, K('a3', 2)], [1.0, K('a3', 3)], [1.16, crouch], ...Array.from({ length: 5 }, (_, i) => [CAST + RUN + PASS * (i + .5), i % 2 ? K('a2', 1) : K('a1', 1)]), [2.06, drawn], [2.28, drawn], [2.52, sheathe], [3.2, calm]] },
};

/* ---------- 비취검과 파편 ---------- */
function bladeGeo() { // 밑동은 땅속, 끝은 높이 1. e: 등마루 0 → 날 1
  const L = [[-.2, .040, .017], [.74, .036, .013], [.88, .024, .009]], P = [], E = [], v = (l, i) => { const [y, w, d] = L[l], q = [[w, 0, 1], [0, d, 0], [-w, 0, 1], [0, -d, 0]][i % 4]; return [q[0], y, q[1], q[2]]; }, tri = (...a) => a.forEach(q => { P.push(q[0], q[1], q[2]); E.push(q[3]); });
  for (let i = 0; i < 4; i++) { for (let l = 0; l < 2; l++) { const a = v(l, i), b = v(l, i + 1), c = v(l + 1, i), d = v(l + 1, i + 1); tri(a, b, c, b, d, c); } tri(v(2, i), v(2, i + 1), [0, 1, 0, 1]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('e', new THREE.Float32BufferAttribute(E, 1)); return g;
}
function shardGeo() { const g = new THREE.BufferGeometry(), q = [[-.5, -.4, 0], [.45, -.25, .06], [.05, .75, 0], [0, 0, .16]], P = [], E = []; for (const t of [[0, 1, 3], [1, 2, 3], [2, 0, 3], [1, 0, 2]]) for (const i of t) { P.push(...q[i]); E.push(i < 3 ? 1 : 0); } g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('e', new THREE.Float32BufferAttribute(E, 1)); return g; }

export function jade({ G, hero, fx, sfx, strike, dust, chest, dirOf, ghosts, groundAt, colliders, scene }) {
  const N = 40, SN = 200, U = { A: { value: new THREE.Color() }, B: { value: new THREE.Color() }, C: { value: new THREE.Color() } };
  const mat = new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide, fog: false, vertexShader: `attribute float e;attribute vec2 k;varying float vE,vY;varying vec2 vK;varying vec3 vP;
    void main(){vec3 q=position;vK=k;vE=e;if(k.x<1.5)q.y-=(1.-k.x)*1.02;vY=q.y;vec4 p=modelViewMatrix*instanceMatrix*vec4(q,1.);vP=p.xyz;gl_Position=projectionMatrix*p;}`,
    fragmentShader: `varying float vE,vY;varying vec2 vK;varying vec3 vP;uniform vec3 A,B,C;void main(){bool sh=vK.x>1.5;if(!sh&&vY<-.03)discard;vec3 n=normalize(cross(dFdx(vP),dFdy(vP))),E=normalize(-vP);if(dot(n,E)<0.)n=-n;
      float l=clamp(dot(n,normalize(vec3(-.45,.75,.5)))*.5+.5,0.,1.),f=pow(1.-abs(dot(n,E)),2.);vec3 c=mix(C*.30,B*.62,smoothstep(.25,.9,l))+B*f*.45;
      float ed=smoothstep(.84,.98,vE)*(1.-.5*smoothstep(.1,.5,fwidth(vE)));c=mix(c,A*.95+B*.15,ed*.85);c+=A*.35*smoothstep(.9,.99,l)*(1.-ed);if(!sh){float w=fwidth(vE)*1.2;c=mix(c,C*.18,(1.-smoothstep(.16,.16+w,vE))*step(vY,.70)*.75);}
      if(!sh){float y=vY;c*=.55+.6*smoothstep(0.,.7,y);c+=B*exp(-max(y,0.)*9.)*.8;c+=A*(1.-min(vK.x,1.))*.9;c=mix(c,A,vK.y);}gl_FragColor=vec4(c,1.);}` });
  const inst = (geo, n) => { const k = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2); geo.setAttribute('k', k); const m = new THREE.InstancedMesh(geo, mat, n); m.count = 0; m.frustumCulled = false; scene.add(m); return [m, k]; };
  const [wood, wk] = inst(bladeGeo(), N), [chips, ck] = inst(shardGeo(), SN); ck.array.fill(2); let bits = [];
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = V(), UP = V(0, 1, 0), T = V(), rnd = (a, b) => a + Math.random() * (b - a);
  // 나무·기둥·벼랑 앞에서 멈추는 길
  const clear = (from, to) => { const d = to.clone().sub(from).setY(0), L = d.length(), n = max(1, Math.ceil(L / .2)); let last = from.clone(); for (let i = 1; i <= n; i++) { const p = from.clone().addScaledVector(d, i / n), y = groundAt(p.x, p.z), py = groundAt(last.x, last.z); if (hypot(p.x, p.z) > 62 || y - py > .45 || colliders.some(c => hypot(p.x - c.x, p.z - c.z) < c.r + .32 && hero.pos.y < c.y + 3.2)) break; last = p; } last.y = groundAt(last.x, last.z); return last; };
  const near = (a, b, p) => { const dx = b.x - a.x, dz = b.z - a.z, u = min(1, max(0, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1))); return hypot(a.x + dx * u - p.x, a.z + dz * u - p.z); };
  const line = (c, len, yaw, pitch, w, life) => fx.beam(T.set(sin(yaw) * cos(pitch), -sin(pitch), cos(yaw) * cos(pitch)).multiplyScalar(-len / 2).add(c).clone(), yaw, len, life, pitch, w);
  const hold = (e, t) => { e.stagger = max(e.stagger, t); if (e.state === 'wind' || e.state === 'strike') { e.state = 'chase'; e.U.warn.value = 0; } e.cd = max(e.cd, t + .5); };
  const put = (p, keepY) => { hero.pos.x = p.x; hero.pos.z = p.z; const g = groundAt(p.x, p.z); hero.pos.y = keepY ? max(g, hero.pos.y) : g; hero.vel.set(0, 0, 0); };
  let rifts = [], grove = null;

  function rift() { // 벽하참
    const d = dirOf(hero.yaw), t = hero.target, D = t && !t.dead ? hypot(t.pos.x - hero.pos.x, t.pos.z - hero.pos.z) : 0, from = hero.pos.clone(), to = clear(from, from.clone().addScaledVector(d, D && D < 9.5 ? min(10, max(4.5, D + 2.6)) : 6.5));
    hero.inv = max(hero.inv, .55); sfx('draw'); rifts.push({ t: 0, from, to, d, yaw: hero.yaw, hit: [], moving: true, air: !hero.ground, n: 0, g: 0 }); dust(from, 16); fx.ring(from, 1.7, .4); G.shake = max(G.shake, .08); G.kick = 9;
  }
  function runRift(s, dt) {
    s.t += dt; const L = s.from.distanceTo(s.to), y = s.air ? s.from.y : 0;
    if (s.moving) {
      const u = min(1, s.t / .1), k = 1 - (1 - u) * (1 - u); put(T.copy(s.from).lerp(s.to, k), s.air); if ((s.g -= dt) <= 0) { s.g = .024; fx.ghost(ghosts()); }
      if (u >= 1) { s.moving = false; const c = V(s.from.x, (s.air ? y : s.from.y) + 1.05, s.from.z); fx.beam(c, s.yaw, L + .6, .5, -atan2((s.air ? 0 : s.to.y - s.from.y), max(L, .1)), .3); fx.slash(c.clone().addScaledVector(s.d, L * .55), s.yaw, { roll: .12, arc: 3.3, size: 1.2, life: .4 }); dust(s.to, 14);
        for (const e of G.enemies) if (!e.dead && near(s.from, s.to, e.pos) < 1.55 && abs(e.pos.y - hero.pos.y) < 2.6) { s.hit.push(e); strike(e, .5, 0, s.d); if (!e.dead) hold(e, .75); } if (s.hit.length) { G.stop = max(G.stop, .07); G.shake = max(G.shake, .14); } }
    } else { // 납도에 맞춰 길을 따라 베인 자국이 피어난다
      if (!s.click && s.t > .47) { s.click = true; G.kick = -4; if (hero.clip?.rift) sfx('sheath'); }
      const at = s.t - .54; while (s.n < 6 && at > s.n * .05) { const i = s.n++; if (!i) { fx.flash(s.to, 8); } const p = s.from.clone().lerp(s.to, (i + .5) / 6); p.y = (s.air ? y : groundAt(p.x, p.z)) + rnd(.7, 1.5); line(p, rnd(2.0, 3.2), s.yaw + rnd(-1.4, 1.4), rnd(-.9, .9), .09, .2); fx.burst(p, 5, 2.6, { g: .5, life: .45 }); }
      [0, .07, .15].forEach((q, i) => { if (at > q && (s.m || 0) === i) { s.m = i + 1; for (const e of s.hit) { if (e.dead) continue; const c = e.pos.clone().setY(e.pos.y + 1.1 * e.scale); for (let j = 0; j < 1 + i; j++) line(c, rnd(3, 4.4), rnd(0, PI * 2), rnd(-1.1, 1.1), .13, .22); if (i === 2) { fx.ring(e.pos, 2.6, .5); fx.burst(c, 34, 6, { g: 1, life: .7 }); } strike(e, [.7, .7, 1.7][i], i === 2 ? 8 : 0, s.d); } if (i === 2 && s.hit.length) { sfx('cut'); G.stop = max(G.stop, .12); G.shake = max(G.shake, .3); G.kick = 5; } } });
    }
    return s.t < 1.1;
  }

  function sprout() { // 비취검림
    const t = hero.target, d = dirOf(hero.yaw), c = t && !t.dead ? t.pos.clone() : clear(hero.pos, hero.pos.clone().addScaledVector(d, 5)); c.y = groundAt(c.x, c.z); for (const k of 'ABC') U[k].value.copy(fx.pal[k]);
    const a0 = atan2(hero.pos.x - c.x, hero.pos.z - c.z), P = Array.from({ length: 6 }, (_, i) => clear(c, V(c.x + sin(a0 + i * PI * .8) * 5, 0, c.z + cos(a0 + i * PI * .8) * 5))); P[0] = hero.pos.clone();
    const b = []; for (const [n, r, h] of [[7, 1.35, 1.9], [13, 2.8, 2.5], [20, 4.3, 3.1]]) for (let i = 0; i < n; i++) { const a = a0 + i / n * PI * 2 + rnd(-.12, .12), R = r + rnd(-.35, .35), x = c.x + sin(a) * R, z = c.z + cos(a) * R, H = h * rnd(.75, 1.25); b.push({ p: V(x, groundAt(x, z), z), q: new THREE.Quaternion().setFromAxisAngle(V(cos(a), 0, -sin(a)), rnd(-.05, .28)).multiply(Q.setFromAxisAngle(UP, rnd(0, PI))), H, at: .03 + r * .12 + i / n * .16, up: false }); }
    b.length = min(b.length, N); grove = { t: 0, c, P, b, w: 0, pass: -1, g: 0 }; G.focus = null; sfx('sprout'); fx.ring(hero.pos, 3.2, .7); fx.ring(c, 6, .9); dust(hero.pos, 24); G.shake = max(G.shake, .22); G.kick = 6;
    b.forEach((o, i) => { wood.setMatrixAt(i, M.compose(o.p, o.q, S.setScalar(o.H))); wk.setXY(i, 0, 0); }); wood.instanceMatrix.needsUpdate = wk.needsUpdate = true; wood.count = b.length;
  }
  const around = (r, f) => { for (const e of G.enemies) if (!e.dead && hypot(e.pos.x - grove.c.x, e.pos.z - grove.c.z) < r) f(e); };
  function runGrove(dt) {
    const o = grove; o.t += dt; const t = o.t;
    o.b.forEach((q, i) => { const u = (t - q.at) / .17, g = u <= 0 ? 0 : u < 1 ? 1.08 * (1 - (1 - u) ** 3) : 1 + .08 * Math.exp(-(u - 1) * 5); if (u > 0 && !q.up) { q.up = true; fx.burst(q.p.clone().setY(q.p.y + .1), 5, 2.4, { g: 3, life: .4 }); if (i % 4 === 0) { dust(q.p, 3); sfx('blade'); } } wk.setXY(i, min(g, 1.09), t > SNAP - .12 ? smooth(SNAP - .12, SNAP, t) * .4 : 0); }); wk.needsUpdate = true;
    if (o.w < 3 && t > [.16, .36, .58][o.w]) { const r = [2.2, 3.6, 5.4][o.w++]; fx.ring(o.c, r, .45); G.shake = max(G.shake, .12); around(r, e => strike(e, .5, 0, V())); }
    around(5.8, e => { if (t < SNAP) hold(e, .25); });
    if (t > RUN - .25) (G.focus ||= hero.pos.clone()).lerp(T.copy(o.c).lerp(o.P[5], smooth(RUN + PASS * 4, SNAP - .2, t) * .86), 1 - Math.exp(-9 * dt));
    const n = Math.floor((t - RUN) / PASS), k = (t - RUN) / PASS - n;
    if (n >= 0 && n < 5) {
      const a = o.P[n], b = o.P[n + 1]; hero.ground = true; hero.vy = 0; hero.yaw = atan2(b.x - a.x, b.z - a.z); put(T.copy(a).lerp(b, 1 - (1 - k) ** 2)); if ((o.g -= dt) <= 0) { o.g = .03; fx.ghost(ghosts()); }
      if (o.pass < n) { o.pass = n; const c = a.clone().setY(a.y + 1.1), L = hypot(b.x - a.x, b.z - a.z); fx.beam(c, hero.yaw, L, .42, -atan2(b.y - a.y, L), .34); fx.slash(o.c.clone().setY(o.c.y + 1.15), hero.yaw, { roll: n % 2 ? .7 : -.6, arc: 3.3, size: 1.5, life: .38, flip: n % 2 }); sfx('swing'); sfx('pass' + n); G.shake = max(G.shake, .09); around(4.6, e => strike(e, .5, 0, V())); }
    } else if (n >= 5 && !o.end) { o.end = true; put(o.P[5]); hero.yaw = atan2(o.P[5].x - o.c.x, o.P[5].z - o.c.z); dust(hero.pos, 12); } // 숲을 등지고 선다
    if (!o.click && t > SNAP - .11) { o.click = true; sfx('sheath'); G.kick = -6; }
    if (t > SNAP) shatter();
  }
  function shatter() {
    const { c, b } = grove; wood.count = 0; sfx('glass'); sfx('boom'); fx.ring(c, 7, .9); fx.ring(c, 4.2, .6); fx.burst(c.clone().setY(c.y + 1), 120, 10, { g: 2, life: .9, size: .18 }); dust(c, 40); for (let i = 0; i < 7; i++) line(c.clone().setY(c.y + rnd(.7, 1.7)), rnd(7, 10), i * PI / 7 + rnd(-.1, .1), rnd(-.3, .3), .28, .45); G.shake = .5; G.kick = 9; fx.flash(c.clone().setY(c.y + 1.6), 55);
    bits = []; b.forEach(o => { for (let j = 0; j < 5; j++) { const p = V(0, o.H * (j + .5) / 5, 0).applyQuaternion(o.q).add(o.p), v = p.clone().sub(c).setY(0).normalize().multiplyScalar(rnd(1.5, 6.5)); v.y = rnd(1.5, 6.5); bits.push({ p, v, q: new THREE.Quaternion().random(), ax: V().randomDirection(), w: rnd(4, 14), s: rnd(.12, .34), t: 0, L: rnd(.8, 1.4) }); } }); bits.length = min(bits.length, SN); ck.needsUpdate = true;
    around(6.4, e => strike(e, 4, 11, V(e.pos.x - c.x, 0, e.pos.z - c.z).normalize())); G.stop = .15; G.slow = max(G.slow, .32); grove = null;
  }
  function runBits(dt) { bits = bits.filter(o => (o.t += dt) < o.L); bits.forEach((o, i) => { o.v.y -= 11 * dt; o.p.addScaledVector(o.v, dt); const g = groundAt(o.p.x, o.p.z) + .03; if (o.p.y < g) { o.p.y = g; o.v.y *= -.35; o.v.x *= .6; o.v.z *= .6; o.w *= .5; } o.q.multiply(Q.setFromAxisAngle(o.ax, o.w * dt)); chips.setMatrixAt(i, M.compose(o.p, o.q, S.set(.55, 1.2, 1).multiplyScalar(o.s * (1 - smooth(.6, 1, o.t / o.L))))); }); chips.count = bits.length; chips.instanceMatrix.needsUpdate = true; }

  return {
    cast(c) { c.rift ? rift() : sprout(); },
    update(dt) { if (rifts.length) rifts = rifts.filter(s => runRift(s, dt)); if (grove) runGrove(dt); else if (G.focus && !hero.clip?.ult) G.focus = null; if (bits.length || chips.count) runBits(dt); },
    get grove() { return grove; }, get bits() { return bits.length; },
  };
}
