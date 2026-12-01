  /* ===========================================================================
     16. BOOTH MODE AND LIVE CAPTIONS
     Booth mode: the presentation plays by itself (a screen at a stand or in a
     hallway) and starts again after the last slide. Start it in Settings, or
     open the file with ?booth=20 (seconds per slide). Any key, click or touch
     stops it.
     Live captions (optional, off by default): what you say appears as
     subtitles at the bottom of the slides, also in the audience window. It uses
     the browser's speech recognition; in Chrome and Edge that sends the sound
     of your microphone to Google or Microsoft, so it needs internet and is
     only started when you switch it on in Settings.
     =========================================================================== */

  /* ---- Booth mode ---- */
  const boothMode = {
    on: false,
    timer: null,
    startedAt: 0,

    settings() {
      const saved = storage.read(CONFIG.storageKeys.booth) || {};
      const seconds = Number.isFinite(saved.slideSeconds) ? saved.slideSeconds : CONFIG.booth.slideSeconds;
      return { slideSeconds: clamp(Math.round(seconds), CONFIG.booth.minSeconds, CONFIG.booth.maxSeconds) };
    },
    saveSeconds(seconds) { storage.write(CONFIG.storageKeys.booth, { slideSeconds: seconds }); },

    start() {
      if (this.on || sync.isAudience || editorIsOpen()) return;   // never behind the editor
      if (narratedPlay.on) narratedPlay.stop();   // (one automatic show at a time)
      this.on = true;
      this.startedAt = performance.now();
      deck.classList.add('is-booth');
      settingsPanel.close();
      showToast(ui('toast.boothStarted'));
      this.planNext();
    },
    stop(showMessage) {
      if (!this.on) return;
      this.on = false;
      clearTimeout(this.timer);
      deck.classList.remove('is-booth');
      if (showMessage) showToast(ui('toast.boothStopped'));
    },
    /** The next click comes after the slide time; clicks inside a slide (steps) come faster. */
    planNext() {
      clearTimeout(this.timer);
      const hasClicksLeft = clicksLeft() > 1;
      const delayMs = hasClicksLeft ? CONFIG.booth.stepSeconds * 1000 : this.settings().slideSeconds * 1000;
      this.timer = setTimeout(() => runSafely('booth mode', () => this.advance()), delayMs);
    },
    advance() {
      if (!this.on) return;
      try {
        if (clicksLeft() <= 1 && nextSlideIndex(state.currentIndex) < 0) goToSlide(firstSlideOfTalk());   // the end: start again
        else goNext(true);
      } finally {
        this.planNext();   // also after an error, so booth mode never stalls
      }
    },
    /** Any key, click or touch stops it (not in the first moment, so the click that started it does not). */
    setUp() {
      const stopOnInput = () => { if (this.on && performance.now() - this.startedAt > CONFIG.booth.ignoreInputMs) this.stop(true); };
      ['keydown', 'pointerdown', 'touchstart'].forEach(type => document.addEventListener(type, stopOnInput, { capture: true, passive: true }));
      const fromAddress = new URLSearchParams(location.search).get('booth');
      if (fromAddress !== null && !sync.isAudience) {
        const seconds = parseInt(fromAddress, 10);
        if (Number.isFinite(seconds) && seconds > 0) this.saveSeconds(clamp(seconds, CONFIG.booth.minSeconds, CONFIG.booth.maxSeconds));
        this.start();
      }
    },
  };

  /* ---- Narrated play (round 24B; the recording side is the editor's editorNarration) ----
     A slide with data-narration="img/narration-intro.webm" (a sound in the ASSETS block) has a recorded voice;
     data-narration-length is its length in seconds, data-narration-steps="1.2,4.8" the moments (seconds into the sound) its click steps
     appear (a step without a time is spread over the rest of the narration), data-narration-captions a WebVTT file in the ASSETS block.
     Play narrated (Settings, the presenter view, the editor's File menu, or a narrated copy: data-narrated on #deck, which asks for a Start
     click first, because browsers play no sound without one) plays the sound of each slide, presses the click steps at their times and goes
     on when the sound has ended; a slide with no narration waits its data-estimate, else 5 seconds. Space pauses and goes on, Esc stops,
     C shows or hides the captions; Next and Back work as always and start the narration of that slide again.
     Nothing here is saved: the file only holds the data-narration marks. */
  const narratedPlay = {
    DEFAULT_SECONDS: 5,   // a slide with no narration and no planned time
    GAP_MS: 400,          // the quiet moment between the end of a narration and the next slide
    DUCK_LEVEL: .2,       // the volume (at most) of the slide's own videos and sounds while the voice speaks
    LAST_STEP_GAP: 0.5,   // the last click step shows at least this many seconds before the narration ends
    on: false,
    paused: false,
    timer: 0,             // the interval that follows the narration
    lastTick: 0,
    scene: null,          // the slide being played
    audio: null,          // its sound (none: a silent slide, or a sound that failed)
    audioDone: false,
    plan: { steps: [], length: 0 },   // when its click steps come (seconds) and how long the slide stays
    cues: [],             // its captions
    captionsHidden: false,
    finished: false,      // the sound ended: the short gap before the next slide runs
    gapMs: 0,
    silentMs: 0,          // the clock of a slide without sound
    due: 0,               // the next click step to press
    pressed: 0,           // click steps already shown on this slide (by the narration or by you)
    lastStep: 0,
    startBox: null,       // the Start screen
    statusBox: null,
    box: null,            // the caption box
    shown: '',
    ducked: new Map(),    // the slide's own clips made quieter: clip -> its volume before
    waiting: false,       // the voice waits for a clip of the slide that plays ("pause" policy)
    mixSentAt: 0,         // when the audience window was last told to keep its clips quiet (performance.now()); 0: it is not

    /** True when some slide has a narration. */
    hasAny() { return narratedLesson.preview !== null || scenes.some(scene => scene.hasAttribute('data-narration')); },   // (a route preview plays slides without a narration too)
    toggle() { if (this.on) this.stop('narrated.stopped'); else this.start(); },

    /** Play narrated from the slide on screen (never in the audience window, behind the editor, or without any narration). */
    start() {
      if (this.on || sync.isAudience || editorIsOpen()) return;
      if (!this.hasAny()) { showToast(ui('narrated.none')); return; }
      this.closeStart();
      narratedLesson.begin();   // (from here the slides seen are written down: round 28B)
      boothMode.stop();
      settingsPanel.close();
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();   // (Space pauses; it must not press a button)
      this.on = true;
      this.paused = false;
      this.captionsHidden = false;
      this.lastTick = performance.now();
      deck.classList.add('is-narrated');
      this.timer = setInterval(() => runSafely('narrated play', () => this.tick()), 50);
      showToast(narratedLesson.preview ? ui('lesson.routePreview', { count: narratedLesson.preview.names.length }) : ui('narrated.playing'));
      this.onSlide();
    },
    /** Ends it: the sound stops, the slide stays; `message` is the key of a text to show. */
    stop(message) {
      if (!this.on) return;
      this.on = false;
      clearInterval(this.timer);
      this.timer = 0;
      this.dropSlide();
      deck.classList.remove('is-narrated');
      this.showStatus('');
      if (message) showToast(ui(message));
    },
    /** The sound and captions of the slide just left. */
    dropSlide() {
      this.restoreClips();
      this.waiting = false;
      if (this.audio) { this.audio.pause(); this.audio.removeAttribute('src'); this.audio.load(); this.audio = null; }
      this.cues = [];
      this.display('');
    },

    /** A slide came on (goToSlide): its sound starts, its click steps and its end are planned. */
    onSlide() {
      if (!this.on) return;
      this.dropSlide();
      const scene = this.scene = currentScene();
      this.paused = false;
      this.showStatus('');
      this.finished = false;
      this.audioDone = false;
      this.gapMs = 0;
      this.silentMs = 0;
      this.due = 0;
      this.pressed = this.lastStep = state.step;   // (reached with Back: its clicks are shown already)
      const name = scene.getAttribute('data-narration');
      let length = parseFloat(scene.getAttribute('data-narration-length')) || 0;
      if (name) {
        const audio = this.audio = new Audio();
        audio.preload = 'auto';
        audio.addEventListener('ended', () => { if (this.audio === audio) this.audioDone = true; });
        audio.addEventListener('error', () => { if (this.audio === audio) { this.audio = null; this.silentMs = 0; } });   // (a sound that cannot play: the slide waits like a silent one)
        audio.addEventListener('loadedmetadata', () => { if (this.audio === audio && Number.isFinite(audio.duration) && audio.duration > 0) this.plan = this.planOf(scene, audio.duration); });   // (the decoded length counts, not the one written down)
        audio.src = String(assetUrl(name));
        const started = audio.play();
        if (started && started.catch) started.catch(error => { if (this.audio === audio && error && error.name === 'NotAllowedError') this.blocked(); });
      } else length = parseInt(scene.getAttribute('data-estimate'), 10) || this.DEFAULT_SECONDS;
      this.plan = this.planOf(scene, length);
      this.cues = this.cuesOf(scene);
    },
    /** A click step was shown or taken back (showCurrentStep): Back inside a slide starts its narration again. */
    afterStep() {
      if (!this.on || this.scene !== currentScene()) return;
      if (state.step < this.lastStep) this.restartSlide();
      this.lastStep = state.step;
      this.pressed = Math.max(this.pressed, state.step);
    },
    /** The narration of this slide from its start (its click steps already shown stay). */
    restartSlide() {
      if (this.audio) { this.audio.currentTime = 0; if (!this.waiting) { const again = this.audio.play(); if (again && again.catch) again.catch(() => {}); } }   // (Voice waits: it plays when the wait ends)
      this.audioDone = false;
      this.finished = false;
      this.gapMs = 0;
      this.silentMs = 0;
      this.due = 0;
      this.pressed = state.step;
      if (this.paused) { this.paused = false; this.showStatus(''); }
    },
    /** When the click steps of a slide come: the marked times, the rest spread over what is left of `length` (2 s apart when it is not known). */
    planOf(scene, length) {
      const count = stepsOf(scene);
      const times = String(scene.getAttribute('data-narration-steps') || '').split(',').map(text => parseFloat(text)).filter(time => Number.isFinite(time) && time >= 0).slice(0, count);
      if (length > 0) times.forEach((time, at) => { times[at] = Math.min(time, Math.max(0, length - this.LAST_STEP_GAP)); });   // (a click marked at the very end still shows before the narration ends)
      const left = count - times.length, last = times.length ? times[times.length - 1] : 0;
      for (let at = 1; at <= left; at++) times.push(length > last ? last + (length - last) * at / (left + 1) : last + 2 * at);
      return { steps: times, length };
    },
    /** The captions of the slide's narration as [{ start, end, text }]. */
    cuesOf(scene) {
      const name = scene.getAttribute('data-narration-captions');
      const url = name ? String(assetUrl(name)) : '';
      return /^data:/i.test(url) ? mediaCaptions.parse(mediaCaptions.textOfUrl(url)) : [];
    },
    /** Seconds into the slide: the sound's own time, or the clock of a silent slide. */
    position() { return this.audio ? this.audio.currentTime : this.silentMs / 1000; },

    /** Every 50 ms: the click steps that are due, the captions, and the end of the slide. */
    tick() {
      const now = performance.now(), passed = Math.min(1000, now - this.lastTick);
      this.lastTick = now;
      if (!this.on || this.paused || !this.scene || this.scene !== currentScene() || editorIsOpen()) return;
      if (this.finished) {
        this.gapMs += passed;
        if (this.gapMs >= this.GAP_MS && !narratedLesson.holdsAdvance()) this.advance();   // (a quiz waits for its answer and its Continue: round 28B)
        return;
      }
      if (this.shareSound()) return;   // (a clip of the slide plays and the slide says the voice waits)
      if (!this.audio) this.silentMs += passed;
      const position = this.position();
      while (this.due < this.plan.steps.length && position >= this.plan.steps[this.due]) {
        if (this.due >= this.pressed) this.pressStep();
        this.due++;
      }
      narratedTranscript.follow(this.scene, position);   // (the transcript marks the line being spoken: round 28B)
      this.showCaptions(position);
      if (this.audio ? this.audioDone : position >= (this.plan.length || this.DEFAULT_SECONDS)) { this.finished = true; this.gapMs = 0; this.restoreClips(); }
    },
    /** The slide's own videos and sounds. */
    clipsOf(scene) { return scene ? Array.from(scene.querySelectorAll(MEDIA_PLAYED)) : []; },
    /** How the slide's own clips and the voice share the sound (data-narration-media): "duck" (the default: the clips go quiet while the
        voice speaks), "pause" (the voice waits while a clip plays) or "both" (nothing is changed). */
    policyOf(scene) { const value = scene && scene.getAttribute('data-narration-media'); return value === 'pause' || value === 'both' ? value : 'duck'; },
    /** Applies the slide's policy now; true when the voice waits for a clip (nothing else advances meanwhile). */
    shareSound() {
      const policy = this.policyOf(this.scene), clips = this.clipsOf(this.scene);
      const speaking = !!this.audio && !this.paused && !this.finished && !this.audioDone && !this.waiting;
      if (policy === 'duck' && speaking) {
        clips.forEach(media => {
          if (!this.ducked.has(media)) this.ducked.set(media, media.volume);
          const level = Math.min(this.ducked.get(media), this.DUCK_LEVEL);
          if (media.volume !== level) media.volume = level;
        });
      } else this.restoreClips();
      this.mixAudience(policy === 'duck' && speaking);
      if (policy !== 'pause' || !this.audio) return false;
      const clipPlaying = clips.some(media => !media.paused && !media.ended);
      if (clipPlaying && !this.waiting) { this.waiting = true; this.audio.pause(); }
      else if (!clipPlaying && this.waiting) { this.waiting = false; if (!this.paused && !this.audioDone) { const again = this.audio.play(); if (again && again.catch) again.catch(() => {}); } }
      return this.waiting;
    },
    /** The clips made quieter get their own volume back. */
    restoreClips() { this.ducked.forEach((volume, media) => { media.volume = volume; }); this.ducked.clear(); this.mixAudience(false); },
    /** The audience window plays the clips' sound while it is open (this window's copies are quiet): it keeps its clips quiet while the voice
        speaks. Said again every second, so a window opened later (or one that missed a message) follows; it lets go by itself after 3 s of silence. */
    mixAudience(quiet) {
      if (!quiet && !this.mixSentAt) return;
      const now = performance.now();
      if (quiet && this.mixSentAt && now - this.mixSentAt < 1000) return;
      this.mixSentAt = quiet ? now : 0;
      sendToPeer('narrationmix', { slideName: this.scene ? this.scene.dataset.name : '', level: quiet ? this.DUCK_LEVEL : null });
    },
    /** The next click of the slide, as if Next was pressed. */
    pressStep() {
      if (clicksLeft() <= 1 || (narratedLesson.holdsAnswer() && state.step >= narratedLesson.answerStep(this.scene))) return;   // (a quiz shows its right answer only after the viewer's answer, but its answers may appear step by step: round 28B)
      this.pressed++;
      goNext();
    },
    /** The slide is over: the clicks not shown yet come, then the next slide (at the end of the talk: it stops). */
    advance() {
      let guard = 0;
      while (clicksLeft() > 1 && guard++ < 60) goNext();
      const before = state.currentIndex;
      goNext();
      if (state.currentIndex === before) this.stop('narrated.done');
    },
    /** The browser refused to play the sound (no click before it): back to the Start screen. */
    blocked() {
      this.stop();
      showToast(ui('narrated.blocked'));
      this.showStart();
    },
    togglePause() {
      if (!this.on) return;
      this.paused = !this.paused;
      this.lastTick = performance.now();
      if (this.paused) this.restoreClips();
      if (this.audio) {
        if (this.paused) this.audio.pause();
        else if (!this.waiting) { const again = this.audio.play(); if (again && again.catch) again.catch(() => {}); }   // (Voice waits: it plays when the wait ends)
      }
      this.showStatus(this.paused ? ui('narrated.paused') : '');
    },

    /** The words of the captions at this second, in a box at the bottom of the slide (the look of the captions of a video). */
    showCaptions(position) {
      if (!this.cues.length || this.captionsHidden) { this.display(''); return; }
      this.display(this.cues.filter(cue => position >= cue.start && position < cue.end).map(cue => cue.text).join('\n'));
    },
    display(text) {
      if (text === this.shown) return;
      this.shown = text;
      sendToPeer('caption', { text, hold: true });   // (the audience window shows the same words)
      mediaCaptions.setExtra(text);   // (one caption region: the clips' words and the narration's share the box of the stage)
    },
    /** The pause note (empty text: gone). */
    showStatus(text) {
      if (!this.statusBox && !text) return;
      if (!this.statusBox) {
        this.statusBox = document.createElement('div');
        this.statusBox.className = 'narrated-status';
        markInterface(this.statusBox);
        this.statusBox.setAttribute('role', 'status');
        this.statusBox.setAttribute('aria-live', 'polite');
        deck.appendChild(this.statusBox);
      }
      this.statusBox.textContent = text;
      this.statusBox.hidden = !text;
    },

    /** The Start screen: a click is needed before the browser plays sound. */
    showStart() {
      if (this.startBox || sync.isAudience) return;
      const box = this.startBox = document.createElement('div');
      box.className = 'narrated-start';
      markInterface(box);
      box.setAttribute('role', 'dialog');
      box.setAttribute('aria-modal', 'true');
      box.setAttribute('aria-label', ui('narrated.button'));
      box.innerHTML = '<h2></h2><p></p><button type="button"></button>';
      box.querySelector('h2').textContent = DEFAULT_TITLE;
      box.querySelector('p').textContent = ui('narrated.startNote');
      const button = box.querySelector('button');
      button.textContent = ui('narrated.start');
      const saved = narratedLesson.resumePoint();   // (a viewer who left earlier: continue where they left off, or start over: round 28B)
      button.addEventListener('click', () => { if (saved) narratedLesson.resume(saved); this.start(); });
      if (saved) {
        box.querySelector('p').textContent = ui('narrated.startNote') + ' ' + ui('lesson.resumeQuestion', { slide: saved.slide, total: saved.total });
        button.textContent = ui('lesson.resume');
        const again = document.createElement('button');
        again.type = 'button';
        again.className = 'is-secondary';
        again.textContent = ui('lesson.startOver');
        again.addEventListener('click', () => narratedLesson.startOver(true));
        button.after(again);
      }
      deck.appendChild(box);
      button.focus();
    },
    closeStart() {
      if (this.startBox) { this.startBox.remove(); this.startBox = null; }
    },
    /** The key handler asks first: true when the key was used here (the Start screen has its button, Space pauses, Esc stops, C the captions). */
    onKey(event) {
      if (this.startBox) {
        if (event.key === 'Escape') { event.preventDefault(); this.closeStart(); narratedLesson.begin(); }
        return true;
      }
      if (narratedTranscript.onKey(event) || narratedLesson.onKey(event)) return true;   // (the transcript panel, a quiz's answers: round 28B)
      if (!this.on || event.ctrlKey || event.altKey || event.metaKey || textEditor.isTyping() || (document.activeElement && document.activeElement.matches('input, textarea, select, [contenteditable]'))) return false;   // (a field, also of the presenter view, keeps Space and C)
      if (event.key === ' ') { event.preventDefault(); if (!event.repeat) this.togglePause(); return true; }
      if (event.key === 'Escape') { event.preventDefault(); this.stop('narrated.stopped'); return true; }
      if ((event.key === 'c' || event.key === 'C') && this.cues.length) { event.preventDefault(); this.captionsHidden = !this.captionsHidden; return true; }
      return false;
    },
    /** At start-up: a narrated copy (data-narrated), or the editor's Play narrated tab (#slide?narrated=1), shows the Start screen. */
    setUp() {
      narratedLesson.readPreview();   // (#slide?narrated=1&lessonroute=a,b,c: the editor's Preview every route, round 33B)
      const asked = deck.hasAttribute('data-narrated') || /[?&]narrated\b/.test(location.hash + location.search);
      if (asked && !sync.isAudience && this.hasAny()) this.showStart();
    },
  };

  /* ---- Branching lessons (round 33B): extra help after a quiz answer ----
     An answer of a quiz may carry data-branch="slide-name": in a narrated copy, after the viewer's answer and Continue, the lesson
     shows that slide (the extra help) and then goes on after the quiz. Extra help is one slide, or a few in a row: the slide
     with data-rejoin ends it (data-rejoin="slide-name": the lesson goes on there; empty: after the quiz), and the slides between
     are backup or Skip slides, so the normal run never meets them. A slide with no data-rejoin is a piece of extra help by itself
     and the lesson goes on after the quiz. The editor's Preview every route lists every path by answer (routes). These are
     plain functions on any list of slides, the page's or the editor's. */
  const lessonPaths = {
    MAX_RUN: 12,           // most slides in one piece of extra help
    MAX_ROUTES: 40,        // most routes listed
    GAP_SECONDS: .4,       // the quiet moment between two slides (as narratedPlay.GAP_MS)
    DEFAULT_SECONDS: 5,    // a slide with no narration and no planned time (as narratedPlay.DEFAULT_SECONDS)

    nameOf(scene) { return scene.getAttribute('data-name') || ''; },
    titleOf(scene) { return scene.getAttribute('data-title') || this.nameOf(scene); },
    /** The slides in the order the page plays them (the talk's slides, then the backup slides): { list, mainCount }. */
    ordered(slides) {
      const main = slides.filter(scene => !scene.hasAttribute('data-backup'));
      return { list: main.concat(slides.filter(scene => scene.hasAttribute('data-backup'))), mainCount: main.length };
    },
    /** The place in `list` of the slide an answer names (its data-branch), whatever that slide is, or -1. */
    rawTargetOf(card, list) {
      const name = (card.getAttribute('data-branch') || '').trim();
      return name ? list.findIndex(scene => this.nameOf(scene) === name) : -1;
    },
    /** The place in `list` of the extra help an answer sends to, or -1. Only a backup or skipped slide counts as help: a slide of the normal run would play twice or trap the learner, so it is ignored. */
    targetOf(card, list) {
      const at = this.rawTargetOf(card, list);
      return at >= 0 && (list[at].hasAttribute('data-backup') || list[at].hasAttribute('data-skip')) ? at : -1;
    },
    /** What is wrong with the branches of the lesson: [{ quiz (a place), name (the slide named), kind: 'normal' (an answer names a slide of the normal run) | 'rejoin' (extra help goes on at or before its quiz) }]. */
    problemsOf(list) {
      const problems = [], targets = this.targetsIn(list);
      list.forEach((scene, index) => {
        const quiz = narratedLesson.quizOf(scene);
        if (!quiz) return;
        quiz.cards.forEach(card => {
          const raw = this.rawTargetOf(card, list);
          if (raw < 0 || raw === index) return;
          if (this.targetOf(card, list) < 0) { problems.push({ quiz: index, name: this.nameOf(list[raw]), kind: 'normal' }); return; }
          const run = this.runOf(list, raw, targets), name = (list[run[run.length - 1]].getAttribute('data-rejoin') || '').trim(), at = name ? list.findIndex(other => this.nameOf(other) === name) : -1;
          if (at >= 0 && (at <= index || run.includes(at))) problems.push({ quiz: index, name, kind: 'rejoin' });
        });
      });
      return problems;
    },
    /** The places some answer of a quiz sends to. */
    targetsIn(list) {
      const targets = new Set();
      list.forEach((scene, index) => {
        const quiz = narratedLesson.quizOf(scene);
        if (quiz) quiz.cards.forEach(card => { const at = this.targetOf(card, list); if (at >= 0 && at !== index) targets.add(at); });
      });
      return targets;
    },
    /** The slides of the extra help that starts at `start`: it ends at the first slide with data-rejoin (the ones between are backup or Skip slides
        that no other answer sends to); without one it is the slide alone. */
    runOf(list, start, targets) {
      if (list[start].hasAttribute('data-rejoin')) return [start];
      for (let at = start + 1; at < list.length && at - start < this.MAX_RUN; at++) {
        const scene = list[at];
        if (targets.has(at) || (!scene.hasAttribute('data-skip') && !scene.hasAttribute('data-backup'))) break;
        if (scene.hasAttribute('data-rejoin')) return Array.from({ length: at - start + 1 }, (item, step) => start + step);
      }
      return [start];
    },
    /** What the lesson's branches are: { targets, remedial (every place that belongs to extra help), owner (place -> the quiz that sends there) }. */
    infoOf(list) {
      const targets = this.targetsIn(list), remedial = new Set(), owner = new Map();
      list.forEach((scene, index) => {
        const quiz = narratedLesson.quizOf(scene);
        if (!quiz) return;
        quiz.cards.forEach(card => {
          const at = this.targetOf(card, list);
          if (at >= 0 && at !== index) this.runOf(list, at, targets).forEach(member => { remedial.add(member); if (!owner.has(member)) owner.set(member, index); });
        });
      });
      return { targets, remedial, owner };
    },
    /** Where the lesson goes on after extra help `run` of the quiz at `quiz`: the data-rejoin of its last slide, else `fallback` (the place after the quiz).
        A slide at or before the quiz, or in the extra help itself, would loop: the lesson goes on after the quiz then. */
    rejoinOf(list, run, fallback, quiz) {
      const name = (list[run[run.length - 1]].getAttribute('data-rejoin') || '').trim();
      const at = name ? list.findIndex(scene => this.nameOf(scene) === name) : -1;
      return at >= 0 && at > quiz && !run.includes(at) ? at : fallback;
    },
    /** How long a slide plays: its narration, else its planned time, else 5 seconds (as Play narrated does). */
    secondsOf(scene) {
      const length = parseFloat(scene.getAttribute('data-narration-length')) || 0;
      return scene.hasAttribute('data-narration') && length > 0 ? length : parseInt(scene.getAttribute('data-estimate'), 10) || this.DEFAULT_SECONDS;
    },
    /** Every route through the lesson: { routes: [{ names, picks: [{ quiz, cards, target }], seconds }], dropped }. A quiz where an answer sends
        to extra help forks the route (answers that lead to the same place are one fork); every other quiz passes. */
    routes(list, mainCount) {
      const targets = this.targetsIn(list), found = [];
      let dropped = 0;
      const nextMain = from => { for (let at = from + 1; at < mainCount; at++) if (!list[at].hasAttribute('data-skip')) return at; return -1; };
      const add = (names, seconds, scene) => ({ names: names.concat(this.nameOf(scene)), seconds: seconds + this.secondsOf(scene) + (names.length ? this.GAP_SECONDS : 0) });
      const walk = (start, startNames, picks, startSeconds, passed) => {
        let names = startNames, seconds = startSeconds, index = start;
        const visited = new Set(passed);   // (the places of the lesson already walked: a place is never walked twice, so every route ends; extra help shared by two quizzes may repeat in the names)
        while (index >= 0 && !visited.has(index)) {
          visited.add(index);
          ({ names, seconds } = add(names, seconds, list[index]));
          const quiz = narratedLesson.quizOf(list[index]), groups = [];
          if (quiz) quiz.cards.forEach((card, at) => {
            const target = this.targetOf(card, list), same = groups.find(group => group.target === target);
            if (same) same.cards.push(at); else groups.push({ target, cards: [at] });
          });
          if (groups.some(group => group.target >= 0)) {
            groups.forEach(group => {
              if (found.length >= this.MAX_ROUTES) { dropped++; return; }
              const picked = picks.concat({ quiz: index, cards: group.cards, target: group.target });
              if (group.target < 0) { walk(nextMain(index), names, picked, seconds, visited); return; }
              const run = this.runOf(list, group.target, targets);
              let more = { names, seconds };
              run.forEach(member => { more = add(more.names, more.seconds, list[member]); });
              walk(this.rejoinOf(list, run, nextMain(index), index), more.names, picked, more.seconds, visited);
            });
            return;
          }
          index = nextMain(index);
        }
        if (found.length < this.MAX_ROUTES) found.push({ names, picks, seconds }); else dropped++;
      };
      const first = nextMain(-1);
      walk(first >= 0 ? first : (mainCount > 0 ? 0 : -1), [], [], 0, []);
      return { routes: found, dropped };
    },
  };

  /* ---- Lesson checkpoints and progress of a narrated copy (round 28B; the player is narratedPlay) ----
     In a narrated copy (data-narrated on #deck) a quiz slide (a `.quiz-answers` group of answers, one with `.quiz-correct`) waits for the viewer:
     Next is held and the narration never moves on until an answer is chosen (click, tap, Enter or Space on a focused answer, or the key 1-9).
     The right answer then shows, with the feedback the author wrote on the chosen answer (data-feedback; a standard text without it)
     and a Continue button. The slides seen and the answers are kept in this browser (localStorage, per deck id: CONFIG.storageKeys.lesson),
     so the Start screen can offer "Continue where you left off?"; a small bar shows the progress, with Start over.
     Everything here is made at run time and never saved: the file only holds data-feedback on the answers. */
  const narratedLesson = {
    on: false,             // a narrated copy that has a narration
    tracking: false,       // after the Start click: the slides seen are written down
    progress: { seen: [], answers: {}, skipped: {}, at: '', via: '' },   // slides seen (names), the answers { name: { choice, right, print } }, quizzes passed without an answer { name: true }, the slide left last, the quiz that sent the learner to it when it is extra help (via)
    nextAt: 0,             // when Next was last pressed on an unanswered quiz (a second press within 4 s skips it)
    nextScene: null,
    toastedScene: null,    // the quiz that already showed the 'choose an answer' note on this visit
    mainNames: new Set(),  // the slides of the talk (the progress counts these)
    box: null,             // the prompt ("Choose an answer"), and the feedback with its Continue button
    bar: null,             // the progress bar
    barText: null,
    barFill: null,
    startOverButton: null,
    startOverTimer: 0,
    info: null,            // the lesson's branches { targets, remedial, owner } (lessonPaths.infoOf; round 33B)
    branch: null,          // the extra help being taken { quiz, run } (places in `scenes`)
    preview: null,         // the editor's Preview every route, in its tab: { names, at } (this route only; at: the place on the route, as a slide may come twice)
    total: 0,              // the slides the bar counts: the talk's own, without extra help

    /** At start-up: a narrated copy gets the progress bar, the feedback box, answers that can be pressed and its saved progress. */
    setUp() {
      if (!deck.hasAttribute('data-narrated') || sync.isAudience || !narratedPlay.hasAny()) return;
      this.on = true;
      this.info = lessonPaths.infoOf(scenes);
      scenes.forEach((scene, index) => { if (index < mainSlideCount && !this.info.remedial.has(index)) this.mainNames.add(scene.dataset.name); });   // (extra help is not part of the progress)
      this.total = this.mainNames.size;
      this.load();
      deck.classList.add('is-lesson');
      scenes.forEach(scene => {
        const quiz = this.quizOf(scene);
        if (!quiz) return;
        quiz.cards[0].parentElement.setAttribute('role', 'group');
        quiz.cards[0].parentElement.setAttribute('aria-label', ui('lesson.answers'));
        quiz.cards.forEach(card => { card.setAttribute('data-lesson-card', ''); card.setAttribute('role', 'button'); card.setAttribute('tabindex', '-1'); });
      });
      this.buildBar();
      this.buildBox();
      document.addEventListener('click', event => this.onClick(event));
      narratedTranscript.setUp();
      this.onSlide();
    },
    /** The saved progress of this deck in this browser (names that are not slides any more are left out). */
    load() {
      const saved = storage.read(this.storageKey());
      const names = new Set(scenes.map(scene => scene.dataset.name));
      const progress = { seen: [], answers: {}, skipped: {}, at: '', via: '' };
      if (saved && typeof saved === 'object') {
        if (Array.isArray(saved.seen)) progress.seen = saved.seen.filter((name, at, all) => names.has(name) && all.indexOf(name) === at);
        if (saved.answers && typeof saved.answers === 'object') {
          Object.keys(saved.answers).forEach(name => {
            const answer = saved.answers[name];
            const scene = names.has(name) ? scenes.find(other => other.dataset.name === name) : null;
            // (an answer of another version of the quiz, with other answers, is not taken)
            if (scene && answer && Number.isInteger(answer.choice) && answer.choice >= 0 && answer.print === this.printOf(scene)) progress.answers[name] = { choice: answer.choice, right: !!answer.right, print: answer.print };
          });
        }
        if (saved.skipped && typeof saved.skipped === 'object') Object.keys(saved.skipped).forEach(name => { if (names.has(name) && saved.skipped[name] === true && !hasOwn(progress.answers, name)) progress.skipped[name] = true; });
        if (typeof saved.at === 'string' && names.has(saved.at)) progress.at = saved.at;
        if (typeof saved.via === 'string' && names.has(saved.via)) progress.via = saved.via;
      }
      this.progress = progress;
    },
    /** Writes the progress down (the browser may refuse: it then lasts until the page closes). */
    save() { storage.write(this.storageKey(), { seen: this.progress.seen, answers: this.progress.answers, skipped: this.progress.skipped, at: this.progress.at, via: this.progress.via, updated: Date.now() }); },
    /** The key of the saved progress: per deck id and per narrated copy (data-narrated-id, made when the copy was saved), so copies that share a deck id keep their own. */
    storageKey() { const id = (deck.getAttribute('data-narrated-id') || '').replace(/[^\w-]/g, ''); return id ? CONFIG.storageKeys.lesson + '.' + id : CONFIG.storageKeys.lesson; },
    /** A short fingerprint of a quiz's answers (their words and which one is right): an answer saved for other answers does not fit. */
    printOf(scene) {
      const quiz = this.quizOf(scene);
      if (!quiz) return '';
      const text = quiz.cards.map(card => this.answerText(card)).join('|') + '#' + quiz.rightIndex;
      let hash = 5381;
      for (let at = 0; at < text.length; at++) hash = ((hash * 33) ^ text.charCodeAt(at)) >>> 0;
      return hash.toString(36);
    },

    /** The answers of a quiz slide: { cards, right, rightIndex } (the right one holds .quiz-correct, else it is the one with a click); null for another slide. */
    quizOf(scene) {
      const cards = scene ? Array.from(scene.querySelectorAll('.quiz-answers > *')) : [];
      if (cards.length < 2) return null;
      // the right answer is the one with the right-answer mark; without a mark: the only one with a click step, else the one with the confetti or focus mark
      const marked = card => card.matches('.quiz-correct') || !!card.querySelector('.quiz-correct');
      const stepped = cards.filter(card => card.hasAttribute('data-reveal-step'));
      const right = cards.find(marked) || (stepped.length === 1 ? stepped[0] : null) || stepped.find(card => card.hasAttribute('data-confetti')) || stepped.find(card => card.hasAttribute('data-focus')) || null;
      return right ? { cards, right, rightIndex: cards.indexOf(right) } : null;
    },
    /** The click step at which the answers are all showing (answers that appear one by one): the viewer chooses from here; 0 when they are always there. */
    answerStep(scene) {
      const quiz = this.quizOf(scene);
      if (!quiz) return 0;
      const steps = quiz.cards.filter(card => card !== quiz.right).map(card => Number(card.getAttribute('data-reveal-step')) || 0);
      return Math.min(stepsOf(scene), Math.max(0, ...steps));
    },
    /** The answer chosen on a slide ({ choice, right }), or null. */
    answerFor(scene) {
      const quiz = this.quizOf(scene), answer = scene && hasOwn(this.progress.answers, scene.dataset.name) ? this.progress.answers[scene.dataset.name] : null;
      return quiz && answer && answer.choice < quiz.cards.length ? answer : null;
    },
    /** True when the viewer passed the quiz on screen (or `scene`) without an answer. */
    wasSkipped(scene) { return !!scene && hasOwn(this.progress.skipped, scene.dataset.name); },
    /** True while a quiz slide (the one on screen, or `scene`) has no answer yet. */
    holdsAnswer(scene) {
      const slide = scene || currentScene();
      return this.on && !!slide && !!this.quizOf(slide) && !this.answerFor(slide) && !this.wasSkipped(slide);
    },
    /** True while the narration must not go on by itself: the answer is missing, or its feedback waits for Continue. */
    holdsAdvance() { return this.holdsAnswer() || (this.on && !!this.box && !this.box.hidden && !this.box.classList.contains('is-prompt')); },
    /** Next, from goNext: held on an unanswered quiz (the click would show the right answer): true when it was held. A second Next within 4 s,
        booth mode and data-advance (`automatic`) pass the quiz and write it down as skipped ('skipped'). The note shows once per visit. */
    blocksNext(automatic) {
      if (!this.holdsAnswer()) return false;
      const scene = currentScene();
      if (state.step < this.answerStep(scene)) return false;   // (the answers still appear one by one)
      const now = performance.now();
      if (automatic || (this.nextScene === scene && now - this.nextAt < 4000)) {
        this.progress.skipped[scene.dataset.name] = true;
        this.save();
        this.nextAt = 0;
        this.nextScene = null;
        this.hideBox();
        return 'skipped';
      }
      this.nextAt = now;
      this.nextScene = scene;
      if (this.toastedScene !== scene) { this.toastedScene = scene; showToast(ui('lesson.chooseOrSkip')); }
      return true;
    },

    /** The way into extra help from the quiz at `index`, when its saved answer has one: { quiz, run } or null. */
    branchFrom(index) {
      const scene = scenes[index], quiz = this.quizOf(scene), answer = this.answerFor(scene);
      if (!quiz || !answer || !this.info) return null;
      const start = lessonPaths.targetOf(quiz.cards[answer.choice], scenes);
      return start < 0 || start === index ? null : { quiz: index, run: lessonPaths.runOf(scenes, start, this.info.targets) };
    },
    /** The extra help the slide at `index` is part of: the one being taken, else one that a saved answer leads to; null for any other slide. */
    branchAt(index) {
      if (!this.info || !this.info.remedial.has(index)) return null;
      if (this.branch && this.branch.run.includes(index)) return this.branch;
      const via = this.progress.via ? scenes.findIndex(scene => scene.dataset.name === this.progress.via) : -1;   // (extra help shared by two quizzes: the one that sent the learner, kept for a resume)
      const first = via >= 0 ? this.branchFrom(via) : null;
      if (first && first.run.includes(index)) { this.branch = first; return first; }
      for (let at = 0; at < scenes.length; at++) {
        const found = this.branchFrom(at);
        if (found && found.run.includes(index)) { this.branch = found; return found; }
      }
      return null;
    },
    /** The place the lesson goes on at after extra help `branch`. */
    rejoinOf(branch) { return lessonPaths.rejoinOf(scenes, branch.run, nextSlideIndex(branch.quiz), branch.quiz); },
    /** Next, from goNext: where it goes after the slide at `index` (`plain` is where it would go without branches; -1 is the end). An answered quiz
        goes into the extra help its answer names, extra help goes on through its slides and then back to the lesson; a route preview follows its route. */
    routeNext(index, plain) {
      if (this.preview) return this.previewMove(index, 1, plain);
      if (!this.on || !this.info) return plain;
      const inside = this.branchAt(index);
      if (inside) { const at = inside.run.indexOf(index); return at < inside.run.length - 1 ? inside.run[at + 1] : this.rejoinOf(inside); }
      const into = this.branchFrom(index);
      if (into) { this.branch = into; return into.run[0]; }
      return plain;
    },
    /** Back, from goBack: the slide before `index` (`plain` without branches). Extra help goes back through its slides to its quiz; the slide the lesson went on at goes back into it. */
    routePrevious(index, plain) {
      if (this.preview) return this.previewMove(index, -1, plain);
      if (!this.on || !this.info) return plain;
      const inside = this.branchAt(index);
      if (inside) { const at = inside.run.indexOf(index); return at > 0 ? inside.run[at - 1] : inside.quiz; }
      if (this.branch && index === this.rejoinOf(this.branch)) return this.branch.run[this.branch.run.length - 1];
      return plain;
    },
    /** In a route preview: the slide `step` places along the route from slide `index` (-1: the route's end), `plain` for a slide that is not on it. */
    previewMove(index, step, plain) {
      const names = this.preview.names, at = this.previewAt(index);
      if (at < 0) return plain;
      if (at + step < 0 || at + step >= names.length) return -1;
      this.preview.at = at + step;
      return scenes.findIndex(scene => scene.dataset.name === names[at + step]);
    },
    /** In a route preview: the place on the route of the slide at `index` (the place the route is at when it is that slide, else its first or next one), -1 when it is not on the route. */
    previewAt(index) {
      const names = this.preview.names, name = scenes[index].dataset.name;
      if (names[this.preview.at] === name) return this.preview.at;
      const later = names.indexOf(name, this.preview.at);
      return later >= 0 ? later : names.indexOf(name);
    },
    /** The editor's Preview every route opens a tab at #slide?narrated=1&lessonroute=a,b,c: that route is the whole talk there. */
    readPreview() {
      const found = /[?&]lessonroute=([^&]*)/.exec(location.hash + location.search);
      if (!found || sync.isAudience) return;
      const names = found[1].split(',').map(part => { try { return decodeURIComponent(part); } catch (e) { return part; } }).filter(name => scenes.some(scene => scene.dataset.name === name));
      if (names.length) this.preview = { names, at: 0 };
    },

    /** A slide came on (goToSlide): its quiz gets its marks (or the prompt), the slide is written down, the transcript follows. */
    onSlide() {
      if (!this.on) return;
      this.hideBox();
      if (this.preview) this.preview.at = Math.max(0, this.previewAt(state.currentIndex));   // (the place on the route follows the slide shown)
      if (this.branch) {   // (left the extra help and the places around it: it is over)
        const around = this.branch.run.concat(this.branch.quiz, this.rejoinOf(this.branch));
        if (!around.includes(state.currentIndex)) this.branch = null;
      }
      this.nextAt = 0;
      this.nextScene = null;
      this.toastedScene = null;
      const scene = currentScene();
      if (!scene) return;
      scenes.forEach(other => { const quiz = this.quizOf(other); if (quiz) quiz.cards.forEach(card => card.setAttribute('tabindex', other === scene && !this.answerFor(other) ? '0' : '-1')); });
      const quiz = this.quizOf(scene);
      if (quiz) {
        const answer = this.answerFor(scene);
        if (answer) { this.markCards(quiz, answer); this.revealAnswer(scene); this.showFeedback(quiz, answer, false); }
        else if (this.wasSkipped(scene)) this.clearCards(quiz);   // (passed without an answer: it stays open, nothing is held)
        else {
          this.clearCards(quiz);
          const open = this.answerStep(scene);
          if (state.step > open) goToStep(open);   // (reached with Back or from the transcript: the right answer is not shown before it was chosen; answers that appear one by one are all there)
          else if (state.step < open && !narratedPlay.on) goToStep(open);
          this.showPrompt();
        }
      }
      if (this.tracking) this.record(scene); else this.updateBar();
      narratedTranscript.onSlide();
    },
    /** After the Start click (or Esc on the Start screen): from here the slides seen are written down. */
    begin() {
      this.tracking = true;
      if (this.on && currentScene()) this.record(currentScene());
    },
    /** The slide is seen and the one left last. */
    record(scene) {
      const name = scene.dataset.name;
      const fresh = !this.progress.seen.includes(name);
      if (fresh) this.progress.seen.push(name);
      this.progress.at = name;
      const owner = this.branchAt(state.currentIndex);   // (extra help: the quiz that sent the learner is kept, so a resume goes on the right way)
      this.progress.via = owner ? scenes[owner.quiz].dataset.name : '';
      this.save();
      this.updateBar();
      if (fresh && this.info && this.info.remedial.has(state.currentIndex) && narratedTranscript.opened) narratedTranscript.render();   // (the extra help just seen joins the transcript)
    },
    /** Where a viewer left off, for the Start screen: { index, slide, total } or null (nothing saved, or only the first slide). */
    resumePoint() {
      if (!this.on) return null;
      const index = scenes.findIndex(scene => scene.dataset.name === this.progress.at);
      if (index < 0 || (index <= firstSlideOfTalk() && !Object.keys(this.progress.answers).length)) return null;
      const owner = this.branchAt(index);   // (left in extra help: it is said as the slide of its quiz)
      return { index, slide: (owner ? owner.quiz : index) + 1, total: this.total };
    },
    /** Continue where you left off: that slide (its answers are back). */
    resume(point) { if (point && point.index !== state.currentIndex) goToSlide(point.index); else this.onSlide(); },
    /** Forgets the progress and the answers and goes back to the first slide; `play`: the narration starts again. */
    startOver(play) {
      const wasPlaying = narratedPlay.on;
      if (wasPlaying) narratedPlay.stop();
      this.progress = { seen: [], answers: {}, skipped: {}, at: '', via: '' };
      this.branch = null;
      this.save();
      scenes.forEach(scene => { const quiz = this.quizOf(scene); if (quiz) this.clearCards(quiz); });
      this.hideBox();
      const first = firstSlideOfTalk();
      if (state.currentIndex === first) restartCurrentSlide(); else goToSlide(first);
      this.begin();
      showToast(ui('lesson.startedOver'));
      if (play || wasPlaying) narratedPlay.start();
    },

    /** Answer number `index` (0, 1, …) of the quiz on screen is chosen: the right one shows, then the feedback. */
    choose(index) {
      const scene = currentScene(), quiz = this.quizOf(scene);
      if (!this.on || !quiz || this.answerFor(scene) || !quiz.cards[index] || !this.isVisibleChoice(quiz.cards[index])) return;   // (a choice that is not on the slide yet cannot be chosen: by key, pointer or Enter)
      const answer = { choice: index, right: index === quiz.rightIndex };
      answer.print = this.printOf(scene);
      this.progress.answers[scene.dataset.name] = answer;
      delete this.progress.skipped[scene.dataset.name];
      this.save();
      this.markCards(quiz, answer);
      if (narratedPlay.on && narratedPlay.scene === scene) {   // (the voice stops; the slide then waits for Continue)
        if (narratedPlay.audio) narratedPlay.audio.pause();
        narratedPlay.audioDone = true;
        narratedPlay.cues = [];
        narratedPlay.display('');
      }
      this.revealAnswer(scene);
      quiz.cards.forEach(card => card.setAttribute('tabindex', '-1'));
      this.showFeedback(quiz, answer, true);
      this.updateBar();
    },
    /** Whether an answer is on the slide now: it has no click of its own, its click has come, or its effect (Highlight, …) leaves it showing before the click. */
    isVisibleChoice(card) {
      return !card.hasAttribute('data-reveal-step') || card.classList.contains('is-revealed') || card.matches(SHOWN_BEFORE_CLICK);
    },
    /** Whether an element that celebrates (data-confetti) may do so now: on a quiz slide of a narrated copy only after the RIGHT answer was chosen. */
    allowsCelebration(element) {
      if (!this.on) return true;
      const scene = element.closest('.scene');
      if (!scene || !this.quizOf(scene)) return true;
      const answer = this.answerFor(scene);
      return !!(answer && answer.right);
    },
    /** The right answer shows (the slide's click step). */
    revealAnswer(scene) { if (state.step < stepsOf(scene)) goToStep(stepsOf(scene)); },
    /** The chosen answer is marked, all answers are locked. */
    markCards(quiz, answer) {
      quiz.cards.forEach((card, at) => {
        card.classList.add('is-lesson-locked');
        card.classList.toggle('is-lesson-chosen', at === answer.choice);
        card.classList.toggle('is-lesson-wrong', at === answer.choice && !answer.right);
        card.setAttribute('aria-pressed', at === answer.choice ? 'true' : 'false');
        card.setAttribute('aria-disabled', 'true');
      });
    },
    /** The marks of an answered quiz go (start over, or a quiz not answered yet). */
    clearCards(quiz) {
      quiz.cards.forEach(card => {
        card.classList.remove('is-lesson-locked', 'is-lesson-chosen', 'is-lesson-wrong');
        card.removeAttribute('aria-pressed');
        card.removeAttribute('aria-disabled');
      });
    },
    /** The words of an answer for the feedback. */
    answerText(card) {
      const span = card.querySelector('span');
      if (span) return span.textContent.replace(/\s+/g, ' ').trim();
      const copy = card.cloneNode(true);
      copy.querySelectorAll('.quiz-correct').forEach(mark => mark.remove());
      return copy.textContent.replace(/\s+/g, ' ').trim();
    },

    /** The feedback of the chosen answer (the author's data-feedback, else a standard text) and Continue; `focus`: the keyboard goes to Continue. */
    showFeedback(quiz, answer, focus) {
      const own = (quiz.cards[answer.choice].getAttribute('data-feedback') || '').trim();
      const text = own || (answer.right ? ui('lesson.rightGeneric') : '');
      this.box.className = 'lesson-feedback ' + (answer.right ? 'is-right' : 'is-wrong');
      this.box.querySelector('b').textContent = ui(answer.right ? 'lesson.right' : 'lesson.wrong');
      const [first, more] = this.box.querySelectorAll('p');
      first.textContent = text;
      first.hidden = !text;
      more.textContent = answer.right ? '' : ui('lesson.rightAnswerIs', { answer: this.answerText(quiz.right) });
      more.hidden = answer.right;
      this.box.hidden = false;
      if (focus) this.box.querySelector('button').focus();
    },
    /** The small note on a quiz that has no answer yet. */
    showPrompt() {
      this.box.className = 'lesson-feedback is-prompt';
      const [first, more] = this.box.querySelectorAll('p');
      first.textContent = ui('lesson.chooseAnswer');
      first.hidden = false;
      more.textContent = '';
      this.box.hidden = false;
    },
    hideBox() { if (this.box) { this.box.hidden = true; this.box.className = 'lesson-feedback'; } },
    /** Continue: the feedback goes and the talk goes on (the narration moves to the next slide, else Next). */
    proceed() {
      this.hideBox();
      if (narratedPlay.on) narratedPlay.advance(); else goNext();
    },

    buildBox() {
      const box = this.box = document.createElement('div');
      box.className = 'lesson-feedback';
      markInterface(box);
      box.hidden = true;
      box.setAttribute('role', 'status');
      box.setAttribute('aria-live', 'polite');
      box.innerHTML = '<b></b><p></p><p class="lesson-more"></p><button type="button" class="lesson-continue"></button>';
      box.querySelector('button').textContent = ui('lesson.continue');
      box.querySelector('button').addEventListener('click', () => this.proceed());
      deck.appendChild(box);
    },
    buildBar() {
      const bar = this.bar = document.createElement('div');
      bar.className = 'lesson-progress';
      markInterface(bar);
      bar.setAttribute('role', 'group');
      bar.setAttribute('aria-label', ui('lesson.progressLabel'));
      bar.innerHTML = '<div class="lesson-progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="100"><div class="lesson-progress-fill"></div></div><span class="lesson-progress-text"></span><button type="button"></button>';
      this.barText = bar.querySelector('.lesson-progress-text');
      this.barFill = bar.querySelector('.lesson-progress-fill');
      this.startOverButton = bar.querySelector('button');
      this.startOverButton.textContent = ui('lesson.startOver');
      bar.querySelector('.lesson-progress-track').setAttribute('aria-label', ui('lesson.progressLabel'));
      this.startOverButton.addEventListener('click', () => this.onStartOverClick());
      deck.appendChild(bar);
      this.updateBar();
    },
    /** Start over takes two presses (the second within 4 seconds), so a slip does not lose the progress. */
    onStartOverClick() {
      if (this.startOverTimer) {
        clearTimeout(this.startOverTimer);
        this.startOverTimer = 0;
        this.startOverButton.textContent = ui('lesson.startOver');
        this.startOver(false);
        return;
      }
      this.startOverButton.textContent = ui('lesson.startOverSure');
      this.startOverTimer = setTimeout(() => { this.startOverTimer = 0; this.startOverButton.textContent = ui('lesson.startOver'); }, 4000);
    },
    /** The bar: slides seen of the slides of the talk. */
    updateBar() {
      if (!this.bar) return;
      const seen = this.progress.seen.filter(name => this.mainNames.has(name)).length, total = Math.max(1, this.total);
      const extra = !!this.info && this.info.remedial.has(state.currentIndex);   // (on a slide of extra help: it says so)
      this.bar.classList.toggle('is-extra', extra);
      this.barFill.style.width = Math.round(100 * Math.min(seen, total) / total) + '%';
      this.barText.textContent = (extra ? ui('lesson.extraHelp') + ' · ' : '') + ui('lesson.progress', { seen, total });
      this.bar.querySelector('[role="progressbar"]').setAttribute('aria-valuenow', String(Math.round(100 * Math.min(seen, total) / total)));
      this.bar.querySelector('[role="progressbar"]').setAttribute('aria-valuetext', this.barText.textContent);
    },

    /** A press on an answer. */
    onClick(event) {
      if (!this.on || !event.target.closest) return;
      const card = event.target.closest('[data-lesson-card]'), scene = currentScene(), quiz = this.quizOf(scene);
      if (card && quiz && scene.contains(card)) this.choose(quiz.cards.indexOf(card));
    },
    /** The key handler asks first: Enter or Space on a focused answer, the keys 1-9, and Enter or Space on this box's own buttons. */
    onKey(event) {
      if (!this.on || event.ctrlKey || event.altKey || event.metaKey) return false;
      const active = document.activeElement;
      if (active && active.matches('input, textarea, select, [contenteditable]')) return false;
      if ((event.key === 'Enter' || event.key === ' ') && active && active.matches('button') && active.closest('.lesson-feedback, .lesson-progress')) { event.preventDefault(); if (!event.repeat) active.click(); return true; }   // (its own button; never Next or pause)
      const scene = currentScene(), quiz = this.quizOf(scene);
      if (!quiz || this.answerFor(scene)) return false;
      const card = active && active.closest ? active.closest('[data-lesson-card]') : null;
      if ((event.key === 'Enter' || event.key === ' ') && card && scene.contains(card)) { event.preventDefault(); if (!event.repeat) this.choose(quiz.cards.indexOf(card)); return true; }
      if (/^[1-9]$/.test(event.key) && quiz.cards[Number(event.key) - 1] && this.isVisibleChoice(quiz.cards[Number(event.key) - 1])) { event.preventDefault(); if (!event.repeat) this.choose(Number(event.key) - 1); return true; }
      return false;
    },
  };

  /* ---- Transcript of a narrated copy (round 28B) ----
     The Transcript button (or T) opens a panel with every line of the narration, slide by slide: the captions (data-narration-captions),
     else the speaker notes of the slide (a narrated copy keeps them as data-transcript on a slide with a narration, so the notes
     the viewer never saw stay out of it otherwise; "@2 text" = the line belongs to click step 2). The search box filters the lines and
     marks the words found. A press on a line goes to that slide, shows the click steps that were showing at that moment
     (data-narration-steps) and plays the narration from there. The line being spoken follows the playback (aria-current). */
  const narratedTranscript = {
    entries: null,        // [{ scene, index, title, lines: [{ start, text, step, button }] }]
    panel: null,
    input: null,
    body: null,
    status: null,
    button: null,
    opened: false,
    query: '',
    shown: [],            // the lines on the panel now, in order
    currentLine: null,    // the line being spoken
    wideMin: 900,         // from this window width the panel sits beside the slide (CSS: max-width 899px is the full-screen sheet)
    width: 400,           // its width beside the slide (CSS .narrated-transcript)
    inerted: [],          // what the full-screen sheet made inert, to give back on close
    returnTo: null,       // what had the keyboard before the panel opened

    /** Makes the button and the (closed) panel of a narrated copy. */
    setUp() {
      const button = this.button = document.createElement('button');
      button.type = 'button';
      button.className = 'narrated-transcript-button';
      button.textContent = ui('transcript.button');
      button.title = ui('transcript.tooltip');
      button.setAttribute('aria-expanded', 'false');
      button.setAttribute('aria-controls', 'narratedTranscript');
      button.addEventListener('click', () => this.toggle());
      const panel = this.panel = document.createElement('aside');
      panel.id = 'narratedTranscript';
      panel.className = 'narrated-transcript';
      panel.hidden = true;
      panel.setAttribute('aria-label', ui('transcript.title'));
      panel.innerHTML = '<header><h2></h2><button type="button" class="transcript-close"></button></header><input type="search" autocomplete="off"><p class="transcript-status" role="status" aria-live="polite"></p><div class="transcript-body"></div>';
      panel.querySelector('h2').textContent = ui('transcript.title');
      const close = panel.querySelector('.transcript-close');
      close.textContent = '×';
      close.setAttribute('aria-label', ui('transcript.close'));
      close.title = ui('transcript.close');
      close.addEventListener('click', () => this.close());
      this.input = panel.querySelector('input');
      this.input.setAttribute('aria-label', ui('transcript.search'));
      this.input.placeholder = ui('transcript.searchPlaceholder');
      this.input.addEventListener('input', () => { this.query = this.input.value.trim(); this.render(); });
      this.status = panel.querySelector('.transcript-status');
      this.body = panel.querySelector('.transcript-body');
      this.body.addEventListener('focusin', event => { const line = event.target.closest && event.target.closest('.transcript-line'); if (line) this.rove(line); });
      panel.addEventListener('touchend', event => event.stopPropagation());   // (a swipe in the panel is no slide change)
      deck.append(button, panel);
      window.addEventListener('resize', () => { if (this.opened) this.layout(); });
      this.entries = this.build();
    },
    /** Every slide of the talk that has words: its caption lines, else its notes. */
    build() {
      const entries = [];
      const info = narratedLesson.info;
      scenes.forEach((scene, index) => {
        const extra = !!info && info.remedial.has(index);   // (extra help: listed after its quiz, once the viewer has seen it)
        if (index >= mainSlideCount && !extra) return;
        const lines = this.linesOf(scene);
        if (lines.length) entries.push({ scene, index, title: titleOf(scene), lines, extra, order: extra ? info.owner.get(index) + .5 + index / 10000 : index });
      });
      if (info && info.remedial.size) entries.sort((first, second) => first.order - second.order);
      return entries;
    },
    /** The lines of one slide as [{ start (seconds, or null), text, step (the click step showing at that time) }]. */
    linesOf(scene) {
      const cues = narratedPlay.cuesOf(scene);
      if (cues.length) {
        const length = parseFloat(scene.getAttribute('data-narration-length')) || cues[cues.length - 1].end;
        const plan = narratedPlay.planOf(scene, length);
        return cues.map(cue => ({ start: cue.start, text: cue.text.replace(/\s+/g, ' ').trim(), step: plan.steps.filter(time => time <= cue.start + 0.05).length, button: null }));
      }
      const baked = scene.getAttribute('data-transcript');
      const raw = baked !== null
        ? baked.split('\n').map(text => { const found = /^@(\d+)\s+([\s\S]*)$/.exec(text); return found ? { step: Number(found[1]), text: found[2] } : { step: 0, text }; })
        : Array.from(scene.querySelectorAll('aside.speaker-notes p, aside.speaker-notes li')).map(item => ({ step: parseInt(item.getAttribute('data-note-step'), 10) || 0, text: item.textContent }));
      const top = stepsOf(scene);
      return raw.map(line => ({ start: null, text: line.text.replace(/\s+/g, ' ').trim(), step: clamp(line.step, 0, top), button: null })).filter(line => line.text);
    },

    /** The panel from the lines that match the search (all of them without one), the words found marked. */
    render() {
      const query = this.query.toLowerCase();
      this.body.textContent = '';
      this.shown = [];
      let count = 0;
      const list = document.createElement('ol');
      this.entries.forEach(entry => {
        const lines = entry.lines.filter(line => !query || line.text.toLowerCase().includes(query));
        entry.lines.forEach(line => { line.button = null; });
        if (!lines.length || (entry.extra && !narratedLesson.progress.seen.includes(entry.scene.dataset.name))) return;   // (extra help the viewer has not met is not in their transcript)
        const item = document.createElement('li');
        item.className = 'transcript-slide' + (entry.index === state.currentIndex ? ' is-current' : '');
        item.dataset.slide = String(entry.index);
        const heading = document.createElement('h3');
        heading.textContent = entry.extra ? ui('transcript.extraSlide', { title: entry.title }) : ui('transcript.slide', { number: entry.index + 1, title: entry.title });
        const sub = document.createElement('ul');
        lines.forEach(line => {
          const row = document.createElement('li');
          const button = line.button = document.createElement('button');
          button.type = 'button';
          button.className = 'transcript-line';
          button.tabIndex = -1;
          const time = document.createElement('time');   // (a line from the notes has no time: an empty one keeps the words in line)
          if (line.start !== null) time.textContent = Math.floor(line.start / 60) + ':' + String(Math.floor(line.start % 60)).padStart(2, '0'); else time.setAttribute('aria-hidden', 'true');
          button.appendChild(time);
          const words = document.createElement('span');
          this.mark(words, line.text, query);
          button.appendChild(words);
          button.addEventListener('click', () => this.jump(entry, line));
          row.appendChild(button);
          sub.appendChild(row);
          this.shown.push(line);
          count++;
        });
        item.append(heading, sub);
        list.appendChild(item);
      });
      this.body.appendChild(list);
      this.status.textContent = !this.entries.length ? ui('transcript.empty') : !query ? ui('transcript.hint') : count ? ui('transcript.matches', { count }) : ui('transcript.noMatches');
      const keep = this.currentLine;
      this.currentLine = null;
      this.setCurrent(keep);
      const first = this.currentLine && this.currentLine.button ? this.currentLine : this.shown[0];
      if (first && first.button) first.button.tabIndex = 0;
    },
    /** Puts `text` in `element` with the words of `query` (lower case) inside <mark>. */
    mark(element, text, query) {
      if (!query) { element.textContent = text; return; }
      const lower = text.toLowerCase();
      let at = 0, found;
      while ((found = lower.indexOf(query, at)) >= 0) {
        element.appendChild(document.createTextNode(text.slice(at, found)));
        const mark = document.createElement('mark');
        mark.textContent = text.slice(found, found + query.length);
        element.appendChild(mark);
        at = found + query.length;
      }
      element.appendChild(document.createTextNode(text.slice(at)));
    },
    /** The one line of the list that can be reached with Tab (arrows move it). */
    rove(button) {
      this.shown.forEach(line => { if (line.button) line.button.tabIndex = line.button === button ? 0 : -1; });
    },

    /** The slide changed: its heading is the current one; nothing is spoken yet. */
    onSlide() {
      if (!this.panel) return;
      this.setCurrent(null);
      this.body.querySelectorAll('.transcript-slide').forEach(item => item.classList.toggle('is-current', Number(item.dataset.slide) === state.currentIndex));
      const item = this.body.querySelector('.transcript-slide.is-current h3');
      if (this.opened && item && document.activeElement !== this.input) this.reveal(item);
    },
    /** Every 50 ms from the player: the line being spoken at `position` seconds of `scene`. */
    follow(scene, position) {
      if (!this.entries) return;
      const entry = this.entries.find(one => one.scene === scene);
      let found = null;
      if (entry) entry.lines.forEach(line => { if (line.start !== null && line.start <= position + 0.02) found = line; });
      this.setCurrent(found);
    },
    /** Marks a line as the current one (aria-current) and keeps it in view. */
    setCurrent(line) {
      if (this.currentLine === line) return;
      if (this.currentLine && this.currentLine.button) this.currentLine.button.removeAttribute('aria-current');
      this.currentLine = line;
      if (line && line.button) {
        line.button.setAttribute('aria-current', 'true');
        if (this.opened && document.activeElement !== this.input) this.reveal(line.button);
      }
    },
    /** Scrolls the list so `element` shows. */
    reveal(element) {
      const box = this.body.getBoundingClientRect(), at = element.getBoundingClientRect();
      if (at.top < box.top + 24 || at.bottom > box.bottom - 24) this.body.scrollTop += at.top - box.top - box.height / 3;
    },

    /** A press on a line: that slide, the click steps of that moment, the narration from there. */
    jump(entry, line) {
      const scene = entry.scene;
      if (state.currentIndex !== entry.index) goToSlide(entry.index);
      const step = narratedLesson.holdsAnswer(scene) ? narratedLesson.answerStep(scene) : line.step;   // (a quiz keeps its answer until it was chosen)
      if (state.step !== step) goToStep(step);
      if (!narratedPlay.on) narratedPlay.start();
      const play = narratedPlay;
      if (line.start !== null && play.on && play.audio) {
        play.audio.currentTime = line.start;
        play.audioDone = false;
        play.finished = false;
        play.gapMs = 0;
        play.due = play.plan.steps.filter(time => time <= line.start + 0.05).length;
        play.pressed = state.step;
        if (!play.paused && !play.waiting && !narratedLesson.holdsAnswer(scene)) { const again = play.audio.play(); if (again && again.catch) again.catch(() => {}); }
      }
      this.setCurrent(line);
      if (this.fullScreen()) this.close();
    },

    /** True when the panel covers the whole screen (a phone or a narrow window). */
    fullScreen() { return window.innerWidth < this.wideMin; },
    /** Wide: the slide scales into the room left beside the panel. Narrow: the panel is a dialog and the rest of the page is inert while it is open. */
    layout() {
      const wide = this.opened && !this.fullScreen();
      document.documentElement.style.setProperty('--transcript-room', wide ? this.width + 'px' : '0px');
      this.contain(this.opened && this.fullScreen());
      fitStageToWindow();
    },
    /** Makes everything but the panel inert (a full-screen transcript: no tabbing into the lesson behind it); on = false gives it back. */
    contain(on) {
      this.inerted.forEach(node => { node.inert = false; });
      this.inerted = [];
      if (on) { this.panel.setAttribute('role', 'dialog'); this.panel.setAttribute('aria-modal', 'true'); }
      else { this.panel.removeAttribute('role'); this.panel.removeAttribute('aria-modal'); }
      if (!on) return;
      for (let node = this.panel; node && node.parentElement; node = node.parentElement) {
        Array.from(node.parentElement.children).forEach(sibling => {
          if (sibling === node || sibling.inert || /^(HEAD|SCRIPT|STYLE|LINK|TEMPLATE)$/.test(sibling.tagName)) return;
          sibling.inert = true;
          this.inerted.push(sibling);
        });
      }
    },

    toggle() { if (this.opened) this.close(); else this.open(); },
    open() {
      if (!this.panel || this.opened) return;
      this.returnTo = document.activeElement;
      this.opened = true;
      this.panel.hidden = false;
      deck.classList.add('has-transcript');
      this.button.setAttribute('aria-expanded', 'true');
      this.layout();
      this.render();
      this.onSlide();
      this.input.focus();
    },
    close() {
      if (!this.opened) return;
      const hadFocus = this.panel.contains(document.activeElement);
      this.opened = false;
      this.panel.hidden = true;
      deck.classList.remove('has-transcript');
      this.button.setAttribute('aria-expanded', 'false');
      this.layout();   // (the slide gets its room back; a full-screen sheet gives the page back)
      const back = this.returnTo && this.returnTo.isConnected && this.returnTo !== document.body ? this.returnTo : this.button;
      this.returnTo = null;
      if (hadFocus) back.focus({ preventScroll: true });
    },
    /** The key handler asks first: T opens and closes; while the focus is in the panel the keys are its own (Esc closes, up and down move between lines). */
    onKey(event) {
      if (!narratedLesson.on || !this.panel || event.ctrlKey || event.altKey || event.metaKey) return false;
      const active = document.activeElement, inside = this.opened && this.panel.contains(active);
      if (!inside) {
        if ((event.key === 't' || event.key === 'T') && !(active && active.matches('input, textarea, select, [contenteditable]'))) { event.preventDefault(); this.toggle(); return true; }
        return false;
      }
      if (event.key === 'Escape') { event.preventDefault(); this.close(); return true; }
      const at = this.shown.findIndex(line => line.button === active);
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        const target = this.shown[at < 0 ? 0 : clamp(at + (event.key === 'ArrowDown' ? 1 : -1), 0, this.shown.length - 1)];
        if (at < 0 && event.key === 'ArrowUp') return true;
        event.preventDefault();
        if (target && target.button) { this.rove(target.button); target.button.focus(); }
        return true;
      }
      if ((event.key === 'Enter' || event.key === ' ') && active.matches('button')) { event.preventDefault(); if (!event.repeat) active.click(); }   // (a line or a button of the panel is pressed, never Next or pause)
      return true;   // (typing and Tab belong to the panel)
    },
  };

  /* ---- Live captions ---- */
  const liveCaptions = {
    recognition: null,
    on: false,
    hideTimer: null,
    finalText: '',

    isSupported() { return !!(window.SpeechRecognition || window.webkitSpeechRecognition); },
    language() {
      const saved = storage.read(CONFIG.storageKeys.captions) || {};
      return typeof saved.language === 'string' ? saved.language : CONFIG.captions.languages[0].code;
    },
    saveLanguage(code) {
      storage.write(CONFIG.storageKeys.captions, { language: code });
      if (this.on) { this.stop(); this.start(); }
    },

    start() {
      if (this.on || sync.isAudience) return;
      if (!this.isSupported()) { showToast(ui('toast.captionsUnsupported')); return; }
      const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      const recognition = this.recognition = new Recognition();
      recognition.lang = this.language();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.onresult = event => {
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const text = event.results[i][0].transcript;
          if (event.results[i].isFinal) this.finalText = (this.finalText + ' ' + text).trim();
          else interim += text;
        }
        const words = (this.finalText + ' ' + interim).trim().split(/\s+/);
        this.finalText = this.finalText.split(/\s+/).slice(-CONFIG.captions.keepWords).join(' ');
        this.show(words.slice(-CONFIG.captions.showWords).join(' '));
      };
      recognition.onerror = event => {
        const messages = { 'not-allowed': 'toast.captionsNoMicrophone', 'service-not-allowed': 'toast.captionsNoMicrophone', 'audio-capture': 'toast.captionsNoMicrophone',
          network: 'toast.captionsNoInternet', 'language-not-supported': 'toast.captionsLanguage' };
        if (messages[event.error]) { this.stop(); showToast(ui(messages[event.error])); }
      };
      // it stops by itself after a pause: start again, but give up when it keeps stopping at once
      let quickEnds = 0, startedAt = performance.now();
      recognition.onend = () => {
        if (!this.on) return;
        quickEnds = performance.now() - startedAt < 1500 ? quickEnds + 1 : 0;
        if (quickEnds >= CONFIG.captions.maxQuickRestarts) { this.stop(); showToast(ui('toast.captionsStopped')); return; }
        startedAt = performance.now();
        try { recognition.start(); } catch (e) { /* already started */ }
      };
      this.on = true;
      this.finalText = '';
      try { recognition.start(); } catch (e) { /* already started */ }
      settingsPanel.render();
    },
    stop() {
      this.on = false;
      if (this.recognition) {
        this.recognition.onend = null;
        try { this.recognition.stop(); } catch (e) { /* not running */ }
        this.recognition = null;
      }
      this.show('');
      if (settingsPanel.isOpen()) settingsPanel.render();
    },
    /** Shows the caption here and in the other window; it disappears after a moment of silence. */
    show(text) {
      this.display(text);
      sendToPeer('caption', { text });
    },
    /** Puts the text in the caption bar of this window (also called for a message from the other window). */
    display(text, hold) {
      readingView.caption(text, hold);   // (the reading view shows them in big type, round 34A)
      let bar = stage.querySelector('.live-captions');
      if (!bar) {
        bar = document.createElement('div');
        bar.className = 'live-captions';
        bar.setAttribute('aria-live', 'polite');
        stage.appendChild(bar);
      }
      bar.textContent = String(text || '');
      bar.classList.toggle('is-shown', !!text);
      clearTimeout(this.hideTimer);
      if (text && !hold) this.hideTimer = setTimeout(() => bar.classList.remove('is-shown'), CONFIG.captions.hideAfterMs);   // (hold: the narration's captions go away by themselves)
    },
  };
