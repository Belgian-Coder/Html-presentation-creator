//@ Section 10: rehearsals (kept runs): recording, the report view, average times as the plan.
//@ uses: storage, CONFIG, sync, presenter, editorIsOpen, boothMode, currentScene, state, presenterTimer, rehearsalAudio, slideHeadingOf, slideNumberText, scenes, mainSlideCount, timePlan, addNode, rehearsalCoach, showToast, talkLength, talkRoutes, versionBarParts, titleOf, updatePresenterView (from 03-helpers, 01-config, 05-sync, 10-timer, 16-booth-captions, 02-state, 10-timer-rehearsal-audio, 10-rehearsal-coach, 03c-interface, 10-talk-routes, 10-stills-print)
//@ where: shared
  /* ---- Rehearsals: runs in the presenter view, kept with the time per slide and per click ----
     Recorded only in the presenter view (never in the audience window, in booth mode or behind the editor): while
     Rehearse is on, or on every run once you said yes to "Keep a record of each run?" (asked once; Settings ›
     Rehearsals changes it). The time is the presenter timer's, so a pause does not count. The last 5 runs per deck stay
     in this browser (localStorage, by slide name). A Next pressed in the first half of the animation a click started
     (not the slide's own entrance) is noted on that click: "you moved on before it finished"; the view shows one line per slide. Settings › Rehearsals and the editor's Rehearsals… show
     the runs next to the plan; "Use my average times as the plan" writes data-estimate in the editor (one undo step;
     Settings has it under Plan from). The navigation (section 8) calls beforeNext and follow. */
  const rehearsals = {
    keep: 5,
    minimumMs: 5000,      // a shorter run is not kept
    minimumSlideMs: 500,  // a shorter time on a slide is not kept or measured
    passMs: 3000,         // a shorter visit of a slide was passing through it: not part of a proposed plan
    run: null,            // the run being recorded: { at, kind, slides: { name: { ms, steps: [ms per click], early: [clicks], visits: [ms per visit], bridges: [{ left, ms }] (a → bridge left before it was due) } } }
    rehearsing: false,    // Rehearse is on (presenter view)
    pickedAt: 0,          // the run shown in the view (its start time); 0: the newest
    comparedAt: undefined,   // the run it is compared with (0: none; undefined: the run before it)
    endKept: null,        // the rehearsal that ended at the closing grid (the talk's summary says it was kept and offers its report and plan)
    closing: null,        // set by Esc while the view closes: { toast } is the message on screen, for the voice result to join
    leftWith: null,       // the rehearsal running as the page was left: { run, click, visitMs } for talkResume
    startNote: null,      // the last message of this rehearsal's start: { text, action, at } (note)
    place: null,          // what is being timed now: { name, step, click, sinceMs, visitMs (this visit of the slide so far), atNow (when the click came, performance.now) }

    /** The kept runs, oldest first: the last `keep` of those stored. */
    saved() { return this.stored().slice(-this.keep); },
    /** The runs as stored: one more than `keep` after the page was left with a run going (round 319: a reload takes that run back, and the oldest must still be there). */
    stored() {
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
      this.run = { at: Date.now(), kind, slides: {}, route: talkRoutes.activeId() };
      this.endKept = null;   // (a new run: the last closing grid's kept line goes)
      this.place = { name: currentScene().dataset.name, step: state.step, click: state.step, sinceMs: presenterTimer.elapsedMs(), visitMs: 0, atNow: performance.now() };
      this.startNote = null;
      if (kind === 'rehearsal') { rehearsalAudio.begin(this.place); rehearsalCoach.begin(); }   // (the voice and the coach too, when they were asked for: rounds 33B, 177)
      transcriptKeeper.talkStarted();   // (Keep a transcript: the captions listen during the run)
    },
    /** A message of the rehearsal's start (the voice's, the coach's): said within a few seconds of the other, they show as ONE message, keeping the coach's Download button. */
    note(text, action) {
      const last = this.startNote, now = Date.now();
      const joined = last && now - last.at < CONFIG.toastActionMs ? { text: last.text + ' ' + text, action: action || last.action } : { text, action };
      this.startNote = { ...joined, at: now };
      showToast(joined.text, null, joined.action || null);
      const toast = presenter.panel ? deck.querySelector(':scope > .toast:last-of-type') : null;
      if (toast) toast.classList.add('is-off-slide');   // (round 303: in the presenter view it stands in the notes' foot, never over the live slide)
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
    /** Round 247, the bridge coach: the slide being left has a written bridge (→) that was not due yet (clicks left, or more than CONFIG.presenter.bridgeDueMs of its planned time to go): noted on the slide as { left, ms } (clicks left, how early), for the report. In this browser only, like the run. */
    noteBridge() {
      const index = scenes.findIndex(scene => scene.dataset.name === this.place.name), scene = scenes[index];
      if (!scene || !bridgeSentence(notesLinesOf(scene.querySelector('.speaker-notes')))) return;
      const early = bridgeLeftEarly({ steps: stepsOf(scene), step: this.place.step, plannedMs: timePlan.durationMs(index), spentMs: paceTracker.spentOn(index) });
      if (!early) return;
      const slide = this.slideOf(this.place.name);
      (slide.bridges = slide.bridges || []).push(early);
    },
    /** After any move (another slide or another click): the time so far goes to what was shown before. */
    follow() {
      if (!this.run || !this.place) return;
      if (!this.allowed()) { this.stop(false); return; }
      const scene = currentScene();
      if (!scene || (scene.dataset.name === this.place.name && state.step === this.place.step)) return;
      this.book();
      if (scene.dataset.name !== this.place.name) { this.noteBridge(); this.endVisit(); rehearsalCoach.moved(); }   // (another slide: that visit is over; another click is part of the same one)
      this.place.name = scene.dataset.name;
      this.place.step = this.place.click = state.step;
      this.place.atNow = performance.now();
      rehearsalAudio.mark(this.place.name, this.place.click);
    },
    /** Ends the run being recorded and keeps it (the last 5) when it is long enough; keep false drops it. The kept run, or null. */
    stop(keep) {
      if (!this.run) return null;
      if (keep !== false) { this.book(); this.endVisit(); }
      const run = this.run, coached = rehearsalCoach.end(keep !== false);   // (what the coach heard per slide, or null)
      this.run = null;
      this.place = null;
      if (keep === false) { rehearsalAudio.end(false); this.rehearsing = false; this.renderButton(); return null; }
      const slides = {};
      Object.keys(run.slides).forEach(name => {
        const slide = run.slides[name];
        if (slide.ms >= this.minimumSlideMs || slide.early.length) slides[name] = { ms: Math.round(slide.ms), steps: slide.steps.map(Math.round), early: slide.early.slice(), visits: (slide.visits || []).filter(ms => ms >= this.minimumSlideMs).map(Math.round), ...(slide.bridges ? { bridges: slide.bridges.slice(0, 5) } : {}) };   // (round 247: the bridges left early, for the bridge coach)
      });
      const totalMs = Object.keys(slides).reduce((sum, name) => sum + slides[name].ms, 0);
      if (totalMs < this.minimumMs) { rehearsalAudio.end(false); return null; }
      const kept = { at: run.at, kind: run.kind, totalMs, slides, ...(run.route ? { route: run.route } : {}) };   // (round 252: the talk version rehearsed, so its report and times stay its own)
      if (coached) { kept.coach = { lang: coached.lang }; Object.keys(slides).forEach(name => { slides[name].coach = coached.slides[name] || { words: 0 }; }); }
      else if (run.coach) { kept.coach = run.coach; Object.keys(slides).forEach(name => { if (run.slides[name].coach) slides[name].coach = run.slides[name].coach; }); }   // (a resumed run keeps the coach words of before the reload)
      const voice = rehearsalAudio.end(true);   // (the voice of this rehearsal, kept in this browser under this id)
      if (voice) kept.audio = voice;
      else if (run.audio) kept.audio = run.audio;   // (a resumed run that was not recorded again keeps its recording)
      const list = this.saved().concat([kept]);
      const mayGoOn = rehearsalAudio.leaving || !!this.closing;   // (a reload or Undo may take this run up again: the oldest one goes only after that)
      storage.write(CONFIG.storageKeys.rehearsals, mayGoOn ? list : list.slice(-this.keep));
      if (!mayGoOn) rehearsalAudio.prune(false);   // (the recordings of runs that fell out of the last few go)
      return kept;
    },
    /** Another talk version is chosen: a run being recorded ends here, so one run never mixes two versions. The message to show, or ''. */
    endForVersion() {
      if (!this.run) return '';
      const said = this.rehearsing;
      this.rehearsing = false;
      const kept = this.stop();
      this.renderButton();
      if (!said) return '';
      return kept ? ui('rehearse.kept', { slides: Object.keys(kept.slides).length, time: formatMinutesSeconds(kept.totalMs / 1000) }) : ui('rehearse.tooShort');
    },
    /** Takes the recording ids `ids` out of the kept runs (those recordings do not exist): a run never names a recording that is not there. */
    forgetAudio(ids) {
      if (this.run && ids.includes(this.run.audio)) delete this.run.audio;
      const list = storage.read(CONFIG.storageKeys.rehearsals);
      if (!Array.isArray(list)) return;
      let changed = false;
      list.forEach(run => { if (run && typeof run === 'object' && ids.includes(run.audio)) { delete run.audio; changed = true; } });
      if (changed) storage.write(CONFIG.storageKeys.rehearsals, list);
    },
    /** The rehearsal being recorded, for the tab's session storage (a reload goes on with it), or null when none runs. */
    snapshot() {
      if (!this.rehearsing || !this.run) return this.leftWith;   // (the page is being left: the run was kept at pagehide, before the place is saved)
      this.book();
      return { run: this.run, click: this.place ? this.place.click : 0, visitMs: this.place ? this.place.visitMs : 0 };
    },
    /** After a reload of the presenting window: the kept copy of the rehearsal that was running is taken back as the run being recorded, and the Rehearse chip is on again. */
    resumeAfterReload(saved, key) {
      const run = saved && saved.run;
      if (!run || run.kind !== 'rehearsal' || !run.slides || typeof run.slides !== 'object' || !this.allowed() || !currentScene()) return;
      if (this.run) this.stop(false);
      const old = this.saved().find(kept => kept.at === run.at);
      if (old && old.audio && !run.audio) run.audio = old.audio;   // (the recording and the coach's words kept at pagehide stay with the run)
      if (run.audio && typeof rehearsalAudio !== 'undefined' && rehearsalAudio.hold) rehearsalAudio.hold(run.audio);
      if (old && old.coach && !run.coach) { run.coach = old.coach; Object.keys(old.slides || {}).forEach(name => { if (run.slides[name] && old.slides[name].coach) run.slides[name].coach = old.slides[name].coach; }); }
      const list = this.stored().filter(kept => kept.at !== run.at);   // (the pagehide kept it as a run of its own; it is one run again)
      storage.write(CONFIG.storageKeys.rehearsals, list);
      Object.keys(run.slides).forEach(name => { const slide = run.slides[name]; slide.steps = slide.steps || []; slide.early = slide.early || []; slide.visits = slide.visits || []; });
      this.run = run;
      this.rehearsing = true;
      this.place = { name: currentScene().dataset.name, step: state.step, click: state.step, sinceMs: presenterTimer.elapsedMs(), visitMs: 0, atNow: performance.now() };
      this.takeBackVisit(saved.visitMs);
      this.renderButton();
      showToast(ui(key || 'rehearse.resumed') + (run.audio || run.coach ? ' ' + ui('rehearse.resumedNoVoice') : ''));   // (neither is started again)
    },
    /** The visit to the slide shown that the page-leaving stop closed (`visitMs` long) is open again, so one visit across a reload is one visit. */
    takeBackVisit(visitMs) {
      const slide = this.run && this.place && this.run.slides[this.place.name], visits = slide && slide.visits;
      if (!(visitMs > 0) || !visits || !visits.length || Math.abs(visits[visits.length - 1] - visitMs) > 1) return;
      this.place.visitMs = visits.pop();
    },
    /** Rehearse (presenter view): on starts a rehearsal from here, off keeps it. */
    toggle() {
      if (this.rehearsing) {
        this.rehearsing = false;
        const kept = this.stop();
        const slides = kept ? Object.keys(kept.slides).length : 0;   // (at the closing grid the time is the talk's own, in the timer card and the summary: one time on screen, never two)
        const text = !kept ? ui('rehearse.tooShort') : talkEnd.element ? ui('rehearse.keptAtEnd', { slides }) : ui('rehearse.kept', { slides, time: formatMinutesSeconds(kept.totalMs / 1000) });
        this.endKept = kept && talkEnd.element ? kept : null;
        if (this.endKept && presenter.panel) { presenter.panel.dataset.previewStep = ''; updatePresenterView(); }   // (the summary at the closing grid draws again with its "saved" line)
        const report = kept ? { label: ui('rehearse.seeReport'), run: () => settingsPanel.openAt('rehearsalView') } : null;
        const sheet = kept && !talkEnd.element && presenter.panel && presenter.panel.querySelector('.presenter-main');   // (a kept rehearsal: a small sheet with the time against the plan; at the closing grid the toast stays)
        this.voiceSaid(kept).then(voice => { if (sheet) this.showSheet(sheet, kept, voice); else if (!this.endKept || voice) showToast(voice ? text + ' ' + voice : text, null, report); });   // (one message: the voice result never pushes See report away; at the closing grid the summary has the report button, so no toast there)
        if (!presenterTimer.paused) { presenterTimer.togglePause(); presenterTimer.resumeOnAdvance = true; }   // (the talk clock stops with the rehearsal, and runs again at the first Next after it)
        if (this.recordAlways() === 'yes') this.start('run');
      } else {
        this.stop();   // (a run recorded on its own so far is kept as it is)
        if (state.currentIndex === firstSlideOfTalk() && presenterTimer.elapsedMs()) presenterTimer.zero();   // (a rehearsal from the first slide times from 00:00)
        if (presenterTimer.paused) presenterTimer.togglePause();   // (a rehearsal times the first slide too, and a clock stopped with the last rehearsal runs again)
        this.start('rehearsal');
        this.rehearsing = !!this.run;
      }
      this.renderButton();
      talkResume.save();   // (a crash right after Rehearse off must not bring the stopped rehearsal back)
      updatePresenterView();   // (the ghost line's room follows Rehearse at once)
      if (this.rehearsing && !presenterChipNote('rehearse', ui('rehearse.started'))) this.note(ui('rehearse.started'));   // (round 307: in the presenter view the Rehearsing chip says them, never a message over the notes)
    },
    /** The plan times (seconds per slide name) one kept run proposes: only visits of passMs or more count; a slide passed through has none. */
    planTimes(kept) {
      const measured = this.measured([kept]), times = {};
      const shown = talkRoutes.sequence && new Set(talkRoutes.sequence.map(at => scenes[at].dataset.name));   // (a version: only its slides)
      Object.keys(measured).forEach(name => { if (measured[name].planCount > 0 && (!shown || shown.has(name))) times[name] = Math.max(1, Math.round(measured[name].planMs / 1000)); });
      return times;
    },
    /** The sheet after a kept rehearsal: its time against the plan, the three slides furthest from the plan, and a button that takes its times as the plan. */
    showSheet(host, kept, voice) {
      const old = host.querySelector('.rehearsal-sheet');
      if (old) old.remove();
      const rows = scenes.map((scene, index) => ({ scene, index, ms: kept.slides[scene.dataset.name] ? kept.slides[scene.dataset.name].ms : 0 })).filter(row => row.ms > 0 && row.index < mainSlideCount && !talkRoutes.isLeftOut(row.index));
      const planMs = rows.reduce((sum, row) => sum + timePlan.durationMs(row.index), 0);
      const sheet = addNode(host, 'div', 'rehearsal-sheet');
      sheet.setAttribute('role', 'dialog');
      sheet.setAttribute('aria-label', ui('rehearse.sheetTitle'));
      addNode(sheet, 'h2', '', ui('rehearse.sheetTitle'));
      addNode(sheet, 'p', 'rehearsal-sheet-total', ui(rows.length === 1 ? 'rehearse.sheetTotalOne' : 'rehearse.sheetTotal', { slides: rows.length, time: formatMinutesSeconds(kept.totalMs / 1000), plan: formatMinutesSeconds(planMs / 1000) }));
      const length = talkLength(), partial = rows.length * 2 < length;   // (a short run, only a few of the slides: its times are no plan; the report is the default)
      if (partial) addNode(sheet, 'p', 'rehearsal-sheet-partial', ui(rows.length === 1 ? 'rehearse.sheetPartialOne' : 'rehearse.sheetPartial', { slides: rows.length, total: length }));
      if (rows.length) {
        addNode(sheet, 'h3', '', ui('rehearse.sheetSlowest'));
        const list = addNode(sheet, 'ol');
        const away = row => row.ms / 1000 - timePlan.seconds[row.index];   // (seconds over (+) or under (-) the plan)
        const signed = seconds => (seconds < 0 ? '\u2212' : '+') + formatMinutesSeconds(Math.abs(seconds));
        rows.slice().sort((first, second) => Math.abs(away(second)) - Math.abs(away(first))).slice(0, 3).forEach(row => addNode(list, 'li', '', ui('rehearse.sheetSlide', { slide: slideNumberText(row.index) + '. ' + slideHeadingOf(row.scene), time: formatMinutesSeconds(row.ms / 1000), plan: formatMinutesSeconds(timePlan.seconds[row.index]), diff: signed(away(row)) })));
      }
      if (voice) addNode(sheet, 'p', 'rehearsal-sheet-voice', voice);
      const actions = addNode(sheet, 'div', 'rehearsal-sheet-actions');
      const close = () => { sheet.remove(); const again = presenter.panel && [presenter.panel.querySelector('.presenter-rehearse'), presenter.panel.querySelector('.presenter-more')].find(button => button && button.getClientRects().length); if (again) again.focus(); };   // (Rehearse, or the More button when Rehearse sits in the closed More list)
      const times = Object.fromEntries(Object.entries(this.planTimes(kept)).filter(([name]) => rows.some(row => row.scene.dataset.name === name))), count = Object.keys(times).length;   // (the slides the plan would change: the button says how many)
      const version = talkRoutes.activeName();   // (round 252: a version's rehearsal becomes that version's times; the full talk keeps its plan)
      if (version) this.drawVersionBar(sheet, talkRoutes.active, kept, actions);
      const use = addNode(actions, 'button', partial ? '' : 'is-primary', version ? ui(count === 1 ? 'rehearse.sheetUseVersionOne' : 'rehearse.sheetUseVersion', { count, version }) : ui(count === 1 ? 'rehearse.sheetUseOne' : 'rehearse.sheetUse', { count }));
      use.hidden = !count;   // (round 250 S8: no slide stayed long enough to time: nothing to take as the plan)
      use.addEventListener('click', () => {
        if ((kept.route || '') !== talkRoutes.activeId()) { close(); showToast(ui('rehearse.sheetOtherVersion')); return; }   // (another talk version was chosen meanwhile)
        const route = timePlan.setMany(times, undefined, true);
        close();
        showToast(route ? ui(count === 1 ? 'rehearse.sheetUsedVersionOne' : 'rehearse.sheetUsedVersion', { count, version: route.name }) : ui(count === 1 ? 'rehearse.sheetUsedOne' : 'rehearse.sheetUsed', { count }));
        updatePresenterView();
      });
      const report = addNode(actions, 'button', partial ? 'is-primary' : '', ui('rehearse.seeReport'));
      report.addEventListener('click', () => { close(); settingsPanel.openAt('rehearsalView'); });
      const done = addNode(actions, 'button', '', ui('rehearse.sheetClose'));
      done.addEventListener('click', close);
      sheet.addEventListener('keydown', event => { if (event.key === 'Escape') { event.stopPropagation(); close(); } else if (event.key === 'Tab') trapTab(sheet, event); else if (!/^Page/.test(event.key)) event.stopPropagation(); });   // (the talk's keys stay behind the sheet; a clicker still turns)
      (rows.length ? (partial || !count ? report : use) : done).focus();
    },
    /** The Rehearse button of the presenter view: on (a red dot) while a rehearsal is recorded. */
    renderButton() {
      const button = presenter.panel && presenter.panel.querySelector('.presenter-rehearse');
      if (!button) return;
      button.classList.toggle('is-on', this.rehearsing);
      button.setAttribute('aria-pressed', String(this.rehearsing));
      const coach = presenter.panel.querySelector('.presenter-rehearse-coach');   // (Coach: on for the next rehearsal)
      if (coach) coach.setAttribute('aria-pressed', String(rehearsalCoach.options().on));
      const voice = presenter.panel.querySelector('.presenter-rehearse-voice');   // (Voice: on for the next rehearsal)
      if (voice) { voice.setAttribute('aria-pressed', String(rehearsalAudio.wanted())); voice.classList.toggle('is-recording', !!rehearsalAudio.current); }
      this.renderRec();
    },
    /** The "REC 0:12" pill by the presenter timer while the voice is recorded (a press stops the rehearsal). */
    renderRec() {
      const pill = presenter.panel && presenter.panel.querySelector('.presenter-rec'), recording = rehearsalAudio.current;
      if (!pill) return;
      pill.hidden = !recording;
      if (recording) pill.textContent = ui('rehearse.recPill', { time: formatMinutesSeconds((performance.now() - recording.started) / 1000) });
    },
    /** The presenter view opened: a run is recorded when you said yes once. */
    onPresenterOpen() {
      this.leftWith = null;
      if (!this.run && this.recordAlways() === 'yes') this.start('run');
      this.renderButton();
    },
    /** The words after Esc closed the presenter view: a kept rehearsal says so (and Undo takes it up again), else the timer's. */
    closedWords() {
      const saved = this.leftWith, kept = saved && this.saved().some(run => run.at === saved.run.at);
      return kept ? { text: ui('presenter.closedRehearsal', { slides: Object.keys(saved.run.slides).length }), saved } : { text: ui('presenter.closedUndo'), saved: null };
    },
    /** The presenter view closes (or the page is left): the run so far is kept. */
    onPresenterClose() {
      this.leftWith = this.snapshot();
      this.rehearsing = false;
      const closed = this.closing;   // (Esc is closing the view: its Undo message is on screen, the voice result joins it)
      this.voiceSaid(this.stop()).then(voice => { if (!voice) return; if (closed && closed.toast) showToast(closed.toast.text + ' ' + voice, null, closed.toast.action); else showToast(voice); });
    },
    /** What the voice recording of a kept run (`kept`) says once it is stored ('' without one). */
    voiceSaid(kept) { return kept && kept.audio ? rehearsalAudio.saving : Promise.resolve(''); },
    /** The presenter timer is reset (`reset` does it): the run so far is kept first, then a new one starts. */
    onTimerReset(reset) {
      const kind = this.run && this.run.kind;
      this.voiceSaid(this.stop()).then(voice => { if (voice) showToast(voice); });
      reset();
      if (kind) this.start(kind);
    },

    /** The slides of the plan: the editor's (inEditor, while it is open) or the shown deck's, without backup slides. While a talk version is presented: only
        its slides, in its order, with its own times (round 252). */
    slideList(inEditor) {
      if (inEditor && editorIsOpen()) {
        const talk = editor.modelScenes().filter(scene => !scene.hasAttribute('data-backup')), names = speakers.namesOf(talk);
        const route = talkRoutes.active && talkRoutes.find(talkRoutes.activeId(), talkRoutes.parse(editor.model.getElementById('deck'))), own = timePlan.ownTimes(route);
        const list = talk.map((scene, index) => ({
          name: scene.getAttribute('data-name') || '', number: index + 1, speaker: names[index],
          title: scene.getAttribute('data-title') || scene.getAttribute('data-name') || '', heading: slideHeadingOf(scene), planSeconds: hasOwn(own, scene.getAttribute('data-name')) ? own[scene.getAttribute('data-name')] : plannedSeconds(scene) }));
        if (!route) return list;
        const played = list.filter((slide, index) => route.slides.includes(slide.name) && !talk[index].hasAttribute('data-skip'));
        return (route.order ? route.slides.map(name => played.find(slide => slide.name === name)).filter(Boolean) : played).map((slide, at) => ({ ...slide, number: at + 1 }));
      }
      const order = talkRoutes.sequence || scenes.slice(0, mainSlideCount).map((scene, index) => index);
      return order.map((index, at) => ({ name: scenes[index].dataset.name, number: talkRoutes.sequence ? at + 1 : index + 1, speaker: speakers.of(index), title: titleOf(scenes[index]), heading: slideHeadingOf(scenes[index]), planSeconds: timePlan.seconds[index] || 0 }));
    },
    /** The kept runs the report shows: those of the talk version presented (a run kept before versions were noted, or of the full talk, has none). */
    shownRuns() { return this.saved().filter(run => (run.route || '') === talkRoutes.activeId()); },
    /** Round 252, Settings › Talk versions: one thin Run of show bar per version of the page (not over the editor: its talk may differ), drawn again each time. */
    drawVersionBars(section) {
      section.querySelectorAll('.version-runshow, .version-runshow-head').forEach(bar => bar.remove());
      if (section.hidden || editorIsOpen()) return;
      const before = section.querySelector(':scope > .settings-how');   // (above the card's How it works fold)
      const bars = talkRoutes.list.map(route => this.drawVersionBar(section, route, null, before)).filter(Boolean);
      if (!bars.length) return;
      const head = section.insertBefore(document.createElement('p'), bars[0]);   // (a name, a bar and a time alone do not say whose length they show)
      head.className = 'version-runshow-head';
      head.textContent = ui(bars.some(bar => bar.classList.contains('has-run')) ? 'rehearse.versionBarsHeadRun' : 'rehearse.versionBarsHead');
    },
    /** Round 252: the thin Run of show bar of talk version `route` in `host` (before `before`): its chapters by planned time (solid), and the last kept rehearsal of the version
        (`run`, else the newest kept one of it) as a ghost row on the same scale. Says it all in its label; nothing without slides. */
    drawVersionBar(host, route, run, before) {
      const sequence = talkRoutes.sequenceOf(route), seconds = timePlan.secondsFor(route);
      if (!sequence.length) return null;
      const last = run || this.saved().filter(one => one.route === route.id).pop() || null;
      const bar = versionBarParts(sequence.map(index => ({ name: scenes[index].dataset.name, chapter: titleOf(scenes[index]), seconds: seconds[index] || 0 })), last && last.slides);
      const box = document.createElement('div');
      box.className = 'version-runshow' + (last ? ' has-run' : '') + (route.id === talkRoutes.activeId() ? ' is-current' : '');
      box.setAttribute('role', 'img');
      box.setAttribute('aria-label', ui(last ? 'rehearse.versionBarRun' : 'rehearse.versionBar', { version: route.name, plan: formatMinutesSeconds(bar.planSeconds), run: formatMinutesSeconds(bar.runSeconds) }));
      box.dataset.route = route.id;
      const name = addNode(box, 'span', 'version-runshow-name', route.name);
      name.setAttribute('aria-hidden', 'true');
      [['plan', 'planSeconds'], ['ghost', 'runSeconds']].forEach(([kind, key]) => {
        if (kind === 'ghost' && !last) return;
        const row = addNode(box, 'span', 'version-runshow-row is-' + kind);
        row.setAttribute('aria-hidden', 'true');
        bar.chapters.forEach(chapter => {
          const seg = addNode(row, 'i', 'version-runshow-seg');
          seg.style.width = (chapter[key] / bar.scale * 100).toFixed(2) + '%';
          seg.title = chapter.title + ' · ' + formatMinutesSeconds(chapter[key]);
        });
      });
      const sum = addNode(box, 'span', 'version-runshow-sum', ui('rehearse.versionBarPlanned', { time: formatMinutesSeconds(bar.planSeconds) }) + (last ? '\n' + ui('rehearse.versionBarRehearsed', { time: formatMinutesSeconds(bar.runSeconds) }) : ''));   // (a word beside each time: "5 min" 4:35 read as two times)
      sum.setAttribute('aria-hidden', 'true');
      host.insertBefore(box, before || null);
      return box;
    },
    /** Per slide name what the runs measured: { count, meanMs } over every kept run, and { planCount, planMs } over the runs in
        which the slide had a real visit: a visit shorter than passMs was passing through and is left out BEFORE a run's visits
        to the slide are added up (two passes of 2 s are not a 4 s visit). A run kept before visits were noted counts as one visit. */
    measured(runs) {
      const seen = Object.create(null);   // (a slide may be named "constructor")
      runs.forEach(run => Object.keys(run.slides).forEach(name => {
        const entry = run.slides[name], ms = Number(entry.ms) || 0;
        if (ms < this.minimumSlideMs) return;
        const visits = Array.isArray(entry.visits) && entry.visits.length ? entry.visits.map(Number) : [ms];
        (seen[name] = seen[name] || []).push({ ms, real: visits.filter(visit => visit >= this.passMs).reduce((sum, visit) => sum + visit, 0) });
      }));
      const mean = list => list.reduce((sum, ms) => sum + ms, 0) / list.length;
      const result = Object.create(null);
      Object.keys(seen).forEach(name => {
        const real = seen[name].filter(item => item.real > 0).map(item => item.real);
        result[name] = { count: seen[name].length, meanMs: mean(seen[name].map(item => item.ms)), planCount: real.length, planMs: real.length ? mean(real) : 0 };
      });
      return result;
    },
    /** The proposed plan: per slide name the average of its real visits, rounded to 5 seconds (at least 5). */
    averages(runs) {
      const measured = this.measured(runs), result = Object.create(null);
      Object.keys(measured).forEach(name => { if (measured[name].planCount) result[name] = Math.max(5, Math.round(measured[name].planMs / 5000) * 5); });
      return result;
    },
    /** A short time: "1.4 s" under ten seconds, else "1:06". */
    shortTime(ms) { return ms < 10000 ? (ms / 1000).toFixed(1) + ' s' : formatMinutesSeconds(ms / 1000); },
    /** "Today 14:32" or "2026-11-20 16:40". */
    whenText(at) {
      const date = new Date(at);
      if (date.toDateString() === new Date().toDateString()) return ui('rehearse.today', { time: formatClockTime(date) });
      return formatDay(date) + ' ' + formatClockTime(date);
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
