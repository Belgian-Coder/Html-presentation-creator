---
description: "Vertical 9:16 take for YouTube Shorts: camera above, the slide's words enlarged below, a few slides or one chapter"
status: built
---

# Vertical version for Shorts (F8, part 1 of 2)

**The user can:** in *Record a take*, choose **Vertical 9:16 (Shorts)**, pick the slides (a chapter, or from one slide
to another), and record. The video is 1080 x 1920: the camera large above, the slide below with its words enlarged. The
window says the planned time; the recording bar warns at 2:45 and after 3:00, the longest a Short may be
(support.google.com/youtube/answer/15424877).

**How.**
- New part `20e-editor-take-shorts.js`: pure `shortsLayout` (boxes, the crop, cover crop of the camera), `shortsRange`
  (names from first to last slide, chapters from `editorRoutes.chapterOf`), and `shortsComposer`.
- The take tab records as now (this tab, cut to the stage). The composer plays that share and the camera in two hidden
  videos, draws each frame on a 1080 x 1920 canvas, and the MediaRecorder records the canvas and the same sound mix.
  Segments, retake, the store and joining stay as they are, at the vertical size.
- Layout, top to bottom: camera 0-740 (cover crop, asked at 1280 x 720); slide box x 30-960, y 760-1440; below it and
  right of x 960 only the theme's background, where YouTube puts its title, buttons and captions.
- Enlarged, not shrunk: each slide is cut to its words and pictures (`slidePictures.contentBounds`, finished state, one
  crop per slide so clicks do not jump). Without contentBounds or for a full-bleed slide: the whole slide.
- No camera: the slide box moves to the middle. No camera bubble on the stage in this mode.
- A small live preview of the composed frame sits in a corner of the tab, outside the stage, so it is not recorded.
- Off unless chosen: the two 16:9 sizes work as before. `#?take=shorts&...` carries the mode.

**Not included (part 2, a new item):** making it from an earlier camera file (F5) and slides, subtitles burned into the
picture (part 1 offers the `.vtt` file as now), laying the slide out again in a tall shape.

**How we check it.** Unit tests: layout boxes stay inside the safe area, crop never cuts content, range and length
words. Browser flow with a fake camera: record two slides vertically; the file is 1080 x 1920, the camera colour is in
the top box, the slide in the lower box, the bottom strip is plain. A screenshot of one frame at phone size.

**Changed while building.** The share is cut with Region Capture, not Element Capture: the composer got no frames from an
element share in headless Chrome. So the bar hides until pointed at, and there is no live preview. The crops are measured
in the editor and travel in the tab's address. The browser check is `scripts/check_shorts_take.mjs` (real tab share);
its fake camera records black, so the camera box is checked by unit tests only.

- [x] layout, range, composer  - [x] window and bar  - [x] guide, release note
