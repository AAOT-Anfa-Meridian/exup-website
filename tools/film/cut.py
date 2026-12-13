# Drop a stretch of frames from a capture (frames + log) and blend across the join.
# usage: cut.py <in dir> <out dir> <first frame to drop> <first frame kept after> [blend frames=6]
# Used on the film: the overhead plane held still for ~4 s before the dive (Dec 2026: cut 450 → 552, 3.4 s).
import sys, os, json, shutil, cv2
IN, OUT, A, B = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
K = int(sys.argv[5]) if len(sys.argv) > 5 else 6
d = json.load(open(f'{IN}/log.json')); L = d['log']
n = min(len(L), len([f for f in os.listdir(IN) if f.endswith('.jpg')]))
keep = list(range(0, A)) + list(range(B, n))
shutil.rmtree(OUT, ignore_errors=True); os.makedirs(OUT)
for j, i in enumerate(keep):
    src = f'{IN}/f{i:05d}.jpg'; dst = f'{OUT}/f{j:05d}.jpg'
    if A - K <= i < A:                     # the last kept frames fade into the frames just before the join
        w = (i - (A - K) + 1) / (K + 1)
        a = cv2.imread(src); b = cv2.imread(f'{IN}/f{B - K + (i - (A - K)):05d}.jpg')
        cv2.imwrite(dst, cv2.addWeighted(a, 1 - w, b, w, 0), [cv2.IMWRITE_JPEG_QUALITY, 93])
    else:
        os.link(src, dst)
json.dump({**d, 'log': [L[i] for i in keep]}, open(f'{OUT}/log.json', 'w'))
print(f'{n} → {len(keep)} frames ({(n - len(keep)) / d["fps"]:.2f} s cut)')
