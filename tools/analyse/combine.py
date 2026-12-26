#!/usr/bin/env python3
"""Puts the files of many SOMA-VR sessions into tables and checks them. Python 3.9+, no other packages, nothing leaves the computer.

    python3 tools/analyse/combine.py <folder with the downloaded files> <output folder> [--unblind]

sessions.csv   one row per session: settings, quality, original measures, primary orienting, provisional measures, answers
events.csv     one row per session and event, original and provisional scoring side by side
samples.csv    all head samples (only sessions whose sample file is there)
report.md      what was read, what needs a look, and pooled descriptives (M and SD over all sessions)
condition_key.csv   which code stands for which condition: a separate file, so that quality can be judged before anyone opens it

The condition is replaced by the codes X and Y, drawn at random once per output folder, and everything that names it (theme, script,
narration) is left out of the other files. --unblind writes the names instead. No session is ever dropped: problems are listed in the
column `flags`, and the exclusion rules are the investigator's, to be fixed before the data are seen. Nothing is tested here."""
import csv, json, os, random, statistics as st, sys
from collections import Counter, defaultdict
RATINGS = ['discomfort', 'tension', 'pleasant', 'unease', 'effort', 'clear', 'presence', 'sensible']
SCENE = {'letting_go': 'mountain', 'letting_go_river': 'river', 'patience_seed': 'garden', 'gentleness_figure': 'bench', 'gentleness_hands': 'own hands', 'acceptance_stone': 'veranda', 'opening': 'opening'}
MIN_RECORDED, CARE = 95.0, 5

def get(d, *path, default=None):
    for p in path:
        if not isinstance(d, dict) or p not in d: return default
        d = d[p]
    return default if d is None else d

def read(folder):
    """(sessions, problems): every summary file in the folder and below, with its sample file if there is one"""
    out, bad = [], []
    for root, _, files in os.walk(folder):
        for f in sorted(files):
            if not f.lower().endswith('.json'): continue
            p = os.path.join(root, f)
            try: d = json.load(open(p, encoding='utf-8-sig'))
            except (ValueError, OSError) as e: bad.append(f'{f}: cannot be read ({type(e).__name__})'); continue
            if not (isinstance(d, dict) and 'meta' in d and 'measures' in d and 'participant' in d['meta']): bad.append(f'{f}: not a SOMA-VR summary, left out'); continue
            if d['meta'].get('condition') not in ('mindfulness', 'control'): bad.append(f'{f}: no known condition, left out'); continue
            q = p[:-5] + '.csv'; rows = None
            if os.path.exists(q):
                try: rows = [(float(r['t_s']), float(r['yaw_deg']), float(r['pitch_deg'])) for r in csv.DictReader(open(q, encoding='utf-8-sig'))]
                except (ValueError, KeyError, TypeError): bad.append(f'{os.path.basename(q)}: damaged sample file, not used')
            out.append({'file': f, 'd': d, 'samples': rows})
    return out, bad

def scene(m):
    t = get(m, 'narrationTiming', 'theme')
    if t in SCENE: return SCENE[t]
    s = m.get('theme', '').lower()
    for w, n in (('river', 'river'), ('own hands', 'own hands'), ('bench', 'bench'), ('t03a', 'garden'), ('t04b', 'veranda'), ('t05a', 'mountain'), ('opening', 'opening')):
        if w in s: return n
    return 'unknown'

def flags(s):
    d, m, o = s['d'], s['d']['meta'], []
    add = lambda c, t: o.append(t) if c else None
    add(not m.get('completed'), 'not completed'); add(m.get('recoveredFromBrowser'), 'recovered after the page closed'); add(m.get('diagnosticMode'), 'diagnostic session')
    add(m.get('mode') != 'headset', 'on a screen, not in a headset'); add(get(m, 'headsetInterruptions', default=[]), f"{len(get(m, 'headsetInterruptions', default=[]))} headset interruption(s)")
    rec = get(d, 'dataQuality', 'recordedTimePct'); add(rec is None or rec < MIN_RECORDED, f'head recorded for {rec}% of the time'); add(m.get('missedEvents'), 'event(s) missed'); add(m.get('missedLines'), 'caption line(s) missed')
    add('uploaded audio' not in m.get('narration', ''), 'no recording: captions or browser voice'); add(not m.get('researchMode'), 'research mode off')
    add(m.get('assignment', '').startswith('chosen'), 'condition chosen, not drawn at random')
    if s['samples'] is None: o.append('no sample file')
    else:
        t = [r[0] for r in s['samples']]; add(len(t) != get(d, 'measures', 'samples'), f"sample file has {len(t)} rows, summary says {get(d, 'measures', 'samples')}"); add(any(b <= a for a, b in zip(t, t[1:])), 'samples out of order')
    r = get(m, 'ratings', 'items', default={}); wrong = [k for k, v in r.items() if v is not None and not (isinstance(v, (int, float)) and 0 <= v <= 10)]; add(wrong, 'answer outside 0 to 10: ' + ', '.join(wrong)); s['wrong'] = wrong
    add('discomfort' not in wrong and (r.get('discomfort') or 0) >= CARE, f"discomfort {r.get('discomfort')} of 10")
    return o

def main(a):
    unblind = '--unblind' in a; a = [x for x in a if x != '--unblind']
    if len(a) != 2: sys.exit(__doc__)
    src, dst = a
    if not os.path.isdir(src): sys.exit(f'No such folder: {src}')
    S, bad = read(src)
    if not S: sys.exit('No SOMA-VR summary files found.' + ''.join('\n  ' + b for b in bad))
    os.makedirs(dst, exist_ok=True); keyf = os.path.join(dst, 'condition_key.csv')
    if os.path.exists(keyf): key = {r['condition']: r['code'] for r in csv.DictReader(open(keyf))}   # the same codes when more sessions are added
    else:
        c = ['X', 'Y']; random.SystemRandom().shuffle(c); key = dict(zip(('mindfulness', 'control'), c))
        with open(keyf, 'w', newline='') as f: w = csv.writer(f); w.writerow(['condition', 'code']); w.writerows(key.items())
        try: os.chmod(keyf, 0o600)
        except OSError: pass
    show = (lambda c: c) if unblind else key.__getitem__
    seen, keep = {}, []
    for s in sorted(S, key=lambda s: (s['d']['meta'].get('startedAt', ''), s['file'])):
        m = s['d']['meta']; k = (m['participant'], m.get('startedAt'))
        if k in seen:
            same = seen[k]['d'] == s['d']; bad.append(f"{s['file']}: {'a second copy of' if same else 'DIFFERS from'} {seen[k]['file']} (same participant and start time), {'left out' if same else 'only the first is used'}"); continue
        seen[k] = s; keep.append(s)
    S = keep; rows, ev, order = [], [], Counter()
    for i, s in enumerate(S):
        d, m, q = s['d'], s['d']['meta'], s['d']['measures']; s['flags'] = flags(s); order[m['participant']] += 1; sid = f'S{i + 1:03d}'; pv = d.get('provisional', {}); r = get(m, 'ratings', default={})
        rows.append({'session': sid, 'participant': m['participant'], 'session_no': order[m['participant']], 'condition': show(m['condition']), 'scene': scene(m), 'started_at': m.get('startedAt'), 'mode': m.get('mode'), 'version': m.get('version'),
            'planned_s': m.get('plannedDurationS'), 'quiet_tail_s': m.get('quietTailS', 0), 'actual_s': m.get('actualDurationS'), 'completed': int(bool(m.get('completed'))), 'recorded_pct': get(d, 'dataQuality', 'recordedTimePct'), 'largest_gap_s': get(d, 'dataQuality', 'largestGapS'), 'windows_complete': get(d, 'dataQuality', 'windowsComplete'),
            'primary_oriented': get(d, 'primaryOrienting', 'oriented'), 'primary_eligible': get(d, 'primaryOrienting', 'eligible'), 'primary_oriented_complete': get(d, 'primaryOrienting', 'orientedInCompleteWindows'), 'primary_eligible_complete': get(d, 'primaryOrienting', 'eligibleCompleteWindows'),
            'head_rotation_deg_per_min': q.get('headRotationDegPerMin'), 'yaw_sd_deg': q.get('yawCircularSDDeg'), 'head_turns_per_min': q.get('headTurnsPerMin'), 'sectors_explored': q.get('sectorsExplored'), 'off_axis_pct': q.get('offAxisPct'),
            'prov_usable_pct': get(pv, 'head', 'usablePct'), 'prov_head_rotation_deg_per_min': get(pv, 'head', 'headRotationDegPerMin'), 'prov_oriented': get(pv, 'orienting', 'withoutButterfly', 'oriented'), 'prov_not_oriented': get(pv, 'orienting', 'withoutButterfly', 'notOriented'), 'prov_cannot_tell': get(pv, 'orienting', 'withoutButterfly', 'cannotTell'),
            'ratings_status': r.get('status', 'not asked'), **{'rate_' + k: None if k in s['wrong'] else get(r, 'items', k) for k in RATINGS}, 'flags': '; '.join(s['flags'])})
        pe = {e['id']: e for e in pv.get('events', [])}
        for e in d.get('events', []):
            p = pe.get(e['id'], {}); ev.append({'session': sid, 'participant': m['participant'], 'condition': show(m['condition']), 'scene': scene(m), 'event': e['id'], 'role': 'primary' if e['id'] in get(d, 'primaryOrienting', 'sources', default=[]) else 'exploratory' if e.get('spatial') else 'no place',
                'onset_s': e.get('onsetS'), 'angle_at_onset_deg': e.get('angleAtOnsetDeg'), 'min_angle_deg': e.get('minAngleDeg'), 'eligible': e.get('eligible'), 'oriented': e.get('oriented'), 'latency_s': e.get('latencyS'), 'quality': e.get('quality'), 'coverage_pct': e.get('coveragePct'), 'prov_response': p.get('response'), 'prov_latency_s': p.get('latencyS'), 'prov_reason': p.get('reason')})
    def write(name, R):
        with open(os.path.join(dst, name), 'w', newline='', encoding='utf-8') as f:
            w = csv.DictWriter(f, fieldnames=list(R[0])); w.writeheader(); w.writerows(R)
    write('sessions.csv', rows)
    if ev: write('events.csv', ev)
    with open(os.path.join(dst, 'samples.csv'), 'w', newline='') as f:
        w = csv.writer(f); w.writerow(['session', 't_s', 'yaw_deg', 'pitch_deg']); [w.writerow([r['session'], *x]) for r, s in zip(rows, S) for x in s['samples'] or []]
    # ---------- report ----------
    L = ['# SOMA-VR: what was read', '', f"{len(S)} sessions of {len(order)} participants. " + ('**Conditions are named in these files.**' if unblind else 'Conditions are coded X and Y; the key is in `condition_key.csv`. Open it only after the exclusions are final.'), '', '## Before you use the tables', '']
    note = [f'- {b}' for b in bad]
    mix = lambda k, what: Counter(str(r[k]) for r in rows).most_common() if len({r[k] for r in rows}) > 1 else None
    for k, what in (('version', 'versions of the page'), ('mode', 'displays'), ('planned_s', 'planned lengths'), ('quiet_tail_s', 'schedules of the sounds (quiet stretch or not)')):
        c = mix(k, what)
        if c: note.append(f'- **Different {what}:** ' + ', '.join(f'{v} ({n})' for v, n in c) + '. Do not pool them without a reason.')
    dup = defaultdict(list); [dup[(r['participant'], r['scene'])].append(r['session']) for r in rows]
    note += [f"- {p} saw the scene “{s}” {len(v)} times ({', '.join(v)})." for (p, s), v in dup.items() if len(v) > 1]
    L += note or ['Nothing across sessions.']; fl = [r for r in rows if r['flags']]
    L += ['', f'## Sessions that need a look ({len(fl)} of {len(rows)})', '', *([f"- **{r['session']}** ({r['participant']}, {r['scene']}): {r['flags']}" for r in fl] or ['None.'])]
    c = Counter(r['condition'] for r in rows); L += ['', '## Sessions per scene and condition', '', '| Scene | ' + ' | '.join(sorted(c)) + ' |', '|---|' + '---|' * len(c)] + [f'| {s} | ' + ' | '.join(str(sum(r['scene'] == s and r['condition'] == k for r in rows)) for k in sorted(c)) + ' |' for s in sorted({r['scene'] for r in rows})]
    L += ['', '## All sessions together', '', 'Both conditions pooled, nothing excluded. Descriptive only.', '', '| Measure | n | M | SD | Lowest | Highest |', '|---|---|---|---|---|---|']
    for k in ['recorded_pct', 'head_rotation_deg_per_min', 'yaw_sd_deg', 'head_turns_per_min', 'off_axis_pct', 'primary_oriented'] + ['rate_' + k for k in RATINGS]:
        v = [float(r[k]) for r in rows if r[k] is not None]
        if v: L.append(f"| {k} | {len(v)} | {st.mean(v):.2f} | {st.stdev(v):.2f} | {min(v):g} | {max(v):g} |" if len(v) > 1 else f'| {k} | 1 | {v[0]:g} | – | | |')
    L += ['', 'The answers (`rate_…`) come from draft questions, not from a validated scale. The provisional measures (`prov_…`) are not outcomes until their rules are fixed.']
    open(os.path.join(dst, 'report.md'), 'w', encoding='utf-8').write('\n'.join(L) + '\n')
    print(f"{len(S)} sessions, {len(fl)} need a look, {len(bad)} file note(s). See {os.path.join(dst, 'report.md')}")
if __name__ == '__main__': main(sys.argv[1:])
