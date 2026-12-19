#!/usr/bin/env python3
"""Re-cut the intro film so the story runs back: Yanis' intro, and while he says "Let me show you how."
the picture crossfades onto the pool shot where the video lands on the phone in David's hand (his
voice ends over it); that shot plays in reverse up the dive to the cabin
porthole. There Yanis' ending ("Hey you ...") is already in the porthole, talking, and the porthole
opens out to full frame (the engine's own card move, redrawn with the ending inside), then he goes on.

usage: reverse.py <forward film.mp4> <out base, e.g. /tmp/film-r> [crf]
needs numpy and the forward film's own cue sheet next to it (<film>.json).
writes <out>.mp4, <out>.jpg (poster) and <out>.json (cue sheet).

Forward timeline (s, v4 film): intro voice ends 33.06; from 33.898 the live card (Yanis on the sunset)
closes into the porthole: the engine's beat-05 move, s4 = .3815 * (t - 33.898), card gone at s4 = .98
(36.467 s); phone close-up crossfades to Yanis' ending at 55.27-55.6; ending voice 56.17-62.6.
The card geometry below is presenter.js's (05 -> 06: uRect, uRad, uVS, uVX, uVY, uA).
"""
import json, subprocess, sys, tempfile
from pathlib import Path
import numpy as np

src, out = Path(sys.argv[1]), Path(sys.argv[2])
crf = sys.argv[3] if len(sys.argv) > 3 else '27'
FPS = 30
A_END = 34.2            # the reverse runs back to here (Yanis full frame, before the card moves)
CUT = 32.4              # the intro's picture ends here, during "Let me show you how" (31.6-33.06)
VOICE_END = 33.25       # ... whose voice runs on over the phone in David's hand
R_FROM = 55.6           # the reverse starts here (phone / ending crossfade) and runs back to A_END
X1 = .5                 # crossfade intro -> reverse
S_END = 55.7            # Yanis' ending, first clean frame: it appears in the porthole from here
PR = .21806             # porthole glass radius / frame height (engine: VL[PORT].pr)
# the reverse is sped up in the middle (Dec 2026): it starts at its own pace on the phone in David's hand, races up
# the pool and the dive (VMAX, frames blended into a light motion blur) and slows back down before the porthole
VMAX, UP, DOWN = 2.3, (1.2, 4.2), (5.5, 2.0)   # peak speed; ramp up between these seconds of the reverse;
                                               # ramp down between these seconds before its end

W, H = map(int, subprocess.check_output(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', str(src)]).decode().strip().split(',')[:2])
N = int(subprocess.check_output(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-count_packets', '-show_entries', 'stream=nb_read_packets', '-of', 'csv=p=0', str(src)]).decode().strip().strip(','))
n_a, n_r = round(A_END * FPS), round(R_FROM * FPS)
n_s = round(S_END * FPS)
o1 = CUT - X1
r_len = (n_r - n_a + 1) / FPS

def run(a): subprocess.run(['ffmpeg', '-v', 'error', '-y'] + a, check=True)
def frames(a, b):
    p = subprocess.Popen(['ffmpeg', '-v', 'error', '-i', str(src), '-vf', f"select='between(n,{a},{b})'", '-vsync', '0', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE)
    while True:
        buf = p.stdout.read(W * H * 3)
        if len(buf) < W * H * 3: break
        yield np.frombuffer(buf, np.uint8).reshape(H, W, 3)
    p.wait()

ease = lambda t: np.where(t < .5, 4 * t ** 3, 1 - (-2 * t + 2) ** 3 / 2)
lin = lambda x, a, b: np.clip((x - a) / (b - a), 0, 1)
mix = lambda a, b, t: a + (b - a) * t
sstep = lambda a, b, x: (lambda u: u * u * (3 - 2 * u))(np.clip((x - a) / (b - a), 0, 1))
RING = np.array([.89, .78, .58], np.float32) * 255
ca0 = W / H

def bilinear(img, x, y):
    x = np.clip(x, 0, W - 1.001); y = np.clip(y, 0, H - 1.001)
    x0, y0 = x.astype(int), y.astype(int); fx, fy = (x - x0)[..., None], (y - y0)[..., None]
    a, b, c, d = img[y0, x0], img[y0, x0 + 1], img[y0 + 1, x0], img[y0 + 1, x0 + 1]
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy

yy, xx = np.mgrid[0:H, 0:W].astype(np.float32) + .5

def card_edge(t, T0, K, y):
    """left edge of the engine's card on row y at time t (rounded rect, centred)"""
    s4 = K * (t - T0)
    e = float(ease(lin(s4, 0, .7))); rr = PR * H * float(mix(1.15, 1, ease(lin(s4, .2, 1))))
    w, h, rad = mix(W, 2 * rr, e), mix(H, 2 * rr, e), mix(0, rr, e)
    qy = abs(y - H / 2) - (h / 2 - rad)
    return W / 2 - w / 2 if qy <= 0 else W / 2 - (w / 2 - rad) - np.sqrt(max(rad * rad - qy * qy, 0))

# the card move's clock, measured on this film: the card's left edge on one row through the sunset sky,
# fitted with s4 = K (t - T0) (the engine's beat 05 runs at a steady pace here)
ROW = int(H * .45)
meas = []
for i, f in enumerate(frames(round(33.8 * FPS), round(35.5 * FPS))):
    r = f[ROW].astype(int); xs = np.where((r[:, 0] - r[:, 2] > 70) & (r[:, 0] > 150))[0]
    if len(xs) and 12 < xs[0] < W * .3: meas.append(((round(33.8 * FPS) + i) / FPS, xs[0]))
best = None
for T0 in np.arange(33.80, 34.0, .004):
    for K in np.arange(.36, .41, .001):
        for d in (2, 3, 4, 5):
            err = sum((x - d - card_edge(t, T0, K, ROW)) ** 2 for t, x in meas)
            if best is None or err < best[0]: best = (err, T0, K, d)
_, T0, K, _ = best
if np.sqrt(best[0] / len(meas)) > 4:            # portrait: the card barely moves sideways, so the fit is loose;
    T0, K = 33.900, .373                         # the clock is the landscape film's (same engine run, same beat)
print(f'card move: T0 {T0:.3f} s, K {K:.4f}/s, rms {np.sqrt(best[0] / len(meas)):.1f} px over {len(meas)} frames')
t_gone = T0 + .98 / K
n_cf = int(t_gone * FPS)                      # last frame with the card on it
n_e = n_s + (n_cf - n_a) + 1                  # first full-frame ending frame after the reverse
total = o1 + r_len + (N - n_e) / FPS
L_SRC = n_r - n_cf                            # frames in the reverse above the card
def speed(tau):                               # source frames per output frame, tau in source frames
    s, L = tau / FPS, L_SRC / FPS
    return 1 + (VMAX - 1) * float(sstep(*UP, s)) * (1 - float(sstep(L - DOWN[0], L - DOWN[1], s)))
R_OUT, tau = 0, 0.
while tau <= L_SRC - 1: tau += speed(tau); R_OUT += 1
r_len = (R_OUT + n_cf - n_a + 1) / FPS
total = o1 + r_len + (N - n_e) / FPS
t_in = o1 + R_OUT / FPS                       # output time the ending appears in the porthole

def card(frame, ending, base_gone, t, T0, K):
    """the forward film's frame at t with the card's content replaced by the ending's full frame"""
    frame, ending, base_gone = (x.astype(np.float32) for x in (frame, ending, base_gone))
    s4 = K * (t - T0)
    e = float(ease(lin(s4, 0, .7))); vsc = float(mix(1.15, 1, ease(lin(s4, .2, 1))))
    rr = PR * H * vsc
    w, h, rad = mix(W, 2 * rr, e), mix(H, 2 * rr, e), mix(0, rr, e)
    uA = 1 - float(lin(s4, .78, .98))
    u = (xx - (W - w) / 2) / w; v = 1 - (yy - (H - h) / 2) / h
    ca, vs = w / h, mix(.86, 1.7, e)
    vx = mix(.5, .475, e) + (u - .5) * ca / (vs * 1.7778); vy = mix(.5 / .86, .62, e) + (v - .5) / vs
    U = .5 + (vx - .5) * .86 * 1.7778 / ca0; V = .5 + (vy - .5 / .86) * .86
    c = bilinear(ending, U * W - .5, (1 - V) * H - .5)
    qx, qy = np.abs(xx - W / 2) - (w / 2 - rad), np.abs(yy - H / 2) - (h / 2 - rad)
    sd = np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - rad
    if rad >= 1: c = mix(c, RING, (sstep(1.6, 0, np.abs(sd + 2)) )[..., None])
    old = np.clip(.5 - sd, 0, 1)[..., None]                       # where the old card was
    base = frame if uA >= 1 else mix(frame, base_gone, old)         # under a fading card: the porthole without it
    a = (np.clip(2 - sd, 0, 1) * uA)[..., None]                    # 1.5 px wider, to cover the old edge
    return np.clip(mix(base, c, a), 0, 255).astype(np.uint8)

with tempfile.TemporaryDirectory() as tmp:
    tmp = Path(tmp)
    # 1. the reverse above the card: phone -> pool -> dive -> porthole, in chunks (reverse keeps frames in memory)
    chunks, a = [], n_cf + 1
    while a <= n_r:
        b = min(a + 89, n_r); c = tmp / f'r{a:05d}.mkv'
        run(['-i', str(src), '-an', '-vf', f"select='between(n,{a},{b})',setpts=N/{FPS}/TB,reverse", '-c:v', 'ffv1', str(c)])
        chunks.append(c); a = b + 1
    # 2. the card stretch, redrawn with the ending inside, written back to front
    endings = list(frames(n_s, n_s + (n_cf - n_a)))
    gone = next(frames(n_cf + 1, n_cf + 1))
    fwd = list(frames(n_a, n_cf))
    cp = tmp / 'card.mkv'
    enc = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-pix_fmt', 'yuv420p', '-c:v', 'ffv1', str(cp)], stdin=subprocess.PIPE)
    for j, n in enumerate(range(n_cf, n_a - 1, -1)):
        enc.stdin.write(card(fwd[n - n_a], endings[j], gone, n / FPS, T0, K).tobytes())
    enc.stdin.close(); enc.wait()
    del fwd, endings
    raw = tmp / 'raw.mkv'; lr = tmp / 'lraw.txt'
    lr.write_text(''.join(f"file '{c}'\n" for c in reversed(chunks)))
    run(['-f', 'concat', '-safe', '0', '-i', str(lr), '-c', 'copy', str(raw)])
    ramp = tmp / 'ramp.mkv'
    rp = subprocess.Popen(['ffmpeg', '-v', 'error', '-i', str(raw), '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE)
    enc = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-pix_fmt', 'yuv420p', '-c:v', 'ffv1', str(ramp)], stdin=subprocess.PIPE)
    buf = {}                        # a sliding window of the reversed frames, read in order
    def get(j):
        while j not in buf:
            b = rp.stdout.read(W * H * 3)
            if len(b) < W * H * 3: return buf[max(buf)]
            buf[get.n] = np.frombuffer(b, np.uint8).reshape(H, W, 3); get.n += 1
        return buf[j]
    get.n = 0
    tau = 0.
    while tau <= L_SRC - 1:
        v = speed(tau); hw = max(.5, v / 2)
        js = range(int(np.ceil(tau - hw + 1e-6)), int(np.floor(tau + hw - 1e-6)) + 1)
        js = [j for j in js if 0 <= j < L_SRC] or [int(round(tau))]
        wts = np.array([max(1e-3, 1 - abs(j - tau) / (hw + .5)) for j in js], np.float32)
        acc = sum(get(j).astype(np.float32) * w for j, w in zip(js, wts)) / wts.sum()
        enc.stdin.write(np.clip(acc + .5, 0, 255).astype(np.uint8).tobytes())
        for k in [k for k in buf if k < js[0] - 1]: del buf[k]
        tau += v
    rp.stdout.close(); rp.wait(); enc.stdin.close(); enc.wait()
    lst = tmp / 'list.txt'
    lst.write_text(f"file '{ramp}'\nfile '{cp}'\n")
    rev = tmp / 'rev.mkv'
    run(['-f', 'concat', '-safe', '0', '-i', str(lst), '-c', 'copy', str(rev)])

    # 3. intro -> (crossfade) reverse -> the ending, full frame, straight on
    fc = (f"[0:v]trim=0:{CUT},setpts=PTS-STARTPTS,fps={FPS},format=yuv420p[a];"
          f"[1:v]setpts=PTS-STARTPTS,fps={FPS},format=yuv420p[r];"
          f"[0:v]select='gte(n,{n_e})',setpts=N/{FPS}/TB,format=yuv420p[e];"
          f"[a][r]xfade=transition=fade:duration={X1}:offset={o1:.3f}[ar];"
          f"[ar][e]concat=n=2:v=1:a=0[v];"
          f"[0:a]atrim=0:{VOICE_END},asetpts=PTS-STARTPTS,afade=t=out:st={VOICE_END - .15:.2f}:d=0.15[a1];"
          f"[0:a]atrim={S_END},asetpts=PTS-STARTPTS,adelay={int(t_in * 1000)}:all=1[a3];"
          f"[a1][a3]amix=inputs=2:normalize=0:duration=longest,apad,atrim=0:{total:.3f}[au]")
    run(['-i', str(src), '-i', str(rev), '-filter_complex', fc, '-map', '[v]', '-map', '[au]',
         '-c:v', 'libx264', '-preset', 'slow', '-crf', crf, '-profile:v', 'high', '-pix_fmt', 'yuv420p',
         '-g', '15', '-keyint_min', '15', '-sc_threshold', '0', '-bf', '2',
         '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', str(out) + '.mp4'])
    run(['-ss', '0.6', '-i', str(out) + '.mp4', '-frames:v', '1', '-q:v', '4', str(out) + '.jpg'])

# cue sheet: intro titles unchanged, "Now I'm wherever they are" over the reverse, "Your turn" as
# the ending appears in the porthole, booking card once he is full frame
full = o1 + r_len
cues = json.loads(src.with_suffix('.json').read_text())
lines = [l for l in cues['lines'] if l['t'] < CUT - 1 and l['k'] not in (5, 6)]
lines += [{'t': round(VOICE_END + .15, 3), 'k': 5, 'gone': round(VOICE_END + 5.65, 3)}, {'t': round(t_in + .3, 3), 'k': 6, 'gone': None}]
cues.update(dur=round(total, 3), lines=lines,
            voice=[[23.533, 33.633], [round(t_in + 56.17 - S_END - .2, 3), round(t_in + 62.6 - S_END, 3)]],
            sheet={'t0': round(full + .3, 3), 't1': round(full + 1.73, 3)})
Path(str(out) + '.json').write_text(json.dumps(cues, separators=(',', ':')))
print(f'{out}: {total:.3f} s; ending in the porthole at {t_in:.2f} s, full frame at {full:.2f} s')
