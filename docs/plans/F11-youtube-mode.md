---
description: "YouTube mode in the OBS window: camera opening by default, room for subtitles, a countdown at the mark"
status: built
---

# YouTube mode (F11, part 1 of 2)

Part 2 (a new item): the end-screen layout (a new layout changes the layout count in many places), larger text, a
checklist, the description file and the corrected subtitle file.

**The user can:** press `Y` in the OBS window (or *YouTube mode* in Connect). The camera becomes an opening for OBS's own
camera (`C` still switches), the slide leaves a band at the bottom for subtitles, and `S` counts down 3, 2, 1 before the
mark.

**How** (in `12c-obs-window.js`).
- `youtube` and `ytWay` are kept with `way` and `color`: each mode keeps its own camera way. `Y` and `C` are ignored while
  the camera is recorded, and cancel a running countdown.
- `obsBandLayout`: the layout in the window less 14%; a camera of half or full screen keeps its full height. A slide's
  own camera element is measured after the pane has its new place.
- Countdown: the take, flash and row start after it. From Connect the OBS window reports the mark, and only then does the
  presenter view beep and say *Marked*.

**Not included:** setting OBS's size (1080p, 1440p or 4K is chosen in OBS), retake marks (F6), the WebSocket link.

**How we check it.** Unit test of the band. Browser flow: `Y` gives the opening above the band, the take starts after the
countdown, `Y` again brings the normal camera back.

- [x] mode, band, countdown  - [x] guide, release note
