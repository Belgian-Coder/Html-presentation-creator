---
description: "A calm zoom to the part of the slide that the current click brings, off by default"
status: planned
---

# Automatic zoom on what you talk about (F7)

**The user can:** switch on *Zoom on each click* for a talk. Each click that brings something new moves the picture
calmly to it; the first state of a slide shows the whole slide. Per slide: off. Where the choice is wrong: the click
item's existing *Zoom in on it on this click* field sets the zoom by hand, or says *No zoom here*.

**How.** Built into the existing `zoomOnStep` (`06-behaviours.js`, `data-zoom-in`), not a second zoom.
- `data-auto-zoom="on"` on `#deck` (the whole file; off by default), `data-auto-zoom="off"` on a slide,
  `data-zoom-in="off"` on a click item. An item with its own `data-zoom-in` wins.
- Auto area: the union of the layout boxes (offsets, as now) of the click items of this step; an item of a list takes
  the whole list, so a list moves the camera once. A click with only an effect step brings no item: no zoom. A pure
  helper gives level and shift: the area fills at most 85% of the slide, level at most 1.8, under 1.15 no zoom.
- Skipped: slides with a camera element, `fx-zoom-detail`, `fx-line-draw`, parallax or cube; slides with drawn ink;
  while the Z zoom is on; with reduced motion or *Calm motion*.
- Auto zoom does not dim the heading (`is-step-zoomed` stays for the hand-set zoom). The rest behaves as the hand-set
  zoom does today: a slide left while zoomed fades instead of gliding; each window works it out itself.
- Editor: two selects in the Slide tab, beside Camera in OBS (talk on/off; this slide follow/off), one undo step.
  ▶ Play shows it, since it already runs `zoomOnStep`. Confetti waits for the glide when auto zoom moved.

**Not included:** keeping the area clear of the camera opening (the guide says so), zooming on spoken words.

**Check:** unit tests of the helper; a browser flow: text, chart and picture click items each zoom, an item set to
*No zoom here* does not, off means no `--step-zoom`; `deck.py validate` and `file-format.md` know the attributes.

- [ ] playback  - [ ] editor selects  - [ ] guide, file format, release note
