// 적 만들기. makeFoe는 바로, makeFoeAsync는 인물 모델이 필요한 우두머리까지 모든 종류를 만든다
import { Foe } from './base.js';
import { FOES, power } from './table.js';
import { HEUKPUNG, COLOSSUS } from './bosses1.js';
import { TIGER, DANCER } from './bosses2.js';
import { SCORPION, LANTERN, WRAITH, GUARD, MAGE } from './types3.js';
import { SHIELD, CASTER, BANDIT } from './types2.js';
import { WARRIOR, ARCHER, SPEAR, ASSASSIN } from './types1.js';
const DEFS = { warrior: WARRIOR, archer: ARCHER, spear: SPEAR, assassin: ASSASSIN, shield: SHIELD, caster: CASTER, bandit: BANDIT, scorpion: SCORPION, lantern: LANTERN, wraith: WRAITH, guard: GUARD, mage: MAGE, heukpung: HEUKPUNG, colossus: COLOSSUS, tiger: TIGER, dancer: DANCER };
export { FOES, power, DEFS };
export function makeFoe(scene, type, x, z, lv = 1) { return new Foe(scene, type, x, z, lv, DEFS[type]); }
export async function makeFoeAsync(scene, type, x, z, lv = 1) { return makeFoe(scene, type, x, z, lv); }
