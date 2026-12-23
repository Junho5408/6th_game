// 홍연의 기술: 홍연파(소매로 밀어 보내는 붉은 연기 물결), 만개홍련(대통을 두드리면 연기 속에서 연꽃이 핀다)
import * as THREE from 'three';
import { V, sin, cos, PI, min, max, lerp, smooth, atan2, hypot, damp, GLSL_NOISE, uTime } from './util.js';

const ROW = [[6, .20, 1.25, 1.45, .52], [8, .42, 1.75, 1.02, .66], [10, .66, 2.25, .62, .78], [12, .95, 2.7, .24, .86]]; // [장수, 밑동 반지름, 길이, 핀 각도(위로), 너비]
function petalGeo() { // 밑동 (0,0), 끝 (0,1). 가운데가 오목하고 끝이 뾰족한 꽃잎
  const n = 36, m = 12, P = [], U = [], I = []; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const v = i / n, a = j / m * 2 - 1, w = .5 * Math.pow(sin(PI * Math.pow(v * .93 + .035, .72)), .85) * (1 - .55 * smooth(.72, 1, v)); P.push(a * w, v, (a * a) * w * .55 - .10 * sin(v * PI) - .13 * Math.pow(smooth(.62, 1, v), 1.6) + .012 * sin(v * 9 + a * 3) * v); U.push(a * .5 + .5, v); if (i < n && j < m) { const k = i * (m + 1) + j; I.push(k, k + 1, k + m + 1, k + 1, k + m + 2, k + m + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
}
export function smoke({ G, hero, fx, sfx, strike, dust, chest, dirOf, groundAt, scene, model }) {
  const N = 150, col = { A: { value: new THREE.Color() }, B: { value: new THREE.Color() }, C: { value: new THREE.Color() } }, rnd = (a, b) => a + Math.random() * (b - a);
  /* 연기 덩이: 카메라를 보는 판에 두께가 있는 뭉게구름을 그린다 */
  const pg = new THREE.PlaneGeometry(1, 1), kA = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4), pA = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); pg.setAttribute('k', kA); pg.setAttribute('w', pA); const gA2 = new THREE.InstancedBufferAttribute(new Float32Array(N), 1); pg.setAttribute('g', gA2);
  const pm = new THREE.ShaderMaterial({ uniforms: { ...col, uTime }, transparent: true, depthWrite: false, fog: false, vertexShader: `attribute vec4 k,w;attribute float g;varying vec2 u;varying vec4 K;varying float H;void main(){u=uv*2.-1.;K=k;vec4 p=modelViewMatrix*vec4(w.xyz,1.);float a=k.z*.7,c=cos(a),s=sin(a);vec2 q=mat2(c,s,-s,c)*position.xy*w.w;p.xy+=q;H=w.y-g+q.x*viewMatrix[1][0]+q.y*viewMatrix[1][1];gl_Position=k.y<=0.?vec4(2.,2.,2.,1.):projectionMatrix*p;}`,
    fragmentShader: `varying vec2 u;varying vec4 K;varying float H;uniform vec3 A,B,C;${GLSL_NOISE}void main(){float r=length(u);vec2 q=u*1.5+K.z*7.;float n=fb(q+vec2(0.,-K.x*1.4)),m=fb(q*2.3+n*1.6-K.x);float d=1.-r+(n-.5)*.9+(m-.5)*.35;float a=smoothstep(K.x*.62+.05,K.x*.62+.50,d)*K.y*(1.-smoothstep(.82,1.,r));a*=smoothstep(0.,.45,H);if(a<.01)discard;
      float l=smoothstep(.25,.95,.5+u.y*.35-u.x*.18+(m-.5)*.7);vec3 c=mix(C*.16+vec3(.035,.006,.014),mix(C,B,.35)*.55,l);c=mix(c,B*.95+A*.10,pow(l,3.)*.55);c+=A*K.w*smoothstep(.45,.9,m)*(1.-K.x);c+=B*.6*smoothstep(.10,.0,abs(a-.12))*(1.-K.x)*.5;gl_FragColor=vec4(c,a*.92);}` });
  const pufM = new THREE.InstancedMesh(pg, pm, N); pufM.frustumCulled = false; pufM.renderOrder = 6; scene.add(pufM); pufM.visible = false; { const I = new THREE.Matrix4(); for (let i = 0; i < N; i++) pufM.setMatrixAt(i, I); }
  let puffs = []; const puff = (p, v, s, L, o = {}) => { if (puffs.length >= N) puffs.shift(); puffs.push({ p: p.clone(), v, s, L, t: 0, r: rnd(0, 9), nv: o.nv, a: o.a ?? .9, hot: o.hot ?? 0, grow: o.grow ?? 1.4, up: o.up ?? .5, drag: o.drag ?? 2.2 }); };
  /* 연꽃 */
  const NP = ROW.reduce((s, r) => s + r[0], 0), gA = new THREE.InstancedBufferAttribute(new Float32Array(NP * 2), 2), lg = petalGeo(); lg.setAttribute('k', gA); const LU = { ...col, uTime, dis: { value: 0 }, glow: { value: 0 } };
  const lm = new THREE.ShaderMaterial({ uniforms: LU, side: THREE.DoubleSide, transparent: true, fog: false, vertexShader: `attribute vec2 k;varying vec2 u,K;varying vec3 P,Nn;void main(){u=uv;K=k;Nn=normalMatrix*mat3(instanceMatrix)*normal;vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.);P=p.xyz;gl_Position=projectionMatrix*p;}`,
    fragmentShader: `varying vec2 u,K;varying vec3 P,Nn;uniform float uTime;uniform vec3 A,B,C;uniform float dis,glow;${GLSL_NOISE}void main(){vec3 n=normalize(Nn),E=normalize(-P);if(dot(n,E)<0.)n=-n;float x=abs(u.x-.5)*2.,v=u.y;float q=fb(vec2(u.x*5.+K.x*9.,v*4.));float ds=dis*1.25-.12;if(q*.7+(1.-v)*.35<ds)discard;
      float vein=smoothstep(.35,.0,abs(fract((u.x-.5)*(13.-5.*v))-.5))*.5,l=clamp(dot(n,normalize(vec3(-.35,.8,.45)))*.5+.5,0.,1.),f=pow(1.-abs(dot(n,E)),2.5);
      vec3 c=mix(vec3(.055,.003,.008),vec3(.27,.008,.016),smoothstep(.15,.85,l*.65+v*.45));c*=mix(.42,1.,smoothstep(.02,.75,v));c=mix(c,vec3(.44,.045,.05),smoothstep(.72,1.,v)*.5);c*=1.-.22*vein;c+=B*f*.12;c*=.80+.42*fb(vec2(u.x*16.,v*3.-uTime*.35+K.x*7.));c+=vec3(1.,.40,.12)*smoothstep(.80,1.,x+(q-.5)*.22)*(.15+.85*v)*(.62+.2*smoothstep(.3,.8,vn(vec2(v*14.-uTime*2.,K.x*30.))));c+=(vec3(1.,.62,.26)*.30+B*.22)*exp(-v*6.)*(.5+glow*1.3);c+=mix(vec3(1.,.70,.36),B,.35)*glow*.10*(.3+.7*(1.-v));float ed=smoothstep(.07,.0,q*.7+(1.-v)*.35-ds)*step(.01,dis);c=mix(c,vec3(1.5,.62,.16),ed);float th=smoothstep(.62,1.,v)*(1.-f);c+=vec3(.20,.03,.02)*th*(.5+.8*q);c+=vec3(.55,.24,.08)*smoothstep(.10,.0,abs(fract((u.x-.5)*(15.-6.*v))-.5))*.10*(1.-v);gl_FragColor=vec4(c,min(1.,K.y)*(1.-.28*th)*(1.-.5*smoothstep(.90,1.,x+(q-.5)*.25)));}` });
  const lot = new THREE.InstancedMesh(lg, lm, NP); lot.frustumCulled = false; lot.visible = false; scene.add(lot);
  // 꽃이 피는 동안 먼 풍경만 검붉게 가라앉힌다: 무대를 감싼 어두운 구
  const night = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, fog: false, uniforms: { k: { value: 0 } }, vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p;uniform float k;void main(){float y=smoothstep(-.1,.7,p.y);gl_FragColor=vec4(mix(vec3(.10,.012,.018),vec3(.012,.004,.010),y),k*mix(.62,.86,y));}' })); night.renderOrder = 1; night.visible = false; scene.add(night);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), S = V(), T = V(); let waves = [], bloom = null, breath = 0;
  const paint = () => { for (const k of 'ABC') col[k].value.copy(fx.pal[k]); }, lips = o => model().J.head.localToWorld(o.set(.003, .037, .100)), bowl = o => model().bowl.getWorldPosition(o);
  const hold = (e, t) => { e.stagger = max(e.stagger, t); if (e.state === 'wind' || e.state === 'strike') { e.state = 'chase'; e.U.warn.value = 0; } e.cd = max(e.cd, t + .5); };

  function wave() {
    const d = dirOf(hero.yaw); paint(); waves.push({ t: 0, p: hero.pos.clone().addScaledVector(d, .9), d, r: V(d.z, 0, -d.x), hit: new Set(), n: 0, yaw: hero.yaw }); sfx('skill'); G.kick = 6; G.shake = max(G.shake, .12); const palm = model().J.wrL.getWorldPosition(V()).addScaledVector(d, .22); for (let i = 0; i < 18; i++) puff(palm.clone().add(V(rnd(-.15, .15), rnd(-.2, .2), rnd(-.15, .15))), d.clone().multiplyScalar(rnd(1.5, 9)).add(V(rnd(-1, 1), rnd(-.6, 1), rnd(-1, 1))), rnd(.30, .6), rnd(.6, .95), { nv: 1, hot: 1.3, a: .8 }); fx.burst(palm, 26, 6, { dir: d.clone().multiplyScalar(1.4), g: 1, size: .1 }); fx.flash(T.copy(hero.pos).addScaledVector(d, 3).setY(hero.pos.y + 1), 5); dust(hero.pos, 16);
    for (let i = 0; i < 4; i++) puff(lips(T).addScaledVector(d, .2 + i * .05), d.clone().multiplyScalar(rnd(4, 8)).add(V(rnd(-.8, .8), rnd(-.5, .4), rnd(-.8, .8))), rnd(.10, .2), rnd(.3, .5), { hot: .5, a: .5 });
  }
  function runWave(w, dt) {
    w.t += dt; const sp = lerp(17, 8, min(1, w.t / .75)); w.p.addScaledVector(w.d, sp * dt); const g = groundAt(w.p.x, w.p.z), wide = lerp(.7, 2.1, smooth(0, .5, w.t));
    w.n += dt * 95; while (w.n > 1) { w.n--; const a = rnd(-1, 1), cr = 1 - a * a, p = w.p.clone().addScaledVector(w.r, a * wide).addScaledVector(w.d, cr * .7 - .4); p.y = g + rnd(.15, .5) + cr * rnd(.2, 1.5); puff(p, w.d.clone().multiplyScalar(sp * rnd(.55, .85)).add(V(0, rnd(.4, 2) * cr, 0)), rnd(.8, 1.5), rnd(.55, 1.05), { hot: Math.random() < .35 ? 1.1 : .15, grow: 1.7 }); }
    for (let i = 0; i < 3; i++) fx.p(w.p.clone().add(V(rnd(-1.4, 1.4), rnd(.2, 1.7), rnd(-1.4, 1.4)).setY(g + rnd(.2, 1.6))), w.d.clone().multiplyScalar(rnd(3, 9)).add(V(0, rnd(.5, 2), 0)), .7, .07, i ? fx.pal.B : fx.pal.A, { g: -1 }); fx.flash(T.copy(w.p).setY(g + 1.1), min(14, w.t * 60)); if (Math.random() < .5) dust(w.p, 2);
    for (const e of G.enemies) if (!e.dead && !w.hit.has(e) && hypot(e.pos.x - w.p.x, e.pos.z - w.p.z) < 1.25 + wide * .5) { w.hit.add(e); strike(e, 3, 7, w.d); for (let i = 0; i < 6; i++) puff(e.pos.clone().setY(e.pos.y + rnd(.4, 1.6)), V(rnd(-2, 2), rnd(0, 2), rnd(-2, 2)), rnd(.6, 1.1), .8, { hot: .8 }); }
    return w.t < .85;
  }
  function open() {
    const t = hero.target, d = dirOf(hero.yaw), c = t && !t.dead ? t.pos.clone() : hero.pos.clone().addScaledVector(d, 5.4); c.y = groundAt(c.x, c.z); paint(); bloom = { t: 0, c, n: 0, hits: 0, yaw: hero.yaw }; lot.visible = true; LU.dis.value = 0; let i = 0; for (const [r, R] of ROW.entries()) for (let j = 0; j < R[0]; j++) gA.setXY(i++, (r * 3.7 + j * 1.31) % 1, 1); gA.needsUpdate = true; sfx('charge'); fx.ring(c, 2.6, .8); fx.ring(hero.pos, 2.4, .8);
  }
  const TAP = 1.13, END = 2.35; // 대통을 두드리는 때, 꽃이 흩어지는 때 (꽃봉오리가 맺힌 뒤)
  function runBloom(dt) {
    const o = bloom; o.t += dt; const t = o.t, c = o.c; if (hero.target && !hero.target.dead && t < .5) { c.copy(hero.target.pos); c.y = groundAt(c.x, c.z); }
    const bud = smooth(0, .75, t), k = t < TAP ? 0 : 1 + .16 * Math.exp(-(t - TAP) * 6) * sin((t - TAP) * 17) - Math.exp(-(t - TAP) * 9), size = lerp(.05, .62, bud) + .55 * k + .10 * smooth(TAP + .5, END, t), dis = smooth(END - .15, END + .55, t); let i = 0;
    for (const [r, [n, rad, len, tilt, wid]] of ROW.entries()) for (let j = 0; j < n; j++) { const a = o.yaw + (j + (r % 2) * .5) / n * PI * 2 + r * .23 + t * .16, el = lerp(1.62 - r * .02, tilt + sin(t * 2 + j * 2.1 + r) * .025, max(0, min(1.12, k - r * .02))), R = rad * size * lerp(.55, 1, k), L = len * size * (1 + (j * 7 % 5) * .02); Q.setFromEuler(E.set(PI / 2 - el, a, 0)); M.compose(T.set(c.x + sin(a) * R, c.y + .02 + r * -.01 + .06 * (3 - r) * size, c.z + cos(a) * R), Q, S.set(wid * L * .92, L, L)); lot.setMatrixAt(i++, M); }
    { const n = smooth(0, .5, t) * (1 - smooth(END, END + .65, t)); night.visible = n > .01; night.material.uniforms.k.value = n; night.position.copy(c).lerp(hero.pos, .4); night.scale.setScalar(13); }
    lot.instanceMatrix.needsUpdate = true; LU.dis.value = dis; LU.glow.value = t < TAP ? .15 + .85 * smooth(TAP - .4, TAP, t) : .25 + 1.3 * Math.exp(-(t - TAP) * 4) + smooth(END - .5, END, t) * .7;
    o.n += dt * (t < TAP ? 34 : t < END ? 42 : 0); while (o.n > 1) { o.n--; const a = rnd(0, PI * 2), R = t < TAP ? rnd(1.6, 2.6) : rnd(1.8, 3.4); const p = V(c.x + sin(a) * R, 0, c.z + cos(a) * R); p.y = groundAt(p.x, p.z) + rnd(.1, .4); puff(p, V(-sin(a) * (t < TAP ? 2.4 : -.6) + cos(a) * 1.6, rnd(.1, .5), -cos(a) * (t < TAP ? 2.4 : -.6) - sin(a) * 1.6), rnd(.8, 1.4), rnd(.7, 1.2), { a: .7, hot: Math.random() < .2 ? .7 : 0 }); }
    if (Math.random() < dt * 50) { const a = rnd(0, 6.3), R = rnd(.2, 2.4); fx.p(V(c.x + sin(a) * R, c.y + rnd(.2, 1), c.z + cos(a) * R), V(0, rnd(1, 2.6), 0), 1, .07, Math.random() < .5 ? fx.pal.A : fx.pal.B, { g: -1 }); }
    const near = (r, f) => { for (const e of G.enemies) if (!e.dead && hypot(e.pos.x - c.x, e.pos.z - c.z) < r) f(e); }; near(3.6, e => { if (t < END) hold(e, .2); });
    if (!o.tap && t >= TAP) { o.tap = true; sfx('boom'); G.shake = max(G.shake, .28); G.kick = 8; G.stop = .07; fx.ring(c, 4.6, .8); fx.ring(bowl(T).clone().setY(hero.pos.y), 1.5, .4); fx.burst(V(c.x, c.y + .5, c.z), 60, 6, { g: 1, life: .9, size: .12 }); fx.burst(bowl(T), 24, 4, { g: 5 }); fx.flash(V(c.x, c.y + 1.2, c.z), 34); near(4.2, e => strike(e, 1.6, 0, V())); for (let q = 0; q < 22; q++) { const a = q / 22 * PI * 2; puff(V(c.x + sin(a) * 1.2, c.y + .3, c.z + cos(a) * 1.2), V(sin(a) * 5.5, rnd(.2, 1), cos(a) * 5.5), rnd(1, 1.6), rnd(.7, 1.1), { hot: .4 }); } }
    if (o.hits < 4 && t > TAP + .22 * (o.hits + 1)) { o.hits++; near(4.2, e => strike(e, .5, 0, V())); }
    if (!o.boom && t >= END) { o.boom = true; sfx('boom'); fx.ring(c, 6.5, .9); fx.ring(c, 4, .6); G.shake = .4; G.stop = .1; G.kick = 8; fx.flash(V(c.x, c.y + 1.5, c.z), 50); fx.burst(V(c.x, c.y + .8, c.z), 120, 9, { g: 1.4, life: 1.1, size: .13 }); dust(c, 40); for (let q = 0; q < 34; q++) { const a = rnd(0, 6.3), v = rnd(1.5, 6); puff(V(c.x + sin(a) * rnd(0, 1.2), c.y + rnd(.3, 1.4), c.z + cos(a) * rnd(0, 1.2)), V(sin(a) * v, rnd(.6, 2.6), cos(a) * v), rnd(1.1, 2.0), rnd(.8, 1.4), { hot: Math.random() < .4 ? .9 : .1 }); } for (const e of G.enemies) if (!e.dead && hypot(e.pos.x - c.x, e.pos.z - c.z) < 5.6) strike(e, 4.4, 11, V(e.pos.x - c.x, 0, e.pos.z - c.z).normalize()); }
    if (t > END + .7) { bloom = null; lot.visible = night.visible = false; }
  }
  const veil = o => { // 카메라와 홍연 사이에 낀 연기는 옅게
    if (!G.cam || o.nv) return 1; const c = G.cam.position; T.copy(hero.pos); T.y += 1.1; S.subVectors(T, c); const L = S.length(); S.divideScalar(L); T.subVectors(o.p, c); const a = T.dot(S); if (a > L + .2) return 1; const off = T.addScaledVector(S, -a).length(); return lerp(.28, 1, smooth(.5 + o.s * .45, 1.3 + o.s * .8, off));
  };
  return {
    cast(c) { c.smoke ? wave() : open(); },
    update(dt) {
      if (hero.exhale && !hero.clip && model().ik && (breath += dt * 15) > 1) { breath = 0; paint(); const d = dirOf(hero.yaw + .15); puff(lips(T).addScaledVector(d, .04), d.multiplyScalar(rnd(.45, .8)).add(V(0, .22, 0)), rnd(.05, .10), rnd(.9, 1.4), { nv: 1, a: .5, grow: 3.2, drag: 1.1, up: .25 }); }
      if (waves.length) waves = waves.filter(w => runWave(w, dt)); if (bloom) runBloom(dt);
      const c = hero.clip; if (c?.smoke || c?.lotus) { const t = hero.clipT, end = c.lotus ? 2.45 : .75; if (t > end && t < end + .45 && (breath += dt * 26) > 1) { breath = 0; paint(); const d = dirOf(hero.yaw); puff(lips(T).addScaledVector(d, .05), d.clone().multiplyScalar(rnd(.5, 1)).add(V(0, .15, 0)), rnd(.10, .20), rnd(.7, 1.1), { nv: 1, a: .4, grow: 2.4, drag: 1.2 }); } } // 기술이 끝나면 남은 연기를 가늘게 뱉는다
      puffs = puffs.filter(o => (o.t += dt) < o.L); if (!puffs.length) { pufM.visible = false; return; } pufM.visible = true;
      puffs.forEach(o => { const q = Math.exp(-o.drag * dt); o.v.multiplyScalar(q); o.v.y += o.up * dt; o.p.addScaledVector(o.v, dt); o.D = o.p.distanceToSquared(G.cam ? G.cam.position : hero.pos); }); puffs.sort((a, b) => b.D - a.D); pufM.count = puffs.length;
      puffs.forEach((o, i) => { const u = o.t / o.L; kA.setXYZW(i, u, o.a * min(1, u * 7) * (1 - u * u) * smooth(.6, 2.2, Math.sqrt(o.D)) * veil(o), o.r, o.hot); gA2.setX(i, o.g ??= groundAt(o.p.x, o.p.z)); pA.setXYZW(i, o.p.x, o.p.y, o.p.z, o.s * (1 + o.grow * Math.sqrt(u))); }); kA.needsUpdate = pA.needsUpdate = gA2.needsUpdate = true;
    },
  };
}
