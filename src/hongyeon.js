// 홍연(紅煙): 장죽의 연기술사. 얼굴·옷·머리를 따로 만들어 원화의 무늬를 입힌 모델(tools/hongyeon)
import * as THREE from 'three';
import { V, sin, cos, PI, max, min, abs, pow, lerp, clamp, smooth, damp, patch, toon, mesh, lathe } from './util.js';
import { loadModel } from './body.js';
import { Hero, Chain } from './hero.js';
import { PIPE_CLIPS, PipeIK } from './kiseru.js';
import { gait } from './gait.js';
import { edge, DS, f3 } from './cloth.js';
import { Sheet, Garment } from './garment.js';
import { Drape, GLSL_GARMENT } from './drape.js';
import { INNER, OUTER } from '../model/hongyeon/skirt.js';
import * as DATA from '../model/hongyeon/hongyeon.js';

const T = Object.fromEntries(['skin', 'hand', 'front', 'back', 'coat', 'shade', 'hair'].map(n => { const t = new THREE.TextureLoader().load(new URL(`../model/hongyeon/${n}.webp`, import.meta.url).href); t.flipY = false; t.colorSpace = n === 'hair' ? THREE.NoColorSpace : THREE.SRGBColorSpace; if (n === 'hair') t.wrapS = THREE.RepeatWrapping; t.anisotropy = n === 'hair' ? 2 : 8; return [n, t]; }));

// 눈은 텍스처에 그려져 있으므로, 눈꺼풀을 셰이더로 덧그려 감는다
// 안치마 주름: uv.x = 2 + 주름의 깊이
export const PLEAT = `{float k=vH.x-2.;if(k>-.01)diffuseColor.rgb*=mix(.50,1.75,smoothstep(.35,1.,k))*(1.-.35*(1.-smoothstep(0.,.10,vH.y)));}`;
// 조명을 거치며 붉게 끓는 살색을 원화의 맑은 색으로 되돌린다
const FAIR = '{vec3 c=outgoingLight;float l=dot(c,vec3(.30,.55,.15)),s=1.-min(c.g,c.b)/max(c.r,.001),k=smoothstep(.50,.72,s);outgoingLight=mix(mix(c,vec3(1.145,.962,.872)*l,.86)*mix(1.,1.88,smoothstep(.02,.20,l)),mix(vec3(l),c,.88),k);outgoingLight*=min(1.,.90/max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b)+.001));}';
// 보는 각도에 따라 눈 그림을 바꾼다: 옆에서는 눈동자가 눈 앞면에 붙고 앞쪽이 열리며, 비스듬히 먼 쪽 눈은 눈꼬리가 안으로 들어온다
const TURN = `{vec2 m=vec2(vR.x/.92-.005,vR.y/.92-.953);float ha=abs(atan(eyeV.x,eyeV.z)),hs=step(.02,vR.z)*(1.-smoothstep(.70,1.20,ha))*mix(smoothstep(.772,.786,m.y),smoothstep(.806,.822,m.y),smoothstep(.010,.017,abs(m.x)));if(hs>0.){m+=vec2(clamp(eyeV.x/max(eyeV.z,.2),-1.6,1.6)*.026-.0018,.0055);diffuseColor.rgb*=mix(vec3(1.),vec3(.76,.62,.65),hs*smoothstep(.12,.55,textureLod(shade,vec2(m.x/.26+.5,(.95-m.y)/.26),0.).r));}}
  diffuseColor.rgb*=mix(vec3(1.),vec3(.75,.60,.585),smoothstep(.93,.95,vD)*step(.0,vR.z)*(1.-smoothstep(1.560,1.575,vR.y))*step(1.48,vR.y)); // 턱 밑면은 목 그늘에 잇는다
  {float r=step(.0045,vR.x),g=r*2.-1.,o=clamp((vR.x-mix(-.0335,.0425,r))/.0225*g,-1.,1.),a=atan(eyeV.x*g,eyeV.z),y=vR.y-1.606;vec2 gx=dFdx(vMapUv),gy=dFdy(vMapUv);
  float d=step(.02,vR.z)*.55*smoothstep(-.60,-.95,a)*cos(o*1.5708)*exp(-pow(y/.017,4.))*.0255*g;if(d!=0.)diffuseColor.rgb=diffuse*textureGrad(map,vMapUv+vec2(d,0.),gx,gy).rgb;
  float e=vE*smoothstep(.74,.79,a);if(e>0.){vec3 R=normalize(vec3(eyeV.z,0.,-eyeV.x)),p=vR-vec3(.0045+g*(.0382-.0060*smoothstep(.75,1.35,a)),1.6066,.0697+.0018*smoothstep(.75,1.35,a)+.0014*smoothstep(1.2,1.55,a));vec2 w=vec2(dot(p,R)/max(.0046,.0099*cos(a-.35)),p.y/.0101);float q=length(w),f=fwidth(q)*.8;
    float sd=smoothstep(.9,1.35,a);vec3 c=mix(mix(vec3(.93,.87,.88),vec3(.50,.30,.35),smoothstep(-.15,.5,w.y)*.8),vec3(.50,.13,.13),sd*smoothstep(1.7,2.9,w.x*g)),i=mix(vec3(.62,.016,.018),vec3(.13,.002,.007),smoothstep(-.5,.7,w.y));i=mix(i,vec3(.95,.20,.12),.38*smoothstep(.1,-.6,w.y)*(1.-smoothstep(0.,.22,abs(q-.64))));i=mix(i,vec3(1.,.42,.24),(.5+.5*sin(atan(w.y,w.x)*26.+3.*sin(atan(w.y,w.x)*5.)))*.11*smoothstep(.40,.55,q));i=mix(i,vec3(.07,.004,.012),smoothstep(.78,.97,q));i*=mix(1.,.30,smoothstep(.05,.60,w.y));c=mix(c,vec3(.10,.012,.02),sd*step(w.x*g,-.6));
    i=mix(vec3(.025,.002,.008),i,smoothstep(.32,.42,q));i=mix(vec3(1.),i,smoothstep(.75,1.15,length((w-vec2(-.20,.24))/vec2(.17,.16))));i=mix(vec3(1.,.72,.62),i,smoothstep(.6,1.2,length((w-vec2(.30,-.33))/.10)));
    diffuseColor.rgb=mix(diffuseColor.rgb,mix(i,c,smoothstep(1.-f,1.+f,q)),e);}
  float n=(1.-vE)*smoothstep(1.0,1.2,a)*step(abs(vR.y-1.6035),.0125)*step(abs(o),.98)*step(.02,vR.z);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.56,.17,.17),n*smoothstep(.62,.72,diffuseColor.b));}`; // 옆에서 아래 눈꺼풀로 번진 흰자는 눈시울 색으로
// 감는 눈: 뜬 눈의 눈구석과 눈꼬리(t = 0, 1)에 매인 선이 내려온다. 쌍꺼풀 선을 덮고 붉은 화장을 이어 칠한다
const LID = `if(lid>.01&&vR.z>.02&&vR.y>1.590&&vR.y<1.640){float g=step(.0045,vR.x)*2.-1.,t=((vR.x-.0045)*g-.0185)/.0393;if(t>-.18&&t<1.36){float q=clamp(t,0.,1.),h=vR.y-CORN-.0066*t,s=4.*q*(1.-q),x=clamp(t-.80,0.,.4),z=.045*x*x,
  up=.0266*pow(q,.7)*pow(1.-q,1.2)+.0012*s+z,k=clamp(t/1.16,0.,1.),lo=-.0200*k*(1.-k),y=mix(up+.0008,lo,lid),b=vR.y-CORN-.0066*t-y,e=smoothstep(-.12,.02,t)*(1.-smoothstep(1.15,1.36,t)),cv=min(up+.0052+.0105*smoothstep(0.,.5,lid)*smoothstep(-.16,.0,t)*(1.-smoothstep(1.05,1.3,t)),.0168);
  vec3 c=mix(vec3(.820,.572,.560),vec3(.55,.045,.05),e*(.50*exp(-pow(max(b,0.)/.0050,2.))*smoothstep(-.1,.7,t)*(1.-smoothstep(.95,1.18,t))+.34*exp(-pow((t-.98)/.10,2.)-pow(b/.0045,2.))));c=mix(c,vec3(.36,.075,.07),.55*exp(-pow((b-.0062*(.55+.45*s))/.00055,2.))*smoothstep(.02,.3,t)*(1.-smoothstep(.75,1.05,t))*smoothstep(.1,.5,lid));
  diffuseColor.rgb=mix(diffuseColor.rgb,c,smoothstep(-.0006-.004*smoothstep(1.02,1.2,t),.0004+.003*smoothstep(1.02,1.2,t),b+.0058*(1.-smoothstep(.0,.07,t))*smoothstep(.1,.5,lid))*(1.-smoothstep(cv-.0018,cv+.0008,h))*smoothstep(-.18,-.12,t)*(1.-smoothstep(1.2,1.36,t)));
  float w=.0017*mix(mix(.25,.36,smoothstep(.8,1.,abs(eyeV.x))),1.,smoothstep(0.,.55,t))*(1.-smoothstep(.92,1.14,t))*smoothstep(-.03,.06,t),n=.0062*mix(smoothstep(.82,.95,t),1.,smoothstep(.6,1.,lid))*smoothstep(.30,.95,t)*(1.-smoothstep(.90,1.0,t)),d=-b/max(n,1e-5),
  ink=max(1.-smoothstep(w*.75,w+.00035,abs(b)),step(0.,d)*step(d,1.)*(1.-smoothstep(.16*(1.-d),.16*(1.-d)+.10,abs(fract(t*8.5+b*170.)-.5))));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.03,.008,.010),ink*smoothstep(.0,.0006,w)*smoothstep(.02,.25,lid));}}`.replaceAll('CORN','1.6034');
// 머릿결: uv.x = 다발 번호 + 너비 방향, uv.y = 뿌리 0에서 끝 1 (+2 안쪽 겹, +6 두피와 틀어 올린 머리)
export const HAIR = `float hs=0.;vec3 hp=vec3(1.);float cpF=0.;{float l=floor(vH.y*.5),t=vH.y-l*2.,cp=step(1.5,l),id=floor(vH.x),u=fract(vH.x),rw=1.-step(.5,abs(id-3.));rw*=1.-cp;float bk=smoothstep(.0,-.05,vR.z),in1=step(.5,l)*step(l,1.5),top=step(l,.5);if(cp>.5&&vR.y<1.606&&abs(vH.x-.5)>.295){cp=0.;in1=1.;t=.6;} // 귀 뒤로 내려온 두피는 속머리와 같은 그늘
  // 붓질로 그린 텍스처(tools/hongyeon/hairtex.py). R 명암, G 가는 선, B 윤기
  vec2 q=mix(vec2(vH.x*.125,t),mix(vec2(vR.z*4.5+vR.y*1.5,.22+abs(vR.x-.0046)*5.),vec2(vH.x*1.1+vR.y*.55,(1.85-vR.y)*3.),step(vR.y,1.735)),cp),gx=dFdx(q),gy=dFdy(q);vec3 h=textureGrad(hTex,q,gx,gy).rgb;
  h.g*=1.-.4*bk*top;float n=mix(h.r,.62,max(max(in1*.45,cp*.78),bk*top*.35));vec3 c=vec3(.72,.61,.51);hp=mix(vec3(.36,.265,.205),vec3(.80,.755,.70),smoothstep(.18,.58,n));hp=mix(hp,vec3(1.03,1.02,1.),smoothstep(.60,.80,n));hp*=mix(1.,.86+.20*fract(id*.618+.3),top*(1.-rw)*(1.-cp));hp=mix(vec3(mix(1.,.90,cp)),hp,mix(1.,.5,in1));hp*=mix(vec3(1.),vec3(.80,.735,.68),cp*smoothstep(1.760,1.670,vR.y));hp=mix(hp,vec3(.26,.18,.14),h.g*mix(.85,.35,in1)); // 그림의 명암은 조명 뒤에 곱한다
  c*=mix(1.,.86,smoothstep(.12,-.02,vR.z)*(1.-bk));c*=mix(mix(.60,.84,bk),1.,mix(smoothstep(0.,.25,t),1.,cp));
  // 가르마 안쪽의 그늘진 뿌리
  c*=mix(1.,.55,cp*smoothstep(.034,.022,abs(vR.x-.0046))*smoothstep(1.715,1.700,vR.y)*smoothstep(.05,.08,vR.z));
  // 윤기는 머리 둘레를 따라 같은 높이에 걸린다: 앞머리 가운데, 정수리 옆, 등에 옅게
  float j=.012*(fract(id*.37)-.5);vec2 g1=vec2(gx.x,dFdx(vR.y)/.075),g2=vec2(gy.x,dFdy(vR.y)/.075);
  float a=(1.660+j-vR.y)/.075,b=(1.745+j-vR.y)/.075,d=(1.60+j*9.-vR.y)/.16,e=(1.30+j*14.-vR.y)/.20;
  #define GL(v,s) (v>0.&&v<1.&&top>.5?textureGrad(hTex,vec2(q.x,clamp(v,.004,.996)),g1*vec2(1.,s),g2*vec2(1.,s)).b:0.)
  hs=top*(1.-rw)*max(max(GL(a,1.)*smoothstep(.0,.06,vR.z),GL(b,1.)*.65),bk*max(GL(d,.47)*.62,GL(e,.37)*.22))*(1.-h.g*.7);
  c*=mix(vec3(1.),vec3(.60,.51,.48),in1);c*=mix(vec3(1.),vec3(.60,.51,.48),max(0.,smoothstep(.05,-.25,dot(vNr.xz,normalize(vR.xz-vec2(.004,-.01))))*top));
  c*=mix(vec3(1.),vec3(.56,.47,.43),top*smoothstep(.25,.55,eyeV.z)*smoothstep(.016,.003,vR.z)*max(smoothstep(.100,.085,abs(vR.x-.0046)),smoothstep(.140,.125,abs(vR.x-.0046))*smoothstep(.75,.35,vNr.x*sign(vR.x)))*smoothstep(1.625,1.59,vR.y));
  c*=mix(1.,.90,smoothstep(.65,1.,t)*(1.-cp));c*=mix(mix(.88,.80,bk),1.05,smoothstep(.28,.58,vn(vec2(atan(vR.x-.004,vR.z+.01)*5.5+vR.y*.6,vR.y*1.4+3.))));{float w=fract(id*.618+.15),m=.70+.18*vn(vec2(id*3.7,t*4.));hp*=mix(vec3(1.),vec3(.60,.52,.46),bk*top*(1.-rw)*(1.-cp)*smoothstep(m,1.,abs(u-.5)*2.)*(.45+.55*w)*smoothstep(.10,.30,t));} // 큰 다발 사이의 그늘. 폭이 흔들리며 끝까지 이어진다
  diffuseColor.rgb=c;cpF=max(cp,in1*.8);}`;
// 해와 하늘의 색이 앞뒤 머리를 회색과 노랑으로 갈라놓지 않게, 밝기만 받고 색은 원화의 회베이지에 묶는다
const ASH = 'if(cpF>.5)outgoingLight=diffuseColor.rgb*(cpF>.9?1.12:.40);{float l=dot(outgoingLight,vec3(.30,.55,.15));outgoingLight=mix(outgoingLight,mix(vec3(1.37,.895,.62),vec3(1.27,.915,.75),smoothstep(.15,.65,l))*l*mix(1.34,.72,smoothstep(.22,.85,l)),.90);outgoingLight=mix(outgoingLight*hp,outgoingLight*1.12+vec3(.13,.12,.105),hs);}';
// 치마는 실시간으로 계산한 천(garment.js)의 곡면을 따라간다. 허리께에서만 몸의 뼈로 이어진다
const DRAPE = GLSL_GARMENT + 'attribute float sk,ct,sl;\n', drape = (out = '') => `if(sk>.01){vec3 P,N;garment(P,N);float k=smoothstep(.95,.90,position.y);transformed=mix(transformed,P,k);objectNormal=normalize(mix(objectNormal,N,k));${out}}`, CLOTH = ['black', 'coat', 'gold'];
const J0 = [[.0948, .858, .0386], [.1049, .472, -.0147], [.1040, .090, -.0414], [.1040, .040, .0586]]; // 원형 자세의 다리: 골반, 무릎, 발목, 발끝

// 앞으로 내린 옆머리: 팔이 들어온 만큼 가슴 안쪽으로 비켜 흐른다. 높이별로 비키는 양을 CPU에서 정해 다발의 굵기는 그대로 둔다
const SN = 9, SY = [1.58, 1.20], SG = [[1.58, .099, .012], [1.50, .099, .012], [1.45, .092, .045], [1.38, .100, .118], [1.31, .110, .172], [1.20, .100, .190]]; // 옆머리가 지나는 길: 높이, 폭, 앞뒤
const SWAY = `attribute float fl;uniform float fs[${SN * 2}];uniform vec3 fm,fz;uniform float fw;uniform vec2 fbk;varying float vB;\n`, sway = `vB=fl<0.&&uv.y>1.99&&uv.y<4.&&position.y<1.60?(position.x<.0046?fbk.x:fbk.y):0.;if(fl<0.)transformed+=fz*fl*(position.x<.0046?fbk.x:fbk.y)*smoothstep(1.64,1.46,position.y)*smoothstep(1.00,1.34,position.y);if(fl>.001){float h=clamp((${f3(SY[0])}-position.y)/${f3(SY[0] - SY[1])},0.,1.)*${f3(SN - 1)},i=min(floor(h),${f3(SN - 2)});int o=position.x<.0046?0:${SN},k=int(i);float u=h-i,a=fs[o+max(k-1,0)],b=fs[o+k],c=fs[o+k+1],d=fs[o+min(k+2,${SN - 1})];float v=(a*(1.-u)*(1.-u)*(1.-u)+b*(3.*u*u*u-6.*u*u+4.)+c*(-3.*u*u*u+3.*u*u+3.*u+1.)+d*u*u*u)/6.;transformed+=fm*(position.x<.0046?v:-v)+fz*v*fw*smoothstep(1.44,1.37,position.y);}`;
// 머리 정점의 갈래: 1 = 몸통에 이어진 앞 옆머리 다발(다발째), 음수 = 어깨 위를 지나는 뒷머리(바깥일수록 크다)
function frontLocks(g, u) {
  const I = g.attributes.skinIndex.array, W = g.attributes.skinWeight.array, P = g.attributes.position, U = g.attributes.uv, T = g.index.array, n = P.count, R = Int32Array.from({ length: n }, (_, i) => i), top = i => { while (R[i] !== i) i = R[i] = R[R[i]]; return i; }, hit = new Uint8Array(n);
  for (let i = 0; i < T.length; i += 3) { const a = top(T[i]); R[top(T[i + 1])] = a; R[top(T[i + 2])] = a; }
  for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) if (I[i * 4 + k] === u && W[i * 4 + k] > 2) hit[top(i)] = 1;
  return Float32Array.from({ length: n }, (_, i) => hit[top(i)] ? 1 : -smooth(.045, .095, abs(P.getX(i) - .0046)) * (U.getY(i) > 1.99 ? .15 : 1)); // 안쪽 면은 남아 볼 옆을 채운다
}
// 겉치마의 바깥면을 시점 쪽으로 살짝 당겨 깊이만 앞세운다: 겹친 안치마가 구멍처럼 뚫고 나오지 않는다
const LIFT = (d, w = 'smoothstep(.0,.3,sk)*step(.5,ct)') => `{float fc=dot(normalize(transformedNormal),normalize(-mvPosition.xyz));vec4 q=mvPosition;q.xyz*=1.-${d}*smoothstep(.0,.25,fc)*${w}/max(-q.z,.2);vec4 g2=projectionMatrix*q;gl_Position.z=g2.z/g2.w*gl_Position.w;}`;
// 겉치마의 금선은 겉치마와 함께 벌어져야 한다: 겉치마 가까이 붙은 금선을 고른다
let nearCoat;
export class Hongyeon extends Hero {
  constructor(parent) { super(parent, loadModel(DATA, 'hongyeon/')); this.mood = .6; this.clips = PIPE_CLIPS; this.ik = new PipeIK(this.J, this.AT.hips.y, this.hipZ); this.bodyR.sp = this.bodyR.sp.filter(s => !s.skirt); this.bodyR.hairBack = -.095; }
  build(scene, AT, J) {
    nearCoat = g => { const P = this.mdl.geometry('coat').attributes.position, Q = g.attributes.position, c = .02, S = new Set(), k = (x, y, z) => x * 73856093 ^ y * 19349663 ^ z * 83492791, f = v => Math.floor(v / c); for (let i = 0; i < P.count; i++) { const x = f(P.getX(i)), y = f(P.getY(i)), z = f(P.getZ(i)); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let d = -1; d < 2; d++) S.add(k(x + a, y + b, z + d)); } return (() => { // 이어진 금선 한 줄은 통째로 한쪽 옷에만 붙인다(중간에 갈리면 막대처럼 늘어난다)
      const n = Q.count, U = Int32Array.from({ length: n }, (_, i) => i), r = i => { while (U[i] !== i) i = U[i] = U[U[i]]; return i; }, I = g.index.array, seen = new Map(); for (let i = 0; i < n; i++) { const q = k(Math.round(Q.getX(i) * 2e4), Math.round(Q.getY(i) * 2e4), Math.round(Q.getZ(i) * 2e4)); if (seen.has(q)) U[r(i)] = r(seen.get(q)); else seen.set(q, i); } for (let i = 0; i < I.length; i += 3) { U[r(I[i])] = r(I[i + 1]); U[r(I[i + 2])] = r(I[i + 1]); }
      const a = new Float32Array(n), c0 = new Map(); for (let i = 0; i < n; i++) { const o = c0.get(r(i)) || [0, 0]; o[0] += S.has(k(f(Q.getX(i)), f(Q.getY(i)), f(Q.getZ(i)))) ? 1 : 0; o[1]++; c0.set(r(i), o); } for (let i = 0; i < n; i++) { const o = c0.get(r(i)); a[i] = o[0] > o[1] * .55 ? 1 : 0; } return a; })(); };
    const U = this.hemU = { hP: { value: 1 }, rimC: { value: new THREE.Color(0xffa070) }, tint: { value: new THREE.Color(1, 1, 1) }, dye: { value: 0 }, lid: { value: 0 }, shade: { value: T.shade }, hTex: { value: T.hair }, eyeV: { value: new THREE.Vector3(0, 0, 1) }, gTex: this.weave().u, fs: { value: new Array(SN * 2).fill(0) }, fm: { value: V(1, 0, 0) }, fz: { value: V(0, 0, 1) }, fw: { value: .3 }, fbk: { value: new THREE.Vector2() } }, B = this.bodyR, sleeveB = new Set(this.mdl.META.bones.flatMap((b, i) => b[0].startsWith('sleeve') ? [i] : [])), skirtB = new Set(this.mdl.META.bones.flatMap((b, i) => b[0].startsWith('skirt') ? [i] : [])), G = n => { const g = this.mdl.geometry(n), I = g.attributes.skinIndex.array, W = g.attributes.skinWeight.array; if (n === 'gold' || n === 'front' || n === 'back') g.setAttribute('sl', new THREE.BufferAttribute(Float32Array.from({ length: I.length / 4 }, (_, i) => { let s = 0; for (let k = 0; k < 4; k++) if (sleeveB.has(I[i * 4 + k])) s += W[i * 4 + k] / 255; return s; }), 1)); if (n === 'hair') { const u = this.mdl.META.bones.findIndex(b => b[0] === 'upper'); g.setAttribute('fl', new THREE.BufferAttribute(frontLocks(g, u), 1)); } const cl = CLOTH.includes(n); if (cl) g.setAttribute('sk', new THREE.BufferAttribute(Float32Array.from({ length: I.length / 4 }, (_, i) => { let s = 0; for (let k = 0; k < 4; k++) if (skirtB.has(I[i * 4 + k])) s += W[i * 4 + k] / 255; return s; }), 1)); if (cl) { g.setAttribute('ct', new THREE.BufferAttribute(n === 'gold' ? nearCoat(g) : new Float32Array(I.length / 4).fill(n === 'coat' ? 1 : 0), 1)); const { sk, ct } = g.attributes; this.lay.bind(g, i => sk.getX(i) > .01 ? ct.getX(i) : -1); } return g; };
    const vR = { uniforms: U, vPars: 'varying vec3 vR;varying vec2 vH;', vBegin: 'vR=position;vH=uv;', fPars: 'varying vec3 vR;varying vec2 vH;uniform float hP,dye,lid;uniform vec3 rimC,tint,eyeV;' };
    // 두 번째 의상은 다홍만 다른 색으로 물들인다. 옷 안쪽은 어두운 안감
    const DYE = '{vec3 c=diffuseColor.rgb;float k=smoothstep(.45,.75,(c.r-max(c.g,c.b))/max(c.r,.001))*dye;diffuseColor.rgb=mix(c,tint*dot(c,vec3(.5,.3,.2))*2.2,k);if(!gl_FrontFacing)diffuseColor.rgb=mix(vec3(.120,.012,.020),tint*.10,dye)*(.72+.5*vn(vec2(vU.x*42.,vU.y*3.)));}', dr = n => ({ ...vR, vPars: vR.vPars + DRAPE, vSkin: drape('transformedNormal=normalize(normalMatrix*objectNormal);vNormal=transformedNormal;'), ...(n === 'coat' ? { vEnd: LIFT('.065') } : n === 'gold' ? { vEnd: LIFT('.069', 'max(smoothstep(.0,.3,sk)*step(.5,ct),smoothstep(.0,.5,sl)*.6)') } : {}) }), silk = (map, n) => toon(0xffffff, { rim: 0, side: DS, shade: '.34,.24,.28', map, ...(n ? dr(n) : { ...vR, vPars: vR.vPars + 'attribute float sl;', vEnd: LIFT('.024', '(smoothstep(.0,.5,sl)-1.4*step(uv.y,.135)*smoothstep(.080,.098,abs(position.x)))') }), fColor: 'if(gl_FrontFacing){vec3 c=diffuseColor.rgb;diffuseColor.rgb=mix(vec3(dot(c,vec3(.4,.4,.2))),c,.86)*vec3(.65,.80,.86);}' + DYE, fOut: 'if(gl_FrontFacing)' + edge(n ? '.018' : '.10') });
    const M = this.M = {
      skin: toon(0xfbebf6, { rim: 0, shade: '.38,.24,.25', map: T.skin, ...vR, vPars: vR.vPars + 'varying float vE,vD;', vBegin: vR.vBegin + 'vD=-normal.y;vE=step(1.5,uv.x);vMapUv.x-=vE*2.;', fPars: vR.fPars + 'varying float vE,vD;uniform sampler2D shade;', fColor: TURN + LID + 'diffuseColor.rgb*=mix(vec3(1.),vec3(.93,.84,.82),smoothstep(.061,.067,abs(vR.x-.0046))*smoothstep(.016,.008,vR.z)*smoothstep(1.50,1.52,vR.y));{vec2 e=vec2((vR.z+.0095)/.0190,(vR.y-1.6085)/.0330);float r=length(e),m=smoothstep(.066,.071,abs(vR.x-.0046))*smoothstep(.0085,.003,vR.z);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.86,.62,.58),m*smoothstep(.70,.40,r)*.8);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.50,.20,.17),m*smoothstep(.065,.02,abs(r-.74))*smoothstep(-.75,-.35,e.y)*.9);}', /* 귓바퀴 안쪽의 선과 그늘. 귀는 머리 그늘 속 */ fOut: FAIR.replace('smoothstep(.50,.72,s)', 'smoothstep(mix(.50,.40,vE*(1.-lid)),mix(.72,.56,vE*(1.-lid)),s)') }), hand: toon(0xfbe6f0, { rim: .05, shade: '.40,.27,.22', map: T.hand, ...vR, fOut: FAIR }),
      front: silk(T.front), back: silk(T.back), coat: silk(T.coat, 'coat'), black: toon(0x29262e, { rim: .05, side: DS, shade: '.10,.09,.14', ...dr('black'), fColor: PLEAT, fOut: edge('.012') }), boot: toon(0x17151a, { rim: .2 }), red: toon(0x8a1c22, { rim: .1 }), leaf: toon(0x8c161e, { rim: .2, side: DS, ...vR, fColor: DYE }),
      hair: toon(0xffffff, { rim: .04, shade: '.42,.31,.20', uniforms: U, vPars: vR.vPars + SWAY + 'varying vec3 vNr;', vSkin: sway, vBegin: vR.vBegin + 'vNr=normal;vH.x*=2.;', fPars: vR.fPars + 'varying float vB;varying vec3 vNr;uniform sampler2D hTex;', fColor: 'if(vB>.02&&dot(vNr.xz,normalize(vR.xz-vec2(.0046,0.)))>-.55)discard;' /* 겉가닥이 어깨 뒤로 넘어가면 안쪽 면은 바깥에서 보이지 않는다 */ + HAIR, fOut: ASH }),
      gold: toon(0xb38a58, { rim: .12, metal: 1 }), trim: toon(0xb38a58, { rim: .12, metal: 1, ...dr('gold') }), lac: toon(0x1a1216, { rim: .6, gloss: 1.5 }), cord: toon(0x8a1a22, { rim: .3 }), blade: new THREE.MeshStandardMaterial(),
    };
    M.skin.emissive.set(0x1c1210); M.hand.emissive.set(0x1c1210);
    for (const n of ['skin', 'hand', 'black', 'front', 'back', 'coat', 'boot', 'hair', 'red', 'leaf', 'gold']) { const o = B.add(G(n), M[n === 'gold' ? 'trim' : n], n !== 'gold', n !== 'gold'); if (n === 'skin') o.receiveShadow = false; if (n === 'skin' || n === 'hair') { o.onBeforeRender = (r, sc, cam) => { J.head.worldToLocal(U.eyeV.value.setFromMatrixPosition(cam.matrixWorld)); U.eyeV.value.y -= .06; U.eyeV.value.z -= .08; U.eyeV.value.normalize(); }; } /* 앞머리 그림자가 얼굴을 덮지 않게 */ if (o.children[0]) o.children[0].material.uniforms.w.value = n === 'skin' ? .0010 : n === 'hair' ? .0009 : n === 'front' || n === 'back' ? .0009 : .0013; if (n === 'hair') { const u = o.children[0].material; u.vertexShader = u.vertexShader.replace(/}\s*$/, 'vec4 g=projectionMatrix*vec4(p.xyz*(1.+.022/max(-p.z,.2)),1.);gl_Position.z=g.z/g.w*gl_Position.w;inr=step(1.99,uv.y);}'); u.vertexShader = 'varying float inr;' + u.vertexShader; u.fragmentShader = 'varying float inr,vB;' + u.fragmentShader.replace(/}\s*$/, 'if(vB>.02)discard;gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.185,.125,.085),step(.5,inr));}'); /* 속머리의 외곽선은 그늘색 */ } /* 겹친 다발 사이가 아니라 큰 윤곽에만 선을 남긴다 */ if (M[n].userData.out) M[n].userData.out.uniforms.col.value = new THREE.Color(...(n === 'hair' ? [.95, 1.0, .62] : n === 'skin' || n === 'hand' ? [.28, .10, .09] : [.05, .02, .025])); }
    { const o = M.skin.userData.out, f = o.vertexShader, i = f.lastIndexOf('}'); o.vertexShader = f.slice(0, i) + '{vec2 e=vec2((abs(position.x-.0045)-.0365)/.0240,(position.y-1.6055)/.0085);if(position.z>.02&&dot(e,e)<1.25){vec4 v=inverse(projectionMatrix)*gl_Position;v/=v.w;v.xyz*=1.+.006/max(-v.z,.2);gl_Position=projectionMatrix*v;}}bk=smoothstep(1.41,1.44,position.y)*smoothstep(.034,.044,abs(position.x-.0046))*smoothstep(.050,.034,position.z);' + f.slice(i); o.vertexShader = 'varying float bk;' + o.vertexShader; o.fragmentShader = 'varying float bk;' + o.fragmentShader.replace(/}\s*$/, 'gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.225,.125,.075),bk);}'); } // 귀 뒤의 선은 머리 그늘색으로. 눈 안쪽의 외곽선은 감은 눈 위로 비치지 않게 뒤로 물린다
    { const o = M.hair.userData.out; Object.assign(o.uniforms, { fs: U.fs, fm: U.fm, fz: U.fz, fw: U.fw, fbk: U.fbk }); o.vertexShader = SWAY + o.vertexShader.replace('#include <skinning_vertex>', '#include <skinning_vertex>\n' + sway); }
    for (const k of ['black', 'coat']) { const o = M[k].userData.out; Object.assign(o.uniforms, U); o.vertexShader = DRAPE + o.vertexShader.replace('#include <skinning_vertex>', '#include <skinning_vertex>\n' + drape()); }
    for (const o of B.meshes) if (M.hair === o.material) { const m = o.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: DS }); m.onBeforeCompile = s => { Object.assign(s.uniforms, { fs: U.fs, fm: U.fm, fz: U.fz, fw: U.fw, fbk: U.fbk }); s.vertexShader = SWAY + s.vertexShader.replace('#include <skinning_vertex>', '#include <skinning_vertex>\n' + sway); }; m.customProgramCacheKey = () => 'sway'; }
    for (const o of B.meshes) if (['black', 'coat'].some(k => M[k] === o.material)) { const m = o.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: DS }); m.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = DRAPE + s.vertexShader.replace('#include <begin_vertex>', 'vec3 objectNormal=normal;\n#include <begin_vertex>').replace('#include <skinning_vertex>', '#include <skinning_vertex>\n' + drape()); }; } // 그림자도 같은 천으로
    for (const k of ['front', 'back']) { const o = M[k].userData.out, f = o.vertexShader, i = f.lastIndexOf('}'); o.vertexShader = f.slice(0, i) + '{vec4 v=inverse(projectionMatrix)*gl_Position;v/=v.w;v.z-=.050;vec4 g2=projectionMatrix*v;gl_Position.z=g2.z/g2.w*gl_Position.w;}' + f.slice(i); } // 겹친 소매 사이로 뒷겹의 외곽선이 비치지 않게 뒤로 물린다
    this.dyn.push(...B.meshes); this.pipe(scene, J);
  }
  pipe(scene, J) { // 장죽: 먹칠한 대, 금 물부리와 대통, 대통 속의 불씨
    const { M } = this, R = this.sword = new THREE.Group(), P = new THREE.Group(), z = g => g.rotateX(PI / 2); R.position.set(.020, -.055, .012); J.wrR.add(R); R.add(P); this.stem = P; P.position.z = .13; /* 대의 뒤쪽을 쥐어 물부리가 몸을 찌르지 않게 */
    mesh(z(lathe([[.0068, -.34], [.0074, .0], [.0070, .60]], 1, 14)), M.lac, P); mesh(z(lathe([[.0022, -.46], [.0048, -.455], [.0052, -.40], [.0086, -.37], [.0090, -.33], [.0068, -.325]], 1, 16)), M.gold, P); mesh(z(lathe([[.0070, .58], [.0100, .585], [.0100, .615], [.0080, .66], [.0086, .71], [.0066, .725]], 1, 16)), M.gold, P); for (const y of [-.10, .14, .36]) mesh(z(lathe([[.0068, y], [.0090, y + .003], [.0090, y + .012], [.0068, y + .015]], 1, 14)), M.gold, P);
    const bowl = this.bowl = new THREE.Group(); bowl.position.set(0, .004, .712); P.add(bowl); mesh(lathe([[.004, -.008], [.012, .0], [.0185, .018], [.0195, .034], [.0165, .035], [.0145, .025], [.001, .022]], 1, 22), M.gold, bowl); this.coal = mesh(new THREE.SphereGeometry(.0138, 12, 8).scale(1, .45, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, .75, .16) }), bowl, [0, .026, 0], false);
    const smoke = ph => patch(new THREE.MeshBasicMaterial({ color: 0xe6dfe6, transparent: true, depthWrite: false, side: DS }), { fColor: `{float e=abs(cos(vU.x*6.2832)),v=vU.y,n=vn(vec2(vU.x*9.+${f3(ph)},v*7.-uTime*.9));float h=vn(vec2(vU.x*5.+${f3(ph)}*2.,v*15.-uTime*1.5));diffuseColor.a=smk*.42*pow(1.-e*e,1.4)*smoothstep(0.,.05,v)*pow(1.-v,1.6)*(.3+.9*n)*smoothstep(.10+v*.45,.45+v*.45,h);}`, fPars: 'uniform float smk;', uniforms: { smk: this.smk ||= { value: 1 } } });
    for (const [x, l, w, t, ph] of [[0, .75, .030, .3, 0], [.004, .55, .020, -.2, 2.1], [-.004, .95, .044, .1, 4.4]]) { const c = new Chain(scene, bowl, [x, .034, 0], 20, l, w, .001, smoke(ph), { dir: [t, 1, 0], stiff: .02, soft: .4, g: -4.2, air: 2.2, wf: u => .12 + 2.3 * u }); c.mesh.castShadow = false; c.mesh.children.forEach(o => o.visible = false); this.chains.push(c); }
    this.chains.push(this.tassel = new Chain(scene, P, [0, -.008, .147], 9, .17, .0034, .0034, M.cord, { stiff: .02, g: 18, air: .7, wf: u => u < .35 ? .4 : u < .45 ? 1.9 : 1.5 + u }));
  }
  living(o, s, dt) { const w = this.keen = gait(o, s, .386, .382), u = s.phase; if (w) { const c = cos(u - .25); o.hips[1] -= c * .12 * w; o.hips[0] += .05 * w; o.spine[0] += .18 * w; o.chest[0] += .13 * w; o.head[0] -= .30 * w; o.chest[1] += c * .22 * w; o.off[1] += (cos(u * 2 - 1.2) * .018 - .012) * w;  for (const q of ['R', 'L']) { const h = o['hp' + q], n = o['kn' + q]; if (h && h[0] < -.35) { const e = (-.35 - h[0]) * .55 * w; h[0] -= e; n[0] += e * 1.1; } } } super.living(o, s, dt); }
  limbs(s, dt) { this.ik.update(s, dt); }
  setArmed() { this.armed = true; } // 손은 쥔 모양 그대로 조각되어 있다(tools/hongyeon/hand.py)
  setGear(w, a) { const u = this.hemU; u.rimC.value.set(w.mid).lerp(new THREE.Color(1, 1, 1), .25); u.dye.value = a.tint ? 1 : 0; u.tint.value.set(a.tint ?? 0xffffff); this.coal.material.color.set(w.mid).multiplyScalar(2.4); }
  update(dt, s) { // 소매가 몸통과 허벅지를 파고들지 않게
    const C = this.bodyR.sleeveCaps ||= [.175, .135, .135].map(r => ({ a: V(), b: V(), r })), J = this.J; J.hips.getWorldPosition(C[0].a); J.upper.getWorldPosition(C[0].b); ['R', 'L'].forEach((q, i) => { J['hp' + q].getWorldPosition(C[i + 1].a); J['kn' + q].getWorldPosition(C[i + 1].b); });
    { const h = this.bodyR.hairCaps ||= [this.caps.torso, ...[0, 1].map(() => ({ a: V(), b: V(), r: .052 }))]; ['R', 'L'].forEach((q, i) => { const c = h[i + 1]; J['el' + q].getWorldPosition(c.b); J['sh' + q].getWorldPosition(c.a).lerp(c.b, .4); }); } // 머리카락은 위팔을 뚫지 않고 비켜 흐른다
    const A = this.bodyR.armAxis ||= { L: V(), R: V() }, e = this.elP ||= V(); for (const q of ['L', 'R']) { J['wr' + q].getWorldPosition(A[q]).sub(J['el' + q].getWorldPosition(e)).normalize(); }
    this.smk.value = damp(this.smk.value, s.clip ? 0 : 1 - .6 * smooth(1, 5, s.speed), s.clip ? 16 : 3, dt);
    super.update(dt, s); this.cloth(dt, s); this.part(dt); this.slip(dt, s);
  }
  part(dt) { // 옆머리를 위팔 밖으로 비키게 할 양
    const J = this.J, U = this.hemU, sk = this.bodyR.skeleton, m = U.fm.value, q = this.pq ||= { a: V(), b: V(), p: V(), h: V(), w: V(), A: new THREE.Matrix4(), B: new THREE.Matrix4(), i: ['head', 'upper'].map(n => sk.bones.indexOf(J[n])), r: Array.from({ length: SN }, () => V()), L: Array.from({ length: SN * 2 }, () => V()) };
    J.head.updateWorldMatrix(true, false); q.A.multiplyMatrices(J.head.matrixWorld, sk.boneInverses[q.i[0]]); q.B.multiplyMatrices(J.upper.matrixWorld, sk.boneInverses[q.i[1]]); m.setFromMatrixColumn(J.upper.matrixWorld, 0).normalize(); U.fz.value.setFromMatrixColumn(J.upper.matrixWorld, 2).normalize();
    ['R', 'L'].forEach((k, c) => {
      const sg = c ? 1 : -1, s = [], R = .12, ax = c ? 'y' : 'x'; J['sh' + k].getWorldPosition(q.a); J['el' + k].getWorldPosition(q.b).sub(q.a); const L2 = q.b.lengthSq(); const l = Math.sqrt(L2), f = q.b.dot(U.fz.value) / l, up = q.b.dot(q.w.setFromMatrixColumn(J.upper.matrixWorld, 1)) / l, bk = .10 * max(smooth(.70, .95, f), .60 * smooth(.15, .55, f) * smooth(-.42, -.15, up), .60 * smooth(.62, .80, sg * q.b.dot(m) / l) * smooth(-.75, -.45, f)); U.fbk.value[ax] = damp(U.fbk.value[ax], bk, bk > U.fbk.value[ax] ? 14 : 5, dt); // 팔을 앞으로 뻗거나 비스듬히 들거나 옆으로 벌리면 뒷가닥은 어깨 뒤로 넘어간다
      for (let i = 0; i < SN; i++) {
        const y = SY[0] + (SY[1] - SY[0]) * i / (SN - 1); let j = 0; while (j < SG.length - 2 && y < SG[j + 1][0]) j++; const A = SG[j], B = SG[j + 1], t = (A[0] - y) / (A[0] - B[0]), x = A[1] + (B[1] - A[1]) * t, a = smooth(1.383, 1.512, y);
        q.p.set(.0046 + sg * (x + .028), y, A[2] + (B[2] - A[2]) * t); q.h.copy(q.p).applyMatrix4(q.A); q.p.applyMatrix4(q.B).lerp(q.h, a); q.r[i].copy(q.p); let v = 0, o = 0;
        for (let n = 0; n < 4; n++) { q.w.copy(q.p).addScaledVector(m, -sg * v).sub(q.a); const u = clamp(q.w.dot(q.b) / L2, 0, 1); o = smooth(.02, .30, u); q.w.addScaledVector(q.b, -u); const d = -sg * q.w.dot(m), e = q.w.lengthSq() - d * d; if (e < R * R) v = max(0, v + Math.sqrt(R * R - e) - d); }
        s.push(min(v, x - .02) * o); // 어깨 관절 가까이는 옷이 이미 피해 놓았다
      }
      const e = s.map((_, i) => max(...s.map((v, j) => i >= j ? v : v * smooth(-.5, max(j, 4), i)))); // 귀 밑에서 끝까지 한 번에 완만하게 휜다
      for (let i = 0; i < SN; i++) { const f = U.fs.value; f[c * SN + i] = damp(f[c * SN + i], e[i], 18, dt); q.L[c * SN + i].copy(q.r[i]).addScaledVector(m, -sg * f[c * SN + i]); }
    });
  }
  slip(dt, s) { // 물부리가 옆머리나 목에 닿을 때면 쥔 손을 물부리 쪽으로 미끄러뜨려 장죽을 그만큼 내보낸다
    const P = this.stem, { L, a, b, w, h } = this.pq, m = this.ik.c?.m[0] || 0; let k = 0;
    if (s.clip && m < .5) { // 입에 물 때는 그대로
      const R = this.sword; R.updateWorldMatrix(true, false); this.J.neck.getWorldPosition(h); const near = (A, B, r) => { b.subVectors(B, A); w.subVectors(a, A); return w.addScaledVector(b, -clamp(w.dot(b) / b.lengthSq())).lengthSq() < r * r; }, hd = this.hdP ||= V(); this.J.head.localToWorld(hd.set(0, .10, .02));
      for (let z = -.33; z < -.17 && k < .18; z += .01) { a.set(0, 0, z).applyMatrix4(R.matrixWorld); let hit = near(h, hd, .125); for (let c = 0; c < 2 && !hit; c++) for (let i = 0; i < SN - 1 && !hit; i++) hit = near(L[c * SN + i], L[c * SN + i + 1], .085); if (hit) k = z + .33 + .025; }
    }
    P.position.z = damp(P.position.z, .13 + min(k, .18) * (1 - m), k ? 20 : 7, dt);
  }
  weave() { // 천 두 장과, 옷을 얹을 곡면
    const S = ([R, C, b], w, o) => new Sheet(Float32Array.from(new Int16Array(Uint8Array.from(atob(b), c => c.charCodeAt(0)).buffer), v => v / 16000), R, C, w, o); this.garm = new Garment(S(INNER, true, { fold: .25 }), S(OUTER, false, { shape: 130, damp: 6, vmax: 4, be: .35, sh: .4, pl: 1.15, fold: .5 })); return this.lay = new Drape(this.garm);
  }
  legCaps(f) { // f(다리, 0 골반 1 무릎 2 발목 3 발끝) → [x, y, z]
    const o = []; for (const q of [0, 1]) { const [a, b, c, d] = [0, 1, 2, 3].map(k => f(q, k)); o.push([...a, ...b, .070, .070], [...b, ...c, .070, .044], [...c, ...d.map((v, i) => v + (v - c[i]) * .5), .045, .036]); } return o;
  }
  cloth(dt, s) { // 골반에 매달린 치마를 한 프레임 계산한다
    const G = this.garm, J = this.J, B = this.bodyR, sk = B.skeleton, M = this.hM ||= new THREE.Matrix4(), hi = this.hI ??= sk.bones.indexOf(J.hips), v = this.hV ||= V(); M.multiplyMatrices(J.hips.matrixWorld, sk.boneInverses[hi]); const h = M.elements, T = (x, y, z) => [0, 1, 2].map(k => h[k] * x + h[4 + k] * y + h[8 + k] * z + h[12 + k]), w = o => { o.getWorldPosition(v); return [v.x, v.y, v.z]; };
    const caps = this.legCaps((q, k) => { const n = 'RL'[q]; return k === 3 ? (J['an' + n].localToWorld(v.set(0, -.05, .1)), [v.x, v.y, v.z]) : w(J[['hp', 'kn', 'an'][k] + n]); }), pel = [...T(-.055, .88, .02), ...T(.055, .88, .02), .105, .105]; caps.push(pel);
    const yaw = Math.atan2(h[8], h[10]), c = cos(yaw), n = sin(yaw), O = T(0, .94, .03), U = [c, 0, -n, 0, 0, 1, 0, 0, n, 0, c, 0, O[0] - n * .03, O[1] - .94, O[2] - c * .03, 1], fl = s.floor ?? -9, pose = () => { G.a.pose(h, U); G.b.pose(h, U); }, p = this.hP0;
    if (!p || Math.hypot(h[12] - p[0], h[14] - p[2]) > 3) { G.reset(); const r = this.legCaps((q, k) => T(J0[k][0] * (q ? 1 : -1), J0[k][1], J0[k][2])); r.push(pel); for (let i = 0; i <= 40; i++) { pose(); G.step(1 / 60, r.map((a, j) => a.map((x, k) => x + (caps[j][k] - x) * min(1, i / 28))), fl); } } // 처음이나 순간이동 뒤에는 원형 자세에서 천천히 다리를 옮겨 놓는다
    else { let a = yaw - p[3]; a = Math.atan2(sin(a), cos(a)); G.carry((h[12] - p[0]) * .75, fl - p[4] + min(0, h[13] - p[1] - fl + p[4]) * .6, (h[14] - p[2]) * .75); G.turn(h[12], h[14], a * .82); pose(); G.step(min(dt, .05), caps, fl); }
    this.torn = G.crossed(caps) ? (this.torn || 0) + 1 : 0; if (this.torn > 8) { this.torn = 0; this.hP0 = null; this.mends = (this.mends || 0) + 1; return this.lay.pack(); } // 그래도 다리가 새어 나와 있으면 치마를 다시 입힌다
    this.hP0 = [h[12], h[13], h[14], yaw, fl]; this.lay.pack();
  }
  express(dt, s) { // 눈 깜빡임, 맞거나 쓰러지면 감는다
    this.blink -= dt; if (this.blink < -.17) this.blink = 2 + Math.random() * 3.4; const u = this.hemU.lid, b = this.blink; u.value = s.mode === 'dead' ? damp(u.value, 1, 8, dt) : s.mode === 'hurt' ? damp(u.value, .7, 20, dt) : b < 0 ? sin(clamp(-b / .17) * PI) : damp(u.value, 0, 20, dt);
  }
  skinCloth() { }
  bladePoints(a, b) { this.stem.localToWorld(a.set(0, 0, .45)); this.stem.localToWorld(b.set(0, 0, .73)); }
}
