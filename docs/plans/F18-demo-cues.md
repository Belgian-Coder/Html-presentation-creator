---
description: "Demo mode part 3: a slide cue starts the demo, the demo is its own YouTube chapter, OBS shows a demo scene, sound"
status: building
---

# Demo mode, part 3 (F18, part of Demo mode, F15-demo-mode.md)

**The user can** (part 3a):
- start a demo from a slide: the production cue `Demo: what to show | at click 2`;
- find the demo as its own chapter in the YouTube chapter list.

**Not included (part 3b):** an OBS scene for the demo, sound of the shared window, the real OBS recording.

**How.**
- **Cue.** `Demo:` (any case; kept as `Demo` in every language) stays a normal production cue: operator board, light, cue
  sheet. In the presenting window it also starts the demo when it goes to Go on the slide and click the talk is at, and a
  screen is chosen. With no screen chosen nothing changes. It starts after the message of the window that moved the talk
  is done (a clicker in the audience window). On Hold it waits for the release and starts only if the talk is still there.
  It does not start when the talk comes back: not from a later slide (the cue was done), not from a later click of the
  same slide (also for a backup slide), not after **O** off on the same click. Choose the screen before the cue's click;
  otherwise press **O**.
- **Chapter.** One demo is one chapter, named by the title line (its last words), else "Demo". The OBS window adds `demo`
  to its rows when the demo goes on or off; `youtubeChapters` reads it. The cue's words are never used (private, like
  notes). The 10 s minimum and the joining of equal neighbours stay. The cutout list leaves out a row that differs only
  in `demo`.

**Not included in 3a:** a demo mark in the editing markers list.

**Check.** Unit: the cue starts the demo only on wait/stand-by to Go with a screen chosen; chapters with a demo row,
a short demo, two demos, a title change while on. Demo browser flow: a `Demo:` cue at click 1 starts it, O ends it,
it stays off; the OBS window's chapter list has the demo. Guide and release note.

**Steps:** - [x] cue  - [x] chapter  - [x] tests  - [x] guide
