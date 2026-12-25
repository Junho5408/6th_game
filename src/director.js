// 이야기 진행: story.js의 단계를 하나씩 실행한다. 대화 무대(카메라·표정), 싸움, 찾기, 우두머리, 합류, 보물 상자, 끝없는 비경
import * as THREE from 'three';
import { V, sin, cos, PI, max, min, abs, clamp, lerp, damp, smooth, atan2, hypot, angDiff, toon, mesh, lathe } from './util.js';
import { CHARS } from './data.js';
import { CHAPTERS, SPEAK, HINT } from './story.js';
import { NPC } from './npc.js';
import { S, save, gainExp, treasure } from './save.js';
import { groundAt, colliders } from './world.js';
import { sfx } from './audio.js';
import { music } from './music.js';

const $ = id => document.getElementById(id), who = id => CHARS.find(c => c.id === id) || NPC[id], glow = (c, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
const beamMat = c => { const m = glow(c); m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('void main() {', 'varying float vy;void main() {vy=uv.y;'); s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying float vy;void main() {').replace('#include <opaque_fragment>', 'diffuseColor.a*=pow(1.-vy,2.2)*smoothstep(0.,.04,vy);\n#include <opaque_fragment>'); }; return m; };
export function director({ G, scene, hero, fx, ui, api }) {
  const st = { gap: 0, ch: 0, i: 0, step: null, run: null, t: 0, busy: false, trial: null }, actors = [], things = [], P = V(), Q = V(), D = {};
  const A = () => G.areaInfo, touch = document.body.classList.contains('touch');
  const spot = at => { const a = A(); if (at === 'spawn') return [a.spawn[0], a.spawn[1]]; if (at === 'arena') return [a.arena[0], a.arena[1]]; const m = /^(camp|npc)(\d)$/.exec(at || ''); if (m) { const L = m[1] === 'camp' ? a.camps : a.npc; return L[min(+m[2], L.length - 1)]; } return [hero.pos.x, hero.pos.z]; };
  /* ---------- 표식 ---------- */
  const mk = new THREE.Group(); scene.add(mk); mk.visible = false; const mb = new THREE.Mesh(new THREE.CylinderGeometry(.55, .8, 16, 28, 1, true).translate(0, 8, 0), beamMat(0xffc060)), mr = new THREE.Mesh(new THREE.RingGeometry(1.5, 1.72, 48).rotateX(-PI / 2), glow(0xffc060, 1.2)); mb.material.opacity = .5; mk.add(mb, mr);
  const mark = (x, z, r = 3) => { st.goal = { x, z, r }; mk.visible = true; mk.position.set(x, groundAt(x, z) + .08, z); }, unmark = () => { st.goal = null; mk.visible = false; };
  /* ---------- 물건: 찾을 것, 보물 상자, 봉인석 ---------- */
  const paper = new THREE.PlaneGeometry(.34, .46, 6, 6); { const p = paper.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, sin(p.getY(i) * 9) * .03); paper.computeVertexNormals(); }
  const mats = { paper: toon(0xe9dcc0, { side: THREE.DoubleSide, emissive: 0xffc060, ei: .35 }), wood: toon(0x5a2f22, { rim: .3 }), gold: toon(0xd8a850, { rim: .4, metal: 1 }), seal: toon(0x7fd8ff, { rim: 1, emissive: 0x2a90d8, ei: .9, gloss: 1.5 }) };
  const boxG = (w, h, d) => new THREE.BoxGeometry(w, h, d, 1, 1, 1), lidG = new THREE.CylinderGeometry(.36, .36, 1.06, 18, 1, false, 0, PI).rotateZ(PI / 2).rotateX(-PI / 2);
  function thing(kind, x, z, o = {}) {
    const g = new THREE.Group(); g.position.set(x, groundAt(x, z), z); scene.add(g); const t = { kind, g, x, z, t: Math.random() * 9, ...o };
    if (kind === 'find') { t.m = mesh(paper, mats.paper, g, [0, 1.05, 0]); const b = new THREE.Mesh(new THREE.CylinderGeometry(.12, .2, 5, 14, 1, true).translate(0, 2.5, 0), beamMat(0xffd890)); b.material.opacity = .55; g.add(b); }
    if (kind === 'chest') { const r = o.yaw ?? 0; g.rotation.y = r; mesh(boxG(1.06, .5, .72), mats.wood, g, [0, .27, 0]); t.lid = new THREE.Group(); t.lid.position.set(0, .52, -.36); g.add(t.lid); mesh(lidG, mats.wood, t.lid, [0, 0, .36]); for (const s of [-.42, 0, .42]) { mesh(boxG(.08, .53, .75), mats.gold, g, [s, .275, 0]); mesh(new THREE.CylinderGeometry(.378, .378, .08, 18, 1, false, 0, PI).rotateZ(PI / 2).rotateX(-PI / 2), mats.gold, t.lid, [s, 0, .36]); } mesh(boxG(.2, .2, .08), mats.gold, g, [0, .45, .38]); t.b = new THREE.Mesh(new THREE.CylinderGeometry(.3, .55, 3, 18, 1, true).translate(0, 1.6, 0), beamMat(0xffd070)); t.b.material.opacity = .28; g.add(t.b); colliders.push(t.col = { x, z, r: .62, y: g.position.y }); }
    if (kind === 'seal') { t.m = mesh(new THREE.OctahedronGeometry(.42, 0).scale(.72, 1.35, .72), mats.seal, g, [0, 1.6, 0]); t.r = mesh(new THREE.TorusGeometry(.62, .02, 8, 48), mats.gold, g, [0, 1.6, 0]); const b = new THREE.Mesh(new THREE.CylinderGeometry(.4, .7, 14, 24, 1, true).translate(0, 7, 0), beamMat(0x70c8ff)); b.material.opacity = .5; g.add(b); }
    things.push(t); return t;
  }
  const drop = t => { const i = things.indexOf(t); if (i >= 0) things.splice(i, 1); t.g.removeFromParent(); t.g.traverse(o => o.isMesh && ![paper, lidG].includes(o.geometry) && o.geometry.dispose()); if (t.col) { const k = colliders.indexOf(t.col); if (k >= 0) colliders.splice(k, 1); } };
  /* ---------- 대화 무대 ---------- */
  const talk = $('talk'), tn = talk.querySelector('b'), tt = talk.querySelector('small'), tx = talk.querySelector('p'); let L = null;
  function mood(m, kind, talking, dt) { // 대화 중 표정: 깜빡임 + 기분 + 입 움직임
    if (!m.bodyR?.faces.length) return; const e = m.stage ||= { b: 1 + Math.random() * 3 }; e.b -= dt; if (e.b < -.15) e.b = 1.6 + Math.random() * 3; e.t = (e.t || 0) + dt; const f = talking ? max(0, sin(e.t * 17) * .5 + sin(e.t * 11.3) * .35 + .1) * .55 : 0;
    const w = { smile: kind === 'smile' ? .75 : .1, browAngry: kind === 'angry' ? .85 : 0, eyeAngry: kind === 'angry' ? .4 : 0, browSad: kind === 'sad' ? .85 : 0, frown: kind === 'sad' || kind === 'angry' ? .2 : 0, mouthA: f * .8, mouthE: f * .35, close: e.b < 0 ? 1 : kind === 'sad' ? .12 : 0 }; m.bodyR.express(w, dt);
  }
  const idle = (a, dt) => { const m = a.model, tk = a.id === st.speaker, y = a.yaw; m.express = (d) => mood(m, a.id === st.speaker ? st.mood : 'none', tk && st.typing, d); a.t += dt; m.update(dt, { pos: a.pos, yaw: y, mode: 'ground', speed: 0, phase: 0, vy: 0, armed: false, glide: false, clip: null, clipT: 0, flip: 0, lean: 0, floor: a.pos.y, ground: groundAt, power: .1 }); };
  function clearActors() { for (const a of actors) { delete a.model.express; if (a.model !== G.model) a.model.scene.visible = false; } actors.length = 0; delete G.model.express; }
  async function stage(ids, at) { // 인물들을 불러 둥글게 세운다
    if (S.own.includes('unhwi') && G.char.id !== 'unhwi') await api.setChar('unhwi'); const list = ids.filter(i => who(i) && i !== 'unhwi'), M = []; for (const id of list) M.push(await api.model(id));
    clearActors(); hero.clip = null; hero.vel.set(0, 0, 0); hero.speed = 0; hero.armT = 0; if (at && at !== 'here') { const [x, z] = spot(at); hero.pos.set(x, groundAt(x, z), z); }
    let best = hero.yaw, bs = 1e9; for (let k = 0; k < 16; k++) { const y = hero.yaw + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * PI / 8; let s = k * .12; for (const d of [1.2, 2.2, 3.4]) for (const q of [-.5, 0, .5]) { const x = hero.pos.x + sin(y + q) * d, z = hero.pos.z + cos(y + q) * d; s += abs(groundAt(x, z) - hero.pos.y) * 3; for (const c of colliders) if (hypot(c.x - x, c.z - z) < c.r + .5) s += 4; } if (s < bs) { bs = s; best = y; } } hero.yaw = best;
    list.forEach((id, i) => { const q = list.length === 1 ? 0 : (i / (list.length - 1) - .5) * (list.length === 2 ? .95 : 1.45), r = list.length > 2 ? 2.25 : 1.95, y = best + q, x = hero.pos.x + sin(y) * r, z = hero.pos.z + cos(y) * r, m = M[i], a = { id, model: m, pos: V(x, groundAt(x, z), z), yaw: y + PI, t: i }; actors.push(a); m.scene.visible = true; m.setGear(...api.gearOf(id)); m.armed = undefined; m.setArmed(false); if (NPC[id] && m.sword && id === 'heukya') m.sword.visible = false; m.sway.y = a.yaw; m.root.position.copy(a.pos); m.root.rotation.y = a.yaw; m.resetPhysics(); });
    G.model.express = d => mood(G.model, st.speaker === G.char.id ? st.mood : 'none', st.speaker === G.char.id && st.typing, d);
  }
  const face = id => { if (id === G.char.id) return [hero.pos, hero.yaw, G.model]; const a = actors.find(a => a.id === id); if (a) return [a.pos, a.want ?? a.yaw, a.model]; const e = G.enemies.find(e => e.type === id || e.elite && !who(id)); return e ? [e.pos, e.yaw, e] : null; };
  function shot(id, cut = true) { // 말하는 이를 듣는 이의 어깨 너머에서 잡는다
    const f = face(id), n = L.n; if (!f || id === 'sys' || id === 'voice') { const a = hero.yaw + 2.55 + n * .4, d = actors.length ? 4.6 : 4.2; return G.shot = { p: hero.pos.clone().add(V(sin(a) * d, 2.1, cos(a) * d)), l: hero.pos.clone().add(V(sin(hero.yaw) * .9, 1.15, cos(hero.yaw) * .9)), v: V(sin(a + 1.57) * .10, 0, cos(a + 1.57) * .10), fov: 40, cut }; }
    const [p, y, m] = f, h = m.J ? m.J.head.getWorldPosition(Q).y - p.y + .055 : (m.headY || 1.55 * (m.scale || 1)), big = m.J ? 1 : max(1, (m.scale || 1) * 1.25), wide = n % 4 === 3 && actors.length > 1, s = n % 2 ? 1 : -1, a = y + s * (wide ? .62 : .36), d = (wide ? 3.1 : 1.65) * big, tall = innerWidth < innerHeight ? 1.35 : 1;
    const l = p.clone().setY(p.y + h - .06 * d), side = V(cos(a), 0, -sin(a)).multiplyScalar(-s * .16 * d * (innerWidth < innerHeight ? 0 : 1)); return G.shot = { p: p.clone().add(V(sin(a) * d * tall, h + .02, cos(a) * d * tall)), l: l.add(side), v: V(sin(a) * -.035, 0, cos(a) * -.035), fov: 32, cut };
  }
  function line(k) {
    const x = L.list[k]; L.k = k; L.c = 0; L.t = 0; L.n++; const [id, text, md] = x; st.speaker = id; st.mood = md || 'none'; st.typing = true; const c = who(id), s = SPEAK[id]; tn.textContent = c ? c.name : s?.[0] || ''; tt.textContent = c ? c.title : s?.[1] || ''; tx.textContent = ''; talk.classList.toggle('narr', id === 'sys');
    for (const a of actors) { const f = face(id); if (a.id !== id && f) a.want = atan2(f[0].x - a.pos.x, f[0].z - a.pos.z); else a.want = atan2(hero.pos.x - a.pos.x, hero.pos.z - a.pos.z); }
    const me = actors.find(a => a.id === id); if (me) { me.yaw += angDiff(me.yaw, me.want) * .75; } shot(id);
  }
  D.talk = (list, done) => { L = { list, done, n: -1 }; G.stage = true; for (const t of things) if (t.kind === 'chest') t.g.visible = false; talk.hidden = false; $('hud').classList.add('talking'); document.exitPointerLock?.(); music.mood('calm'); line(0); };
  D.next = () => { if (!L || L.hold > 0) return; const s = L.list[L.k][1]; if (L.c < s.length) { L.c = s.length; tx.textContent = s; st.typing = false; return; } sfx('open'); L.k + 1 < L.list.length ? line(L.k + 1) : endTalk(); };
  D.skip = () => L && endTalk();
  function endTalk() { const f = L.done; L = null; G.stage = false; G.shot = null; st.speaker = null; talk.hidden = true; $('hud').classList.remove('talking'); clearActors(); G.camYaw = hero.yaw; api.relock(); f?.(); }
  /* ---------- 싸움 ---------- */
  const ring = (n, k, r) => { const a = n / k * PI * 2 + .6; return [sin(a) * r, cos(a) * r]; };
  async function wave(list, [x, z], r = 5.2) {
    const L0 = []; for (const [type, n] of list) for (let i = 0; i < n; i++) L0.push(type); const out = []; for (const [i, type] of L0.entries()) { const [dx, dz] = ring(i, L0.length, r); out.push(await api.foe(type, x + dx, z + dz, st.lv)); }
    for (const e of out) { e.noRespawn = true; e.yaw = atan2(hero.pos.x - e.pos.x, hero.pos.z - e.pos.z); G.enemies.push(e); fx.burst(e.pos.clone().setY(e.pos.y + 1), 14, 2.4, { g: -1, size: .2, life: .6, pal: api.RED }); } return out;
  }
  const alive = () => G.enemies.some(e => !e.dead), heal = (k, all) => api.heal(k, all);
  D.onKill = e => { const x = Math.round((e.exp || (e.elite ? 420 : 34)) * (1 + .22 * (st.lv - 1))), up = gainExp(x); if (e.elite) S.ore += 6; else if (Math.random() < .3) { S.ore++; ui.text(e.pos.clone().setY(e.pos.y + 1.2), '현철 +1', 'ok'); } if (!e.elite && S.pills < 5 && Math.random() < .1) { S.pills++; ui.text(e.pos.clone().setY(e.pos.y + 1.6), '환약 +1', 'ok'); } if (up) { api.levelUp(); ui.card('경지', `${S.lv}단에 올랐습니다`, '공격력과 생명력이 올랐습니다', 2.6); sfx('level'); } ui.stat(); };
  /* ---------- 단계 ---------- */
  const T = {
    say: { async enter(s) { await api.fade(1, .25); await stage(s.with || [], s.at); await api.fade(0, 0); D.talk(s.say, () => D.advance()); }, update() { } },
    go: { enter(s) { const [x, z] = spot(s.go); mark(x, z, 4.5); }, update() { return hypot(hero.pos.x - st.goal.x, hero.pos.z - st.goal.z) < st.goal.r; } },
    fight: { enter(s) { const p = spot(s.at); mark(...p, 9); st.w = -1; st.p = p; }, update(s) {
      if (st.w < 0) { if (hypot(hero.pos.x - st.p[0], hero.pos.z - st.p[1]) > 9.5) return; } else if (alive()) { api.leash(st.p, 24); return; }
      if (st.gap > 0) return; if (st.w + 1 >= s.fight.length) return true; st.w++; st.gap = 1; unmark(); st.busy = true; wave(s.fight[st.w], st.p).then(L => { L.forEach(e => e.state = 'chase'); st.busy = false; }); ui.goal(s.goal, s.fight.length > 1 ? `${st.w + 1} / ${s.fight.length}` : ''); } },
    find: { enter(s) { const a = A(), k = min(a.camps.length - 1, D.lastCamp || 0), pts = []; for (let i = 0; i < s.find; i++) { const c = a.finds?.[i] || (i === 0 ? a.camps[k] : i === 1 ? a.camps[min(k + 1, a.camps.length - 1)] : a.camps[max(0, k - 1)]), q = i * 2.1 + k + .8; pts.push([c[0] + sin(q) * (i > 2 ? 3 : 5), c[1] + cos(q) * (i > 2 ? 3 : 5)]); } st.items = pts.map(([x, z]) => thing('find', x, z, { name: s.name })); st.got = 0; ui.goal(s.goal, `0 / ${s.find}`); }, update(s) {
      let b = null, bd = 1e9; for (const t of st.items) if (!t.got) { const d = hypot(t.x - hero.pos.x, t.z - hero.pos.z); if (d < 1.5) { t.got = 1; st.got++; sfx('chest'); fx.burst(t.g.position.clone().setY(t.g.position.y + 1), 30, 3, { g: -1, size: .14 }); drop(t); ui.goal(s.goal, `${st.got} / ${s.find}`); ui.toast(`${s.name} ${st.got} / ${s.find}`, 1.4); } else if (d < bd) { bd = d; b = t; } } if (b) mark(b.x, b.z, 1.5); return st.got >= s.find; } },
    boss: { async enter(s) { const [x, z] = spot('arena'); st.p = [x, z]; mark(x, z, A().arena[2] - 2); st.phase = 0; S.pills = max(S.pills, 3); ui.stat(); }, update(s) {
      if (st.phase === 0) { if (hypot(hero.pos.x - st.p[0], hero.pos.z - st.p[1]) > A().arena[2] - 1) return; st.phase = 1; unmark(); st.busy = true; (async () => { const quick = st.retry; if (!quick) await api.fade(1, .25); const y = atan2(st.p[0] - hero.pos.x, st.p[1] - hero.pos.z), e = await api.foe(s.boss, st.p[0] + sin(y) * 3, st.p[1] + cos(y) * 3, st.lv); e.noRespawn = true; e.elite = true; e.yaw = y + PI; G.enemies.push(e); st.boss = e; if (quick) { e.state = 'chase'; st.phase = 2; st.busy = false; return; } if (S.own.includes('unhwi') && G.char.id !== 'unhwi') await api.setChar('unhwi'); hero.yaw = y; hero.vel.set(0, 0, 0); e.appear = 0; e.U && (e.U.dis.value = 0); await api.fade(0, 0); st.busy = false; D.talk(s.intro, () => { st.phase = 2; e.state = 'chase'; e.cd = 1.4; ui.skill(e.name, ''); music.mood('boss'); }); })(); return; }
      if (st.phase === 1) return; music.mood('boss'); api.leash(st.p, A().arena[2] + 9); if (s.half && !st.half && st.boss.phase === 2) { st.half = true; const [a, b] = s.half[0]; ui.sub(SPEAK[a]?.[0] || who(a)?.name, b, 4.2); }
      if (st.boss.dead) { if (!st.end) { st.end = 1; st.gap = 3.2; if (st.i > 0 && !CHAPTERS[st.ch].steps.slice(st.i + 1).some(q => q.boss)) st.seal = thing('seal', st.p[0], st.p[1]); } return st.gap <= 0; } } },
    join: { enter(s) { for (const id of s.join) { if (!S.own.includes(id)) S.own.push(id); if (S.party.length < 4 && !S.party.includes(id)) S.party.push(id); } api.party(); sfx('level'); ui.card('동행', s.join.map(i => who(i).name).join(', '), S.own.length > 4 ? '봇짐에서 함께 다닐 네 명을 고를 수 있습니다' : '숫자 키나 얼굴을 누르면 교대합니다', 3.6); st.gap = 3; }, update() { return st.gap <= 0; } },
    end: { enter() { S.end = true; save(); api.ending(); }, update() { } },
  };
  const kind = s => ['say', 'fight', 'find', 'boss', 'join', 'end', 'go'].find(k => k in s);
  D.begin = async (ch, i = 0, replay = false) => { Object.assign(st, { gap: 0, ch, i, replay, trial: null, step: null, busy: true, lv: CHAPTERS[ch].lv }); D.lastCamp = 0; unmark(); [...things].forEach(drop); const rest = CHAPTERS[ch].steps.slice(i); await api.travel(CHAPTERS[ch].area, i ? place(ch, i) : null, rest.flatMap(q => q.with || []), rest.filter(q => q.boss).map(q => q.boss)); chests(); st.busy = false; ui.chapter(CHAPTERS[ch]); if (i === 0) { ui.card(CHAPTERS[ch].no, CHAPTERS[ch].name, A().name, 4); st.gap = 2.2; } st.pend = true; };
  const place = (ch, i) => { for (let k = i - 1; k >= 0; k--) { const s = CHAPTERS[ch].steps[k], at = s.go || s.at; if (/^camp|^npc/.test(at || '')) { const m = /(\d)/.exec(at); if (at[0] === 'c') D.lastCamp = +m[1]; return at; } } return null; };
  function enter() { const s = CHAPTERS[st.ch].steps[st.i]; Object.assign(st, { step: s, k: kind(s), t: 0, gap: 0, w: -1, done: false, end: 0, half: false, phase: 0, pend: false }); if (/^camp/.test(s.at || s.go || '')) D.lastCamp = +/(\d)/.exec(s.at || s.go)[1]; if (!st.replay && !S.free) { S.ch = st.ch; S.step = st.i; S.best = max(S.best, st.ch); save(); } ui.goal(s.goal || '', ''); if (s.hint) ui.hint(HINT[s.hint][touch ? 1 : 0]); st.busy = true; Promise.resolve(T[st.k].enter(s)).then(() => st.busy = false); }
  D.advance = () => { unmark(); st.retry = false; heal(.35); music.mood('calm'); if (st.seal && st.k === 'say') { sfx('chest'); fx.burst(st.seal.g.position.clone().setY(st.seal.g.position.y + 1.6), 80, 5, { g: -1 }); drop(st.seal); st.seal = null; ui.card('봉인석', CHAPTERS[st.ch].seal, ['다섯 가운데 첫 번째', '다섯 가운데 두 번째', '다섯 가운데 세 번째', '다섯 가운데 네 번째', '다섯을 모두 모았습니다'][min(4, st.ch)], 3); } st.i++; if (st.i >= CHAPTERS[st.ch].steps.length) return chapterEnd(); st.step = null; st.pend = true; st.gap = .6; };
  function chapterEnd() { st.step = null; if (st.replay) { ui.toast('다시 보기를 마쳤습니다', 2); return D.begin(S.ch, S.step); } S.ch = st.ch + 1; S.step = 0; S.best = max(S.best, S.ch); S.pills = max(S.pills, 3); save(); D.begin(S.ch, 0); }
  D.fail = () => { // 모두 쓰러짐: 이번 단계 처음부터
    if (st.trial) { ui.card('비경', `${st.trial.floor}층에서 쓰러졌습니다`, `가장 높이 오른 곳은 ${S.trial}층입니다`, 3.5); const t = st.trial; st.trial = null; api.revive(); return D.begin(S.ch, S.step); }
    clearFoes(); (st.items || []).forEach(drop); st.items = null; api.revive(); if (S.free || st.k == null) return; if (st.seal) { drop(st.seal); st.seal = null; } st.retry = true; const p = st.k === 'boss' ? spot('camp2') : st.step?.at ? spot(st.step.at) : null, sp = place(st.ch, st.i); api.put(p && st.k === 'boss' ? 'camp2' : sp); const r = st.retry; enter(); st.retry = r; };
  const clearFoes = () => { for (const e of G.enemies) e.dispose ? e.dispose() : e.g.removeFromParent(); G.enemies.length = 0; G.lock = null; G.threat?.clear(); }; D.clearFoes = clearFoes;
  /* ---------- 보물 상자 ---------- */
  function chests() { A().chests?.forEach(([x, z], i) => { const id = `${G.area}.${i}`; if (!S.chest[id] || S.free) thing('chest', x, z, { id, yaw: atan2((A().camps[min(i, A().camps.length - 1)][0] - x), (A().camps[min(i, A().camps.length - 1)][1] - z)) }); }); }
  D.near = () => { let b = null, d = 2.2; for (const t of things) if (t.kind === 'chest' && !t.open) { const q = hypot(t.x - hero.pos.x, t.z - hero.pos.z); if (q < d) { d = q; b = t; } } return b; };
  D.act = () => { const t = D.near(); if (!t || G.stage || G.enemies.some(e => !e.dead && e.state !== 'idle')) return false; t.open = .01; S.chest[t.id] = 1; sfx('chest'); fx.burst(t.g.position.clone().setY(t.g.position.y + .8), 60, 4, { g: 1, size: .16 }); const g = treasure(), o = 3 + ((Math.random() * 3) | 0); S.ore += o; if (g) ui.card('보물', g[3].name, `${g[0].name}의 ${g[1] === 'w' ? '무기와' : '옷과'} 현철 ${o}개`, 3.4); else { S.ore += 4; ui.card('보물', `현철 ${o + 4}개`, '무기와 옷을 벼리는 데 씁니다', 3); } ui.stat(); save(); return true; };
  /* ---------- 끝없는 비경 ---------- */
  const POOL = [['warrior', 1], ['archer', 1], ['spear', 1], ['assassin', 2], ['shield', 3], ['caster', 3], ['bandit', 4], ['scorpion', 4], ['lantern', 5], ['wraith', 5], ['guard', 7], ['mage', 7]], BOSS = ['heukpung', 'tiger', 'seorin', 'jeokbi', 'colossus', 'dancer', 'heukya'];
  D.trial = async (area) => { Object.assign(st, { step: null, k: null, pend: false, busy: true }); unmark(); [...things].forEach(drop); await api.travel(area, null); const [x, z] = spot('arena'); hero.pos.set(x, groundAt(x, z), z + 3); st.trial = { floor: 0, t: 1.5 }; st.busy = false; ui.chapter({ no: '', name: '흑무 비경' }); ui.goal('밀려오는 적을 버티며 오르기', ''); };
  function trial(dt) { const t = st.trial; if (alive()) { api.leash([A().arena[0], A().arena[1]], A().arena[2] + 9); return; } t.t -= dt; if (t.t > 0) return; if (t.floor) { S.ore += 1 + (t.floor / 4 | 0); S.trial = max(S.trial, t.floor); heal(.18, true); save(); ui.stat(); } t.floor++; t.t = 2.2; st.lv = 1 + t.floor * .8; st.busy = true; const c = [A().arena[0], A().arena[1]], boss = t.floor % 5 === 0, L = POOL.filter(p => p[1] <= t.floor), list = boss ? [[BOSS[((t.floor / 5) - 1) % BOSS.length], 1]] : Array.from({ length: min(3 + (t.floor / 3 | 0), 6) }, () => [L[(Math.random() * L.length) | 0][0], 1]);
    wave(list, c, 6).then(R => { R.forEach(e => { e.state = 'chase'; if (boss) e.elite = true; }); st.busy = false; }); ui.card('비경', `${t.floor}층`, boss ? '우두머리가 나옵니다' : '', 1.8); ui.goal('밀려오는 적을 버티며 오르기', `${t.floor}층`); }
  /* ---------- 매 프레임 ---------- */
  D.update = dt => {
    if (L) { const s = L.list[L.k][1], c0 = L.c | 0; L.t += dt; if (L.c < s.length) { L.c = min(s.length, L.c + dt * 32); if ((L.c | 0) !== c0) { tx.textContent = s.slice(0, L.c | 0); if ((L.c | 0) % 3 === 0 && L.list[L.k][0] !== 'sys') sfx('talk'); } if (L.c >= s.length) st.typing = false; } else if (S.auto && L.t > s.length / 32 + 1.6) D.next(); if (G.shot) G.shot.p.addScaledVector(G.shot.v, dt); }
    for (const a of actors) { if (a.want != null) a.yaw += angDiff(a.yaw, a.want) * (1 - Math.exp(-4 * dt)); idle(a, dt); }
    for (const t of things) { t.t += dt; if (t.kind === 'chest') t.g.visible = !G.stage; if (t.kind === 'find') { t.m.rotation.y += dt * 1.6; t.m.position.y = 1.05 + sin(t.t * 2) * .1; } if (t.kind === 'seal') { t.m.rotation.y += dt * .9; t.r.rotation.set(t.t * .7, t.t * .5, 0); t.m.position.y = t.r.position.y = 1.6 + sin(t.t * 1.5) * .12; } if (t.open) { t.open = min(1, t.open + dt * 2.2); t.lid.rotation.x = -1.9 * smooth(0, 1, t.open); t.b.material.opacity = .28 + .5 * sin(t.open * PI); if (t.open >= 1) t.b.visible = false; } }
    if (mk.visible) { mr.scale.setScalar(1 + .12 * sin(G.time * 3)); const d = hypot(hero.pos.x - mk.position.x, hero.pos.z - mk.position.z); mb.material.opacity = .55 * smooth(2, 9, d); mr.visible = d < 30; }
    if (st.gap > 0) st.gap -= dt; if (G.enemies.length && !st.busy) for (let i = G.enemies.length - 1; i >= 0; i--) { const e = G.enemies[i]; if (e.noRespawn && e.dead && e.deadT > 2.6 && !(st.k === 'boss' && e === st.boss)) { e.dispose ? e.dispose() : e.g.removeFromParent(); G.enemies.splice(i, 1); } }
    if (!L && !st.busy && music.layer !== 'boss') music.mood(G.enemies.some(e => !e.dead && e.state !== 'idle') ? 'battle' : 'calm');
    if (st.busy || G.stage || hero.dead) return; if (st.trial) return trial(dt); if (st.pend) { if (st.gap <= 0) enter(); return; } if (!st.step) return; st.t += dt; if (T[st.k].update(st.step) && !st.busy) { if (st.k === 'boss') { clearFoes(); st.boss = null; } D.advance(); }
  };
  Object.assign(D, { st, actors, mark, unmark, things, dropAll: () => [...things].forEach(drop), chests, spot, get talking() { return L; } }); return D;
}
