# The dive from the cabin porthole to the pool (≈39.6–47.6 s): the picture ripples a little and the three channel
# icons (WhatsApp, LinkedIn, Gmail) shake and swirl, then settle back where they were as the swimmer comes into focus.
# usage: swirl.py <original capture dir> <re-shot dir, icons hidden> <out dir>
#   The re-shot dir comes from record.py with FROM/TO and HIDE_EXTRA='.pr-chan .ch' (same frames, no icons).
#   out dir gets every frame (hard links) with the stretch replaced; then run bake.py on it.
import sys, os, json, math, shutil, numpy as np, cv2
ORIG, CLEAN, OUT = sys.argv[1:4]
FPS = 30
A, B = int(39.6 * FPS), int(47.6 * FPS)          # first and last frame of the effect
RAMP_IN, RAMP_OUT = .5, 1.3                      # seconds
log = json.load(open(f'{CLEAN}/log.json'))['log']

def s_of(i):                                      # effect strength 0 → 1 → 0, eased
    t = (i - A) / FPS; T = (B - A) / FPS
    a = min(1, max(0, t / RAMP_IN)); b = min(1, max(0, (T - t) / RAMP_OUT))
    x = min(a, b); return x * x * (3 - 2 * x)

# ---- the three icons, cut from the original frames: where original and re-shot differ, that is the icon
R = A + 6
o = cv2.imread(f'{ORIG}/f{R:05d}.jpg'); c = cv2.imread(f'{CLEAN}/f{R:05d}.jpg')
H, W = o.shape[:2]
outside = np.ones((H, W), bool)
sprites = []
for (x, y, w, h, op) in log[R]['chan']:
    pad = int(.22 * w); x0, y0 = max(0, int(x) - pad), max(0, int(y) - pad); x1, y1 = min(W, int(x + w) + pad), min(H, int(y + h) + pad)
    d = np.abs(o[y0:y1, x0:x1].astype(np.int16) - c[y0:y1, x0:x1].astype(np.int16)).max(2).astype(np.float32)
    a = np.clip((d - 22) / 22, 0, 1); a = cv2.GaussianBlur(a, (3, 3), 0)   # logo and badge only: the tile's glass backdrop stays behind
    sprites.append({'rgb': o[y0:y1, x0:x1].copy(), 'a': a, 'cx': (x0 + x1) / 2, 'cy': (y0 + y1) / 2})
    outside[y0:y1, x0:x1] = False
diff = np.abs(o.astype(np.int16) - c.astype(np.int16)).max(2)[outside].mean()
print(f'{W}x{H}: re-shot matches the original outside the icons, mean diff {diff:.2f} (should be ~1)')
assert diff < 4, 'the re-shot frames do not line up with the original capture'

# ---- output dir: hard links to the original frames, then replace the stretch (unlink first: never write through a link)
os.makedirs(OUT, exist_ok=True)
for f in os.listdir(ORIG):
    dst = f'{OUT}/{f}'
    if not os.path.exists(dst):
        if f.endswith('.jpg'): os.link(f'{ORIG}/{f}', dst)
        else: shutil.copy(f'{ORIG}/{f}', dst)

yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
lam = H / 11.0; amp = H / 170.0                  # wave length and height of the ripple, relative to the frame
C = (W * .5, H * .5); RAD = .27 * min(W, H)

def paste(dst, sp, cx, cy, ang, sc):
    h, w = sp['a'].shape
    M = cv2.getRotationMatrix2D((w / 2, h / 2), ang, sc)
    S = int(math.ceil(max(w, h) * sc * 1.5)); M[0, 2] += S / 2 - w / 2; M[1, 2] += S / 2 - h / 2
    rgb = cv2.warpAffine(sp['rgb'], M, (S, S), flags=cv2.INTER_LINEAR, borderValue=0)
    al = cv2.warpAffine(sp['a'], M, (S, S), flags=cv2.INTER_LINEAR, borderValue=0)
    X0, Y0 = int(round(cx - S / 2)), int(round(cy - S / 2))
    xa, ya, xb, yb = max(0, X0), max(0, Y0), min(W, X0 + S), min(H, Y0 + S)
    if xa >= xb or ya >= yb: return
    r = rgb[ya - Y0:yb - Y0, xa - X0:xb - X0].astype(np.float32); al = al[ya - Y0:yb - Y0, xa - X0:xb - X0, None]
    roi = dst[ya:yb, xa:xb].astype(np.float32)
    dst[ya:yb, xa:xb] = (roi * (1 - al) + r * al).astype(np.uint8)

TH0 = math.atan2(sprites[0]['cy'] - C[1], sprites[0]['cx'] - C[0])
for i in range(A, B + 1):
    s = s_of(i); t = (i - A) / FPS
    base = cv2.imread(f'{CLEAN}/f{i:05d}.jpg')
    if s > .002:                                  # ripple: two crossing sine waves, drifting
        ph = t * 4.2
        mx = xx + amp * s * np.sin(2 * np.pi * yy / lam + ph) * (.7 + .3 * np.sin(2 * np.pi * xx / (lam * 2.3) - ph * .6))
        my = yy + amp * .55 * s * np.sin(2 * np.pi * xx / (lam * 1.3) + ph * 1.2)
        base = cv2.remap(base, mx, my, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
    for j, sp in enumerate(sprites):              # icons: shake, then circle the centre, then come home
        th = TH0 + j * 2 * math.pi / len(sprites) + 2.4 * t + .075 * t * t        # evenly spaced on the circle
        ox, oy = C[0] + RAD * (1 + .08 * j) * math.cos(th), C[1] + RAD * .78 * (1 + .08 * j) * math.sin(th)
        sh = 1 - abs(2 * s - 1)                   # shaking is strongest while they leave and while they land
        jx = (H / 220) * (s * .5 + sh) * math.sin(t * 37 + j * 2.1); jy = (H / 220) * (s * .5 + sh) * math.cos(t * 31 + j * 1.7)
        e = s ** 1.8                              # leave and come home gently: near home they barely move
        cx = sp['cx'] + (ox - sp['cx']) * e + jx * s; cy = sp['cy'] + (oy - sp['cy']) * e + jy * s
        ang = s * (40 * math.sin(t * 2.2 + j) + 180 * t * (1 if j % 2 else -1) / 3) + sh * 8 * math.sin(t * 29 + j)
        paste(base, sp, cx, cy, ang * (1 if s > .002 else 0), 1 + .12 * s * math.sin(t * 3 + j))
    k = min(1, s * 12); k = k * k * (3 - 2 * k)   # at the very ends, fade from the real frame (icons with their glass tiles)
    if k < 1: base = cv2.addWeighted(cv2.imread(f'{ORIG}/f{i:05d}.jpg'), 1 - k, base, k, 0)
    dst = f'{OUT}/f{i:05d}.jpg'
    if os.path.exists(dst): os.unlink(dst)
    cv2.imwrite(dst, base, [cv2.IMWRITE_JPEG_QUALITY, 93])
print('wrote', B - A + 1, 'frames into', OUT)
