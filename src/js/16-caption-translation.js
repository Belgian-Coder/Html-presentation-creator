//@ Section 16: downloadWatch (an on-device download's progress, stall and failure, for captions and the editor's AI), captionTranslation (live captions translated on this computer by the browser's Translator) and captionControls (the captions state in Settings and the presenter view).
//@ uses: CONFIG, byId, ui, escapeHtml, showToast, runSafely, downloadStep, downloadNoteKey, downloadNeedsRetry, presenter, settingsPanel, deckLanguages, LANGUAGE_NAMES, liveCaptions, captionBase, captionTargetChoices, captionTargets, captionPairLines, captionStatusKey, captionNetKind, internetBadge, setInternetBadge, isOffline, microphone, voiceFollow, modelApiOf, modelAnswerState, modelLanguageTries, aiBrowserOf, modelSaysText, onDeviceModels (from 01-config, 02-state, 03-helpers, 03c-interface, 04-texts, 04b-languages, 10-timer, 13-settings-panel, 16-caption-helpers, 16-live-captions, 16-microphone, 16-voice-follow, 16-model-helpers, 16-on-device-models, 03-helpers-data)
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
        if (this.source() !== source) { if (translator.destroy) translator.destroy(); return; }
        if (watch && watch.current()) watch.done(); else downloadWatch.forget(id);   // (ready: no note. Never abort this try's own signal: it is the translator's too, and would end it at once; a newer try that still runs is dropped)
        if (item.translator) { if (translator.destroy && translator !== item.translator) translator.destroy(); return; }   // (an older try that came in after all)
        item.translator = translator;
        item.failures = 0;
        item.state = 'available';
        if (liveCaptions.on && liveCaptions.shown && performance.now() - liveCaptions.heardAt < CONFIG.captions.hideAfterMs) this.request(liveCaptions.shown);   // (the line on show is translated now, also into this language: it never waits for the next words)
        if (downloading) showToast(ui('captions.translate.ready', { language: this.nameOf(code) }));
      }, error => {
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
        if (item.translator === translator && ++item.failures >= 2) {
          item.translator = null;
          item.failures = 0;
          item.state = 'available';   // (it was made before: made again at once, no click or download needed)
          runSafely('translator', () => translator.destroy && translator.destroy());
          this.prepare(code);
        }
        return null;
      }).finally(() => clearTimeout(timer));
    },
  };

  /* ---- The captions control: state, download and languages in Settings › Live captions, and a row in the presenter view ---- */
  const captionControls = {
    refreshedAt: 0,

    /** Settings opened or redrawn: asks the browser again (at most every few seconds) so the real state shows, then draws (the Settings card
        too: the panel calls this just before it shows, and a card drawn only while open kept its first, hidden Download button). */
    refresh() {
      if (Date.now() - this.refreshedAt > 3000 || liveCaptions.checkedFor !== liveCaptions.language()) {
        this.refreshedAt = Date.now();
        if (liveCaptions.isSupported()) liveCaptions.checkLocal().then(() => captionTranslation.check());
      }
      this.renderSettings();
      this.renderPresenter();
    },
    /** Draws the caption translation state in Settings (when open) and the presenter view. */
    render() {
      if (settingsPanel.isOpen()) this.renderSettings();
      this.renderPresenter();
    },
    /** The state line of the speech recognition, for the language spoken (with its download's stall or failure in plain words: the browser tells no share). */
    stateText() {
      const note = downloadWatch.needsRetry('speech') ? downloadWatch.note('speech') : '';
      return ui(captionStatusKey(liveCaptions.machine), { language: liveCaptions.languageName() }) + (note ? ' ' + note : '');
    },
    /** The detail line under the speech state: what the browser said, in its own words ("Chrome says: unavailable for nl-BE, nl-NL, nl"); '' when it works on this computer. */
    detailText() {
      const local = liveCaptions.machine.local, browser = aiBrowserOf(navigator.userAgent).name || ui('models.theBrowser');
      if (local === 'available' || !liveCaptions.isSupported()) return '';
      if (!liveCaptions.canRunLocally()) return ui('models.noSpeechApi', { browser });
      return modelSaysText(browser, liveCaptions.answers.map(answer => ({ subject: answer.locale, raw: answer.raw })));
    },
    /** True while the speech language downloads and moves on (the button waits; a stuck or failed one offers Try again). */
    speechBusy() { const state = downloadWatch.state('speech'); return !!state && state.phase === 'downloading'; },
    /** True while the captions on this computer stopped by a failure and wait for Try again. */
    deviceFailed() { return liveCaptions.machine.deviceFailed && liveCaptions.machine.mode === 'none'; },
    /** The download button's text, or '' when there is nothing to download. The browser's own "downloading" (an earlier try, perhaps stuck) keeps the button usable. */
    downloadLabel() {
      const local = liveCaptions.machine.local, language = liveCaptions.languageName();
      if (this.deviceFailed()) return ui('captions.tryAgain');   // (private captions stopped: this button restarts them on this computer, never through the server)
      if (downloadWatch.needsRetry('speech') && local !== 'available') return ui('download.retryName', { name: language });
      if (this.speechBusy()) return ui('captions.downloading', { language });
      if (local === 'unknown') return ui('models.tryDownloadName', { name: language });   // (no clear answer: the download is tried, and the outcome said)
      return local === 'downloadable' || local === 'downloading' ? ui('captions.download', { language }) : '';
    },
    /** The chosen languages whose translator is not made and needs a click: waiting for one, stuck or failed. */
    translationsToGet() {
      return captionTranslation.supported() ? captionTranslation.targets().filter(code => {
        const item = captionTranslation.item(code);
        return !item.translator && (item.waiting || downloadWatch.needsRetry('tr-' + code) || (item.state === 'downloading' && !item.pending));
      }) : [];
    },
    /** The presenter view's download button: the speech language first (while it downloads, the translations that need a click), else the
        translations that need a click (one left: the button names it). */
    presenterLabel() {
      const speech = this.downloadLabel(), codes = this.translationsToGet();
      if (speech && !(this.speechBusy() && codes.length)) return speech;
      if (!codes.length) return '';
      return codes.length === 1 ? ui('download.translationNext', { code: codes[0].toUpperCase() }) : ui('download.translations', { list: codes.map(code => code.toUpperCase()).join(', ') });
    },
    /** A press on Download or Try again: everything that waits starts now, inside the click (the browser needs one), never after an await;
        a speech download that runs is left alone (a press never starts it again). */
    downloadAll() {
      if (this.deviceFailed()) { liveCaptions.feed({ type: 'retryDevice' }); return; }
      if (this.downloadLabel() && !this.speechBusy()) liveCaptions.install();
      this.translationsToGet().forEach(code => captionTranslation.prepare(code, true));
    },
    /** Wires the Settings parts once (the language boxes are drawn again on every render). */
    wireSettings() {
      byId('captionsState').parentNode.before(microphone.picker(false));   // the microphone choice, its level meter and its test (16-microphone)
      byId('btnCaptionsDownload').addEventListener('click', () => { if (this.deviceFailed()) liveCaptions.feed({ type: 'retryDevice' }); else liveCaptions.install(); });
      byId('captionsTranslatedOnly').addEventListener('change', event => { liveCaptions.save({ translatedOnly: event.target.checked }); liveCaptions.resend(); });
      byId('captionsSize').addEventListener('change', event => liveCaptions.setSize(event.target.value));   // (Caption timing and place: S, M, L, XL; the A- and A+ buttons and keys use the same setSize)
      byId('captionsRows').addEventListener('change', event => { liveCaptions.save({ rows: Number(event.target.value) }); liveCaptions.resend(); });   // (1 or 2 rows per language)
      voiceFollow.wireSettings();   // the spoken Next (16-voice-follow)
      const targets = byId('captionsTargets');
      targets.addEventListener('change', event => {
        const box = event.target.closest('input[data-target]');
        if (box) captionTranslation.choose(box.dataset.target, box.checked);
      });
      targets.addEventListener('click', event => {   // a language's Download or Try again: made now, inside the click (a language not chosen yet is chosen when there is room)
        const button = event.target.closest('button[data-get]');
        if (!button) return;
        const code = button.dataset.get, chosen = captionTranslation.targets();
        if (!chosen.includes(code) && chosen.length < CONFIG.captions.maxTargets) captionTranslation.choose(code, true);
        else captionTranslation.prepare(code, true);
      });
      const fold = byId('modelsFold');   // the On-device models list (16-on-device-models): asked when opened
      const label = fold.querySelector('summary');
      fold.addEventListener('toggle', () => { label.dataset.ui = fold.open ? 'models.hideList' : 'models.showList'; label.textContent = ui(label.dataset.ui); if (fold.open) onDeviceModels.show(byId('modelsList')); });   // (the label says what a press does)
    },
    /** Shows the live-caption state and the translation choices in Settings. */
    renderSettings() {
      const state = byId('captionsState');
      if (!state) return;
      state.hidden = !liveCaptions.isSupported();
      const text = this.stateText();
      if (state.textContent !== text) state.textContent = text;   // (a status line: a screen reader hears it again at each write)
      state.dataset.mode = liveCaptions.machine.mode;
      const download = byId('btnCaptionsDownload'), label = this.downloadLabel();
      download.hidden = !label;
      download.textContent = label;
      download.disabled = this.speechBusy();
      byId('captionsOn').checked = liveCaptions.on;
      byId('captionsSize').value = liveCaptions.sizeChoice();
      byId('captionsRows').value = String(liveCaptions.rowsChoice());
      setInternetBadge(byId('captionsOn').nextElementSibling.firstElementChild, captionNetKind(liveCaptions.machine));   // (on the words "Live captions")
      voiceFollow.renderSettings();
      this.renderTargets();
    },
    /** The languages to translate to, each with its state (and Download or Try again when it needs a click); the ones that cannot be used now are hidden with a note.
        The rows are drawn again only when their choices or buttons change; a progress only changes their note (a row never moves under the pointer). */
    renderTargets() {
      const box = byId('captionsTranslate'), reason = byId('captionsTranslateReason'), body = byId('captionsTranslateBody');   // (the reason why stands in the card, under its heading)
      if (!liveCaptions.isSupported() || !captionTranslation.supported()) {
        box.hidden = !liveCaptions.isSupported();
        body.hidden = true;
        reason.hidden = false;
        reason.textContent = ui('captions.translate.unsupported');
        return;
      }
      const chosen = captionTranslation.targets(), offline = isOffline(), hidden = [], said = [], notes = [], toGet = this.translationsToGet(), source = captionTranslation.source();
      const rows = captionTranslation.choices().map(code => {
        const item = captionTranslation.item(code), state = item.translator ? 'available' : item.state;
        if (!state) return '';
        if (state === 'unavailable' || state === 'blocked' || (offline && state !== 'available')) { hidden.push(captionTranslation.nameOf(code)); said.push({ subject: source + ' \u2192 ' + code, raw: item.raw }); return ''; }
        const on = chosen.includes(code), full = !on && chosen.length >= CONFIG.captions.maxTargets;
        const watched = downloadWatch.note('tr-' + code);
        notes.push(watched || ui('captions.translate.' + (on && item.waiting ? 'waiting' : state === 'downloading' ? 'downloadingBrowser' : state)));
        const retry = downloadWatch.needsRetry('tr-' + code), canGet = !item.translator && !item.pending && retry;   // (the switch downloads: a button only after a failure, Try again, or for a chosen one that waits for a click)
        const get = (on && toGet.includes(code)) || (canGet && !full) ? '<button type="button" data-get="' + escapeHtml(code) + '">' + escapeHtml(ui(retry ? 'download.retry' : state === 'unknown' ? 'models.tryDownload' : 'download.now')) + '</button>' : '';
        return '<div class="captions-target-row"><label class="check-field captions-target"><input type="checkbox" data-target="' + escapeHtml(code) + '"' + (on ? ' checked' : '') + (full ? ' disabled' : '') + '>' +
          '<span><b>' + escapeHtml(captionTranslation.nameOf(code)) + (state === 'available' ? '' : internetBadge('first')) + '</b><small></small></span></label>' + get + '</div>';
      }).join('');
      const list = byId('captionsTargets');
      if (list.innerHTML !== rows) list.innerHTML = rows;
      list.querySelectorAll('.captions-target small').forEach((small, i) => { if (small.textContent !== notes[i]) small.textContent = notes[i]; });
      body.hidden = !rows;
      box.hidden = !rows && !hidden.length;
      const only = byId('captionsTranslatedOnly');
      only.checked = !!liveCaptions.saved().translatedOnly;
      only.disabled = !chosen.length;
      const blocked = captionTranslation.choices().some(code => captionTranslation.item(code).state === 'blocked');
      reason.hidden = !hidden.length;
      const browser = aiBrowserOf(navigator.userAgent).name || ui('models.theBrowser');
      reason.textContent = blocked ? ui('captions.translate.blocked') : ui(offline ? 'captions.translate.hiddenOffline' : 'captions.translate.hidden', { list: hidden.join(', ') }) + (offline ? '' : ' ' + modelSaysText(browser, said));
    },

    /** The presenter view's captions row (shown while captions are on): the state, a download button, translated languages, Stop. */
    setUpPanel(panel) {
      panel.querySelector('.presenter-captions-download').addEventListener('click', event => { event.currentTarget.blur(); this.downloadAll(); });
      const stop = panel.querySelector('.presenter-captions-stop');
      stop.addEventListener('click', event => { event.currentTarget.blur(); liveCaptions.stop(); });
      const mic = microphone.picker(true);
      stop.before(mic);   // (the microphone can be changed during the talk)
      presenter.cleanups.push(() => microphone.pickers.delete(mic));
      const row = panel.querySelector('.presenter-captions-row');
      const label = row.querySelector('.presenter-prompter-label'), phoneLayout = matchMedia('(max-width: 699px), (orientation: portrait) and (pointer: coarse) and (max-width: 1100px)');
      const toggle = () => { row.classList.toggle('show-mic'); label.setAttribute('aria-expanded', String(row.classList.contains('show-mic'))); };
      const mark = () => {   // (a phone layout: the label is a button that opens the microphone list; wide: plain words)
        ['role', 'tabindex', 'aria-expanded'].forEach(name => label.removeAttribute(name));
        if (!phoneLayout.matches) return;
        label.setAttribute('role', 'button'); label.tabIndex = 0; label.setAttribute('aria-expanded', String(row.classList.contains('show-mic')));
      };
      label.addEventListener('click', toggle);   // (a phone: the microphone list is behind the label)
      label.addEventListener('keydown', event => { if (phoneLayout.matches && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); toggle(); } });
      phoneLayout.addEventListener('change', mark);
      presenter.cleanups.push(() => phoneLayout.removeEventListener('change', mark));   // (the query outlives the panel)
      mark();
      this.renderPresenter();
    },
    /** A translation language in the presenter view's row: "EN" when it works, else what it waits for ("FR downloading 40%", "FR needs a click"). */
    targetText(code) {
      const item = captionTranslation.item(code), name = code.toUpperCase(), watched = downloadWatch.state('tr-' + code);
      if (item.translator) return name;
      if (downloadWatch.needsRetry('tr-' + code)) return ui(watched.phase === 'stalled' ? 'captions.trStuck' : 'captions.trFailed', { code: name });
      if (watched && watched.phase === 'downloading') return ui('captions.trDownloading', { code: name, percent: Math.round(watched.share * 100) });
      if (item.pending) return ui('captions.trPreparing', { code: name });
      return ui('captions.trNeedsClick', { code: name });
    },
    /** Shows the live-caption row of the presenter view while captions are on (each translation language with its state in words). */
    renderPresenter() {
      const panel = presenter.panel, row = panel && panel.querySelector('.presenter-captions-row');
      if (!row) return;
      const wasHidden = row.hidden;
      row.hidden = !liveCaptions.on;
      if (row.hidden) return;
      if (wasHidden) row.scrollIntoView({ block: 'nearest' });   // (a phone's side column scrolls: the new row comes into view, above the pinned tools)
      const targets = captionTranslation.targets().filter(code => captionTranslation.item(code).state !== 'unavailable');
      const state = row.querySelector('.presenter-captions-state');
      const text = this.stateText() + (targets.length ? ' · ' + ui('captions.translatedTo', { list: targets.map(code => this.targetText(code)).join(', ') }) : '');
      if (state.textContent !== text) state.textContent = text;   // (a status line: written only when it changes)
      state.dataset.mode = liveCaptions.machine.mode;
      state.title = this.detailText();   // (what the browser itself said, e.g. "Chrome says: unavailable for nl-BE")
      const title = row.querySelector('.presenter-prompter-label');
      setInternetBadge(title, captionNetKind(liveCaptions.machine));
      const download = row.querySelector('.presenter-captions-download'), label = this.presenterLabel();
      const calm = ['on-device', 'server'].includes(liveCaptions.machine.mode) && !targets.length && !label;   // (it works and there is nothing to add: one line, the state in the tooltip)
      state.toggleAttribute('data-calm', calm);
      row.classList.toggle('is-roomy', !calm);
      title.title = text;
      download.hidden = !label;
      download.textContent = label;
      download.disabled = this.speechBusy() && !this.translationsToGet().length;
    },
  };
