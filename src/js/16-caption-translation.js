//@ Section 16: captionTranslation (live captions translated on this computer by the browser's Translator) and captionControls (the captions state in Settings and the presenter view).
//@ uses: CONFIG, byId, ui, escapeHtml, showToast, presenter, settingsPanel, deckLanguages, LANGUAGE_NAMES, liveCaptions, captionBase, captionTargetChoices, captionTargets, captionPairLines, captionStatusKey, captionNetKind, internetBadge, setInternetBadge, isOffline, microphone, voiceFollow (from 01-config, 02-state, 03-helpers, 03c-interface, 04-texts, 04b-languages, 10-timer, 13-settings-panel, 16-caption-helpers, 16-live-captions, 16-microphone, 16-voice-follow)
//@ where: shared
  /* ---- Translated live captions (Chrome 144+ and Edge 148+ on a computer) ----
     The presenting window translates the caption line as it grows (the words still being spoken too) with the browser's Translator,
     on this computer: a language pair is downloaded once by the browser, then works offline. One round translates the line as it is
     into every language; when it is done, the next round takes the line as it is then (a round of an older line is dropped), so the
     translation follows the voice closely. Each round's result is a pair (the words and their translations): liveCaptions shows them
     together (captionView). The translations go with the `caption` message ({ text, lang, lines: [{ lang, text }], only, listening }). */
  const captionTranslation = {
    items: {},            // code -> { state, progress, translator, pending (the promise while it is made), waiting (it needs a click to be made) }
    checkedFor: '',       // the spoken language the states belong to
    checkedAt: 0,
    pair: null,           // the last round done: { source (the line it translated), lines: [{ lang, text }], at (when that line was heard) }
    line: 0,              // counts the caption lines (a round of an older line is dropped)
    wanted: '',           // the line to translate next ('' nothing new)
    wantedAt: 0,
    busy: false,          // a round runs
    roundTimer: 0,
    armed: false,         // the next click or key press makes the translators that wait for one

    supported() { return typeof window.Translator !== 'undefined' && typeof window.Translator.create === 'function'; },
    source() { return captionBase(liveCaptions.language()); },
    /** The languages one can pick: nl, fr, en and the deck's languages, without the one spoken. */
    choices() { return captionTargetChoices(this.source(), [deckLanguages.originalCode, ...deckLanguages.list().map(entry => entry.code)]); },
    /** The languages picked (at most CONFIG.captions.maxTargets). */
    targets() { return captionTargets(this.source(), liveCaptions.saved().targets, this.choices(), CONFIG.captions.maxTargets); },
    nameOf(code) { return LANGUAGE_NAMES[code] || code; },
    item(code) { return this.items[code] || (this.items[code] = { state: '', progress: 0, translator: null, waiting: false }); },
    /** The languages picked whose translator is ready (the ones a caption can wait for). */
    ready() { return this.targets().filter(code => this.item(code).translator); },

    /** Asks the browser, for each language one can pick, whether the pair is on this computer (available), can be downloaded, or not at all. */
    async check() {
      if (!this.supported()) return;
      const source = this.source();
      if (this.checkedFor !== source) { Object.values(this.items).forEach(item => { if (item.translator && item.translator.destroy) item.translator.destroy(); }); this.items = {}; }
      this.checkedFor = source;
      this.checkedAt = Date.now();
      await Promise.all(this.choices().map(async code => {
        const item = this.item(code);
        if (item.translator || item.state === 'downloading') return;
        try { item.state = await window.Translator.availability({ sourceLanguage: source, targetLanguage: code }); }
        catch (error) { item.state = location.protocol === 'file:' && error && error.name === 'SecurityError' ? 'blocked' : 'unavailable'; }
      }));
      if (this.source() !== source) return;
      this.warm();
      captionControls.render();
    },
    /** Makes the translator of every chosen language that has none: at once when the browser says it is on this computer, else at the
        next click or key press (the browser says "downloadable" for every pair this page has not used yet, also a downloaded one, and
        makes it only after a click: a chosen language is never left out). */
    warm() {
      this.targets().forEach(code => {
        const item = this.item(code);
        if (item.translator || item.pending) return;
        if (item.state === 'available') this.prepare(code);
        else if (['downloadable', 'downloading'].includes(item.state)) {
          if (navigator.userActivation && navigator.userActivation.isActive) this.prepare(code);   // (a click just now, e.g. on Live captions)
          else { item.waiting = true; this.armClick(); }
        }
      });
    },
    /** Waits for the next click or key press anywhere, then makes the translators that wait for one. */
    armClick() {
      if (this.armed) return;
      this.armed = true;
      const run = () => {
        this.armed = false;
        ['pointerdown', 'keydown'].forEach(type => document.removeEventListener(type, run, true));
        this.targets().forEach(code => { if (this.item(code).waiting) this.prepare(code); });
      };
      ['pointerdown', 'keydown'].forEach(type => document.addEventListener(type, run, true));
    },
    /** Makes the translator of a language (a download needs a click first: call it from one); shows the progress. Resolves when done. */
    prepare(code) {
      const item = this.item(code), source = this.source();
      if (item.translator || item.pending || !['available', 'downloadable', 'downloading'].includes(item.state)) return item.pending || Promise.resolve();
      item.waiting = false;
      const downloading = item.state !== 'available';
      const created = window.Translator.create({ sourceLanguage: source, targetLanguage: code, monitor(monitor) {
        monitor.addEventListener('downloadprogress', event => {
          if (!downloading) return;
          item.state = 'downloading';
          item.progress = Math.round(100 * (event.loaded || 0));
          captionControls.render();
        });
      } });
      const done = item.pending = created.then(translator => {
        if (this.source() !== source) { if (translator.destroy) translator.destroy(); return; }
        item.translator = translator;
        item.state = 'available';
        if (downloading) showToast(ui('captions.translate.ready', { language: this.nameOf(code) }));
      }, error => {
        item.state = 'downloadable';   // (no click yet, or the download failed: tried again at the next click, never left out)
        if (this.targets().includes(code)) { item.waiting = true; this.armClick(); }
        if (downloading && !(error && error.name === 'NotAllowedError')) showToast(ui('captions.translate.failed', { language: this.nameOf(code) }));
      }).finally(() => { item.pending = null; captionControls.render(); liveCaptions.resend(); });
      if (downloading) { item.state = 'downloading'; captionControls.render(); }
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
      Promise.all(codes.map(code => {
        const item = this.item(code);
        return item.translator.translate(source).then(text => ({ lang: code, text: String(text || '') }), () => null);
      })).then(results => {
        this.busy = false;
        if (this.wanted && !this.roundTimer) this.roundTimer = setTimeout(() => this.round(), CONFIG.captions.translateInterimMs);   // (the line grew meanwhile)
        if (line !== this.line) return;   // (a new line started meanwhile: these words are gone from the original too)
        const lines = captionPairLines(codes, results, this.pair && this.pair.lines);
        if (lines.length) { this.pair = { source, lines, at }; liveCaptions.resend(); }
      });
    },
  };

  /* ---- The captions control: state, download and languages in Settings › Live captions, and a row in the presenter view ---- */
  const captionControls = {
    refreshedAt: 0,

    /** Settings opened or redrawn: asks the browser again (at most every few seconds) so the real state shows, then draws. */
    refresh() {
      if (Date.now() - this.refreshedAt > 3000 || liveCaptions.checkedFor !== liveCaptions.language()) {
        this.refreshedAt = Date.now();
        if (liveCaptions.isSupported()) liveCaptions.checkLocal().then(() => captionTranslation.check());
      }
      this.render();
    },
    /** Draws the caption translation state in Settings (when open) and the presenter view. */
    render() {
      if (settingsPanel.isOpen()) this.renderSettings();
      this.renderPresenter();
    },
    /** The state line of the speech recognition, for the language spoken. */
    stateText() { return ui(captionStatusKey(liveCaptions.machine), { language: liveCaptions.languageName() }); },
    /** The download button's text, or '' when there is nothing to download. */
    downloadLabel() {
      const local = liveCaptions.machine.local, language = liveCaptions.languageName();
      return local === 'downloadable' ? ui('captions.download', { language }) : local === 'downloading' ? ui('captions.downloading', { language }) : '';
    },
    /** Wires the Settings parts once (the language boxes are drawn again on every render). */
    wireSettings() {
      byId('captionsState').parentNode.before(microphone.picker(false));   // the microphone choice, its level meter and its test (16-microphone)
      byId('btnCaptionsDownload').addEventListener('click', () => liveCaptions.install());
      byId('captionsTranslatedOnly').addEventListener('change', event => { liveCaptions.save({ translatedOnly: event.target.checked }); liveCaptions.resend(); });
      voiceFollow.wireSettings();   // the spoken Next (16-voice-follow)
      byId('captionsTargets').addEventListener('change', event => {
        const box = event.target.closest('input[data-target]');
        if (box) captionTranslation.choose(box.dataset.target, box.checked);
      });
    },
    /** Shows the live-caption state and the translation choices in Settings. */
    renderSettings() {
      const state = byId('captionsState');
      if (!state) return;
      state.hidden = !liveCaptions.isSupported();
      state.textContent = this.stateText();
      state.dataset.mode = liveCaptions.machine.mode;
      const download = byId('btnCaptionsDownload'), label = this.downloadLabel();
      download.hidden = !label;
      download.textContent = label;
      download.disabled = liveCaptions.machine.local === 'downloading';
      byId('captionsOn').checked = liveCaptions.on;
      setInternetBadge(byId('captionsOn').nextElementSibling.firstElementChild, captionNetKind(liveCaptions.machine));   // (on the words "Live captions")
      voiceFollow.renderSettings();
      this.renderTargets();
    },
    /** The languages to translate to, each with its state; the ones that cannot be used now are hidden with a note. */
    renderTargets() {
      const box = byId('captionsTranslate'), reason = byId('captionsTranslateReason');
      if (!liveCaptions.isSupported() || !captionTranslation.supported()) {
        box.hidden = true;
        reason.hidden = !liveCaptions.isSupported();
        reason.textContent = ui('captions.translate.unsupported');
        return;
      }
      const chosen = captionTranslation.targets(), offline = isOffline(), hidden = [];
      const rows = captionTranslation.choices().map(code => {
        const item = captionTranslation.item(code), state = item.translator ? 'available' : item.state;
        if (!state) return '';
        if (state === 'unavailable' || state === 'blocked' || (offline && state !== 'available')) { hidden.push(captionTranslation.nameOf(code)); return ''; }
        const on = chosen.includes(code), full = !on && chosen.length >= CONFIG.captions.maxTargets;
        const note = state === 'downloading' ? ui('captions.translate.downloading', { percent: item.progress || 0 }) : ui('captions.translate.' + (on && item.waiting ? 'waiting' : state));
        return '<label class="check-field captions-target"><input type="checkbox" data-target="' + escapeHtml(code) + '"' + (on ? ' checked' : '') + (full || state === 'downloading' ? ' disabled' : '') + '>' +
          '<span><b>' + escapeHtml(captionTranslation.nameOf(code)) + (state === 'available' ? '' : internetBadge('first')) + '</b><small>' + escapeHtml(note) + '</small></span></label>';
      }).join('');
      const list = byId('captionsTargets');
      if (list.innerHTML !== rows) list.innerHTML = rows;
      box.hidden = !rows;
      const only = byId('captionsTranslatedOnly');
      only.checked = !!liveCaptions.saved().translatedOnly;
      only.disabled = !chosen.length;
      const blocked = captionTranslation.choices().some(code => captionTranslation.item(code).state === 'blocked');
      reason.hidden = !hidden.length;
      reason.textContent = blocked ? ui('captions.translate.blocked') : ui(offline ? 'captions.translate.hiddenOffline' : 'captions.translate.hidden', { list: hidden.join(', ') });
    },

    /** The presenter view's captions row (shown while captions are on): the state, a download button, translated languages, Stop. */
    setUpPanel(panel) {
      panel.querySelector('.presenter-captions-download').addEventListener('click', event => { event.currentTarget.blur(); liveCaptions.install(); });
      const stop = panel.querySelector('.presenter-captions-stop');
      stop.addEventListener('click', event => { event.currentTarget.blur(); liveCaptions.stop(); });
      stop.before(microphone.picker(true));   // (the microphone can be changed during the talk)
      this.renderPresenter();
    },
    /** Shows the live-caption row of the presenter view while captions are on. */
    renderPresenter() {
      const panel = presenter.panel, row = panel && panel.querySelector('.presenter-captions-row');
      if (!row) return;
      row.hidden = !liveCaptions.on;
      if (row.hidden) return;
      const targets = captionTranslation.targets().filter(code => captionTranslation.item(code).state !== 'unavailable');   // (a language still being made shows with "…")
      const state = row.querySelector('.presenter-captions-state');
      state.textContent = this.stateText() + (targets.length ? ' · ' + ui('captions.translatedTo', { list: targets.map(code => code.toUpperCase() + (captionTranslation.item(code).translator ? '' : '…')).join(', ') }) : '');
      state.dataset.mode = liveCaptions.machine.mode;
      setInternetBadge(row.querySelector('.presenter-prompter-label'), captionNetKind(liveCaptions.machine));
      const download = row.querySelector('.presenter-captions-download'), label = this.downloadLabel();
      download.hidden = !label;
      download.textContent = label;
      download.disabled = liveCaptions.machine.local === 'downloading';
    },
  };
