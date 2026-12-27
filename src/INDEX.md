# src/INDEX.md

Made by `python build.py --index` (a plain build writes it too). Do not edit. Start here, then open only the part you need.

- Parts are in build order. All `js/` parts are ONE script: a name defined in an earlier part is visible in every later one.
- Each part starts with header lines (`//@`, `/*@`, `<!--@`): what it holds, what it uses, where it sits. The build drops them.
- Tags: `[editor]` and `[presenter]` are between the EDITOR-ONLY / PRESENTER-ONLY marks (left out of a copy without them).
- A part marked DATA is a big block of encoded data: never read it, search it with grep if you must.
- What a part holds: `grep -n "word" src/PARTS.md` (one line per part, in build order, with its size). Do not read PARTS.md whole.
- Which part defines a name: `grep -n "name" src/NAMES.md` (one line per part; methods as `Owner.method`). Do not read NAMES.md whole.

## Tasks: where to look first

Each line: the symbol that owns the work, its main callers, and the test that can fail. A name in backticks is checked by `python build.py --index --check`.

- **Save a copy** (Save as, a copy without the editor or the presenter view, a copy with some slides, a new presentation): `editor.buildCopy` (17-editor-save.js) clones the model and runs `applyCopyPolicy` (13-copy-policy.js: what each kind of copy may keep) and `pruneAssetsOf` (15-images.js); `editor.serialize` (17-editor-save.js) is the one finalizer that writes every copy, New presentation included (New passes a function that makes the clone a fresh deck). Callers: `editor.exportWithout`, `editor.exportWithoutEditor`, `editor.saveAs`, `editor.newPresentationFile`, `editorShowPack.save`. Some slides only: `narrowToSlides` (13-copy-policy.js). What leaves with this copy (the receipt in the Save a copy windows and the Share and export cards): `editorCopyReceipt.of` (20e-editor-copy-receipt.js) reads `editor.buildCopy` and what `applyCopyPolicy` returns; a new COPY_POLICY row needs a line in `COPY_RECEIPT_KEYS`. Tests: `tests/copy-policy.test.mjs`, `tests/copy-pipeline.test.mjs`, `tests/copy-receipt.test.mjs`.
- **Change layout** (Slide › Change layout): `editor.changeLayout` (17-editor-slides.js) inserts the new layout with `editor.insertSlide`, carries the title and texts over (the texts come from `editorLanguages.unitsOf` (17-editor-languages.js), the translation list's discovery; texts with no place go to the speaker notes), then removes the old slide with `editor.detachSlide`. The window comes from `editor.openTemplateDialog`. No unit test: try it in the editor (E), then Ctrl+Z.
- **Slide order in the file** (insert, move, bring back, New, copy with some slides): `placeSlide` and `slideBannerOf` (13-copy-policy.js). Banner numbers are written when a copy is made (`renumberSlideBanners`).
- **Cue visibility** (what the audience sees after each click): `cueAccess.hidden` and `applyCueState` (06-behaviours.js), `stepsOf` (03-helpers.js). The style sheet reads `data-cue-early` (set by `cueAccess.markEarly`) for items shown before their click; the effects are listed only in `SHOWN_BEFORE_CLICK` (03-helpers.js). Users: `readingText.read` (reading view), `productionCues.of` (cue sheets), the presenter view. Test: `python test.py --full` (cue_parity).
- **Ctrl+S, Cancel and reload** (the save that must not overlap another): `editor.saveNow` (17-editor-save.js) runs its work in `saveTransaction` (17-editor-save-transaction.js): one save at a time in this tab, in the order asked, the file lock held until a cancelled write is over; `editor.reloadAfterSave` (17-editor-save-pick.js) reopens the page. Test: `tests/save-transaction.test.mjs`.
- **Cue sheet rows** (printout and show pack): `cueRowsOf` and `cueTableHtml` (10-speakers-cues.js); sources `cueSheet.rows` (live) and `editorShowPack.cueSheet` (model). Test: `tests/shared-helpers.test.mjs`.
- **Reading text** (reading view and Save a reading version): `readingText.render` and `readingText.context` (16c-reading-text.js); the saved file adds pictures, effect tables and the page in `readingVersion.build` (17-editor-reading-version.js).
- **Add an effect**: `effects.push({ name, selector, build, enter, step })` in a `07-fx-*.js` part (the list `effects` is in 07-effects-registry.js); its look in `css/effects-*.css`; its words for the reading version in `readingVersion.effectHtml`; a layout for it (next line). Test: `python test.py`, `theme_check.mjs` when colours change.
- **Add a layout**: one `<section class="scene" data-name="template-NAME" data-category="..." data-keywords="...">` in `templates/layouts.html`, its CSS in `css/slides.css`. The + New slide window (`layoutFinder`, 17-editor-layouts.js) finds it by itself. Test: `python test.py`.
- **Add an interface text**: `ui('some.key')` in JS or `data-ui="some.key"` in markup; the English text goes into `data/ui-texts.html` (one JSON entry, next to related keys). `ui` is in 04-texts.js. Test: `python test.py --quick`.
