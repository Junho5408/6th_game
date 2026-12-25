// 적 만들기. makeFoe는 바로, makeFoeAsync는 인물 모델이 필요한 우두머리(서린·적비·흑야)까지 모든 종류를 만든다
import { Foe } from './base.js';
import { FOES, power } from './table.js';
import { HEUKPUNG, COLOSSUS } from './bosses1.js';
import { TIGER, DANCER } from './bosses2.js';
import { SCORPION, LANTERN, WRAITH, GUARD, MAGE } from './types3.js';
import { SHIELD, CASTER, BANDIT } from './types2.js';
import { WARRIOR, ARCHER, SPEAR, ASSASSIN } from './types1.js';
const DEFS = { warrior: WARRIOR, archer: ARCHER, spear: SPEAR, assassin: ASSASSIN, shield: SHIELD, caster: CASTER, bandit: BANDIT, scorpion: SCORPION, lantern: LANTERN, wraith: WRAITH, guard: GUARD, mage: MAGE, heukpung: HEUKPUNG, tiger: TIGER, colossus: COLOSSUS, dancer: DANCER }, DUEL = new Set(['seorin', 'jeokbi', 'heukya']), specs = {};
export { FOES, power, DEFS };
// 결투형 우두머리의 모델을 미리 불러 둔다
export async function preloadFoe(type) { if (!DUEL.has(type) || specs[type]) return; const D = await import('./duelist.js'); specs[type] = type === 'heukya' ? (await import('./heukya.js')).heukyaSpec() : await D.duelSpec(type); specs[type].Class = D.Duelist; }
export function makeFoe(scene, type, x, z, lv = 1) {
  if (DUEL.has(type)) { const s = specs[type]; if (!s) throw new Error(`${type}: 모델이 아직 없다. makeFoeAsync를 쓰거나 먼저 preloadFoe('${type}')를 기다릴 것`); return new s.Class(scene, type, x, z, lv, s); }
  if (!DEFS[type]) throw new Error('모르는 적: ' + type); return new Foe(scene, type, x, z, lv, DEFS[type]);
}
export async function makeFoeAsync(scene, type, x, z, lv = 1) { await preloadFoe(type); return makeFoe(scene, type, x, z, lv); }
