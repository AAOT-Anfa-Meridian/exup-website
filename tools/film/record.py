# Bake the intro film, step 1: frame-exact capture of the live engine's clean picture (no titles / UI) + a per-frame state log.
# usage: record.py <width> <height> <fps> <max seconds> <out dir> [m]   ('m' = phone render; DSF=1.5 renders it at 1.5x, e.g. 720x1480 -> 1080x2220)
# Needs the engine page served by serve.py on :8777 as engine.html (see CLAUDE.md, "Re-baking the intro film").
import asyncio, sys, json, os, time
from playwright.async_api import async_playwright
W,H,FPS = int(sys.argv[1]), int(sys.argv[2]), int(sys.argv[3]); MAXS=float(sys.argv[4]); OUT=sys.argv[5]
MOBILE = len(sys.argv) > 6 and sys.argv[6] == 'm'
# optional, for re-shooting one stretch: FROM / TO = frame range to save (earlier frames are ticked but not shot),
# HIDE_EXTRA = more CSS selectors to hide (visibility, so their boxes are still logged as 'chan')
FROM = int(os.environ.get('FROM', 0)); TO = int(os.environ.get('TO', 10**9)); HIDE_EXTRA = os.environ.get('HIDE_EXTRA', '')
os.makedirs(OUT, exist_ok=True)
HIDE = '.cur,.cur-ring,.pr-hint,.pr-head,.pr-sheet,.pr-book,.pr-skip,.pr-replay,.pr-sound,.pr-nav,.bar,.menu,.pr-gate,#cookie,.cookie,.ck{display:none!important}'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--autoplay-policy=no-user-gesture-required"])
        ctx = dict(viewport={'width':W,'height':H})
        if MOBILE: ctx.update(device_scale_factor=float(os.environ.get('DSF', 1)), is_mobile=True, has_touch=True, user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1')
        c = await b.new_context(**ctx)
        await c.add_init_script(path=os.path.join(os.path.dirname(os.path.abspath(__file__)), 'vclock.js'))
        await c.add_init_script(script='window.__capture = 1')   # presenter.js: render at the device pixel ratio, no frame-time governor
        pg = await c.new_page(); pg.on('pageerror', lambda e: print('ERR', e, flush=True))
        await pg.goto('http://localhost:8777/engine.html?step=1', wait_until='load')
        for i in range(120):
            await pg.evaluate('__tick(50)'); await pg.evaluate('__render()'); await asyncio.sleep(.05)
        await pg.evaluate("document.querySelector('.pr-gate').click()")
        await pg.add_style_tag(content=HIDE)
        if HIDE_EXTRA: await pg.add_style_tag(content=HIDE_EXTRA + '{visibility:hidden!important}')
        dt = 1000 / FPS; n = 0; t0 = time.time(); endAt = None; log = []
        while n < MAXS * FPS:
            await pg.evaluate(f'__tick({dt})'); await pg.evaluate('__sync()'); await pg.evaluate('__render()')
            if n < FROM:
                n += 1; log.append(None)
                if n % 150 == 0: print(n, 'skipped', f'{(time.time()-t0)/n:.2f}s/frame', flush=True)
                continue
            if n > TO: break
            await pg.screenshot(path=f'{OUT}/f{n:05d}.jpg', type='jpeg', quality=93)
            st = await pg.evaluate("""(()=>{const d=__presDbg(), r=document.querySelector('#pres'), l=r.querySelector('.pr-line:not(.out)'), sh=r.querySelector('.pr-sheet');
              return {P:+d.P.toFixed(4), line:d.line, gone:l?l.classList.contains('gone'):null, lit:r.classList.contains('lit'), quiet:r.classList.contains('quiet'), beat:r.dataset.beat,
                sheet:+(+sh.style.opacity||0).toFixed(3), sy:sh.style.getPropertyValue('--sy'), sub:r.querySelector('.pr-sub').textContent, media:__media(), end:d.endv, chan:[...r.querySelectorAll('.pr-chan .ch')].map(c=>{const t=c.querySelector('.tile')||c, b=t.getBoundingClientRect(); return [b.x,b.y,b.width,b.height,+getComputedStyle(c).opacity]})}})()""")
            log.append(st); n += 1
            if n % 30 == 0: print(n, f'{n/FPS:.1f}s', st['P'], st['line'], st['endv'] if 'endv' in st else st['end'], f'{(time.time()-t0)/n:.2f}s/frame', flush=True)
            if endAt is None and st['P'] >= 6 and st['end'] and st['end'][3]: endAt = n + int(2.0 * FPS)
            if endAt and n >= endAt: break
            if n % 150 == 0: json.dump({'fps': FPS, 'log': log}, open(f'{OUT}/log.json', 'w'))
        json.dump({'fps': FPS, 'log': log}, open(f'{OUT}/log.json', 'w'))
        print('done', n, flush=True)
        await b.close()
asyncio.run(main())
