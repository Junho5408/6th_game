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
];
