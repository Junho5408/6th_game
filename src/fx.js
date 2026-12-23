import * as THREE from 'three';
import { V, sin, cos, PI, min, max, clamp, lerp, GLSL_NOISE } from './util.js';
const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false };
const colU = () => ({ t: { value: 0 }, sd: { value: 0 }, A: { value: new THREE.Color() }, B: { value: new THREE.Color() }, C: { value: new THREE.Color() } });
const UV = `varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const HEAD = `varying vec2 u;uniform float t,sd;uniform vec3 A,B,C;${GLSL_NOISE}`;

function arcGeo(arc, thin) {
  const g = new THREE.PlaneGeometry(1, 1, 64, 8), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { const u = uv.getX(i), v = uv.getY(i), a = (u - .5) * arc, r = thin ? 1.42 + v * .88 : .55 + v * 1.75; p.setXYZ(i, sin(a) * r, (1 - v) * .1, cos(a) * r); } g.computeBoundingSphere(); return g;
}
export class FX {
  constructor(scene) {
    this.scene = scene; this.live = []; this.geos = {}; this.pal = null;
    /* 입자 */
    const n = this.n = 1100; this.pt = Array.from({ length: n }, () => ({ l: 0 })); this.pi = 0;
    const g = this.pg = new THREE.BufferGeometry(); this.pp = new Float32Array(n * 3); this.pc = new Float32Array(n * 4);
    g.setAttribute('position', new THREE.BufferAttribute(this.pp, 3)); g.setAttribute('c', new THREE.BufferAttribute(this.pc, 4));
    this.pm = new THREE.ShaderMaterial({ ...add, uniforms: { H: { value: 900 } }, vertexShader: `attribute vec4 c;varying vec3 k;uniform float H;void main(){k=c.rgb;vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=min(c.a*H/-p.z,120.);gl_Position=c.a<=0.?vec4(2.,2.,2.,1.):projectionMatrix*p;}`, fragmentShader: `varying vec3 k;void main(){float d=length(gl_PointCoord-.5)*2.;float a=pow(max(1.-d,0.),2.2);gl_FragColor=vec4(k*a,a);}` });
    const pts = new THREE.Points(g, this.pm); pts.frustumCulled = false; scene.add(pts);
    /* 검 궤적 */
    const T = this.T = 26; this.th = []; const tg = this.tg = new THREE.BufferGeometry(); this.tp = new Float32Array(T * 6); const uv = new Float32Array(T * 4), idx = [];
    for (let i = 0; i < T; i++) { uv.set([i / (T - 1), 0, i / (T - 1), 1], i * 4); if (i < T - 1) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
    tg.setAttribute('position', new THREE.BufferAttribute(this.tp, 3)); tg.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); tg.setIndex(idx);
    this.tm = new THREE.ShaderMaterial({ ...add, uniforms: colU(), vertexShader: UV, fragmentShader: `${HEAD}void main(){float a=pow(clamp(1.-u.x,0.,1.),1.6)*smoothstep(0.,.7,u.y)*t;vec3 c=mix(C,B,u.y)+A*smoothstep(.86,1.,u.y)*(1.-u.x);gl_FragColor=vec4(c*a*1.3,a);}` });
    const tr = new THREE.Mesh(tg, this.tm); tr.frustumCulled = false; scene.add(tr);
    this.light = new THREE.PointLight(0xffffff, 0, 9, 1.6); scene.add(this.light); this.lp = 0;
    this.sM = new THREE.ShaderMaterial({ ...add, uniforms: colU(), vertexShader: UV, fragmentShader: `${HEAD}
      void main(){float p=clamp(t/.38,0.,1.);p=1.-(1.-p)*(1.-p);p*=1.12;
      float fr=1.-smoothstep(p-.05,p,u.x),tl=smoothstep(p-1.05-t*.2,p-.1,u.x);float w=sin(clamp(u.x,.001,.999)*3.14159);
      float n=fb(vec2(u.x*7.-t*2.5+sd,u.y*3.+sd)),m=fb(vec2(u.x*20.-t*5.,u.y*5.-t*3.+sd));
      float r=smoothstep(1.-.95*pow(w,.6),1.,u.y);float out1=1.-smoothstep(.9,1.,u.y+(m-.5)*.16);
      float er=smoothstep(t*1.25-.35,t*1.25+.1,n*.75+r*.55);float a=r*out1*fr*tl*er*(1.-smoothstep(.72,1.,t));
      vec3 c=mix(C,B,smoothstep(.15,.7,r*(.55+n)));c=c*(.9+m*1.2)+A*(smoothstep(.86,.98,r)*(1.-t)*.8+pow(m,4.)*2.*r);gl_FragColor=vec4(c*a*1.5,a);}` });
    this.rM = new THREE.ShaderMaterial({ ...add, uniforms: colU(), vertexShader: UV, fragmentShader: `${HEAD}void main(){vec2 p=(u-.5)*2.;float d=length(p),an=atan(p.y,p.x);float R=max(1.-pow(1.-clamp(t,0.,1.),3.),.01);float n=fb(vec2(an*3.,d*4.-t*3.+sd));
      float a=smoothstep(R*.55,R*.94,d+n*.1)*(1.-smoothstep(R*.94,R,d))*(1.-t);a+=(1.-smoothstep(0.,R,d))*.18*(1.-t)*n;gl_FragColor=vec4((mix(C,B,n)+A*a*.35)*a*1.5,a);}` });
    this.bM = new THREE.ShaderMaterial({ ...add, uniforms: colU(), vertexShader: UV, fragmentShader: `${HEAD}void main(){float v=abs(u.y-.5)*2.;float w=max(sin(clamp(u.x,0.,1.)*3.14159)*(1.-t),.002);float a=(1.-smoothstep(w*.35,w,v+fb(vec2(u.x*12.-t*9.,u.y*4.+sd))*.35));gl_FragColor=vec4((mix(C,B,1.-v)+A*(1.-smoothstep(0.,.3*w+.001,v))*2.)*a*1.4,a);}` });
    /* 만검귀종의 영검 */
    const sg = new THREE.BufferGeometry(), S = []; const q = [[.05, 0, 0], [0, .015, 0], [-.05, 0, 0], [0, -.015, 0]]; for (let i = 0; i < 4; i++) { const a = q[i], b = q[(i + 1) % 4]; S.push(...a, 0, 0, 1.25, ...b, ...a, ...b, 0, 0, -.12); } for (const s of [-1, 1]) S.push(s * .15, 0, .04, 0, 0, -.03, 0, 0, .05); S.push(.02, 0, -.05, -.02, 0, -.05, 0, 0, -.36);
    sg.setAttribute('position', new THREE.Float32BufferAttribute(S, 3)); sg.computeVertexNormals();
    this.blM = new THREE.MeshBasicMaterial({ transparent: true, opacity: .85, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false, fog: false });
    this.blades = new THREE.InstancedMesh(sg, this.blM, 40); this.blades.frustumCulled = false; this.blades.count = 0; scene.add(this.blades); this.bl = [];
  }
  setPalette(w) { this.pal = { A: new THREE.Color(w.core), B: new THREE.Color(w.mid), C: new THREE.Color(w.edge) }; this.paint(this.tm); this.blM.color.copy(this.pal.B).multiplyScalar(1.6).add(this.pal.A.clone().multiplyScalar(.25)); this.light.color.copy(this.pal.B); }
  paint(m, p = this.pal) { for (const k of 'ABC') m.uniforms[k].value.copy(p[k]); }
  spawn(geo, base, life, upd, pal) { const m = base.clone(); m.uniforms.sd.value = Math.random() * 50; this.paint(m, pal); const o = new THREE.Mesh(geo, m); o.frustumCulled = false; this.scene.add(o); const e = { o, m, life, t: 0, upd }; this.live.push(e); return o; }
  flash(p, k = 30) { this.light.position.copy(p); this.lp = k; }
  slash(pos, yaw, o = {}) {
    const arc = o.arc || 3, g = this.geos[arc + (o.thin ? 't' : '')] ||= arcGeo(arc, o.thin), m = this.spawn(g, o.thin ? this.sT ||= (() => { const m = this.sM.clone(); m.fragmentShader = m.fragmentShader.replace('gl_FragColor=', 'c+=vec3(1.,.86,.62)*smoothstep(.10,.0,abs(u.y-.84))*fr*tl*w*(1.-t)*3.4;c+=B*smoothstep(.22,.02,abs(u.y-.80))*fr*tl*w*(1.-t)*1.1;c*=1.5*(1.-t*t);gl_FragColor='); m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; return m; })() : this.sM, o.life || (o.thin ? .27 : .42), null, o.pal);
    m.position.copy(pos); m.rotation.set(o.pitch || 0, yaw, o.roll || 0, 'YXZ'); m.scale.setScalar(o.size || 1.15); if (o.flip) m.scale.x *= -1; this.flash(o.thin ? new THREE.Vector3(pos.x + sin(yaw) * 2, pos.y, pos.z + cos(yaw) * 2) : pos, o.thin ? 1.8 : 4); return m;
  }
  ring(pos, size, life = .6, pal) { const m = this.spawn(this.geos.p ||= new THREE.PlaneGeometry(2, 2), this.rM, life, null, pal); m.position.copy(pos); m.position.y += .08; m.rotation.x = -PI / 2; m.scale.setScalar(size); return m; }
  // 맞은 자리의 별빛: 끝이 바늘처럼 가는 긴 빛 둘, 붉은 충격면, 불티
  spark(p, cam, size = 1) {
    this.kM ||= new THREE.ShaderMaterial({ ...add, uniforms: colU(), vertexShader: UV, fragmentShader: `${HEAD}void main(){vec2 p=(u-.5)*2.;float g=1.-t,r=length(p),W=.030*g+.004;float a=max(1.-abs(p.x)/(.55+.45*t),0.),b=max(1.-abs(p.y)/(.30+.18*t),0.);
      float s=a*a*smoothstep(W*a,0.,abs(p.y))+b*b*smoothstep(W*b*.8,0.,abs(p.x));float n=fb(vec2(atan(p.y,p.x)*2.5+sd,r*3.-t*2.));float k=smoothstep(.30+.25*t,.0,r)*smoothstep(.25,.7,n+.25*(1.-r))*g;vec3 c=mix(vec3(1.,.80,.52),A,.4)*s*2.6*g+(mix(C,B,.6)*k*1.1)+vec3(1.,.86,.66)*exp(-r*r*260.)*2.*g;gl_FragColor=vec4(c,1.);}` });
    const m = this.spawn(this.geos.p ||= new THREE.PlaneGeometry(2, 2), this.kM, .17); m.position.copy(p); m.quaternion.copy(cam.quaternion); m.rotateZ(Math.random() * 1.2 - .6 + .5); m.scale.setScalar(size); this.burst(p, 20, 7, { g: 9, size: .055, life: .45 });
  }
  beam(pos, yaw, len, life = .35, pitch = 0, w = 1.1) { for (const r of [0, PI / 2]) { const g = this.geos.b ||= new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2).rotateY(-PI / 2).translate(0, 0, .5), m = this.spawn(g, this.bM, life); m.position.copy(pos); m.rotation.set(pitch, yaw, r, 'YXZ'); m.scale.set(w, w, len); } }
  p(pos, vel, life, size, col, o = {}) { const q = this.pt[this.pi = (this.pi + 1) % this.n]; Object.assign(q, { x: pos.x, y: pos.y, z: pos.z, vx: vel.x, vy: vel.y, vz: vel.z, l: life, L: life, s: size, c: col, g: o.g ?? 0, d: o.d ?? 2 }); }
  burst(pos, n, sp, o = {}) { const pal = o.pal || this.pal, v = V(); for (let i = 0; i < n; i++) { v.set(Math.random() - .5, Math.random() - .35, Math.random() - .5).normalize().multiplyScalar(sp * (.3 + Math.random())); if (o.dir) v.addScaledVector(o.dir, sp * Math.random()); this.p(pos, v, (o.life || .5) * (.5 + Math.random()), (o.size || .13) * (.5 + Math.random()), [pal.A, pal.B, pal.C][(Math.random() * 3) | 0], { g: o.g ?? 5, d: 3 }); } }
  // 이동 잔상
  ghost(meshes, pal = this.pal) {
    const m = this.gM ||= new THREE.ShaderMaterial({ ...add, side: THREE.FrontSide, uniforms: { c: { value: new THREE.Color() }, a: { value: 1 } }, vertexShader: `varying float f;\n#include <common>\n#include <morphtarget_pars_vertex>\n#include <skinning_pars_vertex>\nvoid main(){\n#include <beginnormal_vertex>\n#include <skinbase_vertex>\n#include <skinnormal_vertex>\n#include <begin_vertex>\n#include <morphtarget_vertex>\n#include <skinning_vertex>\nvec4 p=modelViewMatrix*vec4(transformed,1.);f=1.-abs(dot(normalize(normalMatrix*objectNormal),normalize(-p.xyz)));gl_Position=projectionMatrix*p;}`, fragmentShader: `varying float f;uniform vec3 c;uniform float a;void main(){gl_FragColor=vec4(c*(.12+f*f*1.1)*a,1.);}` });
    const mat = m.clone(), g = new THREE.Group(); mat.uniforms.c.value.copy(pal.B).lerp(pal.C, Math.random() * .6);
    let sk; // 몸은 그 순간의 뼈 자세를 복사해 얼린다
    for (const [s, dyn] of meshes) { if (s.isSkinnedMesh) { if (!sk) { sk = new THREE.Skeleton(s.skeleton.bones, s.skeleton.boneInverses); sk.update(); sk.computeBoneTexture(); sk.update = () => {}; g.userData.sk = sk; } const o = new THREE.SkinnedMesh(s.geometry, mat); o.bind(sk, new THREE.Matrix4()); o.frustumCulled = false; g.add(o); continue; }
      const o = new THREE.Mesh(dyn ? s.geometry.clone() : s.geometry, mat); o.matrixAutoUpdate = false; o.matrix.copy(s.matrixWorld); o.frustumCulled = false; o.userData.own = dyn; g.add(o); }
    this.scene.add(g); this.live.push({ o: g, m: mat, life: .38, t: 0, upd: e => { mat.uniforms.a.value = pow2(1 - e.t / e.life); }, group: true });
  }
  // 분신: 지금 자세를 먹빛 형상으로 본떠 (from, 방향) → 다른 자리로 옮긴다. at(t) = {x,y,z,yaw}
  clone(meshes, from, yaw, at, life = .7, pal = this.pal) {
    const m = this.cM ||= new THREE.ShaderMaterial({ transparent: true, depthWrite: true, side: THREE.FrontSide, uniforms: { c: { value: new THREE.Color() }, a: { value: 1 } }, vertexShader: `varying float f,y;\n#include <common>\n#include <morphtarget_pars_vertex>\n#include <skinning_pars_vertex>\nvoid main(){\n#include <beginnormal_vertex>\n#include <skinbase_vertex>\n#include <skinnormal_vertex>\n#include <begin_vertex>\n#include <morphtarget_vertex>\n#include <skinning_vertex>\nvec4 p=modelViewMatrix*vec4(transformed,1.);vec3 n=normalize(normalMatrix*objectNormal);f=1.-abs(dot(n,normalize(-p.xyz)));y=n.y;gl_Position=projectionMatrix*p;}`,
      fragmentShader: `varying float f,y;uniform vec3 c;uniform float a;void main(){vec3 k=mix(vec3(.012,.016,.026),c*.16,smoothstep(.0,.9,y));k+=c*(pow(f,2.6)*1.5+.05);gl_FragColor=vec4(k,a*(.62+.38*f));}` });
    const mat = m.clone(), g = new THREE.Group(), inner = new THREE.Group(); mat.uniforms.c.value.copy(pal.B); inner.position.set(-from.x, -from.y, -from.z); const turn = new THREE.Group(); turn.rotation.y = -yaw; turn.add(inner); g.add(turn); let sk;
    for (const [s, dyn] of meshes) { let o; if (s.isSkinnedMesh) { if (!sk) { sk = new THREE.Skeleton(s.skeleton.bones, s.skeleton.boneInverses); sk.update(); sk.computeBoneTexture(); sk.update = () => {}; g.userData.sk = sk; } o = new THREE.SkinnedMesh(s.geometry, mat); o.bind(sk, new THREE.Matrix4()); o.bindMode = THREE.DetachedBindMode; o.bindMatrixInverse.identity(); } else { o = new THREE.Mesh(dyn ? s.geometry.clone() : s.geometry, mat); o.matrixAutoUpdate = false; o.matrix.copy(s.matrixWorld); o.userData.own = dyn; } o.frustumCulled = false; inner.add(o); }
    const put = t => { const q = at(t); g.position.set(q.x, q.y, q.z); g.rotation.y = q.yaw; }; put(0); this.scene.add(g); this.live.push({ o: g, m: mat, life, t: 0, own: inner, group: true, upd: e => { put(e.t / e.life); const u = e.t / e.life; mat.uniforms.a.value = min(1, u * 8) * pow2(1 - max(0, (u - .55) / .45)); } });
  }
  trail(on, a, b, dt) {
    const h = this.th, U = this.tm.uniforms.t; U.value = on ? min(1, U.value + dt * 14) : max(0, U.value - dt * 6);
    h.unshift([a.clone(), b.clone()]); if (h.length > 9) h.length = 9; if (h.length < 3) return;
    const ca = this.ca ||= new THREE.CatmullRomCurve3(), cb = this.cb ||= new THREE.CatmullRomCurve3(); ca.points = h.map(x => x[0]); cb.points = h.map(x => x[1]);
    for (let i = 0; i < this.T; i++) { const u = i / (this.T - 1); ca.getPoint(u, TA); cb.getPoint(u, TB); this.tp.set([TA.x, TA.y, TA.z, TB.x, TB.y, TB.z], i * 6); } this.tg.attributes.position.needsUpdate = true;
  }
  update(dt, h) {
    this.pm.uniforms.H.value = h;
    for (let i = this.live.length - 1; i >= 0; i--) { const e = this.live[i]; e.t += dt; if (e.t >= e.life) { this.scene.remove(e.o); e.m.dispose(); if (e.group) e.o.userData.sk?.dispose(); if (e.group) (e.own || e.o).children.forEach(c => c.userData.own && c.geometry.dispose()); this.live.splice(i, 1); continue; } if (e.m.uniforms.t) e.m.uniforms.t.value = e.t / e.life; e.upd?.(e, dt); }
    for (let i = 0; i < this.n; i++) { const q = this.pt[i]; if (q.l <= 0) { this.pc[i * 4 + 3] = 0; continue; } q.l -= dt; const k = Math.exp(-q.d * dt); q.vx *= k; q.vz *= k; q.vy = q.vy * k - q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; const f = max(q.l / q.L, 0); this.pp.set([q.x, q.y, q.z], i * 3); this.pc.set([q.c.r * f * 1.7, q.c.g * f * 1.7, q.c.b * f * 1.7, q.l > 0 ? q.s * (.4 + f * .6) : 0], i * 4); }
    this.pg.attributes.position.needsUpdate = this.pg.attributes.c.needsUpdate = true;
    this.lp *= Math.exp(-9 * dt); this.light.intensity = this.lp;
    this.blades.count = this.bl.length; this.bl.forEach((b, i) => { M4.compose(b.p, b.q, S1.setScalar(b.s)); this.blades.setMatrixAt(i, M4); }); this.blades.instanceMatrix.needsUpdate = true;
  }
}
const pow2 = x => x * x, TA = V(), TB = V(), M4 = new THREE.Matrix4(), S1 = V();
