// 적 능력치 표. lv마다 생명 12%, 공격 8% 오른다 (주인공 성장 폭과 맞춤)
export const FOES = {
  // 1장 단풍숲 — 보랏빛
  warrior: { name: '그림자 무사', hp: 2100, atk: 95, poise: 46, exp: 22, accent: 0xb03bff, chapter: 1, elite: false },
  archer: { name: '그림자 궁수', hp: 1450, atk: 82, poise: 30, exp: 24, accent: 0xb03bff, chapter: 1, elite: false },
  // 2장 청죽림 — 댓잎빛
  spear: { name: '죽창병', hp: 1850, atk: 98, poise: 44, exp: 25, accent: 0x7ddb3c, chapter: 2, elite: false },
  assassin: { name: '자객', hp: 1500, atk: 104, poise: 34, exp: 28, accent: 0x35d68a, chapter: 2, elite: false },
  // 3장 설산 — 얼음빛
  shield: { name: '서리 방패병', hp: 2600, atk: 100, poise: 78, exp: 32, accent: 0x55c8ff, chapter: 3, elite: false },
  caster: { name: '서리 술사', hp: 1500, atk: 96, poise: 32, exp: 30, accent: 0x6fb8ff, chapter: 3, elite: false },
  // 4장 적사 — 불모래빛
  bandit: { name: '사막 도적', hp: 2000, atk: 92, poise: 46, exp: 30, accent: 0xff7a26, chapter: 4, elite: false },
  scorpion: { name: '사막 전갈', hp: 2500, atk: 112, poise: 70, exp: 34, accent: 0xffa02e, chapter: 4, elite: false },
  // 5장 연화호 — 등불빛
  lantern: { name: '등불 요괴', hp: 1350, atk: 88, poise: 28, exp: 28, accent: 0xff9a3c, chapter: 5, elite: false },
  wraith: { name: '물귀신', hp: 2100, atk: 104, poise: 50, exp: 32, accent: 0x2fd6c0, chapter: 5, elite: false },
  // 6장 흑천궁 — 검보랏빛
  guard: { name: '흑천 금군', hp: 3100, atk: 116, poise: 86, exp: 42, accent: 0x9a4bff, chapter: 6, elite: false },
  mage: { name: '흑천 술사', hp: 1750, atk: 102, poise: 36, exp: 40, accent: 0xc04bff, chapter: 6, elite: false },
  // 우두머리
  heukpung: { name: '흑풍 검귀', hp: 32500, atk: 150, poise: 280, exp: 220, accent: 0xff5a1a, chapter: 1, elite: true, title: '바람을 삼킨 칼' },
  tiger: { name: '죽엽 대호', hp: 37000, atk: 152, poise: 320, exp: 260, accent: 0x9be83c, chapter: 2, elite: true, title: '대숲에 숨은 그림자 범' },
  seorin: { name: '서린', hp: 35500, atk: 146, poise: 290, exp: 280, accent: 0x7fd4ff, chapter: 3, elite: true, title: '빙궁의 창지기' },
  jeokbi: { name: '적비', hp: 35500, atk: 154, poise: 310, exp: 300, accent: 0xff3b2a, chapter: 4, elite: true, title: '사막 도적단의 두령' },
  colossus: { name: '사막 거상', hp: 44000, atk: 175, poise: 360, exp: 340, accent: 0xffb040, chapter: 4, elite: true, title: '무너진 왕의 돌' },
  dancer: { name: '등롱 무희', hp: 39000, atk: 142, poise: 280, exp: 360, accent: 0xff7a4a, chapter: 5, elite: true, title: '꺼지지 않는 춤' },
  heukya: { name: '천마 흑야', hp: 50500, atk: 165, poise: 380, exp: 600, accent: 0xa040ff, chapter: 6, elite: true, title: '이름을 잃은 자' },
};
export function power(type, lv = 1) { const T = FOES[type]; return { hp: Math.round(T.hp * 1.12 ** (lv - 1)), atk: Math.round(T.atk * 1.08 ** (lv - 1)), exp: Math.round(T.exp * 1.15 ** (lv - 1)) }; }
