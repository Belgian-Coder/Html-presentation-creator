//@ Section 12: the audience window's connection (audienceConnection: ping, answer, reload, resync), the row of checks at the bottom of the presenter view, playTone.
//@ uses: closeSoloHint, screenPlacement, peerWindow, CONFIG, sendToPeer, audienceHold, state, isBlank, sendSnapshot, currentScene, isWhite, showPresenterView, sync, audienceUrl, storage, extraWindows, ui, soloScreen, wakeLock, motion, scriptErrors, escapeHtml, markInterface, audioContextClass (from 10b-presenter-preview, 12c-screens, 05-sync, 01-config, 12b-hold-log, 02-state, 09-controls-bar, 03-helpers, 12c-extra-windows, 04-texts, 21-audience-window, 03c-interface, 03-helpers-data)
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
        '<span class="check is-' + item.level + '" title="' + escapeHtml(item.tip) + '"><i aria-hidden="true"></i><span class="check-text">' + escapeHtml(item.text) + '</span>' +
        (item.action ? ' <button data-action="' + (item.act || 'reconnect') + '">' + escapeHtml(item.action) + '</button>' : '') + '</span>').join('');
      if (html === this.lastHtml) return;
      this.lastHtml = html;
      markInterface(panel.querySelector('.presenter-checks')).innerHTML = html;
      presenterStates.lightRoom(panel);   // (the production cue light keeps to the room the warnings leave)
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

