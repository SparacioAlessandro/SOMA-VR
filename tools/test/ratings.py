# The optional questions after a session: off by default, hide everything that names the condition, saved with the session and after a
# crash, unanswered is null, a high discomfort answer shows the care message.   python3 tools/test/ratings.py <soma-vr dir> [picture.png]
import sys, json, http.server, threading, functools
from playwright.sync_api import sync_playwright
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
h = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=sys.argv[1])); threading.Thread(target=h.serve_forever, daemon=True).start()
U = f'http://127.0.0.1:{h.server_address[1]}/index.html?q=low'; bad = 0
def t(name, ok, note=''):
    global bad; bad += not ok; print('PASS' if ok else 'FAIL', name, note, flush=True)
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required']); ctx = b.new_context(viewport={'width': 900, 'height': 760}); errs = []
    def page(q=''):
        g = ctx.new_page(); g.on('pageerror', lambda e: errs.append(str(e))); g.clock.install(); g.goto(U + q); g.wait_for_selector('#startBtn:not([disabled])', timeout=90000); g.wait_for_timeout(300); return g
    step = lambda g, s: [g.clock.fast_forward(500) for _ in range(int(s * 2))]
    js = lambda g: json.loads(g.input_value('#outJson'))
    def run(g, pid, theme, cond='random', secs=48):
        g.fill('#pid', pid); g.select_option('#theme', theme); g.dispatch_event('#theme', 'change'); g.select_option('#cond', cond); g.select_option('#dur', '45'); g.select_option('#voice', 'captions'); g.click('#startBtn'); step(g, secs); g.wait_for_timeout(400)
    g = page(); run(g, 'Q0', 'letting_go_river'); t('off by default: no questions, results at once', g.is_hidden('#ratings') and g.is_visible('#results') and 'ratings' not in js(g)['meta']); g.close()
    g = page('&ratings=1'); t('?ratings=1 ticks the box', g.is_checked('#askAfter')); run(g, 'Q1', 'letting_go_river')
    t('questions appear, results, scene and controls are hidden', g.is_visible('#ratings') and g.is_hidden('#results') and g.is_hidden('.stage') and g.is_hidden('#setup'))
    txt = g.inner_text('body').lower(); t('nothing on the page names a condition', not any(w in txt for w in ('letting go', 'orientation', 'control', 'mindfulness (', 'condition')), txt[:60])
    n = g.locator('#ratings fieldset').count(); t('eight questions', n == 8, str(n)); t('nothing is chosen beforehand', g.locator('#ratings input:checked').count() == 0)
    if len(sys.argv) > 2: g.check('input[name=r_pleasant][value="7"]', force=True); g.locator('#ratings').screenshot(path=sys.argv[2])
    size = g.evaluate('(() => { const r = document.querySelector(".scale label").getBoundingClientRect(); return [r.width, r.height]; })()'); t('answers are large enough to point at', min(size) >= 44, str(size))
    g.check('input[name=r_discomfort][value="4"]', force=True); a = g.is_visible('.care'); g.check('input[name=r_discomfort][value="6"]', force=True); t('care message from 5 on', not a and g.is_visible('.care'))
    g.check('input[name=r_tension][value="0"]', force=True); g.check('input[name=r_pleasant][value="8"]', force=True); g.keyboard.press('ArrowRight'); step(g, 3); g.click('#ratings button[type=submit]'); g.wait_for_timeout(500)
    r = js(g)['meta']['ratings']; n1 = js(g)['measures']['samples']; t('answers in the summary file', r['status'] == 'answered' and r['items']['discomfort'] == 6 and r['items']['tension'] == 0 and r['items']['pleasant'] == 9, json.dumps(r))
    t('unanswered is null, not 0', r['items']['effort'] is None and r['items']['unease'] is None); t('results shown again, condition still hidden', g.is_visible('#results') and g.is_visible('#revealBtn') and g.is_visible('.stage')); g.close()
    g = page('&ratings=1'); L = g.eval_on_selector_all('#unsavedList li', 'x => x.map(e => e.textContent)'); t('sessions kept after closing the page', len(L) == 2, str(len(L)))
    g.click('#unsavedList li:has-text("Q1") button:has-text("Open")'); g.wait_for_timeout(400); d = js(g); t('answers and samples survive', d['meta']['ratings'] == r and d['measures']['samples'] == n1 > 0, f"{d['measures']['samples']} of {n1}")
    run(g, 'Q2', 'opening'); t('no question about a figure where there is none', g.locator('#ratings fieldset').count() == 7); g.click('#ratings button:has-text("Skip")'); g.wait_for_timeout(300); r = js(g)['meta']['ratings']; t('skipping is recorded', r['status'] == 'skipped' and all(v is None for v in r['items'].values()))
    run(g, 'Q3', 'gentleness_figure', 'control', 10); g.close(); g = page(); t('a page closed during the session offers it later', any('Q3' in x for x in g.eval_on_selector_all('#unsavedList li', 'x => x.map(e => e.textContent)')))
    g.set_viewport_size({'width': 380, 'height': 760}); g.check('#askAfter'); run(g, 'Q4', 'patience_seed', 'mindfulness'); t('fits a narrow screen', g.evaluate('document.documentElement.scrollWidth <= innerWidth'), str(g.evaluate('[document.documentElement.scrollWidth, innerWidth]')))
    t('no page errors', not errs, str(errs[:3])); b.close()
print('ALL PASSED' if not bad else f'{bad} FAILED'); sys.exit(bool(bad))
