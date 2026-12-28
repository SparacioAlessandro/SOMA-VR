# Themes with a scene for each condition: python3 own_scenes.py <dev dir>. The right place is shown (and only that one), before,
# during and after a session, in the tour of all themes and when changing to another theme; the same second gives the same picture;
# the finger meets the keys; no program (shader) is compiled for the first time while a session runs.
import sys, http.server, threading, functools
from playwright.sync_api import sync_playwright
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
h = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=sys.argv[1])); threading.Thread(target=h.serve_forever, daemon=True).start()
bad = []; ck = lambda n, ok, x='': (print(('ok   ' if ok else 'FAIL ') + n, x), None if ok else bad.append(n))
STATE = '''() => { const d = __dev, v = o => { while (o) { if (!o.visible) return false; o = o.parent; } return true; }, I = d.themeInst, f = I.patience_flock, g = I.gentleness_lab; return { garden: d.themeCtx.garden.visible, lake: !!f && v(f.control().group), plot: !!f && v(f.dev().root), lab: !!g && v(g.control().group), fog: d.scene.fog ? d.scene.fog.near : 0, programs: d.renderer.info.programs.length }; }'''
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']); g = b.new_page(viewport={'width': 500, 'height': 700}); err = []; g.on('pageerror', lambda e: err.append(str(e)[:200]))
    g.goto(f'http://127.0.0.1:{h.server_address[1]}/source/index.html?q=low'); g.wait_for_function('window.__dev', timeout=120000); g.wait_for_selector('#startBtn:not([disabled])', timeout=120000)
    fog0 = g.evaluate(STATE)['fog']
    def pick(t, c): g.select_option('#theme', t); g.select_option('#cond', c); g.wait_for_timeout(2500); return g.evaluate(STATE)
    s = pick('gentleness_lab', 'control'); ck('lab shown when its condition is chosen', s['lab'] and not s['garden'] and not s['lake'], s)
    s = pick('gentleness_lab', 'random'); ck('hidden choice shows the garden before the start', s['garden'] and not s['lab'], s)
    s = pick('patience_flock', 'control'); ck('lake', s['lake'] and not s['garden'] and not s['lab'] and not s['plot'], s)
    s = pick('patience_flock', 'mindfulness'); ck('kitchen garden', not s['lake'] and not s['garden'], s)
    s = pick('opening', 'control'); ck('back to another theme: nothing left over, haze given back', s['garden'] and not s['lake'] and not s['lab'] and s['fog'] == fog0, s)
    for t, k in (('gentleness_lab', 'lab'), ('patience_flock', 'lake')):
        s0 = pick(t, 'mindfulness'); g.evaluate('window.__r = Math.random; Math.random = () => 0.9'); g.select_option('#cond', 'random'); g.select_option('#dur', '45'); g.select_option('#voice', 'captions'); g.click('#startBtn'); g.evaluate('Math.random = window.__r'); g.wait_for_timeout(600)
        s1 = g.evaluate(STATE); g.wait_for_timeout(9000); s2 = g.evaluate(STATE)
        ck(t + ': hidden control session shows ' + k, s1[k] and s2[k] and not s1['garden']); ck(t + ': nothing compiled during the session', s2['programs'] == s1['programs'], (s0['programs'], s1['programs'], s2['programs']))
        g.wait_for_function("document.querySelector('#stopBtn') ? document.querySelector('#stopBtn').disabled || document.querySelector('#stopBtn').hidden || true : true"); g.reload(); g.wait_for_function('window.__dev', timeout=120000); g.wait_for_selector('#startBtn:not([disabled])', timeout=120000)
    r = g.evaluate('''() => { const d = __dev, T = d.THREE; d.stop(); d.renderer.setPixelRatio(1); d.renderer.setSize(160, 120, false); const shot = (id, t) => { d.seek(id, t, 120, 'control', { t: 50 }); return d.renderer.domElement.toDataURL(); }, o = {};
      for (const id of ['patience_flock', 'gentleness_lab']) { shot(id, 57.3); const a = shot(id, 57.3); for (const t of [3, 99, 71.8, 20]) shot(id, t); o[id] = a === shot(id, 57.3); }
      const L = d.themeInst.gentleness_lab.control().dev, gap = []; for (const [t, n] of [[9.84 + 1.2, 'power'], [71.4 + 1.1, 'tare']]) { d.themeInst.gentleness_lab.update(t, 120, 'control', t); L.group.updateMatrixWorld(true); gap.push(L.tip().distanceTo(L.bal[n].localToWorld(new T.Vector3(0, 0.005, 0))) * 1000); } o.gap = gap; return o; }''')
    ck('same second, same picture (flock)', r['patience_flock']); ck('same second, same picture (laboratory)', r['gentleness_lab']); ck('the finger meets both keys', max(r['gap']) < 3, [round(x, 1) for x in r['gap']]); ck('no page errors', not err, err); b.close()
sys.exit(1 if bad else 0)
