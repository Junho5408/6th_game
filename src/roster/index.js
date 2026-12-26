// 새 인물 명단. data.js가 CHARS 뒤에 이어 붙이고, main.js는 load()로 처음 고를 때 불러온다
const mod = p => p.then(m => m.default);
export const ROSTER = [
  { id: 'seorin', name: '서린', hanja: '瑞璘', title: '빙궁의 창지기', desc: '말수가 적다. 빙궁의 문을 혼자 지켜 온 창잡이로, 창끝이 지나간 자리에 서리가 핀다.', e: '빙맥창', q: ['설원만개', '雪原滿開'], icon: '璘', face: { hair: '#b9c9e2', robe: '#1d2a50', trim: '#c9d6e6' },
    weapons: [
      { id: 'binghon', icon: 'spear', name: '빙혼창', hanja: '氷魂槍', stars: 5, atk: 112, cr: .10, cd: .20, desc: '빙궁 깊은 곳의 만년빙을 깎아 날을 세운 장창.', passive: '고르게 강하다', core: 0xf2fbff, mid: 0x58b8ff, edge: 0x3a50d8, blade: 0xcfeaff },
      { id: 'seolyeong', icon: 'spear', name: '설영창', hanja: '雪影槍', stars: 4, atk: 92, cr: .16, cd: .05, desc: '눈 그림자처럼 소리 없이 뻗는 가벼운 창.', passive: '치명타 확률이 높다', core: 0xffffff, mid: 0x9ad8e8, edge: 0x5a7fc8, blade: 0xeaf4fa },
    ],
    armors: [
      { id: 'bingsu', name: '빙수의', hanja: '氷守衣', stars: 5, hp: 420, def: 56, speed: 1.02, desc: '빙궁 문지기의 정복. 남색 겉옷에 흰 여우 털을 둘렀다.', passive: '방어가 고르게 오른다', robe: 0x1a2748, inner: 0xd6dce8, trim: 0xaebdd0, sash: 0x34568a, pants: 0x1a2136, leather: 0xb9c2d2, hem: 0x58b8ff, hem2: 0x3a50d8 },
      { id: 'baekseol', name: '백설의', hanja: '白雪衣', stars: 4, hp: 260, def: 34, speed: 1.1, desc: '눈밭에서 몸을 감추는 흰 겉옷. 붉은 띠는 길잃은 이를 위한 표식이다.', passive: '걸음이 크게 빨라진다', robe: 0xb4bccb, inner: 0xdfe3ea, trim: 0x8d9cb4, sash: 0x8e2536, pants: 0x39404f, leather: 0x4a4f60, hem: 0x9ad8e8, hem2: 0x5a7fc8 },
    ], load: () => mod(import('./seorin.js')) },
  { id: 'jeokbi', name: '적비', hanja: '赤緋', title: '사막 도적단의 두령', desc: '빼앗되 굶기지 않는다. 사막의 붉은 깃발 아래 버려진 이들을 거둔 여두령이다.', e: '염아참', q: ['적룡승천', '赤龍昇天'], icon: '緋', face: { hair: '#6a1620', robe: '#8e1420', trim: '#e0b050' },
    weapons: [
      { id: 'jeokryong', icon: 'saber', name: '적룡도', hanja: '赤龍刀', stars: 5, atk: 128, cr: .05, cd: .25, desc: '용의 비늘을 녹여 벼렸다는 초승달 대도. 고리가 울면 불길이 따른다.', passive: '치명타 피해가 크다', core: 0xfff2c8, mid: 0xff6a24, edge: 0xc01818, blade: 0xd6d0d0 },
      { id: 'sapung', icon: 'saber', name: '사풍도', hanja: '沙風刀', stars: 4, atk: 104, cr: .08, cd: .10, regen: 1.3, desc: '모래바람에 닳아 결이 선 넓은 칼.', passive: '내공이 조금 빨리 찬다', core: 0xfff6d8, mid: 0xf0b040, edge: 0xb06020, blade: 0xd8ccb8 },
    ],
    armors: [
      { id: 'yeomhwa', name: '염화갑', hanja: '炎華甲', stars: 5, hp: 520, def: 72, speed: 1, desc: '진홍 비단 위에 금 비늘을 엮은 두령의 옷.', passive: '생명력과 방어력이 크다', robe: 0x661a22, inner: 0x1c181c, trim: 0xc8a566, sash: 0x7c2622, pants: 0x181316, leather: 0x2a1c1c, hem: 0xff6a24, hem2: 0xc01818 },
      { id: 'heuksa', name: '흑사의', hanja: '黑沙衣', stars: 4, hp: 320, def: 40, speed: 1.08, desc: '밤 사막을 건널 때 입는 검은 옷. 안감만 붉다.', passive: '걸음이 조금 빨라진다', robe: 0x2a2630, inner: 0x4a1620, trim: 0xb9b2a6, sash: 0x8e2030, pants: 0x1a171c, leather: 0x3a2c2a, hem: 0xf0b040, hem2: 0xb06020 },
    ], load: () => mod(import('./jeokbi.js')) },
  { id: 'yeonri', name: '연리', hanja: '連理', title: '대숲의 궁수', desc: '사람보다 오래 산 대숲의 지기. 활은 아직 살아 있어서 봄이면 잎이 돋는다.', e: '추풍시', q: ['만엽우', '萬葉雨'], icon: '連', face: { hair: '#a3b083', robe: '#4c6a3c', trim: '#c9b070' },
    weapons: [
      { id: 'saengmok', icon: 'bow', name: '생목궁', hanja: '生木弓', stars: 5, atk: 98, cr: .20, cd: .20, desc: '뿌리를 떠나서도 자라는 가지로 휜 활.', passive: '치명타 확률이 높다', core: 0xf6ffe0, mid: 0x7ed24a, edge: 0x2a8a4a, blade: 0xe4f0d0, wood: 0x7a5a3a },
      { id: 'heukjuk', icon: 'bow', name: '흑죽궁', hanja: '黑竹弓', stars: 4, atk: 88, cr: .10, cd: .10, regen: 1.3, desc: '검은 대나무를 불에 그을려 당긴 활.', passive: '내공이 조금 빨리 찬다', core: 0xf0fff8, mid: 0x4ac8a0, edge: 0x1f6a7a, blade: 0xd8e8e4, wood: 0x33302e },
    ],
    armors: [
      { id: 'jukyeop', name: '죽엽의', hanja: '竹葉衣', stars: 5, hp: 340, def: 42, speed: 1.08, desc: '댓잎을 본뜬 자락이 숲에 섞인다.', passive: '걸음이 조금 빨라진다', robe: 0x3a5230, inner: 0xd8d2bc, trim: 0xb9a468, sash: 0x5a6e42, pants: 0x39402e, leather: 0x5a3e2a, hem: 0x7ed24a, hem2: 0x2a8a4a },
      { id: 'danpung', name: '단풍의', hanja: '丹楓衣', stars: 4, hp: 260, def: 48, speed: 1.02, desc: '가을 숲에서 입는 사냥옷.', passive: '방어력이 크다', robe: 0x7a4422, inner: 0xd6c8a8, trim: 0xc09a58, sash: 0x8a6a34, pants: 0x3a3028, leather: 0x3e2c22, hem: 0xf0a040, hem2: 0xb05020 },
    ], load: () => mod(import('./yeonri.js')) },
  { id: 'gangmu', name: '강무', hanja: '姜武', title: '사막 표국의 권사', desc: '맡은 짐은 산이 막아도 나른다. 웃음소리가 주먹보다 먼저 도착하는 사내다.', e: '붕산격', q: ['금강진파', '金剛震破'], icon: '姜', face: { hair: '#4a3022', robe: '#8a6430', trim: '#c49a50' },
    weapons: [
      { id: 'geumgang', icon: 'fist', name: '금강권갑', hanja: '金剛拳甲', stars: 5, atk: 116, cr: .10, cd: .15, regen: 1.3, desc: '산줄기를 새긴 무쇠 권갑. 부딪칠수록 금빛이 돈다.', passive: '내공이 조금 빨리 찬다', core: 0xfff4c8, mid: 0xf4b02c, edge: 0xb0601c, blade: 0xf0d8a0, metal: 0xc49a50 },
      { id: 'cheolsan', icon: 'fist', name: '철산권갑', hanja: '鐵山拳甲', stars: 4, atk: 100, cr: .05, cd: .15, desc: '금빛 판에 검은 쇠 테를 두른 권갑.', passive: '치명타 피해가 크다', core: 0xf4f0ff, mid: 0xc88a5a, edge: 0x6a4a8a, blade: 0xd0c8c4, metal: 0x3e3b42 },
    ],
    armors: [
      { id: 'hwangsa', name: '황사포', hanja: '黃沙袍', stars: 5, hp: 640, def: 88, speed: .98, desc: '모래빛 장포. 팔은 진작에 뜯어 버렸다.', passive: '생명력과 방어력이 아주 크다', robe: 0x755a36, inner: 0x2c2624, trim: 0xb98f48, sash: 0x7a3420, pants: 0x3a302a, leather: 0x46301f, hem: 0xf4b02c, hem2: 0xb0601c },
      { id: 'pyosa', name: '표사복', hanja: '鏢師服', stars: 4, hp: 460, def: 60, speed: 1.05, desc: '표국 사람들이 입는 쪽빛 겉옷.', passive: '걸음이 조금 빨라진다', robe: 0x3c4c5c, inner: 0x2a2422, trim: 0xa89468, sash: 0x8a5a2a, pants: 0x35302c, leather: 0x3a2c24, hem: 0xc88a5a, hem2: 0x6a4a8a },
    ], load: () => mod(import('./gangmu.js')) },
  { id: 'soso', name: '소소', hanja: '素素', title: '수상 시장의 소매치기', desc: '물 위의 시장에서 자란 아가씨. 훔친 것은 꼭 더 필요한 사람 주머니에서 발견된다.', e: '월영질주', q: ['백화난무', '百花亂舞'], icon: '素', face: { hair: '#2a2632', robe: '#2c2836', trim: '#e07aa0' },
    weapons: [
      { id: 'hwajeop', icon: 'dagger', name: '화접쌍도', hanja: '花蝶雙刀', stars: 5, atk: 92, cr: .24, cd: .20, desc: '나비 날개처럼 휜 한 쌍의 단검.', passive: '치명타 확률이 아주 높다', core: 0xfff0f6, mid: 0xff6aa8, edge: 0xa02a8a, blade: 0xe6e0e6 },
      { id: 'mureung', icon: 'dagger', name: '물비늘', hanja: '水鱗雙刀', stars: 4, atk: 82, cr: .14, cd: .05, regen: 1.4, desc: '등불 비친 강물처럼 번득인다.', passive: '내공이 조금 빨리 찬다', core: 0xf0ffff, mid: 0x5ad0e0, edge: 0x4a5ad0, blade: 0xd8eaf0 },
    ],
    armors: [
      { id: 'yahaeng', name: '야행복', hanja: '夜行服', stars: 5, hp: 260, def: 32, speed: 1.14, desc: '밤길용 먹빛 저고리. 목도리만은 양보하지 못한다.', passive: '걸음이 아주 빨라진다', robe: 0x24202c, inner: 0xd8ccd0, trim: 0xc9a08c, sash: 0x9c4a68, pants: 0x4c4658, leather: 0x3a2c30, hem: 0xff6aa8, hem2: 0xa02a8a },
      { id: 'suhyang', name: '수향의', hanja: '水鄕衣', stars: 4, hp: 220, def: 28, speed: 1.1, desc: '물가 마을의 쪽빛 나들이옷.', passive: '걸음이 크게 빨라진다', robe: 0x2c4a5c, inner: 0xdcdcd4, trim: 0xb8a878, sash: 0xb8763a, pants: 0x46505a, leather: 0x3c342e, hem: 0x5ad0e0, hem2: 0x4a5ad0 },
    ], load: () => mod(import('./soso.js')) },
  { id: 'ryeonga', name: '령아', hanja: '鈴兒', title: '방울 무녀', desc: '검은 안개 속에서 남들이 듣지 못하는 소리를 듣는다. 방울로 답하고, 달래서 보낸다.', e: '진혼령', q: ['천령강림', '天鈴降臨'], icon: '鈴', face: { hair: '#4e4560', robe: '#e4deea', trim: '#d0b070' },
    weapons: [
      { id: 'cheonryeong', icon: 'staff', name: '천령장', hanja: '天鈴杖', stars: 5, atk: 100, cr: .12, cd: .15, regen: 1.4, desc: '여섯 방울이 서로 다른 음으로 우는 지팡이.', passive: '내공이 빨리 찬다', core: 0xfcf4ff, mid: 0xb07cff, edge: 0x5a48d8, blade: 0xe8dcf8 },
      { id: 'geumeum', icon: 'staff', name: '금음장', hanja: '金音杖', stars: 4, atk: 90, cr: .10, cd: .15, desc: '맑은 쇳소리로 길을 여는 지팡이.', passive: '고르게 강하다', core: 0xfffbe8, mid: 0xf4c860, edge: 0xc07a3a, blade: 0xf0e4c8 },
    ],
    armors: [
      { id: 'baekryeong', name: '백령의', hanja: '白鈴衣', stars: 5, hp: 380, def: 46, speed: 1.03, desc: '의식 때 입는 흰 겉옷과 연보라 치마.', passive: '방어가 고르게 오른다', robe: 0xdcd6e0, inner: 0xe8e2ea, trim: 0xc0a060, sash: 0x54466e, pants: 0x8e84a6, leather: 0x4a3a62, hem: 0xb07cff, hem2: 0x5a48d8 },
      { id: 'hongmu', name: '홍무복', hanja: '紅巫服', stars: 4, hp: 300, def: 36, speed: 1.06, desc: '큰 굿판에서 입는 붉은 치마.', passive: '걸음이 조금 빨라진다', robe: 0xe0dad2, inner: 0xe8e2da, trim: 0xc8a050, sash: 0x3c3848, pants: 0x9a3430, leather: 0x3a2c34, hem: 0xf4c860, hem2: 0xc07a3a },
    ], load: () => mod(import('./ryeonga.js')) },
];
// 싸우지 않는 인물. 명단에는 넣지 않고 이야기 장면에서만 불러 쓴다
export const NPC = { master: { id: 'master', name: '백운선생', hanja: '白雲先生', face: { hair: '#dfe1e2', robe: '#a3a29e', trim: '#9aa4a8' }, load: () => mod(import('./master.js')) } };
