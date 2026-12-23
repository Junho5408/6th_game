# 원화 → 3D (GPU 없이)

홍연 시안을 만든 순서다. 인물마다 손본 값(좌표, 색 기준)이 `proj.py`에 들어 있어 다른 인물에는 그대로 쓸 수 없다.

1. `sq.py` 원화를 정사각형으로 자른다
2. `lat.py` TripoSG(MIT, VAST-AI-Research)로 형태를 계산한다. CPU 4코어에서 전신 약 6분
3. `dec.py` 512 해상도 메시를 뽑는다
4. `al.py`, `proj.py` 앞·뒤·얼굴 원화를 메시에 맞추고 입힌다. 안 보이는 옆면은 채운다
5. `dm.py`, `bake.py` 6만 4천 면으로 줄이고 4096 텍스처를 굽는다

결과: `model/hongyeon/model.bin`(위치, 면, 법선, UV), `tex.webp`. 뼈대는 아직 없다.
