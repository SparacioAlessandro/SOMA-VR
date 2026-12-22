# Release gate part 2 (dev only): start/stop/restart, theme switching while previewing, hidden random condition,
# uploaded-audio duration option, low quality, on the bundled page over http. Fake clock in 0.5 s jumps (STEP, ms, in the environment).
import sys, json, http.server, threading, functools, os, time, wave, struct, math
from playwright.sync_api import sync_playwright
root, outp = sys.argv[1], sys.argv[2]
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
httpd = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=root)); port = httpd.server_address[1]
threading.Thread(target=httpd.serve_forever, daemon=True).start()
# a 30 s silent-ish WAV to stand in for uploaded narration
wavp = '/tmp/narr30.wav'
with wave.open(wavp, 'w') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(8000); w.writeframes(b''.join(struct.pack('<h', int(800 * math.sin(i / 20))) for i in range(8000 * 30)))
out = []
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'])
    ctx = b.new_context(viewport={'width': 420, 'height': 420}); pg = ctx.new_page()
    errs = []; pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e))); pg.on('console', lambda m: m.type == 'error' and errs.append('console: ' + m.text))
    pg.clock.install(); pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_selector('#startBtn:not([disabled])', timeout=60000)
    STEP = int(os.environ.get('STEP', 500)); step = lambda n: [pg.clock.fast_forward(STEP) for _ in range(-(-n * 500 // STEP))]
    getj = lambda: json.loads(pg.eval_on_selector('#outJson', 'e => e.value'))
    # 1. theme switching while previewing (builds each theme), then back
    for th in ['letting_go', 'gentleness_hands', 'gentleness_figure', 'letting_go_river', 'patience_seed', 'acceptance_stone', 'opening', 'letting_go']:
        pg.select_option('#theme', th); pg.dispatch_event('#theme', 'change'); step(6)
    out.append({'test': 'theme switching in preview', 'errors': list(errs)})
    # 2. start, stop early, restart, complete
    pg.fill('#pid', 'g2'); pg.select_option('#cond', 'control'); pg.select_option('#dur', '45'); pg.select_option('#voice', 'captions')
    pg.click('#startBtn'); step(30); pg.click('#stopBtn'); step(4)
    d = getj(); out.append({'test': 'stop early', 'completed': d['meta'].get('completed'), 'actual': d['meta'].get('actualDurationS'), 'events': [e['id'] for e in d['events']]})
    pg.click('#startBtn'); step(100); d = getj()
    out.append({'test': 'restart and complete', 'completed': d['meta'].get('completed'), 'events': [e['id'] for e in d['events']], 'theme': d['meta'].get('theme')})
    # 3. hidden random condition
    pg.select_option('#cond', 'random'); pg.click('#startBtn'); step(3)
    hud = pg.eval_on_selector('#hudState', 'e => e.textContent'); step(100); d = getj()
    out.append({'test': 'random hidden', 'hudDuringRun': hud, 'condition_saved': d['meta'].get('condition'), 'blinded': d['meta'].get('conditionHiddenOnScreen'), 'events': len(d['events'])})
    # 4. uploaded audio: duration option and Random disabled
    pg.set_input_files('#audioFile', wavp); step(6)
    st = pg.evaluate("() => ({ durAudio: !document.querySelector('#optAudioDur').disabled, voiceAudio: !document.querySelector('#optVoiceAudio').disabled, randomDisabled: [...document.querySelectorAll('#cond option')].find(o => o.value === 'random').disabled })")
    try:
        pg.select_option('#voice', 'audio'); pg.select_option('#cond', 'random'); pg.click('#startBtn'); step(2); st['randomRefused'] = pg.eval_on_selector('#stState', 'e => e.textContent') != 'Running on screen'; st['message'] = pg.eval_on_selector('#xrNote', 'e => e.textContent')[:70]
        pg.select_option('#dur', 'audio'); pg.select_option('#cond', 'mindfulness'); pg.click('#startBtn'); step(70); d = getj()
        st.update(planned=d['meta'].get('plannedDurationS'), narration=d['meta'].get('narration'), narrationAudio=d['meta'].get('narrationAudio'), completed=d['meta'].get('completed'))
    except Exception as e: st['exception'] = str(e)[:200]
    out.append({'test': 'uploaded audio (30 s WAV)', **st})
    out.append({'test': 'all errors', 'errors': errs[:10]})
    b.close()
json.dump(out, open(outp, 'w'), indent=1); print(json.dumps(out, indent=1)[:3000])

T = {o['test']: o for o in out}; up = T['uploaded audio (30 s WAV)']
checks = {'no page errors': not T['all errors']['errors'] and not T['theme switching in preview']['errors'], 'stop early is marked incomplete': T['stop early']['completed'] is False, 'restart completes with six events': T['restart and complete']['completed'] and len(T['restart and complete']['events']) == 6,
  'hidden condition stays hidden': T['random hidden']['hudDuringRun'] == 'Running' and T['random hidden']['blinded'] is True, 'uploaded audio with a hidden condition is refused': up.get('randomRefused'), 'uploaded audio completes': up.get('completed') and up.get('planned') == 30 and 'exception' not in up}
for k, v in checks.items(): print('PASS' if v else 'FAIL', k)
sys.exit(0 if all(checks.values()) else 1)
