# Draw calls and triangles per theme (camera pass plus shadow pass), looking ahead and in the most expensive of 8 directions, and
# the checks that nothing in the sky is tied to the head. python3 cost.py <served dev build> [?q=low]
import sys, http.server, threading, functools, json
import numpy as np
from playwright.sync_api import sync_playwright
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
h = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=sys.argv[1])); threading.Thread(target=h.serve_forever, daemon=True).start(); qs = sys.argv[2] if len(sys.argv) > 2 else ''
IDS = ['opening', 'letting_go', 'gentleness_hands', 'gentleness_figure', 'letting_go_river', 'patience_seed', 'acceptance_stone']
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']); pg = b.new_page(); er = []; pg.on('pageerror', lambda e: er.append(str(e))); pg.on('console', lambda m: m.type in ('error', 'warning') and er.append(m.text))
    pg.goto(f'http://127.0.0.1:{h.server_address[1]}/source/index.html{qs}'); pg.wait_for_function('window.__dev', timeout=90000); pg.evaluate("__dev.stop(); __dev.renderer.setPixelRatio(1); __dev.renderer.setSize(320, 320, false); __dev.camera.fov = 100; __dev.camera.aspect = 1; __dev.camera.updateProjectionMatrix(); __dev.renderer.info.autoReset = false")
    for i in IDS:
        r = pg.evaluate('''id => { const o = []; for (let k = 0; k < 8; k++) { __dev.renderer.info.reset(); __dev.seek(id, 60, 120, 'mindfulness', { yaw: k * Math.PI / 4 }); const r = __dev.renderer.info.render; o.push([r.calls, r.triangles]); } return o; }''', i)
        print(f'{i:20s} ahead {r[0][0]:4d} calls {r[0][1]:8d} tris   worst {max(x[0] for x in r):4d} calls {max(x[1] for x in r):8d} tris')
    # every Sprite faces the camera and tilts with the head: there must be none; nothing may be parented to the camera either
    print('sprites in any scene:', pg.evaluate("(() => { let n = 0; __dev.scene.traverse(o => { if (o.isSprite) n++; }); return n; })()"), ' objects attached to the camera:', pg.evaluate('__dev.camera.children.length'))
    print('textures', pg.evaluate('__dev.renderer.info.memory.textures'), 'geometries', pg.evaluate('__dev.renderer.info.memory.geometries')); print('errors and warnings:', sorted(set(er))[:6]); b.close()
