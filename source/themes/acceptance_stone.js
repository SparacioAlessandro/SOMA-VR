// Acceptance theme (SOMA-M-T04B intro / SOMA-C-T04B intro): first person, the participant's own hands in the lap.
// Contract with the core page: see themes/README.md. ownPlace: a quiet garden pavilion veranda (engawa) over a small
// moss-and-gravel courtyard with a still pond (acceptance_stone_place.js). The participant's seated body and hands are
// animated (never tracked; acceptance_stone_hands.js).
// Mindfulness (Acceptance): the right hand holds a smooth river stone; the fingers slowly close into a tight fist (the
// knuckles blanch, the wrist tightens, a fine tremor), hold, then slowly open; the stone rests on the open palm and the
// left hand comes under to support it; later the thumb rests on the stone for a moment.
// Control (Analysis, the archivist's record): the same hand holds a palm-sized field recorder; the fingers close firmly
// round it to press and hold the record button (same grip and duration) while the hand slowly aims it, then release it
// onto the open palm, the left hand comes under, and later the thumb presses once to mark a reading.
// Same place, beats, fractions and amount of hand movement in both arms; everything is a pure function of session time.
import * as THREE from '../../vendor/three.module.js';
import { buildPlace } from './acceptance_stone_place.js';
import { createActors } from './acceptance_stone_hands.js';

/* ---------- Narration: intro and bridge of each script, verbatim from the SOMA library (sheet K, T04B) ---------- */
const LINES = {
  mindfulness: [
    'Welcome to this practice. Today we will explore Acceptance.',
    'Acceptance is a word we hear often, but it is easy to misunderstand.',
    'We often think it means agreeing with everything, or liking everything.',
    'But in this approach, acceptance is simply the opposite of resistance.',
    'Imagine holding a small object in your hand, like a stone.',
    'If you squeeze your hand into a tight fist, your muscles get tired.',
    'You feel tension moving up your arm.',
    'This is what we do when we resist our experience. We tighten up around it.',
    'Now, imagine opening your hand. The stone is still there.',
    'You haven\'t thrown it away. But the tension is gone.',
    'The stone has not changed. But your feeling about it has changed.',
    'The struggle is gone. Your hand is open, holding the object gently.',
    'This is Acceptance.',
    'Acceptance is the willingness to open your hand.',
    'It is the willingness to let your experience be there, without squeezing it and without fighting it.',
    'When we practice this quality, we stop wasting our energy on resistance.',
    'We simply rest with an open awareness, allowing the moment to be exactly as it is.',
    'Now, we will move into a short practice to explore this.',
  ],
  control: [
    'Welcome to this practice. Today we will explore the concept of Analysis.',
    'In our daily lives, we often ignore the small details that keep things running.',
    'We assume the background noise of our day is just "noise."',
    'But Analysis invites us to look closer, using the mindset of a careful Archivist.',
    'Imagine you are a professional recording the facts of a specific site for a permanent ledger.',
    'You are not there to enjoy a story or find entertainment.',
    'You are there to keep an accurate, technical record of every variable present.',
    'You are creating a factual archive of the moment, ensuring that every component is identified and classified.',
    'You make sure that nothing is missed or left out of the report.',
    'You are noting the exact locations, the timing, and the changes that occur in the environment.',
    'We bring this objective focus to the ordinary.',
    'Just as an archivist lists the details of a file, we can list the details of our environment or our internal processes.',
    'We realize that everything around us follows a specific pattern and an engineered logic.',
    'We have an opportunity to document exactly what is happening right now with professional precision.',
    'Now, we will move into a short practice to explore this.',
  ],
};

export default {
  id: 'acceptance_stone',
  label: 'Acceptance / Analysis, T04B (object in hand)',
  metaLabel: 'Acceptance / Analysis (T04B intro, first-person hands with a stone / a field recorder, garden veranda)',
  scriptIds: { mindfulness: 'SOMA-M-T04B', control: 'SOMA-C-T04B' },
  condLabels: { mindfulness: 'Mindfulness (Acceptance, M-T04B)', control: 'Control (Analysis, C-T04B)' },
  durationS: 120,
  lines: LINES,
  // what happens when: base seconds (120 s session), each act tied to a line of its own script (see timeline.js)
  acts: {
    mindfulness: [{ id: 'lift', line: 4, from: 26.8, to: 29.4 }, { id: 'squeeze', line: 5, from: 31.9, to: 36.6 }, { id: 'tension', line: 6, from: 37.5, to: 41.2 }, { id: 'open', line: 8, from: 51, to: 55.4 }, { id: 'support', line: 12, from: 74, to: 77.2 }, { id: 'thumb', line: 14, from: 85, to: 86.8 }],
    control: [{ id: 'lift', line: 3, from: 26.8, to: 29.4 }, { id: 'grip', line: 4, from: 31.9, to: 36.6 }, { id: 'press', line: 5, from: 37.5, to: 41.2 }, { id: 'open', line: 7, from: 51, to: 55.4 }, { id: 'support', line: 10, from: 74, to: 77.2 }, { id: 'thumb', line: 11, from: 85, to: 86.8 }],
  },
  build(ctx) {
    const { scene, Q } = ctx, low = !!(Q && Q.grass && Q.grass < 50000);
    const group = new THREE.Group(); scene.add(group);
    const place = buildPlace(ctx, group, { low });
    const actors = createActors(ctx, group, { low });
    // a soft, slightly milky haze for this sheltered courtyard while it is shown (restored when hidden)
    const HAZE = { color: new THREE.Color(0xc9cfcf), near: 18, far: 150 };
    let fogOn = false, saved = null;
    function update(st, dur, cond, t, tl) {
      const on = group.visible;
      if (on !== fogOn && scene.fog) {
        if (on) { saved = { c: scene.fog.color.clone(), n: scene.fog.near, f: scene.fog.far }; scene.fog.color.copy(HAZE.color); scene.fog.near = HAZE.near; scene.fog.far = HAZE.far; }
        else if (saved) { scene.fog.color.copy(saved.c); scene.fog.near = saved.n; scene.fog.far = saved.f; }
        fogOn = on;
      }
      actors.update(st, tl, cond);
    }
    return { group, ownPlace: true, update, ambience: { water: null }, focus: o => (actors.rec.group.visible ? actors.rec.group : actors.stone.mesh).getWorldPosition(o), dev: () => ({ root: actors.R.mesh, actors, place, bfly: ctx.bflyCurve, SUN_DIR: ctx.SUN_DIR }) };
  },
};
