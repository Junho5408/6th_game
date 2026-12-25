// 벽하: 은발에 한쪽 어깨 망토를 걸친 호위무사. 얼굴·몸은 model/byeokha, 의상은 moonlight.js, 달리기는 gait.js
import * as THREE from 'three';
import * as DATA from '../model/byeokha/byeokha.js';
import { V, sin, cos, PI, max, min, abs, pow, lerp, smooth, toon, mesh, lathe, Sweep, sweepGeo, merge } from './util.js';
import { band } from './look.js';
import { loadModel, surfaceOf } from './body.js';
import { Hero, Chain, Skirt, swordMeshes } from './hero.js';
import { TCLIPS } from './beat.js';
import { JADE_CLIPS } from './jade.js';
import { LN, LIGHT, leatherC, leatherO, silkO, edge, fold, atan2, DS, f3, cut } from './cloth.js';
import { dress } from './moonlight.js';
import { gait } from './gait.js';

const loader = new THREE.TextureLoader(), tex = n => { const t = loader.load(new URL(`../model/${n}.webp`, import.meta.url).href); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
/* ---------- 머리카락: 가마에서 두상을 타고 흘러내리는 다발들 (머리 관절 기준) ---------- */
const SK = V(0, .088, -.001), RX = .092, RY = .104, RZ = .099;
// 두상을 감싸는 이어진 면. a: 방향(0=앞, +=왼쪽), th: 가르마에서 내려온 각, off: 두께층
const PART = V(sin(.5), 0, cos(.5)).multiplyScalar(.5);
const eqAt = a => lerp(1.12, 1.42, smooth(.55, 1.25, abs(a > PI ? a - PI * 2 : a))); // 앞머리는 이마 위에서 두상을 벗어난다
function onHead(a, th, off) { const k = pow(max(1 - th / 1.1, 0), 2), r = pow(max(sin(th), 0), .88), u = V(r * sin(a), cos(th), r * cos(a)).addScaledVector(PART, k); u.multiplyScalar(lerp(1, 1 / u.length(), k)); return V(SK.x + (RX + off) * u.x, SK.y + (RY + off) * u.y, SK.z + (RZ + off) * u.z); }
// 다발 하나: a0~a1 폭으로 가르마에서 시작해 이웃과 붙어 내려오다가 split부터 갈라져 y1에서 뾰족하게 모인다
// lean: 끝이 옆으로 쏠리는 각, curl: 안으로 말림, up: 이웃 위로 겹치는 높이, th0>0: 중간에서 돋아나는 겉다발
export function sheet(a0, a1, y1, o = {}) {
  const { off = .015, lean = 0, curl = 0, up = 0, split = .6, th0 = 0, t = .0045, id = 0, p = 2.6, slant = 0, flare = 0, n = 34, lap = 1.05 } = o, C = 12, c = (a0 + a1) / 2, hw = (a1 - a0) / 2, pos = [], uv = [], hn = [], fade = [], idx = [], fl = [], R = C * 2 + 1, W0 = hw * .115;
  const eq = eqAt(c), HL = (eq - th0) * .13, top = onHead(c, eq, off).y, D = top - y1, L = HL + D;
  for (let i = 0; i <= n; i++) {
    const v = i / n, s = v * L, k = max((v - split) / (1 - split), 0), grow = th0 ? smooth(0, .3, v) : 1, w = (1 - pow(k, p)) * lerp(1, lap, smooth(.1, .4, v)) * (th0 ? .25 + .75 * grow : 1), lay = th0 ? up * grow - .004 * (1 - grow) : up * smooth(.12, .45, v), lf = lean * pow(smooth(.25, 1, v), 1.5);
    for (let q = 0; q <= C * 2; q++) {
      const back = q > C, x = -cos((back ? C * 2 - q : q) / C * PI), a = c + lf + x * hw * w, e = eqAt(a), th = th0 + (e - th0) * min(s / HL, 1), d = max(s - HL, 0);
      const h = off + lay + (back ? -.0016 : t * (1 - pow(x, 4)) * smooth(.12, .5, v) * (1 - pow(k, 3))) - .0013 * pow(x, 6) * (1 - smooth(split - .1, split + .15, v)), P = onHead(a, th, h), O = V(sin(a), 0, cos(a));
      P.y += slant * x * smooth(.35, 1, v) * w; if (d > 0) { const m = RZ * cos(e) / (RY * sin(e)); P.y -= d; P.addScaledVector(O, m * .026 * (1 - Math.exp(-d / .026)) + flare * sin(min(d / D, 1) * PI * .7) - curl * pow(d / D, 2.2)); }
      const N = V((P.x - SK.x) / RX ** 2, max((P.y - SK.y) / RY ** 2, -.5), (P.z - SK.z) / RZ ** 2).normalize(), edge = (1 - abs(x)) * hw * w * .115, f = .25 * (1 - Math.exp(-edge / .0062));
      pos.push(P.x, P.y, P.z); fl.push(x * W0, v, x); hn.push(N.x, N.y, N.z); fade.push(back ? -1 : 1, smooth(split * .7, split + .1, v), P.y); uv.push(id + (back ? .5 + (x > 0 ? f : .5 - f) : x < 0 ? f : .5 - f) * .998, v);
      if (i < n && q < C * 2) { const A = i * R + q, B = A + R; idx.push(A, B, A + 1, A + 1, B, B + 1); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  // 외곽선용 법선은 갈라진 끝에서만 다발 모양을 따르고, 음영용 법선(aN)은 늘 두상을 따른다
  const N = g.attributes.normal, col = new Float32Array(pos.length); for (let i = 0; i < N.count; i++) { const H = V(hn[i * 3], hn[i * 3 + 1], hn[i * 3 + 2]), r = V(N.getX(i), N.getY(i), N.getZ(i)), sg = fade[i * 3], f = fade[i * 3 + 1], q = H.clone().multiplyScalar(sg).lerp(r, f).normalize(); N.setXYZ(i, q.x, q.y, q.z); if (sg > 0) H.addScaledVector(r, .16 * f + .05).normalize(); col.set([H.x, H.y, H.z], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.userData.fl = fl; return g;
}
// 뒤로 넘겨 묶은 머리: 이마~귀 위~목덜미의 머리선에서 두상을 타고 묶은 자리로 모이는 면. [머리선 위치(SK 기준), 거쳐 가는 방향]
const LOW = V(0, -.008, -.122), LINE = [[0, .045, .094, 0, 1.3, -.35], [.045, .04, .08, .45, 1.2, -.4], [.077, .012, .048, .95, .8, -.5], [.091, -.018, .022, 1.1, .3, -.5], [.096, -.018, -.014, 1.05, .1, -.7], [.095, -.062, -.034, .85, -.35, -.9], [.066, -.104, -.050, .42, -.7, -.9], [0, -.114, -.074, 0, -.8, -.9]];
const lineAt = u => { const f = min(max(abs(u), 0), 1) * (LINE.length - 1), i = min(f | 0, LINE.length - 2), k = f - i, sg = u < 0 ? -1 : 1, G = j => LINE[min(max(j < 0 ? -j : j, 0), LINE.length - 1)], q = [0, 1, 2, 3, 4, 5].map(e => { const a = G(i - 1)[e] * (i < 1 && e % 3 === 0 ? -1 : 1), b = G(i)[e], c = G(i + 1)[e], d = i + 2 < LINE.length ? G(i + 2)[e] : G(LINE.length - 2)[e] * (e % 3 === 0 ? -1 : 1); return .5 * (2 * b + (c - a) * k + (2 * a - 5 * b + 4 * c - d) * k * k + (3 * b - a - 3 * c + d) * k * k * k); }); return [V(q[0] * sg, q[1], q[2]), V(q[3] * sg, q[4], q[5])]; };
export function sweep(u0, u1, o = {}) {
  const { off = .010, up = 0, t = .0022, id = 0, n = 40, lap = 1.04, tie: TIE = LOW } = o, C = 10, c = (u0 + u1) / 2, hw = (u1 - u0) / 2 * lap, pos = [], uv = [], hn = [], idx = [], fl = [], R = C + 1, K = V((TIE.x - SK.x) / RX, (TIE.y - SK.y) / RY, (TIE.z - SK.z) / RZ).normalize(), P = [];
  for (let i = 0; i <= n; i++) for (let q = 0; q <= C; q++) {
    const v = i / n, x = -cos(q / C * PI); let u = c + x * hw; if (u > 1) u -= 2; if (u < -1) u += 2; const [S, M] = lineAt(u), d = V(S.x / RX, S.y / RY, S.z / RZ).normalize().multiplyScalar((1 - v) ** 2).addScaledVector(M.normalize(), 2 * v * (1 - v)).addScaledVector(K, v * v).normalize();
    const h = off + (up + t * (1 - pow(x, 4)) - .001 * pow(x, 6)) * smooth(0, .22, v) * (1 - smooth(.8, 1, v)), e = V(SK.x + (RX + h) * d.x, SK.y + (RY + h) * d.y, SK.z + (RZ + h) * d.z), p = S.add(SK).lerp(e, smooth(-.06, .24, v)), g = pow(smooth(.62, 1, v), 1.3); p.lerp(V(TIE.x + .015 * sin(u * PI), TIE.y + .015 * cos(u * PI), TIE.z), g);
    P.push(p); pos.push(p.x, p.y, p.z); fl.push(x * hw * .24, v, x); hn.push(V(d.x / RX, d.y / RY, d.z / RZ).normalize());
    if (i < n && q < C) { const A = i * R + q, B = A + R; idx.push(A, B, A + 1, A + 1, B, B + 1); }
  }
  for (let i = 0; i <= n; i++) for (let q = 0; q <= C; q++) { const A = i * R, x = -cos(q / C * PI), w = P[A].distanceTo(P[A + C]) / 2, f = .25 * (1 - Math.exp(-(1 - abs(x)) * w / .0062)); uv.push(id + (x < 0 ? f : .5 - f) * .998, i / n); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); const N = g.attributes.normal, col = [];
  let sg = 0; for (let i = 0; i < N.count; i++) sg += N.getX(i) * hn[i].x + N.getY(i) * hn[i].y + N.getZ(i) * hn[i].z; if (sg < 0) { for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]]; g.setIndex(idx); g.computeVertexNormals(); }
  for (let i = 0; i < N.count; i++) { const q = V(g.attributes.normal.getX(i), g.attributes.normal.getY(i), g.attributes.normal.getZ(i)).lerp(hn[i], .45).normalize(); col.push(q.x, q.y, q.z); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.userData.fl = fl; return g;
}
function hairGeo() {
  const L = []; let id = 1; const add = (a, b, y, o = {}) => L.push(sheet(a, b, y, { id: id++ % 90, ...o }));
  // 뒤로 넘긴 머리: 밑면 하나와 그 위의 굵기가 다른 다발들
  for (const [a, b] of [[-.5, .5], [.5, 1.5]]) L.push(sweep(a, b, { off: .0075, t: 0, id: id++ }));
  const cut = [0, .13, .25, .34, .46, .55, .64, .76, .87, 1]; for (const s of [-1, 1]) for (let i = 0; i < cut.length - 1; i++) L.push(sweep(s > 0 ? cut[i] : -cut[i + 1], s > 0 ? cut[i + 1] : -cut[i], { id: id++, up: [0, .0012, .0004][i % 3] }));
  // 앞머리: 가르마에서 오른쪽으로 쓸어내린 면과 왼쪽으로 넘긴 면
  add(-1.12, -.84, .006, { lean: -.04, up: .002, split: .5, slant: .008, p: 2.4 }); add(-.86, -.56, .030, { lean: -.03, up: .003, split: .55, slant: .012, p: 2.8 }); add(-.56, -.27, .056, { lean: -.07, up: .001, split: .58, slant: .013, p: 2.6 }); add(-.29, .20, .043, { lean: .02, up: .004, split: .5, slant: .006, p: 4 }); add(.18, .36, .070, { lean: -.05, split: .45, slant: .010, p: 2.6 });
  add(.36, .78, .028, { lean: .24, up: .003, split: .4, slant: -.016, p: 3 }); add(.76, 1.12, .004, { lean: .06, split: .5, slant: -.008, p: 2.4 });
  // 얼굴 옆으로 내려와 턱 쪽으로 모이는 긴 가닥
  for (const s of [-1, 1]) { const f = (a, b, y, o) => add(...(s > 0 ? [a, b] : [-b, -a]), y, { ...o, lean: (o.lean || 0) * s }); f(1.06, 1.36, -.098, { off: .017, curl: .030, flare: .004, lean: -.10, split: .35, p: 1.9 }); f(1.0, 1.16, -.050, { off: .019, curl: .020, lean: -.06, split: .4, p: 2 }); }
  const F = new Float32Array(L.reduce((a, q) => a + q.userData.fl.length, 0)); { let o = 0; for (const q of L) { F.set(q.userData.fl, o); o += q.userData.fl.length; } } const g = merge(L); g.setAttribute('aF', new THREE.BufferAttribute(F, 3)); g.setAttribute('aN', g.attributes.color); g.deleteAttribute('color'); return g;
}

export class Byeokha extends Hero {
  constructor(parent) { super(parent, loadModel(DATA, 'byeokha/')); this.clips = { ...TCLIPS, ...JADE_CLIPS }; this.mood = 1; }
  stand(t, br) { // 한 손은 칼집에, 체중은 뒷다리에
    return { hips: [0, .16, .05], spine: [-.03, -.06, -.05], chest: [-.02 + br * .02, -.07, -.02], head: [.0 + sin(t * .6) * .025, -.02 + sin(t * .37) * .16, .035], shR: [.1, 0, -.2 - br * .01], elR: [-.22, 0, .06], shL: [.32, 0, .36], elL: [-.62, 0, -.2], wrL: [.1, 0, .1], hpR: [-.08, -.24, -.08], knR: [.12, 0, 0], anR: [-.03, 0, 0], hpL: [.02, .1, -.03], off: [0, -.004 + br * .005, 0] };
  }
  build(scene, AT, J) {
    const U = this.hemU = { hP: { value: 1 }, mO: { value: 0 }, rimC: { value: new THREE.Color(0x5fe0b8) }, tr: { value: new THREE.Color() }, lin: { value: new THREE.Color() }, inC: { value: new THREE.Color() }, cap: { value: new THREE.Color() }, lea: { value: new THREE.Color() } };
    const pars = LN + 'uniform float hP;uniform float mO;uniform vec3 rimC,tr,lin,inC,lea,cap;', W = this.W = AT.hips.y + .105, N = AT.neck.y, KN = AT.knL.y, r3 = { vPars: 'varying vec3 vR;', vBegin: 'vR=position;', fPars: pars + 'varying vec3 vR;' }, SH = '.02,.035,.06';
    const mk = (c, o) => toon(c, { rim: 0, shade: SH, uniforms: U, fPars: pars, ...o, fOut: (o.fOut || '') + edge(o.edge ?? '1.') });
    const M = this.M = {
      // 얼굴: 앞머리 그늘, 볼·턱 아래의 장밋빛 그늘, 콧대와 입술의 작은 빛을 손그림처럼 얹는다
      face: mk(0xe6d9dd, { ...r3, fColor: `{vec3 q=vR-vec3(0.,${f3(AT.head.y)},0.);float fr=step(.03,vR.z),ax=abs(q.x);
        float b=smoothstep(.074,.098,q.y+.016*smoothstep(.02,.07,ax))*fr;float sd=smoothstep(.054,.082,ax+max(-q.y,0.)*.35);float ch=smoothstep(-.03,-.056,q.y);
        vec3 k=mix(vec3(1.),vec3(.86,.74,.77),b);k*=mix(vec3(1.),vec3(.92,.79,.79),max(sd*(1.-b),ch*.6));
        float ns=1.-smoothstep(.25,1.,length((q.xy-vec2(-.0014,.0165))/vec2(.0011,.0024)));k*=1.-vec3(.3,.45,.45)*ns*fr;float nb=1.-smoothstep(.0,1.,length((q.xy-vec2(-.0052,.0235))/vec2(.0042,.013)));k*=1.-vec3(.02,.06,.055)*nb*fr;{vec2 e=vec2(vR.z+.0165,q.y-.040);float r=length(e/vec2(.0125,.021)),r2=length((e-vec2(-.002,-.003))/vec2(.0075,.0125));float er=step(.079,ax)*step(vR.z,.004);k*=1.-vec3(.10,.26,.25)*er*max((1.-smoothstep(.0,.16,abs(r-.95)))*step(-.012,e.y)*.8,1.-smoothstep(.55,1.05,r2));}diffuseColor.rgb*=k;if(diffuseColor.g<diffuseColor.r*.36&&q.y<.01)diffuseColor.rgb=mix(vec3(.69,.48,.43),vec3(.2,.065,.065),mO); // 입 안
        float mx=(q.x-.0004)/.0122,ml=abs(q.y+.0080-.0002*mx*mx);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.74,.53,.47),(1.-smoothstep(.0008,.0011,ml))*step(abs(mx),1.)*fr*(1.-mO));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.24,.085,.08),(1.-smoothstep(.00012,.0004,ml))*(1.-smoothstep(.55,1.,abs(mx)))*fr*(1.-mO)); // 다문 입의 선
        
        if((vU.x<.075||vU.x>.925)&&diffuseColor.b>=diffuseColor.r*.80){float g=max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b));diffuseColor.rgb=mix(vec3(.86,.855,.87),vec3(.47,.50,.60),smoothstep(.040,.0525,q.y))*g;}}`,
        fOut: `{vec3 q=vR-vec3(0.,${f3(AT.head.y)},0.);float fr=step(.06,vR.z);float h=1.-smoothstep(.2,1.,length((q.xy-vec2(.0009,.0218))/vec2(.0016,.0028)));outgoingLight+=vec3(.17,.16,.15)*h*fr;}`, map: tex('byeokha/face'), shade: '.50,.36,.24', edge: '.2' }), skin: mk(0xe2d5dc, { ...r3, fColor: `if(vR.y<${f3(N + .001)})diffuseColor.rgb=inC;else diffuseColor.rgb*=mix(vec3(1.),vec3(.74,.64,.70),smoothstep(${f3(N + .012)},${f3(N + .04)},vR.y));`, map: tex('body'), shade: '.46,.34,.28', edge: '.4' }),
      ...Object.fromEntries(['hair', 'tress'].map(k => [k, mk(0x9ba6bd, { side: DS, shade: '.40,.32,.20', edge: '.4', ...(k === 'hair' ? { noFlip: 1, vPars: 'varying vec3 vR,vF;attribute vec3 aN,aF;', vBegin: 'vR=position;vF=aF;', vNormal: 'vec3 objectNormal=aN;' } : { vPars: 'varying vec3 vR,vF;', vBegin: 'vR=position;vF=vec3((uv.x-.5)*.10,uv.y,cos(uv.x*12.566));' }),
        // 결: 다발마다 끝에서 올라오거나 뿌리에서 내려오는 가는 갈래선(x)과 그 옆의 부드러운 그늘(y), 넓은 농담(z)
        fPars: pars + `varying vec3 vR,vF;float h1(float n){return fract(sin(n*12.9898)*43758.547);}
          vec3 flow(float id,float cw,float sd){float v=vF.y,q=vF.x/cw+id*3.71+sd+.16*sin(v*4.+id),n=floor(q),r=h1(n+id*17.+sd),k=h1(n*1.7+id*5.+sd),z=h1(n*2.3+id+sd);float d=fract(q)-.3-.4*r-.07*sin(v*5.+r*6.);
            float t=k<.42?smoothstep(mix(.3,.7,z),1.,v):k>.74?(1.-smoothstep(mix(.12,.3,z),mix(.34,.72,z),v))*smoothstep(.0,.1,v):0.;float fw=fwidth(q),w=.05*t;
            return vec3((1.-smoothstep(w,w+max(fw,.03)*1.2,abs(d)))*smoothstep(0.,.25,t)*(1.-smoothstep(.25,.7,fw)),smoothstep(0.,.02,d)*exp(-max(d,0.)*3.6)*smoothstep(0.,.4,t),vn(vec2(q*.8,v*1.3)));}`,
        fColor: `{float id=floor(vU.x+.0005),v=vF.y,ed=abs(cos(fract(vU.x+.0005)*6.2832));vec3 a=flow(id,.0135,0.),b=flow(id,.0088,9.),c=diffuseColor.rgb;
          c*=mix(.90,1.07,a.z)*(.96+.07*h1(id))*(1.+.05*vF.z);                                       // 다발마다 다른 밝기, 한쪽이 밝다
          c*=mix(vec3(1.05,1.045,1.03),vec3(.62,.71,.86),smoothstep(.25,1.,v));                      // 끝으로 갈수록 깊어지는 색
          c*=mix(vec3(.84,.85,.93),vec3(1.),smoothstep(0.,.16,v));${k === 'hair' ? 'if(!gl_FrontFacing)c*=vec3(.42,.46,.60);' : ''}                                   // 가르마 뿌리의 그늘
          c=mix(c,c*vec3(.74,.75,.86),clamp(a.y*.8+b.y*.22,0.,1.));c=mix(c,c*vec3(.44,.45,.58),clamp(a.x*.85+b.x*.26,0.,1.));
          float fw=fwidth(ed);c=mix(c,c*vec3(.5,.5,.62),smoothstep(.93-fw,.99,ed)*smoothstep(.05,.4,v)*.8);c=mix(c,c*vec3(.78,.79,.89),smoothstep(.3,1.,ed)*.55*smoothstep(.1,.6,v));
          float d=smoothstep(.02,-.14,vR.y);diffuseColor.rgb=${k === 'hair' ? 'c' : 'mix(c,c*.6+cap*.5+vec3(.02,.04,.04),smoothstep(.45,1.,v)*.6)'};}`,
        fOut: `{${LIGHT}float id=floor(vU.x+.0005);vec3 a=flow(id,.0135,0.),up=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);float n1=vn(vec2(vF.x/.0045+id*7.,1.)),n2=vn(vec2(vF.x/.013+id*3.,4.));
          float e=dot(Nn,up)+(n1-.5)*.13,f=smoothstep(.15,.65,dot(Nn,Vv));${k === 'hair' ? 'float ring=smoothstep(.40,.50,e)*(1.-smoothstep(.56,.72,e))*smoothstep(.25,.6,n2);' : 'float ring=smoothstep(.45,.7,n1)*smoothstep(.05,.15,vF.y)*(1.-smoothstep(.2,.4,vF.y))*.7;'}outgoingLight+=vec3(.125,.13,.14)*ring*f*(.35+.65*shd)*(1.-a.x);${k === 'hair' ? 'if(!gl_FrontFacing)outgoingLight*=vec3(.66,.68,.78);' : ''}}` })])),
      hand: mk(0xe2d5dc, { ...r3, map: tex('body'), shade: '.46,.34,.28', edge: '.4' }),
      ribbon: mk(0x222222, { side: DS, fColor: 'diffuseColor.rgb=cap;{float e=abs(cos(vU.x*6.2832));diffuseColor.rgb=mix(diffuseColor.rgb,tr*.8,smoothstep(.78,.82,e)*(1.-smoothstep(.90,.94,e)));}if(vU.y>.9)diffuseColor.rgb=tr;' + fold('vn(vec2(vU.x*5.,vU.y*8.))*.8', '.2'), fOut: silkO('.9') }),
      lea: mk(0x111111, { fColor: 'diffuseColor.rgb=lea*1.1;' + leatherC('vec2(vU.x*.35,vU.y*.3)'), fOut: leatherO('vec2(vU.x*.35,vU.y*.3)', 1.1) }), sole: toon(0x0b0b0e, { rim: .1 }),
      gold: toon(0xc79a4e, { rim: .3, metal: 1 }), jade: toon(0x2fc79a, { rim: .7, emissive: 0x0f8f6c, ei: .4, gloss: 1.6 }), scab: toon(0x101a1b, { rim: .5, gloss: .9 }), grip: toon(0x14322d, { rim: .2, fColor: '{float k=abs(sin(vU.x*25.13+vU.y*46.))*abs(sin(vU.x*25.13-vU.y*46.));diffuseColor.rgb*=.5+1.3*smoothstep(.1,.5,k);}' }), blade: new THREE.MeshStandardMaterial({ metalness: .55, roughness: .2, emissiveIntensity: .35 }),
    };
    M.face.emissive.set(0x1c1210); M.skin.emissive.set(0x1c1210);
    this.face(J); this.clothes(scene, AT, J); this.hair(scene, J); this.gear(scene, AT, J);
    this.dyn.push(...this.bodyR.meshes); this.scene.traverse(o => { const u = o.userData.outline && o.material.uniforms?.w; if (u) u.value = .0014; });
    for (const m of [M.hair, M.tress]) m.userData.out.uniforms.col.value = new THREE.Color(.9, 1.45, 1.3); for (const m of [M.face, M.skin]) m.userData.out?.uniforms && (m.userData.out.uniforms.col.value = new THREE.Color(1.5, .8, .62));
  }
  clothes(scene, AT, J) { dress(this, scene, AT, J); }
  face() {
    const { M, bodyR: B } = this, { geometry } = this.mdl; { const f = geometry('face'), h = this.AT.head, o = B.add(f, M.face, true, true).children[0]; o.geometry = cut(f.clone(), (x, y, z) => (abs(x) < .03 && y - h.y < .03 && z - h.z > .06) || (abs(x) > .068 && z - h.z < .03)); } // 입 둘레와 귀 안쪽에는 외곽선을 긋지 않는다
    const flat = (c, map) => new THREE.MeshBasicMaterial({ color: c, map: map || null, side: DS, transparent: true, depthWrite: false }), put = (g, m, order) => { const o = B.add(g, m, false); o.castShadow = false; o.renderOrder = order; };
    // 앞머리 너머로 눈과 눈썹이 비친다: 깊이를 6.5cm 앞당겨 앞머리는 뚫되 손이나 머리 뒤쪽은 뚫지 못하게 한다
    const [up, lo] = this.mdl.META.lid, poly = c => c.reduce((a, k) => a ? `(${a}*t+(${k.toFixed(5)}))` : `(${k.toFixed(5)})`, ''), veils = []; const veil = (m, clip) => { m = m.clone(); m.opacity = .42; m.onBeforeCompile = s => { s.vertexShader = 'varying vec2 vE;varying float vF;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\nvE=vec2(abs(position.x),position.y-${f3(this.AT.head.y)});`).replace('#include <project_vertex>', '#include <project_vertex>\n{vec3 fw=vec3(0.,0.,1.),sw=vec3(sign(position.x),0.,0.);\n#ifdef USE_SKINNING\nfw=mat3(skinMatrix)*fw;sw=mat3(skinMatrix)*sw;\n#endif\nvF=smoothstep(.42,.72,dot(normalize(normalMatrix*fw),normalize(-mvPosition.xyz)))*smoothstep(-.36,-.16,dot(normalize(normalMatrix*sw),normalize(-mvPosition.xyz)));vec4 q=projectionMatrix*(mvPosition+vec4(0.,0.,.065,0.));gl_Position.z=q.z/q.w*gl_Position.w;}');
      s.fragmentShader = 'varying vec2 vE;varying float vF;\n' + s.fragmentShader.replace('#include <opaque_fragment>', 'diffuseColor.a*=vF;\n#include <opaque_fragment>'); // 옆에서 볼 때와 먼 쪽 눈은 비치지 않는다
      if (clip) s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>\n{float t=(vE.x-.044)/.025;if(vE.x<${clip > 1 ? '.0300' : '.0255'}||vE.x>.0640||vE.y>${poly(up)}||vE.y<${poly(lo)})discard;}`); }; m.customProgramCacheKey = () => 'veil' + clip; veils.push(m); return m; };
    const eye = geometry('face').clone(), uv = eye.attributes.uv, ps = eye.attributes.position, ix = [...eye.index.array], keep = [], hy = this.AT.head.y; for (let i = 0; i < ix.length; i += 3) { const a = ix[i], u = uv.getX(a); if ((u < .075 || u > .925) && ps.getZ(a) > .05 && ps.getY(a) - hy > .025 && ps.getY(a) - hy < .066) keep.push(a, ix[i + 1], ix[i + 2]); } eye.setIndex(keep); put(eye, veil(flat(0xb4b8c6), 2), -6);
    for (const [k, m] of [['iris', flat(0xe4e6e4, tex('byeokha/iris'))], ['lash', flat(0xffffff, tex('byeokha/lash'))]]) { put(geometry(k), veil(m, +(k === 'iris')), k === 'iris' ? -5 : -4); put(geometry(k), m, k === 'iris' ? -3 : -2); }
    // 얼굴과 머리는 그림자를 한 덩어리로 받는다: 머리카락 그림자가 얼룩지지 않고, 처마 밑에 들어가면 통째로 어두워진다
    const at = this.shadeP = { value: V() }; for (const m of [M.face, M.hair]) { const f = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { f(s, r); s.uniforms.shP = at; s.vertexShader = 'uniform vec3 shP;\n' + s.vertexShader.replace('#include <shadowmap_vertex>', '#ifdef USE_SHADOWMAP\nworldPosition=vec4(shP,1.);\n#endif\n#include <shadowmap_vertex>'); }; }
    const ex = B.express.bind(B); B.express = (w, dt) => { veils.forEach((m, i) => i < 2 && (m.opacity = .42 * max(1 - (w.close || 0) * 1.6, 0))); const o = max(w.mouthA || 0, w.mouthE || 0); this.hemU.mO.value += (min(o * 4, 1) - this.hemU.mO.value) * min(dt * 14, 1); return ex({ browAngry: .2, eyeAngry: .12, ...w, close: max(w.close || 0, .06), smile: (w.smile || 0) * .25 }, dt); }; // 차분하고 단단한 표정
  }
  hair(scene, J) {
    const { M } = this, H = J.head, ch = this.chains; mesh(hairGeo(), M.hair, H); 
    // 목덜미에서 묶어 늘어뜨린 긴 머리와 비취 장식
    const knot = new THREE.Group(); knot.position.set(0, -.012, -.128); knot.rotation.x = .5; H.add(knot); mesh(lathe([[.012, -.02], [.0185, -.016], [.0205, 0], [.0185, .016], [.012, .02]], .9, 20), M.gold, knot); mesh(new THREE.TorusGeometry(.0195, .0042, 8, 24).rotateX(PI / 2), M.jade, knot);
    this.locks = []; for (let i = 0; i < 7; i++) { const a = [0, -.5, .5, -1, 1, -.25, .25][i], b = i > 4, c = new Chain(scene, H, [a * .009, -.026, -.13 - (b ? .008 : 0)], 14, .74 - abs(a) * .12 - (b ? .1 : 0), .021 - abs(a) * .005, .0095, M.tress, { soft: .3, lead: this.locks[0], dir: [a * .2, -.9, -.45], stiff: .35, g: 13, air: .9, rise: .03, wf: u => (.45 + .85 * smooth(0, .3, u)) * pow(1 - u, .55) + .012 }); this.locks.push(c); ch.push(c); }
    for (const s of [-1, 1]) ch.push(new Chain(scene, H, [s * .012, -.012, -.142], 12, .5 + s * .05, .0095, .002, M.ribbon, { dir: [s * .6, -.6, -.7], stiff: .2, soft: .3, g: 10, air: 1.1, rise: .05, wf: u => .8 + u * .5 }));
    // 옆머리 핀과 귀걸이
    const pin = new THREE.Group(); pin.position.set(-.1045, .096, .046); pin.rotation.set(0, -1.05, .25); H.add(pin); for (const r of [-.5, 0, .5]) mesh(sweepGeo([[0, 0, .004], [.016 * cos(r), .016 * sin(r), .009], [.036 * cos(r), .036 * sin(r), .004]], .0042, .0018, V(0, 0, 1), 10, 6), M.gold, pin); mesh(new THREE.SphereGeometry(.0062, 10, 8), M.jade, pin, [0, 0, .007]);
    for (const s of [-1, 1]) { const e = new THREE.Group(); e.position.set(s * .0935, .006, -.014); H.add(e); mesh(new THREE.TorusGeometry(.0042, .0011, 6, 16).rotateY(PI / 2), M.gold, e); mesh(new THREE.SphereGeometry(.0042, 10, 8).scale(.8, 1.7, .8), M.jade, e, [0, -.0115, 0]); }
  }
  gear(scene, AT, J) {
    const { M } = this; this.sword = new THREE.Group(); this.sword.position.set(.022, -.082, .036); J.wrR.add(this.sword); swordMeshes(this.sword, M.blade, M.grip, M.gold); mesh(new THREE.SphereGeometry(.0085, 10, 8).scale(1, .7, 1), M.jade, this.sword, [0, .008, .06]);
    const sh = this.sheath = new THREE.Group(); sh.position.set(.27, -.36, -.6); sh.rotation.set(2.62, .1, 0, 'YXZ'); J.hips.add(sh); const o = sh;
    const put = (g, m) => { g.rotateX(-PI / 2); mesh(g, m, o); }; put(lathe([[.001, 0], [.02, .01], [.023, .2], [.0255, .9], [.0235, .95]], .6, 14), M.scab); for (const [y, l] of [[0, .1], [.36, .03], [.62, .03], [.85, .1]]) put(lathe([[.001 + (y > 0) * .024, y - .002], [.028, y + .006], [.029, y + l * .5], [.028, y + l - .006], [.024, y + l]], .62, 14), M.gold);
    { sh.updateMatrix(); for (const [a, z] of [[1.2, -.84], [1.95, -.6]]) { const e = V(0, 0, z).applyMatrix4(sh.matrix), b = V(sin(a) * .165, .045, cos(a) * .15), m = b.clone().lerp(e, .55); m.x += .012; m.y -= .02; mesh(sweepGeo([b.toArray(), m.toArray(), e.toArray()], .0065, .0022, V(1, 0, 0), 14, 6), M.lea, J.hips); } } // 칼집을 매단 가죽끈
    this.hiltG = new THREE.Group(); o.add(this.hiltG); const d = this.hilt = new THREE.Group(); this.hiltG.add(d); d.position.z = -.9; swordMeshes(d, M.blade, M.grip, M.gold); d.children[0].visible = false;
    this.chains.push(this.tassel = new Chain(scene, this.hilt, [0, 0, -.15], 9, .24, .005, .005, M.ribbon, { stiff: .05, wf: u => u < .35 ? .4 : u < .45 ? 1.9 : 1.5 + u }));
  }
  update(...a) { const r = super.update(...a); if (!this.sun) this.scene.parent?.traverse(o => { if (o.isDirectionalLight && o.castShadow) this.sun = o; }); const P = this.shadeP.value; this.J.head.localToWorld(P.set(0, .08, 0)); if (this.sun) P.addScaledVector(V().subVectors(this.sun.position, this.sun.target.position).normalize(), .34); return r; }
  setGear(w, a) {
    const u = this.hemU, M = this.M, C = this.cloth; u.rimC.value.set(w.mid).lerp(new THREE.Color(1, 1, 1), .2); u.tr.value.set(a.trim); u.lin.value.set(a.lining); u.inC.value.set(a.inner); u.lea.value.set(a.leather); u.cap.value.set(a.robe);
    for (const [k, c] of [['tunic', a.inner], ['shaft', a.inner], ['boot', a.inner], ['front', a.inner], ['side', a.inner], ['back', a.inner], ['under', a.inner], ['pants', a.leather], ['belt', a.leather], ['cape', a.robe], ['strip', a.robe]]) C[k].color.set(c); // 외곽선 색
    M.ribbon.color.set(a.robe); M.gold.color.set(a.trim); M.blade.color.set(w.blade); M.blade.emissive.set(w.mid);
  }
  skinCloth(dt) { this.soft.step(dt); }
  living(o, s, dt) { this.gaitV = s.mode === 'ground' ? s.speed : 0; this.keen = gait(o, s); super.living(o, s, dt); }
}
