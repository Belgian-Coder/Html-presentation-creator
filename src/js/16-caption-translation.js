//@ Section 16: downloadWatch (an on-device download's progress, stall and failure, for captions and the editor's AI) and captionTranslation (live captions translated on this computer by the browser's Translator).
//@ uses: CONFIG, ui, showToast, runSafely, downloadStep, downloadNoteKey, downloadNeedsRetry, presenter, deckLanguages, LANGUAGE_NAMES, liveCaptions, captionBase, captionTargetChoices, captionTargets, captionPairLines, modelApiOf, modelAnswerState, modelLanguageTries (from 01-config, 02-state, 03-helpers, 03c-interface, 04-texts, 04b-languages, 10-timer, 13-settings-panel, 16-caption-helpers, 16-live-captions, 16-microphone, 16-voice-follow, 16-model-helpers, 16-on-device-models, 03-helpers-data)
//@ where: shared
  /* ---- Translated live captions (Chrome 144+ and Edge 148+ on a computer) ----
     The presenting window translates the caption line as it grows (the words still being spoken too) with the browser's Translator,
     on this computer: a language pair is downloaded once by the browser, then works offline. One round translates the line as it is
     into every language; when it is done, the next round takes the line as it is then (a round of an older line is dropped), so the
     translation follows the voice closely. Each round's result is a pair (the words and their translations): liveCaptions shows them
     together (captionView). The translations go with the `caption` message ({ text, lang, lines: [{ lang, text }], only, listening }). */
  /* ---- On-device downloads followed (a speech language, a translation pair, an AI model of the editor) ----
     The browser downloads these itself, through its own connection: a company network or proxy may block it, and then the download
     often hangs without an error. downloadWatch keeps each one's state (downloadStep, 16-caption-helpers): its share, a stall (no
     progress for CONFIG.captions.stallMs) and a failure, so the window can say so in plain words and offer Try again. */
  const downloadWatch = {
    items: new Map(),     // id -> { state, onChange, controller (aborts the try that a new one replaces) }
    timer: 0,

    /** Starts following a download (a try already followed under `id` is dropped); onChange() redraws. Returns { signal, monitor (for create()), progress(share), done(), fail(error), current() }. */
    begin(id, onChange, stallMs = CONFIG.captions.stallMs) {
      const old = this.items.get(id);
      if (old) old.controller.abort();
      const entry = { state: downloadStep(null, { type: 'start' }, Date.now(), stallMs), onChange, stallMs, controller: new AbortController() };
      this.items.set(id, entry);
      this.tickSoon();
      const step = event => {
        if (this.items.get(id) !== entry) return;
        entry.state = downloadStep(entry.state, event, Date.now(), stallMs);
        if (entry.state.phase === 'done') this.items.delete(id);
        if (entry.state.phase === 'downloading') this.tickSoon();   // (going on after a stall: a second stall is noticed too)
        runSafely('download', onChange);
      };
      return {
        signal: entry.controller.signal,
        monitor: monitor => monitor.addEventListener('downloadprogress', event => step({ type: 'progress', share: event.total > 1 ? event.loaded / event.total : event.loaded })),
        progress: share => step({ type: 'progress', share }),
        done: () => step({ type: 'done' }),
        fail: error => step({ type: 'fail', error }),
        current: () => this.items.get(id) === entry,
      };
    },
    /** The state of the download followed under `id` ({ phase, share, reason, detail }), or null. */
    state(id) { const entry = this.items.get(id); return entry ? entry.state : null; },
    /** The note of a download in plain words ('' when none): its progress, a stall or a failure with what to try. */
    note(id) {
      const state = this.state(id), key = downloadNoteKey(state);
      return key ? ui(key, { percent: Math.round(state.share * 100), reason: state.detail }) : '';
    },
    /** True when the download stalled or failed: Try again is offered. */
    needsRetry(id) { return downloadNeedsRetry(this.state(id)); },
    /** Forgets a download (its language or model was let go). */
    forget(id) { const entry = this.items.get(id); if (entry) { entry.controller.abort(); this.items.delete(id); } },
    /** Looks every second for a download without progress (then it is said to be stuck) while one runs. */
    tickSoon() {
      if (this.timer) return;
      this.timer = setInterval(() => {
        const running = [...this.items.values()].filter(entry => entry.state.phase === 'downloading');
        if (!running.length) { clearInterval(this.timer); this.timer = 0; return; }
        running.forEach(entry => {
          entry.state = downloadStep(entry.state, { type: 'tick' }, Date.now(), entry.stallMs);
          if (entry.state.phase === 'stalled') runSafely('download', entry.onChange);
        });
      }, 1000);
    },
  };

  const captionTranslation = {
    items: {},            // code -> { state, raw (the browser's own answer), from (the source code it answered for), translator, pending (the promise while it is made), waiting (it needs a click to be made), failures (translations failed in a row) }
    checkedFor: '',       // the spoken language the states belong to
    checkedAt: 0,
    pair: null,           // the last round done: { source (the line it translated), lines: [{ lang, text }], at (when that line was heard) }
    line: 0,              // counts the caption lines (a round of an older line is dropped)
    wanted: '',           // the line to translate next ('' nothing new)
    wantedAt: 0,
    busy: false,          // a round runs
    roundTimer: 0,
    armed: false,         // the next click or key press makes the translators that wait for one

    /** The browser's Translator under whichever name it has (Translator, ai.translator, translation.createTranslator: modelApiOf), or null. */
    api() { return modelApiOf(typeof self !== 'undefined' ? self : window, 'translator'); },
    /** True when this browser can translate on the device. */
    supported() { return !!this.api(); },
    /** The language the speech is in. */
    source() { return captionBase(liveCaptions.language()); },
    /** The languages one can pick: nl, fr, en and the deck's languages, without the one spoken. */
    choices() { return captionTargetChoices(this.source(), [deckLanguages.originalCode, ...deckLanguages.list().map(entry => entry.code)]); },
    /** The languages picked (at most CONFIG.captions.maxTargets). */
    targets() { return captionTargets(this.source(), liveCaptions.saved().targets, this.choices(), CONFIG.captions.maxTargets); },
    /** The language name of a code (the code when unknown). */
    nameOf(code) { return LANGUAGE_NAMES[code] || code; },
    /** The state record of one translation language (made when first asked). */
    item(code) { return this.items[code] || (this.items[code] = { state: '', raw: undefined, from: '', translator: null, waiting: false, failures: 0 }); },
    /** The languages picked whose translator is ready (the ones a caption can wait for). */
    ready() { return this.targets().filter(code => this.item(code).translator); },

    /** Asks the browser, for each language one can pick, whether the pair is on this computer (available), can be downloaded, or not at all
        (base codes first, 'nl' before 'nl-BE'; an answer it does not know, or a throw, is 'unknown': Try to download is offered). */
    async check() {
      const api = this.api();
      if (!api) return;
      const source = this.source();
      if (this.checkedFor !== source) { Object.entries(this.items).forEach(([code, item]) => { if (item.translator && item.translator.destroy) item.translator.destroy(); downloadWatch.forget('tr-' + code); }); this.items = {}; }
      this.checkedFor = source;
      this.checkedAt = Date.now();
      await Promise.all(this.choices().map(async code => {
        const item = this.item(code);
        if (item.translator || item.pending) return;
        let raw, state = '', from = source;
        for (const tag of modelLanguageTries(liveCaptions.language())) {   // ('nl', then 'nl-BE' when the base code gets no clear yes)
          try { raw = await api.availability({ sourceLanguage: tag, targetLanguage: code }); } catch (error) { raw = error; }
          state = modelAnswerState(raw, location.protocol === 'file:');
          from = tag;
          if (state !== 'unavailable' && state !== 'unknown') break;
        }
        if (item.translator || item.pending) return;   // (made meanwhile, by a click)
        Object.assign(item, { raw, state, from });
      }));
      if (this.source() !== source) return;
      this.warm();
      captionControls.render();
    },
    /** Makes the translator of every chosen language that has none: at once when the browser says it is on this computer, else at the
        next click or key press (the browser says "downloadable" for every pair this page has not used yet, also a downloaded one, and
        makes it only after a click: a chosen language is never left out). The browser makes ONE such pair per click (also a downloaded
        one), so a click makes one and the others wait for the next clicks. */
    warm() {
      let clicked = !!(navigator.userActivation && navigator.userActivation.isActive);   // (a click just now, e.g. on Live captions)
      this.targets().forEach(code => {
        const item = this.item(code);
        if (item.translator || item.pending || downloadWatch.needsRetry('tr-' + code)) return;   // (a stuck or failed download waits for Try again: never retried at every key press)
        if (item.state === 'available') this.prepare(code);
        else if (['downloadable', 'downloading', 'unknown'].includes(item.state)) {
          if (clicked) { clicked = false; this.prepare(code); }   // (this click's one pair)
          else { item.waiting = true; this.armClick(); }
        }
      });
    },
    /** Waits for the next click or key press anywhere, then makes ONE translator that waits for one (the browser makes one new pair per
        click); the next waits for the next click, and the captions card and presenter view say so with its Download button. */
    armClick() {
      if (this.armed) return;
      this.armed = true;
      const run = event => {
        if (event.type === 'keydown' && /^(Shift|Control|Alt|Meta|AltGraph|CapsLock|Escape)$/.test(event.key)) return;   // (these keys let the browser start nothing)
        if (event.target && event.target.closest && event.target.closest('.captions-target, #btnResetVoice')) return;   // (perhaps to take this language away: no download from that press)
        this.armed = false;
        ['pointerdown', 'keydown'].forEach(type => document.removeEventListener(type, run, true));
        const next = this.targets().find(code => this.item(code).waiting);
        if (next) this.prepare(next);
        if (this.targets().some(code => this.item(code).waiting)) this.armClick();
        captionControls.render();
      };
      ['pointerdown', 'keydown'].forEach(type => document.addEventListener(type, run, true));
    },
    /** Start-up: with caption languages chosen in this browser, asks the browser about them now and waits for the first clicks or key
        presses (e.g. → on the title slide), so the translators are made before the captions start; never in an audience or extra window. */
    armAtStart() {
      if (sync.isAudience || sync.view || !this.supported() || !liveCaptions.isSupported()) return;
      const saved = liveCaptions.saved().targets;
      if (!Array.isArray(saved) || !saved.length) return;
      setTimeout(() => this.check().catch(() => {}), 0);   // (after the first slide is up: the answers come in the background)
    },
    /** Makes the translator of a language (a download needs a click first: call it from one, create() is called before anything is awaited); shows
        the progress, a stall and a failure (downloadWatch). `again`: Try again, a stuck try is dropped. Resolves when done. */
    prepare(code, again) {
      const item = this.item(code), source = this.source(), from = item.from || source;   // (the code the browser said yes to: 'nl', rarely 'nl-BE')
      if (item.translator || (item.pending && !again)) return item.pending || Promise.resolve();
      if (!['available', 'downloadable', 'downloading', 'unknown'].includes(item.state) && !again) return Promise.resolve();
      item.waiting = false;
      const downloading = item.state !== 'available', id = 'tr-' + code;
      const watch = downloading ? downloadWatch.begin(id, () => captionControls.render()) : null;   // (its progress redraws the state only: never the captions, an old line would come back)
      let created;
      try {
        created = this.api().create({ sourceLanguage: from, targetLanguage: code, signal: watch ? watch.signal : undefined, monitor(monitor) { if (watch) watch.monitor(monitor); } });
      } catch (error) { created = Promise.reject(error); }
      if (downloading) item.state = 'downloading';
      const done = item.pending = created.then(translator => {
        if (this.source() !== source || this.items[code] !== item || item.pending !== done) { if (translator.destroy) translator.destroy(); return; }
        if (watch && !watch.current()) { if (translator.destroy) translator.destroy(); return; }   // (Try again replaced this try and aborted its signal: its translator is of no use)
        if (watch) watch.done(); else downloadWatch.forget(id);   // (ready: no note. Never abort this try's own signal: it is the translator's too, and would end it at once)
        if (item.translator) { if (translator.destroy && translator !== item.translator) translator.destroy(); return; }   // (an older try that came in after all)
        item.translator = translator;
        item.failures = 0;
        item.state = 'available';
        if (liveCaptions.on && liveCaptions.shown && performance.now() - liveCaptions.heardAt < CONFIG.captions.hideAfterMs) this.request(liveCaptions.shown);   // (the line on show is translated now, also into this language: it never waits for the next words)
        if (downloading) showToast(ui('captions.translate.ready', { language: this.nameOf(code) }));
      }, error => {
        if (this.source() !== source || this.items[code] !== item || item.pending !== done) return;
        if (watch && !watch.current()) return;   // (Try again replaced this try)
        item.state = 'downloadable';
        if (error && error.name === 'NotAllowedError') {   // (no click yet: made at the next click or key press, never left out)
          if (watch) downloadWatch.forget(id);
          if (this.targets().includes(code)) { item.waiting = true; this.armClick(); }
        } else (watch || downloadWatch.begin(id, () => captionControls.render())).fail(error);   // (a real failure: said in plain words with Try again, never tried again at every key press)
      }).finally(() => { if (item.pending === done) item.pending = null; captionControls.render(); liveCaptions.resend(); });
      captionControls.render();
      return done;
    },
    /** A language ticked or unticked (from a click: a download may start here). */
    choose(code, on) {
      const now = this.targets().filter(target => target !== code);
      liveCaptions.save({ targets: on ? now.concat(code) : now });
      if (on) this.prepare(code);
      captionControls.render();
      liveCaptions.resend();
    },
    /** A new caption line: no old translated words; a round still running for the old line is dropped when it ends. */
    reset() {
      this.line++;
      this.pair = null;
      this.wanted = '';
      clearTimeout(this.roundTimer);
      this.roundTimer = 0;
    },
    /** The line heard so far (the words still being spoken too): translated soon, in one round for every language (a short wait gathers quick changes). */
    request(text) {
      if (!text || !this.ready().length) return;
      this.wanted = text;
      this.wantedAt = performance.now();
      if (!this.busy && !this.roundTimer) this.roundTimer = setTimeout(() => this.round(), CONFIG.captions.translateInterimMs);
    },
    /** Translates the wanted line into every ready language; keeps the pair (unless a new line began meanwhile; a language that failed this
        round keeps its last words: captionPairLines), shows it and starts the next round when the line grew. */
    round() {
      this.roundTimer = 0;
      const source = this.wanted, at = this.wantedAt, line = this.line, codes = this.ready();
      if (!source || !codes.length) return;
      this.wanted = '';
      this.busy = true;
      Promise.all(codes.map(code => this.translateOne(code, source))).then(results => {
        this.busy = false;
        if (this.wanted && !this.roundTimer) this.roundTimer = setTimeout(() => this.round(), CONFIG.captions.translateInterimMs);   // (the line grew meanwhile)
        if (line !== this.line) return;   // (a new line started meanwhile: these words are gone from the original too)
        const lines = captionPairLines(codes, results, this.pair && this.pair.lines);
        if (lines.length) { this.pair = { source, lines, at }; liveCaptions.resend(); }
      });
    },
    /** One translation of a round: { lang, text }, or null when it failed or took longer than CONFIG.captions.translateTimeoutMs (a round
        never hangs). A translator that fails twice in a row is let go and made again (the browser may have closed it): the captions go on. */
    translateOne(code, text) {
      const item = this.item(code), translator = item.translator;
      let timer = 0;
      const late = new Promise((resolve, reject) => { timer = setTimeout(() => reject(new Error('timeout')), CONFIG.captions.translateTimeoutMs); });
      return Promise.race([Promise.resolve().then(() => translator.translate(text)), late]).then(words => {
        item.failures = 0;
        return { lang: code, text: String(words || '') };
      }, () => {
        if (item.translator === translator && this.items[code] === item && ++item.failures >= 2) {   // (not when the languages changed meanwhile)
          item.translator = null;
          item.failures = 0;
          item.state = 'available';   // (it was made before: made again at once, no click or download needed)
          runSafely('translator', () => translator.destroy && translator.destroy());
          if (this.targets().includes(code)) this.prepare(code);
        }
        return null;
      }).finally(() => clearTimeout(timer));
    },
  };

