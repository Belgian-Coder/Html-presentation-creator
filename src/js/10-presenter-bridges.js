//@ Section 10: the bridges to the presenter view (each asks hasPresenterView()), so a copy without it still works.
//@ uses: readingView, phoneView, hasPresenterView, presenterView, audienceHold, sync, extraWindows, splitHost, presenterLog (from 16c-reading-view, 03-helpers, 10b-presenter-more, 12b-hold-log, 05-sync, 12c-extra-windows)
//@ where: shared
  /* ---- The presenter view (sections 10b-12, between the PRESENTER-ONLY marks): the rest of the file calls it through
     these, so a copy without it ("Export without presenter view") works, just without it ---- */
  function updatePresenterView() { readingView.update(); phoneView.update(); if (hasPresenterView()) { presenterView.update(); hidDevices.update(); } }   // (the reading view follows the slide and click too, round 34A)
  function openPresenterView() { if (hasPresenterView()) presenterView.open(); }
  function closePresenterView() { if (hasPresenterView()) presenterView.close(); }
  /** Esc closes the presenter toolbar's More list first: true when it was open. */
  function closePresenterMore() { return hasPresenterView() ? presenterView.closeMore() : false; }
  /** Arrow keys on the presenter toolbar's More button or list move between its items: true when a key was theirs. */
  function presenterMoreKey(event) { return hasPresenterView() ? presenterView.moreKey(event) : false; }
  function applyPresenterTexts() { if (hasPresenterView()) presenterView.applyTexts(); }
  function updateChapterListTitles() { if (hasPresenterView()) presenterView.updateChapterTitles(); }
  function scalePreview() { if (hasPresenterView()) presenterView.scalePreview(); }
  /** The private Q&A search and preview (Ctrl+F or /) take their keys first: true when a key was theirs. */
  function presenterSearchKey(event) { return hasPresenterView() ? presenterView.searchKey(event) : false; }
  /** The audience hold screen and the presenter's event log (round 23A) live in the presenter view; these are the ways the rest of the file reaches them. */
  function holdAudience() { if (hasPresenterView()) audienceHold.toggle(); }
  function applyAudienceHold(payload, afterSlide) { if (hasPresenterView() && sync.kind.audience) audienceHold.apply(payload, afterSlide); }   // (the confidence monitor never goes on hold: it keeps the presenter's slide and says that the audience is held)
  /** True in the audience window while the hold screen is up (it takes no keys and sends nothing about its own slide). */
  function audienceIsHeld() { return sync.isAudience && hasPresenterView() && audienceHold.on; }
  function holdForSnapshot() { return hasPresenterView() ? audienceHold.payload() : null; }
  /** The hold (on, message) the presenting window keeps across a reload, or null when the audience is not held. */
  function heldForResume() { return hasPresenterView() && audienceHold.on ? audienceHold.payload() : null; }
  /** A reloaded presenting window: the audience is still held (its window finds the hold in the snapshot). */
  function restoreAudienceHold(hold) { if (hasPresenterView()) audienceHold.restore(hold); }
  function keepHeldAudienceQuiet() { if (audienceIsHeld()) audienceHold.silence(); }
  /** The hold message field and the log's file type keep the keyboard while they have it: true when the key was theirs. */
  /** Esc in the presenter view while the audience is held: a hint how to end the hold instead of closing (closing would show them the slide). True when held. */
  function escapeKeepsHold() { if (!hasPresenterView() || !audienceHold.on) return false; showToast(ui('hold.escHint')); return true; }
  function presenterFieldKey(event) { return hasPresenterView() ? audienceHold.fieldKey(event) : false; }
  /** The Tech check (round 27B, Settings and the editor's File menu): its window, its keys, and the cue and confirmation between the windows. */
  function openTechCheck() { if (hasPresenterView()) presenterView.openTechCheck(); }
  /** Settings › Screens and screen sharing (the presenter view's Screens dialog). */
  function openScreens() { if (hasPresenterView()) presenterView.openScreens(); }
  /** Settings and the editor: the Connect window (screens, windows, phone, devices, microphone, Tech check; section 12e). */
  function openConnect(from) { if (hasPresenterView()) presenterView.openConnect(from); }
  function techCheckIsOpen() { return hasPresenterView() && presenterView.techCheckIsOpen(); }
  /** While the Tech check is open it takes the keys: true when the key was handled. */
  function techCheckKey(event) { if (techCheckIsOpen()) { presenterView.techCheckKey(event); return true; } return false; }
  function answerTechCheck(payload) { if (hasPresenterView()) presenterView.techCheckCue(payload); }
  function receiveTechCheckAck(payload) { if (hasPresenterView()) presenterView.techCheckAck(payload); }
  /** Extra windows (round 28A, section 12c): the presenter's copies go to every extra window, their messages are theirs, the translation in a side-by-side window follows its window. */
  function sendToExtraWindows(message) { if (hasPresenterView()) extraWindows.send(message); }
  function extraWindowMessage(event, message) { return hasPresenterView() && extraWindows.onMessage(event, message); }
  function relayToFrames(message) { if (hasPresenterView()) splitHost.relay(message); }
  /** A side-by-side window asks the translation inside it "are you there?" and reports its last answer (round 31B); null elsewhere. */
  function pingFrames() { if (hasPresenterView() && sync.view === 'split') splitHost.pingFrames(); }
  function frameAnswer() { return hasPresenterView() && sync.view === 'split' ? splitHost.answerOfFrame() : null; }
  function openOperatorWindow() { if (hasPresenterView()) presenterView.openOperator(); }
  function openOverlayWindow() { if (hasPresenterView()) presenterView.openOverlay(); }
  function setUpExtraWindow() { if (hasPresenterView()) extraWindows.setUp(); }
  /** The reading view (round 34A): opened as an extra window of a copy that has the presenter view (true), else by readingView itself. */
  function openExtraReading() { return hasPresenterView() ? extraWindows.openSingle('reading') : null; }
  /** One line for the presenter view's event log (kind: slide, hold, blank, timer, captions, view, skip, techcheck). */
  function logPresenterEvent(kind, detail) { if (hasPresenterView()) presenterLog.add(kind, detail); }
