# Two recordings with their cue sheets and a hidden random condition: python3 pair.py <dev dir>
import sys, io, json, wave, hashlib, http.server, threading, functools
from playwright.sync_api import sync_playwright
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
h = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=sys.argv[1])); threading.Thread(target=h.serve_forever, daemon=True).start(); bad = 0
def ck(n, ok, note=''):
    global bad; bad += not ok; print('PASS' if ok else 'FAIL', n, note, flush=True)
def wav(sec):
    f = io.BytesIO(); w = wave.open(f, 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(8000); w.writeframes(b'\0\0' * int(8000 * sec)); w.close(); return f.getvalue()
A = {'mindfulness': wav(60), 'control': wav(60.5)}; ID = {c: hashlib.sha256(b).digest()[:8].hex() for c, b in A.items()}
snd = lambda c, n: {'name': n, 'mimeType': 'audio/wav', 'buffer': A[c]}; js = lambda o, n: {'name': n, 'mimeType': 'application/json', 'buffer': json.dumps(o).encode()}
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required']); pg = b.new_page(viewport={'width': 1200, 'height': 900}); er = []; pg.on('pageerror', lambda e: er.append(str(e)))
    pg.goto(f'http://127.0.0.1:{h.server_address[1]}/source/index.html?q=low'); pg.wait_for_function('window.__dev', timeout=120000); pg.evaluate('__dev.renderer.setSize(48, 32, false)')
    o = [x for x in pg.locator('#theme option').all_inner_texts() if 'Gentleness' in x]; ck('bench is the main Gentleness scene, own hands are marked as a pilot', any('main version' in x for x in o) and any('pilot' in x for x in o), o)
    T = 'acceptance_stone'; pg.select_option('#theme', T); pg.select_option('#cond', 'random'); M = pg.evaluate("(id) => ({ l: __dev.THEME_MODS[id].lines, s: __dev.THEME_MODS[id].scriptIds })", T)
    def sheet(c, rec=None, cond=None):
        L = M['l'][c]; w = [len(x.split()) for x in L]; x = 1.5; q = []
        for i, n in enumerate(w): q.append({'line': i + 1, 't': round(x, 2)}); x += 54 * n / sum(w)
        return {'version': 1, 'script': M['s'][c], 'theme': T, 'condition': cond or c, 'recording': {'id': ID[rec or c], 'durationS': 60 if (rec or c) == 'mindfulness' else 60.5}, 'cues': q}
    note = lambda: pg.locator('#pairNote').inner_text()
    def give(files, want): pg.set_input_files('#pairFiles', []); pg.set_input_files('#pairFiles', files); pg.wait_for_function('w => document.querySelector("#pairNote").textContent.includes(w)', arg=want, timeout=30000)
    both = [snd('mindfulness', 'a.wav'), snd('control', 'b.wav')]
    for n, f, w in [('one cue sheet missing', both + [js(sheet('control'), 'c.json')], 'Please choose 2'), ('sheets for the same condition', both + [js(sheet('control'), 'c.json'), js(sheet('control'), 'd.json')], 'Both cue sheets are for'), ('sheet of another recording', both + [js(sheet('control'), 'c.json'), js({**sheet('mindfulness'), 'recording': {'id': 'ffff'}}, 'm.json')], 'does not belong'), ('sheets swapped between the recordings', both + [js(sheet('control', cond='mindfulness'), 'c.json'), js(sheet('mindfulness', cond='control'), 'm.json')], 'Not used'), ('same recording twice', [snd('control', 'a.wav'), snd('control', 'b.wav'), js(sheet('control'), 'c.json'), js(sheet('mindfulness'), 'm.json')], 'Please choose 2')]:
        give(f, w); ck('refused: ' + n, note().startswith('Not used'), note())
    give(both + [js(sheet('control'), 'c.json'), js(sheet('mindfulness'), 'm.json')], 'are ready'); pg.wait_for_function("!document.querySelector('#startBtn').disabled", timeout=30000)
    txt = pg.locator('.panel, form').first.inner_text(); ck('the page does not say which condition is prepared', not any(x in pg.locator('#cueNote').inner_text() + note() for x in ('a.wav', 'b.wav', 'm.json', 'c.json')))
    got = []
    for k in range(8):
        pg.wait_for_function("!document.querySelector('#startBtn').disabled", timeout=30000); pg.click('#startBtn'); pg.wait_for_function("document.querySelector('#stSamples').textContent > 3", timeout=60000)
        hud = pg.locator('#hudState').inner_text() + pg.locator('#stCond').inner_text(); pg.click('#stopBtn'); J = json.loads(pg.input_value('#outJson')); m = J['meta']; n = m['narrationTiming']; got.append(m['condition'])
        ok = n['recording']['id'] == ID[m['condition']] and n['script'] == M['s'][m['condition']] and n['timing'] == 'cue sheet' and abs(m['plannedDurationS'] - (60 if m['condition'] == 'mindfulness' else 60.5)) < .1
        if k == 0 or not ok: ck('recording, script, cue sheet and scene belong together', ok, json.dumps(n['recording'])); ck('nothing on the page tells the condition during the session', 'Hidden' in hud and 'indful' not in hud and 'ontrol' not in hud, hud)
        if k == 0:
            ck('results: hidden until asked for', 'condition hidden' in pg.locator('#resMeta').inner_text() and pg.locator('#revealBtn').is_visible(), pg.locator('#resMeta').inner_text()); pg.click('#revealBtn'); ck('then shown', 'hidden' not in pg.locator('#resMeta').inner_text() and not pg.locator('#revealBtn').is_visible())
            ck('primary orienting is exported', J['primaryOrienting']['sources'] == ['bird_left', 'chimes', 'bird_right'])
    ck('8 hidden sessions, all paired correctly, both conditions drawn', len(set(got)) == 2, ' '.join(x[0] for x in got))
    pg.check('#strict'); pg.click('#startBtn'); pg.wait_for_timeout(1200); q = pg.locator('#strictNote').inner_text() if pg.locator('#strictNote').is_visible() else ''; ck('research mode works with the hidden pair', 'choose the condition' not in q and 'load' not in q, q or 'started')
    if pg.locator('#stopBtn').is_visible(): pg.click('#stopBtn')
    pg.uncheck('#strict'); pg.select_option('#theme', 'patience_seed'); pg.wait_for_timeout(300); ck('another scene does not take these recordings', 'another scene' in pg.locator('#cueNote').inner_text())
    ck('no page errors', not er, str(er[:2])); b.close()
print('\nFAILED' if bad else '\nALL PASSED', bad); sys.exit(bad > 0)
