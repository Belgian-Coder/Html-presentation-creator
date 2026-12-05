//@ Section 10: presenter timer, time plan, pace tracker, rehearsals (kept runs).
//@ uses: CONFIG, rehearsalAudio, formatMinutesSeconds, state, storage, hasOwn, playAgain, showToast, editor (from 01-config, 10-timer-rehearsal-audio, 03-helpers, 02-state, 17-editor-core, 10-timer-routes-stills)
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
  };

  /* ---- Timer: on slide 1 it waits for the first Next; can be paused and reset ---- */
  const presenterTimer = {
    startedAt: 0,
    accumulatedMs: 0,
    paused: false,
    initialized: false,
    waitingForFirstAdvance: false,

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
    snapshot() { return { ms: this.elapsedMs(), paused: this.paused, waiting: this.waitingForFirstAdvance }; },
    /** Puts a kept clock back (the presenter view is open): a running clock went on while the page reloaded. */
    restoreClock(clock, goneMs) {
      this.accumulatedMs = clock.ms + (clock.paused ? 0 : goneMs);
      this.startedAt = Date.now();
      this.paused = clock.paused;
      this.waitingForFirstAdvance = clock.waiting;
      this.render();
    },
    elapsedMs() { return this.accumulatedMs + (this.paused ? 0 : Date.now() - this.startedAt); },
    togglePause() {
      this.waitingForFirstAdvance = false;   // a manual start or pause wins over the wait for slide 2
      if (this.paused) {
        this.startedAt = Date.now();
        this.paused = false;
      } else {
        this.accumulatedMs += Date.now() - this.startedAt;
        this.paused = true;
      }
      logPresenterEvent('timer', this.paused ? 'pause' : 'resume');   // (the presenter view's log, round 23A)
      this.render();
    },
    reset() {
      this.accumulatedMs = 0;
      this.startedAt = Date.now();
      logPresenterEvent('timer', 'reset');   // (the presenter view's log, round 23A)
      putBackRunSkips();   // a new run: what was left out to win time comes back (round 27B)
      paceTracker.reset(state.currentIndex);   // the time plan starts again from this slide
      this.render();
    },
    onSlideChange(index) {
      if (!this.waitingForFirstAdvance || index === firstSlideOfTalk() || isBackupSlide(index)) return;   // a look at a backup slide does not start the talk
      this.waitingForFirstAdvance = false;
      this.paused = false;
      this.startedAt = Date.now();
      paceTracker.reset(index);   // the opening slide is not timed, so the plan starts at this slide
      logPresenterEvent('timer', 'resume');   // (the presenter view's log, round 23A)
      this.render();
    },
    /** Pause button text and timer colour. */
    render() {
      if (!presenter.panel) return;
      presenter.panel.querySelector('.presenter-pause').textContent = this.paused ? ui(this.elapsedMs() ? 'presenter.resume' : 'presenter.start') : ui('presenter.pause');   // (not started yet: Start)
      presenter.panel.querySelector('.presenter-timer').classList.toggle('is-paused', this.paused);
    },
  };

  /* ---- Time plan: the estimated seconds per slide (data-estimate, or changed in the settings) ---- */
  const timePlan = {
    defaultSeconds: scenes.map(scene => parseInt(scene.dataset.estimate || '0', 10) || 0),
    seconds: [],

    /** Reads saved estimates; they are stored by slide name, so moving a slide keeps its time. */
    load() {
      const saved = storage.read(CONFIG.storageKeys.estimates) || {};
      this.seconds = scenes.map((scene, index) => {
        const value = saved[scene.dataset.name];
        return Number.isFinite(value) ? value : this.defaultSeconds[index];
      });
    },
    set(index, seconds) {
      const saved = storage.read(CONFIG.storageKeys.estimates) || {};
      saved[scenes[index].dataset.name] = seconds;
      storage.write(CONFIG.storageKeys.estimates, saved);
      this.load();
    },
    reset() {
      storage.write(CONFIG.storageKeys.estimates, null);
      this.load();
    },
    durationMs(index) { return this.seconds[index] * 1000; },
    /** Planned time from the start of the deck until slide `index` begins. */
    startMs(index) {
      if (talkRoutes.sequence) return talkRoutes.sequence.slice(0, Math.max(0, Math.ceil(talkPosition(index)))).reduce((sum, at) => sum + this.seconds[at], 0) * 1000;   // a route: its slides before this one
      return this.seconds.slice(0, index).reduce((sum, value, at) => sum + (isSkipped(scenes[at]) ? 0 : value), 0) * 1000;   // (a skipped slide is not part of the plan)
    },
    totalMs() { return this.startMs(mainSlideCount); },   // backup slides are not part of the plan
  };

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

    reset(atIndex) {
      this.spentMs = scenes.map(() => 0);
      this.enteredAtMs = presenterTimer.elapsedMs();
      this.startIndex = clamp(atIndex, 0, mainSlideCount - 1);   // opened on a backup slide: the plan starts at the last slide
      this.furthestIndex = this.startIndex;
    },
    /** Books the time spent on the slide we leave. */
    onSlideChange(previousIndex, nextIndex) {
      if (!presenterTimer.initialized || previousIndex < 0) return;
      const now = presenterTimer.elapsedMs();
      this.spentMs[previousIndex] += now - this.enteredAtMs;
      this.enteredAtMs = now;
      if (nextIndex === nextSlideIndex(previousIndex) && !isBackupSlide(nextIndex)) this.furthestIndex = laterInTalk(this.furthestIndex, nextIndex);
    },
    /** Planned time from the timer start to the end of the deck. */
    plannedTotalMs() { return timePlan.totalMs() - timePlan.startMs(this.startIndex); },
    spentOn(index) {
      const current = index === state.currentIndex ? presenterTimer.elapsedMs() - this.enteredAtMs : 0;
      return this.spentMs[index] + current;
    },
    /** Timer time at which the plan says slide `index` starts. */
    plannedStartMs(index) { return timePlan.startMs(index) - timePlan.startMs(this.startIndex); },
    /** The slide the plan is measured against: the furthest reached (on a backup slide, the furthest of the talk; else the later of it and the current one). */
    planSlide() { return isBackupSlide(state.currentIndex) ? this.furthestIndex : laterInTalk(state.currentIndex, this.furthestIndex); },
    /** How far behind (positive) or ahead (negative) of the plan we are, in ms. 0 while on the planned slide. */
    deviationMs() {
      const elapsed = presenterTimer.elapsedMs();
      // on a backup slide the plan goes on from the furthest slide of the talk
      const slide = this.planSlide();
      const plannedStart = this.plannedStartMs(slide);
      const plannedEnd = plannedStart + timePlan.durationMs(slide);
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
    /** Where the plan says we should be now, from 0 (start of the deck) to 1 (end). */
    plannedPosition() {
      const total = timePlan.totalMs();
      return total ? clamp((timePlan.startMs(this.startIndex) + presenterTimer.elapsedMs()) / total, 0, 1) : 0;
    },
  };

  /** A new element in `parent`, with a class and a text. */
  function addNode(parent, tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    parent.appendChild(node);
    return node;
  }
  /* ---- Rehearsals: runs in the presenter view, kept with the time per slide and per click ----
     Recorded only in the presenter view (never in the audience window, in booth mode or behind the editor): while
     Rehearse is on, or on every run once you said yes to "Keep a record of each run?" (asked once; Settings ›
     Rehearsals changes it). The time is the presenter timer's, so a pause does not count. The last 5 runs per deck stay
     in this browser (localStorage, by slide name). A Next pressed in the first half of the animation a click started
     (not the slide's own entrance) is noted on that click: "you moved on before it finished"; the view shows one line per slide. Settings › Rehearsals and the editor's Rehearsals… show
     the runs next to the plan; "Use my average times as the plan" writes data-estimate in the editor (one undo step),
     elsewhere it shows the numbers. The navigation (section 8) calls beforeNext and follow. */
  const rehearsals = {
    keep: 5,
    minimumMs: 5000,      // a shorter run is not kept
    passMs: 3000,         // a shorter visit of a slide was passing through it: not part of a proposed plan
    run: null,            // the run being recorded: { at, kind, slides: { name: { ms, steps: [ms per click], early: [clicks], visits: [ms per visit] } } }
    rehearsing: false,    // Rehearse is on (presenter view)
    pickedAt: 0,          // the run shown in the view (its start time); 0: the newest
    comparedAt: undefined,   // the run it is compared with (0: none; undefined: the run before it)
    place: null,          // what is being timed now: { name, step, click, sinceMs, visitMs (this visit of the slide so far), atNow (when the click came, performance.now) }

    /** The kept runs, oldest first. */
    saved() {
      const list = storage.read(CONFIG.storageKeys.rehearsals);
      return Array.isArray(list) ? list.filter(run => run && run.slides && typeof run.slides === 'object') : [];
    },
    /** 'yes', 'no' or null (not asked yet): record every run in the presenter view. */
    recordAlways() { return storage.read(CONFIG.storageKeys.rehearseAlways); },
    /** Record every run (yes) or only while Rehearse is on (no); a run starts or ends at once. */
    setRecordAlways(on) {
      storage.write(CONFIG.storageKeys.rehearseAlways, on ? 'yes' : 'no');
      if (on && !this.run) this.start('run');   // (does nothing outside the presenter view)
      if (!on && this.run && !this.rehearsing) this.stop();
    },
    /** True where a run may be recorded: the presenter view, not booth mode, not the editor. */
    allowed() {
      return !sync.isAudience && !!presenter.panel && !editorIsOpen() && !(typeof boothMode !== 'undefined' && boothMode.on);
    },
    /** Starts recording a run ('rehearsal' or 'run') from the slide and click shown now. */
    start(kind) {
      if (!this.allowed() || !currentScene()) return;
      this.run = { at: Date.now(), kind, slides: {} };
      this.place = { name: currentScene().dataset.name, step: state.step, click: state.step, sinceMs: presenterTimer.elapsedMs(), visitMs: 0, atNow: performance.now() };
      if (kind === 'rehearsal') rehearsalAudio.begin(this.place);   // (the voice too, when it was asked for: round 33B)
    },
    /** The record of one slide in the run being recorded. */
    slideOf(name) {
      if (!hasOwn(this.run.slides, name)) this.run.slides[name] = { ms: 0, steps: [], early: [], visits: [] };
      return this.run.slides[name];
    },
    /** Adds the time since the last change to the slide and click being timed. */
    book() {
      if (!this.run || !this.place) return;
      const now = presenterTimer.elapsedMs();
      const ms = Math.max(0, now - this.place.sinceMs);
      this.place.sinceMs = now;
      if (!ms) return;
      const slide = this.slideOf(this.place.name);
      slide.ms += ms;
      this.place.visitMs += ms;
      while (slide.steps.length <= this.place.click) slide.steps.push(0);
      slide.steps[this.place.click] += ms;
    },
    /** The visit to the slide being timed ends (another slide comes, or the run stops): its length is noted on its own. */
    endVisit() {
      if (!this.run || !this.place || !this.place.visitMs) return;
      const slide = this.slideOf(this.place.name);
      if (!slide.visits) slide.visits = [];
      slide.visits.push(this.place.visitMs);
      this.place.visitMs = 0;
    },
    /** Before a Next: a click while the slide still moves is noted on the click being timed. */
    beforeNext() {
      if (!this.run || !this.place) return;
      if (!this.allowed()) { this.stop(false); return; }
      if (this.place.click < 1 || !this.inFirstHalf()) return;   // (the slide's entrance is not noted; a click only in the first half of its animation)
      const slide = this.slideOf(this.place.name);
      if (!slide.early.includes(this.place.click)) slide.early.push(this.place.click);
    },
    /** True when an animation that the click being timed started (not the slide's entrance) is still in its first half. */
    inFirstHalf() {
      const scene = currentScene();
      if (!scene) return false;
      return document.getAnimations().some(animation => {
        if (animation.playState !== 'running' || !animation.effect || !animation.effect.target || !scene.contains(animation.effect.target)) return false;
        const { endTime } = animation.effect.getComputedTiming();
        if (!Number.isFinite(endTime) || endTime <= 0) return false;
        if (animation.startTime !== null && animation.startTime < this.place.atNow - 50) return false;   // (it began before the click: the entrance or an earlier click)
        return (Number(animation.currentTime) || 0) < endTime / 2;
      });
    },
    /** After any move (another slide or another click): the time so far goes to what was shown before. */
    follow() {
      if (!this.run || !this.place) return;
      if (!this.allowed()) { this.stop(false); return; }
      const scene = currentScene();
      if (!scene || (scene.dataset.name === this.place.name && state.step === this.place.step)) return;
      this.book();
      if (scene.dataset.name !== this.place.name) this.endVisit();   // (another slide: that visit is over; another click is part of the same one)
      this.place.name = scene.dataset.name;
      this.place.step = this.place.click = state.step;
      this.place.atNow = performance.now();
      rehearsalAudio.mark(this.place.name, this.place.click);
    },
    /** Ends the run being recorded and keeps it (the last 5) when it is long enough; keep false drops it. The kept run, or null. */
    stop(keep) {
      if (!this.run) return null;
      if (keep !== false) { this.book(); this.endVisit(); }
      const run = this.run;
      this.run = null;
      this.place = null;
      if (keep === false) { rehearsalAudio.end(false); this.rehearsing = false; this.renderButton(); return null; }
      const slides = {};
      Object.keys(run.slides).forEach(name => {
        const slide = run.slides[name];
        if (slide.ms >= 500 || slide.early.length) slides[name] = { ms: Math.round(slide.ms), steps: slide.steps.map(Math.round), early: slide.early.slice(), visits: (slide.visits || []).filter(ms => ms >= 500).map(Math.round) };
      });
      const totalMs = Object.keys(slides).reduce((sum, name) => sum + slides[name].ms, 0);
      if (totalMs < this.minimumMs) { rehearsalAudio.end(false); return null; }
      const kept = { at: run.at, kind: run.kind, totalMs, slides };
      const voice = rehearsalAudio.end(true);   // (the voice of this rehearsal, kept in this browser under this id: round 33B)
      if (voice) kept.audio = voice;
      const list = this.saved().concat([kept]);
      storage.write(CONFIG.storageKeys.rehearsals, list.slice(-this.keep));
      if (!rehearsalAudio.leaving) rehearsalAudio.prune(false);   // (the recordings of runs that fell out of the last few go)
      return kept;
    },
    /** Takes the recording ids `ids` out of the kept runs (those recordings do not exist): a run never names a recording that is not there. */
    forgetAudio(ids) {
      const list = storage.read(CONFIG.storageKeys.rehearsals);
      if (!Array.isArray(list)) return;
      let changed = false;
      list.forEach(run => { if (run && typeof run === 'object' && ids.includes(run.audio)) { delete run.audio; changed = true; } });
      if (changed) storage.write(CONFIG.storageKeys.rehearsals, list);
    },
    /** Rehearse (presenter view): on starts a rehearsal from here, off keeps it. */
    toggle() {
      if (this.rehearsing) {
        this.rehearsing = false;
        const kept = this.stop();
        showToast(kept ? ui('rehearse.kept', { slides: Object.keys(kept.slides).length, time: formatMinutesSeconds(kept.totalMs / 1000) }) : ui('rehearse.tooShort'), null, kept ? { label: ui('rehearse.seeReport'), run: () => { settingsPanel.open(); const tab = byId('settingsNav').querySelector('[data-group="time"]'); if (tab) tab.click(); } } : null);
        if (this.recordAlways() === 'yes') this.start('run');
      } else {
        this.stop();   // (a run recorded on its own so far is kept as it is)
        if (presenterTimer.waitingForFirstAdvance) presenterTimer.togglePause();   // (a rehearsal times the first slide too)
        this.start('rehearsal');
        this.rehearsing = !!this.run;
        if (this.rehearsing) {
          showToast(ui('rehearse.started'));
          if (presenter.panel) presenter.panel.querySelectorAll('.rehearse-ask').forEach(ask => ask.remove());   // (every run of a rehearsal is recorded: the question is moot)
        }
      }
      this.renderButton();
    },
    /** The Rehearse button of the presenter view: on (a red dot) while a rehearsal is recorded. */
    renderButton() {
      const button = presenter.panel && presenter.panel.querySelector('.presenter-rehearse');
      if (!button) return;
      button.classList.toggle('is-on', this.rehearsing);
      button.setAttribute('aria-pressed', String(this.rehearsing));
      const voice = presenter.panel.querySelector('.presenter-rehearse-voice');   // (Voice: on for the next rehearsal, round 33B)
      if (voice) { voice.setAttribute('aria-pressed', String(rehearsalAudio.wanted())); voice.classList.toggle('is-recording', !!rehearsalAudio.current); }
    },
    /** The presenter view opened: a run is recorded when you said yes once. */
    onPresenterOpen() {
      if (!this.run && this.recordAlways() === 'yes') this.start('run');
      this.renderButton();
    },
    /** The presenter view closes (or the page is left): the run so far is kept. */
    onPresenterClose() {
      this.rehearsing = false;
      this.stop();
    },
    /** The presenter timer is reset (`reset` does it): the run so far is kept first, then a new one starts. */
    onTimerReset(reset) {
      const kind = this.run && this.run.kind;
      this.stop();
      reset();
      if (kind) this.start(kind);
    },

    /** The slides of the plan: the editor's (inEditor, while it is open) or the shown deck's, without backup slides. */
    slideList(inEditor) {
      if (inEditor && editorIsOpen()) {
        const talk = editor.modelScenes().filter(scene => !scene.hasAttribute('data-backup')), names = speakers.namesOf(talk);
        return talk.map((scene, index) => ({
          name: scene.getAttribute('data-name') || '', number: index + 1, speaker: names[index],
          title: scene.getAttribute('data-title') || scene.getAttribute('data-name') || '', planSeconds: parseInt(scene.getAttribute('data-estimate'), 10) || 0 }));
      }
      return scenes.slice(0, mainSlideCount).map((scene, index) => ({ name: scene.dataset.name, number: index + 1, speaker: speakers.of(index), title: titleOf(scene), planSeconds: timePlan.seconds[index] || 0 }));
    },
    /** Per slide name what the runs measured: { count, meanMs } over every kept run, and { planCount, planMs } over the runs in
        which the slide had a real visit: a visit shorter than passMs was passing through and is left out BEFORE a run's visits
        to the slide are added up (two passes of 2 s are not a 4 s visit). A run kept before visits were noted counts as one visit. */
    measured(runs) {
      const seen = {};
      runs.forEach(run => Object.keys(run.slides).forEach(name => {
        const entry = run.slides[name], ms = Number(entry.ms) || 0;
        if (ms < 500) return;
        const visits = Array.isArray(entry.visits) && entry.visits.length ? entry.visits.map(Number) : [ms];
        (seen[name] = seen[name] || []).push({ ms, real: visits.filter(visit => visit >= this.passMs).reduce((sum, visit) => sum + visit, 0) });
      }));
      const mean = list => list.reduce((sum, ms) => sum + ms, 0) / list.length;
      const result = {};
      Object.keys(seen).forEach(name => {
        const real = seen[name].filter(item => item.real > 0).map(item => item.real);
        result[name] = { count: seen[name].length, meanMs: mean(seen[name].map(item => item.ms)), planCount: real.length, planMs: real.length ? mean(real) : 0 };
      });
      return result;
    },
    /** The proposed plan: per slide name the average of its real visits, rounded to 5 seconds (at least 5). */
    averages(runs) {
      const measured = this.measured(runs), result = {};
      Object.keys(measured).forEach(name => { if (measured[name].planCount) result[name] = Math.max(5, Math.round(measured[name].planMs / 5000) * 5); });
      return result;
    },
    /** A short time: "1.4 s" under ten seconds, else "1:06". */
    shortTime(ms) { return ms < 10000 ? (ms / 1000).toFixed(1) + ' s' : formatMinutesSeconds(ms / 1000); },
    /** "Today 14:32" or "2026-11-20 16:40". */
    whenText(at) {
      const date = new Date(at), pad = number => String(number).padStart(2, '0');
      if (date.toDateString() === new Date().toDateString()) return ui('rehearse.today', { time: formatClockTime(date) });
      return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate()) + ' ' + formatClockTime(date);
    },
    /** How a run went against the plan: its time, the plan of the slides it reached, and 'ahead', 'ontime' or 'behind' ('' without a plan). */
    runStatus(run, slides) {
      const reached = slides.filter(slide => hasOwn(run.slides, slide.name));
      const planMs = reached.reduce((sum, slide) => sum + slide.planSeconds * 1000, 0), ms = reached.reduce((sum, slide) => sum + (Number(run.slides[slide.name].ms) || 0), 0);
      return { reached, ms, planMs, diff: ms - planMs, status: planMs ? this.statusOf(ms - planMs, Math.max(CONFIG.pace.slideMarginMs, planMs * 0.05)) : '' };
    },
    /** 'ahead', 'ontime' or 'behind' for a difference to the plan. */
    statusOf(diffMs, marginMs) { return diffMs > marginMs ? 'behind' : diffMs < -marginMs ? 'ahead' : 'ontime'; },
    /** "+0:12" or "−0:08". */
    deltaText(ms) { return (ms < 0 ? '\u2212' : '+') + formatMinutesSeconds(Math.abs(ms) / 1000); },
    /** No runs yet: a small picture, a title, one line and (with a presenter view) the Start rehearsal button. */
    renderEmpty(box) {
      const empty = addNode(box, 'div', 'rehearsal-empty');
      empty.innerHTML = uiIcon('timer') + '<b>' + escapeHtml(ui('rehearse.noneTitle')) + '</b><p>' + escapeHtml(ui('rehearse.none')) + '</p>';
      if (!hasPresenterView()) return;
      const start = addNode(empty, 'button', 'is-primary', ui('rehearse.startNow'));
      start.addEventListener('click', () => {
        if (editorIsOpen()) editor.close();
        settingsPanel.close(true);
        if (!presenter.panel) openPresenterView();
        goToSlide(0);
        if (!rehearsals.rehearsing) rehearsals.toggle();
      });
    },
    /** The Rehearsals view in `box` (Settings, or the editor's window when inEditor): the runs to pick, the picked run as a timeline
        against the plan (and against a second run), then per slide the plan and each run as a bar, the last run's time per click and the
        clicks pressed before the slide had finished. */
    renderView(box, inEditor) {
      if (!box) return;
      const runs = this.saved();
      const slides = this.slideList(inEditor);
      const noteClass = inEditor ? 'editor-note' : 'settings-note';
      box.innerHTML = '';
      rehearsalAudio.decorate(box, inEditor);   // (the voice recordings: the player, press-to-hear and the list; they come after the box is drawn, round 33B)
      const add = addNode;
      if (runs.length) add(box, 'p', noteClass, ui('rehearse.note'));
      this.renderSpeakers(box, slides, runs, add);   // (round 27B: the time per speaker)
      const options = () => {   // the two switches: a record of each run, and the voice
        const always = add(box, 'label', 'rehearsal-always');
        const checkbox = add(always, 'input');
        checkbox.type = 'checkbox';
        checkbox.checked = this.recordAlways() === 'yes';
        checkbox.addEventListener('change', () => this.setRecordAlways(checkbox.checked));
        add(always, 'span', '', ui('rehearse.always'));
        const voiceLabel = add(box, 'label', 'rehearsal-always');   // Record my voice while I rehearse (round 33B)
        const voiceBox = add(voiceLabel, 'input');
        voiceBox.type = 'checkbox';
        voiceBox.checked = rehearsalAudio.wanted();
        voiceBox.addEventListener('change', () => rehearsalAudio.setWanted(voiceBox.checked));
        add(voiceLabel, 'span', '', ui('rehearse.voice'));
        add(box, 'p', 'rehearsal-voice-note', ui('rehearse.voiceNote'));
      };
      if (!runs.length) { this.renderEmpty(box); options(); return; }
      this.drawPicked(add(box, 'div', 'rehearsal-picked'), runs, slides, box);
      const averages = this.averages(runs), measured = this.measured(runs);
      const listed = new Set(slides.map(slide => slide.name));
      const longest = Math.max(1, ...slides.map(slide => slide.planSeconds * 1000), ...runs.flatMap(run => Object.keys(run.slides).filter(name => listed.has(name)).map(name => Number(run.slides[name].ms) || 0)));
      const grid = add(box, 'div', 'rehearsal-slides');
      slides.forEach(slide => {
        const card = add(grid, 'div', 'rehearsal-slide');
        card.dataset.name = slide.name;
        const head = add(card, 'div', 'rehearsal-head');
        add(head, 'b', '', String(slide.number));
        add(head, 'span', '', slide.title).title = slide.title;
        if (slide.speaker) add(head, 'i', 'rehearsal-speaker', slide.speaker);   // (round 27B)
        const plan = formatMinutesSeconds(slide.planSeconds);
        add(head, 'small', '', ui('rehearse.summaryNoRuns', { plan }));
        if (hasOwn(measured, slide.name)) {   // what was measured (and over how many runs), then the plan it proposes
          const seen = measured[slide.name];
          add(card, 'p', 'rehearsal-measured', ui(seen.count === 1 ? 'rehearse.measuredOne' : 'rehearse.measuredMany', { average: this.shortTime(seen.meanMs), runs: seen.count }) + ' · ' +
            (hasOwn(averages, slide.name) ? ui('rehearse.proposed', { proposed: formatMinutesSeconds(averages[slide.name]) }) : ui('rehearse.noProposal', { seconds: this.passMs / 1000 })));
        }
        const bar = (ms, classes, label, runAt) => {
          const row = add(card, 'div', ['rehearsal-bar'].concat(classes).filter(Boolean).join(' '));
          row.title = label + ': ' + formatMinutesSeconds(ms / 1000);
          if (runAt !== undefined) row.dataset.run = String(runAt);   // (which run: a bar presses to hear it, round 33B)
          const track = add(row, 'span', 'rehearsal-track');
          add(track, 'i').style.setProperty('--bar', clamp(ms / longest * 100, 0, 100).toFixed(1) + '%');
          const time = add(row, 'em', '', formatMinutesSeconds(ms / 1000));
          if (runAt !== undefined && slide.planSeconds) {
            track.style.setProperty('--plan', clamp(slide.planSeconds * 1000 / longest * 100, 0, 100).toFixed(1) + '%');   // (a tick where the plan ends)
            add(time, 'small', '', this.deltaText(ms - slide.planSeconds * 1000));
          }
        };
        bar(slide.planSeconds * 1000, ['is-plan'], ui('rehearse.planLabel'));
        const timed = runs.map(run => (hasOwn(run.slides, slide.name) ? { run, slide: run.slides[slide.name] } : null)).filter(Boolean);
        timed.forEach(({ run, slide: entry }) => {
          const ms = Number(entry.ms) || 0, status = slide.planSeconds ? this.statusOf(ms - slide.planSeconds * 1000, CONFIG.pace.slideMarginMs) : '';
          bar(ms, status && 'is-' + status, this.whenText(run.at), run.at);
        });
        const last = timed.length ? timed[timed.length - 1].slide : null;
        if (last && Array.isArray(last.steps) && last.steps.length > 1) {
          const times = last.steps.map((ms, click) => (click ? click + ': ' : ui('rehearse.clickStart') + ' ') + this.shortTime(Number(ms) || 0)).join(' · ');   // (a click is often a few seconds)
          add(card, 'p', 'rehearsal-clicks', ui('rehearse.clicks', { times })).dataset.run = String(timed[timed.length - 1].run.at);   // (round 33B: its click times press to hear)
        }
        // one line per slide: the click most often left before it finished, counted against the runs that reached that
        // click (a run that left the slide earlier never had the chance; the slide's entrance, click 0, is not counted)
        let worst = null;
        new Set(timed.flatMap(({ slide: entry }) => (Array.isArray(entry.early) ? entry.early : []).filter(click => click > 0))).forEach(click => {
          const reached = timed.filter(({ slide: entry }) => Array.isArray(entry.steps) && entry.steps.length > click);
          const count = reached.filter(({ slide: entry }) => Array.isArray(entry.early) && entry.early.includes(click)).length;
          if (count && (!worst || count / reached.length > worst.count / worst.runs)) worst = { click, count, runs: reached.length };
        });
        if (worst) add(card, 'p', 'rehearsal-early', ui('rehearse.earlyClickAt', worst));
      });
      this.markPicked(box);
      const actions = add(box, 'div', 'rehearsal-actions');
      const usePlan = add(actions, 'button', '', ui('rehearse.usePlan'));
      usePlan.type = 'button';
      usePlan.dataset.rehearsal = 'plan';
      usePlan.addEventListener('click', () => this.usePlan(box, inEditor));
      const clear = add(actions, 'button', '', ui('rehearse.clear'));
      clear.type = 'button';
      clear.dataset.rehearsal = 'clear';
      clear.addEventListener('click', () => {
        if (!askToConfirm(ui('rehearse.confirmClear'))) return;
        storage.write(CONFIG.storageKeys.rehearsals, null);
        this.renderView(box, inEditor);
      });
      add(box, 'div', 'rehearsal-numbers').hidden = true;
      options();
    },
    /** The bars of the picked run stand out; the bars of the other runs are quieter. */
    markPicked(box) {
      box.querySelectorAll('.rehearsal-bar[data-run]').forEach(bar => bar.classList.toggle('is-picked', bar.dataset.run === String(this.pickedAt)));
    },
    /** The runs as buttons (newest first), the picked run as a timeline (one block per slide, as wide as its time, coloured ahead / on time /
        behind against the plan) over a strip of the plan, and, when a second run is chosen, that run's strip with the difference. */
    drawPicked(holder, runs, slides, box) {
      const run = runs.find(one => one.at === this.pickedAt) || runs[runs.length - 1];
      const before = runs[runs.indexOf(run) - 1];
      const other = this.comparedAt === 0 ? null : runs.find(one => one.at === this.comparedAt && one !== run) || before || null;   // (the run before it, until another is chosen)
      this.pickedAt = run.at;
      holder.innerHTML = '';
      const chips = addNode(holder, 'div', 'rehearsal-runs');
      runs.slice().reverse().forEach(one => {
        const result = this.runStatus(one, slides), chip = addNode(chips, 'button', 'rehearsal-run' + (result.status ? ' is-' + result.status : ''));
        chip.type = 'button';
        chip.setAttribute('aria-pressed', String(one === run));
        chip.title = ui('rehearse.runLine', { when: this.whenText(one.at), kind: ui(one.kind === 'rehearsal' ? 'rehearse.kindRehearsal' : 'rehearse.kindRun'), slides: Object.keys(one.slides).length, time: formatMinutesSeconds((Number(one.totalMs) || 0) / 1000) });
        addNode(chip, 'b', '', this.whenText(one.at));
        addNode(chip, 'small', '', formatMinutesSeconds(result.ms / 1000) + (result.status ? ' · ' + this.deltaText(result.diff) : ''));
        chip.addEventListener('click', () => { this.pickedAt = one.at; this.comparedAt = undefined; this.drawPicked(holder, runs, slides, box); holder.querySelector('.rehearsal-run[aria-pressed="true"]').focus(); });   // (keep the keyboard's place)
      });
      const mine = this.runStatus(run, slides), total = addNode(holder, 'p', 'rehearsal-total');
      addNode(total, 'b', '', formatMinutesSeconds(mine.ms / 1000));
      if (mine.status) {
        addNode(total, 'span', '', ui('rehearse.totalLine', { plan: formatMinutesSeconds(mine.planMs / 1000) }));
        addNode(total, 'em', 'rehearsal-badge is-' + mine.status, ui({ ahead: 'rehearse.statusAhead', ontime: 'rehearse.statusOnTime', behind: 'rehearse.statusBehind' }[mine.status]) + ' ' + this.deltaText(mine.diff));
      }
      const reached = mine.reached, margin = CONFIG.pace.slideMarginMs;
      const sum = list => list.reduce((all, ms) => all + ms, 0), msOf = (source, slide) => Number(source.slides[slide.name] && source.slides[slide.name].ms) || 0;
      const widest = Math.max(1, mine.planMs, mine.ms, other ? sum(reached.map(slide => msOf(other, slide))) : 0);
      const strip = (label, valueOf, coloured) => {   // one strip of blocks, one per slide the picked run reached
        const row = addNode(holder, 'div', 'rehearsal-strip');
        addNode(row, 'span', 'rehearsal-strip-label', label);
        const track = addNode(row, 'div', 'rehearsal-strip-track');
        track.style.width = (sum(reached.map(valueOf)) / widest * 100).toFixed(1) + '%';
        reached.forEach(slide => {
          const ms = valueOf(slide);
          if (!ms) return;
          const block = addNode(track, 'button', 'rehearsal-block' + (coloured && slide.planSeconds ? ' is-' + this.statusOf(ms - slide.planSeconds * 1000, margin) : ''), ms / widest >= .04 ? String(slide.number) : '');   // (a thin block: its number is in its tooltip)
          block.type = 'button';
          block.style.flexGrow = String(ms);
          block.title = slide.number + '. ' + slide.title + ': ' + formatMinutesSeconds(ms / 1000) + (coloured && slide.planSeconds ? ' (' + this.deltaText(ms - slide.planSeconds * 1000) + ')' : '');
          block.addEventListener('click', () => {
            const card = box.querySelector('.rehearsal-slide[data-name="' + CSS.escape(slide.name) + '"]');
            if (!card) return;
            card.scrollIntoView({ block: 'nearest' });
            playAgain(card, 'is-flash');
          });
        });
      };
      if (mine.planMs) strip(ui('rehearse.legendPlan'), slide => slide.planSeconds * 1000, false);
      strip(this.whenText(run.at), slide => msOf(run, slide), true);
      if (other) strip(this.whenText(other.at), slide => msOf(other, slide), false);
      if (other) addNode(holder, 'p', 'rehearsal-compare-total', ui('rehearse.compareTotal', { diff: this.deltaText(mine.ms - sum(reached.map(slide => msOf(other, slide)))), when: this.whenText(other.at) }));
      if (runs.length > 1) {
        const label = addNode(holder, 'label', 'rehearsal-compare');
        addNode(label, 'span', '', ui('rehearse.compareWith'));
        const select = addNode(label, 'select');
        [{ at: 0, text: ui('rehearse.compareNone') }].concat(runs.filter(one => one !== run).map(one => ({ at: one.at, text: this.whenText(one.at) }))).forEach(item => {
          const option = addNode(select, 'option', '', item.text);
          option.value = String(item.at);
          option.selected = item.at === (other ? other.at : 0);
        });
        select.addEventListener('change', () => { this.comparedAt = Number(select.value); this.drawPicked(holder, runs, slides, box); holder.querySelector('.rehearsal-compare select').focus(); });
      }
      if (box) this.markPicked(box);
    },
    /** The report per speaker (round 27B): their planned time and, over the kept runs that reached their slides, the last run and the
        average ("Anna · plan 6:00 · last run 6:40 · average 6:20 (3 runs)"). Nothing when no chapter has a speaker. */
    renderSpeakers(box, slides, runs, add) {
      const names = [...new Set(slides.map(slide => slide.speaker).filter(Boolean))];
      if (!names.length) return;
      const list = add(box, 'ul', 'rehearsal-speakers');
      names.forEach(name => {
        const own = slides.filter(slide => slide.speaker === name);
        const times = runs.map(run => { const hit = own.filter(slide => hasOwn(run.slides, slide.name)); return hit.length ? hit.reduce((sum, slide) => sum + (Number(run.slides[slide.name].ms) || 0), 0) : null; }).filter(ms => ms !== null);
        const plan = formatMinutesSeconds(own.reduce((sum, slide) => sum + slide.planSeconds, 0));
        const line = add(list, 'li', '', times.length
          ? ui(times.length === 1 ? 'rehearse.speakerLineOne' : 'rehearse.speakerLine', { name, plan, last: formatMinutesSeconds(times[times.length - 1] / 1000), average: formatMinutesSeconds(times.reduce((sum, ms) => sum + ms, 0) / times.length / 1000), runs: times.length })
          : ui('rehearse.speakerPlan', { name, plan }));
        line.dataset.speaker = name;
      });
    },
    /** "Use my average times as the plan": in the editor data-estimate of each slide (ONE undo step); elsewhere the
        numbers, with a button that uses them in this browser (the time plan of Settings). */
    usePlan(box, inEditor) {
      const averages = this.averages(this.saved());
      const slides = this.slideList(inEditor).filter(slide => hasOwn(averages, slide.name));
      if (!slides.length) { showToast(ui('rehearse.noTimes')); return; }
      const changes = slides.filter(slide => slide.planSeconds !== averages[slide.name]);
      if (!changes.length) { showToast(ui('rehearse.planSame')); return; }
      const inFile = inEditor && editorIsOpen();
      const numbers = box.querySelector('.rehearsal-numbers');   // the proposed plan, old → new per slide, before anything changes
      numbers.innerHTML = '<p></p><ul></ul><button type="button"></button>';
      numbers.querySelector('p').textContent = ui(inFile ? 'rehearse.planPreview' : 'rehearse.planNumbers', { seconds: this.passMs / 1000 });
      changes.forEach(slide => {
        const item = document.createElement('li');
        item.textContent = ui('rehearse.planChange', { slide: slide.number + '. ' + slide.title, from: formatMinutesSeconds(slide.planSeconds), to: formatMinutesSeconds(averages[slide.name]) });
        numbers.querySelector('ul').appendChild(item);
      });
      const button = numbers.querySelector('button');
      button.dataset.rehearsal = inFile ? 'write' : 'here';
      button.textContent = ui(inFile ? (changes.length === 1 ? 'rehearse.writePlan1' : 'rehearse.writePlan') : 'rehearse.useHere', { count: changes.length });
      button.addEventListener('click', () => (inFile ? this.writePlan(box, averages) : this.usePlanHere(averages)));
      numbers.hidden = false;
      button.focus();
    },
    /** The proposed plan into the editor's slides (data-estimate), ONE undo step. */
    writePlan(box, averages) {
      if (!editorIsOpen()) return;
      const changing = editor.modelScenes().filter(scene => hasOwn(averages, scene.getAttribute('data-name')) && scene.getAttribute('data-estimate') !== String(averages[scene.getAttribute('data-name')]));
      if (!changing.length) { showToast(ui('rehearse.planSame')); return; }
      editor.nextLabel = ui('rehearse.historyPlan');
      try {
        editor.edit(() => changing.forEach(scene => {
          scene.setAttribute('data-estimate', String(averages[scene.getAttribute('data-name')]));
          editor.changedNodes.add(scene);
        }));
      } finally {
        editor.nextLabel = null;
      }
      showToast(ui('rehearse.planWritten', { count: changing.length }));
      this.renderView(box, true);
    },
    /** The proposed plan as this browser's time plan (Settings), outside the editor. */
    usePlanHere(averages) {
      showToast(ui('rehearse.usedHere', { count: applyPlanSeconds(averages) }));
      if (settingsPanel.isOpen()) settingsPanel.render();
      updatePresenterView();
    },
  };
