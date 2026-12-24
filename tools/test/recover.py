# Sessions survive a crash and a closed page; nothing is lost or doubled; a hidden condition stays hidden; files clear the copy.
#   python3 tools/test/recover.py <soma-vr dir>      (bundled page over http, fake clock)
import sys, json, http.server, threading, functools
from playwright.sync_api import sync_playwright
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
h = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=sys.argv[1])); threading.Thread(target=h.serve_forever, daemon=True).start()
U = f'http://127.0.0.1:{h.server_address[1]}/index.html?q=low'; bad = 0
def t(name, ok, note=''):
    global bad; bad += not ok; print('PASS' if ok else 'FAIL', name, note, flush=True)
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'])
    ctx = b.new_context(viewport={'width': 420, 'height': 420}, accept_downloads=True); errs = []
    def page(c=ctx):
        g = c.new_page(); g.on('pageerror', lambda e: errs.append(str(e))); g.clock.install(); g.goto(U); g.wait_for_selector('#startBtn:not([disabled])', timeout=90000); g.wait_for_timeout(300); return g
    step = lambda g, s: [g.clock.fast_forward(500) for _ in range(int(s * 2))]
    items = lambda g: g.eval_on_selector_all('#unsavedList li', 'x => x.map(e => e.textContent)')
    js = lambda g: json.loads(g.input_value('#outJson'))
    def start(g, pid, cond, dur='45', theme='letting_go_river'):
        g.fill('#pid', pid); g.select_option('#theme', theme); g.dispatch_event('#theme', 'change'); g.select_option('#cond', cond); g.select_option('#dur', dur); g.select_option('#voice', 'captions'); g.click('#startBtn')
    g = page(); t('a first visit shows nothing to recover', not items(g))
    g.set_viewport_size({'width': 1200, 'height': 800}); g.wait_for_timeout(200)
    ov = g.evaluate('''() => { let m = 0; const st = document.querySelector('.stick'), re = document.querySelector('.results'); for (let y = 0; y < document.body.scrollHeight; y += 100) { window.scrollTo({ top: y, behavior: 'instant' }); const a = st.getBoundingClientRect(), b = re.getBoundingClientRect(); m = Math.max(m, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)); } window.scrollTo(0, 0); return Math.round(m); }''')
    t('the scene never covers the results on a computer screen', ov <= 0, f'{ov} px'); g.set_viewport_size({'width': 420, 'height': 420})
    start(g, 'R1', 'random', '120'); step(g, 34); g.wait_for_timeout(500)
    g2 = page(); t('a second tab does not offer the running session', not items(g2)); g2.close()
    at = (lambda x: int(x[0]) * 60 + int(x[1]))(g.inner_text('#hudTime').split('/')[0].strip().split(':'))
    try: g.goto('chrome://crash', timeout=5000)
    except Exception: pass
    g.close(); g = page(); L = items(g)
    t('after a crash the session is offered', len(L) == 1 and 'R1' in L[0] and 'cut off' in L[0], str(L))
    t('the list does not name the condition', not any(w in (L or [''])[0] for w in ('Mindful', 'mindful', 'ontrol')))
    g.click('#unsavedList button:has-text("Open")'); g.wait_for_timeout(300); d = js(g); m = d['meta']; csv = g.input_value('#outCsv').split('\n')[1:]
    T = [float(r.split(',')[3]) for r in csv]
    t('at most the last 10 s are missing', at - 11 <= m['actualDurationS'] <= at + 8 and T[-1] >= at - 12, f"crash at about {at} s, {m['actualDurationS']} s kept, last sample {T[-1]} s")
    t('samples in order, none doubled', all(x < y for x, y in zip(T, T[1:])), f'{len(T)} samples')
    t('marked as recovered and not completed', m['completed'] is False and m.get('recoveredFromBrowser') is True and 'complete' != m['completion'].get('status'), str(m['completion'])[:120])
    t('hidden condition stays hidden after recovery', g.is_visible('#revealBtn') and 'condition hidden' in g.inner_text('#resMeta'))
    for k in ('json', 'csv'):
        with g.expect_download() as f: g.locator(f'[data-dl="{k}"]').click()
    g.wait_for_timeout(300); t('the page says both files were downloaded', 'Both files' in g.inner_text('#keepNote')); g.close()
    g = page(); t('downloaded sessions are cleared', not items(g))
    start(g, 'R2', 'control'); step(g, 48); g.wait_for_timeout(500); a, ac = js(g), g.input_value('#outCsv'); t('a full session completes', a['meta']['completed'] is True and len(a['events']) == 6)
    t('the page says a copy is kept', 'Kept in this browser' in g.inner_text('#keepNote'))
    start(g, 'R3', 'mindfulness'); step(g, 12); g.click('#stopBtn'); g.wait_for_timeout(500); g.close(); g = page(); L = items(g)
    t('starting the next participant does not lose the last one', len(L) == 2 and any('R2' in x for x in L) and any('R3' in x for x in L), str(L))
    g.click('#unsavedList li:has-text("R2") button:has-text("Open")'); g.wait_for_timeout(300)
    t('reopened files are identical to the originals', js(g) == a and g.input_value('#outCsv') == ac)
    g.once('dialog', lambda x: x.accept()); g.click('#unsavedList li:has-text("R3") button:has-text("Delete")'); 
    try: g.wait_for_function("document.querySelectorAll('#unsavedList li').length === 1", timeout=8000, polling=100)
    except Exception: pass
    t('delete removes one session only', len(items(g)) == 1 and 'R2' in items(g)[0], str(items(g))); g.close()
    c2 = b.new_context(viewport={'width': 420, 'height': 420}); c2.add_init_script("Object.defineProperty(window, 'indexedDB', { get() { throw new Error('refused'); } })")
    g = page(c2); start(g, 'R4', 'control'); step(g, 48); g.wait_for_timeout(300)
    t('without storage the session still completes and the page warns', js(g)['meta']['completed'] is True and 'cannot keep' in g.inner_text('#keepNote'))
    t('no page errors', not errs, str(errs[:3])); b.close()
print('ALL PASSED' if not bad else f'{bad} FAILED'); sys.exit(bool(bad))
