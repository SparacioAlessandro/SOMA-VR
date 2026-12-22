# Synchronization (garden, control arm): python3 sync.py <dev dir>. The tippers start out of step, end in step, and none tips
# in the 6 to 12 s window of an event that has a place. Also: the light pack is worn only in Orientation.
import sys, http.server, threading, functools
from playwright.sync_api import sync_playwright
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
h = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=sys.argv[1])); threading.Thread(target=h.serve_forever, daemon=True).start()
JS = """() => { const T = __dev.THREE, o = { control: [], mindfulness: [] }; __dev.renderer.setSize(16, 16, false);
  for (const c of ['control', 'mindfulness']) { __dev.seek('patience_seed', 0, 120, c); const I = __dev.themeInst.patience_seed, m = I.dev().tips, M = new T.Matrix4(), v = new T.Vector3();
    for (let s = 0; s <= 120; s += 0.05) { I.update(s, 120, c, s); o[c].push([0, 1, 2].map(i => { m.getMatrixAt(i, M); v.setFromMatrixColumn(M, 2); return Math.asin(Math.max(-1, Math.min(1, v.y))); })); } }
  return o; }"""
bad = 0
def ck(n, ok, note=''):
    global bad; bad += not ok; print('PASS' if ok else 'FAIL', n, note)
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']); pg = b.new_page(); pg.goto(f'http://127.0.0.1:{h.server_address[1]}/source/index.html'); pg.wait_for_function('window.__dev', timeout=120000); pg.evaluate('__dev.stop()')
    o = pg.evaluate(JS); C = o['control']; tips = [[], [], []]
    for i in range(3):
        for k in range(1, len(C)):
            if k * .05 > 20 and C[k - 1][i] < 0.2 <= C[k][i]: tips[i].append(round(k * .05, 2))
    print('tips at', tips)
    n = min(map(len, tips)); ck('each tipper tips the same number of times', len({len(t) for t in tips}) == 1, str(n))
    spread = [max(t[k] for t in tips) - min(t[k] for t in tips) for k in range(-5, 0)]
    ck('they draw together and end in step', spread[0] > 0.5 and spread[1] < 0.4 and max(spread[2:]) < 0.06, 'spread (s): ' + ', '.join('%.2f' % x for x in spread))
    W = [(20.4, 26.4), (49.2, 61.2), (78, 84), (94.8, 100.8)]
    ck('none tips in the window of a located event', not any(a - .01 <= t <= z for q in tips for t in q for a, z in W))
    ck('in Patience they lie still', max(abs(x[i] - o['mindfulness'][-1][i]) for x in o['mindfulness'] for i in range(3)) < 1e-6)
    P = pg.evaluate("() => ['mindfulness', 'control'].map(c => { __dev.seek('letting_go', 40, 120, c); return __dev.themeInst.letting_go.dev().lightPack(); })")
    ck('light pack only in Orientation', P == [False, True], str(P))
    b.close()
print('FAILED' if bad else 'ALL PASSED', bad or ''); sys.exit(1 if bad else 0)
