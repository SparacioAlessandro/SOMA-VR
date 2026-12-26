# Scientific fidelity audit, SOMA-VR 0.19 (draft)

For the principal investigator. Every script that the prototype plays was read next to the moments it is played with (120 s
sessions; line times are planned caption times). Scripts, events, scoring, randomisation and session lengths were not changed.
**How the pairs work.** The control conditions are themes of their own (Orientation, Calibration, Synchronization, Analysis), linked to a mindfulness theme only by the library code.
They are not control versions of Letting Go, Gentleness, Patience or Acceptance. Each scene is therefore judged against its own script. A pair shares place, person, path and timing so that a
difference between conditions comes from the theme and not from the scenery.
The judgements below are a design review by the developer (an AI assistant). Whether participants read the scenes this way needs a pilot.

## Decided

- **Orienting (23 December 2026).** Primary: the three sources that stay where they are (two bird calls, chimes), with the original rule. Exploratory: the butterfly. It flies from 68 degrees on the right to within 6 degrees of straight ahead, so a person who never moves was counted as "oriented"; with the head on the hands (own hands, veranda) it is never reached. It separated scenes, not people. The old count is still exported.
- **Gentleness (23 December 2026).** The bench is the main version. The own-hands version is for a separate embodiment pilot: a living bird in one's own hands may bring affection by itself, and its hands move during the last scored bird call.

## Decisions needed from you

0. **Interruptions.** The original measures count a head movement that happened while nothing was recorded (example: 97.5 degrees and an "orientation" after 5.5 s without data). They stay as they are. Please decide whether the provisional measures (`RULES` in `source/measures.js`: gap 0.5 s, 95% of the window, onset known within 0.3 s) become the primary ones, before preregistration.
1. **River, water and danger.** The scene now shows what the script says: fast water, a struggle, lying back. Please confirm that a man
   chest-deep in a current is acceptable for your participants, and consider screening for fear of water. He is never submerged and never looks panicked.
2. **River, moving figure.** He drifts from 22 degrees right to 27 (control: 24) degrees left of centre and stays 7 to 11 m away (before 0.19: 7 to 15 m). Following
   him with the head adds head movement. Do not pool head-movement data from this theme with earlier versions or with other themes.
3. **Opening the Senses is not a SOMA script.** Its two placeholder scripts tell people where to look (see below). It should not be used for
   head-orientation outcomes until it has a proper script pair.
4. **Synchronization.** Its script speaks of a flock and of gears; the scene shows three bamboo tippers brought into one rhythm. Please confirm this image, or name another.
5. **Orientation on the mountain** now has a light day pack instead of the heavy one. This removes the burden from a theme that has none, and makes the two walkers differ in load and posture from the start (0.4% of the picture on average, 0.1 to 0.15% during the climb).
   Alternative, not built because it changes a condition: both carry the same middle-sized pack until the stop; one takes it off, the other opens it for the map. More alike, but the script's "heavy" would show less.

6. **Questions after a session (new in 0.19, off by default).** Eight draft questions, 0 to 10: discomfort, tension, pleasantness, unease, perceived effort of the figure, clarity, presence, sense of the exercise. They are the ratings this document asks for, but the wording is mine and not validated. Please approve, change or replace them before use. A validated sickness or presence scale would be better for a main study.
7. **The robin looks softer (0.19).** A more appealing bird may raise affection in the mindfulness condition only, most of all with your own hands. Poses, size and timing are unchanged. If matching matters more than realism, keep the bench version, or ask for the 0.18 bird.

8. **Recordings and scored sounds (0.19).** With the released recordings, the narrator's voice covers part of the two bird calls and the chimes, and not equally in both conditions (garden, first bird call: 100% of its first 2 s in Patience, 42% in Synchronization). Without a change, orienting should not be compared between conditions with these recordings. The page now offers a quiet stretch of 50 s after the recording that holds the three sounds (`?quiet=1`, off by default). Please decide whether to use it: it measures orienting after the introduction, not during it. Table: `tools/cues/README.md`.
9. **Which cue sheets for a study.** If each action follows its own words, the same action comes on average 2.1 s apart in the two conditions (SD 1.9, at most 7.2 s). The set in `tools/cues/same_times/` removes this difference and moves each action by half of it. I suggest that set for studies.
10. **Loudness (0.19).** The released controls are 8 to 13 LU louder than their mindfulness partners. The page now plays both at −25 LUFS. Please confirm that this is what you want; `?level=0` plays the files as released.

## River: Letting Go (SOMA-M-T05B) and Orientation (SOMA-C-T05B)

- **Mechanism.** Stop resisting. The river stays the same; the person stops fighting it.
- **Before (0.11.1).** A man carried a small stone and put it down in a slow, knee-deep stream.
- **Discrepancy.** That is releasing a burden, the backpack metaphor, not ending a struggle. The water was slow although the script says "moving fast". The release came
  about 16 s after its line. The water's pattern also ran upstream, against the wakes.
- **Changes.** A large boulder rooted in the bed; a man chest-deep holds on to it with both hands while the current pulls his body downstream. "Your muscles get tired" (45.8 s): he looks at his
  hands. "Imagine you let go of the rock. You lift your feet. You lie back" (64.2 to 74.2 s): grip softens, near hand, far hand, feet, lying back, 64.6 to 73.8 s. Then he floats at exactly the speed of the
  water, awake and loose: arms drift out and back, feet paddle slowly, the head turns to the sky, one knee is drawn up and let go. He does not swim, because swimming is effort with a direction and the script says "You are floating" and "trust the flow". The boulder and the river do the same thing from the first second to the last.
- **Control.** Same man, clothes, place, path, speed and times. He braces with a graduated staff and compass, reads it, sets a new line, wades it, is set 0.3 m off it and steers back
  ("they steer it back into place", 71.3 s), and reads again ("constantly check their instruments", 79.2 s). He never touches the boulder, so nothing in this arm is "let go".
- **Course (0.13).** The water runs at about 0.9 m/s past the boulder and slows to 0.08 m/s in a wide pool, by place and never by time. He moves with it: 1.1 m/s at most, 10 to 11 m in all. Since 0.19 the calm water starts nearer the seat, so that he floats 7 to 11 m away and can be seen. Before, he ended almost 15 m away and was a thin dark line on the water.
- **Remaining limits.** The pool is calmer than the script's fast river; that keeps him near enough to be seen. A viewer could read the calm water as a reward for letting go, but the Orientation walker reaches the same pool. In long sessions he stays there. Refraction is an approximation. His expression (effort, then ease) is small and hard to see from the seat.
- **Possible confounds.** (a) His face shows strain and then ease in Letting Go, and only mild effort and then nothing in Orientation. Effort in the first minute is visibly greater in the mindfulness arm (clinging) than in the control (braced on a staff). (b) Afterwards one man lies and the other stands, so the Orientation figure is taller in the
  picture. (c) Relief and a hint of risk exist only in the mindfulness arm. These follow from the scripts; making them equal would remove the metaphor or add it to the control. Measure perceived effort, danger and arousal in the pilot.
- **Timing.** The release falls in the cloud event (63.6 to 73.6 s), which has no location and is not scored for orienting. Nothing new starts in the butterfly window or at the onset of any located event.

## Mountain: Letting Go (SOMA-M-T05A) and Orientation (SOMA-C-T05A)

- **Mechanism.** Notice a burden you have grown used to, and choose to put it down for a while.
- **Before.** Right story, but he stood almost upright under a "heavy" pack, so putting it down changed little.
- **Changes.** Deeper lean, lowered shoulders and a pack that lags behind each step; he counterbalances the bag when it hangs from one hand; it gives slightly when it lands; he then stands and walks clearly taller. Clips, belt, right strap and left strap still open one after the other.
  In Orientation he carries a light day pack, walks upright and only settles the straps where the other traveller hitches up his load; path, speed, stops and the map reading are unchanged.
- **Remaining limits.** The bag is one solid shape with a small squash, not simulated cloth. Since 0.13 it lands in the open and its straps hang loose.
- **Possible confounds.** The two walkers now differ in load and posture for the whole climb, not only at the key moment. Before, the Orientation hiker kept a heavy load to the end, which could read as strain in the control.

## Hands and bench: Gentleness (SOMA-M-T06B) and Calibration (SOMA-C-T06B)

- **Mechanism.** Just enough effort: steady enough to support, soft enough not to harm.
- **Implementation.** The hands open on "too loosely", close on "too tightly" and settle; the robin responds and is never hurt. Control: a scale is loaded, reads wrong and is tared.
- **Discrepancies.** None that contradicts the scripts. In the control the weight is placed about 2 s before its line and tare is pressed close to its line.
- **Changes.** The participant's own lap has realistic jeans and shoes, the sleeves cloth relief. Hands, bird, scale and timing unchanged.
- **Possible confounds.** A living, moving animal attracts attention and affection; a scale does not. In the own-hands version the arms differ in 6.7% of the view, by far the most of all scenes, because the bird or scale is so close; hand positions and times match. The bench version differs in 0.3%.
- **For approval.** If matching has priority, prefer the bench version.

## Garden: Patience (SOMA-M-T03A) and Synchronization (SOMA-C-T03A)

- **Mechanism.** Do your part, then wait; growth cannot be forced.
- **Synchronization, mechanism.** Parts that run at their own pace are brought into time with each other by small adjustments, without force.
- **Discrepancies.** Synchronization was shown as measuring and spacing pegs, which is not its theme. And in Patience, just after "they do not pull on the sprout" (14.5 s) he touched a seedling with a fingertip (24.5 s). From the seat this could look like handling or pulling it.
- **Changes, Synchronization.** He runs a drip line, sets three bamboo tippers under it and opens it (6 to 28 s). They fill and tip each in its own time ("Our thoughts move at one pace, our bodies at another", 56.1 s). At 74 to 77 s he goes along the taps
  ("small, careful adjustments until the timing clicks into place", 73.0 s). They tip 0.95 s apart at 84.5 s, 0.3 s apart at 92.6 s ("things that were slightly off begin to align", 82.0 s) and as one from 101 s. The hand movements and their times are the ones the scene already had.
- **Far slope (0.19).** Trees stand in the woods beyond the wall, the same in both conditions.
- **Changes, Patience.** His hand now comes near, stops short and withdraws. The vegetables are real leaf rosettes instead of faceted lumps.
- **Watering (0.13).** At 11 to 16.5 s, starting 1 s after its line (9.9 s) and over before the first bird call (20.4 s). The planting before it is a third quicker.
- **Remaining limits.** Nothing visibly grows, which fits the script.
- **Possible confounds.** The tippers move now and then for the rest of the session, while nothing but the gardener moves in Patience. They are small, silent and never tip in the window of an event that has a place. The Synchronization script has a contemplative
  tone of its own ("not about forcing everything into line"), and in both arms he then kneels and rests, so this pair may differ less in experience than the others.

## Veranda: Acceptance (SOMA-M-T04B) and Analysis (SOMA-C-T04B)

- **Mechanism.** The same object, held without the fist: the stone stays, the squeezing stops.
- **Implementation.** Fist at 31.9 s on "squeeze your hand into a tight fist" (32.0); opening at 51.0 s on "imagine opening your hand" (50.8); the stone stays in the palm. This is the closest match between words and picture in the set.
- **Changes.** The courtyard is richer (raked gravel, sedge, leafy shrubs) and the lap realistic, the same in both conditions. Hand, stone, recorder and timing unchanged.
- **Note.** A raked courtyard garden may suggest Zen practice to some participants, in both conditions. It was already the setting before this version.
- **Remaining limits.** The hand is animated, not tracked, so participants see "their" hand move without moving it.
- **Possible confounds.** The hand opens during the butterfly event (49.2 to 61.2 s) in both arms and competes with it for attention. Moving it would break the match with the narration. The control's record button is held with the same grip, but nothing in its script mentions tension.

## Opening the Senses (placeholder scripts)

- **Mechanism.** Open monitoring against counting and estimating.
- **Discrepancy.** Not SOMA wording. The mindfulness text says "You are free to look around. Follow whatever draws your attention"; the control text sends people to look for lamp posts "on your left-hand side", "on your right-hand side", benches and trees.
  Both directly instruct the head movements that the prototype measures.
- **Changes.** None: this needs new scripts.
- **For approval.** Keep it as a demonstration, or replace both texts with a validated pair.

## Narration and movement (`tools/test/timing.py`)

Every action is tied to its line. The test compares the posed figures with the caption times at 45, 120, 180, 417 and 720 s and with a cue sheet full of pauses, in all scenes and both conditions; the joints are within 3.5 cm of where they should be.
The river release starts 2.0 s after its line in every session of 2 minutes or more (before: about 12 s too early at 12 minutes).
In sessions longer than 2 minutes the events move away from the lines, because they keep their fixed fractions while the actions follow the words. Some actions then fall into an event window; the test lists them. For data collection choose one length and check its list.

## What a participant who follows the figure would score (`tools/test/compare.py`)

An imagined participant keeps the head exactly on the main figure for 120 s; the existing, unchanged scoring is applied. The two arms of a pair give nearly the same values, so following does not by itself create a difference between conditions. It does create one between scenes.

| Scene | Distance, m | Yaw range, degrees | Head rotation, degrees per min, mindfulness / control | Events scored as oriented |
|---|---|---|---|---|
| Mountain | 7.9 to 28.9 | -42 to 37 | 65 / 65 | butterfly |
| River | 6.8 to 11.1 | -27 to 22 | 31 / 28 | butterfly |
| Garden | 5.6 to 6.0 | 27 to 34 | 25 / 25 | butterfly; second bird already in view |
| Bench | 2.2 | -38 | 0 / 0 | butterfly |
| Own hands | 0.5 | 0 to 2 | 2 / 1 | none |
| Veranda | 0.4 to 0.5 | 1 to 7 | 15 / 16 | none |

Luminance and contrast of the picture agree between arms within 0.002 and 0.01 in all scenes. In the own-hands scene the figure fills 16.2% (SD 1.6) against 14.9% (SD 2.2) of the picture and the bird stands out a little more than the scale. That difference is the animal itself; matching it further would mean hiding the bird. The bench version avoids it.
**Veranda, hand opening during the butterfly.** With the head on the hand, the butterfly never comes closer than 37 degrees (0.13 gave a wrong figure here: its reference point lay beside the hand). A participant absorbed in the opening hand will miss it, equally in both arms. Compare this event between arms only, never between scenes.
The page saves the same angles for each real session as a separate diagnostics file.

## Differences between the conditions over time (`tools/test/windows.py`)

One value for the whole session hides when the difference happens. These tables look at each event window (120 s sessions, sampled every 1.5 s, captions; all values in `evidence/0.19/condition_differences.csv`).

Share of the picture that differs between the conditions, per cent:

| Scene | Whole session, mean (SD) | Bird 1 | Breeze | Butterfly | Cloud | Chimes | Bird 2 |
|---|---|---|---|---|---|---|---|
| Mountain | 0.38 (0.27) | 0.10 | 0.14 | 0.33 | 0.58 | 0.51 | 0.72 |
| River | 0.63 (0.13) | 0.68 | 0.68 | 0.69 | 0.68 | 0.71 | 0.50 |
| Garden | 0.14 (0.08) | 0.18 | 0.06 | 0.13 | 0.13 | 0.13 | 0.13 |
| Bench | 0.50 (0.44) | 0.34 | 0.31 | 0.96 | 0.42 | 0.31 | 1.59 |
| Own hands | 6.70 (3.40) | 5.90 | 5.34 | 9.78 | 5.51 | 5.41 | 15.84 |
| Veranda | 0.89 (0.41) | 1.13 | 1.67 | 0.88 | 0.58 | 0.55 | 0.55 |

Visible movement (change of luminance within 0.2 s, x 1000), mindfulness / control:

| Scene | Bird 1 | Breeze | Butterfly | Cloud | Chimes | Bird 2 |
|---|---|---|---|---|---|---|
| Mountain | 0.25 / 0.25 | 0.16 / 0.16 | 0.04 / 0.03 | 0.02 / 0.04 | 0.01 / 0.04 | 0.48 / 0.53 |
| River | 0.04 / 0.03 | 0.06 / 0.03 | 0.05 / 0.03 | 0.24 / 0.32 | 0.11 / 0.10 | 0.06 / 0.05 |
| Garden | 0.07 / 0.07 | 0.03 / 0.03 | 0.01 / 0.01 | 0.01 / 0.01 | 0.00 / 0.01 | 0.01 / 0.01 |
| Bench | 0.12 / 0.11 | 0.09 / 0.09 | 0.15 / 0.30 | 0.11 / 0.14 | 0.10 / 0.09 | 0.51 / 0.57 |
| Own hands | 0.81 / 0.77 | 0.60 / 0.45 | 1.68 / 3.56 | 1.10 / 1.01 | 0.43 / 0.38 | 6.28 / 8.64 |
| Veranda | 0.20 / 0.20 | 0.38 / 0.41 | 0.72 / 0.71 | 0.28 / 0.29 | 0.50 / 0.49 | 0.44 / 0.45 |

What this shows:

- **Own hands, second bird call (scored).** The free hand is moving (stroking the bird, or taking the weight away) just when the call comes. 16% of the picture differs and the control moves more. This is the largest competition with a scored event in the set. Moving the action or the event would break either the script or the schedule. This is one reason why the bench is now the main version.
- **Own hands and bench, butterfly.** The control moves about twice as much (the weight is placed). The butterfly has its own movement, one more reason to treat it separately.
- **River, chimes.** The figures lie and stand 5 degrees apart; the floating man moves a little more.
- **Mountain, garden, veranda.** The conditions stay close in every window. In the mountain scene the man crosses the view during both bird calls, equally fast in both conditions (2.9 and 3.7 degrees per second).
- Luminance never differs by more than 1%, contrast by more than 0.014, mean colour by more than 1.5 of 255 steps. Sound is the same recording at the same level; only the narration differs.

Not avoidable without changing a script, and therefore for your approval: a living animal against an instrument; lying against standing in the river; a heavy against a light pack; relief in the face of the mindfulness figures only.

## Sounds considered and left out

Footsteps, clothing, the pouring can and hand contact would be the only sounds that come from the figure. They would draw the head to him, overlap with the scored bird calls and chimes, and differ between conditions (a bag set down against a map unfolded). They were left out on purpose. Water and wind are the same recordings at the same level in both arms.

## How alike are the arms? (`tools/test/match.py`, figures for 0.19)

Share of the picture in per cent, seen from the seat in a 60 degree view, 40 moments of a 120 s session, mean (SD over moments). "Movement" is what changes within
0.2 s through the actor or object alone (water, clouds and grass are held still). Descriptive only; the size of a difference in the picture does not say how much it matters to a viewer.

| Scene | Movement, mindfulness theme | Movement, control theme | Difference between the two |
|---|---|---|---|
| Mountain | 0.15 (0.22) | 0.13 (0.21) | 0.37 (0.26) |
| River | 0.06 (0.09) | 0.07 (0.14) | 0.63 (0.14) |
| Garden | 0.06 (0.11) | 0.06 (0.11) | 0.14 (0.09) |
| Bench | 0.09 (0.08) | 0.11 (0.15) | 0.49 (0.44) |
| Own hands | 0.41 (0.93) | 0.61 (1.77) | 6.60 (3.41) |
| Veranda | 0.36 (1.09) | 0.37 (1.10) | 0.90 (0.43) |

River, measured by `tools/test/river.py`: the two men are never more than 1 cm apart along the path and their key times are the same.
Environmental sound is the same recording at the same level in both arms of every theme. The scripts of a pair differ in length: river 194 against 218 words, traveller 192 against 209.

## Not established

- Nothing here was seen by participants or run on a physical headset. `QUEST3_TEST_CHECKLIST.md` lists what to check on one.
- The browser voice speeds up or slows down by itself; only a recording with a cue sheet fixes the timing exactly.
- Perceived effort, danger, pleasantness, arousal and credibility of each arm are unknown. A short rating after each scene in the pilot would answer most of the questions above.
