import * as THREE from 'three';
import { EffectComposer } from '../vendor/addons/postprocessing/EffectComposer.js';
import { RenderPass } from '../vendor/addons/postprocessing/RenderPass.js';
import { ShaderPass } from '../vendor/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from '../vendor/addons/postprocessing/UnrealBloomPass.js';
import { V, sin, cos, PI, max, min, abs, clamp, lerp, damp, smooth, angDiff, atan2, hypot, uTime } from './util.js';
import { CHARS, computeStats, rollDamage, damageTaken } from './data.js';
import * as WORLD from './world.js';
import { Hero, CLIPS } from './hero.js';
import { FX } from './fx.js';
import { jade } from './jade.js';
import { smoke } from './smoke.js';
import { thread } from './thread.js';
import { arts } from './arts.js';
import * as FOE from './enemy.js';
import { S, load, save as keep, reset, free, hasSave, grow, upMul, owned, forge } from './save.js';
import { director } from './director.js';
import { music } from './music.js';
import { UI, josa } from './ui.js';
import { hilts } from './hilts.js';
import { CHAPTERS } from './story.js';
import { NPC } from './npc.js';
import { sfx, startAudio, toggleMute, audio, setVol } from './audio.js';
const { buildWorld, groundAt, pathX, colliders, SUN, sunView } = WORLD, { Enemy, RED } = FOE;
const AREA0 = { id: 'danpung', name: '단풍숲 운검문', hanja: '丹楓林', spawn: [pathX(41), 41, PI], arena: [0, 0, 13], camps: [[pathX(33), 33], [pathX(17), 17], [0, 9], [0, -4]], npc: [[pathX(39), 39, 0], [pathX(26), 26, 0], [0, 4, 0]], chests: [], limit: 64 }, areaOf = id => WORLD.AREAS?.[id] || { ...AREA0, id };

const $ = id => document.getElementById(id), touch = matchMedia('(pointer:coarse)').matches; if (touch) document.body.classList.add('touch');
await new Promise(r => setTimeout(r, 30));
await Promise.race([document.fonts?.load('700 40px "Noto Serif KR"', '雲劍門').catch(() => 0), new Promise(r => setTimeout(r, 1500))]);

const renderer = new THREE.WebGLRenderer({ canvas: $('c'), powerPreference: 'high-performance' }); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(46, 1, .1, 900), fx = new FX(scene); let W = null;
const save = k => { try { return localStorage.getItem(k); } catch { return null; } }, store = (k, v) => { try { localStorage.setItem(k, v); } catch { } };
// 인물: 고른 사람만 바로 만들고, 나머지는 처음 부를 때 만든다
let pics = 0; THREE.DefaultLoadingManager.onStart = () => pics = 1; THREE.DefaultLoadingManager.onLoad = () => pics = 0;
const models = {}, ready = {}, BUILTIN = { unhwi: async () => Hero, gildong: async () => (await import('./gildong.js')).Gildong, taila: async () => (await import('./taila.js')).Taila, byeokha: async () => (await import('./byeokha.js')).Byeokha, hongyeon: async () => (await import('./hongyeon.js')).Hongyeon, mukran: async () => (await import('./mukran.js')).Mukran },
  settled = async (t = performance.now() + 8000) => { while (pics && performance.now() < t) await new Promise(f => setTimeout(f, 20)); }, // 얼굴 그림이 다 올 때까지 기다린다 (먼저 보이면 얼굴이 검다)
  makeModel = id => models[id] ||= (async () => { const m = new (await (BUILTIN[id] || (CHARS.find(c => c.id === id) || NPC[id]).load)())(scene); m.scene.visible = false; await settled(); ready[id] = m; return m; })().catch(e => { delete models[id]; throw e; });
load(); let area = areaOf(save('ug.area') || 'danpung'); W = buildWorld(scene, area.id);
let char = CHARS.find(c => c.id === save('ug.c')) || CHARS[0], model = await makeModel(char.id).catch(e => { console.error(e); char = CHARS[0]; return makeModel(char.id); }); model.scene.visible = true;

/* ---------- 후처리: 블룸 + 빛내림 + 색보정 ---------- */
const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }), comp = new EffectComposer(renderer, rt); comp.addPass(new RenderPass(scene, cam));
// NaN/무한대 픽셀 하나가 블룸을 거치면 화면 전체가 하얗게(또는 검게) 변한다. 번지기 전에 여기서 걸러 낸다.
const CLEAN = `float ok(float x){return (floatBitsToUint(x)&0x7f800000u)==0x7f800000u?0.:clamp(x,0.,24.);}vec3 ok(vec3 c){return vec3(ok(c.r),ok(c.g),ok(c.b));}`;
comp.addPass(new ShaderPass(new THREE.ShaderMaterial({ uniforms: { tDiffuse: { value: null } }, vertexShader: `varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}`, fragmentShader: `varying vec2 u;uniform sampler2D tDiffuse;${CLEAN}void main(){gl_FragColor=vec4(ok(texture2D(tDiffuse,u).rgb),1.);}` })));
const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .42, .65, .95); comp.addPass(bloom);
const grade = new ShaderPass(new THREE.ShaderMaterial({ uniforms: { tDiffuse: { value: null }, sun: { value: new THREE.Vector3() }, t: uTime, hit: { value: 0 }, asp: { value: 1 }, dim: { value: 0 }, mood: { value: 0 }, tint: { value: new THREE.Vector3(1, 1, 1) }, lift: { value: new THREE.Vector3() }, sat: { value: 1 }, rays: { value: 1 } }, vertexShader: `varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader: `varying vec2 u;uniform sampler2D tDiffuse;uniform vec3 sun,tint,lift;uniform float t,hit,asp,dim,mood,sat,rays;
  vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
  void main(){vec2 c=u-.5;vec3 k;float ca=hit*.006;k.r=texture2D(tDiffuse,u+c*ca).r;k.g=texture2D(tDiffuse,u).g;k.b=texture2D(tDiffuse,u-c*ca).b;k=min(k,vec3(20.));
  if(sun.z>0.){vec2 d=(sun.xy-u)*.035;float j=fract(sin(dot(u,vec2(12.99,78.23)))*43758.5);vec3 s=vec3(0.);float w=1.;vec2 p=u+d*j;for(int i=0;i<24;i++){vec3 q=texture2D(tDiffuse,p).rgb;float l=dot(q,vec3(.3,.5,.2));s+=min(q,vec3(1.6))*smoothstep(.5,1.1,l)*w;w*=.955;p+=d;}
    k+=s*vec3(1.,.74,.52)*.02*sun.z*rays;}
  k*=1.-dim;k=aces(k*1.02);float l=dot(k,vec3(.3,.59,.11));k=mix(vec3(l),k,1.13);k=mix(k*vec3(.96,.97,1.07),k*vec3(1.05,1.,.95),l);k=pow(max(k,vec3(0.)),vec3(.95));k=mix(vec3(dot(k,vec3(.3,.59,.11))),k,sat)*tint+lift*(1.-l);
  if(mood>0.){float g=dot(k,vec3(.3,.59,.11));vec3 q=mix(vec3(g),k,.86)*vec3(.95,.99,.98);q=q*.93+vec3(.012,.026,.028)*(1.-g);k=mix(k,q,mood);}
  float v=dot(c*vec2(min(asp,1.8)*.62,1.),c*vec2(min(asp,1.8)*.62,1.));k*=1.-v*.85;k=mix(k*12.92,1.055*pow(max(k,vec3(.0031)),vec3(1./2.4))-.055,step(vec3(.0031308),k));
  k+=(fract(sin(dot(u+t*.01,vec2(12.9,78.2)))*43758.5)-.5)/200.;gl_FragColor=vec4(k,1.);}` })); comp.addPass(grade);
let pr = min(devicePixelRatio, touch ? 1.25 : 1.5), VW = 1, VH = 1;
function resize() { VW = innerWidth || 1; VH = innerHeight || 1; renderer.setPixelRatio(pr); renderer.setSize(VW, VH, false); comp.setPixelRatio(pr); comp.setSize(VW, VH); cam.aspect = VW / VH; cam.fov = VW < VH ? 62 : 46; cam.updateProjectionMatrix(); grade.uniforms.asp.value = VW / VH; } addEventListener('resize', resize); resize();

/* ---------- 상태 ---------- */
const hero = { pos: V(0, 0, 41), vel: V(), vy: 0, yaw: PI, hp: 1, stam: 100, energy: 100, cdE: 0, cdQ: 0, ground: true, jumps: 0, phase: 0, speed: 0, clip: null, clipT: 0, combo: 0, comboT: 0, buf: 0, dashT: 0, dashCd: 0, inv: 0, hurtT: 0, armT: 0, flip: 0, dead: false, lean: 0, power: 0, eb: 0 };
const HOME = V(); const home = () => { const [x, z, y = PI] = area.spawn; HOME.set(x, groundAt(x, z), z); hero.pos.copy(HOME); hero.yaw = y; }; home();
const G = window.game = { aud: audio, ground: groundAt, hero, scene, time: 0, enemies: [], lock: null, camYaw: PI, camPitch: .2, dist: 5.2, started: false, panel: false, stop: 0, slow: 0, shake: 0, kick: 0, feel: 1, kills: 0, bossK: 0, hits: 0, hitT: 0, shots: [], burst: null, area: area.id, areaInfo: area, party: [], swapCd: 0, ps: {} };
const ui = new UI(G), slot = (t, c = char) => 'ug.' + t + (c === CHARS[0] ? '' : '.' + c.id);
const pick = (c, t, A) => { const k = S.gear[c.id]?.[t] ?? 0; return A[owned(c, t, k) ? k : 0] || A[0]; }, gearOf = id => { const c = CHARS.find(c => c.id === id); if (!c) return NPC[id].gear || []; return [pick(c, 'w', c.weapons), pick(c, 'a', c.armors)]; };
function loadGear() { G.char = char; G.model = model; [G.weapon, G.armor] = gearOf(char.id); G.hat = !!char.hat && save(slot('hat')) === '1'; model.wearHat?.(G.hat); } loadGear();
const statsOf = (w, a) => { const o = computeStats(w, a), g = grow(S.lv); o.atk = Math.round((o.atk - w.atk + w.atk * upMul(w)) * g); o.hp = Math.round((o.hp - a.hp + a.hp * upMul(a)) * g); o.def = Math.round(o.def - a.def + a.def * upMul(a)); return o; }; G.statsOf = statsOf;
function applyGear() { const o = G.stats; G.prevStats = o; G.stats = statsOf(G.weapon, G.armor); hero.hp = o ? min(1, hero.hp / o.hp) * G.stats.hp : G.stats.hp; model.setGear(G.weapon, G.armor); hilts(model, G.weapon.id); fx.setPalette(G.weapon); ui.gear(); }
const setParty = () => { G.party = S.party.map(id => CHARS.find(c => c.id === id)).filter(Boolean); ui.gear(); };
G.setHat = v => { if (!char.hat) return; G.hat = v; model.wearHat(v); store(slot('hat'), v ? 1 : 0); sfx('equip'); };
let swapping = false;
// 교대: 저마다 체력·내공·재사용 시간을 따로 지닌다. 싸움 중에 들어온 동료는 한 번 크게 벤다
const bench = () => { G.ps[char.id] = { hp: hero.hp / G.stats.hp, en: hero.energy, E: G.time + hero.cdE, Q: G.time + hero.cdQ }; }, stateOf = id => G.ps[id] ||= { hp: 1, en: 40, E: 0, Q: 0 };
G.life = id => id === char.id ? hero.hp / G.stats.hp : stateOf(id).hp; G.charge = id => id === char.id ? hero.energy : stateOf(id).en;
function enterChar(c, m) { bench(); model.scene.visible = false; char = c; model = m; m.scene.visible = true; hero.clip = null; hero.combo = 0; hero.hurtT = 0; gp = null; const p = stateOf(c.id); loadGear(); G.stats = null; applyGear(); hero.hp = G.stats.hp * p.hp; hero.energy = p.en; hero.cdE = max(0, p.E - G.time); hero.cdQ = max(0, p.Q - G.time); store('ug.c', c.id); m.armed = undefined; m.setArmed(false); m.sway.y = hero.yaw; m.root.position.copy(hero.pos); m.root.rotation.y = hero.yaw; m.resetPhysics(); }
G.setChar = async (id, loud) => {
  const c = CHARS.find(c => c.id === id); if (!c || c === char || swapping) return false; swapping = true;
  try { if (!ready[id]) { ui.toast(c.name + ' 오는 중', 9); await new Promise(f => setTimeout(f, 40)); } const m = await makeModel(id); enterChar(c, m); if (loud) { fx.ring(hero.pos, 1.8, .5); fx.burst(chest(), 60, 3.2, { g: -1, size: .14 }); sfx('swap'); } ui.toast(loud ? c.name : '', loud ? 1.2 : .01); if (G.panel) ui.drawPanel(); return true; }
  catch (e) { console.error(e); ui.toast('인물을 불러오지 못했습니다. 다시 시도해 주세요.', 2.5); return false; } finally { swapping = false; }
};
G.swap = async (i, force) => {
  const c = G.party[i]; if (!c || c === char || swapping || hero.clip?.ult || G.stage || (!force && (hero.dead || G.swapCd > 0))) return; if (G.life(c.id) <= 0) return ui.toast(josa(c.name, '은', '는') + ' 쓰러져 있습니다', 1);
  const hot = G.enemies.some(e => !e.dead && e.state !== 'idle' && e.pos.distanceTo(hero.pos) < 6); if (!await G.setChar(c.id, true)) return; G.swapCd = 1; hero.inv = max(hero.inv, .7);
  if (hot && hero.ground && !(G.entry > G.time)) { G.entry = G.time + 5; startClip('a5'); hero.inv = .9; ui.text(chest().setY(hero.pos.y + 2), '교대 일격!', 'ok'); G.kick = 3; }
};
G.equip = (t, i) => { if (t === 'c') { const c = CHARS[i]; if (S.own.includes(c.id)) G.setChar(c.id, true); return; } if (!owned(char, t, i)) return ui.toast('아직 얻지 못했습니다. 지역에 숨은 보물 상자를 찾아보세요.', 2.2); (S.gear[char.id] ||= {})[t] = i; if (t === 'w') G.weapon = char.weapons[i]; else G.armor = char.armors[i]; applyGear(); keep(); hero.armT = t === 'w' ? 3 : 0; sfx('equip'); fx.burst(hero.pos.clone().setY(hero.pos.y + 1), 40, 2.4, { g: -1, size: .1 }); };
G.forge = x => { if (!forge(x)) return ui.toast('현철이 모자랍니다', 1.2); applyGear(); keep(); sfx('equip'); sfx('level'); fx.burst(hero.pos.clone().setY(hero.pos.y + 1), 60, 3, { g: -1, size: .14 }); };
G.toggleParty = id => { const k = S.party.indexOf(id); if (k >= 0) { if (S.party.length < 2) return ui.toast('적어도 한 명은 있어야 합니다', 1.2); S.party.splice(k, 1); if (char.id === id) G.setChar(S.party[0], true); } else { if (S.party.length > 3) return ui.toast('일행은 네 명까지입니다', 1.4); S.party.push(id); makeModel(id); } setParty(); keep(); };
applyGear(); setParty(); const drawMap = () => ui.setMap(W, area); drawMap(); $('party').onclick = e => { const b = e.target.closest('button'); if (b) G.swap(+b.dataset.i); };
// 적 부르기: 새 적 묶음이 있으면 그쪽을, 없으면 그림자 무사를 쓴다
const foe = async (type, x, z, lv) => { const e = FOE.makeFoeAsync ? await FOE.makeFoeAsync(scene, type, x, z, lv).then(async e => (e.model && await settled(), e)) : Object.assign(new Enemy(scene, x, z, /heukpung|tiger|seorin|jeokbi|colossus|dancer|heukya/.test(type)), { type }); e.type ||= type; e.maxPoise ||= e.elite ? 260 : 60; e.poise ??= e.maxPoise; return e; };
const practice = async () => { for (const [x, z, t] of [[-5, 4, 'warrior'], [5.5, 1.5, 'warrior'], [-6, -6, 'archer'], [6.5, -6.5, 'warrior'], [0, -8.5, 'heukpung']]) G.enemies.push(await foe(t, area.arena[0] + x, area.arena[1] + z, S.lv)); };
const heights = () => colliders.forEach(c => { c.y = groundAt(c.x, c.z); }); heights();
G.collide = (p, r, self) => { for (const c of colliders) { const dx = p.x - c.x, dz = p.z - c.z, d = hypot(dx, dz), R = r + c.r; if (d < R && d > 1e-4 && p.y < c.y + 3.2) { p.x += dx / d * (R - d); p.z += dz / d * (R - d); } } for (const e of G.enemies) { if (e === self || e.dead) continue; const dx = p.x - e.pos.x, dz = p.z - e.pos.z, d = hypot(dx, dz), R = r + .38 * e.scale; if (d < R && d > 1e-4 && abs(p.y - e.pos.y) < 2) { const k = self ? .5 : 1; p.x += dx / d * (R - d) * k; p.z += dz / d * (R - d) * k; } } };
G.canAttack = e => G.enemies.filter(o => o !== e && (o.state === 'wind' || o.state === 'strike')).length < 2;
G.warn = e => { sfx('warn'); fx.burst(e.pos.clone().setY(e.pos.y + 2.3), 10, 1.4, { pal: RED, g: 0, life: .35, size: .1 }); };

/* ---------- 입력 ---------- */
const K = {}, mv = { x: 0, y: 0 }; let locked = false, drag = null; const camD = { x: 0, y: 0 };
const press = a => { if (!G.started) return; if (G.stage) { if (a === 'atk' || a === 'jump' || a === 'act') dir.next(); return; } if (a === 'act') { if (!dir.act() && G.lock) toggleLock(); return; } if (a === 'pill') return pill(); if (a === 'gear') return setPanel(!G.panel); if (G.panel || hero.dead) return; ({ atk: () => hero.buf = .28, dash, jump, e: skillE, q: skillQ, lock: toggleLock })[a]?.(); };
const KEY = { ShiftLeft: 'dash', ShiftRight: 'dash', Space: 'jump', KeyE: 'e', KeyQ: 'q', Tab: 'lock', KeyC: 'gear', KeyJ: 'atk', KeyR: 'pill', KeyF: 'act', Enter: 'act' };
addEventListener('keydown', e => { if (e.repeat) { if (KEY[e.code] && G.started) e.preventDefault(); return; } K[e.code] = 1; if (G.started && KEY[e.code]) { e.preventDefault(); press(KEY[e.code]); } if (G.started && /^Digit[1-9]$/.test(e.code)) G.swap(+e.code[5] - 1); if (e.code === 'KeyH' && G.started) G.setHat(!G.hat); if (e.code === 'KeyB') setGlow(!bloom.enabled); if (e.code === 'KeyM') ui.toast(toggleMute() ? '소리를 껐습니다' : '소리를 켰습니다', 1); if (e.code === 'Escape') { if (G.panel) setPanel(false); else if (G.stage) dir.skip(); else if (G.started && !locked) { ui.tab = 's'; setPanel(true); } } });
addEventListener('keyup', e => K[e.code] = 0); addEventListener('blur', () => { for (const k in K) K[k] = 0; });
const cv = $('c'), lockPtr = () => { if (!touch) try { cv.requestPointerLock()?.catch?.(() => 0); } catch { } };
document.addEventListener('pointerlockchange', () => locked = document.pointerLockElement === cv);
cv.addEventListener('contextmenu', e => e.preventDefault());
const ptr = new Map(), stick = $('stick'), knob = stick.firstElementChild;
cv.addEventListener('pointerdown', e => {
  if (!G.started) return; if (e.pointerType === 'mouse') { if (G.panel) { drag = 1; return; } if (e.button === 0) press('atk'); if (e.button === 2) press('dash'); if (!locked && !G.stage) { drag = 1; lockPtr(); } return; }
  if (G.stage) return dir.next(); cv.setPointerCapture(e.pointerId); const left = e.clientX < VW * .42 && !G.panel; ptr.set(e.pointerId, { left, x: e.clientX, y: e.clientY }); if (left) Object.assign(stick.style, { left: e.clientX - 62 + 'px', top: e.clientY - 62 + 'px', bottom: 'auto' });
});
addEventListener('pointermove', e => {
  const p = ptr.get(e.pointerId); if (p) { const dx = e.clientX - p.x, dy = e.clientY - p.y; if (p.left) { const d = hypot(dx, dy), k = min(d, 50) / (d || 1); mv.x = dx * k / 50; mv.y = -dy * k / 50; knob.style.transform = `translate(${dx * k}px,${dy * k}px)`; } else { camD.x += dx * 1.9; camD.y += dy * 1.6; p.x = e.clientX; p.y = e.clientY; } return; }
  if (e.pointerType === 'mouse' && (locked || drag)) { camD.x += e.movementX; camD.y += e.movementY; }
});
const up = e => { drag = null; const p = ptr.get(e.pointerId); if (p?.left) { mv.x = mv.y = 0; knob.style.transform = ''; } ptr.delete(e.pointerId); K.tdash = 0; K.tjump = 0; }; addEventListener('pointerup', up); addEventListener('pointercancel', up);
addEventListener('wheel', e => { if (G.started && !G.panel) G.dist = clamp(G.dist * (1 + Math.sign(e.deltaY) * .09), 2.2, 10); }, { passive: true });
for (const [id, a, k] of [['bAtk', 'atk'], ['bDash', 'dash', 'tdash'], ['bJump', 'jump', 'tjump'], ['bE', 'e'], ['bQ', 'q'], ['bPill', 'pill'], ['bAct', 'act']]) $(id).addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (k) K[k] = 1; if (id === 'bAtk') K.atk = e.pointerId; press(a); });
$('bGear').onclick = () => press('gear'); // pointerdown으로 열면 뒤이은 click이 장비 항목을 눌러 버림
$('close').onclick = () => setPanel(false);
// 손맛: 타격 순간의 멈칫·흔들림·화각 세기
const FEEL = [.45, 1, 1.7], setFeel = i => { G.feel = FEEL[i] ?? 1; store('ug.f', i); document.querySelectorAll('#feel button').forEach((b, j) => { b.classList.toggle('on', j === i); b.setAttribute('aria-pressed', j === i); }); };
document.querySelectorAll('#feel button').forEach((b, i) => b.onclick = () => setFeel(i)); setFeel(+(save('ug.f') ?? 2));
function setPanel(v) { if (hero.dead) return; G.panel = v; G.snap = v; if (v && G.fov) { G.kick = G.kickS = 0; cam.fov = G.fov; cam.updateProjectionMatrix(); } $('panel').hidden = !v; $('hud').classList.toggle('off', v); if (v) { G.prevStats = null; ui.drawPanel(); document.exitPointerLock?.(); hero.clip = null; G.lock = null; } else lockPtr(); }
G.setFeel = i => setFeel(i); G.setGlow = v => setGlow(v); G.setVol = (k, v) => { audio[k] = v; setVol(); store('ug.' + k, v); }; for (const k of ['vol', 'music']) { const v = parseFloat(save('ug.' + k)); if (v >= 0) audio[k] = v; }
function setGlow(v) { bloom.enabled = v; [...$('glow').querySelectorAll('button')].forEach((b, i) => { b.classList.toggle('on', !!i === v); b.setAttribute('aria-pressed', !!i === v); }); if (G.started) ui.toast(v ? '빛 번짐을 켰습니다' : '빛 번짐을 껐습니다', 1); try { localStorage.setItem('ug.glow', v ? 1 : 0); } catch { } }
$('glow').onclick = e => { const b = e.target.closest('button'); if (b) setGlow(b.textContent === '켜기'); }; setGlow(save('ug.glow') !== '0');
const begin = async () => { G.started = true; $('keyslot').append($('keys')); $('keys').hidden = false; $('title').classList.add('gone'); $('hud').hidden = false; startAudio(); setVol(); music.start(); lockPtr(); G.camYaw = hero.yaw; G.camPitch = .16; };
$('go').onclick = async () => { if (G.started) return; if (!S.v || S.free) load(); await begin(); if (S.end && S.ch >= CHAPTERS.length) { setParty(); return dir.free(); } dir.begin(min(S.ch, CHAPTERS.length - 1), S.ch < CHAPTERS.length ? S.step : 0); };
$('new').onclick = async () => { if (G.started) return; if (hasSave() && !$('new').dataset.ok) { $('new').dataset.ok = 1; $('new').textContent = '지금까지의 이야기를 지우고 시작하기'; return; } reset(); keep(); G.ps = {}; setParty(); await G.setChar('unhwi'); applyGear(); await begin(); dir.begin(0, 0); };
$('free').onclick = async () => { if (G.started) return; const keepC = char.id; free(); if (!S.party.includes(keepC)) S.party[3] = keepC; setParty(); G.stats = null; loadGear(); applyGear(); await begin(); await dir.free(); };
function pill() { if (hero.dead || G.pillCd > G.time) return; if (S.pills < 1) return ui.toast('환약이 없습니다', 1); if (hero.hp >= G.stats.hp) return ui.toast('생명력이 이미 가득합니다', .8); S.pills--; G.pillCd = G.time + 1; const n = Math.round(G.stats.hp * .4); hero.hp = min(G.stats.hp, hero.hp + n); ui.text(chest(), '+' + n, 'heal'); sfx('pill'); fx.burst(chest(), 40, 2, { g: -1.6, size: .13, life: .9 }); ui.stat(); }

/* ---------- 전투 ---------- */
const chest = () => hero.pos.clone().setY(hero.pos.y + 1.1), dirOf = y => V(sin(y), 0, cos(y));
function nearest(r, yaw) { let b = null, s = 1e9; for (const e of G.enemies) { if (e.dead || e.hidden) continue; const d = hypot(e.pos.x - hero.pos.x, e.pos.z - hero.pos.z); if (d > r) continue; const q = d + abs(angDiff(yaw, atan2(e.pos.x - hero.pos.x, e.pos.z - hero.pos.z))) * 1.6; if (q < s) { s = q; b = e; } } return b; }
function toggleLock() { G.lock = G.lock ? null : nearest(22, G.camYaw); if (!G.lock) ui.toast('고정할 적이 가까이 없습니다', 1); }
function moveDir() { const x = clamp((K.KeyD || K.ArrowRight ? 1 : 0) - (K.KeyA || K.ArrowLeft ? 1 : 0) + mv.x, -1, 1), y = clamp((K.KeyW || K.ArrowUp ? 1 : 0) - (K.KeyS || K.ArrowDown ? 1 : 0) + mv.y, -1, 1), l = hypot(x, y); if (l < .12) return null; const f = dirOf(G.camYaw); return V(f.x * y - f.z * x, 0, f.z * y + f.x * x).normalize().multiplyScalar(min(1, l)); }
function aim(r) { const m = moveDir(), want = m ? atan2(m.x, m.z) : hero.yaw, e = G.lock || nearest(r, want); hero.yaw = e ? atan2(e.pos.x - hero.pos.x, e.pos.z - hero.pos.z) : want; return e; }
function startClip(n, r = 6) { const e = aim(model.clips?.[n]?.reach ?? r); hero.clip = model.clips?.[n] || CLIPS[n]; hero.clipT = 0; hero.done = 0; hero.cast = false; hero.armT = 5; hero.target = e; }
function attack() { if (hero.comboT <= 0) hero.combo = 0; hero.combo = hero.combo % 5 + 1; startClip('a' + hero.combo); hero.buf = 0; hero.comboT = 1.4; sfx(hero.combo > 2 ? 'heavy' : 'swing'); if (!hero.ground) hero.vy = 1.5; }
function strike(e, mult, force, way, at) {
  if (e.dead || e.immune) return; const p = at || e.pos.clone().setY(e.pos.y + min(e.hitY || 1.15 * e.scale, 2)), back = e.guard?.(way, mult) ?? 1; if (!back) { sfx('block'); fx.burst(p, 10, 4, { dir: way.clone().negate(), pal: RED }); ui.text(p.clone().setY(p.y + .5), '막음', ''); G.stop = max(G.stop, .04); breakPoise(e, mult * 7); return; }
  const { value: v, crit } = rollDamage(G.stats, mult), value = Math.round(v * back * (e.broken > 0 ? 1.6 : 1)), dead = e.hit(value, way, force); ui.text(p.clone().setY(p.y + .5), value, crit ? 'crit' : ''); fx.burst(p, crit ? 26 : 15, 5, { dir: way }); fx.burst(p, 5, 1, { size: .38, life: .14, g: 0 }); if (!dead) breakPoise(e, mult * 9 * (hero.clip?.heavy ? 1.4 : 1));
  fx.flash(p, model.ik ? 1.6 : 13); if (model.ik) fx.spark(p.clone().addScaledVector(cam.position.clone().sub(p).normalize(), .4), cam, (crit ? 1.45 : 1.1) * (hero.clip?.heavy ? 1.5 : 1)); sfx(crit ? 'crit' : 'hit'); G.stop = max(G.stop, crit ? .085 : .05); G.shake = max(G.shake, crit ? .16 : .09); G.hits++; G.hitT = 2.5; ui.setCombo(G.hits); hero.energy = min(100, hero.energy + 3.2 * G.stats.regen); for (const c of G.party) if (c !== char) { const q = stateOf(c.id); q.en = min(100, q.en + 1.3); }
  if (dead) { G.slow = e.elite ? 1.1 : .25; fx.ring(e.pos, 2.4, .6); fx.burst(p, 60, 4, { g: -1.5, life: 1 }); if (G.lock === e) G.lock = null; e.elite ? G.bossK++ : G.kills++; if (e.elite) ui.toast(e.name + e_i(e.name) + ' 쓰러졌습니다', 3); hero.energy = min(100, hero.energy + 20); dir.onKill(e); }
}
const e_i = n => (n.charCodeAt(n.length - 1) - 44032) % 28 ? '이' : '가';
function breakPoise(e, n) { if (e.broken > 0 || e.poise == null) return; e.poise -= n; e.poiseT = 3; if (e.poise > 0) return; e.poise = 0; e.broken = e.elite ? 4 : 2.4; e.onBreak?.(); sfx('brk'); G.slow = max(G.slow, .35); G.shake = max(G.shake, .22); G.kick = 4; ui.text(e.pos.clone().setY(e.pos.y + 2 * e.scale), '파훼!', 'brk'); fx.ring(e.pos, 2.6, .5); fx.burst(e.pos.clone().setY(e.pos.y + 1.2), 50, 7, { g: 3, size: .16 }); }
function poiseTick(e, dt) { if (e.broken > 0) { e.broken -= dt; if (e.broken <= 0) { e.broken = 0; e.poise = e.maxPoise; } } else if (e.poise != null && (e.poiseT = (e.poiseT || 0) - dt) < 0) e.poise = min(e.maxPoise, e.poise + e.maxPoise * .12 * dt); }
function sector(o, h, mult, force) { for (const e of G.enemies) { if (e.dead) continue; const d = V(e.pos.x - hero.pos.x, 0, e.pos.z - hero.pos.z), l = d.length(); if (l > h.range + (e.radius ?? .3 * e.scale) || abs(e.pos.y - hero.pos.y) > 2.6) continue; if (l > .9 && abs(angDiff(hero.yaw, atan2(d.x, d.z))) > h.arc / 2) continue; strike(e, mult, force, d.normalize()); } }
function doHit(h) {
  const c = chest(), f = h.fx, d = dirOf(hero.yaw);
  if (f.thrust) { fx.beam(c.clone().addScaledVector(d, .5), hero.yaw, 5.2); fx.slash(c.clone().addScaledVector(d, .6), hero.yaw, { thin: f.thin, roll: PI / 2, arc: 3.3, size: f.thin ? 1.5 : .95, life: .45 }); fx.slash(c.clone().addScaledVector(d, .5), hero.yaw, { thin: f.thin, roll: .1, arc: 3.0, size: f.thin ? 1.65 : 1.1, life: .5 }); fx.burst(c.clone().addScaledVector(d, 1.8), 40, 6, { dir: d.clone().multiplyScalar(1.3), g: 1 }); G.shake = .12; dust(c, 14); sector(0, h, h.mult, 8); }
  else { fx.slash(f.y ? c.clone().setY(c.y + f.y) : c, hero.yaw, { thin: f.thin, pitch: f.slam ? 0 : f.arc > 5 ? -.12 : -.42, roll: f.roll * (f.slam ? .86 : 1.5), arc: f.arc, flip: f.flip, size: f.arc > 5 ? 1.12 : 1.05 }); fx.burst(c.clone().addScaledVector(d, 1.5), 12, 3, { dir: d, g: 1, life: .4 }); if (f.slam) { fx.ring(hero.pos.clone().addScaledVector(d, 1.5), 1.8, .45); dust(hero.pos.clone().addScaledVector(d, 1.4), 16); G.shake = max(G.shake, .08); } sector(0, h, h.mult, f.slam ? 6 : 3.2); }
}
const DUST = { A: new THREE.Color(.16, .11, .08), B: new THREE.Color(.1, .075, .06), C: new THREE.Color(.3, .13, .04) };
const dust = (p, n) => fx.burst(p.clone().setY(groundAt(p.x, p.z) + .12), n, 2.6, { pal: DUST, size: .5, life: .6, g: -.3 });
function skillE() { if (hero.cdE > 0 || hero.clip?.ult) return; if (hero.dashT > 0) { hero.eb = .3; return; } hero.eb = 0; // 회피 중에 누르면 끝나는 대로 나간다
  hero.cdE = 6; startClip(char.id === 'gildong' ? 'clones' : 'skill', 14); if (char.id === 'gildong' || hero.clip.rift) hero.inv = max(hero.inv, .5); if (!hero.clip.rift) sfx('heavy'); }
function skillQ() { if (hero.cdQ > 0 || hero.clip?.ult) return; if (hero.energy < 100) return ui.toast('내공이 부족합니다', 1); hero.energy = 0; hero.cdQ = 12; hero.dashT = 0; startClip(char.id === 'gildong' ? 'octo' : 'burst', 16); hero.inv = max(2.6, hero.clip.dur - .1); hero.vy = 0; sfx('charge'); ui.skill(...char.q); G.shotCam = 1.5; }
// 분신 하나가 from에서 to로 달려가며 스치는 적을 벤다
function sendClone(from, to, life, mult, force, slash = true) {
  const yaw = atan2(to.x - from.x, to.z - from.z), d = dirOf(yaw), s = { from, to, t: 0, life, d, hit: new Set(), mult, force, cut: !slash, yaw };
  s.at = u => { const k = 1 - Math.pow(1 - min(1, u * 1.7), 2.2), x = lerp(from.x, to.x, k), z = lerp(from.z, to.z, k); return { x, y: groundAt(x, z) + max(0, from.y - groundAt(from.x, from.z)) * (1 - k), z, yaw }; };
  fx.clone(ghostParts(), hero.pos, model.root.rotation.y, s.at, life); fx.burst(from.clone().setY(from.y + 1), 14, 2, { g: -1, size: .22, life: .5 }); G.clones.push(s);
}
function updateClones(dt) {
  G.clones = G.clones.filter(s => { s.t += dt; const u = s.t / s.life, q = s.at(u); if (!s.cut && u > .24) { s.cut = true; const c = V(q.x, q.y + 1.1, q.z); fx.slash(c, s.yaw, { roll: Math.random() * 2 - 1, arc: 3, size: 1.1, life: .4 }); fx.beam(c, s.yaw, 3.4, .25); sfx('blade'); }
    if (u < .7) for (const e of G.enemies) if (!e.dead && !s.hit.has(e) && hypot(e.pos.x - q.x, e.pos.z - q.z) < 1.7) { s.hit.add(e); strike(e, s.mult, s.force, s.d); } return u < 1; });
  const o = G.octo; if (!o) return; o.t += dt; if (hero.target && !hero.target.dead && o.t < 1) o.c.copy(hero.target.pos);
  if (o.n < 8 && o.t > o.n * .115) { const a = o.a + [0, 4, 2, 6, 1, 5, 3, 7][o.n] * PI / 4, p = r => { const x = o.c.x + sin(a) * r, z = o.c.z + cos(a) * r; return V(x, groundAt(x, z), z); }, f = p(4.6); f.y += 1.6; o.n++; sendClone(f, p(-3.4), .8, .38, 1.5); if (o.n % 2) sfx('dodge'); }
  if (o.t > 1.4) { sfx('boom'); fx.ring(o.c, 6.5, .9); fx.ring(o.c, 4, .6); fx.burst(o.c.clone().setY(o.c.y + .6), 130, 11, { g: 2, life: .9, size: .2 }); dust(o.c, 40); for (let i = 0; i < 8; i++) fx.beam(o.c.clone().setY(o.c.y + .9), i * PI / 4, 5.5, .5); G.shake = .4; G.stop = .1; fx.flash(o.c.clone().setY(o.c.y + 1.5), 50); for (const e of G.enemies) if (!e.dead && hypot(e.pos.x - o.c.x, e.pos.z - o.c.z) < 6) strike(e, 2.6, 11, V(e.pos.x - o.c.x, 0, e.pos.z - o.c.z).normalize()); G.octo = null; }
}
G.clones = [];
const jd = jade({ G, hero, fx, sfx, strike, dust, chest, dirOf, ghosts: () => ghostParts(), groundAt, colliders, scene }); G.jade = jd; const sm = smoke({ G, hero, fx, sfx, strike, dust, chest, dirOf, groundAt, scene, model: () => model }); G.smoke = sm; const th = thread({ G, hero, fx, sfx, strike, dust, chest, dirOf, groundAt, scene, model: () => model }); G.thread = th; const ar = arts({ G, hero, fx, sfx, strike, dust, chest, dirOf, groundAt, scene, model: () => model }); G.arts = ar;
function cast() {
  if (hero.clip.art) return ar.cast(hero.clip);
  if (hero.clip.rift || hero.clip.grove) return jd.cast(hero.clip); if (hero.clip.smoke || hero.clip.lotus) return sm.cast(hero.clip); if (hero.clip.thread || hero.clip.web || hero.clip.hook) return th.cast(hero.clip);
  const d = dirOf(hero.yaw), far = V(hero.pos.x + d.x * 6, 0, hero.pos.z + d.z * 6), t0 = hero.target;
  if (hero.clip === CLIPS.clones) { sfx('skill'); const c = t0 && !t0.dead && t0.pos.distanceTo(hero.pos) < 11 ? t0.pos.clone() : far; for (const [i, a] of [[0, -.95], [1, .95], [2, 0]]) { const y = hero.yaw + a, f = hero.pos.clone().add(V(sin(y) * (i < 2 ? 1.7 : .4), 0, cos(y) * (i < 2 ? 1.7 : .4))), v = c.clone().sub(f).setY(0), l = v.length(); f.y = groundAt(f.x, f.z) + max(0, hero.pos.y - groundAt(hero.pos.x, hero.pos.z)); const to = f.clone().addScaledVector(v.normalize(), max(4.5, l + 2)); to.y = groundAt(to.x, to.z); sendClone(f, to, .85, 1.2, 4); } G.shake = .08; dust(hero.pos, 14); return; }
  if (hero.clip === CLIPS.octo) { G.octo = { t: 0, n: 0, a: hero.yaw, c: t0 && !t0.dead ? t0.pos.clone() : hero.pos.clone().addScaledVector(d, 5) }; fx.ring(hero.pos, 3, .9); fx.burst(chest(), 50, 4, { g: -1, size: .2, life: .8 }); return; }
  if (hero.clip === CLIPS.skill) { sfx('skill'); fx.slash(chest(), hero.yaw, { roll: .5, arc: 3.3, size: 1.25, flip: 1 }); for (const s of [0, 1]) { const m = fx.slash(chest().addScaledVector(d, .4), hero.yaw, { roll: s ? -.95 : .45, arc: 3.0, size: 1.15, life: 1.3 }); G.shots.push({ m, e: fx.live.at(-1), p: chest().addScaledVector(d, .4), d, t: 0, hit: new Set(), s }); } G.shake = .1; dust(hero.pos, 14); }
  else { const t = hero.target, c = t ? t.pos.clone() : hero.pos.clone().addScaledVector(d, 6); G.burst = { t: 0, c, n: 0, boom: false }; fx.ring(hero.pos, 3.5, 1.1); for (let i = 0; i < 28; i++) fx.bl.push({ p: chest(), q: new THREE.Quaternion(), s: .01, i, st: 0 }); }
}
const Q1 = new THREE.Quaternion(), ZF = V(0, 0, 1);
function updateShots(dt) {
  G.shots = G.shots.filter(s => { s.t += dt; if (s.t > .75) return false; const sp = 21; s.p.addScaledVector(s.d, sp * dt); s.p.y = damp(s.p.y, groundAt(s.p.x, s.p.z) + 1.15, 8, dt); s.m.position.copy(s.p).addScaledVector(s.d, -1.4); s.e.t = .16 + s.t * .85; s.m.scale.setScalar(1.15 + s.t * .5); for (let i = 0; i < 3; i++) fx.p(s.p.clone().add(V((Math.random() - .5) * 2.4, (Math.random() - .5) * 1.6, (Math.random() - .5) * 2.4)), s.d.clone().multiplyScalar(5 * Math.random()), .5, .16, i ? fx.pal.B : fx.pal.C, { g: -1 }); fx.flash(s.p, 12); if (!s.s && Math.random() < .5) dust(s.p, 2);
    for (const e of G.enemies) if (!e.dead && !s.hit.has(e) && hypot(e.pos.x - s.p.x, e.pos.z - s.p.z) < 1.9) { s.hit.add(e); strike(e, 1.7, 6, s.d); } return true; });
  const b = G.burst; if (!b) return; b.t += dt; const top = hero.pos.clone().setY(hero.pos.y + 3.4), back = dirOf(hero.yaw).negate();
  if (hero.target && !hero.target.dead && b.t < 1) b.c.copy(hero.target.pos);
  for (const s of fx.bl) {
    if (!s.st) { const a = s.i / 14 * PI * 2 + b.t * 1.6 * (s.i < 14 ? 1 : -1), r = (s.i < 14 ? 1.5 : 2.4) * smooth(0, .5, b.t), rt = V(back.z, 0, -back.x); const w = top.clone().addScaledVector(back, .7).addScaledVector(rt, cos(a) * r).add(V(0, sin(a) * r, 0)); s.p.lerp(w, 1 - Math.exp(-14 * dt)); s.s = smooth(0, .4, b.t - (s.i % 14) * .02); s.q.slerp(Q1.setFromUnitVectors(ZF, b.c.clone().setY(b.c.y + .4).sub(s.p).normalize()), 1 - Math.exp(-10 * dt)); if (b.t > .98 + s.i * .024) { s.st = 1; const g = V((Math.random() - .5) * 5, 0, (Math.random() - .5) * 5).add(b.c); g.y = groundAt(g.x, g.z); s.g = g; s.v = g.clone().sub(s.p).normalize(); s.q.setFromUnitVectors(ZF, s.v); sfx('blade'); } }
    else if (s.st === 1) { s.p.addScaledVector(s.v, 34 * dt); fx.p(s.p.clone(), V(), .3, .22, fx.pal.B); if (s.p.y < s.g.y + .75) { s.st = 2; s.t = 0; s.p.copy(s.g).addScaledVector(s.v, -.85); fx.burst(s.g, 7, 4); if (s.i % 4 === 0) { fx.ring(s.g, 1.3, .35); G.shake = max(G.shake, .1); fx.flash(s.g, 14); } for (const e of G.enemies) if (!e.dead && s.i % 5 === 0 && hypot(e.pos.x - b.c.x, e.pos.z - b.c.z) < 4.6) strike(e, .55, 1, V(0, 0, 0)); } }
    else s.t += dt;
  }
  if (b.t > 2.35 && !b.boom) { b.boom = true; sfx('boom'); fx.ring(b.c, 7, .9); fx.ring(b.c, 4.5, .6); fx.burst(b.c.clone().setY(b.c.y + .5), 160, 12, { g: 3, life: .9, size: .2 }); dust(b.c, 50); for (let i = 0; i < 4; i++) fx.slash(b.c.clone().setY(b.c.y + .7), i * 1.7, { roll: i * .8, arc: 6.1, size: 1.8, life: .6 }); G.shake = .4; G.stop = .1; fx.flash(b.c.clone().setY(b.c.y + 1.5), 60); fx.bl.length = 0; for (const e of G.enemies) if (!e.dead && hypot(e.pos.x - b.c.x, e.pos.z - b.c.z) < 6.2) strike(e, 4.2, 11, V(e.pos.x - b.c.x, 0, e.pos.z - b.c.z).normalize()); G.burst = null; }
}
function dash() {
  if (hero.dashCd > 0 || hero.clip?.ult || hero.hurtT > .1) return; if (hero.stam < 15) return ui.toast('기력이 부족합니다', .8); hero.stam -= 15; const m = moveDir(); if (m) hero.yaw = atan2(m.x, m.z); hero.dashDir = m ? m.normalize() : dirOf(hero.yaw); hero.dashT = .24; hero.dashCd = .38; hero.inv = max(hero.inv, .32); hero.clip = null; hero.ghost = 0; hero.vy = max(hero.vy, 0); sfx('dash'); dust(hero.pos, 12);
  if (G.enemies.some(e => !e.dead && (e.state === 'wind' && e.U.warn.value > .55 || e.state === 'strike' && !e.did) && e.pos.distanceTo(hero.pos) < 3.8 * max(1, e.scale * .8))) evade();
}
function jump() { if (hero.clip?.ult || hero.dashT > 0 || hero.jumps > 1 || hero.hurtT > .1) return; hero.jumps++; hero.vy = hero.jumps === 1 ? 7.4 : 8.2; hero.ground = false; hero.clip = null; sfx('jump'); dust(hero.pos, 8); if (hero.jumps === 2) { hero.flip = PI * 2; fx.ring(hero.pos, 1.3, .4); fx.burst(hero.pos, 16, 2.5, { g: 1 }); } }
G.hurtHero = ({ atk, dir: d, kb = 6, from }) => {
  if (hero.dead || G.stage || G.panel) return false; if (hero.inv > 0) { if (hero.dashT > 0 || hero.dashCd > .1) evade(); return false; }
  const n = damageTaken(atk * (.9 + Math.random() * .2), G.stats); hero.hp -= n; ui.text(chest(), n, 'me'); ui.hurt(); sfx('hurt'); G.shake = max(G.shake, .2); hero.inv = .6; if (hero.clip !== CLIPS.a5 && !hero.clip?.heavy) { hero.hurtT = .3; hero.clip = null; } if (d) hero.vel.addScaledVector(d, kb); fx.burst(chest(), 16, 4, { pal: RED });
  if (hero.hp <= 0) fall(); return true;
};
G.enemyStrike = (e, { range = 2.75, arc = 2.4, mult = 1, kb = 6, slash = true } = {}) => {
  const d = V(hero.pos.x - e.pos.x, 0, hero.pos.z - e.pos.z), l = d.length(); d.normalize(); if (slash) { fx.slash(e.pos.clone().setY(e.pos.y + 1.1 * e.scale), e.yaw, { roll: 1.05, arc: 3.0, size: e.scale, pal: RED }); sfx('swing'); }
  if (l > range * e.scale || abs(hero.pos.y - e.pos.y) > 1.7 || abs(angDiff(e.yaw, atan2(d.x, d.z))) > arc / 2) return false; return G.hurtHero({ atk: e.atk * mult, dir: d, kb, from: e });
};
function fall() { // 쓰러지면 다음 동료가 나서고, 모두 쓰러지면 다시 시작
  hero.hp = 0; hero.dead = true; hero.clip = null; G.lock = null; stateOf(char.id).hp = 0; const next = G.party.findIndex(c => c !== char && G.life(c.id) > 0); ui.toast(next < 0 ? '모두 쓰러졌습니다. 바로 앞에서 다시 시작합니다' : char.name + e_i(char.name) + ' 쓰러졌습니다', 2.4);
  G.wait = next < 0 ? 3 : 1.1; G.waitF = async () => { if (next < 0) return dir.fail(); hero.dead = false; await G.swap(next, true); hero.inv = 1.6; };
}
const evade = () => { if (G.evadeT > G.time) return; G.evadeT = G.time + 1; G.slow = .9; ui.text(chest().setY(hero.pos.y + 2), '간파!', 'ok'); sfx('dodge'); hero.energy = min(100, hero.energy + 15); hero.inv = .8; };

/* ---------- 매 프레임 ---------- */
const bA = V(), bB = V(), look = V(0, 1.3, 38), camP = V(4, 2, 46), focus = V();
function step(dt) {
  const h = hero, S = G.stats; G.time += dt; uTime.value += dt;
  for (const k of ['cdE', 'cdQ', 'comboT', 'buf', 'dashCd', 'inv', 'hurtT', 'armT', 'eb']) h[k] = max(0, h[k] - dt); if ((G.hitT -= dt) < 0 && G.hits) { G.hits = 0; ui.setCombo(0); }
  let mode = 'ground', acc = 14, want = V(); G.swapCd -= dt; if (G.wait > 0 && (G.wait -= dt) <= 0) G.waitF?.(); if (G.stage) h.buf = 0; const m = G.started && !G.panel && !G.stage && !h.dead && h.hurtT <= 0 ? moveDir() : null; let glide = false;
  if (K.atk && ptrDown && h.buf <= 0) h.buf = .1;
  if (h.buf > 0 && h.dashT <= 0 && h.hurtT <= 0 && (!h.clip || h.clipT > (h.clip.quick ?? h.clip.cancel))) attack(); if (h.eb > 0 && h.dashT <= 0) skillE();
  if (h.clip) {
    const c = h.clip; h.clipT += dt; (c.hits || []).forEach((x, i) => { if (i >= h.done && h.clipT >= x.t) { h.done = i + 1; doHit(x); } }); if (c.cast && !h.cast && h.clipT >= c.cast) { h.cast = true; cast(); }
    if (c.move && h.clipT > c.move[0] && h.clipT < c.move[1]) { const e = h.target, dd = e && !e.dead ? hypot(e.pos.x - h.pos.x, e.pos.z - h.pos.z) - 1.25 : 9; if (dd > 0) want = dirOf(h.yaw).multiplyScalar(min(c.move[2], e ? max(3, dd * 9) : c.move[2])); acc = 60; } else acc = 18;
    if (h.clipT > c.cancel && m && !h.buf || h.clipT > c.dur) h.clip = null;
  } else if (h.dashT > 0) { h.dashT -= dt; mode = 'dash'; want.copy(h.dashDir).multiplyScalar(17); acc = 50; if ((h.ghost -= dt) < 0) { h.ghost = .055; fx.ghost(ghostParts()); } }
  else if (m) {
    const run = K.ShiftLeft || K.ShiftRight || K.tdash, spr = run && h.stam > 1 && !h.tired; if (h.stam <= 1) h.tired = true; if (!run || h.stam > 30) h.tired = false; if (spr && h.ground) h.stam -= 13 * dt; const sp = (spr ? 9.4 : 5.6) * S.speed * m.length();
    const y = atan2(m.x, m.z), dy = angDiff(h.yaw, y); h.yaw += dy * (1 - Math.exp(-(h.ground ? 13 : 5) * dt)); h.lean = damp(h.lean, clamp(-dy * .35, -.22, .22) * (spr ? 1.2 : .7), 8, dt); want.copy(dirOf(h.yaw)).multiplyScalar(sp); acc = h.ground ? 11 : 4;
    if (spr && h.ground && Math.random() < dt * 14) dust(h.pos, 1);
  } else if (!h.ground) acc = 1.2;
  if (!m) h.lean = damp(h.lean, 0, 8, dt); if (h.hurtT > 0) { mode = 'hurt'; acc = 6; } if (h.dead) mode = 'dead';
  h.vel.x = damp(h.vel.x, want.x, acc, dt); h.vel.z = damp(h.vel.z, want.z, acc, dt); h.pos.x += h.vel.x * dt; h.pos.z += h.vel.z * dt; G.collide(h.pos, .28);
  const LIM = area.limit || 64, r = hypot(h.pos.x, h.pos.z); if (r > LIM) { h.pos.x *= LIM / r; h.pos.z *= LIM / r; } if (G.leash && G.enemies.some(e => !e.dead)) { const [lx, lz, lr] = G.leash, dx = h.pos.x - lx, dz = h.pos.z - lz, d = hypot(dx, dz); if (d > lr && d < lr + 6) { h.pos.x = lx + dx * lr / d; h.pos.z = lz + dz * lr / d; } }
  const gy = groundAt(h.pos.x, h.pos.z);
  if (h.ground) { if (h.pos.y - gy > .7) { h.ground = false; h.jumps = 1; h.vy = 0; } else h.pos.y = damp(h.pos.y, gy, 22, dt); }
  if (!h.ground) {
    glide = (K.Space || K.tjump) && h.vy < -1 && h.stam > 0 && !h.clip && h.pos.y - gy > .6; if (glide) { h.stam -= 7 * dt; h.vy = damp(h.vy, -1.5, 7, dt); if (Math.random() < dt * 24) fx.p(h.pos.clone().add(V((Math.random() - .5) * 1.6, 1.2, (Math.random() - .5) * 1.6)), V(0, .6, 0), .7, .1, fx.pal.B); } else h.vy -= (h.clip?.ult ? 0 : h.clip ? 9 : 20) * dt;
    if (!h.clip?.ult || h.clipT > 1.4) h.pos.y += h.vy * dt; if (h.pos.y <= gy) { h.pos.y = gy; if (h.vy < -7) { dust(h.pos, 18); G.shake = max(G.shake, .05); } h.ground = true; h.jumps = 0; h.vy = 0; h.flip = 0; } else if (mode === 'ground') mode = 'air';
  }
  h.flip = max(0, h.flip - dt * 13); if (!m || !h.ground) h.stam = min(100, h.stam + (glide ? 0 : 22) * dt); else if (!(K.ShiftLeft || K.ShiftRight || K.tdash)) h.stam = min(100, h.stam + 22 * dt);
  h.speed = hypot(h.vel.x, h.vel.z); h.phase += dt * lerp(5, 12.4, smooth(0, 9, h.speed)) * smooth(.1, 1, h.speed); const foot = Math.floor(h.phase / PI); if (foot !== h.foot && mode === 'ground' && h.speed > 4.5 && !h.clip) dust(h.pos, 1); h.foot = foot;
  const armed = h.armT > 0 || G.enemies.some(e => !e.dead && e.state !== 'idle'); model.setArmed(!!armed && !h.clip?.sheath?.(h.clipT));
  model.update(dt, { pos: h.pos, yaw: h.yaw, mode, speed: h.clip ? 0 : h.speed, phase: h.phase, vy: h.vy, armed, glide, clip: h.clip, clipT: h.clipT, flip: PI * 2 - h.flip, lean: h.lean, floor: gy, ground: groundAt, power: h.clip || h.dashT > 0 ? 1 : armed ? .35 : .12 });
  model.bladePoints(bA, bB); fx.trail(!!h.clip && model.armed && !h.clip?.ult && h.clipT < (h.clip.trail ?? h.clip.dur * .75), bA, bB, dt);
  for (const e of G.enemies) if (e.g) e.g.visible = !G.panel && !(e.dead && e.deadT > 1.3 && !e.keep); // 장비창에서는 캐릭터만 보이게
  if (!G.panel && G.started && !G.stage) for (const e of G.enemies) { poiseTick(e, dt); e.update(dt, G); if (e.dead) continue; const R0 = area.limit || 64, q = hypot(e.pos.x, e.pos.z); if (q > R0) { e.pos.x *= R0 / q; e.pos.z *= R0 / q; } } else for (const e of G.enemies) e.place(sin(G.time * 2 + e.home.x) * .04), e.U.dis.value = e.dead ? 1 : 0; if (!G.panel && !G.stage) G.threat?.update(dt); if (G.threat?.root) G.threat.root.visible = !G.panel; if (G.started && !G.panel) dir.update(dt); W.update?.(dt, h, cam); shade(h);
  updateShots(dt); updateClones(dt); jd.update(dt); sm.update(dt); th.update(dt); ar.update(dt); for (const e of G.enemies) e.close = hypot(e.pos.x - cam.position.x, e.pos.z - cam.position.z) < 3.7; if (G.lock && (G.lock.dead || G.lock.pos.distanceTo(h.pos) > 26)) G.lock = null;
}
var gp; function ghostParts() { if (!gp) { gp = []; model.root.traverse(o => { if (o.isMesh && !o.userData.outline && o.visible) gp.push([o, false]); }); model.dyn.forEach(o => gp.push([o, true])); } return gp.filter(([o]) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; }); }
let ptrDown = false; addEventListener('pointerup', e => { if (K.atk === e.pointerId) K.atk = 0; }); addEventListener('pointerdown', () => ptrDown = true, true); cv.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.button === 0) K.atk = e.pointerId; });

const cineP = V(), cineL = V(), look2 = V();
function camera(dt) {
  if (G.shot && !G.panel) { const s = G.shot; cam.position.copy(s.p); cam.position.y = max(cam.position.y, groundAt(s.p.x, s.p.z) + .25); cam.lookAt(s.l); cam.fov = VW < VH ? s.fov * 1.25 : s.fov; cam.updateProjectionMatrix(); camP.copy(cam.position); look.copy(hero.pos).setY(hero.pos.y + 1.38); camD.x = camD.y = 0; return; }
  const h = hero, s = touch ? .0042 : .0026; 
  if (G.panel) { h.yaw -= 0; G.pYaw = (G.pYaw ?? 0) + camD.x * .006; const a = h.yaw + .35 - G.pYaw, side = VW > 640 ? .62 : 0, d = 3.3, f = V(sin(a), 0, cos(a)), rt = V(-f.z, 0, f.x), t = h.pos.clone().add(V(0, VW > 640 ? .98 : .55, 0)).addScaledVector(rt, -side); camD.x = camD.y = 0; const p = t.clone().addScaledVector(f, d); p.y = max(p.y + .12, groundAt(p.x, p.z) + .3); const e = G.snap ? 1 : 1 - Math.exp(-7 * dt); G.snap = 0; /* 열 때는 바로 앞으로: 등 뒤에서 몸을 뚫고 지나가지 않게 */ camP.lerp(p, e); look.lerp(t, e); cam.position.copy(camP); cam.lookAt(look); return; } G.pYaw = 0;
  if (!G.started) { const a = h.yaw + .5 + sin(G.time * .12) * .45; const p = h.pos.clone().add(V(sin(a) * 3.4, 1.15, cos(a) * 3.4)); p.y = max(p.y, groundAt(p.x, p.z) + .4); cam.position.copy(p); const f = h.pos.clone().setY(h.pos.y + 1.12).sub(p), rt = V(-f.z, 0, f.x).normalize(); look.copy(h.pos).setY(h.pos.y + 1.12); if (VW > 800) look.addScaledVector(rt, -.95); cam.lookAt(look); camP.copy(p); return; }
  G.camYaw -= camD.x * s; G.camPitch = clamp(G.camPitch + camD.y * s * .85, -.5, 1.25); camD.x = camD.y = 0;
  if (G.lock) { const l = G.lock.pos; G.camYaw += angDiff(G.camYaw, atan2(l.x - h.pos.x, l.z - h.pos.z)) * (1 - Math.exp(-5 * dt)); G.camPitch = damp(G.camPitch, .27, 3, dt); }
  let dist = G.dist, pitch = G.camPitch; G.shotCam = max(0, (G.shotCam || 0) - dt); if (h.clip?.ult) { dist = h.clipT < h.clip.near ? 4.4 : 8.5; pitch = h.clipT < h.clip.near ? -.12 : .42; }
  G.cd = damp(G.cd ?? dist, dist + smooth(6.5, 9.5, h.speed) * .9, 5, dt); G.cp = damp(G.cp ?? pitch, pitch, h.clip?.ult ? 6 : 26, dt);
  focus.copy(G.focus || h.pos); focus.y += 1.38 + (h.clip?.ult ? .6 : 0); look.x = damp(look.x, focus.x, 16, dt); look.z = damp(look.z, focus.z, 16, dt); look.y = damp(look.y, focus.y, 9, dt);
  const cp = cos(G.cp), d = V(sin(G.camYaw) * cp, -sin(G.cp), cos(G.camYaw) * cp); let L = G.cd; for (let i = 1; i <= 10; i++) { const q = look.clone().addScaledVector(d, -G.cd * i / 10); if (q.y < groundAt(q.x, q.z) + .22) { L = max(.9, G.cd * (i - 1) / 10 + .15); break; } }
  camP.copy(look).addScaledVector(d, -L); camP.y = max(camP.y, groundAt(camP.x, camP.z) + .24); cam.position.copy(camP); if (G.shake > 0) { const k = G.shake * .5 * G.feel; cam.position.add(V((Math.random() - .5) * k, (Math.random() - .5) * k, (Math.random() - .5) * k)); G.shake = max(0, G.shake - dt * .75); }
  { const k = h.clip?.cine; G.cine = k && h.clipT < h.clip.cancel ? 1 : max(0, (G.cine || 0) - dt * 2.4); if (k && G.cine === 1) { let i = 0; while (i < k.length - 2 && h.clipT >= k[i + 1][0]) i++; const a = k[i], b = k[i + 1], u = b[6] ? 0 : smooth(a[0], b[0], h.clipT), q = a.slice(0, 6).map((x, j) => lerp(x, b[j], u)), y = h.yaw + q[1], f = dirOf(h.yaw), tall = VW < VH ? 1.25 : 1; cineL.copy(h.pos).addScaledVector(f, q[5] * (VW < VH ? .5 : 1)).setY((q[5] ? groundAt(h.pos.x, h.pos.z) : h.pos.y) + q[4]); cineP.copy(cineL).add(V(sin(y) * q[3] * tall, 0, cos(y) * q[3] * tall)); cineP.y = max(h.pos.y * 0 + groundAt(h.pos.x, h.pos.z) + q[2], groundAt(cineP.x, cineP.z) + .25); }
    if (G.cine > 0) { const e = smooth(0, 1, G.cine); cam.position.lerp(cineP, e); look2.copy(look).lerp(cineL, e); } }
  cam.lookAt(G.cine > 0 ? look2 : look); G.fov = damp(G.fov ?? cam.fov, (VW < VH ? 62 : 46) + smooth(6.5, 9.5, h.speed) * 7, 5, dt); G.kick = damp(G.kick, 0, 7, dt); G.kickS = damp(G.kickS || 0, G.kick, 28, dt); cam.fov = G.fov + G.kickS * G.feel; cam.updateProjectionMatrix();
}
function draw() {
  cam.updateMatrixWorld(); if (!W) return; W.sky.position.copy(cam.position); const f = V(0, 0, -1).applyQuaternion(cam.quaternion).setY(0).normalize(); if (W.grassU) { W.grassU.uC.value.copy(cam.position).addScaledVector(f, 13); W.grassU.uP.value.copy(hero.pos); }
  const c = hero.pos.clone().addScaledVector(f, 9), q = 60 / 2048 * 4; c.x = Math.round(c.x / q) * q; c.y = Math.round(c.y / q) * q; c.z = Math.round(c.z / q) * q; W.sun.target.position.copy(c); W.sun.position.copy(c).addScaledVector(SUN, 70);
  sunView.value.copy(SUN).transformDirection(cam.matrixWorldInverse); const p = SUN.clone().multiplyScalar(500).add(cam.position).project(cam), vis = sunView.value.z < 0 ? smooth(-1.9, -.7, -max(abs(p.x), abs(p.y))) : 0; grade.uniforms.sun.value.set(p.x * .5 + .5, p.y * .5 + .5, vis);
  grade.uniforms.hit.value = min(1, G.shake * 5); grade.uniforms.mood.value = damp(grade.uniforms.mood.value, model.mood || 0, 4, .016); grade.uniforms.dim.value = damp(grade.uniforms.dim.value, hero.clip?.ult && !hero.clip.lotus && hero.clipT < 1.5 ? .38 : 0, 8, .016); comp.render();
}
let last = 0, ft = 16, ftN = 0;
function frame(now) {
  if (G.busy) { requestAnimationFrame(frame); last = now; return; }
  if (!G.manual) requestAnimationFrame(frame); let dt = min(.05, (now - last) / 1000 || .016); const raw = now - last; last = now;
  if (raw < 200) { ft = lerp(ft, raw, .04); if (++ftN > 100) { const o = pr, mx = min(devicePixelRatio, 1.5); if (ft > 24) pr = max(.55, pr * .85); else if (ft < 14 && pr < mx) pr = min(mx, pr * 1.08); if (abs(pr - o) > .02) resize(); ftN = 0; } } // 느린 기기에서는 해상도를 자동으로 낮춤
  tick(dt); draw();
}
function tick(dt) { let g = dt; if (G.stop > 0) { G.stop -= dt / G.feel; g = dt * .06; } else if (G.slow > 0) { G.slow -= dt; g = dt * .3; } step(g); camera(dt); fx.update(g, VH * pr); if (G.started) ui.update(dt, cam, VW, VH); }
/* ---------- 발밑 그늘: 바닥에 붙어 보이게 ---------- */
const footP = V(), footD = V(), footQ = new THREE.Quaternion(), footG = new THREE.CircleGeometry(1, 28).rotateX(-PI / 2), footM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, vertexShader: 'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;void main(){float d=dot(u,u);gl_FragColor=vec4(.05,.03,.07,min(.82,1.15*exp(-d*2.6)*(1.-d)));}' }), feet = [], footN = V();
function shade(h) {
  let k = 0; const at = p => { const m = feet[k] ||= (() => { const m = new THREE.Mesh(footG, footM); m.renderOrder = 1; scene.add(m); return m; })(); k++; const y = groundAt(p.x, p.z), e = .3; m.position.set(p.x, y + .02, p.z); footN.set(groundAt(p.x - e, p.z) - groundAt(p.x + e, p.z), e * 2, groundAt(p.x, p.z - e) - groundAt(p.x, p.z + e)).normalize(); m.quaternion.setFromUnitVectors(cineU, footN); m.scale.setScalar(max(.01, .5 - (p.y - y) * .25)); m.visible = p.y - y < 2; };
  // 발마다 하나: 신발 길이보다 조금 크게, 발이 들리면 옅고 작게
  const sole = (m, p) => { const J = m?.J; if (!J?.anL || p.y - groundAt(p.x, p.z) > .5) return at(p); m.scene.updateWorldMatrix(true, true); for (const q of ['anL', 'anR']) { J[q].getWorldPosition(footP); footD.set(0, 0, 1).transformDirection(J[q].matrixWorld).setY(0).normalize(); const up = footP.y - p.y - (m.AT?.anL.y || .11); at(footP.addScaledVector(footD, .055).setY(p.y)); const f = feet[k - 1], s = max(.01, 1 - max(0, up) * 3.2); f.scale.set(.20 * s, 1, .31 * s); f.quaternion.multiply(footQ.setFromAxisAngle(cineU, atan2(footD.x, footD.z))); } };
  sole(model, h.pos); for (const a of dir.actors) sole(a.model, a.pos); for (; k < feet.length; k++) feet[k].visible = false;
}
const cineU = V(0, 1, 0);
/* ---------- 지역 이동·이야기 ---------- */
const nap = ms => new Promise(f => setTimeout(f, G.manual ? 0 : ms)), cover = $('cover');
const toneOf = () => { const g = area.grade || {}, u = grade.uniforms; u.tint.value.set(...(g.tint || [1, 1, 1])); u.lift.value.set(...(g.lift || [0, 0, 0])); u.sat.value = g.sat ?? 1; u.rays.value = g.rays ?? 1; bloom.strength = g.bloom ?? .42; }; toneOf();
const fade = async (v, t = .3) => { cover.style.transitionDuration = t + 's'; cover.classList.toggle('on', !!v); await nap(t * 1000 + 30); };
async function travel(id, at, cast = [], bosses = []) {
  $('ctip').textContent = areaOf(id).name; $('cbar').style.transform = 'scaleX(.05)'; await fade(1, .35); G.busy = true; dir.clearFoes(); fx.bl.length = 0; G.burst = null; G.octo = null; G.leash = null; hero.clip = null; hero.vel.set(0, 0, 0); hero.dead = false; for (const c of [G.arts, G.smoke, G.thread, G.jade]) c.clear?.();
  if (G.area !== id) { await nap(60); W.dispose?.(); W = null; colliders.length = 0; area = areaOf(id); G.area = id; G.areaInfo = area; W = buildWorld(scene, id); heights(); drawMap(); toneOf(); store('ug.area', id); } $('cbar').style.transform = 'scaleX(.4)';
  let k = 0; const all = [...new Set([...G.party.map(c => c.id), ...cast])], bar = () => $('cbar').style.transform = `scaleX(${.4 + .6 * ++k / (all.length + bosses.length)})`; for (const c of all) { await nap(30); await makeModel(c); bar(); } for (const t of bosses) { await FOE.preloadFoe?.(t); bar(); } if (!G.party.includes(char) && G.party[0]) await G.setChar(G.party[0].id);
  put(at); music.area(id); for (let i = 0; i < 20; i++) step(1 / 60); G.busy = false; if (!G.manual) { camera(.016); draw(); } fade(0, .7);
}
function put(at) { if (!at) home(); else { const [x, z] = dir.spot(at); hero.pos.set(x, groundAt(x, z), z); } hero.vel.set(0, 0, 0); G.camYaw = hero.yaw; G.camPitch = .16; model.root.position.copy(hero.pos); model.resetPhysics(); look.copy(hero.pos).setY(hero.pos.y + 1.38); }
const heal = (k, all) => { hero.hp = min(G.stats.hp, hero.hp + G.stats.hp * k); for (const c of G.party) if (c !== char) { const p = stateOf(c.id); p.hp = min(1, max(p.hp, 0) + k); } };
const revive = () => { hero.dead = false; hero.hp = G.stats.hp; hero.stam = 100; hero.inv = 1.5; hero.hurtT = 0; for (const k in G.ps) G.ps[k].hp = 1; };
const dir = director({ G, scene, hero, fx, ui, api: { travel, fade, put, heal, revive, foe, RED, gearOf, model: makeModel, setChar: id => G.setChar(id), party: setParty, relock: lockPtr, leash: (p, r) => G.leash = [...p, r], levelUp: () => { const r = hero.hp / G.stats.hp; applyGear(); hero.hp = G.stats.hp * min(1, r + .3); }, ending } }); G.dir = dir;
if (FOE.makeFoeAsync) import('./threat.js').then(m => G.threat = m.threat({ G, hero, fx, sfx, groundAt, scene }));
dir.free = async (id = G.area) => { ui.chapter({ no: '', name: areaOf(id).name }); ui.goal(S.free ? '연습장. 봇짐에서 인물과 장비 바꾸기' : '봇짐의 지도에서 갈 곳 고르기', ''); dir.st.step = null; dir.st.pend = false; dir.st.trial = null; dir.st.k = null; dir.unmark(); dir.dropAll(); await travel(id); dir.st.lv = S.lv; dir.chests(); if (S.free) { await practice(); if (G.enemies.length > 5) dir.clearFoes(), await practice(); } };
G.goto = async (ch, what) => { setPanel(false); if (what === 'trial') return dir.trial(CHAPTERS[ch].area); if (S.free) return dir.free(CHAPTERS[ch].area); if (ch === S.ch) return dir.begin(ch, S.step); dir.begin(ch, 0, true); };
async function ending() { await fade(1, 1.2); S.ch = CHAPTERS.length; S.step = 0; keep(); document.exitPointerLock?.(); $('hud').hidden = true; $('cast').innerHTML = CHARS.map(c => `<li><img src="art/${c.id}.webp" alt="">${c.name}</li>`).join(''); $('credits').hidden = false; await fade(0, 1); music.area('title'); }
$('how').onclick = () => { const k = $('keys'); k.hidden = !k.hidden; $('how').setAttribute('aria-expanded', !k.hidden); };
$('cend').onclick = async () => { $('credits').hidden = true; $('hud').hidden = false; dir.free('danpung'); };
$('talk').onclick = e => { if (e.target.id === 'tskip') dir.skip(); else if (e.target.id === 'tauto') { S.auto = !S.auto; $('tauto').classList.toggle('on', S.auto); } else dir.next(); };
Object.assign(G, { comp, grade, tick, draw, press, K, cam, fx, model, setPanel, ui, renderer });
model.setArmed(false); model.resetPhysics(); for (let i = 0; i < 40; i++) step(1 / 60); draw(); requestAnimationFrame(frame);
{ const k = hasSave(); $('go').disabled = false; $('go').textContent = k ? '이어서 하기' : '이야기 시작'; $('new').hidden = !k; $('free').hidden = false; if (k) $('sinfo').textContent = S.ch >= CHAPTERS.length ? '이야기를 끝까지 보았습니다' : `${CHAPTERS[S.ch].no} ${CHAPTERS[S.ch].name}`; }
