//@ Section 12c: broadcastOverlay (lower thirds), per-kind window rows. Closes the PRESENTER-ONLY block.
//@ uses: DECK_ID, deck, storage, extraWindows, speakers, titleOf, scenes, productionCues, postToWindow, state, paintCaption, applyCaptionScale (from 02-state, 03-helpers, 12c-extra-windows, 10-speakers-cues, 05-sync, 16-live-captions)
//@ where: presenter-only
  /* ---- The broadcast overlay (js 12c broadcastOverlay) ----
     More › Broadcast overlay… (?view=overlay): a window made to be captured (OBS and others: window or browser capture) that shows
     only lower thirds: the speaker's name and role (data-speaker; data-speaker-roles on #deck gives the role), the chapter's
     label and, when the presenter wants them, the live captions. The presenting window decides: at a chapter's first slide (or at
     every slide, or only when asked, as the presenter chose), by a production cue of kind Lower third, or by the presenter's Show
     button; the overlay window animates it in and hides it again after the presenter's seconds (message overlay; the window
     answers overlay-ack with whether a lower third is up). Its background is transparent or a key colour (green, blue, magenta):
     B changes it, G shows the safe areas, A the side; they are kept in this browser (?bg=green overrides). Nothing is saved in the file. */
  const broadcastOverlay = {
    options: { auto: 'chapter', seconds: 8, captions: false },   // the presenting window's: kept in this browser
    OPTIONS_KEY: DECK_ID + '-deck.overlayOptions',
    optionsLoaded: false,
    lastIndex: -1,
    cueFor: -1,      // the slide whose production cue showed a lower third in this move
    heldCue: null,   // a lower third cue that came while the audience was held
    shown: false,    // presenting window: whether the overlay window says a lower third is up
    // the overlay window
    box: null,
    third: null,
    hideTimer: 0,
    captionTimer: 0,
    visible: false,
    wantCaptions: false,
    settings: { bg: 'transparent', guides: false, align: 'left' },
    KEY: DECK_ID + '-deck.overlay',
    BACKGROUNDS: { transparent: 'transparent', green: '#00b140', blue: '#0047bb', magenta: '#ff00ff' },
    ALIGNS: ['left', 'center', 'right'],

    /* ---- the presenting window ---- */
    loadOptions() {
      if (this.optionsLoaded) return;
      this.optionsLoaded = true;
      const saved = storage.read(this.OPTIONS_KEY) || {};
      this.options = { auto: ['chapter', 'slide', 'off'].includes(saved.auto) ? saved.auto : 'chapter', seconds: [0, 4, 6, 8, 12, 20].includes(saved.seconds) ? saved.seconds : 8, captions: saved.captions === true };
    },
    /** Keeps the overlay options in this browser; windows() lists the open overlay windows. */
    saveOptions() { storage.write(this.OPTIONS_KEY, this.options); },
    /** The open overlay windows. */
    windows() { return extraWindows.of('overlay'); },
    /** The lines of a lower third for slide `index`: the speaker with the role and the chapter's label, or the chapter alone; `custom` ("Name / Role") from a cue replaces the speaker's lines. */
    linesFor(index, custom) {
      const name = speakers.of(index), chapter = titleOf(scenes[index]);
      let first = name || chapter, second = name ? productionCues.roleOf(name) : '';
      if (custom) { const parts = custom.split(/\s+\/\s+/); first = parts[0]; second = parts.slice(1).join(' / '); }
      return { name: first, role: second, chapter: name || custom ? chapter : '', seconds: this.options.seconds };
    },
    /** Sends an overlay message to every overlay window; show and hide a lower third. */
    send(payload) { this.windows().forEach(item => postToWindow(item.win, 'overlay', payload)); },
    /** Shows the lower third of these lines. */
    show(lines) { this.loadOptions(); this.send(Object.assign({ cmd: 'show' }, lines)); },
    /** Hides the lower third. */
    hide() { this.send({ cmd: 'hide' }); },
    /** The presenter's button: shows the lower third of the slide now, or hides it. */
    toggle() {
      this.loadOptions();
      if (this.shown) this.hide(); else this.show(this.linesFor(state.currentIndex, ''));
    },
    /** Presenting window: after a slide changed (presenterView.update): a lower third at a chapter's first slide, or at every slide, as chosen. */
    check() {
      if (sync.isAudience) return;
      if (typeof audienceHold !== 'undefined' && audienceHold.on) return;   // (on hold nothing goes out on the stream; the release checks again)
      const held = this.heldCue;
      this.heldCue = null;
      if (held && held.index === state.currentIndex) this.fromCue(held);
      const index = state.currentIndex, before = this.lastIndex;
      if (index === before) return;
      this.lastIndex = index;
      this.loadOptions();
      const cued = this.cueFor === index;   // (a production cue of this slide just showed its own lines: the automatic ones would replace them)
      this.cueFor = -1;
      if (cued || before < 0 || this.options.auto === 'off' || isBackupSlide(index) || !this.windows().length || talkPosition(index) <= talkPosition(before)) return;
      // (a chapter is new where its title or speaker differs from the slide come from; round 319: not from the slide before, so a jump into a chapter's middle shows it too)
      if (this.options.auto === 'chapter' && titleOf(scenes[before]) === titleOf(scenes[index]) && speakers.of(before) === speakers.of(index)) return;
      this.show(this.linesFor(index, ''));
    },
    /** A production cue of kind Lower third went: its text ("Name / Role") or the chapter's speaker. */
    fromCue(item) { if (typeof audienceHold !== 'undefined' && audienceHold.on) { this.heldCue = item; return; } if (this.windows().length) { this.cueFor = item.index; this.show(this.linesFor(item.index, item.cue.text)); } },
    /** The overlay window's answer: whether a lower third is up (the button follows). */
    onAck(payload) {
      this.shown = !!payload.shown;
      this.renderRow();
    },
    /** Tells an overlay window whether it shows the live captions. */
    sendConfig(item) { this.loadOptions(); postToWindow(item.win, 'overlay', { cmd: 'config', captions: this.options.captions }); },
    /** More › Broadcast overlay…: opens it, or brings the open one forward. */
    open() {
      this.loadOptions();
      extraWindows.openSingle('overlay', () => this.open());
    },
    /** The row under the tools (Show or Hide, when to show, for how long, captions, Close) and the mark on the More item. */
    renderRow() {
      const panel = presenter.panel;
      if (!panel) return;
      const open = this.windows().length > 0;
      const row = panel.querySelector('.presenter-overlay-row');
      if (!row) return;
      row.hidden = !open;
      if (!open) { this.shown = false; return; }
      const label = ui(this.shown ? 'overlay.hide' : 'overlay.show'), show = panel.querySelector('.presenter-overlay-show');
      if (show.textContent !== label) show.textContent = label;
    },
    /** Wires the overlay row of the presenter view: when lower thirds show, for how long, captions, Show and Close. */
    setUpPanel(panel) {
      this.loadOptions();
      const auto = panel.querySelector('.presenter-overlay-auto'), seconds = panel.querySelector('.presenter-overlay-seconds'), captions = panel.querySelector('.presenter-overlay-captions');
      auto.value = this.options.auto;
      seconds.value = String(this.options.seconds);
      captions.checked = this.options.captions;
      auto.addEventListener('change', () => { this.options.auto = auto.value; this.saveOptions(); auto.blur(); });
      seconds.addEventListener('change', () => { this.options.seconds = Number(seconds.value); this.saveOptions(); seconds.blur(); });
      captions.addEventListener('change', () => {
        this.options.captions = captions.checked;
        this.saveOptions();
        captions.blur();
        this.windows().forEach(item => this.sendConfig(item));
        if (captions.checked && !liveCaptions.on) liveCaptions.start();   // (the captions need the microphone: they start here)
      });
      panel.querySelector('.presenter-overlay-show').addEventListener('click', event => { event.currentTarget.blur(); this.toggle(); });
      panel.querySelector('.presenter-overlay-close').addEventListener('click', event => {
        event.currentTarget.blur();
        this.windows().forEach(item => extraWindows.closeWindow(item));
      });
      this.renderRow();
    },

    /* ---- the overlay window (view 'overlay') ---- */
    setUp() {
      const saved = storage.read(this.KEY) || {};
      const asked = new URLSearchParams(location.search).get('bg') || '';
      this.settings = { bg: hasOwn(this.BACKGROUNDS, asked) ? asked : hasOwn(this.BACKGROUNDS, saved.bg) ? saved.bg : 'transparent', guides: saved.guides === true, align: this.ALIGNS.includes(saved.align) ? saved.align : 'left' };
      root.classList.add('is-overlay-window');
      const box = this.box = document.createElement('div');
      box.className = 'overlay';
      box.innerHTML =
        '<div class="ov-guides" hidden aria-hidden="true"></div>' +
        '<div class="ov-third" aria-live="polite"><span class="ov-chapter"></span><div class="ov-plate"><b class="ov-name"></b><span class="ov-role"></span></div></div>' +
        '<div class="ov-caption" hidden></div>' +
        '<div class="ov-help" hidden data-ui="overlay.help"></div>' +
        '<div class="ov-start" data-ui="' + (isTouchScreen() ? 'overlay.waitingTouch' : 'overlay.waiting') + '"></div>';
      deck.appendChild(box);
      applyInterfaceTexts(box);
      this.startTimer = setTimeout(() => this.dropStartLabel(), CONFIG.overlayLabelMs);   // (blank until a lower third comes: it says what it is for a while)
      this.third = box.querySelector('.ov-third');
      this.applyLook();
    },
    /** Removes the label the window shows when it opens. */
    dropStartLabel() { clearTimeout(this.startTimer); const label = this.box && this.box.querySelector('.ov-start'); if (label) label.remove(); },
    /** The background, the safe-area guides and the side, as set. */
    applyLook() {
      const settings = this.settings, box = this.box;
      root.style.setProperty('--ov-page', this.BACKGROUNDS[settings.bg]);
      box.dataset.bg = settings.bg;
      box.dataset.align = settings.align;
      box.querySelector('.ov-guides').hidden = !settings.guides;
      box.classList.toggle('has-captions', this.wantCaptions);
    },
    /** The presenter's message: show, hide or config. */
    receive(payload) {
      if (!this.box) return;
      if (payload.cmd === 'config') {
        this.wantCaptions = !!payload.captions;
        if (!this.wantCaptions) this.caption({});
        this.applyLook();
        setTimeout(() => sendToPeer('overlay-ack', { shown: !!this.visible }), 0);   // (a presenter window that greets this one hears whether a lower third is up)
      }
      else if (payload.cmd === 'hide') this.hideThird();
      else if (payload.cmd === 'show') this.showThird(payload);
    },
    /** Brings a lower third in (one already up goes out first); it goes out again by itself after `seconds` (0: stays). */
    showThird(lines) {
      clearTimeout(this.hideTimer);
      if (this.visible) {
        this.hideThird();
        this.hideTimer = setTimeout(() => this.showThird(lines), 650);
        return;
      }
      this.dropStartLabel();
      const third = this.third;
      third.querySelector('.ov-chapter').textContent = lines.chapter || '';
      third.querySelector('.ov-chapter').hidden = !lines.chapter;
      third.querySelector('.ov-name').textContent = lines.name || '';
      third.querySelector('.ov-role').textContent = lines.role || '';
      third.querySelector('.ov-role').hidden = !lines.role;
      forceReflow(third);
      third.classList.add('is-in');
      this.visible = true;
      setTimeout(() => sendToPeer('overlay-ack', { shown: true }), 0);   // (after the message that asked has been handled)
      if (lines.seconds > 0) this.hideTimer = setTimeout(() => this.hideThird(), lines.seconds * 1000);
    },
    /** Hides the lower third on screen (and tells the presenter whether one was up). */
    hideThird() {
      clearTimeout(this.hideTimer);
      if (!this.visible) { setTimeout(() => sendToPeer('overlay-ack', { shown: false }), 0); return; }   // (nothing was up: the presenter's button still hears so, e.g. after this window was reloaded)
      this.third.classList.remove('is-in');
      this.visible = false;
      setTimeout(() => sendToPeer('overlay-ack', { shown: false }), 0);
    },
    /** A line of live captions with its translations, as the presenting window paired them (`caption` message; empty clears it); it goes by itself after a silence. */
    caption(caption) {
      if (!this.box) return;
      const { text = '', lines = [], lang = '', only = '', listening = false, size } = caption || {};
      if (size) applyCaptionScale(size);   // (the presenting window's caption size)
      const bar = this.box.querySelector('.ov-caption'), shown = this.wantCaptions && !!(text || (lines && lines.length) || listening);
      paintCaption(bar, shown ? text : '', lang, shown ? lines : [], only, shown && listening);
      bar.hidden = !shown;
      clearTimeout(this.captionTimer);
      if (!bar.hidden) this.captionTimer = setTimeout(() => { bar.hidden = true; }, CONFIG.captions.hideAfterMs);
    },
    /** B background, G guides, A side, ? help; true when the key was used (no key moves a slide here). */
    onKey(event) {
      if (!this.box || event.ctrlKey || event.metaKey || event.altKey) return false;
      const key = event.key.toLowerCase(), settings = this.settings;
      if (key === 'b') { const names = Object.keys(this.BACKGROUNDS); settings.bg = names[(names.indexOf(settings.bg) + 1) % names.length]; }
      else if (key === 'g') settings.guides = !settings.guides;
      else if (key === 'a') settings.align = this.ALIGNS[(this.ALIGNS.indexOf(settings.align) + 1) % this.ALIGNS.length];
      else if (key === '?' || key === 'h') { const help = this.box.querySelector('.ov-help'); help.hidden = !help.hidden; return true; }
      else return false;
      event.preventDefault();
      storage.write(this.KEY, settings);
      this.applyLook();
      return true;
    },
  };

  /* ---- What each window kind does: the rest of its row in WINDOW_KINDS (section 5), set here because the parts are only in a copy with the presenter view ----
       receive / reply  the messages the window takes, and what the presenter does with its replies (see the table)
       state            the presenter sends it its state: when it says hello, when it shows a sign of life, at a Resync
       greet            more for a window that says hello (it has just loaded)
       setUp, key, answer, onCaption   in the window itself: its page, its keys (true when one was used), what its pong adds, its caption line */
  const sendConfidence = item => postToWindow(item.win, 'confidence', extraWindows.payload());
  Object.assign(WINDOW_KINDS.split, { setUp: () => splitHost.setUp() });
  Object.assign(WINDOW_KINDS.confidence, { receive: { confidence: payload => confidenceMonitor.receive(payload) }, state: sendConfidence, setUp: () => confidenceMonitor.setUp() });
  Object.assign(WINDOW_KINDS.prompter, {
    receive: { confidence: payload => prompter.receive(payload), prompter: payload => prompter.command(payload), voice: payload => prompter.follow(payload) },
    reply: { 'prompter-ack': (item, payload) => { item.prompterPaused = !!payload.paused; extraWindows.renderPrompterRow(); } },   // (the teleprompter paused or resumed)
    state: sendConfidence, setUp: () => prompter.setUp(), key: event => prompter.onKey(event), answer: () => prompter.answer(),
  });
  Object.assign(WINDOW_KINDS.operator, {
    receive: { cues: payload => operatorDesk.receive(payload) }, reply: { 'cue-ack': (item, payload) => operatorDesk.onAck(payload) },   // (the operator answered a stand by or a go)
    state: item => operatorDesk.sendTo(item), setUp: () => operatorDesk.setUp(), key: event => operatorDesk.onKey(event),
  });
  Object.assign(WINDOW_KINDS.overlay, {
    receive: { overlay: payload => broadcastOverlay.receive(payload) }, reply: { 'overlay-ack': (item, payload) => broadcastOverlay.onAck(payload) },   // (a lower third came up or went)
    greet: item => broadcastOverlay.sendConfig(item),   // (the window answers with what it shows: none after a reload, still its lower third after a slow spell)
    setUp: () => broadcastOverlay.setUp(), key: event => broadcastOverlay.onKey(event), onCaption: caption => broadcastOverlay.caption(caption),
  });
  Object.assign(WINDOW_KINDS.obs, {
    reply: { 'obs-camera': (item, payload) => { obsSetup.follow(payload); obsWindow.onReply(payload); }, 'obs-log': (item, payload) => obsWindow.saveList(payload && payload.text), 'obs-rows': (item, payload) => obsWindow.onRows(payload), 'obs-rec': (item, payload) => obsRecorder.onWord(payload), 'obs-marked': () => obsWindow.onMarked(), 'obs-again': () => obsMarkers.retake(), 'obs-setup': (item, payload) => obsSetup.onReport(payload) },   // (the camera is drawn there, or given back)
    setUp: () => obsWindow.setUp(), receive: { obs: payload => obsWindow.command(payload) }, key: event => obsWindow.onKey(event),
  });
/* PRESENTER-ONLY-END */
