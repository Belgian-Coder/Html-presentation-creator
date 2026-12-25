---
description: "Demo mode part 3b: OBS switches to a demo scene while a demo is on and back after it; the shown app's sound is recorded by OBS"
status: building
---

# Demo mode, part 3b (F19, part of Demo mode, F15-demo-mode.md)

**The user can:** in *Link with OBS*, give a **Scene during a demo**. While a demo is on, OBS shows that scene. After
the demo, OBS shows the scene it had before.

**Not included:** making scenes or sources in OBS; sending the shown window's sound through the presentation; the
recording in real OBS with pictures (F20: it needs a connected desktop, this computer's session has none).

**How.** In `12c-obs-link.js` (presenter-only). `updatePresenterView` calls `obsLink.demo()`, so every change (on, off,
pause, Hold, black) is seen.
- A select outside the form, kept per deck in this browser (`localStorage`). It lists OBS's scenes once linked. "No
  change" (the start): a demo changes nothing in OBS. A new choice counts from the next demo.
- The demo scene shows only while the demo is on and not paused, held or blank: OBS may capture the app itself there,
  so pause, Hold and black must take it off the recording. Then OBS shows the scene it had before.
- Switching back happens only when OBS still shows the demo scene (one picked by hand stays).
- The program scene is followed by OBS's events. One scene request at a time, the last one asked wins.
- An `OBS:` cue that changes while the demo scene shows becomes the scene to come back to.
- Unlink or a closed link forgets all of it and changes nothing. Closing the presenting page switches back as far as
  the browser still sends it.
- A demo scene OBS does not have: the "no scene named" message, at linking and when chosen.

**Sound.** OBS records the shown app's sound through Desktop Audio or through the demo scene's Window Capture with
*Capture Audio*: use one, not both. The presentation asks no sound and plays none. Guide line.

**Check.** Unit tests with a stand-in OBS socket: on and off, pause, Hold, black, hand-picked scene, cue during a demo,
quick off and on, late answers, link closed mid-change, link during a demo, no choice, missing scene. A trial against a
real OBS (portable copy, own settings): the scene switches and returns in a recording.

**Steps:** - [ ] scene switch  - [ ] field  - [ ] tests  - [ ] guide, release note  - [ ] real OBS trial
