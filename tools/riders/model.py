# Sculpts the horse and its rider (no outside model): round shapes melted together (signed distances), meshed, simplified,
# coloured and tied to a skeleton. Writes assets/v3/rider.bin, read by assets/v3/riders.js. x forward, y up, z to the side, metres.
import sys, json, struct, numpy as np, fast_simplification
from skimage.measure import marching_cubes
from scipy.spatial import cKDTree
BONES = {'body': (None, 0, 1.15, 0), 'neck': ('body', .60, 1.30, 0), 'head': ('neck', 1.12, 1.84, 0), 'tail1': ('body', -.88, 1.30, 0), 'tail2': ('tail1', -1.08, .98, 0), 'torso': ('body', .02, 1.60, 0), 'rhead': ('torso', .05, 2.14, 0)}
P = []                         # group, bone, colour, a, b, ra, rb, z squash
COL = dict(coat=(74, 40, 24), dark=(18, 12, 10), hoof=(30, 24, 20), saddle=(62, 30, 16), shirt=(200, 184, 160), skin=(112, 70, 48), scarf=(138, 46, 32), belt=(40, 22, 14), jeans=(34, 34, 42), boot=(30, 18, 12), hat=(54, 36, 24), leg=(38, 22, 15))
def c(g, bone, col, a, b, ra, rb, sq=1.): P.append((g, bone, col, np.array(a, float), np.array(b, float), ra, rb, sq))
def chain(g, bone, col, pts, sq=1.):
    for p, q in zip(pts, pts[1:]): c(g, bone, col, p[:3], q[:3], p[3], q[3], sq)
chain('h', 'body', 'coat', [(.60, 1.14, 0, .235), (.30, 1.10, 0, .295), (-.08, 1.09, 0, .305), (-.42, 1.15, 0, .275), (-.66, 1.20, 0, .265), (-.80, 1.14, 0, .19)], .86)
chain('h', 'body', 'coat', [(.36, 1.36, 0, .12), (.05, 1.36, 0, .07), (-.55, 1.40, 0, .10)], .7)
chain('h', 'neck', 'coat', [(.62, 1.22, 0, .215), (.86, 1.52, 0, .160), (1.05, 1.76, 0, .118), (1.13, 1.85, 0, .10)], .62)
chain('h', 'head', 'coat', [(1.16, 1.85, 0, .100), (1.27, 1.73, 0, .108), (1.42, 1.52, 0, .068), (1.52, 1.38, 0, .064)], .72)
for s in (1, -1):
    c('h', 'head', 'coat', (1.13, 1.93, .05 * s), (1.15, 2.07, .062 * s), .030, .008)
    z = .155 * s
    chain('h', 'fu%+d' % s, 'coat', [(.52, 1.06, z * .9, .150), (.44, .84, z, .092), (.47, .52, z, .056)])
    chain('h', 'fl%+d' % s, 'leg', [(.47, .50, z, .055), (.462, .40, z, .038), (.455, .20, z, .040)])
    chain('h', 'ff%+d' % s, 'leg', [(.455, .18, z, .043), (.50, .075, z, .040)]); c('h', 'ff%+d' % s, 'hoof', (.505, .075, z), (.525, .035, z), .050, .060)
    z = .150 * s
    chain('h', 'ht%+d' % s, 'coat', [(-.60, 1.08, z * .75, .200), (-.47, .84, z, .130)])
    chain('h', 'hs%+d' % s, 'coat', [(-.47, .84, z, .125), (-.60, .66, z, .082), (-.72, .53, z, .056)])
    chain('h', 'hc%+d' % s, 'leg', [(-.725, .53, z, .054), (-.71, .42, z, .040), (-.69, .20, z, .041)])
    chain('h', 'hf%+d' % s, 'leg', [(-.69, .18, z, .044), (-.645, .075, z, .040)]); c('h', 'hf%+d' % s, 'hoof', (-.64, .075, z), (-.62, .035, z), .050, .060)
    for n, p, x, y in (('fu', 'body', .47, 1.00), ('fl', 'fu', .47, .51), ('ff', 'fl', .455, .19), ('ht', 'body', -.60, 1.10), ('hs', 'ht', -.47, .84), ('hc', 'hs', -.725, .53), ('hf', 'hc', -.69, .19)):
        BONES[n + '%+d' % s] = (p if p == 'body' else p + '%+d' % s, x, y, z)
chain('m', 'neck', 'dark', [(.52, 1.47, 0, .035), (.74, 1.66, 0, .062), (.95, 1.86, 0, .058), (1.08, 1.96, 0, .040)], .55); c('m', 'head', 'dark', (1.10, 1.97, 0), (1.25, 1.85, 0), .040, .022, .8)
chain('m', 'tail1', 'dark', [(-.88, 1.30, 0, .045), (-1.03, 1.18, 0, .070), (-1.10, .96, 0, .088)]); chain('m', 'tail2', 'dark', [(-1.10, .96, 0, .088), (-1.13, .68, 0, .072), (-1.12, .42, 0, .018)])
chain('s', 'body', 'saddle', [(.27, 1.47, 0, .075), (.05, 1.415, 0, .105), (-.24, 1.47, 0, .085)], 1.9); c('s', 'body', 'saddle', (.27, 1.50, 0), (.31, 1.60, 0), .035, .040)
chain('p', 'torso', 'shirt', [(.0, 1.66, 0, .150), (.02, 1.85, 0, .165), (.03, 2.00, 0, .150)], 1.28); c('p', 'torso', 'shirt', (.03, 2.05, -.15), (.03, 2.05, .15), .078, .078)
c('p', 'body', 'jeans', (.0, 1.55, 0), (.0, 1.60, 0), .155, .150, 1.2)
c('k', 'rhead', 'skin', (.04, 2.10, 0), (.06, 2.24, 0), .058, .070); c('k', 'rhead', 'skin', (.065, 2.27, 0), (.075, 2.33, 0), .096, .100, .85); c('k', 'rhead', 'skin', (.11, 2.22, 0), (.12, 2.24, 0), .055, .055, .8)
chain('n', 'rhead', 'scarf', [(.085, 2.225, 0, .092), (.10, 2.17, 0, .080), (.07, 2.10, 0, .092)], .95); c('n', 'torso', 'scarf', (.07, 2.09, 0), (.185, 2.00, 0), .085, .030, 1.1)
c('k', 'rhead', 'skin', (.165, 2.275, 0), (.178, 2.255, 0), .017, .022)
c('t', 'body', 'belt', (.0, 1.635, 0), (.0, 1.665, 0), .168, .168, 1.24)
for s in (1, -1):
    c('e', 'head', 'dark', (1.262, 1.790, .070 * s), (1.275, 1.775, .071 * s), .021, .019)
    chain('e', 'head', 'belt', [(1.185, 1.93, .055 * s, .012), (1.235, 1.71, .082 * s, .012), (1.42, 1.50, .056 * s, .012), (1.475, 1.555, .020 * s, .012)])
    c('k', 'rhead', 'dark', (.150, 2.296, .036 * s), (.152, 2.296, .046 * s), .016, .014)
    chain('p', 'torso', 'shirt', [(.03, 2.05, .20 * s, .078), (.06, 1.80, .31 * s, .060), (.30, 1.68, .13 * s, .046)]); c('k', 'torso', 'skin', (.33, 1.675, .11 * s), (.38, 1.67, .08 * s), .042, .040)
    chain('p', 'body', 'jeans', [(.0, 1.53, .12 * s, .125), (.27, 1.26, .345 * s, .088), (.15, .92, .385 * s, .068)]); chain('b', 'body', 'boot', [(.17, 1.02, .383 * s, .072), (.13, .78, .395 * s, .056), (.17, .72, .40 * s, .052), (.33, .705, .41 * s, .040)])
def dist(p, pr):
    _, _, _, a, b, ra, rb, sq = pr; q = p / np.array([1, 1, sq]); A = a / np.array([1, 1, sq]); B = b / np.array([1, 1, sq]); d = B - A
    t = np.clip(((q - A) @ d) / (d @ d), 0, 1); return (np.linalg.norm(q - A - t[..., None] * d, axis=-1) - (ra + (rb - ra) * t)) * min(1, sq ** .5)
smin = lambda a, b, k: np.minimum(a, b) - np.maximum(k - np.abs(a - b), 0) ** 2 / (4 * k)
h = .0165; lo = np.array([-1.35, -.06, -.62]); n = np.ceil((np.array([1.72, 2.52, .62]) - lo) / h).astype(int)
g = np.stack(np.meshgrid(*[lo[i] + np.arange(n[i]) * h for i in range(3)], indexing='ij'), -1).astype(np.float32); G = {}
for pr in P:
    a, b = np.minimum(pr[3], pr[4]) - .42, np.maximum(pr[3], pr[4]) + .42; i0 = np.maximum(((a - lo) / h).astype(int), 0); i1 = np.minimum(((b - lo) / h).astype(int) + 1, n)
    s = tuple(slice(x, y) for x, y in zip(i0, i1)); F = G.setdefault(pr[0], np.full(n, .4, np.float32)); F[s] = smin(F[s], dist(g[s], pr), .055 if pr[0] in 'hp' else .03)
V, T, K = [], [], []; budget = dict(h=9500, m=1300, s=900, p=3600, k=1200, b=900, n=700, t=300, e=900)
bn = list(BONES)
skin_i, skin_w, col = [], [], []; off = 0
for k, F in G.items():
    v, f, _, _ = marching_cubes(F, 0, spacing=(h,) * 3); v = (v + lo).astype(np.float32); f = f[:, ::-1].astype(np.uint32)
    v, f = fast_simplification.simplify(v, f, target_count=min(budget[k], len(f) - 1), agg=3)
    prs = [p for p in P if p[0] == k]; D = np.stack([dist(v, p) for p in prs], 1); bs = sorted({p[1] for p in prs}, key=bn.index)
    DB = np.stack([D[:, [i for i, p in enumerate(prs) if p[1] == b]].min(1) for b in bs], 1); w = np.exp(-(DB - DB.min(1, keepdims=True)) / .022)
    o = np.argsort(-w, 1)[:, :4]; ww = np.take_along_axis(w, o, 1); ii = np.array([bn.index(b) for b in bs])[o]
    if ww.shape[1] < 4: ww = np.pad(ww, ((0, 0), (0, 4 - ww.shape[1]))); ii = np.pad(ii, ((0, 0), (0, 4 - ii.shape[1])))
    cw = np.exp(-(D - D.min(1, keepdims=True)) / .012); cw /= cw.sum(1, keepdims=True); C = cw @ np.array([COL[p[2]] for p in prs])
    if k == 'h': C *= (.78 + .4 * np.clip(v[:, 1:2] - .6, 0, 1))
    if k == 'h':               # a white blaze down the face
        a, b = np.array([1.24, 1.92]), np.array([1.60, 1.42]); d = b - a; t = np.clip((v[:, :2] - a) @ d / (d @ d), 0, 1); q = np.hypot(np.linalg.norm(v[:, :2] - a - t[:, None] * d, axis=1), v[:, 2] * 1.5)
        k1 = np.clip((.062 - q) / .02, 0, 1)[:, None] * (v[:, :1] > 1.1); C = C * (1 - k1) + np.array([190, 176, 160]) * k1
    V.append(v); T.append(f + off); off += len(v); skin_i.append(ii); skin_w.append(ww / ww.sum(1, keepdims=True)); col.append(C)
# the hat: a turned crown with its crease, a wide brim curled at the sides
N, prof = 40, [(.0, .150, 1), (.05, .152, 1), (.085, .138, 1), (.100, .115, 1), (.108, .045, 1), (.113, .010, 1), (.215, .012, 0), (.222, .006, 0), (.215, .0, 0), (.09, -.004, 0)]
hv = []
for r, y, top in prof:
    for j in range(N):
        a = j / N * 2 * np.pi; ca, sa = np.cos(a), np.sin(a); x, z, yy = r * 1.12 * ca, r * .95 * sa, y
        if top and y > .1: yy -= .040 * np.exp(-(z / .032) ** 2) * (r < .09) + .02 * (ca > .3) * ca * (r > .04)
        if r > .15: yy += .065 * abs(sa) ** 2.4 * (r / .22) - .022 * abs(ca) ** 3
        hv.append((x + .07, yy + 2.375, z))
hf = [t for i in range(len(prof) - 1) for j in range(N) for t in ((i * N + j, (i + 1) * N + j, i * N + (j + 1) % N), (i * N + (j + 1) % N, (i + 1) * N + j, (i + 1) * N + (j + 1) % N))]
hv = np.array(hv, np.float32); V.append(hv); T.append(np.array(hf, np.uint32)[:, ::-1] + off); si = np.zeros((len(hv), 4), int); si[:, 0] = bn.index('rhead'); sw = np.zeros((len(hv), 4)); sw[:, 0] = 1; skin_i.append(si); skin_w.append(sw); col.append(np.tile(COL['hat'], (len(hv), 1)))
def outward(v, f):             # every surface faces out
    a, b, c3 = v[f[:, 0]], v[f[:, 1]], v[f[:, 2]]; return f if np.einsum('ij,ij->i', a - v.mean(0), np.cross(b - a, c3 - a)).sum() > 0 else f[:, ::-1]
offs = np.cumsum([0] + [len(x) for x in V]); T = [outward(v, t - o) + o for v, t, o in zip(V, T, offs)]
V, T = np.concatenate(V), np.concatenate(T).astype(np.uint32); I, Wt, C = np.concatenate(skin_i), np.concatenate(skin_w), np.concatenate(col)
q = np.round(Wt * 255).astype(int); q[:, 0] += 255 - q.sum(1)
part = np.concatenate([np.full(len(x), i) for i, x in enumerate(col)])         # h m s p k b hat: lets each rider have its own coat, shirt and hat
hd = json.dumps(dict(v=len(V), t=len(T), s=5000, bones=[[b, bn.index(p) if p else -1, x, y, z] for b, (p, x, y, z) in BONES.items()], parts=list(G) + ['hat']), separators=(',', ':')).encode(); hd += b' ' * (-len(hd) % 4)
assert len(V) < 65536
blob = struct.pack('<I', len(hd)) + hd + np.round(V * 5000).astype('<i2').tobytes() + T.astype('<u2').tobytes() + I.astype('u1').tobytes() + q.astype('u1').tobytes() + np.clip(np.round(C), 0, 255).astype('u1').tobytes() + part.astype('u1').tobytes()
open(sys.argv[1], 'wb').write(blob); print(len(V), 'points', len(T), 'triangles', len(blob) // 1024, 'KB')
