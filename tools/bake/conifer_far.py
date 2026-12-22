# Renders four conifers (the page's own near trees, unlit) into source/assets/conifer_far.webp for the distant ones.
# python3 conifer_far.py <served dev build> <out file>
import sys, base64, http.server, threading, functools, io
import numpy as np, cv2
from PIL import Image
from playwright.sync_api import sync_playwright
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
h = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=sys.argv[1])); threading.Thread(target=h.serve_forever, daemon=True).start()
JS = '''() => { const { THREE, themeCtx, renderer } = __dev, sc = new THREE.Scene(), g = themeCtx.grove(1e4);
  [[0, 2.0, 11], [1, 2.35, 12], [2, 1.75, 13], [3, 2.1, 17]].forEach(([i, R, s]) => g.add(i * 5, 0, 0, 9.6, R, s, i === 3 ? 'larch' : 'spruce', 0)); g.finish(sc);
  sc.traverse(o => { if (o.isMesh) { const m = o.material; o.material = new THREE.MeshBasicMaterial({ map: m.map, vertexColors: true, alphaTest: m.alphaTest, side: 2, toneMapped: false }); } });
  const c = new THREE.OrthographicCamera(-2.5, 17.5, 10, 0, 0.1, 50), W = 4096, H = 2048; c.position.z = 20; const rt = new THREE.WebGLRenderTarget(W, H, { colorSpace: THREE.SRGBColorSpace }); renderer.setClearColor(0, 0); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(sc, c);
  const b = new Uint8Array(W * H * 4); renderer.readRenderTargetPixels(rt, 0, 0, W, H, b); renderer.setRenderTarget(null); const k = document.createElement('canvas'); let o = ''; for (let i = 0; i < b.length; i += 32768) o += String.fromCharCode.apply(null, b.subarray(i, i + 32768)); return btoa(o); }'''
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']); pg = b.new_page(); er = []; pg.on('pageerror', lambda e: er.append(str(e))); pg.goto(f'http://127.0.0.1:{h.server_address[1]}/source/index.html')
    try: pg.wait_for_function('window.__dev', timeout=60000)
    except Exception: print(er[:5]); sys.exit(1)
    pg.evaluate('__dev.stop()'); a = np.frombuffer(base64.b64decode(pg.evaluate(JS)), 'u1').reshape(2048, 4096, 4)[::-1].astype('f4') / 255; b.close()
al = (a[..., 3:] > .5).astype('f4'); srgb = a[..., :3]
if srgb.max() < .5: srgb = np.where(srgb <= .0031308, srgb * 12.92, 1.055 * np.maximum(srgb, 1e-6) ** (1 / 2.4) - .055)   # linear target
acc = srgb * al; w = al[..., 0].copy()
for s in (3, 9, 27, 81, 201): bl = cv2.blur(acc, (s, s)); bw = cv2.blur(w, (s, s)); hole = (w <= 0) & (bw > 1e-3); acc[hole] = (bl / np.maximum(bw, 1e-4)[..., None])[hole]; w[hole] = 1
im = cv2.resize(np.dstack([acc, np.clip(al * 1.0, 0, 1)]), (1024, 512), interpolation=cv2.INTER_AREA); im[..., 3] = np.clip(im[..., 3] * 1.25, 0, 1)
Image.fromarray((np.clip(im, 0, 1) * 255 + .5).astype('uint8'), 'RGBA').save(sys.argv[2], quality=86, method=6, exact=True); print('ok', srgb.max(), al.mean())
