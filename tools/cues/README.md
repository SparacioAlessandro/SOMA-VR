# Cue sheets for the released SOMA theme recordings

With these files the scenes play with the narrator's own voice, and the figures follow it.

**Use.** Download both recordings of a scene from the SOMA library (for the river: `SOMA-M-T05B.mp3` and `SOMA-C-T05B.mp3`). In SOMA-VR choose the scene, open **Or both conditions at once**, and select the two recordings together with their two cue sheets. Then choose a condition, or **Random, hidden**. The recordings are not part of this repository. Each sheet carries the identifier of its file, so it works only with the release it was made for.

| Folder | What it does | When |
|---|---|---|
| `tools/cues/` | Each action follows its own words | Demonstrations |
| `tools/cues/same_times/` | Every action starts at the same second in both conditions, midway between the two | Studies that compare conditions |

**Why two sets.** The two texts of a pair are read with different rhythms. If every action follows its own words, the same action comes on average 2.1 s earlier or later in one condition than in the other (SD 1.9, at most 7.2 s, 27 actions). In the second set it comes at the same time, on average 1.1 s (at most 3.6 s) away from where the words would put it.

## How the times were found
Two independent ways, on one computer, without any AI model:

1. **Pauses.** Which pauses fall between sentences, judged from the length of the sentences.
2. **Sound.** The recording compared with a rule-based synthetic voice (eSpeak NG) that reads the same text (dynamic time warping).

They agreed within 0.15 s for 209 of 212 sentences. The other three, in `SOMA-C-T06B`, follow a sentence without a clear pause; their times come from the second way and from the dip in the sound. **Nobody has checked the times by ear.** Before a study, play each scene once and listen.

`tools/test/recordings.py` loads all recordings and sheets as a researcher would and plays one hidden session to its end. `make/` holds the scripts; the paths in them are those of the computer they ran on.

## Loudness
The released control recordings are 8 to 13 LU louder than the mindfulness ones, and by calculation the sounds of the river are louder than the quieter voice (about −28 against −32.5 LUFS). SOMA-VR 0.19 therefore plays every recording at −25 LUFS and lowers the steady sounds of the place by 8 dB, equally in both conditions. The files are not changed, and the values are saved with each session (`meta.narrationLevel`). `?level=0` switches this off.

## The voice covers the scored sounds, unless you choose the quiet stretch
The three sounds used for orienting come at fixed times. With these recordings, part of each sound falls on speech, and not equally in both conditions. Share of the first 2 s of each sound that falls on speech, mindfulness / control:

| Scene | Bird 1 (20.4 s) | Chimes (78.0 s) | Bird 2 (94.8 s) | Pauses of 1 s or more shared by both voices |
|---|---|---|---|---|
| Mountain | 40 / 78% | 48 / 66% | 98 / 100% | 25.7, 41.2, 66.3, 71.8, 83.5 s |
| River | 90 / 60% | 50 / 90% | 17 / 68% | 19.5, 88.0 s |
| Garden | 100 / 42% | 97 / 68% | 80 / 78% | 7.6 s |
| Bench, own hands | 56 / 100% | 97 / 100% | 100 / 87% | none |
| Veranda | 37 / 84% | 49 / 81% | 0 / 39% | 52.8, 81.4, 94.7 s |

A difference between conditions in turning towards a sound could then come from hearing it less well. **For studies tick “Quiet stretch of 50 s after the recording”** (or add `?quiet=1`). The two bird calls and the chimes then come 8, 23 and 38 s after the recording ends, at the same seconds in both conditions. The breeze, the butterfly and the cloud stay where they were. Without the quiet stretch, do not compare orienting between conditions with these recordings.

What changes with it: sessions are 50 s longer, the sounds come after the message and not during it, and orienting then measures what remains after the introduction. Whether this is the right moment is a decision for the principal investigator, before preregistration.
