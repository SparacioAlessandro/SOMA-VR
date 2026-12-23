# What the two arms show, in numbers, and what following the main character would do to the head measures:
#   python3 compare.py <dev dir> [out.json]
# Descriptive figures for the investigator (means with SD over the session), not a pass/fail test. 120 s sessions.
import sys, json, http.server, threading, functools, statistics as S
from playwright.sync_api import sync_playwright
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
h = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=sys.argv[1])); threading.Thread(target=h.serve_forever, daemon=True).start()
VIEW = {'letting_go': (0, -0.25), 'letting_go_river': (0, -0.17), 'patience_seed': (-0.4, -0.15), 'gentleness_figure': (0.55, -0.15), 'gentleness_hands': (0, -0.75), 'acceptance_stone': (0, -0.7)}
GEO = '''([id, cond]) => { const T = __dev.THREE, v = new T.Vector3(), H = new T.Vector3(0, 1.2, 0), out = []; __dev.seek(id, 0, 120, cond); const I = __dev.themeInst[id];
  for (let i = 0; i <= 1200; i++) { const st = i / 10; I.update(st, 120, cond, st); I.group.updateMatrixWorld(true); const c = I.focus(v).sub(H).clone(), n = c.clone().normalize(); let a = 0;
    if (i % 20 === 0) I.group.traverse(m => { if (m.isSkinnedMesh && m.visible) for (const b of m.skeleton.bones) { const q = new T.Vector3().setFromMatrixPosition(b.matrixWorld).sub(H).normalize(); a = Math.max(a, q.angleTo(n)); } });
    out.push([st, Math.atan2(n.x, -n.z) * 57.29578, Math.asin(n.y) * 57.29578, c.length(), i % 20 ? null : a * 57.29578, c.x, c.y, c.z]); } return out; }'''
# the existing scoring, run on an imagined participant who keeps the head on the character (or straight ahead)
FOLLOW = '''([rows, still]) => { const ev = __dev.EVENTS.map(e => ({ id: e.id, t: +(e.f * 120).toFixed(2) })), A = __dev.analyse({ meta: { plannedDurationS: 120, actualDurationS: 120 }, samples: rows.map(r => ({ t: r[0], yaw: still ? 0 : r[1], pitch: still ? 0 : r[2] })), events: ev });
  return { rot: A.headRotationDegPerMin, sd: A.yawCircularSDDeg, turns: A.headTurns, off: A.offAxisPct, or: A.orientedCount, el: A.orientingEligible, ev: A.events.filter(e => e.spatial).map(e => [e.id, e.angleAtOnsetDeg, e.minAngleDeg, e.eligible, e.oriented]) }; }'''
PIX = '''([id, cond, yaw, pitch, st]) => { const W = 240, H = 180, r = __dev.renderer, g = r.getContext(); r.setPixelRatio(1); r.setSize(W, H, false); __dev.camera.aspect = W / H; __dev.camera.updateProjectionMatrix();
  const get = () => { const b = new Uint8Array(W * H * 4); g.readPixels(0, 0, W, H, g.RGBA, g.UNSIGNED_BYTE, b); return b; }, L = (b, i) => 0.2126 * (b[i] / 255) ** 2.2 + 0.7152 * (b[i + 1] / 255) ** 2.2 + 0.0722 * (b[i + 2] / 255) ** 2.2;
  __dev.seek(id, st + 0.2, 120, cond, { yaw, pitch, fov: 60, t: 50 }); const n = get(); __dev.seek(id, st, 120, cond, { yaw, pitch, fov: 60, t: 50 }); const a = get(), I = __dev.themeInst[id], hid = [];
  I.group.traverse(m => { if (m.isSkinnedMesh && m.visible) { m.visible = false; hid.push(m); } }); r.render(__dev.scene, __dev.camera); const b = get(); hid.forEach(m => { m.visible = true; });
  let s = 0, q = 0, e = 0, f = 0, fl = 0, bl = 0; const N = W * H; for (let i = 0; i < a.length; i += 4) { const l = L(a, i); s += l; q += l * l; e += Math.abs(l - L(n, i)); if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 24) { f++; fl += l; bl += L(b, i); } }
  const m = s / N; return { lum: m, con: Math.sqrt(Math.max(0, q / N - m * m)) / m, mot: 1000 * e / N, fig: 100 * f / N, edge: f ? Math.abs(fl - bl) / (fl + bl) : null }; }'''
out = {}
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']); pg = b.new_page(); pg.goto(f'http://127.0.0.1:{h.server_address[1]}/source/index.html'); pg.wait_for_function('window.__dev', timeout=120000); pg.evaluate('__dev.stop()')
    ms = lambda x, n=1: f'{S.mean(x):.{n}f} (SD {S.stdev(x):.{n}f})'
    for t, (y, pt) in VIEW.items():
        print('\n' + t)
        for c in ('mindfulness', 'control'):
            G = pg.evaluate(GEO, [t, c]); d = [r[3] for r in G]; path = [((G[i + 1][5] - G[i][5]) ** 2 + (G[i + 1][6] - G[i][6]) ** 2 + (G[i + 1][7] - G[i][7]) ** 2) ** .5 for i in range(len(G) - 1)]; size = [2 * r[4] for r in G if r[4] is not None]
            P = [pg.evaluate(PIX, [t, c, y, pt, s]) for s in range(2, 119, 6)]; F = pg.evaluate(FOLLOW, [G, False])
            o = out[f'{t}/{c}'] = {'distance': [min(d), max(d)], 'yaw': [min(r[1] for r in G), max(r[1] for r in G)], 'path_m': sum(path), 'peak_speed': max(path) * 10, 'size_deg': ms(size), 'figure_pct': ms([x['fig'] for x in P], 2), 'luminance': ms([x['lum'] for x in P], 3), 'contrast': ms([x['con'] for x in P], 2), 'motion': ms([x['mot'] for x in P], 2), 'figure_contrast': ms([x['edge'] or 0 for x in P], 2), 'follow': F}
            print(f"  {c:12} distance {o['distance'][0]:.1f}-{o['distance'][1]:.1f} m, yaw {o['yaw'][0]:.0f} to {o['yaw'][1]:.0f} deg, path {o['path_m']:.1f} m, peak {o['peak_speed']:.2f} m/s, angular size {o['size_deg'] + ' deg' if max(size) < 90 else 'fills the lap view'}")
            print(f"  {'':12} figure {o['figure_pct']} % of the picture, contrast to what is behind {o['figure_contrast']}, luminance {o['luminance']}, picture contrast {o['contrast']}, motion energy {o['motion']}")
            print(f"  {'':12} head kept on the character: rotation {F['rot']:.0f} deg/min, yaw SD {F['sd']:.1f}, turns {F['turns']}, off-axis {F['off']:.0f}%, scored as orienting {F['or']} of {F['el']}  " + '; '.join(f"{e[0]} {e[1]:.0f}>{e[2]:.0f}{'' if e[3] else ' (not eligible)'}{' SCORED' if e[4] else ''}" for e in F['ev']), flush=True)
    F = pg.evaluate(FOLLOW, [G, True]); print('\nhead straight ahead throughout: ' + '; '.join(f"{e[0]} {e[1]:.0f}>{e[2]:.0f}{' SCORED' if e[4] else ''}" for e in F['ev'])); out['still'] = F; b.close()
if len(sys.argv) > 2: json.dump(out, open(sys.argv[2], 'w'), indent=1)
