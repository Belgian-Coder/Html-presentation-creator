//@ Section 9: keyboard, second part: a typed slide number (slideNumberEntry), Esc in the presenter view (escapeGuard), tool and command keys, and handleKeyDown with its key gating by window kind
//@ uses: listenToSlide, readAloud, CONFIG, byId, deck, state, hasEditor, hasPresenterView, editorIsOpen, presenterHint, presenterHoldOn, audienceWindowOpen, trapTab, ui, motion, sync, mediaKey, mediaCaptions, goToSlide, goNext, goBack, talkEnd, isBlank, isWhite, setBlank, pointerTools, ink, toggleFullscreen, toggleForcedMotion, presenter, talkRoutes, talkLength, firstSlideOfTalk, lastSlideOfTalk, printSlides, updatePresenterView, openPresenterView, presentGuarded, presenterGuarded, fullscreenGuarded, closePresenterView, closePresenterMore, presenterMoreKey, presenterSearchKey, holdAudience, extraAudienceOpen, audienceIsHeld, escapeKeepsHold, presenterFieldKey, techCheckKey, togglePresenterDrawer, showLastKey, qaPreview, settingsPanel, projectorCheck, textEditor, narratedPlay, audienceNotebook, editor, viewerKeys, liveCaptions, rehearsals, markInterface, phoneSlideView, KEYS, isKey, isLetterKey, letterKeys, clicker (from 01-config, 02-state, 03-helpers, 04-texts, 05-sync, 08-navigation, 08-talk-end, 09-controls-bar, 09-controls-input, 10-timer, 10-talk-routes, 10-presenter-bridges, 11-presenter-drawers, 11b-private-preview, 13-settings-panel, 16c-notebook, 21b-viewer-keys, 03c-interface, 07-components-media, 08-navigation-2, 09-controls-pointer, 09-controls-ink, 10-stills-print, 13-projector-check, 14-texts, 16-narrated-play, 17-editor-core-editor, 16-live-captions, 10-rehearsals, 16c-read-aloud, 16c-phone-slide-view)
//@ where: mixed
  /* ---- A slide number typed, then Enter: digits collect for a moment with a small "Go to 9" hint; Enter goes to that
     slide of the talk being presented (its own numbers in a talk version), Backspace takes a digit away, Esc or a pause cancels. ---- */
  /** The digit a key press types, with or without Shift ('' for none): its key, else the digit row or keypad by its code (an AZERTY
      keyboard types & é " ' ( on the digit row without Shift), unless that sign is a key of the talk (- on a French keyboard). Ctrl, Alt and Meta were sorted out before. */
  function typedDigit(event) {
    const isTalkKey = Object.values(KEYS).some(keys => keys.includes(event.key));
    if (/^[0-9]$/.test(event.key)) return isTalkKey ? '' : event.key;   // (a digit a clicker was taught does its action, never a slide number)
    const code = /^(?:Digit|Numpad)([0-9])$/.exec(event.code || '');
    return code && event.key.length === 1 && !isTalkKey ? code[1] : '';   // (a keypad without Num Lock sends End, ArrowDown...: those keep their job)
  }
  const slideNumberEntry = {
    digits: '',
    timer: 0,
    droppedAt: 0,   // (when the typed number timed out: a late Enter is swallowed)
    hint: null,
    /** True when the key belonged to the number being typed (a digit, or Enter, Backspace or Esc while one is typed). */
    onKey(event) {
      const digit = typedDigit(event);
      if (digit) {
        event.preventDefault();
        if (!this.digits && adjustableValues.typeInto(digit)) return true;   // (the pointer on a poll row or another adjustable number: the digit is its value)
        if (this.digits.length < 4) this.digits += digit;
        this.show();
        return true;
      }
      if (!this.digits && event.key === 'Enter' && Date.now() - this.droppedAt < 1500) { event.preventDefault(); return true; }   // (an Enter that comes just after the number timed out is the end of that number, not Next)
      if (!this.digits) return false;
      if (event.key === 'Enter') { event.preventDefault(); this.go(); return true; }
      if (event.key === 'Escape') { event.preventDefault(); this.cancel(); return true; }
      if (event.key === 'Backspace') { event.preventDefault(); this.digits = this.digits.slice(0, -1); if (this.digits) this.show(); else this.cancel(); return true; }
      this.cancel();   // (any other key: the number is dropped and the key does its own job)
      return false;
    },
    /** The slide index for talk number `number` (1 = the first slide of the talk), or -1. */
    indexOf(number) {
      if (!(number >= 1 && number <= talkLength())) return -1;
      return talkRoutes.sequence ? talkRoutes.sequence[number - 1] : number - 1;
    },
    /** Shows the number being typed (and whether the talk has such a slide; typed in the audience window, the presenter window shows it); it is dropped after a pause. */
    show() {
      clearTimeout(this.timer);
      this.timer = setTimeout(() => { this.droppedAt = Date.now(); this.cancel(); }, CONFIG.controls.numberTypingMs);
      const known = this.indexOf(Number(this.digits)) >= 0, text = ui(known ? 'keys.goToHint' : 'keys.goToNone', { number: this.digits });
      if (sync.isAudience) { presenterHint(text); return; }
      if (!this.hint) {
        this.hint = document.createElement('div');
        this.hint.className = 'slide-number-hint';
        this.hint.setAttribute('role', 'status');
        deck.appendChild(this.hint);
      }
      this.hint.textContent = text;
      this.hint.classList.toggle('is-unknown', !known);
      this.hint.hidden = false;
    },
    /** Goes to the slide of the typed number. */
    go() {
      const index = this.indexOf(Number(this.digits));
      this.cancel();
      if (index >= 0 && index !== state.currentIndex) goToSlide(index);
    },
    /** Drops the number being typed and hides its hint. */
    cancel() {
      clearTimeout(this.timer);
      this.digits = '';
      if (this.hint) this.hint.hidden = true;
    },
  };

  /** While the settings panel is open: Esc closes it, Tab stays inside it, clicker keys close it and act, and other keys
      belong to the panel while it has focus. True when the key was the panel's. */
  function settingsPanelKey(event) {
    if (!settingsPanel.isOpen()) return false;
    if (event.key === 'Escape') {
      event.preventDefault();
      if (byId('settingsSearch').value) { settingsPanel.search(''); if (event.target.id === 'settingsSearch' || !isTouchScreen()) byId('settingsSearch').focus({ preventScroll: true }); }   // (Esc with words in the search, whichever part has the keyboard, empties it first; the next Esc closes)
      else if (!settingsPanel.foldFind(true)) settingsPanel.close();   // (a very low window: the first Esc folds the empty search away)
      return true;
    }
    if (event.key === 'Tab') {
      trapTab(settingsPanel.element, event, settingsPanel.tabHead());   // (Tab cycles through the panel only: its header first, round 251)
      return true;
    }
    if (event.key === '/' && !event.ctrlKey && !event.metaKey && !event.altKey && !document.activeElement.matches('input:not([type=checkbox], [type=range], [type=color]), select, textarea')) {   // ("/" goes to Find a setting, as in the presenter view's slide search; the empty field offers the places most talks start at)
      event.preventDefault();
      byId('settingsSearch').focus();
      settingsPanel.renderShortcuts();
      return true;
    }
    // Clicker keys (arrows, PageDown/PageUp, F5) and B close the panel and do their job, so a
    // forgotten panel never blocks the talk. Exceptions: while you type in a time field, keys
    // edit the field; Space/Enter on a panel button press that button.
    const isClickerKey = ['PageDown', 'PageUp', 'F5'].includes(event.key);
    const isDeckKey = isKey(event, 'next') || isKey(event, 'back') || isKey(event, 'blank');
    const active = document.activeElement;
    // sliders and the checkbox do not count: a remote's arrow keys must still reach the slides
    const isTyping = active && active.matches('.settings-panel input:not([type=color], [type=range], [type=checkbox]), .settings-panel select') && !(active.id === 'settingsSearch' && !active.value && event.key.startsWith('Arrow'));   // (the empty search field, where the panel opens: an arrow still goes to the slides)
    const isPressingPanelButton = (event.key === ' ' || event.key === 'Enter') && active && active.matches('.settings-panel :is(button, input, summary)');
    const isMovingInNav = event.key.startsWith('Arrow') && active && !!active.closest('#settingsNav, #quickTiles, .gallery-tile, .settings-panel input[type=range]');   // (the page list, the Quick tiles and the theme, colour and font tiles: the arrows move between them; on a slider they change its value)
    if (!isClickerKey && (!isDeckKey || isTyping || isPressingPanelButton || isMovingInNav)) return true;
    settingsPanel.close(true);
    return false;
  }

  /** True when this Esc closes the presenter view: at once while nothing runs; while the clock or a rehearsal runs, only a second Esc within `windowMs` of the first (at `armedAt`, 0: none). */
  function escapeCloses(running, armedAt, now, windowMs) { return !running || (armedAt > 0 && now - armedAt >= 0 && now - armedAt <= windowMs); }

  /** Talk-safe Esc (round 242): while the clock or a rehearsal runs or an audience window is connected, the first Esc shows a chip "Press Esc again to leave" over the slide; a second Esc within 2 s closes. */
  const escapeGuard = {
    armedAt: 0,
    timer: 0,
    /** True while the talk's clock runs, a rehearsal is recorded or an audience window is connected (round 244: before the first Next the room already watches). */
    running() { return (presenterTimer.initialized && !presenterTimer.paused && !presenterTimer.waitingForFirstAdvance) || extraAudienceOpen() || rehearsals.rehearsing || audienceWindowOpen(); },
    /** True when this Esc may close the view; otherwise arms the guard and shows the chip (a held key's repeats neither close nor arm again). */
    passes(repeat) {
      const now = performance.now();
      if (repeat) return false;   // (round 242: holding Esc never closes the view)
      if (escapeCloses(this.running(), this.armedAt, now, CONFIG.presenter.escAgainMs)) { this.disarm(); return true; }
      this.arm();
      return false;
    },
    /** Shows the chip; a second Esc within the time closes the view. */
    arm() {
      this.armedAt = performance.now();
      this.showChip();
      clearTimeout(this.timer);
      this.timer = setTimeout(() => this.disarm(), CONFIG.presenter.escAgainMs);
    },
    /** After an Esc closed a box or drawer while the talk runs (round 243): the chip shows at once, so the next Esc leaves (two presses, not three). */
    armAfterClose() {
      if (!presenter.panel || !this.running() || isBlank() || presenterHoldOn()) return false;   // (a black screen or a hold keeps the view open: no chip that promises to leave)
      this.arm();
      return true;
    },
    /** Forgets the first Esc and takes the chip away. */
    disarm() {
      this.armedAt = 0;
      clearTimeout(this.timer);
      const chip = presenter.panel && presenter.panel.querySelector('.presenter-esc-chip');
      if (chip) chip.hidden = true;
    },
    /** The chip at the end of the status strip above the slide (round 245: never over the slide; made the first time). */
    showChip() {
      const main = presenter.panel && (presenter.panel.querySelector('.presenter-room') || presenter.panel.querySelector('.presenter-main'));
      if (!main) return;
      let chip = main.querySelector('.presenter-esc-chip');
      if (!chip) {
        chip = document.createElement('div');
        chip.className = 'presenter-esc-chip';
        chip.setAttribute('aria-hidden', 'true');   // (the words are said once through the live region: a status made with its words in it is not read)
        markInterface(chip);   // (English over slides in their own language)
        main.appendChild(chip);
      }
      chip.textContent = ui('presenter.escAgainShort');
      chip.title = ui('presenter.escAgain');
      chip.hidden = false;
      announce(ui('presenter.escAgain'), true);
    },
  };
  document.addEventListener('keydown', event => { if (escapeGuard.armedAt && event.key !== 'Escape') escapeGuard.disarm(); }, true);   // (another key between the two: the next Esc asks again)

  /** True where Alt+R (Read aloud) does something: not in the audience window, not in the presenter view. */
  function readAloudKeyWorks() { return !sync.isAudience && !deck.classList.contains('is-presenter'); }
  /** Esc in the presenter view: it closes at once, or (the clock or a rehearsal runs) at a second Esc; after a running timer, a message offers Undo (the view opens again, the clock never stopped). */
  function closePresenterAfterEsc(repeat) {
    if (!escapeGuard.passes(repeat)) return;
    const timed = presenterTimer.initialized && !presenterTimer.paused && !presenterTimer.waitingForFirstAdvance;
    const closing = rehearsals.closing = { toast: null };
    closePresenterView();
    rehearsals.closing = null;
    const opener = byId('btnPresenter');
    if (opener && opener.getClientRects().length) opener.focus({ preventScroll: true });   // (round 271: the keyboard goes back to the Presenter button, not to the page)
    const words = rehearsals.closedWords();   // (a rehearsal that ran is kept: the message says so, and Undo goes on with it)
    const action = { label: ui('toast.undoAction'), run: () => { openPresenterView(); if (words.saved) rehearsals.resumeAfterReload(words.saved, 'rehearse.resumedUndo'); } };
    if (timed || words.saved) { closing.toast = { text: words.text, action }; showToast(words.text, null, action); }
  }

  /** Esc while presenting: leaves the closing grid, ends drawing, then spotlight and zoom, closes the More list or a drawer, goes back from a Q&A preview,
      keeps a black screen and a held audience as they are (a hint says how to end them), closes the presenter view (while the talk runs: at a second Esc), or closes a Present from here tab; the first that applies. */
  function escapeKey(repeat) {
    if (talkEnd.close()) updatePresenterView();   // Esc first leaves the closing grid (back to the last slide)
    else if (ink.stop()) { /* Esc first ends drawing (the lines stay) */ }
    else if (readAloud.where === 'ear') readAloud.stop();   // (round 271: Esc first stops Listen to this slide)
    else if (pointerTools.isPinned()) pointerTools.turnOff();   // Esc first ends spotlight and zoom (a follow spotlight does not hold it up)
    else if (closePresenterMore()) { if (escapeGuard.armAfterClose()) return; }   // Esc first closes the More list, an open drawer (?, G, C, T) or the Set up box of the presenter view
    else if (presenter.panel && qaPreview.returnTo) qaPreview.goBack();   // after Show to audience: back to where the talk was (Esc again leaves the presenter view)
    else if (presenter.panel && isBlank()) { if (!blankHinted) showToast(ui('blank.escHint')); blankHinted = true; }   // (once for each black screen, not at every Esc; like hold: the black screen stays on purpose, the view never closes onto two black screens; B shows the slide)
    else if (!presenter.panel && !sync.isAudience && isBlank()) setBlank(false);   // (a viewer's window: the first Esc shows the slide again; the audience's window keeps the black screen the presenter chose, B ends it)
    else if (presenter.panel && escapeKeepsHold()) { /* (closing would release the hold: the audience would see the private slide) */ }
    else if (presenter.panel) { closePresenterAfterEsc(repeat); return; }
    else if (deck.hasAttribute('data-preview-copy') && window.opener && !document.fullscreenElement) window.close();   // the tab "Present from here" opened: Esc goes back to the editor
    if (escapeGuard.armedAt) escapeGuard.disarm();   // (this Esc did something else: the next one asks again)
  }

  /** The keys of the tools while presenting: spotlight, pen, zoom, drawers, captions, video, motion, first, last, full screen. */
  function toolKey(event) {
    if (event.repeat && !['bigger', 'smaller', 'captionBigger', 'captionSmaller'].some(name => isKey(event, name))) return;   // (a held key toggles once: the projector never flickers)
    if (isKey(event, 'spotlight')) pointerTools.toggleSpotlight();
    else if (isKey(event, 'highlighter')) ink.toggle('highlighter');   // Shift+D: the highlighter (round 307: H is Hold; in a copy without the presenter view H and Shift+H are still the highlighter)
    else if (isKey(event, 'pen')) ink.toggle('pen');
    else if (isKey(event, 'wipeInk')) ink.wipe();
    else if (isKey(event, 'camera') && !sync.kind.follows) { if (!event.repeat) liveCamera.toggle(); }
    else if (event.shiftKey && event.key === 'C' && presenter.panel) togglePresenterDrawer('chapters');   // (Shift+C: the chapters on every slide, also where C is captions)
    else if (isKey(event, 'mediaCaptions') && mediaCaptions.available()) { if (!event.repeat) mediaCaptions.toggle(); }   // (before Chapters: the same key; captions first on a slide that has them)
    else if (isKey(event, 'chapters') && presenter.panel) togglePresenterDrawer('chapters');
    else if (isKey(event, 'mediaPlay') && mediaKey.available()) { if (!event.repeat) mediaKey.toggle(); }   // (before the key list: the same key; the video first on a slide that has one)
    else if (isKey(event, 'keyList')) { if (!togglePresenterDrawer('keys')) viewerKeys.toggle(true); }   // (the presenter view's drawer, else the viewer's list)
    else if (isKey(event, 'slideGrid') && presenter.panel) togglePresenterDrawer('slides');
    else if (isKey(event, 'texts') && presenter.panel) togglePresenterDrawer('texts');
    else if (isKey(event, 'zoom')) { if (!pointerTools.zoom) ink.stop(); pointerTools.toggleZoom(); }   // (zoomed, lines would not stay on what they mark: drawing stops)
    else if (isKey(event, 'captionBigger') && liveCaptions.showing() && !sync.kind.follows) liveCaptions.stepSize(1);
    else if (isKey(event, 'captionSmaller') && liveCaptions.showing() && !sync.kind.follows) liveCaptions.stepSize(-1);
    else if (isKey(event, 'bigger')) pointerTools.resize(1);
    else if (isKey(event, 'smaller')) pointerTools.resize(-1);
    else if (isKey(event, 'motion') && motion.osPrefersReduced) toggleForcedMotion();
    else if (isKey(event, 'first')) goToSlide(firstSlideOfTalk());   // (a skipped slide passed over)
    else if (isKey(event, 'last')) goToSlide(lastSlideOfTalk());   // the last slide of the talk, not a backup
    else if (isKey(event, 'fullscreen')) fullscreenGuarded();   // (round 301: with the editor, asked first when this tab holds the example and the talk is elsewhere)
  }

  /** Who takes a key before the talk: the open checks, the editor, Ctrl+P, a narrated copy, the hold screen, a window kind,
      a focused button or field, a drawer, the settings panel, Ctrl+L. True when the key is taken (or must be ignored). */
  function keyTakenFirst(event) {
    if (projectorCheck.isOpen()) { projectorCheck.onKey(event); return true; }   // Settings › Projector check: its keys only (section 13)
    if (techCheckKey(event)) return true;   // the Tech check: Esc closes it, the other keys do nothing behind it
    if (editorIsOpen()) { editor.onKeyDown(event); return true; }   // the editor has keys of its own
    if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === 'p' && !deck.classList.contains('is-reading-view')) { event.preventDefault(); printSlides(false); return true; }   // Ctrl+P while presenting: the slides, one a page (not the browser's cut-off screen)
    if (phoneSlideView.isOpen() && !isKey(event, 'fullscreen') && !isKey(event, 'startShow')) return true;   // (the slide full screen: no key acts on the talk or opens a window behind it; its controls keep their own keys, the view its arrows, Esc and Tab)
    if (narratedPlay.onKey(event)) return true;   // the Start screen of a narrated copy, and Space / Esc / C while it plays
    if (audienceIsHeld() && !isKey(event, 'fullscreen') && !isKey(event, 'startShow')) return true;   // (the hold screen: this window takes no keys but full screen)
    if (sync.kind.key && sync.kind.key(event)) return true;   // (a window kind's own keys: the teleprompter's pause, size and mirror, the reading view's, the operator's Space, Enter and A, the overlay's B, G and A; none moves a slide)
    if (sync.kind.follows && !isKey(event, 'fullscreen') && !isKey(event, 'startShow')) return true;   // (an extra window only follows the presenter: no keys but full screen)
    if (hasPresenterView()) showLastKey(event);   // (the presenter view shows the last key)
    if (talkEnd.onKey(event)) return true;   // the closing grid: the arrows move between its slides, Enter opens one (08-talk-end)
    // Typing in the Texts drawer: keys belong to the text field. Esc leaves the field; a remote's
    // PageDown / PageUp leave it and still change the slide, so the talk never gets stuck.
    // Space or Enter on a focused button in a drawer presses that button, never Next
    const active = document.activeElement;
    if (event.key === 'Enter' && slideNumberEntry.digits && !event.ctrlKey && !event.altKey && !event.metaKey && !textEditor.isTyping() && !(active && (active.isContentEditable || active.matches('input:not([type="checkbox"], [type="radio"], [type="button"], [type="range"]), textarea, select')))) return false;   // (round 256: "12 Enter" goes to slide 12 also while the keyboard is on a button, such as Next when the presenter view opens; never from a text field)
    if ((event.key === ' ' || event.key === 'Enter') && active && active.matches('.presenter-drawer button, .rehearsal-sheet button, .presenter-phone-nav button, .presenter-checks button, .review-bar button, .review-pin, .phone-menu button, .phone-text :is(button, a[href]), .phone-strip button, .phone-slide-view :is(button, [role="button"])')) return true;   // (a phone: the ⋯ menu, a quiz answer or the full-screen slide's Turn, Close and chevrons take their own key press)
    // (the keyboard is on a control of the bar or the presenter view, by Tab or back after Settings: Space or Enter is that control's, also a switch, a fold, a list or a tile;
    //  a button only clicked with the mouse has no visible focus, and Space goes on to the next slide, as a presenter expects)
    if ((event.key === ' ' || event.key === 'Enter') && active && active.matches(':is(.controls, .presenter-side, .presenter-notes-pane, .presenter-room, .presenter-window-pop, .qa-return) :is(button, summary, select, input:is([type="checkbox"], [type="radio"]), a[href], [role="button"], [role="tab"], [role="switch"]):focus-visible')) return true;
    if (event.key === 'Enter' && active && active.matches('.toast button')) return true;   // (a message's button, reached with Alt+T; Space is let go on purpose)
    if (/^(Arrow|Home$|End$|[a-z0-9]$)/i.test(event.key) && active && active.matches('.presenter-window-pop select')) return true;   // (the lists of Extra windows take their own arrows and letters)
    if (textEditor.isTyping()) {
      if (event.key === 'Escape') { event.preventDefault(); textEditor.leaveField(); closePresenterMore(); return true; }   // (one Esc leaves the field and closes its drawer)
      if (!['PageDown', 'PageUp'].includes(event.key)) return true;
      textEditor.leaveField();
    }
    if (presenterFieldKey(event)) return true;   // the hold message and the log's file type keep their keys
    if (settingsPanelKey(event)) return true;
    if (presenterSearchKey(event)) return true;   // presenter view: the private search and preview (Ctrl+F or /)
    if (presenterMoreKey(event)) return true;     // presenter view: arrows inside the More list move between its items, not the slides
    if (event.ctrlKey && !event.altKey && !event.metaKey && event.code === 'KeyL') { event.preventDefault(); pointerTools.toggleLaser(); return true; }   // Ctrl+L: the laser dot stays on
    if (event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey && event.code === 'KeyR' && readAloudKeyWorks() && !narratedPlay.on) { event.preventDefault(); if (!event.repeat) { if (deck.classList.contains('is-phone-view')) readAloud.toggleWords(); else readAloud.toggleSlide(); } return true; }   // Alt+R: Read aloud of the words under or beside the slide (round 251), else of the slide with its sentence as a caption (round 252); not while a narration plays (its own voice would stop)
    if (event.key === ' ' && !event.ctrlKey && !event.altKey && !event.metaKey && readAloud.readsWords() && !(active && active.closest('button, input, select, textarea, summary, a[href]'))) { event.preventDefault(); if (!event.repeat) readAloud.pauseWords(); return true; }   // Space while the words are read: pause, again: go on
    if (event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey && event.code === 'KeyL' && presenter.panel && !sync.isAudience) { event.preventDefault(); if (!event.repeat) listenToSlide(); return true; }   // Alt+L: Listen to this slide (presenter view, round 271)
    if (event.altKey && !event.ctrlKey && !event.metaKey && event.code === 'KeyD' && !sync.isAudience) { event.preventDefault(); if (!event.repeat) readAloud.describeSlide(); return true; }   // Alt+D: the slide's words through the live region
    if (event.ctrlKey || event.altKey || event.metaKey) return true;
    return false;
  }

  /** The command keys: start the show, black or white screen, hold (H), presenter view, editor, settings. True when one ran. */
  function commandKey(event) {
    if (isKey(event, 'startShow')) {
      event.preventDefault();
      if (!document.fullscreenElement) presentGuarded(toggleFullscreen);   // (round 301: a fresh talk not saved, or one in a file of its own: asked first)
      return true;
    }
    if (isKey(event, 'blank') || isKey(event, 'white')) {   // (B on a white screen makes it black, W on a black one white)
      event.preventDefault();
      const white = isKey(event, 'white');
      if (event.repeat) return true;   // (a held B or W: the screen changes once)
      setBlank(!isBlank() || isWhite() !== white, white);
      updatePresenterView();
      return true;
    }
    /* PRESENTER-ONLY-START */
    if (/^a$/i.test(event.key || '') && !event.ctrlKey && !event.metaKey && !event.altKey && !sync.isAudience && hasPresenterView() && !event.repeat && obsMarkers.retake()) {   // A (again): a retake mark of the OBS take (12c-obs-markers)
      event.preventDefault();
      return true;
    }
    /* PRESENTER-ONLY-END */
    if (isKey(event, 'hold') && hasPresenterView()) {   // H (or Shift+H): the hold screen of the audience window (round 307: a speaker guesses H = Hold; the highlighter is Shift+D)
      event.preventDefault();
      if (!event.repeat && !sync.isAudience) holdAudience();   // (in the audience window the key does nothing: not the highlighter either)
      return true;
    }
    const look = hasPresenterView() && (sync.isAudience ? demoMode.shown : demoMode.on) && !isBlank() && demoKeyAction(event);
    if (look && look[0] === 'corner' && sync.isAudience && !demoMode.cameraOn() && !event.repeat) sendToPeer('demo-key', { action: look[0] });   // (this window does not see a camera in the OBS window: the presenting one does; C also goes on here)
    if (look && (look[0] !== 'corner' || demoMode.cameraOn())) {   // (while a demo is on: its camera, pause, zoom; 12c-demo. Without a camera C keeps its own meaning)
      event.preventDefault();
      if (event.repeat && look[0] !== 'pan') return true;
      if (sync.isAudience) sendToPeer('demo-key', { action: look[0], value: look[1] }); else demoMode.control(look[0], look[1]);
      return true;
    }
    if (isKey(event, 'demo') && hasPresenterView()) {
      event.preventDefault();
      if (event.repeat) return true;
      if (sync.isAudience) sendToPeer('demo-key', {}); else demoMode.toggle();
      return true;
    }
    if (isKey(event, 'presenter') && !sync.isAudience) {
      event.preventDefault();
      if (hasPresenterView()) presenterGuarded(); else if (!event.repeat) showToast(ui(hasEditor() ? 'toast.noPresenterEditable' : 'toast.noPresenter'));   // (a copy without it: say so, never nothing; an editable copy is not for viewing only)
      return true;
    }
    if (isKey(event, 'editor') && !sync.isAudience && !event.repeat) {
      event.preventDefault();
      if (hasEditor()) editor.open(); else showToast(ui('toast.noEditor'));
      return true;
    }
    if (isKey(event, 'settings') && !sync.isAudience) {
      event.preventDefault();
      settingsPanel.open();
      return true;
    }
    return false;
  }

  /** Every key press of the page: who takes it first, then the talk's own keys. */
  function handleKeyDown(event) {
    if (scenes.length && state.currentIndex < 0) return;   // (the phone remote's page shows no slide: its keys move nothing)
    if (keyTakenFirst(event)) return;
    if (picturePopout.onKey(event)) return;   // a picture shown full screen: Esc, Next and Back close it; Enter on a picture opens it (section 8)
    if (!letterKeys.isOn() && isLetterKey(event, Object.values(clicker.learned).flat())) return;   // (Settings › Letter keys off)
    if (slideNumberEntry.onKey(event)) return;   // 9 then Enter: slide 9 (before Next, which Enter also is, and Esc)
    if (audienceNotebook.onKey(event)) return;   // N: a private note, R: a bookmark (a view-only copy)
    if (commandKey(event)) return;
    const isNext = isKey(event, 'next');
    const isBack = isKey(event, 'back');
    if ((isNext || isBack) && isBlank()) {    // the first press after a black screen only shows the slide again
      event.preventDefault();
      setBlank(false);
      updatePresenterView();
      return;
    }
    if ((isNext || isBack) && event.repeat) {  // a held button never skips slides
      event.preventDefault();
      return;
    }
    if (isNext) { event.preventDefault(); goNext(); }
    else if (isBack) { event.preventDefault(); goBack(); }
    else if (isKey(event, 'exitPresenter')) escapeKey(event.repeat);
    else toolKey(event);
  }

