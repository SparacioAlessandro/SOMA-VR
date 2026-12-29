# Practice scripts for the practice scenes, taken word for word from the released PDFs: python3 make_lines.py <pdf folder> > source/themes/practice_lines.js
import re, subprocess, sys, json
PAIRS = {'A': 1, 'B': 2, 'C': 3, 'F': 6, 'I': 9, 'K': 11, 'L': 12}; out = {}
for k, n in PAIRS.items():
    out[k] = {}
    for arm, c in (('mindfulness', 'M'), ('control', 'C')):
        t = subprocess.run(['pdftotext', '-layout', f'{sys.argv[1]}/SOMA-{c}-P{n:02d}.pdf', '-'], capture_output=True, text=True).stdout
        t = re.sub(r'\n\s*\d+\s*\n', '\n', t.replace('\f', '\n')); t = t[t.index('[Practice]') + 10:t.index('Footer:')]; t = re.sub(r'\s+', ' ', t)
        L = []; pending = 0
        for part in re.split(r'(\[[^\]]*\](?:\s*\([^)]*\))?)', t):
            if part.startswith('['):
                m = re.search(r'(\d+)\s*s\b', part)
                if L and m: L[-1][1] += int(m.group(1))
                continue
            for s in re.split(r'(?<=[.?!])\s+(?=[A-Z“"])', part.strip()):
                if s.strip(): L.append([s.strip(), 0])
        out[k][arm] = L
print('// Full practice scripts of seven SOMA pairs (version 1.0, March 2026), word for word from the released PDFs: [sentence, seconds of silence after it].\n// SOMA scripts: CC BY-NC-SA 4.0. Written by tools/practice/make_lines.py; do not edit by hand.\nexport const PRACTICE = ' + json.dumps(out, ensure_ascii=False, indent=1).replace('[\n     ', '[').replace(',\n     ', ', ').replace('\n    ]', ']') + ';')
