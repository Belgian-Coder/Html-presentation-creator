---
description: "Retake and long-silence markers for a talk recorded in OBS: one list, as text and as an EDL for DaVinci Resolve"
status: built
---

# Markers for retakes and long silences (F6)

**The user can:** press `A` (again) in the presenter view (key or button) or in the OBS window when a sentence
goes wrong. After the talk, *Save markers* in Connect saves `<talk>-markers.txt` (times since the sync mark: slide
changes, retakes, long silences) and `<talk>-markers.edl`, which DaVinci Resolve imports as timeline markers.
Nothing is cut.

**How.** The presenter view owns the marks; it already keeps the OBS window's take log (`obsWindow.peer()`).
- Marks are `{ at: Date.now(), kind, length }`, kept in `sessionStorage`, never written into a file or copy. A file
  takes the last take: `at >= log.start`, time = `at - log.start`. `A` in the OBS window sends `obs-again`, so it also
  works during Hold. Before the sync mark `A` says to mark first. A toast and a count show that it worked.
- Silences (new presenter-only part `12c-obs-silence.js`): while a take runs, the presenter window reads the chosen
  microphone (`microphone`'s device; echo cancel, noise suppression and auto gain off) with a ScriptProcessorNode, so
  a covered window is not throttled. A pure helper turns levels into silences: below max(fixed floor, a share of the
  speech level seen so far) for 3 s or more, only after speech was heard once. No microphone or permission: a note in
  Connect, no silence markers. The sound is not stored or sent.
- A switch in Connect, *Find long silences* (on by default), under its own storage key.
- Files: pure helpers `obsMarkerList(rows, marks, start, titleFor)`, `obsMarkerText`, `obsMarkerEdl`. EDL: CMX3600,
  timeline start 01:00:00:00, whole seconds (frame 00), titles without `|` and line breaks, cut to 60 characters;
  retake red, silence yellow, slide blue. A retake marker sits 5 s before the press.
- Guide: press `S` right after *Start Recording*; a pause in OBS shifts later markers; exact at whole frame rates.

**Not included:** cutting, other editors' own marker files (the text list serves them), markers outside OBS,
phone remote and Stream Deck buttons.

**Check:** unit tests (silence helper, list, text, EDL); browser flow r346: `S`, `A`, both files hold the retake;
import the EDL in DaVinci Resolve (needs the owner's screen to be free).

- [x] retake key and button, files  - [x] silence detection  - [x] guide, release note

The owner released it without the DaVinci Resolve import check (24 December 2026).
