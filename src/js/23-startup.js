//@ Section 23: init() and start-up.
//@ uses: deck, CONFIG, editor, draftKey, sync, showToast, DECK_ID, runSafely (from 02-state, 01-config, 17-editor-core, 17-editor-storage, 05-sync, 03-helpers)
//@ where: shared
  /* ===========================================================================
     23. START-UP
     =========================================================================== */
  function init() {
    setUpErrorReporting();
    // a copy the editor opened for File › Export as PDF (17 exportPdf): it prints itself once its slides are laid out
    // (#print-handout: the handout with the speaker notes, File › Print a handout)
    const printAddress = location.hash;   // (read now: the first slide changes it)
    if (((deck.hasAttribute('data-preview-copy') && /^#print-(pdf|handout)$/.test(printAddress)) || (deck.hasAttribute('data-show-pack') && printAddress === '#print-pdf'))) document.fonts.ready.then(() => setTimeout(() => runSafely('print', () => printSlides(printAddress === '#print-handout')), 600));   // (its fonts first; a show pack's print copy opens its audience copy at #print-pdf, round 32B)
    if (deck.hasAttribute('data-preview-copy') && /^#print-cues/.test(printAddress) && hasPresenterView()) {   // (the editor's cue sheet, round 17B)
      document.fonts.ready.then(() => setTimeout(() => runSafely('print', () => presenterView.printCuesFromAddress(printAddress)), 600));
    }
    deckLanguages.init();          // the language of the slides (?lang= or Settings), before anything reads their texts and before the interface texts, which follow it (section 4b)
    applyInterfaceTexts(deck);     // the texts of the controls bar and the settings panel
    calmMotion.init();             // Settings › Calm motion (round 26B)
    talkRoutes.init();             // the talk versions, and ?route=name (before the footers number the slides)
    slideTexts.collect();          // before any slide script changes a text
    slideTexts.applySaved();       // texts changed in the Texts drawer
    slideComponents.init();        // QR codes and charts are drawn from the (changed) texts
    imageSwaps.collect();
    imageSwaps.loadSaved();        // images swapped in this browser (they arrive a moment later)
    themeLibrary.load();
    colorSettings.init();          // theme and saved colours first, so the first paint already uses them
    timePlan.load();
    clicker.init();                // the keys of this browser's clicker set-up (round 17B)
    settingsPanel.build();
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
      else if (currentScene()) updateUrlHash(currentScene());
    });
    buildChapterBar();
    talkRoutes.paintBar();         // (a route chosen in the address: its segments only)
    window.addEventListener('message', handlePeerMessage);
    mediaSync.start();             // video and sound played, paused or moved in the presenter window do the same in the audience window
    mediaCaptions.start();         // captions of videos and sounds: shown or not in this browser (round 19A)
    window.addEventListener('pagehide', () => talkResume.save());   // a reload keeps the talk's place (below)
    setInterval(() => talkResume.save(), CONFIG.presenter.placeSaveMs);   // (and every few seconds: a crash of the page says no goodbye)
    if (sync.isAudience) setUpAudienceWindow();
    viewerKeys.start();            // a viewer's copy: a key hint that fades, ? for the key list (section 21b)
    if (sync.view) setUpExtraWindow();   // (a second language window, a side-by-side window, the confidence monitor: section 12c)

    keepScreenAwake();
    ['keydown', 'pointerdown', 'visibilitychange', 'fullscreenchange'].forEach(type => document.addEventListener(type, keepScreenAwake));

    window.addEventListener('resize', fitStageToWindow);
    fitStageToWindow();
    customCode.start();            // your own scripts give their hooks (section 16b; ?safe=1: off)
    choiceAria.start();            // a control that shows its choice with a class says it to a screen reader too (section 3)
    cueAccess.start();             // click items not shown yet are out of the accessibility tree and the Tab order (section 6)
    const firstIndex = slideIndexFromHash(), keptPlace = talkResume.take(firstIndex);   // (a reloaded presenting window goes on where the talk was)
    goToSlide(firstIndex, false, keptPlace || undefined);
    if (keptPlace && keptPlace.hold) restoreAudienceHold(keptPlace.hold);   // (before the view: its message field starts with the words)
    if (keptPlace && keptPlace.presenter) { presenterView.restore(); if (keptPlace.clock) presenterTimer.restoreClock(keptPlace.clock, keptPlace.clock.goneMs); }   // (the presenter view that was open; its audience window finds it again by itself)
    if (keptPlace && keptPlace.blank) deck.classList.add('is-blank');   // (the black screen; the audience window hears of it in the snapshot)
    boothMode.setUp();             // ?booth=20 starts it at once
    narratedLesson.setUp();        // a narrated copy: progress, quiz answers and the transcript (round 28B)
    narratedPlay.setUp();          // a narrated copy asks for its Start click (round 24B)
    reviewMode.start();            // a review copy: the comment bar (round 23B)
    readingView.init();            // the reading view: its Settings buttons, and its window when this page is one (round 34A)
    reopenEditorAfterSave();
    root.setAttribute('data-ready', '');   // the first slide is up: the start-up ring fades out (css/base.css)
    performance.mark('deck-ready');
    // turn on the logo transition only after the first paint
    requestAnimationFrame(() => requestAnimationFrame(() => stage.classList.remove('no-transitions')));
    if (motion.reduced && !sync.isAudience) showToast(ui('toast.animationsOffAtStart'));
  }

  /** After Save the page opens the saved file again; the editor then comes back on the same slide.
      A draft from an earlier session is mentioned once. */
  function reopenEditorAfterSave() {
    if (sync.isAudience) { root.classList.remove('is-reopening'); return; }
    let reopen = null;
    try {
      reopen = parseJsonOr(sessionStorage.getItem(DECK_ID + '-deck.reopenEditor'), null);
      sessionStorage.removeItem(DECK_ID + '-deck.reopenEditor');
    } catch (e) { /* no session storage */ }
    if (reopen) {
      finishSaveAfterReload(reopen).finally(() => root.classList.remove('is-reopening'));
      return;
    }
    root.classList.remove('is-reopening');
    try { sessionStorage.removeItem(DECK_ID + '-editor.heldImports'); } catch (e) { /* no session storage */ }   // (files held over a Save's reload that did not come back from one)
    // (looked for 6 s after the first slide is shown, in free moments, and only when the browser holds a draft at all: finding which drafts are this file's means reading the whole file once)
    if (hasEditor()) setTimeout(() => whenIdle(() => { editorDrafts.keys().then(keys => (keys || []).length && whenIdle(() => readDrafts().then(drafts => { if (!deck.classList.contains('is-editing') && drafts.some(found => found.key !== draftKey())) showToast(ui(matchMedia('(pointer: coarse)').matches ? 'editor.draftWaitingTouch' : 'editor.draftWaiting')); }))); }, 30000), 6000);   // (not when the editor is already open, and never this page's own draft: typed in the first 6 s)
  }

  /** After Save and the reload: the element and the panel tab you were on come back. */
  function restoreEditorPlace(reopen) {
    if (Array.isArray(reopen.path) && reopen.path.length && editorCanvas.elementAtPath(reopen.path)) editorCanvas.selectedPath = reopen.path;
    if (typeof reopen.tab === 'string' && reopen.tab) editor.panelTab = reopen.tab;
    editor.renderAll();
  }
  /** The one confirmation of a save that went well: the Saved pill names the file (and a screen reader hears it). */
  function savedPill() {
    editor.savedPulse();
    const pulse = deck.querySelector('.editor-saved-pulse:last-of-type');
    if (!pulse) return;
    pulse.lastChild.textContent = ui('editor.saved', { file: currentFileName() }).replace(/\.$/, '');
    pulse.removeAttribute('aria-hidden');
    pulse.setAttribute('role', 'status');
  }

  /** After Save: this page must be the file that was just written (same save stamp). Then the browser's own
      copies of the settings are cleared (they are in the file now) and so is the draft. Otherwise nothing is
      cleared and a message says where the save went wrong. */
  async function finishSaveAfterReload(reopen) {
    if (!hasEditor()) return;
    if (deck.getAttribute('data-saved-at') !== reopen.savedAt) {
      // the save went into another copy of this file: the editor opens again on the same slide, where your work is kept
      // as a draft of this page (it asks to bring it back), so nothing seems lost
      editorLanguages.chosen = reopen.language || null;   // (the editor comes back in the language you were working in)
      await editor.open(reopen.slide);
      restoreEditorPlace(reopen);
      showToast([ui('editor.savedOtherFile'), editorHeldImports.afterReload(false)].filter(Boolean).join(' '));
      return;
    }
    try { sessionStorage.setItem(DECK_ID + '-deck.fileBound', reopen.savedAt); } catch (e) { /* no session storage */ }   // this tab's Save now knows its file (editor.handleBound)
    [CONFIG.storageKeys.estimates, CONFIG.storageKeys.slideTexts, CONFIG.storageKeys.interfaceTexts, CONFIG.storageKeys.colors,
      CONFIG.storageKeys.theme, CONFIG.storageKeys.spotlight].forEach(key => storage.write(key, null));
    editorLanguages.chosen = reopen.language || null;
    await editor.open(reopen.slide);   // (first: the page is hidden until the editor is up)
    restoreEditorPlace(reopen);
    await imageSwaps.clearStore();
    if (reopen.draftKey) {   // the draft of the page before the save (another fingerprint)
      // it is removed when the save holds all of it; work it has beyond the save is kept as a draft of the saved file (offered)
      const left = await editorDrafts.get(reopen.draftKey);
      const newer = !!left && isDraft(left) && Number.isFinite(left.rev) && Number.isFinite(reopen.savedRevision) && left.rev > reopen.savedRevision;
      if (newer) await editorDrafts.set(draftKey(), Object.assign({}, left, { base: fileFingerprint(), clean: undefined }));
      await editorDrafts.remove(reopen.draftKey);
    }
    whenIdle(() => editorVersions.keep('<!doctype html>' + originalHtml(), 'save', reopen.savedAt, reopen.parent), 10000);   // Earlier versions keeps the saved file now (not before the reload: compressing a big file made Save wait)
    savedPill();
    const held = editorHeldImports.afterReload(true);   // (a file chosen while it saved goes in now: only that needs a message)
    if (held) showToast(held);
  }

  init();
