# "Use the SOMA narrator", with the library answered from a local folder (no internet): python3 library.py <dev dir> <folder with the released mp3 files>
import sys, os, json, http.server, threading, functools
from playwright.sync_api import sync_playwright
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
h = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=sys.argv[1])); threading.Thread(target=h.serve_forever, daemon=True).start()
U = f'http://127.0.0.1:{h.server_address[1]}/source/index.html?q=low'; MP3 = sys.argv[2]; bad = 0
def ck(n, ok, note=''):
    global bad; bad += not ok; print('PASS' if ok else 'FAIL', n, note, flush=True)
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required']); g = b.new_page(viewport={'width': 1200, 'height': 900}); errs, asked, mode = [], [], {'site': True, 'raw': True}; g.on('pageerror', lambda e: errs.append(str(e)))
    def answer(r):
        u = r.request.url; asked.append(u); ok = mode['site'] if 'somamindfulness' in u else mode['raw']; f = os.path.join(MP3, u.split('/')[-1])
        r.fulfill(status=200, headers={'access-control-allow-origin': '*', 'content-type': 'audio/mpeg'}, body=open(f, 'rb').read()) if ok and os.path.exists(f) else r.abort()
    g.route(lambda u: '127.0.0.1' not in u and not u.startswith(('data:', 'blob:')), answer)
    g.goto(U); g.wait_for_selector('#startBtn:not([disabled])', timeout=180000); g.evaluate('__dev.renderer.setSize(64, 40, false)'); note = lambda: g.inner_text('#libNote'); V = lambda: [g.input_value(x) for x in ('#voice', '#dur')]
    def ready(): g.wait_for_function("/ready|no SOMA|could not|do not fit/.test(document.querySelector('#libNote').textContent) && !document.querySelector('#startBtn').disabled", timeout=120000)
    ck('nothing is requested before the box is ticked', not asked, asked)
    g.check('#lib'); ready(); ck('both recordings of the first theme', sorted(x.split('/')[-1] for x in asked) == ['SOMA-C-T05B.mp3', 'SOMA-M-T05B.mp3'] and 'ready' in note() and V() == ['audio', 'audio'], note())
    for t in g.evaluate('Object.keys(__dev.THEME_MODS)'):
        n = len(asked); g.select_option('#theme', t); ready()
        for c in ('mindfulness', 'control'):
            g.select_option('#cond', c); g.wait_for_function("!document.querySelector('#startBtn').disabled", timeout=60000); q = g.inner_text('#cueNote'); ck(f'{t}, {c}: recording and cue sheet fit', 'in use' in q and V() == ['audio', 'audio'], q[:110])
    g.select_option('#theme', 'opening'); ready(); ck('the placeholder scene goes back to the synthesised voice', 'no SOMA' in note() and V()[0] == 'tts' and V()[1] != 'audio', [note(), V()])
    mode['site'] = False; g.click('.gal >> nth=3'); ready(); ck('if the library site does not answer, GitHub does', 'ready' in note() and g.input_value('#theme') == 'patience_flock' and g.input_value('#cond') == 'control', note())
    g.select_option('#cond', 'random'); g.wait_for_function("!document.querySelector('#startBtn').disabled", timeout=60000); ck('a hidden random condition is possible', True); g.select_option('#cond', 'control'); g.wait_for_function("!document.querySelector('#startBtn').disabled", timeout=60000)
    g.click('#startBtn'); g.wait_for_timeout(9000); g.click('#stopBtn'); g.wait_for_timeout(800); M = json.loads(g.input_value('#outJson'))['meta']; ck('a session plays the recording and names it', 'SOMA-C-T03A' in json.dumps(M) and M['condition'] == 'control', [M.get('narration'), M.get('narrationSync')])
    tag = g.inner_text('header .tag').lower().split()[1]; ck('the saved data carry the version shown on the page', M['version'].startswith(tag), [M['version'], tag])
    mode['raw'] = False; g.select_option('#theme', 'gentleness_lab'); ready(); ck('without internet: a clear message, and the page still works', 'could not' in note() and not g.is_checked('#lib') and V()[0] == 'tts', [note(), V()])
    mode['raw'] = True; g.check('#lib'); ready(); g.uncheck('#lib'); g.wait_for_timeout(300); ck('untick: back to the synthesised voice', V()[0] == 'tts' and V()[1] != 'audio' and g.is_enabled('#startBtn'), V())
    ck('no page errors', not errs, errs); b.close()
print('ALL PASSED' if not bad else f'{bad} FAILED'); sys.exit(bool(bad))
