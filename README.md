# 운검록

무협 3인칭 액션 RPG. 여섯 장의 이야기, 여섯 지역, 열두 명의 인물. 설치 없이 브라우저에서 바로 합니다(Three.js, 빌드 과정 없음).

## 실행

```bash
python3 -m http.server 8000
```

브라우저에서 `http://localhost:8000`을 엽니다. 진행은 단계가 바뀔 때마다 이 브라우저에 저장됩니다.

- 이야기 시작 / 이어서 하기: 제1장부터 종장까지 이어지는 본편
- 연습장: 모든 인물, 장비, 지역을 열어 놓고 시험해 봅니다. 저장되지 않습니다.
- 흑무 비경: 장을 마치면 지도에서 들어가는 끝없는 싸움. 다섯 층마다 우두머리가 나옵니다.

## 조작

| 키 | 하는 일 |
| --- | --- |
| W A S D | 이동 (Shift를 꾹 누르면 질주) |
| 마우스 / 좌클릭 | 시점 / 5연격 |
| Shift | 회피 (맞기 직전이면 간파) |
| Space | 도약, 2단 도약, 꾹 눌러 활공 |
| E / Q | 기술 / 오의 |
| 1 ~ 4 | 동료와 교대. 싸움 중에는 들어오며 한 번 크게 벱니다 |
| R / F | 환약 / 상자 열기 |
| Tab / C | 적 고정 / 봇짐(인물, 무기, 옷, 지도, 설정) |
| M / B / Esc | 소리 / 빛 번짐 / 대화 건너뛰기, 설정 |

휴대폰은 가로 화면에서 왼쪽을 끌어 이동하고 오른쪽을 끌어 둘러봅니다.

## 이야기 시험꾼

```bash
node tools/review/play.js 0
```

장 번호(0~5), 시작 단계, 끝 단계, 무적 여부를 차례로 넘기면 혼자 걷고 싸우며 이야기를 끝까지 진행하고, 막히면 어디서 멈췄는지 적습니다.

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
- `src/hilts.js` 칼마다 다른 막이와 장식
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

화면 UI와 문구는 AI가 찍어낸 듯한 느낌만 따로 보는 검수 에이전트(`.claude/agents/ui-reviewer.md`)가 함께 봅니다. PC는 `pc`, 휴대폰 가로와 세로는 `m`, `tall`로 찍습니다.

```bash
node tools/review/ui.js ui_shots pc
```

인물이나 장비 모양이 바뀌면 봇짐 그림(`art/`)도 다시 찍습니다.

```bash
node tools/icons/shoot.js icons unhwi
```

```bash
python3 tools/icons/pack.py icons
```

## 캐릭터 모델

운휘의 얼굴·머리·손·몸은 VRoid 프로젝트의 샘플 모델 '千駄ヶ谷篠'(Sendagaya Shino)를, 홍길동은 같은 곳의 'HairSample_Male'을 고쳐 만들었습니다. 묵란은 Shino의 얼굴·몸·뒷머리에 'AvatarSample_F'의 앞머리 다발을 합쳐 다시 빗고 칠했습니다.
[OpenGameArt](https://opengameart.org/content/vroid-studio-cc0-models)에서 CC0로 배포되며, 파일에도 수정·재배포·상업적 이용 허용, 출처 표기 불필요로 적혀 있습니다. 의상은 이 프로젝트에서 새로 만들었습니다.

서린, 적비, 연리, 강무, 소소, 령아와 백운선생의 얼굴·손·몸 바탕도 같은 묶음의 VRoid 프로젝트 샘플입니다. 일부 파일은 안쪽 이름표가 'CC0' 대신 'Other'로 되어 있지만, 적힌 조건은 똑같이 수정·재배포·상업적 이용 허용, 출처 표기 불필요입니다. 눈동자와 화장, 얼굴·몸 비율을 고쳤고 머리 모양을 다듬었으며 옷과 무기는 모두 새로 만들었습니다(`src/roster/`).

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
