# 운검록 완성본 설계서 (총괄)

브라우저에서 바로 되는 3인칭 무협 액션 RPG. Three.js r170, 빌드 없음, 외부 자원은 CC0/자체 제작만.
목표 분량: 6장, 약 1시간. 12명 플레이, 6개 지역, 지역마다 우두머리. 저장·이어하기·엔딩까지.

## 줄거리
운검문은 오래전 '흑무(黑霧)'를 다섯 봉인석에 가두었다. 흑무는 잊힌 사람의 원한이 안개가 된 것이고, 그 안에서 얼굴 없는 그림자 무사가 태어난다.
스승 백운선생이 사라진 밤 봉인이 깨진다. 막내 검객 운휘는 봉인석을 되찾으러 떠난다.
흑막은 천마 '흑야'. 정체는 스승의 사형 '백야'로, 스승은 흑무를 막으려고 사형을 안개와 함께 가두고 문파 기록에서 이름을 지웠다.
마지막에 운휘가 그의 이름을 불러 준다. 이름을 돌려받은 안개가 걷힌다. 주제: 이름을 불러 주는 일.

| 장 | 지역 id | 지역 | 분위기 | 일반 적 | 우두머리 | 합류 |
|---|---|---|---|---|---|---|
| 1 | danpung | 단풍숲 운검문 | 가을 해질녘 (지금 맵) | 그림자 무사·궁수 | 흑풍 검귀 | 홍길동 |
| 2 | cheongjuk | 청죽림 죽림촌 | 안개 낀 아침, 초록 대숲과 초가 | 죽창병·자객 | 죽엽 대호(그림자 호랑이) | 연리, 벽하 |
| 3 | seolsan | 설산 빙궁 | 눈보라 뒤 푸른 새벽, 얼음 궁 | 서리 방패병·술사 | 서린(결투) | 서린, 타일라 |
| 4 | jeoksa | 적사 사막 유적 | 붉은 노을 협곡, 무너진 석상 | 사막 도적·전갈 | 적비(결투) → 사막 거상 | 적비, 강무 |
| 5 | yeonhwa | 연화호 수상 시장 | 밤, 등불과 연꽃, 목교 | 등불 요괴·자객 | 등롱 무희 | 홍연, 묵란, 소소 |
| 6 | heukcheon | 흑천궁 | 검은 하늘, 보랏빛 번개, 부서진 궁 | 정예 혼합 | 천마 흑야 (2단계) | 령아(전투 전) |

## 새 인물 6 (모두 성인, 노출 없는 차림)
| id | 이름 | 무기 | 색 | 머리 바탕(CC0 VRoid) | 인상 | 기술 E / 오의 Q |
|---|---|---|---|---|---|---|
| seorin | 서린 瑞璘 | 장창 | 얼음 하늘·은·남색 | avatarsample_g | 말수 적은 빙궁의 창지기 | 빙맥창 / 설원만개 |
| gangmu | 강무 姜武 | 권갑 | 황토·금·짙은 갈 | sakurada_fumiriya | 호탕한 사막 표국 권사 | 붕산격 / 금강진파 |
| yeonri | 연리 連理 | 활 | 옅은 초록·상아 | avatarsample_d_darkness | 대숲을 지키는 긴 귀의 궁수 | 추풍시 / 만엽우 |
| jeokbi | 적비 赤緋 | 대도 | 진홍·흑·금 | avatarsample_f | 사막 도적단의 두령 | 염아참 / 적룡승천 |
| soso | 소소 素素 | 쌍단검 | 먹·분홍 | hairsample_female | 수상 시장의 날쌘 소매치기 | 월영질주 / 백화난무 |
| ryeonga | 령아 鈴兒 | 방울 지팡이 | 백·연보라·금 | avatarsample_d_0 | 흑무의 소리를 듣는 무녀 | 진혼령 / 천령강림 |

## 접속부 (이 약속을 지키면 서로의 파일을 고칠 일이 없다)

### 지역 — `src/world.js`(공용) + `src/areas/<id>.js`
- `AREAS[id] = { id, name, hanja, spawn:[x,z,yaw], arena:[x,z,r], camps:[[x,z],…4곳 이상, spawn에서 arena로 가는 순서], npc:[[x,z,yaw],…3곳 이상, 앞 두 곳은 spawn 근처], chests:[[x,z],…4곳], limit, exit:[x,z] }` 는 지역을 짓지 않고도 읽힌다.
- `buildWorld(scene, id='danpung')` → `W = { id, sky, sun, grassU:{uC,uP}, mood:{sun:세기, fog…}, minimap(ctx) , update?(dt, hero, cam), dispose() }`. 다시 부르기 전에 `dispose()`로 모든 메시·재질·텍스처·조명을 치운다. `scene.fog`도 지역이 정한다.
- 모듈 수준의 `groundAt(x,z)`, `pathX(z)`, `colliders`(같은 배열을 비우고 다시 채움), `SUN`(같은 벡터를 고침), `sunView`는 지금 지은 지역 것을 가리킨다.
- `W.minimap(ctx)`는 400×400, 1m = 2px, 가운데가 원점.

### 적 — `src/enemy.js`, `src/foes/*.js`, `src/threat.js`
- `makeFoe(scene, type, x, z, lv=1)` → `pos, yaw, home, hp, maxHp, atk, scale, name, elite(우두머리 여부), dead, deadT, state('idle'|'chase'|'wind'|'strike'|…), U.dis, U.warn, g`, 메서드 `spawn() hit(dmg, dir, force)→죽었으면 true, update(dt, G) place(bob) dispose()`. `noRespawn=true`면 죽은 뒤 돌아오지 않는다.
- 자세(기세) 게이지: `poise, maxPoise`, 0이 되면 `broken` 초 동안 비틀거리며 받는 피해 1.6배(피해 계산은 main이 함).
- `threat({G,hero,fx,sfx,groundAt,scene})` → `{ shoot({from,to|dir,speed,atk,size,color,homing}), zone({x,z,r,delay,atk,color,shape}), wave(...), update(dt), clear() }`. `G.threat`로 쓴다. 맞으면 `G.hurtHero({atk, dir, kb})`를 부른다(main이 제공, 무적·간파 처리).
- `Duelist`: `Hero`를 물려받은 인물 모델 하나를 받아 사람 우두머리로 움직인다. 인물 모델이 아직 없으면 `gildong`/`Hero`로 시험한다.

### 인물 — `src/roster/<id>.js`, `src/roster/index.js`, `src/arts.js`
- `ROSTER = [{ id, name, hanja, title, desc, e, q:[한글,한자], weapons, armors, icon, face:{hair,robe,trim}, load:()=>import('./<id>.js').then(m=>m.default) }]`, 클래스는 `Hero`를 물려받고 `clips`(a1~a5, skill, burst)를 가진다.
- 타격 시점 `hits:[{t, range, arc, mult, force, …}]`, 기술은 `cast` 시각에 `arts({G,hero,fx,sfx,strike,dust,chest,dirOf,groundAt,scene,model}).cast(clip)`가 불린다. clip에 `art:'이름'`을 단다. `update(dt)`, `clear()`도 있다.

### 총괄(main·ui·story·save) 
이야기, 임무, 대화창, 성장·장비·파티, 지역 이동, 소리·음악, 저장. 다른 분야는 `src/main.js`, `src/ui.js`, `index.html`, `src/style.css`, `src/data.js`를 고치지 않는다. 꼭 필요하면 보고에 적는다.

## 규칙
- 기존 6명의 겉모습과 1장 지역 그림은 바뀌면 안 된다.
- 한 화면의 삼각형·드로콜을 1장 지역 수준으로 유지한다(중급 노트북 60fps 목표, 휴대폰 30fps).
- 특정 상용 캐릭터와 닮게 만들지 않는다. 외부 파일은 CC0만, 출처를 README에 적는다.
- 눈에 보이는 작업은 게임 화면을 찍어 확인한다.
