// 홍연(紅煙) 시안: 장죽을 든 강호의 큰손. 게임에는 아직 쓰이지 않는다. 얼굴 바탕은 벽하와 같다(원작 Partaevil, CC BY 4.0)
import * as THREE from 'three';
import { V, sin, cos, PI, max, min, abs, pow, lerp, clamp, smooth, patch, toon, mesh, lathe, Sweep, sweepGeo, merge } from '../src/util.js';
import { band } from '../src/look.js';
import { surfaceOf } from '../src/body.js';
import { Chain, Skirt, Limb } from '../src/hero.js';
import { LN, leatherC, leatherO, silkO, edge, crease, DS, f3, cut, weld, bootGeo } from '../src/cloth.js';
import { Byeokha, sheet, sweep } from '../src/byeokha.js';

const PAL = { robe: 0x8e1420, inner: 0xe6dccd, trim: 0xc79a4e, dark: 0x17131a, smoke: 0x8d8794, ember: 0xff7a35 };
// 셰이더 일부만 바꿔 끼운다
const tweak = (m, key, f) => { const g = m.onBeforeCompile, k = m.customProgramCacheKey?.bind(m); m.onBeforeCompile = (s, r) => { g?.(s, r); s.fragmentShader = f(s.fragmentShader); }; m.customProgramCacheKey = () => (k ? k() : '') + key; };
const swap = (s, L) => L.reduce((t, [a, b]) => { if (!t.includes(a)) console.error('없는 구절: ' + a); return t.replaceAll(a, b); }, s);
// 모란이 아래에서 피어 위로 갈수록 연기로 풀린다
const BLOOM = `float h2(vec2 p){return fract(sin(dot(p,vec2(12.99,78.23)))*43758.5);}
  float peony(vec2 p,float k){float r=length(p),a=atan(p.y,p.x),f=0.;for(int i=0;i<3;i++){float fi=float(i),R=(.43-.13*fi)*(1.+.10*cos(a*(7.-fi)+fi*1.3+k));f=max(f,smoothstep(R-.035,R-.015,r)*(1.-smoothstep(R,R+.012,r)));f=max(f,step(r,R)*(.30+.16*fi)*(.72+.28*cos(a*(7.-fi)+fi*1.3+k)));}return max(f,1.-smoothstep(.05,.07,r));}
  float leaf(vec2 p){float w=.075*(1.-pow(abs(p.x)/.2,1.6));return step(abs(p.x),.2)*step(abs(p.y),w)*(.35+.65*smoothstep(.008,.016,abs(p.y)));}
  float bloom(vec2 g,float d){vec2 i=floor(g);float m=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 c=i+vec2(float(x),float(y));float h=h2(c),t=h2(c+7.);if(h>d)continue;vec2 p=g-c-.5-vec2(t-.5,h2(c+3.)-.5)*.42;p/=.62+.5*t;m=max(m,peony(p,h*20.));for(int j=0;j<3;j++){float a=h*30.+float(j)*2.2;mat2 R=mat2(cos(a),-sin(a),sin(a),cos(a));m=max(m,leaf(R*p-vec2(.60,0.))*step(.40,length(p)));}}return m;}
  float wisp(vec2 g){float a=g.y*3.+1.7*sin(g.x*2.3)+vn(g*1.6)*4.;return (1.-smoothstep(.05,.12,abs(fract(a*.5)-.5)))*smoothstep(.35,.7,vn(g*2.1+4.));}`;

export class Hongyeon extends Byeokha {
  stand(t, br) { // 장죽을 느슨하게 들고, 한 팔은 허리에 받친다
    return { hips: [0, .22, .085], spine: [-.02, -.10, -.08], chest: [-.05 + br * .02, -.08, -.03], head: [.05 + sin(t * .5) * .02, .06 + sin(t * .31) * .10, .075], shR: [-.20 + br * .01, 0, -.42], elR: [-1.95, 0, -.30], wrR: [.35, -.95, -.10], shL: [.10, 0, .30], elL: [-1.20, 0, -.35], wrL: [.25, 0, -.1], hpR: [-.06, -.2, -.07], knR: [.14, 0, 0], anR: [-.04, 0, 0], hpL: [.03, .16, .02], off: [.01, -.004 + br * .005, 0] };
  }
  build(...a) { super.build(...a); const { M } = this; this.J.head.scale.set(.835, .885, .855); this.J.neck.scale.set(.93, 1.06, .93); { const B = this.bodyR, ex = B.express; B.express = (w, dt) => ex({ browAngry: .42, eyeAngry: .42, ...w, close: max(w.close || 0, .20) }, dt); } for (const m of [M.hair, M.tress]) m.userData.out.uniforms.col.value = new THREE.Color(1.5, .85, .5); }
  face(J) {
    super.face(J); const { M } = this, [up] = this.mdl.META.lid, lid = up.reduce((a, k) => a ? `(${a}*t+(${k.toFixed(5)}))` : `(${k.toFixed(5)})`, '');
    tweak(M.face, 'hong', s => swap(s, [['if((vU.x<.075||vU.x>.925)&&', `{float t=(ax-.044)/.025,u=q.y-${lid};float k=smoothstep(.0085,.0005,u)*smoothstep(-.004,.0,u)*smoothstep(.026,.056,ax)*(1.-smoothstep(.068,.078,ax))*fr;diffuseColor.rgb*=mix(vec3(1.),vec3(.78,.24,.22),k*.85); // 붉은 눈화장
      float x=abs(q.x-.0004)/.0128,y=q.y+.0080;float hi=.0040*(1.-pow(x,1.7))-.0011*(1.-smoothstep(.0,.20,x)),lo=-.0052*(1.-pow(x,2.2));float lp=smoothstep(lo-.0005,lo+.0003,y)*(1.-smoothstep(hi-.0003,hi+.0005,y))*step(x,1.)*step(.05,vR.z);diffuseColor.rgb*=mix(vec3(1.),vec3(.80,.16,.16)*(1.+.35*smoothstep(-.0012,-.0030,y)*(1.-smoothstep(.1,.5,x))),lp);}
      if((vU.x<.075||vU.x>.925)&&`]]));
    this.scene.traverse(o => { if (o.isMesh && o.geometry.attributes.position?.count === 656 && !o.material.userData.brown) { o.material.userData.brown = 1; tweak(o.material, 'brown', s => s.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb=vec3(dot(diffuseColor.rgb,vec3(.33)))*vec3(.75,.32,.26);')); }
      if (o.isMesh && o.geometry.attributes.position?.count === 88 && !o.userData.red) { o.userData.red = 1; if (!o.material.userData.red) { o.material.userData.red = 1; tweak(o.material, 'garnet', s => s.replace('#include <map_fragment>', `#include <map_fragment>
      {vec3 c=diffuseColor.rgb;float l=max(c.r,max(c.g,c.b)),s=smoothstep(.02,.16,l-c.r);diffuseColor.rgb=mix(c,vec3(l*.92,l*l*.34,l*.035),s);}`)); } } });
  }
  clothes(scene, AT, J) {
    const { M, bodyR: B, W } = this, { geometry } = this.mdl, U = this.hemU, N = AT.neck.y, KN = AT.knL.y, base = geometry('robe'), at = surfaceOf(base.clone(), AT), pars = LN + BLOOM + 'uniform float hP;uniform vec3 rimC,tr,lin,inC,lea,cap;', r3 = { vPars: 'varying vec3 vR;', vBegin: 'vR=position;', fPars: pars + 'varying vec3 vR;' };
    const mk = (o, e = '.5') => toon(0xffffff, { rim: 0, side: DS, shade: '.16,.03,.07', uniforms: U, fPars: pars, ...o, fOut: (o.fOut || '') + edge(e) }), RED = 'mix(cap*.55,cap*1.12,', FL = 'vec3(.80,.40,.33)';
    const NECK = [[.020, 2.7], [.016, 2.05], [.012, 1.50], [-.018, 1.10], [-.088, .78], [-.148, .46], [-.205, .10], [-.250, -.40]].map(([y, a]) => [N + y, a]);
    const lim = (() => { const c = new THREE.CatmullRomCurve3(NECK.slice(2, 7).map(([y, a]) => at(y, a, .005))).getPoints(12); return c.slice(1).reduce((t, q, i) => { const o = c[i]; return `y>${f3(q.y)}?mix(${f3(q.x)},${f3(o.x)},clamp((y-${f3(q.y)})/${f3(max(o.y - q.y, .001))},0.,1.)):` + '\0' + t; }, '').split('\0').filter(Boolean).reverse().join('') + '0.'; })();
    const C = this.cloth = {
      // 몸판: 붉은 비단, 앞은 얕게 파인 V, 안에는 먹색 속옷
      body: mk({ ...r3, fColor: `{float y=vR.y,ax=abs(vR.x),V=(${f3(N + .012)}-y)*.62;diffuseColor.rgb=cap;float n=vn(vec2(atan(vR.x,vR.z)*3.+y*4.,y*9.));${crease('n', '.30')}
        if(vR.z>.0&&ax<(${lim})+.013){float h=y-${f3(N - .100)}-.10*ax;if(h>0.){sk=1.;diffuseColor.rgb=mix(vec3(.80,.585,.50),vec3(.70,.47,.40),smoothstep(${f3(N - .02)},${f3(N + .02)},y));diffuseColor.rgb*=1.-.20*smoothstep(.0045,.0,abs(y-${f3(N - .024)}+.16*ax))*smoothstep(.010,.022,ax)*(1.-smoothstep(.07,.10,ax));}
          else{diffuseColor.rgb=lea*1.2;float f=bloom(vec2(vR.x*21.+.5,y*21.),.95);diffuseColor.rgb=mix(diffuseColor.rgb,tr*.62,f*.8);if(h>-.022){diffuseColor.rgb=inC*.82;}diffuseColor.rgb=mix(diffuseColor.rgb,tr*.9,ln(h+.0225,.0014)+ln(h+.0015,.0010));}}
        if(!gl_FrontFacing)diffuseColor.rgb*=.6;}`, fPars: r3.fPars + 'float sk=0.;', fOut: `if(sk>.5){float q=1.-clamp(dot(reflectedLight.directDiffuse,vec3(.33))/(dot(diffuseColor.rgb,vec3(.33))*.75+.002),0.,1.);outgoingLight+=diffuseColor.rgb*vec3(.32,.31,.17)*q;}else ${silkO('.35')}` }),
      legs: mk({ ...r3, side: THREE.FrontSide, fColor: `diffuseColor.rgb=lea*.9;{float n=vn(vec2(vR.x*20.,vR.y*13.));${crease('n', '.3')}}` }),
      boot: mk({ side: THREE.FrontSide, fColor: `diffuseColor.rgb=lea*.85;${leatherC('vec2(vU.x*.35,vU.y*.3)')}diffuseColor.rgb=mix(diffuseColor.rgb,tr*.8,step(abs(vU.y-.15),.010));`, fOut: leatherO('vec2(vU.x*.35,vU.y*.3)') }),
      sleeve: mk({ fColor: `{vec2 g=vec2(vU.x*12.,vU.y*8.);float v=vU.y;diffuseColor.rgb=${RED}smoothstep(1.,.35,v));float n=vn(vec2(vU.x*13.,v*2.2));${crease('n', '.30')}float w=smoothstep(.30,.50,v);float f=bloom(g,.96)*w;diffuseColor.rgb=mix(diffuseColor.rgb,${FL}*mix(.70,1.0,v),f*.80);diffuseColor.rgb=mix(diffuseColor.rgb,cap*1.55+.02,wisp(g*.7)*smoothstep(.05,.3,v)*(1.-w)*.45);
        diffuseColor.rgb=mix(diffuseColor.rgb,lea,step(.958,v));diffuseColor.rgb=mix(diffuseColor.rgb,tr*.9,ln(v-.952,.0035));if(!gl_FrontFacing)diffuseColor.rgb=lea*1.4;}`, fOut: `if(gl_FrontFacing)${silkO('.5')}` }),
      gown: mk({ fColor: `{vec2 g=vec2(vU.x*11.,vU.y*5.6);float v=vU.y,e=min(vU.x,1.-vU.x)*1.7;diffuseColor.rgb=${RED}smoothstep(1.05,.30,v));float n=vn(vec2(vU.x*17.,v*1.2));${crease('n', '.34')}float w=smoothstep(.28,.72,v);float f=bloom(g,.80)*w;diffuseColor.rgb=mix(diffuseColor.rgb,${FL}*mix(.55,.95,v),f*.62);diffuseColor.rgb=mix(diffuseColor.rgb,cap*1.55+.02,wisp(g*.6)*smoothstep(.08,.3,v)*(1.-w)*.45);
        float m=min(e,(1.-v)*.82);diffuseColor.rgb=mix(diffuseColor.rgb,lea,step(m,.026));diffuseColor.rgb=mix(diffuseColor.rgb,tr*.9,ln(m-.030,.0018));if(!gl_FrontFacing)diffuseColor.rgb=lea*1.5;}`, fOut: `if(gl_FrontFacing)${silkO('.45')}outgoingLight+=vec3(1.,.32,.10)*.025*smoothstep(.86,1.,vU.y);` }),
      under: mk({ fColor: `{float v=vU.y,n=vn(vec2(vU.x*22.,v*1.1));diffuseColor.rgb=mix(lea*1.25,cap*.42,smoothstep(.45,1.,v));${crease('n', '.38')}diffuseColor.rgb=mix(diffuseColor.rgb,tr*.7,ln(v-.95,.004)+ln(v-.968,.002));}` }),
      obi: mk({ side: THREE.FrontSide, fColor: `{float e=abs(cos(vU.x*6.2832));diffuseColor.rgb=lea*1.15;float f=bloom(vec2(vU.y*13.,vU.x*3.),.7);diffuseColor.rgb=mix(diffuseColor.rgb,tr*.42,f*.55);diffuseColor.rgb=mix(diffuseColor.rgb,cap*1.1,smoothstep(.80,.84,e));}`, fOut: silkO('.5') }),
      strip: mk({ fColor: `diffuseColor.rgb=lea*1.1;{float e=abs(cos(vU.x*6.2832));diffuseColor.rgb=mix(diffuseColor.rgb,tr*.9,smoothstep(.82,.86,e));}`, fOut: silkO('.5') }), ivory: mk({ shade: '.33,.28,.30', fColor: 'diffuseColor.rgb=inC*.92;', fOut: silkO('.3') }),
      sash: mk({ fColor: 'diffuseColor.rgb=cap*1.1;{float e=abs(cos(vU.x*6.2832));diffuseColor.rgb=mix(diffuseColor.rgb,tr*.9,smoothstep(.84,.88,e));}if(vU.y>.93)diffuseColor.rgb=tr;', fOut: silkO('.7') }),
    };
    const off = (name, f, drop) => { const g = geometry(name), n0 = g.attributes.normal; g.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from({ length: n0.count * 3 }, (_, i) => n0.getComponent((i / 3) | 0, i % 3)), 3)); cut(g, drop); const p = g.attributes.position, n = g.attributes.normal, q = []; for (let i = 0; i < p.count; i++) { const o = f(abs(p.getX(i)), p.getY(i)); q.push(p.getX(i) + n.getX(i) * o, p.getY(i) + n.getY(i) * o, p.getZ(i) + n.getZ(i) * o); } q.forEach((v, i) => p.setComponent((i / 3) | 0, i % 3, v)); return weld(g); };
    const skin = geometry('skin'), hand = mk({ ...r3, side: THREE.FrontSide, shade: '.46,.34,.28', map: M.hand.map, fColor: `{float x=abs(vR.x);diffuseColor.rgb*=vec3(.89,.80,.80);}` }, '.4'); B.add(cut(skin.clone(), x => abs(x) > .3), M.skin, true, true); B.add(cut(skin, x => abs(x) < .3), hand, true, true);
    tweak(M.skin, 'bare', s => s.replace('vec3(.74,.64,.70)', 'vec3(.80,.57,.48)').replace(/if\((vR\.y<[\d.]+)\)diffuseColor\.rgb=inC;/, 'if($1)diffuseColor.rgb=vec3(.70,.47,.40);'));
    B.add(off('robe', (x, y) => .005 + .003 * smooth(W, W + .2, y), (x, y) => y < W - .09 || abs(x) > .30 || (y > N + .012 && abs(x) < .06)), C.body, true, true); B.add(off('legs', () => .005, (x, y) => y < .1), C.legs, true, true);
    const wear = (geo, m) => B.add(B.attach(geo, base), m), ring = (y, w, t, o) => band(at, Array.from({ length: 33 }, (_, i) => [y, PI + i / 32 * PI * 2]), w, t, o, 80, -1);
    const cross = (m, w, o, s, dy = 0, n = 8) => { const c = new THREE.CatmullRomCurve3(NECK.slice(0, n).map(([y, a]) => at(y + dy, a * s, o))).getPoints(72); wear(new Sweep(c.length, 10).fill(c, () => w, () => .004, i => V(c[i].x, .012, c[i].z - .005).normalize()).geo, m); };
    for (const s of [-1, 1]) { const z = s > 0 ? .006 : 0; cross(C.strip, .019, .012 + z, s, 0, s > 0 ? 8 : 7); }
    // 넓은 허리띠와 두 줄 금끈, 앞매듭
    wear(ring(W - .004, .082, .006, .014), C.obi); for (const y of [W - .022, W + .010]) wear(ring(y, .0042, .0042, .021), M.gold);
    { const p = at(W - .006, -.16, .034), g = new THREE.Group(); g.position.copy(p).sub(AT.spine); g.rotation.y = -.16; J.spine.add(g); mesh(new THREE.TorusGeometry(.021, .0042, 8, 40), M.gold, g); mesh(new THREE.TorusGeometry(.012, .0026, 8, 30), M.gold, g, [.004, -.003, .002]); mesh(new THREE.SphereGeometry(.0085, 14, 10).scale(1, 1, .6), M.jade, g, [0, 0, .003]); // 겹고리: 연기 고리
      for (const [i, l] of [[-1, .46], [1, .56], [0, .34]]) this.chains.push(new Chain(scene, J.hips, [p.x - AT.hips.x + i * .012, p.y - AT.hips.y - .02, p.z - AT.hips.z + .006], 12, l, i ? .017 : .0045, i ? .0022 : .0045, i ? C.sash : M.gold, { dir: [i * .08, -1, .25], stiff: .3, soft: .3, g: 12, air: .7, wf: i ? u => .7 + u * .6 : u => u < .7 ? .45 : 1.9 })); }
    // 치마: 먹빛 주름 속치마 위에 앞이 비스듬히 트인 붉은 장포
    this.skirts = [new Skirt(scene, J.hips, C.under, { gap: 0, C: 49, R: 11, r0: .125, r1: .275, len: .81, pleat: 12, fold: .010, hold: .09, top: .05 }), new Skirt(scene, J.hips, C.gown, { a0: .52, a1: PI * 2 - .12, C: 61, R: 13, r0: .146, r1: .335, len: .87, pleat: 9, fold: .026, hold: .035, top: .055, bk: .16 })];
    this.arm = {}; for (const s of ['R', 'L']) { this.arm[s] = new Limb(scene, C.sleeve, 34, 36); this.dyn.push(this.arm[s].mesh); }
    for (const [s, x] of [['R', -1], ['L', 1]]) { const el = J['el' + s], y = -(AT.wrL.x - AT.elL.x) + .012; mesh(lathe([[.030, y], [.032, y + .004], [.037, y + .085], [.036, y + .09]], 1.05, 28), C.strip, el); const an = J['an' + s], hx = (.052 - AT.anL.x) * x; mesh(bootGeo(AT, x), C.boot, an); mesh(new THREE.BoxGeometry(.05, .022, .046), M.sole, an, [hx, .007 - AT.anL.y, -.05 - AT.anL.z]); }
  }
  hair(scene, J) {
    const { M } = this, H = J.head, L = []; let id = 1;
    const warm = [['vec3(.62,.71,.86)', 'vec3(.86,.66,.52)'], ['vec3(.84,.85,.93)', 'vec3(.86,.76,.66)'], ['vec3(.74,.75,.86)', 'vec3(.82,.70,.60)'], ['vec3(.44,.45,.58)', 'vec3(.52,.38,.30)'], ['vec3(.5,.5,.62)', 'vec3(.55,.42,.34)'], ['vec3(.78,.79,.89)', 'vec3(.86,.77,.68)'], ['vec3(.125,.13,.14)', 'vec3(.24,.20,.13)']];
    tweak(M.hair, 'gold', s => swap(s, [...warm, ['vec3(.42,.46,.60)', 'vec3(.52,.40,.32)'], ['vec3(.66,.68,.78)', 'vec3(.74,.62,.54)']])); tweak(M.tress, 'gold', s => swap(s, [...warm, ['mix(c,c*.6+cap*.5+vec3(.02,.04,.04),smoothstep(.45,1.,v)*.6)', 'mix(c,cap*1.5+vec3(.05,.015,.0),smoothstep(.62,1.,v)*.75)']]));
    for (const m of [M.hair, M.tress]) { m.color.set(0xc6bda8); }
    for (const [a, b] of [[-.5, .5], [.5, 1.5]]) L.push(sweep(a, b, { off: .0085, t: 0, id: id++ }));
    const q = [0, .10, .20, .31, .43, .54, .65, .77, .88, 1]; for (const s of [-1, 1]) for (let i = 0; i < q.length - 1; i++) L.push(sweep(s > 0 ? q[i] : -q[i + 1], s > 0 ? q[i + 1] : -q[i], { id: id++, off: .012, t: .0034, up: [0, .0022, .0008][i % 3] }));
    const add = (a, b, y, o) => L.push(sheet(a, b, y, { id: id++, ...o }));
    // 이마를 드러내고 가르마에서 양옆으로 크게 흘린 앞머리
    add(-1.16, -.82, -.030, { lean: -.06, up: .002, split: .55, slant: .012, p: 2.3, flare: .010 }); add(-.92, -.52, -.012, { lean: -.14, up: .005, split: .5, slant: .022, p: 2.1, flare: .018 }); add(-.62, -.20, .012, { lean: -.26, up: .009, split: .5, slant: .030, p: 2.0, flare: .022 }); add(-.34, .12, .040, { lean: -.36, up: .013, split: .5, slant: .034, p: 1.9, flare: .020 }); add(-.02, .34, .064, { lean: -.30, up: .016, split: .5, slant: .030, p: 1.9, flare: .014 });
    add(.28, .60, .044, { lean: .26, up: .011, split: .48, slant: -.030, p: 2.0, flare: .020 }); add(.48, .88, .004, { lean: .14, up: .006, split: .5, slant: -.024, p: 2.1, flare: .018 }); add(.78, 1.16, -.028, { lean: .06, up: .003, split: .55, slant: -.012, p: 2.3, flare: .010 });
    for (const s of [-1, 1]) { const f = (a, b, y, o) => add(...(s > 0 ? [a, b] : [-b, -a]), y, { ...o, lean: (o.lean || 0) * s }); f(1.10, 1.42, -.25, { off: .018, curl: .050, flare: .016, lean: -.16, split: .3, p: 1.7 }); f(1.02, 1.18, -.17, { off: .021, curl: .034, flare: .010, lean: -.10, split: .35, p: 1.8 }); }
    const F = new Float32Array(L.reduce((a, g) => a + g.userData.fl.length, 0)); { let o = 0; for (const g of L) { F.set(g.userData.fl, o); o += g.userData.fl.length; } } const g = merge(L); g.setAttribute('aF', new THREE.BufferAttribute(F, 3)); g.setAttribute('aN', g.attributes.color); g.deleteAttribute('color'); mesh(g, M.hair, H);
    // 뒤로 풀어 내린 긴 머리: 안쪽 줄은 넓게, 바깥 줄은 가늘게 흩어진다
    const put = (x, y, z, len, w, t, o) => { const c = new Chain(scene, H, [x, y, z], 15, len, w, t, M.tress, { soft: .3, stiff: .4, g: 12, air: 1.1, rise: .02, wf: u => (.7 + .5 * smooth(0, .3, u)) * pow(1 - u, .75) + .010, ...o }); this.chains.push(c); return c; };
    for (let i = 0; i < 7; i++) { const a = (i - 3) / 3; put(a * .064, .010 - abs(a) * .028, -.110 + a * a * .050, 1.06 - abs(a) * .16 - (i % 2) * .08, .042, .011, { dir: [a * .22, -1, -.34 + a * a * .2] }); }
    for (let i = 0; i < 4; i++) { const a = (i - 1.5) / 1.5; put(a * .058, .030 - abs(a) * .02, -.122 + a * a * .04, .72 + (i % 3) * .13, .013, .006, { dir: [a * .4, -1, -.55], air: 1.8 }); }
    // 두 고리로 튼 머리와 부채꼴 비녀
    const T = new THREE.Group(); T.position.set(0, .186, -.070); T.rotation.x = -.50; H.add(T); const loop = (r, w, x, rz, ry, y) => { const n = 40, p = Array.from({ length: n + 1 }, (_, i) => { const a = -PI / 2 + i / n * PI * 2; return V(cos(a) * r * .74, r + sin(a) * r, .006 * sin(a * 2)); }), s = new Sweep(n + 1, 10).fill(p, u => w * (.62 + .38 * sin(u * PI)), u => w * .62, V(0, 0, 1)); const o = mesh(s.geo, M.tress, T); o.position.set(x, y, 0); o.rotation.set(0, ry, rz); return o; };
    loop(.047, .017, -.006, .62, .25, -.004); loop(.040, .015, .008, -.66, -.25, -.002); mesh(new THREE.SphereGeometry(.030, 20, 14).scale(1.15, .72, .95), M.tress, T, [0, .006, 0]); mesh(new THREE.TorusGeometry(.031, .0036, 8, 40).rotateX(PI / 2), M.gold, T, [0, .010, 0]);
    const fan = new THREE.Group(); fan.position.set(0, .018, .030); fan.rotation.x = .30; T.add(fan); for (let i = 0; i < 7; i++) { const a = (i - 3) * .27, l = .062 - abs(i - 3) * .004; const b = mesh(new THREE.BoxGeometry(.0085, l, .0022).translate(0, l / 2 + .012, 0), i % 2 ? M.gold : this.cloth.sash, fan); b.rotation.z = -a; mesh(new THREE.SphereGeometry(.0044, 10, 8), M.gold, fan, [sin(a) * (l + .014), cos(a) * (l + .014), 0]); } mesh(new THREE.SphereGeometry(.011, 16, 12).scale(1, 1, .6), M.jade, fan, [0, .008, .004]);
    for (const s of [-1, 1]) for (const k of [0, 1]) this.chains.push(new Chain(scene, T, [s * (.046 + k * .012), .020, .026], 6, .10 + k * .035, .0036, .0036, M.gold, { stiff: .05, g: 12, air: .5, wf: u => u < .72 ? .32 : 1.5 * sin(PI * min(1, (u - .72) / .28)) + .1 }));
    for (const s of [-1, 1]) { const e = new THREE.Group(); e.position.set(s * .0935, .006, -.014); H.add(e); mesh(new THREE.TorusGeometry(.0085, .0012, 6, 24).rotateY(PI / 2), M.gold, e, [0, -.008, 0]); mesh(new THREE.SphereGeometry(.0040, 10, 8).scale(.8, 2.2, .8), M.jade, e, [0, -.026, 0]); }
  }
  gear(scene, AT, J) { // 장죽: 먹칠한 대, 금 물부리와 대통, 대통 속의 불씨
    const { M } = this, P = this.sword = new THREE.Group(); P.position.set(.014, -.082, .030); J.wrR.add(P); const G = P;  const z = g => g.rotateX(PI / 2), lac = this.lac = toon(0x1a1216, { rim: .6, gloss: 1.5 });
    mesh(z(lathe([[.0062, -.30], [.0068, .0], [.0066, .42]], 1, 14)), lac, P); mesh(z(lathe([[.0022, -.42], [.0046, -.415], [.0050, -.36], [.0082, -.33], [.0086, -.29], [.0066, -.285]], 1, 16)), M.gold, P); mesh(z(lathe([[.0066, .40], [.0092, .405], [.0092, .43], [.0075, .47], [.0080, .515], [.0062, .53]], 1, 16)), M.gold, P); for (const y of [-.06, .16]) mesh(z(lathe([[.0064, y], [.0084, y + .003], [.0084, y + .011], [.0064, y + .014]], 1, 14)), M.gold, P);
    const bowl = new THREE.Group(); bowl.position.set(0, .004, .515); P.add(bowl); mesh(lathe([[.004, -.008], [.011, .0], [.0165, .016], [.0175, .030], [.0150, .031], [.0130, .022], [.001, .020]], 1, 22), M.gold, bowl); this.coal = mesh(new THREE.SphereGeometry(.0122, 12, 8).scale(1, .45, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, .75, .16) }), bowl, [0, .024, 0], false);
    const smoke = ph => { const m = patch(new THREE.MeshBasicMaterial({ color: 0xe6dfe6, transparent: true, depthWrite: false, side: DS }), { vBegin: `{float u=uv.y,k=u*u*.16+u*.03;transformed.x+=sin(u*8.-uTime*1.3+${f3(ph)})*k;transformed.z+=cos(u*6.5-uTime*1.1+${f3(ph)}*2.)*k;}`, fColor: `{float e=abs(cos(vU.x*6.2832)),v=vU.y,n=vn(vec2(vU.x*9.+${f3(ph)},v*7.-uTime*.9));diffuseColor.a=.62*pow(1.-e*e,.8)*smoothstep(0.,.08,v)*pow(1.-v,.8)*mix(.25,1.,n);}` }); return m; }; // 대통에서 말려 오르는 연기
    for (const [x, l, w, t, ph] of [[0, .95, .034, .3, 0], [.004, .75, .022, -.2, 2.1], [-.004, 1.15, .050, .1, 4.4]]) { const c = new Chain(scene, bowl, [x, .034, 0], 26, l, w, .001, smoke(ph), { dir: [t, 1, 0], stiff: .02, soft: .4, g: -4.2, air: 2.2, wf: u => .12 + 1.4 * u }); c.mesh.castShadow = false; c.mesh.frustumCulled = false; c.mesh.children.forEach(o => o.visible = false); this.chains.push(c); }
    this.chains.push(this.tassel = new Chain(scene, P, [0, -.006, -.05], 9, .19, .0042, .0042, this.cloth.sash, { stiff: .05, wf: u => u < .35 ? .4 : u < .45 ? 1.9 : 1.5 + u }));
    this.sheath = new THREE.Group(); this.hiltG = new THREE.Group(); this.hilt = new THREE.Group(); J.hips.add(this.sheath); this.sheath.add(this.hiltG); this.hiltG.add(this.hilt);
  }
  setArmed() { if (this.armed) return; this.armed = true; this.sword.visible = true; this.bodyR.pose('R', [.72, .82, .92, 1], .9); this.bodyR.pose('L', [.16, .22, .30, .36], .25); }
  setGear() { const u = this.hemU, M = this.M, C = this.cloth, P = PAL; u.rimC.value.set(0xffa070); u.tr.value.set(P.trim); u.lin.value.set(P.smoke); u.inC.value.set(P.inner); u.lea.value.set(P.dark); u.cap.value.set(P.robe); for (const [k, c] of [['body', P.robe], ['sleeve', P.robe], ['gown', P.robe], ['sash', P.robe], ['legs', P.dark], ['boot', P.dark], ['under', P.dark], ['obi', P.dark], ['strip', P.dark], ['ivory', P.inner]]) C[k].color.set(c); M.gold.color.set(P.trim); M.jade.color.set(0xb3121e); M.jade.emissive.set(0x7a0a10); M.hair.color.set(0xc6bda8); M.tress.color.set(0xc6bda8); }
  skinCloth(dt) {
    const J = this.J, lb = V(), T = t => u => { let i = 0; while (i < t.length - 2 && u > t[i + 1][0]) i++; return lerp(t[i][1], t[i + 1][1], smooth(0, 1, (u - t[i][0]) / (t[i + 1][0] - t[i][0]))); }, RA = this.RA ||= T([[0, .040], [.2, .060], [.4, .056], [.6, .054], [.8, .060], [1, .070]]);
    for (const [s, x] of [['R', -1], ['L', 1]]) {
      const A = this.arm[s], sh = J['sh' + s], el = J['el' + s], wr = J['wr' + s], p = A.pts ||= Array.from({ length: 6 }, () => V()); J['cl' + s].localToWorld(p[0].set(x * .045, .010, 0)); sh.localToWorld(p[1].set(0, .002, 0)); sh.localToWorld(p[2].set(0, -.11, 0)); el.localToWorld(p[3].set(0, 0, 0)); el.localToWorld(p[4].set(0, -.105, 0)); wr.localToWorld(p[5].set(0, .020, 0));
      const b = clamp((.75 - lb.subVectors(p[3], p[2]).normalize().dot(V().subVectors(p[4], p[3]).normalize())) * 1.1, 0, .75); if (b > 0) p[3].lerp(lb.addVectors(p[2], p[4]).multiplyScalar(.5), b * .5);
      if (A.last && dt > 0) { lb.subVectors(p[5], A.last).multiplyScalar(-.16 / dt); if (lb.length() > 1.7) lb.setLength(1.7); lb.y -= 1; A.g.lerp(lb, 1 - Math.exp(-7 * dt)); } (A.last ||= V()).copy(p[5]); A.fill(p, RA, u => pow(smooth(.38, 1, u), 1.2) * .56, lb.set(0, 0, -1).transformDirection(el.matrixWorld), .05);
    }
  }
}
