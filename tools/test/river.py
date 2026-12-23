# Checks the river choreography (Letting Go, T05B) on a dev build: python3 river.py <dev dir>
# The boulder never moves, the hands hold it until each lets go, he travels with the water and in its direction at its
# speed, stays in view, keeps his face above the water, and both arms share one path and one set of times.
import sys, json, http.server, threading, functools
from playwright.sync_api import sync_playwright
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
h = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=sys.argv[1])); threading.Thread(target=h.serve_forever, daemon=True).start()
JS = '''([qs, dur]) => { const T = __dev.THREE, V = T.Vector3, out = {}; __dev.renderer.setSize(16, 16, false);
  for (const c of ['mindfulness', 'control']) { const R = []; let hash0 = null, moved = 0;
    for (let i = 0; i <= 240 * dur / 120; i++) { const st = i / 2; __dev.themeInst.letting_go_river || __dev.seek('letting_go_river', 0, dur, c); const I = __dev.themeInst.letting_go_river; I.update(st, dur, c, st);
      const d = I.dev(), g = d.diag; d.group.updateMatrixWorld(true);
      const w = o => o.getWorldPosition(new V()), p = w(d.pelvis), head = w(d.head), L = d.gripPoint('L'), Rr = d.gripPoint('R');
      const face = d.head.localToWorld(new V(0, 0.1, 0.1)), top = q => { const b = d.place.boulderAt(q.x, q.z); return b ? q.y - b.y : null; };
      const pa = d.rock.geometry.attributes.position, hh = d.rock.matrixWorld.elements.join() + pa.version + pa.getX(1200); if (hash0 === null) hash0 = hh; else if (hh !== hash0) moved++;
      const n = d.flowDir(p.x, new V());
      R.push({ st, phase: g.phase, s: g.travelled, v: g.speed, w: d.flowSpeed(g.travelled), x: p.x, y: p.y, z: p.z, fx: n.x, fz: n.z, az: Math.atan2(p.x, -p.z) * 57.2958, dist: Math.hypot(p.x, p.z), face: face.y - d.WL, gapL: g.gapL, gapR: g.gapR, holdL: g.holdL, holdR: g.holdR, topL: top(L), topR: top(Rr), footL: g.footL, footR: g.footR, tilt: g.tilt,
        inRock: [p, head, w(d.chest)].some(q => d.inside(q)), finite: [p.x, p.y, p.z, face.y].every(Number.isFinite) }); }
    out[c] = { R, moved, V: __dev.themeInst.letting_go_river.dev().flowSpeed(0) }; } return out; }'''
bad = 0
def ck(name, ok, note=''):
    global bad; bad += not ok; print('PASS' if ok else 'FAIL', name, note)
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    for qs in ('', '?q=low'):
        pg = b.new_page(); pg.goto(f'http://127.0.0.1:{h.server_address[1]}/source/index.html{qs}'); pg.wait_for_function('window.__dev', timeout=120000); pg.evaluate('__dev.stop()')
        o = pg.evaluate(JS, [qs, 120]); M, C = o['mindfulness']['R'], o['control']['R']; V = o['mindfulness']['V']; print('---', 'low graphics' if qs else 'normal graphics')
        ck('boulder stays exactly where it is, both arms', o['mindfulness']['moved'] == 0 and o['control']['moved'] == 0)
        hold = [r for r in M if r['st'] <= 66]
        ck('both hands reach the boulder until he opens them', max(max(r['gapL'], r['gapR']) for r in hold) < 0.02, 'largest gap %.1f cm' % (100 * max(max(r['gapL'], r['gapR']) for r in hold)))
        tops = [r[k] for r in hold for k, hk in (('topL', 'holdL'), ('topR', 'holdR')) if r[hk] and r[k] is not None]
        ck('holding hands lie on the stone, not in it or above it', -0.03 <= min(tops) and max(tops) <= 0.06, '%.1f to %.1f cm above the surface' % (100 * min(tops), 100 * max(tops)))
        t1 = next(r['st'] for r in M if r['st'] > 60 and not r['holdR']); t2 = next(r['st'] for r in M if r['st'] > 60 and not r['holdL']); t3 = next(r['st'] for r in M if r['s'] > 0.02)
        ck('one hand, then the other, then he leaves', t1 < t2 <= t3, f'{t1} s, {t2} s, {t3} s')
        ck('no part of him inside the boulder', not any(r['inRock'] for r in M + C))
        run = [r for r in M if r['st'] >= 73]
        ck('floats at the speed of the water', all(abs(r['v'] - r['w']) < 0.02 for r in run), 'from %.2f to %.2f m/s, the speed of the river where he is' % (run[0]['w'], run[-1]['w']))
        dots = []
        for a, c in zip(run, run[4:]):
            dx, dz = c['x'] - a['x'], c['z'] - a['z']; dots.append((dx * a['fx'] + dz * a['fz']) / max(1e-6, (dx * dx + dz * dz) ** .5))
        ck('moves downstream all the time', min(dots) > 0.9, 'smallest cosine with the flow %.3f' % min(dots))
        ck('lies on his back with his face above the water', all(r['tilt'] < -1.3 and r['face'] > 0.03 for r in M if r['st'] >= 74), 'face at least %.0f cm clear' % (100 * min(r['face'] for r in M)))
        fm = [min(min(r['footL'], r['footR']) for r in X) for X in (M, C)]
        ck('boots never sink into the bed (ankle joint is 8 cm above the sole)', min(fm) > 0.05, 'ankle at least %.0f cm (mindfulness) and %.0f cm (control) above it' % (100 * fm[0], 100 * fm[1]))
        ck('stays in view, 6 to 15 m away', max(abs(r['az']) for r in M + C) < 32 and all(6 <= r['dist'] <= 15 for r in M + C), 'from %.0f to %.0f degrees, %.1f to %.1f m away' % (M[0]['az'], M[-1]['az'], min(r['dist'] for r in M), max(r['dist'] for r in M)))
        step = max(((c['x'] - a['x']) ** 2 + (c['y'] - a['y']) ** 2 + (c['z'] - a['z']) ** 2) ** .5 for a, c in zip(M, M[1:]))
        ck('no jumps', step < 0.5, 'largest move in half a second %.0f cm' % (100 * step))
        dif = [((a['x'] - c['x']) ** 2 + (a['z'] - c['z']) ** 2) ** .5 for a, c in zip(M, C)]
        ck('both arms follow the same path at the same times', max(dif) < 0.12, 'largest difference %.1f cm' % (100 * max(dif)))
        ck('control keeps both hands on the staff', max(max(r['gapL'], r['gapR']) for r in C) < 0.02, 'largest gap %.1f cm' % (100 * max(max(r['gapL'], r['gapR']) for r in C)))
        L = pg.evaluate(JS, [qs, 720])['mindfulness']['R']
        ck('720 s session: finite, same speed limit, still on the river', all(r['finite'] and r['v'] <= V + 0.02 and r['dist'] <= 15 for r in L), 'ends %.0f m downstream' % L[-1]['s'])
        pg.close()
    b.close()
print('FAILED' if bad else 'ALL PASSED', bad or ''); sys.exit(1 if bad else 0)
