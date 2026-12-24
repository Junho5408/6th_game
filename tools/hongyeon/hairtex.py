# 머리카락 텍스처를 붓질로 그린다. 세로는 뿌리(0)에서 끝(1), 가로는 여덟 가지 결(네 번째는 가는 가닥용)
# R: 명암, G: 가는 선, B: 지그재그로 끊긴 윤기(세로축은 머리 높이에 맞춰 따로 읽는다)
import sys, numpy as np, cv2
W, H, N = 384, 2048, 8; rng = np.random.default_rng(11)
def stroke(im, x0, x1, y0, y1, w, val, a=1., bow=0., head=.25, tail=.6):
    # 양끝이 가늘어지는 붓질 한 번. head/tail: 굵어지고 가늘어지는 구간의 길이
    t = np.linspace(0, 1, 40); x = x0 + (x1 - x0) * t + bow * np.sin(np.pi * t); y = y0 + (y1 - y0) * t; r = w / 2 * np.clip(t / max(head, .01), 0, 1) ** .7 * np.clip((1 - t) / max(tail, .01), 0, 1) ** .8
    P = np.r_[np.stack([x - r, y], 1), np.stack([x + r, y], 1)[::-1]]; m = np.zeros(im.shape, 'u1'); cv2.fillPoly(m, [np.round(P * 16).astype(np.int32)], 255, cv2.LINE_AA, 4); k = m.astype(np.float32) / 255 * a; im[:] = im * (1 - k) + val * k
def lockpaint(c):
    raw = c == 3; R = np.full((H, W), .66, np.float32); L = np.zeros((H, W), np.float32); G = np.zeros((H, W), np.float32); U = rng.uniform
    x = np.linspace(-1, 1, W)
    if raw: R[:] = .70 - .22 * np.clip(x, 0, 1)[None] ** 1.5; return R, L, G
    sd = 1 if c % 2 else -1       # 그늘이 지는 쪽
    # 큰 덩어리: 밝은 면 두세 줄과 그늘진 면
    for k in range(3): u = U(.08, .92); stroke(R, u * W, (u + U(-.12, .12)) * W, U(-300, 500), U(1300, 2500), U(.16, .30) * W, U(.78, .90), .85, U(-.05, .05) * W)
    for k in range(3): u = .5 + sd * U(.12, .46); stroke(R, u * W, (u + U(-.10, .10)) * W, U(-400, 700), U(1200, 2500), U(.10, .24) * W, U(.36, .50), .85, U(-.05, .05) * W)
    # 뿌리에서 내려오고 끝에서 올라오는 쐐기 그늘
    for k in range(13): u = U(.02, .98); stroke(R, u * W, (u + U(-.05, .05)) * W, -60, U(140, 620), U(.03, .10) * W, U(.20, .42), .8, 0, .02, .95)
    for k in range(10): u = U(.04, .96); stroke(R, u * W, (u + U(-.05, .05)) * W, H + 60, H - U(260, 900), U(.03, .10) * W, U(.28, .46), .75, 0, .02, .95)
    # 중간 붓질과 잔 붓질
    for k in range(34): u = U(0, 1); y = U(-300, H); stroke(R, u * W, (u + U(-.05, .05)) * W, y, y + U(350, 1300), U(.010, .040) * W, U(.42, .60) if U() < .55 else U(.80, .98), U(.45, .85), U(-.03, .03) * W)
    # 다발 가장자리는 둥글게 감겨 어두워진다
    e = np.clip((abs(x) - .70) / .30, 0, 1); R *= 1 - .46 * e[None] ** 1.4
    # 가는 선: 뿌리나 끝에 붙은 긴 선과 중간에 뜬 짧은 선
    for k in range(9):
        u = U(.05, .95); m = k % 3; y0, y1 = ((-40, U(500, 1500)) if m == 0 else (H + 40, H - U(500, 1300)) if m == 1 else (lambda y: (y, y + U(400, 900)))(U(200, 1300))); stroke(L, u * W, (u + U(-.06, .06)) * W, y0, y1, U(3.0, 6.5), 1., U(.55, 1.), U(-.03, .03) * W, .02 if m < 2 else .35, .8)
    # 윤기: 들쭉날쭉한 띠. 이가 위아래로 길게 빠지고 군데군데 끊긴다
    q = 0.
    while q < 1.:
        w = U(.035, .12); gap = U() < .20
        if not gap:
            mid = H * (.5 + .10 * np.sin(q * 5 + c)); up, dn = U(.06, .30) * H, U(.08, .40) * H; cx = (q + w / 2) * W; ww = w * W * 1.35; P = np.array([[cx - ww / 2, mid - up * .35], [cx - ww * .12, mid - up], [cx + ww * .10, mid - up * .8], [cx + ww / 2, mid - up * .25], [cx + ww / 2, mid + dn * .30], [cx + ww * .14, mid + dn], [cx - ww * .06, mid + dn * .75], [cx - ww / 2, mid + dn * .25]]); m = np.zeros((H, W), 'u1'); cv2.fillPoly(m, [np.round(P * 16).astype(np.int32)], 255, cv2.LINE_AA, 4); G = np.maximum(G, m / 255. * U(.75, 1.))
        q += w
    for k in range(7): u = U(.05, .95); stroke(G, u * W, u * W, H * U(.15, .45), H * U(.6, .92), U(3, 8), 1., .8)
    G *= np.clip((1 - abs(x)) / .16, 0, 1)[None]
    return R, L, G
def paint(out):
    C = [lockpaint(c) for c in range(N)]; R, L, G = (np.concatenate([c[i] for c in C], 1) for i in range(3))
    R = cv2.GaussianBlur(R, (0, 0), 1.6, sigmaY=5); G = cv2.GaussianBlur(G, (0, 0), 1.2, sigmaY=4); im = np.clip(np.stack([G, L, R], -1), 0, 1)
    cv2.imwrite(out, (im * 255).astype('u1'), [cv2.IMWRITE_WEBP_QUALITY, 88]); return im
if __name__ == '__main__': paint(sys.argv[1])
