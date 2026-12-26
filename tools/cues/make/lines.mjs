import fs from 'fs'; const out={};
for (const f of ['letting_go','letting_go_river','patience_seed','gentleness_figure','gentleness_hands','acceptance_stone']) {
  const m = await import('file:///tmp/dev19n/source/themes/'+f+'.js').catch(e=>null);
  let L, S; if (m) { const d = m.default || m; L = d.lines || m.lines; S = d.scriptIds || m.scriptIds; for (const k in m) { if (m[k] && m[k].lines && m[k].scriptIds) { L = m[k].lines; S = m[k].scriptIds; } } }
  out[f] = L ? { lines: L, scriptIds: S } : String(m);
}
fs.writeFileSync('/tmp/cue/lines.json', JSON.stringify(out,null,1)); console.log(Object.entries(out).map(([k,v])=>k+' '+(v.lines?v.lines.mindfulness.length+'/'+v.lines.control.length:'none')).join('\n'));
