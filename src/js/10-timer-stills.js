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
      presenter.panel.querySelector('.presenter-pause').textContent = this.paused ? ui('presenter.resume') : ui('presenter.pause');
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
    /** 'ahead', 'on-time', 'behind' or 'well-behind'. */
    status() {
      const deviation = this.deviationMs();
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

  /* ---- Rehearsals: runs in the presenter view, kept with the time per slide and per click ----
     Recorded only in the presenter view (never in the audience window, in booth mode or behind the editor): while
     Rehearse is on, or on every run once you said yes to "Keep a record of each run?" (asked once; Settings ›
     Rehearsals changes it). The time is the presenter timer's, so a pause does not count. The last 5 runs per deck stay
     in this browser (localStorage, by slide name). A Next pressed in the first half of the animation a click started
     (not the slide's own entrance) is noted on that click: "you moved on before it finished"; the view shows one line per slide. Settings › Rehearsals and the editor's Rehearsals… show
     the runs next to the plan; "Use my average times as the plan" writes data-estimate in the editor (one undo step),
     elsewhere it shows the numbers. The navigation (section 8) calls beforeNext, ownClick and follow. */
  const rehearsals = {
    keep: 5,
    minimumMs: 5000,      // a shorter run is not kept
    passMs: 3000,         // a shorter visit of a slide was passing through it: not part of a proposed plan
    run: null,            // the run being recorded: { at, kind, slides: { name: { ms, steps: [ms per click], early: [clicks], visits: [ms per visit] } } }
    rehearsing: false,    // Rehearse is on (presenter view)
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
    /** The slide's own script took a click (section 8): the next click is timed from now. */
    ownClick() {
      if (!this.run || !this.place) return;
      this.book();
      this.place.click++;
      this.place.atNow = performance.now();
      rehearsalAudio.mark(this.place.name, this.place.click);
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
        showToast(kept ? ui('rehearse.kept', { slides: Object.keys(kept.slides).length, time: formatMinutesSeconds(kept.totalMs / 1000) }) : ui('rehearse.tooShort'));
        if (this.recordAlways() === 'yes') this.start('run');
      } else {
        this.stop();   // (a run recorded on its own so far is kept as it is)
        this.start('rehearsal');
        this.rehearsing = !!this.run;
        if (this.rehearsing) showToast(ui('rehearse.started'));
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
    /** The Rehearsals view in `box` (Settings, or the editor's window when inEditor): the runs, then per slide the plan
        and each run as a bar, the last run's time per click and the clicks pressed before the slide had finished. */
    renderView(box, inEditor) {
      if (!box) return;
      const runs = this.saved();
      const slides = this.slideList(inEditor);
      const noteClass = inEditor ? 'editor-note' : 'settings-note';
      box.innerHTML = '';
      rehearsalAudio.decorate(box, inEditor);   // (the voice recordings: the player, press-to-hear and the list; they come after the box is drawn, round 33B)
      const add = (parent, tag, className, text) => {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        parent.appendChild(node);
        return node;
      };
      add(box, 'p', noteClass, ui('rehearse.note'));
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
      this.renderSpeakers(box, slides, runs, add);   // (round 27B: the time per speaker)
      if (!runs.length) { add(box, 'p', noteClass, ui('rehearse.none')); return; }
      const runList = add(box, 'ol', 'rehearsal-runs');
      runs.forEach(run => add(runList, 'li', '', ui('rehearse.runLine', { when: this.whenText(run.at), kind: ui(run.kind === 'rehearsal' ? 'rehearse.kindRehearsal' : 'rehearse.kindRun'),
        slides: Object.keys(run.slides).length, time: formatMinutesSeconds((Number(run.totalMs) || 0) / 1000) })));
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
          add(row, 'i').style.setProperty('--bar', clamp(ms / longest * 100, 0, 100).toFixed(1) + '%');
          add(row, 'em', '', formatMinutesSeconds(ms / 1000));
        };
        bar(slide.planSeconds * 1000, ['is-plan'], ui('rehearse.planLabel'));
        const timed = runs.map(run => (hasOwn(run.slides, slide.name) ? { run, slide: run.slides[slide.name] } : null)).filter(Boolean);
        timed.forEach(({ run, slide: entry }, index) => {
          const over = slide.planSeconds > 0 && entry.ms > slide.planSeconds * 1000 + CONFIG.pace.slideMarginMs;
          bar(Number(entry.ms) || 0, [index < timed.length - 1 ? 'is-older' : '', over ? 'is-over' : ''], this.whenText(run.at), run.at);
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
  /* ---- Rehearsal voice (round 33B): hear what you said in a rehearsal ----
     "Record my voice while I rehearse" (Settings › Rehearsals, and Voice in the presenter view's More list) records one continuous
     sound while a rehearsal runs (MediaRecorder; the microphone is asked for only when a rehearsal starts, never otherwise) with cue
     marks: [slide name, click, milliseconds into the sound] each time the slide or click changes. The sound and its cues stay in this browser
     (IndexedDB, per deck id, never saved into the file); the rehearsal that made it notes its id (`audio`). In the Rehearsals report
     a slide card, a run's bar and a click time press to hear what you said there (the sound seeks to the cue). The list at the end
     shows each recording with its size, and deletes it. In the editor "Keep in the file" stores one like a narration (an asset, listed in
     data-rehearsal-audio on #deck); copies for the audience and for review never carry it.
     While recording, each piece of sound (every second) is written to IndexedDB at once (store `chunks`) together with a note of the recording (store `recordings`,
     partial: true, with the cues so far). A finished recording puts the pieces together into one record. When the page is left, the pieces stored so far are the
     recording (marked partial; put together the next time the list is read), and a rehearsal never names a recording that does not exist. */
  const rehearsalAudio = {
    MAX_CUES: 800,
    current: null,        // the recording in progress: { id, at, recorder, stream, chunks, cues, started (performance.now), mime }
    asking: 0,            // counts the starts: a microphone request that answers after its rehearsal ended is dropped
    pending: null,        // where the rehearsal was while the microphone was being asked for: the first cue
    finishing: new Set(), // ids of recordings that are being finished (their sound is put together): not touched by a clean-up
    leaving: false,       // the page is being left (pagehide): what is stored so far is kept and marked partial
    dbPromise: null,
    player: null,         // the one sound element, kept between the redraws of the report
    heard: '',            // the id of the recording the player holds
    heardUrl: '',
    token: 0,             // the latest redraw of a report: an older one stops

    /** True when the voice is asked for in the next rehearsal. */
    wanted() { return storage.read(CONFIG.storageKeys.rehearseVoice) === 'yes'; },
    setWanted(on) {
      storage.write(CONFIG.storageKeys.rehearseVoice, on ? 'yes' : 'no');
      rehearsals.renderButton();
      showToast(ui(on ? 'rehearse.voiceOn' : 'rehearse.voiceOff'));
    },
    toggleWanted() { this.setWanted(!this.wanted()); },
    /** "1.4 MB" or "230 KB". */
    sizeText(bytes) { return bytes >= 1048576 ? (Math.round(bytes / 104857.6) / 10).toLocaleString() + ' MB' : Math.max(1, Math.round(bytes / 1024)).toLocaleString() + ' KB'; },

    /* ---- Recording ---- */
    /** A rehearsal starts (rehearsals.start) at `place`: when the voice is wanted, the microphone is asked for now and the recording starts. */
    async begin(place) {
      this.end(false);
      if (!this.wanted()) return;
      const ticket = ++this.asking;
      this.pending = place ? { name: place.name, step: place.click } : null;
      if (!canRecordSound()) { this.pending = null; showToast(ui('rehearse.voiceNoRecorder')); return; }
      const stream = await askMicrophone();
      if (!stream) { if (ticket === this.asking) { this.pending = null; showToast(ui('rehearse.voiceNoMic')); } return; }
      if (ticket !== this.asking || !rehearsals.run) { releaseMicrophone(stream); return; }   // (the rehearsal ended while the microphone was asked for)
      const recorder = makeRecorder(stream);
      if (!recorder) { this.pending = null; showToast(ui('rehearse.voiceNoRecorder')); return; }
      const recording = { id: 'rec-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), at: Date.now(), recorder, stream, chunks: [], cues: [], started: performance.now(), mime: recorder.mimeType, seq: 0, size: 0, writes: Promise.resolve() };
      recorder.addEventListener('dataavailable', event => { if (event.data && event.data.size) { recording.chunks.push(event.data); this.saveChunk(recording, event.data); } });
      recorder.start(1000);
      this.current = recording;
      this.journal(recording);
      if (this.pending) this.mark(this.pending.name, this.pending.step);
      this.pending = null;
      rehearsals.renderButton();
      showToast(ui('rehearse.voiceRecording'));
    },
    /** The slide or click changed during a rehearsal: a cue [slide name, click, ms into the sound]. */
    mark(name, click) {
      if (!this.current) { if (this.pending) this.pending = { name, step: click }; return; }
      const cues = this.current.cues, last = cues[cues.length - 1];
      if (last && last[0] === name && last[1] === click) return;
      if (cues.length < this.MAX_CUES) { cues.push([name, click, Math.max(0, Math.round(performance.now() - this.current.started))]); this.journal(this.current); }
    },
    /** Writes one piece of sound to the store (in order with the other writes of its recording) and updates the note of the recording. */
    saveChunk(recording, blob) {
      const seq = recording.seq++;
      recording.size += blob.size;
      recording.writes = recording.writes.then(() => this.ask('readwrite', store => store.put({ id: recording.id, seq, blob }), 'chunks'));
      this.journal(recording);
    },
    /** Writes the note of a recording in progress (its length, size and cues so far; partial until it is finished). */
    journal(recording) {
      const note = { id: recording.id, at: recording.at, ms: Math.round(performance.now() - recording.started), size: recording.size, mime: recording.mime || 'audio/webm', cues: recording.cues.slice(), partial: true, updated: Date.now() };
      recording.writes = recording.writes.then(() => recording.done ? null : this.ask('readwrite', store => store.put(note)));
    },
    /** The rehearsal ended (rehearsals.stop): the recording is kept in this browser (keep) or thrown away. Returns the id the rehearsal notes ('' for none:
        a recording that holds no sound is never named). When the page is being left, what is stored so far is the recording (partial). */
    end(keep) {
      this.asking++;   // (a microphone request still open is dropped when it answers)
      this.pending = null;
      const recording = this.current;
      this.current = null;
      if (!recording) return '';
      const ms = Math.round(performance.now() - recording.started);
      const finished = recording.recorder.state === 'inactive' ? Promise.resolve() : new Promise(resolve => recording.recorder.addEventListener('stop', resolve, { once: true }));
      stopRecorder(recording.recorder);
      releaseMicrophone(recording.stream);
      if (!keep) { finished.then(() => recording.writes).then(() => { recording.done = true; return this.forget(recording.id); }); return ''; }
      if (this.leaving) {
        if (!recording.seq) { recording.done = true; this.forget(recording.id); return ''; }   // (no sound stored yet: nothing to name)
        this.journal(recording);   // (the last cues; the pieces already stored are the recording)
      }
      this.finishing.add(recording.id);
      finished.then(() => this.store(recording, ms)).finally(() => this.finishing.delete(recording.id));
      return recording.id;
    },
    /** Puts a finished recording together and writes it to this browser's store (its pieces then go); one that holds no sound is dropped, with the id a rehearsal noted. */
    async store(recording, ms) {
      await recording.writes;
      recording.done = true;
      const blob = new Blob(recording.chunks, { type: recording.mime || 'audio/webm' });
      if (!blob.size) { await this.forget(recording.id); rehearsals.forgetAudio([recording.id]); return; }
      const done = await this.ask('readwrite', store => store.put({ id: recording.id, at: recording.at, ms, size: blob.size, mime: blob.type, cues: recording.cues, blob, partial: false, updated: Date.now() }));
      if (done) await this.dropChunks(recording.id); else { await this.forget(recording.id); rehearsals.forgetAudio([recording.id]); }
      showToast(done ? ui('rehearse.voiceSaved', { length: formatMinutesSeconds(ms / 1000), size: this.sizeText(blob.size) }) : ui('rehearse.recNoStorage'));
    },
    /** Deletes the stored pieces of a recording. */
    dropChunks(id) { return this.ask('readwrite', store => store.delete(IDBKeyRange.bound([id, 0], [id, Number.MAX_SAFE_INTEGER])), 'chunks'); },
    /** Deletes a recording of this browser: its record and its pieces. */
    async forget(id) { await this.ask('readwrite', store => store.delete(id)); await this.dropChunks(id); },
    /** The stored pieces of a recording, in order. */
    async chunksOf(id) {
      const got = await this.ask('readonly', store => store.getAll(IDBKeyRange.bound([id, 0], [id, Number.MAX_SAFE_INTEGER])), 'chunks');
      return (got && Array.isArray(got.value) ? got.value : []).sort((first, second) => first.seq - second.seq).map(row => row.blob).filter(Boolean);
    },
    /** A recording the page left unfinished: its stored pieces become its sound (it stays marked partial). Null when no sound was stored (the recording is dropped). */
    async recover(record) {
      const blob = new Blob(await this.chunksOf(record.id), { type: record.mime || 'audio/webm' });
      if (!blob.size) { await this.forget(record.id); return null; }
      const whole = Object.assign({}, record, { blob, size: blob.size, partial: true, updated: Date.now() });
      const done = await this.ask('readwrite', store => store.put(whole));
      if (done) await this.dropChunks(record.id);
      return done ? whole : null;
    },
    /** Clean-up: this browser's recordings that no kept rehearsal names (the runs kept are the last few) go, and a run whose recording is gone loses its id. `inEditor` as `all`. */
    async prune(inEditor) {
      const got = await this.ask('readonly', store => store.getAllKeys());
      const keys = new Set(got && Array.isArray(got.value) ? got.value : []), runs = rehearsals.saved();
      const named = new Set(runs.map(run => run.audio).filter(id => typeof id === 'string' && id));
      const inFile = new Set(this.kept(inEditor).map(item => item.id));
      const busy = id => this.finishing.has(id) || (this.current && this.current.id === id);
      for (const id of keys) if (!named.has(id) && !inFile.has(id) && !busy(id)) {
        const record = (await this.ask('readonly', store => store.get(id)) || {}).value;
        if (record && record.partial && !record.blob && Date.now() - (Number(record.updated) || 0) < 86400000) continue;   // (a recording another window may be making)
        await this.forget(id);
      }
      const gone = Array.from(named).filter(id => !keys.has(id) && !inFile.has(id) && !busy(id));
      if (gone.length) rehearsals.forgetAudio(gone);
    },
    /** Hand-edited or damaged cues made safe: [[slide name, click, ms], …]. */
    cleanCues(list) {
      if (!Array.isArray(list)) return [];
      return list.filter(cue => Array.isArray(cue) && typeof cue[0] === 'string').slice(0, this.MAX_CUES).map(cue => [cue[0], Number(cue[1]) || 0, Number(cue[2]) || 0]);
    },

    /* ---- This browser's store (IndexedDB) ---- */
    /** The database: a promise of it, or of null where the browser has none. */
    open() {
      // (version 2 adds the pieces of a recording in progress)
      if (!this.dbPromise) this.dbPromise = openIdb('deck-rehearsal-audio', 2, { recordings: { keyPath: 'id' }, chunks: { keyPath: ['id', 'seq'] } }).catch(() => null);
      return this.dbPromise;
    },
    /** One request on the store, as a promise of { value } (null when it failed). */
    async ask(mode, make, storeName = 'recordings') {
      const db = await this.open();
      if (!db) return null;
      try { return { value: await idbRun(db, storeName, mode, make) }; } catch (error) { return null; }
    },
    /** The recordings of this browser: [{ id, at, ms, size, cues, browser: true, partial }]. One the page left unfinished is put together here once nothing has written to it for 20 s. */
    async stored() {
      const got = await this.ask('readonly', store => store.getAll());
      const list = [];
      for (const record of got && Array.isArray(got.value) ? got.value : []) {
        if (!record || typeof record.id !== 'string' || this.finishing.has(record.id) || (this.current && this.current.id === record.id)) continue;
        let whole = record;
        if (!record.blob) {
          if (!record.partial || Date.now() - (Number(record.updated) || 0) < 20000) continue;
          whole = await this.recover(record);
          if (!whole) continue;
        }
        list.push({ id: whole.id, at: Number(whole.at) || 0, ms: Number(whole.ms) || 0, size: Number(whole.size) || 0, cues: this.cleanCues(whole.cues), browser: true, partial: !!whole.partial });
      }
      return list;
    },
    /** The recordings kept in the file: [{ id, asset, at, ms, size, cues, file: true }] (`inEditor`: the editor's work, else the page's file). */
    kept(inEditor) {
      const holder = inEditor && editorIsOpen() ? editor.model.getElementById('deck') : deck;
      const list = parseJsonOr(holder && holder.getAttribute('data-rehearsal-audio'), []);
      return (Array.isArray(list) ? list : []).filter(item => item && typeof item.id === 'string' && typeof item.asset === 'string')
        .map(item => ({ id: item.id, asset: item.asset, at: Number(item.at) || 0, ms: Number(item.ms) || 0, size: Number(item.size) || 0, cues: this.cleanCues(item.cues), file: true }));
    },
    /** Every recording, oldest first: this browser's and the file's (one that is in both says so). */
    async all(inEditor) {
      const byId = new Map((await this.stored()).map(item => [item.id, item]));
      this.kept(inEditor).forEach(item => { const own = byId.get(item.id); if (own) { own.file = true; own.asset = item.asset; } else byId.set(item.id, item); });
      return Array.from(byId.values()).sort((first, second) => first.at - second.at);
    },
    /** What can be played for a recording: a blob address (this browser) or the file's sound. */
    async urlOf(item, inEditor) {
      if (item.browser) {
        const got = await this.ask('readonly', store => store.get(item.id));
        if (got && got.value && got.value.blob) return URL.createObjectURL(got.value.blob);
      }
      if (item.file) {
        const table = inEditor && editorIsOpen() ? editor.modelAssets() : deckAssets;
        return hasOwn(table, item.asset) ? String(table[item.asset]) : '';
      }
      return '';
    },

    /* ---- Where in a recording ---- */
    /** The visits to slide `name` in a recording: [{ start, end }] in milliseconds (a visit is the cues in a row that name the slide). */
    visitsOf(item, name) {
      const cues = item.cues, visits = [];
      for (let at = 0; at < cues.length; at++) {
        if (cues[at][0] !== name) continue;
        let last = at;
        while (last + 1 < cues.length && cues[last + 1][0] === name) last++;
        visits.push({ start: Number(cues[at][2]) || 0, end: last + 1 < cues.length ? Number(cues[last + 1][2]) || 0 : item.ms });
        at = last;
      }
      return visits;
    },
    /** Where the longest visit to a slide starts (ms), or -1 when the recording never was there. */
    slideStart(item, name) {
      const visits = this.visitsOf(item, name).sort((first, second) => (second.end - second.start) - (first.end - first.start));
      return visits.length ? visits[0].start : -1;
    },
    /** Where a click of a slide starts (ms): its first cue, else the slide's longest visit. */
    clickStart(item, name, click) {
      const cue = item.cues.find(entry => entry[0] === name && entry[1] === click);
      return cue ? Number(cue[2]) || 0 : this.slideStart(item, name);
    },

    /* ---- Playing ---- */
    ensurePlayer() {
      if (!this.player) {
        const player = this.player = document.createElement('audio');
        player.controls = true;
        player.preload = 'metadata';
        player.className = 'rehearsal-audio';
      }
      return this.player;
    },
    /** Plays recording `item` from `startMs`; `text` says where (shown under the player). */
    async playAt(item, startMs, text, inEditor) {
      const player = this.ensurePlayer();
      if (this.heard !== item.id) {
        const url = await this.urlOf(item, inEditor);
        if (!url) { showToast(ui('rehearse.recMissing')); return; }
        if (/^blob:/.test(this.heardUrl)) URL.revokeObjectURL(this.heardUrl);
        this.heard = item.id;
        this.heardUrl = url;
        player.src = url;
        await new Promise(resolve => {
          const done = () => { player.removeEventListener('loadedmetadata', done); player.removeEventListener('error', done); resolve(); };
          player.addEventListener('loadedmetadata', done);
          player.addEventListener('error', done);
          if (player.readyState >= 1) done();
        });
      }
      if (!Number.isFinite(player.duration)) {   // (a recording made by the browser has no length written in: asking for a very late time makes it find the end)
        await new Promise(resolve => { const settled = () => { player.removeEventListener('timeupdate', settled); resolve(); }; player.addEventListener('timeupdate', settled); player.currentTime = 1e101; setTimeout(settled, 1500); });
      }
      player.currentTime = Math.max(0, startMs) / 1000;
      const started = player.play();
      if (started && started.catch) started.catch(() => {});
      const status = document.querySelector('.rehearsal-player-status');
      if (status) status.textContent = text;
    },
    /** Stops the player and lets go of its recording (it was deleted). */
    release(id) {
      if (this.heard !== id || !this.player) return;
      this.player.pause();
      this.player.removeAttribute('src');
      if (/^blob:/.test(this.heardUrl)) URL.revokeObjectURL(this.heardUrl);
      this.heard = '';
      this.heardUrl = '';
    },

    /* ---- The report ---- */
    /** Part of the Rehearsals view (rehearsals.renderView): once the recordings are read, the player, the cards, bars and click times that press to hear, and the list. */
    async decorate(box, inEditor) {
      const token = ++this.token;
      await this.prune(inEditor);   // (recordings no run names are gone; a run whose recording is gone loses its id)
      const items = await this.all(inEditor);
      if (token !== this.token || !box.isConnected) return;
      const runs = rehearsals.saved(), byId = new Map(items.map(item => [item.id, item]));
      const slideText = name => { const found = box.querySelector('.rehearsal-slide[data-name="' + CSS.escape(name) + '"] .rehearsal-head span'); return found ? found.textContent : name; };
      const hear = (item, startMs, name) => this.playAt(item, startMs, ui('rehearse.playing', { when: rehearsals.whenText(item.at), slide: slideText(name), time: formatMinutesSeconds(startMs / 1000) }), inEditor);
      if (!items.length) return;
      const holder = document.createElement('div');
      holder.className = 'rehearsal-player';
      const heading = document.createElement('b');
      heading.textContent = ui('rehearse.playerTitle');
      const status = document.createElement('div');
      status.className = 'rehearsal-player-status';
      status.textContent = ui('rehearse.playerIdle');
      holder.append(heading, this.ensurePlayer(), status);
      const note = box.querySelector(':scope > p');
      if (note) note.after(holder); else box.prepend(holder);
      const press = (node, title, action) => {   // (a card, a bar or a click time: pressed or Enter)
        node.tabIndex = 0;
        node.setAttribute('role', 'button');
        node.title = title;
        node.addEventListener('click', event => { event.stopPropagation(); action(); });
        node.addEventListener('keydown', event => { if ((event.key === 'Enter' || event.key === ' ') && event.target === node) { event.preventDefault(); event.stopPropagation(); action(); } });
      };
      box.querySelectorAll('.rehearsal-slide[data-name]').forEach(card => {
        const name = card.dataset.name;
        const voiced = runs.filter(run => run.audio && byId.has(run.audio) && hasOwn(run.slides, name) && this.slideStart(byId.get(run.audio), name) >= 0);
        if (!voiced.length) return;
        const latest = byId.get(voiced[voiced.length - 1].audio);
        card.classList.add('has-voice');
        const hearCard = () => { box.querySelectorAll('.is-heard').forEach(other => other.classList.remove('is-heard')); card.classList.add('is-heard'); hear(latest, this.slideStart(latest, name), name); };
        card.title = ui('rehearse.hear');
        card.addEventListener('click', hearCard);   // (a press anywhere on the card; the Hear button is for the keyboard)
        const hearButton = document.createElement('button');
        hearButton.type = 'button';
        hearButton.className = 'rehearsal-hear';
        hearButton.textContent = ui('rehearse.hearButton');
        hearButton.title = ui('rehearse.hear');
        hearButton.addEventListener('click', event => { event.stopPropagation(); hearCard(); });
        const head = card.querySelector('.rehearsal-head');
        if (head) head.appendChild(hearButton);
        card.querySelectorAll('.rehearsal-bar[data-run]').forEach(bar => {
          const run = voiced.find(one => String(one.at) === bar.dataset.run);
          if (!run) return;
          const item = byId.get(run.audio);
          bar.classList.add('has-voice');
          press(bar, ui('rehearse.hearRun', { when: rehearsals.whenText(run.at) }), () => { box.querySelectorAll('.is-heard').forEach(other => other.classList.remove('is-heard')); card.classList.add('is-heard'); hear(item, this.slideStart(item, name), name); });
        });
        const clicks = card.querySelector('.rehearsal-clicks[data-run]');
        const clicksRun = clicks && voiced.find(one => String(one.at) === clicks.dataset.run);
        if (clicksRun) {
          const item = byId.get(clicksRun.audio), steps = Array.isArray(clicksRun.slides[name].steps) ? clicksRun.slides[name].steps : [];
          const parts = ui('rehearse.clicks', { times: '\u0000' }).split('\u0000');
          clicks.textContent = parts[0];
          steps.forEach((ms, click) => {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'rehearsal-click';
            button.title = ui('rehearse.hearClick');
            button.textContent = (click ? click + ': ' : ui('rehearse.clickStart') + ' ') + rehearsals.shortTime(Number(ms) || 0);
            button.addEventListener('click', event => { event.stopPropagation(); box.querySelectorAll('.is-heard').forEach(other => other.classList.remove('is-heard')); card.classList.add('is-heard'); hear(item, this.clickStart(item, name, click), name); });
            clicks.appendChild(button);
          });
          if (parts[1]) clicks.appendChild(document.createTextNode(parts[1]));
        }
      });
      this.renderList(box, items, inEditor);
    },
    /** The list of recordings with their sizes: play, delete (this browser) and, in the editor, keep in the file. */
    renderList(box, items, inEditor) {
      const section = document.createElement('div');
      section.className = 'rehearsal-recordings';
      const title = document.createElement('h4');
      title.textContent = ui('rehearse.recTitle');
      const list = document.createElement('ul');
      const addButton = (parent, key, action, tooltip) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = ui(key);
        if (tooltip) button.title = ui(tooltip);
        button.addEventListener('click', action);
        parent.appendChild(button);
        return button;
      };
      const redraw = () => rehearsals.renderView(box, inEditor);
      items.slice().reverse().forEach(item => {
        const row = document.createElement('li');
        row.dataset.recording = item.id;
        const where = item.browser && item.file ? 'rehearse.recBoth' : item.file ? 'rehearse.recFile' : 'rehearse.recBrowser';
        const text = document.createElement('span');
        text.textContent = ui('rehearse.recLine', { when: rehearsals.whenText(item.at), length: formatMinutesSeconds(item.ms / 1000), size: this.sizeText(item.size) }) + ' · ' + ui(where) + (item.partial ? ' · ' + ui('rehearse.recPartial') : '');
        row.appendChild(text);
        addButton(row, 'rehearse.recPlay', () => this.playAt(item, 0, ui('rehearse.playing', { when: rehearsals.whenText(item.at), slide: ui('rehearse.recTitle'), time: '0:00' }), inEditor));
        if (item.browser) addButton(row, 'rehearse.recDelete', async () => {
          if (!askToConfirm(ui('rehearse.recConfirm'))) return;
          this.release(item.id);
          await this.forget(item.id);
          redraw();
        });
        if (inEditor && editorIsOpen()) {
          if (item.file) addButton(row, 'rehearse.recUnkeep', () => this.unkeep(item, redraw));
          else addButton(row, 'rehearse.recKeep', () => this.keep(item, redraw), 'rehearse.recKeepTooltip');
        }
        list.appendChild(row);
      });
      const stored = items.filter(item => item.browser);
      const footer = document.createElement('p');
      footer.className = 'rehearsal-voice-note';
      footer.textContent = ui(stored.length === 1 ? 'rehearse.recTotalOne' : 'rehearse.recTotal', { count: stored.length, size: this.sizeText(stored.reduce((sum, item) => sum + item.size, 0)) });
      section.append(title, list, footer);
      if (stored.length) addButton(section, 'rehearse.recDeleteAll', async () => {
        if (!askToConfirm(ui('rehearse.recConfirmAll'))) return;
        stored.forEach(item => this.release(item.id));
        await this.ask('readwrite', store => store.clear());
        await this.ask('readwrite', store => store.clear(), 'chunks');
        redraw();
      });
      box.appendChild(section);
    },

    /* ---- In the file (the editor) ---- */
    /** The editor's: stores this browser's recording in the file like a narration (an asset, listed in data-rehearsal-audio on #deck): ONE undo step. */
    async keep(item, redraw) {
      if (!editorIsOpen()) return;
      const got = await this.ask('readonly', store => store.get(item.id));
      const record = got && got.value;
      if (!record || !record.blob) { showToast(ui('rehearse.recMissing')); return; }
      const dataUrl = editorNarration.normalized(await editorNarration.readAsDataUrl(record.blob));
      if (!dataUrl) { showToast(ui('rehearse.voiceNoRecorder')); return; }
      const free = await editor.whenModelFree();
      if (!free) { showToast(ui('editor.narrationBusy')); return; }
      editor.nextLabel = ui('rehearse.recHistoryKeep');
      try {
        editor.edit(() => {
          const assets = editor.modelAssets(), holder = editor.model.getElementById('deck');
          const list = this.kept(true).filter(entry => entry.id !== item.id).map(entry => ({ id: entry.id, asset: entry.asset, at: entry.at, ms: entry.ms, size: entry.size, cues: entry.cues }));
          list.push({ id: item.id, asset: addAsset(assets, dataUrl, 'rehearsal-voice'), at: item.at, ms: item.ms, size: item.size, cues: item.cues });
          writeAssetsOf(editor.model, assets);
          holder.setAttribute('data-rehearsal-audio', JSON.stringify(list));
        });
      } finally { editor.nextLabel = null; }
      showToast(ui('rehearse.recKept'));
      redraw();
    },
    /** The editor's: takes a recording out of the file again (its sound leaves the file when saved): ONE undo step. */
    async unkeep(item, redraw) {
      if (!editorIsOpen()) return;
      const free = await editor.whenModelFree();
      if (!free) { showToast(ui('editor.narrationBusy')); return; }
      editor.nextLabel = ui('rehearse.recHistoryUnkeep');
      try {
        editor.edit(() => {
          const holder = editor.model.getElementById('deck'), assets = editor.modelAssets();
          const list = this.kept(true).filter(entry => entry.id !== item.id).map(entry => ({ id: entry.id, asset: entry.asset, at: entry.at, ms: entry.ms, size: entry.size, cues: entry.cues }));
          if (list.length) holder.setAttribute('data-rehearsal-audio', JSON.stringify(list)); else holder.removeAttribute('data-rehearsal-audio');
          if (item.asset && hasOwn(assets, item.asset) && !list.some(entry => entry.asset === item.asset)) { delete assets[item.asset]; writeAssetsOf(editor.model, assets); }
        });
      } finally { editor.nextLabel = null; }
      showToast(ui('rehearse.recUnkept'));
      redraw();
    },
    /** The file names the recordings kept in a document use (a copy that is saved keeps their sounds). */
    keptNamesOf(documentNode) {
      const holder = documentNode.getElementById ? documentNode.getElementById('deck') : documentNode.querySelector('#deck');
      const list = parseJsonOr(holder && holder.getAttribute('data-rehearsal-audio'), []);
      return (Array.isArray(list) ? list : []).map(item => item && item.asset).filter(name => typeof name === 'string');
    },
  };
  window.addEventListener('pagehide', () => { rehearsalAudio.leaving = true; try { rehearsals.onPresenterClose(); } finally { rehearsalAudio.leaving = false; } });   // (a run being recorded is kept when the page is left; its voice is what was stored so far, marked partial)

  /** "07:42" */
  function formatDuration(ms) {
    const totalSeconds = Math.floor(ms / 1000);
    return String(Math.floor(totalSeconds / 60)).padStart(2, '0') + ':' + String(totalSeconds % 60).padStart(2, '0');
  }

  /** Time of day in 24-hour notation, whatever the computer's locale: "14:05". */
  function formatClockTime(date) {
    return String(date.getHours()).padStart(2, '0') + ':' + String(date.getMinutes()).padStart(2, '0');
  }

  /** Next clicks left before the next slide. */
  function clicksLeft() {
    const scene = currentScene();
    const behaviour = behaviourOf(scene);
    if (behaviour.clicksLeft) return runSafely(slideLabel(scene, 'clicks'), () => behaviour.clicksLeft(scene), 1) + Math.max(0, stepsOf(scene) - state.step);
    return Math.max(0, stepsOf(scene) - state.step) + 1;
  }

  /* ---- Talk versions (data-routes on #deck): named routes through the talk, e.g. "10-minute version" ----
     data-routes='[{"id":"v-1k2","name":"10-minute version","slides":["title","numbers"],"order":false,"minutes":10}]': a route
     has a stable "id" (kept when it is renamed; the pickers, the messages between the windows and the editor use it) and a
     name to show; it names its slides (data-name); "order": true plays them in the listed order, else in the file's order;
     "minutes" is the length planned for it (optional). A file from before ids gets them from the names (the same ids on every
     load) and keeps them from the next Save. Settings, the presenter view or ?route=id (or the name) in the address pick the route that is
     presented: Next and Back, the counter, the chapter bar, the time plan, the presenter view's lists and the print
     follow it; the other slides stay reachable from the slide lists ("not in this version"). Backup slides stay backup
     slides. No route chosen: the full talk, exactly as without routes. Both windows present the same route ('route'). */
  const talkRoutes = {
    list: [],               // the routes in the file: [{ id, name, slides, order, minutes }]
    active: null,           // the route presented now, or null (the full talk)
    sequence: null,         // its slides as indexes in `scenes`, in the order presented (null: the full talk)
    positions: new Map(),   // index in scenes -> place in the sequence

    /** The routes written on a deck element (the page's, or the editor's model): checked, never throws. Each has an id: the
        one written, else made from its name (a file from before ids), never the same twice. */
    parse(element) {
      const data = parseJsonOr(element && element.getAttribute('data-routes'), []);
      if (!Array.isArray(data)) return [];
      const seen = new Set(), taken = new Set();
      const routes = data.map((route, source) => ({ route, source })).filter(({ route }) => route && typeof route.name === 'string' && route.name.trim() && Array.isArray(route.slides)).map(({ route, source }) => ({
        source,   // (its place in the written list: editorRoutes.writeIds finds its entry by it)
        written: typeof route.id === 'string' ? route.id.trim() : '',
        full: route.name.trim().toLowerCase(),   // (the whole name decides which versions are the same one, not its first 60 letters)
        name: route.name.trim().slice(0, 60), slides: route.slides.filter(name => typeof name === 'string'), order: route.order === true,
        minutes: Number.isFinite(route.minutes) && route.minutes > 0 ? Math.min(600, route.minutes) : 0,
      })).filter(route => !seen.has(route.full) && seen.add(route.full));
      routes.forEach(route => {   // (the ids written come first, so an id made for another version never takes one that is written)
        if (/^[\w-]{1,32}$/.test(route.written) && !taken.has(route.written.toLowerCase())) { route.id = route.written; taken.add(route.id.toLowerCase()); }
      });
      routes.forEach(route => {   // (made from the whole name: two long names with the same beginning get different codes)
        if (!route.id) { route.id = this.makeId(route.full, taken); taken.add(route.id.toLowerCase()); }
        delete route.written;
        delete route.full;
      });
      return routes;
    },
    /** An id for a route called `name`: "v-" and a short code of the name (the same name, the same id), made different from the `taken` ones. */
    makeId(name, taken) {
      let hash = 2166136261;
      for (const character of String(name).toLowerCase()) hash = Math.imul(hash ^ character.codePointAt(0), 16777619) >>> 0;
      let id = 'v-' + hash.toString(36);
      while (taken.has(id.toLowerCase())) id += 'x';
      return id;
    },
    /** The route with id `text`, else called `text` (any case), else whose name reads like it in an address ("10-minute-version")
        when only one does ("Team Update" and "Team-Update" are two routes), or null. */
    find(text, among) {
      const wanted = String(text || '').trim(), routes = among || this.list;
      if (!wanted) return null;
      const exact = routes.find(route => route.id === wanted) || routes.find(route => route.name.toLowerCase() === wanted.toLowerCase());
      if (exact) return exact;
      const slug = value => String(value).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');
      const like = routes.filter(route => slug(route.name) === slug(wanted));
      return slug(wanted) && like.length === 1 ? like[0] : null;
    },
    /** The indexes in `scenes` of a route's slides in the order presented (slides of the talk only, each once). */
    sequenceOf(route) {
      const byName = new Map(scenes.slice(0, mainSlideCount).map((scene, index) => [scene.dataset.name, index]).filter(([name, index]) => !isSkipped(scenes[index])));   // (a slide marked Skip is not played in a route either)
      const indexes = [];
      route.slides.forEach(name => { if (byName.has(name) && !indexes.includes(byName.get(name))) indexes.push(byName.get(name)); });
      return route.order ? indexes : indexes.sort((a, b) => a - b);
    },
    /** At start-up: the routes of the file, and the one named in the address (?route=name). */
    init() {
      const all = this.parse(deck);
      this.list = all.filter(route => this.sequenceOf(route).length);   // (a version with no slide to present is not offered)
      let wanted = '';
      try { wanted = new URLSearchParams(location.search).get('route') || ''; } catch (e) { /* no address */ }
      if (wanted && !this.find(wanted)) showToast(ui(this.find(wanted, all) ? 'route.empty' : 'route.unknown', { name: wanted }));
      this.use(this.find(wanted));
    },
    use(route) {
      const sequence = route ? this.sequenceOf(route) : [];
      this.active = route && sequence.length ? route : null;   // (a route without slides of the talk: the full talk)
      this.sequence = this.active ? sequence : null;
      this.positions = new Map((this.sequence || []).map((index, at) => [index, at]));
    },
    activeName() { return this.active ? this.active.name : ''; },
    /** The id of the route presented ('' : the full talk): what the windows tell each other and the address keeps. */
    activeId() { return this.active ? this.active.id : ''; },
    /** True for a slide of the talk that the chosen route leaves out. */
    isLeftOut(index) { return !!this.sequence && index >= 0 && index < mainSlideCount && !this.positions.has(index); },
    /** Presents route `name` ('' or unknown: the full talk) in both windows; what follows the order is drawn again. */
    choose(name, fromPeer) {
      this.use(this.find(name));
      if (!fromPeer) sendToPeer('route', { id: this.activeId(), name: this.activeName() });
      if (!fromPeer && !sync.isAudience) {   // the address keeps it, so a reload presents the same route
        try {
          const url = new URL(location.href);
          if (this.active) url.searchParams.set('route', this.active.id); else url.searchParams.delete('route');
          history.replaceState(null, '', url.href);
        } catch (e) { /* the address cannot be changed here */ }
      }
      this.refresh();
    },
    /** Everything that shows the order again: footers, counter, chapter bar, progress line, presenter view, settings. */
    refresh() {
      runSafely('footer', () => scenes.forEach((scene, index) => slideFooter.apply(scene, slideNumberText(index), deck)));
      this.paintBar();
      if (state.currentIndex >= 0) {
        slideCounter.textContent = slideCounterText(state.currentIndex);
        progressLine.show(currentScene());
        updateChapterBar();
      }
      slideJump.close(true);
      if (hasPresenterView()) presenterView.routeChanged();
      if (settingsPanel.isOpen()) settingsPanel.render();
      updatePresenterView();
    },
    /** The chapter bar: only the route's segments, in its order, numbered along it. */
    paintBar() {
      chapterBarButtons().forEach((button, index) => {
        button.classList.toggle('is-off-route', this.isLeftOut(index));
        button.style.order = this.sequence && this.positions.has(index) ? String(this.positions.get(index)) : '';
        button.querySelector('.chapter-tip b').textContent = this.isLeftOut(index) ? '' : slideNumberText(index);
      });
      updateChapterBarTitles();
    },
    /** The slides in the order the lists show them: the route's, then the ones it leaves out, then the backup slides. */
    listOrder() {
      const all = scenes.map((scene, index) => index);
      if (!this.sequence) return all;
      return this.sequence.concat(all.filter(index => this.isLeftOut(index)), all.slice(mainSlideCount));
    },
    /** Print and handout: the route's slides in its order, then the backup slides (the full talk: every slide). */
    printOrder() { return this.listOrder().filter(index => !this.isLeftOut(index)); },
    /** CSS order of a slide's row in a list kept in file order (the presenter view's chapter list): '' without route. */
    rowOrder(index) {
      if (!this.sequence) return '';
      if (index >= mainSlideCount) return String(200001 + index);
      return String(this.positions.has(index) ? this.positions.get(index) : 100001 + index);
    },
    /** Planned seconds of a route (all of the talk's slides when null) and how many slides it has. */
    summary(route) {
      const indexes = route ? this.sequenceOf(route) : scenes.slice(0, mainSlideCount).map((scene, index) => index).filter(index => !isSkipped(scenes[index]));
      return { slides: route ? indexes.length : mainSlideCount, seconds: indexes.reduce((sum, index) => sum + (timePlan.seconds[index] || 0), 0) };   // (the full talk counts the slides as the counter does: a skipped one too)
    },
    /** "10-minute version · 9 slides · 9:30 of 10:00" for the pickers. */
    label(route) {
      const { slides, seconds } = this.summary(route);
      const time = formatMinutesSeconds(seconds) + (route && route.minutes ? ' ' + ui('route.ofPlanned', { time: formatMinutesSeconds(route.minutes * 60) }) : '');
      return (route ? route.name : ui('route.fullTalk')) + ' · ' + ui(slides === 1 ? 'route.oneSlide' : 'route.slides', { count: slides }) + ' · ' + time;
    },
    /** Fills a route picker (Settings, presenter view): hidden while the file has no routes. */
    fillPicker(select, holder) {
      holder.hidden = !this.list.length;
      if (!this.list.length) return;
      if (select === document.activeElement) return;   // (never while it is being used)
      select.replaceChildren(new Option(this.label(null), ''), ...this.list.map(route => new Option(this.label(route), route.id)));
      select.value = this.activeId();
    },
  };
  /** A slide's place in the talk being presented: its index for the full talk; in a route its place there (a slide the
      route leaves out sits just after the route's slide before it in the file; backup slides come after the end). */
  function talkPosition(index) {
    const sequence = talkRoutes.sequence;
    if (!sequence || index < 0) return index;
    if (index >= mainSlideCount) return sequence.length + index - mainSlideCount;
    if (talkRoutes.positions.has(index)) return talkRoutes.positions.get(index);
    let before = -1;   // the route's slide that comes last in the file before it
    sequence.forEach((other, at) => { if (other < index && (before < 0 || other > sequence[before])) before = at; });
    return before + .5;
  }
  /** Of two slides, the one later in the talk being presented (the first when level). */
  function laterInTalk(first, second) { return talkPosition(second) > talkPosition(first) ? second : first; }
  /** How many slides the talk being presented has (backup slides not counted). */
  function talkLength() { return talkRoutes.sequence ? talkRoutes.sequence.length : mainSlideCount; }

  /* ---- Left out for this run (round 27B, timeRecovery): slides the presenter view skipped while presenting because the talk ran late.
     Never saved and never written anywhere: a reload, Reset or Put back brings them back. Everything that passes over a slide marked
     Skip passes over these too (isSkipped). */
  const runSkips = new Set();   // slide elements
  /** True for a slide marked Skip (data-skip) or left out for this run. */
  function isSkipped(scene) { return scene.hasAttribute('data-skip') || runSkips.has(scene); }
  /** Brings back every slide left out for this run (the timer was reset, or Put back); a talk version is worked out again. */
  function putBackRunSkips() {
    if (!runSkips.size) return;
    runSkips.clear();
    talkRoutes.use(talkRoutes.active);
    talkRoutes.refresh();   // (counter, chapter bar and footers show the whole talk again)
    sendRunSkips();
  }
  /** Presenter: tells the audience window which slides are left out for this run (its counter and order follow). */
  function sendRunSkips() { sendToPeer('runskips', { names: Array.from(runSkips).map(scene => scene.dataset.name) }); }
  /** Audience window: leaves out exactly the named slides for this run (the presenter's set); nothing happens when it is the same. */
  function applyRunSkips(names) {
    const wanted = new Set((Array.isArray(names) ? names : []).map(String));
    const same = wanted.size === runSkips.size && Array.from(runSkips).every(scene => wanted.has(scene.dataset.name));
    if (same) return;
    runSkips.clear();
    scenes.slice(0, mainSlideCount).forEach(scene => { if (wanted.has(scene.dataset.name)) runSkips.add(scene); });
    talkRoutes.use(talkRoutes.active);
    talkRoutes.refresh();
  }
  /** The slide Next goes to after slide `index`, or -1 at the end of the talk or of the backup slides.
      A slide of the talk with data-skip (Skip this slide, editor) is passed over; it can still be opened (Slides drawer, chapter list). */
  function nextSlideIndex(index) {
    if (talkRoutes.sequence && index < mainSlideCount) {   // a route: its next slide (from one it leaves out: the next after where it sits)
      const at = index < 0 ? -1 : Math.floor(talkPosition(index));
      return at + 1 < talkRoutes.sequence.length ? talkRoutes.sequence[at + 1] : -1;
    }
    if (index === mainSlideCount - 1 || index >= scenes.length - 1) return -1;
    if (index >= mainSlideCount) return index + 1;   // the backup slides: one after another
    for (let next = index + 1; next < mainSlideCount; next++) if (!isSkipped(scenes[next])) return next;
    return -1;   // (only skipped slides after it: this is the end)
  }
  /** The first and the last slide of the talk that is not skipped (Home, End, a start again; 0 / the last when all are). */
  function firstSlideOfTalk() { return Math.max(0, nextSlideIndex(-1)); }
  function lastSlideOfTalk() { const last = previousSlideIndex(mainSlideCount); return last < 0 ? mainSlideCount - 1 : last; }
  /** The slide Back goes to before slide `index` of the talk (skipped ones passed over), or -1 at its start. */
  function previousSlideIndex(index) {
    if (talkRoutes.sequence) {   // a route: its slide before (from one it leaves out: the route's slide it follows)
      const sequence = talkRoutes.sequence, position = index >= mainSlideCount ? sequence.length : talkPosition(index);
      const at = Number.isInteger(position) ? position - 1 : Math.floor(position);
      return at >= 0 ? sequence[at] : -1;
    }
    for (let previous = Math.min(index, mainSlideCount) - 1; previous >= 0; previous--) if (!isSkipped(scenes[previous])) return previous;
    return -1;
  }

  /* ---- Speakers (round 27B): who presents which chapter ----
     A chapter is the slides in a row with the same data-title. It goes to a speaker with data-speaker="Anna" on its FIRST slide
     (the editor's Slide tab › Speaker writes it there). A chapter without one stays with the speaker before it, so one name
     covers everything up to the next name; chapters before the first name have no speaker. (A name on a later slide of a chapter
     also starts a new speaker there: the way to hand over inside a chapter by hand.) Backup slides have none.
     The presenter view shows who speaks and who is next (speakerPanel), the cue sheet and the rehearsal report list them. */
  const speakers = {
    cached: null,   // the speaker of each slide of the talk, by index in `scenes` (the slides do not change while the page runs)

    /** A speaker name as kept: spaces tidied, at most 60 letters. */
    clean(text) { return String(text || '').replace(/\s+/g, ' ').trim().slice(0, 60); },
    /** The speaker of each slide in `list` (slide elements of the talk in file order, as an array): an array of names ('' none). */
    namesOf(list) {
      let current = '';
      return list.map(scene => {
        const own = this.clean(scene.getAttribute('data-speaker'));
        if (own) current = own;
        return current;
      });
    },
    /** The speaker of slide `index` ('' none, and for every backup slide). */
    of(index) {
      if (!this.cached) this.cached = this.namesOf(scenes.slice(0, mainSlideCount));
      return index >= 0 && index < this.cached.length ? this.cached[index] : '';
    },
    /** True when the file gives any chapter to a speaker. */
    any() { return scenes.slice(0, mainSlideCount).some(scene => this.clean(scene.getAttribute('data-speaker'))); },
    /** The slides of the speaker's turn that slide `index` belongs to, in the talk being presented: the slides around it with the same speaker. */
    turnOf(index) {
      const name = this.of(index), indexes = [index];
      for (let at = previousSlideIndex(index), guard = 0; at >= 0 && guard < scenes.length && this.of(at) === name; at = previousSlideIndex(at), guard++) indexes.unshift(at);
      for (let at = nextSlideIndex(index), guard = 0; at >= 0 && guard < scenes.length && this.of(at) === name; at = nextSlideIndex(at), guard++) indexes.push(at);
      return indexes;
    },
    /** The next handoff after slide `index`: { name, index (its first slide), away (slides from here, 1 = the next slide) }, or null. */
    handoffAfter(index) {
      const name = this.of(index);
      for (let at = nextSlideIndex(index), away = 1; at >= 0 && away <= scenes.length; at = nextSlideIndex(at), away++) {
        if (this.of(at) !== name && this.of(at)) return { name: this.of(at), index: at, away };
      }
      return null;
    },
    /** The planned seconds of these slides. */
    planSeconds(indexes) { return indexes.reduce((sum, at) => sum + (timePlan.seconds[at] || 0), 0); },
    /** The milliseconds spent on these slides in this run (the presenter's timer). */
    usedMs(indexes) { return indexes.reduce((sum, at) => sum + paceTracker.spentOn(at), 0); },
    /** A speaker's first line of notes on slide `index` ('' none): the first paragraph of its speaker notes as plain text, cut short. */
    openingLine(index) {
      const holder = document.createElement('div');
      holder.innerHTML = notesOf(scenes[index]);
      const first = Array.from(holder.querySelectorAll('p, li')).map(line => line.textContent.replace(/\s+/g, ' ').trim()).find(Boolean) || holder.textContent.replace(/\s+/g, ' ').trim();
      return first.length > CONFIG.speakers.openingLetters ? first.slice(0, CONFIG.speakers.openingLetters - 1).trimEnd() + '…' : first;
    },
    /** Per speaker, in the order they first speak: [{ name, seconds }] of the planned time of the slides given (slide elements of the talk in file order; a skipped one has no time).
        `secondsOf(scene)`: the seconds of a slide (default: its data-estimate). */
    planOf(list, secondsOf) {
      const names = this.namesOf(list), totals = new Map();
      list.forEach((scene, at) => {
        if (!names[at] || scene.hasAttribute('data-skip')) return;
        totals.set(names[at], (totals.get(names[at]) || 0) + (secondsOf ? secondsOf(scene) : parseInt(scene.getAttribute('data-estimate'), 10) || 0));
      });
      return Array.from(totals, ([name, seconds]) => ({ name, seconds }));
    },
  };

  /* ---- Production cues (round 34B): private cues for the person who runs sound, lights or a demo ----
     A slide may carry data-cues, one cue a line (the editor's Slide tab › Production cues writes it):
       Sound: intro music | at click 2 | stand by 1 slide before
     The first part is "Kind: text" (the kind, such as Sound, Lights or Demo, is what stands before the first colon; a line
     without a colon is a cue of kind Cue). Then, in any order: "at start" (default), "at click N" or "at end" says when it goes;
     "stand by N slides before" or "stand by N clicks before" says when the operator is warned (default: 1 click before;
     "no stand by" = no warning). A cue of kind Lower third (or Overlay) is not for the operator: it shows a lower third in the
     broadcast overlay window; its text is "Name / Role", or empty for the chapter's speaker. The operator window and the presenter
     view's light (js 12c operatorDesk) and the overlay (js 12c broadcastOverlay) use these; the cue sheets list them.
     Private like the speaker notes: copies for the audience, review, narrated play and the show pack's audience copy do not carry
     data-cues. data-speaker-roles on #deck ({"Anna": "Head of product"}) gives the speakers' roles to the overlay. This only reads. */
  const productionCues = {
    LOWER_THIRD: /^(lower[ -]?third|overlay)$/i,
    /** The cues of a text, one a line: { raw, kind, text, click ('start', a number or 'end'), standN, standUnit ('click' or 'slide'), overlay (a lower third), problems: [{ key, part }] }. */
    parse(text) {
      return String(text || '').split(/\r?\n/).map(line => line.trim()).filter(Boolean).map(raw => {
        const parts = raw.split('|').map(part => part.trim());
        if (!parts[0]) return null;   // (a line with nothing before its first bar, such as "|||", is no cue)
        const cue = { raw, kind: 'Cue', text: '', click: 'start', standN: 1, standUnit: 'click', overlay: false, problems: [] };
        const first = /^([^:]{1,24}):\s*(.*)$/.exec(parts[0]);
        if (first && /\p{L}/u.test(first[1]) && !first[1].includes('//') && !first[2].startsWith('//')) { cue.kind = first[1].trim() || 'Cue'; cue.text = first[2].trim(); } else cue.text = parts[0];
        cue.overlay = this.LOWER_THIRD.test(cue.kind);
        if (!cue.text && !cue.overlay) cue.problems.push({ key: 'cues.problemNoText', part: '' });
        parts.slice(1).forEach(part => {
          let match;
          if (/^at\s+start$/i.test(part)) cue.click = 'start';
          else if (/^at\s+end$/i.test(part)) cue.click = 'end';
          else if ((match = /^at\s+click\s+(\d{1,3})$/i.exec(part))) cue.click = Number(match[1]);
          else if (/^no\s+stand[ -]?by$/i.test(part)) cue.standN = 0;
          else if ((match = /^stand[ -]?by\s+(\d{1,2})\s+(slide|click|step)s?(?:\s+before)?$/i.exec(part))) { cue.standN = Number(match[1]); cue.standUnit = match[2].toLowerCase() === 'slide' ? 'slide' : 'click'; }
          else if (part) cue.problems.push({ key: 'cues.problemUnknown', part });
        });
        return cue;
      }).filter(Boolean);
    },
    /** The cues of a slide element (a slide of the page or of the editor's file). */
    of(scene) { return scene && scene.hasAttribute('data-cues') ? this.parse(scene.getAttribute('data-cues')) : []; },
    /** True when a slide of the page has cues. */
    any() { return scenes.some(scene => scene.hasAttribute('data-cues')); },
    /** The cue as words: "Sound: intro music". */
    label(cue) { return cue.kind + (cue.text ? ': ' + cue.text : ''); },
    /** When it goes and when the operator stands by, in words: "at click 2 · stand by 1 slide before". */
    timing(cue) {
      const when = cue.click === 'start' ? ui('cues.timeStart') : cue.click === 'end' ? ui('cues.timeEnd') : ui('cues.timeClick', { n: cue.click });
      let stand = ui('cues.standNone');
      if (cue.standN > 0) stand = ui(cue.standUnit === 'slide' ? (cue.standN === 1 ? 'cues.standOneSlide' : 'cues.standSlides') : (cue.standN === 1 ? 'cues.standOneClick' : 'cues.standClicks'), { n: cue.standN });
      return when + ' · ' + stand;
    },
    /** A slide's cues as an HTML list for the cue sheets ('' without cues). */
    sheetHtml(cues) {
      return cues.length ? '<ul class="cue-cues">' + cues.map(cue => '<li><b>' + escapeHtml(this.label(cue)) + '</b> <span>' + escapeHtml(this.timing(cue)) + '</span></li>').join('') + '</ul>' : '';
    },
    /** The role of a speaker ('' none), from data-speaker-roles on #deck. */
    roleOf(name) {
      const roles = parseJsonOr(deck.getAttribute('data-speaker-roles'), null);
      return roles && typeof roles === 'object' && hasOwn(roles, name) && typeof roles[name] === 'string' ? roles[name] : '';
    },
  };

  /** The table of a cue sheet, the printout and the show pack alike. rows: [{ number, title, speaker, clicks: [words], cues (production cues), notes (HTML), seconds, by (words) }];
      `thumbs` adds an empty picture cell to each row (the printout fills it). */
  function cueTableHtml(rows, thumbs) {
    const withSpeakers = rows.some(row => row.speaker);   // (a column only when a chapter has a speaker)
    const none = key => '<span class="cue-none">' + escapeHtml(ui(key)) + '</span>';
    const columns = [['cue-number', '#'], thumbs ? ['cue-thumb-cell', ''] : null, ['cue-title', ui('cuesheet.slide')], withSpeakers ? ['cue-speaker', ui('cuesheet.speaker')] : null, ['cue-clicks', ui('cuesheet.clicks')], ['cue-notes', ui('cuesheet.notes')], ['cue-time', ui('cuesheet.time')]].filter(Boolean);
    const body = rows.map(row => {
      const clicks = row.clicks.length ? '<ol>' + row.clicks.map((cue, at) => '<li><b>' + (at + 1) + '</b> ' + escapeHtml(cue) + '</li>').join('') + '</ol>' : none('cuesheet.noClicks');
      return '<tr><td class="cue-number">' + escapeHtml(row.number) + '</td>' + (thumbs ? '<td class="cue-thumb-cell"></td>' : '') + '<td class="cue-title">' + escapeHtml(row.title) + '</td>' +
        (withSpeakers ? '<td class="cue-speaker">' + escapeHtml(row.speaker) + '</td>' : '') + '<td class="cue-clicks">' + clicks + productionCues.sheetHtml(row.cues) + '</td>' +
        '<td class="cue-notes">' + (row.notes || none('print.noNotes')) + '</td>' +
        '<td class="cue-time"><b>' + formatMinutesSeconds(row.seconds) + '</b><span>' + escapeHtml(ui('cuesheet.by', { time: row.by })) + '</span></td></tr>';
    }).join('');
    return '<table class="cue-table"><colgroup>' + columns.map(([name]) => '<col class="' + name + '-col">').join('') + '</colgroup><thead><tr>' +
      columns.map(([name, label]) => '<th class="' + name + '">' + escapeHtml(label) + '</th>').join('') + '</tr></thead><tbody>' + body + '</tbody></table>';
  }

  /** "5" for slide 5, "B2" for the second backup slide. */
  function slideNumberText(index) {
    if (talkRoutes.sequence && !isBackupSlide(index)) return talkRoutes.positions.has(index) ? String(talkRoutes.positions.get(index) + 1) : ui('route.leftOutNumber');   // (numbered along the route)
    return isBackupSlide(index) ? ui('slides.backupNumber', { number: index - mainSlideCount + 1 }) : String(index + 1);
  }

  /** A still, inert copy of slide `index` (next-slide preview, handout and PDF) at click `step` (none: its end state). Put it inside a .still-slide box. */
  function makeStillCopy(index, step) {
    const copy = scenes[index].cloneNode(true);
    copy.querySelectorAll('[id]').forEach(element => element.removeAttribute('id'));   // ids must stay unique
    copy.querySelectorAll('.speaker-notes').forEach(element => element.remove());
    copy.querySelectorAll('.is-text-target').forEach(element => element.classList.remove('is-text-target'));   // the Texts drawer's outline
    copy.classList.remove('is-leaving', 'is-playing', 'is-finished', 'is-fast-forward', 'is-returning');
    copy.classList.add('is-active');
    copy.inert = true;
    copy.setAttribute('aria-hidden', 'true');
    const behaviour = behaviourOf(scenes[index]);
    if (behaviour.preparePreview) runSafely(slideLabel(scenes[index], 'preview'), () => behaviour.preparePreview(copy));
    runSafely('still copy', () => slideComponents.prepareStill(copy, step));   // (the cue state of that click: click items, numbers, dimming, effects)
    return copy;
  }

  /* ---- Cue parity (round 35A): what the checking tool cue_parity.mjs reads; nothing here changes the page ----
     window.__deckCue.live() describes the slide on screen, window.__deckCue.still(name, step) a still copy of a slide as
     thumbnails, print and the preview make it (the picture export: window.__deckCuePicture, editor open). */
  /** A box out of sight, 1600 x 900, in which a copy is laid out (the picture export, the cue check). */
  function offscreenBox() {
    const host = document.createElement('div');
    host.setAttribute('aria-hidden', 'true');
    host.style.cssText = 'position:fixed;left:-20000px;top:0;width:1600px;height:900px;overflow:hidden;pointer-events:none';
    document.body.appendChild(host);
    return host;
  }
  const cueParity = {
    /** The cue state of a slide (live, or a still copy laid out on the page) as plain data: click items, effects, focus, readable words. */
    snapshot(scene) {
      const shown = element => { for (let node = element; node && node !== scene; node = node.parentElement) { const style = getComputedStyle(node); if (style.display === 'none' || style.visibility === 'hidden' || parseFloat(style.opacity) < 0.15) return false; } return true; };
      const classesOf = element => Array.from(element.classList).filter(name => !/^(fx-(live|first|still|paused|frozen|instant|open)|[a-z]+-instant|is-.*)$/.test(name)).sort().join('.');   // (the run-state marks of an effect are not compared)
      const mark = (element, name) => element.classList.contains(name) ? name : '-';
      const words = [], walker = document.createTreeWalker(scene, NodeFilter.SHOW_TEXT), fxSelector = effects.map(effect => effect.selector).join(', ');
      while (walker.nextNode()) {   // (an effect draws its own words: they are in its parts)
        const parent = walker.currentNode.parentElement;
        if (parent && !parent.closest('script, style, template, .speaker-notes, ' + fxSelector) && shown(parent)) words.push(walker.currentNode.data.trim());
      }
      return {
        steps: stepsOf(scene), focus: scene.classList.contains('has-focus'), text: words.join(' ').replace(/\s+/g, ' ').trim(),
        items: Array.from(scene.querySelectorAll('[data-reveal-step]')).map(element => [element.tagName.toLowerCase(), element.getAttribute('data-reveal-step'), mark(element, 'is-revealed'), mark(element, 'is-dimmed'), shown(element) ? 'shown' : 'hidden'].join(' ')),
        fx: effectsIn(scene).map(([effect, element]) => effect.name + ' ' + classesOf(element)),   // (the click items an effect makes are in `items`)
      };
    },
    live() {
      const scene = currentScene();
      return scene ? Object.assign({ name: scene.dataset.name, step: state.step }, this.snapshot(scene)) : null;
    },
    /** A still copy of slide `name` at click `step`, laid out in a deck with a still stage like the picture export's, described. */
    still(name, step) {
      const index = scenes.findIndex(scene => scene.dataset.name === name), host = offscreenBox();
      host.innerHTML = '<div class="deck" style="width:1600px;height:900px"><div class="stage no-transitions still-slide" style="left:0;top:0;transform:none"></div></div>';
      try { const copy = makeStillCopy(index, step); host.querySelector('.stage').appendChild(copy); return this.snapshot(copy); } finally { host.remove(); }
    },
  };
  window.__deckCue = cueParity;

  /** The notes of a slide as HTML ('' when it has none). */
  function notesOf(scene) {
    const notes = scene.querySelector('.speaker-notes');
    return notes ? notes.innerHTML.trim() : '';
  }
  /* ---- Print: every slide as a still copy in its end state, optionally with its notes ----
     The browser's print window can also save as PDF ("Save as PDF" as the printer). */
  function printSlides(withNotes) {
    if (window.top !== window) {   // inside a web page (e.g. the published artifact) printing is usually blocked
      showToast(ui('toast.printNeedsFile'));
      return;
    }
    document.querySelectorAll('.print-pages, .print-page-size').forEach(old => old.remove());   // left over from an earlier print
    const widthMm = withNotes ? CONFIG.print.portraitWidthMm : CONFIG.print.landscapeWidthMm;
    const pixelsPerMm = 96 / 25.4;
    const pages = document.createElement('div');
    pages.className = 'print-pages';
    pages.style.setProperty('--print-width', widthMm + 'mm');
    pages.style.setProperty('--print-scale', widthMm * pixelsPerMm / CONFIG.stage.width);
    const logo = stage.querySelector('.logo');
    talkRoutes.printOrder().forEach(index => {   // (a route: its slides in its order, then the backup slides)
      const scene = scenes[index];
      const page = document.createElement('section');
      page.className = 'print-page';
      if (withNotes) page.innerHTML = '<p class="print-heading"><b>' + escapeHtml(slideNumberText(index)) + '</b>' + escapeHtml(titleOf(scene)) + '</p>';
      const slide = document.createElement('div');
      slide.className = 'print-slide still-slide';
      const printStage = document.createElement('div');
      printStage.className = 'print-stage';
      printStage.dataset.slide = scene.dataset.name;   // the logo is large on the first and last slide
      if (logo) printStage.appendChild(logo.cloneNode(true));
      const copy = makeStillCopy(index);
      if (scene.hasAttribute('data-end-state')) copy.classList.add('is-finished');
      printStage.appendChild(copy);
      slide.appendChild(printStage);
      page.appendChild(slide);
      if (withNotes) {
        const notes = document.createElement('div');
        notes.className = 'print-notes';
        notes.innerHTML = notesOf(scene) || '<p class="notes-empty">' + escapeHtml(ui('print.noNotes')) + '</p>';
        page.appendChild(notes);
      }
      pages.appendChild(page);
    });
    const pageStyle = document.createElement('style');
    pageStyle.className = 'print-page-size';
    pageStyle.textContent = '@page { size: A4 ' + (withNotes ? 'portrait' : 'landscape') + '; margin: 10mm; }';
    document.head.appendChild(pageStyle);
    document.body.appendChild(pages);
    root.classList.add('is-printing');
    const cleanUp = () => { pages.remove(); pageStyle.remove(); root.classList.remove('is-printing'); };
    window.addEventListener('afterprint', cleanUp, { once: true });   // the print window was closed
    settingsPanel.close();
    setTimeout(() => {   // a moment for the copies to lay out
      try {
        window.print();
      } catch (e) {
        cleanUp();
        showToast(ui('toast.printNotAllowed'));
      }
    }, 150);
  }

  /* ---- The presenter view (sections 10b-12, between the PRESENTER-ONLY marks): the rest of the file calls it through
     these, so a copy without it ("Export without presenter view") works, just without it ---- */
  function updatePresenterView() { readingView.update(); if (hasPresenterView()) presenterView.update(); }   // (the reading view follows the slide and click too, round 34A)
  function openPresenterView() { if (hasPresenterView()) presenterView.open(); }
  function closePresenterView() { if (hasPresenterView()) presenterView.close(); }
  /** Esc closes the presenter toolbar's More list first: true when it was open. */
  function closePresenterMore() { return hasPresenterView() ? presenterView.closeMore() : false; }
  /** Arrow keys on the presenter toolbar's More button or list move between its items: true when a key was theirs. */
  function presenterMoreKey(event) { return hasPresenterView() ? presenterView.moreKey(event) : false; }
  function applyPresenterTexts() { if (hasPresenterView()) presenterView.applyTexts(); }
  function updateChapterListTitles() { if (hasPresenterView()) presenterView.updateChapterTitles(); }
  function scalePreview() { if (hasPresenterView()) presenterView.scalePreview(); }
  /** The private Q&A search and preview (Ctrl+F or /) take their keys first: true when a key was theirs. */
  function presenterSearchKey(event) { return hasPresenterView() ? presenterView.searchKey(event) : false; }
  /** The audience hold screen and the presenter's event log (round 23A) live in the presenter view; these are the ways the rest of the file reaches them. */
  function holdAudience() { if (hasPresenterView()) audienceHold.toggle(); }
  function applyAudienceHold(payload, afterSlide) { if (hasPresenterView() && !['confidence', 'prompter', 'operator', 'overlay', 'reading'].includes(sync.view)) audienceHold.apply(payload, afterSlide); }   // (the confidence monitor never goes on hold: it keeps the presenter's slide and says that the audience is held)
  /** True in the audience window while the hold screen is up (it takes no keys and sends nothing about its own slide). */
  function audienceIsHeld() { return sync.isAudience && hasPresenterView() && audienceHold.on; }
  function holdForSnapshot() { return hasPresenterView() ? audienceHold.payload() : null; }
  /** The hold (on, message) the presenting window keeps across a reload, or null when the audience is not held. */
  function heldForResume() { return hasPresenterView() && audienceHold.on ? audienceHold.payload() : null; }
  /** A reloaded presenting window: the audience is still held (its window finds the hold in the snapshot). */
  function restoreAudienceHold(hold) { if (hasPresenterView()) audienceHold.restore(hold); }
  function keepHeldAudienceQuiet() { if (audienceIsHeld()) audienceHold.silence(); }
  /** The hold message field and the log's file type keep the keyboard while they have it: true when the key was theirs. */
  function presenterFieldKey(event) { return hasPresenterView() ? audienceHold.fieldKey(event) : false; }
  /** The Tech check (round 27B, Settings and the editor's File menu): its window, its keys, and the cue and confirmation between the windows. */
  function openTechCheck() { if (hasPresenterView()) presenterView.openTechCheck(); }
  function techCheckIsOpen() { return hasPresenterView() && presenterView.techCheckIsOpen(); }
  /** While the Tech check is open it takes the keys: true when the key was handled. */
  function techCheckKey(event) { if (techCheckIsOpen()) { presenterView.techCheckKey(event); return true; } return false; }
  function answerTechCheck(payload) { if (hasPresenterView()) presenterView.techCheckCue(payload); }
  function receiveTechCheckAck(payload) { if (hasPresenterView()) presenterView.techCheckAck(payload); }
  /** Extra windows (round 28A, section 12c): the presenter's copies go to every extra window, their messages are theirs, the translation in a side-by-side window follows its window. */
  function sendToExtraWindows(message) { if (hasPresenterView()) extraWindows.send(message); }
  function extraWindowMessage(event, message) { return hasPresenterView() && extraWindows.onMessage(event, message); }
  function relayToFrames(message) { if (hasPresenterView()) splitHost.relay(message); }
  /** A side-by-side window asks the translation inside it "are you there?" and reports its last answer (round 31B); null elsewhere. */
  function pingFrames() { if (hasPresenterView() && sync.view === 'split') splitHost.pingFrames(); }
  function frameAnswer() { return hasPresenterView() && sync.view === 'split' ? splitHost.answerOfFrame() : null; }
  function receiveConfidence(payload) { if (hasPresenterView()) (sync.view === 'prompter' ? prompter : confidenceMonitor).receive(payload); }
  /** The teleprompter (round 32B): the presenter's command, this window's pause for the answer to a ping, and its keys (true when one was used). */
  function receivePrompterCommand(payload) { if (hasPresenterView()) prompter.command(payload); }
  function prompterAnswer() { return hasPresenterView() && sync.view === 'prompter' ? prompter.answer() : null; }
  function prompterKey(event) { return hasPresenterView() && prompter.onKey(event); }
  /** Production cues (round 34B): the operator window's state, the overlay's lower third and caption, their keys, and the windows' commands. */
  function receiveCues(payload) { if (hasPresenterView()) operatorDesk.receive(payload); }
  function receiveOverlay(payload) { if (hasPresenterView()) broadcastOverlay.receive(payload); }
  function showOverlayCaption(text) { if (hasPresenterView()) broadcastOverlay.caption(text); }
  function operatorKey(event) { return hasPresenterView() && operatorDesk.onKey(event); }
  function overlayKey(event) { return hasPresenterView() && broadcastOverlay.onKey(event); }
  function openOperatorWindow() { if (hasPresenterView()) presenterView.openOperator(); }
  function openOverlayWindow() { if (hasPresenterView()) presenterView.openOverlay(); }
  function setUpExtraWindow() { if (hasPresenterView()) extraWindows.setUp(); }
  /** The reading view (round 34A): opened as an extra window of a copy that has the presenter view (true), else by readingView itself. */
  function openExtraReading() { return hasPresenterView() ? extraWindows.openReading() : null; }
  /** One line for the presenter view's event log (kind: slide, hold, blank, timer, captions, view, skip, techcheck). */
  function logPresenterEvent(kind, detail) { if (hasPresenterView()) presenterLog.add(kind, detail); }
