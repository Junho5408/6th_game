// 벽하의 의상 '달빛 망토': 상아색 겉옷, 왼쪽 어깨만 덮는 비취 망토, 허리의 옥벽. 옷과 몸의 부드러운 흔들림(모프)도 여기서 다룬다
import * as THREE from 'three';
import { V, sin, cos, PI, max, min, abs, pow, lerp, clamp, smooth, damp, toon, mesh, lathe, Sweep } from './util.js';
import { band } from './look.js';
import { surfaceOf } from './body.js';
import { Chain, Skirt } from './hero.js';
import { LN, LIGHT, leatherC, leatherO, wool, woolO, silkO, edge, crease, atan2, DS, f3, cut, split, weld, bootGeo } from './cloth.js';

/* ---------- 부드러운 흔들림: 모프 타깃과 그것을 움직이는 용수철 ---------- */
const SOFT = ['sway', 'lift', 'push', 'breath', 'sleeveL', 'sleeveR'], LIM = { sway: 1.1, lift: 1.7, push: 1.2 }; // 한도(cm)
class Soft {
  constructor(H, AT, robe) {
    this.H = H; this.meshes = []; this.v = Object.fromEntries(SOFT.map(k => [k, 0])); this.d = { sway: 0, lift: 0, push: 0 }; this.p = V(); this.q = V(); this.last = null; this.vel = V(); this.arm = { L: null, R: null }; this.t = 0;
    const p = robe.attributes.position, W = H.W, N = AT.neck.y; let z = 0, y = 0; for (let i = 0; i < p.count; i++) if (abs(p.getX(i)) < .12 && p.getY(i) > W + .1 && p.getY(i) < N - .07 && p.getZ(i) > z) { z = p.getZ(i); y = p.getY(i); } this.c = { y, z }; this.AT = AT;
  }
  // 옷감 메시에 모프를 붙인다. 외곽선도 같은 모프를 따라간다
  geo(g, normal) {
    const p = g.attributes.position, n = normal || g.attributes.normal, { c, AT } = this, W = this.H.W, out = SOFT.map(() => new Float32Array(p.count * 3)), set = (k, i, x, y, z) => { out[k][i * 3] = x; out[k][i * 3 + 1] = y; out[k][i * 3 + 2] = z; };
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ax = abs(x), w = Math.exp(-pow((y - c.y) / .062, 2)) * Math.exp(-pow(max(ax - .055, 0) / .055, 2)) * smooth(.02, c.z * .85, z) * lerp(.55, 1, smooth(0, .05, ax));
      set(0, i, .01 * w, 0, 0); set(1, i, 0, .01 * w, -.002 * w); set(2, i, 0, 0, .01 * w);
      const r = smooth(W, W + .14, y) * (1 - smooth(AT.shL.x, AT.shL.x + .06, ax)); set(3, i, n.getX(i) * .0035 * r, .003 * r, n.getZ(i) * .0055 * r);
      const s = smooth(AT.shL.x + .05, AT.elL.x + .04, ax) * (1 - smooth(AT.wrL.x - .16, AT.wrL.x - .125, ax)); for (const [k, sg] of [[4, 1], [5, -1]]) if (x * sg > 0 && s > 0) set(k, i, 0, n.getY(i) * .016 * s - .006 * s, n.getZ(i) * .016 * s);
    }
    g.morphTargetsRelative = true; g.morphAttributes.position = out.map((a, k) => { const b = new THREE.BufferAttribute(a, 3); b.name = SOFT[k]; return b; }); return g;
  }
  add(m) { const F = this.H.bodyR.faces, i = F.findIndex(f => f[0] === m); if (i >= 0) F.splice(i, 1); this.meshes.push(m); return m; }
  step(dt) {
    if (dt <= 0) return; const { H, p, q, v, d, vel } = this, J = H.J; this.t += dt; J.upper.localToWorld(p.set(0, this.c.y - this.AT.upper.y, this.c.z));
    if (!this.last || this.last.distanceToSquared(p) > 1) { this.last = p.clone(); vel.set(0, 0, 0); return; }
    q.subVectors(p, this.last).divideScalar(dt); this.last.copy(p); const ax = (q.x - vel.x) / dt, ay = (q.y - vel.y) / dt, az = (q.z - vel.z) / dt; vel.copy(q); q.set(ax, ay, az); const L = q.length(); if (L > 45) q.multiplyScalar(45 / L);
    q.transformDirection(this.inv ||= new THREE.Matrix4()); q.set(ax, ay, az).multiplyScalar(L > 45 ? 45 / L : 1).applyQuaternion(J.upper.getWorldQuaternion(this.wq ||= new THREE.Quaternion()).invert()); // 가슴 기준 가속도
    const h = 1 / 120; let T = min(dt, .05); while (T > 1e-6) { const e = min(h, T); T -= e; for (const [k, a] of [['sway', q.x], ['lift', q.y], ['push', q.z]]) { d[k] += (-a * 9.4 - v[k] * 210 - d[k] * 15) * e; v[k] += d[k] * e; const m = LIM[k]; if (abs(v[k]) > m) { v[k] = clamp(v[k], -m, m); d[k] *= .4; } } }
    const run = smooth(1, 8, H.gaitV || 0); this.br = (this.br || 0) + dt * lerp(1.9, 5.2, run); v.breath = lerp(.55, 1, run) * sin(this.br);
    for (const s of ['L', 'R']) { const w = J['wr' + s].getWorldPosition(this.tmp ||= V()), a = this.arm[s]; if (a) { const sp = a.distanceTo(w) / dt; v['sleeve' + s] = damp(v['sleeve' + s], min(sp * .16, 1) * (.8 + .2 * sin(this.t * 17 + (s === 'L' ? 2 : 0))), 9, dt); a.copy(w); } else this.arm[s] = w.clone(); }
    for (const m of this.meshes) SOFT.forEach((k, i) => m.morphTargetInfluences[i] = v[k]);
  }
}

/* ---------- 재질 ---------- */
function materials(H, AT) {
  const U = H.hemU, W = H.W, N = AT.neck.y, KN = AT.knL.y, pars = LN + 'uniform float hP;uniform vec3 rimC,tr,lin,inC,lea,cap;', r3 = { vPars: 'varying vec3 vR;attribute vec3 aO;', vBegin: 'vR=aO;', fPars: pars + 'varying vec3 vR;' };
  const LT = '.30,.33,.42', DK = '.08,.13,.13', mk = (o, e = '.6') => toon(0xffffff, { rim: 0, side: DS, shade: LT, uniforms: U, fPars: pars, ...o, fOut: (o.fOut || '') + edge(e) }), E = f3(AT.elL.x);
  // 겉옷 주름 높이. 팔꿈치와 소맷부리에 몰리고, 허리띠 위에서 모인다
  const FH = `float ridge(float p){return pow(.5+.5*cos(p),1.7)-.38;}
    float sleeveH(float x,float w,float s){float e=x-${E},a=.62*exp(-e*e/.0030)*(.65+.35*cos(w-1.2))+.60*smoothstep(${f3(AT.wrL.x - .24)},${f3(AT.wrL.x - .15)},x)+.22*smoothstep(${f3(AT.shL.x + .02)},${f3(AT.shL.x + .09)},x);return min(a,.85)*(.12+.88*smoothstep(-.35,.75,sin(w+e*24.+s*1.7)))*ridge(e*96.+2.8*sin(w+s*.9+.4)+1.1*sin(w*2.+e*21.+s));}
    float waistH(float a,float y){return .8*smoothstep(${f3(W + .17)},${f3(W + .01)},y)*ridge(a*11.+1.6*sin(y*24.+a*2.));}`;
  // 자락: 세로 주름 그늘 → 가장자리 단(비취) → 금선
  const panel = (tw, extra = '') => `{float q=vU.x,n=vn(vec2(q*9.+vU.y*.7,vU.y*1.3));${crease('n', '.30')}diffuseColor.rgb*=1.-.22*smoothstep(.16,.0,vU.y);float e=min(min(vU.x,1.-vU.x)*EW,(1.-vU.y)*LEN);${extra}
    diffuseColor.rgb=mix(diffuseColor.rgb,cap*1.15,step(e,${tw}));diffuseColor.rgb=mix(diffuseColor.rgb,tr*.85,ln(e-${tw}-.0035,.0013));if(!gl_FrontFacing)diffuseColor.rgb=lin*.62;}`;
  const skirt = (tw, w, len, extra) => mk({ fColor: ('diffuseColor.rgb=inC;' + panel(tw, extra)).replaceAll('EW', w.toFixed(3)).replaceAll('LEN', len.toFixed(3)), fOut: silkO('.22') + 'outgoingLight+=rimC*hP*.28*smoothstep(.9,1.,vU.y);' }, '.35');
  // 구름무늬: 겹친 반원 셋과 꼬리
  const cloud = (n, y, c, k) => `{vec2 q=vec2(vU.x*${n},(1.-vU.y)*${y});float i=floor(q.x);vec2 p=vec2(fract(q.x)-.5,q.y-.62-.28*step(.5,fract(i*.5)));float g=0.;for(int j=0;j<3;j++){vec2 z=p-vec2(float(j)*.21-.21,j==1?.10:0.);float r=length(z);g=max(g,ln(r-.145,.009)*step(-.02,z.y));g=max(g,ln(r-.095,.006)*step(-.02,z.y));g=max(g,ln(r-.045,.007)*step(-.03,z.y));}g=max(g,ln(p.y+.02+.012*sin(p.x*14.),.009)*step(abs(p.x),.46));diffuseColor.rgb=mix(diffuseColor.rgb,${c},min(g,1.)*${k});}`;
  return {
    tunic: mk({ ...r3, fPars: r3.fPars + FH, fColor: `{float x=abs(vR.x),y=vR.y,sl=smoothstep(${f3(AT.shL.x)},${f3(AT.shL.x + .05)},x),s=sign(vR.x),a=atan(vR.x,vR.z);if(y>${f3(N + .002)}&&x<.07)discard;if(vR.x>.075&&vR.x<.15&&y>${f3(AT.shL.y + .012)})discard;diffuseColor.rgb=inC;
      float h=mix(waistH(a,y),sleeveH(x,atan(vR.z-(${f3(AT.elL.z)}),y-(${f3(AT.elL.y)})),s),sl);diffuseColor.rgb*=mix(vec3(1.),vec3(.60,.62,.74),smoothstep(-.02,-.22,h));diffuseColor.rgb*=1.+.10*smoothstep(.08,.34,h);
      diffuseColor.rgb*=mix(vec3(1.),vec3(.82,.82,.90),smoothstep(.045,.0,abs(abs(a)-1.5)*.1)*(1.-sl)*.8);
      float yk=abs(y-${f3(AT.shL.y - .035)}-.02*cos(a*2.));diffuseColor.rgb*=1.-.34*ln(x-${f3(AT.shL.x + .012)}-.03*(y-${f3(AT.shL.y)}),.0009)*step(${f3(AT.shL.y - .09)},y);if(vR.z<0.)diffuseColor.rgb*=1.-.3*ln(x,.0009)*(1.-sl);if(!gl_FrontFacing)diffuseColor.rgb*=.7;}`, fOut: silkO('.22') }, '.35'),
    pants: mk({ ...r3, shade: DK, side: THREE.FrontSide, fColor: `{float a=atan(vR.x-sign(vR.x)*.085,vR.z);if(vR.y<${f3(KN - .075)})discard;diffuseColor.rgb=lea;${wool('vec2(vR.x+vR.z,vR.y)')}float n=vn(vec2(a*2.6+vR.y*5.,vR.y*13.));${crease('n', '.38')}diffuseColor.rgb*=1.-.4*ln(sign(vR.x)*a-1.5,.02);}`, fOut: woolO }),
    shaft: mk({ ...r3, side: THREE.FrontSide, fColor: `{if(vR.y>${f3(KN - .055)})discard;float a=atan(vR.x-sign(vR.x)*.052,vR.z+.012);diffuseColor.rgb=inC*mix(.62,.80,smoothstep(.10,.42,vR.y));${leatherC('vec2(vR.x+vR.z*.7,vR.y)')}float so=sign(vR.x)*a;diffuseColor.rgb*=1.-.45*ln(so-1.45,.012);float n=vn(vec2(a*1.8,vR.y*26.));diffuseColor.rgb*=1.-.22*smoothstep(.55,.75,n)*smoothstep(.24,.12,vR.y);float top=${f3(KN - .095)}+.03*pow(max(cos(a),0.),2.);diffuseColor.rgb=mix(diffuseColor.rgb,cap*1.1,step(top,vR.y));diffuseColor.rgb=mix(diffuseColor.rgb,tr*.85,ln(vR.y-top,.0016));for(int j=0;j<2;j++){float b=vR.y-.17-float(j)*.085;diffuseColor.rgb=mix(diffuseColor.rgb,lea*.9,step(abs(b),.0085));diffuseColor.rgb=mix(diffuseColor.rgb,tr*.9,step(abs(b),.0085)*step(abs(so-.7),.16)*(1.-step(abs(b),.0045)*step(abs(so-.7),.09)));}}`, fOut: leatherO('vec2(vR.x+vR.z*.7,vR.y)', .7) }, '.4'),
    boot: mk({ side: THREE.FrontSide, fColor: `diffuseColor.rgb=inC*.62;${leatherC('vec2(vU.x*.35,vU.y*.3)')}{float t=vU.x-.68-.08*sin(vU.y*9.);diffuseColor.rgb*=1.-.4*ln(t,.006);diffuseColor.rgb=mix(diffuseColor.rgb,cap,step(abs(vU.y-.15),.016));if(vU.y<.1)diffuseColor.rgb=vec3(.02,.03,.03);}`, fOut: leatherO('vec2(vU.x*.35,vU.y*.3)', .7) }, '.4'),
    front: skirt('.020', .52, .66, cloud('3.', '4.6', 'cap*1.2+vec3(.03,.10,.08)', '.62')), side: skirt('.020', .34, .36, ''), back: skirt('.020', .56, .58, cloud('3.', '4.0', 'cap*1.2+vec3(.03,.10,.08)', '.5')),
    // 망토: 비단 겉감, 밝은 안감, 금선 한 줄, 아랫단으로 갈수록 밝은 비취
    cape: mk({ shade: DK, fColor: `{float v=vU.y,n=vn(vec2(vU.x*12.+v*1.1,v*1.5));diffuseColor.rgb=mix(cap*.86,cap*1.55+vec3(.0,.05,.035),smoothstep(.45,1.,v));${crease('n', '.34')}float e=min(min(vU.x,1.-vU.x)*.95,(1.-v)*.72);${cloud('5.', '4.6', 'cap*2.1+vec3(.05,.13,.10)', '.55*smoothstep(.03,.05,e)')}
      diffuseColor.rgb=mix(diffuseColor.rgb,tr*.9,max(step(e,.0065),ln(e-.0165,.0016)));if(!gl_FrontFacing)diffuseColor.rgb=lin*mix(.34,.60,v);}`, fOut: `if(gl_FrontFacing)${silkO('.75')}outgoingLight+=rimC*hP*.4*smoothstep(.84,1.,vU.y+(fb(vec2(vU.x*9.,vU.y*4.-uTime*.6))-.5)*.3);` }),
    strip: mk({ shade: DK, fColor: `{float e=abs(cos(vU.x*6.2832));diffuseColor.rgb=cap;{float n=vn(vec2(vU.y*30.,vU.x*3.));${crease('n', '.2')}}diffuseColor.rgb=mix(diffuseColor.rgb,tr*.9,smoothstep(.80,.84,e));}`, fOut: silkO('.6') }),
    under: mk({ fColor: 'diffuseColor.rgb=mix(inC,lin,.45)*.92;{float e=abs(cos(vU.x*6.2832));diffuseColor.rgb*=1.-.3*smoothstep(.75,.95,e);}', fOut: silkO('.3') }, '.3'),
    belt: mk({ shade: DK, side: THREE.FrontSide, fColor: `diffuseColor.rgb=lea*.9;${leatherC('vU*vec2(.1,1.2)')}{float e=abs(cos(vU.x*6.2832));diffuseColor.rgb=mix(diffuseColor.rgb,tr*.4,smoothstep(.70,.74,e)*(1.-smoothstep(.80,.84,e))*dash(vU.y,90.));}`, fOut: leatherO('vU*vec2(.1,1.2)') }),
  };
}

// 망토 전용 천: 어깨에 얹힌 윗부분은 몸에 붙고 아래로 갈수록 자유롭다. 제자리에서 벗어나는 거리를 묶어 뒤집히지 않는다
const c0 = V(), c4 = V();
function drape(k, h, time, core, arm, wind) {
  const { C, R, p, q, rest, lv, lh, anchor } = k, far = v => .012 + .40 * pow(v, 1.5), home = k.home ||= rest.map(() => V());
  if (anchor.localToWorld(c0.copy(rest[0])).distanceToSquared(p[0]) > 4) k.reset();
  for (const s of [...core, ...arm]) { s.dx = s.b.x - s.a.x; s.dy = s.b.y - s.a.y; s.dz = s.b.z - s.a.z; s.dd = 1 / (s.dx * s.dx + s.dy * s.dy + s.dz * s.dz || 1); }
  const push = (a, s, lead) => { // 팔(lead) 안쪽에 낀 천은 바깥으로 넘긴다
    const t = clamp(((a.x - s.a.x) * s.dx + (a.y - s.a.y) * s.dy + (a.z - s.a.z) * s.dz) * s.dd, 0, 1), cx = s.a.x + s.dx * t, cy = s.a.y + s.dy * t, cz = s.a.z + s.dz * t; let x = a.x - cx, y = a.y - cy, z = a.z - cz, d = x * x + y * y + z * z; if (d >= s.r * s.r) return;
    if (lead) { let ox = cx - core[0].a.x, oz = cz - core[0].a.z; const l = Math.sqrt(ox * ox + oz * oz) || 1; ox /= l; oz /= l; const o = x * ox + z * oz; if (o < 0) { x += ox * (s.r * .5 - o); z += oz * (s.r * .5 - o); d = x * x + y * y + z * z; if (d >= s.r * s.r) { a.set(cx + x, cy + y, cz + z); return; } } }
    d = s.r / (Math.sqrt(d) || 1); a.set(cx + x * d, cy + y * d, cz + z * d);
  };
  for (let i = 0; i < p.length; i++) {
    const r = (i / C) | 0, v = r / (R - 1), a = p[i], b = q[i], o = anchor.localToWorld(home[i].copy(rest[i])); if (!r) { a.copy(o); b.copy(a); continue; }
    c4.subVectors(a, b).multiplyScalar(.93); if (c4.length() > .16) c4.setLength(.16); b.copy(a); a.add(c4); a.y -= 6.5 * h * h; const g = .5 + .5 * sin(time * 1.9 + (i % C) * .32 + r * .5); a.x += wind.x * g * v * h * h * .8; a.z += wind.z * g * v * h * h * .8; a.lerp(o, lerp(.42, .035, pow(v, .55)));
  }
  for (let it = 0; it < 3; it++) {
    for (let i = C; i < p.length; i++) { c0.subVectors(p[i], p[i - C]); p[i].copy(p[i - C]).addScaledVector(c0, lv[i] / (c0.length() || 1)); if (i % C) { c0.subVectors(p[i], p[i - 1]); const l = c0.length() || 1, e = (l - lh[i]) / l * .45; if (l > lh[i] * 1.06 || l < lh[i] * .6) { p[i].addScaledVector(c0, -e); p[i - 1].addScaledVector(c0, e); } } }
    for (let i = C; i < p.length; i++) { const u = i % C, b = i + C < p.length ? i + C : i, l = u ? i - 1 : i, r = u < C - 1 ? i + 1 : i; c4.subVectors(p[i - C], home[i - C]).add(p[b]).sub(home[b]).add(p[l]).sub(home[l]).add(p[r]).sub(home[r]); p[i].lerp(c4.multiplyScalar(.25).add(home[i]), .3); } // 이웃과 어긋난 만큼만 고르게(주름은 그대로)
    for (let i = C; i < p.length; i++) { const a = p[i], L = far(((i / C) | 0) / (R - 1)); c0.subVectors(a, home[i]); if (c0.length() > L) a.copy(home[i]).add(c0.setLength(L)); if (i >= C * 2) { for (const s of core) push(a, s); for (const s of arm) push(a, s, true); } }
  }
}

/* ---------- 옷 짓기 ---------- */
export function dress(H, scene, AT, J) {
  const { M, bodyR: B, W } = H, { geometry } = H.mdl, N = AT.neck.y, WR = AT.wrL.x, C = H.cloth = materials(H, AT), base = geometry('robe'), at = surfaceOf(base.clone(), AT), soft = H.soft = new Soft(H, AT, base), skin = geometry('skin');
  B.add(cut(skin.clone(), x => abs(x) > .3), M.skin, true, true); B.add(cut(skin, x => abs(x) < .3), M.hand, true, true);
  const puff = (name, f, drop, folds) => { // 몸 메시를 띄워 옷으로 만든다. aO: 띄우기 전 자리(무늬와 재단의 기준)
    let g = geometry(name); const n0 = g.attributes.normal; g.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from({ length: n0.count * 3 }, (_, i) => n0.getComponent((i / 3) | 0, i % 3)), 3)); cut(g, drop); if (folds) g = split(g);
    const p = g.attributes.position, n = g.attributes.normal; g.setAttribute('aO', new THREE.BufferAttribute(Float32Array.from(p.array), 3)); const q = []; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), o = f(abs(x), y, z, x); q.push(x + n.getX(i) * o, y + n.getY(i) * o, z + n.getZ(i) * o); } q.forEach((v, i) => p.setComponent((i / 3) | 0, i % 3, v)); return weld(g);
  };
  const ridge = p => pow(.5 + .5 * cos(p), 1.7) - .38, foldS = (x, w, s) => { const e = x - AT.elL.x, a = .62 * Math.exp(-e * e / .0030) * (.65 + .35 * cos(w - 1.2)) + .60 * smooth(WR - .24, WR - .15, x) + .22 * smooth(AT.shL.x + .02, AT.shL.x + .09, x); return min(a, .85) * (.12 + .88 * smooth(-.35, .75, sin(w + e * 24 + s * 1.7))) * ridge(e * 96 + 2.8 * sin(w + s * .9 + .4) + 1.1 * sin(w * 2 + e * 21 + s)); }, foldW = (a, y) => .8 * (1 - smooth(W + .01, W + .17, y)) * ridge(a * 11 + 1.6 * sin(y * 24 + a * 2));
  // 겉옷: 소매는 팔꿈치 아래에서 부풀었다가 토시 속으로 모인다
  const tunic = puff('robe', (x, y, z, X) => { const sl = smooth(AT.shL.x, AT.shL.x + .05, x), full = smooth(AT.shL.x + .03, AT.elL.x + .02, x) * (1 - smooth(WR - .165, WR - .125, x)); const m = X > 0 ? .45 : 1; return .008 + .003 * smooth(W, W + .2, y) + .018 * full * m + lerp(foldW(atan2(X, z), y) * .009, foldS(x, atan2(z - AT.elL.z, y - AT.elL.y), Math.sign(X)) * .026 * full * m, sl); /* 망토 속 왼소매는 좁게 */ }, (x, y) => y < W - .09 || abs(x) > WR - .05 || (y > N + .010 && abs(x) < .06), true);
  soft.add(B.add(soft.geo(tunic), C.tunic, true, true));
  B.add(puff('legs', (x, y) => .005 + .004 * smooth(AT.knL.y - .02, AT.knL.y + .1, y) - .015 * smooth(AT.hpL.y - .16, AT.hpL.y - .06, y), (x, y) => y < AT.knL.y - .13), C.pants, true, true); B.add(puff('legs', (x, y) => .0095 + .003 * smooth(AT.knL.y - .16, AT.knL.y - .06, y), (x, y) => y < .1 || y > AT.knL.y - .01), C.shaft, true, true);
  const wear = (geo, m, moves) => { const g = B.attach(geo, base); return moves ? soft.add(B.add(soft.geo(g), m)) : B.add(g, m); }, ring = (y, w, t, off, a0 = 0, tilt = 0) => band(at, Array.from({ length: 33 }, (_, i) => { const a = lerp(a0, PI * 2 - a0, i / 32); return [y + cos(a) * tilt, a]; }), w, t, off, 80, -1);
  // 교령: 목 뒤에서 내려와 가슴을 가로질러 허리띠 속으로
  const cross = (m, w, off, s, n = 8) => { const c = new THREE.CatmullRomCurve3([[N + .004, 2.7], [N + .004, 2.0], [N - .002, 1.35], [N - .032, .72], [N - .085, .28], [N - .145, -.12], [N - .215, -.62], [W - .05, -1.25]].slice(0, n).map(([y, a]) => at(y, a * s, off))).getPoints(72).slice(0, s < 0 ? 69 : 73); return wear(new Sweep(c.length, 10).fill(c, () => w, () => .0042, i => V(c[i].x, .012, c[i].z - .005).normalize()).geo, m, true); };
  cross(C.strip, .0135, .0165, -1, 6); cross(C.under, .021, .0175, 1); cross(C.strip, .0165, .0205, 1);
  wear(ring(W - .045, .029, .005, .017), C.belt); for (const y of [W - .0735, W - .0165]) wear(ring(y, .0024, .0036, .0205), M.gold);
  const thigh = [0, 1].map(() => ({ a: V(), b: V(), r: .108 })), skirt = (m, o) => { const k = new Skirt(scene, o.anchor || J.hips, m, { C: 25, R: 11, r0: .143, r1: .25, len: .6, bk: .04, pleat: 3, fold: .014, top: W - .062 - AT.hips.y, hold: .03, ...o }); if (o.shape) { k.rest.forEach((r, i) => o.shape(r, (i % k.C) / (k.C - 1), ((i / k.C) | 0) / (k.R - 1))); k.rest.forEach((r, i) => { if (i >= k.C) k.lv[i] = r.distanceTo(k.rest[i - k.C]); if (i % k.C) k.lh[i] = r.distanceTo(k.rest[i - 1]); }); k.reset(); } H.skirts.push(k); if (!o.anchor) { const step = k.step; k.step = (h, t, legs, wind, fl) => { const home = k.home ||= k.rest.map(() => V()), d = c0; k.p.forEach((p, i) => { const v = ((i / k.C) | 0) / (k.R - 1), L = .02 + .34 * pow(v, 1.3); k.anchor.localToWorld(home[i].copy(k.rest[i])); d.subVectors(p, home[i]); const l = d.length(); if (l > L && l < 2) { d.multiplyScalar(L / l - 1); p.add(d); k.q[i].add(d); } }); /* 대시에도 자락이 통째로 걷히지 않게 */ thigh.forEach((c, i) => { c.r = o.pad; c.a.copy(legs[i * 2].a); c.b.copy(legs[i * 2].b); }); step.call(k, h, t, [...thigh, legs[1], legs[3]], wind, fl); }; } return k; };
  // 앞자락은 왼쪽으로 갈수록 길고, 오른쪽 옆은 짧다
  skirt(C.back, { pad: .092, a0: 1.66, a1: PI * 2 - 2.1, len: .56, r1: .245 }); skirt(C.side, { pad: .100, a0: -2.3, a1: -.62, len: .36, r1: .225, pleat: 2 }); skirt(C.front, { pad: .110, a0: -.72, a1: 1.95, len: .60, r0: .147, r1: .255, shape: (r, u, v) => { r.y -= v * .11 * sin(u * PI * .62); } });
  { // 망토: 목에서 어깨를 넘어 떨어진다. 왼팔과 몸통을 뚫지 않게 따로 막는다
    const y0 = N - .001 - AT.upper.y, z0 = AT.neck.z - AT.upper.z, prof = new THREE.CatmullRomCurve3([[.090, .016], [.122, .002], [.166, -.022], [.206, -.066], [.230, -.15], [.250, -.31], [.272, -.49], [.292, -.66]].map(q => V(q[0], q[1], 0))), A0 = .30, A1 = 3.75;
    const k = H.cape = skirt(C.cape, { anchor: J.upper, C: 40, R: 14, hold: .06, shape: (r, u, v) => { const a = lerp(A0, A1, u), q = prof.getPoint(v), side = .5 + .5 * abs(sin(a)), rad = lerp(lerp(.092, .165, min(v * 2.2, 1)), q.x, side) + .017 * smooth(.22, 1, v) * cos(u * PI * 11); r.set(sin(a) * rad, y0 + q.y * lerp(.94, 1, side) - .02 * (1 - smooth(0, .15, v)) * max(cos(a), 0), cos(a) * rad * .86 + z0); } });
    const seg = r => ({ a: V(), b: V(), r }), body = seg(.135), hip = seg(.165), bust = seg(.095), up = seg(.072), fore = seg(.070), g = (n, v) => J[n].getWorldPosition(v);
    k.step = (h, t, legs, wind) => { g('spine', body.a); g('upper', body.b); g('shL', up.a); g('elL', up.b); up.a.lerp(up.b, .24); fore.a.copy(up.b); g('wrL', fore.b); g('hips', hip.a); hip.b.copy(hip.a); hip.a.y += .06; hip.b.y -= .14; J.upper.localToWorld(bust.a.set(.075, soft.c.y - AT.upper.y, soft.c.z - .060)); J.upper.localToWorld(bust.b.set(.045, soft.c.y - AT.upper.y - .10, soft.c.z - .085)); drape(k, h, t, [body, hip, bust], [up, fore], wind); };
  }
  wear(ring(N - .004, .017, .0055, .0165, 1.0, -.008), C.strip); // 앞은 트고 옷깃이 보이게
  for (const k of H.skirts) k.mesh.traverse(o => { if (o.userData.outline) Object.assign(o.material, { polygonOffset: true, polygonOffsetFactor: 3, polygonOffsetUnits: 8 }); }); // 접힌 천 위로 외곽선이 비치지 않게
  const disc = (j, pos, ry, r) => { const g = new THREE.Group(); g.position.copy(pos).sub(AT[j]); g.rotation.y = ry; J[j].add(g); mesh(lathe([[r * .40, -.004], [r * .46, -.0065], [r * .94, -.0065], [r, -.002], [r, .002], [r * .94, .0065], [r * .46, .0065], [r * .40, .004], [r * .40, -.004]], 1, 44).rotateX(PI / 2), M.jade, g); for (const [q, w] of [[r * 1.02, .0030], [r * .41, .0024]]) mesh(new THREE.TorusGeometry(q, w, 8, 44), M.gold, g, [0, 0, .001]); for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; mesh(new THREE.SphereGeometry(r * .055, 8, 6), M.gold, g, [cos(a) * r * .7, sin(a) * r * .7, .0065], false); } return g; };
  { // 망토 걸쇠: 쇄골의 작은 옥벽과 가슴을 가로지르는 금줄 두 가닥
    const line = (d, w) => { const c = new THREE.CatmullRomCurve3([[N - .026, .58, .030], [N - .046 - d, .2, .030], [N - .054 - d, -.25, .028], [N - .040 - d * .4, -.72, .024], [N - .012, -1.25, .022]].map(q => at(...q))).getPoints(30); wear(new Sweep(31, 6).fill(c, () => w, () => w, V(0, 0, 1)).geo, M.gold); }; line(.004, .0022); disc('upper', at(N - .036, .44, .056), .5, .021);
  }
  { // 허리 옥벽: 시선이 모이는 자리. 비취 끈 두 줄과 금 술
    const a = -.40, p = at(W - .047, a, .032); disc('hips', p, a, .037); for (const [i, l] of [[-1, .30], [1, .38]]) { const q = at(W - .082, a + i * .06, .034); H.chains.push(new Chain(scene, J.hips, [q.x - AT.hips.x, q.y - AT.hips.y, q.z - AT.hips.z], 11, l, .0115, .0022, C.strip, { dir: [-.1, -1, .25], stiff: .3, soft: .3, g: 12, air: .7, wf: u => .8 + u * .45 })); }
    H.chains.push(new Chain(scene, J.hips, [p.x - AT.hips.x, p.y - AT.hips.y - .036, p.z - AT.hips.z + .004], 9, .20, .0036, .0036, M.gold, { stiff: .1, g: 14, air: .5, wf: u => u < .45 ? .55 : u < .56 ? 2.2 : 1.7 + u * .9 }));
  }
  for (const c of H.chains.slice(-3)) { const step = c.step, over = [0, 1].map(() => ({ a: V(), b: V(), r: .138 })); c.step = (h, t, caps, wind) => { over.forEach((o, i) => { const l = H.caps.legs[i * 2]; o.a.copy(l.a); o.b.copy(l.b); }); step.call(c, h, t, [...caps, ...over], wind); }; } // 허리끈은 앞자락 위에 얹힌다
  for (const [s, x] of [['R', -1], ['L', 1]]) {
    const el = J['el' + s], y = -(AT.wrL.x - AT.elL.x) + .010; mesh(lathe([[.0335, y], [.0365, y + .004], [.0425, y + .085], [.0455, y + .135], [.043, y + .141]], 1.08, 30), C.belt, el); for (const [q, r] of [[y + .004, .0368], [y + .134, .0458], [y + .124, .0452]]) { const t = new THREE.TorusGeometry(r, q === y + .124 ? .0012 : .0022, 6, 34).rotateX(PI / 2); t.scale(1, 1, 1.08); mesh(t, M.gold, el, [0, q, 0]); } // 토시
    mesh(new THREE.OctahedronGeometry(.013).scale(.5, 1.7, 1), M.jade, el, [x * .0435, y + .085, 0]);
    const an = J['an' + s], hx = (.052 - AT.anL.x) * x; mesh(bootGeo(AT, x), C.boot, an); mesh(new THREE.BoxGeometry(.05, .022, .046), M.sole, an, [hx, .007 - AT.anL.y, -.05 - AT.anL.z]);
  }
}
