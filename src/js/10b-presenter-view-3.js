//@ Section 10b: the presenter view chapter list, tool wiring, record runs, labels, translate, reorder, hide (continues the PRESENTER-ONLY block).
//@ uses: escapeKeepsHold, isBlank, closePresenterView, readAloud, readingText, speechSentences, announce, currentScene, showToast, hapticTick, deck, presenter, DEFAULT_TITLE, ui, captionControls, narratedPlay, prompter, stage, editor, soloScreen, qaPreview, drawerAccess, slideWordsSpan, markInterface, shownLanguage, slidesNotEnglish, liveCaptions, audienceWindowOpen, closePrivatePreview (from 02-state, 10-timer, 04-texts, 16-caption-translation, 12c-confidence-prompter, 17-editor-core-editor, 11b-private-preview, 11-presenter-drawers, 04b-languages, 03c-interface, 03-helpers, 16-narrated-play, 10b-presenter-preview)
//@ where: presenter-only
  /** Fills the presenter view's chapter list: a button per slide under a heading per chapter (its name, and its used and planned time:
      updatePace), backup slides under their own heading, arrow keys along it. */
  function fillChapterList(panel, done) {
    const chapterList = panel.querySelector('.presenter-chapters');
    let chapterHead = null, filled = 0;
    const addRows = to => {
      for (; filled < to; filled++) {
        const index = filled, scene = scenes[index];
        if (index < mainSlideCount && (!chapterHead || titleOf(scene) !== titleOf(scenes[index - 1]))) {   // (a chapter: the slides in a row with the same title)
          chapterHead = document.createElement('div');
          chapterHead.className = 'presenter-chapter-head';
          chapterHead.dataset.first = index;
          chapterHead.innerHTML = '<span class="chapter-name"></span><span class="chapter-sum"></span>';
          chapterHead.hidden = !!talkRoutes.sequence;   // (round 252 S3: a heading made after the version was chosen (the rows come in slices) is hidden too, as routeChanged hides the others)
          chapterList.appendChild(chapterHead);
        }
        if (index < mainSlideCount) chapterHead.dataset.last = index;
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
        button.addEventListener('click', event => {
          if (event.detail) button.blur();
          chapterDrawer.close();   // a chosen chapter closes the drawer
          goToSlide(index);
        });
        chapterList.appendChild(button);
      }
    };
    const step = () => {   // (the rows come in slices after the first drawn frame: 150 rows built at the click took 40 ms of the 100 the view needed to open)
      if (presenter.panel !== panel) return;
      addRows(Math.min(scenes.length, filled + CONFIG.presenter.chapterSlice));
      if (filled < scenes.length) { requestAnimationFrame(step); return; }
      updateChapterListTitles();
      done();
    };
    requestAnimationFrame(() => requestAnimationFrame(step));
    chapterList.addEventListener('keydown', event => {   // ↑ ↓ Home End go along the chapters (the slide keys do not also fire)
      if (!['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key) || !event.target.closest('button')) return;
      const rows = chapterListButtons().filter(row => row.getClientRects().length).sort((a, b) => (parseFloat(a.style.order) || 0) - (parseFloat(b.style.order) || 0)), at = rows.indexOf(event.target.closest('button'));
      event.preventDefault();
      event.stopPropagation();
      if (at >= 0) rows[event.key === 'Home' ? 0 : event.key === 'End' ? rows.length - 1 : Math.min(rows.length - 1, Math.max(0, at + (event.key === 'ArrowDown' ? 1 : -1)))].focus();
    });
  }

  let lastTabAt = -Infinity;   // when Tab was last pressed (round 303: a focus ring for a focus the keyboard moved)
  document.addEventListener('keydown', event => { if (event.key === 'Tab') lastTabAt = performance.now(); }, true);
  /** Round 303: `button` shows its focus ring only when Tab brought the focus to it; a slide key, a click or the view opening leave it there without a ring. */
  function markKeyFocus(button) {
    if (!button) return;
    button.addEventListener('focus', () => button.classList.toggle('is-key-focus', performance.now() - lastTabAt < 400));
    button.addEventListener('blur', () => button.classList.remove('is-key-focus'));
    button.addEventListener('keydown', event => { if (event.key !== 'Tab') button.classList.remove('is-key-focus'); });
  }

  /** Wires the presenter view's buttons (tools, More list, rows, notes size, phone Back and Next) and sets up the boxes that own a part of it. */
  function wirePresenterTools(panel) {
    const onToolClick = (selector, action) => panel.querySelector(selector).addEventListener('click', event => {
      focusReturn.note(event.currentTarget);
      if (event.detail) event.currentTarget.blur();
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
    onToolClick('.presenter-rehearse-voice', () => rehearsalAudio.toggleWanted());
    onToolClick('.presenter-rehearse-coach', () => rehearsalCoach.toggleWanted());
    onToolClick('.presenter-chapters-toggle', () => chapterDrawer.toggle());
    if (panel.querySelector('.presenter-listen')) onToolClick('.presenter-listen', () => earTalk.toggle());   // Listen to this slide (round 271)
    onToolClick('.presenter-search', () => qaPreview.openSearch());   // (section 11b)
    onToolClick('.presenter-hold', () => hapticTick() || audienceHold.toggle());   // the hold screen
    onToolClick('.presenter-phone-hold', () => hapticTick() || audienceHold.toggle());   // the same, beside the thumb buttons
    onToolClick('.presenter-preview-size', () => phoneNav.togglePreview());
    if (panel.querySelector('.presenter-narrated')) onToolClick('.presenter-narrated', () => narratedPlay.toggle());   // Play narrated
    onToolClick('.presenter-log-toggle', () => presenterLog.togglePanel());   // the event log
    onToolClick('.presenter-connect', () => connectHub.open(panel.querySelector('.presenter-more')));   // the Connect window (closing it gives the keyboard back to More)
    if (typeof ResizeObserver === 'function') { const watch = new ResizeObserver(() => scaleNextSlidePreview(true)); watch.observe(panel.querySelector('.presenter-preview')); presenter.cleanups.push(() => watch.disconnect()); }   // (a full side column shrinks the preview, css/presenter-2)
    speakerPanel.setUp();   // the speaker box is drawn again in a new presenter view
    timeRecovery.setUp(panel);   // the suggestion's buttons
    chapterTimeBar.setUp(panel);   // the chapters in the time card's bar: hover, focus and arrows
    runShow.setUp(panel);   // round 250: the Run of show strip above the slide: a press goes to a chapter, or leaves one out
    upNextStrip.setUp(panel);   // Coming up: a press goes to the slide; it shows only with room
    audienceHold.setUp(panel);
    extraWindows.setUpPanel(panel);   // the message to the speaker
    broadcastOverlay.setUpPanel(panel);   // the overlay's row
    captionControls.setUpPanel(panel);   // the live captions' row
    transcriptKeeper.setUpPanel(panel);   // the transcript's row: the microphone mark, Transcripts…, Export subtitles… (16-transcript-keeper)
    presenterLog.setUp(panel);
    breakControl.setUp(panel);
    onToolClick('.presenter-spotlight', () => pointerTools.toggleSpotlight());
    onToolClick('.presenter-zoom', () => pointerTools.toggleZoom());
    onToolClick('.presenter-zoom-more', () => pointerTools.toggleZoom());
    onToolClick('.presenter-black', () => hapticTick() || setBlank(!isBlank() || isWhite()));
    onToolClick('.presenter-white', () => setBlank(!isWhite(), true));
    onToolClick('.presenter-hold-type', () => audienceHold.reveal());
    if (panel.querySelector('.presenter-demo-choose')) onToolClick('.presenter-demo-choose', () => demoMode.choose());
    onToolClick('.presenter-pen', () => ink.toggle('pen'));
    onToolClick('.presenter-ink-pdf', () => ink.printPdf());
    onToolClick('.presenter-ink-clear', () => ink.clearAll());
    onToolClick('.notes-smaller', () => notesView.changeSize(-1));
    onToolClick('.notes-bigger', () => notesView.changeSize(1));
    notesView.applySize();
    phoneNav.setUp(panel);
    onToolClick('.presenter-settings', () => settingsPanel.open());
    onToolClick('.presenter-exit', exitPresenterView);
    // Back, Next and Full screen of the compact row and the phone layout (they give the keyboard back to the slides), a drawer shown as a sheet closes with its button
    const tickThumbBar = button => { if (button.closest('.presenter-phone-nav') && navigator.vibrate) { try { navigator.vibrate(12); } catch { /* no vibration */ } } };   // (the thumb bar of a phone ticks, where the device can)
    const onNavClick = (selector, action) => panel.querySelectorAll(selector).forEach(button => button.addEventListener('click', event => { if (event.detail) event.currentTarget.blur(); tickThumbBar(button); action(); }));
    onNavClick('.presenter-phone-back, .presenter-nav-back', () => moveUnlessBlank(goBack));
    onNavClick('.presenter-phone-next, .presenter-nav-next', () => moveUnlessBlank(goNext));
    panel.querySelectorAll('.presenter-phone-back, .presenter-nav-back, .presenter-phone-next, .presenter-nav-next').forEach(button => button.addEventListener('click', closePrivatePreview));   // (Next and Back close the private preview, as the keys do)
    onNavClick('.presenter-nav-fullscreen', toggleFullscreen);
    markKeyFocus(panel.querySelector('.presenter-nav-next'));
    panel.addEventListener('click', event => {
      const close = event.target.closest('.presenter-sheet-close');
      if (close) close.closest('.presenter-drawer').classList.remove('is-open');
    });
    presenterMore.setUp(panel);
    panel.querySelector('.presenter-timer').addEventListener('click', () => panel.querySelector('.presenter-pause').click());
    onToolClick('.presenter-setup-toggle', () => presenterSetup.toggle());
    onToolClick('.presenter-setup-done', () => presenterSetup.toggle());
    onToolClick('.presenter-setup-open', () => presenterSetup.toggle());
    presenterRoutes.setUp(panel);   // the talk version button's popover
    presenterStates.setUp(panel);   // the Stop buttons of the status strip above the slide
    panel.querySelectorAll('.presenter-head [data-drawer]').forEach(button => button.addEventListener('click', event => {   // Slides (G) and Keys (?) of the top bar
      drawerAccess.toggle(panel.querySelector('.' + button.dataset.drawer), event.detail === 0);
    }));
  }

  /** Wires the question "Record your runs?" in the set-up box (a dot on the closed Set up line says it waits; Settings › Rehearsals changes the answer later). */
  function askToRecordRuns(panel) {
    const ask = panel.querySelector('.rehearse-ask');
    const answer = on => { rehearsals.setRecordAlways(on); presenterSetup.render(panel); };
    ask.querySelector('.rehearse-ask-yes').addEventListener('click', () => answer(true));
    ask.querySelector('.rehearse-ask-no').addEventListener('click', () => answer(false));
    presenterSetup.render(panel);
  }

  /** Every interface text of the presenter view (again after a text was changed in the Texts drawer). */
  function translatePresenterView() {
    const panel = presenter.panel;
    if (!panel) return;
    applyInterfaceTexts(panel);
    presenterStates.lastKey = null;   // (the status strip's words are written again)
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
    list.querySelectorAll('.presenter-chapter-head').forEach(head => { head.hidden = !!talkRoutes.sequence; });   // (a talk version has its own order: its slides are listed without the chapter headings)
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
      button.querySelector('.chapter-title').replaceChildren(slideWordsSpan(slideHeadingOf(scenes[index])));   // (the slide's own heading: the slides of one chapter differ; in the slides' language)
    });
    if (presenter.panel) presenter.panel.querySelectorAll('.presenter-chapter-head').forEach(head => { head.querySelector('.chapter-name').replaceChildren(slideWordsSpan(titleOf(scenes[+head.dataset.first]))); });
  }

  /** The Exit button: like Esc, it keeps a held audience and a black screen as they are (a hint says how to end them), else closes the presenter view. */
  function exitPresenterView() {
    if (escapeKeepsHold()) return;
    if (isBlank()) { showToast(ui('blank.escHint')); return; }
    closePresenterView();
  }
  /** Closes the presenter view: the slide goes back to the page, its timers and the hold stop. */
  function hidePresenterView() {
    if (!presenter.panel) return;
    presenterLog.add('view', 'close');
    if (readAloud.where === 'ear') readAloud.stop();   // (Listen to this slide ends with the presenter view)
    if (audienceHold.on) audienceHold.set(false);   // (the audience is never left on a hold screen the presenter can no longer see)
    if (isBlank()) setBlank(false);   // (nor on a black screen)
    if (pointerTools.isOn()) pointerTools.turnOff();   // spotlight and zoom end with the presenter view
    if (pointerTools.laser) pointerTools.toggleLaser();   // (the pinned laser dot too)
    clearInterval(presenter.refreshTimer);
    presenter.refreshTimer = null;
    qaPreview.returnTo = null;   // (the private search and its way back end with the view, section 11b)
    rehearsals.onPresenterClose();   // a run being recorded is kept (section 10)
    moveStage(deck, presenter.panel);
    stage.setAttribute('role', 'main');
    presenter.panel.remove();
    presenter.panel = null;
    presenter.cleanups.splice(0).forEach(run => run());
    upNextStrip.clear();
    nextPreviewCache.clear();   // (the drawn pictures belong to the panel that is gone)
    textEditor.release();
    deck.classList.remove('is-presenter', 'has-runshow');
    clearPace();
    document.title = DEFAULT_TITLE;
    fitStageToWindow();
  }


  /* ---- Listen to this slide (round 271): the slide read aloud in the presenter's ears: title, what shows, then the speaker notes ---- */
  window.addEventListener('pagehide', () => { if (readAloud.where === 'ear') readAloud.stop(); });   // (the page goes: the voice stops)
  const earTalk = {
    warned: false,   // (the speakers' warning was shown once in this session)
    PAUSE: 600,   // (ms of quiet before the words and before the notes)

    /** The sentences to say for the slide on screen: its title, the words shown now (the reading view's order), then its speaker notes, each part after a short pause. */
    sentences(scene) {
      const reading = readingText.read(scene, true), box = document.createElement('div'), clean = text => text.replace(/\s+/g, ' ').trim();
      box.innerHTML = reading.html;
      const notes = notesLinesOf(scene.querySelector('aside.speaker-notes')).map(clean).filter(Boolean).join('\n');
      const parts = [[reading.title || ''], this.words(box, clean), [notes]];
      return parts.flatMap(part => part.filter(Boolean).flatMap(text => speechSentences(text)).map((sentence, at) => ({ text: sentence.text, pause: at === 0 ? this.PAUSE : 0 }))).map((sentence, at) => (at ? sentence : { text: sentence.text, pause: 0 }));
    },
    /** The words of the reading view's html `box` to say: interface labels (the kind of chart, column heads, "More on the next clicks") dropped, a table said as one short line per row ("Web: 200, 260"), no lone "…". */
    words(box, clean) {
      box.querySelectorAll('p.effect').forEach(item => item.remove());
      box.querySelectorAll('table').forEach(table => {
        const lines = Array.from(table.querySelectorAll('tr')).filter(row => !row.closest('thead')).map(row => {
          const head = row.querySelector('th[scope="row"]'), cells = Array.from(row.querySelectorAll('td')).map(cell => clean(cell.textContent)).filter(text => text && text !== '\u2026');
          const label = head && (!head.hasAttribute('data-iface') || clean(head.textContent) === ui('reading.total')) ? clean(head.textContent) : '';   // (an interface row head is dropped, except "Total")
          return cells.length ? (label ? label + ': ' : '') + cells.join(', ') : label;
        }).filter(Boolean);
        const title = table.querySelector('caption');
        if (title && !title.hasAttribute('data-iface') && clean(title.textContent)) lines.unshift(clean(title.textContent));   // (a chart's own title is said first; the kind of chart is not)
        table.replaceWith(...lines.map(line => Object.assign(document.createElement('p'), { textContent: line })));
      });
      return readAloud.blocksOf(box).map(block => clean(block.textContent)).filter(text => /[\p{L}\p{N}]/u.test(text));
    },
    /** Starts listening to the slide on screen, or stops when it is on. Says so to a screen reader; nothing is sent anywhere or saved. */
    toggle() {
      if (!hasPresenterView() || !presenter.panel) return;
      if (readAloud.where === 'ear') { readAloud.stop(); announce(ui('ear.off'), true); return; }
      const scene = currentScene();
      if (!scene || !readAloud.canSpeak()) return;
      const sentences = this.sentences(scene);
      if (!this.warned && (audienceWindowOpen() || liveCaptions.on)) { this.warned = true; showToast(ui('ear.speakers')); }   // (the room may hear it: said once)
      readAloud.start('ear', sentences);
      if (readAloud.where === 'ear') readAloud.scene = scene;   // (another slide stops it: readAloud.onSlide)
      if (readAloud.where === 'ear') announce(ui('ear.on'), true);
    },
  };
