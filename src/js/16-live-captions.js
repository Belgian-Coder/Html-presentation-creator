//@ Section 16: liveCaptions, speech recognition shown as captions under the slide (Settings › Live captions), on this computer when it can, through the server when it must.
//@ uses: CONFIG, storage, showToast, runSafely, downloadWatch, captionRetryMs, stopWhenOffline, isOffline, ui, sync, settingsPanel, captionMode, captionSegments, captionLocales, bestCaptionLocale, captionDefaultLanguage, captionLines, captionView, captionPaused, mergeCaptionWords, captionTranslation, captionControls, microphone, releaseMicrophone, rehearsalCoach, withoutFillersHeard, voiceFollow, transcriptKeeper, captionLanguageLabel, speechModelApi, modelAnswerState, modelLanguageTag, CAPTION_SCALES, captionSizeOf (from 01-config, 03-helpers, 03c-interface, 04-texts, 05-sync, 13-settings-panel, 16-caption-helpers, 16-caption-translation, 16-microphone, 10-rehearsal-coach, 16-voice-follow, 16-transcript-keeper, 16-model-helpers, 03-helpers-data)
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
    checking: null,       // the check of this computer still running (checkLocal), or null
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
    hushed: false,        // a take is paused: nothing is listened to until it goes on (holdListening)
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
    /** The name of the language the captions listen for ("Nederlands"). */
    languageName() { return captionLanguageLabel(CONFIG.captions.languages, this.language(), false); },
    /** Keeps the chosen language, checks it on this computer and restarts the captions when they are on. */
    async saveLanguage(code) {
      this.save({ language: code });
      const was = this.on;
      if (was) this.stop();
      const token = this.startToken;
      await this.checkLocal();
      captionTranslation.check();
      if (was && token === this.startToken) this.start();   // (not when they were turned off or another language was picked meanwhile)
    },

    /** Asks the browser whether the language can run on this computer: available (downloaded), downloadable, downloading or unavailable (a start waits for a check still running: checking). */
    checkLocal() {
      const asked = this.askLocal();
      this.checking = asked;
      asked.finally(() => { if (this.checking === asked) this.checking = null; }).catch(() => {});
      return asked;
    },
    /** checkLocal's question to the browser, and the answer fed to the captions' state. */
    async askLocal() {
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
      const language = this.language(), locale = this.checkedFor === language ? this.locale : '';   // (a language just chosen is not checked yet)
      const watch = downloadWatch.begin('speech', () => captionControls.render());
      let done = false, failure = null;
      const asked = (() => { try { return api.install(locale || modelLanguageTag(language) || language); } catch (error) { return Promise.reject(error); } })();   // (now, inside the click)
      this.feed({ type: 'local', local: 'downloading' });
      try { done = await asked; } catch (error) { failure = error; }
      if (!watch.current()) return false;   // (Download pressed again meanwhile: that try decides)
      await this.checkLocal();
      if (!watch.current()) return false;
      if (this.language() !== language) { watch.done(); return false; }   // (another language was chosen meanwhile: its own state shows)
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
          this.on = false; this.micBlocked = next.notice === 'no-microphone'; this.quiet(); this.dropMicrophone(); this.show(''); rehearsalCoach.captionsChanged(); transcriptKeeper.listening(false);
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
      const once = ['switched', 'not-installed', 'no-offline', 'can-download'];
      if (once.includes(notice)) { if (this.noticed[seen]) return; this.noticed[seen] = true; }
      const download = { label: ui('captions.download', { language }), run: () => this.install() };
      const messages = {
        switched: ['captions.notice.switched'], 'not-installed': ['captions.notice.notInstalled', download], 'no-offline': ['captions.notice.noOffline'],
        'can-download': ['captions.notice.canDownload', download], 'local-failed': ['captions.notice.localFailed', { label: ui('captions.tryAgain'), run: () => this.feed({ type: 'retryDevice' }) }],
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
      if (this.checkedFor !== this.language()) { do await this.checkLocal(); while (this.checkedFor !== this.language() && token === this.startToken); }   // (first, while off: a check fed while on but not yet listening would turn the captions off)
      else if (this.checking) await this.checking;   // (a check still running, e.g. Settings just opened: its answer says whether this computer can listen)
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
      if (this.hushed || !microphone.forSpeech()) return;
      const stream = await microphone.open();
      if (!stream) return;
      if (!this.on || this.hushed || token !== this.startToken) { releaseMicrophone(stream); return; }
      this.dropMicrophone();   // (another call's stream that came in meanwhile)
      this.trackStream = stream;
      this.track = stream.getAudioTracks()[0] || null;
    },
    /** Lets go of the microphone stream the captions hold. */
    dropMicrophone() { releaseMicrophone(this.trackStream); this.trackStream = null; this.track = null; },
    /** The microphone choice changed, or the chosen one went or came back: the recognition listens to the one to use now. */
    async useMicrophone() {
      if (!this.on || this.hushed) return;
      const token = this.startToken;
      await this.takeMicrophone(token);
      if (this.on && token === this.startToken && this.recognition) this.listen();
    },
    /** A take is paused: the recognition stops and its microphone goes off; a start or a retry that comes meanwhile waits too. */
    holdListening() {
      this.hushed = true;
      this.quiet();
      this.dropMicrophone();
    },
    /** The paused take goes on or ended: the captions that are on listen again. */
    async listenAgain() {
      if (!this.hushed) return;
      this.hushed = false;
      if (!this.on) return;
      const token = this.startToken;
      await this.takeMicrophone(token);
      if (this.on && !this.hushed && token === this.startToken && this.listening()) this.listen();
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
      if (this.hushed) return;   // (listenAgain starts it)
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
        this.dropMicrophone();
        try { recognition.start(); } catch (again) { this.feed({ type: 'end', quick: true, away: true }); }
      }
    },

