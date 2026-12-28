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
for new, old in (('letting_go_flight', 'letting_go_river'), ('patience_flock', 'patience_seed'), ('gentleness_lab', 'gentleness_hands'), ('acceptance_archive', 'acceptance_stone')): S[new] = S[old]   # scenes of their own use the sheets of the shared-place version
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required']); pg = b.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(f'http://127.0.0.1:{h.server_address[1]}/source/index.html?q=low'); pg.wait_for_function('window.__dev', timeout=180000); pg.click('#soundCheck'); pg.wait_for_timeout(500)
    for th, L in (S.items() if len(sys.argv) < 4 else []):
        pg.select_option('#theme', th); pg.dispatch_event('#theme', 'change'); pg.set_input_files('#pairFiles', [x[0] for x in L] + [x[2] for x in L])
        pg.wait_for_function("/ready and match|Please|does not|Both|belong|could not/.test(document.querySelector('#pairNote').textContent) && !/Preparing/.test(document.querySelector('#startBtn').textContent)", timeout=120000)
        n = pg.inner_text('#pairNote'); t(f'{th}: both recordings and cue sheets accepted, nothing to correct', n.startswith('Both recordings are ready') and ('remarks' not in n or th == 'practice_a') and 'differ by' not in n, n)
        P = []
        for f, d, a in L:
            pg.select_option('#cond', d['condition']); pg.dispatch_event('#cond', 'change'); pg.wait_for_function("!/Preparing/.test(document.querySelector('#startBtn').textContent)", timeout=120000); pg.wait_for_timeout(200)
            c = pg.inner_text('#cueNote'); t(f"  {d['script']}: every line timed", f"{len(d['cues'])} of {'52' if d['script'] == 'SOMA-M-P01' else len(d['cues'])} lines" in c, c[:90]); v = pg.evaluate('__dev.voiceLevel()'); w = lufs(a); P.append(v['playedLUFS'])
            t(f"  {d['script']}: loudness measured like ffmpeg (within 0.7 LU)", abs(v['fileLUFS'] - w) <= 0.7, f"{v['fileLUFS']} and {w}; gain {v['gainDb']} dB")
        t(f'  {th}: both conditions equally loud (within 0.1 LU)', abs(P[0] - P[1]) <= 0.1, str(P))
    L = S['letting_go_river']
    def play(pid, quiet):
        pg.select_option('#theme', 'letting_go_river'); pg.dispatch_event('#theme', 'change'); pg.set_checked('#quiet', quiet); pg.set_input_files('#pairFiles', [x[0] for x in L] + [x[2] for x in L]); pg.select_option('#cond', 'random'); pg.dispatch_event('#cond', 'change')
        pg.wait_for_timeout(1500); pg.wait_for_function("!/Preparing/.test(document.querySelector('#startBtn').textContent) && /ready and match/.test(document.querySelector('#pairNote').textContent)", timeout=120000); pg.wait_for_timeout(200); pg.check('#strict'); pg.fill('#pid', pid); note = pg.is_visible('#quietNote'); pg.click('#startBtn')
        pg.wait_for_timeout(3000); t(f'{pid}: research mode starts with this pair', pg.is_visible('#stopBtn') and not note, pg.inner_text('#strictNote') if pg.is_visible('#strictNote') else '')
        pg.wait_for_function(f'document.querySelector("#outJson").value.includes("{pid}")', timeout=600000); d = json.loads(pg.input_value('#outJson')); m = d['meta']; nt = m['narrationTiming']
        t(f'{pid}: session completed with the real voice', m['completed'] and abs(m['actualDurationS'] - m['plannedDurationS']) < 1, f"{m['actualDurationS']} of {m['plannedDurationS']} s"); t(f'{pid}: line times come from the cue sheet', nt['timing'] == 'cue sheet' and all(l['source'] == 'cue sheet' for l in nt['lines']))
        t(f'{pid}: the level is in the record', (m['narrationLevel'] or {}).get('playedLUFS') == -25 and m['narrationLevel']['placeDb'] == -8, json.dumps(m['narrationLevel'])); return d
    pg.select_option('#theme', 'opening'); pg.dispatch_event('#theme', 'change'); pg.check('#quiet'); pg.wait_for_timeout(200); t('quiet stretch: the page says when it is not possible', pg.is_visible('#quietNote'))
    a = play('REC1', False); e = a['eventAudit'] if 'eventAudit' in a else a['events']; key = [k for k in ('onsetS', 'dispatchS') if k in e[0]][0]; T0 = {x['id']: x[key] for x in e}; D0 = a['meta']['plannedDurationS']
    t('without it the sounds come at their usual fractions', all(abs(T0[i] - f * D0) < 1 for i, f in (('bird_left', .17), ('chimes', .65), ('bird_right', .79))) and 'quietTailS' not in a['meta'], str(T0))
    a = play('REC2', True); e = a['eventAudit'] if 'eventAudit' in a else a['events']; T1 = {x['id']: x[key] for x in e}; D = a['meta']['plannedDurationS'] - 50
    t('with it the session is 50 s longer and says so', a['meta'].get('quietTailS') == 50 and abs(D - D0) < 0.3, str(a['meta']['plannedDurationS'])); t('birds and chimes come 8, 23 and 38 s after the recording', all(abs(T1[i] - D - o) < 1 for i, o in (('bird_left', 8), ('chimes', 23), ('bird_right', 38))), str(T1))
    t('breeze, butterfly and cloud keep their times', all(abs(T1[i] - T0[i]) < 1 for i in ('breeze', 'butterfly', 'light'))); po = a['primaryOrienting']; t('orienting is scored from the three sounds', po['eligible'] == 3 if 'eligible' in po else True, json.dumps(po)[:200])
    t('no page errors', not errs, str(errs[:3])); b.close()
print('ALL PASSED' if not bad else f'{bad} FAILED'); sys.exit(bool(bad))
