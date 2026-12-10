//@ Section 10b: the presenter view (press P): pace, cue sheet, notes, panel build. Opens the PRESENTER-ONLY block (to 12c).
//@ uses: ui, runSkips, timeRecovery, paceTracker, escapeHtml, formatMinutesSeconds, presenterTimer, timePlan, talkRoutes, mainSlideCount, liveScreen, voiceFollow (from 04-texts, 10-talk-routes, 10b-presenter-more, 10-timer, 03-helpers, 02-state, 07-fx-live-screen, 16-voice-follow)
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
    return ui('duration.aboutMinutes', { minutes: halfMinutes.toLocaleString(String(ui('ui.language') || 'en')) });   // (3,5 in Dutch and French)
  }

  /** The pace line (ahead/behind), the chapter times and the coloured chapter bar. */
  function updatePace(panel) {
    const deviation = runSkips.size ? timeRecovery.lateMs() : paceTracker.deviationMs();   // (chapters left out for this run count as time won back, as the recovery box says)
    const status = paceTracker.status(deviation);
    // the whole talk's plan, as Check my slides and Settings › Talk › Talk length count it (the countdown is what is left of it)
    const total = formatMinutesSeconds(timePlan.totalMs() / 1000), planTotal = escapeHtml(ui('pace.planTotal', { time: total }));
    let text;
    if (presenterTimer.waitingForFirstAdvance) text = escapeHtml(ui('pace.waitingForFirstNext', { time: total }));
    else if (talkEnd.element && paceTracker.plannedTotalMs()) text = '<b>' + escapeHtml(ui('presenter.endOfTalk')) + '</b><span aria-hidden="true">·</span>' + escapeHtml(talkTimeText(talkEnd.talkMs, talkSummary.shownPlanMs())[1] || '');   // (the talk is over: the same words as the end picture, never a running estimate)
    else if (status === 'on-time') text = '<b>' + escapeHtml(ui('pace.onSchedule')) + '</b><span aria-hidden="true">·</span>' + planTotal;
    else text = '<b>' + escapeHtml(ui(deviation > 0 ? 'pace.behind' : 'pace.ahead', { amount: approximateDuration(deviation) })) + '</b><span aria-hidden="true">·</span>' + planTotal;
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
      const segment = barButtons[index];
      if (!segment) return;   // backup slides have no segment in the bottom bar
      segment.style.setProperty('--estimate-weight', Math.max(1, timePlan.seconds[index]));
      segment.classList.toggle('is-on-time', isPast && !isOverTime);
      segment.classList.toggle('is-over-time', isPast && isOverTime);
    });
    panel.querySelectorAll('.presenter-chapter-head').forEach(head => {   // a chapter's heading: the time used against its plan ("1:10 of 2:00"), or its plan before it started
      let plannedMs = 0, usedMs = 0;
      for (let index = +head.dataset.first; index <= +head.dataset.last; index++) { plannedMs += timePlan.durationMs(index); usedMs += paceTracker.spentOn(index); }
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
  function nextClickCue() {
    const scene = currentScene();
    if (state.step >= stepsOf(scene) && agenda.cue()) return agenda.cue();
    if (state.step < stepsOf(scene)) return stepClickCue(scene, state.step + 1);
    const nextIndex = nextSlideIndex(state.currentIndex);
    return nextIndex < 0 ? '' : ui('cue.goesTo', { number: slideNumberText(nextIndex), title: slideHeadingOf(scenes[nextIndex]) });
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

  /** The ended talk's total time `ms` against `plan` (ms; the whole plan unless the caller passes the plan of the chapters it showed): ["18:42 of 20:00", "1:18 under"], the summary's verdict words (only the time when there is no plan). */
  /** The words of "0:21 of 3:40": the plan of the whole talk, or (fewer slides shown) "planned for the slides shown". */
  function talkPlanKey(plan) { return Math.round(plan / 1000) < Math.round(paceTracker.plannedTotalMs() / 1000) ? 'presenter.talkTimeOfShownPlan' : 'presenter.talkTimeOfPlan'; }
  /** The time card's words for the time gone (`ms`) against the plan: [the time words, the pace words], or just the time words when there is no plan. */
  function talkTimeText(ms, plan = paceTracker.plannedTotalMs()) {
    const time = formatMinutesSeconds(Math.floor(ms / 1000));   // (whole seconds gone, as the stopped clock shows them)
    if (!plan) return [ui('presenter.talkTime', { time })];
    const off = ms - plan, status = paceTracker.status(off);
    if (ms < 30000) return [ui(talkPlanKey(plan), { time, plan: formatMinutesSeconds(plan / 1000) }), ui('summary.tooFast')];
    return [ui(talkPlanKey(plan), { time, plan: formatMinutesSeconds(plan / 1000) }), status === 'on-time' ? ui('summary.onTime') : ui(off > 0 ? 'summary.overPlan' : 'summary.underPlan', { time: formatMinutesSeconds(Math.round(Math.abs(off) / 1000)) })];
  }

  /** The still pictures the Next preview drew on this slide, by "index:step" (cleared when the slide or a text changes). */
  const nextPreviewCache = new Map();

  /** The small preview of slide `index` at click `step` (0: the slide as it opens); -1 shows "End of the presentation" (or "Last backup slide"). */
  function renderNextSlidePreview(index, step) {
    const box = presenter.panel.querySelector('.presenter-preview');
    const old = Array.from(box.children);   // (the picture before: the new one fades in over it, then it goes)
    if (index < 0) box.innerHTML = '';
    if (!(index < 0 && talkEnd.element && talkSummary.show(presenter.panel))) talkSummary.hide(presenter.panel);   // (the talk ended: planned against real time per chapter in this box)
    const label = presenter.panel.querySelector('.presenter-next-row .presenter-label > span[data-ui]');
    const labelKey = talkEnd.element ? 'presenter.endOfTalk' : step > 0 ? 'presenter.nextClickLabel' : 'presenter.nextLabel';   // the picture shows the next click: the label says so (the closing grid is up: "Talk ended")
    if (label && label.getAttribute('data-ui') !== labelKey) { label.setAttribute('data-ui', labelKey); label.textContent = ui(labelKey); }
    if (index < 0) {
      const text = talkEnd.element ? talkTimeText(talkEnd.talkMs, talkSummary.shownPlanMs()) : [ui(isBackupSlide(state.currentIndex) ? 'presenter.lastBackupSlide' : 'presenter.endOfPresentation')];
      box.innerHTML = '<div class="presenter-preview-end"><b>' + text.map(escapeHtml).join('</b><span>') + (text.length > 1 ? '</span>' : '</b>') + '</div>';
      return;
    }
    const key = index + ':' + (step || 0);
    let previewStage = nextPreviewCache.get(key);
    if (!previewStage) {
      previewStage = document.createElement('div');
      previewStage.className = 'presenter-preview-stage';
      previewStage.appendChild(step > 0 ? makeStillCopy(index, step) : makeStillCopy(index));
      nextPreviewCache.set(key, previewStage);
    }
    box.appendChild(previewStage);
    scalePreview();
    crossFadePreview(previewStage, old.filter(child => child !== previewStage));
  }

  /** The next-slide picture changes softly: the new one fades in over the old one, which then goes (at once with less motion). */
  function crossFadePreview(picture, old) {
    const drop = () => old.forEach(child => { if (child !== child.parentNode?.lastElementChild) child.remove(); });   // (Next then Back within the fade: the cached picture came back on top and stays)
    if (motion.reduced || !old.length || !picture.animate) { drop(); return; }
    picture.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 280, easing: 'ease-out' }).finished.then(drop, drop);
  }

  /* ---- Speaker notes: <aside class="speaker-notes"> inside a slide ---- */

  const notesView = {
    /** Shows the notes of slide `index` (called when the slide changes). */
    show(index) {
      const box = presenter.panel.querySelector('.presenter-notes');
      box.innerHTML = notesOf(scenes[index], true) || '<p class="notes-empty">' + escapeHtml(hasEditor() ? ui('notes.none', { tab: editorUi('editor.tabSlide'), field: editorUi('editor.slideNotes') }) : ui('notes.noneHere')) + '</p>';
      const tip = box.querySelector('[data-sample]');   // (a starter's example tip, never edited: shown faded, said to be an example, not the speaker's own words)
      if (tip) tip.insertAdjacentHTML('beforebegin', '<p class="notes-sample-label">' + escapeHtml(ui('notes.sampleTip')) + '</p>');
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
        box.scrollTo({ top: Math.max(0, first.offsetTop - 8), behavior: motion.reduced ? 'auto' : 'smooth' });   // (the line of this click glides into view)
      }
    },
    /** The notes' text size kept in this browser (1: normal). */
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
    /** Applies the notes' text size and brings the current line into view again. */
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

  /** The countdown as words: { text: "07:42" left, or "+00:12" over time, over: true past zero }. The first second past zero still reads "00:00" left. */
  function countdownText(leftMs) {
    const over = leftMs <= -1000;
    return { text: over ? '+' + formatDuration(-leftMs) : formatDuration(Math.max(0, Math.ceil(leftMs / 1000) * 1000)), over };
  }

  /** 	ime in large type inside the words of interface text key ("{time} left", "nog {time}"): the words small, in the language's order. */
  function bigTimeHtml(key, time, values) {
    return ui(key, Object.assign({}, values, { time: '\u0000' })).split('\u0000').map(words => words.trim() ? '<small>' + escapeHtml(words.trim()) + '</small>' : '').join('<span>' + escapeHtml(time) + '</span>');
  }

  /** The countdown next to the timer (after the talk: its final time against the plan) and the timer card's chapter bar. */
  function updateCountdown(panel) {
    const leftMs = plannedTimeLeftMs();
    const countdown = panel.querySelector('.presenter-countdown');
    const { text, over: isOverTime } = countdownText(leftMs);
    const plan = talkEnd.element ? talkSummary.shownPlanMs() : paceTracker.plannedTotalMs(), ended = talkEnd.element && plan;
    const html = ended ? bigTimeHtml(talkPlanKey(plan), formatMinutesSeconds(Math.floor(talkEnd.talkMs / 1000)), { plan: formatMinutesSeconds(plan / 1000) }) : bigTimeHtml(isOverTime ? 'countdown.over' : 'countdown.left', text);
    if (countdown.innerHTML !== html) countdown.innerHTML = html;
    countdown.classList.toggle('is-over-time', isOverTime && !ended);
    chapterTimeBar.render(panel);   // (the bar of the timer card: each chapter fills in its pace colour)
  }

  /** Scales the next-slide preview (and the private Q&A preview) to its box. */
  let previewBoxWidth = 0;   // (the box's width as its ResizeObserver last saw it: reading clientWidth after every slide change laid the page out again)
  function scaleNextSlidePreview(measure) {
    if (!presenter.panel) return;
    const box = presenter.panel.querySelector('.presenter-preview');
    if (measure === true || !previewBoxWidth) previewBoxWidth = box.clientWidth;   // (the observer asks for a fresh reading; an empty one is read again)
    box.querySelectorAll('.presenter-preview-stage').forEach(previewStage => { previewStage.style.transform = 'scale(' + previewBoxWidth / CONFIG.stage.width + ')'; });   // (the new picture and, while it fades in, the old one)
    qaPreview.scale();   // the private preview (section 11b)
  }

  const presenterDraw = { endedAt: -1e9, timer: 0 };
  /** Refreshes the side panel; safe to call often (does nothing without presenter view). A burst of calls draws it once, about every 100 ms.
      An error here is reported once and never stops the slides (see runSafely). */
  function renderPresenterView() {
    if (!presenter.panel || presenterDraw.timer) return;   // (a later draw is waiting: it shows the newest state)
    const wait = presenterDraw.endedAt + CONFIG.presenterDrawGapMs - performance.now();
    if (wait > 0) { presenterDraw.timer = setTimeout(() => { presenterDraw.timer = 0; drawPresenterPanel(); }, wait); return; }   // (a burst of keys: the slides passed on the way draw nothing)
    drawPresenterPanel();
  }
  /** Draws the side panel now and notes when it ended. */
  function drawPresenterPanel() {
    if (presenter.panel) runSafely('presenter view', refreshPresenterPanel);
    presenterDraw.endedAt = performance.now();
  }

  /** Draws the side panel again: timer, countdown, next cue and preview, notes, checks, chapter list and the parts that follow them. */
  function refreshPresenterPanel() {
    const panel = presenter.panel;
    const index = state.currentIndex;
    const left = stepsLeft();
    liveScreen.updateRow();   // the Live screen row: Share, Pause, Stop for a slide that shows a window live
    liveCamera.updateRow();   // the Camera row: your camera on the slides (V), its corner, size, shape, mirror and blur
    // what the next click does, and the number of clicks left before the slide changes
    const isLastSlide = nextSlideIndex(index) < 0;
    const isLastClick = isLastSlide && !left;
    const zoomsOut = isLastClick && !talkEnd.element && endsTheTalk(index) && !deck.hasAttribute('data-loop');   // (Next here opens the closing grid: the chip says End)
    const badge = clicksBadgeOf(left, isLastSlide), clicksBadge = panel.querySelector('.presenter-clicks');
    const plainNext = !left && !zoomsOut && !isLastClick && !agenda.cue() && matchMedia(PRESENTER_PHONE_LAYOUT).matches, plainIndex = plainNext ? nextSlideIndex(index) : -1;   // (a phone: "Next 2. Title" in one plain line; only "3 clicks left" is a chip)
    clicksBadge.hidden = talkEnd.element ? true : zoomsOut ? false : badge.hidden || plainIndex >= 0;
    panel.querySelector('.presenter-next-row').classList.toggle('has-chip', !clicksBadge.hidden);   // (the chip says it: the word Next is for screen readers only)
    clicksBadge.classList.toggle('is-many', left > 1);
    clicksBadge.querySelector('.presenter-clicks-count').textContent = zoomsOut ? ui('presenter.clicksEnd') : ui(badge.key, { clicks: left });
    clicksBadge.title = zoomsOut ? ui('cue.talkEnds') : !left ? ui('presenter.clicksOne') : isLastSlide ? ui('presenter.clicksLast', { clicks: left }) : '';
    const lastText = isBackupSlide(index) ? ui('presenter.lastBackupSlide') : ui('presenter.lastSlide');
    const selfRunningSeconds = Number(scenes[index] && scenes[index].getAttribute('data-advance'));   // a slide that moves on by itself (section 8)
    panel.querySelector('.presenter-cue').innerHTML = talkEnd.element ? '' : '<b>' + escapeHtml(zoomsOut ? ui('cue.talkEnds') : isLastClick ? lastText : plainIndex >= 0 ? slideNumberText(plainIndex) + '. ' + slideHeadingOf(scenes[plainIndex]) : (nextClickCue() || ui('cue.goesOn'))) + '</b>' +   // (the closing grid is up: the heading says "Talk ended")
      (!isLastClick && nextClickWaits() ? ' <span class="presenter-cue-wait">' + escapeHtml(ui('cue.fxWaits')) + '</span>' : '') +
      (selfRunningSeconds > 0 ? ' <span class="presenter-cue-self">' + escapeHtml(ui('cue.selfRunning', { seconds: selfRunningSeconds })) + '</span>' : '');
    const upNext = panel.querySelector('.presenter-phone-next-title'), afterSlide = nextSlideIndex(index);   // (the Next button on a phone names what it does: the next click, or the next slide)
    upNext.textContent = talkEnd.element || isLastClick ? '' : state.step < stepsOf(scenes[index]) || agenda.cue() || afterSlide < 0 ? nextClickCue() : slideHeadingOf(scenes[afterSlide]);
    const phoneNextWord = panel.querySelector('.presenter-phone-next > span'), phoneNextKey = zoomsOut ? 'presenter.phoneShowAll' : 'controls.next';   // (the last Next opens the closing grid: the button says so)
    if (phoneNextWord && phoneNextWord.dataset.ui !== phoneNextKey) { phoneNextWord.dataset.ui = phoneNextKey; phoneNextWord.textContent = ui(phoneNextKey); }
    const cueLine = panel.querySelector('.presenter-cue');
    cueLine.title = cueLine.textContent.trim();   // (a long slide title shows two lines: the whole of it on hover, css presenter)
    if (panel.dataset.previewFor !== String(index)) {   // the slide changed (or a text did: previewFor is cleared)
      if (panel.dataset.previewFor === '') upNextStrip.clear();   // (a text or picture changed: the Coming up pictures are made again)
      panel.dataset.previewFor = index;
      panel.dataset.previewStep = '';
      nextPreviewCache.clear();
      notesView.show(index);
      scrollChapterListTo(index);
    }
    const nextStep = state.step < stepsOf(scenes[index]) ? state.step + 1 : 0;   // the Next picture: the next click while the slide has one, else the next slide
    if (panel.dataset.talkEnded !== String(!!talkEnd.element)) { panel.dataset.talkEnded = !!talkEnd.element; panel.dataset.previewStep = ''; }   // (the closing grid opened or closed: draw the end text again)
    if (panel.dataset.previewStep !== String(nextStep)) {
      panel.dataset.previewStep = nextStep;
      if (nextStep) renderNextSlidePreview(index, nextStep);
      else renderNextSlidePreview(agenda.nextIndex() >= 0 ? agenda.nextIndex() : nextSlideIndex(index), 0);   // the end of an agenda chapter shows the agenda
    }
    upNextStrip.render(panel);   // Coming up: the next three slides
    notesView.highlightStep(state.step);
    voiceFollow.check();   // ("Next?" goes on another slide or click)
    panel.querySelectorAll('.presenter-phone-count, .presenter-nav-count').forEach(count => { count.textContent = slideCounterText(index); });   // (the compact row and the phone layout's Back / Next bar)
    const toolsOn = { black: isBlank() && !isWhite(), white: isWhite(), pen: ink.mode === 'pen', spotlight: pointerTools.spotlight, zoom: pointerTools.zoom };
    Object.keys(toolsOn).forEach(name => { const button = panel.querySelector('.presenter-' + name); button.classList.toggle('is-on', toolsOn[name]); button.setAttribute('aria-pressed', String(toolsOn[name])); });
    const chip = panel.querySelector('.presenter-tool-chip');   // (a small chip over the slide names the tool that is on and how it ends: no message that lingers and stacks)
    const chipName = ink.mode === 'pen' ? 'pen' : ink.mode === 'highlighter' ? 'highlighter' : pointerTools.spotlight ? 'spotlight' : pointerTools.zoom ? 'zoom' : '';
    chip.hidden = !chipName;
    if (chipName) { const text = ui('chip.' + chipName + (isTouchScreen() ? 'Touch' : '')); if (chip.textContent !== text) chip.textContent = text; }   // (written only when it changes: a screen reader hears the status once, not at every click)
    const zoomMore = panel.querySelector('.presenter-zoom-more'); zoomMore.classList.toggle('is-on', pointerTools.zoom); zoomMore.setAttribute('aria-pressed', String(pointerTools.zoom));
    presenterStates.render(panel);   // the live states in the time card
    presenterSetup.render(panel);   // the set-up box: until the first Next, or from More
    chapterListButtons().forEach((button, buttonIndex) => {
      button.classList.toggle('is-current', buttonIndex === index);
      button.classList.toggle('is-past', talkPosition(buttonIndex) < talkPosition(index) && !isBackupSlide(buttonIndex));   // (along the route when one is chosen)
    });
    updatePace(panel);
    speakerPanel.render(panel);
    operatorDesk.renderLight();   // (the production cue light)
    timeRecovery.render(panel);
    breakControl.render(panel);
    audienceView.render(panel);
    chapterListButtons().forEach((button, buttonIndex) => button.classList.toggle('is-run-skipped', runSkips.has(scenes[buttonIndex])));   // (left out for this run)
    slidesDrawer.markCurrent();
    textEditor.refreshIfNeeded();
    if (settingsPanel.isOpen()) settingsPanel.renderRealized();
    checkRow.render(panel);
    phoneNav.render(panel);   // (Hold and the connection state beside the thumb buttons)
    qaPreview.render();   // the way back after Show to audience (section 11b)
    presenterLog.render();
  }

  /** The buttons of the presenter view's chapter list, one per slide ([] without the view). */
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

  /** Preview tab: asks the presentation's own tab to close its editor and open the presenter view on this slide, then closes this tab. */
  function presentFromPreviewTab() {
    const name = scenes[state.currentIndex] ? scenes[state.currentIndex].getAttribute('data-name') : '';
    try { window.opener.postMessage({ source: MESSAGE_SOURCE, type: 'present-from-preview', slide: name }, '*'); window.opener.focus(); } catch (e) { return; }
    setTimeout(() => window.close(), 150);
  }
  /** The presentation's own tab: closes the editor and opens the presenter view on the slide the preview was on. */
  function presentFromPreviewMessage(name) {
    if (editorIsOpen()) editor.close();
    settingsPanel.close(true);
    const at = scenes.findIndex(scene => scene.getAttribute('data-name') === name);
    if (at >= 0) goToSlide(at);
    showPresenterView();
  }

  /** Opens (or re-syncs) the audience window, then shows the presenter view here. */
  function showPresenterView(forceAudience) {
    if (sync.isAudience) return;
    if (!/^(https?|file):$/.test(location.protocol)) {
      if (deck.hasAttribute('data-preview-copy') && window.opener && !window.opener.closed) {   // the preview tab of Present from this slide: the presentation's own tab can do it
        showToast(ui('toast.presenterInPreview'), null, { label: ui('toast.presenterInPreviewButton'), run: presentFromPreviewTab });
        return;
      }
      showToast(ui('toast.presenterNeedsFile'));
      return;
    }
    const solo = forceAudience !== true && soloScreen();   // (a phone or small tablet presents from its own screen: no second window, More › Open audience window forces one)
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
      screenPlacement.shareOnHello = false;
      sync.audienceWindow = window.open(audienceUrl(), 'presentation-audience', screenPlacement.features(''));   // (on the projector when the screens can be read, section 12c)
      audienceConnection.onOpened();
      if (sync.audienceWindow) screenPlacement.afterOpen();
      if (!sync.audienceWindow) {   // blocked (no click of the person, e.g. P in the preview tab): the presenter view opens anyway, a button opens the window with a real click
        showToast(authorUi('toast.popupBlocked'), null, { label: authorUi('presenter.openAudienceButton'), run: () => showPresenterView(true) });
      } else {
        setTimeout(() => {
          if (!sync.helloReceived) showToast(ui('toast.audienceDidNotConnect'));
        }, CONFIG.presenter.connectTimeoutMs);
      }
    }
    if (presenter.panel) { updatePresenterView(); return; }
    buildPresenterPanel();
    const active = document.activeElement;   // (the button or key that opened it is gone: the keyboard lands on Next, whose Space and Enter still go on, WCAG 2.4.3)
    if (!active || active === document.body || !active.getClientRects().length) {
      const next = Array.from(presenter.panel.querySelectorAll('.presenter-nav-next, .presenter-phone-next')).find(button => button.getClientRects().length);
      if (next) next.focus({ preventScroll: true });
    }
  }

  /** True on a phone or a small touch tablet: the presenter view is the speaker's own screen there, no audience window is opened.
      The screen counts, not the window (a narrow, half-snapped window on a desktop monitor still gets an audience window): a screen under 700 px
      on its short side, or a touch screen without hover under 1100 px. A touch laptop or whiteboard does not count. */
  function soloScreen() {
    const short = Math.min(screen.width, screen.height), long = Math.max(screen.width, screen.height);
    if (short < 700) return true;
    return isTouchScreen() && window.matchMedia('(hover: none)').matches && long < 1100;
  }

