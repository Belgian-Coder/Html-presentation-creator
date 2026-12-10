//@ Section 16: on-device models' pure helpers: the browser's model APIs under their old and new names (modelApiOf, speechModelApi), language codes, an answer read as a state, and that state in plain words with its button (modelStateView).
//@ where: shared
  /* ---- On-device models: pure helpers (tests/on-device-models.test.mjs, tests/on-device-ai.test.mjs) ----
     Chrome and Edge renamed their on-device APIs between versions (window.ai.languageModel, translation.createTranslator, then the
     globals LanguageModel, Translator, …) and their answers ('readily', 'after-download', 'no', then 'available', 'downloadable',
     'unavailable'). modelApiOf finds whichever this browser has and gives one shape: { name, legacy, availability(options), create(options) };
     modelAnswerState reads any answer (an unknown one, or a throw, is 'unknown': a Try to download is offered); modelStateView says what
     the person sees and which button. The live captions, the Tech check, the coach, the editor's AI and the On-device models list use them. */
  /** The browser by its user agent: { name ('Edge', 'Chrome', 'Opera', 'Firefox', 'Safari' or ''), version (major), mobile }. */
  function aiBrowserOf(userAgent) {
    const text = String(userAgent || '');
    const mobile = /Mobi|Android|iPhone|iPad/i.test(text);
    const rules = [['Edge', /Edg(?:e|A|iOS)?\/(\d+)/], ['Opera', /OPR\/(\d+)/], ['Samsung Internet', /SamsungBrowser\/(\d+)/], ['Firefox', /(?:Firefox|FxiOS)\/(\d+)/], ['Chrome', /(?:Chrome|CriOS)\/(\d+)/], ['Safari', /Version\/(\d+)[^ ]* (?:Mobile\/\S+ )?Safari/]];
    for (const [name, pattern] of rules) {
      const found = pattern.exec(text);
      if (found) return { name, version: found[1], mobile };
    }
    return { name: '', version: '', mobile };
  }
  /** 'nl-BE' gives 'nl', '' gives 'en' (the APIs take a base language code). */
  function aiBaseLanguage(code) { return String(code || '').toLowerCase().split(/[-_]/)[0].replace(/[^a-z]/g, '') || 'en'; }
  /** The options of create() and availability() of one API (`api`: an id of AI_APIS) for text in `language`. `want`: { type, tone, length, format, context,
      image (the Prompt API also takes a picture), source and target (Translator), languages (LanguageDetector) }. The instructions are English, so 'en' is an expected context language too. */
  function aiOptionsFor(api, language, want = {}) {
    const lang = aiBaseLanguage(language), withEnglish = lang === 'en' ? ['en'] : [lang, 'en'];
    if (api === 'prompt') {
      const inputs = [{ type: 'text', languages: withEnglish }];
      if (want.image) inputs.push({ type: 'image' });
      return { expectedInputs: inputs, expectedOutputs: [{ type: 'text', languages: [lang] }] };
    }
    if (api === 'translator') return { sourceLanguage: aiBaseLanguage(want.source || language), targetLanguage: aiBaseLanguage(want.target || 'en') };
    if (api === 'detector') return want.languages ? { expectedInputLanguages: want.languages.map(aiBaseLanguage) } : {};
    if (api === 'proofreader') return { expectedInputLanguages: [lang], includeCorrectionTypes: true, includeCorrectionExplanations: true, correctionExplanationLanguage: lang };
    const options = { expectedInputLanguages: [lang], expectedContextLanguages: withEnglish, outputLanguage: lang };
    if (api === 'summarizer') Object.assign(options, { type: want.type || 'key-points', length: want.length || 'medium', format: want.format || 'plain-text' });
    if (api === 'writer') Object.assign(options, { tone: want.tone || 'neutral', length: want.length || 'short', format: want.format || 'plain-text' });
    if (api === 'rewriter') Object.assign(options, { tone: want.tone || 'as-is', length: want.length || 'as-is', format: want.format || 'plain-text' });
    if (want.context) options.sharedContext = want.context;
    return options;
  }
  /** A language code in the usual form: 'nl_be' and 'NL-be' give 'nl-BE', 'zh-hant-tw' gives 'zh-Hant-TW'; '' when it is no code. */
  function modelLanguageTag(code) {
    const parts = String(code || '').trim().replace(/_/g, '-').split('-').filter(Boolean);
    if (!parts.length || !/^[a-z]{2,3}$/i.test(parts[0])) return '';
    return [parts[0].toLowerCase()].concat(parts.slice(1).map(part => (/^[a-z]{2}$/i.test(part) ? part.toUpperCase() : part.length === 4 ? part.charAt(0).toUpperCase() + part.slice(1).toLowerCase() : part.toLowerCase()))).join('-');
  }
  /** The codes to ask a model API about for `code`: the base code first ('nl'), then the full one ('nl-BE') when it differs. */
  function modelLanguageTries(code) {
    const tag = modelLanguageTag(code), base = tag.split('-')[0];
    return [base, tag].filter((value, i, all) => value && all.indexOf(value) === i);
  }
  /** Any answer of availability() as 'available', 'downloadable', 'downloading', 'unavailable', 'blocked' (a file page the browser will not
      ask from: `filePage`) or 'unknown' (no answer, a word it does not know, false, or a throw: a download may still work). */
  function modelAnswerState(raw, filePage) {
    if (raw && typeof raw === 'object' && 'name' in raw && 'message' in raw) return filePage && ['SecurityError', 'NotAllowedError'].includes(raw.name) ? 'blocked' : 'unknown';
    if (raw === true) return 'available';
    const known = { available: 'available', readily: 'available', downloadable: 'downloadable', 'after-download': 'downloadable', downloading: 'downloading', unavailable: 'unavailable', no: 'unavailable' };
    return known[String(raw == null ? '' : raw).trim().toLowerCase()] || 'unknown';
  }
  /** The browser's own answer as a short text for the detail line ('unavailable', 'RangeError: Invalid language tag'); '' when it gave none. */
  function modelAnswerText(raw) {
    if (raw == null) return '';
    if (typeof raw === 'object' && 'name' in raw && 'message' in raw) return String(raw.name || 'Error') + ': ' + String(raw.message || '').slice(0, 120);
    if (typeof raw === 'object') { try { return JSON.stringify(raw).slice(0, 120); } catch (error) { return String(raw); } }
    return String(raw);
  }
  /** A model's language or pair in words, in `language` ("en-US" as "English (United States)", "nl \u2192 fr" as "Dutch \u2192 French"); a code it does not know stays. */
  function modelSubjectName(subject, language) {
    const text = String(subject || '');
    if (!text) return '';
    let names = null;
    try { names = new Intl.DisplayNames([language || 'en'], { type: 'language', languageDisplay: 'standard' }); } catch (error) { return text; }
    const one = code => { try { return names.of(code.trim()) || code.trim(); } catch (error) { return code.trim(); } };   // (an unknown code stays as it is)
    return text.split(/\s*\u2192\s*/).map(one).join(' \u2192 ');
  }
  /** What the browser said, grouped by answer in the order first met: [{ answer (its own words, '' none), subjects (['nl-BE', 'nl-NL']) }]. items: [{ subject, raw }]. */
  function modelSaysGroups(items) {
    const groups = [];
    (Array.isArray(items) ? items : []).forEach(item => {
      const answer = modelAnswerText(item && item.raw);
      let group = groups.find(entry => entry.answer === answer);
      if (!group) groups.push(group = { answer, subjects: [] });
      if (item && item.subject && !group.subjects.includes(item.subject)) group.subjects.push(item.subject);
    });
    return groups;
  }
  /** A size in bytes as '850 MB' or '1.2 GB' ('' when it is not known). */
  function modelSizeText(bytes) {
    const size = Number(bytes);
    if (!(size > 1)) return '';
    if (size >= 1e9) return (Math.round(size / 1e8) / 10) + ' GB';
    return Math.max(1, Math.round(size / 1e6)) + ' MB';
  }
  /** How one model shows: { key (its state in plain words, an interface text), button ('' none, 'download', 'try' when the state is unknown, 'retry'), tone }.
      item: { state (available, downloadable, downloading, unavailable, unknown, missing, blocked), following (this page follows its download now),
      share (0 to 1 when that download tells its progress), failed (the last try stalled or failed), size (bytes, when known) }. The browser's own "downloading" keeps Download: an earlier try may be stuck. */
  function modelStateView(item) {
    const state = (item && item.state) || 'unknown', share = item && typeof item.share === 'number' ? item.share : null;
    if (state === 'available') return { key: 'models.ready', button: '', tone: 'ready' };
    if (item && item.failed) return { key: 'models.failed', button: 'retry', tone: 'no' };
    if (share !== null || (item && item.following)) return { key: share !== null ? 'models.downloadingShare' : 'models.downloading', button: '', tone: 'busy' };
    if (item && item.waiting) return { key: 'models.waiting', button: '', tone: 'busy' };
    if (state === 'downloadable') return { key: item.size ? 'models.downloadSize' : 'models.download', button: 'download', tone: 'download' };
    if (state === 'downloading') return { key: 'models.downloadingBrowser', button: 'download', tone: 'busy' };
    if (state === 'unavailable') return { key: item && item.speech ? 'models.unavailableSpeech' : item && item.language ? 'models.unavailableLanguage' : 'models.unavailable', button: '', tone: 'no' };
    if (state === 'missing') return { key: 'models.missing', button: '', tone: 'no' };
    if (state === 'blocked') return { key: 'models.blocked', button: '', tone: 'no' };
    return { key: 'models.unknown', button: 'try', tone: 'unknown' };
  }
  /** The APIs that share the one Gemini Nano base model in Chrome (one download serves all of them). */
  /** True when the API `api` runs on the shared Gemini Nano model. */
  function modelIsGemini(api) { return ['prompt', 'summarizer', 'writer', 'rewriter', 'proofreader'].includes(api); }
  /** The progress a Gemini Nano row can show for a download of a sibling row (same language, other Gemini API): undefined when none of them downloads, else the largest share (null when none tells its share). rows: [{ id, api, subject }]; progressOf(id): undefined (not downloading), null (downloading, no share yet) or 0 to 1. */
  function modelSharedDownload(rows, row, progressOf) {
    if (!row || !modelIsGemini(row.api)) return undefined;
    let found, best = null;
    (Array.isArray(rows) ? rows : []).forEach(other => {
      if (other === row || other.id === row.id || !modelIsGemini(other.api) || other.subject !== row.subject) return;
      const progress = progressOf(other.id);
      if (progress === undefined) return;
      found = true;
      if (typeof progress === 'number' && (best === null || progress > best)) best = progress;
    });
    return found ? best : undefined;
  }
  /** A group's button state: { pending (ids that can start now, in order), busy (a row of the group runs or waits) }. rows: [{ id, api, start, state }]; inGroup(row): true for the group; isBusy(id): true while that row runs or waits. */
  function modelGroupState(rows, inGroup, isBusy) {
    const members = (Array.isArray(rows) ? rows : []).filter(inGroup);
    const busy = members.some(row => isBusy(row.id));
    const pending = members.filter(row => row.start && (row.state === 'downloadable' || row.state === 'unknown') && !isBusy(row.id)).map(row => row.id);
    return { pending, busy };
  }
  /** A Download press: { start (true: begin now), queue (the ids waiting for the running download, in order, no repeats) }. The browser downloads one model at a time. */
  function modelQueueAdd(queue, id, busy) {
    const list = Array.isArray(queue) ? queue : [];
    if (!busy) return { start: true, queue: list.filter(item => item !== id) };
    return { start: false, queue: list.includes(id) ? list : list.concat(id) };
  }
  /** The next waiting download to start: { id ('' none), queue (the rest, without the ones `usable(id)` refuses: gone or already ready) }. */
  function modelQueueNext(queue, usable) {
    const list = (Array.isArray(queue) ? queue : []).slice();
    while (list.length) { const id = list.shift(); if (usable(id)) return { id, queue: list }; }
    return { id: '', queue: [] };
  }
  /** The interface text of a model's button ('download', 'try', 'retry'; '' none). */
  function modelButtonKey(button) { return { download: 'download.now', try: 'models.tryDownload', retry: 'download.retry' }[button] || ''; }
  /** The browser's model API `api` (prompt, summarizer, writer, rewriter, proofreader, translator, detector) under whichever name `scope` (self) has it:
      the globals (LanguageModel, Translator, …), else window.ai.* (Chrome 127 to 137: capabilities()), else translation.* (Chrome 129 to 130).
      Returns { name, legacy, availability(options) (a promise of the raw answer, undefined when the browser cannot say), create(options) } or null. */
  function modelApiOf(scope, api) {
    const s = scope || {}, ai = s.ai && typeof s.ai === 'object' ? s.ai : {};
    const later = (ask, options) => { try { return Promise.resolve(ask(options)); } catch (error) { return Promise.reject(error); } };
    const global = { prompt: 'LanguageModel', summarizer: 'Summarizer', writer: 'Writer', rewriter: 'Rewriter', proofreader: 'Proofreader', translator: 'Translator', detector: 'LanguageDetector' }[api];
    const modern = global ? s[global] : null;
    if (modern && typeof modern.create === 'function') {
      return { name: global, legacy: false, availability: options => (typeof modern.availability === 'function' ? later(o => modern.availability(o), options) : Promise.resolve(undefined)), create: options => modern.create(options) };
    }
    const oldName = { prompt: 'languageModel', summarizer: 'summarizer', writer: 'writer', rewriter: 'rewriter', proofreader: 'proofreader', translator: 'translator', detector: 'languageDetector' }[api];
    const old = oldName ? ai[oldName] : null;
    if (old && typeof old.create === 'function') {
      const ask = async (options = {}) => {
        if (typeof old.availability === 'function') return old.availability(options);
        if (typeof old.capabilities !== 'function') return undefined;
        const can = await old.capabilities();
        if (!can) return undefined;
        if (api === 'translator' && typeof can.languagePairAvailable === 'function') return can.languagePairAvailable(options.sourceLanguage, options.targetLanguage);
        const wanted = (options.expectedInputLanguages || [])[0];
        if (wanted && typeof can.languageAvailable === 'function' && can.available !== 'no') return can.languageAvailable(wanted);
        return can.available;
      };
      return { name: 'ai.' + oldName, legacy: true, availability: options => later(ask, options), create: options => old.create(options) };
    }
    if (api === 'prompt' && typeof ai.createTextSession === 'function') {
      return { name: 'ai.createTextSession', legacy: true, availability: () => later(() => (typeof ai.canCreateTextSession === 'function' ? ai.canCreateTextSession() : undefined)), create: options => ai.createTextSession(options) };
    }
    const translation = s.translation && typeof s.translation === 'object' ? s.translation : null;
    if (translation && api === 'translator' && typeof translation.createTranslator === 'function') {
      return { name: 'translation.createTranslator', legacy: true, availability: options => later(o => (typeof translation.canTranslate === 'function' ? translation.canTranslate(o) : undefined), options), create: options => translation.createTranslator(options) };
    }
    if (translation && api === 'detector' && typeof translation.createDetector === 'function') {
      return { name: 'translation.createDetector', legacy: true, availability: () => later(() => (typeof translation.canDetect === 'function' ? translation.canDetect() : undefined)), create: options => translation.createDetector(options) };
    }
    return null;
  }
  /** On-device speech recognition of the browser's SpeechRecognition class: { name, available(locale) (a promise of the raw answer), install(locale), setLocal(recognition, on) }
      for available() and install() with processLocally (Chrome and Edge 139+), or the older availableOnDevice() and installOnDevice() with `mode`; null when it has neither. */
  function speechModelApi(Recognition) {
    if (!Recognition) return null;
    const later = ask => { try { return Promise.resolve(ask()); } catch (error) { return Promise.reject(error); } };
    if (typeof Recognition.available === 'function') {
      return { name: 'SpeechRecognition.available', available: locale => later(() => Recognition.available({ langs: [locale], processLocally: true })),
        install: locale => (typeof Recognition.install === 'function' ? Recognition.install({ langs: [locale], processLocally: true }) : Promise.reject(new Error('SpeechRecognition.install is missing'))),
        setLocal: (recognition, on) => { if ('processLocally' in recognition) recognition.processLocally = on; else if ('mode' in recognition) recognition.mode = on ? 'ondevice-only' : 'cloud-only'; } };
    }
    if (typeof Recognition.availableOnDevice === 'function') {
      return { name: 'SpeechRecognition.availableOnDevice', available: locale => later(() => Recognition.availableOnDevice(locale)),
        install: locale => (typeof Recognition.installOnDevice === 'function' ? Recognition.installOnDevice(locale) : Promise.reject(new Error('SpeechRecognition.installOnDevice is missing'))),
        setLocal: (recognition, on) => { if ('mode' in recognition) recognition.mode = on ? 'ondevice-only' : 'cloud-only'; else if ('processLocally' in recognition) recognition.processLocally = on; } };
    }
    return null;
  }
