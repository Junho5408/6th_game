// 적의 공통 두뇌와 몸놀림: 순찰 → 추격 → 간격 재기 → 예고 → 타격 → 빈틈, 휘청임, 붕괴, 귀환, 소멸
import * as THREE from 'three';
import { V, sin, cos, PI, max, min, abs, atan2, hypot, clamp, lerp, smooth, damp, angDiff } from '../util.js';
import { groundAt, colliders } from '../world.js';
import { sfx, audio } from '../audio.js';
import { hurt, palOf } from '../threat.js';
import { Rig, newU } from './rig.js';
import { FOES, power } from './table.js';

// 아직 없는 소리는 비슷한 것으로 대신한다. main이 audio.names에 새 소리 이름을 올리면 그쪽을 쓴다
const STAND_IN = { bowdraw: 'draw', arrow: 'blade', thrust: 'swing', vanish: 'dodge', shieldhit: 'glass', ice: 'glass', chant: 'charge', burrow: 'boom', sting: 'cut', flame: 'skill', wail: 'sprout', stomp: 'boom', roar: 'boom', claw: 'heavy', ribbon: 'dash', thunder: 'boom', phase: 'charge', foedie: 'dodge', shatter: 'glass' };
export const say = n => sfx(audio.names?.includes?.(n) ? n : STAND_IN[n] || n);
const Z3 = [0, 0, 0], t1 = V(), t2 = V(), t3 = V();
export const JN = ['hips', 'spine', 'chest', 'neck', 'head', 'shR', 'elR', 'wrR', 'shL', 'elL', 'wrL', 'off'];
export const dirOf = y => V(sin(y), 0, cos(y));

export function sample(keys, t, base, names = JN) {
  let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++; const [a0, a] = keys[i], [b0, b, e] = keys[min(i + 1, keys.length - 1)], x = clamp((t - a0) / max(b0 - a0, 1e-4)), f = e === 'io' ? smooth(0, 1, x) : e === 'in' ? x * x : e === 'lin' ? x : b0 - a0 < .17 || e === 'snap' ? 1 - Math.pow(1 - x, 2.6) : 1 - Math.pow(1 - x, 1.7), o = {};
  for (const j of names) { const p = a[j] || base[j] || Z3, q = b[j] || base[j] || Z3; o[j] = [lerp(p[0], q[0], f), lerp(p[1], q[1], f), lerp(p[2], q[2], f)]; }
  for (const j of ['fR', 'fL']) { const p = a[j], q = b[j]; if (p || q) { const u = p || base[j], w = q || base[j]; o[j] = [0, 1, 2, 3].map(k => lerp(u[k] || 0, w[k] || 0, f)); } } o.grip = lerp(a.grip ?? base.grip ?? 1, b.grip ?? base.grip ?? 1, f); o.draw = lerp(a.draw ?? 0, b.draw ?? 0, f); return o;
}
export const DEAD = [[0, {}], [.22, { spine: [-.35, .2, 0], chest: [-.25, .1, 0], head: [-.3, 0, .1], shR: [-.5, -.7, -.5], elR: [-.6, 0, 0], shL: [-.5, .7, .5], elL: [-.6, 0, 0], off: [0, -.08, -.12] }], [.7, { spine: [.55, 0, 0], chest: [.4, 0, .08], head: [.6, 0, .1], shR: [-.3, 0, -.2], elR: [-.2, 0, 0], shL: [-.3, 0, .2], elL: [-.2, 0, 0], off: [0, -.5, -.05] }, 'io']];
const HURT = { spine: [-.3, .25, 0], chest: [-.25, .15, 0], head: [.3, -.1, .1], shR: [-.5, -.7, -.3], elR: [-.8, 0, 0], wrR: [.6, 0, 0], shL: [-.6, .6, .3], elL: [-.9, 0, 0], off: [0, -.08, -.1], grip: 0 }, BROKE = { spine: [.5, .1, 0], chest: [.35, 0, .08], head: [.45, 0, .1], shR: [-.35, 0, -.12], elR: [-.25, 0, 0], wrR: [.9, 0, 0], shL: [-.4, 0, .15], elL: [-.5, 0, 0], off: [0, -.26, 0], grip: 0 };

export class Foe {
  constructor(scene, type, x, z, lv, def) {
    const T = FOES[type], P = power(type, lv); this.def = def; this.type = type; this.lv = lv; this.name = T.name; this.elite = T.elite; this.maxHp = P.hp; this.atk = P.atk; this.exp = P.exp; this.maxPoise = this.poise = T.poise; this.accent = T.accent; this.pal = palOf(T.accent); this.scale = def.scale; this.home = V(x, 0, z); this.leash = def.leash || 15; this.sight = def.sight || (T.elite ? 13 : 12); this.phase = 1; this.rate = 1; this.noRespawn = false;
    this.hitY = def.hitY ?? 1.15 * def.scale; this.barY = def.barY ?? 2.05 * def.scale; this.radius = def.radius ?? .38 * def.scale; this.headY = def.headY ?? 1.52 * def.scale;
    this.g = new THREE.Group(); this.g.rotation.order = 'YXZ'; scene.add(this.g); this.b = new THREE.Group(); this.g.add(this.b); this.b.scale.setScalar(def.scale); this.U = newU(T.accent); this.build(); this.lines = [this.rig?.out].filter(Boolean);
    this.pos = V(); this.v = V(); this.mv = V(); this.prev = V(); this.kick = { x: 0, z: 0, vx: 0, vz: 0 }; this.names = def.names || [...JN, ...(def.pole ? ['hR', 'wp'] : []), ...(def.more || [])]; { const o = def.idle(this, 0); this.cur = {}; for (const j of this.names) this.cur[j] = [...(o[j] || Z3)]; } this.cw = 0; this.gp = Math.random(); this.side = Math.random() < .5 ? 1 : -1; this.used = {}; this.mem = {}; this.spawn(); this.anim(.016, null); this.place();
  }
  build() { const k = this.def.kit(); this.rig = new Rig(k, this.U, this.b, this.def.cull || 2.6); this.def.sways?.(this.rig, this); }
  spawn() {
    this.pos.copy(this.home); this.pos.y = groundAt(this.pos.x, this.pos.z); this.hp = this.maxHp; this.poise = this.maxPoise; this.poiseT = 0; this.broken = 0; this.state = 'idle'; this.at = 0; this.t = Math.random() * 3; this.cd = 1; this.dead = false; this.deadT = 0; this.U.dis.value = 1; this.U.gk.value = 1; this.U.warn.value = 0; this.appear = 1; this.yaw = atan2(-this.pos.x, 40 - this.pos.z); this.stagger = 0; this.hurtT = 0; this.v.set(0, 0, 0); this.mv.set(0, 0, 0); this.air = 0; this.g.visible = true; this.A = null; this.seen = 0; this.unseen = 0; this.phase = 1; this.rate = 1; this.inv = 0; this.hidden = false; this.fade = 0; this.roam = null; this.roamT = 1 + Math.random() * 4; this.tokenT = 0; this.did = true; this.used = {}; this.gone = false; this.mem = {}; this.sink = 0; this.def.reset?.(this);
  }
  /* ---------- 맞기 ---------- */
  hit(dmg, dir, force = 3) {
    if (this.dead || this.immune) return false; const d = dir || t1.set(0, 0, 0); this.hp -= dmg; this.U.hit.value = 1; this.hurtT = .3; if (this.state === 'idle' || this.state === 'return') this.alert();
    const heavy = this.def.heavy || (this.elite ? .3 : 1), lx = d.x * cos(this.yaw) - d.z * sin(this.yaw), lz = d.x * sin(this.yaw) + d.z * cos(this.yaw), k = min(force, 9) * (this.elite ? .35 : .75); this.kick.vx += lz * k; this.kick.vz -= lx * k; this.v.addScaledVector(d, force * heavy);
    if (this.hp <= 0) { if (this.elite && this.phase === 1 && this.def.phases) { this.hp = 1; } else { this.die(); return true; } }
    if (this.broken <= 0 && this.state !== 'phase' && !this.elite && force > 5 && !this.A?.armor && !(this.air > .3)) { this.stop(); this.stagger = .5; this.state = 'chase'; this.cd = max(this.cd, .6); } return false;
  }
  get immune() { return this.hidden || this.inv > 0; }
  // 막기: 0이면 완전히 막은 것. 본체가 자세 수치만 깎는다
  guard(way, mult = 1) { if (this.dead || this.broken > 0 || !this.def.guard) return 1; const k = this.def.guard(this, way, mult) ?? 1; if (k < 1) { this.kick.vx -= 3; if (this.state === 'idle' || this.state === 'return') this.alert(); say('shieldhit'); } return k; }
  // 자세가 무너졌다. broken 시간과 회복은 본체가 센다
  onBreak() { if (this.dead) return; this.stop(); this.state = 'broken'; this.stagger = 0; this.air = min(this.air, .6); this.sink = 0; this.hidden = false; this.fade = 0; say('shatter'); this.def.onBreak?.(this); }
  die() { this.dead = true; this.deadT = 0; this.stop(); this.broken = 0; this.state = 'dead'; this.U.warn.value = 0; this.hidden = false; say('foedie'); this.def.onDie?.(this); }
  alert() { this.state = 'chase'; this.cd = max(this.cd, .5); for (const e of this.G?.enemies || []) if (e !== this && !e.dead && e.state === 'idle' && e.home.distanceTo(this.home) < 10) { e.state = 'chase'; e.cd = max(e.cd, .9 + Math.random()); } }
  stop() { if (this.A) { this.A.stop?.(this, this.G); this.A = null; } this.did = true; this.U.warn.value = 0; }
  /* ---------- 공격 ---------- */
  choose(G, dist, face) {
    let S = 0; const ok = []; for (const a of this.def.attacks) { if ((a.phase || 1) > this.phase || a.until && this.phase > a.until || dist < a.r[0] || dist > a.r[1] || face > (a.face ?? .9) || (this.used[a.id] || 0) > this.clock || a.can && !a.can(this, G, dist)) continue; if (a.ranged ? !this.los(G) || !this.rangedFree(G) : !G.canAttack(this)) continue; const w = (a.w || 1) * (this.last === a.id ? .35 : 1); S += w; ok.push([a, w]); }
    if (!ok.length) return null; let r = Math.random() * S; for (const [a, w] of ok) if ((r -= w) <= 0) return a; return ok[0][0];
  }
  begin(a, G) { this.A = a; this.at = 0; this.nh = 0; this.ne = 0; this.did = false; this.state = a.ranged ? 'aim' : 'wind'; this.last = a.id; this.used[a.id] = this.clock + (a.cd || 0); G.foeBeat = G.time; G.warn?.(this); this.goal = null; this.from = null; a.start?.(this, G); if (a.say) say(a.say); }
  rangedFree(G) { let n = 0; for (const e of G.enemies) if (e !== this && !e.dead && e.state === 'aim') n++; return n < 2; }
  los(G) { const h = G.hero.pos, dx = h.x - this.pos.x, dz = h.z - this.pos.z, L = hypot(dx, dz) || 1; for (const c of colliders) { if (c.r < .28) continue; const f = ((c.x - this.pos.x) * dx + (c.z - this.pos.z) * dz) / L; if (f < .3 || f > L - .3) continue; if (abs((c.x - this.pos.x) * dz - (c.z - this.pos.z) * dx) / L < c.r) return false; } return true; }
  // 근접 판정. range·arc(전체 각)·off(각도 치우침)·fwd(앞으로 옮긴 중심)·low(뛰면 넘는다)
  melee(h, G) {
    const P = G.hero, ox = this.pos.x + sin(this.yaw) * (h.fwd || 0), oz = this.pos.z + cos(this.yaw) * (h.fwd || 0), dx = P.pos.x - ox, dz = P.pos.z - oz, l = hypot(dx, dz), up = P.pos.y - this.pos.y; if (h.fx !== 0) this.swish(h, G);
    if (P.dead || l > h.range || up > (h.low ? .55 : h.h || 1.9 * max(1, this.scale * .8)) || up < -2.2 || l > .75 && abs(angDiff(this.yaw + (h.off || 0), atan2(dx, dz))) > h.arc / 2) return false;
    return hurt(G, { atk: this.atk * (h.mult || 1), dir: V(dx, 0, dz).normalize(), kb: h.kb ?? 6, from: this });
  }
  swish(h, G) { const f = h.fx || {}, c = t1.copy(this.pos).clone(); c.y += (f.y ?? 1.1) * this.scale; c.x += sin(this.yaw) * (h.fwd || 0) * .6; c.z += cos(this.yaw) * (h.fwd || 0) * .6; const X = G.fx, lp = X?.lp, pl = X?.pal; if (X) X.pal = this.pal; if (f.beam) X?.beam(c, this.yaw + (h.off || 0), h.range * 1.05, .3, 0, f.beam); else X?.slash(c, this.yaw + (h.off || 0), { roll: f.roll ?? .3, arc: clamp(f.arc ?? h.arc, 1.2, 6.2), size: h.range / 2.3, flip: f.flip, pal: this.pal, life: f.life || .36, pitch: f.pitch }); if (X) { X.pal = pl; X.lp = lp; } if (f.dust) this.dust(G, f.dust, h.range * .7); say(f.say || (h.mult > 1.2 ? 'heavy' : 'swing')); }
  dust(G, n, fwd = 0, r = .3) { const p = V(this.pos.x + sin(this.yaw) * fwd, 0, this.pos.z + cos(this.yaw) * fwd); p.y = groundAt(p.x, p.z) + .15; G.fx?.burst(p, n, 2.8, { pal: this.def.dust || DUST, size: .5, life: .65, g: -.3 }); }
  runAttack(dt, G, d, dist) {
    const a = this.A, r = this.rate * (a.rate || 1); this.at += dt * r; const t = this.at, T = a.T, end = a.end; const aim = a.ranged ? 'aim' : 'wind';
    this.state = t < T ? aim : t < end ? (a.ranged ? 'shoot' : 'strike') : 'recover'; this.U.warn.value = t < T ? clamp((t - (a.w0 || 0)) / (T - (a.w0 || 0))) : max(0, this.U.warn.value - dt * 8); if (t >= end) this.did = true;
    const tr = t < T ? (t > T * .86 ? (a.lock ?? 1.2) : a.track ?? 4.5) : a.home || 0; if (tr) this.yaw += angDiff(this.yaw, atan2(d.x, d.z)) * min(1, dt * tr);
    for (const h of a.hits || []) if (!(h.phase > this.phase)) { const i = a.hits.indexOf(h); if (i >= this.nh && t >= h.t) { this.nh = i + 1; if (h.turn) this.yaw += clamp(angDiff(this.yaw, atan2(d.x, d.z)), -h.turn, h.turn); this.melee(h, G); if (i === a.hits.length - 1) this.did = true; } }
    if (a.on) while (this.ne < a.on.length && t >= a.on[this.ne][0]) a.on[this.ne++][1](this, G);
    if (a.move) for (const [t0, t1_, sp, gap = 1.25] of a.move) if (t >= t0 && t < t1_) { const s = sp > 0 ? min(sp, max(0, dist - gap * max(1, this.scale * .8)) / max(dt, .016) * .5) : sp; this.pos.x += sin(this.yaw) * s * dt * r; this.pos.z += cos(this.yaw) * s * dt * r; }
    if (a.leap) { const [t0, t1_, H, gap = 1.2, far = 12] = a.leap; if (t >= t0 && t < t1_) { if (!this.goal) { this.from = this.pos.clone(); const L = clamp(dist - gap, 0, far); this.goal = this.pos.clone().addScaledVector(d, L); this.dust(G, 10); } const u = (t - t0) / (t1_ - t0); this.pos.x = lerp(this.from.x, this.goal.x, u); this.pos.z = lerp(this.from.z, this.goal.z, u); this.air = 4 * H * u * (1 - u); } else if (t >= t1_ && this.air > 0) { this.air = 0; } }
    a.tick?.(this, G, dt, t, d, dist); if (this.A === a && t >= end + (a.rec || .4)) { const nx = a.next?.(this, G, dist); if (nx) { this.stop(); this.begin(this.def.attacks.find(q => q.id === nx), G); this.at = this.A.link || 0; return; } this.stop(); this.state = 'chase'; const [c0, c1] = this.def.cd || [1.3, 1.4]; this.cd = (c0 + Math.random() * c1) * (this.phase > 1 ? .7 : 1); this.side = Math.random() < .5 ? 1 : -1; }
  }
  /* ---------- 움직임 ---------- */
  look(G, dt) { const c = G.cam; let on = true; if (c) { t2.copy(this.pos); t2.y += 1; t2.project(c); on = t2.z < 1 && abs(t2.x) < 1.05 && abs(t2.y) < 1.25; } if (on) { this.seen += dt; this.unseen = 0; } else { this.unseen += dt; if (this.unseen > 1.2) this.seen = 0; } return this.seen > .5 || this.unseen > (this.elite ? 2.5 : 5); }
  update(dt, G) {
    this.G = G; if (dt <= 0) return; dt = min(dt, .05); this.clock = (this.clock || 0) + dt; const h = G.hero, d = V(h.pos.x - this.pos.x, 0, h.pos.z - this.pos.z), dist = d.length(), U = this.U; if (dist > 1e-4) d.divideScalar(dist); else d.set(0, 0, 1); this.dist = dist; this.t += dt; U.hit.value = max(0, U.hit.value - dt * 6); this.hurtT -= dt; this.inv = max(0, this.inv - dt); const K = this.kick; for (const [p, v] of [['x', 'vx'], ['z', 'vz']]) { K[v] += (-K[p] * 170 - K[v] * 15) * dt; K[p] = clamp(K[p] + K[v] * dt, -.5, .5); }
    this.prev.copy(this.pos);
    if (this.dead) { this.deadT += dt; const E = this.def.dieT || 1.3; U.dis.value = smooth(this.def.dieAt || .4, E, this.deadT); U.gk.value = max(0, 1 - this.deadT * .8) + (this.deadT < .15 ? 1.5 : 0); this.air = max(0, this.air - dt * 5); this.pos.addScaledVector(this.v, dt); this.v.multiplyScalar(Math.exp(-5 * dt)); this.g.visible = this.deadT <= E; this.gone = this.deadT > E; if (!this.gone) { this.embers(G, dt); this.mv.set(0, 0, 0); this.anim(dt, G); } if (this.deadT > 9 && dist > 6 && !this.noRespawn) this.spawn(); this.place(); return; }
    if (this.appear > 0) this.appear -= dt * .9; U.dis.value = max(0, this.appear, this.fade); this.cd -= dt; this.stagger -= dt; const seen = this.look(G, dt);
    const want = t3.set(0, 0, 0); let face = d, turn = 7; const hd = hypot(h.pos.x - this.home.x, h.pos.z - this.home.z), D = this.def;
    if (this.broken > 0) { turn = 0; this.state = 'broken'; this.air = max(0, this.air - dt * 6); }
    else if (this.state === 'broken') { this.state = 'chase'; this.cd = .5; D.onRise?.(this, G); }
    else if (this.stagger > 0) turn = 2;
    else if (D.phases && this.phase === 1 && this.hp < this.maxHp * .5 && !(this.air > 0) && this.state !== 'phase') { this.stop(); this.state = 'phase'; this.at = 0; this.phase = 2; this.inv = D.phaseT || 2; this.hp = max(this.hp, this.maxHp * .3); this.poise = this.maxPoise; this.broken = 0; G.onPhase?.(this); say('phase'); D.onPhase?.(this, G); this.rate = D.rate2 || 1.12; }
    else if (this.state === 'phase') { this.at += dt; D.phaseTick?.(this, G, dt); if (this.at > (D.phaseT || 2)) { this.state = 'chase'; this.cd = .4; } }
    else if (this.A) { this.runAttack(dt, G, d, dist); turn = 0; }
    else if (this.state === 'idle') {
      if (dist < this.sight && !h.dead && hd < this.leash + 8) this.alert(); const b = t1.subVectors(this.home, this.pos).setY(0), bl = b.length(); if ((this.roamT -= dt) < 0) { const a = Math.random() * 7, r = Math.random() * (this.elite ? 1 : 2.4); this.roam = V(this.home.x + sin(a) * r, 0, this.home.z + cos(a) * r); this.roamT = 4 + Math.random() * 5; } const g = this.roam ? t1.subVectors(this.roam, this.pos).setY(0) : b, gl = g.length(); if (gl > .35) { want.copy(g).multiplyScalar((D.walk || 1.3) / gl); face = want.clone().normalize(); turn = 4; } else { this.roam = null; turn = 0; } void bl;
    } else if (this.state === 'return') { const b = t1.subVectors(this.home, this.pos).setY(0), l = b.length(); this.hp = min(this.maxHp, this.hp + this.maxHp * .25 * dt); if (l < 1.2) { this.state = 'idle'; if (this.phase > 1 && this.hp >= this.maxHp) { this.phase = 1; this.rate = 1; D.onCalm?.(this, G); } } else { want.copy(b).multiplyScalar((D.run || 3.2) / l); face = want.clone().normalize(); } if (dist < this.sight * .6 && !h.dead && hd < this.leash) this.alert(); }
    else { // 추격과 간격 재기
      this.state = 'chase'; if (h.dead || hd > this.leash + 9) { this.state = 'return'; this.stop(); } const faceD = abs(angDiff(this.yaw, atan2(d.x, d.z)));
      if (this.cd <= 0 && seen && !h.dead && this.air <= 0 && G.time - (G.foeBeat ?? -9) > (this.elite ? 0 : .4)) { const a = this.choose(G, dist, faceD); if (a) this.begin(a, G); }
      if (!this.A) (D.moveAI || moveAI)(this, G, dt, d, dist, want);
    }
    const ac = 1 - Math.exp(-(D.accel || 7) * dt); this.mv.lerp(want, ac); if (turn) this.yaw += angDiff(this.yaw, atan2(face.x, face.z)) * min(1, dt * turn * (D.turn || 1));
    this.pos.addScaledVector(this.mv, dt).addScaledVector(this.v, dt); this.v.multiplyScalar(Math.exp(-6 * dt)); if (this.air < 1 && !this.hidden && !D.ghost) G.collide?.(this.pos, this.radius * .92, this); this.bound();
    this.anim(dt, G); this.place();
  }
  bound() { const dx = this.pos.x - this.home.x, dz = this.pos.z - this.home.z, l = hypot(dx, dz), R = this.leash + 1; if (l > R) { this.pos.x = this.home.x + dx * R / l; this.pos.z = this.home.z + dz * R / l; } if (!(this.pos.x === this.pos.x && this.pos.z === this.pos.z)) this.pos.copy(this.home); }
  embers(G, dt) { if (this.deadT < (this.def.dieAt || .3) * .8 || Math.random() > dt * 50) return; for (let i = 0; i < (this.elite ? 5 : 2); i++) G.fx?.p(t1.set(this.pos.x + (Math.random() - .5) * .9 * this.scale, this.pos.y + Math.random() * 1.6 * this.scale, this.pos.z + (Math.random() - .5) * .9 * this.scale), t2.set((Math.random() - .5) * .8, 1 + Math.random() * 1.6, (Math.random() - .5) * .8), 1, .13, i % 2 ? this.pal.B : this.pal.C, { g: -1 }); }
  /* ---------- 자세 ---------- */
  pose(G) { // 지금 상태의 목표 자세와 따라붙는 빠르기
    const D = this.def, base = D.idle(this, this.t); base.fR ||= D.stR || [-.13, 0, -.1]; base.fL ||= D.stL || [.13, 0, .12];
    if (this.dead) return [sample(D.die || DEAD, this.deadT, base, this.names), 16]; if (this.broken > 0) { const o = { ...base, ...(D.broke || BROKE) }; const w = o.spine ? 'spine' : 'rot', q = o[w] || Z3; o[w] = [q[0] + sin(this.t * 2.2) * .06, q[1] + sin(this.t * 1.3) * .1, q[2] + sin(this.t * 1.7) * .08]; return [o, 9]; }
    if (this.stagger > 0) return [{ ...base, ...(D.hurt || HURT) }, 22]; if (this.state === 'phase') return [sample(D.phaseKeys, this.at, base, this.names), 12]; if (this.A) return [sample(this.A.keys, this.at, base, this.names), this.state === 'strike' || this.state === 'shoot' ? 40 : 20]; return [base, 12];
  }
  anim(dt, G) {
    this.twist = 0; if (this.A?.spin) { const [a, b, n] = this.A.spin; this.twist = smooth(0, 1, clamp((this.at - a) / (b - a))) * n * PI * 2; } if (this.def.animate) return this.def.animate(this, dt, G); const D = this.def, R = this.rig, J = R.J, s = this.scale, sy = sin(this.yaw), cy = cos(this.yaw), lx = (this.mv.x * cy - this.mv.z * sy) / s, lz = (this.mv.x * sy + this.mv.z * cy) / s, sp = hypot(lx, lz), w = D.float ? 0 : smooth(.12, .7, sp), [o, k] = this.pose(G), free = !this.A && !this.dead && this.broken <= 0 && this.stagger <= 0; const C = this.cur;
    this.gp = (this.gp + dt * strideRate(sp, D)) % 1; const ph = this.gp * PI * 2;
    if (free) { const run = smooth(1.2, 3.6, sp), a = (D.armSwing ?? .5) * w, add = (j, x, y = 0, z = 0) => { const q = o[j] || Z3; o[j] = [q[0] + x, q[1] + y, q[2] + z]; }, fw = sp > .01 ? lz / sp : 0; add('spine', run * .22 * fw + lz * .02, cos(ph) * .1 * w, -lx * .03); add('chest', run * .08, cos(ph) * .1 * w, 0); add('hips', 0, -cos(ph) * .14 * w, sin(ph) * .035 * w); add('head', -run * .22 * fw, -cos(ph) * .08 * w, 0); if (a) { add('shR', cos(ph) * a); add('shL', -cos(ph) * a); } add('off', 0, -.035 * w - run * .03 + abs(sin(ph)) * .045 * w, 0); if (D.float) { add('spine', lz * .05, 0, -lx * .05); } }
    for (const j of this.names) { const a = C[j], b = o[j] || Z3; for (let i = 0; i < 3; i++) a[i] = damp(a[i], b[i], k, dt); if (J[j]) J[j].rotation.set(a[0], a[1], a[2]); } const K = this.kick; J.spine.rotation.x += K.x * .6; J.spine.rotation.z += K.z * .6; J.chest.rotation.x += K.x * .5; J.head.rotation.x -= K.x * .5; J.chest.rotation.z += K.z * .5;
    const d = R.kit.d; J.hips.position.set(C.off[0], d.hip + C.off[1] - .035, C.off[2]); R.fk(); let legs = null;
    if (!D.float) { // 발은 땅을 딛는다: 디딘 발은 몸이 나아간 만큼 뒤로 밀리고, 뜬 발은 앞으로 옮긴다
      this.cw = damp(this.cw, free ? 0 : 1, 14, dt); legs = []; const st = stride(sp, D), ux = sp > .01 ? lx / sp : 0, uz = sp > .01 ? lz / sp : 1;
      for (const [q, x, off] of [['R', -1, 0], ['L', 1, .5]]) {
        const rest = (q === 'R' ? D.stR : D.stL) || [x * .13, 0, x * .11], p = (this.gp + off) % 1, g = foot(p, st, sp, d), f = this['f' + q] ||= [...rest, 0], c = o['f' + q] || rest; for (let i = 0; i < 4; i++) f[i] = damp(f[i] || 0, c[i] || 0, k, dt);
        const bx = lerp(rest[0], x * .085 + ux * g[0], w), bz = lerp(rest[2], uz * g[0], w), by = g[1] * w, e = this.cw, X = lerp(bx, f[0], e), Y = lerp(by, f[1], e), Zz = lerp(bz, f[2], e), pit = lerp(g[2] * w * (uz >= 0 ? 1 : -.6), f[3] || 0, e);
        R.reach('hp' + q, 'kn' + q, t1.set(X, Y + d.an, Zz), d.th, d.sn, t2.set(x * (D.splay ?? .22), 0, 1), 1); const an = J['an' + q], i = R.kit.i['an' + q]; an.quaternion.copy(R.qw[R.kit.i['kn' + q]]).invert().multiply(QA.setFromEuler(EA.set(pit, x * .22, 0, 'YXZ'))); R.fk(i, i + 1); const v = t3.copy(R.pw[R.kit.i['kn' + q]]).sub(R.pw[R.kit.i['hp' + q]]).normalize(); legs.push({ x: v.x, z: v.z, s: x * .75 });
      }
    }
    if (D.pole) this.pole(C, o); D.pose2?.(this, o, dt); R.swing(dt, this.yaw + this.twist, t1.copy(this.mv).addScaledVector(this.v, .3).divideScalar(s), legs); D.anim?.(this, dt, o, G);
  }
  // 긴 자루 무기: 손의 자리(hR)와 무기의 방향(wp)을 몸 기준으로 정해 두 팔을 거기에 맞춘다
  pole(C, o) { const R = this.rig, d = R.kit.d, k = R.kit.i, D = this.def; R.reach('shR', 'elR', t1.set(...C.hR).clone(), d.ua, d.fa, t2.set(-.8, -1, -.5), -1); R.J.wrR.quaternion.copy(R.qw[k.elR]).invert().multiply(QA.setFromEuler(EA.set(...C.wp, 'YXZ'))); R.fk(k.wrR, k.wrR + 1); const w = this.gw = damp(this.gw ?? 1, o.grip, 12, .016); this.gripL(D.gripZ ?? .5, w); }
  // 두 손 잡기: 왼손을 오른손 무기의 자루에 붙인다
  gripL(z, w = 1, x = 0) { if (w < .05) return; const R = this.rig, d = R.kit.d; if (w < 1) { QB.copy(R.J.shL.quaternion); QC.copy(R.J.elL.quaternion); } R.at('wrR', t1, x, -.05, z); R.reach('shL', 'elL', t1.clone(), d.ua, d.fa, t2.set(.7, -1, -.35), -1); if (w < 1) { R.J.shL.quaternion.slerp(QB, 1 - w); R.J.elL.quaternion.slerp(QC, 1 - w); R.fk(R.kit.i.shL, R.kit.i.wrL + 1); } else { const i = R.kit.i.wrL; R.fk(i, i + 1); } }
  place(b) { // 본체가 b를 넘기면(이야기·창이 열린 동안) 제자리에서 숨만 쉰다
    if (b !== undefined) { const n = performance.now() / 1000, dt = clamp(n - (this.rt || n), 0, .05); this.rt = n; if (!this.dead && dt) { this.t += dt; this.appear = 0; this.mv.multiplyScalar(.8); this.v.set(0, 0, 0); this.anim(dt, this.G); } }
    const ln = this.U.dis.value < .05 && !this.close && !this.hidden; if (ln !== this.ln) { this.ln = ln; this.lines.forEach(o => o.visible = ln); } const y = groundAt(this.pos.x, this.pos.z); this.gy = damp(this.gy ?? y, y, 14, .016); if (abs(this.gy - y) > 1.5) this.gy = y; this.pos.y = this.gy + this.air; const bob = this.def.float ? sin(this.t * 1.9 + this.home.x) * this.def.float : 0, j = this.hurtT > .18 && !this.dead ? (Math.random() - .5) * .05 : 0;
    this.g.position.set(this.pos.x + j, this.pos.y + bob + (this.sink || 0), this.pos.z); this.g.rotation.y = this.yaw + (this.twist || 0); if (this.rig) this.rig.mesh.castShadow = this.U.dis.value < .5;
  }
  tip(out, z = 1, bone = 'wrR', x = 0, y = -.05) { return this.rig.world(bone, out, x, y, z); }
  dispose() { this.g.removeFromParent(); this.rig?.dispose(); this.def.dispose?.(this); }
}
const QA = new THREE.Quaternion(), QB = new THREE.Quaternion(), QC = new THREE.Quaternion(), EA = new THREE.Euler();
export const DUST = { A: new THREE.Color(.16, .11, .08), B: new THREE.Color(.1, .075, .06), C: new THREE.Color(.2, .12, .08) };
/* 걸음: 디딤 동안의 이동 거리와 주기를 속도에서 뽑아 발이 미끄러지지 않는다 */
const stride = (v, D) => (D.stride || 1) * lerp(.34, .78, smooth(.4, 3.4, v)), duty = v => lerp(.62, .42, smooth(1, 3.5, v)), strideRate = (v, D) => v * duty(v) / stride(v, D);
function foot(p, S, v, d) { const b = duty(v); if (p < b) return [S * (.5 - p / b), max(0, (p / b - .75)) * .1, smooth(.72, 1, p / b) * .5]; const s = (p - b) / (1 - b), e = smooth(0, 1, s); return [S * (e - .5), sin(PI * s) * lerp(.07, .17, smooth(1, 3.5, v)) + .025 * (1 - s), lerp(.55, -.3, e) * (1 - smooth(.85, 1, s))]; }
// 기본 간격 재기: 차례가 아니면 둘러서서 옆걸음, 차례가 오면 파고든다
export function moveAI(f, G, dt, d, dist, want) {
  const D = f.def, [a, b] = D.keep || [1.9, 2.4], mine = f.cd <= .25 && (D.keep || G.canAttack(f)); f.sideT = (f.sideT ?? 2) - dt; if (f.sideT < 0) { f.sideT = 1.4 + Math.random() * 2.2; if (Math.random() < .6) f.side *= -1; }
  let r = 0; const near = D.keep ? a : mine ? a * .8 : (D.orbit || 3.9), far = D.keep ? b : mine ? (D.reach || b) : near + 1; if (dist > far) r = 1; else if (dist < near) r = -1; const run = dist > far + 3.5 || mine && dist > far; want.addScaledVector(d, r > 0 ? (run ? D.run || 3 : D.walk || 1.4) : r * (D.back || D.walk || 1.4)); if (!mine || !r) { const s = f.side * (D.strafe ?? .9) * (dist < far + 3 ? 1 : .2); want.x += d.z * s; want.z -= d.x * s; }
}
