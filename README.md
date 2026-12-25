# 운검록 — 무협 액션 테스트판

원신풍 카툰 렌더링으로 만든 3인칭 무협 검사 조작 프로토타입입니다. Three.js로 브라우저에서 바로 실행되며, 의상·무기·배경·애니메이션·이펙트·효과음은 모두 코드로 만들었습니다. 캐릭터 모델의 출처와 사용 조건은 아래 '캐릭터 모델'에 있습니다.

## 실행

빌드 과정은 없습니다. 정적 서버로 폴더를 열면 됩니다.

```bash
python3 -m http.server 8000
```

그다음 브라우저에서 `http://localhost:8000` 을 엽니다. (`index.html`을 더블클릭하면 모듈 보안 정책 때문에 열리지 않습니다.)

## 조작

| 키 | 동작 |
|---|---|
| WASD / 마우스 / 휠 | 이동 / 시점 / 거리 |
| 좌클릭 | 5연격 |
| Shift | 회피, 꾹 누르면 경공 질주 |
| Space | 도약 → 2단 도약 → 꾹 눌러 활공 |
| E / Q (Q는 내공 100 필요) | 운휘: 청명검기 / 만검귀종, 홍길동: 분신술 / 팔도분신, 타일라: 성광참 / 유성검우, 벽하: 벽하참 / 비취검림, 묵란: 은사견 / 천사만루 |
| 1 ~ 6 | 운휘 / 홍길동 / 타일라 / 벽하 / 홍연 / 묵란으로 바꾸기 (화면 오른쪽 초상화, 장비창 '인물' 탭도 가능) |
| C (장비창) | 무기·방어구 바꾸기, 타격감 세기(가볍게 / 보통 / 묵직하게) |
| H | 홍길동 삿갓 쓰고 벗기 |
| Tab / C / M | 적 고정 / 장비창 / 소리 |

터치 기기에서는 화면 버튼이 나타납니다.

## 구조

- `src/data.js` 인물·무기·방어구·능력치
- `src/hero.js` 캐릭터 조립, 자세·공격 동작, 무게 쏠림·발 딛기, 옷자락·소매 물리
- `src/gildong.js` 홍길동: 쾌자·행전·환도·삿갓, 재질 (`hero.js`를 물려받음)
- `src/taila.js` 타일라: 재질, 성광검, 빠르게 베고 낮게 멈추는 공격 박자 (`hero.js`를 물려받음)
- `src/byeokha.js` 벽하: 얼굴·은발·검 (`hero.js`를 물려받음)
- `src/moonlight.js` 벽하의 의상 '달빛 망토'와 망토 천 계산, 숨·몸·소매의 부드러운 흔들림(모프)
- `src/hongyeon.js` 홍연: 얼굴·옷·머리를 따로 만든 모델에 장죽·연기·눈 깜빡임을 더한 인물 (`hero.js`를 물려받음)
- `src/garment.js` 홍연의 치마: 안치마와 겉치마를 실시간 천으로 계산 (다리와 바닥 충돌, 겹 순서), `src/drape.js` 계산한 천에 원래 옷의 무늬와 주름을 입혀 그리기. 격자는 `tools/hongyeon/skirt.py`가 모델에서 뽑음
- `src/mukran.js` 묵란: 은비녀 반묶음 머리, 표정, 부채 쥐기 (`hero.js`를 물려받음), `src/inkrobe.js` 먹빛 장의와 난초 자수
- `src/fan.js` 묵란의 쇠부채(접히는 살과 비단)와 자세·공격 동작, `src/thread.js` 은실 기술: 은사견(실로 끌어모아 벰), 천사만루(실 그물로 조여 끊음)
- `src/gait.js` 벽하의 달리기: 보통 달리기와 전력질주, 발이 땅에 닿는 높이에 맞춰 몸이 오르내림
- `src/cloth.js` 옷감 도구: 가죽·모직·비단의 빛, 주름, 메시 자르기·잇기, 부츠
- `src/beat.js` 타일라와 벽하가 함께 쓰는 공격 박자
- `src/jade.js` 벽하 전용 기술: 벽하참(발도로 꿰뚫고 납도에 맞춰 터짐), 비취검림(비취검 숲)
- `src/body.js` 몸 모델 불러오기, 표정, 손 모양, 머리카락 물리
- `src/look.js` 자수 무늬, 옷깃, 어깨 덧옷, 관
- `model/` 게임용으로 변환한 캐릭터 모델 (`tools/bake.py`가 생성)
- `src/world.js` 지형, 풀, 나무, 건물, 하늘
- `src/fx.js` 검기·입자·잔상 / `src/enemy.js` 적 / `src/audio.js` 효과음
- `src/ui.js` HUD·장비창 / `src/main.js` 입력, 전투, 카메라, 후처리
- `tools/sheet.html` 게임 모델로 캐릭터 시트용 그림을 찍는 페이지, 결과물은 `docs/gildong-sheet.webp`
- `vendor/` Three.js r170 (MIT)

## 디자인 검수

캐릭터나 의상을 고칠 때마다 같은 구도로 찍어 검수 에이전트(`.claude/agents/design-reviewer.md`)에게 레퍼런스, 원화와 비교해 통과/반려를 판정받습니다.

```bash
python3 -m http.server 8123
```

```bash
node tools/review/shots.js hongyeon shots
```

## 캐릭터 모델

운휘의 얼굴·머리·손·몸은 VRoid 프로젝트의 샘플 모델 '千駄ヶ谷篠'(Sendagaya Shino)를, 홍길동은 같은 곳의 'HairSample_Male'을 고쳐 만들었습니다. 묵란은 Shino의 얼굴·몸·뒷머리에 'AvatarSample_F'의 앞머리 다발을 합쳐 다시 빗고 칠했습니다.
[OpenGameArt](https://opengameart.org/content/vroid-studio-cc0-models)에서 CC0로 배포되며, 파일에도 수정·재배포·상업적 이용 허용, 출처 표기 불필요로 적혀 있습니다. 의상은 이 프로젝트에서 새로 만들었습니다.

홍연은 얼굴, 옷, 머리를 부위별로 따로 만들고 이 프로젝트에서 그린 원화의 무늬를 옷감에 입힌 것입니다(`tools/hongyeon/build.py`). 얼굴 입체는 홍길동의 얼굴(위 CC0 모델)을 원화 비율에 맞춰 고친 것이고, 손은 `tools/hongyeon/hand.py`에서 쥔 자세와 쉬는 자세 그대로 새로 조각했으며(xatlas, scikit-image, fast-simplification 필요), 몸 비율은 원화를 [TripoSG](https://github.com/VAST-AI-Research/TripoSG)(MIT)로 바꾼 입체(`tools/image3d/README.md`)를 참고했습니다.

타일라는 Partaevil의 ["Taila (Original work)"](https://sketchfab.com/3d-models/taila-original-work-8ae231b61fc34827be30e2a1edc5b811)를 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 조건으로 쓴 것입니다. 디자인은 원본 그대로이고, 뼈대 이름 정리, 텍스처 압축, 게임용 재질, 치마 속 반바지 색, 검을 바꾸거나 더했습니다. **이 캐릭터가 들어간 게임을 공개할 때는 이 출처 표기를 반드시 남겨야 합니다.** 원본 Blender 파일에서 다시 만들려면 (bpy, numpy, pillow 필요):

```bash
python3 tools/bake_taila.py Taila.blend model/taila
```

묵란도 운휘와 같은 CC0 샘플(千駄ヶ谷篠)에서 시작했습니다. 얼굴 비율과 눈매, 화장, 키와 다리 길이를 고쳤고 머리카락, 의상, 부채는 새로 만들었습니다.

벽하의 얼굴 메시와 표정도 위 Taila 모델(Partaevil, CC BY 4.0)에서 왔습니다. 눈매와 얼굴 비율, 얼굴·눈동자 텍스처를 고쳤고, 몸은 운휘의 CC0 몸을 쓰며 머리카락과 의상, 검은 새로 만들었습니다. 다시 만들 때:

```bash
python3 tools/bake_byeokha.py
```

VRoid Studio에서 내보낸 다른 VRM 0.x 파일로 바꾸려면 (numpy, pillow 필요):

```bash
python3 tools/bake.py 내모델.vrm model                   # 운휘
python3 tools/bake.py 내모델.vrm model/gildong gildong   # 홍길동
python3 tools/bake.py 내모델.vrm model/mukran mukran 앞머리모델.vrm   # 묵란 (뒷머리는 첫 모델, 앞머리는 둘째 모델)
```

몸 비율은 `tools/bake.py` 위쪽의 `CFG`로 조절합니다. 앞머리 손질은 지금 모델에 맞춘 것이라 다른 머리 모양에서는 손봐야 할 수 있습니다.
