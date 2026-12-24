---
description: Change layout puts the old chart or table where the new layout's example stood
status: built
---

# Change layout: the old chart or table takes the example's place

**The user can:** change the layout of a slide with a chart or table and get one chart or table, not the old one beside the example.
**Not included:** merging the example's words into the old chart; swapping a chart for a table.

**How it works.** `placeWhole` (17-editor-slides.js) puts the old element where the layout's example of the same kind stands.
Only the example goes. It is the layout's, never the user's. The old element is never dropped or changed, so no check for "was it typed in" is needed.
That check was what failed three reviews in 1.0.10.

**Cases** (each in tests/change-layout-swap.test.mjs): untouched, typed, a replaced word, pasted, translated, settings changed,
linked data table, short labels, table for table, chart against table (no swap), layout without one (appended), effect's data table (kept), freely placed.

**Check:** the tests above, and Slide › Change layout on a chart slide in the editor.
