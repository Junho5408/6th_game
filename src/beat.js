import { CLIPS } from './hero.js';

// 공격 박자: 짧고 빠르게 베고, 낮은 자세로 여운을 길게 둔다. 이어서 누르면 여운은 건너뛴다
const low = (p, d) => ({ ...p, off: [p.off[0], p.off[1] - d, p.off[2]], hpR: [p.hpR[0] - Math.sign(p.hpR[0] || 1) * -d * .9, ...p.hpR.slice(1)], knR: [p.knR[0] + d * 1.7, 0, 0], hpL: [p.hpL[0] + Math.sign(p.hpL[0] || 1) * d * .5, ...p.hpL.slice(1)], knL: [p.knL[0] + d * 1.5, 0, 0] });
const beat = (c, d, hold, fast = .8, o = {}) => { const k = c.keys, n = k.length - 2, hit = k[n], H = hit[0] * fast; return { ...c, ...o, dur: H + hold, cancel: c.cancel, keys: [...k.slice(0, n).map(([t, p]) => [t * fast, p]), [H, hit[1]], [H + .14, low(hit[1], d)], [H + hold, low(hit[1], d * .8)]], hits: c.hits.map(h => ({ ...h, t: h.t * fast })), move: [c.move[0] * fast, c.move[1], c.move[2] * 1.12] }; };
export const TCLIPS = { a1: beat(CLIPS.a1, .07, .62), a2: beat(CLIPS.a2, .06, .62), a3: beat(CLIPS.a3, .05, .7, .85, { shout: 1 }), a5: beat(CLIPS.a5, .04, .8, .8, { shout: 1, heavy: 1 }) };
