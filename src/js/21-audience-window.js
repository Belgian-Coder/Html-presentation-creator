//@ Section 21: the audience window (?audience=1).
//@ uses: deck, CONFIG, sync, stage, peerWindow, sendToPeer, presenter, DEFAULT_TITLE (from 02-state, 01-config, 05-sync, 10-timer-rehearsals, 09-controls-input, 10-timer-routes-stills)
//@ where: shared
  /* ===========================================================================
     21. AUDIENCE WINDOW (opened by the presenter view with ?audience=1)
     Shows a "full screen" hint until full screen, a key press or 20 s.
     =========================================================================== */
  let fullscreenHint = null;

  function hideFullscreenHint() {
    if (fullscreenHint && fullscreenHint.parentNode) fullscreenHint.remove();
  }

  function showFullscreenHint() {
    if (!fullscreenHint || fullscreenHint.parentNode || document.fullscreenElement) return;
    deck.appendChild(fullscreenHint);
    setTimeout(hideFullscreenHint, CONFIG.audience.fullscreenHintMs);
  }

  function moveAudienceWindow(target) {
    try {
      window.moveTo(target.left, target.top);
      window.resizeTo(target.width, target.height);
    } catch (e) { /* not allowed */ }
    showFullscreenHint();
  }

  function setUpAudienceWindow() {
    document.title = DEFAULT_TITLE + ' · ' + ui('audience.windowTitle');
    deck.classList.add('is-audience');
    fullscreenHint = document.createElement('button');
    fullscreenHint.className = 'fullscreen-hint';
    fullscreenHint.dataset.ui = 'audience.fullscreenHint';   // the text comes from the interface texts
    fullscreenHint.textContent = ui('audience.fullscreenHint');
    fullscreenHint.addEventListener('click', () => { hideFullscreenHint(); toggleFullscreen(); });
    deck.appendChild(fullscreenHint);
    setTimeout(hideFullscreenHint, CONFIG.audience.fullscreenHintMs);
    document.addEventListener('fullscreenchange', () => { if (document.fullscreenElement) hideFullscreenHint(); });
    document.addEventListener('keydown', hideFullscreenHint);
    window.addEventListener('resize', () => { if (window.innerHeight >= screen.height - 2) hideFullscreenHint(); });   // F11 full screen
    // black until the presenter's snapshot (it may be black there: reopening never shows the slide by mistake)
    if (peerWindow()) { deck.classList.add('is-blank'); sync.waitingForSnapshot = true; }
    setTimeout(() => sendToPeer('hello'), CONFIG.audience.helloDelayMs);
    setTimeout(waitForPresenter, CONFIG.audience.snapshotWaitMs);
    // a presenter that was reloaded has forgotten this window: while nothing comes from it, this window says it is here
    // every few seconds, and the presenter links it again (no touching this window)
    let lastPresenceAt = -Infinity;
    setInterval(() => {
      const now = performance.now();
      if (now - sync.lastFromPresenterAt <= CONFIG.audience.presenceEveryMs || now - lastPresenceAt < CONFIG.audience.presenceEveryMs - 100) return;   // (linked: the presenter's pings come every second)
      lastPresenceAt = now;
      sendToPeer('presence');
    }, CONFIG.audience.presenceCheckMs);
  }

  /** No snapshot in time: with no presenter window behind it the slides show; with one (slow, or reloading) the screen
      stays black with a small note here (never on the presenter's screen), and hello is said again until the snapshot
      comes. B or Next in this window shows the slides anyway. */
  function waitForPresenter() {
    if (sync.snapshotApplied) return;
    if (!peerWindow()) { deck.classList.remove('is-blank'); sync.waitingForSnapshot = false; return; }
    showAudienceWaiting(true);
    const timer = setInterval(() => {
      const done = sync.snapshotApplied || !peerWindow() || !isBlank();   // (snapshot, presenter gone, or shown by hand)
      if (!done) { sendToPeer('hello'); return; }
      clearInterval(timer);
      showAudienceWaiting(false);
      sync.waitingForSnapshot = false;   // (shown by hand, or the presenter is gone: the messages that come are taken)
      if (!sync.snapshotApplied) deck.classList.remove('is-blank');
    }, CONFIG.audience.helloAgainMs);
  }
  /** The note "Waiting for the presenter window" over the black audience screen, or none. */
  function showAudienceWaiting(on) {
    let note = deck.querySelector(':scope > .audience-waiting');
    if (!on) { if (note) note.remove(); return; }
    if (note) return;
    note = document.createElement('div');
    note.className = 'audience-waiting';
    note.setAttribute('role', 'status');
    note.textContent = ui('audience.waiting');
    deck.appendChild(note);
  }

  /* ===========================================================================
     22. SCREEN AND WINDOW
     =========================================================================== */

  /* Keeps the screen awake (no dimming, screensaver or lock) while the deck is open. */
  let wakeLock = null;
  function keepScreenAwake() {
    try {
      if (!navigator.wakeLock || document.visibilityState !== 'visible' || (wakeLock && !wakeLock.released)) return;
      navigator.wakeLock.request('screen').then(lock => { wakeLock = lock; }).catch(() => {});
    } catch (e) { /* not supported */ }
  }

  /** Scales the 1600 x 900 stage to fit its container (the window, or the presenter's main area). */
  function fitStageToWindow() {
    const container = stage.parentElement;
    const width = container === deck ? (deck.classList.contains('has-transcript') ? deck.clientWidth : window.innerWidth) : container.clientWidth;   // (the transcript beside the slide takes room, round 32A)
    const room = container === deck && deck.classList.contains('has-review-room') ? parseFloat(deck.style.getPropertyValue('--review-room')) || 0 : 0;   // (a review copy's comment window beside the slide)
    const height = container === deck ? window.innerHeight : container.clientHeight;
    stage.style.setProperty('--stage-scale', sharedStageScale || Math.min((width - room) / CONFIG.stage.width, height / CONFIG.stage.height));   // (a side-by-side window: one scale for both panes)
    if (presenter.panel && presenter.panel.dataset.previewFor) scalePreview();
    if (hasPresenterView()) slidesDrawer.rescale();
  }

  /** True when this window fills the screen (full screen with F, or F11). */
  function isFullscreenWindow() {
    return !!document.fullscreenElement || window.innerHeight >= screen.height - 2;
  }

