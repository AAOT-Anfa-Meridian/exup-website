# The riders photo without its three riders: the mist behind them is rebuilt (smooth colour), then the photo's own grain is laid back on top.
# usage: clean.py <in.jpg> <out.jpg> <x0,y0,x1,y1> ...      (boxes around each rider)
import sys, cv2, numpy as np
im = cv2.imread(sys.argv[1]).astype(np.float32); out = im.copy(); H, W = im.shape[:2]
for b in sys.argv[3:]:
    x0, y0, x1, y1 = map(int, b.split(',')); w = x1 - x0; sm = cv2.GaussianBlur(im, (0, 0), 7)
    L = np.median(sm[y0:y1, max(0, x0 - 14):x0 - 6], 1); Rr = np.median(sm[y0:y1, x1 + 6:x1 + 14], 1)
    k = np.linspace(0, 1, w)[None, :, None]; low = cv2.GaussianBlur((L[:, None] * (1 - k) + Rr[:, None] * k).astype(np.float32), (0, 0), 3)
    bx = [[int(v) for v in c.split(',')] for c in sys.argv[3:]]      # nearest stretch of sky with no rider in it
    s = min((x for x in range(0, W - w) if all(x + w < c[0] - 16 or x > c[2] + 16 for c in bx)), key=lambda x: abs(x - x0))
    grain = (im - sm)[y0:y1, s:s + w]; m = np.zeros((H, W), np.float32); m[y0 + 5:y1 - 2, x0 + 5:x1 - 5] = 1; m = cv2.GaussianBlur(m, (0, 0), 2.2)[y0:y1, x0:x1, None]
    out[y0:y1, x0:x1] = out[y0:y1, x0:x1] * (1 - m) + (low + grain) * m
cv2.imwrite(sys.argv[2], np.clip(out, 0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 88])
