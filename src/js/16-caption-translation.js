//@ Section 16: captionTranslation (live captions translated on this computer by the browser's Translator) and captionControls (the captions state in Settings and the presenter view).
//@ uses: CONFIG, byId, ui, escapeHtml, showToast, presenter, settingsPanel, deckLanguages, LANGUAGE_NAMES, liveCaptions, captionBase, captionTargetChoices, captionTargets, mergeCaptionWords, captionStatusKey, captionNetKind, internetBadge, setInternetBadge, isOffline, microphone, voiceFollow (from 01-config, 02-state, 03-helpers, 03c-interface, 04-texts, 04b-languages, 10-timer, 13-settings-panel, 16-caption-helpers, 16-live-captions, 16-microphone, 16-voice-follow)
//@ where: shared
  /* ---- Translated live captions (Chrome 144+ and Edge 148+ on a computer) ----
     The presenting window translates each finished caption line (and, at most every CONFIG.captions.translateInterimMs, the words
     still being spoken) with the browser's Translator, on this computer: a language pair is downloaded once by the browser, then
     works offline. The translations go with the `caption` message ({ text, lang, lines: [{ lang, text }] }); older windows ignore them. */
  const captionTranslation = {
    items: {},            // code -> { state, progress, translator, pending (the promise while it is made), final, interim, seq, timer, chain }
    checkedFor: '',       // the spoken language the states belong to
    checkedAt: 0,

    supported() { return typeof window.Translator !== 'undefined' && typeof window.Translator.create === 'function'; },
    source() { return captionBase(liveCaptions.language()); },
    /** The languages one can pick: nl, fr, en and the deck's languages, without the one spoken. */
    choices() { return captionTargetChoices(this.source(), [deckLanguages.originalCode, ...deckLanguages.list().map(entry => entry.code)]); },
    /** The languages picked (at most CONFIG.captions.maxTargets). */
    targets() { return captionTargets(this.source(), liveCaptions.saved().targets, this.choices(), CONFIG.captions.maxTargets); },
    nameOf(code) { return LANGUAGE_NAMES[code] || code; },
    item(code) { return this.items[code] || (this.items[code] = { state: '', progress: 0, translator: null, final: '', interim: '', seq: 0, line: 0, timer: 0 }); },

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
      this.targets().forEach(code => { if (this.item(code).state === 'available') this.prepare(code); });   // (downloaded before: ready without a click)
      captionControls.render();
    },
    /** Makes the translator of a language (a download needs a click first: call it from one); shows the progress. Resolves when done. */
    prepare(code) {
      const item = this.item(code), source = this.source();
      if (item.translator || item.pending || !['available', 'downloadable', 'downloading'].includes(item.state)) return item.pending || Promise.resolve();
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
        item.state = error && error.name === 'NotAllowedError' ? 'downloadable' : 'unavailable';
        if (downloading) showToast(ui('captions.translate.failed', { language: this.nameOf(code) }));
      }).finally(() => { item.pending = null; captionControls.render(); });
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
    /** A new caption start: no old translated words. */
    reset() { Object.values(this.items).forEach(item => { item.final = ''; item.interim = ''; item.seq++; item.line = (item.line || 0) + 1; clearTimeout(item.timer); }); },
    /** New words: `added` finished (translated in order), `interim` still being spoken (translated a little later). */
    heard(added, interim) {
      this.targets().forEach(code => {
        const item = this.item(code);
        if (!item.translator) return;
        clearTimeout(item.timer);
        if (added) {
          const seq = ++item.seq, line = item.line;
          item.chain = (item.chain || Promise.resolve()).then(() => item.translator.translate(added)).then(text => {
            if (line !== item.line) return;   // (a new line started meanwhile: these words are gone from the original too)
            item.final = mergeCaptionWords(item.final, text, CONFIG.captions.keepWords);
            if (seq === item.seq) item.interim = '';
            liveCaptions.resend();
          }, () => { /* a line that could not be translated is left out */ });
        }
        if (interim) {
          item.timer = setTimeout(() => {
            const seq = item.seq;
            item.translator.translate(interim).then(text => { if (seq === item.seq) { item.interim = text; liveCaptions.resend(); } }, () => { /* left out */ });
          }, CONFIG.captions.translateInterimMs);
        }
      });
    },
    /** The translated lines to show: [{ lang, text }], each the last words like the original. */
    lines() {
      return this.targets().map(code => ({ lang: code, text: mergeCaptionWords(this.item(code).final, this.item(code).interim, CONFIG.captions.showWords) })).filter(line => line.text);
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
        const note = state === 'downloading' ? ui('captions.translate.downloading', { percent: item.progress || 0 }) : ui('captions.translate.' + state);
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
      const targets = captionTranslation.targets().filter(code => captionTranslation.item(code).translator);
      const state = row.querySelector('.presenter-captions-state');
      state.textContent = this.stateText() + (targets.length ? ' · ' + ui('captions.translatedTo', { list: targets.map(code => code.toUpperCase()).join(', ') }) : '');
      state.dataset.mode = liveCaptions.machine.mode;
      setInternetBadge(row.querySelector('.presenter-prompter-label'), captionNetKind(liveCaptions.machine));
      const download = row.querySelector('.presenter-captions-download'), label = this.downloadLabel();
      download.hidden = !label;
      download.textContent = label;
      download.disabled = liveCaptions.machine.local === 'downloading';
    },
  };
