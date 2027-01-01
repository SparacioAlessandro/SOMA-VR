# Changes

## 0.21 (January 2027, review version)

Scripts, conditions, the six events, 10 Hz sampling and scoring are unchanged. The shared-place scenes of the themes are unchanged.

- **The four control places are as rich as their partners.** They were much emptier than the mindfulness scenes, so a preference for the prettier place could have looked like an effect of the script. The lake is nearer and has a landing stage, a boat, stones and calmer water; the airfield has parked planes, a hut and a fence; the laboratory has instruments and plants; the archive has old books, a lamp and a globe. Everything that was added stands still and carries no text.
- **The meadow** around these places and around the living room is greener, with flowers, stones and a line of trees. In the practices it is the same in both conditions.
- **Start page:** eight pictures to choose a theme, a list in four groups, and the page opens with Letting Go instead of the placeholder scene. The pictures are hidden during a session and when the condition is random.
- **Direct links:** `?scene=...&condition=...`.
- **The real narrator with one tick.** The page loads the two released recordings of a theme or practice from the SOMA library, with their cue sheets. Before, four files had to be downloaded and chosen by hand. Nothing is requested unless the box is ticked.

**New checks:** `gallery.py`, `library.py`.

**Not tested:** a physical headset.

## 0.20 (December 2026)

Scripts, the six events, 10 Hz sampling and scoring are unchanged. The scenes of 0.19 stay in the list.

- **A place of its own for each condition.** Four control themes have a scene that follows the images of their own script: a flock (Synchronization), a laboratory scale (Calibration), a pilot over an airfield (Orientation), an archivist with a ledger (Analysis). Head movements can't be compared between two different places.
- **Seven full practices of ten minutes** (pairs A, B, C, F, I, K, L) in one living room, with cue sheets for the released recordings. In B, F and I the control has a board that draws the day as a ruler, the week as seven columns, or things in groups.
- **Credits** name the teachers who developed SOMA.

**New checks:** `own_scenes.py`, `practice.py`.
**Not tested:** a physical headset.

## 0.19 (December 2026)

Scripts, conditions, the six events, 10 Hz sampling and scoring are unchanged. The times of the events are unchanged unless the new quiet stretch is chosen.

- **River: the floating man can be seen.** The current now eases about 6 m below the boulder instead of 9.5 m, and the pool moves at 0.08 m/s instead of 0.11. He floats 7 to 11 m from the seat (before: up to 15 m) and lies 3.5 cm higher, so his chest, face and arms are visible, and in the shallows his shadow on the bed. He still moves at exactly the speed of the water, and the control wades the same path at the same times. Head movements in this scene are not comparable with those of earlier versions.
- **Robin:** soft down with an uneven outline instead of a smooth painted body; slightly larger eyes, a clearer beak. Poses, size and timing are the same.
- **Garden:** the shed has upright planks and the grain of all wood runs along the boards; trees stand in the woods and along the hedges of the far slope (before: a flat, smeared pattern). The field pattern is now calculated with whole numbers, so every headset draws the same fields. The same in both conditions.
- **The narrator's real voice.** `tools/cues/` holds cue sheets for the ten released theme recordings, so the figures follow the voice in every scene. A second set (`same_times`) starts each action at the same second in both conditions. The times were found in two independent ways that agreed for 209 of 212 sentences; nobody has checked them by ear.
- **Same loudness for every recording.** The released control recordings are 8 to 13 LU louder than the mindfulness ones. Recordings are now played at −25 LUFS, with the steady sounds of the place 8 dB lower, equally in both conditions. Saved in `meta.narrationLevel`; `?level=0` switches it off.
- **Quiet stretch after the recording** (tick box, or `?quiet=1`; off by default). With the released recordings the voice covers the bird calls and the chimes, and not equally in both conditions. With the box ticked they come 8, 23 and 38 s after the recording, in 50 s of quiet, at the same seconds in both conditions. Saved as `meta.quietTailS`. Without it, do not compare orienting between conditions. See `tools/cues/README.md`.
- **Optional questions after a session** (tick box, or `?ratings=1`; off by default): discomfort, tension, pleasantness, unease, perceived effort of the figure, clarity, presence, and how much sense the exercise made, each from 0 to 10. **Draft wording, not a validated scale.** While they are open, everything that could name the condition is hidden. The answers are saved in the summary (`meta.ratings`) and kept with the session. From 5 on for discomfort, the page asks the participant to tell the researcher.
- **`tools/analyse/combine.py`** joins the files of many sessions into tables, lists everything that needs a look, and codes the conditions X and Y with the key in a separate file. It excludes and tests nothing.

**New checks:** `ratings.py`, `combine_test.py`, `recordings.py`.
**Not tested:** a physical headset.

## 0.18 (December 2026)

Data safety only. Scenes, scripts, events, timing, sampling and scoring are unchanged.

- **Sessions survive a crash or a closed page.** Every 10 s the new samples go into this browser's own storage, with a full copy at the end. When the page is opened again it lists sessions that were not fully downloaded, to open or delete. Before, closing the browser or starting the next participant lost everything that had not been downloaded.
- A recovered session is marked: `meta.recoveredFromBrowser`, `completed: false`, end reason "the page closed during the session".
- The list never names the condition, and a hidden condition stays hidden after recovery.
- The copy is cleared once the summary (JSON) and the head samples (CSV) have both been downloaded and the next session starts or the page is reopened.
- **Page:** the 3D view no longer slides over the results on a computer screen (before: up to 572 pixels were covered). The page now credits the people to Microsoft Rocketbox instead of MakeHuman.
- If the browser refuses storage, the session runs as before and the page says that no copy is kept.

**New check:** `recover.py` (18 checks, including a real browser crash). 49 full sessions, 0 failed.
**Not tested:** a physical headset.

## 0.17 (December 2026)

Picture only, the same in both conditions of every scene. Scripts, events, timing, sampling and scoring are unchanged.

- **People:** rounder outlines of head, shoulders and knees (also the participant's own lap); quieter shoes and a collar with room for the bent head on the bench; the backpack straps lie on top of the hoodie.
- **Kitchen garden:** a closed dry-stone wall with rounded stones and cap stones (before: loose blocks with gaps), lettuces and cabbages with veined, frilled leaves.
- **Veranda:** pale raked gravel with clear but soft furrows and rings around the stones, moss in cushions.
- **Rocks:** no more stretched streaks on slanted sides.

## 0.16 (December 2026)

- **New people in all scenes.** The figures now come from the Microsoft Rocketbox library: artist-made avatars released for research and virtual reality (MIT licence). Faces, hair, clothes and hands are modelled and textured as one piece. Blink, lids that follow the eyes, effort and ease use the avatars' own face shapes. They replace the MakeHuman figures of 0.15.
- The gardener is bearded and wears work clothes and gloves, without a hat. The person on the bench wears a muted blue jacket, so that the bird stays the most colourful thing. Each scene uses the same person in both conditions.
- Lighter: about 7,000 triangles per person (before: 20,000).
- Poses, contacts, timing, scripts, events, sampling and scoring are unchanged.

## 0.15 (December 2026)

Builds on 0.14 and contains it. Scripts, conditions, the six events and their times, 10 Hz sampling and the original scoring are unchanged.

**Decisions of the investigator, now in the page**
- **Primary orienting** counts the two bird calls and the chimes; the butterfly is exploratory. New JSON key `primaryOrienting` and column `orientingRole`. The earlier count is still exported under its old name.
- **The bench is the main Gentleness scene**; "your own hands" is listed last, as an embodiment pilot. `meta.sceneRole` records it.

**Hidden random condition with your own recordings**
- Load two recordings and their two cue sheets at once. Each sheet must belong to its recording, script and condition. The condition is drawn for every session with equal probability, as before, but before the start, so that only one recording has to be kept in memory.
- After a hidden session the results name the condition only on request.

**Picture** (the same in both conditions of every scene)
- Eyes move: small quick looks at fixed moments, down to the hands or the work, lids follow.
- Hair has strands and a broken outline. The gardener's hair no longer comes through his hat.
- **Faces rebuilt.** Each head has its own skin sheet with pores and wrinkles (before: about 60 x 90 pixels for a face). Eyebrows are drawn hair by hair on the skin instead of black strips. Irises, pupils and the shade under the lids are computed, with a moist glint; no more white slits when somebody looks down. Upper lashes, light stubble, natural lips, no red eye sockets, a gradual hairline, a little individual shape per person. The same in both conditions.
- Bench: the face can be read in the shade.
- River: the hands lie on the water and stir it instead of standing up out of it.
- Backpack: cloth folds.

**New check:** `pair.py`.

## 0.14 (December 2026)

Builds on 0.13. Scripts, conditions, randomisation, the six events and their times, 10 Hz sampling, outcome definitions and scoring are unchanged. All existing fields of the exports keep their names and meaning.

**Measurement and timing**
- **The deadline comes first.** A session that wakes up after its end presents nothing and records nothing more. Events and lines overdue by more than 2 s are listed as missed instead of being presented together. Before, a session frozen from 75 to 125 s played two events and a line at once and took a sample at 125 s.
- **Completion** says whether an interruption affected the session (`meta.completion`); `completed` is unchanged.
- **Provisional measures** next to the original ones (`source/measures.js`, JSON key `provisional`, separate CSV): nothing is counted across gaps or interruptions, an event can be "cannot tell", usable tracking time is reported.
- **Butterfly:** the change of angle is split into what the head did and what the butterfly did: passive entry, active turn, following, moving away, time aligned against a still head. Orienting is summarised with and without it. The original score is unchanged.
- **Recordings:** cue sheets are checked strictly (empty entries, lines piled up, contradictory actions, another recording, script, scene or condition). A new recording drops the old sheet. The page writes an empty sheet for a recording, with its identifier. The record holds planned and effective times of every action.
- **Research mode** (`?strict=1`): starts only with a recording and a complete, matching cue sheet.
- **Figures follow the audio clock** during recordings; the difference to the session clock is measured and saved.
- **Fixed:** the diagnostics for the veranda pointed at a place beside the hand.
- "Gaze diagnostics" are now called head-direction diagnostics. Columns are the same.

**Headset**
- **Guided headset test** (`?headsettest=1`): one press shows every scene in both conditions for 12 s and says which ones stutter.
- The performance table keeps screen and headset, scenes, conditions and sessions apart and lists refresh rate, dropped frames, freezes and quality changes.

**Picture**
- Bench: wrists no longer break out of the sleeves, cuffs, a relaxed face, the lamp post no longer stands behind the head.
- Mountain: padded straps that lie on the jacket, fists that hold them, clumps of grass out to 54 m.
- River: wet cloth with an uneven waterline and shine, the surface gives way around the body and carries slow rings, he lies 4 cm deeper.
- Garden: worked soil, water that breaks into drops and splashes, a larger wet patch; the packet and the cane rest on the thighs instead of floating or passing through a leg.
- Hands: shade where an object touches the skin, natural nail edges.
- All of these are the same in both conditions of a scene. `evidence/0.14/` has pictures, clips and the list of defects.

**Cost.** On a computer without a graphics card, drawing takes about 2% longer than 0.13 (mean 1013 ms, SD 145 between scenes, against 993 ms, SD 174). This says nothing about frame rate in a headset.

**New checks:** `measures.mjs`, `cues.mjs`, `tour.py`, `windows.py`; `ui.py` covers a frozen session.

## 0.13 (December 2026)

Builds on 0.12. Scripts, conditions, randomisation, the six events and their times, 10 Hz sampling, outcome definitions and scoring are unchanged.

- **Narration and movement on one clock** (`source/themes/timeline.js`). Every action is tied to its spoken line and plays at natural speed; only the still moments between actions get longer.
  Fixed: in a 12-minute river session the man let go about 12 s before the words, and the mountain and garden figures moved in slow motion.
- **Cue sheets** (JSON) for uploaded recordings, checked against theme and condition. Without one the page says that the movements follow a word count.
- **River.** New course: he stays 7 to 15 m away (before: 7 to 31 m). Fast at the boulder, slow in a wide pool, the same before and after he lets go. Fingers open one after the other. Whatever stands in the water looks bent and shallower at the surface. The rush at the boulder has its own sound source.
- **Backpack.** The bag lands on open ground (the marker stone moved along the trail), sags a little, and its shoulder straps hang loose and swing.
- **Garden.** He waters at 11 to 16.5 s, on its line (9.9 s), in both conditions (before: 28.6 s).
- **Hands.** Fixed: thumb tips and the edge of the little finger were cut off. Palm lines, faint tendons, uneven skin colour.
- **Page.** Study set-up, participant and headset are separate steps; optional 20 s to look around first; honest names for the session lengths; a list of what may compromise a recording.
- **Gaze diagnostics** (separate CSV): head direction relative to the main figure and to the active event. Not an outcome.
- **`?diag=1`** measures frame times, draw calls, triangles and memory. `QUEST3_TEST_CHECKLIST.md` says how to use it.
- **Cost.** On a computer without a graphics card, drawing takes about 8% longer than 0.12 (mean 976 ms, SD 182 between scenes, against 907 ms, SD 165). This says nothing about frame rate in a headset.
- **New checks:** `timing.py`, `ui.py`, `compare.py`.
- **Do not pool head-movement data from the river, mountain or garden scenes with earlier versions.**

## 0.12 (December 2026)

Builds on 0.11.1. Scripts, events, scoring, sampling, randomisation, session lengths and data-quality safeguards are unchanged.

- **River, new choreography.** A man clings to a boulder rooted in the riverbed, opens one hand and then the other as the script says so, lifts his feet, lies back and floats
  away at the speed of the water, loose and awake. The boulder and the river never change. Control: the same man, path, speed and times, wading with a compass staff and correcting his course.
- **River, new place.** The river bends in front of the seat and runs away up the valley, so he stays in view while the participant stays put. Chest-deep bed, broken water, wakes, wet clothes, stones that fade with depth, water that thins out over the gravel at its edges.
  Fixed: the water's pattern used to run upstream.
- **Backpack.** Heavier posture and gait, a pack that follows late, counterbalance, a soft landing, a taller walk afterwards.
- **Patience.** The hand stops short of the seedling. Leafy vegetables.
- **Controls as themes of their own.** Scenes are named after both themes (for example Patience / Synchronization), also in the saved results. Synchronization: three bamboo tippers brought into one rhythm
  replace the measuring. Orientation on the mountain: a light day pack replaces the heavy one.
- **Faces.** The man in the river and the traveller show effort under strain and ease afterwards (small, from MakeHuman's public-domain expressions).
- **First person.** Realistic jeans and shoes for the participant's own lap, cloth relief on the sleeves. The same in both conditions.
- **Veranda.** Raked gravel with rings round the stones, sedge at the pond, leafy clipped shrubs, tiled wall coping, a cleaner pond edge. **Garden:** the bean plants have leaves.
- **New:** `SCIENTIFIC_FIDELITY_AUDIT.md`, `tools/test/river.py`, `tools/test/match.py`.
- **Head-movement data from the river theme should not be pooled with earlier versions**, because the figure now moves across the view.

## 0.11.1 (December 2026)

- Added graphics startup guidance and gated session entry while loading.
- Added an event audit to JSON and a separate CSV. Truncated windows carry a quality warning even at high coverage. Orientation scoring is unchanged.
- Separated speech scheduling from queue time, cancelled outstanding speech at session end and closed open interruption records.

## 0.11 (December 2026)

**Speed.** Matt surfaces use a simpler lighting model, shadows take four samples instead of up to seventeen and update every
third frame, and ground and rock read fewer textures. On a screen the page lowers its resolution when frames run late and
raises it again when there is room. In a headset it draws at 90% resolution and blurs the edges sooner when frames run late.

**People.** The traveller, the wader, the gardener and the person on the bench have realistic bodies, faces, clothes and jointed
fingers, on the same joints as before. They blink at fixed session times, identical in both arms.

**River.** Restaged as a clear, slow, knee-deep stream on level gravel, with a smaller stone. He bends his knees and sets it down,
then stands with open hands. Script wording and the times of the key moments are unchanged. The control follows the same body movement.

**Data.** For every event the results add `observedS`, `coveragePct` and `quality` (complete, partial, interrupted, none), and a
`dataQuality` summary. The original scoring is unchanged and still reported: a window cut short used to look the same as a
fully observed window without orienting; now the two can be told apart.

**Narration.** Synthesised lines queue instead of cutting each other off, and the voice speeds up slightly when a session is short.
The planned and actual time of every line is saved (`speech`).

**Headset.** The session starts when the participant presses the trigger or pinches; "Immediately" is still available.

**Tests** now end with a failing status when anything fails. New: `quality.py`, `speed.py`.

## 0.10 (December 2026)

**Fixed**
- Clouds tilted and slid when the head moved. The clouds, the glow around the sun and the cloud that crosses it were flat
  cards that always turned to face the camera. Sky, clouds and far landscape are now drawn at a fixed place in the world.
- "Forward" and eye height came from the headset's own origin, which can date from an earlier recentring. Each VR session
  is now recentred on the wearer before its clock starts.
- The first head sample of a VR session could hold the direction the desktop preview had been dragged to. Head samples,
  spatial sound and captions also used the previous frame's head pose.
- After a VR session the desktop view kept the headset's field of view.
- "Random, hidden" could pair an uploaded recording with the visuals of the other arm. With an uploaded recording the
  condition must now be chosen, and the file name is saved with the session.
- Background clouds could drift across the sun in a long session, apart from the scripted cloud. They now drift slowly, as
  a function of session time, and never reach it.
- Dust specks hung motionless in the themes that have a place of their own.

**New**
- Three themes: Letting Go at a river (T05B), Patience (T03A), Acceptance (T04B).
- Realistic sky, clouds, mountains, countryside, trees, rock, ground and grass in every theme. Fewer draw calls than before in every theme.
- VR sessions save frame-time statistics (`display`) and any time the headset was off or in the system menu (`headsetInterruptions`).
- Less blur at the edges of the view (foveation starts at 0.3 instead of 1 and rises only if frames run late).

**Unchanged:** script wording, narration timing, the six events with their times and places, head sampling at 10 Hz, scoring,
and existing export fields. `narration` now also holds the file name when a recording is used.

## 0.9 and earlier

See the history of `index.html` in this repository.
