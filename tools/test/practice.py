# The four practices with one room for both conditions: python3 practice.py <dev dir>. The two conditions must give the same picture at the
# same second, the length follows the scene, the captions are the full script in order, with its silences.
import sys, http.server, threading, functools
from playwright.sync_api import sync_playwright
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
h = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=sys.argv[1])); threading.Thread(target=h.serve_forever, daemon=True).start()
bad = 0
def ck(n, ok, x=''):
    global bad; bad += not ok; print('PASS' if ok else 'FAIL', n, x, flush=True)
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']); g = b.new_page(); err = []; g.on('pageerror', lambda e: err.append(str(e)[:200]))
    g.goto(f'http://127.0.0.1:{h.server_address[1]}/source/index.html?q=low'); g.wait_for_function('window.__dev', timeout=120000); g.wait_for_selector('#startBtn:not([disabled])', timeout=120000)
    for t in ('practice_a', 'practice_c', 'practice_k', 'practice_l'):
        g.select_option('#theme', t); g.wait_for_timeout(1500); ck(t + ': the length becomes 10 minutes', g.input_value('#dur') == '600', g.inner_text('#lenNote'))
    g.select_option('#theme', 'letting_go_river'); g.wait_for_timeout(1500); ck('back to a theme scene: the length goes back', g.input_value('#dur') in ('120', '180'), g.input_value('#dur'))
    r = g.evaluate('''() => { const d = __dev; d.stop(); d.renderer.setPixelRatio(1); d.renderer.setSize(240, 180, false); const G = d.renderer.getContext(), shot = (id, t, c, yaw) => { d.seek(id, t, 600, c, { t: 50, yaw }); const a = new Uint8Array(240 * 180 * 4); G.readPixels(0, 0, 240, 180, G.RGBA, G.UNSIGNED_BYTE, a); return a; }, o = [];
      for (const id of ['practice_a', 'practice_c', 'practice_k', 'practice_l']) { let n = 0; shot(id, 5, 'control', 0); for (const [t, y] of [[30, 0], [250, 1.2], [420, -1.2], [590, 3.1]]) { const a = shot(id, t, 'mindfulness', y), b = shot(id, t, 'control', y); for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) n++; }
        const m = d.THEME_MODS[id]; o.push([id, n, ['mindfulness', 'control'].map(c => { const P = m.plan[c], L = m.lines[c]; let ok = P.length === L.length && P[0] > 0 && P[P.length - 1] < 1, min = 9, gap = 0; P.forEach((f, i) => { const e = i + 1 < P.length ? P[i + 1] : 1, s = (e - f) * 600; min = Math.min(min, s / L[i].split(' ').length); gap = Math.max(gap, s); if (e <= f) ok = false; }); return [ok, +min.toFixed(2), +gap.toFixed(0)]; })]); } return o; }''')
    for t, n, c in r: ck(t + ': the same picture in both conditions', n == 0, f'{n} values differ'); ck(t + ': captions in order, time to read each', all(x[0] and x[1] > 0.38 for x in c), str(c))
    ck('no page errors', not err, str(err)); b.close()
sys.exit(1 if bad else 0)
