// 묵란의 기술: 은실 걸기(5타), 은사견(적을 실로 끌어모아 한 번에 벤다), 천사만루(실로 그물을 짜 조인 뒤 부채를 접어 끊는다)
import * as THREE from 'three';
import { V, sin, cos, PI, min, max, lerp, smooth, hypot, uTime, GLSL_NOISE } from './util.js';
import { orchid } from './inkrobe.js';

export function thread({ G, hero, fx, sfx, strike, dust, chest, dirOf, groundAt, scene, model }) {
  const N = 140, SEG = 26, col = Object.fromEntries([...'ABC'].map(k => [k, { value: new THREE.Color() }])), rnd = (a, b) => a + Math.random() * (b - a), T = V(), S = V();
  /* 은실: 두 끝을 잇는 가는 띠. 카메라를 보고 서며, 늘어짐과 떨림을 준다 */
  const g = new THREE.InstancedBufferGeometry(), P = [], I = []; for (let i = 0; i <= SEG; i++) { P.push(i / SEG, -1, 0, i / SEG, 1, 0); if (i < SEG) { const a = i * 2; I.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } } g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I);
  const at = n => { const a = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; }, aA = at('a'), aB = at('b'), aC = at('c');
  const m = new THREE.ShaderMaterial({ uniforms: { ...col, uTime }, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `attribute vec4 a,b,c;varying vec2 u;varying vec3 K;uniform float uTime;vec3 at(float t){vec3 p=mix(a.xyz,b.xyz,t);float s=t*(1.-t)*4.;p.y-=c.x*s;p+=vec3(sin(t*6.3+uTime*24.+a.w*7.),cos(t*7.9+uTime*21.+a.w*5.),sin(t*5.1-uTime*23.))*c.y*s;return p;}
      void main(){float t=min(position.x,1.)*c.z;vec4 p=viewMatrix*vec4(at(t),1.),q=viewMatrix*vec4(at(t+.02),1.);vec2 d=normalize(q.xy/-q.z-p.xy/-p.z+1e-6);float w=max(.0060,-p.z*.0021);p.xy+=vec2(-d.y,d.x)*position.y*w;u=vec2(position.x,position.y);K=vec3(b.w,c.w,a.w);gl_Position=b.w<=0.?vec4(2.,2.,2.,1.):projectionMatrix*p;}`,
    fragmentShader: `varying vec2 u;varying vec3 K;uniform vec3 A,B;uniform float uTime;void main(){float y=abs(u.y),core=smoothstep(.34,.10,y),halo=pow(1.-y,2.)*.40;float run=smoothstep(.93,1.,sin(u.x*14.-uTime*16.+K.z*9.));vec3 c=mix(vec3(.60,.66,.72),A,.25)*core*(.80+K.y*.30+run*.9)+B*halo*(.35+K.y*.45);float a=max(core*.92,halo*.35)*K.x;gl_FragColor=vec4(c*K.x,a);}` });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 7; mesh.visible = false; scene.add(mesh);
  let n = 0; const draw = (a, b, o = {}) => { if (n >= N) return; aA.setXYZW(n, a.x, a.y, a.z, o.id ?? n * .37); aB.setXYZW(n, b.x, b.y, b.z, o.a ?? 1); aC.setXYZW(n, o.sag ?? 0, o.wob ?? 0, o.grow ?? 1, o.glow ?? 0); n++; };
  let loose = []; const snap = (a, b) => { const k = a.clone().lerp(b, rnd(.4, .6)); for (const [p, q] of [[a, k], [b, k]]) loose.push({ a: p.clone(), b: q.clone(), v: V(rnd(-3, 3), rnd(1, 4), rnd(-3, 3)), t: 0, L: rnd(.28, .5) }); }; // 끊긴 실은 말리며 떨어진다
  /* 바닥에 피는 먹빛 난초 */
  const tex = (() => { const c = document.createElement('canvas'); c.width = c.height = 1024; const q = c.getContext('2d'); q.fillStyle = '#000'; q.fillRect(0, 0, 1024, 1024); for (let i = 0; i < 7; i++) { q.save(); q.translate(512, 512); q.rotate(i / 7 * PI * 2 + .2); orchid(q, 0, -40, 1.62 - (i % 2) * .25, i % 2 ? -1 : 1); q.restore(); } const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t; })();
  const fm = new THREE.ShaderMaterial({ uniforms: { ...col, uTime, tex: { value: tex }, k: { value: 0 }, o: { value: 0 } }, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: 'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 u;uniform vec3 A,B,C;uniform sampler2D tex;uniform float k,o,uTime;${GLSL_NOISE}void main(){float r=length(u);vec3 m=texture2D(tex,u*.5+.5).rgb;float n=fb(u*5.),f=1.-smoothstep(k-.12,k,r+(n-.5)*.18),ink=smoothstep(1.,.25,r+(n-.5)*.55)*f;float l=m.r*f,b=m.g*smoothstep(k-.30,k-.18,r)*0.+m.g*f;float e=f*smoothstep(k-.16,k-.02,r+(n-.5)*.18);vec3 c=(mix(C,B,.8)*l*1.25+mix(A,B,.18)*b*1.5+B*e*.8)*o;gl_FragColor=vec4(c,(ink*.80)*o);}` });
  const bloomM = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-PI / 2), fm); bloomM.visible = false; bloomM.renderOrder = 2; scene.add(bloomM);
  const night = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, fog: false, uniforms: { k: { value: 0 } }, vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p;uniform float k;void main(){float y=smoothstep(-.1,.7,p.y);gl_FragColor=vec4(mix(vec3(.014,.050,.062),vec3(.004,.008,.016),y),k*mix(.62,.88,y));}' })); night.renderOrder = 1; night.visible = false; scene.add(night);

  const paint = () => { for (const k of 'ABC') col[k].value.copy(fx.pal[k]); }, hand = o => model().J.Index1L.getWorldPosition(o), tip = (o, q) => model().fanEdge(o, q), core = (e, o = V()) => o.copy(e.pos).setY(e.pos.y + 1.05 * e.scale);
  const hold = (e, t) => { e.stagger = max(e.stagger, t); if (e.state === 'wind' || e.state === 'strike') { e.state = 'chase'; e.U.warn.value = 0; } e.cd = max(e.cd, t + .5); };
  const near = (c, r) => G.enemies.filter(e => !e.dead && hypot(e.pos.x - c.x, e.pos.z - c.z) < r), drag = (e, x, z, k) => { e.pos.x = lerp(e.pos.x, x, k); e.pos.z = lerp(e.pos.z, z, k); };
  let pulls = [], web = null;

  function cast(c) {
    paint(); const d = dirOf(hero.yaw); if (c.web) return open(); const e0 = hand(V()), hook = c.hook, f = V(hero.pos.x + d.x * 5, 0, hero.pos.z + d.z * 5);
    const list = hook ? [hero.target].filter(e => e && !e.dead && e.pos.distanceTo(hero.pos) < 7) : near(hero.pos, 10.5).filter(e => { const x = e.pos.x - hero.pos.x, z = e.pos.z - hero.pos.z, l = hypot(x, z); return l < 2 || (x * d.x + z * d.z) / l > .1; }).slice(0, 8);
    const o = { hook, t: 0, d, list: list.map((e, i) => ({ e, s: e.pos.clone(), a: i / max(list.length, 1) * PI * 2 })), miss: [], IN: .13, OUT: hook ? .42 : .52, CUT: hook ? .46 : .54, m: hook ? 1.9 : 2.3 };
    const k = hook ? 2 : 5; for (let i = list.length; i < k; i++) { const a = hero.yaw + (i - (k - 1) / 2) * .22, r = hook ? 5 : 8; o.miss.push(V(hero.pos.x + sin(a) * r, 0, hero.pos.z + cos(a) * r)); } o.miss.forEach(p => p.y = groundAt(p.x, p.z) + rnd(.3, 1.6));
    pulls.push(o); sfx(hook ? 'dash' : 'skill'); fx.burst(e0, hook ? 10 : 24, 4, { dir: d.clone().multiplyScalar(1.5), g: 1, size: .07 }); fx.flash(e0.clone().addScaledVector(d, 1.6), 2); if (!hook) { G.kick = 5; dust(hero.pos, 12); }
  }
  function runPull(o, dt) {
    const p0 = o.t; o.t += dt; const t = o.t, h = hand(V()), q = min(1, t / o.IN), tight = smooth(o.IN, o.IN + .12, t), c = V(hero.pos.x + o.d.x * o.m, 0, hero.pos.z + o.d.z * o.m);
    if (t < o.CUT) {
      o.list.forEach((l, i) => { const e = l.e; if (e.dead) return; core(e, T); for (let j = 0; j < 3; j++) { S.set(T.x + sin(j * 2.1 + i) * .22, T.y + (j - 1.2) * .24, T.z + cos(j * 2.1 + i) * .22); draw(h, S, { grow: q, sag: .28 * (1 - tight) * (1 + j * .2), wob: .015 + .020 * tight * (t < o.IN + .2 ? 1 : .2), glow: tight, id: i + j * .3 }); }
        if (t >= o.IN) { if (p0 < o.IN) { strike(e, .5, 0, V()); for (let k = 0; k < 6; k++) fx.p(core(e, V()), V(rnd(-3, 3), rnd(0, 3), rnd(-3, 3)), .4, .07, fx.pal.A, { g: 4 }); } hold(e, .35); const u = smooth(o.IN + .10, o.OUT - .06, t), R = o.list.length > 1 ? .75 : 0, k = e.elite ? .75 : 1; if (u > 0) { const x = lerp(l.s.x, c.x + sin(l.a) * R, u * k), z = lerp(l.s.z, c.z + cos(l.a) * R, u * k); drag(e, x, z, .85); if (Math.random() < dt * 30) dust(e.pos, 2); } } });
      const back = smooth(o.IN + .05, o.OUT, t); o.miss.forEach((p, i) => draw(h, S.copy(p).lerp(h, back * .9), { grow: q, sag: .1 + .5 * back, wob: .05, a: 1 - back * .7, id: i * 1.7 }));
    }
    if (!o.done && t >= o.CUT) { o.done = true; for (const l of o.list) if (!l.e.dead) for (let j = 0; j < 3; j++) snap(h, core(l.e, V()));
      if (!o.hook) { const y = hero.pos.clone().setY(hero.pos.y + 1.1); for (const [i, r] of [.12, .95, -.75].entries()) fx.slash(y.clone().addScaledVector(o.d, .5 + i * .15), hero.yaw, { thin: 1, roll: r, arc: 3.3, size: 1.35 + i * .12, flip: i % 2, life: .34 + i * .06 }); sfx('heavy'); sfx('boom'); G.shake = max(G.shake, .24); G.kick = 7; fx.ring(c.setY(groundAt(c.x, c.z)), 3.2, .5); fx.burst(c.clone().setY(c.y + 1), 46, 7, { g: 2, size: .10, life: .7 }); fx.flash(c.clone().setY(c.y + 1.2), 16); const hit = near(c, 3.4); hit.forEach(e => strike(e, 3.0 + min(hit.length - 1, 4) * .25, 7, V(e.pos.x - hero.pos.x, 0, e.pos.z - hero.pos.z).normalize())); if (hit.length) G.stop = .09; } }
    return t < o.CUT + .05;
  }
  const TIGHT = 1.42, CUT = 1.96; // 실을 조이는 때, 부채를 접는 때 (펼친 뒤부터)
  function open() {
    const t = hero.target, d = dirOf(hero.yaw), c = t && !t.dead && t.pos.distanceTo(hero.pos) < 12 ? t.pos.clone() : hero.pos.clone().addScaledVector(d, 5); c.y = groundAt(c.x, c.z); const R = 4.4, pin = Array.from({ length: 13 }, (_, i) => { const a = i / 13 * PI * 2, h = [.15, 1.5, 2.7][i % 3], p = V(c.x + sin(a) * R, 0, c.z + cos(a) * R); p.y = groundAt(p.x, p.z) + h; return p; });
    web = { t: 0, c, pin, n: 0, tick: 0, list: near(c, 5.4).map((e, i) => ({ e, s: e.pos.clone(), a: i * 2.4 })), lines: [] }; for (const s of [5, 4, 6]) for (let i = 0; i < 13; i++) web.lines.push([i, (i + s) % 13]); sfx('charge'); fx.ring(hero.pos, 2.6, .8); bloomM.position.copy(c).setY(c.y + .05); bloomM.scale.setScalar(5.2);
  }
  function runWeb(dt) {
    const o = web; o.t += dt; const t = o.t, c = o.c, sh = smooth(TIGHT - .12, TIGHT + .10, t), live = t < CUT, U = fm.uniforms;
    { const k = smooth(0, .35, t) * (1 - smooth(CUT + .55, CUT + 1.0, t)); night.visible = k > .01; night.material.uniforms.k.value = k; night.position.copy(c).lerp(hero.pos, .4); night.scale.setScalar(14); }
    const mid = V(c.x, c.y + 1.15, c.z), pt = i => V().copy(o.pin[i]).lerp(mid, sh * .72);
    if (live) { o.lines.forEach(([a, b], i) => { const t0 = .10 + i * .021, q = min(1, (t - t0) / .12); if (q <= 0) return; draw(pt(a), pt(b), { grow: q, wob: .012 + .05 * sh * (1 - smooth(TIGHT + .1, TIGHT + .4, t)), sag: .05 * (1 - sh), glow: .25 + sh * .9, id: i * .7 }); }); const s = t < .8 ? tip(V(), .5) : hand(V()); for (let i = 0; i < 13; i += 2) { const q = min(1, (t - .06 - i * .03) / .16); if (q > 0) draw(s, pt(i), { grow: q, sag: .5 * (1 - sh), wob: .02, glow: sh, id: i }); } }
    if (o.n < 10 && t > .12 + o.n * .09) { sfx('blade'); const p = o.pin[(o.n * 5) % 13]; fx.burst(p, 7, 3, { g: 3, size: .07 }); o.n++; }
    for (const l of o.list) { const e = l.e; if (e.dead || t > CUT) continue; hold(e, .4); const u = smooth(.3, 1.2, t) * .55 + sh * .40, r = .7; drag(e, lerp(l.s.x, c.x + sin(l.a) * r, u), lerp(l.s.z, c.z + cos(l.a) * r, u), .5); }
    if (o.tick < 4 && t > .55 + o.tick * .24) { o.tick++; for (const l of o.list) if (!l.e.dead) strike(l.e, .45, 0, V()); }
    if (!o.tight && t >= TIGHT) { o.tight = true; sfx('heavy'); G.shake = max(G.shake, .18); G.kick = 6; fx.flash(mid, 18); fx.burst(mid, 40, 5, { g: 0, size: .08, life: .6 }); for (const l of o.list) if (!l.e.dead) strike(l.e, 1.1, 0, V()); }
    if (!o.cut && t >= CUT) { o.cut = true; sfx('boom'); sfx('blade'); G.shake = .4; G.stop = .11; G.kick = 9; for (const [a, b] of o.lines) if (Math.random() < .7) snap(pt(a), pt(b)); fx.ring(c, 6.2, .9); fx.ring(c, 3.8, .6); for (let i = 0; i < 6; i++) fx.slash(mid, i * 1.05, { thin: i % 2, roll: i * .9, arc: 3.3, size: 1.5, life: .4 + i * .04 }); fx.burst(mid, 130, 10, { g: 1.6, life: 1.0, size: .12 }); fx.flash(mid, 46); dust(c, 34); for (const e of near(c, 5.6)) strike(e, 4.6, 10, V(e.pos.x - c.x, 0, e.pos.z - c.z).normalize()); }
    U.k.value = t < CUT ? 0 : 1.15 * (1 - Math.exp(-(t - CUT) * 5)); U.o.value = 1 - smooth(CUT + .7, CUT + 1.5, t); bloomM.visible = t >= CUT;
    if (t > CUT + 1.5) { web = null; bloomM.visible = night.visible = false; }
  }
  return {
    cast,
    update(dt) {
      n = 0; if (pulls.length) pulls = pulls.filter(o => runPull(o, dt)); if (web) runWeb(dt);
      loose = loose.filter(l => { l.t += dt; const u = l.t / l.L; l.b.addScaledVector(l.v, dt); l.v.y -= 14 * dt; l.b.lerp(l.a, dt * 5); draw(l.a, l.b, { sag: .35 * u, wob: .10, a: (1 - u) * .9, id: l.L * 9 }); return u < 1; });
      if (!n && !mesh.visible) return; mesh.visible = n > 0; g.instanceCount = n; aA.needsUpdate = aB.needsUpdate = aC.needsUpdate = true;
    },
  };
}
