# Release-gate session tests (dev only). python3 gate.py <soma-vr dir> <out.json> [quick]
# Runs real sessions in headless Chromium with a fake clock stepped in 0.5 s jumps (STEP, ms, in the environment) (deterministic, fast), for the
# bundled page over file:// and http, and the modular source page over http.
import sys, json, http.server, threading, functools, os, time
from playwright.sync_api import sync_playwright
root, outp = sys.argv[1], sys.argv[2]; quick = len(sys.argv) > 3
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
httpd = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=root)); port = httpd.server_address[1]
threading.Thread(target=httpd.serve_forever, daemon=True).start()
THEMES = os.environ.get('THEMES', 'opening,letting_go,gentleness_hands,gentleness_figure,letting_go_river,patience_seed,acceptance_stone,letting_go_flight,patience_flock,gentleness_lab,acceptance_archive').split(',')
combos = []
for th in THEMES:
    for cond in ['mindfulness', 'control']:
        for q in ['', '?q=low']:
            combos.append(('bundled-file', 'file://' + os.path.abspath(root) + '/index.html' + q, th, cond, q))
        combos.append(('source-http', f'http://127.0.0.1:{port}/source/index.html', th, cond, ''))
    combos.append(('bundled-http', f'http://127.0.0.1:{port}/index.html', th, 'mindfulness', ''))
if quick: combos = combos[:2]
res = []; STEP = int(os.environ.get('STEP', 500)); MODES = os.environ.get('MODES', '').split(',') if os.environ.get('MODES') else None
if MODES: combos = [c for c in combos if c[0] + c[4] in MODES]
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'])
    for mode, url, th, cond, q in combos:
        t0 = time.time(); ctx = b.new_context(viewport={'width': 420, 'height': 420}); pg = ctx.new_page()
        errs = []; pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e))); pg.on('console', lambda m: m.type == 'error' and errs.append('console: ' + m.text))
        pg.clock.install()
        r = {'mode': mode, 'theme': th, 'cond': cond, 'q': q}
        try:
            pg.goto(url); pg.wait_for_selector('#startBtn:not([disabled])', timeout=60000)
            for _ in range(6): pg.clock.run_for(100)
            pg.fill('#pid', 'gate'); pg.select_option('#theme', th); pg.select_option('#cond', cond); pg.select_option('#dur', '45'); pg.select_option('#voice', 'captions')
            pg.click('#startBtn')
            for _ in range(int(48000 / STEP)): pg.clock.fast_forward(STEP)
            for _ in range(4): pg.clock.run_for(100)
            js = pg.eval_on_selector('#outJson', 'e => e.value'); d = json.loads(js)
            m = d.get('meta', {}); ev = d.get('events', [])
            r.update(completed=m.get('completed'), theme_meta=m.get('theme'), narration=m.get('narration'), version=m.get('version'),
                     events=[e.get('id') for e in ev], samples=len(d.get('samples', [])) if 'samples' in d else None,
                     csv_rows=pg.eval_on_selector('#outCsv', 'e => e.value.split("\\n").length'))
        except Exception as e:
            r['exception'] = str(e)[:300]
        r['errors'] = errs[:5]; r['secs'] = round(time.time() - t0, 1); res.append(r); print(json.dumps(r)[:400], flush=True)
        ctx.close()
    b.close()
json.dump(res, open(outp, 'w'), indent=1)

SIX = ['bird_left', 'breeze', 'butterfly', 'light', 'chimes', 'bird_right']
bad = [r for r in res if not (r.get('completed') and r.get('events') == SIX and not r.get('errors'))]
print(f'{len(res)} sessions, {len(bad)} failed'); [print('FAILED', r['mode'], r['theme'], r['cond'], r['q'], r.get('errors')) for r in bad]; sys.exit(1 if bad or not res else 0)
