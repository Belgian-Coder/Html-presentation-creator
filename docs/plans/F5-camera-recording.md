---
description: "Record the camera and microphone as their own file beside the OBS recording, lined up by the sync mark"
status: built
---

# Separate camera recording (F5)

**The user can:** in *Add me later*, press `R` in the OBS window (or *Record camera* in Connect) to record camera and
microphone as their own file, and `R` again to stop and save it. `S` (flash and beep) lines it up with OBS.

**Who records.** The app. OBS writes only the composed picture (a second file needs a plug-in). Only in `later`: there
OBS shows no camera, so the browser can have it. In the other two ways `R` says to choose *Add me later* first.

**How** (builds on F4 and F2, on this branch; new part `12c-obs-camera-record.js`, presenter-only, `obsRecorder`).
- Plain `getUserMedia`: 1920x1080/30 ideal, the chosen microphone, echo cancellation, noise suppression and auto gain
  off. Not `microphone.openLive`: its mixed track never ends, so a lost microphone would go unseen.
- `videoMimeChoice` moves to a shared part. MP4 first (free DaVinci Resolve on Windows does not open WebM; say so
  when only WebM is there). 8 Mbit/s, about 3.6 GB an hour.
- **Crash safe:** 1 s chunks go to IndexedDB (`<deck>-camera`, the owner deck for a preview copy), never held in memory.
  `storage.persist()`; a warning under 5 GB free. A stopped take is saved by the **presenter view** (same store, so no
  download bar over the OBS window) and kept until the next recording; an unsaved one stays until it is saved.
  *Save camera recording* in Connect gives it again, also after a crash. No questions to answer.
- **Full disk, lost or busy camera:** the recorder stops, keeps what was written, and says why ("close the camera in OBS").
- **Seeing that it runs:** the OBS window draws nothing. It sends state each second; a chip in the presenter view shows
  time, size and picture size, says to check OBS's red dot, and says when the OBS window went quiet (3 s).
- **R:** in `later`, idle: start; recording: stop and save. In the other ways: the chip says to choose *Add me later*.
- **Line-up:** each `S` during a recording stores the camera file's time; saved beside the video as
  `<name>-camera.csv` (`take,time_s`, approximate). The beep in the camera's sound is the exact line-up.
- Closing the OBS window stops the take; up to the last second is lost. It is still there to save.

**Not included:** recording without the OBS window, pause, retake markers (F6), joining the files, Safari/Firefox.

**How we check it.** Unit tests: marks file, chip text. Browser flow with a fake camera and mic: `R` in `later` records,
chunks land in IndexedDB, reload still offers the take, the save is a video; other ways refuse.
`scripts/measure_camera_sync.mjs`, real Chrome, 20 minutes, a canvas and a tone that flash and beep together at both
ends: ffmpeg measures the offset at the start and at the end (within 100 ms). One clock only: drift between a real
camera and microphone, and Resolve itself, stay for the owner's trial, and the guide says so.

- [x] recorder, keys, chip, Connect rows  - [x] guide, release note  - [x] 20-minute measurement (test picture and tone: sound within 52 ms at both ends, file length within 16 ms)
