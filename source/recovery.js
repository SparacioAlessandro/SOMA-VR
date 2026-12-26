// Keeps each session in this browser (IndexedDB) until its files have been downloaded, so that a crash or a
// closed page does not lose it. Only the new samples are written each time, so a write stays small during a session.
// Nothing leaves the device. If the browser refuses storage, every call fails quietly and available() says so.
const NAME = 'soma-vr-sessions';
let db = null, ok = null;
const req = r => new Promise((yes, no) => { r.onsuccess = () => yes(r.result); r.onerror = () => no(r.error); });
function open() {
  return db || (db = new Promise((yes, no) => {
    const r = indexedDB.open(NAME, 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('runs', { keyPath: 'id' }); r.result.createObjectStore('parts', { keyPath: ['id', 'seq'] }); };
    r.onsuccess = () => yes(r.result); r.onerror = () => no(r.error); r.onblocked = () => no(new Error('blocked'));
  }));
}
const done = t => new Promise((yes, no) => { t.oncomplete = () => yes(true); t.onerror = t.onabort = () => no(t.error); });
const all = id => IDBKeyRange.bound([id, 0], [id, Infinity]);
export const available = () => ok;   // null until the first write has been tried
// A page holds a lock for each session it is showing, so a second tab does not offer a session that is still running.
export function hold(id) { try { navigator.locks.request(id, () => new Promise(() => {})).catch(() => {}); } catch (e) {} }
async function held() { try { return new Set((await navigator.locks.query()).held.map(l => l.name)); } catch (e) { return new Set(); } }

export async function keep(id, seq, run, part, final) {
  try {
    const t = (await open()).transaction(['runs', 'parts'], 'readwrite', { durability: 'strict' });
    t.objectStore('runs').put({ id, meta: run.meta, events: run.events, final, downloaded: {} });
    t.objectStore('parts').put({ id, seq, samples: part.samples, diag: part.diag });
    await done(t); return ok = true;
  } catch (e) { return ok = false; }
}
export async function markDownloaded(id, kind) {
  try {
    const t = (await open()).transaction('runs', 'readwrite'), s = t.objectStore('runs'), r = await req(s.get(id));
    if (r) { r.downloaded[kind] = true; s.put(r); } await done(t); return r ? r.downloaded : {};
  } catch (e) { return {}; }
}
export async function remove(id) {
  try { const t = (await open()).transaction(['runs', 'parts'], 'readwrite'); t.objectStore('runs').delete(id); t.objectStore('parts').delete(all(id)); await done(t); return true; } catch (e) { return false; }
}
// Sessions of earlier pages that still need saving, newest first. Those already downloaded are cleared here.
export async function unsaved() {
  try {
    const rows = await req((await open()).transaction('runs').objectStore('runs').getAll()), busy = await held(), left = [];
    for (const r of rows) { if (busy.has(r.id)) continue; if (r.downloaded.json && r.downloaded.csv) await remove(r.id); else left.push(r); }
    return left.sort((a, b) => a.meta.startedAt < b.meta.startedAt ? 1 : -1);
  } catch (e) { return []; }
}
export async function load(id) {
  const t = (await open()).transaction(['runs', 'parts']), a = req(t.objectStore('runs').get(id)), b = req(t.objectStore('parts').getAll(all(id)));
  const r = await a, parts = await b; if (!r) return null;
  const join = k => { const o = []; let last = -1; for (const p of parts) for (const x of p[k]) if (x.t > last) { o.push(x); last = x.t; } return o; };   // a repeated write never doubles a sample
  return { meta: r.meta, events: r.events, samples: join('samples'), diag: join('diag'), keepId: id };
}
