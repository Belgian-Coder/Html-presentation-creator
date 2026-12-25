---
description: "Demo mode: one key switches from the slide to your shared window or screen, with the round camera staying on top"
status: building
---

# Demo mode (F15)

**The user can:** choose a window or screen once before the talk, then press **O** or **Demo** on any slide: the slides
show that window full size, with the camera (or the *Add me later* opening) where the slide had it. Press again: the
same slide and click.

**How the picture travels (experiment, 2026-12-24).** A local WebRTC connection, signalled over the window messages,
works between two `file:` windows that cannot reach each other: 1920 x 1080 at 27 to 28 pictures a second in each of two
receivers, first picture within 0.5 s, about 5 Mbit/s, host candidates only (no server). It needs `contentHint = 'detail'`,
`degradationPreference = 'maintain-resolution'` and `maxBitrate = 20e6`; with the defaults it arrives at 1280 x 720 or
less. A `getDisplayMedia` picture arrived the same way (1904 x 928 at 28). So: the stream itself where the window can be
reached (http, https), else WebRTC, else the JPEG relay when WebRTC does not connect within a few seconds. Measured in
headless Chrome on the Windows VM; a covered presenting window is checked with the real OBS recording.

**How.** A deck-wide layer, not a slide effect.
- A shared core is cut out of `liveScreen` (stream, outputs, attach, WebRTC, relay; today it needs a slide element); Live screen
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

- [x] 2: demo controls (plan: F17-demo-controls.md)
- [x] 1b: side by side, camera on a slide, phone button
- [x] experiment  - [x] shared core and state  - [x] layers in output windows  - [x] button, key, row, blocks  - [x] stops and warnings  - [x] guide
