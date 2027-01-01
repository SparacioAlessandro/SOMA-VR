// Packs the cue sheets of tools/cues into source/cues_library.js, so that the page can play the released SOMA recordings with one tick.
//   node tools/cues/make/library.mjs      (run it again after changing a cue sheet)
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
const out = {}; for (const f of readdirSync('tools/cues').filter(x => /^cues_.*\.json$/.test(x)).sort()) { const d = JSON.parse(readFileSync('tools/cues/' + f, 'utf8')); ((out[d.theme] ||= {})[d.condition]) = d; }
for (const [t, c] of Object.entries(out)) if (!c.mindfulness || !c.control) throw new Error(t + ' lacks a condition');
writeFileSync('source/cues_library.js', '// Made by tools/cues/make/library.mjs from tools/cues. Do not edit by hand.\nexport const LIBRARY_CUES = JSON.parse(' + JSON.stringify(JSON.stringify(out)) + ');\n'); console.log(Object.keys(out).join(', '));
