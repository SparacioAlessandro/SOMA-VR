// Joins two scenes into one theme with a place for each condition: the mindfulness side of an existing theme, and a control scene that
// follows the images of its own script. mind: a theme module; o: { id, label, place, acts (control), build(ctx, parent) -> { group,
// update(st, tl, idle), focus(v), dev } }. Both places are built, and their materials compiled, before a session can start.
import * as THREE from '../../vendor/three.module.js';
export function ownScenes(mind, o) {
  return { ...mind, id: o.id, label: o.label, menu: 'Own scenes: ' + o.label, metaLabel: o.label + ' (a scene for each theme; control: ' + o.place + ')', separateScenes: true, role: 'main', sheetsOf: mind.id,   // cue sheets made for the shared-place version fit: same scripts, same lines
   
    acts: { mindfulness: mind.acts.mindfulness, control: o.acts || mind.acts.control },
    build(ctx) {
      const group = new THREE.Group(); ctx.scene.add(group); const A = mind.build(ctx); group.add(A.group); const B = o.build(ctx, group), scene = ctx.scene;
      ctx.renderer.compile(scene, ctx.camera);
      let last = 'mindfulness', sky = null, own = false, saved = null; const HAZE = { color: new THREE.Color(0xc3cdd2), near: 70, far: 2600 };
      const haze = v => { const f = scene.fog; if (v === own || !f) { own = v; return; } if (v) { saved = [f.color.clone(), f.near, f.far]; f.color.copy(HAZE.color); f.near = HAZE.near; f.far = HAZE.far; } else { f.color.copy(saved[0]); f.near = saved[1]; f.far = saved[2]; } own = v; };
      const inst = { ...A, group, get ownPlace() { return last === 'control' || !!A.ownPlace; }, get ambience() { return last === 'control' ? { water: null } : A.ambience; }, get backdrop() { return last === 'control' ? { map: 'hills', haze: 0.2, hazeColor: [0.80, 0.70, 0.55] } : A.backdrop; },
        focus: v => last === 'control' ? B.focus(v) : A.focus ? A.focus(v) : v, control: () => B,
        update(st, dur, cond, t, tl) {
          last = cond; const on = group.visible, c = on && cond === 'control'; A.group.visible = on && !c; B.group.visible = c;
          if (!c) haze(false);                                       // the other place puts its own haze back first
          A.update(c ? null : st, dur, 'mindfulness', t, c ? null : tl);
          if (c) { haze(true); B.update(st, tl, (t || 0) % 60); }
          if (on) ctx.garden.visible = !(c || A.ownPlace);
          if (!on) sky = null; else if (sky !== c) { sky = c; ctx.skyDome.setBackdrop(inst.backdrop || 'hills'); } } }; return inst;
    } };
}
