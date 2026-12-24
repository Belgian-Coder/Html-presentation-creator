//@ Section 10b: buildPresenterPanel and the presenter view HTML builders (continues the PRESENTER-ONLY block).
//@ uses: speech, showToast, hapticTick, deck, presenter, DEFAULT_TITLE, ui, captionControls, narratedPlay, prompter, stage, editor, soloScreen, qaPreview, drawerAccess, slideWordsSpan, markInterface, shownLanguage, slidesNotEnglish (from 02-state, 10-timer, 04-texts, 16-caption-translation, 12c-confidence-prompter, 17-editor-core-editor, 11b-private-preview, 11-presenter-drawers, 04b-languages, 03c-interface, 03-helpers, 16-narrated-play, 10b-presenter-preview)
//@ where: presenter-only
  /** Builds the presenter view and starts its timer, clock and checks. */
  function buildPresenterPanel() {
    deck.classList.add('is-presenter');
    presenterSetup.open = false;   // (a box asked for in an earlier presenter view does not come back by itself)
    document.title = DEFAULT_TITLE + ' · ' + ui('presenter.windowTitle');
    const panel = presenter.panel = document.createElement('div');
    panel.className = 'presenter-view';
    panel.setAttribute('role', 'region');   // (round 271: a screen reader names it)
    panel.setAttribute('aria-label', ui('presenter.windowTitle'));
    markInterface(panel);   // (English; the slide words in it say their own language)
    panel.innerHTML = presenterPanelHtml();
    if (slidesNotEnglish()) { panel.querySelector('.presenter-main').setAttribute('lang', shownLanguage()); markInterface(panel.querySelector('.presenter-tool-chip')); }   // (the slide it holds speaks the slides' language; its tool note is English)
    deck.insertBefore(panel, deck.querySelector('.controls'));
    moveStage(panel.querySelector('.presenter-main'));
    stage.setAttribute('role', 'group');   // (round 298: the stage lies inside the presenter region: one main landmark never holds another landmark; closing gives it back)
    qaPreview.setUp(panel);   // the private Q&A search and preview over the slide (section 11b)
    applyPresenterTexts();

    fillChapterList(panel, () => { reorderChapterList(); updatePresenterView(); panel.dataset.filled = ''; });   // (in slices after the first frame; the talk versions' order and the times follow)
    panel.querySelector('.presenter-route select').addEventListener('change', event => { talkRoutes.choose(event.target.value); event.target.blur(); });   // (the keys go to the slides again)
    textEditor.build(panel.querySelector('.texts-editor'));

    presenterTimer.init();
    presenterTimer.render();
    wirePresenterTools(panel);
    checkRow.setUp(panel);
    imageSwaps.setUpDropping(panel);
    slidesDrawer.setUp(panel);
    drawerAccess.setUp(panel);
    askToRecordRuns(panel);
    rehearsals.onPresenterOpen();   // every run is recorded once you said yes (section 10)

    panel.querySelector('.presenter-clock').textContent = formatClockTime(new Date());   // (at once: blank until the first tick, the clock box grew when it filled)
    presenter.refreshTimer = setInterval(() => {
      panel.querySelector('.presenter-timer').textContent = formatDuration(presenterTimer.elapsedMs());
      panel.querySelector('.presenter-clock').textContent = formatClockTime(new Date());
      rehearsals.renderRec();
      audienceConnection.ping();
      updatePresenterView();
    }, CONFIG.presenter.refreshMs);
    presenterLog.add('view', 'open');
    keepScreenAwake();   // the screen stays on while presenting, also on a phone
    fitStageToWindow();
    updatePresenterView();
  }

  /** The presenter view's markup: the slide, the side column, the notes under the slide, the big phone buttons and the four drawers.
      The texts come from the interface texts (data-ui, see section 4). */
  function presenterPanelHtml() {
    return '<div class="presenter-main"><div class="presenter-tool-chip" role="status" hidden></div>' + audienceView.frameHtml() + '</div>' +
      '<aside class="presenter-side" data-ui-aria-label="presenter.sideLabel">' +
        presenterHeadHtml() + presenterNextHtml() + presenterTopHtml() + presenterSetupHtml() + presenterRowsHtml() + presenterInfoHtml() + presenterControlsHtml() +
      '</aside>' + runShow.html() + presenterRoomHtml() + presenterNotesHtml() + stepDots.html() +   // (round 245: the status strip sits above the slide by its grid area; after the side column for Tab)   // (round 243: after the side column, so Tab meets the top bar (Slides, Keys, Full screen, Exit) first, as the eye does; the grid areas place it, nothing moves)
      presenterPhoneNavHtml() + presenterWindowPopHtml() + presenterRoutes.popHtml() + presenterDrawersHtml();
  }

  /** The top bar of the side column: the Slides and Keys drawers (G, ?), and Full screen and Exit in the corner. */
  function presenterHeadHtml() {
    return (
      '<div class="presenter-head">' +
        '<button type="button" class="presenter-open-drawer" data-drawer="slides-drawer" aria-expanded="false" aria-controls="presenter-slides-drawer" data-ui-title="slides.buttonTip">' + uiIcon('grid') + '<span data-ui="slides.title"></span></button>' +
        '<button type="button" class="presenter-open-drawer" data-drawer="keys-drawer" aria-expanded="false" aria-controls="presenter-keys-drawer" data-ui-aria-label="keys.title" data-ui-title="keys.buttonTip">' + uiIcon('keyboard') + '</button>' +
        presenterRoutes.html() +   // (the talk version that plays and a popover to change it, when the file has versions)
        (document.fullscreenEnabled ? '<button type="button" class="presenter-nav-fullscreen" data-ui-aria-label="controls.fullscreen" data-ui-title="presenter.fullscreenTip">' + uiIcon('fullscreen') + '</button>' : '') +
        '<button type="button" class="presenter-exit close-x" data-ui-title="presenter.exitButton" data-ui-aria-label="presenter.exitButton"></button>' +   // (leaving is never hidden in a list)
      '</div>');
  }

  /** What the next click does ("Next slide" and the target on one line), with the picture of it under it. */
  function presenterNextHtml() {
    return (
      '<div class="presenter-next-row">' +
        '<div class="presenter-next-head">' +
          '<div class="presenter-label"><span data-ui="presenter.nextLabel"></span>' +
            '<span class="presenter-clicks"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 2l14 10.5-6.2 1.1 3.7 7.4-2.7 1.3-3.7-7.5L5 19z"/></svg>' +
            '<span class="presenter-clicks-count"></span></span></div>' +
          '<div class="presenter-cue"></div>' +
          '<div class="presenter-next-words"></div>' +   // (round 244: the next slide's first words and the chapter's planned time left)
        '</div>' +
        '<div class="presenter-preview-caption" aria-hidden="true" data-ui="presenter.afterClick"></div>' +   // (a tablet lying down only: names the picture)
        '<div class="presenter-preview-box"><div class="presenter-preview still-slide"></div></div>' +   // (the box is the room; the picture fits it at 16:9, centred)
      '</div>');
  }

  /** The time card: the planned time left in large type, the time since the start, the pace, the clock, and the rehearsal ghost line. */
  function presenterTopHtml() {
    return (
      '<div class="presenter-top" role="group" data-ui-aria-label="presenter.timeLabel">' +
        '<div class="presenter-time-main"><span class="presenter-countdown" data-ui-title="presenter.countdownTooltip"></span>' +
          '<span class="presenter-clock-box">' + uiIcon('clock') + '<span class="presenter-clock" data-ui-title="presenter.clockTooltip"></span></span>' +   // (the clock beside Start / Pause: never alone on a line of its own)
          '<button type="button" class="presenter-pause" data-ui="presenter.pause"></button></div>' +   // the timer's Start / Pause
        '<div class="presenter-time-sub"><span class="presenter-elapsed">' + uiIcon('timer') + '<span class="presenter-timer" data-ui-title="presenter.timerTooltip">00:00</span></span>' +
          '<span class="presenter-pace"></span></div>' +
        '<div class="presenter-ghost-wrap" hidden><div class="presenter-ghost" hidden></div><button type="button" class="presenter-ghost-skip" data-ui="presenter.ghostSkip" hidden></button></div>' +   // (round 245: where the last kept run was at this slide; rehearsalGhost)
        '<div class="presenter-time-bar" role="group" data-ui-aria-label="timebar.label"></div><div class="presenter-time-tip" role="tooltip" hidden></div>' +   // one segment per chapter, filling in its pace colour (chapterTimeBar)
      '</div>');
  }

  /** The status strip for the room above the slide (round 245, presenterStates): the LIVE / HELD tag, the live states and, at its end while the private search is open, what the audience sees (round 246: never over the Next picture); its room is always kept. */
  function presenterRoomHtml() {
    return '<div class="presenter-room"><span class="presenter-room-tag" hidden></span>' + readyLight.html() + presenterStatesHtml() + audienceView.html() + '</div>';
  }

  /** The live states of the status strip: a dot, the words and Stop for each one that is on. */
  function presenterStatesHtml() {
    const item = (name, extra, stop) => '<span class="presenter-state" data-state="' + name + '" hidden><i aria-hidden="true"></i><span class="presenter-state-word"' + (name === 'hold' || name === 'blank' ? '' : ' data-ui="states.' + name + '"') + '></span>' +
      (name === 'hold' ? '' : '<span class="presenter-state-short" aria-hidden="true"' + (name === 'blank' || name === 'rehearse' ? '' : ' data-ui="states.short.' + name + '"') + '></span>') +   // (round 246: the short words a short strip shows before the dot; the words of hold and black or white, and the short words of black or white and the rehearsal, are written by presenterStates.render)
      (extra || '') + (stop ? '<button type="button" class="presenter-state-stop" data-stop="' + name + '"></button>' : '') + '</span>';
    return '<div class="presenter-states" role="group" data-ui-aria-label="states.label" hidden>' +
      item('hold', '<button type="button" class="presenter-state-stop presenter-hold-edit" data-ui="hold.messageShort" data-ui-title="hold.note"></button>', true) + item('blank') + item('paused', '', true) + item('over', '<span class="presenter-over-time"></span>') + item('rehearse', '<span class="presenter-rec" hidden></span>', true) + item('recording') + item('coach', '<span class="presenter-coach-hint" hidden></span>') +   // ("REC 0:12" while the voice is recorded: rehearsals.renderRec; the coach's pace hint: rehearsalCoach.renderHint)
      item('camera', '', true) + item('captions') + item('windows', '<button type="button" class="presenter-state-stop presenter-windows-toggle" aria-expanded="false" aria-controls="presenterWindowPop" data-ui="states.windowsControls"></button>') + item('offline') + '</div>';
  }

  /** What is set before the talk (the talk version, the camera, the record question): shown until the first Next, then under More › Set up. */
  function presenterSetupHtml() {
    return (
      '<div class="presenter-setup-slot"><div class="presenter-setup" role="group" data-ui-aria-label="setup.title">' +
        '<button type="button" class="presenter-setup-open" aria-expanded="false"><span data-ui="setup.title"></span><i class="presenter-setup-dot" hidden></i><span aria-hidden="true">›</span></button>' +   // (a phone: the box is this one line, a press opens it as a sheet)
        '<div class="presenter-setup-title" data-ui="setup.title"></div>' +
        '<label class="presenter-route" hidden><span data-ui="route.label"></span> <select></select></label>' +   // the talk version presented (section 10 talkRoutes)
        '<div class="rehearse-ask" role="group" data-ui-aria-label="rehearse.askText" hidden><span data-ui="rehearse.askText"></span><button type="button" class="rehearse-ask-yes" data-ui="rehearse.askYes"></button><button type="button" class="rehearse-ask-no" data-ui="rehearse.askNo"></button></div>' +   // (the question about recording runs: asked here, never as a toast over the notes)
        '<button type="button" class="presenter-setup-done" data-ui="setup.done" hidden></button>' +   // (the camera row goes before it: liveCamera.updateRow)
      '</div></div>');   // (the slot keeps the closed row's place while the open box floats over the column: nothing under it moves)
  }

  /** The rows that open on demand: hold message, break, captions, and the cue light (the live screen row joins them; the extra windows' rows are in presenterWindowPopHtml). */
  function presenterRowsHtml() {
    return (
      '<div class="presenter-rows">' +
      '<div class="presenter-hold-row" hidden><label class="presenter-hold-label"><span data-ui="hold.messageShort"></span><input class="presenter-hold-message" type="text" maxlength="80" autocomplete="off" data-ui-placeholder="hold.placeholder" data-ui-aria-label="hold.messageLabel" data-ui-title="hold.note"></label><span class="presenter-hold-hint"></span></div>' +
      breakControl.html() +   // the live break control
      '<div class="presenter-stage-row presenter-captions-row" hidden><span class="presenter-prompter-label" data-ui="captions.rowLabel"></span><span class="presenter-captions-state" role="status"></span>' +
        '<button class="presenter-captions-download" hidden></button><button class="presenter-captions-stop" data-ui="captions.stop"></button></div>' +   // the live captions' state (on this computer or through the internet, translations)
      '<div class="presenter-cue-light" role="status" hidden><i aria-hidden="true"></i><span></span></div>' +   // the production cue that needs attention (operatorDesk)
      '</div>');
  }

  /** The controls of the extra windows (the message to the speaker, the teleprompter, the broadcast overlay): one panel over the column that the "Extra windows" chip opens, so a window opening never adds a row or moves anything. */
  function presenterWindowPopHtml() {
    return (
      '<div class="presenter-window-pop" id="presenterWindowPop" role="group" data-ui-aria-label="states.windows" hidden>' +
      '<div class="presenter-stage-row presenter-confidence-row" hidden><input class="presenter-stage-message" type="text" maxlength="140" autocomplete="off" data-ui-placeholder="conf.messagePlaceholder" data-ui-aria-label="conf.messageLabel">' +
        '<label class="presenter-stage-notes-label"><input class="presenter-stage-notes" type="checkbox"> <span data-ui="conf.showNotes"></span></label>' +
        '<button class="presenter-stage-clear" data-ui="conf.clear"></button><button class="presenter-stage-close" data-ui="conf.close"></button></div>' +   // the message to the speaker (confidence monitor)
      '<div class="presenter-stage-row presenter-prompter-row" hidden><span class="presenter-prompter-label" data-ui="prompter.rowLabel"></span><button class="presenter-prompter-pause"></button><button class="presenter-prompter-close" data-ui="prompter.close"></button></div>' +   // the teleprompter's pause button
      '<div class="presenter-stage-row presenter-overlay-row" hidden><span class="presenter-prompter-label" data-ui="overlay.rowLabel"></span><button class="presenter-overlay-show"></button>' +   // the broadcast overlay's row
        '<select class="presenter-overlay-auto" data-ui-aria-label="overlay.autoLabel"><option value="chapter" data-ui="overlay.autoChapter"></option><option value="slide" data-ui="overlay.autoSlide"></option><option value="off" data-ui="overlay.autoOff"></option></select>' +
        '<select class="presenter-overlay-seconds" data-ui-aria-label="overlay.secondsLabel"><option value="0" data-ui="overlay.secondsStay"></option>' + [4, 6, 8, 12, 20].map(seconds => '<option value="' + seconds + '">' + ui('overlay.seconds', { n: seconds }) + '</option>').join('') + '</select>' +
        '<label class="presenter-overlay-captions-label"><input class="presenter-overlay-captions" type="checkbox"> <span data-ui="overlay.captions"></span></label><button class="presenter-overlay-close" data-ui="overlay.close"></button></div>' +
      '</div>');
  }

  /** The speaker and recovery boxes, the event log and the checks (only what needs a look). */
  function presenterInfoHtml() {
    return (
      '<div class="presenter-speaker" hidden></div>' +   // who speaks, who is next (speakerPanel)
      '<div class="presenter-recover" hidden></div>' +   // the time-recovery suggestion (timeRecovery)
      '<section class="presenter-log" hidden data-ui-aria-label="log.title"><div class="presenter-label" data-ui="log.title"></div><ol class="presenter-log-list"></ol>' +
        '<div class="presenter-log-bar"><select class="presenter-log-format" data-ui-aria-label="log.formatLabel"><option value="txt" data-ui="log.formatTxt"></option><option value="csv" data-ui="log.formatCsv"></option></select>' +
        '<button class="presenter-log-export" data-ui="log.export"></button><button class="presenter-log-clear" data-ui="log.clear"></button></div></section>' +
      '<div class="presenter-checks" aria-live="polite"></div>' +   // (the audience window and the other checks: warnings only)
      '<section class="presenter-upnext" data-ui-aria-label="upnext.title"><div class="presenter-label" data-ui="upnext.title"></div><div class="presenter-upnext-row"></div></section>');   // the next three slides in the free room (upNextStrip)
  }

  /** One button of the control row: an icon over a short word (only the icon in a narrow column; the word stays its name). */
  function presenterToolHtml(name, icon, label, tip, extra) {
    return '<button type="button" class="presenter-' + name + '" data-ui-title="' + tip + '" ' + (extra || 'aria-pressed="false"') + '>' + uiIcon(icon) + '<span class="presenter-tool-label" data-ui="' + label + '"></span></button>';
  }

  /** The control row at the bottom of the side column: Back, n / N, Next, then Black, Pen, Spotlight, Zoom, Hold and More. */
  function presenterControlsHtml() {
    return (
      '<div class="presenter-controls">' +
        '<div class="presenter-nav" role="group" data-ui-aria-label="controls.label">' +
          '<button type="button" class="presenter-nav-back" data-ui-aria-label="controls.previous" data-ui-title="controls.previous">' + uiIcon('back') + '</button>' +
          '<span class="presenter-nav-count"></span>' +
          '<button type="button" class="presenter-nav-next" data-ui-aria-label="controls.next" data-ui-title="controls.next">' + uiIcon('chevron') + '<span class="presenter-nav-next-label" aria-hidden="true" data-ui="controls.next"></span></button>' +
        '</div>' +
        '<div class="presenter-tools" role="group" data-ui-aria-label="presenter.toolsLabel">' +
          presenterToolHtml('black', 'screenBlack', 'presenter.blackButton', 'presenter.blackTooltip') +
          presenterToolHtml('pen', 'pen', 'presenter.penButton', 'presenter.penTooltip') +
          presenterToolHtml('spotlight', 'spotlight', 'presenter.spotlightButton', 'presenter.spotlightTooltip') +
          presenterToolHtml('zoom', 'zoomIn', 'presenter.zoomButton', 'presenter.zoomTooltip') +
          presenterToolHtml('hold', 'screenHold', 'hold.button', 'hold.tooltip') +   // the hold screen
          presenterToolHtml('more', 'more', 'presenter.moreButton', 'presenter.moreTooltip', 'aria-expanded="false" aria-haspopup="true" aria-controls="presenterMorePanel" data-ui-aria-label="presenter.moreButton"') +
          presenterMoreHtml() +
        '</div>' +
      '</div>');
  }

  /** The More list in two groups: what you may need now, and what sets up or rehearses the talk. Each item is a row: icon, words, its key at the right. */
  function presenterMoreHtml() {
    const group = (key, items) => '<div class="presenter-more-group" role="group" data-ui-aria-label="' + key + '"><span class="presenter-more-heading" data-ui="' + key + '" aria-hidden="true"></span>' + items + '</div>';
    const item = (name, icon, label, tip, key, extra) => '<button type="button" class="presenter-' + name + '"' + (tip ? ' data-ui-title="' + tip + '"' : '') + (extra ? ' ' + extra : '') + '>' + uiIcon(icon) +
      '<span data-ui="' + label + '"></span>' + (key ? '<kbd aria-hidden="true">' + escapeHtml(keyLabel(KEYS[key][0])) + '</kbd>' : '') + '</button>';
    return (
      '<div class="presenter-more-panel" id="presenterMorePanel" role="group" hidden data-ui-aria-label="presenter.moreButton">' +
        '<span class="presenter-more-title" data-ui="presenter.moreButton" aria-hidden="true"></span>' +   // (a phone: the sheet's title, level with its close button)
        '<button type="button" class="presenter-more-close close-x" data-ui-title="dialog.close" data-ui-aria-label="presenter.sheetClose"></button>' +   // (a phone: the list is a sheet)
        group('more.nowHeading',
          item('search', 'search', 'qa.findButton', 'qa.findTooltip', 'search') +   // the private Q&A search (section 11b)
          item('white', 'screenWhite', 'presenter.whiteButton', 'presenter.whiteTooltip', 'white', 'aria-pressed="false"') +
          item('zoom-more', 'zoomIn', 'presenter.zoomButton', 'presenter.zoomTooltip', '', 'aria-pressed="false"') +   // (a phone only: the tools row has no Zoom there; a tap on the preview then zooms where you tap)
          (liveScreen.supported() ? item('demo-choose', 'screenShare', 'demo.choose', 'demo.chooseTip') : '') +   // Demo mode: the window or screen for O (12c-demo)
          item('hold-type', 'comment', 'hold.messageButton', 'hold.messageTooltip') +   // shows the hold message field, to type it before Hold
          item('reset', 'rotateCcw', 'presenter.reset', 'presenter.resetTooltip') +
          (speech.supported() ? item('listen', 'volume', 'ear.button', 'ear.tooltip', 'listen', 'aria-pressed="false"') : '') +   // (round 271: this slide read aloud in your ears; only where the browser can speak)
          item('ink-pdf', 'printer', 'presenter.inkPdf') +   // the slides with the lines drawn in this talk, as a PDF (section 9)
          item('ink-clear', 'trash', 'presenter.inkClear') +   // the lines drawn on every slide go
          item('chapters-toggle', 'list', 'presenter.chaptersButton', 'presenter.chaptersTooltip', 'chapters')) +   // (a phone only: the chapters have their edge tab elsewhere)
        group('more.setupHeading',
          item('setup-toggle', 'sliders', 'setup.button', 'setup.tooltip', '', 'aria-expanded="false"') +   // the talk version and the camera again (presenterSetup)
          item('rehearse', 'timer', 'rehearse.button', 'rehearse.buttonTooltip', '', 'aria-pressed="false"') +   // record this run (section 10 rehearsals)
          item('rehearse-voice', 'mic', 'rehearse.voiceButton', 'rehearse.voiceTooltip', '', 'aria-pressed="false"') +   // record my voice in the next rehearsal
          item('rehearse-coach', 'lightbulb', 'coach.button', 'coach.tooltip', '', 'aria-pressed="false"') +   // the Presenter Coach in the next rehearsal
          (narratedPlay.hasAny() ? item('narrated', 'play', 'narrated.button', 'narrated.tooltip') : '') +   // Play narrated
          item('connect', 'link', 'connect.button', 'connect.tooltip') +   // screens, windows, phone, devices, microphone, Tech check (connectHub, section 12e)
          item('log-toggle', 'history', 'log.button', 'log.tooltip', '', 'aria-expanded="false"') +   // the event log
          item('settings', 'settings', 'presenter.settingsButton', 'presenter.settingsTooltip', 'settings')) +
      '</div>');
  }

  /** The notes under the slide: their label with Next? (voice), A− and A+, then the notes. */
  function presenterNotesHtml() {
    return (
      '<section class="presenter-notes-pane" data-ui-aria-label="presenter.notesPaneLabel">' +
        '<div class="presenter-label presenter-notes-label"><span data-ui="presenter.notesLabel"></span>' +
          '<span class="presenter-voice-next" role="status" hidden data-ui="voice.next" data-ui-title="voice.nextTip"></span>' +   // (the last note line was said: voiceFollow, 16-voice-follow)
          '<button class="notes-smaller" data-ui-title="presenter.notesSmaller" data-ui-aria-label="presenter.notesSmallerName">A−</button>' +
          '<button class="notes-bigger" data-ui-title="presenter.notesBigger" data-ui-aria-label="presenter.notesBiggerName">A+</button>' +
          '<button type="button" class="presenter-preview-size" aria-pressed="false"><span aria-hidden="true">▭</span></button></div>' +   // (a phone: a smaller slide, more room for the notes)
        '<span class="sr-only" id="presenterNotesName" data-ui="presenter.notesTextLabel"></span>' +   // (the notes box may hold slide words: the name comes from this English element (aria-labelledby wins); the aria-label stays as the fallback)
        '<div class="presenter-notes" tabindex="0" role="region" aria-labelledby="presenterNotesName" data-ui-aria-label="presenter.notesTextLabel"></div>' +
      '</section>');
  }

  /** Big Back and Next under the notes on a phone or a portrait tablet (hidden on a wide screen). */
  function presenterPhoneNavHtml() {
    return (
      '<div class="presenter-phone-nav" role="group" data-ui-aria-label="presenter.phoneNavLabel">' +
      '<button type="button" class="presenter-phone-back" data-ui="controls.previous"></button>' +
      '<span class="presenter-phone-mid">' +
        '<button type="button" class="presenter-phone-hold" hidden aria-pressed="false"></button>' +   // (only while an audience output is connected)
        '<span class="presenter-phone-info"><span class="presenter-phone-count" aria-hidden="true"></span>' +
        '<span class="presenter-phone-link" role="status" hidden><i aria-hidden="true"></i><span></span></span></span></span>' +
      '<button type="button" class="presenter-phone-next"><span data-ui="controls.next"></span><small class="presenter-phone-next-title" aria-hidden="true"></small></button></div>');
  }

  /** One drawer: its close button (a phone), its edge tab (an icon; a button for the keyboard) and `inner`. */
  function presenterDrawerHtml(tag, kind, key, inner, icon, tip) {
    const id = 'presenter-' + kind.split(' ').pop();   // (the id the edge tab and the top-bar button name in aria-controls)
    return '<' + tag + ' id="' + id + '" class="presenter-drawer ' + kind + '" data-ui-aria-label="' + key + '">' +
      '<button type="button" class="presenter-sheet-close close-x" data-ui-title="dialog.close" data-ui-aria-label="presenter.sheetClose"></button>' +
      '<button type="button" class="presenter-drawer-tab" aria-expanded="false" aria-controls="' + id + '" data-ui-aria-label="' + key + '" data-ui-title="' + tip + '">' + uiIcon(icon) + '<span class="presenter-drawer-tab-word" aria-hidden="true" data-ui="' + key + '"></span></button>' + inner + '</' + tag + '>';
  }

  /** The four drawers: Chapters (right edge) and Texts (left edge) have an edge tab; Slides and Keys open from the top bar. */
  function presenterDrawersHtml() {
    const label = name => '<div class="presenter-label"><span data-ui="' + name + '.title"></span> <small data-ui="' + name + '.hint"></small></div>';
    return presenterDrawerHtml('nav', 'chapters-drawer', 'chapters.title', label('chapters') + '<div class="presenter-chapters"></div>', 'list', 'chapters.tabTip') +
      presenterDrawerHtml('aside', 'keys-drawer', 'keys.title', label('keys') + '<div class="presenter-keys"></div>' +
        '<div class="presenter-last-key"><span data-ui="keys.lastKey"></span> <kbd>–</kbd></div>', 'keyboard', 'keys.buttonTip') +
      presenterDrawerHtml('nav', 'is-left slides-drawer', 'slides.title', label('slides') + '<div class="slide-grid"></div>', 'grid', 'slides.buttonTip') +
      presenterDrawerHtml('aside', 'is-left texts-drawer', 'texts.title', '<div class="texts-editor"></div>', 'type', 'texts.tabTip');
  }

