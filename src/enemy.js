import * as THREE from 'three';
import { V, sin, cos, PI, max, min, abs, pow, lerp, clamp, damp, smooth, angDiff, atan2, hypot, toon, mesh, lathe, sweepGeo } from './util.js';
import { swordMeshes } from './hero.js';
import { groundAt } from './world.js';

export const RED = { A: new THREE.Color(0xff9a60), B: new THREE.Color(0xff3a22), C: new THREE.Color(0x8a1060) };
// 삿갓을 쓴 그림자 무사
export class Enemy {
  constructor(scene, x, z, elite) {
    this.elite = elite; this.name = elite ? '흑풍 검귀' : '그림자 무사'; this.maxHp = elite ? 7200 : 2100; this.home = V(x, 0, z); this.scale = elite ? 1.38 : 1.08; this.atk = elite ? 190 : 95;
    this.U = { dis: { value: 0 }, hit: { value: 0 }, em: { value: new THREE.Color(elite ? 0xff5a1a : 0xb03bff) }, warn: { value: 0 } };
    const fx = { uniforms: this.U, fPars: 'uniform float dis,hit,warn;uniform vec3 em;' }, base = `{float d=length(vViewPosition);if(d<3.6){vec2 q=mod(floor(gl_FragCoord.xy),4.);float b=fract((q.x*5.+q.y*7.+mod(q.x+q.y,2.)*3.)/16.);if(b>.12+.88*smoothstep(2.6,3.6,d))discard;}}outgoingLight+=vec3(.55,.4,.34)*hit;outgoingLight+=vec3(1.,.12,.05)*warn*rimF*2.;if(dis>0.){float n=fb(vWp.xy*5.+vWp.z*4.);if(n<dis*.95)discard;outgoingLight+=em*4.*(1.-smoothstep(0.,.07,n-dis*.95));}`;
    const T = (c, o = {}) => toon(c, { rim: .5, ...fx, ...o, fOut: (o.fOut || '') + base });
    const cloth = T(elite ? 0x2a1a1c : 0x23202c, { side: THREE.DoubleSide, fOut: `{float f=fb(vec2(vU.x*16.,vU.y*4.+uTime*.8));float e=smoothstep(.62,1.05,1.-vU.y+f*.4-.12);outgoingLight+=em*e*2.2;if(vU.y<.02+f*.2-.06)discard;}` }), dark = T(elite ? 0x3d1f1f : 0x302a3c), straw = T(elite ? 0x5a2320 : 0x8a734c), mask = T(0xe9e2da), metal = T(0xaeb4c4, { gloss: 1 });
    this.g = new THREE.Group(); this.g.rotation.order = 'YXZ'; scene.add(this.g); const B = this.b = new THREE.Group(); this.g.add(B); B.scale.setScalar(this.scale);
    const cl = lathe([[.36, .12], [.31, .35], [.24, .62], [.17, .92], [.165, 1.0], [.2, 1.22], [.19, 1.32], [.07, 1.42]], .86, 28); mesh(cl, cloth, B);
    mesh(lathe([[.176, 0], [.186, .03], [.176, .07]], .88), T(elite ? 0xb5842f : 0x5b3f86), B, [0, .92, 0]);
    this.head = new THREE.Group(); this.head.position.y = 1.5; B.add(this.head); mesh(new THREE.SphereGeometry(.1, 16, 12), dark, this.head);
    const mk = new THREE.SphereGeometry(.1, 18, 12, 0, PI * 2, 0, 1.25); mk.rotateX(PI / 2); mk.scale(.88, 1.12, .6); mesh(mk, mask, this.head, [0, -.02, .055]);
    const eye = new THREE.MeshBasicMaterial({ color: new THREE.Color(elite ? 0xff7a1a : 0xff2a3a).multiplyScalar(4) }); this.eyes = [];
    for (const s of [-1, 1]) { const e = mesh(sweepGeo([[s * .018, -.012, 0], [s * .036, -.002, -.002], [s * .058, .012, -.014]], .009, .004, V(0, 0, 1), 6, 5, u => sin(u * PI * .85 + .3)), eye, this.head, [0, 0, .122], false); this.eyes.push(e); }
    const hat = lathe([[.33, 0], [.345, .008], [.2, .075], [.06, .15], [.001, .175]], 1, 28); const ht = mesh(hat, straw, this.head, [0, .055, 0]); ht.rotation.x = .12; straw.side = THREE.DoubleSide;
    for (const s of [-1, 1]) mesh(sweepGeo([[s * .12, 0, 0], [s * .125, -.12, .03], [s * .1, -.3, .05]], .012, .003, V(0, 0, 1), 8, 5, u => 1), T(elite ? 0xb5842f : 0x7a2a4a), this.head);
    this.arm = {}; for (const [k, s] of [['R', -1], ['L', 1]]) { const a = new THREE.Group(); a.rotation.order = 'YXZ'; a.position.set(s * .19, 1.27, 0); B.add(a); mesh(lathe([[.1, -.5], [.085, -.4], [.065, -.2], [.07, 0], [.03, .06]], 1, 14), dark, a); mesh(new THREE.SphereGeometry(.036, 10, 8), T(0x1a1720), a, [0, -.52, 0]); this.arm[k] = a; if (elite) { const p = mesh(new THREE.SphereGeometry(.105, 14, 8, 0, PI * 2, 0, 1.3), metal, a, [0, .02, 0]); p.rotation.z = -s * .35; } }
    const sw = new THREE.Group(); sw.position.y = -.53; sw.rotation.x = .9; this.arm.R.add(sw); this.bladeM = new THREE.MeshStandardMaterial({ color: 0x9aa0b4, metalness: .6, roughness: .3, emissive: 0xff2a10, emissiveIntensity: .05 }); swordMeshes(sw, this.bladeM, dark, metal, false); sw.scale.setScalar(elite ? 1.35 : 1.05); this.sw = sw;
    this.lines = []; this.g.traverse(o => o.userData.outline && this.lines.push(o)); this.pos = V(); this.v = V(); this.spawn();
  }
  spawn() { this.pos.copy(this.home); this.pos.y = groundAt(this.pos.x, this.pos.z); this.hp = this.maxHp; this.state = 'idle'; this.t = Math.random() * 3; this.cd = 1; this.dead = false; this.U.dis.value = 1; this.appear = 1; this.yaw = atan2(-this.pos.x, 40 - this.pos.z); this.stagger = 0; this.hurtT = 0; this.v.set(0, 0, 0); this.g.visible = true; this.combo = 0; }
  hit(dmg, dir, force) { this.hp -= dmg; this.U.hit.value = 1; this.hurtT = .3; if (this.state === 'idle') this.state = 'chase'; this.v.addScaledVector(dir, force * (this.elite ? .35 : 1)); if (force > 5 && !this.elite || force > 9) { this.stagger = this.elite ? .4 : .55; if (this.state !== 'idle') { this.state = 'chase'; this.cd = max(this.cd, .6); } } if (this.hp <= 0 && !this.dead) { this.dead = true; this.deadT = 0; return true; } return false; }
  update(dt, game) {
    const h = game.hero, d = V(h.pos.x - this.pos.x, 0, h.pos.z - this.pos.z), dist = d.length(); d.normalize(); this.t += dt; const U = this.U; U.hit.value = max(0, U.hit.value - dt * 6); this.hurtT -= dt;
    if (this.dead) { this.deadT += dt; U.dis.value = smooth(.15, 1.3, this.deadT); this.b.rotation.x = -smooth(0, .5, this.deadT) * .5; if (this.deadT > 1.3) this.g.visible = false; if (this.deadT > 9 && dist > 6) this.spawn(); this.pos.addScaledVector(this.v, dt); this.v.multiplyScalar(Math.exp(-5 * dt)); this.place(0); return; }
    if (this.appear > 0) { this.appear -= dt * .9; U.dis.value = max(0, this.appear); }
    this.cd -= dt; this.stagger -= dt; const reach = 2.1 * this.scale; let want = 0, aR = [-.35, -.35], aL = [.1, .3], tw = 0; const st = this.state;
    if (this.stagger > 0) { aR = [.4, -.8]; aL = [-.6, .8]; tw = -.35; }
    else if (st === 'idle') { if (dist < (this.elite ? 9.5 : 11) && !h.dead) this.state = 'chase'; const b = V().subVectors(this.home, this.pos).setY(0); if (b.length() > 1) { want = 1.6; d.copy(b.normalize()); } else d.set(sin(this.yaw), 0, cos(this.yaw)); }
    else if (st === 'chase') { if (h.dead || dist > 24) this.state = 'idle'; if (dist > reach) want = this.elite ? 3.4 : 2.9; else if (dist < 1.1) want = -1.2; if (dist < reach + .4 && this.cd <= 0 && game.canAttack(this)) { this.state = 'wind'; this.t = 0; game.warn(this); } }
    else if (st === 'wind') { const T = this.elite ? .72 : .85; aR = [-2.9, -.4]; aL = [-.8, .7]; tw = -.18; U.warn.value = this.t / T; if (this.t > T) { this.state = 'strike'; this.t = 0; this.v.addScaledVector(d, 7.5); this.did = false; } }
    else if (st === 'strike') { aR = [-.5, .5]; aL = [.7, .5]; tw = .4; U.warn.value = 0; if (!this.did && this.t > .07) { this.did = true; game.enemyStrike(this); } if (this.t > .5) { if (this.elite && this.combo < 1) { this.combo++; this.state = 'wind'; this.t = .3; } else { this.combo = 0; this.state = 'chase'; this.cd = (this.elite ? 1.3 : 1.8) + Math.random() * 1.4; } } }
    if (st !== 'wind') U.warn.value = 0;
    if (st !== 'strike') this.yaw += angDiff(this.yaw, atan2(d.x, d.z)) * min(1, dt * (st === 'wind' ? 4 : 7));
    this.pos.addScaledVector(d, want * dt).addScaledVector(this.v, dt); this.v.multiplyScalar(Math.exp(-6 * dt)); game.collide(this.pos, .35 * this.scale, this);
    const k = st === 'strike' ? 30 : 9, A = this.arm; A.R.rotation.x = damp(A.R.rotation.x, aR[0], k, dt); A.R.rotation.y = damp(A.R.rotation.y, aR[1], k, dt); A.L.rotation.x = damp(A.L.rotation.x, aL[0], k, dt); A.L.rotation.y = damp(A.L.rotation.y, aL[1], k, dt); A.R.rotation.z = -.15; A.L.rotation.z = .15;
    this.b.rotation.x = damp(this.b.rotation.x, tw + abs(want) * .06 * Math.sign(want), 12, dt); this.sw.rotation.x = damp(this.sw.rotation.x, st === 'strike' ? 1.45 : .8, k, dt); this.bladeM.emissiveIntensity = .05 + U.warn.value * 3; this.place(sin(game.time * 2 + this.home.x) * .04);
  }
  place(b) { const ln = this.U.dis.value < .05 && !this.close; // close: 카메라 바로 앞이라 비쳐 보이는 중
    if (ln !== this.ln) { this.ln = ln; this.lines.forEach(o => o.visible = ln); } const y = groundAt(this.pos.x, this.pos.z); this.pos.y = damp(this.pos.y, y, 14, .016); this.g.position.set(this.pos.x + (this.hurtT > .15 ? (Math.random() - .5) * .06 : 0), this.pos.y + b, this.pos.z); this.g.rotation.y = this.yaw; }
}
export { makeFoe, makeFoeAsync, preloadFoe, FOES } from './foes/index.js';
