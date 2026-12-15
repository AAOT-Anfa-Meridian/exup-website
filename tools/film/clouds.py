# Lay the cloud bank (tools/film/clouds.html) over the crane shot of a baked film, same length, same cues.
# usage: clouds.py <film.mp4 in> <film.mp4 out> <from s> <to s> <fully covered at s> <starts clearing at s> [cut to hide at s] [crf, default 27]
#   desktop: clouds.py assets/v3/film/film.mp4   /tmp/film.mp4   11.9 16.4 14.4 15.3 15.13
#   phone:   clouds.py assets/v3/film/film-m.mp4 /tmp/film-m.mp4 11.9 16.4 14.4 15.3 15.13
# CHROMIUM=<path> picks a Chromium binary when Playwright's own build is not installed.
# Needs the repo served on :8766 (python3 tools/film/serve.py . 8766), Playwright with Chromium, ffmpeg.
# Run it on the films *without* clouds (git show <commit>:assets/v3/film/film.mp4), never twice on the same file.
# The voice track is copied untouched; the picture is re-encoded with bake.py's settings (keyframe every 15 frames).
import asyncio, json, os, subprocess, sys, tempfile
from playwright.async_api import async_playwright
SRC, OUT, T0, T1, TF, TH = sys.argv[1], sys.argv[2], *map(float, sys.argv[3:7])
TJ = float(sys.argv[7]) if len(sys.argv) > 7 else None
CRF = sys.argv[8] if len(sys.argv) > 8 else '27'
pr = json.loads(subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height,r_frame_rate', '-of', 'json', SRC],
                               capture_output=True, text=True, check=True).stdout)['streams'][0]
W, H = pr['width'], pr['height']; num, den = map(int, pr['r_frame_rate'].split('/')); FPS = num / den
F0, F1 = round(T0 * FPS), round(T1 * FPS); N = F1 - F0
TMP = tempfile.mkdtemp(prefix='clouds_')

async def render():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROMIUM') or None, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        pg = await (await b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=1)).new_page()
        pg.on('pageerror', lambda e: print('ERR', e, flush=True))
        await pg.goto(f'http://localhost:8766/tools/film/clouds.html?full={(TF - T0) / (T1 - T0):.4f}&hold={(TH - T0) / (T1 - T0):.4f}' + (f'&jump={(TJ - T0) / (T1 - T0):.4f}' if TJ else ''), wait_until='load')
        await pg.wait_for_function('window.ready === true')
        for i in range(N):
            await pg.evaluate(f'window.frame({i}, {N})')
            await pg.screenshot(path=f'{TMP}/c{i:04d}.png', omit_background=True)
        await b.close()
asyncio.run(render())
print('clouds', N, 'frames', f'{W}x{H}', TMP, flush=True)

fc = f"[1:v]format=rgba,setpts=PTS-STARTPTS+{F0}/({FPS}*TB)[c];[0:v][c]overlay=eof_action=pass:format=auto,format=yuv420p[v]"
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', SRC, '-framerate', str(FPS), '-i', f'{TMP}/c%04d.png', '-filter_complex', fc, '-map', '[v]', '-map', '0:a',
                '-c:v', 'libx264', '-preset', 'slow', '-crf', CRF, '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-g', '15', '-keyint_min', '15', '-sc_threshold', '0', '-bf', '2',
                '-c:a', 'copy', '-movflags', '+faststart', OUT], check=True)
print(OUT, f'{os.path.getsize(OUT) / 1e6:.1f} MB')
