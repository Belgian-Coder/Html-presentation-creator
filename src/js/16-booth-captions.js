//@ Section 16: boothMode and narratedPlay (play a narrated copy).
//@ uses: narratedLesson, CONFIG, state, deck, showToast, sync, clicksLeft, goNext, speech, speechScript, readAloud, deckLanguages, KEYS, isBlank, setBlank, ink, pointerTools, liveCamera, talkEnd, viewerKeys, audienceNotebook, slideJump, interfaceLanguage, languageInText, uiIcon, byId, markInterface (from 16-lesson-paths, 01-config, 02-state, 03c-interface, 05-sync, 10-timer, 08-navigation, 16c-read-aloud, 04b-languages, 09-controls-input, 09-controls-bar, 07-fx-live-camera, 08-talk-end, 21b-viewer-keys, 16c-notebook, 09-controls-modal, 13-settings-panel, 03b-icons)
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
  /** The name of language `code` inside a sentence of the interface, in the interface's language ("Engels" in Dutch, "anglais" in French, "English"); the deck's own name when the browser does not know it. */
  function languageNameInInterface(code) {
    const lang = interfaceLanguage(), base = String(code || '').split('-')[0].toLowerCase();
    let name = '';
    try { name = base ? new Intl.DisplayNames([lang], { type: 'language' }).of(base) : ''; } catch (error) { name = ''; }   // (an unknown code: the deck's name)
    if (!name || name.toLowerCase() === base) name = deckLanguages.nameOf(code);
    return languageInText(name, code, lang);   // (French writes it in lower case)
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
    saveSeconds(seconds) { storage.write(CONFIG.storageKeys.booth, { slideSeconds: seconds }); },

    /** Starts booth mode: the slides and their clicks go on by themselves (never behind the editor or in the audience window). */
    start() {
      if (this.on || sync.isAudience || editorIsOpen()) return;   // never behind the editor
      if (narratedPlay.on) narratedPlay.stop();   // (one automatic show at a time)
      this.on = true;
      this.startedAt = performance.now();
      deck.classList.add('is-booth');
      settingsPanel.close();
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
    restartAt: 0,         // a paused kiosk: when it starts again by itself (Date.now()); 0: not planned
    restartTimer: 0,
    /** A paused kiosk starts again from the first slide in CONFIG.booth.idleRestartSeconds (planned again at every input). */
    planRestart() {
      clearTimeout(this.restartTimer);
      this.restartAt = Date.now() + CONFIG.booth.idleRestartSeconds * 1000;
      this.restartTimer = setTimeout(() => { this.restartAt = 0; this.resetForVisitor(); goToSlide(firstSlideOfTalk()); this.start(); }, CONFIG.booth.idleRestartSeconds * 1000);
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
        else goToSlide(next < 0 ? firstSlideOfTalk() : next);   // the end: start again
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

  /* ---- Narrated play (the recording side is the editor's editorNarration) ----
     A slide with data-narration="img/narration-intro.webm" (a sound in the ASSETS block) has a recorded voice;
     data-narration-length is its length in seconds, data-narration-steps="1.2,4.8" the moments (seconds into the sound) its click steps
     appear (a step without a time is spread over the rest of the narration), data-narration-captions a WebVTT file in the ASSETS block.
     Play narrated (Settings, the presenter view, the editor's File menu, or a narrated copy: data-narrated on #deck, which asks for a Start
     click first, because browsers play no sound without one) plays the sound of each slide, presses the click steps at their times and goes
     on when the sound has ended; a slide with no narration waits its data-estimate, else 5 seconds. Space pauses and goes on, Esc stops,
     C shows or hides the captions; Next and Back work as always and start the narration of that slide again.
     A spoken narration: data-narration-tts holds words (one line each, "@2 " in front of a line of click step 2) and
     data-narration-voice a voice name; with no recorded sound the browser's voice says them (speech, section 16c) sentence by sentence:
     a sentence's start shows its click step and its words as the caption. A recorded narration wins over spoken words.
     Each language of the slides may have its own narration (deckLanguages.showNarration): the voice speaks that language.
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
    SPEEDS: [1, 1.25, 1.5],
    speed: 1,             // the viewer's speed (the mini player's 1× button; this page only)
    box: null,            // the caption box
    shown: '',
    ducked: new Map(),    // the slide's own clips made quieter: clip -> its volume before
    waiting: false,       // the voice waits for a clip of the slide that plays ("pause" policy)
    mixSentAt: 0,         // when the audience window was last told to keep its clips quiet (performance.now()); 0: it is not
    tts: null,            // a spoken narration: its sentences [{ text, step }] (null: none on this slide)
    ttsAt: 0,             // the sentence being said
    ttsToken: 0,
    ttsDone: false,

    /** True when some slide (of `list`: the editor's model, else the shown deck) has a narration, recorded or spoken (`code`: played in that language). */
    hasAny(list, code = '') { return (list || scenes).some(scene => deckLanguages.narrationSource(scene, code) !== null); },
    /** True when some slide plays only a spoken (computer) narration (in language `code`): a video records no sound of it. */
    hasSpoken(list, code = '') { return (list || scenes).some(scene => { const source = deckLanguages.narrationSource(scene, code); return source !== null && !scene.hasAttribute(deckLanguages.narrationName('data-narration', source)); }); },
    toggle() { if (this.on) this.stop('narrated.stopped'); else this.start(); },
    /** The controls bar's play / pause: pauses or goes on while it plays; in a narrated copy that was stopped (Esc), plays again from this slide. */
    pressButton() { if (this.on) this.togglePause(); else if (deck.hasAttribute('data-narrated')) this.start(); },
    /** The message of Esc: in a narrated copy, how to go on (Space or ▶). */
    stoppedKey() { return deck.hasAttribute('data-narrated') ? (matchMedia('(pointer: coarse)').matches ? 'narrated.stoppedCopyTouch' : 'narrated.stoppedCopy') : 'narrated.stopped'; },

    /** Play narrated from the slide on screen (never in the audience window, behind the editor, or without any narration). */
    start() {
      if (this.on || sync.isAudience || editorIsOpen()) return;
      if (!this.hasAny()) { showToast(ui('narrated.none')); return; }
      this.closeStart();
      narratedLesson.begin();   // (from here the slides seen are written down)
      boothMode.stop();
      readAloud.stop();
      settingsPanel.close();
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();   // (Space pauses; it must not press a button)
      this.on = true;
      this.paused = false;
      if (!deck.hasAttribute('data-narrated')) this.captionsHidden = false;   // (a narrated copy keeps the viewer's CC choice)
      this.lastTick = performance.now();
      deck.classList.add('is-narrated');
      this.timer = setInterval(() => runSafely('narrated play', () => this.tick()), 50);
      const fallback = scenes.find(scene => deckLanguages.narrationFallback(scene));   // (slides without narration in the language shown: said once, with the start)
      this.fallbackSaid = !!fallback;
      showToast(ui(matchMedia('(pointer: coarse)').matches ? 'narrated.playingTouch' : 'narrated.playing') + (fallback ? ' ' + ui('narrated.otherLanguage', { language: languageNameInInterface(deckLanguages.narrationCode(fallback)) }) : ''));
      const toast = deck.querySelector(':scope > .toast:last-of-type');
      if (toast) toast.classList.add('is-low');   // (low, above the controls bar: never over the slide's eyebrow or title)
      if (typeof narratedLesson !== 'undefined' && narratedLesson.liftToast) narratedLesson.liftToast();   // (and above a quiz prompt)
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
      if (this.tts) { speech.stop(); this.tts = null; }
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
      if (deckLanguages.narrationFallback(scene) && !this.fallbackSaid) { this.fallbackSaid = true; showToast(ui('narrated.otherLanguage', { language: languageNameInInterface(deckLanguages.narrationCode(scene)) })); }   // (no narration in the language shown: the original's plays; said once a run)
      const name = scene.getAttribute('data-narration');
      let length = parseFloat(scene.getAttribute('data-narration-length')) || 0;
      if (name) {
        const audio = this.audio = new Audio();
        audio.preload = 'auto';
        audio.addEventListener('ended', () => { if (this.audio === audio) this.audioDone = true; });
        audio.addEventListener('error', () => { if (this.audio === audio) { this.audio = null; this.silentMs = 0; } });   // (a sound that cannot play: the slide waits like a silent one)
        audio.addEventListener('loadedmetadata', () => { if (this.audio === audio && Number.isFinite(audio.duration) && audio.duration > 0) this.plan = this.planOf(scene, audio.duration); });   // (the decoded length counts, not the one written down)
        audio.src = String(assetUrl(name));
        audio.playbackRate = this.speed;
        const started = audio.play();
        if (started && started.catch) started.catch(error => { if (this.audio === audio && error && error.name === 'NotAllowedError') this.blocked(); });
      } else if (scene.getAttribute('data-narration-tts') && speech.supported()) {
        this.tts = speechScript(scene.getAttribute('data-narration-tts'), stepsOf(scene));
        this.ttsDone = !this.tts.length;
        this.plan = { steps: [], length: 0 };   // (the sentences press the click steps)
        this.cues = [];
        this.speakFrom(0);
        return;
      } else length = parseInt(scene.getAttribute('data-estimate'), 10) || this.DEFAULT_SECONDS;
      this.plan = this.planOf(scene, length);
      this.cues = this.cuesOf(scene);
    },
    /** The spoken narration from sentence `from`: each sentence shows its click step and its words as the caption. */
    speakFrom(from) {
      const scene = this.scene, sentences = this.tts.slice(from);
      this.ttsDone = false;
      this.ttsToken = speech.say(sentences.map(sentence => sentence.text), {
        lang: deckLanguages.narrationCode(scene),
        voice: scene.getAttribute('data-narration-voice') || '',
        rate: speech.rate() * this.speed,
        onSentence: at => {
          if (this.scene !== scene || !this.tts) return;
          this.ttsAt = from + at;
          const sentence = this.tts[this.ttsAt];
          while (this.pressed < sentence.step && clicksLeft() > 1 && !(narratedLesson.holdsAnswer() && state.step >= narratedLesson.answerStep(scene))) this.pressStep();
          if (!this.captionsHidden) this.display(sentence.text);
          narratedTranscript.speaking(scene, sentence.text);
        },
        onEnd: error => {
          if (this.scene !== scene || !this.tts) return;
          if (error === 'not-allowed') { this.blocked(); return; }
          if (error === 'interrupted' || error === 'canceled') return;   // (paused, or another voice took over: Space goes on)
          this.ttsDone = true;
        },
      });
    },
    /** A click step was shown or taken back (showCurrentStep): Back inside a slide starts its narration again. */
    afterStep() {
      if (narratedLesson.on && narratedLesson.box && !narratedLesson.box.hidden) narratedLesson.drawChoices();   // (an answer that came by its click joins a phone's big answers)
      if (!this.on || this.scene !== currentScene()) return;
      if (state.step < this.lastStep) this.restartSlide();
      this.lastStep = state.step;
      this.pressed = Math.max(this.pressed, state.step);
    },
    /** The narration of this slide from its start (its click steps already shown stay). */
    restartSlide() {
      if (this.tts) { this.ttsAt = 0; if (!this.paused) this.speakFrom(0); }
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
        if (this.gapMs >= this.GAP_MS && !narratedLesson.holdsAdvance()) this.advance();   // (a quiz waits for its answer and its Continue)
        return;
      }
      if (this.shareSound()) return;   // (a clip of the slide plays and the slide says the voice waits)
      if (!this.audio) this.silentMs += passed * this.speed;
      const position = this.position();
      while (this.due < this.plan.steps.length && position >= this.plan.steps[this.due]) {
        if (this.due >= this.pressed) this.pressStep();
        this.due++;
      }
      if (!this.tts) {   // (a spoken narration shows each sentence and marks its line as it starts: speakFrom)
        narratedTranscript.follow(this.scene, position);   // (the transcript marks the line being spoken)
        this.showCaptions(position);
      }
      if (this.tts ? this.ttsDone : this.audio ? this.audioDone : position >= (this.plan.length || this.DEFAULT_SECONDS)) { this.finished = true; this.gapMs = 0; this.restoreClips(); }
    },
    /** The slide's own videos and sounds. */
    clipsOf(scene) { return scene ? Array.from(scene.querySelectorAll(MEDIA_PLAYED)).filter(media => !media.classList.contains('slide-bg-video')) : []; },   // (a background loop never ends: the voice never waits for it)
    /** How the slide's own clips and the voice share the sound (data-narration-media): "duck" (the default: the clips go quiet while the
        voice speaks), "pause" (the voice waits while a clip plays) or "both" (nothing is changed). */
    policyOf(scene) { const value = scene && scene.getAttribute('data-narration-media'); return value === 'pause' || value === 'both' ? value : 'duck'; },
    /** Applies the slide's policy now; true when the voice waits for a clip (nothing else advances meanwhile). */
    shareSound() {
      const policy = this.policyOf(this.scene), clips = this.clipsOf(this.scene);
      const speaking = (!!this.audio || (!!this.tts && !this.ttsDone)) && !this.paused && !this.finished && !this.audioDone && !this.waiting;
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
      if (clicksLeft() <= 1 || (narratedLesson.holdsAnswer() && state.step >= narratedLesson.answerStep(this.scene))) return;   // (a quiz shows its right answer only after the viewer's answer, but its answers may appear step by step)
      this.pressed++;
      goNext();
    },
    /** The slide is over: the clicks not shown yet come, then the next slide (at the end of the talk: it stops). */
    advance() {
      let guard = 0;
      while (clicksLeft() > 1 && guard++ < 60) goNext();
      const before = state.currentIndex;
      if (deck.classList.contains('is-video-export')) { const next = nextPlayedIndex(before); if (next >= 0) goToSlide(next); }   // (a video leaves break slides out)
      else goNext();
      if (state.currentIndex !== before) return;
      this.stop(narratedLesson.on ? '' : 'narrated.done');
      if (narratedLesson.on) narratedLesson.showSummary();   // (the end of a lesson: how it went)
    },
    /** The browser refused to play the sound (no click before it): back to the Start screen. */
    blocked() {
      this.stop();
      showToast(ui('narrated.blocked'));
      this.showStart();
    },
    /** Pauses or resumes the narrated play (the sound and the clock), and says so on screen. */
    togglePause() {
      if (!this.on) return;
      this.paused = !this.paused;
      this.lastTick = performance.now();
      if (this.paused) this.restoreClips();
      if (this.tts && !this.ttsDone) { if (this.paused) speech.stop(); else this.speakFrom(this.ttsAt); }   // (a voice cannot pause everywhere: the sentence starts again)
      if (this.audio) {
        if (this.paused) this.audio.pause();
        else if (!this.waiting) { const again = this.audio.play(); if (again && again.catch) again.catch(() => {}); }   // (Voice waits: it plays when the wait ends)
      }
      this.showStatus(this.paused ? ui(matchMedia('(pointer: coarse)').matches ? 'narrated.pausedTouch' : 'narrated.paused') : '');
    },

    /** The words of the captions at this second, in a box at the bottom of the slide (the look of the captions of a video). */
    showCaptions(position) {
      if (!this.cues.length || this.captionsHidden) { this.display(''); return; }
      this.display(this.cues.filter(cue => position >= cue.start && position < cue.end).map(cue => cue.text).join('\n'));
    },
    /** Shows a caption here and in the audience window (nothing when it is already shown). */
    display(text) {
      if (text === this.shown) return;
      this.shown = text;
      sendToPeer('caption', { text, hold: true });   // (the audience window shows the same words)
      mediaCaptions.setExtra(text);   // (one caption region: the clips' words and the narration's share the box of the stage)
    },
    /** The pause note (empty text: gone). */
    showStatus(text) {
      if (!this.statusBox && !text) return;
      if (text) deck.querySelectorAll('.toast').forEach(old => old.remove());   // (the pause note takes the place of a message still showing)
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
      deck.classList.toggle('is-narrated-paused', !!text);   // (the controls bar's button shows Play)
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
      box.innerHTML = '<h2></h2><p class="narrated-start-facts"></p><p></p><button type="button">' + uiIcon('play') + '<span></span></button>';
      box.querySelector('h2').textContent = shownTitle();
      box.querySelector('.narrated-start-facts').textContent = this.facts();
      box.querySelector('p:not(.narrated-start-facts)').textContent = ui('narrated.startNote');
      const button = box.querySelector('button'), label = button.querySelector('span');
      label.textContent = ui('narrated.start');
      const saved = narratedLesson.resumePoint();   // (a viewer who left earlier: continue where they left off, or start over)
      button.addEventListener('click', () => { if (saved) narratedLesson.resume(saved); this.start(); });
      if (saved) {
        box.querySelector('p:not(.narrated-start-facts)').textContent = ui('narrated.startNoteResume') + ' ' + ui('lesson.resumeQuestion', { slide: saved.slide, total: saved.total });   // (no "press Start": the buttons are Resume and Start over)
        const thumb = document.createElement('div'), still = document.createElement('div');   // (the slide where the viewer left off, small, above Resume; at its start: a quiz's answer is not given away)
        thumb.className = 'narrated-start-thumb still-slide';
        still.className = 'narrated-start-thumb-stage';
        runSafely('resume picture', () => { still.appendChild(makeStillCopy(saved.index, 0)); thumb.appendChild(still); button.before(thumb); });
        label.textContent = ui('lesson.resume');
        const again = document.createElement('button');
        again.type = 'button';
        again.className = 'is-secondary';
        again.textContent = ui('lesson.startOver');
        again.addEventListener('click', () => narratedLesson.startOver(true));
        button.after(again);
      }
      deck.appendChild(box);
      this.behindStart = holdBehind(box);   // (aria-modal: Tab never reaches the slides or the controls behind it)
      button.focus();
    },
    /** The Start screen's facts line: about how long, how many slides, how many quizzes ("About 3 min · 26 slides · 1 quiz"). */
    facts() {
      const shown = scenes.filter((scene, index) => !isBackupSlide(index) && !isSkipped(scene));
      const seconds = shown.reduce((sum, scene) => sum + (parseFloat(scene.getAttribute('data-narration-length')) || parseFloat(scene.getAttribute('data-estimate')) || 0), 0);
      const quizzes = shown.filter(scene => narratedLesson.quizOf(scene)).length;
      return [seconds ? ui('narrated.factMinutes', { minutes: Math.max(1, Math.round(seconds / 60)) }) : '', ui(shown.length === 1 ? 'narrated.factSlide' : 'narrated.factSlides', { count: shown.length }),
        quizzes ? ui(quizzes === 1 ? 'narrated.factQuiz' : 'narrated.factQuizzes', { count: quizzes }) : ''].filter(Boolean).join(' \u00b7 ');
    },
    behindStart: [],      // what the Start screen made inert
    /** Removes the Start screen of a narrated copy. */
    closeStart() {
      if (this.startBox) { this.startBox.remove(); this.startBox = null; }
      releaseBehind(this.behindStart);
      this.behindStart = [];
    },
    /** The key handler asks first: true when the key was used here (the Start screen has its button, Space pauses, Esc stops, C the captions). */
    onKey(event) {
      if (this.startBox) {
        if (event.key === 'Escape') { event.preventDefault(); this.closeStart(); narratedLesson.begin(); showToast(ui(this.stoppedKey())); }
        return true;
      }
      if (narratedTranscript.onKey(event) || narratedLesson.onKey(event)) return true;   // (the transcript panel, a quiz's answers)
      if (event.ctrlKey || event.altKey || event.metaKey || textEditor.isTyping() || (document.activeElement && document.activeElement.matches('input, textarea, select, [contenteditable]'))) return false;   // (a field, also of the presenter view, keeps Space and C)
      if (!this.on) {   // (a narrated copy stopped with Esc: Space plays again from here)
        if (event.key === ' ' && deck.hasAttribute('data-narrated') && !sync.isAudience && !(document.activeElement && document.activeElement.closest('button, a, [role=button]'))) { event.preventDefault(); if (!event.repeat) this.start(); return true; }
        return false;
      }
      if (event.key === ' ') { event.preventDefault(); if (!event.repeat) this.togglePause(); return true; }
      if (event.key === 'Escape') { event.preventDefault(); this.stop(this.stoppedKey()); return true; }
      if ((event.key === 'c' || event.key === 'C') && (this.cues.length || this.tts)) { event.preventDefault(); this.toggleCaptions(); return true; }
      return false;
    },
    /** Shows or hides the narration's captions (C, or the mini player's CC). */
    toggleCaptions() {
      this.captionsHidden = !this.captionsHidden;
      if (this.tts) this.display(this.captionsHidden ? '' : (this.tts[this.ttsAt] || {}).text || '');
      else if (this.captionsHidden) this.display('');
      this.renderPlayer();
    },
    /** The next speed (1×, 1.25×, 1.5×, then 1× again): the voice, the clock of a silent slide and a spoken narration follow. */
    nextSpeed() {
      this.speed = this.SPEEDS[(this.SPEEDS.indexOf(this.speed) + 1) % this.SPEEDS.length];
      if (this.audio) this.audio.playbackRate = this.speed;
      if (this.on && !this.paused && this.tts && !this.ttsDone) this.speakFrom(this.ttsAt);   // (a voice takes a new rate from its next sentence: this one again)
      this.renderPlayer();
    },
    /** The mini player of a narrated copy: the controls bar (it shows on a mouse move or a tap) gets CC and a speed button beside ▶. */
    buildPlayer() {
      const make = (id, label, run) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.id = id;
        button.setAttribute('aria-label', label);
        button.title = label;
        button.addEventListener('click', event => { if (event.detail) button.blur(); run(); });
        return button;
      };
      const captions = make('btnNarratedCaptions', ui('narrated.captionsButton'), () => this.toggleCaptions());
      captions.textContent = 'CC';
      const speed = make('btnNarratedSpeed', ui('narrated.speedButton'), () => this.nextSpeed());
      byId('btnNarrated').after(captions, speed);
      this.renderPlayer();
    },
    /** The mini player's buttons say their state: captions on, the speed. */
    renderPlayer() {
      const captions = byId('btnNarratedCaptions'), speed = byId('btnNarratedSpeed');
      if (captions) captions.setAttribute('aria-pressed', String(!this.captionsHidden));
      if (speed) speed.textContent = this.speed.toLocaleString(document.documentElement.lang || undefined) + '×';
    },
    /** At start-up: a narrated copy (data-narrated), or the editor's Play narrated tab (#slide?narrated=1), shows the Start screen. */
    setUp() {
      const asked = deck.hasAttribute('data-narrated') || /[?&]narrated\b/.test(location.hash + location.search);
      if (deck.hasAttribute('data-narrated') && !sync.isAudience) this.buildPlayer();
      if (asked && !sync.isAudience && this.hasAny()) this.showStart();
    },
  };

  /* ---- Branching lessons: extra help after a quiz answer ----
     An answer of a quiz may carry data-branch="slide-name": in a narrated copy, after the viewer's answer and Continue, the lesson
     shows that slide (the extra help) and then goes on after the quiz. Extra help is one slide, or a few in a row: the slide
