// 적의 위협: 날아오는 것, 바닥 예고, 뛰어넘는 충격파. 색 약속 — 붉은 테 = 피해서 벗어난다, 금빛 물결 = 뛰어넘는다
import * as THREE from 'three';
import { V, sin, cos, PI, min, max, abs, atan2, hypot, clamp, lerp, smooth, angDiff, GLSL_NOISE, uTime } from './util.js';
import { damageTaken } from './data.js';
import { CLIPS } from './hero.js';
import { colliders } from './world.js';

export const DANGER = 0xff3a22, JUMP = 0xffb83a;
const glow = { transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }; // 밝은 눈밭에서도 보이게 바탕을 살짝 눌러 준다
const RED = { A: new THREE.Color(0xff9a60), B: new THREE.Color(0xff3a22), C: new THREE.Color(0x8a1060) };
const pals = {}; export const palOf = c => pals[c] ||= (() => { const B = new THREE.Color(c); return { A: B.clone().lerp(new THREE.Color(1, 1, 1), .65), B, C: B.clone().multiplyScalar(.4) }; })();

// 주인공이 맞는다. main이 G.hurtHero를 주면 그쪽에 맡기고, 없으면 G.enemyStrike와 같은 결과를 낸다
export function hurt(G, o) {
  if (G.hurtHero) return G.hurtHero(o); const h = G.hero, { atk, dir, kb = 6 } = o; if (h.inv > 0 || h.dead || !(atk > 0)) return false;
  const n = damageTaken(atk * (.9 + Math.random() * .2), G.stats), c = h.pos.clone().setY(h.pos.y + 1.1); h.hp -= n; G.ui?.text(c, n, 'me'); G.ui?.hurt(); G.sfx?.('hurt'); G.shake = .2; h.inv = .6;
  if (h.clip !== CLIPS.a5 && !h.clip?.heavy && !h.clip?.ult) { h.hurtT = .3; h.clip = null; } if (dir) h.vel.addScaledVector(dir, kb); G.fx?.burst(c, 16, 4, { pal: RED });
  if (h.hp <= 0) { h.hp = 0; h.dead = true; h.clip = null; G.lock = null; G.ui?.toast('쓰러졌습니다. 숨을 고르는 중…', 3); setTimeout(() => { h.dead = false; h.hp = G.stats.hp; h.vel.set(0, 0, 0); G.enemies.forEach(e => !e.dead && (e.state = 'idle')); }, 3200); } return true;
}

const ZF = `varying vec2 q;uniform float p,a,sh,r,w,arc,inn,fire,uTime;uniform vec3 col,edge;${GLSL_NOISE}
void main(){float d,L=length(q),al=1.;float ang=abs(atan(q.x,q.y)),fill;
if(sh<.5){d=r-L;fill=1.-L/r;}else if(sh<1.5){d=min(w-abs(q.x),min(q.y,r-q.y));fill=1.-q.y/r;}else if(sh<2.5){d=min(r-L,(arc-ang)*max(L,.3));if(ang>1.57&&arc<1.57)d=-1.;fill=1.-L/r;}else{d=min(r-L,L-inn);fill=(L-inn)/(r-inn);}
if(d<0.)discard;float n=fb(q*1.7+vec2(0.,-uTime*.6)),e=1.-smoothstep(.0,.10,d),e2=1.-smoothstep(0.,.55,d);
float g=smoothstep(1.-p-.02,1.-p+.02,fill),ln=(1.-smoothstep(0.,.05,abs(fill-(1.-p))))*step(p,.995);
float ch=sh>.5&&sh<1.5?smoothstep(.72,.9,fract((q.y-abs(q.x)*.7)*.8-uTime*2.2)):smoothstep(.8,.96,fract(L*.9-uTime*1.4))*.6;
vec3 c=edge*(e*2.3+e2*.38+ln*1.0)+col*(g*(.22+.4*n)+.10+ch*.3*(.4+g));float k=.3+.18*g+.5*e;
c=mix(c,(col+edge*.5)*(1.3+n*1.6)+vec3(1.)*pow(n,3.)*1.6,fire);gl_FragColor=vec4(c*a,k*a*(1.-fire*.7));}`;
const VF = `attribute vec2 loc;varying vec2 q;void main(){q=loc;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`;
const GN = 18, WN = 84;
export function threat({ G, hero, fx, sfx, groundAt, scene }) {
  G.sfx ||= sfx; const root = new THREE.Group(); scene.add(root); const shots = [], zones = [], waves = [], spikes = [], poolZ = [], poolW = [], tmp = V(), v2 = V(), M4 = new THREE.Matrix4(), q = new THREE.Quaternion(), S = V(), Z1 = V(0, 0, 1), C = new THREE.Color();
  /* 날아오는 것: 머리 셋(기운 덩이·얼음 조각·화살)과 공용 꼬리 */
  const N = 72, inst = (geo, mat, n = N) => { const m = new THREE.InstancedMesh(geo, mat, n); m.setColorAt(0, C.set(0xffffff)); m.count = 0; m.visible = false; m.frustumCulled = false; root.add(m); return m; };
  const orbM = new THREE.ShaderMaterial({ ...glow, uniforms: { uTime }, vertexShader: `varying vec2 u;varying vec3 c;varying float s;void main(){u=uv*2.-1.;c=instanceColor;s=instanceMatrix[3].x+instanceMatrix[3].z;vec4 p=viewMatrix*vec4(instanceMatrix[3].xyz,1.);p.xy+=position.xy*length(instanceMatrix[0].xyz);gl_Position=projectionMatrix*p;}`, fragmentShader: `varying vec2 u;varying vec3 c;varying float s;uniform float uTime;${GLSL_NOISE}void main(){float d=length(u),a=atan(u.y,u.x),n=fb(vec2(a*1.6+uTime*3.,d*3.-uTime*5.));float b=smoothstep(.62,.30,d+n*.16),h=pow(max(1.-d,0.),2.4);vec3 k=c*(b*1.7+h*.9)+vec3(1.)*smoothstep(.30,.06,d)*1.7;gl_FragColor=vec4(k,clamp(b*.75+h*.3,0.,1.));}` });
  const hardM = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: `varying vec3 c,n,v;void main(){c=instanceColor;vec4 p=viewMatrix*instanceMatrix*vec4(position,1.);n=normalize(mat3(viewMatrix)*mat3(instanceMatrix)*normal);v=-p.xyz;gl_Position=projectionMatrix*p;}`, fragmentShader: `varying vec3 c,n,v;void main(){float f=1.-abs(dot(normalize(n),normalize(v)));float l=.35+.65*max(normalize(n).y,0.);gl_FragColor=vec4(c*(.45+l*.7)+mix(c,vec3(1.),.5)*pow(f,2.)*1.7,1.);}` });
  const tailM = new THREE.ShaderMaterial({ ...glow, uniforms: { uTime }, vertexShader: `varying vec2 u;varying vec3 c;void main(){u=uv;c=instanceColor;gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);}`, fragmentShader: `varying vec2 u;varying vec3 c;uniform float uTime;${GLSL_NOISE}void main(){float v=abs(u.x-.5)*2.,l=u.y;float w=pow(l,.7);float a=smoothstep(w,w*.1,v)*l*smoothstep(1.,.86,l)*(.55+.7*vn(vec2(u.x*5.,l*7.+uTime*12.)));gl_FragColor=vec4(c*a*1.5+vec3(1.)*a*smoothstep(.25,0.,v)*l*.9,a*.35);}` });
  const oct = new THREE.OctahedronGeometry(.5, 0).scale(.36, .36, 1.5), arrow = (() => { const P = [], tri = (a, b, c) => P.push(...a, ...b, ...c); for (let i = 0; i < 4; i++) { const a = i * PI / 2, b = a + PI / 2, k = r => [[cos(a) * r, sin(a) * r], [cos(b) * r, sin(b) * r]], [h0, h1] = k(.09), [s0, s1] = k(.022); tri([0, 0, .62], [...h0, .2], [...h1, .2]); tri([...h0, .2], [0, 0, .12], [...h1, .2]); tri([...s0, .2], [...s0, -.7], [...s1, .2]); tri([...s1, .2], [...s0, -.7], [...s1, -.7]); tri([0, 0, -.45], [cos(a) * .1, sin(a) * .1, -.78], [0, 0, -.68]); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return g; })();
  const t1 = new THREE.PlaneGeometry(1, 1).rotateX(PI / 2).translate(0, 0, -.5), t2 = t1.clone().rotateZ(PI / 2), tail = new THREE.BufferGeometry(); for (const [k, s] of [['position', 3], ['uv', 2]]) tail.setAttribute(k, new THREE.Float32BufferAttribute([...t1.attributes[k].array, ...t2.attributes[k].array], s)); tail.setIndex([...t1.index.array, ...[...t1.index.array].map(i => i + 4)]);
  { const p = tail.attributes.position, u = tail.attributes.uv; for (let i = 0; i < p.count; i++) u.setY(i, 1 + p.getZ(i)); }
  const heads = { orb: inst(new THREE.PlaneGeometry(1, 1), orbM), shard: inst(oct, hardM), arrow: inst(arrow, hardM) }, tails = inst(tail, tailM);
  const spikeG = new THREE.ConeGeometry(.5, 1, 5, 1).translate(0, .5, 0).toNonIndexed(); spikeG.computeVertexNormals(); const spikeI = inst(spikeG, hardM, 120);
  /* 바닥 예고 */
  function getZ() {
    const z = poolZ.pop(); if (z) { z.visible = true; return z; } const g = new THREE.PlaneGeometry(2, 2, GN, GN); g.setAttribute('loc', new THREE.BufferAttribute(new Float32Array((GN + 1) ** 2 * 2), 2));
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...glow, uniforms: { uTime, p: { value: 0 }, a: { value: 1 }, sh: { value: 0 }, r: { value: 1 }, w: { value: 1 }, arc: { value: 1 }, inn: { value: 0 }, fire: { value: 0 }, col: { value: new THREE.Color() }, edge: { value: new THREE.Color() } }, vertexShader: VF, fragmentShader: ZF, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -40 })); m.frustumCulled = false; m.renderOrder = 2; root.add(m); return m;
  }
  function lay(z) { // 땅의 굴곡을 따라 깐다
    const g = z.m.geometry, P = g.attributes.position, L = g.attributes.loc, s = sin(z.yaw), c = cos(z.yaw), line = z.shape === 'line'; let i = 0;
    for (let b = 0; b <= GN; b++) for (let a = 0; a <= GN; a++, i++) { const u = a / GN * 2 - 1, v = b / GN * 2 - 1, x = u * (line ? z.w : z.r), y = line ? (v + 1) / 2 * z.r : v * z.r, wx = z.x + x * c + y * s, wz = z.z - x * s + y * c; P.setXYZ(i, wx, groundAt(wx, wz) + .06, wz); L.setXY(i, x, y); } P.needsUpdate = L.needsUpdate = true;
  }
  const inside = (z, p, pad = .22) => { const dx = p.x - z.x, dz = p.z - z.z, l = hypot(dx, dz); if (z.shape === 'line') { const f = dx * sin(z.yaw) + dz * cos(z.yaw), s = dx * cos(z.yaw) - dz * sin(z.yaw); return f > -pad && f < z.r + pad && abs(s) < z.w + pad; } if (l > z.r + pad) return false; if (z.shape === 'ring') return l > z.inner - pad; if (z.shape === 'cone') return l < .5 || abs(angDiff(z.yaw, atan2(dx, dz))) < z.arc / 2 + pad / max(l, .5); return true; };
  function getW() {
    const w = poolW.pop(); if (w) { w.visible = true; return w; } const g = new THREE.BufferGeometry(), n = (WN + 1) * 4, uv = new Float32Array(n * 2), ix = []; for (let i = 0; i <= WN; i++) for (let k = 0; k < 4; k++) { const o = i * 4 + k; uv[o * 2] = i / WN; uv[o * 2 + 1] = k; if (i < WN && k < 3) ix.push(o, o + 4, o + 1, o + 1, o + 4, o + 5); }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(ix);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...glow, uniforms: { uTime, col: { value: new THREE.Color() }, a: { value: 1 }, R: { value: 1 }, full: { value: 1 } }, vertexShader: `varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`, fragmentShader: `varying vec2 u;uniform float uTime,a,R,full;uniform vec3 col;${GLSL_NOISE}void main(){float x=u.x*R*3.;float n=vn(vec2(x,u.y*2.-uTime*5.))*.6+vn(vec2(x*3.,u.y*4.-uTime*9.))*.4;float c=u.y<1.?u.y:u.y<2.?2.-u.y:0.;float tr=u.y>1.?pow(1.-clamp((u.y-1.)/2.,0.,1.),2.):0.;float e=mix(smoothstep(0.,.02,u.x)*smoothstep(1.,.98,u.x),1.,full);float body=smoothstep(.0,.35,c)*(.5+n*.8)+tr*.35*n;vec3 k=col*body*.95+vec3(1.,.93,.7)*smoothstep(.78,1.02,c+n*.18-.1)*1.15;gl_FragColor=vec4(k*a*e,clamp(body,0.,1.)*.55*a*e);}` })); m.frustumCulled = false; m.renderOrder = 3; root.add(m); return m;
  }
  const spike = (x, z, h, w, color, o = {}) => { if (spikes.length < 120) spikes.push({ x, z, y: groundAt(x, z) - .15, h, w, t: -(o.delay || 0), life: o.life || 1.1, c: new THREE.Color(color), rx: o.rx ?? (Math.random() - .5) * .5, rz: o.rz ?? (Math.random() - .5) * .5, ry: Math.random() * 6 }); };
  const T = {
    root, shots, zones, waves,
    // from: 시작점, to(점) 또는 dir(방향). style: orb|shard|arrow. homing: 초당 꺾는 정도(라디안)
    shoot({ from, to, dir, speed = 14, atk = 80, size = .5, color = 0xb03bff, homing = 0, style = 'orb', life = 3, grav = 0, kb = 3.5, delay = 0, owner, end, tail: tl = 1, home = 1.2 }) {
      if (shots.length >= N) shots.shift(); const d = (dir ? dir.clone() : v2.subVectors(to, from).clone()).normalize(), s = { p: from.clone(), d, sp: speed, atk, size, c: new THREE.Color(color), pal: palOf(color), homing, style, life, t: -delay, grav, vy: 0, kb, owner, end, tl, home }; if (grav && to) { const T0 = max(from.distanceTo(to) / speed, .15); s.v = v2.subVectors(to, from).divideScalar(T0).clone(); s.v.y += grav * T0 / 2; } shots.push(s); return s;
    },
    // shape: circle(r) | line(yaw, r 길이, w 반폭) | cone(yaw, r, arc) | ring(r, inner). delay 뒤에 터진다. hold: 터진 뒤 남아 있는 시간
    zone({ x, z, r = 2, delay = .9, atk = 100, color = DANGER, shape = 'circle', yaw = 0, w = 1, arc = 1.4, inner = 0, hold = 0, tick = .5, kb = 5, height = 2.4, owner, on, burst = 'fire', quiet, wait = 0, silent }) {
      const o = { x, z, r, delay: max(delay, .01), atk, shape, yaw, w, arc, inner, hold, tick, kb, height, owner, on, burst, quiet, silent, t: -wait, tk: 0, fired: false, color, m: getZ() }; const u = o.m.material.uniforms; u.sh.value = { circle: 0, line: 1, cone: 2, ring: 3 }[shape]; u.r.value = r; u.w.value = w; u.arc.value = arc / 2; u.inn.value = inner; u.fire.value = 0; u.a.value = 0; u.p.value = 0; u.col.value.set(color); u.edge.value.set(DANGER).lerp(u.col.value, .04); lay(o); zones.push(o); return o;
    },
    // 땅을 타고 퍼지는 물결. 뛰어넘는다
    wave({ x, z, r0 = .8, r = 11, speed = 8.5, atk = 100, color = JUMP, h = .62, arc = PI * 2, yaw = 0, kb = 6, delay = 0, owner }) { const m = getW(); m.material.uniforms.col.value.set(color); const w = { x, z, R: r0, r, speed, atk, h, arc, yaw, kb, t: -delay, owner, m, hit: false }; m.visible = false; waves.push(w); return w; },
    relay: z => lay(z), spike, hurt: o => hurt(G, o),
    update(dt) {
      const hy = hero.pos.y + 1, gy = groundAt(hero.pos.x, hero.pos.z);
      for (let i = shots.length - 1; i >= 0; i--) {
        const s = shots[i]; s.t += dt; if (s.t < 0) { if (s.owner?.dead) shots.splice(i, 1); continue; } let dead = s.t > s.life; tmp.set(hero.pos.x, hy, hero.pos.z);
        if (s.v) { s.v.y -= s.grav * dt; s.p.addScaledVector(s.v, dt); s.d.copy(s.v).normalize(); } else { if (s.homing && s.t < s.home && !hero.dead) { v2.subVectors(tmp, s.p).normalize(); const k = min(1, s.homing * dt); s.d.lerp(v2, k).normalize(); } s.p.addScaledVector(s.d, s.sp * dt); }
        if (Math.random() < dt * 26) fx?.p(s.p, v2.copy(s.d).multiplyScalar(-1).add(tmp.set(Math.random() - .5, Math.random() - .2, Math.random() - .5)), .45, .07 + s.size * .1, s.pal.B, { g: -.5 }); tmp.set(hero.pos.x, clamp(s.p.y, hero.pos.y + .3, hero.pos.y + 1.6), hero.pos.z);
        if (!dead && !hero.dead && s.p.distanceTo(tmp) < .34 + s.size * .42) { if (!s.near && hero.inv > 0) s.near = true; else if (!s.near) { hurt(G, { atk: s.atk, dir: v2.copy(s.d).setY(0).normalize().clone(), kb: s.kb, from: s.owner }); dead = true; } }
        if (s.p.y < groundAt(s.p.x, s.p.z) + .05) { dead = true; s.p.y += .1; } else if (!dead) for (const c of colliders) if (c.r > .28 && hypot(c.x - s.p.x, c.z - s.p.z) < c.r + .05 && s.p.y < (c.y ?? 0) + 3.2) { dead = true; break; }
        if (dead) { shots.splice(i, 1); if (s.t < s.life) fx?.burst(s.p, 9, 3, { pal: s.pal, life: .35, size: .1 }); s.end?.(s); }
      }
      for (let i = zones.length - 1; i >= 0; i--) {
        const z = zones[i], u = z.m.material.uniforms; z.t += dt; if (!z.fired && z.owner && (z.owner.dead || z.owner.broken > 0) && !z.silent) z.cancel = true;
        if (z.cancel) { u.a.value -= dt * 6; if (u.a.value <= 0) freeZ(i); continue; } if (z.t < 0) { u.a.value = 0; continue; }
        if (!z.fired) { u.a.value = min(1, z.t * 9); u.p.value = clamp(z.t / z.delay); if (z.t >= z.delay) { z.fired = true; pop(z); z.on?.(z); bite(z); z.tk = z.tick; } }
        else { const k = z.t - z.delay; if (k < z.hold) { u.fire.value = .32 + .1 * sin(k * 9); u.a.value = min(1, (z.hold - k) * 3); if ((z.tk -= dt) <= 0) { z.tk = z.tick; bite(z); } } else { const f = k - z.hold; u.fire.value = 1; u.a.value = max(0, 1 - f / .28) * clamp(2.4 / (z.shape === 'line' ? z.w * 2 : z.r), .38, 1); if (f > .28) { freeZ(i); continue; } } }
      }
      for (let i = waves.length - 1; i >= 0; i--) {
        const w = waves[i]; w.t += dt; if (w.t < 0) continue; w.m.visible = true; w.R += w.speed * dt; const u = w.m.material.uniforms, k = clamp((w.r - w.R) / 2.2); if (w.R >= w.r) { w.m.visible = false; poolW.push(w.m); waves.splice(i, 1); continue; } u.a.value = k * min(1, w.t * 8); u.R.value = w.R * w.arc / 6.2; u.full.value = w.arc > 6.2 ? 1 : 0;
        const P = w.m.geometry.attributes.position, h = w.h * (.5 + .5 * k); for (let a = 0, o = 0; a <= WN; a++) { const A = w.yaw + (a / WN - .5) * w.arc, s = sin(A), c = cos(A), x = w.x + s * w.R, z = w.z + c * w.R, y = groundAt(x, z), j = .85 + .25 * sin(a * 1.7 + w.R * 3); P.setXYZ(o++, x + s * .22, y + .03, z + c * .22); P.setXYZ(o++, x - s * .1, y + h * j, z - c * .1); P.setXYZ(o++, x - s * .5, y + .07, z - c * .5); const q0 = max(w.R - 2.2, 0) - w.R; P.setXYZ(o++, x + s * q0, y + .05, z + c * q0); } P.needsUpdate = true;
        const dx = hero.pos.x - w.x, dz = hero.pos.z - w.z, l = hypot(dx, dz); if (!w.hit && abs(l - w.R) < .42 && k > .15 && (w.arc > 6.2 || abs(angDiff(w.yaw, atan2(dx, dz))) < w.arc / 2) && hero.pos.y - gy < w.h * .72) { if (hurt(G, { atk: w.atk, dir: V(dx / (l || 1), 0, dz / (l || 1)), kb: w.kb, from: w.owner })) w.hit = true; }
      }
      for (let i = spikes.length - 1; i >= 0; i--) if ((spikes[i].t += dt) > spikes[i].life) spikes.splice(i, 1);
      paint();
    },
    clear() { shots.length = 0; spikes.length = 0; for (let i = zones.length - 1; i >= 0; i--) freeZ(i); for (const w of waves) { w.m.visible = false; poolW.push(w.m); } waves.length = 0; paint(); },
    dispose() { T.clear(); scene.remove(root); root.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); o.isInstancedMesh && o.dispose(); }); for (const m of [...poolZ, ...poolW]) { m.geometry.dispose(); m.material.dispose(); } },
  };
  function freeZ(i) { const z = zones[i]; z.m.visible = false; poolZ.push(z.m); zones.splice(i, 1); }
  function bite(z) { if (!z.atk || hero.dead || hero.pos.y - groundAt(hero.pos.x, hero.pos.z) > z.height || !inside(z, hero.pos, .12)) return; const d = z.shape === 'line' ? V(sin(z.yaw), 0, cos(z.yaw)) : V(hero.pos.x - z.x, 0, hero.pos.z - z.z); if (d.lengthSq() < .01) d.set(sin(hero.yaw), 0, cos(hero.yaw)); hurt(G, { atk: z.atk * (z.t > z.delay + .1 ? .5 : 1), dir: d.normalize(), kb: z.kb, from: z.owner }); }
  function pt(z) { if (z.shape === 'line') { const f = Math.random() * z.r, s = (Math.random() * 2 - 1) * z.w * .85; return [z.x + sin(z.yaw) * f + cos(z.yaw) * s, z.z + cos(z.yaw) * f - sin(z.yaw) * s, 1]; } const l = z.shape === 'ring' ? lerp(z.inner, z.r, Math.random()) : Math.sqrt(Math.random()) * z.r * .92, a = z.shape === 'cone' ? z.yaw + (Math.random() - .5) * z.arc * .9 : Math.random() * 7; return [z.x + sin(a) * l, z.z + cos(a) * l, 1 - l / z.r]; }
  function pop(z) {
    if (z.quiet || !z.atk) return; const pal = palOf(z.color), area = min(z.shape === 'line' ? z.r * z.w * 2 : z.r * z.r * 2, 40), dist = hypot(hero.pos.x - z.x, hero.pos.z - z.z), n = Math.round(6 + area * .7);
    if (z.burst === 'ice' || z.burst === 'rock' || z.burst === 'bamboo') { const b = z.burst; for (let i = 0; i < n; i++) { const [x, y, c] = pt(z); b === 'bamboo' ? spike(x, y, 1.6 + Math.random() * 1.5, .16, i % 2 ? 0x4f8a45 : 0x86b35a, { rx: (Math.random() - .5) * .3, rz: (Math.random() - .5) * .3, delay: Math.random() * .1 }) : spike(x, y, (.6 + Math.random() * .8) * (1 + max(0, c) * 1.1), .26 + Math.random() * .3, b === 'ice' ? (i % 3 ? 0x7fc4f0 : 0xd8f2ff) : (i % 3 ? 0x7a4a2c : 0xb07a45), { delay: Math.random() * .08 }); } }
    for (let i = 0; i < n * 1.6; i++) { const [x, y] = pt(z); fx?.p(tmp.set(x, groundAt(x, y) + .1, y), v2.set((Math.random() - .5) * 2, 2 + Math.random() * 5, (Math.random() - .5) * 2), .4 + Math.random() * .4, .1 + Math.random() * .2, i % 3 ? pal.B : pal.A, { g: 5 }); }
    if (z.shape !== 'line') fx?.ring(tmp.set(z.x, groundAt(z.x, z.z), z.z).clone(), z.r * 1.05, .4, pal); G.shake = max(G.shake || 0, clamp(1 - dist / 16) * min(.05 + area * .006, .22)); if (!z.silent) sfx?.(area > 14 ? 'boom' : 'heavy');
  }
  function paint() {
    const n = { orb: 0, shard: 0, arrow: 0 }; let k = 0;
    for (const s of shots) { if (s.t < 0) continue; const I = heads[s.style] || heads.orb, i = n[s.style]++; q.setFromUnitVectors(Z1, s.d); I.setMatrixAt(i, M4.compose(s.p, q, S.setScalar(s.style === 'orb' ? s.size * 2 : s.size))); I.setColorAt(i, s.c); if (s.tl) { tails.setMatrixAt(k, M4.compose(s.p, q, S.set(s.size * .7, s.size * .7, min(s.t * s.sp, 1.1 + s.sp * .09) * s.tl))); tails.setColorAt(k++, s.c); } }
    for (const m in heads) flush(heads[m], n[m]); flush(tails, k); k = 0;
    for (const s of spikes) { if (s.t < 0) continue; const u = s.t / s.life, h = s.h * (1 - Math.pow(1 - min(1, s.t * 11), 3)) * (1 - smooth(.6, 1, u)); q.setFromEuler(new THREE.Euler(s.rx, s.ry, s.rz)); spikeI.setMatrixAt(k, M4.compose(tmp.set(s.x, s.y, s.z), q, S.set(s.w, max(h, .001), s.w))); spikeI.setColorAt(k++, s.c); } flush(spikeI, k);
  }
  function flush(m, n) { m.count = n; m.visible = n > 0; if (n) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; } }
  T.root = root; return T;
}
