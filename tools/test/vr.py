# The VR code path under Meta's WebXR emulator (npm iwer, a simulated Quest 3): session start, head pose, first sample, tilt, frame statistics,
# headset taken off, and the desktop view afterwards. This checks logic, not headset speed or how it looks in a headset.
#   npm i iwer   then   python3 vr.py <repo or site folder> <path to iwer.min.js> [screenshot folder]
import sys, json, http.server, threading, functools, time, math, base64
from playwright.sync_api import sync_playwright
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
h = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=sys.argv[1])); threading.Thread(target=h.serve_forever, daemon=True).start(); out = sys.argv[3] if len(sys.argv) > 3 else None
ok = True
def check(name, cond, info=''):
    global ok; ok &= bool(cond); print(('PASS ' if cond else 'FAIL ') + name, info, flush=True)
quat = lambda yaw, pitch, roll: (lambda cy, sy, cp, sp, cr, sr: [cy * sp * cr + sy * cp * sr, sy * cp * cr - cy * sp * sr, cy * cp * sr - sy * sp * cr, cy * cp * cr + sy * sp * sr])(math.cos(yaw / 2), math.sin(yaw / 2), math.cos(pitch / 2), math.sin(pitch / 2), math.cos(roll / 2), math.sin(roll / 2))   # order YXZ
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required']); pg = b.new_page(viewport={'width': 900, 'height': 640})
    er = []; pg.on('pageerror', lambda e: er.append(str(e))); pg.on('console', lambda m: m.type == 'error' and er.append(m.text))
    pg.add_init_script(path=sys.argv[2]); pg.add_init_script("window.__xr = new IWER.XRDevice(IWER.metaQuest3); __xr.installRuntime({ forceInstall: true }); __xr.stereoEnabled = true; const gc = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, o) { return gc.call(this, t, t.startsWith('webgl') ? Object.assign({}, o, { preserveDrawingBuffer: true }) : o); };")
    head = lambda yaw=0, pitch=0, roll=0, pos=(0, 1.2, 0): pg.evaluate('([q, p]) => { __xr.quaternion.set(...q); __xr.position.set(...p); }', [quat(yaw, pitch, roll), list(pos)])
    pg.goto(f'http://127.0.0.1:{h.server_address[1]}/index.html'); pg.wait_for_selector('#vrBtn:not([disabled])', timeout=120000); check('headset detected, button enabled', True)
    def shot(n):
        if out: open(f'{out}/{n}.png', 'wb').write(base64.b64decode(pg.evaluate("document.querySelector('#scene').toDataURL('image/png')").split(',')[1]))
    # drag the preview far to one side first: it must leave no trace in the session
    bx = pg.locator('#scene').bounding_box(); pg.mouse.move(bx['x'] + 400, bx['y'] + 200); pg.mouse.down(); pg.mouse.move(bx['x'] + 60, bx['y'] + 120, steps=4); pg.mouse.up(); time.sleep(1)
    pg.select_option('#theme', 'letting_go'); pg.select_option('#cond', 'mindfulness'); pg.select_option('#dur', '45'); pg.select_option('#voice', 'captions'); O = (.4, 1.62, -.3); Y0 = math.radians(35); head(Y0, 0, 0, O); pg.click('#vrBtn')   # the wearer sits off the headset's origin, turned 35 degrees
    time.sleep(5); check('waits for the trigger', not pg.evaluate("document.querySelector('#hudState').textContent").startswith('In headset')); shot('vr_ready')
    pg.evaluate("__xr.controllers.right.updateButtonValue('trigger', 1)"); time.sleep(1); pg.evaluate("__xr.controllers.right.updateButtonValue('trigger', 0)")
    pg.wait_for_function("document.querySelector('#hudState').textContent.startsWith('In headset')", timeout=60000); check('session runs in the headset', True)
    time.sleep(8); shot('vr_level'); head(Y0 - math.radians(50), 0, 0, O); time.sleep(8); head(Y0, .35, math.radians(25), O); time.sleep(6); shot('vr_tilt'); head(Y0, 0, 0, O)
    pg.wait_for_function("document.querySelector('#stState').textContent === 'Finished'", timeout=120000); d = json.loads(pg.eval_on_selector('#outJson', 'e => e.value')); csv = pg.eval_on_selector('#outCsv', 'e => e.value').strip().splitlines(); m = d['meta']
    import csv as C; lines = [l for l in csv if not l.startswith('#')]; rd = list(C.DictReader(lines)); ky, kp = [next(k for k in rd[0] if n in k.lower()) for n in ('yaw', 'pitch')]; rows = [(r[ky], r[kp]) for r in rd]; iy, ip = 0, 1
    check('completed in headset mode', m['completed'] and m['mode'] == 'headset', f"{m['actualDurationS']} s, version {m['version']}")
    check('session recentred on the wearer: first sample is straight ahead', abs(float(rows[0][iy])) < 1 and abs(float(rows[0][ip])) < 1, f'yaw {rows[0][iy]}, pitch {rows[0][ip]}')
    ys = [float(r[iy]) for r in rows]; check('turning right 50 deg is recorded as +50', abs(max(ys) - 50) < 1, f'max yaw {max(ys)}')
    check('six events fired', len(d['events']) == 6); q = d['dataQuality']; slow = m['display']['frameMsMean'] > 100; check('observation quality agrees with the frame rate', (q['windowsComplete'] < q['windowsReached']) if slow else q['windowsComplete'] == q['windowsReached'], ('this machine is too slow to sample at 10 Hz, and the session says so: ' if slow else '') + json.dumps(q)); check('foveation rises when frames run late', not slow or m['display']['foveationEnd'] == 1, m['display']['foveationEnd']); check('frame statistics saved', m.get('display') and m['display']['frames'] > 5, json.dumps(m.get('display')))
    time.sleep(2); fov = pg.evaluate("document.querySelector('#hudState').textContent"); shot('after_vr'); check('page returns to the finished view', 'Finished' in fov, fov); 
    # optional looking around before the session: nothing is recorded, then the session starts by itself from zero
    pg.select_option('#famil', 'look'); pg.select_option('#vrGo', 'now'); t0 = time.time(); pg.click('#vrBtn'); time.sleep(10); check('looking around first: not yet running', not pg.evaluate("document.querySelector('#hudState').textContent").startswith('In headset'))
    pg.wait_for_function("document.querySelector('#hudState').textContent.startsWith('In headset')", timeout=120000); check('then the session starts by itself', time.time() - t0 > 19, f'after {time.time() - t0:.0f} s'); time.sleep(5); pg.evaluate("document.querySelector('#stopBtn').click()")
    pg.wait_for_function("document.querySelector('#stState').textContent === 'Stopped early'", timeout=60000); d = json.loads(pg.eval_on_selector('#outJson', 'e => e.value')); check('the 20 s are noted, not recorded', d['meta'].get('familiarisationS') == 20 and d['meta']['actualDurationS'] < 20, f"{d['meta']['actualDurationS']} s"); check('an early stop is flagged', 'ended early' in pg.locator('#reviewList').inner_text())
    check('no page errors', not er, str(er[:3])); b.close()
print('ALL PASSED' if ok else 'SOME FAILED'); sys.exit(0 if ok else 1)
