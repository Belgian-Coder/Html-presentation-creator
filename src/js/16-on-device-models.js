//@ Section 16: onDeviceModels, the On-device models list (Settings › Speech › On-device models, and the editor's On-device AI window): every on-device API this page can use, the browser's own answer per language or pair, and a Download button each; modelSaysText.
//@ uses: CONFIG, ui, escapeHtml, runSafely, downloadWatch, liveCaptions, captionTranslation, deckLanguages, captionBase, captionLocales, aiBrowserOf, aiOptionsFor, modelApiOf, speechModelApi, modelAnswerState, modelAnswerText, modelSaysGroups, modelStateView, modelButtonKey, modelSizeText (from 01-config, 03-helpers, 03c-interface, 04-texts, 04b-languages, 16-caption-helpers, 16-model-helpers, 16-live-captions, 16-caption-translation)
//@ where: shared
  /* ---- On-device models: what the browser says, and a Download for each ----
     For when a download button does not show where one is expected: each API (speech recognition, Translator, LanguageDetector,
     the Prompt API, Summarizer, Writer, Rewriter, Proofreader) under the name this browser has it (modelApiOf, speechModelApi),
     asked for each language (nl, fr, en and the deck's own) or language pair, with the browser's raw answer, the state in plain
     words (modelStateView) and Download (Try to download when the answer is unclear). A download starts inside the click (the
     browser needs one); its outcome is said in the row. Nothing is saved. */
  /** What the browser said in one line: "Chrome says: unavailable for nl-BE, nl-NL; downloadable for fr-FR" ('' when nothing was asked). items: [{ subject, raw }]. */
  function modelSaysText(browser, items) {
    const groups = modelSaysGroups(items);
    if (!groups.length) return '';
    const answers = groups.map(group => (group.answer || ui('models.noAnswer')) + (group.subjects.length ? ' ' + ui('models.forList', { list: group.subjects.join(', ') }) : '')).join('; ');
    return ui('models.says', { browser, answers });
  }
  /** The APIs of the list, in its order: their id (modelApiOf, or 'speech') and name. */
  const MODEL_APIS = [
    { id: 'speech', name: 'models.apiSpeech' }, { id: 'translator', name: 'models.apiTranslator' }, { id: 'detector', name: 'models.apiDetector' },
    { id: 'prompt', name: 'models.apiPrompt' }, { id: 'summarizer', name: 'models.apiSummarizer' }, { id: 'writer', name: 'models.apiWriter' },
    { id: 'rewriter', name: 'models.apiRewriter' }, { id: 'proofreader', name: 'models.apiProofreader' },
  ];

  const onDeviceModels = {
    rows: [],          // the last answers: [{ id, api, apiName, subject, raw, state, ask (asks again), start (the download, called inside the click), outcome }]
    box: null,         // the element the list is drawn in
    asking: 0,         // counts the asks (an older one that ends late is dropped)
    askedAt: 0,
    sizes: {},         // row id -> bytes, when a download said its size

    /** The languages asked about: nl, fr, en and the deck's own (base codes). */
    languages() {
      return ['nl', 'fr', 'en', deckLanguages.originalCode].concat(deckLanguages.list().map(entry => entry.code)).map(captionBase).filter((code, i, all) => /^[a-z]{2,3}$/.test(code) && all.indexOf(code) === i);
    },
    /** The browser's name ("Chrome"), or "The browser". */
    browserName() { return aiBrowserOf(navigator.userAgent).name || ui('models.theBrowser'); },
    /** The rows to ask, in order (no answers yet): one per speech locale, language pair or language, one 'missing' row for an API the browser lacks. */
    plan() {
      const scope = typeof self !== 'undefined' ? self : window, languages = this.languages(), rows = [];
      const Recognition = liveCaptions.Recognition(), speech = speechModelApi(Recognition);
      if (!speech) rows.push({ id: 'speech', api: 'speech', apiName: Recognition ? 'SpeechRecognition' : '', subject: '', state: 'missing', noApi: !!Recognition });
      else {
        const locales = [];
        CONFIG.captions.languages.forEach(entry => captionLocales(entry.code).forEach(locale => { if (!locales.includes(locale)) locales.push(locale); }));
        locales.forEach(locale => rows.push({ id: 'speech ' + locale, api: 'speech', apiName: speech.name, subject: locale, ask: () => speech.available(locale), start: () => speech.install(locale) }));
      }
      MODEL_APIS.slice(1).forEach(entry => {
        const api = modelApiOf(scope, entry.id);
        if (!api) { rows.push({ id: entry.id, api: entry.id, apiName: '', subject: '', state: 'missing' }); return; }
        const asks = entry.id === 'translator'
          ? languages.flatMap(source => languages.filter(target => target !== source).map(target => ({ subject: source + ' → ' + target, options: { sourceLanguage: source, targetLanguage: target } })))
          : languages.map(code => ({ subject: code, options: aiOptionsFor(entry.id, code, entry.id === 'detector' ? { languages: [code] } : {}) }));
        asks.forEach(item => rows.push({ id: entry.id + ' ' + item.subject, api: entry.id, apiName: api.name, subject: item.subject,
          ask: () => api.availability(Object.assign({}, item.options)),
          start: watch => api.create(Object.assign({}, item.options, { signal: watch.signal, monitor: monitor => { watch.monitor(monitor); this.watchSize(monitor, entry.id + ' ' + item.subject); } })) }));
      });
      return rows;
    },
    /** Notes the size a download tells in bytes (older browsers sent bytes in `total`; newer ones send shares of 1). */
    watchSize(monitor, id) { monitor.addEventListener('downloadprogress', event => { if (event.total > 1) this.sizes[id] = event.total; }); },
    /** Asks one row's state again (no download). */
    async askRow(row) {
      if (!row.ask) return;
      let raw;
      try { raw = await row.ask(); } catch (error) { raw = error; }
      row.raw = raw;
      row.state = modelAnswerState(raw, location.protocol === 'file:');
    },
    /** Asks the browser about every API and language (no download, no click needed), then draws the list. */
    async refresh() {
      const ticket = ++this.asking, rows = this.plan();
      this.draw(true);
      await Promise.all(rows.map(row => this.askRow(row)));
      if (ticket !== this.asking) return;
      this.rows = rows;
      this.askedAt = Date.now();
      this.draw();
    },
    /** Shows the list in `box` (asked again when it is older than a few seconds). */
    show(box) {
      if (!box) return;
      this.box = box;
      if (!box.dataset.wired) {
        box.dataset.wired = '1';
        box.addEventListener('click', event => {
          if (event.target.closest('[data-models-ask]')) { this.refresh(); return; }
          const button = event.target.closest('[data-model-get]');
          if (button) this.download(button.dataset.modelGet);
        });
      }
      if (Date.now() - this.askedAt > 3000 || !this.rows.length) this.refresh();
      else this.draw();
    },
    /** The look of one row now: its view (modelStateView), the words and the button. */
    viewOf(row) {
      const id = 'model ' + row.id, watched = downloadWatch.state(id), following = !!watched && watched.phase === 'downloading';
      const share = following && row.api !== 'speech' && watched.share > 0 ? watched.share : undefined;
      const view = modelStateView({ state: row.state, following, share, failed: downloadWatch.needsRetry(id), size: this.sizes[row.id] });
      const words = ui(view.key, { percent: Math.round((share || 0) * 100), size: modelSizeText(this.sizes[row.id]) });
      return { view, words, note: downloadWatch.needsRetry(id) ? downloadWatch.note(id) : '' };
    },
    /** Draws the list into its box (`asking`: the answers are still coming). */
    draw(asking) {
      const box = this.box;
      if (!box || !box.isConnected) return;
      const browser = aiBrowserOf(navigator.userAgent), name = this.browserName();
      const time = this.askedAt ? new Date(this.askedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '';
      let last = '';
      const body = this.rows.map(row => {
        const { view, words, note } = this.viewOf(row), first = row.api !== last;
        last = row.api;
        const entry = MODEL_APIS.find(item => item.id === row.api);
        const said = row.state === 'missing' ? (row.noApi ? ui('models.noSpeechApi', { browser: name }) : '') : modelSaysText(name, [{ subject: '', raw: row.raw }]);
        const button = view.button && row.start ? '<button type="button" data-model-get="' + escapeHtml(row.id) + '">' + escapeHtml(ui(modelButtonKey(view.button))) + '</button>' : '';
        return '<tr data-model="' + escapeHtml(row.id) + '"' + (first ? ' class="is-first"' : '') + '><th scope="row">' + (first ? escapeHtml(ui(entry.name)) + (row.apiName ? '<small>' + escapeHtml(row.apiName) + '</small>' : '') : '') + '</th>' +
          '<td>' + escapeHtml(row.subject) + '</td><td><span class="models-state is-' + view.tone + '">' + escapeHtml(words) + '</span>' +
          (said ? '<small class="models-raw">' + escapeHtml(said) + '</small>' : '') + (note ? '<small class="models-note">' + escapeHtml(note) + '</small>' : '') +
          (row.outcome ? '<small class="models-outcome">' + escapeHtml(row.outcome) + '</small>' : '') + '</td><td>' + button + '</td></tr>';
      }).join('');
      box.innerHTML = '<p class="settings-note">' + escapeHtml(ui('models.intro')) + '</p>' +
        '<p class="models-browser">' + escapeHtml(asking || !time ? ui('models.asking') : ui('models.browserLine', { browser: name, version: browser.version, time })) + '</p>' +
        (this.rows.length ? '<table class="models-table"><thead><tr><th>' + escapeHtml(ui('models.colApi')) + '</th><th>' + escapeHtml(ui('models.colFor')) + '</th><th>' + escapeHtml(ui('models.colState')) + '</th><th></th></tr></thead><tbody>' + body + '</tbody></table>' : '') +
        '<div class="models-buttons"><button type="button" data-models-ask>' + escapeHtml(ui('models.askAgain')) + '</button></div>';
    },
    /** Downloads one row's model: create() or install() now, inside the click (no await before it); then asks again and says the outcome in the row. */
    download(id) {
      const row = this.rows.find(item => item.id === id);
      if (!row || !row.start) return;
      const watch = downloadWatch.begin('model ' + id, () => this.draw());
      row.outcome = '';
      let asked;
      try { asked = row.start(watch); } catch (error) { asked = Promise.reject(error); }   // (now, inside the click)
      this.draw();
      Promise.resolve(asked).then(async result => {
        if (result && typeof result.destroy === 'function') runSafely('model', () => result.destroy());   // (only the download was wanted: the session goes)
        if (!watch.current()) return;
        if (result === false) throw new Error(ui('models.refused'));
        watch.done();
        await this.askRow(row);
        row.outcome = row.state === 'available' ? ui('models.outcomeReady') : ui('models.outcomeAsked', { answer: modelAnswerText(row.raw) || ui('models.noAnswer') });
      }).catch(error => {
        if (!watch.current()) return;
        watch.fail(error);
        row.outcome = ui('models.outcomeFailed', { reason: modelAnswerText(error) || String(error) });
      }).finally(() => {
        this.draw();
        if (row.api === 'speech') liveCaptions.checkLocal();   // (the captions' own state follows)
        if (row.api === 'translator') captionTranslation.check();
      });
    },
  };
