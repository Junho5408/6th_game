// 새 인물 명단. data.js가 CHARS 뒤에 이어 붙이고, main.js는 load()로 처음 고를 때 불러온다
const mod = p => p.then(m => m.default);
export const ROSTER = [
  { id: 'seorin', name: '서린', hanja: '瑞璘', title: '빙궁의 창지기', desc: '말수가 적다. 빙궁의 문을 혼자 지켜 온 창잡이로, 창끝이 지나간 자리에 서리가 핀다.', e: '빙맥창', q: ['설원만개', '雪原滿開'], icon: '璘', face: { hair: '#b9c9e2', robe: '#1d2a50', trim: '#c9d6e6' },
    weapons: [
      { id: 'binghon', icon: 'spear', name: '빙혼창', hanja: '氷魂槍', stars: 5, atk: 112, cr: .10, cd: .20, desc: '빙궁 깊은 곳의 만년빙을 깎아 날을 세운 장창.', passive: '고르게 강하다', core: 0xf2fbff, mid: 0x58b8ff, edge: 0x3a50d8, blade: 0xcfeaff },
      { id: 'seolyeong', icon: 'spear', name: '설영창', hanja: '雪影槍', stars: 4, atk: 92, cr: .16, cd: .05, desc: '눈 그림자처럼 소리 없이 뻗는 가벼운 창.', passive: '치명타 확률이 높다', core: 0xffffff, mid: 0x9ad8e8, edge: 0x5a7fc8, blade: 0xeaf4fa },
    ],
    armors: [
      { id: 'bingsu', name: '빙수의', hanja: '氷守衣', stars: 5, hp: 420, def: 56, speed: 1.02, desc: '빙궁 문지기의 정복. 남색 겉옷에 흰 여우 털을 둘렀다.', passive: '균형 잡힌 방어', robe: 0x1a2748, inner: 0xd6dce8, trim: 0xaebdd0, sash: 0x34568a, pants: 0x1a2136, leather: 0xb9c2d2, hem: 0x58b8ff, hem2: 0x3a50d8 },
      { id: 'baekseol', name: '백설의', hanja: '白雪衣', stars: 4, hp: 260, def: 34, speed: 1.1, desc: '눈밭에서 몸을 감추는 흰 겉옷. 붉은 띠는 길잃은 이를 위한 표식이다.', passive: '이동 속도 +10%', robe: 0xb4bccb, inner: 0xdfe3ea, trim: 0x8d9cb4, sash: 0x8e2536, pants: 0x39404f, leather: 0x4a4f60, hem: 0x9ad8e8, hem2: 0x5a7fc8 },
    ], load: () => mod(import('./seorin.js')) },
  { id: 'jeokbi', name: '적비', hanja: '赤緋', title: '사막 도적단의 두령', desc: '빼앗되 굶기지 않는다. 사막의 붉은 깃발 아래 버려진 이들을 거둔 여두령이다.', e: '염아참', q: ['적룡승천', '赤龍昇天'], icon: '緋', face: { hair: '#6a1620', robe: '#8e1420', trim: '#e0b050' },
    weapons: [
      { id: 'jeokryong', icon: 'saber', name: '적룡도', hanja: '赤龍刀', stars: 5, atk: 128, cr: .05, cd: .25, desc: '용의 비늘을 녹여 벼렸다는 초승달 대도. 고리가 울면 불길이 따른다.', passive: '치명타 피해가 크다', core: 0xfff2c8, mid: 0xff6a24, edge: 0xc01818, blade: 0xd6d0d0 },
      { id: 'sapung', icon: 'saber', name: '사풍도', hanja: '沙風刀', stars: 4, atk: 104, cr: .08, cd: .10, regen: .3, desc: '모래바람에 닳아 결이 선 넓은 칼.', passive: '타격 시 기력 회복', core: 0xfff6d8, mid: 0xf0b040, edge: 0xb06020, blade: 0xd8ccb8 },
    ],
    armors: [
      { id: 'yeomhwa', name: '염화갑', hanja: '炎華甲', stars: 5, hp: 520, def: 72, speed: 1, desc: '진홍 비단 위에 금 비늘을 엮은 두령의 옷.', passive: '단단하고 화려하다', robe: 0x661a22, inner: 0x1c181c, trim: 0xc8a566, sash: 0x7c2622, pants: 0x181316, leather: 0x2a1c1c, hem: 0xff6a24, hem2: 0xc01818 },
      { id: 'heuksa', name: '흑사의', hanja: '黑沙衣', stars: 4, hp: 320, def: 40, speed: 1.08, desc: '밤 사막을 건널 때 입는 검은 옷. 안감만 붉다.', passive: '이동 속도 +8%', robe: 0x2a2630, inner: 0x4a1620, trim: 0xb9b2a6, sash: 0x8e2030, pants: 0x1a171c, leather: 0x3a2c2a, hem: 0xf0b040, hem2: 0xb06020 },
    ], load: () => mod(import('./jeokbi.js')) },
];
