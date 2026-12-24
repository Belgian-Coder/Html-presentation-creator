# The presentation file: anatomy

How the single HTML file is built, so you can edit it directly. Slide markup is in `features.md`.
**(unverified)** marks facts that were inferred, not tested.

## 1. Big picture

- One HTML file: CSS, slides, JSON data blocks, base64 fonts and media, one big JS function. No network.
- Slides use a fixed **1600 x 900 px** stage, scaled to the window.
- The script keeps a copy of the page as loaded. The editor edits that copy and Save writes it back. Whatever the script
  adds at run time is never saved (section 10).
- About 3.8 MB, almost all in `deckFonts`, `deckAssets` and the packed style sheet and script (very long lines). Read the
  file through `deck.py` (`info`, `slides`, `show-slide`, `block`); never print or grep those parts.

## 2. Map of the file

In this order: short comment and `<title>` (it sits in `<body>`, fine) - main `<style>` (find `DESIGN TOKENS`; in a file built by
`build.py` it is packed: `<script type="application/x-gzip-base85" data-pack="css">` pieces and the unpack script `<script data-deck-unpack>`) -
`deckCustomCss` and `deckCustomJs` - `<div class="deck" id="deck" data-deck-id="...">` - `<div class="stage" id="stage">`
(logo, spotlight, slides with banners, `END OF THE SLIDES`) - `<template id="slideTemplates">` (EDITOR-ONLY) - controls bar
and settings panel, then `</div>` closing `#deck` - JSON scripts `deckThemes`, `deckUiTexts` (about 2000 keys),
`deckAnimations`, `deckTextStyles`, `deckTables`, `deckBlocks` - `deckFonts` and `deckAssets` (`BINARY DATA`) - main `<script>` (`MAIN SCRIPT`;
packed too in a built file, `data-pack="js"`). Packed pieces and `deckUiTexts` packed as `application/x-gzip-base64` are never edited by hand: `deck.py`
reads and writes the JSON blocks as JSON, and the slides stay plain HTML.

Orientation: `deck.py info F` and `deck.py slides F`.

## 3. The deck element

Deck settings are attributes on `<div class="deck" id="deck">`. `deck.py set-deck` writes them.

| Attribute | Values | Effect |
|---|---|---|
| `data-deck-id` | `[A-Za-z0-9_-]+` | Prefix of the browser storage keys. Give each separate presentation its own. Save as, exports and New presentation make a new one. |
| `data-footer` | `number`, `text`, `both` | Footer on every slide (made at run time) |
| `data-footer-text` | text | Footer text for `text` and `both` |
| `data-progress-line` | `top`, `bottom` | Thin bar that grows per slide (not on backup slides) |
| `data-loop` | boolean | With `data-advance` slides: start again after the last |
| `data-font-headings` | `body`, `mono`, `serif`, `system` (absent = display font) | Font of headings |
| `data-font-text` | `display`, `mono`, `serif`, `system` (absent = body font) | Font of text |
| `data-text-scale` | `bigger` (zoom 1.12), `biggest` (1.25) | Text size |
| `data-talk-minutes` | whole minutes, 1-600 | Talk length: the editor's Check my slides says when the planned times add up to more |
| `data-routes` | JSON list: `[{"id":"v-1k2","name":"10-minute version","slides":["title","numbers","thanks"],"order":true,"minutes":10}]` | Talk versions (routes through the talk). `id`: stable and unique (kept when the version is renamed; the editor writes it, a file without ids gets them from the names at the next Save); `name`: shown. `slides`: data-names of slides of the talk (not backup slides); `order: true` presents them in this order, else in file order; `minutes`: planned length (optional); `times`: the version's own planned seconds by slide name (optional, `{"title": 40}`; the AI assistant's shorter talk writes it; a slide without one keeps its `data-estimate`). Presented with Settings › Talk version, the presenter view or `?route=` with the id or the name. Unknown names are ignored. `deck.py set-deck 'data-routes=[...]'` |
| `style="--reveal-stagger: 130ms; --scene-enter-delay: 300ms"` | ms, 0-3000 | Time between `.reveal` items; wait before the first |
| `data-spotlight` | `{"sizePercent":20,"dimPercent":78,"followEnabled":false}` | Spotlight defaults (L key). Size 8-50, dim 0-95. |
| `data-editor-guides`, `data-saved-at`, `data-preview-copy` | `x800 y450`; ISO time; boolean | Editor guide lines; set by editor Save; marks a temporary copy (Play from here, PDF) that the editor will not open |
| `data-no-editor`, `data-no-presenter` | boolean | Hide the E or P button in a stripped copy |
| `data-smart-transitions` | boolean | A slide without its own `data-transition` gets one by itself: morph when it shares a part with the slide before, a push into a new chapter, else the usual one. New decks have it |
| `data-optional-chapters` | JSON list of the first slides' names: `["demo","q-and-a"]` | Chapters that *can be left out*: the presenter view's time recovery suggests them when the talk runs late. Not in new or slides-only copies |
| `data-auto-zoom` | `on` | *Zoom on each click*: on `#deck` it is on for the talk; `off` on a slide leaves that slide whole |
| `data-cam` | `bottom-right m circle` | Where the camera is in the OBS window (*Present with OBS*): `off`, a corner (`bottom-right`, `bottom-left`, `top-left`, `top-right`), `beside-right`, `beside-left`, `half` or `full`; then `s`, `m` or `l` and `circle` or `rounded`; optionally `border`, `shadow` or `border-shadow` (on `#deck`). A slide's own `data-cam` (usually one place word) wins |
| `data-speaker-roles` | JSON object: `{"Anna":"CFO"}` | Role of each speaker (`data-speaker` on slides) for the broadcast overlay's lower third. Private: dropped from copies without the editor or presenter view |
| `data-sample-deck` | boolean | Marks the example file as shipped: the editor's start screen offers *Look around the example*. Every file the editor writes drops it, so never add it to your own file |

Not on `#deck`: theme (themes block), time per slide (`data-estimate` on the slide).
URL flags, not stored: `#slide-name` opens a slide, `?templates=1` appends the templates as slides, `?safe=1` turns custom
JS off, `?booth=20` starts booth mode, `?route=10-minute-version` presents a talk version (its name, any case, spaces as dashes).

## 4. The stage: logo, slides, banners

Stage layout: `<div class="stage no-transitions" id="stage">` holds `<div class="logo"><img ...></div>`, then
`<div class="spotlight" aria-hidden="true"></div>`, then each slide as
`<!-- ==================== SLIDE 01 · title ==================== -->` + `<section class="scene" data-name="title" ...>`,
and last `<!-- ==================== END OF THE SLIDES: paste new slides above this line ==================== -->`.

- Slides are the direct children `#stage > section.scene`. File order is slide order, except `data-backup` slides, which come last.
- **Logo:** exactly one `#stage > .logo`, with its `<img>`. Per slide: `data-hide-logo` on the section. New image: add an asset, change `data-asset` on the `<img>`.

| On `.logo` | Values | Meaning |
|---|---|---|
| `data-corner` | `top-left`, `bottom-right`, `bottom-left` (absent = top right) | Corner |
| `style="--logo-scale: .5"` | 0.10-1 (absent = .37) | Size |
| `data-large="off"` | `off` | No large logo on slides named `title` and `thanks` |
| `hidden` | boolean | No logo anywhere |

- **Banners:** `<!-- ==================== SLIDE 03 · timeline ==================== -->` before each slide. The runtime ignores
  them; the editor moves them with the slide and renumbers them. Add one when you add a slide by hand (a wrong number is fine).
- Keep `END OF THE SLIDES` as the last child of `#stage`. The editor inserts new slides before it.

## 5. A slide

Shape (children in order): `<section class="scene" data-name="numbers" data-title="The numbers" data-estimate="50">`
with `<div class="content">` (eyebrow, `h2` ... each `class="reveal" style="--order:N"`), free elements, `<aside class="speaker-notes">`,
`<style data-slide-css>`, `<script type="text/plain" data-slide-js>`, then `</section>`.

Slide attributes: `features.md` section 1. Direct children the code looks for:

| Child | Purpose | Rules |
|---|---|---|
| `div.content` | Layout column | The editor adds blocks at its end |
| `.is-free` elements | Freely placed elements | `--x`, `--y` count from the parent's padding box; a child of the section counts from the slide corner |
| `aside.speaker-notes` | Notes (presenter view, handout) | Only `<p>`, `<ul>`, `<li>`, `<b>`, `<i>`. `data-note-step="N"` lights the line at click N (0 = before any click). |
| `style[data-slide-css]` | CSS for the slide | Content is `@scope { ... }`. At most one. |
| `style[data-element-css="ID"]` | Rules for one element (`&:hover`...) | Content `@scope {\n  [data-css="ID"] {\n    ...\n  }\n}`. The element has `data-css="ID"` (`c` + 5 base36 characters, unique in the file). Removed on save when unused. |
| `script[type="text/plain"][data-slide-js]` | JS for the slide (7.6) | `type="text/plain"` mandatory. At most one. |
Notes, slide CSS, element CSS and slide JS must be direct children of the section. `style[data-carried-css]` is a temporary editor-clipboard leftover; it should not stay in a saved file.

**Ids:** slides have no `id`. The editor strips ids inside slides it copies.

## 6. Slide templates

`<template id="slideTemplates">` is inside `#deck` after `#stage`, within EDITOR-ONLY marks, and never shown. Each template
is a `section.scene` with `data-name="template-..."` and `data-title="Template: ..."`, after `<!-- TEMPLATE · ... -->`.
99 templates (100 layouts with the empty slide); `deck.py templates F` lists them. `data-category` (basics, text, bignumbers, charts, diagrams, compare, media, audience,
special; none or `mine` = saved by the user) picks the tab in + New slide; `data-keywords` (a few task words, "trend timeline")
helps its search box find it. A pair of layouts is one tile: the first has `data-then="template-b"`, the second `data-pair-of="template-a"` and no category (the morph's two slides). 64 of them use an effect (`.fx-<name>`, section 7.8).

Inserted as a slide, a template loses `data-category` and `data-keywords` and gets a unique `data-name` (prefix removed; `-2`, `-3` if taken), `data-title` without
`Template: `, no `id`s, empty notes, `data-goto="template-..."` re-pointed to the following slides (or removed),
`data-until="template-..."` removed.

## 7. Data blocks

JSON blocks must be **strict JSON** (double quotes, no trailing comma, no comments). A block that does not parse is not lost:
the page shows a message and runs with safe defaults (no pictures, animations or styles from it; themes: fallback
colours), and Save writes the block back unchanged. `deck.py validate` reports it as an error with the place.

### 7.1 `deckThemes`

Shape: `{ "active": "Dark", "themes": { "Dark": { "--color-background": "#0b1a20", ... } } }`. The 10 colour tokens:
`--color-background`, `--color-surface`, `--color-line`, `--color-text`, `--color-text-muted`, `--color-accent`,
`--color-teal`, `--color-rose`, `--color-violet`, `--color-presenter-background`.

- `active` is the theme at start. Each theme has 10 colours as `#rrggbb`. Missing ones fall back to the main CSS.
- Save rewrites the block (all themes the browser knows; `active` = the theme on screen; Settings colours become a new theme `Custom`).
- By hand: change `active`, or add a key with all 10 colours. `set-theme-color` changes one colour.
- Optional look keys: `--font-display`, `--font-body`, `--font-mono` (font lists), `--radius-scale` (0 = square),
  `--title-tracking` (`-.02em`), `--display-stretch` (`112%`, fonts with a width axis only), `--title-scale` (a plain
  number from 0.5 to 1.5 that sizes headings and titles; Launch uses `0.84` so its wide font fits). A font named here needs
  an `@font-face` in the file, else the next one in the list is used.
- Optional `--color-accent-text` (`#rrggbb`): the accent for small text (labels, links, small numbers, a highlighted
  row) when `--color-accent` is too light to read small. Then `--color-accent` only has to reach 3:1 (big numbers,
  headings, shapes) and `--color-accent-text` 4.5:1. CSS uses `var(--color-accent-text, var(--color-accent))`, so a
  theme without it uses its accent everywhere. Light, Editorial and Studio set it. An accent picked in Settings drops it.
- Built-in themes: Dark, Light, High contrast, Editorial, Swiss, Boardroom, Studio, Forest, Nocturne, Launch.

### 7.2 `deckUiTexts`

`{ "controls.previous": "Previous", "toast.themeSaved": "Theme \"{name}\" saved in this browser.", ... }`. Keys are fixed;
keep `{placeholders}`. HTML uses `data-ui="key"` (also `data-ui-title`, `data-ui-aria-label`, `data-ui-placeholder`). Save merges
browser overrides in. Keys starting `editor.` or `cmd.` are dropped in a copy without the editor. The interface is English
only: do not translate this block; translate the slides (`features.md` 8).

### 7.3 `deckAnimations`

Shape: `{ "rise": { "trigger": "slide", "duration": 800, "keyframes": [ { "at": 0, "opacity": 0, "y": 40 }, { "at": 100, "opacity": 1, "y": 0 } ] } }`.

- An element uses one with `data-animation="<key>"`; several may share it. The script turns the block into `@keyframes`
  in a run-time style. Key names: lower-case `[a-z0-9-]`, at most 40 characters. Fields: `features.md` section 4.4.
- `"trigger": "click"` needs `data-reveal-step` on the element (the editor adds `data-reveal-step="1"` and `data-editor-step-added`). Unused definitions are not pruned.

### 7.4 `deckTextStyles` (editor only)

Example: `{ "big-quote": { "name": "Big quote", "values": { "font-size": "150%", "font-style": "italic", "color": "var(--color-accent)" } } }`.
Only the editor's Style chips use it; applying one writes plain inline CSS. Allowed properties: `font-family`, `font-size`, `font-weight`, `font-style`, `line-height`, `text-transform`,
`color` (`""` = as designed). Values with `; { } \ < >`, `url(` or `@`, or that `CSS.supports` rejects, are ignored.

### 7.4b `deckTables` and `deckBlocks` (editor data; the slides hold the end state)

`deckTables`: `{"tables": [{"name": "sales 2026", "columns": ["Region", "Q1", "Q2"], "rows": [["North", "12", "15"], ["South", "30", "25"]]}]}`.
`columns[0]` names the rows; every other column holds numbers; every cell is a text; a row has as many cells as the table has
columns; names are unique (a column name has no `|`). Elements follow a table with attributes on the element itself:

| Element | Attributes | What the editor writes from the table |
|---|---|---|
| `figure.chart` | `data-from-table`, `data-from-column` | the rows of its `<table>` (label, value) |
| `.stats` | the same | one `.stat` per row: `.stat-label`, the `.count-up` (`data-to`, text); at most 6 |
| one `.count-up` | also `data-from-row="North"` (a row name) | `data-to` and its text |
| `.fx-bar-race` | `data-from-column="2023\|2024"` (none: all columns) | its whole `<table>` (header row = the columns) |
| `.fx-donut`, `.fx-funnel`, `.fx-poll-list`, `.fx-line-draw` | `data-from-table`, `data-from-column` | its list items (name, number); 6, 6, 5, 16 rows at most |

The numbers stay in the slide (it is the end state; the running page never reads the table). After changing a table by hand,
write the same numbers into every element that names it. `validate` errors: a table, column or row that does not exist.

`deckBlocks`: `{"blocks": [{"name": "Logo corner", "html": "<div class=\"is-free\" data-block=\"Logo corner\">…</div>", "own": {"--x": "40px", "--y": "20px"}}]}`.
`html` is exactly one element (no ids, no `data-morph`, none of its own place); `own` is the place a new use starts at. A use on a
slide is that element with `data-block="Logo corner"`; it keeps its own `--x`, `--y`, `--order`, `data-reveal-step` and
`data-editor-name/-locked/-hidden`. Update all or Edit master (editor) rewrite the uses; by hand edit the master and the uses
together. `validate` errors: a `data-block` that names no block.

### 7.5 `deckCustomCss`

`<style id="deckCustomCss">` comes after the main `<style>`, so it wins. Global CSS; use `.scene ...` selectors for slides only.

### 7.6 `deckCustomJs` and `script[data-slide-js]`

Example: `<script type="text/plain" id="deckCustomJs">show.onEnter((slide, info) => show.log(info.name));</script>`.

- `type="text/plain"` is mandatory. The text is compiled once with `new Function('show', text)`: the deck script at start,
  a slide script the first time the slide appears.
- `show` API: `onEnter(fn(slide, {name}))`, `onStep(fn(step, slide))`, `onLeave(fn(slide))`, `after(ms, fn)`,
  `every(ms, fn)` (min 16 ms), `on(target, type, fn, options)`, `add(element[, parent])`, `find(sel)`, `findAll(sel)`,
  `log(...)`, `slide` (the slide's section; null in the deck script), `window` (`'single'`, `'presenter'`, `'audience'`, `'editor'`).
- Timers, listeners and added elements are cleaned up when the slide leaves. Deck hooks run for every slide, slide hooks
  for their own. Both windows run them. Errors are caught and shown. `?safe=1` turns all custom JS off.
- Forbidden in the text: `</script`, `<script`, `<!--`. In a file write `</script` as `<\/script` and `</style` as `<\/style`.

### 7.7 Fonts, assets, required ids

- `<style id="deckFonts">` holds the base64 `@font-face` rules. The editor never touches it. Do not edit it; never use a Google Fonts URL.
- `deckAssets`: section 8.
- Ids that must exist: `deck`, `stage`, `chapterBar`, `slideCounter`, `settingsPanel` and the control buttons (`btnPrevious`,
  `btnNext`, `btnPen`, `btnPresenter`, `btnEditor`, `btnSettings`, `btnFullscreen`...). Do not touch the controls bar or settings panel.

### 7.8 Effects (`.fx-*`)

Components with their own script, e.g. `.fx-gauge`, `.fx-wheel`, `.fx-chat`. CSS in section 5b, JS in section 7 between
`EFFECTS START` and `EFFECTS END`, each registered with `effects.push({ name, selector, build, enter, step, leave, still, adjust })`.

- The markup as written is the end state (editor, thumbnails, print). At run time the element gets class `fx-live` and
  child parts with `data-fx-runtime`; neither is ever saved (the editor strips them).
- Change content by editing the template's texts, list items or `data-*` attributes (the slide's notes say which).
- Clicks come from `data-reveal-step` on parts or on empty markers, like any slide. Some effects add markers at run time.
- Data layouts: `.fx-waterfall` (`ol > li` = `b` label, `span` signed number, `em` explanation; first = start, last without a sign = total; clicks on the `li`s), `.fx-multiples` (`ul > li` = `b` name + `span` numbers per period; `ol > li` = the periods, one click each; `data-kind="bar"`), `.fx-sankey` (`data-flows="A > B: 40; B > C: 25"` with `data-edit-attr`; one empty `span[data-reveal-step]` per source), `.fx-decision` (nested `ul > li > span.node`; `data-chosen` on the taken branch; an empty `span[data-reveal-step]` in the question's `li` is the click that picks it; `data-goto` on an outcome node links a slide). `.fx-what-if` (`data-model="price = 10..50 step 5 base 20; revenue = price * (1000 - 15 * price)"`: the first `name = lo..hi [step s] [base b]` is the slider, each other `name = formula` a measure, formulas use numbers, names of earlier lines, `+ - × ÷` and brackets and are never run as code; `data-chart="name"` picks the charted measure; `p.wi-input > b + span` the slider's label and written baseline; `ul > li[data-var]` = `b` label + `span` written baseline of one measure; `ol > li` = `b` name + `span` value of a preset, plus one empty `span[data-reveal-step]` per preset: click n sets preset n; the written numbers are the baseline and `deck.py` does not recompute them, the editor does), `.fx-interval` (`ul > li` rows: `b` name + three `span`s estimate, low, high; `li.group` starts a group; rows and heading of one group share the same `data-reveal-step`; `data-reference="0"` and `data-reference-label` draw the dashed line).
- `adjust`: a number the presenter changes on the slide (− value +); not saved, sent to the other window as `fx-value`.
- `canvasDrawing: true`: the editor's canvas shows the effect's finished drawing (never saved). `settled(el)`: false while
  it still plays; `window.__deckSettled()` (the whole shown slide) is what `render_check.mjs` waits for before its picture.
- The click state of a slide (which click items show, Dim the rest, the effects) is set by one function, `applyCueState`, for the
  live slide, previews, thumbnails, print, the picture export and the reading view. An effect's `first` / `step` / `still` must
  show what its live state shows once settled; `scripts/cue_parity.mjs F --templates` compares them (0 differences expected).

## 8. Assets

`deckAssets` maps a name to a data URL, one entry per line: `"img/logo.png": "data:image/png;base64,iVBOR..."`.

| Attribute | On | Becomes at load |
|---|---|---|
| `data-asset="img/x.jpg"` | `img`, `video`, `audio` | `src` |
| `data-asset-poster="img/x.jpg"` | `video` | `poster` |
| `data-asset-background="img/x.jpg"` | `section.scene` (or any element) | inline `--asset-background: url("...")` |

- In a saved file `[data-asset]` elements have **no** `src`. Write only the `data-asset*` attribute.
- Add assets with `deck.py add-asset`. By hand: a line `"img/<name>.<ext>": "data:<mime>;base64,<data>"` (mind the commas).
  The editor names assets `img/` + slug + extension (`jpeg` becomes `jpg`, `svg+xml` becomes `svg`), with `-2`, `-3` on a clash.
- `deck.py` accepts png, jpeg, gif, webp, svg, avif, mp4, webm, ogg and common audio; the editor any `image/*`, `video/mp4`, `video/webm`, `audio/*`.
- **Pruning:** each editor Save, export and New presentation deletes entries that no `data-asset`, `data-asset-poster` or
  `data-asset-background` uses (slides and templates). Keep files small (the editor asks above 8 MB); videos a few MB.

## 9. Variants without editor or presenter view

Marks: the optional parts sit between `<!-- EDITOR-ONLY-START -->` and `<!-- EDITOR-ONLY-END -->`, or `<!-- PRESENTER-ONLY-START -->`
and `<!-- PRESENTER-ONLY-END -->`: markup (layouts, settings blocks) and, in a file built by `build.py`, the packed `<script data-pack>`
pieces of the style sheet and the main script (their CSS and JS are packed, so their own comments are not in the file). Only an
older, unpacked file has CSS and JS marks of the form `/* EDITOR-ONLY-START ... EDITOR-ONLY-END */`. Every pair is cut on its own
(non-greedy). Never nest marks. Code outside the marks must not use code inside them (it checks `hasEditor()` or `hasPresenterView()` first).

Easiest: `deck.py export F --kind view|no-presenter|slides-only|audience --out copy.html` (audience: all three, as the editor's Send to the audience), or in the editor *File › Share and export…*. Each gives a new
`data-deck-id`. `export` follows the app's `COPY_POLICY` row for row (a test compares them) and cuts the marked parts; like the editor it leaves out
the pictures and sounds nothing in the copy uses any more (a rehearsal recording, a narration), and keeps every font. By hand, the list is `COPY_POLICY` in `src/js/13-copy-policy.js` (the one table the editor follows; check it there when it grows). Every copy
removes `script#deckUiTextsLang`. Then, for each kind (a copy for review or a narrated copy is all three):

1. **Without the editor:** delete every EDITOR-ONLY block and add `data-no-editor` on `#deck`. Remove `template#slideTemplates`, every
   `[data-needs="editor"]` element and every `.speaker-notes [data-sample]` tip. Remove the attributes `data-rehearsal-audio`,
   `data-transcripts`, `data-cues`, `data-speaker-roles`, `data-editor-note`, `data-editor-note-done`, `data-review-ids`,
   `data-editor-home`, `data-editor-guides`, `data-trans-state`, `data-glossary`, `data-rid`, `data-rid-next` (a copy for review keeps
   these two), `data-from-table`, `data-from-column`, `data-from-row`, `data-block`, `data-sample` and `data-samples`. Empty the JSON
   blocks `deckTables` and `deckBlocks` (`{}`). Drop the interface texts whose keys start with `editor.`, `cmd.`, `fx.set.` or `fx.hint.`.
2. **Without the presenter view:** delete every PRESENTER-ONLY block and add `data-no-presenter` on `#deck`. Remove every
   `[data-needs="presenter"]` element and the attributes `data-rehearsal-audio`, `data-transcripts`, `data-cues` and `data-speaker-roles`.
3. **Slides only (no speaker notes):** remove every `.speaker-notes`, the attributes `data-rehearsal-audio`, `data-transcripts`, `data-cues`,
   `data-speaker-roles`, `data-routes`, `data-optional-chapters`, `data-sample`, `data-samples`, `data-note-step` and `data-speaker`, and on
   every `section.scene` each `data-narration` and `data-transcript` attribute in every language (`data-narration-nl`; a narrated copy keeps these).
4. Last, delete the `deckAssets` entries nothing uses any more, such as rehearsal recordings (`deck.py validate` lists them, `deck.py remove-asset` deletes one).

## 10. Run-time markup (never write it)

The script creates these after load; the editor strips those that could leak. Written by hand they duplicate or break.
`src`/`poster` on `[data-asset]`, `--asset-background`, `#deckAnimationStyles`, `.slide-footer`, `.deck-progress`, split-text
spans and `aria-label` on `[data-split]`, SVG inside `.qr-code` and `.chart`, `--draw-length`, state classes (`is-active`,
`is-visible`, `is-finished`, `has-focus`, `is-morphed`...), `data-transition*`, `data-direction`, `data-slide`,
`data-step-zoomed` on `#stage`/`#deck`, `.confetti-layer`, `.toast`, `#duotoneFilters`, the `.editor` UI and editor canvas
marks (`contenteditable`, `spellcheck`, `data-editor-wrap`, `.is-sample-text`, `.is-editor-selected`, `data-code-target`).
A count-up number is saved as its end value, a `[data-split]` text as plain text, `.qr-code` empty.
The talk's pen lines live in the browser, not in the file. `svg.ink-kept[data-ink]` (with `g[data-reveal-step]` per click) is
not run-time markup: it is saved, written by the editor's Keep drawings in the file (`features.md`, Kept drawings).

## 11. What the editor rewrites on save

Save (Ctrl+S in Chrome or Edge; elsewhere a download) rewrites the themes and interface-texts blocks and `data-spotlight`,
pulls browser-local settings into the file once (`data-estimate` from Settings times, Texts-drawer texts, swapped images
as assets), sets `data-saved-at`, renumbers banners, prunes unused assets, and writes `<!doctype html>` + the page HTML.
Then it reloads and clears the browser copies. Save as, exports and New presentation set a new `data-deck-id`.

- The browser's serializer rewrites the file. Comments, whitespace and `<style>`/`<script>` text stay (except Code-tab and
  JSON blocks). HTML may be normalised: `data-end-state` becomes `data-end-state=""`, inline colours may change form.
  **(unverified: exact normalisation)**
- Never rewritten: main `<style>` and `<script>`, `deckFonts`, controls and settings HTML, the top comment. The other
  blocks change only when edited in the editor.
- Unsaved editor work is kept in the browser with a fingerprint of the opened file. After a hand edit it is not offered again.
- Kept drawings (`svg.ink-kept[data-ink]`) stay in the file and in copies. A copy for review drops them unless it is made
  With drawings. `data-sample-deck` is dropped from every file the editor writes.

## 12. Browser settings that hide your edit

The browser stores theme, colours, times, Texts-drawer texts, spotlight and swapped images per `data-deck-id`, and they
win over the file there (texts only while the original text is still in the file). Fix: Settings (S) › Look › Reset the look (or Reset colours in its Theme and colours card),
Talk › Reset the Talk page, Advanced › Texts › Undo all text changes, or Advanced › Kept in this browser ›
Reset everything kept in this browser; or give the file a new `data-deck-id`.

## 13. Safe editing and what breaks the file

Do:

- Edit inside `#stage`, the JSON blocks, the custom CSS and JS blocks, `#deck` attributes and `<title>`. Leave the main
  CSS and JS, fonts and controls alone.
- Keep `data-name` unique and matching `^[a-z0-9][a-z0-9-]*$`. When renaming, update every `data-goto` and `data-until`
  that points to it, CSS like `[data-name=...]`, and slide JS.
- Keep blocks well-formed: one `</section>` per slide; balanced braces inside `@scope { ... }` (a stray `}` leaks the rules to every slide).
- No `</script` in a script block, no `</style` in a style block, no `<!--` in custom JS.
- Stay offline: no `<link>`, `https://` images, CDN scripts, `@import url(...)` or web fonts. Links the audience clicks
  (`data-href`, `<a href>`) are fine. Do not use `<iframe>`, `<object>`, `<embed>`, `<meta>`, `<base>`, `<noscript>`,
  `on...=` attributes or `javascript:` URLs (the editor strips them).

What breaks the file:

- Invalid JSON in `deckAnimations`, `deckAssets`, `deckTextStyles`, `deckTables` or `deckBlocks`: a message says a part cannot be read, and the page runs without it (no animations or pictures from it). Save writes the block back unchanged, so nothing is lost; `deck.py validate` names the block and the place. In `deckThemes`: a message and fallback colours.
- `</script` inside a script block: the rest of the page is read as HTML and the main script may not run.
- Removing `id="deck"`, `id="stage"`, a control id or the main script: the presentation does not start.
- A duplicate `data-name`: links, navigation and saved settings hit the wrong slide.
- A `data-asset` name not in the assets block: broken image. `src="data:..."` next to `data-asset`: overwritten at load.
- A lost or doubled EDITOR-ONLY or PRESENTER-ONLY mark: exports cut the wrong part.
- `data-reveal-step` together with class `reveal`: the entrance fights the click reveal.
