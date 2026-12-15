//@ Section 10b: next-slide preview, notes, countdown and showPresenterView (continues the PRESENTER-ONLY block).
//@ uses: ui, isBackupSlide, nextSlideIndex, runSkips, timeRecovery, paceTracker, escapeHtml, formatMinutesSeconds, presenterTimer, timePlan, talkRoutes, mainSlideCount, liveScreen, voiceFollow, slideLangOf, markInterface, uiHtml, slideWordsHtml (from 04b-languages, 03c-interface, 04-texts, 02-state, 10-talk-routes, 10b-presenter-more, 10-timer, 03-helpers, 07-fx-live-screen, 16-voice-follow)
//@ where: presenter-only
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

  /** The small preview of slide `index` at click `step` (0: the slide as it opens, as the audience will see it, with a chip "3 clicks" when it holds clicks); -1 shows "End of the presentation" (or "Last backup slide"). */
  function renderNextSlidePreview(index, step) {
    const box = presenter.panel.querySelector('.presenter-preview');
    const old = Array.from(box.children).filter(child => !child.matches('.presenter-preview-clicks'));   // (the picture before: the new one fades in over it, then it goes)
    if (index < 0) box.innerHTML = '';
    if (!(index < 0 && talkEnd.element && talkSummary.show(presenter.panel))) talkSummary.hide(presenter.panel);   // (the talk ended: planned against real time per chapter in this box)
    const label = presenter.panel.querySelector('.presenter-next-row .presenter-label > span[data-ui]');
    const labelKey = talkEnd.element ? 'presenter.endOfTalk' : step > 0 ? 'presenter.nextClickLabel' : 'presenter.nextLabel';   // the picture shows the next click: the label says so (the closing grid is up: "Talk ended")
    if (label && label.getAttribute('data-ui') !== labelKey) { label.setAttribute('data-ui', labelKey); label.textContent = ui(labelKey); }
    if (index < 0 && !talkEnd.element && endsTheTalk(state.currentIndex) && !deck.hasAttribute('data-loop')) { drawAllSlidesPreview(box); return; }   // (round 250 S4: Next opens the closing grid: a small grid of the slides, the last one lit)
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
      previewStage.appendChild(makeStillCopy(index, step || 0));   // (round 242: the next slide as it opens, not its end state: the audience's truth)
      nextPreviewCache.set(key, previewStage);
    }
    box.appendChild(previewStage);
    scalePreview();
    crossFadePreview(previewStage, old.filter(child => child !== previewStage));
    markNextClicks(box, step > 0 ? 0 : stepsOf(scenes[index]));
  }

  /** The Next picture on the last slide: a small grid of the talk's slides (as the closing grid shows them), this last one lit. */
  function drawAllSlidesPreview(box) {
    const count = talkLength(), columns = Math.max(3, Math.ceil(Math.sqrt(count * 1.6)));
    box.innerHTML = '<div class="presenter-preview-all" role="img" style="--all-columns:' + columns + '">' + '<i></i>'.repeat(Math.max(0, count - 1)) + '<i class="is-last"></i></div>';
    box.firstElementChild.setAttribute('aria-label', ui('presenter.phoneShowAll'));
  }

  /** The chip over the Next picture of a slide with clicks: "3 clicks" (none for a slide without clicks or for the next click's picture). */
  function markNextClicks(box, clicks) {
    let chip = box.querySelector(':scope > .presenter-preview-clicks');
    if (!clicks) { if (chip) chip.remove(); return; }
    if (!chip) { chip = document.createElement('span'); chip.className = 'presenter-preview-clicks'; }
    const text = ui(clicks === 1 ? 'presenter.nextClicksOne' : 'presenter.nextClicksMany', { clicks });
    if (chip.textContent !== text) chip.textContent = text;
    chip.title = ui('presenter.nextClicksTip');
    box.appendChild(chip);   // (on top of the picture that fades in)
  }

  /** The next-slide picture changes softly: the new one fades in over the old one, which then goes (at once with less motion). */
  function crossFadePreview(picture, old) {
    const drop = () => old.forEach(child => { if (child.parentNode && child !== child.parentNode.querySelector(':scope > div:last-of-type')) child.remove(); });   // (Next then Back within the fade: the cached picture came back on top and stays; the clicks chip, a span, is no picture)
    if (motion.reduced || !old.length || !picture.animate) { drop(); return; }
    picture.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 280, easing: 'ease-out' }).finished.then(drop, drop);
  }

  /* ---- Speaker notes: <aside class="speaker-notes"> inside a slide ---- */

  const notesView = {
    /** Shows the notes of slide `index` (called when the slide changes). */
    show(index) {
      const box = presenter.panel.querySelector('.presenter-notes'), notes = notesOf(scenes[index], true);
      box.innerHTML = notes || '<p class="notes-empty">' + escapeHtml(hasEditor() ? ui('notes.none', { tab: ui('editor.tabSlide'), field: ui('editor.slideNotes') }) : ui('notes.noneHere')) + '</p>';
      box.setAttribute('lang', notes ? slideLangOf(scenes[index].querySelector('.speaker-notes')) : 'en');   // (the notes are the slide's words, in their language; the empty note is the interface's)
      const tip = box.querySelector('[data-sample]');   // (a starter's example tip, never edited: shown faded, said to be an example, not the speaker's own words)
      if (tip) tip.insertAdjacentHTML('beforebegin', '<p class="notes-sample-label" lang="en">' + escapeHtml(ui('notes.sampleTip')) + '</p>');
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
    runShow.render(panel);   // (round 250: the Run of show strip: its needles and cue marks)
    rehearsalGhost.drawLine(panel);   // (round 245: this talk against the last kept run, one quiet line)
  }

  /** Scales the next-slide preview (and the private Q&A preview) to its box. */
  let previewBoxWidth = 0;   // (the box's width as its ResizeObserver last saw it: reading clientWidth after every slide change laid the page out again)
  let soloHintWanted = false;   // (set while the hint waits for the presenter view to exist)
  let soloToastShown = false;   // (the "audience window" hint on a small screen shows once a session, not at every P)
  /** Fits the next-slide preview to its box (measure: read the box width first). */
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

  /** The first sentence of a slide's notes, at most about a line (round 244: the presenter's "next words"); '' without notes. */
  function firstNoteLine(text) {
    const plain = String(text || '').replace(/\s+/g, ' ').trim();
    const sentence = (plain.match(/^.+?[.!?…](?=\s|$)/) || [plain])[0];
    return sentence.length > 140 ? sentence.slice(0, 139).replace(/\s+\S*$/, '') + '…' : sentence;
  }
  /** The planned time of the chapter run from slide `next` on, in talk order: { title, ms, same } (`same`: `next` is in the chapter of slide `index`). */
  function chapterPlanFrom(index, next) {
    const titleAt = at => scenes[at].getAttribute('data-title') || scenes[at].dataset.name;
    const title = titleAt(next);
    let ms = 0;
    for (let at = next, guard = 0; at >= 0 && titleAt(at) === title && !isBackupSlide(at) && guard < scenes.length; at = nextSlideIndex(at), guard++) ms += timePlan.durationMs(at);
    return { title, ms, same: titleAt(index) === title };
  }
  /** The bridge line under the cue (round 245): the chapter's planned time as a small chip, then the way to the next slide: this slide's written transition
      (a notes line that starts with →), else the first sentence of the next slide's notes; "After this slide:" while clicks are left here. Two lines where the column has room. */
  function drawNextWords(panel, index, left) {
    const line = panel.querySelector('.presenter-next-words');
    if (!line) return;
    const next = nextSlideIndex(index), scene = scenes[next];
    if (talkEnd.element || !scene || isBackupSlide(index)) { if (line.innerHTML) { line.innerHTML = ''; line.title = ''; } line.hidden = true; return; }
    const ownNotes = scenes[index] && scenes[index].querySelector('.speaker-notes'), notes = scene.querySelector('.speaker-notes');
    const bridge = bridgeSentence(notesLinesOf(ownNotes)), words = bridge || firstNoteLine(notesLinesOf(notes).find(text => !isBridgeLine(text)) || '');
    const plan = chapterPlanFrom(index, next);
    const time = plan.ms >= 1000 ? (plan.same ? ui('presenter.chapterLeft', { time: formatMinutesSeconds(plan.ms / 1000) }) : ui('presenter.nextChapter', { title: plan.title, time: formatMinutesSeconds(plan.ms / 1000) })) : '';
    const after = left > 0 && words ? ui('presenter.afterThisSlide') : '';   // (S6: the next press is a click here: the words are for later)
    const html = (time ? '<span class="presenter-next-plan">' + escapeHtml(time) + '</span>' : '') + (after ? '<span class="presenter-next-after">' + escapeHtml(after) + '</span>' : '') +
      (words ? '<q' + (bridge ? ' class="is-bridge"' : '') + '>' + slideWordsHtml(words, slideLangOf(bridge ? ownNotes : notes)) + '</q>' : '');   // (the time first: a long sentence ends in … and never hides it; the notes say their own language, a translated note its translation's)
    if (line.innerHTML !== html) { line.innerHTML = html; line.title = [time, after && after + ' ' + words || words].filter(Boolean).join(' · '); }   // (S7: the parts with a separator, not run together)
    line.hidden = !html;
    const scene0 = scenes[index], due = !!bridge && bridgeDue({ steps: scene0 ? stepsOf(scene0) : 0, left, plannedMs: timePlan.durationMs(index), spentMs: paceTracker.spentOn(index), timing: presenterTimer.initialized && !presenterTimer.waitingForFirstAdvance });
    if (line.classList.contains('is-due') !== due) line.classList.toggle('is-due', due);
  }

  /** Draws the Next row: the cue line (what the next click does), the clicks-left chip and the phone's Next button. */
  function drawNextCue(panel, index, left) {
    const isLastSlide = nextSlideIndex(index) < 0;
    const isLastClick = isLastSlide && !left;
    const zoomsOut = isLastClick && !talkEnd.element && endsTheTalk(index) && !deck.hasAttribute('data-loop');   // (Next here opens the closing grid: the chip says End)
    const badge = clicksBadgeOf(left, isLastSlide), clicksBadge = panel.querySelector('.presenter-clicks');
    const plainNext = !left && !zoomsOut && !isLastClick && !agenda.cue() && matchMedia(PRESENTER_PHONE_LAYOUT).matches, plainIndex = plainNext ? nextSlideIndex(index) : -1;   // (a phone: "Next 2. Title" in one plain line; only "3 clicks left" is a chip)
    clicksBadge.hidden = talkEnd.element ? true : zoomsOut ? false : badge.hidden || plainIndex >= 0;
    panel.querySelector('.presenter-next-row').classList.toggle('has-chip', !clicksBadge.hidden);   // (the chip says it: the word Next is for screen readers only)
    clicksBadge.classList.toggle('is-many', left > 1);
    clicksBadge.querySelector('.presenter-clicks-count').textContent = zoomsOut ? ui('presenter.phoneShowAll') : ui(badge.key, { clicks: left });   // (round 250 S4: one wording for the last Next, "Show all slides": the chip, the Next buttons and the grid in the picture)
    clicksBadge.title = zoomsOut ? '' : !left ? ui('presenter.clicksOne') : isLastSlide ? ui('presenter.clicksLast', { clicks: left }) : '';
    const lastText = isBackupSlide(index) ? ui('presenter.lastBackupSlide') : ui('presenter.lastSlide');
    const selfRunningSeconds = Number(scenes[index] && scenes[index].getAttribute('data-advance'));   // a slide that moves on by itself (section 8)
    panel.querySelector('.presenter-cue').innerHTML = talkEnd.element ? '' : '<b>' + (isLastClick ? escapeHtml(lastText) : plainIndex >= 0 ? escapeHtml(slideNumberText(plainIndex)) + '. ' + slideWordsHtml(slideHeadingOf(scenes[plainIndex])) : (nextClickCue(true) || escapeHtml(ui('cue.goesOn')))) + '</b>' +   // (the closing grid is up: the heading says "Talk ended")
      (!isLastClick && nextClickWaits() ? ' <span class="presenter-cue-wait">' + escapeHtml(ui('cue.fxWaits')) + '</span>' : '') +
      (selfRunningSeconds > 0 ? ' <span class="presenter-cue-self">' + escapeHtml(ui('cue.selfRunning', { seconds: selfRunningSeconds })) + '</span>' : '');
    const upNext = panel.querySelector('.presenter-phone-next-title'), afterSlide = nextSlideIndex(index);   // (the Next button on a phone names what it does: the next click, or the next slide)
    upNext.textContent = talkEnd.element || isLastClick ? '' : state.step < stepsOf(scenes[index]) || agenda.cue() || afterSlide < 0 ? nextClickCue() : slideHeadingOf(scenes[afterSlide]);
    const phoneNextWord = panel.querySelector('.presenter-phone-next > span'), phoneNextKey = zoomsOut ? 'presenter.phoneShowAll' : 'controls.next';   // (the last Next opens the closing grid: the button says so)
    if (phoneNextWord && phoneNextWord.dataset.ui !== phoneNextKey) { phoneNextWord.dataset.ui = phoneNextKey; phoneNextWord.textContent = ui(phoneNextKey); }
    const navNext = panel.querySelector('.presenter-nav-next'), navNextName = talkEnd.element ? 'presenter.nextEnded' : zoomsOut ? 'presenter.nextShowAll' : 'controls.next', navNextTip = talkEnd.element ? 'presenter.nextEnded' : zoomsOut ? 'presenter.phoneShowAll' : 'controls.next';
    if (navNext && (navNext.dataset.uiAriaLabel !== navNextName || navNext.dataset.uiTitle !== navNextTip)) { navNext.dataset.uiAriaLabel = navNextName; navNext.dataset.uiTitle = navNextTip; navNext.setAttribute('aria-label', ui(navNextName)); navNext.title = ui(navNextTip); }   // (round 251 S5: the tip shows the one wording "Show all slides"; "Next: show all slides" is only its name, so the word Next a tablet shows stays in it; the button keeps its size)
    markNextEnded(panel.querySelector('.presenter-phone-next'), !!talkEnd.element);
    if (navNext && talkEnd.element) navNext.setAttribute('aria-disabled', 'true'); else if (navNext) navNext.removeAttribute('aria-disabled');   // (round 251 S1: the closing grid is up, Next does nothing: muted, same size, its name says Esc goes back)
    const cueLine = panel.querySelector('.presenter-cue');
    const cueWords = cueLine.querySelector('b');
    cueLine.classList.toggle('is-on-next', !!cueWords && !!upNext.textContent && cueWords.textContent === upNext.textContent && matchMedia(PRESENTER_PHONE_LAYOUT).matches);   // (a phone: Next names the click already, so the line over it keeps only the chips)
    cueLine.title = cueLine.textContent.trim();   // (a long slide title shows two lines: the whole of it on hover, css presenter)
    drawNextWords(panel, index, left);
  }

  /** Marks the phone's Next as done when the talk has ended (the closing grid is up): muted, same size, named "Next (talk ended): Previous goes back to the last slide" (its name holds the word it shows, WCAG 2.5.3; a phone has no Esc). */
  function markNextEnded(button, ended) {
    if (!button || button.hasAttribute('aria-disabled') === ended) return;
    if (ended) { button.setAttribute('aria-disabled', 'true'); button.setAttribute('aria-label', ui('presenter.nextEndedPhone')); button.title = ui('presenter.nextEndedPhone'); }
    else { button.removeAttribute('aria-disabled'); button.removeAttribute('aria-label'); button.removeAttribute('title'); }
  }

  /** Marks the pen, spotlight, zoom and blank buttons that are on, and shows the chip that names the tool and how it ends. */
  function drawToolButtons(panel) {
    const toolsOn = { black: isBlank() && !isWhite(), white: isWhite(), pen: ink.mode === 'pen', spotlight: pointerTools.spotlight, zoom: pointerTools.zoom };
    Object.keys(toolsOn).forEach(name => { const button = panel.querySelector('.presenter-' + name); button.classList.toggle('is-on', toolsOn[name]); button.setAttribute('aria-pressed', String(toolsOn[name])); });
    const chip = panel.querySelector('.presenter-tool-chip');   // (a small chip over the slide names the tool that is on and how it ends: no message that lingers and stacks)
    const chipName = ink.mode === 'pen' ? 'pen' : ink.mode === 'highlighter' ? 'highlighter' : pointerTools.spotlight ? 'spotlight' : pointerTools.zoom ? 'zoom' : '';
    chip.hidden = !chipName;
    if (chipName) { const text = ui('chip.' + chipName + (isTouchScreen() ? 'Touch' : '')); if (chip.textContent !== text) chip.textContent = text; }   // (written only when it changes: a screen reader hears the status once, not at every click)
    const zoomMore = panel.querySelector('.presenter-zoom-more'); zoomMore.classList.toggle('is-on', pointerTools.zoom); zoomMore.setAttribute('aria-pressed', String(pointerTools.zoom));
  }

  const counterRoom = { key: '', chars: 5 };
  /** The characters of the longest slide count the talk can show ("26 / 26"; a backup slide's longer "Backup 2 / 3" is left out: it would widen the row for a rare visit), worked out again only when the slides or the talk version change. */
  function widestCounter() {
    const key = scenes.length + '|' + mainSlideCount + '|' + (talkRoutes.sequence ? talkRoutes.sequence.join(',') : '');
    if (key !== counterRoom.key) { counterRoom.key = key; counterRoom.chars = longestText(scenes.slice(0, mainSlideCount).map((scene, index) => slideCounterText(index))); }
    return counterRoom.chars;
  }

  /** Draws the side panel again: timer, countdown, next cue and preview, notes, checks, chapter list and the parts that follow them. */
  function refreshPresenterPanel() {
    const panel = presenter.panel;
    const index = state.currentIndex;
    const left = stepsLeft();
    liveScreen.updateRow();   // the Live screen row: Share, Pause, Stop for a slide that shows a window live
    liveCamera.updateRow();   // the Camera row: your camera on the slides (V), its corner, size, shape, mirror and blur
    drawNextCue(panel, index, left);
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
    const countChars = String(widestCounter());
    if (panel.style.getPropertyValue('--count-chars') !== countChars) panel.style.setProperty('--count-chars', countChars);   // (round 250 S1: the count keeps the room of its longest text, "26 / 26": 9 to 10 moves no button)
    const routeChip = panel.querySelector('.presenter-route-chip');
    if (routeChip) { routeChip.hidden = !talkRoutes.active; if (talkRoutes.active) { routeChip.textContent = talkRoutes.active.name; routeChip.title = talkRoutes.active.name; } }   // (which talk version plays)
    drawToolButtons(panel);
    presenterStates.render(panel);   // the status strip above the slide: LIVE / HELD and the live states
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
      if (!peerWindow()) {
        sync.helloReceived = false;   // (an audience window that is still linked goes on being followed)
        if (forceAudience !== true && !soloToastShown && window.matchMedia('(hover: hover) and (pointer: fine)').matches) { soloToastShown = true; soloHintWanted = true; }   // (a laptop with a mouse and a small or scaled screen: one press opens the audience window)
      }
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
        showToast(ui('toast.popupBlocked'), null, { label: ui('presenter.openAudienceButton'), run: () => showPresenterView(true) });
      } else {
        setTimeout(() => {
          if (!sync.helloReceived) showToast(ui('toast.audienceDidNotConnect'));
        }, CONFIG.presenter.connectTimeoutMs);
      }
    }
    if (presenter.panel) { updatePresenterView(); showSoloHint(); return; }
    buildPresenterPanel();
    const panel = presenter.panel;
    showSoloHint();
    requestAnimationFrame(() => requestAnimationFrame(() => {   // (after the first drawn frame: asking whether a button shows would lay the page out inside the click, 30 ms)
      if (presenter.panel !== panel) return;
      const active = document.activeElement;   // (the button or key that opened it is gone: the keyboard lands on Next, whose Space and Enter still go on, WCAG 2.4.3)
      if (!active || active === document.body || !active.getClientRects().length) {
        const next = Array.from(panel.querySelectorAll('.presenter-nav-next, .presenter-phone-next')).find(button => button.getClientRects().length);
        if (next) next.focus({ preventScroll: true });
      }
    }));
  }

  /** The audience window connected: the hint that none was opened (a laptop with a small screen) goes away. */
  function closeSoloHint() { soloHintWanted = false; document.querySelectorAll('.presenter-solo-hint').forEach(endSoloHint); }

  /** The hint goes, and the Set up box it covered takes presses and the keyboard again (round 251 S4). */
  function endSoloHint(line) {
    const setup = line.parentElement && line.parentElement.querySelector(':scope > .presenter-setup');
    if (setup) setup.inert = false;
    fadeOut(line);
  }

  /** Shows the small-screen hint as one quiet line in the kept row under the time card (never a message over the slide or the Find field), once, for 12 seconds. */
  function showSoloHint() {
    const panel = soloHintWanted ? presenter.panel : null, slot = panel && panel.querySelector('.presenter-setup-slot');
    const rows = slot && getComputedStyle(slot).display !== 'contents' ? slot : panel && panel.querySelector('.presenter-rows');   // (the kept Set up row when there is one, as the cue light: no row of its own)
    if (!rows) return;
    soloHintWanted = false;
    const line = document.createElement('div'), words = document.createElement('span'), button = document.createElement('button');
    line.className = 'presenter-solo-hint';
    line.setAttribute('role', 'status');
    words.textContent = words.title = ui('toast.soloAudience');   // (the title says all of it when the line is cut)
    button.type = 'button';
    button.textContent = ui('presenter.openAudienceButton');
    button.addEventListener('click', () => { endSoloHint(line); showPresenterView(true); });
    line.append(words, button);
    markInterface(line);
    rows.appendChild(line);
    const setup = rows.querySelector(':scope > .presenter-setup');   // (round 251 S4: the hint covers the Set up box: it takes no press or key until the hint goes; the keyboard moves to the hint's button)
    if (setup) { const hadFocus = setup.contains(document.activeElement); setup.inert = true; if (hadFocus) button.focus({ preventScroll: true }); }
    const timer = setTimeout(() => { if (line.isConnected && !line.classList.contains('is-leaving')) endSoloHint(line); }, 12000);
    presenter.cleanups.push(() => clearTimeout(timer));   // (round 252: the waiting timer held the closed panel alive for 12 s)
  }

  /** True on a phone or small tablet while no audience window was ever opened: the screen itself is what the audience sees (mirrored or shared). */
  function soloMirror() { return soloScreen() && audienceConnection.status() === 'closed' && !audienceConnection.openedAt; }

  /** True on a phone or a small touch tablet: the presenter view is the speaker's own screen there, no audience window is opened.
      The screen counts, not the window (a narrow, half-snapped window on a desktop monitor still gets an audience window): a screen under 700 px
      on its short side, or a touch screen without hover under 1100 px. A touch laptop or whiteboard does not count. */
  function soloScreen() {
    const short = Math.min(screen.width, screen.height), long = Math.max(screen.width, screen.height);
    if (short < 700) return true;
    return isTouchScreen() && window.matchMedia('(hover: none)').matches && long < 1100;
  }

