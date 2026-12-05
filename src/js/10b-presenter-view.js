//@ Section 10b: the presenter view (press P): pace, cue sheet, notes, panel build. Opens the PRESENTER-ONLY block (to 12c).
//@ uses: presenter, talkRoutes, stage, CONFIG, scenes, state, escapeHtml, presenterTimer, uiIcon (from 10-timer-rehearsals, 10-timer-routes-stills, 02-state, 01-config, 03-helpers, 12c-confidence-prompter)
//@ where: presenter-only
/* PRESENTER-ONLY-START: "Export without presenter view" leaves the presenter view (sections 10b-12) out */
  /* ===========================================================================
     10b. PRESENTER VIEW (press P)
     This window becomes the presenter view and opens the audience window. The
     slide stage moves into the large left area; the side panel shows the
     timer, what the next click does, a preview of the next slide and the
     chapter list. Esc goes back to the normal view (the audience window
     keeps following).
     =========================================================================== */
  /** "≈ 40 s" below a minute, "≈ 1.5 min" above (rounded to half minutes). */
  function approximateDuration(ms) {
    const seconds = Math.abs(ms) / 1000;
    if (seconds < 60) return ui('duration.aboutSeconds', { seconds: Math.max(10, Math.round(seconds / 10) * 10) });
    const halfMinutes = Math.round(seconds / 30) / 2;
    return ui('duration.aboutMinutes', { minutes: halfMinutes });
  }

  /** The pace line (ahead/behind), the chapter times and the coloured chapter bar. */
  function updatePace(panel) {
    const status = paceTracker.status();
    const deviation = paceTracker.deviationMs();
    const planTotal = escapeHtml(ui('pace.planTotal', { time: formatMinutesSeconds(paceTracker.plannedTotalMs() / 1000) }));
    let text;
    // the timer starts on slide 2, so the plan shown here leaves out the opening slide
    if (presenterTimer.waitingForFirstAdvance) text = escapeHtml(ui('pace.waitingForFirstNext', { time: formatMinutesSeconds((timePlan.totalMs() - timePlan.startMs(talkRoutes.sequence ? (talkRoutes.sequence.length > 1 ? talkRoutes.sequence[1] : mainSlideCount) : firstSlideOfTalk() + 1)) / 1000) }));
    else if (status === 'on-time') text = '<b>' + escapeHtml(ui('pace.onSchedule')) + '</b> · ' + planTotal;
    else text = '<b>' + escapeHtml(ui(deviation > 0 ? 'pace.behind' : 'pace.ahead', { amount: approximateDuration(deviation) })) + '</b> · ' + planTotal;
    panel.querySelector('.presenter-pace').innerHTML = text;
    updateCountdown(panel);
    deck.dataset.pace = presenterTimer.waitingForFirstAdvance ? 'on-time' : status;

    const chapterRows = panel.querySelectorAll('.presenter-chapters button');
    const barButtons = chapterBarButtons();
    scenes.forEach((scene, index) => {
      const estimateMs = timePlan.durationMs(index);
      const spentMs = paceTracker.spentOn(index);
      const isPast = index !== state.currentIndex && spentMs > 0;   // a slide already shown (also after going Back)
      const isOverTime = !isBackupSlide(index) && spentMs > estimateMs + CONFIG.pace.slideMarginMs;   // backup slides have no plan
      const row = chapterRows[index];
      row.tabIndex = index === state.currentIndex ? 0 : -1;   // (one Tab stop for the list: the current chapter; the arrow keys go along it)
      const time = row.querySelector('.chapter-time');
      time.textContent = formatMinutesSeconds((isPast ? spentMs : estimateMs) / 1000);
      time.classList.toggle('is-on-time', isPast && !isOverTime);
      time.classList.toggle('is-over-time', (isPast || index === state.currentIndex) && isOverTime);
      row.title = ui('chapters.planned', { time: formatMinutesSeconds(estimateMs / 1000) }) +
        (spentMs > 0 ? ' · ' + ui('chapters.took', { time: formatMinutesSeconds(spentMs / 1000) }) : '');
      if (index === state.currentIndex) row.style.setProperty('--slide-progress', estimateMs ? clamp(spentMs / estimateMs, 0, 1) : 1);
      const segment = barButtons[index];
      if (!segment) return;   // backup slides have no segment in the bottom bar
      segment.style.setProperty('--estimate-weight', Math.max(1, timePlan.seconds[index]));
      segment.classList.toggle('is-on-time', isPast && !isOverTime);
      segment.classList.toggle('is-over-time', isPast && isOverTime);
    });
    paceMarker.classList.toggle('is-shown', !presenterTimer.waitingForFirstAdvance);
    paceMarker.style.setProperty('--pace-position', paceTracker.plannedPosition());
  }

  /** Removes the pace colours when the presenter view closes. */
  function clearPace() {
    delete deck.dataset.pace;
    paceMarker.classList.remove('is-shown');
    chapterBarButtons().forEach(button => button.classList.remove('is-on-time', 'is-over-time'));
  }

  /** What the next click will do, e.g. "starts the car" or "goes to 4. The numbers". */
  function nextClickCue() {
    const scene = currentScene();
    if (state.step >= stepsOf(scene) && agenda.cue()) return agenda.cue();
    if (state.step < stepsOf(scene)) return stepClickCue(scene, state.step + 1);
    const nextIndex = nextSlideIndex(state.currentIndex);
    return nextIndex < 0 ? '' : ui('cue.goesTo', { number: slideNumberText(nextIndex), title: titleOf(scenes[nextIndex]) });
  }

  /** What click number `step` of a slide does ("shows the second card", "plays the gauge"): the same words as the presenter's cue. */
  function stepClickCue(scene, step) {
    const waiting = effectWaitingFor(scene, step);
    if (waiting) return effectStartCue(waiting);
    const what = runSafely('step label of slide "' + scene.dataset.name + '"', () => revealStepsBehaviour.stepLabel(step, scene), '');
    return ui(stepCueKey(scene, step), { what });
  }
  /** The cue for a click that starts an effect: its own words ("rolls the number to 1,284"), or "plays the gauge". */
  function effectStartCue([effect, element]) {
    const target = effectTarget(effect, element);
    if (effect.cue) return ui(effect.cue, { target });
    return ui(target ? 'cue.fxStartsTarget' : 'cue.fxStarts', { name: effectTitle(effect).toLowerCase(), target });
  }
  /** True when the next click starts an effect that rests until then (the presenter's "waits for your click"). */
  function nextClickWaits() {
    const scene = currentScene();
    return state.step < stepsOf(scene) && !!effectWaitingFor(scene, state.step + 1);
  }

  /** The cue for a click step: "shows …", or what its click effect does ("hides …", "plays the video"). */
  function stepCueKey(scene, step) {
    const element = scene.querySelector('[data-reveal-step="' + step + '"]');
    if (!element && scene.querySelector('[data-play-step="' + step + '"]')) return scene.querySelector('audio[data-play-step="' + step + '"]') ? 'cue.playsSound' : 'cue.playsVideo';
    const effectKeys = { 'fade-out': 'cue.hides', leave: 'cue.hides', highlight: 'cue.highlights', strike: 'cue.strikes', underline: 'cue.underlines', shake: 'cue.shakes', circled: 'cue.circles', tick: 'cue.ticks', glow: 'cue.glows', pulse: 'cue.pulses', jump: 'cue.jumps' };
    return (element && effectKeys[element.getAttribute('data-reveal-effect')]) || 'cue.shows';
  }

  /* ---- Cue sheet (Settings › Print a cue sheet…, editor File › Print a cue sheet…; round 17B) ----
     A compact printout of the talk being presented (the chosen talk version): per slide its number, title, what each click
     does (the presenter view's own cue words), the speaker notes, the planned time and the time it should be done by (the
     clock time when a start time is given, else the time since the start). Several slides a page, no slide pictures
     (an optional small picture column). Print gives the PDF as well ("Save as PDF" as the printer). */
  const cueSheet = {
    /** "09:12" from seconds after midnight (to the minute, round the clock). */
    clockText(seconds) {
      const minutes = Math.round(seconds / 60) % 1440;
      return String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0');
    },
    /** Seconds after midnight of "09:30" (from a time field), or null. */
    startSeconds(text) {
      const match = /^(\d{1,2}):(\d{2})$/.exec(String(text || '').trim());
      return match && Number(match[1]) < 24 && Number(match[2]) < 60 ? (Number(match[1]) * 60 + Number(match[2])) * 60 : null;
    },
    /** What Settings remembers in this browser: { start: '09:30' or '', thumbs: bool }. */
    saved() {
      const saved = storage.read(CONFIG.storageKeys.cueSheet) || {};
      return { start: typeof saved.start === 'string' && this.startSeconds(saved.start) !== null ? saved.start : '', thumbs: saved.thumbs === true };
    },
    save(options) { storage.write(CONFIG.storageKeys.cueSheet, { start: options.start || '', thumbs: !!options.thumbs }); },
    /** The slides of the cue sheet in the order of the talk being presented (no backup slides, none marked Skip), each with
        its click cues, notes (HTML), planned seconds and the seconds from the start until it is done. */
    rows(start) {
      const talk = talkRoutes.printOrder().filter(index => !isBackupSlide(index) && !isSkipped(scenes[index])).map(index => scenes[index]);
      return cueRowsOf(talk, {
        number: scene => slideNumberText(scenes.indexOf(scene)), title: titleOf, speaker: scene => speakers.of(scenes.indexOf(scene)), seconds: scene => timePlan.seconds[scenes.indexOf(scene)] || 0, notes: notesOf,
        by: done => start !== null ? this.clockText(start + done) : formatMinutesSeconds(done),
        clicks: scene => stepCues(scene, stepClickCue),
      });
    },
    /** The printout as an element for .print-pages. options: { start: '09:30' or '', thumbs: bool }. */
    build(options) {
      const start = this.startSeconds(options.start), rows = this.rows(start), thumbs = !!options.thumbs;
      const total = rows.reduce((sum, row) => sum + row.seconds, 0);
      const sheet = document.createElement('section');
      sheet.className = 'cue-sheet';
      const version = talkRoutes.active ? talkRoutes.active.name : ui('route.fullTalk');
      const summary = [version, ui(rows.length === 1 ? 'route.oneSlide' : 'route.slides', { count: rows.length }), ui('cuesheet.planned', { time: formatMinutesSeconds(total) })];
      if (start !== null) summary.push(ui('cuesheet.startEnd', { start: this.clockText(start), end: this.clockText(start + total) }));
      const withSpeakers = rows.some(row => row.speaker);   // (round 27B: a summary line, only when a chapter has a speaker)
      const perSpeaker = new Map();
      rows.forEach(row => { if (row.speaker) perSpeaker.set(row.speaker, (perSpeaker.get(row.speaker) || 0) + row.seconds); });
      if (withSpeakers) summary.push(ui('cuesheet.speakers', { list: Array.from(perSpeaker, ([name, seconds]) => name + ' ' + formatMinutesSeconds(seconds)).join(', ') }));
      sheet.innerHTML = '<header class="cue-head"><h1></h1><p></p></header>' + cueTableHtml(rows, thumbs);
      sheet.querySelector('h1').textContent = DEFAULT_TITLE;
      sheet.querySelector('.cue-head p').textContent = summary.join(' · ');
      if (thumbs) sheet.querySelectorAll('tbody .cue-thumb-cell').forEach((cell, at) => cell.appendChild(this.thumbnail(scenes.indexOf(rows[at].scene))));
      return sheet;
    },
    /** A small picture of slide `index` (the end state, as in the handout). */
    thumbnail(index) {
      const widthMm = CONFIG.print.cueThumbnailMm;
      const slide = document.createElement('div');
      slide.className = 'print-slide still-slide cue-thumb';
      slide.style.setProperty('--print-width', widthMm + 'mm');
      slide.style.setProperty('--print-scale', widthMm * 96 / 25.4 / CONFIG.stage.width);
      const printStage = document.createElement('div');
      printStage.className = 'print-stage';
      printStage.dataset.slide = scenes[index].dataset.name;
      const logo = stage.querySelector('.logo');
      const backdrop = stillDeckBox(scenes[index].dataset.name);
      printStage.appendChild(backdrop);
      if (logo) backdrop.appendChild(logo.cloneNode(true));
      const copy = makeStillCopy(index);
      if (scenes[index].hasAttribute('data-end-state')) copy.classList.add('is-finished');
      backdrop.appendChild(copy);
      slide.appendChild(printStage);
      return slide;
    },
    /** The editor's File › Print a cue sheet: this copy prints it by itself, as the address says (#print-cues?route=id&start=09:30&thumbs=1). */
    fromAddress(address) {
      const query = new URLSearchParams(String(address).split('?')[1] || '');
      talkRoutes.use(talkRoutes.find(query.get('route')));
      this.print({ start: query.get('start') || '', thumbs: query.get('thumbs') === '1' });
    },
    /** Opens the print window with the cue sheet (A4 portrait). */
    print(options) {
      if (window.top !== window) { showToast(ui('toast.printNeedsFile')); return; }
      document.querySelectorAll('.print-pages, .print-page-size').forEach(old => old.remove());
      const pages = document.createElement('div');
      pages.className = 'print-pages cue-pages';
      pages.appendChild(this.build(options));
      const pageStyle = document.createElement('style');
      pageStyle.className = 'print-page-size';
      pageStyle.textContent = '@page { size: A4 portrait; margin: 10mm; background: #fff; }';
      document.head.appendChild(pageStyle);
      document.body.appendChild(pages);
      root.classList.add('is-printing');
      const cleanUp = () => { pages.remove(); pageStyle.remove(); root.classList.remove('is-printing'); };
      window.addEventListener('afterprint', cleanUp, { once: true });
      settingsPanel.close();
      setTimeout(() => {   // a moment for the pictures to lay out
        try { window.print(); } catch (e) { cleanUp(); showToast(ui('toast.printNotAllowed')); }
      }, 150);
    },
  };

  /** The small preview of slide `index`; -1 shows "End of the presentation" (or "Last backup slide"). */
  function renderNextSlidePreview(index) {
    const box = presenter.panel.querySelector('.presenter-preview');
    box.innerHTML = '';
    if (index < 0) {
      const text = isBackupSlide(state.currentIndex) ? ui('presenter.lastBackupSlide') : ui('presenter.endOfPresentation');
      box.innerHTML = '<div class="presenter-preview-end">' + escapeHtml(text) + '</div>';
      return;
    }
    const previewStage = document.createElement('div');
    previewStage.className = 'presenter-preview-stage';
    previewStage.appendChild(makeStillCopy(index));
    box.appendChild(previewStage);
    scalePreview();
  }

  /* ---- Speaker notes: <aside class="speaker-notes"> inside a slide ---- */

  const notesView = {
    /** Shows the notes of slide `index` (called when the slide changes). */
    show(index) {
      const box = presenter.panel.querySelector('.presenter-notes');
      box.innerHTML = notesOf(scenes[index]) || '<p class="notes-empty">' + escapeHtml(ui('notes.none')) + '</p>';
      box.scrollTop = 0;
      box.dataset.step = '';
    },
    /** Lights the lines with data-note-step equal to the current step, and keeps them in view. */
    highlightStep(step) {
      const box = presenter.panel.querySelector('.presenter-notes');
      if (box.dataset.step === String(step)) return;
      box.dataset.step = step;
      let first = null;
      box.querySelectorAll('[data-note-step]').forEach(line => {
        const isCurrent = parseInt(line.dataset.noteStep, 10) === step;
        line.classList.toggle('is-current-step', isCurrent);
        if (isCurrent && !first) first = line;
      });
      if (first && (first.offsetTop < box.scrollTop || first.offsetTop + first.offsetHeight > box.scrollTop + box.clientHeight)) {
        box.scrollTop = Math.max(0, first.offsetTop - 8);
      }
    },
    scale() {
      const saved = storage.read(CONFIG.storageKeys.notesScale);
      return Number.isFinite(saved) ? clamp(saved, CONFIG.notes.minScale, CONFIG.notes.maxScale) : 1;
    },
    /** A− / A+: smaller or bigger notes text, remembered in this browser. */
    changeSize(direction) {
      const scale = clamp(this.scale() + direction * CONFIG.notes.scaleStep, CONFIG.notes.minScale, CONFIG.notes.maxScale);
      storage.write(CONFIG.storageKeys.notesScale, Math.round(scale * 100) / 100);
      this.applySize();
    },
    applySize() {
      if (!presenter.panel) return;
      presenter.panel.style.setProperty('--notes-scale', this.scale());
      const box = presenter.panel.querySelector('.presenter-notes');
      box.dataset.step = '';                 // bigger or smaller text: bring the current line into view again
      this.highlightStep(state.step);
    },
  };

  /* ---- Countdown next to the timer: planned time left ----
     The total of the time plan (from the slide where the timer started) minus the
     timer. Below zero it counts up in rose: the talk runs over. */
  function plannedTimeLeftMs() {
    if (presenterTimer.waitingForFirstAdvance) return timePlan.totalMs() - timePlan.startMs(talkRoutes.sequence ? (talkRoutes.sequence.length > 1 ? talkRoutes.sequence[1] : mainSlideCount) : firstSlideOfTalk() + 1);   // the timer starts on slide 2
    return paceTracker.plannedTotalMs() - presenterTimer.elapsedMs();
  }

  function updateCountdown(panel) {
    const leftMs = plannedTimeLeftMs();
    const countdown = panel.querySelector('.presenter-countdown');
    const isOverTime = leftMs <= -1000;   // the first second past zero still reads "00:00 left"
    countdown.innerHTML = isOverTime
      ? '+' + formatDuration(-leftMs) + '<small>' + escapeHtml(ui('countdown.over')) + '</small>'
      : formatDuration(Math.max(0, Math.ceil(leftMs / 1000) * 1000)) + '<small>' + escapeHtml(ui('countdown.left')) + '</small>';
    countdown.classList.toggle('is-over-time', isOverTime);
    const planned = paceTracker.plannedTotalMs();   // (the bar of the timer card: the share of the plan that is spent)
    panel.querySelector('.presenter-top').style.setProperty('--time-progress', presenterTimer.waitingForFirstAdvance || !planned ? 0 : clamp(presenterTimer.elapsedMs() / planned, 0, 1));
  }


  function scaleNextSlidePreview() {
    if (!presenter.panel) return;
    const box = presenter.panel.querySelector('.presenter-preview');
    const previewStage = box.querySelector('.presenter-preview-stage');
    if (previewStage) previewStage.style.transform = 'scale(' + box.clientWidth / CONFIG.stage.width + ')';
    qaPreview.scale();   // the private preview (section 11b)
  }

  /** Refreshes the side panel; safe to call often (does nothing without presenter view).
      An error here is reported once and never stops the slides (see runSafely). */
  function renderPresenterView() {
    if (presenter.panel) runSafely('presenter view', refreshPresenterPanel);
  }

  function refreshPresenterPanel() {
    const panel = presenter.panel;
    const index = state.currentIndex;
    const clicks = clicksLeft();
    // what the next click does, and the number of clicks left before the slide changes
    const isLastClick = nextSlideIndex(index) < 0 && clicks <= 1;
    const clicksBadge = panel.querySelector('.presenter-clicks');
    clicksBadge.hidden = isLastClick;
    clicksBadge.classList.toggle('is-many', clicks > 1);
    clicksBadge.querySelector('.presenter-clicks-count').textContent = clicks;
    clicksBadge.title = clicks === 1 ? ui('presenter.clicksOne') : ui('presenter.clicksMany', { clicks });
    const lastText = isBackupSlide(index) ? ui('presenter.lastBackupSlide') : ui('presenter.lastSlide');
    const selfRunningSeconds = Number(scenes[index] && scenes[index].getAttribute('data-advance'));   // a slide that moves on by itself (section 8)
    panel.querySelector('.presenter-cue').innerHTML = '<b>' + escapeHtml(isLastClick ? lastText : (nextClickCue() || ui('cue.goesOn'))) + '</b>' +
      (!isLastClick && nextClickWaits() ? ' <span class="presenter-cue-wait">' + escapeHtml(ui('cue.fxWaits')) + '</span>' : '') +
      (selfRunningSeconds > 0 ? ' <span class="presenter-cue-self">' + escapeHtml(ui('cue.selfRunning', { seconds: selfRunningSeconds })) + '</span>' : '');
    if (panel.dataset.previewFor !== String(index)) {   // the slide changed (or a text did: previewFor is cleared)
      panel.dataset.previewFor = index;
      renderNextSlidePreview(agenda.nextIndex() >= 0 ? agenda.nextIndex() : nextSlideIndex(index));   // the end of an agenda chapter shows the agenda
      notesView.show(index);
      scrollChapterListTo(index);
    }
    notesView.highlightStep(state.step);
    panel.querySelector('.presenter-phone-count').textContent = slideCounterText(index);   // (the phone layout's Back / Next bar, round 30B)
    panel.querySelector('.presenter-spotlight').classList.toggle('is-on', pointerTools.spotlight);
    panel.querySelector('.presenter-zoom').classList.toggle('is-on', pointerTools.zoom);
    presenterMore.markBusy();
    chapterListButtons().forEach((button, buttonIndex) => {
      button.classList.toggle('is-current', buttonIndex === index);
      button.classList.toggle('is-past', talkPosition(buttonIndex) < talkPosition(index) && !isBackupSlide(buttonIndex));   // (along the route when one is chosen)
    });
    updatePace(panel);
    speakerPanel.render(panel);   // (round 27B)
    operatorDesk.renderLight();   // (the production cue light, round 34B)
    timeRecovery.render(panel);
    chapterListButtons().forEach((button, buttonIndex) => button.classList.toggle('is-run-skipped', runSkips.has(scenes[buttonIndex])));   // (left out for this run)
    slidesDrawer.markCurrent();
    textEditor.refreshIfNeeded();
    if (settingsPanel.isOpen()) settingsPanel.renderRealized();
    checkRow.render(panel);
    phoneNav.render(panel);   // (Hold and the connection state beside the thumb buttons, round 32A)
    qaPreview.render();   // the way back after Show to audience (section 11b)
    presenterLog.render();   // (round 23A)
  }

  function chapterListButtons() {
    return presenter.panel ? Array.from(presenter.panel.querySelectorAll('.presenter-chapters button')) : [];
  }

  /** Keeps the current chapter in the middle of the list (without scrolling the page). */
  function scrollChapterListTo(index) {
    const list = presenter.panel.querySelector('.presenter-chapters');
    const button = chapterListButtons()[index];
    if (button) list.scrollTop = Math.max(0, button.offsetTop - list.clientHeight / 2 + button.offsetHeight / 2);
  }

  /** URL of the audience window: this file with ?audience=1 (and ?motion=1 when forced). */
  function audienceUrl() {
    const url = new URL(location.href);
    url.searchParams.set('audience', '1');
    if (isMotionForced()) url.searchParams.set('motion', '1');
    else url.searchParams.delete('motion');
    if (SHOW_TEMPLATES) url.searchParams.set('templates', '1');   // same slides in both windows
    url.searchParams.set('t', Date.now());   // always a fresh load, so it says hello
    url.hash = location.hash;
    return url.href;
  }

  /** Opens (or re-syncs) the audience window, then shows the presenter view here. */
  function showPresenterView(forceAudience) {
    if (sync.isAudience) return;
    if (!/^(https?|file):$/.test(location.protocol)) {
      showToast(ui('toast.presenterNeedsFile'));
      return;
    }
    const solo = forceAudience !== true && soloScreen();   // (a phone or small tablet presents from its own screen: no second window, round 30B; More › Open audience window forces one)
    const audience = solo ? null : peerWindow();
    if (solo) {
      sync.helloReceived = false;
    } else if (audience) {
      try { audience.focus(); } catch (e) { /* not allowed */ }
      audienceConnection.onOpened();   // the check row waits for its next answer
      audienceConnection.lastPingAt = 0;
      sendSnapshot();                  // already open: bring it forward and resync (this window's slide goes on)
    } else {
      sync.helloReceived = false;
      sync.audienceWindow = window.open(audienceUrl(), 'presentation-audience', 'popup,width=1280,height=720');
      audienceConnection.onOpened();
      if (!sync.audienceWindow) {
        showToast(ui('toast.popupBlocked'));
        return;
      }
      setTimeout(() => {
        if (!sync.helloReceived) showToast(ui('toast.audienceDidNotConnect'));
      }, CONFIG.presenter.connectTimeoutMs);
    }
    if (presenter.panel) { updatePresenterView(); return; }
    buildPresenterPanel();
  }

  /** True on a phone or a small touch tablet: the presenter view is the speaker's own screen there, no audience window is opened (round 30B).
      The screen counts, not the window (a narrow, half-snapped window on a desktop monitor still gets an audience window): a screen under 700 px
      on its short side, or a touch screen without hover under 1100 px. A touch laptop or whiteboard does not count. */
  function soloScreen() {
    const short = Math.min(screen.width, screen.height), long = Math.max(screen.width, screen.height);
    if (short < 700) return true;
    return window.matchMedia('(pointer: coarse)').matches && window.matchMedia('(hover: none)').matches && long < 1100;
  }

  function buildPresenterPanel() {
    deck.classList.add('is-presenter');
    document.title = DEFAULT_TITLE + ' · ' + ui('presenter.windowTitle');
    const panel = presenter.panel = document.createElement('div');
    panel.className = 'presenter-view';
    // the texts come from the interface texts (data-ui, see section 4)
    panel.innerHTML =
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
            '<button class="presenter-open-audience" data-ui="presenter.openAudienceButton" data-ui-title="presenter.openAudienceTooltip"></button>' +   // opens the audience window even where the view is solo
            '<button class="presenter-chapters-toggle" data-ui="presenter.chaptersButton" data-ui-title="presenter.chaptersTooltip"></button>' +
            '<button class="presenter-second" data-ui="second.button" data-ui-title="second.tooltip"></button>' +   // a second audience window in another language (round 28A, section 12c)
            '<button class="presenter-confidence" data-ui="conf.button" data-ui-title="conf.tooltip"></button>' +   // the confidence monitor for the stage (round 28A)
            '<button class="presenter-prompter" data-ui="prompter.button" data-ui-title="prompter.tooltip"></button>' +   // the teleprompter (round 32B)
            '<button class="presenter-reading" data-ui="readview.button" data-ui-title="readview.tooltip"></button>' +   // the reading view: the slide as large text (round 34A)
            '<button class="presenter-operator" data-ui="operator.button" data-ui-title="operator.tooltip"></button>' +   // the operator window for the production cues (round 34B)
            '<button class="presenter-overlay" data-ui="overlay.button" data-ui-title="overlay.tooltip"></button>' +   // the broadcast overlay (round 34B)
            (window.getScreenDetails ? '<button class="presenter-move" data-ui="presenter.projectorButton" data-ui-title="presenter.projectorTooltip"></button>' : '') +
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
      '</aside>';
    panel.querySelector('.presenter-more-panel').classList.toggle('is-solo', soloScreen());   // (presenting on its own screen: the extra-window buttons are left out)
    deck.insertBefore(panel, deck.querySelector('.controls'));
    panel.querySelector('.presenter-main').appendChild(stage);
    qaPreview.setUp(panel);   // the private Q&A search and preview over the slide (section 11b)
    applyPresenterTexts();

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
    panel.querySelector('.presenter-route select').addEventListener('change', event => { talkRoutes.choose(event.target.value); event.target.blur(); });   // (the keys go to the slides again)
    reorderChapterList();
    textEditor.build(panel.querySelector('.texts-editor'));

    presenterTimer.init();
    presenterTimer.render();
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
    onToolClick('.presenter-open-audience', () => showPresenterView(true));   // always opens (or brings forward) the audience window
    speakerPanel.setUp();   // the speaker box is drawn again in a new presenter view
    timeRecovery.setUp(panel);   // the suggestion's buttons (round 27B)
    audienceHold.setUp(panel);
    extraWindows.setUpPanel(panel);   // the message to the speaker (round 28A)
    onToolClick('.presenter-second', () => extraWindows.openDialog());   // the second audience window (round 28A)
    onToolClick('.presenter-confidence', () => extraWindows.openSingle('confidence'));   // the confidence monitor (round 28A)
    onToolClick('.presenter-prompter', () => extraWindows.openSingle('prompter'));   // the teleprompter (round 32B)
    onToolClick('.presenter-reading', () => extraWindows.openSingle('reading'));   // the reading view (round 34A)
    broadcastOverlay.setUpPanel(panel);   // the overlay's row (round 34B)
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
    if (window.getScreenDetails) onToolClick('.presenter-move', moveAudienceToProjector);
    panel.querySelector('.presenter-timer').addEventListener('click', () => panel.querySelector('.presenter-pause').click());
    checkRow.setUp(panel);
    imageSwaps.setUpDropping(panel);
    slidesDrawer.setUp(panel);
    askToRecordRuns(panel);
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

  /** The chapter titles in the chapter list (again after a title was changed in the Texts drawer). */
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

  function retitleChapterList() {
    chapterListButtons().forEach((button, index) => {
      button.querySelector('.chapter-title').textContent = titleOf(scenes[index]);
    });
  }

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

  /** Asks the audience window to move itself to the other screen (Chrome/Edge window management). */
  function moveAudienceToProjector() {
    window.getScreenDetails().then(details => {
      const otherScreen = details.screens.filter(screen => screen !== details.currentScreen)[0];
      if (!otherScreen) { showToast(ui('toast.oneScreenOnly')); return; }
      if (!peerWindow()) { showToast(ui('toast.audienceNotOpen')); return; }
      sendToPeer('move', { left: otherScreen.availLeft, top: otherScreen.availTop, width: otherScreen.availWidth, height: otherScreen.availHeight });
      showToast(ui('toast.sentToProjector'));
    }).catch(() => showToast(ui('toast.moveNotAllowed')));
  }

  /** What the rest of the file calls (through updatePresenterView() and the others in section 10). */
  /* ---- The More list of the presenter toolbar (round 26B) ----
     Pause, Hold audience, Spotlight, Zoom and Find stay in view; Reset, Rehearse, Narrated, Log, Chapters, Projector, Settings and
     Exit are in a list under one More button (a click on an item, a click elsewhere or Esc closes it). */
