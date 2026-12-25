// 3장 설산 빙궁: 푸른 새벽, 얼어붙은 못, 눈 덮인 돌계단, 얼음 기둥과 빙궁
import * as THREE from 'three';
import { V, sin, cos, PI, max, min, abs, pow, hypot, atan2, lerp, smooth, clamp, rng, noise, fbm, uTime } from '../util.js';
import { C, pineGeo, leafMat } from './common.js';
import { Kit, B, Y, S, L, move, shade, fuse, mapFor } from './kit.js';
import { hall, roofSet, gate, gateCols, stoneLamp, poleLantern, stairs, ringFloor, latticeTex, banner, crystalGeo, lantern, pillar } from './arch.js';

const AR = [0, -58, 15], CAMPS = [[10, 60], [-14, 32], [9, 1], [0, -20]], CH = [[-31, 41], [27, 12], [-24, -8], [21, -70]], AH = 13;
const info = { id: 'seolsan', name: '설산 빙궁', hanja: '雪山', spawn: [16, 82, PI + .25], arena: AR, camps: CAMPS, npc: [[11.5, 75, 1.2], [20.5, 73, -2.6], [2, 41, 2.4], [16, 9, -2.2]], chests: CH, limit: 90, exit: [-21, -68],
  pois: [{ x: -14, z: 32, label: '얼어붙은 못' }, { x: 0, z: -36, label: '빙궁 대계단' }, { x: 0, z: -88, label: '빙궁 정전' }],
  grade: { tint: [.96, .99, 1.06], lift: [.004, .008, .02], sat: 1.05 }, light: 1.1, wide: [[-34, 34, 40], [4, 6, -46]], arenaYaw: PI };
const FL = [[2.6, 11.6, 6.2, 9.5, 1.5, 5.25, -.72], [0, -35.5, 12, 12.5, 7, AH + .08, 0]]; // 돌계단: x,z,폭,길이,아래,위,방향
// 길을 따라 오르는 높이
const lift = z => lerp(lerp(lerp(0, 1.4, smooth(56, 44, z)), 5.2, smooth(18, 7, z)), 7, smooth(-6, -14, z));
const def = {
  id: 'seolsan', seed: 303, info, pathW: 2.6, sunDir: [.66, .42, -.62], lamp: [.95, .5, .18], lampC: [1, .6, .25], mist: [.01, .35, -2, 7],
  path: [[19, 100], [17, 90], [15, 78], [10, 62], [0, 48], [-12, 36], [-12, 26], [-2, 17], [7, 6], [8, -3], [1, -14], [0, -22], [0, -34], [0, -46], [0, -58]],
  flats: [{ x: 16, z: 82, r: 4, y: 0, soft: 6 }, { x: 10, z: 60, r: 8.5, y: 0, soft: 6 }, { x: -14, z: 32, r: 14.5, y: 1.18, soft: 4.5 }, { x: 9, z: 1, r: 9, y: 5.2, soft: 4 }, { x: 0, z: -20, r: 9, y: 7, soft: 4 }, { x: 0, z: -58, r: 18.5, y: AH, soft: 4 }, { x: 0, z: -80, r: 17, y: AH, soft: 7 }, ...CH.map((c, i) => ({ x: c[0], z: c[1], r: 2.8, soft: 4, y: i === 3 ? AH : undefined })), { x: -21, z: -68, r: 4, y: AH, soft: 4 }],
  height(x, z, d) {
    const L0 = lift(z), r = hypot(x, z); let h = L0 + (z < -28 ? (AH - 7) * smooth(-29, -43, z) : 0) * smooth(30, 12, d) + (fbm(x * .035 + 2, z * .035 + 4) - .45) * 9 * smooth(6, 30, d) + (noise(x * .13, z * .13) - .5) * .5 * smooth(2, 6, d);
    const w = max(smooth(30, 74, abs(x) + (noise(z * .05, 8) - .5) * 18), smooth(84, 112, -z) * .8, smooth(94, 116, z) * .6); h += pow(w, 1.35) * 46 * smooth(7, 26, d) * (.6 + .8 * fbm(x * .04, z * .04 + 5)); return h;
  },
  carve: (x, z, h) => { for (const [cx, cz, w, l, y0, y1, ry] of FL) { const c = cos(ry), s = sin(ry), dx = x - cx, dz = z - cz, lx = dx * c - dz * s, lz = dx * s + dz * c; if (abs(lx) < w / 2 + .5 && abs(lz) < l / 2 + .5) h = min(h, lerp(y1, y0, clamp(lz / l + .5)) - .45); } return h; },
  sky: `vec3 skyBase(vec3 r){float h=max(r.y,0.);float s=max(dot(r,uSun),0.);float az=max(dot(normalize(r.xz+vec2(1e-4)),normalize(uSun.xz)),0.);vec3 c=mix(vec3(.27,.38,.66),vec3(.12,.23,.52),smoothstep(0.,.3,h));c=mix(c,vec3(.02,.055,.2),smoothstep(.2,.85,h));c=mix(c,vec3(.85,.42,.46),pow(az,3.)*(1.-smoothstep(0.,.34,h))*.75);return c+vec3(1.,.66,.5)*(pow(s,6.)*.25+pow(s,30.)*.35);}`,
  ground: `vec3 groundCol(vec2 p,float path){float a=fb(p*.12),b=fb(p*.6+7.),c=vn(p*2.4);vec3 g=mix(vec3(.37,.46,.65),vec3(.55,.61,.73),smoothstep(.3,.7,a*.7+b*.4));vec3 d=mix(vec3(.31,.37,.5),vec3(.46,.51,.62),b*.7+c*.3);return mix(g,d,path*.8);}`,
  rock: `vec3 rockCol(vec3 p,vec3 n){float r=fb(vec2(p.x+p.z,p.y*1.6)*.5)*.7+fb(p.xz*1.7+p.y*2.4)*.45;vec3 c=mix(vec3(.075,.095,.15),vec3(.25,.29,.38),r);float rb=fb(vec2(dot(p.xz,normalize(vec2(-n.z,n.x)+1e-4))*.16,p.y*.035));c=mix(c,vec3(.36,.43,.56),.45);return mix(c,vec3(.55,.63,.76),smoothstep(.3,.72,n.y+(rb-.5)*.75+.06));}`,
  top: { c: '.55,.62,.75', k: '.55,.72', a: '1.', n: '.5' }, tileTop: 1, woodTop: 1, floorTop: '.62,.69,.8',
  grass: (x, z, d, h) => smooth(.5, .7, fbm(x * .12 + 3, z * .12, 3)) * smooth(2.5, 5, d) * (hypot(x + 14, z - 32) < 15 || z < -30 ? 0 : .5),
  map: { land: [196, 210, 230], path: [150, 166, 196], high: 13, tree: 'rgba(60,92,112,.85)', house: '#41618c', deck: '#8fb6d8' },
};

let kit;
function* build(root, W) {
  const k = kit = new Kit(root, W, def), R = k.R; yield;
  k.lights({ sun: 0xffcfb4, si: 2.9, sky: 0x9cc0ff, gnd: 0x8c94c0, hi: 1.3, fog: [.28, .38, .64], density: .0072 });
  k.dome(`float star(vec2 p){vec2 i=floor(p),f=fract(p)-.5;float r=h21(i);return step(.93,r)*smoothstep(.09*fract(r*91.)+.02,0.,length(f-vec2(fract(r*7.)-.5,fract(r*13.)-.5)*.7));}
    vec3 skyCol(vec3 r){vec3 c=skyBase(r);float h=max(r.y,0.),s=max(dot(r,uSun),0.);vec2 q=r.xz/(h+.16);c+=vec3(.8,.9,1.)*(star(q*26.)+star(q*47.+9.)*.6)*smoothstep(.22,.6,h)*.8;
      // 새벽 오로라
      float ax=r.x*2.2+r.z*.7,b=.36+.09*sin(ax*1.7+uTime*.05)+.06*sin(ax*4.1-uTime*.08);float v=h-b;float cur=smoothstep(0.,.03,v)*exp(-v*5.5);float st=.45+.75*vn(vec2(ax*16.+uTime*.12,1.))*vn(vec2(ax*5.-uTime*.07,4.));c+=mix(vec3(.12,.95,.62),vec3(.35,.3,1.),smoothstep(0.,.3,v))*cur*st*.6*smoothstep(.7,-.3,r.z);
      float n=fb(q*vec2(.5,1.1)+uTime*.006),m=fb(q*2.1-uTime*.01+4.);float cl=smoothstep(.5,.85,n*.75+m*.4)*smoothstep(.02,.2,h);vec3 cc=mix(vec3(.24,.32,.55),vec3(1.05,.7,.66),smoothstep(.3,.8,m)*.6+s*.5);c=mix(c,cc,cl*.7);
      return c+vec3(1.,.8,.66)*smoothstep(.9984,.9994,s)*8.;}`);
  k.mats.paper = k.lam({ ao: 0, fOut: 'outgoingLight+=diffuseColor.rgb*1.05;' }, { map: latticeTex(['#ffd9a0', '#f2a052'], '#2a3452'), vertexColors: false });
  k.std(); const P = (l, x, z, ry = 0, dy = 0, s = 1) => k.add(l, x, k.hAt(x, z) + dy, z, ry, s);
  // 얼음: 속이 비치는 푸른빛
  const ice = k.lam({ ao: .85, rim: .5, fColor: `{float n=fb(vWp.xz*2.2+vWp.y*1.3),l=vn(vec2(vWp.x+vWp.z,vWp.y*.6)*5.);float g=smoothstep(-.3,3.6,vWp.y-mapAt(vWp.xz).r);diffuseColor.rgb*=mix(vec3(.16,.42,.74),vec3(.52,.8,.95),g*.7+n*.45);diffuseColor.rgb+=vec3(.3,.36,.4)*smoothstep(.62,.7,l)*.5;}`,
    fOut: `{vec3 V=normalize(vViewPosition),Nn=normalize(normal);float f=1.-abs(dot(Nn,V));outgoingLight+=vec3(.08,.34,.62)*(.35+.65*f)*.75+vec3(.7,.9,1.)*pow(f,3.)*.45;vec3 rr=reflect(-V,Nn);outgoingLight+=vec3(1.,.9,.86)*pow(max(dot(rr,sunV),0.),30.)*.8;}` }); k.mats.ice = ice;

  /* 언 못: 금 간 얼음판 */
  { const x = -14, z = 32, y = 1.42; k.deck({ x, z, r: 14.2, y, color: '#8fc4e4' }); const g = new THREE.CircleGeometry(15.4, 64); g.rotateX(-PI / 2); const m = k.mesh(g, k.env(new THREE.MeshLambertMaterial(), { ao: 0, rim: 0, fPars: `float crk(vec2 p){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),o=vec2(h21(i+g),h21(i+g+37.));float d=length(g+o-f);if(d<a){b=a;a=d;}else if(d<b)b=d;}return b-a;}`,
      fColor: `{vec2 p=vWp.xz,w=p+vec2(fb(p*.9),fb(p*.9+5.))*1.3;vec3 vd=normalize(vWp-cameraPosition);float c1=crk(w*.32),c2=crk((w+vd.xz/max(-vd.y,.15)*.35)*.55+7.);float n=fb(p*.35);vec3 c=mix(vec3(.05,.2,.36),vec3(.2,.46,.62),n);c+=vec3(.16,.26,.3)*(1.-smoothstep(0.,.12,c2))*.7;c=mix(c,vec3(.6,.76,.86),(1.-smoothstep(.0,.035,c1))*.85);c=mix(c,vec3(.6,.68,.8),smoothstep(.5,.72,fb(p*.42+3.)+smoothstep(11.5,15.2,distance(p,vec2(-14.,32.)))*.5));diffuseColor.rgb=c;}`,
      fOut: `{vec3 vd=normalize(vWp-cameraPosition),r=reflect(vd,vec3(0.,1.,0.));float n=smoothstep(.45,.7,fb(vWp.xz*.42+3.)+smoothstep(11.5,15.2,distance(vWp.xz,vec2(-14.,32.)))*.5);float F=(.12+.88*pow(1.-max(-vd.y,0.),4.))*(1.-n);outgoingLight=mix(outgoingLight,skyBase(r),F*.75);outgoingLight+=vec3(1.,.8,.7)*pow(max(dot(r,uSun),0.),220.)*1.2*(1.-n);}` }), false); m.position.set(x, y, z); }
  const ic = [];
  /* 돌계단 셋 */
  const flight = (x, z, w, l, y0, y1, ry = 0, side = 1) => { k.deck({ x, z, w, d: l, ry, y: (a, b) => lerp(y1, y0, b / l + .5) + .06, color: '#9fb0cc' }); k.add(stairs(w, l, y0, y1, 0x7888a8, { side }), x, 0, z, ry); if (side) for (const s of [-1, 1]) { k.wall(s * (w / 2 + .35), -l / 2, s * (w / 2 + .35), l / 2, .32, [x, z, ry]); } k.keep(x, z, max(w, l) / 2 + 1); };
  FL.forEach(f => flight(...f));
  for (const [x, z, y] of [[-6.9, -29.4, 7], [6.9, -29.4, 7], [-6.9, -36.5, 10.4], [6.9, -36.5, 10.4], [-6.9, -43.6, AH], [6.9, -43.6, AH]]) { k.add([B('stone', 1.1, 1.5, 1.1, 0, .2, 0, 0x6c7c9c), B('stone', 1.3, .2, 1.3, 0, 1.0, 0, 0x8a9aba)], x, y, z); k.add(stoneLamp({ a: 0x7888a8, b: 0x8a98b4, c: 'ffa850', i: 2.1 }), x, y + 1.1, z, 0, 1.15); k.lamp(x, y + 2.55, z, { h: 1.5, r: 8 }); k.col(x, z, .7); k.keep(x, z, 1.5); }
  yield;
  /* 비무대 마당 */
  { const [x, z, r] = AR, y = AH; k.add([Y('stone', r + 1.4, .5, 0, -.42, 0, 0x6c7c9c, r + 1.3, 72), ...ringFloor(r, [[2.2, 1], [5, 12], [8.2, 20], [11.4, 28], [14.9, 40]], [0x7c90b4, 0x8ea2c4, 0x6f82a8, 0x9cb0d0], .1)], x, y, z); k.deck({ x, z, r: r + 1.3, y: y + .1, color: '#9cc0e0' });
    // 얼음 상감: 여섯 갈래 눈꽃
    const fl = []; for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2, q = []; q.push(B('ice', .34, .05, 9.6, 0, .09, 6.6, 0xffffff)); for (const t of [4.4, 7.2, 9.6]) for (const s of [-1, 1]) { const e = B('ice', .22, .05, 2.4, 0, .09, 1.2, 0xffffff); e.g.rotateY(s * .95); e.g.translate(0, 0, t); q.push(e); } move(q, 0, 0, 0, a); fl.push(...q); } { const g = new THREE.TorusGeometry(2.1, .14, 4, 48); g.rotateX(PI / 2); g.scale(1, .3, 1); g.translate(0, .11, 0); fl.push({ g, c: 0xffffff, k: 'ice' }); const g2 = new THREE.TorusGeometry(12.6, .14, 4, 80); g2.rotateX(PI / 2); g2.scale(1, .3, 1); g2.translate(0, .11, 0); fl.push({ g: g2, c: 0xffffff, k: 'ice' }); } k.add(fl, x, y, z);
    for (let i = 0; i < 10; i++) { const a = (i + .5) / 10 * PI * 2; if (abs(sin(a)) < .35 && cos(a) > 0) continue; const px = x + sin(a) * (r + 2.6), pz = z + cos(a) * (r + 2.6), h = 6 + R() * 2; const g = new THREE.CylinderGeometry(.62, .82, h, 6, 1); g.translate(0, h / 2, 0); const n = g.toNonIndexed(); n.computeVertexNormals(); const t = new THREE.ConeGeometry(.62, 1.6, 6).toNonIndexed(); t.computeVertexNormals(); t.translate(0, h + .8, 0); k.add([{ g: n, c: 0xffffff, k: 'ice' }, { g: t, c: 0xffffff, k: 'ice' }, Y('stone', 1.35, .5, 0, -.1, 0, 0x6c7c9c, 1.15, 6), Y('stone', .95, .3, 0, h * .55, 0, 0x5a6a94, .95, 6), S('*9fe8ff*1.7', .16, 0, h + 2.0, 0, 0xffffff)], px, y, pz, a); k.col(px, pz, 1.0); k.lamp(px, y + h + 1.9, pz, { c: [.3, .75, 1], h: 1.5, bake: 0 }); ic.push([px, pz]); } }
  /* 빙궁 정전 */
  const pal = { red: 0x3a4c7c, dark: 0x263358, gold: 0xc8d4ea, wall: 0x7f92b8, plaster: 0xb4c4de, stone: 0x7888a8, tile: 0x4a7cb0, ridge: 0xb8cce6, eave: 0x3a4c7c, finial: 0xdcecff };
  k.add(hall({ ...pal, w: 24, d: 12, h: 4.8, nx: 7, nz: 3, tiers: 3, plinth: 2.4, up: 1.7, over: 2.3, H: 4.2, porch: 2.6, colR: .3, gate: 0, stepW: 9, steps: 0 }), 0, AH, -88); k.add(stairs(8.5, 4.4, 0, 2.4, 0x8696b6), 0, AH, -78.8); k.block(0, -88, 28, 16, 0, 1.1); k.deck({ x: 0, z: -78.8, w: 8.5, d: 4.4, y: (a, b) => AH + lerp(2.4, 0, b / 4.4 + .5) + .05, hide: 1 }); k.sign('氷宮', 3.6, 1.3, 0, AH + 8.4, -81.1, 0, { bg: '#182548', fg: '#dff0ff', glow: .6 });
  for (const s of [-1, 1]) { const x = s * 24, z = -76, o = []; k.add(hall({ ...pal, w: 7, d: 7, h: 4, nx: 3, nz: 3, tiers: 3, plinth: 1.6, up: 1.3, over: 1.6, H: 4.2, rw: .2, colR: .22, steps: 0, back: 1, sides: 1 }), x, AH - .6, z, s * -.5); k.block(x, z, 9.5, 9.5, s * -.5, .8); for (let i = 0; i < 3; i++) { const h = [15, 22, 11][i] * (s > 0 ? 1 : .9), a = 1 + i * 1.3; crystalSpire(k, x + s * (6 + i * 3.4), -84 - i * 2.4 + (i === 2 ? 14 : 0), h, 1.5 + i * .3, R); } }
  function crystalSpire(k, x, z, h, w, R) { const o = []; for (let i = 0; i < 5; i++) { const hh = i ? h * (.35 + R() * .4) : h, ww = i ? w * (.4 + R() * .3) : w, g = new THREE.CylinderGeometry(ww * .7, ww, hh, 6, 1), t = new THREE.ConeGeometry(ww * .7, ww * 2.4, 6); g.translate(0, hh / 2, 0); t.translate(0, hh + ww * 1.2, 0); const l = [g, t].map(q => { const n = q.toNonIndexed(); n.computeVertexNormals(); return { g: n, c: 0xffffff, k: 'ice' }; }), a = i * 1.3 + R(); move(l, i ? cos(a) * w * .9 : 0, 0, i ? sin(a) * w * .9 : 0, R() * 3, 1, i ? sin(a) * .28 : 0, i ? -cos(a) * .28 : 0); o.push(...l); } k.add(o, x, k.hAt(x, z) - .8, z); k.col(x, z, w * 1.5); k.keep(x, z, w * 2); }
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const x = s * (9 + i * 1.2), z = -47 - i * 9.5; if (i === 1) continue; k.add(banner(6, 1.2, 3.8, 0x2f4f98, { trim: 0xd8e8ff, wood: 0x33406a, cap: 0xdcecff }), s * 12.6, AH, i ? -72.5 : -43.5, s > 0 ? 0 : PI); k.col(s * 12.6, i ? -72.5 : -43.5, .25); }
  yield;
  /* 산문과 둘째·셋째 터 */
  { const x = 4.6, z = 53.8, ry = atan2(10 - 0, 62 - 48) , y = k.hAt(x, z); P(gate({ ...pal, br: [0x5a8cc0, 0xc8d4ea] }), x, z, ry); gateCols(k, x, z, ry); k.keep(x, z, 6.5); k.sign('雪嶺', 2.1, .66, x + sin(ry) * .1, y + 4.33, z + cos(ry) * .1, ry, { bg: '#182548', fg: '#e8f4ff' }); for (const s of [-1, 1]) { const q = k.loc(s * 1.55, 0, [x, z, ry]); k.add(lantern(0, 0, 0, 1.15, 'ff9a40', 2.4, 0x3a5a9a), q[0], y + 3.4, q[1]); k.lamp(q[0], y + 3.4, q[1], { h: 1.4, r: 7 }); } }
  for (const [x, z] of [[19.6, 70], [11.6, 69], [17.6, 57], [3, 63.5], [-1.5, 45.5], [-6.6, 46.8], [-28.2, 27], [-3, 19.8], [-6, 15.6], [17, -4.5], [1, 2], [-7.8, -14], [7.8, -14], [-8, -25.5], [8, -25.5]]) { P(stoneLamp({ a: 0x74849f, b: 0x8796b2, c: 'ffa850', i: 2 }), x, z, 0, 0, 1.1); k.lamp(x, k.hAt(x, z) + 1.36, z, { h: 1.2, r: 6.5 }); k.col(x, z, .33); k.keep(x, z, 1.3); }
  // 셋째 터: 반쯤 얼음에 묻힌 석주
  for (const [x, z, h, c] of [[20.2, 3.4, 6, 1], [18.5, -2, 6, .55], [1.2, 9, 0, 0], [-1, -3.4, 6, 1]]) { if (!h) continue; P(pillar({ h, r: .55, cut: c, c: 0x7f8fb0, seed: h * 3 + x | 0 }), x, z, R() * 3); k.col(x, z, .95); k.keep(x, z, 1.8); }
  P(poleLantern({ h: 3, c: 'ff9a40', wood: 0x33406a, tas: 0x3a5a9a }), 20, 78, PI); k.lamp(19.4, k.hAt(20, 78) + 2.5, 78, { h: 1.6, r: 7 }); k.col(20, 78, .2); P(poleLantern({ h: 3, c: 'ff9a40', wood: 0x33406a, tas: 0x3a5a9a }), 11, 81, 0); k.lamp(11.7, k.hAt(11, 81) + 2.5, 81, { h: 1.6, r: 7 }); k.col(11, 81, .2);
  { const [x, z] = info.exit; for (const s of [-1, 1]) { k.add(stoneLamp({ a: 0x74849f, b: 0x8796b2, c: '9fe8ff', i: 1.8 }), x + s * 1.8, AH, z); k.lamp(x + s * 1.8, AH + 1.3, z, { h: 1.1, bake: 0, c: [.3, .75, 1] }); k.col(x + s * 1.8, z, .3); } k.keep(x, z, 3); }
  // 얼음 결정 무리
  { const l = k.scatter(64, 3.2, (x, z) => hypot(x, z) < 92 && k.slope(x, z) < 1.1, { s: [.7, 2.6], pow: 2, path: 5.4, tilt: .3, box: [-60, -72, 60, 90] }); for (const t of l) k.col(t.x, t.z, .62 * t.s); for (const [x, z, s] of [[-28.6, 41.5, 2.6], [-24, 44.5, 1.8], [-2.6, 41.8, 2], [-28.5, 21, 3], [18, 9.5, 2.3], [-7, 4.6, 2.4], [11.6, -14, 2.7], [-11.8, -19, 3.2], [12, -25, 2.2]]) { l.push({ x, z, s, r: x, tx: 0, tz: 0, v: .5 }); k.col(x, z, .62 * s); k.spots.push({ x, z }); } [[3, 1], [9, 1.3]].forEach(([s, t], i) => k.inst(fuse(crystalGeo(s, t)), ice, l.filter((_, j) => j % 2 === i), null, { sink: .15 })); }
  k.flush(); yield;
  /* 눈 덮인 소나무 */
  { const ok = (x, z) => k.slope(x, z, 1.5) < 1.25 && hypot(x, z) < 100, l = k.scatter(150, 3.6, ok, { s: [.7, 1.5], path: 6.5, col: .34, box: [-66, -100, 66, 100] }), m = k.leaf('snowpine', { trans: [.8, .9, 1.1], back: .5, amb: .1 }); for (const [x, z, s] of [[24, 74, 1.4], [7, 84, 1.2], [2.5, 73, 1.3]]) { l.push({ x, z, s, r: x, v: .5 }); k.col(x, z, .4); } [5, 9].forEach((s, i) => { const [a, b] = pineGeo(s), t = l.filter((_, j) => j % 2 === i); k.inst(a, k.mats.wood, t, () => C(0).setRGB(1.7, 1.9, 2.8)); k.inst(b, m, t, q => C(0xffffff).multiplyScalar(.86 + q.v * .22)); }); }
  k.rocks(70, { col: [.24, .28, .38], s: [.2, 3.4], path: 4.4, sy: [.8, 1.7] });
  yield; k.finish();
  k.terrain({ slope: [.52, .74], bump: .35, fx: `{float sp=h21(floor(vWp.xz*34.));c+=vec3(.5,.6,.7)*step(.9965,sp)*smoothstep(.6,1.,sin(uTime*1.5+sp*9000.)*.5+.5)*(1.-smoothstep(8.,22.,distance(cameraPosition,vWp)));float dn=vn(vWp.xz*vec2(.5,1.6)+fb(vWp.xz*.3)*3.);c*=.9+.16*dn;}`, fOut: `{float sd=1.-clamp(dot(reflectedLight.directDiffuse,vec3(.33))/(dot(diffuseColor.rgb,vec3(.33))*.6+.002),0.,1.);outgoingLight+=diffuseColor.rgb*vec3(-.02,.05,.2)*sd;}` });
  k.grass({ n: 16000, h: [.14, .3, .14], w: .012, tip: `tip=mix(vec3(.5,.46,.42),vec3(.7,.76,.86),smoothstep(.45,.7,vR));`, trans: [1, .8, .8], base: '.9' });
  yield;
  k.far({ n: 30, d: [130, 340], h: [60, 185], r: [55, 95], segs: [40, 22], y: -60, top: 0, haze: [.12, .66], base: [-30, 44], lit: 1.3, shape: (t, a, s) => pow(max(0, 1 - t), .82) * (.8 + (1 - abs(2 * fbm(cos(a) * 1.7 + s, sin(a) * 1.7 + t * .9, 3) - 1)) * .75 + (noise(cos(a) * 6 + s, sin(a) * 6 + t * 7) - .5) * .3) + .004, col: `vec3 farCol(vec3 w,vec3 n,float v){float r=fb(w.xy*.12+w.z*.05);float rb=fb(vec2(atan(w.x,w.z)*34.,w.y*.02));float sn=smoothstep(.16,.62,n.y+(rb-.5)*.55+(r-.5)*.15+(w.y-40.)*.0016);vec3 k=mix(mix(vec3(.13,.18,.33),vec3(.2,.26,.43),r),vec3(.52,.62,.84),sn);return k+vec3(.75,.32,.26)*pow(max(dot(n,uSun),0.),1.5)*sn;}` });
  k.halo(1); k.drift({ n: 900, box: [30, 14, 30], size: [.018, .06], vel: [.9, -1.1, .5], sway: .5, tumble: 0, alpha: .85, shape: 'al=smoothstep(.5,.15,d);', a: [.75, .85, 1], b: [1, 1, 1], up: 4 });
  k.drift({ n: 60, box: [40, 9, 40], size: [1.6, 3.4], vel: [3.4, 0, 1.6], sway: 1, tumble: 0, alpha: .11, stretch: 2.6, shape: 'al=pow(max(1.-d*2.,0.),1.6)*q0;', a: [.6, .74, 1], b: [.95, .9, 1], up: 1 });
}
export default { info, ground: (x, z) => kit ? kit.at(x, z) : 0, path: () => 0, build, minimap: mapFor(() => kit) };
