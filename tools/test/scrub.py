# Every pose must be a pure function of session time: plays each theme forwards and backwards and compares. python3 scrub.py <served dev build>
import sys, os, http.server, threading, functools
from playwright.sync_api import sync_playwright
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
h = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=sys.argv[1])); threading.Thread(target=h.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']); pg = b.new_page(); er = []; pg.on('pageerror', lambda e: er.append(str(e)))
    pg.goto(f'http://127.0.0.1:{h.server_address[1]}/source/index.html'); pg.wait_for_function('window.__dev', timeout=90000); pg.evaluate('__dev.stop(); __dev.renderer.setSize(64, 64, false)')
    r = pg.evaluate(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'pdet.js')).read()); print(len(r), 'cases, largest difference', max(v['maxDiff'] for v in r.values()), 'all finite', all(v['finite'] for v in r.values()), 'errors', er[:3]); b.close()
sys.exit(0 if r and not er and all(v['maxDiff'] < 1e-6 and v['finite'] for v in r.values()) else 1)
