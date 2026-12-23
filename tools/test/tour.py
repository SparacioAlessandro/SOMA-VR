# The guided headset test (?headsettest=1) under the WebXR emulator, sped up: python3 tour.py <dev dir> <iwer.min.js>
# Checks the logic only. It says nothing about the speed of a real headset.
import sys, http.server, threading, functools, csv
from playwright.sync_api import sync_playwright
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
h = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=sys.argv[1])); threading.Thread(target=h.serve_forever, daemon=True).start(); bad = 0
def ck(n, ok, note=''):
    global bad; bad += not ok; print('PASS' if ok else 'FAIL', n, note, flush=True)
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']); pg = b.new_page(viewport={'width': 1000, 'height': 700}); er = []; pg.on('pageerror', lambda e: er.append(str(e)))
    pg.add_init_script(path=sys.argv[2]); pg.add_init_script("window.__xr = new IWER.XRDevice(IWER.metaQuest3); __xr.installRuntime({ forceInstall: true }); const gc = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, o) { return gc.call(this, t, t.startsWith('webgl') ? { ...o, preserveDrawingBuffer: true } : o); };")
    pg.goto(f'http://127.0.0.1:{h.server_address[1]}/source/index.html?headsettest=1&q=low'); pg.wait_for_selector('#vrBtn:not([disabled])', timeout=120000); before = pg.input_value('#theme'); pg.click('#tourBtn')
    pg.wait_for_function("document.querySelector('#tourOut li')", timeout=900000); t = pg.locator('#tourOut').inner_text(); print(t); ck('all seven scenes are reported', pg.locator('#tourOut li').count() == 7); ck('the page returns to the scene chosen before', pg.input_value('#theme') == before)
    with pg.expect_download() as d: pg.click('#diagDl')
    R = [r for r in csv.DictReader(open(d.value.path())) if r['state'] == 'tour']; ck('headset rows, both conditions, refresh rate', all(r['view'] == 'headset' and r['refresh_hz'] for r in R) and len({(r['theme'], r['condition']) for r in R}) == 14, f"{len(R)} rows, {R[0]['refresh_hz']} Hz"); ck('no session was recorded', pg.locator('#resFlag').is_visible()); ck('no page errors', not er, str(er[:2])); b.close()
sys.exit(bad > 0)
