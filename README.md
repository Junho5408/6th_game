# 운검록 — 무협 액션 테스트판

원신풍 카툰 렌더링으로 만든 3인칭 무협 검사 조작 프로토타입입니다. Three.js로 브라우저에서 바로 실행되며, 모델·애니메이션·이펙트·효과음은 모두 코드로 만들었습니다(외부 에셋 없음).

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
| E / Q | 청명검기 / 만검귀종(내공 100 필요) |
| Tab / C / M | 적 고정 / 장비창 / 소리 |

터치 기기에서는 화면 버튼이 나타납니다.

## 구조

- `src/data.js` 무기·방어구·능력치
- `src/hero.js` 캐릭터 조립, 자세·공격 동작, 무게 쏠림·발 딛기, 옷자락·소매 물리
- `src/body.js` 몸 모델 불러오기, 표정, 손 모양, 머리카락 물리
- `src/look.js` 자수 무늬, 옷깃, 어깨 덧옷, 관
- `model/` 게임용으로 변환한 캐릭터 모델 (`tools/bake.py`가 생성)
- `src/world.js` 지형, 풀, 나무, 건물, 하늘
- `src/fx.js` 검기·입자·잔상 / `src/enemy.js` 적 / `src/audio.js` 효과음
- `src/ui.js` HUD·장비창 / `src/main.js` 입력, 전투, 카메라, 후처리
- `vendor/` Three.js r170 (MIT)

## 캐릭터 모델

얼굴·머리·손·몸은 VRoid 프로젝트의 샘플 모델 '千駄ヶ谷篠'(Sendagaya Shino)를 고쳐 만들었습니다.
[OpenGameArt](https://opengameart.org/content/vroid-studio-cc0-models)에서 CC0로 배포되며, 파일에도 수정·재배포·상업적 이용 허용, 출처 표기 불필요로 적혀 있습니다. 의상은 이 프로젝트에서 새로 만들었습니다.

VRoid Studio에서 내보낸 다른 VRM 0.x 파일로 바꾸려면 (numpy, pillow 필요):

```bash
python3 tools/bake.py 내모델.vrm model
```

몸 비율은 `tools/bake.py` 위쪽의 `SCALE`, `LEG`, `HEAD`로 조절합니다. 앞머리 손질은 지금 모델에 맞춘 것이라 다른 머리 모양에서는 손봐야 할 수 있습니다.
