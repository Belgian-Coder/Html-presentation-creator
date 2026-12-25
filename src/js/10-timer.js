//@ Section 10: presenter timer, time plan, pace tracker, addNode.
//@ uses: timerSecondsOf, isSkipped, mainSlideCount, editorIsOpen, state, firstSlideOfTalk, logPresenterEvent, putBackRunSkips, isBackupSlide, ui, scenes, storage, CONFIG, talkRoutes, hasOwn (from 02-state, 10-talk-routes, 10-presenter-bridges, 04-texts, 03-helpers, 01-config)
//@ where: shared
  /* ===========================================================================
     10. TIME PLAN, TIMER AND STILL COPIES (always in the file)
     The time plan (seconds per slide, Settings), the presenter's timer and the
     pace, the slide numbers, still copies of a slide in its end state (the
     next-slide preview, the Slides drawer, print and PDF) and printing. The
     presenter view itself (10b-12) uses these; the plain presentation and the
     editor do too, so they stay in a copy without the presenter view.
     Calls into the presenter view go through updatePresenterView() and the
     other functions at the end: they do nothing in a copy without it.
     =========================================================================== */
  const presenter = {
    panel: null,              // the presenter view element while it is open
    refreshTimer: null,
    cleanups: [],             // what a part registered on something that outlives the panel (a media query, the window): run when the view closes
  };

  /* ---- Timer: on slide 1 it waits for the first Next; can be paused and reset ---- */
  const presenterTimer = {
    startedAt: 0,
    accumulatedMs: 0,
    paused: false,
    initialized: false,
    waitingForFirstAdvance: false,
    resumeOnAdvance: false,   // (a rehearsal stopped the clock: the first Next after it starts it again)

    /** Starts the timer once (reopening the view keeps the running time). */
    init() {
      if (this.initialized) return;       // reopening the view keeps the running time
      this.startedAt = Date.now();
      this.accumulatedMs = 0;
      this.paused = state.currentIndex === firstSlideOfTalk();   // (the opening slide: the first one not skipped)
      this.waitingForFirstAdvance = state.currentIndex === firstSlideOfTalk();
      this.initialized = true;
      paceTracker.reset(state.currentIndex);
    },
    /** The clock as a reload keeps it: elapsed time, paused, waiting for the first Next. */
    snapshot() { return { ms: this.elapsedMs(), paused: this.paused, waiting: this.waitingForFirstAdvance, resume: this.resumeOnAdvance, pace: paceTracker.snapshot() }; },
    /** Puts a kept clock back (the presenter view is open): a running clock went on while the page reloaded. */
    restoreClock(clock, goneMs) {
      this.accumulatedMs = clock.ms + (clock.paused ? 0 : goneMs);
      this.startedAt = Date.now();
      this.paused = clock.paused;
      this.waitingForFirstAdvance = clock.waiting;
      this.resumeOnAdvance = clock.paused && clock.resume === true;
      if (clock.pace) paceTracker.restore(clock.pace);   // (the plan keeps its start slide, so the time left does not jump)
      if (!clock.paused && !clock.waiting) transcriptKeeper.talkStarted();   // (a reload mid-talk: the transcript goes on)
      this.render();
    },
    /** Time spent presenting, without the pauses. */
    elapsedMs() { return this.accumulatedMs + (this.paused || !this.startedAt ? 0 : Date.now() - this.startedAt); },   // (never started: nothing has run)
    /** Starts or pauses the timer by hand. */
    togglePause() {
      if (!this.initialized && !this.startedAt) this.init();   // (a device's Timer key before the presenter view ever opened)
      this.waitingForFirstAdvance = false;   // a manual start or pause wins over the wait for slide 2
      this.resumeOnAdvance = false;   // (and over the wait for the first Next after a rehearsal)
      if (this.paused) {
        this.startedAt = Date.now();
        this.paused = false;
      } else {
        this.accumulatedMs += Date.now() - this.startedAt;
        this.paused = true;
      }
      logPresenterEvent('timer', this.paused ? 'pause' : 'resume');   // (the presenter view's log)
      if (!this.paused) transcriptKeeper.talkStarted();   // (Keep a transcript: the captions listen from the talk's start)
      this.render();
    },
    /** The time and the plan from zero here; nothing else of the run changes. */
    zero() {
      this.accumulatedMs = 0;
      this.startedAt = Date.now();
      paceTracker.reset(state.currentIndex);
    },
    /** Sets the timer back to zero and starts a new run. */
    runId: 0,   // (counts the resets: the phone remote starts its buzzes again)
    reset() {
      this.runId++;
      this.resumeOnAdvance = false;
      this.accumulatedMs = 0;
      this.startedAt = Date.now();
      if (this.paused && state.currentIndex === firstSlideOfTalk()) this.waitingForFirstAdvance = true;   // (paused on the opening slide: the first Next starts it again)
      else if (this.paused) this.resumeOnAdvance = true;   // (paused further on: the first Next after going back starts it, as after a rehearsal)
      if (typeof transcriptKeeper !== 'undefined' && transcriptKeeper.setStopped) transcriptKeeper.setStopped(false);   // (a new talk)
      logPresenterEvent('timer', 'reset');   // (the presenter view's log)
      putBackRunSkips();   // a new run: what was left out to win time comes back
      rehearsals.endKept = null;   // (a new run: the line about the rehearsal kept at the last closing grid goes; closing the grid alone keeps it)
      paceTracker.reset(state.currentIndex);   // the time plan starts again from this slide
      this.render();
    },
    /** The first move past the first slide starts a timer that waits for it. */
    onSlideChange(index) {
      if (this.resumeOnAdvance && index !== firstSlideOfTalk() && !isBackupSlide(index)) { this.resumeOnAdvance = false; if (this.paused) this.togglePause(); return; }   // (a clock the rehearsal stopped runs again at the first Next after it)
      if (!this.waitingForFirstAdvance || index === firstSlideOfTalk() || isBackupSlide(index)) return;   // a look at a backup slide does not start the talk
      this.waitingForFirstAdvance = false;
      this.paused = false;
      this.startedAt = Date.now();
      paceTracker.reset(index);   // the opening slide is not timed, so the plan starts at this slide
      logPresenterEvent('timer', 'resume');   // (the presenter view's log)
      transcriptKeeper.talkStarted();   // (Keep a transcript: the captions listen from the talk's start)
      this.render();
    },
    /** Gives the Start / Pause / Resume button the room of its longest word, so Start moves nothing beside it. */
    sizeButton(button) {
      const style = getComputedStyle(button), spare = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight) + parseFloat(style.borderLeftWidth) + parseFloat(style.borderRightWidth);
      let widest = 0;
      ['presenter.start', 'presenter.pause', 'presenter.resume'].forEach(key => { button.textContent = ui(key); widest = Math.max(widest, button.getBoundingClientRect().width - spare); });
      button.style.minWidth = ((widest + (style.boxSizing === 'border-box' ? spare : 0)) / parseFloat(style.fontSize)).toFixed(2) + 'em';
      button.style.textAlign = 'center';
      button.dataset.sized = '1';
    },
    /** Pause button text and timer colour. */
    render() {
      if (!presenter.panel) return;
      const button = presenter.panel.querySelector('.presenter-pause');
      if (!button.dataset.sized && button.offsetParent) this.sizeButton(button);
      const reopen = this.paused && !!this.elapsedMs() && !!talkEnd.element;   // (round 303: the talk ended: a quiet "Reopen the clock", never an inviting Resume)
      button.textContent = reopen ? ui('presenter.reopenClock') : this.paused ? ui(this.elapsedMs() ? 'presenter.resume' : 'presenter.start') : ui('presenter.pause');   // (not started yet: Start)
      button.classList.toggle('is-reopen', reopen);
      button.title = this.paused && !this.elapsedMs() ? ui('presenter.startTooltip') : '';   // (round 301: Start is the talk clock, not a rehearsal)
      presenter.panel.querySelector('.presenter-timer').classList.toggle('is-paused', this.paused);
    },
  };

  /** New planned seconds that make the slides last `minutes`: [{ name, seconds, fixed }] -> { name: seconds }. A slide with a
      timer (fixed) and one without a time keep theirs; the others grow or shrink in proportion, in steps of 5 s, at least 5 s,
      so that the sum lands on the talk length (the steps rounded away go to the slides that lost the most). */
  function fitEstimates(slides, minutes) {
    const fixed = slides.filter(slide => slide.fixed).reduce((sum, slide) => sum + slide.seconds, 0);
    const free = slides.filter(slide => !slide.fixed && slide.seconds > 0), own = free.reduce((sum, slide) => sum + slide.seconds, 0);
    const room = Math.max(0, minutes * 60 - fixed), exact = free.map(slide => slide.seconds * room / own);
    const seconds = exact.map(value => Math.max(5, Math.floor(value / 5) * 5));
    let left = room - seconds.reduce((sum, value) => sum + value, 0);
    const order = exact.map((value, at) => at).sort((a, b) => (exact[b] - seconds[b]) - (exact[a] - seconds[a]));
    for (const at of order) { if (left < 5) break; seconds[at] += 5; left -= 5; }
    for (let taken = true; left < 0 && taken;) {   // (the 5 s minimum made it longer than the talk: the others give it back)
      taken = false;
      for (const at of order.slice().reverse()) if (left < 0 && seconds[at] > 5) { seconds[at] -= 5; left += 5; taken = true; }
    }
    return Object.fromEntries(free.map((slide, at) => [slide.name, seconds[at]]));
  }
  /** The shortest talk fitEstimates can make, in seconds: { timers, shortest } (the timers, plus 5 s per other slide with a time). */
  function fitMinimum(slides) {
    const timers = slides.filter(slide => slide.fixed).reduce((sum, slide) => sum + slide.seconds, 0);
    return { timers, shortest: timers + 5 * slides.filter(slide => !slide.fixed && slide.seconds > 0).length };
  }

  /* ---- Time plan: the estimated seconds per slide (data-estimate, or changed in the settings) ---- */
  const timePlan = {
    defaultSeconds: scenes.map(plannedSeconds),
    base: [],       // the plan of the full talk (the file's times, or this browser's)
    seconds: [],    // the plan of the talk presented (a talk version's own times where it has them)

    /** Reads saved estimates; they are stored by slide name, so moving a slide keeps its time. A talk version presented with times of its own (talkRoutes) plans its slides with those. */
    load() {
      const saved = storage.read(CONFIG.storageKeys.estimates) || {};
      this.base = scenes.map((scene, index) => (Number.isFinite(saved[scene.dataset.name]) ? saved[scene.dataset.name] : this.defaultSeconds[index]));
      this.seconds = this.secondsFor(talkRoutes.active);
    },
    /** The planned seconds of every slide when talk version `route` is presented (null: the full talk): its own times, else the plan's. */
    secondsFor(route) {
      const own = this.ownTimes(route);
      return scenes.map((scene, index) => (hasOwn(own, scene.dataset.name) ? own[scene.dataset.name] : this.base[index]));
    },
    /** The browser key of talk version `id`'s own times ("<deck>-deck.estimates:<id>"): a rehearsal used as the version's times is kept there. */
    routeKey(id) { return CONFIG.storageKeys.estimates + ':' + id; },
    /** A version's own planned seconds by slide name ({ name: seconds }): this browser's over the file's ("times" of data-routes); with the editor open only its file's (round 252); null when it has none. */
    ownTimes(route) {
      if (!route) return null;
      const model = editorIsOpen() && talkRoutes.find(route.id, talkRoutes.parse(editor.model.getElementById('deck')));   // (the file is the source while it is edited: Undo, Fit my talk and copies agree)
      const own = editorIsOpen() ? Object.assign({}, model && model.times) : Object.assign({}, route.times, talkRoutes.cleanTimes(storage.read(this.routeKey(route.id))));
      return Object.keys(own).length ? own : null;
    },
    /** Drops the times this browser kept for version `id` of the slides `names` (the file's times win from now on). */
    forgetVersionTimes(id, names) {
      const kept = storage.read(this.routeKey(id));
      if (!kept || typeof kept !== 'object' || !names.some(name => hasOwn(kept, name))) return;
      names.forEach(name => { delete kept[name]; });
      storage.write(this.routeKey(id), Object.keys(kept).length ? kept : null);
    },
    /** Sets the planned seconds of one slide. */
    set(index, seconds) { this.setMany({ [scenes[index].dataset.name]: seconds }); },
    /** Plans slides by name ({ name: seconds }) in this browser; with the editor open also in its slides (ONE undo step: Save writes them).
        While a talk version is presented that has times of its own (or `toVersion` asks for it: a rehearsal of the version), the times go to that version
        (this browser's key, and with the editor open its data-routes, ONE undo step), only for its slides: the full talk keeps its plan. Returns that version, or null. */
    setMany(secondsByName, label, toVersion) {
      let route = talkRoutes.active && (toVersion || this.ownTimes(talkRoutes.active)) ? talkRoutes.active : null;
      const own = route ? versionTimes(secondsByName, talkRoutes.sequence.map(at => scenes[at].dataset.name)) : {};
      const left = route && !toVersion ? Object.fromEntries(Object.entries(secondsByName).filter(([name]) => !hasOwn(own, name))) : {};   // (slides the version leaves out: their time is the full talk's)
      if (Object.keys(left).length) {
        if (Object.keys(own).length && editorIsOpen() && !editor.oneStep) {   // (the version's times and the full talk's: one Undo takes both back)
          editor.asOneStep(label, () => this.setMany(secondsByName, label));
          return null;
        }
        if (Object.keys(own).length) this.setMany(own, label);
        secondsByName = left;
        route = null;
      }
      if (route) {
        if (editorIsOpen()) editor.writeEstimates(own, label, route.id);   // (no browser key while the editor is open: the file is the source)
        else storage.write(this.routeKey(route.id), Object.assign(storage.read(this.routeKey(route.id)) || {}, own));
      } else {
        storage.write(CONFIG.storageKeys.estimates, Object.assign(storage.read(CONFIG.storageKeys.estimates) || {}, secondsByName));
        if (editorIsOpen()) editor.writeEstimates(secondsByName, label);
      }
      this.load();
      return route;
    },
    /** The times of the file again (with the editor open: in its slides too); the versions' times kept in this browser go too. */
    reset() {
      if (!editorIsOpen()) this.putBack = new Set(scenes.map(scene => scene.dataset.name));   // (the editor may have taken them: its next opening puts the file's back)
      if (editorIsOpen()) {   // (a slide that had no time and has none keeps none)
        const written = editor.writtenTimes();
        editor.writeEstimates(Object.fromEntries(scenes.map((scene, index) => [scene.dataset.name, this.defaultSeconds[index]]).filter(([name], index) => hasOwn(written, name) || scenes[index].dataset.estimate !== undefined)));
      }
      storage.write(CONFIG.storageKeys.estimates, null);
      talkRoutes.list.forEach(route => storage.write(this.routeKey(route.id), null));
      this.load();
    },
    /** The length of the whole talk in minutes (0: none): the editor's file, else this browser's, else data-talk-minutes. */
    talkMinutes() {
      if (editorIsOpen()) return parseInt(editor.model.getElementById('deck').getAttribute('data-talk-minutes'), 10) || 0;
      const saved = storage.read(CONFIG.storageKeys.talkMinutes);
      return Number.isFinite(saved) ? saved : parseInt(deck.dataset.talkMinutes, 10) || 0;
    },
    /** The presented slides of the plan as fitEstimates takes them: [{ name, seconds, fixed }] (the version presented, else the main slides not skipped; a timer is fixed). */
    fitSlides() {
      const order = talkRoutes.sequence || scenes.map((scene, at) => at).filter(at => at < mainSlideCount && !isSkipped(scenes[at]));
      return order.map(at => ({ name: scenes[at].dataset.name, seconds: this.seconds[at], fixed: timerSecondsOf(scenes[at]) > 0 }));
    },
    /** Spreads the planned times over the talk length (Settings › Talk › Talk length: Spread over N min); with the editor open ONE undo step. Returns false without a talk length. */
    fitToTalk() {
      const minutes = this.talkMinutes();
      if (!minutes) return false;
      this.setMany(fitEstimates(this.fitSlides(), minutes), editorIsOpen() ? ui('editor.checkFitTime', { minutes }) : undefined);
      return true;
    },
    /** Sets the talk length in this browser; with the editor open also in its file (ONE undo step). */
    setTalkMinutes(minutes) {
      storage.write(CONFIG.storageKeys.talkMinutes, minutes);
      if (editorIsOpen()) editor.writeTalkMinutes(minutes);
    },
    /** Planned time of slide `index`. */
    durationMs(index) { return this.seconds[index] * 1000; },
    /** Planned time from the start of the deck until slide `index` begins. */
    startMs(index) {
      if (talkRoutes.sequence) return talkRoutes.sequence.slice(0, Math.max(0, Math.ceil(talkPosition(index)))).reduce((sum, at) => sum + this.seconds[at], 0) * 1000;   // a route: its slides before this one
      return this.seconds.slice(0, index).reduce((sum, value, at) => sum + (isSkipped(scenes[at]) ? 0 : value), 0) * 1000;   // (a skipped slide is not part of the plan)
    },
    /** The planned length of the whole talk in ms. */
    totalMs() { return this.startMs(mainSlideCount); },   // backup slides are not part of the plan
  };

  /** The times of `secondsByName` ({ name: seconds }) for the slides `names` of a talk version only, as whole seconds (0 to 36000): what the version keeps. */
  function versionTimes(secondsByName, names) {
    const wanted = new Set(names);
    return Object.fromEntries(Object.entries(secondsByName || {}).filter(([name, seconds]) => wanted.has(name) && Number.isFinite(seconds) && seconds >= 0 && seconds <= 36000).map(([name, seconds]) => [name, Math.round(seconds)]));
  }

  /** The thin Run of show bar of a talk version (round 252): its slides ([{ name, chapter, seconds }] in the order presented) grouped into chapters (a row of slides with the
      same chapter title), each with its planned seconds and the seconds a kept run (`runSlides`: { name: { ms } }, or null) spent on them; `scale` is the longer of the two totals. */
  function versionBarParts(slides, runSlides) {
    const chapters = [];
    slides.forEach(slide => {
      const ran = runSlides && runSlides[slide.name] ? (Number(runSlides[slide.name].ms) || 0) / 1000 : 0, last = chapters[chapters.length - 1];
      if (last && last.title === slide.chapter) { last.planSeconds += slide.seconds; last.runSeconds += ran; } else chapters.push({ title: slide.chapter, planSeconds: slide.seconds, runSeconds: ran });
    });
    chapters.forEach(chapter => { chapter.runSeconds = Math.round(chapter.runSeconds); });
    const planSeconds = chapters.reduce((sum, chapter) => sum + chapter.planSeconds, 0), runSeconds = chapters.reduce((sum, chapter) => sum + chapter.runSeconds, 0);
    return { chapters, planSeconds, runSeconds, scale: Math.max(1, planSeconds, runSeconds) };
  }

  /** The total line of the time plan: "Total 23:55", or against the talk length "Total 23:55 of 20:00 · 3:55 over" (as [key, values] for ui). */
  function planTotalText(totalSeconds, talkMinutes) {
    const time = formatMinutesSeconds(totalSeconds), talk = formatMinutesSeconds(talkMinutes * 60), diff = formatMinutesSeconds(Math.abs(totalSeconds - talkMinutes * 60));
    if (!talkMinutes) return ['settings.total', { time }];
    return [totalSeconds > talkMinutes * 60 ? 'settings.totalOver' : totalSeconds < talkMinutes * 60 ? 'settings.totalLeft' : 'settings.totalOf', { time, talk, diff }];
  }

  /* ---- Pace tracker: compares the presenter timer with the time plan ----
     The plan counts from the slide where the timer (re)started. Going Back to
     show something again does not change the pace: it is measured against the
     furthest slide reached with Next. A jump (chapter click, End) only counts
     while you stay on that slide. */
  const paceTracker = {
    spentMs: [],          // time spent per slide while the timer ran
    enteredAtMs: 0,       // timer value when the current slide was entered
    startIndex: 0,        // slide where the timer started
    furthestIndex: 0,     // furthest slide reached with Next since then

    /** Starts counting the time per slide again from slide `atIndex`. */
    reset(atIndex) {
      this.spentMs = scenes.map(() => 0);
      this.enteredAtMs = presenterTimer.elapsedMs();
      this.startIndex = clamp(atIndex, 0, Math.max(0, mainSlideCount - 1));   // opened on a backup slide: the plan starts at the last slide (0 when every slide is a backup)
      this.furthestIndex = this.startIndex;
    },
    /** The tracker as a reload keeps it (with the clock). */
    snapshot() { return { spent: this.spentMs.slice(), entered: this.enteredAtMs, start: this.startIndex, furthest: this.furthestIndex }; },
    /** Puts a kept tracker back (restoreClock); a tracker of another number of slides is left as it is. */
    restore(kept) {
      if (!kept || !Array.isArray(kept.spent) || kept.spent.length !== scenes.length) return;
      this.spentMs = kept.spent.map(ms => (Number.isFinite(ms) ? ms : 0));
      this.enteredAtMs = Number(kept.entered) || 0;
      this.startIndex = clamp(Number(kept.start) || 0, 0, Math.max(0, mainSlideCount - 1));
      this.furthestIndex = clamp(Number(kept.furthest) || 0, 0, scenes.length - 1);
    },
    /** Books the time spent on the slide we leave. */
    onSlideChange(previousIndex, nextIndex) {
      if (!presenterTimer.initialized || previousIndex < 0) return;
      const now = presenterTimer.elapsedMs();
      this.spentMs[previousIndex] += now - this.enteredAtMs;
      this.enteredAtMs = now;
      if (nextIndex === nextSlideIndex(previousIndex) && !isBackupSlide(nextIndex)) this.furthestIndex = laterInTalk(this.furthestIndex, nextIndex);
    },
    /** After a switch of talk version: the plan starts where the new order says, not at the old version's slide. */
    reanchor(fromStart) {
      if (!presenterTimer.initialized) return;
      const here = talkPosition(state.currentIndex), gone = index => talkRoutes.isLeftOut(index) || talkPosition(index) > here;
      if (fromStart || gone(this.startIndex)) this.startIndex = firstSlideOfTalk();
      if (gone(this.furthestIndex)) this.furthestIndex = state.currentIndex;
    },
    /** The planned time of the slides left out for this run, from the start slide (up to slide `before`): leaving a chapter out buys time against the same end. */
    skippedMs(before) {
      if (typeof runSkips === 'undefined' || !runSkips.size) return 0;
      const names = talkRoutes.active && talkRoutes.active.slides;
      return Array.from(runSkips).reduce((sum, scene) => {
        const at = scenes.indexOf(scene), place = talkPosition(at);
        if (at >= mainSlideCount || scene.hasAttribute('data-skip') || (names && !names.includes(scene.dataset.name))) return sum;
        if (place < talkPosition(this.startIndex) || (before !== undefined && place >= talkPosition(before))) return sum;
        return sum + (timePlan.seconds[at] || 0) * 1000;
      }, 0);
    },
    /** Planned time from the timer start to the end of the deck. */
    plannedTotalMs() { return timePlan.totalMs() - timePlan.startMs(this.startIndex) + this.skippedMs(); },
    /** The milliseconds spent on slide `index` so far, the running visit included. */
    spentOn(index) {
      const current = index === state.currentIndex ? presenterTimer.elapsedMs() - this.enteredAtMs : 0;
      return this.spentMs[index] + current;
    },
    /** Timer time at which the plan says slide `index` starts. */
    plannedStartMs(index) { return timePlan.startMs(index) - timePlan.startMs(this.startIndex) + this.skippedMs(index); },
    /** The slide the plan is measured against: the furthest reached (on a backup slide, the furthest of the talk; else the later of it and the current one). */
    planSlide() { return isBackupSlide(state.currentIndex) ? this.furthestIndex : laterInTalk(state.currentIndex, this.furthestIndex); },
    /** How far behind (positive) or ahead (negative) of the plan we are, in ms. 0 while on the planned slide. */
    deviationMs() {
      const elapsed = presenterTimer.elapsedMs();
      // on a backup slide the plan goes on from the furthest slide of the talk
      const slide = this.planSlide();
      const plannedStart = this.plannedStartMs(slide);
      const out = isSkipped(scenes[slide]) || talkRoutes.isLeftOut(slide);   // (round 319: a skipped or left-out slide has no planned time)
      const plannedEnd = plannedStart + (out ? 0 : timePlan.durationMs(slide));
      if (elapsed > plannedEnd) return elapsed - plannedEnd;      // should already be on a later slide
      if (elapsed < plannedStart) return elapsed - plannedStart;  // reached this slide early
      return 0;
    },
    /** 'ahead', 'on-time', 'behind' or 'well-behind' (of `deviation` ms, else of deviationMs()). */
    status(deviation = this.deviationMs()) {
      if (deviation > CONFIG.pace.wellBehindMs) return 'well-behind';
      if (deviation > CONFIG.pace.onTimeMarginMs) return 'behind';
      if (deviation < -CONFIG.pace.onTimeMarginMs) return 'ahead';
      return 'on-time';
    },
    /** The timer's time on the plan of the slides still in the talk: the time a left-out chapter before here bought is off. */
    planElapsedMs() { return Math.max(0, presenterTimer.elapsedMs() - this.skippedMs(this.planSlide())); },
    /** Where the plan says we should be now, from 0 (start of the deck) to 1 (end). */
    plannedPosition() {
      const total = timePlan.totalMs() + this.skippedMs();   // (a chapter left out keeps its place on the bar)
      return total ? clamp((timePlan.startMs(this.startIndex) + presenterTimer.elapsedMs()) / total, 0, 1) : 0;
    },
  };

  /** Next clicks left before the next slide. */
  function clicksLeft() {
    return stepsLeft() + 1;
  }
  /** Click steps of the slide on show that have not come yet. */
  function stepsLeft() {
    return Math.max(0, stepsOf(currentScene()) - state.step);
  }
  /** The clicks badge for `left` click steps to come: their number, or "Next slide" when none is left (hidden on the last slide then). */
  function clicksBadgeOf(left, isLastSlide) {
    return { hidden: !left && isLastSlide, key: !left ? 'presenter.clicksNextSlide' : left === 1 ? 'presenter.clicksLeftOne' : 'presenter.clicksLeftMany' };
  }
