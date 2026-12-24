---
description: "YouTube chapters from a recorded talk: a sync mark in the OBS window, then Copy YouTube chapters"
status: planned
---

# YouTube chapters (F2, part 1)

Part 2 (a new item): YouTube mode itself (opening camera as default, larger text, room for subtitles, end screen,
checklist and countdown, description and subtitle files). Retake marks are F6 and will use the same log.

**The user can:** record in OBS, press the sync mark when recording starts, give the talk, then press
*Copy YouTube chapters* and paste into the video description: `00:00 Title` lines that YouTube accepts
(first at 00:00, at least 3, each at least 10 s).

**How.** Builds on the OBS window's log (F4: take, time since mark, slide).
- The mark (`S`, or *Connect* in the presenter view) works in every camera way, not only *Add me later*. The log
  records each slide change in every way; `sessionStorage` keeps it over a reload. The cutout list stays for `later`.
- A pure helper `youtubeChapters(rows, titleOf)`: rows of the last take; a chapter starts where the slide title differs
  from the one before (slides with the same title are one chapter); times in whole seconds; the first is 00:00
  (time before the mark is not in the video's list: the guide says to press the mark at the start of the recording);
  a chapter shorter than 10 s is merged into the one before (the first one into the next); going back to an earlier
  slide makes its chapter again only when it lasts 10 s. Under 3 chapters: a message says so, nothing is copied.
  Times of an hour or more read `1:02:03`.
- A presenter view button in *Connect* (shown while the OBS window is open and marked): the OBS window sends the text
  back and the presenter view copies it; when the clipboard refuses, it saves `<talk>-chapters.txt`.
- Offset: the video starts before the mark by a few seconds. The guide: press the mark right after *Start Recording*.

**Not included:** editing the video, pauses cut out later (F6), description text, subtitles.

**Checks:** unit tests for the helper (merge, first at 00:00, under 3, hours); the r346 flow: mark, two slides, rows exist.

- [ ] helper, mark in every way, button  - [ ] guide, release note
