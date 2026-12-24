---
description: Present with OBS: a clean recording window with a camera opening, cutouts per slide, and a set-up guide
status: built
---

# Present with OBS (F1, part 1 of 3)

Parts: 1. cutouts, clean window, guide (this plan). 2. YouTube mode with chapters. 3. the OBS WebSocket link.

**The user can:** press *Present with OBS* in the presenter view; a clean slide window opens. OBS captures it, keys out one
colour and shows the camera behind. A default camera place for the whole talk, another choice per slide.
**Not included:** browser source (it is a separate browser: no messages from the presenter view, so it cannot follow),
transparent windows (window capture does not keep them), the WebSocket link, YouTube mode, a ready scene collection.

**How it works.**
- **Camera: two ways**, chosen in the OBS window (key `C`), kept in this browser. *In the window* (default): the page draws the
  camera itself (`cameraBubble`, larger picture asked), so every place shows the face and OBS only captures the window.
  *Opening* (key colour): a flat key-colour shape; OBS puts its own camera behind it (keeps OBS camera filters; the camera
  source must be moved once per place, the guide and test picture give the box). A review showed that one fixed camera
  behind several openings shows the wrong part of the picture.
- A new window kind `obs` in `WINDOW_KINDS` (`audience: true, follows: true, single: true, capture: true`; `capture` keeps it
  out of "seen by the room" and the second-window wording). `?view=obs`, inside sized to 16:9 like the share window
  (`shareWindowPlan`); F11 on a second screen gives the full size. No bar, cursor, toasts or hints; laser and ink stay.
  Hold, black, white and the wait for the first slide cover the camera too. While it is open and the camera is in the
  window, this window owns the camera (V and *Turn on camera* elsewhere say so).
- **Camera place** `data-cam="place size shape"` on `#deck` (talk) or a `section.scene` (override), using the bubble's
  corner, size and shape words plus `off`, `beside-right`, `beside-left` (slide in 72%, camera panel beside it, nothing
  covered), `half` and `full`. Nothing set: `bottom-right m circle`. A slide with its own `fx-webcam` shows only that one
  (as an opening or live, the same way). One pure function `obsLayout(value, width, height)` gives the stage pane and the
  camera box; the stage moves into that pane as the split view does (`splitHost`).
- **Editor:** Slide tab *Camera in OBS* (this slide / whole talk), one undo step (`data-cam` in `UNDO_DECK_ATTRIBUTES`).
  Check my slides warns when a camera covers text or pictures. `deck.py validate` checks `data-cam`; `file-format.md`.
- **Keys** in the window: `C` camera way, `B` key colour (green, blue, magenta), `T` test picture.
- **Guide:** section in `docs/GUIDE.md`: OBS scenes, window capture, microphone, the two camera ways, keep the window
  visible (a covered window can freeze), black capture (turn off Chrome hardware acceleration).
- Menus: presenter *More › Connect* and *File › Windows*. Copies keep `data-cam`.

**How we check it.** Unit tests for `obsLayout` and the value parsing, the kind row, undo. A browser test opens `?view=obs`:
no controls, boxes match the layout, camera asked only in the window way, hold covers it, audience window unchanged.
A real OBS recording by hand stays open (OBS is not on the test machines).

- [x] window kind, camera, layouts  - [x] editor field, checks  - [x] guide, release note
- [x] a real OBS recording (OBS 33, 24 December 2026: each place, shape and frame) · [x] border and shadow
