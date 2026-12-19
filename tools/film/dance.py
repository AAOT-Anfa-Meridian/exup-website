# Yanis' closing plate with the dance after his last line: his ending (yanis-end) runs until he has finished speaking,
# then dissolves into the dance clip, which starts framed like him (same face size and place) and eases back to full figure.
# The dance is keyed here (green dominance) and laid on the ending's own key green, so the engine keys both alike.
# The dance has no sound: the plate's audio is his voice, then silence (the music carries the end).
# usage: dance.py <yanis-end.mp4> <dance.mp4> <out.mp4>
import sys, subprocess, numpy as np, cv2
END, DANCE, OUT = sys.argv[1:4]
W, H, FPS = 1920, 1080, 30
X0, XD = 6.5, .6                  # dissolve start (s into the ending: he has finished speaking) and length
ZOOM = 2.6                        # seconds for the dance to ease from his framing back to full figure
FACE_END, FACE_DANCE, S0 = (930, 250), (970, 184), 1.76   # one face point in each clip and the head size ratio (template match, score .84)
K = np.array([.167, .275, .108]) * 255                    # the engine's key green for the ending (KEY_END), BGR
def frames(p, extra=[]):
    cmd = ['ffmpeg', '-v', 'error', '-i', p, *extra, '-vf', f'fps={FPS},scale={W}:{H}', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-']
    raw = subprocess.run(cmd, capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.uint8).reshape(-1, H, W, 3)
e = frames(END); d = frames(DANCE)
ease = lambda t: t * t * (3 - 2 * t)
def key(f):
    # background = green hue with some saturation, or dark and greenish (the floor shadow, the dark corner)
    hsv = cv2.cvtColor(f, cv2.COLOR_BGR2HSV).astype(np.float32); h, sa, v = hsv[..., 0], hsv[..., 1], hsv[..., 2]
    f = f.astype(np.float32); b, g, r = f[..., 0], f[..., 1], f[..., 2]
    hue = 1 - np.clip((np.abs(h - 62) - 20) / 8, 0, 1); sat = np.clip((sa - 10) / 22, 0, 1)
    dark = np.clip((60 - v) / 20, 0, 1) * np.clip((g - np.maximum(r, b) + 2) / 4, 0, 1)
    bg = np.maximum(hue * sat, dark)
    a = cv2.GaussianBlur(1 - bg, (3, 3), 0)[..., None]
    f[..., 1] = np.minimum(g, np.maximum(r, b) + 4)          # spill out of the edges
    return f * a + K * (1 - a)
def dance(i):
    t = i / FPS; z = ease(min(1, max(0, (t - .25) / ZOOM)))
    s = S0 + (1 - S0) * z
    tx = (FACE_END[0] - S0 * FACE_DANCE[0]) * (1 - z); ty = (FACE_END[1] - S0 * FACE_DANCE[1]) * (1 - z)
    M = np.float32([[s, 0, tx], [0, s, ty]])
    return cv2.warpAffine(key(d[i]), M, (W, H), flags=cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_CONSTANT, borderValue=K.tolist())
n0 = round(X0 * FPS); nx = round(XD * FPS)
enc = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                        '-ss', '0', '-i', END, '-map', '0:v', '-map', '1:a', '-af', f'apad', '-shortest',
                        '-c:v', 'libx264', '-preset', 'slow', '-crf', '10', '-pix_fmt', 'yuv420p', '-g', '24', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', OUT], stdin=subprocess.PIPE)
for i in range(n0): enc.stdin.write(e[i].tobytes())
for j in range(len(d)):
    f = dance(j)
    if j < nx and n0 + j < len(e):
        w = ease((j + 1) / (nx + 1)); f = e[n0 + j].astype(np.float32) * (1 - w) + f * w
    enc.stdin.write(np.clip(f, 0, 255).astype(np.uint8).tobytes())
enc.stdin.close(); enc.wait()
print(OUT, (n0 + len(d)) / FPS, 's')
