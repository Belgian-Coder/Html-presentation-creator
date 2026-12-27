//@ Section 1, CONFIG: every timing, number, storage key and limit of the script in one object.
//@ uses: presenter, slideTexts, interfaceTexts, calmMotion, mediaCaptions, rehearsals, cueSheet, stage (from 10-timer, 14-texts, 04-texts, 05-sync, 07-components-media, 10-rehearsals, 10b-presenter-view, 02-state)
//@ where: shared
  /* ===========================================================================
     1. CONFIG
     Every timing and number of the script in one place. CSS timings (delays
     of the entrance animations) live in each slide's CSS block.
     =========================================================================== */
  const CONFIG = {
    stage: { width: 1600, height: 900 },              // design size of a slide, in px
    ease: { out: 'cubic-bezier(.2,.75,.2,1)', in: 'cubic-bezier(.5,0,.75,0)' },   // the curves of css/base (--ease-out, --ease-in) for the script's own animations (element.animate)
    stepZoomLevel: 1.6, stepZoomMs: 900,             // Zoom in on this click: how much the slide is magnified (data-zoom-in can say otherwise); stepZoomMs: how long the glide takes (as in css/04)
    stepZoomMin: 1.1, stepZoomMax: 4,                // the least and most a data-zoom-in can magnify
    autoZoomMin: 1.15, autoZoomMax: 1.8,             // Zoom on each click (data-auto-zoom): less gain is no zoom; never more than this
    printFontWaitMs: 5000,                            // round 300: a copy opened for printing waits at most this long for its fonts (a font that never comes prints with the fallback)
    printWaitMs: 600,                                 // a copy opened for printing prints this long after its fonts are in
    stepMotionMs: 800,                                // a click's own motion in an effect (terminal typing, chat typing) is done within about this (CSS --duration-step)
    focusFadeMs: 600,                                 // Dim the rest on this click: how long the rest takes to brighten again (CSS: .5 s)
    sceneResetAfterLeaveMs: 600,                      // a slide that left is reset once its fade-out is done
    fontWaitMs: 1500,                                 // at start-up the slides wait unseen at most this long for the theme's fonts (loadThemeFonts)
    presenterDrawGapMs: 100,                          // the presenter's side panel draws at most this often (keys pressed in a burst draw it once)
    warmUpAfterMs: 800,                               // the next slide is drawn ahead, unseen, this long after a slide came on (then when idle): a presenter who moves on after a second finds it ready
    warmUpMarginMs: 150, warmUpMaxMs: 4000,           // the warm-up waits for the slide's own entrance (its last rising part's delay and run) plus this margin, at most this long
    settingsWarmMs: 8000,                             // round 247: the Settings panel is laid out ahead, unseen, this long after start-up (or sooner, when the Settings button is approached)
    startUpQuietMs: 4000,                             // round 247: the slides not on screen are measured for the fonts in free moments from this long after the first slide is up (sooner when they come on)
    poll: { staggerMs: 40, growMs: 700 },             // a poll's bars: time between two bars, and one bar's growth (as css --chart-stagger and --chart-grow)
    slowTransitionFactor: 2,                          // Transition speed Slow (a slide's setting): its reset waits this many times longer (CSS: .9s)
    confetti: { pieces: 46, durationMs: 1600, settleMs: 250, withSlideMs: 700, lingerFactor: 1.3 },   // 🎉 Confetti on its click (data-confetti, section 6); settleMs: after its click effect, then it bursts; withSlideMs: after it starts to rise in with the slide; lingerFactor: the layer stays this many times durationMs (the slowest piece)
    selfRunningMaxSeconds: 600,                       // Moves on by itself after (data-advance): at most this many seconds
    pushMs: 600,                                      // transition Push: how long it takes (as css/04 --scene-push)
    pushSpeedFactor: { fast: .5, slow: 1.85 },        // a gliding transition at a slide's data-transition-speed (fast, slow) runs this many times pushMs
    controls: { hideAfterMs: 2500, touchHideAfterMs: 4500, wakeZonePx: 110, wakeMovePx: 60, numberTypingMs: 5000 }, // the bottom bar hides when idle; the mouse near the bottom (a tap there on a phone), or a deliberate move of wakeMovePx anywhere, shows it; numberTypingMs: a typed slide number (9, Enter) is dropped after this pause
    cursorHideAfterMs: 2500,
    swipe: { minDistancePx: 60, horizontalRatio: 1.5, turnHintAfter: 3, turnHintNotBeforeMs: 10000 },   // turnHint*: the tip to turn a phone comes after this many swipes, never this soon after opening
    countUp: {
      durationMs: 1400,
      staggerMs: 130,                                 // when the CSS gives no --reveal-stagger (it normally does: a slide's own pace too)
      startDelayMs: 650,                              // when the CSS gives no --scene-enter-delay: (300) + riseMs
      enterDelayMs: 300,                              // 🎉 with the slide: the wait before the first item when the CSS gives no --scene-enter-delay
      riseMs: 350,                                    // a count starts this long after its card starts to rise in
    },
    overlayLabelMs: 5000,                             // the broadcast overlay window names itself this long when it opens (it is blank until a lower third comes)
    presenter: { refreshMs: 500, connectTimeoutMs: 4000, placeSaveMs: 4000, placeMaxAgeMs: 1800000, qaMaxResults: 12, chapterSlice: 40, escAgainMs: 2000, bridgeDueMs: 5000, readyMaxMs: 4000, readyDoubleMs: 250, chaptersMinHeight: 240 },   // chapterSlice: chapter rows built per frame after the presenter view opens; placeSaveMs: how often the talk's place is kept for a reload (talkResume); placeMaxAgeMs: an older place (half an hour) is not used; qaMaxResults: matches the private search (Ctrl+F) lists; escAgainMs: while the talk runs, the second Esc that closes the view comes within this time; bridgeDueMs: the presenter's written bridge line (→) lights up this long before the slide's planned time is up; readyMaxMs: the ready light (round 256) waits at most this long for the audience window's animations; readyDoubleMs: with Ignore Next while a slide builds, a second Next this soon after the last is ignored; chaptersMinHeight: the Chapters drawer starts under the time card when that leaves it this many px (round 303)
    checks: {                                         // the check row at the bottom of the presenter view
      pingEveryMs: 1000,                              // the presenter asks the audience window "are you there?" this often
      notRespondingAfterMs: 4000,                     // no answer for this long: "not responding"
      outOfSyncAfterAnswers: 3,                       // this many answers in a row from another slide: "on another slide"
      lowBatteryPercent: 40,                          // below this (and not charging) the battery check turns amber
    },
    slideGrid: { columns: 4 },                        // Slides drawer (G): thumbnails per row
    talkEndGrid: { scrollAbove: 60, columns: 6 },     // the closing grid: above this many slides it scrolls, this many readable tiles per row
    textEditor: { saveAfterMs: 250 },                 // Texts drawer (T): a change is applied and saved this long after the last key
    booth: {                                          // booth mode (Settings, or ?booth=20): the deck plays by itself
      slideSeconds: 20,                               // time per slide (Settings can change it)
      idleRestartSeconds: 60,                         // a booth opened with ?booth=20 starts again after this long without a key or touch
      stepSeconds: 4,                                 // time per click inside a slide
      stuckClipSeconds: 10,                           // a playing clip whose time stands still this long is not waited for any more
      minSeconds: 5, maxSeconds: 300,
      ignoreInputMs: 800,                             // input this soon after the start does not stop it
    },
    editor: {                                         // the editor (E)
      escapeAgainMs: 3000,                            // Esc with nothing left to close: a second Esc within this time closes the editor
      lostClickMs: 50,                                // Form view: a button drawn anew under the press gets its click after this long, when the browser sent none
      undoSteps: 200,                                 // how many changes Undo can take back (a step keeps only what changed: small)
      outlinePauseMs: 700,                            // the Outline view writes the typed rows into the slides after this pause (one undo step)
      storageWaitMs: 3000,                            // a browser database that does not answer is given up on after this long (the editor opens without drafts)
      storageRetryMs: 30000,                          // ... and not asked again for this long
      draftOfferAfterMs: 6000,                        // a draft from an earlier session is looked for this long after the first slide is shown
      draftOfferIdleMs: 30000,                        // ... in a free moment, at the latest this long after that
      liveBeatMs: 10000,                              // a page that keeps a draft says "still here" this often (another page then leaves its draft alone)
      draftAfterMs: 500,                              // a draft is kept in this browser this long after the last change (longer for a big file: 4 times what the last draft took, at most draftMaxMs)
      draftMaxMs: 3000,
      draftForceMs: 10000,                            // ... but never later than this after the first change of a stretch of editing
      draftIdleMs: 2000,                              // ... and written in a free moment of the page, at the latest this long after that
      prepareAfterMs: 0,                              // the editor's copy of the file is made in the first free moment after the Edit button was approached (prepareEditorOnApproach), so E opens it at once
      listPicturesFirst: 4,                           // the slide list builds the pictures of this many lines before and after the open slide at once, the rest as they come into view or in free moments (a new list lays out every line once: few pictures keep the editor's opening short)
      saveLockGiveUpMs: 60000,                        // a cancelled save whose close() and abort() both hang: the file lock is let go after this long (and an error shown)
      takeLoadMs: 15000,                              // give up joining if a stored part never supplies its first frame
      saveStallMs: 15000,                             // a save write that has not finished after this long shows "Still saving… Cancel"
      draftKeepDays: 30,                              // drafts of older versions of the file are removed after this many days
      writeBackAfterMs: 400,                          // typed text goes into the model this long after the last key
      transitionPreviewMs: 3200,                      // Slide tab, ▶ Preview: how long the slide's entrance plays on the canvas
      gridPx: 8, snapPx: 6,                           // free placement: grid (slide pixels), and how close a guide catches an element (screen pixels)
      handlePx: 13,                                   // size of a selection handle on screen (at any zoom)
      ghostWordsMin: { width: 110, height: 32 },      // round 247: the Ctrl+D ghost shows its words only when at least this big on screen (smaller: the copy's handles would cover them)
      insertFlyMs: 250,                               // round 249: Insert from a menu: a ghost flies from the menu row to where the new block lands (none with reduced motion)
      insertRoom: { share: 0.12, minScale: 0.35 },    // round 249: smart placement: a free part of the slide smaller than this share of it is no room (then Make room is offered); a new block is never made smaller than this
      fillMax: 40,                                    // Fill the row / Make a grid (the Ctrl+D ghost's chip): at most this many copies at once
      keepOnSlidePx: 48,                              // a mouse drag keeps at least this much of a free element on the slide (slide pixels)
      themeFadeSlides: 20,                            // a theme picked in the editor fades in (a view transition) only up to this many slides: the fade styles the whole editor three times, ~100 ms more on a 42-slide deck (round 292)
      layoutPicturesPerFrame: 4,                      // + New slide: layout pictures built in one frame as their tiles come near (a big deck stays smooth)
      rotateSnapDegrees: 4,                           // turning: this close to 0°, 45°, 90° … it snaps there (Alt: not)
      detachPx: 24,                                   // dragging a block this far out of its box places it freely
      keyRunMs: 1200,                                 // arrow presses this close together are one undo step
      historyRunMs: 200,                              // an undo or redo this soon after the one before is part of a run (a held Ctrl+Z): the panel and list are drawn once when the run ends
      keyRedrawMs: 300,                               // the panel and slide list are drawn again this long after the last arrow press
      previewLoopRestMs: 600,                         // the pointer over a quick animation: it repeats, resting this long at its end each time
      demoWaveStepMs: 45, demoWaveMaxMs: 1400,          // round 301: an opened list of animations plays each tile once, one this long after the other, each at most this long
      previewMaxMs: 4000,                             // a preview (▶ Preview, the pointer over a quick animation) plays at most this long
      timelineLabelPx: 200,                           // the timeline panel: width of the names column
      timelineGraphPx: 64,                            // the timeline's graph: height of a property line
      barPullPx: 6, barPullMs: 120, rowSettleMs: 160,                   // a timeline bar's start pulls to another bar's start or end this close (px on the track, at most ms); a row dragged by its grip settles in this many ms
      staggerMs: 120,                                 // the stagger tool: the time between the elements (ms), until you set another
      guideBlocks: 80,                                // guides from at most this many of the slide's own blocks while dragging
      pathMs: 1600,                                   // a drawn motion path: how long the way takes (an own animation keeps its own)
      pathTolerancePx: 4,                             // a drawn path is simplified: points this close to the line are left out
      pathShapePx: 160, pathShapeSteps: 24,           // ◯ ⌒ ∿ ∞ ready ways: how big (slide px) and how many keyframes
      pathMaxKeys: 24,                                // at most this many keyframes from one drawn path
      pathTimeWeight: .2,                             // ⏱ Your speed: 1 s of drawing time counts as 200 px when the path is simplified
      dockOpenMs: 280, dockCloseMs: 500,              // a hidden dock: open after the pointer rests on its tab, close after it left
      barNearPx: 60, barFadePx: 140,                  // the selection bar: full within 60 px of the pointer, faded 140 px further
      barFreshMs: 3000,                               // round 247: a bar just shown for a new selection stays full for this long, wherever the pointer is
      timelineNudgeMs: 10, timelineNudgeBigMs: 100,   // ← → on selected keyframes in the timeline (Shift: the bigger step)
      gridGapPx: 32,                                  // Arrange in a grid: the space between the cells (slide px)
      zoomToSelectionMargin: 48,                      // Shift+2: room around the selection on screen (px)
      pasteTableRows: 30, pasteTableColumns: 10, chartTableRows: 12,      // pasted spreadsheet rows: at most this many rows (under the headings) and columns
      pasteListMax: 30,                               // pasted bullet lines: at most this many become a list
      connectGapPx: 16, connectMinPx: 40, connectHeadPx: 20,             // Connect with an arrow: room between the arrow and the two elements; shorter than this: not drawn
      usedColoursShown: 8,                            // Style: how many of the presentation's own colours are offered
      textSizeStep: 1.2,                              // A− / A+ in the text bar: this many times smaller or bigger per click
      largePictureBytes: 1048576,                     // a picture over this size chosen for a slide gets a toast offering Make smaller…
      topHeavyShare: 0.65,                            // Check my slides: a slide whose content under its heading ends above this share of its height is top-heavy
      largeFileBytes: 8 * 1048576,                    // a bigger image or video asks first (it makes the file big)
      backgroundVideoWarnMb: 3,                       // a background clip this big or bigger: a note that it makes the file bigger
      previewUrlMs: 60000,                            // a preview tab's blob address lives this long
    },
    captions: {                                       // optional live captions (Settings)
      languages: [{ code: 'en-US', label: 'English' }, { code: 'nl-BE', label: 'Nederlands' }, { code: 'fr-BE', label: 'Français' }],
      showWords: 18,                                  // the caption bar shows at most this many of the last words spoken,
      rollWords: 6,                                   // and when more come, the first ones go this many at a time (a row, or up to a sentence's start: captionRoll)
      keepWords: 40,
      hideAfterMs: 4000,                              // the bar hides after this much silence
      newLineAfterMs: 2000,                           // words after a pause this long start a new line (the old words go; Settings can change it)
      maxQuickRestarts: 5,                            // recognition that keeps stopping at once is given up (with a message)
      quickEndMs: 1500,                               // recognition that ends sooner than this after its start counts as a quick restart
      retryMs: 15000,                                 // the speech server failed while the connection seems up: try again after this (twice as long after each failure in a row, at most 5 minutes)
      awayRestartMs: 1000,                            // the browser stopped the recognition while the window was hidden or not focused: start it again after this,
      awayRestartMaxMs: 30000,                        // twice as late after each such stop in a row, at most this (the focus coming back starts short again)
      translateTimeoutMs: 6000,                       // a translation that takes longer is given up (the round ends; a translator that keeps failing is made again)
      stallMs: 45000,                                 // a download (speech language, translation pair) without progress this long is said to be stuck (often a company network or proxy)
      translateInterimMs: 120,                        // a translation round starts this soon after new words (quick changes are gathered; the next round follows the last)
      pairWaitMs: 600,                                // the original waits at most this long for its translation (then it shows with the last one)
      maxTargets: 2,                                  // translated caption lines under the original
    },
    models: { answerWaitMs: 4000, translateLocalMs: 800, translateBrowserMs: 250, liveClearMs: 3000, translateSayMs: 4000, translateRefreshMs: 1000 },   // On-device models: a browser API that has not answered after this long shows as No answer; the first guess of one text's translation time (the local model, the browser's Translator) for "about 3 min" (round 245; a run then measures its own); liveClearMs: a spoken state line empties after this long, so it is not read again with the facts; translateSayMs: Translate everything says how far it is at most this often; translateRefreshMs: its whole table is drawn again at most this often
    voice: { phrases: { en: 'next slide', nl: 'volgende dia', fr: 'diapositive suivante' }, cooldownMs: 2500, recentWords: 5, minScore: 0.4, doneShare: 0.7 },   // the slides follow your voice: the default spoken Next per language, its cooldown; the last key words compared, the share that places a line, the share of a line that counts as said
    coach: { calmWpm: [120, 160], minWords: 20, hintWords: 15, hintWindowMs: 30000, longPauseMs: 5000, readShare: 0.5 },   // Presenter Coach: the calm band of words a minute; fewer words are not judged (report, live hint); the hint's half minute; a long pause; the share of the slide's text said that counts as read aloud
    pace: {
      onTimeMarginMs: 15000,                          // within this margin of the plan counts as "on schedule"
      wellBehindMs: 60000,                            // more behind than this turns the status rose
      slideMarginMs: 10000,                           // a slide may take this much longer than its estimate and still be "on time"
      minimumRealizedSeconds: 5,                      // shorter visits (skipping through) never become the plan
      aheadAfterMs: 30000,                            // round 301: "ahead of plan" is said only once the talk has run this long (a few quick clicks to try the slides are no pace)
      maxPlanSeconds: 36000,                          // an imported time plan entry must be shorter than this (10 hours)
    },
    lesson: { skipPressMs: 4000 },                    // a narrated lesson: a second Next within this time skips an unanswered quiz
    cameraOwnerWaitMs: 1500,                          // a second ownership check can queue behind a blocked IndexedDB request
    speakers: { warnSlides: 3, openingLetters: 140 },   // the presenter view names the next speaker this many slides before a handoff; their opening line is cut at this many letters
    recovery: { askAgainMs: 60000, minLateMs: 60000, minShare: 0.05, upNextLineMin: 46 },                 // after "Not now" the time-recovery suggestion comes back when the talk is this much later
    phoneRemote: { gatherMs: 4000, connectMs: 20000, cycleMs: 1600, chunkSize: 200, stateMs: 400, clockEveryMs: 5000, scanMs: 250, closeAfterMs: 1500, keepChunksMs: 600000 },   // Phone as remote: wait for candidates, for the connection after the answer; QR turns; letters per QR; state checks and clock resend; camera reads; the pairing window closes after connecting; a code's chunks kept between tabs
    techCheck: { clickerWaitMs: 15000, answerWaitMs: 3000, minWidth: 1024, ratioTolerance: 0.06 },   // how long the Tech check waits for a clicker press and for the audience window; the smallest projector window and how far from 16:9 it may be
    viewerHint: { delayMs: 1800, shownMs: 3000 },   // a viewer's key hint (js 21b): it shows after this long and fades after this long (it sits over the slide's bottom line)
    audience: { helloDelayMs: 300, fullscreenHintMs: 8000, snapshotWaitMs: 4000, shareSettleMs: 400, helloAgainMs: 2000, presenceEveryMs: 2000, presenceCheckMs: 1000 },
    screens: { toastDelayMs: 1500, identifyMs: 2000, popupFrame: { width: 16, height: 60 }, shareMinHeight: 720 },   // two screens (section 12c): the wait before the offer or the Full screen note; how long Identify shows the numbers; a first guess of a popup window's frame; the least slide height (device pixels) for the window for screen sharing
    pointer: {                                        // spotlight (L) and zoom (Z); the mouse wheel or + and − change the size
      spotlightSizePercent: 20,                       // start radius of the circle, % of the slide height (Settings can change it)
      minSpotlightSizePercent: 8, maxSpotlightSizePercent: 50,   // also the limits for the mouse wheel and + / −
      spotlightDimPercent: 78,                        // how dark outside the circle, % (Settings can change it)
      maxSpotlightDimPercent: 95,
      followHideMs: 1500,                             // "show while the mouse moves": hide this long after the mouse stops
      zoomLevel: 2, minZoomLevel: 1.5, maxZoomLevel: 4,
      wheelFactor: 1.15,                              // one wheel tick or + / − press makes it this much bigger or smaller
    },
    notes: { minScale: .7, maxScale: 2.2, scaleStep: .15 },   // text size of the speaker notes (A− / A+)
    phoneText: { minScale: .85, maxScale: 1.6, scaleStep: .15 },   // text size of the words under the slide on a phone (⋯ › A− / A+)
    zoomReading: { maxWidth: 1320, narrowWidth: 480, smallWidth: 800, minZoom: 1.75, slideShare: .4, smallHeight: 400, lowHeight: 260, lowShare: .3 },   // words beside the slide (round 250): a mouse window at most this wide (a 1366 to 2560 screen at 200 % zoom or more: round 255), zoomed in at least this much (the smaller of outer over inner width and height; round 251); Firefox (no zoom signal): at most smallWidth wide and smallHeight high; the slide's share of a window wider than high, lowShare under lowHeight px
    print: { slidePageWidthMm: 338, portraitWidthMm: 120, linesWidthMm: 116, cueThumbnailMm: 22, pictureWaitMs: 4000 },  // slidePageWidthMm: the 16:9 page of a slides-only print (no margins); portraitWidthMm: a handout's slide, centred (about 63% of the A4 text width, round 310); linesWidthMm: a slide of the handout with writing lines (two with their lines fit an A4 page); pictureWaitMs: print waits at most this long for the slides' pictures
    toastMs: 7000,
    toastPhoneMs: 3000,                             // a plain message over the phone view's words stays this long
    toastActionMs: 10000,                           // a message with a button (Make smaller…) stays this long
    presenterNoteMs: 6000,                          // round 307: a note in the tip under a presenter view chip (Rehearsal started) stays this long
    welcomeBackMs: 6000,                            // round 306: "Welcome back. Go on at 5" (a copy for viewing) stays this long
    reviewTipMs: 6000,                              // round 306: on a low screen (a phone lying down) the review copy's how-to line goes after this long
    glideMs: 220,                                   // a moved slide glides in the slide list this long (= --motion-slow)
    leaveMs: 130,                                   // an interface part that fades out (fadeOut) is removed this long after; about --motion-quick in the CSS
    storageKeys: {                                    // settings saved in this browser (localStorage);
      colors: 'colors',                               //   each key gets the deck id in front, e.g. "talk-deck.colors",
      oneScreenOk: 'oneScreenOk',                     // "I use one screen" was pressed on the one-screen warning: it stays away
      theme: 'theme',                                 //   so two presentations never share settings
      themes: 'themes',
      themeAuto: 'themeAuto',                         // Settings › Look › Light or dark: Auto (match the system), the same choice as Quick's Auto: { light, dark } theme names, or off (null)
      backdrop: 'backdrop',                           // the background colour of the theme chosen in this browser: the very first paint of the next start uses it
      estimates: 'estimates',
      talkMinutes: 'talkMinutes',                     // the talk length set in Settings › Talk › Talk length (data-talk-minutes of the file otherwise)
      notesScale: 'notesScale',
      phoneTextScale: 'phoneTextScale',               // the size of the words under the slide on a phone (⋯ › A− / A+), 1 = as made
      comfortReturn: 'comfortReturn',                 // the ⋯ sheet's Light or Dark: { light, dark } the theme last used of each kind, to come back to
      zoomReading: 'zoomReading',                     // Settings › Talk › Reading view and notes › At high zoom: words beside the slide (false = off; on by default)
      zoomReadingSeen: 'zoomReadingSeen',             // the one-time tip of the words beside the slide was shown
      presenterLook: 'presenterLook',                  // the presenter view in the slides' colours (true) or its own dark look
      previewSmall: 'previewSmall',                    // the phone presenter view's smaller slide preview
      spotlight: 'spotlight',
      slideTexts: 'slideTexts',                       // texts changed in the Texts drawer
      interfaceTexts: 'interfaceTexts',
      booth: 'booth',
      captions: 'captions',
      language: 'language',                           // the language of the slides chosen in Settings
      liveCamera: 'liveCamera',                       // the camera bubble's look: { corner, size, shape, mirror, blur } (js 07-fx-live-camera)
      calmMotion: 'calmMotion',                       // Settings › Calm motion: true = the decorative loops stay still
      easyReading: 'easyReading',                     // Settings › Quick › Easy reading, while it is on: { theme, calm } as they were before it (Easy reading off puts back only that)
      glideParts: 'glideParts',                       // Settings › Calm motion › Glide shared parts between slides: false = off (the chapter morph)
      letterKeys: 'letterKeys',                       // Settings › Letter keys: false = keys of one character do nothing
      mediaCaptions: 'mediaCaptions',                 // captions of videos and sounds shown or not
      readingView: 'readingView',                     // the reading view's size, colours and Pause following
      notebook: 'notebook',                           // the audience notebook's notes and bookmarks
      phonePicks: 'phonePicks',                       // the phone view's poll votes and quiz answers of this phone: { poll: {slide name: answer}, quiz: {slide name: index}, and for a vote its row, language and number of answers } (round 279; never in the file)
      viewerPlace: 'viewerPlace',                     // a copy for viewing: the slide, click and slides seen, to go on where the viewer left off (round 254)
      speech: 'speech',                               // Read aloud: { rate, voices: { nl: 'voice name' } }
      readAloud: 'readAloud',                         // Read aloud of the words under or beside the slide (round 251): { speed: 0.8, 1 or 1.25 }
      lesson: 'lesson',                               // a narrated copy: slides seen and quiz answers, to continue where the viewer left off
      rehearsals: 'rehearsals',                       // the last 5 runs recorded in the presenter view (rehearsals)
      rehearseAlways: 'rehearseAlways',               // 'yes' / 'no': record every run in the presenter view
      touchHint: 'touchHint',                         // 'yes' once the "turn your phone" tip was shown
      motionNote: 'motionNote',                       // 'yes' once a touch screen was told that the device reduces the animations
      rehearseVoice: 'rehearseVoice',                 // 'yes' / 'no': record the voice during a rehearsal
      ignoreNextBuilding: 'ignoreNextBuilding',       // true: a second Next within readyDoubleMs is ignored while the slide still builds on the audience screen (round 256)
      rehearseCoach: 'rehearseCoach',                 // the Presenter Coach: { on, hint }
      keyHint: 'keyHint',                             // the viewer's key hint was shown (js 21b)
      startNext: 'startNext',                         // true once the first slide was left: Next no longer carries the accent of a first visit (js 21b markStart, round 310)
      cueSheet: 'cueSheet',                           // the cue sheet's start time and picture column
      printWhite: 'printWhite',                       // Settings › Print on white: { slides, handout } (default both true)
      screens: 'screens',                             // the screen chosen for each kind of window, by screen name: { audience: 'DELL U2720Q', confidence: ... }
      shareWindow: 'shareWindow',                     // the window for screen sharing: { preset: quarter | left | full | custom, left, top, width }
    },
    exportFilePrefix: 'presentation',                 // exported files are named presentation-time-plan-<date>.json etc.
    copyFileName: 'Presentation.html',                // file name of "Save a copy with these settings"
  };

  // colours you can change in the settings panel: CSS token -> its label in the interface texts; against and min: the colour it is read on
  // and the contrast it needs there (Settings shows a badge: 4.5 for text, 3 for big shapes)
  const COLOR_SETTINGS = [
    { token: '--color-background', labelKey: 'color.background' },
    { token: '--color-surface', labelKey: 'color.surface', against: '--color-text', min: 4.5 },
    { token: '--color-line', labelKey: 'color.line' },
    { token: '--color-text', labelKey: 'color.text', against: '--color-background', min: 4.5 },
    { token: '--color-text-muted', labelKey: 'color.textMuted', against: '--color-background', min: 4.5 },
    { token: '--color-accent', labelKey: 'color.accent', against: '--color-background', min: 3 },
    { token: '--color-teal', labelKey: 'color.teal', against: '--color-background', min: 4.5 },
    { token: '--color-rose', labelKey: 'color.rose', against: '--color-background', min: 4.5 },
    { token: '--color-violet', labelKey: 'color.violet', against: '--color-background', min: 4.5 },
    { token: '--color-presenter-background', labelKey: 'color.presenterBackground', against: '--color-text', min: 4.5 },
  ];
  /** Besides its colours, a theme can set its look: the three fonts (titles, text, labels), how round the corners are
      (a factor: 0 square, 1 as designed), the letter spacing of titles, how wide titles are drawn (font-stretch), and a
      darker accent for small text (--color-accent-text, when --color-accent is too light to read at a small size). */
  const THEME_STYLE_TOKENS = ['--font-display', '--font-body', '--font-mono', '--font-numbers', '--radius-scale', '--title-tracking', '--display-stretch', '--title-scale', '--color-accent-text'];

