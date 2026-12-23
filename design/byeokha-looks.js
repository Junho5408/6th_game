// 벽하 의상 시안 3벌의 원본 코드. A안은 다듬어서 src/moonlight.js로 옮겼고, B·C는 쓰이지 않는다
/* ===== 의상 시안 ===== */
function kit(H, scene, AT, J) {
  const { M, bodyR: B, W } = H, { geometry } = H.mdl, N = AT.neck.y, WR = AT.wrL.x, U = H.hemU, col = c => { const k = new THREE.Color(c); return `vec3(${k.r.toFixed(4)},${k.g.toFixed(4)},${k.b.toFixed(4)})`; };
  const pars = LN + 'uniform float hP;uniform float mO;uniform vec3 rimC,tr,lin,inC,lea;', GOLD = 0xc79a4e;
  const lum = c => { const k = new THREE.Color(c); return k.r * .3 + k.g * .6 + k.b * .1; };
  // 천: base → hem 으로 번지는 색, 안감, 가장자리 띠 하나
  const cl = (c, o = {}) => { const v = o.skin ? 'vec2(vR.x+vR.z,vR.y)' : 'vU*vec2(.6,.7)', L = lum(c) > .35; return toon(c, { rim: 0, side: DS, shade: o.shade || (L ? '.30,.33,.40' : '.10,.14,.17'), uniforms: U, ...(o.skin ? { vPars: 'varying vec3 vR;', vBegin: 'vR=position;' } : {}), fPars: pars + (o.skin ? 'varying vec3 vR;' : ''),
    fColor: `{${o.clip ? `if(${o.clip})discard;` : ''}${o.hem ? `diffuseColor.rgb=mix(diffuseColor.rgb,${col(o.hem)},smoothstep(${(o.h0 ?? .45).toFixed(2)},1.02,vU.y+.05*sin(vU.x*19.)));` : ''}${o.skin ? (o.fold ?? `{float n=vn(vec2(atan(vR.x,vR.z)*5.+vR.y*5.,vR.y*7.));diffuseColor.rgb*=.80+.24*smoothstep(.2,.7,n);}`) : `{float n=vn(vec2(vU.x*13.,vU.y*1.6));diffuseColor.rgb*=.78+.26*smoothstep(.2,.7,n);}`}
      ${o.cloud ? `{vec2 q=vec2(vU.x*${(o.cn || 5).toFixed(1)},(1.-vU.y)*${(o.cy || 5).toFixed(1)});float i=floor(q.x);vec2 p=vec2(fract(q.x)-.5,q.y-.55-.25*step(.5,fract(i*.5)));float g=0.;for(int k=0;k<3;k++){vec2 z=p-vec2(float(k)*.23-.23,k==1?.11:0.);float r=length(z*vec2(1.,.75));g=max(g,ln(r-.15,.012)*step(-.03,z.y));g=max(g,ln(r-.075,.010)*step(-.05,z.x+z.y));}g=max(g,ln(p.y+.03,.012)*step(abs(p.x),.42));diffuseColor.rgb=mix(diffuseColor.rgb,${col(o.cloud)},min(g,1.)*.8);}` : ''}
      ${o.trim && !o.skin ? `float e=min(min(vU.x,1.-vU.x)*${(o.wide || .55).toFixed(2)},(1.-vU.y)*.72);diffuseColor.rgb=mix(diffuseColor.rgb,${col(o.trim)},step(e,${(o.tw || .018).toFixed(4)}));` : ''}
      if(!gl_FrontFacing)diffuseColor.rgb=${o.lin ? col(o.lin) : 'diffuseColor.rgb*.72'};}`,
    fOut: silkO(L ? '.25' : '.55') + (o.skin ? '' : 'outgoingLight+=rimC*hP*.35*smoothstep(.86,1.,vU.y);') + edge(L ? '.35' : '.8') }); };
  const lea = (c, uv = 'vU*vec2(.35,.3)') => toon(c, { rim: 0, shade: '.05,.07,.09', uniforms: U, fPars: pars, fColor: leatherC(uv), fOut: leatherO(uv, .9) + edge('.6') });
  const robe = geometry('robe'), at = surfaceOf(robe.clone(), AT), skin = geometry('skin'), ref = robe.clone();
  const bare = toon(0xe2d5dc, { rim: 0, map: tex('body'), shade: '.46,.34,.28' }); bare.emissive.set(0x1c1210); M.neck2 = bare;
  B.add(cut(skin.clone(), x => abs(x) > .3), bare, true, true); B.add(cut(skin, x => abs(x) < .3), bare, true, true);
  const K = {
    M, B, W, N, WR, at, cl, lea, GOLD,
    puff(geo, f, keep, m) { const p = geo.attributes.position, n = geo.attributes.normal; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), o = f(abs(x), y, z, x); p.setXYZ(i, x + n.getX(i) * o, y + n.getY(i) * o, z + n.getZ(i) * o); } geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(p.count * 3), 3)); weld(geo); cut(geo, (x, y, z) => !keep(abs(x), y, z, x)); return B.add(geo, m, true, true); },
    robe: () => geometry('robe'), legs: () => geometry('legs'),
    wear: (geo, m) => B.add(B.attach(geo, ref), m),
    ring: (y, w, t, off, a0 = 0, tilt = 0) => band(at, Array.from({ length: 33 }, (_, i) => { const a = lerp(a0, PI * 2 - a0, i / 32); return [y + cos(a) * tilt, a]; }), w, t, off, 80, -1),
    // 교령: 목 뒤에서 내려와 가슴을 가로질러 옆구리로
    cross(m, w, off, s = 1, end = -.05, a1 = 1.25, cut = 0) { const P = [[N + .004, 2.6], [N + .004, 2.0], [N - .002, 1.35], [N - .032, .72], [N - .085, .28], [N - .145, -.12], [N - .215, -.62], [W + end, -a1]].slice(0, cut || 8).map(([y, a]) => at(y, a * s, off)), c = new THREE.CatmullRomCurve3(P).getPoints(60); K.wear(new Sweep(c.length, 8).fill(c, () => w, () => .0045, i => V(c[i].x, .012, c[i].z - .005).normalize()).geo, m); },
    skirt: (m, o) => { const k = new Skirt(scene, o.anchor || J.hips, m, { C: 30, R: 12, r0: .140, r1: .26, len: .7, bk: .05, pleat: 3, fold: .015, top: .075, hold: .03, ...o }); if (o.shape) { const { C, R } = k; k.rest.forEach((r, i) => { const v = ((i / C) | 0) / (R - 1), u = (i % C) / (C - 1); o.shape(r, u, v); }); for (let i = 0; i < k.rest.length; i++) { if (i >= C) k.lv[i] = k.rest[i].distanceTo(k.rest[i - C]); if (i % C) k.lh[i] = k.rest[i].distanceTo(k.rest[i - 1]); } k.reset(); } H.skirts.push(k); return k; },
    sleeve: (m, s, o = {}) => K.skirt(m, { anchor: J['el' + s], gap: 0, C: 29, R: 9, r0: .05, r1: .15, len: .30, bk: 0, pleat: 4, fold: .010, top: .03, z0: 0, hold: .09, ...o }),
    chain: (j, p, n, len, w, m, o = {}) => H.chains.push(new Chain(scene, J[j], p, n, len, w, .0022, m, { stiff: .3, soft: .3, g: 11, air: .8, wf: u => .75 + u * .5, ...o })),
    // 옥벽: 가운데가 뚫린 비취 고리와 금 테
    disc(j, pos, ry, r) { const g = new THREE.Group(); g.position.copy(pos).sub(AT[j]); g.rotation.y = ry; J[j].add(g); const d = lathe([[r * .42, -.004], [r * .46, -.006], [r * .96, -.006], [r, -.002], [r, .002], [r * .96, .006], [r * .46, .006], [r * .42, .004], [r * .42, -.004]], 1, 40).rotateX(PI / 2); mesh(d, K.jade, g); for (const [q, w] of [[r * 1.01, .0032], [r * .42, .0026]]) mesh(new THREE.TorusGeometry(q, w, 8, 40), M.gold, g, [0, 0, .001]); return g; },
    jade: toon(0x4fd6ae, { rim: .5, emissive: 0x0f8f6c, ei: .25, gloss: 1.4 }),
    boots(m, trim, h = 0) { for (const [s, x] of [['R', -1], ['L', 1]]) { const an = J['an' + s], hx = (.052 - AT.anL.x) * x; mesh(bootGeo(AT, x), m, an); mesh(new THREE.BoxGeometry(.05, .022, .046), M.sole, an, [hx, .007 - AT.anL.y, -.05 - AT.anL.z]); const kn = J['kn' + s], bt = new THREE.Group(); bt.position.set(0, -.058, -.006); bt.rotation.x = -.06; kn.add(bt); if (trim) mesh(lathe([[.052, -.024], [.0590, -.018], [.0625, .012], [.057, .018]], 1.02, 30), trim, bt); } },
    bracer(s, m, trim) { const el = J['el' + s], y = -(AT.wrL.x - AT.elL.x) + .012, g = mesh(lathe([[.036, y], [.0385, y + .004], [.0455, y + .13], [.043, y + .136]], 1.08, 28), m, el); for (const q of [y + .004, y + .13]) { const t = new THREE.TorusGeometry(q > y + .05 ? .0458 : .0385, .0024, 6, 32).rotateX(PI / 2); t.scale(1, 1, 1.08); mesh(t, trim, el, [0, q, 0]); } return g; },
    tint(o) { H.recolor = () => { if (o.lin) { U.lin.value.set(o.lin); M.ribbon.color.set(o.lin); } U.tr.value.set(o.gold || GOLD); M.gold.color.set(o.gold || GOLD); if (o.lea) U.lea.value.set(o.lea); if (o.inC) U.inC.value.set(o.inC); M.scab.color.set(o.scab || 0x101a1b); }; },
  }; return K;
}
const looks = {
  // A 달빛 망토: 상아색 옷 + 왼쪽 어깨만 덮는 비취 망토
  A(H, scene, AT, J) {
    const k = kit(H, scene, AT, J), { W, N, WR, M, at, cl, lea } = k, IV = 0xdcd5c8, JD = 0x0e6a55, INK = 0x24343a;
    const iv = cl(IV, { skin: 1 }), jd = cl(JD, {}), ink = lea(INK), gold = M.gold; k.tint({ lin: 0x12806a, inC: IV, lea: INK });
    k.puff(k.robe(), (x, y) => .008 + .010 * smooth(AT.elL.x - .02, WR, x) + .006 * smooth(W + .02, W + .2, y), (x, y) => y > W - .09 && x < WR - .02 && !(y > N + .008 && x < .065), iv);
    k.puff(k.legs(), (x, y) => .004, (x, y) => y > .1, cl(INK, { skin: 1, shade: '.08,.10,.12' }));
    k.cross(cl(0xd9e6df, {}), .012, .014, -1); k.cross(jd, .017, .019, 1); k.cross(gold, .0022, .0235, 1);
    k.wear(k.ring(W - .045, .030, .005, .017), ink); k.wear(k.ring(W - .072, .0026, .004, .021), gold); k.wear(k.ring(W - .017, .0026, .004, .021), gold);
    // 앞뒤 자락: 왼쪽은 길고 오른쪽은 짧다
    k.skirt(cl(IV, { trim: JD, tw: .022, cloud: 0x7fc4ac, cn: 3, cy: 4.4, lin: 0xbcd8cc }), { a0: -.55, a1: 1.9, len: .66, r1: .25, shape: (r, u, v) => { r.y -= v * .08 * Math.sin(u * PI * .6); } });
    k.skirt(cl(IV, { trim: JD, tw: .03, lin: 0xbcd8cc }), { a0: -2.2, a1: -.6, len: .36, r1: .215 }); k.skirt(cl(IV, { trim: JD, tw: .022, lin: 0xbcd8cc }), { a0: 2.0, a1: PI * 2 - 2.3, len: .56, r1: .25 });
    // 망토
    const y0 = N - .012 - AT.upper.y; const prof = new THREE.CatmullRomCurve3([[.078, .012], [.115, -.004], [.168, -.028], [.212, -.075], [.238, -.16], [.262, -.32], [.285, -.50], [.30, -.66]].map(q => V(q[0], q[1], 0)));
    k.skirt(cl(JD, { trim: 0xd8b56a, tw: .010, hem: 0x2fa88a, h0: .5, lin: 0xcfe7dc }), { anchor: J.upper, C: 38, R: 15, pleat: 5, hold: .05, a0: .30, a1: 3.75, shape: (r, u, v) => { const a = lerp(.30, 3.75, u), q = prof.getPoint(v), f = .016 * smooth(.25, 1, v) * cos(u * PI * 11), side = .5 + .5 * abs(sin(a)), rad = lerp(lerp(.080, .165, min(v * 2.2, 1)), q.x, side) + f; r.set(sin(a) * rad, y0 + q.y * lerp(.93, 1, side) - .02 * (1 - smooth(0, .15, v)) * max(cos(a), 0), cos(a) * rad * .86 + AT.neck.z - AT.upper.z); } });
    k.wear(k.ring(N - .004, .017, .006, .016, 0, -.012), jd); // 망토 깃
    { const c = [at(N - .028, .62, .032), at(N - .052, .2, .036), at(N - .062, -.25, .034), at(N - .050, -.7, .030)], g = new Sweep(24, 6).fill(new THREE.CatmullRomCurve3(c).getPoints(23), () => .0036, () => .0036, V(0, 0, 1)).geo; k.wear(g, gold); k.disc('upper', at(N - .030, .60, .036), .5, .021); }
    k.disc('hips', at(W - .055, .85, .034), .85, .040); for (const [i, l] of [[-1, .34], [1, .42]]) { const p = at(W - .092, .85 + i * .07, .036); k.chain('hips', [p.x - AT.hips.x, p.y - AT.hips.y, p.z - AT.hips.z], 11, l, .013, jd, { dir: [.2, -1, .25] }); }
    k.bracer('R', ink, gold); k.bracer('L', ink, gold); k.puff(k.legs(), () => .010, (x, y) => y > .1 && y < AT.knL.y + .03, cl(0xcfc7b8, { skin: 1, clip: `vR.y>${f3(AT.knL.y - .045)}` })); k.boots(lea(0xcfc7b8), jd);
  },
  // B 푸른 노을: 넓은 소매 도포, 비취색이 노을빛으로 번진다
  B(H, scene, AT, J) {
    const k = kit(H, scene, AT, J), { W, N, WR, M, at, cl, lea } = k, JD = 0x2a9a86, GLOW = 0xf09a80, WH = 0xdfd9d0, CO = 0xd9583f;
    const wh = cl(WH, { skin: 1 }), jd = cl(JD, { skin: 1, clip: `vR.z>0.&&abs(vR.x)<mix(.016,.076,smoothstep(${f3(W + .02)},${f3(N - .03)},vR.y))` }), co = cl(CO, {}), gold = M.gold; k.tint({ lin: CO, inC: WH, lea: 0x20443f });
    k.puff(k.robe(), () => .005, (x, y) => y > W - .09 && x < .16 && !(y > N + .010 && x < .065), wh);
    k.puff(k.robe(), (x, y) => .013 + .012 * smooth(AT.shL.x, AT.elL.x, x), (x, y, z) => y > W - .09 && x < AT.elL.x + .03 && !(y > N - .004 && x < .07) && !(z > 0 && x < lerp(.004, .060, smooth(W + .02, N - .03, y))), jd);
    k.puff(k.legs(), () => .004, (x, y) => y > .1, cl(WH, { skin: 1 }));
    k.cross(cl(WH, {}), .013, .011, -1, 0, 0, 6); k.cross(cl(WH, {}), .013, .014, 1, 0, 0, 6);
    for (const s of [-1, 1]) { const c = new THREE.CatmullRomCurve3([[N + .004, 2.7], [N + .003, 1.9], [N - .008, 1.2], [N - .06, .66], [N - .15, .42], [W + .05, .20], [W - .03, .10]].map(([y, a]) => at(y, a * s, .024))).getPoints(50); k.wear(new Sweep(c.length, 8).fill(c, () => .014, () => .0045, i => V(c[i].x, .012, c[i].z - .005).normalize()).geo, cl(0x11574b, {})); }
    k.wear(k.ring(W - .035, .044, .005, .022), co); k.wear(k.ring(W - .035, .0075, .004, .0285), gold); 
    k.skirt(cl(WH, { hem: 0xffd9c9, h0: .6, trim: 0xf0c0ac, tw: .01 }), { a0: -1.35, a1: 1.35, len: .80, r0: .128, r1: .235, pleat: 6, fold: .014 });
    k.skirt(cl(JD, { hem: GLOW, h0: .42, cloud: 0xfff1e4, cn: 7, cy: 3.6, lin: 0xffd8c6 }), { a0: .42, a1: PI * 2 - .42, C: 60, R: 13, len: .84, r1: .345, bk: .07, pleat: 10, fold: .016 });
    for (const s of ['R', 'L']) { k.sleeve(cl(JD, { hem: GLOW, h0: .42, lin: 0xffe3d6 }), s, { r0: .060, r1: .165, len: .42, top: .06, hold: .055, C: 33, R: 11 }); k.sleeve(cl(WH, {}), s, { r0: .046, r1: .075, len: .26, top: .0, hold: .16, fold: .004 }); }
    k.disc('hips', at(W - .035, 0, .036), 0, .032); for (const [x, l] of [[-.012, .46], [.012, .56]]) { const p = at(W - .065, x * 4, .036); k.chain('hips', [p.x - AT.hips.x + x, p.y - AT.hips.y, p.z - AT.hips.z], 13, l, .016, co, { dir: [x * 8, -1, .3] }); }
    // 등 뒤 큰 매듭
    { const p = at(W - .03, PI, .034), g = new THREE.Group(); g.position.copy(p).sub(AT.hips); J.hips.add(g); for (const s of [-1, 1]) mesh(sweepGeo([[0, 0, 0], [s * .07, .045, -.03], [s * .135, .02, -.035], [s * .10, -.035, -.03], [s * .01, -.005, -.005]], .024, .006, V(0, 0, -1), 24, 8, () => 1), co, g); mesh(new THREE.SphereGeometry(.02, 14, 10).scale(1, 1.1, .8), co, g, [0, 0, -.012]); for (const s of [-1, 1]) k.chain('hips', [p.x - AT.hips.x + s * .012, p.y - AT.hips.y - .012, p.z - AT.hips.z - .014], 13, .58 + s * .04, .022, co, { dir: [s * .3, -.8, -.6] }); }
    k.boots(lea(0xc9c0b4), null);
  },
  // C 비취 무복: 짧은 저고리, 부푼 흰 소매와 바지, 호박색 목도리
  C(H, scene, AT, J) {
    const k = kit(H, scene, AT, J), { W, N, WR, M, at, cl, lea } = k, JD = 0x11806a, WH = 0xddd6cb, AM = 0xe8952e, BR = 0x4a2f22, KN = AT.knL.y;
    const wh = cl(WH, { skin: 1 }), jd = cl(JD, { skin: 1, clip: `abs(vR.x)>${f3(AT.shL.x - .004)}+.02*smoothstep(${f3(AT.shL.y)},${f3(AT.shL.y - .12)},vR.y)` }), am = cl(AM, { lin: 0xc06f1c }), br = lea(BR), gold = M.gold; k.tint({ lin: AM, inC: WH, lea: BR, scab: 0x3a241b });
    k.puff(k.robe(), (x, y) => .006 + .040 * smooth(AT.shL.x + .02, AT.elL.x, x) * (1 - .8 * smooth(WR - .16, WR - .12, x)), (x, y) => y > W - .09 && x < WR - .06 && !(y > N + .008 && x < .065), cl(WH, { skin: 1, fold: `{float n=vn(vec2(atan(vR.y-${f3(AT.elL.y)},vR.z)*4.,vR.x*9.));diffuseColor.rgb*=.86+.2*smoothstep(.2,.8,n);}` }));
    k.puff(k.robe(), (x, y) => .015, (x, y, z) => y > W + .015 && x < AT.shL.x + .05 && !(y > N - .004 && x < .07) , jd);
    k.puff(k.legs(), (x, y) => .008 + .040 * smooth(AT.hips.y - .05, KN + .12, y) * smooth(KN - .10, KN - .02, y) , (x, y) => y > KN - .10, wh); k.puff(k.legs(), () => .004, (x, y) => y > .1 && y < KN, br);
    k.cross(cl(WH, {}), .012, .021, -1, 0, 0, 6); k.cross(cl(0x0a4c40, {}), .016, .026, 1);
    k.wear(k.ring(W + .016, .006, .004, .018), gold);
    // 어깨 날개
    for (const s of [-1, 1]) { const sh = J['sh' + (s < 0 ? 'R' : 'L')]; for (const [i, c] of [[0, 0x0a4c40], [1, JD]]) { const g = new THREE.SphereGeometry(.088 - i * .008, 22, 10, 0, PI * 2, 0, 1.15); g.scale(.92, .85, 1.05); const m = mesh(g, cl(c, { trim: 0xc79a4e, tw: .05 }), sh, [s * .004, -.040 + i * .022, 0]); m.rotation.z = -s * .55; } }
    k.wear(k.ring(W - .022, .036, .006, .018), br); k.wear(k.ring(W - .022, .009, .005, .025), am); k.wear(k.ring(W - .064, .011, .005, .022), br);
    k.skirt(cl(JD, { trim: 0xe9dfc6, tw: .02, cloud: 0xbfe8d8, cn: 2, cy: 3.6, lin: 0x0a4c40, wide: .3 }), { a0: -.50, a1: .50, C: 17, len: .62, r1: .22, pleat: 1, fold: .008 });
    k.skirt(cl(JD, { trim: 0xe9dfc6, tw: .02, cloud: 0xbfe8d8, cn: 2, cy: 3.6, lin: 0x0a4c40, wide: .3 }), { a0: PI - .62, a1: PI + .62, C: 19, len: .66, r1: .24, pleat: 1, fold: .008 });
    k.skirt(am, { a0: -2.3, a1: -.75, C: 21, len: .34, r0: .152, r1: .250, shape: (r, u, v) => { r.y -= v * .14 * u; } });
    // 목도리
    for (const [y, r, w] of [[.010, .078, .020], [-.012, .088, .022]]) { const c = Array.from({ length: 41 }, (_, i) => { const a = i / 40 * PI * 2; return V(sin(a) * r * 1.06, N + y - .016 * cos(a) + .006 * sin(a * 3 + y * 90), AT.neck.z + .004 + cos(a) * r * 1.0); }); k.wear(new Sweep(41, 10).fill(c, () => w, () => .011, i => V(c[i].x, .02, c[i].z - AT.neck.z).normalize()).geo, am); }
    for (const [x, l, w] of [[.03, .74, .042], [.075, .60, .036]]) k.chain('upper', [x, N - .012 - AT.upper.y, -.088], 15, l, w, am, { dir: [.35, -.55, -.9], stiff: .28, g: 7, air: 2.2, soft: .3, wf: u => .55 + .55 * smooth(0, .4, u) });
    k.disc('hips', at(W - .022, -.55, .036), -.55, .030); { const p = at(W - .055, -.55, .036); k.chain('hips', [p.x - AT.hips.x, p.y - AT.hips.y, p.z - AT.hips.z], 9, .22, .006, M.gold, {}); }
    k.bracer('R', br, gold); k.bracer('L', br, gold); k.boots(br, lea(0x6a4632));
  },
};
