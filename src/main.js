import * as THREE from 'three';
import { EffectComposer } from '../vendor/addons/postprocessing/EffectComposer.js';
import { RenderPass } from '../vendor/addons/postprocessing/RenderPass.js';
import { ShaderPass } from '../vendor/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from '../vendor/addons/postprocessing/UnrealBloomPass.js';
import { V, sin, cos, PI, max, min, abs, clamp, lerp, damp, smooth, angDiff, atan2, hypot, uTime } from './util.js';
import { CHARS, computeStats, rollDamage, damageTaken } from './data.js';
import { buildWorld, groundAt, pathX, colliders, SUN, sunView, ARENA } from './world.js';
import { Hero, CLIPS } from './hero.js';
import { FX } from './fx.js';
import { jade } from './jade.js';
import { smoke } from './smoke.js';
import { thread } from './thread.js';
import { arts } from './arts.js';
import { Enemy, RED } from './enemy.js';
import { UI } from './ui.js';
import { sfx, startAudio, toggleMute } from './audio.js';

const $ = id => document.getElementById(id), touch = matchMedia('(pointer:coarse)').matches; if (touch) document.body.classList.add('touch');
await new Promise(r => setTimeout(r, 30));
await Promise.race([document.fonts?.load('700 40px "Noto Serif KR"', '雲劍門').catch(() => 0), new Promise(r => setTimeout(r, 1500))]);

const renderer = new THREE.WebGLRenderer({ canvas: $('c'), powerPreference: 'high-performance' }); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(46, 1, .1, 900), W = buildWorld(scene), fx = new FX(scene);
const save = k => { try { return localStorage.getItem(k); } catch { return null; } }, store = (k, v) => { try { localStorage.setItem(k, v); } catch { } };
// 인물: 고른 사람만 바로 만들고, 나머지는 처음 부를 때 만든다
const models = {}, BUILTIN = { unhwi: async () => Hero, gildong: async () => (await import('./gildong.js')).Gildong, taila: async () => (await import('./taila.js')).Taila, byeokha: async () => (await import('./byeokha.js')).Byeokha, hongyeon: async () => (await import('./hongyeon.js')).Hongyeon, mukran: async () => (await import('./mukran.js')).Mukran },
  makeModel = async id => models[id] ||= new (await (BUILTIN[id] || CHARS.find(c => c.id === id).load)())(scene);
let char = CHARS.find(c => c.id === save('ug.c')) || CHARS[0], model = await makeModel(char.id).catch(e => { console.error(e); char = CHARS[0]; return makeModel(char.id); });

/* ---------- 후처리: 블룸 + 빛내림 + 색보정 ---------- */
const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }), comp = new EffectComposer(renderer, rt); comp.addPass(new RenderPass(scene, cam));
// NaN/무한대 픽셀 하나가 블룸을 거치면 화면 전체가 하얗게(또는 검게) 변한다. 번지기 전에 여기서 걸러 낸다.
const CLEAN = `float ok(float x){return (floatBitsToUint(x)&0x7f800000u)==0x7f800000u?0.:clamp(x,0.,24.);}vec3 ok(vec3 c){return vec3(ok(c.r),ok(c.g),ok(c.b));}`;
comp.addPass(new ShaderPass(new THREE.ShaderMaterial({ uniforms: { tDiffuse: { value: null } }, vertexShader: `varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}`, fragmentShader: `varying vec2 u;uniform sampler2D tDiffuse;${CLEAN}void main(){gl_FragColor=vec4(ok(texture2D(tDiffuse,u).rgb),1.);}` })));
const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .42, .65, .95); comp.addPass(bloom);
const grade = new ShaderPass(new THREE.ShaderMaterial({ uniforms: { tDiffuse: { value: null }, sun: { value: new THREE.Vector3() }, t: uTime, hit: { value: 0 }, asp: { value: 1 }, dim: { value: 0 }, mood: { value: 0 } }, vertexShader: `varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader: `varying vec2 u;uniform sampler2D tDiffuse;uniform vec3 sun;uniform float t,hit,asp,dim,mood;
  vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
  void main(){vec2 c=u-.5;vec3 k;float ca=hit*.006;k.r=texture2D(tDiffuse,u+c*ca).r;k.g=texture2D(tDiffuse,u).g;k.b=texture2D(tDiffuse,u-c*ca).b;k=min(k,vec3(20.));
  if(sun.z>0.){vec2 d=(sun.xy-u)*.035;float j=fract(sin(dot(u,vec2(12.99,78.23)))*43758.5);vec3 s=vec3(0.);float w=1.;vec2 p=u+d*j;for(int i=0;i<24;i++){vec3 q=texture2D(tDiffuse,p).rgb;float l=dot(q,vec3(.3,.5,.2));s+=min(q,vec3(1.6))*smoothstep(.5,1.1,l)*w;w*=.955;p+=d;}
    k+=s*vec3(1.,.74,.52)*.02*sun.z;}
  k*=1.-dim;k=aces(k*1.02);float l=dot(k,vec3(.3,.59,.11));k=mix(vec3(l),k,1.13);k=mix(k*vec3(.96,.97,1.07),k*vec3(1.05,1.,.95),l);k=pow(max(k,vec3(0.)),vec3(.95));
  if(mood>0.){float g=dot(k,vec3(.3,.59,.11));vec3 q=mix(vec3(g),k,.86)*vec3(.95,.99,.98);q=q*.93+vec3(.012,.026,.028)*(1.-g);k=mix(k,q,mood);}
  float v=dot(c*vec2(min(asp,1.8)*.62,1.),c*vec2(min(asp,1.8)*.62,1.));k*=1.-v*.85;k=mix(k*12.92,1.055*pow(max(k,vec3(.0031)),vec3(1./2.4))-.055,step(vec3(.0031308),k));
  k+=(fract(sin(dot(u+t*.01,vec2(12.9,78.2)))*43758.5)-.5)/200.;gl_FragColor=vec4(k,1.);}` })); comp.addPass(grade);
let pr = min(devicePixelRatio, touch ? 1.25 : 1.5), VW = 1, VH = 1;
function resize() { VW = innerWidth || 1; VH = innerHeight || 1; renderer.setPixelRatio(pr); renderer.setSize(VW, VH, false); comp.setPixelRatio(pr); comp.setSize(VW, VH); cam.aspect = VW / VH; cam.fov = VW < VH ? 62 : 46; cam.updateProjectionMatrix(); grade.uniforms.asp.value = VW / VH; } addEventListener('resize', resize); resize();

/* ---------- 상태 ---------- */
const hero = { pos: V(0, 0, 41), vel: V(), vy: 0, yaw: PI, hp: 1, stam: 100, energy: 100, cdE: 0, cdQ: 0, ground: true, jumps: 0, phase: 0, speed: 0, clip: null, clipT: 0, combo: 0, comboT: 0, buf: 0, dashT: 0, dashCd: 0, inv: 0, hurtT: 0, armT: 0, flip: 0, dead: false, lean: 0, power: 0, eb: 0 };
const HOME = V(pathX(41), 0, 41); HOME.y = groundAt(HOME.x, HOME.z); hero.pos.copy(HOME);
const G = window.game = { hero, scene, time: 0, enemies: [], lock: null, camYaw: PI, camPitch: .2, dist: 5.2, started: false, panel: false, stop: 0, slow: 0, shake: 0, kick: 0, feel: 1, kills: 0, bossK: 0, hits: 0, hitT: 0, shots: [], burst: null };
const ui = new UI(G), slot = (t, c = char) => 'ug.' + t + (c === CHARS[0] ? '' : '.' + c.id);
function loadGear() { G.char = char; G.model = model; G.weapon = char.weapons.find(w => w.id === save(slot('w'))) || char.weapons[0]; G.armor = char.armors.find(a => a.id === save(slot('a'))) || char.armors[0]; G.hat = !!char.hat && save(slot('hat')) === '1'; model.wearHat?.(G.hat); } loadGear();
function applyGear() { const o = G.stats; G.prevStats = o; G.stats = computeStats(G.weapon, G.armor); hero.hp = o ? hero.hp / o.hp * G.stats.hp : G.stats.hp; model.setGear(G.weapon, G.armor); fx.setPalette(G.weapon); ui.gear(); }
G.setHat = v => { if (!char.hat) return; G.hat = v; model.wearHat(v); store(slot('hat'), v ? 1 : 0); sfx('equip'); };
let swapping = false;
G.swap = async i => {
  const c = CHARS[i]; if (!c || c === char || swapping || hero.dead || hero.clip?.ult) return; swapping = true;
  try { if (!models[c.id]) { ui.toast(c.name + ' 부르는 중…', 9); await new Promise(f => setTimeout(f, 40)); } const m = await makeModel(c.id); if (hero.dead) return; model.scene.visible = false; char = c; model = m; m.scene.visible = true; hero.clip = null; hero.combo = 0; gp = null; loadGear(); G.stats && applyGear(); store('ug.c', c.id); m.armed = undefined; m.setArmed(false); m.sway.y = hero.yaw; m.root.position.copy(hero.pos); m.root.rotation.y = hero.yaw; m.resetPhysics(); fx.ring(hero.pos, 1.8, .5); fx.burst(chest(), 60, 3.2, { g: -1, size: .14 }); sfx('dodge'); ui.toast(c.name + ' ' + c.hanja, 1.4); if (G.panel) ui.drawPanel(); }
  catch (e) { console.error(e); ui.toast('인물을 불러오지 못했습니다. 다시 시도해 주세요.', 2.5); } finally { swapping = false; }
};
G.equip = (t, i) => { if (t === 'c') return G.swap(i); if (t === 'w') G.weapon = char.weapons[i]; else G.armor = char.armors[i]; applyGear(); store(slot('w'), G.weapon.id); store(slot('a'), G.armor.id); hero.armT = t === 'w' ? 3 : 0; sfx('equip'); fx.burst(hero.pos.clone().setY(hero.pos.y + 1), 40, 2.4, { g: -1, size: .1 }); };
applyGear(); ui.trees(colliders); $('party').onclick = e => { const b = e.target.closest('button'); if (b) G.swap(+b.dataset.i); };
for (const [x, z, e] of [[-5, 4], [5.5, 1.5], [-6, -6], [6.5, -6.5], [0, -8.5, 1]]) G.enemies.push(new Enemy(scene, x, z, e));
colliders.forEach(c => { c.y = groundAt(c.x, c.z); });
G.collide = (p, r, self) => { for (const c of colliders) { const dx = p.x - c.x, dz = p.z - c.z, d = hypot(dx, dz), R = r + c.r; if (d < R && d > 1e-4 && p.y < c.y + 3.2) { p.x += dx / d * (R - d); p.z += dz / d * (R - d); } } for (const e of G.enemies) { if (e === self || e.dead) continue; const dx = p.x - e.pos.x, dz = p.z - e.pos.z, d = hypot(dx, dz), R = r + .38 * e.scale; if (d < R && d > 1e-4 && abs(p.y - e.pos.y) < 2) { const k = self ? .5 : 1; p.x += dx / d * (R - d) * k; p.z += dz / d * (R - d) * k; } } };
G.canAttack = e => G.enemies.filter(o => o !== e && (o.state === 'wind' || o.state === 'strike')).length < 2;
G.warn = e => { sfx('warn'); fx.burst(e.pos.clone().setY(e.pos.y + 2.3), 10, 1.4, { pal: RED, g: 0, life: .35, size: .1 }); };

/* ---------- 입력 ---------- */
const K = {}, mv = { x: 0, y: 0 }; let locked = false, drag = null; const camD = { x: 0, y: 0 };
const press = a => { if (!G.started) return; if (a === 'gear') return setPanel(!G.panel); if (G.panel || hero.dead) return; ({ atk: () => hero.buf = .28, dash, jump, e: skillE, q: skillQ, lock: toggleLock })[a]?.(); };
const KEY = { ShiftLeft: 'dash', ShiftRight: 'dash', Space: 'jump', KeyE: 'e', KeyQ: 'q', Tab: 'lock', KeyC: 'gear', KeyJ: 'atk' };
addEventListener('keydown', e => { if (e.repeat) { if (KEY[e.code] && G.started) e.preventDefault(); return; } K[e.code] = 1; if (G.started && KEY[e.code]) { e.preventDefault(); press(KEY[e.code]); } if (G.started && /^Digit[1-9]$/.test(e.code)) G.swap(+e.code[5] - 1); if (e.code === 'KeyH' && G.started) G.setHat(!G.hat); if (e.code === 'KeyB') setGlow(!bloom.enabled); if (e.code === 'KeyM') ui.toast(toggleMute() ? '소리 끔' : '소리 켬', 1); if (e.code === 'Escape' && G.panel) setPanel(false); });
addEventListener('keyup', e => K[e.code] = 0); addEventListener('blur', () => { for (const k in K) K[k] = 0; });
const cv = $('c'), lockPtr = () => { if (!touch) try { cv.requestPointerLock()?.catch?.(() => 0); } catch { } };
document.addEventListener('pointerlockchange', () => locked = document.pointerLockElement === cv);
cv.addEventListener('contextmenu', e => e.preventDefault());
const ptr = new Map(), stick = $('stick'), knob = stick.firstElementChild;
cv.addEventListener('pointerdown', e => {
  if (!G.started) return; if (e.pointerType === 'mouse') { if (G.panel) { drag = 1; return; } if (e.button === 0) press('atk'); if (e.button === 2) press('dash'); if (!locked) { drag = 1; lockPtr(); } return; }
  cv.setPointerCapture(e.pointerId); const left = e.clientX < VW * .42 && !G.panel; ptr.set(e.pointerId, { left, x: e.clientX, y: e.clientY }); if (left) Object.assign(stick.style, { left: e.clientX - 62 + 'px', top: e.clientY - 62 + 'px', bottom: 'auto' });
});
addEventListener('pointermove', e => {
  const p = ptr.get(e.pointerId); if (p) { const dx = e.clientX - p.x, dy = e.clientY - p.y; if (p.left) { const d = hypot(dx, dy), k = min(d, 50) / (d || 1); mv.x = dx * k / 50; mv.y = -dy * k / 50; knob.style.transform = `translate(${dx * k}px,${dy * k}px)`; } else { camD.x += dx * 1.9; camD.y += dy * 1.6; p.x = e.clientX; p.y = e.clientY; } return; }
  if (e.pointerType === 'mouse' && (locked || drag)) { camD.x += e.movementX; camD.y += e.movementY; }
});
const up = e => { drag = null; const p = ptr.get(e.pointerId); if (p?.left) { mv.x = mv.y = 0; knob.style.transform = ''; } ptr.delete(e.pointerId); K.tdash = 0; K.tjump = 0; }; addEventListener('pointerup', up); addEventListener('pointercancel', up);
addEventListener('wheel', e => { if (G.started && !G.panel) G.dist = clamp(G.dist * (1 + Math.sign(e.deltaY) * .09), 2.2, 10); }, { passive: true });
for (const [id, a, k] of [['bAtk', 'atk'], ['bDash', 'dash', 'tdash'], ['bJump', 'jump', 'tjump'], ['bE', 'e'], ['bQ', 'q']]) $(id).addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (k) K[k] = 1; if (id === 'bAtk') K.atk = e.pointerId; press(a); });
$('bGear').onclick = () => press('gear'); // pointerdown으로 열면 뒤이은 click이 장비 항목을 눌러 버림
$('close').onclick = () => setPanel(false);
// 손맛: 타격 순간의 멈칫·흔들림·화각 세기
const FEEL = [.45, 1, 1.7], setFeel = i => { G.feel = FEEL[i] ?? 1; store('ug.f', i); document.querySelectorAll('#feel button').forEach((b, j) => { b.classList.toggle('on', j === i); b.setAttribute('aria-pressed', j === i); }); };
document.querySelectorAll('#feel button').forEach((b, i) => b.onclick = () => setFeel(i)); setFeel(+(save('ug.f') ?? 2));
function setPanel(v) { if (hero.dead) return; G.panel = v; if (v && G.fov) { G.kick = G.kickS = 0; cam.fov = G.fov; cam.updateProjectionMatrix(); } $('panel').hidden = !v; $('hud').classList.toggle('off', v); if (v) { G.prevStats = null; ui.drawPanel(); document.exitPointerLock?.(); hero.clip = null; G.lock = null; } else lockPtr(); }
function setGlow(v) { bloom.enabled = v; $('glow').textContent = '빛 번짐 효과: ' + (v ? '켬' : '끔'); if (G.started) ui.toast('빛 번짐 효과 ' + (v ? '켬' : '끔'), 1); try { localStorage.setItem('ug.glow', v ? 1 : 0); } catch { } }
$('glow').onclick = () => setGlow(!bloom.enabled); if (save('ug.glow') === '0') setGlow(false);
$('go').onclick = () => { G.started = true; $('title').classList.add('gone'); $('hud').hidden = false; startAudio(); lockPtr(); G.camYaw = PI; G.camPitch = .16; setTimeout(() => ui.toast('길을 따라 문을 지나면 비무대가 나옵니다', 4.5), 900); setTimeout(() => import('./gildong.js').catch(() => 0).then(() => import('./taila.js')).then(() => import('./byeokha.js')).catch(() => 0), 3000); };

/* ---------- 전투 ---------- */
const chest = () => hero.pos.clone().setY(hero.pos.y + 1.1), dirOf = y => V(sin(y), 0, cos(y));
function nearest(r, yaw) { let b = null, s = 1e9; for (const e of G.enemies) { if (e.dead) continue; const d = hypot(e.pos.x - hero.pos.x, e.pos.z - hero.pos.z); if (d > r) continue; const q = d + abs(angDiff(yaw, atan2(e.pos.x - hero.pos.x, e.pos.z - hero.pos.z))) * 1.6; if (q < s) { s = q; b = e; } } return b; }
function toggleLock() { G.lock = G.lock ? null : nearest(22, G.camYaw); if (!G.lock) ui.toast('고정할 적이 가까이 없습니다', 1); }
function moveDir() { const x = clamp((K.KeyD || K.ArrowRight ? 1 : 0) - (K.KeyA || K.ArrowLeft ? 1 : 0) + mv.x, -1, 1), y = clamp((K.KeyW || K.ArrowUp ? 1 : 0) - (K.KeyS || K.ArrowDown ? 1 : 0) + mv.y, -1, 1), l = hypot(x, y); if (l < .12) return null; const f = dirOf(G.camYaw); return V(f.x * y - f.z * x, 0, f.z * y + f.x * x).normalize().multiplyScalar(min(1, l)); }
function aim(r) { const m = moveDir(), want = m ? atan2(m.x, m.z) : hero.yaw, e = G.lock || nearest(r, want); hero.yaw = e ? atan2(e.pos.x - hero.pos.x, e.pos.z - hero.pos.z) : want; return e; }
function startClip(n, r = 6) { const e = aim(model.clips?.[n]?.reach ?? r); hero.clip = model.clips?.[n] || CLIPS[n]; hero.clipT = 0; hero.done = 0; hero.cast = false; hero.armT = 5; hero.target = e; }
function attack() { if (hero.comboT <= 0) hero.combo = 0; hero.combo = hero.combo % 5 + 1; startClip('a' + hero.combo); hero.buf = 0; hero.comboT = 1.4; sfx(hero.combo > 2 ? 'heavy' : 'swing'); if (!hero.ground) hero.vy = 1.5; }
function strike(e, mult, force, dir, at) {
  const { value, crit } = rollDamage(G.stats, mult), p = at || e.pos.clone().setY(e.pos.y + 1.15 * e.scale), dead = e.hit(value, dir, force); ui.text(p.clone().setY(p.y + .5), value, crit ? 'crit' : ''); fx.burst(p, crit ? 26 : 15, 5, { dir }); fx.burst(p, 5, 1, { size: .38, life: .14, g: 0 });
  fx.flash(p, model.ik ? 1.6 : 13); if (model.ik) fx.spark(p.clone().addScaledVector(cam.position.clone().sub(p).normalize(), .4), cam, (crit ? 1.45 : 1.1) * (hero.clip?.heavy ? 1.5 : 1)); sfx(crit ? 'crit' : 'hit'); G.stop = max(G.stop, crit ? .085 : .05); G.shake = max(G.shake, crit ? .16 : .09); G.hits++; G.hitT = 2.5; ui.setCombo(G.hits); hero.energy = min(100, hero.energy + 3.2 * G.stats.regen);
  if (dead) { G.slow = .25; fx.ring(e.pos, 2.4, .6); fx.burst(p, 60, 4, { g: -1.5, life: 1 }); if (G.lock === e) G.lock = null; e.elite ? G.bossK++ : G.kills++; $('kc').textContent = min(5, G.kills); $('bc').textContent = min(1, G.bossK); if (G.kills === 5 && !e.elite) $('kc').parentElement.classList.add('done'); if (e.elite) { $('bc').parentElement.classList.add('done'); ui.toast('흑풍 검귀를 쓰러뜨렸다!', 3); } hero.energy = min(100, hero.energy + 20); }
}
function sector(o, h, mult, force) { for (const e of G.enemies) { if (e.dead) continue; const d = V(e.pos.x - hero.pos.x, 0, e.pos.z - hero.pos.z), l = d.length(); if (l > h.range + .3 * e.scale || abs(e.pos.y - hero.pos.y) > 2.6) continue; if (l > .9 && abs(angDiff(hero.yaw, atan2(d.x, d.z))) > h.arc / 2) continue; strike(e, mult, force, d.normalize()); } }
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
  if (G.enemies.some(e => !e.dead && (e.state === 'wind' && e.U.warn.value > .55 || e.state === 'strike' && !e.did) && e.pos.distanceTo(hero.pos) < 3.8)) { G.slow = .9; ui.text(chest().setY(hero.pos.y + 2), '간파!', 'ok'); sfx('dodge'); hero.energy = min(100, hero.energy + 15); hero.inv = .8; }
}
function jump() { if (hero.clip?.ult || hero.dashT > 0 || hero.jumps > 1 || hero.hurtT > .1) return; hero.jumps++; hero.vy = hero.jumps === 1 ? 7.4 : 8.2; hero.ground = false; hero.clip = null; sfx('jump'); dust(hero.pos, 8); if (hero.jumps === 2) { hero.flip = PI * 2; fx.ring(hero.pos, 1.3, .4); fx.burst(hero.pos, 16, 2.5, { g: 1 }); } }
G.enemyStrike = e => {
  const d = V(hero.pos.x - e.pos.x, 0, hero.pos.z - e.pos.z), l = d.length(); d.normalize(); fx.slash(e.pos.clone().setY(e.pos.y + 1.1 * e.scale), e.yaw, { roll: 1.05, arc: 3.0, size: e.scale, pal: RED }); sfx('swing');
  if (hero.inv > 0 || hero.dead || l > 2.75 * e.scale || abs(hero.pos.y - e.pos.y) > 1.7 || abs(angDiff(e.yaw, atan2(d.x, d.z))) > 1.2) return;
  const n = damageTaken(e.atk * (.9 + Math.random() * .2), G.stats); hero.hp -= n; ui.text(chest(), n, 'me'); ui.hurt(); sfx('hurt'); G.shake = .2; hero.inv = .6; if (hero.clip !== CLIPS.a5 && !hero.clip?.heavy) { hero.hurtT = .3; hero.clip = null; } hero.vel.addScaledVector(d, 6); fx.burst(chest(), 16, 4, { pal: RED });
  if (hero.hp <= 0) { hero.hp = 0; hero.dead = true; hero.clip = null; G.lock = null; ui.toast('쓰러졌습니다. 숨을 고르는 중…', 3); setTimeout(() => { hero.dead = false; hero.hp = G.stats.hp; hero.pos.copy(HOME); hero.vel.set(0, 0, 0); hero.yaw = G.camYaw = PI; model.root.position.copy(hero.pos); G.enemies.forEach(o => !o.dead && (o.state = 'idle')); }, 3200); }
};

/* ---------- 매 프레임 ---------- */
const bA = V(), bB = V(), look = V(0, 1.3, 38), camP = V(4, 2, 46), focus = V();
function step(dt) {
  const h = hero, S = G.stats; G.time += dt; uTime.value += dt;
  for (const k of ['cdE', 'cdQ', 'comboT', 'buf', 'dashCd', 'inv', 'hurtT', 'armT', 'eb']) h[k] = max(0, h[k] - dt); if ((G.hitT -= dt) < 0 && G.hits) { G.hits = 0; ui.setCombo(0); }
  let mode = 'ground', acc = 14, want = V(); const m = G.started && !G.panel && !h.dead && h.hurtT <= 0 ? moveDir() : null; let glide = false;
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
  const r = hypot(h.pos.x, h.pos.z), LIM = 64; if (r > LIM) { h.pos.x *= LIM / r; h.pos.z *= LIM / r; }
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
  for (const e of G.enemies) e.g.visible = !G.panel && !(e.dead && e.deadT > 1.3); // 장비창에서는 캐릭터만 보이게
  if (!G.panel && G.started) for (const e of G.enemies) e.update(dt, G); else for (const e of G.enemies) e.place(sin(G.time * 2 + e.home.x) * .04), e.U.dis.value = 0;
  updateShots(dt); updateClones(dt); jd.update(dt); sm.update(dt); th.update(dt); ar.update(dt); for (const e of G.enemies) e.close = hypot(e.pos.x - cam.position.x, e.pos.z - cam.position.z) < 3.7; if (G.lock && (G.lock.dead || G.lock.pos.distanceTo(h.pos) > 26)) G.lock = null;
}
var gp; function ghostParts() { if (!gp) { gp = []; model.root.traverse(o => { if (o.isMesh && !o.userData.outline && o.visible) gp.push([o, false]); }); model.dyn.forEach(o => gp.push([o, true])); } return gp.filter(([o]) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; }); }
let ptrDown = false; addEventListener('pointerup', e => { if (K.atk === e.pointerId) K.atk = 0; }); addEventListener('pointerdown', () => ptrDown = true, true); cv.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.button === 0) K.atk = e.pointerId; });

const cineP = V(), cineL = V(), look2 = V();
function camera(dt) {
  const h = hero, s = touch ? .0042 : .0026; 
  if (G.panel) { h.yaw -= 0; G.pYaw = (G.pYaw ?? 0) + camD.x * .006; const a = h.yaw + .35 - G.pYaw, side = VW > 640 ? .62 : 0, d = 3.3, f = V(sin(a), 0, cos(a)), rt = V(-f.z, 0, f.x), t = h.pos.clone().add(V(0, VW > 640 ? .98 : .55, 0)).addScaledVector(rt, -side); camD.x = camD.y = 0; const p = t.clone().addScaledVector(f, d); p.y = max(p.y + .12, groundAt(p.x, p.z) + .3); camP.lerp(p, 1 - Math.exp(-7 * dt)); look.lerp(t, 1 - Math.exp(-7 * dt)); cam.position.copy(camP); cam.lookAt(look); return; } G.pYaw = 0;
  if (!G.started) { const a = G.time * .05 + .55; const p = h.pos.clone().add(V(sin(a) * 3.4, 1.15, cos(a) * 3.4)); p.y = max(p.y, groundAt(p.x, p.z) + .4); cam.position.copy(p); const f = h.pos.clone().setY(h.pos.y + 1.12).sub(p), rt = V(-f.z, 0, f.x).normalize(); look.copy(h.pos).setY(h.pos.y + 1.12); if (VW > 800) look.addScaledVector(rt, -.95); cam.lookAt(look); camP.copy(p); return; }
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
  cam.updateMatrixWorld(); W.sky.position.copy(cam.position); const f = V(0, 0, -1).applyQuaternion(cam.quaternion).setY(0).normalize(); W.grassU.uC.value.copy(cam.position).addScaledVector(f, 13); W.grassU.uP.value.copy(hero.pos);
  const c = hero.pos.clone().addScaledVector(f, 9), q = 60 / 2048 * 4; c.x = Math.round(c.x / q) * q; c.y = Math.round(c.y / q) * q; c.z = Math.round(c.z / q) * q; W.sun.target.position.copy(c); W.sun.position.copy(c).addScaledVector(SUN, 70);
  sunView.value.copy(SUN).transformDirection(cam.matrixWorldInverse); const p = SUN.clone().multiplyScalar(500).add(cam.position).project(cam), vis = sunView.value.z < 0 ? smooth(-1.9, -.7, -max(abs(p.x), abs(p.y))) : 0; grade.uniforms.sun.value.set(p.x * .5 + .5, p.y * .5 + .5, vis);
  grade.uniforms.hit.value = min(1, G.shake * 5); grade.uniforms.mood.value = damp(grade.uniforms.mood.value, model.mood || 0, 4, .016); grade.uniforms.dim.value = damp(grade.uniforms.dim.value, hero.clip?.ult && !hero.clip.lotus && hero.clipT < 1.5 ? .38 : 0, 8, .016); comp.render();
}
let last = 0, ft = 16, ftN = 0;
function frame(now) {
  if (!G.manual) requestAnimationFrame(frame); let dt = min(.05, (now - last) / 1000 || .016); const raw = now - last; last = now;
  if (raw < 200) { ft = lerp(ft, raw, .04); if (++ftN > 100) { const o = pr, mx = min(devicePixelRatio, 1.5); if (ft > 24) pr = max(.55, pr * .85); else if (ft < 14 && pr < mx) pr = min(mx, pr * 1.08); if (abs(pr - o) > .02) resize(); ftN = 0; } } // 느린 기기에서는 해상도를 자동으로 낮춤
  tick(dt); draw();
}
function tick(dt) { let g = dt; if (G.stop > 0) { G.stop -= dt / G.feel; g = dt * .06; } else if (G.slow > 0) { G.slow -= dt; g = dt * .3; } step(g); camera(dt); fx.update(g, VH * pr); if (G.started) ui.update(dt, cam, VW, VH); }
Object.assign(G, { comp, grade, tick, draw, press, K, cam, fx, model, setPanel, ui, renderer });
model.setArmed(false); model.resetPhysics(); for (let i = 0; i < 40; i++) step(1 / 60); draw(); requestAnimationFrame(frame);
$('go').disabled = false; $('go').textContent = '강호로 나서기';
