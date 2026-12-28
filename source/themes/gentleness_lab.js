// T06B with a scene for each theme: Gentleness in the garden with the bird in the hands, Calibration at a laboratory balance.
import * as THREE from '../../vendor/three.module.js';
import gentle from './gentleness_hands.js';
import { buildLab } from './calibration_lab.js';
export default {
  ...gentle, id: 'gentleness_lab', label: 'Gentleness (bird) / Calibration (laboratory scale), T06B', menu: 'Own scenes: Gentleness (bird) / Calibration (laboratory scale), T06B', metaLabel: 'Gentleness (bird in the hands, garden) / Calibration (laboratory scale), T06B intro, a scene for each theme', separateScenes: true,
  build(ctx) {
    const own = gentle.build(ctx), group = new THREE.Group(); ctx.scene.add(group); group.add(own.group); let lab = null, last = 'mindfulness', on = false;
    const scene = ctx.scene, HAZE = { color: new THREE.Color(0xc3cdd2), near: 70, far: 2600 }; let saved = null;
    const haze = v => { const f = scene.fog; if (v === on || !f) { on = v; return; } if (v) { saved = [f.color.clone(), f.near, f.far]; f.color.copy(HAZE.color); f.near = HAZE.near; f.far = HAZE.far; } else { f.color.copy(saved[0]); f.near = saved[1]; f.far = saved[2]; } on = v; };
    return { ...own, group, get ownPlace() { return last === 'control'; }, get ambience() { return last === 'control' ? { water: null } : own.ambience; },
      focus: o => last === 'control' && lab ? lab.focus(o) : own.focus(o), lab: () => lab,
      update(st, dur, cond, t, tl) { last = cond; const c = cond === 'control' && group.visible; if (c && !lab) lab = buildLab(ctx, group); own.group.visible = group.visible && !c; if (lab) lab.group.visible = c; haze(c);
        if (group.visible) ctx.garden.visible = !c;
        own.update(c ? null : st, dur, 'mindfulness', t, c ? null : tl); if (c) lab.update(st, tl); } };
  },
};
