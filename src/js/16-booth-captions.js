//@ Section 16: boothMode (the presentation plays by itself, kiosk) and small helpers shared with narratedPlay.
//@ uses: narratedLesson, CONFIG, state, deck, showToast, sync, clicksLeft, goNext, speech, speechScript, readAloud, deckLanguages, KEYS, isBlank, setBlank, ink, pointerTools, liveCamera, talkEnd, viewerKeys, audienceNotebook, slideJump, uiIcon, byId, markInterface (from 16-lesson-paths, 01-config, 02-state, 03c-interface, 05-sync, 10-timer, 16c-read-aloud, 04b-languages, 09-controls-input, 09-controls-bar, 07-fx-live-camera, 08-talk-end, 21b-viewer-keys, 16c-notebook, 09-controls-modal, 03b-icons, 08-navigation-2, 09-controls-ink, 09-controls-pointer)
//@ where: shared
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
  /** True for a break slide (its live countdown): a show that plays by itself leaves it out or shows it still. */
  function isBreakSlide(scene) { return !!scene && !!scene.querySelector('.break-timer'); }
  /** The slide after `index` in a show that plays by itself (booth mode, video export): break slides left out; -1 at the end. */
  function nextPlayedIndex(index) {
    let next = nextSlideIndex(index);
    while (next >= 0 && isBreakSlide(scenes[next])) next = nextSlideIndex(next);
    return next;
  }
  /** The keys a visitor may use in a kiosk (?booth=): the slides' own keys (next, back, first, last, also a learned clicker's), Tab, Shift and Esc; never a tool, window or command key. */
  function kioskKeyAllowed(event, keys) {
    if (event.ctrlKey || event.altKey || event.metaKey) return false;
    if (['Tab', 'Shift', 'Escape'].includes(event.key)) return true;
    return ['next', 'back', 'first', 'last'].some(action => keys[action].includes(event.key) || (!!event.code && keys[action].includes('code:' + event.code)));
  }
  /** Seconds booth mode waits before its next step: the slide's own data-advance (`advance`) for every step when it has one, else a click step's
      `stepSeconds` or the slide's `slideSeconds`; a slide's end never comes before its narration ends; 1 s while it `waiting`s for a clip. */
  function boothDelaySeconds({ advance, narration, clicksLeft, slideSeconds, stepSeconds, waiting }) {
    if (waiting) return 1;
    const own = advance > 0 ? advance : 0;
    if (clicksLeft > 1) return own || stepSeconds;
    return Math.max(own || slideSeconds, narration || 0);
  }
  /** One wait tick (about a second) for a playing clip: true while booth mode still waits. It stops when the clips' time (`time`) did not move for
      `stuckTicks` ticks in a row, or after `maxTicks` ticks in all. `watch` ({ ticks, still, time }) keeps the count between ticks. */
  function boothKeepsWaiting(watch, time, stuckTicks, maxTicks) {
    watch.ticks = (watch.ticks || 0) + 1;
    watch.still = watch.time === time ? (watch.still || 0) + 1 : 0;
    watch.time = time;
    return watch.still < stuckTicks && watch.ticks <= maxTicks;
  }
  /** A screen over the page (`box`, a child of #deck): everything else in #deck goes inert (aria-modal: Tab never reaches what is behind it). Gives what it made inert, for releaseBehind. */
  function holdBehind(box) {
    const held = Array.from(deck.children).filter(child => child !== box && !child.inert);
    held.forEach(child => { child.inert = true; });
    return held;
  }
  /** What holdBehind made inert works again. */
  function releaseBehind(held) { (held || []).forEach(child => { child.inert = false; }); }
  /** The name of language `code` inside a sentence of the interface, in English; the deck's own name when the browser does not know it. */
  function languageNameInInterface(code) {
    const base = String(code || '').split('-')[0].toLowerCase();
    let name = '';
    try { name = base ? new Intl.DisplayNames(['en'], { type: 'language' }).of(base) : ''; } catch (error) { name = ''; }   // (an unknown code: the deck's name)
    if (!name || name.toLowerCase() === base) name = deckLanguages.nameOf(code);
    return name;
  }
  /** True while the slides play by themselves (booth mode, Play narrated, a narrated copy, a video export): a break timer shows still. */
  function playsByItself() { return boothMode.on || narratedPlay.on || deck.hasAttribute('data-narrated') || deck.classList.contains('is-video-export'); }

  const boothMode = {
    on: false,
    timer: null,
    startedAt: 0,
    kiosk: false,   // opened with ?booth=
    clipWatch: null,   // the wait for a playing clip of the slide: { scene, maxTicks, ticks, still, time }

    /** The booth-mode settings of this browser: seconds per slide, kept within limits. */
    settings() {
      const saved = storage.read(CONFIG.storageKeys.booth) || {};
      const seconds = Number.isFinite(saved.slideSeconds) ? saved.slideSeconds : CONFIG.booth.slideSeconds;
      return { slideSeconds: clamp(Math.round(seconds), CONFIG.booth.minSeconds, CONFIG.booth.maxSeconds) };
    },
    /** Keeps the seconds a booth slide stays on screen. */
    saveSeconds(seconds) { storage.write(CONFIG.storageKeys.booth, { slideSeconds: seconds }); },

    /** Starts booth mode: the slides and their clicks go on by themselves (never behind the editor or in the audience window). */
    start() {
      if (this.on || sync.isAudience || editorIsOpen() || !scenes.length) return;   // never behind the editor, nor for a file without slides
      if (narratedPlay.on) narratedPlay.stop();   // (one automatic show at a time)
      this.on = true;
      this.startedAt = performance.now();
      deck.classList.add('is-booth');
      settingsPanel.close();
      controlTips.hide();   // (the bar is hidden in booth mode: no tip stays on)
      this.renderKiosk();
      if (!this.kiosk) showToast(ui('toast.boothStarted'));   // (a kiosk opened with ?booth=: no message to visitors at every restart)
      this.planNext();
    },
    /** Stops booth mode; `showMessage` says so in a toast. */
    stop(showMessage) {
      if (!this.on) return;
      this.on = false;
      clearTimeout(this.timer);
      deck.classList.remove('is-booth');
      if (showMessage) showToast(ui('toast.boothStopped'));
      this.renderKiosk();
    },
    /** Where a round starts: the first slide that is not a break slide (a welcome screen with a countdown would come back every round). */
    firstSlide() { const first = nextPlayedIndex(-1); return first < 0 ? firstSlideOfTalk() : first; },
    restartAt: 0,         // a paused kiosk: when it starts again by itself (Date.now()); 0: not planned
    restartTimer: 0,
    /** A paused kiosk starts again from the first slide in CONFIG.booth.idleRestartSeconds (planned again at every input). */
    planRestart() {
      clearTimeout(this.restartTimer);
      this.restartAt = Date.now() + CONFIG.booth.idleRestartSeconds * 1000;
      this.restartTimer = setTimeout(() => { this.restartAt = 0; this.resetForVisitor(); goToSlide(this.firstSlide()); this.start(); }, CONFIG.booth.idleRestartSeconds * 1000);
      this.renderKiosk();
    },
    /** The kiosk's Play / Pause button in the controls bar (made once): Play shows "Resumes in 60 s" while paused, and counts down. */
    renderKiosk() {
      if (!this.kiosk) return;
      let button = byId('btnBooth');
      if (!button) {
        button = document.createElement('button');
        button.id = 'btnBooth';
        button.type = 'button';
        button.innerHTML = uiIcon('pause', 'ic-pause') + uiIcon('play', 'ic-play') + '<span class="kiosk-resume"></span>';
        button.addEventListener('click', () => { if (this.on) { this.stop(false); this.planRestart(); } else { clearTimeout(this.restartTimer); this.restartAt = 0; this.start(); } });
        byId('btnNarrated').after(button);
        this.countdown = setInterval(() => { if (!this.on && this.restartAt) this.renderKiosk(); }, 1000);
      }
      const label = ui(this.on ? 'booth.pause' : 'booth.play'), seconds = this.on || !this.restartAt ? 0 : Math.max(1, Math.ceil((this.restartAt - Date.now()) / 1000));
      button.setAttribute('aria-label', label);
      button.title = label;
      button.classList.toggle('is-paused', !this.on);
      button.lastElementChild.textContent = seconds ? ui('booth.resumesIn', { seconds }) : '';
    },
    /** The next click comes after the slide's data-advance when it has one, else after the booth time (a slide at least its narration's length); clicks inside a slide (steps) come faster. */
    planNext(waiting) {
      clearTimeout(this.timer);
      const scene = currentScene();
      const seconds = boothDelaySeconds({
        advance: clamp(Number(scene.getAttribute('data-advance')) || 0, 0, CONFIG.selfRunningMaxSeconds), narration: parseFloat(scene.getAttribute('data-narration-length')) || 0,
        clicksLeft: clicksLeft(), slideSeconds: this.settings().slideSeconds, stepSeconds: CONFIG.booth.stepSeconds, waiting,
      });
      this.timer = setTimeout(() => runSafely('booth mode', () => this.advance()), seconds * 1000);
    },
    /** True while a clip of the slide still plays well: booth mode waits for it, a second at a time. A clip that failed, or whose time stood still
        for CONFIG.booth.stuckClipSeconds, or that keeps it more than twice its length (twice the slide time when its length is unknown), is not waited for. */
    waitsForClip(scene) {
      const playing = narratedPlay.clipsOf(scene).filter(media => !media.paused && !media.ended && !media.loop && !media.error);
      if (!playing.length) { this.clipWatch = null; return false; }
      if (!this.clipWatch || this.clipWatch.scene !== scene) {
        const longest = Math.max(0, ...playing.map(media => (Number.isFinite(media.duration) ? media.duration : 0)));
        this.clipWatch = { scene, maxTicks: Math.ceil(2 * Math.max(longest, this.settings().slideSeconds)) };
      }
      const time = playing.reduce((sum, media) => sum + (Number(media.currentTime) || 0), 0);
      return boothKeepsWaiting(this.clipWatch, time, CONFIG.booth.stuckClipSeconds, this.clipWatch.maxTicks);
    },
    /** One step of booth mode: the next click or slide (break slides left out), from the end back to the first slide; then plans the next.
        A clip of the slide that still plays well is waited for, a second at a time. */
    advance() {
      if (!this.on) return;
      let waiting = false;
      try {
        waiting = this.waitsForClip(currentScene());
        if (waiting) return;
        this.clipWatch = null;
        const next = nextPlayedIndex(state.currentIndex);
        if (clicksLeft() > 1) goNext(true);
        else goToSlide(next < 0 ? this.firstSlide() : next);   // the end: start again
      } finally {
        this.planNext(waiting);   // also after an error, so booth mode never stalls
      }
    },
    /** A kiosk starts again for the next visitor: the screen shows the slides (no black or white screen), drawings, zoom, spotlight, camera and open windows go. */
    resetForVisitor() {
      runSafely('kiosk reset', () => {
        if (isBlank()) setBlank(false);
        ink.stop();
        if (ink.any()) ink.forget();
        if (pointerTools.isPinned() || pointerTools.isOn()) pointerTools.turnOff();
        if (liveCamera.on) liveCamera.set(false, liveCamera.look());
        talkEnd.close(true);
        if (phoneView.quizPicks) phoneView.quizPicks.clear();   // (the last visitor's quiz answers)
        if (phoneView.votes) phoneView.votes.clear();   // (and poll votes: the counts stay, the next visitor gets one of their own)
        if (phoneView.pulsed) phoneView.pulsed.clear();
        if (viewerKeys.isOpen()) viewerKeys.close();
        if (audienceNotebook.isOpen()) audienceNotebook.close();
        if (slideJump.isOpen()) slideJump.close();
        settingsPanel.close();
      });
    },
    /** Any key, click or touch stops it (not in the first moment, so the click that started it does not). A kiosk (?booth=): the key that
        stops it only pauses, and only the slides' own keys work (kioskKeyAllowed: no editor, presenter view, settings, saving, black screen,
        pen, zoom, spotlight, camera or notebook for visitors). After a while without input it starts again from the first slide, reset. */
    setUp() {
      const stopOnInput = event => {
        if (event.target && event.target.closest && event.target.closest('#btnBooth')) return;   // (the kiosk's own Play / Pause)
        const pauses = this.on && performance.now() - this.startedAt > CONFIG.booth.ignoreInputMs;
        if (pauses) this.stop(!this.kiosk);   // (a kiosk: no message to visitors)
        if (!this.kiosk) return;
        if (event.type === 'keydown' && (pauses || !kioskKeyAllowed(event, KEYS))) { event.preventDefault(); event.stopImmediatePropagation(); }
        if (!this.on) this.planRestart();
      };
      document.addEventListener('keydown', stopOnInput, true);
      ['pointerdown', 'touchstart'].forEach(type => document.addEventListener(type, stopOnInput, { capture: true, passive: true }));
      const fromAddress = new URLSearchParams(location.search).get('booth');
      if (fromAddress !== null && !sync.isAudience) {
        const seconds = parseInt(fromAddress, 10);
        if (Number.isFinite(seconds) && seconds > 0) this.saveSeconds(clamp(seconds, CONFIG.booth.minSeconds, CONFIG.booth.maxSeconds));
        this.kiosk = true;
        deck.classList.add('is-kiosk');   // (the bar's editor, presenter view and settings buttons are gone; a Play / Pause button comes)
        this.start();
      }
    },
  };

