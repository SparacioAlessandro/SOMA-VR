// Provisional measures, kept apart from the original ones (analyse() in index.html is not changed and does not use this file).
// Pure functions without graphics, tested by tools/test/measures.mjs.
//
// The original measures treat the time between two head samples as observed, whatever its length. Here a recording is first
// cut into continuous segments, and nothing is said about the time between them.
export const RULES = Object.freeze({
  maxGapS: 0.5,            // samples come every 0.1 s; a longer silence, or a headset interruption, ends a segment
  onsetToleranceS: 0.3,    // the head must have been recorded this close to the onset of an event
  minCoveragePct: 95,      // "did not orient" needs at least this much of the window observed
  orientDeg: 30,           // the angle of the original scoring
  alignedDeg: 15,          // head kept on a moving stimulus
  movedDeg: 10,            // smallest movement of the participant towards the stimulus that counts as such
  followGain: 0.5,         // share of the stimulus's movement that the head has to make to count as following
  eventLateS: 2,           // an event or line that is overdue by more than this is not presented any more
  substantialS: 5,         // an interruption of this length, or a stimulus that was not presented, marks a session as affected
});
// Decided by the investigator on 23 December 2026: orienting is scored from the sources that stay where they are. The butterfly
// moves to the head by itself and is kept as an exploratory measure. The rule for each event is the original one (within 30
// degrees in the window, more than 30 at the onset).
export const PRIMARY_ORIENTING = Object.freeze({ sources: ['bird_left', 'chimes', 'bird_right'], exploratory: ['butterfly'], decided: '2026-12-23' });
export function primaryOrienting(events) {
  const L = events.filter(e => PRIMARY_ORIENTING.sources.includes(e.id)), el = L.filter(e => e.eligible), ok = el.filter(e => e.quality === 'complete');
  return { sources: PRIMARY_ORIENTING.sources, decided: PRIMARY_ORIENTING.decided, presented: L.length, oriented: el.filter(e => e.oriented).length, eligible: el.length, orientedInCompleteWindows: ok.filter(e => e.oriented).length, eligibleCompleteWindows: ok.length };
}
const D = Math.PI / 180, clamp = x => Math.min(1, Math.max(-1, x));
export const dirOf = (yaw, pitch) => { const c = Math.cos(pitch * D); return [Math.sin(yaw * D) * c, Math.sin(pitch * D), -Math.cos(yaw * D) * c]; };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const angle = (a, b) => Math.acos(clamp(dot(a, b) / Math.hypot(...a) / Math.hypot(...b))) / D;
const mid = (a, b) => { const m = [a[0] + b[0], a[1] + b[1], a[2] + b[2]], l = Math.hypot(...m) || 1; return m.map(x => x / l); };
const wrap = a => ((a + 180) % 360 + 360) % 360 - 180;

/* ---------- What may still be presented ---------- */
// items: [{ t }] sorted by time, next: index of the first one not handled yet. Returns what to do at session time st:
// present: the one item to present now (or null); missed: indices that are overdue; next: the new index.
// After the end of the session nothing is presented and everything left over is missed.
export function due(items, next, st, dur, late = RULES.eventLateS) {
  const missed = []; let present = null;
  if (st >= dur) { for (let i = next; i < items.length; i++) missed.push(i); return { present, missed, next: items.length }; }
  while (next < items.length && st >= items[next].t) { if (present != null) missed.push(present); present = null; if (st - items[next].t <= late) present = next; else missed.push(next); next++; }
  return { present, missed, next };
}
// complete / affected / stopped; `complete` in the old sense stays in meta.completed
export function completion({ completed, plannedS, breaks = [], frameGaps = [], missedEvents = [], missedLines = [] }) {
  if (!completed) return { status: 'stopped early', reasons: [] };
  const len = b => Math.max(0, (b.to ?? plannedS) - b.from), reasons = [];
  const off = breaks.reduce((a, b) => a + len(b), 0), hold = frameGaps.reduce((a, b) => Math.max(a, len(b)), 0);
  if (off >= RULES.substantialS) reasons.push(`headset off or menu open for ${off.toFixed(1)} s`);
  if (hold >= RULES.substantialS) reasons.push(`the picture stood still for ${hold.toFixed(1)} s`);
  if (missedEvents.length) reasons.push('events not presented: ' + missedEvents.join(', '));
  if (missedLines.length) reasons.push('narration lines not presented: ' + missedLines.join(', '));
  return { status: reasons.length ? 'completed, affected by interruption' : 'completed', reasons };
}

/* ---------- Continuous segments ---------- */
export function segmentsOf(samples, breaks = []) {
  const off = t => breaks.some(b => t >= b.from && (b.to == null || t <= b.to)), cut = (a, b) => breaks.some(x => x.from < b && (x.to == null || x.to > a)), out = []; let cur = null;
  for (const r of samples) {
    if (off(r.t)) { cur = null; continue; }
    if (cur && r.t - cur[cur.length - 1].t <= RULES.maxGapS + 1e-9 && !cut(cur[cur.length - 1].t, r.t)) cur.push(r); else out.push(cur = [r]);
  }
  return out;
}
export function adjusted(run) {
  const segs = segmentsOf(run.samples, run.meta.headsetInterruptions || []), planned = run.meta.plannedDurationS || 0, dwell = new Array(12).fill(0);
  let rot = 0, turns = 0, offT = 0, use = 0, longest = 0;
  for (const s of segs) {
    let inT = false, acc = 0; const L = s[s.length - 1].t - s[0].t; use += L; longest = Math.max(longest, L);
    for (let i = 1; i < s.length; i++) {
      const dt = Math.max(1e-3, s[i].t - s[i - 1].t), a = angle(dirOf(s[i - 1].yaw, s[i - 1].pitch), dirOf(s[i].yaw, s[i].pitch)), v = a / dt; rot += a;
      if (!inT) { if (v > 40) { inT = true; acc = a; } } else { acc += a; if (v < 20) { if (acc >= 15) turns++; inT = false; } }
      dwell[Math.floor((wrap(s[i].yaw) + 180) / 30) % 12] += dt; if (Math.abs(wrap(s[i].yaw)) > 60) offT += dt;
    }
    if (inT && acc >= 15) turns++;
  }
  const per = x => use >= 1 ? x / (use / 60) : null;
  return { usableS: use, usablePct: planned ? Math.min(100, 100 * use / planned) : null, segments: segs.length, longestSegmentS: longest, headRotationDeg: rot, headRotationDegPerMin: per(rot),
    headTurns: turns, headTurnsPerMin: per(turns), sectorsExplored: dwell.filter(d => d >= 1).length, sectorDwellS: dwell, offAxisPct: use > 0 ? 100 * offT / use : null };
}

/* ---------- One event ---------- */
// def: { id, win }, src(dt): unit vector towards the stimulus dt seconds after its onset
export function eventMeasures(run, onset, def, src) {
  const breaks = run.meta.headsetInterruptions || [], end = onset + def.win, segs = segmentsOf(run.samples, breaks).map(s => s.filter(r => r.t >= onset - 1e-9 && r.t <= end + 1e-9)).filter(s => s.length);
  const limit = Math.min(end, run.meta.actualDurationS ?? end, run.meta.plannedDurationS ?? end), all = segs.flat(), at = r => angle(dirOf(r.yaw, r.pitch), src(r.t - onset));
  const o = { id: def.id, onsetS: onset, windowS: def.win, onsetReliable: false, coveragePct: 0, angleAtOnsetDeg: null, response: 'not observed', latencyS: null, reason: '' };
  let seen = 0; for (const s of segs) seen += s[s.length - 1].t - s[0].t; if (all.length) { if (all[0].t - onset <= 0.15) seen += all[0].t - onset; const l = all[all.length - 1].t; if (limit - l <= 0.15 && limit > l) seen += limit - l; }
  o.coveragePct = Math.min(100, 100 * seen / def.win); if (!all.length) { o.reason = 'no head samples in the window'; return o; }
  o.onsetReliable = all[0].t - onset <= RULES.onsetToleranceS && !breaks.some(b => b.from <= onset && (b.to == null || b.to > onset));
  if (o.onsetReliable) o.angleAtOnsetDeg = at(all[0]);
  const hit = segs[0].find(r => at(r) <= RULES.orientDeg), later = segs.slice(1).flat().find(r => at(r) <= RULES.orientDeg);
  if (!o.onsetReliable) { o.response = 'cannot tell'; o.reason = 'head direction at the onset is unknown'; }
  else if (o.angleAtOnsetDeg <= RULES.orientDeg) o.response = 'already within 30 degrees';
  else if (hit) { o.response = 'oriented'; o.latencyS = hit.t - onset; }
  else if (later) { o.response = 'cannot tell'; o.reason = 'within 30 degrees only after a stretch without data'; }
  else if (o.coveragePct >= RULES.minCoveragePct && segs.length === 1) o.response = 'not oriented';
  else { o.response = 'cannot tell'; o.reason = 'part of the window was not observed'; }
  return o;
}
// Who moved? Every change of the angle between head and stimulus is split into the part made by the head (stimulus held
// still) and the part made by the stimulus (head held still). Exploratory.
export function pursuit(run, onset, def, src) {
  const segs = segmentsOf(run.samples, run.meta.headsetInterruptions || []).map(s => s.filter(r => r.t >= onset - 1e-9 && r.t <= onset + def.win + 1e-9)).filter(s => s.length > 1);
  const o = { id: def.id, observedS: 0, byHeadDeg: 0, byStimulusDeg: 0, entry: 'not observed', entryS: null, headPathDeg: 0, followGain: null, following: null, alignedS: 0, longestAlignedS: 0, alignedIfStillS: 0, movedAway: null };
  if (!segs.length) return o; const h0 = dirOf(segs[0][0].yaw, segs[0][0].pitch); let entered = angle(h0, src(segs[0][0].t - onset)) <= RULES.orientDeg, hs = 0, ss = 0, caught = false, run15 = 0, eH = 0, eS = 0; o.entry = entered ? 'within 30 degrees from the start' : 'never within 30 degrees';
  segs.forEach((s, k) => { run15 = 0; for (let i = 1; i < s.length; i++) {
    const a = s[i - 1], b = s[i], dt = b.t - a.t, ha = dirOf(a.yaw, a.pitch), hb = dirOf(b.yaw, b.pitch), sa = src(a.t - onset), sb = src(b.t - onset), sm = mid(sa, sb), hm = mid(ha, hb);
    const dh = angle(hb, sm) - angle(ha, sm), dsn = angle(hm, sb) - angle(hm, sa); o.byHeadDeg -= dh; o.byStimulusDeg -= dsn; o.headPathDeg += angle(ha, hb); o.observedS += dt;
    const vh = [hb[0] - ha[0], hb[1] - ha[1], hb[2] - ha[2]], vs = [sb[0] - sa[0], sb[1] - sa[1], sb[2] - sa[2]], now = angle(hb, sb);
    if (now <= RULES.alignedDeg) caught = true;   // following can only start once the head is on it: the turn towards it is not following
    if (caught && now <= RULES.orientDeg && angle(ha, sa) <= RULES.orientDeg) { hs += dot(vh, vs); ss += dot(vs, vs); }
    if (!entered) { eH -= dh; eS -= dsn; if (now <= RULES.orientDeg) { entered = true; if (k > 0) o.entry = 'entered during or after a stretch without data'; else { o.entryS = b.t - onset; o.entry = eH < RULES.movedDeg && eH <= eS ? 'passive: the stimulus came to the head' : eH > eS ? 'active: the head turned to the stimulus' : 'both moved'; } } }
    if (now <= RULES.alignedDeg) { o.alignedS += dt; run15 += dt; o.longestAlignedS = Math.max(o.longestAlignedS, run15); } else run15 = 0;
    if (angle(h0, sb) <= RULES.alignedDeg) o.alignedIfStillS += dt;
  } });
  o.following = false; if (ss > 1e-6) { o.followGain = hs / ss; o.following = o.followGain >= RULES.followGain && o.headPathDeg >= RULES.movedDeg; }
  o.movedAway = o.byHeadDeg <= -RULES.movedDeg; return o;
}
// The whole provisional block. events: [{ id, t }] presented, defs: { id: { id, win, spatial, moving } }, srcOf(def) -> dt => vector
export function provisional(run, defs, srcOf, original) {
  const sp = Object.values(defs).filter(d => d.spatial), E = sp.map(d => { const e = run.events.find(x => x.id === d.id); return e ? eventMeasures(run, e.t, d, srcOf(d)) : { id: d.id, onsetS: null, windowS: d.win, onsetReliable: false, coveragePct: 0, angleAtOnsetDeg: null, response: 'not presented', latencyS: null, reason: (run.meta.missedEvents || []).includes(d.id) ? 'overdue after an interruption' : 'the session ended before it' }; });
  const PM = Object.fromEntries(sp.filter(d => d.moving).map(d => { const e = run.events.find(x => x.id === d.id); return e ? [d.id, pursuit(run, e.t, d, srcOf(d))] : null; }).filter(Boolean));
  for (const e of E) if (PM[e.id] && e.response === 'oriented' && PM[e.id].entry.startsWith('passive')) { e.response = 'passive entry'; e.latencyS = null; e.reason = 'the stimulus moved into the 30 degrees; the head did not turn to it'; }
  const sum = L => ({ oriented: L.filter(e => e.response === 'oriented').length, notOriented: L.filter(e => e.response === 'not oriented').length, passiveEntry: L.filter(e => e.response === 'passive entry').length, alreadyWithin30: L.filter(e => e.response.startsWith('already')).length, cannotTell: L.filter(e => ['cannot tell', 'not observed'].includes(e.response)).length, notPresented: L.filter(e => e.response === 'not presented').length });
  const orig = L => ({ oriented: L.filter(e => e.eligible && e.oriented).length, eligible: L.filter(e => e.eligible).length }), moving = id => !!defs[id].moving, O = (original || []).filter(e => e.spatial);
  const mv = Object.values(PM);
  return { status: 'PROVISIONAL. Not outcomes. Rules to be fixed before preregistration.', rules: { ...RULES }, head: adjusted(run), events: E,
    orienting: { withButterfly: sum(E), withoutButterfly: sum(E.filter(e => !moving(e.id))), originalRuleWithButterfly: orig(O), originalRuleWithoutButterfly: orig(O.filter(e => !moving(e.id))) }, movingStimuli: mv };
}
