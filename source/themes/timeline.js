// One clock for narration and movement.
//
// Every theme is choreographed once, in "base time": the seconds of a 120 s session in which each caption line starts at its
// planned place. A theme lists its ACTS: stretches of base time in which something happens, each tied to the line it belongs
// to. For a session of another length, or for a real recording with a cue sheet, this module works out when each act has to
// start so that it keeps its distance to its line. Acts always play at natural speed (never slower; faster only in sessions
// shorter than 120 s, or if the next act's line comes too soon). All the extra time goes into the still moments between them,
// where the scenes keep breathing, blinking and moving with the wind in real time.
//
//   tl.base(st)  session time (s) -> base time (0..120)
//   tl.at(f)     fraction of the 120 s base session -> session time (s)
//   tl.k         speed scale of the acts (1, or dur / 120 for short sessions)
export const BASE = 120;
// Planned start of each line as a fraction of the session (the caption rule of the page: 2% lead-in, 90% for the text)
export function lineFractions(lines) {
  const w = lines.map(l => l.split(/\s+/).length), total = w.reduce((a, b) => a + b, 0); let b = 0;
  return w.map(n => { const f = 0.02 + 0.9 * b / total; b += n; return f; });
}
// lines: the script; acts: [{ id, line (index), from, to }] in base seconds, in order; dur: session length;
// times: start of each line in session seconds (null = planned); starts: { act id: session second } overrides an act
export function makeTimeline({ lines, acts = [], dur, times = null, starts = null }) {
  const nom = lineFractions(lines).map(f => f * BASE), k = Math.min(1, dur / BASE);
  const real = nom.map((n, i) => times && Number.isFinite(times[i]) ? times[i] : n * dur / BASE);
  const pinned = !!(times || starts), K = [[0, 0]], out = [];
  let prevEnd = 0;
  acts.forEach((a, i) => {
    const wanted = starts && Number.isFinite(starts[a.id]) ? starts[a.id] : real[a.line] + (a.from - nom[a.line]) * k;
    let s = starts && Number.isFinite(starts[a.id]) ? starts[a.id] : real[a.line] + (a.from - nom[a.line]) * k;
    s = Math.max(a.from <= 0 ? 0 : 0.02, Math.min(s, dur - 0.05));
    const prev = K[K.length - 1];
    if (s < prevEnd + 0.02) {            // the next line comes before the act is over: the act before plays a little faster
      const p = out[i - 1]; const lim = p ? p.start + 0.35 * (p.end - p.start) : 0; s = Math.max(s, lim);
      if (p && s < p.end) { p.end = s; prev[0] = s; } else s = Math.max(s, prevEnd);
    }
    const e = Math.min(dur, s + (a.to - a.from) * k);
    if (s > K[K.length - 1][0] + 1e-6 || a.from > K[K.length - 1][1] + 1e-6) K.push([s, a.from]);
    K.push([Math.max(e, s + 1e-3), a.to]); out.push({ id: a.id, line: a.line, from: a.from, to: a.to, lineAt: real[a.line], wanted: Math.max(0, wanted), start: s, end: e }); prevEnd = e;
  });
  const last = K[K.length - 1]; if (last[0] < dur) K.push([dur, Math.max(last[1], BASE)]);
  const find = (x, j) => { let lo = 0, hi = K.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (K[m][j] <= x) lo = m; else hi = m; } return lo; };
  const map = (x, a, b) => { const i = find(x, a), p = K[i], q = K[Math.min(i + 1, K.length - 1)], w = q[a] - p[a]; return w > 1e-9 ? p[b] + (q[b] - p[b]) * Math.min(1, Math.max(0, (x - p[a]) / w)) : p[b]; };
  const plain = !pinned && Math.abs(dur - BASE) < 1e-9;      // the 120 s session is the base itself, to the last digit
  return { dur, k, acts: out, lines: real, plain, key: K.map(x => x.map(v => v.toFixed(3)).join(',')).join(';'),
    base: st => plain ? st : map(st, 0, 1), at: f => plain ? f * BASE : map(f * BASE, 1, 0) };
}
// A slow oscillation whose rate changes over base time: phase integrated over session time, so nothing jumps (cached)
export function phaseTable(tl, periodAt, dt = 0.05) {
  const n = Math.ceil(tl.dur / dt) + 2, tab = new Float64Array(n);
  for (let i = 1; i < n; i++) tab[i] = tab[i - 1] + 2 * Math.PI * dt / periodAt(tl.base(Math.min(tl.dur, (i - 0.5) * dt)));
  return st => { const x = Math.max(0, st) / dt, i = Math.min(n - 2, Math.floor(x)); return tab[i] + (tab[i + 1] - tab[i]) * (x - i); };
}

/* ---------- Cue sheets for recordings ----------
   { "script": "SOMA-M-T05B", "cues": [ { "line": 1, "t": 3.2 }, { "text": "Now, imagine you let go", "t": 71.8 } ],
     "actions": { "release": 72.4 } }
   line: 1-based line number of the caption list; text: the first words of a line (at least two words); t: seconds in the
   recording. Lines without a time are placed between their neighbours in proportion to their words. actions is optional. */
const norm = s => s.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
// Contradictions between what a sheet asks for and what the figures can do: actions out of order, or moved to make them fit
export function timingIssues(tl) {
  const o = []; tl.acts.forEach((a, i) => { const p = tl.acts[i - 1];
    if (p && a.wanted < p.wanted) o.push({ level: 'error', id: a.id, text: `Action "${a.id}" (${a.wanted.toFixed(1)} s) would come before "${p.id}" (${p.wanted.toFixed(1)} s), which has to happen first.` });
    else if (Math.abs(a.start - a.wanted) > 0.25) o.push({ level: 'warning', id: a.id, text: `Action "${a.id}" cannot start at ${a.wanted.toFixed(1)} s; it starts at ${a.start.toFixed(1)} s.` });
    if (a.end - a.start < 0.6 * (a.to - a.from) * tl.k) o.push({ level: 'warning', id: a.id, text: `Action "${a.id}" has ${(a.end - a.start).toFixed(1)} s instead of ${((a.to - a.from) * tl.k).toFixed(1)} s and will look hurried.` }); });
  return o;
}
// An empty sheet for a recording, to be filled in: every line with its words, times left open
export const cueTemplate = ({ lines, script, theme, cond, recording }) => ({ version: 1, script, theme, condition: cond, recording, cues: lines.map((l, i) => ({ line: i + 1, text: l, t: null })) });
export function readCueSheet(json, { lines, script, dur, acts = [], theme = null, alsoTheme = null, cond = null, recording = null }) {
  const err = [], warn = []; let d = json;
  if (typeof json === 'string') { try { d = JSON.parse(json); } catch (e) { return { ok: false, errors: ['The cue sheet is not valid JSON.'], warnings: [] }; } }
  if (!d || typeof d !== 'object' || !Array.isArray(d.cues) || !d.cues.length) return { ok: false, errors: ['The cue sheet has no "cues" list.'], warnings: [] };
  if (d.script && script && d.script !== script) err.push(`The cue sheet is for ${d.script}, but the chosen condition uses ${script}.`);
  if (d.theme && theme && d.theme !== theme && d.theme !== alsoTheme) err.push(`The cue sheet is for the scene "${d.theme}", not "${theme}".`);
  if (d.condition && cond && d.condition !== cond) err.push(`The cue sheet is for the ${d.condition} condition, not ${cond}.`);
  const R = d.recording && typeof d.recording === 'object' ? d.recording : null; let bound = false;
  if (R && recording) {
    if (R.id) { if (R.id !== recording.id) err.push('The cue sheet was made for another recording (the file identifier differs).'); else bound = true; }
    if (Number.isFinite(R.durationS) && Math.abs(R.durationS - recording.durationS) > 0.25) err.push(`The cue sheet was made for a recording of ${R.durationS.toFixed(1)} s; this one lasts ${recording.durationS.toFixed(1)} s.`);
  }
  if (recording && !bound) warn.push('The cue sheet does not name its recording by identifier, so a mix-up cannot be ruled out.');
  if (!d.script) warn.push('The cue sheet does not name its script, so it cannot be checked against the condition.');
  const L = lines.map(norm), times = lines.map(() => null);
  d.cues.forEach((c, n) => {
    if (!c || typeof c !== 'object') { err.push(`Cue ${n + 1} is empty.`); return; }
    let i = -1; const w = typeof c.text === 'string' ? norm(c.text) : '';
    if (Number.isInteger(c.line)) i = c.line - 1; else if (w.split(' ').length >= 2) { const hit = L.map((l, j) => l.startsWith(w) ? j : -1).filter(j => j >= 0); i = hit.length === 1 ? hit[0] : -1; if (hit.length > 1) { err.push(`Cue ${n + 1}: "${c.text}" fits several lines; use a line number.`); return; } }
    if (i < 0 || i >= lines.length) { err.push(`Cue ${n + 1} does not match a line of the script.`); return; }
    if (!Number.isFinite(c.t) || c.t < 0) { err.push(`Cue ${n + 1} has no valid time.`); return; }
    if (dur && c.t > dur) { err.push(`Cue ${n + 1} (${c.t} s) lies after the end of the recording (${dur.toFixed(1)} s).`); return; }
    if (times[i] != null) { err.push(`Line ${i + 1} has two times.`); return; }
    times[i] = c.t;
  });
  let prev = -1; times.forEach((t, i) => { if (t != null) { if (t <= prev) err.push(`Line ${i + 1} starts before the line above it.`); prev = Math.max(prev, t); } });
  if (d.actions != null && (typeof d.actions !== 'object' || Array.isArray(d.actions))) err.push('"actions" must be a list of names and times.');
  const starts = {}; for (const [id, t] of Object.entries(d.actions && !Array.isArray(d.actions) && typeof d.actions === 'object' ? d.actions : {})) { if (!acts.some(a => a.id === id)) err.push(`Unknown action "${id}" (known: ${acts.map(a => a.id).join(', ') || 'none'}).`); else if (!Number.isFinite(t) || t < 0 || (dur && t > dur)) err.push(`Action "${id}" has no valid time.`); else starts[id] = t; }
  if (err.length) return { ok: false, errors: err, warnings: warn };
  // fill the lines without a time from their neighbours
  const f = lineFractions(lines), end = dur || BASE, known = times.map((t, i) => t != null ? i : -1).filter(i => i >= 0);
  const A = [[-1, 0, 0], ...known.map(i => [i, f[i], times[i]]), [lines.length, 1, end]];
  const full = times.map((t, i) => { if (t != null) return t; let a = A[0], b = A[A.length - 1]; for (const x of A) { if (x[0] < i) a = x; } for (const x of [...A].reverse()) if (x[0] > i) b = x; return a[2] + (b[2] - a[2]) * (f[i] - a[1]) / (b[1] - a[1]); });
  const miss = times.filter(t => t == null).length; if (miss) warn.push(`${miss} of ${lines.length} lines have no time and were placed in between.`);
  // every line needs room to be spoken: at least 0.12 s a word is refused below, more than 4.5 words a second is pointed out
  const wc = lines.map(l => l.split(/\s+/).length);
  const fast = []; full.forEach((t, i) => { const room = (i + 1 < full.length ? full[i + 1] : Math.max(end, t)) - t; if (i + 1 < full.length && room < Math.max(0.25, 0.12 * wc[i])) err.push(`Line ${i + 1} would have only ${Math.max(0, room).toFixed(2)} s for ${wc[i]} words: check the times around it.`); else if (room < wc[i] / 4.5) fast.push(i + 1); });
  if (fast.length) warn.push(`${fast.length === 1 ? 'Line' : 'Lines'} ${fast.join(', ')} would be spoken faster than 4.5 words a second.`);
  const res = { version: d.version ?? null, timed: times.map(t => t != null), times: full, starts, given: known.length, bound };
  if (!err.length && acts.length) for (const q of timingIssues(makeTimeline({ lines, acts, dur: end, times: full, starts }))) (q.level === 'error' ? err : warn).push(q.text);
  return err.length ? { ok: false, errors: err, warnings: warn } : { ok: true, errors: [], warnings: warn, ...res };
}
