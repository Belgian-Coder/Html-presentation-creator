---
name: animated-presentation
description: Edit, translate, check and repair a one-file animated HTML presentation (Presentation.html, or any .html with div#deck and section.scene slides) without opening its built-in editor. Use it for slide texts, new, moved or deleted slides, speaker notes, timings, click steps, themes and colours, pictures, footers, languages of the slides, validating the file, and finding out why an edit does not show.
---

# Animated presentation

One HTML file holds a whole talk: slides, pictures, fonts, code, presenter view (P) and editor (E). You change it with
`scripts/deck.py`, which edits the file precisely and validates every write. Slides use a fixed 1600 x 900 stage.

- **Never grep or read the file for code.** Its style sheet, script and interface texts are packed (gzip). The slides
  stay plain HTML: read them with `deck.py`, not with grep.
- **In the project repository itself** (it has `src/` and `build.py`): `Presentation.html` is built. Change `src/` and
  run `python build.py` (see `AGENTS.md`); a direct edit of the built file is lost at the next build.

## Find the step

`D` = `python <skill>/scripts/deck.py`, `F` = the file. Slides are named by `data-name`; `D slides F` lists each slide's
name, chapter title and "heading". Find a slide by what it says with `D texts F | grep -i "words"` (column 1 is the name).

| The user wants | Do |
|---|---|
| A slide setting: time, transition, skip, backup, background, chapter title | `D set-slide F S data-estimate=45 data-skip data-title="Results"` (`--remove attr` undoes) |
| A setting for all slides: footer, slide numbers, progress line, fonts, text size | `D set-deck F data-footer=both "data-footer-text=Q1 2026"` (attributes: `file-format.md` 3) |
| A theme colour | `D set-theme-color F color-accent "#e86a92"` (the active theme; `--theme NAME` for another) |
| Switch the theme | `D activate-theme F Light` (themes: `D block F themes`) |
| A chart from numbers | `D add-chart F S --type bar --data "Q1=12,Q2=20" --unit % [--table NAME]` (more: `features.md` chart rows) |
| Talk versions (routes) | `data-routes` in `file-format.md` 3; read `D set-deck` first: it replaces the whole list, so send every version |
| Data tables | `deckTables` in `file-format.md` 7.4b (`D block F tables`, `D set-block`); a chart or stats follows a table with `data-from-table` |
| Picture sizes, masks, looks | `features.md` 2 (Image rows), file with `add-asset` |
| Words in one piece changed | `D replace-text F "old" "new" [--slide S] [--all]` (text only, never tags) |
| Anything else inside a slide (layout, cards, click steps, words split by tags) | `D show-slide F S > s.html`, edit with the markup in `features.md`, `D replace-slide F S --file s.html` |
| A new slide | `D templates F`, then `D add-slide F --template T --after S --title "..."`, then fill it in as above |
| Order, copy, delete | `D move-slide F S --before S2`, `D duplicate-slide F S [S2 ...] [--count N]` (many copies in one write), `D delete-slide F S1 S2 ...` (several in one write; a delete that breaks another slide's link, a `data-goto` or an `<a href="#name">`, is refused; `set-slide S data-name=new` rewrites such links) |
| Speaker notes | `D set-notes F S --text "Intro.\n2: Point at the chart."` (`2:` lights at click 2; `\n` is a line break; `--file F` also works) |
| A picture, video or sound | `D add-asset F img/team.jpg C:\path\team.jpg`, then `data-asset="img/team.jpg"` on the `img` |
| The slides in another language | see "Translating" below |
| Talk length | `D info F` shows the planned total; set `data-estimate` (seconds) per slide |
| A copy without editor or presenter view | `D export F --kind audience --out copy.html` (no editor, no presenter view, no notes: the editor's Send to the audience; `--kind view` drops only the editor, `no-presenter` only the presenter view, `slides-only` only the notes; private parts and unused files go as in the editor's Share and export; it never writes over the original, also not by another spelling of its path, and writes nothing when the copy would get a validation error the original has not) |
| An edit that does not show in the browser | see "No effect?" below |

Everything else the editor can do is plain markup in `references/features.md` (slide settings 1, element settings 2,
text 3, clicks and animations 4, layout blocks 5, free elements 6, languages 8). The file's anatomy, data blocks and what
breaks it: `references/file-format.md`. Open a reference only for the section you need.

## Work in four steps

1. **Look.** `D info F`, `D slides F`, `D validate F`. Report errors that were already there; fix only what was asked.
2. **Change** the file the user named, in place, with the step from the table. Every write keeps `F.bak` (and once
   `F.orig`), renumbers the slide banners and refuses a change that adds errors. `--dry-run` writes nothing;
   `--out other.html` writes a copy (only when the user asks for one).
3. **Check.** `D validate F` must show 0 errors. Then, after a change to what a slide shows:
   `node <skill>/scripts/render_check.mjs F OUTDIR --slide a,b --fast` for the changed slides (about 15 s), or without
   `--slide` after a deck-wide change (order, footer, theme: about 2 minutes). Exit 1 means a script error, overflowing
   text or a slide that did not show. Look at the screenshots `OUTDIR/NN-name.png` of the slides you changed.
4. **Tell the user** what changed, what you checked, and what to do in the browser if the change does not show.

Other checks: `theme_check.mjs F` (contrast and fit in every theme, after colour changes) and `cue_parity.mjs F` (after
changing an effect or click item's still copy). All three scripts need Node 22+ and Chrome or Edge; they share `browser.mjs`.

## Rules that keep the file working

- **Offline.** No CDN, web fonts or `https://` pictures: embed media with `add-asset`. Links the audience clicks are fine.
- **Slide names** (`data-name`) stay unique: lower-case letters, digits, dashes. `set-slide S data-name=new` updates links.
- **One item per click:** `data-reveal-step="1"`, `"2"`... and remove that item's `reveal` class and `--order` (both fight).
- **Never write what the page makes at run time:** footers, progress line, split letters, drawn charts and QR codes, `src`
  on `[data-asset]`, `is-*` state classes, `contenteditable`. `validate` warns about them.
- **Slide code is inert text:** `<script type="text/plain" data-slide-js>`. No other `<script>`, `on...=`, `javascript:` or iframes.
- **Data blocks stay valid JSON:** change them with `D block F NAME` and `D set-block F NAME --file x.json`.
- **Leave the engine alone:** main style and script, controls, fonts, EDITOR-ONLY and PRESENTER-ONLY marks.
- **Theme colours** (`var(--color-accent)`, `--color-teal`, `--color-text`...) instead of fixed colours.

## Translating

The interface is always English; only slide content is translated. First ask what the user wants, if unclear:

- **Add a language** (the file keeps English and can show German too): the editor's model, stored as `data-tr-de` on
  each element. `D translations F de --slide S > de.json` lists each text unit (`id`, `kind`, `original` HTML, `de`).
  Fill in `de` (keep the tags and their attributes; translate the words only; the notes' `<p>` too), then
  `D set-translations F de --file de.json`: it writes every `data-tr-de`, lists the language in `data-languages` on
  `#deck`, and validates. Without `--slide` it lists every slide; `--missing` lists only the units without a translation.
- **Turn the slides themselves into another language:** `D texts F --json` lists every visible text, plus `[attr]` rows
  for `data-title`, `alt`, `aria-label` and `title`. Change them with `replace-text` or `replace-slide`, and the notes
  with `set-notes`. Then `D set-lang F de` sets `<html lang>` to the new language (refused while `de` is a translation in
  `data-languages`).

Leave alone: `data-name`, e-mail addresses, URLs, `data-qr`, counting numbers, code. A heading split into letters or
words (`<h1 aria-label="Thank you"><span>Thank</span> ...`): change the spans and `aria-label` together. Afterwards run
`D validate F`, `D slides F` (same names and order) and a render check (longer words can overflow).

## No effect?

The browser keeps some settings per presentation (`data-deck-id`), and they win over the file: theme, colours, times,
texts changed in the Texts drawer, swapped pictures. Tell the user to open the file in a private window, or to press
Reset everything kept in this browser under Settings (S) › Advanced › Kept in this browser. `render_check.mjs` uses a
fresh browser, so it shows the file itself.
A later editor save rewrites the themes block, renumbers banners and drops unused pictures; that is expected.
