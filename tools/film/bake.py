# Bake the intro film, step 2: capture (frames + state log) → video with Yanis's voice, poster, cue sheet.
# usage: bake.py <capture dir> <out base, e.g. assets/v3/film/film> <crf, 29 used> [scale WxH]
# The voice is copied from the plates as continuous slices (one per run of frames), never frame by frame:
# per-frame chunks leave seams every 1/30 s that sound like crackle.
import json, sys, os, subprocess, numpy as np
CAP, OUT, CRF = sys.argv[1], sys.argv[2], sys.argv[3]
SCALE = sys.argv[4] if len(sys.argv) > 4 else None
PRES = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'v3', 'presenter') + '/'
d = json.load(open(f'{CAP}/log.json')); fps = d['fps']; L = d['log']
n = min(len(L), len([f for f in os.listdir(CAP) if f.endswith('.jpg')]))
SR = 48000; spf = SR / fps
VOICE = ('yanis-gs', 'yanis-end')

# ---- voice: runs of frames where one voice plate plays on, its clock advancing ~1 frame each time
srcs = {}
def pcm(name):
    if name not in srcs:
        raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', PRES + name, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout
        srcs[name] = np.frombuffer(raw, np.float32).reshape(-1, 2)
    return srcs[name]
runs = []; cur = None
for i in range(n):
    hit = [m for m in L[i]['media'] if not m[2] and not m[3] and m[4] > .01 and m[0].startswith(VOICE)]
    if not hit: cur = None; continue
    name, t, _, _, vol, rate = hit[0]
    if cur and cur['name'] == name and cur['i1'] == i - 1 and .02 < t - cur['tl'] < .05:
        cur['i1'] = i; cur['tl'] = t; cur['vols'].append(vol)
    else:
        cur = {'name': name, 'i0': i, 'i1': i, 't0': t, 'tl': t, 'vols': [vol]}; runs.append(cur)
out = np.zeros((int(n * spf) + SR, 2), np.float32); fade = int(.012 * SR)
for r in runs:
    a = pcm(r['name']); k = r['i1'] - r['i0'] + 1
    s0 = int(round(r['t0'] * SR)); seg = a[s0:s0 + int(round(k * spf))].copy(); ns = len(seg)
    if ns < 2: continue
    env = np.interp(np.arange(ns), (np.arange(k) + .5) * spf, r['vols']).astype(np.float32)
    f = min(fade, ns // 2); env[:f] *= np.linspace(0, 1, f); env[-f:] *= np.linspace(1, 0, f)
    o = int(round(r['i0'] * spf)); out[o:o + ns] += seg * env[:, None]
wav = f'{CAP}/voice.wav'
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'pcm_s16le', wav],
               input=np.clip(out[:int(n * spf)], -1, 1).tobytes(), check=True)
voice = [[round(r['i0'] / fps, 3), round((r['i1'] + 1) / fps, 3)] for r in runs if max(r['vols']) > .05]

# ---- cue sheet: when each line arrives and when it leaves the picture
lines = []; prev = object(); pg = False
for i in range(n):
    st = L[i]
    if st['line'] != prev or (pg and not st['gone']):   # a new line, or the same line built again (the first one, as the gate clears)
        prev = st['line']; lines.append({'t': round(i / fps, 3), 'k': st['line'], 'gone': None})
    pg = bool(st['gone'])
    if st['gone'] and lines and lines[-1]['gone'] is None: lines[-1]['gone'] = round(i / fps, 3)
lines = [c for c in lines if c['gone'] != c['t']]
# hand timing kept across re-bakes: the first title lands as the car door shuts (2.3 s); the place line comes first
if lines and lines[0]['k'] == 0: lines[0]['t'] = 2.3
# the opening monologue (Dec 2026): 0 → 0a → 0c; '0b' ("I just needed more of me") was cut
lines = [c for c in lines if c['k'] not in ('0b', 1)]   # "I was never here" (1) was cut too
for c in lines:
    if c['k'] == '0a': c['t'] = 6.0
    if c['k'] == '0c': c['t'] = 10.6; c['gone'] = 14.8   # leaves as the dive starts (timeline after cut.py 450 552)
sheet = None
on = [i for i in range(n) if L[i]['sheet'] > .001]
if on:
    full = [i for i in on if L[i]['sheet'] >= .995]
    sheet = {'t0': round(on[0] / fps, 3), 't1': round((full[0] if full else on[-1]) / fps, 3)}
json.dump({'dur': round(n / fps, 3), 'fps': fps, 'pre': {'t': .5}, 'lines': lines, 'voice': voice, 'sheet': sheet}, open(OUT + '.json', 'w'), separators=(',', ':'))

# ---- video: denoised (the renderer's grain is noise to the encoder: cleaned, the file is 8x smaller),
#      a keyframe every 15 frames so dragging the scrub point lands on any frame quickly
vf = ['-vf', ','.join(['hqdn3d=4:3:8:6'] + ([f'scale={SCALE.replace("x", ":")}:flags=lanczos'] if SCALE else []))]
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-framerate', str(fps), '-i', f'{CAP}/f%05d.jpg', '-i', wav, '-frames:v', str(n), *vf,
                '-c:v', 'libx264', '-preset', 'slow', '-crf', CRF, '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-g', '15', '-keyint_min', '15', '-sc_threshold', '0', '-bf', '2',
                '-c:a', 'aac', '-b:a', '128k', '-ar', str(SR), '-shortest', '-movflags', '+faststart', OUT + '.mp4'], check=True)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f'{CAP}/f00000.jpg', *(['-vf', f'scale={SCALE.replace("x", ":")}'] if SCALE else []), '-q:v', '4', OUT + '.jpg'], check=True)
print(OUT, f'{os.path.getsize(OUT + ".mp4") / 1e6:.1f} MB', f'{n / fps:.1f}s', 'lines', len(lines), 'voice', voice, 'sheet', sheet)
