# Visual evidence, 0.14

Rendered on a computer without a graphics card, 120 s sessions. A headset shows a wider view and real depth.

- `before_after_1..3.jpg`: the seated view, 0.13 against 0.14, every scene, both conditions.
- `closeups.jpg`: hands, contacts, faces and water, much closer than a participant can get.
- `river_release.mp4`, `backpack.mp4`, `fist_opens.mp4`, `bird.mp4`, `garden.mp4`: the main actions, 12 frames a second.
- `condition_differences.csv`: the two conditions of every scene compared every 1.5 s (`tools/test/windows.py`).

## Defect register

| # | Scene | What was seen | State in 0.14 |
|---|---|---|---|
| 1 | Bench | The wrist broke out of the sleeve when the hand bent (both conditions, about 56 to 62 s and 95 to 103 s) | Corrected: the wrist follows the forearm, sleeves end in cuffs |
| 2 | Bench | A lamp post stood exactly behind the head | Corrected: post moved 0.95 m |
| 3 | Bench | The face looked stern in a scene about gentleness | Corrected: relaxed face, lowered lids, the same in both conditions |
| 4 | Mountain | Shoulder straps were flat black slabs that sank into the jacket or stood off it | Corrected: straps follow the measured surface of the jacket |
| 5 | Mountain | Fists closed on air beside the straps | Corrected |
| 6 | Mountain | The meadow turned into a smooth, smeared lawn beyond 13 m | Improved: grass clumps out to 54 m. Slopes further away stay smooth |
| 7 | River | Dry clothes in the water | Corrected: uneven wet line, darker cloth, shine; all wet after lying down |
| 8 | River | He lay on the surface like on a table | Corrected: 4 cm deeper, the surface dips and rings around him |
| 9 | River | A green strip beside the floating body (made while fixing 8) | Corrected |
| 10 | Garden | The seed packet floated under his fist like a tray | Corrected: lies on the thigh under an open hand |
| 11 | Garden, control | The bamboo cane passed through his thigh | Corrected: lies across both thighs |
| 12 | Garden | Smooth soil, water as a glass rod | Corrected: clods and stones, drops, splash, larger wet patch |
| 13 | Veranda, own hands | Held objects looked pasted on | Improved: shade where they touch the skin |
| 14 | Veranda, own hands | White finger ends | Corrected |
| 15 | Veranda | Diagnostics pointed beside the hand, not at it | Corrected |
| 16 | All people | Hair is a solid shape with a sharp edge | Open |
| 17 | All people | Eyes do not turn by themselves, only with the head | Open |
| 18 | Mountain | The jacket does not crease under the straps; the bag is one solid shape that sags a little | Open |
| 19 | River | Water is not simulated: rings and dip are drawn, his arms do not disturb the surface | Open |
| 20 | Bench | The face lies in tree shade and is hard to read from the seat | Open: changing the light would change the shared garden |
| 21 | Garden | Lettuces and seedlings are simple up close | Open: not visible from the seat |
