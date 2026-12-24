---
description: "Add me later: record with an empty cutout in the OBS window and put your head in afterwards"
status: built
---

# Add me later (F4, part 1 of 2)

Parts: 1. this plan: the empty cutout in a key colour, what an editor needs to fill it, the guide.
2. A really transparent opening (found in real OBS: which format keeps alpha, size, editors; or why not).

**The user can:** choose *Add me later*; no camera is asked. Every slide keeps its cutout empty, in the key colour, at the
place and size `data-cam` gives. The choice is kept in this browser. Afterwards they put a separately recorded head
behind the recording with a free editor.

**How it works** (builds on `obsWindow`, `obsLayout`, the *opening* way that already exists).
- A third camera way `later` in the OBS window: `C` cycles window → opening → later → window. Looks like *opening*
  (same flat colour, no camera asked); it adds the two things below. Menu/tooltip text and guide name it *Add me later*.
- **Sync mark** (`S` in the `later` way): the window flashes white for 120 ms and plays a short beep (Web Audio). The flash
  is in the OBS recording; the camera's microphone hears the beep. One clap line-up in the editor. It starts the cutout log.
- **Cutout list** (`L`): downloads one `.csv`: `time_s, slide, x, y, width, height, shape` in recording pixels (window size),
  a row at the mark and each time the box changes (slide, click, black, hold; a row with width 0 when there is none).
  Time counts from the mark. No file without a mark: the window says so (in the box, like today's test text).
- **Mask pictures**: not part 1. The list and the test picture (`T`) give the boxes; the editor's own crop uses them.
- **Key colour clash**: entering `later`, compare the theme colours of the deck (CSS custom properties used by the slides)
  with the key colour; when one is close, the box says "<colour> is also on your slides: press B". `B` picks the next.
  Pictures and videos are not checked (the guide says so).
- Edges: the box has no border, shadow or soft rim in this way (check the CSS of `.obs-cam`).

**Not included:** transparency (part 2), recording the camera in the app (F5), markers (F6), automatic line-up.

**Checks:** unit tests for the key clash and the list rows; a browser check of `?view=obs`: `later` asks no camera,
S then slide changes then L give the right rows. A real OBS recording with a camera filled in by ffmpeg's colorkey,
made on this computer (OBS is installed here); a real video editor stays for the owner's machine and is said so.

- [x] way, mark, list, clash  - [x] guide, release note
- [x] real OBS recording, pictures in the guide (part 2)
- [ ] a video editor (DaVinci Resolve gave no scripting connection; only FFmpeg composites were made)

Part 2 result (24 December 2026, OBS 33.0.1, window capture with client area): BGRA + Color Key filter + Custom Output
(FFmpeg) in MOV keeps alpha. qtrle about 2 GB an hour on still slides, ProRes 4444 about 90. The app needs no change.

Changed after the plan review: the presenter view sends the mark and saves the list (Connect), rows are in recording
pixels and fractions, no words in the opening during a take, the key clash reads computed colours.
