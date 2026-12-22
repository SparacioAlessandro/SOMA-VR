(() => { const res = {};
 const sig = (id) => { let s = 0; __dev.themeInst[id].group.traverseVisible(o => { if (o.isMesh || o.isBone || o.isGroup) { o.updateMatrixWorld(true); const e = o.matrixWorld.elements; for (let i = 0; i < 16; i += 5) s += e[i] * (i + 1) + e[12] * 3 + e[13] * 7 + e[14] * 11; } }); return s; };
 for (const id of ['letting_go', 'gentleness_hands', 'gentleness_figure', 'letting_go_river', 'patience_seed', 'acceptance_stone']) for (const dur of [45, 120, 720]) for (const cond of ['mindfulness', 'control']) {
   const ts = []; for (let f = 0; f <= 1.0001; f += 0.05) ts.push(+(f * dur).toFixed(3));
   const fwd = ts.map(t => { __dev.seek(id, t, dur, cond); return sig(id); });
   const back = ts.slice().reverse().map(t => { __dev.seek(id, t, dur, cond); return sig(id); }).reverse();
   let m = 0; ts.forEach((t, i) => m = Math.max(m, Math.abs(fwd[i] - back[i])));
   res[`${id}/${dur}/${cond}`] = { maxDiff: +m.toExponential(1), finite: fwd.every(isFinite) };
 }
 // the hidden garden and old themes still work after switching
 for (const id of ['letting_go', 'gentleness_hands', 'opening', 'letting_go_river']) __dev.seek(id, 60, 120, 'control');
 return res; })()
