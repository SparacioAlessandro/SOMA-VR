# Is anything tied to the head? Renders a view level and with the head tilted, turns the tilted picture back and compares.
# Anything fixed to the world matches; a camera-facing card does not. Same for a sideways head movement (sky only).
# python3 headlock.py <served dev build>
import sys, http.server, threading, functools, base64
import numpy as np, cv2
from playwright.sync_api import sync_playwright
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
h = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=sys.argv[1])); threading.Thread(target=h.serve_forever, daemon=True).start(); N = 900
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']); pg = b.new_page()
    pg.goto(f'http://127.0.0.1:{h.server_address[1]}/source/index.html'); pg.wait_for_function('window.__dev', timeout=90000); pg.evaluate(f"__dev.stop(); __dev.renderer.setPixelRatio(1); __dev.renderer.setSize({N},{N},false); __dev.camera.aspect=1; __dev.camera.fov=80; __dev.camera.updateProjectionMatrix()")
    def shot(th, st, **o):
        pg.evaluate("([th, st, o]) => __dev.seek(th, st, 120, 'mindfulness', o)", [th, st, o]); u = pg.evaluate("document.querySelector('canvas').toDataURL('image/png')"); return cv2.imdecode(np.frombuffer(base64.b64decode(u.split(',')[1]), 'u1'), 1).astype('f4')
    c = (N - 1) / 2; yy, xx = np.mgrid[:N, :N]; disc = np.hypot(xx - c, yy - c) < c * .97; worst = 0
    for th in ('opening', 'letting_go', 'letting_go_river', 'patience_seed', 'acceptance_stone'):
        for yaw, pitch in ((0.45, 0.75), (-1.9, 0.6)):
            A = shot(th, 40, yaw=yaw, pitch=pitch)
            for roll in (0.35, -0.7):
                B = shot(th, 40, yaw=yaw, pitch=pitch, roll=roll); M = cv2.getRotationMatrix2D((c, c), np.degrees(roll), 1)
                best = min((np.abs(cv2.GaussianBlur(cv2.warpAffine(B, cv2.getRotationMatrix2D((c, c), s * np.degrees(roll), 1), (N, N)), (0, 0), 2) - cv2.GaussianBlur(A, (0, 0), 2)).max(2) for s in (1, -1)), key=lambda d: d[disc].mean())
                bad = float((best[disc] > 24).mean() * 100); worst = max(worst, bad); print(f'{th:18s} yaw {yaw:5.2f} tilt {np.degrees(roll):4.0f} deg   mean difference {best[disc].mean():5.2f}/255   clearly different {bad:5.2f}% of the picture')
    print('worst', round(worst, 2), '%'); b.close()
sys.exit(0 if worst < 1 else 1)
