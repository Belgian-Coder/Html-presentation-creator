//@ Section 17: onDeviceAI, the browser's own AI on this computer (Chrome and Edge built-in AI): the APIs, their state, download with progress, sessions, streaming, the On-device AI window, and aiPreview (a result to accept, try again or cancel).
//@ uses: editor, editorLanguages, editorCanvas, escapeHtml, ui, showToast, LANGUAGE_NAMES, runSafely, internetBadge, isOffline, downloadWatch, aiBrowserOf, aiBaseLanguage, aiOptionsFor, modelApiOf, modelAnswerState, modelStateView, modelSaysText, onDeviceModels (from 17-editor-core, 17-editor-languages, 18-editor-canvas, 03-helpers, 04-texts, 03c-interface, 04b-languages, 16-caption-translation, 16-model-helpers, 16-on-device-models)
//@ where: editor-only
  /* ---- On-device AI (Chrome and Edge built-in AI) ----
     The browser's own small language model, on this computer: Prompt API (LanguageModel), Summarizer, Writer, Rewriter,
     Proofreader, Translator and LanguageDetector. The same global names in Chrome (Gemini Nano) and Edge (its own small
     model). Nothing is sent anywhere: the browser downloads the model once (shared by every site), then it works offline.
     onDeviceAI is the one way in for every tool (writing tools: 17-editor-ai-writing; slides from notes, translate the
     deck: 17-editor-ai-deck): `check` asks availability() (no download, no click needed), `session` creates one (a download
     needs a click: call it from one) with download progress, `run` streams a result and stops on an AbortSignal.
     A tool hides when its API is missing or unavailable for the language (`usable`). */
  const AI_APIS = [
    { id: 'prompt', global: 'LanguageModel', name: 'ai.apiPrompt', use: 'ai.usePrompt' },
    { id: 'summarizer', global: 'Summarizer', name: 'ai.apiSummarizer', use: 'ai.useSummarizer' },
    { id: 'writer', global: 'Writer', name: 'ai.apiWriter', use: 'ai.useWriter' },
    { id: 'rewriter', global: 'Rewriter', name: 'ai.apiRewriter', use: 'ai.useRewriter' },
    { id: 'proofreader', global: 'Proofreader', name: 'ai.apiProofreader', use: 'ai.useProofreader' },
    { id: 'translator', global: 'Translator', name: 'ai.apiTranslator', use: 'ai.useTranslator' },
    { id: 'detector', global: 'LanguageDetector', name: 'ai.apiDetector', use: 'ai.useDetector' },
  ];
  /** The languages offered for the AI tools (the deck's own come first in the window). */
  const AI_LANGUAGES = ['en', 'nl', 'fr'];
  /** The languages' English names, for the chips and messages. */
  const AI_LANGUAGE_ENGLISH = { nl: 'Dutch', fr: 'French', en: 'English', de: 'German', es: 'Spanish', it: 'Italian', pt: 'Portuguese', ja: 'Japanese' };

  /** True for a state a tool can work with (now, after a download, or 'unknown': the browser gave no clear answer, so a try is made and its outcome said). */
  function aiUsableState(state) { return state === 'available' || state === 'downloadable' || state === 'downloading' || state === 'unknown'; }
  /** The interface text for a browser error the person can act on, by its name ('' for any other error: its own message is shown). */
  function aiErrorKey(error) {
    return { QuotaExceededError: 'ai.tooMuch', NotAllowedError: 'ai.needsClick', NotSupportedError: 'ai.notSupported' }[error && error.name] || '';
  }
  /** The words for a failed AI task: one calm line when a download or availability check of the browser's model failed while offline, our own words for the errors a person can act on, else the reason. */
  function aiFailedText(error) {
    if (isOffline() && aiIsDownloadError(error) && !(onDeviceAI.usingLocal() && error && error.local)) return ui('ai.offline');
    const key = aiErrorKey(error);
    return key ? ui(key) : ui('ai.failed', { reason: (error && error.message) || String(error) });
  }
  /** True for an error of a model download or of the browser's availability answer (the only ones being offline explains). */
  function aiIsDownloadError(error) { return !!error && (error.name === 'NetworkError' || error.message === ui('ai.offline') || /download|network|availab|fetch/i.test(String(error.message || ''))); }
  /** The Needs internet mark of an API in this state: 'first' while its model must still be downloaded (once), else none. The AI menu and the On-device AI window both use it. */
  function aiNetKind(state) { return state === 'downloadable' || state === 'downloading' ? 'first' : ''; }
  /** The letters one question may hold: the free input units (`quota` less the `used` ones) at the letters per unit of a sample (`sampleLetters` measured as `sampleUnits`),
      with a margin; `fallback` when the browser does not say. */
  function aiLettersThatFit(quota, used, sampleLetters, sampleUnits, fallback) {
    const free = Number(quota) - (Number(used) || 0);
    if (!Number.isFinite(free) || !(free > 0) || !(sampleUnits > 0) || !(sampleLetters > 0)) return fallback;
    return Math.max(200, Math.floor(free * (sampleLetters / sampleUnits) * 0.75));
  }
  /** The text so far after one more streamed chunk: browsers sent the whole text so far at first, later only the new part; both work. */
  function aiJoinChunk(sofar, chunk) {
    const piece = String(chunk == null ? '' : chunk);
    return sofar && piece.length >= sofar.length && piece.startsWith(sofar) ? piece : sofar + piece;
  }
  /** Long text in pieces of at most `max` characters, for a summary or a question piece by piece: cut between paragraphs, else lines, else sentences, else words (else hard). */
  function aiChunks(text, max) {
    const pieces = [];
    let current = '';
    const add = (unit, joiner) => {
      if (current && current.length + joiner.length + unit.length > max) { pieces.push(current); current = ''; }
      current = current ? current + joiner + unit : unit;
    };
    const cut = (sentence, joiner) => {   // (a sentence longer than a piece: at the last space, else hard)
      let rest = sentence;
      while (rest.length > max) {
        const at = rest.lastIndexOf(' ', max) > max / 2 ? rest.lastIndexOf(' ', max) : max;
        add(rest.slice(0, at).trim(), joiner);
        joiner = ' ';
        rest = rest.slice(at).trim();
      }
      if (rest) add(rest, joiner);
    };
    String(text || '').replace(/\r\n?/g, '\n').split(/\n\s*\n/).map(paragraph => paragraph.trim()).filter(Boolean).forEach(paragraph => {
      let joiner = '\n\n';
      paragraph.split('\n').map(line => line.trim()).filter(Boolean).forEach(line => {
        (line.length <= max ? [line] : (line.match(/[.!?]*[^.!?]+[.!?]*|[.!?]+/g) || [line]).map(sentence => sentence.trim()).filter(Boolean)).forEach(sentence => { cut(sentence, joiner); joiner = ' '; });
        joiner = '\n';
      });
    });
    if (current) pieces.push(current);
    return pieces;
  }
  /** Text made short enough (`max` letters) for one last question: cut in pieces of at most `max`, each summarized (`summarize(piece)`, async), joined;
      again while the result is still too long (at most `rounds` times, then cut off). */
  async function aiShrinkToFit(text, max, summarize, rounds = 4) {
    let current = String(text || '');
    for (let round = 0; current.length > max && round < rounds; round++) {
      const parts = [];
      for (const piece of aiChunks(current, max)) parts.push(String((await summarize(piece)) || '').trim());
      current = parts.filter(Boolean).join('\n');
    }
    return current.length > max ? current.slice(0, max) : current;
  }
  /** Letters of one question when the browser does not say how much a model takes. */
  const AI_PIECE_LETTERS = 3500;

  const onDeviceAI = {
    states: {},        // api + ' ' + options as JSON -> its state ('missing' when the browser has no such API)
    raws: {},          // the same key -> the browser's own answer (for the detail line: "Chrome says: unavailable")
    sessions: {},      // the same key -> a created session (kept: Summarizer, Writer, Rewriter, Proofreader, Translator and LanguageDetector carry no history)
    checking: null,    // the running refresh (a promise)
    checkedAt: 0,
    chosenLanguage: '',   // a language picked in the window ('' : the language the canvas shows)
    downloads: {},     // api -> the share downloaded (0 to 1) while a download runs
    active: 0,         // Prompt API requests running (the built-in model is busy)
    askedModel: false, // modelInfo asked the browser for the built-in model's state and waits for the answer

    /* ---- The model in use: the browser's own (Gemini Nano) or a local one (17-editor-ai-local) ---- */
    /** True when the assistant and the Prompt API callers use the local model (the choice is kept in this browser). */
    usingLocal() { return aiProviderChoice(aiLocalSetting(AI_LOCAL.providerKey)) === 'local'; },
    /** Chooses 'builtin' or 'local' for every Prompt API caller, and tells whoever shows the model. */
    setProvider(provider) { aiLocalSave(AI_LOCAL.providerKey, aiProviderChoice(provider) === 'local' ? 'local' : ''); if (this.usingLocal()) localAI.init(); else localAI.unload(); this.changed(); },   // (leaving the local model frees its memory)
    /** Tells the window and the assistant that the model, its state or its progress changed ('ai-model-state'). */
    changed() { if (typeof document !== 'undefined') document.dispatchEvent(new CustomEvent('ai-model-state')); },
    /** The model the assistant uses now: { provider: 'builtin'|'local'|null, name, device: 'gpu'|'cpu'|null, state: 'ready'|'downloading'|'loading'|'warming'|'busy'|'unavailable'|'not-set-up', progress: 0..1|null, reason }. */
    modelInfo() {
      if (this.usingLocal()) return localAI.info();
      const name = this.browser().name === 'Edge' ? ui('ai.nameEdge') : ui('ai.nameChrome');
      const state = this.known('prompt', this.language(), {}), share = this.downloads.prompt;
      if (!state && this.has('prompt') && !this.askedModel) { this.askedModel = true; this.check('prompt').then(() => { this.askedModel = false; this.changed(); }); }   // (not asked yet: asked once, then the event follows)
      if (share !== undefined) return aiModelInfoOf({ provider: 'builtin', name, state: 'downloading', progress: share });
      if (this.active) return aiModelInfoOf({ provider: 'builtin', name, state: 'busy' });
      if (state === 'available') return aiModelInfoOf({ provider: 'builtin', name, state: 'ready' });
      if (state === 'downloadable' || state === 'downloading') return aiModelInfoOf({ provider: 'builtin', name, state: 'not-set-up', reason: ui('ai.nanoDownload') });
      if (!state) return aiModelInfoOf({ provider: 'builtin', name, state: this.has('prompt') ? 'loading' : 'unavailable', reason: this.has('prompt') ? ui('ai.modelChecking') : ui('ai.stateMissing') });   // (no answer yet: the panel says Checking)
      return aiModelInfoOf({ provider: 'builtin', name, state: 'unavailable', reason: state === 'missing' ? ui('ai.stateMissing') : ui('ai.nanoUnavailable') });
    },

    /** The API under whichever name this browser has it (LanguageModel, or the older ai.languageModel, …: modelApiOf): { name, availability, create }, or null. */
    globalOf(api) { return typeof self !== 'undefined' ? modelApiOf(self, api) : null; },
    /** True when the browser has the API at all (it may still be unavailable on this computer). */
    has(api) { return (api === 'prompt' && this.usingLocal()) || !!this.globalOf(api); },
    /** True when any of the APIs is there. */
    any() { return AI_APIS.some(entry => this.has(entry.id)); },
    /** The browser by its user agent ({ name, version, mobile }). */
    browser() { return aiBrowserOf(typeof navigator !== 'undefined' ? navigator.userAgent : ''); },
    /** The language for the tools: the one picked in the window, else the one the canvas shows, else the deck's. */
    language() {
      if (this.chosenLanguage) return this.chosenLanguage;
      let code = '';
      runSafely('ai language', () => { code = editorLanguages.code() || editorLanguages.originalCode(); });
      return aiBaseLanguage(code || (editor.model && editor.model.documentElement.getAttribute('lang')) || 'en');
    },
    /** The options a state is asked with for `api` (the Translator: from the language to French, or English). */
    wantFor(api, language = this.language()) { return api === 'translator' ? { source: language, target: language === 'en' ? 'fr' : 'en' } : {}; },
    /** The key of a known state: the API and the options it was asked with. */
    keyOf(api, language, want) { return api + ' ' + JSON.stringify(aiOptionsFor(api, language, want)); },
    /** The state already known (from `check`): a state, 'missing', or '' when not asked yet. */
    known(api, language = this.language(), want = {}) {
      if (api === 'prompt' && this.usingLocal()) return this.localState(want);
      return this.has(api) ? this.states[this.keyOf(api, language, want)] || '' : 'missing';
    },
    /** The local model as a Prompt API state: 'available' when its files are kept (it loads at the first request), else 'unavailable'; no pictures. */
    localState(want = {}) { return !want.image && !aiLocalMissing({ runtime: localAI.files.runtime, model: localAI.files.model }).length ? 'available' : 'unavailable'; },
    /** True when a tool may show for this API: there, and not known to be unavailable for this language (not asked yet counts as usable; `check` follows). */
    usable(api, language = this.language(), want = {}) {
      const state = this.known(api, language, want);
      return state === '' || aiUsableState(state);
    },
    /** Asks the browser for the API's state for text in `language` (no download, no click needed): 'available', 'downloadable', 'downloading', 'unavailable',
        'unknown' (no clear answer, or a throw: Try to download is offered) or 'missing'. The raw answer is kept for the detail line. */
    async check(api, language = this.language(), want = {}) {
      if (api === 'prompt' && this.usingLocal()) { await localAI.init(); return this.localState(want); }
      const global = this.globalOf(api);
      if (!global) return 'missing';
      const key = this.keyOf(api, language, want);
      let raw;
      try { raw = await global.availability(aiOptionsFor(api, language, want)); } catch (error) { raw = error; }
      const state = modelAnswerState(raw, location.protocol === 'file:');
      this.raws[key] = raw;
      this.states[key] = state === 'blocked' ? 'unavailable' : state;
      return this.states[key];
    },
    /** Asks every API once (the tools' menus show what is usable); again after `maxAgeMs`. `then` runs when the answers are in. */
    refresh(then, maxAgeMs = 60000) {
      if (!this.checking && Date.now() - this.checkedAt > maxAgeMs) {
        const language = this.language();
        this.checking = Promise.all(AI_APIS.map(entry => this.check(entry.id, language, this.wantFor(entry.id, language)))
          .concat([this.check('prompt', language, { image: true })], language === 'en' ? [] : AI_APIS.map(entry => this.check(entry.id, 'en', this.wantFor(entry.id, 'en')))))   // (English too: a model not there for the language may still be downloaded for English)
          .finally(() => { this.checking = null; this.checkedAt = Date.now(); });
      }
      if (then && this.checking) this.checking.then(() => runSafely('ai refresh', then));
      return this.checking || Promise.resolve();
    },
    /** For a caller that builds the API's own options (17-editor-ai-deck): its state, 'unavailable' also when the browser has no such API. */
    async available(api, options = {}) {
      if (api === 'prompt' && this.usingLocal()) { await localAI.init(); return this.localState(options) === 'available' ? 'available' : 'unavailable'; }
      const global = this.globalOf(api);
      if (!global) return 'unavailable';
      const { onProgress, signal, monitor, ...asked } = options;
      let raw;
      try { raw = await global.availability(asked); } catch (error) { raw = error; }
      const state = modelAnswerState(raw, location.protocol === 'file:');
      return state === 'blocked' ? 'unavailable' : state;
    },
    /** For a caller that builds the API's own options: a session, translator or detector, with `options.onProgress(share)` following a download (it needs the click that started it). */
    async create(api, options = {}) {
      if (api === 'prompt' && this.usingLocal()) return this.createLocal(options);
      const global = this.globalOf(api);
      if (!global) throw new Error(ui('ai.missing'));
      const { onProgress, ...asked } = options;
      if (isOffline() && (await this.available(api, asked)) !== 'available') throw new Error(ui('ai.offline'));   // (a first download needs the internet: say so)
      asked.monitor = monitor => monitor.addEventListener('downloadprogress', event => {
        const share = event.total > 1 ? event.loaded / event.total : event.loaded;
        this.downloads[api] = Math.max(0, Math.min(1, Number(share) || 0));
        this.changed();   // (the assistant's model line and the window's bar follow the download)
        if (onProgress) runSafely('ai progress', () => onProgress(this.downloads[api]));
      });
      try { return await global.create(asked); } finally { if (api in this.downloads) { delete this.downloads[api]; this.changed(); } }
    },
    /** A session of the local model (the Prompt API's shape): its system guide is warmed in the background. Throws the plain reason when it is not set up. */
    async createLocal(options = {}) {
      await localAI.init();
      if (this.localState({ image: !!options.image }) !== 'available') throw new Error(options.image ? ui('ai.localNoPictures') : ui('ai.localNotSetUp'));
      const prompts = options.initialPrompts || [], system = prompts.filter(item => item.role === 'system').map(item => item.content).join('\n');
      const session = localAI.session(system, prompts.filter(item => item.role !== 'system'));
      if (system) localAI.warm(system);
      return session;
    },
    /** A session of the API (made once, kept for later; the Prompt API makes a fresh one each time). A download needs a click: call it from one.
        `onProgress(share)` follows a download (0 to 1). Throws when the API is missing or unavailable. */
    async session(api, language = this.language(), want = {}, hooks = {}) {
      if (api === 'prompt' && this.usingLocal()) return this.createLocal({ initialPrompts: want.system ? [{ role: 'system', content: want.system }] : [], image: !!want.image });
      const global = this.globalOf(api);
      if (!global) throw new Error(ui('ai.missing'));
      const key = this.keyOf(api, language, want);
      if (api !== 'prompt' && this.sessions[key]) return this.sessions[key];
      const state = this.known(api, language, want) || await this.check(api, language, want);   // (a state known already: create() starts inside the click, the browser needs one for a download)
      if (state === 'unavailable') throw new Error(ui('ai.notForLanguage', { language: LANGUAGE_NAMES[aiBaseLanguage(language)] || language }));
      const options = Object.assign(aiOptionsFor(api, language, want), { onProgress: hooks.onProgress });
      if (api === 'prompt' && want.system) options.initialPrompts = [{ role: 'system', content: want.system }];
      // Stop also stops a first download. A kept session gets a signal of its own that follows the task's only until it is made (an aborted create signal would end the session later).
      const creating = hooks.signal && api !== 'prompt' ? new AbortController() : null;
      const follow = () => creating.abort(hooks.signal.reason);
      if (creating) { if (hooks.signal.aborted) follow(); else hooks.signal.addEventListener('abort', follow, { once: true }); options.signal = creating.signal; }
      else if (hooks.signal) options.signal = hooks.signal;
      let session;
      try { session = await this.create(api, options); } finally { if (creating) hooks.signal.removeEventListener('abort', follow); }
      if (api !== 'prompt') this.sessions[key] = session;
      this.states[key] = 'available';
      return session;
    },
    /** Runs one task: `method` ('prompt', 'summarize', 'write', 'rewrite', 'proofread', 'translate', 'detect') of a session of `api` on `input`.
        With `onText(textSoFar)` and a streaming method, the text arrives as it is made. Stops on `signal`. Gives the result (text, or the API's object). */
    async run(task) {
      const counted = task.api === 'prompt' && !this.usingLocal();   // (the local model counts its own requests)
      if (counted) { this.active++; this.changed(); }
      try { return await this.runTask(task); } finally { if (counted) { this.active--; this.changed(); } }
    },
    /** The work of `run`: a session of the API, the method on it, the text streamed. */
    async runTask({ api, method, input, language = this.language(), want = {}, callOptions = {}, onText, onProgress, signal }) {
      const session = await this.session(api, language, want, { onProgress, signal });
      const options = Object.assign({}, callOptions, signal ? { signal } : {});
      try {
        const streaming = session[method + 'Streaming'];
        if (onText && typeof streaming === 'function') {
          const reader = streaming.call(session, input, options).getReader();
          let text = '';
          for (;;) {
            const { value, done } = await reader.read();
            if (done) break;
            text = aiJoinChunk(text, value);
            onText(text);
          }
          return text;
        }
        return await session[method](input, options);
      } finally {
        if (api === 'prompt' && session.destroy) runSafely('ai session', () => session.destroy());   // (a prompt session keeps what it was told: a fresh one each time)
      }
    },
    /** Shortcut for the Prompt API: `system` instructions, the `user` text (or a list of messages with a picture); `responseConstraint` (a JSON schema) when wanted. */
    prompt(system, user, hooks = {}) {
      return this.run({ api: 'prompt', method: 'prompt', input: user, want: { system, image: !!hooks.image }, language: hooks.language, callOptions: hooks.schema ? { responseConstraint: hooks.schema } : {}, onText: hooks.schema ? null : hooks.onText, onProgress: hooks.onProgress, signal: hooks.signal });
    },
    /** Translates `text` from `source` to `target` (Translator); the result, as text. */
    translate(text, source, target, hooks = {}) {
      if (this.usingLocal() && !this.globalOf('translator')) {   // (no Translator API: the local model translates, one text a call)
        const names = { from: LANGUAGE_NAMES[source] || source, to: LANGUAGE_NAMES[target] || target };
        return this.prompt(ui('ai.localTranslateSystem', names), text, { onText: hooks.onText, onProgress: hooks.onProgress, signal: hooks.signal, language: source }).then(answer => String(answer).trim());
      }
      return this.run({ api: 'translator', method: 'translate', input: text, language: source, want: { source, target }, onText: hooks.onText, onProgress: hooks.onProgress, signal: hooks.signal });
    },
    /** The language `text` is most likely in: { code, confidence } (LanguageDetector), or null. */
    async detect(text, hooks = {}) {
      const results = await this.run({ api: 'detector', method: 'detect', input: text, want: hooks.languages ? { languages: hooks.languages } : {}, onProgress: hooks.onProgress, signal: hooks.signal });
      const best = Array.isArray(results) ? results.find(item => item && item.detectedLanguage && item.detectedLanguage !== 'und') : null;
      return best ? { code: best.detectedLanguage, confidence: Number(best.confidence) || 0 } : null;
    },
    /** How many letters one question to `api` may hold, from the session's inputQuota and measureInputUsage of `sample` (AI_PIECE_LETTERS when the browser does not say). */
    async lettersThatFit(api, language, want = {}, hooks = {}, sample = '') {
      const session = await this.session(api, language, want, hooks);
      try {
        const piece = String(sample || '').slice(0, 4000);
        const units = piece && typeof session.measureInputUsage === 'function' ? Number(await session.measureInputUsage(piece)) : 0;
        return aiLettersThatFit(session.inputQuota, session.inputUsage, piece.length, units, AI_PIECE_LETTERS);
      } catch (error) {
        if (error && error.name === 'AbortError') throw error;
        return AI_PIECE_LETTERS;
      } finally {
        if (api === 'prompt' && session.destroy) runSafely('ai session', () => session.destroy());   // (a prompt session is made fresh for each question)
      }
    },
    /** Lets go of every kept session (the model leaves the memory). */
    reset() {
      Object.values(this.sessions).forEach(session => runSafely('ai session', () => session.destroy && session.destroy()));
      this.sessions = {};
    },

    /* ---- The On-device AI window (AI › On-device AI…) ---- */
    /** The state of one API in words (modelStateView), the browser's own answer in a detail line, and its button: Download, Try to download (no clear
        answer), Try again, or Download (English) when the model is not there for the language but can be downloaded for English. */
    stateHtml(entry, state, language) {
      const id = 'ai-' + entry.id, button = (key, lang) => '<button type="button" data-ai-download="' + entry.id + '"' + (lang ? ' data-ai-lang="' + lang + '"' : '') + '>' + escapeHtml(ui(key)) + '</button>';
      if (downloadWatch.needsRetry(id)) return '<span class="ai-state is-unavailable">' + escapeHtml(downloadWatch.note(id)) + '</span>' + button('download.retry');   // (stuck or failed: what to try, and Try again)
      const share = this.downloads[entry.id];
      if (share !== undefined) return '<span class="ai-state is-downloading">' + escapeHtml(ui('ai.stateDownloadingShare', { percent: Math.round(share * 100) })) + internetBadge(aiNetKind('downloading')) + '</span><progress max="1" value="' + share + '"></progress>';
      if (!state) return '<span class="ai-state is-asking">' + escapeHtml(ui('ai.stateAsking')) + '</span>';
      const view = modelStateView({ state }), name = LANGUAGE_NAMES[language] || language, browser = this.browser().name || ui('models.theBrowser');
      const words = state === 'unavailable' ? ui('ai.stateUnavailable', { language: name }) : state === 'available' ? ui('ai.stateReady') : state === 'missing' ? ui('ai.stateMissing') : ui(view.key);
      const raw = state === 'missing' ? '' : modelSaysText(browser, [{ subject: entry.id === 'translator' ? language + ' \u2192 ' + (language === 'en' ? 'fr' : 'en') : language, raw: this.raws[this.keyOf(entry.id, language, this.wantFor(entry.id, language))] }]);
      const english = state === 'unavailable' && language !== 'en' ? this.known(entry.id, 'en', this.wantFor(entry.id, 'en')) : '';
      const other = ['downloadable', 'downloading', 'unknown'].includes(english) ? '<small class="ai-raw">' + escapeHtml(ui('ai.onlyEnglish', { language: name })) + '</small>' + button('ai.downloadEnglish', 'en') : '';
      return '<span class="ai-state is-' + escapeHtml(state) + '">' + escapeHtml(words) + internetBadge(aiNetKind(state)) + '</span>' +
        (view.button ? button(view.button === 'try' ? 'models.tryDownload' : 'ai.download') : '') + (raw ? '<small class="ai-raw">' + escapeHtml(raw) + '</small>' : '') + other;
    },
    /** Opens the window: the browser, the language, each API with its state and a Download button, what stays private, the limits. */
    openStatus() {
      editorCanvas.finishTyping();
      const dialog = editor.openDialog(ui('ai.statusTitle'), { icon: 'star', done: true });
      const grid = dialog.querySelector('.editor-template-grid');
      const browser = this.browser();
      const deckCodes = [editorLanguages.originalCode()].concat(editorLanguages.list().map(entry => entry.code)).map(aiBaseLanguage);
      const codes = Array.from(new Set(deckCodes.concat(AI_LANGUAGES)));
      const current = this.language();
      grid.innerHTML = '<div class="ai-box"><p class="editor-note is-tip">' + escapeHtml(ui('ai.statusIntro')) + '</p>' +
        '<div class="ai-provider-box"></div>' +
        '<p class="ai-browser">' + escapeHtml(browser.name ? ui('ai.browserIs', { name: browser.name, version: browser.version }) : ui('ai.browserUnknown')) +
        (browser.mobile ? ' ' + escapeHtml(ui('ai.noPhones')) : '') + '</p>' +
        '<label class="ai-language"><span>' + escapeHtml(ui('ai.languageLabel')) + '</span><select data-ai-language>' +
        codes.map(code => '<option value="' + escapeHtml(code) + '"' + (code === current ? ' selected' : '') + '>' + escapeHtml(LANGUAGE_NAMES[code] || code) + '</option>').join('') + '</select></label>' +
        '<div class="ai-table-wrap"><table class="ai-table"><thead><tr><th>' + escapeHtml(ui('ai.colApi')) + '</th><th>' + escapeHtml(ui('ai.colUse')) + '</th><th>' + escapeHtml(ui('ai.colState')) + '</th></tr></thead><tbody></tbody></table></div>' +
        '<p class="editor-note">' + escapeHtml(ui('ai.privacy')) + '</p><p class="editor-note">' + escapeHtml(ui('ai.sizeNote')) + '</p>' +
        (this.any() ? '' : '<p class="editor-note is-warning">' + escapeHtml(ui('ai.noneHere')) + '</p>') +
        '<div class="editor-buttons"><button type="button" data-ai-recheck>' + escapeHtml(ui('ai.checkAgain')) + '</button></div>' +
        '<details class="models-fold"><summary>' + escapeHtml(ui('ai.allModels')) + '</summary><div class="models-list"></div></details></div>';
      const box = grid.querySelector('.ai-box');
      box.querySelector('.ai-provider-box').innerHTML = localAI.panelHtml();
      localAI.bindPanel(box);
      const draw = () => {
        const language = this.language();
        box.querySelector('tbody').innerHTML = AI_APIS.map(entry => {
          const want = this.wantFor(entry.id, language);
          const found = this.globalOf(entry.id);
          return '<tr data-api="' + entry.id + '"><th scope="row">' + escapeHtml(ui(entry.name)) + '<small>' + escapeHtml(found ? found.name : entry.global) + '</small></th><td>' + escapeHtml(ui(entry.use)) + '</td><td>' + this.stateHtml(entry, this.known(entry.id, language, want), language) + '</td></tr>';
        }).join('');
      };
      const ask = () => { this.checkedAt = 0; draw(); this.refresh(() => { if (box.isConnected) draw(); }, 0); };
      const fold = box.querySelector('.models-fold');   // every model by language, with the browser's own answers (16-on-device-models)
      fold.addEventListener('toggle', () => { if (fold.open) onDeviceModels.show(fold.querySelector('.models-list')); });
      box.addEventListener('change', event => {
        if (!event.target.matches('[data-ai-language]')) return;
        this.chosenLanguage = event.target.value === aiBaseLanguage(editorLanguages.code() || editorLanguages.originalCode()) ? '' : event.target.value;
        ask();
      });
      box.addEventListener('click', event => {
        if (event.target.closest('[data-ai-recheck]')) { ask(); return; }
        const button = event.target.closest('[data-ai-download]');
        if (!button) return;
        const api = button.dataset.aiDownload, language = button.dataset.aiLang || this.language();
        const want = this.wantFor(api, language);
        button.disabled = true;
        this.downloads[api] = 0;
        const watch = downloadWatch.begin('ai-' + api, () => { if (box.isConnected) draw(); });   // (a stall or a failure shows in plain words with Try again)
        this.session(api, language, want, { onProgress: share => { watch.progress(share); if (box.isConnected) draw(); } })   // (the click lets the browser start the download: no await before create())
          .then(() => { watch.done(); this.checkedAt = 0; this.refresh(() => { if (box.isConnected) draw(); }, 0); showToast(ui('ai.downloaded', { name: ui(AI_APIS.find(entry => entry.id === api).name) })); })
          .catch(error => { if (!watch.current()) return; delete this.downloads[api]; watch.fail(error); if (box.isConnected) draw(); showToast(aiFailedText(error)); });
        draw();
      });
      ask();
    },
  };

  /* ---- A result to look at first: Accept (one undo step), Try again or Cancel ----
     aiPreview.open({ title, intro, original, instruction, make(hooks) → text or { text, detailsHtml }, accept(text), acceptLabel, editable, multiLine }):
     `make` gets { onText, onProgress, signal, instruction } and is run at once (or when Make is pressed, for a tool that
     needs an instruction first). The result streams into a text field the person may still change; Cancel or Esc stops it. */
  const aiPreview = {
    controller: null,
    /** Opens the window of one AI task: its fields, the result and its buttons. */
    open(task) {
      editorCanvas.finishTyping();
      const dialog = editor.openDialog(task.title, { icon: 'star' });
      const grid = dialog.querySelector('.editor-template-grid');
      grid.innerHTML = this.boxHtml(task);
      const box = grid.querySelector('.ai-preview');
      const view = {   // the window's parts; `made`: a result came in (Accept may be used)
        result: box.querySelector('.ai-result textarea'), progress: box.querySelector('.ai-progress'), details: box.querySelector('.ai-details'),
        accept: box.querySelector('[data-ai="accept"]'), again: box.querySelector('[data-ai="again"]'), stop: box.querySelector('[data-ai="stop"]'),
        instruction: box.querySelector('.ai-instruction textarea'), made: false,
      };
      const { result, accept, again, instruction } = view;
      if (task.original) box.querySelector('.ai-original p').textContent = task.original;
      if (instruction) { instruction.value = task.instruction || ''; instruction.placeholder = ui(task.instructionPlaceholder || 'ai.instructionPlaceholder'); }
      grid.whenClosed = () => { this.stop(); return null; };   // (Cancel, Esc or Done: whatever runs stops)
      again.disabled = !this.canMake(view);
      box.addEventListener('click', event => {
        const what = event.target.closest('[data-ai]');
        if (!what) return;
        if (what.dataset.ai === 'again') this.run(task, view);
        else if (what.dataset.ai === 'stop') this.stop();
        else if (what.dataset.ai === 'accept' && this.canAccept(task, view)) {
          const text = result.value;
          editor.closeDialog();
          runSafely('ai accept', () => task.accept(text));
        }
      });
      result.addEventListener('input', () => { accept.disabled = !this.canAccept(task, view); });
      if (instruction) {
        setTimeout(() => instruction.focus(), 0);
        instruction.addEventListener('input', () => { if (!this.controller) again.disabled = !this.canMake(view); });
        instruction.addEventListener('keydown', event => { if (event.key === 'Enter' && (event.ctrlKey || event.metaKey) && this.canMake(view)) { event.preventDefault(); this.run(task, view); } });
      } else this.run(task, view);
    },
    /** Accept may be used: a result is in, it is not empty and it differs from the original (a result like the original changes nothing). */
    canAccept(task, view) { return view.made && !!view.result.value.trim() && view.result.value !== (task.original || ''); },
    /** Make waits for an instruction, when the task asks for one. */
    canMake(view) { return !view.instruction || !!view.instruction.value.trim(); },
    /** Runs the task once (a run still going stops first): the text comes into the result as it is made. */
    run(task, view) {
      const { result, progress, details, accept, again, stop, instruction } = view;
      this.stop();
      const controller = this.controller = new AbortController();
      view.made = false; accept.disabled = true; again.disabled = true; stop.hidden = false;
      result.value = ''; details.innerHTML = '';
      progress.textContent = ui('ai.working');
      const hooks = {
        signal: controller.signal, instruction: instruction ? instruction.value.trim() : '',
        onText: text => { if (this.controller === controller) result.value = text; },
        onProgress: share => { if (this.controller === controller) progress.textContent = ui('ai.downloadingShare', { percent: Math.round(share * 100) }); },
      };
      const replaced = () => !!this.controller && this.controller !== controller;   // (a newer run took over this window)
      Promise.resolve().then(() => task.make(hooks)).then(answer => {
        if (replaced() || controller.signal.aborted) return;
        const text = typeof answer === 'string' ? answer : (answer && answer.text) || '';
        result.value = text;
        details.innerHTML = (answer && answer.detailsHtml) || '';
        progress.textContent = text.trim() ? ui('ai.done') : ui('ai.empty');
        view.made = true; accept.disabled = !this.canAccept(task, view);
      }).catch(error => {
        if (replaced()) return;
        progress.textContent = controller.signal.aborted ? ui('ai.stopped') : aiFailedText(error);
      }).finally(() => {
        if (replaced()) return;
        this.controller = null;
        again.disabled = !this.canMake(view); stop.hidden = true;
        if (!accept.disabled) accept.focus();
      });
    },
    /** The window's markup for a task: its tip, the original, the instruction, the result and the buttons. */
    boxHtml(task) {
      return '<div class="ai-box ai-preview">' +
        '<p class="editor-note is-tip">' + escapeHtml(task.intro || ui('ai.previewIntro')) + '</p>' +
        (task.original ? '<div class="ai-original"><b>' + escapeHtml(ui('ai.original')) + '</b><p></p></div>' : '') +
        (task.instruction !== undefined ? '<label class="ai-instruction"><span>' + escapeHtml(ui(task.instructionLabel || 'ai.instruction')) + '</span><textarea rows="2"></textarea></label>' : '') +
        '<p class="ai-progress" role="status" aria-live="polite"></p>' +
        '<label class="ai-result"><span>' + escapeHtml(ui('ai.result')) + '</span><textarea rows="' + (task.multiLine ? 9 : 4) + '"' + (task.editable === false ? ' readonly' : '') + '></textarea></label>' +
        '<div class="ai-details"></div>' +
        '<p class="editor-note ai-warn">' + escapeHtml(ui('ai.checkFacts')) + '</p>' +
        '<div class="editor-buttons"><button type="button" class="is-primary" data-ai="accept" disabled>' + escapeHtml(task.acceptLabel || ui('ai.accept')) + '</button>' +
        '<button type="button" data-ai="again">' + escapeHtml(ui(task.instruction !== undefined ? 'ai.make' : 'ai.tryAgain')) + '</button>' +
        '<button type="button" data-ai="stop" hidden>' + escapeHtml(ui('ai.stop')) + '</button></div></div>';
    },
    /** Stops what runs (the model stops making text). */
    stop() {
      if (this.controller) { const controller = this.controller; this.controller = null; controller.abort(); }
    },
  };
