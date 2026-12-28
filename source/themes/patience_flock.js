// T03A with a scene for each theme: Patience in the kitchen garden, Synchronization with its flock over a lake.
import patienceSeed from './patience_seed.js';
import { buildFlock } from './flock.js';
import { ownScenes } from './own_scenes.js';
export default ownScenes(patienceSeed, {
  id: 'patience_flock', label: 'Patience (gardener) / Synchronization (flock), T03A', place: 'a flock over a lake',
  acts: [{ id: 'fall apart', line: 6, from: 41, to: 54 }, { id: 'adjust', line: 11, from: 74, to: 82.5 }, { id: 'align', line: 12, from: 84, to: 91 }],
  build(ctx, parent) { const f = buildFlock(ctx, parent); return { group: f.group, focus: v => v.copy(f.birds.focus), dev: f, update: (st, tl, idle) => f.update(st == null ? idle % 40 : st, st == null ? null : tl) }; },
});
