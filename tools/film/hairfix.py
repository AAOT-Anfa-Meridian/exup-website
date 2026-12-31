# Closes the small holes the green key left in Yanis' hair (his left-of-frame temple) while he dances, frame by frame:
# a spot clearly brighter than the dark hair around it, inside a window that follows his head, is filled from the hair.
# usage: hairfix.py <frames dir> <prefix> <first> <last>     (PNG frames <prefix>_%04d.png -> fixed in place, prints counts)
import sys, cv2, numpy as np
from concurrent.futures import ThreadPoolExecutor
def head(im):
    H, W = im.shape[:2]; m = (im.max(2) < 75).astype(np.uint8)
    m[:, :int(W * .25)] = 0; m[:, int(W * .75):] = 0; m[int(H * .45):] = 0; m[:int(H * .05)] = 0
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    s = cv2.connectedComponentsWithStats(m)[2]; return s[1 + np.argmax(s[1:, 4])][:4]
def fix(im):
    x, y, w, h = head(im); k = int(w * .17) | 1
    X0, X1, Y0, Y1 = int(x - .04 * w), int(x + .24 * w), int(y + .40 * h), int(y + .82 * h)
    p = 2 * k; R = im[Y0 - p:Y1 + p, X0 - p:X1 + p]; v = R.max(2); med = cv2.medianBlur(v, k)
    nd = ((v.astype(int) - med > 12) | (v > 62)).astype(np.uint8)      # all that is not dark hair: sky, skin, holes
    n, l, s, c = cv2.connectedComponentsWithStats(nd, connectivity=4); keep = np.zeros_like(nd); big = np.zeros_like(nd)
    for i in range(1, n):          # a hole is a small island in the hair; the sky and the skin are large
        cx, cy = c[i]; small = s[i][4] < (.10 * w) ** 2 and max(s[i][2], s[i][3]) < .15 * w
        if not small: big[l == i] = 1
        elif s[i][4] >= 2 and p <= cx < R.shape[1] - p and p <= cy < R.shape[0] - p and med[int(cy), int(cx)] < 58: keep[l == i] = 1
    if not keep.any(): return im, 0
    keep = cv2.dilate(keep, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9)))
    keep &= 1 - cv2.dilate(big, np.ones((3, 3), np.uint8))            # never onto the outline or the skin
    d = ((nd == 0) & (keep == 0)).astype(np.float32); g = lambda z: cv2.GaussianBlur(z, (0, 0), max(3, w * .02))
    F = g(R.astype(np.float32) * d[..., None]) / np.maximum(g(d), 1e-3)[..., None]          # the dark hair around it
    a = np.maximum(cv2.GaussianBlur(keep.astype(np.float32), (0, 0), 1.0) * (big == 0), keep)[..., None]
    P = F * a + R * (1 - a)
    # the video's half-size colour let the sky's orange bleed around each hole: take the extra red out of the dark pixels there
    z = (cv2.dilate(keep, np.ones((17, 17), np.uint8)) * (P.max(2) < 44) * (big == 0)).astype(bool)
    P[..., 2] = np.where(z, np.minimum(P[..., 2], P[..., 1] + 5), P[..., 2])
    out = im.copy(); out[Y0 - p:Y1 + p, X0 - p:X1 + p] = (P + .5).astype(np.uint8)
    return out, int(keep.sum())
if __name__ == '__main__':
    d, pre, a, b = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
    def one(i):
        f = f'{d}/{pre}_{i:04d}.png'; im = cv2.imread(f); o, n = fix(im); cv2.imwrite(f.replace(f'{pre}_', f'{pre}x_'), o, [cv2.IMWRITE_PNG_COMPRESSION, 1]); return n
    with ThreadPoolExecutor(6) as ex: c = list(ex.map(one, range(a, b + 1)))
    print(pre, 'fixed frames', sum(n > 0 for n in c), 'of', len(c)); print(' '.join(f'{a+i}:{n}' for i, n in enumerate(c) if n))
