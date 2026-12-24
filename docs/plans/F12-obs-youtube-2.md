---
description: OBS YouTube mode part 2: end screen, checklist, description file and subtitle files timed to the recording
status: planned
---

# YouTube mode, part 2 (F12)

**The user can** (all in YouTube mode, F11):
- end the talk on a YouTube end screen: free places for two video cards and a subscribe button;
- see a short list before the sync mark;
- save the video description: title, chapter lines and the slides' links;
- save the corrected subtitles timed to the recording.

**Not included:** the OBS WebSocket link, retake marks (F6), drawing the end-screen cards (YouTube adds them),
editing transcript words (the Transcripts window already does).

**How it works.**
- **End screen** (key `E`, and a Connect row sending `end`): after the last slide the OBS window shows the talk's title with
  two empty 16:9 places and one empty circle, placed as in YouTube's "2 videos + subscribe" template; no camera over them.
  No counter shows in the video: the guide says to leave it 20 s (YouTube needs 5 to 20 s and a video of at least 25 s). Pure `obsEndLayout(width, height)`.
- **Checklist:** a card when `Y` turns the mode on: start OBS recording, pick the microphone, place the camera (`T` shows
  the box), keep the window visible. Plain reminders, nothing detected. Closed by its button or by `S`; never in a take.
- **Description** (Connect in the presenter view): title, blank line, `youtubeChapters` of the last take (left out under
  3 chapters), then each link once from the slides in that take's `log.rows`. A `.txt`. Pure `youtubeDescription`.
- **Subtitles** (Connect): transcripts that overlap the take (the test in `16-transcript-rows.js` `offerForTake`), moved
  with `transcriptForTake(lines, item.at, [{ at: log.start, ms }])` before `subtitleCues`; every language, `.srt`.
  0:00 is the sync mark, not OBS's start: the toast and guide say to trim the video at the end of the countdown.
  The take's start lives in the presenter tab's `sessionStorage`: save before closing it.
- **Larger text** moved to its own item (it re-lays out every slide and needs overflow handling).

**How we check it.** Unit tests for `obsEndLayout`, `youtubeDescription` and the shifted subtitles. One browser flow with
both windows (`?view=obs` and presenter), transcript lines put in IndexedDB first: `Y`, `S`, `E`; the places don't overlap
and the two saved files start right. A real OBS recording by hand stays open.

- [x] description and subtitle files  - [x] end screen  - [x] checklist  - [x] guide, release note
