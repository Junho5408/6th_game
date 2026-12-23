# 원화 → 3D (GPU 없이)

홍연 시안을 만든 순서다. 인물마다 손본 값(좌표, 색 기준)이 `proj.py`에 들어 있어 다른 인물에는 그대로 쓸 수 없다.

1. `sq.py` 원화를 정사각형으로 자른다
2. `lat.py` TripoSG(MIT, VAST-AI-Research)로 형태를 계산한다. CPU 4코어에서 전신 약 6분
3. `dec.py` 512 해상도 메시를 뽑는다
4. `al.py`, `proj.py` 앞·뒤·얼굴 원화를 메시에 맞추고 입힌다. 안 보이는 옆면은 채운다
5. `dm.py`, `bake.py` 6만 4천 면으로 줄이고 4096 텍스처를 굽는다

6. `rig.py` 뼈 181개(몸, 손가락, 소매 6줄, 치마 12줄, 뒷머리 5줄)를 넣고 가중치를 계산한다. 서로 붙어 나온 소매·몸·머리를 떼고, 원화에 없는 옷 안쪽을 안감 색으로 덮는다

```bash
python rig.py <작업 폴더> model/hongyeon/hongyeon.js
```

작업 폴더에는 5단계의 `low2.npz`, `tex.png`와 부위 이름표 `k.npy`(원본 메시 `col.npz`의 `kind`를 가장 가까운 점으로 옮긴 것)가 있어야 한다. 결과는 `hongyeon.js`(모델, 뼈, 가중치)와 `tex.webp`다. 게임에서는 `src/hongyeon.js`가 읽는다.
