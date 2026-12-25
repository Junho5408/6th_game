// 저장: 이야기 진행, 성장, 보물, 파티. 기기 안(localStorage)에만 둔다
import { CHARS } from './data.js';
const KEY = 'ug.save', get = k => { try { return localStorage.getItem(k); } catch { return null; } };
export const MAXLV = 15, MAXUP = 10;
const fresh = () => ({ v: 1, ch: 0, step: 0, best: 0, lv: 1, exp: 0, ore: 0, pills: 3, own: ['unhwi'], party: ['unhwi'], gear: {}, open: {}, up: {}, chest: {}, trial: 0, end: false, time: 0 });
export const S = fresh();
export const hasSave = () => { try { return JSON.parse(get(KEY))?.v === 1; } catch { return false; } };
export function load() { try { const o = JSON.parse(get(KEY)); if (o?.v !== 1) return false; Object.assign(S, fresh(), o); const ok = id => CHARS.some(c => c.id === id); S.own = S.own.filter(ok); S.party = S.party.filter(id => S.own.includes(id)).slice(0, 4); if (!S.own.length) S.own = ['unhwi']; if (!S.party.length) S.party = [S.own[0]]; return true; } catch { return false; } }
export function save() { if (S.free) return; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { } }
export function reset() { for (const k in S) delete S[k]; Object.assign(S, fresh()); }
export function free() { reset(); S.free = true; S.lv = 6; S.pills = 9; S.own = CHARS.map(c => c.id); S.party = S.own.slice(0, 4); } // 연습장: 모두 열어 두고 저장하지 않는다
// 성장
export const need = lv => Math.round(120 * Math.pow(1.34, lv - 1)), grow = lv => Math.pow(1.115, lv - 1);
export function gainExp(n) { let up = 0; S.exp += n; while (S.lv < MAXLV && S.exp >= need(S.lv)) { S.exp -= need(S.lv); S.lv++; up++; } if (S.lv >= MAXLV) S.exp = Math.min(S.exp, need(S.lv)); return up; }
// 장비: 인물마다 첫 무기·방어구는 처음부터, 나머지는 보물 상자에서
export const owned = (c, t, i) => S.free || i === 0 || !!S.open[`${c.id}.${t}${i}`];
export const upOf = x => S.up[x.id] || 0, upCost = x => 2 + upOf(x) * 2, upMul = x => 1 + upOf(x) * .06;
export function forge(x) { const c = upCost(x); if (upOf(x) >= MAXUP || S.ore < c) return false; S.ore -= c; S.up[x.id] = upOf(x) + 1; return true; }
// 아직 없는 장비 하나: 데리고 있는 인물의 것부터
export function treasure(rnd = Math.random) {
  const L = []; for (const c of CHARS) if (S.own.includes(c.id)) for (const [t, A] of [['w', c.weapons], ['a', c.armors]]) A.forEach((x, i) => i && !S.open[`${c.id}.${t}${i}`] && L.push([c, t, i, x]));
  if (!L.length) return null; const p = L[(rnd() * L.length) | 0]; S.open[`${p[0].id}.${p[1]}${p[2]}`] = 1; return p;
}
