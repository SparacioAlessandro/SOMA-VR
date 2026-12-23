# SOMA-VR theme modules: the contract

The page (`index.html`) is the core: session control, narration and captions, head sampling, the six sensory events,
analysis and exports, renderer, sky, sun, clouds, audio, and the default garden place (Opening the Senses).
Each theme is one ES module in `themes/`, imported statically at the top of `index.html` and registered in `THEME_MODS`.

## Module shape (default export)

```js
export default {
  id: 'letting_go',                      // option value in the Theme menu
  label: 'Letting Go, T05A intro (with traveller)',   // menu text
  metaLabel: '...',                      // written into the session JSON (meta.theme)
  scriptIds: { mindfulness: 'SOMA-M-T05A', control: 'SOMA-C-T05A' },
  condLabels: { mindfulness: '...', control: '...' },  // Condition menu text while this theme is chosen
  durationS: 120,                        // default session length for this theme
  lines: { mindfulness: [...], control: [...] },       // exact library text (intro + bridge), one caption per line
  grassExclude: (x, z) => false,         // optional: keep garden grass off a path (garden places only)
  build(ctx) { return { group, ownPlace, update, ambience } },
};
```

`build(ctx)` runs once, the first time the theme is chosen. It must add everything to its own `group` (added to
`ctx.scene`). The core shows the group only while the theme is selected.

- `ownPlace: true` hides the garden. The theme must then supply the whole place: ground, a seat for the participant
  at the origin, distant scenery, and an anchor at every event source (below).
- `update(st, dur, cond, t)` is called every frame. `st` is session time in seconds, or `null` when no session of this
  theme is running or finished (hide the actors then). `dur` is the session length, `cond` is 'mindfulness' or 'control',
  and `t` is the time since the page loaded (for idle motion such as water). Make the actors a pure function of
  `st`: no state carried from frame to frame, so the timeline can be scrubbed and never drifts.
- `backdrop` (optional): the far landscape drawn in the sky, 'hills' (default), 'alpine' or 'river', or
  `{ map, haze, hazeColor }`. Do not build distant mountains or clouds from meshes or sprites: a `THREE.Sprite` turns with
  the head and looks broken in a headset.
- `ambience` (optional): `{ water: V3 | null, waterGain }`. Sets where the water loop plays (`null` means no water
  sound). Leave it out to keep the garden fountain.

Narration cues start at `0.02 + 0.9 * (words before the line) / (total words)` of the session, so choreography should
be timed in fractions of `dur`, with each arm's key action at the same fraction.

Note: `aoBlob()` only affects the garden (its list is consumed at load); themes bake their own contact shading.
A theme that changes `scene.fog` must restore it when hidden, and `scene.fog` stays a linear `THREE.Fog`.

## ctx

`THREE, scene, garden, renderer, camera, rig, HEAD, U (time and wind uniforms), T (textures), M (materials), Q (quality
settings; ?q=low), sun, hemi, sky, SUN_DIR, FOG, A (photo textures and baked layers), stdMat (MeshStandardMaterial that dims with the cloud event), put,
vegetation(parent, fn) (trees with the garden's look and wind), groundY (garden ground), addCard, aoBlob, EVENTS,
CHIME_POS, bflyCurve, chimes (the shared wind-chime object), FZ, helpers { mulberry32, valueNoise, fbm, nA, nB, nC,
pixelTexture, canvasToTex, clamp255, smooth, envTrap, mergeGeos, KEEP_NORMAL, swayHook }`, and from `realism/`: `grove()` (conifers:
`add`, `addFar`, `finish(parent)`), `tufts(parent, { off, shp, tnt }, options)` (grass), `terrainHook(material, options)` and
`rockHook(material, options)` (photo detail on vertex-coloured ground and rock).

## Rules that protect the study

- The participant's head is at (0, 1.2, 0) and "ahead" is -z. Do not move the rig.
- Do not change `CUES`, `EVENTS`, the analysis or the session logic. The six sensory events fire at fixed fractions
  from fixed places: bird calls at (-7, 3.8, 1) and (8, 3.8, -6), wind chimes at (6.5, 2.0, 6.2) (the shared `chimes`
  object hangs at y 2.32 and needs a support above it), and a butterfly along `bflyCurve` from (5, 1, -2) to (-6, 2.5, -11),
  which needs clear air. A place of its own must put something plausible at each: foliage at both bird positions, a post,
  branch or arch over the chimes. The cloud event dims the sun from front-left (azimuth -38°, elevation 36°).
- Both arms see the same place, the same actor, the same path, timing and amount of movement. Only the actor's key
  action may differ, each matching its own script.
- No other moving animals or attention-grabbing objects beyond the theme's actor and the six events.
- Quest budget (72-90 fps): a theme in the garden adds at most about 40 draw calls and 50k triangles. A theme with its own
  place replaces the garden (about 30 draw calls, 247k triangles; 147k at ?q=low) and should stay near that. Textures are made in
  code, 1024 px at most. Respect `ctx.Q` (`?q=low` halves counts). No external assets or network requests, apart from
  three.js 0.160.0 core and its examples/jsm add-ons from cdn.jsdelivr.net at that exact version.

## Added in 0.8 (character tools; optional for other themes)

- `hiker.reach(side, worldTarget, w, pole?)`: two-bone arm IK (two passes) applied after `applyPose`; returns the
  remaining gap in metres. `hiker.harness` = { L, R, sternum, belt } (released one at a time); `hiker.packet` (folded
  map in the hand) and `hiker.mapEdges(L, R)` (world points of the sheet's edges, where the hands hold it).
- `hipFor` is exported: re-solve a hip angle so the ankle keeps a given forward offset (planted boots).
- Letting Go keeps all poses a pure function of session time. Seek determinism is tested on the visible scene graph.
- `build()` may return a `dev` function with diagnostics; the page never calls it (development probes only).
- Contact rules used for the set-down: the bag's underside is probed at 41 points against the terrain; it never goes
  below 4 mm; it lands on one edge and pivots about that edge; the hand holds the haul loop from before the load
  transfer until the bag is supported.

## Added in 0.11 (people, materials, matching)

- `createHiker(ctx, group, { person: 'traveller' | 'wader' | 'gardener' | 'sitter' })` puts a realistic body on the same joints.
  The shoulder and head joints then sit slightly lower and higher (natural neck). Poses, reach and timing work as before.
  `hands: false` drops the body's hands when a theme draws its own. Optional pose keys `gL`, `gR` (finger curl, 0 to 1) and `tL`, `tR` (thumbs).
- `stdMat` returns the cheaper Lambert material for matt surfaces (roughness 0.69 or more, no transparency) and Standard otherwise.
- Blinks happen at fixed session times, the same in both arms.
- Known differences between the arms are listed in `SCIENTIFIC_FIDELITY_AUDIT.md`.

## Added in 0.12 (river)

- `letting_go_river_place.js` owns the river: `flowSpeed(s)` is the one speed (by place, never by time) for foam, ripples and everything that floats; `pathAt(s)` is the streamline through the actor;
  `BOULDER` is part of the merged rocks and is never animated; `boulderAt(x, z)` gives its real surface, used once to place the hands.
- Pose key `sh` raises both shoulders (m). `clothHook` (realism/materials.js) adds folds and knit to vertex-coloured clothes.
- Do not make the water calmer, brighter or slower at the release: that the river stays the same is the point of the scene.

## Added in 0.13 (timeline)

- `update(st, dur, cond, t, tl)`: write choreography in base seconds (`tl.base(st)`, 0 to 120) and breathing, blinking and idle movement in session time (`st`). `tl.at(f)` turns a fraction of the 120 s session into session time.
- A theme lists its `acts` per condition: `{ id, line, from, to }`, in order, in base seconds; `line` is the 0-based caption line the act belongs to. Everything outside the acts must look natural when it lasts for minutes.
- `focus(out)` returns the world position of the main figure or object, for the gaze diagnostics only.
- Run `tools/test/timing.py` after any change of timing.
