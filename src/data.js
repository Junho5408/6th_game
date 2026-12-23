// 장비 데이터와 능력치 계산. 밸런스 조정은 이 파일만 고치면 됩니다.
export const BASE = { atk: 100, hp: 1200, def: 60, cr: 0.08, cd: 0.5 };

export const WEAPONS = [
  { id: 'cheongpung', name: '청풍검', hanja: '靑風劍', stars: 4, atk: 86, cr: 0.12, cd: 0,
    desc: '서늘한 바람을 머금은 검. 검기가 푸른 불꽃으로 타오른다.', passive: '치명타 확률이 높다',
    core: 0xd8f6ff, mid: 0x2f9dff, edge: 0x6a35ff, blade: 0xcfe6f5 },
  { id: 'hongryeon', name: '홍련검', hanja: '紅蓮劍', stars: 5, atk: 128, cr: 0, cd: 0.35,
    desc: '붉은 연꽃을 벼려 만든 마검. 한 번 베면 불씨가 남는다.', passive: '치명타 피해가 크다',
    core: 0xfff0c8, mid: 0xff5a1f, edge: 0xc0123c, blade: 0xf2c9b8 },
  { id: 'wolbaek', name: '월백검', hanja: '月白劍', stars: 5, atk: 104, cr: 0.06, cd: 0.15, regen: 1.6,
    desc: '달빛이 스민 은백의 검. 베는 순간 매화 향이 난다.', passive: '내공 회복 +60%',
    core: 0xffffff, mid: 0xffc6e4, edge: 0x9a7bff, blade: 0xf5f3ff },
];

export const ARMORS = [
  { id: 'heugun', name: '흑운포', hanja: '黑雲袍', stars: 4, hp: 300, def: 40, speed: 1.0,
    desc: '먹구름을 두른 듯한 검은 도포. 옷자락에 기운이 흐른다.', passive: '균형 잡힌 방어',
    robe: 0x343c6b, inner: 0xe9e6ee, trim: 0x9db0de, sash: 0x3a4a92, under: 0x8d9ac6, mantle: 0x1c2146, pants: 0x262a45, hem: 0x3f7bff, hem2: 0x9440ff, plate: false },
  { id: 'baekhak', name: '백학의', hanja: '白鶴衣', stars: 4, hp: 120, def: 18, speed: 1.14,
    desc: '학의 깃처럼 가벼운 흰 도포. 경공에 능한 이가 즐겨 입는다.', passive: '이동 속도 +14%',
    robe: 0xaaa6b4, inner: 0x9e2a38, trim: 0xc99a4e, sash: 0x9e2a38, under: 0xb7404c, mantle: 0x8a2230, pants: 0x4a3b46, hem: 0xff5c6e, hem2: 0xffb27a, plate: false },
  { id: 'jeokryong', name: '적룡갑', hanja: '赤龍甲', stars: 5, hp: 720, def: 95, speed: 0.95,
    desc: '용린을 엮어 어깨를 두른 전포. 무겁지만 든든하다.', passive: '생명력과 방어력이 크다',
    robe: 0x5e1722, inner: 0x1c1a22, trim: 0xd8a24a, sash: 0x2a2028, under: 0x2b2530, mantle: 0x241d26, pants: 0x1d1820, hem: 0xff9a2e, hem2: 0xff3b1f, plate: true },
];

export function computeStats(w, a) {
  return {
    atk: BASE.atk + w.atk, hp: BASE.hp + a.hp, def: BASE.def + a.def,
    cr: BASE.cr + w.cr, cd: BASE.cd + w.cd, speed: a.speed, regen: w.regen || 1,
  };
}
export function rollDamage(stats, mult, rnd = Math.random) {
  const crit = rnd() < stats.cr;
  return { crit, value: Math.round(stats.atk * mult * (crit ? 1 + stats.cd : 1) * (0.93 + rnd() * 0.14)) };
}
export const damageTaken = (raw, stats) => Math.round(raw * 200 / (200 + stats.def));
