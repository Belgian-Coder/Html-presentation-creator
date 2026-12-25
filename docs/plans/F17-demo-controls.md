---
description: "Demo mode part 2: hide, move and shrink the camera, pause, zoom and a title line while a demo is on"
status: building
---

# Demo controls (F17, part of Demo mode, F15-demo-mode.md)

**The user can**, while a demo is on: hide the camera, move it to the next corner, make it small; freeze the picture;
zoom into a part of it; put one title line under it. From the presenter view's Demo row, or by key.

**Not included (next part):** slide cues that start a demo, OBS scene switch, sound, YouTube chapter.

**How.** One "look" of the demo in `demoMode`: `{ cam: 'on'|'small'|'off', corner: ''|corner, paused, zoom: 1|2, at: {x, y}, title }`.

- It lives in the presenting window, goes in the `demo` message (and the snapshot), and is reset when the demo stops being on
  (the title text stays in its field until Stop sharing). Nothing is saved; the camera look kept in this browser is not changed.
- Showing windows apply it to what a demo shows: the OBS camera box (`obsWindow.place()`, so the cutout list records it),
  the `.demo-cam` copies, and the presenting camera bubble (`.cam-bubble`, by CSS on the deck). Demo off: each is as before.
- Pause: the layer draws its current picture on the canvas and ignores new frames until resume; the stream keeps running.
  A window that loads during a pause shows the current picture (it has no older one) and then freezes.
- Zoom: CSS `transform: scale(2)` with `transform-origin` at `at` on video and canvas; the layer clips. The centre at first;
  a click on the presenter view's preview moves it; arrows move it by a quarter of the shown part.
- Title: a band at the bottom of the layer, `textContent` only, one line with ellipsis, readable at 1920x1080.
- Keys, only while the demo is on (else they keep their meaning): **V** camera on / small / off, **C** next corner,
  **K** pause, **Z** zoom, arrows pan while zoomed. In the audience window they go to the presenting window
  (`demo-key {action}`), like O. Next, Back and slide numbers stay blocked. Letter keys off: the buttons still work.
- Presenter view row: Camera, Corner, Pause, Zoom (all with `aria-pressed` or their state as words) and the title field.
- Phone: unchanged (Demo on/off only).

**Check:** unit tests of the look (cycle, reset, keys only while on, pan stays inside); the demo browser flow gets: each
control changes the audience and OBS windows, pause holds the picture, a reloaded window gets the look, after Back to the
slide the camera is where it was; guide pictures.

**Steps:** - [ ] look and message  - [ ] layers  - [ ] row and keys  - [ ] tests  - [ ] guide
