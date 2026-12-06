//@ Section 10b: buildPresenterPanel, askToRecordRuns, hide and move the presenter view (continues the PRESENTER-ONLY block).
//@ uses: deck, presenter, DEFAULT_TITLE, ui, captionControls, narratedPlay, prompter, stage, editor, soloScreen, qaPreview (from 02-state, 10-timer, 04-texts, 16-caption-translation, 16-booth-captions, 12c-confidence-prompter, 17-editor-core, 10b-presenter-view, 11b-private-preview)
//@ where: presenter-only
  /** Builds the presenter view and starts its timer, clock and checks. */
  function buildPresenterPanel() {
    deck.classList.add('is-presenter');
    document.title = DEFAULT_TITLE + ' · ' + ui('presenter.windowTitle');
    const panel = presenter.panel = document.createElement('div');
    panel.className = 'presenter-view';
    panel.innerHTML = presenterPanelHtml();
    panel.querySelector('.presenter-more-panel').classList.toggle('is-solo', soloScreen());   // (presenting on its own screen: the extra-window buttons are left out)
    deck.insertBefore(panel, deck.querySelector('.controls'));
    panel.querySelector('.presenter-main').appendChild(stage);
    qaPreview.setUp(panel);   // the private Q&A search and preview over the slide (section 11b)
    applyPresenterTexts();

    fillChapterList(panel);
    panel.querySelector('.presenter-route select').addEventListener('change', event => { talkRoutes.choose(event.target.value); event.target.blur(); });   // (the keys go to the slides again)
    reorderChapterList();
    textEditor.build(panel.querySelector('.texts-editor'));

    presenterTimer.init();
    presenterTimer.render();
    wirePresenterTools(panel);
    checkRow.setUp(panel);
    imageSwaps.setUpDropping(panel);
    slidesDrawer.setUp(panel);
    askToRecordRuns(panel); const askTimer = setInterval(() => { const ask = panel.querySelector('.rehearse-ask'); if (ask && panel.isConnected && presenterTimer.waitingForFirstAdvance) return; if (ask) ask.remove(); clearInterval(askTimer); }, 400);   // (the question goes once the talk has started)
    rehearsals.onPresenterOpen();   // every run is recorded once you said yes (section 10)

    presenter.refreshTimer = setInterval(() => {
      panel.querySelector('.presenter-timer').textContent = formatDuration(presenterTimer.elapsedMs());
      panel.querySelector('.presenter-clock').textContent = formatClockTime(new Date());
      audienceConnection.ping();
      updatePresenterView();
    }, CONFIG.presenter.refreshMs);
    presenterLog.add('view', 'open');   // (round 23A)
    keepScreenAwake();   // the screen stays on while presenting, also on a phone (round 30B)
    fitStageToWindow();
    updatePresenterView();
  }

  /** The presenter view's markup: the slide, the side column (timer, tools, More list, rows, next cue, notes), the phone buttons
      and the four drawers. The texts come from the interface texts (data-ui, see section 4). */
  function presenterPanelHtml() {
    return (
      '<div class="presenter-main"></div>' +
      '<aside class="presenter-side" data-ui-aria-label="presenter.sideLabel">' +
        '<div class="presenter-top"><span class="presenter-timer" data-ui-title="presenter.timerTooltip">00:00</span>' +
          '<span class="presenter-countdown" data-ui-title="presenter.countdownTooltip"></span>' +
          '<span class="presenter-clock" data-ui-title="presenter.clockTooltip"></span></div>' +
        '<div class="presenter-pace"></div>' +
        '<label class="presenter-route" hidden><span data-ui="route.label"></span> <select></select></label>' +   // the talk version presented (section 10 talkRoutes)
        // round 26B: what the talk needs stays in view (Pause, Hold audience, Spotlight, Zoom, Find); setup and checks are behind More
        '<div class="presenter-tools">' +
          '<button class="presenter-pause" data-ui="presenter.pause"></button>' +
          '<button class="presenter-hold" data-ui="hold.button" data-ui-title="hold.tooltip" aria-pressed="false"></button>' +   // the hold screen (round 23A)
          '<button class="presenter-spotlight" data-ui="presenter.spotlightButton" data-ui-title="presenter.spotlightTooltip"></button>' +
          '<button class="presenter-zoom" data-ui="presenter.zoomButton" data-ui-title="presenter.zoomTooltip"></button>' +
          '<button class="presenter-search" data-ui="qa.findButton" data-ui-title="qa.findTooltip"></button>' +   // the private Q&A search (section 11b)
          '<button class="presenter-more" data-ui="presenter.moreButton" data-ui-title="presenter.moreTooltip" aria-expanded="false" aria-haspopup="true"></button>' +
          '<div class="presenter-more-panel" role="group" hidden data-ui-aria-label="presenter.moreTooltip">' +
            '<button type="button" class="presenter-more-close" data-ui="presenter.sheetClose"></button>' +   // (a phone: the list is a sheet, round 32A)
            '<button class="presenter-reset" data-ui="presenter.reset"></button>' +
            '<button class="presenter-rehearse" data-ui="rehearse.button" data-ui-title="rehearse.buttonTooltip" aria-pressed="false"></button>' +   // record this run (section 10 rehearsals)
            '<button class="presenter-rehearse-voice" data-ui="rehearse.voiceButton" data-ui-title="rehearse.voiceTooltip" aria-pressed="false"></button>' +   // record my voice in the next rehearsal (round 33B)
            (narratedPlay.hasAny() ? '<button class="presenter-narrated" data-ui="narrated.button" data-ui-title="narrated.tooltip"></button>' : '') +   // Play narrated (round 24B)
            '<button class="presenter-log-toggle" data-ui="log.button" data-ui-title="log.tooltip" aria-expanded="false"></button>' +   // the event log (round 23A)
            '<button class="presenter-techcheck" data-ui="tech.button" data-ui-title="tech.tooltip"></button>' +   // the Tech check (round 27B)
            '<button class="presenter-phone-remote" data-ui="remote.button" data-ui-title="remote.tooltip"></button>' +   // Phone as remote (round 39, js 12d)
            '<button class="presenter-devices" data-ui="devices.button" data-ui-title="devices.tooltip"></button>' +   // Stream Deck and Spotlight (section 12e)
            '<button class="presenter-open-audience" data-ui="presenter.openAudienceButton" data-ui-title="presenter.openAudienceTooltip"></button>' +   // opens the audience window even where the view is solo
            '<button class="presenter-chapters-toggle" data-ui="presenter.chaptersButton" data-ui-title="presenter.chaptersTooltip"></button>' +
            '<button class="presenter-second" data-ui="second.button" data-ui-title="second.tooltip"></button>' +   // a second audience window in another language (round 28A, section 12c)
            '<button class="presenter-confidence" data-ui="conf.button" data-ui-title="conf.tooltip"></button>' +   // the confidence monitor for the stage (round 28A)
            '<button class="presenter-prompter" data-ui="prompter.button" data-ui-title="prompter.tooltip"></button>' +   // the teleprompter (round 32B)
            '<button class="presenter-reading" data-ui="readview.button" data-ui-title="readview.tooltip"></button>' +   // the reading view: the slide as large text (round 34A)
            '<button class="presenter-operator" data-ui="operator.button" data-ui-title="operator.tooltip"></button>' +   // the operator window for the production cues (round 34B)
            '<button class="presenter-overlay" data-ui="overlay.button" data-ui-title="overlay.tooltip"></button>' +   // the broadcast overlay (round 34B)
            '<button class="presenter-move" data-ui="presenter.projectorButton" data-ui-title="presenter.projectorTooltip"></button>' +   // the Screens dialog (section 12c)
            '<button class="presenter-share" data-ui="share.button" data-ui-title="share.tooltip"></button>' +   // the window for screen sharing (Teams, Zoom)
            '<button class="presenter-settings" data-ui="presenter.settingsButton" data-ui-title="presenter.settingsTooltip"></button>' +
            '<button class="presenter-exit" data-ui="presenter.exitButton"></button>' +
          '</div>' +
        '</div>' +
        '<div class="presenter-hold-row"><input class="presenter-hold-message" type="text" maxlength="80" autocomplete="off" data-ui-placeholder="hold.placeholder" data-ui-aria-label="hold.messageLabel">' +
          '<span class="presenter-hold-note" hidden data-ui="hold.note"></span></div>' +   // (round 23A)
        '<div class="presenter-stage-row" hidden><input class="presenter-stage-message" type="text" maxlength="140" autocomplete="off" data-ui-placeholder="conf.messagePlaceholder" data-ui-aria-label="conf.messageLabel">' +
          '<label class="presenter-stage-notes-label"><input class="presenter-stage-notes" type="checkbox"> <span data-ui="conf.showNotes"></span></label>' +
          '<button class="presenter-stage-clear" data-ui="conf.clear"></button><button class="presenter-stage-close" data-ui="conf.close"></button></div>' +   // the message to the speaker (confidence monitor, round 28A)
        '<div class="presenter-stage-row presenter-prompter-row" hidden><span class="presenter-prompter-label" data-ui="prompter.rowLabel"></span><button class="presenter-prompter-pause"></button><button class="presenter-prompter-close" data-ui="prompter.close"></button></div>' +   // the teleprompter's pause button (round 32B)
        '<div class="presenter-stage-row presenter-overlay-row" hidden><span class="presenter-prompter-label" data-ui="overlay.rowLabel"></span><button class="presenter-overlay-show"></button>' +   // the broadcast overlay's row (round 34B)
          '<select class="presenter-overlay-auto" data-ui-aria-label="overlay.autoLabel"><option value="chapter" data-ui="overlay.autoChapter"></option><option value="slide" data-ui="overlay.autoSlide"></option><option value="off" data-ui="overlay.autoOff"></option></select>' +
          '<select class="presenter-overlay-seconds" data-ui-aria-label="overlay.secondsLabel"><option value="0" data-ui="overlay.secondsStay"></option>' + [4, 6, 8, 12, 20].map(seconds => '<option value="' + seconds + '">' + ui('overlay.seconds', { n: seconds }) + '</option>').join('') + '</select>' +
          '<label class="presenter-overlay-captions-label"><input class="presenter-overlay-captions" type="checkbox"> <span data-ui="overlay.captions"></span></label><button class="presenter-overlay-close" data-ui="overlay.close"></button></div>' +
        '<div class="presenter-stage-row presenter-captions-row" hidden><span class="presenter-prompter-label" data-ui="captions.rowLabel"></span><span class="presenter-captions-state" role="status"></span>' +
          '<button class="presenter-captions-download" hidden></button><button class="presenter-captions-stop" data-ui="captions.stop"></button></div>' +   // the live captions' state (round 39: on this computer or through the internet, translations)
        '<div class="presenter-cue-light" role="status" hidden><i aria-hidden="true"></i><span></span></div>' +   // the production cue that needs attention (round 34B, operatorDesk)
        '<div class="presenter-next-row">' +
          '<div class="presenter-next-text">' +
            '<div class="presenter-label"><span data-ui="presenter.nextLabel"></span>' +
              '<span class="presenter-clicks"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 2l14 10.5-6.2 1.1 3.7 7.4-2.7 1.3-3.7-7.5L5 19z"/></svg>' +
              '<span class="presenter-clicks-count"></span></span></div>' +
            '<div class="presenter-cue"></div>' +
          '</div>' +
          '<div class="presenter-preview still-slide"></div>' +
        '</div>' +
        '<div class="presenter-checks" aria-live="polite"></div>' +   // (the audience status and the other checks sit under the next cue, round 26B)
        '<div class="presenter-speaker" hidden></div>' +   // who speaks, who is next (round 27B, speakerPanel)
        '<div class="presenter-recover" hidden></div>' +   // the time-recovery suggestion (round 27B, timeRecovery)
        '<section class="presenter-log" hidden data-ui-aria-label="log.title"><div class="presenter-label" data-ui="log.title"></div><ol class="presenter-log-list"></ol>' +
          '<div class="presenter-log-bar"><select class="presenter-log-format" data-ui-aria-label="log.formatLabel"><option value="txt" data-ui="log.formatTxt"></option><option value="csv" data-ui="log.formatCsv"></option></select>' +
          '<button class="presenter-log-export" data-ui="log.export"></button><button class="presenter-log-clear" data-ui="log.clear"></button></div></section>' +
        '<div class="presenter-label presenter-notes-label"><span data-ui="presenter.notesLabel"></span>' +
          '<button class="notes-smaller" data-ui-title="presenter.notesSmaller" data-ui-aria-label="presenter.notesSmaller">A−</button>' +
          '<button class="notes-bigger" data-ui-title="presenter.notesBigger" data-ui-aria-label="presenter.notesBigger">A+</button>' +
          '<button type="button" class="presenter-preview-size" aria-pressed="false"><span aria-hidden="true">▭</span></button></div>' +   // (a phone: a smaller slide, more room for the notes; round 32A)
        '<div class="presenter-notes"></div>' +
      '</aside>' +
      // a phone or a portrait tablet: big Back and Next under the notes (round 30B; hidden on a wide screen, see CSS "Presenter view on a phone")
      '<div class="presenter-phone-nav" role="group" data-ui-aria-label="presenter.phoneNavLabel">' +
        '<button type="button" class="presenter-phone-back" data-ui="controls.previous"></button>' +
        '<span class="presenter-phone-mid">' +
          '<button type="button" class="presenter-phone-hold" hidden aria-pressed="false"></button>' +   // (only while an audience output is connected, round 32A)
          '<span class="presenter-phone-info"><span class="presenter-phone-count" aria-hidden="true"></span>' +
          '<span class="presenter-phone-link" role="status" hidden><i aria-hidden="true"></i><span></span></span></span></span>' +
        '<button type="button" class="presenter-phone-next" data-ui="controls.next"></button></div>' +
      // right edge: Chapters (upper half) and Keys (lower half); left edge: Slides and Texts
      '<nav class="presenter-drawer chapters-drawer" data-ui-aria-label="chapters.title">' +
        '<button type="button" class="presenter-sheet-close" data-ui="presenter.sheetClose"></button>' +
        '<div class="presenter-drawer-tab" aria-hidden="true" data-ui="chapters.title"></div>' +
        '<div class="presenter-label"><span data-ui="chapters.title"></span> <small data-ui="chapters.hint"></small></div>' +
        '<div class="presenter-chapters"></div>' +
      '</nav>' +
      '<aside class="presenter-drawer keys-drawer" data-ui-aria-label="keys.title">' +
        '<button type="button" class="presenter-sheet-close" data-ui="presenter.sheetClose"></button>' +
        '<div class="presenter-drawer-tab" aria-hidden="true" data-ui="keys.title"></div>' +
        '<div class="presenter-label"><span data-ui="keys.title"></span> <small data-ui="keys.hint"></small></div>' +
        '<div class="presenter-keys"></div>' +
        '<div class="presenter-last-key"><span data-ui="keys.lastKey"></span> <kbd>–</kbd></div>' +
      '</aside>' +
      '<nav class="presenter-drawer is-left slides-drawer" data-ui-aria-label="slides.title">' +
        '<button type="button" class="presenter-sheet-close" data-ui="presenter.sheetClose"></button>' +
        '<div class="presenter-drawer-tab" aria-hidden="true" data-ui="slides.title"></div>' +
        '<div class="presenter-label"><span data-ui="slides.title"></span> <small data-ui="slides.hint"></small></div>' +
        '<div class="slide-grid"></div>' +
      '</nav>' +
      '<aside class="presenter-drawer is-left texts-drawer" data-ui-aria-label="texts.title">' +
        '<button type="button" class="presenter-sheet-close" data-ui="presenter.sheetClose"></button>' +
        '<div class="presenter-drawer-tab" aria-hidden="true" data-ui="texts.title"></div>' +
        '<div class="texts-editor"></div>' +
      '</aside>'
    );
  }

  /** Fills the presenter view's chapter list: a button per slide (backup slides under their own heading), arrow keys along it. */
  function fillChapterList(panel) {
    const chapterList = panel.querySelector('.presenter-chapters');
    scenes.forEach((scene, index) => {
      if (index === mainSlideCount) {   // backup slides get their own heading
        const heading = document.createElement('div');
        heading.className = 'presenter-chapters-heading';
        heading.dataset.ui = 'slides.backupHeading';
        heading.textContent = ui('slides.backupHeading');
        chapterList.appendChild(heading);
      }
      const button = document.createElement('button');
      button.innerHTML = '<b>' + escapeHtml(slideNumberText(index)) + '</b><span class="chapter-title"></span><span class="chapter-time"></span>';
      button.classList.toggle('is-backup', isBackupSlide(index));
      button.addEventListener('click', () => {
        button.blur();
        chapterDrawer.close();   // a chosen chapter closes the drawer
        goToSlide(index);
      });
      chapterList.appendChild(button);
    });
    updateChapterListTitles();
    chapterList.addEventListener('keydown', event => {   // ↑ ↓ Home End go along the chapters (the slide keys do not also fire)
      if (!['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key) || !event.target.closest('button')) return;
      const rows = chapterListButtons().filter(row => row.getClientRects().length).sort((a, b) => (parseFloat(a.style.order) || 0) - (parseFloat(b.style.order) || 0)), at = rows.indexOf(event.target.closest('button'));
      event.preventDefault();
      event.stopPropagation();
      if (at >= 0) rows[event.key === 'Home' ? 0 : event.key === 'End' ? rows.length - 1 : Math.min(rows.length - 1, Math.max(0, at + (event.key === 'ArrowDown' ? 1 : -1)))].focus();
    });
  }

  /** Wires the presenter view's buttons (tools, More list, rows, notes size, phone Back and Next) and sets up the boxes that own a part of it. */
  function wirePresenterTools(panel) {
    const onToolClick = (selector, action) => panel.querySelector(selector).addEventListener('click', event => {
      focusReturn.note(event.currentTarget);
      event.currentTarget.blur();
      action();
      updatePresenterView();
    });
    onToolClick('.presenter-pause', () => presenterTimer.togglePause());
    onToolClick('.presenter-reset', () => {
      const hasRealizedTimes = presenterTimer.initialized && scenes.some((scene, index) => paceTracker.spentOn(index) >= 1000);
      if (hasRealizedTimes && !askToConfirm(ui('confirm.resetTimer'))) return;
      rehearsals.onTimerReset(() => presenterTimer.reset());   // (a run being recorded is kept; a new one starts)
    });
    onToolClick('.presenter-rehearse', () => rehearsals.toggle());
    onToolClick('.presenter-rehearse-voice', () => rehearsalAudio.toggleWanted());   // (round 33B)
    onToolClick('.presenter-chapters-toggle', () => chapterDrawer.toggle());
    onToolClick('.presenter-search', () => qaPreview.openSearch());   // (section 11b)
    onToolClick('.presenter-hold', () => audienceHold.toggle());   // the hold screen (round 23A)
    onToolClick('.presenter-phone-hold', () => audienceHold.toggle());   // the same, beside the thumb buttons (round 32A)
    onToolClick('.presenter-preview-size', () => phoneNav.togglePreview());   // (round 32A)
    if (panel.querySelector('.presenter-narrated')) onToolClick('.presenter-narrated', () => narratedPlay.toggle());   // Play narrated (round 24B)
    onToolClick('.presenter-log-toggle', () => presenterLog.togglePanel());   // the event log (round 23A)
    onToolClick('.presenter-techcheck', () => techCheck.open());   // the Tech check (round 27B)
    onToolClick('.presenter-phone-remote', () => phoneRemoteHost.open());   // Phone as remote (round 39)
    onToolClick('.presenter-devices', () => hidDevices.openPanel());   // Settings › Devices (section 12e)
    onToolClick('.presenter-open-audience', () => showPresenterView(true));   // always opens (or brings forward) the audience window
    if (typeof ResizeObserver === 'function') new ResizeObserver(() => scaleNextSlidePreview()).observe(panel.querySelector('.presenter-preview'));   // (a full side column shrinks the preview, css/presenter-2)
    speakerPanel.setUp();   // the speaker box is drawn again in a new presenter view
    timeRecovery.setUp(panel);   // the suggestion's buttons (round 27B)
    audienceHold.setUp(panel);
    extraWindows.setUpPanel(panel);   // the message to the speaker (round 28A)
    onToolClick('.presenter-second', () => extraWindows.openDialog());   // the second audience window (round 28A)
    onToolClick('.presenter-confidence', () => extraWindows.openSingle('confidence'));   // the confidence monitor (round 28A)
    onToolClick('.presenter-prompter', () => extraWindows.openSingle('prompter'));   // the teleprompter (round 32B)
    onToolClick('.presenter-reading', () => extraWindows.openSingle('reading'));   // the reading view (round 34A)
    broadcastOverlay.setUpPanel(panel);   // the overlay's row (round 34B)
    captionControls.setUpPanel(panel);   // the live captions' row (round 39)
    onToolClick('.presenter-operator', () => extraWindows.openSingle('operator'));   // the operator window (round 34B)
    onToolClick('.presenter-overlay', () => broadcastOverlay.open());   // the broadcast overlay (round 34B)
    presenterLog.setUp(panel);
    onToolClick('.presenter-spotlight', () => pointerTools.toggleSpotlight());
    onToolClick('.presenter-zoom', () => pointerTools.toggleZoom());
    onToolClick('.notes-smaller', () => notesView.changeSize(-1));
    onToolClick('.notes-bigger', () => notesView.changeSize(1));
    notesView.applySize();
    phoneNav.setUp(panel);
    onToolClick('.presenter-settings', () => settingsPanel.open());
    onToolClick('.presenter-exit', closePresenterView);
    // phone layout (round 30B): Back and Next buttons (they give the keyboard back to the slides), a drawer shown as a sheet closes with its button
    panel.querySelector('.presenter-phone-back').addEventListener('click', event => { event.currentTarget.blur(); goBack(); });
    panel.querySelector('.presenter-phone-next').addEventListener('click', event => { event.currentTarget.blur(); goNext(); });
    panel.addEventListener('click', event => {
      const close = event.target.closest('.presenter-sheet-close');
      if (close) close.closest('.presenter-drawer').classList.remove('is-open');
    });
    presenterMore.setUp(panel);
    onToolClick('.presenter-move', () => screenPlacement.openDialog(false));
    onToolClick('.presenter-share', () => screenPlacement.openDialog(true));
    panel.querySelector('.presenter-timer').addEventListener('click', () => panel.querySelector('.presenter-pause').click());
  }

  /** Asked once, the first time the presenter view opens: "Keep a record of each run?" (Settings › Rehearsals changes it later). */
  function askToRecordRuns(panel) {
    if (rehearsals.recordAlways() !== null) return;
    const ask = document.createElement('div');
    ask.className = 'rehearse-ask';
    ask.setAttribute('role', 'group');
    ask.innerHTML = uiIcon('timer') + '<span></span><button type="button" data-answer="yes"></button><button type="button" data-answer="no"></button>';
    ask.querySelector('span').textContent = ui('rehearse.askText');
    ask.setAttribute('aria-label', ui('rehearse.askText'));
    ask.querySelector('[data-answer="yes"]').textContent = ui('rehearse.askYes');
    ask.querySelector('[data-answer="no"]').textContent = ui('rehearse.askNo');
    ask.addEventListener('click', event => {
      const button = event.target.closest('button[data-answer]');
      if (!button) return;
      rehearsals.setRecordAlways(button.dataset.answer === 'yes');
      ask.remove();   // (the keyboard goes back to the slides)
    });
    panel.querySelector('.presenter-tools').after(ask);
  }

  /** Every interface text of the presenter view (again after a text was changed in the Texts drawer). */
  function translatePresenterView() {
    const panel = presenter.panel;
    if (!panel) return;
    applyInterfaceTexts(panel);
    panel.querySelector('.presenter-main').dataset.blankLabel = ui(window.matchMedia('(pointer: coarse)').matches ? 'presenter.blankScreenTouch' : 'presenter.blankScreen');
    panel.querySelector('.presenter-keys').innerHTML = keyListHtml();
    presenterTimer.render();
    document.title = DEFAULT_TITLE + ' · ' + ui('presenter.windowTitle');
    panel.dataset.previewFor = '';   // the preview and notes are drawn again on the next refresh
  }

  /** A talk version chosen (section 10 talkRoutes): the chapter list shows its slides first, in its order and numbered
      along it, then the ones it leaves out under their own heading (faint), then the backup slides; the route picker
      follows, and the Slides drawer and the next-slide preview are drawn again. */
  function reorderChapterList() {
    const panel = presenter.panel;
    if (!panel) return;
    const list = panel.querySelector('.presenter-chapters');
    let heading = list.querySelector('.is-left-out-heading');
    if (!heading) {
      heading = document.createElement('div');
      heading.className = 'presenter-chapters-heading is-left-out-heading';
      heading.dataset.ui = 'route.leftOutHeading';
      heading.textContent = ui('route.leftOutHeading');
      list.appendChild(heading);
    }
    heading.hidden = !scenes.some((scene, index) => talkRoutes.isLeftOut(index));
    heading.style.order = talkRoutes.sequence ? '100000' : '';
    const backupHeading = list.querySelector('.presenter-chapters-heading:not(.is-left-out-heading)');
    if (backupHeading) backupHeading.style.order = talkRoutes.sequence ? '200000' : '';
    chapterListButtons().forEach((button, index) => {
      button.style.order = talkRoutes.rowOrder(index);
      button.classList.toggle('is-off-route', talkRoutes.isLeftOut(index));
      button.querySelector('b').textContent = slideNumberText(index);
    });
    talkRoutes.fillPicker(panel.querySelector('.presenter-route select'), panel.querySelector('.presenter-route'));
    slidesDrawer.markOutOfDate();
    const drawer = slidesDrawer.element();
    if (drawer && drawer.classList.contains('is-open')) slidesDrawer.render();
    panel.dataset.previewFor = '';   // (the next slide may be another one now)
  }

  /** The chapter titles in the chapter list (again after a title was changed in the Texts drawer). */
  function retitleChapterList() {
    chapterListButtons().forEach((button, index) => {
      button.querySelector('.chapter-title').textContent = titleOf(scenes[index]);
    });
  }

  /** Closes the presenter view: the slide goes back to the page, its timers and the hold stop. */
  function hidePresenterView() {
    if (!presenter.panel) return;
    presenterLog.add('view', 'close');   // (round 23A)
    if (audienceHold.on) audienceHold.set(false);   // (the audience is never left on a hold screen the presenter can no longer see)
    if (pointerTools.isOn()) pointerTools.turnOff();   // spotlight and zoom end with the presenter view
    clearInterval(presenter.refreshTimer);
    presenter.refreshTimer = null;
    qaPreview.returnTo = null;   // (the private search and its way back end with the view, section 11b)
    rehearsals.onPresenterClose();   // a run being recorded is kept (section 10)
    deck.insertBefore(stage, presenter.panel);
    presenter.panel.remove();
    presenter.panel = null;
    deck.classList.remove('is-presenter');
    clearPace();
    document.title = DEFAULT_TITLE;
    fitStageToWindow();
  }

  /** What the rest of the file calls (through updatePresenterView() and the others in section 10). */
  /* ---- The More list of the presenter toolbar (round 26B) ----
     Pause, Hold audience, Spotlight, Zoom and Find stay in view; Reset, Rehearse, Narrated, Log, Chapters, Projector, Settings and
     Exit are in a list under one More button (a click on an item, a click elsewhere or Esc closes it). */
