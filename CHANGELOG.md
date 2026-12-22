# Changes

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
