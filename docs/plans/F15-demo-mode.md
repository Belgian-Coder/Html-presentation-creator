---
description: "Demo mode: one key switches from the slide to your shared window or screen, with the round camera staying on top"
status: planned
---

# Demo mode (F15)

**The user can:** choose a window or screen once before the talk, then press **O** or **Demo** on any slide: the slides
show that window full size, with the camera (or the *Add me later* opening) where the slide had it. Press again: the
same slide and click.

**First, an experiment (decides how the picture travels).** From a file on disk, Chrome keeps the windows apart, so
Live screen's relay is what they get: JPEG, 1280 px, about 10 pictures a second, too soft for a recording. Try a local
WebRTC connection (signalling over the window messages) between two `file:` windows: size and frame rate at 1920 x 1080.
If it fails: raise the relay's size and rate for the OBS window, and say that http(s) records best.

**How.** A deck-wide layer, not a slide effect.
- A shared core is cut out of `liveScreen` (stream, outputs, attach, relay; today it needs a slide element); Live screen
  and Demo both use it. Relay frames go only to outputs without the stream itself.
- The presenting page holds one prepared stream (*Demo: choose screen*, from that click). **O** or **Demo** with nothing
  chosen says so; it never opens the picker by itself. O is in `KEYS` with its text; the button works with letter keys off.
- The demo app has the keyboard, so the way back is the **Demo button** in the presenter view (part 1) or the phone (1b).
- During a demo, next, back and slide numbers are blocked (keys, clicker, phone, Stream Deck), self-advancing slides
  wait and the hidden slide's media pause: the return is the same slide and click, and the YouTube chapter rows stay right.
- The layer (video and canvas) fills the window over the stage, under the camera bubble; black and Hold cover it, and
  after Hold the state is sent again and the video restarted. The snapshot carries on/off; the stream is attached after
  each window's hello.
- OBS window: `obsWindow.place()` gives the demo's layout, so the cutout list records it. A corner or slide-placed camera
  stays; beside, half and full become a corner; off stays off.
- Stops: *Stop sharing*, the track ends, the editor opens, the presenter view or page closes, the last slide's end. The
  slide stays under the layer, so no black frame. A muted track (app minimised) gives the presenter a warning.
- The presenter view shows what is shared (Window, Tab or Screen, with a preview: Chrome gives no title) and warns for a
  window or screen that the presentation may be visible in it (mirror).
- New message types go into `OWN_MESSAGES` / `WINDOW_KINDS`.

**Parts.** 1a (first): experiment, shared core, state, audience and OBS layers, Demo button and O, blocked navigation,
all stops, warnings, guide. 1b: side by side (one layer over both panes), a camera placed on a slide outside OBS, a slide
with its own Live screen, phone button. 2: hide, move, shrink the camera by key, pause, zoom, title line. 3: slide cues,
OBS scene switch, sound, YouTube chapter.

**Not included:** recording inside the app, cropping, sharing from a phone.

**Check:** unit tests of the state (on/off, stops, outputs told, blocked navigation); a browser flow with a fake
`getDisplayMedia` stream from a file on disk: presenter and OBS window, three switches, same slide and click after,
corner camera not moved, Hold and black mid-demo, output reloaded mid-demo, full and off camera, track end; then a real
OBS recording with 3 switches.

- [ ] experiment  - [ ] shared core and state  - [ ] layers in output windows  - [ ] button, key, row, blocks  - [ ] stops and warnings  - [ ] guide
