---
description: "Demo mode part 2: hide, move and shrink the camera, pause, zoom and a title line while a demo is on"
status: building
---

# Demo controls (F17, part of Demo mode, F15-demo-mode.md)

**The user can**, while a demo is on: hide the camera, move it to the next corner, make it small; freeze the picture;
zoom into a part of it; put one title line under it. From the presenter view's Demo row, or by key.

**Not included (next part):** slide cues that start a demo, OBS scene switch, sound, YouTube chapter.

**How.** One look in `demoMode`: `{ cam: ''|'small'|'off', corner: ''|corner, paused, zoom: false|true, at: {x, y}, title }`.
It lives in the presenting window and goes with the `demo` message and the snapshot. It is reset when the demo goes off
or another window is chosen (the title text stays in its field until Stop sharing). Nothing is saved.

- **Camera:** applies to the OBS box (both branches of `obsWindow.place()`, so the cutout list records it; the stream stays
  open while hidden), to the first `.demo-cam` copy (others hide once a corner is chosen) and to the presenting bubble
  (CSS on the deck). The first Corner press goes on from the corner of the OBS camera, else of this browser's bubble.
- **Pause:** the presenting window keeps one still and sends it (`demo-frame {still}`) after every `demo` message, so a
  window that joins shows the old picture. No live frames and no new connection while paused. Class `is-paused` wins over
  `is-relay`. No picture yet: pause says so and does nothing.
- **Zoom 2x:** `at` is a fraction of the shared picture; the layer places the picture with `liveCropFit` (the Live screen
  crop), so every window and shape agrees. A click on the preview moves it; Shift+arrows move by a quarter of the shown
  part. The preview grows and outlines the shown part. Relay frames are 1920 wide while zoomed.
- **Title:** a centred pill at the bottom, at most 44 % wide (clear of a camera in either corner), `textContent`, ellipsis.
  Its field keeps its keys (`fieldKey`); Enter and Esc leave it.
- **Keys, only while the demo is on:** V camera on / small / off (only when a camera is on; else V as always), C next corner,
  K pause, Z zoom, Shift+arrows pan (not on a black screen). In the audience window they go to the presenting window
  (`demo-key {action}`; no action = O). Letter keys off: the buttons still work.
- Phone: unchanged.

**Check:** unit tests (cycle, reset, keys only while on, pan stays inside); the demo browser flow: controls change the
audience window, pause holds the picture also after a reload, the camera is back after the demo, typing in the title
runs no key; guide and release note.

**Steps:** - [ ] look and message  - [ ] layers  - [ ] row and keys  - [ ] tests  - [ ] guide
