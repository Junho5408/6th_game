// 결투형 우두머리: 주인공과 같은 몸(Hero를 물려받은 모델)을 두뇌에 연결한다
// 검식은 모델이 가진 clips(없으면 기본 검식)에서 가져와 앞에 '노려보는 틈'을 붙인다
import * as THREE from 'three';
import { V, sin, cos, PI, max, min, abs, atan2, hypot, clamp, lerp, smooth, damp, angDiff, uTime, GLSL_NOISE } from '../util.js';
import { CLIPS as BASE } from '../hero.js';
import { groundAt } from '../world.js';
import { Foe, say, moveAI } from './base.js';
import { ROSTER } from '../roster/index.js';

/* ---------- 모델 재질에 적의 상태(소멸·피격·예고)를 끼워 넣는다 ---------- */
function infect(root, U) {
  const seen = new Set(); root.traverse(o => {
    if (!o.isMesh || o.userData.outline) return; const m = o.material; if (seen.has(m) || m.isShaderMaterial) return; seen.add(m); const f = m.onBeforeCompile, k = m.customProgramCacheKey?.() || '';
    m.onBeforeCompile = (s, r) => { f?.call(m, s, r); Object.assign(s.uniforms, { zDis: U.dis, zHit: U.hit, zWarn: U.warn, zEm: U.em, zT: uTime }); s.vertexShader = 'varying vec3 zW,zN;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nzW=(modelMatrix*vec4(transformed,1.)).xyz;zN=normalize(mat3(modelViewMatrix)*normal);\n#ifdef USE_SKINNING\nzN=normalize(normalMatrix*(mat3(skinMatrix)*normal));\n#endif');
      s.fragmentShader = 'varying vec3 zW,zN;uniform float zDis,zHit,zWarn;uniform vec3 zEm;\n' + (s.fragmentShader.includes('float vn(') ? '' : 'uniform float zT;\n' + GLSL_NOISE) + s.fragmentShader.replace('#include <opaque_fragment>', `{float zr=pow(1.-abs(dot(normalize(zN),normalize(cameraPosition-zW))),2.);if(zDis>0.){float n=fb(zW.xy*5.+zW.z*4.);if(n<zDis*.95)discard;outgoingLight+=zEm*4.*(1.-smoothstep(0.,.07,n-zDis*.95));}outgoingLight+=(vec3(.09,.065,.05)+vec3(.7,.55,.45)*zr)*zHit;outgoingLight+=vec3(1.,.14,.06)*zWarn*(.03+zr*.5);}\n#include <opaque_fragment>`); };
    m.customProgramCacheKey = () => k + '|foe';
  });
}
// 싸움 거리에서 보이지 않는 작은 장식의 외곽선과 그림자를 덜어 그리는 횟수를 줄인다
function trim(root) { const drop = []; root.traverse(o => { if (!o.isMesh || o.isSkinnedMesh || o.isInstancedMesh || o.userData.outline || !o.frustumCulled) return; const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); const r = g.boundingSphere.radius; if (r < .13) o.castShadow = false; if (r < .05) for (const c of o.children) if (c.userData.outline) drop.push(c); }); drop.forEach(c => c.removeFromParent()); }
/* ---------- 검식을 이어 붙여 공격 하나로 ---------- */
// segs: [검식 이름, 노려보는 시간, 다음으로 넘어가는 때(검식 시각)]
export function chain(C, id, segs, o = {}) {
  let t = 0; const tl = [], hits = [], move = []; let T0; for (const [n, wind, cut] of segs) {
    const c = C[n] || BASE[n], h0 = c.hits?.[0]?.t ?? c.cast ?? .3, T = t + wind; T0 ??= T; const next = T + max(.12, (cut ?? c.cancel ?? .5) - h0); tl.push({ s: t, T, h0, c, e: next });
    for (const h of c.hits || []) { const f = h.fx || {}; hits.push({ t: T + h.t - h0, range: min(h.range, o.reach || 4.2), arc: min(h.arc, 6.3), mult: h.mult * (o.mult || .72), kb: f.slam || f.thrust ? 9 : 4, turn: .5, fx: f.thrust ? { beam: .9, say: 'thrust' } : { roll: f.roll ?? .2, arc: f.arc, flip: f.flip, dust: f.slam ? 18 : 0 } }); }
    if (c.move) { const [a, b, sp] = c.move; move.push([T + min(a - h0, -.08), T + max(b - h0, .02), o.dash ?? max(sp, 7), o.gap ?? 1.5]); } t = next;
  } const { cancel: _c, ...r } = o; return { id, T: T0, end: t, rec: .8, tl, hits: o.nohit ? [] : hits, move, keys: [], ...r };
}
const clipAt = (tl, t) => { let k = tl[0]; for (const s of tl) if (t >= s.s) k = s; const x = t < k.T - .07 ? smooth(0, 1, (t - k.s) / max(k.T - .07 - k.s, .01)) * max(k.h0 - .07, 0) * .98 : k.h0 + t - k.T; return [k.c, clamp(x, 0, k.c.dur - .001)]; };
const at = (f, d, s = 0) => [f.pos.x + sin(f.yaw) * d + cos(f.yaw) * s, f.pos.z + cos(f.yaw) * d - sin(f.yaw) * s], shake = (G, k) => { G.shake = max(G.shake || 0, k); };
const line = (f, G, yaw, o = {}) => G.threat?.zone({ x: f.pos.x, z: f.pos.z, shape: 'line', yaw, r: 10, w: .8, atk: f.atk, color: f.accent, owner: f, ...o });

/* ---------- 두 결투자의 개성 ---------- */
const common = C => {
  const lunge = chain(C, 'lunge', [['a5', .88]], { r: [3.2, 9.5], w: 2.4, cd: 3.5, rec: 1.0, dash: 24, gap: 1.3, reach: 4, mult: .55, lock: 0, start: (f, G) => { f.mem.ln = line(f, G, f.yaw, { delay: .86, atk: 0, r: 9, w: .7, quiet: true, color: 0xff3b1a }); }, tick: (f, G, dt, t) => { if (f.mem.ln && t < .7) { f.mem.ln.yaw = f.yaw; G.threat.relay(f.mem.ln); } if (t > .8 && t < 1.1 && Math.random() < dt * 40) f.dust(G, 2); } });
  const drop = chain(C, 'drop', [['a3', 1.12]], { r: [2.8, 9], w: 2, cd: 5, rec: 1.15, gap: 9, mult: .9, leap: [.42, 1.08, 2.4, 1.5, 8], air: [.4, .82], on: [[.44, (f, G) => { const h = G.hero.pos, dx = h.x - f.pos.x, dz = h.z - f.pos.z, l = hypot(dx, dz) || 1, L = clamp(l - 1.5, 0, 8) + 1.3; G.threat?.zone({ x: f.pos.x + dx / l * L, z: f.pos.z + dz / l * L, r: 2.7, delay: .7, atk: 0, color: 0xff3b1a, owner: f }); }], [1.13, (f, G) => { const [x, z] = at(f, 1.6); G.threat?.wave({ x, z, r: f.phase > 1 ? 11 : 7.5, speed: 8.5, atk: f.atk * .7, owner: f }); say('stomp'); shake(G, .2); }]] });
  return [chain(C, 'trio', [['a1', .62], ['a2', .2], ['a3', .4]], { r: [0, 4], w: 3, cd: 1, rec: .85 }), chain(C, 'whirl', [['a4', .72]], { r: [0, 3.6], w: 1.8, cd: 4, rec: .8, mult: .8 }), lunge, drop,
    // 헛손질: 벨 듯 다가섰다가 물러나며 다시 찌른다
    { ...chain(C, 'feint', [['a1', .5, .06], ['a5', .85]], { r: [0, 3.6], w: 1.4, cd: 7, rec: .9, dash: 20, gap: 1.3, mult: .62 }), feint: true },
    chain(C, 'flurry', [['a2', .55], ['a1', .16], ['a4', .3], ['a5', .62]], { r: [0, 4], w: 3, cd: 5, rec: 1.25, phase: 2, dash: 15, mult: .62 })].map(a => { if (a.feint) { const T = a.tl[1].s; a.hits = a.hits.filter(h => h.t > T); a.move = [[.44, .62, -9], ...a.move.slice(1)]; a.T = a.tl[1].T; } return a; });
};
export const STYLE = {
  // spare: 이야기에서 살아남는 상대. 무릎 꿇은 채로 두고 흩어지지 않는다 (본체가 2.6초 뒤 무대로 넘긴다)
  // 서린: 창끝이 지나간 자리에 얼음이 선다. 간격을 지키는 결투
  seorin: { spare: true, orbit: 4.6, reach: 3.4, armor: 0, set: C => [...common(C),
    chain(C, 'vein', [['skill', .85]], { ranged: true, r: [3, 13], w: 2.4, cd: 6, rec: .8, nohit: true, say: 'ice', on: [[.18, (f, G) => { const n = f.phase > 1 ? 3 : 1; for (let k = 0; k < n; k++) { const a = f.yaw + (k - (n - 1) / 2) * .55; for (let i = 0; i < 6; i++) G.threat?.zone({ x: f.pos.x + sin(a) * (1.8 + i * 1.75), z: f.pos.z + cos(a) * (1.8 + i * 1.75), r: 1.35, delay: .68, wait: i * .11, atk: f.atk * .85, color: f.accent, burst: 'ice', owner: f }); } }]] }),
    { id: 'shards', ranged: true, r: [4, 14], w: 1.6, cd: 5, T: .7, end: 1.15, rec: .5, keys: [], tl: [{ s: 0, T: .7, h0: .12, c: C.a2 || BASE.a2, e: 1.2 }], on: [0, 1, 2, 3, 4].map(i => [.7 + i * .05, (f, G) => { const h = G.hero.pos.clone(); h.y += 1; const s = (i - 2) * 1.5; h.x += cos(f.yaw) * s; h.z -= sin(f.yaw) * s; const p = f.pos.clone(); p.y += 1.3; G.threat?.shoot({ from: p, to: h, speed: 15, style: 'shard', size: .75, atk: f.atk * .6, color: f.accent, owner: f }); say('ice'); }]) },
    chain(C, 'field', [['burst', 1.15]], { ranged: true, phase: 2, r: [0, 13], w: 3, cd: 15, rec: 1.4, end: 3.4, armor: true, nohit: true, say: 'charge', on: [[.15, (f, G) => { const o = { x: f.pos.x, z: f.pos.z, delay: 1.0, atk: f.atk * 1.1, color: f.accent, burst: 'ice', owner: f, kb: 6 }; G.threat?.zone({ ...o, r: 3.4 }); G.threat?.zone({ ...o, shape: 'ring', inner: 3.1, r: 6.6, wait: .8 }); G.threat?.zone({ ...o, shape: 'ring', inner: 6.3, r: 10.5, wait: 1.6 }); }], [2.9, (f, G) => { G.threat?.wave({ x: f.pos.x, z: f.pos.z, r: 11, speed: 9, atk: f.atk * .7, owner: f }); shake(G, .25); }]] })] },
  // 적비: 거칠고 빠르다. 불길을 끌고 다니며 몰아붙인다
  jeokbi: { spare: true, orbit: 3.6, reach: 2.9, run: 5, set: C => [...common(C),
    chain(C, 'blaze', [['skill', .85]], { ranged: true, r: [0, 8], w: 2.4, cd: 6, rec: .85, nohit: true, say: 'flame', on: [[.1, (f, G) => { f.mem.cn = G.threat?.zone({ x: f.pos.x, z: f.pos.z, shape: 'cone', yaw: f.yaw, arc: 1.5, r: 7.2, delay: .8, hold: 1.2, tick: .5, atk: f.atk * .8, color: f.accent, owner: f }); if (f.phase > 1) for (const s of [-1, 1]) G.threat?.zone({ x: f.pos.x, z: f.pos.z, shape: 'cone', yaw: f.yaw + s * 1.55, arc: 1.5, r: 7.2, delay: .8, wait: .65, atk: f.atk * .8, color: f.accent, owner: f }); }]] }),
    { id: 'embers', ranged: true, r: [4, 14], w: 1.6, cd: 5, T: .7, end: 1.2, rec: .5, keys: [], tl: [{ s: 0, T: .7, h0: .12, c: C.a1 || BASE.a1, e: 1.2 }], on: [-1, 0, 1].map((s, i) => [.7 + i * .08, (f, G) => { const a = atan2(G.hero.pos.x - f.pos.x, G.hero.pos.z - f.pos.z) + s * .4, p = f.pos.clone(); p.y += .9; G.threat?.shoot({ from: p, dir: V(sin(a), .02, cos(a)), speed: 10, homing: .8, size: .7, atk: f.atk * .65, color: f.accent, owner: f, end: q => G.threat?.zone({ x: q.p.x, z: q.p.z, r: 1.3, delay: .05, hold: 1.4, tick: .6, atk: f.atk * .35, color: f.accent, silent: true, quiet: true }) }); say('flame'); }]) },
    chain(C, 'dragon', [['burst', 1.15]], { ranged: true, phase: 2, r: [0, 13], w: 3, cd: 15, rec: 1.5, end: 3.5, armor: true, nohit: true, say: 'charge', on: [[.15, (f, G) => { for (let k = 0; k < 3; k++) for (let i = 0; i < 3; i++) line(f, G, f.yaw + i * PI / 3 + k * PI / 9, { x: f.pos.x - sin(f.yaw + i * PI / 3 + k * PI / 9) * 11, z: f.pos.z - cos(f.yaw + i * PI / 3 + k * PI / 9) * 11, r: 22, w: 1.05, delay: 1.0, wait: k * .85, atk: f.atk }); }], [3.0, (f, G) => { for (let i = 0; i < 2; i++) G.threat?.wave({ x: f.pos.x, z: f.pos.z, r: 11, speed: 9, delay: i * .5, atk: f.atk * .7, owner: f }); shake(G, .3); }]] })] },
};
export class Duelist extends Foe {
  constructor(scene, type, x, z, lv, spec) { // spec: { Model, gear:[무기, 옷], style, tune, scale }
    Duelist.next = spec; const st = spec.style; super(scene, type, x, z, lv, { scale: spec.scale || 1, names: [], idle: () => ({}), attacks: [], walk: 1.7, run: st.run || 4.4, back: 2, strafe: 1.5, orbit: st.orbit, reach: st.reach, leash: 14, sight: 14, cd: [.65, .8], accel: 8, turn: 1.1, dieT: st.spare ? 3.4 : 2.6, dieAt: st.spare ? 2.3 : 1.2, heavy: .25, phases: true, phaseT: 2.1, rate2: 1.12, headY: 1.55, moveAI: duelAI, onPhase: f => { f.mem.b = 0; }, phaseTick: st.phaseTick || rise, onCalm: f => { f.model.ph2 = 0; st.calm?.(f); }, dispose: f => f.free(), reset: f => { f.dashT = 0; if (f.model) { f.model.ph2 = 0; st.calm?.(f); } } });
    this.spec = spec; this.def.attacks = st.set(this.C);
  }
  build() {
    const s = Duelist.next, m = this.model = new s.Model(this.g.parent); this.C = m.clips || BASE; if (s.gear) m.setGear(...s.gear); s.tune?.(m); m.setArmed(false); m.setArmed(true); if (s.scale) m.root.scale.setScalar(s.scale); infect(m.scene, this.U); trim(m.scene); this.out = []; m.scene.traverse(o => o.userData.outline && this.out.push(o)); this.cast = []; m.scene.traverse(o => o.isMesh && o.castShadow && this.cast.push(o));
    this.rig = { yaw: null, out: null, mesh: { set castShadow(v) { } }, dispose() { }, world: (n, out, a = 0, b = 0, c = 0) => m.J[n].localToWorld(out.set(a, b, c)) }; this.st = { phase: 0, armed: true, floor: 0, ground: groundAt, power: .35 };
  }
  spawn() { super.spawn(); this.lines = this.out; this.ln = undefined; if (this.model) { this.model.root.position.copy(this.pos); this.model.root.rotation.y = this.yaw; this.model.resetPhysics(); this.model.from = null; } }
  anim(dt) {
    const m = this.model, s = this.st, a = this.A, sp = hypot(this.mv.x, this.mv.z); let clip = null, clipT = 0, mode = 'ground', yaw = this.yaw; this.dashT = max(0, (this.dashT || 0) - dt);
    if (this.dead) mode = 'dead'; else if (this.broken > 0) mode = 'dead'; else if (this.stagger > 0) mode = 'hurt'; else if (this.dashT > 0) { mode = 'dash'; yaw += this.dashA || 0; }
    else if (this.state === 'phase') { const c = this.C.burst || BASE.burst; clip = c; clipT = min(this.at * .55, (c.cast ?? .5) + .1); }
    else if (a?.tl) { if (a.air && this.at > a.air[0] && this.at < a.air[1]) mode = 'air'; else if (a.feint && this.at > .46 && this.at < .66) mode = 'dash'; else [clip, clipT] = clipAt(a.tl, this.at); }
    else if (sp > .25) { const r = angDiff(this.yaw, atan2(this.mv.x, this.mv.z)), back = abs(r) > PI * .6; this.wy = damp(this.wy || 0, clamp(back ? angDiff(PI, r) : r, -.8, .8), 8, dt); s.phase += (back ? -1 : 1) * dt * lerp(5, 12.4, smooth(0, 9, sp)) * smooth(.1, 1, sp); } if (sp <= .25 || clip) this.wy = damp(this.wy || 0, 0, 10, dt); yaw += this.wy || 0;
    s.pos = this.pos; s.yaw = yaw + (this.twist || 0); s.mode = mode; s.speed = clip || mode !== 'ground' ? 0 : sp; s.clip = clip; s.clipT = clipT; s.vy = a?.leap ? (this.at < (a.leap[0] + a.leap[1]) / 2 ? 4 : -4) : 0; s.floor = groundAt(this.pos.x, this.pos.z); s.power = this.dead ? 0 : clip ? 1 : this.phase > 1 ? .8 : .35; s.glide = false; s.flip = 0; s.lean = 0;
    m.update(dt, s); this.spec?.frame?.(this, dt);
  }
  place(b) { super.place(b); const m = this.model; if (!m) return; const v = this.g.visible && this.fade < .97; if (m.scene.visible !== v) m.scene.visible = v; if (b !== undefined) { this.lines.forEach(o => o.visible = true); this.ln = undefined; } const c = this.U.dis.value < .4; if (c !== this.cs) { this.cs = c; this.cast.forEach(o => o.castShadow = c); } }
  free() { this.model.scene.removeFromParent(); this.model.scene.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); }
}
function rise(f, G) { if (f.at > 1.0 && !f.mem.b) { f.mem.b = 1; say('phase'); G.threat?.wave({ x: f.pos.x, z: f.pos.z, r: 12, speed: 9, atk: f.atk * .6, owner: f }); shake(G, .3); G.fx?.burst(f.pos.clone().setY(f.pos.y + 1), 60, 6, { pal: f.pal, g: -1, size: .2 }); } if (f.at > .4) G.fx?.burst(f.pos.clone().setY(f.pos.y + .2), 2, 2.5, { pal: f.pal, g: -3, size: .24, life: .7 }); }
// 결투 간격: 상대가 칼을 뽑는 순간 비켜서고, 빈틈이면 곧바로 되받는다
function duelAI(f, G, dt, d, dist, want) {
  const h = G.hero, c = h.clip; f.evT = (f.evT ?? 1) - dt; if (c && c !== f.saw && dist < 3.8 && f.evT < 0 && f.dashT <= 0) { if (Math.random() < (f.phase > 1 ? .55 : .4)) { const s = Math.random() < .5 ? 1 : -1, k = Math.random() < .4 ? 0 : 1; const x = k ? d.z * s - d.x * .35 : -d.x, z = k ? -d.x * s - d.z * .35 : -d.z; f.v.x += x * 15; f.v.z += z * 15; f.dashT = .26; f.dashA = clamp(angDiff(f.yaw, atan2(x, z)), -1.5, 1.5); f.inv = .28; f.evT = 2.6 + Math.random() * 1.5; f.cd = .22; f.dust(G, 8); say('dodge'); } else f.evT = .8; } f.saw = c; if (f.dashT > 0) return; moveAI(f, G, dt, d, dist, want);
}
/* ---------- 모델 찾기: 명단에 인물이 있으면 그쪽, 없으면 대체 외형 ---------- */
const MUTE = { seorin: [{ blade: 0xcfeaff, mid: 0x58b8ff, core: 0xf2fbff, edge: 0x3a50d8 }, { robe: 0x1d2a50, inner: 0xd6dce8, under: 0x9fb0cc, trim: 0xc9d6e6, sash: 0x34568a, pants: 0x1a2136, wrap: 0x8fa0bc, leather: 0x39435c, jade: 0x7fd4ff, hem: 0x58b8ff, hem2: 0x3a50d8 }], jeokbi: [{ blade: 0xffd9b0, mid: 0xff5a2a, core: 0xfff0d8, edge: 0xb01818 }, { robe: 0x7a1518, inner: 0x2a1614, under: 0x3a1614, trim: 0xd8a040, sash: 0x1a1012, pants: 0x241416, wrap: 0x6a4a2c, leather: 0x4a2c1a, jade: 0xffa040, hem: 0xff5a2a, hem2: 0x8a1212 }] };
export async function duelSpec(type) {
  const c = ROSTER.find(r => r.id === type); if (c) try { return { Model: await c.load(), gear: [c.weapons[0], c.armors[0]], style: STYLE[type] }; } catch (e) { console.warn('결투자 모델을 부르지 못해 대체 외형을 쓴다', type, e); }
  const { Gildong } = await import('../gildong.js'); return { Model: Gildong, gear: MUTE[type], style: STYLE[type], tune: m => type === 'jeokbi' && m.wearHat?.(true) };
}
export { at, shake, line, damp, max, THREE };
