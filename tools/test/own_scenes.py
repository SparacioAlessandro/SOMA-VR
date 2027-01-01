# Themes with a scene for each condition: python3 own_scenes.py <dev dir>. The right place is shown (and only that one), before,
# during and after a session, in the tour of all themes and when changing to another theme; the same second gives the same picture;
# the finger meets the keys; no program (shader) is compiled for the first time while a session runs.
import sys, http.server, threading, functools
from playwright.sync_api import sync_playwright
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
h = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=sys.argv[1])); threading.Thread(target=h.serve_forever, daemon=True).start()
bad = []; ck = lambda n, ok, x='': (print(('ok   ' if ok else 'FAIL ') + n, x), None if ok else bad.append(n))
IDS = ['letting_go_flight', 'patience_flock', 'gentleness_lab', 'acceptance_archive']
STATE = '''() => { const d = __dev, v = o => { while (o) { if (!o.visible) return false; o = o.parent; } return true; }, o = { garden: d.themeCtx.garden.visible, own: [], fog: d.scene.fog.near, programs: d.renderer.info.programs.length }; for (const [k, i] of Object.entries(d.themeInst)) if (i.control && v(i.control().group)) o.own.push(k); return o; }'''
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']); g = b.new_page(viewport={'width': 500, 'height': 700}); err = []; g.on('pageerror', lambda e: err.append(str(e)[:200]))
    g.goto(f'http://127.0.0.1:{h.server_address[1]}/source/index.html?q=low&scene=opening'); g.wait_for_function('window.__dev', timeout=120000); g.wait_for_selector('#startBtn:not([disabled])', timeout=120000)
    fog0 = g.evaluate(STATE)['fog']
    def pick(t, c): g.select_option('#theme', t); g.select_option('#cond', c); g.wait_for_timeout(2500); return g.evaluate(STATE)
    for t in IDS:
        s = pick(t, 'control'); ck(t + ': its control place is shown when that condition is chosen, and nothing else', s['own'] == [t] and not s['garden'], s)
        s = pick(t, 'random'); ck(t + ': a hidden choice shows the other place before the start', s['own'] == [], s)
    s = pick('opening', 'control'); ck('back to another theme: nothing left over, haze given back', s['garden'] and s['own'] == [] and s['fog'] == fog0, s)
    for t in IDS:
        s0 = pick(t, 'mindfulness'); g.evaluate('window.__r = Math.random; Math.random = () => 0.9'); g.select_option('#cond', 'random'); g.select_option('#dur', '45'); g.select_option('#voice', 'captions'); g.click('#startBtn'); g.evaluate('Math.random = window.__r'); g.wait_for_timeout(1500)
        s1 = g.evaluate(STATE); g.wait_for_timeout(9000); s2 = g.evaluate(STATE)
        ck(t + ': a hidden control session shows it', s1['own'] == [t] and s2['own'] == [t] and not s1['garden']); ck(t + ': no program compiled while the session runs', s2['programs'] == s1['programs'], (s0['programs'], s1['programs'], s2['programs']))
        g.reload(); g.wait_for_function('window.__dev', timeout=120000); g.wait_for_selector('#startBtn:not([disabled])', timeout=120000)
    r = g.evaluate('''() => { const d = __dev, T = d.THREE; d.stop(); d.renderer.setPixelRatio(1); d.renderer.setSize(160, 120, false); const shot = (id, t) => { d.seek(id, t, 120, 'control', { t: 50 }); return d.renderer.domElement.toDataURL(); }, o = {};
      for (const id of ['letting_go_flight', 'patience_flock', 'gentleness_lab', 'acceptance_archive']) { shot(id, 57.3); const a = shot(id, 57.3); for (const t of [3, 99, 71.8, 20]) shot(id, t); o[id] = a === shot(id, 57.3); }
      d.seek('gentleness_lab', 1, 120, 'control'); const L = d.themeInst.gentleness_lab.control().dev, gap = []; for (const [t, n] of [[9.84 + 1.2, 'power'], [71.4 + 1.1, 'tare']]) { d.themeInst.gentleness_lab.update(t, 120, 'control', t); L.group.updateMatrixWorld(true); gap.push(L.tip().distanceTo(L.bal[n].localToWorld(new T.Vector3(0, 0.005, 0))) * 1000); } d.seek('letting_go_flight', 1, 120, 'control'); const F = d.themeInst.letting_go_flight, D = F.control().dev; F.update(46.4 + 1.3, 120, 'control', 0); D.group.updateMatrixWorld(true); gap.push(D.desk.tip().distanceTo(D.panel.key.localToWorld(new T.Vector3(0, 0.006, 0))) * 1000);
      let v = 0, last = null; for (let t = 0; t < 120; t += 0.1) { F.update(t, 120, 'control', t); const p = D.plane.position.clone(); if (last) v = Math.max(v, p.distanceTo(last) / 0.1); last = p; } o.v = v;
      d.seek('acceptance_archive', 1, 120, 'control'); const A = d.themeInst.acceptance_archive, K = A.control().dev; let jump = 0, lp = null; for (let t = 0; t < 120; t += 0.05) { A.update(t, 120, 'control', t); const p = K.pencil.position.clone(); if (lp) jump = Math.max(jump, p.distanceTo(lp) / 0.05); lp = p; } o.jump = jump; o.gap = gap; return o; }''')
    for t in IDS: ck(t + ': the same second gives the same picture', r[t])
    ck('the plane never jumps', r['v'] < 32, round(r['v'], 1)); ck('the pencil never jumps', r['jump'] < 1.2, round(r['jump'], 2)); ck('the finger meets the three keys', max(r['gap']) < 3, [round(x, 1) for x in r['gap']]); ck('no page errors', not err, err); b.close()
sys.exit(1 if bad else 0)
