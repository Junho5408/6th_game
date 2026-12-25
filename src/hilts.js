// 같은 뼈대의 칼이라도 이름에 맞는 막이와 장식을 단다: 연꽃, 초승달과 매화, 구름, 노을 햇살
import * as THREE from 'three';
import { V, sin, cos, PI, toon, mesh, sweepGeo } from './util.js';
const disc = (g, m, p, r, s = [1, 1, .3]) => { const o = mesh(new THREE.SphereGeometry(r, 14, 10), m, g, p); o.scale.set(...s); return o; };
const petal = (g, m, a, r, l, w, z, tilt) => { const q = new THREE.Group(); q.rotation.z = a; g.add(q); const o = mesh(new THREE.SphereGeometry(1, 12, 10), m, q, [0, r, z]); o.scale.set(w, l, .0055); o.rotation.x = tilt; return o; };
const arc = (g, m, r, a0, a1, w, z) => mesh(sweepGeo(Array.from({ length: 9 }, (_, i) => { const a = a0 + (a1 - a0) * i / 8; return [cos(a) * r, 0, z + sin(a) * r]; }), w, w * .8, V(0, 1, 0), 18, 7, u => .22 + sin(u * PI)), m, g);
const MAKE = {
  hongryeon(g) { const a = toon(0xa81c2c, { rim: .5, gloss: 1.2 }), b = toon(0xe05a5a, { rim: .5, gloss: 1.1 }), y = toon(0xe0b050, { rim: .4, metal: 1 }); for (let i = 0; i < 8; i++) petal(g, a, i * PI / 4, .034, .030, .0165, .058, -.55); for (let i = 0; i < 6; i++) petal(g, b, i * PI / 3 + .3, .021, .022, .013, .070, -.95); disc(g, y, [0, 0, .056], .021); for (let i = 0; i < 5; i++) petal(g, a, i * PI * .4, .012, .016, .010, -.146, .6); },
  wolbaek(g) { const s = toon(0xdfe4f2, { rim: .5, metal: 1 }), p = toon(0xf0a8c4, { rim: .5 }), y = toon(0xe8c878, { rim: .4 }); arc(g, s, .062, -PI * 1.06, PI * .06, .012, .108); for (const y1 of [-1, 1]) { const q = new THREE.Group(); q.position.set(0, y1 * .010, .052); q.rotation.x = -y1 * PI / 2; g.add(q); for (let i = 0; i < 5; i++) petal(q, p, i * PI * .4, .0125, .0098, .0088, .004, 0); disc(q, y, [0, 0, .008], .0056); } disc(g, s, [0, 0, -.146], .017, [1, 1, 1]); },
  jeogun(g) { const c = toon(0x8e2a26, { rim: .4, gloss: 1.1 }), y = toon(0xc99a4e, { rim: .4, metal: 1 }); for (let i = 0; i < 6; i++) disc(g, c, [cos(i * PI / 3) * .030, sin(i * PI / 3) * .030, .052], .021, [1, 1, .28]); disc(g, y, [0, 0, .056], .026, [1, 1, .26]); },
  geumha(g) { const y = toon(0xe6b450, { rim: .5, metal: 1 }), r = toon(0xd8694a, { rim: .5, gloss: 1.2 }); for (let i = 0; i < 12; i++) petal(g, y, i * PI / 6, .037, i % 2 ? .022 : .032, .0062, .056, -.25); disc(g, r, [0, 0, .056], .025, [1, 1, .5]); disc(g, r, [0, 0, -.146], .016, [1, 1, 1]); },
};
export function hilts(model, id) {
  for (const p of [model.sword, model.hilt]) {
    if (!p?.children) continue; const H = p.userData.hilts ||= {}; if (MAKE[id] && !H[id]) { H[id] = new THREE.Group(); H[id].userData.hilt = 1; p.add(H[id]); MAKE[id](H[id]); }
    for (const k in H) H[k].visible = k === id; const guard = /hongryeon|wolbaek|geumha|cheongpung|byeogok/.test(id) && p.children[2]; if (guard && !guard.userData.hilt) guard.visible = !MAKE[id];
  }
}
