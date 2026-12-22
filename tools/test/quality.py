# The observation-quality rules on made-up recordings: full window, 0.2 s of a window, a gap, an interruption. Scoring must stay as before.
#   python3 quality.py <served dev build>
import sys, http.server, threading, functools
from playwright.sync_api import sync_playwright
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
h = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=sys.argv[1])); threading.Thread(target=h.serve_forever, daemon=True).start()
JS = '''() => { const mk = (end, skip, br) => { const samples = []; for (let i = 0; i <= end * 10; i++) { const t = i / 10; if (!(skip && t > skip[0] && t < skip[1])) samples.push({ t, yaw: 90, pitch: 0 }); } return __dev.analyse({ meta: { plannedDurationS: 120, headsetInterruptions: br || [] }, samples, events: [{ id: 'bird_left', t: 20 }] }).events[0]; };
 const p = r => ({ q: r.quality, cov: Math.round(r.coveragePct), oriented: r.oriented, eligible: r.eligible }); return { full: p(mk(120)), cut: p(mk(20.2)), gap: p(mk(120, [21, 24])), headset_off: p(mk(120, null, [{ from: 22, to: 23 }])) }; }'''
want = {'full': ('complete', 100), 'cut': ('partial', 3), 'gap': ('partial', 50), 'headset_off': ('interrupted', 100)}
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']); pg = b.new_page(); pg.goto(f'http://127.0.0.1:{h.server_address[1]}/source/index.html'); pg.wait_for_function('window.__dev', timeout=90000); r = pg.evaluate(JS); b.close()
ok = True
for k, (q, c) in want.items(): g = r[k]; good = g['q'] == q and abs(g['cov'] - c) <= 3 and g['oriented'] is False and g['eligible']; ok &= good; print('PASS' if good else 'FAIL', k, g)
sys.exit(0 if ok else 1)
