// ui_flows.mjs: five flows of the real page in a browser, end to end.
//   1. Export subtitles…: a kept transcript (a stand-in speech recognizer) is saved as a zip that really downloads; Python's zipfile reads it
//      and its .vtt and .srt hold the words said.
//   2. The grid window (Edit data…): Esc closes it; Esc in a cell just typed in first takes the typing back, a second Esc closes.
//   3. The Animations tab: dragging a row by its grip with the mouse reorders the rows; the ▲ button (the keyboard's way) does too.
//   4. Insert › Picture and Insert › Camera on full slides: the new element keeps a visible size on the slide (a full flex column or grid
//      once squeezed it to 1 px), is selected, and one Undo takes it away.
//   5. Live captions with two translations survive 50 slide changes while speech streams in: Next, Back, jumps, clicks, a recognition that
//      ends by itself, and the browser stopping it while the window is away (a click in the audience window); the words and both
//      translations keep coming (a stand-in recognizer and a stand-in Translator with delays).
//
//   9. The presenter view at 1366x768 (round 210): in Dutch the tools and Back / Next share one row; Hold moves nothing (the next picture, the time card, the tools); Next is solid amber;
//      the key list opens under the top bar; at 2560x1440 the chrome (top bar, notes buttons) is larger than at 1366.
//  10. The presenter view opened and closed ten times leaves no elements off the page and no listeners behind (round 217).
//  11. Round 222 Settings: panel contrast in the warm themes, search order, nav dots, the Undo message goes with Settings, five theme tiles a row, Match the system.
//  12. Round 234 Settings: Ctrl+K Go to… (keys and touch), the settings search's chosen result, folds put back, the time table's headings, a tall screen.
//  13. Round 235 skill: Help › Use with an AI assistant… (tabs, one command a step, Copy, Save the skill (.zip) read back by Python, Esc, 1366x768 and 390x844).
//  15. Round 236 pack: a damaged file or a browser that cannot unpack shows ONE message (lang en, role alert), aria-busy until the main script ran, <noscript>; a Retina screenshot keeps its size; Save keeps the interface texts packed (reopened, extracted, deck.py).
//  14. Round 236 pictures: a big photo pasted into the editor is stored smaller (WebP, at most 2560 px, still shown), a see-through PNG keeps its see-through parts, one Undo takes it away; File › Make this file smaller… lists pictures, unused files and sound with sizes, applies as one undo step, at 1366x768 and 390x844.
//  16. Round 237 start-up: no frame of the page before the main script started (the deck's own background), a start after 15 s takes its message away, an error while starting shows it; marker words in a slide survive Save as; no narration in a copy without notes or for review.
//  17. Round 241 presenting: B / W with the pen (the board, the key list), the 768x1024 confidence monitor (no band over 24 px; Start and Hold move nothing), More over the Hold strip,
//      reconnect on a short screen, 24 px targets, the venn label's contrast during the glow, the reading view at 1366, Settings at 200%.
//  18. Round 250 editor (editor250): + New slide search, tips above the timeline, Theme and colours…, Insert › Chart and Esc, Replace all's undo, the ▾ beside Present, Make room, the notes under the slide.
//  21. Round 252 presenting (present252, tests/ui_flows_present252.mjs): a version's own times in the pace words, chapter headings, cue sheet; a rehearsal used as the version's times, its Run of show bar; the French process slide on touch.
//  22. Round 253 slides (slides253, tests/ui_flows_slides253.mjs): the chapter glide (on, off, data-morph="off", Back, reduced motion), entrance timings, the Studio tagline, quiz badge, odometer sign, zoom spot, benchmark takeaway, Dutch phone words.
//  25. Round 256 slides (slides256, tests/ui_flows_slides256.mjs): a short list and kinetic words at the optical centre under their heading, a table and a column with a free part close under it, the French process slide clear of the controls bar, Check my slides' top-heavy row and its Centre in the free room (one undo step).
//  26. Round 256 presenting (present256, tests/ui_flows_present256.mjs): "12 Enter" on Next, no key lines on the projector, the ready light (amber, teal, nothing moves, less motion, Ignore Next), the recovery card, skipped chapters over a reload, the end of the talk.
//  24. Round 255 slides (slides255, tests/ui_flows_slides255.mjs): Glide off, before/after at 0 %, 200 % zoom on 1920 and 2560, the presenter Keys list, Go to… (inert page, slides first, matched word), Settings › Quick (no chips, Easy reading switch, forced colours), the progress line's target, the next speaker's line once.
//  23. Round 254 slides (slides254, tests/ui_flows_slides254.mjs): Magic Move by matching words frame by frame (no blink, counts, reorder, Back mid-glide, icons), the cockpit-timer demo, the band time beside the band, the 1366x768 presenter view (bigger Next picture and clock; Black, White, Hold, Start, Pause move nothing).
//  20. Round 251 Download a model (aidownload251, tests/ui_flows_aidownload251.mjs): a stand-in fetch; no request before the press, progress, Stop, resume after a reload, the kept file loads.
//  22. Round 253 AI (ai253, tests/ui_flows_ai253.mjs): notes for every slide one slide at a time (27 rows, existing notes unticked, one undo), "dia 4" opens slide 4, a layout change opens Change layout's search, the tone, a closing slide at the end, lost "press P", the audience card's private list.
//  24. Round 255 AI panel (aipanel255, tests/ui_flows_aipanel255.mjs): the download question keeps the keyboard off Download, one scroller before the first question, 27 rows in a large review window by chapter (pictures, chapter boxes, Space, one undo), On-device AI… in one plain line, the AI menu's pictures and reasons.
//  23. Round 254 AI (ai254, tests/ui_flows_ai254.mjs): notes for every slide with the numbers, the old notes, the talk's own numbering and the first person (stage directions asked again), Stop keeps the count, the "Understood as" chips (named, 24 px, a correction asked again and kept), "the last slide", a thank-you slide at the end, "Delete slide 12".
//  23b. Round 255 AI (ai255, tests/ui_flows_ai255.mjs): with no model the panel says what works now; "thanks!" and "Delete slide 12" need no model; hide, move, duplicate and go to a slide with the panel's Undo; "a 5-minute version" said as words; proofreading with nothing to fix; ids as points dropped; a changed chip stops Apply; Ask again and Forget keep the keyboard.
//  21. Round 252 AI (ai252, tests/ui_flows_ai252.mjs): Proofread every slide + Fix all with a destructive stand-in model changes no element or translation, only listed spelling fixes; Fit my talk from the time chip.
//  19. Round 251 editor (editor251, tests/ui_flows_editor251.mjs): the notes under the slide keep bold, links and lists, follow the Slide tab's field, "10:30" stays words, the chip's list of clicks, and the editor's fixes.
//  20. Round 252 editor (editor252, tests/ui_flows_editor252.mjs): every word of the notes is a line and nothing unseen is deleted, Word bullets in pasted notes, picked slides announced, paste a table and get a chart (outline and canvas), and the editor's fixes.
//  22. Round 253 editor (editor253, tests/ui_flows_editor253.mjs): a thin slide list on a laptop window, + between slides (mouse, Alt, keys, Overview, touch), one ⋯ for the slide's actions, and the editor's fixes.
//  23. Round 254 editor (editor254, tests/ui_flows_editor254.mjs): the slide never smaller in a wider window, chapters as sections of the slide list, and the editor's fixes.
//  24. Round 255 editor (editor255, tests/ui_flows_editor255.mjs): a large window shows the wide slide list with its chapters, the thin list's chapter ticks, and the editor's fixes.
//  27. Round 257 editor (r257b, tests/ui_flows_r257b.mjs): a plain AI command clears the ask box and shows no toast, the welcome's Import replaces the example, Spread over N min says the 5 s floor, the talk length follows the notes, the syntax folds on touch, slide pictures with times and set-apart chapters in the notes window.
//  32. Round 264 editor (r264b, tests/ui_flows_r264b.mjs): Alt+arrows move picked slides together in one undo step, Save one language says how many texts are untranslated, Theme and colours leaves the slide fully visible and previews a theme or palette tile (Esc restores, Enter applies once), tile sizes, one count of texts.
//  31. Round 261 editor (r261b, tests/ui_flows_r261b.mjs): Ready to present lists an unfinished slide and deletes it in one undo step, + Slide search finds Empty slide by blank, leeg, vide, Ctrl+K lists greyed commands last, Edit data has no blank column.
//  31. Round 262 AI panel (ai262b, tests/ui_flows_ai262b.mjs): rename, note, time and theme commands without a model; a wish still asks for it; From my notes count; New presentation in a ?lang=nl deck starts in Dutch.
//  32h. Round 284 editor power use (r284b, tests/ui_flows_r284b.mjs): Hide footer and Change layout apply to every picked slide in one undo step, Format has strikethrough, superscript and subscript.
//  32i. Round 287 Share and export (r287a, tests/ui_flows_r287a.mjs): three cards on the first screen that fit at 1366x768 and 1920x1080, More formats... holds the other six, Ctrl+K finds Share and export for the folded copies.
//  32i. Round 287 Simple menus (r287b, tests/ui_flows_r287b.mjs): a new browser gets the Simple menus (35 to 50 items), View › Show all menus, the All menus chip in Ctrl+K, talk versions keep their row, no tip toast over the AI assistant.
//  32j. Round 288 editor (r288b, tests/ui_flows_r288b.mjs): the Code layout (colours in the slide, lines lit per click), First steps as actions, "code" + Enter adds Code, no false Text does not fit for code, Animations tab names, Theme and settings on Look, Share and export buttons.
//  32l. Round 290 editor (r290b, tests/ui_flows_r290b.mjs): a code paste keeps its lines and indents, Ctrl+A in a code line, Replace code, the code window's first click, one title scale and close rule, the editor's toast, the Animate menu's reason line, the sheet and Share and export widths.
//  32k. Round 289 AI panel (r289b, tests/ui_flows_r289b.mjs): the question quoted while the download question waits, no ticking seconds, the ask field kept; Bigger / Smaller text without a model; the notes chip; the AI menu's note; the On-device AI window's width.
//  32m. Round 291 AI review (r291b, tests/ui_flows_r291b.mjs): an instant command while the download card waits, "add a slide" without a model, "undo" twice, the outline preview's numbers, the From my notes tile, a fresh talk's file name at its first save.
//  32n. Round 292 editor (r292b, tests/ui_flows_r292b.mjs): Place all freely, Group and Align on layout elements, auto Height, A+ after undo, slide-list speed, Chapter field, time chip, Simple menus More..., Share and export, smaller-file fonts, the draft question, Find bar, layout search, Zoom detail, Code layout.
//  32o. Round 293 AI review (r293ai, tests/ui_flows_r293ai.mjs): how-to and "where is" with a text selected, the live "Understood as", a whole new talk, an instant result's own row, the waiting card, the Try chips with a proposal, focus after ×.
//  32q. Round 296 slides and windows (r296a, tests/ui_flows_r296a.mjs): the next slide measured in a free moment, the cube front-on, the race width, the split-flap gap, the chapter strip's distance, the reading window's picture.
//  32r. Round 297 more wow (r297, tests/ui_flows_r297.mjs): the cover's entrance, the thank-you fireworks, the presenter's click dots, the hero art's depth, the pill clear of slide words.
//  32s. Round 298 B (r298b, tests/ui_flows_r298b.mjs): the narrated lesson in Share and export and the Simple menus, the production cue form, Ctrl+K paths, the narration window, Talk versions' first view, compact translation rows, review pins where clicked, transcript headings, the reading view's title.
//  32t. Round 300 fonts (r300, tests/ui_flows_r300.mjs): a font that never loads holds the first slide unseen at most 1.5 s, Next works at once, a font that comes late fits the cover title again.
//  32u. Round 301 sizes (r301a, tests/ui_flows_r301a.mjs): the editor, Welcome, presenter view and Settings grow on 2560 and 3840 wide screens; Next is the same labelled button for a mouse and a finger; Quick tiles are never hollow.
//  32v. Round 302 layouts (r302a, tests/ui_flows_r302a.mjs): one corner scale for the layouts' boxes, a modern Quote, blocks in the middle of the room under a heading, chart labels of 24 px, pale pyramid and funnel on a light theme, calm first states, a cube that reads as one, applause and camera words in the slides' language, the + New slide search order.
//  32w. Round 303 presenter view (r303a, tests/ui_flows_r303a.mjs): the time-recovery card beside Coming up, Coming up's pictures with the warnings row, Rehearse and its message, the live line and the ready word, numbered click cues, Next's focus ring, the End of the talk card, the drawers, the talk end, the operator window.
//  32x. Round 304 talk versions while editing (r304a, tests/ui_flows_r304a.mjs): the Slide tab's version pills outside the fold (mixed for picked slides, one undo step), version dots in the slide list and overview, the slide menu's Versions group, the top bar's version switcher (dim, number, hide, status time, Ctrl+K), Play from here with ?route=, a duplicate that joins its original's versions.
//  32y. Round 305 A talk versions review (r305a, tests/ui_flows_r305a.mjs): In versions pills in sight at 1366x768 with a message per press, check boxes in the slide menu, the version number big and the file number small, Play from here on a left-out slide, slide headings in Talk versions, a new version that copies and switches, Share and export's pills, the presenter's version menu.
//  32u. Round 301 B (r301b, tests/ui_flows_r301b.mjs): the first-time journey: Rehearse and P never show the example instead of the talk, Create my talk, the animation mark and tile wave, Ready to present's list, a big number typed over, the icon search's words to try, Save audience copy and its size, the clock's words.
//  32v. Round 302 B (r302b, tests/ui_flows_r302b.mjs): the power-user review: Ctrl+K ranking and slides by title, the keyboard never left on the page, Find's Tab order and Replace all key, the slide list's Ctrl+A/C/X/V, Ctrl+Space and Ctrl+Alt+L, an early Esc, Check my slides' summary, F7 from the open slide.
//  32w. Round 303 B (r303b, tests/ui_flows_r303b.mjs): the outputs review: PowerPoint text boxes, descriptions and notes parts, deflated zips, the pictures zip's name, the cue sheet's whole clicks, the show pack README, the reading version's date, counts and Editor face, the notes copy's plan line.
//  32x. Round 304 B (r304b, tests/ui_flows_r304b.mjs): the outputs of a talk version: one Slides to output bar in Share and export, <stem>-<version> names, the version's own times, print and cue sheet of the version, the show pack, Ctrl+P asks This version / All slides.
//  32y. Round 305 B (r305b, tests/ui_flows_r305b.mjs): the design review: the thanks fireworks never on the words (en, nl, fr), next and myth-fact as cards, blocks balanced under their heading, eyebrows of 24 px or more, first states as a skeleton, cockpit-timer's own line, the title and thanks eyebrows in nl and fr, the theme tiles showing the slide being edited, the Empty slide's + off its words, the slide name folded away.
//  32z2. Round 307 B (r307b, tests/ui_flows_r307b.mjs): the keyboard and screen-reader review: menu and F7 focus, Tab says the element, names of pins and Less / More, the chapter bar's hit area.
//  32z3. Round 308 A (r308a, tests/ui_flows_r308a.mjs): the editor's helpers: Ctrl+K everyday phrases, Fit my talk (one name, why a choice is greyed), the AI assistant without a model, translation marks as faint brackets, short key rows, Check my slides in plain words.
//  32z4. Round 308 B (r308b, tests/ui_flows_r308b.mjs): the layouts' balance review: a faint count beside the bullet layouts' points, a faint question mark beside the question, the benchmark's rivals and takeaway, morph b's main card tint.
//  32z. Round 306 A (r306a, tests/ui_flows_r306a.mjs): the editor daily-use review: a new slide's title without the text bar over its eyebrow, a list's real text size and Points appear pills, Rotation under Layout, Insert › Picture asks for the file first, alt and full screen of a new picture, Esc and messages, Save's tooltip and the fresh file name.
//  32z. Round 307 A (r307a, tests/ui_flows_r307a.mjs): the presenter view on the day: H holds, the warnings share the Set up row, LIVE says Black, the hold message under its chip, one pace on the Run of show, the recovery card over the speaker box, Rehearse under its chip, tool words at 1024 and 4K, the operator window alone.
//  32p. Round 295 phone and Settings a11y (r295a, tests/ui_flows_r295a.mjs): the Quick page in a phone lying down, Settings focus and Tab order, the Quick grid last row, the phone deck Up next, the tab strip arrow, Close 40 px, less motion.
//  32p. Round 295 B (r295b, tests/ui_flows_r295b.mjs): the AI assistant's chips, help, guesses, add a slide in three languages, a one-slide talk; Share and export's Save labels, badges and JPEG pictures; planned seconds and spotlight out of audience copies; New presentation's one chosen card; a missing slide said at start-up.
//  32q. Round 296 B (r296b, tests/ui_flows_r296b.mjs): a drag on a block outside any layout box places it freely (one undo step), Insert › Line of text types at once, one name for the theme sheet, toasts off the slide, the first Undo with the theme sheet open, the slide menu in groups, picked slides said in the panel, Edit data…, one Esc leaves the text, Insert › Picture's sources.
//  32g. Round 283 start-up (r283b, tests/ui_flows_r283b.mjs): the first slide's font faces are loaded before the page is shown, for the first slide and a #name start, CLS 0.
//  32f. Round 282 editor polish (r282b, tests/ui_flows_r282b.mjs): the Deck tab's long stepper name on one line, the field focus ring, accent tick boxes, level Save buttons in Share and export, the time chip's contrast.
//  32e. Round 280 editor learning curve (r280b, tests/ui_flows_r280b.mjs): a list point comes one per click from the picker and the empty On a click card, Hide slide in the Slide menu, Background focuses the colour, Print or PDF.
//  32d. Round 279 AI panel (r279b, tests/ui_flows_r279b.mjs): a wrong-language reply starts unticked, a text edited while the answer waits, closing the panel mid-request.
//  32c. Round 269 AI panel (ai269b, tests/ui_flows_ai269b.mjs): a font, a picture or small talk is answered at once with the menu path; a one-language copy marks no numbers with a language.
//  32b. Round 267 AI panel (ai267b, tests/ui_flows_ai267b.mjs): an unmatched request, the Try: row, Not now, a Dutch talk from notes, 17 points on one slide.
//  32. Round 265 AI panel (ai265b, tests/ui_flows_ai265b.mjs): Delete slide 1 and 99 names slide 99; the one-line download question; Ready to present under-planned wording and no focus ring; Check my slides is not green with example texts left.
//  30. Round 260 AI panel (ai260b, tests/ui_flows_ai260b.mjs): with no model set up the panel shows instant-command chips and a one-line model card until a request needs the model; Show this slide on a hidden slide; Delete slides 3 and 4 leaves the open slide.
//  29. Round 259 editor (r259b, tests/ui_flows_r259b.mjs): Present ▾ lists Ready to present… and Rehearse, Ctrl+K "fit my talk" ranks Talk length first, Alt+↓ after a click on a thumbnail moves the slide, the Ready to present window.
//  28. Round 258 AI panel (r258b, tests/ui_flows_r258b.mjs): Undo, a swap, hide/show/duplicate of several slides or twice, an open by title as plain commands; "Understood as" under the ask box while typing (Instant, no model / Needs the AI model, said once by a polite status); the scope row folds while a proposal is listed.
//  25. Round 256 editor (editor256, tests/ui_flows_editor256.mjs): Paste your notes without AI (welcome tile, New presentation tile, no model, a Word paste, a layout picked), a 10-minute deck in 2 clicks and one undo step, and the editor's fixes.
//  19. Round 251 presenting (present251): Next after the talk ended, one wording on the last Next, the cue sheet's notes, the Run of show at 3:1 and its ahead/behind band, the hint over Set up, Coming up's captions.
//  18. Round 250 zoom reading (zoom250): a laptop zoomed in to 200% or more shows the slide's words large beside a small slide; Settings › Reading turns it off.
//      Round 251 adds: 200% on a 1366 laptop, docked developer tools and Firefox, the start line and the tip at 400%, Read aloud of the words, the screen reader's languages,
//      reduced transparency, the settings search for plurals, Settings' Tab order and the chapter tip at a window's edge.
//  21. Round 252 a11y (a11y252): Settings' page list at 200% text, the words beside a zoomed slide say click and → to a mouse, Alt+R reads the slide on a desktop page and is in the ? list, the key list's title stays at the top of a low window.
//   7. The editor's top bar at 1092x614 with a late on-device AI answer: the AI menu is there at once, nothing moves; Esc on the start screen leaves no ring.
//
//   node tests/ui_flows.mjs [Presentation.html] [--shard i/n]     (a shard runs only its parts; test.py runs seven side by side)   exit 1 when a flow fails, 2 when the check could not run
import { mkdtempSync, readdirSync, rmSync, readFileSync, writeFileSync, cpSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync, spawnSync } from 'node:child_process';
import { launch, openDeck, sleep } from '../.claude/skills/animated-presentation/scripts/browser.mjs';
import { sourceOf } from './helpers.mjs';
import { ai250 } from './ui_flows_ai250.mjs';
import { editor251 } from './ui_flows_editor251.mjs';
import { editor252 } from './ui_flows_editor252.mjs';
import { editor253 } from './ui_flows_editor253.mjs';
import { editor254 } from './ui_flows_editor254.mjs';
import { editor255 } from './ui_flows_editor255.mjs';
import { editor268 } from './ui_flows_editor268.mjs';
import { editor256 } from './ui_flows_editor256.mjs';
import { r257b } from './ui_flows_r257b.mjs';
import { r258b } from './ui_flows_r258b.mjs';
import { r259b } from './ui_flows_r259b.mjs';
import { r261b } from './ui_flows_r261b.mjs';
import { r264b } from './ui_flows_r264b.mjs';
import { r259a } from './ui_flows_r259a.mjs';
import { r265a } from './ui_flows_r265a.mjs';
import { r266b } from './ui_flows_r266b.mjs';
import { r266a } from './ui_flows_r266a.mjs';
import { r268a } from './ui_flows_r268a.mjs';
import { r270a } from './ui_flows_r270a.mjs';
import { r271a } from './ui_flows_r271a.mjs';
import { r276a } from './ui_flows_r276a.mjs';
import { r282a } from './ui_flows_r282a.mjs';
import { r272a } from './ui_flows_r272a.mjs';
import { r270b } from './ui_flows_r270b.mjs';
import { r271b } from './ui_flows_r271b.mjs';
import { r272b } from './ui_flows_r272b.mjs';
import { r273b } from './ui_flows_r273b.mjs';
import { r274b } from './ui_flows_r274b.mjs';
import { r274a } from './ui_flows_r274a.mjs';
import { r280a } from './ui_flows_r280a.mjs';
import { r275b } from './ui_flows_r275b.mjs';
import { r276b } from './ui_flows_r276b.mjs';
import { r277b } from './ui_flows_r277b.mjs';
import { r277a } from './ui_flows_r277a.mjs';
import { r261a } from './ui_flows_r261a.mjs';
import { r264a } from './ui_flows_r264a.mjs';
import { r257a } from './ui_flows_r257a.mjs';
import { ai251 } from './ui_flows_ai251.mjs';
import { aidownload251 } from './ui_flows_aidownload251.mjs';
import { present252 } from './ui_flows_present252.mjs';
import { r291a } from './ui_flows_r291a.mjs';
import { present256 } from './ui_flows_present256.mjs';
import { ai252 } from './ui_flows_ai252.mjs';
import { ai253 } from './ui_flows_ai253.mjs';
import { ai254 } from './ui_flows_ai254.mjs';
import { aipanel255 } from './ui_flows_aipanel255.mjs';
import { ai255 } from './ui_flows_ai255.mjs';
import { ai260b } from './ui_flows_ai260b.mjs';
import { ai262b } from './ui_flows_ai262b.mjs';
import { ai265b } from './ui_flows_ai265b.mjs';
import { ai267b } from './ui_flows_ai267b.mjs';
import { ai269b } from './ui_flows_ai269b.mjs';
import { r279b } from './ui_flows_r279b.mjs';
import { r280b } from './ui_flows_r280b.mjs';
import { r282b } from './ui_flows_r282b.mjs';
import { r283b } from './ui_flows_r283b.mjs';
import { r284a } from './ui_flows_r284a.mjs';
import { r286a } from './ui_flows_r286a.mjs';
import { r284b } from './ui_flows_r284b.mjs';
import { r286b } from './ui_flows_r286b.mjs';
import { r289a } from './ui_flows_r289a.mjs';
import { r288a } from './ui_flows_r288a.mjs';
import { r290a } from './ui_flows_r290a.mjs';
import { r292a } from './ui_flows_r292a.mjs';
import { r295a } from './ui_flows_r295a.mjs';
import { r296a } from './ui_flows_r296a.mjs';
import { r297 } from './ui_flows_r297.mjs';
import { r298a } from './ui_flows_r298a.mjs';
import { r298b } from './ui_flows_r298b.mjs';
import { r300 } from './ui_flows_r300.mjs';
import { r301a } from './ui_flows_r301a.mjs';
import { r302a } from './ui_flows_r302a.mjs';
import { r303a } from './ui_flows_r303a.mjs';
import { r304a } from './ui_flows_r304a.mjs';
import { r304c } from './ui_flows_r304c.mjs';
import { r305a } from './ui_flows_r305a.mjs';
import { r301b } from './ui_flows_r301b.mjs';
import { r302b } from './ui_flows_r302b.mjs';
import { r303b } from './ui_flows_r303b.mjs';
import { r304b } from './ui_flows_r304b.mjs';
import { r305b } from './ui_flows_r305b.mjs';
import { r306a } from './ui_flows_r306a.mjs';
import { r307a } from './ui_flows_r307a.mjs';
import { r307b } from './ui_flows_r307b.mjs';
import { r308a } from './ui_flows_r308a.mjs';
import { r308b } from './ui_flows_r308b.mjs';
import { r287a } from './ui_flows_r287a.mjs';
import { r287b } from './ui_flows_r287b.mjs';
import { r288b } from './ui_flows_r288b.mjs';
import { r290b } from './ui_flows_r290b.mjs';
import { r292b } from './ui_flows_r292b.mjs';
import { r289b } from './ui_flows_r289b.mjs';
import { r291b } from './ui_flows_r291b.mjs';
import { r293ai } from './ui_flows_r293ai.mjs';
import { r295b } from './ui_flows_r295b.mjs';
import { r296b } from './ui_flows_r296b.mjs';
import { slides253 } from './ui_flows_slides253.mjs';
import { slides254 } from './ui_flows_slides254.mjs';
import { slides255 } from './ui_flows_slides255.mjs';
import { slides256 } from './ui_flows_slides256.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const page = resolve(process.argv[2] || join(here, '..', 'Presentation.html'));
const folder = mkdtempSync(join(tmpdir(), 'ui-flows-'));
const FAKE_SPEECH = `(() => {
  class FakeRecognition {   // (like the browser's: start twice throws; abort and stop end it; while the window is away it is stopped at once)
    constructor() { this.started = false; this.results = []; }
    start() { if (this.started) throw new DOMException('started', 'InvalidStateError'); this.started = true; window.__recognition = this; if (window.__away) setTimeout(() => this.abort(), 30); }
    stop() { if (!this.started) return; this.started = false; setTimeout(() => this.onend && this.onend(), 5); }
    abort() { if (!this.started) return; this.started = false; setTimeout(() => { if (this.onerror) this.onerror({ error: 'aborted' }); if (this.onend) this.onend(); }, 5); }
  }
  window.SpeechRecognition = window.webkitSpeechRecognition = FakeRecognition;
  document.hasFocus = () => !window.__away;
  window.__send = (text, final) => {   // words heard: an interim result replaces the last interim one
    const r = window.__recognition;
    if (!r || !r.started || !r.onresult) return false;
    if (r.interim) r.results.pop();
    const result = [{ transcript: text }];
    result.isFinal = final;
    r.results.push(result);
    r.interim = !final;
    r.onresult({ resultIndex: r.results.length - 1, results: r.results });
    return true;
  };
  window.__say = text => window.__send(text, true);
  window.__endNow = () => { const r = window.__recognition; if (r && r.started) { r.started = false; r.onend && r.onend(); } };   // (it stops by itself after a while)
  window.__goAway = away => { window.__away = away; if (away) { if (window.__recognition) window.__recognition.abort(); } else window.dispatchEvent(new Event('focus')); };
})();`;
const FAKE_TRANSLATOR = `window.Translator = { availability: async () => 'available', create: async options => ({
  translate: text => new Promise(done => setTimeout(() => done(text.split(' ').map(word => options.targetLanguage + '_' + word).join(' ')), 40 + Math.random() * 350)), destroy() {} }) }; 1`;
const FAKE_ASSISTANT = `(() => {
  const ask = text => (/Request[^:\\n]*: (.*)/s.exec(text) || [0, text])[1];   // (the request's words, after "Request:" or "Request (in English; …):")
  const midpoint = text => { const ids = (text.match(/^t\\d+(?= |:)/gm) || []); return ids.length < 4 ? { message: '', actions: [] } : { message: 'Two changes.', actions: [{ type: 'rewrite', target: ids[3], text: 'Changed second' }, { type: 'addPoint', after: ids[2], text: 'Inserted point' }] }; };
  const answer = text => /new slide/i.test(ask(text)) ? { message: 'A slide.', actions: [{ type: 'addSlide', layout: 'statement', title: 'Made by the assistant', texts: ['One idea'] }] } : /midpoint/i.test(ask(text)) ? midpoint(text) : /notes/i.test(ask(text)) ? { message: 'Notes written.', actions: [{ type: 'setNotes', text: 'First point.\\nSecond point.' }] } : /shorter/i.test(ask(text)) ? { message: 'Shorter.', actions: [{ type: 'rewrite', target: 't0', text: 'Short words' }] } : { message: '', actions: [] };
  const session = { inputQuota: 100000, measureInputUsage: async t => t.length / 4, clone: async () => session, destroy() {}, prompt: (text, options) => /slow/i.test(ask(text)) ? new Promise((done, fail) => { const timer = setTimeout(() => done(JSON.stringify({ message: '', actions: [] })), 6000); options?.signal?.addEventListener('abort', () => { clearTimeout(timer); fail(new DOMException('Stopped', 'AbortError')); }); }) : Promise.resolve(JSON.stringify(answer(text))) };
  window.LanguageModel = { availability: async () => 'available', create: async () => session, params: async () => ({}) };
  window.Translator = { availability: async () => 'available', create: async o => ({ translate: text => new Promise(done => setTimeout(() => done(text.split(' ').map(w => /[<>{}]/.test(w) ? w : o.targetLanguage + '_' + w).join(' ')), 20)), destroy() {} }) };
})(); 1`;   // (a stand-in model and translator for the AI assistant panel)
/** What every wait for a freshly opened page asks: loaded, and a slide shown. */
const PAGE_STARTED = `document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active')`;
const KEYS = { Escape: 27, ArrowDown: 40, End: 35, Home: 36, PageDown: 34, Enter: 13, ArrowRight: 39, ArrowLeft: 37 };

const { call, evaluate, waitFor, errors, close, send } = await launch({ width: 1366, height: 768, minutes: 10 });
const problems = [];
/** A touch screen with five touch points (true) or none (false). Never { enabled: false, maxTouchPoints: 0 }: Chrome refuses a count of 0, and the touch screen stayed on for the parts after (round 250). */
const touchScreen = on => call('Emulation.setTouchEmulationEnabled', on ? { enabled: true, maxTouchPoints: 5 } : { enabled: false }).then(r => { if (r && r.error) throw new Error('touch emulation: ' + r.error.message); return r; });
/** Emulates a desktop screen of width x height (one device pixel a CSS pixel, no touch). */
const viewport = (width, height) => call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
/** Presses one key (a letter, or a name in KEYS). */
const press = async k => { const code = KEYS[k] ? k : 'Key' + k.toUpperCase(); await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: k, code, windowsVirtualKeyCode: KEYS[k] || k.toUpperCase().charCodeAt(0) }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: KEYS[k] || k.toUpperCase().charCodeAt(0) }); await sleep(120); };
/** The middle of the element `selector` finds (a JS expression), or null. */
const middle = selector => evaluate(`(e => { if (!e) return null; e.scrollIntoView({ block: 'center', behavior: 'instant' }); const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, r.height]; })(${selector})`);
/** A mouse event at x, y. */
const mouse = (type, x, y, extra = {}) => call('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1, ...extra });
/** A real mouse click on what `selector` finds; false when nothing is there. */
const click = async selector => { const at = await middle(selector); if (!at) return false; await mouse('mouseMoved', at[0], at[1], { button: 'none' }); await mouse('mousePressed', at[0], at[1]); await mouse('mouseReleased', at[0], at[1]); await sleep(400); return true; };
/** A mouse drag in `steps` moves. */
async function drag(x1, y1, x2, y2, steps = 20) {
  await mouse('mouseMoved', x1, y1, { button: 'none' }); await mouse('mousePressed', x1, y1);
  for (let i = 1; i <= steps; i++) { await mouse('mouseMoved', x1 + (x2 - x1) * i / steps, y1 + (y2 - y1) * i / steps, { buttons: 1 }); await sleep(16); }
  await mouse('mouseReleased', x2, y2); await sleep(500);
}
/** Sets the emulated colour scheme ('' = the device's) and keeps animations on: setEmulatedMedia replaces the whole feature list, and dropping reduced-motion lets the machine's own setting leak into the parts after. */
const emulateMedia = (scheme, motion) => call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: scheme }, { name: 'prefers-reduced-motion', value: motion }] });
const emulateScheme = value => emulateMedia(value, 'no-preference');
const check = (ok, text) => { if (!ok) problems.push(text); };
const shardAt = process.argv.indexOf('--shard'), shard = shardAt > 0 ? (([index, count]) => ({ index, count }))(process.argv[shardAt + 1].split('/').map(Number)) : null;
/** Runs one part of the test when this shard has it (`--shard i/n`: the parts of group g go to shard g % n; without it all run); prints the part's seconds when TEST_LAPS is set. Each part ends with its own page state: parts do not lean on each other. */
let partsRun = 0;   // (the parts this run (or shard) ran: the summary line counts them)
async function part(name, group, body) {
  if (shard && group % shard.count !== shard.index) return;
  if (process.env.UI_FLOWS_ONLY && !process.env.UI_FLOWS_ONLY.split(',').includes(name)) return;   // (UI_FLOWS_ONLY=editor230: only the named parts, while working on one)
  partsRun++;
  const began = Date.now();
  await body();
  if (process.env.TEST_LAPS) console.log(`LAP ${name}: ${((Date.now() - began) / 1000).toFixed(0)} s`);
}
const slideIndex = name => evaluate(`[...document.querySelectorAll('#stage > section.scene')].findIndex(s => s.dataset.name === '${name}')`);
/** Deletes the editor's drafts in the browser database (`<deck id>-deck-editor`); true when none is left (a draft makes the editor ask "Go on with your draft?"). */
const dropDrafts = () => evaluate(`(async () => {
  const drafts = async () => indexedDB.databases ? (await indexedDB.databases()).map(d => d.name).filter(name => /-deck-editor$/.test(name)) : [];
  for (const name of await drafts()) await new Promise(done => { const r = indexedDB.deleteDatabase(name); r.onsuccess = r.onerror = r.onblocked = () => done(); });
  return !(await drafts()).length;
})()`);
/** Leaves the page for `url` (about:blank by default) with nothing kept: this page's storage is cleared now and again as it goes (what it writes on pagehide); a `url` with a #slide is a new page too.
    A plain Page.navigate to about:blank left the editor's session keys behind: the tab keeps them for the file's next visit (round 250). */
async function leavePage(url = 'about:blank') {
  await evaluate(`addEventListener('pagehide', () => { try { sessionStorage.clear(); localStorage.clear(); } catch (e) {} }); try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} 1`).catch(() => {});
  if (url.includes('#')) { await call('Page.navigate', { url: 'about:blank' }); await waitFor(`location.href === 'about:blank'`, 15000); }   // (the same file with another #slide is no new page: the editor or presenter view of the part before stayed open; wait for the blank page, as an editor's "Leave?" question is answered first)
  await call('Page.navigate', { url });
}
/** One fresh start for a part (round 250, LEAK1 and LEAK2): clears this page's storage, also what it writes as it goes (talkResume keeps the place, the presenter view open, on pagehide), opens `url` and deletes the editor's drafts, so no part meets what a part before it left. False when the page did not start or a draft stayed. */
async function freshPage(url = pathToFileURL(page).href) {
  await leavePage(url);
  if (!await waitFor(PAGE_STARTED, 60000)) return false;
  const drafts = await dropDrafts(), kept = await evaluate(`Object.keys(sessionStorage).filter(key => !/\\.talkPlace$/.test(key))`), clean = drafts && !kept.length;
  if (!clean) problems.push('fresh page: a draft or a kept place of the part before is still there ' + JSON.stringify({ draftLeft: !drafts, session: kept }));
  return clean;
}
// The AI assistant parts' helpers: the editor opened at a size (touch or not), the panel opened, an element's box, a request asked (true when a proposal came).
const startEditor = async (width, height, touch, file = page, slide = '', query = '', firstRun = false, menus = 'full') => {
  await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: !!touch });
  await call('Emulation.setTouchEmulationEnabled', { enabled: !!touch, maxTouchPoints: 5 });
  if (!await freshPage(pathToFileURL(resolve(file)).href + query)) return false;
  if (!firstRun) await evaluate(`try { localStorage.setItem('presentation-editor.notes-pane', JSON.stringify({ open: false, height: 0, v: 2 })); } catch (e) {} 1`);   // (round 256: the notes row opens by itself the first time on a roomy window; the parts expect it closed unless they ask for the first run)
  await evaluate(menus ? `try { localStorage.setItem('presentation-editor.mode', ${JSON.stringify(menus)}); } catch (e) {} 1` : `try { localStorage.removeItem('presentation-editor.mode'); } catch (e) {} 1`);   // (round 287: the parts test the editor with all menus; menus null: as a new browser, which gets the Simple menus)
  if (slide) { await evaluate(`location.hash = ${JSON.stringify('#' + slide)}; 1`); await sleep(800); }
  await sleep(1000); await evaluate(`document.body.focus(); 1`); await press('e');
  if (await waitFor(`!!document.querySelector('.draft-ask') || !!document.querySelector('.editor-menubar [data-menu-id]') || !!document.querySelector('.editor-bar')`, 30000)) await evaluate(`(b => b && b.click())(document.querySelector('.draft-ask .draft-ask-buttons button:last-child')); 1`);
  if (!await waitFor(`!!document.querySelector('.editor-canvas')`, 30000)) return false;
  await sleep(1500); if (await evaluate(`!!document.querySelector('.welcome-tile')`)) { await press('Escape'); await sleep(600); }
  return true;
};
const openPanel = async () => {
  if (await evaluate(`!!document.querySelector('.editor-menubar [data-menu-id="ai"]')`)) { await evaluate(`document.querySelector('[data-menu-id="ai"]').click(); 1`); await sleep(400); await evaluate(`document.querySelector('[data-command="ai-assistant"]')?.click(); 1`); }
  else { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers: 2, key: 'k', code: 'KeyK', windowsVirtualKeyCode: 75 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers: 2, key: 'k', code: 'KeyK', windowsVirtualKeyCode: 75 }); await sleep(500); await call('Input.insertText', { text: 'AI assistant' }); await sleep(500); await press('Enter'); }
  const shown = await waitFor(`!!document.querySelector('.editor-assistant:not([hidden])')`, 5000);
  await sleep(600);   // (the panel's short entrance)
  return shown;
};
const rect = selector => evaluate(`(e => e ? JSON.parse(JSON.stringify(e.getBoundingClientRect())) : null)(document.querySelector(${JSON.stringify(selector)}))`);
const askNow = async text => { await evaluate(`document.querySelector('.editor-assistant textarea').focus(); 1`); await evaluate(`(t => { t.value = ${JSON.stringify(text)}; t.dispatchEvent(new Event('input', { bubbles: true })); })(document.querySelector('.editor-assistant textarea')); 1`); await evaluate(`document.querySelector('.editor-assistant [data-ai="ask"]').click(); 1`); return waitFor(`!!document.querySelector('.editor-assistant [data-ai="apply"]')`, 12000); };

try {
  if (Number(process.env.UI_FLOWS_CPU) > 1) await call('Emulation.setCPUThrottlingRate', { rate: Number(process.env.UI_FLOWS_CPU) });   // (UI_FLOWS_CPU=6: a slow machine, to bring out races that a busy full run shows now and then)
  await call('Page.addScriptToEvaluateOnNewDocument', { source: FAKE_SPEECH });
  await call('Page.addScriptToEvaluateOnNewDocument', { source: `try { if (!localStorage.getItem('presentation-editor.mode')) localStorage.setItem('presentation-editor.mode', 'full'); } catch (e) {}` });   // (round 287: every part tests the editor with all menus, as before; startEditor(..., menus null) starts as a new browser, with the Simple menus)
  await call('Page.setInterceptFileChooserDialog', { enabled: true });   // (Insert › Picture opens the file chooser: none shows)
  await call('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: folder });
  if (!await openDeck({ call, waitFor }, page)) { console.log('ui_flows: the presentation did not start'); process.exitCode = 2; }
  else {
    await part('captions', 14, async () => {
    // ---- 0. Round 209: in a poll's number field the arrow keys move on to the + and − buttons (a number field has no caret to keep)
    await evaluate(`location.hash = 'poll'; 1`); await sleep(1800); await press('ArrowRight'); await sleep(2800);
    await evaluate(`document.querySelector('section.scene.is-active .fx-poll .fx-adjust input')?.focus(); 1`);
    await press('ArrowRight');
    check(await evaluate(`document.activeElement?.tagName === 'BUTTON' && !!document.activeElement.closest('.fx-adjust')`), 'poll: ArrowRight in the vote field did not move to the + button');
    await press('ArrowLeft');
    check(await evaluate(`document.activeElement?.tagName === 'INPUT' && !!document.activeElement.closest('.fx-adjust')`), 'poll: ArrowLeft from the + button did not come back to the vote field');
    await evaluate(`document.activeElement?.blur(); location.hash = ''; 1`); await sleep(600);
    // ---- 1. Export subtitles… downloads a zip that reads back
    await sleep(800);
    await press('s'); await sleep(600);
    const tick = (id, on) => evaluate(`(e => { if (e.checked !== ${on}) e.click(); return e.checked; })(document.getElementById('${id}'))`);
    await tick('transcriptKeep', true); await tick('captionsShow', false); await tick('captionsOn', true); await sleep(1000);
    await press('Escape');
    await evaluate(`window.__say('Hello and welcome to this talk'); 1`); await sleep(1300);
    await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 }); await sleep(1000);
    await evaluate(`window.__say('The second slide, café'); 1`); await sleep(1300);
    await press('s'); await sleep(500); await tick('captionsOn', false); await sleep(1000);
    await evaluate(`document.getElementById('btnTranscripts').click(); 1`);
    await waitFor(`document.querySelectorAll('.transcripts-dialog[open] .tx-lines li').length >= 2`, 5000);
    await evaluate(`window.__blobs = []; const make = URL.createObjectURL.bind(URL); URL.createObjectURL = b => { window.__blobs.push(b); return make(b); }; 1`);   // (the zip's bytes are read from the page: a download that Chrome writes late under load is not the check)
    check(await click(`document.querySelector('.transcripts-dialog .tx-export')`), 'subtitles: no Export subtitles… button in the Transcripts window');
    await waitFor(`window.__blobs.length > 0`, 20000);
    const bytes = await evaluate(`(async () => { const b = window.__blobs.find(x => x.size > 0); return b ? Array.from(new Uint8Array(await b.arrayBuffer())).map(n => n.toString(16).padStart(2, '0')).join('') : ''; })()`);
    let zip = '';
    if (bytes) { zip = 'from-page.zip'; writeFileSync(join(folder, zip), Buffer.from(bytes, 'hex')); }
    else for (let i = 0; i < 360 && !zip; i++) { await sleep(250); zip = readdirSync(folder).find(name => name.endsWith('.zip')) || ''; }   // (no Blob seen: wait up to 90 s for the file)
    if (!zip) problems.push('subtitles: no zip downloaded (' + readdirSync(folder).join(', ') + ')');
    else {
      const read = execFileSync('python', ['-I', '-c', `import zipfile, sys, json
z = zipfile.ZipFile(sys.argv[1]); assert z.testzip() is None
print(json.dumps({ name: z.read(name).decode('utf-8') for name in z.namelist() }))`, join(folder, zip)]).toString();
      const files = JSON.parse(read), names = Object.keys(files);
      const vtt = names.find(name => name.endsWith('-en.vtt')), srt = names.find(name => name.endsWith('-en.srt'));
      check(vtt && /^WEBVTT/.test(files[vtt]) && /-->/.test(files[vtt]) && files[vtt].includes('Hello and welcome to this talk') && files[vtt].includes('café'), 'subtitles: the .vtt in the zip is wrong: ' + JSON.stringify(files[vtt]));
      check(srt && /^1\r\n\d\d:\d\d:\d\d,\d{3} --> /.test(files[srt]) && files[srt].includes('The second slide, café'), 'subtitles: the .srt in the zip is wrong: ' + JSON.stringify(files[srt]));
    }
    await evaluate(`document.querySelector('.transcripts-dialog').close(); 1`);
    await press('Escape');

    // ---- 5. Live captions and two translations survive 50 slide changes
    await evaluate(FAKE_TRANSLATOR);
    await press('s'); await sleep(600);
    await tick('captionsShow', true); await tick('transcriptKeep', false); await tick('captionsOn', true); await sleep(800);
    for (const code of ['nl', 'fr']) await evaluate(`(e => { if (e && !e.checked) e.click(); return !!e; })(document.querySelector('#captionsTargets input[data-target="${code}"]'))`);
    await sleep(600);
    await press('Escape'); await sleep(300);
    const MOVES = [['ArrowRight', 39], ['ArrowLeft', 37], ['PageDown', 34], ['End', 35], ['Home', 36], [' ', 32], ['ArrowRight', 39], ['PageUp', 33]];
    const move = async ([name, code]) => { const id = name === ' ' ? 'Space' : name; await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: name, code: id, windowsVirtualKeyCode: code }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: name, code: id, windowsVirtualKeyCode: code }); };
    const captionNow = () => evaluate(`(b => b ? { shown: b.classList.contains('is-shown'), lines: [...b.querySelectorAll('.cap-line')].map(l => l.lang + ' ' + l.textContent) } : null)(document.querySelector('#stage .live-captions'))`);
    const complete = (got, probe) => !!got && got.shown && ['en', 'nl', 'fr'].every(lang => got.lines.some(text => text.startsWith(lang) && text.includes(probe)));
    let word = 0;
    const lost = [];
    for (let i = 0; i < 50; i++) {
      let line = '';
      for (let w = 0; w < 5; w++) { line += (line ? ' ' : '') + 'w' + (++word); await evaluate(`window.__send(${JSON.stringify(line)}, ${w === 4}); 1`); await sleep(50); }
      await move(MOVES[i % MOVES.length]);
      if (i % 9 === 4) await evaluate(`window.__endNow(); 1`);
      if (i % 10 === 7) {   // the presenter clicks in the audience window: this window is away and the browser stops its recognition, again and again
        await evaluate(`window.__goAway(true); 1`);
        for (let k = 0; k < 3; k++) { await sleep(700); await move(MOVES[k]); }
        await evaluate(`window.__goAway(false); 1`);
      }
      await sleep(250);
      const probe = 'probe' + i;
      let got = null;
      for (let k = 0; k < 12 && !complete(got, probe); k++) {
        if (!await evaluate(`window.__send(${JSON.stringify('w' + (++word) + ' ' + probe)}, false)`)) { await sleep(250); continue; }
        await sleep(250);
        got = await captionNow();
      }
      if (!complete(got, probe)) lost.push(i + ': ' + JSON.stringify(got));
    }
    check(!lost.length, `captions: after a slide change the words or a translation stopped coming (${lost.length} of 50): ` + lost.slice(0, 3).join(' | '));
    await press('s'); await sleep(500); await tick('captionsOn', false); await press('Escape'); await sleep(300);
    });

    await part('editor', 15, async () => {
    // ---- 2. The grid window and Esc
    await press('e');
    await waitFor(`!!document.querySelector('.editor-canvas')`, 10000); await sleep(900);
    await waitFor(`!!localStorage.getItem('presentation-editor.toured')`, 10000);   // (round 253: the start screen is decided, and shown, with this mark; under the full run's load it came after the press below, and took the click on the chart)
    await evaluate(`[...document.querySelectorAll('button')].find(b => /Look around|See the example/.test(b.textContent))?.click(); 1`); await sleep(300);
    const goSlide = async name => { await evaluate(`document.querySelectorAll('.editor-slide-list > li')[${await slideIndex(name)}].click(); 1`); await sleep(700); };
    await goSlide('race');
    // (round 253: each step waits for the one before it to show: under the full run's load nine browsers share the machine, and fixed pauses let the click land before the chart or its button was there)
    await waitFor(`!!document.querySelector('.editor-canvas section.scene figure.chart')`, 10000);
    await click(`document.querySelector('.editor-canvas section.scene figure.chart')`);
    await click(`document.querySelector('.editor [data-tab="element"]')`);
    await waitFor(`!!document.querySelector('.editor-grid-open')`, 10000);
    const gridOpen = () => evaluate(`!!document.querySelector('.is-grid-window') && !document.querySelector('.editor-dialog').hidden`);
    const openGrid = async () => { await evaluate(`(b => { const d = b && b.closest('details'); if (d) d.open = true; return 1; })(document.querySelector('.editor-grid-open'))`); await click(`document.querySelector('.editor-grid-open')`); await waitFor(`!!document.querySelector('.is-grid-window') && !document.querySelector('.editor-dialog').hidden`, 5000); await sleep(200); };
    await openGrid();
    if (!await gridOpen()) problems.push('grid: Edit data… did not open the window ' + await evaluate(`JSON.stringify({ chart: !!document.querySelector('.editor-canvas section.scene figure.chart'), button: !!document.querySelector('.editor-grid-open'), dialog: !!document.querySelector('.editor-dialog:not([hidden])'), selected: (document.querySelector('.editor-canvas .is-editor-selected') || {}).tagName || '', welcome: !!document.querySelector('.editor-welcome') })`));
    else {
      check(await evaluate(`!!document.activeElement.closest('.is-grid-window [data-r][data-c]')`), 'grid: no cell has the keyboard after opening');
      await press('Escape'); await sleep(300);
      check(!await gridOpen(), 'grid: Esc in a cell (nothing typed) did not close the window');
      await openGrid();
      await press('ArrowDown');
      const was = await evaluate(`document.activeElement.value`);
      await call('Input.insertText', { text: '99' }); await sleep(200);
      await press('Escape'); await sleep(300);
      check(await gridOpen() && await evaluate(`document.activeElement.value`) === was, 'grid: the first Esc after typing did not take the typing back (or closed the window)');
      await press('Escape'); await sleep(300);
      check(!await gridOpen(), 'grid: the second Esc did not close the window');
    }

    // ---- 3. Reordering the animation rows: grip drag and ▲
    await goSlide('process');
    await click(`document.querySelector('.editor [data-tab="animations"]')`);
    const rows = () => evaluate(`[...document.querySelectorAll('.anim-row')].filter(r => r.querySelector(':scope > .anim-grip')).map(r => r.dataset.path + ' ' + (r.querySelector('.anim-target, .anim-name')?.textContent || r.textContent).trim().slice(0, 30))`);
    const texts = list => list.map(line => line.replace(/^\S+ /, ''));
    const before = texts(await rows());
    const grips = await evaluate(`[...document.querySelectorAll('.anim-grip')].filter(g => g.getClientRects().length).map(g => { const r = g.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, r.height]; })`);
    if (before.length < 2 || grips.length < 2) problems.push('animations: fewer than two rows with a grip on the process slide');
    else {
      await drag(grips[0][0], grips[0][1], grips[1][0], grips[1][1] + grips[1][2] * 0.6);
      const dragged = texts(await rows());
      check(dragged[0] === before[1] && dragged[1] === before[0], 'animations: dragging the first grip below the second did not swap them: ' + JSON.stringify([before.slice(0, 2), dragged.slice(0, 2)]));
      check(await click(`[...document.querySelectorAll('.anim-row')].filter(r => r.querySelector(':scope > .anim-grip'))[1]?.querySelector('[data-action="anim-earlier"]')`), 'animations: no ▲ button on the second row');
      const moved = texts(await rows());
      check(moved[0] === before[0] && moved[1] === before[1], 'animations: ▲ on the second row did not move it up: ' + JSON.stringify(moved.slice(0, 2)));
    }
    // ---- 4. A new picture or camera on a full slide keeps a visible size
    for (const name of ['numbers', 'cockpit', 'process', 'title']) {
      await goSlide(name);
      for (const kind of ['image', 'camera']) {
        await evaluate(`[...document.querySelectorAll('.editor-canvas section.scene .content > *')].filter(e => e.getClientRects().length).pop()?.click(); 1`);   // (the last block on show: a touch-only line is hidden here) await sleep(300);
        const count = `document.querySelectorAll('.editor-canvas section.scene :is(.image-frame, .fx-webcam)').length`;
        const was = await evaluate(count);
        await evaluate(`(b => { const c = HTMLInputElement.prototype.click; HTMLInputElement.prototype.click = function () { if (this.type !== 'file') return c.call(this); this.dispatchEvent(new Event('cancel')); };   // (round 306: Insert › Picture opens the file chooser first; here it is cancelled, which leaves the place for a picture)
          try { b.dataset.action = 'insert-kind'; b.dataset.kind = '${kind}'; document.querySelector('.editor').appendChild(b); b.click(); b.remove(); } finally { HTMLInputElement.prototype.click = c; } return 1; })(document.createElement('button'))`); await sleep(900);
        const got = await evaluate(`(() => { const scene = document.querySelector('.editor-canvas section.scene'), frame = [...scene.querySelectorAll(':is(.image-frame, .fx-webcam)')].pop(); if (!frame) return null;
          const r = frame.getBoundingClientRect(), s = scene.getBoundingClientRect(); return { height: r.height / s.height, width: r.width / s.width, on: r.top >= s.top - 1 && r.bottom <= s.bottom + 1, selected: frame.classList.contains('is-editor-selected') }; })()`);
        check(got && got.height > 0.08 && got.width > 0.08 && got.on && got.selected, `insert: a new ${kind} on the ${name} slide is not a visible, selected element on the slide: ` + JSON.stringify(got));
        await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'z', code: 'KeyZ', windowsVirtualKeyCode: 90, modifiers: 2 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'z', code: 'KeyZ', windowsVirtualKeyCode: 90, modifiers: 2 }); await sleep(600);
        check(await evaluate(count) === was, `insert: one Undo did not take the new ${kind} off the ${name} slide`);
      }
    }
    // round 212: Insert > Heading on the first slide offers no "little room left" slide (only a squeezed block does)
    await evaluate(`document.querySelectorAll('.editor-slide-list > li')[0].click(); 1`); await sleep(700);
    await evaluate(`(b => { b.dataset.action = 'insert-kind'; b.dataset.kind = 'heading'; document.querySelector('.editor').appendChild(b); b.click(); b.remove(); return 1; })(document.createElement('button'))`); await sleep(1100);
    check(!await evaluate(`/little room left|Put it on a new slide/.test(document.body.innerText)`), 'insert: a new heading on the first slide offered "little room left"');
    await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'z', code: 'KeyZ', windowsVirtualKeyCode: 90, modifiers: 2 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'z', code: 'KeyZ', windowsVirtualKeyCode: 90, modifiers: 2 }); await sleep(600);
    // ---- 6. Mouse (round 206): a drag from the selected box's edge moves it out of the layout; no frame round the canvas under a menu; the top bar stays one row at 1092 px
    await evaluate(`document.querySelectorAll('.editor-slide-list > li')[0].click(); 1`); await sleep(700);
    if (await click(`document.querySelector('.editor-canvas section.scene h1')`)) {
      const sel = await evaluate(`(r => r ? [r.left, r.top, r.width, r.height] : null)(document.querySelector('.editor-selection')?.getBoundingClientRect())`);
      if (!sel) problems.push('edge drag: clicking the title did not select it');
      else {
        await drag(sel[0] + 2, sel[1] + sel[3] / 2, sel[0] + 2 + 120, sel[1] + sel[3] / 2 + 300);
        check(await evaluate(`!!document.querySelector('.editor-canvas section.scene h1')?.closest('.is-free')`), 'edge drag: pulling the selected title by its edge out of the layout did not place it freely');
        await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'z', code: 'KeyZ', windowsVirtualKeyCode: 90, modifiers: 2 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'z', code: 'KeyZ', windowsVirtualKeyCode: 90, modifiers: 2 }); await sleep(500);
      }
    } else problems.push('edge drag: no title on the first slide');
    // a line only a touch screen shows ("Swipe left to start") stays hidden on the canvas with a mouse, until its keys twin is selected (round 207)
    const touchLine = () => evaluate(`(e => e ? getComputedStyle(e).display : 'none')(document.querySelector('.editor-canvas section.scene .on-touch'))`);
    if (await evaluate(`!!document.querySelector('.editor-canvas section.scene .on-touch')`)) {
      await click(`document.querySelector('.editor-canvas section.scene h1')`);
      check(await touchLine() === 'none', 'touch line: "Swipe left to start" shows on the canvas with a mouse while another element is selected');
      await click(`document.querySelector('.editor-canvas section.scene .on-keys')`);
      check(await touchLine() !== 'none', 'touch line: selecting "Press → to start" does not show its touch twin to edit');
    }
    // no frame round the whole canvas after a click and a key (round 207: right-click a text, Esc, Ctrl+Z; a click on the canvas background, Enter); F6 still shows it
    const frame = () => evaluate(`getComputedStyle(document.querySelector('.editor-canvas')).outlineStyle`);
    const ctrlZ = async () => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'z', code: 'KeyZ', windowsVirtualKeyCode: 90, modifiers: 2 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'z', code: 'KeyZ', windowsVirtualKeyCode: 90, modifiers: 2 }); await sleep(500); };
    const titleAt = await middle(`document.querySelector('.editor-canvas section.scene h1')`);
    if (titleAt) {
      await mouse('mouseMoved', titleAt[0], titleAt[1], { button: 'none' }); await mouse('mousePressed', titleAt[0], titleAt[1], { button: 'right' }); await mouse('mouseReleased', titleAt[0], titleAt[1], { button: 'right' }); await sleep(400);
      await press('Escape'); await ctrlZ();
      check(await frame() === 'none', 'focus: a frame stays round the whole canvas after a right-click on a text, Esc and Ctrl+Z');
    }
    await evaluate(`document.querySelector('.editor-slide-list > li.is-selected')?.focus(); 1`);
    const backAt = await evaluate(`(c => [(c.left + c.right) / 2, c.bottom - 12])(document.querySelector('.editor-canvas').getBoundingClientRect())`);
    await mouse('mouseMoved', backAt[0], backAt[1], { button: 'none' }); await mouse('mousePressed', backAt[0], backAt[1]); await mouse('mouseReleased', backAt[0], backAt[1]); await sleep(400);
    await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 }); await sleep(400);
    await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 }); await sleep(300);
    await ctrlZ();
    check(await frame() === 'none', 'focus: a frame is drawn round the whole canvas after a click on its background, Enter, an arrow and Ctrl+Z');
    let ringed = false;
    for (let i = 0; i < 5 && !ringed; i++) { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'F6', code: 'F6', windowsVirtualKeyCode: 117 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'F6', code: 'F6', windowsVirtualKeyCode: 117 }); await sleep(350); ringed = await evaluate(`document.activeElement === document.querySelector('.editor-canvas')`); }
    check(ringed && await frame() !== 'none', 'focus: F6 to the slide area shows no frame round it (the keyboard user loses the place)');
    await evaluate(`document.querySelector('.editor-canvas')?.focus(); 1`);
    await click(`document.querySelector('.editor-menubar button')`);
    check(await evaluate(`getComputedStyle(document.querySelector('.editor-canvas')).outlineStyle === 'none'`), 'focus: a frame is drawn round the whole canvas while a menu is open');
    await press('Escape');
    await viewport(1092, 614); await sleep(900);
    const barHeight = await evaluate(`document.querySelector('.editor-bar').getBoundingClientRect().height`);
    check(barHeight < 60, `top bar: at 1092x614 the bar wraps to two rows (${Math.round(barHeight)} px high)`);
    await viewport(1366, 768); await sleep(600);

    // ---- 7. The top bar never moves after the editor opens (round 208): with an on-device AI API whose answer comes late, the AI menu is
    //      there at the first draw and Undo, Insert and Find keep their place; Esc on the start screen leaves no ring on a button (1092x614)
    await viewport(1092, 614);
    const { result: { identifier: lateAI } } = await call('Page.addScriptToEvaluateOnNewDocument', { source: `window.Summarizer = { availability: () => new Promise(done => setTimeout(() => done('available'), 2500)), create: async () => ({ summarize: async text => text, destroy() {} }) };` });
    await evaluate(`localStorage.clear(); 1`); await dropDrafts();   // (a draft saved by the edits above (a busy machine saves it sooner) would ask "Go on with your draft?" first)
    if (!await openDeck({ call, waitFor }, page)) problems.push('top bar: the page did not start again');
    else {
      await sleep(800); await evaluate(`document.body.focus(); 1`); await press('e');
      if (await waitFor(`!!document.querySelector('.draft-ask') || !!document.querySelector('.editor-menubar [data-menu-id]')`, 30000)) await evaluate(`(b => b && b.click())(document.querySelector('.draft-ask .draft-ask-buttons button:last-child')); 1`);
      if (!await waitFor(`!!document.querySelector('.editor-menubar [data-menu-id]')`, 30000)) problems.push('top bar: the editor did not open with E');
      const places = () => evaluate(`['#editorMenu-ai', '.editor-bar [data-action="undo"]', '.editor-bar [data-action="insert-menu"]', '.editor-bar [data-action="command-palette"]'].map(s => (e => e && e.getClientRects().length ? Math.round(e.getBoundingClientRect().x) : null)(document.querySelector(s)))`);
      const first = await places();
      check(first[0] !== null, 'top bar: with an on-device AI API the AI menu is not drawn when the editor opens (it comes later and the bar shifts)');
      await sleep(400);
      const ringed = () => evaluate(`[...document.querySelectorAll('.editor button')].filter(b => b.getClientRects().length && getComputedStyle(b).outlineStyle !== 'none' && parseFloat(getComputedStyle(b).outlineWidth) > 0).map(b => b.className || b.textContent.trim().slice(0, 20))`);
      if (await evaluate(`!!document.querySelector('.welcome-tile')`)) {
        await press('Escape'); await sleep(600);
        const left = await ringed();
        check(!left.length, 'focus: Esc on the start screen leaves a ring on ' + left.join(', '));
      }
      await sleep(3000);
      const later = await places();
      check(JSON.stringify(first) === JSON.stringify(later), 'top bar: the bar moved after the on-device AI answered: ' + JSON.stringify([first, later]));
      await click(`document.querySelector('.editor-canvas section.scene h1')`); await click(`document.querySelector('.editor-canvas section.scene h1')`); await press('End'); await call('Input.insertText', { text: 'x' }); await sleep(600); await press('Escape');
      check(JSON.stringify(first) === JSON.stringify(await places()), 'top bar: the bar moved after an edit: ' + JSON.stringify([first, await places()]));
      // (round 213) typing at the end of the cover title: the size shrinks as it grows, and the pause's full fit keeps the same number of lines (no jump from 96 px on 4 lines to 124 px on 5)
      {
        const h1 = `document.querySelector('.editor-canvas section.scene h1')`;
        await click(h1); await click(h1); await press('End');
        for (const ch of ' and a much longer title that keeps on going and going on') { await call('Input.insertText', { text: ch }); await sleep(30); }
        const lines = () => evaluate(`(h => Math.round(h.offsetHeight / parseFloat(getComputedStyle(h).lineHeight)))(${h1})`);
        const typed = await lines(); await sleep(900); const paused = await lines();
        check(typed === paused, 'typing: the cover title had ' + typed + ' lines while typing and ' + paused + ' after the pause (it jumps)');
        await press('Escape'); await sleep(300);
      }
      // (round 209) typing in a text: a drag that starts 3 px inside its border selects words, it does not move the box
      await click(`document.querySelector('.editor-canvas section.scene h1')`); await click(`document.querySelector('.editor-canvas section.scene h1')`); await sleep(300);
      const box = await evaluate(`(r => [r.left, r.top, r.right, r.bottom])(document.querySelector('.editor-canvas section.scene h1').getBoundingClientRect())`);
      const midY = (box[1] + box[3]) / 2;
      await mouse('mouseMoved', box[0] + 3, midY, { button: 'none' }); await mouse('mousePressed', box[0] + 3, midY); await mouse('mouseMoved', box[2] - 20, midY, { button: 'left' }); await mouse('mouseReleased', box[2] - 20, midY); await sleep(300);
      const after = await evaluate(`[(r => [r.left, r.top])(document.querySelector('.editor-canvas section.scene h1').getBoundingClientRect()), String(getSelection()).length]`);
      check(after[1] > 0 && Math.abs(after[0][0] - box[0]) < 2 && Math.abs(after[0][1] - box[1]) < 2, 'typing: a drag from 3 px inside the text\'s edge moved the box or selected nothing: ' + JSON.stringify(after));
      await press('Escape');
      await click(`document.querySelector('#editorMenu-ai')`);
      check(await evaluate(`!!document.querySelector('.editor-menubar-menu [data-command="ai-status"]')`), 'top bar: the AI menu does not open with its On-device AI row');
      await press('Escape');
    }
    await call('Page.removeScriptToEvaluateOnNewDocument', { identifier: lateAI });
    await viewport(1366, 768); await sleep(300);
    // ---- 8. A message raised while an editor dialog is open stays a small card (round 209: it was a tall empty card covering the dialog)
    const ctrlKey = async (k, code, vk) => { for (const type of ['keyDown', 'keyUp']) await call('Input.dispatchKeyEvent', { type, key: k, code, windowsVirtualKeyCode: vk, modifiers: 2 }); };
    await evaluate(`document.querySelector('.editor-dock-head .editor-dock-more').click(); document.querySelector('.editor-menu:not([hidden]) [data-menu="duplicate-slide"]').click(); 1`); await sleep(300);   // (Duplicate: in the slide list's ⋯ since round 253)
    await evaluate(`(b => b && !b.disabled && b.click())(document.querySelector('[data-action="add-slide"]'))`); await sleep(600);
    for (let k = 0; k < 4; k++) { await ctrlKey('z', 'KeyZ', 90); await sleep(40); await ctrlKey('y', 'KeyY', 89); await sleep(40); }
    await sleep(250);
    const toastHeight = await evaluate(`Math.max(0, ...[...document.querySelectorAll('.toast')].filter(e => e.getClientRects().length).map(e => e.getBoundingClientRect().height))`);
    check(toastHeight < 120, `toast: with a dialog open a message is ${Math.round(toastHeight)} px high (a tall empty card)`);
    await evaluate(`document.querySelectorAll('.editor-dialog:not([hidden]) [data-action="close"], .editor-dialog:not([hidden]) .editor-dialog-close').forEach(b => b.click()); 1`); await press('Escape'); await sleep(400);
    // ---- 9. Round 219 (final): at 1024 the Properties drawer lies over the slide: the selection shifts clear of it, a press on that element keeps the drawer and the slide still, a new slide clears the shift; the status words stay on one line
    await viewport(1024, 768); await sleep(900);
    await goSlide('numbers'); await sleep(400);
    const rightmost = await evaluate(`(() => { const els = [...document.querySelectorAll('.editor-canvas section.scene .content *')].filter(e => e.getClientRects().length && e.children.length === 0 && e.textContent.trim() && e.getBoundingClientRect().width < 400); els.sort((a, b) => b.getBoundingClientRect().right - a.getBoundingClientRect().right); if (!els[0]) return null; const r = els[0].getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
    const drawerState = () => evaluate(`(() => ({ shift: document.querySelector('.editor-stage-box').style.translate, open: document.querySelector('.editor-dock[data-dock=right]').classList.contains('is-open'), selected: !!document.querySelector('.editor-canvas .is-editor-selected') }))()`);
    if (rightmost) {
      await mouse('mouseMoved', rightmost[0], rightmost[1], { button: 'none' }); await mouse('mousePressed', rightmost[0], rightmost[1]); await mouse('mouseReleased', rightmost[0], rightmost[1]); await sleep(500);
      await mouse('mouseMoved', 1012, 384, { button: 'none' }); await mouse('mousePressed', 1012, 384); await mouse('mouseReleased', 1012, 384); await sleep(900);
      const opened = await drawerState();
      if (opened.open && opened.shift) {
        const now = await evaluate(`(() => { const r = document.querySelector('.editor-canvas .is-editor-selected').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
        await mouse('mouseMoved', now[0], now[1], { button: 'none' }); await mouse('mousePressed', now[0], now[1]); await mouse('mouseReleased', now[0], now[1]); await sleep(900);
        check((await drawerState()).open, 'drawer at 1024: a press on the selected element closed the Properties drawer (the slide jumps)');
        await evaluate(`document.activeElement && document.activeElement.blur(); 1`);
        for (const type of ['rawKeyDown', 'keyUp']) await call('Input.dispatchKeyEvent', { type, key: 'PageDown', code: 'PageDown', windowsVirtualKeyCode: 34 });
        await sleep(900);
        const after = await drawerState();
        check(!after.selected && !after.shift, 'drawer at 1024: after PageDown nothing is selected but the slide stays shifted (' + JSON.stringify(after) + ')');
      }
    }
    // round 220 (final): a drawer opened by hovering the edge tab closes again when the pointer goes over an element and then onto the empty slide
    if (rightmost) {
      await evaluate(`document.activeElement && document.activeElement.blur(); 1`); await press('Escape'); await sleep(500);
      const tab = await evaluate(`(() => { const r = document.querySelector('.editor-edge-tab[data-dock=right]').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
      const empty = await evaluate(`(() => { const r = document.querySelector('.editor-canvas').getBoundingClientRect(); return [r.x + 8, r.y + r.height / 2]; })()`);
      await mouse('mouseMoved', tab[0], tab[1], { button: 'none' }); await sleep(700);
      if ((await drawerState()).open) {
        await mouse('mouseMoved', rightmost[0], rightmost[1], { button: 'none' }); await sleep(700);
        await mouse('mouseMoved', empty[0], empty[1], { button: 'none' }); await sleep(900);
        check(!(await drawerState()).open, 'drawer at 1024: a hover-opened Properties drawer stays open over the empty slide after the pointer crossed an element');
      }
    }
    const nowrap = await evaluate(`['.editor-status', '.status-slide'].map(s => getComputedStyle(document.querySelector('.editor-statusbar ' + s)).whiteSpace)`);
    check(nowrap.every(w => w === 'nowrap'), 'status bar at 1024: the save state or the word count may wrap onto two lines (' + nowrap + ')');
    await viewport(1366, 768); await sleep(600);
    });

    await part('share', 12, async () => {
    // ---- 10. Round 213: Share and export and Settings, at every size
    // (round 253: a card lists only what the deck holds: the deck gets a kept transcript and an editor comment, so the audience card has more than four private things and its "+N more")
    const sharePage = join(folder, 'share253.html');
    writeFileSync(sharePage, readFileSync(page, 'utf8').replace(' id="deck"', ' id="deck" data-transcripts=\'[{"id":"t253","at":1,"lines":[]}]\'').replace(/(<section class="scene[^"]*" data-name="title"[^>]*)>/, '$1 data-editor-note="Check this">'));
    const shareAt = async (width, height, query, touch) => {
      await evaluate(`try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} 1`);   // (the flows before leave the presenter view open in storage)
      await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: !!touch });
      await call('Emulation.setTouchEmulationEnabled', { enabled: !!touch, maxTouchPoints: 5 });
      await call('Page.navigate', { url: pathToFileURL(sharePage).href + (query || '') });
      if (!await waitFor(PAGE_STARTED, 60000)) return 'the page did not load';
      await sleep(1500); await evaluate(`document.body.focus(); 1`); await press('e');
      if (await waitFor(`!!document.querySelector('.draft-ask') || !!document.querySelector('.editor-menubar [data-menu-id]')`, 30000)) await evaluate(`(b => b && b.click())(document.querySelector('.draft-ask .draft-ask-buttons button:last-child')); 1`);   // (a draft the flows before left behind: Discard)
      if (!await waitFor(`!!document.querySelector('.editor-menubar [data-menu-id]')`, 30000)) return 'the editor did not open (' + await evaluate(`[document.activeElement?.className, document.querySelector('.deck')?.className, [...document.querySelectorAll('[role=dialog]:not([hidden]),[role=alertdialog]')].filter(e => e.getClientRects().length).map(e => e.className).join('|')].join(' / ')`) + ')';
      await sleep(4500); await press('Escape'); await sleep(400);
      await evaluate(`document.getElementById('editorMenu-file').click(); 1`); await sleep(400);
      await evaluate(`[...document.querySelectorAll('[role^=menuitem]')].find(e => /Share and export/.test(e.textContent)).click(); 1`); await sleep(900);
      if (!await evaluate(`!!document.querySelector('.share-cards')`)) return 'Share and export did not open';
      await evaluate(`(b => { if (b && b.getAttribute('aria-expanded') !== 'true') b.click(); })(document.querySelector('.share-more-toggle')); 1`); await sleep(300);   // (round 287: More formats… opens first, so every card is measured as before)
      return await evaluate(`document.querySelectorAll('.share-card').length === 10 && !document.querySelector('.share-more').hidden`) ? '' : 'More formats did not show all ten cards (nine ready, one not ready yet)';
    };
    for (const [width, height, query, touch] of [[1366, 768, '', false], [1920, 1080, '', false], [2560, 1440, '', false], [768, 1024, '?lang=nl', true], [768, 1024, '?lang=fr', false], [390, 844, '?lang=fr', true]]) {
      const where = `share ${width}x${height}${query}${touch ? ' touch' : ''}`;
      { const why = await shareAt(width, height, query, touch); if (why) { problems.push(where + ': ' + why); continue; } }
      const m = await evaluate(`(() => {
        const card = document.querySelector('.editor-dialog-card'), bad = [];
        for (const e of document.querySelectorAll('.share-card *')) { if (!e.getClientRects().length || e.closest('.share-pic i') || ['svg', 'path'].includes(e.localName)) continue; if (e.clientWidth > 0 && e.scrollWidth > e.clientWidth + 1) bad.push(e.localName + '.' + e.className + ' ' + e.scrollWidth + '>' + e.clientWidth); }
        const more = [...document.querySelectorAll('.share-more-private')].map(e => e.getBoundingClientRect().height);
        const pics = [...document.querySelectorAll('.share-pic')].filter(e => e.getClientRects().length).map(e => { const r = e.getBoundingClientRect(), b = e.querySelector('b').getBoundingClientRect(); return Math.max(b.right - r.right, b.bottom - r.bottom); });
        const lines = [...document.querySelectorAll('.share-head h3')].filter(e => e.getClientRects().length).map(e => Math.round(e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight)));
        return { bad, more, pics, lines, tall: card.scrollHeight - card.clientHeight, over: card.scrollWidth > card.clientWidth + 1, cols: getComputedStyle(document.querySelector('.share-cards')).gridTemplateColumns.split(' ').length, focus: document.activeElement === card, ring: getComputedStyle(document.querySelector('.share-choices button')).outlineStyle };
      })()`);
      check(!m.bad.length, where + ': a text runs out of its box (' + m.bad.slice(0, 3).join(', ') + ')');
      check(m.more.length && m.more.every(h => h >= (touch ? 44 : 32) - 1), where + ': the "+N more" button is ' + m.more.join('/') + ' px high');
      check(m.pics.every(d => d <= 0.5), where + ': a file badge sticks out of its picture box');
      check(!m.over, where + ': the window scrolls sideways');
      if (width >= 1800 && !touch) check(m.tall <= 1, where + ': the window scrolls (' + m.tall + ' px too tall): the three rows of cards must fit');
      check(m.focus && m.ring === 'none', where + ': the keyboard is not on the window itself, or a choice carries a ring when it opens');
      if (width >= 1366 && !touch) check(Math.max(...m.lines) <= 2 && m.cols >= 3, where + ': ' + m.cols + ' columns, a title on ' + Math.max(...m.lines) + ' lines');
    }
    // a save window the browser refuses: the copy is downloaded, with the plain words (no browser error)
    const refusedWhy = await shareAt(1366, 768, '', false);
    if (refusedWhy) problems.push('share refused save: ' + refusedWhy);
    else {
      await evaluate(`window.showSaveFilePicker = async () => { throw new DOMException('The user aborted a request.', 'AbortError'); }; document.querySelector('.share-card[data-card=colleague] [data-go]').click(); 1`); await sleep(1200);   // (Esc in the save window: nothing was made)
      await evaluate(`document.getElementById('editorMenu-file').click(); 1`); await sleep(300);
      await evaluate(`[...document.querySelectorAll('[role^=menuitem]')].find(e => /Share and export/.test(e.textContent)).click(); 1`); await sleep(700);
      check(await evaluate(`!document.querySelector('.share-card[data-card=colleague] .share-last')`), 'share: "Last made" shows after Esc in the save window');
      await evaluate(`window.showSaveFilePicker = async () => { throw new DOMException("Failed to execute 'showSaveFilePicker' on 'Window': Must be handling a user gesture", 'SecurityError'); }; document.querySelector('.share-card[data-card=colleague] [data-go]').click(); 1`); await sleep(1200);
      const said = await evaluate(`[...document.querySelectorAll('.toast')].map(e => e.textContent).join(' | ')`);
      check(/Downloads folder/.test(said) && !/showSaveFilePicker|user gesture/.test(said), 'share: a refused save window says "' + said.slice(0, 120) + '"');
      await evaluate(`document.getElementById('editorMenu-file').click(); 1`); await sleep(300);
      await evaluate(`[...document.querySelectorAll('[role^=menuitem]')].find(e => /Share and export/.test(e.textContent)).click(); 1`); await sleep(700);
      check(await evaluate(`!!document.querySelector('.share-card[data-card=colleague] .share-last [data-again]')`), 'share: a card made before has no "Last made" line with Make it again');
    }
    // Settings: the search opens with a thin ring, the print button is the main one, the version picker never cuts its text, a finger gets bigger switches
    for (const [width, height, query, touch] of [[1366, 768, '', false], [390, 844, '?lang=fr', true]]) {
      const where = `settings ${width}x${height}${query}${touch ? ' touch' : ''}`;
      await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: touch });
      await call('Emulation.setTouchEmulationEnabled', { enabled: touch, maxTouchPoints: 5 });
      await call('Page.navigate', { url: pathToFileURL(page).href + query });
      if (!await waitFor(PAGE_STARTED, 60000)) { problems.push(where + ': did not start'); continue; }
      await sleep(1200); await evaluate(`document.getElementById('btnSettings').click(); 1`); await sleep(900);
      await evaluate(`document.querySelector('#settingsNav [data-page="talk"]').click(); 1`); await sleep(300);   // (round 253: Settings opens on Quick; the switches and the version picker are on Talk)
      const s = await evaluate(`(() => { const sel = document.getElementById('routeSelect'), sw = document.querySelector('.settings-card input[type=checkbox]').getBoundingClientRect(), search = document.getElementById('settingsSearch');
        return { cut: sel && !sel.closest('section').hidden ? sel.scrollWidth > sel.clientWidth + 1 : false, sw: [Math.round(sw.width), Math.round(sw.height)], thin: ${touch} || (search.classList.contains('is-fresh') && getComputedStyle(search).boxShadow === 'none'), nav: document.getElementById('settingsNav').scrollWidth }; })()`);
      check(!s.cut, where + ': the Version picker cuts its text');
      check(touch ? s.sw[0] >= 48 && s.sw[1] >= 28 : s.sw[0] >= 42, where + ': a switch is ' + s.sw.join('x'));
      check(s.thin, where + ': the search opens with the strong ring');
      await evaluate(`document.querySelector('#settingsNav button[data-page=files]').click(); 1`); await sleep(500);
      const print = await evaluate(`getComputedStyle(document.getElementById('btnPrint')).backgroundColor`);
      check(/^rgb\(/.test(print) && print !== 'rgb(0, 0, 0)' && !/0, 0, 0, 0/.test(print), where + ': Print or save as PDF is not the main button (' + print + ')');
    }
    await call('Emulation.setTouchEmulationEnabled', { enabled: false });   // (the Settings loop above ends on a touch screen: the keys sheet shows gesture chips there, not keys)
    // Keys sheet (round 230): at 1366x768 the list is longer than the sheet; ArrowDown and End scroll it, PageDown scrolls before it closes
    {
      await viewport(1366, 600);
      await call('Page.navigate', { url: pathToFileURL(page).href });
      if (await waitFor(PAGE_STARTED, 60000)) {
        await sleep(1200); await evaluate(`document.body.focus(); 1`); await call('Input.dispatchKeyEvent', { type: 'keyDown', key: '?', code: 'Slash', text: '?', modifiers: 8, windowsVirtualKeyCode: 191 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: '?', code: 'Slash', modifiers: 8, windowsVirtualKeyCode: 191 }); await sleep(500);
        const list = `document.querySelector('.viewer-keys')`;
        if (await evaluate(`${list} && ${list}.scrollHeight > ${list}.clientHeight + 1`)) {
          await press('ArrowDown'); await sleep(150);
          check(await evaluate(`${list}.scrollTop > 0 && !document.querySelector('.viewer-keys').hidden`), 'keys sheet: ArrowDown scrolls the list');
          await press('End'); await sleep(150);
          check(await evaluate(`${list}.scrollTop + ${list}.clientHeight >= ${list}.scrollHeight - 2`), 'keys sheet: End goes to the last row');
          await press('Home'); await press('PageDown'); await sleep(150);
          check(await evaluate(`${list}.scrollTop > 0 && !document.querySelector('.viewer-keys').hidden`), 'keys sheet: PageDown scrolls before it closes');
        } else problems.push('keys sheet: the list fits, nothing to scroll');
      } else problems.push('keys sheet: did not start');
    }
    // Settings search (round 220): Enter on "caption" goes to the live captions card (not a card in a fold); Esc with words typed clears them first, a second Esc closes
    {
      await viewport(1366, 768);
      await call('Page.navigate', { url: pathToFileURL(page).href });
      if (await waitFor(PAGE_STARTED, 60000)) {
        await sleep(1200); await evaluate(`document.getElementById('btnSettings').click(); 1`); await sleep(900);
        await evaluate(`(s => { s.focus(); s.value = 'caption'; s.dispatchEvent(new Event('input', { bubbles: true })); })(document.getElementById('settingsSearch')); 1`); await sleep(400);
        // Enter on a result never flips a switch
        const boxes = `[...document.querySelectorAll('#settingsSections input[type=checkbox]')].map(c => +c.checked).join('')`;
        await evaluate(`(s => { s.focus(); s.value = 'show live captions'; s.dispatchEvent(new Event('input', { bubbles: true })); })(document.getElementById('settingsSearch')); 1`); await sleep(400);
        const beforeSwitch = await evaluate(boxes);
        await press('Enter'); await sleep(300);
        check(await evaluate(boxes) === beforeSwitch, 'settings search: Enter on a switch row does not turn it');
        await evaluate(`(s => { s.focus(); s.value = 'caption'; s.dispatchEvent(new Event('input', { bubbles: true })); })(document.getElementById('settingsSearch')); 1`); await sleep(400);
        await evaluate(`(s => { s.focus(); s.value = 'caption'; s.dispatchEvent(new Event('input', { bubbles: true })); })(document.getElementById('settingsSearch')); 1`); await sleep(400);
        await evaluate(`document.querySelector('#settingsSections .settings-page:not([hidden]) section:not(.is-filtered-out) :is(input, select, button)').focus(); 1`);
        await press('Escape'); await sleep(300);
        check(await evaluate(`!document.getElementById('settingsPanel').hidden && document.getElementById('settingsSearch').value === ''`), 'settings search: the first Esc clears the words (Settings stays open)');
        await press('Escape'); await sleep(300);
        check(await evaluate(`document.getElementById('settingsPanel').hidden`), 'settings search: the second Esc closes Settings');
      } else problems.push('settings search: did not start');
    }
    // Round 230 (settings2): the keys sheet shows whole at 1366x768 in two columns and lights the pressed key; the Undo message docks under the cards; Settings at 200% zoom has a one-row head
    {
      const load = async (width, height) => {
        await viewport(width, height);
        await call('Page.navigate', { url: pathToFileURL(page).href });
        return waitFor(PAGE_STARTED, 60000);
      };
      if (await load(1366, 768)) {
        await sleep(1200); await evaluate(`document.body.focus(); 1`);
        await call('Input.dispatchKeyEvent', { type: 'keyDown', key: '?', code: 'Slash', text: '?', modifiers: 8, windowsVirtualKeyCode: 191 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: '?', code: 'Slash', modifiers: 8, windowsVirtualKeyCode: 191 }); await sleep(500);
        const sheet = await evaluate(`(() => { const e = document.querySelector('.viewer-keys'); if (!e || e.hidden) return null; return { scroll: e.scrollHeight - e.clientHeight, columns: getComputedStyle(e.querySelector('.keys-drawer-list')).gridTemplateColumns.split(' ').length, top: Math.round(e.getBoundingClientRect().top) }; })()`);
        check(!!sheet && sheet.scroll <= 1, 'keys sheet at 1366x768: no scrolling (' + JSON.stringify(sheet) + ')');
        check(!!sheet && sheet.columns === 2 && sheet.top >= 0, 'keys sheet at 1366x768: two columns, inside the window (' + JSON.stringify(sheet) + ')');
        await press('W'); await sleep(150);
        check(await evaluate(`!!document.querySelector('.viewer-keys [data-action="white"].is-pressed')`), 'keys sheet: pressing W lights its row');
        const sizes = await evaluate(`(() => { const out = {}; document.querySelectorAll('.viewer-keys kbd').forEach(k => { if (/^[→←↓↑]$/.test(k.textContent)) { const r = document.createRange(); r.selectNodeContents(k); out[k.textContent] = Math.round(r.getBoundingClientRect().height); } }); return out; })()`);
        check(Object.keys(sizes).length === 4 && new Set(Object.values(sizes)).size === 1, 'keys sheet: the four arrow keycaps are one height (' + JSON.stringify(sizes) + ')');
        await press('Escape'); await sleep(200);
        // the Undo message of a Settings change stands under the cards, never over one
        await evaluate(`document.getElementById('btnSettings').click(); 1`); await sleep(900);
        await evaluate(`document.querySelector('#settingsNav button[data-page=look]').click(); 1`); await sleep(500);
        await evaluate(`document.getElementById('settingsSections').style.scrollBehavior = 'auto'; document.querySelector('#calmMotion').scrollIntoView({ block: 'center' }); 1`); await sleep(400);
        await evaluate(`document.querySelectorAll('.toast').forEach(t => { if (t.stopToast) t.stopToast(); t.remove(); }); 1`);   // (no message of an earlier step of this part's shard is left to be mistaken for the Undo message)
        await click(`document.querySelector('#calmMotion')`);
        for (let waited = 0; waited < 40 && !await evaluate(`!!document.querySelector('.toast[data-settings-undo].is-docked')`); waited++) await sleep(150);   // (wait for the message itself: a slow shard places it later than 1.2 s)
        const toast = await evaluate(`(() => { const t = document.querySelector('.toast'), s = document.getElementById('settingsSections').getBoundingClientRect(); if (!t) return null; const r = t.getBoundingClientRect(); return { docked: t.classList.contains('is-docked'), over: r.top < s.bottom - 1 && r.bottom > s.top }; })()`);
        check(!!toast && toast.docked && !toast.over, 'settings: the Undo message is docked below the cards (' + JSON.stringify(toast) + ')');
        const chip = await evaluate(`(() => { const c = document.querySelector('#settingsNow .settings-chip[data-toggle="calmMotion"]'); return c ? c.getAttribute('aria-checked') : null; })()`);
        check(chip === 'true', 'settings: the Calm motion chip is a switch that shows On (' + chip + ')');
        await click(`document.querySelector('#settingsNow .settings-chip[data-toggle="calmMotion"]')`); await sleep(500);
        check(await evaluate(`!document.getElementById('calmMotion').checked`), 'settings: a press on the Calm motion chip turns the switch off');
        await evaluate(`document.getElementById('settingsPanel').hidden || document.getElementById('btnCloseSettings').click(); 1`); await sleep(400);
      } else problems.push('round 230 settings2: did not start at 1366x768');
      if (await load(683, 384)) {
        await sleep(1200); await evaluate(`document.getElementById('btnSettings').click(); 1`); await sleep(900);
        const head = await evaluate(`(() => { const s = document.getElementById('settingsSections').getBoundingClientRect(), n = document.getElementById('settingsNav').getBoundingClientRect(), t = document.getElementById('settingsTitle').getBoundingClientRect(); return { top: Math.round(s.top), sameRow: Math.abs(n.top + n.height / 2 - t.top - t.height / 2) < 20, focus: document.activeElement && document.activeElement.id }; })()`);
        check(head.top <= 90 && head.sameRow, 'settings at 683x384: the head is one row of at most 90 px (' + JSON.stringify(head) + ')');
        check(head.focus !== 'settingsSearch', 'settings at 683x384: the search does not take the keyboard on opening');
        await evaluate(`document.getElementById('btnCloseSettings').click(); 1`); await sleep(300);
      } else problems.push('round 230 settings2: did not start at 683x384');
    }
    // Settings, Voice and captions (round 215): at 768 and 683x384 no select is cut and the models table stays inside the card; a language change opens Settings again
    for (const [width, height, query] of [[768, 1024, '?lang=fr'], [768, 1024, '?lang=en'], [683, 384, '?lang=fr']]) {
      const where = `settings voice ${width}x${height}${query}`;
      await viewport(width, height);
      await call('Page.navigate', { url: pathToFileURL(page).href + query });
      if (!await waitFor(PAGE_STARTED, 60000)) { problems.push(where + ': did not start'); continue; }
      await sleep(1200); await evaluate(`document.getElementById('btnSettings').click(); 1`); await sleep(900);
      await evaluate(`document.querySelector('#settingsNav button[data-page=voice]').click(); (f => { if (f) f.open = true; })(document.getElementById('modelsFold')); 1`); await sleep(500);
      const bad = await evaluate(`[...document.querySelectorAll('.settings-card :is(select, .models-table, .models-table *)')].filter(e => e.getClientRects().length && !e.closest('thead') && e.scrollWidth > e.clientWidth + 1).map(e => e.localName + '#' + e.id + ' ' + e.scrollWidth + '>' + e.clientWidth).slice(0, 3).join(', ')`);
      check(!bad, where + ': a text runs out of its box (' + bad + ')');
      check(await evaluate(`(s => s.scrollWidth <= s.clientWidth + 1)(document.getElementById('settingsSections'))`), where + ': the card scrolls sideways');
    }
    {
      await viewport(1366, 768);
      await call('Page.navigate', { url: pathToFileURL(page).href + '?lang=fr' });
      if (await waitFor(PAGE_STARTED, 60000)) {
        await sleep(1200); await evaluate(`document.getElementById('btnSettings').click(); 1`); await sleep(700);
        await evaluate(`document.querySelector('#quickTiles [data-quick="language"]').click(); 1`); await sleep(400);   // (round 253: from Quick, the Language tile opens its card)
        await evaluate(`(s => { s.value = 'en'; s.dispatchEvent(new Event('change')); })(document.getElementById('slideLanguage')); 1`); await sleep(3500);
        check(await evaluate(`!document.getElementById('settingsPanel').hidden && [...document.querySelectorAll('.toast')].length === 0 && !!document.querySelector('#settingsNow .settings-chip')`), 'settings: after a change of the slides\' language Settings is open again with its chip and no toast over it');
        await sleep(800);
        check(await evaluate(`document.activeElement && document.activeElement.id === 'slideLanguage'`), 'settings: after a change of the slides\' language the keyboard is back on the language choice');
      } else problems.push('settings language: did not start');
    }
    await call('Emulation.setTouchEmulationEnabled', { enabled: false });
    await viewport(1366, 768);
    });

    await part('final221', 4, async () => {
    // ---- 10b. Round 221 final: a new talk in the editor (status bar at every width, First steps, a pasted table as a chart)
    const clickWord = (selector, word) => evaluate(`(() => { const e = [...document.querySelectorAll(${JSON.stringify(selector)})].filter(x => x.getClientRects().length).find(x => (x.getAttribute('aria-label') || x.textContent).trim().toLowerCase().includes(${JSON.stringify(word.toLowerCase())})); if (!e) return false; e.click(); return true; })()`);
    const freshEditor = async width => {
      await evaluate(`try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} 1`);
      await viewport(width, 800);
      await call('Page.navigate', { url: pathToFileURL(page).href });
      if (!await waitFor(PAGE_STARTED, 60000)) return false;
      await sleep(1500); await evaluate(`document.getElementById('btnEditor').click(); 1`); await sleep(1500);
      await evaluate(`(b => b && b.click())(document.querySelector('.draft-ask .draft-ask-buttons button:last-child')); 1`); await sleep(1200);   // (a draft the part before left behind: discarded)
      await clickWord('button,article', 'Start a new talk'); await sleep(700); await clickWord('article,button', 'Blank'); await sleep(900); await clickWord('button', 'Create my talk') || await clickWord('button', 'Start fresh'); await sleep(1500);
      return !!await evaluate(`!!document.querySelector('.editor-statusbar')`);
    };
    for (const width of [1100, 1200, 1280, 1366]) {
      if (!await freshEditor(width)) { problems.push('editor ' + width + ': a new talk did not open'); continue; }
      const bar = await evaluate(`(() => { const r = s => { const e = document.querySelector(s); return e && e.getClientRects().length ? e.getBoundingClientRect() : null; }; const form = r('.editor-form-switch'), zoom = r('.editor-zoom'), pill = r('.editor-firstrun'), switchEl = document.querySelector('.editor-form-switch'); return { form: form && [form.left, form.right], zoom: zoom && zoom.left, pill: pill && pill.right, clipped: !!switchEl && switchEl.scrollWidth > switchEl.clientWidth + 1, barOver: document.querySelector('.editor-statusbar').scrollWidth > document.querySelector('.editor-statusbar').clientWidth + 1 }; })()`);
      check(bar.form && bar.zoom && bar.form[1] <= bar.zoom - 8 && !bar.clipped && !bar.barOver, 'editor ' + width + ': Edit as form is squeezed in the status bar (' + JSON.stringify(bar) + ')');
      check(width >= 1300 || !bar.pill, 'editor ' + width + ': the First steps pill shows in a bar too narrow for it');
    }
    if (await freshEditor(1600)) {
      const saved = () => evaluate(`(e => e ? e.querySelector('.firstrun-count').title.includes('✓ Save the file') : null)(document.querySelector('.editor-firstrun'))`);
      await clickWord('button', 'New slide'); await sleep(600); await clickWord('.editor-dialog button', 'Add'); await sleep(900);
      for (const type of ['rawKeyDown', 'keyUp']) await call('Input.dispatchKeyEvent', { type, key: 'z', code: 'KeyZ', windowsVirtualKeyCode: 90, modifiers: 2 });   // (Ctrl+Z)
      await sleep(700);
      check(await saved() === false, 'first steps: Saved ticked after an undo back to a clean page that was never saved');
      await evaluate(`document.getElementById('deck').setAttribute('data-saved-at', new Date(Date.now() + 1000).toISOString()); 1`);
      await clickWord('button', 'New slide'); await sleep(600); await clickWord('.editor-dialog button', 'Add'); await sleep(900);
      check(await saved() === true, 'first steps: Saved did not tick when the file carries a save stamp newer than the list');
      await press('Escape'); await sleep(300);
      const rows = ['Land\tGrowth\tGoal'].concat(Array.from({ length: 15 }, (unused, n) => 'R' + (n + 1) + '\t' + (n + 1) + '\t' + (n + 10))).join('\\n');
      await evaluate(`(() => { const dt = new DataTransfer(); dt.setData('text/plain', '${rows}'); (document.activeElement || document.body).dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); return 1; })()`); await sleep(1200);
      const toast = await evaluate(`[...document.querySelectorAll('.toast')].map(e => e.innerText).join(' / ')`);
      check(/Show as chart/.test(toast), 'pasted table: Show as chart is gone from the message when the slide is too full (' + toast.slice(0, 120) + ')');
      await evaluate(`(t => { t.click(); return 1; })(document.querySelector('.editor-canvas table.data-table td'))`); await sleep(700);
      const tableStatus = await evaluate(`(e => e ? e.textContent : null)(document.querySelector('.status-selection'))`);
      check(/^Table · 15 rows$/.test(tableStatus || ''), 'status bar: a selected table says "Table · 15 rows", not its cells (' + tableStatus + ')');
      await evaluate(`(b => { if (b) b.click(); return 1; })(document.querySelector('[data-action="table-as-chart"]'))`); await sleep(1500);
      const chart = await evaluate(`(c => c ? { caption: !!c.querySelector('figcaption'), rows: c.querySelectorAll('table tr').length, head: c.querySelector('table tr').innerText.replace(/\\s+/g, '|') } : null)(document.querySelector('.editor-canvas .chart'))`);
      check(!!chart && !chart.caption && chart.rows === 13 && /Growth/.test(chart.head), 'table as chart: expected no caption, the header row kept and 12 bars (' + JSON.stringify(chart) + ')');
      check(/12 of the table's 15 rows/.test(await evaluate(`[...document.querySelectorAll('.toast')].map(e => e.innerText).join(' / ')`)), 'table as chart: no message says 12 of 15 rows are shown');
      const chartBox = await evaluate(`(c => { if (!c) return null; const r = c.getBoundingClientRect(), s = c.closest('section.scene').getBoundingClientRect(); return { h: Math.round(r.height), slide: Math.round(s.height), inside: r.bottom <= s.bottom + 1 }; })(document.querySelector('.editor-canvas .chart'))`);
      check(!!chartBox && chartBox.h >= chartBox.slide * 0.2 && chartBox.inside, 'table as chart: the chart is a thin strip or outside the slide (' + JSON.stringify(chartBox) + ')');
      const chartStatus = await evaluate(`(e => e ? e.textContent : null)(document.querySelector('.status-selection'))`);
      check(/^Chart · 12 bars$/.test(chartStatus || ''), 'status bar: a selected chart says "Chart · 12 bars" (' + chartStatus + ')');
    } else problems.push('editor 1600: a new talk did not open');
    });

    await part('rows223', 7, async () => {
    // ---- 13. Round 223 final fixes: a row of figures in a narrow column (60 thin columns, no column gap) stays inside its column; three cards of 25 words step down to the old sizes and stay inside the slide at 1600x900
    const words = 'Our team cut the setup time from two days to one hour by moving every step into a single checklist that anyone can follow without help';
    let html = readFileSync(page, 'utf8');
    const from = html.indexOf('data-name="template-cards"'), to = html.indexOf('</section>', from);
    html = html.slice(0, from) + html.slice(from, to).replace(/(<span>)[^<]*(<\/span>)/g, '$1' + words + '$2') + html.slice(to);
    const wordy = join(folder, 'wordy-cards.html');
    writeFileSync(wordy, html);
    await viewport(1600, 900);
    await call('Page.navigate', { url: pathToFileURL(wordy).href + '?templates=1#template-cards' });
    if (await waitFor(PAGE_STARTED, 60000)) {
      await sleep(3000);
      const fit = await evaluate(`(() => { const s = document.querySelector('section[data-name="template-cards"]'), row = s.querySelector('.cards'), a = s.getBoundingClientRect(), r = row.getBoundingClientRect(); return { wordy: row.classList.contains('is-wordy'), below: Math.round(r.bottom - a.bottom) }; })()`);
      check(fit && fit.wordy && fit.below <= 0, 'three cards of 25 words: ' + JSON.stringify(fit) + ' (is-wordy wanted, and the row inside the slide)');
      const narrow = await evaluate(`(() => { const box = document.createElement('div'); box.style.cssText = 'position:fixed;left:0;top:0;width:296px;z-index:9'; box.innerHTML = '<div class="stats"><div class="stat"><div class="stat-value">1</div><div class="stat-label">a</div></div><div class="stat"><div class="stat-value">2</div><div class="stat-label">b</div></div><div class="stat"><div class="stat-value">3</div><div class="stat-label">c</div></div></div><div class="agenda"><button class="agenda-item"><b>a</b></button><button class="agenda-item"><b>b</b></button></div>'; document.body.appendChild(box); const over = [...box.querySelectorAll('.stats, .stat, .agenda, .agenda-item')].map(e => Math.round(e.getBoundingClientRect().right)).sort((x, y) => y - x)[0]; box.remove(); return over; })()`);
      check(narrow <= 296 + 10, 'a row of figures in a 296 px column runs to ' + narrow + ' px');
    }
    });

    await part('repeat223', 3, async () => {
    // ---- 12. Round 223 repeated rows: Duplicate, Delete and Move on the text of a bullet, a stat or a card act on the row, tile or card; the Counts up to field has the cursor after Enter on a number (a click leaves the keyboard on the slide); the layout tip shows once
    await evaluate(`try { localStorage.clear(); sessionStorage.clear(); localStorage.setItem('presentation-editor.toured', '1'); } catch (e) {} 1`);
    await viewport(1366, 768);
    await call('Page.navigate', { url: pathToFileURL(page).href });
    if (await waitFor(PAGE_STARTED, 60000)) {
      await sleep(1500); await evaluate(`document.getElementById('btnEditor').click(); 1`); await sleep(1800);
      await evaluate(`(b => b && b.click())(document.querySelector('.draft-ask .draft-ask-buttons button:last-child')); 1`); await sleep(900);
      const addLayout = async name => {
        await waitFor(`!!document.querySelector('[data-action="add-slide"]')`, 15000);   // (a busy full run opens the editor later than the fixed sleeps)
        await evaluate(`document.querySelector('[data-action="add-slide"]').click(); 1`); await sleep(1200);
        await click(`[...document.querySelectorAll('.editor-template-grid span')].find(t => t.textContent.trim() === ${JSON.stringify(name)})`); await sleep(1200);
      };
      const act = action => evaluate(`(b => { if (b) b.click(); return !!b; })([...document.querySelectorAll('.editor-panel [data-action="${action}"]')].find(x => x.offsetParent))`);
      const count = selector => evaluate(`document.querySelectorAll('.editor-canvas ${selector}').length`);
      // bullets: the text of the second point
      await addLayout('Bullet points, one per click');
      check(await evaluate(`!!document.querySelector('.editor-layout-chip')`), 'layout tip: no tip after a layout with points');
      await click(`document.querySelectorAll('.editor-canvas .big-list li > span')[1]`); await sleep(500);
      await act('duplicate'); await sleep(500);
      check(await count('.big-list li') === 4 && await count('.big-list li > span') === 4, 'Duplicate on a point\'s text: expected 4 points of one text each, got ' + await count('.big-list li') + ' points and ' + await count('.big-list li > span') + ' texts');
      check(await evaluate(`[...document.querySelectorAll('.editor-canvas .big-list li')].map(li => li.getAttribute('data-reveal-step')).join()`) === '1,2,3,4', 'Duplicate on a point: the copy does not come on the next click');
      await act('delete'); await sleep(500);
      check(await count('.big-list li') === 3, 'Delete on a point\'s text left ' + await count('.big-list li') + ' points (3 wanted)');
      // numbers: the caption of the second tile, then its number
      await addLayout('Numbers');
      check(await evaluate(`!!document.querySelector('.editor-layout-chip')`), 'layout tip: no tip after the Numbers layout');
      await click(`document.querySelectorAll('.editor-canvas .stat-label')[1]`); await sleep(500);
      await act('duplicate'); await sleep(500);
      check(await count('.stats > .stat') === 4 && await count('.stat-label') === 4, 'Duplicate on a stat\'s caption: expected 4 tiles with one caption each, got ' + await count('.stats > .stat') + ' tiles and ' + await count('.stat-label') + ' captions');
      await act('delete'); await sleep(500);
      await click(`document.querySelectorAll('.editor-canvas .stats .count-up')[1]`); await sleep(700);
      const field = await evaluate(`(f => ({ focused: document.activeElement === f, preview: (f && (f.parentElement.querySelector('[data-number-preview]') || {}).textContent) || '' }))(document.querySelector('.editor-panel-body [data-element-field="countUp"]'))`);
      check(!field.focused, 'a click on a number: the Counts up to field took the keyboard from the slide');
      await press('Enter');
      check(await waitFor(`document.activeElement === document.querySelector('.editor-panel-body [data-element-field="countUp"]')`, 3000), 'Enter on a selected number: the Counts up to field has no cursor');   // (round 250: waited for, as the panel is drawn on a frame that a busy full run delays)
      await click(`document.querySelectorAll('.editor-canvas .stats .count-up')[1]`); await sleep(500);
      check(/98\.5/.test(field.preview), 'a click on a number: the field has no "Shown as 98.5%" preview (' + field.preview + ')');
      await act('duplicate'); await sleep(500);
      check(await count('.stats > .stat') === 4 && await count('.stats .count-up') === 4, 'Duplicate on a number: expected 4 tiles with one number each, got ' + await count('.stats > .stat') + ' tiles and ' + await count('.stats .count-up') + ' numbers');
      // cards: the title of the second card (a second click types in it)
      await addLayout('Cards');
      await click(`document.querySelectorAll('.editor-canvas .card b')[1]`); await sleep(400); await click(`document.querySelectorAll('.editor-canvas .card b')[1]`); await sleep(500);
      await act('duplicate'); await sleep(500);
      check(await count('.cards > .card') === 4 && await count('.card b') === 4, 'Duplicate on a card\'s title: expected 4 cards with one title each, got ' + await count('.cards > .card') + ' cards and ' + await count('.card b') + ' titles');
      // the tip comes once for each layout
      await addLayout('Cards');
      check(!await evaluate(`!!document.querySelector('.editor-layout-chip')`), 'layout tip: shown a second time for the same layout');
    } else problems.push('editor: the page did not start for the repeated rows flow');
    });

    await part('settings222', 1, async () => {
    // ---- 11. Round 222 Settings: contrast of the panel in the warm themes, the search order, the nav dots, the toast that goes with Settings, five theme tiles a row, Match the system
    await evaluate(`try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} 1`);
    await viewport(1366, 768);
    await call('Page.navigate', { url: pathToFileURL(page).href });
    if (!await waitFor(PAGE_STARTED, 60000)) { problems.push('settings 222: the page did not start'); return; }
    await sleep(1500);
    const CONTRAST = `(() => { document.getAnimations().forEach(a => { try { a.finish(); } catch (e) {} });   /* (a card that fades in is measured at its end, not at opacity 0) */ const num = c => { const k = /^color\\(/.test(c) ? 255 : 1, m = c.replace(/^color\\(srgb/, '').match(/[\\d.]+/g).map(Number); return { r: m[0] * k, g: m[1] * k, b: m[2] * k, a: m[3] === undefined ? 1 : m[3] }; };
      const lum = ({ r, g, b }) => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
      const over = (top, bot) => ({ r: top.r * top.a + bot.r * (1 - top.a), g: top.g * top.a + bot.g * (1 - top.a), b: top.b * top.a + bot.b * (1 - top.a), a: 1 });
      const bgOf = el => { const chain = []; for (let e = el; e; e = e.parentElement) { const c = num(getComputedStyle(e).backgroundColor); if (c.a > 0) chain.push(c); if (c.a >= 1) break; } let acc = { r: 255, g: 255, b: 255, a: 1 }; for (const c of chain.reverse()) acc = over(c, acc); return acc; };
      const root = document.querySelector('.settings-card'), walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), seen = new Set(), bad = [];
      while (walker.nextNode()) { const n = walker.currentNode; if (!n.textContent.trim()) continue; const el = n.parentElement; if (seen.has(el) || !el.getClientRects().length || el.closest('button:disabled, [disabled], [aria-hidden="true"]')) continue; seen.add(el);
        let op = 1; for (let e = el; e && e !== root; e = e.parentElement) op *= parseFloat(getComputedStyle(e).opacity); const fg = num(getComputedStyle(el).color), bg = bgOf(el), mixed = over({ ...fg, a: fg.a * op }, bg), a = lum(mixed), b = lum(bg), cr = (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
        if (cr < 4.5) bad.push(n.textContent.trim().slice(0, 24) + ' ' + cr.toFixed(2)); }
      return bad; })()`;
    await evaluate(`document.getElementById('btnSettings').click(); 1`); await sleep(900);
    for (const theme of ['Light', 'Editorial', 'Swiss', 'Studio']) {
      await evaluate(`document.querySelector('#settingsNav button[data-page="look"]').click(); 1`); await sleep(300);
      await evaluate(`(t => { if (t) t.click(); return 1; })(document.querySelector('#themePane [data-name="${theme}"]'))`); await sleep(900);
      await evaluate(`document.activeElement && document.activeElement.blur(); 1`);
      for (const pageName of ['talk', 'devices', 'voice', 'look', 'files', 'advanced']) {
        await evaluate(`document.querySelector('#settingsNav button[data-page="${pageName}"]').click(); document.querySelectorAll('.settings-more, .settings-fold').forEach(d => { d.open = true; }); 1`); await sleep(450);
        const bad = await evaluate(CONTRAST);
        check(!bad.length, 'settings ' + theme + ' / ' + pageName + ': texts under 4.5:1 ' + JSON.stringify(bad.slice(0, 4)));
      }
    }
    // final review 254: the total over the plan (Settings › Talk, "Total 15:30 of 14:00 · 1:30 over") reads at 4.5:1 or more in every theme
    await evaluate(`localStorage.setItem('presentation-deck.talkMinutes', '14'); 1`);
    await call('Page.reload', {});
    if (await waitFor(PAGE_STARTED, 60000)) {
      await sleep(1200);
      await evaluate(`document.getElementById('btnSettings').click(); 1`); await sleep(900);
      await evaluate(`document.querySelector('#settingsNav button[data-page="look"]').click(); 1`); await sleep(400);
      const themes = await evaluate(`[...document.querySelectorAll('#themePane [data-name]')].map(t => t.dataset.name)`), overBad = [];
      for (const theme of themes) {
        await evaluate(`document.querySelector('#settingsNav button[data-page="look"]').click(); 1`); await sleep(250);
        await evaluate(`(t => { if (t) t.click(); return 1; })(document.querySelector('#themePane [data-name="${theme}"]'))`); await sleep(700);
        await evaluate(`document.activeElement && document.activeElement.blur(); document.querySelector('#settingsNav button[data-page="talk"]').click(); 1`); await sleep(400);
        const over = await evaluate(`(t => !!t && t.classList.contains('is-over-time') && t.getClientRects().length > 0)(document.getElementById('estimateTotal'))`);
        const bad = (await evaluate(CONTRAST)).filter(line => /^Total /.test(line));
        if (!over || bad.length) overBad.push(theme + ': ' + (over ? bad.join() : 'not over the plan'));
      }
      check(themes.length >= 10 && !overBad.length, 'settings 254: the total over the plan is under 4.5:1 (or not shown) in ' + JSON.stringify({ themes: themes.length, overBad }));
      await evaluate(`localStorage.removeItem('presentation-deck.talkMinutes'); 1`);
      await evaluate(`document.querySelector('#settingsNav button[data-page="look"]').click(); 1`); await sleep(250);
      await evaluate(`(t => { if (t) t.click(); return 1; })(document.querySelector('#themePane [data-name="Studio"]'))`); await sleep(700);
      await evaluate(`document.activeElement && document.activeElement.blur(); document.querySelector('#settingsNav button[data-page="advanced"]').click(); document.getAnimations().forEach(a => { try { a.finish(); } catch (e) {} }); 1`); await sleep(600);   // (as the theme loop above leaves it)
    } else problems.push('settings 254: the page did not start again');
    // five theme tiles a row above 600 px, never a tile alone
    await evaluate(`document.querySelector('#settingsNav button[data-page="look"]').click(); 1`); await sleep(400);
    const rowsOfTiles = () => evaluate(`(() => { const tops = {}; document.querySelectorAll('#themePane .gallery-tile').forEach(t => { const y = Math.round(t.getBoundingClientRect().top); tops[y] = (tops[y] || 0) + 1; }); return Object.values(tops); })()`);
    const tileRows = await rowsOfTiles();
    check(tileRows.length === 2 && tileRows.every(n => n === 5), 'settings: the ten theme tiles are not 5 + 5 at 1366 (' + JSON.stringify(tileRows) + ')');
    // the toast of a theme change goes when Settings closes
    await click(`document.querySelector('#themePane [data-name="Dark"]')`); await sleep(900);
    check(await evaluate(`!!document.querySelector('.toast[data-settings-undo]')`), 'settings: a theme change gave no message with Undo');
    await evaluate(`document.getElementById('btnCloseSettings').click(); 1`); await sleep(500);
    check(await evaluate(`!document.querySelector('.toast')`), 'settings: the Undo message of a theme change stayed after Settings closed');
    // search "caption": the Live captions card comes before the fold of caption settings
    await evaluate(`document.getElementById('btnSettings').click(); 1`); await sleep(900);
    await evaluate(`(f => { f.focus(); f.value = 'caption'; f.dispatchEvent(new Event('input', { bubbles: true })); return 1; })(document.getElementById('settingsSearch'))`); await sleep(700);
    const order = await evaluate(`(() => { const visible = [...document.querySelectorAll('#settingsSections section:not([hidden], .is-filtered-out)')].filter(s => s.getClientRects().length).map(s => (s.querySelector('h3') || {}).textContent); return visible; })()`);
    check(order[0] === 'Live captions', 'settings: the search "caption" shows ' + JSON.stringify(order.slice(0, 3)) + ' first, not the Live captions card');
    await evaluate(`(f => { f.value = ''; f.dispatchEvent(new Event('input', { bubbles: true })); return 1; })(document.getElementById('settingsSearch'))`); await sleep(500);
    // a search dot never changes the height of a page name in the side list
    await evaluate(`document.querySelector('#settingsNav button[data-page="devices"]').click(); 1`); await sleep(300);
    const heights = () => evaluate(`[...document.querySelectorAll('#settingsNav button')].map(b => Math.round(b.getBoundingClientRect().height))`);
    const before = await heights();
    await evaluate(`(f => { f.value = 'screen'; f.dispatchEvent(new Event('input', { bubbles: true })); return 1; })(document.getElementById('settingsSearch'))`); await sleep(600);
    const after = await heights();
    check(JSON.stringify(before) === JSON.stringify(after), 'settings: the side list changed height with search dots (' + JSON.stringify(before) + ' then ' + JSON.stringify(after) + ')');
    await evaluate(`(f => { f.value = ''; f.dispatchEvent(new Event('input', { bubbles: true })); return 1; })(document.getElementById('settingsSearch'))`); await sleep(400);
    // Match the system: the theme follows the device's mode, a picked tile sets its side
    await emulateScheme('dark'); await waitFor(`matchMedia('(prefers-color-scheme: dark)').matches`, 10000); await sleep(400);   // (the page's media query follows the emulation on a rendering frame, which a busy shard can delay)
    await evaluate(`document.querySelector('#settingsNav button[data-page="look"]').click(); 1`); await sleep(400);
    await click(`document.getElementById('themeAuto')`); await waitFor(`document.documentElement.dataset.theme === 'Dark'`, 10000); await sleep(400);
    check(await evaluate(`document.getElementById('themeAuto').checked`) === true, 'match the system: the switch is not on after a click on it');
    check(await evaluate(`document.documentElement.dataset.theme`) === 'Dark' && await evaluate(`document.querySelectorAll('#themePane .theme-side').length`) === 2, 'match the system: not on in a dark device (a moon and a sun on two tiles)');
    await emulateScheme('light'); await waitFor(`!matchMedia('(prefers-color-scheme: dark)').matches`, 10000); await waitFor(`document.documentElement.dataset.theme === 'Light'`, 10000);
    check(await evaluate(`document.documentElement.dataset.theme`) === 'Light', 'match the system: the theme did not follow a light device: ' + await evaluate(`document.documentElement.dataset.theme`));
    const savedLight = `(() => { const key = ((document.getElementById('deck').dataset.deckId || 'deck').replace(/[^\\w-]/g, '') || 'deck') + '-deck.themeAuto'; try { return (JSON.parse(localStorage.getItem(key)) || {}).light; } catch (e) { return null; } })()`;   // (the saved choice under this deck's key (02-state DECK_ID), not the hover try-out: a try-out also sets the theme)
    await click(`document.querySelector('#themePane [data-name="Swiss"]')`);
    const swissAt = await middle(`document.querySelector('#themePane [data-name="Swiss"]')`);
    for (let i = 0; i < 20 && await evaluate(savedLight) !== 'Swiss'; i++) {   // (the pointer leaves the tiles: the try-out of the tile under it (drawn again after the pick) ends, so storage holds the choice itself; a leave while the fade runs is ignored, so it comes back and leaves again)
      if (i && swissAt) { await mouse('mouseMoved', swissAt[0], swissAt[1], { button: 'none' }); await sleep(150); }
      await mouse('mouseMoved', 4, 4, { button: 'none' }); await sleep(350);
    }
    await sleep(300);
    check(await evaluate(savedLight) === 'Swiss', 'match the system: a click on the Swiss tile did not save it as the light side (saved: ' + await evaluate(savedLight) + ')');
    await evaluate(`document.getElementById('btnCloseSettings').click(); 1`); await sleep(500);
    const shown = await evaluate(`document.documentElement.dataset.theme`);
    check(shown === 'Swiss', 'match the system: a light tile did not become the light side (shown: ' + shown + ')');
    await emulateScheme('dark'); await waitFor(`matchMedia('(prefers-color-scheme: dark)').matches`, 10000); await waitFor(`document.documentElement.dataset.theme === 'Dark'`, 10000);
    check(await evaluate(`document.documentElement.dataset.theme`) === 'Dark', 'match the system: the dark side was lost after picking the light side');
    // round 238: Enter on a tile, then Tab to the next one before the fade's change ran: the next tile's try-out never turns Match the system off
    await emulateScheme('light'); await waitFor(`document.documentElement.dataset.theme === 'Swiss'`, 10000);
    await evaluate(`document.getElementById('btnSettings').click(); 1`); await sleep(900);
    await evaluate(`document.querySelector('#settingsNav button[data-page="look"]').click(); 1`); await sleep(400);
    await evaluate(`document.querySelector('#themePane [data-name="Editorial"]').focus(); 1`); await sleep(600);
    await call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
    await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
    await sleep(1500);
    await evaluate(`document.getElementById('btnCloseSettings').click(); 1`); await sleep(500);
    check(await evaluate(`document.documentElement.dataset.theme`) === 'Editorial', 'match the system: Enter then Tab did not keep Editorial as the light side: ' + await evaluate(`document.documentElement.dataset.theme`));
    await emulateScheme('dark'); await waitFor(`document.documentElement.dataset.theme === 'Dark'`, 10000);
    check(await evaluate(`document.documentElement.dataset.theme`) === 'Dark', 'match the system: Enter then Tab on a tile turned Match the system off (the next tile\'s try-out was read as the real state)');
    await emulateScheme('');
    });

    await part('presenter', 13, async () => {
    // ---- 9. The presenter view (round 210)
    const presenterAt = async (width, height, query) => {
      await viewport(width, height);
      await call('Page.navigate', { url: pathToFileURL(page).href + (query || '') });
      if (!await waitFor(PAGE_STARTED, 60000)) return false;
      await sleep(1500); await evaluate(`document.body.focus(); 1`); await press('p'); await sleep(1200);
      return !!await evaluate(`!!document.querySelector('.presenter-tools')`);
    };
    const geometry = selector => evaluate(`(e => { if (!e) return null; const r = e.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]; })(document.querySelector(${JSON.stringify(selector)}))`);
    if (!await presenterAt(1366, 768, '?lang=nl')) problems.push('presenter nl: the presenter view did not open');
    else {
      const rows = await evaluate(`(n => [n.querySelector('.presenter-nav').getBoundingClientRect().top, n.querySelector('.presenter-tools').getBoundingClientRect().top, n.querySelector('.presenter-tools').getBoundingClientRect().bottom - n.querySelector('.presenter-nav').getBoundingClientRect().bottom])(document.querySelector('.presenter-controls'))`);
      check(Math.abs(rows[0] - rows[1]) < 12 && rows[2] < 12, 'presenter nl 1366: the tools wrap below Back / Next (' + JSON.stringify(rows) + ')');
    }
    if (await presenterAt(1366, 768, '?lang=fr')) {   // round 214: in French Coming up shows its titles when it has no room for pictures, never an empty band
      const band = await evaluate(`(u => u.classList.contains('has-room') || u.classList.contains('is-compact') || u.getBoundingClientRect().height < 30)(document.querySelector('.presenter-upnext'))`);
      check(band, 'presenter fr 1366: Coming up is an empty band');
    }
    // round 224 final: pressing Hold moves nothing (no tool button slides by a pixel, whatever the window's height): the whole toolbar and the cards, at two heights
    // round 225: EVERY visible element of the presenter view (not only the toolbar) keeps its rect when Hold or Start is pressed, at four window sizes; the live-state chips themselves are the one thing that may appear
    /** The differences between two lists of element rects (one line each, in page order): moved or resized lines, and lines that appeared (NEW) or went (GONE); never fails on lists of unequal length. */
    const rectChanges = (a, b) => { const out = []; for (let i = 0; i < Math.max(a.length, b.length); i++) if (a[i] !== b[i]) out.push(a[i] === undefined ? 'NEW ' + b[i] : b[i] === undefined ? 'GONE ' + a[i] : a[i] + ' -> ' + b[i].split(' ').slice(1).join(' ')); return out; };
    /** The status strip (round 245): the live frame is a ring that floats over the slide (position absolute), the strip keeps its rect, and the hold chip sits inside the strip, above the slide, never over it or the Next picture. */
    const liveFrame = () => evaluate(`(f => { const room = document.querySelector('.presenter-room'), r = room.getBoundingClientRect(), chip = document.querySelector('.presenter-state[data-state="hold"]:not([hidden])'), main = document.querySelector('.presenter-main').getBoundingClientRect(), next = document.querySelector('.presenter-preview-box').getBoundingClientRect();
      const c = chip && chip.getBoundingClientRect(), hit = b => !!c && b.width > 0 && c.left < b.right && b.left < c.right && c.top < b.bottom && b.top < c.bottom;
      return { floats: !f || f.hidden || getComputedStyle(f).position === 'absolute', strip: [r.x, r.y, r.width, r.height].map(Math.round).join(','), chip: !!c && c.top >= r.top - 1 && c.bottom <= r.bottom + 1 && c.bottom <= main.top + 1 && !hit(main) && !hit(next) }; })(document.querySelector('.presenter-live-frame'))`);
    const everyRect = () => evaluate(`JSON.stringify([...document.querySelectorAll('.presenter-view *')].filter(e => e.getClientRects().length && !(e.closest('.presenter-time-sub') && !e.matches('.presenter-time-sub')) && !(e.closest('.scene') && !e.matches('.scene')) && !(e.closest('.presenter-room') && !e.matches('.presenter-room')) && !e.closest('.presenter-solo-hint, .presenter-tool-chip, .toast, .presenter-countdown, .presenter-clock, .presenter-pace, .presenter-time-bar, .presenter-elapsed, .presenter-live-frame')).map((e, i) => { const r = e.getBoundingClientRect(); return [e.tagName + '.' + e.className.toString().split(' ')[0], Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)].join(' '); }))`);   // (round 245: the strip itself and the kept Set up row are measured too; only the chips inside the strip may come and go)
    for (const [width, height] of [[1366, 520], [1366, 768], [1920, 1080], [768, 1024]]) {
      if (!await presenterAt(width, height, '')) { problems.push('presenter hold ' + width + 'x' + height + ': the presenter view did not open'); continue; }
      const resting = JSON.parse(await everyRect()), frameResting = await liveFrame();
      await evaluate(`document.querySelector('.presenter-hold').click(); 1`); await sleep(1000);
      const holding = JSON.parse(await everyRect()), frameHolding = await liveFrame();
      const moved = rectChanges(resting, holding);
      check(resting.length > 20 && resting.length === holding.length && !moved.length, 'presenter hold ' + width + 'x' + height + ': pressing Hold moved or resized ' + resting.length + '/' + holding.length + ' ' + moved.slice(0, 4).join(' | '));
      await evaluate(`document.querySelector('.presenter-hold').click(); 1`); await sleep(500);   // (Release: the next size starts with the audience not held)
      check(frameHolding.chip && frameResting.floats && frameHolding.floats && frameResting.strip === frameHolding.strip, 'presenter hold ' + width + 'x' + height + ': the hold chip is not in the status strip above the slide, the live frame is in the flow of the page, or the strip moved: ' + JSON.stringify([frameResting, frameHolding]));
    }
    // round 225: Start moves nothing of the presenter view by a pixel (round 245: the kept Set up row keeps its closed "Set up ›" line, never an empty band)
    for (const [width, height] of [[1366, 768], [1920, 1080], [768, 1024]]) {
      await evaluate(`Storage.prototype.setItem = () => {}; localStorage.clear(); sessionStorage.clear(); 1`);   // (a fresh clock: the page must not write the running one back as it unloads)
     
      if (!await presenterAt(width, height, '')) { problems.push('presenter start ' + width + 'x' + height + ': the presenter view did not open'); continue; }
      const resting = JSON.parse(await everyRect());
      const rowShown = await evaluate(`!!document.querySelector('.presenter-setup:not([hidden])')`);
      await evaluate(`document.querySelector('.presenter-pause').click(); 1`); await sleep(900);
      const running = JSON.parse(await everyRect());
      const moved = resting.filter(line => !running.includes(line)).concat(running.filter(line => !resting.includes(line)).map(line => 'NEW ' + line));
      check(rowShown && await evaluate(`!!document.querySelector('.presenter-setup:not([hidden])')`) && !moved.length, 'presenter start ' + width + 'x' + height + ': Start moved or resized ' + moved.slice(0, 4).join(' | ') + (rowShown ? '' : ' (the Set up row was not shown at rest)') + ' AFTER ' + running.filter(l => /presenter-top|time-sub|rows|speaker|setup-slot/.test(l)).join(' | '));
    }
    // round 225: a talk version that plays is named in the presenter view's top bar
    if (await presenterAt(1366, 768, '?route=v-5min')) check(await evaluate(`(c => !!c && !c.hidden && c.textContent.trim().length > 1 && c.getBoundingClientRect().right <= document.querySelector('.presenter-head').getBoundingClientRect().right)(document.querySelector('.presenter-route-button'))`), 'presenter route: the talk version that plays is not named in the top bar');
    else problems.push('presenter route: the presenter view did not open');
    // round 225: in a viewer's window the first Esc after B shows the slide again (as the guide says)
    await evaluate(`Storage.prototype.setItem = () => {}; sessionStorage.clear(); 1`);   // (no presenter view to come back)
    await call('Page.navigate', { url: pathToFileURL(page).href }); await waitFor(PAGE_STARTED, 60000); await sleep(1200);
    await evaluate(`document.body.focus(); 1`); await press('b'); await sleep(300);
    const blacked = await evaluate(`document.getElementById('deck').classList.contains('is-blank')`);
    await press('Escape'); await sleep(300);
    check(blacked && !await evaluate(`document.getElementById('deck').classList.contains('is-blank')`), 'viewer: the first Esc after B did not show the slide again (' + blacked + ')');
    if (!await presenterAt(1366, 768, '')) problems.push('presenter: the presenter view did not open');
    else {
      // round 225 final: Full screen sits next to Exit in the corner (two auto margins had put it in the middle of the bar); the button is added by hand when this browser has no full screen
      check(await evaluate(`(() => { const exit = document.querySelector('.presenter-exit'); let full = document.querySelector('.presenter-nav-fullscreen'); if (!full) { full = document.createElement('button'); full.className = 'presenter-nav-fullscreen'; full.textContent = 'F'; exit.before(full); } return exit.getBoundingClientRect().left - full.getBoundingClientRect().right < 12; })()`), 'presenter 1366x768: Full screen is not next to Exit in the top bar');
      const names = ['.presenter-preview-box', '.presenter-top', '.presenter-controls', '.presenter-nav'];
      const before = await Promise.all(names.map(geometry));
      await evaluate(`document.querySelector('.presenter-hold').click(); 1`); await sleep(1200);
      const after = await Promise.all(names.map(geometry));
      names.forEach((name, i) => check(before[i] && after[i] && before[i][1] === after[i][1] && before[i][3] === after[i][3], 'presenter hold: ' + name + ' moved or changed height (' + JSON.stringify([before[i], after[i]]) + ')'));
      check(await evaluate(`(s => { const r = s && s.getBoundingClientRect(), room = document.querySelector('.presenter-room').getBoundingClientRect(), main = document.querySelector('.presenter-main').getBoundingClientRect(), p = document.querySelector('.presenter-preview-box').getBoundingClientRect(), head = document.querySelector('.presenter-next-head').getBoundingClientRect(); const off = b => r.right <= b.left || b.right <= r.left || r.bottom <= b.top || b.bottom <= r.top; return !!r && !!s.closest('.presenter-room') && r.bottom <= main.top + 1 && r.top >= room.top - 1 && off(p) && off(head); })(document.querySelector('.presenter-state:not([hidden])'))`), 'presenter hold: the hold chip is not in the status strip above the slide, or covers the slide, the Next line or the Next picture (round 245)');
      await evaluate(`document.querySelector('.presenter-hold').click(); 1`); await sleep(600);
      const nextColor = await evaluate(`getComputedStyle(document.querySelector('.presenter-nav-next')).backgroundColor`);
      check(/^rgb\(/.test(nextColor) && !/\//.test(nextColor), 'presenter: Next is see-through at rest (' + nextColor + ')');
      await evaluate(`document.querySelectorAll('.presenter-open-drawer')[1].click(); 1`); await sleep(900);
      const keys = await Promise.all(['.keys-drawer', '.presenter-head'].map(geometry));
      check(keys[0][1] >= keys[1][1] + keys[1][3], 'presenter keys: the key list starts at ' + keys[0][1] + ', over the top bar (ends at ' + (keys[1][1] + keys[1][3]) + ')');
      const small = await evaluate(`[...document.querySelectorAll('.presenter-head > button, .presenter-notes-label button')].filter(b => b.getClientRects().length).map(b => Math.round(b.getBoundingClientRect().height))`);
      await press('Escape');
      if (await presenterAt(2560, 1440, '')) {
        const big = await evaluate(`[...document.querySelectorAll('.presenter-head > button, .presenter-notes-label button')].filter(b => b.getClientRects().length).map(b => Math.round(b.getBoundingClientRect().height))`);
        check(Math.min(...big) > Math.min(...small), 'presenter 2560x1440: the top bar and notes buttons are no larger than at 1366 (' + Math.min(...big) + ' against ' + Math.min(...small) + ' px high)');
        // round 214: the empty band between the Speaker row and Coming up stays small at 2560x1440
        const gap = await evaluate(`(up => { let before = up.closest('.presenter-upnext').previousElementSibling; while (before && !before.getClientRects().length) before = before.previousElementSibling; return up.getBoundingClientRect().top - before.getBoundingClientRect().bottom; })(document.querySelector('.presenter-upnext-row'))`);   // (from the last row shown above Coming up: the Speaker row, or the checks row when it is there)
        check(gap < 80, 'presenter 2560x1440: ' + Math.round(gap) + ' px of empty room between the Speaker row and Coming up (80 at most)');
      }
      await viewport(1366, 768);
      // round 211: a text box of the Texts drawer has the keyboard. One Esc leaves the box and closes the drawer; leaving the presenter view by its X then raises no error
      if (await presenterAt(1366, 768, '')) {
        const before = errors.length;
        await press('t'); await sleep(600);
        await click(`document.querySelector('.texts-drawer textarea, .texts-drawer input[type="text"]')`); await sleep(300);
        await press('Escape'); await sleep(400);
        check(await evaluate(`!document.querySelector('.presenter-drawer.is-open') && !document.activeElement.closest('.presenter-drawer')`), 'presenter texts: one Esc did not leave the box and close the drawer');
        await press('t'); await sleep(600);
        await click(`document.querySelector('.texts-drawer textarea, .texts-drawer input[type="text"]')`); await sleep(300);
        await click(`document.querySelector('.presenter-exit')`); await sleep(1000);
        check(errors.length === before, 'presenter texts: closing the presenter view with a box focused raised ' + errors.slice(before, before + 2).join(' | '));
      }
      // round 216 final: a rehearsal stops the clock; Home (not a move on) leaves it stopped
      if (await presenterAt(1366, 768, '')) {
        const rehearse = `(e => { if (!e) return false; e.click(); return true; })(document.querySelector('.presenter-view [data-tool="rehearse"], .presenter-view .presenter-rehearse, .presenter-view [data-action="rehearse"]'))`;
        await press('ArrowRight'); await sleep(800);
        if (await evaluate(rehearse)) {
          await sleep(1200); await press('ArrowRight'); await sleep(2200); await press('ArrowRight'); await sleep(1200);
          await evaluate(rehearse); await sleep(1500);
          const paused = () => evaluate(`document.querySelector('.presenter-timer').classList.contains('is-paused')`);
          check(await paused(), 'presenter rehearsal: the clock did not stop with the rehearsal');
          await press('Home'); await sleep(2200);
          check(await paused(), 'presenter rehearsal: Home started the stopped clock again');
        } else problems.push('presenter rehearsal: no Rehearse button');
      }

      // round 217: opening and closing the presenter view ten times leaves no panel behind (elements off the page, listeners)
      if (await presenterAt(1366, 768, '')) {
        const memory = async () => {   // (taken with the view closed, and the list of elements the browser hands over is let go again: a held list keeps what was on the page alive)
          await evaluate(`new Promise(done => setTimeout(() => requestAnimationFrame(() => setTimeout(done, 0)), 400))`);   // (round 252: the same settle before both counts: the page's short timers (a fade out) have run, however slow the machine is)
          await call('HeapProfiler.collectGarbage'); await sleep(250); await call('HeapProfiler.collectGarbage');
          const proto = (await call('Runtime.evaluate', { expression: 'HTMLElement.prototype' })).result.result;
          const found = (await call('Runtime.queryObjects', { prototypeObjectId: proto.objectId })).result.objects;
          const counted = await call('Runtime.callFunctionOn', { objectId: found.objectId, functionDeclaration: 'function () { let n = 0, views = 0; for (const e of this) { try { if (!e.isConnected) { n++; if (e.classList.contains(\'presenter-view\')) views++; } } catch (x) { /* a prototype object */ } } return { n, views }; }', returnByValue: true });
          await call('Runtime.releaseObject', { objectId: found.objectId });
          const { n, views } = counted.result.result.value || {};
          return { detached: n, views, listeners: (await call('Memory.getDOMCounters')).result.jsEventListeners };
        };
        const cycle = async () => { await press('Escape'); await sleep(500); await evaluate(`document.body.focus(); 1`); await press('p'); await sleep(900); };
        await cycle(); await cycle(); await press('Escape'); await sleep(500);   // (the first openings fill the caches that stay)
        const first = await memory();
        for (let i = 0; i < 10; i++) { await evaluate(`document.body.focus(); 1`); await press('p'); await sleep(900); await press('Escape'); await sleep(500); }
        const last = await memory();
        check(Number.isFinite(first.detached) && last.detached <= first.detached + 40, 'presenter leak: ' + (last.detached - first.detached) + ' more elements off the page after 10 more openings (' + JSON.stringify([first, last]) + ')');
        check(last.views === 0, 'presenter leak: ' + last.views + ' closed presenter views still held in memory (round 252: an observer or a timer of the closed view keeps it alive)');
        check(last.listeners <= first.listeners + 60, 'presenter leak: ' + (last.listeners - first.listeners) + ' more listeners after 10 more openings');
      }
    }
    });

    await part('presenter226', 3, async () => {
    // ---- round 226: presenter view fixes (Set up box fits and Esc closes only it, Hold label centred, next picture never under the time card at 960x540, More above toasts, Settings above the lesson bars, notes show the line of this screen)
    const presenterAt = async (width, height) => {
      await viewport(width, height);
      await call('Page.navigate', { url: pathToFileURL(page).href });
      if (!await waitFor(PAGE_STARTED, 60000)) return false;
      await evaluate(`Storage.prototype.setItem = () => {}; localStorage.clear(); sessionStorage.clear(); 1`);
      await call('Page.navigate', { url: pathToFileURL(page).href });
      if (!await waitFor(PAGE_STARTED, 60000)) return false;
      await sleep(1500); await evaluate(`document.body.focus(); 1`); await press('p'); await sleep(1200);
      return !!await evaluate(`!!document.querySelector('.presenter-tools')`);
    };
    if (!await presenterAt(1366, 768)) problems.push('presenter 226: the presenter view did not open');
    else {
      await evaluate(`document.querySelector('.presenter-setup-open').click(); 1`); await sleep(500);
      const box = await evaluate(`(b => ({ open: b.classList.contains('is-open'), clipped: b.scrollHeight - b.clientHeight }))(document.querySelector('.presenter-setup'))`);
      check(box.open && box.clipped <= 1, 'presenter 226: the open Set up box is cut by ' + box.clipped + ' px (the Camera row)');
      await press('Escape'); await sleep(400);
      check(await evaluate(`!!document.querySelector('.presenter-tools') && !document.querySelector('.presenter-setup.is-open')`), 'presenter 226: Esc did not close the Set up box and keep the presenter view');
      const centre = await evaluate(`(() => { const b = document.querySelector('.presenter-hold'); if (!b) return 99; const l = b.querySelector('.presenter-tool-label'), i = b.querySelector('.ic'), r = document.createRange(); r.selectNodeContents(l); const t = r.getClientRects()[0], c = x => x.left + x.width / 2; return Math.abs(c(t) - c(i.getBoundingClientRect())); })()`);
      check(centre <= 1.5, 'presenter 226: the Hold label is ' + centre.toFixed(1) + ' px off the centre of its icon');
      const zOf = selector => evaluate(`(e => e ? +getComputedStyle(e).zIndex || 0 : 0)(document.querySelector(${JSON.stringify(selector)}))`);
      check(await zOf('.settings-panel') >= 81, 'presenter 226: the Settings panel is not above the lesson overlays (z-index 80)');
      check(await zOf('.presenter-more-panel') > 50, 'presenter 226: the More list is not above the toasts (z-index 50)');
      check(await evaluate(`(p => ['on-keys', 'on-touch'].every(c => !!document.querySelector('#stage .scene.is-active aside.speaker-notes .' + c) || !!document.querySelector('.presenter-notes .' + c)))(1)`), 'presenter 226: the first notes have no on-keys / on-touch lines');
    }
    if (await presenterAt(960, 540)) {
      const over = await evaluate(`(() => { const p = document.querySelector('.presenter-preview-box'), t = document.querySelector('.presenter-top'); if (!p.getClientRects().length) return 0; return Math.max(0, p.getBoundingClientRect().bottom - t.getBoundingClientRect().top); })()`);
      check(over <= 1, 'presenter 226 at 960x540: the next picture runs ' + Math.round(over) + ' px under the time card');
      const off = await evaluate(`(c => c.getBoundingClientRect().bottom - innerHeight)(document.querySelector('.presenter-controls'))`);
      check(off <= 1, 'presenter 226 at 960x540: the controls are ' + Math.round(off) + ' px off the bottom of the window');
    } else problems.push('presenter 226: the presenter view did not open at 960x540');
    await viewport(1366, 768);
    });

    await part('present227', 1, async () => {
    // ---- round 227: Coming up fills a tall presenter column (no dead band under the Speaker row), the black-screen label is one line at the bottom, a struck-out line is drawn above the words, the thank-you slide's words sit above the fireworks
    const open227 = async (width, height) => {
      await viewport(width, height);
      await call('Page.navigate', { url: pathToFileURL(page).href });
      if (!await waitFor(PAGE_STARTED, 60000)) return false;
      await evaluate(`Storage.prototype.setItem = () => {}; localStorage.clear(); sessionStorage.clear(); 1`);
      await call('Page.navigate', { url: pathToFileURL(page).href });
      if (!await waitFor(PAGE_STARTED, 60000)) return false;
      await sleep(1500); await evaluate(`document.body.focus(); 1`); await press('p'); await sleep(1500);
      return !!await evaluate(`!!document.querySelector('.presenter-tools')`);
    };
    if (!await open227(1920, 1080)) problems.push('present 227: the presenter view did not open at 1920x1080');
    else {
      const band = await evaluate(`(() => { const sp = document.querySelector('.presenter-speaker'), up = document.querySelector('.presenter-upnext > *:not([hidden])'); if (!sp || !up) return 0; return Math.round(up.getBoundingClientRect().top - sp.getBoundingClientRect().bottom); })()`);
      check(band <= 40, 'present 227: a ' + band + ' px dead band between the Speaker row and Coming up at 1920x1080');
      await press('b'); await sleep(500);
      const label = await evaluate(`(c => { if (!c || c.hidden) return null; const r = c.getBoundingClientRect(), main = document.querySelector('.presenter-main').getBoundingClientRect(); return { words: c.textContent, inStrip: !!c.closest('.presenter-room'), above: r.bottom <= main.top + 1, oneLine: r.height <= 30, badge: getComputedStyle(document.querySelector('.presenter-main'), '::after').content }; })(document.querySelector('.presenter-state[data-state="blank"]'))`);
      check(label && /black/i.test(label.words) && label.inStrip && label.above && label.oneLine && label.badge === 'none', 'present 227: the black screen is not said in one line of the status strip above the slide (round 245: no label over the slide) ' + JSON.stringify(label));
    }
    if (await open227(1366, 768)) {
      const strike = await evaluate(`(() => { const scene = document.querySelector('#stage > section.scene.is-active'), p = document.createElement('p'); p.textContent = 'Crossed out'; p.setAttribute('data-reveal-step', '1'); p.setAttribute('data-reveal-effect', 'strike'); p.classList.add('is-revealed'); scene.appendChild(p); const c = getComputedStyle(p); const out = c.textDecorationLine + '|' + c.textDecorationColor + '|' + c.backgroundImage; p.remove(); return out; })()`);
      check(/line-through/.test(strike) && !/gradient/.test(strike) && !/rgba\(0, 0, 0, 0\)/.test(strike), 'present 227: a struck-out line is not drawn above the words (' + strike + ')');
      const above = await evaluate(`(c => c ? getComputedStyle(c).position + '|' + getComputedStyle(c).zIndex : 'none')(document.querySelector('#stage .scene[data-name="thanks"] .thanks-contact > div'))`);
      check(above === 'relative|1', 'present 227: the thank-you words are not above the fireworks (' + above + ')');
    } else problems.push('present 227: the page did not open at 1366x768');
    await viewport(1366, 768);
    });

    await part('presenterReduced235', 13, async () => {
    // ---- round 235: the presenter view's layout with the system's "reduce motion" on (it changes how things move, never where they end up): the controls inside the window at 960x540, no dead band under the Speaker row at 1920x1080
    await emulateMedia('', 'reduce');
    const openAt = async (width, height) => {
      await viewport(width, height);
      await call('Page.navigate', { url: pathToFileURL(page).href });
      if (!await waitFor(PAGE_STARTED, 60000)) return false;
      await evaluate(`Storage.prototype.setItem = () => {}; localStorage.clear(); sessionStorage.clear(); 1`);
      await call('Page.navigate', { url: pathToFileURL(page).href });
      if (!await waitFor(PAGE_STARTED, 60000)) return false;
      await sleep(1500); await evaluate(`document.body.focus(); 1`); await press('p'); await sleep(1500);
      return !!await evaluate(`!!document.querySelector('.presenter-tools')`);
    };
    if (await openAt(960, 540)) {
      check(await evaluate(`matchMedia('(prefers-reduced-motion: reduce)').matches`), 'presenter reduced 235: the page does not see reduced motion');
      const over = await evaluate(`(() => { const p = document.querySelector('.presenter-preview-box'), t = document.querySelector('.presenter-top'); if (!p.getClientRects().length) return 0; return Math.max(0, p.getBoundingClientRect().bottom - t.getBoundingClientRect().top); })()`);
      check(over <= 1, 'presenter reduced 235 at 960x540: the next picture runs ' + Math.round(over) + ' px under the time card');
      const off = await evaluate(`(c => c.getBoundingClientRect().bottom - innerHeight)(document.querySelector('.presenter-controls'))`);
      check(off <= 1, 'presenter reduced 235 at 960x540: the controls are ' + Math.round(off) + ' px off the bottom of the window');
    } else problems.push('presenter reduced 235: the presenter view did not open at 960x540');
    if (await openAt(1920, 1080)) {
      const band = await evaluate(`(() => { const sp = document.querySelector('.presenter-speaker'), ck = document.querySelector('.presenter-checks'), up = document.querySelector('.presenter-upnext > *:not([hidden])'); if (!sp || !up) return 0; const above = ck && ck.getClientRects().length && !ck.closest('.presenter-setup-slot') ? ck : sp; return Math.round(up.getBoundingClientRect().top - above.getBoundingClientRect().bottom); })()`);   /* (the "Animations off" row is a real row: the band is the room between Coming up and what is above it) */
      check(band <= 40, 'presenter reduced 235: a ' + band + ' px dead band between the Speaker row and Coming up at 1920x1080');
    } else problems.push('presenter reduced 235: the presenter view did not open at 1920x1080');
    await emulateMedia('', 'no-preference');
    await viewport(1366, 768);
    });

    await part('settings224', 0, async () => {
    // ---- round 224: a low presenter window (More panel inside the window, every tool in view, no tab of a closed drawer showing) and Settings ("/" and the empty search's shortcuts, a steady scrollbar gutter)
    const open = async (width, height) => {
      await viewport(width, height);
      if (!await freshPage()) return false;
      await sleep(1500); return true;
    };
    if (await open(1366, 520)) {
      await evaluate(`document.body.focus(); 1`); await press('p'); await sleep(1200);
      await evaluate(`document.querySelector('.presenter-more').click(); 1`); await sleep(500);
      const panel = await evaluate(`(p => { const r = p.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom), p.scrollHeight > p.clientHeight ? getComputedStyle(p).overflowY : 'fits']; })(document.querySelector('.presenter-more-panel'))`);
      check(panel[0] >= 0 && panel[1] <= 520 && panel[2] !== 'visible', 'presenter 1366x520: the More panel leaves the window (' + JSON.stringify(panel) + ')');
    } else problems.push('presenter 1366x520: did not start');
    if (await open(700, 500)) {
      await evaluate(`document.body.focus(); 1`); await press('p'); await sleep(1200);
      const out = await evaluate(`[...document.querySelectorAll('.presenter-tools > button')].filter(b => b.getClientRects().length && b.getBoundingClientRect().right > innerWidth + 1).map(b => b.className).join(',')`);
      check(!out, 'presenter 700x500: tools cut off at the right edge (' + out + ')');
      const tab = await evaluate(`(b => !b || b.getBoundingClientRect().right <= 0)(document.querySelector('.texts-tabs [data-tab=images]'))`);
      check(tab, 'presenter 700x500: a tab of the closed Texts drawer shows at the left edge');
    } else problems.push('presenter 700x500: did not start');
    if (await open(1366, 768)) {
      await evaluate(`document.getElementById('btnSettings').click(); 1`); await sleep(900);
      check(await evaluate(`getComputedStyle(document.getElementById('settingsSections')).scrollbarGutter.startsWith('stable')`), 'settings: the page list keeps its scrollbar gutter');
      await evaluate(`document.getElementById('settingsNav').querySelector('button').focus(); 1`); await press('/'); await sleep(300);
      check(await evaluate(`document.activeElement.id === 'settingsSearch' && !document.getElementById('settingsSearchSuggest').hidden && document.querySelectorAll('#settingsSearchSuggest button').length === 3`), 'settings: "/" does not go to Find a setting with three places to start');
      await evaluate(`document.querySelector('#settingsSearchSuggest button').click(); 1`); await sleep(300);
      check(await evaluate(`document.getElementById('settingsSearchSuggest').hidden && !!document.querySelector('.is-flash')`), 'settings: a place offered by the empty search is not shown and lit up');
    } else problems.push('settings 224: did not start');
    });

    await part('editor225', 7, async () => {
    // ---- round 225 editor desk: Undo back to the opened file says so at once; the slide list has + New slide and one ⋯ (round 253); the View menu's two panel rows have different icons; More options rows have space between them
    await viewport(1366, 768);
    if (!await freshPage()) { problems.push('editor 225: the page did not start clean'); return; }
    await sleep(1500);
    await press('e'); await waitFor(`!!document.querySelector('.editor-canvas')`, 10000); await sleep(900);
    check(!await evaluate(`!!document.querySelector('.draft-ask')`), 'editor 225: the editor asks about a draft a part before left');
    await evaluate(`[...document.querySelectorAll('button')].find(b => /Look around|See the example/.test(b.textContent))?.click(); 1`); await sleep(500);
    const status = () => evaluate(`document.querySelector('.editor-status').classList.contains('is-unsaved')`);
    await evaluate(`document.querySelector('.editor-dock-head .editor-dock-more').click(); 1`); await sleep(300);   // (round 253: Duplicate is in the slide list's ⋯ menu)
    await evaluate(`document.querySelector('.editor-menu:not([hidden]) [data-menu="duplicate-slide"]').click(); 1`); await sleep(600);
    check(await status(), 'editor: a change did not show as not saved');
    await evaluate(`document.activeElement && document.activeElement.blur(); document.querySelector('[data-action=undo]').click(); 1`); await sleep(500);
    check(!await status(), 'editor: Undo back to the opened file still says Not saved yet half a second later');
    const actions = await evaluate(`({ bottom: [...document.querySelectorAll('.editor-slide-actions button')].filter(b => b.getClientRects().length).map(b => b.dataset.action), more: document.querySelectorAll('.editor-dock-head .editor-dock-more').length })`);
    check(actions.bottom.join() === 'add-slide' && actions.more === 1, 'editor: the slide list has not + New slide and one ⋯ for the slide actions (round 253): ' + JSON.stringify(actions));
    const gap = await evaluate(`(d => { d.open = true; const [a, b] = [...d.querySelectorAll(':scope > label.editor-check')].slice(0, 2).map(e => e.getBoundingClientRect()); return b.top - a.bottom; })(document.querySelector('details[data-more=slideTalk]'))`);
    check(gap >= 6, 'editor: the More options rows touch (' + gap + ' px between Hide and Extra slide)');
    await evaluate(`[...document.querySelectorAll('.editor-menubar button')].find(b => b.textContent.trim() === 'View')?.click(); 1`); await sleep(400);
    const icons = await evaluate(`['pin-left', 'pin-right'].map(id => (document.querySelector('[data-command="' + id + '"] svg') || {}).innerHTML || '')`);
    check(icons[0] && icons[1] && icons[0] !== icons[1], 'editor: View > the slide list and the settings panel rows share one icon');
    await press('Escape'); await sleep(300);
    });

    await part('focus225', 11, async () => {
    // ---- round 225: Focus mode (Ctrl+Shift+F): only the slide and a small bar; Esc leaves it; the bar's Next goes on
    await viewport(1366, 768);
    await call('Page.navigate', { url: pathToFileURL(page).href });
    if (!await waitFor(PAGE_STARTED, 60000)) { problems.push('focus 225: did not start'); return; }
    await sleep(1500);
    await evaluate(`document.getElementById('btnEditor').click(); 1`); await sleep(1500);
    await evaluate(`(b => b && b.click())(document.querySelector('.draft-ask .draft-ask-buttons button:last-child')); 1`); await sleep(1200);   // (a draft the part before left behind: discarded)
    if (!await waitFor(`!!document.querySelector('.editor-canvas')`, 10000)) { problems.push('focus 225: the editor did not open'); return; }
    await sleep(900);
    await evaluate(`[...document.querySelectorAll('button')].find(b => /Look around|See the example/.test(b.textContent))?.click(); 1`); await sleep(600);
    const state = () => evaluate(`(() => { const e = document.querySelector('.editor'), b = document.querySelector('.editor-focus-bar'), shown = x => !!x && x.getClientRects().length > 0; return { open: !e.hidden, focus: e.classList.contains('is-focus'), bar: shown(b), slides: shown(document.querySelector('.editor-slides')), status: shown(document.querySelector('.editor-statusbar')), text: b ? b.querySelector('.focus-slide').textContent : '' }; })()`);
    const chord = () => evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'F', ctrlKey: true, shiftKey: true, bubbles: true, cancelable: true })); 1`);
    await chord(); await sleep(700);
    let at = await state();
    check(at.focus && at.bar && !at.slides && !at.status, 'focus 225: Ctrl+Shift+F did not leave only the slide and the bar: ' + JSON.stringify(at));
    check(await evaluate(`(() => { const bar = document.querySelector('.editor-focus-bar').getBoundingClientRect(), box = document.querySelector('.editor-stage-box').getBoundingClientRect(), form = document.querySelector('.editor-form'); return box.bottom <= bar.top + 1 && getComputedStyle(document.querySelector('.editor-focus-bar')).opacity >= .85 && (!form || !form.getClientRects().length); })()`), 'focus 225 final: the slide runs under the bar, the bar is faint, or the form view stays on');
    await evaluate(`document.querySelector('.editor-focus-bar [data-focus="next"]').click(); 1`); await sleep(500);
    check(/2/.test((await state()).text), 'focus 225: the bar\'s Next did not go to slide 2');
    await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); 1`); await sleep(700);
    at = await state();
    check(at.open && !at.focus && at.slides && at.status && !at.bar, 'focus 225: Esc did not bring the panels back (or closed the editor): ' + JSON.stringify(at));
    // round 226: with an element selected, one Esc also leaves Focus mode (the hint says so)
    await chord(); await sleep(700);
    const spot = await evaluate(`(() => { const e = document.querySelector('.editor-stage section.scene.is-active h1, .editor-stage section.scene.is-active h2, .editor-stage section.scene h2, .editor-stage section.scene h1'); if (!e) return null; const r = e.getBoundingClientRect(); return [r.x + Math.min(r.width / 2, 60), r.y + r.height / 2]; })()`);
    if (spot) {
      await call('Input.dispatchMouseEvent', { type: 'mousePressed', x: spot[0], y: spot[1], button: 'left', clickCount: 1 }); await call('Input.dispatchMouseEvent', { type: 'mouseReleased', x: spot[0], y: spot[1], button: 'left', clickCount: 1 }); await sleep(500);
      await evaluate(`document.activeElement && document.activeElement.blur && document.activeElement.blur(); 1`);
      const picked = await evaluate(`!!document.querySelector('.editor-stage .is-editor-selected')`);
      await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); 1`); await sleep(700);
      at = await state();
      check(picked && at.open && !at.focus && at.slides, 'focus 226: Esc with a selected element did not leave Focus mode (selected ' + picked + '): ' + JSON.stringify(at));
    } else problems.push('focus 226: no heading to select on the slide');
    });

    await part('wow225', 13, async () => {
    // ---- round 225 wow: the cover title rises word by word out of a mask, 80 ms apart; in + New slide a tile that rests under the pointer for half a second plays its click steps once and goes back to the still
    await viewport(1366, 768);
    await call('Page.navigate', { url: pathToFileURL(page).href });
    if (!await waitFor(PAGE_STARTED, 60000)) { problems.push('wow 225: did not start'); return; }
    await sleep(1500);
    const rise = await evaluate(`(() => { const parts = [...document.querySelector('section.scene[data-name="title"] h1.template-title').querySelectorAll('.split-part')]; const look = parts.map(p => getComputedStyle(p)); return { count: parts.length, name: look[0] && look[0].animationName, gap: look[1] ? parseFloat(look[1].animationDelay) - parseFloat(look[0].animationDelay) : 0 }; })()`);
    check(rise.count > 1 && rise.name === 'hero-word-in' && rise.gap >= 0.06 && rise.gap <= 0.07, 'wow 225: the cover title does not rise word by word 60 to 70 ms apart (round 297: 65 ms, on purpose): ' + JSON.stringify(rise));
    await evaluate(`document.getElementById('btnEditor').click(); 1`); await sleep(1500);
    await evaluate(`(b => b && b.click())(document.querySelector('.draft-ask .draft-ask-buttons button:last-child')); 1`); await sleep(1000);
    await evaluate(`[...document.querySelectorAll('button')].find(b => /Look around|See the example/.test(b.textContent))?.click(); 1`); await sleep(600);
    await evaluate(`document.querySelector('[data-action="add-slide"]').click(); 1`); await sleep(1400);
    const tile = `[...document.querySelectorAll('.editor-template-grid span')].find(t => t.textContent.trim() === 'Bullet points, one per click').closest('.layout-tile')`;
    const peeking = () => evaluate(`(t => ({ moving: !t.querySelector('.editor-thumb').classList.contains('still-slide'), pressed: !!t.querySelector('.layout-preview-pill[aria-pressed="true"]') }))(${tile})`);
    const at = await middle(tile + `.querySelector('.editor-thumb')`);
    if (!at) { problems.push('wow 225: the layout tile was not found'); return; }
    if (!await waitFor(`(g => { const v = g.getBoundingClientRect(); return [...g.querySelectorAll('.layout-tile:not([hidden])')].every(t => { const r = t.getBoundingClientRect(); return r.bottom < v.top - 300 || r.top > v.bottom + 300 || !!t.querySelector('.editor-thumb-stage > *'); }); })(document.querySelector('.editor-template-grid'))`, 15000)) problems.push('wow 225: the layout pictures near the view were not built');
    await evaluate(`new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(() => done(1)))))`);   // (the scroll above builds the pictures that came near, a few a frame: the pointer comes when they are drawn)
    // (timed by the page's own clock, round 252: the pointer comes from outside every tile (the middle less 40 px was still on this 252 px tile, so its half second
    //  had started a move earlier), and the page notes when the pointer enters and leaves the tile and when its thumbnail starts and stops playing)
    await mouse('mouseMoved', 5, 5, { button: 'none' });
    if (!await waitFor(`!document.querySelector('.editor-template-grid .editor-thumb:not(.still-slide)')`, 8000)) problems.push('wow 225: a tile still played with the pointer away from the grid');
    await evaluate(`(t => { const thumb = t.querySelector('.editor-thumb'), log = window.__peek = { over: [], out: [], play: [], still: [] }; let still = true;
      t.addEventListener('pointerover', e => { if (!t.contains(e.relatedTarget)) log.over.push(performance.now()); });
      t.addEventListener('pointerout', e => { if (!t.contains(e.relatedTarget)) log.out.push({ at: performance.now(), moving: !thumb.classList.contains('still-slide') }); });
      new MutationObserver(() => { const now = thumb.classList.contains('still-slide'); if (now === still) return; still = now; (now ? log.still : log.play).push({ at: performance.now(), pressed: !!t.querySelector('.layout-preview-pill[aria-pressed="true"]') }); }).observe(thumb, { attributes: true, attributeFilter: ['class'] }); })(${tile}); 1`);
    const peekLog = () => evaluate(`window.__peek`);
    await mouse('mouseMoved', at[0], at[1], { button: 'none' });
    const played = await waitFor(`window.__peek.play.length > 0`, 8000);
    let log = await peekLog();
    const after = log.over.length && log.play.length ? Math.round(log.play[0].at - log.over[0]) : -1;
    check(played && log.over.length === 1, 'wow 225: the tile did not play its steps under the pointer: ' + JSON.stringify(log));
    check(!played || after >= 500, 'wow 225: a tile played ' + after + ' ms after the pointer came, before half a second');
    check(!played || (after <= 950 && !log.play[0].pressed), 'wow 225: the tile did not play its steps after half a second under the pointer (' + after + ' ms), or its Preview button changed: ' + JSON.stringify(log));
    const stopped = await waitFor(`window.__peek.still.length > 0`, 8000);
    log = await peekLog();
    const ran = stopped && played ? Math.round(log.still[0].at - log.play[0].at) : -1, back = stopped ? Math.round(log.still[0].at - log.over[0]) : -1;
    check(stopped && ran >= 1000 && back <= 3250 && !log.out.length, 'wow 225: the tile did not play its steps (' + ran + ' ms) and return to its still about 1.5 seconds later (' + back + ' ms after the pointer came): ' + JSON.stringify(log));
    await mouse('mouseMoved', 5, 5, { button: 'none' }); await sleep(300);
    await mouse('mouseMoved', at[0], at[1], { button: 'none' });
    if (!await waitFor(`window.__peek.play.length > 1`, 8000)) problems.push('wow 225: the tile did not play again when the pointer came back: ' + JSON.stringify(await peekLog()));
    await mouse('mouseMoved', 5, 5, { button: 'none' }); await sleep(300);
    log = await peekLog();
    const left = log.out[log.out.length - 1], end = log.still[log.still.length - 1];
    check(!(await peeking()).moving && log.still.length === 2 && left && left.moving && end.at - left.at < 100, 'wow 225: leaving the tile did not stop the peek: ' + JSON.stringify(log));
    });

    await part('editor226', 5, async () => {
    // ---- round 226 editor: the editor speaks English whatever the slides' language; a tour and a window never stack; Tab and Esc work with the keyboard on the page; ▶ Play ends with the editor
    await viewport(1366, 768);
    });

    await part('check226', 5, async () => {
    // ---- round 226: Check my slides on the shipped demo finds no text without its Dutch or French translation, and the chapter bar's pointer target is 24 px high
    await evaluate(`(b => b && b.click())(document.querySelector('.presenter-exit')); try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} 1`); await sleep(300);   // (the flows before may leave the presenter view open: it is closed, then its place is not kept)
    await viewport(1366, 768);
    await call('Emulation.setTouchEmulationEnabled', { enabled: false });
    await call('Page.navigate', { url: pathToFileURL(page).href });
    if (!await waitFor(PAGE_STARTED, 60000)) { problems.push('check 226: did not start'); return; }
    await sleep(1500);
    await evaluate(`document.dispatchEvent(new MouseEvent('mousemove', { clientX: 600, clientY: 700, bubbles: true })); 1`); await sleep(500);   // (the bar waits while the pointer rests)
    const bar = await evaluate(`(() => { const bar = document.querySelector('.chapter-bar'), box = bar.getBoundingClientRect(), x = box.x + box.width / 2, at = dy => { const e = document.elementFromPoint(x, box.y + dy); return e === bar || bar.contains(e); }; after = getComputedStyle(bar, '::after'); return { above: at(-4), below: at(Math.min(box.height + 4, innerHeight - 1 - box.y)), target: Math.round(box.height - parseFloat(after.top) - parseFloat(after.bottom)), outside: at(-9) || (box.y + box.height + 9 < innerHeight && at(box.height + 9)), box: [box.x, box.y, box.width, box.height], deck: document.querySelector('.deck').className, el: String(document.elementFromPoint(x, box.y + 4).className) }; })()`);
    check(bar.above && bar.below && bar.target >= 24 && !bar.outside, 'check 226: the chapter bar is not a 24 px high target (round 292: it lies at the window\'s bottom edge, its target is checked inside the window): ' + JSON.stringify(bar));
    await evaluate(`document.getElementById('btnEditor').click(); 1`); await sleep(1500);
    await evaluate(`(b => b && b.click())(document.querySelector('.draft-ask .draft-ask-buttons button:last-child')); 1`); await sleep(1000);
    await evaluate(`[...document.querySelectorAll('button')].find(b => /Look around|See the example/.test(b.textContent))?.click(); 1`); await sleep(600);
    await evaluate(`[...document.querySelectorAll('.editor [role=tab], .editor-tabs button')].find(b => b.textContent.startsWith('All slides'))?.click(); 1`); await sleep(600);
    await evaluate(`document.querySelector('[data-action="check-deck"]')?.click(); 1`);
    if (!await waitFor(`!!document.querySelector('.editor-check-summary')`, 30000)) { problems.push('check 226: Check my slides gave no result'); return; }
    const summary = await evaluate(`document.querySelector('.editor-check-summary').textContent`);
    check(!/not translated|niet vertaald|non traduit/i.test(summary), 'check 226: the demo has texts not translated yet: ' + summary);
    });

    await part('final226', 8, async () => {
    // ---- round 226 final: a chapter bar segment is what the pointer hits (its hover card shows), (the show pack's Dutch words: tests/editor-text-key.test.mjs)
    await viewport(1366, 768);
    await call('Emulation.setTouchEmulationEnabled', { enabled: false });
    await call('Page.navigate', { url: pathToFileURL(page).href });
    if (!await waitFor(PAGE_STARTED, 60000)) { problems.push('final 226: did not start'); return; }
    await sleep(1500);
    await evaluate(`document.dispatchEvent(new MouseEvent('mousemove', { clientX: 600, clientY: 700, bubbles: true })); 1`); await sleep(500);
    const seg = await evaluate(`(() => { const bar = document.querySelector('.controls .chapter-bar'), buttons = [...bar.querySelectorAll('button')]; buttons.forEach((b, i) => { if (i >= 12) b.classList.add('is-off-route'); }); bar.classList.remove('is-dense', 'is-long'); const b = buttons[3], r = b.getBoundingClientRect(), e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return { x: r.x + r.width / 2, y: r.y + r.height / 2, button: !!e && (e === b || b.contains(e)) }; })()`);
    check(seg.button, 'final 226: at the middle of a chapter bar segment the pointer hits something else than the segment');
    await mouse('mouseMoved', seg.x, seg.y, { button: 'none' }); await sleep(600);
    check(await evaluate(`(b => b.matches(':hover') && getComputedStyle(b.querySelector('.chapter-tip')).opacity === '1')(document.querySelectorAll('.controls .chapter-bar button')[3])`), 'final 226: hovering a chapter bar segment shows no card');
    });

    await part('final227', 5, async () => {
    // ---- round 227 final: the pace tick and the chapter fill agree with the pace words (a talk 4 minutes in on the first slide of chapter 2 is behind: the tick is past the fill),
    //      Coming up fills the strip at large sizes (no wide empty band, nothing past the right edge, captions inside) and Hold moves nothing
    const presenterAt = async (width, height) => {
      await viewport(width, height);
      await call('Page.navigate', { url: pathToFileURL(page).href });
      if (!await waitFor(PAGE_STARTED, 60000)) return false;
      await evaluate(`Storage.prototype.setItem = () => {}; localStorage.clear(); sessionStorage.clear(); 1`);
      await call('Page.navigate', { url: pathToFileURL(page).href });
      if (!await waitFor(PAGE_STARTED, 60000)) return false;
      await sleep(1500); await evaluate(`document.body.focus(); 1`); await press('p'); await sleep(1200);
      return !!await evaluate(`!!document.querySelector('.presenter-tools')`);
    };
    if (!await presenterAt(1920, 1080)) { problems.push('final 227: the presenter view did not open'); return; }
    await evaluate(`window.__off = 0; const real = Date.now.bind(Date); Date.now = () => real() + window.__off; document.querySelector('.presenter-pause').click(); 1`); await sleep(400);
    for (let i = 0; i < 6; i++) { await press('ArrowRight'); await sleep(250); }
    await evaluate(`window.__off += 240000; 1`); await sleep(2500);
    const pace = await evaluate(`(bar => { const segments = [...bar.children].map(s => [parseFloat(s.style.getPropertyValue('--fill')) || 0, parseFloat(s.style.getPropertyValue('--weight')) || 0]); const total = segments.reduce((sum, s) => sum + s[1], 0); return { tick: parseFloat(bar.style.getPropertyValue('--tick')) || 0, fill: segments.reduce((sum, s) => sum + s[0] * s[1], 0) / total, words: document.querySelector('.presenter-pace')?.textContent || '' }; })(document.querySelector('.presenter-time-bar'))`);
    check(pace.tick - pace.fill > 0.08, 'final 227: four minutes on one slide after six quick ones, the pace tick is only ' + Math.round((pace.tick - pace.fill) * 100) + ' percent of the bar past the fill (' + JSON.stringify(pace) + ')');
    for (const [width, height] of [[1920, 1080], [1920, 1200], [2560, 1440]]) {
      if (!await presenterAt(width, height)) { problems.push(`final 227: the presenter view did not open at ${width}x${height}`); continue; }
      await sleep(800);
      const up = await evaluate(`(() => { const u = document.querySelector('.presenter-upnext'), ub = u.getBoundingClientRect(), tiles = [...u.querySelectorAll('.presenter-upnext-tile')].filter(t => t.getClientRects().length); let bottom = 0, right = 0; tiles.forEach(t => { const r = t.getBoundingClientRect(); bottom = Math.max(bottom, r.bottom); right = Math.max(right, r.right); }); return { n: tiles.length, band: Math.round(ub.bottom - bottom), spare: Math.round(ub.right - right), over: u.scrollHeight - u.clientHeight }; })()`);
      check(up.n >= 3 && up.band >= 0 && up.band <= 40 && up.spare <= 12 && up.over <= 0, `final 227: Coming up at ${width}x${height} leaves a band of ${up.band} px, ${up.spare} px at the right, or runs ${up.over} px past its box: ` + JSON.stringify(up));
      const rects = () => evaluate(`JSON.stringify([...document.querySelectorAll('.presenter-view *')].filter(e => e.getClientRects().length && !(e.closest('.scene')) && !e.closest('.presenter-setup-slot, .presenter-states, .presenter-tool-chip, .toast, .presenter-countdown, .presenter-clock, .presenter-pace, .presenter-time-bar, .presenter-elapsed, .presenter-live-frame')).map(e => { const r = e.getBoundingClientRect(); return [e.tagName + '.' + e.className.toString().split(' ')[0], Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)].join(' '); }))`);   // (the live frame floats over the slide: the presenter part checks it)
      const before = JSON.parse(await rects());
      await evaluate(`document.querySelector('.presenter-hold').click(); 1`); await sleep(1000);
      const after = JSON.parse(await rects());
      const changed = before.filter(line => !after.includes(line)).map(line => 'GONE ' + line).concat(after.filter(line => !before.includes(line)).map(line => 'NEW ' + line));
      check(before.length === after.length && before.every((line, i) => line === after[i]), `final 227: Hold moved or resized something at ${width}x${height}: ` + changed.slice(0, 4).join(' | '));
    }
    });

    await part('editor227', 9, async () => {
    // ---- round 227 editor polish: at 1366x768 the slide keeps 70 percent of the width (the slide list folds to its tab), the bar button is not a second "Insert",
    //      the selection bar never lies on what is selected, Share and export has one picture per card and one option style, the AI menu says "needs internet" once,
    //      a slide list name may take two lines, and the form view a phone chose goes back to the slide when the window grows to desktop size
    await viewport(1366, 768);
    await call('Emulation.setTouchEmulationEnabled', { enabled: false });
    const { result: { identifier: aiStub } } = await call('Page.addScriptToEvaluateOnNewDocument', { source: `window.Summarizer = { availability: async () => 'downloadable', create: async () => ({ summarize: async t => t }) }; window.Rewriter = window.Summarizer;` });
    let stubOn = true;
    try {
    const openEditor = async () => {
      await evaluate(`try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} 1`);
      if (!await openDeck({ call, waitFor }, page)) return false;
      await sleep(1000); await evaluate(`document.body.focus(); 1`); await press('e');
      if (await waitFor(`!!document.querySelector('.draft-ask') || !!document.querySelector('.editor-menubar [data-menu-id]')`, 30000)) await evaluate(`(b => b && b.click())(document.querySelector('.draft-ask .draft-ask-buttons button:last-child')); 1`);
      if (!await waitFor(`!!document.querySelector('.editor-menubar [data-menu-id]')`, 30000)) return false;
      await sleep(1500); if (await evaluate(`!!document.querySelector('.welcome-tile')`)) { await press('Escape'); await sleep(600); }
      return true;
    };
    if (!await openEditor()) { problems.push('editor 227: the editor did not open'); return; }
    const share = await evaluate(`document.querySelector('.editor-canvas').getBoundingClientRect().width / innerWidth`);
    check(share >= 0.68, `editor 227: at 1366x768 the slide area takes ${Math.round(share * 100)} percent of the width (68 or more expected: a thin slide list and a 300 px panel since round 253)`);
    check(await evaluate(`(b => !!b && b.textContent.trim() === 'Insert')(document.querySelector('.editor-bar [data-action="insert-menu"]'))`), 'editor 227: the bar button is not named Insert, as the menu is (round 254, E11: one wording, never "Add" beside "Insert")');
    // the selection bar never lies on the box it belongs to
    await evaluate(`document.querySelector('.editor-stage')?.scrollIntoView(); 1`);
    const targets = await evaluate(`[...document.querySelectorAll('.editor-stage .scene *')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 80 && r.height > 30 && r.top > 60 && r.bottom < innerHeight - 60 && e.children.length && e.getClientRects().length; }).slice(0, 8).map(e => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + 8]; })`);
    let measured = 0;
    for (const [x, y] of targets) {
      await mouse('mouseMoved', x, y, { button: 'none' }); await mouse('mousePressed', x, y); await mouse('mouseReleased', x, y); await sleep(450);
      const over = await evaluate(`(() => { const b = document.querySelector('.editor-quickbar:not([hidden])'), s = document.querySelector('.editor-stage .editor-selection:not([hidden])'); if (!b || !s) return -1; const q = b.getBoundingClientRect(), o = s.getBoundingClientRect(); return Math.max(0, Math.min(q.right, o.right) - Math.max(q.left, o.left)) * Math.max(0, Math.min(q.bottom, o.bottom) - Math.max(q.top, o.top)); })()`);
      if (over >= 0) measured++;
      check(over <= 0, `editor 227: the selection bar lies on the selected element (${Math.round(over)} px2)`);
    }
    check(measured > 0, 'editor 227: no click on the slide gave a selection bar to measure');
    await press('Escape');
    // the AI menu: no same star (or globe badge) repeated on every row, one note line on top (round 255: each row may carry its OWN icon, all different)
    await evaluate(`document.querySelector('[data-menu-id="ai"]')?.click(); 1`); await sleep(500);
    const ai = await evaluate(`(() => { const m = document.querySelector('.editor-menubar-menu'); if (!m) return null; const ics = [...m.querySelectorAll('[data-command] > .ic')].map(i => i.innerHTML); return { rows: m.querySelectorAll('[data-command]').length, icons: ics.length, distinct: new Set(ics).size, globes: m.querySelectorAll('.net-badge').length, notes: m.querySelectorAll('.editor-menu-note.is-top').length }; })()`);
    if (!ai) problems.push('editor 227: the AI menu did not open with an on-device AI API'); else check(ai.rows > 5 && (ai.icons === 0 || ai.icons === ai.rows) && ai.distinct === ai.icons && ai.globes === 0 && ai.notes === 1, 'editor 227: the AI menu repeats one star or globe on its rows, or has no single note: ' + JSON.stringify(ai));
    await press('Escape');
    // Share and export: one picture per card, one option style
    await evaluate(`document.getElementById('editorMenu-file').click(); 1`); await sleep(400);
    await evaluate(`[...document.querySelectorAll('[role^=menuitem]')].find(e => /Share and export/.test(e.textContent))?.click(); 1`); await sleep(900);
    await evaluate(`(b => { if (b && b.getAttribute('aria-expanded') !== 'true') b.click(); })(document.querySelector('.share-more-toggle')); 1`); await sleep(300);   // (round 287: More formats… opens first)
    const cards = await evaluate(`(() => { const all = [...document.querySelectorAll('.share-cards > .share-card')]; const choices = [...document.querySelectorAll('.share-cards .share-choices')]; return { count: all.length, icons: all.filter(c => c.querySelector('.share-head > .share-ic') && getComputedStyle(c.querySelector('.share-head > .share-ic')).display !== 'none').length, outlined: choices.filter(c => parseFloat(getComputedStyle(c).borderTopWidth) > 0).length, choices: choices.length }; })()`);
    check(cards.count > 3 && cards.icons === 0 && cards.outlined === 0, 'editor 227: Share and export cards have two icons or more than one option style: ' + JSON.stringify(cards));
    await press('Escape'); await sleep(400);
    // a slide list name takes two lines and its tooltip is the whole name
    await viewport(1700, 900); await sleep(700);   // (round 253: below 1600 px the pinned list is thin, without names)
    const names = await evaluate(`[...document.querySelectorAll('.editor-slide-list .editor-slide-title')].map(e => [e.title, getComputedStyle(e).whiteSpace, e.textContent]).filter(t => t[0] !== t[2])`);
    check(!names.length, 'editor 227: a slide list name has no tooltip with the whole name');
    check(await evaluate(`getComputedStyle(document.querySelector('.editor-slide-list .editor-slide-title')).whiteSpace === 'normal'`), 'editor 227: a slide list name is still cut to one line');
    await viewport(1366, 768); await sleep(500);
    await call('Page.removeScriptToEvaluateOnNewDocument', { identifier: aiStub }); stubOn = false;
    // the form view chosen on a phone: back to the slide when the window grows to desktop size
    await call('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    await call('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    if (!await openEditor()) { problems.push('editor 227: the editor did not open on a phone'); return; }
    if (!await evaluate(`document.querySelector('.editor').classList.contains('is-form-view')`)) await evaluate(`document.querySelector('.editor-form-switch')?.click(); 1`);
    await sleep(500);
    check(await evaluate(`document.querySelector('.editor').classList.contains('is-form-view')`), 'editor 227: the form view did not open on a phone');
    await viewport(1366, 768);
    await call('Emulation.setTouchEmulationEnabled', { enabled: false });
    await sleep(900);
    check(!await evaluate(`document.querySelector('.editor').classList.contains('is-form-view')`), 'editor 227: the form view stays after the window grew to desktop size');
    // picked by hand on a desktop window: it stays
    await evaluate(`document.querySelector('.editor-form-switch')?.click(); 1`); await sleep(500);
    await viewport(1500, 800); await sleep(700);
    check(await evaluate(`document.querySelector('.editor').classList.contains('is-form-view')`), 'editor 227: the form view picked by hand on a desktop window went away at a resize');
    await viewport(1366, 768);
    // no jump of the slide list at 1440 and 1536 px: the slide keeps its room there too
    for (const [width, height] of [[1440, 900], [1536, 864]]) {
      await viewport(width, height); await sleep(900);
      const room = await evaluate(`document.querySelector('.editor-canvas').getBoundingClientRect().width / innerWidth`);
      check(room >= 0.68, `editor 227: at ${width}x${height} the slide area takes ${Math.round(room * 100)} percent of the width (68 or more expected)`);
    }
    // the tab of a folded list (below 1100 px since round 253) says whether it is open and the keyboard goes into the list
    await viewport(1050, 768); await sleep(700);
    check(await evaluate(`document.querySelector('.editor-edge-tab.is-left').getAttribute('aria-expanded') === 'false'`), 'editor 227: the folded slide list tab has no aria-expanded false');
    await evaluate(`document.querySelector('.editor-edge-tab.is-left').click(); 1`); await sleep(700);
    check(await evaluate(`document.querySelector('.editor-edge-tab.is-left').getAttribute('aria-expanded') === 'true' && document.activeElement.matches('.editor-slide-list > li')`), 'editor 227: opening the slide list from its tab does not say expanded or move the keyboard into the list');
    // pinning the panel narrow stores only that side: a wide window still shows the list
    await evaluate(`document.querySelector('.editor [data-action="pin-right"]').click(); 1`); await sleep(500);
    check(await evaluate(`!('left' in JSON.parse(localStorage.getItem('presentation-editor.layout') || '{}'))`), 'editor 227: pinning the panel at 1050 also stored the slide list as unpinned');
    await viewport(1920, 1080); await sleep(900);
    check(await evaluate(`!document.querySelector('.editor').classList.contains('left-unpinned')`), 'editor 227: at 1920 the slide list is folded after the panel was pinned at 1050');
    // a tablet held upright: the form view picked by hand stays when it turns to landscape
    await call('Emulation.setDeviceMetricsOverride', { width: 768, height: 1024, deviceScaleFactor: 1, mobile: true });
    await call('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    if (!await openEditor()) { problems.push('editor 227: the editor did not open on a tablet'); return; }
    if (!await evaluate(`document.querySelector('.editor').classList.contains('is-form-view')`)) await evaluate(`document.querySelector('.editor-form-switch')?.click(); 1`);
    await sleep(500);
    await call('Emulation.setDeviceMetricsOverride', { width: 1024, height: 768, deviceScaleFactor: 1, mobile: true }); await sleep(900);
    check(await evaluate(`document.querySelector('.editor').classList.contains('is-form-view')`), 'editor 227: a form view picked by hand on an upright tablet went away when it turned to landscape');
    } finally {   // (a failed or early-ending check leaves no stub, no touch emulation and no phone size behind)
      if (stubOn) await call('Page.removeScriptToEvaluateOnNewDocument', { identifier: aiStub }).catch(() => {});
      await call('Emulation.setTouchEmulationEnabled', { enabled: false }).catch(() => {});
      await viewport(1366, 768).catch(() => {});
    }
    });

    await part('settings228', 4, async () => {
    // ---- round 228 settings: every colour swatch and every Connect row button has an accessible name; a status chip says where it goes; a page change drops the Undo message
    await viewport(1366, 768);
    if (!await freshPage()) { problems.push('settings 228: the page did not load'); return; }
    await sleep(1200); await evaluate(`document.body.focus(); 1`);
    await evaluate(`document.getElementById('btnSettings').click(); 1`); await sleep(800);
    const swatches = await evaluate(`[...document.querySelectorAll('.swatch-chip')].map(b => (b.getAttribute('aria-label') || '').trim())`);
    check(swatches.length >= 8 && swatches.every(name => name.length > 1), 'settings 228: a colour swatch has no accessible name: ' + JSON.stringify(swatches));
    const chipTitles = await evaluate(`[...document.querySelectorAll('#settingsNow .settings-chip')].map(b => b.title)`);
    check(chipTitles.every(title => /\S/.test(title)), 'settings 228: a status chip has no tooltip saying where it goes');
    await evaluate(`document.getElementById('btnConnect') && document.getElementById('btnConnect').click(); 1`); await sleep(900);
    const hub = await evaluate(`(() => { const d = document.querySelector('.connect-hub'); if (!d) return null; return [...d.querySelectorAll('[data-connect-run]')].map(b => { const ids = (b.getAttribute('aria-labelledby') || '').split(' ').filter(Boolean); return ids.map(id => (document.getElementById(id) || {}).textContent || '').join(' ').trim(); }); })()`);
    if (!hub) problems.push('settings 228: the Connect window did not open from Settings');
    else check(hub.length >= 5 && hub.every(name => name.split(' ').length >= 2), 'settings 228: a Connect row button is named only by its verb: ' + JSON.stringify(hub));
    });


    await part('editor228', 0, async () => {
    // ---- round 228 editor: the start screen never stays under the palette, the status bar keeps its height in the form view, and an Undo message raised in an open window leaves its title free
    await viewport(1366, 768);
    await call('Emulation.setTouchEmulationEnabled', { enabled: false });
    await evaluate(`try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} 1`);
    if (!await openDeck({ call, waitFor }, page)) { problems.push('editor 228: the presentation did not open'); return; }
    await sleep(1000); await evaluate(`document.body.focus(); 1`); await press('e');
    if (await waitFor(`!!document.querySelector('.draft-ask') || !!document.querySelector('.editor-menubar [data-menu-id]')`, 30000)) await evaluate(`(b => b && b.click())(document.querySelector('.draft-ask .draft-ask-buttons button:last-child'))`);
    if (!await waitFor(`!!document.querySelector('.editor-menubar [data-menu-id]')`, 30000)) { problems.push('editor 228: the editor did not open'); return; }
    await sleep(1500);
    if (await evaluate(`!!document.querySelector('.welcome-tile')`)) {
      await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true })); 1`); await sleep(900);
      check(await evaluate(`!!document.querySelector('.editor-palette') && !document.querySelector('.editor-welcome')`), 'editor 228: the start screen stays under the palette opened with Ctrl+K');
      await press('Escape'); await sleep(400);
    } else problems.push('editor 228: the start screen did not show on a first visit');
    const heights = new Set();
    heights.add(await evaluate(`Math.round(document.querySelector('.editor-statusbar').getBoundingClientRect().height)`));
    await evaluate(`document.querySelector('.editor-form-switch')?.click(); 1`); await sleep(600);
    heights.add(await evaluate(`Math.round(document.querySelector('.editor-statusbar').getBoundingClientRect().height)`));
    await evaluate(`document.querySelector('.editor-form-switch')?.click(); 1`); await sleep(600);
    check(heights.size === 1, 'editor 228: the status bar changes height between views: ' + [...heights].join(', '));
    });

    await part('editor229', 8, async () => {
    // ---- round 229 editor: the first + New slide tile and the selected language card keep their whole focus ring inside the box that scrolls them, language cards sit side by side,
    //      Translations keeps its rare buttons in More, Find an action finds Focus mode and no empty "Find in slides" row, and a phone shows ▶ only on layouts that move
    await viewport(1366, 768);
    await call('Emulation.setTouchEmulationEnabled', { enabled: false });
    await evaluate(`try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} 1`);
    if (!await openDeck({ call, waitFor }, page)) { problems.push('editor 229: the presentation did not open'); return; }
    await sleep(1000); await evaluate(`document.body.focus(); 1`); await press('e');
    if (await waitFor(`!!document.querySelector('.draft-ask') || !!document.querySelector('.editor-menubar [data-menu-id]')`, 30000)) await evaluate(`(b => b && b.click())(document.querySelector('.draft-ask .draft-ask-buttons button:last-child')); 1`);
    if (!await waitFor(`!!document.querySelector('.editor-menubar [data-menu-id]')`, 30000)) { problems.push('editor 229: the editor did not open'); return; }
    await sleep(1500);
    if (await evaluate(`!!document.querySelector('.welcome-tile')`)) { await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true })); 1`); await sleep(700); await press('Escape'); await sleep(500); }
    const ringOf = `(() => { const probe = document.createElement('i'); probe.style.cssText = 'outline: var(--focus-ring); outline-offset: var(--focus-offset); position: fixed;'; document.body.appendChild(probe); const s = getComputedStyle(probe); const out = (parseFloat(s.outlineWidth) || 0) + (parseFloat(s.outlineOffset) || 0); probe.remove(); return Math.max(out, 3); })()`;
    const askPalette = async text => {
      await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true })); 1`); await sleep(500);
      await evaluate(`(i => { i.value = ${JSON.stringify(text)}; i.dispatchEvent(new Event('input', { bubbles: true })); })(document.querySelector('.palette-input')); 1`); await sleep(300);
      return evaluate(`[...document.querySelectorAll('.palette-row .palette-label')].map(l => l.textContent.trim())`);
    };
    // Find an action: the commands that only the menus had, and no "Find in slides (0)" row
    const focusRows = await askPalette('focus mode');
    check(focusRows[0] === 'Focus mode', 'editor 229: Find an action does not find Focus mode first: ' + JSON.stringify(focusRows.slice(0, 3)));
    const nothing = await evaluate(`document.querySelector('.palette-input').value = 'xyzzyq'; document.querySelector('.palette-input').dispatchEvent(new Event('input', { bubbles: true })); [...document.querySelectorAll('.palette-row')].length`);
    check(nothing === 0, 'editor 229: Find an action shows a row for words that match nothing (' + nothing + ')');
    await press('Escape'); await sleep(400);
    const fullRows = await askPalette('full screen'); await press('Escape'); await sleep(300);
    check(fullRows.includes('Full screen'), 'editor 229: Find an action does not find Full screen: ' + JSON.stringify(fullRows.slice(0, 3)));
    // + New slide: the first tile's ring stays inside the box that scrolls the layouts
    await evaluate(`document.querySelector('[data-action="add-slide"]').click(); 1`);
    if (!await waitFor(`document.querySelectorAll('.editor-template-grid.is-layouts .layout-tile').length > 4`, 15000)) problems.push('editor 229: + New slide did not show its layouts');
    else {
      await sleep(800);
      const tiles = await evaluate(`(() => { const ring = ${ringOf}; const grid = document.querySelector('.editor-template-grid.is-layouts'); const g = grid.getBoundingClientRect(); const right = g.left + grid.clientWidth;
        const buttons = [...grid.querySelectorAll('.layout-tile:not([hidden]) > button')].filter(b => b.getClientRects().length).slice(0, 8).map(b => b.getBoundingClientRect());
        const strip = getComputedStyle(grid.querySelector('.layout-tile > button')).paddingBottom;
        return { ring, left: buttons[0].left - ring - g.left, right: right - (buttons[3].right + ring), visibleRows: Math.round((g.bottom - g.top) / (buttons[0].height + 12) * 10) / 10, strip: parseFloat(strip) }; })()`);
      check(tiles.left >= -0.5, 'editor 229: the first + New slide tile\'s focus ring is cut at the left by ' + (-tiles.left) + ' px');
      check(tiles.right >= -0.5, 'editor 229: the fourth + New slide tile\'s focus ring is cut at the right by ' + (-tiles.right) + ' px');
      check(tiles.strip <= 12, 'editor 229: a + New slide tile still keeps ' + tiles.strip + ' px under its name for buttons that now sit on the picture');
      await press('Escape'); await sleep(500);
    }
    // Translations: language cards side by side, the selected card's ring inside the box, rare buttons in More
    await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true })); 1`); await sleep(500);
    await evaluate(`(i => { i.value = 'translations'; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); })(document.querySelector('.palette-input')); 1`);
    if (!await waitFor(`document.querySelectorAll('.trans-progress button').length >= 2`, 15000)) problems.push('editor 229: the Translations window did not show two language cards');
    else {
      await sleep(600);
      const cards = await evaluate(`(() => { const ring = 3; const list = document.querySelector('.trans-progress'); const l = list.getBoundingClientRect(); const b = [...list.querySelectorAll('button')].map(x => x.getBoundingClientRect()); const pressed = list.querySelector('[aria-pressed="true"]').getBoundingClientRect();
        const menu = document.querySelector('.trans-io-menu');
        return { gap: b[1].left - b[0].right, left: pressed.left - ring - l.left, top: pressed.top - ring - l.top, bottom: l.bottom - (pressed.bottom + ring), inMore: ['add', 'remove', 'glossary', 'csv', 'import'].every(n => menu.contains(document.querySelector('[data-trans="' + n + '"]'))), menuHidden: menu.hidden,
          inBar: (m => !!m && !menu.contains(m) && document.querySelector('.trans-bar').contains(m))(document.querySelector('[data-trans="machine"]')) }; })()`);
      check(cards.gap >= 0 && cards.gap <= 24, 'editor 229: the language cards are ' + cards.gap + ' px apart (expected under 24)');
      check(cards.left >= -0.5 && cards.top >= -0.5 && cards.bottom >= -0.5, 'editor 229: the selected language card\'s ring is cut: ' + JSON.stringify(cards));
      check(cards.inMore && cards.menuHidden && cards.inBar, 'editor 229/245: Translations does not keep Add, Remove, Glossary and Export in a closed More list, with Translate everything in the bar: ' + JSON.stringify(cards));
      await press('Escape'); await sleep(400);
    }
    });

    await part('presenter228', 14, async () => {
    // ---- round 228 presenter: a change of slide moves nothing in the presenter view (speakers, a production cue, Next lines with and without clicks), at a laptop and a phone size;
    //      Start moves nothing; a talk an hour over at 2560x1440 (fake clock) shows whole minutes, raises no script error, and the solo hint covers no control
    const open = async (width, height, mobile) => {
      await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: !!mobile });
      await call('Page.navigate', { url: pathToFileURL(page).href });
      if (!await waitFor(PAGE_STARTED, 60000)) return false;
      await evaluate(`Storage.prototype.setItem = () => {}; localStorage.clear(); sessionStorage.clear(); 1`);
      await call('Page.navigate', { url: pathToFileURL(page).href });
      if (!await waitFor(PAGE_STARTED, 60000)) return false;
      await sleep(1500);
      await evaluate(`[...document.querySelectorAll('#stage > section.scene')].forEach((scene, i) => { if (i % 6 === 0) scene.setAttribute('data-speaker', ['Anna', 'Ben', 'Cleo'][(i / 6) % 3 | 0]); if (i === 20) scene.setAttribute('data-cues', 'Sound: music | at start'); }); document.body.focus(); 1`);
      await press('p'); await sleep(1200);
      return !!await evaluate(`!!document.querySelector('.presenter-tools')`);
    };
    const frame = () => evaluate(`JSON.stringify(['.presenter-speaker', '.presenter-upnext', '.presenter-notes', '.presenter-time-bar', '.presenter-controls', '.presenter-preview', '.presenter-cue-light', '.presenter-next-head', '.presenter-top'].map(selector => { const e = document.querySelector(selector); if (!e || !e.getClientRects().length) return selector + ':-'; const r = e.getBoundingClientRect(); return selector + ':' + Math.round(r.y) + '/' + Math.round(r.height); }))`);
    for (const [width, height, mobile] of [[1366, 768, false], [390, 844, true], [844, 390, true]]) {
      if (!await open(width, height, mobile)) { problems.push(`presenter 228: the presenter view did not open at ${width}x${height}`); continue; }
      const first = JSON.parse(await frame());
      await evaluate(`document.querySelector('.presenter-pause').click(); 1`); await sleep(500);
      const started = JSON.parse(await frame());
      check(first.every((line, i) => line === started[i]), `presenter 228: Start moved or resized something at ${width}x${height}: ` + first.filter((line, i) => line !== started[i]).join(' | '));
      // Hold moves and resizes nothing (the chip covers the Next line)
      if (await evaluate(`!!document.querySelector('.presenter-hold') && (document.querySelector('.presenter-hold').click(), true)`)) {
        await sleep(600);
        const held = JSON.parse(await frame());
        check(started.every((line, i) => line === held[i]), `presenter 228: Hold moved or resized something at ${width}x${height}: ` + started.filter((line, i) => line !== held[i]).join(' | '));
        await evaluate(`document.querySelector('.presenter-hold') && document.querySelector('.presenter-hold').click(); 1`); await sleep(600);
      }
      const seen = new Set();
      for (let i = 0; i < 26; i++) {
        const now = JSON.parse(await frame());
        now.forEach((line, j) => { if (line !== started[j]) seen.add(i + ' ' + line + ' (was ' + started[j] + ')'); });
        await press('ArrowRight'); await sleep(350);
      }
      check(!seen.size, `presenter 228: a slide change moved or resized the presenter view at ${width}x${height}: ` + [...seen].slice(0, 4).join(' | '));
    }
    // a talk an hour over at 2560x1440, on a fake clock
    if (!await open(2560, 1440, false)) { problems.push('presenter 228: the presenter view did not open at 2560x1440'); return; }
    await evaluate(`window.__off = 0; const real = Date.now.bind(Date); Date.now = () => real() + window.__off; document.querySelector('.presenter-pause').click(); 1`); await sleep(400);
    for (let i = 0; i < 4; i++) { await press('ArrowRight'); await sleep(250); }
    await evaluate(`window.__off += 3600000; 1`); await sleep(2500);
    const over = await evaluate(`({ words: document.querySelector('.presenter-pace')?.textContent || '', checks: document.querySelector('.presenter-checks')?.textContent || '', toast: [...document.querySelectorAll('.toast')].map(t => t.textContent).join(' ') })`);
    check(!/[0-9],[0-9]|[0-9]\.[0-9]/.test(over.words), 'presenter 228: an hour over, the pace words show a fraction of a minute: ' + over.words);
    check(!/script/i.test(over.checks + ' ' + over.toast), 'presenter 228: an hour over at 2560x1440 raised a script error: ' + over.checks + ' ' + over.toast);
    // the solo hint covers no control of the side column
    await sleep(300);
    const cover = await evaluate(`(() => { const t = document.querySelector('.toast'); if (!t) return 0; const a = t.getBoundingClientRect(); return [...document.querySelectorAll('.presenter-side button, .presenter-setup-open')].filter(b => b.getClientRects().length).filter(b => { const r = b.getBoundingClientRect(); return r.left < a.right && r.right > a.left && r.top < a.bottom && r.bottom > a.top; }).length; })()`);
    check(cover === 0, 'presenter 228: a message covers ' + cover + ' controls of the side column');
    });

    await part('slides229', 10, async () => {
    // ---- round 229 slides (the layouts shown with ?templates=1): the chat's oldest bubble is never cut by the header, the poll's - and + have a name each, the before/after divider is a slider that Left and Right move
    await viewport(1366, 768);
    await call('Emulation.setTouchEmulationEnabled', { enabled: false });
    await call('Page.navigate', { url: pathToFileURL(page).href + '?templates=1' });
    if (!await waitFor(PAGE_STARTED, 60000)) { problems.push('slides 229: the presentation did not open'); return; }
    await sleep(1500);
    const show = async (name, clicks) => { await evaluate(`location.hash = ${JSON.stringify(name)}; 1`); await sleep(1500); for (let i = 0; i < clicks; i++) { await press('ArrowRight'); await sleep(1000); } await sleep(800); };
    await show('template-chat', 6);
    const chat = await evaluate(`(() => { const scene = document.querySelector('#stage > section.scene.is-active'), head = scene.querySelector('.fx-chat-head').getBoundingClientRect(), first = scene.querySelector('.fx-msg').getBoundingClientRect(), box = scene.querySelector('.fx-chat'); return { gap: Math.round(first.top - head.bottom), mask: getComputedStyle(box, '::before').content }; })()`);
    check(chat.gap >= 0, 'slides 229: the chat\'s first bubble sits ' + (-chat.gap) + ' px under the header at the last click');
    await show('template-poll', 1);
    const names = await evaluate(`[...document.querySelectorAll('#stage > section.scene.is-active .fx-adjust button')].map(b => b.getAttribute('aria-label'))`);
    check(names.length > 0 && new Set(names).size === names.length, 'slides 229: the poll buttons share names: ' + (names || []).join(' | '));
    check(names.every(name => /Slides|Notes|Rehearsal|Timing|\S+ \S+ \S+ /.test(name || '')) && /vote for /.test(names[0] || ''), 'slides 229: a poll button is not named after its row: ' + (names[0] || ''));
    await show('template-before-after', 1);
    const slider = await evaluate(`(() => { const d = document.querySelector('#stage > section.scene.is-active .ba-divider'); return d ? { role: d.getAttribute('role'), tab: d.tabIndex, now: d.getAttribute('aria-valuenow') } : null; })()`);
    check(slider && slider.role === 'slider' && slider.tab === 0, 'slides 229: the before/after divider is no focusable slider: ' + JSON.stringify(slider));
    await sleep(2600);
    await evaluate(`document.querySelector('#stage > section.scene.is-active .ba-divider').focus(); 1`);
    await press('ArrowRight'); await sleep(200);
    const moved = await evaluate(`({ now: document.querySelector('#stage > section.scene.is-active .ba-divider').getAttribute('aria-valuenow'), slide: document.querySelector('#stage > section.scene.is-active').dataset.name })`);
    check(moved.slide === 'template-before-after' && Number(moved.now) === 55, 'slides 229: Right on the divider did not move it by 5% (value ' + moved.now + ', slide ' + moved.slide + ')');
    });

    await part('presenter229', 11, async () => {
    // ---- round 229 presenter: the reading window opened from the presenter (More > Connect > Reading view) shows the words of the slide, not "no text to read"
    await viewport(1366, 768);
    await call('Page.navigate', { url: pathToFileURL(page).href });
    if (!await waitFor(PAGE_STARTED, 60000)) { problems.push('presenter 229: the page did not load'); return; }
    await sleep(1500); await evaluate(`document.body.focus(); 1`); await press('p'); await sleep(1500);
    const known = new Set((await send('Target.getTargets')).result.targetInfos.map(t => t.targetId));
    await evaluate(`document.querySelector('.presenter-tools button[aria-controls="presenterMorePanel"]').click(); 1`); await sleep(400);
    await evaluate(`[...document.querySelectorAll('#presenterMorePanel button')].find(b => /Connect/.test(b.textContent))?.click(); 1`); await sleep(900);
    await call('Runtime.evaluate', { userGesture: true, expression: `(b => { if (!b) return; const d = b.closest('details'); if (d) d.open = true; b.click(); })(document.querySelector('[data-connect-run="reading"]')); 1` }); await sleep(2500);
    const target = (await send('Target.getTargets')).result.targetInfos.find(t => t.type === 'page' && !known.has(t.targetId));
    if (!target) { problems.push('presenter 229: the reading window did not open from the presenter'); return; }
    const { sessionId } = (await send('Target.attachToTarget', { targetId: target.targetId, flatten: true })).result;
    await sleep(1500);
    const words = (await send('Runtime.evaluate', { expression: `(document.querySelector('.rv-page') || document.body).innerText.replace(/\\s+/g, ' ')`, returnByValue: true }, sessionId)).result?.result?.value || '';
    check(words.length > 20 && !/no text to read/i.test(words), 'presenter 229: the reading window opened from the presenter shows no words: ' + words.slice(0, 120));
    await send('Target.closeTarget', { targetId: target.targetId }).catch(() => {});
    // the hint "no audience window opened" (a small screen with a mouse) goes away when the audience window connects
    await call('Emulation.setDeviceMetricsOverride', { width: 1000, height: 700, screenWidth: 600, screenHeight: 800, deviceScaleFactor: 1, mobile: false });
    await call('Page.navigate', { url: pathToFileURL(page).href });
    if (!await waitFor(PAGE_STARTED, 60000)) { problems.push('presenter 229: the page did not reload'); return; }
    await sleep(1500); await evaluate(`document.body.focus(); 1`); await press('p'); await sleep(1500);
    check(await evaluate(`!!document.querySelector('.presenter-solo-hint')`), 'presenter 229: the small-screen hint did not show (the check cannot run)');
    // round 230: the hint is one quiet line in the side column's kept row; it never overlaps the slide area or the private Find field (/), and the Next row, the time card and the speaker box keep their places
    const soloBefore = await evaluate(`[...document.querySelectorAll('.presenter-side > *')].map(e => Math.round(e.getBoundingClientRect().top) + ':' + Math.round(e.getBoundingClientRect().height)).join(' ')`);
    await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: '/', code: 'Slash', windowsVirtualKeyCode: 191 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: '/', code: 'Slash', windowsVirtualKeyCode: 191 }); await sleep(600);
    const soloBox = await evaluate(`(() => { const hint = document.querySelector('.presenter-solo-hint'); if (!hint) return null; const a = hint.getBoundingClientRect(), hit = [...document.querySelectorAll('.presenter-main, .qa-input, .presenter-main h1, .presenter-main h2')].filter(e => e.getClientRects().length).filter(e => { const r = e.getBoundingClientRect(); return r.left < a.right && a.left < r.right && r.top < a.bottom && a.top < r.bottom; }).map(e => e.className || e.tagName); return { hit, isToast: !!document.querySelector('.toast'), side: [...document.querySelectorAll('.presenter-side > *')].map(e => Math.round(e.getBoundingClientRect().top) + ':' + Math.round(e.getBoundingClientRect().height)).join(' ') }; })()`);
    check(soloBox && soloBox.hit.length === 0, 'presenter 230: the small-screen hint overlaps ' + JSON.stringify(soloBox && soloBox.hit));
    check(soloBox && !soloBox.isToast && soloBox.side === soloBefore, 'presenter 230: the small-screen hint is a toast or moved the side column: ' + soloBefore + ' -> ' + (soloBox && soloBox.side));
    await press('Escape'); await sleep(300);
    const known2 = new Set((await send('Target.getTargets')).result.targetInfos.map(t => t.targetId));
    await evaluate(`document.querySelector('.presenter-tools button[aria-controls="presenterMorePanel"]').click(); 1`); await sleep(400);
    await evaluate(`[...document.querySelectorAll('#presenterMorePanel button')].find(b => /Connect/.test(b.textContent))?.click(); 1`); await sleep(900);
    await call('Runtime.evaluate', { userGesture: true, expression: `(b => { if (!b) return; const d = b.closest('details'); if (d) d.open = true; b.click(); })(document.querySelector('[data-connect-run="audience"]')); 1` });
    await sleep(4000);
    check(await evaluate(`!document.querySelector('.presenter-solo-hint')`), 'presenter 229: the small-screen hint stays after the audience window connected');
    for (const t of (await send('Target.getTargets')).result.targetInfos) if (t.type === 'page' && !known2.has(t.targetId)) await send('Target.closeTarget', { targetId: t.targetId }).catch(() => {});
    await viewport(1366, 768);
    // a short rehearsal (3 of 26 slides): the sheet says so, offers the report first, and lists the slides furthest from the plan with a sign; Hold sits in the kept row under the time card, not over the Next picture
    await call('Page.navigate', { url: pathToFileURL(page).href });
    if (!await waitFor(PAGE_STARTED, 60000)) { problems.push('presenter 229: the page did not reload for the rehearsal'); return; }
    await sleep(1500); await evaluate(`document.body.focus(); 1`); await press('p'); await sleep(1500);
    await evaluate(`document.querySelector('.presenter-pause').click(); 1`); await sleep(500);
    await evaluate(`(b => { if (!b.classList.contains('is-on')) b.click(); })(document.querySelector('.presenter-hold')); 1`); await sleep(600);   // (a hold an earlier part left on is kept by the reload: Hold must not toggle it off)
    const placed = await evaluate(`(() => { const s = document.querySelector('.presenter-states'), p = document.querySelector('.presenter-preview-box'), m = document.querySelector('.presenter-main'); if (!s || !p || !s.getClientRects().length) return null; const a = s.getBoundingClientRect(), b = p.getBoundingClientRect(), c = m.getBoundingClientRect(); return { inStrip: !!s.closest('.presenter-room'), overPicture: a.top < b.bottom && a.bottom > b.top && a.left < b.right && b.left < a.right, overSlide: a.bottom > c.top + 1 }; })()`);
    check(placed && placed.inStrip && !placed.overPicture && !placed.overSlide, 'presenter 229: the Hold chip is not in the status strip above the slide, or covers the Next picture or the slide (round 245): ' + JSON.stringify(placed));
    await evaluate(`document.querySelector('.presenter-hold').click(); 1`); await sleep(500);
    await evaluate(`document.querySelector('.presenter-rehearse').click(); 1`); await sleep(500);
    for (let i = 0; i < 3; i++) { await sleep(3300); await press('ArrowRight'); }
    await sleep(3300);
    await evaluate(`document.querySelector('.presenter-rehearse').click(); 1`); await sleep(1500);
    const sheet = await evaluate(`(() => { const e = document.querySelector('.rehearsal-sheet'); if (!e) return null; return { partial: !!e.querySelector('.rehearsal-sheet-partial'), primary: e.querySelector('.is-primary')?.textContent || '', focus: document.activeElement?.textContent || '', title: e.querySelector('h3')?.textContent || '', lines: [...e.querySelectorAll('li')].map(li => li.textContent) }; })()`);
    if (!sheet) problems.push('presenter 229: no sheet after a short rehearsal');
    else {
      check(sheet.partial, 'presenter 229: a rehearsal of 3 slides out of 26 does not say it is short');
      check(/report|rapport/i.test(sheet.primary) && sheet.focus === sheet.primary, 'presenter 229: after a short rehearsal the report is not the main button with the focus: ' + sheet.primary + ' / ' + sheet.focus);
      check(!/slowest/i.test(sheet.title) && sheet.lines.every(line => /[+\u2212]\d/.test(line)), 'presenter 229: the sheet lists slides without their difference from the plan: ' + JSON.stringify([sheet.title, sheet.lines]));
    }
    });

    await part('final229', 7, async () => {
    // ---- Round 229 final: a mouse drag on the before/after divider leaves no focus there (the arrow keys go on changing slides); the divider's spoken place follows the sweep
    await call('Page.navigate', { url: pathToFileURL(page).href + '?templates=1#template-before-after' });
    if (!await waitFor(PAGE_STARTED, 60000)) { problems.push('final 229: the page did not load the layouts'); return; }
    await sleep(2000); await evaluate(`document.body.focus(); 1`);
    const baState = () => evaluate(`(() => { const s = document.querySelector('#stage > section.scene.is-active'), d = s.querySelector('.ba-divider'); return { slide: s.dataset.name, now: d && d.getAttribute('aria-valuenow'), pos: s.querySelector('.fx-before-after') ? parseFloat(getComputedStyle(s.querySelector('.fx-before-after')).getPropertyValue('--ba-pos')) : null, focus: !!document.activeElement.closest('.ba-divider') }; })()`);
    const baStart = await baState();
    check(baStart.now && Math.abs(+baStart.now - baStart.pos) <= 1, 'final 229: the divider says ' + baStart.now + ' but stands at ' + baStart.pos + ' at the start');
    await press('ArrowRight'); await sleep(2800);
    const baSwept = await baState();
    check(Math.abs(+baSwept.now - baSwept.pos) <= 1, 'final 229: after the sweep the divider says ' + baSwept.now + ' but stands at ' + baSwept.pos);
    const baAt = await middle(`document.querySelector('#stage > section.scene.is-active .ba-handle')`);
    if (baAt) {
      await drag(baAt[0], baAt[1], baAt[0] - 100, baAt[1], 8);
      const dragged = await baState();
      check(!dragged.focus, 'final 229: a mouse drag leaves the focus on the before/after divider');
      await press('ArrowRight'); await sleep(900);
      const moved = await baState();
      check(moved.slide !== baSwept.slide, 'final 229: ArrowRight after a mouse drag on the divider did not change the slide');
    } else problems.push('final 229: no before/after handle');
    // ---- Round 229 final: Hold before Start on a short window (1366x560): the Next line and the chips stay in step
    await call('Page.navigate', { url: pathToFileURL(page).href });
    if (!await waitFor(PAGE_STARTED, 60000)) { problems.push('final 229: the page did not reload'); return; }
    await viewport(1366, 560);
    await sleep(1500); await evaluate(`try { localStorage.clear(); } catch (e) {} document.body.focus(); 1`); await press('p'); await sleep(1500);
    const holdTie = () => evaluate(`(() => { const s = document.querySelector('.presenter-states'), head = document.querySelector('.presenter-next-head'); if (!s || !head) return null; return { shown: !s.hidden && s.getClientRects().length > 0, home: !!s.closest('.presenter-room'), line: getComputedStyle(head).visibility === 'visible' && head.getClientRects().length > 0 }; })()`);   // (round 245: the chips are in the status strip, the Next line stays in view)
    await evaluate(`document.querySelector('.presenter-hold').click(); 1`); await sleep(700);
    const startButton = await evaluate(`(b => { if (!b) return false; b.click(); return true; })([...document.querySelectorAll('.presenter-view button, .deck button')].find(b => b.getClientRects().length && /^Start$/.test(b.textContent.trim())))`);
    if (!startButton) await press('ArrowRight');
    await sleep(1200);
    const tie = await holdTie();
    check(tie && tie.shown && tie.home && tie.line, 'final 229: Hold then Start at 1366x560: the hold chip is not in the status strip, or the Next line is hidden ' + JSON.stringify(tie));
    await evaluate(`document.querySelector('.presenter-hold')?.click(); 1`); await sleep(500);
    await call('Emulation.clearDeviceMetricsOverride');
    });

    await part('presenter230', 3, async () => {
    // ---- Round 230 deferred: a slide change, Start and opening an extra window (the teleprompter, the reading window) move and resize nothing in the presenter view, at eight window sizes (Hold: the part above; phones: touch_flows).
    // The Extra windows chip appears with its Controls button, the panel stays shut until it is pressed, and then it floats over the column inside the screen.
    const frameNames = ['.presenter-view', '.presenter-main', '.presenter-notes-pane', '.presenter-notes', '.presenter-side', '.presenter-head', '.presenter-next-row', '.presenter-next-head', '.presenter-preview-box', '.presenter-top', '.presenter-setup-slot', '.presenter-rows', '.presenter-speaker', '.presenter-controls', '.presenter-nav', '.presenter-tools'];
    const frame = () => evaluate(`JSON.stringify(${JSON.stringify(frameNames)}.map(s => { const e = document.querySelector(s); if (!e || !e.getClientRects().length) return s + ' none'; const r = e.getBoundingClientRect(); return [s, Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)].join(' '); }))`).then(JSON.parse);
    const moves = (a, b) => a.map((line, i) => line === b[i] ? '' : line + ' -> ' + b[i].split(' ').slice(1).join(' ')).filter(Boolean);
    for (const [width, height] of [[1366, 768], [1366, 560], [1920, 1080], [2560, 1440], [768, 1024], [683, 384]]) {
      await viewport(width, height);
      await call('Page.navigate', { url: pathToFileURL(page).href });
      if (!await waitFor(PAGE_STARTED, 60000)) { problems.push('presenter 230 ' + width + 'x' + height + ': the page did not load'); continue; }
      await sleep(1500); await evaluate(`try { localStorage.clear(); } catch (e) {} document.body.focus(); 1`); await press('p'); await sleep(1500);
      if (!await evaluate(`!!document.querySelector('.presenter-tools')`)) { problems.push('presenter 230 ' + width + 'x' + height + ': the presenter view did not open'); continue; }
      const resting = await frame();
      await press('ArrowRight'); await sleep(900);
      const afterSlide = await frame();
      check(!moves(resting, afterSlide).length, 'presenter 230 ' + width + 'x' + height + ': a slide change moved or resized ' + moves(resting, afterSlide).slice(0, 3).join(' | '));
      await evaluate(`document.querySelector('.presenter-pause')?.click(); 1`); await sleep(900);
      const afterStart = await frame();
      check(!moves(afterSlide, afterStart).length, 'presenter 230 ' + width + 'x' + height + ': Start moved or resized ' + moves(afterSlide, afterStart).slice(0, 3).join(' | '));
      const known = new Set((await send('Target.getTargets')).result.targetInfos.map(t => t.targetId));
      for (const id of ['prompter', 'reading']) {
        await evaluate(`document.querySelector('.presenter-tools button[aria-controls="presenterMorePanel"], .presenter-more')?.click(); 1`); await sleep(400);
        await evaluate(`[...document.querySelectorAll('#presenterMorePanel button')].find(b => /Connect/.test(b.textContent))?.click(); 1`); await sleep(700);
        await call('Runtime.evaluate', { userGesture: true, expression: `(b => { if (!b) return; const d = b.closest('details'); if (d) d.open = true; b.click(); })(document.querySelector('[data-connect-run="${id}"]')); 1` }); await sleep(2200);
        await evaluate(`document.querySelector('.connect-hub .close-x')?.click(); 1`); await sleep(500);
        const afterWindow = await frame();
        check(!moves(afterStart, afterWindow).length, 'presenter 230 ' + width + 'x' + height + ': opening the ' + id + ' window moved or resized ' + moves(afterStart, afterWindow).slice(0, 3).join(' | '));
        check(await evaluate(`(() => { const st = document.querySelector('.presenter-states'), sl = document.querySelector('.presenter-setup-slot'); if (!st || st.hidden || !st.getClientRects().length || !sl || sl.contains(st) || !sl.getClientRects().length) return true; const a = st.getBoundingClientRect(), b = sl.getBoundingClientRect(); return a.bottom <= b.top + 1 || a.top >= b.bottom - 1; })()`), 'presenter 230 ' + width + 'x' + height + ': after the ' + id + ' window opened the states strip covers the Set up row');
      }
      const chip = await evaluate(`(c => { const b = c && c.querySelector('.presenter-windows-toggle'), pop = document.querySelector('.presenter-window-pop'); return { shown: !!c && !c.hidden && c.getClientRects().length > 0, button: !!b && b.getClientRects().length > 0, popShut: !!pop && pop.hidden }; })(document.querySelector('.presenter-state[data-state="windows"]'))`);
      check(chip.shown && chip.button && chip.popShut, 'presenter 230 ' + width + 'x' + height + ': the Extra windows chip is not on, or its panel is open by itself ' + JSON.stringify(chip));
      if (chip.button) {
        const frameBefore = await frame();
        await evaluate(`document.querySelector('.presenter-windows-toggle').click(); 1`); await sleep(500);
        const pop = await evaluate(`(p => { const r = p.getBoundingClientRect(); return { open: !p.hidden && r.width > 0, inside: r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1, rows: [...p.querySelectorAll('.presenter-stage-row:not([hidden])')].length, focus: p.contains(document.activeElement) }; })(document.querySelector('.presenter-window-pop'))`);
        check(pop.open && pop.inside && pop.rows >= 1 && pop.focus, 'presenter 230 ' + width + 'x' + height + ': the panel of the extra windows does not open inside the screen with the focus in it ' + JSON.stringify(pop));
        check(!moves(frameBefore, await frame()).length, 'presenter 230 ' + width + 'x' + height + ': opening the panel of the extra windows moved or resized ' + moves(frameBefore, await frame()).slice(0, 3).join(' | '));
        await press('Escape'); await sleep(400);
        check(await evaluate(`document.querySelector('.presenter-window-pop').hidden && !!document.querySelector('.presenter-tools')`), 'presenter 230 ' + width + 'x' + height + ': Esc did not close the panel of the extra windows');
        await evaluate(`document.querySelector('.presenter-windows-toggle').click(); 1`); await sleep(400);
        const near = await evaluate(`(() => { const c = document.querySelector('.presenter-windows-toggle').closest('.presenter-state') || document.querySelector('.presenter-windows-toggle'), p = document.querySelector('.presenter-window-pop'); return { gap: Math.round(p.getBoundingClientRect().top - c.getBoundingClientRect().bottom) }; })()`);
        check(near.gap >= 0 && near.gap <= 24, 'presenter 230 ' + width + 'x' + height + ': the panel of the extra windows does not open under its chip (gap ' + near.gap + ' px)');
        await mouse('mouseMoved', 3, 3, { button: 'none' }); await mouse('mousePressed', 3, 3); await mouse('mouseReleased', 3, 3); await sleep(300);
        check(await evaluate(`document.querySelector('.presenter-window-pop').hidden`), 'presenter 230 ' + width + 'x' + height + ': a press outside did not close the panel of the extra windows');
      }
      for (const t of (await send('Target.getTargets')).result.targetInfos) if (t.type === 'page' && !known.has(t.targetId)) await send('Target.closeTarget', { targetId: t.targetId }).catch(() => {});
    }
    // the ghost runner: a faint marker on the chapter time bar where the last kept rehearsal was at this moment
    await viewport(1366, 768);
    await call('Page.navigate', { url: pathToFileURL(page).href });
    if (await waitFor(PAGE_STARTED, 60000)) {
      await sleep(1200);
      await evaluate(`(() => { const slides = {}; document.querySelectorAll('#stage > section.scene').forEach(s => { slides[s.dataset.name] = { ms: 9000, steps: [], early: [], visits: [9000] }; }); localStorage.setItem('presentation-deck.rehearsals', JSON.stringify([{ at: Date.now() - 86400000, kind: 'rehearsal', totalMs: 9000 * Object.keys(slides).length, slides }])); return 1; })()`);
      await call('Page.navigate', { url: pathToFileURL(page).href });
      await waitFor(PAGE_STARTED, 60000);
      await sleep(1500); await evaluate(`document.body.focus(); 1`); await press('p'); await sleep(1500);
      const before = await evaluate(`document.querySelector('.presenter-time-bar').style.getPropertyValue('--ghost')`);
      await evaluate(`document.querySelector('.presenter-pause').click(); 1`); await sleep(3500);
      const ghost = parseFloat(await evaluate(`document.querySelector('.presenter-time-bar').style.getPropertyValue('--ghost')`));
      check(before === '' && ghost > 0 && ghost < 0.5, 'presenter 230: the ghost runner of the last kept rehearsal is not on the time bar (before Start "' + before + '", after ' + ghost + ')');
      await evaluate(`localStorage.removeItem('presentation-deck.rehearsals'); 1`);
    } else problems.push('presenter 230: the page did not load for the ghost runner');
    // the operator window of a talk with cues: a live picture of the slide on show over the Now cards, and the next cues count their clicks
    await call('Page.navigate', { url: pathToFileURL(page).href });
    if (await waitFor(PAGE_STARTED, 60000)) {
      await sleep(1500); await evaluate(`document.body.focus(); 1`); await press('p'); await sleep(1500);
      const known = new Set((await send('Target.getTargets')).result.targetInfos.map(t => t.targetId));
      await evaluate(`document.querySelector('.presenter-tools button[aria-controls="presenterMorePanel"]').click(); 1`); await sleep(400);
      await evaluate(`[...document.querySelectorAll('#presenterMorePanel button')].find(b => /Connect/.test(b.textContent))?.click(); 1`); await sleep(700);
      await call('Runtime.evaluate', { userGesture: true, expression: `(b => { if (!b) return; const d = b.closest('details'); if (d) d.open = true; b.click(); })(document.querySelector('[data-connect-run="operator"]')); 1` }); await sleep(3000);
      const target = (await send('Target.getTargets')).result.targetInfos.find(t => t.type === 'page' && !known.has(t.targetId));
      if (!target) problems.push('presenter 230: the operator window did not open');
      else {
        const { sessionId } = (await send('Target.attachToTarget', { targetId: target.targetId, flatten: true })).result;
        await sleep(1500);
        const op = (await send('Runtime.evaluate', { expression: `JSON.stringify({ pic: (p => !!p && !p.hidden && p.getClientRects().length > 0 && p.querySelector('.op-pic-stage') !== null)(document.querySelector('.op-now-pic')), clicks: [...document.querySelectorAll('.op-upcoming small')].map(e => e.textContent) })`, returnByValue: true }, sessionId)).result?.result?.value;
        const seen = op ? JSON.parse(op) : null;
        check(seen && seen.pic && seen.clicks.length > 0 && seen.clicks.every(text => /\d+ clicks? away/.test(text)), 'presenter 230: the operator window has no live picture of the slide on show or no clicks away on its next cues ' + op);
        await send('Target.closeTarget', { targetId: target.targetId }).catch(() => {});
      }
    }
    await call('Emulation.clearDeviceMetricsOverride');
    });


    await part('editor230', 5, async () => {
    // ---- round 230 editor: Change layout twice keeps no example words as the author's, copies and the show pack follow the language shown (title, cue sheet, opening language), the show pack follows the language
    await viewport(1366, 768);
    await call('Emulation.setTouchEmulationEnabled', { enabled: false });
    await leavePage(pathToFileURL(page).href + '?lang=nl');
    if (!await waitFor(PAGE_STARTED, 60000)) { problems.push('editor 230: the presentation did not open'); return; }
    await sleep(1500);
    await evaluate(`window.showSaveFilePicker = undefined; window.__files = []; window.__blobs = {}; const mk = URL.createObjectURL.bind(URL); URL.createObjectURL = b => { const u = mk(b); window.__blobs[u] = b; return u; };
      const ac = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { if (this.download) window.__files.push({ name: this.download, blob: window.__blobs[this.href] }); else ac.call(this); }; document.body.focus(); 1`);
    await press('e');
    if (await waitFor(`!!document.querySelector('.draft-ask') || !!document.querySelector('.editor-menubar [data-menu-id]')`, 30000)) await evaluate(`(b => b && b.click())(document.querySelector('.draft-ask .draft-ask-buttons button:last-child')); 1`);
    if (!await waitFor(`!!document.querySelector('.editor-menubar [data-menu-id]')`, 30000)) { problems.push('editor 230: the editor did not open'); return; }
    await sleep(1500);
    if (await evaluate(`!!document.querySelector('.welcome-tile')`)) { await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true })); 1`); await sleep(700); await press('Escape'); await sleep(500); }
    const askAction = async (text, card, choice) => {
      for (let tries = 0; tries < 4 && !await evaluate(`!!document.querySelector('.palette-input')`); tries++) { await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true })); 1`); await sleep(700); }
      await evaluate(`(i => { i.value = ${JSON.stringify(text)}; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); })(document.querySelector('.palette-input')); 1`); await sleep(1500);
      if (!card) return;   // (round 287: Ctrl+K finds a copy as Share and export, opened at its card with the choice made; its Save makes the copy)
      if (!await waitFor(`(b => !!b && b.getClientRects().length > 0)(document.querySelector('.share-card[data-card="${card}"] [data-go]'))`, 8000)) { problems.push('editor 230: Ctrl+K "' + text + '" did not open Share and export at the ' + card + ' card'); return; }
      if (choice) check(await evaluate(`document.querySelector('.share-card[data-card="${card}"] [data-choice="${choice}"]').getAttribute('aria-pressed') === 'true'`), 'editor 230: Ctrl+K "' + text + '" did not pick the ' + choice + ' choice on its card');
      await evaluate(`document.querySelector('.share-card[data-card="${card}"] [data-go]').click(); 1`); await sleep(1500);
    };
    const fileText = name => evaluate(`(async () => { const f = window.__files.find(x => ${JSON.stringify(name)} === 'last' ? true : x.name.includes(${JSON.stringify(name)})); return f ? await f.blob.text() : null; })()`);
    // copies open in the language they were saved in, and their files are named by the talk's title, not by the generic word
    await askAction('view-only copy with notes', 'audience', 'notes');
    const view = await evaluate(`window.__files.length ? JSON.stringify({ name: window.__files[window.__files.length - 1].name, text: null }) : null`);
    const viewText = await fileText('last');
    check(viewText && /data-open-language="nl"/.test(viewText), 'editor 230: a view-only copy saved while the slides show Dutch does not open in Dutch');
    check(view && !/^Presentatie/i.test(JSON.parse(view).name), 'editor 230: a copy saved in Dutch is named with the generic word: ' + (view && JSON.parse(view).name));
    // the show pack in Dutch: the cue sheet lists Dutch titles and the title of the files is the talk's
    await askAction('show pack', 'elsewhere');
    if (await waitFor(`!!document.querySelector('.pack-save')`, 8000)) {
      await evaluate(`document.querySelector('.pack-save').click(); 1`);
      await waitFor(`window.__files.some(f => /\\.zip$/.test(f.name))`, 60000);
      const bytes = await evaluate(`(async () => { const f = window.__files.find(x => /\\.zip$/.test(x.name)); return f ? Array.from(new Uint8Array(await f.blob.arrayBuffer())).map(n => n.toString(16).padStart(2, '0')).join('') : null; })()`);
      if (!bytes) problems.push('editor 230: the show pack made no zip');
      else {
        writeFileSync(join(folder, 'pack230.zip'), Buffer.from(bytes, 'hex'));
        const read = execFileSync('python', ['-I', '-c', "import sys, zipfile\nz = zipfile.ZipFile(sys.argv[1])\nfor n in z.namelist():\n    if n.endswith('cue-sheet.html') or n.endswith('talk-with-notes.html'):\n        t = z.read(n).decode('utf-8')\n        print('FILE ' + n.split('/')[-1] + ' ' + ('OPEN-NL' if 'data-open-language=\"nl\"' in t else 'NO-OPEN') + ' ' + ('WELKOM' if '>Welkom<' in t else 'NO-WELKOM') + ' ' + ('WELCOME' if '>Welcome<' in t else 'NO-WELCOME') + ' ' + ('H1-GENERIC' if '<h1>Presentatie</h1>' in t else 'H1-OK'))", join(folder, 'pack230.zip')], { encoding: 'utf8' });
        check(/FILE .*cue-sheet.html .* WELKOM NO-WELCOME/.test(read), 'editor 230: the show pack\'s cue sheet in Dutch does not list the Dutch slide titles: ' + read.trim().replace(/\s+/g, ' '));
        check(/FILE .*cue-sheet.html .* H1-OK/.test(read), 'editor 230: the show pack\'s cue sheet is headed with the generic word: ' + read.trim().replace(/\s+/g, ' '));
      }
    } else problems.push('editor 230: the show pack window did not open');
    // Change layout twice: the first layout's example words are not the author's words
    await evaluate(`document.querySelector('[data-action="add-slide"]').click(); 1`);
    await waitFor(`document.querySelectorAll('.editor-template-grid.is-layouts .layout-tile').length > 4`, 15000); await sleep(500);
    const textOfSlide = `(s => [...s.querySelectorAll('.content *')].filter(e => !e.children.length && e.textContent.trim()).map(e => e.textContent.trim()).join('|'))(document.querySelector('.editor-stage section.scene'))`;
    const pick = async name => { await evaluate(`document.querySelector('[data-action="add-template"][data-template="${name}"]').click(); 1`); await sleep(1200); };
    const changeTo = async name => {
      await askAction('Change layout'); await waitFor(`document.querySelectorAll('.editor-template-grid .layout-tile').length > 4`, 15000); await sleep(500);
      await pick(name);
    };
    await pick('template-big-number');
    const clean = await evaluate(textOfSlide);
    await evaluate(`document.querySelector('[data-action="add-slide"]').click(); 1`);   // (round 292: the window empties its grid as it shuts, so + New slide opens it again for the next layout)
    await waitFor(`document.querySelectorAll('.editor-template-grid.is-layouts .layout-tile').length > 4`, 15000); await sleep(500);
    await pick('template-funnel'); await changeTo('template-morph-a'); await changeTo('template-big-number');
    const chained = await evaluate(textOfSlide), notes = await evaluate(`document.querySelector('.editor-stage section.scene .speaker-notes')?.textContent.trim() || ''`);
    check(!/Morph|main point|context|customer|Visitors|Conversion|Moves to/.test(chained) && /87%/.test(chained) && !notes, 'editor 230: Change layout twice keeps the first layout\'s example words: "' + chained.slice(0, 120) + '" notes "' + notes.slice(0, 60) + '" (a fresh slide of that layout: "' + clean.slice(0, 80) + '")');
    });

    await part('final230', 10, async () => {
    // ---- Round 230 final: Save as never writes the opening language into the author's own files; a Settings chip switch keeps the keyboard, stays while off and has its Undo; a shortcut under the revealed search at 683x384 works; the solo hint shows in the low layout; nothing in the bar runs below the window
    const load = async (width, height, extra = {}, query = '') => {
      await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false, ...extra });
      await call('Page.navigate', { url: query.startsWith('file:') ? query : pathToFileURL(page).href + query });
      const ok = await waitFor(PAGE_STARTED, 60000);
      await sleep(1500); await evaluate(`try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} document.body.focus(); 1`);
      return ok;
    };
    // M1: Save as (Ctrl+Shift+S) and Ctrl+S write no data-open-language; a file that carries it loses it on its own save
    {
      const marked = join(folder, 'marked-open-language.html');
      writeFileSync(marked, readFileSync(page, 'utf8').replace('id="deck"', 'id="deck" data-open-language="nl"'));
      for (const [label, url] of [['a file of the author', ''], ['a file that carries the mark', pathToFileURL(marked).href]]) {
        if (!await load(1366, 768, {}, url || '?lang=nl')) { problems.push('final 230 M1: the page did not load (' + label + ')'); continue; }
        await evaluate(`window.showSaveFilePicker = undefined; window.__files = []; window.__blobs = {}; const mk = URL.createObjectURL.bind(URL); URL.createObjectURL = b => { const u = mk(b); window.__blobs[u] = b; return u; };
          const ac = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { if (this.download) window.__files.push({ name: this.download, blob: window.__blobs[this.href] }); else ac.call(this); }; document.body.focus(); 1`);
        await press('e');
        if (await waitFor(`!!document.querySelector('.draft-ask') || !!document.querySelector('.editor-menubar [data-menu-id]')`, 30000)) await evaluate(`(b => b && b.click())(document.querySelector('.draft-ask .draft-ask-buttons button:last-child')); 1`);
        if (!await waitFor(`!!document.querySelector('.editor-menubar [data-menu-id]')`, 30000)) { problems.push('final 230 M1: the editor did not open (' + label + ')'); continue; }
        await sleep(1200);
        for (const [what, shift] of [['Save', false], ['Save as', true]]) {
          const count = await evaluate(`window.__files.length`);
          await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 's', ctrlKey: true, shiftKey: ${shift}, bubbles: true })); 1`);
          if (!await waitFor(`window.__files.length > ${count}`, 20000)) { problems.push('final 230 M1: ' + what + ' wrote no file (' + label + ')'); continue; }
          const text = await evaluate(`(async () => { const f = window.__files[window.__files.length - 1]; return f ? await f.blob.text() : ''; })()`);
          check(!/<div[^>]*id="deck"[^>]*data-open-language=/.test(text) && !/data-open-language="[a-z]+"[^>]*id="deck"/.test(text), 'final 230 M1: ' + what + ' of ' + label + ' wrote data-open-language into the author\'s file');
        }
      }
    }
    // M2: Enter on the Calm motion chip: the switch turns, the chip stays (off), the keyboard stays on it, an Undo message appears; Undo brings it back
    await emulateMedia('', 'no-preference');   // (Calm motion starts from the system's setting: this part sets its own, whatever the machine says)
    if (await load(1366, 768)) {
      await evaluate(`document.getElementById('btnSettings').click(); 1`); await sleep(900);
      await evaluate(`document.querySelector('#settingsNav button[data-page=look]').click(); 1`); await sleep(500);
      await evaluate(`(e => { if (!e.checked) e.click(); })(document.getElementById('calmMotion')); 1`); await sleep(600);
      await evaluate(`document.querySelectorAll('.toast').forEach(t => t.remove()); document.querySelector('#settingsNow .settings-chip[data-toggle="calmMotion"]')?.focus(); 1`); await sleep(200);
      await call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', text: '\r', windowsVirtualKeyCode: 13 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 }); await sleep(700);   // (a real Enter: it presses the focused button)
      const chip = await evaluate(`(c => ({ there: !!c, checked: c ? c.getAttribute('aria-checked') : null, focus: !!c && document.activeElement === c, off: !document.getElementById('calmMotion').checked, undo: !!document.querySelector('.toast button') }))(document.querySelector('#settingsNow .settings-chip[data-toggle="calmMotion"]'))`);
      check(chip.off && chip.there && chip.checked === 'false' && chip.focus && chip.undo, 'final 230 M2: Enter on the Calm motion chip: the chip stays off with the keyboard on it and an Undo message ' + JSON.stringify(chip));
      await evaluate(`document.querySelector('.toast button')?.click(); 1`); await sleep(700);
      check(await evaluate(`document.getElementById('calmMotion').checked`), 'final 230 M2: Undo of the chip switch did not turn Calm motion on again');
      await evaluate(`document.getElementById('btnCloseSettings').click(); 1`); await sleep(300);
    } else problems.push('final 230 M2: the page did not load');
    // M3 and N2: at 683x384 a shortcut under the revealed, empty search works with a mouse press; the first Esc folds the search, the next closes Settings
    if (await load(683, 384)) {
      await evaluate(`document.getElementById('btnSettings').click(); 1`); await sleep(900);
      await evaluate(`document.getElementById('btnSettingsFind').click(); 1`); await sleep(500);
      const at = await evaluate(`(b => { if (!b) return null; const r = b.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, Math.round(r.top)]; })([...document.querySelectorAll('.settings-card button')].find(b => /Rehearsals/.test(b.textContent) && b.getClientRects().length))`);
      if (!at) problems.push('final 230 M3: no shortcut under the revealed search at 683x384');
      else {
        await mouse('mouseMoved', at[0], at[1], { button: 'none' }); await mouse('mousePressed', at[0], at[1]); await sleep(80);
        const during = await evaluate(`(b => b ? Math.round(b.getBoundingClientRect().top) : null)([...document.querySelectorAll('.settings-card button')].find(b => /Rehearsals/.test(b.textContent) && b.getClientRects().length))`);
        await mouse('mouseReleased', at[0], at[1]); await sleep(800);
        const result = await evaluate(`(h => h ? Math.round(h.getBoundingClientRect().top) : null)([...document.querySelectorAll('#settingsSections h3')].find(h => /Rehears/.test(h.textContent) && h.getClientRects().length))`);
        check(during !== null && Math.abs(during - at[2]) <= 1, 'final 230 M3: the shortcut jumped under the press (' + at[2] + ' -> ' + during + ')');
        check(result !== null && result >= 0 && result < 200, 'final 230 M3: a press on the shortcut did nothing (card top ' + result + ')');
      }
      await evaluate(`document.getElementById('btnSettingsFind').click(); 1`); await sleep(400);
      await press('Escape'); await sleep(400);
      check(await evaluate(`!document.getElementById('settingsPanel').hidden && document.getElementById('settingsSearch').getClientRects().length === 0`), 'final 230 N2: the first Esc did not fold the empty search and keep Settings open');
      await press('Escape'); await sleep(400);
      check(await evaluate(`document.getElementById('settingsPanel').hidden`), 'final 230 N2: the second Esc did not close Settings');
    } else problems.push('final 230 M3: the page did not load');
    // S1 and N1: a mouse in a 683x384 window gets the solo hint, in the kept Set up row, with its words in a title; N5: the bar's middle stays inside the bar
    if (await load(683, 384, { screenWidth: 683, screenHeight: 384 })) {
      await press('p'); await sleep(1800);
      const hint = await evaluate(`(h => { if (!h) return null; const r = h.getBoundingClientRect(), s = h.querySelector('span'); return { shown: h.getClientRects().length > 0 && getComputedStyle(h).display !== 'none' && r.height >= 20 && r.bottom <= innerHeight && r.right <= innerWidth + 1, title: !!s.title }; })(document.querySelector('.presenter-solo-hint'))`);
      check(!!hint && hint.shown && hint.title, 'final 230 S1: no solo hint shows at 683x384 with a mouse (or its words have no title) ' + JSON.stringify(hint));
    } else problems.push('final 230 S1: the page did not load');
    if (await load(683, 384, { screenWidth: 1366, screenHeight: 768 })) {
      await press('p'); await sleep(1800);
      const bar = await evaluate(`(() => { const n = document.querySelector('.presenter-phone-nav'), m = n && n.querySelector('.presenter-phone-mid'); if (!m) return null; const a = n.getBoundingClientRect(), b = m.getBoundingClientRect(); return { inside: b.top >= a.top - 1 && b.bottom <= a.bottom + 1 && b.bottom <= innerHeight, bar: [Math.round(a.top), Math.round(a.bottom)], mid: [Math.round(b.top), Math.round(b.bottom)] }; })()`);
      check(!!bar && bar.inside, 'final 230 N5: the middle of the Back / Next bar runs outside the bar or the window at 683x384 ' + JSON.stringify(bar));
    } else problems.push('final 230 N5: the page did not load');
    // (round 242: the part leaves no presenter view behind: the presenting page writes its place again as it leaves, so its storage is cleared after that, and the windows it opened are closed)
    await evaluate(`addEventListener('pagehide', () => { try { sessionStorage.clear(); localStorage.clear(); } catch (e) {} }); 1`);
    { const self = ((await call('Target.getTargetInfo')).result || {}).targetInfo || {};
      for (const t of (await send('Target.getTargets')).result.targetInfos) if (t.type === 'page' && t.targetId !== self.targetId && /Presentation\.html/.test(t.url)) await send('Target.closeTarget', { targetId: t.targetId }).catch(() => {}); }
    await leavePage(); await sleep(300);
    await call('Emulation.clearDeviceMetricsOverride');
    });

    await part('english231', 9, async () => {
    // ---- Round 231: the interface is English only; ?lang=nl and ?lang=fr change the slides, never the controls, Settings or the presenter view
    const FOREIGN = /\b(Param[eè]tres|R[eé]glages|Langue|Fermer|Pr[eé]c[eé]dent|Suivant|Diapositive|Instellingen|Taal|Sluiten|Vorige|Volgende|Pauze|Notities|Sprekersweergave|Pr[eé]sentateur)\b/;
    const slideTitle = `[...document.querySelectorAll('#stage > section.scene')].slice(0, 3).map(x => x.textContent.replace(/\\s+/g, ' ').trim()).join(' / ')`;   // (the words of the first slides: they switch with the slide language)
    const englishTitle = (await (async () => {
      await viewport(1366, 768);
      await call('Page.navigate', { url: pathToFileURL(page).href + '?lang=en' });
      if (!await waitFor(PAGE_STARTED, 60000)) return null;
      await sleep(1200); return evaluate(slideTitle);
    })());
    for (const code of ['nl', 'fr']) {
      const where = 'english 231 ?lang=' + code;
      await call('Page.navigate', { url: pathToFileURL(page).href + '?lang=' + code });
      if (!await waitFor(PAGE_STARTED, 60000)) { problems.push(where + ': did not start'); continue; }
      await sleep(1500);
      check(await evaluate(`document.documentElement.getAttribute('lang') === ${JSON.stringify(code)}`), where + ': the slides keep their language in <html lang>');
      check(englishTitle !== null && await evaluate(slideTitle) !== englishTitle, where + ': the slide shows its translation');
      const bar = await evaluate(`JSON.stringify([document.getElementById('btnNext').getAttribute('aria-label'), document.getElementById('btnPrevious').getAttribute('aria-label'), document.querySelector('.controls').getAttribute('lang'), document.querySelector('.controls').getAttribute('aria-label')])`);
      check(JSON.parse(bar)[0] === 'Next' && JSON.parse(bar)[1] === 'Previous' && JSON.parse(bar)[2] === 'en' && !FOREIGN.test(bar), where + ': the controls bar is English and says lang="en" (' + bar + ')');
      await evaluate(`document.getElementById('btnSettings').click(); 1`); await sleep(900);
      const settings = await evaluate(`JSON.stringify([document.getElementById('settingsPanel').getAttribute('lang'), document.querySelector('#languageSection h3').textContent, [...document.querySelectorAll('#languageSection .settings-note')].map(n => n.textContent).join(' '), document.getElementById('settingsPanel').innerText.slice(0, 1500)])`);
      const [panelLang, languageHeading, languageNote, panelText] = JSON.parse(settings);
      check(panelLang === 'en' && languageHeading === 'Language of the slides' && /interface stays in English/.test(languageNote) && !FOREIGN.test(panelText), where + ': Settings is English, its language choice is for the slides (' + panelLang + ' / ' + languageHeading + ')');
      await evaluate(`document.getElementById('btnCloseSettings').click(); 1`); await sleep(500);
      await evaluate(`document.body.focus(); 1`); await press('p'); await sleep(1300);
      if (await evaluate(`!!document.querySelector('.presenter-tools')`)) {
        const words = await evaluate(`[...document.querySelectorAll('.presenter-nav button, .presenter-tools button')].map(b => (b.getAttribute('aria-label') || b.textContent).trim()).join(' | ')`);
        check(!FOREIGN.test(words) && /Next/.test(words), where + ': the presenter view buttons are English (' + words + ')');
      } else problems.push(where + ': the presenter view did not open');
    }
    await call('Emulation.clearDeviceMetricsOverride');
    });

    await part('a11y232', 2, async () => {
    // ---- Round 232 accessibility: a control's name starts with the words on it (WCAG 2.5.3), the pause for a self-running slide, Alt+D, one landmark each in the reading view
    const start = async (query = '', fresh = false) => {
      await viewport(1366, 768);
      if (fresh) await leavePage();   // (the first start is a fresh page: the part before may have left its presenter view or a stopped Storage in this tab)
      await call('Page.navigate', { url: pathToFileURL(page).href + query });
      return waitFor(`document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active, .reading-view')`, 60000);
    };
    const plain = text => String(text || '').toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
    /** The controls `selector` finds whose accessible name does not start with their own visible words (the words are read from `words`, a function of the element). */
    const nameProblems = (selector, words) => evaluate(`(() => { const plain = ${plain.toString()}; const words = ${words}; return [...document.querySelectorAll(${JSON.stringify(selector)})].filter(e => e.getClientRects().length).filter(e => { const w = plain(words(e)); return w && !plain(e.getAttribute('aria-label') || '').startsWith(w); }).map(e => e.className + ': ' + e.getAttribute('aria-label') + ' / ' + plain(words(e))).slice(0, 3); })()`);
    if (!await start('', true)) { problems.push('a11y232: the presentation did not start'); }
    else {
      await sleep(1200);
      await press('p'); await sleep(1500);
      check(JSON.stringify(await nameProblems('.notes-smaller, .notes-bigger', 'e => e.textContent')) === '[]', 'a11y232: the notes A- and A+ names do not start with their visible text');
      check(JSON.stringify(await nameProblems('.presenter-upnext-tile', 'e => [...e.querySelectorAll(".presenter-upnext-caption > *")].map(part => part.textContent).join(" ")')) === '[]', 'a11y232: a Coming up tile name does not start with the number and title it shows');
      const labels = await evaluate(`[document.querySelector('.presenter-notes-pane').getAttribute('aria-label'), document.querySelector('.presenter-notes').getAttribute('aria-label')]`);
      check(labels[0] && labels[1] && labels[0] !== labels[1], 'a11y232: the two notes landmarks of the presenter view share one name (' + labels + ')');
      const seg = await evaluate(`(e => e ? Math.round(e.getBoundingClientRect().height) : -1)(document.querySelector('.presenter-time-seg'))`);
      check(seg >= 24 || seg === -1, 'a11y232: a presenter time bar segment is ' + seg + ' px high (24 px press target)');
      await press('Escape'); await sleep(500);
    }
    if (await start('#title')) {
      await sleep(1200);
      // a slide that moves on by itself shows a Pause button (WCAG 2.2.2); a slide that does not has none
      await evaluate(`document.querySelector('section.scene[data-name="numbers"]').setAttribute('data-advance', '300'); location.hash = '#numbers'; 1`); await sleep(1400);
      check(await evaluate(`(b => !!b && !b.hidden && b.getClientRects().length > 0 && /Pause/.test(b.getAttribute('aria-label')))(document.getElementById('btnAutoplay'))`), 'a11y232: a slide with data-advance shows no Pause button');
      await evaluate(`document.getElementById('btnAutoplay')?.click(); 1`); await sleep(300);
      check(await evaluate(`(b => !!b && b.getAttribute('aria-pressed') === 'true' && /Resume/.test(b.getAttribute('aria-label')))(document.getElementById('btnAutoplay'))`), 'a11y232: Pause does not say it is paused');
      await evaluate(`document.getElementById('btnAutoplay')?.click(); location.hash = '#title'; 1`); await sleep(1200);
      check(await evaluate(`!document.getElementById('btnAutoplay') || document.getElementById('btnAutoplay').hidden`), 'a11y232: the Pause button stays on a slide that does not move on by itself');
      // Alt+D says the slide's words through the live region
      await evaluate(`document.body.focus(); 1`);
      await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers: 1, key: 'd', code: 'KeyD', windowsVirtualKeyCode: 68 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers: 1, key: 'd', code: 'KeyD', windowsVirtualKeyCode: 68 }); await sleep(600);
      const said = await evaluate(`document.getElementById('srAnnouncer') ? document.getElementById('srAnnouncer').textContent : ''`);
      check(said.length > 10, 'a11y232: Alt+D said nothing (' + said + ')');
      // the editor: the language button and slide rows lead with their visible words
      await press('e'); await sleep(2200);
      check(JSON.stringify(await nameProblems('.editor-lang-button', 'e => e.querySelector(".lang-chip").textContent + " " + e.querySelector(".lang-name").textContent')) === '[]', 'a11y232: the editor language button name does not start with its visible words');
      check(JSON.stringify(await nameProblems('.editor-slide-list li[role=option], li[role=option][data-index]', 'e => (e.querySelector(".editor-chapter-label") ? e.querySelector(".editor-chapter-label").textContent + " " : "") + e.querySelector(".editor-slide-number").textContent + " " + e.querySelector(".editor-slide-title").textContent')) === '[]', 'a11y232: an editor slide row name does not start with its number and title');
      check(await evaluate(`[...document.querySelectorAll('.editor-panel-body h4')].every(h => h.getAttribute('aria-level') === '2')`), 'a11y232: the editor panel sections are not one level under the slide');
    } else problems.push('a11y232: the presentation did not start (2)');
    // the reading view: one main landmark, no stage landmark, captions are a log
    if (await start('?view=reading')) {
      await sleep(1200);
      const landmarks = await evaluate(`JSON.stringify({ main: document.querySelectorAll('main, [role=main]').length, stage: document.getElementById('stage').getAttribute('role'), captions: document.querySelector('.rv-captions').getAttribute('role'), region: !!document.querySelector('.reading-view[role=region]') })`);
      check(landmarks === '{"main":1,"stage":null,"captions":"log","region":false}', 'a11y232: the reading view landmarks are ' + landmarks);
    } else problems.push('a11y232: the reading view did not start');
    await call('Emulation.clearDeviceMetricsOverride');
    });

    await part('final231', 8, async () => {
    // ---- Round 231 final: under ?lang=nl a slide never shows English words drawn by an effect (the what-if), and no slide words sit inside an English (lang="en") part of the
    //      interface: main view, presenter view (its drawers too), reading view and phone view. The words of the slides are found from their titles, headings and notes.
    const SLIDE_WORDS_UNDER_EN = `(() => {
      const words = new Set();
      document.querySelectorAll('#stage > section.scene').forEach(s => {
        if (s.dataset.title) words.add(s.dataset.title.trim());
        const h = s.querySelector('h1, h2'); if (h) words.add(h.textContent.trim().replace(/\\s+/g, ' '));
        const n = s.querySelector('aside.speaker-notes p'); if (n) words.add(n.textContent.trim().replace(/\\s+/g, ' ').slice(0, 30));
      });
      const list = [...words].filter(w => w.length >= 8), hits = [];
      const name = e => e.tagName.toLowerCase() + (typeof e.className === 'string' && e.className.trim() ? '.' + e.className.trim().split(/\\s+/)[0] : '');
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const node = walker.currentNode, p = node.parentElement, t = node.nodeValue.replace(/\\s+/g, ' ').trim();
        if (!t || !p || p.closest('#stage, .scene, script, style, template, .stills, [hidden]')) continue;
        if (!list.some(w => t.includes(w) || (t.length >= 12 && w.includes(t)))) continue;
        const c = p.closest('[lang]');
        if (c && c.getAttribute('lang') === 'en') hits.push(name(p.parentElement || p) + ' > ' + name(p) + ' (lang=en on ' + name(c) + '): ' + t.slice(0, 40));
      }
      document.querySelectorAll('[aria-label]').forEach(el => {
        if (el.closest('#stage, .scene')) return;
        const a = el.getAttribute('aria-label'), c = el.closest('[lang]');
        if (list.some(w => a.includes(w)) && c && c.getAttribute('lang') === 'en') hits.push('[aria-label] ' + name(el) + ': ' + a.slice(0, 40));
      });
      return [...new Set(hits)];
    })()`;
    const startAt = async (query, width = 1366, height = 768, touch = false) => {
      await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: touch ? 2 : 1, mobile: touch });
      await touchScreen(touch);
      await call('Page.navigate', { url: pathToFileURL(page).href + query });
      const started = await waitFor(`document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active, .reading-view')`, 60000);
      await sleep(1800);
      return started;
    };
    const underEnglish = async where => { const hits = await evaluate(SLIDE_WORDS_UNDER_EN); check(!hits.length, where + ': slide words inside an English part: ' + hits.slice(0, 4).join(' | ')); };
    // M1: the what-if slide in Dutch draws its own words in Dutch (Baseline, Reset, "by" were English) and says their language
    if (await startAt('?lang=nl#what-if')) {
      for (let i = 0; i < 4; i++) { await press('ArrowRight'); await sleep(500); }
      await sleep(1500);
      const drawn = JSON.parse(await evaluate(`(e => JSON.stringify(e ? { text: e.textContent.replace(/\\s+/g, ' '), labels: [...e.querySelectorAll('[aria-label], [title]')].map(b => (b.getAttribute('aria-label') || '') + ' ' + (b.title || '')).join(' '), reset: (e.querySelector('.wi-reset')?.closest('[lang]') || {}).lang || '' } : null))(document.querySelector('section.scene.is-active .fx-what-if'))`));
      check(drawn && !/\b(by|baseline|reset|less|more)\b/i.test(drawn.text + ' ' + drawn.labels), 'final 231 what-if nl: English words drawn on the slide: ' + (drawn ? (drawn.text + ' ' + drawn.labels).match(/\b(by|baseline|reset|less|more)\b/ig) : 'no what-if'));
      check(drawn && drawn.reset === 'nl', 'final 231 what-if nl: the Reset button does not say lang="nl" (' + (drawn && drawn.reset) + ')');
    } else problems.push('final 231 what-if nl: did not start');
    // M2: main view, talk end, presenter view and its drawers
    if (await startAt('?lang=nl')) {
      await underEnglish('final 231 main view nl');
      await evaluate(`document.body.focus(); 1`); await press('ArrowRight'); await sleep(400);
      const said = await evaluate(`(r => r ? JSON.stringify([r.getAttribute('lang'), [...r.querySelectorAll('[lang=en]')].map(s => s.textContent).join(' '), r.textContent]) : '[]')(document.getElementById('srAnnouncer'))`);
      check(/Slide \d+ of \d+/.test(JSON.parse(said)[1] || '') && !JSON.parse(said)[1].includes(JSON.parse(said)[2].split('. Slide')[0]), 'final 231 announcer nl: "Slide N of M" says lang="en", the slide title does not (' + said + ')');
      await press('p'); await sleep(2500);
      await underEnglish('final 231 presenter view nl');
      check(await evaluate(`document.querySelector('.presenter-main')?.getAttribute('lang') === 'nl' && document.querySelector('.presenter-view')?.getAttribute('lang') === 'en'`), 'final 231 presenter view nl: the view says lang="en" and its slide area the slides\' language');
      await press('g'); await sleep(900);
      await underEnglish('final 231 presenter slides drawer nl');
      await press('Escape'); await sleep(400);
    } else problems.push('final 231 main view nl: did not start');
    if (await startAt('?view=reading&lang=nl')) await underEnglish('final 231 reading view nl');
    else problems.push('final 231 reading view nl: did not start');
    if (await startAt('?lang=nl', 390, 844, true)) {
      await call('Page.reload', {}); await sleep(3000);
      check(await evaluate(`document.getElementById('deck').classList.contains('is-phone-view')`), 'final 231 phone view nl: the phone view did not start');
      await underEnglish('final 231 phone view nl');
    } else problems.push('final 231 phone view nl: did not start');
    await call('Emulation.setTouchEmulationEnabled', { enabled: false });
    await call('Emulation.clearDeviceMetricsOverride');
    });

    await part('assistant232', 13, async () => {
    // ---- Round 232: the AI assistant is a docked panel beside the slide (not over the slide list, the slide or the status bar), Esc closes it and gives the keyboard back,
    //      a selection is its scope, Translate writes data-tr-<code> only (one undo step), the change list has Show and Undo per change; a bottom sheet on a phone
    const { result: { identifier: assistantStub } } = await call('Page.addScriptToEvaluateOnNewDocument', { source: FAKE_ASSISTANT });
    if (!await startEditor(1366, 768, false)) problems.push('assistant232: the editor did not open');
    else if (!await openPanel()) problems.push('assistant232: the AI assistant panel did not open');
    else {
      const panel = await rect('.editor-assistant'), canvas = await rect('.editor-canvas'), list = await rect('.editor-slides'), status = await rect('.editor-statusbar'), view = await evaluate('innerWidth');
      check(panel.right <= view + 1 && panel.left >= canvas.right - 2, `assistant232: at 1366x768 the panel (${Math.round(panel.left)}-${Math.round(panel.right)}) is not beside the slide area (ends ${Math.round(canvas.right)})`);
      check(panel.left >= list.right - 1 && panel.bottom <= status.top + 1, 'assistant232: the panel covers the slide list or the status bar');
      check(canvas.width >= 600, `assistant232: the slide area is ${Math.round(canvas.width)} px wide beside the panel at 1366 (600 or more expected)`);
      check(await evaluate(`(p => p.getAttribute('role') === 'region' && !!document.getElementById(p.getAttribute('aria-labelledby')))(document.querySelector('.editor-assistant'))`), 'assistant232: the panel is not a labelled region');
      check(await evaluate(`document.activeElement === document.querySelector('.editor-assistant textarea')`), 'assistant232: the ask field did not take the keyboard');
      check(await evaluate(`!!document.querySelector('.ai-model-name').textContent && !!document.querySelector('.ai-model-state').textContent && document.querySelector('.ai-model-state').getAttribute('role') === 'status'`), 'assistant232: the model line (name and state) is missing');
      check(await evaluate(`document.querySelectorAll('.ai-chip').length === 3 && /Translate to/.test(document.querySelectorAll('.ai-chip')[2].textContent)`), 'assistant232: the quick-start chips are missing');
      check(await evaluate(`document.querySelector('.ai-scope-select').value === 'slide' && /slide/.test(document.querySelector('.ai-looked').textContent)`), 'assistant232: with nothing selected the scope is not This slide');
      // Wider and Narrower: a click, no drag (a single pointer way to set the width); Home and End on the edge
      const widthBefore = (await rect('.editor-assistant')).width;
      await evaluate(`document.querySelector('.editor-assistant [data-ai="wider"]').click(); 1`); await sleep(300);
      const widthWider = (await rect('.editor-assistant')).width;
      await evaluate(`document.querySelector('.editor-assistant [data-ai="narrower"]').click(); 1`); await sleep(300);
      check(widthWider > widthBefore + 20 && Math.abs((await rect('.editor-assistant')).width - widthBefore) < 2, `assistant232: Wider and Narrower did not change the width (${Math.round(widthBefore)} -> ${Math.round(widthWider)})`);
      // Esc closes and the keyboard leaves the panel
      await press('Escape'); await sleep(400);
      check(await evaluate(`!!document.querySelector('.editor-assistant')?.hidden && !document.querySelector('.editor-assistant').contains(document.activeElement) && document.activeElement !== document.body && !document.querySelector('.editor').classList.contains('has-assistant')`), 'assistant232: Esc did not close the panel and give the keyboard back');
      // a selection becomes the scope; Translate writes only data-tr-de, one Undo takes it back
      await openPanel();
      const heading = await evaluate(`(e => { if (!e) return null; const r = e.getBoundingClientRect(); return [r.x + 24, r.y + r.height / 2]; })(document.querySelector('.editor-stage h1, .editor-stage h2'))`);
      if (heading) {
        await mouse('mousePressed', heading[0], heading[1], { clickCount: 1 }); await mouse('mouseReleased', heading[0], heading[1], { clickCount: 1 }); await sleep(700);
        const before = await evaluate(`(e => [e.textContent.trim(), e.getAttribute('data-tr-de')])(document.querySelector('.editor-stage .is-editor-selected'))`);
        await evaluate(`document.querySelector('.editor-assistant textarea').focus(); 1`);
        const found = await askNow('Translate to German');
        check(found, 'assistant232: Translate to German gave no proposal');
        check(await evaluate(`document.querySelector('.ai-scope-select').value === 'selection' && /Looked at/.test(document.querySelector('.ai-looked').textContent)`), 'assistant232: a selected text is not the scope');
        check(await evaluate(`(t => /Translate (slide|.+ on slide)/.test(t) && !/Translate .*\\(\\d+ texts\\)/.test(t) && !/\\d+ texts in /.test(t) && /\\b1 text in /.test(t))(document.querySelector('.ai-actions').textContent)`), 'assistant232: a selection translated more than its own text (' + await evaluate(`document.querySelector('.ai-actions').textContent`) + ')');
        await evaluate(`document.querySelector('[data-ai="apply"]')?.click(); 1`); await sleep(800);
        const after = await evaluate(`(e => [e.textContent.trim(), e.getAttribute('data-tr-de')])(document.querySelector('.editor-stage .is-editor-selected') || document.querySelector('.editor-stage [data-tr-de]'))`);
        check(after && after[1] && /^de_/i.test(after[1]) && after[0] === before[0], 'assistant232: Translate did not write data-tr-de beside the untouched original (' + JSON.stringify(after) + ')');
        check(await evaluate(`!!document.querySelector('.ai-changes [data-ai-show]') && !!document.querySelector('.ai-changes [data-ai-undo]')`), 'assistant232: the change list has no Show and Undo');
        await viewport(1366, 768);
        const shot = await call('Page.captureScreenshot', { format: 'png' });
        if (process.env.ASSISTANT_SHOTS) writeFileSync(join(process.env.ASSISTANT_SHOTS, 'assistant-changes-1366.png'), Buffer.from(shot.result.data, 'base64'));
        // Show goes to the slide: select another slide first, then Show brings the first one back
        await evaluate(`document.querySelectorAll('.editor-slide-list li')[1]?.click(); 1`); await sleep(500);
        await evaluate(`document.querySelector('.ai-changes [data-ai-show]')?.click(); 1`); await sleep(700);
        check(await evaluate(`/Slide 1 \\/ /.test(document.querySelector('.editor-statusbar').textContent) && !!document.querySelector('.editor-stage .is-editor-selected')`), 'assistant232: Show did not open the slide and select the text');
        // Undo of this one change
        await evaluate(`document.querySelector('.ai-changes [data-ai-undo]')?.click(); 1`); await sleep(700);
        check(await evaluate(`![...document.querySelectorAll('.editor-stage [data-tr-de]')].some(e => /^de_/i.test(e.getAttribute('data-tr-de') || '')) && !!document.querySelector('.ai-changes .ai-undone')`), 'assistant232: Undo of the change left data-tr-de behind');
      } else problems.push('assistant232: no heading to select');
      // Make this shorter: a rewrite, one undo step takes it all back
      await openPanel();
      await evaluate(`document.querySelector('.editor-slide-list li')?.click(); 1`); await sleep(400);
      await evaluate(`document.querySelector('.ai-chip:nth-child(2)')?.click(); 1`);
      check(await waitFor(`!!document.querySelector('.editor-assistant [data-ai="apply"]')`, 12000), 'assistant232: Make this shorter gave no proposal');
      // (round 293: a new proposal no longer unfolds the ask field over its rows on a 768 px window: the keyboard goes to the proposal's heading then; with the field shown it stays in the field. Never the page.)
      check(await evaluate(`(f => f && f.getClientRects().length ? document.activeElement === f : document.activeElement === document.querySelector('.editor-assistant .ai-actions .ai-heading'))(document.querySelector('.editor-assistant textarea'))`), 'assistant232: after a quick-start chip the keyboard is not in the ask field (shown) or on the proposal (field folded): ' + await evaluate(`(e => e ? e.tagName + '.' + e.className + ' composeShown=' + !!document.querySelector('.ai-compose').getClientRects().length : 'none')(document.activeElement)`));
      check(await evaluate(`(i => !!i && i.getBoundingClientRect().width < 40)(document.querySelector('.ai-action-list input[type="checkbox"]'))`), 'assistant232: the tick boxes of the proposal are stretched to the full width');
      check(await evaluate(`!document.querySelector('[data-ai="ask"]').disabled && document.querySelector('[data-ai="stop"]').hidden`), 'assistant232: after the answer Ask is not ready or Stop is still shown');
      await evaluate(`document.querySelector('[data-ai="apply"]')?.focus(); document.querySelector('[data-ai="apply"]')?.click(); 1`); await sleep(800);
      check(await evaluate(`document.activeElement === document.querySelector('.ai-changes .ai-heading')`), 'assistant232: after Apply the keyboard did not go to the list of changes');
      check(await evaluate(`[...document.querySelectorAll('.editor-stage *')].some(e => e.textContent.trim() === 'Short words')`), 'assistant232: Apply did not put the new words on the slide');
      await evaluate(`(b => { b?.focus(); b?.click(); })(document.querySelector('.ai-changes [data-ai-undo]')); 1`); await sleep(700);
      check(await evaluate(`![...document.querySelectorAll('.editor-stage *')].some(e => e.textContent.trim() === 'Short words')`), 'assistant232: Undo of one change left the new words');
      check(await evaluate(`document.activeElement === document.querySelector('.ai-changes .ai-heading') && /one step at a time/.test(document.querySelector('.ai-changes .editor-note').textContent)`), 'assistant232: after Undo the keyboard did not stay in the list, or the note still says Ctrl+Z takes back all');
      // the list follows Ctrl+Z and Redo: the first Ctrl+Z takes back the Undo step (the change is done again), the second takes back Apply
      await evaluate(`document.querySelector('.editor-assistant .ai-changes .ai-heading')?.blur(); document.body.focus(); 1`);
      const ctrlZ = async () => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers: 2, key: 'z', code: 'KeyZ', windowsVirtualKeyCode: 90 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers: 2, key: 'z', code: 'KeyZ', windowsVirtualKeyCode: 90 }); await sleep(900); };
      await ctrlZ();
      check(await evaluate(`!!document.querySelector('.ai-changes [data-ai-undo]') && !document.querySelector('.ai-changes .is-undone')`), 'assistant232: Ctrl+Z of the Undo step left the change listed as undone');
      await ctrlZ();
      check(await evaluate(`!!document.querySelector('.ai-changes .is-undone') && !document.querySelector('.ai-changes [data-ai-undo]')`), 'assistant232: Ctrl+Z of Apply left its changes listed as active');
      await press('Escape'); await sleep(300);
    }
    // Round 233: a timing plan over every slide is ONE undo step that takes every slide's time back, and Redo does it again; a point added in the middle of a list leaves the earlier changes' Undo working
    if (await startEditor(1366, 768, false) && await openPanel()) {
      const times = async () => { const all = []; const count = await evaluate(`document.querySelectorAll('.editor-slide-list li').length`); for (let at = 0; at < count; at++) { await evaluate(`document.querySelectorAll('.editor-slide-list li')[${at}].click(); 1`); await sleep(180); all.push(await evaluate(`document.querySelector('.editor-stage section.scene')?.getAttribute('data-estimate')`)); } return all.join(','); };
      const keyZ = async (modifiers, key, code, vk) => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers, key, code, windowsVirtualKeyCode: vk }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, key, code, windowsVirtualKeyCode: vk }); await sleep(900); };
      const was = await times();
      await evaluate(`(select => { select.value = 'deck'; select.dispatchEvent(new Event('change', { bubbles: true })); })(document.querySelector('.ai-scope-select')); 1`);
      check(await askNow('Plan a 10-minute talk'), 'assistant233: "Plan a 10-minute talk" gave no timing plan');
      check(await evaluate(`/minutes/.test(document.querySelector('.ai-progress').textContent) && !/\\b1 minutes/.test(document.querySelector('.ai-progress').textContent)`), 'assistant233: the plan line does not say the minutes');
      await evaluate(`document.querySelector('[data-ai="apply"]')?.click(); 1`); await sleep(800);
      const planned = await times();
      check(planned !== was && planned.split(',').every(value => Number(value) % 5 === 0), 'assistant233: the plan did not change the times (' + was + ' -> ' + planned + ')');
      await evaluate(`document.activeElement?.blur(); document.body.focus(); 1`);
      await keyZ(2, 'z', 'KeyZ', 90);
      check(await times() === was, 'assistant233: Ctrl+Z did not give every slide its time back (' + was + ' expected, ' + await times() + ')');
      await keyZ(2, 'y', 'KeyY', 89);
      check(await times() === planned, 'assistant233: Redo did not give every slide its planned time again (' + planned + ' expected, ' + await times() + ')');
      await press('Escape'); await sleep(300);
    } else problems.push('assistant233: the editor or the panel did not open for the timing plan');
    if (await startEditor(1366, 768, false) && await openPanel()) {   // a point inserted in the middle of a list: the earlier rewrite is still found by its own Undo
      const count = await evaluate(`document.querySelectorAll('.editor-slide-list li').length`);
      let found = false;
      for (let at = 0; at < count && !found; at++) {   // (a slide with a list of three points where the model's two changes both come)
        await evaluate(`document.querySelectorAll('.editor-slide-list li')[${at}].click(); 1`); await sleep(200);
        if (!await evaluate(`document.querySelectorAll('.editor-stage ul > li').length >= 3`)) continue;
        found = await askNow('Midpoint: add a point after the first point and rewrite the second') && await evaluate(`document.querySelectorAll('.ai-action-list input').length === 2`);
        if (!found) await evaluate(`document.querySelector('.editor-assistant [data-ai="stop"]')?.click(); 1`);
      }
      if (!found) problems.push('assistant233: no slide with a list of three points took the two changes');
      else {
        await evaluate(`document.querySelectorAll('.ai-row.is-extra input:not(:checked)').forEach(box => box.click()); 1`);   // (round 242: a row the request did not name starts unticked; ticked by hand, as a person applies it anyway)
        await evaluate(`document.querySelector('[data-ai="apply"]')?.click(); 1`); await sleep(800);
        check(await evaluate(`/Inserted point/.test(document.querySelector('.editor-stage').textContent) && /Changed second/.test(document.querySelector('.editor-stage').textContent)`), 'assistant233: Apply did not make both changes');
        await evaluate(`[...document.querySelectorAll('.ai-changes li')].find(li => /Inserted point/.test(li.textContent))?.querySelector('[data-ai-undo]')?.click(); 1`); await sleep(700);   // (the point first, then the rewrite: out of order)
        check(await evaluate(`!/Inserted point/.test(document.querySelector('.editor-stage').textContent) && /Changed second/.test(document.querySelector('.editor-stage').textContent)`), 'assistant233: the Undo of the inserted point did not work');
        await evaluate(`[...document.querySelectorAll('.ai-changes li')].find(li => /Changed second/.test(li.textContent))?.querySelector('[data-ai-undo]')?.click(); 1`); await sleep(700);
        check(await evaluate(`!/Changed second/.test(document.querySelector('.editor-stage').textContent) && !/Inserted point/.test(document.querySelector('.editor-stage').textContent)`), 'assistant233: the Undo of the rewrite did not work after the point was inserted and undone');
      }
      await press('Escape'); await sleep(300);
    } else problems.push('assistant233: the editor or the panel did not open for the inserted point');
    // 200% zoom on a 1366x768 laptop is a 683x384 window: the conversation keeps a few lines and the proposal's Apply can be reached
    if (await startEditor(683, 384, false)) {
      if (await openPanel()) {
        const field = await rect('.editor-assistant textarea'), sheet = await rect('.editor-assistant');
        check(field && sheet && field.top >= sheet.top - 1 && field.bottom <= sheet.bottom + 1 && field.bottom <= 385, `assistant233: at 200% zoom the ask field needs scrolling (${field && Math.round(field.top)}-${field && Math.round(field.bottom)} in a panel ${sheet && Math.round(sheet.top)}-${sheet && Math.round(sheet.bottom)})`);
        await evaluate(`document.querySelector('.ai-chip:nth-child(2)')?.click(); 1`);
        check(await waitFor(`!!document.querySelector('.editor-assistant [data-ai="apply"]')`, 12000), 'assistant232: at 200% zoom the proposal did not come');
        const body = await rect('.ai-body');
        check(body && body.height >= 80, `assistant232: at 200% zoom the conversation is ${body && Math.round(body.height)} px tall (80 or more expected)`);
        await evaluate(`document.querySelector('[data-ai="apply"]')?.scrollIntoView({ block: 'nearest' }); 1`); await sleep(300);
        const apply = await rect('[data-ai="apply"]'), box = await rect('.editor-assistant');
        check(apply && box && apply.top >= box.top - 1 && apply.bottom <= box.bottom + 1 && apply.bottom <= 385 && apply.height > 10, `assistant232: at 200% zoom Apply cannot be reached (${apply && Math.round(apply.top)}-${apply && Math.round(apply.bottom)} in a panel ${box && Math.round(box.top)}-${box && Math.round(box.bottom)})`);
        await press('Escape'); await sleep(300);
      } else problems.push('assistant232: the panel did not open at 200% zoom');
    } else problems.push('assistant232: the editor did not open at 683x384');
    // a phone: the panel is a bottom sheet
    if (await startEditor(390, 844, true)) {
      if (await openPanel()) {
        const sheet = await rect('.editor-assistant');
        check(sheet.left <= 1 && sheet.right >= 389 && sheet.bottom <= 845 && sheet.top > 100, `assistant232: on a phone the panel is not a bottom sheet (${Math.round(sheet.left)},${Math.round(sheet.top)} ${Math.round(sheet.width)}x${Math.round(sheet.height)})`);
        const reached = new Set();
        for (let at = 0; at < 50; at++) { await press('Tab'); reached.add(await evaluate(`(e => (e.closest('.editor-assistant, .editor-bar, .editor-statusbar, .editor-form, .editor-canvas') || { className: 'other' }).className.split(' ')[0])(document.activeElement)`)); }
        check(!reached.has('editor-form') && !reached.has('editor-canvas'), 'assistant233: on a phone the keyboard reaches the editor parts under the sheet (' + [...reached].join(', ') + ')');
        await evaluate(`document.querySelector('.editor-assistant textarea').focus(); 1`);
        await press('Escape'); await sleep(300);
        check(await evaluate(`!!document.querySelector('.editor-assistant')?.hidden`), 'assistant232: Esc did not close the sheet on a phone');
        check(await evaluate(`!document.querySelector('[data-ai-inert]') && !document.querySelector('.editor-form').inert`), 'assistant233: the parts under the sheet stay inert after it closed');
      } else problems.push('assistant232: the panel did not open on a phone');
    } else problems.push('assistant232: the editor did not open on a phone');
    await call('Emulation.setTouchEmulationEnabled', { enabled: false });
    await call('Emulation.clearDeviceMetricsOverride');
    await call('Page.removeScriptToEvaluateOnNewDocument', { identifier: assistantStub }).catch(() => {});
    });

    await part('assistant233', 3, async () => {
    const { result: { identifier: assistantStub } } = await call('Page.addScriptToEvaluateOnNewDocument', { source: FAKE_ASSISTANT });
    // Round 233 fixes: Stop says "Stopped."; a rewrite keeps the bold of the words that stay; with a translation on the canvas the assistant writes data-tr-nl, never the original,
    //   and refuses a new slide; Undo of a new slide the person edited since refuses; the conversation takes the keyboard
    if (await startEditor(1366, 768, false) && await openPanel()) {
      check(await evaluate(`document.querySelector('.editor-assistant .ai-body').tabIndex === 0`), 'assistant233: the conversation cannot take the keyboard (tabindex)');
      await evaluate(`(t => { t.value = 'slow answer please'; t.dispatchEvent(new Event('input', { bubbles: true })); document.querySelector('.editor-assistant [data-ai="ask"]').click(); })(document.querySelector('.editor-assistant textarea')); 1`);
      await sleep(700);
      await evaluate(`document.querySelector('.editor-assistant [data-ai="stop"]').click(); 1`); await sleep(500);
      check(await evaluate(`document.querySelector('.editor-assistant .ai-progress').textContent === 'Stopped.'`), 'assistant233: Stop left the status at "' + await evaluate(`document.querySelector('.editor-assistant .ai-progress').textContent`) + '" (Stopped. expected)');
      const kept = await evaluate(`(() => { const box = document.createElement('p'); box.innerHTML = 'Costs <b>rise</b> fast'; ${[sourceOf('aiNodePoint'), sourceOf('aiRangeAt'), sourceOf('aiChangedRange'), sourceOf('aiDropEmptyFormatting'), sourceOf('aiPlaceFormatting'), sourceOf('aiRewriteIn')].join('\n')}
        aiRewriteIn(box, 'Costs rise slowly today'); const one = box.innerHTML; aiRewriteIn(box, 'Prices rise slowly today'); return one + ' | ' + box.innerHTML; })()`);
      check(kept === 'Costs <b>rise</b> slowly today | Prices <b>rise</b> slowly today', 'assistant233: a rewrite did not keep the bold of the words that stay (' + kept + ')');
      const emptied = await evaluate(`(() => { const box = document.createElement('p'); box.innerHTML = 'Costs <b>rise</b> fast'; ${[sourceOf('aiNodePoint'), sourceOf('aiRangeAt'), sourceOf('aiChangedRange'), sourceOf('aiDropEmptyFormatting'), sourceOf('aiPlaceFormatting'), sourceOf('aiRewriteIn')].join('\n')}
        aiRewriteIn(box, 'Costs fast'); return box.innerHTML; })()`);
      check(emptied === 'Costs fast', 'assistant233: deleting a bold word left an empty element (' + emptied + ')');
      // a new slide, edited by hand, is not removed by its Undo
      const slides = await evaluate(`document.querySelectorAll('.editor-slide-list li').length`);
      if (await askNow('Make a new slide about it')) {
        await evaluate(`document.querySelector('[data-ai="apply"]')?.click(); 1`); await sleep(900);
        const grown = await evaluate(`document.querySelectorAll('.editor-slide-list li').length`);
        check(grown > slides, 'assistant233: Apply did not add the new slide');
        await evaluate(`[...document.querySelectorAll('.ai-changes li')].find(li => /Made by the assistant/.test(li.textContent))?.querySelector('[data-ai-show]')?.click(); 1`); await sleep(800);   // (Show opens the new slide)
        const title = await evaluate(`(e => { if (!e) return null; e.scrollIntoView({ block: 'center', behavior: 'instant' }); const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })(document.querySelector('.editor-stage h1, .editor-stage h2'))`);
        if (title) {
          await mouse('mousePressed', title[0], title[1], { clickCount: 2 }); await mouse('mouseReleased', title[0], title[1], { clickCount: 2 }); await sleep(400);
          await press('End'); await call('Input.insertText', { text: ' by hand' }); await sleep(300);
          await evaluate(`document.activeElement?.blur(); 1`); await sleep(700);
          check(await evaluate(`/by hand/.test(document.querySelector('.editor-stage').textContent)`), 'assistant233: typing on the new slide did not work');
          await evaluate(`[...document.querySelectorAll('.ai-changes li')].find(li => /Made by the assistant/.test(li.textContent))?.querySelector('[data-ai-undo]')?.click(); 1`); await sleep(700);
          check(await evaluate(`document.querySelectorAll('.editor-slide-list li').length`) === grown, 'assistant233: Undo removed a new slide the person had edited since');
          check(await evaluate(`/changed in the meantime/.test(document.querySelector('.toast:last-of-type')?.textContent || document.body.textContent)`), 'assistant233: Undo of the edited new slide did not say why it refused');
        } else problems.push('assistant233: the new slide has no heading to edit');
      } else problems.push('assistant233: "Make a new slide" gave no proposal');
      await press('Escape'); await sleep(300);
    } else problems.push('assistant233: the editor or the panel did not open for the Stop and bold checks');
    if (await startEditor(1366, 768, false)) {
      await evaluate(`document.querySelector('.editor-slide-list li')?.click(); 1`); await sleep(400);
      await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers: 2, key: 'k', code: 'KeyK', windowsVirtualKeyCode: 75 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers: 2, key: 'k', code: 'KeyK', windowsVirtualKeyCode: 75 }); await sleep(500);
      await call('Input.insertText', { text: 'Show the next language of the slides' }); await sleep(500); await press('Enter'); await sleep(1200);
      const original = 'HTML presentation creator&nbsp;· demo';   // (data-tr-orig holds the original as HTML; round 247 put a no-break space before the dot)
      if (await evaluate(`!!document.querySelector('.editor-stage [data-tr-orig]')`) && await openPanel()) {
        await evaluate(`document.querySelector('.ai-chip:nth-child(2)')?.click(); 1`);
        check(await waitFor(`!!document.querySelector('.editor-assistant [data-ai="apply"]')`, 12000), 'assistant233: with a translation shown, Make this shorter gave no proposal');
        await evaluate(`document.querySelector('[data-ai="apply"]')?.click(); 1`); await sleep(900);
        const shown = await evaluate(`JSON.stringify([...document.querySelectorAll('.editor-stage [data-tr-orig]')].filter(e => e.textContent.trim() === 'Short words').map(e => e.getAttribute('data-tr-orig')))`);
        check(JSON.parse(shown).length === 1 && JSON.parse(shown)[0] === original, 'assistant233: with a translation shown, the rewrite did not go into the translation beside the untouched original (' + shown + ')');
        await evaluate(`document.querySelector('.ai-changes [data-ai-undo]')?.click(); 1`); await sleep(700);
        check(await evaluate(`![...document.querySelectorAll('.editor-stage *')].some(e => e.textContent.trim() === 'Short words')`), 'assistant233: Undo of a rewrite in the translation left the new words');
        await evaluate(`(t => { t.value = 'Add a new slide about costs'; t.dispatchEvent(new Event('input', { bubbles: true })); document.querySelector('.editor-assistant [data-ai="ask"]').click(); })(document.querySelector('.editor-assistant textarea')); 1`);
        await sleep(1500);
        check(await evaluate(`/switch the canvas/.test(document.querySelector('.editor-assistant .ai-progress').textContent)`), 'assistant233: a new slide while a translation is shown was not refused with the reason (' + await evaluate(`document.querySelector('.editor-assistant .ai-progress').textContent`) + ')');
        await press('Escape'); await sleep(300);
      } else problems.push('assistant233: the canvas did not show a translation, or the panel did not open');
    } else problems.push('assistant233: the editor did not open for the translation checks');
    await call('Emulation.clearDeviceMetricsOverride');
    await call('Page.removeScriptToEvaluateOnNewDocument', { identifier: assistantStub }).catch(() => {});
    });

    await part('local232', 13, async () => {
    // ---- Round 232 local AI model: AI > On-device AI offers the local model beside Chrome's own; with no files kept it says "Not set up" and what to pick, and Chrome's model stays the choice until the person picks
    const self = ((await call('Target.getTargetInfo')).result || {}).targetInfo || {};
    for (const t of (await send('Target.getTargets')).result.targetInfos) if (t.type === 'page' && t.targetId !== self.targetId && /Presentation\.html\?/.test(t.url)) await send('Target.closeTarget', { targetId: t.targetId }).catch(() => {});   // (an earlier part may leave an audience or extra window open: the editor rightly will not open while one is)
    await leavePage(); await sleep(200);
    await evaluate(`try { localStorage.removeItem('deck-local-ai.provider'); indexedDB.deleteDatabase('deck-local-ai'); } catch (e) {} 1`);
    if (!await openDeck({ call, waitFor }, page)) { problems.push('local 232: the presentation did not start'); return; }
    await evaluate(`localStorage.clear(); sessionStorage.clear(); addEventListener('pagehide', () => { try { sessionStorage.clear(); localStorage.clear(); } catch (e) {} }); 1`);   // (a part before may have presented in this tab, and a reloaded presenting window opens its presenter view again on purpose)
    if (!await openDeck({ call, waitFor }, page)) { problems.push('local 232: the presentation did not start again'); return; }
    await sleep(1200);
    let editorOpen = false;
    for (let attempt = 0; attempt < 3 && !editorOpen; attempt++) {   // (an earlier part may leave a dialog or the focus elsewhere: Escape, then E again)
      if (attempt) { await press('Escape'); await sleep(400); }
      await evaluate(`document.body.focus(); 1`); await press('e');
      editorOpen = await waitFor(`!!document.querySelector('#editorMenu-ai')`, 10000);
    }
    if (!editorOpen) {
      await evaluate(`window.__k = []; addEventListener('keydown', e => window.__k.push('win:' + e.key + ':' + e.defaultPrevented), false); document.addEventListener('keydown', e => window.__k.push('cap:' + e.key + ':' + (e.target && e.target.nodeName)), true); 1`);
      await press('e'); await sleep(500);
      problems.push('DIAG ' + await evaluate(`JSON.stringify({ k: window.__k, toast: [...document.querySelectorAll('.toast, [class*=toast]')].map(t => t.className + '=' + t.textContent.slice(0, 80)).slice(0, 3), deck: document.querySelector('#deck').className, html: document.documentElement.className, attrs: [...document.querySelector('#deck').attributes].map(a => a.name).join(' ') })`));
    }
    if (!editorOpen) { problems.push('local 232: the editor did not open: ' + await evaluate(`JSON.stringify({ dialogs: [...document.querySelectorAll('dialog[open], [role=dialog]')].filter(d => d.getClientRects().length).map(d => d.className).slice(0, 3), presenter: !!document.querySelector('.presenter-view:not([hidden])'), active: document.activeElement && document.activeElement.className, url: location.href, body: document.body.className.slice(0, 200), editor: !!document.querySelector('.editor-menubar'), menus: [...document.querySelectorAll('.editor-menubar [id^=editorMenu-]')].map(m => m.id).join(' '), focus: document.hasFocus(), visible: document.visibilityState, scenes: document.querySelectorAll('#stage > section.scene').length })`) + ' errors: ' + errors.slice(-3).join(' | ')); return; }
    await sleep(500);
    await evaluate(`document.querySelector('#editorMenu-ai').click(); 1`); await sleep(300);
    await evaluate(`(b => b && b.click())(document.querySelector('.editor-menubar-menu [data-command="ai-status"]'))`); await sleep(700);
    const facts = () => evaluate(`(box => box ? JSON.stringify({ radios: [...box.querySelectorAll('input[name="ai-provider"]')].map(r => [r.value, r.checked]), rows: [...box.querySelectorAll('.ai-model-facts dd')].map(d => d.textContent), files: !!box.querySelector('[data-ai-local-files]'), filesShown: !!box.querySelector('.ai-local-set') && !box.querySelector('.ai-local-set').hidden, text: box.innerText }) : '')(document.querySelector('.ai-provider'))`);
    const first = JSON.parse(await facts() || '{}');
    check(first.radios && first.radios.length === 2 && first.radios[0][1] && !first.radios[1][1], 'local 232: the window should offer Chrome built-in (chosen) and the local model: ' + JSON.stringify(first.radios));
    check(first.files && !first.filesShown, 'local 232: the file picker should stay hidden while Chrome built-in is chosen');
    await evaluate(`(r => r.click())(document.querySelector('input[name="ai-provider"][value="local"]'))`); await sleep(600);
    await waitFor(`(box => !!box && !!box.querySelector('.ai-local-set') && !box.querySelector('.ai-local-set').hidden && /runtime pack/i.test(box.innerText))(document.querySelector('.ai-provider'))`, 20000);   // (r266 T1: with 18 browsers starting together the window draws its file lines later than 0.6 s; the check below is unchanged)
    const second = JSON.parse(await facts() || '{}');
    check(second.radios && second.radios[1][1] && second.rows && second.rows.length === 3 && second.rows[2] === 'Not set up', 'local 232: with no files the local model should be chosen and say "Not set up" (no "Model from" row since round 242): ' + JSON.stringify(second));
    check(second.filesShown && /runtime pack/i.test(second.text) && /\.gguf/.test(second.text), 'local 232: the window should say to pick the runtime pack and a .gguf file');
    check(await evaluate(`(box => !!box.querySelector('dl.ai-model-facts') && !box.querySelector('dl [aria-live], dl progress, dl p') && !box.querySelector('dl').hasAttribute('aria-live') && box.querySelector('.ai-model-live').getAttribute('role') === 'status' && box.querySelector('.ai-model-live').textContent === 'Not set up')(document.querySelector('.ai-provider'))`), 'local 232: the facts list must not be live (one status line says the state) and hold no progress or paragraph');
    check(await evaluate(`[...document.querySelectorAll('.ai-provider .ai-choice input')].every(i => i.getBoundingClientRect().width < 40)`), 'local 232: the radios and the CPU-only checkbox must not stretch');
    await press('Escape'); await sleep(300);
    await evaluate(`document.querySelector('#editorMenu-ai').click(); 1`); await sleep(400);
    check(await evaluate(`!!document.querySelector('.editor-menubar-menu [data-command="ai-assistant"]')`), 'local 232: with the local model chosen and not set up, AI > AI assistant must stay in the menu');
    await press('Escape'); await sleep(200);
    await evaluate(`document.querySelector('#editorMenu-ai').click(); 1`); await sleep(300);
    await evaluate(`(b => b && b.click())(document.querySelector('.editor-menubar-menu [data-command="ai-status"]'))`); await sleep(600);
    await evaluate(`(r => r.click())(document.querySelector('input[name="ai-provider"][value="builtin"]'))`); await sleep(400);
    const third = JSON.parse(await facts() || '{}');
    check(third.rows && third.rows[0] === 'Gemini Nano (Chrome)', 'local 232: Chrome built-in should name Gemini Nano (Chrome): ' + JSON.stringify(third.rows));
    await press('Escape'); await sleep(300);
    });

    await part('layout233', 4, async () => {
    // ---- Round 233: the chapter bar's ticks have a 24 px square of their own (2.5.8); at 683x384 (1366x768 at 200% zoom) the editor's top and status bars fit the width (1.4.10); a section heading's button is 24 px high
    const self = ((await call('Target.getTargetInfo')).result || {}).targetInfo || {};
    for (const t of (await send('Target.getTargets')).result.targetInfos) if (t.type === 'page' && t.targetId !== self.targetId && /Presentation\.html\?/.test(t.url)) await send('Target.closeTarget', { targetId: t.targetId }).catch(() => {});
    await leavePage(); await sleep(200);
    if (!await openDeck({ call, waitFor }, page)) { problems.push('layout 233: the presentation did not start'); return; }
    await evaluate(`localStorage.clear(); sessionStorage.clear(); 1`);
    if (!await openDeck({ call, waitFor }, page)) { problems.push('layout 233: the presentation did not start again'); return; }
    await sleep(1200);
    await mouse('mouseMoved', 683, 740, { button: 'none' }); await sleep(900);
    const ticks = await evaluate(`(bar => !bar ? null : { dense: bar.classList.contains('is-dense'), small: [...bar.querySelectorAll('button')].filter(b => b.getClientRects().length).filter(b => { const s = getComputedStyle(b, '::after'); return parseFloat(s.width) < 24 || parseFloat(s.height) < 24; }).length })(document.querySelector('.controls .chapter-bar'))`);
    check(ticks && ticks.small === 0, 'layout 233: the chapter bar ticks have no 24 px hit area ' + JSON.stringify(ticks));
    await call('Emulation.setDeviceMetricsOverride', { width: 683, height: 384, deviceScaleFactor: 1, mobile: false, screenWidth: 683, screenHeight: 384 }); await sleep(600);
    let editorOpen = false;
    for (let attempt = 0; attempt < 3 && !editorOpen; attempt++) {
      if (attempt) { await press('Escape'); await sleep(400); }
      await evaluate(`document.body.focus(); 1`); await press('e');
      editorOpen = await waitFor(`!!document.querySelector('.editor-statusbar')`, 8000);
    }
    if (!editorOpen) { problems.push('layout 233: the editor did not open at 683x384'); await call('Emulation.clearDeviceMetricsOverride'); return; }
    await sleep(1200);
    await evaluate(`document.querySelector('[class*=welcome] [aria-label*=lose]')?.click(); document.querySelector('.coach-hide')?.click(); 1`); await sleep(600);
    const fit = await evaluate(`(() => { const vw = innerWidth, out = [...document.querySelectorAll('.editor-bar *, .editor-statusbar *')].filter(e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden').filter(e => { const r = e.getBoundingClientRect(); return r.right > vw + 0.5 || r.left < -0.5; }).map(e => (e.className.baseVal === undefined ? e.className : e.tagName) + ' ' + Math.round(e.getBoundingClientRect().left) + '-' + Math.round(e.getBoundingClientRect().right)).slice(0, 5);
      const box = s => { const e = document.querySelector(s); return e && e.scrollWidth > e.clientWidth + 1 ? s + ' ' + e.scrollWidth + '>' + e.clientWidth : ''; };
      return { out, scrolls: [box('.editor-bar'), box('.editor-statusbar')].filter(Boolean), page: document.documentElement.scrollWidth > vw }; })()`);
    check(!fit.out.length && !fit.scrolls.length && !fit.page, 'layout 233: at 683x384 the editor runs past the screen edge ' + JSON.stringify(fit));
    await call('Emulation.clearDeviceMetricsOverride'); await sleep(900);
    const toggles = await evaluate(`[...document.querySelectorAll('.editor-panel .editor-section-toggle')].filter(b => b.getClientRects().length).map(b => Math.round(b.getBoundingClientRect().height * 10) / 10)`);
    check(toggles.length > 0 && toggles.every(h => h >= 24), 'layout 233: a section heading button is under 24 px high ' + JSON.stringify(toggles.slice(0, 6)));
    });

    await part('goto234', 7, async () => {
    // ---- Round 234 Settings: Ctrl+K "Go to…" (slides and settings in one box, keyboard and touch), the settings search's chosen result, folds kept, the time table's slide headings, the tall screen
    const self = ((await call('Target.getTargetInfo')).result || {}).targetInfo || {};
    for (const t of (await send('Target.getTargets')).result.targetInfos) if (t.type === 'page' && t.targetId !== self.targetId && /Presentation\.html\?/.test(t.url)) await send('Target.closeTarget', { targetId: t.targetId });
    await call('Emulation.clearDeviceMetricsOverride'); await call('Emulation.setTouchEmulationEnabled', { enabled: false });
    await leavePage(); await sleep(200);
    if (!await openDeck({ call, waitFor }, page)) { problems.push('goto 234: the presentation did not start'); return; }
    await evaluate(`localStorage.clear(); sessionStorage.clear(); 1`);
    if (!await openDeck({ call, waitFor }, page)) { problems.push('goto 234: the presentation did not start again'); return; }
    await sleep(1200);
    const ctrl = async (k, code, vk) => { for (const type of ['rawKeyDown', 'keyUp']) await call('Input.dispatchKeyEvent', { type, key: k, code, windowsVirtualKeyCode: vk, modifiers: 2 }); await sleep(250); };
    const typeWords = async text => { await call('Input.insertText', { text }); await sleep(350); };
    const box = () => evaluate(`(b => !b ? null : { open: !b.hidden, dialog: b.querySelector('[role=dialog]')?.getAttribute('aria-modal'), combo: (i => i && { role: i.getAttribute('role'), expanded: i.getAttribute('aria-expanded'), controls: i.getAttribute('aria-controls'), focused: document.activeElement === i, active: i.getAttribute('aria-activedescendant'), activeExists: !!document.getElementById(i.getAttribute('aria-activedescendant') || 'none') })(b.querySelector('input')), options: [...b.querySelectorAll('[role=option]')].map(o => ({ text: o.textContent, kind: o.closest('[role=group]')?.getAttribute('aria-labelledby'), selected: o.getAttribute('aria-selected'), lang: o.querySelector('.goto-name')?.lang })), listbox: !!b.querySelector('[role=listbox]') })(document.querySelector('.goto-box'))`);
    await evaluate(`document.body.focus(); 1`);
    await ctrl('k', 'KeyK', 75);
    let found = await box();
    check(found && found.open && found.dialog === 'true' && found.listbox && found.combo.role === 'combobox' && found.combo.expanded === 'true' && found.combo.controls === 'gotoList' && found.combo.focused && found.combo.activeExists, 'goto 234: Ctrl+K does not open a modal dialog with a combobox over a listbox and the keyboard in the field ' + JSON.stringify(found));
    await typeWords('numbers');
    found = await box();
    check(found && found.options.length > 0 && /numbers/i.test(found.options[0].text) && found.options[0].selected === 'true' && found.options[0].lang, 'goto 234: "numbers" does not find the slide first, marked, with its language ' + JSON.stringify(found && found.options.slice(0, 2)));
    await press('Enter'); await sleep(900);
    const shown = await evaluate(`({ box: document.querySelector('.goto-box').hidden, counter: document.getElementById('slideCounter').textContent, name: document.querySelector('section.scene.is-active')?.dataset.name })`);
    check(shown.box && /^5 \//.test(shown.counter), 'goto 234: Enter on "The numbers" does not go to slide 5 and close the box ' + JSON.stringify(shown));
    await ctrl('k', 'KeyK', 75); await typeWords('theme');
    found = await box();
    check(found && found.options.some(o => /Theme and colours/.test(o.text) && /S$/.test(o.text)), 'goto 234: "theme" does not list the Theme card with its key ' + JSON.stringify(found && found.options.slice(0, 3)));
    await press('Enter'); await sleep(1000);
    const opened = await evaluate(`({ box: document.querySelector('.goto-box').hidden, settings: !document.getElementById('settingsPanel').hidden, in: !!document.activeElement.closest('#settingsPanel'), page: document.querySelector('#settingsNav [aria-selected="true"]')?.dataset.page })`);
    check(opened.box && opened.settings && opened.in && opened.page === 'look', 'goto 234: a setting result does not open Settings at its card ' + JSON.stringify(opened));
    await press('Escape'); await sleep(500);
    await evaluate(`document.getElementById('btnPen').focus(); 1`);
    await ctrl('k', 'KeyK', 75); await press('Escape'); await sleep(400);
    check(await evaluate(`document.activeElement.id === 'btnPen' && document.querySelector('.goto-box').hidden`), 'goto 234: Esc does not return the keyboard to the button that had it');
    await ctrl('k', 'KeyK', 75); await ctrl('k', 'KeyK', 75);
    check(await evaluate(`document.querySelector('.goto-box').hidden`), 'goto 234: Ctrl+K again does not close the box');
    // Settings search: the chosen result alone has the ring and the Enter key; a fold a search opened closes again; a fold left open stays
    await evaluate(`document.body.focus(); 1`); await press('s'); await sleep(900);
    await evaluate(`document.getElementById('timesFold').open = true; 1`); await sleep(300);
    await typeWords('theme'); await press('ArrowDown'); await sleep(300);
    const ring = await evaluate(`(() => { const on = [...document.querySelectorAll('#settingsSections .is-active-result')], hit = [...document.querySelectorAll('#settingsSections .is-hit:not(.is-active-result)')]; const s = e => getComputedStyle(e).boxShadow; return { active: on.length, activeRing: on[0] && s(on[0]) !== 'none', key: on[0] && getComputedStyle(on[0], '::after').content !== 'none', hitRings: hit.filter(e => s(e) !== 'none').length, hits: hit.length }; })()`);
    check(ring.active === 1 && ring.activeRing && ring.key && ring.hitRings === 0 && ring.hits > 0, 'goto 234: the settings search does not tell the chosen result from the rows that only match ' + JSON.stringify(ring));
    await press('Escape'); await sleep(400);
    check(await evaluate(`document.getElementById('timesFold').open`), 'goto 234: a fold left open lost its state after a search');
    await evaluate(`document.getElementById('timesFold').open = false; 1`); await sleep(200);
    await typeWords('seconds'); await press('Escape'); await sleep(400);
    check(await evaluate(`!document.getElementById('timesFold').open && ![...document.querySelectorAll('#settingsSections details')].some(d => d.open)`), 'goto 234: a search left a fold open after it was cleared');
    // The time table: the slide's own heading, the chapter once above its slides
    await evaluate(`document.getElementById('timesFold').open = true; 1`); await sleep(500);
    const table = await evaluate(`({ titles: [...document.querySelectorAll('#estimateInputs tr:not(.estimate-group) td:nth-child(2)')].slice(0, 3).map(td => td.textContent), groups: [...document.querySelectorAll('#estimateInputs .estimate-group:not([hidden])')].map(tr => tr.textContent), label: document.getElementById('estimateTitle0')?.textContent })`);
    check(table.titles.length === 3 && new Set(table.titles).size === 3 && table.groups.length > 0 && !table.titles.includes(table.groups[0]), 'goto 234: the time table does not show each slide\'s own heading under its chapter ' + JSON.stringify(table));
    await press('Escape'); await sleep(400);
    // A tall screen: the card is 88% of the window high
    await viewport(1920, 1080); await sleep(700);
    await press('s'); await sleep(900);
    const tall = await evaluate(`document.querySelector('.settings-card').getBoundingClientRect().height / innerHeight`);
    check(tall > 0.84 && tall < 0.92, 'goto 234: at 1920x1080 the Settings card is not about 88% of the window high: ' + tall);
    await press('Escape'); await sleep(400);
    // Touch: the box opens (a keyboard on a touch screen), a tap on a result goes, a tap on the dim part closes
    await call('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
    await call('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 }); await sleep(800);
    await evaluate(`document.body.focus(); 1`);
    await ctrl('k', 'KeyK', 75); await typeWords('layouts');
    const phone = await evaluate(`(r => ({ open: !document.querySelector('.goto-box').hidden, inside: r && r.left >= 0 && r.right <= innerWidth && r.height >= 44, n: document.querySelectorAll('.goto-option').length, tap: r && [r.x + r.width / 2, r.y + r.height / 2] }))(document.querySelector('.goto-option')?.getBoundingClientRect())`);
    check(phone.open && phone.inside && phone.n > 0, 'goto 234: on a phone the box or its first result does not fit the screen ' + JSON.stringify(phone));
    if (phone.tap) { for (const type of ['touchStart', 'touchEnd']) await call('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchStart' ? [{ x: phone.tap[0], y: phone.tap[1] }] : [] }); await sleep(900); }
    const tapped = await evaluate(`({ box: document.querySelector('.goto-box').hidden, counter: document.getElementById('slideCounter').textContent })`);
    check(tapped.box && /^4 \//.test(tapped.counter), 'goto 234: a tap on a result does not go to the slide ' + JSON.stringify(tapped));
    await call('Emulation.clearDeviceMetricsOverride'); await call('Emulation.setTouchEmulationEnabled', { enabled: false }); await sleep(600);
    });
    await part('viewer234', 1, async () => {
    // ---- Round 234 viewer: the keys sheet is modal and gives the keyboard back; no key hint over it; the slide list as a grid (filter, arrow keys, type-ahead); a touch screen shows gesture chips; a phone's progress bar is one slider
    const load = async (width, height, extra = {}, touch = false) => {
      await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: touch, ...extra });
      await touchScreen(touch);
      const ok = await freshPage(pathToFileURL(page).href + '?viewer=1');   // (a fresh page: the part before may have left its editor or presenter view, which the tab keeps for the file's next visit)
      await sleep(1500); await evaluate(`try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} document.body.focus(); 1`);
      return ok;
    };
    if (!await load(1366, 768)) { problems.push('viewer 234: the page did not load'); return; }
    await evaluate(`document.querySelector('#btnPen, #btnSettings')?.focus(); 1`);
    const opener = await evaluate(`document.activeElement && document.activeElement.id`);
    await press('?'); await sleep(500);
    check(await evaluate(`document.querySelector('.viewer-keys').getAttribute('aria-modal') === 'true'`), 'viewer 234: the keys sheet has no aria-modal');
    check(await evaluate(`!!document.querySelector('.viewer-keys:not([hidden])') && !document.querySelector('.viewer-keys .gesture-chip')`), 'viewer 234: the keys sheet shows no keyboard keys on a desktop');
    await press('Escape'); await sleep(400);
    check(await evaluate(`document.activeElement && document.activeElement.id`) === opener && !!opener, 'viewer 234: Esc on the keys sheet did not return the keyboard to ' + opener + ' (' + await evaluate(`document.activeElement && (document.activeElement.id || document.activeElement.tagName)`) + ')');
    // the slide list as a grid
    await evaluate(`document.querySelector('#slideCounter').click(); 1`); await sleep(500);
    check(await evaluate(`!!document.querySelector('.slide-jump .slide-jump-mode') && !document.querySelector('.slide-jump:not(.viewer-keys)').classList.contains('is-grid')`), 'viewer 234: the slide list has no grid switch');
    const names = await evaluate(`[...document.querySelectorAll('.slide-jump:not(.viewer-keys) ol button span:first-of-type')].map(s => s.textContent)`);
    const letter = names.map(n => n[0].toLowerCase()).find((c, i, all) => /[a-z]/.test(c) && all.indexOf(c) === i && names.findIndex(n => n[0].toLowerCase() === c) !== 0 && names.filter(n => n[0].toLowerCase() === c).length >= 1);
    await press(letter); await sleep(200);
    check(await evaluate(`document.activeElement.querySelector('span').textContent.toLowerCase().startsWith(${JSON.stringify(letter)})`), 'viewer 234: typing ' + letter + ' in the list did not go to a title starting with it');
    await evaluate(`document.querySelector('.slide-jump-mode').click(); 1`); await sleep(900);
    const grid = await evaluate(`(l => ({ on: l.classList.contains('is-grid'), pictures: l.querySelectorAll('.slide-jump-picture').length, headers: l.querySelectorAll('.slide-jump-chapter').length, cols: new Set([...l.querySelectorAll('ol > li > button')].map(b => Math.round(b.getBoundingClientRect().left))).size, filter: !!l.querySelector('.slide-jump-filter'), current: (c => { if (!c) return false; const r = c.getBoundingClientRect(), o = l.getBoundingClientRect(); return r.top >= o.top - 1 && r.bottom <= o.bottom + 1; })(l.querySelector('[aria-current]')) }))(document.querySelector('.slide-jump:not(.viewer-keys)'))`);
    check(grid.on && grid.pictures > 0 && grid.headers > 0 && grid.cols >= 3 && grid.filter && grid.current, 'viewer 234: the grid is not drawn as expected ' + JSON.stringify(grid));
    // arrow keys by rows
    await evaluate(`document.querySelector('.slide-jump:not(.viewer-keys) [aria-current]').focus(); 1`);
    const before = await evaluate(`document.activeElement.getBoundingClientRect().top`);
    await press('ArrowRight'); await sleep(150);
    const sameRow = await evaluate(`Math.abs(document.activeElement.getBoundingClientRect().top - ${before}) < 6 || document.activeElement.getBoundingClientRect().top > ${before}`);
    await press('ArrowDown'); await sleep(150);
    const down = await evaluate(`document.activeElement.getBoundingClientRect().top`);
    check(sameRow && down > before, 'viewer 234: the arrow keys do not move through the grid by rows ' + before + ' ' + down);
    // typing filters
    await press(names[names.length - 1].trim()[0].toLowerCase()); await sleep(300);
    const filtered = await evaluate(`(l => ({ value: l.querySelector('.slide-jump-filter').value, shown: l.querySelectorAll('ol > li:not([hidden]) > button').length, all: l.querySelectorAll('ol > li > button').length, focus: document.activeElement.className }))(document.querySelector('.slide-jump:not(.viewer-keys)'))`);
    check(filtered.value.length === 1 && filtered.shown >= 1 && filtered.shown < filtered.all && filtered.focus.includes('slide-jump-filter'), 'viewer 234: typing in the grid does not filter ' + JSON.stringify(filtered));
    await press('Escape'); await sleep(300);
    check(await evaluate(`document.querySelectorAll('.slide-jump:not(.viewer-keys) ol > li[hidden]').length === 0 && !document.querySelector('.slide-jump:not(.viewer-keys)').hidden`), 'viewer 234: Esc in the filter did not clear it');
    await press('Escape'); await sleep(300);
    // the key hint never shows over the open keys sheet
    // a touch screen: gesture chips, and the phone's progress bar is one slider
    if (!await load(390, 844, {}, true)) { problems.push('viewer 234: the phone page did not load'); return; }
    await sleep(800);
    const slider = await evaluate(`(bar => ({ role: bar.getAttribute('role'), tab: bar.tabIndex, h: Math.round(bar.getBoundingClientRect().height), now: bar.getAttribute('aria-valuenow'), text: bar.getAttribute('aria-valuetext'), inert: [...bar.children].filter(c => c.tagName === 'LI').every(c => c.inert), tabbable: [...bar.querySelectorAll('button')].filter(b => !b.closest('[inert]')).length }))(document.getElementById('chapterBar'))`);
    check(slider.role === 'slider' && slider.tab === 0 && slider.h >= 44 && slider.now === '1' && !!slider.text && slider.inert && slider.tabbable === 0, 'viewer 234: a phone progress bar is not one 44 px slider ' + JSON.stringify(slider));
    await evaluate(`document.getElementById('chapterBar').focus(); 1`); await press('ArrowRight'); await sleep(900);
    check(await evaluate(`document.getElementById('chapterBar').getAttribute('aria-valuenow')`) === '2', 'viewer 234: ArrowRight on the phone slider did not go to slide 2');
    await evaluate(`document.activeElement.blur(); document.body.focus(); 1`);
    await press('?'); await sleep(700);
    const touchKeys = await evaluate(`(k => k ? ({ chips: k.querySelectorAll('.gesture-chip').length, caps: k.querySelectorAll('kbd').length, wide: Math.round(k.getBoundingClientRect().width), vw: innerWidth }) : null)(document.querySelector('.viewer-keys:not([hidden])'))`);
    check(touchKeys && touchKeys.chips === 0 && touchKeys.caps > 0 && touchKeys.wide >= touchKeys.vw - 2, 'viewer 234: the ? key on a touch screen shows no keycaps, or the sheet is not full width ' + JSON.stringify(touchKeys));
    await press('Escape'); await sleep(300);
    await evaluate(`document.getElementById('btnPhoneMore').click(); 1`); await sleep(400);
    await evaluate(`document.querySelector('.phone-menu [data-do="gestures"]').click(); 1`); await sleep(600);
    const gestureKeys = await evaluate(`(k => k ? ({ chips: k.querySelectorAll('.gesture-chip').length, caps: k.querySelectorAll('kbd').length, wide: Math.round(k.getBoundingClientRect().width), vw: innerWidth }) : null)(document.querySelector('.viewer-keys:not([hidden])'))`);
    check(gestureKeys && gestureKeys.chips >= 4 && gestureKeys.caps === 0 && gestureKeys.wide >= gestureKeys.vw - 2, 'viewer 234: the Gestures item of the phone menu shows no gesture chips or is not full width ' + JSON.stringify(gestureKeys));
    await press('Escape'); await sleep(300);
    check(await evaluate(`document.activeElement === document.getElementById('btnPhoneMore')`), 'viewer 234: closing the Gestures sheet does not give the focus back to the ⋯ button');
    await call('Emulation.setTouchEmulationEnabled', { enabled: false }); await call('Emulation.clearDeviceMetricsOverride');
    });

    await part('skill235', 6, async () => {
    // ---- Round 235: Help › Use with an AI assistant…: a modal window with five tabs (arrow keys), a command and Copy per tab, a first prompt that names the file,
    //      Save the skill (.zip) downloads one folder that Python's zipfile reads, Esc gives the keyboard back; nothing runs out of the window at 1366x768 and 390x844
    const overflow = () => evaluate(`(b => b ? ({ box: b.scrollWidth - b.clientWidth, card: (c => Math.round(c.right - innerWidth))(b.closest('.editor-dialog-card').getBoundingClientRect()), wide: [...b.querySelectorAll('code, p, button, li')].filter(e => e.getBoundingClientRect().right > innerWidth + 1).length }) : null)(document.querySelector('.skill-box'))`);
    if (!await startEditor(1366, 768)) { problems.push('skill 235: the editor did not open'); return; }
    await evaluate(`document.querySelector('.editor-menubar [data-menu-id="help"]').click(); 1`); await sleep(400);
    check(await evaluate(`!!document.querySelector('[data-command="ai-skill"]')`), 'skill 235: the Help menu has no Use with an AI assistant…');
    await evaluate(`document.querySelector('[data-command="ai-skill"]').click(); 1`);
    if (!await waitFor(`!!document.querySelector('.skill-box')`, 5000)) { problems.push('skill 235: the window did not open'); return; }
    await sleep(500);
    const shape = await evaluate(`(d => ({ modal: d.getAttribute('aria-modal') || (d.matches(':modal') ? 'true' : ''), role: d.getAttribute('role') || d.tagName, named: (id => !!id && !!document.getElementById(id) && document.getElementById(id).textContent)(d.getAttribute('aria-labelledby')),
      tabs: [...d.querySelectorAll('[role="tab"]')].map(t => t.textContent), selected: d.querySelectorAll('[role="tab"][aria-selected="true"]').length, panel: (p => p && p.getAttribute('aria-labelledby'))(d.querySelector('[role="tabpanel"]')),
      unnamed: [...d.querySelectorAll('.skill-box button')].filter(b => !(b.getAttribute('aria-label') || b.textContent.trim())).length, focusIn: d.contains(document.activeElement),
      prompt: d.querySelector('.skill-command.is-prompt p').textContent }))(document.querySelector('.editor-dialog'))`);
    check((shape.modal === 'true' || shape.role === 'DIALOG' || shape.role === 'dialog') && shape.named === 'Use with an AI assistant', 'skill 235: the window is not a named modal dialog ' + JSON.stringify(shape));
    check(shape.tabs.join('|') === 'Claude app|Claude Code|Codex|Gemini CLI|Antigravity' && shape.selected === 1 && shape.panel === 'skillTab-claude-app', 'skill 235: the tabs are not as expected ' + JSON.stringify(shape));
    check(shape.unnamed === 0 && shape.focusIn, 'skill 235: a button has no name, or the keyboard is not in the window ' + JSON.stringify(shape));
    check(/Presentation\.html/.test(shape.prompt) && /animated-presentation/.test(shape.prompt), 'skill 235: the first prompt does not name the file ' + shape.prompt);
    let wide = await overflow();
    check(wide && wide.box <= 0 && wide.card <= 0 && wide.wide === 0, 'skill 235: something runs out of the window at 1366x768 ' + JSON.stringify(wide));
    // the arrow keys go along the tabs; each command is a named group with its own named Copy button (Codex: two steps, no &&)
    await evaluate(`document.querySelector('[data-skill-tab="claude-app"]').focus(); 1`);
    const commands = [];
    for (let k = 0; k < 4; k++) {
      await press('ArrowRight'); await sleep(250);
      commands.push(await evaluate(`({ tab: document.activeElement.getAttribute('data-skill-tab'), selected: document.activeElement.getAttribute('aria-selected'),
        commands: [...document.querySelectorAll('.skill-command:not(.is-prompt)')].map(g => ({ text: g.querySelector('code').textContent, role: g.getAttribute('role'), group: g.getAttribute('aria-label'), copy: g.querySelector('[data-skill-copy]').getAttribute('aria-label') })),
        labelled: document.querySelectorAll('code[aria-label], p[aria-labelledby]').length })`));
    }
    const wanted = [['claude-code', ['claude plugin install animated-presentation --marketplace Belgian-Coder/Html-presentation-creator']], ['codex', ['codex plugin marketplace add Belgian-Coder/Html-presentation-creator', 'codex plugin add animated-presentation@html-presentation-creator']],
      ['gemini', ['gemini skills install https://github.com/Belgian-Coder/Html-presentation-creator.git --path .claude/skills/animated-presentation']], ['antigravity', ['agy plugin install https://github.com/Belgian-Coder/Html-presentation-creator/tree/main/.claude']]];
    wanted.forEach(([tab, texts], at) => { const got = commands[at]; check(got && got.tab === tab && got.selected === 'true' && got.labelled === 0 && got.commands.map(c => c.text).join('\n') === texts.join('\n') && got.commands.every(c => c.role === 'group' && /^Command /.test(c.group || '') && /^Copy (the )?command /.test(c.copy || '')) && new Set(got.commands.map(c => c.copy)).size === texts.length,
      'skill 235: tab ' + tab + ' is not as expected ' + JSON.stringify(got)); });
    check(await evaluate(`/Inside Claude Code: \\/plugin marketplace add Belgian-Coder\\/Html-presentation-creator, then \\/plugin install animated-presentation@html-presentation-creator/.test((document.querySelector('[data-skill-tab="claude-code"]').click(), document.querySelector('.skill-panel').textContent))`), 'skill 235: the Claude Code note does not name the repository and marketplace');
    await evaluate(`document.querySelector('[data-skill-tab="codex"]').click(); 1`); await sleep(200);
    // Copy says Copied (the clipboard, or the old way)
    await evaluate(`document.querySelector('[data-skill-copy="command-1"]').click(); 1`); await sleep(400);
    check(await evaluate(`document.querySelector('[data-skill-copy="command-1"] span').textContent`) === 'Copied' || await evaluate(`!!document.querySelector('.toast')`), 'skill 235: Copy says neither Copied nor why it could not');
    // Save the skill (.zip): a real download that Python reads
    const before = new Set(readdirSync(folder));
    await evaluate(`document.querySelector('[data-skill-zip]').click(); 1`);
    let zip = null;
    for (let tries = 0; tries < 160 && !zip; tries++) { await sleep(250); zip = readdirSync(folder).find(name => !before.has(name) && name.endsWith('.zip')); }
    check(zip === 'animated-presentation-skill.zip', 'skill 235: Save the skill did not download animated-presentation-skill.zip (' + zip + ')');
    if (zip) {
      try {
        const read = JSON.parse(execFileSync('python', ['-I', '-c', 'import zipfile, sys, json\nz = zipfile.ZipFile(sys.argv[1]); assert z.testzip() is None\nprint(json.dumps({i.filename: len(z.read(i)) for i in z.infolist()}))', join(folder, zip)], { encoding: 'utf8' }));
        const names = Object.keys(read);
        check(names.length >= 6 && names.every(name => name.startsWith('animated-presentation/')) && read['animated-presentation/SKILL.md'] > 1000 && 'animated-presentation/scripts/deck.py' in read && !names.some(name => /evals\/|__pycache__/.test(name)),
          'skill 235: the zip is not one skill folder ' + names.join(', '));
      } catch (error) { problems.push('skill 235: Python could not read the zip: ' + error.message.split('\n')[0]); }
    }
    // Esc closes and gives the keyboard back to the Help menu button
    await evaluate(`document.querySelector('[data-skill-tab="gemini"]').focus(); 1`);
    await press('Escape'); await sleep(500);
    const after = await evaluate(`({ open: !!document.querySelector('.skill-box') && !document.querySelector('.editor-dialog').hidden, focus: document.activeElement && (document.activeElement.getAttribute('data-menu-id') || document.activeElement.className) })`);
    check(!after.open && after.focus === 'help', 'skill 235: Esc did not close the window and give the keyboard back to the Help menu ' + JSON.stringify(after));
    // a phone, 390x844: opened from Ctrl+K's search; no part runs out of the screen; the tabs wrap
    if (!await startEditor(390, 844, true)) { problems.push('skill 235: the editor did not open on a phone'); return; }
    for (let tries = 0; tries < 4 && !await evaluate(`!!document.querySelector('.palette-input')`); tries++) { await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true })); 1`); await sleep(700); }
    await evaluate(`(i => { i.value = 'use with an ai assistant'; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); })(document.querySelector('.palette-input')); 1`);
    if (!await waitFor(`!!document.querySelector('.skill-box')`, 5000)) { problems.push('skill 235: the window did not open from Ctrl+K on a phone'); }
    else {
      await sleep(600);
      for (const tab of ['claude-app', 'codex', 'antigravity']) {
        await evaluate(`document.querySelector('[data-skill-tab="${tab}"]').click(); 1`); await sleep(250);
        wide = await overflow();
        check(wide && wide.box <= 0 && wide.card <= 0 && wide.wide === 0, 'skill 235: something runs out of the screen at 390x844 on tab ' + tab + ' ' + JSON.stringify(wide));
      }
      const sizes = await evaluate(`[...document.querySelectorAll('.skill-box button')].filter(b => b.getClientRects().length).map(b => Math.round(b.getBoundingClientRect().height))`);
      check(sizes.length && Math.min(...sizes) >= 32, 'skill 235: a button is too small to tap on a phone ' + sizes.join(','));
      await press('Escape'); await sleep(400);
    }
    await call('Emulation.setTouchEmulationEnabled', { enabled: false }); await call('Emulation.clearDeviceMetricsOverride');
    });

    await part('pictures236', 8, async () => {
    // ---- Round 236 pictures: a pasted photo is saved small; File › Make this file smaller… (one window, one undo step)
    const overflow = () => evaluate(`(b => b ? ({ box: b.scrollWidth - b.clientWidth, card: (c => Math.round(c.right - innerWidth))(b.closest('.editor-dialog-card').getBoundingClientRect()), wide: [...b.querySelectorAll('p, button, li, b, span')].filter(e => e.getBoundingClientRect().right > innerWidth + 1).length }) : null)(document.querySelector('.shrink-file-box'))`);
    const ctrlZ = async () => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers: 2, key: 'z', code: 'KeyZ', windowsVirtualKeyCode: 90 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers: 2, key: 'z', code: 'KeyZ', windowsVirtualKeyCode: 90 }); await sleep(900); };
    if (!await startEditor(1366, 768)) { problems.push('pictures 236: the editor did not open'); return; }
    // the test pictures, drawn in the page: a big noisy photo (JPEG), a big see-through PNG, and a bigger JPEG for the deck file
    const made = await evaluate(`(async () => {
      const photo = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#2a6'); g.addColorStop(1, '#a42'); x.fillStyle = g; x.fillRect(0, 0, w, h);
        for (let i = 0; i < 600; i++) { x.fillStyle = 'hsl(' + (i * 37 % 360) + ',70%,' + (20 + i % 60) + '%)'; x.beginPath(); x.arc(Math.random() * w, Math.random() * h, 10 + Math.random() * 90, 0, 6.3); x.fill(); }
        const d = x.getImageData(0, 0, w, h); for (let i = 0; i < d.data.length; i += 4) { const n = Math.random() * 14 - 7; d.data[i] += n; d.data[i + 1] += n; d.data[i + 2] += n; } x.putImageData(d, 0, 0); return c; };
      const url = (c, type, q) => new Promise(done => c.toBlob(b => { const r = new FileReader(); r.onload = () => done(r.result); r.readAsDataURL(b); }, type, q));
      const logo = document.createElement('canvas'); logo.width = 1800; logo.height = 900; const lx = logo.getContext('2d'); const cols = ['#0a4', '#e60', '#26c', '#fc0', '#909', '#222'];
      for (let i = 0; i < 700; i++) { lx.fillStyle = cols[i % 6]; lx.fillRect(Math.floor(Math.random() * 1700), Math.floor(Math.random() * 800), 20 + Math.floor(Math.random() * 120), 10 + Math.floor(Math.random() * 60)); } lx.clearRect(0, 0, 300, 300);
      return { jpeg: await url(photo(3400, 2400), 'image/jpeg', 0.92), png: await url(logo, 'image/png') };
    })()`);
    check(made && made.jpeg.length > 400000, 'pictures 236: the test photo is too small to prove anything (' + (made && made.jpeg.length) + ')');
    const pasteFile = (dataUrl, name) => evaluate(`(async () => { const blob = await (await fetch(${JSON.stringify(dataUrl)})).blob(); const dt = new DataTransfer(); dt.items.add(new File([blob], ${JSON.stringify(name)}, { type: blob.type })); document.body.focus(); document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); return 1; })()`);
    const pictures = () => evaluate(`[...document.querySelectorAll('.editor-canvas img[data-asset]')].map(i => ({ asset: i.getAttribute('data-asset'), src: i.getAttribute('src') || '', ok: i.complete && i.naturalWidth > 0, w: i.naturalWidth, h: i.naturalHeight, alt: i.getAttribute('alt') }))`);
    const known = (await pictures()).map(i => i.asset);
    await pasteFile(made.jpeg, 'holiday.jpg'); await sleep(3500);
    let now = (await pictures()).filter(i => !known.includes(i.asset));
    check(now.length === 1 && /^data:image\/webp/.test(now[0].src) && now[0].src.length < made.jpeg.length * 0.8 && now[0].ok && Math.max(now[0].w, now[0].h) === 2560 && /holiday/.test(now[0].asset), 'pictures 236: a pasted 3400x2400 photo was not stored as a smaller WebP of 2560 px that still shows ' + JSON.stringify(now.map(i => ({ ...i, src: i.src.slice(0, 30) + '#' + i.src.length }))) + ' from ' + made.jpeg.length);
    await ctrlZ();
    check((await pictures()).filter(i => !known.includes(i.asset)).length === 0, 'pictures 236: one Undo did not take the pasted photo away');
    await pasteFile(made.png, 'logo-colours.png'); await sleep(3000);
    now = (await pictures()).filter(i => !known.includes(i.asset));
    const alphaKept = now.length === 1 ? await evaluate(`(async () => { const i = new Image(); i.src = ${JSON.stringify(now[0].src)}; await i.decode(); const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; const x = c.getContext('2d'); x.drawImage(i, 0, 0); return [x.getImageData(5, 5, 1, 1).data[3], i.naturalWidth, i.naturalHeight]; })()`) : null;
    check(now.length === 1 && /^data:image\/(png|webp)/.test(now[0].src) && now[0].src.length <= made.png.length && alphaKept && alphaKept[0] === 0 && alphaKept[1] === 1800 && alphaKept[2] === 900, 'pictures 236: a see-through PNG lost its see-through part, its size or got bigger ' + JSON.stringify(alphaKept) + ' ' + (now[0] && now[0].src.length) + ' from ' + made.png.length);
    await ctrlZ();
    // a deck file that holds un-shrunk files: a big photo on the first slide (with an alt text and a credit), an unused big PNG, a sound on the first slide
    const deckFile = join(folder, 'pictures236.html');
    let html = readFileSync(page, 'utf8');
    html = html.replace(/(<script type="application\/json" id="deckAssets">\s*\{)/, (all, start) => start + '\n  "img/big.jpg": ' + JSON.stringify(made.jpeg) + ',\n  "img/old.png": ' + JSON.stringify(made.png) + ',\n  "img/voice.mp3": ' + JSON.stringify('data:audio/mpeg;base64,' + 'A'.repeat(90000)) + ',');
    html = html.replace(/(<section class="scene[^"]*"[^>]*data-name="title"[^>]*?)>/, '$1 data-narration="img/voice.mp3"><img data-asset="img/big.jpg" alt="Test photo" data-credit="Photo: Test" style="position:absolute;left:0;top:0;width:200px">');
    writeFileSync(deckFile, html);
    if (!await startEditor(1366, 768, false, deckFile)) { problems.push('pictures 236: the editor did not open on the test deck'); return; }
    const imgState = () => evaluate(`(i => i ? ({ asset: i.getAttribute('data-asset'), type: (i.getAttribute('src') || '').slice(5, 15), alt: i.getAttribute('alt'), credit: i.getAttribute('data-credit') }) : null)(document.querySelector('.editor-canvas img[alt="Test photo"]'))`);
    const before = await imgState();
    check(before && before.asset === 'img/big.jpg', 'pictures 236: the test deck does not show its big photo ' + JSON.stringify(before));
    await evaluate(`document.querySelector('.editor-menubar [data-menu-id="file"]').click(); 1`); await sleep(400);
    check(await evaluate(`!!document.querySelector('[data-command="shrink-file"]')`), 'pictures 236: the File menu has no Make this file smaller…');
    await evaluate(`document.querySelector('[data-command="shrink-file"]').click(); 1`);
    if (!await waitFor(`!!document.querySelector('.shrink-file-box')`, 5000)) { problems.push('pictures 236: the window did not open'); return; }
    check(await waitFor(`/^The file gets/.test(document.querySelector('.media-shrink-total').textContent)`, 40000), 'pictures 236: the window did not work out a total: ' + await evaluate(`document.querySelector('.media-shrink-total').textContent`));
    const shape = await evaluate(`(d => ({ modal: d.getAttribute('aria-modal') || (d.matches(':modal') ? 'true' : ''), named: (id => !!id && document.getElementById(id).textContent)(d.getAttribute('aria-labelledby')), heads: [...d.querySelectorAll('.shrink-file-section h3')].map(h => h.textContent),
      rows: [...d.querySelectorAll('.shrink-file-section li')].map(li => [li.dataset.name, li.dataset.kind, li.querySelector('.shrink-size').textContent]), total: d.querySelector('.media-shrink-total').textContent, live: d.querySelector('.media-shrink-total').getAttribute('aria-live'),
      apply: !d.querySelector('.shrink-file-apply').disabled, unnamed: [...d.querySelectorAll('.shrink-file-box button')].filter(b => !b.textContent.trim()).length }))(document.querySelector('.editor-dialog'))`);
    check(shape.named === 'Make this file smaller' && shape.heads.length >= 3 && shape.heads.some(h => /^Pictures/.test(h)) && shape.heads.some(h => /no slide uses/.test(h)) && shape.heads.some(h => /Video and sound/.test(h)), 'pictures 236: the window is not as expected ' + JSON.stringify(shape));
    const rowOf = name => (shape.rows.find(row => row[0] === name) || [])[2] || '';
    check(/→.*\(−\d+%\)/.test(rowOf('img/big.jpg')) && /dropped/.test(rowOf('img/old.png')) && /stays as it is/.test(rowOf('img/voice.mp3')) && shape.apply && shape.live === 'polite' && shape.unnamed === 0, 'pictures 236: rows are not as expected ' + JSON.stringify(shape.rows));
    let wide = await overflow();
    check(wide && wide.box <= 0 && wide.card <= 0 && wide.wide === 0, 'pictures 236: something runs out of the window at 1366x768 ' + JSON.stringify(wide));
    await evaluate(`document.querySelector('.shrink-file-apply').focus(); document.querySelector('.shrink-file-apply').click(); 1`); await sleep(2500);
    check(await evaluate(`!!document.activeElement && document.activeElement.matches('.editor-dialog [data-action="close-dialog"]')`), 'pictures 236: after Make smaller the keyboard is not on Done (the window was drawn again): ' + await evaluate(`document.activeElement && document.activeElement.outerHTML.slice(0, 80)`));
    const after = await imgState();
    check(after && after.type === 'image/webp' && after.asset === 'img/big.webp' && after.alt === 'Test photo' && after.credit === 'Photo: Test', 'pictures 236: after Make smaller the photo is not a WebP with its alt text and credit ' + JSON.stringify(after));
    check(await evaluate(`[...document.querySelectorAll('.editor-canvas img[alt="Test photo"]')].every(i => i.complete && i.naturalWidth > 0)`), 'pictures 236: the smaller photo does not show');
    check(!await evaluate(`!!document.querySelector('.shrink-file-section li[data-name="img/old.png"]')`), 'pictures 236: the unused file is still listed after Make smaller');
    await press('Escape'); await sleep(500);
    await ctrlZ();
    const undone = await imgState();
    check(undone && undone.asset === 'img/big.jpg', 'pictures 236: ONE Undo did not bring the photo back ' + JSON.stringify(undone));
    await evaluate(`document.querySelector('.editor-menubar [data-menu-id="file"]').click(); 1`); await sleep(400);
    await evaluate(`document.querySelector('[data-command="shrink-file"]').click(); 1`);
    await waitFor(`/^The file gets/.test(document.querySelector('.media-shrink-total')?.textContent || '')`, 40000);
    check(await evaluate(`!!document.querySelector('.shrink-file-section li[data-name="img/old.png"]') && /→/.test(document.querySelector('.shrink-file-section li[data-name="img/big.jpg"] .shrink-size').textContent)`), 'pictures 236: after Undo the unused file and the photo are not listed again');
    await press('Escape'); await sleep(400);
    // a phone, 390x844: nothing runs out of the screen, buttons can be tapped
    if (!await startEditor(390, 844, true, deckFile)) { problems.push('pictures 236: the editor did not open on a phone'); return; }
    for (let tries = 0; tries < 4 && !await evaluate(`!!document.querySelector('.palette-input')`); tries++) { await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true })); 1`); await sleep(700); }
    await evaluate(`(i => { i.value = 'make this file smaller'; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); })(document.querySelector('.palette-input')); 1`);
    if (!await waitFor(`!!document.querySelector('.shrink-file-box')`, 5000)) problems.push('pictures 236: the window did not open from Ctrl+K on a phone');
    else {
      await waitFor(`/^The file gets/.test(document.querySelector('.media-shrink-total')?.textContent || '')`, 40000);
      wide = await overflow();
      check(wide && wide.box <= 0 && wide.card <= 0 && wide.wide === 0, 'pictures 236: something runs out of the screen at 390x844 ' + JSON.stringify(wide));
      const sizes = await evaluate(`[...document.querySelectorAll('.shrink-file-box button')].filter(b => b.getClientRects().length).map(b => Math.round(b.getBoundingClientRect().height))`);
      check(sizes.length && Math.min(...sizes) >= 40, 'pictures 236: a button is too small to tap on a phone ' + sizes.join(','));
      await press('Escape'); await sleep(400);
    }
    await call('Emulation.setTouchEmulationEnabled', { enabled: false }); await call('Emulation.clearDeviceMetricsOverride');
    });

    await part('pack236', 6, async () => {
    // ---- Round 236 final review: the packed file's start-up (a message, never a blank page; one message; aria-busy; noscript), a Retina
    //      screenshot keeps its size, a second paste waits, and an own Save keeps the interface texts packed (reopened, extracted, deck.py)
    const html = readFileSync(page, 'utf8');
    const flip = (text, at) => text.slice(0, at) + (text[at] === 'A' ? 'B' : 'A') + text.slice(at + 1);
    const firstPiece = name => { const m = new RegExp(`data-pack="${name}">`).exec(html); return m.index + m[0].length; };
    const variants = {
      normal: html,
      badcss: flip(html, firstPiece('css') + 5000),
      badjs: flip(html, firstPiece('js') + 5000),
      baduitexts: html.replace(/(id="deckUiTexts">)/, '$1!!'),
    };
    for (const [name, text] of Object.entries(variants)) writeFileSync(join(folder, 'pack-' + name + '.html'), text);
    const PROBE = `document.addEventListener('DOMContentLoaded', () => { window.__busyAtReady = document.documentElement.getAttribute('aria-busy'); });`;
    const DAMAGED = /^This presentation file is damaged/, BROWSER = /^This presentation cannot start in this browser/, SLOW_NOTE = /^Still starting\u2026 This presentation is taking longer than usual/;
    const cases = [
      ['normal', '', 'runs'],
      ['badcss', '', DAMAGED], ['badjs', '', DAMAGED], ['baduitexts', '', DAMAGED],
      ['normal', `window.DecompressionStream = class { constructor() { throw new TypeError('blocked by a policy'); } };`, BROWSER],
      ['normal', `window.DecompressionStream = undefined;`, BROWSER],
      ['normal', `Response.prototype.text = function () { return new Promise(() => {}); };`, SLOW_NOTE],   // (a decoder that never answers: the 15 s watchdog says "Still starting", round 245: usually a slow device)
    ];
    for (const [file, pre, expected] of cases) {
      const added = await call('Page.addScriptToEvaluateOnNewDocument', { source: pre + PROBE });
      errors.length = 0;
      await call('Page.navigate', { url: pathToFileURL(join(folder, 'pack-' + file + '.html')).href });
      const label = file + (pre ? ' (' + pre.slice(0, 60) + ')' : '');
      await waitFor(`document.readyState === 'complete' && (!!document.querySelector('p[data-deck-unpacked]') || (!!document.querySelector('#stage > section.scene.is-active') && !document.documentElement.hasAttribute('aria-busy')))`, /never answers|Promise\(\(\) => \{\}\)/.test(pre) ? 20000 : 15000);
      await sleep(600);
      const state = await evaluate(`({ notes: [...document.querySelectorAll('p[data-deck-unpacked]')].map(p => ({ text: p.textContent, lang: p.getAttribute('lang'), role: p.getAttribute('role'), shown: p.getBoundingClientRect().width > 100 })),
        hold: !!document.querySelector('style[data-deck-hold]'), busy: document.documentElement.getAttribute('aria-busy'), busyAtReady: window.__busyAtReady, active: !!document.querySelector('#stage > section.scene.is-active'),
        named: [...document.querySelectorAll('script[data-deck-unpacked]')].some(s => s.src.startsWith('blob:') && /^\\/\\* presentation-main\\.js: /.test(s.textContent) && s.textContent.length < 200), uiWord: typeof document.querySelector('#btnSettings')?.getAttribute('aria-label') === 'string' && !/^[a-z]+\\.[a-zA-Z]+$/.test(document.querySelector('#btnSettings').getAttribute('aria-label')) })`);
      await call('Page.removeScriptToEvaluateOnNewDocument', { identifier: added.result.identifier });
      if (expected === 'runs') {
        check(state.active && !state.notes.length && !state.hold && state.busy === null && state.busyAtReady === 'true' && state.named && state.uiWord, 'pack 236: the packed page did not start as it should (aria-busy until the main script ran, a blob script whose element keeps only the short marker (round 245), interface words) ' + JSON.stringify(state));
      } else {
        check(state.notes.length === 1 && expected.test(state.notes[0].text) && state.notes[0].lang === 'en' && state.notes[0].role === 'alert' && state.notes[0].shown && !state.hold && state.busy === null && !state.active,
          'pack 236: ' + label + ' did not show ONE message (' + expected + ', lang="en", role="alert"; no hold, no aria-busy) ' + JSON.stringify(state));
      }
    }
    errors.length = 0;   // (the broken files above log their error on purpose)
    // with JavaScript off: the <noscript> note, in English, over the raw page
    await call('Emulation.setScriptExecutionDisabled', { value: true });
    await call('Page.navigate', { url: pathToFileURL(join(folder, 'pack-normal.html')).href }); await sleep(2500);
    const quiet = await evaluate(`(p => p ? ({ text: p.textContent, lang: p.getAttribute('lang'), wide: p.getBoundingClientRect().width, position: getComputedStyle(p).position }) : null)(document.querySelector('noscript p'))`).catch(error => ({ error: String(error) }));
    await call('Emulation.setScriptExecutionDisabled', { value: false });
    check(quiet && /needs JavaScript/.test(quiet.text) && quiet.lang === 'en' && quiet.wide > 300 && quiet.position === 'fixed', 'pack 236: with JavaScript off the page shows no <noscript> note ' + JSON.stringify(quiet));
    // a Retina screenshot (2880x1800, flat, sharp text) pasted keeps its size; a second paste while the first is made smaller is not pasted twice
    if (!await startEditor(1366, 768)) { problems.push('pack 236: the editor did not open'); return; }
    const shot = await evaluate(`(async () => { const c = document.createElement('canvas'); c.width = 2880; c.height = 1800; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 2880, 1800); x.fillStyle = '#e8eef4'; x.fillRect(0, 0, 2880, 120); x.fillStyle = '#123';
      x.font = '28px sans-serif'; for (let row = 0; row < 50; row++) x.fillText('Quarterly report ' + row + ': the numbers of this line ' + (row * 37 % 101) + ' and more words to read', 60, 180 + row * 32);
      return new Promise(done => c.toBlob(b => { const r = new FileReader(); r.onload = () => done(r.result); r.readAsDataURL(b); }, 'image/png')); })()`);
    const pasteShot = () => evaluate(`(async () => { const blob = await (await fetch(${JSON.stringify(shot)})).blob(); const dt = new DataTransfer(); dt.items.add(new File([blob], 'screenshot.png', { type: 'image/png' })); document.body.focus(); document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); return 1; })()`);
    const shown = () => evaluate(`[...document.querySelectorAll('.editor-canvas img[data-asset]')].map(i => ({ asset: i.getAttribute('data-asset'), w: i.naturalWidth, h: i.naturalHeight, ok: i.complete && i.naturalWidth > 0 }))`);
    const known = (await shown()).map(i => i.asset);
    await pasteShot(); await sleep(80); await pasteShot();
    const busyNote = await waitFor(`[...document.querySelectorAll('.toast')].some(t => /Making the picture smaller/.test(t.textContent))`, 2500);
    await sleep(5000);
    const pasted = (await shown()).filter(i => !known.includes(i.asset));
    check(pasted.length === 1 && pasted[0].ok && pasted[0].w === 2880 && pasted[0].h === 1800, 'pack 236: a pasted 2880x1800 screenshot was not kept at its own size, once ' + JSON.stringify(pasted));
    check(busyNote, 'pack 236: no "Making the picture smaller…" message while a pasted picture was made smaller');
    check(!await evaluate(`[...document.querySelectorAll('.toast')].some(t => /Making the picture smaller/.test(t.textContent))`), 'pack 236: the "Making the picture smaller…" message stays after the picture is in');
    // the own Save (Ctrl+S, a download here) keeps the interface texts packed; the saved file opens, extracts and validates
    await evaluate(`window.showSaveFilePicker = undefined; window.__files = []; window.__blobs = {}; const mk = URL.createObjectURL.bind(URL); URL.createObjectURL = b => { const u = mk(b); window.__blobs[u] = b; return u; };
      const ac = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { if (this.download) window.__files.push({ name: this.download, blob: window.__blobs[this.href] }); else ac.call(this); }; 1`);
    await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 's', ctrlKey: true, bubbles: true })); 1`);
    if (!await waitFor(`window.__files.length > 0`, 20000)) { problems.push('pack 236: Save wrote no file'); return; }
    const saved = await evaluate(`window.__files[window.__files.length - 1].blob.text()`);
    const savedFile = join(folder, 'pack-saved.html');
    writeFileSync(savedFile, saved);
    check(/<script type="application\/x-gzip-base64" id="deckUiTexts">/.test(saved) && saved.length < html.length + 2000000, 'pack 236: Save wrote the interface texts plain (' + (/<script type="([^"]+)" id="deckUiTexts">/.exec(saved) || [])[1] + ')');
    if (!await openDeck({ call, waitFor }, savedFile)) problems.push('pack 236: the saved file did not start');
    else check(await evaluate(`!document.querySelector('p[data-deck-unpacked]') && !/^[a-z]+\\.[a-zA-Z]+$/.test(document.querySelector('#btnSettings').getAttribute('aria-label') || 'x.y')`), 'pack 236: the saved file shows a message or interface keys');
    const work = mkdtempSync(join(tmpdir(), 'pack236-'));
    try {
      cpSync(join(here, '..', 'src'), join(work, 'src'), { recursive: true });
      cpSync(join(here, '..', 'build.py'), join(work, 'build.py'));
      const run = args => spawnSync(process.env.PYTHON || 'python', args, { cwd: work, encoding: 'utf8' });
      const extracted = run([join(work, 'build.py'), '--extract', savedFile]);
      check(extracted.status === 0 && readFileSync(join(work, 'src', 'data', 'ui-texts.html'), 'utf8') === readFileSync(join(here, '..', 'src', 'data', 'ui-texts.html'), 'utf8'), 'pack 236: build.py --extract of the saved file failed or changed the interface texts ' + extracted.stdout + extracted.stderr);
      const validated = run([join(here, '..', '.claude', 'skills', 'animated-presentation', 'scripts', 'deck.py'), 'validate', savedFile]);
      check(validated.status === 0, 'pack 236: deck.py validate of the saved file failed ' + (validated.stdout + validated.stderr).slice(-600));
    } finally { rmSync(work, { recursive: true, force: true }); }
    });

    await part('editor237', 6, async () => {
    // ---- Round 237 editor: the download card is not under the ask field, Set up button and Checking..., Stop during the check, the slide list at 1366 and 2560, slide languages in the editor and the slide list, 24 px targets
    const NO_MODEL = `(() => { const session = { inputQuota: 100000, measureInputUsage: async t => t.length / 4, clone: async () => session, destroy() {}, prompt: async () => '{}' };
      window.LanguageModel = { availability: () => new Promise(done => setTimeout(() => done('downloadable'), window.__availabilityDelay || 0)), create: async () => session, params: async () => ({}) }; })(); 1`;
    const { result: { identifier: noModel } } = await call('Page.addScriptToEvaluateOnNewDocument', { source: NO_MODEL });
    if (!await startEditor(1366, 768, false)) problems.push('editor237: the editor did not open');
    else if (!await openPanel()) problems.push('editor237: the AI panel did not open');
    else {
      check(await waitFor(`!!document.querySelector('.ai-model-setup') && !document.querySelector('.ai-model-setup').hidden`, 8000), 'editor237: a model that is not downloaded shows no Set up button');
      check(await evaluate(`!/Loading the model/.test(document.querySelector('.ai-model-state').textContent)`), 'editor237: the model card says Loading the model for a model that is not downloaded');
      check(await askNow('Make this shorter') === false, 'editor237: a question without a model gave a proposal');
      check(await waitFor(`!!document.querySelector('.ai-download-ask')`, 8000), 'editor237: the download card did not show');
      const covered = await evaluate(`(() => { const yes = document.querySelector('.ai-download-ask .is-primary'), no = document.querySelector('.ai-download-ask button:not(.is-primary)'); return [yes, no].map(b => { const r = b.getBoundingClientRect(); const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return hit === b || b.contains(hit); }); })()`);
      check(covered[0] && covered[1], 'editor237: the Download or Cancel button of the download card is covered (' + JSON.stringify(covered) + ')');
      await evaluate(`document.querySelector('.ai-download-ask button:not(.is-primary)').click(); 1`); await sleep(300);
      check(await evaluate(`!document.querySelector('.ai-download-ask') && !document.querySelector('.editor-assistant').classList.contains('is-asking')`), 'editor237: Cancel left the download card or the hidden ask field');
      // Stop while the availability check runs: no download card afterwards
      await evaluate(`window.__availabilityDelay = 1500; 1`);
      await evaluate(`document.querySelector('.editor-assistant textarea').value = 'Make this shorter'; document.querySelector('[data-ai="ask"]').click(); 1`); await sleep(300);
      await evaluate(`document.querySelector('[data-ai="stop"]')?.click(); 1`); await sleep(2200);
      check(await evaluate(`!document.querySelector('.ai-download-ask')`), 'editor237: Stop during the availability check still opened the download card');
    }
    await call('Page.removeScriptToEvaluateOnNewDocument', { identifier: noModel });
    // the slide list folded to its tab (below 1100 px since round 253) names the open slide (22); at 1366x768 the thin list shows it (round 253), at 2560x1440 it is in view
    const slides = await evaluate(`[...document.querySelectorAll('#stage > section.scene')].map(s => s.dataset.name)`);
    const at22 = slides[21];
    if (await startEditor(1050, 768, false, page, at22)) {
      const list = await rect('.editor-slides');
      const tabAt = await evaluate(`getComputedStyle(document.querySelector('.editor-edge-tab.is-left'), '::after').content`);
      check(list && tabAt === '"22"' && await evaluate(`document.querySelector('.editor').classList.contains('left-unpinned')`), 'editor237: at 1050x768 the slide list is folded to its tab and the tab names the open slide ' + JSON.stringify({ width: list && Math.round(list.width), tabAt }));
    } else problems.push('editor237: the editor did not open at 1050x768');
    if (await startEditor(1366, 768, false, page, at22)) {
      await sleep(900);
      const thin = await evaluate(`(() => { const item = document.querySelector('.editor-slide-list li.is-selected'), list = document.querySelector('.editor-slide-list'); if (!item) return null; const a = item.getBoundingClientRect(), b = list.getBoundingClientRect(); return { thin: document.querySelector('.editor').classList.contains('is-thin-list'), inView: a.top >= b.top - 1 && a.bottom <= b.bottom + 1, index: item.dataset.index }; })()`);
      check(thin && thin.thin && thin.inView && thin.index === '21', 'editor237: at 1366x768 the thin slide list does not show the open slide 22 (round 253) ' + JSON.stringify(thin));
    } else problems.push('editor237: the editor did not open at 1366x768');
    if (await startEditor(2560, 1440, false, page, at22)) {
      await sleep(1500);
      const seen = await evaluate(`(() => { const item = document.querySelector('.editor-slide-list li.is-selected'), list = document.querySelector('.editor-slides'); if (!item) return null; const a = item.getBoundingClientRect(), b = list.getBoundingClientRect(); return { top: a.top, bottom: a.bottom, listTop: b.top, listBottom: b.bottom, index: item.dataset.index }; })()`);
      check(seen && seen.top >= seen.listTop - 1 && seen.bottom <= seen.listBottom + 1, 'editor237: at 2560x1440 the open slide 22 is outside the slide list view ' + JSON.stringify(seen));
    } else problems.push('editor237: the editor did not open at 2560x1440');
    // ?lang=nl: the canvas and the slide list's titles carry nl, their buttons stay English; the slide list window too
    if (await startEditor(1366, 768, false, page, '', '?lang=nl')) {
      const langs = JSON.parse(await evaluate(`JSON.stringify({ stage: (document.querySelector('.editor-stage')?.closest('[lang]') || {}).lang, title: (document.querySelector('.editor-slide-title [lang]') || {}).lang, bar: (document.querySelector('.editor-bar')?.closest('[lang]') || {}).lang })`));
      check(langs.stage === 'nl' && langs.title === 'nl' && langs.bar === 'en', 'editor237: ?lang=nl: the canvas, the slide-list titles and the top bar say ' + JSON.stringify(langs) + ' (nl, nl, en expected)');
    } else problems.push('editor237: the editor did not open at ?lang=nl');
    const startAt = async query => { await viewport(1366, 768); await call('Page.navigate', { url: pathToFileURL(page).href + query }); const started = await waitFor(PAGE_STARTED, 60000); await sleep(1800); return started; };
    if (await startAt('?lang=nl')) {
      await evaluate(`document.body.focus(); document.getElementById('slideCounter').click(); 1`); await sleep(600);
      const jump = JSON.parse(await evaluate(`JSON.stringify({ frame: document.querySelector('.slide-jump')?.getAttribute('lang'), title: (document.querySelector('.slide-jump li button span:not(.slide-jump-picture)') || {}).lang, tools: (document.querySelector('.slide-jump-mode')?.closest('[lang]') || {}).lang })`));
      check(jump.frame === 'en' && jump.title === 'nl' && jump.tools === 'en', 'editor237: ?lang=nl: the slide list says ' + JSON.stringify(jump) + ' (en, nl, en expected)');
      // the grid's filter keeps the keyboard when the box is emptied
      await evaluate(`document.querySelector('.slide-jump-mode').click(); 1`); await sleep(500);
      await evaluate(`(f => { f.focus(); f.value = 'a'; f.dispatchEvent(new Event('input', { bubbles: true })); f.value = ''; f.dispatchEvent(new Event('input', { bubbles: true })); })(document.querySelector('.slide-jump-filter')); 1`); await sleep(300);
      check(await evaluate(`document.activeElement === document.querySelector('.slide-jump-filter')`), 'editor237: emptying the slide grid filter moved the keyboard out of the box');
      await press('Escape'); await sleep(300);
      // Go to...: Enter on Close closes and does not go to the selected result
      await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers: 2, key: 'k', code: 'KeyK', windowsVirtualKeyCode: 75 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers: 2, key: 'k', code: 'KeyK', windowsVirtualKeyCode: 75 }); await sleep(500);
      const here = await evaluate(`document.querySelector('#stage > section.scene.is-active').dataset.name`);
      await call('Input.insertText', { text: 'e' }); await sleep(300);
      for (let k = 0; k < 3 && await evaluate(`document.querySelector('.goto-option.is-active')?.classList.contains('is-current')`); k++) { await press('ArrowDown'); await sleep(100); }
      await evaluate(`document.querySelector('.goto-close').focus(); 1`); await press('Enter'); await sleep(500);
      check(await evaluate(`document.querySelector('#stage > section.scene.is-active').dataset.name`) === here, 'editor237: Enter on the Go to... Close button went to the selected result');
    } else problems.push('editor237: ?lang=nl did not start');
    // 24 px targets: the picture handle, the About buttons, the switches
    if (await startEditor(1366, 768, false)) {
      await evaluate(`document.querySelector('.editor-slide-list li')?.click(); 1`); await sleep(400);
      const sizes = JSON.parse(await evaluate(`JSON.stringify({ dot: [...document.querySelectorAll('.help-dot')].map(e => { const r = e.getBoundingClientRect(); return r.width ? Math.min(r.width, r.height) : 99; }).sort((a, b) => a - b)[0], about: [...document.querySelectorAll('.help-about')].map(e => e.getBoundingClientRect().height).sort((a, b) => a - b)[0] || 99, sw: [...document.querySelectorAll('.editor-panel-body.is-cards .editor-check input')].map(e => { const r = e.getBoundingClientRect(); return r.width ? r.height : 99; }).sort((a, b) => a - b)[0] || 99 })`));
      check(sizes.dot >= 24 && sizes.about >= 24 && sizes.sw >= 24, 'editor237: a target is under 24 px ' + JSON.stringify(sizes));
      // + Insert: a search box filters the tiles
      await evaluate(`document.querySelector('[data-action="insert-menu"], .editor-insert-button')?.click(); 1`); await sleep(700);
      if (await evaluate(`!!document.querySelector('.insert-search')`)) {
        const total = await evaluate(`document.querySelectorAll('.editor-insert-menu .gallery-tile:not([hidden])').length`);
        await evaluate(`(f => { f.focus(); f.value = 'quote'; f.dispatchEvent(new Event('input', { bubbles: true })); })(document.querySelector('.insert-search')); 1`); await sleep(400);
        const left = await evaluate(`[...document.querySelectorAll('.editor-insert-menu .gallery-tile:not([hidden])')].map(t => t.title)`);
        check(left.length >= 1 && left.length < total && left.every(name => /quote/i.test(name)), 'editor237: the Insert search for "quote" left ' + JSON.stringify(left) + ' of ' + total);
        await evaluate(`(f => { f.value = 'zzzz'; f.dispatchEvent(new Event('input', { bubbles: true })); })(document.querySelector('.insert-search')); 1`); await sleep(300);
        check(await evaluate(`!document.querySelector('.insert-none').hidden`), 'editor237: the Insert search found nothing but said nothing');
      } else problems.push('editor237: the + Insert list has no search box');
    } else problems.push('editor237: the editor did not open for the targets');
    });

    await part('presenter237', 5, async () => {
    // ---- Round 237 presenter fixes: C1 Coming up fits, C2 lang of the cue, C4 announcements, C5 target sizes, C6 what-if clear of the bar, C7 chapter marker contrast, C11
    const openAt = async (width, height, query, hash) => {
      await viewport(width, height);
      await leavePage(pathToFileURL(page).href + (query || '') + (hash || ''));
      if (!await waitFor(PAGE_STARTED, 60000)) return false;
      await sleep(1500); await evaluate(`document.body.focus(); 1`);
      return true;
    };
    const openPresenter = async (width, height, query) => { if (!await openAt(width, height, query)) return false; await press('p'); await sleep(1200); return !!await evaluate(`!!document.querySelector('.presenter-tools')`); };
    // C1: the Coming up titles stay in their tiles (a span in English too), nothing runs wider than the row, at 960x540 and 1366x768, English and Dutch
    for (const [width, height, query] of [[960, 540, ''], [1366, 768, ''], [960, 540, '?lang=nl'], [1366, 768, '?lang=nl']]) {
      if (!await openPresenter(width, height, query)) { problems.push('presenter 237 ' + width + 'x' + height + query + ': the presenter view did not open'); continue; }
      const fit = await evaluate(`(row => row ? ({ tiles: row.children.length, wide: row.scrollWidth - row.clientWidth, past: [...row.children].filter(t => t.getBoundingClientRect().right > row.getBoundingClientRect().right + 1).length, bare: [...row.querySelectorAll('.presenter-upnext-caption')].filter(c => !c.querySelector(':scope > span')).length, page: document.documentElement.scrollWidth - innerWidth }) : null)(document.querySelector('.presenter-upnext-row'))`);
      check(fit && fit.tiles > 1 && fit.wide <= 0 && fit.past === 0 && fit.bare === 0 && fit.page <= 0, 'presenter 237 C1 ' + width + 'x' + height + query + ': Coming up runs over its row ' + JSON.stringify(fit));
    }
    // C2: the cue "goes to 2. Title" names the title in the slides' language inside the English words
    if (await openPresenter(1366, 768, '?lang=nl')) {
      const cue = await evaluate(`(b => b ? ({ en: !!b.querySelector('[lang="en"]'), nl: !!b.querySelector('[lang="nl"]') }) : null)(document.querySelector('.presenter-cue b'))`);
      check(cue && cue.en && cue.nl, 'presenter 237 C2: the "goes to" cue has no lang on its parts at ?lang=nl ' + JSON.stringify(cue));
    }
    // C5: targets of at least 24 px: the checks row button, the compact Coming up tiles, the solo hint button
    if (await openPresenter(1366, 768, '')) {
      const sizes = await evaluate(`(() => { const row = document.querySelector('.presenter-checks'); row.insertAdjacentHTML('beforeend', '<span class="check is-warn"><i></i>x <button type="button" data-action="one-screen-ok">I use one screen</button></span>'); const up = document.querySelector('.presenter-upnext'); up.classList.add('is-compact'); up.classList.remove('has-room'); const h = e => Math.round(e.getBoundingClientRect().height); return { one: h(row.querySelector('button[data-action="one-screen-ok"]')), tiles: [...up.querySelectorAll('.presenter-upnext-tile')].map(h), hint: [...document.querySelectorAll('.presenter-solo-hint > button')].map(h) }; })()`);
      check(sizes.one >= 24 && sizes.tiles.every(h => h >= 24) && sizes.hint.every(h => h >= 24), 'presenter 237 C5: a target is under 24 px high ' + JSON.stringify(sizes));
    }
    // C7: the upcoming chapter marks reach 3:1 against the controls bar in all 10 themes
    if (await openAt(1366, 768, '')) {
      const ratios = await evaluate(`(() => {
        document.head.insertAdjacentHTML('beforeend', '<style>*, *::before, *::after { transition: none !important; }</style>');
        const themes = JSON.parse(document.getElementById('deckThemes').textContent).themes, root = document.documentElement, out = {};
        const px = layers => { const c = document.createElement('canvas'); c.width = c.height = 1; const x = c.getContext('2d'); layers.forEach(l => { x.fillStyle = l; x.fillRect(0, 0, 1, 1); }); const d = x.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2]]; };
        const lum = ([r, g, b]) => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
        const ratio = (a, b) => { const [l1, l2] = [lum(a), lum(b)].sort((p, q) => q - p); return (l1 + .05) / (l2 + .05); };
        const bar = document.querySelector('.controls .chapter-bar'), up = [...bar.querySelectorAll('button')].find(b => !b.classList.contains('is-past') && !b.classList.contains('is-current'));
        Object.entries(themes).forEach(([name, tokens]) => { Object.entries(tokens).forEach(([k, v]) => root.style.setProperty(k, v)); const base = tokens['--color-background'], barBg = getComputedStyle(bar).backgroundColor, mark = getComputedStyle(up, '::before').backgroundColor; out[name] = ratio(px([base, barBg, mark]), px([base, barBg])); });
        return out; })()`);
      const names = Object.keys(ratios);
      check(names.length === 10 && names.every(name => ratios[name] >= 3), 'presenter 237 C7: the upcoming chapter marks are under 3:1 in ' + JSON.stringify(ratios));
    }
    // C6: at 1366x768 the awake controls bar leaves the what-if preset chips alone
    if (await openAt(1366, 768, '?c6=1', '#what-if')) {
      await waitFor(`document.querySelector('.scene.is-active').dataset.name === 'what-if'`, 10000); await sleep(1800);   // (the slide's entrance has played)
      await call('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 600, y: 748, button: 'none' }); await sleep(300);
      await call('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 650, y: 738, button: 'none' }); await sleep(900);
      const gap = await evaluate(`(() => { const bar = document.querySelector('.controls').getBoundingClientRect(), chips = document.querySelector('.scene.is-active .wi-chips'); return chips ? Math.round(bar.top - chips.getBoundingClientRect().bottom) : null; })()`);
      check(gap !== null && gap >= 8, 'presenter 237 C6: the controls bar covers the what-if chips at 1366x768 (gap ' + gap + ' px)');
    }
    // C4: Black, White, Spotlight and Zoom say themselves to a screen reader; the pen's message goes with the pen
    if (await openAt(1366, 768, '')) {
      const said = () => evaluate(`(document.getElementById('srAnnouncer') || {}).textContent || ''`);
      const heard = async (key, pattern, what) => { await press(key); await sleep(400); const text = await said(); check(pattern.test(text), 'presenter 237 C4: ' + what + ' was not announced (' + JSON.stringify(text) + ')'); };
      await heard('b', /black/i, 'Black on'); await heard('b', /off|screen/i, 'Black off');
      await heard('l', /spotlight on/i, 'Spotlight on'); await heard('l', /spotlight off/i, 'Spotlight off');
      await heard('z', /zoom on/i, 'Zoom on'); await heard('z', /zoom off/i, 'Zoom off');
      await press('d'); await sleep(400);
      check(await evaluate(`[...document.querySelectorAll('.toast')].some(t => /Pen/.test(t.textContent))`), 'presenter 237 C4: the pen message did not show');
      await press('Escape'); await sleep(400);
      check(!await evaluate(`[...document.querySelectorAll('.toast')].some(t => /Pen: draw/.test(t.textContent))`), 'presenter 237 C4: the pen message stays after the pen ended');
    }
    // C8: Esc leaves the presenter view while the timer runs (round 242: Esc twice, talk-safe): a message offers Undo, and Undo opens the view again
    if (await openPresenter(1366, 768, '')) {
      await press('ArrowRight'); await sleep(900); await press('Escape'); await press('Escape'); await sleep(600);
      const closed = await evaluate(`!document.querySelector('.presenter-tools')`), offered = await evaluate(`[...document.querySelectorAll('.toast')].some(t => /Presenter view closed/.test(t.textContent))`);
      check(closed && offered, 'presenter 237 C8: Esc in a running presenter view gave no Undo message ' + JSON.stringify({ closed, offered }));
      await evaluate(`(b => b && b.click())([...document.querySelectorAll('.toast button')].find(b => /Undo/.test(b.textContent)))`); await sleep(1000);
      check(await evaluate(`!!document.querySelector('.presenter-tools')`), 'presenter 237 C8: Undo did not open the presenter view again');
    }
    // C11: Settings is modal: the page behind is inert while it is open and free again after
    if (await openAt(1366, 768, '')) {
      await press('s'); await sleep(900);
      const behind = await evaluate(`({ open: !document.getElementById('settingsPanel').hidden, stage: !!document.querySelector('#stage').closest('[inert]') || !!document.querySelector('.controls').closest('[inert]') })`);
      check(behind.open && behind.stage, 'presenter 237 C11: the page behind Settings is not inert ' + JSON.stringify(behind));
      await press('Escape'); await sleep(700);
      check(await evaluate(`!document.querySelector('[inert]') || ![...document.querySelectorAll('[inert]')].some(e => e.matches('#stage, .controls') || e.contains(document.querySelector('#stage')))`), 'presenter 237 C11: the page stays inert after Settings closed');
    }
    });

    await part('startup237', 11, async () => {
    // ---- Round 237 start-up and copies: the page stays hidden until the main script has started (no frame of an unset bar or stage,
    //      the deck's own background from the first frame), a start later than 15 s takes its message away, an error while starting shows
    //      the message; a slide that holds "@@deck-part-4@@" survives Save as and reopen; a copy without notes or for review has no narration.
    const html = readFileSync(page, 'utf8');
    const LIGHT = '#f4efe6';
    const FRAMES = `window.__frames = []; (function tick() { const h = document.documentElement, b = document.body; if (h) window.__frames.push({ ready: h.hasAttribute('data-ready'), shown: !!b && getComputedStyle(b).display !== 'none', bg: getComputedStyle(h).backgroundColor, deck: !!document.getElementById('deck') });
      if (!h || !h.hasAttribute('data-ready') || window.__frames.length < 3) requestAnimationFrame(tick); })();`;
    const open = async (file, pre, until, ms = 15000) => {
      const added = await call('Page.addScriptToEvaluateOnNewDocument', { source: pre });
      await call('Page.navigate', { url: pathToFileURL(file).href });
      await waitFor(until, ms);
      await call('Page.removeScriptToEvaluateOnNewDocument', { identifier: added.result.identifier });
    };
    const startedClean = `document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active') && !document.documentElement.hasAttribute('aria-busy')`;
    // 1. no flash: with a light theme kept in this browser, every frame before the main script ran shows nothing but the deck's own background
    const lightFile = join(folder, 'startup-light.html');   // (a file saved with a light theme: its data-backdrop; nothing kept in this browser)
    writeFileSync(lightFile, html.replace('data-deck-id="presentation"', 'data-deck-id="flashtest"').replace(/data-backdrop="#[0-9a-f]{6}"/i, 'data-backdrop="' + LIGHT + '"'));
    const runs = [[page, `localStorage.setItem('presentation-deck.backdrop', JSON.stringify('${LIGHT}'));`], [lightFile, `localStorage.removeItem('flashtest-deck.backdrop');`], [lightFile, `localStorage.removeItem('flashtest-deck.backdrop');`]];
    for (const [file, kept] of runs) {
      await open(file, kept + FRAMES, startedClean);
      await sleep(300);
      const frames = await evaluate(`window.__frames`);
      const early = frames.filter(f => !f.ready);
      check(!early.some(f => f.shown), 'startup 237: a frame showed the page before the main script had started ' + JSON.stringify(early.filter(f => f.shown).slice(0, 2)));
      check(!early.some(f => f.deck && f.bg !== 'rgb(244, 239, 230)'), 'startup 237: a frame before the start had another background than the deck\'s own ' + JSON.stringify(early.slice(0, 4)));
      check(frames.some(f => f.ready && f.shown), 'startup 237: no frame showed the started page');
    }
    await evaluate(`localStorage.removeItem('presentation-deck.backdrop'); localStorage.removeItem('flashtest-deck.backdrop'); 1`);
    // 2. a start later than 15 s after the page was read: the message at 15 s, then the deck starts and the message goes
    const SLOW = `(() => { const text = Response.prototype.text; Response.prototype.text = function () { const made = text.call(this); return document.readyState === 'loading' ? made : made.then(value => new Promise(done => setTimeout(() => done(value), 17500))); }; })();
      window.__notes = []; new MutationObserver(() => { const n = document.querySelector('p[data-deck-unpacked][role="alert"]'); if (n && !window.__notes.includes(n.textContent)) window.__notes.push(n.textContent); }).observe(document, { childList: true, subtree: true });`;
    errors.length = 0;
    await open(page, SLOW, startedClean + ` && !document.querySelector('p[data-deck-unpacked]')`, 30000);
    await sleep(500);
    const slow = await evaluate(`({ notes: window.__notes, left: document.querySelectorAll('p[data-deck-unpacked]').length, hold: !!document.querySelector('style[data-deck-hold]'), active: !!document.querySelector('#stage > section.scene.is-active'), busy: document.documentElement.getAttribute('aria-busy') })`);
    check(slow.notes.length === 1 && /^Still starting\u2026 /.test(slow.notes[0]) && slow.left === 0 && !slow.hold && slow.active && slow.busy === null, 'startup 237/245: a start after 15 s did not say "Still starting…" and end as a started deck without the message ' + JSON.stringify(slow));
    // 3. an error while the main script starts: the message (never a half-started page), aria-busy gone
    errors.length = 0;
    await open(page, `window.ResizeObserver = function () { throw new TypeError('test: no ResizeObserver'); };`, `document.readyState === 'complete' && !!document.querySelector('p[data-deck-unpacked]')`, 15000);
    await sleep(400);
    const broken = await evaluate(`({ notes: [...document.querySelectorAll('p[data-deck-unpacked]')].map(p => ({ text: p.textContent, role: p.getAttribute('role'), lang: p.getAttribute('lang'), covers: (r => r.width >= innerWidth - 1 && r.height >= innerHeight - 1)(p.getBoundingClientRect()) })), busy: document.documentElement.getAttribute('aria-busy'), hold: !!document.querySelector('style[data-deck-hold]') })`);
    check(broken.notes.length === 1 && /^This presentation could not start\. Reload the page/.test(broken.notes[0].text) && !/browser/.test(broken.notes[0].text) && broken.notes[0].role === 'alert' && broken.notes[0].lang === 'en' && broken.notes[0].covers && broken.busy === null && !broken.hold,
      'startup 237: an error while starting did not show ONE covering message ' + JSON.stringify(broken));
    errors.length = 0;   // (the error above is on purpose)
    // 3c. (round 244 review) a blob load that never ends (neither load nor error): the message after 15 s (round 246: "Still starting…"), never a blank page; the script never runs
    const NOTES = `window.__notes = []; new MutationObserver(() => { const n = document.querySelector('p[data-deck-unpacked][role="alert"]'); if (n && !window.__notes.includes(n.textContent)) window.__notes.push(n.textContent); }).observe(document, { childList: true, subtree: true });`;
    await open(page, `(() => { const after = Element.prototype.after; Element.prototype.after = function (node) { if (node && node.tagName === 'SCRIPT' && /^blob:/.test(node.src || '')) { window.__stalled = (window.__stalled || 0) + 1; return; } return after.apply(this, arguments); }; })(); ` + NOTES,
      `document.readyState === 'complete' && !!document.querySelector('p[data-deck-unpacked][role="alert"]')`, 30000);
    await sleep(400);
    const stalled = await evaluate(`({ stalled: window.__stalled, notes: window.__notes, hold: !!document.querySelector('style[data-deck-hold]'), busy: document.documentElement.getAttribute('aria-busy'), active: !!document.querySelector('#stage > section.scene.is-active'), runs: document.querySelectorAll('script[data-deck-unpacked]').length })`);
    check(stalled.stalled === 1 && stalled.notes.length === 1 && /^Still starting\u2026 .*reload the page\.$/.test(stalled.notes[0]) && !stalled.hold && stalled.busy === null && !stalled.active && stalled.runs === 0,   // (round 246, A13: a slow device's script may still start: "Still starting…", which says to reload if nothing changes)
      'startup 244/246: a blob load that never ends did not show ONE "Still starting… reload the page" message (or the script ran anyway) ' + JSON.stringify(stalled));
    errors.length = 0;
    // 3d. (round 244 review) a syntax error in the unpacked script: the message, and the console names the syntax error (not "did not finish its start-up")
    await open(page, `(() => { const B = Blob; window.Blob = function (parts, options) { return options && options.type === 'text/javascript' ? new B(['document.currentScript.deckRun(); )broken244('], options) : new B(parts, options); }; window.__logged = []; const log = console.error; console.error = function (x) { window.__logged.push(String(x && x.name ? x.name + ': ' + x.message : x)); return log.apply(this, arguments); }; })(); ` + NOTES,
      `document.readyState === 'complete' && !!document.querySelector('p[data-deck-unpacked][role="alert"]')`, 30000);
    await sleep(400);
    const syntax = await evaluate(`({ logged: window.__logged, notes: window.__notes, busy: document.documentElement.getAttribute('aria-busy') })`);
    check(syntax.notes.length === 1 && /^This presentation could not start\./.test(syntax.notes[0]) && syntax.busy === null && syntax.logged.some(line => /SyntaxError/.test(line)) && !syntax.logged.some(line => /did not finish its start-up/.test(line)),
      'startup 244: a syntax error in the unpacked script was not reported as one ' + JSON.stringify(syntax));
    errors.length = 0;
    // 3b. an error AFTER the first slide is up (a late start-up step): the deck stays, no "cannot start" screen
    await open(page, `performance.mark = () => { throw new TypeError('test: no performance.mark'); };`, startedClean, 15000);
    await sleep(500);
    const late = await evaluate(`({ notes: document.querySelectorAll('p[data-deck-unpacked]').length, active: !!document.querySelector('#stage > section.scene.is-active'), ready: document.documentElement.hasAttribute('data-ready'), busy: document.documentElement.getAttribute('aria-busy') })`);
    check(late.notes === 0 && late.active && late.ready && late.busy === null, 'startup 237: an error after the first slide was up hid the deck ' + JSON.stringify(late));
    errors.length = 0;
    // 4. a slide that holds the save markers' own words, narration in two languages: Save as and reopen; a copy without notes and one for review
    const tagged = html.replace('data-name="title" data-title="Welcome"', 'data-name="title" data-narration-tts="SECRET-TTS-en" data-narration-tts-nl="SECRET-TTS-nl" data-transcript="SECRET-TRANSCRIPT" data-title="Welcome"')
      .replace(/(<section class="scene hero-art hero-turn" data-name="title"[^>]*>)/, '$1<p class="marker-words">@@deck-part-0@@ @@deck-part-4@@ @@deck-part&amp;x-1@@</p>');
    check(tagged !== html && tagged.includes('marker-words'), 'startup 237: the test could not mark the title slide');
    const taggedFile = join(folder, 'startup-tagged.html');
    writeFileSync(taggedFile, tagged);
    if (!await startEditor(1366, 768, false, taggedFile)) { problems.push('startup 237: the editor did not open'); return; }
    await evaluate(`window.showSaveFilePicker = undefined; window.__files = []; window.__blobs = {}; const mk = URL.createObjectURL.bind(URL); URL.createObjectURL = b => { const u = mk(b); window.__blobs[u] = b; return u; };
      const ac = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { if (this.download) window.__files.push({ name: this.download, blob: window.__blobs[this.href] }); else ac.call(this); }; 1`);
    const fileCommand = async words => { await evaluate(`document.body.focus(); 1`); await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers: 2, key: 'k', code: 'KeyK', windowsVirtualKeyCode: 75 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers: 2, key: 'k', code: 'KeyK', windowsVirtualKeyCode: 75 }); await sleep(500); await call('Input.insertText', { text: words }); await sleep(600); await press('Enter'); await sleep(600); };   // (Ctrl+K, the command's words, Enter)
    const shareThen = async selector => { await evaluate(`document.activeElement && document.activeElement.blur(); document.body.focus(); 1`); await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers: 2, key: 'k', code: 'KeyK', windowsVirtualKeyCode: 75 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers: 2, key: 'k', code: 'KeyK', windowsVirtualKeyCode: 75 }); await sleep(500); await call('Input.insertText', { text: 'share and export' }); await sleep(600); await press('Enter'); await sleep(900); await evaluate(`(b => { if (b && b.getAttribute('aria-expanded') !== 'true') b.click(); })(document.querySelector('.share-more-toggle')); document.querySelector(${JSON.stringify(selector)}).click(); 1`); await sleep(800); };   // (round 287: the copies are cards of Share and export, no rows of Ctrl+K: this opens the window and presses the card's button)
    const nextFile = async (run, label) => { const before = await evaluate(`window.__files.length`); await run(); if (!await waitFor(`window.__files.length > ${before}`, 20000)) { problems.push('startup 237: ' + label + ' wrote no file'); return null; } await sleep(300); return evaluate(`window.__files[window.__files.length - 1].blob.text()`); };
    const savedAs = await nextFile(() => evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'S', code: 'KeyS', ctrlKey: true, shiftKey: true, bubbles: true })); 1`), 'Save as');
    const slidesOnly = await nextFile(async () => { await shareThen('.share-card[data-card=audience] [data-more]'); await waitFor(`!!document.querySelector('.scope-save:not([disabled])')`, 8000); await evaluate(`document.querySelector('.scope-save').click(); 1`); }, 'a copy with the slides only');
    const review = await nextFile(() => shareThen('.share-card[data-card=feedback] [data-go]'), 'a copy for review');
    if (savedAs) {
      check(/<p class="marker-words">@@deck-part-0@@ @@deck-part-4@@ @@deck-part&amp;x-1@@<\/p>/.test(savedAs) && !/@@deck-part&[a-z0-9]+-\d+@@/.test(savedAs.replace('@@deck-part&amp;x-1@@', '')) && savedAs.length > html.length * 0.9,
        'startup 237: Save as did not keep the slide\'s marker words, or left a marker in the file (' + savedAs.length + ' of ' + html.length + ')');
      const savedFile = join(folder, 'startup-saved.html');
      writeFileSync(savedFile, savedAs);
      await open(savedFile, '1', startedClean + ` || !!document.querySelector('p[data-deck-unpacked]')`, 20000);
      const back = await evaluate(`({ note: !!document.querySelector('p[data-deck-unpacked]'), words: (document.querySelector('.marker-words') || {}).textContent })`);
      check(!back.note && back.words === '@@deck-part-0@@ @@deck-part-4@@ @@deck-part&x-1@@', 'startup 237: the file saved with marker words did not reopen with them ' + JSON.stringify(back));
    }
    for (const [label, text] of [['slides only', slidesOnly], ['review', review]]) {
      if (text) check(!/SECRET-(TTS|TRANSCRIPT)|data-narration-tts|data-transcript=/.test(text), 'startup 237: the copy (' + label + ') still holds narration words: ' + (text.match(/.{40}SECRET-[A-Z-]+.{10}/) || [''])[0]);
    }
    // 5. File › Make this file smaller… says the file's size and its parts; with nothing to make smaller no button that cannot be pressed, and one way out
    // (two files made for it, so both outcomes are always checked: no files at all -> nothing to make smaller; one big file no slide uses -> Make smaller is offered)
    const assetsAt = html.indexOf('id="deckAssets">') + 'id="deckAssets">'.length, assetsEnd = html.indexOf('</script>', assetsAt);
    const bare = join(folder, 'shrink-nothing.html'), unusedFile = join(folder, 'shrink-unused.html');
    writeFileSync(bare, html.slice(0, assetsAt) + '\n{}\n' + html.slice(assetsEnd));
    writeFileSync(unusedFile, html.slice(0, assetsAt) + '\n{"img/old-unused.png": "data:image/png;base64,' + 'A'.repeat(40000) + '"}\n' + html.slice(assetsEnd));
    for (const [file, nothing] of [[bare, true], [unusedFile, false]]) {
      if (!await startEditor(1366, 768, false, file)) { problems.push('startup 237: the editor did not open on ' + (nothing ? 'the file without pictures' : 'the file with an unused picture')); return; }
      await fileCommand('Make this file smaller');
      await waitFor(`!!document.querySelector('.shrink-file-parts') && !/…/.test(document.querySelector('.shrink-file-parts').textContent) && !/Working/.test((document.querySelector('.media-shrink-total') || {}).textContent || '')`, 20000);
      const shrink = await evaluate(`(d => ({ parts: d.querySelector('.shrink-file-parts').textContent, total: (d.querySelector('.media-shrink-total') || {}).textContent || '', pictures: d.querySelectorAll('.shrink-file-section li[data-kind="picture"]').length,
        apply: (b => !!b && !!b.getClientRects().length)(d.querySelector('.shrink-file-apply')), closes: [...d.querySelectorAll('[data-action="close-dialog"], .editor-dialog-x')].filter(b => b.getClientRects().length).map(b => b.textContent.trim() || b.getAttribute('aria-label')) }))(document.querySelector('.editor-dialog'))`);
      check(/^File size when saved: [\d.,]+ MB\. Fonts [\d.,]+ (MB|KB|kB).*Interface texts .*Slides and the rest /.test(shrink.parts), 'startup 237: Make this file smaller does not say the file size and its parts: ' + shrink.parts);
      if (nothing) check(/Nothing gets smaller/.test(shrink.total) || !shrink.total, 'startup 237: a file without pictures did not say nothing gets smaller ' + JSON.stringify(shrink));
      if (nothing) check(!shrink.apply && shrink.closes.length === 1, 'startup 237: with nothing to make smaller the window still shows Make smaller or two ways out ' + JSON.stringify(shrink));
      else check(shrink.apply && shrink.closes.length === 2, 'startup 237: Make this file smaller lost its button or its × ' + JSON.stringify(shrink));
      const sizes = (shrink.parts.match(/[\d.,]+ (?:MB|KB|kB)/g) || []).length;
      check(sizes >= 6, 'startup 237: the parts line does not name the file and its parts ' + shrink.parts);
      await press('Escape'); await sleep(400);
    }
    });

    await part('editor239', 2, async () => {
    // ---- Round 239 editor: a pasted or dropped photo is half the slide wide, in the free area, never over the title, keeping its shape; Hide logo redraws the canvas and undo brings the logo back
    const photo = await evaluate(`(async () => { const c = document.createElement('canvas'); c.width = 4000; c.height = 3000; const x = c.getContext('2d'); x.fillStyle = '#2a6'; x.fillRect(0, 0, 4000, 3000); x.fillStyle = '#a42'; x.fillRect(500, 500, 2000, 1500); return await new Promise(done => c.toBlob(b => { const r = new FileReader(); r.onload = () => done(r.result); r.readAsDataURL(b); }, 'image/png')); })()`);
    const deckFile = join(folder, 'editor239.html');
    const words = n => Array.from({ length: n }, (_, i) => 'Point number ' + (i + 1) + ' says something fairly long about the topic of this slide').map(t => '<li>' + t + '</li>').join('');
    const slidesHtml = '<section class="scene" data-name="e239-empty" data-title="Empty"><div class="content"></div></section>' +
      '<section class="scene" data-name="e239-list" data-title="List"><div class="content"><h2>Three points</h2><ul class="big-list"><li>First point</li><li>Second point</li><li>Third point</li></ul></div></section>' +
      '<section class="scene" data-name="e239-full" data-title="Full"><div class="content"><h2>A full slide with a long title that takes room</h2><ul class="big-list">' + words(5) + '</ul><p>' + words(1).replace(/<\/?li>/g, '') + ' and a closing paragraph with more words.</p><ul class="big-list">' + words(3) + '</ul></div></section>';
    writeFileSync(deckFile, readFileSync(page, 'utf8').replace('<!-- ==================== END OF THE SLIDES', slidesHtml + '<!-- ==================== END OF THE SLIDES'));
    const ctrlZ = async () => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers: 2, key: 'z', code: 'KeyZ', windowsVirtualKeyCode: 90 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers: 2, key: 'z', code: 'KeyZ', windowsVirtualKeyCode: 90 }); await sleep(500); };
    const bring = kind => evaluate(`(async () => { const blob = await (await fetch(${JSON.stringify(photo)})).blob(); const dt = new DataTransfer(); dt.items.add(new File([blob], 'holiday.png', { type: blob.type })); document.body.focus();
      if (${JSON.stringify(kind)} === 'paste') document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
      else { const t = document.querySelector('.editor-canvas .scene, .editor-canvas section') || document.querySelector('.editor-canvas'); t.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true, clientX: 300, clientY: 300 })); }
      return 1; })()`);
    const picState = () => evaluate(`(() => { const scene = document.querySelector('.editor-canvas section.scene.is-active, .editor-canvas section.scene') ; const img = [...document.querySelectorAll('.editor-canvas img[data-asset]')].find(i => /holiday/.test(i.getAttribute('data-asset'))); if (!img || !scene) return null;
      const frame = img.closest('.image-frame') || img, f = frame.getBoundingClientRect(), s = scene.getBoundingClientRect(), t = scene.querySelector('h1, h2'), tb = t && t.getBoundingClientRect();
      const texts = [...scene.querySelectorAll('h1, h2, li, p')].map(e => { const r = document.createRange(); r.selectNodeContents(e); return [...r.getClientRects()]; }).flat();
      const hit = texts.some(r => r.width > 1 && r.left < f.right && r.right > f.left && r.top < f.bottom && r.bottom > f.top);
      return { w: Math.round(f.width), h: Math.round(f.height), slideW: Math.round(s.width), ratio: +(f.width / f.height).toFixed(2), inside: f.left >= s.left - 1 && f.right <= s.right + 1 && f.top >= s.top - 1 && f.bottom <= s.bottom + 1, hit, free: frame.classList.contains('is-free') }; })()`);
    for (const [slide, kind] of [['e239-empty', 'paste'], ['e239-list', 'paste'], ['e239-full', 'paste'], ['e239-list', 'drop']]) {
      if (!await startEditor(1366, 768, false, deckFile, slide)) { problems.push('editor239: the editor did not open'); break; }
      await bring(kind); await sleep(3500);
      const got = await picState();
      check(got && got.w >= got.slideW * 0.3 && got.w <= got.slideW * 0.62 && Math.abs(got.ratio - 4 / 3) < 0.05 && got.inside && !got.hit, 'editor239: a ' + kind + 'ed photo on ' + slide + ' is not big (30 to 62% of the slide wide, 4:3), on the slide and clear of the texts ' + JSON.stringify(got));
    }
    // Hide logo (Slide tab): the canvas stage takes the mark at once and undo takes it away again
    if (await startEditor(1366, 768, false, deckFile, 'e239-list')) {
      const tabs = 'panel tabs';
      if (!await evaluate(`!!document.querySelector('[data-slide-field="hideLogo"]')`)) for (let i = 0; i < 8 && !await evaluate(`!!document.querySelector('[data-slide-field="hideLogo"]')`); i++) { await evaluate(`(b => b && b.click())([...document.querySelectorAll('.editor-panel [role="tab"]')][${i}]); 1`); await sleep(400); }
      const box = () => evaluate(`document.querySelector('[data-slide-field="hideLogo"]')`);
      if (!await box()) problems.push('editor239: no Hide logo box in the panel ' + JSON.stringify(tabs));
      else {
        const marked = () => evaluate(`document.querySelector('.editor-stage').hasAttribute('data-hide-logo')`);
        check(!await marked(), 'editor239: the canvas starts with the logo hidden');
        await evaluate(`document.querySelector('[data-slide-field="hideLogo"]').click(); 1`); await sleep(500);
        check(await marked(), 'editor239: ticking Hide logo did not hide the logo on the canvas at once');
        await ctrlZ();
        check(!await marked(), 'editor239: Undo did not bring the logo back on the canvas');
      }
    } else problems.push('editor239: the editor did not open for Hide logo');
    });

    await part('final239', 7, async () => {
    // ---- Round 239, final review: a picture put into a layout's place stays there (drop on the placeholder, Replace), never lifted out; a full-bleed photo stays
    // full; a pasted photo keeps away from an empty "Your image here"; a tiny picture is not blown up; a dropped picture goes where it was dropped
    const template = (file, name, as) => { const text = readFileSync(join(here, '..', 'src', 'templates', file), 'utf8'), at = text.indexOf('data-name="' + name + '"'); return text.slice(text.lastIndexOf('<section', at), text.indexOf('</section>', at) + 10).replace(name, as).replace(/ data-category="[^"]*"/, ''); };
    const shortList = (name, extra = '') => `<section class="scene" data-name="${name}" data-title="List"><div class="content"><h2>Three points</h2><ul class="big-list"><li>First point</li><li>Second point</li><li>Third point</li></ul>${extra}</div></section>`;
    const slidesHtml = template('layouts.html', 'template-image', 'f239-story') + template('layouts-4b.html', 'template-photo-full', 'f239-full') + template('layouts.html', 'template-image', 'f239-story2') +
      shortList('f239-list') + shortList('f239-drop') + shortList('f239-tall', '<p>' + 'A closing line that says what happens next. '.repeat(3) + '</p><ul class="big-list"><li>Fourth point</li><li>Fifth point</li></ul>');
    const deckFile = join(folder, 'final239.html');
    writeFileSync(deckFile, readFileSync(page, 'utf8').replace('<!-- ==================== END OF THE SLIDES', slidesHtml + '<!-- ==================== END OF THE SLIDES'));
    const pictures = { photo: [4000, 3000], tiny: [48, 36] };
    const fileOf = kind => `await (async () => { const c = document.createElement('canvas'); [c.width, c.height] = ${JSON.stringify(pictures[kind])}; const x = c.getContext('2d'); x.fillStyle = '#2a6'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#a42'; x.fillRect(c.width / 8, c.height / 8, c.width / 2, c.height / 2); const blob = await new Promise(d => c.toBlob(d, 'image/png')); return new File([blob], 'holiday-${kind}.png', { type: 'image/png' }); })()`;
    // a drop at a point of the slide or of an element (`on`; fractions of its width and height); a paste; a Replace through the Element tab's button (the file picker answered at once)
    const drop = (kind, [fx, fy], on = '') => evaluate(`(async () => { const file = ${fileOf(kind)}; const dt = new DataTransfer(); dt.items.add(file);
      const scene = document.querySelector('.editor-canvas section.scene'), s = (${JSON.stringify(on)} ? document.querySelector(${JSON.stringify(on)}) : scene).getBoundingClientRect();
      const x = s.left + s.width * ${fx}, y = s.top + s.height * ${fy};
      const under = document.elementFromPoint(x, y) || scene; under.dispatchEvent(new DragEvent('dragover', { dataTransfer: dt, bubbles: true, cancelable: true, clientX: x, clientY: y })); under.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true, clientX: x, clientY: y })); return [x, y]; })()`);
    const paste = kind => evaluate(`(async () => { const dt = new DataTransfer(); dt.items.add(${fileOf(kind)}); document.body.focus(); document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); return 1; })()`);
    const replace = async (kind, selector, [fx, fy] = [0.5, 0.5]) => {   // (a press at that point of the picture selects it)
      const at = await evaluate(`(e => e && (r => [r.left + r.width * ${fx}, r.top + r.height * ${fy}])(e.getBoundingClientRect()))(document.querySelector(${JSON.stringify(selector)}))`);
      if (!at) return false;
      for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await call('Input.dispatchMouseEvent', { type, x: at[0], y: at[1], button: type === 'mouseMoved' ? 'none' : 'left', clickCount: 1 });
      await sleep(600);
      await evaluate(`window.__pick = ${fileOf(kind).replace(/^await /, '')}; HTMLInputElement.prototype.click = (click => function () { if (this.type !== 'file') return click.call(this); window.__pick.then(file => { const dt = new DataTransfer(); dt.items.add(file); this.files = dt.files; this.dispatchEvent(new Event('change')); }); })(HTMLInputElement.prototype.click); 1`);
      return evaluate(`(b => { if (!b) return false; b.click(); return true; })([...document.querySelectorAll('[data-action="replace-image"]')].find(b => b.getClientRects().length))`);
    };
    const state = name => evaluate(`(() => { const scene = document.querySelector('.editor-canvas section.scene'), s = scene.getBoundingClientRect(), k = s.width / scene.offsetWidth;
      const img = [...scene.querySelectorAll('img[data-asset]')].reverse().find(i => /holiday/.test(i.getAttribute('data-asset'))); if (!img) return null;
      const frame = img.closest('.image-frame') || img, f = frame.getBoundingClientRect(), slot = scene.querySelector('.image-placeholder'), p = slot && slot.getBoundingClientRect();
      const texts = [...scene.querySelectorAll('h1, h2, li, p, .eyebrow')].filter(e => !frame.contains(e)).flatMap(e => { const r = document.createRange(); r.selectNodeContents(e); return [...r.getClientRects()]; });
      const meets = r => r.width > 1 && r.left < f.right - 1 && r.right > f.left + 1 && r.top < f.bottom - 1 && r.bottom > f.top + 1;
      return { free: frame.classList.contains('is-free'), bleed: frame.matches('.is-bleed.is-full'), parent: frame.parentElement.className, index: [...frame.parentElement.children].indexOf(frame), w: f.width / k, h: f.height / k, cx: (f.left + f.width / 2 - s.left) / k, cy: (f.top + f.height / 2 - s.top) / k,
        slideW: s.width / k, slideH: s.height / k, cover: f.width >= s.width - 2 && f.height >= s.height - 2, hitText: texts.some(meets), hitSlot: !!p && meets(p), natural: img.naturalWidth }; })()`);
    const open = async slide => { if (!await startEditor(1366, 768, false, deckFile, slide)) { problems.push('final239: the editor did not open on ' + slide); return false; } return true; };
    // 1. "Image with a story": a photo dropped on its placeholder fills the place in the two columns, and Replace keeps it there
    if (await open('f239-story')) {
      await drop('photo', [0.5, 0.5], '.editor-canvas .image-placeholder'); await sleep(3000);
      let got = await state();
      check(got && !got.free && /two-columns/.test(got.parent), 'final239: a photo dropped on the placeholder of "Image with a story" left its place in the layout ' + JSON.stringify(got));
      check(await replace('photo', '.editor-canvas .two-columns .image-frame'), 'final239: no Replace button for the picture of "Image with a story"');
      await sleep(3000); got = await state();
      check(got && !got.free && /two-columns/.test(got.parent), 'final239: Replace on the picture of "Image with a story" took it out of the layout ' + JSON.stringify(got));
    }
    // 1b. the full photo layout: filled and replaced it stays full-bleed (the whole slide, not a free box)
    if (await open('f239-full')) {
      await drop('photo', [0.1, 0.1], '.editor-canvas .image-placeholder'); await sleep(3000);   // (a corner: the words lie over its middle)
      let got = await state();
      check(got && !got.free && got.bleed && got.cover, 'final239: a photo dropped on the full photo layout is not full-bleed ' + JSON.stringify(got));
      check(await replace('photo', '.editor-canvas .image-frame.is-bleed', [0.1, 0.1]), 'final239: no Replace button for the full photo');
      await sleep(3000); got = await state();
      check(got && !got.free && got.bleed && got.cover, 'final239: Replace on the full photo made it a free box ' + JSON.stringify(got));
    }
    // 3. a photo pasted on a slide whose placeholder is still empty: never over "Your image here" or the words
    if (await open('f239-story2')) {
      await paste('photo'); await sleep(3500);
      const got = await state();
      check(got && !got.hitSlot && !got.hitText, 'final239: a pasted photo lies over the empty placeholder or the words ' + JSON.stringify(got));
    }
    // 4. a tiny picture (48 x 36) is at most 1.5 times its own size, in the flow and placed freely
    for (const slide of ['f239-list', 'f239-tall']) {
      if (!await open(slide)) continue;
      await paste('tiny'); await sleep(3000);
      const got = await state();
      check(got && got.w <= 48 * 1.5 + 2, 'final239: a 48 px picture pasted on ' + slide + ' was blown up ' + JSON.stringify(got));
    }
    // 10. a dropped picture goes where it was dropped: placed freely, near the drop point (not over the words); in the flow, after the block above the point
    const near = [];
    for (const point of [[0.8, 0.3], [0.8, 0.85]]) {
      if (!await open('f239-tall')) continue;
      await drop('photo', point); await sleep(3500);
      const got = await state();
      near.push(got);
      check(got && got.free && !got.hitText, 'final239: a photo dropped on a full slide is not placed freely clear of the words ' + JSON.stringify(got));
    }
    if (near.length === 2 && near[0] && near[1]) check(near[0].cy < near[1].cy - 40 && near[0].cx > near[0].slideW / 2 && near[1].cx > near[1].slideW / 2, 'final239: a photo dropped high or low on the right lands in the same place (the drop point is ignored) ' + JSON.stringify(near.map(n => [Math.round(n.cx), Math.round(n.cy)])));
    if (await open('f239-drop')) {
      const before = await evaluate(`[...document.querySelector('.editor-canvas section.scene > .content').children].map(e => e.tagName).join(' ')`);
      await drop('tiny', [0.9, 0.5], '.editor-canvas section.scene h2'); await sleep(3000);   // (on the title's row, right of its words)
      const got = await state();
      check(got && !got.free && got.index === 1, 'final239: a small picture dropped between the title and the list did not go after the title (' + before + ') ' + JSON.stringify(got));
    }
    });

    await part('cards239', 12, async () => {
    // ---- Round 239, final review: cards (3, 4, 5, cols-4, cols-5) and a 5-item agenda in en, nl and fr: no word of up to 16 letters broken in the middle, nothing out of its card or below the slide
    const words = {
      en: [['Responsibilities', 'Our customer service answers insurance questions within twenty-four hours'], ['Accessibility', 'Recommendations for professional organisations'], ['Sustainability', 'Energy savings in office buildings and warehouses'], ['Collaboration', 'Quarterly reports and multiannual budgets'], ['Transparency', 'Understandable information for everyone']],
      nl: [['Klanttevredenheid', 'Onze klantenservice beantwoordt verzekeringsvragen binnen vierentwintig uur'], ['Opmerkingen', 'Ondersteuning voor alle medewerkers en vrijwilligers'], ['Duurzaamheid', 'Energiebesparing in kantoorgebouwen'], ['Samenwerking', 'Kwartaalrapporten en meerjarenbegroting'], ['Toegankelijkheid', 'Begrijpelijke informatie voor iedereen']],
      fr: [['Responsabilités', 'Nos conseillers répondent aux questions d’assurance en vingt-quatre heures'], ['Développement', 'Recommandations professionnelles pour les établissements'], ['Accessibilité', 'Informations compréhensibles pour tous les utilisateurs'], ['Collaboration', 'Rapports trimestriels et prévisions budgétaires pluriannuelles'], ['Durabilité', 'Mesures d’économie d’énergie']],
    };
    const longAgenda = {   // (the reviewer's long Dutch and French lines: the agenda still ends on the slide; words longer than 16 letters may break)
      en: words.en,
      nl: [['Klanttevredenheid', 'Onze klantenservicemedewerkers beantwoorden verzekeringsvragen binnen vierentwintig uur'], ['Verantwoordelijkheden', 'Arbeidsongeschiktheidsverzekering voor alle medewerkers'], ['Duurzaamheid', 'Energiebesparingsmaatregelen in kantoorgebouwen'], ['Samenwerking', 'Kwartaalrapportages en meerjarenbegrotingen'], ['Toegankelijkheid', 'Gebruiksvriendelijkheid voor iedereen']],
      fr: [['Responsabilités', 'Nos conseillers répondent aux questions d’assurance en vingt-quatre heures'], ['Développement', 'Anticonstitutionnellement et internationalisation des compétences'], ['Accessibilité', 'Recommandations professionnelles pour les établissements'], ['Collaboration', 'Rapports trimestriels et prévisions budgétaires pluriannuelles'], ['Durabilité', 'Mesures d’économie d’énergie']],
    };
    const icon = '<div class="card-icon"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 4h18v12H3z"/></svg></div>';
    const cards = (list, n, cls, withIcon) => `<div class="cards${cls}">${list.slice(0, n).map(([b, s]) => `<div class="card">${withIcon ? icon : ''}<b>${b}</b><span>${s}</span></div>`).join('')}</div>`;
    const agendaOf = list => `<div class="agenda">${list.map(([b, s]) => `<div class="agenda-item"><div class="agenda-number"></div><b>${b}</b><small>${s}</small></div>`).join('')}</div>`;
    const measure = name => evaluate(`(() => { const s = document.querySelector('#stage > section.scene[data-name="${name}"]'); if (!s) return ['no slide']; const sr = s.getBoundingClientRect(), out = [];
      s.querySelectorAll('.card, .agenda-item').forEach((c, i) => { const cr = c.getBoundingClientRect();
        if (c.scrollHeight > c.clientHeight + 2 || c.scrollWidth > c.clientWidth + 2) out.push('item ' + i + ' overflows');
        if (cr.bottom > sr.bottom + 1) out.push('item ' + i + ' ends ' + Math.round(cr.bottom - sr.bottom) + ' px below the slide');
        c.querySelectorAll('b, span, small').forEach(e => [...e.childNodes].filter(n => n.nodeType === 3).forEach(n => { const re = /[^\\s-]+/g; let m; while ((m = re.exec(n.textContent))) { if (m[0].length > 16) continue; const r = document.createRange(); r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length); if (new Set([...r.getClientRects()].filter(x => x.width > 0).map(x => Math.round(x.top))).size > 1) out.push(e.tagName.toLowerCase() + ' ' + i + ' breaks "' + m[0] + '"'); } }));
      }); return out; })()`);
    const html = readFileSync(page, 'utf8');
    for (const lang of ['en', 'nl', 'fr']) {
      const list = words[lang];
      const slides = [[3, ''], [4, ''], [5, ''], [4, ' cols-4'], [5, ' cols-5']].map(([n, cls], i) => `<section class="scene" data-name="c239-${i}" data-title="Cards"><div class="content"><h2>Cards</h2>${cards(list, n, cls + (i > 2 ? ' draw-icons' : ''), i > 2)}</div></section>`).join('') +
        `<section class="scene" data-name="c239-ag" data-title="Agenda"><div class="content"><h2>Agenda</h2>${agendaOf(list)}</div></section><section class="scene" data-name="c239-agl" data-title="Agenda"><div class="content"><h2>Agenda</h2>${agendaOf(longAgenda[lang])}</div></section>`;
      const file = join(folder, 'cards239-' + lang + '.html');
      writeFileSync(file, html.replace('<html lang="en"', '<html lang="' + lang + '"').replace('<!-- ==================== END OF THE SLIDES', slides + '<!-- ==================== END OF THE SLIDES'));
      for (const [width, height] of [[960, 540], [1366, 768], [1920, 1080]]) {
        await viewport(width, height);
        await openDeck({ call, waitFor }, file); await sleep(600);
        for (const name of ['c239-0', 'c239-1', 'c239-2', 'c239-3', 'c239-4', 'c239-ag', 'c239-agl']) {
          await evaluate(`location.hash = '#${name}'; 1`); await sleep(1300);
          const found = await measure(name);
          check(!found.length, `cards239: ${lang} ${width}x${height} ${name}: ${found.join(' | ')}`);
        }
      }
    }
    // the shipped slides with cards and the agenda, in nl and fr, at the smallest size
    await viewport(960, 540);
    for (const lang of ['nl', 'fr']) {
      await call('Page.navigate', { url: pathToFileURL(page).href + '?lang=' + lang }); await waitFor(`!!document.querySelector('#stage > section.scene.is-active')`, 60000); await sleep(800);
      for (const name of ['agenda', 'cockpit', 'in-the-room', 'share']) {
        await evaluate(`location.hash = '#${name}'; 1`); await sleep(1500);
        const found = await measure(name);
        check(!found.length, `cards239: shipped ${lang} ${name}: ${found.join(' | ')}`);
      }
    }
    });

    await part('editor241', 0, async () => {
    // ---- Round 241 editor: direct manipulation (a drag inside the selected card moves the card, a click takes the part; Alt+drag leaves a copy; the arrows nudge 1 % and 5 %;
    // Esc steps out one level), a screenshot pasted into a text becomes a free picture, a PDF-only paste adds nothing, a menu of the menu bar closes for Ctrl+K, typing on + Add reaches its search
    const deckFile = join(folder, 'editor241.html');
    const slidesHtml = '<section class="scene" data-name="e241-free" data-title="Free"><div class="content"><h2>A slide with a free box</h2></div><p class="text-box is-free" style="--x: 300px; --y: 600px; --w: 420px">Free words here</p></section>' +
      '<section class="scene" data-name="e241-list" data-title="List"><div class="content"><h2>Three points</h2><ul class="big-list"><li>First point</li><li>Second point</li><li>Third point</li></ul></div></section>';
    writeFileSync(deckFile, readFileSync(page, 'utf8').replace('<!-- ==================== END OF THE SLIDES', slidesHtml + '<!-- ==================== END OF THE SLIDES'));
    const keyDown = async (key, code, vk, modifiers = 0, commands) => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers, key, code, windowsVirtualKeyCode: vk, ...(commands ? { commands } : {}) }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, key, code, windowsVirtualKeyCode: vk }); await sleep(250); };
    const ctrlZ = () => keyDown('z', 'KeyZ', 90, 2);
    const selectedIs = () => evaluate(`(s => s ? (s.className || '').replace(/\\s*is-editor-selected/, '').trim() || s.tagName : null)(document.querySelector('.editor-canvas .is-editor-selected'))`);
    const labels = () => evaluate(`[...document.querySelectorAll('.editor-canvas .stats > .stat .stat-label')].map(e => e.textContent.trim())`);
    const at = selector => middle(`document.querySelector(${JSON.stringify(selector)})`);
    const blurText = () => evaluate(`(a => { if (a && a.isContentEditable) a.blur(); })(document.activeElement); 1`);
    const shot = await evaluate(`(async () => { const c = document.createElement('canvas'); c.width = 1200; c.height = 800; const x = c.getContext('2d'); x.fillStyle = '#36c'; x.fillRect(0, 0, 1200, 800); return await new Promise(done => c.toBlob(b => { const r = new FileReader(); r.onload = () => done(r.result); r.readAsDataURL(b); }, 'image/png')); })()`);
    const pasteInto = (where, files) => evaluate(`(async () => { const dt = new DataTransfer(); ${files}; const t = ${where}; t.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); return 1; })()`);
    const pictures = () => evaluate(`document.querySelectorAll('.editor-canvas img[data-asset]:not(.logo img)').length`);
    // 1. the numbers slide: the first click on a card's words takes the card; a drag from its number moves the card (not the number); one Undo puts it back
    if (!await startEditor(1366, 768, false, deckFile, 'numbers')) { problems.push('editor241: the editor did not open'); return; }
    const order = await evaluate(`[...document.querySelectorAll('.editor-bar-group.is-history > button')].map(b => b.dataset.action).join(' ')`);
    check(order === 'undo redo history', 'editor241: the steps list button is not after Redo (' + order + ')');
    const before = await labels();
    const label = await at('.editor-canvas .stats > .stat:nth-child(1) .stat-label');
    await click(`document.querySelector('.editor-canvas .stats > .stat:nth-child(1) .stat-label')`); await sleep(300);
    check(/\bstat\b/.test(await selectedIs() || ''), 'editor241: the first click on a card\'s words did not take the card (' + await selectedIs() + ')');
    const number = await at('.editor-canvas .stats > .stat:nth-child(1) .count-up'), third = await at('.editor-canvas .stats > .stat:nth-child(3)');
    if (!label || !number || !third) problems.push('editor241: no cards on the numbers slide');
    else {
      await drag(number[0], number[1], third[0] + 40, third[1], 24); await sleep(600);
      const after = await labels();
      const numbersHome = await evaluate(`[...document.querySelectorAll('.editor-canvas .stats > .stat')].every(s => s.querySelectorAll('.stat-value .count-up').length === 1)`);
      check(after.length === before.length && after[0] !== before[0] && after.includes(before[0]) && numbersHome, 'editor241: a drag from the number of the selected card did not move the card ' + JSON.stringify({ before, after, numbersHome }));
      await ctrlZ(); await sleep(500);
      check(JSON.stringify(await labels()) === JSON.stringify(before), 'editor241: one Undo did not put the moved card back ' + JSON.stringify(await labels()));
      // a click without moving on the number of the selected card takes the number; Esc steps out to the card, then to nothing
      await click(`document.querySelector('.editor-canvas .stats > .stat:nth-child(2) .stat-label')`); await sleep(300);
      await click(`document.querySelector('.editor-canvas .stats > .stat:nth-child(2) .count-up')`); await sleep(300);
      check(/count-up/.test(await selectedIs() || ''), 'editor241: a click on the number of the selected card did not take the number (' + await selectedIs() + ')');
      await blurText(); await press('Escape'); await sleep(300);
      check(/\bstat\b/.test(await selectedIs() || ''), 'editor241: Esc on the number did not step out to its card (' + await selectedIs() + ')');
      await press('Escape'); await sleep(300);
      check(await selectedIs() === null && await evaluate(`!!document.querySelector('.editor:not([hidden]) .editor-canvas')`), 'editor241: the second Esc did not leave nothing selected (or closed the editor) ' + await selectedIs());
      // a screenshot pasted with nothing selected lies inside the slide's margin, not flush at its edge over the cards
      await pasteInto('document.body', `dt.items.add(new File([await (await fetch(${JSON.stringify(shot)})).blob()], 'image.png', { type: 'image/png' }))`); await sleep(3000);
      const pasted = await evaluate(`(() => { const s = document.querySelector('.editor-canvas section.scene'), img = [...s.querySelectorAll('img[data-asset]')].find(i => /pasted/.test(i.getAttribute('data-asset'))), f = img && img.closest('.image-frame'); if (!f) return null; const a = s.getBoundingClientRect(), b = f.getBoundingClientRect(), k = a.width / s.offsetWidth;
        return { free: f.classList.contains('is-free'), gaps: [b.left - a.left, a.right - b.right, b.top - a.top, a.bottom - b.bottom].map(v => Math.round(v / k)) }; })()`);
      check(pasted && pasted.free && pasted.gaps.every(g => g >= 39), 'editor241: a screenshot pasted on the numbers slide is not placed freely inside the margin ' + JSON.stringify(pasted));
      await ctrlZ(); await sleep(500);
      // Esc on a button of the panel gives the keyboard back to the slide first; the editor stays open
      await evaluate(`(b => b && b.focus())([...document.querySelectorAll('.editor-panel button')].find(b => b.getClientRects().length)); 1`);
      await press('Escape'); await sleep(300);
      check(await evaluate(`!!document.querySelector('.editor-canvas') && document.querySelector('.editor-canvas').contains(document.activeElement) && !document.querySelector('.editor').hidden`), 'editor241: Esc on a panel button did not give the keyboard back to the slide ' + await evaluate(`document.activeElement && document.activeElement.className`));
    }
    // 2. the menu bar: an open menu closes when Ctrl+K opens Find an action
    await evaluate(`document.querySelector('.editor-menubar button').click(); 1`); await sleep(400);
    const menuOpen = await evaluate(`!!document.querySelector('.editor-menubar button[aria-expanded="true"]')`);
    await keyDown('k', 'KeyK', 75, 2); await sleep(500);
    const both = await evaluate(`({ menu: !!document.querySelector('.editor-menubar button[aria-expanded="true"]') || document.querySelector('.editor').classList.contains('has-menu-open'), palette: !!document.querySelector('.command-palette, [aria-modal="true"]') })`);
    check(menuOpen && both.palette && !both.menu, 'editor241: a menu of the menu bar stayed open under Find an action ' + JSON.stringify({ menuOpen, ...both }));
    await press('Escape'); await sleep(400);
    // 3. the free box: Alt+drag leaves a copy (one Undo takes it away), the arrows nudge 1 % (Shift 5 %), one Undo for a run of presses
    if (await startEditor(1366, 768, false, deckFile, 'e241-free')) {
      const boxes = () => evaluate(`document.querySelectorAll('.editor-canvas .text-box.is-free').length`);
      const place = () => evaluate(`(e => e ? [parseFloat(e.style.getPropertyValue('--x')), parseFloat(e.style.getPropertyValue('--y'))] : null)(document.querySelector('.editor-canvas .text-box.is-free.is-editor-selected') || document.querySelector('.editor-canvas .text-box.is-free'))`);
      await click(`document.querySelector('.editor-canvas .text-box.is-free')`); await sleep(300); await blurText();
      const box = await at('.editor-canvas .text-box.is-free');
      const count = await boxes();
      await mouse('mouseMoved', box[0], box[1], { button: 'none', modifiers: 1 }); await mouse('mousePressed', box[0], box[1], { modifiers: 1 });
      for (let i = 1; i <= 16; i++) { await mouse('mouseMoved', box[0] + 12 * i, box[1], { buttons: 1, modifiers: 1 }); await sleep(16); }
      await mouse('mouseReleased', box[0] + 192, box[1], { modifiers: 1 }); await sleep(600);
      check(await boxes() === count + 1, 'editor241: Alt+drag did not leave a copy of the free box (' + count + ' → ' + await boxes() + ')');
      await ctrlZ(); await sleep(500);
      check(await boxes() === count, 'editor241: one Undo did not take the Alt+drag copy away (' + await boxes() + ')');
      await click(`document.querySelector('.editor-canvas .text-box.is-free')`); await sleep(300); await blurText();
      const start = await place();
      await keyDown('ArrowRight', 'ArrowRight', 39); await keyDown('ArrowRight', 'ArrowRight', 39);
      await keyDown('ArrowDown', 'ArrowDown', 40, 8);
      const moved = await place(), slide = await evaluate(`(s => [s.offsetWidth, s.offsetHeight])(document.querySelector('.editor-canvas section.scene'))`);
      check(start && moved && moved[0] - start[0] === 2 * Math.round(slide[0] * .01) && moved[1] - start[1] === Math.round(slide[1] * .05), 'editor241: the arrows did not nudge 1 % (Shift 5 %) of the slide ' + JSON.stringify({ start, moved, slide }));
      await ctrlZ(); await sleep(500);
      const back = await place();
      check(back && back[0] === start[0] && back[1] === start[1], 'editor241: one Undo did not take a run of nudges back ' + JSON.stringify({ start, back }));
    } else problems.push('editor241: the editor did not open on the free slide');
    // 4. a screenshot pasted while a slide text is focused: a free picture, the title stays where it was; one Undo takes it away
    if (await startEditor(1366, 768, false, deckFile, 'e241-list')) {
      await click(`document.querySelector('.editor-canvas h2')`); await sleep(300);
      await click(`document.querySelector('.editor-canvas h2')`); await sleep(300);
      const typing = await evaluate(`!!document.activeElement && document.activeElement.isContentEditable && document.activeElement.matches('h2')`);
      const titleTop = await evaluate(`Math.round(document.querySelector('.editor-canvas h2').getBoundingClientRect().top)`), count = await pictures();
      await pasteInto('document.activeElement', `dt.items.add(new File([await (await fetch(${JSON.stringify(shot)})).blob()], 'image.png', { type: 'image/png' }))`); await sleep(3000);
      const got = await evaluate(`(() => { const img = [...document.querySelectorAll('.editor-canvas img[data-asset]')].find(i => /pasted/.test(i.getAttribute('data-asset'))); const frame = img && img.closest('.image-frame'); return { free: !!frame && frame.classList.contains('is-free'), title: Math.round(document.querySelector('.editor-canvas h2').getBoundingClientRect().top), words: document.querySelector('.editor-canvas h2').textContent }; })()`);
      check(typing && await pictures() === count + 1 && got.free && Math.abs(got.title - titleTop) <= 1 && got.words === 'Three points', 'editor241: a screenshot pasted into the focused title is not a free picture, or the title moved ' + JSON.stringify({ typing, count, now: await pictures(), titleTop, ...got }));
      await ctrlZ(); await sleep(500);
      check(await pictures() === count, 'editor241: one Undo did not take the pasted screenshot away');
      // a PDF-only paste after a copy adds nothing (never the element copied before)
      await click(`document.querySelector('.editor-canvas li')`); await sleep(300); await blurText();
      await keyDown('c', 'KeyC', 67, 2, ['copy']); await sleep(300);
      const items = await evaluate(`document.querySelectorAll('.editor-canvas section.scene *').length`);
      await pasteInto('document.body', `dt.items.add(new File(['%PDF-1.4'], 'report.pdf', { type: 'application/pdf' }))`); await sleep(1200);
      check(await evaluate(`document.querySelectorAll('.editor-canvas section.scene *').length`) === items && await pictures() === count, 'editor241: a PDF-only paste added something to the slide');
    } else problems.push('editor241: the editor did not open on the list slide');
    // 5. + Add on a tablet: the first tile has the keyboard; typed letters go into the search field
    if (await startEditor(1024, 768, true, deckFile, 'e241-list')) {
      await evaluate(`document.querySelector('[data-action="insert-menu"], .editor-insert-button')?.click(); 1`); await sleep(700);
      const onTile = await evaluate(`!!document.activeElement && document.activeElement.matches('.gallery-tile')`);
      await keyDown('q', 'KeyQ', 81); await call('Input.insertText', { text: '' });
      await call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'u', code: 'KeyU', text: 'u', windowsVirtualKeyCode: 85 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'u', code: 'KeyU', windowsVirtualKeyCode: 85 }); await sleep(300);
      const typed = await evaluate(`({ open: !!document.querySelector('.editor-insert-menu'), value: (document.querySelector('.insert-search') || {}).value, focused: document.activeElement === document.querySelector('.insert-search') })`);
      check(onTile && typed.open && typed.focused && typed.value === 'qu', 'editor241: letters typed on a tile of + Add did not reach its search field ' + JSON.stringify({ onTile, ...typed }));
    } else problems.push('editor241: the editor did not open on the tablet');
    // 6. the Form view in French on a 320 px phone: fields and notes carry lang="fr", the chapter label is the French title, the language notice wraps, the notes have no resize grip
    if (await startEditor(320, 640, true, deckFile, 'numbers', '?lang=fr')) {
      await waitFor(`document.querySelector('.editor').classList.contains('is-form-view') && !!document.querySelector('.editor-form-input.is-notes')`, 8000);
      const form = await evaluate(`(() => { const notes = [...document.querySelectorAll('.editor-form-input.is-notes')], fields = [...document.querySelectorAll('.editor-form-input:not(.is-notes)')], note = document.querySelector('.editor-form > .editor-lang-note');
        return { notes: notes.length, notesFr: notes.filter(n => n.lang === 'fr').length, fields: fields.length, fieldsFr: fields.filter(n => n.lang === 'fr').length, where: [...document.querySelectorAll('.editor-form-where')].map(w => w.textContent).join(' | '), resize: notes[0] && getComputedStyle(notes[0]).resize,
          note: note && !note.hidden ? { wraps: getComputedStyle(note).whiteSpace !== 'nowrap', cut: note.scrollWidth > note.clientWidth + 1 } : null }; })()`);
      check(form.notes > 0 && form.notesFr === form.notes && form.fields > 0 && form.fieldsFr === form.fields && /Voyez-le/.test(form.where) && form.resize === 'none' && (!form.note || (form.note.wraps && !form.note.cut)), 'editor241: the French Form view: lang, chapter title, notice or notes grip wrong ' + JSON.stringify(form).slice(0, 400));
    } else problems.push('editor241: the editor did not open in French on a phone');
    });

    await part('editor242', 13, async () => {
    // ---- Round 242 editor: Alt or Ctrl+drag copies a block of the layout too (and Ctrl+D repeats the distance), Alt during a drag no longer places freely, a drop of several pictures
    // becomes a tidy gallery (one undo step), the arrows stop at the slide's edge, the Form view keeps the keyboard, Make this file smaller starts on Done, an upright window with a mouse
    // gets the slide strip, its own icon for Make smaller, typing on + Add goes in at the caret, and a finger's drag of a card still only reorders
    const deckFile = join(folder, 'editor242.html');
    const slidesHtml = '<section class="scene" data-name="e242-free" data-title="Free"><div class="content"><h2>A slide with a free box</h2></div><p class="text-box is-free" style="--x: 300px; --y: 600px; --w: 300px">Free words here</p></section>' +
      '<section class="scene" data-name="e242-list" data-title="List"><div class="content"><h2>Three points</h2><ul class="big-list"><li>First point</li><li>Second point</li><li>Third point</li></ul></div></section>';
    writeFileSync(deckFile, readFileSync(page, 'utf8').replace('<!-- ==================== END OF THE SLIDES', slidesHtml + '<!-- ==================== END OF THE SLIDES'));
    const keyDown = async (key, code, vk, modifiers = 0) => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers, key, code, windowsVirtualKeyCode: vk }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, key, code, windowsVirtualKeyCode: vk }); await sleep(200); };
    const ctrlZ = () => keyDown('z', 'KeyZ', 90, 2);
    const blurText = () => evaluate(`(a => { if (a && a.isContentEditable) a.blur(); })(document.activeElement); 1`);
    const stats = () => evaluate(`[...document.querySelectorAll('.editor-canvas .stats .stat')].map(s => (s.classList.contains('is-free') ? 'free:' : '') + s.querySelector('.stat-label').textContent.trim())`);
    /** A mouse drag that holds `downMods` at the press and `moveMods` on the way (1 = Alt, 2 = Ctrl). */
    const dragWith = async (x1, y1, x2, y2, downMods, moveMods = downMods) => {
      await mouse('mouseMoved', x1, y1, { button: 'none', modifiers: downMods }); await mouse('mousePressed', x1, y1, { modifiers: downMods });
      for (let i = 1; i <= 20; i++) { await mouse('mouseMoved', x1 + (x2 - x1) * i / 20, y1 + (y2 - y1) * i / 20, { buttons: 1, modifiers: moveMods }); await sleep(16); }
      await mouse('mouseReleased', x2, y2, { modifiers: moveMods }); await sleep(700);
    };
    // 1. E1: the numbers slide: Alt+drag of a card in the row leaves the card and puts a copy where it is dropped; one Undo; Ctrl+drag out of the row: a free copy, the card stays
    if (!await startEditor(1366, 768, false, deckFile, 'numbers')) { problems.push('editor242: the editor did not open'); return; }
    const before = await stats();
    await click(`document.querySelector('.editor-canvas .stats > .stat:nth-child(1) .stat-label')`); await sleep(300); await blurText();
    const first = await middle(`document.querySelector('.editor-canvas .stats > .stat:nth-child(1) .count-up')`), third = await middle(`document.querySelector('.editor-canvas .stats > .stat:nth-child(3)')`);
    await dragWith(first[0], first[1], third[0] + 60, third[1], 1);
    const copied = await stats();
    check(copied.length === before.length + 1 && copied[0] === before[0] && copied.filter(l => l === before[0]).length === 2 && !copied.some(l => l.startsWith('free:')), 'editor242: Alt+drag of a card in the row did not leave a copy in the row ' + JSON.stringify({ before, copied }));
    await ctrlZ(); await sleep(500);
    check(JSON.stringify(await stats()) === JSON.stringify(before), 'editor242: one Undo did not take the Alt+drag copy of the card away ' + JSON.stringify(await stats()));
    // Alt held only during the drag (not at the press): the card moves in the row, it is not placed freely and not copied
    await click(`document.querySelector('.editor-canvas h2')`); await sleep(300); await blurText();
    await click(`document.querySelector('.editor-canvas .stats > .stat:nth-child(1) .stat-label')`); await sleep(300); await blurText();
    const again = await middle(`document.querySelector('.editor-canvas .stats > .stat:nth-child(1) .count-up')`);
    await dragWith(again[0], again[1], third[0] + 60, third[1], 0, 1);
    const moved = await stats();
    check(moved.length === before.length && moved[0] !== before[0] && !moved.some(l => l.startsWith('free:')), 'editor242: Alt during a drag still placed the card freely (or copied it) ' + JSON.stringify(moved));
    await ctrlZ(); await sleep(500);
    // Ctrl at the press and pulled far out of the row: a free copy where it lands, the card stays in the row; one Undo
    await click(`document.querySelector('.editor-canvas h2')`); await sleep(300); await blurText();
    await click(`document.querySelector('.editor-canvas .stats > .stat:nth-child(2) .stat-label')`); await sleep(300); await blurText();
    const second = await middle(`document.querySelector('.editor-canvas .stats > .stat:nth-child(2) .count-up')`);
    const slideBox = await evaluate(`(r => [r.left, r.top, r.width, r.height])(document.querySelector('.editor-canvas section.scene').getBoundingClientRect())`);
    await dragWith(second[0], second[1], second[0], slideBox[1] + slideBox[3] * 0.12, 2);
    const out = await stats();
    check(out.length === before.length + 1 && out.filter(l => l.startsWith('free:')).length === 1 && out.filter(l => !l.startsWith('free:')).length === before.length, 'editor242: Ctrl+drag out of the row did not leave the card and place a free copy ' + JSON.stringify(out));
    await ctrlZ(); await sleep(500);
    check(JSON.stringify(await stats()) === JSON.stringify(before), 'editor242: one Undo did not take the Ctrl+drag copy back ' + JSON.stringify(await stats()));
    // 2. E1: the free box: Alt+drag leaves a copy, and Ctrl+D then puts the next copy the same distance further (smart repeat)
    if (await startEditor(1366, 768, false, deckFile, 'e242-free')) {
      const places = () => evaluate(`[...document.querySelectorAll('.editor-canvas .text-box.is-free')].map(e => Math.round(parseFloat(e.style.getPropertyValue('--x'))))`);
      await click(`document.querySelector('.editor-canvas .text-box.is-free')`); await sleep(300); await blurText();
      const box = await middle(`document.querySelector('.editor-canvas .text-box.is-free')`);
      await dragWith(box[0], box[1], box[0] + 150, box[1], 1);
      await keyDown('d', 'KeyD', 68, 2); await sleep(500);
      const xs = (await places()).sort((a, b) => a - b);
      check(xs.length === 3 && xs[1] - xs[0] > 100 && Math.abs((xs[2] - xs[1]) - (xs[1] - xs[0])) <= 1, 'editor242: Ctrl+D after an Alt+drag copy did not repeat the same distance ' + JSON.stringify(xs));
      await ctrlZ(); await sleep(400); await ctrlZ(); await sleep(400);
      check((await places()).length === 1, 'editor242: two Undos did not take the drag copy and the Ctrl+D copy away ' + JSON.stringify(await places()));
      // 3. E6: thirty Shift+→ stop at the slide's right edge
      await click(`document.querySelector('.editor-canvas .text-box.is-free')`); await sleep(300); await blurText();
      for (let i = 0; i < 30; i++) await keyDown('ArrowRight', 'ArrowRight', 39, 8);
      const edge = await evaluate(`(s => { const e = s.querySelector('.text-box.is-free'), a = s.getBoundingClientRect(), b = e.getBoundingClientRect(); return Math.round((a.right - b.right) / (a.width / s.offsetWidth)); })(document.querySelector('.editor-canvas section.scene'))`);
      check(edge >= 0 && edge <= 2, 'editor242: the arrows moved the free box past the slide edge (gap ' + edge + ')');
      await ctrlZ(); await sleep(400);
      check(JSON.stringify(await places()) === '[300]', 'editor242: one Undo did not take the run of nudges back ' + JSON.stringify(await places()));
    } else problems.push('editor242: the editor did not open on the free slide');
    // 4. E5: three pictures dropped together on the list slide: a tidy gallery of free pictures, same size, none overlapping each other or the words; one Undo takes all away
    if (await startEditor(1366, 768, false, deckFile, 'e242-list')) {
      const made = await evaluate(`(async () => { const out = []; for (const colour of ['#36c', '#c63', '#3a6']) { const c = document.createElement('canvas'); c.width = 900; c.height = 600; const x = c.getContext('2d'); x.fillStyle = colour; x.fillRect(0, 0, 900, 600); out.push(await new Promise(done => c.toBlob(b => { const r = new FileReader(); r.onload = () => done(r.result); r.readAsDataURL(b); }, 'image/png'))); } return out; })()`);
      const count = () => evaluate(`document.querySelectorAll('.editor-canvas section.scene .image-frame img[data-asset]').length`);
      await evaluate(`(async () => { const dt = new DataTransfer(); const urls = ${JSON.stringify(made)}; for (let i = 0; i < urls.length; i++) dt.items.add(new File([await (await fetch(urls[i])).blob()], 'photo-' + (i + 1) + '.png', { type: 'image/png' }));
        const s = document.querySelector('.editor-canvas section.scene'), r = s.getBoundingClientRect(); s.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, bubbles: true, cancelable: true })); return 1; })()`);
      await waitFor(`document.querySelectorAll('.editor-canvas section.scene .image-frame img[data-asset]').length >= 3`, 8000); await sleep(800);
      const gallery = await evaluate(`(() => { const s = document.querySelector('.editor-canvas section.scene'), k = s.getBoundingClientRect().width / s.offsetWidth, a = s.getBoundingClientRect();
        const box = e => { const b = e.getBoundingClientRect(); return { l: (b.left - a.left) / k, t: (b.top - a.top) / k, w: b.width / k, h: b.height / k }; };
        const frames = [...s.querySelectorAll('.image-frame')].map(f => ({ free: f.classList.contains('is-free'), ...box(f) }));
        const words = [...s.querySelectorAll('h2, li')].map(box), hit = (p, q) => p.l < q.l + q.w - 1 && p.l + p.w > q.l + 1 && p.t < q.t + q.h - 1 && p.t + p.h > q.t + 1;
        return { frames: frames.length, free: frames.every(f => f.free), same: frames.every(f => Math.abs(f.w - frames[0].w) < 2 && Math.abs(f.h - frames[0].h) < 2), apart: frames.every((f, i) => frames.slice(i + 1).every(g => !hit(f, g))),
          clear: frames.every(f => words.every(w => !hit(f, w))), onSlide: frames.every(f => f.l >= 0 && f.t >= 0 && f.l + f.w <= s.offsetWidth + 1 && f.t + f.h <= s.offsetHeight + 1), selected: document.querySelectorAll('.editor-overlay .editor-group-box').length }; })()`);
      check(gallery.frames === 3 && gallery.selected === 3 && gallery.free && gallery.same && gallery.apart && gallery.clear && gallery.onSlide, 'editor242: three dropped pictures are no tidy gallery in the empty part of the slide ' + JSON.stringify(gallery));
      await ctrlZ(); await sleep(600);
      check(await count() === 0, 'editor242: one Undo did not take the whole gallery away (' + await count() + ' left)');
      // 5. E11: + Add: a letter typed on a tile goes in at the caret of its search field
      await evaluate(`document.querySelector('[data-action="insert-menu"], .editor-insert-button')?.click(); 1`); await sleep(700);
      await evaluate(`(s => { s.value = 'ab'; s.setSelectionRange(1, 1); })(document.querySelector('.insert-search')); (t => t && t.focus())(document.querySelector('.editor-insert-menu .gallery-tile')); 1`);
      const onTile = await evaluate(`!!document.activeElement && document.activeElement.matches('.gallery-tile')`);
      await call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'x', code: 'KeyX', text: 'x', windowsVirtualKeyCode: 88 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'x', code: 'KeyX', windowsVirtualKeyCode: 88 }); await sleep(300);
      const typed = await evaluate(`(document.querySelector('.insert-search') || {}).value`);
      check(onTile && typed === 'axb', 'editor242: a letter typed on + Add did not go in at the caret of its search ' + JSON.stringify({ onTile, typed }));
      await press('Escape'); await sleep(400);
      // 6. E2, E3: Edit as form puts the keyboard in the current slide's first field; Esc there goes to the slide's card (not the page), and the editor stays open; back to the slide: the slide area
      await evaluate(`document.querySelector('.editor-form-switch').click(); 1`); await sleep(900);
      const inField = await evaluate(`!!document.activeElement && !!document.activeElement.closest('.editor-form-card.is-current') && document.activeElement.matches('.editor-form-input')`);
      check(inField, 'editor242: Edit as form did not put the keyboard in the current slide\'s first field (' + await evaluate(`document.activeElement && (document.activeElement.className || document.activeElement.tagName)`) + ')');
      await press('Escape'); await sleep(400);
      const onCard = await evaluate(`({ card: !!document.activeElement && document.activeElement.matches('.editor-form-card.is-current'), open: !!document.querySelector('.editor.is-form-view') })`);
      check(onCard.card && onCard.open, 'editor242: Esc in the Form view sent the keyboard to the page (or closed the editor) ' + JSON.stringify(onCard));
      await evaluate(`document.querySelector('.editor-form-switch').click(); 1`); await sleep(900);
      check(await evaluate(`!document.querySelector('.editor.is-form-view') && document.querySelector('.editor-canvas').contains(document.activeElement)`), 'editor242: back to the slide view, the keyboard is not on the slide area (' + await evaluate(`document.activeElement && (document.activeElement.className || document.activeElement.tagName)`) + ')');
      // 7. E7, E9: File › Make this file smaller… starts on Done; its menu row has another icon than Pictures and media…
      await evaluate(`document.querySelector('.editor-menubar [data-menu-id="file"]').click(); 1`); await sleep(400);
      const icons = await evaluate(`[...['media-inventory', 'shrink-file']].map(c => (r => r && r.querySelector('svg') ? r.querySelector('svg').innerHTML : null)(document.querySelector('[data-command="' + c + '"]')))`);
      check(icons[0] && icons[1] && icons[0] !== icons[1], 'editor242: Pictures and media… and Make this file smaller… share one icon');
      await evaluate(`document.querySelector('[data-command="shrink-file"]').click(); 1`);
      await waitFor(`!!document.querySelector('.shrink-file-box')`, 5000); await sleep(400);
      check(await evaluate(`!!document.activeElement && document.activeElement.matches('[data-action="close-dialog"]')`), 'editor242: Make this file smaller… did not start on Done (' + await evaluate(`document.activeElement && (document.activeElement.className || document.activeElement.tagName)`) + ')');
      await press('Escape'); await sleep(400);
    } else problems.push('editor242: the editor did not open on the list slide');
    // 8. E8: an upright window with a mouse (768 x 1024): the slide strip under the slide, the slide uses the room
    if (await startEditor(768, 1024, false, deckFile, 'e242-list')) {
      await sleep(600);
      const upright = await evaluate(`({ strip: document.querySelector('.editor').classList.contains('has-bottom') && !!document.querySelector('.editor-filmstrip .film-item') && document.querySelector('.editor-filmstrip').getClientRects().length > 0 })`);
      check(upright.strip, 'editor242: an upright window with a mouse shows no slide strip ' + JSON.stringify(upright));
    } else problems.push('editor242: the editor did not open upright');
    // 9. a finger on a tablet: a drag of a card in the row only moves it (no copy, not free); one Undo
    if (await startEditor(1024, 768, true, deckFile, 'numbers')) {
      const tap = async (x, y) => { await call('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await call('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(500); };
      const fingerDrag = async (x1, y1, x2, y2) => { await call('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x1, y: y1 }] }); for (let i = 1; i <= 20; i++) { await call('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x1 + (x2 - x1) * i / 20, y: y1 + (y2 - y1) * i / 20 }] }); await sleep(20); } await call('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(800); };
      const start = await stats();
      const card = await middle(`document.querySelector('.editor-canvas .stats > .stat:nth-child(1) .stat-label')`), last = await middle(`document.querySelector('.editor-canvas .stats > .stat:nth-child(3)')`);
      await tap(card[0], card[1]); await blurText(); await sleep(900);   // (not a double tap)
      const picked = await evaluate(`!!document.querySelector('.editor-canvas .stats > .stat.is-editor-selected')`);
      const grip = await middle(`(h => h && h.getClientRects().length ? h : null)(document.querySelector('.editor-overlay .editor-move'))`);   // (a finger in the selected card takes its part: the card moves by its move handle)
      if (grip) await fingerDrag(grip[0], grip[1], last[0] + 40, last[1] + grip[1] - card[1]);
      const after = await stats();
      check(picked && grip && after.length === start.length && after[0] !== start[0] && !after.some(l => l.startsWith('free:')), 'editor242: a finger\'s drag of a card did not just move it in the row ' + JSON.stringify({ picked, grip, start, after }));
      await ctrlZ(); await sleep(500);
      check(JSON.stringify(await stats()) === JSON.stringify(start), 'editor242: one Undo did not put the card moved by a finger back ' + JSON.stringify(await stats()));
    } else problems.push('editor242: the editor did not open on the tablet');
    await call('Emulation.setTouchEmulationEnabled', { enabled: false }); await call('Emulation.clearDeviceMetricsOverride');
    });

    await part('editor243', 10, async () => {
    // ---- Round 243 editor: Esc on the menu bar goes to the slide, a drop of many photos (a grid, or a slide of their own when the slide is full), grab a selected card anywhere
    // (a "+" when the drag copies; a finger too), the start card is modal, no extra scrollbar in the filmstrip, the bottom hint for a mouse, a gallery off a big "01", a paste and a pause start a new undo step
    const deckFile = join(folder, 'editor243.html');
    const slidesHtml = '<section class="scene" data-name="e243-list" data-title="List"><div class="content"><h2>Three points</h2><ul class="big-list"><li>First point</li><li>Second point</li><li>Third point</li></ul></div></section>' +
      '<section class="scene" data-name="e243-full" data-title="Full"><div class="content"><h2>A full slide</h2><div class="card" style="height: 640px"><p>Words everywhere</p></div></div></section>' +
      '<section class="scene" data-name="e243-type" data-title="Type"><div class="content"><h2>Typing here</h2><p class="lead">Start</p></div></section>';
    writeFileSync(deckFile, readFileSync(page, 'utf8').replace('<!-- ==================== END OF THE SLIDES', slidesHtml + '<!-- ==================== END OF THE SLIDES'));
    const keyDown = async (key, code, vk, modifiers = 0) => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers, key, code, windowsVirtualKeyCode: vk }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, key, code, windowsVirtualKeyCode: vk }); await sleep(200); };
    const ctrlZ = () => keyDown('z', 'KeyZ', 90, 2);
    const blurText = () => evaluate(`(a => { if (a && a.isContentEditable) a.blur(); })(document.activeElement); 1`);
    const stats = () => evaluate(`[...document.querySelectorAll('.editor-canvas .stats .stat')].map(s => (s.classList.contains('is-free') ? 'free:' : '') + s.querySelector('.stat-label').textContent.trim())`);
    const slideCount = () => evaluate(`document.querySelectorAll('.editor-slide-list > li').length`);
    const pictures = count => evaluate(`(async () => { const out = []; for (let i = 0; i < ${count}; i++) { const c = document.createElement('canvas'); c.width = 400; c.height = 300; const x = c.getContext('2d'); x.fillStyle = 'hsl(' + i * 37 + ' 60% 50%)'; x.fillRect(0, 0, 400, 300); out.push(await new Promise(done => c.toBlob(b => { const r = new FileReader(); r.onload = () => done(r.result); r.readAsDataURL(b); }, 'image/png'))); } return out; })()`);
    const dropPictures = urls => evaluate(`(async () => { const dt = new DataTransfer(); const urls = ${JSON.stringify(urls)}; for (let i = 0; i < urls.length; i++) dt.items.add(new File([await (await fetch(urls[i])).blob()], 'photo-' + (i + 1) + '.png', { type: 'image/png' }));
      const s = document.querySelector('.editor-canvas section.scene'), r = s.getBoundingClientRect(); s.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, bubbles: true, cancelable: true })); return 1; })()`);
    const frameCount = () => evaluate(`document.querySelectorAll('.editor-canvas section.scene .image-frame img[data-asset]').length`);
    /** The pictures on the canvas slide: tidy (same size, apart), on the slide, and clear of the words (`words`: a selector of the texts). */
    const galleryOf = words => evaluate(`(() => { const s = document.querySelector('.editor-canvas section.scene'), k = s.getBoundingClientRect().width / s.offsetWidth, a = s.getBoundingClientRect();
        const box = e => { const b = e.getBoundingClientRect(); return { l: (b.left - a.left) / k, t: (b.top - a.top) / k, w: b.width / k, h: b.height / k }; };
        const frames = [...s.querySelectorAll('.image-frame')].map(f => ({ free: f.classList.contains('is-free'), ...box(f) }));
        const ink = e => { if (e.matches('h1, h2, .section-number')) return [box(e)]; const r = document.createRange(); r.selectNodeContents(e); return [...r.getClientRects()].map(b => ({ l: (b.left - a.left) / k, t: (b.top - a.top) / k, w: b.width / k, h: b.height / k })); };   // (a heading's row, a big number's box, a point's words)
        const words = [...s.querySelectorAll(${JSON.stringify(words)})].flatMap(ink), hit = (p, q) => p.l < q.l + q.w - 1 && p.l + p.w > q.l + 1 && p.t < q.t + q.h - 1 && p.t + p.h > q.t + 1;
        return { boxes: frames.map(f => [f.l, f.t, f.w, f.h].map(Math.round)), words: words.map(f => [f.l, f.t, f.w, f.h].map(Math.round)), frames: frames.length, free: frames.every(f => f.free), same: frames.every(f => Math.abs(f.w - frames[0].w) < 2 && Math.abs(f.h - frames[0].h) < 2), apart: frames.every((f, i) => frames.slice(i + 1).every(g => !hit(f, g))),
          clear: frames.every(f => words.every(w => !hit(f, w))), onSlide: frames.every(f => f.l >= 0 && f.t >= 0 && f.l + f.w <= s.offsetWidth + 1 && f.t + f.h <= s.offsetHeight + 1), rows: new Set(frames.map(f => Math.round(f.t))).size }; })()`);
    // 1. E1: Esc on a menu-bar button with no menu open: the keyboard goes to the slide area, the editor stays open
    if (!await startEditor(1366, 768, false, deckFile, 'e243-list')) { problems.push('editor243: the editor did not open'); return; }
    await evaluate(`document.querySelector('.editor-menubar [data-menu-id]').focus(); 1`); await sleep(200);
    await press('Escape'); await sleep(300);
    const afterEsc = await evaluate(`({ open: !!document.querySelector('.editor:not([hidden])'), onSlide: !!document.activeElement && !!document.activeElement.closest('.editor-canvas, .editor-stage-area, .editor-main') && !document.activeElement.closest('.editor-menubar'), on: document.activeElement && (document.activeElement.className || document.activeElement.tagName) })`);
    check(afterEsc.open && afterEsc.onSlide, 'editor243: Esc on a menu-bar button did not send the keyboard to the slide ' + JSON.stringify(afterEsc));
    // 2. E2: eight photos dropped on the list slide: a tidy grid of free pictures off the words, in two rows; one Undo takes all away
    await dropPictures(await pictures(8));
    await waitFor(`document.querySelectorAll('.editor-canvas section.scene .image-frame img[data-asset]').length >= 8`, 10000); await sleep(900);
    const eight = await galleryOf('h2, li');
    check(eight.frames === 8 && eight.free && eight.same && eight.apart && eight.clear && eight.onSlide && eight.rows === 2, 'editor243: eight dropped photos are no tidy grid off the words ' + JSON.stringify(eight));
    await ctrlZ(); await sleep(600);
    check(await frameCount() === 0, 'editor243: one Undo did not take the eight photos away (' + await frameCount() + ' left)');
    // nine photos on a full slide: a new slide right after it holds them as a grid; one Undo takes the slide and the photos away
    if (await startEditor(1366, 768, false, deckFile, 'e243-full')) {
      const slidesBefore = await slideCount();
      await dropPictures(await pictures(9));
      await waitFor(`document.querySelectorAll('.editor-canvas section.scene .image-frame img[data-asset]').length >= 9`, 10000); await sleep(900);
      const own = await evaluate(`({ name: document.querySelector('.editor-canvas section.scene').dataset.name, card: !!document.querySelector('.editor-canvas section.scene .card'), heading: !!document.querySelector('.editor-canvas section.scene h2') })`);
      const nine = await galleryOf('h2');
      check((await slideCount()) === slidesBefore + 1 && own.name !== 'e243-full' && !own.card && own.heading && nine.frames === 9 && nine.same && nine.apart && nine.clear && nine.rows === 3, 'editor243: nine photos on a full slide did not get a tidy slide of their own ' + JSON.stringify({ own, nine }));
      const fullFrames = await evaluate(`[...document.querySelectorAll('.editor-slide-list > li')].length`);
      await ctrlZ(); await sleep(800);
      check((await slideCount()) === slidesBefore && fullFrames === slidesBefore + 1, 'editor243: one Undo did not take the gallery slide away (' + await slideCount() + ' slides)');
    } else problems.push('editor243: the editor did not open on the full slide');
    // 3. E7: three photos on the chapter slide keep off its big "01" (its element box) and the title
    if (await startEditor(1366, 768, false, deckFile, 'chapter-1')) {
      await dropPictures(await pictures(3));
      await waitFor(`document.querySelectorAll('.editor-canvas section.scene .image-frame img[data-asset]').length >= 3`, 10000); await sleep(900);
      const three = await galleryOf('.section-number, h2');
      check(three.frames === 3 && three.clear && three.apart, 'editor243: three photos lie over the big "01" or the title ' + JSON.stringify(three));
      await ctrlZ(); await sleep(500);
    } else problems.push('editor243: the editor did not open on the chapter slide');
    // 4. E3: the numbers slide: a selected card dragged by its own empty inside moves in the row (one Undo); with Ctrl a "+" shows by the pointer and a copy stays
    if (await startEditor(1366, 768, false, deckFile, 'numbers')) {
      const before = await stats();
      await click(`document.querySelector('.editor-canvas .stats > .stat:nth-child(1) .stat-label')`); await sleep(300); await blurText();
      const spot = await evaluate(`(() => { const card = document.querySelector('.editor-canvas .stats > .stat:nth-child(1)'), r = card.getBoundingClientRect();
        for (let y = r.top + 3; y < r.bottom - 3; y += 3) for (let x = r.left + 12; x < r.right - 12; x += 6) if (document.elementFromPoint(x, y) === card) return [x, y, card.classList.contains('is-editor-selected')]; return null; })()`);
      const third = await middle(`document.querySelector('.editor-canvas .stats > .stat:nth-child(3)')`);
      if (spot && spot[2]) {
        await mouse('mouseMoved', spot[0], spot[1], { button: 'none' }); await mouse('mousePressed', spot[0], spot[1]);
        for (let i = 1; i <= 20; i++) { await mouse('mouseMoved', spot[0] + (third[0] + 60 - spot[0]) * i / 20, spot[1] + (third[1] - spot[1]) * i / 20, { buttons: 1 }); await sleep(16); }
        await mouse('mouseReleased', third[0] + 60, third[1]); await sleep(700);
        const moved = await stats();
        check(moved.length === before.length && moved[0] !== before[0] && !moved.some(l => l.startsWith('free:')), 'editor243: a drag from the selected card\'s empty inside did not move it in the row ' + JSON.stringify({ before, moved }));
        await ctrlZ(); await sleep(500);
        check(JSON.stringify(await stats()) === JSON.stringify(before), 'editor243: one Undo did not put the grabbed card back ' + JSON.stringify(await stats()));
        // Ctrl at the press: a "+" by the pointer during the drag, a copy in the row after it, gone again after one Undo
        await click(`document.querySelector('.editor-canvas h2')`); await sleep(300); await blurText();
        await click(`document.querySelector('.editor-canvas .stats > .stat:nth-child(1) .stat-label')`); await sleep(300); await blurText();
        await mouse('mouseMoved', spot[0], spot[1], { button: 'none', modifiers: 2 }); await mouse('mousePressed', spot[0], spot[1], { modifiers: 2 });
        let badge = false;
        for (let i = 1; i <= 20; i++) { await mouse('mouseMoved', spot[0] + (third[0] + 60 - spot[0]) * i / 20, spot[1] + (third[1] - spot[1]) * i / 20, { buttons: 1, modifiers: 2 }); await sleep(16); if (i === 12) badge = await evaluate(`(b => !!b && b.textContent === '+' && b.getClientRects().length > 0)(document.querySelector('.editor-copy-badge'))`); }
        await mouse('mouseReleased', third[0] + 60, third[1], { modifiers: 2 }); await sleep(700);
        const copied = await stats(), gone = await evaluate(`!document.querySelector('.editor-copy-badge')`);
        check(badge && gone && copied.length === before.length + 1 && copied.filter(l => l === before[0]).length === 2, 'editor243: a Ctrl+drag of the selected card showed no "+" or left no copy ' + JSON.stringify({ badge, gone, copied }));
        await ctrlZ(); await sleep(500);
        check(JSON.stringify(await stats()) === JSON.stringify(before), 'editor243: one Undo did not take the Ctrl+drag copy away ' + JSON.stringify(await stats()));
      } else problems.push('editor243: no empty spot inside the selected card ' + JSON.stringify(spot));
    } else problems.push('editor243: the editor did not open on the numbers slide');
    // 5. E4: the start card is a modal dialog: the editor behind it is inert while it shows, and free again after Esc
    if (await startEditor(1366, 768, false, deckFile, 'e243-list')) {
      const inertBefore = await evaluate(`[...document.querySelector('.editor').children].map(n => n.inert).join()`);
      await evaluate(`document.querySelector('.editor-menubar [data-menu-id="help"]').click(); 1`); await sleep(400);
      await evaluate(`document.querySelector('[data-command="welcome"]').click(); 1`);
      await sleep(500);
      const modal = await evaluate(`(c => c ? { dialog: c.getAttribute('role') === 'dialog' && c.getAttribute('aria-modal') === 'true', inert: [...document.querySelector('.editor').children].filter(n => !n.classList.contains('editor-welcome')).every(n => n.inert || n.matches('script, style')), awake: [...document.querySelector('.editor').children].filter(n => !n.classList.contains('editor-welcome') && !n.inert).map(n => n.className) } : null)(document.querySelector('.editor-welcome-card'))`);
      await press('Escape'); await sleep(500);
      const freed = await evaluate(`!document.querySelector('.editor-welcome-card') && [...document.querySelector('.editor').children].filter(n => !n.classList.contains('editor-welcome')).map(n => n.inert).join() === ${JSON.stringify(inertBefore)}`);
      check(modal && modal.dialog && modal.inert && freed, 'editor243: the start card is not modal (or the editor stays inert after it) ' + JSON.stringify({ modal, freed }));
    } else problems.push('editor243: the editor did not open for the start card');
    // 6. E6: an upright window with a mouse: the bottom hint does not say "Tap"
    if (await startEditor(768, 1024, false, deckFile, 'e243-list')) {
      await sleep(500);
      const hint = await evaluate(`(h => h ? h.textContent : null)(document.querySelector('.editor-bottom-hint'))`);
      check(hint && !/^Tap\b/.test(hint), 'editor243: the bottom hint speaks of tapping to a mouse ' + JSON.stringify(hint));
    } else problems.push('editor243: the editor did not open upright');
    // 7. E8: words typed, a pause, more words: one Undo takes back only the last; a paste is its own undo step
    if (await startEditor(1366, 768, false, deckFile, 'e243-type')) {
      const lead = `document.querySelector('.editor-canvas .lead')`;
      await click(lead); await sleep(300); await click(lead); await sleep(300);
      await evaluate(`(e => { e.focus(); const r = document.createRange(); r.selectNodeContents(e); r.collapse(false); const s = getSelection(); s.removeAllRanges(); s.addRange(r); })(${lead}); 1`);
      const typeText = async text => { for (const ch of text) { await call('Input.insertText', { text: ch }); await sleep(40); } };
      await typeText(' one'); await sleep(1500); await typeText(' two'); await sleep(200);
      await ctrlZ(); await sleep(600);
      const afterPause = await evaluate(`${lead}.textContent`);
      check(/one/.test(afterPause) && !/two/.test(afterPause), 'editor243: one Undo after a typing pause did not take back only the last words ' + JSON.stringify(afterPause));
      await click(lead); await sleep(300); await click(lead); await sleep(300);
      await evaluate(`(e => { e.focus(); const r = document.createRange(); r.selectNodeContents(e); r.collapse(false); const s = getSelection(); s.removeAllRanges(); s.addRange(r); })(${lead}); 1`);
      await typeText(' x'); await sleep(100);
      await evaluate(`(e => { const dt = new DataTransfer(); dt.setData('text/plain', ' PASTED'); e.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); })(${lead}); 1`); await sleep(100);
      await typeText('y'); await sleep(200);
      await ctrlZ(); await sleep(500);
      const step1 = await evaluate(`${lead}.textContent`);
      await ctrlZ(); await sleep(500);
      const step2 = await evaluate(`${lead}.textContent`);
      check(/PASTED$/.test(step1.trim()) && /x$/.test(step2.trim()) && !/PASTED/.test(step2), 'editor243: a paste is not an undo step of its own ' + JSON.stringify({ step1, step2 }));
    } else problems.push('editor243: the editor did not open on the typing slide');
    // 8. a finger on a tablet: E3 a selected card dragged from its empty inside moves in the row (one Undo); E5 the upright filmstrip has no up-and-down scrollbar
    if (await startEditor(1024, 768, true, deckFile, 'numbers')) {
      const tap = async (x, y) => { await call('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await call('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(500); };
      const fingerDrag = async (x1, y1, x2, y2) => { await call('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x1, y: y1 }] }); for (let i = 1; i <= 20; i++) { await call('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x1 + (x2 - x1) * i / 20, y: y1 + (y2 - y1) * i / 20 }] }); await sleep(20); } await call('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(800); };
      const start = await stats();
      const label = await middle(`document.querySelector('.editor-canvas .stats > .stat:nth-child(1) .stat-label')`);
      await tap(label[0], label[1]); await blurText(); await sleep(900);   // (not a double tap)
      const spot = await evaluate(`(() => { const card = document.querySelector('.editor-canvas .stats > .stat:nth-child(1)'), r = card.getBoundingClientRect();
        for (let y = r.top + 3; y < r.bottom - 3; y += 3) for (let x = r.left + 12; x < r.right - 12; x += 6) if (document.elementFromPoint(x, y) === card) return [x, y, card.classList.contains('is-editor-selected')]; return null; })()`);
      const last = await middle(`document.querySelector('.editor-canvas .stats > .stat:nth-child(3)')`);
      if (spot && spot[2]) await fingerDrag(spot[0], spot[1], last[0] + 40, last[1]);
      const after = await stats();
      check(spot && spot[2] && after.length === start.length && after[0] !== start[0] && !after.some(l => l.startsWith('free:')), 'editor243: a finger\'s drag from a selected card\'s empty inside did not move it in the row ' + JSON.stringify({ spot, start, after }));
      await ctrlZ(); await sleep(500);
      check(JSON.stringify(await stats()) === JSON.stringify(start), 'editor243: one Undo did not put the card moved by a finger back ' + JSON.stringify(await stats()));
    } else problems.push('editor243: the editor did not open on the tablet');
    if (await startEditor(768, 1024, true, deckFile, 'e243-list')) {
      await sleep(600);
      const strip = await evaluate(`(f => f && f.getClientRects().length ? { y: getComputedStyle(f).overflowY, extra: f.scrollHeight - f.clientHeight } : null)(document.querySelector('.editor-filmstrip'))`);
      check(strip && (strip.y === 'hidden' || strip.extra <= 0), 'editor243: the upright filmstrip scrolls up and down too ' + JSON.stringify(strip));
    } else problems.push('editor243: the editor did not open on the upright tablet');
    await call('Emulation.setTouchEmulationEnabled', { enabled: false }); await call('Emulation.clearDeviceMetricsOverride');
    });

    await part('present241', 2, async () => {
    // ---- Round 241 presenting: the board on B / W, the tablet confidence monitor, reconnect on a short screen, 24 px targets, the venn glow, the reading view, Settings at 200%
    const openAt = async (width, height, query = '', hash = '', touch = false, screen = null) => {
      await call('Emulation.setDeviceMetricsOverride', Object.assign({ width, height, deviceScaleFactor: 1, mobile: touch }, screen ? { screenWidth: screen[0], screenHeight: screen[1] } : {}));
      await call('Emulation.setTouchEmulationEnabled', { enabled: touch, maxTouchPoints: 5 });
      await evaluate(`try { localStorage.clear(); sessionStorage.clear(); Storage.prototype.setItem = () => {}; } catch (e) {} 1`);   // (the page that goes writes nothing more: no talk place, clock or hold comes back)
      await call('Page.navigate', { url: pathToFileURL(page).href + query + hash });
      if (!await waitFor(PAGE_STARTED, 60000)) return false;
      await sleep(1500); await evaluate(`document.body.focus(); 1`);
      return true;
    };
    const openPresenter = async (width, height, touch = false, screen = null) => { if (!await openAt(width, height, '', '', touch, screen)) return false; await press('p'); await sleep(1500); return !!await evaluate(`!!document.querySelector('.presenter-tools')`); };
    const pressKey = async (key, code, keyCode) => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', key, code, windowsVirtualKeyCode: keyCode }); await call('Input.dispatchKeyEvent', { type: 'char', key, text: key }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: keyCode }); await sleep(250); };
    const lineOnStage = async () => { const box = await evaluate(`(r => [r.x, r.y, r.width, r.height])(document.getElementById('stage').getBoundingClientRect())`); await drag(box[0] + box[2] * .3, box[1] + box[3] * .4, box[0] + box[2] * .6, box[1] + box[3] * .5, 10); };
    // 1. B and W with the pen: the lines show on the board above the blank, the key list shows over it; the board's lines are its own
    for (const key of ['w', 'b']) {
      if (!await openAt(1366, 768)) { problems.push('present 241: the page did not open'); break; }
      await press(key); await press('d'); await lineOnStage();
      const board = await evaluate(`(() => { const layer = document.querySelector('.ink-layer'), r = layer.getBoundingClientRect(), path = layer.querySelector('path'); const p = path && path.getBoundingClientRect(); return { paths: layer.querySelectorAll('path').length, board: document.getElementById('stage').classList.contains('is-board'), top: p ? document.elementFromPoint(p.x + p.width / 2, p.y + p.height / 2)?.closest('.ink-layer') === layer : false, bg: getComputedStyle(layer).backgroundColor }; })()`);
      check(board.paths >= 1 && board.board && board.top && board.bg === (key === 'w' ? 'rgb(255, 255, 255)' : 'rgb(0, 0, 0)'), 'present 241 PR1 ' + key.toUpperCase() + ' + pen: the line is not seen on the board ' + JSON.stringify(board));
      const above = await evaluate(`(() => { const stage = document.getElementById('stage'), parts = ['media-captions', 'cam-bubble', 'picture-popout'].map(name => { const e = document.createElement('div'); e.className = name; e.textContent = 'x'; stage.appendChild(e); return e; }); const seen = parts.filter(e => getComputedStyle(e).visibility !== 'hidden').map(e => e.className); parts.forEach(e => e.remove()); return seen; })()`);
      check(above.length === 0, 'final 241: stage parts show above the board on ' + key.toUpperCase() + ': ' + JSON.stringify(above));
      const offers = await evaluate(`(() => { document.getElementById('btnSettings').click(); const o = { pdf: !document.getElementById('btnPrintInk').hidden, clear: !document.getElementById('btnClearInk').hidden }; document.getElementById('btnCloseSettings').click(); return o; })()`); await sleep(300);
      check(!offers.pdf && offers.clear, 'final 241: with only the board\'s lines, Settings offers Save drawings as a PDF (it prints none) or no Clear ' + JSON.stringify(offers));
      await evaluate(`document.body.focus(); 1`);
      await pressKey('?', 'Slash', 191);
      const keys = await evaluate(`(e => { if (!e || e.hidden) return false; const r = e.getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + 30)?.closest('.viewer-keys') === e; })(document.querySelector('.viewer-keys'))`);
      check(keys, 'present 241 PR1 ' + key.toUpperCase() + ': the key list does not show over the board');
      await press('Escape'); await press('Escape'); await press(key);
      const slide = await evaluate(`({ paths: document.querySelectorAll('.ink-layer path').length, board: document.getElementById('stage').classList.contains('is-board') })`);
      check(slide.paths === 0 && !slide.board, 'present 241 PR1: the board\'s lines stay on the slide after ' + key.toUpperCase() + ' ' + JSON.stringify(slide));
    }
    // 2. the tablet confidence monitor (768 x 1024 upright, a mouse): the time card on top, the slide and the notes the full width, no empty band over 24 px; Start and Hold move nothing (also at 1366)
    const BANDS = `(() => { const v = document.querySelector('.presenter-view'), pad = parseFloat(getComputedStyle(v).paddingTop), foot = parseFloat(getComputedStyle(v).paddingBottom), box = v.getBoundingClientRect();
      const items = [...v.querySelectorAll(':scope > *, .presenter-side > *')].filter(e => !e.matches('.presenter-side, .presenter-drawer, .presenter-window-pop, .presenter-phone-nav') && getComputedStyle(e).display !== 'none').map(e => e.getBoundingClientRect()).filter(r => r.height > 0 && r.width > 0).sort((a, b) => a.top - b.top);
      let bottom = box.top + pad, worst = 0; items.forEach(r => { worst = Math.max(worst, r.top - bottom); bottom = Math.max(bottom, r.bottom); }); return Math.round(Math.max(worst, box.bottom - foot - bottom)); })()`;
    const PLACES = `[...document.querySelectorAll('.presenter-main, .presenter-top, .presenter-next-row, .presenter-notes-pane, .presenter-setup-slot, .presenter-speaker, .presenter-upnext, .presenter-controls, .presenter-tools > button')].map(e => (r => [r.x, r.y, r.width, r.height].map(Math.round).join(','))(e.getBoundingClientRect())).join(' ')`;
    for (const [width, height] of [[768, 1024], [1366, 768]]) {
      if (!await openPresenter(width, height)) { problems.push('present 241 PR2: the presenter view did not open at ' + width); continue; }
      if (width === 768) {
        const look = await evaluate(`(() => { const r = s => document.querySelector(s).getBoundingClientRect(); return { top: r('.presenter-top').top < r('.presenter-main').top, notes: r('.presenter-notes-pane').top >= r('.presenter-main').bottom && r('.presenter-notes-pane').width > innerWidth * .9, notesHigh: Math.round(r('.presenter-notes-pane').height), over: document.querySelector('.presenter-view').scrollHeight - document.querySelector('.presenter-view').clientHeight }; })()`);
        check(look.top && look.notes && look.notesHigh >= 200 && look.over <= 0, 'present 241 PR2 768x1024: not a confidence monitor (time card on top, full-width notes under the slide) ' + JSON.stringify(look));
      }
      const band = await evaluate(BANDS);
      check(band <= 24, 'present 241 PR2 ' + width + 'x' + height + ': an empty band of ' + band + ' px in the presenter view');
      const before = await evaluate(PLACES);
      await evaluate(`(b => b.textContent.includes('Start') && b.click())(document.querySelector('.presenter-pause')); 1`); await sleep(900);   // (a reload may have kept the running clock and the hold: talkResume)
      const started = await evaluate(PLACES);
      check(started === before, 'present 241 PR2 ' + width + ': Start moved or resized something\n  ' + before + '\n  ' + started);
      await evaluate(`document.querySelector('.presenter-state[data-state="hold"]:not([hidden])') || document.querySelector('.presenter-tools > .presenter-hold').click(); 1`); await sleep(900);
      const held = await evaluate(PLACES);
      check(held === started, 'present 241 PR2 ' + width + ': Hold moved or resized something\n  ' + started + '\n  ' + held);
      if (width === 1366) {   // PR6: Message and Release are 24 px targets
        const stops = await evaluate(`[...document.querySelectorAll('.presenter-states .presenter-state-stop')].filter(b => b.getClientRects().length).map(b => Math.round(b.getBoundingClientRect().height))`);
        check(stops.length >= 2 && stops.every(h => h >= 24), 'present 241 PR6: Message or Release is under 24 px high ' + JSON.stringify(stops));
      }
    }
    // 2b. a phone: 390 x 844 has no band; More covers the Hold strip; 320 x 640 keeps the Next line clear of the tools; Spotlight fits its button at 320 and at 640 x 360
    if (await openPresenter(390, 844, true)) {
      const band = await evaluate(BANDS);
      check(band <= 24, 'present 241 PR2 390x844: an empty band of ' + band + ' px');
      await press('ArrowRight'); await sleep(800);
      await evaluate(`document.querySelector('.presenter-tools > .presenter-hold').click(); 1`); await sleep(800);
      await evaluate(`document.querySelector('.presenter-more').click(); 1`); await sleep(800);
      const sheet = await evaluate(`(() => { const strip = document.querySelector('.presenter-states:not([hidden])'), more = document.querySelector('.presenter-more-panel'); if (!strip) return 'no strip'; const r = strip.getBoundingClientRect(), m = more.getBoundingClientRect(), x = r.x + 20, y = r.y + r.height / 2; if (y < m.top || y > m.bottom || x < m.left || x > m.right) return 'ok'; return document.elementFromPoint(x, y)?.closest('.presenter-more-panel') ? 'ok' : document.elementFromPoint(x, y)?.className; })()`);   // (round 245: the strip is above the slide; where the sheet reaches it, the sheet is on top)
      check(sheet === 'ok', 'present 241 PR4 390x844: the Hold strip shows over the More sheet (' + sheet + ')');
    }
    for (const [width, height, touch] of [[320, 640, true], [640, 360, false]]) {
      if (!await openPresenter(width, height, touch)) continue;
      const fit = await evaluate(`(() => { const label = [...document.querySelectorAll('.presenter-tools > button .presenter-tool-label')].find(l => l.textContent === 'Spotlight'); const next = document.querySelector('.presenter-next-head').getBoundingClientRect(), tools = document.querySelector('.presenter-controls').getBoundingClientRect(); return { cut: label ? label.scrollWidth - label.clientWidth : -1, overlap: Math.round(next.bottom - tools.top) }; })()`);
      check(fit.cut === 0, 'present 241 PR4 ' + width + 'x' + height + ': Spotlight is cut in its button ' + JSON.stringify(fit));
      if (width === 320) check(fit.overlap <= 0, 'present 241 PR4 320x640: the tools cover the Next line ' + JSON.stringify(fit));
    }
    // 3. a short screen: Open (or Reconnect) in the check row opens the audience window even here
    if (await openPresenter(1280, 600, false, [1280, 600])) {
      const opened = await evaluate(`(() => { window.__opened = 0; window.open = () => { window.__opened++; return null; }; const row = document.querySelector('.presenter-checks'); row.insertAdjacentHTML('beforeend', '<button type="button" data-action="reconnect">Open</button>'); row.querySelector('[data-action="reconnect"]').click(); return window.__opened; })()`);
      check(opened === 1, 'present 241 PR3: Open in the check row did not open the audience window on a short screen (' + opened + ')');
    }
    // 4. 24 px targets: Coming up is one Tab stop with arrows; the time bar's chapters are 24 px wide; the rehearsal sheet's words
    if (await openPresenter(1366, 768)) {
      const tiles = await evaluate(`(() => { const t = [...document.querySelectorAll('.presenter-upnext-tile')]; return { count: t.length, stops: t.filter(b => b.tabIndex === 0).length }; })()`);
      check(tiles.count > 1 && tiles.stops === 1, 'present 241 PR6: Coming up is not one Tab stop ' + JSON.stringify(tiles));
      const slideBefore = await evaluate(`document.querySelector('.scene.is-active').dataset.name`);
      await evaluate(`(t => t && t.focus())(document.querySelector('.presenter-upnext-tile[tabindex="0"]')); 1`);
      await press('ArrowRight');
      const moved = await evaluate(`({ on: document.activeElement.matches('.presenter-upnext-tile') && [...document.querySelectorAll('.presenter-upnext-tile')].indexOf(document.activeElement) === 1, slide: document.querySelector('.scene.is-active').dataset.name })`);
      check(moved.on && moved.slide === slideBefore, 'present 241 PR6: → in Coming up did not move along the tiles (or changed the slide) ' + JSON.stringify(moved));
      await call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 }); await sleep(900);   // (with its text: the key that presses a button)
      check(await evaluate(`document.querySelector('.scene.is-active').dataset.name`) !== slideBefore, 'present 241 PR6: Enter on a Coming up tile did not go to that slide');
      const segs = await evaluate(`[...document.querySelectorAll('.presenter-time-seg')].map(s => Math.round(s.getBoundingClientRect().width))`);
      check(segs.length > 1 && segs.every(w => w >= 23.5), 'present 241 PR6: a chapter of the time bar is under 24 px wide ' + JSON.stringify(segs));
    }
    // 5. the venn: "Sweet spot" keeps 4.5:1 during the glow, in all 10 themes (the glow is a rim, the label's background never changes)
    if (await openAt(1366, 768, '?templates=1', '#template-venn')) {
      await waitFor(`document.querySelector('.scene.is-active').dataset.name === 'template-venn'`, 8000); await sleep(1200);
      await press('ArrowRight'); await sleep(1200); await press('ArrowRight'); await sleep(450);
      const glow = await evaluate(`(() => {
        const core = document.querySelector('.scene.is-active .venn-core'), inner = core.querySelector(':scope > div > div'), label = document.querySelector('.scene.is-active .venn-core-label');
        const themes = JSON.parse(document.getElementById('deckThemes').textContent).themes, root = document.documentElement, out = {};
        const px = css => { const c = document.createElement('canvas'); c.width = c.height = 1; const x = c.getContext('2d'); x.fillStyle = css; x.fillRect(0, 0, 1, 1); const d = x.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2]]; };
        const lum = ([r, g, b]) => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
        const ratio = (a, b) => { const [l1, l2] = [lum(a), lum(b)].sort((p, q) => q - p); return (l1 + .05) / (l2 + .05); };
        const glowing = getComputedStyle(inner, '::after').animationName, filters = [core, core.firstElementChild, inner].map(e => getComputedStyle(e).filter).filter(f => f !== 'none');
        const lr = label.getBoundingClientRect(), cx = lr.x + lr.width / 2, cy = lr.y + lr.height / 2, corner = Math.hypot(lr.width / 2, lr.height / 2) / (document.getElementById('stage').getBoundingClientRect().width / 1600);
        Object.entries(themes).forEach(([name, tokens]) => { Object.entries(tokens).forEach(([k, v]) => root.style.setProperty(k, v)); out[name] = Math.round(ratio(px(getComputedStyle(inner).backgroundColor), px(getComputedStyle(label).color)) * 100) / 100; });
        return { glowing, filters, corner: Math.round(corner), out }; })()`);
      check(glow.glowing === 'fx-venn-glow' && !glow.filters.length && glow.corner < 96 && Object.values(glow.out).length === 10 && Object.values(glow.out).every(r => r >= 4.5), 'present 241 PR7: the venn label is under 4.5:1 during the glow ' + JSON.stringify(glow));
    }
    // 6. the reading view at 1366: type of 22 px or more, lines of about 70 characters, the column in the middle
    if (await openAt(1366, 768, '?view=reading')) {
      await sleep(800);
      const text = await evaluate(`(() => { const p = [...document.querySelectorAll('.rv-page > p:not(.rv-count)')][0], page = document.querySelector('.rv-page'), r = p.getBoundingClientRect(), pr = page.getBoundingClientRect(); const size = parseFloat(getComputedStyle(p).fontSize); const c = document.createElement('canvas').getContext('2d'); c.font = getComputedStyle(p).font; const ch = c.measureText('abcdefghijklmnopqrstuvwxyz ').width / 27; return { size: Math.round(size), chars: Math.round(r.width / ch), centre: Math.round(Math.abs((r.left + r.right) / 2 - (pr.left + pr.right) / 2)) }; })()`);
      check(text.size >= 22 && text.chars >= 55 && text.chars <= 85 && text.centre <= 20, 'present 241 PR8: the reading view at 1366 is not large, ~70 characters a line, in the middle ' + JSON.stringify(text));
    }
    // 7. Settings at 200% (675 x 308): Close stays in view (24 px or more) after Tab went deep into a page; the page list is a tab list
    if (await openAt(675, 308)) {
      await press('s'); await sleep(1000);
      for (let i = 0; i < 25; i++) await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 }).then(() => call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 }));
      await sleep(500);
      const close = await evaluate(`(() => { const shown = [document.getElementById('btnCloseSettings'), document.querySelector('.settings-pin-close')].filter(b => b && b.getClientRects().length).map(b => { const r = b.getBoundingClientRect(); return { w: r.width, h: r.height, hit: document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === b, label: b.getAttribute('aria-label') }; }).filter(b => b.hit && b.w >= 24 && b.h >= 24 && b.label); const nav = document.getElementById('settingsNav'), tab = nav.querySelector('[aria-selected="true"]'); return { close: shown.length, tablist: nav.getAttribute('role') === 'tablist' && !!tab && document.getElementById(tab.getAttribute('aria-controls'))?.getAttribute('role') === 'tabpanel' }; })()`);
      check(close.close >= 1 && close.tablist, 'present 241 PR5: Settings at 675x308 has no visible Close of 24 px, or its page list is no tab list ' + JSON.stringify(close));
      await press('Escape'); await sleep(500);
    }
    await viewport(1366, 768);
    await call('Emulation.setTouchEmulationEnabled', { enabled: false });
    });

    await part('present243', 6, async () => {
    // ---- Round 243 presenting: the live frame (LIVE / HELD), a recorded run's state, the quiet Live line, Esc after a drawer, the backup layout, Tab order, the edge tab, Coming up on a tablet, the chapter bar's hit, the punchline
    const openAt = async (width, height, query = '', hash = '') => {
      await viewport(width, height);
      await touchScreen(false);
      await leavePage(pathToFileURL(page).href + query + hash);
      if (!await waitFor(PAGE_STARTED, 60000)) return false;
      await sleep(1500); await evaluate(`document.body.focus(); 1`);
      return true;
    };
    const openPresenter = async (width, height, query = '', hash = '') => { if (!await openAt(width, height, query, hash)) return false; await press('p'); await sleep(1500); return !!await evaluate(`!!document.querySelector('.presenter-tools')`); };
    const shown = selector => evaluate(`(e => !!e && !e.hidden && e.getClientRects().length > 0)(document.querySelector(${JSON.stringify(selector)}))`);
    const clickTool = word => evaluate(`(b => { if (b) b.click(); return !!b; })([...document.querySelectorAll('.presenter-tools button')].find(b => b.textContent.trim() === ${JSON.stringify(word)}))`);
    const sidePlaces = `[...document.querySelectorAll('.presenter-main, .presenter-top, .presenter-next-row, .presenter-setup-slot, .presenter-speaker, .presenter-upnext, .presenter-controls, .presenter-notes-pane')].map(e => (r => [r.x, r.y, r.width, r.height].map(Math.round).join(','))(e.getBoundingClientRect())).join(' ')`;
    // S-feature: the presenter's slide is framed LIVE (red) while an audience window answers (round 243 final: never without one); Hold makes it HELD (amber) with the hold screen small in the corner; nothing moves
    if (await openPresenter(1366, 768)) {
      await press('ArrowRight'); await sleep(800);
      const alone = await evaluate(`(f => !!f && f.hidden && !f.dataset.room)(document.querySelector('.presenter-main > .presenter-live-frame'))`);
      check(alone, 'present 243 S-feature: the slide is ringed LIVE although no audience window is open');
      const known = new Set((await send('Target.getTargets')).result.targetInfos.map(t => t.targetId));
      await evaluate(`document.querySelector('.presenter-tools button[aria-controls="presenterMorePanel"]').click(); 1`); await sleep(400);
      await evaluate(`[...document.querySelectorAll('#presenterMorePanel button')].find(b => /Connect/.test(b.textContent))?.click(); 1`); await sleep(900);
      await call('Runtime.evaluate', { userGesture: true, expression: `(b => { if (!b) return; const d = b.closest('details'); if (d) d.open = true; b.click(); })(document.querySelector('[data-connect-run="audience"]')); 1` });
      await waitFor(`(f => !!f && f.dataset.room === 'live')(document.querySelector('.presenter-main > .presenter-live-frame'))`, 10000);
      await press('Escape'); await sleep(300); await evaluate(`document.body.focus(); 1`);
      await sleep(2500);   // (the audience window's first answers settle the connection row before the places are measured: what Hold may not move is measured with the audience connected)
      const live = await evaluate(`(f => f && { hidden: f.hidden, room: f.dataset.room, tag: document.querySelector('.presenter-room-tag').textContent, ring: getComputedStyle(f).boxShadow, size: (r => Math.round(r.width) + 'x' + Math.round(r.height))(document.querySelector('.presenter-room-tag').getBoundingClientRect()) })(document.querySelector('.presenter-main > .presenter-live-frame'))`);   // (round 245: the LIVE / HELD tag is in the status strip above the slide)
      const before = await evaluate(sidePlaces);
      await clickTool('Hold'); await sleep(900);
      const held = await evaluate(`(f => f && { room: f.dataset.room, tag: document.querySelector('.presenter-room-tag').textContent, size: (r => Math.round(r.width) + 'x' + Math.round(r.height))(document.querySelector('.presenter-room-tag').getBoundingClientRect()), hold: /^Hold screen: /.test((document.querySelector('.presenter-room .presenter-state[data-state="hold"]:not([hidden]) .presenter-state-word') || {}).textContent || '') && !f.children.length })(document.querySelector('.presenter-main > .presenter-live-frame'))`);   // (round 245: the hold screen's words once, in the strip; nothing inside the frame)
      const after = await evaluate(sidePlaces);
      await clickTool('Release'); await sleep(700);
      const back = await evaluate(`(f => f && f.dataset.room)(document.querySelector('.presenter-live-frame'))`);
      check(live && !live.hidden && live.room === 'live' && live.tag === 'Live' && /31, 158, 140/.test(live.ring) && !/198, 42, 47/.test(live.ring) && held && held.room === 'held' && held.tag === 'Held' && held.hold && live.size === held.size && before === after && back === 'live',
        'present 243 S-feature: the live frame (round 303: one teal line LIVE, amber HELD with the hold screen) or Hold moved something ' + JSON.stringify({ live, held, back, moved: before !== after && [before, after] }));
      for (const t of (await send('Target.getTargets')).result.targetInfos) if (t.type === 'page' && !known.has(t.targetId)) await send('Target.closeTarget', { targetId: t.targetId }).catch(() => {});
    }
    // S2: Set up › Yes, record: a quiet "Recording run" state once the talk runs (not "Rehearsing")
    if (await openPresenter(1366, 768)) {
      await evaluate(`document.querySelector('.rehearse-ask-yes')?.click(); 1`); await sleep(300);
      await press('ArrowRight'); await sleep(900);
      const rec = await evaluate(`(s => s && { shown: !s.hidden && s.getClientRects().length > 0, word: s.querySelector('.presenter-state-word').textContent.trim(), rehearse: !document.querySelector('.presenter-state[data-state="rehearse"]').hidden })(document.querySelector('.presenter-state[data-state="recording"]'))`);   // (round 246: the chip also holds its short words for a short strip)
      check(rec && rec.shown && rec.word === 'Recording run' && !rec.rehearse, 'present 243 S2: a recorded run shows no "Recording run" state ' + JSON.stringify(rec));
    }
    // S3: the clock runs and a drawer is open: the Esc that closes it shows the chip, the next Esc leaves (two presses, not three)
    if (await openPresenter(1366, 768)) {
      await evaluate(`(b => b.textContent.includes('Start') && b.click())(document.querySelector('.presenter-pause')); 1`); await sleep(600);
      await evaluate(`document.querySelector('.presenter-open-drawer[data-drawer="keys-drawer"]').click(); 1`); await sleep(600);
      const drawer = await evaluate(`!!document.querySelector('.keys-drawer.is-open')`);
      await press('Escape'); await sleep(300);
      const first = { open: !!await evaluate(`!!document.querySelector('.presenter-tools')`), drawer: await evaluate(`!!document.querySelector('.keys-drawer.is-open')`), chip: await shown('.presenter-esc-chip') };
      await press('Escape'); await sleep(400);
      const gone = !await evaluate(`!!document.querySelector('.presenter-tools')`);
      check(drawer && first.open && !first.drawer && first.chip && gone, 'present 243 S3: the Esc that closes a drawer does not show the chip, or a second Esc does not leave ' + JSON.stringify({ drawer, first, gone }));
    }
    // S4: ?templates=1: Next goes on from the backup layout (it is one layout among the others there)
    if (await openAt(1366, 768, '?templates=1', '#template-backup')) {
      const at = await evaluate(`document.querySelector('#stage > section.scene.is-active').dataset.name`);
      await press('ArrowRight'); await sleep(1200);
      const next = await evaluate(`document.querySelector('#stage > section.scene.is-active').dataset.name`);
      check(at === 'template-backup' && next !== at, 'present 243 S4: Next does nothing on the backup layout with ?templates=1 ' + JSON.stringify({ at, next }));
    }
    // S5 + S6: Tab meets the top bar before the notes' buttons; the Chapters edge tab ends at the window's edge (its focus ring whole)
    if (await openPresenter(1366, 768)) {
      const order = await evaluate(`(() => { const all = [...document.querySelectorAll('.presenter-view button, .presenter-view select, .presenter-view input')].filter(e => e.getClientRects().length && !e.disabled && e.tabIndex >= 0 && !e.closest('[inert], .presenter-drawer')); const at = s => all.findIndex(e => e.matches(s)); return { head: at('.presenter-head button'), notes: at('.notes-smaller') }; })()`);
      const tab = await evaluate(`(b => { const r = b.getBoundingClientRect(); return { right: Math.round(r.right), width: innerWidth }; })(document.querySelector('.chapters-drawer .presenter-drawer-tab'))`);
      check(order.head >= 0 && order.notes > order.head && tab.right <= tab.width, 'present 243 S5/S6: Tab order (top bar first) or the edge tab past the window ' + JSON.stringify({ order, tab }));
    }
    // S8: a tablet upright (768 x 1024, nl): Coming up shows a row of the next slides (round 246 S9: one line of their titles, so the notes get the room for more lines), never an empty band
    if (await openPresenter(768, 1024, '?lang=nl')) {
      await press('ArrowRight'); await sleep(1200);
      const strip = await evaluate(`(s => ({ compact: s.classList.contains('is-compact'), height: Math.round(s.getBoundingClientRect().height), tiles: [...s.querySelectorAll('.presenter-upnext-tile')].filter(t => t.getClientRects().length && t.getBoundingClientRect().width >= 60 && t.textContent.trim()).length, notes: Math.round(document.querySelector('.presenter-notes-pane').getBoundingClientRect().height), over: document.querySelector('.presenter-view').scrollHeight - document.querySelector('.presenter-view').clientHeight }))(document.querySelector('.presenter-upnext'))`);
      check(strip.compact && strip.height >= 46 && strip.tiles >= 3 && strip.notes >= 200 && strip.over <= 1, 'present 243 S8: Coming up is no row of the next slides at 768 x 1024, or the notes stay short ' + JSON.stringify(strip));
    }
    // S1: the chapter bar: a segment is no target of its own (pointer-events none); the bar's hit is at least 24 px high and its middle is the bar
    if (await openAt(1366, 768)) {
      await mouse('mouseMoved', 683, 700, { button: 'none' }); await sleep(500);
      const hit = await evaluate(`(() => { const bar = document.getElementById('chapterBar'), b = [...bar.querySelectorAll('button')].filter(x => x.getClientRects().length)[5], r = b.getBoundingClientRect(), after = getComputedStyle(bar, '::after'), top = parseFloat(after.top), bottom = parseFloat(after.bottom);
        const under = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2), above = document.elementFromPoint(r.left + r.width / 2, bar.getBoundingClientRect().top - 4);
        return { segment: getComputedStyle(b).pointerEvents, high: Math.round(bar.getBoundingClientRect().height - top - bottom), middle: !!under && bar.contains(under), above: !!above && bar.contains(above) }; })()`);
      check(hit.segment === 'none' && hit.high >= 24 && hit.middle && hit.above, 'present 243 S1: the chapter bar is not one target of at least 24 px ' + JSON.stringify(hit));
    }
    // S7: the punchline: the accent word lands within about 1.3 s and glows once; a kinetic sentence's words are at most 240 ms apart
    if (await openAt(1366, 768, '?lang=fr', '#chapter-1')) {
      const land = await evaluate(`(() => { const parts = [...document.querySelectorAll('#stage > section.scene.is-active h2 .highlight .split-part')], last = parts[parts.length - 1], c = getComputedStyle(last), ms = v => v.split(',').map(x => parseFloat(x) * (x.trim().endsWith('ms') ? 1 : 1000)); return { names: c.animationName, ends: ms(c.animationDelay)[0] + ms(c.animationDuration)[0] }; })()`);
      check(/split-mask, split-glow/.test(land.names) && land.ends <= 1300, 'present 243 S7: the chapter heading\'s accent word lands late or does not glow ' + JSON.stringify(land));
    }
    if (await openAt(1366, 768, '', '#every-word')) {
      const kin = await evaluate(`(() => { const el = document.querySelector('#stage > section.scene.is-active .fx-kinetic'); return { step: getComputedStyle(el).getPropertyValue('--kin-step').trim() }; })()`);
      await sleep(1500);
      const landed = await evaluate(`document.querySelector('#stage > section.scene.is-active .fx-kinetic').classList.contains('fx-kinetic-landed')`);
      check(kin.step === '240ms' && landed, 'present 243 S7: the kinetic words are not 240 ms apart or the key word gets no glow ' + JSON.stringify({ kin, landed }));
    }
    // S8 at 1366: with the audience window connected the kept Set up row is no empty band (round 245: its "Set up ›" line stays, Live is the status strip's tag); Hold makes it Held, nothing moves
    if (await openPresenter(1366, 768)) {
      await evaluate(`[...document.querySelectorAll('button')].find(b => /Open audience window/.test(b.textContent))?.click(); 1`);
      await waitFor(`(t => !!t && !t.hidden && t.dataset.room === 'live')(document.querySelector('.presenter-room-tag'))`, 6000);
      await press('ArrowRight'); await sleep(900);
      const line = await evaluate(`(s => s && { shown: !s.hidden && s.getClientRects().length > 0, inSlot: !!s.closest('.presenter-setup-slot'), tag: document.querySelector('.presenter-room-tag').textContent })(document.querySelector('.presenter-setup-open'))`);
      const before = await evaluate(sidePlaces);
      await clickTool('Hold'); await sleep(900);
      const swapped = await evaluate(`({ tag: document.querySelector('.presenter-room-tag').dataset.room, hold: !document.querySelector('.presenter-state[data-state="hold"]').hidden })`);
      const after = await evaluate(sidePlaces);
      await clickTool('Release'); await sleep(600);
      check(line && line.shown && line.inSlot && line.tag === 'Live' && swapped.tag === 'held' && swapped.hold && before === after, 'present 243 S8: the kept row at 1366 is an empty band, the strip says no Live, or Hold moved something ' + JSON.stringify({ line, swapped, moved: before !== after }));
    }
    // (the part leaves no presenter view or audience window behind, as present242 does)
    await evaluate(`addEventListener('pagehide', () => { try { sessionStorage.clear(); localStorage.clear(); } catch (e) {} }); 1`);
    { const self = ((await call('Target.getTargetInfo')).result || {}).targetInfo || {};
      for (const t of (await send('Target.getTargets')).result.targetInfos) if (t.type === 'page' && t.targetId !== self.targetId && /Presentation\.html/.test(t.url)) await send('Target.closeTarget', { targetId: t.targetId }).catch(() => {}); }
  });
    await part('present242', 7, async () => {
    // ---- Round 242 presenting: talk-safe Esc, focus after Find and the drawers' keys, Ctrl+K, the audience's full screen pill, the Next picture as the slide opens, the phone's click count, the chapter bar's mouse target, one Hold at 200%
    const openAt = async (width, height, query = '', hash = '', touch = false) => {
      await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: touch });
      await call('Emulation.setTouchEmulationEnabled', { enabled: touch, maxTouchPoints: 5 });
      await evaluate(`try { localStorage.clear(); sessionStorage.clear(); Storage.prototype.setItem = () => {}; } catch (e) {} 1`);
      await call('Page.navigate', { url: pathToFileURL(page).href + query + hash });
      if (!await waitFor(PAGE_STARTED, 60000)) return false;
      await sleep(1500); await evaluate(`document.body.focus(); 1`);
      return true;
    };
    const openPresenter = async (width, height, hash = '') => { if (!await openAt(width, height, '', hash)) return false; await press('p'); await sleep(1500); return !!await evaluate(`!!document.querySelector('.presenter-tools')`); };
    const ctrlK = async () => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers: 2, key: 'k', code: 'KeyK', windowsVirtualKeyCode: 75 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers: 2, key: 'k', code: 'KeyK', windowsVirtualKeyCode: 75 }); await sleep(400); };
    const shown = selector => evaluate(`(e => !!e && !e.hidden && e.getClientRects().length > 0)(document.querySelector(${JSON.stringify(selector)}))`);
    const enter = async () => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 }); await call('Input.dispatchKeyEvent', { type: 'char', key: 'Enter', text: '\r' }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 }); await sleep(400); };   // (a button pressed by the keyboard: its click comes with the char)
    const open = () => evaluate(`!!document.querySelector('.presenter-tools')`);
    // S1: nothing runs: one Esc closes; the clock runs: the first Esc shows the chip and keeps the view, it goes after 2 s, then two quick Escs close
    if (await openPresenter(1366, 768)) {
      await press('Escape'); await sleep(400);
      check(!await open(), 'present 242 S1: with the clock stopped, Esc does not close the presenter view');
    }
    if (await openPresenter(1366, 768)) {
      await evaluate(`(b => b.textContent.includes('Start') && b.click())(document.querySelector('.presenter-pause')); 1`); await sleep(600);
      await press('Escape'); await sleep(200);
      const first = { open: await open(), chip: await shown('.presenter-esc-chip') };
      await sleep(2300);
      const later = { open: await open(), chip: await shown('.presenter-esc-chip') };
      await press('Escape'); await press('ArrowRight'); await press('Escape'); await sleep(200);
      const between = await open();
      await press('Escape'); await sleep(400);
      check(first.open && first.chip && later.open && !later.chip && between && !await open(), 'present 242 S1: talk-safe Esc (chip, kept, chip gone after 2 s, another key between asks again, Esc Esc closes) ' + JSON.stringify({ first, later, between }));
    }
    // round 242 final: holding Esc (the key's repeats) never closes the view; the chip is said once through the live region, not as a status made with its words in it
    if (await openPresenter(1366, 768)) {
      await evaluate(`(b => b.textContent.includes('Start') && b.click())(document.querySelector('.presenter-pause')); 1`); await sleep(600);
      await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
      for (let i = 0; i < 6; i++) { await sleep(60); await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27, autoRepeat: true }); }
      await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 }); await sleep(300);
      const held = await evaluate(`({ open: !!document.querySelector('.presenter-tools'), role: (c => c && c.getAttribute('role'))(document.querySelector('.presenter-esc-chip')), hidden: (c => c && c.getAttribute('aria-hidden'))(document.querySelector('.presenter-esc-chip')), said: (r => r ? r.textContent : '')(document.getElementById('srAnnouncer')) })`);
      check(held.open && !held.role && held.hidden === 'true' && /Esc again/i.test(held.said), 'present 242 final: holding Esc closed the presenter view, or the chip is a status made with its words (not said once) ' + JSON.stringify(held));
      await press('Escape'); await sleep(400);
    }
    // S2 + S4: Find from More by the keyboard: Esc gives the keyboard back to More; Ctrl+K opens Find, Ctrl+K again closes it; "/" and Esc: never the body
    if (await openPresenter(1366, 768)) {
      await evaluate(`document.querySelector('.presenter-tools .presenter-more').focus(); 1`); await enter();
      await evaluate(`document.querySelector('.presenter-more-panel .presenter-search')?.focus(); 1`); await enter();
      const searching = await shown('.qa-search');
      await press('Escape'); await sleep(300);
      const back = await evaluate(`document.activeElement && document.activeElement.matches('.presenter-more') ? 'more' : document.activeElement.tagName + '.' + document.activeElement.className`);
      check(searching && back === 'more', 'present 242 S2: Esc in Find (opened from More) does not give the keyboard back to More: ' + back);
      await evaluate(`document.body.focus(); 1`);
      await ctrlK();
      const byK = await shown('.qa-search') && await evaluate(`document.activeElement.matches('.qa-input')`);
      await ctrlK();
      const closedK = !await shown('.qa-search') && await evaluate(`document.activeElement !== document.body`);
      check(byK && closedK, 'present 242 S4: Ctrl+K does not open and close the private Find in the presenter view ' + JSON.stringify({ byK, closedK }));
      // S3: G puts the keyboard on the current slide's card; the arrows move in the grid, not the talk; G again gives the keys back to the slides
      await evaluate(`document.activeElement && document.activeElement.blur(); document.body.focus(); 1`);
      const before = await evaluate(`document.querySelector('#stage > section.scene.is-active').dataset.name`);
      await press('g'); await sleep(600);
      const onCard = await evaluate(`!!document.activeElement.closest('.slides-drawer') && document.activeElement.matches('.slide-card.is-current')`);
      await press('ArrowRight'); await sleep(300);
      const moved = await evaluate(`document.querySelector('#stage > section.scene.is-active').dataset.name`) !== before;
      await press('g'); await sleep(500);
      const after = await evaluate(`({ inDrawer: !!document.activeElement.closest('.presenter-drawer'), onButton: document.activeElement.matches('button') })`);
      check(onCard && !moved && !after.inDrawer && !after.onButton, 'present 242 S3: G does not move the keyboard into the slide list and back ' + JSON.stringify({ onCard, moved, after }));
    }
    // S7: the Next picture shows the next slide as it opens (coach: no tick shown) with a chip "4 clicks"
    if (await openPresenter(1366, 768, '#cockpit-timer')) {   // (round 254: the slide before coach)
      for (let i = 0; i < 8 && await evaluate(`document.querySelector('.presenter-next-row .presenter-label > span[data-ui]').dataset.ui !== 'presenter.nextLabel'`); i++) { await press('ArrowRight'); await sleep(400); }
      await sleep(800);
      const next = await evaluate(`(() => { const box = document.querySelector('.presenter-preview'), copy = box.querySelector(':scope > .presenter-preview-stage:last-of-type > section'), chip = box.querySelector('.presenter-preview-clicks');
        return { slide: copy && copy.dataset.name, revealed: copy ? copy.querySelectorAll('[data-reveal-step].is-revealed').length : -1, ticked: copy ? [...copy.querySelectorAll('[data-reveal-effect="tick"]')].filter(li => getComputedStyle(li, '::before').content.includes('✓')).length : -1, steps: copy ? copy.querySelectorAll('[data-reveal-step]').length : -1, chip: chip ? chip.textContent : '' }; })()`);
      check(next.slide === 'coach' && next.revealed === 0 && next.ticked === 0 && /^\d+ clicks?$/.test(next.chip), 'present 242 S7: the Next picture is not the next slide as it opens, with its clicks chip ' + JSON.stringify(next));
    }
    // S9: the chapter bar: the mouse 5 px under (at the window's edge: over) the slim bar (the 9 px segments are no target of their own) points at the nearest segment and a click goes there
    if (await openAt(1366, 768)) {
      await mouse('mouseMoved', 683, 700, { button: 'none' }); await sleep(500);
      const spot = await evaluate(`(() => { const bs = [...document.querySelectorAll('#chapterBar > .chapter-item > button')].filter(b => b.getClientRects().length), a = bs[9].getBoundingClientRect(), b = bs[10].getBoundingClientRect(); return { x: Math.round(b.left + b.width / 2), y: Math.round(a.bottom + 5 < innerHeight ? a.bottom + 5 : a.top - 5) }; })()`);   // (round 292: the bar lies at the window's bottom edge: then 5 px over the segment, in the bar's target under the pill)
      await mouse('mouseMoved', spot.x, spot.y, { button: 'none' }); await sleep(300);
      const pointed = await evaluate(`[...document.querySelectorAll('#chapterBar > .chapter-item > button')].findIndex(b => b.classList.contains('is-pointed'))`);
      await mouse('mousePressed', spot.x, spot.y); await mouse('mouseReleased', spot.x, spot.y); await sleep(900);
      const at = await evaluate(`[...document.querySelectorAll('#stage > section.scene')].findIndex(s => s.classList.contains('is-active'))`);
      check(pointed === 10 && at === 10, 'present 242 S9: the mouse under the bar does not point at and go to the nearest segment ' + JSON.stringify({ pointed, at }));
    }
    // S5: the audience window's full screen pill hides over a black screen and the hold screen, and shows again after
    if (await openAt(1366, 768, '?audience=1')) {
      const look = () => evaluate(`(e => !!e && getComputedStyle(e).display !== 'none')(document.querySelector('.fullscreen-hint'))`);
      const plain = await look();
      await evaluate(`document.getElementById('deck').classList.add('is-blank'); 1`); await sleep(100); const black = await look();
      await evaluate(`document.getElementById('deck').classList.remove('is-blank'); const h = document.createElement('div'); h.className = 'hold-screen'; document.getElementById('deck').appendChild(h); 1`); await sleep(100); const held = await look();
      await evaluate(`document.querySelector('#deck > .hold-screen').remove(); 1`); await sleep(100); const again = await look();
      check(plain && !black && !held && again, 'present 242 S5: the audience full screen pill does not hide over black and hold ' + JSON.stringify({ plain, black, held, again }));
    }
    // S8: the phone viewer's bar counts the slide's parts ("part 2 of 5", round 243)
    if (await openAt(390, 844, '', '#coach', true)) {
      await press('ArrowRight'); await sleep(700);
      const counter = await evaluate(`document.getElementById('slideCounter').textContent`);
      check(/part 2 of \d/.test(counter), 'present 242 S8: the phone bar does not count the slide\'s parts: ' + counter);
    }
    // S10: 683 x 384 (a 1366 screen at 200%) with an audience window: Hold shows once (by the thumb); Hold moves nothing
    if (await openPresenter(683, 384)) {
      const known = new Set((await send('Target.getTargets')).result.targetInfos.map(t => t.targetId));
      await call('Runtime.evaluate', { userGesture: true, expression: `(b => b && b.click())([...document.querySelectorAll('.presenter-view button')].find(b => /Open audience window/.test(b.textContent))); 1` });
      await sleep(4000);
      const holds = await evaluate(`[...document.querySelectorAll('.presenter-tools > .presenter-hold, .presenter-phone-hold')].filter(e => e.getClientRects().length).map(e => e.className)`);
      const PLACES = `[...document.querySelectorAll('.presenter-main, .presenter-top, .presenter-next-row, .presenter-notes-pane, .presenter-tools > button, .presenter-phone-nav button')].filter(e => e.getClientRects().length).map(e => (r => [r.x, r.y, r.width, r.height].map(Math.round).join(','))(e.getBoundingClientRect())).join(' ')`;
      const before = await evaluate(PLACES);
      await evaluate(`document.querySelector('.presenter-phone-hold').click(); 1`); await sleep(900);
      const held = await evaluate(PLACES);
      check(holds.length === 1 && /presenter-phone-hold/.test(holds[0]), 'present 242 S10: Hold shows ' + holds.length + ' times at 683x384 with an audience window ' + JSON.stringify(holds));
      check(held === before, 'present 242 S10: Hold moved or resized something at 683x384\n  ' + before + '\n  ' + held);
      await evaluate(`document.querySelector('.presenter-phone-hold').click(); 1`); await sleep(400);
      for (const t of (await send('Target.getTargets')).result.targetInfos) if (t.type === 'page' && !known.has(t.targetId)) await send('Target.closeTarget', { targetId: t.targetId }).catch(() => {});
    }
    await viewport(1366, 768);
    await call('Emulation.setTouchEmulationEnabled', { enabled: false });
    });

    await part('final237', 4, async () => {
    // ---- Round 237, final review: the + Insert search takes typed keys; a "No logo" slide has no logo in the picture export and the transition preview; Try again stays on the captions control; the past chapter marks differ from the current one
    const key = async (text, code, vk) => { await call('Input.dispatchKeyEvent', { type: 'keyDown', key: text, code, text, windowsVirtualKeyCode: vk }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: text, code, windowsVirtualKeyCode: vk }); await sleep(60); };
    const html = readFileSync(page, 'utf8'), assetsAt = html.indexOf('id="deckAssets">') + 'id="deckAssets">'.length;
    const redLogo = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200"><rect width="320" height="200" fill="#e00"/></svg>').toString('base64');
    const logoFile = join(folder, 'final-logo.html');   // (a real logo, and the slide "numbers" without it)
    writeFileSync(logoFile, html.slice(0, assetsAt).replace('<img data-asset="img/logo-placeholder.svg" alt="Logo">', '<img data-asset="img/logo-real.svg" alt="Logo">').replace('data-name="numbers" ', 'data-name="numbers" data-hide-logo ') + '\n{"img/logo-real.svg": "data:image/svg+xml;base64,' + redLogo + '", ' + html.slice(assetsAt).replace(/^\s*\{/, ''));
    if (!await startEditor(1366, 768, false, logoFile, 'numbers')) { problems.push('final 237: the editor did not open'); return; }
    // 1. + Insert: real key presses in the search box type, filter, and leave the list open (arrows and letters alike)
    await evaluate(`document.querySelector('[data-action="insert-menu"], .editor-insert-button')?.click(); 1`); await sleep(700);
    if (!await evaluate(`!!document.querySelector('.insert-search')`)) problems.push('final 237: the + Insert list has no search box');
    else {
      await evaluate(`document.querySelector('.insert-search').focus(); 1`);
      for (const [letter, vk] of [['q', 81], ['u', 85], ['o', 79]]) await key(letter, 'Key' + letter.toUpperCase(), vk);
      await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'ArrowLeft', code: 'ArrowLeft', windowsVirtualKeyCode: 37 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'ArrowLeft', code: 'ArrowLeft', windowsVirtualKeyCode: 37 });
      await key('t', 'KeyT', 84); await sleep(300);
      const typed = await evaluate(`({ open: !!document.querySelector('.editor-insert-menu'), value: (document.querySelector('.insert-search') || {}).value, focused: document.activeElement === document.querySelector('.insert-search'), tiles: [...document.querySelectorAll('.editor-insert-menu .gallery-tile:not([hidden])')].map(t => t.title) })`);
      check(typed.open && typed.focused && typed.value === 'quto' && typed.tiles.length < 40, 'final 237: typing in the + Insert search (real key presses) closed the list or lost keys ' + JSON.stringify(typed));
      await press('Escape'); await sleep(500);
      check(await evaluate(`!document.querySelector('.editor-insert-menu')`), 'final 237: Esc in the + Insert search did not close the list');
    }
    // 2. a slide marked "No logo": the picture export and the transition preview build their stages without the logo
    await evaluate(`window.__stages = []; new MutationObserver(records => { for (const record of records) for (const node of record.addedNodes) { if (node.nodeType !== 1) continue; const found = node.matches('.stage') ? [node] : [...node.querySelectorAll('.stage.still-slide, .stage.editor-transition-preview')]; found.forEach(stage => { const logo = stage.querySelector(':scope > .logo'); window.__stages.push({ cls: stage.className, slide: stage.dataset.slide, hide: stage.hasAttribute('data-hide-logo'), logo: !!logo, opacity: logo ? getComputedStyle(logo).opacity : null }); }); } }).observe(document, { childList: true, subtree: true }); 1`);
    await evaluate(`document.querySelector('[data-action="preview-transition"]')?.click(); 1`); await sleep(800);
    await evaluate(`document.body.focus(); 1`); await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers: 2, key: 'k', code: 'KeyK', windowsVirtualKeyCode: 75 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers: 2, key: 'k', code: 'KeyK', windowsVirtualKeyCode: 75 }); await sleep(500);
    await call('Input.insertText', { text: 'Save slides as pictures' }); await sleep(600); await press('Enter'); await sleep(800);
    // (round 287: Ctrl+K finds the pictures as Share and export, opened at the Pictures card with its choice made; its Save opens the pictures window)
    if (await waitFor(`(b => !!b && b.getClientRects().length > 0 && document.querySelector('.share-card[data-card="images"] [data-choice="pictures"]').getAttribute('aria-pressed') === 'true')(document.querySelector('.share-card[data-card="images"] [data-go]'))`, 8000)) { await evaluate(`document.querySelector('.share-card[data-card="images"] [data-go]').click(); 1`); await sleep(800); }
    else problems.push('final 237: Ctrl+K "Save slides as pictures" did not open Share and export at the Pictures card with Pictures chosen');
    await evaluate(`(r => r && r.click())(document.querySelector('.reading-box input[name="scope"][value="current"]')); 1`); await sleep(200);
    await evaluate(`document.querySelector('.pic-go')?.click(); 1`);
    await waitFor(`window.__stages.some(s => /still-slide/.test(s.cls))`, 30000);
    const stages = await evaluate(`window.__stages`);
    const picture = stages.find(s => /still-slide/.test(s.cls)), preview = stages.find(s => /editor-transition-preview/.test(s.cls));
    check(picture && picture.slide === 'numbers' && picture.logo && picture.hide && picture.opacity === '0', 'final 237: the picture export shows the logo on a "No logo" slide ' + JSON.stringify(picture));
    check(preview && preview.slide === 'numbers' && preview.logo && preview.hide && preview.opacity === '0', 'final 237: the transition preview shows the logo on a "No logo" slide ' + JSON.stringify(preview));
    await sleep(1500); await press('Escape'); await sleep(300);
    // 3. the captions: the computer's own recognition fails; Try again stays on the control (Settings), after the message is gone, and works
    await evaluate(`localStorage.clear(); 1`);
    await openDeck({ call, waitFor }, page);
    await evaluate(`const R = window.SpeechRecognition; R.available = async () => 'available'; R.install = async () => true; window.__fail = () => { const r = window.__recognition; if (r && r.started) { r.started = false; r.onerror && r.onerror({ error: 'network' }); r.onend && r.onend(); } return !!r; }; 1`);
    await evaluate(`document.getElementById('btnSettings').click(); 1`); await sleep(800);
    await evaluate(`(b => b && !b.checked && b.click())(document.getElementById('captionsOn')); 1`);
    const heard = await waitFor(`!!window.__recognition && window.__recognition.started`, 8000);
    check(heard, 'final 237: the captions did not start listening on this computer');
    if (heard) {
      await evaluate(`window.__fail(); 1`);
      await sleep(600);
      const failed = await evaluate(`(b => ({ shown: !!b && !b.hidden, label: b && b.textContent, status: document.getElementById('captionsState').textContent, toast: document.querySelectorAll('.toast').length }))(document.getElementById('btnCaptionsDownload'))`);
      check(failed.shown && failed.label === 'Try again' && /Press Try again/.test(failed.status), 'final 237: after the captions on this computer failed there is no Try again on the control ' + JSON.stringify(failed));
      await evaluate(`document.querySelectorAll('.toast').forEach(t => t.remove()); 1`); await sleep(500);   // (the message is gone; the button is not)
      const later = await evaluate(`(b => !!b && !b.hidden && b.textContent === 'Try again')(document.getElementById('btnCaptionsDownload'))`);
      check(later, 'final 237: Try again left the captions control with the message');
      await evaluate(`document.getElementById('btnCaptionsDownload').click(); 1`);
      const again = await waitFor(`!!window.__recognition && window.__recognition.started && document.getElementById('btnCaptionsDownload').hidden`, 6000);
      check(again, 'final 237: Try again did not start the captions on this computer again');
    }
    // 4. the chapter bar: a past mark is not the current one, and every theme keeps 3:1 for it
    await openDeck({ call, waitFor }, page); await evaluate(`location.hash = 'numbers'; 1`); await sleep(1500);
    const marks = await evaluate(`(() => {
      document.head.insertAdjacentHTML('beforeend', '<style>*, *::before, *::after { transition: none !important; }</style>');
      const themes = JSON.parse(document.getElementById('deckThemes').textContent).themes, root = document.documentElement, out = {};
      const px = layers => { const c = document.createElement('canvas'); c.width = c.height = 1; const x = c.getContext('2d'); layers.forEach(l => { x.fillStyle = l; x.fillRect(0, 0, 1, 1); }); const d = x.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2]]; };
      const lum = ([r, g, b]) => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
      const ratio = (a, b) => { const [l1, l2] = [lum(a), lum(b)].sort((p, q) => q - p); return (l1 + .05) / (l2 + .05); };
      const bar = document.querySelector('.controls .chapter-bar'), past = bar.querySelector('button.is-past'), current = bar.querySelector('button.is-current');
      if (!past || !current) return null;
      Object.entries(themes).forEach(([name, tokens]) => { Object.entries(tokens).forEach(([k, v]) => root.style.setProperty(k, v)); const base = tokens['--color-background'], barBg = getComputedStyle(bar).backgroundColor, a = getComputedStyle(past, '::before').backgroundColor, b = getComputedStyle(current, '::before').backgroundColor;
        out[name] = { ratio: Math.round(ratio(px([base, barBg, a]), px([base, barBg])) * 100) / 100, differs: a !== b || getComputedStyle(current, '::before').height !== getComputedStyle(past, '::before').height }; });
      return out; })()`);
    check(marks && Object.keys(marks).length === 10 && Object.values(marks).every(m => m.ratio >= 3 && m.differs), 'final 237: the past chapter marks are under 3:1 or look like the current one ' + JSON.stringify(marks));
    });

    await part('ai241', 2, async () => {
    // ---- Round 241 AI assistant: the proposal as named rows with old and new words (del/ins said by a screen reader), the text outlined on the slide on hover and focus,
    //      a change the request did not name marked, a row that still fails the check unticked, a keys-and-touch pair as one row, an accent kept; Enter asks;
    //      the local model: "Ready to load", the window without Chrome's table, its own status line, the seconds and what it does, "Stopping…" until the worker has ended
    const FAKE_AI241 = `(() => {
      const ask = text => (/Request[^:\\n]*: (.*)/s.exec(text) || [0, ''])[1];
      const rows = { message: 'Four changes.', actions: [{ type: 'rewrite', target: 't0', text: 'HTML presentation creator · demo' }, { type: 'rewrite', target: 't1', text: 'Your whole talk in a single file' },
        { type: 'rewrite', target: 't2', text: 'Slides · Presenter view · Studio' }, { type: 'rewrite', target: 't3', text: 'Press → to begin · E to edit' }, { type: 'rewrite', target: 't4', text: 'Swipe left to begin' }] };
      const session = { inputQuota: 100000, measureInputUsage: async t => t.length / 4, clone: async () => session, destroy() {}, prompt: text => Promise.resolve(JSON.stringify(/diff241/.test(ask(text)) ? rows : { message: '', actions: [] })) };
      window.LanguageModel = { availability: async () => 'available', create: async () => session, params: async () => ({}) };
    })(); 1`;
    const { result: { identifier: stub } } = await call('Page.addScriptToEvaluateOnNewDocument', { source: FAKE_AI241 });
    try {
      if (!await startEditor(1366, 768, false, page, 'title') || !await openPanel()) { problems.push('ai241: the editor or the AI assistant did not open'); return; }
      check(await evaluate(`(t => t && t.tagName === 'H2' && !document.querySelector('.editor-assistant [aria-level]'))(document.getElementById('aiAssistantTitle'))`), 'ai241: the panel title is not a real h2, or a heading still has aria-level');
      check(await evaluate(`document.querySelector('.ai-resize').getBoundingClientRect().width >= 24 && [...document.querySelectorAll('.ai-width')].every(b => /wider|narrower/i.test(b.getAttribute('aria-label')) && b.getBoundingClientRect().width >= 24)`), 'ai241: the resize edge or the width buttons are under 24 px or have no name');
      check(await evaluate(`/slide 1 “Your whole talk in one file”/.test(document.querySelector('.ai-looked').textContent)`), 'ai241: "Looked at" does not name the slide number and its heading: ' + await evaluate(`document.querySelector('.ai-looked').textContent`));
      check(await evaluate(`!!document.querySelector('[data-ai="ask"] kbd') && /Shift\\+Enter/.test(document.getElementById(document.querySelector('.editor-assistant textarea').getAttribute('aria-describedby')).textContent)`), 'ai241: the Ask button does not show its key, or the ask field does not say Shift+Enter');
      // Enter asks; Shift+Enter does not
      await evaluate(`(t => { t.focus(); t.value = 'diff241 rewrite the title'; t.dispatchEvent(new Event('input', { bubbles: true })); })(document.querySelector('.editor-assistant textarea')); 1`);
      await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers: 8, key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers: 8, key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 }); await sleep(600);
      check(await evaluate(`!document.querySelector('.ai-row') && !document.querySelector('.ai-progress').textContent`), 'ai241: Shift+Enter asked');
      await press('Enter');
      if (!await waitFor(`!!document.querySelector('.editor-assistant [data-ai="apply"]')`, 12000)) { problems.push('ai241: Enter in the ask field did not ask (' + await evaluate(`document.querySelector('.ai-progress').textContent`) + ')'); return; }
      const rows = JSON.parse(await evaluate(`JSON.stringify([...document.querySelectorAll('.ai-row')].map(row => ({ name: row.querySelector('.ai-row-name').textContent, picks: row.querySelector('input').dataset.aiPick, checked: row.querySelector('input').checked, extra: row.classList.contains('is-extra'), failed: row.classList.contains('is-failed'),
        del: !!row.querySelector('del .sr-only') && /removed:/.test(row.querySelector('del').textContent), ins: !!row.querySelector('ins .sr-only') && /added:/.test(row.querySelector('ins').textContent), body: row.querySelector('.ai-row-body').textContent, described: (row.querySelector('input').getAttribute('aria-describedby') || '').split(' ').every(id => !!document.getElementById(id)) })))`));
      const named = name => rows.find(row => row.name === name);
      check(rows.length === 4, 'ai241: 5 rewrites with a keys-and-touch pair should be 4 rows: ' + JSON.stringify(rows.map(row => row.name)));
      check(named('Title') && named('Title').checked && !named('Title').extra && named('Title').del && named('Title').ins && /single/.test(named('Title').body), 'ai241: the Title row is missing, unticked, marked, or has no del/ins with "removed:"/"added:": ' + JSON.stringify(named('Title')));
      check(named('Eyebrow') && named('Eyebrow').failed && !named('Eyebrow').checked, 'ai241: the row that still fails the check (same words) is not unticked: ' + JSON.stringify(named('Eyebrow')));
      check(named('Text 3') && named('Text 3').extra && !named('Text 3').checked, 'ai241: a text the request did not name is not marked "Not asked for", or starts ticked (round 242: unticked): ' + JSON.stringify(named('Text 3')));
      check(named('Subtitle (keyboard and touch)') && named('Subtitle (keyboard and touch)').picks.split(' ').length === 2 && /Keyboard:.*Touch:/.test(named('Subtitle (keyboard and touch)').body), 'ai241: the keys-and-touch pair is not one row with two changes: ' + JSON.stringify(rows.map(row => [row.name, row.picks])));
      check(rows.every(row => row.described), 'ai241: a tick box points to a description that is not there');
      // hover outlines the row's text on the slide; focus does too; away: gone
      const boxOf = () => evaluate(`(b => b && !b.hidden ? JSON.parse(JSON.stringify(b.getBoundingClientRect())) : null)(document.querySelector('.ai-target-box'))`);
      const near = (box, selector) => evaluate(`(e => { if (!e || !${JSON.stringify(box)}) return false; const r = e.getBoundingClientRect(), b = ${JSON.stringify(box)}; return b.left <= r.left + 1 && b.top <= r.top + 1 && b.right >= r.right - 1 && b.bottom >= r.bottom - 1 && b.width < r.width + 40; })(document.querySelector(${JSON.stringify(selector)}))`);
      const title = await evaluate(`(r => { const body = document.querySelector('.editor-assistant .ai-body'); body.scrollTop += r.getBoundingClientRect().top - body.getBoundingClientRect().top - 8; const b = r.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; })([...document.querySelectorAll('.ai-row')].find(r => r.querySelector('.ai-row-name').textContent === 'Title'))`);   // (no scrollIntoView: it would scroll the slide area too; the panel's own list scrolls, as a person would, since round 242's rows are taller)
      await mouse('mouseMoved', title[0], title[1], { button: 'none' }); await sleep(400);
      const hovered = await boxOf();
      check(hovered && await near(hovered, '.editor-stage h1'), 'ai241: hovering the Title row did not outline the title on the slide: ' + JSON.stringify(hovered));
      await mouse('mouseMoved', 5, 300, { button: 'none' }); await sleep(300);
      check(!await boxOf(), 'ai241: the outline stayed after the pointer left the rows');
      await evaluate(`[...document.querySelectorAll('.ai-row')].find(r => r.querySelector('.ai-row-name').textContent === 'Text 3').querySelector('input').focus(); 1`); await sleep(300);
      const focused = await boxOf();
      check(focused && await near(focused, '.editor-stage .tagline'), 'ai241: a row with the keyboard did not outline its text: ' + JSON.stringify(focused));
      // (round 293: a new proposal folds the ask field on a 768 px window; the keyboard then leaves the rows for the field when it shows, else for "Ask something else" under them)
      const left = await evaluate(`(f => { const to = f && f.getClientRects().length ? f : document.querySelector('.editor-assistant [data-ai="compose"]'); if (!to) return 'nothing'; to.focus(); return document.activeElement === to && !document.activeElement.closest('.ai-row') ? '' : 'still ' + document.activeElement.className; })(document.querySelector('.editor-assistant textarea'))`); await sleep(300);
      check(!left, 'ai241: the keyboard could not leave the rows: ' + left);
      check(!await boxOf(), 'ai241: the outline stayed after the keyboard left the rows');
      const shot = await call('Page.captureScreenshot', { format: 'png' });
      if (process.env.ASSISTANT_SHOTS) writeFileSync(join(process.env.ASSISTANT_SHOTS, 'ai241-rows.png'), Buffer.from(shot.result.data, 'base64'));
      // Apply: the ticked rows only, the accent kept around the new word, both versions of the pair changed (the "Not asked for" rows ticked by hand first)
      await evaluate(`[...document.querySelectorAll('.ai-row.is-extra')].forEach(r => { const box = r.querySelector('input'); if (!box.checked) box.click(); }); 1`);
      await evaluate(`document.querySelector('[data-ai="apply"]').click(); 1`); await sleep(900);
      const after = JSON.parse(await evaluate(`JSON.stringify({ eyebrow: document.querySelector('.editor-stage .eyebrow').textContent.trim(), h1: document.querySelector('.editor-stage h1').textContent.trim(), accent: (s => s && s.textContent)(document.querySelector('.editor-stage .tagline .highlight')), tagline: document.querySelector('.editor-stage .tagline').textContent.replace(/\\s+/g, ' ').trim(), touch: document.querySelector('.editor-stage .subtitle.on-touch').textContent.trim(), keys: document.querySelector('.editor-stage .subtitle.on-keys').textContent.replace(/\\s+/g, ' ').trim(), caps: document.querySelectorAll('.editor-stage .subtitle.on-keys .key-cap').length })`));
      check(after.h1 === 'Your whole talk in a single file' && after.touch === 'Swipe left to begin' && /to begin/.test(after.keys) && after.caps === 2, 'ai241: Apply did not change the ticked texts (both versions of the pair, key caps kept): ' + JSON.stringify(after));
      check(after.eyebrow === 'HTML presentation creator\u00a0· demo', 'ai241: the unticked row was applied');   // (round 247: the slide's own no-break space before the dot; the unticked rewrite has a plain space)
      check(after.accent === 'Studio' && /Studio$/.test(after.tagline), 'ai241: the rewrite dropped the accent span around the changed last word: ' + JSON.stringify(after));
      await press('Escape'); await sleep(300);
    } finally { await call('Page.removeScriptToEvaluateOnNewDocument', { identifier: stub }).catch(() => {}); }
    // the local model, with a stand-in runtime pack whose answer to "slow241" keeps the worker busy for 5 s after Stop
    const runtime = join(folder, 'local-ai-runtime.js'), model = join(folder, 'stand-in-241.gguf');
    writeFileSync(model, 'GGUF stand-in');
    writeFileSync(runtime, `self.LocalAiRuntime = { wasm: async () => new Uint8Array([0, 97, 115, 109]), Wllama: class {
      async loadModel() {} exit() { return Promise.resolve(); } getLoadedContextInfo() { return { metadata: { 'general.name': 'Stand-in 241' } }; }
      async saveSlotState() { return new Uint8Array([1]); } async restoreSlotState() { return 1; }
      async *createChatCompletion(options) { const last = options.messages[options.messages.length - 1].content; if (/slow241/.test(last)) { yield { prompt_progress: { processed: 1, total: 2 } }; await new Promise(done => setTimeout(done, 7000)); } yield { choices: [{ delta: { content: JSON.stringify({ message: '', answer: '', actions: [] }) } }] }; }
    } };`);
    await leavePage(); await sleep(200);
    if (!await startEditor(1366, 768, false, page, 'title')) { problems.push('ai241: the editor did not open for the local model'); return; }
    await evaluate(`indexedDB.deleteDatabase('deck-local-ai'); 1`); await sleep(300);
    await evaluate(`document.querySelector('#editorMenu-ai').click(); 1`); await sleep(300);
    await evaluate(`(b => b && b.click())(document.querySelector('.editor-menubar-menu [data-command="ai-status"]')); 1`); await sleep(700);
    await evaluate(`(r => r && r.click())(document.querySelector('input[name="ai-provider"][value="local"]')); 1`); await sleep(500);
    const root = (await call('DOM.getDocument', { depth: 0 })).result.root.nodeId, input = (await call('DOM.querySelector', { nodeId: root, selector: '[data-ai-local-files]' })).result.nodeId;
    await call('DOM.setFileInputFiles', { nodeId: input, files: [runtime, model] });
    const kept = await waitFor(`(e => !!e && !!e.getClientRects().length && /^Kept in this browser: /.test(e.textContent))(document.querySelector('.ai-local-kept'))`, 15000);   // (round 244: the one "Kept" line names the files)
    check(kept && await evaluate(`(document.querySelector('.ai-provider').textContent.match(/Kept in this browser/g) || []).length === 1 && ![...document.querySelectorAll('.toast')].some(t => t.getClientRects().length && /Kept/.test(t.textContent))`), 'ai241: picking the files did not say "Kept in this browser" once in the window (or a toast still covers it)');
    check(await evaluate(`[...document.querySelectorAll('.ai-model-facts dd')].some(d => /^Ready to load/.test(d.textContent)) && document.querySelector('.ai-model-live').classList.contains('sr-only')`), 'ai241: the local model not loaded yet does not say "Ready to load", or "Ready" is shown twice: ' + await evaluate(`[...document.querySelectorAll('.ai-model-facts dd')].map(d => d.textContent).join(' | ')`));
    check(await evaluate(`[...document.querySelectorAll('.ai-box .ai-builtin-part')].length >= 3 && [...document.querySelectorAll('.ai-box .ai-builtin-part')].every(p => p.hidden && !p.getClientRects().length) && !document.querySelector('.ai-table').getClientRects().length`), 'ai241: with the local model chosen the window still shows the intro or the table of Chrome');
    await press('Escape'); await sleep(400);
    if (!await openPanel()) { problems.push('ai241: the panel did not open with the local model'); return; }
    await waitFor(`/Ready/.test(document.querySelector('.ai-model-state').textContent)`, 15000); await sleep(800);
    await evaluate(`(t => { t.focus(); t.value = 'slow241'; t.dispatchEvent(new Event('input', { bubbles: true })); })(document.querySelector('.editor-assistant textarea')); 1`);
    await press('Enter');
    const timed = await waitFor(`(e => !e.hidden && /^\\d+ s · /.test(e.textContent))(document.querySelector('.ai-elapsed'))`, 8000);
    check(timed, 'ai241: a long local question shows no seconds and activity: ' + await evaluate(`document.querySelector('.ai-elapsed').textContent`));
    await evaluate(`document.querySelector('[data-ai="stop"]').click(); 1`); await sleep(300);
    const stopping = JSON.parse(await evaluate(`JSON.stringify({ line: document.querySelector('.ai-progress').textContent, ask: document.querySelector('[data-ai="ask"]').disabled, stop: document.querySelector('[data-ai="stop"]').hidden })`));
    check(stopping.line === 'Stopping…' && stopping.ask && stopping.stop, 'ai241: right after Stop the panel should say "Stopping…" with Ask waiting: ' + JSON.stringify(stopping));
    const settled = await waitFor(`document.querySelector('.ai-progress').textContent === 'Stopped.' && !document.querySelector('[data-ai="ask"]').disabled`, 12000);
    check(settled, 'ai241: once the worker ended the panel did not say "Stopped." with Ask ready');
    await press('Escape'); await sleep(300);
    await evaluate(`try { localStorage.removeItem('deck-local-ai.provider'); indexedDB.deleteDatabase('deck-local-ai'); } catch (e) {} 1`);
    });

    await part('phone242', 11, async () => {
    // ---- Round 242 Settings on a phone: the tab list says its direction and drops the panel roles while searching, the compact header keeps a small title, a tab's focus ring is not cut off, Esc from the phone menu's Settings goes back to the ⋯ button
    const openAt = async (width, height, touch) => {
      await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: touch });
      await call('Emulation.setTouchEmulationEnabled', { enabled: touch, maxTouchPoints: 5 });
      if (!await freshPage()) return false;
      await sleep(1500); await evaluate(`document.body.focus(); 1`);
      return true;
    };
    // a phone upright: Settings from the ⋯ menu; Esc returns to ⋯
    if (await openAt(390, 844, true)) {
      await evaluate(`document.getElementById('btnPhoneMore').click(); 1`); await sleep(400);
      await evaluate(`(item => item && item.click())(document.querySelector('.phone-menu [data-opens="btnSettings"], .phone-menu [data-do="settings"]')); 1`); await sleep(900);
      const nav = await evaluate(`(n => ({ orientation: n.getAttribute('aria-orientation'), role: n.getAttribute('role'), open: !document.querySelector('.settings-panel').hidden, panels: [...document.querySelectorAll('.settings-page')].filter(p => p.getAttribute('role') === 'tabpanel').length }))(document.getElementById('settingsNav'))`);
      check(nav.open && nav.role === 'tablist' && nav.orientation === 'horizontal' && nav.panels >= 1, 'phone 242 P10: the phone\'s tab strip is not marked horizontal ' + JSON.stringify(nav));
      // a search shows all pages: no tab panels then
      await evaluate(`(i => { i.value = 'colour'; i.dispatchEvent(new Event('input', { bubbles: true })); })(document.getElementById('settingsSearch')); 1`); await sleep(600);
      const searching = await evaluate(`[...document.querySelectorAll('.settings-page')].filter(p => p.getAttribute('role') === 'tabpanel').length`);
      check(searching === 0, 'phone 242 P10: while searching, ' + searching + ' pages still say tabpanel');
      await evaluate(`(i => { i.value = ''; i.dispatchEvent(new Event('input', { bubbles: true })); })(document.getElementById('settingsSearch')); 1`); await sleep(500);
      check(await evaluate(`[...document.querySelectorAll('.settings-page')].filter(p => p.getAttribute('role') === 'tabpanel').length`) >= 1, 'phone 242 P10: the tab panels do not come back after the search');
      // the compact header keeps a title
      await evaluate(`(s => { s.scrollTop = 400; s.dispatchEvent(new Event('scroll')); })(document.getElementById('settingsSections')); 1`); await sleep(500);
      const compact = await evaluate(`(c => ({ on: c.classList.contains('is-compact'), title: (h => h && h.getClientRects().length > 0 && h.getBoundingClientRect().width > 20)(c.querySelector('.settings-header > h2')) }))(document.querySelector('.settings-card'))`);
      check(!compact.on || compact.title, 'phone 242 P8: the compact Settings header lost its title ' + JSON.stringify(compact));
      await press('Escape'); await sleep(700);
      check(await evaluate(`document.activeElement === document.getElementById('btnPhoneMore')`), 'phone 242 P14: Esc from Settings (opened from the ⋯ menu) does not return to the ⋯ button: ' + await evaluate(`document.activeElement.id || document.activeElement.tagName`));
    } else problems.push('phone 242: the phone page did not open');
    // a wide window: the list is vertical; a landscape phone: the tab's focus ring lies inside the strip
    if (await openAt(1366, 768, false)) {
      await press('s'); await sleep(900);
      check(await evaluate(`document.getElementById('settingsNav').getAttribute('aria-orientation')`) === 'vertical', 'phone 242 P10: the side list of Settings is not marked vertical');
      await press('Escape'); await sleep(400);
    }
    if (await openAt(683, 384, true)) {
      await press('s'); await sleep(900);
      const ring = await evaluate(`(b => { b.focus(); return getComputedStyle(b).outlineOffset; })(document.querySelector('#settingsNav button.is-current'))`);
      check(parseFloat(ring) < 0, 'phone 242 P9: the focused Settings tab\'s ring is outside the scrolling strip (offset ' + ring + ')');
      await press('Escape'); await sleep(400);
    }
    await call('Emulation.setTouchEmulationEnabled', { enabled: false }); await call('Emulation.clearDeviceMetricsOverride');
    });

    await part('ai242', 12, async () => {
    // ---- Round 242 AI assistant: the fix rounds said as a count (never the check's words to the model), "Not asked for" rows unticked, the status line names a text the request
    //      named that got no change and drops a message that only repeats the request, a rewrite in another language than the slide's caught on its own, point and ask on exactly
    //      the selected text (whatever the scope chip says), what was asked against what came back, Try again on one row (the other ticks stay), notes added after the old ones;
    //      the On-device AI window: one listener however often it opens, the kept files named, "Choose other files…", the model's own name, no "Model from" row, focus on the chosen radio
    const FAKE_AI242 = `(() => {
      const ask = text => (/Request[^:\\n]*: (.*)/s.exec(text) || [0, ''])[1], prompts = window.__p242 = [];
      let last = '';
      const answer = text => {
        prompts.push(text);
        const request = ask(text) || last, round = /The editor checked your actions/.test(text);
        if (!round && ask(text)) last = ask(text).split('\\n')[0];
        if (/Try again for t1 only/.test(text)) return { message: '', actions: [{ type: 'rewrite', target: 't1', text: 'Retry title words' }] };
        if (/^fix242/.test(request)) return { message: 'Shorter title.', actions: [{ type: 'rewrite', target: 't1', text: round ? 'One file talk' : 'Your whole talk in one file' }] };
        if (/^extra242/.test(request)) return { message: 'Title shortened.', actions: [{ type: 'rewrite', target: 't0', text: 'Studio demo' }] };
        if (/^lang242/.test(request)) return { message: '', actions: [{ type: 'rewrite', target: 't1', text: 'Je hele talk in een bestand van de dag' }] };
        if (/^two242/.test(request)) return { message: 'Two changes.', actions: [{ type: 'rewrite', target: 't0', text: 'Studio demo' }, { type: 'rewrite', target: 't1', text: 'One file talk' }] };
        const picked = (/Selected: (t\\d+)/.exec(text) || [])[1];
        if (/selected text shorter/.test(request) && picked) return { message: 'Make the selected text shorter', actions: [{ type: 'rewrite', target: picked, text: 'One file talk' }, { type: 'rewrite', target: 't5', text: 'Not this one' }] };
        if (/speaker notes about the selected text/.test(request)) return { message: '', actions: [{ type: 'setNotes', text: 'Point at the title and pause for a moment.' }] };
        return { message: '', actions: [] };
      };
      const session = { inputQuota: 100000, measureInputUsage: async t => t.length / 4, clone: async () => session, destroy() {}, prompt: text => Promise.resolve(JSON.stringify(answer(text))) };
      window.LanguageModel = { availability: async () => 'available', create: async () => session, params: async () => ({}) };
    })(); 1`;
    const { result: { identifier: stub } } = await call('Page.addScriptToEvaluateOnNewDocument', { source: FAKE_AI242 });
    const rowsNow = async () => JSON.parse(await evaluate(`JSON.stringify([...document.querySelectorAll('.ai-row')].map(row => ({ name: row.querySelector('.ai-row-name').textContent, checked: row.querySelector('input').checked, extra: row.classList.contains('is-extra'), failed: row.classList.contains('is-failed'),
      body: row.querySelector('.ai-row-body').textContent, sum: (s => s ? s.textContent : '')(row.querySelector('.ai-row-sum')), off: !!row.querySelector('.ai-row-sum.is-off'), note: (n => n ? n.textContent : '')(row.querySelector('.ai-row-note')), retry: !!row.querySelector('[data-ai-retry]') })))`));
    const status = () => evaluate(`document.querySelector('.ai-progress').textContent`);
    const askAndWait = async text => { await askNow(text); return waitFor(`!!document.querySelector('.editor-assistant [data-ai="apply"]') && !document.querySelector('[data-ai="ask"]').disabled`, 12000); };
    try {
      if (!await startEditor(1366, 768, false, page, 'title') || !await openPanel()) { problems.push('ai242: the editor or the AI assistant did not open'); return; }
      // A1: a fix round is said as a count, never as the words the check gave the model; A3: a message that only repeats the request is left out
      if (!await askAndWait('fix242 make the title shorter')) { problems.push('ai242: the fix round asked nothing back: ' + await status()); return; }
      const log = await evaluate(`[...document.querySelectorAll('.ai-log li:not(.ai-understood)')].map(li => li.textContent)`);   // (round 255: the "Understood as" chips list slide titles, "don’t15 · …"; their menus are checked in ai254 and ai255)
      check(log.some(line => /^Fixed \d problems?\.$/.test(line)) && !log.some(line => /(?<![\p{L}\d])t\d|same words|change them as asked/iu.test(line)), 'ai242: the log should say "Fixed 2 problems." and never the check\'s words to the model: ' + JSON.stringify(log));
      check(/^Done\./.test(await status()), 'ai242: a message that only repeats the request ("Shorter title.") should be left out of the status line: ' + await status());
      let rows = await rowsNow();
      check(rows.length === 1 && rows[0].name === 'Title' && rows[0].checked && /Asked: shorter/.test(rows[0].sum) && /Result: 6 → 3 words/.test(rows[0].sum) && !rows[0].off && rows[0].retry, 'ai242: the Title row should be ticked, say "Asked: shorter · Result: 6 → 3 words" and offer Try again: ' + JSON.stringify(rows));
      // A2 + A3: the request named the Title, only the Eyebrow came back: the row starts unticked and the status line says so (not "Title shortened.")
      await askAndWait('extra242 make the title shorter');
      rows = await rowsNow();
      check(rows.length === 1 && rows[0].name === 'Eyebrow' && rows[0].extra && !rows[0].checked && /did not name/.test(rows[0].note), 'ai242: a "Not asked for" row should start unticked and say why: ' + JSON.stringify(rows));
      check(await status() === 'Title: no change. 1 change to another text, left unticked.', 'ai242: the status line should say the Title got no change: ' + await status());
      await evaluate(`document.querySelector('[data-ai="apply"]').click(); 1`); await sleep(300);
      check(/^Nothing is ticked/.test(await status()) && await evaluate(`document.querySelector('.editor-stage .eyebrow').textContent.trim() !== 'Studio demo'`), 'ai242: Apply with nothing ticked should change nothing and say why: ' + await status());
      // A4: a rewrite in Dutch on an English slide is caught on its own (said in its row's summary), and a request whose language the little words do not tell still asks for the slide's language
      //     (round 242 final: a language problem alone never unticks a row: the detector misreads short texts, so the row stays ticked and its summary says the language)
      await askAndWait('lang242 titel herschrijven');
      rows = await rowsNow();
      check(rows.length === 1 && !rows[0].failed && rows[0].checked && rows[0].off && /words in Dutch, not English/.test(rows[0].sum), 'ai242: a Dutch rewrite on an English slide should be said in its own row (ticked: a language problem alone never unticks it): ' + JSON.stringify(rows));
      check(await evaluate(`window.__p242.some(p => /lang242/.test(p) && /whatever language the request is in/.test(p))`), 'ai242: the first prompt should ask for the slide\'s language whatever the request\'s language');
      // Try again on one row: the other row keeps the tick the person set
      await askAndWait('two242 rewrite the title and the eyebrow');
      await evaluate(`[...document.querySelectorAll('.ai-row')].find(r => r.querySelector('.ai-row-name').textContent === 'Eyebrow').querySelector('input').click(); 1`);
      const asked = await evaluate(`window.__p242.length`);
      if (!await click(`[...document.querySelectorAll('.ai-row')].find(r => r.querySelector('.ai-row-name').textContent === 'Title').querySelector('[data-ai-retry]')`)) { problems.push('ai242: no Try again on the Title row'); return; }
      await waitFor(`/^Tried again/.test(document.querySelector('.ai-progress').textContent) && !document.querySelector('[data-ai="ask"]').disabled`, 8000);
      rows = await rowsNow();
      const title = rows.find(row => row.name === 'Title'), eyebrow = rows.find(row => row.name === 'Eyebrow');
      check(title && /Retry title words/.test(title.body) && title.checked && eyebrow && !eyebrow.checked && /Studio demo/.test(eyebrow.body), 'ai242: Try again should change only the Title row and keep the Eyebrow unticked: ' + JSON.stringify(rows));
      check(await evaluate(`window.__p242.length === ${asked} + 1 && /Try again for t1 only/.test(window.__p242[window.__p242.length - 1])`), 'ai242: Try again should ask once, for t1 only');
      check(await evaluate(`(b => !!b && document.activeElement === b)([...document.querySelectorAll('.ai-row')].find(r => r.querySelector('.ai-row-name').textContent === 'Title').querySelector('[data-ai-retry]'))`), 'ai242: after Try again the keyboard should stay on that row\'s button');
      await evaluate(`document.querySelector('[data-ai="apply"]').click(); 1`); await sleep(900);
      const after = JSON.parse(await evaluate(`JSON.stringify({ h1: document.querySelector('.editor-stage h1').textContent.trim(), eyebrow: document.querySelector('.editor-stage .eyebrow').textContent.trim() })`));
      check(after.h1 === 'Retry title words' && after.eyebrow !== 'Studio demo', 'ai242: Apply after Try again should write the new title and leave the unticked eyebrow: ' + JSON.stringify(after));
      await press('Escape'); await sleep(300);
      // point and ask: the selected text, whatever the scope chip says
      await leavePage(); await sleep(200);
      if (!await startEditor(1366, 768, false, page, 'title') || !await openPanel()) { problems.push('ai242: the editor did not open again'); return; }
      check(await evaluate(`document.querySelector('.ai-point').hidden`), 'ai242: the point-and-ask bar shows with nothing selected');
      await evaluate(`(s => { s.value = 'slide'; s.dispatchEvent(new Event('change', { bubbles: true })); })(document.querySelector('.ai-scope-select')); 1`);
      await click(`document.querySelector('.editor-stage h1')`); await sleep(500);
      const bar = JSON.parse(await evaluate(`JSON.stringify((b => ({ shown: !b.hidden && b.getClientRects().length > 0, label: b.querySelector('.ai-point-label').textContent, buttons: [...b.querySelectorAll('[data-ai-point]')].map(x => x.textContent), small: [...b.querySelectorAll('button')].filter(x => x.getBoundingClientRect().height < 24).length }))(document.querySelector('.ai-point')))`));
      check(bar.shown && /Your whole talk/.test(bar.label) && bar.buttons.join('|') === 'Shorter|Punchier|Translate to Dutch|Notes' && !bar.small, 'ai242: with the title selected the bar should name it and offer Shorter, Punchier, Translate to Dutch and Notes (24 px): ' + JSON.stringify(bar));
      await click(`document.querySelector('[data-ai-point="shorter"]')`);
      await waitFor(`!!document.querySelector('.editor-assistant [data-ai="apply"]') && !document.querySelector('[data-ai="ask"]').disabled`, 12000);
      rows = await rowsNow();
      const prompt = await evaluate(`window.__p242[window.__p242.length - 1]`);
      check(rows.length === 1 && rows[0].name === 'Title' && rows[0].checked && /Asked: shorter/.test(rows[0].sum), 'ai242: Shorter should give one row, for the selected Title: ' + JSON.stringify(rows));
      check(/Selected: t0/.test(prompt) && !/Your whole talk in one file[\s\S]*Studio/.test(prompt) && /Request[^:]*: Make the selected text shorter/.test(prompt), 'ai242: point and ask should send only the selected text, whatever the scope chip says: ' + prompt.slice(0, 400));
      check(await evaluate(`document.querySelector('.editor-assistant textarea').value === 'Make the selected text shorter'`), 'ai242: the ask field should show what was asked');
      if (process.env.ASSISTANT_SHOTS) { await click(`document.querySelector('.editor-stage h1')`); await sleep(400); writeFileSync(join(process.env.ASSISTANT_SHOTS, 'ai242-point.png'), Buffer.from((await call('Page.captureScreenshot', { format: 'png' })).result.data, 'base64')); }
      check(/^Done\./.test(await status()), 'ai242: the model echoing the request should not be the status line: ' + await status());
      // Notes for the selected text: added after the notes the slide has, which keep their keys-only and touch-only lines
      await click(`document.querySelector('.editor-stage h1')`); await sleep(400);
      await click(`document.querySelector('[data-ai-point="notes"]')`);
      await waitFor(`!!document.querySelector('.editor-assistant [data-ai="apply"]') && !document.querySelector('[data-ai="ask"]').disabled`, 12000);
      rows = await rowsNow();
      check(rows.length === 1 && rows[0].name === 'Speaker notes' && /This is a real presentation/.test(rows[0].body) && /Point at the title/.test(rows[0].body) && /Asked: speaker notes/.test(rows[0].sum) && /more words of notes/.test(rows[0].sum), 'ai242: Notes should add to the old notes, with a summary: ' + JSON.stringify(rows));
      await evaluate(`document.querySelector('[data-ai="apply"]').click(); 1`); await sleep(900);
      const notes = JSON.parse(await evaluate(`JSON.stringify((a => [...a.children].map(p => [p.className, p.textContent.slice(0, 20)]))(document.querySelector('.editor-stage section.scene aside.speaker-notes')))`));
      check(notes.length === 4 && notes[1][0] === 'on-keys' && notes[2][0] === 'on-touch' && /Point at the title/.test(notes[3][1]), 'ai242: the notes added for a selected text should keep the old paragraphs and their marks: ' + JSON.stringify(notes));
      await press('Escape'); await sleep(300);
    } finally { await call('Page.removeScriptToEvaluateOnNewDocument', { identifier: stub }).catch(() => {}); }
    // the On-device AI window: one listener however often it opens; the kept files named; the model's own name before it loads; focus goes with the choice
    const runtime = join(folder, 'local-ai-runtime.js'), model = join(folder, 'stand-in-242.gguf');
    const pair = (key, value) => { const k = Buffer.from(key), v = Buffer.from(value), n = b => { const x = Buffer.alloc(8); x.writeBigUInt64LE(BigInt(b)); return x; }, t = Buffer.alloc(4); t.writeUInt32LE(8); return Buffer.concat([n(k.length), k, t, n(v.length), v]); };
    const head = Buffer.alloc(24); head.write('GGUF'); head.writeUInt32LE(3, 4); head.writeBigUInt64LE(0n, 8); head.writeBigUInt64LE(2n, 16);
    writeFileSync(model, Buffer.concat([head, pair('general.architecture', 'granite'), pair('general.name', 'Stand-in 242')]));
    writeFileSync(runtime, `self.LocalAiRuntime = { wasm: async () => new Uint8Array([0, 97, 115, 109]), Wllama: class { async loadModel() {} exit() { return Promise.resolve(); } getLoadedContextInfo() { return { metadata: { 'general.name': 'Stand-in 242' } }; } async saveSlotState() { return new Uint8Array([1]); } async restoreSlotState() { return 1; } async *createChatCompletion() { yield { choices: [{ delta: { content: '{"message":"","answer":"","actions":[]}' } }] }; } } };`);
    await leavePage(); await sleep(200);
    if (!await startEditor(1366, 768, false, page, 'title')) { problems.push('ai242: the editor did not open for the window'); return; }
    await evaluate(`indexedDB.deleteDatabase('deck-local-ai'); 1`); await sleep(300);
    const openWindow = async () => { await evaluate(`document.querySelector('#editorMenu-ai').click(); 1`); await sleep(300); await evaluate(`(b => b && b.click())(document.querySelector('.editor-menubar-menu [data-command="ai-status"]')); 1`); await sleep(500); };
    const listeners = async () => (await call('Runtime.evaluate', { expression: `(getEventListeners(document)['ai-model-state'] || []).length`, includeCommandLineAPI: true, returnByValue: true })).result.result.value;
    await openWindow(); await press('Escape'); await sleep(300);
    const once = await listeners();
    for (let time = 0; time < 7; time++) { await openWindow(); await press('Escape'); await sleep(250); }
    const later = await listeners();
    check(later <= once && once <= 2, 'ai242: opening the On-device AI window 8 times should not add listeners: ' + once + ' then ' + later);
    await openWindow();
    await evaluate(`document.querySelector('input[name="ai-provider"][value="builtin"]').focus(); document.querySelector('input[name="ai-provider"][value="local"]').closest('label').click(); 1`); await sleep(500);
    check(await evaluate(`document.activeElement === document.querySelector('input[name="ai-provider"][value="local"]') && document.activeElement.checked`), 'ai242: after the choice changed the keyboard should be on the chosen radio, not the one left');
    const before = JSON.parse(await evaluate(`JSON.stringify({ kept: document.querySelector('.ai-local-kept').textContent, choose: document.querySelector('.ai-local-choose-text').textContent, help: document.querySelector('.ai-local-set .ai-local-help .editor-note').textContent, rows: [...document.querySelectorAll('.ai-model-facts dt')].map(d => d.textContent) })`));
    check(before.kept === 'No files kept yet.' && before.choose === 'Choose files…' && !/build_ai_runtime|section 17/.test(before.help) && /AI on this computer/.test(before.help) && !before.rows.includes('Model from'), 'ai242: the window before any file: ' + JSON.stringify(before));
    const root = (await call('DOM.getDocument', { depth: 0 })).result.root.nodeId, input = (await call('DOM.querySelector', { nodeId: root, selector: '[data-ai-local-files]' })).result.nodeId;
    await call('DOM.setFileInputFiles', { nodeId: input, files: [runtime, model] });
    await waitFor(`/^Kept in this browser: /.test((document.querySelector('.ai-local-kept') || {}).textContent || '')`, 15000); await sleep(500);
    const kept = JSON.parse(await evaluate(`JSON.stringify({ kept: document.querySelector('.ai-local-kept').textContent, choose: document.querySelector('.ai-local-choose-text').textContent, name: document.querySelector('.ai-model-facts dd').textContent, label: (i => [...(i.getAttribute('aria-labelledby') || '').split(' ')].map(id => (document.getElementById(id) || {}).textContent).join(' '))(document.querySelector('[data-ai-local-files]')) })`));
    check(/local-ai-runtime\.js/.test(kept.kept) && /stand-in-242\.gguf/.test(kept.kept) && kept.choose === 'Choose other files…' && /^Choose other files…/.test(kept.label), 'ai242: once kept, the window should name the files and offer "Choose other files…": ' + JSON.stringify(kept));
    check(kept.name === 'Stand-in 242', 'ai242: the window should use the model\'s own name before it loads, as the panel does: ' + JSON.stringify(kept));
    const shot = await call('Page.captureScreenshot', { format: 'png' });
    if (process.env.ASSISTANT_SHOTS) writeFileSync(join(process.env.ASSISTANT_SHOTS, 'ai242-window.png'), Buffer.from(shot.result.data, 'base64'));
    const room = JSON.parse(await evaluate(`JSON.stringify((d => { const g = d.querySelector('.editor-template-grid').getBoundingClientRect(), b = d.querySelector('.ai-provider').getBoundingClientRect(); return { grid: Math.round(g.width), box: Math.round(b.right - g.left) }; })(document.querySelector('.editor-dialog')))`));
    check(room.box >= room.grid * 0.85, 'ai242: the local model part should use the window\'s width, not leave a third empty: ' + JSON.stringify(room));
    await press('Escape'); await sleep(300);
    await evaluate(`try { localStorage.removeItem('deck-local-ai.provider'); indexedDB.deleteDatabase('deck-local-ai'); } catch (e) {} 1`);
    });

    await part('ai243', 0, async () => {
    // ---- Round 243 AI assistant: Apply and the status line in a footer under the rows (always in view), a row whose words are not what was asked starts unticked,
    //      Shorter that gives back the chapter title is caught, the status line drops a message about the chapter, "6 → 1 word"; in a translated view Translate says
    //      "Translate again from English", its row shows the original, the translation it replaces and the new one, and Keep mine keeps the person's translation;
    //      the On-device AI window opened from Find an action gives the keyboard back to the editor (683x384, 768x1024) and says "Forget both files"
    const FAKE_AI243 = `(() => {
      const ask = text => (/Request[^:\\n]*: (.*)/s.exec(text) || [0, ''])[1];
      const answer = text => {
        const request = ask(text), round = /The editor checked your actions/.test(text);
        if (/^long243/.test(request)) return { message: '', actions: [{ type: 'rewrite', target: 't0', text: 'A much longer eyebrow line that says a lot more than before about the demo' }, { type: 'rewrite', target: 't1', text: 'Your whole talk, every slide and every note, in one single file that you can mail' }, { type: 'rewrite', target: 't2', text: 'Slides, a presenter view and an editor, all of them in the same one file' }, { type: 'setNotes', text: 'Say hello. Then tell them what the file holds, and why one file is enough for a whole talk with slides, notes and pictures.' }] };
        if (/^punch243/.test(request)) return { message: '', actions: [{ type: 'rewrite', target: 't1', text: round ? 'Your whole talk in one file and every slide and note of it as well' : 'Your whole talk in one file and every slide and note of it as well' }] };
        if (/^short243/.test(request)) return { message: 'Shorter text for Welcome.', actions: [{ type: 'rewrite', target: 't1', text: 'Welcome' }] };
        if (/^one243/.test(request)) return { message: '', actions: [{ type: 'rewrite', target: 't1', text: 'Talk' }] };
        return { message: '', actions: [] };
      };
      const session = { inputQuota: 100000, measureInputUsage: async t => t.length / 4, clone: async () => session, destroy() {}, prompt: text => Promise.resolve(JSON.stringify(answer(text))) };
      window.LanguageModel = { availability: async () => 'available', create: async () => session, params: async () => ({}) };
      window.Translator = { availability: async () => 'available', create: async o => ({ translate: text => Promise.resolve(text.split(' ').map(w => /[<>{}]/.test(w) ? w : o.targetLanguage + '_' + w).join(' ')), destroy() {} }) };
    })(); 1`;
    const { result: { identifier: stub } } = await call('Page.addScriptToEvaluateOnNewDocument', { source: FAKE_AI243 });
    const rowsNow = async () => JSON.parse(await evaluate(`JSON.stringify([...document.querySelectorAll('.ai-row')].map(row => ({ name: row.querySelector('.ai-row-name').textContent, checked: row.querySelector('input').checked, off: row.classList.contains('is-off'),
      body: row.querySelector('.ai-row-body').textContent, sum: (s => s ? s.textContent : '')(row.querySelector('.ai-row-sum')), note: (n => n ? n.textContent : '')(row.querySelector('.ai-row-note')) })))`));
    const status = () => evaluate(`document.querySelector('.ai-progress').textContent`);
    const askAndWait = async text => { await askNow(text); return waitFor(`!!document.querySelector('.editor-assistant [data-ai="apply"]') && !document.querySelector('[data-ai="ask"]').disabled`, 12000); };
    const findAction = async words => {
      await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers: 2, key: 'k', code: 'KeyK', windowsVirtualKeyCode: 75 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers: 2, key: 'k', code: 'KeyK', windowsVirtualKeyCode: 75 }); await sleep(500);
      await call('Input.insertText', { text: words }); await sleep(500); await press('Enter'); await sleep(1200);
    };
    try {
      if (!await startEditor(1366, 768, false, page, 'title') || !await openPanel()) { problems.push('ai243: the editor or the AI assistant did not open'); return; }
      // A2: a long proposal at 1366x768: Apply is in the footer, outside the rows' scroll box, in view and inside the panel; the status line beside it
      if (!await askAndWait('long243 rewrite every text')) { problems.push('ai243: the long proposal did not come: ' + await status()); return; }
      const foot = JSON.parse(await evaluate(`JSON.stringify((() => { const apply = document.querySelector('[data-ai="apply"]'), body = document.querySelector('.ai-body'), panel = document.querySelector('.editor-assistant'), r = apply.getBoundingClientRect(), p = panel.getBoundingClientRect(), s = document.querySelector('.ai-progress').getBoundingClientRect();
        return { inBody: body.contains(apply), scrolls: body.scrollHeight > body.clientHeight + 4, top: Math.round(r.top), bottom: Math.round(r.bottom), height: innerHeight, inPanel: r.left >= p.left - 1 && r.right <= p.right + 1 && r.bottom <= p.bottom + 1, beside: Math.abs((s.top + s.bottom) / 2 - (r.top + r.bottom) / 2) < 40 || s.bottom <= r.top + 2, hit: document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === apply, rows: document.querySelectorAll('.ai-row').length }; })())`));
      check(!foot.inBody && foot.inPanel && foot.bottom <= foot.height && foot.top >= 0 && foot.hit && foot.beside && foot.rows >= 3, 'ai243: Apply should sit in the footer under the rows, in view, with the status line: ' + JSON.stringify(foot));
      await evaluate(`document.querySelector('.ai-body').scrollTop = 0; 1`); await sleep(200);
      check(await evaluate(`(a => { const r = a.getBoundingClientRect(); return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === a; })(document.querySelector('[data-ai="apply"]'))`), 'ai243: Apply should stay in view with the rows scrolled to the top');
      if (process.env.ASSISTANT_SHOTS) writeFileSync(join(process.env.ASSISTANT_SHOTS, 'ai243-footer.png'), Buffer.from((await call('Page.captureScreenshot', { format: 'png' })).result.data, 'base64'));
      // A1: punchier that came back longer starts unticked and says why
      await askAndWait('punch243 make the title punchier');
      let rows = await rowsNow();
      check(rows.length === 1 && rows[0].name === 'Title' && !rows[0].checked && rows[0].off && /longer than before/.test(rows[0].sum) && /starts unticked/.test(rows[0].note), 'ai243: a punchier title that came back longer should start unticked and say why: ' + JSON.stringify(rows));
      // A7 + A9: Shorter that gives back the chapter title is caught and unticked; the message about the chapter is not the status line
      await askAndWait('short243 make the title shorter');
      rows = await rowsNow();
      check(rows.length === 1 && !rows[0].checked && /chapter title/.test(rows[0].sum), 'ai243: a title rewritten as the chapter title should be caught and unticked: ' + JSON.stringify(rows));
      check(/^Done\./.test(await status()), 'ai243: a message about the chapter ("Shorter text for Welcome.") should give way to the done line: ' + await status());
      // A10: one word
      await askAndWait('one243 make the title shorter');
      rows = await rowsNow();
      check(rows.length === 1 && rows[0].checked && /6 → 1 word$/.test(rows[0].sum), 'ai243: one word should be said as "6 → 1 word": ' + JSON.stringify(rows));
      await press('Escape'); await sleep(300);
      // A3 + A5: the Dutch view: Translate says it starts again from English; the row shows the original, the Dutch it replaces and the new Dutch; Keep mine keeps it
      await leavePage(); await sleep(200);
      if (!await startEditor(1366, 768, false, page, 'title')) { problems.push('ai243: the editor did not open for the translated view'); return; }
      await evaluate(`document.querySelector('.editor-slide-list li')?.click(); 1`); await sleep(400);
      await findAction('Show the next language of the slides');
      if (!await evaluate(`!!document.querySelector('.editor-stage [data-tr-orig]')`) || !await openPanel()) { problems.push('ai243: the Dutch view or the panel did not open'); return; }
      await click(`document.querySelector('.editor-stage h1')`); await sleep(500);
      const label = await evaluate(`(b => b ? b.textContent : '')(document.querySelector('[data-ai-point="translate"]'))`);
      check(label === 'Translate again from English', 'ai243: in the Dutch view Translate should say it starts again from English: ' + label);
      await click(`document.querySelector('[data-ai-point="translate"]')`);
      await waitFor(`!!document.querySelector('.editor-assistant [data-ai="apply"]') && !document.querySelector('[data-ai="ask"]').disabled`, 12000);
      const tr = JSON.parse(await evaluate(`JSON.stringify((i => i ? { source: i.querySelector('.ai-tr-source').textContent, del: (d => d ? d.textContent : '')(i.querySelector('del')), ins: i.querySelector('ins').textContent, keep: !!i.querySelector('[data-ai-keep]'), delLang: (d => d ? d.lang : '')(i.querySelector('del')) } : null)(document.querySelector('.ai-tr-item')))`));
      check(tr && /Your whole talk in one file/.test(tr.source) && /Je hele talk in één bestand/.test(tr.del) && tr.delLang === 'nl' && /nl_Your/i.test(tr.ins) && tr.keep, 'ai243: the Translate row should show the original as context, the Dutch it replaces struck through and the new Dutch, with Keep mine: ' + JSON.stringify(tr));
      await evaluate(`document.querySelector('[data-ai-keep]').click(); 1`); await sleep(200);
      await evaluate(`document.querySelector('[data-ai="apply"]').click(); 1`); await sleep(900);
      check(/every ticked text keeps your own translation/.test(await status()) && await evaluate(`[...document.querySelectorAll('.editor-stage h1')].some(h => /Je hele talk/.test(h.textContent))`), 'ai243: Keep mine should keep the Dutch title and say nothing was applied: ' + await status());
      await evaluate(`document.querySelector('[data-ai-keep]').click(); 1`); await sleep(200);
      await evaluate(`document.querySelector('[data-ai="apply"]').click(); 1`); await sleep(900);
      check(await evaluate(`[...document.querySelectorAll('.editor-stage h1')].some(h => /nl_Your/i.test(h.textContent))`), 'ai243: without Keep mine, Apply should write the new Dutch title');
      await press('Escape'); await sleep(300);
    } finally { await call('Page.removeScriptToEvaluateOnNewDocument', { identifier: stub }).catch(() => {}); }
    // A12 + A11: the On-device AI window opened from Find an action: Esc gives the keyboard to the AI menu (or the menu bar), never to the page; "Forget both files"
    for (const [width, height] of [[683, 384], [768, 1024]]) {
      await leavePage(); await sleep(200);
      if (!await startEditor(width, height, false, page, 'title')) { problems.push('ai243: the editor did not open at ' + width + 'x' + height); continue; }
      await evaluate(`document.activeElement && document.activeElement.blur(); 1`);
      await findAction('On-device AI');
      if (!await waitFor(`!document.querySelector('.editor-dialog').hidden && !!document.querySelector('.ai-provider')`, 5000)) { problems.push('ai243: Find an action did not open the On-device AI window at ' + width + 'x' + height); continue; }
      await evaluate(`(r => r && r.click())(document.querySelector('input[name="ai-provider"][value="local"]')); 1`); await sleep(300);
      check(await evaluate(`(b => !!b && b.textContent === 'Forget both files')(document.querySelector('[data-ai-local-forget]'))`), 'ai243: the button should say "Forget both files"');
      await evaluate(`(r => r && r.click())(document.querySelector('input[name="ai-provider"][value="builtin"]')); 1`); await sleep(200);
      await press('Escape'); await sleep(500);
      const where = await evaluate(`(a => a && a !== document.body ? (a.id || a.className || a.tagName) : 'body')(document.activeElement)`);
      check(where !== 'body' && await evaluate(`!!document.activeElement.closest('.editor')`), 'ai243: at ' + width + 'x' + height + ' Esc in the On-device AI window opened from Find an action should give the keyboard to the editor, not ' + where);
    }
    await evaluate(`try { localStorage.removeItem('deck-local-ai.provider'); } catch (e) {} 1`);
    });

    await part('ai244', 9, async () => {
    // ---- Round 244 AI assistant: a request that names a text ("make the title shorter", in en, nl and fr) offers the model only that text; a named text that came back
    //      with the same words offers "Try the title again"; the notes given back with ' for ’ are the same words (unticked); point and ask on a keys-and-touch pair changes
    //      both and its Translate row names the text and the slide's heading; at 683x384 (1366x768 at 200%) a proposal folds the ask field and Apply is in view;
    //      Share and export opens Send to the audience on Slides only; the On-device AI window points at its own Download buttons and folds the local model's help
    const FAKE_AI244 = `(() => {
      window.__ai244 = { prompts: [], targets: [] };
      const ask = text => (/Request[^:\\n]*: (.*)/s.exec(text) || [0, ''])[1];
      const idsOf = (text, label) => ((new RegExp('\\n' + label + ': ([^(]*)\\\\(').exec(text) || [0, ''])[1].match(/t\\d+/g) || []);
      const textOf = (text, id) => (new RegExp('^' + id + ': (.*)$', 'm').exec(text) || [0, ''])[1];
      const allowed = schema => { const a = schema && schema.properties && schema.properties.actions; if (!a) return []; if (a.prefixItems) return a.prefixItems.map(item => item.properties.target.const); const t = a.items && a.items.properties && a.items.properties.target; return t && t.enum ? t.enum : []; };
      const answer = (text, schema) => {
        const request = ask(text), round = /Your last try/.test(text);
        if (/^Write speaker notes/.test(request)) { const notes = (/\\nNotes: (.*)/.exec(text) || [0, ''])[1]; return { message: '', actions: [{ type: 'setNotes', text: notes.replace(/\\u2019/g, "'") }] }; }
        if (/^Make the selected text shorter/.test(request)) return { message: '', actions: idsOf(text, 'Selected').map(id => ({ type: 'rewrite', target: id, text: /Press E/.test(textOf(text, id)) ? 'Press E: short ' + id : 'Short ' + id })) };   // (round 253: a good answer keeps the key to press)
        if (/^same244/.test(request)) { const id = idsOf(text, 'Named')[0] || 't0'; __ai244.same = [id, textOf(text, id)]; return { message: '', actions: [{ type: 'rewrite', target: id, text: round ? 'Your talk' : textOf(text, id) }] }; }
        if (!request && __ai244.same) return { message: '', actions: [{ type: 'rewrite', target: __ai244.same[0], text: __ai244.same[1] }] };   // (a fix round of the same ask: the same words again)
        if (/^long244/.test(request)) return { message: '', actions: ['t0', 't1', 't2', 't4'].map(id => ({ type: 'rewrite', target: id, text: 'A longer line for ' + id + ' that says much more about this demo than before, and then some more words' })) };
        const ok = allowed(schema), id = ok.length ? ok[0] : 't0'; return { message: '', actions: [{ type: 'rewrite', target: id, text: /Press E/.test(textOf(text, id)) ? 'Press E for your talk' : 'Your talk' }] };   // (the first text the schema allows: before round 244 that was the eyebrow; round 253: a good answer keeps the key to press)
      };
      const session = { inputQuota: 100000, measureInputUsage: async t => t.length / 4, clone: async () => session, destroy() {}, prompt: (text, options) => { __ai244.prompts.push(text); __ai244.targets.push(allowed(options && options.responseConstraint)); return Promise.resolve(JSON.stringify(answer(text, options && options.responseConstraint))); } };
      window.LanguageModel = { availability: async () => 'available', create: async () => session, params: async () => ({}) };
      window.Translator = { availability: async () => 'available', create: async o => ({ translate: text => Promise.resolve(text.split(' ').map(w => /[<>{}]/.test(w) ? w : o.targetLanguage + '_' + w).join(' ')), destroy() {} }) };
    })(); 1`;
    const { result: { identifier: stub } } = await call('Page.addScriptToEvaluateOnNewDocument', { source: FAKE_AI244 });
    const rowsNow = async () => JSON.parse(await evaluate(`JSON.stringify([...document.querySelectorAll('.ai-row')].map(row => ({ name: row.querySelector('.ai-row-name').textContent, checked: row.querySelector('input').checked,
      body: row.querySelector('.ai-row-body').textContent, sum: (s => s ? s.textContent : '')(row.querySelector('.ai-row-sum')) })))`));
    const status = () => evaluate(`document.querySelector('.ai-progress').textContent`);
    const askAndWait = async text => { await evaluate(`__ai244.same = null; 1`); await askNow(text); return waitFor(`!!document.querySelector('.editor-assistant [data-ai="apply"]') && !document.querySelector('[data-ai="ask"]').disabled`, 12000); };
    const pointAt = async (selector, kind) => {
      await click(`document.querySelector('.editor-stage ${selector}')`); await sleep(500);
      await evaluate(`(b => b && b.click())(document.querySelector('[data-ai-point="${kind}"]')); 1`);
      return waitFor(`!!document.querySelector('.editor-assistant [data-ai="apply"]') && !document.querySelector('[data-ai="ask"]').disabled`, 12000);
    };
    try {
      if (!await startEditor(1366, 768, false, page, 'next') || !await openPanel()) { problems.push('ai244: the editor or the AI assistant did not open'); return; }
      // A2: "make the title shorter" in en, nl and fr: the model is offered only the title, and the row is the title's
      for (const request of ['Make the title shorter', 'Maak de titel korter', 'Raccourcis le titre']) {
        await evaluate(`__ai244.prompts = []; __ai244.targets = []; 1`);
        await askAndWait(request);
        const seen = JSON.parse(await evaluate(`JSON.stringify({ named: /\\nNamed: t1 /.test(__ai244.prompts[0] || ''), targets: __ai244.targets[0] })`));
        const rows = await rowsNow();
        check(seen.named && JSON.stringify(seen.targets) === '["t1"]' && rows.length === 1 && rows[0].name === 'Title' && rows[0].checked, 'ai244: "' + request + '" should offer the model only the title (t1) and give a ticked Title row: ' + JSON.stringify({ seen, rows }));
      }
      // A13: the named title came back with the same words: "Try the title again" beside the status line; it asks for the title once more
      await askAndWait('same244 make the title shorter');
      let rows = await rowsNow();
      const again = await evaluate(`(b => b && b.getClientRects().length ? b.textContent : '')(document.querySelector('[data-ai="retry-named"]'))`);
      check(rows.length === 1 && rows[0].name === 'Title' && !rows[0].checked && again === 'Try the title again', 'ai244: a named title that came back the same should start unticked and offer "Try the title again": ' + JSON.stringify({ rows, again }));
      await evaluate(`(b => b && b.click())(document.querySelector('[data-ai="retry-named"]')); 1`);
      await waitFor(`!document.querySelector('[data-ai="ask"]').disabled && !document.querySelector('.ai-row.is-busy')`, 12000); await sleep(300);
      rows = await rowsNow();
      check(rows.length === 1 && rows[0].checked && /Your talk/.test(rows[0].body) && await evaluate(`!document.querySelector('[data-ai="retry-named"]')?.getClientRects().length`), 'ai244: "Try the title again" should give the title new words, ticked, and go away: ' + JSON.stringify(rows));
      // A5 + A12: point and ask on the keys version of a keys-and-touch pair changes the touch version too; Translate names the text and the slide's heading
      await pointAt('li.on-keys span', 'shorter');
      rows = await rowsNow();
      check(rows.length === 1 && rows[0].name === 'Point 1 (keyboard and touch)' && /Keyboard/.test(rows[0].body) && /Touch/.test(rows[0].body), 'ai244: Shorter on a keys-and-touch point should change both versions in one row: ' + JSON.stringify(rows));
      await pointAt('li.on-keys span', 'translate');
      rows = await rowsNow();
      check(rows.length === 1 && /Translate Point 1 \(keyboard and touch\) on slide “Make it your own talk” into Dutch/.test(rows[0].body) && !/Share it/.test(rows[0].body) && (rows[0].body.match(/nl_/g) || []).length >= 2, 'ai244: Translate on a keys-and-touch point should translate both and name the text and the slide heading, not the chapter: ' + JSON.stringify(rows));
      await evaluate(`(b => b && b.click())(document.querySelector('[data-ai="apply"]')); 1`); await sleep(900);
      const changes = await evaluate(`document.querySelector('.ai-changes').textContent`);
      check(/Make it your own talk/.test(changes) && !/Share it/.test(changes), 'ai244: the list of changes should name the slide by its heading: ' + changes.slice(0, 200));
      await press('Escape'); await sleep(300);
      // A3: the French view: notes given back with ' for ’ are the same words: not added after the old ones, unticked
      await leavePage(); await sleep(200);
      if (!await startEditor(1366, 768, false, page, 'next')) { problems.push('ai244: the editor did not open for the French view'); return; }
      const findAction = async words => {
        await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers: 2, key: 'k', code: 'KeyK', windowsVirtualKeyCode: 75 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers: 2, key: 'k', code: 'KeyK', windowsVirtualKeyCode: 75 }); await sleep(500);
        await call('Input.insertText', { text: words }); await sleep(500); await press('Enter'); await sleep(1200);
      };
      for (let i = 0; i < 3 && !await evaluate(`/votre présentation/.test(document.querySelector('.editor-stage h2')?.textContent || '')`); i++) await findAction('Show the next language of the slides');
      if (!await evaluate(`/votre présentation/.test(document.querySelector('.editor-stage h2')?.textContent || '')`) || !await openPanel()) { problems.push('ai244: the French view or the panel did not open'); return; }
      await pointAt('li.on-keys span', 'notes');
      rows = await rowsNow();
      check(rows.length === 1 && rows[0].name === 'Speaker notes' && !rows[0].checked && (rows[0].body.match(/votre tour/g) || []).length === 1, 'ai244: French notes given back with \' for ’ should be the same words, said once and unticked: ' + JSON.stringify(rows));
      await press('Escape'); await sleep(300);
      // A1: 1366x768 at 200% (683x384): a proposal folds the ask field, Apply is in view and takes the click, the keyboard is on the proposal; New question brings the field back
      await leavePage(); await sleep(200);
      if (!await startEditor(683, 384, false, page, 'next') || !await openPanel()) { problems.push('ai244: the panel did not open at 683x384'); return; }
      await click(`document.querySelector('.editor-stage li.on-keys span')`); await sleep(500);
      await evaluate(`(b => b && b.focus())(document.querySelector('[data-ai-point="shorter"]')); (b => b && b.click())(document.querySelector('[data-ai-point="shorter"]')); 1`);
      await waitFor(`!!document.querySelector('.editor-assistant [data-ai="apply"]') && !document.querySelector('[data-ai="ask"]').disabled`, 12000); await sleep(400);
      const fold = JSON.parse(await evaluate(`JSON.stringify((() => { if (!document.querySelector('[data-ai="apply"]') || !document.querySelector('.ai-row')) return { missing: document.querySelector('.ai-progress').textContent }; const apply = document.querySelector('[data-ai="apply"]'), r = apply.getBoundingClientRect(), row = document.querySelector('.ai-row').getBoundingClientRect(), panel = document.querySelector('.editor-assistant').getBoundingClientRect();
        return { compose: !!document.querySelector('.ai-compose').getClientRects().length, hit: document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === apply, inView: r.top >= panel.top && r.bottom <= Math.min(panel.bottom, innerHeight), box: [r.top, r.bottom, panel.top, panel.bottom, innerHeight].map(Math.round), rowSeen: row.top < panel.bottom && row.bottom > panel.top, focus: document.activeElement.className || document.activeElement.tagName, other: (b => b && b.getClientRects().length ? b.textContent : '')(document.querySelector('[data-ai="compose"]')) }; })())`));
      check(!fold.compose && fold.hit && fold.inView && fold.rowSeen && /ai-heading/.test(fold.focus) && fold.other === 'New question', 'ai244: at 683x384 a proposal should fold the ask field, keep the row and Apply in view (Apply takes the click) and give the keyboard to the proposal: ' + JSON.stringify(fold));
      if (process.env.ASSISTANT_SHOTS) writeFileSync(join(process.env.ASSISTANT_SHOTS, 'ai244-683.png'), Buffer.from((await call('Page.captureScreenshot', { format: 'png' })).result.data, 'base64'));
      await evaluate(`(b => b && b.click())(document.querySelector('[data-ai="compose"]')); 1`); await sleep(400);
      const open = JSON.parse(await evaluate(`JSON.stringify({ compose: !!document.querySelector('.ai-compose').getClientRects().length, focus: document.activeElement === document.querySelector('.editor-assistant textarea'), sticky: getComputedStyle(document.querySelector('.ai-compose')).position })`));
      check(open.compose && open.focus && open.sticky === 'static', 'ai244: New question should bring the ask field back (not fixed over the rows) with the keyboard in it: ' + JSON.stringify(open));
      await press('Escape'); await sleep(300);
    } finally { await call('Page.removeScriptToEvaluateOnNewDocument', { identifier: stub }).catch(() => {}); }
    // A7: Send to the audience opens on Slides only, also after "For presenters: with notes" was chosen and saved
    await leavePage(); await sleep(200);
    if (!await startEditor(1366, 768, false, page, 'title')) { problems.push('ai244: the editor did not open for Share and export'); return; }
    const openShare = async () => { await evaluate(`document.getElementById('editorMenu-file').click(); 1`); await sleep(300); await evaluate(`[...document.querySelectorAll('[role^=menuitem]')].find(e => /Share and export/.test(e.textContent)).click(); 1`); await sleep(800); };
    const pressed = () => evaluate(`(b => b ? b.dataset.choice : '')(document.querySelector('.share-card[data-card=audience] [data-choice][aria-pressed="true"]'))`);
    await openShare();
    await evaluate(`(b => b && b.click())(document.querySelector('.share-card[data-card=audience] [data-choice="notes"]')); 1`); await sleep(200);
    check(await pressed() === 'notes', 'ai244: the notes choice of Send to the audience did not take');
    await evaluate(`window.showSaveFilePicker = async () => { throw new DOMException('The user aborted a request.', 'AbortError'); }; (b => b && b.click())(document.querySelector('.share-card[data-card=audience] [data-go]')); 1`); await sleep(1200);
    await openShare();
    check(await pressed() === 'slides', 'ai244: Send to the audience should open on Slides only after a Save with notes, not ' + await pressed());
    await press('Escape'); await sleep(300);
    // A10 + A11: the On-device AI window: the built-in model to download points at the Download buttons below; the local model's help folds in a details with one spelling
    const NANO_LATER = `window.LanguageModel = { availability: async () => 'downloadable', create: async () => { throw new Error('no'); }, params: async () => ({}) }; 1`;
    const { result: { identifier: later } } = await call('Page.addScriptToEvaluateOnNewDocument', { source: NANO_LATER });
    try {
      await leavePage(); await sleep(200);
      if (!await startEditor(1366, 768, false, page, 'title')) { problems.push('ai244: the editor did not open for the On-device AI window'); return; }
      await evaluate(`(b => b && b.click())(document.querySelector('[data-menu-id="ai"]')); 1`); await sleep(300);
      await evaluate(`(b => b && b.click())(document.querySelector('[data-command="ai-status"]')); 1`); await sleep(1500);
      const reason = await evaluate(`(p => p && !p.hidden ? p.textContent : '')(document.querySelector('.ai-reason'))`);
      check(/with the Download button below\./.test(reason) && !/AI › On-device AI/.test(reason), 'ai244: in the On-device AI window the reason should point at the Download button below (round 255: the one button of the plain line; the list is folded): ' + reason);
      await evaluate(`(r => r && r.click())(document.querySelector('input[name="ai-provider"][value="local"]')); 1`); await sleep(400);
      const help = JSON.parse(await evaluate(`JSON.stringify((d => ({ details: !!d && d.tagName === 'DETAILS', open: !!d && d.open, text: d ? d.textContent : '', status: document.querySelector('.ai-local-kept').getAttribute('role'), live: document.querySelectorAll('.ai-provider [role="status"], .ai-provider [aria-live]').length }))(document.querySelector('.ai-local-help')))`));
      check(help.details && !help.open && /Granite 4\.0 1b/.test(help.text) && !/1B/.test(help.text) && help.status === null && help.live === 1, 'ai244 (round 252 A3, A4): the local model help should be a details, folded (Download comes first), with one spelling "1b"; the window has one status line, the kept line is none: ' + JSON.stringify(help));
      await evaluate(`(r => r && r.click())(document.querySelector('input[name="ai-provider"][value="builtin"]')); 1`); await sleep(200);
      await press('Escape'); await sleep(300);
    } finally { await call('Page.removeScriptToEvaluateOnNewDocument', { identifier: later }).catch(() => {}); }
    await evaluate(`try { localStorage.removeItem('deck-local-ai.provider'); } catch (e) {} 1`);
    });

    await part('ai245', 14, async () => {
    // ---- Round 245 AI, copies and start-up: a named text the slide does not have is said and not asked (A2), the named Try again keeps the keyboard (A3),
    //      point and ask ends on the done line (A4), Translate everything with the local model chosen but not set up offers Set up (A1, A7), Translate everything
    //      in the bar with its time, each text in its row as it is done, one undo step (A6), the Share card's choice named and followed (A5), the On-device AI
    //      window without files (A12)
    const FAKE_AI245 = `(() => {
      window.__ai245 = { prompts: 0 };
      const ask = text => (/Request[^:\\n]*: (.*)/s.exec(text) || [0, ''])[1];
      const allowed = schema => { const a = schema && schema.properties && schema.properties.actions; if (!a) return []; if (a.prefixItems) return a.prefixItems.map(item => item.properties.target.const); const t = a.items && a.items.properties && a.items.properties.target; return t && t.enum ? t.enum : []; };
      const answer = (text, schema) => {
        const request = ask(text), ok = allowed(schema);
        if (/^Write speaker notes/.test(request)) return { message: 'Here are new notes about the demo and its editor.', actions: [{ type: 'setNotes', text: 'Show the editor. Then ask the room what they would change first.' }] };
        return { message: '', actions: [{ type: 'rewrite', target: ok.length ? ok[0] : 't1', text: 'Your talk' }] };   // (only the first text it may change: a second named text gets no change)
      };
      const session = { inputQuota: 100000, measureInputUsage: async t => t.length / 4, clone: async () => session, destroy() {}, prompt: (text, options) => { __ai245.prompts++; return Promise.resolve(JSON.stringify(answer(text, options && options.responseConstraint))); } };
      window.LanguageModel = { availability: async () => 'available', create: async () => session, params: async () => ({}) };
      window.Translator = { availability: async () => 'available', create: async o => ({ translate: text => new Promise(done => setTimeout(() => done(text.split(' ').map(w => /[<>{}]/.test(w) ? w : o.targetLanguage + '_' + w).join(' ')), 25)), destroy() {} }) };
      try { indexedDB.deleteDatabase('deck-local-ai'); } catch (e) {}
    })(); 1`;
    const { result: { identifier: stub } } = await call('Page.addScriptToEvaluateOnNewDocument', { source: FAKE_AI245 });
    const status = () => evaluate(`document.querySelector('.ai-progress').textContent`);
    const idle = () => waitFor(`!document.querySelector('[data-ai="ask"]').disabled`, 12000);
    const palette = async words => {
      await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers: 2, key: 'k', code: 'KeyK', windowsVirtualKeyCode: 75 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers: 2, key: 'k', code: 'KeyK', windowsVirtualKeyCode: 75 }); await sleep(500);
      await evaluate(`(i => { i.value = ${JSON.stringify(words)}; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); })(document.querySelector('.palette-input')); 1`); await sleep(1200);
    };
    try {
      if (!await startEditor(1366, 768, false, page, 'next') || !await openPanel()) { problems.push('ai245: the editor or the AI assistant did not open'); return; }
      // A2: "make point 9 shorter" on a slide with three points: said, the model not asked, no row and no Try again
      await evaluate(`__ai245.prompts = 0; 1`);
      await askNow('Make point 9 shorter'); await idle(); await sleep(300);
      const none = JSON.parse(await evaluate(`JSON.stringify({ prompts: __ai245.prompts, status: document.querySelector('.ai-progress').textContent, rows: document.querySelectorAll('.ai-row').length, again: !!document.querySelector('[data-ai="retry-named"]')?.getClientRects().length })`));
      check(none.prompts === 0 && /^This slide has no point 9\./.test(none.status) && none.rows === 0 && !none.again, 'ai245 A2: "Make point 9 shorter" on a slide without point 9 should say so, ask the model nothing and offer no Try again: ' + JSON.stringify(none));
      // A3: the title and point 1 named, only the title changed: "Try point 1 again" asks once more and the keyboard stays in the panel (the ask field), not on the page
      await askNow('Make the title and point 1 shorter'); await idle(); await sleep(300);
      const offered = await evaluate(`(b => b && b.getClientRects().length ? b.textContent : '')(document.querySelector('[data-ai="retry-named"]'))`);
      check(offered === 'Try point 1 again', 'ai245 A3: a named point that got no change should offer "Try point 1 again", not ' + JSON.stringify(offered));
      await evaluate(`(b => { if (b) { b.focus(); b.click(); } })(document.querySelector('[data-ai="retry-named"]')); 1`); await sleep(150);
      const during = await evaluate(`document.activeElement === document.body ? 'body' : document.activeElement.closest('.editor-assistant') ? (document.activeElement.tagName + '.' + document.activeElement.className) + (document.querySelector('.editor-assistant .ai-compose').getClientRects().length ? '' : ' folded') : 'elsewhere'`);
      await idle(); await sleep(300);
      const after = await evaluate(`document.activeElement === document.body ? 'body' : document.activeElement.closest('.editor-assistant') ? 'panel' : 'elsewhere'`);
      check((/^TEXTAREA/.test(during) || /^H3\.ai-heading folded$/.test(during)) && after === 'panel', 'ai245 A3: after the named Try again the keyboard should be in the ask field (round 293: on the proposal\'s heading while the field is folded), never on the page: ' + JSON.stringify({ during, after }));
      // A4: point and ask: the status line is the done line, not the model's own words
      await click(`document.querySelector('.editor-stage li.on-keys span')`); await sleep(500);
      await evaluate(`(b => b && b.click())(document.querySelector('[data-ai-point="notes"]')); 1`);
      await waitFor(`!!document.querySelector('.editor-assistant [data-ai="apply"]') && !document.querySelector('[data-ai="ask"]').disabled`, 12000); await sleep(300);
      const line = await status();
      check(/^Done\. Check the changes/.test(line) && !/new notes about the demo/.test(line), 'ai245 A4: after point and ask the status should be the done line, not the model\'s message: ' + line);
      await press('Escape'); await sleep(300);

      // A6: Translate everything in the bar, beside Show: its time, the language names; while it runs each text shows in its row (To check) and the card counts them; one undo step
      await palette('translations');
      if (!await waitFor(`document.querySelectorAll('.trans-progress button').length >= 2`, 15000)) { problems.push('ai245 A6: the Translations window did not open'); return; }
      await evaluate(`document.querySelector('[data-trans="io-menu"]').click(); 1`); await sleep(200);   // (a new language, German, with nothing translated yet)
      await evaluate(`document.querySelector('[data-trans="add"]').click(); 1`); await sleep(300);
      await evaluate(`(s => { s.value = 'de'; s.dispatchEvent(new Event('change', { bubbles: true })); })(document.querySelector('.trans-choice')); 1`); await sleep(200);
      await evaluate(`document.querySelector('[data-trans="add-ok"]').click(); 1`); await sleep(1200);
      await evaluate(`(b => b && b.click())([...document.querySelectorAll('.trans-progress button')].find(b => b.dataset.code === 'de')); 1`); await sleep(800);
      const bar = JSON.parse(await evaluate(`JSON.stringify((() => { const b = document.querySelector('[data-trans="machine"]'), chip = document.querySelector('.trans-model'), menu = document.querySelector('.trans-io-menu'), show = document.querySelector('.trans-only').getBoundingClientRect(), r = b.getBoundingClientRect();
        return { text: b.textContent, shown: !b.hidden && r.width > 0, inMenu: menu.contains(b), row: Math.abs((r.top + r.bottom) / 2 - (show.top + show.bottom) / 2) < 40, chip: chip.textContent, described: b.getAttribute('aria-describedby') === chip.id }; })())`));
      check(bar.text === 'Translate everything' && bar.shown && !bar.inMenu && bar.row && bar.described && /^\d+ texts to translate, (about \d+ (s|min)|a few seconds) · the browser's translator, English → German: /.test(bar.chip),
        'ai245 A6: Translate everything should be in the bar beside Show, with the texts left, the time and the language names next to it: ' + JSON.stringify(bar));
      const machineNow = () => evaluate(`document.querySelectorAll('.trans-row[data-status="machine"]').length`);
      const before = await machineNow();
      await evaluate(`(() => { const w = window.__run245 = { said: 0, cards: 0, began: Date.now() };   // (F10, F13: what the status line says and how often the whole table is drawn again during the run)
        new MutationObserver(() => { w.said++; }).observe(document.querySelector('.trans-status'), { childList: true, characterData: true, subtree: true });
        new MutationObserver(() => { w.cards++; }).observe(document.querySelector('.trans-progress'), { childList: true }); })(); 1`);
      await evaluate(`document.querySelector('[data-trans="machine"]').click(); 1`);
      await waitFor(`document.querySelectorAll('.trans-row[data-status="machine"]').length >= ${before + 3}`, 10000);
      const mid = JSON.parse(await evaluate(`JSON.stringify({ running: document.querySelector('[data-trans="machine"]').textContent, machine: document.querySelectorAll('.trans-row[data-status="machine"]').length, card: document.querySelector('.trans-progress [aria-pressed="true"] span').textContent, chip: document.querySelector('.trans-model').textContent, working: document.querySelectorAll('.trans-row.is-translating').length })`));
      check(mid.running !== 'Translate everything' && mid.machine >= before + 3 && /^\d+ of \d+ texts \(\d+%\), (\d+ to check|look at \d+)$/.test(mid.card) && /^\d+ of \d+ done, /.test(mid.chip) && mid.working === 1, 'ai245 A6: while Translate everything runs, the texts done should be in their rows (To check), the card should count them and the note should say how far it is: ' + JSON.stringify(mid));   // (round 247 A1: the stand-in's "de_word" texts are still English words, so the card may name the ones to look at first instead of the count to check)
      await waitFor(`document.querySelector('[data-trans="machine"]').textContent === 'Translate everything'`, 60000); await sleep(500);
      const done = JSON.parse(await evaluate(`JSON.stringify({ machine: document.querySelectorAll('.trans-row[data-status="machine"]').length, status: document.querySelector('.trans-status').textContent, working: document.querySelectorAll('.trans-row.is-translating').length })`));
      check(done.machine > mid.machine && /texts translated into Deutsch, marked To check/.test(done.status) && done.working === 0, 'ai245 A6: Translate everything should end with every text To check and say so: ' + JSON.stringify(done));
      const pace = JSON.parse(await evaluate(`JSON.stringify({ said: __run245.said, cards: __run245.cards, seconds: (Date.now() - __run245.began) / 1000, texts: document.querySelectorAll('.trans-row[data-status="machine"]').length })`));
      check(pace.texts >= 40 && pace.said <= 4 + pace.seconds / 2 && pace.cards <= 4 + pace.seconds * 1.5 && pace.cards < pace.texts / 4,
        'ai245 F10/F13: during Translate everything the status line should speak at most every few seconds (not twice a text) and the whole table be drawn again about once a second, not at every text: ' + JSON.stringify(pace));
      await press('Escape'); await sleep(400);
      await evaluate(`document.body.focus(); 1`);
      await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers: 2, key: 'z', code: 'KeyZ', windowsVirtualKeyCode: 90 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers: 2, key: 'z', code: 'KeyZ', windowsVirtualKeyCode: 90 }); await sleep(800);
      await palette('translations');
      await waitFor(`document.querySelectorAll('.trans-progress button').length >= 2`, 15000); await sleep(600);
      await evaluate(`(b => b && b.click())([...document.querySelectorAll('.trans-progress button')].find(b => b.dataset.code === 'de')); 1`); await sleep(800);
      check(await machineNow() === before, 'ai245 A6: one Ctrl+Z should take back the whole run of Translate everything (' + await machineNow() + ' texts To check left, ' + before + ' before)');
      await press('Escape'); await sleep(400);

      // F1 (final review 245): Ctrl+Z while Translate everything runs stops the run: nothing is stored after it (Redo stays), the end line counts the texts in the slides, Ctrl+Y brings the run's texts back
      const ctrlKey = async (key, code) => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers: 2, key, code, windowsVirtualKeyCode: key.toUpperCase().charCodeAt(0) }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers: 2, key, code, windowsVirtualKeyCode: key.toUpperCase().charCodeAt(0) }); };
      await palette('translations');
      await waitFor(`document.querySelectorAll('.trans-progress button').length >= 2`, 15000); await sleep(600);
      await evaluate(`(b => b && b.click())([...document.querySelectorAll('.trans-progress button')].find(b => b.dataset.code === 'de')); 1`); await sleep(800);
      await evaluate(`document.querySelector('[data-trans="machine"]').click(); 1`);
      await waitFor(`document.querySelectorAll('.trans-row[data-status="machine"]').length >= ${before + 3}`, 10000);
      const midRun = await evaluate(`document.querySelector('[data-trans="machine"]').textContent`);
      await evaluate(`document.querySelector('[data-trans="machine"]').focus(); 1`);
      await ctrlKey('z', 'KeyZ');
      await waitFor(`document.querySelector('[data-trans="machine"]').textContent === 'Translate everything'`, 10000); await sleep(1500);   // (a run that went on would store more texts in this time)
      const undoneRun = JSON.parse(await evaluate(`JSON.stringify({ machine: document.querySelectorAll('.trans-row[data-status="machine"]').length, status: document.querySelector('.trans-status').textContent, running: document.querySelector('[data-trans="machine"]').textContent })`));
      check(midRun !== 'Translate everything' && undoneRun.machine === before && /^Stopped, because Undo or Redo changed the slides\. Texts of this run still in the slides: 0\./.test(undoneRun.status),
        'ai245 F1: Ctrl+Z during Translate everything should stop the run, store nothing after it and count the texts in the slides (0): ' + JSON.stringify(Object.assign({ before, midRun }, undoneRun)));
      await evaluate(`document.querySelector('[data-trans="machine"]').focus(); 1`);
      await ctrlKey('y', 'KeyY'); await sleep(1000);
      const redoneRun = await machineNow();
      check(redoneRun >= before + 3, 'ai245 F1: Ctrl+Y after the Ctrl+Z mid-run should bring the run\'s texts back (Redo kept): ' + JSON.stringify({ before, redoneRun }));
      await evaluate(`document.querySelector('[data-trans="machine"]').focus(); 1`);
      await ctrlKey('z', 'KeyZ'); await sleep(800);
      await press('Escape'); await sleep(400);

      // A1 + A7: the local model chosen, no files kept: no Translate everything but Set up…, and Translate the whole deck says what is missing (its Translate off)
      await evaluate(`localStorage.setItem('deck-local-ai.provider', 'local'); 1`);
      await palette('translations');
      await waitFor(`document.querySelectorAll('.trans-progress button').length >= 2`, 15000); await sleep(1000);
      const local = JSON.parse(await evaluate(`JSON.stringify({ machine: !document.querySelector('[data-trans="machine"]').hidden, setup: (b => !b.hidden && b.getClientRects().length > 0 ? b.textContent : '')(document.querySelector('[data-trans="setup"]')), chip: document.querySelector('.trans-model').textContent, rowTranslate: [...document.querySelectorAll('[data-trans="row-machine"]')].some(b => !b.hidden && !b.disabled && b.getClientRects().length) })`));
      check(!local.machine && local.setup === 'Set up…' && /^The local model is chosen but not set up yet\. Pick the runtime pack/.test(local.chip) && !/Local model/.test(local.chip), 'ai245 A1: with the local model chosen and no files, Translations should offer Set up… and say what is missing, not Translate everything: ' + JSON.stringify(local));
      await press('Escape'); await sleep(400);
      await palette('Translate the whole deck');
      await waitFor(`!!document.querySelector('.ai-deck-go')`, 8000); await sleep(1200);
      const deckWindow = JSON.parse(await evaluate(`JSON.stringify({ go: document.querySelector('.ai-deck-go').disabled, setup: (b => !b.hidden ? b.textContent : '')(document.querySelector('.ai-deck-setup')), status: document.querySelector('.ai-deck-status').textContent, intro: document.querySelector('.ai-deck .is-tip').textContent })`));
      check(deckWindow.go && deckWindow.setup === 'Set up…' && /The local model is chosen, but it is not set up yet\. Pick the runtime pack/.test(deckWindow.status) && /^The local model writes/.test(deckWindow.intro) && !/Local model \(a file/.test(deckWindow.intro) && !/browser's own translator/.test(deckWindow.intro),
        'ai245 A1/A7: Translate the whole deck with the local model not set up should be off, say what is missing with Set up…, and its intro should name the local model: ' + JSON.stringify(deckWindow));
      // A12: Set up… opens the On-device AI window: Forget is off without files; the state is said once (the spoken line is empty at first)
      await evaluate(`document.querySelector('.ai-deck-setup').click(); 1`); await sleep(1500);
      const panel = JSON.parse(await evaluate(`JSON.stringify({ forget: (b => b ? b.disabled : null)(document.querySelector('[data-ai-local-forget]')), live: (p => p ? p.textContent : null)(document.querySelector('.ai-model-live')), state: [...document.querySelectorAll('.ai-model-facts dd')].map(d => d.textContent) })`));
      check(panel.forget === true && panel.live === '' && panel.state.includes('Not set up'), 'ai245 A12: the On-device AI window without files should have Forget off and say the state once: ' + JSON.stringify(panel));
      await press('Escape'); await sleep(300);
      await evaluate(`localStorage.removeItem('deck-local-ai.provider'); 1`);
    } finally { await call('Page.removeScriptToEvaluateOnNewDocument', { identifier: stub }).catch(() => {}); }

    // A5: Send to the audience made with notes: the line names it; reopened on Slides only, Make it again says and makes Slides only (no speaker notes in the file)
    await leavePage(); await sleep(200);
    if (!await startEditor(1366, 768, false, page, 'title')) { problems.push('ai245 A5: the editor did not open for Share and export'); return; }
    await evaluate(`window.showSaveFilePicker = undefined; window.__files = []; window.__blobs = {}; const mk = URL.createObjectURL.bind(URL); URL.createObjectURL = b => { const u = mk(b); window.__blobs[u] = b; return u; };
      const ac = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { if (this.download) window.__files.push({ name: this.download, blob: window.__blobs[this.href] }); else ac.call(this); }; 1`);
    const openShare = async () => { await evaluate(`document.getElementById('editorMenu-file').click(); 1`); await sleep(300); await evaluate(`[...document.querySelectorAll('[role^=menuitem]')].find(e => /Share and export/.test(e.textContent)).click(); 1`); await sleep(800); };
    const card = sel => `document.querySelector('.share-card[data-card=audience] ${sel}')`;
    await openShare();
    await evaluate(`${card('[data-choice="notes"]')}.click(); ${card('[data-go]')}.click(); 1`);
    if (!await waitFor(`window.__files.length === 1`, 20000)) { problems.push('ai245 A5: Send to the audience with notes wrote no file'); return; }
    await sleep(600); await press('Escape'); await sleep(300);
    await openShare();
    const last = JSON.parse(await evaluate(`JSON.stringify({ line: (p => p ? p.textContent : '')(${card('.share-last span')}), again: (b => b ? b.textContent : '')(${card('[data-again]')}), pressed: (b => b ? b.dataset.choice : '')(${card('[data-choice][aria-pressed="true"]')}) })`));
    check(/^Sent to Downloads at .*: For presenters: with notes/.test(last.line) && last.again === 'Make: Slides only' && last.pressed === 'slides', 'ai245 A5: the Share card should name what was made last and say that the button makes Slides only (round 246: "Make: Slides only"): ' + JSON.stringify(last));
    await evaluate(`${card('[data-again]')}.click(); 1`);
    if (!await waitFor(`window.__files.length === 2`, 20000)) problems.push('ai245 A5: Make it again wrote no file');
    else {
      const again = await evaluate(`window.__files[1].blob.text().then(t => /class="speaker-notes"/.test(t))`);
      const first = await evaluate(`window.__files[0].blob.text().then(t => /class="speaker-notes"/.test(t))`);
      check(first && !again, 'ai245 A5: Make it again on Slides only should write a copy without speaker notes (the first, with notes, had them: ' + first + ')');
    }
    await press('Escape'); await sleep(300);
    });

    await part('ai246', 2, async () => {
    // ---- Round 246 AI and translation: the translation check after Translate everything (A14: Look at, Show lists those first, Ctrl+Shift+Enter, Ctrl+Enter), the end line of a run
    //      split by a change (A2), the line after Undo and Redo (A6), one count and no count in the status line (A7, A9), the slide named in the original language (A10),
    //      the Show list whole (A12), Set up… comes back (A4) and is the main button (A11), a proposal that only gives the request back starts unticked (A1), no "t0" in the status (A14)
    const FAKE_AI246 = `(() => {
      window.__ai246 = { calls: 0 };
      const ask = text => (/Request[^:\\n]*: (.*)/s.exec(text) || [0, ''])[1];
      const allowed = schema => { const a = schema && schema.properties && schema.properties.actions; if (!a) return []; if (a.prefixItems) return a.prefixItems.map(item => item.properties.target.const); const t = a.items && a.items.properties && a.items.properties.target; return t && t.enum ? t.enum : []; };
      const session = { inputQuota: 100000, measureInputUsage: async t => t.length / 4, clone: async () => session, destroy() {}, prompt: (text, options) => { const ok = allowed(options && options.responseConstraint); return Promise.resolve(JSON.stringify({ message: 'Punchier text t0.', actions: [{ type: 'rewrite', target: ok.length ? ok[0] : 't1', text: ask(text).trim() }] })); } };
      window.LanguageModel = { availability: async () => 'available', create: async () => session, params: async () => ({}) };
      const word = (o, w) => /[<>{}]/.test(w) ? w : o.targetLanguage + w.toLowerCase();
      window.Translator = { availability: async () => 'available', create: async o => ({ translate: text => { __ai246.calls++; return new Promise(done => setTimeout(() => done(/demo/i.test(text) ? text : text.split(' ').map(w => word(o, w)).join(' ')), 60)); }, destroy() {} }) };
      try { indexedDB.deleteDatabase('deck-local-ai'); } catch (e) {}
    })(); 1`;
    const { result: { identifier: stub } } = await call('Page.addScriptToEvaluateOnNewDocument', { source: FAKE_AI246 });
    const ctrl = async (key, code, shift) => { const vk = key === 'Enter' ? 13 : key.toUpperCase().charCodeAt(0); await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers: shift ? 10 : 2, key, code, windowsVirtualKeyCode: vk }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers: shift ? 10 : 2, key, code, windowsVirtualKeyCode: vk }); await sleep(150); };
    const palette = async words => {
      await ctrl('k', 'KeyK'); await sleep(400);
      await evaluate(`(i => { i.value = ${JSON.stringify(words)}; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); })(document.querySelector('.palette-input')); 1`); await sleep(1200);
    };
    const openTranslations = async () => { await palette('translations'); return waitFor(`document.querySelectorAll('.trans-progress button').length >= 1 && !!document.querySelector('.trans-table .trans-row')`, 15000); };
    try {
      if (!await startEditor(1500, 950, false, page, 'next')) { problems.push('ai246: the editor did not open'); return; }
      if (!await openTranslations()) { problems.push('ai246: the Translations window did not open'); return; }
      await evaluate(`document.querySelector('[data-trans="io-menu"]').click(); 1`); await sleep(200);   // (German, nothing translated yet)
      await evaluate(`document.querySelector('[data-trans="add"]').click(); 1`); await sleep(300);
      await evaluate(`(s => { s.value = 'de'; s.dispatchEvent(new Event('change', { bubbles: true })); })(document.querySelector('.trans-choice')); 1`); await sleep(200);
      await evaluate(`document.querySelector('[data-trans="add-ok"]').click(); 1`); await sleep(1200);
      await press('Escape'); await sleep(400);
      await evaluate(`document.querySelector('.editor-lang-button').click(); 1`); await sleep(300);   // (A10: the canvas shows German, the language being written)
      await evaluate(`(b => b && b.click())(document.querySelector('[data-action="pick-language"][data-value="de"]')); 1`); await sleep(800);
      if (!await openTranslations()) { problems.push('ai246: the Translations window did not open again'); return; }
      await evaluate(`(b => b && b.click())([...document.querySelectorAll('.trans-progress button')].find(b => b.dataset.code === 'de')); 1`); await sleep(800);
      // A12: the Show list as wide as the choice it shows
      await evaluate(`(s => { s.value = 'open'; s.dispatchEvent(new Event('change', { bubbles: true })); })(document.querySelector('.trans-filter')); 1`); await sleep(400);
      const show = JSON.parse(await evaluate(`JSON.stringify((s => { const probe = document.createElement('span'), style = getComputedStyle(s); probe.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap;font:' + style.font; probe.textContent = s.selectedOptions[0].text; document.body.appendChild(probe); const need = probe.getBoundingClientRect().width; probe.remove(); return { need, width: s.getBoundingClientRect().width, text: s.selectedOptions[0].text }; })(document.querySelector('.trans-filter')))`));
      check(show.width >= show.need + 12, 'ai246 A12: the Show list should be as wide as the choice it shows, not cut: ' + JSON.stringify(show));
      // the run: the status line names slides in the original language, never a count or "texts shown"; the note counts as the language card does
      await evaluate(`(() => { const w = window.__run246 = { said: [], counts: [] }; const status = document.querySelector('.trans-status');
        new MutationObserver(() => { w.said.push(status.textContent); const chip = /^(\\d+) of (\\d+) done/.exec(document.querySelector('.trans-model').textContent), card = /^(\\d+) of (\\d+) texts/.exec((document.querySelector('.trans-progress [aria-pressed="true"] span') || {}).textContent || ''); if (chip && card) w.counts.push([chip[2], card[2]]); }).observe(status, { childList: true, characterData: true, subtree: true });
        new MutationObserver(() => { const chip = /^(\\d+) of (\\d+) done/.exec(document.querySelector('.trans-model').textContent), card = /^(\\d+) of (\\d+) texts/.exec((document.querySelector('.trans-progress [aria-pressed="true"] span') || {}).textContent || ''); if (chip && card) w.counts.push([chip[2], card[2]]); }).observe(document.querySelector('.trans-model'), { childList: true, characterData: true, subtree: true }); })(); 1`);
      await evaluate(`document.querySelector('[data-trans="machine"]').click(); 1`);
      await waitFor(`document.querySelectorAll('.trans-row[data-status="machine"]').length >= 4`, 15000);
      await evaluate(`(t => { t.value = 'Mein eigener Text'; t.dispatchEvent(new Event('change', { bubbles: true })); })([...document.querySelectorAll('.trans-row[data-status="missing"]:not([hidden]) textarea')].pop()); 1`);   // (A2: a change of the person's own during the run)
      await waitFor(`document.querySelector('[data-trans="machine"]').textContent === 'Translate everything'`, 120000); await sleep(800);
      const run = JSON.parse(await evaluate(`JSON.stringify({ said: __run246.said, counts: __run246.counts, status: document.querySelector('.trans-status').textContent, filter: document.querySelector('.trans-filter').value,
        shown: [...document.querySelectorAll('.trans-row:not([hidden])')].map(l => ({ look: !!l.dataset.look, chip: (c => c && !c.hidden ? c.textContent : '')(l.querySelector('.trans-look')), keep: l.querySelector('[data-trans="approve"]').textContent, again: (b => b ? b.textContent : '')(l.querySelector('[data-trans="row-machine"]')) })) })`));
      const during = run.said.slice(0, -1), titles = JSON.parse(await evaluate(`JSON.stringify([...document.querySelectorAll('#stage > section.scene')].map(s => s.dataset.title || s.dataset.name))`));
      const named = during.map(text => (/^Slide \d+ of \d+: (.*)$/.exec(text) || [])[1]).filter(Boolean);
      check(named.length > 0 && named.every(title => titles.includes(title)) && during.every(text => !/\(text \d|texts shown/.test(text)),
        'ai246 A7/A9/A10: while the run goes the status line should name the slide in the original language, with no count of texts and no "texts shown": ' + JSON.stringify(during.slice(0, 6)));
      check(run.counts.length > 0 && run.counts.every(([chip, card]) => chip === card), 'ai246 A7: the note beside Translate everything should count the texts as the language card does: ' + JSON.stringify(run.counts.slice(0, 4)));
      check(/split them into \d+ undo steps: the first Ctrl\+Z takes back the last (?:\d+ texts|text), the next one your own change before it\./.test(run.status), 'ai246 A2 (round 247 A7): a run split by a change should say how many undo steps and what the first and next Ctrl+Z take back: ' + run.status);
      check(/Look at \d+ of them first: they may be off\./.test(run.status) && run.filter === 'look' && run.shown.length > 0 && run.shown.every(row => row.look && /^Look at this one: \S/.test(row.chip) && row.keep === 'Keep' && row.again === 'Try again') && run.shown.some(row => /: the same words as the original$/.test(row.chip)),
        'ai246 A14: after the run the translations that seem off should come first (Show: Look at), each marked with its reason, Keep and Try again: ' + JSON.stringify({ status: run.status, filter: run.filter, shown: run.shown.filter((row, at, all) => all.findIndex(other => other.chip === row.chip) === at), count: run.shown.length }));
      // A6: Undo after the end line: the line counts the run's texts in the slides now; Redo again
      await evaluate(`document.querySelector('[data-trans="machine"]').focus(); 1`);
      await ctrl('z', 'KeyZ'); await sleep(900);
      const undone = await evaluate(`document.querySelector('.trans-status').textContent`);
      await evaluate(`document.querySelector('[data-trans="machine"]').focus(); 1`);
      await ctrl('y', 'KeyY'); await sleep(900);
      const redone = await evaluate(`document.querySelector('.trans-status').textContent`);
      const left = Number((/in the slides now: (\d+)/.exec(undone) || [])[1]), back = Number((/in the slides now: (\d+)/.exec(redone) || [])[1]);
      check(/^Undo or Redo changed the slides since the last run\./.test(undone) && back > left, 'ai246 A6: after Undo and Redo the status line should count the run\'s texts in the slides again: ' + JSON.stringify({ undone, redone }));
      // A14: Ctrl+Shift+Enter translates a marked row again; Ctrl+Enter keeps one (it leaves the Look at list)
      await evaluate(`(s => { s.value = 'look'; s.dispatchEvent(new Event('change', { bubbles: true })); })(document.querySelector('.trans-filter')); 1`); await sleep(500);
      const calls = await evaluate(`__ai246.calls`), looks = await evaluate(`document.querySelectorAll('.trans-row:not([hidden])').length`);
      await evaluate(`(f => f && f.focus())(document.querySelector('.trans-row:not([hidden]) .trans-field:not([hidden])')); 1`);
      await ctrl('Enter', 'Enter', true);
      const again = await waitFor(`__ai246.calls > ${calls} && document.querySelector('[data-trans="machine"]').textContent === 'Translate everything'`, 8000); await sleep(600);
      await evaluate(`(f => f && f.focus())(document.querySelector('.trans-row:not([hidden]) .trans-field:not([hidden])')); 1`);
      await ctrl('Enter', 'Enter'); await sleep(800);
      const kept = JSON.parse(await evaluate(`JSON.stringify({ shown: document.querySelectorAll('.trans-row:not([hidden])').length, status: document.querySelector('.trans-status').textContent })`));
      check(again && looks > 1 && kept.shown === looks - 1, 'ai246 A14: Ctrl+Shift+Enter should translate the row again and Ctrl+Enter keep it (one fewer to look at): ' + JSON.stringify({ again, looks, kept }));
      await press('Escape'); await sleep(400);

      // A4 + A11: the local model chosen without files: Set up… is the main button and comes back to Translations; Translate the whole deck names no "(Local model (…))"
      await evaluate(`localStorage.setItem('deck-local-ai.provider', 'local'); 1`);
      if (!await openTranslations()) { problems.push('ai246 A4: the Translations window did not open with the local model chosen'); return; }
      await waitFor(`!document.querySelector('[data-trans="setup"]').hidden`, 8000);
      const primary = await evaluate(`document.querySelector('[data-trans="setup"]').classList.contains('is-primary')`);
      await evaluate(`document.querySelector('[data-trans="setup"]').click(); 1`); await sleep(1200);
      const setup = JSON.parse(await evaluate(`JSON.stringify({ title: document.querySelector('#editorDialogTitle').textContent, back: (b => b ? b.textContent : '')(document.querySelector('.editor-dialog-back')), focus: document.activeElement && document.activeElement.matches('[data-ai-local-files]') })`));
      await press('Escape'); await sleep(1000);
      const returned = await evaluate(`!!document.querySelector('.editor-dialog:not([hidden]) .trans') && document.querySelector('#editorDialogTitle').textContent`);
      check(primary && setup.back === '‹ Translations' && setup.focus && returned === 'Translations', 'ai246 A4/A11: Set up… should be the main button, open On-device AI with "‹ Translations" and the keyboard on Choose files, and Esc should come back to Translations: ' + JSON.stringify({ primary, setup, returned }));
      await press('Escape'); await sleep(400);
      await palette('Translate the whole deck');
      await waitFor(`!!document.querySelector('.ai-deck-go')`, 8000); await sleep(1200);
      const deckWindow = JSON.parse(await evaluate(`JSON.stringify({ intro: document.querySelector('.ai-deck .is-tip').textContent, setup: document.querySelector('.ai-deck-setup').classList.contains('is-primary'), go: document.querySelector('.ai-deck-go').classList.contains('is-primary') })`));
      check(/^The local model writes/.test(deckWindow.intro) && deckWindow.setup && !deckWindow.go, 'ai246 A11: Translate the whole deck without the model\'s files should say "The local model writes…" and make Set up… the main button: ' + JSON.stringify(deckWindow));
      await press('Escape'); await sleep(400);
      await evaluate(`localStorage.removeItem('deck-local-ai.provider'); 1`);

      // A1 + A14: a proposal that is only the request's words starts unticked with its note; the status line shows no id such as t0
      await evaluate(`document.querySelector('.editor-lang-button').click(); 1`); await sleep(300);
      await evaluate(`(b => b && b.click())(document.querySelector('[data-action="pick-language"][data-value=""]') || document.querySelector('[data-action="pick-language"]')); 1`); await sleep(800);
      if (!await openPanel()) { problems.push('ai246 A1: the AI assistant did not open'); return; }
      await askNow('Make point 2 punchier');
      await waitFor(`!!document.querySelector('.editor-assistant .ai-row') && !document.querySelector('[data-ai="ask"]').disabled`, 12000); await sleep(300);
      const echo = JSON.parse(await evaluate(`JSON.stringify({ rows: [...document.querySelectorAll('.ai-row')].map(li => ({ checked: li.querySelector('[data-ai-pick]').checked, note: (li.querySelector('.ai-row-note') || {}).textContent || '', sum: (li.querySelector('.ai-row-sum') || {}).textContent || '' })), status: document.querySelector('.ai-progress').textContent })`));
      check(echo.rows.length === 1 && !echo.rows[0].checked && /came back other than asked/.test(echo.rows[0].note) && /the words of your request/.test(echo.rows[0].sum) && !/t0/.test(echo.status),
        'ai246 A1/A14: a new text that only gives the request back should start unticked, say so, and the status line should show no id: ' + JSON.stringify(echo));
      await press('Escape'); await sleep(300);
    } finally { await call('Page.removeScriptToEvaluateOnNewDocument', { identifier: stub }).catch(() => {}); }
    });

    await part('ai247', 8, async () => {
    // ---- Round 247 AI and translation: a translation check you can trust (A1: German is not "still English", Edit and Use the original on a flagged row), the Look at count is what
    //      Show lists (A2), one count of texts before and during a run (A4, A5), "1 translation marked as checked" (A8), Try again with the same words (A9), the keyboard after Set up… (A11)
    const FAKE_AI247 = `(() => {
      window.__ai247 = { calls: 0 };
      const word = (o, w) => /[<>{}]/.test(w) ? w : o.targetLanguage + w.toLowerCase();
      const german = 'Der Editor ist in derselben Datei und hier nicht im Netz, das ist sehr gut.';
      window.Translator = { availability: async () => 'available', create: async o => ({ translate: text => { __ai247.calls++; return new Promise(done => setTimeout(() => done(/demo/i.test(text) ? text : /\\bfile\\b/i.test(text) && !/[<{]/.test(text) && text.split(' ').length > 6 ? german : text.split(' ').map(w => word(o, w)).join(' ')), 40)); }, destroy() {} }) };
      try { indexedDB.deleteDatabase('deck-local-ai'); } catch (e) {}
    })(); 1`;
    const { result: { identifier: stub } } = await call('Page.addScriptToEvaluateOnNewDocument', { source: FAKE_AI247 });
    const ctrl = async (key, code) => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers: 2, key, code, windowsVirtualKeyCode: key.toUpperCase().charCodeAt(0) }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers: 2, key, code, windowsVirtualKeyCode: key.toUpperCase().charCodeAt(0) }); await sleep(150); };
    const palette = async words => {
      await ctrl('k', 'KeyK'); await sleep(400);
      await evaluate(`(i => { i.value = ${JSON.stringify(words)}; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); })(document.querySelector('.palette-input')); 1`); await sleep(1200);
    };
    const openTranslations = async () => { await palette('translations'); return waitFor(`document.querySelectorAll('.trans-progress button').length >= 1 && !!document.querySelector('.trans-table .trans-row')`, 15000); };
    const filter = value => evaluate(`(s => { s.value = '${value}'; s.dispatchEvent(new Event('change', { bubbles: true })); })(document.querySelector('.trans-filter')); 1`);
    const CARD = `((document.querySelector('.trans-progress [aria-pressed="true"] span') || {}).textContent || '')`;
    try {
      if (!await startEditor(1500, 950, false, page, 'next')) { problems.push('ai247: the editor did not open'); return; }
      if (!await openTranslations()) { problems.push('ai247: the Translations window did not open'); return; }
      await evaluate(`document.querySelector('[data-trans="io-menu"]').click(); 1`); await sleep(200);
      await evaluate(`document.querySelector('[data-trans="add"]').click(); 1`); await sleep(300);
      await evaluate(`(s => { s.value = 'de'; s.dispatchEvent(new Event('change', { bubbles: true })); })(document.querySelector('.trans-choice')); 1`); await sleep(200);
      await evaluate(`document.querySelector('[data-trans="add-ok"]').click(); 1`); await sleep(1200);
      await evaluate(`(b => b && b.click())([...document.querySelectorAll('.trans-progress button')].find(b => b.dataset.code === 'de')); 1`); await sleep(800);
      // A4: before a run the card, the status line and the note count the same rows (a group of the same words once)
      await filter('all'); await sleep(500);
      const before = JSON.parse(await evaluate(`JSON.stringify({ card: ${CARD}, status: document.querySelector('.trans-status').textContent, note: document.querySelector('.trans-model').textContent, rows: document.querySelectorAll('.trans-row:not([hidden])').length })`));
      const [, done0, total0] = /^(\d+) of (\d+) texts/.exec(before.card) || [], left0 = Number((/^(\d+) texts? to translate/.exec(before.note) || [])[1]);
      check(Number(total0) === before.rows && before.status === before.rows + ' texts shown.' && Number(done0) + left0 === Number(total0), 'ai247 A4: the card, "N texts shown" and "N texts to translate" should count the same rows: ' + JSON.stringify(before));
      // A5: during the run the note and the card say the same number done
      await evaluate(`(() => { const w = window.__run247 = { pairs: [] }; new MutationObserver(() => { const chip = /^(\\d+) of (\\d+) done/.exec(document.querySelector('.trans-model').textContent), card = /^(\\d+) of (\\d+) texts/.exec(${CARD}); if (chip && card) w.pairs.push([chip[1] + '/' + chip[2], card[1] + '/' + card[2]]); }).observe(document.querySelector('.trans-model'), { childList: true, characterData: true, subtree: true }); })(); 1`);
      await evaluate(`document.querySelector('[data-trans="machine"]').click(); 1`);
      await waitFor(`document.querySelector('[data-trans="machine"]').textContent === 'Stop'`, 8000);
      await waitFor(`document.querySelector('[data-trans="machine"]').textContent === 'Translate everything'`, 120000); await sleep(800);
      const pairs = JSON.parse(await evaluate(`JSON.stringify(__run247.pairs)`));
      check(pairs.length > 3 && pairs.every(([chip, card]) => chip === card), 'ai247 A5: while the run goes the note and the card should say the same number done: ' + JSON.stringify(pairs.filter(([chip, card]) => chip !== card).slice(0, 4)));
      // A1 + A2: German is not "still English"; Look at N is the number of rows Show lists
      const end = JSON.parse(await evaluate(`JSON.stringify({ status: document.querySelector('.trans-status').textContent, filter: document.querySelector('.trans-filter').value, card: ${CARD},
        rows: [...document.querySelectorAll('.trans-row:not([hidden])')].map(l => ({ chip: (c => c && !c.hidden ? c.textContent : '')(l.querySelector('.trans-look')), tr: l.querySelector('.trans-field').value,
          buttons: [...l.querySelectorAll('.trans-actions button')].filter(b => !b.hidden).map(b => b.textContent) })) })`));
      const lookAt = Number((/look at (\d+)/.exec(end.card) || [])[1]), firstLine = Number((/Look at (\d+) of them first/.exec(end.status) || [])[1]);
      check(end.filter === 'look' && lookAt === end.rows.length && firstLine === end.rows.length, 'ai247 A2: "look at N" on the card and in the end line should be the rows Show lists: ' + JSON.stringify({ lookAt, firstLine, shown: end.rows.length, status: end.status }));
      check(!end.rows.some(row => /Datei/.test(row.tr) && /still reads as/.test(row.chip)), 'ai247 A1: a German translation should never be marked "It still reads as English": ' + JSON.stringify(end.rows.filter(row => /Datei/.test(row.tr)).slice(0, 2)));
      check(end.rows.length > 1 && end.rows.every(row => ['Keep', 'Edit', 'Use the original', 'Try again'].every(name => row.buttons.includes(name))), 'ai247 A1: a flagged row should offer Keep, Edit, Use the original and Try again: ' + JSON.stringify(end.rows.slice(0, 2)));
      // A1: Edit puts the keyboard in the text; Keep says "1 translation" (A8) and goes on to the next row shown
      await evaluate(`[...document.querySelector('.trans-row:not([hidden])').querySelectorAll('[data-trans="edit"]')][0].click(); 1`); await sleep(300);
      const edited = await evaluate(`document.activeElement === document.querySelector('.trans-row:not([hidden]) .trans-field')`);
      const second = await evaluate(`[...document.querySelectorAll('.trans-row:not([hidden])')][1].dataset.row`);
      await evaluate(`document.querySelector('.trans-row:not([hidden]) [data-trans="approve"]').click(); 1`); await sleep(800);
      const kept = JSON.parse(await evaluate(`JSON.stringify({ status: document.querySelector('.trans-status').textContent, focus: (r => r ? r.dataset.row : '')(document.activeElement.closest('.trans-row')), shown: document.querySelectorAll('.trans-row:not([hidden])').length })`));
      check(edited && kept.status === '1 translation marked as checked.' && kept.focus === second && kept.shown === end.rows.length - 1, 'ai247 A1/A8: Edit should put the keyboard in the text; Keep should say "1 translation marked as checked." and go on to the next row: ' + JSON.stringify({ edited, kept, second }));
      // A1: Use the original: the row leaves the list, checked
      await evaluate(`document.querySelector('.trans-row:not([hidden]) [data-trans="copy"]').click(); 1`); await sleep(800);
      const used = JSON.parse(await evaluate(`JSON.stringify({ status: document.querySelector('.trans-status').textContent, shown: document.querySelectorAll('.trans-row:not([hidden])').length, card: ${CARD} })`));
      check(/^The original words are now the translation, marked as checked\./.test(used.status) && used.shown === kept.shown - 1 && Number((/look at (\d+)/.exec(used.card) || [0, 0])[1]) === used.shown, 'ai247 A1: Use the original should take the row out of the list, checked: ' + JSON.stringify(used));
      // A9: Try again that gets the same words back says so and keeps the row
      const same = await evaluate(`(l => l ? l.dataset.row : '')([...document.querySelectorAll('.trans-row:not([hidden])')].find(l => /same words/.test((l.querySelector('.trans-look') || {}).textContent || '') && /demo/i.test(l.querySelector('.trans-original').textContent)))`);   // (a text the stand-in gives back as it is, also on its own)
      if (same) {
        const calls = await evaluate(`__ai247.calls`);
        await evaluate(`document.querySelector('.trans-row[data-row="${same}"] [data-trans="row-machine"]').click(); 1`);
        await waitFor(`__ai247.calls > ${calls} && document.querySelector('[data-trans="machine"]').textContent === 'Translate everything'`, 8000); await sleep(600);
        const again = JSON.parse(await evaluate(`JSON.stringify({ status: document.querySelector('.trans-status').textContent, look: !!document.querySelector('.trans-row[data-row="${same}"]:not([hidden])[data-look]') })`));
        check(/^The translator gave the same words again, so nothing changed\./.test(again.status) && again.look, 'ai247 A9: Try again with the same words should say so and keep the row: ' + JSON.stringify(again));
      } else problems.push('ai247 A9: no row with the same words to try again');
      await press('Escape'); await sleep(400);

      // A11: back from Set up… (Esc): the keyboard is on the main button, in Translations and in Translate the whole deck
      await evaluate(`localStorage.setItem('deck-local-ai.provider', 'local'); 1`);
      if (!await openTranslations()) { problems.push('ai247 A11: the Translations window did not open with the local model chosen'); return; }
      await waitFor(`!document.querySelector('[data-trans="setup"]').hidden`, 8000);
      await evaluate(`document.querySelector('[data-trans="setup"]').click(); 1`); await sleep(1200);
      await press('Escape'); await sleep(1200);
      const trans = await evaluate(`(e => e.dataset.trans || e.className || e.tagName)(document.activeElement)`);
      await press('Escape'); await sleep(400);
      await palette('Translate the whole deck');
      await waitFor(`!!document.querySelector('.ai-deck-setup:not([hidden])')`, 8000); await sleep(600);
      await evaluate(`document.querySelector('.ai-deck-setup').click(); 1`); await sleep(1200);
      await press('Escape'); await sleep(1200);
      const deckFocus = await evaluate(`document.activeElement.className`);
      check(trans === 'setup' && /ai-deck-setup/.test(deckFocus), 'ai247 A11: back from Set up… the keyboard should be on Set up… again (no model files yet), not on the first card or list: ' + JSON.stringify({ trans, deckFocus }));
      await press('Escape'); await sleep(400);
      await evaluate(`localStorage.removeItem('deck-local-ai.provider'); 1`);
    } finally { await call('Page.removeScriptToEvaluateOnNewDocument', { identifier: stub }).catch(() => {}); }
    });

    await part('final242', 6, async () => {
    // ---- Round 242 final: a box as wide as the slide still moves by the arrow keys (the stop at the edge is said once); a gallery with no free room says so; the menu path of a Dutch eyebrow is English to a screen reader
    const deckFile = join(folder, 'final242.html');
    const slidesHtml = '<section class="scene" data-name="f242-wide" data-title="Wide"><div class="content"><h2>A wide box</h2></div><p class="text-box is-free" style="--x: 0px; --y: 500px; --w: 1600px">Words as wide as the slide</p><p class="text-box is-free" style="--x: 1300px; --y: 700px; --w: 300px">At the right edge</p></section>' +
      '<section class="scene" data-name="f242-full" data-title="Full"><div class="content"><h2>No room left</h2><ul class="big-list"><li>A first long point that fills its whole line of the slide</li><li>A second long point that fills its whole line of the slide</li><li>A third long point that fills its whole line of the slide</li><li>A fourth long point that fills its whole line of the slide</li><li>A fifth long point that fills its whole line of the slide</li></ul></div><div class="image-placeholder is-free" style="--x: 40px; --y: 40px; --w: 1520px; --h: 820px"></div></section>';
    writeFileSync(deckFile, readFileSync(page, 'utf8').replace('<!-- ==================== END OF THE SLIDES', slidesHtml + '<!-- ==================== END OF THE SLIDES'));
    const keyDown = async (key, code, vk, modifiers = 0) => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers, key, code, windowsVirtualKeyCode: vk }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, key, code, windowsVirtualKeyCode: vk }); await sleep(200); };
    const blurText = () => evaluate(`(a => { if (a && a.isContentEditable) a.blur(); })(document.activeElement); 1`);
    if (await startEditor(1366, 768, false, deckFile, 'f242-wide')) {
      const xOf = n => evaluate(`Math.round(parseFloat(document.querySelectorAll('.editor-canvas .text-box.is-free')[${n}].style.getPropertyValue('--x')))`);
      await click(`document.querySelectorAll('.editor-canvas .text-box.is-free')[0]`); await sleep(300); await blurText();
      await keyDown('ArrowRight', 'ArrowRight', 39); await keyDown('ArrowRight', 'ArrowRight', 39); const right = await xOf(0);
      await keyDown('ArrowLeft', 'ArrowLeft', 37); await keyDown('ArrowLeft', 'ArrowLeft', 37); await keyDown('ArrowLeft', 'ArrowLeft', 37); const left = await xOf(0);
      check(right > 0 && left < 0, 'final 242: a box as wide as the slide did not move by the arrow keys ' + JSON.stringify({ right, left }));
      await click(`document.querySelectorAll('.editor-canvas .text-box.is-free')[1]`); await sleep(300); await blurText();
      await evaluate(`(r => r && (r.textContent = ''))(document.getElementById('srAnnouncer')); 1`);
      await keyDown('ArrowRight', 'ArrowRight', 39); await sleep(200);
      const said = await evaluate(`(r => r ? r.textContent : '')(document.getElementById('srAnnouncer'))`);
      check(/edge of the slide/i.test(said) && await xOf(1) === 1300, 'final 242: a box at the edge moved, or its stop was not said (' + said + ')');
    } else problems.push('final 242: the editor did not open on the wide slide');
    if (await startEditor(1366, 768, false, deckFile, 'f242-full')) {
      const made = await evaluate(`(async () => { const out = []; for (const colour of ['#36c', '#c63']) { const c = document.createElement('canvas'); c.width = 900; c.height = 600; const x = c.getContext('2d'); x.fillStyle = colour; x.fillRect(0, 0, 900, 600); out.push(await new Promise(done => c.toBlob(b => { const r = new FileReader(); r.onload = () => done(r.result); r.readAsDataURL(b); }, 'image/png'))); } return out; })()`);
      await evaluate(`document.querySelectorAll('.toast').forEach(t => t.remove()); 1`);
      await evaluate(`(async () => { const dt = new DataTransfer(); const urls = ${JSON.stringify(made)}; for (let i = 0; i < urls.length; i++) dt.items.add(new File([await (await fetch(urls[i])).blob()], 'photo-' + (i + 1) + '.png', { type: 'image/png' }));
        const s = document.querySelector('.editor-canvas section.scene'), r = s.getBoundingClientRect(); s.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, bubbles: true, cancelable: true })); return 1; })()`);
      await waitFor(`document.querySelectorAll('.editor-canvas section.scene .image-frame img[data-asset]').length >= 2`, 8000); await sleep(800);
      check(await evaluate(`[...document.querySelectorAll('.toast')].some(t => /no free room/i.test(t.textContent))`), 'final 242: a gallery dropped on a slide with no free room lands on the words without a word');
    } else problems.push('final 242: the editor did not open on the full slide');
    // the eyebrow's menu path stays English (lang="en") in the Dutch slides
    await call('Emulation.clearDeviceMetricsOverride');
    await call('Page.navigate', { url: pathToFileURL(page).href + '?lang=nl' });
    if (await waitFor(PAGE_STARTED, 60000)) {
      const eyebrows = await evaluate(`['languages', 'versions'].map(name => (e => e ? e.closest('[lang]').getAttribute('lang') + ':' + e.textContent.trim() : 'none')(document.querySelector('section.scene[data-name="' + name + '"] .eyebrow.is-path')))`);
      check(eyebrows.every(line => /^en:Settings/.test(line)), 'final 242: the English menu path of a Dutch eyebrow is not marked lang="en" ' + JSON.stringify(eyebrows));
    } else problems.push('final 242: the Dutch slides did not start');
    await evaluate(`try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} 1`);
    });

    await part('final243', 1, async () => {
    // ---- Round 243 final: Ctrl+Shift+arrows nudge a free element by 1 px (one Undo for a run; Ctrl+Shift+↑ is no layer order), in Help › Keyboard shortcuts; a paste in a heading ends with the slide name following it,
    //      and the next typing on another slide of that chapter keeps its name; a gallery's own slide carries none of the full slide's narration, cues, speaker, notes for the author or review ids
    const deckFile = join(folder, 'final243.html');
    const slidesHtml = '<section class="scene" data-name="f243-free" data-title="Free"><div class="content"><h2>Free</h2></div><p class="text-box is-free" style="--x: 300px; --y: 400px; --w: 400px">One</p><p class="text-box is-free" style="--x: 900px; --y: 400px; --w: 400px">Two</p></section>' +
      '<section class="scene" data-name="f243-sales" data-title="Sales"><div class="content"><h2>Sales</h2><p>The first slide of the chapter.</p></div></section>' +
      '<section class="scene" data-name="f243-q3" data-title="Sales"><div class="content"><h2>Q3 numbers</h2><p>The second slide of the chapter.</p></div></section>' +
      '<section class="scene" data-name="f243-full" data-title="Full" data-narration="Hello there" data-cues="Sound: intro music" data-speaker="Anna" data-editor-note="[Bo] fix this" data-rid="r9" data-advance="5"><div class="content"><h2 data-rid="r10">No room left</h2><ul class="big-list"><li>A first long point that fills its whole line of the slide</li><li>A second long point that fills its whole line of the slide</li><li>A third long point that fills its whole line of the slide</li><li>A fourth long point that fills its whole line of the slide</li><li>A fifth long point that fills its whole line of the slide</li></ul></div><div class="image-placeholder is-free" style="--x: 40px; --y: 40px; --w: 1520px; --h: 820px"></div><aside class="speaker-notes" data-tr-nl="&lt;p&gt;Geheim&lt;/p&gt;"><p>Secret</p></aside></section>';
    writeFileSync(deckFile, readFileSync(page, 'utf8').replace('<!-- ==================== END OF THE SLIDES', slidesHtml + '<!-- ==================== END OF THE SLIDES'));
    const keyDown = async (key, code, vk, modifiers = 0) => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers, key, code, windowsVirtualKeyCode: vk }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, key, code, windowsVirtualKeyCode: vk }); await sleep(200); };
    const blurText = () => evaluate(`(a => { if (a && a.isContentEditable) a.blur(); })(document.activeElement); 1`);
    const ctrlZ = async () => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers: 2, key: 'z', code: 'KeyZ', windowsVirtualKeyCode: 90 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers: 2, key: 'z', code: 'KeyZ', windowsVirtualKeyCode: 90 }); await sleep(600); };
    // 1. Ctrl+Shift+arrows: 1 px (modifiers 2 + 8 = Ctrl+Shift), never the layer order; one Undo takes the run back
    if (await startEditor(1366, 768, false, deckFile, 'f243-free')) {
      const place = () => evaluate(`(e => e ? [parseFloat(e.style.getPropertyValue('--x')), parseFloat(e.style.getPropertyValue('--y')), [...e.parentElement.children].indexOf(e)] : null)(document.querySelectorAll('.editor-canvas .text-box.is-free')[0])`);
      await click(`document.querySelectorAll('.editor-canvas .text-box.is-free')[0]`); await sleep(300); await blurText();
      const start = await place();
      await keyDown('ArrowRight', 'ArrowRight', 39, 10); await keyDown('ArrowRight', 'ArrowRight', 39, 10); await keyDown('ArrowRight', 'ArrowRight', 39, 10);
      await keyDown('ArrowUp', 'ArrowUp', 38, 10);
      const moved = await place();
      check(start && moved && moved[0] - start[0] === 3 && moved[1] - start[1] === -1 && moved[2] === start[2], 'final 243: Ctrl+Shift+arrows did not move the free box by 1 px (or Ctrl+Shift+↑ changed its order) ' + JSON.stringify({ start, moved }));
      await ctrlZ();
      const back = await place();
      check(back && back[0] === start[0] && back[1] === start[1], 'final 243: one Undo did not take a run of 1 px nudges back ' + JSON.stringify({ start, back }));
      await keyDown('ArrowDown', 'ArrowDown', 40, 2); await sleep(200);   // (Ctrl+↓ alone is still the layer order)
      check((await place())[1] === start[1], 'final 243: Ctrl+↓ moved the box instead of changing its order');
      await press('?'); await waitFor(`!!document.querySelector('.shortcuts-sheet')`, 5000);
      check(await evaluate(`[...document.querySelectorAll('.shortcuts-sheet [data-find]')].some(row => row.dataset.find.includes("ctrl+shift+arrows") && row.dataset.find.includes("1 px"))`), 'final 243: Help › Keyboard shortcuts does not list Ctrl+Shift+arrows ' + await evaluate(`JSON.stringify([!!document.querySelector('.shortcuts-sheet'), [...document.querySelectorAll('.shortcuts-sheet [data-find]')].map(r => r.dataset.find).filter(f => /arrow/.test(f))])`));
      await press('Escape'); await sleep(300);
    } else problems.push('final 243: the editor did not open on the free slide');
    // 2. a paste in the chapter's first heading: the slide name follows at once; typing next in the second slide's heading keeps it in the chapter (round 286: the paste renamed the whole chapter, so the second slide is in "Revenue")
    if (await startEditor(1366, 768, false, deckFile, 'f243-sales')) {
      await click(`document.querySelector('.editor-canvas h2')`); await sleep(300);
      await click(`document.querySelector('.editor-canvas h2')`); await sleep(300);
      await evaluate(`(h => { h.focus(); document.getSelection().selectAllChildren(h); const dt = new DataTransfer(); dt.setData('text/plain', 'Revenue'); h.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); return 1; })(document.querySelector('.editor-canvas h2'))`); await sleep(500);
      const named = await evaluate(`document.querySelector('.editor-canvas section.scene').getAttribute('data-title') + ' | ' + document.querySelector('.editor-canvas h2').textContent`);
      check(/^Revenue \| Revenue$/.test(named), 'final 243: after a paste in the heading the slide name did not follow it (' + named + ')');
      await blurText(); await press('Escape'); await sleep(300);
      await evaluate(`(l => l && l.click())([...document.querySelectorAll('.editor-slide-list > li')].find(li => /Q3 numbers/.test(li.textContent))); 1`); await sleep(900);
      await click(`document.querySelector('.editor-canvas h2')`); await sleep(300);
      await click(`document.querySelector('.editor-canvas h2')`); await sleep(300);
      await evaluate(`(h => { h.focus(); const r = document.createRange(); r.selectNodeContents(h); r.collapse(false); document.getSelection().removeAllRanges(); document.getSelection().addRange(r); return 1; })(document.querySelector('.editor-canvas h2'))`);
      await call('Input.insertText', { text: ' Europe' }); await sleep(300);
      await blurText(); await press('Escape'); await sleep(600);
      const kept = await evaluate(`document.querySelector('.editor-canvas section.scene').getAttribute('data-title') + ' | ' + document.querySelector('.editor-canvas h2').textContent`);
      check(/^Revenue \| Q3 numbers Europe$/.test(kept), 'final 243: typing in the second slide\'s heading after a paste elsewhere took it out of its chapter (the chapter is now named Revenue by the paste in its first slide; round 286) (' + kept + ')');
    } else problems.push('final 243: the editor did not open on the chapter');
    // 3. seven pictures on a full slide: their own slide, without the full slide's private marks
    if (await startEditor(1366, 768, false, deckFile, 'f243-full')) {
      const made = await evaluate(`(async () => { const out = []; for (let i = 0; i < 7; i++) { const c = document.createElement('canvas'); c.width = 300; c.height = 200; const x = c.getContext('2d'); x.fillStyle = 'hsl(' + i * 50 + ' 60% 50%)'; x.fillRect(0, 0, 300, 200); out.push(await new Promise(done => c.toBlob(b => { const r = new FileReader(); r.onload = () => done(r.result); r.readAsDataURL(b); }, 'image/png'))); } return out; })()`);
      await evaluate(`(async () => { const dt = new DataTransfer(); const urls = ${JSON.stringify(made)}; for (let i = 0; i < urls.length; i++) dt.items.add(new File([await (await fetch(urls[i])).blob()], 'photo-' + (i + 1) + '.png', { type: 'image/png' }));
        const s = document.querySelector('.editor-canvas section.scene'), r = s.getBoundingClientRect(); s.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, bubbles: true, cancelable: true })); return 1; })()`);
      await waitFor(`document.querySelectorAll('.editor-canvas section.scene .image-frame img[data-asset]').length >= 7`, 10000); await sleep(800);
      const own = await evaluate(`(s => ({ name: s.dataset.name, pictures: s.querySelectorAll('.image-frame img[data-asset]').length, marks: [s, ...s.querySelectorAll('*')].flatMap(e => [...e.attributes].map(a => a.name)).filter(n => /^data-(narration|cues|speaker|editor-note|review-ids|rid|advance)/.test(n)) }))(document.querySelector('.editor-canvas section.scene'))`);
      check(own.name !== 'f243-full' && own.pictures === 7 && !own.marks.length, 'final 243: the gallery\'s own slide kept marks of the full slide, or is not a new slide ' + JSON.stringify(own));
    } else problems.push('final 243: the editor did not open on the full slide');
    await evaluate(`try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} 1`);
    });
    await part('editor244', 5, async () => {
    // ---- Round 244 editor: a drop of several photos puts them where they fit and offers On this slide / New slide / One slide per photo (one undo step each), a gallery's own slide
    // drops the full slide's transcript, kept drawings and planned time, Esc leaves the Form view first, its agenda number is "Number" and its picture has the slide's layout, a copying drag
    // and a dropped photo name their undo steps, a box hanging off the slide keeps its middle for moving and a drag keeps it on the slide, a short tip on a short window, the Ctrl+D ghost
    const deckFile = join(folder, 'editor244.html');
    const slidesHtml = '<section class="scene" data-name="e244-list" data-title="List"><div class="content"><h2>Three points</h2><ul class="big-list"><li>First point</li><li>Second point</li><li>Third point</li></ul></div></section>' +
      '<section class="scene" data-name="e244-full" data-title="Full" data-estimate="45" data-transcript="said once" data-transcript-nl="ooit gezegd"><div class="content"><h2>No room left</h2><ul class="big-list"><li>A first long point that fills its whole line of the slide</li><li>A second long point that fills its whole line of the slide</li><li>A third long point that fills its whole line of the slide</li><li>A fourth long point that fills its whole line of the slide</li><li>A fifth long point that fills its whole line of the slide</li></ul></div><div class="image-placeholder is-free" style="--x: 40px; --y: 40px; --w: 1520px; --h: 820px"></div><svg class="ink-kept" data-ink="talk" viewBox="0 0 1600 900"><path d="M0 0L10 10"/></svg></section>' +
      '<section class="scene" data-name="e244-free" data-title="Free"><div class="content"><h2>Free</h2></div><p class="text-box is-free" style="--x: 200px; --y: 300px; --w: 300px">Box</p><p class="text-box is-free" style="--x: 600px; --y: 760px; --w: 500px; --h: 300px">Hanging</p></section>';
    writeFileSync(deckFile, readFileSync(page, 'utf8').replace('<!-- ==================== END OF THE SLIDES', slidesHtml + '<!-- ==================== END OF THE SLIDES'));
    const keyDown = async (key, code, vk, modifiers = 0) => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers, key, code, windowsVirtualKeyCode: vk }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, key, code, windowsVirtualKeyCode: vk }); await sleep(200); };
    const ctrlZ = async () => { await keyDown('z', 'KeyZ', 90, 2); await sleep(500); };
    const blurText = () => evaluate(`(a => { if (a && a.isContentEditable) a.blur(); })(document.activeElement); 1`);
    const slideCount = () => evaluate(`document.querySelectorAll('.editor-slide-list > li').length`);
    const frameCount = () => evaluate(`document.querySelectorAll('.editor-canvas section.scene .image-frame img[data-asset]').length`);
    const canvasName = () => evaluate(`document.querySelector('.editor-canvas section.scene').dataset.name`);
    const pressed = () => evaluate(`(c => c ? (c.querySelector('[aria-pressed="true"]') || {}).dataset?.place || '' : null)(document.querySelector('.editor-drop-choice'))`);
    const lastToast = () => evaluate(`[...document.querySelectorAll('.toast')].map(t => t.textContent).join(' | ')`);
    const pictures = count => evaluate(`(async () => { const out = []; for (let i = 0; i < ${count}; i++) { const c = document.createElement('canvas'); c.width = 400; c.height = 300; const x = c.getContext('2d'); x.fillStyle = 'hsl(' + i * 47 + ' 60% 50%)'; x.fillRect(0, 0, 400, 300); out.push(await new Promise(done => c.toBlob(b => { const r = new FileReader(); r.onload = () => done(r.result); r.readAsDataURL(b); }, 'image/png'))); } return out; })()`);
    const dropPictures = urls => evaluate(`(async () => { const dt = new DataTransfer(); const urls = ${JSON.stringify(urls)}; for (let i = 0; i < urls.length; i++) dt.items.add(new File([await (await fetch(urls[i])).blob()], 'photo-' + (i + 1) + '.png', { type: 'image/png' }));
      const s = document.querySelector('.editor-canvas section.scene'), r = s.getBoundingClientRect(); s.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, bubbles: true, cancelable: true })); return 1; })()`);
    // 1. E3: three photos on a slide with room: on this slide, the chooser says so; New slide, then One slide per photo, each one undo step; one Undo takes it all away
    if (await startEditor(1366, 768, false, deckFile, 'e244-list')) {
      const slidesBefore = await slideCount();
      await dropPictures(await pictures(3));
      await waitFor(`document.querySelectorAll('.editor-canvas section.scene .image-frame img[data-asset]').length >= 3 && !!document.querySelector('.editor-drop-choice')`, 10000); await sleep(600);
      const chip = await evaluate(`(c => c && { role: c.getAttribute('role'), label: c.getAttribute('aria-label'), buttons: [...c.querySelectorAll('[data-place]')].map(b => b.textContent), inSlide: !!c.closest('section.scene') })(document.querySelector('.editor-drop-choice'))`);
      check(chip && chip.role === 'group' && chip.label && chip.buttons.length === 3 && !chip.inSlide && await pressed() === 'here' && await canvasName() === 'e244-list', 'editor244: three photos on a slide with room are not placed on it with a chooser ' + JSON.stringify({ chip, pressed: await pressed() }));
      await keyDown('t', 'KeyT', 84, 1);   // Alt+T: the keyboard goes to the chooser, on the pressed choice
      check(await evaluate(`!!document.activeElement && document.activeElement.matches('.editor-drop-choice [data-place="here"]')`), 'editor244: Alt+T did not reach the photo chooser');
      await keyDown('ArrowRight', 'ArrowRight', 39);
      await call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
      await waitFor(`document.querySelector('.editor-drop-choice [data-place="slide"][aria-pressed="true"]') && !document.querySelector('.editor-drop-choice button:disabled')`, 8000); await sleep(500);
      const own = { slides: await slideCount(), name: await canvasName(), frames: await frameCount(), focus: await evaluate(`!!document.activeElement && document.activeElement.matches('.editor-drop-choice [data-place="slide"]')`) };
      check(own.slides === slidesBefore + 1 && own.name !== 'e244-list' && own.frames === 3 && own.focus, 'editor244: New slide did not move the three photos to a slide of their own ' + JSON.stringify(own));
      await click(`document.querySelector('.editor-drop-choice [data-place="each"]')`);
      await waitFor(`document.querySelector('.editor-drop-choice [data-place="each"][aria-pressed="true"]') && !document.querySelector('.editor-drop-choice button:disabled')`, 10000); await sleep(600);
      const each = await evaluate(`[...document.querySelectorAll('.editor-slide-list > li')].length`);
      const perSlide = await evaluate(`(() => { const names = [...document.querySelectorAll('.editor-slide-list > li')].map(li => li.querySelector('.editor-thumb-stage section')?.dataset.name); return names; })()`);
      check(each === slidesBefore + 3 && await frameCount() === 1, 'editor244: One slide per photo did not make three slides of one photo each ' + JSON.stringify({ each, frames: await frameCount(), perSlide }));
      await click(`document.querySelector('.editor-drop-choice [data-place="here"]')`);
      await waitFor(`document.querySelector('.editor-drop-choice [data-place="here"][aria-pressed="true"]') && !document.querySelector('.editor-drop-choice button:disabled')`, 8000); await sleep(500);
      check(await slideCount() === slidesBefore && await canvasName() === 'e244-list' && await frameCount() === 3, 'editor244: On this slide did not bring the photos back to the slide ' + JSON.stringify({ slides: await slideCount(), name: await canvasName() }));
      await ctrlZ();
      check(await slideCount() === slidesBefore && await frameCount() === 0 && !await evaluate(`!!document.querySelector('.editor-drop-choice')`), 'editor244: one Undo did not take the photos (and the chooser) away ' + JSON.stringify({ slides: await slideCount(), frames: await frameCount() }));
      // E8: one dropped photo is the undo step "Add picture"
      await dropPictures(await pictures(1));
      await waitFor(`document.querySelectorAll('.editor-canvas section.scene .image-frame img[data-asset]').length >= 1`, 8000); await sleep(600);
      await evaluate(`document.querySelectorAll('.toast').forEach(t => t.remove()); 1`);
      await ctrlZ();
      check(/Add picture/.test(await lastToast()), 'editor244: a dropped photo is not the undo step "Add picture": ' + await lastToast());
    } else problems.push('editor244: the editor did not open on the list slide');
    // 2. E3 + E1 + E2: three photos on a full slide go to a new slide (the chooser on New slide); the copy keeps no transcript, kept drawing or planned time
    if (await startEditor(1366, 768, false, deckFile, 'e244-full')) {
      const slidesBefore = await slideCount();
      await dropPictures(await pictures(3));
      await waitFor(`document.querySelectorAll('.editor-canvas section.scene .image-frame img[data-asset]').length >= 3 && !!document.querySelector('.editor-drop-choice') && !document.querySelector('.editor-drop-choice button:disabled')`, 10000); await sleep(600);
      const copy = await evaluate(`(s => ({ name: s.dataset.name, attrs: s.getAttributeNames().filter(n => /transcript|estimate/.test(n)), ink: !!s.querySelector('svg[data-ink]') }))(document.querySelector('.editor-canvas section.scene'))`);
      check(await slideCount() === slidesBefore + 1 && copy.name !== 'e244-full' && await pressed() === 'slide' && !copy.attrs.length && !copy.ink, 'editor244: photos on a full slide did not go to a clean slide of their own ' + JSON.stringify({ copy, pressed: await pressed() }));
      await ctrlZ();
    } else problems.push('editor244: the editor did not open on the full slide');
    // 3. E9 + E8 + E-feature on the free slide
    if (await startEditor(1366, 768, false, deckFile, 'e244-free')) {
      const boxes = () => evaluate(`[...document.querySelectorAll('.editor-canvas .text-box.is-free')].map(e => [parseFloat(e.style.getPropertyValue('--x')), parseFloat(e.style.getPropertyValue('--y'))])`);
      // the hanging box: no bottom handles over its middle; a drag from its middle moves it; a drag far down keeps a strip of it on the slide
      const top = await evaluate(`(e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + 12]; })(document.querySelectorAll('.editor-canvas .text-box.is-free')[1])`);
      await mouse('mouseMoved', top[0], top[1], { button: 'none' }); await mouse('mousePressed', top[0], top[1]); await mouse('mouseReleased', top[0], top[1]); await sleep(400); await blurText();
      const handles = await evaluate(`[...document.querySelectorAll('.editor-selection .editor-handle')].filter(h => getComputedStyle(h).display !== 'none').map(h => h.dataset.dir).join()`);
      check(!/(^|,)s/.test(handles) && /(^|,)n/.test(handles), 'editor244: a box hanging below the slide still shows bottom handles ' + handles);
      const mid = await evaluate(`(e => { const r = e.getBoundingClientRect(), s = document.querySelector('.editor-canvas section.scene').getBoundingClientRect(); return [r.left + r.width / 2, (r.top + Math.min(r.bottom, s.bottom)) / 2, s.bottom]; })(document.querySelectorAll('.editor-canvas .text-box.is-free')[1])`);
      const before = await boxes();
      await drag(mid[0], mid[1], mid[0] + 40, mid[1] + 400);
      const after = await boxes();
      const scale = await evaluate(`(s => s.getBoundingClientRect().width / s.offsetWidth)(document.querySelector('.editor-canvas section.scene'))`);
      check(after[1][0] > before[1][0] && after[1][1] <= 900 - 48 + 1 && after[1][1] >= before[1][1] && JSON.stringify(after[0]) === JSON.stringify(before[0]), 'editor244: the hanging box did not move from its middle, or left the slide ' + JSON.stringify({ before, after, scale }));
      await ctrlZ();
      // E8: Ctrl+drag of the small box: the undo step is "Duplicate"; E-feature: a ghost shows where Ctrl+D puts the next copy, and Ctrl+D puts it there
      await click(`document.querySelectorAll('.editor-canvas .text-box.is-free')[0]`); await sleep(300); await blurText();
      const at = await middle(`document.querySelectorAll('.editor-canvas .text-box.is-free')[0]`);
      await mouse('mouseMoved', at[0], at[1], { button: 'none', modifiers: 2 }); await mouse('mousePressed', at[0], at[1], { modifiers: 2 });
      for (let i = 1; i <= 20; i++) { await mouse('mouseMoved', at[0] + 200 * i / 20, at[1], { buttons: 1, modifiers: 2 }); await sleep(16); }
      await mouse('mouseReleased', at[0] + 200, at[1], { modifiers: 2 }); await sleep(700);
      const ghost = await evaluate(`(g => g && !g.hidden && getComputedStyle(g).display !== 'none' ? { left: parseFloat(g.style.left), label: g.dataset.label } : null)(document.querySelector('.editor-dup-ghost'))`);
      const copies = await boxes();
      check(copies.length === 3 && ghost && /Ctrl\+D|⌘D/.test(ghost.label) && /px apart/.test(ghost.label), 'editor244: no ghost of the next Ctrl+D after a copying drag ' + JSON.stringify({ copies, ghost }));
      await keyDown('d', 'KeyD', 68, 2); await sleep(500);
      const third = await boxes(), landed = await evaluate(`(o => [parseFloat(o.style.left), parseFloat(o.style.top)])(document.querySelector('.editor-selection'))`);
      check(third.length === 4 && ghost && Math.abs(landed[0] - ghost.left) <= 1, 'editor244: Ctrl+D did not land where the ghost was ' + JSON.stringify({ third, ghost, landed }));
      await ctrlZ();
      await evaluate(`document.querySelectorAll('.toast').forEach(t => t.remove()); 1`);
      await ctrlZ();
      check(/Copy by dragging/.test(await lastToast()), 'editor244: a Ctrl+drag copy is not the undo step "Copy by dragging": ' + await lastToast());
    } else problems.push('editor244: the editor did not open on the free slide');
    // 4. E5 + E6 + E7: the Form view on the agenda: the number field is "Number", its picture has the slide's layout, Esc goes back to the Slide view (the editor stays)
    if (await startEditor(1366, 768, false, deckFile, 'agenda')) {
      await evaluate(`document.querySelector('.editor-form-switch')?.click(); 1`); await sleep(900);
      const form = await evaluate(`(() => { const card = document.querySelector('.editor-form-card.is-current'); if (!card) return null; const lab = e => (e.getAttribute('aria-label') || (e.getAttribute('aria-labelledby') || '').split(' ').map(i => document.getElementById(i)?.textContent || '').join(' ')).trim();
        const fields = [...card.querySelectorAll('.editor-form-input')].map(e => [lab(e), e.textContent.trim()]);
        const thumb = card.querySelector('.editor-thumb-stage .agenda-item'), live = document.querySelector('.editor-canvas .agenda-item');
        return { fields: fields.filter(([, t]) => /^0\\d$/.test(t)), widths: thumb && live ? [thumb.offsetWidth, live.offsetWidth] : null, editable: !!card.querySelector('.editor-thumb-stage [contenteditable]') }; })()`);
      check(form && form.fields.length && form.fields.every(([label]) => /^Number/.test(label)), 'editor244: the agenda number field in the Form view is not called Number ' + JSON.stringify(form));
      check(form && form.widths && Math.abs(form.widths[0] - form.widths[1]) <= 2 && !form.editable, 'editor244: the Form view picture lays the agenda out unlike the slide ' + JSON.stringify(form));
      for (let i = 0; i < 3 && await evaluate(`document.querySelector('.editor').classList.contains('is-form-view')`); i++) await press('Escape');
      await sleep(400);
      check(!await evaluate(`document.querySelector('.editor').classList.contains('is-form-view')`) && await evaluate(`!!document.querySelector('.editor:not([hidden])') && !document.querySelector('.editor-close-ask, .editor-dialog:not([hidden])')`), 'editor244: Esc did not leave the Form view, or asked to close the editor first');
    } else problems.push('editor244: the editor did not open on the agenda');
    // 5. E10: at 683x384 the first-use tip of a text is its first sentence, in one line
    if (await startEditor(683, 384, false, deckFile, 'e244-list')) {
      await click(`document.querySelector('.editor-canvas h2')`); await sleep(500);
      const tip = await evaluate(`(t => t && { text: t.textContent, tip: t.classList.contains('is-tip'), height: t.getBoundingClientRect().height })([...document.querySelectorAll('.toast')].pop())`);
      check(tip && tip.tip && !/Press \//.test(tip.text) && tip.height <= 44, 'editor244: the first-use tip on a short window is not one short line ' + JSON.stringify(tip));
    } else problems.push('editor244: the editor did not open at 683x384');
    });

    await part('editor245', 5, async () => {
    // ---- Round 245 editor: the photo chooser, the selection bar, the messages and the selection never cover each other (683x384, 768x1024, 1366x768), New slide chosen by hand
    // says so, the chooser's × has its own name, a long tip is cut at ";", Ctrl+Z while typing keeps the keyboard on the slide, a hanging box's middle handles stay on the slide,
    // the chooser goes with the editor, and Fill the row / Make a grid from the Ctrl+D ghost (one undo step each, by keyboard too, never off the slide)
    const deckFile = join(folder, 'editor245.html');
    const slidesHtml = '<section class="scene" data-name="e245-list" data-title="List"><div class="content"><h2>Three points</h2><ul class="big-list"><li>First point</li><li>Second point</li><li>Third point</li></ul></div></section>' +
      '<section class="scene" data-name="e245-free" data-title="Free"><div class="content"><h2>Free</h2></div><p class="text-box is-free" style="--x: 100px; --y: 300px; --w: 200px">Card</p><p class="text-box is-free" style="--x: 600px; --y: 760px; --w: 500px; --h: 300px">Hanging</p></section>';
    writeFileSync(deckFile, readFileSync(page, 'utf8').replace('<!-- ==================== END OF THE SLIDES', slidesHtml + '<!-- ==================== END OF THE SLIDES'));
    const keyDown = async (key, code, vk, modifiers = 0) => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers, key, code, windowsVirtualKeyCode: vk }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, key, code, windowsVirtualKeyCode: vk }); await sleep(250); };
    const ctrlZ = async () => { await keyDown('z', 'KeyZ', 90, 2); await sleep(500); };
    const pictures = count => evaluate(`(async () => { const out = []; for (let i = 0; i < ${count}; i++) { const c = document.createElement('canvas'); c.width = 400; c.height = 300; const x = c.getContext('2d'); x.fillStyle = 'hsl(' + i * 47 + ' 60% 50%)'; x.fillRect(0, 0, 400, 300); out.push(c.toDataURL()); } return out; })()`);
    const dropPictures = urls => evaluate(`(async () => { const dt = new DataTransfer(); const urls = ${JSON.stringify(urls)}; for (let i = 0; i < urls.length; i++) dt.items.add(new File([await (await fetch(urls[i])).blob()], 'photo-' + (i + 1) + '.png', { type: 'image/png' }));
      const s = document.querySelector('.editor-canvas section.scene'), r = s.getBoundingClientRect(); s.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, bubbles: true, cancelable: true })); return 1; })()`);
    const ready = () => waitFor(`document.querySelectorAll('.editor-canvas section.scene .image-frame img[data-asset]').length >= 3 && !!document.querySelector('.editor-drop-choice') && !document.querySelector('.editor-drop-choice button:disabled')`, 12000);
    // what lies on what: the chooser, the bar, the messages (each against the others and against the selection)
    const overlaps = () => evaluate(`(() => { const box = (name, e) => { const r = e.getBoundingClientRect(); return r.width && r.height ? { name, l: r.left, t: r.top, r: r.right, b: r.bottom } : null; };
      const floating = [...document.querySelectorAll('.editor-drop-choice')].map(e => box('chooser', e)).concat([...document.querySelectorAll('.editor-quickbar:not([hidden])')].filter(e => getComputedStyle(e).visibility !== 'hidden').map(e => box('bar', e)), [...document.querySelectorAll('#deck > .toast:not(.is-waiting)')].map(e => box('toast: ' + e.textContent.slice(0, 40), e))).filter(Boolean);
      const selected = [...document.querySelectorAll('.editor-canvas section.scene .image-frame.is-free')].map(e => box('photo', e)).filter(Boolean);
      const on = (a, b) => a.l < b.r - 1 && a.r > b.l + 1 && a.t < b.b - 1 && a.b > b.t + 1, found = [];
      floating.forEach((a, i) => { floating.slice(i + 1).forEach(b => { if (on(a, b)) found.push(a.name + ' on ' + b.name); }); selected.forEach(b => { if (on(a, b)) found.push(a.name + ' on ' + b.name); }); });
      return { found, floating: floating.map(f => f.name) }; })()`);
    // 1. E1 + E4 + E5: at three sizes, three dropped photos: nothing floating lies on another or on the photos; a click on New slide reaches New slide
    for (const [width, height] of [[683, 384], [768, 1024], [1366, 768]]) {
      if (!await startEditor(width, height, false, deckFile, 'e245-list')) { problems.push('editor245: the editor did not open at ' + width + 'x' + height); continue; }
      await dropPictures(await pictures(3));
      if (!await ready()) { problems.push('editor245: no photo chooser at ' + width + 'x' + height); continue; }
      await sleep(700);
      const seen = await overlaps();
      check(!seen.found.length && seen.floating.includes('chooser'), 'editor245: at ' + width + 'x' + height + ' floating parts cover each other or the photos ' + JSON.stringify(seen));
      const hit = await evaluate(`(b => { const r = b.getBoundingClientRect(), at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!at && !!at.closest('[data-place="slide"]'); })(document.querySelector('.editor-drop-choice [data-place="slide"]'))`);
      check(hit, 'editor245: at ' + width + 'x' + height + ' a click on New slide does not reach it');
      if (width === 683) {
        const tip = await evaluate(`(t => t && { text: t.textContent, height: t.getBoundingClientRect().height })([...document.querySelectorAll('#deck > .toast')].find(t => /^Picture/.test(t.textContent)))`);
        check(tip && tip.text === 'Picture: drag a corner to size it.' && tip.height <= 44, 'editor245: the picture tip at 683x384 is not one short line ' + JSON.stringify(tip));
        const close = await evaluate(`document.querySelector('.editor-drop-choice [data-place-close]').getAttribute('aria-label')`);
        check(close === 'Close the photo choices', 'editor245: the chooser\'s × is named ' + close);
      }
      if (width === 1366) {   // E3: New slide chosen by hand: the message says where they went, not that the slide had no room
        await evaluate(`document.querySelectorAll('#deck > .toast').forEach(t => t.remove()); 1`);
        await click(`document.querySelector('.editor-drop-choice [data-place="slide"]')`);
        await waitFor(`document.querySelector('.editor-drop-choice [data-place="slide"][aria-pressed="true"]') && !document.querySelector('.editor-drop-choice button:disabled')`, 10000); await sleep(600);
        const said = await evaluate(`[...document.querySelectorAll('#deck > .toast')].map(t => t.textContent).join(' | ')`);
        check(/3 photos on a new slide of their own/.test(said) && !/no free room/.test(said), 'editor245: New slide chosen by hand says ' + said);
        const after = await overlaps();
        check(!after.found.length, 'editor245: after New slide floating parts cover each other or the photos ' + JSON.stringify(after));
        // E8: the editor closes while the chooser shows: it goes with it
        await evaluate(`document.querySelector('.editor-bar [data-action="close"]').click(); 1`); await sleep(500);   // (Close: changes not in the file, so the question; its third choice closes)
        await evaluate(`(b => b && b.click())(document.querySelectorAll('.draft-ask .draft-ask-buttons button')[2]); 1`); await sleep(800);
        const closed = await evaluate(`({ open: !!document.querySelector('.editor:not([hidden])'), chooser: !!document.querySelector('.editor-drop-choice'), ask: (a => a && a.textContent.slice(0, 80))(document.querySelector('.draft-ask')) })`);
        check(closed.open || !closed.chooser, 'editor245: the photo chooser stays after the editor closed ' + JSON.stringify(closed));
        check(!closed.open, 'editor245: Esc did not close the editor ' + JSON.stringify(closed));
      }
    }
    // 2. E6: Ctrl+Z while typing in a text: the keyboard stays on the slide area, never the page
    if (await startEditor(1366, 768, false, deckFile, 'e245-list')) {
      await click(`document.querySelector('.editor-canvas h2')`); await click(`document.querySelector('.editor-canvas h2')`); await sleep(300);
      await evaluate(`document.execCommand('insertText', false, ' now'); 1`); await sleep(300);
      await evaluate(`document.activeElement.blur(); 1`); await sleep(300);
      await click(`document.querySelector('.editor-canvas h2')`); await click(`document.querySelector('.editor-canvas h2')`); await sleep(300);
      const typing = await evaluate(`!!document.activeElement && document.activeElement.isContentEditable`);
      await ctrlZ(); await sleep(300);
      const focus = await evaluate(`(a => a === document.body || !a ? 'body' : a.closest('.editor-canvas') ? 'canvas' : a.className)(document.activeElement)`);
      check(typing && focus === 'canvas', 'editor245: Ctrl+Z while typing left the keyboard on ' + focus + ' (typing: ' + typing + ')');
    } else problems.push('editor245: the editor did not open for Ctrl+Z');
    // 3. E7 + E-feature on the free slide
    if (await startEditor(1366, 768, false, deckFile, 'e245-free')) {
      const blurText = () => evaluate(`(a => { if (a && a.isContentEditable) a.blur(); })(document.activeElement); 1`);
      await click(`document.querySelectorAll('.editor-canvas .text-box.is-free')[1]`); await sleep(300); await blurText();
      const handles = await evaluate(`(() => { const s = document.querySelector('.editor-canvas section.scene').getBoundingClientRect(); return [...document.querySelectorAll('.editor-selection .editor-handle')].filter(h => getComputedStyle(h).display !== 'none' && /^[ew]$/.test(h.dataset.dir)).map(h => { const r = h.getBoundingClientRect(); return [h.dataset.dir, Math.round(r.top + r.height / 2), Math.round(s.bottom)]; }); })()`);
      check(handles.length === 2 && handles.every(([, y, bottom]) => y < bottom - 4), 'editor245: the middle handles of a box hanging below the slide lie off it ' + JSON.stringify(handles));
      const cards = () => evaluate(`[...document.querySelectorAll('.editor-canvas section.scene .text-box.is-free')].filter(e => e.textContent === 'Card').map(e => [parseFloat(e.style.getPropertyValue('--x')), parseFloat(e.style.getPropertyValue('--y')), e.offsetWidth, e.offsetHeight])`);
      const copyRight = async () => {   // a Ctrl+drag 300 px to the right: a copy, and the ghost of the next one as far again
        const at = await middle(`document.querySelectorAll('.editor-canvas .text-box.is-free')[0]`);
        await mouse('mouseMoved', at[0], at[1], { button: 'none', modifiers: 2 }); await mouse('mousePressed', at[0], at[1], { modifiers: 2 });
        for (let i = 1; i <= 20; i++) { await mouse('mouseMoved', at[0] + 150 * i / 20, at[1], { buttons: 1, modifiers: 2 }); await sleep(16); }
        await mouse('mouseReleased', at[0] + 150, at[1], { modifiers: 2 }); await sleep(700);
      };
      await click(`document.querySelectorAll('.editor-canvas .text-box.is-free')[0]`); await sleep(300); await blurText();
      await copyRight();
      const fill = await evaluate(`(c => c && !c.hidden ? { buttons: [...c.querySelectorAll('button:not([hidden])')].map(b => b.textContent || b.getAttribute('aria-label')), label: c.getAttribute('aria-label'), size: [...c.querySelectorAll('button:not([hidden])')].map(b => Math.round(b.getBoundingClientRect().height)) } : null)(document.querySelector('.editor-dup-fill'))`);
      check(fill && /^Fill the row \+\d+$/.test(fill.buttons[0]) && fill.buttons.some(b => /^Grid \d+ × \d+$/.test(b)) && fill.size.every(h => h >= 24), 'editor245: no Fill the row / grid chip by the Ctrl+D ghost ' + JSON.stringify(fill));
      const two = await cards();
      // keyboard: Alt+T reaches the chip, Enter fills the row: one undo step, every copy on the slide, the same step
      await keyDown('t', 'KeyT', 84, 1);
      const reached = await evaluate(`!!document.activeElement && document.activeElement.matches('.editor-dup-fill [data-fill="row"]')`);
      check(reached, 'editor245: Alt+T did not reach the fill chip');
      await call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 }); await sleep(700);
      const row = await cards(), count = fill ? Number(/\+(\d+)/.exec(fill.buttons[0])[1]) : 0;
      const step = two.length === 2 ? two[1][0] - two[0][0] : 0;
      check(row.length === 2 + count && row.every(([x, y, w, h]) => x >= 0 && y >= 0 && x + w <= 1600 && y + h <= 900) && row.slice(1).every((card, i) => Math.abs(card[0] - row[i][0] - step) <= 1 && card[1] === row[0][1]),
        'editor245: Fill the row did not add copies at the same step on the slide ' + JSON.stringify({ two, row, count }));
      check(await evaluate(`!!document.activeElement && !!document.activeElement.closest('.editor-canvas')`), 'editor245: after Fill the row the keyboard left the slide area');
      await ctrlZ();
      check((await cards()).length === 2, 'editor245: one Ctrl+Z did not take the whole row back ' + (await cards()).length);
      // Make a grid with a click: one undo step, all on the slide
      await keyDown('z', 'KeyZ', 90, 2); await sleep(500);   // (back to one card)
      await click(`document.querySelectorAll('.editor-canvas .text-box.is-free')[0]`); await sleep(300); await blurText();
      await copyRight();
      const gridLabel = await evaluate(`(b => b && !b.hidden ? b.textContent : '')(document.querySelector('.editor-dup-fill [data-fill="grid"]'))`);
      await click(`document.querySelector('.editor-dup-fill [data-fill="grid"]')`); await sleep(700);
      const grid = await cards(), size = /(\d+) × (\d+)/.exec(gridLabel);
      check(size && grid.length === Number(size[1]) * Number(size[2]) && grid.every(([x, y, w, h]) => x >= 0 && y >= 0 && x + w <= 1600 && y + h <= 900) && new Set(grid.map(card => card[1])).size === Number(size[2]),
        'editor245: Make a grid did not make the grid it offered, on the slide ' + JSON.stringify({ gridLabel, grid }));
      await ctrlZ();
      check((await cards()).length === 2, 'editor245: one Ctrl+Z did not take the whole grid back ' + (await cards()).length);
    } else problems.push('editor245: the editor did not open on the free slide');
    });

    await part('editor246', 3, async () => {
    // ---- Round 246 editor: Ctrl+Z while typing puts the caret back in the text (the next letters are typed, never keys), the fill chip keeps off the move grip, the turn dot never
    // lies on a handle and lines up with the middle handles, the ghost's words stay inside it, a press on the grip keeps the keyboard on the slide area, and a small window with a
    // mouse keeps the chips, the bar and the messages in one row under the top bar (nothing over the slide; 1366x768 unchanged)
    const deckFile = join(folder, 'editor246.html');
    const slidesHtml = '<section class="scene" data-name="e246-list" data-title="List"><div class="content"><h2>Three points</h2><ul class="big-list"><li>First point</li><li>Second point</li></ul></div></section>' +
      '<section class="scene" data-name="e246-free" data-title="Free"><div class="content"><h2>Free</h2></div><p class="text-box is-free" style="--x: 300px; --y: 400px; --w: 200px; --h: 100px">Card</p><p class="text-box is-free" style="--x: 1000px; --y: 600px; --w: 150px; --h: 80px">Side</p></section>' +
      '<section class="scene" data-name="e246-edges" data-title="Edges"><p class="text-box is-free" style="--x: 600px; --y: 0px; --w: 400px; --h: 100px">At the top</p><p class="text-box is-free" style="--x: 100px; --y: -60px; --w: 400px; --h: 100px">Hanging over the top</p><p class="text-box is-free" style="--x: -150px; --y: 700px; --w: 400px; --h: 100px">Past the left</p><p class="text-box is-free" style="--x: 1200px; --y: 0px; --w: 120px; --h: 100px">Narrow</p></section>';
    writeFileSync(deckFile, readFileSync(page, 'utf8').replace('<!-- ==================== END OF THE SLIDES', slidesHtml + '<!-- ==================== END OF THE SLIDES'));
    const keyDown = async (key, code, vk, modifiers = 0) => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers, key, code, windowsVirtualKeyCode: vk }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, key, code, windowsVirtualKeyCode: vk }); await sleep(250); };
    const typeKey = async letter => { const vk = letter.toUpperCase().charCodeAt(0); await call('Input.dispatchKeyEvent', { type: 'keyDown', key: letter, code: 'Key' + letter.toUpperCase(), windowsVirtualKeyCode: vk, text: letter }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: letter, code: 'Key' + letter.toUpperCase(), windowsVirtualKeyCode: vk }); await sleep(150); };
    const blurText = () => evaluate(`(a => { if (a && a.isContentEditable) a.blur(); })(document.activeElement); 1`);
    const pictures = count => evaluate(`(async () => { const out = []; for (let i = 0; i < ${count}; i++) { const c = document.createElement('canvas'); c.width = 400; c.height = 300; const x = c.getContext('2d'); x.fillStyle = 'hsl(' + i * 47 + ' 60% 50%)'; x.fillRect(0, 0, 400, 300); out.push(c.toDataURL()); } return out; })()`);
    const dropPictures = urls => evaluate(`(async () => { const dt = new DataTransfer(); const urls = ${JSON.stringify(urls)}; for (let i = 0; i < urls.length; i++) dt.items.add(new File([await (await fetch(urls[i])).blob()], 'photo-' + (i + 1) + '.png', { type: 'image/png' }));
      const s = document.querySelector('.editor-canvas section.scene'), r = s.getBoundingClientRect(); s.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, bubbles: true, cancelable: true })); return 1; })()`);
    const box = text => `[...document.querySelectorAll('.editor-canvas .text-box.is-free')].find(e => e.textContent === ${JSON.stringify(text)})`;
    const clickAt = async (x, y) => { await mouse('mouseMoved', x, y, { button: 'none' }); await mouse('mousePressed', x, y); await mouse('mouseReleased', x, y); await sleep(400); };
    const selectBox = async text => {   // a click on the part of the box that is on the slide
      const at = await evaluate(`(e => { const r = e.getBoundingClientRect(), s = document.querySelector('.editor-canvas section.scene').getBoundingClientRect(); const l = Math.max(r.left, s.left), t = Math.max(r.top, s.top), rr = Math.min(r.right, s.right), b = Math.min(r.bottom, s.bottom); return [(l + rr) / 2, (t + b) / 2]; })(${box(text)})`);
      await clickAt(at[0], at[1]); await blurText(); await sleep(200);
    };
    const copyRight = async (text, px) => {   // a Ctrl+drag `px` screen pixels to the right: a copy, and the ghost of the next one as far again
      const at = await middle(box(text));
      await mouse('mouseMoved', at[0], at[1], { button: 'none', modifiers: 2 }); await mouse('mousePressed', at[0], at[1], { modifiers: 2 });
      for (let i = 1; i <= 20; i++) { await mouse('mouseMoved', at[0] + px * i / 20, at[1], { buttons: 1, modifiers: 2 }); await sleep(16); }
      await mouse('mouseReleased', at[0] + px, at[1], { modifiers: 2 }); await sleep(700);
    };
    // 1. E1: Ctrl+Z while typing in a heading: the caret is back in the heading, and the next letters are typed there (no key opens All slides)
    if (await startEditor(1366, 768, false, deckFile, 'e246-list')) {
      await click(`document.querySelector('.editor-canvas h2')`); await click(`document.querySelector('.editor-canvas h2')`); await sleep(300);
      await evaluate(`document.execCommand('insertText', false, ' now'); 1`); await sleep(300);
      await blurText(); await sleep(300);
      await click(`document.querySelector('.editor-canvas h2')`); await click(`document.querySelector('.editor-canvas h2')`); await sleep(300);
      await keyDown('z', 'KeyZ', 90, 2); await sleep(500);
      const back = await evaluate(`(a => ({ text: !!a && a.isContentEditable && a.matches('.editor-canvas h2'), words: document.querySelector('.editor-canvas h2').textContent }))(document.activeElement)`);
      for (const letter of 'wo') await typeKey(letter);
      await sleep(300);
      const after = await evaluate(`({ words: document.querySelector('.editor-canvas h2').textContent, window: !!document.querySelector('.editor-dialog:not([hidden])'), typing: !!document.activeElement && document.activeElement.isContentEditable })`);
      check(back.text && back.words === 'Three points' && after.words === 'Three pointswo' && !after.window && after.typing, 'editor246: after Ctrl+Z while typing the next letters were not typed in the text ' + JSON.stringify({ back, after }));
      await keyDown('z', 'KeyZ', 90, 2); await sleep(300);   // (Ctrl+Y the same way: still typing)
      await keyDown('y', 'KeyY', 89, 2); await sleep(500);
      check(await evaluate(`!!document.activeElement && document.activeElement.isContentEditable && !!document.activeElement.closest('.editor-canvas')`), 'editor246: after Ctrl+Y while typing the caret is not in a text');
    } else problems.push('editor246: the editor did not open for Ctrl+Z');
    // 2. E3 + E7 + E8 at 1366x768: a press on the move grip reaches the grip (not the fill chip) and keeps the keyboard on the slide area; the ghost's words stay inside the ghost
    if (await startEditor(1366, 768, false, deckFile, 'e246-free')) {
      await selectBox('Side'); await copyRight('Side', 90);   // (a small step: the chip under the ghost would reach under the copy, where its grip is)
      const grip = await evaluate(`(() => { const g = document.querySelector('.editor-selection .editor-move'), r = g.getBoundingClientRect(), at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return { chip: !!document.querySelector('.editor-dup-fill:not([hidden])'), hit: !!at && !!at.closest('.editor-move'), at: at && at.className, x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
      check(grip.chip && grip.hit, 'editor246: the fill chip lies on the move grip ' + JSON.stringify(grip));
      const label = await evaluate(`(g => { if (!g || g.hidden) return null; const after = getComputedStyle(g, '::after'), s = document.querySelector('.editor-canvas section.scene').getBoundingClientRect(), r = g.getBoundingClientRect();
        return { bare: g.classList.contains('is-bare'), shown: after.display !== 'none', width: parseFloat(after.width), height: parseFloat(after.height), ghostWidth: g.offsetWidth, ghostHeight: g.offsetHeight, inSlide: r.left >= s.left - 1 && r.right <= s.right + 1, text: g.dataset.label }; })(document.querySelector('.editor-dup-ghost'))`);
      check(label && label.inSlide && (!label.shown || (label.width <= label.ghostWidth && label.height <= label.ghostHeight + 1)) && /^Next Ctrl\+D/.test(label.text), 'editor246: the ghost\'s words leave the ghost ' + JSON.stringify(label));
      await clickAt(grip.x, grip.y);
      const focus = await evaluate(`(a => a === document.body || !a ? 'body' : a.closest('.editor-canvas') ? 'canvas' : a.className)(document.activeElement)`);
      check(focus === 'canvas', 'editor246: after a click on the move grip the keyboard is on ' + focus);
      await selectBox('Card'); await evaluate(`document.body.focus(); 1`);   // (no ghost now: the grip alone, the keyboard on the page before the press)
      await click(`document.querySelector('.editor-selection .editor-move')`);
      const focusCard = await evaluate(`(a => a === document.body || !a ? 'body' : a.closest('.editor-canvas') ? 'canvas' : a.className)(document.activeElement)`);
      check(focusCard === 'canvas', 'editor246: after a click on the move grip of a lone box the keyboard is on ' + focusCard);
    } else problems.push('editor246: the editor did not open on the free slide');
    // 3. E6: the turn dot never on a handle (a box at the top edge, one hanging over it, a narrow one), and in line with the middle handles of a box past the left edge
    if (await startEditor(1366, 768, false, deckFile, 'e246-edges')) {
      const parts = () => evaluate(`[...document.querySelectorAll('.editor-selection > *')].filter(x => x.getClientRects().length && getComputedStyle(x).display !== 'none').map(x => { const r = x.getBoundingClientRect(); return { kind: x.classList.contains('editor-rotate') ? 'rotate' : x.dataset.dir || 'grip', l: r.left, t: r.top, r: r.right, b: r.bottom }; })`);
      for (const text of ['At the top', 'Hanging over the top', 'Narrow', 'Past the left']) {
        await selectBox(text);
        const seen = await parts(), dot = seen.find(p => p.kind === 'rotate'), handles = seen.filter(p => p.kind !== 'rotate' && p.kind !== 'grip');
        const touching = dot ? handles.filter(h => h.l < dot.r + 2 && h.r > dot.l - 2 && h.t < dot.b + 2 && h.b > dot.t - 2).map(h => h.kind) : ['no dot'];
        check(!touching.length, 'editor246: the turn dot of "' + text + '" lies on or touches the handles ' + touching.join(', '));
        if (text === 'Past the left') {
          const n = handles.find(h => h.kind === 'n'), middle = p => (p.l + p.r) / 2;
          check(dot && n && Math.abs(middle(dot) - middle(n)) <= 1.5, 'editor246: the turn dot of a box past the left edge is not over the middle handles ' + JSON.stringify({ dot, n }));
        }
      }
    } else problems.push('editor246: the editor did not open on the edges slide');
    // 4. E5: at 683x384 the chips, the bar and the messages sit in one row under the top bar, never over the slide or each other; at 1366x768 there is no such row
    const floatingNow = () => evaluate(`(() => { const box = (name, e) => { const r = e.getBoundingClientRect(); return r.width && r.height ? { name, l: r.left, t: r.top, r: r.right, b: r.bottom } : null; };
      const parts = [...document.querySelectorAll('.editor-drop-choice, .editor-layout-chip, .editor-dup-fill:not([hidden])')].map(e => box(e.className, e)).concat([...document.querySelectorAll('.editor-quickbar:not([hidden])')].map(e => box('bar', e)), [...document.querySelectorAll('#deck > .toast:not(.is-waiting)')].map(e => box('toast: ' + e.textContent.slice(0, 30), e))).filter(Boolean);
      const slide = document.querySelector('.editor-stage-box').getBoundingClientRect(), on = (a, b) => a.l < b.r - 1 && a.r > b.l + 1 && a.t < b.b - 1 && a.b > b.t + 1, found = [];
      parts.forEach((a, i) => { if (on(a, { l: slide.left, t: slide.top, r: slide.right, b: slide.bottom })) found.push(a.name + ' on the slide'); parts.slice(i + 1).forEach(b => { if (on(a, b)) found.push(a.name + ' on ' + b.name); }); });
      return { found, names: parts.map(p => p.name), tray: !!document.querySelector('.editor.is-tray .editor-tray') }; })()`);
    if (await startEditor(683, 384, false, deckFile, 'e246-list')) {
      await dropPictures(await pictures(3));
      await waitFor(`document.querySelectorAll('.editor-canvas section.scene .image-frame img[data-asset]').length >= 3 && !!document.querySelector('.editor-drop-choice') && !document.querySelector('.editor-drop-choice button:disabled')`, 12000); await sleep(800);
      const seen = await floatingNow();
      check(seen.tray && !seen.found.length && seen.names.some(name => /drop-choice/.test(name)) && seen.names.includes('bar'), 'editor246: at 683x384 floating parts lie over the slide or each other ' + JSON.stringify(seen));
      const hit = await evaluate(`(b => { const r = b.getBoundingClientRect(), at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!at && !!at.closest('[data-place="slide"]'); })(document.querySelector('.editor-drop-choice [data-place="slide"]'))`);
      check(hit, 'editor246: at 683x384 a click on New slide does not reach it');
    } else problems.push('editor246: the editor did not open at 683x384');
    if (await startEditor(683, 384, false, deckFile, 'e246-free')) {
      await selectBox('Card'); await copyRight('Card', 70);
      const fill = await floatingNow();
      check(fill.tray && !fill.found.length && fill.names.some(name => /dup-fill/.test(name)), 'editor246: at 683x384 the Ctrl+D fill chip lies over the slide ' + JSON.stringify(fill));
    } else problems.push('editor246: the editor did not open at 683x384 on the free slide');
    // 5. F2 (final review): at 683x384 with the AI panel open the tray is narrow: a message stays inside it (from 6 px in) and the quick bar keeps its room
    //    (round 247 E2: the message is one line, cut with "…", no longer capped at 45 % of the row, where even a short tip wrapped to three lines and hung under the row)
    if (await startEditor(683, 384, false, deckFile, 'e246-list')) {
      const opened = await evaluate(`(async () => { for (const m of document.querySelectorAll('.editor-menubar [data-menu-id]')) { m.click(); await new Promise(r => setTimeout(r, 250)); const c = document.querySelector('[data-command="ai-assistant"]'); if (c) { c.click(); return true; } } return false; })()`); await sleep(1200);
      await click(`document.querySelector('.editor-canvas h2')`); await sleep(500);
      // (round 287: no tip shows while the AI assistant is open, so the message in the tray is Undo's: Esc leaves the typing, Ctrl+D a copy, Ctrl+Z its message, the quick bar stays)
      await keyDown('Escape', 'Escape', 27); await sleep(400); await keyDown('d', 'KeyD', 68, 2); await sleep(600); await keyDown('z', 'KeyZ', 90, 2); await sleep(900);
      const narrow = await evaluate(`(() => { const box = e => { if (!e || !e.getClientRects().length) return null; const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, w: r.width, t: r.top, b: r.bottom, h: r.height }; };
        return { assistant: !!document.querySelector('.editor.has-assistant'), tray: box(document.querySelector('.editor-tray')), toast: box(document.querySelector('#deck > .toast.in-tray:not(.is-waiting, .is-leaving)')), bar: box(document.querySelector('.editor-tray .editor-quickbar:not([hidden])')) }; })()`);
      const t = narrow.tray, m = narrow.toast;
      check(opened && narrow.assistant && t && t.w < 400 && m && m.l >= t.l + 5.5 && m.r <= t.r - 5.5 && m.h <= 36 && m.t >= t.t && m.b <= t.b && narrow.bar && narrow.bar.w >= 40 && narrow.bar.r <= m.l + 0.5,
        'editor246: at 683x384 with the AI panel open the message leaves the tray or takes the quick bar\'s room ' + JSON.stringify(narrow));
    } else problems.push('editor246: the editor did not open at 683x384 for the AI panel');
    if (await startEditor(1366, 768, false, deckFile, 'e246-list')) {
      await dropPictures(await pictures(3));
      await waitFor(`!!document.querySelector('.editor-drop-choice') && !document.querySelector('.editor-drop-choice button:disabled')`, 12000); await sleep(800);
      const wide = await evaluate(`({ tray: !!document.querySelector('.editor-tray'), bar: (b => b && getComputedStyle(b).position)(document.querySelector('.editor-quickbar:not([hidden])')), chooser: (c => c && getComputedStyle(c).position)(document.querySelector('.editor-drop-choice')) })`);
      check(!wide.tray && wide.bar === 'fixed' && wide.chooser === 'absolute', 'editor246: at 1366x768 the floating parts changed places ' + JSON.stringify(wide));
    } else problems.push('editor246: the editor did not open at 1366x768');
    });

    await part('editor247', 4, async () => {
    // ---- Round 247 editor: a tray that adapts instead of clipping (icon chips, one-line messages, a second line only when needed, laid out again when its width changes),
    // one undo model (the Form view as slide texts; the caret back where the undone typing began), the grip and turn dot of a small box, the ghost's words, the bar after a new selection
    const deckFile = join(folder, 'editor247.html');
    const slidesHtml = '<section class="scene" data-name="e247-list" data-title="List"><div class="content"><h2>Three points</h2><ul class="big-list"><li>First point</li><li>Second point</li></ul></div></section>' +
      '<section class="scene" data-name="e247-edges" data-title="Edges"><p class="text-box is-free" style="--x: 600px; --y: 780px; --w: 400px; --h: 120px">Bottom edge</p><p class="text-box is-free" style="--x: 1300px; --y: 780px; --w: 300px; --h: 120px">Corner</p><p class="text-box is-free" style="--x: 100px; --y: 100px; --w: 300px; --h: 100px">Short at the top</p></section>';
    writeFileSync(deckFile, readFileSync(page, 'utf8').replace('<!-- ==================== END OF THE SLIDES', slidesHtml + '<!-- ==================== END OF THE SLIDES'));
    const keyDown = async (key, code, vk, modifiers = 0) => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers, key, code, windowsVirtualKeyCode: vk }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, key, code, windowsVirtualKeyCode: vk }); await sleep(250); };
    const typeText = async text => { for (const letter of text) { await call('Input.dispatchKeyEvent', { type: 'keyDown', key: letter, text: letter }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: letter }); await sleep(60); } };
    const clickAt = async (x, y) => { await mouse('mouseMoved', x, y, { button: 'none' }); await mouse('mousePressed', x, y); await mouse('mouseReleased', x, y); await sleep(400); };
    const dropPictures = count => evaluate(`(async () => { const dt = new DataTransfer(); for (let i = 0; i < ${count}; i++) { const c = document.createElement('canvas'); c.width = 400; c.height = 300; const x = c.getContext('2d'); x.fillStyle = 'hsl(' + i * 47 + ' 60% 50%)'; x.fillRect(0, 0, 400, 300); dt.items.add(new File([await new Promise(done => c.toBlob(done))], 'photo-' + (i + 1) + '.png', { type: 'image/png' })); }
      const s = document.querySelector('.editor-canvas section.scene'), r = s.getBoundingClientRect(); s.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, bubbles: true, cancelable: true })); return 1; })()`);
    // the tray's parts: every chooser button reachable by a click and inside the row, its name kept; the message one line, inside the row, over no control and not on the slide
    const trayNow = () => evaluate(`(() => { const R = e => { if (!e || !e.getClientRects().length) return null; const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, h: r.height }; };
      const tray = R(document.querySelector('.editor-tray')), slide = R(document.querySelector('.editor-stage-box')), toast = R(document.querySelector('#deck > .toast.in-tray:not(.is-waiting, .is-leaving)'));
      const on = (a, b) => a.l < b.r - 1 && a.r > b.l + 1 && a.t < b.b - 1 && a.b > b.t + 1, inside = a => a.l >= tray.l - 0.5 && a.r <= tray.r + 0.5 && a.t >= tray.t - 0.5 && a.b <= tray.b + 0.5;
      const buttons = [...document.querySelectorAll('.editor-drop-choice button')].map(b => { const r = R(b), at = r && document.elementFromPoint((r.l + r.r) / 2, (r.t + r.b) / 2); return { name: (b.getAttribute('aria-label') || b.textContent).trim(), tip: b.title, hit: !!at && b.contains(at), inside: !!r && inside(r), onToast: !!r && !!toast && on(r, toast) }; });
      const bar = R(document.querySelector('.editor-tray .editor-quickbar:not([hidden])'));
      return { tray, buttons, tight: !!document.querySelector('.editor-tray.is-tight'), two: !!document.querySelector('.editor-tray.is-two-rows'), toast, toastInside: !!toast && inside(toast), toastOnSlide: !!toast && !!slide && on(toast, slide), toastOnBar: !!toast && !!bar && on(toast, bar), toastTip: (t => t && t.title)(document.querySelector('#deck > .toast.in-tray')) }; })()`);
    const trayFine = seen => seen.tray && seen.buttons.length === 4 && seen.buttons.every(b => b.hit && b.inside && !b.onToast) && seen.buttons.slice(0, 3).every(b => b.name && b.tip === b.name) &&
      (!seen.toast || (seen.toastInside && !seen.toastOnSlide && !seen.toastOnBar && seen.toast.h <= 36 && !!seen.toastTip));
    // 1. E1 + E2: at 683x384 with the AI panel open, three photos dropped: the chooser shrinks to icon buttons (names kept), nothing cut off, the message on one line in the row
    if (await startEditor(683, 384, false, deckFile, 'e247-list')) {
      const opened = await evaluate(`(async () => { for (const m of document.querySelectorAll('.editor-menubar [data-menu-id]')) { m.click(); await new Promise(r => setTimeout(r, 250)); const c = document.querySelector('[data-command="ai-assistant"]'); if (c) { c.click(); return true; } } return false; })()`); await sleep(1200);
      await dropPictures(3);
      await waitFor(`!!document.querySelector('.editor-drop-choice') && !document.querySelector('.editor-drop-choice button:disabled')`, 12000); await sleep(1000);
      const narrow = await trayNow();
      check(opened && narrow.tight && trayFine(narrow) && narrow.buttons.map(b => b.name).slice(0, 3).join('|') === 'On this slide|New slide|One slide per photo', 'editor247: at 683x384 with the AI panel the photo chooser is cut off or loses its names ' + JSON.stringify(narrow));
      // 2. E3: the AI panel closes: the row is laid out again for its new width (the message never stays over the widened chooser)
      await evaluate(`document.querySelector('.editor-assistant [data-ai="close"], .editor-assistant .ai-close, .editor-assistant button[aria-label^="Close"]')?.click(); 1`); await sleep(300);
      if (await evaluate(`!!document.querySelector('.editor-assistant:not([hidden])')`)) { await press('Escape'); await sleep(300); }
      await sleep(900);
      const wide = await trayNow();
      check(!await evaluate(`!!document.querySelector('.editor-assistant:not([hidden])')`) && wide.tray && wide.tray.r - wide.tray.l > narrow.tray.r - narrow.tray.l + 100 && trayFine(wide), 'editor247: after the AI panel closed the tray was not laid out again ' + JSON.stringify(wide));
      await waitFor(`!document.querySelector('#deck > .toast.in-tray')`, 12000); await sleep(600);
      const calm = await trayNow();
      check(!calm.tight && calm.buttons.length === 4 && calm.buttons.every(b => b.hit), 'editor247: with room again the chooser does not show its words ' + JSON.stringify(calm));
    } else problems.push('editor247: the editor did not open at 683x384');
    // 3. E2: a picture's tip at 683x384 (no panel) is one line inside the row
    if (await startEditor(683, 384, false, deckFile, 'e247-list')) {
      await dropPictures(1);
      await waitFor(`!!document.querySelector('#deck > .toast.in-tray')`, 8000); await sleep(600);
      const tip = await trayNow();
      check(tip.toast && tip.toastInside && !tip.toastOnSlide && !tip.toastOnBar && tip.toast.h <= 36, 'editor247: a tip in the tray is not one line inside it ' + JSON.stringify(tip));
    } else problems.push('editor247: the editor did not open at 683x384 for a tip');
    // 4. E4: the Form view: typing is one undo step that Ctrl+Z takes back whole (the slide too), the caret where the typing began; after Tab, Ctrl+Z still undoes (never redoes)
    const field = `[...document.querySelectorAll('.editor-form-card.is-current .editor-form-input')].find(e => /^Second point/.test(e.textContent))`;
    const formNow = () => evaluate(`(f => ({ field: f && f.textContent, slide: [...document.querySelectorAll('.editor-canvas li')].map(e => e.textContent).join('|'), focus: !!f && document.activeElement === f, caret: (s => s.rangeCount && f && f.contains(s.anchorNode) ? (r => { const b = document.createRange(); b.selectNodeContents(f); b.setEnd(r.startContainer, r.startOffset); return b.toString().length; })(s.getRangeAt(0)) : -1)(getSelection()) }))(${field})`);
    if (await startEditor(1366, 768, false, deckFile, 'e247-list')) {
      await evaluate(`document.querySelector('.editor-form-switch')?.click(); 1`); await sleep(1000);
      await click(field); await sleep(200);
      await evaluate(`(e => { const r = document.createRange(); r.selectNodeContents(e); r.collapse(false); getSelection().removeAllRanges(); getSelection().addRange(r); })(${field}); 1`);
      await typeText(' hello'); await sleep(400);
      await keyDown('z', 'KeyZ', 90, 2); await sleep(800);
      const back = await formNow();
      check(back.field === 'Second point' && back.slide === 'First point|Second point' && back.focus && back.caret === 12, 'editor247: Ctrl+Z in the Form view did not take the typing back whole, with the caret where it began ' + JSON.stringify(back));
      await keyDown('y', 'KeyY', 89, 2); await sleep(800);
      const again = await formNow();
      check(again.field === 'Second point hello' && again.slide === 'First point|Second point hello', 'editor247: Ctrl+Y in the Form view did not bring the typing back ' + JSON.stringify(again));
      await keyDown('Tab', 'Tab', 9); await sleep(300);
      await keyDown('z', 'KeyZ', 90, 2); await sleep(800);
      const tabbed = await formNow();
      check(tabbed.slide === 'First point|Second point' && tabbed.field === 'Second point', 'editor247: after Tab, Ctrl+Z in the Form view did not undo the typing ' + JSON.stringify(tabbed));
    } else problems.push('editor247: the editor did not open for the Form view');
    // 5. E9: Ctrl+Z on the slide puts the caret where the typing began (letter 5), not after the undone letters
    if (await startEditor(1366, 768, false, deckFile, 'e247-list')) {
      const li = `document.querySelectorAll('.editor-canvas li')[1]`;
      await click(li); await click(li); await sleep(300);
      await evaluate(`(e => { const t = e.firstChild.nodeType === 3 ? e.firstChild : e.querySelector('*').firstChild, r = document.createRange(); r.setStart(t, 6); r.collapse(true); getSelection().removeAllRanges(); getSelection().addRange(r); })(${li}); 1`);
      await typeText('xyz'); await sleep(300);
      await keyDown('z', 'KeyZ', 90, 2); await sleep(700);
      const caret = await evaluate(`(e => ({ text: e.textContent, caret: (s => s.rangeCount && e.contains(s.anchorNode) ? (r => { const b = document.createRange(); b.selectNodeContents(e); b.setEnd(r.startContainer, r.startOffset); return b.toString().length; })(s.getRangeAt(0)) : -1)(getSelection()) }))(document.querySelectorAll('.editor-canvas li')[1])`);
      check(caret.text === 'Second point' && caret.caret === 6, 'editor247: after Ctrl+Z the caret is not where the typing began ' + JSON.stringify(caret));
    } else problems.push('editor247: the editor did not open for the slide text');
    // 6. E5 + E6 + E7 at 683x384: the move grip and the turn dot touch no handle (a box at the slide's foot, one in its corner, a short one at the top); a Ctrl+drag from the middle of a
    // box small on screen copies it (no resize); the small ghost shows no words
    if (await startEditor(683, 384, false, deckFile, 'e247-edges')) {
      const box = text => `[...document.querySelectorAll('.editor-canvas .text-box.is-free')].find(e => e.textContent === ${JSON.stringify(text)})`;
      const parts = () => evaluate(`(() => { const all = [...document.querySelectorAll('.editor-selection > *')].filter(x => x.getClientRects().length && getComputedStyle(x).display !== 'none').map(x => { const r = x.getBoundingClientRect(); return { kind: x.classList.contains('editor-rotate') ? 'rotate' : x.classList.contains('editor-move') ? 'grip' : x.dataset.dir, l: r.left, t: r.top, r: r.right, b: r.bottom }; });
        const touch = (a, b) => a.l < b.r + 2 && a.r > b.l - 2 && a.t < b.b + 2 && a.b > b.t - 2, grip = all.find(p => p.kind === 'grip'), dot = all.find(p => p.kind === 'rotate'), handles = all.filter(p => p !== grip && p !== dot);
        return { grip: !!grip, dot: !!dot, gripOn: grip ? handles.concat(dot ? [dot] : []).filter(h => touch(grip, h)).map(h => h.kind) : [], dotOn: dot ? handles.filter(h => touch(dot, h)).map(h => h.kind) : [] }; })()`);
      for (const text of ['Bottom edge', 'Corner', 'Short at the top']) {
        const at = await middle(box(text)); await clickAt(at[0], at[1]); await evaluate(`(a => { if (a && a.isContentEditable) a.blur(); })(document.activeElement); 1`); await sleep(300);
        const seen = await parts();
        check(seen.grip && seen.dot && !seen.gripOn.length && !seen.dotOn.length, 'editor247: at 683x384 the grip or the turn dot of "' + text + '" touches ' + JSON.stringify(seen));
      }
      const count = () => evaluate(`document.querySelectorAll('.editor-canvas .text-box.is-free').length`);
      const before = await count(), at = await middle(box('Corner'));
      await mouse('mouseMoved', at[0], at[1], { button: 'none', modifiers: 2 }); await mouse('mousePressed', at[0], at[1], { modifiers: 2 });
      for (let i = 1; i <= 15; i++) { await mouse('mouseMoved', at[0] - 80 * i / 15, at[1], { buttons: 1, modifiers: 2 }); await sleep(16); }
      await mouse('mouseReleased', at[0] - 80, at[1], { modifiers: 2 }); await sleep(800);
      const copied = await evaluate(`({ count: document.querySelectorAll('.editor-canvas .text-box.is-free').length, sizes: [...document.querySelectorAll('.editor-canvas .text-box.is-free')].filter(e => e.textContent === 'Corner').map(e => e.style.getPropertyValue('--w') + 'x' + e.style.getPropertyValue('--h')) })`);
      check(copied.count === before + 1 && copied.sizes.every(size => size === '300pxx120px'), 'editor247: a Ctrl+drag from the middle of a small box did not copy it ' + JSON.stringify({ before, copied }));
      const ghost = await evaluate(`(g => g && !g.hidden ? { w: g.offsetWidth, bare: g.classList.contains('is-bare'), words: getComputedStyle(g, '::after').display !== 'none' } : null)(document.querySelector('.editor-dup-ghost'))`);
      check(ghost && ghost.bare && !ghost.words, 'editor247: the small Ctrl+D ghost shows words its copy\'s handles cover ' + JSON.stringify(ghost));
    } else problems.push('editor247: the editor did not open on the edges slide');
    // 7. E8: at 1920x1080 a click on a title: the selection bar is fully shown at first (its labels readable), however far the click is from it
    if (await startEditor(1920, 1080, false)) {   // (the first slide: its title far from where the bar goes)
      await click(`document.querySelector('.editor-canvas section.scene h1, .editor-canvas section.scene h2')`); await sleep(300);
      await evaluate(`(a => { if (a && a.isContentEditable) a.blur(); })(document.activeElement); 1`);
      const shown = [];
      for (const wait of [300, 1200]) { await sleep(wait); shown.push(await evaluate(`(b => { if (!b) return null; let o = 1; for (let p = b; p; p = p.parentElement) o *= +getComputedStyle(p).opacity; return +o.toFixed(2); })(document.querySelector('.editor-quickbar:not([hidden])'))`)); }
      check(shown.every(value => value === 1), 'editor247: right after a new selection the bar is faded ' + JSON.stringify(shown));
    } else problems.push('editor247: the editor did not open at 1920x1080');
    });

    await part('editor249', 11, async () => {
    // ---- Round 249 editor: the status bar at 683x384, the touch panel's tabs at 1180x820, Check again under the summary, no grey mark on years and codes, one tip at a time,
    // smart placement on Insert (the biggest free part, Make room as one undo step, the ghost from the menu), plain menu names, 24 px handle targets, one subheading style, Ctrl+B
    const deckFile = join(folder, 'editor249.html');
    const words = Array(6).fill('Words fill this slide from one edge to the other edge, line after line, so nothing new finds a free place on it.').join(' ');
    const slidesHtml = '<section class="scene" data-name="e249-text" data-title="Text"><div class="content"><h2>Three points</h2><ul class="big-list"><li>First point</li><li>Second point</li><li>Third point</li></ul><p>A plain line of text</p></div></section>' +
      '<section class="scene" data-name="e249-packed" data-title="Packed"><div class="content" style="width: 1472px"><h2>Every part of this slide holds words</h2><p style="font-size: 52px; line-height: 1.25">' + words + '</p></div></section>' +
      '<section class="scene" data-name="e249-years" data-title="Years"><div class="content"><h2>Plain words here</h2><ul class="big-list"><li>2025</li><li>EN</li><li>CC</li><li>More plain words</li></ul></div></section>';
    writeFileSync(deckFile, readFileSync(page, 'utf8').replace('<!-- ==================== END OF THE SLIDES', slidesHtml + '<!-- ==================== END OF THE SLIDES'));
    const keyDown = async (key, code, vk, modifiers = 0) => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers, key, code, windowsVirtualKeyCode: vk }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, key, code, windowsVirtualKeyCode: vk }); await sleep(250); };
    const insertFromMenu = (sub, id) => evaluate(`(async () => { const wait = ms => new Promise(r => setTimeout(r, ms)); document.querySelector('.editor-menubar [data-menu-id="insert"]').click(); await wait(300);
      const head = [...document.querySelectorAll('.menu-sub-head')].find(b => b.textContent.includes(${JSON.stringify(sub)})); if (head) { head.click(); await wait(300); }
      const row = document.querySelector('[data-command="${id}"]'); if (!row) return null; const rows = [...row.parentElement.querySelectorAll('[data-command]')].map(b => ({ label: b.querySelector('.menu-label').textContent.trim(), title: b.title }));
      window.__ghosts = 0; new MutationObserver(list => list.forEach(m => m.addedNodes.forEach(n => { if (n.classList && n.classList.contains('editor-insert-ghost')) window.__ghosts++; }))).observe(document.body, { childList: true, subtree: true });
      row.click(); return rows; })()`);
    // the newest shape's box on the slide (slide pixels) and how much of the slide's words it covers
    const shapeNow = () => evaluate(`(() => { const s = document.querySelector('.editor-canvas section.scene'), el = [...s.querySelectorAll('.shape.is-free')].pop(), content = s.querySelector(':scope > .content'); if (!el) return { none: true, content: content.getAttribute('style') };
      const r = el.getBoundingClientRect(), sc = s.getBoundingClientRect(), k = sc.width / s.offsetWidth; let area = 0; const walker = document.createTreeWalker(content, NodeFilter.SHOW_TEXT), range = document.createRange();
      for (let n = walker.nextNode(); n; n = walker.nextNode()) { if (!n.textContent.trim()) continue; range.selectNodeContents(n); for (const b of range.getClientRects()) area += Math.max(0, Math.min(r.right, b.right) - Math.max(r.left, b.left)) * Math.max(0, Math.min(r.bottom, b.bottom) - Math.max(r.top, b.top)); }
      return { area: Math.round(area / k / k), x: Math.round((r.left - sc.left) / k), y: Math.round((r.top - sc.top) / k), r: Math.round((r.right - sc.left) / k), b: Math.round((r.bottom - sc.top) / k), w: s.offsetWidth, h: s.offsetHeight, chip: !!document.querySelector('.editor-room-chip .editor-room-make'),
        tips: [...document.querySelectorAll('#deck > .toast:not(.is-leaving)')].length, content: content.getAttribute('style'), shapes: s.querySelectorAll('.shape.is-free').length, ghosts: window.__ghosts || 0 }; })()`);
    // 1. E1: at 683x384 with a change not saved, the status bar fits: its last button inside the window, the short words shown and the whole sentence in the tooltip
    if (await startEditor(683, 384, false, deckFile, 'e249-text')) {
      await evaluate(`document.querySelector('.editor-dock-head .editor-dock-more').click(); document.querySelector('.editor-menu:not([hidden]) [data-menu="duplicate-slide"]').click(); 1`); await sleep(900);   // (Duplicate: in the slide list's ⋯ since round 253)
      const bar = await evaluate(`(() => { const b = document.querySelector('.editor-statusbar'), s = b.querySelector('.editor-status'), shown = [...s.children].filter(c => c.getClientRects().length), last = [...b.querySelectorAll('button')].filter(x => x.getClientRects().length).pop();
        return { over: b.scrollWidth - b.clientWidth, lastRight: last && Math.round(last.getBoundingClientRect().right), width: innerWidth, shown: shown.map(c => c.textContent), title: s.title, unsaved: s.classList.contains('is-unsaved') }; })()`);
      check(bar.unsaved && bar.over <= 0 && bar.lastRight <= bar.width && bar.shown.join('|') === 'Not saved' && /^Not saved yet/.test(bar.title), 'editor249: at 683x384 the status bar runs off the window or does not say Not saved ' + JSON.stringify(bar));
      // 2. E5: + New slide with a list layout: the layout tip and the element's first-time tip never show together
      await evaluate(`document.querySelector('[data-action="add-slide"]').click(); 1`); await sleep(1200);
      await evaluate(`(b => b && b.click())(document.querySelector('.editor-template-grid [data-action="add-template"][data-template="template-bullets"]')); 1`); await sleep(2500);
      const tips = await evaluate(`({ chip: !!document.querySelector('.editor-layout-chip'), toasts: [...document.querySelectorAll('#deck > .toast:not(.is-leaving)')].map(t => t.textContent) })`);
      check(tips.chip && tips.toasts.length === 0, 'editor249: after + New slide two tips show at once ' + JSON.stringify(tips));
    } else problems.push('editor249: the editor did not open at 683x384');
    // 3. E2: a tablet lying down (1180x820, touch): the seven panel tabs all lie inside the panel
    if (await startEditor(1180, 820, true, deckFile, 'e249-text')) {
      const tabs = await evaluate(`(() => { const box = document.querySelector('.editor-tabs').getBoundingClientRect(); return { right: Math.round(box.right), tabs: [...document.querySelectorAll('.editor-tabs button')].filter(b => b.getClientRects().length).map(b => Math.round(b.getBoundingClientRect().right)), head: document.querySelector('.editor-panel .editor-dock-head > b')?.textContent }; })()`);
      check(tabs.tabs.length === 7 && tabs.tabs.every(right => right <= tabs.right + 0.5) && !!tabs.head, 'editor249: at 1180x820 a panel tab lies off the panel ' + JSON.stringify(tabs));
    } else problems.push('editor249: the editor did not open at 1180x820 (touch)');
    // 4. E6 (the feature) + E7-E9: Insert › Shapes › Rectangle: plain names in the menu; on a slide with room it covers no words, inside the safe zone, and a ghost flew from the menu
    if (await startEditor(1366, 768, false, deckFile, 'e249-text')) {
      const rows = await insertFromMenu('Shapes', 'insert-rect'); await sleep(900);
      check(!!rows && rows.length >= 19 && rows.every(row => !/^Insert|\(shape\)/.test(row.label) && /^Insert/.test(row.title)) && rows[0].label === 'Rectangle', 'editor249: the Shapes menu rows are not plain names ' + JSON.stringify(rows));
      const placed = await shapeNow();
      check(!placed.none && placed.area === 0 && placed.x >= 38 && placed.y >= 38 && placed.r <= placed.w - 38 && placed.b <= placed.h - 38 && !placed.chip && placed.ghosts === 1, 'editor249: Insert › Rectangle on a slide with room lies over its words or off the safe zone, or no ghost ' + JSON.stringify(placed));
      const names = await evaluate(`(async () => { document.querySelector('.editor-menubar [data-menu-id="insert"]').click(); await new Promise(r => setTimeout(r, 300)); const label = id => document.querySelector('[data-command="' + id + '"] .menu-label')?.textContent.trim(); const out = { image: label('insert-image') }; document.querySelector('.editor-menubar [data-menu-id="insert"]').click();
        out.deck = document.querySelector('.editor-tabs [data-tab="deck"]').title; out.code = document.querySelector('.editor-tabs [data-tab="code"]').title; return out; })()`);
      check(names.image === 'Picture from this computer…' && /^All slides: /.test(names.deck) && /^Code: /.test(names.code), 'editor249: Insert › Picture, or a tab\'s tooltip does not start with its own name ' + JSON.stringify(names));
      // 5. E10: the resize handles and the turn dot of the selected shape take a press 10 px from their middle (a 24 px target)
      const hits = await evaluate(`[...document.querySelectorAll('.editor-selection .editor-handle, .editor-selection .editor-rotate, .editor-selection .editor-move')].filter(h => h.getClientRects().length && getComputedStyle(h).display !== 'none').map(h => { const r = h.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; const at = (dx, dy) => { const e = document.elementFromPoint(x + dx, y + dy); return !!e && (e === h || h.contains(e)); }; return { kind: h.dataset.dir || h.className, size: Math.round(r.width), ok: at(0, 0) && at(-10, 0) && at(10, 0) && at(0, -10) && at(0, 10) }; })`);
      check(hits.length >= 9 && hits.every(h => h.ok), 'editor249: a selection handle has no 24 px target ' + JSON.stringify(hits.filter(h => !h.ok)));
      // 6. E11: the Element tab's subheads have the section heads' plain type
      const heads = await evaluate(`(() => { const h4 = document.querySelector('.editor-panel-body h4'), h5 = document.querySelector('.editor-panel-body .editor-subhead'); return h4 && h5 ? { h4: getComputedStyle(h4).fontFamily, h5: getComputedStyle(h5).fontFamily, upper: getComputedStyle(h5).textTransform } : null; })()`);
      check(heads && heads.h4 === heads.h5 && heads.upper === 'none', 'editor249: the panel has two styles of subheading ' + JSON.stringify(heads));
    } else problems.push('editor249: the editor did not open on the text slide');
    // 7. E6: on a slide full of words the shape keeps its size in the middle with a Make room chip (no tip beside it); Make room is one undo step that clears the words
    if (await startEditor(1366, 768, false, deckFile, 'e249-packed')) {
      await insertFromMenu('Shapes', 'insert-rect'); await sleep(900);
      const crowded = await shapeNow();
      check(crowded.chip && crowded.area > 0 && crowded.tips === 0, 'editor249: a full slide offers no Make room, or a tip shows beside it ' + JSON.stringify(crowded));
      await evaluate(`document.querySelector('.editor-room-make')?.click(); 1`); await sleep(900);
      const roomy = await shapeNow();
      check(!roomy.none && roomy.area === 0 && /width: \d+px; justify-self: start/.test(roomy.content || '') && roomy.x > roomy.w / 2 && !roomy.chip, 'editor249: Make room did not put the words left and the shape right ' + JSON.stringify(roomy));
      await keyDown('z', 'KeyZ', 90, 2); await sleep(700);
      const back = await shapeNow();
      check(back.shapes === 1 && back.content === 'width: 1472px' && back.area > 0, 'editor249: one Ctrl+Z did not take Make room back whole ' + JSON.stringify(back));
    } else problems.push('editor249: the editor did not open on the packed slide');
    // 8. E6: with reduced motion no ghost flies
    await emulateMedia('', 'reduce');
    if (await startEditor(1366, 768, false, deckFile, 'e249-text')) {
      await insertFromMenu('Shapes', 'insert-circle'); await sleep(900);
      const calm = await shapeNow();
      check(!calm.none && calm.ghosts === 0, 'editor249: with reduced motion a ghost still flew ' + JSON.stringify(calm));
    } else problems.push('editor249: the editor did not open with reduced motion');
    await emulateMedia('', 'no-preference');
    // 9. E12 + E3: Format › Bold says Ctrl+B, and Ctrl+B on a selected (not typed in) text makes it bold; Check again sits right under the summary line
    if (await startEditor(1366, 768, false, deckFile, 'e249-text')) {
      const key = await evaluate(`(async () => { document.querySelector('.editor-menubar [data-menu-id="format"]').click(); await new Promise(r => setTimeout(r, 300)); const row = document.querySelector('[data-command="bold"]'); const text = row ? row.textContent : null; document.querySelector('.editor-menubar [data-menu-id="format"]').click(); return text; })()`);
      check(/Ctrl\+B/.test(key || ''), 'editor249: Format › Bold shows no Ctrl+B ' + JSON.stringify(key));
      await click(`document.querySelector('.editor-canvas section.scene .content > p')`); await sleep(300);
      await evaluate(`(a => { if (a && a.isContentEditable) a.blur(); })(document.activeElement); 1`); await sleep(200);
      const before = await evaluate(`document.querySelector('.editor-canvas section.scene .content > p').outerHTML`);
      await keyDown('b', 'KeyB', 66, 2); await sleep(600);
      const after = await evaluate(`document.querySelector('.editor-canvas section.scene .content > p').outerHTML`);
      check(after !== before && /<(b|strong)\b|font-weight/.test(after), 'editor249: Ctrl+B on a selected text did not make it bold ' + JSON.stringify({ before, after }));
      await evaluate(`[...document.querySelectorAll('.editor-tabs button')].find(b => b.dataset.tab === 'deck')?.click(); 1`); await sleep(500);
      await evaluate(`document.querySelector('[data-action="check-deck"]')?.click(); 1`);
      if (await waitFor(`!!document.querySelector('.editor-check-summary')`, 30000)) {
        const order = await evaluate(`(s => ({ next: s.nextElementSibling && s.nextElementSibling.querySelector('[data-action="check-deck"]') ? 'again' : s.nextElementSibling && s.nextElementSibling.className, count: document.querySelectorAll('[data-action="check-deck"]').length }))(document.querySelector('.editor-check-summary'))`);
        check(order.next === 'again' && order.count === 1, 'editor249: Check again is not right under the summary line ' + JSON.stringify(order));
      } else problems.push('editor249: Check my slides gave no result');
    } else problems.push('editor249: the editor did not open for Bold and Check');
    // 10. E4: the canvas in Dutch greys a text not translated yet, never a year or a short code in capitals
    if (await startEditor(1366, 768, false, deckFile, 'e249-years')) {
      await evaluate(`document.querySelector('.editor-lang-button').click(); 1`); await sleep(300);
      await evaluate(`(b => b && b.click())(document.querySelector('[data-action="pick-language"][data-value="nl"]')); 1`); await sleep(900);
      const marks = await evaluate(`[...document.querySelectorAll('.editor-canvas section.scene li, .editor-canvas section.scene h2')].map(e => e.textContent.trim() + ':' + e.classList.contains('is-untranslated'))`);
      check(marks.join('|') === 'Plain words here:true|2025:false|EN:false|CC:false|More plain words:true', 'editor249: the untranslated mark is on a year or a code, or missing on words ' + JSON.stringify(marks));
    } else problems.push('editor249: the editor did not open on the years slide');
    });

    await part('editor250', 6, async () => {
    // ---- Round 250 editor: + New slide search (whole words, q&a, typos, new task words), a tip above the open timeline, Theme and colours… under the top bar, Insert › Chart
    // then Esc back to the slide, Replace all's undo names the slides, ↑ ↓ on one row, the tablet's chips in one row, the small window's tray row, the All slides timing group,
    // the ▾ beside Present, the grid's keys on request, no app keys behind a window, the Make room chip and command, and the notes under the slide (the feature)
    const deckFile = join(folder, 'editor250.html');
    const words = Array(6).fill('Words fill this slide from one edge to the other edge, line after line, so nothing new finds a free place on it.').join(' ');
    const slidesHtml = '<section class="scene" data-name="e250-a" data-title="Gamma A" data-estimate="5"><div class="content"><h2>Gamma one</h2><ul class="big-list"><li data-reveal-step="1">First click</li><li data-reveal-step="2">Second click</li><li data-reveal-step="3">Third click</li></ul></div>' +   // (round 251: "3: " makes a chip only on a slide with a click 3)
      '<aside class="speaker-notes"><p>Opening words for this slide.</p><p data-note-step="2">Said at the second click.</p></aside></section>' +
      '<section class="scene" data-name="e250-b" data-title="Gamma B"><div class="content"><h2>Gamma two</h2><p>Plain words</p></div></section>' +
      '<section class="scene" data-name="e250-c" data-title="Gamma C"><div class="content"><h2>Third slide</h2><p>Gamma three</p></div></section>' +
      '<section class="scene" data-name="e250-packed" data-title="Packed"><div class="content" style="width: 1472px"><h2>Every part of this slide holds words</h2><p style="font-size: 52px; line-height: 1.25">' + words + '</p></div></section>';
    writeFileSync(deckFile, readFileSync(page, 'utf8').replace('<!-- ==================== END OF THE SLIDES', slidesHtml + '<!-- ==================== END OF THE SLIDES'));
    const keyDown = async (key, code, vk, modifiers = 0) => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers, key, code, windowsVirtualKeyCode: vk }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, key, code, windowsVirtualKeyCode: vk }); await sleep(250); };
    const enter = async () => { await call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 }); await sleep(250); };
    const steps = () => evaluate(`Number(document.querySelector('.editor').dataset.undoSteps || 0)`);
    if (await startEditor(1366, 768, false, deckFile, 'e250-a')) {
      // 1. E3: the + New slide search: a whole word before the start of a word, "q&a" one word, one typo forgiven, swot, risk and gantt find their layouts
      await evaluate(`document.querySelector('[data-action="add-slide"]').click(); 1`); await sleep(1200);
      const firstFor = query => evaluate(`(async () => { const box = document.querySelector('.layout-finder input'); box.value = ${JSON.stringify('')}; box.dispatchEvent(new Event('input', { bubbles: true })); box.value = ${JSON.stringify(query)}; box.dispatchEvent(new Event('input', { bubbles: true })); await new Promise(r => setTimeout(r, 250));
        const shown = [...document.querySelectorAll('.editor-template-grid button[data-action="add-template"]:not([hidden])')].map(b => b.dataset.template); return { first: shown[0], count: shown.length, shown: shown.slice(0, 4) }; })()`);
      const found = {};
      for (const query of ['pros cons', 'q&a', 'chrat', 'timline', 'swot', 'risk', 'gantt']) found[query] = await firstFor(query);
      check(found['pros cons'].first === 'template-balance' && found['q&a'].first === 'template-question' && found.chrat.count > 0 && /chart/.test(found.chrat.first) && found.timline.count > 0 &&
        found.swot.first === 'template-matrix' && found.risk.first === 'template-matrix' && found.gantt.first === 'template-roadmap', 'editor250: the + New slide search puts the wrong layout first ' + JSON.stringify(found));
      for (let i = 0; i < 3 && await evaluate(`!document.querySelector('.editor-dialog').hidden`); i++) { await press('Escape'); await sleep(500); }   // (the first Esc empties the search)
      // 2. E6: Move up and Move down share a row of the slide actions
      await evaluate(`document.querySelector('.editor-dock-head .editor-dock-more').click(); 1`); await sleep(400);   // (round 253: the slide's actions are one ⋯ menu)
      const row = await evaluate(`[...document.querySelectorAll('.editor-menu:not([hidden]) [data-menu]')].map(b => b.dataset.menu)`);
      check(row.indexOf('slide-down') === row.indexOf('slide-up') + 1 && row.includes('slide-up'), 'editor250: Move up and Move down are not next to each other in the slide\'s menu ' + JSON.stringify(row));
      await press('Escape'); await sleep(300);
      // 3. E10: ▾ beside Present from this slide: a menu of the narrated play and the room's tools, Enter runs a row
      await click(`document.querySelector('.editor-present-more')`); await sleep(400);
      const menu = await evaluate(`({ role: document.querySelector('.editor-present-menu')?.getAttribute('role'), rows: [...document.querySelectorAll('.editor-present-menu [data-command]')].map(b => b.dataset.command), focus: document.activeElement.dataset.command, expanded: document.querySelector('.editor-present-more').getAttribute('aria-expanded') })`);
      check(menu.role === 'menu' && menu.rows.join(' ') === 'ready play rehearse play-narrated connect tech-check operator-window overlay-window' && menu.focus === 'ready' && menu.expanded === 'true', 'editor250: the ▾ beside Present has not the presenting rows ' + JSON.stringify(menu));
      await press('Escape'); await sleep(400);
      // 4. E1: a first-use tip stands above the open Animations timeline
      await evaluate(`document.querySelector('.editor [data-action="view-timeline"]')?.click(); 1`); await sleep(700);
      await click(`document.querySelector('.editor-canvas section.scene .content > h2')`); await sleep(900);
      // (round 287: with the Element tab in view the tip is that tab's first line, never a toast; either way it is seen whole and lies over no part of the timeline)
      const tip = await evaluate(`(t => { const line = document.querySelector('.editor-timeline').getBoundingClientRect(), p = document.querySelector('.editor-panel-body .editor-tip-line'), pr = p && p.getClientRects().length ? p.getBoundingClientRect() : null;
        const over = r => !!r && r.left < line.right - 1 && r.right > line.left + 1 && r.top < line.bottom - 1 && r.bottom > line.top + 1;
        return { open: document.querySelector('.editor').classList.contains('timeline-open'), tip: t && t.textContent.slice(0, 30), bottom: t && Math.round(t.getBoundingClientRect().bottom), top: Math.round(line.top),
          line: pr && p.textContent.slice(0, 30), lineOver: over(pr), lineSeen: !!pr && (at => !!at && p.contains(at))(document.elementFromPoint(pr.left + pr.width / 2, pr.top + pr.height / 2)) }; })([...document.querySelectorAll('#deck > .toast:not(.is-leaving)')].pop())`);
      check(tip.open && (!!tip.tip || !!tip.line) && (!tip.tip || tip.bottom <= tip.top) && (!tip.line || (tip.lineSeen && !tip.lineOver)), 'editor250: a tip lies over the open Animations timeline ' + JSON.stringify(tip));
      await evaluate(`document.querySelector('.editor [data-action="view-timeline"]')?.click(); 1`); await sleep(500);
    } else problems.push('editor250: the editor did not open at 1366x768');
    // 5. E2: Theme and colours… opens under the editor's top bar, named for what it is, with Customise open and no other pages; Settings is itself again afterwards
    if (await startEditor(1366, 768, false, deckFile, 'e250-a')) {
      await evaluate(`document.querySelector('.editor-menubar [data-menu-id="format"]').click(); 1`); await sleep(300);
      await evaluate(`document.querySelector('[data-command="theme-colours"]')?.click(); 1`); await sleep(900);
      const sheet = await evaluate(`({ top: Math.round(document.querySelector('.settings-panel.is-side-sheet .settings-card')?.getBoundingClientRect().top ?? -1), bar: Math.round(document.querySelector('.editor-bar').getBoundingClientRect().bottom), title: document.getElementById('settingsTitle').textContent,
        fold: document.getElementById('themeFold').open, nav: document.querySelector('.settings-nav').getClientRects().length, chips: document.querySelector('.settings-now').getClientRects().length })`);
      check(sheet.top >= sheet.bar && sheet.title === 'Theme and colours' && sheet.fold && !sheet.nav && !sheet.chips, 'editor250: Theme and colours… covers the top bar, or shows the whole of Settings ' + JSON.stringify(sheet));
      await press('Escape'); await sleep(500);
      await evaluate(`document.querySelector('.editor-menubar [data-menu-id="file"]').click(); 1`); await sleep(300);
      await evaluate(`document.querySelector('[data-command="settings"]')?.click(); 1`); await sleep(800);
      const again = await evaluate(`({ side: document.querySelector('.settings-panel').classList.contains('is-side-sheet'), title: document.getElementById('settingsTitle').textContent })`);
      check(!again.side && again.title === 'Settings', 'editor250: Settings after Theme and colours… is still the side sheet ' + JSON.stringify(again));
      await press('Escape'); await sleep(400);
      // 6. E4 + E11: Insert › Chart opens its grid (the keys folded away); Esc goes back to the slide, the new chart still selected
      await evaluate(`document.querySelector('.editor-menubar [data-menu-id="insert"]').click(); 1`); await sleep(300);
      await evaluate(`document.querySelector('[data-command="insert-chart"]').click(); 1`); await sleep(1500);
      const grid = await evaluate(`({ open: !!document.querySelector('.editor-dialog:not([hidden]) .data-grid'), keys: (d => d && { open: d.open, words: d.closest('.grid-part').querySelector(':scope > .editor-note').textContent.split(/\\s+/).length })(document.querySelector('.grid-keys')) })`);
      check(grid.open && grid.keys && !grid.keys.open && grid.keys.words < 35, 'editor250: the grid window shows the whole key list above the grid ' + JSON.stringify(grid));
      await press('Escape'); await sleep(900);
      const back = await evaluate(`({ dialog: !document.querySelector('.editor-dialog').hidden, focus: document.activeElement.className, chart: !!document.querySelector('.editor-canvas .is-editor-selected')?.closest('.chart, .chart-wrap, [data-chart]') || !!document.querySelector('.editor-canvas .is-editor-selected .chart') || /chart/.test(document.querySelector('.editor-canvas .is-editor-selected')?.className || '') })`);
      check(!back.dialog && /editor-canvas/.test(back.focus) && back.chart, 'editor250: after Insert › Chart and Esc the keyboard is not on the slide with the chart selected ' + JSON.stringify(back));
      // 7. F3: with a window open, Ctrl+M and Ctrl+B do nothing behind it
      await evaluate(`document.querySelector('[data-action="add-slide"]').click(); 1`); await sleep(1000);
      const before = await steps(), slides = await evaluate(`document.querySelectorAll('.editor-slide-list > li').length`);
      await keyDown('m', 'KeyM', 77, 2); await keyDown('b', 'KeyB', 66, 2); await sleep(400);
      const behind = { steps: await steps(), slides: await evaluate(`document.querySelectorAll('.editor-slide-list > li').length`), open: await evaluate(`!document.querySelector('.editor-dialog').hidden`) };
      check(behind.steps === before && behind.slides === slides && behind.open, 'editor250: Ctrl+M or Ctrl+B acted behind the open window ' + JSON.stringify({ before, slides, behind }));
      await press('Escape'); await sleep(400);
      // 8. E5: Replace all on several slides; Ctrl+Z says "(4 slides)", not the selected slide
      await evaluate(`document.querySelector('.editor-menubar [data-menu-id="edit"]').click(); 1`); await sleep(300);
      await evaluate(`document.querySelector('[data-command="find-replace"]').click(); 1`); await sleep(500);
      await evaluate(`(f => { f.value = 'Gamma'; f.dispatchEvent(new Event('input', { bubbles: true })); })(document.querySelector('[data-find-field="find"]')); (f => { f.value = 'Delta'; f.dispatchEvent(new Event('input', { bubbles: true })); })(document.querySelector('[data-find-field="replace"]')); 1`); await sleep(500);
      await evaluate(`document.querySelector('[data-find="replace-all"]').click(); 1`); await sleep(700);
      await evaluate(`document.activeElement.blur(); 1`); await keyDown('z', 'KeyZ', 90, 2); await sleep(500);
      const undone = await evaluate(`[...document.querySelectorAll('#deck > .toast')].map(t => t.textContent).join(' | ')`);
      check(/Replace text, [2-9] slides/.test(undone), 'editor250: the undo of Replace all does not say on how many slides ' + JSON.stringify(undone));
    } else problems.push('editor250: the editor did not open for Theme and colours');
    // 9. F1 + Make room as a command: Insert › Rectangle on a full slide offers Make room; another selection takes the chip away (no timer); Arrange › Make room still does it
    if (await startEditor(1366, 768, false, deckFile, 'e250-packed')) {
      await evaluate(`(async () => { document.querySelector('.editor-menubar [data-menu-id="insert"]').click(); await new Promise(r => setTimeout(r, 300)); const head = [...document.querySelectorAll('.menu-sub-head')].find(b => b.textContent.includes('Shapes')); if (head) { head.click(); await new Promise(r => setTimeout(r, 300)); } document.querySelector('[data-command="insert-rect"]').click(); })()`); await sleep(1200);
      const chip = await evaluate(`!!document.querySelector('.editor-room-chip .editor-room-make')`);
      await click(`document.querySelector('.editor-canvas section.scene .content > h2')`); await sleep(800);
      const gone = await evaluate(`!document.querySelector('.editor-room-chip')`);
      await evaluate(`(a => { if (a && a.isContentEditable) a.blur(); })(document.activeElement); 1`);
      await click(`document.querySelector('.editor-canvas section.scene .shape.is-free')`); await sleep(500);
      const row = await evaluate(`(async () => { document.querySelector('.editor-menubar [data-menu-id="arrange"]').click(); await new Promise(r => setTimeout(r, 300)); const r = document.querySelector('[data-command="make-room"]'); const out = r && { disabled: r.getAttribute('aria-disabled'), label: r.textContent.trim() }; if (r && !out.disabled) r.click(); return out; })()`); await sleep(900);
      const made = await evaluate(`document.querySelector('.editor-canvas section.scene > .content').getAttribute('style')`);
      check(chip && gone && row && !row.disabled && /justify-self: start/.test(made || ''), 'editor250: the Make room chip stays after another selection, or Arrange › Make room does not make room ' + JSON.stringify({ chip, gone, row, made }));
    } else problems.push('editor250: the editor did not open on the packed slide');
    // 10. E9: All slides › Timing holds the two times together; Footer and numbers is a group of its own
    if (await startEditor(1366, 768, false, deckFile, 'e250-a')) {
      await evaluate(`[...document.querySelectorAll('.editor-tabs button')].find(b => b.dataset.tab === 'deck').click(); 1`); await sleep(600);
      const groups = await evaluate(`(() => { const heads = [...document.querySelectorAll('.editor-panel-body h4')]; const timing = heads.find(h => h.textContent.trim() === 'Timing'), footer = heads.find(h => h.textContent.trim() === 'Footer and numbers');
        const between = (a, b) => { const out = []; for (let n = a.nextElementSibling; n && n !== b; n = n.nextElementSibling) out.push(n.querySelector('[data-deck-field]')?.dataset.deckField || ''); return out; };
        const section = h => h.closest('section, .editor-section') || h.parentElement; const fields = s => [...s.querySelectorAll('[data-deck-field]')].map(f => f.dataset.deckField);
        return timing && footer ? { timing: fields(section(timing)), footer: fields(section(footer)) } : { heads: heads.map(h => h.textContent.trim()) }; })()`);
      check(groups.timing && groups.timing.includes('stagger') && groups.timing.includes('enterDelay') && !groups.timing.includes('footer') && groups.footer.includes('footer') && groups.footer.includes('progressLine') && !groups.footer.includes('stagger'), 'editor250: All slides does not group the timing apart from the footer ' + JSON.stringify(groups));
      // 11. The feature: Ctrl+Alt+N opens the notes under the slide; "2:" makes a chip; ▶ Play lights it at click 2; one Ctrl+Z per pause; F6 reaches them; it is kept
      await keyDown('n', 'KeyN', 78, 3); await sleep(600);
      const pane = await evaluate(`(p => ({ shown: p.getClientRects().length > 0, lines: [...p.querySelectorAll('.notes-line')].map(l => l.dataset.step + '|' + l.querySelector('.notes-text').textContent), chip: p.querySelector('.notes-line[data-step="2"] .notes-chip')?.textContent, time: p.querySelector('.notes-pane-time').textContent, long: p.querySelector('.notes-pane-time').classList.contains('is-long'),
        focus: document.activeElement.classList.contains('notes-text'), above: Math.round(document.querySelector('.editor-canvas-scroll').getBoundingClientRect().bottom) <= Math.round(p.getBoundingClientRect().top) + 1, label: p.querySelector('.notes-text')?.getAttribute('aria-label') }))(document.querySelector('.editor-notes-pane'))`);
      check(pane.shown && pane.lines.join('/') === '0|Opening words for this slide./2|Said at the second click.' && pane.chip === 'At click 2' && /^≈ 0:05 to say · planned 0:05$/.test(pane.time) && pane.focus && pane.above && /^Speaker notes, line 1/.test(pane.label || ''),
        'editor250: Ctrl+Alt+N did not open the notes under the slide with their lines and chip ' + JSON.stringify(pane));
      const start = await steps();
      await call('Input.insertText', { text: ' Then more' }); await sleep(200); await enter(); await call('Input.insertText', { text: '3:' }); await sleep(200); await call('Input.insertText', { text: ' At three, and many more words to say here so the time grows past the plan.' }); await sleep(1600);
      const typed = await evaluate(`({ lines: [...document.querySelectorAll('.editor-notes-pane .notes-line')].map(l => l.dataset.step + '|' + l.querySelector('.notes-text').textContent), long: document.querySelector('.notes-pane-time').classList.contains('is-long'), notes: [...document.querySelectorAll('.editor-canvas section.scene > .speaker-notes p')].map(p => (p.dataset.noteStep || '') + '|' + p.textContent) })`);
      check(typed.lines[1] && typed.lines[1].startsWith('3|At three') && typed.notes.some(n => n.startsWith('3|At three')) && typed.long, 'editor250: typing "3:" in the notes made no chip, or the slide does not have the line, or the time is not amber ' + JSON.stringify(typed));
      await keyDown('Backspace', 'Backspace', 8); await sleep(1300);   // (round 270: past the typing pause, so the first Backspace is written and the row is not redrawn under the next key)
      await evaluate(`(t => { t.focus(); const r = document.createRange(); r.setStart(t.firstChild, 0); r.collapse(true); const s = getSelection(); s.removeAllRanges(); s.addRange(r); })(document.querySelectorAll('.editor-notes-pane .notes-text')[1]); 1`);
      await keyDown('Backspace', 'Backspace', 8); await sleep(1600);
      const unchipped = await evaluate(`[...document.querySelectorAll('.editor-notes-pane .notes-line')].map(l => l.dataset.step)`);
      check(unchipped[1] === '0', 'editor250: Backspace at the start of a line did not take its chip away ' + JSON.stringify(unchipped));
      await keyDown('z', 'KeyZ', 90, 2); await sleep(700);
      const afterUndo = { steps: await steps(), lines: await evaluate(`[...document.querySelectorAll('.editor-notes-pane .notes-line')].map(l => l.dataset.step)`) };
      check(afterUndo.steps < (await steps()) + 1 && afterUndo.steps >= start && afterUndo.lines[1] === '3', 'editor250: one Ctrl+Z in the notes did not take back the last pause of typing ' + JSON.stringify({ start, afterUndo }));
      await keyDown('F6', 'F6', 117); await sleep(400);
      const f6 = await evaluate(`document.activeElement.closest('.editor-slides') ? 'list' : document.activeElement.closest('.editor-notes-pane') ? 'notes' : document.activeElement.className`);
      await keyDown('F6', 'F6', 117, 8); await sleep(400);
      const f6back = await evaluate(`document.activeElement.closest('.editor-notes-pane') ? 'notes' : document.activeElement.className`);
      check(f6 === 'list' && f6back === 'notes', 'editor250: F6 does not go from the notes to the slide list and Shift+F6 back ' + JSON.stringify({ f6, f6back }));
      await evaluate(`[...document.querySelectorAll('.editor-tabs button')].find(b => b.dataset.tab === 'animations').click(); 1`); await sleep(500);
      await evaluate(`document.querySelector('[data-action="play-slide"]').click(); 1`); await sleep(900);
      for (let i = 0; i < 2; i++) { await evaluate(`document.querySelector('[data-action="play-click"]')?.click(); 1`); await sleep(500); }
      const lit = await evaluate(`[...document.querySelectorAll('.editor-notes-pane .notes-line.is-now')].map(l => l.dataset.step)`);
      check(lit.length === 1 && lit[0] === '2', 'editor250: ▶ Play at click 2 does not light the line of click 2 ' + JSON.stringify(lit));
      const kept = await evaluate(`localStorage.getItem('presentation-editor.notes-pane')`);
      check(/"open":true/.test(kept || ''), 'editor250: the notes under the slide are not kept open in this browser ' + JSON.stringify(kept));
      // the lines speak the slides' language and are plain text where the browser has it; the resize edge keeps a focus ring in forced colours
      const lines = await evaluate(`(t => ({ lang: t.lang, slides: document.querySelector('.editor-canvas section.scene')?.closest('[lang]')?.lang || document.documentElement.lang, editable: t.getAttribute('contenteditable') }))(document.querySelector('.editor-notes-pane .notes-text'))`);
      check(lines.lang && lines.lang === lines.slides && lines.editable === 'plaintext-only', 'editor250: the notes lines do not carry the slides\' language, or are not plain text in Chrome ' + JSON.stringify(lines));
      await call('Emulation.setEmulatedMedia', { features: [{ name: 'forced-colors', value: 'active' }, { name: 'prefers-reduced-motion', value: 'no-preference' }] }); await sleep(300);
      await evaluate(`document.querySelector('.notes-pane-resize').focus({ focusVisible: true }); 1`);
      const edge = await evaluate(`(e => ({ focused: document.activeElement === e, style: getComputedStyle(e).outlineStyle, width: parseFloat(getComputedStyle(e).outlineWidth), color: getComputedStyle(e).outlineColor }))(document.querySelector('.notes-pane-resize'))`);
      check(edge.focused && edge.style === 'solid' && edge.width >= 2 && !/rgba\(0, 0, 0, 0\)|transparent/.test(edge.color), 'editor250: the notes resize edge has no focus ring in forced colours ' + JSON.stringify(edge));
      await emulateScheme('');
    } else problems.push('editor250: the editor did not open for All slides and the notes');
    // 12. E7: a tablet at 1024x768: the + New slide chips in one row that scrolls
    if (await startEditor(1024, 768, true, deckFile, 'e250-a')) {
      await evaluate(`document.querySelector('[data-action="add-slide"]').click(); 1`); await sleep(1200);
      const chips = await evaluate(`(s => ({ tops: [...new Set([...s.querySelectorAll('button')].filter(b => b.getClientRects().length).map(b => Math.round(b.getBoundingClientRect().top)))].length, scrolls: s.scrollWidth > s.clientWidth, fade: s.classList.contains('is-cut-right') }))(document.querySelector('.editor-template-tabs > .editor-segments'))`);
      check(chips.tops === 1 && chips.scrolls && chips.fade, 'editor250: at 1024x768 touch the layout chips wrap onto a second row ' + JSON.stringify(chips));
    } else problems.push('editor250: the editor did not open at 1024x768 (touch)');
    // 13. E8: at 683x384 the empty tray row names the open slide and offers Layout; a selection takes its place; no notes row in so small a window
    if (await startEditor(683, 384, false, deckFile, 'e250-b')) {
      const zoomed = await evaluate(`({ deck: ['is-zoom-reading', 'is-zoom-beside', 'is-phone-view'].filter(c => document.getElementById('deck').classList.contains(c)), tip: [...document.querySelectorAll('#deck > .toast')].map(t => t.textContent).filter(t => /Words beside the slide/.test(t)) })`);
      check(!zoomed.deck.length && !zoomed.tip.length, 'round 251: the editor opened in a window that looks zoomed in (683x384 in 1366x768) keeps the words beside the slide or their first-time tip ' + JSON.stringify(zoomed));
      const idle = await evaluate(`(r => r && { shown: r.getClientRects().length > 0, text: r.querySelector('.editor-tray-title').textContent, button: r.querySelector('.editor-tray-layout')?.textContent })(document.querySelector('.editor-tray-idle'))`);
      await click(`document.querySelector('.editor-canvas section.scene .content > h2')`); await sleep(700);
      const busy = await evaluate(`(r => r && r.getClientRects().length > 0)(document.querySelector('.editor-tray-idle'))`);
      check(idle && idle.shown && /^Slide \d+ of \d+ · Gamma B$/.test(idle.text) && idle.button === 'Layout' && busy === false, 'editor250: the empty tray row at 683x384 is blank, or stays beside the selection bar ' + JSON.stringify({ idle, busy }));
    } else problems.push('editor250: the editor did not open at 683x384');
    });

    await part('present244', 4, async () => {
    // ---- Round 244 slides and presenting: the French Editorial cover, the hold chip at 768, the private search for screen readers, Esc with an audience,
    //      High contrast punchline, the HELD frame's words, the presenter's next words, and the main script loaded from a blob (compiled off the main thread)
    const openAt = async (width, height, query = '', before = '') => {
      await viewport(width, height);
      await touchScreen(false);
      await evaluate(`try { localStorage.clear(); sessionStorage.clear(); ${before} } catch (e) {} 1`);
      await call('Page.navigate', { url: pathToFileURL(page).href + query });
      if (!await waitFor(`document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active') && !document.documentElement.hasAttribute('aria-busy')`, 60000)) return false;
      await sleep(1500); await evaluate(`document.body.focus(); 1`);
      return true;
    };
    const openPresenter = async (width, height, query = '') => { if (!await openAt(width, height, query)) return false; await press('p'); await sleep(1500); return !!await evaluate(`!!document.querySelector('.presenter-tools')`); };
    const clickTool = word => evaluate(`(b => { if (b) b.click(); return !!b; })([...document.querySelectorAll('.presenter-tools button')].find(b => b.textContent.trim() === ${JSON.stringify(word)}))`);
    // A8: the main script runs from a blob URL (the browser compiles it off the main thread); a browser that cannot make one runs it in place
    if (await openAt(1366, 768)) {
      const loaded = await evaluate(`(s => !!s && s.src.startsWith('blob:') && /^\\/\\* presentation-main\\.js: /.test(s.text) && s.text.length < 200 && !/deckRun/.test(s.text))(document.querySelector('script[data-deck-unpacked][src]'))`);
      check(loaded, 'present 244 A8 / 245 S11: the main script did not run from a blob URL, or its element still holds the whole code');
    } else problems.push('present 244 A8: the presentation did not start');
    for (const [label, broken] of [['no blob URL', `URL.createObjectURL = () => { throw new Error('test: no blob'); };`], ['a blob that cannot load', `URL.createObjectURL = () => 'blob:null/00000000-0000-0000-0000-000000000000';`]]) {
      const added = await call('Page.addScriptToEvaluateOnNewDocument', { source: broken });
      await call('Page.navigate', { url: pathToFileURL(page).href });
      const started = await waitFor(`document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active') && !document.documentElement.hasAttribute('aria-busy') && !document.querySelector('p[data-deck-unpacked]')`, 30000);
      await call('Page.removeScriptToEvaluateOnNewDocument', { identifier: added.result.identifier });
      const inline = await evaluate(`[...document.querySelectorAll('script[data-deck-unpacked]')].map(s => s.hasAttribute('src') ? 'src' : 'inline').join(',')`);
      const kept = await evaluate(`[...document.querySelectorAll('script[data-deck-unpacked]')].map(s => s.text.length)`);
      check(started && inline === 'inline' && kept.length === 1 && kept[0] < 200, 'present 244 A8 / 245 S11: with ' + label + ' the main script did not start in place, or its element still holds the code (' + inline + ' ' + JSON.stringify(kept) + ')');
      errors.length = 0;   // (a blob that cannot load is reported by the browser on purpose)
    }
    // S1: the French cover in the Editorial theme: the tagline wraps inside the text column, never over the theme's rule (slide x 1272)
    if (await openAt(1366, 768, '?lang=fr', `localStorage.setItem('presentation-deck.theme', JSON.stringify('Editorial'));`)) {
      const cover = await evaluate(`(s => { const r = s.getBoundingClientRect(), t = s.querySelector('.tagline').getBoundingClientRect(), k = r.width / 1600; return { theme: document.documentElement.dataset.theme, right: Math.round((t.right - r.left) / k), lines: Math.round(t.height / parseFloat(getComputedStyle(s.querySelector('.tagline')).lineHeight)) }; })(document.querySelector('#stage > section.scene.is-active'))`);
      check(cover.theme === 'Editorial' && cover.right <= 1181, 'present 244 S1: the French tagline crosses the Editorial rule ' + JSON.stringify(cover));
    } else problems.push('present 244 S1: the French cover did not open');
    // S6: High contrast: the punchline's key word has no glow and no swell
    if (await openAt(1366, 768, '?templates=1')) {
      const glow = await evaluate(`(() => { document.documentElement.dataset.theme = 'High contrast'; const k = document.querySelector('.fx-kinetic .key'); if (!k) return null; const c = getComputedStyle(k); return { shadow: c.textShadow, animation: c.animationName }; })()`);
      check(glow && glow.shadow === 'none' && glow.animation === 'none', 'present 244 S6: the kinetic key word glows in High contrast ' + JSON.stringify(glow));
    } else problems.push('present 244 S6: the layouts did not open');
    // S2: a tablet upright with a mouse, held: the hold chip's own Release is hidden (the Hold button says Release), nothing of the chip leaves the window
    if (await openPresenter(768, 1024)) {
      await evaluate(`document.querySelector('.presenter-hold').click(); 1`); await sleep(900);
      const chip = await evaluate(`(c => c && { release: c.querySelector('.presenter-state-stop[data-stop="hold"]').getClientRects().length, out: [c, ...c.querySelectorAll('*')].filter(e => e.getClientRects().length && e.getBoundingClientRect().right > innerWidth - 1).map(e => e.className).slice(0, 3), tool: [...document.querySelectorAll('.presenter-tools button')].some(b => b.textContent.trim() === 'Release') })(document.querySelector('.presenter-state[data-state="hold"]'))`);
      check(chip && !chip.release && !chip.out.length && chip.tool, 'present 244 S2: at 768 x 1024 the hold chip still shows its own Release or sticks out of the window ' + JSON.stringify(chip));
      await evaluate(`document.querySelector('.presenter-hold').click(); 1`); await sleep(500);
    } else problems.push('present 244 S2: the presenter view did not open at 768 x 1024');
    // S-feature: the next words: the next slide's first line of notes and the chapter's planned time, one quiet line under the cue (also on the tablet)
    for (const [width, height] of [[1366, 768], [768, 1024]]) {
      if (!await openPresenter(width, height)) { problems.push('present 244 S-feature: the presenter view did not open at ' + width); continue; }
      const words = await evaluate(`(l => { const scenes = [...document.querySelectorAll('#stage > section.scene')], next = scenes[[...scenes].indexOf(document.querySelector('#stage > section.scene.is-active')) + 1]; const first = next.querySelector('.speaker-notes p').textContent.replace(/\\s+/g, ' ').trim();
        const box = l.getBoundingClientRect(), q = l.querySelector('q'), qr = q ? [...q.getClientRects()].find(r => r.width > 40) : null, lineHigh = parseFloat(getComputedStyle(l).lineHeight);
        return { shown: !l.hidden && l.getClientRects().length > 0, quote: (q || {}).textContent || '', first, plan: (l.querySelector('.presenter-next-plan') || {}).textContent || '', twoLines: box.height <= 2 * lineHigh + 2, quoteSeen: !!qr && qr.width > 40 && qr.top < box.bottom - lineHigh / 2, inside: box.right <= innerWidth, title: l.title }; })(document.querySelector('.presenter-next-words'))`);
      check(words.shown && words.quote && words.first.startsWith(words.quote.replace(/…$/, '')) && /planned/.test(words.plan) && words.twoLines && words.quoteSeen && words.inside && words.title === words.plan + ' · ' + words.quote,   // (round 245 S5, S7: two lines where there is room, the quote seen beside the time chip at 768 too; the title has its separator)
        'present 244 S-feature: the next words are missing or wrong at ' + width + ' ' + JSON.stringify(words));
    }
    // S3, S4: the private search (Ctrl+F) is a combobox: the field names the active match, the count is said, the matches show the slide's own heading
    if (await openPresenter(1366, 768)) {
      await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers: 2, key: 'f', code: 'KeyF', windowsVirtualKeyCode: 70 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers: 2, key: 'f', code: 'KeyF', windowsVirtualKeyCode: 70 }); await sleep(500);
      await call('Input.insertText', { text: 'numb' }); await sleep(600);
      const read = () => evaluate(`(i => { const list = document.getElementById(i.getAttribute('aria-controls')), active = document.getElementById(i.getAttribute('aria-activedescendant') || '-'); return { focused: document.activeElement === i, role: i.getAttribute('role'), listbox: !!list && list.getAttribute('role'), active: !!active && active.getAttribute('aria-selected') === 'true' && active.getAttribute('role') === 'option', activeId: active && active.id, status: (document.querySelector('.qa-status') || {}).textContent, names: [...document.querySelectorAll('.qa-result b')].map(b => b.textContent), tabStops: [...document.querySelectorAll('.qa-result')].filter(b => b.tabIndex >= 0).length }; })(document.querySelector('.qa-input'))`);
      const first = await read();
      await press('ArrowDown'); await sleep(200);
      const second = await read();
      check(first.focused && first.role === 'combobox' && first.listbox === 'listbox' && first.active && /^(1 slide|\d+ slides) found$/.test(first.status) && !first.tabStops && second.active && second.activeId !== first.activeId,
        'present 244 S3: the private search is not a combobox a screen reader follows ' + JSON.stringify([first, second]));
      check(first.names.some(name => /^\d+\. The numbers$/.test(name)) && !first.names.some(name => /See it$/.test(name)), 'present 244 S4: the typed matches show the chapter title, not the slide heading ' + JSON.stringify(first.names));
      await press('Escape'); await sleep(300);
    } else problems.push('present 244 S3: the presenter view did not open');
    // S5, S7: with an audience window connected (before Start) the first Esc only asks; Hold shows the hold screen's words readable under the corner picture
    if (await openPresenter(1366, 768)) {
      const known = new Set((await send('Target.getTargets')).result.targetInfos.map(t => t.targetId));
      await evaluate(`document.querySelector('.presenter-tools button[aria-controls="presenterMorePanel"]').click(); 1`); await sleep(400);
      await evaluate(`[...document.querySelectorAll('#presenterMorePanel button')].find(b => /Connect/.test(b.textContent))?.click(); 1`); await sleep(900);
      await call('Runtime.evaluate', { userGesture: true, expression: `(b => { if (!b) return; const d = b.closest('details'); if (d) d.open = true; b.click(); })(document.querySelector('[data-connect-run="audience"]')); 1` });
      const live = await waitFor(`(f => !!f && f.dataset.room === 'live')(document.querySelector('.presenter-main > .presenter-live-frame'))`, 10000);
      await press('Escape'); await sleep(2600); await evaluate(`document.body.focus(); 1`);   // (closes the Connect window; the chip it may show has gone again)
      await clickTool('Hold'); await sleep(900);
      const held = await evaluate(`(f => { const w = document.querySelector('.presenter-room .presenter-state[data-state="hold"] .presenter-state-word'), r = w.getBoundingClientRect(), room = document.querySelector('.presenter-room').getBoundingClientRect(), main = document.querySelector('.presenter-main').getBoundingClientRect();
        return { text: w.textContent, size: parseFloat(getComputedStyle(w).fontSize), above: r.bottom <= main.top + 1, inside: r.top >= room.top - 1 && r.bottom <= room.bottom + 1 && r.right <= room.right + 1, frameEmpty: !f.children.length, copies: [...document.querySelectorAll('.presenter-view *')].filter(e => e.children.length === 0 && /Hold screen: /.test(e.textContent)).length }; })(document.querySelector('.presenter-main > .presenter-live-frame'))`);
      check(live && /^Hold screen: /.test(held.text) && held.size >= 13 && held.above && held.inside && held.frameEmpty && held.copies === 1, 'present 244 S7: the hold screen\'s words are not said once, readable, in the status strip above the slide (round 245) ' + JSON.stringify(held));
      await clickTool('Release'); await sleep(700);
      await press('Escape'); await sleep(400);
      const asked = await evaluate(`({ open: !!document.querySelector('.presenter-tools'), chip: (c => !!c && !c.hidden)(document.querySelector('.presenter-esc-chip')) })`);
      await press('Escape'); await sleep(600);
      const left = await evaluate(`!document.querySelector('.deck.is-presenter')`);
      check(live && asked.open && asked.chip && left, 'present 244 S5: with an audience window connected before Start one Esc left the presenter view, or two did not ' + JSON.stringify({ live, asked, left }));
      for (const t of (await send('Target.getTargets')).result.targetInfos) if (t.type === 'page' && !known.has(t.targetId)) await send('Target.closeTarget', { targetId: t.targetId }).catch(() => {});
    } else problems.push('present 244 S5: the presenter view did not open');
    await evaluate(`try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} 1`);
    });

    await part('present245', 0, async () => {
    // ---- Round 245 slides and presenting: the one status strip for the room above the slide (S1, S2: its room always kept; Hold, Release, Start, Black, White and the first Next move nothing at four sizes;
    //      readable at 768 x 1024 and 683 x 384), no HELD without an audience window (S3), "After this slide" (S6), the private search's notes outside its listbox and its English labels (S8, S9), the rehearsal ghost
    const openAt = async (width, height, query = '', before = '') => {
      await call('Emulation.setDeviceMetricsOverride', { width, height, screenWidth: Math.max(width, 1920), screenHeight: Math.max(height, 1080), deviceScaleFactor: 1, mobile: false });   // (a desktop screen: no mirrored phone)
      await touchScreen(false);
      await evaluate(`try { localStorage.clear(); sessionStorage.clear(); ${before} } catch (e) {} 1`);
      await call('Page.navigate', { url: pathToFileURL(page).href + query });
      if (!await waitFor(`document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active') && !document.documentElement.hasAttribute('aria-busy')`, 60000)) return false;
      await sleep(1500); await evaluate(`document.body.focus(); 1`);
      return true;
    };
    const openPresenter = async (width, height, query = '', before = '') => { if (!await openAt(width, height, query, before)) return false; await press('p'); await sleep(1500); return !!await evaluate(`!!document.querySelector('.presenter-tools')`); };
    const clickTool = word => evaluate(`(b => { if (b) b.click(); return !!b; })([...document.querySelectorAll('.presenter-tools button')].find(b => b.textContent.trim() === ${JSON.stringify(word)}))`);
    /** Every visible element of the presenter view as "tag.class x y w h" (the slide's own parts, the running numbers and the chips inside the strip left out: they may change; the strip itself is measured). */
    const rects = () => evaluate(`JSON.stringify([...document.querySelectorAll('.presenter-view *')].filter(e => e.getClientRects().length && !(e.closest('.scene') && !e.matches('.scene')) && !(e.closest('.presenter-room') && !e.matches('.presenter-room')) && !(e.closest('.presenter-time-sub') && !e.matches('.presenter-time-sub')) && !e.closest('.presenter-solo-hint, .presenter-tool-chip, .toast, .presenter-countdown, .presenter-clock, .presenter-time-bar, .presenter-live-frame, .presenter-upnext-tile, .qa-layer, .ink-layer')).map(e => { const r = e.getBoundingClientRect(); return [e.tagName + '.' + e.className.toString().split(' ')[0], Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)].join(' '); }))`).then(JSON.parse);
    const changes = (a, b) => a.filter(line => !b.includes(line)).map(line => 'GONE ' + line).concat(b.filter(line => !a.includes(line)).map(line => 'NEW ' + line));
    const strip = () => evaluate(`(() => { const room = document.querySelector('.presenter-room'), r = room.getBoundingClientRect(), main = document.querySelector('.presenter-main').getBoundingClientRect(), inside = [...room.querySelectorAll('*')].filter(e => e.getClientRects().length);
      return { rect: [r.x, r.y, r.width, r.height].map(Math.round).join(','), above: r.bottom <= main.top + 1, out: inside.filter(e => { const b = e.getBoundingClientRect(); return b.right > innerWidth + 1 || b.left < -1 || b.top < r.top - 1 || b.bottom > r.bottom + 1; }).map(e => e.className).slice(0, 3) }; })()`);
    // S1 S2 hard rule: Hold, Release, Start, Black, White and the first Next move nothing; the strip keeps its room above the slide
    const closeAudience = async known => { for (const t of (await send('Target.getTargets')).result.targetInfos) if (t.type === 'page' && !known.has(t.targetId)) await send('Target.closeTarget', { targetId: t.targetId }).catch(() => {}); };
    const own = new Set((await send('Target.getTargets')).result.targetInfos.map(t => t.targetId));
    for (const [width, height] of [[1366, 768], [1920, 1080], [2560, 1440], [768, 1024]]) {
      if (!await openPresenter(width, height)) { problems.push(`present 245 S1: the presenter view did not open at ${width}x${height}`); continue; }
      await sleep(3000);   // (the audience window the view opened answers, and the check row settles, before the places are measured)
      const rest = await rects(), place = await strip();
      check(place.above && !place.out.length && rest.some(line => line.startsWith('DIV.presenter-room ')), `present 245 S1 ${width}x${height}: the status strip is not above the slide or something of it leaves it ` + JSON.stringify(place));
      const steps = [['Hold', () => clickTool('Hold')], ['Release', () => clickTool('Release')], ['Start', () => evaluate(`(b => b.textContent.includes('Start') && b.click())(document.querySelector('.presenter-pause')); 1`)],
        ['Black', () => press('b')], ['White', () => press('w')], ['Black off', () => press('w')]];
      for (const [name, act] of steps) {
        await act(); await sleep(900);
        const now = await rects(), moved = changes(rest, now), held = await strip();
        check(!moved.length && held.rect === place.rect && !held.out.length, `present 245 S1 ${width}x${height}: ${name} moved or resized ` + moved.slice(0, 4).join(' | ') + ' ' + JSON.stringify(held));
        if (name === 'Hold') check(await evaluate(`(c => !!c && c.getClientRects().length > 0 && !!c.closest('.presenter-room'))(document.querySelector('.presenter-state[data-state="hold"]:not([hidden])'))`), `present 245 S2 ${width}x${height}: no hold chip in the strip`);
        if (name === 'Black') check(await evaluate(`(c => !!c && c.getClientRects().length > 0 && /black/i.test(c.textContent))(document.querySelector('.presenter-room .presenter-state[data-state="blank"]:not([hidden])'))`), `present 245 S1 ${width}x${height}: the strip does not say the screen is black`);
      }
      // round 254: the clock ticking moves nothing: a large clock has digits of one width (tabular-nums), and its box keeps its place and size over three ticks
      const clockAt = () => evaluate(`(c => c && c.getClientRects().length ? { big: parseFloat(getComputedStyle(c).fontSize) > 24, tabular: /tabular-nums/.test(getComputedStyle(c).fontVariantNumeric), box: (r => [r.x, r.y, r.width, r.height].map(Math.round).join(','))(c.getBoundingClientRect()), text: c.textContent.trim() } : null)(document.querySelector('.presenter-clock-box'))`);
      const ticks = [];
      for (let tick = 0; tick < 4; tick++) { ticks.push(await clockAt()); await sleep(1100); }
      check(ticks.every(one => one && (!one.big || one.tabular) && one.box === ticks[0].box), `present 254 S7 ${width}x${height}: the clock moved or resized as it ticked, or a large clock has no tabular digits ` + JSON.stringify(ticks));
      await closeAudience(own);
      if (!await openPresenter(width, height)) continue;
      await sleep(3000);
      const frame = `JSON.stringify([...document.querySelectorAll('.presenter-room, .presenter-main, .presenter-side > *, .presenter-notes-pane, .presenter-next-words, .presenter-preview-box, .presenter-tools > button')].filter(e => e.getClientRects().length).map(e => (r => e.className.toString().split(' ')[0] + ' ' + [r.x, r.y, r.width, r.height].map(Math.round).join(','))(e.getBoundingClientRect())))`;
      const first = JSON.parse(await evaluate(frame));
      await press('ArrowRight'); await sleep(1200);
      const next = JSON.parse(await evaluate(frame)), moved = changes(first, next);
      check(!moved.length, `present 245 S1 ${width}x${height}: the first Next moved or resized ` + moved.slice(0, 4).join(' | '));
      // S6: on a slide with clicks left the bridge line says the words are for after this slide
      const after = await evaluate(`(l => ({ after: (l.querySelector('.presenter-next-after') || {}).textContent || '', clicks: !document.querySelector('.presenter-clicks').hidden }))(document.querySelector('.presenter-next-words'))`);
      check(!after.clicks || after.after === 'After this slide:', `present 245 S6 ${width}x${height}: the bridge line quotes the next slide's notes while clicks are left, without "After this slide:" ` + JSON.stringify(after));
      await closeAudience(own);
    }
    // S2: readable at 768 x 1024 and 683 x 384: the hold message once, Message reachable, nothing past the window; S3: no audience window, no HELD
    for (const [width, height] of [[768, 1024], [683, 384]]) {
      if (!await openPresenter(width, height)) { problems.push(`present 245 S2: the presenter view did not open at ${width}x${height}`); continue; }
      await closeAudience(own); await sleep(1500);   // (S3: the audience window is closed again: the screen here is all there is)
      await evaluate(`document.querySelector('.presenter-hold').click(); 1`); await sleep(900);
      const read = await evaluate(`(() => { const chip = document.querySelector('.presenter-room .presenter-state[data-state="hold"]'), word = chip.querySelector('.presenter-state-word'), message = chip.querySelector('.presenter-hold-edit'), r = word.getBoundingClientRect(), m = message.getBoundingClientRect(), tag = document.querySelector('.presenter-room-tag'), f = document.querySelector('.presenter-live-frame');
        return { words: word.textContent, width: Math.round(r.width), size: parseFloat(getComputedStyle(word).fontSize), message: Math.round(m.height), inside: m.right <= innerWidth && r.right <= innerWidth, tag: tag.hidden ? '' : tag.textContent, frame: !!f && !f.hidden }; })()`);
      check(/no audience window/.test(read.words) && read.width >= 120 && read.size >= 12 && read.message >= 24 && read.inside && !read.tag && !read.frame, `present 245 S2/S3 ${width}x${height}: the hold chip is not readable, or a HELD shows with no audience window ` + JSON.stringify(read));
      const place = await strip();
      check(place.above && !place.out.length, `present 245 S2 ${width}x${height}: the strip is not above the slide or something of it leaves it ` + JSON.stringify(place));
      // F2 (final review): several chips at once (hold, black, offline): the hold keeps its words, the others fold to their dot with their words in the tip, none is cut to nothing or leaves the strip
      await call('Network.enable'); await call('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 }); await sleep(1200);
      await press('b'); await sleep(900);
      const many = JSON.parse(await evaluate(`JSON.stringify((() => { const strip = document.querySelector('.presenter-room > .presenter-states').getBoundingClientRect();
        return [...document.querySelectorAll('.presenter-room .presenter-state:not([hidden])')].map(c => { const w = c.querySelector('.presenter-state-word'), b = c.getBoundingClientRect();
          return { name: c.dataset.state, folded: c.classList.contains('is-folded'), tip: c.title, words: w.textContent, word: Math.round(w.getBoundingClientRect().width), cut: w.scrollWidth > w.clientWidth + 1, em: parseFloat(getComputedStyle(w).fontSize), inside: b.left >= strip.left - 1 && b.right <= strip.right + 1 && b.width >= 20 }; }); })())`));
      const holdChip = many.find(c => c.name === 'hold');
      check(many.length >= 3 && many.some(c => c.name === 'offline') && many.some(c => c.name === 'blank') && holdChip && holdChip.word >= 4.5 * holdChip.em - 1 && many.every(c => c.inside && (c.name === 'hold' || (c.folded ? c.tip === c.words : !c.cut))),
        `present 245 F2 ${width}x${height}: with hold, black and offline on, the hold should keep its words, the other chips fold to their dot (words in the tip) or show whole, none cut to nothing ` + JSON.stringify(many));
      await press('b'); await sleep(400);
      await call('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }); await sleep(800);
      await evaluate(`document.querySelector('.presenter-hold').click(); 1`); await sleep(500);
      await closeAudience(own);
    }
    // the Esc chip is at the end of the strip, never over the slide
    if (await openPresenter(1366, 768)) {
      await evaluate(`(b => b.textContent.includes('Start') && b.click())(document.querySelector('.presenter-pause')); 1`); await sleep(600);
      await press('Escape'); await sleep(250);
      const esc = await evaluate(`(c => { if (!c || c.hidden) return null; const r = c.getBoundingClientRect(), main = document.querySelector('.presenter-main').getBoundingClientRect(); return { inStrip: !!c.closest('.presenter-room'), above: r.bottom <= main.top + 1, words: c.textContent }; })(document.querySelector('.presenter-esc-chip'))`);
      check(esc && esc.inStrip && esc.above && /Esc again/.test(esc.words), 'present 245: the "Esc again" chip is not in the status strip above the slide ' + JSON.stringify(esc));
      await press('Escape'); await sleep(500);
    }
    await closeAudience(own);
    // S8, S9: no match: the note stands outside the listbox and the list is closed; in French the "Title ·" label says it is English
    if (await openPresenter(1366, 768, '?lang=fr')) {
      await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers: 2, key: 'f', code: 'KeyF', windowsVirtualKeyCode: 70 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers: 2, key: 'f', code: 'KeyF', windowsVirtualKeyCode: 70 }); await sleep(500);
      const all = await evaluate(`({ expanded: document.querySelector('.qa-input').getAttribute('aria-expanded'), strangers: [...document.querySelector('.qa-results').children].filter(e => e.getAttribute('role') !== 'option').length, note: (n => !n.hidden && !n.closest('[role=listbox]'))(document.querySelector('.qa-empty')) })`);
      await call('Input.insertText', { text: 'zzqqxx' }); await sleep(600);
      const none = await evaluate(`({ expanded: document.querySelector('.qa-input').getAttribute('aria-expanded'), strangers: document.querySelector('.qa-results').children.length, note: (n => !n.hidden && !n.closest('[role=listbox]') && n.textContent)(document.querySelector('.qa-empty')), noteLang: document.querySelector('.qa-empty').closest('[lang]').getAttribute('lang') })`);
      await evaluate(`(i => { i.value = ''; i.dispatchEvent(new Event('input')); })(document.querySelector('.qa-input')); 1`); await call('Input.insertText', { text: 'pr' }); await sleep(600);
      const found = await evaluate(`(s => s && { lang: s.getAttribute('lang'), text: s.textContent, snippet: s.parentElement.closest('[lang]').getAttribute('lang') })(document.querySelector('.qa-result-words small > span'))`);
      check(all.expanded === 'true' && !all.strangers && all.note && none.expanded === 'false' && !none.strangers && none.note && none.noteLang === 'en', 'present 245 S8: the private search keeps a note inside its listbox or leaves it expanded without matches ' + JSON.stringify({ all, none }));
      check(found && found.lang === 'en' && /·$/.test(found.text) && found.snippet === 'fr', 'present 245 S9: the English "found in" label of a French match is not marked lang="en" ' + JSON.stringify(found));
      await press('Escape'); await sleep(300);
    } else problems.push('present 245 S8: the presenter view did not open in French');
    await closeAudience(own);
    // the rehearsal ghost: the last kept rehearsal (yesterday) is named before Start; after Start and Next its difference shows; the line was there from the start, so Start moves nothing
    const keep = `const slides = {}; document.querySelectorAll('#stage > section.scene').forEach(s => { slides[s.dataset.name] = { ms: 20000, steps: [], early: [], visits: [20000] }; }); localStorage.setItem('presentation-deck.rehearsals', JSON.stringify([{ at: Date.now() - 86400000, kind: 'rehearsal', totalMs: 520000, slides }]));`;
    if (await openPresenter(1366, 768, '', keep)) {
      await sleep(3000);   // (the check row settles first)
      const ready = await evaluate(`(l => l && { shown: !l.hidden && l.getClientRects().length > 0, text: l.textContent, inCard: !!l.closest('.presenter-top') })(document.querySelector('.presenter-ghost'))`);
      const rest = await rects();
      await evaluate(`(b => b.textContent.includes('Start') && b.click())(document.querySelector('.presenter-pause')); 1`); await sleep(900);
      const started = await rects();
      await press('ArrowRight'); await sleep(1500);
      const after = await evaluate(`document.querySelector('.presenter-ghost').textContent`);
      check(ready && ready.shown && ready.inCard && ready.text === "Compared with yesterday's run" && /^[−+]?\d+:\d\d vs yesterday's run$/.test(after) && !changes(rest, started).length, 'present 245 ghost: the time card does not compare with the last kept rehearsal, or Start moved something ' + JSON.stringify({ ready, after, moved: changes(rest, started).slice(0, 3) }));
    } else problems.push('present 245 ghost: the presenter view did not open');
    await closeAudience(own);
    await evaluate(`try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} 1`);
    await viewport(1366, 768);
    });

    await part('present246', 1, async () => {
    // ---- Round 246 slides and presenting: short words before the dot (S1, S2), the hard rule at 683 x 384, the audience picture in the strip (S5),
    //      the strip watched again after a reopen (S7), the notes' room at 768 x 1024 (S9), the bridge line lit at the last click
    const openAt = async (width, height, query = '', before = '') => {
      await call('Emulation.setDeviceMetricsOverride', { width, height, screenWidth: Math.max(width, 1920), screenHeight: Math.max(height, 1080), deviceScaleFactor: 1, mobile: false });   // (a desktop screen: no mirrored phone)
      await touchScreen(false);
      await leavePage(pathToFileURL(page).href + query);
      if (!await waitFor(`document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active') && !document.documentElement.hasAttribute('aria-busy')`, 60000)) return false;
      await sleep(1500); if (before) await evaluate(before + '; 1'); await evaluate(`document.body.focus(); 1`);
      return true;
    };
    const openPresenter = async (width, height, query = '', before = '') => { if (!await openAt(width, height, query, before)) return false; await press('p'); await sleep(1500); return !!await evaluate(`!!document.querySelector('.presenter-tools')`); };
    const rects = () => evaluate(`JSON.stringify([...document.querySelectorAll('.presenter-view *')].filter(e => e.getClientRects().length && !(e.closest('.scene') && !e.matches('.scene')) && !(e.closest('.presenter-room') && !e.matches('.presenter-room')) && !(e.closest('.presenter-time-sub') && !e.matches('.presenter-time-sub')) && !e.closest('.presenter-solo-hint, .presenter-tool-chip, .toast, .presenter-countdown, .presenter-clock, .presenter-time-bar, .presenter-live-frame, .presenter-upnext-tile, .qa-layer, .ink-layer')).map(e => { const r = e.getBoundingClientRect(); return [e.tagName + '.' + e.className.toString().split(' ')[0], Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)].join(' '); }))`).then(JSON.parse);
    const changes = (a, b) => a.filter(line => !b.includes(line)).map(line => 'GONE ' + line).concat(b.filter(line => !a.includes(line)).map(line => 'NEW ' + line));
    const frame = `JSON.stringify([...document.querySelectorAll('.presenter-room, .presenter-main, .presenter-side > *, .presenter-notes-pane, .presenter-next-words, .presenter-preview-box, .presenter-tools > button')].filter(e => e.getClientRects().length).map(e => (r => e.className.toString().split(' ')[0] + ' ' + [r.x, r.y, r.width, r.height].map(Math.round).join(','))(e.getBoundingClientRect())))`;
    const chips = () => evaluate(`JSON.stringify([...document.querySelectorAll('.presenter-room .presenter-state:not([hidden])')].map(c => { const w = c.querySelector('.presenter-state-word'), s = c.querySelector('.presenter-state-short'), strip = c.parentElement.getBoundingClientRect(), b = c.getBoundingClientRect();
      return { name: c.dataset.state, level: c.classList.contains('is-folded') ? 2 : c.classList.contains('is-short') ? 1 : 0, words: w.textContent, tip: c.title, short: s ? s.textContent : '', shortCut: !!s && s.scrollWidth > s.clientWidth + 1, wordCut: w.scrollWidth > w.clientWidth + 1, inside: b.left >= strip.left - 1 && b.right <= strip.right + 1 }; }))`).then(JSON.parse);
    const closeAudience = async known => { for (const t of (await send('Target.getTargets')).result.targetInfos) if (t.type === 'page' && !known.has(t.targetId)) await send('Target.closeTarget', { targetId: t.targetId }).catch(() => {}); };
    const own = new Set((await send('Target.getTargets')).result.targetInfos.map(t => t.targetId));
    // the hard rule at 683 x 384: Hold, Release, Start, Black, White and the first Next move and resize nothing
    if (await openPresenter(683, 384)) {
      await sleep(3000);
      const rest = await rects(), room = await evaluate(`(r => [r.x, r.y, r.width, r.height].map(Math.round).join(','))(document.querySelector('.presenter-room').getBoundingClientRect())`);
      const steps = [['Hold', () => evaluate(`document.querySelector('.presenter-hold').click(); 1`)], ['Release', () => evaluate(`document.querySelector('.presenter-hold').click(); 1`)], ['Start', () => evaluate(`(b => b.textContent.includes('Start') && b.click())(document.querySelector('.presenter-pause')); 1`)],
        ['Black', () => press('b')], ['White', () => press('w')], ['Black off', () => press('w')]];
      for (const [name, act] of steps) {
        await act(); await sleep(900);
        const moved = changes(rest, await rects()), now = await evaluate(`(r => [r.x, r.y, r.width, r.height].map(Math.round).join(','))(document.querySelector('.presenter-room').getBoundingClientRect())`);
        check(!moved.length && now === room, `present 246 683x384: ${name} moved or resized ` + moved.slice(0, 4).join(' | ') + ' ' + room + ' -> ' + now);
      }
      const first = JSON.parse(await evaluate(frame));   // (the first Next: the frame of the view, as present245 measures it; the cue's own words change)
      await press('ArrowRight'); await sleep(1200);
      const nextMoved = changes(first, JSON.parse(await evaluate(frame)));
      check(!nextMoved.length, 'present 246 683x384: the first Next moved or resized ' + nextMoved.slice(0, 4).join(' | '));
    } else problems.push('present 246: the presenter view did not open at 683x384');
    await closeAudience(own);
    // S2: black alone at 683 x 384 says "Black" (its short words), not a dot; S1: with hold and offline too, black never shows less than offline
    for (const [width, height] of [[683, 384], [1366, 768]]) {
      if (!await openPresenter(width, height)) { problems.push(`present 246 S1: the presenter view did not open at ${width}x${height}`); continue; }
      await sleep(2500);
      await press('b'); await sleep(900);
      const alone = (await chips()).find(c => c.name === 'blank');
      check(alone && alone.level < 2 && (alone.level === 0 ? !alone.wordCut : alone.short === 'Black' && !alone.shortCut && alone.tip === alone.words), `present 246 S2 ${width}x${height}: black alone folds to a dot or is cut ` + JSON.stringify(alone));
      await evaluate(`document.querySelector('.presenter-hold').click(); 1`); await sleep(600);
      await call('Network.enable'); await call('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 }); await sleep(1500);
      const many = await chips(), blank = many.find(c => c.name === 'blank'), offline = many.find(c => c.name === 'offline');
      check(blank && offline && blank.level <= offline.level && many.every(c => c.inside && (c.name === 'hold' || (c.level === 2 ? c.tip === c.words : c.level === 1 ? c.tip === c.words && !c.shortCut && !!c.short : !c.wordCut))),
        `present 246 S1 ${width}x${height}: with hold, black and offline on, black shows less than offline, or a chip is cut ` + JSON.stringify(many));
      await call('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }); await sleep(800);
      await press('b'); await sleep(300); await evaluate(`document.querySelector('.presenter-hold').click(); 1`); await sleep(300);
      // S7: close and open the presenter view, then make the window smaller: the strip of the new view folds again
      if (width === 1366) {
        await press('Escape'); await sleep(300); await press('Escape'); await sleep(800); await press('p'); await sleep(1800);
        await evaluate(`document.querySelector('.presenter-hold').click(); 1`); await press('b'); await sleep(900);
        await call('Emulation.setDeviceMetricsOverride', { width: 760, height: 768, screenWidth: 1920, screenHeight: 1080, deviceScaleFactor: 1, mobile: false }); await sleep(1500);
        const after = await chips();
        check(after.length >= 2 && after.every(c => c.inside && (c.name === 'hold' || (c.level === 0 ? !c.wordCut : c.tip === c.words))), 'present 246 S7: after a reopen and a smaller window the strip does not fold again ' + JSON.stringify(after));
        await press('b'); await sleep(300); await evaluate(`document.querySelector('.presenter-hold').click(); 1`);
      }
      await closeAudience(own);
    }
    // S5: with the private search open, what the audience sees is at the end of the strip, never over the Next picture
    if (await openPresenter(1366, 768)) {
      await sleep(2000);
      await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers: 2, key: 'f', code: 'KeyF', windowsVirtualKeyCode: 70 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers: 2, key: 'f', code: 'KeyF', windowsVirtualKeyCode: 70 }); await sleep(800);
      const inset = await evaluate(`(i => { if (!i || i.hidden || !i.getClientRects().length) return null; const r = i.getBoundingClientRect(), room = document.querySelector('.presenter-room').getBoundingClientRect(), p = document.querySelector('.presenter-preview-box').getBoundingClientRect();
        return { inStrip: !!i.closest('.presenter-room') && r.top >= room.top - 1 && r.bottom <= room.bottom + 1 && r.right <= room.right + 1, overNext: r.left < p.right && r.right > p.left && r.top < p.bottom && r.bottom > p.top, words: i.textContent.trim() }; })(document.querySelector('.presenter-audience-inset'))`);
      check(inset && inset.inStrip && !inset.overNext && /Audience sees/i.test(inset.words), 'present 246 S5: the audience picture is not in the strip, or lies over the Next picture ' + JSON.stringify(inset));
      await press('Escape'); await sleep(300);
    } else problems.push('present 246 S5: the presenter view did not open');
    await closeAudience(own);
    // S9: 768 x 1024: Coming up is one line of titles; the notes get the room for more lines
    if (await openPresenter(768, 1024)) {
      await sleep(2500);
      const room = await evaluate(`({ notes: Math.round(document.querySelector('.presenter-notes-pane').getBoundingClientRect().height), compact: document.querySelector('.presenter-upnext').classList.contains('is-compact'), pictures: [...document.querySelectorAll('.presenter-upnext-picture')].filter(e => e.getClientRects().length).length })`);
      check(room.notes >= 200 && room.compact && !room.pictures, 'present 246 S9 768x1024: the notes pane is still short or Coming up keeps its pictures ' + JSON.stringify(room));
    } else problems.push('present 246 S9: the presenter view did not open at 768x1024');
    await closeAudience(own);
    // the bridge line: a slide with clicks and a "→" line lights it at its last click, and nothing moves
    const bridge = `(s => { const a = s.querySelector('aside.speaker-notes'); const p = document.createElement('p'); p.textContent = '→ Now the numbers'; a.appendChild(p); })(document.querySelectorAll('#stage > section.scene')[1])`;
    if (await openPresenter(1366, 768, '', bridge)) {
      await sleep(2000); await press('ArrowRight'); await sleep(1200);
      const read = () => evaluate(`(l => ({ due: l.classList.contains('is-due'), bridge: !!l.querySelector('q.is-bridge'), clicks: document.querySelector('.presenter-clicks-count').textContent, rect: (r => [r.x, r.y, r.width, r.height].map(Math.round).join(','))(l.getBoundingClientRect()) }))(document.querySelector('.presenter-next-words'))`);
      const start = await read(), rest = JSON.parse(await evaluate(frame));
      for (let k = 0; k < 6 && !(await read()).due; k++) { await press('ArrowRight'); await sleep(900); if (!(await evaluate(`document.querySelector('#stage > section.scene.is-active') === document.querySelectorAll('#stage > section.scene')[1]`))) break; }
      const last = await read(), moved = changes(rest, JSON.parse(await evaluate(frame)));
      check(start.bridge && !start.due && last.due && last.bridge && last.rect === start.rect && !moved.length, 'present 246 bridge: the "→" line is not lit at the last click, lit too early, or it moved something ' + JSON.stringify({ start, last, moved: moved.slice(0, 3) }));
    } else problems.push('present 246 bridge: the presenter view did not open');
    await closeAudience(own);
    await evaluate(`try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} 1`);
    await viewport(1366, 768);
    });

    /** Round 247 slides and presenting, in two halves (`half` 1: the hard rule at five sizes; 2: the rest), each its own part. */
    const present247 = async half => {
    // ---- Round 247 slides and presenting: the hard rule at five sizes with Pause, Resume and Next too; one way to join a slide's words (S1); the Next label's fixed room (S3);
    //      the hold chip's short words (S4), a folded chip's words on focus (S5), the Paused and Over chips (S6), the buttons at the chip's size (S7), "After this slide:" whole (S8),
    //      the rehearsal legend (S9) and the bridge coach
    const openAt = async (width, height, query = '', before = '') => {
      await call('Emulation.setDeviceMetricsOverride', { width, height, screenWidth: Math.max(width, 1920), screenHeight: Math.max(height, 1080), deviceScaleFactor: 1, mobile: false });   // (a desktop screen: no mirrored phone)
      await touchScreen(false);
      await leavePage(pathToFileURL(page).href + query);
      if (!await waitFor(`document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active') && !document.documentElement.hasAttribute('aria-busy')`, 60000)) return false;
      await sleep(1500); if (before) await evaluate(before + '; 1'); await evaluate(`document.body.focus(); 1`);
      return true;
    };
    const openPresenter = async (width, height, query = '', before = '') => { if (!await openAt(width, height, query, before)) return false; await press('p'); await sleep(1500); return !!await evaluate(`!!document.querySelector('.presenter-tools')`); };
    const rects = () => evaluate(`JSON.stringify([...document.querySelectorAll('.presenter-view *')].filter(e => e.getClientRects().length && !(e.closest('.scene') && !e.matches('.scene')) && !(e.closest('.presenter-room') && !e.matches('.presenter-room')) && !(e.closest('.presenter-time-sub') && !e.matches('.presenter-time-sub')) && !e.closest('.presenter-solo-hint, .presenter-tool-chip, .toast, .presenter-countdown, .presenter-clock, .presenter-time-bar, .presenter-live-frame, .presenter-upnext-tile, .qa-layer, .ink-layer, .presenter-state-tip')).map(e => { const r = e.getBoundingClientRect(); return [e.tagName + '.' + e.className.toString().split(' ')[0], Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)].join(' '); }))`).then(JSON.parse);
    const changes = (a, b) => a.filter(line => !b.includes(line)).map(line => 'GONE ' + line).concat(b.filter(line => !a.includes(line)).map(line => 'NEW ' + line));
    const frame = `JSON.stringify([...document.querySelectorAll('.presenter-room, .presenter-main, .presenter-side > *, .presenter-notes-pane, .presenter-next-words, .presenter-preview-box, .presenter-tools > button, .presenter-next-head .presenter-label')].filter(e => e.getClientRects().length).map(e => (r => e.className.toString().split(' ')[0] + ' ' + [r.x, r.y, r.width, r.height].map(Math.round).join(','))(e.getBoundingClientRect())))`;
    const roomRect = () => evaluate(`(r => [r.x, r.y, r.width, r.height].map(Math.round).join(','))(document.querySelector('.presenter-room').getBoundingClientRect())`);
    const insideStrip = () => evaluate(`(() => { const room = document.querySelector('.presenter-room').getBoundingClientRect(); return [...document.querySelectorAll('.presenter-room .presenter-state:not([hidden])')].every(c => { const b = c.getBoundingClientRect(); return b.left >= room.left - 1 && b.right <= room.right + 1 && b.top >= room.top - 1 && b.bottom <= room.bottom + 1; }); })()`);
    const pauseButton = word => evaluate(`(b => b.textContent.includes(${JSON.stringify(word)}) && (b.click(), true))(document.querySelector('.presenter-pause'))`);
    const closeAudience = async known => { for (const t of (await send('Target.getTargets')).result.targetInfos) if (t.type === 'page' && !known.has(t.targetId)) await send('Target.closeTarget', { targetId: t.targetId }).catch(() => {}); };
    const own = new Set((await send('Target.getTargets')).result.targetInfos.map(t => t.targetId));
    if (half === 1) {
    // the hard rule: Hold, Release, Start, Black, White, Pause, Resume and Next move or resize nothing outside the strip's fixed box, at five sizes; S6: Paused shows in the strip with Resume
    for (const [width, height] of [[1366, 768], [1920, 1080], [2560, 1440], [768, 1024], [683, 384]]) {
      if (!await openPresenter(width, height)) { problems.push(`present 247: the presenter view did not open at ${width}x${height}`); continue; }
      await sleep(3000);
      const rest = await rects(), room = await roomRect();
      const steps = [['Hold', () => evaluate(`document.querySelector('.presenter-hold').click(); 1`)], ['Release', () => evaluate(`document.querySelector('.presenter-hold').click(); 1`)], ['Start', () => pauseButton('Start')],
        ['Black', () => press('b')], ['White', () => press('w')], ['Black off', () => press('w')], ['Pause', () => pauseButton('Pause')], ['Resume', () => pauseButton('Resume')], ['Pause again', () => pauseButton('Pause')], ['Resume in the chip', () => evaluate(`(b => b && (b.click(), true))(document.querySelector('.presenter-state[data-state="paused"] .presenter-state-stop'))`)]];
      for (const [name, act] of steps) {
        const paused = name === 'Pause' || name === 'Pause again';
        await act(); await sleep(900);
        const moved = changes(rest, await rects()), now = await roomRect(), inside = await insideStrip();
        check(!moved.length && now === room && inside, `present 247 hard rule ${width}x${height}: ${name} moved or resized something outside the strip ` + moved.slice(0, 4).join(' | ') + ' ' + room + ' -> ' + now + (inside ? '' : ' (a chip leaves the strip)'));
        const chip = await evaluate(`(c => c && !c.hidden && c.getClientRects().length > 0 ? { words: c.querySelector('.presenter-state-word').textContent, button: (c.querySelector('.presenter-state-stop') || {}).textContent || '', tip: c.title } : null)(document.querySelector('.presenter-room .presenter-state[data-state="paused"]'))`);
        check(paused ? !!chip && chip.words === 'Timer paused' && (chip.button === 'Resume' || /Timer paused/.test(chip.tip)) : !chip, `present 247 S6 ${width}x${height}: after ${name} the Paused chip is wrong ` + JSON.stringify(chip));
      }
      const first = JSON.parse(await evaluate(frame));
      for (let k = 0; k < 4; k++) {   // (S3: Next keeps the frame and the Next label's width, from "Next slide" to "3 clicks left" and back)
        await press('ArrowRight'); await sleep(1000);
        const moved = changes(first, JSON.parse(await evaluate(frame)));
        check(!moved.length, `present 247 hard rule / S3 ${width}x${height}: Next ${k + 1} moved or resized ` + moved.slice(0, 4).join(' | '));
      }
      if (width === 2560) {   // S7: Message and Release take the chip's size
        await evaluate(`document.querySelector('.presenter-hold').click(); 1`); await sleep(800);
        const sizes = await evaluate(`(c => ({ word: parseFloat(getComputedStyle(c.querySelector('.presenter-state-word')).fontSize), buttons: [...c.querySelectorAll('button')].filter(b => b.getClientRects().length).map(b => parseFloat(getComputedStyle(b).fontSize)) }))(document.querySelector('.presenter-room .presenter-state[data-state="hold"]'))`);
        check(sizes.buttons.length && sizes.buttons.every(size => size >= sizes.word * .85), 'present 247 S7 2560x1440: the hold chip\'s buttons are much smaller than its words ' + JSON.stringify(sizes));
        await evaluate(`document.querySelector('.presenter-hold').click(); 1`); await sleep(400);
      }
      await closeAudience(own);
    }
    await evaluate(`try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} 1`);   // (the end of the first half: the page state every part leaves)
    await viewport(1366, 768);
    return;
    }
    // S4, S5: 683 x 384 with the audience window: Hold and Black: the hold says "Held…" with its whole words in its tip; Tab to a folded chip shows its words below the strip, Esc hides them and keeps the view
    if (await openPresenter(683, 384)) {
      await sleep(3000);
      await evaluate(`document.querySelector('.presenter-hold').click(); 1`); await press('b'); await sleep(1000);
      const hold = await evaluate(`(c => ({ words: c.querySelector('.presenter-state-word').textContent, tip: c.title, cut: (w => w.scrollWidth > w.clientWidth + 1)(c.querySelector('.presenter-state-word')) }))(document.querySelector('.presenter-room .presenter-state[data-state="hold"]'))`);
      check(/^Held/.test(hold.words) && /^Hold screen/.test(hold.tip) && !hold.cut, 'present 247 S4 683x384: the hold chip is cut instead of taking its short words ' + JSON.stringify(hold));
      const rest = await rects();
      const tipped = await evaluate(`(() => { const c = [...document.querySelectorAll('.presenter-room .presenter-state[tabindex]:not([hidden])')].find(c => c.dataset.state === 'blank'); if (!c) return null; c.focus({ focusVisible: true }); return c.dataset.state; })()`);
      if (!tipped) { await press('Tab'); }
      await sleep(400);
      const tip = await evaluate(`(t => t && !t.hidden ? { words: t.textContent, below: t.getBoundingClientRect().top >= document.querySelector('.presenter-room').getBoundingClientRect().bottom, role: t.getAttribute('role') } : null)(document.querySelector('.presenter-state-tip'))`);
      const movedByTip = changes(rest, await rects());
      await press('Escape'); await sleep(400);
      const after = await evaluate(`({ tip: (t => !!t && !t.hidden)(document.querySelector('.presenter-state-tip')), view: !!document.querySelector('.presenter-tools') })`);
      check(tipped && tip && /black/i.test(tip.words) && tip.below && tip.role === 'tooltip' && !movedByTip.length && !after.tip && after.view, 'present 247 S5 683x384: a folded chip does not show its words on focus, the tip moves something, or Esc does not hide it ' + JSON.stringify({ tipped, tip, after, moved: movedByTip.slice(0, 3) }));
      await press('b'); await evaluate(`document.querySelector('.presenter-hold').click(); 1`); await sleep(300);
    } else problems.push('present 247 S4: the presenter view did not open at 683x384');
    await closeAudience(own);
    // S6: the talk past its planned time: "Over by m:ss" in the strip, its box keeps its width as the seconds go
    if (await openPresenter(1366, 768)) {
      await sleep(2000); await pauseButton('Start'); await sleep(600);
      await evaluate(`(real => { Date.now = () => real() + 4 * 3600000; })(Date.now.bind(Date)); 1`); await sleep(1800);
      const over = await evaluate(`(c => c && !c.hidden ? { words: c.querySelector('.presenter-state-word').textContent, time: c.querySelector('.presenter-over-time').textContent, width: Math.round(c.getBoundingClientRect().width) } : null)(document.querySelector('.presenter-room .presenter-state[data-state="over"]'))`);
      await sleep(2100);
      const later = await evaluate(`(c => c && { time: c.querySelector('.presenter-over-time').textContent, width: Math.round(c.getBoundingClientRect().width) })(document.querySelector('.presenter-room .presenter-state[data-state="over"]'))`);
      check(over && over.words === 'Over by' && /^\d+:\d\d$/.test(over.time) && later && later.time !== over.time && later.width === over.width && await insideStrip(), 'present 247 S6: no "Over by m:ss" chip, or its width changes with the seconds ' + JSON.stringify({ over, later }));
      // S1: Ctrl+F finds the agenda card's words with a space between its parts ("See it layouts that move")
      await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers: 2, key: 'f', code: 'KeyF', windowsVirtualKeyCode: 70 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers: 2, key: 'f', code: 'KeyF', windowsVirtualKeyCode: 70 }); await sleep(500);
      await call('Input.insertText', { text: 'see it layouts' }); await sleep(700);
      const found = await evaluate(`[...document.querySelectorAll('.qa-results [role=option]')].map(o => o.textContent.replace(/\\s+/g, ' '))`);
      check(found.length && found.some(line => /Three things to try/.test(line) && /See it layouts that move/.test(line)), 'present 247 S1: Ctrl+F does not find "See it layouts" on the agenda, or runs the card\'s parts together ' + JSON.stringify(found.slice(0, 3)));
      await press('Escape'); await sleep(300);
    } else problems.push('present 247 S6: the presenter view did not open');
    await closeAudience(own);
    // S2: the cover in en, nl and fr at 1366 x 768 and 683 x 384: no line starts with "·"
    const dotsAtLineStart = `(() => { const s = document.querySelector('#stage > section.scene[data-name="title"]'), bad = []; let n = 0; const w = document.createTreeWalker(s.querySelector('.content'), NodeFilter.SHOW_TEXT);
      while (w.nextNode()) { const t = w.currentNode; if (!t.parentElement.getClientRects().length) continue; for (let i = 0; i < t.data.length; i++) { if (t.data[i] !== '·') continue; n++; const r = document.createRange(); r.setStart(t, i); r.setEnd(t, i + 1); const dot = r.getBoundingClientRect();
        const line = t.parentElement.closest('div, p'), all = document.createRange(); all.selectNodeContents(line); const start = Math.min(...[...all.getClientRects()].filter(x => x.width > 0 && Math.abs(x.top - dot.top) < 4).map(x => x.left));
        if (dot.left <= start + 2) bad.push(line.textContent.trim().slice(0, 40)); } } return { n, bad }; })()`;
    for (const query of ['', '?lang=nl', '?lang=fr']) for (const [width, height] of [[1366, 768], [683, 384]]) {
      if (!await openAt(width, height, query)) { problems.push(`present 247 S2: the page did not open ${query} at ${width}x${height}`); continue; }
      await sleep(1500);
      const dots = await evaluate(dotsAtLineStart);
      check(dots.n >= 3 && !dots.bad.length, `present 247 S2 ${query || 'en'} ${width}x${height}: a line of the cover starts with "·" ` + JSON.stringify(dots));
    }
    // S8: 768 x 1024 on a slide with clicks: "After this slide:" is one line
    if (await openPresenter(768, 1024)) {
      await sleep(2000); await press('ArrowRight'); await sleep(1200);
      const after = await evaluate(`(a => a && (r => r.length)(a.getClientRects()))(document.querySelector('.presenter-next-after'))`);
      check(after === 1, 'present 247 S8 768x1024: "After this slide:" breaks over lines ' + after);
    } else problems.push('present 247 S8: the presenter view did not open at 768x1024');
    await closeAudience(own);
    // the bridge coach: a rehearsal that leaves a slide with a "→" line before it is due notes it; Settings › Rehearsals lists it under a colour legend (S9) and every block says its difference to the plan
    const bridge = `(s => { const a = s.querySelector('aside.speaker-notes'); const p = document.createElement('p'); p.textContent = '→ Now the numbers'; a.appendChild(p); })(document.querySelectorAll('#stage > section.scene')[0])`;   // (its planned 0:30: a Next after 2 s leaves the bridge 23 s early)
    if (await openPresenter(1366, 768, '', bridge)) {
      await sleep(2000);
      await evaluate(`document.querySelector('.presenter-rehearse').click(); 1`); await sleep(1500);
      await press('Escape'); await sleep(200);
      await press('ArrowRight'); await sleep(2500); await press('ArrowRight'); await sleep(2500);
      await evaluate(`document.querySelector('.presenter-rehearse').click(); 1`); await sleep(1200);
      const kept = await evaluate(`(list => list && list.length ? list[list.length - 1].slides : null)(JSON.parse(localStorage.getItem('presentation-deck.rehearsals') || 'null'))`);
      const first = kept && kept[await evaluate(`document.querySelectorAll('#stage > section.scene')[0].dataset.name`)];
      check(first && Array.isArray(first.bridges) && first.bridges.length === 1 && first.bridges[0].ms > 15000, 'present 247 bridge coach: leaving the first slide 20 s or more early is not noted with its bridge ' + JSON.stringify(first));
      await press('Escape'); await sleep(300); await press('Escape'); await sleep(800);
      await evaluate(`document.querySelectorAll('.toast, .rehearse-sheet').forEach(t => t.remove()); document.getElementById('btnSettings').click(); 1`); await sleep(1200);
      await evaluate(`document.querySelector('#settingsNav [data-page="talk"]').click(); 1`); await sleep(400);   // (round 253: Settings opens on Quick; the rehearsals are on Talk)
      await evaluate(`(v => v && v.scrollIntoView())(document.getElementById('rehearsalView')); 1`); await sleep(800);
      const view = await evaluate(`(v => ({ legend: [...v.querySelectorAll('.rehearsal-legend > span')].map(s => s.textContent), bridges: [...v.querySelectorAll('.rehearsal-bridges li')].map(li => li.textContent), head: (h => h && h.textContent)(v.querySelector('.rehearsal-bridges-head')), tips: [...v.querySelectorAll('.rehearsal-block:is(.is-ahead, .is-ontime, .is-behind)')].map(b => b.title).slice(0, 2) }))(document.getElementById('rehearsalView'))`);
      check(view.legend.length === 3 && /Shorter/.test(view.legend[0]) && /Within 0:10/.test(view.legend[1]) && /Longer/.test(view.legend[2]) && view.bridges.length === 1 && /“Now the numbers”, \d+:\d\d before it was due/.test(view.bridges[0]) && /^Bridges you left early \(1\)/.test(view.head) && view.tips.length && view.tips.every(tip => /against the plan\)$/.test(tip)),
        'present 247 S9 / bridge coach: the rehearsal report has no colour legend, no bridge list, or a block without its difference ' + JSON.stringify(view));
      await evaluate(`document.getElementById('btnCloseSettings').click(); 1`); await sleep(300);
    } else problems.push('present 247 bridge coach: the presenter view did not open');
    await closeAudience(own);
    await evaluate(`try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} 1`);
    await viewport(1366, 768);
    };
    await part('present247', 12, () => present247(1));   // (the hard rule at five sizes)
    await part('present247b', 3, () => present247(2));   // (S4 to S9 and the bridge coach: a part of its own, so a shard stays well under 10 minutes)

    /** Round 249 slides and presenting, in two halves (`half` 1: the hard rule at five sizes with the phone's thumb bar (S1); 2: S2 to S8 and the phone view's words (S3)). */
    const present249 = async half => {
    const openAt = async (width, height, query = '', touch = false) => {
      await call('Emulation.setDeviceMetricsOverride', { width, height, screenWidth: Math.max(width, 1920), screenHeight: Math.max(height, 1080), deviceScaleFactor: 1, mobile: touch });
      await touchScreen(touch);
      await leavePage(pathToFileURL(page).href + query);
      if (!await waitFor(`document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active') && !document.documentElement.hasAttribute('aria-busy')`, 60000)) return false;
      await sleep(1500); await evaluate(`document.body.focus(); 1`);
      return true;
    };
    const openPresenter = async (width, height) => { if (!await openAt(width, height)) return false; await press('p'); await sleep(1500); return !!await evaluate(`!!document.querySelector('.presenter-tools')`); };
    const rects = () => evaluate(`JSON.stringify([...document.querySelectorAll('.presenter-view *')].filter(e => e.getClientRects().length && !(e.closest('.scene') && !e.matches('.scene')) && !(e.closest('.presenter-room') && !e.matches('.presenter-room')) && !(e.closest('.presenter-time-sub') && !e.matches('.presenter-time-sub')) && !e.closest('.presenter-solo-hint, .presenter-tool-chip, .toast, .presenter-countdown, .presenter-clock, .presenter-time-bar, .presenter-live-frame, .presenter-upnext-tile, .qa-layer, .ink-layer, .presenter-state-tip')).map(e => { const r = e.getBoundingClientRect(); return [e.tagName + '.' + e.className.toString().split(' ')[0], Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)].join(' '); }))`).then(JSON.parse);
    const changes = (a, b) => a.filter(line => !b.includes(line)).map(line => 'GONE ' + line).concat(b.filter(line => !a.includes(line)).map(line => 'NEW ' + line));
    const frame = `JSON.stringify([...document.querySelectorAll('.presenter-room, .presenter-main, .presenter-side > *, .presenter-notes-pane, .presenter-next-words, .presenter-preview-box, .presenter-tools > button, .presenter-next-head .presenter-label, .presenter-phone-nav > *, .presenter-phone-hold')].filter(e => e.getClientRects().length).map(e => (r => e.className.toString().split(' ')[0] + ' ' + [r.x, r.y, r.width, r.height].map(Math.round).join(','))(e.getBoundingClientRect())))`;
    const roomRect = () => evaluate(`(r => [r.x, r.y, r.width, r.height].map(Math.round).join(','))(document.querySelector('.presenter-room').getBoundingClientRect())`);
    const hold = `(b => b.click())([...document.querySelectorAll('.presenter-phone-hold, .presenter-hold')].find(b => b.getClientRects().length)); 1`;
    const pauseButton = word => evaluate(`(b => b.textContent.includes(${JSON.stringify(word)}) && (b.click(), true))(document.querySelector('.presenter-pause'))`);
    const closeAudience = async known => { for (const t of (await send('Target.getTargets')).result.targetInfos) if (t.type === 'page' && !known.has(t.targetId)) await send('Target.closeTarget', { targetId: t.targetId }).catch(() => {}); };
    const own = new Set((await send('Target.getTargets')).result.targetInfos.map(t => t.targetId));
    const reset = async () => { await touchScreen(false); await evaluate(`try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} 1`); await viewport(1366, 768); };
    if (half === 1) {
    // the hard rule: Hold, Release, Start, Black, White, Pause, Resume and Next move or resize nothing, at 1280 x 720, 1920 x 1080, 2560 x 1440, 768 x 1024 and 390 x 844 (the phone's thumb bar with Hold)
    for (const [width, height] of [[1280, 720], [1920, 1080], [2560, 1440], [768, 1024], [390, 844]]) {
      if (!await openPresenter(width, height)) { problems.push(`present 249: the presenter view did not open at ${width}x${height}`); continue; }
      await sleep(3000);
      if (width === 390) {   // S1: with the audience window, Hold and the count lie inside the 64 px bar, the count whole, "Audience" a dot (its word for a screen reader)
        const bar = await evaluate(`(n => { const r = n.getBoundingClientRect(), m = n.querySelector('.presenter-phone-mid').getBoundingClientRect(), c = n.querySelector('.presenter-phone-count'), l = n.querySelector('.presenter-phone-link');
          return { output: n.classList.contains('has-output'), inside: m.top >= r.top - .5 && m.bottom <= r.bottom + .5 && r.bottom <= innerHeight, count: c.scrollWidth <= c.clientWidth + 1 && c.getBoundingClientRect().bottom <= r.bottom + .5, dot: !l.hidden && l.getBoundingClientRect().width <= 12 && /Audience/.test(l.textContent), hold: Math.round(n.querySelector('.presenter-phone-hold').getBoundingClientRect().height) }; })(document.querySelector('.presenter-phone-nav'))`);
        check(bar.output && bar.inside && bar.count && bar.dot && bar.hold >= 40, 'present 249 S1 390x844: the thumb bar\'s middle runs below the bar or the window, the count is cut, or "Audience" takes the room ' + JSON.stringify(bar));
      }
      const rest = await rects(), room = await roomRect();
      const steps = [['Hold', () => evaluate(hold)], ['Release', () => evaluate(hold)], ['Start', () => pauseButton('Start')], ['Black', () => press('b')], ['White', () => press('w')], ['Black off', () => press('w')], ['Pause', () => pauseButton('Pause')], ['Resume', () => pauseButton('Resume')]];
      for (const [name, act] of steps) {
        await act(); await sleep(900);
        const moved = changes(rest, await rects()), now = await roomRect();
        check(!moved.length && now === room, `present 249 hard rule ${width}x${height}: ${name} moved or resized something ` + moved.slice(0, 4).join(' | ') + ' ' + room + ' -> ' + now);
      }
      const first = JSON.parse(await evaluate(frame));
      for (let k = 0; k < 3; k++) {
        await press('ArrowRight'); await sleep(1000);
        const moved = changes(first, JSON.parse(await evaluate(frame)));
        check(!moved.length, `present 249 hard rule ${width}x${height}: Next ${k + 1} moved or resized ` + moved.slice(0, 4).join(' | '));
      }
      // round 251: the Run of show's ahead/behind band (a wide window) stays inside the 24 px strip; three quick Nexts put the talk ahead
      const band = await evaluate(`(t => !t || !t.getClientRects().length ? null : (a => ({ kind: t.classList.contains('is-ahead') ? 'ahead' : t.classList.contains('is-behind') ? 'behind' : '', shown: a.display === 'flex', strip: Math.round(t.parentElement.getBoundingClientRect().height), top: a.top, bottom: a.bottom }))(getComputedStyle(t, '::after')))(document.querySelector('.runshow-track'))`);
      if (width >= 1280) check(band && band.kind === 'ahead' && band.shown && band.strip === 24 && band.top === '0px' && band.bottom === '0px', `present 249 hard rule ${width}x${height}: the ahead band is not drawn inside the 24 px Run of show strip ` + JSON.stringify(band));
      await closeAudience(own);
    }
    await reset();
    return;
    }
    if (half === 3) {
    // round 250: the hard rule at 1280 x 720 also across 9 -> 10 (the count's digits) and along the French slide titles (a two-line cue after a one-line one): Next and the live buttons move nothing
    const steady = frame.replace("'.presenter-room, .presenter-main,", "'.presenter-room, .presenter-main, .presenter-nav, .presenter-nav-count, .presenter-nav-next, .presenter-cue, .presenter-runshow, .presenter-top,");
    for (const query of ['', '?lang=fr']) {
      if (!await openAt(1280, 720, query + '#race')) { problems.push(`present 249 hard rule 9->10 ${query || 'en'}: the page did not open`); continue; }
      await press('p'); await sleep(2500);
      if (!await evaluate(`!!document.querySelector('.presenter-tools')`)) { problems.push(`present 249 hard rule 9->10 ${query || 'en'}: the presenter view did not open`); continue; }
      const first = JSON.parse(await evaluate(steady)), counts = [], lines = new Set();
      for (let k = 0; k < 14; k++) {
        await press('ArrowRight'); await sleep(900);
        const moved = changes(first, JSON.parse(await evaluate(steady)));
        const cue = await evaluate(`(c => { const r = document.createRange(); r.selectNodeContents(c); return { count: document.querySelector('.presenter-nav-count').textContent, lines: Math.min(2, new Set([...r.getClientRects()].filter(x => x.width > 0).map(x => Math.round(x.top))).size) }; })(document.querySelector('.presenter-cue'))`);   // (the lines its words take, one or two and more: the box keeps two either way)
        counts.push(cue.count); lines.add(cue.lines);
        check(!moved.length, `present 249 hard rule 1280x720 ${query || 'en'}: Next to ${cue.count} moved or resized ` + moved.slice(0, 4).join(' | '));
      }
      check(counts.includes('10 / 27') && counts.some(text => /^9 \//.test(text)), `present 249 hard rule 1280x720 ${query || 'en'}: the run did not cross 9 -> 10 ` + counts.join(', '));
      if (query) check(lines.size > 1, 'present 249 hard rule 1280x720 fr: no two-line cue after a one-line one on the way (the check proves nothing) ' + [...lines].join(','));
      const rest = await rects(), room = await roomRect();
      const tool = name => evaluate(`document.querySelector('.presenter-${name}').click(); 1`);   // (the buttons: a key would change the closed key list's "last key" box, which is no part of the view on show)
      for (const [name, act] of [['Hold', () => evaluate(hold)], ['Release', () => evaluate(hold)], ['Start', () => pauseButton('Start')], ['Black', () => tool('black')], ['White', () => tool('white')], ['White off', () => tool('white')], ['Pause', () => pauseButton('Pause')], ['Resume', () => pauseButton('Resume')]]) {
        await act(); await sleep(900);
        const moved = changes(rest, await rects()), now = await roomRect();
        check(!moved.length && now === room, `present 249 hard rule 1280x720 ${query || 'en'} on slide 10+: ${name} moved or resized something ` + moved.slice(0, 4).join(' | ') + ' ' + room + ' -> ' + now);
      }
      // round 251: the ahead/behind band of the Run of show: Next twice (ahead, teal, "+m:ss") and Back four times (behind, amber, "−m:ss") move nothing, the strip stays 24 px high, the band says nothing to a screen reader
      const band = `(t => { const a = getComputedStyle(t, '::after'), s = t.parentElement; return { kind: t.classList.contains('is-ahead') ? 'ahead' : t.classList.contains('is-behind') ? 'behind' : '', shown: a.display === 'flex', label: t.getAttribute('data-gap') || '', strip: Math.round(s.getBoundingClientRect().height),
        inside: (r => (b => r.left >= b.left - 1 && r.right <= b.right + 1)(s.getBoundingClientRect()))(t.getBoundingClientRect()), from: +s.style.getPropertyValue('--gap-from'), to: +s.style.getPropertyValue('--gap-to'), now: +s.style.getPropertyValue('--now'), plan: +s.style.getPropertyValue('--plan') }; })(document.querySelector('.runshow-track'))`;
      const bandRest = JSON.parse(await evaluate(steady));
      await waitFor(`(t => +t[0] * 60 + +t[1] >= 31)(document.querySelector('.presenter-timer').textContent.split(':'))`, 40000);   // (round 307: "ahead" is said, on the pace line and the band alike, only after the first 30 s)
      // (the behind label after "End of talk": see r307a P5)
      for (const [key, kind, sign] of [['ArrowRight', 'ahead', 'ahead'], ['ArrowLeft', 'behind', 'behind']]) {
        const trail = [];
        for (let k = 0; k < 16; k++) { await press(key); await sleep(1100); const now = await evaluate(band); trail.push(await evaluate(`document.querySelector('.presenter-nav-count').textContent`) + ' ' + now.now + '/' + now.plan); if (now.kind === kind && (now.label || kind === 'behind')) break; }   // (a slide with clicks takes more than one press; behind: back past the slide the timer started on)
        const seen = await evaluate(band), moved = changes(bandRest, JSON.parse(await evaluate(steady))), pace = await evaluate(`document.querySelector('.presenter-pace b').textContent`);   // (round 307: the band's words are the pace line's, and only while it says the same: going back keeps the plan at the furthest slide, so behind the needles is no "behind" there)
        check(seen.kind === kind && seen.shown && (new RegExp(sign + '$').test(pace) ? seen.label === pace && new RegExp('^\u2248 \\d+(\\.5)? (s|min) ' + sign + '$').test(seen.label) : kind === 'behind' && seen.label === '') && seen.strip === 24 && Math.abs(seen.from - Math.min(seen.now, seen.plan)) < .002 && Math.abs(seen.to - Math.max(seen.now, seen.plan)) < .002 && !moved.length,
          `present 249 hard rule 1280x720 ${query || 'en'}: the ${kind} band is wrong, the strip changed height, or it moved something ` + JSON.stringify(seen) + ' ' + trail.join(', ') + ' ' + moved.slice(0, 3).join(' | '));
      }
      await closeAudience(own);
    }
    await reset();
    return;
    }
    // S2: 768 x 1024 with a mouse: the Chapters and Texts edge tabs lie beside the notes, never over A+ or the scrollbar
    if (await openPresenter(768, 1024)) {
      await sleep(2000);
      const over = await evaluate(`(() => { const box = e => e.getBoundingClientRect(), hit = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
        const tabs = [...document.querySelectorAll('.presenter-drawer-tab')].filter(t => t.getClientRects().length).map(box), parts = [document.querySelector('.presenter-notes-pane'), ...document.querySelectorAll('.presenter-notes-label button')].filter(e => e.getClientRects().length).map(box);
        return { tabs: tabs.length, overlaps: tabs.flatMap(t => parts.filter(p => hit(t, p)).map(p => Math.round(p.left) + ',' + Math.round(p.top))) }; })()`);
      check(over.tabs === 2 && !over.overlaps.length, 'present 249 S2 768x1024: an edge tab lies over the notes ' + JSON.stringify(over));
    } else problems.push('present 249 S2: the presenter view did not open at 768x1024');
    await closeAudience(own);
    // S4, S5: 2560 x 1440: Exit as large as the buttons beside it; a tool's name about 0.7 of its icon
    if (await openPresenter(2560, 1440)) {
      await sleep(2000);
      const big = await evaluate(`({ exit: Math.round(document.querySelector('.presenter-head > button.close-x').getBoundingClientRect().height), next: Math.round(document.querySelector('.presenter-head > .presenter-nav-fullscreen, .presenter-head > button:not(.close-x)').getBoundingClientRect().height),
        ratios: [...document.querySelectorAll('.presenter-tools > button')].filter(b => b.getClientRects().length && b.querySelector('.presenter-tool-label') && b.querySelector('.ic')).map(b => +(parseFloat(getComputedStyle(b.querySelector('.presenter-tool-label')).fontSize) / b.querySelector('.ic').getBoundingClientRect().width).toFixed(2)) })`);
      check(big.exit >= big.next - 1 && big.exit > 34 && big.ratios.length && big.ratios.every(r => r >= .6 && r <= .76), 'present 249 S4/S5 2560x1440: Exit stays small, or the tools\' names are not about 0.7 of their icons ' + JSON.stringify(big));
    } else problems.push('present 249 S4: the presenter view did not open at 2560x1440');
    await closeAudience(own);
    // S8: the pace line's "·" has 4.5:1 against the view (it is not faded)
    if (await openPresenter(1366, 768)) {
      await sleep(1500); await pauseButton('Start'); await sleep(600); await press('ArrowRight'); await sleep(1500);
      const dot = await evaluate(`(() => { const lum = c => { const [r, g, b] = c.match(/[\\d.]+/g).map(Number).slice(0, 3).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
        const s = [...document.querySelectorAll('.presenter-pace span')].find(e => e.textContent.includes('·') && e.getClientRects().length); if (!s) return null; let o = 1; for (let e = s; e; e = e.parentElement) o *= +getComputedStyle(e).opacity;
        const a = lum(getComputedStyle(s).color), b = lum(getComputedStyle(document.querySelector('.deck')).backgroundColor); return { opacity: o, ratio: +((Math.max(a, b) + .05) / (Math.min(a, b) + .05)).toFixed(2) }; })()`);
      check(dot && dot.opacity === 1 && dot.ratio >= 4.5, 'present 249 S8: the pace line\'s dot is faded or under 4.5:1 ' + JSON.stringify(dot));
    } else problems.push('present 249 S8: the presenter view did not open');
    await closeAudience(own);
    // S6: the cover in en, nl and fr: no line starts or ends with "·"
    const dotsAtEdges = `(() => { const s = document.querySelector('#stage > section.scene[data-name="title"]'), bad = []; let n = 0; const w = document.createTreeWalker(s.querySelector('.content'), NodeFilter.SHOW_TEXT);
      while (w.nextNode()) { const t = w.currentNode; if (!t.parentElement.getClientRects().length) continue; for (let i = 0; i < t.data.length; i++) { if (t.data[i] !== '·') continue; n++; const r = document.createRange(); r.setStart(t, i); r.setEnd(t, i + 1); const dot = r.getBoundingClientRect();
        const line = t.parentElement.closest('div, p'), all = document.createRange(); all.selectNodeContents(line); const rs = [...all.getClientRects()].filter(x => x.width > 0 && Math.abs(x.top - dot.top) < 4);
        if (dot.left <= Math.min(...rs.map(x => x.left)) + 2 || dot.right >= Math.max(...rs.map(x => x.right)) - 2) bad.push(line.textContent.trim().slice(0, 40)); } } return { n, bad }; })()`;
    for (const query of ['', '?lang=nl', '?lang=fr']) {
      if (!await openAt(1366, 768, query)) { problems.push(`present 249 S6: the page did not open ${query}`); continue; }
      await sleep(1500);
      const dots = await evaluate(dotsAtEdges);
      check(dots.n >= 3 && !dots.bad.length, `present 249 S6 ${query || 'en'}: a line of the cover starts or ends with "·" ` + JSON.stringify(dots));
    }
    // S7: 1280 x 720 with a mouse: the slim bar of slide marks is one target 24 px high and more; a click on a mark goes to its slide
    if (await openAt(1280, 720)) {
      await evaluate(`document.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: 640, clientY: 600 })); 1`); await sleep(600);
      const bar = await evaluate(`(() => { const b = document.querySelector('.controls .chapter-bar'), s = [...b.querySelectorAll('button')][4].getBoundingClientRect(), x = s.left + s.width / 2, y = s.top + s.height / 2;
        const at = dy => { const e = document.elementFromPoint(x, y + dy); return !!e && (e === b || b.contains(e)); }; const r = b.getBoundingClientRect(), after = getComputedStyle(b, '::after'); return { x, y, up: at(-11), down: at(Math.min(11, innerHeight - 1 - y)), mid: at(0), target: Math.round(r.height - parseFloat(after.top) - parseFloat(after.bottom)) }; })()`);   // (round 292: the bar lies at the window's bottom edge: below it, the window's last row)
      if (bar.mid) { await mouse('mouseMoved', bar.x, bar.y - 10, { button: 'none' }); await mouse('mousePressed', bar.x, bar.y - 10); await mouse('mouseReleased', bar.x, bar.y - 10); await sleep(1200); }
      const index = await evaluate(`[...document.querySelectorAll('#stage > section.scene')].findIndex(s => s.classList.contains('is-active'))`);
      check(bar.up && bar.down && bar.mid && bar.target >= 24 && index === 4, 'present 249 S7 1280x720: the slide marks\' bar is not a 24 px target, or a click 10 px above a mark does not go to its slide ' + JSON.stringify({ bar, index }));
    } else problems.push('present 249 S7: the page did not open at 1280x720');
    // S3: a phone held upright (390 x 844, a finger): the phone view shows the words of the click on show, in 16 px and more; the cover says Swipe, never a key
    //     (round 253: the cover's "In this talk" label is a small eyebrow of the interface, like "Up next", not the slide's words; its chapter rows are counted)
    if (await openAt(390, 844, '', true)) {
      await sleep(1500);
      const words = () => evaluate(`(b => b ? { on: document.getElementById('deck').classList.contains('is-phone-view'), text: b.innerText.replace(/\\s+/g, ' '), small: [...b.querySelectorAll('h2:not(.phone-chapters-title), p:not(.phone-next, .phone-eyebrow, .phone-upcoming-title), li')].filter(e => e.getClientRects().length && parseFloat(getComputedStyle(e).fontSize) < 16).length,
        keys: [...document.querySelectorAll('#stage > section.scene.is-active .on-keys')].some(e => e.getClientRects().length) } : null)(document.querySelector('.phone-text'))`);
      const cover = await words();
      await evaluate(`location.hash = '#three-in-one'; 1`); await sleep(1500);
      const before = await words(); await press('ArrowRight'); await sleep(1200); const after = await words();
      check(cover && cover.on && /Swipe/.test(cover.text) && !/Press|E to edit/.test(cover.text) && !cover.keys && !cover.small && before && after && !after.small && after.text.length > before.text.length && /Notes/.test(after.text) && !/Notes/.test(before.text),
        'present 249 S3 390x844: the phone view does not give the click\'s words in 16 px and more, or the cover names a key ' + JSON.stringify({ cover, before: before && before.text.slice(0, 80), after: after && after.text.slice(0, 80) }));
    } else problems.push('present 249 S3: the page did not open at 390x844');
    await reset();
    };
    await part('present249', 14, () => present249(1));   // (the hard rule at five sizes, the phone's thumb bar)
    await part('present249b', 4, () => present249(2));   // (S2 to S8 and the phone view's words)
    await part('present249c', 11, () => present249(3));   // (round 250: the hard rule across 9 -> 10 and the French titles at 1280 x 720)

    /** Round 250 slides and presenting: the translated default title (S3), one wording on the last slide (S4), Coming up keeps its room (S6), the rehearsal message under the strip (S7),
        a phone's side column without scrolling (S9), the Run of show strip (press, leave out, put back; hidden at 768 and 390). */
    await part('present250', 9, async () => {
      const openAt = async (width, height, query = '', touch = false) => {
        await call('Emulation.setDeviceMetricsOverride', { width, height, screenWidth: Math.max(width, 1920), screenHeight: Math.max(height, 1080), deviceScaleFactor: 1, mobile: touch });
        await touchScreen(touch);
        await leavePage(pathToFileURL(page).href + query);
        if (!await waitFor(`document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active') && !document.documentElement.hasAttribute('aria-busy')`, 60000)) return false;
        await sleep(1500); await evaluate(`document.body.focus(); 1`);
        return true;
      };
      const presenterAt = async (width, height, query = '', touch = false) => { if (!await openAt(width, height, query, touch)) return false; await press('p'); await sleep(2000); return !!await evaluate(`!!document.querySelector('.presenter-tools')`); };
      const closeOthers = async () => { for (const t of (await send('Target.getTargets')).result.targetInfos) if (t.type === 'page' && !own.has(t.targetId)) await send('Target.closeTarget', { targetId: t.targetId }).catch(() => {}); };
      const own = new Set((await send('Target.getTargets')).result.targetInfos.map(t => t.targetId));
      const box = selector => `(e => e && e.getClientRects().length ? (r => [r.left, r.top, r.width, r.height].map(Math.round).join(','))(e.getBoundingClientRect()) : '')(document.querySelector(${JSON.stringify(selector)}))`;
      // S3: Dutch and French: the tab says the talk's first heading, never the translated default "Presentatie" or "Présentation"
      for (const query of ['?lang=nl', '?lang=fr']) {
        if (!await openAt(1366, 768, query)) { problems.push('present 250 S3: the page did not open ' + query); continue; }
        const title = await evaluate(`document.title`);
        check(title && !/^Pr[eé]sentati/.test(title), `present 250 S3 ${query}: the tab shows the translated default title ` + JSON.stringify(title));
      }
      // S4: the last slide at 1280 x 720: the chip, the Next button's name and the picture all say Show all slides (round 303: the picture is an "End of the talk" card that says so)
      if (await presenterAt(1280, 720, '#thanks')) {
        await sleep(800);
        const last = await evaluate(`({ chip: document.querySelector('.presenter-clicks-count').textContent, chipShown: !document.querySelector('.presenter-clicks').hidden, next: document.querySelector('.presenter-nav-next').getAttribute('aria-label'),
          tip: document.querySelector('.presenter-nav-next').title, cue: document.querySelector('.presenter-cue').textContent, card: (g => g ? g.textContent : '')(document.querySelector('.presenter-preview-all')),
          gridName: (g => g && g.getAttribute('aria-label'))(document.querySelector('.presenter-preview-all')), fits: (c => c.scrollWidth <= c.clientWidth + 1)(document.querySelector('.presenter-clicks')) })`);
        check(last.chipShown && last.chip === 'Show all slides' && last.next === 'Next: show all slides' && last.tip === 'Show all slides' && !/zoom/i.test(last.cue) && /^End of the talk/.test(last.card) && /all 27 slides, for questions/.test(last.card) && last.gridName === 'Show all slides' && last.fits,
          'present 250 S4 1280x720: the last slide does not say Show all slides everywhere ' + JSON.stringify(last));
        await press('ArrowLeft'); await sleep(900);
        check(await evaluate(`document.querySelector('.presenter-nav-next').getAttribute('aria-label')`) === 'Next', 'present 250 S4: back on the slide before, Next is not called Next again');
      } else problems.push('present 250 S4: the presenter view did not open at 1280x720');
      await closeOthers();
      // S6: 768 x 1024 with a mouse: Next onto the last slide keeps Coming up's room: Hold and the time card stay where they were
      if (await presenterAt(768, 1024, '#next')) {
        await sleep(800);
        const where = () => evaluate(`[${box('.presenter-hold')}, ${box('.presenter-top')}, ${box('.presenter-controls')}].join(' | ')`);
        const before = await where(); await press('ArrowRight'); await sleep(1200);
        const index = await evaluate(`[...document.querySelectorAll('#stage > section.scene')].findIndex(s => s.classList.contains('is-active'))`);
        const after = await where();
        check(index === 26 && before === after, 'present 250 S6 768x1024: Next onto the last slide moved Hold, the time card or the tools ' + JSON.stringify({ index, before, after }));
      } else problems.push('present 250 S6: the presenter view did not open at 768x1024');
      await closeOthers();
      // S7: 1280 x 720: the "Rehearsal started" message lies under the status strip, never over its Rehearsing / Stop chip
      if (await presenterAt(1280, 720)) {
        await evaluate(`document.querySelector('.presenter-rehearse').click(); 1`); await sleep(900);
        // (round 307: the note is the Rehearsing chip's own words, not a toast: it stays inside the status strip and covers no other chip, the notes or the slide)
        const over = await evaluate(`(() => { const room = document.querySelector('.presenter-room').getBoundingClientRect(), chips = [...document.querySelectorAll('.presenter-room .presenter-state:not([hidden])')].filter(e => e.getClientRects().length), mine = chips.find(c => c.dataset.state === 'rehearse');
          if (!mine) return null; const a = mine.getBoundingClientRect(), hit = b => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top, other = s => (e => e ? hit(e.getBoundingClientRect()) : false)(document.querySelector(s));
          return { text: mine.textContent.slice(0, 30), toasts: [...document.querySelectorAll('.toast')].filter(e => e.getClientRects().length && /Rehearsal started/.test(e.textContent)).length, chips: chips.length, over: chips.filter(c => c !== mine && hit(c.getBoundingClientRect())).length, inside: a.top >= room.top - 1 && a.bottom <= room.bottom + 1 && a.left >= room.left - 1 && a.right <= room.right + 1, notes: other('.presenter-notes-pane'), slide: other('.presenter-main') }; })()`);
        check(over && /Rehearsal started/.test(over.text) && !over.toasts && over.chips > 0 && !over.over && over.inside && !over.notes && !over.slide, 'present 250 S7 1280x720: the rehearsal note covers the status strip, the notes or the slide, or is a toast again ' + JSON.stringify(over));
        await evaluate(`document.querySelector('.presenter-rehearse').click(); 1`); await sleep(800);
        await evaluate(`(b => b && b.click())([...document.querySelectorAll('.rehearsal-sheet button')].pop()); 1`); await sleep(300);
      } else problems.push('present 250 S7: the presenter view did not open at 1280x720');
      await closeOthers();
      // S9: a phone upright (390 x 844, a finger): the side column needs no scrolling, and the speaker box is one line, also on the last slide
      if (await presenterAt(390, 844, '', true)) {
        const side = () => evaluate(`(s => ({ extra: s.scrollHeight - s.clientHeight, lines: [...document.querySelectorAll('.presenter-speaker > div')].filter(e => e.getClientRects().length).map(e => e.textContent.trim()) }))(document.querySelector('.presenter-side'))`);
        const first = await side();
        await evaluate(`location.hash = '#thanks'; 1`); await sleep(1500);
        const end = await side();
        check(first.extra <= 0 && end.extra <= 0 && end.lines.length === 1 && end.lines.every(Boolean), 'present 250 S9 390x844: the side column scrolls, or the speaker box shows an empty line ' + JSON.stringify({ first, end }));
      } else problems.push('present 250 S9: the presenter view did not open at 390x844');
      await touchScreen(false);
      await closeOthers();
      // Run of show at 1280 x 720: one segment per chapter in one 24 px strip (each a 24 px target, its bar drawn inside) above the status strip and the slide; a press goes to the chapter; a hatched chapter ahead asks first, leaves it out and puts it back
      if (await presenterAt(1280, 720)) {
        const strip = await evaluate(`(s => { const r = s.getBoundingClientRect(), room = document.querySelector('.presenter-room').getBoundingClientRect(), slide = document.querySelector('.presenter-main').getBoundingClientRect(), segs = [...s.querySelectorAll('.runshow-seg')];
          return { h: Math.round(r.height), above: r.bottom <= room.top + .5 && r.bottom <= slide.top, left: Math.round(r.left - slide.left), width: Math.round(r.width - slide.width), segs: segs.length, hatched: segs.filter(e => e.classList.contains('is-optional')).length,
            names: segs.map(e => e.getAttribute('aria-label') || '').filter(n => !/\\d:\\d\\d/.test(n)), tabs: segs.filter(e => e.tabIndex === 0).length, role: s.getAttribute('role'), label: s.getAttribute('aria-label'),
            targets: segs.map(e => Math.round(e.getBoundingClientRect().height)).filter(h => h < 24).length, barsInside: segs.every(e => (b => parseFloat(b.top) >= 0 && parseFloat(b.top) + parseFloat(b.height) <= e.getBoundingClientRect().height)(getComputedStyle(e, '::before'))) }; })(document.querySelector('.presenter-runshow'))`);
        check(strip.h === 24 && !strip.targets && strip.barsInside && strip.above && strip.left === 0 && strip.width === 0 && strip.segs >= 5 && strip.hatched === 2 && !strip.names.length && strip.tabs === 1 && strip.role === 'group' && /Run of show/.test(strip.label), 'present 250 run of show 1280x720: the strip is not one 24 px row of chapters (24 px targets, the bars inside) above the slide ' + JSON.stringify(strip));
        const segAt = at => `document.querySelectorAll('.runshow-seg')[${at}]`;
        const plainAt = await evaluate(`[...document.querySelectorAll('.runshow-seg')].findIndex((e, k) => k > 0 && !e.classList.contains('is-optional'))`);
        await click(segAt(plainAt)); await sleep(1200);
        const went = await evaluate(`({ current: [...document.querySelectorAll('.runshow-seg')].findIndex(e => e.classList.contains('is-current')), ask: !document.querySelector('.runshow-ask').hidden, count: document.querySelector('.presenter-nav-count').textContent })`);
        check(went.current === plainAt && !went.ask, 'present 250 run of show: a press on a chapter does not go to it ' + JSON.stringify({ plainAt, went }));
        await evaluate(`location.hash = '#title'; 1`); await sleep(1200);
        await evaluate(`${segAt(plainAt)}.focus(); 1`);
        for (const type of ['keyDown', 'keyUp']) await call('Input.dispatchKeyEvent', { type, key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, ...(type === 'keyDown' ? { text: '\r' } : {}) });   // (a real Enter, with its character: it presses the focused button)
        await sleep(1200);
        const keyed = await evaluate(`document.querySelector('.presenter-nav-count').textContent`);
        check(keyed === went.count, 'present 250 run of show: Enter on a chapter does not go to its first slide (or goes on with Next as well) ' + JSON.stringify({ keyed, mouse: went.count }));
        await evaluate(`location.hash = '#title'; 1`); await sleep(1200);
        const hatchedAt = await evaluate(`[...document.querySelectorAll('.runshow-seg')].findIndex(e => e.classList.contains('is-optional'))`), left = `(t => { const m = /(\\d+):(\\d\\d)/.exec(t); return m ? +m[1] * 60 + +m[2] : -1; })(document.querySelector('.presenter-countdown').textContent)`, total = await evaluate(left);
        await click(segAt(hatchedAt)); await sleep(600);
        const ask = await evaluate(`(b => ({ open: !b.hidden, words: [...b.querySelectorAll('button')].map(x => x.textContent), focused: b.contains(document.activeElement), inside: (r => r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight)(b.getBoundingClientRect()) }))(document.querySelector('.runshow-ask'))`);
        check(ask.open && /^Leave out \(saves \d+:\d\d\)$/.test(ask.words[0]) && ask.words.includes('Go there') && ask.focused && ask.inside, 'present 250 run of show: a press on a hatched chapter does not ask first ' + JSON.stringify(ask));
        await evaluate(`document.activeElement.click(); 1`); await sleep(1200);
        const out = await evaluate(`({ out: document.querySelectorAll('.runshow-seg')[${hatchedAt}].classList.contains('is-out'), count: ${left}, h: Math.round(document.querySelector('.presenter-runshow').getBoundingClientRect().height) })`);
        check(out.out && total - out.count >= 100 && out.h === 24, 'present 250 run of show: Leave out did not leave the chapter out for this run ' + JSON.stringify({ total, out }));
        await click(segAt(hatchedAt)); await sleep(600);
        const back = await evaluate(`[...document.querySelectorAll('.runshow-ask button')].map(x => x.textContent)`);
        await evaluate(`document.activeElement.click(); 1`); await sleep(1200);
        const restored = await evaluate(`({ out: document.querySelectorAll('.runshow-seg')[${hatchedAt}].classList.contains('is-out'), count: ${left} })`);
        check(back[0] === 'Put back' && !restored.out && restored.count - out.count >= 100, 'present 250 run of show: Put back did not bring the chapter back ' + JSON.stringify({ back, restored, total }));
        await click(segAt(hatchedAt)); await sleep(500); await press('Escape'); await sleep(400);
        check(await evaluate(`document.querySelector('.runshow-ask').hidden && document.activeElement === document.querySelectorAll('.runshow-seg')[${hatchedAt}]`), 'present 250 run of show: Esc does not close the question and give the keyboard back to its chapter');
      } else problems.push('present 250 run of show: the presenter view did not open at 1280x720');
      await closeOthers();
      // Run of show in the slides' colours with a light theme: every speaker colour keeps 3:1 on the background behind the strip
      if (await openAt(1280, 720)) {
        await evaluate(`localStorage.setItem('presentation-deck.theme', JSON.stringify('Light')); localStorage.setItem('presentation-deck.presenterLook', 'true'); 1`);
        await call('Page.navigate', { url: pathToFileURL(page).href });
        if (await waitFor(PAGE_STARTED, 60000)) { await sleep(1500); await evaluate(`document.body.focus(); 1`); await press('p'); await sleep(2000); }
        const look = await evaluate(`(() => { const strip = document.querySelector('.presenter-runshow'); if (!strip || !strip.getClientRects().length) return null;
          const ctx = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
          const rgb = c => { ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = '#000'; ctx.fillStyle = c; ctx.fillRect(0, 0, 1, 1); return [...ctx.getImageData(0, 0, 1, 1).data]; };
          const lum = ([r, g, b]) => [r, g, b].map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((sum, v, k) => sum + v * [.2126, .7152, .0722][k], 0);
          let back = strip; while (back && rgb(getComputedStyle(back).backgroundColor)[3] < 255) back = back.parentElement;
          const ground = rgb(back ? getComputedStyle(back).backgroundColor : '#fff'), lg = lum(ground);
          const ratios = [0, 1, 2, 3, 4, 5].map(k => { const probe = document.createElement('i'); probe.style.backgroundColor = 'var(--runshow-speaker-' + k + ')'; strip.appendChild(probe); const c = rgb(getComputedStyle(probe).backgroundColor); probe.remove(); const l = lum(c); return Math.round((Math.max(l, lg) + .05) / (Math.min(l, lg) + .05) * 100) / 100; });
          return { match: document.getElementById('deck').dataset.presenterLook, light: lg > .5, ratios }; })()`);
        check(look && look.match === 'match' && look.light && look.ratios.every(r => r >= 3), 'present 250 run of show: in the slides\' colours with the Light theme a speaker colour is under 3:1 ' + JSON.stringify(look));
        await evaluate(`try { localStorage.clear(); } catch (e) {} 1`);
      } else problems.push('present 250 run of show: the page did not open for the slides\' colours');
      await closeOthers();
      for (const [width, height, touch] of [[768, 1024, false], [390, 844, true]]) {
        if (!await presenterAt(width, height, '', touch)) { problems.push(`present 250 run of show: the presenter view did not open at ${width}x${height}`); continue; }
        check(await evaluate(`!document.querySelector('.presenter-runshow').getClientRects().length`), `present 250 run of show ${width}x${height}: the strip shows in a narrow window`);
        await closeOthers();
      }
      await touchScreen(false);
      await evaluate(`try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} 1`);
      await viewport(1366, 768);
    });

    /** Round 251 slides and presenting: Next after the talk ended (S1) and the one wording on the last Next (S5), the cue sheet's notes column (S2), the Run of show's past and left-out
        chapters at 3:1 (S3, both looks), the no-audience hint over Set up (S4), Coming up's two-line captions at 1280 x 720 (S6), and the ahead/behind band without motion when less motion is asked. */
    await part('present251', 10, async () => {
      const openAt = async (width, height, query = '', screen = null) => {
        await call('Emulation.setDeviceMetricsOverride', { width, height, screenWidth: screen ? screen[0] : Math.max(width, 1920), screenHeight: screen ? screen[1] : Math.max(height, 1080), deviceScaleFactor: 1, mobile: false });
        await touchScreen(false);
        await leavePage(pathToFileURL(page).href + query);
        if (!await waitFor(`document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active') && !document.documentElement.hasAttribute('aria-busy')`, 60000)) return false;
        await sleep(1500); await evaluate(`document.body.focus(); 1`);
        return true;
      };
      const presenterAt = async (width, height, query = '', screen = null) => { if (!await openAt(width, height, query, screen)) return false; await press('p'); await sleep(2000); return !!await evaluate(`!!document.querySelector('.presenter-tools')`); };
      const own = new Set((await send('Target.getTargets')).result.targetInfos.map(t => t.targetId));
      const closeOthers = async () => { for (const t of (await send('Target.getTargets')).result.targetInfos) if (t.type === 'page' && !own.has(t.targetId)) await send('Target.closeTarget', { targetId: t.targetId }).catch(() => {}); };
      // a colour's contrast against the first solid background behind `element` (colour-mix and color() values read through a canvas)
      const CONTRAST = `const ctx = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
        const rgb = c => { ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = '#000'; ctx.fillStyle = c; ctx.fillRect(0, 0, 1, 1); return [...ctx.getImageData(0, 0, 1, 1).data]; };
        const lum = ([r, g, b]) => [r, g, b].map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((sum, v, k) => sum + v * [.2126, .7152, .0722][k], 0);
        const ground = element => { let back = element; while (back && rgb(getComputedStyle(back).backgroundColor)[3] < 255) back = back.parentElement; return lum(rgb(back ? getComputedStyle(back).backgroundColor : '#fff')); };
        const ratio = (colour, element) => { const a = lum(rgb(colour)), b = ground(element); return Math.round((Math.max(a, b) + .05) / (Math.min(a, b) + .05) * 100) / 100; };`;
      // S5 and S1: the last slide's Next is named "Next: show all slides" with the tip "Show all slides"; after the talk ended it is muted, the same size, "Next (talk ended): Esc goes back to the last slide" (the name holds the visible word, WCAG 2.5.3)
      if (await presenterAt(1280, 720, '#thanks')) {
        await sleep(800);
        const next = () => evaluate(`(b => ({ box: (r => [r.x, r.y, r.width, r.height].map(Math.round).join(','))(b.getBoundingClientRect()), disabled: b.getAttribute('aria-disabled'), name: b.getAttribute('aria-label'), tip: b.title,
          bg: getComputedStyle(b).backgroundColor, chipTip: document.querySelector('.presenter-clicks').title }))(document.querySelector('.presenter-nav-next'))`);
        const last = await next();
        check(last.name === 'Next: show all slides' && last.tip === 'Show all slides' && !last.chipTip && last.disabled === null, 'present 251 S5: the last Next does not show one wording, Show all slides ' + JSON.stringify(last));
        await press('ArrowRight'); await sleep(1800);
        const ended = await next();
        check(ended.disabled === 'true' && ended.name === 'Next (talk ended): Esc goes back to the last slide' && ended.tip === ended.name && ended.box === last.box && ended.bg !== last.bg,
          'present 251 S1: after the talk ended Next is not muted, named for Esc, or changed size ' + JSON.stringify({ last, ended }));
        await press('Escape'); await sleep(1500);
        const back = await next();
        check(back.disabled === null && back.name === 'Next: show all slides' && back.box === last.box, 'present 251 S1: back on the last slide Next is not Next again ' + JSON.stringify(back));
        // S2: the cue sheet's columns on an A4 page with pictures: the notes get 74 mm and more
        const notes = await evaluate(`(() => { const sheet = document.createElement('section'); sheet.className = 'cue-sheet'; sheet.style.cssText = 'position:absolute;left:0;top:0;width:190mm;visibility:hidden';
          sheet.innerHTML = '<table class="cue-table"><colgroup>' + ['cue-number', 'cue-thumb-cell', 'cue-title', 'cue-clicks', 'cue-notes', 'cue-time'].map(n => '<col class="' + n + '-col">').join('') + '</colgroup><tbody><tr>' + '<td>x</td>'.repeat(6) + '</tr></tbody></table>';
          document.querySelector('.presenter-view').appendChild(sheet); const mm = Math.round(sheet.querySelectorAll('td')[4].getBoundingClientRect().width * 25.4 / 96); sheet.remove(); return mm; })()`);
        check(notes >= 74, 'present 251 S2: the cue sheet\'s notes column is narrower than 74 mm ' + notes);
      } else problems.push('present 251 S1: the presenter view did not open at 1280x720');
      await closeOthers();
      // S3: past chapters and a chapter left out keep 3:1 on the view's background, without opacity, in the presenter's own colours and in the slides' colours with the Light theme
      for (const look of ['own', 'match']) {
        if (!await openAt(1280, 720)) { problems.push('present 251 S3: the page did not open'); continue; }
        if (look === 'match') {
          await evaluate(`localStorage.setItem('presentation-deck.theme', JSON.stringify('Light')); localStorage.setItem('presentation-deck.presenterLook', 'true'); 1`);
          await call('Page.navigate', { url: pathToFileURL(page).href });
          if (!await waitFor(PAGE_STARTED, 60000)) { problems.push('present 251 S3: the page did not reopen'); continue; }
          await sleep(1500); await evaluate(`document.body.focus(); 1`);
        }
        await press('p'); await sleep(2000);
        const hatchedAt = await evaluate(`[...document.querySelectorAll('.runshow-seg')].findIndex(e => e.classList.contains('is-optional'))`);
        await click(`document.querySelectorAll('.runshow-seg')[${hatchedAt}]`); await sleep(600);
        await evaluate(`(b => b && b.click())(document.querySelector('.runshow-ask button[data-do="out"]')); 1`); await sleep(1200);
        await evaluate(`location.hash = '#thanks'; 1`); await sleep(1800);
        const seen = await evaluate(`(() => { ${CONTRAST}
          const segs = [...document.querySelectorAll('.runshow-seg')], strip = document.querySelector('.presenter-runshow'), out = segs.find(e => e.classList.contains('is-out')), past = segs.filter(e => e.classList.contains('is-past') && !e.classList.contains('is-out'));
          const before = e => getComputedStyle(e, '::before');
          return { look: document.getElementById('deck').dataset.presenterLook || 'own', past: past.map(e => ratio(before(e).backgroundColor, strip)), pastOpacity: past.map(e => before(e).opacity), out: out ? ratio(before(out).borderTopColor, strip) : 0, outOpacity: out ? before(out).opacity : '', outDashed: out ? before(out).borderTopStyle : '' }; })()`);
        check(seen.past.length >= 3 && seen.past.every(r => r >= 3) && seen.pastOpacity.every(o => o === '1') && seen.out >= 3 && seen.outOpacity === '1' && seen.outDashed === 'dashed',
          `present 251 S3 ${look}: a past or left-out chapter of the Run of show is under 3:1 or faded with opacity ` + JSON.stringify(seen));
        await evaluate(`try { localStorage.clear(); } catch (e) {} 1`);
        await closeOthers();
      }
      // S4: the no-audience hint (a small screen with a mouse) makes the Set up box under it inert; the box takes the keyboard again when the hint goes
      if (await presenterAt(1000, 700, '', [600, 800])) {
        await sleep(600);
        const hint = await evaluate(`(h => h ? { inSlot: h.parentElement.classList.contains('presenter-setup-slot'), setupInert: (s => s ? s.inert : null)(h.parentElement.querySelector(':scope > .presenter-setup')), focusInSetup: !!document.activeElement.closest('.presenter-setup') } : null)(document.querySelector('.presenter-solo-hint'))`);
        check(hint && (!hint.inSlot || hint.setupInert === true) && !hint.focusInSetup, 'present 251 S4: the hint covers a Set up box that still takes presses or the keyboard ' + JSON.stringify(hint));
        await evaluate(`document.querySelector('.presenter-solo-hint button').click(); 1`); await sleep(1500);
        const after = await evaluate(`({ hint: !!document.querySelector('.presenter-solo-hint'), inert: [...document.querySelectorAll('.presenter-setup')].some(s => s.inert) })`);
        check(!after.hint && !after.inert, 'present 251 S4: the Set up box stays inert after the hint went ' + JSON.stringify(after));
      } else problems.push('present 251 S4: the presenter view did not open on a small screen');
      await closeOthers();
      // S6: Coming up at 1280 x 720: every caption two lines high, a long title on two lines (not cut after one), the tiles stay put along the talk
      if (await presenterAt(1280, 720, '#title')) {
        await sleep(1500);
        const tiles = () => evaluate(`(() => { const caps = [...document.querySelectorAll('.presenter-upnext-caption')].filter(c => c.getClientRects().length); return { room: document.querySelector('.presenter-upnext').classList.contains('has-room'),
          heights: caps.map(c => Math.round(c.getBoundingClientRect().height)), line: caps.length ? parseFloat(getComputedStyle(caps[0]).lineHeight) : 0, twoLines: caps.some(c => (s => s && s.getBoundingClientRect().height > parseFloat(getComputedStyle(c).lineHeight) * 1.5)(c.querySelector(':scope > :not(b)'))),
          boxes: [...document.querySelectorAll('.presenter-upnext-tile')].filter(t => t.getClientRects().length).map(t => (r => [r.x, r.y, r.width, r.height].map(Math.round).join(','))(t.getBoundingClientRect())).join(' ') }; })()`);
        let twoLines = false, uneven = [], moved = [];
        const first = await tiles();
        for (let k = 0; k < 10; k++) {
          const now = await tiles();
          twoLines = twoLines || now.twoLines;
          if (new Set(now.heights).size > 1 || now.heights.some(h => Math.abs(h - now.line * 2) > 1)) uneven.push(now.heights.join(','));
          if (now.boxes !== first.boxes) moved.push(now.boxes);
          await press('ArrowRight'); await sleep(900);
        }
        check(first.heights.length >= 3 && twoLines && !uneven.length && !moved.length, 'present 251 S6 1280x720: Coming up\'s captions are not two lines high, no long title wraps, or the tiles moved ' + JSON.stringify({ first, uneven: uneven.slice(0, 2), moved: moved.slice(0, 2) }));
        // the ahead/behind band: no transition when less motion is asked, 0.6 s otherwise
        const motion = () => evaluate(`getComputedStyle(document.querySelector('.runshow-track'), '::after').transitionDuration`);
        const normal = await motion();
        await emulateMedia('', 'reduce'); await sleep(300);
        const reduced = await motion();
        await emulateMedia('', 'no-preference');
        check(normal === '0.6s' && reduced === '0s', 'present 251 band: the band moves with less motion asked, or not at all without ' + JSON.stringify({ normal, reduced }));
      } else problems.push('present 251 S6: the presenter view did not open at 1280x720');
      await closeOthers();
      await evaluate(`try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} 1`);
      await viewport(1366, 768);
    });

    await part('fixes249', 15, async () => {
    // ---- Round 249 start-up, copies and AI: the chapter bar is named only after the first slide is up, the time plan rows are there (A1, A2); a copy with the
    //      slides only names no talk versions (A3); "What leaves with this copy" in Save a copy with the slides only…, Save one language… and the page cards of
    //      Share and export says what the written file holds and follows the choices; Undo of one AI change says how many are undone (A4); the browser's own
    //      model has no "Runs on" row (A5); Translate everything is the main button only while it has work (A6); its first progress replaces "Starting…" (A7);
    //      the Preview buttons of the Translations window are 24 px high (A8)
    const LABELS = `window.__s249 = { label: 0 }; (set => { Element.prototype.setAttribute = function (name, value) { if (!__s249.label && name === 'aria-label' && this.matches && this.matches('#chapterBar button')) __s249.label = performance.now(); return set.call(this, name, value); }; })(Element.prototype.setAttribute);`;   // (the moment of the write itself, not of an observer's later report)
    const { result: { identifier: labels } } = await call('Page.addScriptToEvaluateOnNewDocument', { source: LABELS });
    try {
      await call('Page.navigate', { url: pathToFileURL(page).href });
      await waitFor(PAGE_STARTED, 60000); await waitFor(`__s249.label > 0`, 10000);
      await waitFor(`[...document.querySelectorAll('#chapterBar > .chapter-item > button')].every(b => b.getAttribute('aria-label'))`, 10000);   // (round 250 A8: named a slide at a time in free moments, all within a few seconds)
      const start = JSON.parse(await evaluate(`JSON.stringify({ label: __s249.label, ready: (performance.getEntriesByName('deck-ready')[0] || {}).startTime || 0, named: [...document.querySelectorAll('#chapterBar > .chapter-item > button')].map(b => b.getAttribute('aria-label') || ''), rows: document.querySelectorAll('#estimateInputs tr').length })`));
      check(start.ready > 0 && start.label >= start.ready, 'fixes249 A1/A2: the chapter bar was named before the first slide was up (its names style the whole page): ' + JSON.stringify({ label: start.label, ready: start.ready }));
      check(start.named.length > 3 && start.named.every(name => /^\d+\. \S/.test(name)), 'fixes249 A1: every segment of the chapter bar should be named after start-up: ' + JSON.stringify(start.named.slice(0, 4)));
      check(start.rows === 2 * start.named.length, 'fixes249 A1: the time plan should have its rows after start-up: ' + start.rows + ' rows for ' + start.named.length + ' slides');
    } finally { await call('Page.removeScriptToEvaluateOnNewDocument', { identifier: labels }).catch(() => {}); }

    const { result: { identifier: stub } } = await call('Page.addScriptToEvaluateOnNewDocument', { source: FAKE_ASSISTANT });
    try {
      if (!await startEditor(1366, 900, false, page, 'title')) { problems.push('fixes249: the editor did not open'); return; }
      await evaluate(`window.showSaveFilePicker = undefined; window.__files = []; window.__blobs = {}; const mk = URL.createObjectURL.bind(URL); URL.createObjectURL = b => { const u = mk(b); window.__blobs[u] = b; return u; };
        const ac = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { if (this.download) window.__files.push({ name: this.download, blob: window.__blobs[this.href] }); else ac.call(this); }; 1`);
      const shareThen = async selector => { await evaluate(`document.activeElement && document.activeElement.blur(); document.body.focus(); 1`); await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers: 2, key: 'k', code: 'KeyK', windowsVirtualKeyCode: 75 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers: 2, key: 'k', code: 'KeyK', windowsVirtualKeyCode: 75 }); await sleep(500); await call('Input.insertText', { text: 'share and export' }); await sleep(600); await press('Enter'); await sleep(900); await evaluate(`(b => { if (b && b.getAttribute('aria-expanded') !== 'true') b.click(); })(document.querySelector('.share-more-toggle')); document.querySelector(${JSON.stringify(selector)}).click(); 1`); await sleep(800); };   // (round 287: the copies are cards of Share and export, no rows of Ctrl+K: this opens the window and presses the card's button)
      const command = async words => { await evaluate(`document.body.focus(); 1`); await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers: 2, key: 'k', code: 'KeyK', windowsVirtualKeyCode: 75 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers: 2, key: 'k', code: 'KeyK', windowsVirtualKeyCode: 75 }); await sleep(500); await call('Input.insertText', { text: words }); await sleep(600); await press('Enter'); await sleep(800); };
      const openReceipt = async within => { await evaluate(`(d => { if (d) d.open = true; })(document.querySelector(${JSON.stringify(within + ' details.copy-receipt')})); 1`); return waitFor(`!!document.querySelector(${JSON.stringify(within + ' .copy-receipt-list')})`, 8000); };
      const receipt = within => evaluate(`(d => d ? d.querySelector('.copy-receipt-body').innerText : '')(document.querySelector(${JSON.stringify(within + ' details.copy-receipt')}))`);
      // the receipt of Save a copy with the slides only…, then the file that window writes
      await shareThen('.share-card[data-card=audience] [data-more]');
      await waitFor(`!!document.querySelector('.scope-save:not([disabled])')`, 8000);
      if (!await openReceipt('.scope-slides-box')) problems.push('fixes249: Save a copy with the slides only… has no receipt');
      const slidesReceipt = await receipt('.scope-slides-box');
      const shownSlides = await evaluate(`document.querySelectorAll('.copy-receipt-slides li').length`);
      const before = await evaluate(`window.__files.length`);
      await evaluate(`document.querySelector('.scope-save').click(); 1`);
      if (!await waitFor(`window.__files.length > ${before}`, 20000)) problems.push('fixes249: the copy with the slides only was not written');
      else {
        const text = await evaluate(`window.__files[window.__files.length - 1].blob.text()`);
        const assets = Object.keys(JSON.parse((/<script[^>]*id="deckAssets"[^>]*>([^]*?)<\/script>/.exec(text) || [0, '{}'])[1] || '{}'));
        const slides = await evaluate(`window.__files[window.__files.length - 1].blob.text().then(t => new DOMParser().parseFromString(t, 'text/html').querySelectorAll('#stage > section.scene').length)`);
        const [, kept] = /Pictures, videos and sounds: (\d+) of/.exec(slidesReceipt) || [];
        check(!/data-routes=/.test(text), 'fixes249 A3: a copy with the slides only still names the talk versions (data-routes)');
        check(new RegExp('^' + slides + ' slides').test(slidesReceipt) && shownSlides === slides && Number(kept) === assets.length && /Left out:.*speaker notes \(\d+ slides\).*/.test(slidesReceipt.replace(/\n/g, ' ')) && /the talk versions/.test(slidesReceipt) && /Languages of the slides: English, Nederlands, Français/.test(slidesReceipt),
          'fixes249 feature: the receipt of the slides-only copy should say what the file holds (' + slides + ' slides, ' + assets.length + ' files, no notes, no talk versions): ' + JSON.stringify({ slidesReceipt, shownSlides }));
      }
      // Save one language…: the receipt follows the language chosen
      await command('Save one language');
      if (!await waitFor(`!!document.querySelector('.saveone-language')`, 8000) || !await openReceipt('.reading-box')) problems.push('fixes249: Save one language… has no receipt');
      else {
        const original = await receipt('.reading-box');
        await evaluate(`(s => { s.value = 'nl'; s.dispatchEvent(new Event('change', { bubbles: true })); })(document.querySelector('.saveone-language')); 1`); await sleep(1200);
        const dutch = await receipt('.reading-box');
        check(/Languages of the slides: English\b/.test(original) && /Languages of the slides: Nederlands/.test(dutch) && /Opens in: Nederlands/.test(dutch) && /speaker notes/.test(dutch), 'fixes249 feature: Save one language… should say the one language it keeps and opens in: ' + JSON.stringify({ original, dutch }));
        await press('Escape'); await sleep(400);
      }
      // Show pack…: the talk copy keeps the notes and the presenter view, and leaves out the editor's parts
      await shareThen('.share-card[data-card=elsewhere] [data-go]');
      if (!await waitFor(`!!document.querySelector('.pack-save')`, 8000) || !await openReceipt('.reading-box')) problems.push('fixes249: the Show pack window has no receipt');
      else {
        const pack = await receipt('.reading-box');
        check(/^\d+ slides/.test(pack) && !/speaker notes \(/.test(pack) && /the slide layouts of \+ Slide/.test(pack) && /Opens in: English/.test(pack), 'fixes249 feature: the show pack\'s receipt should keep the notes and leave out the layouts: ' + JSON.stringify(pack));
        await press('Escape'); await sleep(400);
      }
      // Share and export: the audience card's receipt follows Slides only / with notes; a print card has none
      await command('Share and export');
      if (!await waitFor(`!!document.querySelector('.share-card[data-card="audience"] details.copy-receipt')`, 8000) || !await openReceipt('.share-card[data-card="audience"]')) problems.push('fixes249: the audience card of Share and export has no receipt');
      else {
        const only = await receipt('.share-card[data-card="audience"]');
        await evaluate(`document.querySelector('.share-card[data-card="audience"] [data-choice="notes"]').click(); 1`); await sleep(1500);
        const notes = await receipt('.share-card[data-card="audience"]');
        check(/speaker notes \(\d+ slides\)/.test(only) && !/speaker notes \(/.test(notes) && /the editor's own parts/.test(notes), 'fixes249 feature: the audience card\'s receipt should drop the notes for Slides only and keep them with notes: ' + JSON.stringify({ only, notes }));
        check(await evaluate(`!document.querySelector('.share-card[data-card="print"] details.copy-receipt') && !!document.querySelector('.share-card[data-card="colleague"] details.copy-receipt')`), 'fixes249 feature: a print card should have no receipt, a page card should');
        const size = await evaluate(`(s => s.getBoundingClientRect().height)(document.querySelector('.share-card[data-card="audience"] details.copy-receipt > summary'))`);
        check(size >= 24, 'fixes249 feature: the receipt\'s summary should be at least 24 px high: ' + size);
        await press('Escape'); await sleep(400);
      }
      // A5: the browser's own model: no "Runs on" row beside Ready
      await evaluate(`(b => b && b.click())(document.querySelector('[data-menu-id="ai"]')); 1`); await sleep(300);
      await evaluate(`(b => b && b.click())(document.querySelector('[data-command="ai-status"]')); 1`);
      await waitFor(`[...document.querySelectorAll('.ai-model-facts dd')].some(d => d.textContent === 'Ready')`, 8000);
      const facts = await evaluate(`[...document.querySelectorAll('.ai-model-facts dt')].map(d => d.textContent).join(' | ')`);
      check(facts && !/Runs on/.test(facts), 'fixes249 A5: the browser\'s own model should have no "Runs on" row: ' + facts);
      await press('Escape'); await sleep(400);
      // A4: Undo of one AI change: the status line says how many of the changes are undone
      if (await openPanel()) {
        const count = await evaluate(`document.querySelectorAll('.editor-slide-list li').length`);
        let found = false;
        for (let at = 0; at < count && !found; at++) {
          await evaluate(`document.querySelectorAll('.editor-slide-list li')[${at}].click(); 1`); await sleep(200);
          if (!await evaluate(`document.querySelectorAll('.editor-stage ul > li').length >= 3`)) continue;
          found = await askNow('Midpoint: add a point after the first point and rewrite the second') && await evaluate(`document.querySelectorAll('.ai-action-list input').length === 2`);
          if (!found) await evaluate(`document.querySelector('.editor-assistant [data-ai="stop"]')?.click(); 1`);
        }
        if (!found) problems.push('fixes249 A4: no slide took the two changes');
        else {
          await evaluate(`document.querySelectorAll('.ai-row.is-extra input:not(:checked)').forEach(box => box.click()); document.querySelector('[data-ai="apply"]').click(); 1`); await sleep(900);
          const made = await evaluate(`document.querySelector('.editor-assistant .ai-progress').textContent`);
          await evaluate(`document.querySelector('.ai-changes [data-ai-undo]').click(); 1`); await sleep(800);
          const one = await evaluate(`document.querySelector('.editor-assistant .ai-progress').textContent`);
          check(made === '2 changes made. Ctrl+Z takes them all back.' && one === '1 of 2 changes undone.', 'fixes249 A4: the status line should follow Undo of one change: ' + JSON.stringify({ made, one }));
        }
        await press('Escape'); await sleep(300);
      } else problems.push('fixes249 A4: the AI assistant did not open');
      // A6, A7, A8: the Translations window into German
      await command('Translations');
      if (!await waitFor(`!!document.querySelector('.trans-table .trans-row')`, 15000)) { problems.push('fixes249: the Translations window did not open'); return; }
      await evaluate(`document.querySelector('[data-trans="io-menu"]').click(); 1`); await sleep(200);
      await evaluate(`document.querySelector('[data-trans="add"]').click(); 1`); await sleep(300);
      await evaluate(`(s => { s.value = 'de'; s.dispatchEvent(new Event('change', { bubbles: true })); })(document.querySelector('.trans-choice')); 1`); await sleep(200);
      await evaluate(`document.querySelector('[data-trans="add-ok"]').click(); 1`); await sleep(1200);
      await evaluate(`(b => b && b.click())([...document.querySelectorAll('.trans-progress button')].find(b => b.dataset.code === 'de')); 1`); await sleep(800);
      const MAIN = `({ go: document.querySelector('[data-trans="machine"]').classList.contains('is-primary'), done: document.querySelector('.editor-dialog [data-action="close-dialog"]').classList.contains('is-primary') })`;
      const busy = JSON.parse(await evaluate(`JSON.stringify(${MAIN})`));
      const preview = await evaluate(`Math.min(...[...document.querySelectorAll('.trans-slide-tools button:not([hidden])')].map(b => b.getBoundingClientRect().height).filter(h => h > 0))`);
      await evaluate(`window.__said249 = []; new MutationObserver(() => window.__said249.push([document.querySelector('.trans-status').textContent, performance.now()])).observe(document.querySelector('.trans-status'), { childList: true, characterData: true, subtree: true }); 1`);
      await evaluate(`document.querySelector('[data-trans="machine"]').click(); 1`);
      await waitFor(`document.querySelector('[data-trans="machine"]').textContent === 'Stop'`, 8000);
      await waitFor(`document.querySelector('[data-trans="machine"]').textContent === 'Translate everything'`, 120000); await sleep(800);
      const said = await evaluate(`window.__said249`), idle = JSON.parse(await evaluate(`JSON.stringify(${MAIN})`));
      const starting = said.find(([text]) => /^Starting the translator/.test(text)), progress = said.find(([text]) => /^Slide \d+ of \d+: /.test(text));
      check(busy.go && !busy.done && !idle.go && idle.done, 'fixes249 A6: Translate everything should be the main button only while it has work, else Done: ' + JSON.stringify({ busy, idle }));
      check(starting && progress && progress[1] - starting[1] < 2000, 'fixes249 A7: the first progress should replace "Starting the translator…" at once, not seconds later: ' + JSON.stringify(said.slice(0, 4)));
      check(preview >= 24, 'fixes249 A8: the Preview buttons should be at least 24 px high: ' + preview);
      await press('Escape'); await sleep(400);
    } finally { await call('Page.removeScriptToEvaluateOnNewDocument', { identifier: stub }).catch(() => {}); }
    await evaluate(`try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} 1`);
    await viewport(1366, 768);
    });
    await part('ai250', 7, () => ai250({ call, evaluate, waitFor, sleep, press, check, problems, startEditor, openPanel, askNow, folder, page }));   // (round 250: the receipt against the written file, Show me, the AI fixes; tests/ui_flows_ai250.mjs)
    await part('editor251', 5, () => editor251({ call, evaluate, sleep, check, problems, startEditor, folder, page }));   // (round 251: the notes under the slide keep their formatting, its list of clicks, and the editor's fixes; tests/ui_flows_editor251.mjs)
    await part('editor252', 8, () => editor252({ call, evaluate, sleep, check, problems, startEditor, folder, page }));   // (round 252: every word of the notes is a line, paste a table and get a chart, and the editor's fixes; tests/ui_flows_editor252.mjs)
    await part('editor253', 11, () => editor253({ call, evaluate, sleep, check, problems, startEditor, folder, page }));   // (round 253: the thin slide list, + between slides, one ⋯ for the slide's actions, and the editor's fixes; tests/ui_flows_editor253.mjs)
    await part('editor254', 15, () => editor254({ call, evaluate, sleep, check, problems, startEditor, folder, page }));   // (round 254: the slide never smaller in a wider window, chapters in the slide list, and the editor's fixes; tests/ui_flows_editor254.mjs)
    await part('editor255', 15, () => editor255({ call, evaluate, sleep, check, problems, startEditor, folder, page }));   // (round 255: the wide slide list with chapters on a large window, the thin list's chapter ticks, and the editor's fixes; tests/ui_flows_editor255.mjs)
    await part('editor256', 10, () => editor256({ call, evaluate, sleep, check, problems, startEditor }));   // (round 256: Paste your notes without AI, and the editor's fixes; tests/ui_flows_editor256.mjs)
    await part('r257b', 14, () => r257b({ call, evaluate, waitFor, sleep, press, check, problems, startEditor, openPanel }));   // (round 257: E1-E9 of the editor and slide pictures in the notes window's preview; tests/ui_flows_r257b.mjs)
    await part('r258b', 14, () => r258b({ call, evaluate, waitFor, sleep, press, check, problems, startEditor, openPanel }));   // (round 258, fixer B: Undo, swap, several slides, twice, by title as AI commands, the "Understood as" line while typing, the scope row folds with a proposal; tests/ui_flows_r258b.mjs)
    await part('r259b', 6, () => r259b({ call, evaluate, waitFor, sleep, press, check, problems, startEditor }));   // (round 259, fixer B: Present ▾ Ready to present and Rehearse, Ctrl+K fit my talk, Alt+↓ after a click, the Ready to present window)
    await part('editor268', 3, () => editor268({ call, evaluate, sleep, check, problems, startEditor, page }));   // (round 268: the saved noscript stays as built and a save into the identical file asks nothing; tests/ui_flows_editor268.mjs)
    await part('r264b', 3, () => r264b({ call, evaluate, waitFor, sleep, press, check, problems, startEditor }));   // (round 264, fixer B: moving picked slides, Save one language unfinished note, Theme and colours leaves the slide in sight and previews, one count; tests/ui_flows_r264b.mjs)
    await part('r261b', 9, () => r261b({ call, evaluate, waitFor, sleep, press, check, problems, startEditor }));   // (round 261, fixer B: Ready to present lists an unfinished slide and deletes it, + Slide search by blank/leeg/vide, Ctrl+K order, the dialog widths; tests/ui_flows_r261b.mjs)
    await part('r266b', 5, () => r266b({ call, evaluate, waitFor, sleep, press, check, problems, startEditor }));   // (round 266, fixer B: Layers rows, Translations columns, Share width and Done, Esc from Check, Ready main button, Comments Add, canvas ring; tests/ui_flows_r266b.mjs)
    await part('r265a', 7, () => r265a({ call, evaluate, waitFor, sleep, press, check, problems, leavePage, touchScreen, page, startEditor }));   // (round 265: Quick card height, chapter bar target, Quick arrow hint, review copy says saved, show pack list; tests/ui_flows_r265a.mjs)
    await part('r266a', 7, () => r266a({ call, evaluate, waitFor, sleep, press, check, problems, leavePage, touchScreen, send, page }));   // (round 266: speaker card and chapter report card at Talk ended; Curtain call; tests/ui_flows_r266a.mjs)
    await part('r268a', 3, () => r268a({ call, evaluate, waitFor, sleep, press, check, problems, leavePage, touchScreen, send, page }));   // (round 268: Curtain call scrim and best chapter, message at Talk ended; tests/ui_flows_r268a.mjs)
    await part('r270a', 3, () => r270a({ call, evaluate, waitFor, sleep, press, check, problems, leavePage, touchScreen, send, page }));   // (round 270: an upright screen fills the width with a backdrop, the small print of Share it, tool tooltips at 1024; tests/ui_flows_r270a.mjs)
    await part('r271a', 11, () => r271a({ call, evaluate, waitFor, sleep, press, check, problems, leavePage, touchScreen, page }));   // (round 271: pen off announced, presenter view role and Esc focus, Settings aria, Listen to this slide; tests/ui_flows_r271a.mjs)
    await part('r276a', 2, () => r276a({ call, evaluate, waitFor, sleep, press, check, problems, leavePage, touchScreen, page }));   // (round 276: a reload keeps the rehearsal, Esc keeps it with Undo, no box moves when the first rehearsal stops, the planned total stays put, Tab order; tests/ui_flows_r276a.mjs)
    await part('r272a', 6, () => r272a({ call, evaluate, waitFor, sleep, press, check, problems, leavePage, touchScreen, page }));   // (round 272: Listen to this slide says no interface words and one line per chart row, stops on a click step; tests/ui_flows_r272a.mjs)
    await part('r274a', 2, () => r274a({ call, evaluate, waitFor, sleep, check, problems, leavePage, touchScreen, page }));   // (round 274: chart labels at least 20 px at 1920, no words outside the venn and odometer slides, air under the heading of The numbers; tests/ui_flows_r274a.mjs)
    await part('r280a', 11, () => r280a({ call, evaluate, waitFor, sleep, press, check, problems, leavePage, touchScreen, page }));   // (round 280: poll bars, a slope line and the constellation lines run on the chart and ease tokens; emoji rain stands still with less motion; tests/ui_flows_r280a.mjs)
    await part('r270b', 9, () => r270b({ call, evaluate, waitFor, sleep, check, problems, startEditor }));   // (round 270: notes first line, Enter splits a point, Enter then Tab, Enter on empty, multi-line paste, hidden characters, Backspace at the start; tests/ui_flows_r270b.mjs)
    await part('r271b', 10, () => r271b({ call, evaluate, waitFor, sleep, check, problems, startEditor }));   // (round 271: Enter on a translated point does not copy its translations; tests/ui_flows_r271b.mjs)
    await part('r272b', 1, () => r272b({ call, evaluate, waitFor, sleep, check, problems, startEditor }));   // (round 272: arrows, copy and delete on a clicked picture act on its frame; tests/ui_flows_r272b.mjs)
    await part('r273b', 4, () => r273b({ call, evaluate, waitFor, sleep, check, problems, startEditor, openPanel, page }));   // (round 273: capability questions never show the download card, a Dutch Blank deck has a Dutch note, Ready to present on one unfinished slide; tests/ui_flows_r273b.mjs)
    await part('r274b', 1, () => r274b({ call, evaluate, waitFor, sleep, check, problems, startEditor }));   // (round 274: hide on picked slides, whole word, translations out of date, block feedback, slide keys; tests/ui_flows_r274b.mjs)
    await part('r275b', 1, () => r275b({ call, evaluate, waitFor, sleep, check, problems, startEditor }));   // (round 275: Ready to present keeps real Row N names, repeated slide names and missing pictures in Check my slides, the Downloads message said once; tests/ui_flows_r275b.mjs)
    await part('r276b', 0, () => r276b({ call, evaluate, waitFor, sleep, check, problems, startEditor }));   // (round 276: Smart transitions undo, Check my slides not green with a top-heavy slide, slider keys one step, Enter clamps, brand windows without a scroll bar; tests/ui_flows_r276b.mjs)
    await part('r277b', 0, () => r277b({ call, evaluate, waitFor, sleep, check, problems, leavePage, page }));   // (round 277: print pages fit their headings, the slider knob at its end, no U+2011 in French, links stay; tests/ui_flows_r277b.mjs)
    await part('r277a', 9, () => r277a({ call, evaluate, waitFor, sleep, check, problems, startEditor }));   // (round 277: F10 on a compact editor, moved slides said with name and place, slide-list place and total, tab panels, high-contrast disabled buttons; tests/ui_flows_r277a.mjs)
    await part('r259a', 7, () => r259a({ call, evaluate, waitFor, sleep, press, check, problems, leavePage, touchScreen, send, page, startEditor }));   // (round 259, fixer A: the recovery card never resizes the reading area, the Chapters drawer gives the keyboard back, edge tabs name their drawer; tests/ui_flows_r259a.mjs)
    await part('r261a', 0, () => r261a({ call, evaluate, waitFor, sleep, press, check, problems, leavePage, touchScreen, send, page, startEditor }));   // (round 261, fixer A: Bold after a pause is its own step, a new point takes the frame, Enter goes on to the next text, no key frame after Esc, Ghost pace on the Run of show and the recovery card; tests/ui_flows_r261a.mjs)
    await part('r264a', 0, () => r264a({ call, evaluate, waitFor, sleep, press, check, problems, leavePage, touchScreen, page }));   // (round 264, fixer A: Ghost pace follows a rehearsal kept in the same view, Skip to where you were; tests/ui_flows_r264a.mjs)
    await part('r257a', 10, () => r257a({ evaluate, sleep, check, problems, startEditor }));   // (round 257: the canvas area has no scroll bar when the slide fits; tests/ui_flows_r257a.mjs)
    await part('ai251', 9, () => ai251({ call, evaluate, waitFor, sleep, press, check, problems, startEditor, openPanel, askNow, page }));   // (round 251: an empty answer, made-up paths, Show me at a card, a shorter talk, the receipt; tests/ui_flows_ai251.mjs)
    await part('aidownload251', 1, () => aidownload251({ call, evaluate, waitFor, sleep, press, check, problems, startEditor, page }));   // (round 251: Download a model with a stand-in fetch: progress, Stop, resume after a reload, the kept file loads; tests/ui_flows_aidownload251.mjs)   // (round 251: the notes under the slide keep their formatting, its list of clicks, and the editor's fixes; tests/ui_flows_editor251.mjs)
    await part('present252', 13, () => present252({ call, evaluate, waitFor, sleep, press, check, problems, leavePage, touchScreen, send, startEditor, folder, page }));   // (round 252: a version's own times: the pace words, the chapter headings, a rehearsal used as the version's times, its Run of show bar, the editor's undo step; the French process slide on touch; tests/ui_flows_present252.mjs)
    await part('slides253', 8, () => slides253({ call, evaluate, waitFor, sleep, press, check, problems, leavePage, touchScreen, folder, page }));   // (round 253: the chapter glide, entrance timings, Studio tagline, quiz badge, odometer sign, zoom spot, benchmark takeaway, Dutch phone words; tests/ui_flows_slides253.mjs)
    await part('slides254', 1, () => slides254({ call, evaluate, waitFor, sleep, press, check, problems, leavePage, touchScreen, folder, page }));   // (round 254: Magic Move by matching words frame by frame, Back during a glide, the cockpit-timer demo, the Run of show's band time, the 1366x768 presenter view; tests/ui_flows_slides254.mjs)
    await part('present256', 9, () => present256({ call, evaluate, waitFor, sleep, press, check, problems, leavePage, touchScreen, send, page }));   // (round 256: presenting live: a typed number on Next, no key lines on the projector, the ready light, the recovery card, skipped chapters kept over a reload; tests/ui_flows_present256.mjs)
    await part('slides255', 14, () => slides255({ call, evaluate, waitFor, sleep, press, check, problems, leavePage, touchScreen, page }));   // (round 255: Glide off, the before/after at 0 %, 200 % zoom on big screens, the Keys list, Go to…, Settings › Quick, the progress line's target, the next speaker's line once; tests/ui_flows_slides255.mjs)
    await part('slides256', 2, () => slides256({ call, evaluate, waitFor, sleep, check, problems, leavePage, touchScreen, startEditor, folder, page }));   // (round 256: the composition rule, the opt-outs, the French process slide, Check my slides' top-heavy row; tests/ui_flows_slides256.mjs)
    await part('a11y252', 4, async () => {
    // ---- Round 252 (a11y, a mouse): P5 Settings' page list at 200% text, P8 the hints of the words beside a zoomed slide say click and →, P10 Alt+R reads the slide aloud
    //      on a desktop page and is in the ? list, P11 the key list's title stays at the top of a low window.
    const at = async (width, height, scale = 1) => { await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile: false }); await touchScreen(false); await sleep(700); };
    const stand = `(() => { window.__spoken = []; const fake = { speak(u) { __spoken.push(u.text); window.__u = u; }, cancel() {}, pause() {}, resume() {}, getVoices() { return []; }, addEventListener() {}, removeEventListener() {} };
      Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: fake }); window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } }; })(); 1`;
    const altR = async () => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'r', code: 'KeyR', windowsVirtualKeyCode: 82, modifiers: 1 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'r', code: 'KeyR', windowsVirtualKeyCode: 82, modifiers: 1 }); await sleep(300); };
    const question = async () => { await call('Input.dispatchKeyEvent', { type: 'keyDown', key: '?', code: 'Slash', text: '?', modifiers: 8, windowsVirtualKeyCode: 191 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: '?', code: 'Slash', modifiers: 8, windowsVirtualKeyCode: 191 }); await sleep(600); };
    // P5: 200% text: the page list is 420 px, its names on one line; 210 px at the usual size
    await at(1366, 768);
    await call('Page.setFontSizes', { fontSizes: { standard: 32, fixed: 26 } });
    try {
      if (!await freshPage()) { problems.push('a11y 252: the page did not start'); return; }
      await evaluate(`document.getElementById('btnSettings').click(); 1`); await sleep(1200);
      const nav = await evaluate(`(() => { const rows = [...document.querySelectorAll('.settings-nav button')]; return { side: Math.round(document.querySelector('.settings-side').getBoundingClientRect().width), tall: rows.filter(b => b.getBoundingClientRect().height > 60).map(b => b.textContent.trim()) }; })()`);
      check(nav.side >= 400 && !nav.tall.length, 'a11y 252 P5: at 200% text the Settings page list is narrow or wraps its names ' + JSON.stringify(nav));
    } finally { await call('Page.setFontSizes', { fontSizes: { standard: 16, fixed: 13 } }); }
    if (!await freshPage()) { problems.push('a11y 252: the page did not start again'); return; }
    await evaluate(`document.getElementById('btnSettings').click(); 1`); await sleep(1000);
    check(await evaluate(`Math.round(document.querySelector('.settings-side').getBoundingClientRect().width)`) === 210, 'a11y 252 P5: the Settings page list is no longer 210 px at the usual text size');
    await evaluate(`document.getElementById('btnCloseSettings').click(); 1`); await sleep(500);
    // P10: Alt+R on a desktop page reads the slide aloud (its sentence as a caption), again stops; the ? list has it
    await evaluate(stand);
    await evaluate(`document.activeElement && document.activeElement.blur(); document.body.focus(); 1`);
    await altR();
    const read = await evaluate(`[__spoken.length, (window.__u && window.__u.onstart && (__u.onstart(), 1)) || 0, (document.querySelector('#stage .media-captions') || {}).textContent || '']`);
    check(read[0] > 0 && read[2].length > 0, 'a11y 252 P10: Alt+R does not read the slide aloud on a desktop page ' + JSON.stringify(read));
    await altR();
    check(await evaluate(`!((document.querySelector('#stage .media-captions') || {}).textContent || '').trim()`), 'a11y 252 P10: Alt+R again does not stop reading the slide');
    await question();
    check(await evaluate(`[...document.querySelectorAll('.viewer-keys .keys-group > div')].some(row => /Alt/.test(row.textContent) && /Read the slide aloud/.test(row.textContent))`), 'a11y 252 P10: the ? list has no Alt+R row on a desktop page');
    await press('Escape'); await sleep(300);
    // P11: a low window (683x384): the key list's title and Close stay at the top while the list scrolls
    await at(683, 384);
    await evaluate(`document.body.focus(); 1`); await question();
    const keys = await evaluate(`(async () => { const sheet = document.querySelector('.viewer-keys'), head = sheet && sheet.querySelector('.sheet-head'); if (!head) return null; sheet.scrollTop = sheet.scrollHeight; await new Promise(r => setTimeout(r, 200));
      const s = sheet.getBoundingClientRect(), h = head.getBoundingClientRect(); return { scrolls: sheet.scrollTop > 0, gap: Math.round(h.top - s.top), visible: h.bottom <= s.bottom }; })()`);
    check(keys && keys.scrolls && keys.gap >= -1 && keys.gap <= 2 && keys.visible, 'a11y 252 P11: the key list title scrolls away in a low window ' + JSON.stringify(keys));
    await press('Escape'); await sleep(300);
    // P8: the words beside a zoomed slide (200%, a mouse): the quiz says "Click your answer.", a slide with clicks to come "Press → or click Next for more."
    await at(683, 330, 2);
    await evaluate(`location.hash = '#quiz'; dispatchEvent(new Event('resize')); 1`); await sleep(1200);
    const hints = await evaluate(`[document.getElementById('deck').classList.contains('is-zoom-reading'), (document.querySelector('.phone-text .phone-vote-hint') || {}).textContent || '']`);
    const stepped = await evaluate(`[...document.querySelectorAll('#stage > section.scene')].find(s => s.querySelectorAll('li[data-reveal-step]').length >= 2 && !s.querySelector('.fx-quiz, .fx-poll'))?.dataset.name || ''`);
    await evaluate(`location.hash = '#' + ${JSON.stringify(stepped)}; 1`); await sleep(1200);
    hints.push(await evaluate(`(document.querySelector('.phone-text .phone-more') || {}).textContent || ''`));
    check(hints[0] && hints[1] === 'Click your answer.' && /^Press \u2192 or click Next for more\.$/.test(hints[2]), 'a11y 252 P8: the words beside a zoomed slide say tap to a mouse ' + JSON.stringify(hints));
    await at(1366, 768);
    await evaluate(`try { localStorage.clear(); } catch (e) {} 1`);
    });

    await part('ai252', 11, () => ai252({ call, evaluate, waitFor, sleep, press, check, problems, startEditor, folder, page }));   // (round 252: Proofread every slide + Fix all never crosses an element, deletes, doubles or makes up words; Fit my talk from the time chip; tests/ui_flows_ai252.mjs)
    await part('ai253', 10, () => ai253({ call, evaluate, waitFor, sleep, press, check, problems, startEditor, openPanel, folder, page }));   // (round 253: notes for every slide, a slide named by its number, Change layout's search, the tone, a closing slide, lost instructions, the private list; tests/ui_flows_ai253.mjs)
    await part('ai254', 0, () => ai254({ call, evaluate, waitFor, sleep, press, check, problems, startEditor, openPanel, page }));   // (round 254: notes with numbers, old notes and the first person, Stop's count, the "Understood as" chips, the last slide, a slide at the end, Delete; tests/ui_flows_ai254.mjs)
    await part('aipanel255', 5, () => aipanel255({ call, evaluate, waitFor, sleep, press, check, problems, startEditor, openPanel, page }));   // (round 255: the download question, one scroller, the large review window, On-device AI… in plain words, the AI menu; tests/ui_flows_aipanel255.mjs)
    await part('ai255', 3, () => ai255({ call, evaluate, waitFor, sleep, press, check, problems, startEditor, openPanel, page }));   // (round 255: what works without a model, courtesy, plain commands with Undo, a talk version said as words, proofreading with nothing to fix, ids as points dropped, chips that stop Apply, the keyboard on a chip; tests/ui_flows_ai255.mjs)
    await part('ai260b', 8, () => ai260b({ call, evaluate, waitFor, sleep, check, problems, startEditor, openPanel, page }));   // (round 260, fixer B: with no model the panel shows instant chips and a one-line model card; Show this slide on a hidden slide; Delete slides 3 and 4 leaves the open slide)
    await part('ai262b', 8, () => ai262b({ call, evaluate, waitFor, sleep, check, problems, startEditor, openPanel, page }));   // (round 262, fixer B: rename, note, time and theme without a model; a wish still asks for it; the outline count; New presentation in a ?lang=nl deck)
    await part('ai265b', 8, () => ai265b({ call, evaluate, waitFor, sleep, check, problems, startEditor, openPanel, page }));   // (round 265, fixer B: a list with a missing slide, the calm download question, Ready to present wording and focus, Check my slides wording)
    await part('ai267b', 6, () => ai267b({ call, evaluate, waitFor, sleep, check, problems, startEditor, openPanel, page }));   // (round 267, fixer B: an unmatched request, the Try: row, Not now, a Dutch talk from notes, the crowded-notes warning)
    await part('ai269b', 5, () => ai269b({ call, evaluate, waitFor, sleep, check, problems, startEditor, openPanel, page }));   // (round 269, fixer B: a font or small talk answered with the menu path, a one-language copy marks no numbers)
    await part('r279b', 10, () => r279b({ call, evaluate, waitFor, sleep, check, problems, startEditor, openPanel, page }));   // (round 279, fixer B: a wrong-language reply starts unticked, a stale row, closing the panel mid-request; tests/ui_flows_r279b.mjs)
    await part('r280b', 2, () => r280b({ call, evaluate, waitFor, sleep, check, problems, startEditor }));   // (round 280, fixer B: one point per click, + Add on a click, Hide slide, Background, Print or PDF; tests/ui_flows_r280b.mjs)
    await part('r282a', 2, () => r282a({ call, evaluate, waitFor, sleep, press, check, problems, leavePage, touchScreen, send, page }));   // (round 282: curtain call counts every slide, the pace label clears the bar, no full screen pill after a reload; tests/ui_flows_r282a.mjs)
    await part('r282b', 9, () => r282b({ call, evaluate, waitFor, sleep, check, problems, startEditor }));   // (round 282, fixer B: a long stepper name on one line, the field focus ring, accent tick boxes, level Save buttons in Share, the time chip's contrast; tests/ui_flows_r282b.mjs)
    await part('r283b', 1, () => r283b({ call, evaluate, waitFor, sleep, check, problems, leavePage, page }));   // (round 283, fixer B: the first slide's font faces are loaded when the page is shown, CLS 0, #name start)
    await part('r284a', 4, () => r284a({ call, evaluate, waitFor, sleep, check, problems, leavePage, page, folder, startEditor }));   // (round 284, fixer A: Compare, Plans, Checklist, Versus, Kanban with long words and 8 points at 1280x720 and 1024x768; tests/ui_flows_r284a.mjs)
    await part('r284b', 6, () => r284b({ call, evaluate, waitFor, sleep, check, problems, startEditor }));   // (round 284, fixer B: Hide footer and Change layout on picked slides in one undo step, Strikethrough and sub/superscript in Format; tests/ui_flows_r284b.mjs)
    await part('r286a', 10, () => r286a({ call, evaluate, waitFor, sleep, check, problems, startEditor }));   // (round 286, fixer A: New presentation in one window, Ctrl+M while typing, a new slide joins the chapter before it, closing with unsaved work shows the file with a strip; tests/ui_flows_r286a.mjs)
    await part('r286b', 0, () => r286b({ call, evaluate, waitFor, sleep, press, check, problems, leavePage, page, startEditor }));   // (round 286, fixer B: Present button says new tab and Esc, no preset jargon in the presenter's next-click line, Run of show legend, what-if never -100%, race chart width; tests/ui_flows_r286b.mjs)
    await part('r291a', 10, () => r291a({ call, evaluate, waitFor, sleep, press, check, problems, leavePage, page, startEditor }));   // (round 291, fixer A: Enter keeps the focus on presenter buttons, Esc from Find an action and the Help dialogs returns to the menu button, no empty band in Quick; tests/ui_flows_r291a.mjs)
    await part('r289a', 1, () => r289a({ call, evaluate, waitFor, sleep, press, check, problems, leavePage, page, startEditor }));   // (round 289, fixer A: count-up alignment, the first Tab's chapter card, bigger Quick tiles, one close control and the Print card's private line in Share and export; tests/ui_flows_r289a.mjs)
    await part('r288a', 9, () => r288a({ call, evaluate, waitFor, sleep, press, check, problems, leavePage, page }));   // (round 288, fixer A: presenter view visible on a short wide window, Start moves nothing, bigger controls at 2560x1440, poll count beside percent; tests/ui_flows_r288a.mjs)
    await part('r290a', 4, () => r290a({ call, evaluate, waitFor, sleep, press, check, problems, leavePage, page }));   // (round 290, fixer A: the operator, reading, overlay and popovers on the tokens; the lifted agenda, myth-fact, in-the-room and compare slides without overflow in en, nl and fr; tests/ui_flows_r290a.mjs)
    await part('r292a', 5, () => r292a({ call, evaluate, waitFor, sleep, press, check, problems, leavePage, touchScreen, page }));   // (round 292, fixer A: Myth or fact starts neutral, the chapter strip under the pill, the keys pill hidden by Black, the presenter's right column type from 1600 px, edge tab words, messages at the foot of the slide, the time line of the closing grid, 320 px reflow, the phone presenter's notes, agenda numbers, the 24 px slide text floor; tests/ui_flows_r292a.mjs)
    await part('r295a', 16, () => r295a({ call, evaluate, waitFor, sleep, press, check, problems, leavePage, touchScreen, page }));   // (round 295, fixer A: the Quick page in a phone lying down, Settings opening focus and Tab order, the Quick grid's last row, the phone deck's "Up next", the tab strip's arrow, Close 40 px, the strip above a low window's edge, less motion; tests/ui_flows_r295a.mjs)
    await part('r296a', 16, () => r296a({ call, evaluate, waitFor, sleep, press, check, problems, leavePage, touchScreen, send, page }));   // (round 296, fixer A: the next slide measured in a free moment, the cube front-on at rest, the race's bars across the chart, two empty tiles in the split-flap board, the chapter strip's distance, the reading window's picture at 1920x1080; tests/ui_flows_r296a.mjs)
    await part('r297', 16, () => r297({ call, evaluate, waitFor, sleep, press, check, problems, leavePage, touchScreen, page }));   // (round 297, more wow: the cover's word-by-word entrance within 1.2 s, the thank-you fireworks that light the title and stop by themselves, the presenter's click dots, the hero art's depth, the pill clear of slide words at 1366x768; tests/ui_flows_r297.mjs)
    await part('r298a', 17, () => r298a({ call, evaluate, waitFor, sleep, press, check, problems, leavePage, touchScreen, page, startEditor }));   // (round 298, fixer A: the review's accessibility findings: presenter drawer Tab order, inert preview, Label in Name, short click announcements, click dots, focus rings; tests/ui_flows_r298a.mjs)
    await part('r298b', 17, () => r298b({ call, evaluate, waitFor, sleep, press, check, problems, startEditor, leavePage, page, folder }));   // (round 298 B, feature review: the narrated lesson, the cue form, Ctrl+K paths, the narration window, Talk versions, translations, review pins, transcript headings)
    await part('r300', 17, () => r300({ call, evaluate, waitFor, sleep, press, check, problems, leavePage, page, folder }));   // (round 300: a font that never loads holds the first slide unseen at most CONFIG.fontWaitMs, Next works at once, a late font fits the cover title again; tests/ui_flows_r300.mjs)
    await part('r301a', 17, () => r301a({ call, evaluate, waitFor, sleep, press, check, problems, leavePage, touchScreen, page, startEditor }));   // (round 301, fixer A: the size review: the editor's --ui-size at 2560 and 3840, the presenter's labelled Next and messages at 4K, Quick tiles with a line each and a plain All settings row; tests/ui_flows_r301a.mjs)
    await part('r302a', 18, () => r302a({ call, evaluate, waitFor, sleep, press, check, problems, leavePage, page, folder, startEditor }));   // (round 302, fixer A: the layouts review: one corner scale, the Quote, the room under a heading, chart labels, light pyramid and funnel, calm first states, the cube, slide texts of applause and camera, the + New slide search; tests/ui_flows_r302a.mjs)
    await part('r303a', 18, () => r303a({ call, evaluate, waitFor, sleep, press, check, problems, leavePage, send, page }));   // (round 303, fixer A: the presenter view review: a compact recovery card beside Coming up, pictures kept with the warnings row, Rehearse moves nothing, one calm live line, numbered click cues, no lingering ring on Next, an End of the talk card, drawers clear of the clock, a calm talk end, the operator's type and picture; tests/ui_flows_r303a.mjs)
    await part('r304a', 19, () => r304a({ call, evaluate, waitFor, sleep, press, check, problems, startEditor }));   // (round 304, fixer A: talk versions while editing: pills outside the fold, dots in the slide list and overview, the slide menu's Versions group, the top bar's version switcher, Play from here with ?route=, duplicates that join their original's versions; tests/ui_flows_r304a.mjs)
    await part('r304c', 19, () => r304c({ call, evaluate, waitFor, sleep, press, check, problems, leavePage, send, page }));   // (round 304, fixer C: talk versions while presenting: ?route= in the hash, the presenter's version button and popover, switching before and during the talk, Settings Quick's Talk version tile and Print's Version select; tests/ui_flows_r304c.mjs)
    await part('r305a', 19, () => r305a({ call, evaluate, waitFor, sleep, press, check, problems, startEditor, leavePage, page }));   // (round 305, fixer A: the talk versions UX review: pills in sight at 1366, check boxes in the slide menu, one clear number per slide, Play from here on a left-out slide, slide headings in Talk versions, a new version copies and switches, Share and export's pills, the presenter's two-line menu beside its button; tests/ui_flows_r305a.mjs)
    await part('r301b', 17, () => r301b({ call, evaluate, waitFor, sleep, press, check, problems, startEditor, freshPage, send }));   // (round 301 B, the first-time journey: Rehearse and P ask before showing the example, Create my talk, the animation mark, Ready to present's list, a big number typed over, icon words to try, Save audience copy; tests/ui_flows_r301b.mjs)
    await part('r301b', 17, () => r301b({ call, evaluate, waitFor, sleep, press, check, problems, startEditor, freshPage, send }));
    await part('r302b', 18, () => r302b({ call, evaluate, waitFor, sleep, press, check, problems, startEditor, freshPage }));   // (round 302 B, the power-user review: Ctrl+K ranking and slides by title, focus kept after commands, Find's Tab and Ctrl+Alt+Enter, slide list keys, Ctrl+Space, Ctrl+Alt+L, an early Esc, Check my slides' summary; tests/ui_flows_r302b.mjs)   // (round 301 B, the first-time journey: Rehearse and P ask before showing the example, Create my talk, the animation mark, Ready to present's list, a big number typed over, icon words to try, Save audience copy; tests/ui_flows_r301b.mjs)
    await part('r303b', 18, () => r303b({ evaluate, waitFor, sleep, check, problems, startEditor }));   // (round 303 B, the outputs review: the .pptx carries the slide's words and no empty notes, picture zips named by kind, the cue sheet's whole clicks, deflated zips, the reading version's date, counts and Editor face, the notes copy says it holds the plan; tests/ui_flows_r303b.mjs)
    await part('r304b', 19, () => r304b({ call, evaluate, waitFor, sleep, check, problems, startEditor, folder, page }));   // (round 304 B, the outputs of a talk version: the Slides to output bar, file names and times of a version, print and cue sheet of it, the show pack, Ctrl+P's This version / All slides; tests/ui_flows_r304b.mjs)
    await part('r305b', 19, () => r305b({ call, evaluate, waitFor, sleep, press, check, problems, leavePage, startEditor, page }));   // (round 305 B, the design review: the thanks fireworks off the words, next and myth-fact as cards, balanced blocks, eyebrows, skeleton first states, cockpit-timer's own line, nl and fr eyebrows, the theme tiles with the slide being edited, the Empty slide's +, the folded slide name; tests/ui_flows_r305b.mjs)
    await part('r306a', 19, () => r306a({ call, evaluate, waitFor, sleep, check, problems, startEditor, page }));   // (round 306 A, the editor daily-use review: no text bar over a new slide's top, a list's real text size and its Points appear pills, Rotation under Layout, Insert › Picture asks for the file first, no file-name alt, no full screen by default, Esc takes a message away, Save's tooltip and the fresh name that stays; tests/ui_flows_r306a.mjs)
    await part('r307a', 19, () => r307a({ call, evaluate, waitFor, sleep, press, check, problems, leavePage, send, page }));   // (round 307 A, the presenter view on the day: H is Hold and Shift+D the highlighter, the warnings in the Set up row, LIVE says Black or White, the hold message under its chip, one pace on the Run of show, Coming up keeps its pictures when late, Rehearse under its chip, Black and Hold words at 1024, larger tools at 4K, the operator window alone; tests/ui_flows_r307a.mjs)
    await part('r307b', 19, () => r307b({ call, evaluate, waitFor, sleep, check, problems, startEditor, page }));   // (round 307 B, the keyboard and screen-reader review: the Talk version menu and F7 give the keyboard back, Tab says the element (Heading: ...), the pins and Less / More have names of their own, the chapter bar's 24 px hit area; tests/ui_flows_r307b.mjs)
    await part('r308a', 20, () => r308a({ call, evaluate, waitFor, sleep, check, problems, startEditor, openPanel, page }));   // (round 308 A, the editor's helpers: Ctrl+K everyday phrases, one name Fit my talk and why a choice is greyed, the AI assistant without a model, readable translation marks, short key rows, Check my slides in plain words)
    await part('r308b', 20, () => r308b({ call, evaluate, waitFor, sleep, press, check, problems, leavePage, page }));   // (round 308 B, the layouts' balance review: the bullet layouts' faint count, the question's faint question mark, the benchmark's rivals at 2.5:1 and its takeaway clear of the 95%, morph b's tinted main card; tests/ui_flows_r308b.mjs)
    await part('r287a', 8, () => r287a({ call, evaluate, waitFor, sleep, check, problems, startEditor }));   // (round 287, fixer A: Share and export opens with three cards and More formats..., Ctrl+K finds it for the folded copies; tests/ui_flows_r287a.mjs)
    await part('r287b', 2, () => r287b({ call, evaluate, waitFor, sleep, check, problems, startEditor, openPanel, page }));   // (round 287, fixer B: the Simple menus for a new browser, View › Show all menus, the All menus chip in Ctrl+K, a used feature's row, no tip toast over the AI assistant; tests/ui_flows_r287b.mjs)
    await part('r288b', 12, () => r288b({ call, evaluate, waitFor, sleep, check, problems, startEditor, leavePage, page, folder, press, click }));   // (round 288, fixer B: the Code layout lights its lines per click, First steps as actions, "code" finds Code first, no false Text does not fit for code, code parts named in the Animations tab, Theme and settings on Look, Share and export button weights; tests/ui_flows_r288b.mjs)
    await part('r290b', 6, () => r290b({ call, evaluate, waitFor, sleep, check, problems, startEditor, click }));   // (round 290, fixer B: code paste keeps lines and indents, Ctrl+A in a code line, Replace code, first click takes the code window, one title scale and close rule, the editor's toast, Animate's reason line and label, the Theme and colours sheet and Share and export widths; tests/ui_flows_r290b.mjs)
    await part('r292b', 8, () => r292b({ call, evaluate, waitFor, sleep, check, problems, startEditor, click }));   // (round 292 B: Place all freely, Group and Align on layout elements, auto Height, A+ after undo, slide-list speed, Chapter field, time chip, Simple menus More..., Share and export, smaller file fonts, draft question, Find bar, layout search, Zoom detail, Code layout; tests/ui_flows_r292b.mjs)
    await part('r289b', 5, () => r289b({ call, evaluate, waitFor, sleep, check, problems, startEditor, openPanel, page }));   // (round 289, fixer B: the question quoted and the ask field kept while Download / Not now waits, no ticking seconds; Bigger text / Smaller text without a model; Notes chip; the AI menu's note; the On-device AI window ~640 px; tests/ui_flows_r289b.mjs)
    await part('r291b', 7, () => r291b({ call, evaluate, waitFor, sleep, check, problems, startEditor, openPanel, page }));   // (round 291, fixer B: a command while the download card waits, "add a slide" without a model, "undo" twice, the outline preview's numbers, the From my notes tile, a fresh talk's file name; tests/ui_flows_r291b.mjs)
    await part('r293ai', 2, () => r293ai({ call, evaluate, waitFor, sleep, check, problems, startEditor, openPanel, page }));   // (round 293, the AI review: how-to and where-is with a text selected, the live line, a whole new talk, an instant result's row, the waiting card, the Try chips, focus after ×)
    await part('r295b', 16, () => r295b({ call, evaluate, waitFor, sleep, check, problems, startEditor, openPanel, page }));   // (round 295 B, the AI and Share review: no Hide chip first, one Try list, a guess said as one, add a slide in three languages, the panel's last model state, a one-slide talk, Save or Choose and save…, the Images badge, JPEG pictures, planned seconds and spotlight out of audience copies, one chosen card in New presentation, a missing slide said at start-up; tests/ui_flows_r295b.mjs)
    await part('r296b', 16, () => r296b({ call, evaluate, waitFor, sleep, press, check, problems, startEditor, page, click, drag, mouse }));   // (round 296 B, the editor's first ten minutes: drag out of the layout, typing after Insert, one theme name, toasts off the slide, Undo with the theme sheet, the slide menu, picked slides, chart data words, Esc, adding a picture)
    await part('zoom250', 1, async () => {
    // ---- Round 250: a laptop zoomed in (a mouse window at most 640 px wide) shows the slide's words large beside a small slide: 342x192 at 4 device px a CSS px (400%),
    //      words of 48 device px or more, no sideways scroll at 320, Tab goes slide, words, bar; the words follow Next and light up the click's lines; forced colours keep the rings;
    //      never in the presenter view, the editor or a narrated copy; Settings › Reading turns it off; 1366 is the normal page. Also P1 (the settings fields' ring in forced colours) and P4 (the search).
    const at = async (width, height, scale = 1) => { await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile: false }); await touchScreen(false); await sleep(700); };   // (a laptop with a mouse: no touch left by a part before)
    const state = () => evaluate(`(() => { const d = document.getElementById('deck'), t = document.querySelector('.phone-text'), s = document.getElementById('stage').getBoundingClientRect(), r = t && t.getClientRects().length ? t.getBoundingClientRect() : null;
      return { zoom: d.classList.contains('is-zoom-reading'), beside: d.classList.contains('is-zoom-beside'), phone: d.classList.contains('is-phone-view'), stage: [Math.round(s.left), Math.round(s.width)], words: r ? [Math.round(r.left), Math.round(r.width)] : null, size: t ? parseFloat(getComputedStyle(t.querySelector('p, h2') || t).fontSize) : 0 }; })()`);
    await at(342, 192, 4);
    if (!await freshPage()) { problems.push('zoom 250: the page did not start'); return; }
    await sleep(1200);
    let now = await state();
    check(now.zoom && now.beside && now.phone && now.words && now.stage[1] <= 342 * .42 && now.words[0] >= now.stage[1] - 1 && now.size * 4 >= 48, 'zoom 250: at 342x192 (400%) the words are not beside a small slide, or under 48 device px ' + JSON.stringify(now));
    if (!now.words) { problems.push('zoom 250: no words beside the slide at 342x192, so the rest of the part cannot run'); return; }
    check(await evaluate(`/Words beside the slide/.test((document.querySelector('.toast') || {}).textContent || '')`), 'zoom 250: the one-time tip did not say what happened');
    // round 251 P2, P5, P10: at 400% the start line is "Press → to start" and not huge, the slide takes 30% of a low window, the bar is slim, the tip is a slim line above the bar
    const low = await evaluate(`(() => { const start = document.querySelector('.phone-text .phone-start'), bar = document.querySelector('.controls').getBoundingClientRect(), toast = document.querySelector('.toast'), t = toast && toast.getBoundingClientRect();
      return { start: start ? [start.textContent.trim(), parseFloat(getComputedStyle(start).fontSize)] : null, share: document.getElementById('deck').style.getPropertyValue('--zoom-share'), bar: [Math.round(bar.top), Math.round(bar.height)], tip: t ? [Math.round(t.top), Math.round(t.bottom), Math.round(t.height)] : null }; })()`);
    check(low.start && /^Press \u2192 to start$/.test(low.start[0]) && low.start[1] <= 22, 'zoom 251 P2/P5: the first slide\'s line at 400% is not "Press → to start" at 22 px or less ' + JSON.stringify(low));
    check(low.share === '30%' && low.bar[1] <= 42, 'zoom 251 P2: a window under 260 px high does not give the slide 30% and a slim bar ' + JSON.stringify(low));
    check(low.tip && low.tip[1] <= low.bar[0] + 1 && low.tip[2] <= 32 && low.tip[0] >= 192 / 2, 'zoom 251 P10: the first-time tip is not a slim line just above the bar ' + JSON.stringify(low));
    // the words follow Next, and a click's lines light up
    const stepped = await evaluate(`[...document.querySelectorAll('#stage > section.scene')].find(s => s.querySelectorAll('li[data-reveal-step]').length >= 2 && !s.querySelector('.fx-quiz, .fx-poll'))?.dataset.name || ''`);
    await evaluate(`location.hash = ${JSON.stringify('#')} + ${JSON.stringify(stepped)}; 1`); await sleep(1200);
    const wordsLength = `(t => t ? t.textContent.length : -1)(document.querySelector('.phone-text'))`, before = await evaluate(wordsLength);   // (-1: no words box, which the checks below report)
    await evaluate(`document.body.focus(); 1`); await press('ArrowRight'); await sleep(900);
    const lit = await evaluate(`[...document.querySelectorAll('.phone-text .phone-now')].map(e => e.textContent.trim().slice(0, 30))`);
    check(stepped && before >= 0 && lit.length >= 1 && await evaluate(wordsLength) > before, 'zoom 250: the words did not follow a click on ' + stepped + ' or did not light up its lines ' + JSON.stringify(lit));
    check(await evaluate(`(e => getComputedStyle(e).borderLeftStyle === 'solid' && parseFloat(getComputedStyle(e).borderLeftWidth) >= 3)(document.querySelector('.phone-text .phone-now'))`), 'zoom 250: a lit line has no mark at its side');
    // round 251 FEATURE: Read aloud of the words (a stand-in voice): the row on top, each block its own utterance and language, the word being said underlined, Space pauses, the speed is kept, Next reads the new click, Alt+R stops
    await evaluate(`(() => { window.__spoken = []; window.__paused = false; window.__cancels = 0;
      const fake = { speak(u) { __spoken.push({ text: u.text, lang: u.lang, rate: u.rate }); window.__u = u; }, cancel() { __cancels++; }, pause() { __paused = true; }, resume() { __paused = false; }, getVoices() { return []; }, addEventListener() {}, removeEventListener() {} };
      Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: fake }); window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } }; })(); 1`);
    await evaluate(`location.hash = ${JSON.stringify('#')} + ${JSON.stringify(stepped)}; dispatchEvent(new Event('resize')); 1`); await sleep(900);
    const row = await evaluate(`(r => r ? [r === r.parentElement.firstElementChild, r.querySelector('.phone-read-go').textContent.trim(), r.querySelector('.phone-read-speed').hidden] : null)(document.querySelector('.phone-text > .phone-read'))`);
    check(row && row[0] && row[1] === 'Read aloud' && row[2], 'zoom 251: the words have no Read aloud button at their top ' + JSON.stringify(row));
    await evaluate(`(li => li && li.setAttribute('lang', 'fr'))(document.querySelector('.phone-text li')); document.querySelector('.phone-read-go').click(); 1`); await sleep(200);
    const first = await evaluate(`(() => { const u = window.__u; if (!u) return null; u.onstart(); const word = u.text.split(/\\s/)[0]; u.onboundary({ name: 'word', charIndex: 0, charLength: word.length }); const s = document.querySelector('.phone-text .is-spoken');
      return { text: u.text.slice(0, 40), rate: u.rate, word, spoken: s ? s.textContent : '', underline: s ? getComputedStyle(s).textDecorationLine : '', button: document.querySelector('.phone-read-go').textContent.trim(), speed: !document.querySelector('.phone-read-speed').hidden }; })()`);
    check(first && first.spoken === first.word && /underline/.test(first.underline) && first.rate === 1 && first.button === 'Stop reading' && first.speed, 'zoom 251: Read aloud does not underline the word being said, or the row does not offer Stop and the speed ' + JSON.stringify(first));
    const langs = await evaluate(`(() => { for (let i = 0; i < 40 && window.__u; i++) { const before = __spoken.length; __u.onend(); if (__spoken.length === before) break; } return __spoken.map(u => u.lang); })()`);
    check(langs.includes('fr') && langs.some(lang => lang !== 'fr'), 'zoom 251: a block in French is not its own utterance in French ' + JSON.stringify(langs));
    await evaluate(`document.querySelector('.phone-read-go').click(); 1`); await sleep(150);   // (off, then on again from the start: the reading is live for Space)
    await evaluate(`__spoken = []; document.querySelector('.phone-read-go').click(); document.activeElement.blur(); document.body.focus(); 1`); await sleep(150);
    const slideBefore = await evaluate(`location.hash + ':' + (document.getElementById('slideCounter').textContent || '')`);
    await press(' '); await sleep(250);
    check(await evaluate(`__paused === true`) && await evaluate(`location.hash + ':' + (document.getElementById('slideCounter').textContent || '')`) === slideBefore, 'zoom 251: Space while the words are read does not pause, or it moved the talk');
    await press(' '); await sleep(250);
    check(await evaluate(`__paused === false`), 'zoom 251: Space again does not go on reading');
    await evaluate(`document.querySelector('.phone-read-speed').click(); 1`); await sleep(200);
    const speed = await evaluate(`[document.querySelector('.phone-read-speed').textContent.trim(), __spoken[__spoken.length - 1].rate, Object.entries(localStorage).filter(([k]) => /readAloud$/.test(k)).map(([, v]) => v).join()]`);
    check(speed[0] === '1.25\u00d7' && speed[1] === 1.25 && /1\.25/.test(speed[2]), 'zoom 251: the speed button does not go to 1.25× and keep it ' + JSON.stringify(speed));
    await evaluate(`document.body.focus(); 1`); await press('ArrowRight'); await sleep(900);
    const next = await evaluate(`(() => { const now = [...document.querySelectorAll('.phone-text .phone-now')].map(e => e.textContent.replace(/\\s+/g, ' ').trim()); const last = __spoken[__spoken.length - 1]; return { now, said: last && last.text.replace(/\\s+/g, ' ').trim(), rate: last && last.rate }; })()`);
    check(next.now.length && next.said && next.now.some(line => line.includes(next.said.slice(0, 12))) && next.rate === 1.25, 'zoom 251: Next while reading does not read the new click\'s lines at the kept speed ' + JSON.stringify(next));
    await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'r', code: 'KeyR', windowsVirtualKeyCode: 82, modifiers: 1 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'r', code: 'KeyR', windowsVirtualKeyCode: 82, modifiers: 1 }); await sleep(300);
    check(await evaluate(`document.querySelector('.phone-read-go').textContent.trim() === 'Read aloud' && !document.querySelector('.phone-text .is-spoken')`), 'zoom 251: Alt+R does not stop Read aloud of the words');
    await evaluate(`localStorage.removeItem(Object.keys(localStorage).find(k => /readAloud$/.test(k)) || 'x'); 1`);
    // Tab order: the slide (its picture button), then the words, then the bar
    await evaluate(`document.activeElement && document.activeElement.blur(); document.body.focus(); 1`);
    const order = [];
    for (let i = 0; i < 4; i++) { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 }); await sleep(150); order.push(await evaluate(`(e => e.classList.contains('phone-open-slide') ? 'slide' : e.classList.contains('phone-text') ? 'words' : e.closest('.controls') ? 'bar' : e.id || e.className || e.tagName)(document.activeElement)`)); }
    const firstWords = order.indexOf('words'), firstBar = order.indexOf('bar');
    check(order[0] === 'slide' && firstWords > 0 && firstBar > firstWords, 'zoom 250: Tab does not go slide, words, bar ' + JSON.stringify(order));
    // forced colours: the words' ring and a Settings field's ring (P1) stay
    await call('Emulation.setEmulatedMedia', { features: [{ name: 'forced-colors', value: 'active' }, { name: 'prefers-reduced-motion', value: 'no-preference' }] }); await sleep(300);
    await evaluate(`document.querySelector('.phone-text').focus({ focusVisible: true }); 1`);
    const ring = await evaluate(`(e => [getComputedStyle(e).outlineStyle, parseFloat(getComputedStyle(e).outlineWidth)])(document.querySelector('.phone-text'))`);
    check(ring[0] !== 'none' && ring[1] >= 2, 'zoom 250: the words lose their focus ring in forced colours ' + JSON.stringify(ring));
    await emulateScheme('');
    // no sideways scroll at 320 px
    await at(320, 180, 4);
    check(await evaluate(`document.documentElement.scrollWidth <= innerWidth && (t => t.scrollWidth <= t.clientWidth + 1)(document.querySelector('.phone-text'))`), 'zoom 250: the page or the words scroll sideways at 320 px');
    // a window higher than wide: the words under the slide
    await at(400, 700, 2);
    await evaluate(`window.__outerKept = window.__outerKept || { outerWidth: Object.getOwnPropertyDescriptor(window, 'outerWidth'), outerHeight: Object.getOwnPropertyDescriptor(window, 'outerHeight') }; Object.defineProperty(window, 'outerWidth', { configurable: true, get: () => innerWidth * 2 }); Object.defineProperty(window, 'outerHeight', { configurable: true, get: () => innerHeight * 2 }); dispatchEvent(new Event('resize')); 1`); await sleep(600);   // (round 251: the zoom is the smaller of the two ratios: a window higher than wide at 200% is a high window too)
    now = await state();
    check(now.zoom && !now.beside && now.words && now.words[0] === 0 && now.stage[1] >= 399, 'zoom 250: a narrow, high window does not put the words under the slide ' + JSON.stringify(now));
    await evaluate(`(d => { for (const k of ['outerWidth', 'outerHeight']) { if (d && d[k]) Object.defineProperty(window, k, d[k]); else delete window[k]; } })(window.__outerKept); dispatchEvent(new Event('resize')); 1`); await sleep(300);
    // never in a narrated copy
    await at(640, 360, 2);
    await evaluate(`document.getElementById('deck').setAttribute('data-narrated', ''); dispatchEvent(new Event('resize')); 1`); await sleep(600);
    check(!(await state()).zoom, 'zoom 250: a narrated copy shows the words beside the slide');
    await evaluate(`document.getElementById('deck').removeAttribute('data-narrated'); dispatchEvent(new Event('resize')); 1`); await sleep(600);
    check((await state()).zoom, 'zoom 250: 640x360 (200% of 1280x720) does not show the words beside the slide');
    // a narrow window at 100 % (its outer width the same as its inner width) is no zoom: the normal page
    await evaluate(`window.__outer = Object.getOwnPropertyDescriptor(window, 'outerWidth'); Object.defineProperty(window, 'outerWidth', { configurable: true, get: () => innerWidth }); dispatchEvent(new Event('resize')); 1`); await sleep(600);
    check(!(await state()).zoom, 'zoom 250: a narrow window at 100 % (outer width = inner width) shows the words beside the slide');
    await evaluate(`if (window.__outer) Object.defineProperty(window, 'outerWidth', window.__outer); else delete window.outerWidth; dispatchEvent(new Event('resize')); 1`); await sleep(600);
    check((await state()).zoom && await evaluate(`outerWidth > innerWidth`), 'zoom 250: back at 200 % the words beside the slide did not come back');
    // round 251 P1: 200% on a 1366 laptop (683 px wide) shows the words; P3: docked developer tools (only the width narrowed) do not; P4: Firefox (no zoom signal) by a small window
    await at(683, 330, 2);
    check((await state()).zoom, 'zoom 251 P1: 683x330 (200% of a 1366 laptop) does not show the words beside the slide');
    await evaluate(`Object.defineProperty(window, 'outerHeight', { configurable: true, get: () => innerHeight + 90 }); dispatchEvent(new Event('resize')); 1`); await sleep(600);
    check(!(await state()).zoom, 'zoom 251 P3: a window only narrowed (docked developer tools at 100%) shows the words beside the slide');
    await evaluate(`(d => { for (const k of ['outerWidth', 'outerHeight']) { if (d && d[k]) Object.defineProperty(window, k, d[k]); else delete window[k]; } })(window.__outerKept); dispatchEvent(new Event('resize')); 1`); await sleep(300);
    await call('Emulation.setUserAgentOverride', { userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:140.0) Gecko/20100101 Firefox/140.0' });
    await evaluate(`Object.defineProperty(window, 'outerWidth', { configurable: true, get: () => innerWidth + 16 }); Object.defineProperty(window, 'outerHeight', { configurable: true, get: () => innerHeight + 70 }); dispatchEvent(new Event('resize')); 1`); await sleep(600);
    check((await state()).zoom, 'zoom 251 P4: Firefox at 200% (683x330, no zoom signal) does not show the words beside the slide');
    await at(683, 520, 2); await evaluate(`dispatchEvent(new Event('resize')); 1`); await sleep(400);
    check(!(await state()).zoom, 'zoom 251 P4: Firefox in a window 520 px high shows the words beside the slide');
    await call('Emulation.setUserAgentOverride', { userAgent: '' });
    await evaluate(`(d => { for (const k of ['outerWidth', 'outerHeight']) { if (d && d[k]) Object.defineProperty(window, k, d[k]); else delete window[k]; } })(window.__outerKept); dispatchEvent(new Event('resize')); 1`);
    await at(640, 360, 2);
    const bar = await evaluate(`(([b, c, p]) => ({ bar: [Math.round(b.left), Math.round(b.right)], counter: Math.round(c.left), back: Math.round(p.right) }))(['chapterBar', 'slideCounter', 'btnPrevious'].map(id => document.getElementById(id).getBoundingClientRect()))`);
    check(bar.bar[0] >= bar.back && bar.bar[1] <= bar.counter, 'zoom 250: the progress strip runs under Back or the slide number in the slim bar ' + JSON.stringify(bar));
    // Settings › Reading: the switch (found by "text size"), off turns the layout off at once, on again brings it back; P4: colour and color find the same
    await evaluate(`document.body.focus(); 1`); await press('s'); await sleep(900);
    check(await evaluate(`!document.querySelector('.settings-panel').hidden`), 'zoom 250: S did not open Settings with the words beside the slide');
    const search = async words => { await evaluate(`(i => { i.value = ${JSON.stringify(words)}; i.dispatchEvent(new Event('input', { bubbles: true })); })(document.getElementById('settingsSearch')); 1`); await sleep(500); return evaluate(`[...document.querySelectorAll('#settingsSections section')].filter(c => c.getClientRects().length && !c.classList.contains('is-filtered-out')).map(c => c.id || c.querySelector('h3')?.dataset.ui)`); };
    for (const words of ['text size', 'font size', 'larger', 'zoom']) { const found = await search(words); check(found.includes('readingSection'), 'zoom 250 P4: the settings search for "' + words + '" does not find Reading ' + JSON.stringify(found)); }
    const colour = await search('colour'), color = await search('color'), grey = await search('grey'), gray = await search('gray');
    check(colour.length >= 2 && JSON.stringify(colour) === JSON.stringify(color) && JSON.stringify(grey) === JSON.stringify(gray), 'zoom 250 P4: colour and color (or grey and gray) find different settings ' + JSON.stringify({ colour, color, grey, gray }));
    await search('');
    await call('Emulation.setEmulatedMedia', { features: [{ name: 'forced-colors', value: 'active' }, { name: 'prefers-reduced-motion', value: 'no-preference' }] }); await sleep(300);
    await evaluate(`document.querySelector('#settingsNav [data-page="talk"]').click(); document.querySelectorAll('.settings-card details').forEach(d => { d.open = true; }); 1`); await sleep(200);   // (round 253: the fields are on Talk, not Quick)
    const field = await evaluate(`(e => { if (!e) return ['no field']; e.focus(); return [document.activeElement === e, getComputedStyle(e).outlineStyle, parseFloat(getComputedStyle(e).outlineWidth), e.id]; })([...document.querySelectorAll('.settings-card input:is([type="number"], [type="text"], :not([type])), .settings-card select')].find(e => e.getClientRects().length))`);
    check(field[0] === true && field[1] !== 'none' && field[2] >= 2, 'zoom 250 P1: a Settings field has no focus ring in forced colours ' + JSON.stringify(field));
    await emulateScheme('');
    await search('words beside');
    const box = await evaluate(`(b => b ? [b.checked, b.getClientRects().length > 0] : null)(document.getElementById('zoomReading'))`);
    check(box && box[0] && box[1], 'zoom 250: Settings › Reading has no switch "At high zoom: words beside the slide", on by default ' + JSON.stringify(box));
    await evaluate(`document.getElementById('zoomReading').click(); 1`); await sleep(500);
    check(!(await state()).zoom, 'zoom 250: the switch off did not turn the words beside the slide off');
    await evaluate(`document.getElementById('zoomReading').click(); 1`); await sleep(500);
    check((await state()).zoom, 'zoom 250: the switch on did not bring the words back');
    await search(''); await press('Escape'); await sleep(500);
    // never in the editor or the presenter view
    await press('e'); await waitFor(`!!document.querySelector('.editor-canvas')`, 15000); await sleep(1200);
    check(await evaluate(`!getComputedStyle(document.querySelector('.phone-text')).display.includes('flex')`), 'zoom 250: the words beside the slide show in the editor');
    await press('Escape'); await evaluate(`(b => b && b.click())([...document.querySelectorAll('.editor button')].find(b => /^(Close|Done)/.test(b.textContent.trim()) && b.closest('.editor-bar, .editor-menubar, .editor-top')))`); await sleep(400);
    if (!await freshPage()) { problems.push('zoom 250: the page did not start again'); return; }
    await sleep(900); await evaluate(`document.body.focus(); 1`); await press('p'); await sleep(1500);
    check(await evaluate(`document.getElementById('deck').classList.contains('is-presenter')`) && !(await state()).zoom, 'zoom 250: the presenter view shows the words beside the slide');
    // back at 1366: the normal page
    if (!await freshPage()) { problems.push('zoom 250: the page did not start a third time'); return; }
    await at(1366, 768, 1); await sleep(500);
    now = await state();
    check(!now.zoom && !now.phone && now.stage[1] > 1300, 'zoom 250: back at 1366x768 the page is not the normal one ' + JSON.stringify(now));
    // round 251 P6: a click's line in another language is said in that language (a span with its lang in the live region)
    const stepSlide = await evaluate(`[...document.querySelectorAll('#stage > section.scene')].find(s => [...s.querySelectorAll('[data-reveal-step="1"]')].some(e => e.textContent.trim().length > 3) && !s.querySelector('.fx-quiz, .fx-poll'))?.dataset.name || ''`);
    await evaluate(`location.hash = ${JSON.stringify('#')} + ${JSON.stringify(stepSlide)}; 1`); await sleep(1200);
    await evaluate(`(e => { e.setAttribute('lang', 'fr'); })([...document.querySelectorAll('#stage > section.scene.is-active [data-reveal-step="1"]')].find(e => e.textContent.trim().length > 3)); document.body.focus(); 1`);
    await press('ArrowRight'); await sleep(500);
    const said = await evaluate(`[...document.querySelectorAll('[role="status"][aria-live="polite"]')].map(r => r.innerHTML).filter(h => /lang="fr"/.test(h)).map(h => h.slice(0, 120))`);
    check(said.length === 1 && /<span lang="fr">/.test(said[0]), 'zoom 251 P6: a click\'s line in French is not said in French ' + JSON.stringify({ stepSlide, said }));
    // P7: reduced transparency: the bar and its strip are solid, no blur
    await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-transparency', value: 'reduce' }] }); await sleep(300);
    const glass = await evaluate(`[...document.querySelectorAll('.controls, .controls .chapter-bar')].map(e => { const st = getComputedStyle(e); return [st.backdropFilter, st.backgroundColor]; })`);
    check(glass.length === 2 && glass.every(([blur, colour]) => blur === 'none' && !/rgba\(.*,\s*0?\.\d+\)$/.test(colour) && !/ \/ /.test(colour)), 'zoom 251 P7: with reduced transparency the bar is still see-through or blurred ' + JSON.stringify(glass));
    await call('Emulation.setEmulatedMedia', { features: [] }); await sleep(200);
    // P8: the settings search finds a plural ("animations") and "screen reader"; P9: Tab goes search, chips, Close, then the page tabs, and back
    await evaluate(`document.body.focus(); 1`); await press('s'); await sleep(900);
    const found = async words => { await evaluate(`(i => { i.value = ${JSON.stringify(words)}; i.dispatchEvent(new Event('input', { bubbles: true })); })(document.getElementById('settingsSearch')); 1`); await sleep(500); return evaluate(`[...document.querySelectorAll('#settingsSections section')].filter(c => c.getClientRects().length && !c.classList.contains('is-filtered-out')).map(c => c.id || c.querySelector('h3')?.dataset.ui)`); };
    const animations = await found('animations'), reader = await found('screen reader');
    check(animations.includes('settings.calmHeading') && reader.includes('readingSection'), 'zoom 251 P8: the settings search for "animations" or "screen reader" misses its card ' + JSON.stringify({ animations, reader }));
    await found(''); await evaluate(`document.querySelector('#settingsNav button[data-page=look]').click(); document.getElementById('settingsSearch').focus(); 1`); await sleep(300);   // (round 255: Quick shows no chips (its tiles say the states): the order is checked on a page with chips)
    const tab = async back => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9, modifiers: back ? 8 : 0 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9, modifiers: back ? 8 : 0 }); await sleep(100); return evaluate(`(e => e.getAttribute('role') === 'tab' ? 'tab' : e.id === 'btnCloseSettings' ? 'close' : e.closest('#settingsNow') ? 'chip' : e.id === 'settingsSearch' ? 'search' : e.closest('.settings-page') ? 'page' : e.id || e.className)(document.activeElement)`); };
    const forward = []; for (let i = 0; i < 12; i++) { forward.push(await tab(false)); if (forward[forward.length - 1] === 'page') break; }
    const chips = forward.filter(name => name === 'chip').length, closeAt = forward.indexOf('close'), tabAt = forward.indexOf('tab');
    check(chips >= 1 && forward[0] === 'chip' && closeAt === chips && tabAt === closeAt + 1 && forward[tabAt + 1] === 'page', 'zoom 251 P9: Tab from the search does not go chips, Close, the page tab, then the page ' + JSON.stringify(forward));
    const backward = [await tab(true), await tab(true)];
    check(backward[0] === 'tab' && backward[1] === 'close', 'zoom 251 P9: Shift+Tab does not go back the same way ' + JSON.stringify(backward));
    await press('Escape'); await sleep(500);
    // P11: at 568x320 (a dense strip: the keyboard reaches its segments), a chapter tip near the window's edge stays inside the window
    await at(568, 320, 1);
    await evaluate(`window.__outerKept = window.__outerKept || { outerWidth: Object.getOwnPropertyDescriptor(window, 'outerWidth'), outerHeight: Object.getOwnPropertyDescriptor(window, 'outerHeight') }; Object.defineProperty(window, 'outerWidth', { configurable: true, get: () => innerWidth }); Object.defineProperty(window, 'outerHeight', { configurable: true, get: () => innerHeight }); dispatchEvent(new Event('resize')); 1`); await sleep(600);
    const tips = [];
    for (const at of [1, 2, 3, -3, -2]) {
      tips.push(await evaluate(`(() => { const all = document.querySelectorAll('#chapterBar > .chapter-item > button'), b = all[${at} < 0 ? all.length + ${at} : ${at}]; if (!b) return null; b.focus({ focusVisible: true }); const t = b.querySelector('.chapter-tip').getBoundingClientRect(); return [Math.round(t.left), Math.round(t.right), innerWidth]; })()`));
      await sleep(80);
    }
    check(tips.length >= 4 && tips.every(t => t && t[0] >= 0 && t[1] <= t[2]), 'zoom 251 P11: a chapter tip runs off the window at 568x320 ' + JSON.stringify(tips));
    await evaluate(`(d => { for (const k of ['outerWidth', 'outerHeight']) { if (d && d[k]) Object.defineProperty(window, k, d[k]); else delete window[k]; } })(window.__outerKept); 1`);
    await at(1366, 768, 1);
    await evaluate(`try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} 1`);
    await viewport(1366, 768);
    });
    if (errors.length) problems.push('script errors: ' + errors.slice(0, 3).join(' | '));
  }
} finally {
  await close();
  rmSync(folder, { recursive: true, force: true });
}
console.log(`ui_flows: ${partsRun} flows, ${problems.length} problems`);
problems.forEach(problem => console.log('  ' + problem));
if (problems.length) process.exitCode = 1;
setTimeout(() => process.exit(process.exitCode || 0), 2000).unref();   // (a part may leave a timer or socket open: the run is over, so the process ends by itself, never at the 10-minute limit)
