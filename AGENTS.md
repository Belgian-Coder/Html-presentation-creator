# AGENTS.md

Notes for AI coding agents (Codex, GitHub Copilot, Claude Code). People start with [README.md](README.md).

## The project

`Presentation.html` is the whole product: slides, CSS, JavaScript, fonts and pictures in one offline file.
Its source is `src/`: edit the parts there, run `python build.py`, and commit both (`Presentation.html` is built and
checked in; the build only joins the parts, so the product stays one file). The editor (E, then Ctrl+S) still works on
the built file; `build.py --extract` takes such a saved file back into `src/` (see "Source layout").

The repository holds only:

| Path | What |
|---|---|
| `src/` | the source of `Presentation.html`, in parts (see "Source layout") |
| `build.py`, `test.py`, `tests/`, `tools/` | build and check, all checks, unit tests (`node:test`, and `tests/test_*.py` for `build.py` and `deck.py`) and browser flows, and the tools: the unused-code finder (`find_unused.py`), the lints (`lint_*.py`), the guide's screenshots (`docs_shots.mjs`) |
| `scripts/check.py`, `scripts/lint.py` | the analyzers of the quick test (Ruff, Biome); their first run needs Node 22+ with npm and the internet. `check.py` is a copy of a shared script: never edit it here |
| `eng/` | the full check on the maintainer's faster PC: `python -B eng/build.py validate` runs `python test.py --full` there on the last commit (`eng/full_check.py`, target `full-check` in `eng/release-targets.json`). `build.py` and `request-release.py` are copies of shared tools: never edit them here |
| `scripts/` | maintainer scripts: `push_round.py` (legacy side-by-side: `push-round.sh`) pushes a finished round (fast-forwards main to the round branch, pushes origin/main, removes the round's clean worktrees and merged branches; under 30 s, log `.work/push-round.log`) |
| `Presentation.html` | the built presentation, its editor and presenter view (never edit it by hand: it is overwritten by the next build) |
| `README.md` | the introduction for people |
| `docs/` | who it is for (`product.md`), the user guide (`GUIDE.md`), what works in which browser (`BROWSERS.md`), the skill for AI assistants (`AI-ASSISTANTS.md`), what changed (`release-notes.md`: add a line under Next release for every change people notice) and the screenshots: `node tools/docs_shots.mjs` retakes them all (about 25 min; `--list`, `--only a.png,b.png`), a picture no page links to fails `tools/find_unused.py` |
| `AGENTS.md` | this file |
| `.claude/skills/animated-presentation/` | the skill (Claude Code and GitHub Copilot load it from here) |
| `.agents/skills/animated-presentation/` | the same skill for Codex (it points to the one above) |

**Editing a presentation file** (texts, slides, notes, themes, translation): use the skill. Its `SKILL.md` lists the scripts (`deck.py`, `render_check.mjs`, `theme_check.mjs`, `cue_parity.mjs`) and when to run each.

## Source layout

**Start with `src/INDEX.md`.** It holds the reading notes and the task map. `grep -n word src/PARTS.md` finds the part that holds something (one line per part: size and summary), `grep -n name src/NAMES.md` the part that defines a name. Never read PARTS.md or NAMES.md whole. Open only the part (usually
one to three files of 300 to 900 lines) the change needs. Never open a part PARTS.md marks DATA (fonts, assets, icon library).
`python build.py` rewrites `src/INDEX.md`, `src/PARTS.md` and `src/NAMES.md`; `python build.py --index --check` (part of `python test.py --quick`) fails when one is missing or out of date, when a part's `inside:` or `where:` line is wrong, when two parts declare the same top-level name, or when the task map `src/tasks.md` (which the index copies: Save a copy, Change layout, cue visibility, add an effect, add a layout, add an interface text) names something that is gone.

`src/manifest.txt` lists the parts in order, one path per line; `build.py` joins them as bytes into `Presentation.html`
(the output must stay byte for byte what the parts say: `python build.py --check` tells). Every part starts at a banner of
the map below.

| Folder | Parts |
|---|---|
| `src/shell/` | the start of the page (`head.html`), the stage start and end, the start of the main script, its end |
| `src/css/` | the style sheet by area: `base`, `transitions`, `components`, `effects-*` (several parts, by family of effects), `slides`, `controls`, `review-narrated`, `presenter`, `reading`, `settings`, `print`, `editor-*` (several parts, by editor area) (the CSS sections 2 to 13); `src/manifest.txt` lists them all |
| `src/slides/` | one file per slide (its `<section>`); `order.txt` is the order. The numbered banner comment in front of each slide is made by the build |
| `src/templates/`, `src/markup/` | the + Slide layouts; the controls bar and the settings panel |
| `src/data/` | the data blocks: custom CSS and JS, starters, icon library, themes, interface texts, animations, text styles, tables and blocks, fonts, assets |
| `src/js/` | the main script by section, in order (`07-fx-*.js` hold the effects, `17-editor-*.js` the editor's first half; the file name starts with the script section; a big object such as `editor` continues over several parts) |

The EDITOR-ONLY and PRESENTER-ONLY marks are in the parts, where they are in the built file. A part that opens a mark
holds it in its first line, one that closes it in its last. All JS parts are one script and one function scope (`(function () {` in
`shell/script-open.html`, `})();` in `shell/end.html`): a function is visible to every part after the section that
defines it, the way it was in one file. **Part headers:** every part starts with header lines for readers: `//@` (JS), `/*@ ... */` (CSS), `<!--@ ... -->` (HTML): line 1 what it holds,
then `inside:` (only a part that continues an object), `uses:` (names from other parts), `where:` (shared, editor-only, presenter-only or mixed). The build
drops them (Presentation.html does not grow), `--extract` keeps them, and `build.py --index --check` fails when `where:` differs from the marks.
A new part: add the file (with a header) and a line in `src/manifest.txt`, then `python build.py`; a new slide: add the file
and a line in `src/slides/order.txt`. Extract finds a part by its first lines after the header (or its own `====` banner), so start every part with lines no other part has.

- **Packed parts (round 236):** `build.py` writes the main style sheet, the MAIN SCRIPT and `deckUiTexts` packed (gzip + base85, in pieces cut at the
  EDITOR-ONLY/PRESENTER-ONLY marks, so copies can still drop them); `src/shell/unpack.js` unpacks them at start. `src/` stays plain. To read code in
  `Presentation.html`, use `tests/page.mjs` (`plainPage`) or `build.py`'s `unpack_page`; never grep the built file for code. Since round 238 the packed code holds no comments: `plainPage` gives that code, `sourcePage` the code with comments from `src/`.
- **Effect pieces and lazy editor CSS (round 256):** `build.py` packs an effect's own CSS block as a piece with `data-fx="fx-NAME"` when the block starts at a `/* ---- fx-NAME` header, every rule needs `.fx-NAME` (or `.fx-NAME-*`) and its keyframes and `@property` names appear nowhere else. Copies without the editor drop the pieces no slide names (`dropUnusedEffectCss`; `deck.py`'s `drop_unused_effect_css`); a regex over packed pieces must allow the optional `data-fx`. The EDITOR-ONLY style sheet waits in an empty `<style data-deck-editor-css>` until `addEditorStyles()` (on `editor.open`/`prepare`, or when idle): an editor CSS rule must never style anything shown before the editor opens.
- **Commands:** `python build.py` (build; it stops when the editor saved `Presentation.html`: take it back with `--extract`, or `--force` writes over it), `python build.py --check` (exit 1 when the built file differs),
  `python test.py` (unit tests, build check, index check, the lints, `tools/find_unused.py`, `deck.py validate`, `render_check --fast`, `calm_loops`; `--quick` skips the browser, about 16 s; `--full` adds `cue_parity --fast` and every part of `tests/ui_flows.mjs` and `tests/touch_flows.mjs`, about 14 min). Set `PYTHONIOENCODING=utf-8` on Windows.
  The browser work runs in one pool of `TEST_WORKERS` places (default 12), longest job first by the laps of the last run (`.work/laps.json`: seconds, page loads, sleeps, waits); a failed step or part is run once more and reported FLAKY or FAILED again; a part whose browser crashed, closed or disconnected fails at once, without another try.
  **No new fixed sleeps in tests (round 312):** after an action, wait for what the next check reads (`check(await waitFor(EXPR, ms), msg)`, or `quiet` from `tests/quiet.mjs`), not `await sleep(N)`; a pause that must stay (a debounce or hold window, a clock, a "nothing happens" check) carries `// (fixed: why)` on its line. `tools/lint_test_sleeps.py` (in `python test.py --quick`) fails on a new `sleep` over 300 ms in the lines of `tests/` changed since the merge base with origin/main.
  **Short pauses (round 317):** in the flow tests a `sleep` of 250 to 4000 ms ends once the page is quiet, after a third of its time at the earliest (over 1500 ms: half); the parts in `tests/full-sleeps.txt` (drafts, saving, copies, private data) and a retry keep it whole. Add a new part that guards such things there; a "nothing happens" check in another part uses `sleep(ms, true)`, which is never shortened. `TEST_SLEEPS=full` keeps every pause whole.
  One part yourself: `python test.py --flow a,b` (`UI_FLOWS_ONLY=a,b node tests/ui_flows.mjs`; from any shell or a factory job) (`TOUCH_FLOWS_ONLY` for touch_flows; `TEST_LAPS=1` prints each lap; `--shard i/n` still runs group g when g % n = i). Parts register through `tests/flow_runner.mjs`: a part that throws is a problem and the next part still runs; each part must open its own page (the first part of each group gets the presentation opened fresh).
  `python tools/find_unused.py` lists what nothing uses any more: interface text keys and `docs/` pictures fail the test, unused CSS rules, top-level names, methods and CONFIG entries are warnings (`css --fix` removes dead CSS rules; `--uncertain` also lists the names that may be built at run time).
- **The full check off this machine:** `python -B eng/build.py validate --target full-check` (commit first) runs `python test.py --full` on PC-MARC with 16 workers: about 9 min (24 December 2026: all steps passed in 547 s), against 36 min on the VM with 4 workers (24 December 2026). Use it for every full check; the log is `full-check.log` in the run's output folder there. Above 20 minutes, look for the cause (workers, retries, waits) before running it again. `--target full-check-mac` runs it on MacBook-Pro (12 workers, all steps passed in 656 s on 24 December 2026).
- **A file saved by the editor** (File › Save, or a copy of it): `python build.py --extract SAVED.html [PREFIX ...] [--force]` writes what changed
  back into `src/`: slides (new, removed and reordered ones too), data blocks, and other parts. A part is left alone when the
  editor only wrote it its own way (`<path/>` as `<path></path>`, `hidden=""`, `\u003c`, an added `<tbody>`). A `PREFIX`
  (`slides`, `data`, `shell`) limits it to those folders. The editor also bakes this browser's `data-spotlight` and a `data-saved-at`
  stamp into the file; extract drops both. A built file says which source it came from (`data-built-from` on `#deck`): extract writes nothing when a part it would write changed in `src/` since, unless `--force`. Every file the page writes drops `data-sample-deck` (the shipped example's mark on `#deck`, which the editor's welcome reads); extract keeps it in `src/`. Then `git diff src/`, `python build.py`, commit.
- **Unit tests** (`tests/*.test.mjs`, `node --test "tests/*.test.mjs"`, never part of the build): `tests/helpers.mjs` reads a function by
  name from `src/js` and runs it in `node:vm` with a few stubs (no change to the app code). Add pure helpers there. A check that something HAS happened waits with `until(() => …)`, never a fixed pause or a tight time limit: they fail on a busy machine.
  Python tests of `build.py` and `deck.py`: `tests/test_*.py` (`python -m unittest discover -s tests -p "test_*.py"`; `test.py` runs them).
- **The skill's `deck.py` on this repo:** it edits a built file; here change `src/` instead (or run `deck.py` on a copy and take it back
  with `--extract`).

## Map of the file

Search for the `====` banners (in `Presentation.html`, or by file in `src/`). From top to bottom:

| Part | What |
|---|---|
| `<style>` | CSS: 2 tokens · 3 stage · 4 transitions · 5 components · 5b effects (`.fx-*`) · 6 animations · 7 per slide · 8 controls bar · 9 presenter view · 10 settings · 11 reduced motion · 12 print · 13 editor |
| `SLIDE 01 …` | one `<section class="scene">` per slide, in order |
| `END OF THE SLIDES` | new slides go above this line |
| `SLIDE TEMPLATES` | hidden layouts for + Slide (`?templates=1` shows them); `data-category` picks their tab |
| `THEMES`, `INTERFACE TEXTS`, `ANIMATIONS`, `TEXT STYLES`, `deckTables`, `deckBlocks` | JSON blocks |
| `CUSTOM CSS`, `CUSTOM JAVASCRIPT` | the user's own code (JS runs through `show.onEnter / onStep / onLeave`) |
| `BINARY DATA` | fonts and the `ASSETS` block (pictures, video). Encoded: skip it |
| `MAIN SCRIPT` | one IIFE: 1 config · 4b slide languages · 5 window sync · 6 click steps and the cue state · 7 components and effects (`effects.push`) · 8 navigation · 10–12 presenter view · 13 settings · 17–20 editor · 23 start-up |

**Effects** (`.fx-*`, one block each between `EFFECTS START/END` in JS section 7 and `EFFECTS CSS START/END` in CSS 5b):
the HTML as written is the end state; the script adds class `fx-live` and run-time parts marked `data-fx-runtime`
(never saved). Read the comment above `const effects` before adding one. A new effect gets a template with a
`data-category` (basics, text, numbers, diagrams, compare, media, audience or special) and a short `data-keywords` list
(task words for the + Slide search, e.g. "trend growth timeline").

**One cue state (round 35A):** what depends on a slide's click step (`is-revealed`, Dim the rest, `inert`/`aria-hidden` of hidden click items,
the effects' `step`) is set by ONE function, `applyCueState(scene, step, options)` (JS section 6), for the live slide, the + Slide preview, ▶ Play,
still copies (`makeStillCopy(index, step)`), the picture export and the reading view; live-only parts (counting, confetti, zoom, video) stay with the
caller. Never set `is-revealed` or an effect's click state elsewhere. A still copy runs an effect's `first` at the start, `enter` + `step` in between,
`still` at the end. After a change here run `cue_parity` (see Rules, "After a change").

What is on show at a click is ONE question too (round 38A): `cueAccess.hidden(element)` (JS section 6). The reading view, the screen reader's words, the quiz choices, the agenda and the
celebration ask it; a part held back until its click (`CUE_HELD_BACK`) is listed there, nowhere else.

**One table of window kinds (round 38A):** `WINDOW_KINDS` (`src/js/05-sync.js`) has one row for the audience window and each extra window (second, split, frame, confidence, prompter, reading, operator,
overlay): audience output (goes on hold), follows only, single instance, title, keys, the messages it receives and replies with. Section 12c adds the parts only the presenter view has. The role in the address,
the hold screen, key and swipe gating, the forwarding rules, titles, and greeting, state and replies in `extraWindows` all read it; a new kind is one row. Test: `tests/window-kinds.test.mjs`.

**One copy policy (round 37A):** what stays private is ONE table, `COPY_POLICY` (`src/js/13-copy-policy.js`): private attributes, data blocks, notes, layouts and
editor texts by named destination (view, share, noPresenter, slidesOnly, preview, new, slideCopy: a slide copied by the editor, such as a gallery's new slide). `serialize` and New presentation run `applyCopyPolicy` before
unused files are dropped, and `assetRefsOf` (`15-images.js`) is the only walk over file references. A new private thing is one row, never a new `if` in
`serialize`; run `node --test "tests/*.test.mjs"`.

## A slide

```html
<section class="scene" data-name="numbers" data-title="Key numbers" data-estimate="50">
```

- `data-name`: the slide's id (URL `#numbers`). Keep it: links, saved settings and talk versions name slides by it.
- `data-title`: the chapter title. `data-estimate`: planned seconds. `data-backup`: a backup slide.
- `class="reveal" style="--order:2"`: rises in with the slide. `data-reveal-step="1"`: appears on click 1.
  Never both on one element.
- Pictures: `<img data-asset="img/name.png">`, with the data in the `ASSETS` JSON block.
- Notes: `<aside class="speaker-notes"><p>…</p></aside>`; `data-note-step="2"` lights up on click 2.
- Talk versions (`data-routes`, markup in `references/file-format.md`): `talkRoutes` (JS section 10) presents them, `presenterRoutes` (`10b-presenter-routes.js`) is the presenter view's version button, `editorRoutes` (section 17) edits them and `editorTalkView` (`17-editor-routes-view.js`) is the version the editor works in (top-bar switcher, Slide tab pills, version dots); outputs and Print follow that version. `?route=id` or `?route=name` (also after the slide in the hash: `#slide?route=id`) picks one.
- `data-sample` (a text) and `data-samples` (its slide): the example words of a layout, until typed over. The slide keeps `data-samples` after the last mark is gone, so words typed on purpose are never taken for examples again. A slide without it is matched by the layout's words. `data-sample-was` keeps the words of an example number, or of a title equal to the slide's title: Change layout treats it as an example only while the words beside it are examples too.
- `data-empty-text`: a text emptied by Check my slides; the editor keeps it editable ("Type here").
- `data-check-quiet`: faded on purpose (the small print of a mock screen); Check my slides leaves its contrast alone.
- **Data tables:** markup and rules in `references/file-format.md` 7.4b. The slide always holds the numbers itself (the running page never reads the table); the editor (All slides › Data tables…, Element tab › Data table) writes them again when a table changes. `deck.py validate` checks every reference.
- **Review copy:** File › Save a copy for review… writes a copy with `data-review` (and `data-review-of`, the deck id it came from) on `#deck`. The page's `reviewMode` (JS section 22b, outside the editor marks) shows a comment bar in it; the reviewer's file is `{"type": "deck-review-comments", "comments": [...]}`. The editor's Import review comments… writes each comment as a `data-editor-note` ("[Name] text") and remembers its id in `data-review-ids` (so a second import adds nothing); both marks stay out of copies without the editor. A copy for review also carries `data-rid` (a short id on every element with words or a picture name, made by the editor's Save a copy for review… and kept in the author's file); a comment's target holds `rid`, found first, and a comment whose `rid` is gone becomes a note marked as not placed. Audience copies (without the editor) drop `data-rid`.
- **Narration:** markup in `references/features.md` section 1. The editor's Slide › Narration… is `editorNarration` (JS section 17, one undo step each); `narratedPlay` (section 16, outside the editor marks) plays it. A copy from File › Save a narrated copy… (`data-narrated` on `#deck`: no editor, no presenter view, no notes) asks for a Start click first; the Start screen, the pause note and the caption box are made at run time and never saved. A name used only by `data-narration` still counts as used.
  **Lesson checkpoints and transcript (round 28B, JS section 16, outside the editor marks, only in a copy with `data-narrated`; markup in `references/features.md`):** `narratedLesson` holds Next (`goNext` asks `blocksNext()`), the narration (`holdsAdvance`) and its click steps until the viewer chooses; the chosen answer's `data-feedback` shows with a Continue button (`lessonFeedback`). Slides seen, answers (with a fingerprint of the quiz's answers; a stored answer that does not match is ignored) and skipped quizzes (a second Next within 4 s; booth mode and `data-advance` pass an unanswered quiz) are kept in `localStorage` (`CONFIG.storageKeys.lesson` plus the `data-narrated-id` that File › Save a narrated copy… writes) as `{seen, answers: {name: {choice, right}}, at}`; the Start screen offers resume or start over, a bar shows the progress. `narratedTranscript` lists the captions of every slide, filters them by a search, and a press on a line goes to the slide, shows the click steps of that time and seeks the narration. Run-time only, never saved: `.lesson-*` and `.narrated-transcript` parts, `data-lesson-card`, `is-lesson-*`.
  **Branching lessons (round 33B, `lessonPaths` and `narratedLesson`, JS section 16; markup in `references/features.md`):** extra help of several slides is a run of backup or `data-skip` slides from the target to the first one with `data-rejoin` (it stops before a slide another answer sends to); a target without `data-rejoin` is one slide that returns by itself. `goNext` and `goBack` ask `narratedLesson.routeNext / routePrevious`; the bar says Extra help, the progress counts only the lesson's own slides (`info.remedial` is left out), and the transcript lists extra help only after the learner has seen it. The place the learner came from is kept in the progress (`via`), so a resume at extra help that two quizzes share goes on the right way. `deck.py validate` checks `data-branch` and `data-rejoin`; slide names stay `[a-z0-9-]`.
- **Reusable blocks:** markup and rules in `references/file-format.md` 7.4b (a master may carry the element's rules as `<style data-carried-css>`; a picture used only by a master counts as used). The editor's Update all rewrites the uses from the master (or from the one you changed); Detach removes `data-block`.
- **Speakers and time recovery:** `data-speaker="Anna"` on the FIRST slide of a chapter (slides in a row with the same `data-title`) gives the chapter to a speaker; a chapter without one stays with the speaker before it, and a name on a later slide of a chapter also starts a handover there (by hand). Backup slides have none. The Slide tab's Speaker field writes it (`editorSpeakers`, JS section 17, one undo step); `speakers` (JS section 10) reads it for the presenter view's speaker box (`speakerPanel`), the cue sheet and the rehearsal report. Chapters marked "can be left out" (`data-optional-chapters` on `#deck`: the names of their first slides) are what the presenter view's `timeRecovery` suggests leaving out when the talk runs late; a click puts those slides in `runSkips` (never saved; `isSkipped(scene)` is `data-skip` or this run's skip, and Next, Back, the plan and the talk versions use it).
- **Rehearsal voice (round 33B, `rehearsalAudio`, JS section 10):** with the option on (`CONFIG.storageKeys.rehearseVoice`: Settings › Rehearsals, presenter More › Voice) a rehearsal (not a plain recorded run) also records the microphone (MediaRecorder, asked for only then) with cues `[slide name, click, ms]`. The sound and cues are one record in IndexedDB (`<deck id>-deck-rehearsal-audio`, store `recordings`, never in the file); the kept rehearsal notes its `audio` id. While recording, each second of sound is written to IndexedDB at once (store `chunks`, with a partial note in `recordings`); leaving the page keeps what is stored, marked partial, and a rehearsal never names a recording that does not exist; recordings no kept run names are pruned. `rehearsals.renderView` calls `rehearsalAudio.decorate`: a player, slide cards, run bars (`data-run`) and click times press to seek and play, and a list shows sizes and deletes. In the editor, Keep in the file stores a recording as an asset and lists it in `data-rehearsal-audio` on `#deck` (JSON `[{"id", "asset", "at", "ms", "size", "cues"}]`; undo covers it; `pruneAssetsOf`, the media inventory and `deck.py` count its asset as used); `serialize` removes it from copies without the editor or presenter view, for review, narrated copies and previews.
- **Reading view and notebook (round 34A, JS section 16c, outside the editor and presenter marks):** `?view=reading` is an extra window (`EXTRA_VIEW`, section 5 and 12c) that follows the talk by the usual messages; `readingView` draws the live slide as large text through `readingText` (the reading order of the editor's reading version, made from the live slide, one slide at a time; effects are read as their words, charts and polls as tables), keeps a local "Pause following", size and colours (`localStorage`), and shows the `caption` messages in big type (`liveCaptions.display` calls `readingView.caption`). A copy with the presenter view opens it through `extraWindows.openReading` (More › Reading view…); a copy without it opens it itself (Settings › Open the reading view; `sync.audienceWindow` is the window). `updatePresenterView` also calls `readingView.update`. `audienceNotebook` (keys N note, R bookmark; `KEYS.notebook`, `KEYS.bookmark`) keeps `{version, items: [{name, step, title, marked, note, at}]}` in `localStorage` (`<deck id>-deck.notebook`, memory only when storage is blocked) for a copy without the editor and for the reading view, and exports Markdown or HTML with `#slide-name` links. Nothing of it is saved in the file.
- **Production cues (round 34B):** a slide may carry `data-cues="Sound: intro music | at click 2 | stand by 1 slide before"`, one cue a line (newlines in the attribute): `Kind: text`, then `at start` (default), `at click N` or `at end`, and `stand by N slides|clicks before` (default 1 click) or `no stand by`. A kind of Lower third or Overlay is not for the operator: it shows a lower third in the broadcast overlay (its text `Name / Role`, empty = the chapter's speaker). `productionCues` (JS section 10, outside the marks) parses and describes them; `deck.py validate` warns about lines it does not understand. Private like the notes: `serialize` drops `data-cues` and `data-speaker-roles` for copies without the editor or presenter view, for review, narrated and slides-only copies (so also the show pack's audience copy); the cue sheet (Settings, and the show pack's) lists them. The Slide tab's Production cues and Role of this speaker fields are `editorCues` (JS section 17; roles are `data-speaker-roles` on `#deck`, JSON name to role, in the undo snapshot).
  The presenting window's `operatorDesk` (JS section 12c, presenter-only) works out every cue's state at each slide and click from the stops of the talk being presented (`wait`, `standby`, `go`, `done`; `presenterView.update` and the one-second tick call `check`), keeps the log in memory only, and sends the state to the operator window (`?view=operator`, message `cues`); the window answers `cue-ack` (`{id, phase}`; phase `standby` = Ready, `go` = Done). The presenter view's `.presenter-cue-light` shows the cue that needs an answer. `broadcastOverlay` (same place; `?view=overlay`) shows lower thirds: the presenting window decides (at chapter start, at every slide, by a cue, or the Show button; `overlay` messages `show`, `hide`, `config`), the window animates and hides them (`overlay-ack` says whether one is up), and takes the live captions of the `caption` message when the presenter ticked them. Its background (transparent or green, blue, magenta; keys B, G, A) is kept in this browser. Both windows are extra windows (`EXTRA_VIEW`, `extraWindows.isAudienceOutput` leaves them out of the audience checks); an extra window may reply with `EXTRA_REPLIES`.
- **Tech check:** Settings › Tech check, presenter view › More › Tech check (`techCheck`, JS section 12): clicker press, audience window, a cue to it and back (messages `techcheck` and `techcheck-ack`), a tone, caption place, projector window size. Nothing is saved.
- **Languages of the slides:** `<html lang>` is the language the slides are written in. Another language is stored ON the element it translates, as `data-tr-<code>="…"` (the translation as HTML; on an `<img>` its alt text; on a `<section>` its `data-title`; on `aside.speaker-notes` the paragraphs as HTML), and `#deck` lists the languages: `data-languages='[{"code":"nl","name":"Nederlands"}]'`.
  Why on the element: a duplicated, moved or deleted slide (or element) takes its translations with it, an edited original keeps its translation, and Undo needs nothing extra (they are part of the slide's HTML). There are no keys to keep in step. What can be translated: a text with only formatting inside (the rule of the editor's typing), a heading made of formatted parts, speaker notes, picture descriptions, slide titles; not drawings, charts' rows, counted numbers or code.
  The page shows ONE slide language (`deckLanguages`, JS section 4b; the interface never changes language): `?lang=nl`, else Settings, else the original. It is written into the slides once at start-up; a change reloads the page, and the other window follows by the message `lang` (also in the presenter's snapshot). The editor (`editorLanguages`, JS section 17) keeps every language in its model; the canvas shows one (`data-tr-orig` and `.is-untranslated` are canvas-only marks that `cleanCopy` turns back into `data-tr-<code>`). Translations… (CSV / XLIFF, one undo step) and Save one language… (`serialize({ language })` bakes it in and removes the rest) are in the editor. By hand: add the code to `data-languages`, then `data-tr-<code>` on the elements. `deck.py validate` warns for a `data-tr-<code>` whose code is not listed, an empty one, and a listed language without translations; a `data-tr-orig` or a script in a translation is an error.

## Rules

- **One file, offline.** No CDN, no network requests, no libraries. Two exceptions, both editor-only, opt-in (only on the person's click, marked Needs internet) and sending only the search words: the online icon search (Insert › Icon from the library › More icons online, `editorIcons`, asks api.iconify.design) and Picture from the web (`webPictures`, `src/js/19b-web-pictures.js`, asks api.openverse.org and commons.wikimedia.org; free licences only; the picked picture is stored in ASSETS with its `data-credit`). Both go through `fetchOnline` (no cookies, no referrer, 10 s). A third, round 251: Download a model in AI › On-device AI… (`modelDownload`, `src/js/17-editor-ai-download.js`, editor-only, only on a press on Download or Resume, marked Internet for the first download) asks only for files: the runtime pack's two files of `@wllama/wllama@4.0.0` from cdn.jsdelivr.net (pinned version, SHA-256 checked) and one `.gguf` from huggingface.co (repository pinned to a commit; it redirects to its CDN, `*.cdn.hf.co`, whose ETag must be the model's pinned Xet hash) in HTTP ranges, through `fetchOnline` without its time limit (`ms` 0) and without the HTTP cache.
  A fourth: Link with OBS (`obsLink`, `src/js/12c-obs-link.js`, presenter view) opens a WebSocket to `127.0.0.1` only, and only after the person presses Link.
- **Valid JSON** in every JSON block (double quotes, no trailing comma). A block that cannot be read is ONE rule, `dataBlocks` (`src/js/01b-data-blocks.js`): one toast at start-up, safe defaults, and every save writes its text back byte for byte; read a block through `dataBlocks.read`, never your own `JSON.parse`. Test: `tests/data-blocks.test.mjs`.
- **The interface is English only.** Interface texts live in `INTERFACE TEXTS`; the code uses `ui('key')`, which always answers in English, whatever language the slides are shown in. Keys are unique. Only slide content is multilingual (`data-tr-<code>`, `data-languages`, `?lang=`, the sample words of + New slide, number and date formats on slides). Interface parts inside a page whose `<html lang>` is not English carry `lang="en"` (`markInterface`, section 3c), so screen readers speak them in English. Settings calls the choice "Language of the slides". New interface texts: English only, in `src/data/ui-texts.html`.
- **Editor and presenter view are optional parts**, between `EDITOR-ONLY-START/END` and `PRESENTER-ONLY-START/END`
  comments. Code outside the marks never names something inside them; it asks `hasEditor()` / `hasPresenterView()`.
- **No `var()` inside a CSS shorthand** you write or change (`border: 1px solid var(--x)`, `transition: opacity var(--t)`): write the longhand properties; a whole-value `transition: var(--state-transition)` is fine, old lines stay. `tools/lint_shorthand_var.py` (in `python test.py --quick`) checks the lines changed since the merge base with origin/main, also style text in `src/js`.
- **Timings** are in `CONFIG` (JS section 1); a slide's CSS delays are in its block in CSS section 7.
- **Comments:** one plain line per function, saying what it does.
- **When patching with scripts**, never append a `//` or unclosed `/*` comment to a replacement in the middle of a
  line: it has silently broken code before.
- **After a change:** `python build.py`, then `python test.py` (unit tests, build and index checks, `tools/find_unused.py`, `deck.py validate`, `render_check`; `--quick` skips the browser). After a change
  to colours, themes or layouts also run `node .claude/skills/animated-presentation/scripts/theme_check.mjs Presentation.html --templates`; after a change to clicks, effects or still copies
  `python test.py --full` (adds `cue_parity`; for the layouts too run `cue_parity.mjs Presentation.html --templates`, 0 differences expected).
- **Speed (round 30A):** measured on a 150-slide deck. In CSS, a `:has()` rule that styles children after it
  (`X:has(> li:nth-child(5)) > li`, `X:has(> .a) > :not(.b)`) makes the browser style the whole page again after every DOM change (5-10 ms each, and
  one such rule is enough): give the element a class or a custom property instead (round 31A did this for the equation, multiples, decision, mind map, cycle and `.big-list` rules: a count of list lines is `li:first-child:nth-last-child(n+4)` and `~ li`, or `li:nth-of-type(k):nth-last-of-type(n)`; what only the parent can know is a class that the effect's `build()` sets, `fx-drawn`, `fx-mul-many`, `fx-dec-tight`, and that a `canvasDrawing` effect lists in `canvasFlags` so the editor canvas copies it and `cleanCopy` removes it). In the editor, read geometry once per redraw (a read after a
  write lays the page out again), and never measure every slide-list picture (the lines out of view are skipped: content-visibility).
- **New features:** add them to `docs/GUIDE.md` in a sentence or two, with a screenshot when it helps.
- Short, clear text everywhere. No YAML unless a tool needs it.

## Known issues

- About 6,150 s of fixed `sleep()` calls remain in the flow tests (round 312: only 53 could be turned into waits safely; the presenter-view openers need a signal that the view has finished filling in). List: `.work/r312/sleeps-left.md` (local). The full suite still takes about 14 min (`python test.py --full`).
