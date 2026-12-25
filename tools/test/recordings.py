# The released SOMA theme recordings with their cue sheets (tools/cues):   python3 tools/test/recordings.py <dev dir> <folder with SOMA-M-T05B.mp3 ...> [session]   (session: only the last part)
# Loads both recordings of every scene as a researcher would, checks cue sheets and loudness, then plays one hidden random session to the end.
import sys, os, json, glob, subprocess, re, http.server, threading, functools
from playwright.sync_api import sync_playwright
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
h = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=sys.argv[1])); threading.Thread(target=h.serve_forever, daemon=True).start()
A = sys.argv[2]; C = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'cues'); bad = 0
def t(n, ok, note=''):
    global bad; bad += not ok; print('PASS' if ok else 'FAIL', n, note, flush=True)
def lufs(f): return float(re.findall(r'I:\s+(-?[\d.]+) LUFS', subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', f, '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, text=True).stderr)[-1])
S = {}
for f in sorted(glob.glob(C + '/*.json')): d = json.load(open(f, encoding='utf-8')); S.setdefault(d['theme'], []).append((f, d, os.path.join(A, d['script'] + '.mp3')))
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required']); pg = b.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(f'http://127.0.0.1:{h.server_address[1]}/source/index.html?q=low'); pg.wait_for_function('window.__dev', timeout=180000); pg.click('#soundCheck'); pg.wait_for_timeout(500)
    for th, L in (S.items() if len(sys.argv) < 4 else []):
        pg.select_option('#theme', th); pg.dispatch_event('#theme', 'change'); pg.set_input_files('#pairFiles', [x[0] for x in L] + [x[2] for x in L])
        pg.wait_for_function("/ready and match|Please|does not|Both|belong|could not/.test(document.querySelector('#pairNote').textContent) && !/Preparing/.test(document.querySelector('#startBtn').textContent)", timeout=120000)
        n = pg.inner_text('#pairNote'); t(f'{th}: both recordings and cue sheets accepted, nothing to correct', n.startswith('Both recordings are ready') and 'remarks' not in n and 'differ by' not in n, n)
        P = []
        for f, d, a in L:
            pg.select_option('#cond', d['condition']); pg.dispatch_event('#cond', 'change'); pg.wait_for_function("!/Preparing/.test(document.querySelector('#startBtn').textContent)", timeout=120000); pg.wait_for_timeout(200)
            c = pg.inner_text('#cueNote'); t(f"  {d['script']}: every line timed", f"{len(d['cues'])} of {len(d['cues'])} lines" in c, c[:90]); v = pg.evaluate('__dev.voiceLevel()'); w = lufs(a); P.append(v['playedLUFS'])
            t(f"  {d['script']}: loudness measured like ffmpeg (within 0.7 LU)", abs(v['fileLUFS'] - w) <= 0.7, f"{v['fileLUFS']} and {w}; gain {v['gainDb']} dB")
        t(f'  {th}: both conditions equally loud (within 0.1 LU)', abs(P[0] - P[1]) <= 0.1, str(P))
    pg.select_option('#theme', 'letting_go_river'); pg.dispatch_event('#theme', 'change'); L = S['letting_go_river']; pg.set_input_files('#pairFiles', [x[0] for x in L] + [x[2] for x in L]); pg.select_option('#cond', 'random'); pg.dispatch_event('#cond', 'change')
    pg.wait_for_timeout(1500); pg.wait_for_function("!/Preparing/.test(document.querySelector('#startBtn').textContent) && /ready and match/.test(document.querySelector('#pairNote').textContent)", timeout=120000); pg.check('#strict'); pg.fill('#pid', 'REC1'); pg.click('#startBtn')
    pg.wait_for_timeout(3000); t('research mode starts with this pair', pg.inner_text('#startBtn') != 'Start on screen' or pg.is_visible('#stopBtn'), pg.inner_text('#strictNote') if pg.is_visible('#strictNote') else '')
    pg.wait_for_function('document.querySelector("#outJson").value.includes("REC1")', timeout=400000); d = json.loads(pg.input_value('#outJson')); m = d['meta']; nt = m['narrationTiming']
    t('session completed with the real voice', m['completed'] and abs(m['actualDurationS'] - m['plannedDurationS']) < 1, f"{m['actualDurationS']} of {m['plannedDurationS']} s"); t('line times come from the cue sheet', nt['timing'] == 'cue sheet' and all(l['source'] == 'cue sheet' for l in nt['lines']), str(nt.get('cueSheet', {}).get('coveragePct')))
    t('the level is in the record', (m['narrationLevel'] or {}).get('playedLUFS') == -25 and m['narrationLevel']['placeDb'] == -8, json.dumps(m['narrationLevel'])); t('no page errors', not errs, str(errs[:3])); b.close()
print('ALL PASSED' if not bad else f'{bad} FAILED'); sys.exit(bool(bad))
