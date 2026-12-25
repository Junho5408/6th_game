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

// 홍길동: 환도 두 자루와 무복 세 벌
const HWANDO = [
  { id: 'hwalbin', name: '활빈도', hanja: '活貧刀', stars: 5, atk: 98, cr: 0.16, cd: 0.1,
    desc: '활빈당의 이름을 새긴 환도. 도술이 옥빛 안개로 번진다.', passive: '치명타 확률이 높다',
    core: 0xe8fff6, mid: 0x25d8a4, edge: 0x1b6fb0, blade: 0xcfdcd8 },
  { id: 'jeogun', name: '적운도', hanja: '赤雲刀', stars: 4, atk: 118, cr: 0.02, cd: 0.3,
    desc: '붉은 구름을 부른다는 환도. 묵직하게 베어 넘긴다.', passive: '치명타 피해가 크다',
    core: 0xfff0d8, mid: 0xff4a32, edge: 0x8a1238, blade: 0xe6d2c8 },
];
const MUBOK = [
  { id: 'yahaeng', name: '먹빛 야행복', hanja: '夜行服', stars: 5, hp: 220, def: 30, speed: 1.1,
    desc: '밤을 타는 의적의 쾌자. 네 갈래로 트여 걸음을 막지 않는다.', passive: '이동 속도 +10%',
    robe: 0x24262f, inner: 0xb8b09f, trim: 0x8d9097, sash: 0xa31722, under: 0x9a9385, pants: 0x33343c, leather: 0x3a261c, wrap: 0x8f8878, jade: 0x59d3a6, hem: 0x9e1a26, hem2: 0x4a1020 },
  { id: 'jjokbit', name: '쪽빛 유랑복', hanja: '藍風服', stars: 4, hp: 300, def: 42, speed: 1.05,
    desc: '깊은 쪽물을 들인 삼베 쾌자. 팔도를 떠돌던 때 입었다.', passive: '균형 잡힌 방어',
    robe: 0x1c2950, inner: 0xbab6ac, trim: 0x8ea3c4, sash: 0x1f8f78, under: 0x9c9c98, pants: 0x2a2d3c, leather: 0x40291b, wrap: 0x8a8c8c, jade: 0xe9c27a, hem: 0x1f9a86, hem2: 0x14406a },
  { id: 'hoeyeong', name: '잿빛 분신복', hanja: '灰影服', stars: 4, hp: 420, def: 58, speed: 1.0,
    desc: '재처럼 흐린 색이라 분신과 본체를 가려내기 어렵다.', passive: '생명력이 크다',
    robe: 0x4a4b52, inner: 0xc4bdb0, trim: 0xb7b2a8, sash: 0x7c1420, under: 0xa39c90, pants: 0x2b2b31, leather: 0x2e211c, wrap: 0x77736c, jade: 0x59d3a6, hem: 0x8c1a28, hem2: 0x2c2a36 },
];
// 타일라: 검 두 자루와 겉옷 두 벌
const STAR = [
  { id: 'juhwang', name: '주황 성광검', hanja: '星光劍', stars: 5, atk: 112, cr: 0.12, cd: 0.12,
    desc: '손안에 접혀 있다가 빛처럼 뻗어 나오는 외날검.', passive: '치명타 확률이 높다',
    core: 0xfff0d0, mid: 0xff7a2a, edge: 0xb0203a, blade: 0x2a2d40 },
  { id: 'cheonghwang', name: '청백 성광검', hanja: '星霜劍', stars: 4, atk: 94, cr: 0.04, cd: 0.3,
    desc: '서리처럼 푸른 빛을 두른 외날검.', passive: '치명타 피해가 크다',
    core: 0xe8f8ff, mid: 0x4aa8ff, edge: 0x5a48e0, blade: 0x2a2d40 },
];
const COAT = [
  { id: 'hangseong', name: '항성 외투', hanja: '恒星外套', stars: 5, hp: 260, def: 36, speed: 1.08,
    desc: '주황 테를 두른 남색 외투. 원작 그대로의 차림이다.', passive: '이동 속도 +8%',
    robe: 0x33364c, inner: 0x9cc4ee, trim: 0xe08038, sash: 0x1d1f2a, hem: 0xe08038 },
  { id: 'simya', name: '심야 외투', hanja: '深夜外套', stars: 4, hp: 420, def: 58, speed: 1.0,
    desc: '검게 물들이고 붉은 테를 두른 외투.', passive: '생명력이 크다',
    robe: 0x24232b, inner: 0x9a9aa8, trim: 0xa82234, sash: 0x141318, hem: 0xb02438, tint: 0xa89aa4, dye: true },
];
// 벽하: 검 두 자루와 롱코트 두 벌
const JADE = [
  { id: 'byeogok', name: '벽옥검', hanja: '碧玉劍', stars: 5, atk: 116, cr: 0.1, cd: 0.18,
    desc: '비취를 박은 곧은 검. 벤 자리에 푸른 안개가 남는다.', passive: '고르게 강하다',
    core: 0xe6fff4, mid: 0x1fc795, edge: 0x0c5f78, blade: 0xcfe0da },
  { id: 'geumha', name: '금하검', hanja: '金霞劍', stars: 5, atk: 98, cr: 0.05, cd: 0.1, regen: 1.6,
    desc: '노을빛 금을 입힌 검. 휘두를수록 기운이 차오른다.', passive: '내공 회복 +60%',
    core: 0xfff6d8, mid: 0xf0a83a, edge: 0xa8481c, blade: 0xe9dfca },
];
const LONG = [
  { id: 'simrok', name: '월백 망토', hanja: '月白披風', stars: 5, hp: 320, def: 44, speed: 1.06,
    desc: '달빛 같은 상아색 옷에 한쪽 어깨만 덮는 비취 망토.', passive: '이동 속도 +6%',
    robe: 0x0e6a55, inner: 0xcfc8ba, trim: 0xc79a4e, sash: 0x14141a, hem: 0x12a57e, lining: 0xa9d4c4, leather: 0x24343a },
  { id: 'hwayeong', name: '화영 망토', hanja: '花影披風', stars: 4, hp: 480, def: 62, speed: 1.0,
    desc: '꽃 그림자를 닮은 포도주색 망토를 두른 예장.', passive: '생명력이 크다',
    robe: 0x7a1c34, inner: 0xd6cbc4, trim: 0xc79a4e, sash: 0x1e1418, hem: 0xa3243c, lining: 0xdcaeb0, leather: 0x2c1f26 },
];
// 홍연: 장죽 두 자루와 예복 두 벌
const PIPE = [
  { id: 'hongyeonjuk', name: '홍연죽', hanja: '紅煙竹', stars: 5, atk: 120, cr: 0.12, cd: 0.15,
    desc: '먹칠한 대에 금 대통을 물린 긴 장죽. 불씨가 꺼지지 않는다.', passive: '고르게 강하다',
    core: 0xfff0dc, mid: 0xff5a2c, edge: 0x7a1c3a, blade: 0x1a1216 },
  { id: 'jayeonjuk', name: '자연죽', hanja: '紫煙竹', stars: 4, atk: 100, cr: 0.06, cd: 0.1, regen: 1.6,
    desc: '보랏빛 연기가 감도는 장죽. 휘두를수록 기운이 차오른다.', passive: '내공 회복 +60%',
    core: 0xf6e8ff, mid: 0xa860ff, edge: 0x3c1c70, blade: 0x1a1216 },
];
const PEONY = [
  { id: 'moran', name: '모란 장포', hanja: '牡丹長袍', stars: 5, hp: 280, def: 38, speed: 1.05,
    desc: '다홍 비단에 모란을 수놓은 장포. 원화 그대로의 차림이다.', passive: '이동 속도 +5%',
    robe: 0x7a1c22, inner: 0xe6dccd, trim: 0xb98d4a, sash: 0x1b181c, hem: 0xb0302c },
  { id: 'jaran', name: '자란 장포', hanja: '紫蘭長袍', stars: 4, hp: 460, def: 60, speed: 1.0,
    desc: '같은 자수를 짙은 보랏빛으로 물들인 장포.', passive: '생명력이 크다',
    robe: 0x4a2a6a, inner: 0xe6dccd, trim: 0xb98d4a, sash: 0x1b181c, hem: 0x6a3a96, tint: 0x5e2f8c },
];
// 묵란: 쇠부채 두 자루와 장의 두 벌
const FAN = [
  { id: 'nanyeong', name: '난영선', hanja: '蘭影扇', stars: 5, atk: 114, cr: 0.14, cd: 0.14,
    desc: '먹빛 비단에 난초를 그린 쇠부채. 살마다 은실이 감겨 있다.', passive: '치명타 확률이 높다',
    core: 0xeefcff, mid: 0x35bcc0, edge: 0x14405e, blade: 0xaeb9c2 },
  { id: 'wolsa', name: '월사선', hanja: '月絲扇', stars: 4, atk: 98, cr: 0.06, cd: 0.1, regen: 1.6,
    desc: '달무리를 그린 옅은 부채. 실을 감을수록 기운이 차오른다.', passive: '내공 회복 +60%',
    core: 0xf4f2ff, mid: 0x8f9cf0, edge: 0x2c2c6a, blade: 0xc4c8dc },
];
const INK = [
  { id: 'mukcheong', name: '묵청 장의', hanja: '墨靑長衣', stars: 5, hp: 270, def: 36, speed: 1.07,
    desc: '먹빛 겉옷을 한쪽으로 길게 여미고 청록 비단을 받쳐 입었다.', passive: '이동 속도 +7%',
    robe: 0x212a38, inner: 0xc9d2d4, trim: 0xaeb9c2, sash: 0x1b4f5e, hem: 0x1b4f5e },
  { id: 'jamyeong', name: '자명 장의', hanja: '紫冥長衣', stars: 4, hp: 450, def: 58, speed: 1.0,
    desc: '같은 옷을 어스름 녘의 보랏빛 비단으로 지었다.', passive: '생명력이 크다',
    robe: 0x292338, inner: 0xd2ccd6, trim: 0xb9b2c6, sash: 0x4b3a7a, hem: 0x4b3a7a },
];
import { ROSTER } from './roster/index.js';
export const CHARS = [
  { id: 'unhwi', name: '운휘', hanja: '雲輝', title: '구름을 베는 검', desc: '검기를 날려 넓게 베는 검객. 만 자루 검을 불러 내리꽂는다.', e: '청명검기', q: ['만검귀종', '萬劍歸宗'], weapons: WEAPONS, armors: ARMORS },
  { id: 'gildong', name: '홍길동', hanja: '洪吉童', title: '팔도를 누비는 의적', desc: '분신과 함께 달려드는 도술 검객. 여덟 분신이 사방에서 몰아친다.', e: '분신술', q: ['팔도분신', '八道分身'], weapons: HWANDO, armors: MUBOK, hat: true },
  { id: 'taila', name: '타일라', hanja: 'TAILA', title: '별빛을 뽑는 검', desc: '빠르게 베고 낮게 멈추는 검객. 원작 모델: Partaevil (CC BY 4.0)', e: '성광참', q: ['유성검우', '流星劍雨'], weapons: STAR, armors: COAT },
  { id: 'byeokha', name: '벽하', hanja: '碧霞', title: '푸른 노을의 호위무사', desc: '은발의 발도술 검객. 스쳐 지나간 뒤 칼을 넣는 순간 베인 자국이 터진다. 얼굴 원작: Partaevil (CC BY 4.0), 변형함', e: '벽하참', q: ['비취검림', '翡翠劍林'], weapons: JADE, armors: LONG },
  { id: 'hongyeon', name: '홍연', hanja: '紅煙', title: '붉은 연기를 부리는 이', desc: '긴 장죽을 휘두르는 연기술사. 불씨가 지나간 자리에 붉은 연기가 남는다.', e: '홍연파', q: ['만개홍련', '滿開紅蓮'], weapons: PIPE, armors: PEONY },
  { id: 'mukran', name: '묵란', hanja: '墨蘭', title: '실 끝을 쥔 정보상', desc: '늘 웃고 있어 속을 알 수 없는 정보상. 은실로 적을 한데 끌어모아 쇠부채로 벤다. 몸 바탕: VRoid 샘플 (CC0), 변형함', e: '은사견', q: ['천사만루', '千絲萬縷'], weapons: FAN, armors: INK },
  ...ROSTER,
];
