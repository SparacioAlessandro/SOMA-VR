# Checks the page around the scenes: recording + cue sheet, warnings, diagnostics export, ?diag=1: python3 ui.py <dev dir>
import sys, io, csv, json, wave, http.server, threading, functools
from playwright.sync_api import sync_playwright
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
h = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=sys.argv[1])); threading.Thread(target=h.serve_forever, daemon=True).start()
U = f'http://127.0.0.1:{h.server_address[1]}/source/index.html'; bad = 0
def ck(name, ok, note=''):
    global bad; bad += not ok; print('PASS' if ok else 'FAIL', name, note, flush=True)
def wav(sec):
    f = io.BytesIO(); w = wave.open(f, 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(8000); w.writeframes(b'\0\0' * int(8000 * sec)); w.close(); return f.getvalue()
def js(o): return {'name': 'cues.json', 'mimeType': 'application/json', 'buffer': json.dumps(o).encode()}
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required']); pg = b.new_page(viewport={'width': 1300, 'height': 900}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(U + '?diag=1&q=low'); pg.wait_for_function('window.__dev', timeout=120000); pg.evaluate('__dev.renderer.setSize(64, 40, false)')
    ck('12 min is labelled as an introduction', 'introduction' in pg.locator('#dur option[value="720"]').inner_text()); pg.select_option('#dur', '720'); ck('and explained', 'Not a full SOMA practice' in pg.locator('#lenNote').inner_text())
    ck('cue sheet waits for a recording', pg.locator('#cueFile').is_disabled())
    pg.select_option('#theme', 'acceptance_stone'); pg.select_option('#cond', 'mindfulness'); pg.set_input_files('#audioFile', {'name': 'a.wav', 'mimeType': 'audio/wav', 'buffer': wav(14)}); pg.wait_for_function("document.querySelector('#voice').value === 'audio'")
    ck('recording without cue sheet is explained', 'word count' in pg.locator('#cueNote').inner_text())
    M = pg.evaluate("({ id: __dev.THEME_MODS.acceptance_stone.scriptIds, n: __dev.THEME_MODS.acceptance_stone.lines.mindfulness.length })")
    pg.set_input_files('#cueFile', js({'script': M['id']['control'], 'cues': [{'line': 1, 't': 1}]})); pg.wait_for_function("document.querySelector('#cueNote').textContent.includes('not used')", timeout=5000); ck('sheet of the other arm is refused', 'not used' in pg.locator('#cueNote').inner_text(), pg.locator('#cueNote').inner_text())
    pg.set_input_files('#cueFile', js({'script': M['id']['mindfulness'], 'cues': [{'line': 1, 't': .5}, {'line': 9, 't': 9}]})); pg.wait_for_function("document.querySelector('#cueNote').textContent.includes('in use')", timeout=5000); ck('matching sheet is used', 'in use' in pg.locator('#cueNote').inner_text(), pg.locator('#cueNote').inner_text())
    pg.click('#startBtn'); pg.wait_for_timeout(500); ck('stop button is there', pg.locator('#stopBtn').is_visible())
    pg.wait_for_function("document.querySelector('#resFlag').hidden", timeout=60000)
    J = json.loads(pg.input_value('#outJson')); ck('cue sheet is named in the record', 'cues.json (2 cues)' in J['meta'].get('narrationSync', ''), J['meta'].get('narrationSync'))
    ck('existing measures are unchanged in shape', sorted(J['measures']) == sorted(['samples', 'durationS', 'headRotationDeg', 'headRotationDegPerMin', 'yawCircularSDDeg', 'pitchMeanDeg', 'pitchSDDeg', 'headTurns', 'headTurnsPerMin', 'sectorsExplored', 'offAxisPct', 'orientedCount', 'orientingEligible']) and pg.input_value('#outCsv').startswith('participant,condition,mode,t_s,yaw_deg,pitch_deg\n'))
    ck('gaze diagnostics stay out of the summary', 'character' not in pg.input_value('#outJson'))
    li = pg.locator('#reviewList li').all_inner_texts(); ck('screen and diagnostic sessions are flagged', any('screen session' in x for x in li) and any('diagnostics were on' in x for x in li), ' | '.join(li))
    with pg.expect_download() as d: pg.click('[data-dl=diag]')
    t = list(csv.reader(open(d.value.path()))); r = dict(zip(t[0], t[5]))
    ck('gaze diagnostics file', len(t) - 1 == J['measures']['samples'] and 0 < float(r['head_to_character_deg']) < 90, json.dumps(r))
    ck('performance panel fills', 'draw_calls' in pg.locator('#diagPanel').inner_text())
    with pg.expect_download() as d: pg.click('#diagDl')
    print('  ', open(d.value.path()).read().split('\n')[0]); pg.screenshot(path='/tmp/ui.png', full_page=True); ck('no page errors', not errs, str(errs[:2])); b.close()
print('\nFAILED' if bad else '\nALL PASSED', bad); sys.exit(bad > 0)
