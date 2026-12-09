//@ Section 10: rehearsals (kept runs): recording, the report view, average times as the plan.
//@ uses: storage, CONFIG, sync, presenter, editorIsOpen, boothMode, currentScene, state, presenterTimer, rehearsalAudio, slideHeadingOf, slideNumberText, scenes, mainSlideCount, timePlan, addNode, rehearsalCoach, showToast (from 03-helpers, 01-config, 05-sync, 10-timer, 16-booth-captions, 02-state, 10-timer-rehearsal-audio, 10-rehearsal-coach, 03c-interface)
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
    run: null,            // the run being recorded: { at, kind, slides: { name: { ms, steps: [ms per click], early: [clicks], visits: [ms per visit] } } }
    rehearsing: false,    // Rehearse is on (presenter view)
    pickedAt: 0,          // the run shown in the view (its start time); 0: the newest
    comparedAt: undefined,   // the run it is compared with (0: none; undefined: the run before it)
    startNote: null,      // the last message of this rehearsal's start: { text, action, at } (note)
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
      if (scene.dataset.name !== this.place.name) { this.endVisit(); rehearsalCoach.moved(); }   // (another slide: that visit is over; another click is part of the same one)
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
        if (slide.ms >= this.minimumSlideMs || slide.early.length) slides[name] = { ms: Math.round(slide.ms), steps: slide.steps.map(Math.round), early: slide.early.slice(), visits: (slide.visits || []).filter(ms => ms >= this.minimumSlideMs).map(Math.round) };
      });
      const totalMs = Object.keys(slides).reduce((sum, name) => sum + slides[name].ms, 0);
      if (totalMs < this.minimumMs) { rehearsalAudio.end(false); return null; }
      const kept = { at: run.at, kind: run.kind, totalMs, slides };
      if (coached) { kept.coach = { lang: coached.lang }; Object.keys(slides).forEach(name => { slides[name].coach = coached.slides[name] || { words: 0 }; }); }
      const voice = rehearsalAudio.end(true);   // (the voice of this rehearsal, kept in this browser under this id)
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
        const slides = kept ? Object.keys(kept.slides).length : 0;   // (at the closing grid the time is the talk's own, in the timer card and the summary: one time on screen, never two)
        const text = !kept ? ui('rehearse.tooShort') : talkEnd.element ? ui('rehearse.keptAtEnd', { slides }) : ui('rehearse.kept', { slides, time: formatMinutesSeconds(kept.totalMs / 1000) });
        const report = kept ? { label: ui('rehearse.seeReport'), run: () => settingsPanel.openAt('rehearsalView') } : null;
        const sheet = kept && !talkEnd.element && presenter.panel && presenter.panel.querySelector('.presenter-main');   // (a kept rehearsal: a small sheet with the time against the plan; at the closing grid the toast stays)
        this.voiceSaid(kept).then(voice => { if (sheet) this.showSheet(sheet, kept, voice); else showToast(voice ? text + ' ' + voice : text, null, report); });   // (one message: the voice's result never pushes See report away)
        if (!presenterTimer.paused) { presenterTimer.togglePause(); presenterTimer.resumeOnAdvance = true; }   // (the talk clock stops with the rehearsal, and runs again at the first Next after it)
        if (this.recordAlways() === 'yes') this.start('run');
      } else {
        this.stop();   // (a run recorded on its own so far is kept as it is)
        if (presenterTimer.paused) presenterTimer.togglePause();   // (a rehearsal times the first slide too, and a clock stopped with the last rehearsal runs again)
        this.start('rehearsal');
        this.rehearsing = !!this.run;
        if (this.rehearsing) {
          this.note(authorUi('rehearse.started'));
        }
      }
      this.renderButton();
    },
    /** The plan times (seconds per slide name) one kept run proposes: only visits of passMs or more count; a slide passed through has none. */
    planTimes(kept) {
      const measured = this.measured([kept]), times = {};
      Object.keys(measured).forEach(name => { if (measured[name].planCount > 0) times[name] = Math.max(1, Math.round(measured[name].planMs / 1000)); });
      return times;
    },
    /** The sheet after a kept rehearsal: its time against the plan, the three slowest slides, and a button that takes its times as the plan. */
    showSheet(host, kept, voice) {
      const old = host.querySelector('.rehearsal-sheet');
      if (old) old.remove();
      const rows = scenes.map((scene, index) => ({ scene, index, ms: kept.slides[scene.dataset.name] ? kept.slides[scene.dataset.name].ms : 0 })).filter(row => row.ms > 0 && row.index < mainSlideCount);
      const planMs = rows.reduce((sum, row) => sum + timePlan.durationMs(row.index), 0);
      const sheet = addNode(host, 'div', 'rehearsal-sheet');
      sheet.setAttribute('role', 'dialog');
      sheet.setAttribute('aria-label', ui('rehearse.sheetTitle'));
      addNode(sheet, 'h2', '', ui('rehearse.sheetTitle'));
      addNode(sheet, 'p', 'rehearsal-sheet-total', ui('rehearse.sheetTotal', { slides: rows.length, time: formatMinutesSeconds(kept.totalMs / 1000), plan: formatMinutesSeconds(planMs / 1000) }));
      if (rows.length) {
        addNode(sheet, 'h3', '', ui('rehearse.sheetSlowest'));
        const list = addNode(sheet, 'ol');
        rows.slice().sort((first, second) => second.ms - first.ms).slice(0, 3).forEach(row => addNode(list, 'li', '', ui('rehearse.sheetSlide', { slide: slideNumberText(row.index) + '. ' + slideHeadingOf(row.scene), time: formatMinutesSeconds(row.ms / 1000), plan: formatMinutesSeconds(timePlan.seconds[row.index]) })));
      }
      if (voice) addNode(sheet, 'p', 'rehearsal-sheet-voice', voice);
      const actions = addNode(sheet, 'div', 'rehearsal-sheet-actions');
      const close = () => { sheet.remove(); const again = presenter.panel && presenter.panel.querySelector('.presenter-rehearse'); if (again) again.focus(); };
      const use = addNode(actions, 'button', 'is-primary', ui('rehearse.sheetUse'));
      use.addEventListener('click', () => {
        const times = this.planTimes(kept);
        timePlan.setMany(times);
        close();
        showToast(ui('rehearse.sheetUsed', { count: Object.keys(times).length }));
      });
      const report = addNode(actions, 'button', '', ui('rehearse.seeReport'));
      report.addEventListener('click', () => { close(); settingsPanel.openAt('rehearsalView'); });
      const done = addNode(actions, 'button', '', ui('rehearse.sheetClose'));
      done.addEventListener('click', close);
      sheet.addEventListener('keydown', event => { if (event.key === 'Escape') { event.stopPropagation(); close(); } else if (event.key === 'Tab') trapTab(sheet, event); });
      (rows.length ? use : done).focus();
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
      if (!this.run && this.recordAlways() === 'yes') this.start('run');
      this.renderButton();
    },
    /** The presenter view closes (or the page is left): the run so far is kept. */
    onPresenterClose() {
      this.rehearsing = false;
      this.voiceSaid(this.stop()).then(voice => { if (voice) showToast(voice); });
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

    /** The slides of the plan: the editor's (inEditor, while it is open) or the shown deck's, without backup slides. */
    slideList(inEditor) {
      if (inEditor && editorIsOpen()) {
        const talk = editor.modelScenes().filter(scene => !scene.hasAttribute('data-backup')), names = speakers.namesOf(talk);
        return talk.map((scene, index) => ({
          name: scene.getAttribute('data-name') || '', number: index + 1, speaker: names[index],
          title: scene.getAttribute('data-title') || scene.getAttribute('data-name') || '', heading: slideHeadingOf(scene), planSeconds: plannedSeconds(scene) }));
      }
      return scenes.slice(0, mainSlideCount).map((scene, index) => ({ name: scene.dataset.name, number: index + 1, speaker: speakers.of(index), title: titleOf(scene), heading: slideHeadingOf(scene), planSeconds: timePlan.seconds[index] || 0 }));
    },
    /** Per slide name what the runs measured: { count, meanMs } over every kept run, and { planCount, planMs } over the runs in
        which the slide had a real visit: a visit shorter than passMs was passing through and is left out BEFORE a run's visits
        to the slide are added up (two passes of 2 s are not a 4 s visit). A run kept before visits were noted counts as one visit. */
    measured(runs) {
      const seen = {};
      runs.forEach(run => Object.keys(run.slides).forEach(name => {
        const entry = run.slides[name], ms = Number(entry.ms) || 0;
        if (ms < this.minimumSlideMs) return;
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
      if (inEditor && !interfaceTexts.english) { inEnglish(() => this.renderView(box, inEditor)); return; }   // (the editor is English, also in a Dutch or French deck)
      const runs = this.saved();
      const slides = this.slideList(inEditor || editorIsOpen());   // (Settings while the editor is open: the slides and speakers of its talk)
      const noteClass = inEditor ? 'editor-note' : 'settings-note';
      box.innerHTML = '';
      rehearsalAudio.decorate(box, inEditor);   // (the voice recordings: the player, press-to-hear and the list; they come after the box is drawn)
      if (runs.length) addNode(box, 'p', noteClass, ui('rehearse.note'));
      this.renderSpeakers(box, slides, runs);   // (the time per speaker)
      if (!runs.length) { this.renderEmpty(box); this.renderOptions(box); return; }
      this.drawPicked(addNode(box, 'div', 'rehearsal-picked'), runs, slides, box);
      const averages = this.averages(runs), measured = this.measured(runs);
      const listed = new Set(slides.map(slide => slide.name));
      const longest = Math.max(1, ...slides.map(slide => slide.planSeconds * 1000), ...runs.flatMap(run => Object.keys(run.slides).filter(name => listed.has(name)).map(name => Number(run.slides[name].ms) || 0)));
      const rehearsed = new Set(runs.flatMap(run => Object.keys(run.slides))), later = slides.filter(slide => !rehearsed.has(slide.name));
      const grid = addNode(box, 'div', 'rehearsal-slides');
      slides.filter(slide => rehearsed.has(slide.name)).forEach(slide => this.renderSlideRow(grid, slide, runs, { averages, measured, longest }));
      if (later.length) {   // (the slides no run reached yet: folded, so the report shows what was rehearsed)
        const fold = addNode(box, 'details', 'rehearsal-later');
        addNode(fold, 'summary', '', ui(later.length === 1 ? 'rehearse.notReachedOne' : 'rehearse.notReached', { count: later.length }));
        const rest = addNode(fold, 'div', 'rehearsal-slides');
        later.forEach(slide => this.renderSlideRow(rest, slide, runs, { averages, measured, longest }));
      }
      this.markPicked(box);
      const actions = addNode(box, 'div', 'rehearsal-actions');
      if (inEditor) {   // (Settings has it in the Time card: Plan from)
        const usePlan = addNode(actions, 'button', '', ui('rehearse.usePlan'));
        usePlan.type = 'button';
        usePlan.dataset.rehearsal = 'plan';
        usePlan.addEventListener('click', () => this.usePlan(box));
      }
      const clear = addNode(actions, 'button', '', ui('rehearse.clear'));
      clear.type = 'button';
      clear.dataset.rehearsal = 'clear';
      clear.addEventListener('click', () => {
        if (!askToConfirm(authorUi('rehearse.confirmClear'))) return;
        storage.write(CONFIG.storageKeys.rehearsals, null);
        this.renderView(box, inEditor);
      });
      addNode(box, 'div', 'rehearsal-numbers').hidden = true;
      this.renderOptions(box);
    },
    /** The two switches under the Rehearsals view: a record of each run, and the voice. */
    renderOptions(box) {
      const always = addNode(box, 'label', 'rehearsal-always');
      const checkbox = addNode(always, 'input');
      checkbox.type = 'checkbox';
      checkbox.checked = this.recordAlways() === 'yes';
      checkbox.addEventListener('change', () => this.setRecordAlways(checkbox.checked));
      addNode(always, 'span', '', ui('rehearse.always'));
      const voiceLabel = addNode(box, 'label', 'rehearsal-always');   // Record my voice while I rehearse
      const voiceBox = addNode(voiceLabel, 'input');
      voiceBox.type = 'checkbox';
      voiceBox.checked = rehearsalAudio.wanted();
      voiceBox.addEventListener('change', () => rehearsalAudio.setWanted(voiceBox.checked));
      addNode(voiceLabel, 'span', '', ui('rehearse.voice'));
      addNode(box, 'p', 'rehearsal-voice-note', ui('rehearse.voiceNote'));
      rehearsalCoach.renderOptions(box);   // (the Presenter Coach)
    },
    /** One slide's card in the Rehearsals view: its plan, what the runs measured, a bar per run, the last run's click times and
        the click most often left before it finished. `numbers`: { averages, measured, longest } of all the runs. */
    renderSlideRow(grid, slide, runs, numbers) {
      const { averages, measured, longest } = numbers;
      const card = addNode(grid, 'div', 'rehearsal-slide');
      card.dataset.name = slide.name;
      const head = addNode(card, 'div', 'rehearsal-head');
      addNode(head, 'b', '', String(slide.number));
      const heading = slide.heading || slide.title;   // (the slide's own heading: slides of one chapter differ; the chapter goes in the small line)
      addNode(head, 'span', '', heading).title = heading;
      if (slide.speaker) addNode(head, 'i', 'rehearsal-speaker', slide.speaker);
      const plan = formatMinutesSeconds(slide.planSeconds);
      addNode(head, 'small', '', ui('rehearse.summaryNoRuns', { plan }));
      if (heading !== slide.title) addNode(card, 'p', 'rehearsal-chapter', slide.title);
      if (hasOwn(measured, slide.name)) {   // what was measured (and over how many runs), then the plan it proposes
        const seen = measured[slide.name];
        addNode(card, 'p', 'rehearsal-measured', ui(seen.count === 1 ? 'rehearse.measuredOne' : 'rehearse.measuredMany', { average: this.shortTime(seen.meanMs), runs: seen.count }) + ' · ' +
          (hasOwn(averages, slide.name) ? ui('rehearse.proposed', { proposed: formatMinutesSeconds(averages[slide.name]) }) : ui('rehearse.noProposal', { seconds: this.passMs / 1000 })));
      }
      const bar = (ms, classes, label, runAt) => {
        const row = addNode(card, 'div', ['rehearsal-bar'].concat(classes).filter(Boolean).join(' '));
        row.title = labelValue(label, formatMinutesSeconds(ms / 1000));
        if (runAt !== undefined) row.dataset.run = String(runAt);   // (which run: a bar presses to hear it)
        const track = addNode(row, 'span', 'rehearsal-track');
        addNode(track, 'i').style.setProperty('--bar', clamp(ms / longest * 100, 0, 100).toFixed(1) + '%');
        const time = addNode(row, 'em', '', formatMinutesSeconds(ms / 1000));
        if (runAt !== undefined && slide.planSeconds) {
          track.style.setProperty('--plan', clamp(slide.planSeconds * 1000 / longest * 100, 0, 100).toFixed(1) + '%');   // (a tick where the plan ends)
          addNode(time, 'small', '', this.deltaText(ms - slide.planSeconds * 1000));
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
        addNode(card, 'p', 'rehearsal-clicks', ui('rehearse.clicks', { times })).dataset.run = String(timed[timed.length - 1].run.at);   // (its click times press to hear)
      }
      // one line per slide: the click most often left before it finished, counted against the runs that reached that
      // click (a run that left the slide earlier never had the chance; the slide's entrance, click 0, is not counted)
      let worst = null;
      new Set(timed.flatMap(({ slide: entry }) => (Array.isArray(entry.early) ? entry.early : []).filter(click => click > 0))).forEach(click => {
        const reached = timed.filter(({ slide: entry }) => Array.isArray(entry.steps) && entry.steps.length > click);
        const count = reached.filter(({ slide: entry }) => Array.isArray(entry.early) && entry.early.includes(click)).length;
        if (count && (!worst || count / reached.length > worst.count / worst.runs)) worst = { click, count, runs: reached.length };
      });
      if (worst) addNode(card, 'p', 'rehearsal-early', ui('rehearse.earlyClickAt', worst));
      rehearsalCoach.renderSlide(card, timed);   // (pace, fillers, pauses, read aloud)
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
      const redraw = () => this.drawPicked(holder, runs, slides, box);
      this.drawRunChips(holder, runs, run, slides, redraw);
      const mine = this.drawRunTotal(holder, run, slides);
      rehearsalCoach.renderRun(holder, run);   // (the coach's summary of this run)
      this.drawStrips(holder, run, other, mine, box);
      if (runs.length > 1) this.drawCompareChoice(holder, runs, run, other, redraw);
      if (box) this.markPicked(box);
    },
    /** The runs as buttons, newest first; a press picks that run. */
    drawRunChips(holder, runs, run, slides, redraw) {
      const chips = addNode(holder, 'div', 'rehearsal-runs');
      runs.slice().reverse().forEach(one => {
        const result = this.runStatus(one, slides), chip = addNode(chips, 'button', 'rehearsal-run' + (result.status ? ' is-' + result.status : ''));
        chip.type = 'button';
        chip.setAttribute('aria-pressed', String(one === run));
        chip.title = ui('rehearse.runLine', { when: this.whenText(one.at), kind: ui(one.kind === 'rehearsal' ? 'rehearse.kindRehearsal' : 'rehearse.kindRun'), slides: Object.keys(one.slides).length, time: formatMinutesSeconds((Number(one.totalMs) || 0) / 1000) });
        addNode(chip, 'b', '', this.whenText(one.at));
        addNode(chip, 'small', '', formatMinutesSeconds(result.ms / 1000) + (result.status ? ' · ' + this.deltaText(result.diff) : ''));
        chip.addEventListener('click', event => { const byKey = event.detail === 0; this.pickedAt = one.at; this.comparedAt = undefined; redraw(); if (byKey) holder.querySelector('.rehearsal-run[aria-pressed="true"]').focus(); });   // (keep the keyboard's place; a mouse press leaves no ring next to the fill: one state)
      });
    },
    /** The picked run's total time, against the plan when there is one; gives back its runStatus. */
    drawRunTotal(holder, run, slides) {
      const mine = this.runStatus(run, slides), total = addNode(holder, 'p', 'rehearsal-total');
      addNode(total, 'b', '', formatMinutesSeconds(mine.ms / 1000));
      if (mine.status) {
        addNode(total, 'span', '', ui('rehearse.totalLine', { plan: formatMinutesSeconds(mine.planMs / 1000) }));
        const time = formatMinutesSeconds(Math.abs(mine.diff) / 1000), part = mine.reached.length < slides.length ? ' ' + ui('rehearse.reachedOf', { reached: mine.reached.length, total: slides.length }) : '';
        addNode(total, 'em', 'rehearsal-badge is-' + mine.status, ui({ ahead: 'rehearse.shorterThanPlan', ontime: 'rehearse.statusOnTime', behind: 'rehearse.longerThanPlan' }[mine.status], { time }) + part);   // ("1:00 shorter than planned (2 of 26 slides)")
      }
      return mine;
    },
    /** The timelines: the plan, the picked run (coloured against the plan) and the compared run with the difference; a block press shows its slide's card. */
    drawStrips(holder, run, other, mine, box) {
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
          block.title = labelValue(slide.number + '. ' + slide.title, formatMinutesSeconds(ms / 1000)) + (coloured && slide.planSeconds ? ' (' + this.deltaText(ms - slide.planSeconds * 1000) + ')' : '');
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
      if (!other) return;
      strip(this.whenText(other.at), slide => msOf(other, slide), false);
      addNode(holder, 'p', 'rehearsal-compare-total', ui('rehearse.compareTotal', { diff: this.deltaText(mine.ms - sum(reached.map(slide => msOf(other, slide)))), when: this.whenText(other.at) }));
    },
    /** The "Compare with" choice of another run (or none). */
    drawCompareChoice(holder, runs, run, other, redraw) {
      const label = addNode(holder, 'label', 'rehearsal-compare');
      addNode(label, 'span', '', ui('rehearse.compareWith'));
      const select = addNode(label, 'select');
      [{ at: 0, text: ui('rehearse.compareNone') }].concat(runs.filter(one => one !== run).map(one => ({ at: one.at, text: this.whenText(one.at) }))).forEach(item => {
        const option = addNode(select, 'option', '', item.text);
        option.value = String(item.at);
        option.selected = item.at === (other ? other.at : 0);
      });
      select.addEventListener('change', () => { this.comparedAt = Number(select.value); redraw(); holder.querySelector('.rehearsal-compare select').focus(); });
    },
    /** The report per speaker: their planned time and, over the kept runs that reached their slides, the last run and the
        average ("Anna · plan 6:00 · last run 6:40 · average 6:20 (3 runs)"). Nothing when no chapter has a speaker, or before the first rehearsal. */
    renderSpeakers(box, slides, runs) {
      const names = [...new Set(slides.map(slide => slide.speaker).filter(Boolean))];
      if (!names.length || !runs.length) return;
      const list = addNode(box, 'ul', 'rehearsal-speakers');
      names.forEach(name => {
        const own = slides.filter(slide => slide.speaker === name);
        const times = runs.map(run => { const hit = own.filter(slide => hasOwn(run.slides, slide.name)); return hit.length ? hit.reduce((sum, slide) => sum + (Number(run.slides[slide.name].ms) || 0), 0) : null; }).filter(ms => ms !== null);
        const plan = formatMinutesSeconds(own.reduce((sum, slide) => sum + slide.planSeconds, 0));
        const line = addNode(list, 'li', '', times.length
          ? ui(times.length === 1 ? 'rehearse.speakerLineOne' : 'rehearse.speakerLine', { name, plan, last: formatMinutesSeconds(times[times.length - 1] / 1000), average: formatMinutesSeconds(times.reduce((sum, ms) => sum + ms, 0) / times.length / 1000), runs: times.length })
          : ui('rehearse.speakerPlan', { name, plan }));
        line.dataset.speaker = name;
      });
    },
    /** "Use my average times as the plan" (the editor's Rehearsals…): the proposed plan, old → new per slide, with a button that writes it. */
    usePlan(box) {
      const averages = this.averages(this.saved());
      const slides = this.slideList(true).filter(slide => hasOwn(averages, slide.name));
      if (!slides.length) { showToast(authorUi('rehearse.noTimes')); return; }
      const changes = slides.filter(slide => slide.planSeconds !== averages[slide.name]);
      if (!changes.length) { showToast(authorUi('rehearse.planSame')); return; }
      const numbers = box.querySelector('.rehearsal-numbers');
      numbers.innerHTML = '<p></p><ul></ul><button type="button"></button>';
      numbers.querySelector('p').textContent = ui('rehearse.planPreview', { seconds: this.passMs / 1000 });
      changes.forEach(slide => {
        const item = document.createElement('li');
        item.textContent = ui('rehearse.planChange', { slide: slide.number + '. ' + slide.title, from: formatMinutesSeconds(slide.planSeconds), to: formatMinutesSeconds(averages[slide.name]) });
        numbers.querySelector('ul').appendChild(item);
      });
      const button = numbers.querySelector('button');
      button.dataset.rehearsal = 'write';
      button.textContent = ui(changes.length === 1 ? 'rehearse.writePlan1' : 'rehearse.writePlan', { count: changes.length });
      button.addEventListener('click', () => {
        if (!editorIsOpen()) return;
        timePlan.setMany(averages, ui('rehearse.historyPlan'));   // (the file and this browser's plan, ONE undo step)
        showToast(authorUi('rehearse.planWritten', { count: changes.length }));
        this.renderView(box, true);
      });
      numbers.hidden = false;
      button.focus();
    },
  };
