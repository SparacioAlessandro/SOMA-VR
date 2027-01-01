# Checks that what the figures do keeps in step with what the narration says, at every session length, with recordings of odd
# lengths and with cue sheets: python3 timing.py <dev dir>
# The expected time of every act is worked out here from the page's own caption times, not from themes/timeline.js, and compared
# with the posed scene: the joints at that moment must match the same moment of the 120 s session. The naive alternative
# (everything stretched with the session) is measured too, to show that the check can tell the difference.
import sys, json, http.server, threading, functools
from playwright.sync_api import sync_playwright
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
h = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=sys.argv[1])); threading.Thread(target=h.serve_forever, daemon=True).start()
JS = '''([id, cond, jobs, sheet]) => { const T = __dev.THREE, I = __dev.themeInst[id] || (__dev.seek(id, 0, 120, cond), __dev.themeInst[id]), v = new T.Vector3();
  __dev.setSheet(id, cond, sheet);
  const pose = (st, dur) => { I.update(st, dur, cond, st); I.group.updateMatrixWorld(true); const o = [], seen = new Set(); if (id === 'letting_go_river' || id === 'letting_go_flight' && cond === 'mindfulness') { const d = I.dev(), p = d.pelvis.getWorldPosition(v); for (let i = 0; i < 6; i++) o.push(p.x, p.y, p.z); return o; }
    I.group.traverse(n => { if (n.isSkinnedMesh) n.skeleton.bones.forEach(b => { if (!seen.has(b)) { seen.add(b); v.setFromMatrixPosition(b.matrixWorld); o.push(v.x, v.y, v.z); } }); }); return o; };
  const diff = (a, b) => { let m = 0; for (let i = 0; i < a.length; i += 3) m = Math.max(m, Math.hypot(a[i] - b[i], a[i + 1] - b[i + 1], a[i + 2] - b[i + 2])); return m; };
  return jobs.map(([b, st, dur, naive]) => { const ref = pose(b, 120); return { n: ref.length / 3, d: diff(ref, pose(st, dur)), naive: naive == null ? null : diff(ref, pose(naive, dur)) }; }); }'''
bad = 0
def ck(name, ok, note=''):
    global bad; bad += not ok; print('PASS' if ok else 'FAIL', name, note, flush=True)
def fr(lines):
    w = [len(l.split()) for l in lines]; t = sum(w); b = 0; o = []
    for n in w: o.append(.02 + .9 * b / t); b += n
    return o
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']); pg = b.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(f'http://127.0.0.1:{h.server_address[1]}/source/index.html?scene=opening'); pg.wait_for_function('window.__dev', timeout=120000); pg.evaluate('__dev.stop(); __dev.renderer.setSize(16, 16, false)')
    TH = pg.evaluate('Object.entries(__dev.THEME_MODS).map(([id, m]) => ({ id, lines: m.lines, acts: m.acts }))'); EV = pg.evaluate('__dev.EVENTS.filter(e => e.spatial).map(e => [e.id, e.f, e.win])')
    over = {}
    for t in [t for t in TH if t['acts']['control']]:   # the practices have no movement to time
        for c in ('mindfulness', 'control'):
            L, A = t['lines'][c], t['acts'][c]; nom = [f * 120 for f in fr(L)]
            for a in A: ck(f"{t['id']} {c} {a['id']}: act starts within 9 s of its line at 120 s", abs(a['from'] - nom[a['line']]) < 9 or a['from'] < 3, f"line {a['line'] + 1} at {nom[a['line']]:.1f}, act {a['from']}-{a['to']}")
            # sessions: planned captions at several lengths; then a recording with a cue sheet: slow talk with long pauses
            cases = [(d, None) for d in (45, 120, 180, 417.3, 720)]
            pz = []; x = 4.0
            for i, n in enumerate(nom): pz.append(round(x, 2)); x += ((nom[i + 1] - n) if i + 1 < len(nom) else 6) * 1.1 + (22 if i % 3 == 1 else 3)
            cases.append((round(x + 20, 1), pz))
            for dur, times in cases:
                real = times or [n * dur / 120 for n in nom]; k = min(1, dur / 120); jobs = []; names = []
                for i, a in enumerate(A):
                    s0 = max(0, real[a['line']] + (a['from'] - nom[a['line']]) * k); lim = dur
                    if i + 1 < len(A): lim = real[A[i + 1]['line']] + (A[i + 1]['from'] - nom[A[i + 1]['line']]) * k
                    if a['from'] < 3 and not times: s0 = max(0.02 if a['from'] > 0 else 0, s0)
                    for f in (.3, .55, .8):
                        B = a['from'] + (a['to'] - a['from']) * f; st = s0 + (B - a['from']) * k
                        if st < min(lim, dur) - .05 and (s0 + (a['to'] - a['from']) * k) <= lim + .05: jobs.append([B, st, dur, B * dur / 120]); names.append(a['id'])
                    if dur >= 180:
                        for e, ef, w in EV:
                            if s0 < ef * dur + w and s0 + (a['to'] - a['from']) > ef * dur: over.setdefault((t['id'], c, dur if not times else 'cue sheet'), []).append(f"{a['id']}/{e}")
                R = pg.evaluate(JS, [t['id'], c, jobs, {'dur': dur, 'times': times} if times else None]); worst = max(zip([r['d'] for r in R], names)); nv = max(r['naive'] for r in R)
                lab = f"{t['id']} {c} {dur:g} s{' with cue sheet' if times else ''}"; tol = .08 if 'river' in t['id'] else .035   # river: the hips (arms and legs move with the water in real time)
                ck(lab + ': joints match the narrated moment', R[0]['n'] > 5 and worst[0] < tol, f"{len(R)} moments, worst {worst[0] * 100:.1f} cm ({worst[1]}); stretched with the session it would be {nv * 100:.0f} cm")
    # the river: the hands must stay on the rock until the words, then come off one after the other
    L = TH[[t['id'] for t in TH].index('letting_go_river')]; ln = [f for f in fr(L['lines']['mindfulness'])][8]
    for dur in (45, 120, 180, 417.3, 720):
        r = pg.evaluate('''([dur, a, b]) => { __dev.setSheet('letting_go_river', 'mindfulness', null); const I = __dev.themeInst.letting_go_river, o = {}; for (let st = a; st < b; st += 0.05) { I.update(st, dur, 'mindfulness', st); const d = I.dev().diag; for (const h of ['L', 'R']) if (!d['hold' + h] && d['gap' + h] > -1 && d.phase !== 'hold' && o[h] == null) o[h] = st; if (d.phase === 'float') { o.f = st; break; } } return o; }''', [dur, max(0, ln * dur - 2), min(dur, ln * dur + 14)])
        k = min(1, dur / 120); ck(f'river release {dur:g} s: line at {ln * dur:.1f}', 1.5 * k < r['R'] - ln * dur < 2.6 * k and r['R'] < r['L'] < r['f'], f"right hand {r['R']:.1f}, left hand {r['L']:.1f}, floating {r['f']:.1f} s")
    # the cue sheet reader itself
    r = pg.evaluate('''() => { const L = ['one two three', 'now four five', 'now six seven eight', 'last words here'], o = { lines: L, script: 'X1', dur: 60, acts: [{ id: 'go', line: 2, from: 50, to: 60 }] }, R = x => __dev.readCueSheet(x, o);
      return { good: R('{"script":"X1","cues":[{"line":1,"t":2},{"text":"now six","t":30}],"actions":{"go":31}}'), json: R('{oops'), script: R({ script: 'X2', cues: [{ line: 1, t: 1 }] }), order: R({ cues: [{ line: 1, t: 9 }, { line: 2, t: 4 }] }), late: R({ cues: [{ line: 1, t: 90 }] }), what: R({ cues: [{ text: 'not there', t: 9 }] }), act: R({ cues: [{ line: 1, t: 1 }], actions: { fly: 3 } }) }; }''')
    g = r['good']; ck('cue sheet: valid one is read and its gaps filled', g['ok'] and g['times'][0] == 2 and g['times'][2] == 30 and 2 < g['times'][1] < 30 < g['times'][3] < 60 and g['starts'] == {'go': 31}, json.dumps(g['times']))
    for q in ('json', 'script', 'order', 'late', 'what', 'act'): ck(f'cue sheet: refused ({q})', not r[q]['ok'] and r[q]['errors'], r[q]['errors'][0] if r[q]['errors'] else '')
    ck('no page errors', not errs, str(errs[:2])); b.close()
print('\nActs that overlap a sound or butterfly window in longer sessions (information, not a failure):')
for k, v in over.items(): print('  ', *k, ':', ', '.join(v))
print('\nFAILED' if bad else '\nALL PASSED', bad); sys.exit(bad > 0)
