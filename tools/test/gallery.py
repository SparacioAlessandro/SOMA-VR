# The start page: pictures, grouped list, direct links: python3 gallery.py <dev dir>
import sys, json, http.server, threading, functools
from playwright.sync_api import sync_playwright
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
h = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=sys.argv[1])); threading.Thread(target=h.serve_forever, daemon=True).start()
U = f'http://127.0.0.1:{h.server_address[1]}/source/index.html?q=low'; bad = 0
def ck(n, ok, note=''):
    global bad; bad += not ok; print('PASS' if ok else 'FAIL', n, note, flush=True)
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']); errs = []
    def page(q=''):
        g = b.new_page(viewport={'width': 1200, 'height': 900}); g.on('pageerror', lambda e: errs.append(str(e))); g.goto(U + q); g.wait_for_selector('#startBtn:not([disabled])', timeout=180000); g.evaluate('__dev.renderer.setSize(64, 40, false)'); return g
    V = lambda g: [g.input_value(x) for x in ('#theme', '#cond', '#dur')]
    g = page(); ck('starts with a SOMA theme of two minutes', V(g) == ['letting_go_flight', 'mindfulness', '120'], V(g))
    O = g.evaluate("[...document.querySelectorAll('#theme optgroup')].map(x => [x.label, x.children.length])"); T = g.evaluate('Object.keys(__dev.THEME_MODS).length'); ck('every scene is in exactly one group', sum(n for _, n in O) == T + 1 == len(set(g.evaluate("[...document.querySelectorAll('#theme option')].map(x => x.value)"))), O)
    for i in range(8):
        k = g.locator('.gal').nth(i); t, c = k.get_attribute('data-t'), k.get_attribute('data-c'); k.click(); ck(f'picture {i + 1} sets {t}, {c}', V(g) == [t, c, '120'] and g.locator('.gal[aria-pressed=true]').count() == 1 and k.get_attribute('aria-pressed') == 'true', V(g))
        s = g.evaluate("([t, c]) => __dev.THEME_MODS[t].condLabels[c]", [t, c]); ck('  and names it as the list does', k.locator('b').inner_text() in s, s)
    g.select_option('#cond', 'random'); ck('a random condition hides the pictures', not g.locator('#gallery').is_visible()); g.select_option('#cond', 'control'); ck('and they come back', g.locator('#gallery').is_visible())
    g.select_option('#voice', 'captions'); g.click('#galStart'); g.wait_for_timeout(1500); ck('the button beside the pictures starts the session, and the pictures go', g.locator('#stopBtn').is_visible() and not g.locator('#gallery').is_visible()); g.click('#stopBtn'); g.wait_for_timeout(800); ck('they are back after the session', g.locator('#gallery').is_visible()); J = json.loads(g.input_value('#outJson'))['meta']; ck('the record names theme and condition as chosen', J['condition'] == 'control' and 'Analysis' in json.dumps(J), J.get('theme')); g.close()
    for q, w in (('&scene=patience_flock&condition=control', ['patience_flock', 'control', '120']), ('&scene=practice_l', ['practice_l', 'mindfulness', '600']), ('&scene=opening', ['opening', 'mindfulness', '180']), ('&scene=nonsense&condition=x', ['letting_go_flight', 'mindfulness', '120'])):
        g = page(q); ck('link ' + q, V(g) == w, V(g)); g.close()
    ck('no page errors', not errs, errs); b.close()
print('ALL PASSED' if not bad else f'{bad} FAILED'); sys.exit(bool(bad))
