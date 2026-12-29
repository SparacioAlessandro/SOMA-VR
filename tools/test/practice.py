# The practices in the living room: python3 practice.py <dev dir>. In pairs A, C, K, L the two conditions must give the same picture at the
# same second; in B, F, I only the board may differ. In all of them the length follows the scene, the captions are the full script in order, with its silences.
import sys, json, os, http.server, threading, functools
from playwright.sync_api import sync_playwright
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
h = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=sys.argv[1])); threading.Thread(target=h.serve_forever, daemon=True).start()
bad = 0
def ck(n, ok, x=''):
    global bad; bad += not ok; print('PASS' if ok else 'FAIL', n, x, flush=True)
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']); g = b.new_page(); err = []; g.on('pageerror', lambda e: err.append(str(e)[:200]))
    g.goto(f'http://127.0.0.1:{h.server_address[1]}/source/index.html?q=low'); g.wait_for_function('window.__dev', timeout=120000); g.wait_for_selector('#startBtn:not([disabled])', timeout=120000)
    for t in ('practice_a', 'practice_b', 'practice_c', 'practice_f', 'practice_i', 'practice_k', 'practice_l'):
        g.select_option('#theme', t); g.wait_for_timeout(1500); ck(t + ': the length becomes 10 minutes', g.input_value('#dur') == '600', g.inner_text('#lenNote'))
    g.select_option('#theme', 'letting_go_river'); g.wait_for_timeout(1500); ck('back to a theme scene: the length goes back', g.input_value('#dur') in ('120', '180'), g.input_value('#dur'))
    r = g.evaluate('''() => { const d = __dev; d.stop(); d.renderer.setPixelRatio(1); d.renderer.setSize(240, 180, false); const G = d.renderer.getContext(), shot = (id, t, c, yaw) => { d.seek(id, t, 600, c, { t: 50, yaw }); const a = new Uint8Array(240 * 180 * 4); G.readPixels(0, 0, 240, 180, G.RGBA, G.UNSIGNED_BYTE, a); return a; }, o = [];
      for (const id of ['practice_a', 'practice_c', 'practice_k', 'practice_l', 'practice_b', 'practice_f', 'practice_i']) { let n = 0; shot(id, 5, 'control', 0); for (const [t, y] of [[30, 0], [250, 1.2], [420, -1.2], [590, 3.1]]) { const a = shot(id, t, 'mindfulness', y), b = shot(id, t, 'control', y); for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) n++; }
        const m = d.THEME_MODS[id]; o.push([id, n, ['mindfulness', 'control'].map(c => { const P = m.plan[c], L = m.lines[c]; let ok = P.length === L.length && P[0] > 0 && P[P.length - 1] < 1, min = 9, gap = 0; P.forEach((f, i) => { const e = i + 1 < P.length ? P[i + 1] : 1, s = (e - f) * 600; min = Math.min(min, s / L[i].split(' ').length); gap = Math.max(gap, s); if (e <= f) ok = false; }); return [ok, +min.toFixed(2), +gap.toFixed(0)]; })]); } return o; }''')
    for t, n, c in r:
        own = t[-1] in 'bfi'; ck(t + (': the pictures differ (board)' if own else ': the same picture in both conditions'), (n > 0) == own, f'{n} values differ'); ck(t + ': captions in order, time to read each', all(x[0] and x[1] > 0.38 for x in c), str(c))
    r = g.evaluate('''async () => { const d = __dev, M = await import('./themes/planning_board.js'), G = d.renderer.getContext(), o = [], EV = [['l', 0.17, 6], ['b', 0.41, 12], ['c', 0.65, 6], ['r', 0.79, 6]].map(e => [e[1] * 600, e[1] * 600 + e[2]]);
      const shot = (id, t, c, yaw) => { d.seek(id, t, 600, c, { t: 50, yaw }); const a = new Uint8Array(240 * 180 * 4); G.readPixels(0, 0, 240, 180, G.RGBA, G.UNSIGNED_BYTE, a); return a; }, diff = (a, b) => { let n = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) n++; return n; };
      for (const k of ['B', 'F', 'I']) { const id = 'practice_' + k.toLowerCase(), m = d.THEME_MODS[id], L = m.lines.control, P = M.PICTURES[k], plan = M.schedule(k, m.plan.control.map(f => f * 600), 600, EV);
        const text = L.join(' ').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/ +/g, ' '), odd = new Set(), cv = document.createElement('canvas'); cv.width = 1280; cv.height = 640; const g = cv.getContext('2d'), ft = g.fillText.bind(g); let out = 0;
        const W = []; g.fillText = (s, x, y) => { W.push(s); const w = g.measureText(s).width, l = g.textAlign === 'left' ? x : g.textAlign === 'right' ? x - w : x - w / 2; if (l < 4 || l + w > 1276 || y < 20 || y > 625) out++; ft(s, x, y); }; for (const q of P) { g.save(); q[1](g); g.restore(); }
        for (const s of W) for (const w of s.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').trim().split(' ')) if (w && !/^[0-9]+$/.test(w) && !text.includes(w) && !['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].includes(w)) odd.add(w);
        let away = 0; for (const [t, y] of [[200, 3.1], [430, 2.4]]) away += diff(shot(id, t, 'mindfulness', y), shot(id, t, 'control', y)); const a = shot(id, 300, 'control', 0); shot(id, 40, 'control', 0); const again = diff(a, shot(id, 300, 'control', 0));
        const T0 = plan.map(p => p.t), gaps = T0.slice(1).map((t, i) => t - T0[i]); o.push([id, { pictures: P.length, used: plan.length, order: gaps.every(x => x > 1.1), shortest: +Math.min(...gaps).toFixed(1), clash: plan.filter((p, i) => i && EV.some(e => p.t > e[0] - 1 && p.t < e[1])).length, odd: [...odd], out, away, again, late: +Math.max(...plan.map(p => p.t - m.plan.control[P[p.n][0]] * 600 - 0)).toFixed(1) }]); } return o; }''')
    for t, c in r: ck(t + ': board in order, not while an event is on, only words of the script, nothing cut off', c['order'] and not c['clash'] and not c['odd'] and not c['out'], str(c)); ck(t + ': the rest of the room is the same, the same second gives the same board', c['away'] == 0 and c['again'] == 0)
    for k, n in (('b', 'P02'), ('f', 'P06'), ('i', 'P09')):   # with the times of the released recording
        d = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'cues', f'cues_practice_{k}_SOMA-C-{n}.json'), encoding='utf-8'))
        c = g.evaluate('''async ([k, T, D]) => { const M = await import('./themes/planning_board.js'), EV = [[0.17, 6], [0.41, 12], [0.65, 6], [0.79, 6]].map(e => [e[0] * D, e[0] * D + e[1]]), P = M.PICTURES[k], q = M.schedule(k, T, D, EV), t = q.map(x => x.t);
          return { pictures: P.length, used: q.length, shortest: +Math.min(...t.slice(1).map((x, i) => x - t[i])).toFixed(1), clash: q.filter((p, i) => i && EV.some(e => p.t > e[0] - 1 && p.t < e[1])).length, early: q.filter((p, i) => i && p.t < T[P[p.n][0]] - 0.01).length, late: +Math.max(...q.map(p => p.t - T[P[p.n][0]])).toFixed(1) }; }''', [k.upper(), [x['t'] for x in d['cues']], d['recording']['durationS']])
        ck(f'practice_{k}: with the recording {d["script"]}, the board keeps to the voice', c['shortest'] > 1.1 and not c['clash'] and not c['early'] and c['late'] < 14 and c['used'] >= c['pictures'] - 2, str(c))
    ck('no page errors', not err, str(err)); b.close()
sys.exit(1 if bad else 0)
