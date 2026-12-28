//@ Section 16: microphone, the one microphone choice of this browser (live captions, rehearsal voice, narration, Tech check): the list of inputs, a picker with a level meter and a test, a switch to the default and back when the chosen one goes and returns.
//@ uses: CONFIG, storage, ui, escapeHtml, showToast, releaseMicrophone, listenToLevel, audioContextClass, liveCaptions, micInputs, pickMicrophone, microphoneNote, microphoneConstraints, speechTakesTrack, mergeCaptionWords (from 01-config, 03-helpers, 03c-interface, 04-texts, 16-live-captions, 16-caption-helpers, 03-helpers-data)
//@ where: shared
  /* ---- The microphone (one choice for every part that listens) ----
     The choice is kept by its name (the label of enumerateDevices) for this browser, not per deck: a USB receiver keeps its name when it gets
     another id or port. Nothing is chosen = the system's default input. Live captions pass the chosen microphone to the speech recognition when
     the browser can (SpeechRecognition.start(track), Chrome and Edge 135+); otherwise they follow the system's default input. Recordings (rehearsal
     voice, narration) go through a small Web Audio mix (openLive), so the input under them can change without stopping the recorder: when the chosen
     microphone goes (unplugged, battery), the default takes over with a calm note, and the chosen one comes back by itself when it returns. */
  const MICROPHONE_KEY = 'deck-tools.microphone';   // { label, id }: one choice for this browser (hardware, not a deck's setting)
  const microphone = {
    inputs: [],           // [{ deviceId, label }] the audio inputs (without the "default" stand-ins)
    named: false,         // the browser shows their names (the microphone was allowed once)
    using: '',            // the state of the choice when the microphone was last used: default, chosen, missing, unknown ('' before)
    watching: false,
    changeTimer: 0,
    live: new Map(),      // a switchable stream (openLive) -> { context, destination, source, raw }
    pickers: new Set(),   // the pickers drawn (Settings, presenter view, Tech check, narration)
    test: null,           // the test that runs: { box, stream, stopMeter, recognition, timer }

    /** True when this browser can list and open microphones. */
    supported() { return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia); },
    /** The microphone chosen before in this browser. */
    saved() { const value = storage.read(MICROPHONE_KEY); return value && typeof value === 'object' && (value.label || value.id) ? value : null; },
    /** The microphone to use: the saved one when it is still there. */
    pick() { return pickMicrophone(this.inputs, this.saved()); },
    /** The chosen microphone's name ('' when none is chosen). */
    chosenName() { const saved = this.saved(); return saved ? saved.label || ui('mic.unnamed', { number: 1 }) : ''; },
    /** True when live captions can listen to the chosen microphone itself (a microphone is chosen and the browser takes a track). */
    forSpeech() {
      const Recognition = liveCaptions.Recognition();
      return !!this.saved() && this.supported() && speechTakesTrack({ processLocally: !!Recognition && 'processLocally' in Recognition.prototype, brands: navigator.userAgentData && navigator.userAgentData.brands });
    },

    /** Reads the audio inputs again; `ask` first asks for the microphone when the browser hides their names. */
    async list(ask) {
      if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return this.inputs;
      this.watch();
      const read = async () => { try { return await navigator.mediaDevices.enumerateDevices(); } catch (error) { return []; } };
      let devices = await read();
      if (ask && !devices.some(device => device.kind === 'audioinput' && device.label)) {
        releaseMicrophone(await this.raw(''));   // (once allowed, the names appear)
        devices = await read();
      }
      this.inputs = micInputs(devices);
      this.named = this.inputs.some(input => input.label);
      this.renderPickers();
      return this.inputs;
    },
    /** A microphone stream of one input ('' = the default), or null. */
    async raw(deviceId, exact = true) {
      if (!this.supported()) return null;
      try { return await navigator.mediaDevices.getUserMedia(microphoneConstraints(deviceId, exact)); } catch (error) { return null; }
    },
    /** Keeps the choice ('' = the system's default) and moves every listener to it. */
    choose(deviceId) {
      if (deviceId === '__missing') return;
      const input = this.inputs.find(item => item.deviceId === deviceId);
      storage.write(MICROPHONE_KEY, input ? { label: input.label, id: input.deviceId } : null);
      this.using = this.pick().state;
      this.renderPickers();
      this.switched();
    },
    /** Opens the chosen microphone (the default when it is not there): a stream, or null when the microphone is refused. */
    async open() {
      if (!this.supported()) return null;
      if (!this.inputs.length) await this.list();
      let picked = this.pick();
      if (picked.state === 'unknown') {   // (the names are hidden until allowed: ask with the saved id as a wish, then look again)
        const first = await this.raw(this.saved().id, false);
        if (!first) return null;
        await this.list();
        picked = this.pick();
        const track = first.getAudioTracks()[0], got = track && track.getSettings ? track.getSettings().deviceId : '';
        if (!picked.device || picked.device.deviceId === got) { this.noteChange(picked.state); this.watchTrack(first); return first; }
        releaseMicrophone(first);
      }
      this.noteChange(picked.state);
      const stream = (picked.device && await this.raw(picked.device.deviceId)) || await this.raw('');
      if (stream) this.watchTrack(stream);
      return stream;
    },
    /** A stream for a recorder that survives a change of microphone (a Web Audio mix); the plain stream when this browser cannot mix. Close it with close(). */
    async openLive() {
      const raw = await this.open();
      const Context = audioContextClass();
      if (!raw || !Context) return raw;
      try {
        const context = new Context(), destination = context.createMediaStreamDestination();
        await Promise.race([context.resume(), new Promise(done => setTimeout(done, 500))]);
        if (context.state !== 'running') { context.close().catch(() => {}); return raw; }   // (no sound would pass: the plain stream, which cannot switch)
        const source = context.createMediaStreamSource(raw);
        source.connect(destination);
        this.live.set(destination.stream, { context, destination, source, raw });
        return destination.stream;
      } catch (error) { return raw; }
    },
    /** Frees a stream of open() or openLive(). */
    close(stream) {
      const entry = stream && this.live.get(stream);
      releaseMicrophone(stream);
      if (!entry) return;
      this.live.delete(stream);
      releaseMicrophone(entry.raw);
      entry.context.close().catch(() => {});
    },
    /** Shows a note when the microphone in use changed (lost, back, missing) and remembers the state. */
    noteChange(state) {
      const note = microphoneNote(this.using, state);
      this.using = state;
      if (note) showToast(ui('mic.' + note, { name: this.chosenName() }));
      this.renderPickers();
    },
    /** Watches the inputs: a microphone plugged in or out. */
    watch() {
      if (this.watching || !navigator.mediaDevices || !navigator.mediaDevices.addEventListener) return;
      this.watching = true;
      navigator.mediaDevices.addEventListener('devicechange', () => this.changed());
    },
    /** A microphone track that ends (unplugged) counts as a change of microphones. */
    watchTrack(stream) { stream.getAudioTracks().forEach(track => track.addEventListener('ended', () => this.changed())); },
    /** True while something listens (captions, a recording, a test). */
    inUse() { return this.live.size > 0 || liveCaptions.on || !!this.test; },
    /** The inputs changed (or a microphone track ended): to the default when the chosen one went, back to it when it returns. */
    changed() {
      clearTimeout(this.changeTimer);
      this.changeTimer = setTimeout(async () => {
        const before = this.using;
        await this.list();
        if (!this.inUse()) return;
        const now = this.pick().state;
        const ended = [...this.live.values()].some(entry => entry.raw.getAudioTracks().some(track => track.readyState === 'ended')) ||
          liveCaptions.track?.readyState === 'ended' || this.test?.stream?.getAudioTracks().some(track => track.readyState === 'ended');
        if (now === before && !ended) return;
        this.noteChange(now);
        this.switched();
      }, 400);   // (a receiver plugged in fires several changes: wait until they settle)
    },
    switches: 0,          // counts the switches, so a slower older one is dropped
    /** Moves every listener to the microphone to use now: the recordings' mixes, the captions and a test. */
    async switched() {
      const turn = ++this.switches;
      for (const [stream, entry] of [...this.live]) {
        const raw = await this.open();
        if (turn !== this.switches) { releaseMicrophone(raw); return; }   // (a newer switch does the rest)
        if (!raw) {   // (no input opens: a recording whose own input ended would go on in silence)
          if (entry.raw.getAudioTracks().some(track => track.readyState === 'ended')) showToast(ui('mic.silent'));
          continue;
        }
        if (!this.live.has(stream)) { releaseMicrophone(raw); continue; }   // (closed meanwhile)
        try { entry.source.disconnect(); } catch (error) { /* already off */ }
        releaseMicrophone(entry.raw);
        entry.raw = raw;
        entry.source = entry.context.createMediaStreamSource(raw);
        entry.source.connect(entry.destination);
      }
      liveCaptions.useMicrophone();
      if (this.test) { const box = this.test.box; this.stopTest(); this.toggleTest(box); }
    },

    /* ---- The picker: a list of inputs, a level meter and a test (compact: the list only) ---- */
    /** A new picker element (it stays up to date while it is in the page). */
    picker(compact) {
      const box = document.createElement('div');
      box.className = 'mic-picker' + (compact ? ' is-compact' : '');
      box.innerHTML = '<label class="mic-choice"><span>' + escapeHtml(ui('mic.label')) + '</span> <select class="mic-select"></select></label>' +
        (compact ? '' : '<div class="mic-test-row"><button type="button" class="mic-test"></button><span class="mic-meter" aria-hidden="true"><u></u></span></div><p class="mic-preview" aria-live="polite"></p>') +
        '<p class="mic-note" role="status"></p>';
      const select = box.querySelector('.mic-select');
      select.addEventListener('change', () => this.choose(select.value));
      select.addEventListener('pointerdown', () => { if (!this.named) this.list(true); }, { once: true });   // (opening the list asks once for the names)
      const test = box.querySelector('.mic-test');
      if (test) test.addEventListener('click', () => this.toggleTest(box));
      this.dropGonePickers();
      box.madeAt = Date.now();
      this.pickers.add(box);
      this.renderPicker(box);
      this.list();
      return box;
    },
    /** Forgets the pickers whose window is gone (one seen on the page and now off it, or one never put on a page for 5 s): each open presenter view or dialog made one. */
    dropGonePickers() {
      this.pickers.forEach(box => {
        if (box.isConnected) box.dataset.seen = '1';
        else if (box.dataset.seen || Date.now() - box.madeAt > 5000) this.pickers.delete(box);
      });
    },
    /** Draws every microphone picker again (a picker whose window is gone is dropped). */
    renderPickers() {
      this.dropGonePickers();
      this.pickers.forEach(box => this.renderPicker(box));
    },
    /** Draws one microphone picker: the inputs of this computer with the chosen one selected. */
    renderPicker(box) {
      const picked = this.pick(), saved = this.saved();
      const options = [{ value: '', text: ui('mic.systemDefault') }].concat(this.inputs.map((input, i) => ({ value: input.deviceId, text: input.label || ui('mic.unnamed', { number: i + 1 }) })));
      if (picked.state === 'missing' || picked.state === 'unknown') options.push({ value: '__missing', text: ui(picked.state === 'missing' ? 'mic.notConnected' : 'mic.chosenHidden', { name: this.chosenName() }) });
      const value = picked.device ? picked.device.deviceId : saved ? '__missing' : '';
      const select = box.querySelector('.mic-select');
      const html = options.map(option => '<option value="' + escapeHtml(option.value) + '"' + (option.value === value ? ' selected' : '') + '>' + escapeHtml(option.text) + '</option>').join('');
      if (select.drawnHtml !== html) { select.innerHTML = html; select.drawnHtml = html; }
      select.value = value;
      const test = box.querySelector('.mic-test');   // (the compact picker has none: its note does not name it)
      const note = !this.supported() ? ui('mic.unsupported') : picked.state === 'missing' ? ui('mic.missingNote', { name: this.chosenName() })
        : !this.named ? ui(test ? 'mic.namesHidden' : 'mic.namesHiddenList') : saved && !this.forSpeech() ? ui('mic.captionsDefault') : '';
      const line = box.querySelector('.mic-note');
      line.textContent = note;
      line.hidden = !note;
      if (test) { test.textContent = ui(this.test && this.test.box === box ? 'mic.testStop' : 'mic.test'); test.disabled = !this.supported(); }
    },
    /** Starts or stops "Test: say something": the level meter moves and the words heard show under it (20 s at most). */
    async toggleTest(box) {
      if (this.test) { const same = this.test.box === box; this.stopTest(); if (same) return; }
      const test = this.test = { box, stream: null, stopMeter: null, recognition: null, timer: 0 };
      this.renderPickers();
      this.preview(box, '');
      const gone = () => !box.isConnected || !!box.closest('[hidden], dialog:not([open])');   // (Settings and windows close by hiding)
      await this.list(true);
      const stream = this.test === test ? await this.open() : null;
      if (this.test !== test || gone()) { releaseMicrophone(stream); if (this.test === test) this.stopTest(); return; }
      if (!stream) { this.stopTest(); this.preview(box, ui('mic.noAccess')); return; }
      test.stream = stream;
      const meter = box.querySelector('.mic-meter');
      test.stopMeter = listenToLevel(stream, level => { if (gone()) this.stopTest(); else meter.style.setProperty('--level', level.toFixed(2)); });
      this.preview(box, ui('mic.saySomething'));
      test.timer = setTimeout(() => { if (this.test === test) this.stopTest(); }, 20000);
      if (liveCaptions.on || !liveCaptions.isSupported()) return;   // (captions that run show their words here by heard())
      await liveCaptions.checkLocal();   // (on this computer when it can be; else the words say that it goes through the internet)
      if (this.test !== test || gone()) return;
      if (liveCaptions.machine.local !== 'available') this.preview(box, ui('mic.saySomething') + ' ' + ui('captions.state.server'));
      test.recognition = this.listenOnce(test);
    },
    /** A speech recognition for the test only (the captions' language; on this computer when it is downloaded). */
    listenOnce(test) {
      const Recognition = liveCaptions.Recognition(), recognition = new Recognition();
      const local = liveCaptions.machine.local === 'available' && liveCaptions.checkedFor === liveCaptions.language();   // (a language just chosen is not checked yet)
      recognition.lang = local ? liveCaptions.locale || liveCaptions.language() : liveCaptions.language();
      if ('processLocally' in recognition) recognition.processLocally = local;
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.onresult = event => {
        let text = '';
        for (let i = 0; i < event.results.length; i++) text += ' ' + event.results[i][0].transcript;
        if (this.test === test) this.preview(test.box, mergeCaptionWords('', text, CONFIG.captions.showWords));
      };
      recognition.onerror = event => { if (this.test === test && !['no-speech', 'aborted'].includes(event.error)) this.preview(test.box, ui('mic.testNoWords')); };
      const track = this.forSpeech() && test.stream.getAudioTracks()[0];
      try { if (track) recognition.start(track); else recognition.start(); } catch (error) { /* the meter still works */ }
      return recognition;
    },
    /** Ends the microphone test and its level meter. */
    stopTest() {
      const test = this.test;
      if (!test) return;
      this.test = null;
      clearTimeout(test.timer);
      if (test.stopMeter) test.stopMeter();
      if (test.recognition) { test.recognition.onresult = test.recognition.onerror = null; try { test.recognition.abort(); } catch (error) { /* not running */ } }
      releaseMicrophone(test.stream);
      const meter = test.box.querySelector('.mic-meter');
      if (meter) meter.style.setProperty('--level', '0');
      this.renderPickers();
    },
    /** The live captions heard words: a test that runs shows them. */
    heard(text) { if (this.test && text) this.preview(this.test.box, text); },
    /** Shows heard words in a test's preview line. */
    preview(box, text) { const line = box.querySelector('.mic-preview'); if (line) line.textContent = text; },
  };
