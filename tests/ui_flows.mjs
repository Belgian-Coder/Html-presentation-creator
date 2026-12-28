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
//  32z5. Round 310 A (r310a, tests/ui_flows_r310a.mjs): the files the product writes: Carousel and Pictures follow All slides, the reading version's chapter slides, the print copies' PDF names, the handout's layout and notes.
//  32z6. Round 310 B (r310b, tests/ui_flows_r310b.mjs): a newcomer's first minutes: Next lit on a first visit's first slide (nothing moves), Find a setting without an accent ring before a key, Advanced ends with Reset, one light or dark name, the welcome at the editor's first open.
//  32z7. Round 314 (r314, tests/ui_flows_r314.mjs): a deleted slide leaves data-optional-chapters, a cut slide pasted again joins its talk version again; cut-undo-paste is a copy, cut-paste-undo-paste is still the move.
//  32z8. Round 315 (r315, tests/ui_flows_r315.mjs): Back to where I was on the same slide at another click, a click between the rows of the slide list keeps it open, a line being drawn stays on its slide.
//  32z9. Round 316 (r316, tests/ui_flows_r316.mjs): words and buttons that were cut off or covered: the presenter view on a phone and in a tall window, the + in a phone's slide list, the buttons of Share and export.
//  32za. Round 318 (r318, tests/ui_flows_r318.mjs): a language in the address gives way to the choice in Settings, the line under Slides to output, Redo after a click on a handle.
//  32zb. Round 319 (r319, tests/ui_flows_r319.mjs): Find over a line break, Duplicate with an element's own rules, a cancelled drag of a number.
//  32ze. (r336b, tests/ui_flows_r336b.mjs): the audience, review and narrated copies the editor writes are opened and work; Update all changes the block's other use.
//  32zg. (r338, tests/ui_flows_r338.mjs): a browser extension's additions to the page are no part of the file: the draft is still offered and holds none of them.
//  32zf. (r337, tests/ui_flows_r337.mjs): the first Save into the open file, which the browser empties when it is picked, is a real save: same deck id, no draft offered.
//  32zd. Round 336 (r336, tests/ui_flows_r336.mjs): unsaved work comes back after a reload, review comments come in once, a PowerPoint file becomes slides.
//  32zc. Round 320 (r320, tests/ui_flows_r320.mjs): a theme that is only tried out, Talk versions, a marked Share card.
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
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { launch, sleep, timed } from '../.claude/skills/animated-presentation/scripts/browser.mjs';
import { quiet } from './quiet.mjs';
import { flowRunner } from './flow_runner.mjs';
import { captions, editor, share } from './ui_flows_basics.mjs';
import { final221, rows223, repeat223, settings222, presenter, presenter226, present227, presenterReduced235, settings224, editor225, focus225, wow225, editor226, check226, final226 } from './ui_flows_r221_226.mjs';
import { final227, editor227, settings228, editor228, editor229, presenter228, slides229, presenter229, final229 } from './ui_flows_r227_229.mjs';
import { presenter230, editor230, final230, english231, a11y232, final231, assistant232, assistant233, local232, layout233 } from './ui_flows_r230_233.mjs';
import { goto234, viewer234, skill235, pictures236, pack236, editor237, presenter237, startup237 } from './ui_flows_r234_237.mjs';
import { editor239, final239, cards239, editor241, editor242, editor243 } from './ui_flows_editor239_243.mjs';
import { present241, present243, present242, final237 } from './ui_flows_present241_243.mjs';
import { ai241, phone242, ai242, ai243, ai244 } from './ui_flows_ai241_244.mjs';
import { ai245, ai246, ai247 } from './ui_flows_ai245_247.mjs';
import { final242, final243, editor244, editor245 } from './ui_flows_editor244_245.mjs';
import { editor246, editor247, editor249, editor250 } from './ui_flows_editor246_250.mjs';
import { present244, present245, present246, present247 } from './ui_flows_present244_247.mjs';
import { demo15 } from './ui_flows_demo.mjs';
import { b62 } from './ui_flows_b62.mjs';
import { present249, present250, present251 } from './ui_flows_present249_251.mjs';
import { fixes249, a11y252, zoom250 } from './ui_flows_r249_252.mjs';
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
import { r310a } from './ui_flows_r310a.mjs';
import { r310b } from './ui_flows_r310b.mjs';
import { r314 } from './ui_flows_r314.mjs';
import { r315 } from './ui_flows_r315.mjs';
import { r316 } from './ui_flows_r316.mjs';
import { r318 } from './ui_flows_r318.mjs';
import { r319 } from './ui_flows_r319.mjs';
import { r320 } from './ui_flows_r320.mjs';
import { r336 } from './ui_flows_r336.mjs';
import { r336b } from './ui_flows_r336b.mjs';
import { r337 } from './ui_flows_r337.mjs';
import { r338 } from './ui_flows_r338.mjs';
import { r346 } from './ui_flows_r346.mjs';
import { b205 } from './ui_flows_b205.mjs';
import { b122 } from './ui_flows_b122.mjs';
import { b151 } from './ui_flows_b151.mjs';
import { b181 } from './ui_flows_b181.mjs';
import { b164 } from './ui_flows_b164.mjs';
import { b134 } from './ui_flows_b134.mjs';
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

const worker = process.argv.includes('--worker');   // (test.py's work pool: parts by name on stdin, see tests/flow_runner.mjs)
const { call: browserCall, evaluate, waitFor, errors, close, send } = await launch({ width: 1366, height: 768, minutes: 180 });   // (a worker lives the whole browser phase: test.py stops a part that takes too long; a direct run of many parts takes as long as they need on a loaded machine, B205)
const problems = [];
const runner = flowRunner({ label: 'ui_flows', onlyEnv: 'UI_FLOWS_ONLY', problems, errors, browser: browserCall, evaluate, freshStart: () => freshPage(), beforePart: resetBrowser });   // (freshPage is defined below; it runs only once the parts run)
const call = runner.call;
/** Before each part: what a part before it may have left switched in the browser (scripts off, offline, another browser's name) is put back, also when it stopped half way. */
let firstUserAgent;
async function resetBrowser() {
  firstUserAgent ??= await evaluate('navigator.userAgent').catch(() => undefined);
  await browserCall('Emulation.setScriptExecutionDisabled', { value: false }).catch(() => {});
  await browserCall('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }).catch(() => {});
  if (firstUserAgent) await browserCall('Emulation.setUserAgentOverride', { userAgent: firstUserAgent }).catch(() => {});
}
/** A touch screen with five touch points (true) or none (false). Never { enabled: false, maxTouchPoints: 0 }: Chrome refuses a count of 0, and the touch screen stayed on for the parts after (round 250). */
const touchScreen = on => call('Emulation.setTouchEmulationEnabled', on ? { enabled: true, maxTouchPoints: 5 } : { enabled: false }).then(r => { if (r && r.error) throw new Error('touch emulation: ' + r.error.message); return r; });
/** Emulates a desktop screen of width x height (one device pixel a CSS pixel, no touch). */
const viewport = (width, height) => call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
/** After an input: until the page is quiet (round 311), at least a tenth of `ms` and at most `ms` (the fixed pause this was before). */
const settled = async ms => { const began = Date.now(); await sleep(Math.round(ms / 10)); await Promise.race([quiet(evaluate, Math.max(1, ms - (Date.now() - began)), 1), new Promise(done => setTimeout(done, ms + 200))]); };
/** Presses one key (a letter, or a name in KEYS). */
const press = async k => { const code = KEYS[k] ? k : 'Key' + k.toUpperCase(); await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: k, code, windowsVirtualKeyCode: KEYS[k] || k.toUpperCase().charCodeAt(0) }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: KEYS[k] || k.toUpperCase().charCodeAt(0) }); await settled(120); };
/** The middle of the element `selector` finds (a JS expression), or null. */
const middle = selector => evaluate(`(e => { if (!e) return null; e.scrollIntoView({ block: 'center', behavior: 'instant' }); const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, r.height]; })(${selector})`);
/** A mouse event at x, y. */
const mouse = (type, x, y, extra = {}) => call('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1, ...extra });
/** A real mouse click on what `selector` finds; false when nothing is there. */
const click = async selector => { const at = await middle(selector); if (!at) return false; await mouse('mouseMoved', at[0], at[1], { button: 'none' }); await mouse('mousePressed', at[0], at[1]); await mouse('mouseReleased', at[0], at[1]); await settled(400); return true; };
/** A mouse drag in `steps` moves. */
async function drag(x1, y1, x2, y2, steps = 20) {
  await mouse('mouseMoved', x1, y1, { button: 'none' }); await mouse('mousePressed', x1, y1);
  for (let i = 1; i <= steps; i++) { await mouse('mouseMoved', x1 + (x2 - x1) * i / steps, y1 + (y2 - y1) * i / steps, { buttons: 1 }); await sleep(16); }
  await mouse('mouseReleased', x2, y2); await sleep(500);
}
/** Sets the emulated colour scheme ('' = the device's) and keeps animations on: setEmulatedMedia replaces the whole feature list, and dropping reduced-motion lets the machine's own setting leak into the parts after. */
const emulateMedia = (scheme, motion) => call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: scheme }, { name: 'prefers-reduced-motion', value: motion }] });
const emulateScheme = value => emulateMedia(value, 'no-preference');
const check = (ok, text) => { if (!ok) problems.push(text); return !!ok; };
const part = runner.part;   // (part(name, group, body): tests/flow_runner.mjs runs them: in order, one shard (--shard i/n: group g goes to shard g % n), UI_FLOWS_ONLY=a,b, or as a worker of test.py; each part ends with its own page state: parts do not lean on each other)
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
  if (!await timed('loads', async () => { await leavePage(url); return waitFor(PAGE_STARTED, 60000); })) { problems.push('fresh page: the presentation did not start at ' + url.split('/').pop()); return false; }
  const drafts = await dropDrafts(), kept = await evaluate(`Object.keys(sessionStorage).filter(key => !/\\.talkPlace$/.test(key))`), clean = drafts && !kept.length;
  if (!clean) problems.push('fresh page: a draft or a kept place of the part before is still there ' + JSON.stringify({ draftLeft: !drafts, session: kept }));
  return clean;
}
// The AI assistant parts' helpers: the editor opened at a size (touch or not), the panel opened, an element's box, a request asked (true when a proposal came).
const startEditor = async (width, height, touch, file = page, slide = '', query = '', firstRun = false, menus = 'full') => {
  await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: !!touch });
  await call('Emulation.setTouchEmulationEnabled', { enabled: !!touch, maxTouchPoints: 5 });
  if (!await freshPage(pathToFileURL(resolve(file)).href + query)) return false;
  if (!firstRun) await evaluate(`try { localStorage.setItem('presentation-editor.notes-pane', JSON.stringify({ open: false, height: 0, v: 2 })); } catch (e) {} 1`);
  if (!firstRun && menus) await evaluate(`try { localStorage.setItem('presentation-editor.toured', '1'); } catch (e) {} 1`);   // (round 311: the start screen (Welcome) only for the parts that test a first run; Escape closed it in every other part. Not with menus null: an earlier editor key makes a new browser's menus Full)   // (round 256: the notes row opens by itself the first time on a roomy window; the parts expect it closed unless they ask for the first run)
  await evaluate(menus ? `try { localStorage.setItem('presentation-editor.mode', ${JSON.stringify(menus)}); } catch (e) {} 1` : `try { localStorage.removeItem('presentation-editor.mode'); } catch (e) {} 1`);   // (round 287: the parts test the editor with all menus; menus null: as a new browser, which gets the Simple menus)
  if (slide) { await evaluate(`location.hash = ${JSON.stringify('#' + slide)}; 1`); await waitFor(`document.querySelector('#stage > section.scene.is-active')?.dataset.name === ${JSON.stringify(slide)}`, 800); }
  await quiet(evaluate, slide ? 1800 : 1000); await evaluate(`document.body.focus(); 1`); await press('e');   // (round 310: until the page is quiet, at most the old pauses, instead of always 0.8 s + 1 s)
  if (await waitFor(`!!document.querySelector('.draft-ask') || !!document.querySelector('.editor-menubar [data-menu-id]') || !!document.querySelector('.editor-bar')`, 30000)) await evaluate(`(b => b && b.click())(document.querySelector('.draft-ask .draft-ask-buttons button:last-child')); 1`);
  if (!await waitFor(`!!document.querySelector('.editor-canvas')`, 30000)) return false;
  await quiet(evaluate, 1500, 8); if (await evaluate(`!!document.querySelector('.welcome-tile')`)) { await press('Escape'); await quiet(evaluate, 600); }   // (round 310: the opening's steps (one a frame: start screen, list, panel, versions, What's new) and their entrances done, at most the old 1.5 s; the start screen's leaving, at most the old 0.6 s)
  return true;
};
const openPanel = async () => {
  if (await evaluate(`!!document.querySelector('.editor-menubar [data-menu-id="ai"]')`)) { await evaluate(`document.querySelector('[data-menu-id="ai"]').click(); 1`); await sleep(400); await evaluate(`document.querySelector('[data-command="ai-assistant"]')?.click(); 1`); }
  else { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers: 2, key: 'k', code: 'KeyK', windowsVirtualKeyCode: 75 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers: 2, key: 'k', code: 'KeyK', windowsVirtualKeyCode: 75 }); await sleep(500); await call('Input.insertText', { text: 'AI assistant' }); await sleep(500); await press('Enter'); }
  const shown = await waitFor(`!!document.querySelector('.editor-assistant:not([hidden])')`, 5000);
  await quiet(evaluate, 600);   // (the panel's short entrance: until it has run, at most the old 0.6 s)
  return shown;
};
const rect = selector => evaluate(`(e => e ? JSON.parse(JSON.stringify(e.getBoundingClientRect())) : null)(document.querySelector(${JSON.stringify(selector)}))`);
const askNow = async text => { await evaluate(`document.querySelector('.editor-assistant textarea').focus(); 1`); await evaluate(`(t => { t.value = ${JSON.stringify(text)}; t.dispatchEvent(new Event('input', { bubbles: true })); })(document.querySelector('.editor-assistant textarea')); 1`); await evaluate(`document.querySelector('.editor-assistant [data-ai="ask"]').click(); 1`); return waitFor(`!!document.querySelector('.editor-assistant [data-ai="apply"]')`, 12000); };

/** What every part gets: the page, the browser and the helpers above (the parts in tests/ui_flows_*.mjs take what they use). */
const ctx = { here, page, folder, FAKE_SPEECH, FAKE_TRANSLATOR, FAKE_ASSISTANT, PAGE_STARTED, KEYS, call, evaluate, waitFor, errors, send, problems, touchScreen, viewport, press, middle, mouse, click, drag, emulateMedia, emulateScheme, check, slideIndex, dropDrafts, leavePage, freshPage, startEditor, openPanel, rect, askNow };
try {
  if (Number(process.env.UI_FLOWS_CPU) > 1) await call('Emulation.setCPUThrottlingRate', { rate: Number(process.env.UI_FLOWS_CPU) });   // (UI_FLOWS_CPU=6: a slow machine, to bring out races that a busy full run shows now and then)
  await call('Page.addScriptToEvaluateOnNewDocument', { source: FAKE_SPEECH });
  await call('Page.addScriptToEvaluateOnNewDocument', { source: `try { if (!localStorage.getItem('presentation-editor.mode')) localStorage.setItem('presentation-editor.mode', 'full'); } catch (e) {}` });   // (round 287: every part tests the editor with all menus, as before; startEditor(..., menus null) starts as a new browser, with the Simple menus)
  await call('Page.setInterceptFileChooserDialog', { enabled: true });   // (Insert › Picture opens the file chooser: none shows)
  await call('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: folder });
    await part('captions', 14, () => captions(ctx));
    await part('editor', 15, () => editor(ctx));
    await part('share', 12, () => share(ctx));
    await part('final221', 4, () => final221(ctx));
    await part('rows223', 7, () => rows223(ctx));
    await part('repeat223', 3, () => repeat223(ctx));
    await part('settings222', 1, () => settings222(ctx));
    await part('presenter', 13, () => presenter(ctx));
    await part('presenter226', 3, () => presenter226(ctx));
    await part('present227', 1, () => present227(ctx));
    await part('presenterReduced235', 13, () => presenterReduced235(ctx));
    await part('settings224', 0, () => settings224(ctx));
    await part('editor225', 7, () => editor225(ctx));
    await part('focus225', 11, () => focus225(ctx));
    await part('wow225', 13, () => wow225(ctx));
    await part('editor226', 5, () => editor226(ctx));
    await part('check226', 5, () => check226(ctx));
    await part('final226', 8, () => final226(ctx));
    await part('final227', 5, () => final227(ctx));
    await part('editor227', 9, () => editor227(ctx));
    await part('settings228', 4, () => settings228(ctx));


    await part('editor228', 0, () => editor228(ctx));
    await part('editor229', 8, () => editor229(ctx));
    await part('presenter228', 14, () => presenter228(ctx));
    await part('slides229', 10, () => slides229(ctx));
    await part('presenter229', 11, () => presenter229(ctx));
    await part('final229', 7, () => final229(ctx));
    await part('presenter230', 3, () => presenter230(ctx));


    await part('editor230', 5, () => editor230(ctx));
    await part('final230', 10, () => final230(ctx));
    await part('english231', 9, () => english231(ctx));
    await part('a11y232', 2, () => a11y232(ctx));
    await part('final231', 8, () => final231(ctx));
    await part('assistant232', 13, () => assistant232(ctx));
    await part('assistant233', 3, () => assistant233(ctx));
    await part('local232', 13, () => local232(ctx));
    await part('layout233', 4, () => layout233(ctx));
    await part('goto234', 7, () => goto234(ctx));
    await part('viewer234', 1, () => viewer234(ctx));
    await part('skill235', 6, () => skill235(ctx));
    await part('pictures236', 8, () => pictures236(ctx));
    await part('pack236', 6, () => pack236(ctx));
    await part('editor237', 6, () => editor237(ctx));
    await part('presenter237', 5, () => presenter237(ctx));
    await part('startup237', 11, () => startup237(ctx));
    await part('editor239', 2, () => editor239(ctx));
    await part('final239', 7, () => final239(ctx));
    await part('cards239', 12, () => cards239(ctx));
    await part('editor241', 0, () => editor241(ctx));
    await part('editor242', 13, () => editor242(ctx));
    await part('editor243', 10, () => editor243(ctx));
    await part('present241', 2, () => present241(ctx));
    await part('present243', 6, () => present243(ctx));
    await part('present242', 7, () => present242(ctx));
    await part('final237', 4, () => final237(ctx));
    await part('ai241', 2, () => ai241(ctx));
    await part('phone242', 11, () => phone242(ctx));
    await part('ai242', 12, () => ai242(ctx));
    await part('ai243', 0, () => ai243(ctx));
    await part('ai244', 9, () => ai244(ctx));
    await part('ai245', 14, () => ai245(ctx));
    await part('ai246', 2, () => ai246(ctx));
    await part('ai247', 8, () => ai247(ctx));
    await part('final242', 6, () => final242(ctx));
    await part('final243', 1, () => final243(ctx));
    await part('editor244', 5, () => editor244(ctx));
    await part('editor245', 5, () => editor245(ctx));
    await part('editor246', 3, () => editor246(ctx));
    await part('editor247', 4, () => editor247(ctx));
    await part('editor249', 11, () => editor249(ctx));
    await part('editor250', 6, () => editor250(ctx));
    await part('demo15', 5, () => demo15(ctx));
    await part('b62', 5, () => b62(ctx));
    await part('present244', 4, () => present244(ctx));
    await part('present245', 0, () => present245(ctx));
    await part('present246', 1, () => present246(ctx));
    await part('present247', 12, () => present247(ctx, 1));   // (the hard rule at five sizes)
    await part('present247b', 3, () => present247(ctx, 2));   // (S4 to S9 and the bridge coach: a part of its own, so a shard stays well under 10 minutes)
    await part('present249', 14, () => present249(ctx, 1));   // (the hard rule at five sizes, the phone's thumb bar)
    await part('present249b', 4, () => present249(ctx, 2));   // (S2 to S8 and the phone view's words)
    await part('present249c', 11, () => present249(ctx, 3));   // (round 250: the hard rule across 9 -> 10 and the French titles at 1280 x 720)
    await part('present250', 9, () => present250(ctx));
    await part('present251', 10, () => present251(ctx));
    await part('fixes249', 15, () => fixes249(ctx));
    await part('ai250', 7, () => ai250({ call, evaluate, waitFor, sleep, press, check, problems, startEditor, openPanel, askNow, folder, page }));   // (round 250: the receipt against the written file, Show me, the AI fixes; tests/ui_flows_ai250.mjs)
    await part('editor251', 5, () => editor251({ call, evaluate, sleep, check, problems, startEditor, folder, page }));   // (round 251: the notes under the slide keep their formatting, its list of clicks, and the editor's fixes; tests/ui_flows_editor251.mjs)
    await part('editor252', 8, () => editor252({ call, evaluate, sleep, check, problems, startEditor, folder, page }));   // (round 252: every word of the notes is a line, paste a table and get a chart, and the editor's fixes; tests/ui_flows_editor252.mjs)
    await part('editor253', 11, () => editor253({ call, evaluate, sleep, check, problems, startEditor, folder, page }));   // (round 253: the thin slide list, + between slides, one ⋯ for the slide's actions, and the editor's fixes; tests/ui_flows_editor253.mjs)
    await part('editor254', 15, () => editor254({ call, evaluate, waitFor, sleep, check, problems, startEditor, folder, page }));   // (round 254: the slide never smaller in a wider window, chapters in the slide list, and the editor's fixes; tests/ui_flows_editor254.mjs)
    await part('editor255', 15, () => editor255({ call, evaluate, waitFor, sleep, check, problems, startEditor, folder, page }));   // (round 255: the wide slide list with chapters on a large window, the thin list's chapter ticks, and the editor's fixes; tests/ui_flows_editor255.mjs)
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
    await part('a11y252', 4, () => a11y252(ctx));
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
    await part('r302b', 18, () => r302b({ call, evaluate, waitFor, sleep, press, check, problems, startEditor, freshPage }));   // (round 302 B, the power-user review: Ctrl+K ranking and slides by title, focus kept after commands, Find's Tab and Ctrl+Alt+Enter, slide list keys, Ctrl+Space, Ctrl+Alt+L, an early Esc, Check my slides' summary; tests/ui_flows_r302b.mjs)   // (round 301 B, the first-time journey: Rehearse and P ask before showing the example, Create my talk, the animation mark, Ready to present's list, a big number typed over, icon words to try, Save audience copy; tests/ui_flows_r301b.mjs)
    await part('r303b', 18, () => r303b({ evaluate, waitFor, sleep, check, problems, startEditor }));   // (round 303 B, the outputs review: the .pptx carries the slide's words and no empty notes, picture zips named by kind, the cue sheet's whole clicks, deflated zips, the reading version's date, counts and Editor face, the notes copy says it holds the plan; tests/ui_flows_r303b.mjs)
    await part('r304b', 19, () => r304b({ call, evaluate, waitFor, sleep, check, problems, startEditor, folder, page }));   // (round 304 B, the outputs of a talk version: the Slides to output bar, file names and times of a version, print and cue sheet of it, the show pack, Ctrl+P's This version / All slides; tests/ui_flows_r304b.mjs)
    await part('r305b', 19, () => r305b({ call, evaluate, waitFor, sleep, press, check, problems, leavePage, startEditor, page }));   // (round 305 B, the design review: the thanks fireworks off the words, next and myth-fact as cards, balanced blocks, eyebrows, skeleton first states, cockpit-timer's own line, nl and fr eyebrows, the theme tiles with the slide being edited, the Empty slide's +, the folded slide name; tests/ui_flows_r305b.mjs)
    await part('r306a', 19, () => r306a({ call, evaluate, waitFor, sleep, check, problems, startEditor, page }));   // (round 306 A, the editor daily-use review: no text bar over a new slide's top, a list's real text size and its Points appear pills, Rotation under Layout, Insert › Picture asks for the file first, no file-name alt, no full screen by default, Esc takes a message away, Save's tooltip and the fresh name that stays; tests/ui_flows_r306a.mjs)
    await part('r307a', 19, () => r307a({ call, evaluate, waitFor, sleep, press, check, problems, leavePage, send, page }));   // (round 307 A, the presenter view on the day: H is Hold and Shift+D the highlighter, the warnings in the Set up row, LIVE says Black or White, the hold message under its chip, one pace on the Run of show, Coming up keeps its pictures when late, Rehearse under its chip, Black and Hold words at 1024, larger tools at 4K, the operator window alone; tests/ui_flows_r307a.mjs)
    await part('r307b', 19, () => r307b({ call, evaluate, waitFor, sleep, check, problems, startEditor, page }));   // (round 307 B, the keyboard and screen-reader review: the Talk version menu and F7 give the keyboard back, Tab says the element (Heading: ...), the pins and Less / More have names of their own, the chapter bar's 24 px hit area; tests/ui_flows_r307b.mjs)
    await part('r308a', 20, () => r308a({ call, evaluate, waitFor, sleep, check, problems, startEditor, openPanel, page }));   // (round 308 A, the editor's helpers: Ctrl+K everyday phrases, one name Fit my talk and why a choice is greyed, the AI assistant without a model, readable translation marks, short key rows, Check my slides in plain words)
    await part('r308b', 20, () => r308b({ call, evaluate, waitFor, sleep, press, check, problems, leavePage, page }));   // (round 308 B, the layouts' balance review: the bullet layouts' faint count, the question's faint question mark, the benchmark's rivals at 2.5:1 and its takeaway clear of the 95%, morph b's tinted main card; tests/ui_flows_r308b.mjs)
    await part('r310a', 20, () => r310a({ call, evaluate, waitFor, sleep, check, problems, startEditor, leavePage, folder, page }));   // (round 310 A, the files the product writes: Carousel and Pictures follow Share and export's All slides, the reading version without a chapter's "01", print copies named <stem>-handout / -lines / -slides, the handout's centred slide and notes without stage directions; tests/ui_flows_r310a.mjs)
    await part('r310b', 20, () => r310b({ call, evaluate, waitFor, sleep, press, check, problems, freshPage, page }));   // (round 310 B, a newcomer's first minutes: Next lit on the first slide of a first visit, Find a setting calm until a key, Reset last in Advanced, Light or dark: Auto, Browse all slide layouts, the welcome; tests/ui_flows_r310b.mjs)
    await part('r314', 20, () => r314({ call, evaluate, waitFor, sleep, check, problems, startEditor, folder, page }));   // (round 314, a deleted slide leaves the can-be-left-out list, a cut slide pasted again joins its talk version again, cut-undo-paste is a copy and cut-paste-undo-paste still the move; tests/ui_flows_r314.mjs)
    await part('r315', 20, () => r315({ call, evaluate, waitFor, press, check, problems, freshPage, page }));   // (round 315, Back to where I was on the same slide at another click, the slide list stays open between its rows, a line being drawn stays on its slide; tests/ui_flows_r315.mjs)
    await part('r316', 20, () => r316({ call, evaluate, waitFor, press, check, freshPage, touchScreen, startEditor, page }));   // (round 316, words and buttons that were cut off or covered; tests/ui_flows_r316.mjs)
    await part('r318', 20, () => r318({ call, evaluate, waitFor, press, check, freshPage, startEditor, page }));   // (round 318, a language in the address, the line under Slides to output, Redo after a click on a handle; tests/ui_flows_r318.mjs)
    await part('r319', 20, () => r319({ call, evaluate, waitFor, check, startEditor, page, folder }));   // (round 319, Find over a line break, Duplicate with own rules, a cancelled drag of a number; tests/ui_flows_r319.mjs)
    await part('r320', 20, () => r320({ call, evaluate, waitFor, check, freshPage, startEditor, page }));   // (round 320, a theme tried out writes nothing, Talk versions' keyboard and arrows, a marked Share card; tests/ui_flows_r320.mjs)
    await part('r336', 20, () => r336({ evaluate, waitFor, check, startEditor, page }));   // (round 336, unsaved work comes back, review comments come in once, a PowerPoint file becomes slides; tests/ui_flows_r336.mjs)
    await part('r336b', 20, () => r336b(ctx));   // (round 336, the copies the editor writes are opened and work; Update all of a reusable block; tests/ui_flows_r336b.mjs)
    await part('r337', 20, () => r337(ctx));   // (round 337, the first Save into the open file, which the browser empties when it is picked; tests/ui_flows_r337.mjs)
    await part('r338', 20, () => r338({ call, evaluate, waitFor, check, startEditor, leavePage, press, page, folder }));   // (round 338, what a browser extension adds to the page: tests/ui_flows_r338.mjs)
    await part('r346', 20, () => r346({ evaluate, waitFor, check, press, freshPage, startEditor, page }));   // (round 346, the OBS window: tests/ui_flows_r346.mjs)
    await part('b122', 3, () => b122(ctx));
    await part('b151', 3, () => b151(ctx));
    await part('b181', 3, () => b181(ctx));
    await part('b164', 3, () => b164(ctx));
    await part('b205', 3, () => b205({ call, evaluate, waitFor, sleep, press, check, problems, freshPage, page }));   // (B205: after a rehearsal no text in the time card is cut or covered; tests/ui_flows_b205.mjs)
    await part('b134', 3, () => b134(ctx));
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
    await part('zoom250', 1, () => zoom250(ctx));
  await runner.run();   // (round 311: script errors are counted per part)
} finally {
  await close();
  try { rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* the closed browser still holds a file: a temp folder left behind is no failed check */ }
}
setTimeout(() => process.exit(process.exitCode || 0), 2000).unref();   // (a part may leave a timer or socket open: the run is over, so the process ends by itself, never at the time limit)
