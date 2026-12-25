# tools/analyse/combine.py on damaged and mixed folders:   python3 tools/test/combine_test.py <folder with a few real session files>
import sys, os, json, csv, copy, glob, shutil, subprocess, tempfile
SRC = sys.argv[1]; HERE = os.path.dirname(os.path.abspath(__file__)); TOOL = os.path.join(HERE, '..', 'analyse', 'combine.py'); bad = 0
def t(n, ok, note=''):
    global bad; bad += not ok; print('PASS' if ok else 'FAIL', n, note)
run = lambda *a: subprocess.run([sys.executable, TOOL, *a], capture_output=True, text=True)
rows = lambda d, f='sessions.csv': list(csv.DictReader(open(os.path.join(d, f), encoding='utf-8')))
W = tempfile.mkdtemp(); I, O = os.path.join(W, 'in'), os.path.join(W, 'out'); shutil.copytree(SRC, I); J = sorted(glob.glob(I + '/*.json')); n0 = len(J); base = [json.load(open(j)) for j in J]
r = run(I, O); A = rows(O); t('reads every session', r.returncode == 0 and len(A) == n0, r.stdout.strip() + r.stderr[-200:])
t('values are copied exactly', all(float(a['head_rotation_deg_per_min']) == b['measures']['headRotationDegPerMin'] and a['primary_oriented'] == str(b['primaryOrienting']['oriented']) for a, b in zip(A, sorted(base, key=lambda d: d['meta']['startedAt']))))
key = {k['code']: k['condition'] for k in rows(O, 'condition_key.csv')}; t('the codes match the key', all(key[a['condition']] == b['meta']['condition'] for a, b in zip(A, sorted(base, key=lambda d: d['meta']['startedAt']))))
text = ''.join(open(os.path.join(O, f)).read().lower() for f in ('sessions.csv', 'events.csv', 'samples.csv', 'report.md')); t('nothing outside the key names a condition', not any(w in text for w in ('mindful', 'control', 'letting go', 'orientation', 'calibration', 'soma-m', 'soma-c')))
t('all samples are there', len(rows(O, 'samples.csv')) == sum(b['measures']['samples'] for b in base)); t('six events per finished session', all(sum(e['session'] == a['session'] for e in rows(O, 'events.csv')) == 6 for a in A if a['completed'] == '1'))
run(I, O); t('the codes stay the same when run again', rows(O) == A)
def add(name, change, csv_from=None):
    d = copy.deepcopy(base[0]); change(d); json.dump(d, open(os.path.join(I, name + '.json'), 'w')); c = J[0][:-5] + '.csv'
    if csv_from == 'same': shutil.copy(c, os.path.join(I, name + '.csv'))
    if csv_from == 'short': open(os.path.join(I, name + '.csv'), 'w').writelines(open(c).readlines()[:-5])
    if csv_from == 'damaged': open(os.path.join(I, name + '.csv'), 'w').write('t_s,yaw_deg\n1,x\n')
def m(**k): return lambda d: d['meta'].update(k)
open(os.path.join(I, 'broken.json'), 'w').write('{"meta": '); open(os.path.join(I, 'other.json'), 'w').write('{"a": 1}'); open(os.path.join(I, 'list.json'), 'w').write('[1]')
add('copy', lambda d: None, 'same'); add('conflict', lambda d: d['measures'].update(headTurns=99), 'same'); add('nocsv', m(participant='N1', startedAt='2027-01-01T00:00:01Z')); add('short', m(participant='N2', startedAt='2027-01-01T00:00:02Z'), 'short'); add('damaged', m(participant='N3', startedAt='2027-01-01T00:00:03Z'), 'damaged')
add('again', m(startedAt='2027-01-02T00:00:00Z'), 'same'); add('old', lambda d: (m(participant='N4', startedAt='2027-01-01T00:00:04Z', version='0.16')(d), d['meta'].pop('ratings', None), d.pop('provisional', None)), 'same')
add('headset', m(participant='N5', startedAt='2027-01-01T00:00:05Z', mode='headset', researchMode=True, assignment='random, hidden during the session', narration='uploaded audio: a.mp3', headsetInterruptions=[{'from': 1, 'to': 2}]), 'same'); add('odd', lambda d: (m(participant='N6', startedAt='2027-01-01T00:00:06Z')(d), d['meta']['ratings']['items'].update(pleasant=70)), 'same'); add('nocond', m(condition='other', participant='N7'))
r = run(I, O); B = {b['participant'] + '/' + b['session_no']: b for b in rows(O)}; rep = open(os.path.join(O, 'report.md')).read(); f = lambda k: B[k]['flags']
t('damaged and foreign files are named, not fatal', r.returncode == 0 and all(x in rep for x in ('broken.json', 'other.json', 'list.json', 'nocond.json', 'damaged.csv')), r.stderr[-300:])
t('a copy is left out, a conflicting file is reported', 'copy.json' in rep and 'DIFFERS' in rep and len(B) == n0 + 7, str(len(B)))
p0 = base[0]['meta']['participant']; t('a second visit is numbered and reported', f'{p0}/2' in B and '2 times' in rep)
t('missing, short and damaged sample files are flagged', 'no sample file' in f('N1/1') and 'summary says' in f('N2/1') and 'no sample file' in f('N3/1')); t('older versions can be read; mixing is reported', B['N4/1']['ratings_status'] == 'not asked' and B['N4/1']['prov_oriented'] == '' and 'Different versions' in rep)
t('a proper headset session is only flagged for its interruption and data quality', 'interruption' in f('N5/1') and 'screen' not in f('N5/1') and 'research' not in f('N5/1') and 'chosen' not in f('N5/1'), f('N5/1')); t('an impossible answer is flagged and not used', 'outside 0 to 10' in f('N6/1') and B['N6/1']['rate_pleasant'] == '')
U = os.path.join(W, 'open'); run(I, U, '--unblind'); t('--unblind writes the names and says so', {x['condition'] for x in rows(U)} <= {'mindfulness', 'control'} and 'named in these files' in open(U + '/report.md').read())
E2 = os.path.join(W, 'empty'); os.makedirs(E2); t('an empty folder ends with a message', run(E2, O).returncode != 0 and 'No SOMA-VR' in run(E2, O).stderr); shutil.rmtree(W); print('ALL PASSED' if not bad else f'{bad} FAILED'); sys.exit(bool(bad))
