# Make and give a talk: the guide

`Presentation.html` is a whole presentation tool in one file. It opens on a 15-minute demo of 27 slides in English, Dutch and French, and holds 100 layouts, a presenter view, an editor and 10 themes. It works offline.

Each entry says what a feature is, where to find it, its key (if there is one) and one tip.

**Which browser?** Chrome or Edge on a computer for everything. What works in Safari, Firefox and on phones: [Browsers: what works where](BROWSERS.md). The file needs a current browser: Chrome or Edge 111 or later, Firefox 121 or later, Safari 16.4 or later. An older browser, or one with JavaScript off, shows a short message instead of the slides.

![The opening slide](slide-01-title.png)

**Contents**

1. [Start here](#1-start-here)
2. [Present a talk](#2-present-a-talk)
3. [Presenter view](#3-presenter-view)
4. [Connect the room](#4-connect-the-room)
5. [Extra windows](#5-extra-windows)
6. [Edit slides](#6-edit-slides)
7. [Save and earlier versions](#7-save-and-earlier-versions)
8. [Layouts and effects](#8-layouts-and-effects)
9. [Text, pictures and media](#9-text-pictures-and-media)
10. [Charts and data](#10-charts-and-data)
11. [Timing, talk versions and rehearsals](#11-timing-talk-versions-and-rehearsals)
12. [Narration and lessons](#12-narration-and-lessons)
13. [Languages](#13-languages)
14. [Review and comments](#14-review-and-comments)
15. [Share and export](#15-share-and-export)
16. [Check and accessibility](#16-check-and-accessibility)
17. [On-device AI (Chrome and Edge)](#17-on-device-ai-chrome-and-edge)
18. [Settings](#18-settings)
19. [Keys](#19-keys)
20. [Troubleshooting](#20-troubleshooting)

## 1. Start here

### Your first talk in 10 minutes

1. **New talk.** Open `Presentation.html` in Chrome or Edge and press **E**. Choose **Start a new talk**, pick **Blank** or a starter, then **Create my talk**. Your talk takes the place of the example in this tab.
2. **Type.** Click a text and type over it. Example words are underlined with dots: what you do not change, *Ready to present* takes out (it lists each one, and one button brings them back).
3. **Save it as your own file.** Press **Ctrl+S**. The window suggests a name made from your title (*why-bees-matter.html*); `Presentation.html` keeps the example. The name stays with your title slide: moving another slide to the top does not change it. Until this first save, Save's tooltip says *Save as a file of its own*. From then on **Ctrl+S** writes into your file.
4. **A chart.** **+ New slide** › *Charts*. Type your numbers in the table under *Element*.
5. **An icon.** *Insert › Icon from the library*. Search a plain English word (*flower*, *bug*, *users*); when nothing has that name, the window offers words to try and **Search online**.
6. **Speaker notes.** Open the notes under the slide and write what you will say.
7. **Animate.** Select an element, press **Animate** and pick one. The tiles play once when the list opens, and again under the pointer. The element then carries a small mark on the slide (*Bounce in · starts on click 1*), like the effects do.
8. **Rehearse and share.** Open **your new file** (not `Presentation.html`), press **P** for the presenter view, then *More › Rehearse* to time a practice run. *File › Share and export… › Save audience copy* writes a copy without notes; a message names the file and its size.

**Present or Rehearse shows the example.** The tab you started in still holds `Presentation.html`. When you started a new talk here (not saved yet, or saved into a file of its own), every way to present (**P**, **F5**, **F**, the Presenter and full-screen buttons, *Rehearse*) first asks: save your talk, or preview it in a new tab. To present your talk, open its own file. A file of your own with changes not saved yet presents at once, as it is saved; the strip over the slides offers your changes back.

### The basics

1. Open `Presentation.html` in **Chrome or Edge**. Double-click it, or drag it into the browser. No install, no internet. On a slow device a thin line glides in the middle while the file opens.
2. Press **F** (or **F5**) for full screen. Press **→** or click to move on, **←** to go back.
3. Press **E** to edit. Click a text and type. Click **+ New slide** to add a slide from a layout.
4. Press **Ctrl+S** to save. The first time, pick this same file and allow it to be replaced.
5. Press **P** for the presenter view: your notes and timer on one screen, the slides on the projector.
6. Press **S** for settings: theme, time per slide, print and PDF.

**Keep the original safe.** *Start a new talk › Create my talk* in the example: your first save makes a new file, and the example stays as it is. For a file of your own, *Save as a new file* (or a copy of the file) keeps the original.

**Try it online.** Open `https://belgian-coder.github.io/Html-presentation-creator/Presentation.html`. Add `?templates=1` to the address to see every layout after the last slide.

**First key hint.** A viewer who opens a copy without the editor sees a small key hint once (arrows, **F**, **?**). It fades by itself. A slide that names the keys itself passes the hint on to the next slide. A file with the editor shows *E edit · → present* once instead, until the first key or click. **?** opens the list of keys that work for a viewer. On a wide window the list has two columns (getting around and the windows; then marking and showing) and shows whole; press a key to see its row light up. In a copy without the editor or the presenter view, **E** or **P** says so in a short message. Lines of the demo that point to those keys (*Press E to edit*) are left out of such copies (`data-needs="editor"` or `"presenter"` on the element).

**Tips on the bar.** Rest the mouse on a button of the controls bar, or Tab to it: a small tip names it, with its key (*Presenter view* **P**). The first time a file opens in a browser, **Next** on the bar is lit in the accent colour while the first slide shows: it is the one next step. It goes for good once you leave the first slide. The counter (*4 / 16*) keeps one width, so no button in the bar moves when the number changes.

**End card.** In a copy for viewing (no editor, no presenter view), Next on the last slide shows all slides with a small card under them: **Start over**, **Print / PDF** and **Reading view**.

**On a phone or tablet.** The slide fills the width and a tap on it opens it full screen. All of it is in [On a phone or tablet](#on-a-phone-or-tablet).

**A tablet held upright** keeps the phone view. On a tablet the first hint says that a tap on the left or right third also moves between slides.

**Votes on the phone.** A phone poll keeps the pick on that phone only: it is saved in this browser (never in the file) and comes back when the page opens again. The hint says so, and the percentages are the slide's example results; nothing is sent to a shared count. A quiz answer is kept the same way.

**Poll pulse.** When a poll shows its result, each answer button on the phone fills to its share with the percent, and your own pick keeps a ring. One light vibration and a spoken line ("Result: the top answer and its share") say it; with reduced motion on, there is no fill growing and no vibration.

## 2. Present a talk

Press **F** for full screen, then move with the arrow keys or a clicker. A clicker works as it is. If yours sends other keys, use *Settings › Screens and devices › Clicker*.

**Next and Back.** Next shows the next animation step or slide. Back always shows the earlier slide **finished**, so no animation replays.
- **Keys:** **→ ↓ PageDown Space Enter** go on; **← ↑ PageUp Backspace** go back.
- **First and last:** **Home** and **End** jump to the first and last slide.
- **Go to… (Ctrl+K):** in a copy for viewing, **Ctrl+K** (**Cmd+K** on a Mac) opens one box that finds slides and settings together. Type a few words (or a number): slides are found by their heading, their chapter and their words, in the language they are shown in, and Settings cards by their name and words. Each result shows its key (a slide's number, **S** for Settings; on a touch screen only the slide numbers), and the words around the match when its name does not hold it (*captions* in a slide's text, underlined). Once the talk has started (past the first slide, or full screen), slides come before settings, unless a whole word you typed names a setting (*theme*, not *capt*). While the box is open, the page behind it is out of reach. **↑ ↓** choose, **Enter** goes, **Esc** closes and puts the keyboard back; on a touch screen a tap on a result goes, and the magnifier in the phone's All slides sheet opens the box.
- **Go to a number:** type a slide number and press **Enter**, as in PowerPoint. A small "Go to 9" label shows while you type; **Esc** cancels, and the number waits five seconds for the next digit. It works in the presenter view and on the audience screen, also while the keyboard is on Next. On an AZERTY keyboard the digit row works with or without Shift.

**Click items.** Some slides need extra clicks before they move on. On slide 8 of the demo each click moves the chart one year on, and a note pops in where it matters. Every slide works this way, and you change it in the editor like any other slide.

![Slide 8](slide-08-race.png)

**End of the talk.** Next on the last slide zooms out slowly to all your slides, with the last one lit. The presenter view says *Talk ended*, stops the clock and shows your total time against the plan (*18:42 of 20:00, 1:18 ahead*). On the last slide the Next picture is an *End of the talk* card. At the end the clock button says *Reopen the clock*, and the cue and audience warnings rows go. When you ran late, the presenter view suggests what to skip in one short card over the top of *Coming up*, which stays in view. Where the next slide was, a one-line verdict (*On time*, *1:18 over*) heads a chart of each chapter's planned and real time; the bars grow in one after another. Chapters you never showed (you pressed **End**, or jumped) say *skipped* and do not count as time saved: the verdict and the total hold your time against the slides you showed (*3 of 7 chapters visited*). **Save report** downloads it as a small web page; **Copy the numbers** puts the total and each chapter's time on the clipboard as a few lines of text (on a phone the last Next says *Show all slides*, and swipes and the Black and Hold taps tick where the phone can vibrate). Click a slide to zoom into it, for a question; the arrow keys move between the slides and Enter opens one. **Back** (Page Up, or Left on the lit slide) or **Esc** zooms back into the last slide; a small line under the grid says so, and the presenter view's Next button turns grey (*Talk ended: Esc goes back to the last slide*). If you ended early, the time card says *of 3:40 planned for the slides shown*. With *Calm motion* or reduced motion it fades instead. A screen reader hears *End of the talk* each time Next is pressed there. A talk of more than 60 slides shows them larger, six in a row, in a grid that scrolls and opens at its end. After a rehearsal that ended here, a line says *Rehearsal saved · Today 10:04* with **See report** and **Use what really happened as my plan**; that button asks first (*Change the plan of 12 slides?*) because the plan is this browser's. Under the bars a *Next time* line names the slide that ran furthest over its plan, with a button that goes to it; a run under 30 seconds says it is too short to measure. A *Best chapter* line names the chapter that finished furthest ahead of its plan (at least 15 seconds and 10 percent, and only chapters where every slide was shown); the planned times stay in your window. On the projector a small thank-you card, the curtain call, first says how many minutes you spoke and how many slides were shown (never the plan), for about 2 seconds (a little over 1 second with less motion), then fades into the grid. It is never saved and never shown in your own window. In the presenter's window the grid also says the time you spoke against the plan and the slides shown (*14:32 of 15:00 · 27 slides shown*) above the key hint.

**Chapter bar.** The bar at the bottom has one segment per slide. Click a segment to jump there. In a long talk the segments join into one line with a knob on the slide you are on: press and drag along it, a card names the slide, and the release goes there. With a mouse the bar is a small pill in the middle, with the counter between **‹** and **›**, and the chapter bar is a thin line just above it. It hides when the mouse is still and comes back when you move the mouse. **Tab** reaches the whole bar in one stop, the arrow keys move along it and **Enter** goes there. The counter (*4 / 16*) opens a list of all slides. On a desktop the list has a **Show as a grid** switch: a picture of every slide under its chapter's title; type to filter by number, heading or chapter, move with the arrow keys by rows (Esc clears the filter), and the slide you are on stays in view. In the list, typing the first letters of a title goes to it. On a phone the progress bar is one slider for a screen reader and the keyboard (arrow keys, Home, End), and its dots are not separate Tab stops.

**Spotlight and zoom.** **L** darkens everything except a circle around the mouse. **Z** magnifies around the mouse. The mouse wheel or **+** and **−** change the size. **Esc** ends them. Tip: *Settings › Look › Spotlight* sets circle size and darkness. It can also show the spotlight by itself while the mouse moves, which suits a remote that moves the mouse.

| Spotlight | Zoom |
|---|---|
| ![Spotlight](audience-spotlight.png) | ![Zoom](audience-zoom.png) |

**Laser pointer.** Hold **Ctrl** and move the mouse for a red dot on the slide. **Ctrl+L** keeps it on. The audience window shows it too. **Esc** ends it.

**Tool chip.** While Pen, Highlighter, Spotlight or Zoom is on, a small chip in the corner of your slide names it and how to end it (*Pen · X wipes · Esc stops*). No message lingers over the slide.

**Pen and highlighter.** **D** draws, **Shift+D** highlights, **X** wipes the drawing on this slide. (**H** holds the audience in the presenter view; in a copy without it, **H** is still the highlighter.) On a touch screen the pen's message has a **Highlighter** button.
- **Per slide and click.** Drawings belong to their slide and click. Back there, they show again. The audience window shows the same.
- **Kept in this browser.** A reload keeps them. *More › Save drawings as a PDF* prints every slide with its drawings (choose "Save as PDF" as the printer). *More › Clear all drawings* removes them. Without the presenter view, both buttons are in *Settings › Sharing and print › Print, handout and PDF*.
- **Kept in the file.** In the editor, *Slide › Drawings from the talk › Keep drawings in the file (All menus)* writes them into their slides (one undo step). A line drawn at a click appears at that click again. The talk's own lines are then cleared, so they do not show twice; **Ctrl+Z** brings them back. *Slide › Drawings from the talk › Remove kept drawings (All menus)* takes them out of every slide; *Remove kept drawings from this slide* only from the selected one. Copies keep kept drawings, except a copy for review: there, choose **With drawings**.

**Black and white screen.** **B** or **.** blacks out the screen; press it again to return. **W** shows a white screen the same way, in every window. With the pen (**D**) or highlighter (**Shift+D**) on a black or white screen you draw on a blackboard or whiteboard of that slide: the lines show above the blank screen, come back with it, and stay off the slide itself; **X** wipes them. While the screen is black, **Esc** first shows the slide again in a viewer's window; in the presenter view and in the audience window **Esc** keeps it black (the presenter view says so once) and **B** shows the slide.

**Change a number while presenting.** Point at a counter, timer, gauge or poll. A small **− value +** bar appears. Click − or +, or click the value and type. The effect starts again from its first click and the audience window follows. The file keeps its own number.

**Find a slide for a question.** Press **Ctrl+F** or **/** (or *More › Find* in the presenter view) and type a few words. Every slide with them in its title, text or notes is listed with a small picture. Pick one to look at it privately: only you see it. Before you type, every slide is listed as a small picture. The arrows move through the matches while you type, and a screen reader says how many slides were found and which one is chosen.
- **Show to audience** puts it on the projector.
- **Show it finished** shows it with all clicks done.
- **↩ Back to where I was** returns both windows to the slide and click you left.

**Backup slides.** Backup slides for questions come after the last slide. Next never goes there. Open them from the Slides drawer or the chapter list.

**Talk versions.** When the file holds talk versions (a 10-minute talk, a workshop), a viewer picks one with the *Talk version* tile in *Settings › Quick*. Next, Back, the counter, the times and the print then follow it. An address ending in `?route=name` (or `#slide-name?route=id`) opens the file on that version. Versions are made in the editor: [Talk versions](#11-timing-talk-versions-and-rehearsals).

**Video on a slide.** **K** plays or pauses the video of the slide on screen. On such a slide **?** opens the key list. On a touch screen the list shows the gestures as small chips (swipe left or right, swipe up, tap, drag the bar) instead of keys; the arrows nudge once, not with reduced motion.

**Picture full screen.** Click a photo on the slide, or Tab to it and press **Enter**. It grows from its place to fill the slide. Esc, a click, **Next** or **Back** closes it; Next does not go on while it is open. The audience window and the presenter view show it too. A picture from the web shows its credit in small type under it. With less motion it shows at once; with Calm motion it fades in. Photos open by default; logos, icons, SVG files and small pictures do not. A picture you insert from your computer, paste or drop in the editor starts with it off. The Element tab's **Opens full screen when clicked** changes that for one picture.

**Watching on a phone or tablet.** Swipe left or right, or tap the left or right third of the slide, to go back or on. The slide follows your finger a little and snaps. Tap the middle to show or hide the controls (held upright they stay, and a tap on the picture opens the slide full screen instead of moving it). Pinch to read small text, drag to move the zoomed slide, double-tap to fit it again. Settings and the slide list come up from the bottom; pull the handle down to close them.

**Booth mode.** For a screen at a stand, add `?booth=20` to the address (or use *Settings › Talk › Narrated and booth play › Play by itself*). The talk plays by itself, 20 seconds per slide, and starts again at the end.
- **Stops on touch.** Any key, click or touch stops it.
- **Slide times.** A slide with its own *Moves on by itself after* time (`data-advance`) uses that time for each click. Other slides use the booth time.
- **Waits for media.** A slide with a narration or a playing video stays until it is done. A video that fails or stands still for 10 seconds is not waited for. Break slides are left out.
- **Locked with `?booth=`.** Visitors can only go to the next or previous slide. The editor, presenter view, settings, black screen, pen, zoom, spotlight, camera and notebook do not work. A touch only pauses. The controls bar then shows a **Play** button with *Resumes in 60 s*: press it to go on at once. After a minute without a touch, the talk starts again from the first slide, with drawings, zoom and open windows cleared.
- **Leaving a locked booth.** There is no key for it, on purpose. Leave full screen (Esc or F11), remove `?booth=20` from the address and load the page again.

### On a phone or tablet

The slide fills the width at the top. A tap on the slide's picture never moves the talk: it opens the slide full screen. Pinch to zoom, double-tap to zoom or fit, and press **Close** or **Esc** to leave (on an upright slide a swipe down closes it too; a turned slide, as it opens on an upright phone, closes by **Close**, **Esc** or turning the phone, and every swipe goes along the slide); a new click or slide closes it too. In the full-screen slide, tap the slide's left or right quarter (or the margin beyond it; a chevron marks each end), or swipe along the slide, to go on or back. Its counter, like the bar's and the notebook's, counts the slide's parts: *part 1 of 5* before the first click, *part 5 of 5* after the last; the view follows, and a screen reader says the new words in the slides' language. A what-if, a poll, a wheel, a kanban board or an applause meter opens live: drag the what-if's slider and tap a poll's answer (your one vote; a tap on another answer moves it) on the big slide. A camera slide opens as a still picture (turned, the camera's picture would lie on its side). Dragged with a finger, the what-if's slider is pulled to a preset about a place away (a magnet that lets go a little further out), the preset's name shows in a small bubble over your finger while it holds, and landing on a preset gives a short tick and a small pop of its button (with reduced motion only the tick: the phone's ticks stay with reduced motion); the arrow keys still move one place at a time. Its controls keep their look but take a finger anywhere near them (44 px or more), and the slider is a tall strip with a big thumb that grows while you hold it. A tap on a poll's picture opens the slide full screen and casts no vote: vote with the answer buttons below the picture, or on the full-screen slide, where the answer is marked and a screen reader says *Your vote* and the answer. A second finger never takes the slider from the first (a pinch with one finger on the slider zooms and leaves the slider where it is), and the slider's ends are its own (the − and + buttons sit beside them). Every what-if slider on a touch screen works this way: in the phone's words, on a tablet's slide upright or lying down, and full screen, with the same big knob (28 px or more), magnet, bubble and tick; two presets two places apart still leave the place between them in reach. A poll's *Your vote* tag lies over the row, so no answer moves when you vote. On a turned slide with room around it, the chevrons sit in the margin beyond the slide. With a keyboard, **⋯** › **Open the slide full screen**, or Tab to the slide's picture and press Enter. The outer 24 px of the screen are left to the phone's own gestures. Its words show below it in large type: only what the clicks so far show, with charts, polls and what-if numbers as tables. Tap the words to show the next click; a tap on the last click goes to the next slide (the last line says so: swipe left or tap). A card's number leads its title on one line, and lines that name keys are left out. On a slide with clicks still to come, the steps to come are listed greyed under the words (their headings, or for a list of steps such as map pins, cycle steps and branches, their names). A chapter slide shows its number and title large. A list that comes line by line (ticks, a checklist) leads a line already shown with a check and dims the lines still to come. A poll shows its answers as large buttons in the phone's words: a tap adds one vote, and the button fills with the accent for a moment, shows *Your vote* and gives a short vibration where the phone has one. A quiz shows its answers as buttons too: a tap picks one (the first tap counts) and says Correct or Not quite, with confetti for a right answer and a shake for a wrong one; Next still moves on and shows the right answer. Once the poll's results show, each answer button also shows its share and a thin bar (the slide's tiny - 42 + controls stay hidden on a phone). A fact's side note sits on its own muted line, a link row is 44 px high and shows the host it opens, and a bar chart's table gets a thin bar for its newest year that follows every click. While the **⋯** menu is open, the slide and the bar are dimmed: a tap, drag or swipe there only closes the menu, and a swipe across the menu moves no slide. The menu also closes when the talk moves on. Tab leaves it (the arrow keys move along its items). In a copy for viewers, **⋯** also has **My notes** (with a count of what is kept) and **Bookmark this slide**, and a bookmarked slide has a small star over its place in the progress bar. A slide has one bookmark, at whatever click you set it; on a bookmarked slide the item reads **Remove bookmark**. **⋯** › **Share this slide** (every copy for viewing) puts the slide's title and its link (`Talk.html#slide-name`) on the clipboard and says so. When the notebook holds your own note on that slide, it first asks whether to add the note. A phone lying down (under 500 px high) shows a slim row of answer buttons over the foot of a quiz or poll slide (a tablet or a touch board keeps the whole slide, so a mirrored screen shows no answers); a quiz answer is never marked right before its click. On a very narrow screen (under 260 px, such as a phone at 200% zoom) the bar is Back, Next and **⋯**; All slides is in the **⋯** list. A what-if shows its slider and preset buttons in the words, large enough for a finger: they move the slide's own. On a tablet held upright (600 px or wider) the what-if plays on the slide itself, whose controls are large enough there, and the words show no copy. It and any other slide played by touch also have a **Turn your screen sideways to play** button: it goes full screen and turns the screen where the browser allows it, and says so where it does not. On the title slide a tap anywhere on the words (**Tap to start**), or a tap on the slide's *Swipe left to start* line, starts the talk. A slide with only its picture and a title says nothing twice. A message over the words stays as long as it takes to read and stands above the **Up next** line. At the foot, **Up next** names the next slide; on the last click of a slide it says *Swipe left or tap for:* and the title of the next slide, and Next pulses twice (not with reduced motion). A long press on the words never moves on. A screen reader hears the words once: the whole slide above is hidden from it, and its controls are no Tab stops (a finger still plays them); the words come before the bar in the Tab order. Three taps, three jobs: a tap on the slide's picture opens it full screen and never moves the talk; a tap on the words shows the next click; a tap on the screen's outer 24 px, over the picture or the words, goes back (left edge) or on (right edge). The words glide in from the side you swiped (not with reduced motion). A phone lying down marks the poll row you tapped with a check, a ring and a small *Your vote* under the answer, and says once that a vote was added. The bar at the bottom holds back, a thin line with a knob, the slide number, next and **⋯** (under 360 px wide the line is left out: the slide number says where you are). Drag along the line to move through the talk (with a keyboard, the line is one Tab stop and the arrow keys move along it); tap the number for All slides. **⋯** opens Settings and All slides, plus Edit and Presenter view when the file has them. Its top row is for reading comfort: **Auto**, **Light** or **Dark** sets the colours (Auto follows the phone's light or dark mode), and **A−** / **A+** make the words under the slide smaller or larger; both stay in this browser. After **Dark**, **Light** brings back the light theme you had before (and the other way round). A phone lying down has a **Colours** button in its bar with the same **Auto**, **Light** and **Dark**. On an agenda slide the chapters in the words are buttons that go to the chapter, so a screen reader hears each chapter once. Swipe up on the slide to open All slides: a picture of each slide, under its chapter's title. Pull its head down, or press **Close**, to close it. After a few swipes, a tip says once to turn the phone for a bigger slide. Lying down, the slide fills the screen with all buttons. After the last slide, Next shows a two-column list of every slide under **Back to the last slide**: tap a slide to go there. Drag along the thin progress bar at the bottom to scrub: a bubble names the slide under your finger as soon as it lands, and the slide changes when you lift. A tap goes to the slide the bubble named, and a jump of several slides offers *Back to* the slide you came from. On the first slide a tap on the words starts the talk, and **In this talk** lists the chapters with their number of slides: tap one to go there. **Go on where you left off:** a copy for viewing remembers, in this browser only, the slide and click you reached and the slides you saw. Open it again and the first slide offers *Go on at 14 · Who overtakes whom?* (with a small picture of that slide) above **In this talk**, whose chapters show *✓ Seen* or *2 of 4 seen*; on a computer or a phone lying down a message at the top has the same button for six seconds. **⋯** › **Forget my place** clears it. Nothing of it is saved in the file.

## 3. Presenter view

Press **P**. Use it with a projector: set Windows to **Extend** these displays (Windows key + P) first.

1. A second window opens. This is what the audience sees. If the browser blocks it, the presenter view opens anyway: press **Open audience window** in the message.
2. In Chrome or Edge it opens on the projector by itself once you allowed it (*Two screens*, in chapter 4). Elsewhere, drag it to the projector, click in it and press **F**.
3. Present from the first window. The audience window follows every click.

![Presenter view](presenter-view.png)

The slide sits at the top left in its own 16:9 frame. Your notes fill the width under it. On a slide with clicks, small dots centred just under the slide show where you are (*Click 2 of 4*); only you see them. The side column shows what comes next, the time and the buttons.

![The click dots under the slide](presenter-click-dots.png)

| Part | What it shows |
|---|---|
| Top bar | **Slides** (G) and the keyboard button (K or ?) open their drawers. The version button (only when the file has talk versions) names the version you present. **Full screen** and **Exit** sit in the corner |
| Next | A chip (*Next slide*, *2 clicks left*) and what the next click does, on one line. A quiet bridge line under it (two lines where there is room) gives the planned time left in this chapter (or the next chapter and its plan) as a small chip, then your way to the next slide: a notes line of this slide that starts with **→** (a transition you wrote, such as *→ Which brings us to the money.*), else the first sentence of the next slide's notes (not when the next slide is another speaker's: the speaker box quotes its first line, *Opens with*, so it shows once). While clicks are left on this slide it starts with *After this slide:*. Your **→** line lights up when it is due: at the slide's last click, or in the last 5 seconds of its planned time. Nothing moves. The **→** lines are your own cue: the reading version, the handout with notes, PowerPoint notes, the cue sheets and narrated captions leave them out, also a **→** line after a line break inside a paragraph. A phone leaves it out. Under it a large picture of the next slide as it opens (what the audience will see first), with a chip such as *4 clicks* when it holds clicks, or of the slide after the next click. *needs your click* means an effect rests until you click |
| Time card | The planned time left in large type, in the colour of your pace: ahead (teal), on schedule, behind (amber), far behind (rose). Past zero it turns rose (*+00:40 over*). Beside it the clock, large too in a wide column; under them, on one line, the time since your first Next (click it to pause) and the pace. The bar along the bottom has one piece per chapter (slides in a row with the same title), as wide as its planned time. Each piece fills in the colour of its pace; the chapter you are in fills to where the plan puts the slide you are on, and a thin tick shows where the plan says the talk should be by now (the timer over the planned time). A gap between the fill and the tick is the time you are ahead or behind, as the pace words say; the chapter you are in breathes softly. After a kept rehearsal a faint dotted ring (the ghost runner) shows where that rehearsal was at this moment of the talk: ahead of it or behind it, at a glance. Point at a piece, or Tab to the bar and use the arrow keys, to see its name and *2:10 of 3:00*. With a kept rehearsal, a quiet line in the card compares with it in words: *Compared with yesterday's run* before you start, then at each slide *+0:40 vs Tuesday's run* (you reached this slide 40 seconds later than that run; − is earlier). The line is there from the start, so Start and Next move nothing |
| Status strip | One slim line above your slide, its room always kept, so **Hold**, **Release**, **Start**, **Black**, **White** and the first Next move nothing; nothing lies over the slide or the Next picture. It starts with **LIVE** (red) while an audience window answers, **BLACK** or **WHITE** (grey, with a grey line round your slide) while that window shows a black or white screen, or **HELD** (amber) while it shows the hold screen. When you start a rehearsal, the *Rehearsing* chip says so for a few seconds, so no message covers your notes. Then a chip for each state that is on: the hold with its message, once (*Hold screen: "Back at 11:00"*, with **Message** and **Release**; with no audience window *Hold screen on (no audience window)*), *Audience screen is black*, *Rehearsing* (with *REC 0:12* while your voice is recorded), *Recording run* (quiet, while a plain run is kept because you said *Yes, record*), *Coach listening*, *Camera on*, *Live captions*, *Extra windows*, *Offline*, *Timer paused* (with **Resume**) and *Over by 0:14* once the talk runs past its planned time (the same time as the big *+0:14 over* of the clock). **Message** opens the hold message field right under the chip, over the top of your slide, never over *Coming up*. Each has a dot and, where it can, **Stop**. *Press Esc again to leave* shows at its end |
| Speaker | Who speaks, with the time of their turn (*2:10 of 6:00*) |
| Small-screen hint | On a small screen with a mouse, *Audience window: not open.* shows as one quiet line with an **Open audience window** button in the kept row under the time card, for 12 seconds. It never covers the slide or the Find field and moves nothing |
| Coming up | When the side column has room, the slides after the one the Next picture shows, as small pictures above the buttons: one row on a small screen, up to three rows on a tall one. The pictures are as big as the room allows, with their captions inside, and the rows fill the width. A chapter of more than one slide that starts has an amber edge. Click one to go there. With room for the titles only, Coming up keeps just their two lines and the Next picture gets the rest |
| Notes | Your speaker notes, large, under the slide. **A−** and **A+** change the size |

**Buttons.** One row at the bottom of the side column: **‹**, the slide number (*4 / 38*), **›**, then **Black**, **Pen**, **Spotlight**, **Zoom**, **Hold** and **More**. Each is an icon over a short word; in a narrow window (such as 1024 x 768) only **Black** and **Hold** keep their words, the others show their icons (point at one for its name), and **Zoom** moves to *More* (**Z** still zooms). On a 4K screen the words and icons grow with the clock, and from 2560 px wide **Next** keeps its word. A button that is on is lit. **Start** or **Pause** for the timer is in the time card.

**Talk version.** When the file has talk versions, the button in the top bar shows the one that plays (*All slides* when none). Press it, or press **↓** on it, for a small list: each version with its slide count and planned time, the one that plays with a check mark. Pick one with a click, the arrow keys, **Home**, **End** and **Enter**; **Esc** closes it. It works at any time, nothing around it moves, and the audience window switches with you. An address with `?route=name` opens the presenter view on that version.

![The presenter's talk version button and its list](presenter-version.png)

**Set up.** Before your first Next, a *Set up* box shows the talk version, the camera and, the first time, the question whether to record every run (a dot on the closed line says it waits). After the first Next it goes away. *More › Set up* brings it back; **Done** or **Esc** hides it. On a phone the box is one line, *Set up ›*, that opens as a sheet from the bottom. The More list shows each item with its icon and, where there is one, its key.

**Your own look.** The presenter view keeps calm dark colours, also with a light theme, so it never lights up a dark room. The slides keep their theme. To give the presenter view the colours of the slides, tick *Settings › Look › Presenter view in the colours of the slides*.

**Audience sees.** While the audience sees something other than your slide (the hold screen, or a slide you look at privately with Find), a small **Audience sees** picture shows it at the end of the status strip above your slide. **Black** and **White** keep your slide in view under a dark or light veil; the status strip above it says *Audience screen is black*. When the strip is short, each state first shows its short words (*Black*, *Offline*, *REC 2:14*), then only its dot, the least important first; the whole words stay in the tip. The hold keeps its words longest, then says *Held* or *Held: “message”*. Tab to a shortened chip, or tap it, to read its whole words in a small tip under the strip; **Esc** hides the tip. Messages appear over the bottom of the slide frame, never over your notes or the time.

**Break slide.** On a break slide a row offers **−1 min**, **+1 min**, **+5 min** and **End break now**. The countdown changes in every window. Nothing is saved.

**More.** The rest sits behind one **More** button, in two groups. A click elsewhere or Esc closes the list.

![The More list](presenter-more.png)

| In More | What it does |
|---|---|
| **Now:** Find, White screen, Hold message…, Reset timer | Find a slide for a question. A white screen (W). Type the hold screen's message before you press Hold. Reset the timer |
| **Now:** Save drawings as a PDF, Clear all drawings | Print the slides with your pen lines. Remove all pen lines (shown once you drew) |
| **Set up and rehearse:** Set up | The talk version and the camera again |
| **Set up and rehearse:** Rehearse, Record voice, Coach me | Record a run. Record your voice in the run. Coach your speaking in the run |
| **Set up and rehearse:** Play narrated | Plays the narration (shown only when slides have one) |
| **Set up and rehearse:** Connect…, Event log, Settings | Screens, screen sharing, the audience and extra windows, phone, devices, microphone and the Tech check. The event log of the talk. Open settings |

**Check row.** Only what needs a look shows. In a wide window it shares the *Set up* line, so *Coming up* keeps its size when the audience window opens; elsewhere it sits above the buttons. It names the audience window (with **Open**, **Reconnect** or **Resync**), full screen, a second screen, the battery, the fonts and script errors. Amber is worth a look, rose is a problem. When all is well the row is empty. *Only one screen* shows also while an audience window answers (a mirrored projector shows the presenter view too); **I use one screen** hides it for good in this browser. The checks never block anything.

![The check row](presenter-checks.png)

**Four drawers.** **Chapters** (right edge) and **Texts** (left edge) have a small tab with an icon and its name (*Chapters*, *Texts*): rest the mouse on it (0.4 s) or click it to open the drawer. A mouse that only passes by opens nothing. **Slides** and **Keys** open with their buttons in the top bar. A key keeps a drawer open. With the keyboard, Tab to a tab or button and press Enter.

| Key | Drawer | What it does |
|---|---|---|
| C | Chapters | Jump to a slide. The slides sit under their chapter's name, with the chapter's used and planned time (*1:10 of 2:00*) |
| K or ? | Keys | Every key. Shows the last key pressed (handy to test a clicker) |
| G | Slides | All slides as pictures. Click one to go there |
| T | Texts | Change the wording of slides and interface. Tab *Images* replaces pictures |

![Chapters drawer](presenter-chapters.png)

![Keys drawer](presenter-keys.png)

![Slides drawer](presenter-slides.png)

**Texts drawer.** Type in a field and the slide changes at once, also on the projector. **↺** puts the original back. Changes stay in this browser. To keep them in the file, use **Save a copy with these settings** (*Settings › Sharing and print › Presentation file*).

![Texts drawer](presenter-texts.png)

**Replace a picture without the editor.** Drag an image file onto an image of the large slide. Or open the Texts drawer, tab **Images**, and click **Replace…**. The picture stays in this browser. **Save a copy with these settings** puts it in a new file.

![Images tab](presenter-images.png)

**Live frame.** Your own slide shows what the room sees: one thin teal line round it while an audience window is connected (the red is only the small **LIVE** tag; coral always means time trouble) (black and white screens and your drawn lines too; never on a phone or tablet whose own screen is shared), an amber ring while an open audience window shows the hold screen. **Ready light:** after Next, the frame's line is dimmer, with *Slide still animating* beside **LIVE**, while the slide still builds on the audience screen; it turns bright teal once its animations there have ended (at most 4 seconds; at once with reduced motion). It is colour only, nothing moves, and a screen reader hears the state as Next's description. Without an audience window it is off. *Settings › Talk › Slide ready light › Ignore Next while a slide builds* (off by default) drops a second press within a quarter of a second until the slide is ready, so a clicker that bounces skips nothing. The words **LIVE** and **HELD** and the hold message are in the status strip above the slide, so nothing covers it. With no audience window there is no HELD: the strip says *Hold screen on (no audience window)*. Nothing in the view moves.

**Hold the audience.** Press **H** (for Hold; **Shift+H** works too) or click **Hold**. The audience window shows the talk title in the theme's display type over a slow glow, your short message and the clock. The **Audience sees** picture shows the same screen, small. It takes no clicks, slides or videos until you release it. Then it jumps to the slide you are on. Your own window keeps going meanwhile.
- **Message.** The *Audience on hold* chip in the time card shows the message; its **Message** button opens the field. To type it before you hold, use *More › Hold message…*. The audience sees it when you press **Hold**. While they are on hold, new words reach them when you press **Enter** or leave the field.
- **Safe.** The hold survives a reload of your window. While the audience is on hold or sees a black screen, **Esc** does not close the presenter view: a hint says how to end it (**H** or **B**). Nothing of it is saved in the file.
- **Talk-safe Esc.** While the clock runs, you rehearse or an audience window is open (also while it connects or does not answer), one **Esc** does not close the presenter view: the status strip says *Press Esc again to leave*, and a second **Esc** within 2 seconds closes it.

**Reload and reconnect.** An audience window opened again or reloaded starts black. Then it shows exactly where the talk is: slide, click, each video or sound, the break countdown, the numbers you changed and the talk version. A reloaded presenter window goes on where the talk was a few seconds earlier. If it is slow to answer, the audience screen stays black with a small *Waiting for the presenter window* note.

**Event log.** *More › Event log* lists what happened, with clock time and time elapsed: each slide you reached, the hold, the black screen, timer pauses and captions on or off. **Export log** saves a `.txt` or `.csv` file. **Clear** forgets it. The log stays in this browser tab and is never saved in the presentation.

**Run of show.** In a wide window a thin strip above the slide shows the whole talk: one segment per chapter, as wide as its planned time and in its speaker's colour. A white needle marks where you are, a dotted one where the plan says you should be by now, a small diamond each production cue (it blinks while the operator stands by), and a hatched segment a chapter that *can be left out*. Click a chapter to go there; a hatched chapter still ahead asks first: **Leave out** for this run (it shows how much time that saves), or **Go there**. A chapter left out has **Put back**. Between the two needles a band shows how far you are from the plan: teal when you are ahead, amber when you are behind, with the same words as the pace line under the clock (*≈ 1 min ahead*, *≈ 25 min behind*) on a small dark chip, shown only while the pace line says the same (never a number beside *On schedule*); the strip keeps its height. On a narrow or low screen the strip is left out. After a kept rehearsal a thin dashed teal line shows the ghost pace (next paragraph). Nothing is saved and nothing moves. Rest the mouse on the strip for its legend: the white line is where you are, the faint line is where the plan says you should be, and a small diamond is a production cue.

**Ghost pace and Skip to where you were.** The ghost marker on the time bar, the ghost line under the time card and the faint mark on the Run of show all follow one run (when the talk runs late, the recovery card also says how far behind or ahead of it you are, *40 s behind your best run.*): your best full rehearsal of the talk being presented (a rehearsal that timed only a few of its slides never counts). A rehearsal you keep in the presenter view counts at once. When you are more than 20 seconds behind that run, the ghost marker turns amber and a small *Skip to where you were* button appears at the end of the ghost line; one press goes to the slide the run had reached by now. It sits over the line, so nothing moves.

**Time recovery.** Chapters can be marked *can be left out* (in the Talk versions window). When the talk runs late, a box in the side column says how far behind you are and which of those chapters win the time back. **Skip for this run** leaves them out for this run only. The plan and countdown shrink at once. **Put back** or a timer **Reset** brings them back; a reload of the presenting window keeps them, in the audience window too. The slide counter keeps the file's numbers and says how many slides this run leaves out (*8 / 27 · 5 left out*), so they match the slide list, Go to and a typed number. On a wide view the box lies over the speaker box (it keeps the speaker's name on top), so *Coming up* keeps its pictures for a jump; without a speaker box it is one line over the top of *Coming up*. The clock's big number is the talk's own time (*+11:57 over* once it runs past its planned length); *behind* is always how far you are behind the plan at this slide, in the same words on the pace line, the Run of show and this box. The audience sees none of it. On a phone the box is one line (how far behind, and **Review**) until you press Review, so the notes keep their room.

**Speaker handoffs.** The presenter view shows who speaks. From three slides before a handoff it also shows who is next, how long their turn is planned and their opening line (the first line of their notes).

**On a phone or tablet.** Tap the presenter button. On a phone held upright, tap **⋯**, then **Presenter view**. No second window opens: the screen is your own view. The big **Next** button names what it does (the next click or the next slide) and ticks when the phone can vibrate.
- **One column.** Under 700 px wide (and on an upright tablet): the slide, the time card, the next cue, **Black** and **More**, your notes in large type and big **Previous** and **Next** buttons where a thumb reaches.
- **Swipe and tap.** Swipe left for Next, right for Back. A tap on the right third of your slide goes on, the left third back (not while the pen or spotlight is on). With the spotlight or zoom on, a finger on your slide places it and drags it; *More › Zoom* turns the zoom on from a phone.
- **More** opens a sheet from the bottom; it also holds **Chapters**. The **▭** button makes the slide preview smaller for more notes. The screen stays awake.
- A tablet lying down keeps the side-by-side layout, with larger buttons and tabs for a finger.
- A tablet upright with a mouse or keyboard (768 x 1024) is a confidence monitor: the time card on top, the slide with the next slide beside it, your notes the full width under them, then the tools.

## 4. Connect the room

**Connect…** is one window for everything that links the talk to the room. Open it with *More › Connect…* in the presenter view, *Settings › Screens and devices*, or the editor's *File › Windows › Connect… (All menus)*. From top to bottom:

| In Connect | What it does |
|---|---|
| Screens, Window for screen sharing | Choose the screen of each window. A window with only the slide, for Teams or Zoom (left out on a touch screen) |
| Audience window | Open the audience window. The button says **Show** when it is already open |
| More windows | A closed group: Second audience window, Confidence monitor, Teleprompter, Reading view, Operator window, Broadcast overlay (the Second audience window is greyed on a phone or small tablet: it needs a second screen). **On** marks the open ones |
| Phone as remote, Clicker, Devices | Pair a phone. Teach the page your clicker's buttons. Stream Deck and Logitech Spotlight |
| Microphone, Live captions | The microphone for captions and recordings, with a test. **Live captions** opens their card in Settings |
| Tech check | The last step: a pass or fail test before the talk |

When a dialog opened from Connect closes, you are back in Connect. Closing Connect takes you back to where you opened it.

### Two screens

In Chrome or Edge on a computer, the presenter view puts the slides on the projector for you.

1. Set Windows to **Extend** (Windows key + P) and press **P**.
2. The first time, a message offers **Show slides there**. The browser then asks once to manage windows on your screens. Allow it.
3. The audience window opens on the projector. Press **Full screen** in the message: your click makes it full screen there.

**An upright screen.** On a screen standing upright (a lobby display, much taller than wide, not a phone) the slide fills the full width and a calm backdrop in the theme's colours fills the rest. The slide keeps its size, so text is as small as the width allows: use a landscape screen for dense slides.

**Screens.** The choice is kept per screen name, so the same projector gets the slides at once next time. *More › Connect… › Screens…* (also in the Tech check) lists every screen with its name and size. **Identify** shows a big number on each screen for 2 seconds. Under **Where the windows show** pick a screen for the slides, the confidence monitor, the teleprompter, the overlay and the other extra windows. They open there next time too.

**Unplugged during the talk.** A calm note says the projector is gone; the slides window stays open. Plug it back in and the slides go back there. Press **Full screen** in the note.

**Limits.**
- **Chrome and Edge on a computer only.** Not Firefox, Safari or phones.
- **Permission once.** If you said no, allow *Window management* in the site settings (the icon left of the address).
- **Full screen** always needs one click.
- **Local files work.** The browser treats a file on your disk as a safe page and asks the same question.
- **Without it,** drag the slides window to the projector and press **F11** there.

### Screen sharing in Teams or Zoom

*More › Connect… › Window for screen sharing…* (or in Settings) opens the slides as a separate window on *this* screen: Top-left quarter, Left half, Full screen or Custom (left, top and width in px).
- **Size.** Until you choose, it takes the smallest place that shows the slide at 720p or more (on a 1080p screen: Full screen). The dialog shows the slide's size in pixels and warns below 720p. Your choice is kept.
- **Exactly 16:9.** The slide fills the window with no black bars. It has no controls, the pointer hides when you stop moving it, and its title is *Slides – share this window*.

1. Open the window, then keep the presenter view (and the meeting) beside it.
2. In Teams or Zoom choose **Share › Window** and pick *Slides – share this window*. Share the window, not the whole screen: people then never see your notes.
3. Teams in Edge can also share a browser tab instead; then use the slides tab itself.

Limits: a browser popup keeps a thin address bar at the top. It is not part of the slide, but some meeting apps show it. Moving or resizing the window by hand undoes the exact 16:9. Open the dialog again to put it right.

### Phone as remote

Your phone drives the talk over the local Wi-Fi, with no server and no app. The phone shows big **Back** and **Next** buttons, the slide title and number, the next slide, the click, the clock, your notes, **Black screen**, **Go to slide** and a **Pointer** pad (your finger moves the spotlight on the slide). A swipe left over the notes goes on, a swipe right goes back, with a short buzz (none with reduced motion). Held sideways, the page fits the screen in two columns: the words and notes on the left, the pad, **Back**, **Next** and the tools on the right.

**Pair.** It takes about a minute, or about 3 when the phone first needs a copy of the file. On the laptop: *More › Connect… › Phone as remote…* in the presenter view, or *Settings › Screens and devices › Phone as remote › Pair a phone…*. It shows a QR code; a long code becomes 2 or 3 codes that take turns.

1. On the phone, open the same presentation.
   - **A hosted copy** (a web address): scan the QR with the camera app and open the link.
   - **A file** (AirDrop, OneDrive, USB): open it, then *Settings › Screens and devices › Phone as remote › Use this device as the remote*, and press **Scan the laptop's code**.
   - **A phone that cannot scan in the page** (iPhone): scan with the camera app, copy the text and paste it.
   - **A file on the laptop:** the window first says the phone needs its own copy of the file. It shows the code to type on the phone, with its length. The phone's **Type or paste the laptop's code** takes it.
2. The phone shows its answer as a QR code and as letters. On the laptop press **Read it with the webcam**, or type the letters (or paste them) and press **Connect**.

The laptop says *The phone is connected*. A lost connection (a reload, a locked phone, the Wi-Fi) needs a new pairing: **New code** on the laptop.

**Talk pulse.** The remote's clock shows the talk time, as the presenter view does (00:00 until the first Next). When the slide has a planned time (*data-estimate*, or *Settings › Talk*), a thin bar under the clock fills toward it. It turns amber at 80 % and red when over, and the phone buzzes once at 80 % and twice when over, once per slide. A slide without a plan shows no bar. The phone also asks to keep its screen on; where it cannot, the remote says so, because a locked phone ends the connection.

**Limits.**
- **Same Wi-Fi.** Both devices must reach each other directly. Guest and company networks often block traffic between devices: share the phone's hotspot with the laptop instead. The laptop explains when the devices cannot reach each other.
- **Both devices need the file.** The phone runs its own copy; nothing is sent to the internet.
- **Browsers.** Chrome and Edge on the laptop, Chrome on Android, Safari on iPhone. Reading QR codes with a camera inside the page works in Chrome on Android, macOS and ChromeOS. It does not work in Chrome or Edge on Windows or on iPhone: there you type or paste the code.
- **VPN.** Many network adapters (VPN, virtual machines) make the code longer. Turn them off if the laptop says the code is too large.

### Clicker, Stream Deck and Logitech Spotlight

**Clicker.** *Settings › Screens and devices › Clicker › Set up a clicker*: press the remote's Next, Back and Black screen buttons once each. **Test the buttons** shows which command each press triggers. **Forget clicker keys** at the bottom of the page forgets them. Tab, Enter and Esc are never learned.

**Devices.** Connect a Stream Deck or Spotlight in *More › Connect… › Devices* (or *Settings › Screens and devices › Phone remote and devices › Stream Deck and Logitech Spotlight*). No Elgato or Logitech software is needed. If Logi Options+ or the Stream Deck app runs, close it first: it can hold the device.

- **Stream Deck** (Mini, Original v2, MK.2, XL, +). The keys show the slides of the talk as small pictures; the slide on screen has an orange frame. With more slides than keys, two keys turn the pages; the page follows the talk. The last keys are fixed actions you choose: Next, Back, Black screen, Timer (the countdown of the time plan, red when over time; a press pauses it), Highlight, Magnifier, Laser dot and Next click (a picture of what comes next). Brightness is a slider. The 2017 Stream Deck is not supported.
- **Logitech Spotlight and Spotlight 2.** Next and Back always work as plain keys, with no set-up. Connect adds gestures: hold Next for a highlight that follows the remote's motion, hold Back for a magnifier, double-press Back for a black screen. All can be changed; a Laser dot is also possible. The highlight, magnifier and dot also show in the audience window. With gestures on, this page reads Next and Back itself. Untick *Hold and double-press gestures* to give them back to the keyboard.
- **Vibrations** (Spotlight only, when the remote reports its presenter feature). They come at chosen minutes left (5 and 1 to start with), when time is up and every minute over time. If you want, also when a slide runs over its planned time or a new chapter starts. Pick a pattern and press **Test vibration**. They follow the presenter timer and the time plan, in the presenting window only. Without the feature the options are hidden with a one-line reason.
- **Test.** Press a key or button: its box lights up in the list (while Settings is open, presses only light up). The Tech check has a Devices step too.
- **Device diagnostics** shows what the devices send and what was found (features, firmware). **Copy** puts it on the clipboard to send with a question.

Limits: Chrome or Edge on a computer only (WebHID); Safari and Firefox cannot. The browser asks permission once per device; a device allowed before reconnects by itself. Pair a Bluetooth Spotlight in Windows (or macOS) first; the USB receiver needs nothing. From a file on disk (file://) Chrome offers WebHID too. If a device does not come back after a reload, press **Connect a device…** again. None of these devices was tested on real hardware yet: the models and messages come from public protocol notes. If something does not work, send the diagnostics log.

### Microphone

**Pick the microphone once.** The Connect window's *Microphone* row (or the microphone list in *Settings › Voice and captions › Live captions*) lists your audio inputs. Live captions, the rehearsal voice, the Presenter Coach, narration recording and the **Tech check** all use this choice. The presenter view's captions row and the narration window have the same list. The browser remembers the choice by name, so a receiver in another USB port is still found. Press **Test: say something**: the bar moves with your voice and your words appear under it.

**Recommended setups.**

| Setup | Verdict |
|---|---|
| Wireless clip mic with a USB or USB-C receiver (for example Insta360 Mic Pro) | Best. Windows sees a plain USB microphone: clear sound, nothing else changes |
| Wired headset (USB or jack) | Good |
| Bluetooth headset or earbuds | Avoid. Using the microphone switches them to low-quality "hands-free" mode. Your sound, the laptop's sound and Teams all get worse |
| Laptop's built-in microphone | Works for a test; it hears the room and the keyboard |

**If the microphone goes.** When the chosen microphone disappears mid-talk (unplugged, flat battery), the default input takes over and a short note says so. Captions and recordings keep going. When it returns, it is used again by itself.

**Limits per browser.**

| Browser | Captions use the chosen microphone | Recordings use it |
|---|---|---|
| Chrome (135 or later) | Yes | Yes |
| Edge (135 or later) | Yes | Yes |
| Safari | No captions in most versions; where they work, they follow the system's default input | Yes |
| Firefox | Before 160: no live captions. From 160: on this computer only, not tested yet | Yes |

Where captions follow the system's default input, make your microphone the default. In Windows: *Settings › System › Sound › Input*, pick it under *Choose a device for speaking or recording*. On a Mac: *System Settings › Sound › Input*.

**Listen to this slide.** *More › Listen to this slide* (or **Alt+L**) reads the slide on screen aloud in your own ears, with the browser's voice for the slides' language: the title, the words that show now, then your speaker notes, with a short pause between. Press it again or **Esc** to stop; moving to another slide stops it too. It needs a browser that can speak (the item is hidden otherwise). Nothing is sent anywhere or saved.

### Tech check and projector check

**Tech check.** *More › Connect… › Tech check* (the last step; also in *Settings › Screens and devices › Tech check*) is a short test with a pass or fail list. Press **P** first so the audience window is included. It checks:
- **Clicker:** it asks you to press your clicker.
- **Audience window:** that it answers, and that a cue goes there and back (in milliseconds).
- **Sound:** that you hear a tone.
- **Captions:** that they sit where you want them, and that live captions (and their translations) work without internet. Both caption steps say *Live captions are off* while they are off. **Download now** gets what is missing.
- **Window size:** that the audience window is wide enough and close to 16:9.

**Projector check.** *Settings › Screens and devices › Projector check › Open the projector check…* shows your slides as a washed-out projector does: lower contrast, greyer blacks, a little blur and the edges a projector may cut off (texts there get a red outline). Step through with the arrow keys. Each slide gets a size and contrast score. It is only a preview and saves nothing.

## 5. Extra windows

Open each one from *More › Connect… › More windows*, or with its address. Every extra window follows the presenter, answers it every second and keeps its own settings in this browser. A window that stops answering, or shows another slide, is named in the check row with a **Resync** button. The presenter also sends the slide again by itself. Keys and swipes in these windows never move the talk.

**Controls of the extra windows.** While a confidence monitor, teleprompter or broadcast overlay is open, a teal chip **Extra windows** with a **Controls** button sits in the row under the time card (on a phone, in the same kept row). Controls opens a panel over the column with the message to the speaker, the teleprompter's Pause and the overlay's settings; Esc closes it. Opening a window never moves or resizes anything in the presenter view.

**Second audience window.** *More › Connect… › More windows › Second audience window*. Pick another language of the talk. An extra window opens that follows the same slide, clicks, black screen and hold screen in that language. Your notes stay in yours. **Side by side** makes one window with the original and the translation together, for one projector. The dialog lists open windows with a Close button.

**Confidence monitor.** *More › Connect… › More windows › Confidence monitor*, or `?view=confidence`. A stage screen in large type: the slide title, the next cue with a picture of the next slide, time left and elapsed, the speaker of the chapter and a **message to the speaker**. You type that message in the field in your presenter view.
- **Notes** show only if you tick **Show notes on the confidence monitor**.
- **Flags.** It says so when the audience is on hold or sees black or white. The teleprompter and the operator window show the same small flag.
- **Connection lost** shows at once when the presenter window closes, or after 90 seconds without a sign from it.

![The confidence monitor](confidence-monitor.png)

**Teleprompter.** *More › Connect… › More windows › Teleprompter*, or `?view=prompter`. Very large white type on black: only what you say now. That is the speaker notes of the current slide, or only the lines of the current click (`data-note-step`). It scrolls by itself, so the last line is read when the time for that passage is nearly used (rehearsed time, else planned time, else a normal pace). A click or tap pauses it. Its keys are in chapter 19.

![The teleprompter](teleprompter.png)

**Words beside the slide at high zoom.** Zoomed in to 200% or more on a laptop or a big screen up to 2560 px wide (a mouse window 1320 px wide or less; in Firefox, which does not tell the zoom, a window 800 px wide and 400 px high or less), the slide stays small in a column at the left and its words show large beside it, as on a phone: they follow Next and Back, and the lines the last click brought are marked at their side. In a high, narrow window the words sit under the slide. A short tip says so once. It is on by default; *Settings › Talk › Reading view and notes › At high zoom: words beside the slide* turns it off. It never shows in the presenter view, the editor, a narrated copy, a page shown inside another page, or a window that is only narrow (at 100%, also with the developer tools docked at the side).

**Reading view.** *More › Connect… › More windows › Reading view*, *Settings › Talk › Reading view and notes › Open the reading view*, or `?view=reading` (works in any copy). It is made for low vision. The current slide shows as large, reflowed text: the heading, texts, lists, tables (a chart or poll as the table behind it), each picture with its description, the transcript of a video or sound and live captions in big type. It follows the slide, click and language of the talk.
- **Pause following** keeps a viewer on one slide. **Back to live** (or **P**) returns. While paused, **Previous** and **Next** put the slide's name in the address, so a reload or a copied link opens that slide. While paused, a pill **Live: slide N ›** pulses once each time the talk moves on; a tap on it goes back to live.
- **Text and colours** menu: text size (**+**, **−**) and colours (**T**: like the slides, which is where it starts, light, dark, high contrast). These and the pause are the viewer's own.
- **Read aloud** (or **A**) reads the page and marks the sentence being read.
- Poll results stay out until their click.

On a touch screen a swipe sideways over the text turns the slide; on a phone lying down the header is one row and the small picture is left out.

![The reading view](reading-view.png)

**Slide postcard.** After you answer a poll or quiz on a phone, the result card has *Save as picture* next to *Add to My notes*. It makes one picture with the slide's title, your answer, the room's split once it is known and a QR code of the slide's link. The phone's share sheet takes the picture where it allows files; otherwise it is downloaded. Nothing is stored in the file.

**My notes.** **N** opens a window for a private note on the current slide and click. **R** bookmarks the slide (one bookmark per slide; **R** again removes it). They work in a view-only copy and in the reading view (also *Settings › Talk › Reading view and notes › My notes…*). The list jumps back to a slide and downloads the notes as a text file (Markdown) or a web page with links (`Talk.html#slide-name`, relative: no folder in them). On a phone the reading view keeps Pause and Previous / Next in its bar; the rest is under **⋯**. Notes stay in this browser (localStorage), never in the file. **Take this slide with you:** on a phone in a copy for viewing, after you vote in a poll or pick a quiz answer, a small card under the buttons shows your answer, the room's split (once the results show) or Correct or Not quite, and **Add to My notes** writes the question, your answer and the `#slide` link into your note on that slide. The card is never saved in the file.

**Operator window and production cues.** For whoever runs sound, lights or a demo. When the browser blocks a window (Operator window, Broadcast overlay or another extra window), the message names it and has **Open again**: allow pop-ups for the file, then press it.
- **Write cues.** In the editor, the Slide tab's **Production cues** shows one row per cue: **Kind** (Sound, Light, Video, Lower third, Demo…), **What happens**, **When** (at the start, at a click, at the last click) and **Stand by** (clicks or slides before, or none). **+ Add a cue** adds a row, **×** removes one; a line under them says whether every cue is understood. Each row is stored as one line: `Sound: intro music | at click 2 | stand by 1 slide before`. **Edit as text** shows those lines to type yourself: after *Kind: text* write `at start`, `at click N` or `at end`, then `stand by N slides before`, `stand by N clicks before` or `no stand by`. The default is one click before.

![The Production cues form](editor-cues.png)

- **Cues in another language.** Add a part such as `nl = Geluid: zachte intromuziek` to a cue line. The operator window and the cue light then show it while the page is in that language.
- **Open it.** *More › Connect… › More windows › Operator window*, *File › Windows › Operator window… (All menus)*, or `?view=operator`. A dark window that follows you.
- **Stand by and Go.** A cue turns amber **Stand by** before its moment and green **Go** at the exact slide and click, each with **Ready** or **Done**. Space, Enter or A answer the most urgent one. Your presenter view shows a small light for the cue that needs an answer. The **Ready** and **Done** button spans the whole card. With **Beep on cues** on, a stand by or go also plays a tone, and a phone buzzes.
- **No cues?** Then it shows the slide on show and the next one as pictures, beside a big clock. With cues, active **Now** cards sit above a small live picture of the slide on show (under it on a phone), and the cues that come next say how many clicks away they are.
- **History.** It lists what comes next and a **History** with the time of every stand by, go and answer. **Copy the log** gives the show report.
- **Private.** Cues are private like notes. Copies for the audience, for review, narrated copies and the show pack's talk file leave them out. The cue sheet lists them.

![The operator window](operator-window.png)

**Link with OBS.** The presenter view can steer OBS on the same computer. In OBS, open *Tools › WebSocket Server Settings* and switch the server on; *Show Connect Info* there shows the password. In the presenter view, choose *More › Connect…*, open *More windows* and press *Link with OBS…*, type the port (4455) and password, and press **Link**. Give a slide a production cue such as `OBS: Camera` (or `OBS: Demo | at click 2`): OBS switches to the scene with that name when your talk gets there. While the audience is on **Hold**, OBS does not switch for your slides; after Hold it switches to the scene for the slide then shown. The window names any scene OBS does not have. **Start recording** and **Stop recording** work from the same window, and the presenter view shows *OBS ● REC* with the time. The password stays in that browser tab; nothing is saved in the file. Presenting never needs OBS.

**A demo scene in OBS.** In *Link with OBS…*, pick a **Scene during a demo** (link first to see OBS's scenes). While a demo is on, OBS shows that scene, for example a *Window Capture* of the app itself, sharper than the slides' copy; after the demo it shows the scene it had before. Pause, **Hold** and a black or white screen take the demo scene off too, so they keep the app out of the recording. The camera keys, zoom and title line are part of the slides' window, not of your demo scene: add the camera there as its own source. The sound of the app is recorded by OBS's *Desktop Audio*, or by the Window Capture's *Capture Audio*: use one of the two, not both. If you record with *Add me later*, leave the choice at *No change*, so the opening for your head stays in the picture.

**Present with OBS.** To record yourself with your slides, use *More › Connect… › More windows › Present with OBS…* (or *File › Windows*). A clean slide window opens, without bar, cursor or messages. Keep your presenter view on another screen; it is never in the recording.

**Set up OBS** (Windows) does the OBS work with one press. Do this once: in OBS, switch the WebSocket server on (see **Link with OBS** above).

1. In *Link with OBS…*, press **Link**.
2. Press **Set up OBS**. The OBS window opens. Allow the camera there when the browser asks, and keep the window visible. It shows four cyan corner marks for a moment: OBS uses them to cut off the browser's bar, so you need no **F11**.
3. For another camera way, press **C** in the OBS window, then press **Set up OBS** again.
4. Press **Start recording** and give your talk from the presenter view.

OBS gets a new scene, **Talk slides**, and shows it. Your other scenes and sources stay as they are. It holds the slides window; for an opening (also **YouTube mode**) also your camera behind the slides and a colour key; for *Add me later* the slides window only, without a key. A colour that is also on your slides is swapped for a free one. With several cameras, the first press lists them: pick one and press again. The choice stays in this browser. A second press makes a second scene (*Talk slides 2*): press again after you change the camera way, the camera's place or the window's size. When slides want the camera in openings that lie over each other (say, a small corner and the full screen), keep OBS linked while you talk: the camera in OBS then moves with your slides. It stops while OBS records or streams. The window then names what is left to do, such as adding a microphone in OBS or setting its output to 1920 x 1080. To switch to the scene from a slide, give it the cue `OBS: Talk slides`.

On macOS or Linux, set OBS up by hand: add a **Window Capture** of *OBS slides* (press **F11** in that window), your microphone, and set the video size to 1920 x 1080.

- **Where the camera is.** Set it in the editor, Slide tab, **Camera in OBS**: a corner over the slide, beside the slide (nothing is covered), half the screen, full screen or no camera. The talk has one choice, and each slide can have its own. A camera you placed on a slide (*Insert › Camera*) wins there. **Border and shadow** in the same place puts an accent-colour ring, a soft shadow or both around the camera or its opening, for the whole talk; the opening keeps its size. *Check my slides* says when a corner camera covers words.
  ![Camera places in an OBS recording: circle with border and shadow, rounded, side panel and half screen; the orange source behind stands for the camera](obs-camera-shapes.png)
- **Keys in the OBS window.** **C** switches the camera between *drawn in the window* and an *opening*: a flat colour that OBS can remove. **B** changes that colour (green, blue, magenta). **T** shows a test picture with the camera box, its size and the window's size. It warns when the window is smaller than 1920 x 1080, because OBS would then record black or cut edges.
- **Using your camera in OBS instead** (for background removal or filters). Press **C**, then **Set up OBS**; add your filters to the camera source. By hand: add a **Video Capture Device** source under the window capture, add a **Color Key** filter to the window capture for the colour, and move the camera so it fills the opening. Set up by hand, a camera has one place in OBS, so use one place for the whole talk.
- **YouTube mode.** Press **Y** in the OBS window (or **YouTube mode** in **Connect**). The camera place becomes an opening for your OBS camera (**C** switches back), the slide leaves a band at the bottom free for subtitles, and the sync mark (**S**) counts down 3, 2, 1 first. Because the slide is smaller, move the camera source in OBS to match (**T** shows the place). Set 1920 x 1080, 2560 x 1440 or 3840 x 2160 as the video size in OBS; 1440p and 4K need a screen that large for the window.
- **Add me later: record now, put your head in afterwards.** Press **C** twice in the OBS window. No camera is asked, and the camera places stay empty in the key colour. When the box says the colour is also on your slides, press **B**.
  1. Start OBS recording and your camera's recording.
  2. In the presenter view, open **Connect** and press **Add me later: sync mark** (or **S** in the OBS window). The window flashes and you hear a beep. With headphones on, clap once too.
  3. Give your talk. Then press **Add me later: save the cutout list** (or **L**). The CSV file has the place and size of the opening for each slide, in recording pixels and as fractions, with times counted from the mark.
  4. In your video editor, put the camera recording under the slide recording. Line up the beep with the flash. Remove the colour with a chroma key, and raise its blend a little for soft edges. Keep the key's similarity low, or grey and teal words turn see-through. Move and scale your head to the place in the list.
  The mark shows and sounds in *Add me later* only.

  ![Add me later: the empty opening in the OBS recording, and the camera put behind it](obs-add-me-later.png)

- **Add me later with a really transparent opening.** OBS can record the opening as see-through, so your video editor needs no chroma key. In OBS 33:
  1. In **Settings**, on the **Advanced** page under **Video**, set **Color Format** to **BGRA**.
  2. Right-click the window capture, *Filters*, add **Color Key**. Choose *Custom color*, the key colour of the opening (green is `#00B140`), *Similarity* about 230 and *Smoothness* about 60. The preview shows black in the opening.
  3. In **Settings**, on the **Output** page, choose **Output Mode** *Advanced*. On the *Recording* tab choose **Type** *Custom Output (FFmpeg)*, container **mov**, video encoder **qtrle**.
  4. Record as usual. In your video editor, put the camera recording under the slide recording.
  Files with still slides take about 2 GB an hour (moving slides and video take more). The video encoder **prores_ks** with *Video Encoder Settings* `profile=4444 pix_fmt=yuva444p10le` also keeps the opening, but takes about 90 GB an hour. MP4 and MKV recordings in H.264 do not keep it. A thin darker line of one pixel can show at the edge of the opening.
  We checked these files in OBS and FFmpeg, not yet in a video editor. Check a short take in yours first. Set OBS back afterwards for normal recordings.

- **Record the camera as its own file.** In *Add me later* the app can record your camera and microphone beside the OBS recording, so the head can be made larger, moved or left out afterwards.
  1. Close the camera in OBS and other programs: many webcams open in one program at a time.
  2. Start the recording in OBS. Then press **R** in the OBS window, or **Add me later: record camera** in **Connect**. A red note in the presenter view shows the time, the size and the picture size. Check OBS's own red dot too: the app cannot see OBS.
  3. Press the sync mark (**S**). Its flash is in the OBS recording and its beep in the camera's sound (not when you wear headphones: clap instead). Press it again at the end to check the line-up there.
  4. Press **R** again. The presenter view requests a download of the file (MP4 where the browser can) and, after a mark, a small `.csv` with the mark's time in that file.
  5. In your video editor, put the camera file under the slides and line up the beep with the flash.
  Starting another recording keeps earlier takes in this browser. After a crash or a blocked download, open **Connect** and press **Save camera recording** to request all kept recordings. Interrupted takes have `-partial` in the filename and may end early. Check that every file is on disk before pressing **Delete camera copies**. This removes browser copies requested for download across all presentations. One hour takes about 3.6 GB.
  Measured with a test picture and tone, not with a real camera and microphone: check the end of a long recording in your editor. If the sound drifts there, convert the camera file to a constant frame rate first.
  Never record with the test picture (**T**) on.
- **YouTube chapters.** Press **OBS: sync mark** in **Connect** (or **S** in the OBS window) right after you start recording; in the other camera ways nothing shows in the video. After the talk, **Connect › Copy YouTube chapters** and paste the lines into the video description. Slides with the same title are one chapter, chapters under 10 seconds join the one before, and YouTube needs at least 3. Going back to an earlier slide gives its title a second line. When the browser refuses the clipboard, a text file is saved.
- **Retakes and long silences.** When a sentence goes wrong, press **A** (in the presenter view or the OBS window, or **Mark a retake** in **Connect**) and say it again. With **Find long silences** on (the usual way), the presenter view listens to your microphone during the take and notes pauses of 3 seconds or more; no sound is kept. After the take, **Connect › Save markers** saves a text list (slide changes, retakes, silences) and an `.edl` file. In DaVinci Resolve, right-click the timeline in the media pool and choose **Timelines › Import › Timeline Markers from EDL**. A retake marker stands 5 seconds before your key press. Times count from the sync mark, so press it right after *Start Recording*; a pause in OBS makes later markers late. Nothing is cut for you. We have not tried the `.edl` file in DaVinci Resolve yet, so check the markers on a short take first.
- **Zoom on each click.** In the editor's **Slide** tab, under *Zoom on each click*, set **Whole talk** to *On*. Each click then moves calmly to what it brings (at most 1.8 times), and back for the next one; a list is one move. It works presenting, in the OBS window and in a recording or video export. Leave a slide out with **This slide**: *Off*. To change one part, select it and set **Zoom in on it on this click**: a number, or *Never zoom on this*. Slides with a camera or drawn lines on them are not zoomed, and reduced motion switches it off. The zoom does not avoid the camera opening: check those slides.
- **End screen and checklist.** Turning YouTube mode on shows a short list of things to check; the sync mark closes it. After the last slide press **E** (or **YouTube end screen** in **Connect**): your title, with free places for two videos and *Subscribe*. Leave it 20 seconds, then add those elements on YouTube ("2 videos + subscribe"; the video must be at least 25 seconds long).
- **Description and subtitles.** After the take, **Connect › Save YouTube description** saves a text file: the title, the chapters and the links on the slides you showed. **Save subtitles for the video** saves the words the app heard since the sync mark, as `.srt` files (live captions with transcripts kept must be on; correct the words in *Transcripts* first). Their 0:00 is the sync mark: cut the video at the end of the 3, 2, 1. Save both before you close the presenter view's tab.
- **The picture freezes or is black.** Keep the window visible: a covered or minimised window can stop drawing. If Window Capture is black, turn off *Use hardware acceleration* in Chrome's settings and restart Chrome, or use OBS's *Display Capture*.
- **Sound and black screen.** OBS records your microphone, not the window. Hold, black and white screen also cover the camera.

**Broadcast overlay.** *More › Connect… › More windows › Broadcast overlay*, *File › Windows › Broadcast overlay… (All menus)*, or `?view=overlay`. A window to capture for a stream or recording (OBS and others). It shows only lower thirds, inside the safe area, in the deck's own fonts and colours.
- **Lower third.** It shows the speaker, the role and the chapter label. Give a speaker a role in the Slide tab's **Role of this speaker**.
- **When.** At each chapter, at each slide, or only when you press **Show lower third** in your presenter view. You also choose how many seconds it stays. A cue `Lower third: Name / Role | at click 1` shows its own words.
- **When it opens.** The window is blank until a lower third comes. For 5 seconds it names itself and its keys.
- **Window keys.** **B** changes the background (transparent, green, blue or magenta key colour), **G** shows the safe areas and **A** moves the lower third.
- **Captions.** Tick **Live captions** in the overlay row to add captions under it.

![The broadcast overlay](broadcast-overlay.png)

## 6. Edit slides

Press **E** (or click the pencil button). The editor changes the file itself. It does not open while the audience window is open: close that first.

**On a tablet or phone.** Tap the pencil at the bottom. On a phone held upright, tap **⋯**, then **Edit**.

**A small window.** Below about 760 × 440 with a mouse (a laptop screen at 200 % zoom), one row under the top bar holds the photo choices, the layout tip, the fill chip, the selection's bar and the latest message, so nothing covers the slide; buttons that do not fit scroll sideways. When the row gets narrow (a panel open beside the slide), the photo choices and the fill chip show icons only (point at one for its name), and the message stays on one line that ends in "…" (point at it for all of it). Only when a message would have too little room does the row get a second line for it; it lays itself out again when a panel opens or closes. Larger windows keep everything where it was.

**First steps.** After **Start fresh**, a small *First steps* pill in the status bar (wide windows only) lists *Write the title*, *Add a picture*, *Add slides (1 of 3)* and *Save the file*, and ticks each off by itself. Press a step that is not done to do it (it selects the title's words so you can type over them, opens Insert picture, + New slide or Save). Under 1500 px wide the pill shows only the count: press it to see the steps. When all four are done it turns into **Share it**. The × hides it for good. The **Slide** tab shows the title, layout, speed and speaker notes first; the rest sits under *More options*. **/** outside a text, or **Ctrl+K** when no words are selected, opens Find an action (**Ctrl+Shift+P** too, but Firefox opens a private window with it); **Ctrl+K** puts a link on selected words.

**First start.** A start screen offers **Start a new talk** (blank or from a starter; it has the keyboard), **From my notes** (see *A talk from your notes* below), **Import slides** (a presentation made with this program, a PowerPoint or Word file, or notes in a .md or .txt file) or **Keep working on this** (**Look around the example** in a file never saved). Under them, **Make it mine** takes your logo: drop it on the start screen. Then three small tips point at **+ New slide**, the panel and **Present from this slide**, with step dots, **Skip** and **Next**. *Help › Welcome screen and tour* shows the start screen again. Its **Take the 1-minute tour** runs a short guided tour of the main parts: click **Next**, or **Skip the tour**. *Help › Show first-use tips again (All menus)* brings back the three small tips.

![The guided tour](editor-tour.png)

**Help.** *Help › Keyboard shortcuts* (or **?**) opens a searchable sheet of the keys, grouped by task, with keycaps (a copy without the presenter view leaves out the keys for presenting). Each row is one short line; a longer note is in its tooltip and shows under the line while you search. On a Mac it shows ⌘ ⌥ ⇧. The top bar's **Insert** button (shapes icon, next to the *Insert* menu) opens the gallery of things to insert; **+** stays for a new slide. *Help › What's new (All menus)* shows the latest changes (once after an update). *Help › How to draw on the slide while presenting (All menus)* is a short reminder of the pen keys: **D** draws, **Shift+D** highlights, **X** wipes and **Esc** stops; it also says how to keep the lines in the file. With *Tips* off in the panel, a small **ⓘ** next to a setting opens a short explanation. With Tips on, the explanations are written out.

![The editor](editor.png)

| Area | What it holds |
|---|---|
| Left: slides list | Click a slide to edit it. Drag to reorder. **+ New slide** under the list (in the top bar while the list is folded to its tab, as in a tall window); **⋯** in its head (or on the slide under the pointer, or a right-click) for **Duplicate**, **Duplicate with motion**, **Change layout…**, **Move up**, **Move down**, **Move to…**, **Overview** (**O**), **Hide slide** and **Delete** |
| Middle: the slide | Click a text and type. Click anything else to select it |
| Right: panel | Seven tabs in one row of icons (the open one shows its name): Element, Layers, Animations, Slide, All slides, Comments, Code |
| Top bar | Menus (File, Edit, Insert, Format, Slide, Animate, Arrange, View, AI, Help; AI only when the browser has on-device AI), Undo and Redo, **Insert** (the gallery of things to insert), **Find**, the language switcher, the talk version switcher (only when the file has talk versions), **Present from this slide**, **Save**, **Close (Esc)** |

On a large screen the editor's words, buttons and panels grow by themselves (a quarter larger from 2560 × 1440, 1.6 times from 3840 × 2160); the slides keep their size. The slide list and the panel are pinned beside the slide from 1100 px wide. The slide list is thin (numbers and pictures, the names in their tooltips, beside a 300 px panel) until the slide is 1280 px wide (or as tall as the window allows); a wider window then widens the list, which shows the names and chapters, and then the panel, and only after that the slide grows again. So the slide never gets smaller when you make the window wider; a laptop keeps two thirds of the window for it, and a 1920 × 1080 or larger screen shows the whole list with its chapters. Below 1100 px they hide at the edge, so the slide keeps its room: point at the tab (or click it, or press Enter on it) to open one; a click on the slide closes it. The tab shows whether its list is open, and opening the slide list from its tab puts the keyboard on the slide on show. The pin button keeps one open; a side you pinned by hand stays as you chose it, the other follows the window width.

**Esc and an empty deck.** With nothing selected and no window open, Esc closes an editor you have not changed yet; after a change, press Esc twice (a hint says so). With a message on screen, Esc first takes the message away; that Esc does not count. A file without slides shows "This deck has no slides" on the canvas with a **+ New slide** button. A very long cover title shrinks, down to 44 px, until all of it shows.

| Tab | Use it for |
|---|---|
| Element | Settings of the selected element: size, colour, how it appears |
| Layers | Every element of the slide as a list with an icon per kind. Drag a row (or press Alt+Up or Down) to reorder, double-click or use the pencil to rename, hide or lock it |
| Animations | What appears or moves, in playing order |
| Slide | Chapter title, planned time, transition, speaker, cues, notes, background |
| All slides | Theme, Check my slides, Talk versions, Data tables, Reusable blocks, Links, media |
| Comments | The notes and review comments of this slide or of all slides: go to one, answer it or mark it done |
| Code | The CSS of the selected element, of this slide and of the whole presentation, as text |

![Layers tab](editor-layers.png)

**Menus.** A row with an arrow opens its choices under it. In the File menu these are **Save a copy**, **Export**, **Import** and **Windows** (it starts with **Connect…**). The long Insert, Slide and Arrange menus work the same way. **F10** goes to the menu bar.

**Simple menus and all menus.** A browser that never opened the editor before starts with the Simple menus: about 45 everyday rows (Save, New slide, Insert a picture, Theme colours, Present…). *View › Show all menus* (also *Settings › Advanced › Show all menus* and **Ctrl+K**) shows every row; untick it to go back. The choice is kept in this browser, never in the file, and a browser that used the editor before keeps all menus. **Ctrl+K** always finds every command: one the Simple menus leave out says **All menus**. A feature the file already uses keeps its row (talk versions, speakers and cues, languages, reusable blocks, data tables, narration, skipped and backup slides, kept drawings), and the Layers and Code tabs show with all menus (Code also when the file has its own code). In this guide, *(All menus)* after a menu path marks a row only all menus show. Each Simple menu ends with a **More…** row that shows all menus and opens the same menu again.

**New presentation.** *File › New presentation…* is one window: the theme, the language, **Blank** or a starter, the talk length and where it goes. Click a starter to choose it (Blank is chosen at first), then click one of the two cards under the starters; a double-click on a starter starts it the main way. The starters: **Pitch**, **Team update**, **Training**, **Workshop**, **Product demo**.
- **Starters.** A starter is a ready talk of 10 to 12 slides with example texts that say what to write, a speaker tip on each slide and planned times. A tip is an example, like the texts: the presenter view shows it faded under *Example tip*, and a handout, the phone, the prompter and a copy without the editor leave it out until you change it in the notes. Each starter shows a fan of three of its slides: its title and its two most typical ones. Point at it to spread the fan.
- **Theme.** The **Theme** row above the starters (a mini slide per theme, in its colours and font) shows every starter in that theme and gives the new presentation that theme.
- **Language of the slides.** The chips (NL, FR, EN; a Dutch or French file picks its own language first, else your browser's) set the language the new slides are written in. The starters' texts, slide titles, speaker tips and pictures are then in Dutch or French. Slide names in the address stay short English ids. The new file's title is *Presentatie* or *Présentation*. In a Dutch or French presentation, **+ New slide** puts the layout's example words in that language too.
- **Talk length (minutes)** follows the starter you choose: it starts at that starter's length. Type another and the slides' planned times are spread over it. Left as it is, the talk's length follows the plan: delete a slide and *Settings › Talk › Talk length* shows the shorter total. A break or exercise keeps its timer.
- **Where it goes.** The two cards under the starters. **Save as a new file** keeps this presentation as it is and writes the starter to a new file. **Start fresh in this file** (in the example: **Create my talk**, and its first save makes a file of its own) replaces all slides here with the starter (one undo step) and gives the file a new deck id, so this browser's settings of the old talk do not carry over; the Undo in its message takes back only that step and leaves with your next change. **Blank** asks the talk length too (10 min unless you change it), so the time chip under the slide counts against it. From the start screen, **Save as a new file** comes first; from *File › New presentation…*, **Start fresh in this file** does. Started fresh (or from your notes) in the example *Presentation.html*, the status bar shows a file name made from the first slide's title (*project-aurora.html*), and the first save suggests it, so the example file stays as it is. Once saved there, *Save* keeps writing into that file in this tab, without asking again. Where the browser cannot save into files, the talk is downloaded under that name instead: open the downloaded file to go on.
- **Speaker tips** are example texts. *Check my slides* offers to remove them. Narration made from the notes and the transcript leave them out.
- **Ready to present.** *Present ▾ › Ready to present…* is the last look before the talk. It runs *Check my slides*, removes the example texts and empty texts that are left (one undo step; the window names each removed text by its slide, with **Go to**, and **Undo: keep these texts** brings them all back), says which slides have no speaker notes (a soft note: notes are optional), lists what only you can do (such as a picture described by its file name, with a *Describe this picture* button), offers to spread the times over your talk length (when the timers leave room), and ends with a button that plays from the first slide and the line "Your talk is ready". *Present ▾ › Rehearse* starts a rehearsal at once (only in a copy with the presenter view). When the editor holds work this tab does not show (changes not saved, or a new talk saved into a file of its own), it asks first instead of rehearsing the saved file. Before the first Next, the presenter view's time card says *the clock starts when you go to slide 2*; **Start** starts it now. *Ahead of plan* shows only after the first 30 seconds, so clicking through to try the slides is no pace.
- **Keys in lists and tables.** **Tab** in a list indents a point you wrote (**Shift+Tab** takes it back); **Enter** splits a point at the caret, and **Enter** on an empty point goes back to the point above; **Backspace** at the start of a point takes it back a level, or joins it to the point above; pasting several lines makes one point for each line. On the first point or an example line, Tab goes on to the next text. A letter typed on a selected table cell replaces its words. **Tab** off the last cell adds a row; leave it empty and it goes again. After a click on a slide in the list, **Alt+↑** and **Alt+↓** move it.

![File › New presentation](editor-new-presentation.png)

**Slide list.** **+ New slide** adds a slide from a layout. **+ between slides:** point between two slides in the list (or the Overview) and a round **+** shows; click it to add a slide in that gap (it joins the chapter above), **Alt+click** it to add a slide of the layout above at once, or **Shift+click** it to start a new chapter there. On a touch screen the **+** waits after the open slide. With a slide of the list in focus, **Insert** or **Ctrl+M** adds after it, **Shift+Ctrl+M** before it. **Duplicate** copies one. **Move to…** moves the selected slide to a number you pick, handy in a long talk: each place shows its slide's heading, with the chapter after it in grey. **Overview** (**O**) shows all slides large: click to open, drag to move.
- **What it shows.** The open slide has a bar and a tinted number. Slides in a row with the same title show as one chapter (a heading and a line at the edge). A new slide joins the chapter of the slide before it; a title, section divider, agenda or thank-you slide starts its own. Typing a heading on a chapter's first slide renames the whole chapter; on a later slide of the chapter it leaves the chapter as it is. A hidden slide shows *hidden* under its picture (a thin list puts an eye on the picture).
- **Chapters.** Each chapter has a head over its first slide: **▸** folds it to one line (remembered in this browser; the open slide's chapter always shows), double-click the name to rename every slide of it (one undo step), and drag the head to move the whole chapter. With a slide of the list in focus: **←** folds its chapter, **→** opens it, **F2** renames it and **Alt+Shift+↑/↓** moves it past the chapter before or after. A thin list marks each chapter with a short accent line: point at the chapter's first slide (or Tab to it) to see the chapter's name over the line, click the line to fold or open the chapter, and a folded chapter shows **+3** (the slides folded under it) on its picture; the slide's **⋯** menu also folds, opens and renames it. **Start a new chapter here** in a slide's **⋯** menu (or right-click; also *Slide › Talk and timing (All menus)*) starts a chapter at that slide in one undo step and lets you type its name at once (F2 renames it later). After a click on a slide in the list (with no element selected), **↑**, **↓**, **Home** and **End** go to another slide, and **←**, **→** and **F2** work as above. In the rename field, **Enter** on an emptied name clears the chapter's name (as emptying the *Chapter* field does), **Esc** keeps it. While you edit a translation the rename changes the chapter's translated name; the chapters themselves stay those of the original. The Slide tab's *Chapter* field renames the chapter too; its *Applies to* choice says whether the new name is for *the whole chapter* or *only this slide* (a slide still named after its layout starts on *only this slide*). A name the chapter next to it already has joins the two, with Undo in the message.
- **Picking slides.** **Ctrl+click** or **Shift+click** picks several slides; with the keyboard, **Shift+↑/↓** picks from the open slide on and **Ctrl+Space** picks or drops the focused one (on a Mac the system may take Cmd+Space: use **Ctrl+click** instead). A drag leaves a gap with a glowing line where the slide will land. While slides are picked, the Slide tab says how many at its top, with **Clear**. The list starts open from 1100 px of window width.
- **Labels.** Icon-only buttons and tabs show their name and shortcut in a quick label on hover and focus.
- **Status bar.** It groups zoom, grid, snap, guides and the timeline. A small dot shows saved (green), unsaved (amber, breathing) or saving (turning).
- **From another file.** *Slide › More ways to add (All menus)* or *File › Import › Add slides from another presentation file (.html)… (All menus)* brings slides from another file.

**Place freely.** Select an element and choose *Place freely* in the Element tab. Drag it anywhere. You can also just drag a picture or chart of the layout: where the layout has no other place for it, it is placed freely where you let go (a dashed box shows where; one **Ctrl+Z** puts it back). Eight handles resize it and the round handle turns it (a box that is small on screen keeps only the handles that fit; at the foot of the slide the move grip sits above the box). It snaps to an 8 px grid and to other elements (red guide lines). Hold **Alt** while dragging to skip snapping; press **Alt** (or **Ctrl**) before you drag to leave a copy where it was. This works for any element, also a card or picture of the layout: the copy goes where you drop it (pulled out of its row, it is placed freely there). After such a copy, **Ctrl+D** puts the next copy the same distance further, so a row or a grid takes a few presses. Alt pressed only during the drag no longer places a block of the layout freely: pull it out of its box for that. The arrow keys stop at the slide's edge. **G** shows the grid. Arrow keys move it 1% of the slide (Shift: 5%, Ctrl+Shift: 1 px). Double-click an empty spot for a text box. A new free element from *Insert* (text box, shape, icon, formula, or a picture or camera that has no room in the layout) goes to the emptiest part of the slide, always fully on it. The Arrange menu has front and back, flip, group, line up, spread, same size and lock. With a mouse, a drag from the edge of a selected box also moves it: pulled out of its layout it is placed freely. A drag that starts on a part inside the selected block (the number of a selected card) moves the whole block; a click without moving selects the part. **Ctrl+Z** or **Ctrl+Y** while typing puts the cursor back in the same text, so the next letters are typed there. **Esc** steps out one level: from typing to the text, from a part to the block around it, then to nothing. On a tablet or phone, hold a slide in the slide list and let go without moving to open its menu; the *More* button there holds the same actions.

**Move or copy by grabbing.** Grab a selected block anywhere inside it to move it. Hold Ctrl or Alt as you press to leave a copy (a **+** shows by the pointer); **Ctrl+D** then makes the next copy at the same distance. A faint dashed box shows where that next copy will land, with the room between the copies (*Next Ctrl+D · 60 px apart*, inside the box). Beside it, **Fill the row** adds copies at that step as far as the slide goes, and **Grid 4 × 3** repeats the whole row under it at the same spacing; each is one undo step, no copy leaves the slide, and **Alt+T** reaches them from the keyboard. A mouse drag keeps at least a strip of a free element on the slide; a box that hangs past an edge shows no handles on that side, so a press on its middle moves it.

![Element tab](editor-element.png)

**Element tab.** It is in sections: **Text**, **Style**, **Layout**, **How it appears** and **Advanced** (folded until you need it).
- **Fields.** Size, opacity and rotation have a slider and a number: drag the slider, type the number, or drag the name of the field. Alignment and how it appears are rows of icons. Colours are round swatches with the colour picker as the last one.
- **Eyedropper.** The button beside a colour field (also in the colour picker of *Settings › Look › Theme and colours*) picks any colour on screen, even outside the browser. It shows only in Chrome and Edge on a computer.
- **Nothing selected.** The tab says so and offers **Select the first element** or **Insert**.

**Code tab.** A card per code area (CSS, HTML, JavaScript) with line numbers. The Play card shows whether the scripts are running.

**Several elements.** **Shift+click** adds an element to the selection. *Edit › Select all of the same kind (All menus)* selects every freely placed element of the same kind on the slide (every star, every text box). With several elements selected, *Arrange › Align (All menus)*, To the front and To the back act on all of them. Arrow keys move them as one undo step. The right-click menu offers Group and Align (Ungroup on a group, + Row and + Column on a table). A picture in a layout takes its frame on the first click (corners show) and the picture itself on the second.

**Animations.** Pick an element and click **Animate** in its small bar for ready-made effects. Point at one to preview it.
- **How it appears.** In the Element tab, *How it appears* sets "with the slide" or "on a click". A new "on a click" item comes on the click after the slide's last one.
- **A list, one point per click.** The Element tab's *List* card starts with *Points appear: All at once / One per click* for the whole list. Or select a point of a list and press *Choose animation…* in the Animations tab: *Apply to › Whole list, one point per click* gives every point its own click in one undo step. The empty *On a click* card in the Animations tab has *+ Add on a click* (for the selected item) and, for a list, the same one-per-click button.
- **Animations tab.** It lists everything in playing order. While it is open, a small number on the slide shows on which click each element appears. Each part is a card: drag a row by its grip to change the order. **▶ Play slide** shows it as in the talk.
- **Pointing at a part.** *Accent ring* swells a ring out from it twice; *Lifts with a sweep* lifts it a little while an accent line sweeps under it. Both keep their old names in the file (`shake`, `jump`).
- **Copy appearance.** *Animate › Copy appearance (All menus)* takes how the selected element appears (with the slide or on which click, its effect, speed and easing); select another element and choose *Animate › Paste appearance (All menus)*.
- **Calm by itself.** With reduced motion every effect shows its finished state at once. A slide you have left stops its animations until you come back. Endless emphasis settles after a few seconds on its own.

**Timeline.** Press **T** in the editor to open it under the slide. It has one row per element that appears or moves. Drag a bar to start it earlier or later, and drag its ends to change its length. Bars are green for coming in, amber for emphasis and red for going out. A line shows where a drag snaps, and the red line glides while the slide plays.

**Motion path and glide.** *Animate › Draw a motion path (All menus)* moves an element along a path. **Glide** (slide list) duplicates the slide so its elements can glide to the next one. The same *Glide name* on the next slide makes an element glide there. *Animate › Glide to the next slide (morph)… (All menus)* pairs two elements.

![Animations tab and timeline](editor-animations.png)

**Slide tab.** Each group is a card that folds. The tip at the top shows while **Tips** are on (an **About this** button opens it otherwise). Times have **−** and **+** buttons, and switches turn a setting on or off.
- **Groups.** *Layout and transition* (two tiles: **Layout** opens the layouts; the transition tile, *Slides in* by default, opens the transitions; under them speed, cinematic opening, smart transitions and **Preview**), *In the talk* (speaker notes, hide, backup, speaker, cues), *Layout* (no footer, no logo on this slide), *Timing* (planned time, *Moves on after (s)*) and *Background* (colour, gradient, picture or video).
- **Galleries.** The transition tile opens a gallery of small moving pictures. Point at one to see it on the slide; click it to choose it (**▶ Preview** plays the chosen one). The same kind of gallery opens from **Choose style…** (text styles) and **Choose background…** (gradients). Themes have one place: **Theme and colours…** (Format menu, and the All slides tab), where pointing at a theme shows the whole deck in it.
- **Chapter, versions and name.** Under *Chapter* the **In versions** pills show which talk versions hold this slide (see *Talk versions while you edit*). The slide's *Name* (its address, such as `#results`) sits under *More options*; **Ctrl+K**, *Slide name (address)…* opens it.
- **Same transition on every slide** and **Same auto-advance on every slide** copy this slide's transition or timing to every other slide, as one undo step. With slides picked in the slide list (Ctrl+click or Shift+click) they say *on the 3 selected slides*.

![Slide tab](editor-slide.png)

**Talk versions while you edit.** Once the file has talk versions, the Slide tab shows **In versions** pills, the slide list shows a coloured dot per version, and the top bar's version button picks the version you work in. Details: [Talk versions](#11-timing-talk-versions-and-rehearsals).

**Morph.** *Morph (auto)* makes the parts two slides share glide to their new place (0.7 s) while the rest fades (0.3 s). It pairs a *Glide name* first, then the same picture, then the same text, then the same heading level. A paired text with other words cross-fades as it glides. It works forward and with Back; with reduced motion it is a plain fade.

**Glide within a chapter.** Next to the following slide of the same chapter glides what the two slides share: the same small label above the title, the same heading, and each card or step to the card with the same title words, wherever it went (Magic Move: a reordered row glides into its new order, a card of a row can grow into a big focus card, as slides 14 and 15 of the sample show). Cards without the same title pair by place only when both rows have as many. A card keeps its frame as it glides; only its changed words cross-fade, and new numbers count up (0.45 s). Those parts do not rise in again, and the rest of the slide comes in quicker. It runs on the live slide and in the audience window, never in pictures or printouts. Turn it off in *Settings › Look › Calm motion › Glide shared parts between slides* (off, two slides that share their eyebrow and chapter do not glide their header either), or for one slide with `data-morph="off"` on its `<section>`. With reduced motion it is off.

**Smart transitions.** A switch under the transition. A slide without its own transition then gets one by itself: Morph when it shares a part with the slide before, a push into a new chapter, else the usual one. New decks have it on. Older decks keep their transitions until you switch it on (`data-smart-transitions` on `#deck`).
- **Agenda cards.** A chapter opened from its agenda card grows out of that card to fill the slide (0.6 s). Back closes it into the card again.
- **Same small label.** Two slides in a row with the same small label above the title, in the same chapter (and no transition of their own), keep that label still. The heading cross-fades in place and only the body comes in.
- **Whole-slide transitions.** Push, Cover, Uncover, Wipe, Circle, Split and Cube bring the slide in whole: its parts do not rise in again after it. Click items still wait for their click.

**Cinematic opening.** `data-opening="cinematic"` opens a slide with a dark hold, title letters rising from a mask, a light sweep and a slow push-in of the background (2.4 s). The first slide of a new deck has it. Back, still copies and reduced motion show the end state.

**Themes.** In **All slides**, *Theme* names the theme in use and has **Theme and colours…** and **Theme from a brand…**. **Theme and colours…** shows every theme as a small copy of the slide you are editing, in that theme: a click uses it for all slides. Ten themes: Dark, Light, High contrast, Editorial, Swiss, Boardroom, Studio, Forest, Nocturne, Launch.
- **Hero art.** The title, section and *Thank you* layouts carry a calm shape on their right side, drawn by each theme in its own colours (class `hero-art` on the slide; remove it for a plain slide).
- **Logo.** The example logo (*Your logo*) shows only in the editor. While presenting, the corner stays empty until you set your own.
- **Theme from a brand.** *All slides › Theme from a brand…* takes a logo picture or a PowerPoint theme (.potx, .pptx or .thmx). From a logo it finds the 2 to 4 main colours; from a PowerPoint file it reads the theme's colours and its heading and text fonts. You get three themes, **Light**, **Dark** and **Bold**, each shown as your title slide, and every colour pair passes the contrast check. A font that is not on this computer gets the closest built-in font, and the window says which. **Use this theme** keeps it (one undo step); *Save* writes it into the file's themes. A light logo on a see-through background starts on **Dark**; a grey, black or white logo gets a neutral **Bold** page with a blue accent. A theme never takes the name of one you already have: the second gets "2". Under the status line, **Main colour** shows the colours found in a logo as round chips: press another one and the three themes are made again around it (a green and orange logo can lead with its green). Without a file, **Or pick a colour** makes the same three themes from one colour.
- **Make it mine.** On the start screen, drop your logo on **Make it mine** (or click it to pick the picture). Type your name once: this browser keeps it. In one undo step the theme takes the logo's colours, the logo goes in the corner of every slide, and the title slide gets your name and today's date. The slide glows once (not with reduced motion). The slide list shows the logo on every picture too.
- **Fonts** are set in *All slides › Fonts*.

| Light | High contrast |
|---|---|
| ![Light theme](theme-light.png) | ![High contrast theme](theme-high-contrast.png) |

![The Theme and colours sheet](editor-theme-colours.png)

**Links between slides.** *Slide › Links and data › Links between slides… (All menus)* lists every link that jumps to a slide: agenda items, buttons, shapes and text links. Each row says where the link is, what it says and where it goes. A link whose slide is gone is red. **Fix…** or **Change…** picks another slide, as one undo step. Choose a *Talk version* to see which links leave it. A link to a backup slide is fine. An agenda item whose chapter ends before it starts is flagged.

**Undo.** **Ctrl+Z** undoes, **Ctrl+Y** redoes. The arrow next to Undo lists the last changes. While you type in a field of the panel, Ctrl+Z first undoes that typing. Typing in a slide text or in a field of the Form view is one undo step until you pause, and Ctrl+Z puts the cursor back where that typing began.

**Find anything.** Press **Ctrl+K** and type a few letters of what you want (*new slide*, *border*). It also goes to a slide. Everyday phrases find the command first (*add picture*, *create my talk*, *shorter version*, *translate slide*, *speaker view*), a name typed with its … still matches, and a command that needs the internet (*Picture from the web…*) comes after the one that works offline. **?** shows every editor key.

![Find box](editor-find.png)

**Notes under the slide.** *View › Notes under the slide (All menus)* (**Ctrl+Alt+N**) opens the open slide's speaker notes in a row under the slide, as in PowerPoint. The first time, it opens by itself when the slide leaves at least 140 px free under it; after that it stays as you left it. It starts at about a fifth of the window's height; drag its top edge (the grip in its middle) to make it taller, or double-click the edge to switch between low and tall. While it shows, the Slide tab folds its own notes field. Type *2:* and a space at the start of a line to show it at click 2 (only when the slide has a click 2, so *10:30 coffee break* stays words): the line gets an *At click 2* chip, which lights up while ▶ Play or the Animations timeline shows that click; **Backspace** at the start of the line takes the chip away. Press the chip, or **Alt+↓** at the start of a line, for a list of the slide's clicks, each with its first words; pointing at one outlines what that click shows on the slide, and picking one is one undo step. A chip with a dot names a click the slide does not have. Bold words, links and lists in the notes stay as they are while you type. The head says how long the notes take to say (at 140 words a minute) and turns amber when that is longer than the slide's planned time. **F6** reaches the notes; one **Ctrl+Z** takes back each pause in the typing. *Slide › Speaker notes of this slide…* opens the row too. Small windows (below about 760 × 440, or a tablet lower than 700) leave the row out; the Slide tab's Speaker notes field has the same notes.

**Form view.** *View › More views › Form view (All menus)*, or by default on a phone. All slides show as one scrolling page, a card each with a small picture and one field per text in reading order. Each card also holds the effect's settings (the same controls as the Element tab) and the speaker notes.
- **Follows the list.** The card of the chosen slide is marked and follows the slide list. Touching a field of another card chooses that slide.
- **Esc.** **Esc** goes back to the Slide view (a first Esc in a field leaves the field); only the next one asks to close the editor.
- **Fast.** Cards fill in as you scroll, so long decks stay fast.
- **Editing.** Points have ↑ ↓ × and **+ Add point** (on a phone one **⋯** button opens them). **Find** lights the matches in the fields too. **Edit on slide** (the switch at the bottom) shows the slide itself. Every change is a normal change, so Undo works.

**Focus mode.** *View › Focus mode (All menus)* (or **Ctrl+Shift+F**) hides the bars, the slide list, the panel and the status bar, so only the slide stays, with a small bar to go to the previous or next slide, fit the slide, or leave. **Esc** also leaves it. On a tablet lying down the slide strip starts switched off (the **Slides** button brings it back) and is hidden while the slide list is open.

**Outline view.** *View › More views › Outline view (All menus)* (or **Ctrl+K**, *outline*) shows every slide's title and its points as one text. Type to change them; **Enter** adds a point, **Tab** and **Shift+Tab** change its level, **Alt+↑ ↓** or the grip move a slide or a point, and a point moved up to the top level starts a new slide. A new point under a point that comes on a click comes one click later. Pasted Markdown keeps its levels: `#` lines start slides, `-` lines are points, and indented `-` lines are sub-points. The slides follow after a short pause, one undo step per burst of typing; pictures, cards, charts and other parts stay as they are and show as small chips. **Esc** goes back to the slide.

**Editing on a tablet or phone.** **Slides** and **Properties** slide the slide list and settings in. **⋯** holds the menus, *Find* and *Close*.
- **Touch.** Tap an element to select it. Double-tap a text (or tap **✎ Edit text**) to type. **✓ Done** ends typing. Hold a finger on an element for its menu; a ring fills while you hold.
- **Move and zoom.** Drag to move, pinch to zoom, pan with two fingers (**✋ Pan** lets one finger pan). Pinching shows the zoom.
- **Slides.** Held upright (or lying down with room), a tablet shows the selected element's bar and a row of all slides under the slide. Any upright editor window does the same, also with a mouse. **Slides** switches that row off or on.
- **Sheets.** The Menu, pickers and Properties come up from the bottom as sheets. Drag the handle down to close, up to make it tall; a tap beside it, Esc, the back button or the **×** closes it. A menu shown as a sheet always has its name and a **×** on top. The language is in the Menu sheet.
- **Download.** The Save button says **Download** there. Open the downloaded copy from your Files app to keep working.
- **Timeline.** It needs a wide screen. On a phone use the Animations tab.

**Big files.** A presentation with large pictures or videos stays quick. The draft is built without copying big parts again and written when the browser is idle.

## 7. Save and earlier versions

**Save.** **Ctrl+S** writes into the same file. For a new talk that has no file of its own yet, the button's tooltip says *Save as a file of its own*. The first time, Chrome or Edge opens a window: pick **this same file** and allow it to be replaced. In other browsers Save downloads the file. **Ctrl+Shift+S** saves as a new file.
- **Changed elsewhere.** If the remembered file holds another version than the one you opened (changed outside the editor, or another copy with the same name), nothing is written. You choose the file, replace it, or save a new file.
- **Slow save.** While a save runs the editor waits (*Saving…*). After 15 seconds *Still saving…* with **Cancel** appears.
- **Two tabs.** While another tab saves the same file, your tab offers *Save a copy* or *Try again*. Two tabs never overwrite each other. Opening the editor on a file that another tab is editing too shows a warning in both tabs: the last save wins. **Close the editor here** closes it in this tab.
- **After a save** the page opens the file again. The selected slide, the selected element and the panel tab come back, and a short *Saved* note shows.

**Drafts.** Until you save, a draft is kept in the browser, one per version of the file and tab. When you reopen, the editor asks once: *Continue with them*, *Not now* or *Discard all*. Drafts of older versions go after 30 days. If the browser cannot keep drafts the status line says so. When the browser keeps nothing at all (storage blocked or full), Settings says so in one line at the top: settings and rehearsals then last until the page closes. Closing the editor with work not saved asks first: **Keep editing**, **Save** or **Close**. After **Close** the page shows the file as it is saved, in the file's own theme: a theme picked in the editor waits with the slides, so you never see your new theme on the old slides. A strip at the top says *Not saved* and offers **Back to my changes**, **Save** and **Discard** (asked once; the file then stays as it is saved and the editor opens it fresh). The strip fades with the controls bar while you present. Why this way: the page is always the saved file, so what you present is what is in the file; your work is one click away until you save or discard it. While the editor is open, Settings shows the slides, times, talk length and speakers of the talk in the editor, also before you save.

**Earlier versions.** Every save also keeps a copy in this browser: the last 15, and the file as it was when you opened the editor. *File › Earlier versions… (All menus)* lists them with a picture of the first slide, the time, the number of slides and what changed (*+2 slides*, *edited 3 slides*).
- **Restore** puts one into the editor as an unsaved change (Undo takes it back).
- **Download** saves it as a separate file such as `Presentation-2026-11-27-1432.html`.
- **Keep this version** pins it with a short name and a note (*Client approved*). Kept versions stay on top, are never pushed out, and can be renamed or unpinned.
- A private window cannot keep versions.

![Earlier versions](editor-versions.png)

## 8. Layouts and effects

**In the slide list.** Click a slide and press **Delete** to remove it (**Undo** is in the message). **Ctrl+C**, **Ctrl+X**, **Ctrl+V** and **Ctrl+D** copy, cut, paste and duplicate the slide you clicked. Right-click a slide for *Duplicate*, *Hide slide* and *Delete*. A copy (Duplicate, or Ctrl+C then Ctrl+V) leaves the review notes and the narration with the original. Ctrl+X then Ctrl+V moves the slide: it keeps its notes and goes back into its talk versions. A deleted slide also leaves the list of chapters that can be left out.

**+ New slide** (left, under the slide list, or **Ctrl+M**) opens the layouts: an empty slide or one of 99 templates (100 layouts with the empty slide).
- **Tabs.** *Basics*, *Text*, *Big numbers*, *Charts*, *Diagrams*, *Compare*, *Pictures and mock-ups*, *Audience*, *Special effects*, and your own *My layouts*. *All* shows every one. On a narrow screen a **Show** list replaces the row of tabs.
- **Pictures.** They are in the deck's own theme. A layout of words only (empty, chapter page, quote, question, break, big number) carries a small sign of what it is.
- **Buttons.** Each layout has **+ Add**, **▶ Preview** and **☆**. Rest the pointer on a layout (or tab to it) for half a second and its click steps play once in its picture, then the picture goes back to its end state (not with reduced motion). **▶ Preview** plays it again and again: then its picture plays live (with reduced motion it shows the end state). **■ Stop** ends it. A layout that moves or clicks keeps a small **▶** on its picture without the pointer on it.

**Suggested layout.** The layout that most likely comes next leads the list with a *Suggested* tag. That is an agenda after the title slide, a section after the agenda, a text slide after a section or a big number, and *Thank you* after the last slide. Press **Enter** in the empty search box to add it.

![+ New slide: choose a layout](editor-add-slide.png)

![A layout playing live after ▶ Preview](editor-layout-preview.png)

**Find a layout.** Type in the search box over the tabs: a name or what you want to do (*show a trend*, *compare three options*, *timeline*, *quote*, *team*, *poll*, *wow*). Dutch and French words work too (*grafiek*, *tijdlijn*, *citation*, *sondage*, *témoignage*, *tarifs*). When nothing fits, the suggested words are in the slides' language. In a Dutch or French deck the tiles show the example words in that language. While you search, each tab shows how many of its layouts match; a tab with none is dimmed. **↓** goes to the layouts, the arrow keys move between them and **Enter** adds the first match. **☆** (or **F** on it) keeps a layout in *Favourites*. *Recent* holds the last six. Both stay in this browser. The tabs stay on one row and scroll sideways. A new slide knows your talk: its example kicker becomes the kicker you typed on your first slide, and its example address (hello@yourteam.com) an e-mail address written in your talk. Leave a slide after typing in some points of a list, and the example points you left in that list go (one undo step, with **Undo** in the message).

**After a new slide.** The new slide pulses once in the slide list. Added between two slides of one chapter, it joins that chapter (a section divider starts its own). The cursor is in its title with the words selected: type to replace them. The text bar waits until you select words yourself, so it never covers the small label above the title. One click on a picture placeholder opens the picture chooser. A double-click on the Layout card opens the layouts and does not pick one. The editor itself always uses one plain interface font; the theme's fonts and colours only draw the slides.

**Slides from an outline.** *Slide › More ways to add › Slides from an outline… (All menus)* (or **Ctrl+K**, *outline*) takes an outline you paste. The window lists the slides it will make and their layouts. **Insert** adds them after the selected slide as one step (Ctrl+Z takes them all out). At most 60 slides at once. Plain notes work too: the first line becomes the title slide, a short line over a block of lines a slide title, and a line in capitals (or ending in ":") over several titles a chapter. Word's and Outlook's lists ("·", "●", "○", "1." with a tab) become points with their level, and a paste from Word or Google Docs keeps its headings and lists. Each slide gets a layout its words fit: numbered points are steps, dates a timeline, figures number cards, "A vs B" a comparison, a last "Questions?" or "Thank you" a closing slide, and never one layout three times in a row. The layout chip of a slide in the list is a menu of the layouts that fit; a choice writes a `layout:` line. When the selected slide is a title slide nobody typed in yet, Insert fills it with the outline's title.

**A talk from your notes.** **From my notes** on the start screen, the **From my notes** tile beside **Blank** in *File › New presentation…*, and **Make slides without AI** in *Slides from my notes* open the same window for a new talk. **Make N slides** replaces the slides (one undo step): a filled title slide, chapters, a layout per slide and the planned times spread over the length, in the theme and slide language chosen. The notes under the slide open where there is room. Before you press **Make**, the list shows each slide as a small picture in its layout, with its planned time; chapters are set apart with a coloured edge, and a press on a picture opens that slide's layout menu. Until you type a **Talk length**, it follows the notes at a minute a slide. On the start screen, **Import** replaces the example while it is untouched; once you have edited the deck, imported once or used **From my notes**, it adds the slides instead.
- **Lines.** `# ` is a chapter, `## ` a slide title, `- ` a point, `> ` a quote, a line like *42% fewer errors* a big number, `notes:` speaker notes. Other lines become points. A point indented under the one before is its sub-point (the slide keeps the two levels).
- **Tables.** Rows of cells (`| North | 12 |` with a `|---|` line under the header, cells split by tabs from Excel, or CSV with a column of numbers) become a chart when their columns are mostly numbers (bars across for long labels), else a table slide. The list says, for example, *Chart · Sales by region · 2 rows × 1 series*; **Chart** and **Table** switch it. A chart's rows also become a data table named after the slide, so *Data tables…* and *Edit data…* show them.
- **Outliner keys.** **Tab** and **Shift+Tab** change a line's level (chapter, slide, point). **Alt+Up** and **Alt+Down** move the slide under the caret. Drag the slides in the list by their grip into a new order.
- **Layout per slide.** A line `layout: timeline` under a slide's title asks for a layout: `statement`, `points`, `cards`, `numbers`, `bignumber`, `quote`, `steps`, `timeline`, `agenda`, `compare` or `chart`. A layout that does not fit what the slide holds falls back to the automatic choice.
- **Labels.** Points written `Label: text` give a step its name, a milestone its time, a comparison its column and a chart its row (`2025: 51`). Agenda lines link to the slides with the same title.

**Slides from my notes (built-in AI).** *Slide › More ways to add › Slides from my notes… (All menus)* (or **Ctrl+K**, *notes*) turns notes or a text you paste (English, Dutch or French) into an outline with a layout per slide. The browser's own AI writes it on this computer; nothing is sent anywhere. Progress shows the slides so far; **Stop** ends it and changes nothing. The result opens in *Slides from an outline* for you to check and change. **Insert** adds it as one undo step.
- **Limits.** The small model makes mistakes, so read every slide. Long notes are read in parts of about 3,500 letters. At most 60 slides. Dutch is not on Chrome's list of languages for this model, so a Dutch text is asked for in English and may come out less well. Which browsers and computers it runs on: [AI on this computer](#ai-on-this-computer).

**Change layout.** *Slide › Change layout…* keeps your words and moves them into another layout. *Slide › Reset the layout (All menus)* puts moved parts back in place.

**Design ideas.** *Slide › Design ideas for this slide… (All menus)* (**Ctrl+K**, *design ideas*) opens a panel with up to six finished versions of the open slide: your own title, points, numbers and pictures as cards, steps, numbers, one big number, picture and text, a checklist and more. Plain rules pick them from what the slide holds (how many points, how long, a number, a picture), and a version whose words would not fit is left out; nothing is sent anywhere. Click one (or choose it with the arrow keys and press Enter) to use it: one undo step, and the slide keeps its name, notes, translations and clicks (a point that came on a click comes on the same click in the new layout). *Change layout* keeps the clicks the same way.

**Effects.** Many layouts play an effect: rolling numbers, a gauge, a chat, a spinning wheel, a 3D cube, fireworks. The HTML as written is the end state; the script plays the effect while presenting. In the editor an effect shows its texts as written, with a faint outline and a small label (*Gauge · plays when presenting*). An element's own animation (**Animate**) gets the same mark: *Bounce in · plays with the slide* or *· starts on click 1*. In the Animate list every tile plays its motion once when the list opens (not with reduced motion). **Present from this slide** or the slide thumbnail shows the effect itself.

**Effect settings.** Select an effect or something inside it. The Element tab shows an **Effect** section: the gauge's value, the wheel's names and spins, the heatmap's days, the poll's answers and votes, the timer's minutes, a bar race's table. **Play effect** shows the slide playing in a small box and follows your changes.
- **Order.** Texts and lists come first (*Content*), then numbers and choices (*Options*).
- **Rows.** A row with several values (label and value, card and column, name, note and place) is a row of cells, with number fields for the numbers and the column names above. Drag the grip or press Alt+Up or Alt+Down to reorder. ✕ removes a row; *Add row* copies the last one.
- **Numbers.** They may use a decimal point or comma (`12.5`, `12,5`) and thousands signs (`12,500`, `12 500`). One sign alone follows the presentation's language: in English `1,500` is fifteen hundred and `1.500` is one and a half. German is the other way round.

![The Effect section of a selected poll](editor-effect-settings.png)

### The 100 layouts

**Composition.** The heading stays at its place. A short list, a row of cards or a short effect under it stands at the optical centre of the room that is left, never more than 120 px lower, and nothing is pushed off the slide. A table, two columns, a QR code, the answers of a quiz and a column that holds a freely placed part stay close under the heading.

**Calm first state.** A roadmap, a conversion funnel and a pyramid show the places of their steps (a faint track, outline or layer) before the first click; each click fills one in. The boxes of all layouts share one corner scale, which a theme's corner setting rounds or squares. The words the applause meter and the live camera draw on the slide (*Allow microphone*, *Turn on camera*) follow the language of the slides.

**Basics** (10, plus Empty slide). Empty slide. Title slide. Hero split. Section divider. Title and bullet points. Bullet points, one per click. Cards. Clickable agenda. Backup slide. Team. Thank you. *Hero split* puts a big title beside a soft half of colour made from the theme’s own colours; it follows every theme. The two bullet layouts show the number of points as one large faint figure in the empty right half, and the question layout a large faint question mark beside the question; screen readers skip both, and a list or question you place freely leaves them out.

**Text** (11). Quote (a large faint opening mark above the words, the name under them). Quote with portrait. Click effects. Kinetic text. Decode headline. Split-flap board. Marker phrases. Swap a word. Gradient fill word. Word cloud. Terminal.

**Big numbers** (11). Numbers. One big number. Formula. Table. Odometer. Donut chart. Waffle chart. Gauge. Conversion funnel. Equation. What-if slider.

**Charts** (17). Chart. Race over the years. Line that draws itself. Calendar heatmap. Map with pins. Waterfall chart. Small multiples. Range chart (confidence). Benchmark chart. Trend chart. Stacked. Radar chart. Slope chart. Dumbbell chart. Bubble chart. Performance breakdown. Score breakdown.

**Diagrams** (14). Steps, one per click. Roadmap. Mind map. Org chart. Venn diagram. Cycle. Pyramid. Iceberg. 2x2 matrix. Kanban board. Orbit. Constellation. Sankey flow. Decision tree.

**Compare** (7). Before and after columns. Before/after slider. Feature table with ticks. Balance scale. Versus. Plans, one recommended. Ranking ladder. The slider's divider can be dragged, or focused with Tab and moved 5% at a time with Left and Right. A layout made in a Dutch or French deck also gets its labels, hints and spoken texts in that language; a chart callout draws its line in on its click.

**Pictures and mock-ups** (12). Image and text. Full-bleed photo with a caption. Video. Phone and laptop. Browser window. Chat conversation. Notifications. Code (colours for keywords, strings, comments and numbers; pick the language in the Element tab, and choose which lines light up at each click). Code diff. Photo pile. Live demo. Camera (the camera is asked only when you press its *Turn on camera* button).

**Audience** (11). Question, answer on a click. Multiple-choice quiz. QR code. Break. Exercise countdown. Spin the wheel. Scratch card. Poll results. Emoji reactions. Checklist. Applause meter.

**Special effects** (6). Morph between slides (one tile; it adds the two slides). Particle headline. Parallax scene. Rotating cube. Zoom into a detail. Fireworks finale.

| Agenda | Chart |
|---|---|
| ![Agenda layout](template-agenda.png) | ![Chart layout](template-chart.png) |

| Image | Process |
|---|---|
| ![Image layout](template-image.png) | ![Process layout](template-process.png) |

Tips for single layouts:

- **Rows of items.** Cards, numbers and agenda items choose their columns by how many there are: up to 3 side by side, then 4 or 5 in a row, then two rows. A fourth item never wraps alone. *Per row* in the Element tab still decides when you set it. The text and the cards grow when there are few of them, so a layout fills its slide.
- **Numbers that count themselves.** The agenda's 01, 02, 03 and the quiz's A, B, C come from the order of the items (they are empty marks in the file): copy or move an item and the numbers follow. Older files keep the numbers they have.
- **Sample data.** A layout with made-up names or figures (a team, a chart, a table) shows a small *Sample data* tag in + New slide. Type over the examples.

- **Cover.** The big title gets smaller by itself when it is long, so the tagline and your name keep their room. It stays on two lines, or three when two would make it much smaller (a longer French or Dutch title), with lines of even length.
- **Highlighted words.** The highlighted words of a heading get one light sweep as the heading lands (not with reduced motion).
- **Wheel.** It lands on other names each time you present (the same in the audience window). A name wins once: past winners turn grey until every name has won. Point at the wheel and press *New round* to open all names again.
- **Exercise countdown.** Leave the slide while it runs and come back with Back: the clock goes on with the time left.
- **Poll results.** The percentages count up while the bars grow; the winning row glows once.
- **Sankey flow.** The words of a middle stage sit in a small pill just above its node, so no band runs under them. A traced source writes what it adds in words: "+13 from Partners".
- **Editorial theme.** Big numbers use lining figures (a theme can set `--font-numbers`).
- **Closing slide.** Its QR code is centred on the text and keeps its quiet zone. A short link shows under *Scan for the slides*. Change the address in the Element tab and the link follows until you type your own. *Check my slides* and `deck.py validate` name a QR code that still holds *Your link* or other words instead of a link.
- **Walk-through.** With *Dim the rest on this click* the other points stay legible (4.5:1). The one in the spotlight gets an outline and a faint tint.
- **Plans.** The other cards keep their full text and step back by size and surface.

## 9. Text, pictures and media

**Typing.** Click a text and type. **Enter** finishes. **Shift+Enter** starts a new line. **F2** types in the selected text. **Tab** goes on typing in the next text of the slide, **Shift+Tab** in the one before, so a layout fills like a form (one undo step per text). A card, a step or another item with a title and words takes two clicks: the first selects the whole item (its bar has **Animate**), the second (or simply typing) puts the cursor in the text. A double-click goes straight into the text. Select words to get a small bar with bold, colour and link.
- **French typography.** In French slides, or while you type a French translation, the editor writes French spacing as you type. A ' after a letter becomes ’. A space before ; ? ! becomes a narrow no-break space; one before : and inside « » becomes a no-break space. Two spaces become one. Web addresses, e-mail addresses, code and times such as 12:30 stay as typed, and other languages are never changed. `deck.py validate` warns about French texts that miss these.
- **Format menu.** Styles (Title, Heading, Body, Caption, Label, Quote, Plain), bold, accent, alignment, lists and link. Its *Look* group holds **Theme and colours…**, **Theme from a brand…**, **Make it mine…**, **Border and space inside…** (the selected element's border, corners and padding), **Copy style** and **Paste style**.
- **Theme and colours… shows the slide.** The sheet opens at the right and the slide shrinks to stay fully in sight beside it. Move the mouse over a theme, palette or font tile, or move the keyboard along the tiles with the arrow keys (Home and End jump to the first and last), and the open slide shows it at once; nothing is recorded. **Esc** (or leaving the tile) puts the slide back; **Enter** or a click keeps the choice as one undo step.
- **Settings on picked slides (round 284).** With two or more slides picked (Ctrl+click or Shift+click), the Slide tab says *Applies to the 4 picked slides*, and **No footer**, **Hide logo**, **Planned time**, **Speaker** and **Production cues** change every picked slide as one undo step (the title and the name stay with the open slide). **Change layout…** puts the chosen layout on every picked slide, also as one undo step, and says how many it changed.
- **Strikethrough, superscript and subscript.** *Format › More text (All menus)* and **Ctrl+K** (*strikethrough*, *superscript*, *subscript*) work on the selected words, as the buttons of the text bar do.
- **Moving picked slides.** **Alt+↑** and **Alt+↓** in the slide list move the picked slides (Ctrl+click or Shift+click) together, in their order, as one undo step.
- **Lists.** **Tab** makes a point a smaller sub-point of the one above; **Shift+Tab** takes it out (one undo step each). A long list across the slide takes columns by itself: two from 7 points, three from 11 short ones (the editor shows it the same way). Columns you set under Style win.
- **Tables on a slide.** Start one with the *Table* layout (+ New slide, search "table") or *Insert › Insert a table*. In the Element tab, *Numbers to the right* lines up the number columns. **Tab** and **Shift+Tab** move between cells; **Tab** in the last cell adds a row. **Enter** and **↓ ↑** go to the cell below or above. Cells pasted from Excel fill the table from the selected cell (one undo step). Rows pasted with nothing selected (from Excel, CSV or `| a | b |` lines) first ask *Make a chart from these 3 rows?*: **Chart** makes the chart and a data table named after the slide, **Table** makes the table, **Esc** pastes nothing (each one undo step). A table's **Show as chart** button in the Element tab turns it into a chart later. A table keeps the first 30 pasted rows and says how many there were. A chart shows up to 12 rows; when the number columns use different units (€ and %), it charts the first one and says so. On a slide with no room left the chart goes on a slide of its own (**Keep on this slide** undoes that). The status bar names a selected table or chart by its size ("Table · 15 rows", "Chart · 12 bars"); hover it to see the cells.
- **Selected words.** **Ctrl+K** puts a link on them. **Ctrl+Shift+>** and **<** make them bigger or smaller.

**Text that fits itself.** A new text box makes its text smaller as you type more, down to half its size. When text does not fit, the Element tab says so.
- **Shrink to fit** makes it smaller.
- **Split slide** (for a list) moves the second half of the points to a new slide after it.
- **Put it on a new slide.** When something you insert makes the slide too full, the message offers this button. The new block moves to a copy of the slide right after it, with only the title (one Ctrl+Z puts it back).

**Find and replace.** **Ctrl+H** (or **Ctrl+F**) opens a small bar over the slide. It counts the matches ("3 of 12") and lights them on the slide. **Enter** and **Shift+Enter** go to the next and previous one. **Replace** or **Replace all** change them (one undo step). **F7** checks spelling text by text (Shift+F7 goes back, Esc stops). **Whole word** (the **ab** button) skips matches inside longer words, in any language ("the" is not "there" or "café" in "cafés"), and **1** looks only on the open slide. When Replace all changes words that have a translation, the message says how many translations may now be out of date.

**Insert.** The *Insert* menu or the **Insert** button in the top bar adds a heading, line of text, list, columns, quote, text box, label, sticky note, date, slide number, footer, link, picture, video, sound or background music, icon, QR code, chart, cards, numbers that count up, progress bar or ring, table, process steps, roadmap, agenda, reusable block, break timer, or a shape (rectangle, circle, triangle, arrow, line, star, speech bubble, diamond, hexagon, heart, chevron, check, cross, plus, pentagon and more).
- **Smart placement.** A new shape or icon goes to the biggest free part of the slide, made smaller when that part is small, so it never lands on your words. From a menu, a short ghost flies from the menu to the spot. When the slide has no free room, a chip offers **Make room**: the slide's words move into a left column and the new block into the right one (Ctrl+Z takes it back in one step). When the words would run off the slide in half its width (three cards or numbers in a row), Make room leaves the slide as it is and offers **Put it on a new slide** instead.
- **Gallery.** The **Insert** button opens a gallery with three tabs (Blocks, Shapes, Icons). Each tile shows the real block. Pointing at one shows a dashed ghost on the slide where it will land. Drag a tile onto the slide to place it there. Start typing to search: the letters go into the search field, also when a tile has the keyboard (a tablet or phone).

![Insert](editor-insert.png)

**Icons.** *Insert › Icon from the library…* opens 2,100+ line icons to search by name or word. A word no icon has (*bee*) says so and offers words to try (*bug*, *flower*) and **Search online**; whole words come before parts of words (*bee* does not list *beef* first). Choose a colour and size first; recently used icons come first. A click puts one on the slide. There you can resize it, recolour it, change its line thickness and let it draw itself in. **Replace icon** swaps the drawing.

**Formulas.** *Insert › More media › Insert a formula (All menus)* opens a window: type the formula as in LaTeX (`\frac{a}{b}`, `x^2`, `x_i`, `\sqrt[3]{x}`, `\alpha`, `\sum_{i=1}^{n}`, `\int_a^b`, `\left( \right)`, `\begin{pmatrix} a & b \\ c & d \end{pmatrix}`, `\text{…}`, `\sin`, `\leq`, `\infty`), or press a button to add a piece. A preview shows it as you type, and a part it cannot read is marked in red with a line that says why. The formula goes on the slide as MathML that Chrome and Edge draw themselves, in the theme's text colour and font, with no picture and no internet. Double-click it (or *Change the formula…* in the Element tab) to change it; the Element tab also sets its size. A screen reader reads the formula itself, in its own language; the reading view shows it as on the slide. The *Formula* layout of *+ New slide* (Numbers) has one ready.

**Code.** The *Code* layout of *+ New slide* (Pictures and mock-ups), or *Insert › More media › Insert a code block (All menus)* (the menu row is named *Code block*), puts a code window on the slide. Type or paste the code on the slide, then pick its language in the Element tab (JavaScript, TypeScript, Python, C#, HTML, CSS, JSON or Bash): keywords, strings, comments and numbers get the theme's colours, with no internet. Picking the language again colours the code again after you change it. The first click takes the whole window, the next one a line. A paste keeps the code's line breaks and indents; Ctrl+A in a line selects all the code, so a paste replaces it. *Replace code* in the Element tab does the same from a box: the lit lines are cleared and the language follows the new code. *Light up lines on click* takes line numbers, a comma between clicks (`2-3, 5`; `5+7` lights two lines at one click): at each click those lines light up and the rest dims. The colours are saved in the slide, so every copy shows them. The window does not scroll, so Check my slides warns when a long line is cut or the lines run off the slide: shorten the code or lower the text size.
- **More icons online.** This tab searches more icon sets on the internet, only on your click, only sets free for commercial use. A required credit is kept with the icon.

**Pictures from the web.** *Insert › Picture from the web…* searches free photos on Openverse or Wikimedia Commons, only on your click. Only your search words are sent. Only free licences are shown: CC0, public domain, CC BY and CC BY-SA. Openverse uses safe search; Wikimedia Commons has none. The search starts with the slide's heading. A click (or the arrow keys and Enter) downloads the picture once, makes it smaller and stores it in the file, so the file stays offline. The picture gets its title as description and keeps its credit (title, author, licence, source). Tick **Show the credit under the picture** for a visible line. *Pictures and media* lists the credits; the reading version and the printed handout end with them.

![The icon library](editor-icon-library.png)

**Pictures.** *Insert a picture* (the Insert menu) opens the file chooser at once; the picture lands when you pick a file. Cancel it and a place for a picture stays, ready for a double-click. A new picture gets no description from its file name: a message offers **Describe it**, which puts you in its *Alt text* field, and Check my slides lists it until you do. It does not open full screen while presenting until you tick *Opens full screen when clicked*. Select an image and click **Replace the image…**, or drag a file from Windows Explorer onto it. A replaced picture fades in over the old one.
- **Add.** Drag a picture file onto the slide to add it as an image block. A pasted screenshot works too, also while you type in a text: it is placed freely in the empty part of the slide, inside its margin, and selected (a selected "Your image here" takes it instead). It lands on the slide you pasted it on, even when you open another slide while it is made smaller. A pasted picture has no description yet: the message offers **Describe this picture**, which opens its description field. A picture file copied in Explorer or Finder pastes as the picture, not its name. A pasted PDF or another file adds nothing and says so. While a file is dragged over a picture, the picture is outlined and the file replaces it; anywhere else it adds a new picture. A dropped picture goes where you drop it: after the block above that point, or, on a full slide, placed freely near it without covering the words. Two to six pictures dropped together become a tidy gallery: same-size pictures in rows (two by two for four, rows of three for five and six) in the empty part of the slide, selected together, and one **Ctrl+Z** takes them all away. Dropped on "Your image here" or replaced, a picture keeps its place in the layout (a full-slide photo stays full); a small picture is never made more than 1.5 times its own size.
- **Several photos at once.** Drop any number of photos together: they become a tidy grid in the free part of the slide, or, when the slide has no room off its words, a new slide of their own right after it. A small bar at the top of the slide then offers **On this slide**, **New slide** and **One slide per photo**; **Alt+T** reaches it by keyboard. Each choice replaces the one before, so one Undo always takes the whole drop back.
- **Proportions.** A picture keeps its proportions; **Shift** at a corner frees them.
- **Look** opens a gallery of your own picture under each filter. The pointer on one shows it on the slide.
- **Focus.** Drag the dot on the **Focus** picture to choose the part that stays in view.

**Crop.** **Crop the picture…** (Element tab) or a double-click on the picture crops on the slide itself. The whole picture shows with a frame, the rest dimmed. Drag the picture to move it under the frame, and the corners (and the edges when free) to size the frame. A thirds grid shows while you drag. A small bar has the shapes (the slide's box, free, 1:1, 4:3, 3:2, 16:9). Arrow keys move the picture. Enter or a click outside crops, Esc cancels.

**Picture shape.** **Shape** in the Element tab's Image section shows the picture as a circle, a rounded rectangle (with a **Corner radius** slider), a squircle, a blob or an arch. The shape also shows when presenting and in printouts.

**Picture transparency.** **Make a colour transparent…** (Image section) shows the picture small. Click a colour in it (or **Pick from screen** in Chrome and Edge). With the keyboard, move a ring over it with the arrow keys (**Shift** for bigger steps) and press **Enter**. Set **Tolerance** for how close colours must be; its low end changes in fine steps. The small picture shows the result at once. A drawing (SVG) becomes a sharp picture at twice its size on the slide.
- **Remove background** clears the plain colour around the edges, starting from the corners. It works best on a logo or a photo against a plain background, not on a busy one.
- **Make transparent** saves a new PNG copy of the picture. **Undo** puts the original back.

**Background picture.** *Slide › Background picture of this slide…* sets a picture behind a slide.

**Background video.** The Slide tab's **Background video…** puts a short muted clip behind the text. It loops while the slide is on screen, in both windows.
- **Veil.** A veil of the theme's background colour lies over it (**Veil over the clip**). It is never weaker than the text needs for a contrast of 4.5:1.
- **Poster.** The clip's first frame is its poster (**Poster picture…** takes your own picture). Thumbnails, print, PDF, pictures, less motion and a data saver show only that.
- **Size.** A clip over 3 MB gets a note. A loop of 5 to 10 seconds at 720p stays small.

**Phone and laptop.** The screens show a small app drawn in the theme's colours. Select the devices, then **Screen picture or video…** in the Element tab puts in a tall screenshot or a clip. Select one screen first for that one only. The devices tilt in as the slide comes on. **Scroll stops** (`0, 40%, 80%`) make the screens move to the next stop at each click instead of scrolling by themselves; thumbnails and print show the last stop.

**Live demo (live screen).** The *Live demo* layout shows another window, tab or screen live inside the slide, under the slide's title as a slim bar. Open the app you want to show before the talk. On the slide press **Share a window…** (or **Share** in the presenter view's *Live screen* row) and pick the window in the browser's question. Nothing starts by itself.
- **Bar.** A small bar over the picture (in your window only) has **Pause** (the picture stands still), **Crop** (drag a frame around the part to show; **Whole window** undoes it), **Camera** (your webcam in a round bubble) and **Stop**.
- **Tools.** The highlight, magnifier and drawing tools work on top of it. Leaving the slide stops the sharing.
- **Element tab.** Choose the bubble's corner (it then starts with the sharing), hide the *LIVE* badge, or set the part to show as `left top width height` in percent. Type the name of what you will show on the card: thumbnails, print, PDF and pictures show that card.
- **Audience window.** Your window holds the capture, because only it got your click. From a web address (http or https), the audience window gets the same live picture, at full speed. From a file on disk, Chrome keeps the two windows apart: your window then connects them on this computer and sends the picture at full size. Until that connection is up, and in the side-by-side window, it sends about 10 pictures a second. The presenter view's row says which one is used.

**Demo mode.** Switch from any slide to another window and back. Before the talk, choose *More › Demo: choose screen…* in the presenter view and pick the window in the browser's question. Press **O**, or **Demo** in the presenter view's *Demo* row, to show it full size in the audience and OBS windows; the camera in its corner stays on top, and so does a camera placed on the slide. A phone used as remote has a **Demo** button too. Press again for the same slide and click. While it is on, Next, Back and slide numbers wait. In the OBS window a camera that is beside the slide, on half or on the full screen moves to a corner. **Stop** ends the sharing, as do the editor, closing the presenter view and the end of the talk. The row warns when you share a window or screen that may show the presentation itself. The side-by-side window shows the demo once, over both languages.

**Start a demo from a slide:** give it the production cue `Demo: what to show`, for example `| at click 2`. With a screen chosen, the demo starts when your talk gets there; press **O** to come back. Choose the screen before that click, else press **O** yourself. On **Hold** it waits for the release. In the YouTube chapters a demo is its own chapter, named by its title line, else *Demo*.

**While a demo is on** the *Demo* row also holds:

- **Camera** (**V**): on, small or hidden. **Camera corner** (**C**) moves it to the next corner.
- **Pause** (**K**): the slides and the recording keep the picture as it is, so you can type a password or find a window in private.
- **Zoom** (**Z**): twice as large. Click in the row's small picture to choose the part, or move it with **Shift** and an arrow.
- **Title line:** type a few words to show them under the demo. You can type them before the demo starts.

The camera, pause and zoom go back to normal when you return to the slide.

**Live camera.** Press **V** while presenting to show your camera in a bubble on the slides; press it again to turn it off. The presenter view's *Camera* row (in the *Set up* box: before the first Next, or *More › Set up*) does the same and, while it is on, sets the bubble: **Move** (the next corner), **Size** (S, M or L), round or rounded, **Mirror**, and **Blur background** when the browser and camera offer it themselves. The browser asks for the camera only when you turn it on. With an audience window, the camera runs there and the row says so; a red dot shows it is live, and the status strip above your slide shows *Camera on* with **Stop**. The camera goes off at the end of the talk, when the presenter view closes and when the page closes.
- **On one slide.** The *Camera* layout (or *Insert › Camera (All menus)*) places a camera on the slide like a picture. It is live only while presenting, and only on its slide. The editor, thumbnails, print and exports show a camera icon. The Element tab makes it round or a rounded square. While it is live, the corner camera (**V**) hides, so you are never on screen twice.

**Applause meter.** The *Applause meter* layout asks the room to clap. On that slide the browser asks for the microphone of this computer, and the gauge follows the applause live, with a mark at the loudest moment. Your next click stamps the result (for example *Loudest 87*) and lets the microphone go. Nothing is recorded. With calm or reduced motion the gauge only grows and the stamp comes without a bounce. Thumbnails and print show the number you type in the Element tab.
- **Limits.** The browser asks which window to share each time; that cannot be skipped. Chrome and Edge on a computer work best. Safari and Firefox share a window but without some options (no tab choice in Safari). Phones and tablets cannot share. Sound of the shared window is not shared.
- **Privacy.** Nothing is recorded or kept: the picture only goes to your own windows. Only *Export as video* records what the window shows. Close private tabs and mute notifications before you share.

**Video and sound.** Select a video and click **Replace the video…**, or drop a video file on it. *Insert › Insert a sound or background music… (All menus)* adds a sound.
- **Switches.** **Sound**, **Loop** and **Autoplay**. With Autoplay off the video starts on a click you choose. A sound has the same, and **Hide icon**.
- **Trim.** **Start at** and **End at** play only a part of the video. Drag the two handles on the strip of frames, or type a time such as `1:05.5`; the small preview shows the frame. The arrow keys move a focused handle by a tenth of a second (Shift: one second). The file is not cut: it plays that part everywhere (presenter and audience windows, narrated copies, Record a take, Export as video), and Loop repeats that part. **Play the whole video** removes the trim.
- **On the slide** a video shows a play button over its first picture. Until you choose one, the Demo and Video layouts show an empty frame with a play button and *Your video here*.

**Captions for a video or sound.** Select it, then **Captions…** in the Element tab (or *Insert › More media (All menus)*, or Ctrl+K, *Captions*). Choose a WebVTT (`.vtt`) or SubRip (`.srt`) file. The words are kept inside the file, so they work offline.
- **Show them.** While presenting press **C** or click the **CC** button. On such a slide **C** shows captions instead of the chapter list: use **Shift+C** for the chapters. The presenter and audience windows show the same words at the same moment.
- **Caption place** puts them *below the media* (default when there is room), at the *top* or at the *bottom* of the slide.

**Edit captions…** (Element tab, *Insert › More media (All menus)*, or Ctrl+K) opens a window with one row per caption. Change its words, start and end (`01:02.500`), delete it or play the clip from it. **Add a caption at the play time** adds a row.
- **Checks.** Save checks the times: the end must come after the start, and a caption that starts after the clip ends blocks Save. A caption that overlaps an earlier one or reads faster than 20 characters a second gets a warning that does not block.
- **Replacing a clip** with captions asks whether to keep, replace or remove them.

**Pictures and media…** (File menu or the All slides tab) lists every picture, video and sound with its size, biggest first, and the slides that use it.
- **Merge duplicates**, **Remove unused** and **Replace everywhere…** are each one undo step.
- **Missing files.** A file that slides name but is missing gets a red row. **Relink…** picks a file for all of them.
- **Make smaller…** saves PNG, JPEG and WebP pictures over 300 KB smaller. Pick the largest width (1920, 2560 or keep), the quality and the format (WebP, or JPEG; a picture with see-through parts stays PNG). It shows each picture before and after and the total saving. SVG, animated GIF, video and sound are never touched.

**Small files.** A picture you insert, paste, drop, use as a background or Replace is saved small at once: at most 2560 px on its long side, 3840 px for a background or a picture as wide as the slide (never enlarged; a screenshot is only made smaller when it is over twice that, and then by a half or a third, so its text stays sharp), as WebP (or AVIF when your browser can write it and that is smaller), or as PNG when it has see-through parts or few colours (a logo, a screenshot), unless a lossless WebP is smaller. A GIF stays as it is, an SVG only loses its comments and editor leftovers, and the original stays when the new file would not be smaller. A photo with wide colours (Display P3, from a phone) keeps them, or stays as it is. A big picture takes a moment: a message says *Making the picture smaller…*. The description and credit are kept. Everything happens in your browser, offline. *File › Make this file smaller… (All menus)* does the same for the pictures already in the file: one window says the file's size when saved and what it is made of (fonts, style sheet and program, the editor with its layouts and icons (a copy for the audience leaves these out), interface texts, pictures, video and sound, slides and the rest), lists the fonts with their sizes (the ones this theme uses marked), with the switch *Copies for others keep only this theme and its fonts*, lists each picture with its size before and after, the files no slide uses (they are dropped), and video and sound (not changed), with the total. **Make smaller** applies all of it as one undo step; when nothing can get smaller the window only has **Done**.

**Fonts of other themes.** *Make this file smaller* also offers **Remove the fonts of themes I do not use**, with the file size before and after; one Undo brings them back.

**Reusable blocks.** Select an element (or group) and choose **Make reusable** (Element tab or *Arrange › Reusable block (All menus)*). *Insert › Blocks › Insert a reusable block… (All menus)* (the menu row says *Reusable block…*) puts a use of it on any slide. *Arrange › Reusable block › Reusable blocks…* (also the button in the All slides tab) manages them. Ctrl+K names the menu path of a row the Simple menus hide.
- **Shared and own.** Each use keeps its own position, glide name, click effect and how it appears. The rest is shared.
- **Update.** Change one use and click **Update all** (one undo step), or **Edit master…**. **Detach** makes a use independent.
- The Element tab shows *Reusable: name (3 uses)*.

## 10. Charts and data

**Charts.** *Insert › Insert a chart* (under Tables and charts) adds a bar or line chart.
- **Negative numbers.** Bar and line charts draw them below a zero line. A pie, ring, funnel or waffle cannot show them, so they are left out and *Check my slides* names them.
- **Axis up to.** The Element tab's *Axis up to* field (`data-max`) sets where the value axis ends, such as 20 for marks out of 20. Empty: the highest row decides.
- **Labels.** Chart labels wrap onto two lines, shrink together down to a floor and end with an ellipsis if still too long (hover for the whole label). For many or long categories choose **Horizontal bars** under *Chart › Type*. The Element tab says when labels are tight.

**Chart look.** Bar and line charts draw dashed gridlines with round numbers at the left edge (left out when a number would meet the first bar). A line has a soft field under it. While presenting, the part under the mouse stays and the others step back, and a small tip names it ("Q4: 92%"). Donut slices and line points do the same.

**Chart motion.** Bar charts, benchmarks, stacked bars and the waterfall move the same way. The grid comes first, then the bars grow 40 ms apart and settle with a hair of overshoot. Each number rides the end of its bar and counts up. With *Calm motion* or reduced motion the chart is there at once, numbers final.

**Charts with several series.** Give the chart's table a header row (`<thead><tr><th></th><th>Ours</th><th>Rival A</th></tr></thead>`) and one column of numbers per series. In the editor set *Series* in the Element tab (the grid has *Add a series*).
- **Kinds.** *Bars* (grouped), *Stacked bars* (totals on top), *Horizontal bars* (one row per test, a bar per product), *Line* (each line draws in one after another and is named at its end, or a legend when the names do not fit) and *Area*.
- **Stand out.** A series whose header has class `is-highlight` (or *Series that stands out*) takes the accent colour and the others step back.
- **Benchmarks.** *Value labels* (`data-labels="all|last|none"`), a *Target line* (`data-target`, `data-target-label`) and *Show the difference to* (`data-compare`). The last adds "+12% vs Rival A", or "+10 pts" for percents, on the bar of the series that stands out. *Better when the number is* Lower (`data-better="lower"`) makes a drop the good news.
- **Colours.** Up to 8 series get their own colours (on a colour slide the slide's ink in four strengths). A crowded chart leaves out value labels under 14 px and the Element tab says so.
- **One series per click.** *Each click adds a series* (`data-reveal-series`) shows one series per Next press.
- **Story highlight.** Write a click and a takeaway after a series name in the Rows field: `| Ours [Ahead on all four tests @1] | Rival A`. On click 1 that series comes forward. The others keep their own colour at a quarter of its strength, and the takeaway stands at its largest bar. A later focus replaces it. In the file: `data-focus-step` and `data-takeaway` on the header cell. The *Benchmark* layout shows it.
- The table stays in the page for screen readers. Layouts: *Benchmark*, *Trends*, *Stacked*.

**Stacked bars with sections.** Every value column is a section. Each section takes its colour from the theme (on a colour slide, from the slide's ink).
- **Section colours.** In the Element tab's *Section colours* row, press a section's swatch to choose another theme colour or your own. It is written as `data-colour` on the section's header cell, and the grid shows it as a chip above its column. The number on a section is black or white, whichever reads.
- **Kinds.** *Stacked bars*, *100% stacked bars* (`data-stack="percent"`: shares, axis 0 to 100%) and *Horizontal stacked bars* (`data-chart="hstacked"`: one row per product, the total at the end).
- **Thin sections.** A section too thin for its number gets it beside the bar (above it in rows) with a short leader.
- **Gaps and totals.** *Gap between sections* (`data-stack-gap`) draws clean separators and rounds only the end of the bar. *Show the total of each bar* is `data-totals="show|none"`.
- **Negative numbers** are left out of a 100% stacked bar and show as "negative: not shown"; *Check my slides* lists them.
- With *Each click adds a series* every click adds the next section to all bars and the totals follow. Layouts: *Stacked*, *Performance breakdown*, *Score breakdown*.

**Story charts and callouts.** *Each click shows the next column (story)* (`data-story`) turns the value columns into states. Click 0 shows the first column. Each click morphs every bar, point and number to the next one, and the column's name (the year, say) stands big behind the chart.
- **Sort by value.** For horizontal bars, `data-sort="value"` makes the rows change places as they overtake each other. The layout *Race over the years* is a ready example.
- **Back** goes to the previous state. With reduced motion the state simply changes.
- **Callouts.** A callout points at a bar or point with a pill and a thin line. In the chart grid select a number cell (or right-click it), type the note and the click it comes with (empty: with its column). In the table it is `data-note="v2 launch"` and `data-note-step="2"` on the cell.
- Screen readers hear the new state and the notes, and the reading view lists them.

**Line chart story steps.** A *Line that draws itself* can tell its story one click at a time. In the Element tab, *Effect › Story steps*, add a row per click and pick *From* and *To* among the chart's months (or only *From* for one point).
- **On that click** the chart zooms to that range, dims the rest and shows the value at its end, with the change over the range ("94 (+62%)"). *Whole chart* zooms back out.
- **Focus number.** A number on the slide with `data-focus-number` (a count-up) counts to the value in focus.
- **In the file** each step is an empty click item: `<span class="fx-line-focus" data-reveal-step="1" data-chart-focus="Mar-Jun"></span>` (`data-focus-text` gives your own words).
- Back, thumbnails and less motion show each step at once. Layout: *Line that draws itself*, then add the steps.

**Numbers that count up.** *Insert › Blocks › Insert numbers that count up (All menus)* adds cards with rolling numbers. Select one to set the number it counts to, where it starts, the counting time, the **Thousands separator** and the way it counts. A big number shrinks to fit its card.

Type over a big counted number on the slide: select it and type, double-click it, or press **Ctrl+A** on it (*87%*: the % is kept; Enter or a click elsewhere applies it). Words such as *1 in 3* need **Stop counting (plain text)**. Press Enter on a selected counting number and the **Counts up to** field in the Element tab has the cursor, with a line *Shown as 98.5%* under it that follows what you type (a unit such as % is kept). Press **Enter** to apply. **Duplicate**, **Delete**, **Move up** and **Move down** on the text of a point, a number card or a card act on the whole point or card, not on the text inside it.

**Layout tip.** After **+ New slide** with a layout that has repeated items (points, cards, numbers), a small chip at the top of the slide says what works there: **Enter** adds a point, **Ctrl+D** adds a card or number, drag to reorder, click a number to change it. It shows once for each layout, goes away by itself or with its ×, and is never part of a saved copy.
- **Type on the slide.** Double-click the number to type a new one right there. Enter (or a click elsewhere) keeps it, Esc leaves it as it was. The "%" or unit beside it is never typed over. The prices of the *Plans* layout work the same way: the currency is the number's unit, so "490 €" typed over a price never removes *per month*.
- **Words with the number.** "1,2 Md €" keeps 1,2 as the number and puts " Md €" in the text after it. A "%" or "€" alone stays with the number.
- **Per language.** Numbers are written the way the language on show writes them: "1.234,5", "€ 1.234,50" and "38,4%" in Dutch; "1 234,5", "1 245 300 €" and "38,4 %" in French (French groups thousands from four digits: "1 200"); "1,234.5", "€1,234.50" and "38.4%" in English. The Thousands separator *As the slide language writes it* is the default; any other choice is kept in every language. Chart labels and the rolling odometer follow the same rules, and chart row names can be translated.

**Numbers in your own language.** *All slides › Numbers* picks "1,234.5", "1.234,5" or "1 234,5" for charts and counted numbers. By default the language of the slides decides.

**Chart data grid.** *Edit data…* under a list field of a chart or diagram opens the values as cells next to a small picture of the slide, redrawn as you type. It also opens with a double-click on the field, right-click › Edit data…, or the touch bar's Numbers. It works for a chart's *Rows* field and for the list of a donut, funnel, line, waterfall, bar race or uncertainty chart.

- **Paste** cells from Excel, Google Sheets or CSV text. A paste into a cell fills from there and grows the rows and series. The top-left corner cell (or the Paste button) replaces everything after a question. "1.234,5", "12,5%", "€ 1,200" and "2k" are read as numbers.
- **Full replace and the target line.** A paste that replaces everything removes the chart's target line (the old goal rarely fits new numbers). The status line says so, with a **Keep the target line** button. The example subtitle of the layout becomes example text again, so it is clear it needs new words.
- **Target far off.** When you keep a target line that is ten times your largest number or more, the status line says so ("the target is 12× your largest number") and offers **Drop it**.
- **Numbers a drawing cannot use.** A negative slice of a donut, a negative funnel stage or Sankey flow, and a heatmap level outside 0 to 4 get a note in the status line. In lists of the effects (donut, funnel, line draw, small multiples) a minus is written as the real minus sign (−).
- **Decimal comma.** When a paste has decimal commas and the deck's Numbers setting is automatic, the status line offers **Write numbers as 1.234,5**. That sets Numbers for the whole deck (one undo step with the paste). In a decimal-comma deck the grid shows decimals with a comma.
- **Decisions.** When a paste could mean two things (a header row, decimal commas), a short question appears with the choices. **Switch** turns the answer around.
- **First row.** **Use first row as names** or **Use first row as data** moves the first row between the series names and the numbers.
- **Unit** sets the unit for the whole chart ("%", "k€", "mln"). A unit such as k€ or mln means the numbers are already counted in it, so the axis does not shorten them again.
- **Callouts.** Select a number cell, type the note and the click it comes with.
- **Import CSV…** (or drop a file on the grid) and **Export CSV** use `;` between cells in a decimal-comma deck. **Copy all** puts tab text on the clipboard that pastes straight into Excel.
- **Undo.** **Done** (or Esc, or Ctrl+Enter) leaves the grid as one undo step; Ctrl+Z and Ctrl+Y work inside it too. A cell that is no number gets a red mark and is left out.
- **Keys, as in Excel.** Arrows, **Enter** and **Tab** move. **Enter** after a run of **Tab**s goes to the column where you started, one row down. **Enter** or **↓** in the last row adds a row. **Tab** or **→** right after typing in the last column of a chart adds a series (a chart of one series gets a second). **Ctrl+Home** and **Ctrl+End** go to the first and last cell. **Shift+Space** selects the row, **Ctrl+Space** the column. **Ctrl+−** deletes the row (or the selected series), **Ctrl+Shift+=** inserts an empty one. **Space** on a selected row switches its highlight. **Esc** in a cell first takes back what you typed there; a second **Esc** closes. Screen readers hear each step in the status line, and the keyboard goes back to the *Edit data…* button.
- **Fill down.** **Ctrl+D** copies the top cell of the selection down (with one row selected, the cell above). Two cells in a pattern go on as a series: *Q1, Q2* gives Q3, Q4; *2023, 2024*, *Jan, Feb* and steps like *10, 20* work too. Dragging the small square at the corner of the selection down does the same, with the mouse or a finger. One undo step.
- **Sort.** The sort button in a column header offers *A to Z*, *Z to A*, *Largest first* and *Smallest first*. **Alt+Shift+↑** or **↓** sorts by the column of the cell. Whole rows move, with their label, highlight and callouts; series keep their colours. One undo step, and the status line says it.
- **Sparklines and Total.** A chart with series shows a tiny line of each row's numbers next to the row. **Total** in the toolbar adds a greyed row with the sum of each column. It is only shown in the grid, never saved. **Delete** on a selection says how many cells it cleared.

**Data tables.** *Slide › Links and data › Data tables… (All menus)* (or *All slides › Data tables…*) keeps named tables of numbers in a spreadsheet-like grid. Type; **Tab**, **Enter** and the arrow keys move between cells. Paste cells from Excel or CSV text. Rename or delete tables.
- **Link.** Select a chart, number cards, a single number, a bar race, donut, funnel, poll or line and choose **Use data table** in its Element tab (the table and the column).
- **Update.** When you change the table, every element that uses it is written again on every slide, as one undo step.
- **Offline.** The numbers stay in the slides, so the file works without the editor. **Unlink** keeps them and makes them yours again.
- A row whose number cell is no number (red outline) is left out of linked elements.

**Waterfall chart.** A start, signed changes in green and rose, and a total. One bar and a short explanation per click. The printed total is always the sum of the bars. A written total that differs is shown as the sum, and the Element tab and Check my slides say so.

**Radar chart.** 2 to 3 items on 3 to 8 qualities. Each shape grows from the centre and the highlighted one is accent. Choose in the Element tab whether a click adds the next item. A panel beside the radar holds the legend and the takeaway: on how many qualities the highlighted item is ahead of all others ("Ahead on 4 of 6"), and which.

**Slope chart.** A line per item from its before value to its after value. Rising lines are teal, falling rose, the highlighted one accent. Lines draw in one by one.

**Dumbbell chart.** Two dots per row joined by a bar that stretches from one to the other, sorted by the gap, with the gap written at the end.

**2x2 matrix** (`fx-matrix`). One chip per click flies into its box. In the Element tab write each chip as `text | quadrant`, and add `| 30, 70` to place it by its score in the box (x and y in %).

**Bubble chart** (`fx-bubble-chart`). Items with x, y and size on round axes. The names keep clear of each other, bubbles pop in biggest first, and an optional quadrant line splits the chart. Write each row as `Name: x, y, size`.

**Small multiples.** 4 to 6 mini charts on one scale. A click lights up the same period in all. Write numbers by period (`12, , 26` leaves a blank, `Jan: 12; Mar: 26` keys them by month). While presenting only the lit period's value shows.

**Sankey flow.** Proportional bands from sources through stages to outcomes. A click traces one source. Write a whole path (`Search > Trial > Paying: 30`) to trace real customers. With only flows between two stages the traced shares are estimates and marked ≈.

![A sankey flow with one source traced](layout-sankey.png)

**Decision tree.** Alternatives appear one per click, then the chosen branch opens. The chosen path is lit and ends in an arrow, and a breadcrumb shows it. An outcome can link to a slide with *On a click*.

**What-if slide.** One slider, − and + buttons and preset buttons move several linked measures and a small chart together. The baseline stays in view and **Reset** goes back to it. Each click of the slide sets the next preset, so a clicker can drive it. The audience window follows the slider.
- **Model.** In the Element tab the **Model** field holds one line per statement. The slider comes first (`price = 10..50 step 5 base 20`), then measures worked out from it (`revenue = price * (1000 - 15 * price)`; use + − × ÷ and brackets). Nothing in it is ever run as code.
- **Baseline.** The written numbers on the slide are the baseline. The editor writes them again when the model changes and flags a number you typed that does not match.
- **Measures** lists the numbers shown (`Revenue: revenue`). **Presets** lists the buttons (`Today: 20`).

![A what-if slide](layout-what-if.png)

**Range chart (confidence)** (an uncertainty chart). A dot and an interval bar per row on one scale with a reference line. One line per row: `name | estimate | low | high`. A line starting with `#` begins a group, and each group appears with one click. Negative and decimal numbers work. The Reference field is the dashed line (empty: none). An estimate outside its interval stretches the bar and is flagged.

| Range chart (confidence) | Decision tree |
|---|---|
| ![Range chart (confidence)](layout-uncertainty.png) | ![Decision tree](layout-decision-tree.png) |

**In the reading version.** *File › Share and export… › Save a reading version…* lists the presets of a what-if and every row of an uncertainty chart as tables.

## 11. Timing, talk versions and rehearsals

**Planned time.** Every slide has a planned time. Set it in the Slide tab (*Planned time*) or in *Settings › Talk › Talk length › Time per slide, plans and exports* (type `1:30` or `90`). The presenter view uses the plan for the countdown and pace line.
- **Talk length** at the top sets the length of the whole talk. The total says how far over or under the plan is ("Total 23:55 of 20:00 · 3:55 over"). When the plan is 30 seconds or more off, **Spread over N min** scales the planned times to the talk length (timers of breaks keep theirs); the presenter view then paces you against it.
- **Reset times and talk length** (at the bottom of *Settings › Talk*) undoes your time changes.
- **Timers.** A slide with a break or an exercise countdown plans at least its timer's minutes, so new minutes change the plan at once.
- **In the file.** With the editor open, these times and the talk length go into the file (Save writes them, Ctrl+Z takes them back).

**Talk versions.** One file can hold several routes through the talk, such as a *10-minute version* and a *Workshop*; *All slides* is the whole talk. Make them in *All slides › Talk versions…* (or *Slide › Talk and timing (All menus)*). Tick the slides of each version, drag them into an order of their own and give it a length to see its planned time. Each row names the slide by its own heading, with its chapter and its number in the file under it. **+ New version** copies the version you work in (else all slides), and the editor works in the new one at once: untick what it leaves out.
- **Slide tab.** With versions, *In versions:* shows a pill per version without opening a fold: a pressed pill holds the slide, a press takes it out or puts it in (one undo step, and a short message with the version's new size and time), and **+** opens Talk versions. The pills sit under *Chapter*, at the top of the tab. The slide's *Name* (the part of the address after #) is in *More options*; Ctrl+K › **Slide name (address)…** opens it. With several slides selected, a pill with a dash holds some of them; one press adds them all.
- **Slide list.** Each slide shows a coloured dot per version it is in, under its number (the names are in its tooltip and its screen-reader name; "+2" past three). A dot is a version's colour; a check mark is a choice. The slide's ⋯ or right-click menu has a *Versions* group with a check box per version, the overview and a tablet's slide strip show the same dots.
- **Work in a version.** The top bar's version button, beside the language (**Work in a version…** in *Slide › Talk and timing (All menus)* and Ctrl+K, or the ⋯ menu on a small screen), picks *All slides* or a version, each with its slides and time. On a wide screen the button reads *Version: 5 min*; an eye on it means the left-out slides are hidden. A short message says what you work in now. In a version, the slides it leaves out are dimmed (**Hide left-out slides** hides them; on a phone it is under the version in the ⋯ menu), each slide shows its place in the version as its big number ("–" when left out) with its number in the file small under it ("#7"), the status bar shows its time against its length, and **Present from this slide** (its message names the version, and says when the slide is left out so the play starts at the version's first slide), **Play narrated** and *Ready to present*'s preview present it. A new slide joins the version you work in, and a duplicate joins every version of its original, right after it, in the same undo step. It is a view only: nothing in the file changes, Save keeps it, and the file opens on *All slides*.

![The Slide tab's In versions pills, the version dots in the slide list and the version switcher in the top bar](editor-version-pills.png)

- **Present one** with *Settings › Talk › Talk version*, the version list in the presenter view, or `?route=` and the version's name (`?route=10-minute-version`) after the file's address: **Link for this version** under a version's slides shows it, with **Copy link**. Next, Back, the counter (its tooltip names the version), chapter bar, time plan, presenter lists and print follow it.
- **Switch while presenting.** A file with versions shows a version button in the presenter view's top bar (*All slides* or the version's name). It opens a small menu beside it, clear of the clock and Next (each version its name over its slides and time, a check mark on the one that plays; arrows, Home, End, Enter, Esc; 44 px rows) and works at any time, also after the first Next. The audience window follows. Nothing in the bar moves on Next, Black or Hold. Before the talk starts, a switch to a version that leaves out the current slide goes to the version's first slide. Mid-talk it stays on the slide and a message says *This slide is not in the version*, with **Go to slide 1**. Otherwise a message says *Now presenting* and the version's slides and time.
- **Other places.** A copy for viewing has a *Talk version* tile in *Settings › Quick* (only when the file has versions); the presenter view has the button instead. A preview link with the version after the slide (`#slide-name?route=v-5min`) also plays that version, and starts on its first slide when the slide named is left out. *Settings › Sharing and print* has a *Print which slides* choice, *This version* or *All slides*, for printing from a presented copy (Ctrl+P too); it is not kept.
- **Opening the window.** It opens on the first version. With none yet, a card offers **+ New version**. *Fit my talk* starts at 10 % less than the talk.
- **Left out.** Slides a version leaves out stay in the editor's lists, marked *Not in this version*. A slide marked *Hide slide* is not played in a version either.
- **Ids.** Each version has an id that stays when you rename it, so *Team Update* and *Team-Update* are two versions.
- **Outputs of a version.** Every print, copy and export holds the version you work in, or *All slides* (see *Slides to output* in [Share and export](#15-share-and-export)). Its files end with the version's name (`Talk-5-min-slides.html`, `Talk-5-min-handout.pdf`), and a copy of a version plans with the version's own times.

![The Talk versions window](editor-talk-versions.png)

**Chapters that can be left out.** In the Talk versions window, tick the chapters that *can be left out*. The presenter view's time recovery suggests them when the talk runs late.

**Fit my talk.** In the Talk versions window, *Fit my talk* proposes which of those chapters to leave out so the talk fits your minutes. The window shows the cuts, old total → new total and time to spare, using your rehearsal averages where you have them. Nothing changes until you press **Make this version** or **Update this version** (one undo step).

**Talk time in the status bar.** Once the talk length is set (Check my slides, a new talk, or **Fit my talk…** in *Slide › Talk and timing (All menus)* and Ctrl+K), the editor's status bar shows a chip such as "≈ 14:20 of 15:00", amber with **Fit…** after it when the planned time is over (its tooltip says by how much). Press it to open **Fit my talk**: **Talk length** with **Stretch slide times to N min** sets the talk's length and scales every slide's planned time to fill it, in one undo step; a slider sets the length of a talk version (from half the talk to all of it), and **−5 min**, **−10 min** and **Fit in N min** (your talk length) set it at once; a greyed choice says why, in its tooltip and in a line under the choices (*Already fits in 15 min*, or it would leave out half the talk or more). The window shows the plan as you move: the chapters marked "can be left out" go first, then every slide gets a shorter planned time, with a bar of the talk now and after. **Make the "10 min" version** writes it in one step (Ctrl+Z takes it back; no slide is deleted), then **Show me** opens it in Talk versions. **More options…** opens Talk versions with *Fit my talk* ready. Ctrl+K finds it by everyday words too (*shorter version*, *shorten talk*, *leave out chapters*, *time slot*), and in the AI assistant *Make my talk shorter* opens it and *Make my talk 5 minutes* plans that version, both without an AI model.
**Compare versions.** In the Talk versions window press **Compare…** and pick two versions (*All slides* too). You see each version's slides and time, and how much longer or shorter B is than A. The groups are: in both with the same order, in both with a different order, only in A, only in B. Comparing changes nothing.

**Rehearsals.** Press **Rehearse** (presenter view › More) to record a run: the time per slide and per click. Press it again to stop, or press Next on the last slide: the rehearsal is kept and a small sheet shows its time against the plan and the three slides furthest from the plan (with +/- minutes), with **Use these times as the plan** and the report. A short run (under half of the slides) says so and puts the report first. The first time you open the presenter view it asks whether to record every run. The last 5 runs are kept in this browser.
- **Report.** *Settings › Talk › Rehearsals* (or *Slide › Talk and timing › Rehearsals… (All menus)* in the editor) shows each slide's plan next to the runs as small bars. It shows the time measured, the plan it proposes, and how often *you moved on before a click finished*. Each run shows as a timeline against the plan (ahead, on time or behind), with a bar per slide and a comparison with an earlier run.
- **Colours.** A legend under the timeline says what the colours mean: shorter than planned, within 0:10 of the plan, longer than planned. Point at a block or a bar to read its time and its difference to the plan.
- **Bridge coach.** When a slide's notes have a bridge line (a line that starts with **→**) and you leave the slide before the bridge was due (with clicks left, or more than 5 seconds of its planned time to go), the report lists it under *Bridges you left early*, with the bridge and how early you went on. It stays in this browser, like the runs.
- **Use my average times as the plan** lists the proposed plan (old → new per slide). In the editor it then writes it into the file (Undo takes it back).
- A copy without the presenter view has no Rehearsals section.

**Rehearse a talk version.** While a talk version is presented, a rehearsal is kept for that version: the sheet and *Settings › Talk › Rehearsals* show only its slides, with a thin Run of show bar (the plan solid, the last rehearsal as a dashed ghost; *Settings › Talk › Talk version* shows one per version). **Use as the times of …** gives the version its own times (in the editor: in the file, one Undo step); all slides keep their plan, and the pace, countdown and cue sheet of the version follow.

**Hear what you said.** Tick **Record my voice while I rehearse** (*Settings › Talk › Rehearsals*, or **Record voice** in the presenter More list). The next rehearsal also records your voice, with a mark at every slide and click. The browser asks for the microphone only then.
- **While it records** the *Rehearsing* state in the presenter view's time card shows **REC 0:12**. Its **Stop** ends the rehearsal. The Voice dot swells with your voice.
- **Play back.** In the Rehearsals report a press on a slide card, a run's bar or a click time plays what you said there. The report ends with a list of recordings to play or delete.
- **Where it stays.** Recordings stay in this browser. In the editor, **Keep in the file** stores one in the presentation like a narration. The file grows and anyone who has it can hear it. Audience and review copies never carry it.

**Presenter Coach.** Tick **Coach me while I rehearse** (*Settings › Talk › Rehearsals*, or **Coach me** in the presenter More list). The next rehearsal listens to you in the language of the slides. Chrome or Edge (139 or later) recognises the speech on this computer. Nothing leaves it, and the words are not kept: only the counts.
- **Report.** Per run and per slide: words a minute against a calm pace (120 to 160), filler words (such as *eh*, *dus*, *euh*, *du coup*, *um*, *you know*), slides where you read the text aloud, long pauses (5 s or more) and slides with no speech.
- **Pace hint.** Tick **Show a pace hint in the presenter view** for a small *Slow down a little* or *A little faster* note in the *Coach listening* state of the time card.
- **Language missing.** When the language is not on the computer yet, the message offers a download.

**Realized times.** The presenter view measures real times, so rehearse with **P** first. They live only in that window: export them before you close it. *Settings › Talk › Talk length › Time per slide, plans and exports* has **Export realized times** (Excel CSV or JSON). **Plan from** › *This talk*, an average of your rehearsals or one rehearsal, then **Use as the plan**, makes those times the plan.

**A good routine.**

1. Rehearse with the presenter view.
2. In *Settings › Talk › Talk length › Time per slide, plans and exports*, pick a run under **Plan from** and click **Use as the plan**.
3. Pick a theme for the room.
4. Click **Save a copy with these settings** (*Settings › Sharing and print › Presentation file*) and present from that copy.

**Speakers.** The Slide tab's **Speaker of this chapter…** gives a chapter (slides in a row with the same chapter title) to a speaker. A chapter without a name stays with the speaker before it. A name on a later slide of a chapter starts a handover there. **Role of this speaker** feeds the broadcast overlay. The presenter view, the cue sheet and the rehearsal report list the speakers.

## 12. Narration and lessons

**Record a narration.** *Slide › Talk and timing › Narration of this slide…* (or Ctrl+K, *Narration*) records your voice for the slide on screen. The browser asks for the microphone only when you press **Record**.
- **Recording.** A 3-2-1 count-in, a live level meter and a live waveform help. Press **Next click** (or the Right arrow) at the moment each click step should appear. **Stop** ends it.
- **The take** shows as a waveform you can play, click to seek, re-record or delete. **Play**, **Delete narration** and **Use an audio file…** (WAV, MP3, M4A, OGG or WebM) are in the same window.
- **Captions.** **Add captions file…** shows words from a `.vtt` or `.srt` file while it plays.
- **Clips.** *The slide's own video or sound* chooses whether the voice waits while a clip plays or the clip plays at full volume.
- Each change is one undo step. The sound is kept in the file and shows in *Pictures and media…*. Tip: Check my slides lists slides without narration, once at least one has it.

**Spoken narration (no recording).** The Narration window's *Spoken by the computer* part lets the browser's voice speak the words instead of your recording.
- **Words.** **Make narration from notes** fills in the slide's speaker notes; it is the first button, and the main one while the box is empty on a slide with notes. Delete, Remove captions and Remove spoken words show only when there is something to remove. **Make it for all slides** does this for every slide with notes and no narration yet (one undo step).
- **Clicks.** A note line with a click step starts with `@2` and shows click 2 when that sentence begins. Without marks the clicks are spread over the sentences.
- **Voice.** Pick a **Voice** (each one says *on this device* or *online*), press **Test**, then **Keep these words**. Play narrated and the narrated copy say the words sentence by sentence, with each sentence as the caption and in the Transcript.
- **Limits.** The browser cannot record its own voice to a file, so only the words and the voice name are kept (`data-narration-tts`, `data-narration-voice`). Each viewer hears a voice of their own browser. When the chosen voice is missing, the best voice of the slides' language on that device speaks instead. A recorded narration on the same slide wins.

**Narration in every language.** When the slides have more languages, the Narration window starts with **Narration in**. Pick a language and record a take, add captions or keep spoken words for that language.
- **Translate the script** puts the original's spoken words (or its notes) in that language into the words box, translated on this computer. The first time the browser downloads the language pair. Check them, then press **Keep these words**.
- **Viewers.** A viewer who picks Dutch hears the Dutch narration, with Dutch captions and transcript. A slide without narration in that language plays the original's, with a short note.
- **Copies.** The same goes for *Save one language*, *Play narrated*, *Play from here* and *Export as video* in the language the editor shows (the video window says which). A copy in one language leaves out the other languages' recordings.

**Play narrated.** *File › Play narrated (All menus)* (opens a new tab), the **Play narrated** button in the presenter view, or *Settings › Talk › Narrated and booth play › Narrated presenting › Play narrated*. It plays each slide's narration, shows its click steps at the recorded times and moves on when the narration ends. A slide without narration waits for its planned time, or 5 seconds. Clips go quiet while the voice speaks.
- **Keys.** **Space** (or the play / pause button on the controls bar) pauses and resumes, **Esc** stops, **C** hides the captions. **Next** and **Back** still work and start that slide's narration again.

**Narrated lesson.** *File › Share and export… › Narrated lesson* (Ctrl+K: *Save a narrated lesson…*) makes `<name>-narrated.html`, a narrated copy. It is the first card under **More formats…**; until a slide has a narration its button is **Record a narration…**. *Narration of this slide…* is in *Slide › Talk and timing*, also in the Simple menus. The copy plays by itself with your voice, quizzes and a transcript. It has no editor, no presenter view and no speaker notes. It opens with a **Start** button (browsers need a click before they play sound), then plays through the talk. The Start screen says how long it takes, how many slides and quizzes it has.
On a phone held upright, the line being spoken shows in large type under the slide, with the word being said underlined and the two lines before it fading above. Tap a line to play from there. **CC** turns it off with the captions.
- **Player.** A mouse move or a tap shows the controls bar: play / pause, the slide bar with its chapters, **CC** for the captions and the speed (**1×**, **1.25×**, **1.5×**).
- **Stopped.** **Esc** stops the narration; **Space** or **▶** plays it again from the slide on screen.

![The Start screen of a narrated copy](narrated-start.png)

**Lessons.** A quiz slide in a narrated copy waits for the viewer. Next does not work and the narration does not go on until an answer is chosen. Choose with a click, a tap, Enter or Space on a focused answer, or the key 1 to 9. Then the right answer shows, with feedback and a **Continue** button.
- **Feedback.** Write it in the editor: select an answer, then *Element › Quiz in a narrated copy › Feedback when this answer is chosen*. In another language add `data-feedback-nl="…"` (the language's code) on the answer; a wrong choice is marked **Your answer** (**Yours** on a phone's narrow card).
- **Progress.** The copy keeps the slides seen and answers in the viewer's browser. The next visit offers **Continue where you left off** (with a small picture of that slide) or **Start over**. A bar shows the progress.
- **Skip.** A viewer without a mouse can press Next twice within 4 seconds to skip a question. After the first press, the note under the slide says how. Skipped questions are written down.
- **Feedback place.** The feedback sits just under the answers when it fits, so the answers stay in view. On a phone the bar shows a short count (3/26) and a ↺ button to start over.
- Confetti and other celebrations play only after the right answer.
- **Phone.** On a phone held upright, the answers of a quiz also show as big buttons under the slide.
- **End.** At the end of a lesson a card shows the answers right and the slides seen, with **Look at my wrong answers again** and **Start over**.

**Transcript.** The **Transcript** button (or **T**) lists every narration caption slide by slide (each slide by its own heading, its chapter small after it), with a search box that marks the words found. A click on a line goes to that slide, shows the clicks that were showing at that moment and plays the narration from there. On a phone the transcript fills the screen.
- **No captions.** A slide with narration but no captions shows its speaker notes as transcript. *Save a narrated lesson* asks first whether to keep those notes, and shows the notes that would go in. Lines with a key for the presenter (*Press → to start…*) stay out.

![The transcript of a narrated lesson](narrated-transcript.png)

**Branching lessons.** An answer can send the learner to a short slide of extra help. Select the answer, then *Element › Quiz in a narrated copy › After this answer, show* and pick the slide.
- **Hide it from the normal run.** Make that slide a backup slide, or hide it (*Hide slide*). It shows after **Continue**, then the lesson goes on after the quiz.
- **Several slides.** Put them together as backup slides. On the last one set the Slide tab's *When this extra-help slide is done* (back after the quiz, or at a slide you choose). Extra help must go back to a slide after its quiz.
- The progress bar says *Extra help*.

## 13. Languages

**Add a language.** The language switcher in the top bar (next to Find) shows the slides in another language. Choose **Add a language…**, then type over the greyed texts on the canvas. A greyed text shows the original until translated. *Slide › Languages › Add a language of the slides… (All menus)* does the same.
- **Switch.** *View › More views › Show the next language of the slides (All menus)* cycles through them.
- **The Translations window.** The bar holds the language cards, *Show*, *Next to do* and **Translate everything**; **More** holds *Add a language*, *Remove this language*, the glossary and the CSV or XLIFF export and import. A mouse sees *Copy original* and *Translate* on the row it is on and on rows still to do.
- **Safe.** Typing in another language never changes the original. Translations are saved in the same file on the text they belong to, so duplicating, moving or editing a slide keeps them.
- **Pick it by name.** The window lists the languages by name (*Nederlands (nl)*). **Other (type its code)…** takes any other code, or a name in English, in the language of the slides or of your browser (*Frans*, *Néerlandais*).
- **Spelling and money.** The canvas spells and hyphenates in each language. Money in charts is written its way (*€12,480.50*, *€ 12.480,50*, *12 480,50 €*).

**Language of the slides.** The language switcher's **Language of the slides…** sets the language the slides are written in: Nederlands, Français, English, or another code or name. It decides how numbers are written and where long words break (one undo step). A language that is already a translation is refused: remove it under *Translations…* first.

**Translations window.** *Slide › Languages › Translations… (All menus)* is a table of every text, original beside translation, with a progress bar per language. It also takes speaker notes, slide titles and picture descriptions. The same words used more than once (the presentation title, a slide title and its heading) show once, marked *3×*: their translation goes to all of them.
- **Rows.** A short text takes one line; the colour of the left edge says its state (to do, done, to check). A translation that is the original's words unchanged is marked **Same as original**, and the progress line counts them (*3 same as the original*), so copies are checked.
- **Buttons.** **Copy original** on each row (faint until you point at the row), **Copy original into every empty text**, **Export CSV**, **Export XLIFF** and **Import CSV or XLIFF…** (one undo step).
- **Import rules.** A file for a language the presentation does not have is refused. Links and formatting are kept. Pictures and scripts are dropped.
- **What is left.** The **Show** list picks the rows: *To do* (not translated yet), *To check* (translated by machine, not read yet), *Look at* (machine translations that seem off), *Changed* (the original was edited after it was translated) or *Not finished* (all three). A part without words (a letter such as A, a number, a symbol) counts as done. Each slide heading counts them.
- **Formatting.** A translation with bold, a key, a highlight or a link shows it as two faint brackets ⟨ ⟩ around lightly marked words, as on the slide; the tooltip of a bracket names the formatting. Type around them; the brackets stay as they are. Formatting with no words inside shows no brackets.
- **Checking.** Read a row, change it if needed, then press **Checked**, or **Ctrl+Enter** in the text (it goes on to the next row). **Alt+↓** and **Alt+↑** move between rows. **Check all** on a slide heading checks the whole slide. A machine translation not checked yet has a faint dotted line under it on the slide (in the editor only).
- **Preview.** **Preview** on a slide heading shows the slide in the language you translate into. **Open this slide in …** closes the window and shows it on the canvas.
- **Next to do.** In the Translations window, **Next to do** (or Alt+Down) jumps to the next text still to translate and puts the cursor in its field. A mark that differs from the original's shows *Marks differ*.
- **Translate everything.** With the browser's own translator (Chrome or Edge), or the local model when it is chosen, this button translates every text to do or changed, on this computer, and marks them *To check*. The note beside it says how many texts are left, about how long they take (about a second a text with the local model) and which languages (*English → French*). Each text shows in its row as soon as it is done, so you can read or change it while the rest goes on, and the language card counts the texts *to check*. With the local model chosen but its files not picked yet, **Set up…** opens *AI › On-device AI… (All menus)* instead. Back from it, the keyboard is on **Translate everything** (or on **Set up…** while the files are still missing), and *Translate the whole deck* names the model by its own name once it is read from the file, never by the file name. **Stop** keeps what is done; press again to go on. A text that fails is marked and the rest goes on. **Ctrl+Z** takes the whole run back; when you changed something during the run, the end line says how many undo steps it became: the first **Ctrl+Z** takes back the last texts of the run, the next one your own change. **Translate** on a row does one text.
- **Translation check.** After a run, a machine translation that seems off is marked *Look at this one*, with the reason: the same words as the original, still in the original language, a code such as *t0*, or far shorter or longer than the original. **Show** then lists those first. **Keep** (or **Ctrl+Enter**) marks one as checked; **Try again** (or **Ctrl+Shift+Enter**) translates it again. **Edit** puts the keyboard in its text, and **Use the original** keeps the original words (a name, a word that stays) as checked. The check reads German, Spanish and Italian as well as English, Dutch and French, so a good German translation is never taken for English; for another language it does not say *still in the original language*. One or two words that stay the same (*Live demo*, *Q&A*) are not marked. When **Try again** gets the same words back, the status line says so and nothing changes (no undo step). The language card, the note and the end line count a text used in several places (*2×*) once, as **Show** lists it.
- **Glossary.** **Glossary…** lists words the translator must follow, kept in the file (one undo step): a word alone on a line (a name, a product: *PowerPoint*) is never translated; a line like `slide = dia` always gives that word. It is put in as written: check the words around it (*de* or *het*, *le* or *la*). For Dutch and French, choose how the audience is addressed (*je* or *u*, *tu* or *vous*): the browser's translator mixes them, and the rows that use the other form are marked. The glossary stays out of copies without the editor.
- **No translation needed.** The progress bar and *Check my slides* skip product names (PowerPoint, Keynote), keys (Ctrl+S), short codes (EN, CC) and texts with their own `lang` (a sentence shown in another language on purpose). The shipped demo checks clean in Dutch and French.

![The Translations window](translations-window.png)

**Translate the whole deck (built-in AI).** *Slide › Languages › Translate the whole deck… (All menus)* (or **Ctrl+K**, *translate*). It translates every text, slide title, speaker note and picture description into Dutch, French or English with the browser's own translator (or the local model, when it is chosen and set up), on this computer. It works slide by slide with a progress bar; **Stop** changes nothing. A part the translator fails on stays as it is: the rest is kept, and the message says how many parts were not translated.
- **Result.** It is stored as a language of the deck, like a translation you type. Check it in *Translations…*. **Ctrl+Z** takes it all back in one step. **Show** switches the canvas to the new language.
- **Your work.** *Keep translations that are already there* leaves your own work alone.
- **Left out.** Numbers that count up, code, drawings, chart rows, and texts without words.
- **Quality.** Each text goes whole, with its bold, links and highlighted words, so a highlighted word is translated inside its sentence. Web and e-mail addresses, file names, keys (*Ctrl+S*, *press E*), codes and the glossary's words stay as they are. The first letter keeps the case of the original. French gets its spaces before `? ! :` and its apostrophes.
- **Formatting.** When the translator loses the formatting, the text gets the words alone (*Translations…* marks it *Formatting lost*).
- **To check.** Every text it writes is marked *To check* in *Translations…* until you check it. *Keep translations that are already there* still translates texts whose original changed since.
- **Wrong language.** When the pasted text or the slides look like another language than the one set, both windows say so and offer **Language of the slides…**. The translation then starts from the language found.
- Which browsers and computers it runs on: [AI on this computer](#ai-on-this-computer).

**Present in another language.** Add `?lang=nl` to the address, or pick it in *Settings › Talk › Language of the slides*. The interface stays in English. The few words an effect draws on a slide (a what-if's *Baseline* and *Reset*, a chart's *vs*, a wheel's *New round*) follow the language of the slides, and a screen reader hears slide titles and notes in their own language inside the English interface. The presenter view and audience window follow each other. A text without a translation stays in the original. A language the file does not have shows the original, with a short message.
- **Exports.** The reading version, the PDF and the pictures use the language shown in the editor.
- **Narration** follows the language too. Record a take, add captions or keep spoken words per language in *Slide › Talk and timing › Narration of this slide… (All menus)* (**Narration in**). A slide without narration in that language plays the original's.
- **Two languages at once.** For a second screen in another language, use *More › Connect… › More windows › Second audience window*.

**The interface is English.** Whatever language the slides are shown in, the controls bar, the settings panel, the key list, quiz and lesson boxes, the review bar, the reading view, My notes, the presenter view, the extra windows, messages and the editor are in English, and a screen reader speaks them with an English voice. *Language of the slides* chooses only the slides (their texts, titles, notes, narration, and how numbers and dates on them are written). Copies you save keep English interface words; the slide texts in them stay in the copy's slide language.

**Save one language.** *File › Share and export… › Save one language…* writes a copy with just that language. When the language is not finished, the window says how many texts stay in the original and offers *Translate first…*. The *In one language* card of *File › Share and export…* does the same, view only or editable. The two get different names: `talk-nl.html` (editable) and `talk-nl-view.html` (view only).
- **Tab title.** The browser tab title follows too: the **Presentation title** row of *Translations…*, else the translated first heading.
- **Untranslated text** is marked with its original language, so a screen reader does not read it in the new one. The interface (controls, toasts, lesson and narration boxes) says it is English.

**Letters the fonts cover.** Every theme font holds the letters of English, Dutch, French, German, Spanish, Italian and the other Western European languages. They also hold « » ’ – — € and the narrow space French puts before ? and !.
- **Central European letters** (Polish, Czech, Turkish, Romanian, ...) are in the default themes' fonts (Dark, Light, High contrast). In the other themes those letters, and a capital Ÿ, come from your system font, so they look slightly different.
- **Other scripts.** Greek, Cyrillic and other scripts always use the system font.
- **Italic.** Only the Editorial and Boardroom serif fonts (Fraunces, Newsreader) have a true italic. In other themes italic words are slanted by the browser.

## 14. Review and comments

**Comments.** *Edit › Add a comment to the selected element (All menus)* keeps a private comment on an element. Review comments from others arrive in the same field. Each comment shows as an avatar pin on the slide. The **Comments** tab lists them as threads (this slide or all), with Reply, Resolve and Reopen. A click shows the element with a pulse.

**Copy for review.** *File › Share and export… › Save a copy for review…* (or the *Get feedback* card of *File › Share and export…*) makes `<name>-review.html`. It is for someone who should read the talk and comment on it.
- **What it holds.** It opens as the slides are presented, with a small bar: **Comments** and **Download my comments**. It has no editor, no presenter view, no speaker notes and no data tables. Kept drawings stay out unless you choose **With drawings**.
- **Commenting.** The reviewer types a name once, then writes a short comment on a slide. A click on the slide pins it to the line or picture there (a click on one word pins it to its heading or paragraph). The pin sits where the reviewer clicked, inside that element (it moves with the element), and a dashed frame shows the element while the comment is written. A comment placed with the keyboard sits at the element's top right corner. The comment window sits beside the slide when there is room, else under it. On a phone lying down it is a sheet on the right, as high as the screen under the bar, with the slide at the left edge; the tip on how to comment goes by itself after a few seconds there. Its fields use 16 px type, so a phone does not zoom in when you tap them.
- **Without a mouse.** **Pick an element** makes the parts of the slide Tab stops. Tab or arrow keys move, **Enter** pins the comment, **Esc** stops.
- **Send back.** **Download my comments** saves a small `.json` file to send back. It is greyed until there is a comment (its tooltip says *Add a comment first*); then the Comments window says to press it and send the file to the author. The **Comments** button counts what is *not sent yet* until that download.
- **Line breaks and Delete.** Line breaks in a comment are kept. **Delete** shows a message with **Undo**.
- **Two reviewers on one computer.** Each comment keeps the name it was written under. The second reviewer chooses **Change name**. The file signs each comment with its own reviewer.
- **Your own file.** Saving the copy also gives your own file the ids the comments use. When your file has unsaved changes, a message asks you to **Save this file** too.

**Import review comments.** *File › Import › Import review comments… (All menus)* reads that file. Each comment becomes a comment on the slide (the *Comment* field of the Element tab), marked with the reviewer's name, on the element it was pinned to.
- **Stable ids.** The element is found by an id (`data-rid`) that the review copy gives every text and picture. Moved, copied or reworded elements still match.
- **Gone.** A comment whose element is gone becomes a note on the slide's first element, marked *could not place*.
- **Renamed or deleted slide.** A comment is never dropped. It goes on the slide that still holds its element, else on the slide with the same chapter title, else on the first slide, marked *could not place: its slide is gone*.
- The import is one undo step. Importing the same file again adds nothing twice.

**Add slides from another file.** *File › Import › Add slides from another presentation file (.html)… (All menus)* copies slides from a colleague's file into yours.

**Slides from PowerPoint or Word.** *File › Import › Slides from a PowerPoint or Word file (.pptx, .docx)… (All menus)* turns a deck or a document into slides. You can also drop the file on the slide.
- **What comes in.** Titles, points with their level, one picture per slide with its alt text, and speaker notes. PowerPoint keeps its slide order; title and section slides become a title slide and chapter dividers.
- **Word.** The Title style makes the title slide. Heading 1 makes chapters and Heading 2 makes slides (with only one heading level, each heading is a slide). Lists become points; long paragraphs go to the speaker notes. A document without headings is cut at empty lines and every six paragraphs; each part takes its first sentence as its title.
- **Tables.** A table (Word or PowerPoint) becomes a slide with the **Table** layout and its header row; more than 10 rows go on over more slides. A table of numbers also becomes a data table (*All slides › Data tables…*), ready for a chart.
- **Choose.** A window lists every slide with a tick box. Slides hidden in PowerPoint start unticked. **Include the speaker notes** and **Include the pictures** are on. **Import** adds the slides after the selected one, as one undo step. The window says how many empty slides it leaves out and which slides it splits because they hold too much.
- **Limits.** Animations, charts, shapes and the look of the file stay behind. So do EMF and WMF pictures. A big picture offers **Make smaller**.
- **Old or locked files.** A `.ppt` or `.doc` file, or a file with a password, gets a message. Save it as `.pptx` or `.docx` without a password first.
- **Private.** The file is read in this browser; nothing is sent anywhere.

**Open a shared copy for editing.** *File › Import › Open a shared copy for editing… (All menus)* opens a copy made without the editor here, with every font, icon and tool. Its slides replace the slides of this file and its theme is used (one undo step). *Save as* (**Ctrl+Shift+S**) then keeps it as a file of its own.

## 15. Share and export

**Share and export.** *File › Share and export…* is the place to start. It opens with three cards: *Send to the audience* (slides only unless you choose otherwise), *Print or PDF* and *Get feedback*. **More formats…** under them (one click, or Enter) shows every other card (*Narrated lesson* first, then *Present elsewhere*, *Pictures and PowerPoint*, *Video*, *Reading version*, *Hand over*, *In one language*), and it stays open until you close the editor. Ctrl+K finds all of them: typing *carousel*, *show pack* or *narrated* lists *Share and export…*. Each card says what the file holds and what stays private (a long list shows three, then **+N more**). A card's button says **Save** when it writes the file at once, and **Choose and save…** when a second window asks which slides and how. A copy for the audience or for review leaves out the planned time of each slide and your pointer and spotlight settings. Your own file does not change, except for *Get feedback*: it marks your texts so each comment finds its place, so save afterwards. After a copy for viewing is saved, the message offers **Preview as the audience**: it opens that copy in a new tab. A card you made before in this session says what was made (**Last made at 14:32: Slides only**) with **Make it again**, which makes the choice the card shows now; when that is another choice, the button names it (*Make it again as: Slides only*). If the browser will not open its save window, the copy goes to your Downloads folder and the message says so. A card that cannot be made yet sits small at the end of More formats…, under *Not ready yet*, with a button to what it needs (**Add a language…**); *Narrated lesson* stays a full card whose button is **Record a narration…** until a slide has one. *Get feedback*'s button is **Save review copy**. **Check the slides first…** is greyed (not gone) while *For presenters: with notes* is chosen. A card made before shows *Last made at 14:32 · 3.4 MB* (the size of a file the browser downloaded).
- **YouTube thumbnail.** *Pictures and PowerPoint › YouTube thumbnail* (or Ctrl+K: *YouTube thumbnail…*) shows three proposals from your title slide: the photo right, the photo left, or the slide blurred behind the words. Change the words (a few large ones stay readable), choose your photo, pick a proposal and **Save the thumbnail**. You get a 3840 × 2160 JPEG under 2 MB. The photo stays on this computer.
- **Slides to output.** When the file has talk versions, a bar at the top of *Share and export* says which slides every card writes: a pill for *All slides* and one per version (each with its slides and time), and *Include the backup slides* (on for All slides, off for a version). A slide marked *Skip this slide* stays out of the pictures, the carousel and the PowerPoint file, as it stays out of print. When backup or hidden slides make a difference, a line says what each file holds ("5 min: each file holds 9 slides, 5:30."). It starts on the version you work in in the editor, else All slides. *Check the slides first…* on the audience card shows every slide that will be in the file, and lets you choose a version there. Each card's file, its *What leaves with this copy* and every window a card opens (pictures, carousel, PowerPoint, reading version, show pack, cue sheet, video, take) use it. Without versions there is no bar, unless backup slides are still left out (you deleted the version you had chosen): then the bar stays, so you can include them.
- **Print with versions.** Print or save as PDF (Ctrl+P), a handout and writing lines from the File menu first ask *This version* or *All slides*, set to the version you work in; Enter prints. Without versions they print at once, as before. The PDF's name ends with the version's name.
- **Narrated lesson of a version.** The copy keeps the extra-help slides its quizzes send to, even when the version leaves them out, and a message says how many.
- **Names and titles.** Every export starts its file name with your file's name. A file still called *Presentation.html* uses the talk's title instead, made short and safe (no accents, spaces or characters Windows refuses): `Title-of-your-talk-slides.html`. Every output and the browser tab show the same title: the presentation title, else the first slide's heading.

![Share and export, with More formats open](editor-share-export.png)

The cards:

| Card | You get |
|---|---|
| Send to the audience | One file anyone opens in a browser: **Slides only** or **For presenters: with notes**. The window always opens on **Slides only**, so notes go out only when you choose them that time |
| Get feedback | A copy for review, without or with drawings. **Import comments…** reads the answers |
| Present elsewhere | A show pack for someone who presents for you |
| Narrated lesson | A narrated copy with your voice, quizzes and a transcript (**Record a narration…** first when no slide has one) |
| In one language | A copy with one language: view only (slides only: no editor, presenter view or notes) or editable (only when the slides have more languages) |
| Print | Slides, handout or cue sheet, on paper or as PDF |
| Pictures and PowerPoint | Each slide as a picture (**Pictures**, PNG or smaller JPEG), a **Carousel** of square or portrait pages (PDF), or a **PowerPoint** file (speaker notes only when you tick them); the badge on the card shows the file type of the choice |
| Video | A video file: **Auto-play** (the talk plays by itself), or you **Record a take** presenting it |
| Reading version | A plain page, text only or with notes |
| Hand over to a colleague | A copy that opens in the editor: full, or without the presenter view |

**The File menu.** The Simple menus show *Share and export…*, *Save*, *Save as…*, *Earlier versions…*, *New presentation*, *Import*, *Settings* and *Close*. *Import* holds slides from a PowerPoint or Word file, from another presentation file and from an outline (Markdown). All menus (*View › Show all menus*) add the other copies and exports, printing, the pictures list and the extra windows. *Import* and *Windows* open their choices under them.

The picture below shows the File menu in the Simple menus; *View › Show all menus* adds the rest.

![File menu](editor-file-menu.png)

**What leaves with this copy.** Each card that saves a page, and the windows *Save a copy with the slides only…*, *Show pack…* and *Save one language…*, have a fold *What leaves with this copy*. Open it to see what the file will hold before you save: how many slides (**Show the slides** lists them), the pictures, videos and sounds it keeps with their size, its slide languages and the one it opens in, whether it can be edited and has the presenter view (*Editing: no · Presenter view: yes*), and everything that is left out (for example *speaker notes (12 slides)*, *the talk versions*). It is worked out from the copy itself, the same way Save makes it, and follows your choices. A self-running copy asks at Save whether the speaker notes stay as transcripts, so its fold says *Speaker notes: you choose when you save*. A copy without the editor is lean: it leaves out the looks of the effects no slide uses, so it is smaller and starts sooner; the fold says how many (*the looks of 38 effects no slide uses (49 KB)*). The full file keeps every effect, so the editor still offers them all.

**Copies without the editor.** *File › Share and export…* (each card says who the copy is for):

| Entry | You get |
|---|---|
| Save a view-only copy with notes… | `<name>-with-notes.html`: view only, keeps the speaker notes, the presenter view and settings; about a third smaller. For you or a co-presenter, never for the audience |
| Save a copy without the presenter view… | The slides and notes without the presenter view |
| Save a copy with the slides only… | The file for the audience or a client: no editor, no presenter view, no speaker notes. A window shows a small picture of every slide that goes in and asks which slides go in (whole talk or one version, with or without backups). Slides left out and pictures only they use are not in the file |

Keep the file with the editor for yourself. Copies without the editor also leave out data tables, reusable blocks and the marks that link slides to them. The numbers stay on the slides. They are lean: the interface texts stay packed and, while *Smaller HTML files: drop the themes and fonts this talk does not use* is ticked (below the cards of *Share and export*, on by default; *Make this file smaller…* calls it *Copies for others keep only this theme and its fonts*), they keep only the theme on screen and its fonts (the sample talk's audience copy: 1.0 MB instead of 2.4 MB). Untick it when the viewer should be able to pick another theme in *Settings › Look*.

**Print and PDF.** *File › Share and export… › Print or save as PDF…* (**Ctrl+P**), or *Settings › Sharing and print › Print, handout and PDF*. In the print window choose **Save as PDF** as the printer and leave *Background graphics* on.
- **Pages.** Every slide prints finished, one slide to a 16:9 page without margins. The handout and notes keep A4.
- **Browser print.** The browser's own Print prints the same slide pages, never the screen with its controls.
- **File name.** *Save as PDF* offers the talk's name with what it holds: *Talk-slides.pdf*, *Talk-handout.pdf*, *Talk-lines.pdf* (with a version: *Talk-5-min-handout.pdf*).
- **Print on white** (in the same place) prints a dark theme in light colours on white paper and saves ink. It is on by default for the handout and for slides; turn it off to print the theme as it is.

| Button | Result |
|---|---|
| Slides | One slide per page, landscape |
| Handout with notes | A smaller slide, centred, with its notes below in a readable size and a page number at the bottom, portrait (*File › Share and export… › Print a handout with notes…*). Stage directions such as *Press →*, *Swipe left* or *Click three times* stay out of the printed notes, as do the **→** lines |
| Handout with writing lines | For students or the audience: two slides a page with empty lines to write on, never the notes (*File › Share and export… › Print a handout with writing lines…*). A copy without the editor or presenter view has this button too |

| Handout page | Slides page |
|---|---|
| ![Handout page](handout-page.png) | ![Slides page](slides-page.png) |

**Cue sheet.** *File › Share and export… › Print a cue sheet…* or *Settings › Sharing and print › Print, handout and PDF › Print a cue sheet…*. A compact printout without slide pictures, several slides a page.
- **Per slide:** its number and heading (the chapter under the first slide of a chapter, the speaker where a new one takes over), what each click does, the notes, the planned time and when it should be done. That is the clock time when you fill in a *Start time*, else time since the start.
- **Options.** *With small pictures* adds a picture column. It follows the chosen talk version. Production cues are listed too.

**Reading version.** *File › Share and export… › Save a reading version…* makes `<name>-reading.html`: the slides as one plain page for screen readers, reading and print. Choose first which slides go in. A chapter slide reads as its heading, without its big decorative number ("01").
- **What it holds.** Headings, the texts in order, every picture with its description and the numbers of each chart as a table. A video or sound gets its *Transcript*. Tick *Include the speaker notes* to add them.
- **Limits noted.** Each slide ends with a short note about what a reading page cannot show (a video, a drawing without a description, a picture not in the file).

**Slides as pictures.** *File › Share and export… › Save slides as pictures (PNG)…* saves PNG pictures of the whole talk (the first choice), one version or the selected slide, without controls. Sizes are 1920 × 1080 or 3840 × 2160 (4K). **Format:** PNG keeps every edge sharp (about 1 MB a slide at 1920 × 1080); JPEG makes files about a tenth of that size (27 slides: 31 MB as PNG, 2.5 MB as JPEG), for e-mail and chat. The note under *Format* says what the chosen slides come to in both formats. PNG stays the default: it is already compressed, so a zip cannot make it smaller.
- **Choices.** The finished state (after the last click) or the start (before the first click). One zip or separate files. The zip's name says what it holds, *Talk-pictures-png.zip* or *Talk-pictures-jpeg.zip*, so one never overwrites the other.
- **Offline.** Pictures are drawn offline with the slide's own fonts. A video shows as its poster or a black box. Closing the window stops the run.

**PowerPoint.** *File › Share and export… › PowerPoint (.pptx)…* saves the whole talk (the first choice), one version or the selected slide as a PowerPoint file, made offline.
- **Each slide** is one 1920 × 1080 picture of its finished state. Its title (its heading, with a big number before it) shows in PowerPoint's outline and slide list. Its other words go in as text behind the picture, and the picture's description is the slide's words, so PowerPoint can search them and a screen reader reads them. A slide that is mostly a photo is saved as a JPEG, so the file stays small. **Include the speaker notes** (off each time the window opens, since the file often goes to a client) adds them as PowerPoint notes, in the language the editor shows; a slide without notes gets no notes page. A starter's example tips never go in, and neither do your **→** bridge lines: they are your private cue, and the file is often handed out.
- **Limits.** The slides are pictures, so their text cannot be edited, and clicks, animations and videos do not play. Closing the window stops the run.

**Carousel.** *File › Share and export… › Carousel (square or portrait)…* puts the chosen slides on square 1:1 (1080 × 1080) or portrait 4:5 (1080 × 1350) pages, for a LinkedIn or Instagram post. **The slide on the page:** *Zoom in on its words and pictures* (the default) leaves out the slide's empty edges, so the text is as large as the page allows; *The whole 16:9 slide* fits the full slide. The slide's own backdrop runs on to the page's edges (no lighter rectangle, no empty bands), with an optional page number such as "3/10". Save it as one PDF file, as PNG pictures in a zip, or both. Instagram and LinkedIn take at most 20 pages in one post: with more slides the window says so. Opened from the File menu it starts on the first talk version that fits; opened from *Share and export* it keeps the slides of *Slides to output*, as every other window there.

### Export as video

*File › Share and export… › Export as video…* (or the *Video* card of *File › Share and export…*) records the talk as a video file, for YouTube, a course or a mail.

1. Choose the size (1080p or 720p), the file type and the time per slide. The window shows how long the video will be and about how big.
2. Press *Open the recording tab*. A new tab opens with your slides as they are now (also unsaved changes).
3. Press *Start recording* there, then choose *This tab* in the browser's share window. Keep *Share tab audio* on for narration and video sound.
4. The talk plays by itself. Each slide shows its clicks spread over its planned time, or a fixed time per slide. A narrated presentation follows its narration, with the voice in the video.
5. At the end the file downloads. *Save a copy as…* puts it somewhere else.

The tab's title shows the progress and the time left. Esc cancels; nothing is saved then.

Limits:

- **Chrome or Edge on a computer.** Safari, Firefox and phones cannot record their own tab: the command says so.
- **A share prompt.** The browser asks every time. Only *This tab* works; a window or screen is refused.
- **Real time.** The video takes as long as the talk: a 10-minute talk records for 10 minutes.
- **Keep the window visible** and in front until the end. A hidden tab can stutter.
- **Sharpness follows the window.** The video cuts out the slide (Region Capture); a slide shown smaller than the video size is scaled up. Full screen (F11) on a 1080p screen gives a sharp 1080p video. A browser that cannot cut out the slide records the whole tab.
- **File size.** At most about 61 MB a minute at 1080p and 38 MB at 720p; calm slides need less.
- **File type.** MP4 (H.264 and AAC) plays almost everywhere; WebM (VP9 and Opus) is smaller. When the browser cannot write the type you chose, it uses the other and says so.
- **Not yet faster than real time.** Drawing the frames with WebCodecs is a later option; it is not built yet.

### Record a take

*File › Share and export… › Record a take…* records you presenting: your voice, your clicks and a round camera picture, as one video file. Use it for a course, an absent colleague or a pitch sent by mail.

1. Choose the size, the file type and the corner of the camera bubble (or no camera). Press *Open the recording tab*.
2. In the new tab, pick your microphone and press *Start recording*. Choose *This tab* when the browser asks, then allow the microphone and the camera. The bar counts 3, 2, 1 before each recording, also before a retake; Esc cancels. The count is not in the video.
3. Present as usual: Next, Back, your clicker, your voice. The bar at the top shows a red dot and the time. *Camera* turns the bubble on or off; *Move camera* puts it in the next corner.
4. *Pause* stops the recording for a moment and *Resume* (or Space) goes on at the same slide; the pause is not in the video.
5. *Stop* (or Esc) ends the take, also while it is paused. You see every slide with its time.
6. *Retake from here* records again from that slide on; the part before it stays, and it asks first when later slides would be replaced. *Save video* joins the parts into one file and downloads it.

**Subtitles for the take.** With **Keep a transcript** on (*Settings › Voice and captions › Transcript*), the captions listen while you record, also when they are hidden. After *Save video* a message offers **Save subtitles**: one `.vtt` file per language, named after the video and timed to it (a zip when there are several languages).

The bar says **Starting…** until video really records (a few seconds on a slow computer). Nothing is uploaded. The take stays in this browser (IndexedDB) until you save or discard it, so a closed tab loses nothing: *Record a take…* in the same presentation shows it again. Each presentation keeps its own take. Joining parts plays them in real time; keep the tab visible. Chrome or Edge on a computer.

**Vertical video for YouTube Shorts.** In the same window, choose the size **Vertical 9:16 (YouTube Shorts)**, then a chapter or a first and last slide. The video is 1080 × 1920: your camera large above, the slide below with its words enlarged, and the bottom and right edge free for YouTube's buttons. A Short is at most 3 minutes; the window shows the planned time. While it records, the bar hides until you point at the top of the window (**Esc** also stops). From 2:45 the tab's title says that the Short is nearly full.

### Show pack and settings

**Show pack.** *File › Share and export… › Save a show pack…* (or the *Present elsewhere* card) writes one matched set for a backup operator, named `<deck>-<version>-<date>-…`:
- the talk with your notes (`…-talk-with-notes.html`: view only, with the presenter view and speaker notes; for the presenter, not the audience);
- a print copy (open it and choose *Save as PDF*; it needs the talk next to it);
- the cue sheet;
- a media checklist (every picture, video and sound with size and slide);
- `README.txt` (the files, when the deck was last saved, how to run it).

Choose the whole talk or one version, and one zip or separate downloads. If the deck has translations, the talk file keeps all of them and opens in the language shown in the editor; the presenter can switch language in Settings.

**Save a copy with these settings.** *Settings › Sharing and print › Presentation file* writes a new file with your theme, times and texts. Settings live **in this browser, on this computer**, so use this (or export and import) to use them elsewhere.

**Settings files.** Each export sits in its own card.
- *Talk length* (its *Time per slide* fold) has **Export time plan** and **Export realized times** (Excel CSV or JSON).
- *Theme and colours* has **Export theme**.
- *Texts* (Advanced) has **Export texts**.
- *Settings › Sharing and print › Import a settings file* has **Import a file…**, which reads any of these back.

**Share online.** The file also works from GitHub Pages or any web page: `https://belgian-coder.github.io/Html-presentation-creator/Presentation.html`.

## 16. Check and accessibility

**Check my slides.** *All slides › Check my slides* (or *Edit › Check my slides*, or Ctrl+K, *Check my slides*) lists what to look at before you present. A line at the top counts the findings (*1 problem*, *No problems*). When nothing is wrong but work is left, it says *To finish: 3 slides still have example texts*. Real problems come first. Example texts come last, one row per slide; **Delete N example texts** removes all of a slide's at once. It finds:
- text that does not fit, and text hard to read in this theme;
- pictures without a description, and slides with too many words;
- example texts from a layout, and missing translations (in a quiet row);
- videos and sounds without captions (a quiet row; **Add captions…** opens the file chooser);
- planned times longer than the talk length;
- links to slides that are not there, QR codes without a link, slides without a title, and starter tips left in the speaker notes (with one button to remove them).
- a slide that moves on by itself too quickly to read (**Give it time** sets a wait that fits its words).
- content that sits high (*empty space below*): what follows the heading ends above two thirds of the slide with empty room below (**Centre in the free room** moves it to the middle of that room, at most 120 px lower; one undo step).

![Check my slides](editor-check.png)

**Talk too long.** Type the length in Check's own **Talk length (minutes)** field (optional). The row names the three longest slides and offers a **Fit to N min** button that scales the planned times to it (one undo step). When the timers of breaks and exercises alone need more time, the row says so and names the shortest possible talk.

**Fixing.**
- **Go to** shows the first one. **Fix** repairs all of that kind on the slide at once (Ctrl+Z takes it back) and says honestly when some still do not fit.
- **Remove** takes away a loose example line (a small label, a note). An example text inside a card, list or table and a slide's heading are emptied instead, so the layout keeps its shape and the canvas shows *Type here*. A heading such as "Here is *the team*" counts as one example. Their translations go too, and Check also finds example words left only in a translation. The example link beside a QR code shows the code's address instead.
- **Empty texts** get a quiet row *N empty texts*. Its **Remove** deletes a card or point with no words left.

**What Check measures.**
- **Gradients.** Text on a gradient is measured against each of its colours (the worst counts). Text over a picture or video cannot be measured and gets a quiet row: *look whether it is easy to read*. Every row's button to its slide is **Go to**.
- **Edges.** Text or pictures that run off any edge of the slide count as not fitting, and so do words that run past the edge of their own card.
- **Cover titles.** A slide with a cover title that stays too big even at its smallest size is listed too.
- **Mock-ups.** The faded small print of the mock-up layouts is left out of the contrast check on purpose.

**Present from this slide.** It says when the slide still has empty texts. Press **P** in its preview tab, and the **Present with presenter view** button closes the editor in the file's own tab and opens the presenter view on that slide.

**Proofread every slide.** *Check my slides* has a part *Proofreading (on-device AI)*. **Proofread every slide** checks the slides one by one. Each mistake gets **Go to** and **Fix**; **Fix all** makes the small spelling fixes of the list at once (one undo step). Any other change (more than a few letters, or only capitals) is marked *Not a plain spelling fix*: read it, then use its own **Fix**. Proofreading only changes words inside one piece of text: it never joins or removes bold words, keys (such as Ctrl), values that an effect writes, or translations, and it drops an answer that deletes, repeats or adds whole words. It reads the texts in the language they are written in, also while the canvas shows a translation.

**Alt text.** Select a picture and fill *Alt text (what the picture shows, for screen readers)* in the Element tab. Check my slides lists pictures without one. A picture you add, paste or drop gets no file name as its description: a message offers **Describe it**, which opens the field.

**Spelling.** **F7** (*Check spelling, text by text*, also in Ctrl+K) goes through the texts one by one, from the slide you are on. Shift+F7 goes back, and **Esc** or **Done** stops and gives the keyboard back to where it began. A word with a red line may be misspelled: right-click it for the browser's corrections.

**Read aloud.** *Settings › Voice and captions › Read aloud and voice › Read this slide aloud* reads the words the audience can see on the current slide, with the browser's own voice. Each sentence shows as a caption. Reading stops when the slide changes. Settings also has the **Voice** (one per language, kept in this browser), the **Speed** and **Test the voice**.
**Read the words aloud.** On a phone, *⋯ › Read aloud* reads the words under the slide; beside the slide at high zoom, the **Read aloud** button at the top of the words (or **Alt+R**) does it. On any other page **Alt+R** reads the slide itself aloud, with the sentence as a caption. Each block is read in its own language and the word being said is underlined. Next or a swipe reads the new click's lines, **Space** pauses and goes on, the speed button switches between 0.8×, 1× and 1.25× (kept in this browser), and **Stop reading** ends it.
- **Voices** differ per browser and operating system. Add voices in your system's speech settings (Windows: *Settings › Time & language › Speech*).
- **Offline.** A voice marked *on this device* works offline. A voice marked *online* (such as Edge's natural voices) needs the internet and sends the words to the browser maker. The automatic choice prefers a voice on this device.
- **Sentence mark.** It needs a recent browser (Chrome, Edge, Safari 17.2, Firefox 140); older ones mark the whole paragraph.

**Screen readers.** In the editor, **Tab** into the slide area says which element is chosen (*Heading: …*). When a slide comes on, a polite live region says its title and place once (*Chapter 1. Slide 4 of 16. 3 clicks.*). Each click says only the words it brings in. Click items hidden before their click are hidden from screen readers and skipped by Tab until they show. A chart or a poll also has its table in the reading version.

**Language marks.** Translated parts carry their language, so a screen reader speaks them correctly. Parts not yet translated say the original language.

**Keyboard and focus.** Every window (the editor's windows, Settings, Tech check, second window, projector check) is a labelled dialog. The keyboard moves into it, Tab stays inside it, Esc closes it and the keyboard goes back to the control that opened it. Every control shows a focus ring and is at least 24 px high and wide.

**Letter keys.** Switch off *Settings › Advanced › One-key shortcuts* (*Shortcuts with one letter or number*) when you use speech input. Keys of one letter or number then do nothing. Arrows, Page Up/Down, Space, Enter, Esc, Home, End and your clicker still work.

**Reduced motion.** With reduced motion every effect shows its finished state at once, delayed parts included. Only short fades stay: a slide fades in 0.2 s (every transition becomes this fade), a window or menu in 0.12 s. Nothing moves, turns, grows or blurs. Is the Windows setting off? Press **M** to turn animations on.

**Calm motion.** *Settings › Look › Calm motion* stops the endless floating and glowing in the whole presentation. Slides still appear one after the other. Parts rise from half as far, and Cube, Flip and Push become the usual short transition. Numbers show their final value at once instead of counting up. The choice stays in this browser and the audience window follows.

**Easy reading.** *Settings › Look › Easy reading* sets what helps most people read slides with ease in one press: the High contrast theme, a plain open font and Calm motion. Everything stays in this browser, and the message that follows has **Undo**.

**Pause for a slide that moves on by itself.** A slide with *Moves on by itself* shows a **Pause** button in the controls bar. Press it to stop the waiting; press it again to go on. **Alt+D** says the words of the slide on screen through the screen reader's live region. A click's line in another language (a `lang` on it) is said in that language. With *Reduce transparency* (macOS) or transparency effects off (Windows), the controls bar, its tips, messages and captions get a solid background without blur.

## 17. On-device AI (Chrome and Edge)

Chrome and Edge have a small AI model built in. The editor uses it for writing help. It runs on your computer: your texts and pictures never leave it, and after a one-time download it works offline. A tool hides when your browser cannot do it.

**AI menu.** It has the assistant at the top, then **Rewrite**, **Write** and **Deck**. *AI › On-device AI… (All menus)* shows what works here and downloads the model. The menu is left out when the browser has no on-device AI at all. A note on top says that some rows download the model once, so they need internet the first time; the rows themselves carry no globe. Each row has its own small picture, and a greyed row says why on a second line when its section's note does not (*Write alt text*: *Select a picture first*). *AI › On-device AI… (All menus)* starts with one plain line (*ready*, or *not on this computer yet* with one **Download** button); the parts of the browser's AI and their states are in the closed fold *Details*. It closes with the ×.

**A local model instead of Gemini Nano.** Gemini Nano is weak in Dutch and French. In *AI › On-device AI… (All menus)* you can choose **Local model (a file on this computer)** instead. It runs a model file (a `.gguf`) in the browser, on the graphics card when there is one and on the processor when not (much slower; the window says which). Nothing of your slides is sent anywhere, and Presentation.html does not grow: this browser keeps the two files the model needs.

**Download a model** (marked *Internet for the first download*) is the simple way. Press **Download** on one of the two cards: **Granite 4.0 1b Q4_K_M** (1.02 GB, small and quick) or **Gemma 4 E2B-it Q4_0** (2.84 GB, the best answers). The window gets the runtime pack (the files of `@wllama/wllama` 4.0.0 from jsDelivr, checked before they are kept) and the model from Hugging Face, and shows the progress: MB of MB, percent and the time left. Only the files are asked for: no cookies, nothing of your slides. **Stop** keeps what came; **Resume** goes on from there, also after you close the page. When space is short, the browser is asked to keep the files for good (Firefox may ask you; allow it), and the window says so when there is not enough space (a download needs about twice the model's size free while it finishes). When the download ends, the model is kept like a picked file and loads at once. **Delete the part downloaded** removes a stopped download; **Forget both files** removes everything.

You can also pick the two files yourself:

1. Make the runtime pack once (needs Node.js). In a terminal opened in the project folder (the one with `Presentation.html`), run these two commands:
   `npm install --ignore-scripts --prefix .work/ai-runtime-build @wllama/wllama@4.0.0 esbuild`
   `node tools/build_ai_runtime.mjs`
   The second command writes `.work/ai-runtime/local-ai-runtime.js` in that folder (about 4 MB; a pack made before round 238 was about 15 MB and still works). Add `--modules FOLDER` or `--out FILE` to use other folders. The window says where the pack comes from too.
2. Download a model file. Recommended: Gemma 4 E2B-it Q4_0 (2.84 GB, the best answers) or Granite 4.0 1b Q4_K_M (1.02 GB, the small choice). On 55 test tasks in English, Dutch and French, Gemma got 52 right, Granite 45 and Qwen3.5-2B 42; Granite is weaker at adding new slides and sometimes answers a French task in English.
3. Choose **Local model**, press **Choose files**, and pick the runtime pack and the `.gguf` together. The window shows the model, the device (graphics card or processor), the state and the progress. **Use the processor only** skips the graphics card. **Forget the model** removes both files from this browser.

The assistant reads its guide in the background when it opens, so the first answer comes sooner. It keeps what it has read in this browser, so the next start needs no warm-up (about 5 s on the graphics card, about 1 minute on the processor the first time). What it read on the graphics card and on the processor is kept apart, so a switch between them and back needs no second read. If the graphics card fails, the model loads again on the processor by itself. A question that is too long for the model gets the usual "too much text" message instead.

**Elsewhere in the editor.** *Slides from my notes* (Slide › More ways to add (All menus)), *Translate the whole deck* (Slide › Languages (All menus)), *Translate everything* in the Translations window and *Proofread every slide* (Check my slides) use the same model. The help about the two files folds away once both are kept.

### Writing tools

Select a text on the slide, or only some words in it. Then use the **On-device AI** buttons in the Element tab, the right-click menu, the **AI** menu, or **Ctrl+K** (type *shorter*, *proofread*, *alt*…).

- **Make shorter, clearer, more formal, more energetic.** Rewrites the selected words. Formatting outside them stays.
- **Write a draft…** Type a short instruction (*three reasons to start now*). The draft replaces the selected text, or comes as a new text box.
- **Proofread.** Lists each mistake with the right words, and a reason when the browser gives one. **Accept** makes all corrections.
- **Suggest a slide title, Key takeaway, Draft speaker notes.** Work on the whole slide. The title goes into the heading and the slide's title. The takeaway becomes a text box. The notes are added after the notes you have.
- **Write alt text.** Select a picture. The model looks at it and writes a short description.
- **Summary slide of the deck, Handout summary…** Read every slide (not backup or hidden ones). The summary slide goes after the current slide; the handout text is saved as a `.txt` file. A long deck is summarized in pieces, again until the summaries fit what the model can read at once.

Every result shows first in a window. Change it if you like, then **Accept** (one **Ctrl+Z** takes it back), **Try again** or **Cancel**. **Stop** ends a long answer.

### AI assistant

*AI › AI assistant…* (or **Ctrl+K**, *assistant*). The assistant is a panel at the right of the slide, in the place of the panel while it is open. **Esc** closes it and gives the keyboard back; drag its left edge (or use the arrow keys on it) to make it wider. On a phone it is a sheet at the bottom. Ask for a change in your own words: *make this slide shorter and add notes*, *add a timeline slide about our plan*, *make this Dutch*.

![The AI assistant panel, before a model is set up](editor-ai-assistant.png)

- **Scope.** The chip above the ask field says what it works on: **This selection** (the default when a text is selected), **This slide** or **All slides**. Change it with the chip. For all slides only the slide titles are sent to the model, to fit its memory. A line under the chip says what it looked at.
- **The model.** The top of the panel names the model, whether it runs on the GPU or the CPU, and its state (ready, downloading with a percentage, not available and why). When the model is not on the computer yet, the panel asks first: the download is a few gigabytes. The question has the keyboard, not **Download**, so a second **Enter** never starts it: press **Download** (or Tab to it), or **Cancel** or **Esc** to go back to your request, still typed. A **Smaller model** line under the buttons names the 1 GB model and its size; it opens *AI › On-device AI…* to download that one instead.
- **Quick start.** An empty panel offers *Write speaker notes*, *Make this shorter* and *Translate to …*. The intro and these chips go after the first question; the whole panel scrolls as one.
- **Point and ask.** Select a text on the slide and the panel offers **Shorter**, **Punchier**, **Translate to …** and **Notes** for exactly that text, whatever the scope chip says. Notes asked this way come after the notes the slide has. A text with a keyboard and a touch version changes in both, so phone viewers see the same words; a Translate row names the text (*Point 1*) and the slide's own heading.
- **Translate.** The editor drives it itself, one text at a time: *translate to Dutch*, *make this French*. The translation is written next to the original (`data-tr-nl`, the language joins the list on the deck); the original is never changed. Names, `{placeholders}`, file names and addresses stay as they are. One **Ctrl+Z** takes the whole translation back.
- **The change list.** After **Apply** the panel lists the changes per slide. **Show** opens the slide and selects the text; **Undo** takes back that one change only (it says so when the text changed since).

- **It knows the app.** Its instructions are made from this file: the actions, the click effects, the themes, the rules (short texts, one idea a slide, quotes and spaces in English, Dutch and French) and two examples. They stay short, so a model on the CPU is ready sooner. Each question brings what it needs: the texts of the slide (with the column or card each one is in), the few layouts whose search words fit the request, and for a question such as *how do I make a PDF?* the menu items that may answer it.
- **It proposes changes, not chat.** New slide (in a layout, with its own notes), new words for a text, one more point in a list, speaker notes, the planned time, click steps with an effect (a text, or a whole column), move a slide, split a slide, a chart slide, translate the deck. It offers only the kinds of change your words ask for. The editor checks each one; impossible ones are left out with the reason.
- **It answers questions.** *How do I get an older version back?* gets an answer with the menu path, and *give me 5 ideas for …* a list; neither changes the slides. It answers in the language you type in; texts on the slides stay in the slides' language. Under the answer, **Show me** opens the menu at each item the answer names and marks it for two seconds; press Enter to run it. A menu path that does not exist is never shown: it becomes the item that fits the question best. When the model gives no answer, the panel shows the menu item that fits your question best (*This may help: …*), with **Show me**. Without a model, *How do I …* and *Where is …* questions (*Waar staat de tijdlijn?*, *Où est l'export ?*) are answered from the menus at once, also with a text selected.
- **A whole new talk.** *Draft a five-slide talk about …* (or *Maak een presentatie van vijf dia's over …*, *Rédige un exposé sur …*) opens **Slides from my notes** with your words in it; it never rewrites the slide you are on.
- **Notes for every slide.** *Write speaker notes for every slide*, *Schrijf notities voor elke dia* or *Ajoute des notes à chaque diapositive* asks the model one slide at a time, with that slide's texts (its numbers, charts and tables too), its notes now (their facts and key presses are kept), the deck's outline and about 130 words a minute of its planned time. The panel says *slide 7 of 27* and **Stop** keeps what is done. You get one row per slide (backup and hidden slides are left out); a slide that has notes already starts unticked, so its notes stay unless you tick it. **Apply** is one undo step.
- **Proofread every slide.** *Proofread every slide*, *Controleer de spelling van alle dia's* or *Corrige les fautes de toutes les diapositives* asks the model one slide at a time for spelling, grammar and typing mistakes only. The panel says *slide 7 of 27* and **Stop** keeps what is found. Each fix is a row that names its slide; with no mistakes anywhere one line says so for the whole talk. **Apply** is one undo step.
- **It finds the slide you name.** *Make the title of slide 4 shorter*, *dia 4*, *la diapositive 4* or *the slide called Pricing* opens that slide first. *Make slide 4 into a comparison* (*Maak van dia 4 een vergelijking*) opens **Change layout** on slide 4 with the layout searched for: you pick it. A closing slide (*a closing slide with a call to action*, *een slotdia*) goes at the end, before the backup slides.
- **Understood as.** Before the model runs, a line of chips says how the panel read your request: *Slide 5 · Change layout → comparison*, or *New slide · At the end · closing*. Each chip is a short menu (**Slide**: this slide, the last slide, all slides or a number; **Action**: rewrite, proofread, change layout, notes, planned time, new slide, split or a plain answer; **Place**: after this slide, at the end or after slide N). Change one, then press **Enter** or **Ask again** and the request is asked again that way; the panel keeps your correction for the same request in this presentation (the slide it named only when the request names a slide), and **Forget this correction** drops it. *At the end of chapter 2* puts a new slide after that chapter's last slide. *Slide #4*, *the 4th slide*, *slide four*, *la diapositive dix-sept* and *the last slide* name a slide too; *slides 3 and 7* are two slides, not 3 to 7. The slide chip lists each slide with its title (*14 · All you see*), and a correction of it follows that slide when you move it. While a chip differs from what was asked, **Apply** waits until you press **Ask again** (or set the chip back). A talk version, a timing plan, a translation or a plain command is said in words instead (*Whole talk · a talk version of 5:00*).
- **What asking cannot do.** A font, a size, a colour, a background, a picture or an animation is not changed by asking: the panel answers at once with the menu that does it (for a font, *Format › Theme and colours…*), and so for small talk ("Make me a sandwich"). No model is asked. Plain commands also work said another way: *Maak dia 4 zichtbaar*, *Make this slide 45 seconds*, *Maak 3 kopieën van dia 2*.
- **Plain commands, no model needed.** *Delete slide 12*, *Hide slide 4*, *Show slide 4 again*, *Duplicate slide 2*, *Move slide 3 after slide 7*, *Go to slide 5*, *Add a timeline slide*, *Make slide 5 a comparison*, *Fit the planned times to 20 minutes* and *Make a 5-minute version* work at once, also before any model is set up (in Dutch and French too: *Verwijder dia 5*, *Déplace la diapositive 3 à la fin*). Each change is one undo step, and the panel says what it did with an **Undo** button. *Bigger text* and *Smaller text* (also *Make the font bigger*, *Tekst groter*, *Texte plus petit*) make the selected text, or every text of the slide, 10% bigger or smaller (*much bigger*, *veel groter*, *beaucoup plus grand*: 25%; *make it bigger* is the selected text, else the slide). *Undo* again takes back the change before; *Redo* does it again. *First slide*, *thema donker* and *thème sombre* work too, and *Save*, *Print*, *Export as PDF* or *Zoom in* (or *hoe druk ik af?*, *comment enregistrer ?*) show the menu item that does it. *Thanks* or *ok* gets a short answer without asking the model. Without a model, a request that needs new words says which requests work now and offers the download apart, and *Add a slide after this one* opens **+ New slide** there. While the download question waits, your question stays quoted above it and in the ask box; a command that needs no model (*Delete slide 2*) runs at once and closes the question, and **Not now** gives the box back with your question.
- **Understood while you type.** A moment after you stop typing, a line under the ask box says how the panel reads your words (*Hide slides 3 to 5 in the talk*) and whether it is *Instant, no model* or *Needs the AI model*; nothing is asked of the model while you type, a screen reader hears the line once when you pause (not at every key), and **Enter** runs an instant command at once. More plain commands: *Undo* (takes back the last change a command made), *Swap slides 2 and 3*, *Hide slides 3 to 5*, *Show slides 3 and 7 again*, *Duplicate this slide twice*, *Move slide 12 to the front* or *to the back*, *Go to the pricing slide* and *Go back to slide 2*; *Make this talk 10 minutes shorter* now says *10:00 shorter, 4:30 in all*. While a proposal is listed, the scope line folds away so the rows get the room, and comes back when the ask box has the keyboard.
- **Proofread.** *Proofread this slide*, *Fix the typos*, *Controleer de spelling* or *Corrige les fautes* asks for mistakes only: a text without one stays as it is, and *No mistakes found* is a fine answer. A proposal that rewrote more than the mistakes is asked again.
- **What the model gives is checked.** Every answer goes through one guard: an id copied as a text (*t0*), a label in front (*Slide 4:*, *Speaker notes:*), empty or placeholder texts are dropped, and notes that read as stage directions (*This slide shows…*, *Explain…*) or lose a key or a number of the old words are asked once more.
- **Timing plans are sums.** *Plan a 10-minute talk*, *Maak een tijdsplan van 10 minuten* or *Prépare le minutage de 10 minutes* (scope: all slides) gives every slide a share by how much it has to say: its words, its notes and its clicks. The times add up to the total you asked for, in steps of 5 seconds (of 1 second when the total is under 5 seconds a slide). The word *time* alone does not start a plan: *I only have 10 minutes* just changes the texts you ask about.
- **A shorter talk, worked out.** *Make this talk 10 minutes shorter*, *Cut 5 minutes*, *I only have 10 minutes*, *Maak het 5 minuten korter*, *Ik heb maar 10 minuten*, *Plus court de 5 minutes*, *Je n'ai que 10 minutes* or *Fit in 10 minutes* shows a plan, made by sums, not by the model: the chapters you marked as "can be left out" (Slide › Talk and timing › Talk versions… (All menus)) go first, then every slide left gets a shorter planned time, so the total is exactly what you asked. A bar shows the talk before and after, with the chapters left out hatched. **Make the "5 min" version** writes it as a talk version with its own planned times in one step (Ctrl+Z takes it back); no slide is deleted. The full talk and your other versions keep their times; presenting the new version plans the clock with its times. When a version of that length exists, the assistant names it and offers **Show me**; updating it keeps that version's own slides and changes only their planned times. *Make a 5-minute version*, *Maak een versie van 5 minuten* and *Fais une version de 5 minutes* ask for the same plan.
- **It checks itself.** The new or changed slides are measured off screen as *Check my slides* does: text that does not fit, too many words, empty places of a layout, the wrong language. Problems go back to the model, at most twice. The window says what was fixed.
- **You choose.** Each change is a row that names its text (*Title*, *Point 2*, *Card 3 text*) and shows the old words struck through and the new ones underlined. Point at a row, or tab to it, and its text is outlined on the slide. A row marked *Not asked for* changes a text your request did not name; it starts unticked, as does a row that still fails the check. Under its words each row says what was asked and what came back (*Asked: shorter · Came back: 12 → 7 words*), marked when that is not what you asked; **Try again** asks the model again for that row only, and the other rows keep their ticks. When the text you named got no change, the status line says so. A request that names a text (*make the title shorter*, *maak de titel korter*, *raccourcis le titre*) lets the model change only that text; when it comes back unchanged, **Try the title again** sits beside the status line. A punchier text cut to under 4 in 10 of its words, the start of another text written back, and notes that only say the old notes again start unticked. Words you asked for after *to*, *about*, *naar* or *sur* (*Change the title to Welcome everyone*) count as asked for, not as your request said back. A text with a keyboard and a touch version is one row. Tick the changes you want and press **Apply**. One **Ctrl+Z** takes them all back (Split slide is its own step).
- **Many changes: a large window.** From 6 rows on (*Notes for every slide*, proofreading every slide) the notes about the rows fold into one line, and **Review all … in a large window** shows every change with its slide's picture and its old and new words, grouped by chapter. The tick box of a chapter ticks or unticks all its rows (it shows *some* when only part is ticked); **Tick all**, **Untick all** and the count are at the top. The ticks are the panel's own, and **Apply the ticked changes** there is one **Ctrl+Z**.
- **Apply stays in view.** **Apply the ticked changes** and the status line sit under the list, so they never scroll away. A row that the check found off (the same words, not shorter, a copy of another text) starts unticked, with its reason. A **Translate** row shows the original, your current translation struck through and the new one, with **Keep mine**; with *Local model* chosen, Translate uses that model. In a very low window (1366 × 768 at 200% zoom) a proposal folds the ask field: the rows and **Apply** fill the panel, and **New question** brings the ask field back.
- **Keys and waiting.** **Enter** asks; **Shift+Enter** starts a new line. A long question shows its seconds and what the local model is doing. After **Stop** the panel says *Stopping…* until the model has really stopped; a local model that stops writing for 30 seconds ends the question.

### AI on this computer

Which browser and which computer the AI needs, checked against the Chrome and Microsoft documentation of November 2026. Browsers change fast: *AI › On-device AI… (All menus)* in the editor shows the real state in your browser.

**Browsers.** Chrome uses Gemini Nano. Edge 158 or later uses Aion Instruct behind flags. Safari and Firefox have none. The AI rows of [Browsers: what works where](BROWSERS.md#the-matrix) say which part works in which version. Without the flag, a tool that needs a missing part uses the Prompt API instead, when that one is there. Origin trials do not work in a file opened from your disk; use the flag there.

**Specs**

| | Chrome | Edge |
|---|---|---|
| Model | Gemini Nano (size changes with updates; see `chrome://on-device-internals`) | Aion Instruct, 2.3 billion parameters (see `edge://on-device-internals`) |
| Operating system | Windows 10 or 11, macOS 13 or later, Linux, ChromeOS on Chromebook Plus | Windows 10 or 11, macOS 13.3 or later, Linux x64 with Vulkan drivers from Edge 159 |
| Free disk space | At least 22 GB on the disk of your browser profile (the model is removed below 10 GB) | At least 20 GB (the model is removed below 5 GB) |
| Graphics card or memory | A graphics card with more than 4 GB of memory, or 16 GB of memory and 4 processor cores | A graphics card with 3 GB of memory or more; `edge://on-device-internals` must say performance class *Medium* or higher |
| Phones and tablets | No (Android, iPhone, iPad: not supported) | No |
| First download | A few gigabytes (the exact size is not published), once per browser profile, shared by every website. Several minutes on a fast connection; not on a metered connection. Models unused for 45 days are removed from Chrome 160 | The same; in Edge, turn on *Settings › Copilot and AI › On-device AI (All menus)* (off by default in Canary, Dev and Beta; the flag turns it on) |
| Memory of the model (input quota) | A few thousand words of instructions and text per request. The editor measures it (`inputQuota`, `measureInputUsage`), sends only the current slide or the titles, and reads long texts in parts of about 3,500 letters | The same way |
| Languages | Prompt API: English, Spanish, Japanese, German and French. **Not Dutch**: a Dutch task is asked in English with the instruction to answer in Dutch, and may come out less well. Translator: Dutch, French and English (and many more) | Not listed by Microsoft. Try it: *On-device AI…* says *Not available … for Dutch* when a part refuses a language |
| Speed | Not measured here (the test browser had no model). Expect a few seconds before the first answer (the model loads), then seconds for a short rewrite and about a minute to proofread a 40-slide deck; slower without a graphics card | Not measured |
| Works from a local file | Yes: checked in Chrome 158 with a file opened from disk (`file://`): the Prompt API, Summarizer, Translator and Language Detector are there. The download itself was not tested | Not tested |

**Quality limits.** These are small models. They make up facts, numbers and names, and miss mistakes. Read every result before you accept it. Edge marks its generated text with an invisible watermark. A model can refuse a task or answer in the wrong language: press **Try again**.

**Privacy.** Everything runs in the browser on this computer. Nothing you select, type or show the AI is sent to Google, Microsoft or anyone else. Nothing is stored in the presentation except what you accept.

### Claude, Codex, Gemini CLI and Antigravity

*Help › Use with an AI assistant… (All menus)* shows how to add this file's skill to an AI assistant on your computer or in the Claude app. With the skill, the assistant can translate the deck, add slides or fix notes, and check the file afterwards.

- **A tab per assistant.** Claude app, Claude Code, Codex, Gemini CLI and Antigravity. Each tab has numbered steps and its one command, with **Copy**.
- **Save the skill (.zip).** Saves `animated-presentation-skill.zip`: the skill this file carries, made in the browser without internet. The Claude app takes it as an upload; the other assistants can unzip it into their skills folder. For a file you got from someone else, install the skill from GitHub instead.
- **First prompt.** A ready prompt that names the open file, with **Copy**.

![Use with an AI assistant](editor-ai-skill.png)

Every command, and where to unzip the skill without internet: [Use the skill with an AI assistant](AI-ASSISTANTS.md).

## 18. Settings

Press **S**, click the gear, or click **Settings** in the presenter view. Settings are saved **in this browser, on this computer**.

**Pages.** Settings has seven pages: **Quick** first, then one per task. The list on the left shows one page at a time (on a phone, tabs along the top):

| Page | What is on it |
|---|---|
| **Quick** | Tiles like a control centre, all in view without scrolling (also on a phone): in your file Language (of the slides: its name for a screen reader and its tooltip say so), Captions, Light or dark (Auto, Light, Dark; the named themes are on Look), Easy reading, Calm motion, Talk length, Rehearsals, Tech check and Print and PDF; in a copy for viewing Talk version (first, when the file has versions), Language, Captions, Light or dark, Word size (A− *Aa* A+, the sample at the size of the words, on a phone), Easy reading, Calm motion, Read aloud, Reading view (not on an upright phone: the words are under the slide already) and My notes. The tiles read in the same order on screen as with the arrow keys and a screen reader. On a short phone the tiles get smaller; on a phone lying down three stand in a row and **All settings** is left out (the page list is beside). After Easy reading the Theme tile says *High contrast · Easy reading*; Calm motion held on by the device says *On (device)*. A switch tile turns the setting at once (with the usual **Undo**), the others open their card. Easy reading is a switch too: off puts back the theme and motion you had before. Quick shows no chips above its tiles (the tiles say the same); the other pages do. On a big screen (from 2560 x 1440, and more at 4K) Settings and the editor grow with it, and every tile keeps its line. The arrow keys move between the tiles; **All settings ›** goes on to the pages. Settings opens on Quick each time |
| **Talk** | Language of the slides, talk version, **Talk length** (with *Time per slide, plans and exports* folded), rehearsals, reading view and notes. Narrated and booth play: narrated presenting, play by itself (booth mode) |
| **Screens and devices** | Connect, Tech check, clicker, projector check. Phone remote and devices: phone as remote, Stream Deck and Logitech Spotlight |
| **Voice and captions** | Live captions (language, microphone, offline download), translated captions, transcript, next slide by voice, read aloud, on-device models. Caption timing and place: pause, place, size and rows |
| **Look** | Theme and colours (ten themes, and **Light or dark: Auto (match the system)**, the same choice as **Auto** under *Light or dark* in Quick: a light and a dark theme that follow the light or dark mode of your device, a sun and a moon on their tiles; pick a tile to change its side; a save writes the one theme your device's mode shows at that moment into the file and says so, and Match the system stays on in this browser), spotlight, calm motion |
| **Sharing and print** | Print, handout and PDF; Save a copy with these settings; import a settings file |
| **Advanced** | What this browser keeps (with **Reset everything kept in this browser**, which in a copy for viewing also forgets your place in the talk and the slides seen), one-key shortcuts, slide layouts, texts |

Each card says what it does in one short line; the rest is in its closed **How it works** fold, under the card's controls. In a copy for viewing the cards speak to a viewer (for example *Live captions*: captions of what is said in the room, from this device's microphone). Each page shows its most used cards first. Rare cards wait in a closed fold at the end of the page: *Narrated and booth play* (Talk), *Phone remote and devices* (Screens and devices) and *Caption timing and place* (Voice and captions).

**Settings after a slide-language change.** Changing the slide language reloads the page; Settings opens again by itself, on the same page, so you see the change at once. **Tab** starts at Close, then the chips, Find a setting, the page list and the page.

**What's on now.** The chips under the title show the main settings at a glance: talk length, captions and theme. They also show the talk version, the slide language, calm motion and what this browser keeps, when these are not the usual. Press a chip to go to its card; the *Captions* and *Calm motion* chips are the switches themselves (a small track shows On or Off, and the usual **Undo** message follows). A red dot means something needs you, such as captions that are on but need a download.

**State on each card.** Each card shows its state next to its title, such as *Off*, *On · English*, *15 min* or *Your own keys*.

**Find a setting.** Settings opens with the keyboard in this field (on a computer), with the caret and a neutral border; the accent ring comes with the first key or a Tab back to it. It shows the matching cards from every page, under their page name. When the words are in one switch or choice, only that row shows, and it works right there. **↓ ↑** move through the results and **Enter** uses the one marked: a switch turns over, a button is pressed, a list or slider gets the keyboard. The results stay. **Enter** on a whole card goes to it; on a card that is one switch (*Calm motion*) it turns the switch. The best match is marked first: a setting or theme named by the words (*light* marks the *Light* theme) comes before a card that only mentions them. Each theme is a result of its own. Cards named by the words come first, and the words are marked where they are found. On a phone the title and the search fold away while the page scrolls; the magnifier brings the search back. Every change in Settings shows a message such as *Theme and colours: Dark* with **Undo**, which puts the value before back The message sits in a strip at the foot of Settings, never over a card. When the words match no card but name a key of the talk, the search says which key (*White screen: press W*). In a very low window (a page zoomed to 200%) the title, the page tabs, the magnifier and Close share one row, and the search waits behind the magnifier. The Voice and captions page has its own **Reset** for the captions' language, pause, place, size, rows and translations. Common words in English, Dutch or French also work, such as *teleprompter*, *QR* or *second screen*. Accents do not matter. **/** goes to the field from anywhere in Settings; while it is empty it offers *Before a talk*: **Tech check**, **Rehearsals** and **Live captions**, one click each. **Esc** empties it.

**Reset.** Four pages have one reset button at the bottom that says what it puts back: **Reset times and talk length** (Talk), **Forget clicker keys** (Screens and devices), **Reset voice and captions** (the captions' language, pause, place, size, rows and translations) and **Reset the look** (theme, colours, spotlight and calm motion). *Settings › Advanced › Kept in this browser*, the last card of Advanced, says what this browser keeps of its own; **Reset everything kept in this browser** puts the file's values back after a question.

**Themes.** Themes are small previews: point at one to see it on the slides, click to keep it. **Customise colours and fonts…** opens the single colours, palette suggestions and font pairings. It opens by itself once you changed a colour. In the editor, fonts are set in *All slides › Fonts*; Settings links there.

![Settings panel](settings-panel.png)

| Setting | What it does |
|---|---|
| Language of the slides (Talk) | The language shown to everyone |
| Talk version (Talk) | The version of the talk to present. In a file with the editor, **Open Talk versions in the editor** makes or changes them |
| Talk length (Talk) | **Talk length** in minutes. *Time per slide, plans and exports*: type `1:30` or `90` per slide, **Plan from** (this talk, rehearsals) › **Use as the plan**, **Export time plan**, **Export realized times** (Excel CSV or JSON) |
| Rehearsals (Talk) | Record every run, record my voice, coach me, show the report |
| Narrated presenting (Talk › Narrated and booth play) | **Play narrated** |
| Play by itself (Talk › Narrated and booth play) | Booth mode: seconds per slide, **Start booth mode** |
| Connect (Screens and devices) | Screens, windows, phone, clicker, devices, microphone |
| Tech check (Screens and devices) | A test before the talk |
| Clicker (Screens and devices) | **Set up a clicker**, **Test the buttons**; **Forget clicker keys** at the bottom of the page |
| Projector check (Screens and devices) | Preview slides as a projector shows them |
| Phone as remote (Screens and devices › Phone remote and devices) | **Pair a phone…**, **Use this device as the remote** |
| Stream Deck and Logitech Spotlight (Screens and devices › Phone remote and devices) | **Connect a device…**, **Device diagnostics** |
| Reading view and notes (Talk) | **Open the reading view**, **My notes…**, **At high zoom: words beside the slide** |
| Live captions (Voice and captions) | On or off, the language you speak, the microphone, the offline download |
| Translated captions, Transcript, Next slide by voice, Read aloud and voice (Voice and captions) | See *Live captions* below and *Read aloud* |
| On-device models (Voice and captions) | What runs on this computer (speech, translation, AI) and what still needs a download |
| Theme and colours (Look) | Pick a theme; change each colour in a colour picker with an AA contrast badge; get palette suggestions from one accent colour; pick a font pairing; watch a live mini slide; **Save as theme**, **Reset colours**, **Export theme**. A line "2 colours are hard to read" with **Fix** moves them to the nearest readable colour. The panel itself always stays readable |
| Spotlight (Look) | Circle size and darkness, and the self-showing spotlight |
| Calm motion (Look) | Stops endless decorative movement |
| Print, handout and PDF (Sharing and print) | Slides, handout with notes, cue sheet, **Print on white**, and the drawings buttons when the file has no presenter view |
| Presentation file (Sharing and print) | **Save a copy with these settings** |
| Import a settings file (Sharing and print) | **Import a file…**: a time plan, realized times, a theme or a texts file |
| One-key shortcuts (Advanced) | **Shortcuts with one letter or number** on or off |
| Slide layouts (Advanced) | **Browse all slide layouts**: the hidden layouts after the last slide (or `?templates=1`) |
| Texts (Advanced) | **Export texts**, **Undo all text changes** |

### What needs internet

Everything works offline, except the options with a small globe mark. **Needs internet** means each use goes online. **Internet for the first download** means it goes online once, then works offline. While your computer is offline, a **Needs internet** mark turns red and its action says why it cannot run.

- **Live captions** through the browser's speech service: Needs internet. Once the language is downloaded, they run offline (the mark goes away).
- **Download of a caption language, a translation language or the on-device AI model** (every item of the AI menu): Internet for the first download.
- **AI › On-device AI… › Local model › Download a model** (All menus): Internet for the first download. The model and its runtime pack then stay in this browser and work offline.
- **Read aloud with an online voice** (the voice list says *Needs internet*): offline, a voice on this device is used instead.
- **Insert › Icon from the library › More icons online**: Needs internet.
- **Insert › Picture from the web**: Needs internet. Once inserted, the picture is in the file and works offline.
- **A web address on an element, and a QR code** (Element tab): Needs internet to open the page, for you or the audience.
- **Phone as remote** needs no internet: the phone and the computer only need the same network.

**Behind a company network or proxy.** The browser itself downloads the languages and the AI model, and it reaches its speech service through its own connection. The page cannot change that connection. A company network or proxy may block it. Then a download shows *No progress for a while* or *The download failed*, with what to try and a **Try again** button. Try another network (a phone hotspot), ask IT to allow the browser's component downloads, or open `chrome://on-device-internals` to see the state. When the speech service is blocked, the captions switch to your computer if the language is downloaded; otherwise they say so once and try again by themselves, waiting longer each time. A translation that is not ready never stops the captions: they show the spoken words.

### Live captions

**Live captions** (*Settings › Voice and captions*) turn the words from your microphone into captions. They run on your computer when the browser can. Otherwise they send your microphone sound to Google or Microsoft: then do not use them for confidential talks.

**Offline captions.** In Chrome 139 or later, the browser can recognise speech on your computer (Edge only in its Canary and Dev versions, with a flag; see [Browsers](BROWSERS.md)). Then nothing leaves the computer and captions keep working without internet. *Settings › Voice and captions* shows the state for the language you speak:

| State | Meaning |
|---|---|
| Works offline (already downloaded) | The language is on this computer; it is reused by every presentation |
| Download … for offline use | Press the button once, while you have internet |
| Needs internet | This browser cannot do this language on your computer (in tests, Chrome 158 had French and English but not Dutch); the captions use the browser's speech service |
| State unknown: try the download | The browser gave no clear answer. **Try to download** asks it anyway and says what happened |

Under the state, a small line says what the browser itself answered, for example *Chrome says: unavailable for nl-BE, nl-NL, nl*.

**While you present** the presenter view shows a **Live captions** row: *Works offline – on this computer*, *Offline – on this computer*, *Through the internet* or *Paused*.
- **Computer first.** Captions use your computer first. If they run through the internet and the connection drops (or the speech service fails), they switch to your computer at once and keep the line on screen. When the connection comes back they stay on your computer.
- **Not downloaded.** A language that is not downloaded pauses until the connection is back. You get one message with a download button.

**The slides follow your voice.** While live captions run, the sentence of your notes that you are saying lights up in the presenter view and stays in view; the teleprompter scrolls with your words instead of the clock. After the last note line of a slide or click, a quiet **Next?** appears next to *Notes*: it never moves on by itself. To move on by voice, tick **Say a phrase for Next** (*Settings › Voice and captions › Next slide by voice*) (off by default; default phrase *next slide*, *volgende dia* or *diapositive suivante*, or type your own): say it, then pause.

**Caption timing and place.** This card is in the *More caption settings* fold of *Settings › Voice and captions*:
- **New line after a pause.** After a pause (2 seconds; 1 to 5), the next words start a new line, so sentences never run on from the last one.
- **Hide um and uh.** Leaves hesitations (um, uh, euh, ehm, hmm) out of the captions and their translations. The Presenter Coach still counts them in a rehearsal.
- **Place.** *Bottom of the slide* (default) or *Top of the slide*. The slide always keeps its full size: the captions lie over it on a dark band that stays readable. When the window has an empty band above or below the slide, high enough for the captions, they go there instead. The same holds in the presenter view, the reading view and the broadcast overlay. In that band the words are set larger, so they stay readable on a phone or a 4:3 screen. The place is chosen once per line: the box never jumps mid-sentence.
- **Size and rows.** *Place*, *Caption size* and *Rows per language* sit right under *Live captions*, with a sample caption line that grows and shrinks with the size you pick. *Caption size* is *Small*, *Medium* (default), *Large* or *Extra large*; the same size shows in the audience window, the narrated copy, the broadcast overlay and the reading view, and you can change it while presenting with the *A−* and *A+* buttons on the caption box (they show for 4 seconds when captions start, then on hover, or on a tap on a touch screen; they keep one size on screen, at least 44 px on a touch screen, with the size's name between them) or with the **[** and **]** keys, which show the buttons and the name for a moment. *Rows per language* is *2 rows* (default) or *1 row*: when a language needs more, its oldest row goes. New words fade in, and a full box rolls up a row at a time, never a word at a time.
- **Translated captions.** In Chrome 144 or later or Edge 148 or later on a computer, tick up to two languages (Dutch, French, English and the presentation's own languages). The browser translates on your computer, while you speak. Your words and their translation appear together: each translation sits under the words it translates, with a small language tag, in the audience window, the reading view and the broadcast overlay. Your newest words wait a moment (at most 0.6 seconds) for their translation; with a slow translation they show sooner, with the last translation under them. In the reading view, a viewer picks **Captions: All languages** or one language.
  - **States.** Each language says *already downloaded*, *downloads once when you tick it*, or the download progress. A language that can be downloaded has a **Download** button (it is ticked too when there is room). Languages the browser cannot translate are hidden, with a note and the browser's own answer. Offline, languages not downloaded yet are hidden too.
  - **One language per click.** The browser gets each language ready only after a click or key press, one language each time. With languages ticked, the page asks at start-up, so your first presses (→ on the title slide) get them ready before the captions start.
  - **Not translated yet.** A translation that still reads exactly like your words shows "…" under its language tag until the real translation comes.
  - **Show only the translation** never shows your own words, not even the first ones. Until the translation is ready, a small pulsing dot shows that you are being heard.

**Keep a transcript.** Tick **Keep a transcript** (*Settings › Voice and captions › Transcript*) (off by default). Each line you say is then kept with its time from the start of the talk, its slide and click, and its translations. It is kept in this browser only, written line by line, so a reload mid-talk loses nothing: the transcript goes on where it stopped. With the option on, listening starts by itself when the talk starts (the presenter's clock, a rehearsal or a take).
- **Without captions on screen.** Untick **Show captions on the slide**: your words are still heard, translated and kept, but nothing shows. The presenter view then shows a **Transcript** row with a red dot (*Microphone on · captions hidden*) and the number of lines kept.
- **Export subtitles…** At the end of the talk a message offers it, and the presenter view's Transcript row has the button. One click saves a zip file with every language as WebVTT (`.vtt`) and SubRip (`.srt`): at most two lines of about 42 characters, timed to the talk.
- **Transcripts…** (in Settings and in the presenter view's row) lists every transcript. Pick one and a language, search, and correct a line by typing in it. *Save this language* saves one file as `.vtt`, `.srt` or plain text (`.txt`, by slide). *Delete* removes it from this browser.
- **In the editor** (**Ctrl+K**, *Transcripts* or *Export subtitles*), **Keep in the file** puts a transcript into the presentation (one undo step). Copies for the audience, for review and narrated copies leave it out. **Captions for the narration** gives each narrated slide without captions the words you said on it, timed from when the slide came. Check the timing in the Narration window.

**On-device models.** The fold **On-device models** under the captions lists every model this page can use: speech recognition per language and region, translation per language pair, language detection and the AI models per language. Each row shows the state (*Ready*, *Can be downloaded*, *Downloading 40%*, *Not available in this browser*), the browser's own answer, and a **Download** or **Try to download** button. The editor's *AI › On-device AI… (All menus)* window has the same list. The list starts folded (*Show the list*); the browser's own names and answers show only after you press **Details**. Chrome downloads one model at a time: a **Download** pressed while another runs says *Waiting for the other download* and starts by itself (if the browser then wants a fresh click, the row says *Press Download again*). Language model, Summaries, Writing, Rewriting and Proofreading are one Gemini Nano download, so they all show its progress. *Chrome has no on-device model for this language yet* means the browser has none for that language (captions then use the internet). A note under the table gives the disk and GPU Gemini Nano needs. The rows are grouped (speech, translation, language detection, Gemini Nano); each group has one button (**Download for these languages**, then **Download next (2 left)**) that starts the next model of the group on each press, because Chrome makes one model per click; the Gemini Nano button disappears while its one download runs, and a running download shows a thin bar with **Cancel** (a waiting one has **Remove**). The list shows nl, fr, en and the deck's languages; **Show all languages** adds more.

**Before the talk.** Open the presentation on the presenting laptop while it has internet. Run the **Tech check** (its **Captions offline** step offers **Download now**), or press the download buttons in Settings. Downloads are kept per browser profile, so do it in the browser you present with. It also works from the local Presentation.html file. Other browsers (Firefox, Safari) keep the captions as before, or show none.

## 19. Keys

Presenting:

| Key | What it does |
|---|---|
| → ↓ PageDown Space Enter | Next (animation step or slide) |
| ← ↑ PageUp Backspace | Back |
| Home / End | First / last slide |
| 1–9, then Enter | Go to that slide number |
| Ctrl+K | Go to a slide or a setting (a box: type words or a number) |
| 1 to 9 | Choose a quiz answer (only in a narrated lesson copy; in a normal deck these keys do nothing, on purpose) |
| F | Full screen on and off |
| F5 | Full screen, as in PowerPoint |
| B or . | Black screen (again: back) |
| Alt+D | Say the words of this slide (for a screen reader) |
| Alt+L | Listen to this slide (presenter view): the browser's voice reads its title, words and notes into your ears (again or Esc: stop) |
| Alt+R | Read the words under or beside the slide aloud (phone view and high zoom; Space pauses), else the slide itself |
| W | White screen (again: back) |
| Ctrl (held) or Ctrl+L | Laser pointer (Esc: off) |
| H or Shift+H | Hold screen for the audience (presenter view; again: back to the slide). In a copy without the presenter view, H is still the highlighter |
| P | Presenter view (again: reopen the audience window) |
| L | Spotlight |
| Z | Zoom |
| + / − or mouse wheel | Spotlight or zoom bigger / smaller |
| D | Pen (again: stop) |
| Shift+D | Highlighter (works everywhere; H holds in the presenter view, and in a copy without it H is still the highlighter) |
| X | Wipe the drawing on this slide |
| V | Your camera on the slides (again: off) |
| C | Chapters. On a slide with captions: captions (use Shift+C for chapters) |
| K or ? | Key list. On a slide with a video, K plays or pauses it (use ?) |
| G | All slides as pictures (presenter view) |
| T | Texts (presenter view) |
| Ctrl+F or / | Find a slide privately (presenter view) |
| N / R | My notes / bookmark (view-only copy and reading view) |
| S | Settings |
| E | Editor |
| M | Animations on or off (only when Windows reduces motion) |
| Esc | End spotlight and zoom; close the presenter view |

Editor:

| Key | What it does |
|---|---|
| Ctrl+S / Ctrl+Shift+S | Save into this file / save as a new file |
| Ctrl+Z / Ctrl+Y | Undo / redo |
| Ctrl+C, Ctrl+X, Ctrl+V | Copy, cut, paste (an element, an image or text) |
| Ctrl+D | Duplicate the selected element |
| Ctrl+Shift+D | Duplicate this slide |
| Ctrl+M | New slide after this one (choose its layout), also while typing in a slide text; Shift+Ctrl+M before it; Insert in the slide list; Alt+click a + between slides: the layout above at once, Shift+click: a new chapter |
| Delete | Delete the selected element |
| Enter or F2 | Type in the selected text |
| Enter / Shift+Enter | Finish the text / new line |
| Esc | Close menu or window, deselect, close the editor |
| F5 | Present from this slide |
| F10 or Alt alone / Shift+F10 | Go to the menu bar (← → menus, ↓ opens) / open the right-click menu (the menu key too) |
| Alt+T | Go to the button of the message on screen (for example "Present with presenter view") |
| / or Ctrl+K (Ctrl+Shift+P too) | Find any action; go to a slide by its number or the words of its title. Enter runs the first row: an exact name comes first, everyday phrases find their command (*shorter version*, *add picture*, *create my talk*), an Insert before a choice that changes the selected element (type *change to circle* for that), and a greyed row that fits best says what it needs instead of running something else |
| F6 / Shift+F6 | The keyboard to the next / previous part: slide, slide list, panel, menu bar |
| Ctrl+F or Ctrl+H | Find and replace text. With the Replace row open, Tab goes from *Find* to *Replace with*, then Replace and Replace all, then the options |
| Ctrl+Alt+Enter | Replace all (in Find and replace) |
| Ctrl+P | Print or save as PDF |
| Ctrl+Alt+N | Show or hide the speaker notes under the slide |
| F11 | Full screen on or off |
| F7 (Shift+F7) | Check spelling: next (previous) text, from the slide you are on; Esc stops |
| ? | List of editor keys |
| Tab / Shift+Tab | Select next / previous element |
| Ctrl+A | Select every element placed freely on the slide (in the slide list: every slide) |
| Ctrl+Space | Keep the selected element, Tab to another, Ctrl+Space again: several selected without the mouse (on a kept one: let it go; Esc lets them all go). The status bar says how many and the box round them. If the system takes Cmd+Space on a Mac, use Shift+click |
| Ctrl+Alt+L | Lock or unlock the selected element. The message about a locked element has an Unlock button too. On a Mac the system or browser may take Cmd+Option+L: use *Lock* in the Arrange menu or the Layers tab |
| Alt+↑ | Select the block that holds it |
| Arrows (Shift) | Move a freely placed element 1% of the slide (5%) |
| Ctrl+Shift+arrows | Move a freely placed element 1 px |
| Ctrl+↑ / Ctrl+↓ | Move the element up / down |
| Alt+← / → (Alt+Shift) | Turn a freely placed element 15° (1°) |
| Shift+click | Select several elements |
| Space + drag, middle mouse button | Move a zoomed slide around |
| Alt while dragging | Place without snapping |
| Ctrl or Alt at the start of a drag | Copy any element (a block of the layout too); Ctrl+D then repeats the distance |
| Ctrl+] / Ctrl+[ (with Shift) | One layer forward / back (to front / to back) |
| Ctrl+G / Ctrl+Shift+G | Group / ungroup |
| Ctrl+Alt+C / Ctrl+Alt+V | Copy / paste style |
| Ctrl+Shift+L / E / R | Text left / centred / right |
| Ctrl+Shift+. / Ctrl+Shift+, | Text bigger / smaller |
| Ctrl+Shift+F | Focus mode: only the slide (Esc brings the panels back) |
| Page Up / Page Down | Previous / next slide |
| O | Overview of all slides |
| T | Timeline |
| G | Show the grid |
| Ctrl + / Ctrl − / Ctrl+0 | Zoom in / out / fit |
| Shift+2 / Shift+1 | Zoom to selection / whole slide |
| Right-click | Menu: copy, paste, front, back, lock and more |

In the slide list (a slide in focus):

| Key | What it does |
|---|---|
| ↑ ↓ Home End | Go to another slide |
| Shift+↑ / ↓, Ctrl+Space | Select a range of slides; select or drop this slide |
| Ctrl+A | Select every slide |
| Ctrl+C / Ctrl+X / Ctrl+V | Copy, cut or paste the selected slides; they are pasted after the last selected slide (the open one when none is picked), one undo step each |
| Alt+↑ / ↓ | Move the selected slides up or down |
| Ctrl+D | Duplicate the selected slides |
| Delete | Delete the selected slides (Ctrl+Z brings them back) |
| Insert or Ctrl+M | New slide after this one (Shift+Ctrl+M: before it) |
| ← / →, F2 | Fold or open the chapter; rename it |
| Enter | Go to the slide (the keyboard goes to the slide area) |

Full list: *Help › Keyboard shortcuts* (**?**) in the editor, **?** while presenting.

Extra windows and copies:

| Where | Keys |
|---|---|
| Teleprompter | **Space**, **Enter** or **PageDown** pause or resume. **Up** and **Down** move the text. **+** and **−** change the size. **[** and **]** set the side margins. **M** mirrors the text for glass. **A** switches between rehearsed pace and manual speed (**,** and **.** change it). **Home** starts the passage again |
| Reading view | **P** pause following or back to live. **+** and **−** text size. **T** colours. **A** read aloud. **N** note, **R** bookmark |
| Operator window | **Space**, **Enter** or **A** answer the most urgent cue |
| Broadcast overlay | **B** background colour. **G** safe areas. **A** move the lower third |
| Narrated copy | **Space** pause. **T** transcript. **C** hide captions. **1** to **9** choose a quiz answer |

## 20. Troubleshooting

- **The editor does not open.** Close the audience window first. The editor does not open while it is open. The message has a button, *Close it and edit*, that does both.
- **A message says a part of the file cannot be read.** A hand edit broke one of the file's data blocks (pictures, interface texts, themes, animations, text styles, tables or blocks), for example a missing quote or an extra comma. The presentation runs without it, and every save keeps that part exactly as it is, so nothing is lost. Fix it in a text editor; `deck.py validate` names the block and the place.
- **Save asks for a file every time.** Pick **this same file** the first time. In other browsers than Chrome and Edge, Save downloads the file.
- **Save says the file changed.** Another copy or tool changed it. Choose the file, replace it, or save a new file.
- **Animations do not play.** If Windows has animation effects turned off, press **M** to turn them on.
- **A slide's script fails.** Next and Back still work.
- **A link to a slide opens the first slide.** The address names a slide that is not there (renamed or deleted): a message says *No slide is named …*.
- **P, F5 or Rehearse asks a question first.** The tab still holds the example (or a talk you have not saved there). Save, open the preview tab, or open your saved file, as the question offers.
- **The page shows only *No slides yet*.** The file has no slides. Press **E** and add one with **+ New slide**. The presenter view opens once there is a slide.
- **The audience window is blank or late.** It starts black and then shows the talk exactly. If it says *Waiting for the presenter window*, wait a few seconds. Use **Resync** in the check row.
- **A change does not show on the projector.** Texts and pictures you change in the presenter view stay in this browser. Use **Save a copy with these settings** to keep them.
- **My drafts are gone.** Drafts are per browser and file version. A private window keeps none. Drafts of older versions go after 30 days.
- **My settings are missing on another computer.** Settings live in the browser. Use **Save a copy with these settings**, or export and import the settings files.
- **The microphone is blocked.** The browser asks only when you press Record or start a voice rehearsal. Allow it in the address bar.
- **No sound in a narrated copy.** Press **Start** first: browsers need a click before they play sound.
- **The screen dims.** It does not while the presentation is open.
- **Slide templates are missing.** Add `?templates=1` to the address.
- **No internet.** Everything works offline. The fonts and pictures are inside the file.
- **No download button for captions, translations or AI.** Open *Settings › Voice and captions › On-device models* (or *AI › On-device AI… (All menus) › Every on-device model* in the editor). It lists each model with the browser's own answer and a **Download** button where one is possible. *Not available in this browser* is the browser's answer, not a fault of the file: Chrome 158 has no Dutch speech recognition and no Dutch Prompt API on the computer. The AI window then offers **Download (English)**: the same model, usable for English and French. A stuck download: see `chrome://on-device-internals`.
