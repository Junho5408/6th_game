// 벽하: 은발에 청록 롱코트를 걸친 호위무사. 얼굴·몸은 model/byeokha, 머리카락과 의상은 여기서 만든다
import * as THREE from 'three';
import * as DATA from '../model/byeokha/byeokha.js';
import { V, sin, cos, PI, max, min, abs, pow, lerp, smooth, toon, mesh, lathe, Sweep, sweepGeo, merge } from './util.js';
import { band } from './look.js';
import { loadModel, surfaceOf } from './body.js';
import { Hero, Chain, Skirt, swordMeshes } from './hero.js';
import { TCLIPS } from './beat.js';

const loader = new THREE.TextureLoader(), tex = n => { const t = loader.load(new URL(`../model/${n}.webp`, import.meta.url).href); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const DS = THREE.DoubleSide, f3 = x => x.toFixed(3);

/* ---------- 재질: 빛을 받는 방식 자체를 다르게 해서 가죽·모직·비단·금속을 구분한다 ---------- */
const LIGHT = `vec3 Nn=normalize(normal),Vv=normalize(vViewPosition),Ld=vec3(.2,.8,.55);
#if NUM_DIR_LIGHTS>0
Ld=directionalLights[0].direction;
#endif
vec3 Hh=normalize(Vv+Ld);float shd=clamp(dot(reflectedLight.directDiffuse,vec3(.33))/(dot(diffuseColor.rgb,vec3(.33))*.75+.002),0.,1.);`;
// 가죽: 잔주름이 하이라이트를 흐트러뜨리고, 하늘빛이 넓게 비친다
const leatherC = uv => `{vec2 g=${uv};float n=vn(g*170.)*.5+vn(g*60.)*.5;diffuseColor.rgb*=.8+n*.4;}`;
const leatherO = (uv, k = 1) => `{${LIGHT}vec2 g=${uv};float fw=1.-smoothstep(.002,.006,fwidth(g.x)+fwidth(g.y));vec3 b=(vec3(vn(g*240.),vn(g*240.+31.),.5)-.5)*.16*fw+(vec3(vn(g*vec2(22.,34.)),vn(g*vec2(30.,18.)+7.),.5)-.5)*.2;vec3 n=normalize(Nn+b);float d=max(dot(n,Hh),0.);vec3 R=reflect(-Vv,n);
  outgoingLight+=(vec3(.75,.8,.82)*pow(d,60.)*.55*shd+vec3(.3,.34,.38)*pow(d,9.)*.2+vec3(.12,.17,.19)*smoothstep(.0,1.,R.y)*.5+vec3(.14,.13,.16)*smoothstep(.55,.95,1.-abs(dot(n,Vv)))*.7)*${k.toFixed(2)};}`;
// 모직: 사선 짜임, 빛나지 않고 가장자리에 잔털이 뜬다
const wool = uv => `{vec2 g=${uv}*300.;float a=1.-smoothstep(.12,.5,max(fwidth(g.x),fwidth(g.y)));diffuseColor.rgb*=1.+(abs(fract((g.x+g.y)*.5)-.5)*2.-.5)*.32*a+(vn(${uv}*28.)-.5)*.18;}`;
const woolO = `{${LIGHT}float f=1.-abs(dot(Nn,Vv));outgoingLight+=(diffuseColor.rgb*.9+vec3(.02,.03,.032))*pow(f,2.2)*.55;}`;
const fold = (e, k) => `{float q=${e};diffuseColor.rgb*=1.-${k}*smoothstep(.45,.62,q)+${k}*.6*smoothstep(.4,.22,q);}`;
// 비단: 좁고 부드러운 띠 모양 광택
const silkO = k => `{${LIGHT}float s=pow(clamp(1.-abs(dot(Nn,Hh)-.86)*3.4,0.,1.),2.);outgoingLight+=diffuseColor.rgb*s*${k};}`;
// 얇은 역광: 싸울 때 무기 색으로 물든다
const edge = k => `{vec3 N=normalize(normal),E=normalize(vViewPosition);float f=1.-clamp(dot(N,E),0.,1.);
#if NUM_DIR_LIGHTS>0
float l=smoothstep(-.35,.5,dot(N,directionalLights[0].direction));
#else
float l=1.;
#endif
outgoingLight+=mix(vec3(1.,.88,.76),rimC,.2+.8*hP)*smoothstep(.68,.8,f)*(.05+l*(.24+.4*hP))*${k};}`;

function cut(geo, drop) { const p = geo.attributes.position, a = geo.index.array, out = [], d = i => drop(p.getX(i), p.getY(i), p.getZ(i)); for (let i = 0; i < a.length; i += 3) if (!(d(a[i]) && d(a[i + 1]) && d(a[i + 2]))) out.push(a[i], a[i + 1], a[i + 2]); geo.setIndex(out); return geo; }

/* ---------- 부츠 ---------- */
const BOOT = [[0, -.07, .158, .032], [.012, -.079, .176, .039], [.026, -.082, .176, .042], [.04, -.08, .15, .042], [.056, -.077, .11, .04], [.076, -.073, .068, .038], [.1, -.069, .032, .0355], [.125, -.065, .015, .032], [.15, -.061, .006, .0295]];
function bootGeo(AT, side) {
  const cy = new THREE.CatmullRomCurve3(BOOT.map(b => V(b[1], b[2], b[3]))), R = 30, S = 36, pos = [], uv = [], idx = [], a = AT.anL;
  const at = v => { const i = min(v * (BOOT.length - 1), BOOT.length - 1.001), k = i | 0; return [lerp(BOOT[k][0], BOOT[k + 1][0], i - k), cy.getPoint(v)]; };
  for (let r = -1; r <= R; r++) for (let j = 0; j <= S; j++) {
    const v = max(r, 0) / R, [y, q] = at(v), t = j / S * PI * 2, s = .5 - .5 * cos(t), lw = 1 - smooth(.03, .09, y), z = lerp(q.x, q.y, s), arch = lw * (1 - smooth(0, .02, y)) * smooth(.22, .34, s) * (1 - smooth(.5, .62, s));
    const x = r < 0 ? 0 : q.z * Math.sign(sin(t)) * pow(abs(sin(t)), .8) * (1 - .55 * lw * smooth(.6, 1, s)) + .006 * lw * smooth(.3, .9, s);
    pos.push((.052 - a.x + x) * side, y + .014 * arch + .012 * lw * pow(smooth(.72, 1, s), 1.6) - a.y, z - a.z); uv.push(s, v); if (r < R && j < S) { const k = (r + 1) * (S + 1) + j, n = k + S + 1; side > 0 ? idx.push(k, n, k + 1, k + 1, n, n + 1) : idx.push(k, k + 1, n, k + 1, n + 1, n); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

/* ---------- 머리카락: 가마에서 두상을 타고 흘러내리는 다발들 (머리 관절 기준) ---------- */
const SK = V(0, .078, .002), RX = .099, RY = .138, RZ = .108;
// az: 방향(0=앞, +=왼쪽), y1: 끝 높이, w: 폭, o: {off 두께층, curl 안으로 말림, sweep 옆으로 쓸림, th0 시작, eq 두상을 벗어나는 각}
function clump(az, y1, w, o = {}) {
  const { off = .012, curl = .02, sweep = 0, th0 = .12, eq = 1.35, t = .009, n = 26, a0 = az, flare = 0, tip = .75 } = o, pts = [], ref = [], N = 9, on = (th, a, r) => V(SK.x + (RX + r) * sin(th) * sin(a), SK.y + (RY + r) * cos(th), SK.z + (RZ + r) * sin(th) * cos(a));
  for (let i = 0; i <= N; i++) { const k = i / N, th = lerp(th0, eq, k); pts.push(on(th, lerp(a0, az, smooth(0, .7, k)), off * (.72 + .28 * smooth(0, .35, k)))); }
  const e = pts.at(-1).clone(), out = V(sin(az), 0, cos(az)), tan = V(cos(az), 0, -sin(az)), L = e.y - y1;
  for (let i = 1; i <= 7; i++) { const k = i / 7; pts.push(e.clone().addScaledVector(out, flare * sin(k * PI * .7) - curl * pow(k, 2.2)).addScaledVector(tan, sweep * pow(k, 1.4)).setY(e.y - L * k)); }
  const c = new THREE.CatmullRomCurve3(pts), P = c.getSpacedPoints(n - 1); for (const p of P) ref.push(V((p.x - SK.x) / RX ** 2, max((p.y - SK.y) / RY ** 2, 0), (p.z - SK.z) / RZ ** 2).normalize());
  return new Sweep(n, 8).fill(P, u => w * (.3 + .7 * smooth(0, .4, u)) * pow(max(1 - pow(u, 2.6), 0), tip) + .0007, u => t * (.35 + .65 * smooth(0, .4, u)) * pow(max(1 - u * u, 0), .6) + .0006, i => ref[i]).geo;
}
function hairGeo() {
  const L = [], add = (...a) => L.push(clump(...a));
  for (let i = 0; i < 12; i++) { const a = 1.2 + i / 11 * (PI * 2 - 2.4), b = abs(a - PI); add(a, -.075 - .012 * cos(b) + (i % 2) * .008, .031, { off: .006, curl: .034, flare: .012, t: .012, a0: a, th0: .1 }); } // 안쪽: 목덜미로 말려드는 단발
  for (let i = 0; i < 11; i++) { const a = 1.32 + i / 10 * (PI * 2 - 2.64); add(a, -.045 + (i % 3) * .011, .034, { off: .017, curl: .028, flare: .012, t: .011, a0: a, th0: .06, sweep: (i % 2 ? .008 : -.006) }); }
  for (const [a, y, w, s] of [[2.2, .01, .022, .012], [2.75, .0, .024, -.01], [3.3, .005, .026, .012], [3.95, .012, .022, -.012]]) add(a, y, w, { off: .024, curl: .016, flare: .008, t: .008, th0: .16, sweep: s });
  // 가르마(왼쪽 앞)에서 쓸어 넘긴 앞머리: 넓은 다발 위에 가는 다발을 겹친다
  const part = .5, bang = (a, y, w, o = {}) => add(a, y, w, { off: .0165, curl: -.001, a0: part, th0: .14, eq: 1.08, t: .0075, n: 32, tip: .95, ...o });
  for (const [a, y, w, sw, of] of [[-1.12, -.004, .022, -.012, .0195], [-.93, .022, .021, -.018, .0205], [-.72, .044, .022, -.022, .0205], [-.5, .058, .022, -.026, .02], [-.29, .068, .021, -.03, .0192], [-.08, .074, .02, -.034, .0182], [.12, .08, .018, -.034, .0172], [.3, .088, .014, -.03, .016], [.56, .078, .017, .016, .0172], [.74, .055, .02, .02, .0185], [.94, .026, .021, .018, .0197], [1.13, -.002, .022, .01, .0195]]) bang(a, y, w, { sweep: sw, off: of });
  for (const [a, y, w, sw] of [[-.62, .046, .008, -.032], [-.36, .06, .009, -.036], [-.16, .066, .0075, -.042], [.05, .072, .007, -.04], [.64, .064, .0075, .03], [.84, .038, .008, .026], [-.84, .03, .0085, -.026]]) bang(a, y, w, { sweep: sw, off: .0245, t: .005 });
  for (const s of [-1, 1]) for (const [a, y, w, sw] of [[1.3, -.128, .0145, -.012], [1.42, -.09, .018, .006], [1.2, -.06, .009, -.018], [1.5, -.055, .014, .014]]) add(a * s, y, w, { off: .0165, curl: .026, flare: .016, t: .0085, th0: .22, sweep: sw * s, a0: s > 0 ? part : -.3, n: 32 }); // 뺨 옆머리
  for (const [a, y, w, sw] of [[2.4, .0, .004, .012], [3.6, .012, .004, -.014], [-1.7, -.05, .004, -.01], [1.75, -.04, .004, .01], [2.95, .02, .0035, .012]]) add(a, y, w, { off: .0235, curl: -.004, flare: .008, t: .003, th0: .35, a0: a, sweep: sw }); // 잔머리
  const g = merge(L); g.deleteAttribute('color'); return g;
}

export class Byeokha extends Hero {
  constructor(parent) { super(parent, loadModel(DATA, 'byeokha/')); this.clips = TCLIPS; this.mood = 1; }
  stand(t, br) { // 한 손은 칼집에, 체중은 뒷다리에
    return { hips: [0, .16, .05], spine: [-.03, -.06, -.05], chest: [-.02 + br * .02, -.07, -.02], head: [.0 + sin(t * .6) * .025, -.02 + sin(t * .37) * .16, .035], shR: [.1, 0, -.2 - br * .01], elR: [-.22, 0, .06], shL: [.32, 0, .36], elL: [-.62, 0, -.2], wrL: [.1, 0, .1], hpR: [-.08, -.24, -.08], knR: [.12, 0, 0], anR: [-.03, 0, 0], hpL: [.02, .1, -.03], off: [0, -.004 + br * .005, 0] };
  }
  build(scene, AT, J) {
    const U = this.hemU = { hP: { value: 1 }, rimC: { value: new THREE.Color(0x5fe0b8) }, tr: { value: new THREE.Color() }, lin: { value: new THREE.Color() }, inC: { value: new THREE.Color() }, lea: { value: new THREE.Color() } };
    const pars = 'uniform float hP;uniform vec3 rimC,tr,lin,inC,lea;', W = this.W = AT.hips.y + .105, N = AT.neck.y, KN = AT.knL.y, r3 = { vPars: 'varying vec3 vR;', vBegin: 'vR=position;', fPars: pars + 'varying vec3 vR;' }, SH = '.02,.035,.06';
    const mk = (c, o) => toon(c, { rim: 0, shade: SH, uniforms: U, fPars: pars, ...o, fOut: (o.fOut || '') + edge(o.edge ?? '1.') });
    // 코트 앞섶: 목에서 넓게, 허리에서 좁게 벌어진다
    const OPEN = `float ya=vR.y-${f3(N)};float lim=mix(.06,.078,smoothstep(-.36,-.22,ya));lim=mix(lim,.062,smoothstep(-.16,-.03,ya));`;
    const lR = 'vec2(vR.x+vR.z*.7,vR.y+vR.z*.2)', lU = 'vec2(vU.x*.35,vU.y*.3)';
    const M = this.M = {
      face: mk(0xf3e4df, { ...r3, fColor: `{vec3 q=vR-vec3(0.,${f3(AT.head.y)},0.);float b=smoothstep(.066,.092,q.y+.012*sin(q.x*40.))*step(.03,vR.z);float sd=smoothstep(.052,.088,abs(q.x));float ch=smoothstep(-.012,-.045,q.y);diffuseColor.rgb*=mix(vec3(1.),vec3(.76,.6,.62),clamp(b*.75+sd*.5+ch*.45,0.,1.));float ns=smoothstep(.007,.0,length((q.xy-vec2(-.005,.014))*vec2(1.,.6)));diffuseColor.rgb*=1.-vec3(.1,.2,.2)*ns;}`, map: tex('byeokha/face'), shade: '.3,.15,.15', edge: '.3' }), skin: mk(0xfff1ea, { ...r3, fColor: `if(vR.y<${f3(N + .024)})diffuseColor.rgb=inC;`, map: tex('body'), shade: '.3,.15,.15', edge: '.4' }),
      glove: mk(0x111111, { ...r3, fColor: 'diffuseColor.rgb=lea;' + leatherC(lR), fOut: leatherO(lR) }),
      hair: mk(0x858b9c, { side: DS, shade: '.05,.07,.16', edge: '.8', ...r3, fColor: `{float a=1.-smoothstep(.15,.6,fwidth(vU.x*60.));float s=vn(vec2(vU.x*9.,vU.y*1.1))*.65+vn(vec2(vU.x*60.,vU.y*2.))*.35*a+.175*(1.-a);diffuseColor.rgb*=.58+.7*s;float d=smoothstep(.02,-.13,vR.y);diffuseColor.rgb=mix(diffuseColor.rgb,lin*1.1+vec3(.12,.17,.17),d*.55);}`,
        fOut: `{${LIGHT}float j=vn(vec2(vU.x*34.,vR.x*20.))*.6+vn(vec2(vU.x*90.,3.))*.4;float d=dot(Nn,normalize(Vv+vec3(0.,.75,0.)))+(j-.5)*.13;float ring=smoothstep(.9,.97,d)*(1.-smoothstep(.985,1.03,d));outgoingLight+=vec3(.5,.53,.58)*ring*(.25+.75*shd)*.75;outgoingLight+=vec3(.16,.2,.22)*smoothstep(.72,.9,d)*.35;}` }),
      // 몸판: 상아색 비단 블라우스 + 검은 가죽 코르셋
      robe: mk(0x111111, { ...r3, fColor: `{float y=vR.y-${f3(W)},a=atan(vR.x,vR.z-.01);if(vR.y>${f3(N + .002)}&&abs(vR.x)<.07)discard;float top=.098+.022*cos(a*2.)-.02*exp(-a*a*22.);
        if(y<top&&y>-.075){diffuseColor.rgb=lea*1.15;${leatherC(lR)}float sm=min(abs(abs(a)-.52),min(abs(abs(a)-1.05),abs(abs(a)-1.75)));float px=fwidth(a)*1.2;diffuseColor.rgb*=1.-.6*(1.-smoothstep(.006,.012+px,sm));float st=step(.5,fract(vR.y*170.))*(1.-smoothstep(.004,.008,abs(sm-.035)));diffuseColor.rgb+=tr*.35*st;if(y>top-.007)diffuseColor.rgb=tr*.75;}
        else if(y<=-.075){diffuseColor.rgb=lea;${leatherC(lR)}}
        else{diffuseColor.rgb=inC;${fold('vn(vec2(a*11.+vR.y*4.,vR.y*6.))*.62', '.13')}float pl=abs(abs(a)-.3);if(vR.z>0.)diffuseColor.rgb*=1.-.3*(1.-smoothstep(.0,.012,pl))-.18*(1.-smoothstep(.0,.01,abs(abs(a)-.19)));}}`,
        fOut: `{float y=vR.y-${f3(W)},a=atan(vR.x,vR.z-.01),top=.098+.022*cos(a*2.)-.02*exp(-a*a*22.);if(y<top-.007)${leatherO(lR)}else ${silkO('.55')}}` }),
      // 바지(가죽) → 무릎 아래 부츠
      legs: mk(0x111111, { ...r3, fColor: `{float a=atan(vR.x-sign(vR.x)*.085,vR.z);float b=step(vR.y,${f3(KN - .05)});diffuseColor.rgb=lea*mix(1.,.72,b);${leatherC(lR)}float so=sign(vR.x)*a;float s1=abs(so-1.55-.25*sin(vR.y*5.));diffuseColor.rgb*=1.-.55*(1.-smoothstep(.02,.05,s1))*(1.-b);float k=smoothstep(.035,.0,abs(abs(vR.y-${f3(KN + .02)})-.052))*step(abs(so),1.2);diffuseColor.rgb*=1.-.3*k;float g=(1.-smoothstep(.012,.02,abs(so-1.3)))*b;diffuseColor.rgb=mix(diffuseColor.rgb,tr*.55,g);}`, fOut: `{float b=step(vR.y,${f3(KN - .05)});${leatherO(lR, 1)}outgoingLight*=1.+b*.12;}` }),
      coat: mk(0x222222, { side: DS, ...r3, fColor: `{${OPEN}if(vR.z>0.&&abs(vR.x)<lim)discard;if(vR.y>${f3(N - .004)}&&abs(vR.x)<.075)discard;if(!gl_FrontFacing)diffuseColor.rgb=lin;else{${wool('vec2(vR.x+vR.z,vR.y)')}float x=abs(vR.x);${fold(`vn(vec2(x*30.+vR.y*20.,vR.z*9.+vR.y*6.))*(.45+.35*smoothstep(${f3(AT.elL.x - .1)},${f3(AT.elL.x)},x)*smoothstep(${f3(AT.elL.x + .12)},${f3(AT.elL.x + .02)},x))`, '.3')}
        float ap=abs(x-${f3(AT.shL.x + .004)}-.03*(vR.y-${f3(AT.shL.y)}));diffuseColor.rgb*=1.-.5*(1.-smoothstep(.001,.003,ap))*step(${f3(AT.shL.y - .1)},vR.y);float bs=abs(abs(atan(vR.x,-vR.z))-.55-.5*smoothstep(-.35,-.02,ya));if(vR.z<0.&&x<.17)diffuseColor.rgb*=1.-.4*(1.-smoothstep(.006,.014,bs));}}`, fOut: `if(gl_FrontFacing)${woolO}else ${silkO('.7')}` }),
      tail: mk(0x222222, { side: DS, fColor: `{float e=min(min(vU.x,1.-vU.x)*.55,(1.-vU.y)*.72);if(gl_FrontFacing){${wool('vU*vec2(.5,.7)')}${fold('vn(vec2(vU.x*9.,vU.y*1.6+2.))*.72', '.34')}float p=step(.012,e)*step(e,.0165)+step(.021,e)*step(e,.0228);diffuseColor.rgb=mix(diffuseColor.rgb,tr*.8,min(p,1.));
        vec2 q=vec2(vU.x*7.,(1.-vU.y)*9.);float v=abs(sin(q.x*3.1416+sin(q.y*2.2)*.9))*step(.0228,e);float vine=(1.-smoothstep(.04,.1,abs(v-.5)))*smoothstep(.24,.06,1.-vU.y)*step(.0228,e);diffuseColor.rgb=mix(diffuseColor.rgb,tr*.7,vine*.55);}else{diffuseColor.rgb=lin*.55;${fold('vn(vec2(vU.x*8.,vU.y*1.4))*.8', '.3')}if(e<.02)diffuseColor.rgb*=.45;}}`, fOut: `if(gl_FrontFacing)${woolO}else ${silkO('.8')}outgoingLight+=rimC*hP*.55*smoothstep(.8,1.,vU.y+(fb(vec2(vU.x*9.,vU.y*4.-uTime*.6))-.5)*.3);`, edge: '.3' }),
      satin: mk(0x111111, { side: DS, fColor: 'diffuseColor.rgb=lin*.9;' + fold('vn(vec2(vU.y*14.,vU.x*3.))*.7', '.16'), fOut: silkO('.9') }), wool: mk(0x222222, { side: DS, fColor: wool('vU*vec2(.08,.7)'), fOut: woolO }),
      blouse: mk(0x222222, { side: DS, fColor: 'diffuseColor.rgb=inC;' + fold('vn(vec2(vU.y*30.,vU.x*4.))*.75', '.12'), fOut: silkO('.5') }), ribbon: mk(0x222222, { side: DS, fColor: 'diffuseColor.rgb=lin;if(vU.y>.94)diffuseColor.rgb=tr;' + fold('vn(vec2(vU.x*5.,vU.y*8.))*.8', '.2'), fOut: silkO('.9') }),
      lea: mk(0x111111, { fColor: 'diffuseColor.rgb=lea*1.1;' + leatherC(lU), fOut: leatherO(lU, 1.1) }), boot: mk(0x111111, { fColor: `diffuseColor.rgb=lea*.85;${leatherC(lU)}{float t=vU.x-.68-.08*sin(vU.y*9.);diffuseColor.rgb*=1.-.55*(1.-smoothstep(.004,.012,abs(t)));diffuseColor.rgb=mix(diffuseColor.rgb,tr*.7,step(abs(vU.y-.13),.011));if(vU.y<.1)diffuseColor.rgb=vec3(.008);}`, fOut: `if(vU.y>.1)${leatherO(lU, 1.1)}`, edge: '.4' }), sole: toon(0x0b0b0e, { rim: .1 }),
      gold: toon(0xc79a4e, { rim: .3, metal: 1 }), jade: toon(0x2fc79a, { rim: .7, emissive: 0x0f8f6c, ei: .4, gloss: 1.6 }), scab: toon(0x101a1b, { rim: .5, gloss: .9 }), grip: toon(0x14322d, { rim: .2, fColor: '{float k=abs(sin(vU.x*25.13+vU.y*46.))*abs(sin(vU.x*25.13-vU.y*46.));diffuseColor.rgb*=.5+1.3*smoothstep(.1,.5,k);}' }), blade: new THREE.MeshStandardMaterial({ metalness: .55, roughness: .2, emissiveIntensity: .35 }),
    };
    M.face.emissive.set(0x1c1210); M.skin.emissive.set(0x1c1210);
    this.face(J); this.clothes(scene, AT, J); this.hair(scene, J); this.gear(scene, AT, J);
    this.dyn.push(...this.bodyR.meshes); this.scene.traverse(o => { const u = o.userData.outline && o.material.uniforms?.w; if (u) u.value = .0014; });
    M.hair.userData.out.uniforms.col.value = new THREE.Color(2.6, 3.4, 4.); for (const m of [M.face, M.skin]) m.userData.out?.uniforms && (m.userData.out.uniforms.col.value = new THREE.Color(1.5, .8, .62));
  }
  face() {
    const { M, bodyR: B } = this, { geometry } = this.mdl; { const f = geometry('face'), h = this.AT.head, o = B.add(f, M.face, true, true).children[0]; o.geometry = cut(f.clone(), (x, y, z) => abs(x) < .03 && y - h.y < .03 && z - h.z > .06); } // 입 둘레에는 외곽선을 긋지 않는다
    const flat = (c, map) => new THREE.MeshBasicMaterial({ color: c, map: map || null, side: DS }); for (const [k, m] of [['iris', flat(0xf0f0ec, tex('byeokha/iris'))], ['spark', flat(0xffffff)], ['lash', flat(0x0d1013)]]) B.add(geometry(k), m, false).castShadow = false;
    const ex = B.express.bind(B); B.express = (w, dt) => ex({ browAngry: .35, eyeAngry: .2, ...w, smile: (w.smile || 0) * .4 }, dt); // 차분하고 단단한 표정
  }
  clothes(scene, AT, J) {
    const { M, bodyR: B, W } = this, { geometry } = this.mdl, N = AT.neck.y, robe = geometry('robe'), legs = geometry('legs'), skin = geometry('skin'), WR = AT.wrL.x;
    const neck = skin.clone(); B.add(cut(neck, x => abs(x) > .3), M.skin, true, true); B.add(cut(skin, x => abs(x) < .3), M.glove, true, true);
    // 코트 몸판: 블라우스 몸판을 바깥으로 띄우고 어깨를 각지게 세운다
    const coat = robe.clone(), p = coat.attributes.position, n = coat.attributes.normal; for (let i = 0; i < p.count; i++) { const x = abs(p.getX(i)), y = p.getY(i), arm = smooth(AT.shL.x - .01, AT.shL.x + .05, x), cuff = smooth(WR - .13, WR - .04, x), o = lerp(.0135, .0115, arm) + .009 * cuff, pad = Math.exp(-(((x - AT.shL.x) / .035) ** 2)) * smooth(AT.shL.y - .01, AT.shL.y + .05, y); p.setXYZ(i, p.getX(i) + n.getX(i) * o + Math.sign(p.getX(i)) * pad * .006, y + n.getY(i) * o + pad * .011, p.getZ(i) + n.getZ(i) * o); }
    const lim = y => { const q = y - N; return lerp(lerp(.06, .078, smooth(-.36, -.22, q)), .062, smooth(-.16, -.03, q)); };
    const at = surfaceOf(robe, AT), atC = surfaceOf(coat, AT), fm = new THREE.Mesh(coat.clone(), new THREE.MeshBasicMaterial({ side: DS })), ray = new THREE.Raycaster(), front = (x, y, o) => { ray.set(V(x, y, .6), V(0, 0, -1)); const h = ray.intersectObject(fm)[0]; return V(x, y, (h ? .6 - h.distance : 0) + o); }; cut(coat, (x, y, z) => y < W - .075 || abs(x) > WR - .012 || (z > 0 && abs(x) < lim(y) - .006) || (y > N && abs(x) < .07));
    cut(robe, (x, y) => abs(x) > AT.shL.x + .06 || (y > N + .012 && abs(x) < .06)); B.add(robe, M.robe, true, true); B.add(cut(legs, (x, y) => y < .1), M.legs, true, true); B.add(coat, M.coat, true, true);
    const wear = (geo, m, ref = robe) => B.add(B.attach(geo, ref), m), ring = (s, y, w, t, off, a0 = 0, tilt = 0) => band(s, Array.from({ length: 25 }, (_, i) => { const a = lerp(a0, PI * 2 - a0, i / 24); return [y + cos(a) * tilt, a]; }), w, t, off, 64, -1);
    // 블라우스 깃과 목걸이 띠, 브로치
    const atN = surfaceOf(neck, AT); wear(ring(atN, N + .02, .019, .003, .005, 0, -.008), M.blouse, neck); wear(ring(atN, N + .022, .0065, .003, .0095, 0, -.008), M.lea, neck);
    const bro = new THREE.Group(), bp = at(N - .012, 0, .018); bro.position.copy(bp).sub(AT.upper); J.upper.add(bro); mesh(new THREE.TorusGeometry(.0125, .003, 8, 6), M.gold, bro); mesh(new THREE.SphereGeometry(.0098, 6, 5).scale(1, 1.15, .6), M.jade, bro, [0, 0, .002]); for (const s of [-1, 1]) mesh(sweepGeo([[s * .012, .002, 0], [s * .03, .009, -.004], [s * .047, .004, -.014]], .0055, .002, V(0, 0, 1), 10, 6), M.gold, bro);
    for (const s of [-1, 1]) this.chains.push(new Chain(scene, J.upper, [bp.x - AT.upper.x + s * .008, bp.y - AT.upper.y - .01, bp.z - AT.upper.z + .008], 7, .125 - (s > 0) * .025, .0125, .002, M.ribbon, { dir: [s * .1, -1, .25], stiff: .6, soft: .3, g: 15, air: .4, wf: u => .55 + u * .75 }));
    // 코르셋 여밈쇠와 벨트
    for (let i = 0; i < 5; i++) { const y = W + .068 - i * .029, q = at(y, 0, .006), g = new THREE.Group(); g.position.copy(q).sub(AT.spine); J.spine.add(g); mesh(new THREE.BoxGeometry(.022, .0045, .003), M.gold, g); for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(.0036, 8, 6), M.gold, g, [s * .012, 0, .001]); }
    wear(ring(at, W - .062, .0165, .005, .014), M.lea); wear(ring(at, W - .045, .0016, .003, .018), M.gold); wear(ring(at, W - .079, .0016, .003, .018), M.gold);
    { const q = at(W - .062, 0, .022), g = new THREE.Group(); g.position.copy(q).sub(AT.hips); J.hips.add(g); const r = new THREE.TorusGeometry(.021, .0038, 8, 4).rotateZ(PI / 4); r.scale(1.25, .95, 1); mesh(r, M.gold, g); mesh(new THREE.OctahedronGeometry(.0095).scale(1, 1, .5), M.jade, g, [0, 0, .002]); }
    // 코트 깃: 비단 라펠 → 금선 → 세운 뒷깃
    for (const s of [-1, 1]) {
      const R = 26, K = 5, wd = v => (v < .3 ? lerp(.026, .054, v / .3) : lerp(.04, .003, smooth(.3, 1, v))), pos = [], uv = [], idx = [], rim = [], inr = [];
      for (let q = 0; q <= R; q++) { const v = q / R, y = N - .008 - v * .35, x0 = lim(y) - .004; for (let k = 0; k <= K; k++) { const u = k / K, c = front((x0 + wd(v) * u) * s, y - .012 * u * (v < .3 ? -1 : .4), .006 + .005 * sin(u * 2.6)); pos.push(c.x, c.y, c.z); uv.push(u, v); if (k === K) rim.push(c); if (!k) inr.push(c); if (q < R && k < K) { const a = q * (K + 1) + k, b = a + K + 1; s > 0 ? idx.push(a, b, a + 1, a + 1, b, b + 1) : idx.push(a, a + 1, b, a + 1, b + 1, b); } } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); wear(g, M.satin, coat);
      for (const l of [rim, inr]) wear(new Sweep(l.length, 6).fill(l, () => .0021, () => .0018, V(0, 0, 1)).geo, M.gold, coat);
    }
    { const seg = 40, pos = [], uv = [], idx = []; for (let j = 0; j <= 6; j++) for (let i = 0; i <= seg; i++) { const u = i / seg, a = lerp(1.0, PI * 2 - 1.0, u), k = j / 6, up = .062 * (.55 + .45 * sin(u * PI)), r = 1 + .16 * k; pos.push(sin(a) * .073 * r, N - .012 + up * k - .012 * cos(a), AT.neck.z + .003 + cos(a) * .069 * r - .006 * k); uv.push(u, k); if (j < 6 && i < seg) { const q = j * (seg + 1) + i, w = q + seg + 1; idx.push(q, q + 1, w, q + 1, w + 1, w); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); wear(g, M.wool, coat);
      const e = Array.from({ length: seg + 1 }, (_, i) => V(...pos.slice((6 * (seg + 1) + i) * 3, (6 * (seg + 1) + i) * 3 + 3))); wear(new Sweep(seg + 1, 6).fill(e, () => .0028, () => .0028, V(0, 1, 0)).geo, M.gold, coat); }
    // 허리 뒤 장식 띠와 단추, 두 갈래 자락
    wear(ring(atC, W - .055, .017, .004, .006, .62), M.wool, coat); for (const a of [2.5, -2.5]) { const q = atC(W - .055, a, .012), g = new THREE.Group(); g.position.copy(q).sub(AT.hips); g.rotation.y = a; J.hips.add(g); mesh(new THREE.CylinderGeometry(.0085, .0095, .005, 14).rotateX(PI / 2), M.gold, g); }
    const flap = (a0, a1, o) => this.skirts.push(new Skirt(scene, J.hips, M.tail, { a0, a1, C: 27, R: 12, r0: .139, r1: .245, len: .7, bk: .05, pleat: 2.5, fold: .012, top: .082, hold: .024, ...o })); flap(.6, PI - .02, {}); flap(PI + .02, PI * 2 - .6, {});
    for (const [s, x] of [['R', -1], ['L', 1]]) {
      const el = J['el' + s], len = AT.wrL.x - AT.elL.x, c = new THREE.Group(); el.add(c); const y = -len + .014, g = lathe([[.041, y - .003], [.0465, y], [.0475, y + .05], [.0445, y + .055]], 1.08, 28); mesh(g, M.wool, c); for (const q of [y + .001, y + .053]) { const t = new THREE.TorusGeometry(q > y + .02 ? .0462 : .0455, .0018, 6, 32).rotateX(PI / 2); t.scale(1, 1, 1.08); mesh(t, M.gold, c, [0, q, 0]); } for (let i = 0; i < 3; i++) mesh(new THREE.SphereGeometry(.0042, 10, 8), M.gold, c, [x * .044, y + .012 + i * .014, -.02]); // 접은 소매
      const w = J['wr' + s], b = new THREE.TorusGeometry(.0265, .003, 8, 24).rotateX(PI / 2); b.scale(.82, 1, 1.12); mesh(b, M.gold, w, [0, -.012, .002]);
      const an = J['an' + s]; mesh(bootGeo(AT, x), M.boot, an); const hx = (.052 - AT.anL.x) * x, sole = y => y - AT.anL.y; mesh(new THREE.BoxGeometry(.05, .022, .046), M.sole, an, [hx, sole(.007), -.05 - AT.anL.z]); { const t = new THREE.TorusGeometry(.0365, .0042, 6, 28).rotateX(PI / 2); t.scale(1, 1, 1.24); const m = mesh(t, M.lea, an, [hx, sole(.105), -.02 - AT.anL.z]); m.rotation.x = .16; mesh(new THREE.BoxGeometry(.016, .016, .004).rotateY(PI / 2), M.gold, an, [hx + x * .038, sole(.104), -.015 - AT.anL.z]); }
      const kn = J['kn' + s], bt = new THREE.Group(); bt.position.set(0, -.058, -.006); bt.rotation.x = -.06; kn.add(bt); mesh(lathe([[.05, -.02], [.0565, -.016], [.0595, .008], [.0555, .012]], 1.02, 30), M.lea, bt); for (const q of [-.016, .009]) mesh(new THREE.TorusGeometry(q > 0 ? .0595 : .0567, .0017, 6, 34).rotateX(PI / 2), M.gold, bt, [0, q, 0]); // 부츠 목
    }
    { const hp = J.hpL, g = new THREE.Group(); g.position.set(.004, -.2, .002); g.rotation.set(0, -1.2, 0); hp.add(g); const t = new THREE.CylinderGeometry(.0815, .0785, .024, 36, 1, true); mesh(t, M.lea, g); mesh(new THREE.BoxGeometry(.004, .034, .026), M.gold, g, [.0815, 0, .012]); } // 허벅지 띠
  }
  hair(scene, J) {
    const { M } = this, H = J.head, ch = this.chains, cap = new THREE.SphereGeometry(1, 40, 28); cap.scale(RX + .013, RY + .0145, RZ + .013); cap.translate(SK.x, SK.y, SK.z); cut(cap, (x, y, z) => y < .0 || (z > .02 && y < .17) || (z > -.02 && y < .1)); mesh(cap, M.hair, H, null, false); mesh(hairGeo(), M.hair, H);
    // 목덜미에서 묶어 늘어뜨린 긴 머리와 비취 장식
    const knot = new THREE.Group(); knot.position.set(0, -.012, -.128); knot.rotation.x = .5; H.add(knot); mesh(lathe([[.012, -.02], [.0185, -.016], [.0205, 0], [.0185, .016], [.012, .02]], .9, 20), M.gold, knot); mesh(new THREE.TorusGeometry(.0195, .0042, 8, 24).rotateX(PI / 2), M.jade, knot);
    this.locks = []; for (let i = 0; i < 7; i++) { const a = [0, -.5, .5, -1, 1, -.25, .25][i], b = i > 4, c = new Chain(scene, H, [a * .009, -.026, -.13 - (b ? .008 : 0)], 14, .74 - abs(a) * .12 - (b ? .1 : 0), .021 - abs(a) * .005, .0095, M.hair, { soft: .3, lead: this.locks[0], dir: [a * .2, -.9, -.45], stiff: .35, g: 13, air: .9, wf: u => (.45 + .85 * smooth(0, .3, u)) * pow(1 - u, .55) + .012 }); this.locks.push(c); ch.push(c); }
    for (const s of [-1, 1]) ch.push(new Chain(scene, H, [s * .012, -.012, -.142], 12, .5 + s * .05, .0095, .002, M.ribbon, { dir: [s * .6, -.6, -.7], stiff: .2, soft: .3, g: 10, air: 1.1, wf: u => .8 + u * .5 }));
    // 옆머리 핀과 귀걸이
    const pin = new THREE.Group(); pin.position.set(-.104, .088, .052); pin.rotation.set(0, -1.05, .25); H.add(pin); for (const r of [-.5, 0, .5]) mesh(sweepGeo([[0, 0, .004], [.016 * cos(r), .016 * sin(r), .009], [.036 * cos(r), .036 * sin(r), .004]], .0042, .0018, V(0, 0, 1), 10, 6), M.gold, pin); mesh(new THREE.SphereGeometry(.0062, 10, 8), M.jade, pin, [0, 0, .007]);
  }
  gear(scene, AT, J) {
    const { M } = this; this.sword = new THREE.Group(); this.sword.position.set(.022, -.082, .036); J.wrR.add(this.sword); swordMeshes(this.sword, M.blade, M.grip, M.gold); mesh(new THREE.SphereGeometry(.0085, 10, 8).scale(1, .7, 1), M.jade, this.sword, [0, .008, .06]);
    const sh = this.sheath = new THREE.Group(); sh.position.set(.27, -.36, -.6); sh.rotation.set(2.62, .1, 0, 'YXZ'); J.hips.add(sh); const o = sh;
    const put = (g, m) => { g.rotateX(-PI / 2); mesh(g, m, o); }; put(lathe([[.001, 0], [.02, .01], [.023, .2], [.0255, .9], [.0235, .95]], .6, 14), M.scab); for (const [y, l] of [[0, .1], [.36, .03], [.62, .03], [.85, .1]]) put(lathe([[.001 + (y > 0) * .024, y - .002], [.028, y + .006], [.029, y + l * .5], [.028, y + l - .006], [.024, y + l]], .62, 14), M.gold);
    { sh.updateMatrix(); for (const [a, z] of [[1.2, -.84], [1.95, -.6]]) { const e = V(0, 0, z).applyMatrix4(sh.matrix), b = V(sin(a) * .165, .045, cos(a) * .15), m = b.clone().lerp(e, .55); m.x += .012; m.y -= .02; mesh(sweepGeo([b.toArray(), m.toArray(), e.toArray()], .0065, .0022, V(1, 0, 0), 14, 6), M.lea, J.hips); } } // 칼집을 매단 가죽끈
    this.hiltG = new THREE.Group(); o.add(this.hiltG); const d = this.hilt = new THREE.Group(); this.hiltG.add(d); d.position.z = -.9; swordMeshes(d, M.blade, M.grip, M.gold); d.children[0].visible = false;
    this.chains.push(this.tassel = new Chain(scene, this.hilt, [0, 0, -.15], 9, .24, .005, .005, M.ribbon, { stiff: .05, wf: u => u < .35 ? .4 : u < .45 ? 1.9 : 1.5 + u }));
  }
  setGear(w, a) {
    const u = this.hemU, M = this.M; u.rimC.value.set(w.mid).lerp(new THREE.Color(1, 1, 1), .2); u.tr.value.set(a.trim); u.lin.value.set(a.lining); u.inC.value.set(a.inner); u.lea.value.set(a.leather); for (const k of ['coat', 'tail', 'wool']) M[k].color.set(a.robe); M.satin.color.set(a.lining); M.ribbon.color.set(a.lining); M.gold.color.set(a.trim); M.blade.color.set(w.blade); M.blade.emissive.set(w.mid);
  }
  skinCloth() { }
}
