# SOMA-VR

Seated VR scenes for short mindfulness sessions and their matched controls, built on scripts from the SOMA library. The
page runs in a browser: on a screen by dragging the view, or in a headset through WebXR. It logs head direction at 10 Hz.

**Status: prototype 0.21.** For checking the design and the data pipeline, not yet for data collection.

## Run it

- **Headset (Meta Quest 3, 3S or 2):** open the published page in Meta Quest Browser. The participant sits, press **Start in VR**, give the
  headset to the participant, and they press the trigger (or pinch) when ready. Position, eye height and "forward" are
  taken from the headset at that moment.
- **Publish it:** any HTTPS address works. On GitHub: Settings > Pages > Deploy from a branch > `main`, folder `/ (root)`.
- **Screen:** open `index.html`, also by double-clicking. It is one self-contained file (about 15 MB) and makes no
  network requests, except for the next point.
- **With the SOMA narrator:** tick **Use the SOMA narrator** under the pictures. The page then loads the two released recordings of the theme from the SOMA library (3 MB for a theme, up to 15 MB for a practice), and the figures follow the voice. Studies should use their own copies of the files instead, with the cue sheets of `tools/cues/same_times`.
- **If it stutters:** add `?q=low` to the address (`?q=high` draws at the headset's full resolution). The setting is saved with each session.

## Recordings and cue sheets

The captions are the introduction and bridge of each script, so 2, 3 and 12 minutes are the same short text with longer pauses, not a full practice.
For the ten released SOMA theme recordings the cue sheets are ready: see [tools/cues](tools/cues/README.md). Any other recording needs one, or the figures will not follow the voice:

```json
{ "script": "SOMA-M-T05B",
  "cues": [ { "line": 1, "t": 3.2 }, { "text": "Now, imagine you let go", "t": 71.8 } ],
  "actions": { "release": 72.4 } }
```

The easiest way: load the recording, choose the condition, press **Download an empty cue sheet for this recording**, fill in `t` for every line and load it. That sheet carries the recording's identifier, so it cannot be used with another file by mistake.
**Hidden random condition with your own recordings:** choose the scene, then load both recordings and both cue sheets together. The page checks that each sheet belongs to its recording, script and condition, draws the condition for every session, and names it only after **Show the hidden condition**. The downloaded files do contain it. Make both recordings equally long: the length and the event times would otherwise give the condition away.

**Quiet stretch.** A narrator's voice covers part of the bird calls and chimes. Tick **Quiet stretch of 50 s after the recording** (or add `?quiet=1`) to hear them after the voice, at the same seconds in both conditions.

For data collection tick **Research mode** (or add `?strict=1`): a session then starts only with a recording, a complete cue sheet for it and no contradictions.

`line` counts the caption lines from 1, `text` gives the first words of a line instead, `t` is the second at which the line starts. Lines left out are placed between their neighbours.
`actions` is optional and moves single actions (names in `acts` of each theme). A sheet for the other condition is refused. The six events keep their fixed fractions of the session.

## If something goes wrong

Each session is kept in the browser's own storage until its summary (JSON) and head samples (CSV) have both been downloaded. After a crash or a closed page, open the same address in the same browser: **Unsaved sessions in this browser** lists what is left. In a simulated crash at most the last 10 seconds were missing. A flat battery has not been tested.

The copy stays on the device and is not encrypted. It holds the participant code, the condition and the head samples, so download the files and clear the copy before lending the headset. Private windows and clearing the browser's data remove it. Mention this storage in your data management plan.

## Themes

The controls are themes of their own, not versions of the mindfulness themes.

**A place of its own for each condition.** The scripts of a pair have different images, so each condition has its own scene:

| Name in the address | Mindfulness | Control |
|---|---|---|
| `letting_go_flight` | Letting Go, SOMA-M-T05B: a man and a rock in a river | Orientation, SOMA-C-T05B: a pilot over an airfield |
| `patience_flock` | Patience, SOMA-M-T03A: a gardener and a seed | Synchronization, SOMA-C-T03A: a flock over a lake |
| `gentleness_lab` | Gentleness, SOMA-M-T06B: own hands and a bird | Calibration, SOMA-C-T06B: own hands and a laboratory scale |
| `acceptance_archive` | Acceptance, SOMA-M-T04B: own hand and a stone | Analysis, SOMA-C-T04B: own hand and a ledger |

Use them for questions about experience, credibility and engagement. Head movements can't be compared between two different places.

**The same place in both conditions.** Place, path, timing and the six sensory events are shared; the narration and one key action differ. Use these to compare head movements:

| Name in the address | Scene | Scripts |
|---|---|---|
| `letting_go` | Mountain traveller: Letting Go / Orientation | SOMA-M-T05A, SOMA-C-T05A |
| `letting_go_river` | River: Letting Go / Orientation | SOMA-M-T05B, SOMA-C-T05B |
| `gentleness_figure` | Person on a bench: Gentleness / Calibration (main version) | SOMA-M-T06B, SOMA-C-T06B |
| `patience_seed` | Garden: Patience / Synchronization | SOMA-M-T03A, SOMA-C-T03A |
| `acceptance_stone` | Veranda: Acceptance / Analysis | SOMA-M-T04B, SOMA-C-T04B |

**Full practices of ten minutes**, in one living room with a view of the fields: `practice_a`, `practice_c`, `practice_k` and `practice_l` (same picture for both conditions, because both scripts turn people towards the place), and `practice_b`, `practice_f` and `practice_i` (the control adds a board that draws the structure of its script).

**Checks and pilots:** `gentleness_hands` (own hands in both conditions) and `opening` (Opening the Senses, placeholder script, not from the library).

`index.html?scene=patience_flock&condition=control` opens a scene directly. `SCIENTIFIC_FIDELITY_AUDIT.md` compares the shared-place scenes with their scripts and lists open decisions and possible confounds.

## Measures

**Primary orienting** (JSON key `primaryOrienting`, column `orientingRole` in the event CSV) counts the two bird calls and the chimes. The butterfly flies towards the viewer by itself and is exploratory. This was decided on 23 December 2026.

The original measures and scores have not changed since the first version (`orientedCount` still includes the butterfly, so older data stay comparable). Next to them stand provisional ones (JSON key `provisional`, separate CSV): they leave out everything that was not observed and tell a turn of the head from a butterfly that flies into view. They are not outcomes until you fix their rules (`RULES` in `source/measures.js`). Only head direction is measured, not gaze or attention.

The event CSV and JSON `eventAudit` include all six scheduled events, even after an early stop. Times are seconds relative to session start. Dispatch measures software timing only. Sample offsets are relative to dispatch. The maximum gap includes both edges of the nominal window. Inspect quality and truncation before interpreting orientation. Speech timestamps separate planned cues, queue entry and browser callbacks.

**Questions after a session** (optional, off by default): tick the box or add `?ratings=1`. Eight questions from 0 to 10 in draft wording (`source/ratings.js`), saved as `meta.ratings`. They are not a validated scale; decide on wording and use before collecting data.

## Many sessions

```
python3 tools/analyse/combine.py <folder with the downloaded files> <output folder>
```

Makes `sessions.csv`, `events.csv`, `samples.csv` and a `report.md` with everything that needs a look: missing or damaged files, interruptions, mixed versions, repeated participants, high discomfort. Conditions are coded X and Y, with the key in a file of its own, so that quality can be judged before anyone knows them. It needs only Python, sends nothing anywhere, drops no session and tests nothing.

## What is where

| Path | Contents |
|---|---|
| `index.html` | the built page: what GitHub Pages serves. Do not edit it by hand |
| `source/index.html` | the page itself: session, narration, events, head sampling, measures, exports, garden |
| `source/themes/` | one module per theme; the rules for adding one are in `source/themes/README.md` |
| `source/realism/` | sky, terrain, rock, conifers, grass, loading of images |
| `source/assets/` | baked skies and landscapes, photo textures |
| `sounds/`, `vendor/` | recorded sounds; three.js r160 |
| `tools/bundle.mjs` | builds `index.html` from the source: `node tools/bundle.mjs` |
| `tools/bake/` | programs that made the images in `source/assets/` |
| `tools/people/` | turns Microsoft Rocketbox avatars (MIT) into the figures |
| `source/recovery.js` | keeps sessions in the browser until they are downloaded |
| `source/ratings.js` | the optional questions after a session |
| `tools/analyse/` | joins and checks the files of many sessions |
| `source/measures.js` | provisional measures and the rule for overdue events |
| `evidence/` | pictures, clips and the list of visual defects per version |
| `tools/test/` | automated checks (Python with Playwright) |

To work on the source without building, serve the folder (`python3 -m http.server`) and open `/source/`.

## Checks

```
node tools/bundle.mjs
python3 tools/test/gate.py . gate.json              # full sessions, every theme and arm
python3 tools/test/gate2.py . gate2.json            # stop, restart, hidden condition, uploaded audio
python3 tools/test/mkdev.py . /tmp/dev              # a copy with a hook to jump to any moment
python3 tools/test/scrub.py /tmp/dev                # poses depend only on session time
node tools/test/measures.mjs                        # provisional measures, interruptions, deadline
node tools/test/cues.mjs                            # cue sheets: what is refused
python3 tools/test/tour.py /tmp/dev iwer.min.js     # the guided headset test in a simulated headset
python3 tools/test/recordings.py /tmp/dev <mp3 folder>  # the released recordings with their cue sheets
python3 tools/test/windows.py /tmp/dev              # differences between conditions over time and per event
node tools/test/session-audit.mjs                   # timing, coverage, CSV and speech callbacks
python3 tools/test/river.py /tmp/dev                # river: boulder fixed, hands on it, drift with the water, arms on one path
python3 tools/test/sync.py /tmp/dev                 # garden: the tippers fall into step; light pack only in Orientation
python3 tools/test/timing.py /tmp/dev               # movement against narration at all lengths and with cue sheets
python3 tools/test/pair.py /tmp/dev                 # two recordings, hidden random condition
python3 tools/test/recover.py .                     # crash, closed page, second tab, no storage: sessions are kept
python3 tools/test/ratings.py .                     # questions after a session: hidden condition, saving, missing answers
python3 tools/test/combine_test.py <session files>  # the joining tool on damaged and mixed folders
python3 tools/test/ui.py /tmp/dev                   # recording, cue sheet, warnings, diagnostics
python3 tools/test/compare.py /tmp/dev              # distance, size, contrast, movement; what following the figure does to the measures
python3 tools/test/match.py /tmp/dev                # how much the two arms of each theme differ in the picture
python3 tools/test/quality.py /tmp/dev              # observation-quality rules on made-up recordings
python3 tools/test/speed.py /tmp/dev /tmp/dev-old   # relative drawing cost of two builds on this computer
python3 tools/test/headlock.py /tmp/dev             # nothing in view may move with the head
python3 tools/test/cost.py /tmp/dev                 # draw calls and triangles
npm i iwer && python3 tools/test/vr.py . node_modules/iwer/build/iwer.min.js   # the VR path in a simulated Quest 3
```

These run on a computer. They say nothing about frame rate, comfort or sharpness in a headset; those need a real one: see [QUEST3_TEST_CHECKLIST.md](QUEST3_TEST_CHECKLIST.md).

Sources and licences: [CREDITS.md](CREDITS.md). Changes: [CHANGELOG.md](CHANGELOG.md).
