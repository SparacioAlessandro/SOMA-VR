# Dev-only capture: python3 cap.py <serve dir> <out prefix> <jobs.json>
# jobs: [{"name":..,"theme":..,"cond":..,"st":..,"dur":120,"yaw":..,"pitch":..,"cam":{"pos":[],"at":[]},"fov":..,"cloud":..}]
import sys, json, base64, http.server, threading, functools, os, time
from playwright.sync_api import sync_playwright
serve, prefix, jobs = sys.argv[1], sys.argv[2], json.load(open(sys.argv[3]))
W, Hh = int(os.environ.get('W', 1280)), int(os.environ.get('H', 800))
H = functools.partial(http.server.SimpleHTTPRequestHandler, directory=serve)
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
httpd = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=serve)); port = httpd.server_address[1]
threading.Thread(target=httpd.serve_forever, daemon=True).start()
q = os.environ.get('QS', '')
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': W, 'height': Hh})
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: m.type == 'error' and errs.append(m.text))
    pg.goto(f'http://127.0.0.1:{port}/source/index.html{q}'); 
    try: pg.wait_for_function("window.__dev", timeout=60000)
    except Exception: print('page did not start:', errs[:6]); sys.exit(1)
    pg.evaluate('__dev.stop()')
    pg.evaluate(f'__dev.renderer.setPixelRatio(1); __dev.renderer.setSize({W},{Hh},false); __dev.camera.aspect={W}/{Hh}; __dev.camera.updateProjectionMatrix()')
    for j in jobs:
        t0 = time.time()
        opt = {k: j[k] for k in ('yaw', 'pitch', 'roll', 'cam', 'fov', 'cloud', 't') if k in j}
        if j.get('track'):
            yp = pg.evaluate('''([id, st, dur, cond]) => { __dev.seek(id, st, dur, cond); const r = __dev.themeInst[id].dev().root.getWorldPosition(new __dev.THREE.Vector3()); r.y += %s; const d = r.sub(new __dev.THREE.Vector3(0, 1.2, 0)); return [Math.atan2(-d.x, -d.z), Math.atan2(d.y, Math.hypot(d.x, d.z))]; }''' % j.get('trackY', 0.85), [j['theme'], j['st'], j.get('dur', 120), j['cond']])
            opt['yaw'], opt['pitch'] = yp
        pg.evaluate('([id, st, dur, cond, opt]) => __dev.seek(id, st, dur, cond, opt)', [j['theme'], j['st'], j.get('dur', 120), j['cond'], opt])
        url = pg.evaluate("document.querySelector('canvas').toDataURL('image/jpeg', 0.9)")
        open(f"{prefix}{j['name']}.jpg", 'wb').write(base64.b64decode(url.split(',')[1]))
        print(j['name'], round(time.time() - t0, 1), 's', flush=True)
    print('errors:', errs[:5])
    b.close()
