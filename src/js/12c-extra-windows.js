  /* ===========================================================================
     12c. EXTRA WINDOWS: SECOND LANGUAGE, SIDE BY SIDE, CONFIDENCE MONITOR (round 28A)
     From the presenter view's More list. All three are audience windows of the same presenter (they follow its slide, click,
     black screen and hold screen through the window sync of section 5) and only follow: keys and swipes do nothing there.
       Second audience window...  a window in another language of the deck (?view=second&lang=nl). It keeps that language, whatever the
                                  presenter's language is. "Side by side" (?view=split) shows the presenter's language and the
                                  translation in one window for one projector: its own slides on one side, and on the other an
                                  iframe (?view=frame) with the translation that gets every message the window gets (splitHost).
       Confidence monitor...      a screen for the stage (?view=confidence): the slide's title very large, the next cue and the next
                                  slide, the time left and the time elapsed, the speaker of the chapter, and a message the presenter
                                  types in the presenter view. It never goes on hold (it says that the audience is held) and shows
                                  no notes unless "Show notes on the confidence monitor" is ticked. In a theme with a light
                                  background it is dark (the theme's colours turned round). Opened by hand it follows nobody and
                                  keeps its own clock.
     The presenter keeps a list of the windows it opened (extraWindows.list). A window that says hello (it carries its view) gets its
     own snapshot; after a reload of the presenter, a window it opened is found again by its hello. Every second the presenter
     sends the confidence message (the timer and the texts), which also tells every extra window that the presenter is there.
     Nothing here is saved in the file.
     =========================================================================== */
  const extraWindows = {
    list: [],           // presenter window: { win, view, code, layout }
    timer: 0,           // presenter window: the one-second tick
    message: '',        // presenter window: the message to the speaker
    showNotes: false,   // presenter window: notes on the confidence monitor
    dialog: null,       // presenter window: the Second audience window... dialog
    chosenCode: '',
    chosenLayout: 'only',
    rowKey: '',
    seq: 0,             // presenter window: the number of the last "are you there?" sent to the extra windows

    /** The windows still open (the list drops the closed ones). */
    alive() {
      this.list = this.list.filter(item => { try { return !!item.win && !item.win.closed; } catch (e) { return false; } });
      return this.list;
    },
    find(source) { return this.list.find(item => item.win === source) || null; },
    /** The name of a language of the deck ('' is the original). */
    languageName(code) {
      if (!code || code === deckLanguages.originalCode) return deckLanguages.originalName();
      const entry = deckLanguages.list().find(language => language.code === code);
      return entry ? entry.name : code;
    },

    /** Presenter window: a copy of the presenter's message for every extra window (not the Tech check, not the move to the projector). */
    send(message) {
      if (!this.list.length || message.type === 'techcheck' || message.type === 'move') return;
      const done = new Set();   // (one copy for each window, even when the list holds a window twice)
      this.alive().forEach(item => { if (done.has(item.win)) return; done.add(item.win); try { item.win.postMessage(message, '*'); } catch (e) { /* window just closed */ } });
    },
    /** A message from an extra window (presenter side) or from the translation inside this side-by-side window: true when it was taken. */
    onMessage(event, message) {
      if (sync.view === 'split') return splitHost.fromFrame(event, message);
      if (sync.isAudience) return false;
      const payload = message.payload || {};
      if (!payload.view) return false;   // the audience window: the usual way
      let item = this.find(event.source);
      if (item && message.type === 'prompter-ack') { item.prompterPaused = !!payload.paused; this.renderPrompterRow(); }   // (the teleprompter paused or resumed: round 32)
      if (item && message.type === 'cue-ack') operatorDesk.onAck(payload);   // (the operator answered a stand by or a go, round 34B)
      if (item && message.type === 'overlay-ack') broadcastOverlay.onAck(payload);   // (a lower third came up or went, round 34B)
      if (item && message.type === 'pong') this.onAnswer(item, payload);   // (an answer to "are you there?" is the window's acknowledgement: round 31B)
      if (item && message.type !== 'hello') {   // (a hidden presenter window is slowed to one timer tick a minute, but its messages are not: every sign of life from the monitor gets the state at once)
        if (message.type === 'presence') item.answeredAt = performance.now();
        this.answerState(item);
      }
      if (!item && (message.type === 'hello' || message.type === 'presence') && isOwnAudienceWindow(event.source)) {   // (a window this page opened before it was reloaded)
        item = { win: event.source, view: payload.view, code: payload.code || '', layout: payload.view, openedAt: performance.now(), answeredAt: performance.now(), out: 0 };
        this.list.push(item);
        this.startTimer();
        this.renderRow();
        this.greet(item);
      } else if (item && message.type === 'hello') {
        item.answeredAt = performance.now();   // (a window that says hello is there)
        if (!item.code && payload.code) item.code = payload.code;   // (an entry found again by its hello gets its real name)
        this.greet(item);
      }
      return true;   // (the answers to a ping and the presence of a known window need nothing)
    },
    /** Presenter window: the confidence monitor gets the state now (at most about once a second per window), from the message handler, not a timer. */
    answerState(item) {
      if (item.view !== 'confidence' && item.view !== 'operator') return;
      const now = performance.now();
      if (now - (item.stateAt || 0) < 700) return;
      item.stateAt = now;
      if (item.view === 'operator') { operatorDesk.sendTo(item); return; }   // (the operator window gets the cues' state, round 34B)
      postToWindow(item.win, 'confidence', this.payload());
    },
    /** Presenter window: asks every extra window "are you there?" (each answer carries the number back, and where the window is). */
    pingAll() {
      this.alive().forEach(item => postToWindow(item.win, 'ping', { seq: ++this.seq }));
    },
    /** An extra window answered: when it shows another slide, click or black screen than here (or its translation does) for a few
        answers in a row, or it still waits for its snapshot, it gets the snapshot again; its state is kept for the checks. */
    onAnswer(item, payload) {
      item.answeredAt = performance.now();
      item.answer = payload;
      if (payload.prompter) item.prompterPaused = !!payload.prompter.paused;   // (the teleprompter's own state)
      item.seq = payload.seq;
      const same = answer => !answer || answer.held === true || (answer.slideIndex === state.currentIndex && (typeof answer.step !== 'number' || answer.step === state.step) &&
        (typeof answer.blank !== 'boolean' || answer.blank === isBlank()) && !answer.waiting);   // (a held window waits on its slide on purpose)
      const fine = same(payload) && (payload.held === true || !payload.frame || same(payload.frame));
      item.out = fine ? 0 : (item.out || 0) + 1;
      if (payload.waiting) sendSnapshot(item.win);
      else if (item.out && item.out % CONFIG.checks.outOfSyncAfterAnswers === 0) sendSnapshot(item.win);
    },
    /** 'connecting', 'lost' (no answer for a while), 'out' (another slide than here) or 'ok'. */
    status(item) {
      const now = performance.now();
      if (!item.answeredAt) return now - (item.openedAt || now) < CONFIG.presenter.connectTimeoutMs ? 'connecting' : 'lost';
      if (now - item.answeredAt > CONFIG.checks.notRespondingAfterMs) return 'lost';
      return (item.out || 0) >= CONFIG.checks.outOfSyncAfterAnswers ? 'out' : 'ok';
    },
    /** The name of an open extra window, for the checks and the list. */
    describe(item) {
      if (item.view === 'confidence') return ui('conf.windowTitle');
      if (item.view === 'prompter') return ui('prompter.windowTitle');
      if (item.view === 'reading') return ui('readview.windowTitle');
      if (item.view === 'operator') return ui('operator.windowTitle');
      if (item.view === 'overlay') return ui('overlay.windowTitle');
      if (item.view === 'split') return ui('second.listSplit', { original: this.languageName(deckLanguages.code || deckLanguages.originalCode), language: this.languageName(item.code) });
      return ui('second.listOnly', { language: item.code ? this.languageName(item.code) : ui('second.windowTitle') });
    },
    /** True for a window the audience sees (not the confidence monitor, the teleprompter, the operator window or the overlay). */
    isAudienceOutput(item) { return !['confidence', 'prompter', 'operator', 'overlay', 'reading'].includes(item.view); },
    /** The extra windows that do not answer or are on another slide, for the check row: [{ item, status }]; audienceOnly leaves out the confidence monitor and the teleprompter. */
    trouble(audienceOnly) {
      return this.alive().filter(item => !audienceOnly || this.isAudienceOutput(item)).map(item => ({ item, status: this.status(item) })).filter(entry => entry.status === 'lost' || entry.status === 'out');
    },
    /** Presenter window: every extra window gets the snapshot again (Resync in the check row). */
    resyncAll() {
      this.alive().forEach(item => { item.out = 0; sendSnapshot(item.win); postToWindow(item.win, 'confidence', this.payload()); });
    },
    /** A window said hello: it goes to the slide and click the talk is at, and gets the confidence message. */
    greet(item) {
      sendSnapshot(item.win);
      postToWindow(item.win, 'confidence', this.payload());
      if (item.view === 'operator') operatorDesk.sendTo(item);   // (round 34B)
      if (item.view === 'overlay') { broadcastOverlay.sendConfig(item); broadcastOverlay.onAck({ shown: false }); }   // (a window that says hello has just loaded: no lower third is up in it)
    },

    /** Presenter window: what the confidence monitor shows besides the slide. */
    payload() {
      const index = state.currentIndex;
      const timed = presenter.panel && presenterTimer.initialized;
      return {
        elapsed: timed ? presenterTimer.elapsedMs() : null,
        paused: !!presenterTimer.paused,
        leftMs: timed ? plannedTimeLeftMs() : null,
        hasPlan: timed && timePlan.totalMs() > 0,
        speaker: speakers.any() && index >= 0 && !isBackupSlide(index) ? speakers.of(index) || '' : '',
        message: this.message,
        showNotes: this.showNotes,
        held: audienceHold.on,
      };
    },
    /** Presenter window: sends the confidence message now. */
    sendState() {
      if (!this.alive().length) return;
      this.send({ source: MESSAGE_SOURCE, type: 'confidence', payload: this.payload() });
      operatorDesk.check();   // (the cues are worked out again and the operator window hears every second, round 34B)
      operatorDesk.broadcast();
    },
    startTimer() {
      if (this.timer) return;
      this.timer = setInterval(() => {
        if (!this.alive().length) { clearInterval(this.timer); this.timer = 0; this.renderRow(); return; }
        this.pingAll();
        this.sendState();
        this.renderRow();
      }, 1000);
    },

    /** Presenter window: opens a window of kind `view` ('second', 'split' or 'confidence') and remembers it. */
    open(view, code) {
      if (!/^(https?|file):$/.test(location.protocol)) { showToast(ui('toast.presenterNeedsFile')); return null; }
      const url = new URL(audienceUrl());
      const mine = deckLanguages.code || deckLanguages.originalCode;
      url.searchParams.set('view', view);
      url.searchParams.set('lang', view === 'second' ? code : mine);
      if (view === 'split') url.searchParams.set('pair', code);
      const single = view === 'confidence' || view === 'prompter' || view === 'operator' || view === 'overlay' || view === 'reading';   // (one window of each of these)
      const win = window.open(url.href, 'presentation-' + view + (single ? '' : '-' + code), 'popup,width=1280,height=720');
      if (!win) { showToast(ui('toast.popupBlocked')); return null; }
      this.list = this.list.filter(old => old.win !== win && !(old.view === view && old.code === (single ? '' : code)));   // (the same name, or the same window, is one entry)
      const item = { win, view, code: single ? '' : code, layout: view, openedAt: performance.now(), answeredAt: 0, out: 0 };
      this.list.push(item);
      this.startTimer();
      this.renderRow();
      return item;
    },
    /** More › Confidence monitor...: opens it, or brings the open one forward. */
    openConfidence() {
      const open = this.alive().find(item => item.view === 'confidence');
      if (open) { try { open.win.focus(); } catch (e) { /* not allowed */ } return; }
      this.open('confidence', '');
    },
    /** More › Teleprompter…: opens it, or brings the open one forward (round 32B). */
    openPrompter() {
      const open = this.alive().find(item => item.view === 'prompter');
      if (open) { try { open.win.focus(); } catch (e) { /* not allowed */ } return; }
      this.open('prompter', '');
    },
    /** More › Reading view…: opens it, or brings the open one forward (round 34A). */
    openReading() {
      const open = this.alive().find(item => item.view === 'reading');
      if (open) { try { open.win.focus(); } catch (e) { /* not allowed */ } return open; }
      return this.open('reading', '');
    },
    /** Presenter window: tells the teleprompter to pause or resume (a toggle in its window; its answer says what it did). */
    pausePrompter() {
      const item = this.alive().find(other => other.view === 'prompter');
      if (!item) return;
      postToWindow(item.win, 'prompter', { command: 'toggle' });   // (the window answers with its real state, 'prompter-ack'; the label changes then)
    },
    /** Presenter window: the teleprompter row (its pause button) and the mark on the More item. */
    renderPrompterRow() {
      const panel = presenter.panel;
      if (!panel) return;
      const item = this.alive().find(other => other.view === 'prompter');
      const row = panel.querySelector('.presenter-prompter-row'), button = panel.querySelector('.presenter-prompter');
      if (!row || !button) return;
      row.hidden = !item;
      if (button.classList.contains('is-on') !== !!item) { button.classList.toggle('is-on', !!item); presenterMore.markBusy(); }
      if (!item) return;
      const label = ui(item.prompterPaused ? 'prompter.resumeButton' : 'prompter.pauseButton');
      const pause = panel.querySelector('.presenter-prompter-pause');
      if (pause.textContent !== label) pause.textContent = label;
    },
    closeWindow(item) {
      try { item.win.close(); } catch (e) { /* already gone */ }
      this.list = this.list.filter(other => other !== item);
      this.renderRow();
      this.renderDialog();
    },

    /** Presenter window: the message row under the hold row (only while a confidence monitor is open) and the marks on the More items. */
    setUpPanel(panel) {
      const input = panel.querySelector('.presenter-stage-message'), notes = panel.querySelector('.presenter-stage-notes');
      input.value = this.message;
      notes.checked = this.showNotes;
      input.addEventListener('input', () => { this.message = input.value.replace(/\s+/g, ' ').slice(0, 140); this.sendState(); });
      notes.addEventListener('change', () => { this.showNotes = notes.checked; notes.blur(); this.sendState(); });
      panel.querySelector('.presenter-stage-clear').addEventListener('click', event => { event.currentTarget.blur(); input.value = ''; this.message = ''; this.sendState(); });
      panel.querySelector('.presenter-stage-close').addEventListener('click', event => {
        event.currentTarget.blur();
        this.alive().filter(item => item.view === 'confidence').forEach(item => this.closeWindow(item));
      });
      panel.querySelector('.presenter-prompter-pause').addEventListener('click', event => { event.currentTarget.blur(); this.pausePrompter(); });   // the teleprompter's row (round 32B)
      panel.querySelector('.presenter-prompter-close').addEventListener('click', event => {
        event.currentTarget.blur();
        this.alive().filter(item => item.view === 'prompter').forEach(item => this.closeWindow(item));
      });
      this.rowKey = '';
      this.renderRow();
    },
    renderRow() {
      const panel = presenter.panel;
      if (!panel) return;
      this.renderPrompterRow();
      broadcastOverlay.renderRow();   // (round 34B)
      operatorDesk.renderRow();
      const confidence = this.alive().some(item => item.view === 'confidence'), second = this.alive().some(item => this.isAudienceOutput(item));
      const reading = this.alive().some(item => item.view === 'reading');
      const key = (confidence ? 'c' : '') + (second ? 's' : '') + (reading ? 'r' : '');
      if (key === this.rowKey) return;
      this.rowKey = key;
      panel.querySelector('.presenter-stage-row').hidden = !confidence;
      panel.querySelector('.presenter-confidence').classList.toggle('is-on', confidence);
      panel.querySelector('.presenter-second').classList.toggle('is-on', second);
      panel.querySelector('.presenter-reading').classList.toggle('is-on', reading);
      presenterMore.markBusy();
      if (this.dialog && !this.dialog.hidden) this.renderDialog();
    },

    /** More › Second audience window...: the dialog. */
    openDialog() {
      if (!this.dialog) this.buildDialog();
      this.returnFocus = focusReturn.take(this.dialog);
      this.renderDialog();
      this.dialog.hidden = false;
      this.dialog.querySelector('.second-card').focus();
    },
    closeDialog() {
      if (!this.dialog || this.dialog.hidden) return;
      this.dialog.hidden = true;
      focusReturn.restore(this.returnFocus);
      this.returnFocus = null;
    },
    buildDialog() {
      const element = this.dialog = document.createElement('div');
      element.className = 'second-window';
      element.hidden = true;
      element.setAttribute('role', 'dialog');
      element.setAttribute('aria-modal', 'true');
      element.setAttribute('aria-labelledby', 'secondWindowTitle');
      element.addEventListener('keydown', event => { if (event.key === 'Tab') trapTab(element, event); });   // (the keyboard stays in the window, round 29B)
      element.innerHTML =
        '<div class="second-card" tabindex="-1">' +
          '<div class="second-bar"><h2 id="secondWindowTitle" data-ui="second.title"></h2><button type="button" class="second-close" data-ui="second.close"></button></div>' +
          '<p class="second-note" data-ui="second.note"></p>' +
          '<p class="second-none" data-ui="second.noLanguages" hidden></p>' +
          '<div class="second-form">' +
            '<label class="second-field"><span data-ui="second.language"></span><select class="second-language"></select></label>' +
            '<fieldset class="second-layouts"><legend data-ui="second.layout"></legend>' +
              '<label><input type="radio" name="secondLayout" value="only"> <span data-ui="second.only"></span></label>' +
              '<label><input type="radio" name="secondLayout" value="split"> <span data-ui="second.split"></span></label></fieldset>' +
            '<div class="second-actions"><button type="button" class="second-open" data-ui="second.open"></button></div>' +
          '</div>' +
          '<div class="second-listing"><h3 data-ui="second.openNow"></h3><ul class="second-open-list"></ul></div>' +
        '</div>';
      deck.appendChild(element);
      applyInterfaceTexts(element);
      element.querySelector('.second-close').addEventListener('click', () => this.closeDialog());
      element.querySelector('.second-language').addEventListener('change', event => { this.chosenCode = event.target.value; });
      element.querySelectorAll('input[name="secondLayout"]').forEach(radio => radio.addEventListener('change', () => { if (radio.checked) this.chosenLayout = radio.value; }));
      element.querySelector('.second-open').addEventListener('click', () => {
        const code = element.querySelector('.second-language').value;
        const item = this.open(this.chosenLayout === 'split' ? 'split' : 'second', code);
        if (item) showToast(ui('second.opened', { language: this.languageName(code) }));
        this.renderDialog();
      });
      element.addEventListener('click', event => { if (event.target === element) this.closeDialog(); });
      // the keys belong to the dialog while it is open (Esc closes it); the slides stay where they are
      element.addEventListener('keydown', event => {
        event.stopPropagation();
        if (event.key === 'Escape') { event.preventDefault(); this.closeDialog(); }
      });
    },
    /** The languages to choose from (the original too, but never the one this window shows), the layout and the windows that are open. */
    renderDialog() {
      const element = this.dialog;
      if (!element) return;
      const mine = deckLanguages.code || deckLanguages.originalCode;
      const choices = [{ code: deckLanguages.originalCode, name: deckLanguages.originalName() }].concat(deckLanguages.list()).filter(entry => entry.code !== mine);
      const hasOther = deckLanguages.list().length > 0;
      element.querySelector('.second-none').hidden = hasOther;
      element.querySelector('.second-form').hidden = !hasOther;
      const select = element.querySelector('.second-language');
      if (!choices.some(entry => entry.code === this.chosenCode)) this.chosenCode = choices.length ? choices[0].code : '';
      select.replaceChildren(...choices.map(entry => new Option(entry.name, entry.code)));
      select.value = this.chosenCode;
      element.querySelectorAll('input[name="secondLayout"]').forEach(radio => { radio.checked = radio.value === this.chosenLayout; });
      element.querySelector('[name="secondLayout"][value="split"] + span').textContent = ui('second.split', { original: this.languageName(mine) });
      const listing = element.querySelector('.second-open-list');
      const open = this.alive().filter(item => this.isAudienceOutput(item));
      element.querySelector('.second-listing').hidden = !open.length;
      listing.replaceChildren(...open.map(item => {
        const row = document.createElement('li');
        const text = document.createElement('span');
        text.textContent = this.describe(item);
        const state = this.status(item);
        if (state === 'lost' || state === 'out') { const note = document.createElement('em'); note.className = 'second-state'; note.textContent = ' · ' + ui(state === 'lost' ? 'second.stateLost' : 'second.stateOut'); text.appendChild(note); }
        const close = document.createElement('button');
        close.type = 'button';
        close.textContent = ui('second.closeWindow');
        close.addEventListener('click', () => this.closeWindow(item));
        row.append(text, close);
        return row;
      }));
    },

    /** Start-up of an extra window (this page was opened with ?view=): its look and its parts. */
    setUp() {
      deck.classList.add('is-extra', 'is-extra-' + sync.view);
      if (sync.view === 'confidence') { document.title = DEFAULT_TITLE + ' · ' + ui('conf.windowTitle'); confidenceMonitor.setUp(); }
      else if (sync.view === 'prompter') { document.title = DEFAULT_TITLE + ' · ' + ui('prompter.windowTitle'); prompter.setUp(); }
      else if (sync.view === 'operator') { document.title = DEFAULT_TITLE + ' · ' + ui('operator.windowTitle'); operatorDesk.setUp(); }   // (round 34B)
      else if (sync.view === 'overlay') { document.title = DEFAULT_TITLE + ' · ' + ui('overlay.windowTitle'); broadcastOverlay.setUp(); }
      else if (sync.view === 'split') { document.title = DEFAULT_TITLE + ' · ' + ui('second.windowTitle'); splitHost.setUp(); }
      else if (sync.view !== 'reading') document.title = DEFAULT_TITLE + ' · ' + ui('second.windowTitle');   // (the reading view sets its own, section 16c)
    },
  };

  /* ---- Side by side (view 'split'): this window's slides and, next to them or under them, the translation as an iframe ---- */
  const splitHost = {
    frames: [],
    answer: null,       // the translation's last answer to "are you there?"
    answeredAt: 0,

    /** The panes: this window's stage in the first, the translation (?view=frame&lang=<pair>) in the second; stacked or side by side, whichever gives bigger slides. */
    setUp() {
      const pair = new URLSearchParams(location.search).get('pair') || '';
      const panes = document.createElement('div');
      panes.className = 'split-panes';
      const first = document.createElement('div');
      first.className = 'split-pane is-host';
      deck.insertBefore(panes, stage);
      panes.appendChild(first);
      deck.querySelectorAll(':scope > .glow').forEach(glow => first.appendChild(glow));   // (the background glow stays behind this window's slides)
      first.appendChild(stage);
      first.appendChild(this.label(extraWindows.languageName(deckLanguages.code || deckLanguages.originalCode)));
      if (pair) {
        const second = document.createElement('div');
        second.className = 'split-pane';
        const url = new URL(location.href);
        url.searchParams.set('view', 'frame');
        url.searchParams.set('lang', pair);
        url.searchParams.set('audience', '1');
        url.searchParams.delete('pair');
        const frame = document.createElement('iframe');
        frame.className = 'split-frame';
        frame.title = extraWindows.languageName(pair);
        frame.src = url.href;
        second.append(frame, this.label(extraWindows.languageName(pair)));
        panes.appendChild(second);
        this.frames.push(frame);
      }
      this.fit();
      window.addEventListener('resize', () => this.fit());
    },
    label(text) {
      const label = document.createElement('span');
      label.className = 'split-label';
      label.textContent = text;
      return label;
    },
    /** Stacked when that gives the bigger slides, else side by side. */
    fit() {
      const width = window.innerWidth, height = window.innerHeight;
      const sideBySide = Math.min(width / 2 / CONFIG.stage.width, height / CONFIG.stage.height);
      const stacked = Math.min(width / CONFIG.stage.width, height / 2 / CONFIG.stage.height);
      deck.classList.toggle('is-split-column', stacked > sideBySide);
      this.shareScale();
    },
    /** One scale for both panes, from their real inner sizes (the iframe's own room, not the window's half): this window's stage uses it and the translation is told. */
    shareScale() {
      const scales = Array.from(deck.querySelectorAll('.split-pane')).map(pane => Math.min(pane.clientWidth / CONFIG.stage.width, pane.clientHeight / CONFIG.stage.height)).filter(value => value > 0);
      if (!scales.length) return;
      const scale = Math.min(...scales);
      sharedStageScale = scale;
      fitStageToWindow();
      this.frames.forEach(frame => { if (frame.contentWindow) postToWindow(frame.contentWindow, 'stage-scale', { scale }); });
    },
    /** What the translation says to this window: its hello is the presenter's cue to send the snapshot again (this window passes it on). */
    fromFrame(event, message) {
      if (!this.frames.some(frame => frame.contentWindow === event.source)) return false;
      if (message.type === 'hello' || message.type === 'presence') { sendToPeer('hello'); this.shareScale(); }   // (a translation that just loaded gets the scale)
      if (message.type === 'pong') { this.answer = message.payload || {}; this.answeredAt = performance.now(); }   // (the translation is there, and where it is)
      return true;
    },
    /** Asks the translation "are you there?" (the presenter asked this window). */
    pingFrames() {
      this.frames.forEach(frame => { if (frame.contentWindow) postToWindow(frame.contentWindow, 'ping', {}); });
    },
    /** What the translation last answered ({ slideIndex, step, blank, waiting }); { waiting: true } while it has not answered lately; null without one. */
    answerOfFrame() {
      if (!this.frames.length) return null;
      if (!this.answer || performance.now() - this.answeredAt > CONFIG.checks.notRespondingAfterMs) return { waiting: true };
      return { slideIndex: this.answer.slideIndex, step: this.answer.step, blank: this.answer.blank, waiting: !!this.answer.waiting, held: this.answer.held };
    },
    /** Passes a message of the presenter on to the translation (not what is only between this window and the presenter). */
    relay(message) {
      if (!this.frames.length || ['hello', 'presence', 'ping', 'pong', 'move', 'techcheck', 'techcheck-ack'].includes(message.type)) return;
      this.frames.forEach(frame => { if (frame.contentWindow) postToWindow(frame.contentWindow, message.type, message.payload); });
    },
  };

  /* ---- The confidence monitor (view 'confidence') ---- */
  const confidenceMonitor = {
    box: null,
    data: null,          // the presenter's last confidence message
    receivedAt: 0,       // when it came (performance.now())
    askedAt: 0,          // when this window last asked the presenter for the state
    closedAt: 0,         // when the presenter's window was found closed (the clocks stand still from then on)
    openedAt: 0,         // when this window started (the clock of a monitor opened by hand)
    shown: {},           // what is on screen: the parts only change when their words do
    interval: 0,

    /** Builds the screen and keeps it up to date. */
    setUp() {
      this.openedAt = performance.now();
      const box = this.box = document.createElement('div');
      box.className = 'confidence';
      box.innerHTML =
        '<div class="conf-top">' +
          '<div class="conf-who"><div class="conf-count"></div><div class="conf-speaker" hidden><small data-ui="conf.speaker"></small><b></b></div></div>' +
          '<div class="conf-flags"><span class="conf-flag conf-flag-lost" role="status" hidden data-ui="conf.lost"></span><span class="conf-flag conf-flag-held" hidden data-ui="conf.held"></span><span class="conf-flag conf-flag-blank" hidden data-ui="conf.blank"></span></div>' +
          '<div class="conf-clock"><div class="conf-left"><b>--:--</b><small></small></div><div class="conf-elapsed"><b>00:00</b><small data-ui="conf.elapsed"></small></div></div>' +
        '</div>' +
        '<div class="conf-message" role="status" aria-live="assertive" hidden></div>' +
        '<div class="conf-main"><h1 class="conf-title"></h1><div class="conf-notes" hidden></div></div>' +
        '<div class="conf-next">' +
          '<div class="conf-next-text"><div class="conf-label"><span data-ui="presenter.nextLabel"></span><span class="conf-clicks" hidden></span></div><div class="conf-cue"></div></div>' +
          '<div class="conf-next-thumb still-slide"></div>' +
        '</div>';
      deck.appendChild(box);
      applyInterfaceTexts(box);
      window.addEventListener('resize', () => this.refresh());
      this.interval = setInterval(() => { this.askPresenter(); this.refresh(); }, 250);
      this.refresh();
    },
    /** Says "I am here" to the presenter when nothing came for 2 s: the presenter answers from its message handler with the state, also when its
        window is hidden and its own timers are slowed down to one tick a minute. */
    askPresenter() {
      const now = performance.now();
      if (now - Math.max(this.receivedAt, this.askedAt) < 2000 || !peerWindow()) return;
      this.askedAt = now;
      sendToPeer('presence');
    },
    /** The presenter's message: the timer, the speaker, the message to the speaker. */
    receive(payload) {
      this.data = payload;
      this.receivedAt = performance.now();
      this.refresh();
    },
    /** The theme's colours for the stage: a dark background always (a light theme is turned round), the accent only where it can be read. */
    colours() {
      const style = getComputedStyle(root);
      const read = token => style.getPropertyValue(token).trim();
      let back = read('--color-background'), text = read('--color-text');
      if (!isDarkColor(back)) [back, text] = [text, back];   // (a light theme: its dark variant, text and background turned round)
      const legible = colour => (colour && isDarkColor(colour) !== isDarkColor(back) ? colour : text);
      return { '--conf-bg': back, '--conf-fg': text, '--conf-accent': legible(read('--color-accent')), '--conf-rose': legible(read('--color-rose')), '--conf-teal': legible(read('--color-teal')) };
    },
    /** Sets a part's text only when it changed; true when it did. */
    put(name, value, apply) {
      if (this.shown[name] === value) return false;
      this.shown[name] = value;
      apply(value);
      return true;
    },
    /** The time in milliseconds a number from the presenter has now (the presenter's seconds run on here, so the clock never jumps). */
    now(value, direction) {
      if (this.data && !peerWindow()) this.closedAt = this.closedAt || performance.now(); else this.closedAt = 0;
      const gone = this.data && !this.data.paused ? (this.closedAt || performance.now()) - this.receivedAt : 0;   // (the clock goes on from the last state, as the presenter's does; it stops only when the presenter's window is gone)
      return value + direction * gone;
    },
    STALE_MS: 90000,   // no message of the presenter for this long (it answers every ~2 s, even when hidden): "Connection lost"
    /** True when the presenter's window is closed, or has said nothing for a long while. */
    stale() { return !!this.data && (!peerWindow() || performance.now() - this.receivedAt > this.STALE_MS); },
    refresh() {
      const box = this.box, scene = currentScene();
      if (!box || !scene) return;
      const index = state.currentIndex;
      const colours = this.colours();
      this.put('colours', JSON.stringify(colours), () => Object.keys(colours).forEach(name => box.style.setProperty(name, colours[name])));
      // the slide
      this.put('count', ui('conf.slideOf', { number: slideNumberText(index), total: mainSlideCount }), text => { box.querySelector('.conf-count').textContent = text; });
      const title = titleOf(scene);
      if (this.put('title', title + '|' + box.clientWidth + 'x' + box.clientHeight, () => { box.querySelector('.conf-title').textContent = title; })) this.fitTitle();
      const speaker = this.data ? this.data.speaker : '';
      this.put('speaker', speaker, name => {
        const part = box.querySelector('.conf-speaker');
        part.hidden = !name;
        part.querySelector('b').textContent = name;
      });
      // the clock
      const elapsed = this.data && this.data.elapsed !== null ? Math.max(0, this.now(this.data.elapsed, 1)) : performance.now() - this.openedAt;
      this.put('elapsed', formatDuration(elapsed), text => { box.querySelector('.conf-elapsed b').textContent = text; });
      const hasPlan = !!(this.data && this.data.hasPlan && this.data.leftMs !== null);
      const left = hasPlan ? this.now(this.data.leftMs, -1) : 0;
      const over = hasPlan && left <= -1000;
      this.put('left', hasPlan ? (over ? '+' + formatDuration(-left) : formatDuration(Math.max(0, Math.ceil(left / 1000) * 1000))) + '|' + over + '|' + (left < 60000) : '', value => {
        const part = box.querySelector('.conf-left');
        part.hidden = !value;
        if (!value) return;
        const [text] = value.split('|');
        part.querySelector('b').textContent = text;
        part.querySelector('small').textContent = ui(over ? 'conf.over' : 'conf.left');
        part.classList.toggle('is-over', over);
        part.classList.toggle('is-low', !over && left < 60000);
      });
      // what the audience sees
      this.put('lost', this.stale(), lost => { box.querySelector('.conf-flag-lost').hidden = !lost; box.classList.toggle('is-stale', lost); });
      this.put('held', !!(this.data && this.data.held), held => { box.querySelector('.conf-flag-held').hidden = !held; });
      this.put('blank', isBlank(), blank => { box.querySelector('.conf-flag-blank').hidden = !blank; });
      // the message to the speaker
      const message = this.data ? this.data.message : '';
      this.put('message', message, text => {
        const part = box.querySelector('.conf-message');
        part.hidden = !text;
        part.textContent = text;
        part.classList.remove('is-new');
        if (text) { forceReflow(part); part.classList.add('is-new'); }
        this.shown.title = null;   // (the room for the title changed: it fits again at the next look)
      });
      // the next click and the next slide
      const clicks = clicksLeft();
      const isLastClick = nextSlideIndex(index) < 0 && clicks <= 1;
      const cue = isLastClick ? ui(isBackupSlide(index) ? 'presenter.lastBackupSlide' : 'presenter.lastSlide') : (nextClickCue() || ui('cue.goesOn'));
      this.put('cue', cue + '|' + clicks + '|' + isLastClick, () => {
        box.querySelector('.conf-cue').textContent = cue;
        const badge = box.querySelector('.conf-clicks');
        badge.hidden = isLastClick || clicks <= 1;
        badge.textContent = ui('conf.clicksLeft', { clicks });
      });
      const next = agenda.nextIndex() >= 0 ? agenda.nextIndex() : nextSlideIndex(index);
      this.put('preview', index + '|' + next + '|' + box.clientWidth, () => this.drawPreview(next));
      // the notes, only when the presenter ticked "Show notes on the confidence monitor"
      const showNotes = !!(this.data && this.data.showNotes);
      if (this.put('notes', showNotes + '|' + index, () => this.drawNotes(showNotes, scene))) this.shown.title = null;
      if (showNotes) this.lightStep(state.step);
    },
    /** The title as large as fits its place (shrinks until it does). */
    fitTitle() {
      const title = this.box.querySelector('.conf-title'), room = this.box.querySelector('.conf-main');
      title.style.fontSize = '';
      let size = parseFloat(getComputedStyle(title).fontSize);
      for (let round = 0; round < 14 && title.scrollHeight > room.clientHeight * (this.shown.notes && this.shown.notes.startsWith('true') ? .5 : 1) + 1 && size > 28; round++) {
        size *= .9;
        title.style.fontSize = size + 'px';
      }
    },
    /** The next slide as a still copy in its box (or the end of the talk). */
    drawPreview(next) {
      const box = this.box.querySelector('.conf-next-thumb');
      box.replaceChildren();
      if (next < 0) {
        const end = document.createElement('div');
        end.className = 'conf-next-end';
        end.textContent = ui(isBackupSlide(state.currentIndex) ? 'presenter.lastBackupSlide' : 'presenter.endOfPresentation');
        box.appendChild(end);
        return;
      }
      const previewStage = document.createElement('div');
      previewStage.className = 'conf-next-stage';
      previewStage.appendChild(makeStillCopy(next));
      box.appendChild(previewStage);
      previewStage.style.transform = 'scale(' + box.clientWidth / CONFIG.stage.width + ')';
    },
    drawNotes(show, scene) {
      const part = this.box.querySelector('.conf-notes');
      part.hidden = !show;
      part.dataset.step = '';
      part.innerHTML = show ? notesOf(scene) || '<p class="notes-empty">' + escapeHtml(ui('conf.noNotes')) + '</p>' : '';
    },
    /** Lights the notes line of the current click. */
    lightStep(step) {
      const part = this.box.querySelector('.conf-notes');
      if (part.dataset.step === String(step)) return;
      part.dataset.step = step;
      part.querySelectorAll('[data-note-step]').forEach(line => line.classList.toggle('is-current-step', parseInt(line.dataset.noteStep, 10) === step));
    },
  };

  /* ---- The teleprompter (view 'prompter'; round 32B) ----
     More › Teleprompter… (or ?view=prompter): a window for the speaker with ONLY the passage to say now, in very large type
     (white on black), on top of the slide that the presenter shows. The passage is the speaker notes of the slide; a notes line
     with data-note-step="2" is said at click 2, a line without it goes with the click before it (click 0 at the start), and a
     slide with no tied lines shows all its notes at every click. The text scrolls by itself, so the last line is read when the
     time for the passage is nearly used: that time is the rehearsed average of the slide (Settings › Rehearsals), else its planned
     time, else the words at a reading pace; it is shared over the clicks by their words. Manual speed, mirror (for beam-splitter
     glass), size and side margins are kept in this browser. Space, Enter and PageDown pause or resume the scrolling in THIS window
     only (no key here moves a slide), so does a button in the presenter view; it answers the presenter's ping with its pause. */
  const prompter = {
    box: null,
    view: null,          // the clipped window of the text (mirrored as a whole)
    body: null,          // the lines of the passage; moved up by translateY
    data: null,          // the presenter's last confidence message (only to know that the presenter is there)
    receivedAt: 0,
    shown: {},           // what is on screen: the parts only change when their words do
    paused: false,
    position: 0,         // pixels the text has moved up
    range: 0,            // pixels it can move: the height of the passage less one line
    lineHeight: 100,
    budget: 0,           // seconds planned for this passage
    paceKey: '',         // 'prompter.paceRehearsed', 'prompter.pacePlanned' or 'prompter.paceReading'
    lastFrame: 0,
    settings: { scale: 1, margin: 6, mirror: false, auto: true, level: 5 },
    STALE_MS: 3500,
    KEY: DECK_ID + '-deck.prompter',

    /** The settings kept in this browser, each one checked. */
    load() {
      const saved = storage.read(this.KEY) || {};
      const number = (value, low, high, fallback) => (Number.isFinite(value) ? clamp(value, low, high) : fallback);
      this.settings = { scale: number(saved.scale, .5, 3, 1), margin: number(saved.margin, 0, 30, 6), mirror: saved.mirror === true, auto: saved.auto !== false, level: Math.round(number(saved.level, 1, 10, 5)) };
    },
    save() { storage.write(this.KEY, this.settings); },

    /** Builds the screen and keeps it going. */
    setUp() {
      this.load();
      const box = this.box = document.createElement('div');
      box.className = 'prompter';
      box.innerHTML =
        '<div class="pt-view"><div class="pt-body"></div></div><div class="pt-line" aria-hidden="true"></div>' +
        '<div class="pt-top"><span class="pt-where"></span><span class="pt-flag pt-flag-paused" role="status" hidden data-ui="prompter.paused"></span>' +
          '<span class="pt-flag pt-flag-lost" role="status" hidden data-ui="prompter.lost"></span><span class="pt-pace"></span></div>' +
        '<div class="pt-help" data-ui="prompter.help"></div>';
      deck.appendChild(box);
      applyInterfaceTexts(box);
      this.view = box.querySelector('.pt-view');
      this.body = box.querySelector('.pt-body');
      box.addEventListener('click', () => this.toggle());   // (a click or a tap in the window pauses too)
      window.addEventListener('resize', () => { this.shown.layout = null; this.refresh(); });
      setInterval(() => this.refresh(), 250);
      requestAnimationFrame(now => this.frame(now));
      this.applySettings();
      this.refresh();
    },
    /** The presenter's message (every second): the prompter only needs to know the presenter is there. */
    receive(payload) {
      this.data = payload;
      this.receivedAt = performance.now();
    },
    stale() { return !!this.data && performance.now() - this.receivedAt > this.STALE_MS; },
    /** What the presenter's ping gets back: whether the scrolling is paused. */
    answer() { return { paused: this.paused }; },
    /** A command of the presenter view's button: 'toggle', 'pause', 'resume' or 'restart'. */
    command(payload) {
      const what = payload && payload.command;
      if (what === 'toggle') this.toggle();
      else if (what === 'pause' || what === 'resume') this.setPaused(what === 'pause');
      else if (what === 'restart') this.restart();
    },
    toggle() { this.setPaused(!this.paused); },
    setPaused(paused) {
      this.paused = !!paused;
      setTimeout(() => sendToPeer('prompter-ack', { paused: this.paused }), 0);   // (the presenter's button follows this answer; after the message that asked has been handled)
      this.box.querySelector('.pt-flag-paused').hidden = !this.paused;
      this.box.classList.toggle('is-paused', this.paused);
    },
    /** The passage starts again from its first line. */
    restart() { this.position = 0; this.paint(); },

    /** The keys of this window; true when the key was used. No key moves a slide: this window follows the presenter. */
    onKey(event) {
      if (!this.box || event.ctrlKey || event.metaKey || event.altKey) return false;
      const key = event.key, settings = this.settings;
      let used = true;
      if (key === ' ' || key === 'Enter' || key === 'PageDown') this.toggle();
      else if (key === 'PageUp' || key === 'Home') this.restart();
      else if (key === 'ArrowUp' || key === 'ArrowDown') { this.position = clamp(this.position + (key === 'ArrowDown' ? 1 : -1) * this.lineHeight, 0, this.range); this.paint(); }
      else if (key === '+' || key === '=') settings.scale = Math.round(Math.min(3, settings.scale + .1) * 10) / 10;
      else if (key === '-' || key === '_') settings.scale = Math.round(Math.max(.5, settings.scale - .1) * 10) / 10;
      else if (key === ']') settings.margin = Math.min(30, settings.margin + 2);
      else if (key === '[') settings.margin = Math.max(0, settings.margin - 2);
      else if (key === 'm' || key === 'M') settings.mirror = !settings.mirror;
      else if (key === 'a' || key === 'A') settings.auto = !settings.auto;
      else if (key === '.' || key === ',') { settings.auto = false; settings.level = clamp(settings.level + (key === '.' ? 1 : -1), 1, 10); }
      else used = false;
      if (!used) return false;
      event.preventDefault();
      this.save();
      this.applySettings();
      return true;
    },
    /** Size, margins and mirror on the screen, and the passage laid out again (it keeps its place by proportion). */
    applySettings() {
      const settings = this.settings;
      this.box.style.setProperty('--pt-scale', settings.scale);
      this.box.style.setProperty('--pt-margin', settings.margin + 'vw');
      this.view.classList.toggle('is-mirrored', settings.mirror);
      this.box.classList.toggle('is-mirrored', settings.mirror);   // (the reading mark goes to the other side)
      this.shown.layout = null;
      this.refresh();
    },

    /** The words of a passage and of the whole notes: the lines said at click `step`. */
    passageOf(scene, step) {
      const notes = scene.querySelector('.speaker-notes');
      let parts = notes ? Array.from(notes.children) : [];
      if (notes && !parts.length && notes.textContent.trim()) { const line = document.createElement('p'); line.textContent = notes.textContent.trim(); parts = [line]; }
      let current = 0, tied = false;
      const lines = parts.map(part => {
        if (part.hasAttribute('data-note-step')) { current = parseInt(part.getAttribute('data-note-step'), 10) || 0; tied = true; }
        return { part, step: current, words: (part.textContent.match(/\S+/g) || []).length };
      });
      const chosen = tied ? lines.filter(line => line.step === step) : lines;
      return { parts: chosen.map(line => line.part), words: chosen.reduce((sum, line) => sum + line.words, 0), totalWords: lines.reduce((sum, line) => sum + line.words, 0), hasNotes: !!lines.length };
    },
    /** Seconds for a passage: the slide's rehearsed average, else its planned time, shared by words; else the words at 150 a minute. */
    budgetOf(scene, index, passage) {
      const measured = runSafely('prompter pace', () => rehearsals.measured(rehearsals.saved())[scene.dataset.name], null);
      let slideSeconds = 0, key = 'prompter.paceReading';
      if (measured && measured.planCount) { slideSeconds = measured.planMs / 1000; key = 'prompter.paceRehearsed'; }
      else if (timePlan.seconds[index] > 0) { slideSeconds = timePlan.seconds[index]; key = 'prompter.pacePlanned'; }
      const share = passage.totalWords ? passage.words / passage.totalWords : 1;
      let seconds = slideSeconds ? slideSeconds * share : 0;
      if (!seconds) { seconds = passage.words / 2.5; key = 'prompter.paceReading'; }
      return { seconds: Math.max(4, seconds), key };
    },
    /** Pixels a second: the rest of the text over the time for the passage (auto), or the chosen lines a minute (manual). */
    speed() {
      if (this.settings.auto) return this.range / Math.max(3, this.budget * .85);
      return this.settings.level * .1 * this.lineHeight;
    },
    /** One animation frame: the text moves on unless paused. */
    frame(now) {
      requestAnimationFrame(next => this.frame(next));
      const seconds = this.lastFrame ? Math.min(.25, (now - this.lastFrame) / 1000) : 0;
      this.lastFrame = now;
      if (this.paused || this.range <= 0 || !seconds) return;
      this.position = Math.min(this.range, this.position + this.speed() * seconds);
      this.paint();
    },
    paint() { this.body.style.transform = 'translateY(' + -Math.round(this.position) + 'px)'; },
    /** Sets a part only when its value changed; true when it did. */
    put(name, value, apply) {
      if (this.shown[name] === value) return false;
      this.shown[name] = value;
      apply(value);
      return true;
    },
    /** Looks at the slide and click the window is on: a new passage when they changed, the words of the corner. */
    refresh() {
      const scene = currentScene(), box = this.box;
      if (!scene || !box) return;
      const index = state.currentIndex, step = state.step;
      const passageKey = index + '|' + step + '|' + notesOf(scene).length;
      const changed = this.put('passage', passageKey, () => this.showPassage(scene, index, step));
      const resized = this.put('layout', box.clientWidth + 'x' + box.clientHeight + '|' + this.settings.scale + '|' + this.settings.margin + '|' + this.body.offsetHeight, () => {});
      if (changed || resized) this.measure();
      this.put('where', index + '|' + step, () => {
        const total = stepsOf(scene);
        box.querySelector('.pt-where').textContent = ui(total ? (step ? 'prompter.whereClick' : 'prompter.whereStart') : 'prompter.where', { number: slideNumberText(index), total: mainSlideCount, step });
      });
      const pace = this.settings.auto ? ui(this.paceKey, { time: formatMinutesSeconds(Math.round(this.budget)) }) : ui('prompter.paceManual', { level: this.settings.level });
      this.put('pace', pace + '|' + this.settings.mirror, () => { box.querySelector('.pt-pace').textContent = pace + (this.settings.mirror ? ' · ' + ui('prompter.mirrored') : ''); });
      this.put('lost', this.stale(), lost => { box.querySelector('.pt-flag-lost').hidden = !lost; });
    },
    /** Puts the passage of this slide and click on the screen. */
    showPassage(scene, index, step) {
      const passage = this.passageOf(scene, step);
      const lines = passage.parts.map(part => { const copy = part.cloneNode(true); copy.removeAttribute('data-note-step'); copy.classList.remove('is-current-step'); return copy; });
      if (!lines.length) {
        const empty = document.createElement('p');
        empty.className = 'pt-empty';
        empty.textContent = ui(passage.hasNotes ? 'prompter.nothingHere' : 'prompter.noNotes');
        lines.push(empty);
      }
      this.body.replaceChildren(...lines);
      this.position = 0;
      this.range = 0;
      const budget = this.budgetOf(scene, index, passage);
      this.budget = passage.words ? budget.seconds : 0;
      this.paceKey = budget.key;
      this.shown.pace = null;
    },
    /** How far the text can move (the height of the lines, without the padding, less one line); the place is kept by proportion when the type or the window changed. */
    measure() {
      const before = this.range > 0 ? this.position / this.range : 0;
      this.lineHeight = parseFloat(getComputedStyle(this.body).lineHeight) || 100;
      const style = getComputedStyle(this.body), last = this.body.lastElementChild;   // (the padding above and below is not text: only the lines count)
      const textHeight = last ? last.offsetTop + last.offsetHeight - (parseFloat(style.paddingTop) || 0) : 0;
      this.range = Math.max(0, textHeight - this.lineHeight);
      this.position = clamp(before * this.range, 0, this.range);
      this.paint();
    },
  };
  /* ---- Production cues at the desk (round 34B; `productionCues` in section 10 says what the file means) ----
     The presenting window works out, at every slide and click, which cues wait, stand by (amber), go (green) or are done. A cue
     goes at its "stop" (a played slide at one of its clicks, in the order of the talk being presented) and stands by from the stop
     N clicks or N slides before it. Every change is a line of the log with its time. The operator window (More › Operator window…,
     ?view=operator) gets the state and the log (message cues) and answers with its acknowledgements (message cue-ack: Ready for a
     stand by, Done for a go); the presenter view's small light shows the cue that needs attention most. A cue of kind Lower third
     is not for the operator: it shows a lower third in the broadcast overlay (broadcastOverlay). The log lives in the presenting
     window (a reload of the operator window asks for it again; a reload of the presenter starts a new one). Nothing is saved. */
  const operatorDesk = {
    items: [],       // presenting window: the cues in play order: { id, cue, index, line, step, goAt, standAt, solo }
    states: {},      // presenting window: cue id -> 'wait', 'standby', 'go' or 'done'
    acks: {},        // presenting window: cue id -> { standby: time, go: time }
    log: [],         // presenting window: [{ n, at, event, id, kind, text, where }] (events: standby, go, ack-standby, ack-go, missed)
    seq: 0,
    spot: '',        // the slide, click and talk version the states were worked out for
    pos: -1,         // the stop the talk is at
    // the operator window
    box: null,
    data: null,      // the presenter's last message
    receivedAt: 0,
    askedAt: 0,
    shown: {},       // what is on screen: a part is drawn again only when its words change
    heard: 0,        // the last log line a sound was made for
    primed: false,
    settings: { beep: false },
    KEY: DECK_ID + '-deck.operator',
    STALE_MS: 5000,

    /** True when a slide of the talk has cues (looked up each time: the slides can change while the talk is open). */
    enabled() { return productionCues.any(); },
    routeKey() { return talkRoutes.activeId() + '|' + Array.from(runSkips, scene => scene.dataset.name).join(','); },

    /** The talk's stops: [{ index, step }] for every played slide (not a backup slide, not skipped) in the order being presented, each at its clicks; `order`: those slides, `firstOf`: slide -> its first stop. */
    stops() {
      const order = talkRoutes.printOrder().filter(index => !isBackupSlide(index) && !isSkipped(scenes[index]));
      const list = [], firstOf = new Map();
      order.forEach(index => { firstOf.set(index, list.length); for (let step = 0, last = stepsOf(scenes[index]); step <= last; step++) list.push({ index, step }); });
      return { list, order, firstOf };
    },
    /** Every cue of the deck in play order with its stops (-1: the slide is not played, so the cue goes only while that slide shows its click). */
    plan() {
      const map = this.stops(), items = [];
      scenes.forEach((scene, index) => productionCues.of(scene).forEach((cue, at) => {
        const steps = stepsOf(scene), step = cue.click === 'end' ? steps : cue.click === 'start' ? 0 : Math.min(cue.click, steps);
        const item = { id: scene.dataset.name + '#' + (at + 1), cue, index, line: at + 1, step, goAt: -1, standAt: -1, solo: !map.firstOf.has(index) };
        if (!item.solo) {
          item.goAt = map.firstOf.get(index) + step;
          if (cue.standN <= 0) item.standAt = item.goAt;
          else if (cue.standUnit === 'click') item.standAt = Math.max(0, item.goAt - cue.standN);
          else item.standAt = map.firstOf.get(map.order[Math.max(0, map.order.indexOf(index) - cue.standN)]);
        }
        items.push(item);
      }));
      items.sort((a, b) => (a.solo ? 1e9 : a.goAt) - (b.solo ? 1e9 : b.goAt) || a.index - b.index || a.line - b.line);
      return { items, stops: map.list };
    },
    /** 'wait', 'standby', 'go' or 'done' for a cue when the talk is at stop `pos` (slide `index`, click `step`). */
    stateOf(item, pos, index, step) {
      if (item.solo) return index === item.index && step === item.step ? 'go' : 'wait';
      if (pos < item.standAt) return 'wait';
      if (pos < item.goAt) return 'standby';
      return pos === item.goAt ? 'go' : 'done';
    },
    /** Presenting window: after a slide or click changed (presenterView.update), the cues are worked out again. */
    check() {
      if (sync.isAudience || !this.enabled()) return;
      const key = state.currentIndex + ':' + state.step + '|' + this.routeKey();
      if (key === this.spot) return;
      this.spot = key;
      runSafely('production cues', () => this.evaluate());
    },
    /** Works out every cue's state, notes what changed and tells the operator window and the light. */
    evaluate() {
      const plan = this.plan(), index = state.currentIndex, step = state.step;
      this.items = plan.items;
      let pos = plan.stops.findIndex(stop => stop.index === index && stop.step === step);
      if (pos < 0) pos = this.pos;   // (a backup slide: the talk's place stays where it was)
      this.pos = pos;
      plan.items.forEach(item => {
        const was = this.states[item.id] || 'wait', now = this.stateOf(item, pos, index, step);
        if (now === was) return;
        this.states[item.id] = now;
        this.moved(item, was, now);
      });
      this.broadcast();
    },
    /** A cue changed state: what to note, and what an acknowledgement is worth now. */
    moved(item, was, now) {
      if (item.cue.overlay) { if (now === 'go') broadcastOverlay.fromCue(item); return; }
      const acks = this.acks[item.id] || (this.acks[item.id] = {});
      if (now === 'wait' || (now === 'standby' && was === 'done')) { delete this.acks[item.id]; if (now === 'wait') return; }
      if (now === 'standby') { delete acks.go; this.note(item, 'standby'); }
      else if (now === 'go') this.note(item, 'go');
      else if (now === 'done' && was === 'go' && !acks.go) this.note(item, 'missed');
    },
    /** One line of the log. */
    note(item, event) {
      this.log.push({ n: ++this.seq, at: Date.now(), event, id: item.id, kind: item.cue.kind, text: item.cue.text, where: titleOf(scenes[item.index]) });
      if (this.log.length > 300) this.log.splice(0, this.log.length - 300);
    },
    /** The operator's acknowledgement: phase 'standby' (Ready) or 'go' (Done), once for each. */
    onAck(payload) {
      const id = String(payload.id || ''), phase = payload.phase === 'go' ? 'go' : 'standby', item = this.items.find(other => other.id === id), now = this.states[id];
      if (!item || item.cue.overlay) return;
      const allowed = phase === 'go' ? now === 'go' || now === 'done' : now === 'standby' || now === 'go';
      const acks = this.acks[id] || (this.acks[id] = {});
      if (!allowed || acks[phase]) return;
      acks[phase] = Date.now();
      this.note(item, phase === 'go' ? 'ack-go' : 'ack-standby');
      this.broadcast();
    },
    /** What the operator window shows. */
    payload() {
      const index = state.currentIndex;
      return {
        now: Date.now(),
        slide: { number: slideNumberText(index), total: mainSlideCount, title: scenes[index] ? titleOf(scenes[index]) : '' },
        cues: this.items.filter(item => !item.cue.overlay).map(item => ({
          id: item.id, kind: item.cue.kind, text: item.cue.text, slide: titleOf(scenes[item.index]), number: slideNumberText(item.index), when: productionCues.timing(item.cue),
          state: this.states[item.id] || 'wait', ackStandby: (this.acks[item.id] || {}).standby || 0, ackGo: (this.acks[item.id] || {}).go || 0,
        })),
        log: this.log.slice(-80),
      };
    },
    /** Tells every open operator window and the light. */
    broadcast() {
      this.renderLight();
      const targets = extraWindows.alive().filter(item => item.view === 'operator');
      if (!targets.length) return;
      const payload = this.payload();
      targets.forEach(item => postToWindow(item.win, 'cues', payload));
    },
    /** One operator window (just opened, or asking): the state now. */
    sendTo(item) {
      this.check();
      if (!this.items.length && this.enabled()) this.evaluate();
      postToWindow(item.win, 'cues', this.payload());
    },
    /** The presenter view's light: the cue that needs attention most (a go not answered, a stand by not answered, else one that was answered). */
    renderLight() {
      const light = presenter.panel && presenter.panel.querySelector('.presenter-cue-light');
      if (!light) return;
      const live = this.items.filter(item => !item.cue.overlay && (this.states[item.id] === 'go' || this.states[item.id] === 'standby'));
      const answered = item => { const acks = this.acks[item.id] || {}; return this.states[item.id] === 'go' ? !!acks.go : !!acks.standby; };
      const open = live.filter(item => !answered(item));
      const pick = open.find(item => this.states[item.id] === 'go') || open[0] || live[0] || null;
      light.hidden = !pick;
      if (!pick) return;
      const mode = answered(pick) ? 'acked' : this.states[pick.id];
      const text = ui(mode === 'go' ? 'operator.lightGo' : mode === 'standby' ? 'operator.lightStandby' : 'operator.lightAcked', { cue: productionCues.label(pick.cue) }) + (open.length > 1 ? ' (+' + (open.length - 1) + ')' : '');
      if (light.dataset.state !== mode) light.dataset.state = mode;
      const label = light.querySelector('span');
      if (label.textContent !== text) label.textContent = text;
    },
    /** The mark on the More item while an operator window is open. */
    renderRow() {
      const panel = presenter.panel;
      const button = panel && panel.querySelector('.presenter-operator');
      if (!button) return;
      const open = extraWindows.alive().some(item => item.view === 'operator');
      if (button.classList.contains('is-on') !== open) { button.classList.toggle('is-on', open); presenterMore.markBusy(); }
    },
    /** More › Operator window…: opens it, or brings the open one forward. */
    open() {
      const open = extraWindows.alive().find(item => item.view === 'operator');
      if (open) { try { open.win.focus(); } catch (e) { /* not allowed */ } return; }
      extraWindows.open('operator', '');
    },

    /* ---- The operator window (view 'operator') ---- */
    /** "14:03:21" of a time in milliseconds (the computer's clock, 24 hours). */
    clockText(ms) {
      const date = new Date(ms), pad = number => String(number).padStart(2, '0');
      return pad(date.getHours()) + ':' + pad(date.getMinutes()) + ':' + pad(date.getSeconds());
    },
    /** Builds the screen and keeps it going. */
    setUp() {
      const saved = storage.read(this.KEY) || {};
      this.settings = { beep: saved.beep === true };
      const box = this.box = document.createElement('div');
      box.className = 'operator';
      box.innerHTML =
        '<header class="op-top"><div class="op-where"><small data-ui="operator.slideLabel"></small><b class="op-slide">–</b></div>' +
          '<span class="op-flag op-flag-lost" role="status" hidden data-ui="operator.lost"></span>' +
          '<label class="op-beep"><input type="checkbox" class="op-beep-box"> <span data-ui="operator.beep"></span></label>' +
          '<div class="op-clock">--:--:--</div></header>' +
        '<main class="op-main"><section class="op-now"><h2 data-ui="operator.now"></h2><ul class="op-cards"></ul><p class="op-quiet"></p></section>' +
          '<section class="op-next"><h2 data-ui="operator.next"></h2><ol class="op-upcoming"></ol><p class="op-quiet-next" data-ui="operator.nothingNext" hidden></p></section></main>' +
        '<section class="op-log"><div class="op-log-head"><h2 data-ui="operator.log"></h2><button type="button" class="op-copy" data-ui="operator.copyLog"></button></div>' +
          '<ol class="op-log-list"></ol><p class="op-log-empty" data-ui="operator.logEmpty"></p></section>';
      deck.appendChild(box);
      applyInterfaceTexts(box);
      const beep = box.querySelector('.op-beep-box');
      beep.checked = this.settings.beep;
      beep.addEventListener('change', () => { this.settings.beep = beep.checked; storage.write(this.KEY, this.settings); beep.blur(); if (beep.checked) this.tone(660, .12); });
      box.querySelector('.op-copy').addEventListener('click', event => { event.currentTarget.blur(); this.copyLog(); });
      box.addEventListener('click', event => {
        const button = event.target.closest('.op-ack');
        if (!button) return;
        button.disabled = true;
        sendToPeer('cue-ack', { id: button.dataset.id, phase: button.dataset.phase });
      });
      setInterval(() => { this.askPresenter(); this.refresh(); }, 250);
      this.refresh();
    },
    /** Says "I am here" to the presenter when nothing came for 2 s (it answers with the state, also when its window is hidden). */
    askPresenter() {
      const now = performance.now();
      if (now - Math.max(this.receivedAt, this.askedAt) < 2000 || !peerWindow()) return;
      this.askedAt = now;
      sendToPeer('presence');
    },
    /** The presenter's state. */
    receive(payload) {
      this.data = payload;
      this.receivedAt = performance.now();
      this.refresh();
    },
    /** Sets a part only when its words changed; true when it did. */
    put(name, value, apply) {
      if (this.shown[name] === value) return false;
      this.shown[name] = value;
      apply(value);
      return true;
    },
    /** A short sound (the operator ticked Beep): stand by, go. */
    tone(frequency, seconds) {
      try {
        const context = this.audio || (this.audio = new (window.AudioContext || window.webkitAudioContext)());
        const oscillator = context.createOscillator(), gain = context.createGain();
        oscillator.frequency.value = frequency;
        gain.gain.setValueAtTime(.15, context.currentTime);
        gain.gain.exponentialRampToValueAtTime(.001, context.currentTime + seconds);
        oscillator.connect(gain);
        gain.connect(context.destination);
        oscillator.start();
        oscillator.stop(context.currentTime + seconds + .02);
      } catch (e) { /* no sound here */ }
    },
    /** The log as text, one line each: "14:03:21  GO  Sound: intro music". */
    logText() {
      const names = { standby: 'operator.eventStandby', go: 'operator.eventGo', 'ack-standby': 'operator.eventReady', 'ack-go': 'operator.eventDone', missed: 'operator.eventMissed' };
      return ((this.data && this.data.log) || []).map(line => this.clockText(line.at) + '  ' + ui(names[line.event] || 'operator.eventGo') + '  ' + line.kind + (line.text ? ': ' + line.text : '')).join('\n');
    },
    copyLog() {
      const text = this.logText();
      const done = () => showToast(ui('operator.copied'));
      try { navigator.clipboard.writeText(text).then(done, () => showToast(ui('operator.copyFailed'))); } catch (e) { showToast(ui('operator.copyFailed')); }
    },
    /** Acknowledges the cue that needs it most (Space, Enter or A): a go first, else a stand by. */
    ackUrgent() {
      const cues = (this.data && this.data.cues) || [];
      const open = cues.filter(cue => (cue.state === 'go' && !cue.ackGo) || (cue.state === 'standby' && !cue.ackStandby));
      const cue = open.find(other => other.state === 'go') || open[0];
      if (!cue) return;
      sendToPeer('cue-ack', { id: cue.id, phase: cue.state === 'go' ? 'go' : 'standby' });
    },
    /** The operator window's keys; true when the key was used (no key moves a slide here). */
    onKey(event) {
      if (!this.box || event.ctrlKey || event.metaKey || event.altKey) return false;
      const onControl = !!event.target && !!event.target.closest && !!event.target.closest('button, input, select, textarea, a[href], summary, [role="button"]');   // (Space and Enter press the control that has the focus; only A answers then)
      if (((event.key === ' ' || event.key === 'Enter') && !onControl) || event.key === 'a' || event.key === 'A') { event.preventDefault(); this.ackUrgent(); return true; }
      return false;
    },
    refresh() {
      const box = this.box;
      if (!box) return;
      const data = this.data, nowMs = Date.now();
      this.put('clock', this.clockText(nowMs), text => { box.querySelector('.op-clock').textContent = text; });
      const lost = !data ? false : (!peerWindow() || performance.now() - this.receivedAt > this.STALE_MS);
      this.put('lost', lost, value => { box.querySelector('.op-flag-lost').hidden = !value; box.classList.toggle('is-stale', value); });
      if (!data) {
        this.put('none', 'waiting', () => { box.querySelector('.op-quiet').textContent = ui(peerWindow() ? 'operator.waiting' : 'operator.noPresenter'); box.querySelector('.op-quiet').hidden = false; });
        return;
      }
      this.put('slide', data.slide.number + '/' + data.slide.total + '|' + data.slide.title, () => { box.querySelector('.op-slide').textContent = ui('operator.slideOf', { number: data.slide.number, total: data.slide.total }) + ' · ' + data.slide.title; });
      const active = data.cues.filter(cue => cue.state === 'go' || cue.state === 'standby').sort((a, b) => (a.state === 'go' ? 0 : 1) - (b.state === 'go' ? 0 : 1));
      const upcoming = data.cues.filter(cue => cue.state === 'wait').slice(0, 8);
      const signature = JSON.stringify([active.map(cue => [cue.id, cue.state, cue.ackStandby, cue.ackGo]), upcoming.map(cue => cue.id), data.cues.length]);
      this.put('cues', signature, () => {
        const cards = box.querySelector('.op-cards');
        cards.replaceChildren(...active.map(cue => this.card(cue)));
        const quiet = box.querySelector('.op-quiet');
        quiet.hidden = active.length > 0;
        quiet.textContent = ui(data.cues.length ? 'operator.nothingNow' : 'operator.noCues');
        const list = box.querySelector('.op-upcoming');
        list.replaceChildren(...upcoming.map(cue => {
          const item = document.createElement('li');
          item.innerHTML = '<b></b> <span></span><small></small>';
          item.querySelector('b').textContent = cue.kind;
          item.querySelector('span').textContent = cue.text;
          item.querySelector('small').textContent = cue.slide + ' · ' + cue.when;
          return item;
        }));
        box.querySelector('.op-quiet-next').hidden = upcoming.length > 0 || !data.cues.length;
      });
      const lines = data.log;
      this.put('log', lines.length + ':' + (lines.length ? lines[lines.length - 1].n : 0), () => {
        const list = box.querySelector('.op-log-list');
        const names = { standby: 'operator.eventStandby', go: 'operator.eventGo', 'ack-standby': 'operator.eventReady', 'ack-go': 'operator.eventDone', missed: 'operator.eventMissed' };
        list.replaceChildren(...lines.slice().reverse().map(line => {
          const item = document.createElement('li');
          item.dataset.event = line.event;
          item.innerHTML = '<time></time><i></i><b></b><span></span>';
          item.querySelector('time').textContent = this.clockText(line.at);
          item.querySelector('i').textContent = ui(names[line.event] || 'operator.eventGo');
          item.querySelector('b').textContent = line.kind;
          item.querySelector('span').textContent = line.text;
          return item;
        }));
        box.querySelector('.op-log-empty').hidden = lines.length > 0;
        const newest = lines.length ? lines[lines.length - 1] : null;
        if (!this.primed) { this.primed = true; this.heard = newest ? newest.n : 0; }   // (what was there when the window opened makes no sound)
        else if (newest && newest.n > this.heard) {   // (a new stand by or go: a sound when Beep is ticked)
          if (this.settings.beep && (newest.event === 'standby' || newest.event === 'go')) { this.tone(newest.event === 'go' ? 880 : 520, .22); if (newest.event === 'go') setTimeout(() => this.tone(880, .22), 300); }
          this.heard = newest.n;
        }
      });
    },
    /** One card of the Now list: the big word, the cue, where it is, and the button. */
    card(cue) {
      const go = cue.state === 'go', ack = go ? cue.ackGo : cue.ackStandby;
      const item = document.createElement('li');
      item.className = 'op-card';
      item.dataset.state = cue.state;
      item.dataset.acked = ack ? 'true' : 'false';
      item.dataset.id = cue.id;
      item.innerHTML = '<div class="op-word"></div><div class="op-cue"><b></b> <span></span></div><div class="op-place"></div><div class="op-answer"></div>';
      item.querySelector('.op-word').textContent = ui(go ? 'operator.go' : 'operator.standBy');
      item.querySelector('.op-cue b').textContent = cue.kind;
      item.querySelector('.op-cue span').textContent = cue.text;
      item.querySelector('.op-place').textContent = cue.slide + ' · ' + cue.when;
      const answer = item.querySelector('.op-answer');
      if (go && cue.ackStandby) { const note = document.createElement('small'); note.textContent = ui('operator.readyAt', { time: this.clockText(cue.ackStandby) }); answer.appendChild(note); }
      if (ack) { const done = document.createElement('span'); done.className = 'op-acked'; done.textContent = ui(go ? 'operator.doneAt' : 'operator.readyAt', { time: this.clockText(ack) }); answer.appendChild(done); }
      else {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'op-ack';
        button.dataset.id = cue.id;
        button.dataset.phase = go ? 'go' : 'standby';
        button.textContent = ui(go ? 'operator.done' : 'operator.ready');
        answer.appendChild(button);
      }
      return item;
    },
  };

  /* ---- The broadcast overlay (round 34B; js 12c broadcastOverlay) ----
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
    saveOptions() { storage.write(this.OPTIONS_KEY, this.options); },
    windows() { return extraWindows.alive().filter(item => item.view === 'overlay'); },
    /** The lines of a lower third for slide `index`: the speaker with the role and the chapter's label, or the chapter alone; `custom` ("Name / Role") from a cue replaces the speaker's lines. */
    linesFor(index, custom) {
      const name = speakers.of(index), chapter = titleOf(scenes[index]);
      let first = name || chapter, second = name ? productionCues.roleOf(name) : '';
      if (custom) { const parts = custom.split(/\s+\/\s+/); first = parts[0]; second = parts.slice(1).join(' / '); }
      return { name: first, role: second, chapter: name || custom ? chapter : '', seconds: this.options.seconds };
    },
    send(payload) { this.windows().forEach(item => postToWindow(item.win, 'overlay', payload)); },
    show(lines) { this.loadOptions(); this.send(Object.assign({ cmd: 'show' }, lines)); },
    hide() { this.send({ cmd: 'hide' }); },
    /** The presenter's button: shows the lower third of the slide now, or hides it. */
    toggle() {
      this.loadOptions();
      if (this.shown) this.hide(); else this.show(this.linesFor(state.currentIndex, ''));
    },
    /** Presenting window: after a slide changed (presenterView.update): a lower third at a chapter's first slide, or at every slide, as chosen. */
    check() {
      if (sync.isAudience) return;
      const index = state.currentIndex, before = this.lastIndex;
      if (index === before) return;
      this.lastIndex = index;
      this.loadOptions();
      const cued = this.cueFor === index;   // (a production cue of this slide just showed its own lines: the automatic ones would replace them)
      this.cueFor = -1;
      if (cued || before < 0 || this.options.auto === 'off' || isBackupSlide(index) || !this.windows().length || talkPosition(index) <= talkPosition(before)) return;
      if (this.options.auto === 'chapter') {   // (a chapter starts where the title or the speaker changes)
        const previous = previousSlideIndex(index);
        if (previous >= 0 && titleOf(scenes[previous]) === titleOf(scenes[index]) && speakers.of(previous) === speakers.of(index)) return;
      }
      this.show(this.linesFor(index, ''));
    },
    /** A production cue of kind Lower third went: its text ("Name / Role") or the chapter's speaker. */
    fromCue(item) { if (this.windows().length) { this.cueFor = item.index; this.show(this.linesFor(item.index, item.cue.text)); } },
    /** The overlay window's answer: whether a lower third is up (the button follows). */
    onAck(payload) {
      this.shown = !!payload.shown;
      this.renderRow();
    },
    sendConfig(item) { postToWindow(item.win, 'overlay', { cmd: 'config', captions: this.options.captions }); },
    /** More › Broadcast overlay…: opens it, or brings the open one forward. */
    open() {
      this.loadOptions();
      const open = this.windows()[0];
      if (open) { try { open.win.focus(); } catch (e) { /* not allowed */ } return; }
      extraWindows.open('overlay', '');
    },
    /** The row under the tools (Show or Hide, when to show, for how long, captions, Close) and the mark on the More item. */
    renderRow() {
      const panel = presenter.panel;
      if (!panel) return;
      const open = this.windows().length > 0;
      const row = panel.querySelector('.presenter-overlay-row'), button = panel.querySelector('.presenter-overlay');
      if (!row || !button) return;
      row.hidden = !open;
      if (button.classList.contains('is-on') !== open) { button.classList.toggle('is-on', open); presenterMore.markBusy(); }
      if (!open) { this.shown = false; return; }
      const label = ui(this.shown ? 'overlay.hide' : 'overlay.show'), show = panel.querySelector('.presenter-overlay-show');
      if (show.textContent !== label) show.textContent = label;
    },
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
        '<div class="ov-help" hidden data-ui="overlay.help"></div>';
      deck.appendChild(box);
      applyInterfaceTexts(box);
      this.third = box.querySelector('.ov-third');
      this.applyLook();
    },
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
      if (payload.cmd === 'config') { this.wantCaptions = !!payload.captions; if (!this.wantCaptions) this.caption(''); this.applyLook(); }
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
    hideThird() {
      clearTimeout(this.hideTimer);
      if (!this.visible) { setTimeout(() => sendToPeer('overlay-ack', { shown: false }), 0); return; }   // (nothing was up: the presenter's button still hears so, e.g. after this window was reloaded)
      this.third.classList.remove('is-in');
      this.visible = false;
      setTimeout(() => sendToPeer('overlay-ack', { shown: false }), 0);
    },
    /** A line of live captions (an empty text clears it); it goes by itself after a silence. */
    caption(text) {
      if (!this.box) return;
      const bar = this.box.querySelector('.ov-caption');
      bar.textContent = this.wantCaptions ? String(text || '') : '';
      bar.hidden = !bar.textContent;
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
/* PRESENTER-ONLY-END */
