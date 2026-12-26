# Quest 3 test checklist

About 45 minutes with one headset. Nothing below has been tested on a real one yet.

## The short way: 3 minutes

1. In Meta Quest Browser open the page with `?headsettest=1` at the end of the address.
2. Sit, look straight ahead, press **Start the headset test**. Every scene appears for 12 s in both conditions.
3. Turn your head slowly to both sides and look at your lap now and then.
4. Back on the page, read the result, note what felt wrong, save the table.
5. If a scene is "too slow", repeat with `?headsettest=1&q=low`.

The rest of this list is for a full check.

## Performance (open the page with `?diag=1`, then again with `?diag=1&q=low`)

Diagnostic sessions are marked in the results: do not use them as study data.

1. Start each scene once in each condition (2 min) and turn the head slowly all the way round.
2. Stay in the page and run the river three times in a row.
3. Download the performance table and check, for the rows with `view = headset`:
   - `frame_ms_mean` about 13.9 (72 Hz) and `frame_ms_p95` below 20. Report the SD too.
   - `heap_mb`, `textures`, `geometries` level off instead of growing with each session.
   - `ready_s`: time until the page could be used.
4. If a scene misses this in normal quality but not in low, use low for the whole study and both conditions.

## Picture and comfort

- [ ] Veranda: the furrows in the raked gravel neither shimmer nor feel uncomfortable.
- [ ] The horizon stands still when the head turns; nothing swims or follows the head.
- [ ] Eye height feels like sitting; the lap and hands are where your own would be.
- [ ] No shimmering in grass, water or tree edges. Note the scene and direction.
- [ ] Captions can be read without strain.
- [ ] River: the man's face and hands can be made out at the boulder, and he can be seen floating at ease in the pool (0.19 brought him nearer). Not frightening.
- [ ] Robin (own hands, `?q=low` too): the soft down does not shimmer or flicker, and the frame rate holds.
- [ ] Mountain: the bag can be seen landing and stays visible.
- [ ] Any nausea or eye strain after 10 minutes? Write down the scene.

## Sound

- [ ] The sound check plays left, then right, with the headset on.
- [ ] Bird calls and chimes can be placed by ear; the narration is understood over the river.
- [ ] The synthesised voice works in the headset's browser. If not, use recordings.

## Procedure

- [ ] The trigger, and a pinch without controllers, starts the session.
- [ ] With the questions ticked, they appear in the headset's browser when the session ends, and the numbers are easy to press.
- [ ] The optional 20 s of looking around runs into the session without a break.
- [ ] Taking the headset off and putting it on again is listed under "Recording check".
- [ ] Start a session, wait 30 s and close the browser from the headset's menu. Reopen the page: the session is listed and opens with at least 20 s of data.
- [ ] Leaving VR ends the session, and the files can be saved from the headset's browser.
- [ ] With "Random, hidden" nothing on the page or in the headset names the condition before the results. The results do name it: the person who runs the session should not open them if they must stay blind.
- [ ] Two recordings with "Random, hidden": the button changes from "Preparing the recording…" within a few seconds, also for 12-minute files, and the browser does not run out of memory.
- [ ] One recording with its cue sheet: the key action comes with its words.
- [ ] With the quiet stretch: after the voice ends, 50 s follow with a bird on the left, the chimes and a bird on the right, all easy to hear.
