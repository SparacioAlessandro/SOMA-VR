# How alike are the two arms? python3 match.py <dev dir> [out.json]
# For every theme and arm, once a second of a 120 s session from the participant's seat (looking at the actor's usual place),
# it renders the view and measures how much of the picture differs between the arms, and how much each picture changes from
# one moment to 0.2 s later (visible movement). Descriptive figures for the investigator, not a pass/fail test.
import sys, json, http.server, threading, functools, statistics as S
from playwright.sync_api import sync_playwright
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
h = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=sys.argv[1])); threading.Thread(target=h.serve_forever, daemon=True).start()
VIEW = {'letting_go': (0, -0.25), 'letting_go_river': (0.02, -0.17), 'patience_seed': (-0.4, -0.15), 'gentleness_figure': (0.55, -0.15), 'gentleness_hands': (0, -0.75), 'acceptance_stone': (0, -0.7)}
JS = '''([id, yaw, pitch, st]) => { const W = 240, H = 180, g = __dev.renderer.getContext(); __dev.__s || (__dev.renderer.setPixelRatio(1), __dev.renderer.setSize(W, H, false), __dev.camera.aspect = W / H, __dev.__s = 1);
  const shot = (s, c) => { __dev.seek(id, s, 120, c, { yaw, pitch, fov: 60, t: 50 }); const b = new Uint8Array(W * H * 4); g.readPixels(0, 0, W, H, g.RGBA, g.UNSIGNED_BYTE, b); return b; };
  const dif = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 36) n++; return 100 * n / (W * H); };
  const m = shot(st, 'mindfulness'), m2 = shot(st + 0.2, 'mindfulness'), c = shot(st, 'control'), c2 = shot(st + 0.2, 'control'); return [dif(m, m2), dif(c, c2), dif(m, c)]; }'''
out = {}
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']); pg = b.new_page(); pg.goto(f'http://127.0.0.1:{h.server_address[1]}/source/index.html'); pg.wait_for_function('window.__dev', timeout=120000); pg.evaluate('__dev.stop()')
    ms = lambda x: '%.2f (SD %.2f)' % (S.mean(x), S.stdev(x))
    print('per cent of the picture; mean (SD) over the session\n%-20s %-22s %-22s %s' % ('theme', 'movement, mindfulness', 'movement, control', 'difference between arms'))
    for t, (y, pt) in VIEW.items():
        R = [pg.evaluate(JS, [t, y, pt, s]) for s in range(1, 119, 3)]; m, c, d = zip(*R); out[t] = {'movement_mindfulness': m, 'movement_control': c, 'difference': d}
        print('%-20s %-22s %-22s %s' % (t, ms(m), ms(c), ms(d)), flush=True)
    b.close()
if len(sys.argv) > 2: json.dump(out, open(sys.argv[2], 'w'))
