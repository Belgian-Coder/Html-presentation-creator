//@ Section 10: the bridges to the presenter view (each asks hasPresenterView()), so a copy without it still works.
//@ uses: presenterStates, hasEditor, editor, toggleFullscreen, readingView, phoneView, hasPresenterView, presenter, presenterView, audienceHold, sync, extraWindows, splitHost, presenterLog, presenterTimer, hidDevices, audienceConnection, qaPreview (from 16c-reading-view, 03-helpers, 10b-presenter-more, 12b-hold-log, 05-sync, 12c-extra-windows, 10-timer, 12e-hid-devices, 12-checks, 16c-phone-view)
//@ where: shared
  /* ---- The presenter view (sections 10b-12, between the PRESENTER-ONLY marks): the rest of the file calls it through
     these, so a copy without it ("Export without presenter view") works, just without it ---- */
  /** Redraws the reading view, the phone view and, with a presenter view, the presenter view and the connected devices. */
  function updatePresenterView() { readingView.update(); phoneView.update(); if (hasPresenterView()) { presenterView.update(); hidDevices.update(); } }   // (the reading view follows the slide and click too)
  /** Opens or closes the presenter view. */
  function openPresenterView() { if (!scenes.length) emptyDeck.say(); else if (hasPresenterView()) presenterView.open(); }   // (a file without slides: nothing to present)
  /** Round 301: starts presenting through `go` (the presenter view, full screen, a rehearsal: `kind` 'present' or 'rehearse'). With the editor, while this tab
      holds the example and the talk is elsewhere, it asks first (editor.askBeforePresenting), and `go` waits for the answer; already presenting, it never asks. */
  function presentGuarded(go, kind = 'present', options) {
    if (presenter.panel || !hasEditor() || !editor.askBeforePresenting(kind, go, options)) go();
  }
  /** Round 301: F and the bar's full-screen button: full screen off at once, on through presentGuarded. */
  function fullscreenGuarded() { if (document.fullscreenElement) toggleFullscreen(); else presentGuarded(toggleFullscreen); }
  /** Round 301: P and the bar's Presenter button: the presenter view through presentGuarded (closing it never asks). */
  function presenterGuarded() { presentGuarded(openPresenterView); }
  /** A reloaded presenting window opens its presenter view again, with the talk's clock where it was (`clock`: talkResume's, or null). */
  function resumePresenterView(clock, rehearsal) { if (!hasPresenterView()) return; presenterView.restore(); if (clock) { presenterTimer.restoreClock(clock, clock.goneMs); if (rehearsals.run && rehearsals.place) rehearsals.place.sinceMs = presenterTimer.elapsedMs(); } if (rehearsal) rehearsals.resumeAfterReload(rehearsal); }   // (round 276: a rehearsal running at the reload goes on)   // (its audience window finds it again by itself)
  /** The presenting window's slide or click changed: the ready light shows that the audience screen still builds it (round 256). */
  function presenterSlideBuilding() { if (hasPresenterView()) readyLight.building(); }
  /** The audience window says its slide `{ name, step }` has finished building. */
  function presenterSlideSettled(payload) { if (hasPresenterView()) readyLight.settled(payload); }
  /** True when this Next press is ignored: Ignore Next while a slide builds is on and it comes right after the last one (never for a slide that moves on by itself). */
  function nextWaitsForSlide(automatic) { return automatic !== true && hasPresenterView() && readyLight.holdsNext(); }
  /** Starts Stream Deck and Logitech Spotlight over WebHID when the copy has the presenter view (section 12e; nothing without a device). */
  function startPresenterDevices() { if (hasPresenterView()) hidDevices.start(); }
  /** Opens or closes a drawer of the open presenter view: 'chapters', 'keys', 'slides' or 'texts'. True when there is a presenter view to do it. */
  function togglePresenterDrawer(name) { if (!hasPresenterView() || !presenter.panel) return false; presenterView.toggleDrawer(name); return true; }
  /** Draws the open presenter view's key list again (after a clicker set-up changed the keys). */
  function refreshPresenterKeys() { if (hasPresenterView()) presenterView.refreshKeys(); }
  /** An editor preview opened at #print-cues prints the cue sheet (the presenter view has it). */
  function printCueSheetFromAddress(address) { if (hasPresenterView()) presenterView.printCuesFromAddress(address); }
  /** Closes the presenter view when the copy has one. */
  function closePresenterView() { if (hasPresenterView()) presenterView.close(); }
  /** Alt+L or More › Listen to this slide: the slide on screen is read aloud in the presenter's ears, or stops. */
  function listenToSlide() { if (hasPresenterView()) presenterView.listen(); }
  /** Esc closes the presenter toolbar's More list first: true when it was open. */
  function closePresenterMore() { return hasPresenterView() ? presenterView.closeMore() : false; }
  /** Arrow keys on the presenter toolbar's More button or list move between its items: true when a key was theirs. */
  function presenterMoreKey(event) { return hasPresenterView() ? presenterView.moreKey(event) : false; }
  /** The presenter view's interface texts, its chapter list titles and the next-slide preview's scale. */
  function applyPresenterTexts() { if (hasPresenterView()) presenterView.applyTexts(); }
  /** Refreshes the chapter list titles of the presenter view. */
  function updateChapterListTitles() { if (hasPresenterView()) presenterView.updateChapterTitles(); }
  /** Fits the next-slide preview to its box. */
  function scalePreview() { if (hasPresenterView()) presenterView.scalePreview(); }
  /** The private Q&A search and preview (Ctrl+F or /) take their keys first: true when a key was theirs. */
  function presenterSearchKey(event) { return hasPresenterView() ? presenterView.searchKey(event) : false; }
  /** The audience hold screen and the presenter's event log live in the presenter view; these are the ways the rest of the file reaches them. */
  function holdAudience() { if (hasPresenterView()) audienceHold.toggle(); }
  /** The audience window takes the hold (on, message) the presenter sent. */
  function applyAudienceHold(payload, afterSlide) { if (hasPresenterView() && sync.kind.audience) audienceHold.apply(payload, afterSlide); }   // (the confidence monitor never goes on hold: it keeps the presenter's slide and says that the audience is held)
  /** True in the audience window while the hold screen is up (it takes no keys and sends nothing about its own slide). */
  function audienceIsHeld() { return sync.isAudience && hasPresenterView() && audienceHold.on; }
  /** The hold for the snapshot a newly opened window gets (null without a presenter view). */
  function holdForSnapshot() { return hasPresenterView() ? audienceHold.payload() : null; }
  /** The hold (on, message) the presenting window keeps across a reload, or null when the audience is not held. */
  function heldForResume() { return hasPresenterView() && audienceHold.on ? audienceHold.payload() : null; }
  /** A reloaded presenting window: the audience is still held (its window finds the hold in the snapshot). */
  function restoreAudienceHold(hold) { if (hasPresenterView()) audienceHold.restore(hold); }
  /** A held audience window says nothing about its own slide. */
  function keepHeldAudienceQuiet() { if (audienceIsHeld()) audienceHold.silence(); }
  /** A held audience window says so in its greeting: a reloaded presenting window may have forgotten the hold. */
  function heldForGreeting() { return audienceIsHeld() ? { held: true, holdMessage: audienceHold.message } : null; }
  /** A presenting window that finds its held audience window again keeps it held. */
  function adoptAudienceHold(greeting) {
    if (!sync.isAudience && hasPresenterView()) audienceHold.takeOverHold(greeting);
  }
  /** True while the presenter holds the audience (the hold screen is up in their window). */
  function presenterHoldOn() { return hasPresenterView() && audienceHold.on; }
  /** True while an audience window is open, answering or not yet (connecting, not responding, on another slide): Esc then asks twice (round 245). */
  /** The audience window, or null when it stopped answering (hung, or gone to another page): it gets no shared picture. */
  function answeringPeer() { return !sync.isAudience && hasPresenterView() && audienceConnection.status() === 'not-responding' ? null : peerWindow(); }
  function audienceWindowOpen() { return hasPresenterView() && audienceConnection.status() !== 'closed'; }
  /** True while a second or side-by-side window the audience sees is open (the audience window itself may be closed). */
  function extraAudienceOpen() { return hasPresenterView() && presenterStates.seenElsewhere(); }
  /** A Next, Back or slide choice from the screen, a phone or a device closes the private search and preview, as the keys do. */
  function closePrivatePreview() { if (hasPresenterView() && qaPreview.isOpen()) qaPreview.closeAll(); }
  /** Esc in the presenter view while the audience is held: a hint how to end the hold instead of closing (closing would show them the slide). True when held. */
  function escapeKeepsHold() { if (!hasPresenterView() || !audienceHold.on) return false; showToast(ui('hold.escHint')); return true; }
  /** The hold message field and the log's file type keep the keyboard while they have it: true when the key was theirs. */
  function presenterFieldKey(event) { return hasPresenterView() ? audienceHold.fieldKey(event) : false; }
  /** The Tech check (Settings and the editor's File menu): its window, its keys, and the cue and confirmation between the windows. */
  function openTechCheck() { if (hasPresenterView()) presenterView.openTechCheck(); }
  /** Settings and the editor: the Connect window (screens, windows, phone, devices, microphone, Tech check; section 12e). */
  function openConnect(from) { if (hasPresenterView()) presenterView.openConnect(from); }
  /** True while the Tech check window is open. */
  function techCheckIsOpen() { return hasPresenterView() && presenterView.techCheckIsOpen(); }
  /** While the Tech check is open it takes the keys: true when the key was handled. */
  function techCheckKey(event) { if (techCheckIsOpen()) { presenterView.techCheckKey(event); return true; } return false; }
  /** The audience window answers the Tech check's cue; the presenting window takes the answer. */
  function answerTechCheck(payload) { if (hasPresenterView()) presenterView.techCheckCue(payload); }
  /** Passes a tech check answer to the presenter view. */
  function receiveTechCheckAck(payload) { if (hasPresenterView()) presenterView.techCheckAck(payload); }
  /** Extra windows (section 12c): the presenter's copies go to every extra window, their messages are theirs, the translation in a side-by-side window follows its window. */
  function sendToExtraWindows(message) { if (hasPresenterView()) extraWindows.send(message); }
  /** A message from an extra window, handled by extraWindows: true when it was one. */
  function extraWindowMessage(event, message) { return hasPresenterView() && extraWindows.onMessage(event, message); }
  /** A side-by-side window passes a message on to the translations inside it. */
  function relayToFrames(message) { if (hasPresenterView()) splitHost.relay(message); }
  /** A side-by-side window asks the translation inside it "are you there?". */
  function pingFrames() { if (hasPresenterView() && sync.view === 'split') splitHost.pingFrames(); }
  /** The last answer of the translation inside a side-by-side window (null elsewhere). */
  function frameAnswer() { return hasPresenterView() && sync.view === 'split' ? splitHost.answerOfFrame() : null; }
  /** Opens the operator window or the broadcast overlay window, and sets up a window opened as an extra window. */
  function openOperatorWindow() { if (hasPresenterView()) presenterView.openOperator(); }
  /** Opens the broadcast overlay window from the presenter view. */
  function openOverlayWindow() { if (hasPresenterView()) presenterView.openOverlay(); }
  /** Present with OBS… from the File menu. */
  function openObsWindow() { if (hasPresenterView()) extraWindows.openSingle('obs'); }
  /** Sets up the extra windows of the presenter view. */
  function setUpExtraWindow() { if (hasPresenterView()) extraWindows.setUp(); }
  /** The reading view: opened as an extra window of a copy that has the presenter view (true), else by readingView itself. */
  function openExtraReading() { return hasPresenterView() ? extraWindows.openSingle('reading') : null; }
  /** One line for the presenter view's event log (kind: slide, hold, blank, timer, captions, view, skip, techcheck). */
  function logPresenterEvent(kind, detail) { if (hasPresenterView()) presenterLog.add(kind, detail); }
  /** Round 307: the presenter view's `state` chip says `text` for a few seconds (never a message over the notes); false without a presenter view on screen. */
  function presenterChipNote(state, text) { return hasPresenterView() && !!presenter.panel && presenterStates.noteOnChip(presenter.panel, state, text); }
