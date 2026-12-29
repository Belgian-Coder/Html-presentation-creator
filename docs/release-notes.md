# Release notes

What changed in `Presentation.html` and the skill for AI assistants, newest first. Your saved talks are files of their own: they keep working and do not change.

## 1.0.30 (29 December 2026)

- Editor on a phone or tablet: the Speaker notes box grows with its words, so no line is cut in half.
- Settings, Rehearsals: Start rehearsal looks like the main button also when there are saved runs.
- The editor opens sooner the first time, and the notes row no longer appears late.

## 1.0.29 (29 December 2026)

- Rehearsals: the Start rehearsal button stays when there are saved runs.

## 1.0.28 (29 December 2026)

- Rehearsals: a line says what the bars on the slide cards mean, and on a phone the compared run's date is no longer cut off.
- Browser checks of the skill end with an error at once when the page crashes or closes, in place of waiting.
- Rehearsals: a speaker's plan, last run and average cover the same slides, and the line says how many when the last run did not reach them all.
- French non-breaking spaces stay when a chapter is renamed or a translation is imported.

## 1.0.27 (29 December 2026)

- Presenter view: the rehearsal comparison and its Skip button no longer cover the pace, and the planned total comes back for a talk version without a rehearsal.

## 1.0.26 (29 December 2026)

- The *All slides* list on a phone shows slide 7's preset buttons once, no longer printed over each other.
- *New slide*: the ten layout categories fit on one row on a laptop screen.
- *Earlier versions*: when another window replaced or removed a version, you are told and the list redraws; a list you closed stays closed.
- The skill's `deck.py` works again on the newest Python versions.
- French translations keep their non-breaking spaces in slide titles, picture descriptions and chart callouts, and a new slide joins its chapter.

## 1.0.25 (28 December 2026)

Fewer faults in sharing, translation, captions and rehearsal, and *Compare versions* names each slide by its own heading.

- Translating, sharing, captions, rehearsal recordings and tables have fewer small faults.
- A failed Stream Deck connection can be tried again and pasted quotes stay. While a narration is still being saved, a copy that would hold it is refused with a message: it does not wait, so save it again.
- Deleting the talk version you chose in Share and export keeps the backup slides left out.
- Slides imported from another talk keep the right link to their data table.
- Talk versions, **Compare**: each row shows the heading of the slide instead of the chapter name.

## 1.0.24 (28 December 2026)

Saved copies, recordings and imports lose fewer things and leak none of the slides you leave out.

- Saving and copies keep picture swaps and pinned versions, and keep the chosen length of a talk version.
- A copy of selected slides leaves out the data, table rows and speaker names of the other slides.
- Camera recordings in progress cannot be saved over or deleted, and OBS and take failures recover.
- *Video* and *Record a take* follow **Include backup slides**.
- Word and PowerPoint imports keep content in place, work without a title and say when a picture is too large.
- Phone pairing and pasted notes are size-limited and keep your words.
- Copied tables keep their styles, edited SVG keeps showing, and slide scripts work again on return.
- AI helpers use only local pictures for alt text and keep your own edits during translation.
- On a Mac the key list shows Ctrl+L for the laser pointer.
- The **History** button shows a clock.

## 1.0.23 (27 December 2026)

The operator window, *Share and export* and *Go to* are easier for a first-time user.

- Operator window: on wide screens, the cue card with **GO** comes first, so it shows without scrolling.
- *Share and export*: PowerPoint is named in the card title, and the slide choice and cards come first.
- **Translate everything** is hidden when nothing is left to translate.
- *Go to* on a touch screen no longer shows keyboard keys beside settings.

## 1.0.22 (26 December 2026)

*Record a take* can pause and counts down, and takes, *Set up OBS* and *Find* lose a set of faults.

- *Record a take*: you can pause a recording and resume it.
- *Record a take* counts 3, 2, 1 before it records.
- *Record a take*: **Esc** closes Settings or the key list and the recording goes on.
- *Record a take*: retakes, takes open in two tabs and failed saves no longer lose or bring back an ending.
- *Record a take*: a retake that cannot start stops the screen share and the microphone.
- **Set up OBS** lists what is left to do, one line each.
- **Set up OBS** moves the camera to the slide on show, and never moves a source in another OBS.
- **Set up OBS** tells you when the camera of an earlier scene stays behind.
- *Find* with a translation shown marks only what it counts, and stays fast on long notes.
- Editing a translated literal-code block keeps its original words.
- Importing no longer drops an element's language.

## 1.0.21 (26 December 2026)

*Record a take* is safer and clearer, and *Set up OBS* handles overlapping camera openings.

- An imported slide can no longer hide a script or outside styling in a translation.
- *Record a take*: a second take tab opened during a retake leaves the old ending in place until the retake is done.
- *Record a take*: **Enter** and **Space** press the button you are on, instead of going to the next slide.
- *Record a take*'s list names each slide by its own heading, not its chapter.
- *Record a take*: *Retake from here* asks first when slides recorded after it would be replaced.
- A take you open again records on at its size, and a vertical one with its word close-ups.
- While recording, **Esc** first ends zoom, the pen or the spotlight; the next **Esc** stops.
- Importing a style that has url( inside a text keeps its rules, and a very long run of spaces no longer hangs the editor.
- An imported drawing's animations ask the internet for nothing.
- **Set up OBS** fills every camera opening: when openings overlap, the camera on top follows the slide on show.
- *Find* with a translation shown also marks words you just typed over an untranslated text.
- *Record a take* says *Starting…* until video really records, so you do not speak too early.
- The *Record a take* tab looks right from the start; its card and bar showed without styling for some seconds.

## 1.0.20 (26 December 2026)

Imported files are cleaned more strictly, and *Set up OBS*, *Add me later* and *Find* work better.

- An imported or pasted style or drawing can no longer ask the internet through more spellings of a picture address, and its style rules stay inside their own element.
- A copy for the audience no longer keeps private words that sit in unusual hand-written translations (also with `deck.py export`).
- **Set up OBS** copes better with a lost link, a closed window, a renamed scene or source and a zoomed window, and keeps your picked scene and corner marks. It was still tested only with stand-ins.
- On a slide with the camera in a corner, the camera now appears in the scene **Set up OBS** makes.
- During a demo, the audience window no longer misses a camera change, and a queued scene switch is not sent during **Hold**.
- *First steps*: **Write the title** puts the cursor in the title with its words selected.
- **Present with OBS:** *Save the list* (Add me later) in the presenter view saves the list again.
- *Find* with a translation shown marks the word that *Replace* changes, also in a list point you just added.

## 1.0.19 (25 December 2026)

*Link with OBS* gets **Set up OBS** on Windows, and several privacy, OBS, demo and editor faults are fixed.

- The first tour tip on New slide is wider: on a large screen it stands beside the slide list and reads in one go.
- A pasted or imported picture can no longer put a script into your saved file through its style rules.
- A reusable block from another file can no longer run a script through its style rules.
- A copy for the audience no longer keeps comments that sit inside a translation (also with `deck.py export`).
- The presenter view of a talk with backup slides only, *Find* in a translated chart, a made-up theme file and `build.py --extract` no longer go wrong.
- During a demo, a camera switched on in the audience window shows its buttons at once. **C** there reacts right away.
- *Link with OBS*: a scene you remove, or rename and make again, during the talk works as expected.
- *Link with OBS* no longer switches the OBS scene while the audience sees **Hold**.
- *Link with OBS* has **Set up OBS** (Windows): one press makes a new scene with the slides window, the colour key and your camera. It was tested only with stand-ins and has not captured a real window or webcam yet.
- Saving the HTML of a reusable block, or bringing a block from another talk, keeps the style rules it carries.

## 1.0.18 (25 December 2026)

Fields no longer zoom the page on an iPhone or iPad, and *Link with OBS* follows scene changes and has larger fields.

- On an iPhone or iPad, tapping a field of the editor, its windows or the presenter view no longer zooms the page.
- *Link with OBS*: larger fields in the look of the slides, and it says where OBS shows the password.
- *Link with OBS* follows scenes you rename or remove in OBS, shows new scenes at once and no longer offers groups.
- During a demo without a camera, **C** keeps its usual meaning.
- A paused demo no longer sends its picture again every few seconds.

## 1.0.17 (25 December 2026)

Demo mode gets camera, pause, zoom and title controls, Demo cues and its own OBS scene. The presenter view works much less, and a few phone and OBS problems are fixed.

- The presenter view does much less work while it runs, so it uses less battery.
- *Link with OBS*: the **Unlink** and **Start recording** buttons no longer touch.
- *Link with OBS* can show its own scene in OBS while a demo is on, and go back after it.
- Phone remote: lifting your finger now ends the spotlight also while the computer's editor is open.
- On a phone, **Create my talk** in *Start a new talk* works again with one tap.
- The window that *Start a new talk* opens now has that heading.
- While a demo is on you can hide, shrink or move your camera, pause the picture, zoom into a part of it and put a title line under it (presenter view, *Demo* row, or **V**, **C**, **K**, **Z** and **Shift** with an arrow).
- A production cue `Demo: ...` starts the demo when your talk gets there, and a demo is its own YouTube chapter.
- With a screen chosen for a demo, the computer works much less until you show it.
- Demo mode: choose a window before the talk (presenter view, *More*), then press **O** to show it over the slide, and again to come back to the same slide and click. A camera on the slide stays in place, and a phone remote has a **Demo** button.
- Live screen from a file opened from disk now shows the audience the full picture and speed.

## 1.0.16 (24 December 2026)

Present with OBS grows into a YouTube studio: add your head later, chapters, subtitles, markers, thumbnails, vertical Shorts and a link with OBS.

- Present with OBS: *Connect* says the next steps in OBS while the window is open, and its switches say *Turn on* or *Turn off* and keep Connect open.
- The editor shows only the camera fields that change something for the chosen place.
- Present with OBS: the test picture (**T**) says the size of the window and warns when it is smaller than 1920 x 1080.
- Present with OBS: choose a border, a shadow or both around the camera or its opening (editor, Slide tab, Camera in OBS).
- Present with OBS: fixed the camera staying visible when it was switched off, on hold or on a black or white screen.
- *More › Connect… › Link with OBS…* switches OBS scenes from your slides and starts and stops its recording.
- *Share and export… › Images › YouTube thumbnail* makes three proposals from your title slide, with room for your photo.
- *Record a take* can make a vertical video for YouTube Shorts: your camera above, the slide below with larger words, for a chapter or a few slides.
- On a Mac the editor's top bar stays one row, *Share* fits its window, and on a phone *✓ Done* sits above the status bar.
- Present with OBS has *Add me later*: record with an empty opening in one colour and put your head in afterwards, with a sync mark and a list of where the opening is on each slide. The guide shows how OBS can record the opening as really transparent.
- *Add me later* can record your camera and microphone as their own file beside OBS (**R**), lined up with the sync mark and kept after a crash.
- Present with OBS has a YouTube mode (**Y**): a camera opening, room for subtitles and a countdown before the sync mark.
- Present with OBS can copy YouTube chapters: press the sync mark when recording starts, then *Copy YouTube chapters* in Connect.
- Mark a retake with **A** while you record; *Save markers* lists retakes, long silences and slide changes, also as a file DaVinci Resolve imports.
- *Zoom on each click* (editor, Slide tab): the picture moves calmly to what each click brings. Off unless you switch it on.
- YouTube mode has an end screen (**E**) with free places for YouTube's video cards, and a short checklist before you record.
- After a take, *Connect* can save the YouTube description (title, chapters, links) and the subtitles timed from the sync mark.
- The Coming up pictures show when the presenter view is closed and opened again at once.

## 1.0.15 (24 December 2026)

Present with OBS: a clean window to record with your camera in it, and fixes for translations, charts, the reading view and the presenter.

- Present with OBS: a clean slide window to record, with your camera in a corner, beside the slide, half or full screen (set for the talk or per slide), or a colour opening for your camera in OBS. The guide shows the set-up.
- A translation you type or import is no longer treated as the layout's example text.
- Forgetting a downloaded AI model says so when the browser could not delete it, instead of saying it worked.
- A kept transcript no longer repeats words when the talk ends in the middle of a sentence.
- A "shorter talk" plan made before you changed the slides is no longer applied.
- Chart labels with a | or a leading * stay as typed when you edit the chart again.
- Callouts and the highlight of a linked chart follow their rows when the data table changes order.
- On touch screens, a number typed after one that changed nothing gets its own Undo step.
- Other windows follow theme, colour and slide text changes, also when the file is opened from disk.
- The presenter pace gauges stay right after you leave a chapter out, and the phone remote follows Pause at once.
- The reading view shows the end state of kanban and what-if slides; a live poll vote no longer restarts its row.
- Dragging several elements keeps part of each on the slide, as with one element, and stopped photo placement leaves no empty slides.
- My notes pause the narration and do not skip an open quiz. Small fixes to map pins, the cube and translated numbers.
- One-language copies mark untranslated callouts and short descriptions with their language, and a second copy drops old marks.
- Removing a language also removes its glossary words. A talk version warns only about its own untranslated texts.
- Words changed with Find and replace or the Texts drawer are no longer treated as example text.
- The audience stays on the hold screen when the presenter view reloads after a long break.
- On touch screens, the − and + buttons of adjustable numbers are large again.
- On a tablet or touch board, the full screen button stays inside the bottom bar in a long talk.
- Change layout puts your chart or table, with its own chart type, where the new layout's example stood.
- Make this file smaller lists each part of the file size on its own line.
- Talk version bars in Settings say "planned" and "rehearsed" beside each time.
- On a phone, Slides from an outline shows the three marks to type above the field.
- Find and replace: the button that shows Replace has its own icon.
- Get feedback says in plain words what changes in your own file.

## 1.0.14 (23 December 2026)

Fixes for takes, drafts, earlier versions, video trim and saved files with browser extensions.

- A video trim set with the arrow keys is no longer lost when the panel is redrawn.
- Recording a take in two tabs no longer mixes the two recordings into one video.
- A draft that was not kept because the browser database was slow is now written again by itself.
- Restore no longer acts after the editor closes. A quick second Save keeps the first version.
- Saving leaves out the marks of more browser extensions.
- Work from before your last save can be downloaded as a copy. A full browser storage keeps older versions when Save reloads.
- Developers: `build.py --extract` of an older saved file stops instead of writing over newer source (`--force` takes the file's text).

## 1.0.13 (23 December 2026)

- On-device AI: accepted words are no longer removed by Ready to present as example text.
- The assistant keeps the click steps of speaker notes, and adds new notes without dropping old ones.
- New slides made by the assistant keep their notes and join the talk version you work in.
- A locked heading is no longer renamed, and Translate the whole deck keeps a locked element's translation.
- Removing a language also removes its quiz feedback and its words in layouts and reusable blocks.
- A one-language copy no longer carries the glossary of other languages.
- An email address typed as a link opens a mail.
- The Translations window works in Firefox 121 to 135, and Save keeps glossary words with their own language.
- Importing translations no longer puts a picture description on a text with the same words.
- The assistant: a swap of slides keeps speakers, a time plan for one slide changes that slide only, "translate the title" translates the title only, and a lost minus sign is noticed.
- The assistant works on the slide you asked about, keeps planned times you changed by hand, and removes a click that comes from the box around a text.
- A line break in a title is read by the AI as a space.
- Smaller fixes: translation previews, proofreading while you type, Stop during a model download, F10 with a window open, rotation keyframes, and a new logo in the brand kit.
**Presenting and the reading view**

- **A full-screen picture** keeps Tab and the one-letter shortcuts to itself.
- **Presenting:** a pinned laser dot ends with the presenter view, Tech check no longer freezes when a second window opens, and Next on a black screen updates the presenter view.
- **Reading view** no longer shows waterfall bars before their click.
- **Editing on an upright tablet** leaves the phone view off.
- **Translated speaker notes** keep their clicks when clicks are added or moved.

**Editor: privacy and kept work**

- **Opening the editor** stops screen sharing and the applause microphone.
- **Picture from the web** sends nothing before its consent button.
- **HTML typed in the Code tab** loses more kinds of hidden scripts.
- **Cells copied from Edit data** cannot run as spreadsheet formulas.
- **Translations** of chart names survive new numbers, and Show as chart, paste and titles keep the original language.
- **Comments** stay when a group is ungrouped or a table becomes a chart, and a new comment reopens a resolved one.
- **Locked elements** stay as they are in Replace all, Crop, Remove row and column, and Check my slides.
- **Pasted words and numbers** are no longer removed as examples, and Edit data no longer turns a year into a value.
- **A failed retake** keeps the earlier take.
- **Typed transcript lines, Outline rows, a chosen voice and kept drawings** are no longer lost on closing or Discard.
- **A split slide, gallery slides and pasted slides** join the talk version being edited.
- **Plain** keeps line breaks, and **Make this file smaller** keeps the fonts the Dark theme needs.
- **Light or Dark in Quick settings** asks before it drops your own colours, and offers Undo.
- **A Word table of contents** is no longer imported as points.
**Safety and lost work**

- **Slides from another file** can no longer run code through a drawing's title, or load anything from the internet.
- **A renamed slide** keeps its kept transcripts and rehearsal recordings.
- **Open a shared copy** brings that copy's footer, progress line, fonts and number format too.
- **Ctrl+S during Translate everything** now waits instead of ending the translation.
- **A translation** no longer carries an editor comment into a copy for the audience.
- **Record a take** keeps the takes of two talks apart.
- **Save** asks again when an earlier version of the file was put back outside the editor.
- **Open a shared copy** uses that copy's theme, also when you have another theme of the same name.
- **An exported talk version** takes its own talk length.
- **Fit my talk** keeps its talk length after a restored draft.
- **Change layout** keeps the style rules of one element.
- **Duplicated and imported slides** keep the indentation of code.
- **Word import** keeps a long introduction, as notes of the first slide.
- **Phone view** does not show a quiz answer before its click, and its quiz buttons work with a screen reader.
- **The glossary** can no longer be saved to another language than the one it shows.
- **Undo** no longer says Trim video or Guide for later changes.
- **deck.py set-notes** with no text keeps translated notes.
- **An edited example** (changed with deck.py) is no longer treated as the example: a build or an import does not replace it.
- **deck.py** no longer keeps a private recording or a doubled private note in an audience copy.
- **deck.py** hands a chapter's speaker and "can be left out" mark on when its first slide is deleted or moved.
- **deck.py duplicate-slide** leaves notes for the editor and narration behind, and the copy joins the talk versions.
- **deck.py** refuses mistyped options, empty files, JSON the browser cannot read and script addresses in translations.
- **deck.py** no longer refuses an edit because of an old error, and reports a translated link that an edit breaks.
- **Indonesian translation lists** can be exported and read back.
- **build.py --extract** keeps code such as `x=""`, checked translations and slides whose class is not `scene` first.

**Presenting**

- **A cropped picture** stays cropped when it is enlarged, printed or shown as a preview.
- **A slide with a cinematic opening** is no longer black when copied while it opens.
- **The browser effect and before/after** play once; a later click does not restart them.
- **A self-advancing slide** goes on after booth mode or Play narrated, and waits for a narrated copy's Start.
- **A step that fails at start-up** no longer shows "could not start".
- **Cropping a shared screen again** never shows the whole screen by mistake.
- **A damaged theme colour** no longer stops the presentation.
- **A poll or scratch card** waits for its own click; screen readers no longer hear the hidden answer or chart series early.
- **A negative number typed with a dash** is negative in charts.
- **A window that joins later** shows the enlarged picture.
- **A reload** keeps the way back to the agenda, the language from the link and the Hold screen.

**Presenter view**

- **Exit** keeps a held audience and a black screen, like Esc.
- **A reading view opened while on hold** shows nothing of the private slide.
- **A lower third** for a click you undid on hold is not sent.
- **Arrow keys on a slider** in Settings change its value, not the slide.
- **Use this device as the remote** stops the presentation behind it.

**Private data and lost work**

- **A shared copy of another talk** no longer keeps this talk's recordings, transcripts, tables or program.
- **A missing picture** in an imported slide no longer shows a picture of yours with the same name.
- **A copy saved over the open file** is noticed, also when another tab remembered a different file.
- **Unsaved work of a second tab** is still offered after you save in the first one.
- **Ctrl+S** waits while Edit captions or Slides from an outline holds typed words, and Save as waits for a recording.
- **Copied or cut slides** can be pasted after Undo or Save, with their pictures.
- **A second picture swap** with the same name and size is saved.
- **Restoring a draft on a full disk** leaves no discarded copy behind.
- **Undo of a second Start fresh** brings back the first talk's file name.

**Imports and layouts**

- **Import on the start screen** makes a new talk with its own name, language and length.
- **PowerPoint and Word import** drop unticked section titles, and stop when you close the window.
- **Outlines** keep notes of slides titled "Template ...", quote titles, and covers with your own notes or pictures.
- **Change layout** keeps pen drawings, the camera and the break timer.
- **Duplicated drawings** (SVG) keep their gradients and reused shapes.
- **Outline view** moves a point to the other column.
- **Hiding a chapter's first slide** keeps "can be left out".
- **An imported review comment** reopens a resolved thread.

**Numbers you paste**

- **A pasted table as a chart** keeps units such as M, k and ms, and draws "2M" and "500k" on one scale.
- **English numbers in a talk with decimal commas** keep their size: "1,200" is not read as 1.2.
- **Renaming a data table** no longer swallows the next click.

**Sharing, captions, polls and rehearsals**

- Share this slide sends your private note only when you say yes.
- Captions you turn off stay off after a reload.
- Saving waits for pictures swapped in this browser, and keeps any it could not read.
- A second swap with a picture of the same name and size is saved.
- Two tabs of one lesson no longer erase each other's answers.
- A transcript correction is kept when storage is full.
- Removing a notebook entry keeps the note you are typing.
- With two microphones of one model, the one you chose is used.
- A warning shows when your microphone goes and no other one works.
- A reload or a language change no longer counts or moves a phone poll vote.
- A kiosk forgets the last visitor's poll vote.
- Words spoken across a slide change appear once in the transcript.
- A corrected transcript line is translated again, or you are told it was not.
- A review comment the browser cannot keep is said so.
- Reset on a later slide no longer leaves the talk clock stopped.
- A reload no longer adds the whole talk to one slide of a recorded run.
- A rehearsal that ends on the last slide leaves the clock stopped; one from the first slide starts at 00:00.
- Clearing rehearsals keeps those of other talk versions.
- A resumed voice recording is not removed by another tab.
- Choosing a talk version with no slide left no longer switches to the full talk.
- Rehearsal times never change another version or backup slides.

## 1.0.12 (23 December 2026)

**Slide languages**

- **Show** after translating the whole deck opens the translated language, also a regional one such as nl-BE.
- **Translate first** and **Set up** keep the language you chose.
- **Check my slides** opens the translations on a language that is not finished.
- **Untranslated picture descriptions** in a one-language copy are read in the original language.

**Make this file smaller**

- **The result and its button** come first; how pictures are saved is explained below them.

## 1.0.11 (23 December 2026)

**Exports**

- **A printed handout** keeps note lines such as "Click Save." that tell the reader what to do.
- **A carousel of one slide** saves both the picture and the PDF.
- **Zoom in** in a carousel no longer counts faded-out parts.

## 1.0.10 (23 December 2026)

**Talk versions**

- **Settings › Talk** says what the small bars are: the planned time of each talk version.

**Change layout**

- **A number's unit** ("days") stays with its number instead of becoming a point of its own.
- **A full-bleed photo** becomes an ordinary picture in another layout.
- **A phone or browser mockup** is no longer moved over as a picture; a screenshot or clip on its screen comes along.

**Small screens**

- **Pinning a panel** on a phone or narrow window no longer points at a tab that is not there.
- **Editor texts on a touch screen** say tap where they said click.

**Touch**

- **A reading view** whose presenter window is closed, or that never had one, keeps Previous and Next.
- **The back and next arrows** of a full-screen slide on a phone work up to the screen's edge.
- **A poll in the presenter view** takes your tap instead of changing the slide.
- **A small pinch** snaps back also when one finger lifts first.

## 1.0.9 (23 December 2026)

**Saving and undo**

- **Start fresh** with a full or blocked browser store downloads your newest changes instead of leaving them behind.
- **A save into the wrong copy** is forgotten: the next Save asks which file again.
- **Two tabs** are still warned after Undo of Start fresh.

**Easier to see**

- **Replace and Replace all** look like buttons that work, not like switched-off text.
- **Delete this version** has an edge, so it reads as a button.
- **Theme from a brand** no longer says "drop it here" on a touch screen.

**Dutch and French**

- **The show pack's cue sheet** prints production cues and click cues in the language the editor shows, and marks its words with that language.
- **A reading version** made in French or Dutch writes computed numbers the French or Dutch way.
- **Print, a handout and the reading view** of a translated talk keep words without a translation in the language they were written in.
- **Read aloud** speaks a part without a translation with a voice of its own language.

## 1.0.8 (23 December 2026)

**Export and import**

- **Slides marked Skip** stay out of exported pictures, carousels and PowerPoint files, as they already did from print and the reading version.
- **Exported pictures and PowerPoint** break long Dutch and French words as the slides do.
- **A Word import** says how many pictures it could not take.
- **A picture frame left empty** no longer puts "Picture not included" into the PowerPoint file.
- **The run report and a data table saved as CSV** keep words that start with = or + as text, not as an Excel formula.
- **Find an action** understands "save as PowerPoint".

**Sharing**

- **The audience card's second button** is called "Check the slides first…" (it showed the slides, it never picked them one by one), and on a phone its list shows "+N more" where it hid slides.
- **A damaged talk version** in a hand-edited file no longer stops a copy with chosen slides from being saved.

**While presenting**

- **The broadcast overlay's button** keeps saying Hide while the name banner is up, also after the overlay window was slow for a while.
- **An overlay window opened or reloaded during Hold** gets its captions setting and lower thirds.
- **The list of open windows** (second audience window) shows at once that one stopped responding or is on another slide.

## 1.0.7 (23 December 2026)

**Saving and copies**

- **With a password manager or writing helper** installed in the browser, unsaved changes are offered again after a reload, and Save no longer writes the add-on's marks into your file.
- **A save that fails** after the save window already emptied the file downloads the whole presentation, so it is never only in the open page.
- **If the browser cannot keep your newest changes** while a save is writing, the page stays open with them and says so, instead of reloading.
- **Replace** on a new talk's own file waits for a save in another tab, and the two windows that ask about a changed file name that file.
- **A copy that fails into an emptied file** is downloaded, as a failed Save already was.
- **The AI assistant** understands "small label" as the text above the title.
- **Changes made while a save is still writing** are offered back right after the page reopens, and your next edit no longer replaces them.
- **A new talk with its own file:** opening that file in a second tab now warns that both tabs edit it.
- **When the browser cannot keep your newest changes** of such a talk, the note over the slides says so.

**While presenting**

- **Turning a phone or tablet** while a slide is pinched bigger keeps the slide on the screen.

**In the editor**

- **Earlier versions on a phone** fills the screen width, with a small picture beside each version, so more of them fit.
- **Earlier versions and the keyboard shortcuts** close with one cross, not a Done button and a cross.
- **Find and replace** says "Match case" where it said "Aa".
- **The small text above a title** is called "Small label" in the form, in styles and in AI proposals, not "Eyebrow".

## 1.0.6 (23 December 2026)

**Saving and copies**

- **The first Save in Chrome or Edge** writes your work into the file you have open. It used to write a separate copy there, which lost its link to your drafts and earlier versions.
- **Save a copy** never writes over the presentation you have open, or over another talk you saved before. A "replace this file?" question no longer overwrites a newer save, and saving waits for a narration recording.
- **Unsaved work:** continuing with one draft no longer deletes the drafts of other tabs, and a storage problem never deletes one.
- **New talk from the example:** it keeps its own file, its own earlier versions and the talk length you chose.
- **More private copies:** a file for others no longer holds transcripts, recordings or chapter names of slides you left out, layer names, or a private message to the speaker. "What leaves with this copy" also names recordings and transcripts that stay behind.
- **A new presentation** starts without the old glossary, guides and comments.
- **Save a copy** in Settings is hidden while you edit: it gave the presentation as it was when you opened it.
- **Reset:** a slide time or talk length you reset no longer comes back when you save. Reset everything kept in this browser also puts replaced pictures back. Restoring an earlier version brings back its theme.
- **Damaged interface texts** no longer stop a presentation from starting.

**While presenting**

- **After a reload:** changed numbers, the talk version, the spotlight, a running exercise timer, the prize wheel's winners and an ended break stay as they were.
- **Extra windows:** the live demo shows in every slide window, and the confidence monitor shows the next click. During Hold the reading view and the stream overlay wait too. On a web site, the windows only talk to pages of the same site.
- **Phone remote and Stream Deck:** they follow the slides and the talk version, and Next previews no longer show answers.
- **Time:** a chapter left out no longer turns the countdown red. Fit to talk length lands on the length you chose.
- **Rehearsals:** a recording recovered after a crash stays, and Delete removes only the talk version shown. The coach's pace is right after a pause.
- **Read aloud** stops when you open the editor, and after an error. Bubble charts with decimal commas are read out with the right numbers.
- **Booth on a phone or tablet:** visitors can no longer open the editor, the settings or the presenter view, or see earlier quiz answers.
- **The end of the talk** turns off the camera and screen sharing. A trimmed video rests at its end.
- **Previews, handouts and saved pictures** show chat, ranking, applause, org chart, pyramid and flow charts as the slide does. The split-flap board shows long lines whole.
- **Notebook:** an open but unused notebook no longer erases a note.
- **Oldest Firefox:** version 121. Older ones now say which browser you need.

**In the editor**

- **Change layout** leaves the old layout's example words and numbers behind, also when you change it again.
- **Form view:** a chart or effect change made just before Save, Undo or Close is no longer lost.
- **On the slide:** Cut takes the whole card, Esc cancels a drag, and Bold switches off again. Backspace in a list keeps every word. Elements in a turned group follow the mouse and the arrow keys. Locked texts can no longer be changed with the keyboard.
- **Slide list:** a slide dropped between two slides goes there, not to the end. On a touch screen a folded chapter moves as a whole.
- **Paste** no longer lands inside a picture, group or list. Dropped words come in as plain words.
- **Tables and charts:** Delete on several cells empties them, and copied cells paste over other cells. Highlights and notes stay with their series, and "2M" beside "500k" gets one scale. You are told when rows, columns or files are left out.
- **Numbers:** a unit you type no longer replaces the word beside a counting number, and fixed spaces (10 000, 5 %) stay.
- **Change layout** also keeps numbers, QR codes and headings you typed. A chapter keeps its speaker when its first slide goes or moves.
- **Pictures:** replacing a picture twice saves the last one, without the old credit. A file the browser cannot show no longer replaces a picture.
- **Video and Record a take:** pressing Save video twice, or Discard while it saves, no longer goes wrong. A take stays until you start a new one, with Download again. Both refuse another browser tab when the browser can tell.
- **Keyboard:** shortcuts no longer act behind an open window. Focus mode works from Form and Outline view, and Undo covers Save as layout.

**Import, translations and AI**

- **PowerPoint and Word import** brings the whole section header, leaves out the notes of hidden slides, and says when charts or diagrams stay behind. An outline of more than 60 slides keeps the rest for the next Insert.
- **Slides from another file** are cleaned better: no hidden scripts, no pictures that ask the internet for something, and no CSS this browser cannot check.
- **Translations:** a file without a translation column changes nothing, and CSV files saved by Excel keep their accents. Dutch or French uses your regional version, such as nl-BE. Removing a language removes its recordings too, after saying so.
- **AI assistant:** it asks when two slides share a title, keeps your ticks, corrected translations and locked texts, and warns about changed numbers. With a translation on screen it changes that translation.
- **Transcripts:** you are told when the browser cannot keep one. Two tabs no longer write over each other's, and an edited one can be updated in the file.
- **Narrated copies:** a looping clip no longer stops the narration, and a quiz answer stays when you switch the language. A copy in which nothing would play is refused.
- **Review comments** follow an element you moved to another slide. More than 500 come in by 500 at a time.
- **For developers:** `build.py` stops before it overwrites a presentation saved in the editor. The skill's scripts refuse mistyped options and outdated translations, and write nothing in a dry run.

## 1.0.5 (22 December 2026)

**While presenting**

- **Slide list on a phone or tablet:** the tap that closes it no longer presses a link or quiz answer under it.
- **Stream Deck:** the Preview key shows the next slide before its clicks. Changing a small deck keeps the keys of a larger one.
- **Audience window:** it reaches the projector also when it loads very quickly.
- **Teleprompter and operator window:** they no longer say "Connection lost" when the presenter window is only busy.

**In the editor**

- **Slide list:** renaming a slide while several are picked no longer makes Delete or Copy act on another slide. Slides you cannot see are never picked. After a click on a slide, Ctrl+A, Shift+arrows and the menu key work on the list.
- **Undo** after adding, duplicating, pasting or importing slides takes back the new slides first. Ctrl+Z no longer changes the talk behind a window without Done.
- **Change layout:** the slide keeps its own transition. Points that do not fit go into your notes, never on top of a map or chart.
- **Shorter versions:** a talk version keeps its hidden and backup slides when Fit my talk or the assistant updates it.
- **Shrink to fit** stops as soon as your text fits and never makes smaller words bigger.
- **Check my slides** looks again after you switch the language of the slides or replace a picture. Use text colour changes the words that are hard to read, and says so when it cannot help. Locked pictures and texts are never counted as removed.
- **Split slide** leaves the narration and comments with the first slide, numbers translated titles too and leaves locked content alone.
- **Chapters:** Undo after Start a new chapter here, or after joining two chapters, takes back that step only.
- **Notes:** a click you pick for an empty line stays while you type.
- **Outline view:** sub-points made on the slide or by an import show as sub-points and stay so. In an outline of more than 60 slides, moving slide 60 leaves the later ones alone.
- **Translations:** a CSV file is read from the right language column, wherever it stands. An exported XLIFF file can always be imported again. The number of texts without a translation is right after you close the window.
- **PowerPoint and Word import:** nothing is lost after a picture whose description contains a ">".
- **Find an action (Ctrl+K):** Find "…" in slides looks for the words you typed, in every slide. Find no longer lights up a total that a chart draws.
- **Menus:** Unlock works on an element inside a locked one. More… also shows the Layers and Code tabs.
- **Share and export** no longer lists data tables as private when the file has none.
- **Texts drawer:** words you change while another slide language is on are kept in saved copies and in the editor. Reset removes them too.
- **Language of the slides:** you can go back to the original in a presentation that opens in a translation.
- **Colours:** the Undo of a colour no longer takes back a theme you chose right after it.
- **Earlier versions:** with a full browser storage, a new save makes room for itself, and the editor tells you when it cannot. A version you keep stays kept, also when you open the file again.
- **Locked elements** can no longer be changed from the timeline, the Animations tab, the picture tools or the colour buttons. Update all of a reusable block no longer starts from a locked one.
- **Animations:** changing a ready-made or shared animation on the timeline changes only your element.
- **Clicks:** grouping or adding click items keeps narration times and production cues with their click.
- **Turned groups:** Same width, Same height and Line up no longer throw elements off.
- **Recordings:** a video export or narration that an error stops keeps what it recorded. The language stays fixed while you record a narration. Deleting one language's narration leaves the others as they are.
- **Table as a chart:** labels with `*`, `|` or `[ ]` stay as you typed them. The chart keeps the table's click and animation.
- **Reusable blocks:** renaming a block no longer throws away HTML you are editing.
- **Narration:** in a browser that cannot record, the red button is off and the window says what you can use instead.
- **On a phone:** Pictures and media shows several files at once. Theme from a brand starts without empty boxes.
- **Fit my talk:** the slider says what it does (Make a shorter version). Stretch is off when it would change nothing.

## 1.0.4 (22 December 2026)

**While presenting**

- **Production cues:** a cue that comes round again asks for a new Done. The operator window beeps for a go also when another line follows it. A cue with a time or web address shows in full.
- **Broadcast overlay:** live captions stay on after you load the presenter window again.
- **Phone as remote:** a spotlight you switch off on the laptop stays off. A pairing code that was read badly can be scanned again.
- **Polls:** a phone keeps its vote when you change the language of the slides. An answer you removed gets no vote. Votes count on an empty or formatted number too.
- **Microphone:** the test stops when you close its window. Switching quickly keeps the last one you chose.
- **Clicker:** a button that sends a number does what you set it up to do. Before, it started Go to slide.
- **K** plays the slide's video, also when an empty video place comes before it. A prize wheel with one name shows its disc.
- **Narrated lessons:** Back while paused starts the computer voice again. Next at the end of a lesson shows how it went, also when you skip its last quiz. Ctrl+K no longer opens over the Start screen or the end card.
- **Transcripts:** a line you correct stays, also while it is still being heard or when its translation comes in later. A translation you empty stays empty. Delete removes only the transcript on show, for good.
- **Review copy:** a name you are typing stays when you click the slide to place a comment.
- **Hold:** letting the audience go on no longer turns your camera off when there is no audience window.
- **Black screen:** the first Next or Back, also a swipe, a tap, the spoken "next" or one on the phone, only brings the slide back.
- **Confidence monitor, teleprompter and operator window** show the number of slides of your talk version. The teleprompter and the phone show all your notes, also words outside a paragraph.
- **Charts:** `1 200, 1 500` and `42 %, 55 %` are read as two numbers. The axis keeps its € or % when the first cells are empty. A note on a negative bar no longer covers its number. Sankey traces add up.
- **Applause meter and Share a screen on a slide:** leaving the slide while the browser asks for permission no longer breaks them or shares twice.
- **Booth mode** starts each round after an opening break slide.
- **Clicker with a laser (Logitech Spotlight):** a button the presentation does not know does nothing. Before, it went back a slide.
- **Presenter view in a square or tall window:** the tools no longer lie over Back and Next, so a press on Next never makes the screen black. Their names are whole.

**In the editor**

- **Undo:** a drag that you stop, or a new point or row you leave empty, never costs your oldest undo steps.
- **Pictures:** a picture you chose for a place that was deleted meanwhile no longer lands in the place next to it.
- **Check my slides:** Remove takes only the example words, never a heading you wrote. Two slides with the same name both get their fix.
- **Record a take:** it says so when the browser has no room to keep a first recording. A recording that cannot start turns off the microphone, camera and screen share.
- **Damaged picture data:** pictures you add, swap or replace are no longer lost when you save. A new presentation starts without the damaged part.
- **Picture from the web:** a picture lands on the slide you chose it for. A failed download no longer hides the message of a newer search.
- **Themes:** a theme picked just before you close Settings can be undone. Undo after a reset of the talk times shows the same times everywhere. Brand kit keeps your newest choice.
- **Form view:** the first press on a button of an effect works, also right after typing. Edit data… opens for effects too. Edit data changes the slide and chart you opened it for, also when other slides have the same kind of field. Chart rows keep a pasted unit and target line.
- **Two pictures at once:** a second picture chosen while the first still loads goes to its own place, also with Replace. A background still loading stays when you undo something.
- **PowerPoint and Word files:** a subtitle beside a picture, points or a table is imported too. Export to PowerPoint no longer stops on a damaged character.
- **Data tables:** deleting or renaming one of two rows with the same name keeps linked numbers linked. A pasted column of 1s on a chart is a second series.
- **Clearer buttons:** Make this file smaller puts the button that helps in colour. Transcripts opens the setting it needs. Slides from an outline says that its sample is an example; on a phone, *How to write an outline* opens the marks.
- **File names with `%`:** a file such as `100%.html` saves and exports.
- **A picture, video or sound that is still loading** goes to the slide you chose it for, also when you open another slide meanwhile.
- **A drag the browser breaks off** leaves nothing behind: places, copies, arrows and Redo are as they were.
- **Reset the layout** leaves rows with a locked part alone and keeps a copy where it is.
- **Animations tab:** the play line follows the pointer when you drag it. A path you draw keeps its last point.
- **A number or time the editor cannot read** no longer adds an empty undo step.
- **Edit data:** values with a space in them stay in one cell. An empty value stays empty, so the numbers after it keep their place.

## 1.0.3 (22 December 2026)

**While presenting**

- **Videos and sounds:** after a step back, one that starts on a click starts again on that click in the audience window too.
- **On a phone:** opening or closing the full-screen slide no longer replays its animations.
- **Numbers that count up:** without a number to count to, the words stay. Before, "NaN" showed.
- **Rehearsals:** your voice recording stays when you resume a rehearsal and open the report. With a full browser storage, the parts already saved are kept, and you can play them, delete them and keep them in the file.
- **Start rehearsal** begins at the first slide of your talk. Plan from uses only rehearsals of the version you show.
- **Timer:** after Reset on the first slide of a paused talk, Next starts it again.
- **Microphone:** it goes off when the browser cannot record or listen with it.
- **Transcripts:** without a transcript, the window only says how to get one. On a touch screen its buttons are large enough.
- **Reset in Settings:** Undo brings back the times of every talk version, and times you changed on the Slide tab. Reset also handles the talk length.
- **Easy reading** works in light mode with Match the system on, and remembers your own theme.
- **Presenter view on a phone:** the time bar no longer touches the stopwatch, also with the phone on its side. The words and icons on the buttons are whole and in the middle.
- **Presenter view in a tall or small window:** you can read where the next click goes. The More menu, the warnings and their buttons are no longer cut off.
- **Poll:** a vote you add while the bars still grow changes the percentages of every answer.
- **Emoji rain:** a click back stops the showers that were still to come.
- **What-if slider:** a preset's name no longer stays on screen when the slide changes, and a change of nothing no longer says "+0%".
- **Line chart:** a click while the line still draws shows the whole area at once.
- **Share a screen on a slide:** an interrupted drag of the crop frame no longer crops later on.
- **Charts in Dutch and French:** interval, sankey and small charts write `2,5`, not `2.5`. A corrected waterfall total keeps its €, k€ or %.
- **Narrated copy:** Space, Esc and C work in Settings while the talk plays. Space presses the button the keyboard is on. A sound that has ended no longer starts again after a pause.
- **Narrated lessons:** skipped slides no longer count. A right answer that was still hidden comes with the other answers, so it can be chosen. A quiz you answered before stays quiet, and the transcript shows the spoken words.
- **Language in the address** (`#slide?lang=nl`): choosing the original language again in Settings now works.
- **Read aloud** stops when you close the window.
- **Live captions** stay off when you turn them off while their language is being checked. Unticking a caption language no longer starts its download.
- **Phone as remote:** the webcam goes off when you close the window while the browser still asks for it. A failed pairing makes a new code when you open the window again. Reading a code twice is no longer an error.
- **Live captions** let the microphone go when they stop by themselves, and Download gets the language you just chose.
- **Reset everything kept in this browser** also turns Calm motion off.
- **Phone and zoomed view:** Enter on a link opens the link, not the next slide.
- **Rehearsals:** the oldest kept rehearsal stays when you reload the page during a new one. A recording no longer loses its rehearsal when the browser cannot read its storage for a moment.
- **Delete all recordings** keeps the recording that is still running. Pressing Play on two recordings plays the last one.
- **Pace line and run of show:** a skipped slide no longer gives you extra time, and a backup slide no longer puts the strip back at the start.
- **Search in the private preview:** a quick Enter opens what you typed, not the result before it.
- **Name in the video overlay:** it also shows when you jump into the middle of a chapter.
- **Confidence monitor:** changed notes show at once.
- **Extra windows** (a second language, side by side) follow **Hold the audience** also when they missed it the first time.
- **Your notes on a talk** say so when the browser's storage is full, and stay until you close the page.
- **On a phone:** a tap on the black screen only brings the slide back, and a double tap only fits it. With the slide full screen, no key moves the talk behind it.
- **Trying a theme** in Settings, with the pointer on it, no longer shows on the audience screen or stays after a reload.
- **Leaving out a chapter** of a talk version now counts as time won back, so the presenter view stops asking to leave out more.
- **Esc and then Undo** in the presenter view no longer deletes your oldest rehearsal.
- **Printing all slides** includes the chapters you left out for this run only.
- **Charts:** negative values stay inside the chart, also in a chart that changes with each click. `42 %` with a space gives a difference in points, and `2,5; 3,5` works for the quadrant lines of a bubble chart. A row with empty cells no longer breaks the chart.
- **Poll:** a tap counts once, also after you changed a text on the slide.
- **Leaving out the slide you started on** no longer throws off the run of show and the comparison with your best run.
- **Slide times in Settings:** a slide that the talk version leaves out keeps the time you type for it.
- **Reading view:** the "Live" button and the progress line follow the order of the talk version.
- **Side by side window:** the slide no longer starts its animations again by itself.
- **Clicker with a laser (Logitech Spotlight):** Forget gives the buttons back to the clicker. Its dot goes when you unplug it with a button held.

**In the editor**

- **Slide list:** click a slide, then Ctrl+C, Ctrl+X, Ctrl+V or Ctrl+D copies, cuts, pastes or duplicates it. Before, these keys did nothing, or pasted something you had copied earlier. A slide you cut and paste keeps its name, title and own rules, so links to it keep working.
- **Find and replace** says **Whole word** and **Notes too**. On a phone the count stands in the field, so all options fit on one row.
- **Talk versions:** Delete this version is a quiet button beside the link, away from the name.
- **Make this file smaller on a phone:** the names of pictures are readable again. **Fit my talk** no longer runs off the screen.
- **Outline view:** words you just typed are no longer lost when you save, export, use a shortcut, go to another slide or leave the page. Leaving the view no longer jumps to another slide.
- **Share and export:** the talk version you chose stays that version when others are deleted or moved. When it is gone, the window says so.
- **PowerPoint and reading version:** pictures have their description, and notes inside a layout's box are included when you ask for notes. Photos get no black patches.
- **Narrated copy:** before you agree, you see all the notes that go into it, in every language.
- **Export as video** no longer starts on a break slide.
- **A finished export**, a picture from the web, an import or an earlier version no longer closes a window you opened meanwhile.
- **Notes inside a slide's box** show in the Notes field, the AI assistant reads them, and Change layout keeps them.
- **Narration:** words you are typing stay when the voices finish loading. Undo in a message takes back only that change.
- **Translations:** a translation that arrives while you type no longer replaces your words. Links, code and slide titles stay whole. Try again keeps to the language that failed.
- **AI assistant:** a question you stop or replace no longer writes into the next one. Stop also works while the model loads or checks, and during Try again. A new slide before slide 1 keeps the slides in order.
- **Slides from my notes** and **Translate the whole deck:** a double click starts only one run. Cancel keeps every text that is ready. The language is always that of the newest notes.
- **On-device AI:** when a new model cannot be stored, the one you had stays. Try again no longer hangs at 0%.
- **Locked elements** stay as they are in Form view, also in a list and in an effect's settings, and when you press Enter or type on them.
- **Code tab:** Run no longer throws away code with a mistake or a slide name that is taken; it tells you what is wrong. Add a snippet… no longer adds one by itself.
- **A copied picture** and a reusable block made of a picture keep their rules from the Code tab.
- **Pictures and media:** when the reusable blocks in a file cannot be read, no file is removed or renamed. Make this file smaller keeps a picture that is also stored as an unused file, and the fonts of your reusable blocks.
- **Pictures:** when only one of the files you drop can be read, it lands on the slide you dropped it on. **Remove background** no longer erases the black parts of a see-through picture.
- **Design ideas** keep a minus sign in front of a number. **Start a new chapter here** no longer keeps the old name in other languages.
- **New presentation:** a theme you only tried no longer stays after From my notes and Cancel.
- **Moving slides:** dropping slides back where they were is no change. Delete unfinished slides leaves the open slide alone.
- **Keep drawings in the file** takes only the drawings it saves. Undo and Redo leave the lines you drew later alone.
- **Spread across and down** no longer scatter the parts of a turned group.
- **Formulas:** `\{` and `\}` work inside `\text`, and an `\end` that does not match is reported.
- **Slide list on a phone:** the round + stands between the slides again, not on top of a title.
- **New slide in a tall window:** the button is in the top bar while the slide list is folded.
- **New presentation on a phone:** a tap on a starter shows the button that makes the talk.
- **A talk from one line of notes** is one title slide, no longer two slides with the same words.
- **Share and export:** the words stand in the middle of the buttons.
- **Undo right after a change:** no old draft comes back the next time you open the editor.
- **Earlier versions:** restoring a version of another copy no longer mixes up the settings of the two files, and Save never writes it over a new talk's file.
- **Translations:** a language you remove while it is being translated stays gone. Changing the language during a run no longer mixes up the counts. **Ctrl+Enter** marks every copy of the same text as checked. **Alt+↓** goes to the next row again.
- **Edit data:** a number with a decimal comma (`12,5`) counts right in the total, the small chart and the order. Undo in the window also brings back the series you compare with.
- **Redo** stays after a click on a handle that moves nothing.
- **On a touch screen:** a drag the browser breaks off no longer deletes a guide or shifts the focus of a picture.
- **Paste into a table:** new rows no longer take the translations and comments of the last row.
- **Slides to output:** the line under the choice shows only when the backup slides make a difference.
- **AI windows and Check my slides:** closing them stops the work that still runs.
- **New presentation as a new file:** it no longer keeps the translated title of the old talk.
- **Make smaller:** a picture that a layout also uses is no longer offered. Making it smaller made the file bigger.
- **Copies to share:** an interface text with `</script>` in it no longer breaks the copy.
- **Import a time plan:** a slide without a time keeps its own time, not 0 seconds.
- **Speaker notes in shared files:** a private line that starts with `→` stays out of every file, whatever its formatting. Notes in a heading, a quote or bare words are no longer left out of PowerPoint, the reading version, the cue sheet, narration and translation.
- **Record a video:** a talk with narration is recorded to its end. Recording a take again keeps the sound of the tab, and joining parts with and without sound works.
- **Make this file smaller:** photos with wide colours keep them, and an SVG with quotes in it no longer breaks.
- **Find and replace:** it no longer finds words that run over a line break.
- **Duplicate:** the copy gets its own CSS rules, so a change to one leaves the other alone.
- **Talk versions:** a new order keeps the slides that are backup slides now. Compare uses each version's own times.
- **Locked elements:** Paste style and Paste how it appears leave them alone.
- **Form view and the Animations tab:** a change no longer lands on another slide when you switch quickly.
- **Copies to share** hold the times, texts and pictures you changed in the presenter window or in Settings, also before you save.
- **Texts that count** say "1 slide", not "1 slides".
- **Talk versions on a phone** show the whole title of each slide.
- **Find on a phone:** the arrows and the close button stand beside the search field.
- **Open a shared copy for editing:** Undo also brings your theme back. Your talk versions keep their slides when it is a copy of the same talk.
- **Start fresh in this file** no longer keeps the voice recordings, transcripts, data tables and blocks of the old talk. Undo brings them back.
- **Change layout:** a picture in a table or video is no longer copied out of it, and no comment is lost.
- **Word import:** a title or chapter with a picture stays a title or chapter.
- **Record a take:** when a part cannot be read or joined, the take stays and you can try again. Before, the video could miss that part.
- **Find and replace:** the options and the Replace buttons have an edge, so you see what you can press. **Talk versions** explains itself in three short sentences, and on a phone two versions stand beside each other.
- **On a touch screen:** a second finger or a resting palm no longer moves or ends what you drag in the editor, a before and after slider, a scratch card or the pointer on the phone remote.
- **Animations:** an item you put on a click keeps that click when you give it an animation. Changing an animation to On a click or With the slide no longer leaves it hidden or unseen. The click number goes up to 40.
- **Videos and sounds** still play in the right order when clicks are renumbered or a slide item is duplicated, and never before they show.
- **Camera:** pressing it twice no longer leaves a second camera on. Discard in Record a take turns the shared tab, the microphone and the camera off.
- **Code window:** changing the language or the lit lines keeps its clicks.
- **Effects:** a new row no longer takes over the translations or comments of the row above. An empty Emojis field brings the standard emojis back.
- **Groups:** Ungroup keeps what is in front in front. Appear leaves locked items alone.
- **Data tables:** links stay with their column or row when you replace or paste rows in another order. Bar race translations follow their names. A `;` or tab inside quotes no longer splits or joins cells.
- **Numbers:** `1.234.567` is read as more than a million, and `(100)` as minus 100, in tables and charts.
- **Edit data:** the comparison only changes when you keep the rows. Removing a note can be undone, and Redo drops the target line again.
- **Reusable blocks** follow a merged or replaced picture whose name has a special character, such as `&`.
- **Record a take:** Retake keeps the old end until the new recording holds something. With a full browser storage it says so, and nothing recorded is deleted. A video that breaks off while it is put together is not saved, and your take stays.
- **Record a take:** on a busy computer the list shows every slide, and Retake cuts at the right moment. When a first take holds nothing, the microphone and the shared tab go off and you are back at Start.
- **Find and replace:** Next and Replace all also count the words you just typed.
- **Click number:** a video or sound in its frame moves along, so it never plays before it shows.
- **Data tables:** `(100)` counts as -100 on every slide, as it does in the charts. A new row no longer gives two items on a slide the same glide name.
- **Phone as remote:** when the link drops, the window says so, instead of that it could not connect.
- **Narrated copy:** choosing a transcript line while paused speaks that line again, also after the slide had ended.
- **Animation › None** keeps a click number you chose yourself.
- **Translations:** a sentence with a key name or an abbreviation in it (`<kbd>`, `<abbr>`) is one text, in the window and in `deck.py`.
- **Talk versions with an order of their own:** the plan and the pace stay right when you leave out a chapter during the talk. The reading view shows the new number of slides at once.
- **Edit data:** pasting series in another order keeps the comparison and the highlight on the same series. Undo also brings back a target line you dropped after Keep.
- **Comments and Find and replace** work right after you typed on the slide. **Next** in Find and **Go to** in Find an action no longer bring back the words from before. Before, a reply or a replacement could get lost.
- **Translations:** approving, editing, copying or importing speaker notes keeps their bold words, links and lists. Esc keeps what you were typing. Keys, abbreviations and quotes keep their formatting.
- **Animation: None** also takes away the click that came with the animation.
- **Copy for review:** pressing Change name and then not OK keeps your name.
- **Copies without the presenter view** never hold a kept voice recording, also when the reusable blocks of the file are damaged.
- **Texts import:** texts you did not change are no longer counted as changed on a phone.
- **On-device AI:** Forget also works while a download is being put together.
- **Find** closes the What's new card, which lay over the word it found.
- **Export as video:** a recording you start again right after Esc is no longer stopped by the cancelled one.
- **Code tab:** a rule in front of an element's own rules is refused. It would change every slide and the editor.
- **Save** also clears the times of talk versions that this browser kept. They are in the file.
- **Earlier versions:** a pinned version is listed once.
- **Start fresh and Save:** the old file no longer opens in the editor by itself later on.

**In the skill (`deck.py`)**

- **Replace a slide by one with another name:** links, talk versions and optional chapters follow.
- **A write that fails** leaves your file whole.
- **Set translations:** a translation you did not change stays exactly as it was written.
- **Duplicate, set or replace:** words inside notes, comments and other attributes are left alone.
- **Replace text** no longer damages special characters such as non-breaking spaces.
- **Copies and Remove file** keep the pictures and sounds of reusable blocks, also when the blocks cannot be read.
- **A damaged file:** the script says which part is damaged and never writes over it.
- **Theme check** waits until the check has finished. Before, it could report "no problems" too early.
- **Translations from a wrongly formed file** give a clear message.

## 1.0.2 (22 December 2026)

**While presenting**

- **Back to where I was** (private preview) works again when you are already on that slide at another click. It stopped with an error.
- **Pen:** a line you are still drawing when the slide changes stays on its slide, and is saved.
- **Teleprompter:** it no longer says "Connection lost" when the presenter window is hidden, and it shows changed notes at once.
- **Event log:** the list keeps showing new lines after the first 3,000.
- **Slide list:** a click between the slides keeps the list open.
- **Late in a long talk:** the suggestion of chapters to leave out takes less work every second.

**In the editor**

- **Talk versions:** a slide's planned time in a version stays when you rename the slide.
- **Narration:** a recording always lands on the slide and in the language you recorded it for, also when you go on quickly. Play after Undo plays the right sound. A microphone that is unplugged ends the recording and keeps it.
- **Numbers from Excel in Dutch and French:** `-1.234` is read as minus 1234, and `0.125` stays 0.125.
- **Find and replace:** it also finds the callouts on charts, and keeps `&` and `<` in translated ones.
- **Translations:** a file for Belgian Dutch no longer goes to Dutch from the Netherlands when a talk has both.
- **Data tables:** two columns with the same name show their new names at once.
- **Palettes (Settings › Look):** a click gives the palette of the tile, not one made from the preview.
- **Review comments** without a date no longer say 1 January 1970.
- **Save:** a slide that shows the words `id="deckAssets"` no longer makes the editor think that the file was changed elsewhere.
- **Record a take:** Retake keeps your whole take when you cancel the question to share the tab. It cuts the take only when the new recording starts.

**In narrated lessons and transcripts**

- **Quiz:** the computer's voice stops when you choose an answer.
- **Keep a transcript:** stopping the captions right after the start leaves no half transcript behind.

**In the skill (`deck.py`)**

- **Rename or delete a slide:** the planned times of talk versions follow.
