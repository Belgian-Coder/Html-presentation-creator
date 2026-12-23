//@ Section 23: init() and start-up.
//@ uses: dataBlocks, deck, CONFIG, sync, showToast, SESSION_KEYS, runSafely, finishSaveAfterReload, offerEarlierDrafts, storage, toggleForcedMotion, whenIdle, addEditorStyles, slideComponents, fontsOrCap (from 01b-data-blocks, 02-state, 01-config, 05-sync, 03c-interface, 03-helpers, 17-editor-save-transaction, 09-controls-ink, 07-cover-title)
//@ where: shared
  /* ===========================================================================
     23. START-UP
     =========================================================================== */
  function init() {
    setUpErrorReporting();
    // a copy the editor opened for File › Share and export… as PDF (17 exportPdf): it prints itself once its slides are laid out
    // (#print-handout: the handout with the speaker notes, File › Print a handout)
    printFromAddress(location.hash);   // (read now: the first slide changes it)
    initTexts();
    initLook();
    initControls();
    initWindows();
    initStage();
    initTalk();
    runSafely('fonts', () => slideComponents.whenFontsCome());   // (the fonts came: other widths, so the charts measure their texts again; round 256: asked once the first slide is set up, as asking styles the page)
    runSafely('chapter bar density', markDenseChapterBar);   // (round 283: the bar is marked dense before the first frame, not by its resize observer a frame later: no layout shift of its hit areas)
    if (document.currentScript) document.currentScript.deckStarted = true;   // (the first slide is up: the unpack script (shell/unpack.js) shows the page; a later step that fails is reported, never a "cannot start" screen)
    runSafely('reopening the editor', reopenEditorAfterSave);
    root.setAttribute('data-ready', '');   // the first slide is up: the start-up ring fades out (css/base.css)
    runSafely('start-up mark', () => performance.mark('deck-ready'));
    // turn on the logo transition only after the first paint
    requestAnimationFrame(() => requestAnimationFrame(() => stage.classList.remove('no-transitions')));
    runSafely('reduced motion note', () => { if (motion.reduced && !sync.isAudience) noteReducedMotion(); });
    runSafely('data blocks', () => dataBlocks.warn());             // a data block that cannot be read: named once (its text is kept on save)
  }

  /** The language, the texts and the slides texts, before anything reads them. */
  function initTexts() {
    deckLanguages.init();          // the language of the slides (?lang= or Settings), before anything reads their texts and before the interface texts, which follow it (section 4b)
    settleTitle();                 // the browser tab: the shown title (the page's own, else the first heading), as every saved output names the talk
    applyInterfaceTexts(deck);     // the texts of the controls bar and the settings panel
    calmMotion.init();             // Settings › Calm motion
    talkRoutes.init();             // the talk versions, and ?route=name (before the footers number the slides)
    slideTexts.collect();          // before any slide script changes a text
    slideTexts.applySaved();       // texts changed in the Texts drawer
    slideComponents.init();        // QR codes and charts are drawn from the (changed) texts, each slide when it is built
  }

  /** Images, theme, colours, fonts, the time plan and the clicker keys: the first paint already uses them. */
  function initLook() {
    imageSwaps.collect();
    imageSwaps.loading = imageSwaps.loadSaved();   // images swapped in this browser (they arrive a moment later)
    themeLibrary.load();
    colorSettings.init();          // theme and saved colours first, so the first paint already uses them
    loadThemeFonts();              // (and its fonts, 07)
    timePlan.load();
    clicker.init();                // the keys of this browser's clicker set-up
  }

  /** The settings panel, the keys and the chapter bar. */
  function initControls() {
    settingsPanel.build();
    listenToInput();
    buildChapterBar();
    controlTips.setUp();           // the quick tips of the bar's buttons, with their keys (section 9)
    if (talkRoutes.sequence) talkRoutes.paintBar();   // (a route chosen in the address: its segments only; the full talk is as buildChapterBar made it)
  }

  /** The messages between windows, the media parts, the saved place and the audience or extra window. */
  function initWindows() {
    window.addEventListener('message', handlePeerMessage);
    mediaSync.start();             // video and sound played, paused or moved in the presenter window do the same in the audience window
    mediaTrim.start();             // a trimmed video or sound plays only between its Start at and End at, in every window (section 7)
    picturePopout.start();         // a click or Enter on a picture of the slide shows it full screen (section 8)
    mediaCaptions.start();         // captions of videos and sounds: shown or not in this browser
    window.addEventListener('pagehide', () => { if (speech.current) speech.stop(); });   // (a voice of this page ends with it: some browsers read on after the window is gone)
    window.addEventListener('pageshow', event => { if (event.persisted) narratedPlay.speakAgain(); });   // (back from the back-forward cache)
    window.addEventListener('pagehide', () => talkResume.save());   // a reload keeps the talk's place (below)
    setInterval(() => talkResume.save(), CONFIG.presenter.placeSaveMs);   // (and every few seconds: a crash of the page says no goodbye)
    if (sync.isAudience) setUpAudienceWindow();
    viewerKeys.start();            // a viewer's copy: a key hint that fades, ? for the key list (section 21b)
    if (sync.view) setUpExtraWindow();   // (a second language window, a side-by-side window, the confidence monitor: section 12c)
  }

  /** Keeps the screen awake, fits the stage and starts the custom code and the accessibility helpers. */
  function initStage() {
    keepScreenAwake();
    ['keydown', 'pointerdown', 'visibilitychange', 'fullscreenchange'].forEach(type => document.addEventListener(type, keepScreenAwake));
    window.addEventListener('resize', fitStageToWindow);
    fitStageToWindow();
    customCode.start();            // your own scripts give their hooks (section 16b; ?safe=1: off)
    choiceAria.start();            // a control that shows its choice with a class says it to a screen reader too (section 3)
    cueAccess.start();             // click items not shown yet are out of the accessibility tree and the Tab order (section 6)
  }

  /** Goes to the first slide (or the kept place) and starts the modes that need a slide: booth, lessons, review, devices, reading. */
  function initTalk() {
    if (PAGE_PARAMS.get('view') === 'remote') { phoneRemote.init(); return; }   // (a phone as remote: no slide, so no sound, video or auto-advance behind its page)
    const firstIndex = slideIndexFromHash(), keptPlace = talkResume.take(firstIndex);   // (a reloaded presenting window goes on where the talk was)
    const unknownSlide = sayUnknownSlide();   // (#name of no slide: a toast, the talk starts at its first slide; round 295: read before the first slide writes its own #name into the address)
    goToSlide(firstIndex, false, keptPlace || undefined);
    if (unknownSlide) announce(unknownSlide, true);   // (the first slide's own announcement would cancel the toast's: said again after it)
    runSafely('empty deck', () => emptyDeck.show());   // (a file without slides: a calm line instead of a blank page)
    if (keptPlace) runSafely('kept place', () => resumeKeptPlace(keptPlace));
    runSafely('reopening settings', reopenSettingsAfterLanguage);
    runSafely('booth mode', () => boothMode.setUp()); // ?booth=20 starts it at once
    runSafely('lesson', () => narratedLesson.setUp()); // a narrated copy: progress, quiz answers and the transcript
    runSafely('narrated copy', () => narratedPlay.setUp()); // a narrated copy asks for its Start click
    runSafely('review copy', () => reviewMode.start()); // a review copy: the comment bar
    runSafely('presenter devices', () => startPresenterDevices()); // Stream Deck and Logitech Spotlight over WebHID (section 12e, through its bridge)
    runSafely('read aloud', () => readAloud.init()); // Settings › Read aloud: voice and rate
    runSafely('viewer place', () => viewerPlace.setUp()); // a copy for viewing: "Go on where you left off" (section 16c)
    runSafely('caption translation', () => captionTranslation.armAtStart()); // chosen caption languages: their translators are made at the first clicks, before the captions start
    runSafely('reading view', () => readingView.init()); // the reading view: its Settings buttons, and its window when this page is one
    runSafely('phone remote', () => phoneRemote.init()); // Phone as remote: its Settings buttons, and the phone's remote page at ?view=remote
  }


  /** At start, when the system asks for less motion: a keyboard is told the M key; a touch screen hears it once in this browser, short, with a Turn on button. */
  function noteReducedMotion() {
    if (!isTouchScreen()) { showToast(ui('toast.animationsOffAtStart')); return; }
    if (storage.read(CONFIG.storageKeys.motionNote) === 'yes') return;
    storage.write(CONFIG.storageKeys.motionNote, 'yes');
    showToast(ui('toast.animationsReducedTouch'), null, { label: ui('toast.animationsTurnOn'), run: toggleForcedMotion, ms: 6000 });   // (round 275: an offer, gone after 6 s so it never sits over a quiz or poll's words)
  }

  /** A file without slides (all deleted, or made by hand): one calm line in the middle of the stage instead of a blank page, and
      the same words as a toast when Next, Back or the presenter view is asked for. */
  const emptyDeck = {
    /** The words: with the editor, how to add a slide. */
    text() { return editorIsOpen() ? ui('stage.noSlidesEditor') : ui(hasEditor() ? 'stage.noSlides' : 'stage.noSlidesViewer'); },   // (with the editor open: its button, not the E key)
    /** Puts the line on the stage (start-up, no slides). */
    show() {
      if (scenes.length || stage.querySelector('.empty-deck-note')) return;
      const note = document.createElement('p');
      note.className = 'empty-deck-note';
      note.setAttribute('role', 'status');
      note.textContent = this.text();
      stage.appendChild(note);
    },
    /** The line as a toast (a key that has nothing to do). */
    say() { if (editorIsOpen() && document.querySelector('.editor-no-slides:not([hidden])')) return; showToast(this.text()); },   // (the editor's empty canvas already says it: one message at a time)
  };

  /** Start-up: the keys, buttons, touch, pointer tools, settings changed in another tab and links to a slide (#name). */
  function listenToInput() {
    window.addEventListener('storage', handleStorageChange);
    setUpAutoHide();
    setUpButtons();
    document.addEventListener('keydown', handleKeyDown);
    setUpTouch();
    setUpPointerTools();
    pointerTools.applySpotlightSettings();
    window.addEventListener('hashchange', () => {   // a link to a slide (#name); a name of no slide changes nothing
      const name = hashName();
      if (scenes.some(scene => scene.dataset.name === name)) goToSlide(slideIndexFromHash());
      else if (currentScene()) { sayUnknownSlide(); updateUrlHash(currentScene()); }
    });
  }

  /** A copy the editor opened for printing (File › Share and export… as PDF, Print a handout, the cue sheet; a show pack's print copy) prints itself once its fonts are in. */
  function printFromAddress(address) {
    const stem = deck.getAttribute('data-preview-copy'), kind = (address.match(/^#print-(pdf|handout|lines|cues)/) || [])[1];
    const fileName = stem && kind ? stem + '-' + (kind === 'pdf' ? 'slides' : kind === 'cues' ? 'cue-sheet' : kind) : '';   // (the name "Save as PDF" offers: "Talk-Q4-handout.pdf")
    const printNamed = print => () => runSafely('print', () => {   // (round 310: the title is set right before printing, as start-up gives the tab the deck's title after this; put back when the print window closes, or when printing never starts)
      if (!fileName) { print(); return; }
      const before = document.title; document.title = fileName;
      const media = matchMedia('print'), restore = () => { document.title = before; window.removeEventListener('afterprint', restore); media.removeEventListener('change', left); }, left = event => { if (!event.matches) restore(); };
      window.addEventListener('afterprint', restore);
      media.addEventListener('change', left);
      let printed;
      try { printed = print(); } catch (e) { restore(); throw e; }
      Promise.resolve(printed).then(done => { if (done === false) restore(); });   // (printSlides answers false when it did not print: a framed page, or print() refused)
    });
    if (((deck.hasAttribute('data-preview-copy') && /^#print-(pdf|handout|lines)(\?white=[01])?([?&]route=[\w-]*)?$/.test(address)) || (deck.hasAttribute('data-show-pack') && address === '#print-pdf'))) fontsOrCap(document.fonts.ready, CONFIG.printFontWaitMs).then(() => setTimeout(printNamed(() => printSlides(address.startsWith('#print-lines') ? 'lines' : address.startsWith('#print-handout'), /white=/.test(address) ? /white=1/.test(address) : undefined)), CONFIG.printWaitMs));   // (its fonts first; a show pack's print copy opens its audience copy at #print-pdf)
    if (deck.hasAttribute('data-preview-copy') && /^#print-cues/.test(address) && hasPresenterView()) {   // (the editor's cue sheet)
      fontsOrCap(document.fonts.ready, CONFIG.printFontWaitMs).then(() => setTimeout(printNamed(() => printCueSheetFromAddress(address)), CONFIG.printWaitMs));
    }
  }

  /** A change of the slides' language reloads the page: Settings opens again on the same page (its chip names the language; no toast over the dialog). */
  function reopenSettingsAfterLanguage() {
    let page = null;
    try { page = sessionStorage.getItem(SESSION_KEYS.settingsAfterLanguage); sessionStorage.removeItem(SESSION_KEYS.settingsAfterLanguage); } catch (e) { return; }
    if (!page || sync.isAudience) return;
    settingsPanel.page = SETTINGS_GROUPS.some(group => group[0] === page) ? page : 'quick';
    settingsPanel.open();
    setTimeout(() => { const select = byId('slideLanguage'), tile = document.querySelector('#quickTiles [data-quick="language"]'), back = select && select.getClientRects().length ? select : tile; if (settingsPanel.isOpen() && back && back.getClientRects().length) back.focus({ preventScroll: true }); }, 450);   // (the keyboard comes back to the choice that was changed; on Quick: the Language tile)
  }

  /** A reloaded presenting window puts back the rest of its kept place (talkResume.take): the hold screen, the presenter view and its clock, the black screen. */
  function resumeKeptPlace(place) {
    if (place.hold) restoreAudienceHold(place.hold);   // (before the view: its message field starts with the words)
    if (place.presenter) resumePresenterView(place.clock || null, place.rehearsal || null);   // (the presenter view that was open, through its bridge: a copy without it skips it)
    if (place.blank) showBlank(true, place.white);   // (the black screen; the audience window hears of it in the snapshot)
  }

  /** After Save the page opens the saved file again; the editor then comes back on the same slide.
      A draft from an earlier session is mentioned once. */
  function reopenEditorAfterSave() {
    if (sync.isAudience) { root.classList.remove('is-reopening'); return; }
    let reopen = null;
    try {
      reopen = parseJsonOr(sessionStorage.getItem(SESSION_KEYS.reopenEditor), null);
      sessionStorage.removeItem(SESSION_KEYS.reopenEditor);
    } catch (e) { /* no session storage */ }
    if (reopen) {
      if (hasEditor()) finishSaveAfterReload(reopen).finally(() => root.classList.remove('is-reopening'));
      else root.classList.remove('is-reopening');
      return;
    }
    root.classList.remove('is-reopening');
    try { sessionStorage.removeItem(SESSION_KEYS.heldImports); } catch (e) { /* no session storage */ }   // (files held over a Save's reload that did not come back from one)
    if (hasEditor()) offerEarlierDrafts();
    settingsPanel.warmUp();
    if (hasEditor()) prepareEditorOnApproach();   // the editor's copy of the file, made when the Edit button is approached (17)
    if (hasEditor() && !sync.isAudience && !sync.view) setTimeout(() => whenIdle(addEditorStyles), CONFIG.startUpQuietMs);   // (round 256: the editor's style sheet, held back at start, in a free moment after the start-up at the latest; never in the audience or an extra window, which never open the editor)
  }

  /** Starts prepareEditorSoon (17) when the pointer, the keyboard or a finger comes to the Edit button: the editor's copy of the file
      (20 000 nodes, a second document) is not kept from the start of every talk, and E still opens at once after the 0.3 s of the approach. */
  function prepareEditorOnApproach() {
    const button = document.getElementById('btnEditor');
    if (!button) return;
    const prepare = () => { ['pointerenter', 'focus', 'touchstart', 'pointerdown'].forEach(type => button.removeEventListener(type, prepare)); prepareEditorSoon(); };
    ['pointerenter', 'focus', 'touchstart', 'pointerdown'].forEach(type => button.addEventListener(type, prepare, { passive: true }));
  }

  init();
