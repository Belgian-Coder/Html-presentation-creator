//@ Section 12c: extraWindows (open, follow and answer the extra windows) and splitHost.
//@ uses: obsMarkers, deckLanguages, sync, SYNC_ORIGIN, audienceHold, hasOwn, WINDOW_KINDS, isOwnAudienceWindow, postToWindow, state, isBlank, sendSnapshot, CONFIG, ui (from 04b-languages, 05-sync, 02-state, 09-controls-bar, 01-config, 04-texts)
//@ where: presenter-only
  /* ===========================================================================
     12c. EXTRA WINDOWS: SECOND LANGUAGE, SIDE BY SIDE, CONFIDENCE MONITOR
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
    /** The open window a message came from, or null. */
    find(source) { return this.list.find(item => item.win === source) || null; },
    /** The open windows of one kind. */
    of(view) { return this.alive().filter(item => item.view === view); },
    /** The name of a language of the deck ('' is the original). */
    languageName(code) {
      if (!code || code === deckLanguages.originalCode) return deckLanguages.originalName();
      const entry = deckLanguages.list().find(language => language.code === code);
      return entry ? entry.name : code;
    },

    /** True when a message stays here: the window has not answered the last questions (it may show another page now; its next answer brings it up to date),
        its kind does not take it, or the audience is on hold (the reading view and the stream overlay keep what they show, until the release). */
    keepsBack(item, type) {
      if (type === 'ping') return false;
      if ((item.unanswered || 0) > 5) return true;
      if (type === 'demo-frame') return !(this.isAudienceOutput(item) || item.view === 'obs');   // (only windows that show the slides draw it)
      if (type === 'confidence') return !(WINDOW_KINDS[item.view].receive || {}).confidence;
      return audienceHold.on && (item.view === 'reading' || item.view === 'overlay') && type !== 'hold' && type !== 'overlay';
    },
    /** The snapshot for one extra window, unless it is kept back. */
    snapshotTo(item) { if (!this.keepsBack(item, 'snapshot')) sendSnapshot(item.win); },
    /** Presenter window: a copy of the presenter's message for every extra window (not the Tech check, not the move to the projector). */
    send(message) {
      if (!this.list.length || message.type === 'techcheck' || message.type === 'move') return;
      const done = new Set();   // (one copy for each window, even when the list holds a window twice)
      const plain = message.type === 'confidence' ? Object.assign({}, message, { payload: Object.assign({}, message.payload, { message: '' }) }) : message;   // (the note to the speaker is for the confidence monitor only)
      this.alive().forEach(item => { if (done.has(item.win) || this.keepsBack(item, message.type)) return; done.add(item.win); try { item.win.postMessage(item.view === 'confidence' ? message : plain, SYNC_ORIGIN); } catch (e) { /* window just closed */ } });
    },
    /** A message from an extra window (presenter side) or from the translation inside this side-by-side window: true when it was taken. */
    onMessage(event, message) {
      if (sync.view === 'split') return splitHost.fromFrame(event, message);
      if (sync.isAudience) return false;
      const payload = message.payload || {};
      if (!payload.view) return false;   // the audience window: the usual way
      if (typeof payload.view !== 'string' || !hasOwn(WINDOW_KINDS, payload.view)) return true;   // (no window of this presentation)
      let item = this.find(event.source);
      if (item) { const wasGone = item.unanswered > 5; item.unanswered = 0; if (wasGone && message.type !== 'hello') this.greet(item); }
      const replies = item && WINDOW_KINDS[item.view].reply, reply = replies && hasOwn(replies, message.type) && replies[message.type];
      if (reply) reply(item, payload);   // (what the window's kind does with its reply: the teleprompter paused or resumed, the operator answered a stand by or a go, a lower third came up or went)
      if (item && message.type === 'pong') this.onAnswer(item, payload);   // (an answer to "are you there?" is the window's acknowledgement)
      if (item && message.type !== 'hello') {   // (a hidden presenter window is slowed to one timer tick a minute, but its messages are not: every sign of life from the monitor gets the state at once)
        if (message.type === 'presence') item.answeredAt = performance.now();
        this.answerState(item);
      }
      if (!item && (message.type === 'hello' || message.type === 'presence') && isOwnAudienceWindow(event.source)) {   // (a window this page opened before it was reloaded)
        item = { win: event.source, view: payload.view, code: payload.code || '', layout: payload.view, openedAt: performance.now(), answeredAt: performance.now(), out: 0 };
        this.list.push(item);
        this.startTimer();
        this.renderRow();
        adoptAudienceHold(payload);
        this.greet(item);
      } else if (item && message.type === 'hello') {
        item.answeredAt = performance.now();   // (a window that says hello is there)
        if (!item.code && payload.code) item.code = payload.code;   // (an entry found again by its hello gets its real name)
        this.greet(item);
      }
      return true;   // (the answers to a ping and the presence of a known window need nothing)
    },
    /** Presenter window: a window whose kind keeps a state (the confidence monitor, the operator window) gets it now (at most about once a second per window), from the message handler, not a timer. */
    answerState(item) {
      const now = performance.now();
      if (!WINDOW_KINDS[item.view].state || now - (item.stateAt || 0) < 700) return;
      item.stateAt = now;
      WINDOW_KINDS[item.view].state(item);
    },
    /** Presenter window: asks every extra window "are you there?" (each answer carries the number back, and where the window is). */
    pingAll() {
      this.alive().forEach(item => { item.unanswered = (item.unanswered || 0) + 1; postToWindow(item.win, 'ping', { seq: ++this.seq }); });
    },
    /** An extra window answered: a missed hold or release is sent again at once; another slide, click or black screen than here (or in its
        translation) for a few answers in a row, or still waiting for its snapshot: the snapshot again; its state is kept for the checks. */
    onAnswer(item, payload) {
      item.answeredAt = performance.now();
      item.answer = payload;
      if (payload.prompter) item.prompterPaused = !!payload.prompter.paused;   // (the teleprompter's own state)
      item.seq = payload.seq;
      const wrongHold = answer => WINDOW_KINDS[item.view].audience && !!answer && typeof answer.held === 'boolean' && answer.held !== audienceHold.on;
      const same = answer => !answer || (!wrongHold(answer) && (answer.held === true || (answer.slideIndex === state.currentIndex && (typeof answer.step !== 'number' || answer.step === state.step) &&
        (typeof answer.blank !== 'boolean' || answer.blank === isBlank()) && !answer.waiting)));   // (a held window waits on its slide on purpose)
      const fine = this.keepsBack(item, 'snapshot') || (same(payload) && (!payload.frame || same(payload.frame)));
      item.out = fine ? 0 : (item.out || 0) + 1;
      if (payload.waiting) this.snapshotTo(item);
      else if (wrongHold(payload) || wrongHold(payload.frame)) { if (audienceHold.on) postToWindow(item.win, 'hold', audienceHold.payload()); else this.snapshotTo(item); }
      else if (item.out && item.out % CONFIG.checks.outOfSyncAfterAnswers === 0) this.snapshotTo(item);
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
      if (!this.isAudienceOutput(item)) return ui(WINDOW_KINDS[item.view].title);
      if (item.view === 'split') return ui('second.listSplit', { original: this.languageName(deckLanguages.code || deckLanguages.originalCode), language: this.languageName(item.code) });
      return ui('second.listOnly', { language: item.code ? this.languageName(item.code) : ui('second.windowTitle') });
    },
    /** True for a window the audience sees (not the confidence monitor, the teleprompter, the reading view, the operator window or the overlay). */
    isAudienceOutput(item) { return WINDOW_KINDS[item.view].audience && !WINDOW_KINDS[item.view].capture; },
    /** The extra windows that do not answer or are on another slide, for the check row: [{ item, status }]; audienceOnly leaves out the confidence monitor and the teleprompter. */
    trouble(audienceOnly) {
      return this.alive().filter(item => !audienceOnly || this.isAudienceOutput(item)).map(item => ({ item, status: this.status(item) })).filter(entry => entry.status === 'lost' || entry.status === 'out');
    },
    /** Presenter window: every extra window gets the snapshot again (Resync in the check row). */
    resyncAll() {
      this.alive().forEach(item => { item.out = 0; this.snapshotTo(item); if (WINDOW_KINDS[item.view].state) WINDOW_KINDS[item.view].state(item); });
    },
    /** A window said hello: it goes to the slide and click the talk is at, and gets what its kind needs (its state, its set-up). */
    greet(item) {
      this.snapshotTo(item);
      if (WINDOW_KINDS[item.view].state) WINDOW_KINDS[item.view].state(item);
      if (WINDOW_KINDS[item.view].greet) WINDOW_KINDS[item.view].greet(item);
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
      operatorDesk.check();   // (the cues are worked out again and the operator window hears every second)
      operatorDesk.broadcast();
    },
    /** Every second while a window is open: pings them, sends the state and draws the rows again; stops when none is left. */
    startTimer() {
      if (this.timer) return;
      this.timer = setInterval(() => {
        if ((liveCamera.inObs || obsMarkers.listening) && !this.of('obs').length) {
          liveCamera.inObs = false;
          obsMarkers.stop();   // (a suspended audio context gets no callbacks to notice the window closing)
        }
        if (!this.alive().length) { clearInterval(this.timer); this.timer = 0; this.renderRow(); return; }
        this.pingAll();
        this.sendState();
        this.renderRow();
      }, 1000);
    },

    /** Presenter window: opens a window of kind `view` (a row of WINDOW_KINDS) and remembers it; `again`: the caller's whole open path, which the blocked message's Open again runs. */
    open(view, code, again) {
      if (!/^(https?|file):$/.test(location.protocol)) { showToast(ui('toast.presenterNeedsFile')); return null; }
      const url = new URL(audienceUrl());
      const mine = deckLanguages.code || deckLanguages.originalCode;
      url.searchParams.set('view', view);
      if (audienceHold.on) url.hash = '';   // (on hold the new window is not told the private slide, not even in its address)
      url.searchParams.set('lang', mine);
      if (WINDOW_KINDS[view].code) url.searchParams.set(WINDOW_KINDS[view].code, code);   // (the second window's language, the side-by-side window's pair)
      const single = WINDOW_KINDS[view].single;
      const win = window.open(url.href, 'presentation-' + view + (single ? '' : '-' + code), single ? screenPlacement.features(view) : 'popup,width=1280,height=720');   // (on the screen chosen for it before, section 12c screenPlacement)
      if (!win) { showToast(ui('toast.windowBlocked', { name: ui(WINDOW_KINDS[view].title || 'second.windowTitle') }), null, { label: ui('toast.openAgain'), run: again || (() => this.open(view, code)) }); return null; }   // (round 255: the window's own name, and Open again: the click after allowing pop-ups opens it, with what the caller does after)
      this.list = this.list.filter(old => old.win !== win && !(old.view === view && old.code === (single ? '' : code)));   // (the same name, or the same window, is one entry)
      const item = { win, view, code: single ? '' : code, layout: view, openedAt: performance.now(), answeredAt: 0, out: 0 };
      this.list.push(item);
      this.startTimer();
      this.renderRow();
      return item;
    },
    /** More › Confidence monitor…, Teleprompter…, Reading view…, Operator window…, Broadcast overlay…: opens the window of a single kind, or brings the open one forward. */
    openSingle(view, again) {
      const open = this.of(view)[0];
      if (open) { try { open.win.focus(); } catch (e) { /* not allowed */ } return open; }
      return this.open(view, '', again || (() => this.openSingle(view)));
    },
    /** Presenter window: tells the teleprompter to pause or resume (a toggle in its window; its answer says what it did). */
    pausePrompter() {
      const item = this.of('prompter')[0];
      if (!item) return;
      postToWindow(item.win, 'prompter', { command: 'toggle' });   // (the window answers with its real state, 'prompter-ack'; the label changes then)
    },
    /** Presenter window: the teleprompter row (its pause button). */
    renderPrompterRow() {
      const panel = presenter.panel;
      if (!panel) return;
      const item = this.of('prompter')[0];
      const row = panel.querySelector('.presenter-prompter-row');
      if (!row) return;
      row.hidden = !item;
      if (!item) return;
      const label = ui(item.prompterPaused ? 'prompter.resumeButton' : 'prompter.pauseButton');
      const pause = panel.querySelector('.presenter-prompter-pause');
      if (pause.textContent !== label) pause.textContent = label;
    },
    /** Closes one extra window and forgets it. */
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
        this.of('confidence').forEach(item => this.closeWindow(item));
      });
      panel.querySelector('.presenter-prompter-pause').addEventListener('click', event => { event.currentTarget.blur(); this.pausePrompter(); });   // the teleprompter's row
      panel.querySelector('.presenter-prompter-close').addEventListener('click', event => {
        event.currentTarget.blur();
        this.of('prompter').forEach(item => this.closeWindow(item));
      });
      this.rowKey = '';
      this.renderRow();
    },
    /** Draws the presenter view's rows for the extra windows again. */
    renderRow() {
      const panel = presenter.panel;
      if (!panel) return;
      connectHub.render();   // (the open marks of the Connect window, section 12e)
      this.renderPrompterRow();
      broadcastOverlay.renderRow();
      const confidence = this.of('confidence').length > 0, second = this.alive().some(item => this.isAudienceOutput(item));
      const reading = this.of('reading').length > 0;
      const key = (confidence ? 'c' : '') + (second ? 's' : '') + (reading ? 'r' : '') + this.alive().filter(item => this.isAudienceOutput(item)).map(item => this.status(item)).join();   // (the open windows' list says which one does not respond or is elsewhere)
      if (key === this.rowKey) return;
      this.rowKey = key;
      panel.querySelector('.presenter-confidence-row').hidden = !confidence;
      if (this.dialog && !this.dialog.hidden) this.renderDialog();
    },

    /** More › Second audience window...: the dialog. */
    openDialog() {
      if (!this.dialog) this.buildDialog();
      this.renderDialog();
      modalWindow.show(this.dialog, this.dialog.querySelector('.second-card'));
    },
    /** Closes the second-window dialog. */
    closeDialog() {
      if (this.dialog && !this.dialog.hidden) modalWindow.hide(this.dialog);
    },
    /** Builds the second-window dialog: language, kind and Open. */
    buildDialog() {
      const element = this.dialog = document.createElement('div');
      element.className = 'second-window';
      element.hidden = true;
      element.setAttribute('aria-labelledby', 'secondWindowTitle');
      modalWindow.wire(element, () => this.closeDialog());   // (the keys belong to the dialog while it is open; the slides stay where they are)
      element.innerHTML =
        '<div class="second-card" tabindex="-1">' +
          '<div class="second-bar"><h2 id="secondWindowTitle" data-ui="second.title"></h2><button type="button" class="second-close close-x" data-ui-title="dialog.close" data-ui-aria-label="dialog.close"></button></div>' +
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
      const openChosen = () => {   // (Open again after a blocked pop-up runs all of it: the message and the list too)
        const code = element.querySelector('.second-language').value;
        const item = this.open(this.chosenLayout === 'split' ? 'split' : 'second', code, openChosen);
        if (item) showToast(ui('second.opened', { language: this.languageName(code) }));
        this.renderDialog();
      };
      element.querySelector('.second-open').addEventListener('click', openChosen);
      element.addEventListener('click', event => { if (event.target === element) this.closeDialog(); });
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
      const had = Array.from(listing.querySelectorAll('button')).find(button => button === document.activeElement);   // (the list is drawn again: the keyboard stays on its window's button)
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
        close.extraWindow = item;
        row.append(text, close);
        return row;
      }));
      if (had) (Array.from(listing.querySelectorAll('button')).find(button => button.extraWindow === had.extraWindow) || element.querySelector('.second-card')).focus({ preventScroll: true });   // (that window is gone: never another one's Close, a second Enter would close it)
    },

    /** Start-up of an extra window (this page was opened with ?view=): its look and its parts. */
    setUp() {
      deck.classList.add('is-extra', 'is-extra-' + sync.view);
      root.classList.add('is-view-' + sync.view);   // (the page itself knows which window it is: the operator and reading windows scale their rem with the screen)
      if (!sync.kind.audience) { stage.inert = true; stage.setAttribute('aria-hidden', 'true'); stage.removeAttribute('role'); }   // (a window that does not show the slides: the hidden stage is neither read nor the main landmark)
      if (sync.kind.title) document.title = DEFAULT_TITLE + ' · ' + ui(sync.kind.title);
      if (sync.kind.setUp) sync.kind.setUp();   // (the reading view sets itself up, section 16c)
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
      moveStage(first);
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
    /** A label over one side of the side-by-side window. */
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
      if (message.type === 'hello' || message.type === 'presence') { sendToPeer(message.type); this.shareScale(); }   // (a sign of life is no hello: that would start the slide again)   // (a translation that just loaded gets the scale)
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

