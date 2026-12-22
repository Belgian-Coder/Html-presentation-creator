//@ Section 16: onDeviceModels, the On-device models list (Settings › Speech › On-device models, and the editor's On-device AI window): every on-device API this page can use, the browser's own answer per language or pair, and a Download button each; modelSaysText.
//@ uses: CONFIG, ui, escapeHtml, runSafely, modelSubjectName, downloadWatch, liveCaptions, captionTranslation, deckLanguages, captionBase, captionLocales, aiBrowserOf, aiOptionsFor, modelApiOf, speechModelApi, modelAnswerState, modelAnswerText, modelSaysGroups, modelStateView, modelButtonKey, modelIsGemini, modelSharedDownload, modelGroupState, modelQueueAdd, modelQueueNext, downloadFailure, modelSizeText, interfaceTexts (from 01-config, 03-helpers, 04-texts, 04b-languages, 16-caption-helpers, 16-model-helpers, 16-live-captions, 16-caption-translation, 03-helpers-data)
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
    running: new Set(),// ids whose download runs now (the browser downloads one model at a time)
    tries: new Map(),  // id -> the watch of its download that counts (a cancelled one no longer)
    queue: [],         // ids waiting for it, in order
    details: false,    // the browser's own words (API names, raw answers) shown: off until Details is pressed
    allLanguages: false, // every caption language shown (off: nl, fr, en and the deck's own)
    moreRegions: false,  // every region of a speech language shown (off: the one that fits this person's region)

    /** The languages asked about: nl, fr, en and the deck's own (base codes); Show all languages adds de, es and it. */
    languages() {
      const more = this.allLanguages ? ['de', 'es', 'it'] : [];   // (the rest of the common languages, when asked for)
      return ['nl', 'fr', 'en', deckLanguages.originalCode].concat(deckLanguages.list().map(entry => entry.code), more).map(captionBase).filter((code, i, all) => /^[a-z]{2,3}$/.test(code) && all.indexOf(code) === i);
    },
    /** The speech locales of a language: every region with More regions, else the one that fits the browser's own language (fr-BE for a French-speaking Belgian), else the first. */
    regionsOf(code) {
      const all = captionLocales(code);
      if (this.moreRegions) return all;
      const own = (navigator.languages && navigator.languages.length ? Array.from(navigator.languages) : [navigator.language]).filter(Boolean).map(tag => String(tag).toLowerCase());
      const fit = all.find(locale => own.includes(locale.toLowerCase()));
      return [fit || all[0]];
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
        CONFIG.captions.languages.map(entry => entry.code).concat(this.allLanguages ? languages : []).forEach(code => { if (languages.includes(captionBase(code))) this.regionsOf(code).forEach(locale => { if (!locales.includes(locale)) locales.push(locale); }); });   // (the shown languages only)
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
    /** Asks one row's state again (no download); a browser that does not answer within a few seconds counts as No answer, so the other rows still draw. */
    async askRow(row) {
      if (!row.ask) return;
      let raw, timer;
      const silence = new Promise(resolve => { timer = setTimeout(() => resolve(undefined), CONFIG.models.answerWaitMs); });
      try { raw = await Promise.race([Promise.resolve().then(() => row.ask()), silence]); } catch (error) { raw = error; }
      clearTimeout(timer);
      row.raw = raw;
      row.state = modelAnswerState(raw, location.protocol === 'file:');
    },
    /** Asks the browser about every API and language (no download, no click needed): the rows show at once, each fills in as its answer comes. */
    async refresh() {
      const ticket = ++this.asking, rows = this.plan();
      rows.forEach(row => { if (row.ask) row.state = 'asking'; });
      this.rows = rows;
      this.draw(true);
      let queued = false;
      const redraw = () => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; if (ticket === this.asking && !this.askedAt) this.draw(true); }); };
      this.askedAt = 0;
      await Promise.all(rows.map(row => this.askRow(row).then(redraw)));
      if (ticket !== this.asking) return;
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
          if (event.target.closest('[data-models-details]')) { this.details = !this.details; this.draw(); return; }
          if (event.target.closest('[data-models-regions]')) { this.moreRegions = !this.moreRegions; this.refresh(); return; }
          if (event.target.closest('[data-models-all]')) { this.allLanguages = !this.allLanguages; this.refresh(); return; }
          const group = event.target.closest('[data-models-group]');
          if (group) { this.downloadGroup(group.dataset.modelsGroup); return; }
          const cancel = event.target.closest('[data-model-cancel]');
          if (cancel) { this.cancel(cancel.dataset.modelCancel); return; }
          const button = event.target.closest('[data-model-get]');
          if (button) this.download(button.dataset.modelGet);
        });
      }
      if ((this.askedAt && Date.now() - this.askedAt > 3000) || !this.rows.length) this.refresh();
      else this.draw();
    },
    /** The group a row belongs to: speech, translator, detector, or gemini (the five APIs on the one Gemini Nano model). */
    groupOf(row) { return modelIsGemini(row.api) ? 'gemini' : row.api; },
    /** The group's button state now (modelGroupState): the models that can start, and whether one of the group runs or waits. */
    groupState(group) {
      return modelGroupState(this.rows, row => this.groupOf(row) === group, id => this.running.has(id) || this.queue.includes(id) || (downloadWatch.state('model ' + id) || {}).phase === 'downloading');
    },
    /** Starts the next model of a group inside the click (the browser makes one model per click); the others wait for the next press. Gemini Nano is one download for all its rows. */
    downloadGroup(group) {
      const state = this.groupState(group);
      if (!state.busy && state.pending.length) this.download(state.pending[0]);
    },
    /** Stops a download that runs (the browser's signal; speech installs cannot be stopped) or takes a waiting one out of the line. */
    cancel(id) {
      if (this.queue.includes(id)) { this.queue = this.queue.filter(item => item !== id); this.draw(); return; }
      downloadWatch.forget('model ' + id);
      this.tries.delete(id);   // (a browser that ignores the signal settles late or never: the line goes on now)
      this.running.delete(id);
      this.startNext();
      this.draw();
    },
    /** The look of one row now: its view (modelStateView), the words and the button. */
    viewOf(row) {
      const id = 'model ' + row.id, watched = downloadWatch.state(id), following = !!watched && watched.phase === 'downloading';
      const own = following && row.api !== 'speech' && watched.share > 0 ? watched.share : undefined;
      const sibling = modelSharedDownload(this.rows, row, other => { const w = downloadWatch.state('model ' + other); return w && w.phase === 'downloading' ? (w.share > 0 ? w.share : null) : undefined; });   // (Gemini Nano: one download for all)
      const share = own !== undefined ? own : typeof sibling === 'number' && sibling > 0 ? sibling : undefined;
      const shared = !following && sibling !== undefined;
      if (row.state === 'asking') return { view: { tone: 'no' }, words: ui('models.askingRow'), note: '' };
      const view = modelStateView({ state: row.state, following: following || shared, share, failed: downloadWatch.needsRetry(id), size: this.sizes[row.id],
        waiting: this.queue.includes(row.id), language: !!row.subject, speech: row.api === 'speech' && !!row.subject });
      const words = ui(view.key, { browser: this.browserName(), percent: Math.round((share || 0) * 100), size: modelSizeText(this.sizes[row.id]) });
      return { view, words, share, note: downloadWatch.needsRetry(id) ? downloadWatch.note(id) : '' };
    },
    /** Draws the list into its box (`asking`: the answers are still coming). */
    draw(asking) {
      const box = this.box;
      if (!box || !box.isConnected) return;
      const browser = aiBrowserOf(navigator.userAgent), name = this.browserName();
      const time = this.askedAt ? new Date(this.askedAt).toLocaleTimeString('en', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '';
      let last = '', lastGroup = '';
      const groupName = { speech: 'models.apiSpeech', translator: 'models.apiTranslator', detector: 'models.apiDetector', gemini: 'models.groupGemini' };
      const body = this.rows.map(row => {
        const { view, words, share, note } = this.viewOf(row), group = this.groupOf(row), firstOfGroup = group !== lastGroup, first = row.api !== last;
        last = row.api; lastGroup = group;
        const entry = MODEL_APIS.find(item => item.id === row.api);
        const said = row.state === 'asking' ? '' : row.state === 'missing' ? (row.noApi ? ui('models.noSpeechApi', { browser: name }) : '') : modelSaysText(name, [{ subject: '', raw: row.raw }]);
        let button = view.button && row.start ? '<button type="button" data-model-get="' + escapeHtml(row.id) + '">' + escapeHtml(ui(modelButtonKey(view.button))) + '</button>' : '';
        const watched = downloadWatch.state('model ' + row.id), running = this.running.has(row.id) || (!!watched && watched.phase === 'downloading');
        if (this.queue.includes(row.id)) button = '<button type="button" data-model-cancel="' + escapeHtml(row.id) + '">' + escapeHtml(ui('models.removeWaiting')) + '</button>';
        else if (running && row.api !== 'speech' && row.start) button = '<button type="button" data-model-cancel="' + escapeHtml(row.id) + '">' + escapeHtml(ui('models.cancel')) + '</button>';
        const bar = running && !this.queue.includes(row.id) && view.tone === 'busy' ? '<span class="models-bar' + (share ? '' : ' is-wait') + '" role="progressbar" aria-label="' + escapeHtml(words) + '"' + (share ? ' aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.round(share * 100) + '"' : '') + '><i' + (share ? ' style="width:' + Math.round(share * 100) + '%"' : '') + '></i></span>' : '';   // (a thin bar; moving to and fro when the download tells no share)
        let head = '';
        if (firstOfGroup) {
          const { pending, busy } = this.groupState(group), todo = !busy && pending.length > 0, label = group === 'gemini' ? ui('models.downloadGemini') : pending.length > 1 ? ui('models.downloadNext', { count: pending.length }) : ui('models.downloadGroup');
          head = '<tr class="models-group"><th scope="rowgroup" colspan="3">' + escapeHtml(ui(groupName[group])) + '</th><td>' + (todo ? '<button type="button" data-models-group="' + group + '">' + escapeHtml(label) + '</button>' : '') + '</td></tr>';
        }
        return head + '<tr data-model="' + escapeHtml(row.id) + '"' + (first ? ' class="is-first"' : '') + '><th scope="row">' + (group === 'gemini' && first ? escapeHtml(ui(entry.name)) + (row.apiName ? '<small>' + escapeHtml(row.apiName) + '</small>' : '') + '<small class="models-shared">' + escapeHtml(ui('models.geminiShared')) + '</small>' : '') + '</th>' +
          '<td' + (row.subject ? ' title="' + escapeHtml(row.subject) + '"' : '') + '>' + escapeHtml(modelSubjectName(row.subject, 'en')) + '</td><td><span class="models-state is-' + view.tone + '"' + (said ? ' title="' + escapeHtml(said) + '"' : '') + '>' + escapeHtml(words) + '</span>' + bar +
          (said ? '<small class="models-raw">' + escapeHtml(said) + '</small>' : '') + (note ? '<small class="models-note">' + escapeHtml(note) + '</small>' : '') +
          (row.outcome ? '<small class="models-outcome">' + escapeHtml(row.outcome) + '</small>' : '') + '</td><td class="models-act">' + button + '</td></tr>';
      }).join('');
      const focused = box.contains(document.activeElement) ? document.activeElement : null;   // (a redraw keeps the keyboard on the same button)
      const focusKey = focused && (focused.hasAttribute('data-models-ask') ? '[data-models-ask]' : focused.hasAttribute('data-models-details') ? '[data-models-details]' : focused.hasAttribute('data-models-all') ? '[data-models-all]' : focused.hasAttribute('data-models-regions') ? '[data-models-regions]' : focused.dataset.modelsGroup ? '[data-models-group="' + focused.dataset.modelsGroup + '"]' : focused.dataset.modelCancel ? '[data-model-cancel="' + CSS.escape(focused.dataset.modelCancel) + '"]' : focused.dataset.modelGet ? '[data-model-get="' + CSS.escape(focused.dataset.modelGet) + '"]' : '');
      box.innerHTML = '<p class="settings-note">' + escapeHtml(ui('models.intro')) + '</p>' +
        '<p class="models-browser">' + escapeHtml(asking || !time ? ui('models.asking') : ui('models.browserLine', { browser: name, version: browser.version, time })) + '</p>' +
        (this.rows.length ? '<table class="models-table' + (this.details ? ' show-details' : '') + '"><thead><tr><th>' + escapeHtml(ui('models.colApi')) + '</th><th>' + escapeHtml(ui('models.colFor')) + '</th><th>' + escapeHtml(ui('models.colState')) + '</th><th></th></tr></thead><tbody>' + body + '</tbody></table><p class="settings-note models-disk">' + escapeHtml(ui('models.diskNote')) + '</p>' : '') +
        '<div class="models-buttons"><button type="button" data-models-ask>' + escapeHtml(ui('models.askAgain')) + '</button> <button type="button" data-models-details aria-pressed="' + this.details + '">' + escapeHtml(ui('models.details')) + '</button> <button type="button" data-models-all aria-pressed="' + this.allLanguages + '">' + escapeHtml(ui(this.allLanguages ? 'models.fewLanguages' : 'models.allLanguages')) + '</button> <button type="button" data-models-regions aria-pressed="' + this.moreRegions + '">' + escapeHtml(ui(this.moreRegions ? 'models.fewerRegions' : 'models.moreRegions')) + '</button></div>';
      if (focusKey) { const again = box.querySelector(focusKey) || box.querySelector('[data-models-ask]'); if (again) again.focus({ preventScroll: true }); }
    },
    /** Downloads one row's model: create() or install() now, inside the click (no await before it); then asks again and says the outcome in the row. */
    download(id, queued) {
      const row = this.rows.find(item => item.id === id);
      if (!row || !row.start) return;
      if (!queued) {
        const plan = modelQueueAdd(this.queue, id, this.running.size > 0);
        this.queue = plan.queue;
        if (!plan.start) { row.outcome = ''; this.draw(); return; }   // (waits for the running download, then starts by itself)
      }
      this.running.add(id);
      const watch = downloadWatch.begin('model ' + id, () => this.draw());
      this.tries.set(id, watch);
      row.outcome = '';
      let asked;
      try { asked = row.start(watch); } catch (error) { asked = Promise.reject(error); }   // (now, inside the click)
      this.draw();
      const live = () => this.rows.find(item => item.id === id) || row;   // (Ask again may have made the rows anew meanwhile)
      Promise.resolve(asked).then(async result => {
        if (result && typeof result.destroy === 'function') runSafely('model', () => result.destroy());   // (only the download was wanted: the session goes)
        if (!watch.current()) return;
        if (result === false) throw new Error(ui('models.refused'));
        watch.done();
        const now = live();
        await this.askRow(now);
        now.outcome = now.state === 'available' ? ui('models.outcomeReady') : ui('models.outcomeAsked', { answer: modelAnswerText(now.raw) || ui('models.noAnswer') });
      }).catch(error => {
        if (!watch.current()) return;
        if (queued && downloadFailure(error) === 'click') { downloadWatch.forget('model ' + id); live().outcome = ui('models.pressAgain'); return; }   // (a queued start has no fresh click: honest, press again)
        watch.fail(error);
        live().outcome = ui('models.outcomeFailed', { reason: modelAnswerText(error) || String(error) });
      }).finally(() => {
        if (this.tries.get(id) === watch) { this.tries.delete(id); this.running.delete(id); this.startNext(); }   // (not a cancelled try)
        if (modelIsGemini(row.api)) this.rows.filter(other => other !== row && other.ask && modelIsGemini(other.api) && other.state !== 'available').forEach(other => this.askRow(other).then(() => this.draw()));   // (every Gemini row shares this model: all ask again)
        this.draw();
        if (row.api === 'speech') liveCaptions.checkLocal();   // (the captions' own state follows)
        if (row.api === 'translator') captionTranslation.check();
      });
    },
    /** Starts the next waiting download when none runs (the click is gone by now: a browser that wants one says so, and the row asks to press Download again). */
    startNext() {
      if (this.running.size) return;
      const next = modelQueueNext(this.queue, id => { const row = this.rows.find(item => item.id === id); return !!(row && row.start && row.state !== 'available'); });
      this.queue = next.queue;
      if (next.id) this.download(next.id, true);
    },
  };
