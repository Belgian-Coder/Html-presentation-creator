//@ Section 10b: the presenter view (press P): pace, cue sheet, notes, panel build. Opens the PRESENTER-ONLY block (to 12c).
//@ uses: ui, runSkips, timeRecovery, paceTracker, escapeHtml, formatMinutesSeconds, presenterTimer, timePlan, talkRoutes, uiHtml (from 04-texts, 10-talk-routes, 10b-presenter-more, 10-timer, 03-helpers, 04b-languages)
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
    const halfMinutes = seconds >= 600 ? Math.round(seconds / 60) : Math.round(seconds / 30) / 2;   // (ten minutes and more: whole minutes, never 52,5)
    return ui('duration.aboutMinutes', { minutes: halfMinutes.toLocaleString('en') });
  }

  /** Round 301: the pace said for `status` after `elapsedMs` of the talk: "ahead" only once the talk has run `settleMs` (clicking through the first slides to try them is no pace); pure, unit-tested. */
  function paceShown(status, elapsedMs, settleMs) { return status === 'ahead' && elapsedMs < settleMs ? 'on-time' : status; }
  /** Round 307: the ONE pace of the presenter view, { deviation (ms, behind > 0), status }: the pace line, the Run of show's band and the recovery card say this, in the same words. */
  function shownPace() {
    const deviation = runSkips.size ? timeRecovery.lateMs() : paceTracker.deviationMs();   // (chapters left out for this run count as time won back, as the recovery box says)
    const status = presenterTimer.waitingForFirstAdvance ? 'on-time' : paceShown(paceTracker.status(deviation), presenterTimer.elapsedMs(), CONFIG.pace.aheadAfterMs);   // (round 301: a few quick clicks at the start are not "1 min ahead")
    return { deviation, status };
  }
  /** Round 307: the Run of show's band with the pace line's words (pure): the band between the needles stays, its words ("≈ 4 min ahead") only when the pace line says the same, never a number beside "On schedule". */
  function runShowPaceGap(gap, status, words) {
    if (!gap.kind) return { kind: '', label: '' };
    return { kind: gap.kind, label: status !== 'on-time' && (status === 'ahead') === (gap.kind === 'ahead') ? words : '' };
  }
  /** The pace line (ahead/behind), the chapter times and the coloured chapter bar. */
  function updatePace(panel) {
    const { deviation, status } = shownPace();
    // the whole talk's plan, as Check my slides and Settings › Talk › Talk length count it (the countdown is what is left of it)
    const total = formatMinutesSeconds((timePlan.totalMs() + (presenterTimer.waitingForFirstAdvance ? 0 : paceTracker.skippedMs())) / 1000), planTotal = escapeHtml(ui('pace.planTotal', { time: total }));
    let text;
    if (presenterTimer.waitingForFirstAdvance) { const [head, ...rest] = ui(mainSlideCount < 2 ? 'pace.waitingOneSlide' : 'pace.waitingForFirstNext', { time: total }).split(' · '); text = escapeHtml(head) + (rest.length ? '<em class="pace-more"> · ' + escapeHtml(rest.join(' · ')) + '</em>' : ''); }   // (a narrow column drops the part after the dot, css; the title keeps all of it)
    else if (talkEnd.element && paceTracker.plannedTotalMs()) text = '<b>' + escapeHtml(ui('presenter.endOfTalk')) + '</b><span aria-hidden="true">·</span>' + escapeHtml(talkTimeText(talkEnd.talkMs, talkSummary.shownPlanMs())[1] || '');   // (the talk is over: the same words as the end picture, never a running estimate)
    else if (status === 'on-time') text = '<b>' + escapeHtml(ui('pace.onSchedule')) + '</b><span aria-hidden="true" class="pace-total">·</span><em class="pace-total">' + planTotal + '</em>';
    else text = '<b>' + escapeHtml(ui(deviation > 0 ? 'pace.behind' : 'pace.ahead', { amount: approximateDuration(deviation) })) + '</b><span aria-hidden="true" class="pace-total">·</span><em class="pace-total">' + planTotal + '</em>';
    const paceLine = panel.querySelector('.presenter-pace');
    paceLine.innerHTML = text;
    paceLine.classList.toggle('is-waiting', presenterTimer.waitingForFirstAdvance);   // (before the start the line stays on one row, so Start moves nothing under it)
    paceLine.title = paceLine.textContent;   // (a narrow column cuts the plan total: the title has all of it)
    updateCountdown(panel);
    deck.dataset.pace = presenterTimer.waitingForFirstAdvance ? 'on-time' : status;

    const chapterRows = panel.querySelectorAll('.presenter-chapters button');
    const barButtons = chapterBarButtons();
    scenes.forEach((scene, index) => {
      const estimateMs = timePlan.durationMs(index);
      const spentMs = paceTracker.spentOn(index);
      const isPast = index !== state.currentIndex && spentMs > 0;   // a slide already shown (also after going Back)
      const isOverTime = !isBackupSlide(index) && spentMs > estimateMs + CONFIG.pace.slideMarginMs;   // backup slides have no plan
      const row = chapterRows[index];   // (not there yet while the list is still being filled: fillChapterList)
      if (row) {
        const tabIndex = index === state.currentIndex ? 0 : -1;
        if (row.tabIndex !== tabIndex) row.tabIndex = tabIndex;   // (one Tab stop for the list: the current chapter; the arrow keys go along it)
        const time = row.querySelector('.chapter-time'), timeText = formatMinutesSeconds((isPast ? spentMs : estimateMs) / 1000);
        if (time.textContent !== timeText) time.textContent = timeText;   // (written only when it changes: a rewrite lays the whole list out again, 150 rows at every click)
        time.classList.toggle('is-on-time', isPast && !isOverTime);
        time.classList.toggle('is-over-time', (isPast || index === state.currentIndex) && isOverTime);
        const rowTitle = ui('chapters.planned', { time: formatMinutesSeconds(estimateMs / 1000) }) +
          (spentMs > 0 ? ' · ' + ui('chapters.took', { time: formatMinutesSeconds(spentMs / 1000) }) : '');
        if (row.title !== rowTitle) row.title = rowTitle;
        if (index === state.currentIndex) row.style.setProperty('--slide-progress', estimateMs ? clamp(spentMs / estimateMs, 0, 1) : 1);
      }
      const segment = barButtons[index];
      if (!segment) return;   // backup slides have no segment in the bottom bar
      const weight = String(Math.max(1, timePlan.seconds[index]));
      if (segment.style.getPropertyValue('--estimate-weight') !== weight) segment.style.setProperty('--estimate-weight', weight);   // (written only when it changes: every tick would lay the bar out again)
      segment.classList.toggle('is-on-time', isPast && !isOverTime);
      segment.classList.toggle('is-over-time', isPast && isOverTime);
    });
    panel.querySelectorAll('.presenter-chapter-head').forEach(head => {   // a chapter's heading: the time used against its plan ("1:10 of 2:00"), or its plan before it started
      let plannedMs = 0, usedMs = 0;
      for (let index = +head.dataset.first; index <= +head.dataset.last; index++) { if (!talkRoutes.isLeftOut(index) && !isSkipped(scenes[index])) plannedMs += timePlan.durationMs(index); usedMs += paceTracker.spentOn(index); }   // (round 252 S3: a slide the version or this run leaves out is not planned)
      const planned = formatMinutesSeconds(plannedMs / 1000), sum = head.querySelector('.chapter-sum');
      const text = usedMs >= 1000 ? ui('timebar.used', { used: formatMinutesSeconds(usedMs / 1000), planned }) : ui('timebar.planned', { planned });
      if (sum.textContent !== text) sum.textContent = text;
      sum.classList.toggle('is-over-time', usedMs > plannedMs + CONFIG.pace.slideMarginMs);
      head.classList.toggle('is-current', state.currentIndex >= +head.dataset.first && state.currentIndex <= +head.dataset.last);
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

  const PRESENTER_PHONE_LAYOUT = '(max-width: 699px), (orientation: portrait) and (pointer: coarse) and (max-width: 1100px)';   // (the one-column presenter view, css presenter-phone-qa)
  /** What the next click will do, e.g. "starts the car" or "goes to 4. The numbers". */
  function nextClickCue(asHtml) {
    const scene = currentScene(), say = text => (asHtml ? escapeHtml(text) : text);
    if (state.step >= stepsOf(scene) && agenda.cue()) return say(agenda.cue());
    if (state.step < stepsOf(scene)) return say(stepClickCue(scene, state.step + 1));
    const nextIndex = nextSlideIndex(state.currentIndex), values = nextIndex < 0 ? null : { number: slideNumberText(nextIndex), title: slideHeadingOf(scenes[nextIndex]) };
    return !values ? '' : asHtml ? uiHtml('cue.goesTo', values) : ui('cue.goesTo', values);   // (as HTML the slide's title says its own language inside the English words)
  }

  /** What click number `step` of a slide does ("shows the second card", "plays the gauge"): the same words as the presenter's cue. */
  function stepClickCue(scene, step) {
    const waiting = effectWaitingFor(scene, step);
    if (waiting) return effectStartCue(waiting);
    const what = runSafely('step label of slide "' + scene.dataset.name + '"', () => revealStepsBehaviour.stepLabel(step, scene), '');
    if (what === ui('cue.stepNumber', { step })) {   // (a click item without words: what its effect does, else "click 2 of 4", never "shows step 2")
      const element = scene.querySelector('[data-reveal-step="' + step + '"]');
      const owner = element && effectsIn(scene).find(([effect, box]) => effect.clickCue && box.contains(element));
      const words = owner ? runSafely('effect ' + owner[0].name + ' (click cue)', () => owner[0].clickCue(owner[1], step), '') : '';
      return words || ui('cue.clickOf', { n: step, total: stepsOf(scene) });
    }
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

  /* ---- Cue sheet (Settings › Print a cue sheet…, editor File › Print a cue sheet…) ----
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
    /** Remembers the cue sheet's start time and thumbnails in this browser. */
    save(options) { storage.write(CONFIG.storageKeys.cueSheet, { start: options.start || '', thumbs: !!options.thumbs }); },
    /** The slides of the cue sheet in the order of the talk being presented (no backup slides, none marked Skip), each with
        its click cues, notes (HTML), planned seconds and the seconds from the start until it is done. */
    rows(start) {
      const talk = talkRoutes.printOrder().filter(index => !isBackupSlide(index) && !isSkipped(scenes[index])).map(index => scenes[index]);
      return cueRowsOf(talk, {
        number: scene => slideNumberText(scenes.indexOf(scene)), title: scene => slideHeadingOf(scene), chapter: titleOf, speaker: scene => speakers.of(scenes.indexOf(scene)), seconds: scene => timePlan.seconds[scenes.indexOf(scene)] || 0, notes: scene => writtenNotes(scene, notesOf(scene, false, true)),   /* (round 246: a cue sheet goes to the crew: no bridge lines) */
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
      const withSpeakers = rows.some(row => row.speaker);   // (a summary line, only when a chapter has a speaker)
      const perSpeaker = new Map();
      rows.forEach(row => { if (row.speaker) perSpeaker.set(row.speaker, (perSpeaker.get(row.speaker) || 0) + row.seconds); });
      if (withSpeakers) summary.push(ui('cuesheet.speakers', { list: Array.from(perSpeaker, ([name, seconds]) => name + ' ' + formatMinutesSeconds(seconds)).join(', ') }));
      sheet.innerHTML = '<header class="cue-head"><h1></h1><p></p></header>' + cueTableHtml(rows, thumbs);
      sheet.querySelector('h1').textContent = shownTitle();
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
      markHideLogo(printStage, scenes[index]);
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
      if (window.top !== window) { showToast(ui('toast.printNeedsFile')); return false; }
      document.querySelectorAll('.print-pages, .print-page-size').forEach(old => old.remove());
      const pages = document.createElement('div');
      pages.className = 'print-pages cue-pages';
      const paper = options && options.thumbs && printOnWhite.isOn('slides') ? printOnWhite.tokens() : null;   // (round 303: the slide pictures print on white with Print on white, as printSlides does)
      if (paper) { pages.classList.add('is-on-white'); Object.entries(paper).forEach(([token, value]) => pages.style.setProperty(token, value)); }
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
      const pictures = Array.from(pages.querySelectorAll('img[src]'), picture => (picture.decode ? picture.decode().catch(() => {}) : null));   // (as printSlides: the pictures first)
      return Promise.race([Promise.all(pictures), new Promise(done => setTimeout(done, CONFIG.print.pictureWaitMs))]).then(() => new Promise(done => setTimeout(() => {   // a moment for the pictures to lay out
        try { window.print(); done(true); } catch (e) { cleanUp(); showToast(ui('toast.printNotAllowed')); done(false); }
      }, 150)));
    },
  };

