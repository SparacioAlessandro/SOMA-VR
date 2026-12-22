# Relative drawing cost of each theme on this computer's software renderer: mean and SD of ms per frame at a fixed size.
# Only useful for comparing two builds; it is not a headset frame rate.  python3 speed.py <served dev build> [...more builds]
import sys, http.server, threading, functools, statistics as st
from playwright.sync_api import sync_playwright
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
IDS = ['opening', 'letting_go', 'gentleness_figure', 'letting_go_river', 'patience_seed', 'acceptance_stone']
with sync_playwright() as p:
    for d in sys.argv[1:]:
        h = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=d)); threading.Thread(target=h.serve_forever, daemon=True).start()
        b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']); pg = b.new_page(); pg.goto(f'http://127.0.0.1:{h.server_address[1]}/source/index.html'); pg.wait_for_function('window.__dev', timeout=90000)
        pg.evaluate("__dev.stop(); __dev.renderer.setPixelRatio(1); __dev.renderer.setSize(900, 900, false); __dev.camera.fov = 95; __dev.camera.aspect = 1; __dev.camera.updateProjectionMatrix()"); al = []
        for i in IDS:
            r = pg.evaluate('''id => { const gl = __dev.renderer.getContext(), px = new Uint8Array(4), o = []; for (let k = 0; k < 8; k++) { const t = performance.now(); __dev.seek(id, 60 + k * 0.1, 120, 'mindfulness', { yaw: (k % 4) * 0.6 - 0.9, pitch: -0.15 }); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); if (k > 1) o.push(performance.now() - t); } return o; }''', i); al.append(st.mean(r)); print(f'{i:20s} {st.mean(r):7.0f} ms (SD {st.stdev(r):.0f})', flush=True)
        print(d.split('/')[-1], 'all themes', round(st.mean(al)), 'ms (SD', round(st.stdev(al)), 'between themes)'); b.close()
