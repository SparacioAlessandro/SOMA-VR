# How the two arms of a scene differ over time, above all inside the six event windows: python3 windows.py <dev dir> [out.csv] [scenes, comma-separated]
# Once every 1.5 s of a 120 s session, both arms from the same seat and view. Descriptive, not a pass/fail test.
#   diff     per cent of the picture that differs between the arms      motion  visible change within 0.2 s, mindfulness / control (luminance x 1000)
#   lum, con difference in mean luminance (per cent) and in contrast    colour  difference in mean colour (0-255 steps)
#   apart    angle between the two main figures, degrees                speed   how fast the figure crosses the view, degrees per s, mindfulness / control
#   size     difference in the figure's share of the picture (points)   acts    actions running in that window, mindfulness | control
import sys, csv, http.server, threading, functools, statistics as S
from playwright.sync_api import sync_playwright
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
h = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=sys.argv[1])); threading.Thread(target=h.serve_forever, daemon=True).start()
VIEW = {'letting_go': (0, -0.25), 'letting_go_river': (0, -0.17), 'patience_seed': (-0.4, -0.15), 'gentleness_figure': (0.55, -0.15), 'gentleness_hands': (0, -0.75), 'acceptance_stone': (0, -0.7)}
JS = '''([id, yaw, pitch, st]) => { const W = 240, H = 180, r = __dev.renderer, g = r.getContext(), T = __dev.THREE, O = new T.Vector3(0, 1.2, 0); r.setPixelRatio(1); r.setSize(W, H, false); __dev.camera.aspect = W / H; __dev.camera.updateProjectionMatrix();
  const px = () => { const b = new Uint8Array(W * H * 4); g.readPixels(0, 0, W, H, g.RGBA, g.UNSIGNED_BYTE, b); return b; }, L = (b, i) => 0.2126 * (b[i] / 255) ** 2.2 + 0.7152 * (b[i + 1] / 255) ** 2.2 + 0.0722 * (b[i + 2] / 255) ** 2.2, N = W * H;
  const one = c => { const at = s => { __dev.seek(id, s, 120, c, { yaw, pitch, fov: 60, t: 50 }); return __dev.themeInst[id].focus(new T.Vector3()).sub(O).normalize(); }; const d2 = at(st + 0.2), n = px(), d = at(st), a = px(), I = __dev.themeInst[id], hid = []; I.group.traverse(m => { if (m.isSkinnedMesh && m.visible) { m.visible = false; hid.push(m); } }); r.render(__dev.scene, __dev.camera); const b = px(); hid.forEach(m => m.visible = true);
    let s = 0, q = 0, e = 0, f = 0, C = [0, 0, 0]; for (let i = 0; i < a.length; i += 4) { const l = L(a, i); s += l; q += l * l; e += Math.abs(l - L(n, i)); C[0] += a[i]; C[1] += a[i + 1]; C[2] += a[i + 2]; if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 24) f++; } const m = s / N; return { a, d, sp: d.angleTo(d2) * 57.29578 / 0.2, lum: m, con: Math.sqrt(Math.max(0, q / N - m * m)) / m, mot: 1000 * e / N, fig: 100 * f / N, col: C.map(x => x / N) }; };
  const M = one('mindfulness'), C = one('control'); let df = 0; for (let i = 0; i < M.a.length; i += 4) if (Math.abs(M.a[i] - C.a[i]) + Math.abs(M.a[i + 1] - C.a[i + 1]) + Math.abs(M.a[i + 2] - C.a[i + 2]) > 36) df++;
  return { diff: 100 * df / N, mm: M.mot, mc: C.mot, lum: 100 * (M.lum - C.lum) / C.lum, con: M.con - C.con, col: Math.hypot(...M.col.map((x, i) => x - C.col[i])), apart: M.d.angleTo(C.d) * 57.29578, sm: M.sp, sc: C.sp, size: M.fig - C.fig }; }'''
rows = []; only = sys.argv[3].split(',') if len(sys.argv) > 3 else list(VIEW)
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']); pg = b.new_page(); pg.goto(f'http://127.0.0.1:{h.server_address[1]}/source/index.html'); pg.wait_for_function('window.__dev', timeout=120000); pg.evaluate('__dev.stop()')
    EV = pg.evaluate('__dev.EVENTS.map(e => [e.id, e.f * 120, e.win])'); AC = pg.evaluate("Object.fromEntries(Object.entries(__dev.THEME_MODS).map(([k, m]) => [k, m.acts]))")
    for t, (y, pt) in VIEW.items():
        if t not in only: continue
        T = [1 + 1.5 * i for i in range(79)]; R = [pg.evaluate(JS, [t, y, pt, s]) for s in T]; rows += [{'scene': t, 't_s': s, **{k: round(v, 4) for k, v in r.items()}} for s, r in zip(T, R)]
        k = max(range(len(R)), key=lambda i: R[i]['diff']); print(f"\n{t}: whole session diff {S.mean(r['diff'] for r in R):.2f}% (SD {S.stdev(r['diff'] for r in R):.2f}), largest {R[k]['diff']:.2f}% at {T[k]:.0f} s; figures at most {max(r['apart'] for r in R):.1f} deg apart")
        for n, on, w in EV:
            X = [r for s, r in zip(T, R) if on <= s <= on + w]; m = lambda q: S.mean(r[q] for r in X); act = lambda c: ', '.join(a['id'] for a in AC[t][c] if a['from'] < on + w and a['to'] > on) or '-'
            print(f"  {n:11}{on:5.1f}-{on + w:5.1f} s  diff {m('diff'):5.2f}  motion {m('mm'):5.2f}/{m('mc'):5.2f}  lum {m('lum'):+5.2f}%  con {m('con'):+.3f}  colour {m('col'):4.2f}  apart {m('apart'):4.1f}  speed {m('sm'):4.1f}/{m('sc'):4.1f}  size {m('size'):+5.2f}  acts {act('mindfulness')} | {act('control')}", flush=True)
    b.close()
if len(sys.argv) > 2:
    with open(sys.argv[2], 'w', newline='') as f: w = csv.DictWriter(f, rows[0].keys()); w.writeheader(); w.writerows(rows)
