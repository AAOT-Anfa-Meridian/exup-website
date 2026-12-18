#!/usr/bin/env python3
"""Re-cut the intro film so the story runs back: Yanis' intro ("... Let me show you how."),
then the pool shot where the video lands on the phone, played in reverse up the dive
to the cabin porthole, whose frame opens back onto Yanis, then his ending ("Hey you ...").

usage: reverse.py <film.mp4> <out base, e.g. demo/film-r> [crf]
writes <out>.mp4, <out>.jpg (poster) and <out>.json (cue sheet), from the film's own cue sheet.

Original timeline (s): intro voice ends 33.06, the frame starts shrinking into the porthole at 34.2,
phone close-up crossfades to Yanis' ending at 55.27-55.6, ending voice 56.17-61.7.
"""
import json, subprocess, sys, tempfile, os
from pathlib import Path

src, out = Path(sys.argv[1]), Path(sys.argv[2])
crf = sys.argv[3] if len(sys.argv) > 3 else '27'
FPS = 30
A_END = 34.2          # forward part: 0 -> here (Yanis full frame, before the porthole shrink)
R_FROM, R_TO = 55.6, 34.2   # played backwards: phone/Yanis crossfade -> porthole -> Yanis full frame
E_FROM = 55.8         # Yanis' ending from here to the end
X1, X2 = .4, .3       # crossfades: intro -> reverse, reverse -> ending

dur = float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(src)]))
r_len = R_FROM - R_TO
o1 = A_END - X1                 # reverse starts
o2 = o1 + r_len - X2            # ending starts
total = o2 + (dur - E_FROM)

def run(a): subprocess.run(['ffmpeg', '-v', 'error', '-y'] + a, check=True)

with tempfile.TemporaryDirectory() as tmp:
    tmp = Path(tmp)
    # reverse in chunks (the reverse filter keeps every frame in memory), lossless in between
    f0, f1 = round(R_TO * FPS), round(R_FROM * FPS)
    chunks, step, a = [], 90, f0
    while a < f1:
        b = min(a + step, f1)
        c = tmp / f'r{a:05d}.mkv'
        run(['-i', str(src), '-an', '-vf', f"select='between(n,{a},{b - 1})',setpts=N/{FPS}/TB,reverse", '-c:v', 'ffv1', str(c)])
        chunks.append(c); a = b
    lst = tmp / 'list.txt'
    lst.write_text(''.join(f"file '{c}'\n" for c in reversed(chunks)))
    rev = tmp / 'rev.mkv'
    run(['-f', 'concat', '-safe', '0', '-i', str(lst), '-c', 'copy', str(rev)])

    fc = (f"[0:v]trim=0:{A_END},setpts=PTS-STARTPTS,fps={FPS},format=yuv420p[a];"
          f"[1:v]setpts=PTS-STARTPTS,fps={FPS},format=yuv420p[r];"
          f"[0:v]trim={E_FROM},setpts=PTS-STARTPTS,fps={FPS},format=yuv420p[e];"
          f"[a][r]xfade=transition=fade:duration={X1}:offset={o1:.3f}[ar];"
          f"[ar][e]xfade=transition=fade:duration={X2}:offset={o2:.3f}[v];"
          f"[0:a]atrim=0:{A_END - X1},asetpts=PTS-STARTPTS[a1];"
          f"[0:a]atrim={E_FROM},asetpts=PTS-STARTPTS,adelay={int(o2 * 1000)}:all=1[a3];"
          f"[a1][a3]amix=inputs=2:normalize=0:duration=longest,apad,atrim=0:{total:.3f}[au]")
    run(['-i', str(src), '-i', str(rev), '-filter_complex', fc, '-map', '[v]', '-map', '[au]',
         '-c:v', 'libx264', '-preset', 'slow', '-crf', crf, '-profile:v', 'high', '-pix_fmt', 'yuv420p',
         '-g', '15', '-keyint_min', '15', '-sc_threshold', '0', '-bf', '2',
         '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart', str(out) + '.mp4'])
    run(['-ss', '0.6', '-i', str(out) + '.mp4', '-frames:v', '1', '-q:v', '4', str(out) + '.jpg'])

# cue sheet: titles of the intro unchanged, "Now I'm wherever they are" over the reverse,
# "Your turn" as the porthole opens back onto Yanis, booking card with his ending
cues = json.loads(src.with_suffix('.json').read_text())
lines = [l for l in cues['lines'] if l['t'] < A_END - 1 and l['k'] not in (5, 6)]
lines += [{'t': round(o1 + .6, 3), 'k': 5, 'gone': round(o1 + 6.1, 3)},
          {'t': round(o2 - 1.7, 3), 'k': 6, 'gone': None}]
cues.update(dur=round(total, 3), lines=lines,
            voice=[[23.533, 33.633], [round(o2 + .3, 3), round(o2 + 62.6 - E_FROM, 3)]],
            sheet={'t0': round(o2, 3), 't1': round(o2 + 1.43, 3)})
Path(str(out) + '.json').write_text(json.dumps(cues, separators=(',', ':')))
print(f'{out}: {total:.3f} s, reverse {o1:.2f}-{o1 + r_len:.2f}, ending from {o2:.2f}')
