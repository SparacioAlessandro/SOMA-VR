// T03A with a scene for each theme: Patience in the kitchen garden, Synchronization with its flock over a lake.
// The two themes share a library code, not a meaning, so nothing in the picture is shared on purpose (owner's decision, 28 December 2026).
import * as THREE from '../../vendor/three.module.js';
import patienceSeed from './patience_seed.js';
import { buildFlock } from './flock.js';
export default {
  ...patienceSeed, id: 'patience_flock', label: 'Patience (garden) / Synchronization (flock), T03A', menu: 'Own scenes: Patience (garden) / Synchronization (flock), T03A', metaLabel: 'Patience (gardener) / Synchronization (flock over a lake), T03A intro, a scene for each theme', separateScenes: true,
  acts: { mindfulness: patienceSeed.acts.mindfulness, control: [{ id: 'fall apart', line: 6, from: 41, to: 54 }, { id: 'adjust', line: 11, from: 74, to: 82.5 }, { id: 'align', line: 12, from: 84, to: 91 }] },
  build(ctx) {
    const garden = patienceSeed.build(ctx), group = new THREE.Group(); ctx.scene.add(group); group.add(garden.group);
    let flock = null; const lake = () => flock || (flock = buildFlock(ctx, group)); let last = 'mindfulness';
    return { ...garden, group, ownPlace: true, get ambience() { return last === 'control' ? { water: null } : garden.ambience; }, get backdrop() { return garden.backdrop; },
      focus: out => last === 'control' && flock ? out.copy(flock.birds.focus) : garden.focus ? garden.focus(out) : out, flock: lake,
      update(st, dur, cond, t, tl) { const c = cond === 'control'; last = cond; garden.group.visible = !c && group.visible;
        if (c && group.visible) lake(); const on = c && group.visible; if (flock) flock.group.visible = on;
        if (!on && flock) flock.mist(false); if (on) { garden.update(null, dur, 'mindfulness', t, null); flock.mist(true); flock.update(st == null ? (t || 0) % 40 : st, st == null ? null : tl); } else garden.update(st, dur, cond, t, tl); } };
  },
};
