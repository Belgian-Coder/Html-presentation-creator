//@ Section 16: narratedPlay (play a narrated copy: recorded or spoken narration, captions, click steps).
//@ uses: narratedLesson, CONFIG, state, deck, showToast, sync, clicksLeft, goNext, speech, speechScript, readAloud, deckLanguages, KEYS, isBlank, setBlank, ink, pointerTools, liveCamera, talkEnd, viewerKeys, audienceNotebook, slideJump, uiIcon, byId, markInterface (from 16-lesson-paths, 01-config, 02-state, 03c-interface, 05-sync, 10-timer, 16c-read-aloud, 04b-languages, 09-controls-input, 09-controls-bar, 07-fx-live-camera, 08-talk-end, 21b-viewer-keys, 16c-notebook, 09-controls-modal, 03b-icons, 08-navigation-2, 09-controls-ink, 09-controls-pointer)
//@ where: shared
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
    /** Starts the narration, or stops it when it plays. */
    toggle() { if (this.on) this.stop('narrated.stopped'); else this.start(); },
    /** The controls bar's play / pause: pauses or goes on while it plays; in a narrated copy that was stopped (Esc), plays again from this slide. */
    pressButton() { if (this.on) this.togglePause(); else if (deck.hasAttribute('data-narrated')) this.start(); },
    /** The message of Esc: in a narrated copy, how to go on (Space or ▶). */
    /** The interface key for a text that has a Touch wording (key + 'Touch') for screens without a keyboard. */
    keyForDevice(key) { return isTouchScreen() ? key + 'Touch' : key; },
    /** The interface text key of the toast shown when the narration stops (a narrated copy has its own). */
    stoppedKey() { return deck.hasAttribute('data-narrated') ? this.keyForDevice('narrated.stoppedCopy') : 'narrated.stopped'; },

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
      showToast(ui(this.keyForDevice('narrated.playing')) + (fallback ? ' ' + ui('narrated.otherLanguage', { language: languageNameInInterface(deckLanguages.narrationCode(fallback)) }) : ''));
      const toast = deck.querySelector(':scope > .toast:last-of-type');
      if (toast) { toast.classList.add('is-low'); setTimeout(() => { if (toast.isConnected) fadeOut(toast); }, 3000); }   // (low, above the controls bar: never over the slide's eyebrow or title; gone after 3 s, so it never stays over an answer)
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
      captionStage.paint();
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
      const answered = narratedLesson.on && !!narratedLesson.answerFor(scene);   // (an answered quiz reached again: quiet beside its feedback; a press on a transcript line still plays)
      this.finished = answered;
      this.audioDone = answered;
      this.gapMs = 0;
      this.silentMs = 0;
      this.due = 0;
      this.pressed = this.lastStep = state.step;   // (reached with Back: its clicks are shown already)
      if (deckLanguages.narrationFallback(scene) && !this.fallbackSaid) { this.fallbackSaid = true; showToast(ui('narrated.otherLanguage', { language: languageNameInInterface(deckLanguages.narrationCode(scene)) })); }   // (no narration in the language shown: the original's plays; said once a run)
      const name = scene.getAttribute('data-narration');
      let length = parseFloat(scene.getAttribute('data-narration-length')) || 0;
      if (name) {
        const audio = this.audio = this.player || (this.player = new Audio());   // (one element for every slide: iOS lets only the one a press started play again)
        audio.preload = 'auto';
        const current = () => this.audio === audio && this.scene === scene;
        audio.onended = () => { if (current()) this.audioDone = true; };
        audio.onerror = () => { if (current()) { this.audio = null; this.silentMs = 0; } };   // (a sound that cannot play: the slide waits like a silent one)
        audio.onloadedmetadata = () => { if (current() && Number.isFinite(audio.duration) && audio.duration > 0) this.plan = this.planOf(scene, audio.duration); };   // (the decoded length counts, not the one written down)
        audio.src = String(assetUrl(name));
        audio.playbackRate = this.speed;
        const started = answered ? null : audio.play();
        if (started && started.catch) started.catch(error => { if (this.audio === audio && error && error.name === 'NotAllowedError') this.blocked(); });
      } else if (scene.getAttribute('data-narration-tts') && speech.supported()) {
        this.tts = speechScript(scene.getAttribute('data-narration-tts'), stepsOf(scene));
        this.ttsAt = answered ? this.tts.length : 0;
        this.ttsDone = answered || !this.tts.length;
        this.plan = { steps: [], length: 0 };   // (the sentences press the click steps)
        this.cues = [];
        if (!answered) this.speakFrom(0);
        return;
      } else length = parseInt(scene.getAttribute('data-estimate'), 10) || this.DEFAULT_SECONDS;
      this.plan = this.planOf(scene, length);
      this.cues = this.cuesOf(scene);
    },
    /** The spoken narration from sentence `from`: each sentence shows its click step and its words as the caption. */
    speakFrom(from) {
      const scene = this.scene, sentences = this.tts.slice(from);
      this.ttsDone = false;
      if (this.waiting) return;   // (Voice waits: it speaks when the wait ends)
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
          narratedTranscript.speaking(scene, sentence.text, this.ttsAt);
        },
        onWord: (at, index, length) => { if (this.scene === scene && this.tts && this.tts[from + at]) captionStage.sayWord(this.tts[from + at].text, index, length); },   // (an upright phone: the word being said is underlined)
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
      narratedLesson.showRightCard(currentScene());
      if (narratedLesson.on && narratedLesson.box && !narratedLesson.box.hidden) narratedLesson.drawChoices();   // (an answer that came by its click joins a phone's big answers)
      if (!this.on || this.scene !== currentScene()) return;
      if (state.step < this.lastStep) this.restartSlide();
      this.lastStep = state.step;
      this.pressed = Math.max(this.pressed, state.step);
    },
    /** The narration of this slide from its start (its click steps already shown stay). */
    restartSlide() {
      if (this.paused) { this.paused = false; this.showStatus(''); }   // (first: a spoken narration starts again too)
      if (this.tts) { this.ttsAt = 0; this.speakFrom(0); }
      if (this.audio) { this.audio.currentTime = 0; if (!this.waiting) { const again = this.audio.play(); if (again && again.catch) again.catch(() => {}); } }   // (Voice waits: it plays when the wait ends)
      this.audioDone = false;
      this.finished = false;
      this.gapMs = 0;
      this.silentMs = 0;
      this.due = 0;
      this.pressed = state.step;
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
      captionStage.keep();   // (a clip's words came or went: the small box shows them, the stage gives way)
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
        captionStage.follow(position);   // (an upright phone: the word due now is underlined)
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
      if (policy !== 'pause' || (!this.audio && !this.tts)) return false;
      const clipPlaying = clips.some(media => !media.paused && !media.ended && !media.loop && !media.error);   // (a looping or failed clip never ends: not waited for)
      if (clipPlaying && !this.waiting) { this.waiting = true; if (this.audio) this.audio.pause(); else speech.stop(); }
      else if (!clipPlaying && this.waiting) {
        this.waiting = false;
        if (this.paused) return false;
        if (this.tts) { if (!this.ttsDone) this.speakFrom(this.ttsAt); }
        else if (!this.audioDone) { const again = this.audio.play(); if (again && again.catch) again.catch(() => {}); }
      }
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
        else if (!this.waiting && !this.audioDone) { const again = this.audio.play(); if (again && again.catch) again.catch(() => {}); }   // (Voice waits: it plays when the wait ends)
      }
      dropToasts();   // ("Playing with narration. Space pauses" never stays up after the state changed)
      this.showStatus(this.paused ? ui(this.keyForDevice('narrated.paused')) : '');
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
      captionStage.paint();   // (an upright phone: the caption stage shows or hides with the captions)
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
      if (slidesNotEnglish()) box.querySelector('h2').setAttribute('lang', shownLanguage());   // (round 252: the deck's title is slide words, in the English Start screen)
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
      if (settingsPanel.isOpen()) return false;   // (its own keys: Esc closes it, Space presses its buttons)
      if (narratedTranscript.onKey(event) || narratedLesson.onKey(event)) return true;   // (the transcript panel, a quiz's answers)
      if (event.ctrlKey || event.altKey || event.metaKey || textEditor.isTyping() || (document.activeElement && document.activeElement.matches('input, textarea, select, [contenteditable]'))) return false;   // (a field, also of the presenter view, keeps Space and C)
      if (!this.on) {   // (a narrated copy stopped with Esc: Space plays again from here)
        if (event.key === ' ' && deck.hasAttribute('data-narrated') && !sync.isAudience && !(document.activeElement && document.activeElement.closest('button, a, [role=button]'))) { event.preventDefault(); if (!event.repeat) this.start(); return true; }
        return false;
      }
      if (event.key === ' ' && document.activeElement && document.activeElement.matches(':is(button, summary):focus-visible')) return true;   // (the button the keyboard is on is pressed; Space presses no link, and a picture would only miss the pause)
      if (event.key === ' ') { event.preventDefault(); if (!event.repeat) this.togglePause(); return true; }
      if (event.key === 'Escape') { event.preventDefault(); this.stop(this.stoppedKey()); return true; }
      if ((event.key === 'c' || event.key === 'C') && (this.cues.length || this.tts)) { event.preventDefault(); this.toggleCaptions(); return true; }
      return false;
    },
    /** The voice reads the sentence it was in again (a new rate, or the page back from the browser's back-forward cache, where its voice was stopped). */
    speakAgain() { if (this.on && !this.paused && this.tts && !this.ttsDone) this.speakFrom(this.ttsAt); },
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
      this.speakAgain();   // (a voice takes a new rate from its next sentence: this one again)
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
      if (captions) { captions.setAttribute('aria-pressed', String(!this.captionsHidden)); captions.setAttribute('aria-label', captions.textContent + ' ' + ui('narrated.captionsButton')); }   // (the words on the button first: label in name)
      if (speed) speed.textContent = this.speed.toLocaleString(document.documentElement.lang || undefined) + '×';
      if (speed) speed.setAttribute('aria-label', speed.textContent + ' ' + ui('narrated.speedButton'));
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
