# Make and give a talk: the short guide

`Presentation.html` is a whole presentation in one file. It has 38 template slides with placeholder texts, a presenter view, a built-in editor and 10 themes. It works offline.

This guide covers what you need.

![The opening slide](slide-01-title.png)

## 1. Start

1. Open `Presentation.html` in **Chrome or Edge**. Double-click it, or drag it into the browser.
2. Press **F** for full screen.

Keep the original safe. **Make a copy of the file for each talk** and work in the copy.

## 2. Present

| Key | What it does |
|---|---|
| → ↓ PageDown Space Enter | Next (animation step or slide) |
| ← ↑ PageUp Backspace | Back |
| Home / End | First / last slide |
| F | Full screen |
| B | Black screen (press again to return) |
| Shift+H | Hold screen for the audience (in the presenter view; press again to return) |
| P | Presenter view |
| L | Spotlight: dark except a circle around the mouse |
| Z | Zoom around the mouse |
| + / − or mouse wheel | Bigger / smaller spotlight or zoom |
| D | Pen |
| H | Highlighter |
| X | Wipe the drawing on this slide |
| S | Settings |
| E | Editor |
| Esc | End spotlight and zoom; close the presenter view |

A presenter clicker works as it is: its Next and Back buttons move through the talk. If yours sends other keys, use **Settings › Set up a clicker** (section 6).

Back always shows the earlier slide **finished**, so no animation replays.

Drawings belong to their slide. They are never saved in the file.

The bar at the bottom has one segment per slide. Click a segment to jump there. The bar hides when the mouse is still, but stays while the keyboard is on it: **Tab** reaches the whole chapter bar in one stop, the arrow keys move along it and **Enter** goes there. The slide counter (*4 / 16*) opens a list of all slides to pick from.

| Spotlight | Zoom |
|---|---|
| ![Spotlight](audience-spotlight.png) | ![Zoom](audience-zoom.png) |

Some slides need extra clicks before they move on, for example the car on slide 7:

![Slide 7](slide-07-road.png)

**Click items and screen readers.** A click item that is hidden before its click (and one that fades away or leaves after it) is also hidden from screen readers and skipped by Tab until it is on screen again, forward and back. Emphasis effects such as Highlight or Underline are visible from the start and stay readable.

**Screen reader announcements.** When a slide comes on, a polite live region says its title and place once (*Chapter 1. Slide 4 of 16. 3 clicks.*). Each click says only the words it brings in (*Step 2 of 4.* when it brings none); Back says *Back to step 1 of 4.* Messages that appear briefly (toasts) are said once as well. It works the same with reduced motion, because the words do not depend on the animation.

**Keyboard and focus.** Every window (the editor's windows, Settings, Tech check, second window, projector check) is a labelled dialog with a heading: the keyboard moves into it, Tab and Shift+Tab stay inside it, Esc closes it, and the keyboard goes back to the control that opened it (for a window opened from a menu, the menu button). Every control shows a focus ring (the accent colour for small text, so it reads on the light theme too) and is at least 24 px high and wide; the editor names a field that has no label from its section or placeholder. The chapter bar's thin segments are the one exception to the size rule: Next, Back and the slide list do the same.

**Change a number while presenting.** Point at a counter, timer, gauge or poll: a small **− value +** bar appears. Click − or +, or click the value and type a new one. The effect starts again from its first click. The audience window follows. The file keeps its own number.

## 3. Presenter view

Use it with a projector. Set Windows to **Extend** these displays (Windows key + P). Then press **P**.

1. A second window opens. This is what the audience sees.
2. Drag it to the projector, or click **Move to projector**. Click in it and press **F**.
3. Present from the first window. The audience window follows every click.

![Presenter view](presenter-view.png)

**On a phone or tablet.** Open the file and tap the presenter button. No second window opens: the screen is your own view. On a phone (under 700 px wide) and on an upright tablet it is one column: the slide, the timer, the next cue, your notes in large type (A− and A+ change the size) and big **Previous** and **Next** buttons at the bottom, where a thumb reaches. Swipe left for Next, right for Back. The screen stays awake while you present. More opens a sheet from the bottom with the setup buttons and a Close button, so the notes keep their room. The **▭** button next to A− and A+ makes the slide preview smaller, for more notes (remembered). When an audience output is connected, **Hold** or **Release** and its state (*Audience*, *not responding*, …) sit between Previous and Next. A tablet lying down keeps the side-by-side layout.

The presenter view shows:

| Part | What it shows |
|---|---|
| Timer | Time since your first Next. Click it to pause. **Reset** starts again |
| Countdown | The planned time left. Past zero it turns rose: *+00:40 over* |
| Clock | The time of day |
| Pace line | Ahead (teal), on schedule, behind (amber), far behind (rose) |
| Next | What the next click does, with a small preview. *waits for your click* means an effect (a rolling number, a wheel) rests until you click |
| Notes | Your speaker notes. **A−** and **A+** change the size |
| Bottom bar | Each slide as wide as its planned time. A white marker shows where the plan says you should be |

Each slide has a planned time (see *Settings*). The chapter list shows the real time of finished slides.

What the talk needs stays in view: **Pause**, **Hold audience** (**Release audience** while held), **Spotlight**, **Zoom** and **Find**, then the next cue and the check row (the audience status) under them. They never move. Setup and diagnostics are behind one **More** button: Reset, Rehearse, Log, Chapters, Projector, Settings and Exit. A click on one of them, a click elsewhere or Esc closes the list; a dot on **More** says a rehearsal or the log is on.

**Speaker handoffs.** In the editor, the Slide tab's **Speaker of this chapter** gives a chapter (slides in a row with the same chapter title) to a speaker; a chapter without a name stays with the speaker before it. The presenter view shows who speaks with the time of their turn (*2:10 of 6:00*), and from three slides before a handoff who is next, how long their turn is planned and their opening line (the first line of the notes on their first slide). The cue sheet and the rehearsal report list the speakers too.

**Time recovery.** When the talk runs late and chapters ahead are marked *can be left out* (see *Fit to a time slot*), a box under the next cue says how far behind you are and which of them would win the time back (the smallest set that is enough). **Skip for this run** leaves them out for this run only: nothing is saved, the plan and the countdown shrink at once, and the next cue lights up. **Put back**, a timer **Reset** or a reload brings them back; **Not now** asks again a minute later. The audience sees none of it.

**Tech check** (presenter view › More, or Settings): a short test before the talk with a pass / fail list. It asks you to press your clicker, then checks that the audience window answers, that a cue goes there and back (in milliseconds), that you hear a tone, that the captions sit where you want them and that the audience window is wide enough and close to 16:9. The list says where it failed. Press **P** first to include the audience window.

A row of small dots at the bottom checks the audience window, full screen, second screen, battery and fonts. Teal is fine, amber is worth a look, rose is a problem. The checks never block anything.

When the audience window is opened again or reloaded, it starts black and then shows exactly where the talk is, in one step: the slide and click, each video or sound where it is (playing or paused), the break countdown, the numbers you changed and the talk version (still black if you blacked out the screen with B). It takes nothing else until then, and its slide is shown as it is, not played in front of the audience. Your own slide does not start again. Play, pause or move a video or sound in the presenter window and the audience window does the same at once. If you reload the presenter window (or it crashes), it goes on where the talk was, as kept a few seconds earlier: the click, each video where it is (playing or paused), the break countdown, the presenter view itself and the black screen. If the presenter window is slow to answer, the audience screen stays black with a small *Waiting for the presenter window* note; a click or black screen that did not arrive there is put right within a few seconds.

![Checks](presenter-checks.png)

**Hold the audience.** Press **Shift+H** (or click **Hold audience**) and the audience window shows a hold screen: the title of the talk and a short message you type in the field under the buttons. No slide shows. You keep going in your own window. The audience window takes no clicks, slides or videos until you press **Shift+H** again; it then jumps to the slide you are on. The hold survives a reload of your window, and ending it shows the slide before the hold screen goes (no flash of the old slide). The black screen (**B**) works as before. Nothing of this is saved in the file.

**Second audience window** (presenter view › More › Second audience window…). Pick another language of the talk and open an extra window that follows the same slide, clicks, black screen and hold screen as the audience window and keeps that language (your notes stay in yours). Choose **Side by side** to get one window with the original and the translation together for one projector; it stacks or sets them next to each other, whichever makes the slides bigger. Both panes show the same background and use one slide size, worked out from their real inner sizes. The dialog lists the open windows with a Close button. Keys and swipes do nothing in these windows. Every extra window (second language, side by side, confidence monitor) answers the presenter every second. A window that stops answering, or shows another slide, is named in the check row with a **Resync** button, and the presenter sends it the slide again by itself. The confidence monitor shows **Connection lost** and stops its clocks when it hears nothing for a few seconds.

**Confidence monitor** (presenter view › More › Confidence monitor…, or `?view=confidence`). A screen for the stage, in large type: the slide title, the next cue with a picture of the next slide, the time left and the time elapsed, the speaker of the chapter and the **message to the speaker** you type in the field that appears in your presenter view (it flashes in when it changes). It never shows your notes unless you tick **Show notes on the confidence monitor**. It does not go on hold when you hold the audience, but says so. A light theme shows as its dark variant. Nothing of this is saved in the file.

**Teleprompter** (presenter view › More › Teleprompter…, or `?view=prompter`). A window for the speaker with only what you say now, in very large white type on black: the speaker notes of the current slide, or, when a notes line is tied to a click (`data-note-step`), only the lines of the current click. It follows the presenter like the other extra windows. The text scrolls by itself so the last line is read when the time for that passage is nearly used: the rehearsed time of the slide (Settings › Rehearsals), else its planned time, else a normal reading pace. In the window: **Space**, **Enter** or **PageDown** pauses and resumes the scrolling (no key there moves a slide; a click or tap also pauses), **Up** and **Down** move the text, **+** and **−** change the size, **[** and **]** the side margins for glass, **M** mirrors the text for beam-splitter glass, **A** switches between the rehearsed pace and a manual speed (**,** and **.** change it), **Home** starts the passage again. These settings are kept in this browser. In the presenter view a row with **Pause scrolling** and **Close teleprompter** appears while it is open.

**Reading view** (presenter view › More › Reading view…, or Settings › Open the reading view in any copy, or `?view=reading`). A window with the current slide as large, reflowed text: the heading, texts, lists, tables (a chart or a poll as the table behind it), each picture with its description, the transcript of a video or sound, and the live captions in big type. It follows the slide, click and language of the talk like the other extra windows. **Pause following** keeps a viewer on one slide while the talk goes on (Previous and Next then read on, and **Back to live** returns; P does the same). Text size (+ and −), colours (T: light, dark, high contrast) and the pause are the viewer's own and stay in their browser.

**My notes** (N and R, in a view-only copy and in the reading view; Settings › My notes…). R bookmarks the slide and click, N opens a window for a private note on it. The list jumps back to a slide (in the reading view it shows its page) and downloads the notes as Markdown or a web page, with the slide titles and links (`#slide-name`). Notes stay in this browser for this copy (localStorage), never in the file; if the browser blocks storage the window says they last only until the page closes. B stays the black screen.

**Production cues and the operator window.** For whoever runs sound, lights or a demo: in the editor, the Slide tab's **Production cues** takes one cue a line, such as `Sound: intro music | at click 2 | stand by 1 slide before` (*Kind: text*, then `at start`, `at click N` or `at end`, and `stand by N slides before`, `stand by N clicks before` or `no stand by`; the default is to stand by one click before). Presenter view › More › **Operator window…** (or `?view=operator`) opens a dark window that follows you: a cue turns amber **Stand by** before its moment and green **Go** at the exact slide and click, each with a **Ready** or **Done** button (Space, Enter or A answer the most urgent one), a list of what comes next and a **History** with the time of every stand by, go and answer (**Copy the log** for the show report). Your presenter view shows a small light for the cue that needs an answer: amber, green, or a ring once answered. Cues are private like the speaker notes: copies for the audience, for review, narrated copies and the show pack's audience file leave them out; the cue sheet lists them. The log lives in your presenting window only.

**Broadcast overlay** (presenter view › More › Broadcast overlay…, or `?view=overlay`). A window to capture for a stream or a recording (OBS and others): only lower thirds, inside the safe area, in the deck's own fonts and colours. A lower third shows the speaker, the role and the chapter's label; it comes up at each chapter, at each slide or only when you press **Show lower third** in your presenter view (your choice, plus how many seconds it stays), and a cue `Lower third: Name / Role | at click 1` shows its own words. Give a speaker a role in the Slide tab's **Role of this speaker**. In the overlay window, **B** changes the background (transparent, green, blue or magenta key colour), **G** shows the safe areas, **A** moves the lower third (left, centre, right). Tick **Live captions** in the presenter view's overlay row to add the captions under it. Nothing of this is saved in the file except the cues and roles you type.

**Event log.** Click **Log** to see what happened while you presented: each slide you reached, the hold, the black screen, timer pauses and captions on or off, with the clock time and the time elapsed. **Export log** saves it as a text (`.txt`) or table (`.csv`) file; **Clear** forgets it. The log stays in this browser tab, so a reload keeps it. It is never saved into the presentation file.

Four drawers hide at the edges. Point at a tab to open it, or press its key to keep it open.

| Key | Drawer | What it does |
|---|---|---|
| C | Chapters | Jump to a chapter; shows planned and real time |
| K or ? | Keys | Every key; the last key pressed (handy for a clicker) |
| G | Slides | All slides as pictures; click one to go there |
| T | Texts | Change the wording of the slides and the interface |

![Chapters drawer](presenter-chapters.png)

![Keys drawer](presenter-keys.png)

![Slides drawer](presenter-slides.png)

In the **Texts** drawer, type in a field and the slide changes at once, also on the projector. **↺** puts the original back. Changes stay in this browser. To keep them in the file, use **Save a copy** (see *Settings*).

![Texts drawer](presenter-texts.png)

Backup slides for questions come after the last slide. Next never goes there. Open them from the Slides drawer or the chapter list.

**Find a slide for a question.** Press **Ctrl+F** or **/** (or click **Find**) and type a few words: every slide with them in its title, text or notes is listed with a small picture. Pick one to look at it privately: only you see it, the audience keeps the current slide. **Show to audience** puts it on the projector as it starts, before its first click (a quiz keeps its answer), and **Show it finished** with all its clicks done; **↩ Back to where I was** brings both windows back to the slide and click you left, also after you showed more slides on the way; a video or sound there goes on from where it was, clicks you already made are not played again (no confetti, sounds or counting) and the slide's own animations are done at once. Effects that run by script (a rolling number, typed text) and your own code (`show.onEnter`, `show.onStep`) run once as the slide comes back; their second argument has `restored: true` so a script can skip a one-off sound.

## 4. Edit

Press **E** (or click the pencil button) to change the presentation in the file itself.

The first time, a short **guided tour** shows the main parts, one at a time. Click **Next**, or **Skip the tour**. *Help › Take the tour of the editor* shows it again. In the form view (a phone) the tour shows the form instead of the slide.

![The guided tour](editor-tour.png)

![The editor](editor.png)

**The three areas**

| Area | What it holds |
|---|---|
| Left: slides list | Click a slide to edit it. Drag to reorder. **+ Slide**, **Duplicate**, **Delete**. **O** shows all slides large |
| Middle: the slide | Click a text and type. Click anything else to select it |
| Right: panel | Six tabs: **Element**, **Layers**, **Animations**, **Slide**, **All slides**, **Code** |

The slides list and the panel hide at the edge. Point at their tab to open them. The pin button keeps one open.

**The panel tabs**

| Tab | Use it for |
|---|---|
| Element | Settings of the selected element: size, colour, how it appears |
| Layers | Every element of the slide as a list. Hide or lock elements |
| Animations | What appears or moves, in order |
| Slide | Chapter title, planned time, transition, notes, background |
| All slides | The theme, find and replace, Check my slides |
| Code | The CSS of the selected element, of this slide and of the whole presentation, as text |

![Layers tab](editor-layers.png)

**New presentation.** *File › New presentation* first asks: **Blank**, or a starter (**Pitch**, **Team update**, **Training**, **Workshop**, **Product demo**). A starter is a short, ready talk of 10 to 12 slides with example texts that say what to write, a speaker tip on each slide and planned times.

![File › New presentation: Blank or a starter](editor-new-presentation.png)

**Typing.** Click a text and type. **Enter** finishes. **Shift+Enter** starts a new line. Select words to get a small bar with bold, colour and link.

**Big files.** A presentation with large pictures or videos stays quick: the draft is built without copying the big parts again, is written when the browser is idle, and the slide list and **+ Slide** only draw the pictures you can see.

**+ Slide** opens the layouts: an empty slide or one of 76 slide templates. Tabs sort them: *Basics*, *Text*, *Numbers and charts*, *Diagrams*, *Compare*, *Pictures and mock-ups*, *Audience*, *Special effects* and your own (*My layouts*). *All* shows every one; the window keeps its size on every tab and the layouts scroll inside it. Each layout has one row of buttons under its picture on every screen: **+ Add**, **▶ Preview** and **☆**; nothing plays until you press Preview, so browsing stays calm. Many play an effect: rolling numbers, a gauge, a spinning wheel, a chat, a 3D cube, fireworks and more. Four data layouts build from a list you type: a *waterfall chart* (start, signed changes in green and rose, total; one bar and a short explanation per click), *small multiples* (4 to 6 mini charts on one scale; a click lights up the same period in all), a *sankey flow* (proportional bands from sources through stages to outcomes; a click traces one source) and a *decision tree* (alternatives one per click, then the chosen branch opens; its lines use a stronger line colour, the whole chosen path is lit and heavier and ends in an arrow; a breadcrumb shows the path, an outcome can link to a slide with *On a click*). Their Effect section takes the list, one line per item. Two more *Numbers and charts* layouts: a *what-if slide* (one slider, − and + buttons and preset buttons move several linked measures and a small chart together; the baseline stays in view and **Reset** goes back to it; each click of the slide sets the next preset, so a clicker can drive it, and the audience window follows the slider) and an *uncertainty chart* (a dot and an interval bar per row, estimate with low and high, on one scale with a reference line; each group of rows appears with one click). Change their texts and numbers like any other text. The big title of a cover gets smaller by itself when it is long, so the tagline and your name keep their room. The wheel lands on other names each time you present (the same in the audience window). The wheel and its result stand together in the middle of the slide. In the sankey flow the words of a middle stage sit in a small pill beside its node, so no band runs under them. In the Editorial theme big numbers use lining figures (a theme can set `--font-numbers` for this). Rest the pointer on a layout (or Tab to it) and its picture plays live, with its effects and clicks, until you move away; not with reduced motion.

![A layout playing live while the pointer rests on it](editor-layout-preview.png)

**Find a layout.** Type in the search box over the tabs: a name or what you want to do (*show a trend*, *compare three options*, *timeline*, *quote*, *team*, *poll*, *wow*). ↓ goes to the layouts, the arrow keys move between them, Enter adds the first match. Each layout has three buttons of its own: the layout itself adds it, **▶ Preview** plays it, **☆** (or F on it) keeps it in a *Favourites* tab; *Recent* holds the last six you used. Both are remembered in this browser, not in the file. On a narrow screen a **Show** list replaces the row of tabs. The layouts are listed in the order shown (a search puts the best match first, Recent the last used first), so Tab and the arrows go the same way: Tab enters the grid once, on one layout's Add button, then its Preview and Favourite buttons, and on to the next control; the arrow keys, Home and End change which layout that is.

**Slides from an outline.** *Slide › Slides from an outline…* (or Ctrl+K) takes an outline you paste: `# ` a chapter, `## ` a slide title, `- ` points, `> ` a quote, a line like *42% fewer errors* a big number, `notes:` speaker notes; other lines become points; fenced code blocks and HTML comments are left out, and numbers are read as on the slides (*12,5% faster*, *-3% lower*). The window lists the slides it will make, their layouts and the words each one gets (a chapter divider, title and points, cards for 3 to 5 short points, numbers, a quote); **Insert** adds them after the selected slide with titles and planned times, as one step (Ctrl+Z takes them all out). At most 60 slides at once.

**Effect settings.** Select an effect, or something inside it, and the Element tab shows an **Effect** section with its own fields: the gauge's value, the wheel's names and number of spins, the heatmap's days, the poll's answers and votes, the timer's minutes, a bar race's table. Lists take one item per line. Numbers may use a decimal point or comma (12.5, 12,5 or .5) and thousands signs (12,500 or 12 500); one sign alone follows the presentation's language (in English 1,500 is fifteen hundred and 1.500 is one and a half; in German the other way round), and a minus counts only right before a number (*COVID-19* is 19); a donut slice with a negative number is left out, and its Effect section says so. Effects do not play on the canvas: it shows their texts as written, with a faint outline and a small label (for example *Gauge · plays when presenting*, or *Odometer · 1,284 · starts on click 1* for one that waits for a click). The gauge, donut, heatmap, wheel, waffle, waterfall, small multiples, sankey flow, decision tree, what-if chart and uncertainty chart also show their finished drawing there, so you can judge their place on the slide; it is only a picture (never saved), and their texts stay editable. The slide thumbnail and **Present from this slide** show the effect itself. **Waterfall:** the bars and the printed total always use the sum of the bars; a written total that differs is shown as the sum, and the Element tab and Check my slides say so. **Small multiples:** write the numbers by period (`12, , 26` leaves a blank, `Jan: 12; Mar: 26` keys them by month); while presenting, only the lit period's value shows. **Sankey:** write a whole path (`Search > Trial > Paying: 30`) to trace real customers; with only the flows between two stages, the traced shares are estimates and marked ≈. **What-if:** the Model field holds one line per statement: the slider first (`price = 10..50 step 5 base 20`), then measures worked out from it (`revenue = price * (1000 - 15 * price)`; use + − × ÷ and brackets, and the names of the lines above). Nothing in it is ever run as code. The written numbers on the slide are the baseline: the editor writes them again when the model changes, and a number you type that is not what the model gives is flagged in the Element tab (the slide shows the model's). The Measures field lists the numbers shown (`Revenue: revenue`), Presets lists the buttons (`Today: 20`; one click each). **Uncertainty chart:** one line per row, `name | estimate | low | high`; a line starting with `#` begins a group, and each group appears with one click. Negative and decimal numbers work; the Reference field is the dashed line (empty: none); an estimate outside its interval stretches the bar and is flagged. File › Save a reading version… lists the presets of a what-if and every row of an uncertainty chart as tables.

![The Effect section of a selected gauge](editor-effect-settings.png)

| Agenda | Chart |
|---|---|
| ![Agenda layout](template-agenda.png) | ![Chart layout](template-chart.png) |

| Image | Process |
|---|---|
| ![Image layout](template-image.png) | ![Process layout](template-process.png) |

**+ Insert** adds a block: text, list, cards, numbers, chart, image, video, quote, QR code, break timer, or a shape. Bar and line charts draw negative numbers below a zero line; a pie, ring, funnel or waffle cannot show them, so they are left out and *Check my slides* names them. The closing slide centres its QR code on the text, keeps the code's quiet zone and shows a short link under *Scan for the slides* (made from the QR address, for example `example.com/feedback`); change the address in the Element tab and the link follows until you have typed your own.

![+ Insert](editor-insert.png)

**Insert › Icon from the library** opens 2,100+ line icons to search by name or word; a click puts one on the slide, where you can resize it, recolour it (Colour), change its line thickness and let it draw itself in. **Replace icon** swaps the drawing. The tab *More icons online* searches more icon sets on the internet (only on your click; only icon sets free for commercial use; a required credit is kept with the icon).

![The icon library](editor-icon-library.png)

**Place freely.** Select an element and choose *Place freely* in the Element tab. Then drag it anywhere on its body. Eight handles resize it and the round handle turns it. It snaps to an 8 px grid and to other elements (red guide lines). Hold **Alt** while dragging to skip snapping. **G** shows the grid. Arrow keys move it 1 px (Shift: 10 px). Double-click an empty spot of the slide for a text box.

![Element tab](editor-element.png)

**Animations.** Pick an element and click **Animate** in its small bar for ready-made effects. Point at one to preview it. In the Element tab, *How it appears* sets "with the slide" or "on a click". The Animations tab lists everything in playing order. **▶ Play slide** shows it as in the talk. With reduced motion every effect shows its finished state at once, delayed parts included, and a slide you have left stops all its animations until you come back. Endless emphasis (the glow around the best plan, the flowing colours of a gradient text) settles after a few seconds on its own; **Settings › Calm motion** also stops the endless floating and drifting.

![Animations tab and timeline](editor-animations.png)

**The timeline.** Press **T** in the editor to open it under the slide. It has one row per element that appears or moves. Drag a bar to start it earlier or later. Drag its ends to change its length.

The **Slide** tab holds the chapter title, planned time, transition, notes and background. The tab has three groups: *Layout* (**Change layout…**, footer and logo), *Timing and transition* and *In the talk* (hide, backup, talk versions, notes). The transition list has **▶** built in to play it, next to its speed; **All transitions as pictures…** shows each one as a small moving picture to choose from. **Apply to all slides** (one menu button) copies this slide's transition or timing to every other slide (or to the slides you picked), as one undo step. **Move to…** under the slide list moves the selected slide to a place picked by its number (handy in a long presentation).

![Slide tab](editor-slide.png)

**Themes.** In the **All slides** tab, *Theme* shows every theme as a small slide. A click uses it for all slides. The example logo (*Your logo*) shows only in the editor; while presenting, the corner stays empty until you set your own logo.

**Links between slides.** **Slide › Links between slides…** (or the button in the **All slides** tab) lists every link that jumps to a slide: agenda items and where their chapter ends, buttons and shapes with a link, and text links to a slide. Each row says on which slide the link is, what it says and where it goes; a click goes to the link on its slide. A link whose slide is gone is red; **Fix…** (or **Change…** for any link) picks another slide from a list, and Ctrl+Z takes the change back in one step. Choose a *Talk version* to see which links leave it: a link from a slide of that version to a slide outside it is marked (a link to a backup slide is fine), and links on slides the version does not show are dimmed. An agenda item whose chapter ends before it starts (in the chosen version's own order, or in the file) is flagged: in a version, a chapter runs from its first slide to its last in that version's order, and Next at its end returns to the agenda.

**Check my slides.** In the **All slides** tab (or Ctrl+K, *Check my slides*), one click lists what to look at before you present: text that does not fit, text that is hard to read in this theme, pictures without a description, slides with too many words, example texts from a layout, and planned times longer than your *Talk length*. A line at the top counts them. Real problems come first; example texts come last, one row per slide. A slide without a title is shown quiet and counted apart. Example texts are found by their mark (slides from + Slide or `deck.py add-slide --template`) or, on a slide with no marks at all (older files), by the layout's own words. A cover title that stays too big even at its smallest size is listed too. The faded small print of the mock-up layouts (app names, times, initials) is left out of the contrast check on purpose. Text on a gradient is measured against each of its colours (the worst one counts); only text over a picture or a video cannot be measured: it gets a quiet row *check by eye*. Text that runs off any edge of the slide (also the top or the left) counts as not fitting; so does a picture, chart or table of the layout that reaches past any edge. **Go to** shows the first one; **Fix** repairs all of that kind on the slide at once (Ctrl+Z takes it back) and says honestly when some still do not fit. A text that is at half its size already gets the note *Already at half size: split the slide or cut text* instead of another Shrink button. **Remove** takes away a loose example line (an eyebrow, a note); an example text inside a card, list or table, and a slide's heading, is emptied instead, so the layout keeps its shape and the canvas shows *Type here* in it. Texts left empty get a quiet row *N empty texts*: its **Remove** deletes a card or point (or table row) with no words left, and a card group left with only its frame, A heading, a quote or a table cell stays and the row says so instead of offering **Remove**; a highlighted phrase in a heading just goes. **Present from this slide** says when the slide still has empty texts.

![Check my slides](editor-check.png)

**Text that fits itself.** A new text box makes its text smaller as you type more, down to half its size. When any text does not fit, the Element tab says so: **Shrink to fit** makes it smaller, and for a list **Split slide** moves the second half of the points to a new slide right after it.

**Save.** Press **Ctrl+S** to write into the same file. The first time, Chrome or Edge opens a window: pick **this same file** and allow it to be replaced. In other browsers Save downloads the file. When the remembered file holds another version than the one you opened (changed outside the editor, or another copy with the same name), nothing is written: you choose the file, replace it, or save a new file. A file you pick is checked the same way: a new, empty file gets a separate copy, and a file that already holds something is replaced only when you say so, also when it holds the same text (it can be another copy in another folder; the file you already save into is not asked about). If the browser has no Web Locks (or refuses them), Save still writes once, without the cross-tab check. Save writes only into the file handle you chose: a new tab asks once before it writes into the remembered file, because the same text could be another copy. While a save runs, the editor waits (*Saving…*), so nothing you do meanwhile is lost; if the write has not finished after 15 seconds, *Still saving…* with a **Cancel** button appears: Cancel gives the editor back, the save counts as not done (the write is dropped where the browser can; a write that still lands later is not taken for a change from outside), and the draft keeps your work; the next save waits until that write has ended, and a picture or video you chose meanwhile is added after the save, not during it (when the save reloads the page, it is kept for the reloaded page and added there as one undo step; one too big to keep is named, and you choose it again). Until you save, a draft is kept in the browser, one per version of the file and per tab (two tabs on one file keep both; the editor asks once, about the newest: *Continue with them*, *Not now* or *Discard all*, and says how many older ones are kept; *Not now* keeps every draft for the next time; after *Continue with them* the older ones are removed when a newer one is written; the draft of a tab that is still open (or frozen: it wrote a draft a moment ago) is never offered or removed by another tab, and a tab writes its draft again if the browser lost it), written half a second after a change and at once when you switch tabs or close the window; if you reload or close the page while it is still being written, the browser first asks *Leave site?* so the change is not lost. Drafts of older versions of the file go after 30 days. If the browser cannot keep it, or its storage does not answer within 3 seconds (the editor then opens without drafts), the status line says so. While one tab saves a file, other tabs cannot: they offer *Save a copy* or *Try again*, so two tabs never overwrite each other.

**Earlier versions.** Every save also keeps a copy in this browser (the last 15, and the file as it was when you opened the editor). **File › Earlier versions…** lists them (only this file's own saves, not those of a copy with the same deck id) with a picture of the first slide, the time, the number of slides and what changed since the version before (*+2 slides*, *edited 3 slides (Agenda, Roadmap, …)*): **Restore** puts one into the editor as an unsaved change (Undo takes it back), **Download** saves it as a separate file such as `Presentation-2026-11-27-1432.html`. A private window cannot keep versions.

**Compare with now** (on each version) lists that version's slides next to the ones you have now, matched by slide name: *added*, *removed*, *changed*, *moved* or *the same*, with pictures of both sides and the words added or taken out. A picture replaced under the same name and a changed animation count as changes too; the theme, fonts and custom code are listed apart as *Changed for all slides*, and each side's pictures show in its own theme. **Bring back this slide** puts a removed or changed slide back (one undo step); **Restore all** brings back the whole version. A slide you brought back is marked *brought back*.

**Keep this version** (on each version) pins it with a short name and a note, such as *Client approved*: kept versions show on top with their note, are never pushed out by newer saves, and can be renamed or unpinned. Compare, Bring back and Restore work on them as on any version. Kept versions follow the file's history like the saves do: one kept in another copy of the file is not among this file's versions but listed below them under *Kept versions of other copies*, with the copy it comes from.

![Earlier versions](editor-versions.png)

**Talk versions.** One file can hold several routes through the talk, such as a *10-minute version*, the *Full talk* and a *Workshop*. Make them in **All slides › Talk versions…**: tick the slides of each version, drag them into an order of their own, and give it a length to see its planned time against it. The Slide tab shows *In versions:* with a tick per version. Present one with **Settings › Talk version**, the version list in the presenter view (both windows follow), or `?route=` and the version's name (`?route=10-minute-version`, or its id) after the file's address. Each version has an id of its own that stays when you rename it, so two names that look alike (*Team Update*, *Team-Update*) are two versions. Next and Back, the counter, the chapter bar, the time plan, the presenter view's lists and the print follow it; the slides it leaves out stay in the slide lists, marked *Not in this version*. A slide marked *Skip this slide* is not played in a version either. A version with no slide to present is not offered (the address `?route=` says so and shows the full talk), and *Check my slides* lists versions that name slides that are gone. With no version chosen you present the full talk.

**Fit to a time slot.** In the same window, *Fit to a time slot* proposes which chapters to leave out so the talk fits the minutes you have. Tick the chapters (slides in a row with the same chapter title) that *can be left out*; the window then shows the cuts, old total → new total and the time to spare, using your rehearsal averages where you have them, else the planned times. Chapters are marked by their first slide, so two chapters with the same title are two. Nothing changes until you press *Make this version* (a new *N-minute version*) or *Update this version*, which is one undo step (a version with an order of its own keeps it). When you update a version, Fit works on that version's own slides (it can only take slides out) and lists the slides added and removed by name; tick *Fit from the whole talk* to let it add slides the version leaves out.

**Compare versions.** In the Talk versions window, press **Compare…** and pick two versions (the *Full talk* too). You see each version's slides and time, and how much longer or shorter B is than A. The slides sit in groups: in both with the same order, in both with a different order, only in A and only in B (with their time). Click a slide to go to it. Comparing changes nothing.

**Data tables.** **All slides › Data tables…** keeps named tables of numbers in a spreadsheet-like grid: type, Tab and Enter move between cells, paste cells from Excel or CSV text (into the grid or the paste box), rename, delete. Select a chart, number cards, a single number, a bar race, donut, funnel, poll or line and choose **Use data table** in its Element tab (the table and the column); when you change the table, every element that uses it is written again on every slide, as one undo step. The numbers stay in the slides, so the file works without the editor; **Unlink** keeps them and makes them yours again. A linked element's list in the Effect section and its fields in the Form view show *From table …*, are read-only and have an **Unlink** button. A row whose number cell is no number (red outline in the grid) is left out of the linked elements (a numbers card keeps its own number and unit); deleting or pasting over columns and rows that elements use unlinks them and says so.

**Reusable blocks.** Select an element (or a group) and choose **Make reusable** (Element tab or Arrange menu): it becomes a named block. **Insert › Reusable block…** (or All slides › Reusable blocks…) puts a use of it on any slide; each use keeps its own position, id, glide name, click effect and how it appears, and the rest (also the element's own rules and pictures) is shared. Change one use and click **Update all** to change the others (one undo step), or use **Edit master…** in the window; **Detach** makes a use independent. The Element tab shows *Reusable: name (3 uses)*. **Update all** keeps each use's review ids (`data-rid`), so a comment pinned to a part of a block stays in place.

**Languages of the slides.** The language switcher in the top bar (next to Find) shows the slides in another language. Choose **Add a language…**, then type over the greyed texts on the canvas (a greyed text shows the original until it is translated), or open **Translations…** for a table of every text, original beside translation, with a progress bar per language. The table also takes the speaker notes, slide titles and picture descriptions, has **Copy original** on each row, and exports and imports **CSV** or **XLIFF** (an import is one undo step; a file for a language the presentation does not have is refused, and one for another language than the table shows asks first; links and formatting are kept, pictures and scripts are dropped). Typing in another language never changes the original. The translations are saved in the same file, on the text they belong to, so duplicating, moving or editing a slide keeps them. **Check my slides** lists missing translations quietly. **Save one language…** (Ctrl+K) writes a copy with only that language in it. **Save one language…** marks text that has no translation with its original language (`lang`), so a screen reader does not read it in the new one; the interface parts the page makes (check row, toasts, lesson and narration boxes) say they are English.

**Undo.** Ctrl+Z undoes. Ctrl+Y redoes. The arrow next to Undo lists the last changes. While you type in a field, Ctrl+Z first undoes that typing; once the field's value is in, it undoes the editor's last change. Typing that changed nothing (typed, then deleted or undone) leaves no step behind.

**Find anything.** Press **Ctrl+K** and type a few letters of what you want, for example *new slide* or *border*. **?** shows all editor keys.

![Find box](editor-find.png)

The **File** menu has Save, *Export without editor…* and Print.

![File menu](editor-file-menu.png)

The editor does not open while the audience window is open. Close it first.

**On a tablet or phone.** Open the file and tap the pencil at the bottom (tap the screen once if the buttons are hidden). The top bar becomes short: **▤ Slides** and **⚙ Properties** slide the slide list and the settings in (upright, the settings come up from the bottom), **⋯** holds the menus, *Find* and *Close*. Tap an element to select it, double-tap a text (or tap **✎ Edit text**) to type, and hold a finger on it for its menu. Drag a selected element to move it, pinch to zoom, and pan with two fingers. While you type, the browser's own gestures work in the text (hold to select, paste), the slide follows the cursor, and **✓ Done** in the corner ends typing. **✋ Pan** (bottom bar) lets one finger move a zoomed-in slide around instead of selecting. In the slide list, hold a slide and drag it to move it, or use **Move to…**. In **+ Slide**, each layout has one row under its picture (**+ Add**, **▶ Preview**, **☆**; a phone shows one layout per line so the words fit), so nothing covers the picture. Held upright, a tablet uses the room under the slide: the selected element's bar (text style, bold, bigger or smaller, animate, duplicate, delete, **⋯ More**) and a row of all slides, the open one marked; tap one to open it. **Strip** (bottom bar) switches that row and bar off or on; the drawers stay for everything else. Rows that do not fit fade at the edge (swipe them), and the selection bar keeps **⋯ More** in reach. The Save button says **Download** there: it downloads the updated file (the **⋯** menu shows the file's name and whether your changes are only in this browser's draft); open the downloaded copy from your Files app (Downloads) to keep working on it. The animation timeline needs a wide screen; on a phone use the **Animations** tab. The row of slides under the slide shows a short title under each picture; it is one Tab stop, ← → Home and End move along it and Enter opens the slide in focus. A slide that moves or changes keeps its cell; only a changed slide's picture is drawn again.

Swipe a drawer towards its edge to close it (the settings sheet: swipe its top down); a swipe never makes the browser go back a page, and two fingers zoom only the slide, not the page. On a phone lying down the settings lie beside the slide, and a field you type in stays above the keyboard with its name. A small selected element keeps only one corner handle and the move grip, so a drag on it moves it. While you hold a slide in the list near its top or bottom, the list scrolls along. A number you type in the settings shows on the slide after a short pause (one Undo takes the whole number back). Messages and tips speak of taps and the ↶ Undo button instead of keyboard shortcuts.

**Form view.** On a phone the editor opens in the form view: the slide as simple fields under a small picture of it. There is one field per text in reading order (eyebrow, title, the points of a list, the cards, the cells of a table, a quote and its source), the effect's settings and the speaker notes; an example text from a layout shows as the field's hint until you type over it (the same words typed by you stay yours). A pasted text keeps its lines. Points have ↑ ↓ × and **+ Add point** (Enter in a point adds one after it). **‹ ›** or a sideways swipe go to the slide before or after, a tap on the picture or **▭ Slide view** shows the slide itself, and **☰ Form view** in the bottom bar brings the form back. Once you scroll into the fields the picture scrolls away and a slim bar (‹ slide ›) stays on top; a tap on it shows the picture again. After **Insert** the keyboard goes to the new field. Every change is a normal change: Undo takes back one field or one point at a time. On a computer the same view is under **View › Form view** and in the status bar.

## 5. Pictures and video

- **Replace an image:** select it and click **Replace the image…**. Or drag a file from Windows Explorer onto it.
- **New image:** drag a picture file onto the slide. It becomes an image block. A pasted screenshot works too. Anything pasted is selected, with its settings in the Element tab (Ctrl+Z: *Paste*).
- **Video:** select it and click **Replace the video…**. It can play with the slide or on a click. Until you choose one, the Demo and Video layouts show an empty frame with a play button and *Your video here*.
- **Captions for a video or sound:** select it, then **Captions…** in the Element tab (or Ctrl+K, *Captions*) and choose a WebVTT (`.vtt`) or SubRip (`.srt`) file. It is kept inside the presentation file as plain words, so it works offline and travels with the slide. While presenting, press **C** or click the **CC** button (shown on slides that have captions) to show the words in a box that follows the theme's colours; the choice is kept in this browser, and the presenter and audience windows show the same words at the same moment. On such a slide C shows captions instead of opening the chapter list: use **Shift+C** there. **Save a reading version** adds the words as a *Transcript* under the video or sound, and **Check my slides** lists videos and sounds without captions in a quiet row (its **Add captions…** button opens the file chooser). **Caption place** (Element tab, kept on the media) puts the words *below the media* (the default when there is room, so they never cover the picture), at the *top* or at the *bottom* of the slide; the canvas shows a long caption there while the media is selected (the switch below turns it off). When you replace a clip that has captions, a window asks whether to keep the old captions, choose new ones or remove them; the clip and its captions change in one undo step. A clip that waits for a later click shows no captions until that click (and its position does not decide where the box goes). **Edit captions…** (Element tab, or Ctrl+K) opens a window with one row for each caption: change its words, start and end (like `01:02.500`), delete it, or play the clip from it. Play the clip in the window, pause it and click **Add a caption at the play time** for a new row. The times are checked when you save: the end must come after the start, and a caption that starts after the clip ends is marked (nobody would see it) and blocks Save. A caption that overlaps an earlier one, or reads faster than 20 characters a second, gets a warning that does not block. The caption shows over the clip in the window at the play time. The captions are sorted by start time. Save is one undo step; Esc closes the window without a change.
- **Emphasis stays readable:** with *Dim the rest on this click* (the Walk-through layout) the other points stay legible (4.5:1) and the one in the spotlight gets an outline and a faint tint; in *Plans* the other cards keep their full text and step back by size and surface, and the recommended card is available to screen readers before the click like everyone else.
- **Chart labels** are measured against their column: a long label wraps onto two lines, all labels shrink together down to a floor, and what still does not fit ends with an ellipsis (hover for the whole label). For many or long categories (long Dutch or German words), choose **Horizontal bars** under *Chart › Type*: the labels get a column of their own. The Element tab says when the labels are tight.
- **Narration:** open **Slide › Narration…** (or Ctrl+K, *Narration*) to record your voice for the slide on screen. The browser asks for the microphone only when you press **Record**. While you record, press **Next click** (or the Right arrow) at the moment each click step should appear; the times are kept with the slide. **Stop** ends it. **Play**, **Delete narration** and **Use an audio file…** (WAV, MP3, M4A, OGG or WebM) are in the same window, and **Add captions file…** shows words from a `.vtt` or `.srt` file while it plays. Each change is one undo step. The sound is kept in the file like other sounds and shows in **Pictures and media…**. **Check my slides** lists the slides without narration in a quiet row, once at least one slide has it.
- **Pictures and media…** (File menu, or the **All slides** tab): every picture, video and sound in the file with its size, biggest first, and the slides that use it (click one to go there). **Merge duplicates**, **Remove unused** and **Replace everywhere…** are each one undo step. A file the slides name that is not in the presentation gets its own red row at the top, with every place that uses it linked to its slide; **Relink…** picks a file for all of them in one undo step.
- **Make smaller…** (in the Pictures and media window): PNG, JPEG and WebP pictures over 300 KB can be saved smaller. Pick the largest width (1920, 2560 or keep the size), the quality and the format (WebP, or JPEG; a picture with see-through parts stays PNG). The window shows each picture before and after and the total saving. **Make smaller** is one undo step. SVG, animated GIF, video and sound are never touched, and a picture that would not get smaller stays as it is.
- **Without the editor:** in the presenter view, drag an image file onto an image of the large slide. Or open the Texts drawer (T), tab **Images**, and click **Replace…**.

![Images tab](presenter-images.png)

Pictures you swap in the presenter view stay in this browser. **Save a copy** puts them in a new file.

## 6. Settings

Press **S**, click the gear, or click **Settings** in the presenter view.

![Settings panel](settings-panel.png)

| Setting | What it does |
|---|---|
| Theme | Dark, Light, High contrast, Editorial, Swiss, Boardroom, Studio, Forest, Nocturne, Launch |
| Colours | Change single colours. **Save as theme** keeps them |
| Talk version | The version of the talk to present (made in the editor, below): Next, the counter, the chapter bar, the times and the print follow it |
| Time per slide | Type `1:30` or `90`. The total shows under the list |
| Spotlight | Circle size and darkness |
| Calm motion | Stops the decorative movement that never ends (floating, drifting, glowing, flowing colours) in the whole presentation; things still appear one after the other. Kept in this browser; the audience window follows |
| Clicker | **Set up a clicker**: press the remote's Next, Back and Black screen buttons once each; the keys are kept in this browser and used by the presenter and audience windows. **Test the buttons** shows which command each press triggers (nothing else happens meanwhile); **Reset to defaults** goes back to the standard keys. Tab, Enter and Esc are never learned (they work the panel; Esc stops the set-up), and closing Settings stops a set-up or test |
| Save a copy with these settings | A new file with your theme, times and texts written into it |

| Light | High contrast |
|---|---|
| ![Light theme](theme-light.png) | ![High contrast theme](theme-high-contrast.png) |

**Projector check** shows your slides as a washed-out projector does: lower contrast, greyer blacks, a little blur as seen from the back of the room, and the edges a projector may cut off (texts there get a red outline). Step through the slides with the arrow keys; each gets a *size and contrast* score from the same measures as *Check my slides* (only the washed-out option changes it; the blur and the edge marks change the preview and the edge count, not the score). A text counts as near the edge by its words, not by its box. It is only a preview: nothing is saved.

**Export and import** are at the bottom of the panel.

![Export and import](settings-export.png)

| Button | What you get |
|---|---|
| Export time plan | The planned seconds per slide |
| Export realized times | Planned and real time per slide (opens in Excel) |
| Export theme / Export texts | Your colours / every text |
| Import a file… | Reads any of these files back |
| Use realized times as plan | Your rehearsal times become the plan |

Real times are measured by the presenter view, so rehearse with **P** first. They live only in that window: **export them before you close it**.

**Rehearsals.** Press **Rehearse** in the presenter view to record a run: the time per slide and per click (press it again to stop). The first time you open the presenter view it also asks whether to record every run. The last 5 runs are kept in this browser; **Settings › Rehearsals** (or **Slide › Rehearsals…** in the editor) shows each slide's plan next to them as small bars, the last run's time per click, the time measured (its average and over how many runs) with the plan it proposes, and, per slide, how often *you moved on before a click finished* (counted over the runs that reached that click). **Use my average times as the plan** first lists the proposed plan, old → new per slide (each visit under 3 seconds, passing through, is left out before a slide's visits in a run are added up: two passes of 2 seconds are not a 4-second visit); its button writes them into the file in the editor (Undo takes them back), or uses them in this browser in Settings. A copy without the presenter view has no Rehearsals section. Booth mode and the audience window never record.

**Hear what you said.** Tick **Record my voice while I rehearse** (Settings › Rehearsals, or the **Voice** button in the presenter view's More list) and the next rehearsal also records your voice as one sound with a mark at every slide and click (the browser asks for the microphone only when the rehearsal starts). In the Rehearsals report a press on a slide card (or its **Hear** button), on a run's bar or on a click time plays what you said there. The report ends with a list of the recordings with their sizes, to play or delete. Recordings stay in this browser; in the editor, **Keep in the file** stores one in the presentation like a narration (the file grows and anyone who has it can hear it; copies for the audience or for review never carry it).

**A good routine:**

1. Rehearse with the presenter view.
2. Click **Use realized times as plan**.
3. Pick a theme for the room.
4. Click **Save a copy with these settings** and present from that copy.

## 7. Print and PDF

In Settings, under **Print, handout and PDF**:

| Button | Result |
|---|---|
| Slides | One slide per page, landscape |
| Handout with notes | One slide per page with its notes below, portrait |

In the print window, choose **Save as PDF** as the printer. Leave *Background graphics* on. Every slide prints finished. Tip: the Light theme saves ink.

**Cue sheet** (Settings › *Print a cue sheet…*, or in the editor **File › Print a cue sheet…**): a compact printout without slide pictures, several slides a page. Per slide it lists its number and title, what each click does (the words of the presenter view's next-click line, also for the slides that move by themselves, the road and the flow), the notes, the planned time and when it should be done: the clock time when you fill in a *Start time*, else the time since the start. *With small pictures* adds a picture column. It follows the talk version chosen (in the editor you pick it in the window).

| Handout page | Slides page |
|---|---|
| ![Handout page](handout-page.png) | ![Slides page](slides-page.png) |

## 8. Share a copy without the editor

In the editor, open **File › Export without editor…**. You get `<name>-presentation.html`. It keeps the presenter view and settings, but has no editor, and it is about a third smaller.

Give that file to others. Keep the file with the editor for yourself.

**File › Save a reading version…** makes `<name>-reading.html`: the slides as one plain page for screen readers, reading and print. It has headings, the texts in order, every picture with its description, and the numbers of each chart as a table. Tick *Include the speaker notes* to add them. Choose first which slides go in: the whole talk or one talk version, with or without the backup slides; the list of slides is shown before anything is saved. Slide background pictures come as figures, drawings keep their labels and descriptions, tables keep their head, groups, spans and foot, polls and numbers are counted the way the slides count them, and each slide ends with a short note about what a reading page cannot show (a video, a drawing without a description, a picture that is not in the file). Waterfalls and small multiples come as tables (small multiples with their blank periods kept).

**File › Save slides as pictures…** saves PNG pictures of the selected slide, the whole talk or one talk version, without the controls, at 1920 × 1080 or 3840 × 2160 (4K). Choose whether each slide shows its finished state (after the last click) or its start (before the first click), and whether you get one zip file or separate PNG files. Pictures are drawn offline in the browser, with the slide's own fonts; a video shows as its poster picture or a black box (an empty video frame stays as it is). Numbers in the footer follow the chosen talk version, and "its start" shows effects before their first click (a bar race shows its first period, a waffle an empty grid, a gauge its needle at 0, a rolling number its zeros). Each run has its own cancel: closing the window and opening it again never continues an old run. In Chrome and Edge a zip is written straight to the file you choose, picture by picture. A zip is built picture by picture and separate files are saved as each is drawn, so a long 4K run does not hold every picture in memory; closing the window stops it and says how many separate files were already saved.

*Save a copy with the slides only* (Ctrl+K) leaves out the editor, the presenter view and the speaker notes: a file for the audience. A window asks which slides go in (the whole talk, or one talk version, with or without the backups) and lists them; slides left out, and the pictures only they use, are not in the file. The other copies keep your notes. Copies without the editor (this one and the view-only copy) also leave out the data tables and reusable blocks, and the marks that link slides to them; the numbers stay on the slides.

**File › Save a copy for review…** makes `<name>-review.html` for someone who should read the talk and comment on it. It opens as the slides are presented, with a small bar: **Comments** and **Download my comments**. The copy has no editor, no presenter view, no speaker notes and no data tables. The reviewer types a name once, then writes a short comment on a slide. A click on the slide pins it to that spot. **Download my comments** saves a small `.json` file to send back. A pin is small but takes a tap about 48 pixels wide. Without a mouse, **Pick an element** (under the comment) makes the parts of the slide Tab stops: Tab or the arrow keys move between them, Enter pins the comment to the one in focus, Esc stops. Esc closes the comment window, also when the focus is on the slide; on a phone it opens under the slide, so the slide stays free to click.

In your editor, **File › Import review comments…** reads that file. Each comment becomes a comment on the slide (the *Comment* field of the Element tab), marked with the reviewer's name, on the element it was pinned to. The element is found by a stable id (`data-rid`) that *Save a copy for review…* gives every text and picture in your file and in the review copy (audience copies do not carry it), so moved, copied or reworded elements still match. A comment whose element is gone becomes a note on the slide's first element, marked *could not place*, and the import message counts them. The import is one undo step. Importing the same file again adds nothing twice.

**Play narrated** plays each slide's narration, shows its click steps at the recorded times and moves on when the narration ends. A slide without narration waits for its planned time, or 5 seconds. A video or sound on the slide goes quiet while the voice speaks (change it under **Narration…**, *The slide's own video or sound*: *the voice waits while it plays*, or *plays at full volume*); the words of the narration and of the clips share one caption box. Start it with the **Play narrated** button in the presenter view or in Settings, or with **File › Play narrated** in the editor. **Space** pauses and resumes, **Esc** stops, **C** hides the captions. **Next** and **Back** still work and start that slide's narration again. With an audience window open, the video or sound policy is applied there too (the window that plays the clip sound): clips go quiet in the audience window while the voice speaks.

**File › Save a narrated copy…** makes `<name>-narrated.html`. It has no editor, no presenter view and no speaker notes. It opens with a **Start** button (browsers need a click before they play sound) and then plays by itself through the talk.

**File › Save a show pack…** writes one matched set for a backup operator, named `<deck>-<version>-<date>-…`: the audience copy (no editor), a print copy (open it and choose *Save as PDF* in the print window; it needs the audience copy next to it), the cue sheet (a page with the clicks, notes and time of every slide), a media checklist (every picture, video and sound of the talk version with its size and slide) and `README.txt` (the files, when the deck was last saved, how to run it). Choose the whole talk or one talk version, and one zip file or separate downloads.

**Lessons in a narrated copy.** A quiz slide waits for the viewer: Next does not work and the narration does not go on until an answer is chosen (click, tap, Enter or Space on a focused answer, or the key 1 to 9). Then the right answer shows, with feedback for the chosen answer and a **Continue** button. Write the feedback in the editor: select an answer, then **Element › Quiz in a narrated copy › Feedback when this answer is chosen** (without text a standard message shows). The copy keeps the slides seen and the answers in the viewer's browser, so the next visit offers **Continue where you left off** or **Start over**; a small bar shows the progress, and its **Start over** button needs two presses. A **Transcript** button (or the key **T**) lists every narration caption slide by slide, with a search box that marks the words found. On a wide screen it sits beside the slide and the slide gets smaller to make room; on a phone it fills the screen, the lesson behind it is not reachable by Tab, and closing it puts the keyboard back where it was. A click on a line goes to that slide, shows the clicks that were showing at that moment and plays the narration from there; the line being spoken is marked while it plays. A slide with a narration but no captions shows its speaker notes as its transcript: **Save a narrated copy** asks first whether to keep those notes (only for such slides) as `data-transcript`; say no and those slides have no transcript. A viewer without a mouse can press Next twice within 4 seconds to skip a question (booth mode and moves-on-by-itself slides skip it too); skipped questions are written down, and progress is kept per saved copy. Only answers that are on the slide can be chosen (by key, tap or Enter); confetti and other celebrations play only after the right answer.

**Branching lessons.** An answer can send the learner to a short slide of extra help: select the answer, then **Element › Quiz in a narrated copy › After this answer, show** and pick the slide (make it a backup slide, or tick *Skip*, so the normal run never meets it). It shows after **Continue**, and then the lesson goes on after the quiz. For extra help of two or more slides in a row, put them together as backup slides and, on the last one, set **Slide › When this extra-help slide is done** (back after the quiz, or at a slide you choose); one slide with no setting goes back by itself. Extra help must be a backup or skipped slide and must go back to a slide after its quiz: a slide of the normal run, or one at or before the quiz, is ignored (the route window says so, and `deck.py validate` reports an error). The progress bar says *Extra help* there, the progress counts only the lesson's own slides, and the transcript lists the extra help a learner has seen after its quiz. **Slide › Preview every route…** (also in the Narration window) lists every path through the lesson by answer, with the slides and the total time, and plays the one you press in a new tab.

To present in another language, add `?lang=nl` to the address or pick it in **Settings › Language of the slides**; the presenter view and the audience window follow each other. A text without a translation stays in the original language, and a screen reader speaks each part in its own language: translated parts say their language (`lang`), the rest says the original, also in the editor's canvas and in the reading version. The reading version, the PDF and the pictures use the language shown in the editor.

## 9. Tips and good to know

- Everything works offline. The fonts and images are inside the file.
- Settings are saved **in this browser, on this computer**. To use them elsewhere, use **Save a copy with these settings**, or export and import.
- Add `?templates=1` to the address (`Presentation.html?templates=1`) to see the hidden slide templates after the last slide.
- For a screen at a stand, add `?booth=20`. The talk plays by itself, 20 seconds per slide, and starts again at the end. Any key, click or touch stops it. You can also start it in Settings under **Booth mode**.
- The screen does not dim or lock while the presentation is open.
- If Windows has animation effects turned off, press **M** to turn them on.
- If a slide's script fails, Next and Back still work.
- Live captions (Settings) send your microphone sound to Google or Microsoft. Do not use them for confidential talks.
