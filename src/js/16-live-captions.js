//@ Section 16: liveCaptions, speech recognition shown as captions under the slide (Settings › Live captions), on this computer when it can, through the server when it must.
//@ uses: CONFIG, stage, deck, storage, showToast, runSafely, downloadWatch, captionRetryMs, stopWhenOffline, isOffline, ui, sync, sendToPeer, settingsPanel, readingView, captionMode, captionSegments, captionLocales, bestCaptionLocale, captionBase, captionDefaultLanguage, captionLines, captionView, captionSpot, captionPaused, mergeCaptionWords, captionTranslation, captionControls, microphone, releaseMicrophone, rehearsalCoach, withoutFillersHeard, voiceFollow, transcriptKeeper, captionLanguageLabel, speechModelApi, modelAnswerState, modelLanguageTag, CAPTION_SCALES, captionSizeOf, captionSizeStep (from 01-config, 02-state, 03-helpers, 03c-interface, 04-texts, 05-sync, 13-settings-panel, 16c-reading-view, 16-caption-helpers, 16-caption-translation, 16-microphone, 10-rehearsal-coach, 16-voice-follow, 16-transcript-keeper, 16-model-helpers)
//@ where: shared
  /* ---- Live captions ----
     Speech is recognised on this computer (processLocally, Chrome and Edge 139+) when the language is downloaded: private and offline.
     Otherwise the browser's speech server does it (internet). captionMode (16-caption-helpers) decides; a lost connection or a failing
     server moves to this computer at once, keeping the line. Nothing is sent anywhere by this page: the browser does the recognition. */
  /** Sets the one caption size of this window (--caption-scale on the page: the caption box, the overlay's line, the reading view's line and a narration's box read it). */
  function applyCaptionScale(size) { document.documentElement.style.setProperty('--caption-scale', String(CAPTION_SCALES[captionSizeOf(size)])); }
  /** Puts a caption (and its translations, each labelled by language, each under the original) into `element`; `only` (a language code, or
      'translated') keeps those; `listening` with nothing to show puts a quiet dot (words heard, their translation still coming). */
  function paintCaption(element, text, lang, lines, only, listening) {
    const list = captionLines(text, lang, lines, only), keptTools = Array.from(element.querySelectorAll(':scope > .cap-tools'));   // (the size buttons stay when the words are drawn again)
    element.classList.toggle('has-lines', list.length > 1 || (list.length === 1 && !list[0].original));
    if (!list.length && listening) {
      const dot = document.createElement('span');
      dot.className = 'cap-listening';
      dot.setAttribute('aria-hidden', 'true');
      element.replaceChildren(dot, ...keptTools);
      delete element.dataset.capRows;
      return;
    }
    const labelled = element.classList.contains('has-lines'), rows = labelled ? list : list.slice(0, 1);
    const kind = line => (labelled ? 'cap-line' + (line.original ? '' : ' is-translated') + ':' + line.lang : 'plain');
    if (element.dataset.capRows !== rows.map(kind).join('|')) {   // (other languages or a new layout: the rows are made again; else only their words change)
      element.dataset.capRows = rows.map(kind).join('|');
      element.replaceChildren(...rows.map(line => {
        const words = document.createElement('span');
        words.className = 'cap-text';
        if (!labelled) return words;
        const row = document.createElement('div');
        row.className = 'cap-line' + (line.original ? '' : ' is-translated');
        row.lang = line.lang;
        const tag = document.createElement('span');
        tag.className = 'cap-lang';
        tag.textContent = line.lang.toUpperCase();
        row.append(tag, words);
        return row;
      }), ...keptTools);
    }
    element.querySelectorAll('.cap-text').forEach((words, i) => paintCaptionWords(words, rows[i].text));
  }
  /** Puts a caption's words into `box` one span per word: the words that stay are left alone, the new ones fade in (CSS .cap-w.is-new);
      words gone at the front (a roll-up) go without the others moving. */
  function paintCaptionWords(box, text) {
    let holder = box.firstElementChild;
    if (!holder) { holder = document.createElement('span'); holder.className = 'cap-words'; box.appendChild(holder); }
    const spans = [...holder.querySelectorAll('.cap-w')], next = String(text || '').split(/\s+/).filter(Boolean);
    if (holder.childNodes.length !== spans.length * 2 - (spans.length ? 1 : 0)) { holder.replaceChildren(); spans.length = 0; }   // (something else was put there: made again)
    const { drop, keep } = captionWordsKept(spans.map(span => span.textContent), next);
    const gone = node => { const space = node.previousSibling || node.nextSibling; if (space && space.nodeType === 3) space.remove(); node.remove(); };
    spans.slice(drop + keep).forEach(gone);
    spans.slice(0, drop).forEach(gone);
    next.slice(keep).forEach(word => {
      if (holder.firstChild) holder.appendChild(document.createTextNode(' '));
      const span = document.createElement('span');
      span.className = 'cap-w is-new';
      span.textContent = word;
      holder.appendChild(span);
    });
  }

  /** The best locale of `language` for recognition on this computer: { best: { locale, state } or null, blocked (a file page the browser will not ask from),
      answers ([{ locale, raw, state }]: what the browser said for each locale, for the detail line) }. Any answer is read (modelAnswerState), old names too (speechModelApi). */
  async function onDeviceLocale(Recognition, language) {
    const api = speechModelApi(Recognition), results = [], answers = [], filePage = location.protocol === 'file:';
    let blocked = false;
    if (!api) return { best: null, blocked, answers };
    for (const locale of captionLocales(language)) {
      let raw;
      try { raw = await api.available(locale); } catch (error) { raw = error; }
      const state = modelAnswerState(raw, filePage);
      answers.push({ locale, raw, state });
      if (state === 'blocked') blocked = true;
      else results.push({ locale, state });
      if (state === 'available') break;
    }
    return { best: bestCaptionLocale(results), blocked, answers };
  }

  const liveCaptions = {
    recognition: null,
    on: false,            // the presenter wants captions
    introTools: false,    // captions just started: the size buttons show once for a few seconds
    hideTimer: null,
    bandRoom: 0,          // the height of the band the bar was put in (a bar that grows taller is placed again)
    finalText: '',
    segments: [],         // the final phrases of the line (finalText is them joined)
    shown: '',            // the line heard so far (the original words; what shows of them is captionView's choice)
    shownAt: 0,           // when the original words on show were heard (they never go back to older words)
    lineAt: 0,            // when the line's first words were heard (the original waits at most CONFIG.captions.pairWaitMs for its translation)
    viewTimer: 0,
    heardAt: 0,           // when words were last heard (a pause starts a new line)
    machine: { mode: 'off', online: true, local: 'unsupported', serverFailed: false, quickEnds: 0 },
    locale: '',           // the locale recognised on this computer (nl-NL may be there when nl-BE is not)
    answers: [],          // what the browser said for each locale of the language ([{ locale, raw, state }]: the detail line under the state)
    checkedFor: '',       // the language whose on-device availability is known
    noticed: {},          // messages already shown (once per language)
    micBlocked: false,    // stopped because the microphone was refused (Settings says so until the next start)
    watching: false,
    retryTimer: 0,
    laterTimer: 0,        // a restart after the browser stopped the recognition while this window was away
    lastError: '',        // the last error of the recognition that runs ('aborted': the browser stopped it)
    track: null,          // the chosen microphone's track, given to the recognition (microphone.forSpeech)
    trackStream: null,
    startToken: 0,        // changes at every start and stop (a start that waits ends when it changed)
    starting: false,
    lineNo: 0,            // counts the caption lines (a new line may take a new place: display)
    rolls: {},            // per language, the first word the box shows of the line ({ start, anchor }: captionRoll)

    /** The browser's speech recognition constructor (null when there is none). */
    Recognition() { return window.SpeechRecognition || window.webkitSpeechRecognition; },
    /** true when this browser has speech recognition. */
    isSupported() { return !!this.Recognition(); },
    /** The browser's on-device speech API (new or old names: speechModelApi), or null. */
    speechApi() { return speechModelApi(this.Recognition()); },
    /** true when this browser can recognise speech on this computer (Chrome and Edge 139+, or the older availableOnDevice). */
    canRunLocally() { return !!this.speechApi(); },
    /** The caption choices kept in this browser. */
    saved() { return storage.read(CONFIG.storageKeys.captions) || {}; },
    /** Keeps a change of the caption choices in this browser. */
    save(patch) { storage.write(CONFIG.storageKeys.captions, { ...this.saved(), ...patch }); },
    /** The language the captions listen for: saved in this browser, else the one of CONFIG.captions.languages that the slides are written in (<html lang>), else the first. */
    language() {
      const saved = this.saved();
      return typeof saved.language === 'string' ? saved.language : captionDefaultLanguage(CONFIG.captions.languages, document.documentElement.lang);
    },
    /** The name of the language the captions listen for, as a sentence of the interface takes it ("Nederlands"; French: "néerlandais"). */
    languageName() { return languageInText(captionLanguageLabel(CONFIG.captions.languages, this.language(), false), this.language(), interfaceLanguage()); },
    /** Keeps the chosen language, checks it on this computer and restarts the captions when they are on. */
    async saveLanguage(code) {
      this.save({ language: code });
      const was = this.on;
      if (was) this.stop();
      await this.checkLocal();
      captionTranslation.check();
      if (was) this.start();
    },

    /** Asks the browser whether the language can run on this computer: available (downloaded), downloadable, downloading or unavailable. */
    async checkLocal() {
      const language = this.language();
      if (!this.canRunLocally()) { this.checkedFor = language; this.answers = []; this.feed({ type: 'local', local: 'unsupported' }); return this.machine.local; }
      const { best, blocked, answers } = await onDeviceLocale(this.Recognition(), language);
      if (this.language() !== language) return this.machine.local;   // (the language changed while the browser answered: this answer is for the old one)
      this.answers = answers;
      this.locale = best ? best.locale : modelLanguageTag(language) || language;
      this.checkedFor = language;
      this.feed({ type: 'local', local: best ? best.state : blocked ? 'blocked' : 'unavailable' });
      return this.machine.local;
    },
    /** Downloads the language for use on this computer: call it from a click (the browser asks for one), install() starts before anything is awaited.
        A download that gives no answer for CONFIG.captions.stallMs is said to be stuck (downloadWatch), and Download can be pressed again. */
    async install() {
      const api = this.speechApi();
      if (!api || stopWhenOffline()) return false;
      const watch = downloadWatch.begin('speech', () => captionControls.render());
      let done = false, failure = null;
      const asked = (() => { try { return api.install(this.locale || modelLanguageTag(this.language()) || this.language()); } catch (error) { return Promise.reject(error); } })();   // (now, inside the click)
      this.feed({ type: 'local', local: 'downloading' });
      try { done = await asked; } catch (error) { failure = error; }
      if (!watch.current()) return false;   // (Download pressed again meanwhile: that try decides)
      await this.checkLocal();
      if (done !== false && this.machine.local === 'available') { watch.done(); return true; }   // (an old browser answers undefined: the new state decides)
      watch.fail(failure || new Error(done === false ? ui('models.refused') : 'download'));
      if (this.machine.local === 'downloading') this.feed({ type: 'local', local: 'downloadable' });   // (the browser still says downloading: Download may be pressed again)
      showToast(ui('download.failedToast', { name: this.languageName() }));
      return false;
    },

    /** Feeds an event to captionMode and acts on the answer: restart the recognition, stop it, show a message once. */
    feed(event) {
      const before = this.machine;
      const next = this.machine = captionMode(before, event, CONFIG.captions.maxQuickRestarts);
      if ((!this.on || this.starting) && event.type !== 'start') { this.machine.mode = 'off'; this.machine.restart = false; }   // (while starting, e.g. waiting for the microphone, a check that comes in only updates the state: it never turns the captions off)
      else {
        if (next.notice) this.notify(next.notice);
        if (next.mode === 'off') {   // (stopped by itself: no microphone, a language it cannot hear, or it keeps failing)
          this.on = false; this.micBlocked = next.notice === 'no-microphone'; this.quiet(); this.show(''); rehearsalCoach.captionsChanged(); transcriptKeeper.listening(false);
          if (settingsPanel.isOpen()) settingsPanel.renderBoothAndCaptions();   // (the switch, the card's state and the top chip say it at once)
        }
        else if (next.restart) this.listen();
        else if (next.later) { clearTimeout(this.laterTimer); this.laterTimer = setTimeout(() => { this.laterTimer = 0; if (this.on && this.listening()) this.listen(); }, captionRetryMs(CONFIG.captions.awayRestartMs, next.awayRetries, CONFIG.captions.awayRestartMaxMs)); }   // (stopped while this window was away: again later, twice as late each time, or at once when it comes back)
        else if (next.mode === 'none') this.quiet();
        clearTimeout(this.retryTimer);
        if (this.machine.mode === 'none' && this.machine.online) this.retryTimer = setTimeout(() => { if (this.on) this.feed({ type: 'retry' }); }, captionRetryMs(CONFIG.captions.retryMs, this.machine.retries));   // (the server failed while the connection seems up: try again later, longer after each failure)
      }
      if (before.mode !== this.machine.mode || before.local !== this.machine.local || before.online !== this.machine.online || event.type === 'start' || event.type === 'stop') captionControls.render();
    },
    /** True while the recognition should run (on this computer or through the server). */
    listening() { return this.machine.mode === 'on-device' || this.machine.mode === 'server'; },
    /** A message for the presenter (each kind once per language, except the ones that stop the captions). */
    notify(notice) {
      const language = this.languageName(), seen = notice + ':' + this.language();
      const once = ['switched', 'not-installed', 'no-offline', 'can-download', 'local-failed'];
      if (once.includes(notice)) { if (this.noticed[seen]) return; this.noticed[seen] = true; }
      const download = { label: ui('captions.download', { language }), run: () => this.install() };
      const messages = {
        switched: ['captions.notice.switched'], 'not-installed': ['captions.notice.notInstalled', download], 'no-offline': ['captions.notice.noOffline'],
        'can-download': ['captions.notice.canDownload', download], 'local-failed': ['captions.notice.localFailed'],
        'no-microphone': ['toast.captionsNoMicrophone'], language: ['toast.captionsLanguage'], stopped: ['toast.captionsStopped'],
        'server-blocked': ['captions.notice.serverBlocked'], 'server-blocked-download': ['captions.notice.serverBlockedDownload', download],
      };
      const [key, action] = messages[notice] || [];
      if (key) showToast(ui(key, { language }), null, action || null);
    },

    /** Starts listening and showing what is said as captions (never in the audience window); on this computer first. Each start has a
        token that stop() changes: a start that was stopped (or started again) while it waited ends there and lets its microphone go. */
    async start() {
      if (this.on || sync.isAudience) return;
      if (!this.isSupported()) { showToast(ui('toast.captionsUnsupported')); return; }
      const token = ++this.startToken;
      this.micBlocked = false;
      if (this.checkedFor !== this.language()) await this.checkLocal();   // (first, while off: a check fed while on but not yet listening would turn the captions off)
      if (this.on || token !== this.startToken) return;   // (Off was pressed meanwhile, or another start runs)
      this.on = true;
      this.introTools = true;
      this.starting = true;
      rehearsalCoach.captionsChanged();   // (a coached rehearsal: the coach stops its own recognition and reads the captions)
      transcriptKeeper.listening(true);   // (Keep a transcript: 16-transcript-keeper)
      this.newLine();
      this.watchConnection();
      captionTranslation.check();   // (the chosen languages get their translators, also when Settings was not opened)
      try { await this.takeMicrophone(token); } finally { if (token === this.startToken) this.starting = false; }
      if (token !== this.startToken) return;   // (stopped, or stopped and started again, while the microphone opened: that one goes on)
      if (!this.on) { this.dropMicrophone(); return; }
      this.feed({ type: 'start', online: !isOffline(), local: this.machine.local });
      if (settingsPanel.isOpen()) settingsPanel.renderBoothAndCaptions();   // (only the captions card: the panel is not drawn again)
    },
    /** Stops the live captions and lets the microphone go. */
    stop() {
      this.on = false;
      this.startToken++;   // (a start still waiting ends where it is)
      this.starting = false;
      transcriptKeeper.listening(false);   // (the line being heard is kept first)
      this.feed({ type: 'stop' });
      this.quiet();
      this.dropMicrophone();
      this.show('');
      voiceFollow.reset();
      rehearsalCoach.captionsChanged();   // (a coached rehearsal: the coach listens itself again)
      if (settingsPanel.isOpen()) settingsPanel.renderBoothAndCaptions();   // (only the captions card: the panel is not drawn again)
    },
    /** Opens the chosen microphone for the recognition when the browser takes a track (else it listens to the system's default input);
        a stream that comes after a stop (the start's `token` changed) is let go at once. */
    async takeMicrophone(token = this.startToken) {
      this.dropMicrophone();
      if (!microphone.forSpeech()) return;
      const stream = await microphone.open();
      if (!stream) return;
      if (!this.on || token !== this.startToken) { releaseMicrophone(stream); return; }
      this.dropMicrophone();   // (another call's stream that came in meanwhile)
      this.trackStream = stream;
      this.track = stream.getAudioTracks()[0] || null;
    },
    /** Lets go of the microphone stream the captions hold. */
    dropMicrophone() { releaseMicrophone(this.trackStream); this.trackStream = null; this.track = null; },
    /** The microphone choice changed, or the chosen one went or came back: the recognition listens to the one to use now. */
    async useMicrophone() {
      if (!this.on) return;
      const token = this.startToken;
      await this.takeMicrophone(token);
      if (this.on && token === this.startToken && this.recognition) this.listen();
    },
    /** The browser says the connection went or came back. */
    watchConnection() {
      if (this.watching) return;
      this.watching = true;
      window.addEventListener('offline', () => { if (this.on) this.feed({ type: 'offline' }); else { this.machine.online = false; captionControls.render(); } });
      window.addEventListener('online', () => { if (this.on) this.feed({ type: 'online' }); else { this.machine.online = true; captionControls.render(); } captionTranslation.check(); });
      const back = () => {   // (this window is back: the waits start short again, and a waiting recognition listens at once)
        if (document.hidden) return;
        this.machine.awayRetries = 0;
        if (this.laterTimer && this.on && this.listening()) { clearTimeout(this.laterTimer); this.laterTimer = 0; this.listen(); }
      };
      window.addEventListener('focus', back);
      document.addEventListener('visibilitychange', back);
    },
    /** Ends the recognition that runs (without starting it again). */
    quiet() {
      clearTimeout(this.laterTimer);
      this.laterTimer = 0;
      const old = this.recognition;
      this.recognition = null;
      if (!old) return;
      old.onend = old.onresult = old.onerror = null;
      try { old.abort(); } catch (e) { /* not running */ }
    },
    /** Takes one recognition result: the words so far, a new line after a pause, their translation, the caption, and the parts that listen along. */
    onResult(event) {
      let interim = '', added = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const text = event.results[i][0].transcript;
        if (event.results[i].isFinal) added += ' ' + text;
        else interim += text;
      }
      if (this.machine.quickEnds || this.machine.retries) this.feed({ type: 'result' });
      if (captionPaused(this.heardAt, performance.now(), this.pauseMs())) this.newLine();
      this.heardAt = performance.now();
      if (!this.lineAt) this.lineAt = this.heardAt;
      this.segments = captionSegments(this.segments, added, CONFIG.captions.keepWords);   // (older words go a whole recognised phrase at a time: the line, and what is translated, never starts mid-sentence)
      this.finalText = this.segments.join(' ');
      const heard = mergeCaptionWords(this.finalText, interim, Infinity), line = this.hidesFillers() ? withoutFillersHeard(this.finalText, interim, Infinity, this.language()) : heard;   // (Settings › Live captions: without um and euh, also in the translations)
      runSafely('caption translation', () => captionTranslation.request(line));   // (the whole line, again as it grows: its translation follows at once)
      runSafely('captions', () => this.show(line));
      const heardBy = [['coach', rehearsalCoach], ['voice follow', voiceFollow], ['transcript', transcriptKeeper]];   // the Presenter Coach (a rehearsal), the note line said and the spoken Next (16-voice-follow), Keep a transcript
      heardBy.forEach(([what, listener]) => runSafely(what, () => listener.heard(added, interim)));   // (one that fails never stops the captions, on any slide)
    },
    /** (Re)starts the recognition in the mode captionMode chose; the words on show stay. */
    listen() {
      this.quiet();
      const Recognition = this.Recognition();
      const recognition = this.recognition = new Recognition();
      const local = this.machine.mode === 'on-device';
      recognition.lang = local ? this.locale || this.language() : this.language();
      const api = this.speechApi();
      if (api) api.setLocal(recognition, local);
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.onresult = event => this.onResult(event);
      this.lastError = '';
      recognition.onerror = event => { if (recognition !== this.recognition) return; this.lastError = event.error; this.feed({ type: 'error', code: event.error }); };
      const startedAt = performance.now();
      recognition.onend = () => {   // (it stops by itself after a pause: captionMode starts it again)
        if (recognition !== this.recognition || !this.on) return;
        const away = document.hidden || !document.hasFocus();   // (the browser stops the recognition of a window that is hidden or lost the focus to another one, e.g. a click in the audience window)
        this.feed({ type: 'end', quick: this.lastError === 'aborted' || performance.now() - startedAt < CONFIG.captions.quickEndMs, away });   // (aborted while this window has the focus: it keeps failing, counted like a quick stop)
      };
      const track = this.track && this.track.readyState === 'live' ? this.track : null;
      try { if (track) recognition.start(track); else recognition.start(); }
      catch (e) {   /* (a browser that refuses the track: the default input; one that refuses both: tried again in a moment) */
        try { recognition.start(); } catch (again) { this.feed({ type: 'end', quick: true, away: true }); }
      }
    },

    /** The silence (ms) after which the next words start a new line: chosen in Settings, else CONFIG.captions.newLineAfterMs. */
    pauseMs() { const saved = Number(this.saved().pauseMs); return saved >= 500 ? saved : CONFIG.captions.newLineAfterMs; },
    /** Forgets the words on show (and their translations): the next words start a new line. */
    newLine() { transcriptKeeper.cut(); this.segments = []; this.finalText = ''; this.lineAt = 0; this.shownAt = 0; this.lineNo++; this.rolls = {}; captionTranslation.reset(); },
    /** True when the captions leave out hesitations such as um and euh (Settings › Live captions › Hide um and euh). */
    hidesFillers() { return !!this.saved().noFillers; },
    /** 'translated' when the presenter chose to show only the translations (Settings › Live captions), else ''. */
    only() { return this.saved().translatedOnly && captionTranslation.supported() && captionTranslation.targets().length ? 'translated' : ''; },   // (no translation ready yet, e.g. still downloading: the quiet dot, never the spoken words)
    /** Where the captions sit on the slide: 'bottom' (default) or 'top' (Settings › Live captions › Place). */
    placeChoice() { return this.saved().place === 'top' ? 'top' : 'bottom'; },
    /** The caption size chosen in Settings › Live captions or with the buttons and keys: 's', 'm' (default), 'l' or 'xl'. */
    sizeChoice() { return captionSizeOf(this.saved().size); },
    /** Takes the caption size one step smaller (-1) or bigger (1): saved, sent on, shown in the box and Settings, and said in a small toast. */
    stepSize(direction, fromButton = false) { this.setSize(captionSizeStep(this.sizeChoice(), direction), fromButton); },
    /** Keeps the caption size (s, m, l or xl) from the buttons, the keys or Settings; every caption box follows. */
    setSize(size, fromButton = false) {
      const next = captionSizeOf(size), name = ui('settings.captionsSize' + next.toUpperCase());
      this.save({ size: next }); applyCaptionScale(next); this.resend();
      const select = byId('captionsSize'); if (select) select.value = next;
      this.paintSizeLabel();
      const bar = stage.querySelector('.live-captions');
      if (bar && bar.classList.contains('is-shown') && bar.querySelector('.cap-tools')) { if (!fromButton) this.revealTools(bar, 2500); }   // (the size shows between the buttons: no toast far away)
      else showToast(ui('toast.captionSize', { size: name }));
    },
    /** Shows the A- and A+ buttons (with the size between them) for `ms`, then lets them fade. */
    revealTools(bar, ms = 4000) {
      bar.classList.add('is-tools'); clearTimeout(this.toolsTimer);
      this.toolsTimer = setTimeout(() => bar.classList.remove('is-tools'), ms);
    },
    /** Writes the chosen size's name between the A- and A+ buttons. */
    paintSizeLabel() {
      const label = stage.querySelector('.live-captions .cap-size');
      if (label) label.textContent = ui('settings.captionsSize' + this.sizeChoice().toUpperCase());
    },
    /** True while captions are on or on show (the keys for the size work then). */
    showing() { return this.on || deck.classList.contains('has-live-captions'); },
    /** The rows each language may take in the box: 1, or 2 (default; Settings › Live captions). */
    rowsChoice() { return Number(this.saved().rows) === 1 ? 1 : 2; },
    /** The choices Settings › Voice and captions puts back with its Reset (the transcript and the spoken Next stay as they are). */
    CHOICES: ['language', 'pauseMs', 'place', 'size', 'rows', 'noFillers', 'targets', 'translatedOnly'],
    /** Those choices as this browser keeps them now ({} when none). */
    choices() { const saved = this.saved(); return Object.fromEntries(this.CHOICES.filter(key => hasOwn(saved, key)).map(key => [key, saved[key]])); },
    /** Keeps exactly the choices `values` (one left out goes back to the start's), listens again when the language changed and shows the words in the new way. */
    async putChoices(values) {
      const language = this.language(), kept = this.saved();
      this.CHOICES.forEach(key => { delete kept[key]; });
      Object.assign(kept, values);
      storage.write(CONFIG.storageKeys.captions, Object.keys(kept).length ? kept : null);
      if (this.language() !== language) {
        const was = this.on;
        if (was) this.stop();
        await this.checkLocal();
        if (was) this.start();
      }
      captionTranslation.check();
      this.resend();
    },
    /** The part of `text` (in language `lang`) the box shows: rolled up in whole pieces (captionRoll), never a word at a time. */
    rolled(lang, text) {
      const roll = this.rolls[lang] = captionRoll(text, this.rolls[lang], CONFIG.captions.showWords, CONFIG.captions.rollWords);
      return roll.text;
    },
    /** Shows the line heard (with its translations, as captionView pairs them) here and in the other windows; it disappears after a moment of silence. */
    show(text) {
      this.shown = text;
      const showWords = CONFIG.captions.showWords;
      microphone.heard(mergeCaptionWords('', text, showWords));
      const lang = captionBase(this.language()), only = this.only(), pair = text ? captionTranslation.pair : null;
      const age = performance.now() - (pair ? pair.at : this.lineAt || performance.now());
      const view = captionView({ text, pair, targets: captionTranslation.ready().length, only, age, waitMs: CONFIG.captions.pairWaitMs, behind: !!pair && this.shownAt > pair.at });
      this.shownAt = !text ? 0 : view.text === text ? this.heardAt : pair && view.text === pair.source ? pair.at : this.shownAt;
      if (!transcriptKeeper.shown()) { this.clear(); return; }   // (Show captions on the slide is off: heard, translated and kept, never shown)
      const caption = { text: this.rolled('', view.text), lang, lines: view.lines.map(line => ({ lang: line.lang, text: this.rolled(line.lang, line.text) })), only, listening: view.listening, place: this.placeChoice(),
        line: this.lineNo, size: this.sizeChoice(), rows: this.rowsChoice(), langs: (only === 'translated' ? 0 : 1) + captionTranslation.ready().length };
      this.cleared = false;
      this.display(caption);
      sendToPeer('caption', caption);
      clearTimeout(this.viewTimer);
      if (text && view.text !== text && only !== 'translated') this.viewTimer = setTimeout(() => this.resend(), Math.max(30, CONFIG.captions.pairWaitMs - age + 10));   // (the newest words wait for their translation, at most pairWaitMs)
    },
    /** Takes the captions off the slide here and in the other windows (once: then nothing more is sent). */
    clear() {
      clearTimeout(this.viewTimer);
      if (this.cleared) return;
      this.cleared = true;
      this.display(null);
      sendToPeer('caption', {});
    },
    /** The words again with new translations (a translation arrived after them, a choice changed): only while they are on show or were
        heard less than CONFIG.captions.hideAfterMs ago (an old line never comes back, e.g. at the end of a download). */
    resend() {
      const bar = stage.querySelector('.live-captions'), fresh = performance.now() - this.heardAt < CONFIG.captions.hideAfterMs;
      if (this.on && this.shown && (fresh || (bar && bar.classList.contains('is-shown')))) this.show(this.shown);
    },
    /** Puts a caption in the bar of this window (also for a message from the other window). caption: { text (the original, '' none), hold (a
        narration's: it goes by itself), lines ([{ lang, text }] translations), lang, only ('' or 'translated'), listening (the quiet dot), place,
        line (the line's number: a new line may take a new place, the words of one line never jump), size ('s', 'm', 'l', 'xl'), rows (1 or 2 per language, 0 no limit: a narration's),
        langs (how many languages may show: the place keeps room for them) }. */
    display(caption) {
      const { text = '', hold = false, lines = [], lang = '', only = '', listening = false, place = 'bottom', line, size, rows = 0, langs = 1 } = caption || {};
      if (size) applyCaptionScale(size);   // (a message from the presenting window: this window follows its size)
      readingView.caption(caption || {});   // (the reading view shows them in big type)
      let bar = stage.querySelector('.live-captions');
      if (!bar) {
        bar = document.createElement('div');
        bar.className = 'live-captions';
        if (!sync.isAudience) { bar.append(this.sizeTools()); bar.addEventListener('click', () => this.revealTools(bar)); }   // (a tap shows the size buttons for a moment)
        stage.appendChild(bar);
      }
      const wasShown = bar.classList.contains('is-shown'), look = String(size || '') + String(rows);
      if (bar.dataset.look !== look) { bar.dataset.look = look; bar.dataset.rows = rows; }
      paintCaption(bar, text, lang, lines, only, listening);
      const shown = !!(text || (lines && lines.length) || listening), key = [line, place, look].join(' ');
      bar.classList.toggle('is-shown', shown);
      deck.classList.toggle('has-live-captions', shown);   // (the key hint pill steps aside)
      if (shown && !wasShown && this.introTools) { this.introTools = false; if (bar.querySelector('.cap-tools')) this.revealTools(bar); }   // (a start of captions: the size buttons show for 4 s, so people find them)
      if (shown && (!wasShown || bar.dataset.line !== key || this.outgrown(bar))) { bar.dataset.line = key; this.place(bar, place, langs); }   // (once per line: the box never jumps mid-sentence, unless it no longer fits its band)
      clearTimeout(this.hideTimer);
      if (shown && !hold) this.hideTimer = setTimeout(() => { bar.classList.remove('is-shown'); deck.classList.remove('has-live-captions'); }, CONFIG.captions.hideAfterMs);   // (hold: the narration's captions go away by themselves)
    },
    /** The small A- and A+ buttons of the caption box (shown on hover, focus or a tap; run-time only: the box is never saved). */
    sizeTools() {
      const tools = document.createElement('span');
      tools.className = 'cap-tools';
      tools.setAttribute('role', 'group');
      tools.setAttribute('aria-label', ui('captions.sizeTools'));
      [['\u2212', -1, 'captions.smaller'], ['', 0, ''], ['+', 1, 'captions.bigger']].forEach(([mark, step, key]) => {
        if (!step) { const label = document.createElement('span'); label.className = 'cap-size'; label.setAttribute('aria-hidden', 'true'); label.textContent = ui('settings.captionsSize' + this.sizeChoice().toUpperCase()); tools.append(label); return; }
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = 'A' + mark;
        button.setAttribute('aria-label', ui(key));
        button.title = ui(key);
        button.addEventListener('click', event => { event.stopPropagation(); this.stepSize(step, true); });
        tools.append(button);
      });
      return tools;
    },
    /** True when the bar sits in a band and grew taller than that band (a translation came under it): it is placed again. */
    outgrown(bar) { return /^band/.test(bar.dataset.spot || '') && bar.offsetHeight > this.bandRoom; },
    /** Puts the bar over the slide at the chosen place, or in the window's empty band above or below the slide when it fits there (captionSpot),
        with room for `langs` languages of the chosen rows. In a band the words are set larger (the slide's scale makes them tiny on a phone or a 4:3 screen). */
    place(bar, place, langs = 1) {
      const box = stage.getBoundingClientRect(), outer = (stage.parentElement || document.body).getBoundingClientRect();
      const scale = box.height / stage.offsetHeight || 1, zoomed = stage.classList.contains('is-zoomed') || stage.hasAttribute('data-step-zoomed');   // (a zoomed slide clips what is outside it)
      const free = zoomed ? { above: 0, below: 0 } : { above: (box.top - Math.max(outer.top, 0)) / scale, below: (Math.min(outer.bottom, window.innerHeight) - box.bottom) / scale };
      const room = deck.classList.contains('is-idle') ? 0 : 100 / scale;   // (the controls bar at the window's foot)
      const capScale = parseFloat(document.documentElement.style.getPropertyValue('--caption-scale')) || 1, font = parseFloat(getComputedStyle(bar).fontSize) / (parseFloat(bar.style.getPropertyValue('--cap-zoom')) || 1) / capScale * scale;   // (the words' size on screen at the slide's scale)
      const wanted = Math.min(28, Math.max(16, 0.032 * Math.min(window.innerWidth, window.innerHeight))) * capScale;   // (in a band the words are set to a size on screen, times the chosen size)
      bar.style.setProperty('--cap-zoom', String(Math.min(3 * capScale, Math.max(1, wanted / (font || wanted)))));
      bar.dataset.spot = place === 'top' ? 'band-top' : 'band-bottom';
      bar.classList.add('is-measuring');   // (each language at its full rows: the box at its tallest)
      const shownRows = Math.max(1, bar.querySelectorAll('.cap-text').length), height = bar.offsetHeight * Math.max(1, langs / shownRows);
      bar.classList.remove('is-measuring');
      const spot = captionSpot(place, free, height, room);
      if (!/^band/.test(spot)) bar.style.setProperty('--cap-zoom', String(Math.min(1.6 * capScale, parseFloat(bar.style.getPropertyValue('--cap-zoom')))));   // (over the slide the words stay readable on a phone too, but grow less so they leave the slide's own words)
      bar.dataset.spot = spot;
      const docked = deck.classList.contains('is-phone-view') && !deck.classList.contains('is-presenter');   // (a phone held upright: the words sit as a strip just above the Back / Next bar, never on the seam between slide and words)
      if (docked) {
        bar.dataset.dock = '1';
        bar.style.setProperty('--cap-dock', ((box.bottom - (window.innerHeight - 96)) / scale) + 'px');
        bar.classList.add('is-measuring');
        const tall = bar.offsetHeight, limit = 0.22 * window.innerHeight / scale;
        if (tall > limit && tall > 0) bar.style.setProperty('--cap-zoom', String(Math.max(0.3, parseFloat(bar.style.getPropertyValue('--cap-zoom')) * limit / tall)));
        bar.classList.remove('is-measuring');
      } else delete bar.dataset.dock;
      if (!docked && !/^band/.test(spot)) {   // (over the slide: at most 40% of its height, so the big sizes never hide the picture; the size buttons go under the box when there is no room above it)
        bar.classList.add('is-measuring');
        const tall = bar.offsetHeight, limit = 0.4 * stage.offsetHeight;
        if (tall > limit && tall > 0) bar.style.setProperty('--cap-zoom', String(Math.max(0.3, parseFloat(bar.style.getPropertyValue('--cap-zoom')) * limit / tall)));
        bar.classList.remove('is-measuring');
      }
      bar.classList.remove('tools-below');
      if (!docked && (spot === 'bottom' || spot === '')) { const tools = bar.querySelector('.cap-tools'), top = bar.getBoundingClientRect().top; if (tools && top < (tools.offsetHeight + 8) * scale + Math.max(outer.top, 0)) bar.classList.add('tools-below'); }
      this.bandRoom = (place === 'top' ? free.above : free.below - room) - 16;
    },
  };
  applyCaptionScale(liveCaptions.sizeChoice());   // (this window's size, at start: a narration's caption box reads it too)
