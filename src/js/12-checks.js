//@ Section 12: the row of checks at the bottom of the presenter view, tech check.
//@ uses: closeSoloHint, storage, peerWindow, CONFIG, sendToPeer, audienceHold, state, isBlank, sendSnapshot, currentScene, showPresenterView, sync, audioContextClass, liveCaptions, captionTranslation, microphone, isOffline, screenPlacement, openWithTexts, markInterface (from 05-sync, 01-config, 10b-presenter-preview, 12b-hold-log, 02-state, 09-controls-bar, 03-helpers, 16-live-captions, 16-caption-translation, 16-microphone, 12c-screens, 09-controls-modal, 03c-interface)
//@ where: presenter-only
  /* ===========================================================================
     12. CHECKS (bottom of the presenter view)
     A row of small checks: is the audience window there and on the right
     slide, is it full screen, is the projector connected, does the screen
     stay awake, the battery, the fonts, script errors. Only what needs a look
     shows: amber worth a look, rose a problem (what is fine stays quiet).
     The checks only inform: they never stop or block anything. Hover over a
     check for advice.
     =========================================================================== */

  /* ---- Audience window: the presenter asks "are you there?" every second ----
     The audience window answers with its slide (message "pong", section 5). No answer for
     a few seconds means it froze or was closed; answers from another slide mean it is out
     of step. Reconnect (or P) opens it again or brings it back to this slide. */
  const audienceConnection = {
    openedAt: 0,         // when the window was opened (or first asked), performance.now()
    lastAnswerAt: 0,     // when it last answered
    lastPingAt: 0,
    answer: null,        // its last answer: { slideIndex, step, isFullscreen }
    otherSlideCount: 0,  // answers in a row from another slide than this window's

    /** The audience window was just opened: nothing heard from it yet. */
    onOpened() {
      this.openedAt = performance.now();
      this.lastAnswerAt = 0;
      this.answer = null;
      this.otherSlideCount = 0;
    },
    /** The audience window said hello: it is alive and on its first slide. */
    onHello() {
      this.lastAnswerAt = performance.now();
      this.otherSlideCount = 0;
      closeSoloHint();   // (the hint "no audience window opened" is out of date now)
      screenPlacement.onAudienceHello();   // (its screen, or its size as the window for screen sharing: section 12c)
    },
    /** Called every presenter refresh; asks at most once per CONFIG.checks.pingEveryMs. */
    ping() {
      const now = performance.now();
      if (!peerWindow() || now - this.lastPingAt < CONFIG.checks.pingEveryMs) return;
      if (!this.openedAt) this.openedAt = now;   // a window that was already open before this view
      this.lastPingAt = now;
      sendToPeer('ping');
    },
    /** The audience window answered: keeps its state for the checks and the hold screen. */
    onAnswer(payload) {
      this.lastAnswerAt = performance.now();
      this.answer = payload;
      audienceHold.onAnswer(payload);
      // the same slide, click and black screen as here (an older audience window sends no click or black screen)
      const same = payload.held === true || (payload.slideIndex === state.currentIndex && (typeof payload.step !== 'number' || payload.step === state.step) &&
        (typeof payload.blank !== 'boolean' || payload.blank === isBlank()) && !payload.waiting);   // (a held audience window waits on its slide on purpose)
      this.otherSlideCount = same ? 0 : this.otherSlideCount + 1;
      // out of step for a few answers in a row (a message lost, a slow reload): put right at once, this slide not restarted
      if (this.otherSlideCount && this.otherSlideCount % CONFIG.checks.outOfSyncAfterAnswers === 0) this.resync(payload);
    },
    /** Brings the audience window back in step: still waiting for its snapshot (its hello was lost): the snapshot;
        another slide or click: that slide and click, quietly; another black screen: this one. */
    resync(payload) {
      if (payload.waiting) { sendSnapshot(); return; }
      if (payload.slideIndex !== state.currentIndex) resyncAudienceWindow();
      else if (typeof payload.step === 'number' && payload.step !== state.step) sendToPeer('step', { slideName: currentScene().dataset.name, step: state.step, quiet: true });
      if (typeof payload.blank === 'boolean' && payload.blank !== isBlank()) sendToPeer('blank', { on: isBlank(), white: isWhite() });
    },
    /** 'closed', 'connecting', 'not-responding', 'other-slide' or 'connected'. */
    status() {
      if (!peerWindow()) return 'closed';
      const now = performance.now();
      if (!this.lastAnswerAt) return now - this.openedAt < CONFIG.presenter.connectTimeoutMs ? 'connecting' : 'not-responding';
      if (now - this.lastAnswerAt > CONFIG.checks.notRespondingAfterMs) return 'not-responding';
      if (this.otherSlideCount >= CONFIG.checks.outOfSyncAfterAnswers) return 'other-slide';
      return 'connected';
    },
  };

  /** Loads the audience window again (it froze, or shows another page). It says hello when it is back. */
  function reloadAudienceWindow() {
    const audience = peerWindow();
    if (!audience) { showPresenterView(true); return; }
    sync.helloReceived = false;
    audienceConnection.onOpened();
    try {
      audience.location.href = audienceUrl();
    } catch (e) {   // not allowed: close it and open a new one
      try { audience.close(); } catch (closeError) { /* already gone */ }
      sync.audienceWindow = null;
      showPresenterView(true);
    }
  }

  /** Brings the audience window to this window's slide and step, without restarting this window's slide. */
  function resyncAudienceWindow() {
    sendSnapshot();   // (the one message that says where the talk is: slide, click, videos, timers)
  }

  /* ---- The check row ---- */
  const checkRow = {
    battery: null,          // the browser's battery object, where the browser has one
    lastHtml: '',

    /** Wires the checks row of the presenter view (a press on a warning fixes it). */
    setUp(panel) {
      this.lastHtml = '';
      const row = panel.querySelector('.presenter-checks');
      row.addEventListener('click', event => {
        const one = event.target.closest('button[data-action="one-screen-ok"]');
        if (one) { one.blur(); storage.write(CONFIG.storageKeys.oneScreenOk, true); this.lastHtml = ''; this.render(panel); return; }   // (I use one screen: the warning stays away in this browser)
        const extra = event.target.closest('button[data-action="extra-resync"]');
        if (extra) { extra.blur(); extraWindows.resyncAll(); return; }
        const button = event.target.closest('button[data-action="reconnect"]');
        if (!button) return;
        button.blur();
        audienceConnection.otherSlideCount = 0;
        const status = audienceConnection.status();
        if (status === 'not-responding') reloadAudienceWindow();
        else if (status === 'other-slide') resyncAudienceWindow();
        else showPresenterView(true);   // opens the audience window again (asked for by name: also on a short screen, round 241)
      });
      if (navigator.getBattery && !this.battery) {
        navigator.getBattery().then(battery => { this.battery = battery; }).catch(() => {});
      }
    },

    /** The checks as { level: 'ok' | 'warn' | 'bad', text, tip, action? }. */
    items() {
      const items = [];
      const connection = audienceConnection.status();
      const audienceItems = {
        closed: { level: 'bad', text: ui('checks.audienceClosed'), tip: ui('checks.audienceClosedTip'), action: ui('checks.open') },
        connecting: { level: 'warn', text: ui('checks.audienceConnecting'), tip: ui('checks.audienceConnectingTip') },
        'not-responding': { level: 'bad', text: ui('checks.audienceNotResponding'), tip: ui('checks.audienceNotRespondingTip'), action: ui('checks.reconnect') },
        'other-slide': { level: 'bad', text: ui('checks.audienceOtherSlide'), tip: ui('checks.audienceOtherSlideTip'), action: ui('checks.resync') },
        connected: { level: 'ok', text: ui('checks.audienceConnected'), tip: ui('checks.audienceConnectedTip') },
      };
      const soloNoWindow = soloScreen() && connection === 'closed' && !audienceConnection.openedAt;   // (one screen, no audience window ever opened: nothing to check)
      if (!soloNoWindow) items.push(audienceItems[connection]);
      extraWindows.trouble().forEach(({ item, status }) => {   // (a second language window, a side-by-side window or the confidence monitor that does not answer or shows another slide)
        const name = extraWindows.describe(item);
        items.push({ level: 'bad', text: ui(status === 'lost' ? 'checks.extraLost' : 'checks.extraOut', { name }), tip: ui(status === 'lost' ? 'checks.extraLostTip' : 'checks.extraOutTip', { name }), action: ui('checks.resync'), act: 'extra-resync' });
      });
      const fullscreen = !!(audienceConnection.answer && audienceConnection.answer.isFullscreen);
      if (connection === 'connected' && screenPlacement.dragHint && !fullscreen) items.push({ level: 'warn', text: ui('screens.hint'), tip: ui('checks.audienceNotFullscreenTip') });   // (where the browser cannot move windows: the tip stays here until the audience is full screen)
      else if (connection === 'connected' && audienceConnection.answer) {
        items.push(fullscreen
          ? { level: 'ok', text: ui('checks.audienceFullscreen'), tip: ui('checks.audienceFullscreenTip') }
          : { level: 'warn', text: ui('checks.audienceNotFullscreen'), tip: ui('checks.audienceNotFullscreenTip') });
      }
      if (typeof window.screen.isExtended === 'boolean' && !soloNoWindow) {   // Chrome and Edge know whether a second screen is connected
        const screens = window.screen.isExtended
          ? { level: 'ok', text: ui('checks.twoScreens'), tip: ui('checks.twoScreensTip') }
          : storage.read(CONFIG.storageKeys.oneScreenOk) === true ? null : { level: 'warn', text: ui('checks.oneScreen'), tip: ui('checks.oneScreenTip'), action: ui('checks.oneScreenOk'), act: 'one-screen-ok' };   // (also when an audience window answers: a mirrored projector shows the presenter view; "I use one screen" is remembered)
        if (screens) items.push(screens);
      }
      if (navigator.wakeLock) {
        items.push(wakeLock && !wakeLock.released
          ? { level: 'ok', text: ui('checks.awake'), tip: ui('checks.awakeTip') }
          : { level: 'warn', text: ui('checks.mightSleep'), tip: ui('checks.mightSleepTip') });
      }
      if (this.battery) {
        const percent = Math.round(this.battery.level * 100);
        if (this.battery.charging) items.push({ level: 'ok', text: ui('checks.batteryCharging', { percent }), tip: ui('checks.batteryChargingTip') });
        else items.push({ level: percent < CONFIG.checks.lowBatteryPercent ? 'bad' : 'warn', text: ui('checks.battery', { percent }), tip: ui('checks.batteryTip') });
      }
      const fontFaces = document.fonts ? Array.from(document.fonts).filter(face => !/KeyArrows/.test(face.family)) : [];   // (KeyArrows only borrows the arrows of a system font: where none of them is installed it says nothing)
      if (fontFaces.some(face => face.status === 'error')) items.push({ level: 'bad', text: ui('checks.fontsMissing'), tip: ui('checks.fontsMissingTip') });
      else if (document.fonts && document.fonts.status === 'loading') items.push({ level: 'warn', text: ui('checks.fontsLoading'), tip: ui('checks.fontsLoadingTip') });   // (fonts that are fine say nothing)
      if (motion.reduced) items.push({ level: 'warn', text: ui('checks.animationsOff'), tip: ui('checks.animationsOffTip') });
      if (scriptErrors.count) {
        items.push({ level: 'bad', text: ui('checks.scriptErrors', { count: scriptErrors.count }), tip: ui('checks.scriptErrorsTip', { last: scriptErrors.last }) });
      }
      return items;
    },

    /** Draws the row with only what needs a look (amber or rose: what is fine says nothing); only touches the page when something changed (so a tooltip stays put). */
    render(panel) {
      const html = this.items().filter(item => item.level !== 'ok').map(item =>
        '<span class="check is-' + item.level + '" title="' + escapeHtml(item.tip) + '"><i aria-hidden="true"></i>' + escapeHtml(item.text) +
        (item.action ? ' <button data-action="' + (item.act || 'reconnect') + '">' + escapeHtml(item.action) + '</button>' : '') + '</span>').join('');
      if (html === this.lastHtml) return;
      this.lastHtml = html;
      markInterface(panel.querySelector('.presenter-checks')).innerHTML = html;
    },
  };
  let toneContext = null;   // the one sound context of playTone
  /** A short sine tone: it rises to `peak` in `attackSeconds` (0: at once) and fades out by `seconds`. False when this browser cannot play sound. */
  function playTone(frequency, seconds, peak, attackSeconds = 0) {
    const Context = audioContextClass();
    if (!Context) return false;
    try {
      const context = toneContext || (toneContext = new Context());
      if (context.state === 'suspended') context.resume();
      const oscillator = context.createOscillator(), gain = context.createGain(), now = context.currentTime;
      oscillator.type = 'sine';
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(attackSeconds ? 0.0001 : peak, now);
      if (attackSeconds) gain.gain.exponentialRampToValueAtTime(peak, now + attackSeconds);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start();
      oscillator.stop(now + seconds + .1);
      return true;
    } catch (error) { return false; }
  }

  /* ---- Tech check: Settings › Tech check, presenter view › More › Tech check ----
     A short run before the talk, step by step, ending in a pass / fail list that says where it failed:
       Clicker      "press your clicker now": a press of Next or Back within 15 s (the press goes no further);
       Audience     the audience window is open and answers;
       Cue          a cue goes to the audience window (it shows a short note) and comes back: the round trip in ms;
       Sound        a short tone plays (here, or in the audience window) and you say whether you heard it;
       Microphone   the microphone choice with its level meter and "Test: say something" (16-microphone), and you say whether it hears you;
       Captions     (both caption steps are left out while live captions are off) where the captions would sit on the slide on screen, and you say whether that is right;
       Offline      live captions (and their translations) work on this computer without internet; a download is offered when one is missing;
       Projector    the audience window's size: wide enough and close to 16:9 (answered with the cue's confirmation).
     A step that needs the audience window is not tested when it is not there. Nothing is saved. The messages are `techcheck`
     (presenter to audience: phase cue or tone) and `techcheck-ack` (audience to presenter: the token, the window and screen size). */
  const TECH_CHECK_ICONS = { run: 'loader', pass: 'check', fail: 'circleX', skip: 'minus' };   // the mark of each step's state
  const techCheck = {
    STEPS: ['clicker', 'audience', 'cue', 'sound', 'microphone', 'captions', 'captionsOffline', 'projector'],
    element: null,
    session: 0,           // counts the runs: a run that is no longer the latest (or a closed window) stops
    results: {},          // step -> { status: 'wait' | 'run' | 'pass' | 'fail' | 'skip', detail }
    finished: false,
    asking: null,         // the question being asked: { resolve }
    waitingKey: null,     // stops the wait for a clicker press
    pendingAck: null,     // { token, resolve } while the cue is on its way
    audienceInfo: null,   // the audience window's size and screen, from the last confirmation

    /** True while the Tech check window is shown. */
    isOpen() { return !!this.element && !this.element.hidden; },
    /** Opens the window with every step waiting. */
    open() {
      openWithTexts(this, () => {
        if (!this.element) this.build();
        this.reset();
        this.resetStartButton();
        this.draw();
        modalWindow.show(this.element, this.element.querySelector('.tech-check-start'));
      });
    },
    /** Run button back to "Run the check" and enabled (a run cut short by closing the window leaves it disabled). */
    resetStartButton() {
      const startButton = this.element.querySelector('.tech-check-start');
      startButton.disabled = false;
      startButton.textContent = ui('tech.start');
    },
    /** Closes the window and stops a run in progress. */
    close() {
      if (!this.isOpen()) return;
      this.stop();
      this.reset();
      this.resetStartButton();
      modalWindow.hide(this.element);
    },
    /** Stops whatever waits (a run, a key, a question, an answer from the audience window). */
    stop() {
      this.session++;
      if (this.waitingKey) this.waitingKey();
      if (this.asking) this.asking.resolve('stop');
      if (this.pendingAck) this.pendingAck.resolve(null);
    },
    /** Every step of the Tech check back to waiting. */
    reset() {
      this.results = {};
      this.STEPS.forEach(step => { this.results[step] = { status: 'wait', detail: '' }; });
      if (!liveCaptions.on) ['captions', 'captionsOffline'].forEach(step => { this.results[step] = { status: 'skip', detail: ui('tech.captionsOff'), early: true }; });   // (known before the run: said at once, not counted as done until the run passes it)
      this.finished = false;
      this.audienceInfo = null;
    },
    /** The window, once. */
    build() {
      const element = this.element = document.createElement('div');
      element.className = 'tech-check';
      element.hidden = true;
      element.setAttribute('aria-labelledby', 'techCheckTitle');
      modalWindow.wire(element);
      element.innerHTML =
        '<div class="tech-check-card" tabindex="-1">' +
          '<div class="tech-check-bar">' + uiIcon('check', 'tech-check-icon') + '<h2 id="techCheckTitle" data-ui="tech.title"></h2><button type="button" class="tech-check-close close-x" data-ui-title="dialog.close" data-ui-aria-label="dialog.close"></button></div>' +
          '<p class="tech-check-note" data-ui="tech.note"></p>' +
          '<div class="tech-check-progress" aria-hidden="true"><u></u></div><ol class="tech-check-list"></ol>' +
          '<div class="tech-check-ask" aria-live="polite" hidden></div>' +
          '<p class="tech-check-summary" role="status" aria-live="polite"></p>' +
          '<div class="tech-check-actions"><button type="button" class="tech-check-screens" data-ui="screens.button"></button><button type="button" class="tech-check-start" data-ui="tech.start"></button></div>' +
        '</div>';
      deck.appendChild(element);
      applyInterfaceTexts(element);
      markInterface(element);   // (the whole window is English: its rows are written at run time)
      element.querySelector('.tech-check-close').addEventListener('click', () => this.close());
      element.querySelector('.tech-check-start').addEventListener('click', () => this.start());
      element.querySelector('.tech-check-screens').addEventListener('click', () => screenPlacement.openDialog(false));   // the screens and where the windows show (section 12c)
      element.addEventListener('click', event => {
        const answer = event.target.closest('[data-answer]');
        if (answer && this.asking) this.asking.resolve(answer.dataset.answer);
        if (event.target === element) this.close();   // (a click outside the card)
      });
    },
    /** Esc closes the window; the other keys do nothing here (a press asked for is taken by its own listener first). */
    onKey(event) {
      if (event.key === 'Escape') { event.preventDefault(); this.close(); }
    },
    /** Notes the result of one step and draws the list again. */
    setResult(step, status, detail) { this.results[step] = { status, detail: detail || '' }; this.fresh = step; this.draw(); },   // (fresh: only that row's mark plays its entrance)
    /** The list of steps with their marks, and the summary once all are done. */
    draw() {
      const list = this.element.querySelector('.tech-check-list');
      list.innerHTML = this.STEPS.map(step => {
        const result = this.results[step];
        return '<li data-step="' + step + '" data-status="' + result.status + '"' + (step === this.fresh ? ' data-fresh' : '') + '><i aria-hidden="true">' + (TECH_CHECK_ICONS[result.status] ? uiIcon(TECH_CHECK_ICONS[result.status]) : '') + '</i><b>' + escapeHtml(ui('tech.step.' + step)) + '</b>' +
          '<span class="tech-check-state">' + escapeHtml(ui('tech.status.' + result.status)) + '</span>' + (result.detail ? '<small>' + escapeHtml(result.detail) + '</small>' : '') + '</li>';
      }).join('');
      const decided = this.STEPS.filter(step => !this.results[step].early && ['pass', 'fail', 'skip'].includes(this.results[step].status)).length;   // (only the steps the run has done: 0 before it starts)
      this.element.querySelector('.tech-check-progress').style.setProperty('--done', Math.round(100 * decided / this.STEPS.length) + '%');
      const failed = this.STEPS.filter(step => this.results[step].status === 'fail');
      const passed = this.STEPS.filter(step => this.results[step].status === 'pass').length;
      const summary = this.element.querySelector('.tech-check-summary');
      summary.textContent = !this.finished ? '' : ui('tech.summary', { passed, total: this.STEPS.length }) + (failed.length ? ' ' + ui('tech.failedAt', { list: failed.map(step => ui('tech.step.' + step)).join(', ') }) : ' ' + ui('tech.allGood'));
      summary.dataset.verdict = !this.finished ? '' : failed.length ? 'fail' : 'pass';
    },
    /** Shows a question with its buttons ([{ label, value }]) and an optional picture under it; the answer is the button's value ('stop' when the window closes). */
    ask(text, buttons, extra) {
      const box = this.element.querySelector('.tech-check-ask');
      box.replaceChildren();
      const line = document.createElement('p');
      line.textContent = text;
      box.appendChild(line);
      if (extra) box.appendChild(extra);
      const row = document.createElement('div');
      row.className = 'tech-check-buttons';
      buttons.filter(Boolean).forEach(button => {
        const element = document.createElement('button');
        element.type = 'button';
        element.dataset.answer = button.value;
        element.textContent = button.label;
        row.appendChild(element);
      });
      box.appendChild(row);
      box.hidden = false;
      return new Promise(resolve => { this.asking = { resolve: value => { this.asking = null; box.hidden = true; box.replaceChildren(); resolve(value); } }; });
    },
    /** The run: every step in turn. */
    async start() {
      const id = ++this.session;
      this.stop();
      this.session = id;
      this.reset();
      const startButton = this.element.querySelector('.tech-check-start');
      startButton.disabled = true;
      this.element.querySelector('.tech-check-card').focus();   // (a clicker's Space or Enter must not press a button)
      this.draw();
      for (const step of this.STEPS) {
        if (this.session !== id || !this.isOpen()) return;
        this.setResult(step, 'run', '');
        let result;
        try { result = await this[step + 'Step'](id); } catch (error) { result = { status: 'fail', detail: String(error && error.message || error) }; }
        if (this.session !== id || !this.isOpen()) return;
        this.setResult(step, result.status, result.detail);
      }
      this.finished = true;
      startButton.disabled = false;
      startButton.textContent = ui('tech.again');
      this.draw();
      const passed = this.STEPS.filter(step => this.results[step].status === 'pass').length;
      logPresenterEvent('techcheck', ui('tech.logLine', { passed, total: this.STEPS.length }));
    },

    /** Step 1: a press of Next or Back within CONFIG.techCheck.clickerWaitMs. */
    async clickerStep() {
      const asked = this.ask(ui('tech.clickerAsk'), [{ label: ui('tech.skip'), value: 'skip' }]);
      const pressed = this.waitForPress();
      const first = await Promise.race([asked, pressed]);   // (a button of the question, or a press, or the end of the wait)
      if (this.waitingKey) this.waitingKey();
      if (this.asking) this.asking.resolve('stop');
      if (first === 'skip') return { status: 'skip', detail: ui('tech.clickerSkipped') };
      if (first === 'stop') return { status: 'skip', detail: '' };
      if (!first) return { status: 'fail', detail: ui('tech.clickerNone', { seconds: CONFIG.techCheck.clickerWaitMs / 1000 }) };
      if (first.moves) return { status: 'pass', detail: ui('tech.clickerPass', { key: first.label, action: first.actions }) };
      return { status: 'fail', detail: ui('tech.clickerOther', { key: first.label, actions: first.actions || ui('tech.clickerNothing') }) };
    },
    /** Waits for one key press (taken before the show sees it): { label, actions, moves } or null after the wait; 'stop' when told to. */
    waitForPress() {
      return new Promise(resolve => {
        let done = false;
        const finish = value => {
          if (done) return;
          done = true;
          clearTimeout(timer);
          window.removeEventListener('keydown', onKey, true);
          this.waitingKey = null;
          resolve(value);
        };
        const onKey = event => {
          if (['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'Dead', 'Tab', 'Escape'].includes(event.key)) return;   // (Esc closes the window by its own key)
          event.preventDefault();
          event.stopImmediatePropagation();
          if (event.repeat) return;
          finish({ label: clicker.labelOf(clicker.nameOf(event)), actions: clicker.commandsOf(event).join(', '), moves: isKey(event, 'next') || isKey(event, 'back') });
        };
        const timer = setTimeout(() => finish(null), CONFIG.techCheck.clickerWaitMs);
        window.addEventListener('keydown', onKey, true);
        this.waitingKey = () => finish('stop');
      });
    },
    /** Step 2: the audience window is open and answers (a short wait while it is still connecting). */
    async audienceStep(id) {
      let status = audienceConnection.status();
      for (let waited = 0; status === 'connecting' && waited < CONFIG.techCheck.answerWaitMs && this.session === id; waited += 100) {
        await new Promise(done => setTimeout(done, 100));
        status = audienceConnection.status();
      }
      if (status === 'connected') return { status: 'pass', detail: ui('tech.audienceOk') };
      return { status: 'fail', detail: ui('tech.audience.' + status) };
    },
    /** Step 3: a cue to the audience window and its confirmation back (the round trip). */
    async cueStep() {
      if (this.results.audience.status !== 'pass') return { status: 'skip', detail: ui('tech.needsAudience') };
      const token = Math.random().toString(36).slice(2);
      const sentAt = performance.now();
      const answer = new Promise(resolve => {
        const timer = setTimeout(() => resolve(null), CONFIG.techCheck.answerWaitMs);
        this.pendingAck = { token, resolve: value => { clearTimeout(timer); this.pendingAck = null; resolve(value); } };
      });
      sendToPeer('techcheck', { token, phase: 'cue' });
      const info = await answer;
      if (!info) return { status: 'fail', detail: ui('tech.cueFail', { seconds: CONFIG.techCheck.answerWaitMs / 1000 }) };
      this.audienceInfo = info;
      return { status: 'pass', detail: ui('tech.cuePass', { ms: Math.max(1, Math.round(performance.now() - sentAt)) }) };
    },
    /** A confirmation came from the audience window. */
    receiveAck(payload) {
      if (this.pendingAck && payload.token === this.pendingAck.token) this.pendingAck.resolve(payload);
    },
    /** The audience window got a cue: a short note on its screen and the confirmation with its size; or it plays the tone. */
    audienceReceives(payload) {
      if (payload.phase === 'tone') { this.testTone(); return; }
      const note = document.createElement('div');
      note.className = 'tech-cue';
      note.setAttribute('role', 'status');
      note.textContent = ui('tech.cueShown');
      deck.appendChild(note);
      setTimeout(() => note.remove(), 2500);
      sendToPeer('techcheck-ack', { token: payload.token, width: window.innerWidth, height: window.innerHeight, screenWidth: window.screen.width, screenHeight: window.screen.height, fullscreen: isFullscreenWindow() });
    },
    /** A tone of 440 Hz for a second; false when this browser cannot play sound. */
    testTone() { return playTone(440, .9, .2, .05); },
    /** Step 4: a tone, and "did you hear it?" (here; or in the audience window when it is there). */
    async soundStep() {
      if (!this.testTone()) return { status: 'fail', detail: ui('tech.soundNone') };
      for (;;) {
        const answer = await this.ask(ui('tech.soundAsk'), [{ label: ui('tech.soundYes'), value: 'yes' }, { label: ui('tech.soundNo'), value: 'no' }, { label: ui('tech.soundAgain'), value: 'again' },
          this.results.audience.status === 'pass' ? { label: ui('tech.soundInAudience'), value: 'audience' } : null]);
        if (answer === 'again') { this.testTone(); continue; }
        if (answer === 'audience') { sendToPeer('techcheck', { phase: 'tone' }); continue; }
        if (answer === 'stop') return { status: 'skip', detail: '' };
        return answer === 'yes' ? { status: 'pass', detail: ui('tech.soundPass') } : { status: 'fail', detail: ui('tech.soundFail') };
      }
    },
    /** The microphone step: the choice, the level meter and the test with the captions' words; "does it hear you?". */
    async microphoneStep() {
      if (!microphone.supported()) return { status: 'skip', detail: ui('mic.unsupported') };
      const picker = microphone.picker(false);
      const answer = await this.ask(ui('tech.micAsk'), [{ label: ui('tech.micYes'), value: 'yes' }, { label: ui('tech.micNo'), value: 'no' }], picker);
      if (microphone.test && microphone.test.box === picker) microphone.stopTest();
      if (answer === 'stop') return { status: 'skip', detail: '' };
      const name = microphone.pick().device ? microphone.chosenName() : ui('mic.systemDefault');
      return answer === 'yes' ? { status: 'pass', detail: ui('tech.micPass', { name }) } : { status: 'fail', detail: ui('tech.micFail') };
    },
    /** Step 5: the slide on screen with a sample caption where captions would sit; "is that right?". */
    async captionsStep() {
      if (!liveCaptions.on) return { status: 'skip', detail: ui('tech.captionsOff') };   // (captions off: nothing to test, and no fail)
      const picture = this.captionPreview();
      const answer = await this.ask(ui('tech.captionsAsk', { where: ui('tech.where.' + picture.mode) }), [{ label: ui('tech.captionsYes'), value: 'yes' }, { label: ui('tech.captionsNo'), value: 'no' }], picture.frame);
      if (answer === 'stop') return { status: 'skip', detail: '' };
      return answer === 'yes' ? { status: 'pass', detail: ui('tech.captionsPass', { where: ui('tech.where.' + picture.mode) }) } : { status: 'fail', detail: ui('tech.captionsFail') };
    },
    /** Step 6: live captions without internet: the language spoken and the translated languages on this computer; offers the download before the talk. */
    async captionsOfflineStep(id) {
      if (!liveCaptions.on) return { status: 'skip', detail: ui('tech.captionsOff') };
      if (!liveCaptions.isSupported()) return { status: 'skip', detail: ui('tech.offlineNoSpeech') };
      await liveCaptions.checkLocal();
      await captionTranslation.check();
      const parts = () => {
        const speech = { name: liveCaptions.languageName(), state: liveCaptions.machine.local, get: () => liveCaptions.install() };
        const pairs = captionTranslation.supported() ? captionTranslation.targets().map(code => {
          const item = captionTranslation.item(code);
          return { name: ui('tech.offlinePair', { language: captionTranslation.nameOf(code) }), state: item.translator ? 'available' : item.state, get: () => captionTranslation.prepare(code) };
        }) : [];
        return [speech].concat(pairs);
      };
      let missing = parts().filter(part => part.state === 'downloadable' || part.state === 'unknown');   // (unknown: the browser gave no clear answer, so the download is tried)
      if (missing.length && !isOffline()) {   // (offline nothing can be downloaded: the result lists what is missing)
        const answer = await this.ask(ui('tech.offlineAsk', { list: missing.map(part => part.name).join(', ') }), [{ label: ui('tech.offlineDownload'), value: 'download' }, { label: ui('tech.offlineLater'), value: 'later' }]);
        if (answer === 'stop' || this.session !== id) return { status: 'skip', detail: '' };
        if (answer === 'download') { this.setResult('captionsOffline', 'run', ui('tech.offlineDownloading')); await Promise.all(missing.map(part => part.get())); await captionTranslation.check(); }
      }
      const all = parts(), ready = all.filter(part => part.state === 'available').map(part => part.name), cannot = all.filter(part => !['available', 'downloadable', 'downloading'].includes(part.state)).map(part => part.name);
      missing = all.filter(part => ['downloadable', 'downloading', 'unknown'].includes(part.state)).map(part => part.name);
      const detail = [ready.length ? ui('tech.offlineReady', { list: ready.join(', ') }) : '', missing.length ? ui('tech.offlineMissing', { list: missing.join(', ') }) : '', cannot.length ? ui('tech.offlineCannot', { list: cannot.join(', ') }) : ''].filter(Boolean).join(' ');
      return { status: missing.length ? 'fail' : ready.length ? 'pass' : 'skip', detail };
    },
    /** A small picture of the slide on screen with a sample caption at the place captions get there (the same rule as the real ones). { frame, mode } */
    captionPreview() {
      const index = Math.max(0, state.currentIndex);
      const frame = document.createElement('div');
      frame.className = 'tech-caption-frame';
      const stageBox = document.createElement('div');
      stageBox.className = 'tech-caption-stage still-slide';
      const copy = makeStillCopy(index);
      if (scenes[index].hasAttribute('data-end-state')) copy.classList.add('is-finished');
      stageBox.appendChild(copy);
      const box = document.createElement('div');
      box.className = 'media-captions is-shown';
      box.setAttribute('aria-hidden', 'true');
      const words = document.createElement('span');
      words.textContent = ui('tech.captionSample');
      box.appendChild(words);
      stageBox.appendChild(box);
      frame.appendChild(stageBox);
      this.element.querySelector('.tech-check-card').appendChild(frame);   // (measured in the page; moved into the question afterwards)
      const scale = frame.clientWidth / CONFIG.stage.width || 0.3;
      stageBox.style.transform = 'scale(' + scale + ')';
      const media = copy.querySelector('.video-frame, .sound-badge, video, audio');
      const outer = stageBox.getBoundingClientRect();
      let picture = null;
      if (media && media.getClientRects().length) {
        const rect = media.getBoundingClientRect();
        picture = { left: (rect.left - outer.left) / scale, top: (rect.top - outer.top) / scale, width: rect.width / scale, height: rect.height / scale };
      }
      const measure = width => { box.style.setProperty('--cap-w', Math.round(width) + 'px'); return { width: box.offsetWidth, height: box.offsetHeight }; };
      const spot = mediaCaptions.spot((media && media.getAttribute('data-caption-place')) || '', picture, { width: CONFIG.stage.width, height: CONFIG.stage.height }, measure);
      mediaCaptions.setSpot(box, spot);
      frame.remove();
      return { frame, mode: spot.mode };
    },
    /** Step 7: the audience window is wide enough and close to 16:9 (from the cue's confirmation). */
    async projectorStep() {
      const info = this.audienceInfo;
      if (!info) return { status: 'skip', detail: ui('tech.needsAudience') };
      const size = info.width + ' × ' + info.height, ratio = info.width / info.height, off = Math.abs(ratio / (16 / 9) - 1);
      const full = ui(info.fullscreen ? 'tech.projectorFull' : 'tech.projectorNotFull');
      if (info.width < CONFIG.techCheck.minWidth) return { status: 'fail', detail: ui('tech.projectorSmall', { size, min: CONFIG.techCheck.minWidth }) };
      if (off > CONFIG.techCheck.ratioTolerance) return { status: 'fail', detail: ui('tech.projectorRatio', { size, ratio: ratio.toFixed(2) }) };
      return { status: 'pass', detail: ui('tech.projectorPass', { size, screen: info.screenWidth + ' × ' + info.screenHeight, full }) };
    },
  };

