//@ Section 21: the audience window (?audience=1).
//@ uses: readingView, deck, root, CONFIG, sync, stage, phoneView, editorIsOpen, windowSize, peerWindow, sendToPeer, presenter, DEFAULT_TITLE, PAGE_PARAMS, ui, markInterface (from 02-state, 01-config, 05-sync, 10-timer, 04-texts, 03-helpers, 03c-interface, 16c-phone-view)
//@ where: shared
  /* ===========================================================================
     21. AUDIENCE WINDOW (opened by the presenter view with ?audience=1)
     Shows a "full screen" hint until full screen, a key press or 8 s.
     =========================================================================== */
  let fullscreenHint = null;

  /** Removes the Full screen hint of the audience window. */
  function hideFullscreenHint() {
    if (fullscreenHint && fullscreenHint.parentNode) fullscreenHint.remove();
  }

  /** True while the audience window shows no slide to point at: black or white screen, the board, the hold screen or a zoom (the Full screen hint hides then). */
  function fullscreenHintCovered() {
    return deck.classList.contains('is-blank') || deck.classList.contains('is-white') || stage.classList.contains('is-board') || stage.classList.contains('is-zoomed') || !!deck.querySelector(':scope > .hold-screen');
  }
  /** Hides the Full screen hint while the window shows a black or white screen, the board, the hold screen or a zoom; it shows again after, until its time is up. */
  function watchFullscreenHint() {
    const mark = () => { if (fullscreenHint) fullscreenHint.classList.toggle('is-covered', fullscreenHintCovered()); };
    const watcher = new MutationObserver(mark);
    watcher.observe(deck, { attributes: true, attributeFilter: ['class'], childList: true });
    watcher.observe(stage, { attributes: true, attributeFilter: ['class'] });
    setTimeout(() => watcher.disconnect(), CONFIG.audience.fullscreenHintMs + 1000);
    mark();
  }

  /** Shows the Full screen hint for a few seconds (not in full screen). */
  function showFullscreenHint() {
    if (!fullscreenHint || fullscreenHint.parentNode || document.fullscreenElement) return;
    deck.appendChild(fullscreenHint);
    setTimeout(hideFullscreenHint, CONFIG.audience.fullscreenHintMs);
    watchFullscreenHint();
  }

  /** Moves this window to the place the presenter chose (another screen); full screen there when the presenter's click came with the message. */
  async function moveAudienceWindow(target) {
    leaveShareLook();
    if (document.fullscreenElement) { try { await document.exitFullscreen(); } catch (e) { /* already out */ } }
    try {
      window.moveTo(target.left, target.top);
      window.resizeTo(target.width, target.height);
    } catch (e) { /* not allowed */ }
    if (target.fullscreen && root.requestFullscreen) {
      try { await root.requestFullscreen(); hideFullscreenHint(); return; } catch (e) { /* no click passed on: the hint asks for one */ }
    }
    showFullscreenHint();
  }

  /** The window for screen sharing (Teams, Zoom): the window's place and outer size so its inside is exactly the slide's shape
      (CONFIG.stage) inside `region`, in whole device pixels where it can; frame: the window's border and bar (outer minus inner size). */
  function shareWindowPlan(region, frame, ratio) {
    const dpr = ratio > 0 ? ratio : 1;
    const gcd = (a, b) => (b ? gcd(b, a % b) : a);
    const unitW = CONFIG.stage.width / gcd(CONFIG.stage.width, CONFIG.stage.height), unitH = CONFIG.stage.height / gcd(CONFIG.stage.width, CONFIG.stage.height);
    const roomW = Math.max(unitW, region.width - frame.width), roomH = Math.max(unitH, region.height - frame.height);
    const most = Math.max(1, Math.floor(Math.min(roomW * dpr / unitW, roomH * dpr / unitH)));
    const whole = value => Math.abs(value - Math.round(value)) < 1e-6;
    let k = most;
    for (let step = most; step > Math.max(0, most - 400); step--) {   // (the largest size whose device pixels are whole CSS pixels too: no blurred edge)
      if (whole(step * unitW / dpr) && whole(step * unitH / dpr)) { k = step; break; }
    }
    const width = Math.round(k * unitW / dpr), height = Math.round(k * unitH / dpr);
    return { left: region.left, top: region.top, width, height, outerWidth: width + frame.width, outerHeight: height + frame.height };
  }

  /** This audience window becomes the window for screen sharing: its title, no controls or hint, and its inside sized to the slide in `region`. */
  function applyShareWindow(region) {
    deck.classList.add('is-share-window');
    document.title = ui('share.windowTitle');
    hideFullscreenHint();
    const place = () => {
      const plan = shareWindowPlan(region, { width: Math.max(0, window.outerWidth - window.innerWidth), height: Math.max(0, window.outerHeight - window.innerHeight) }, window.devicePixelRatio);
      try { window.moveTo(plan.left, plan.top); window.resizeTo(plan.outerWidth, plan.outerHeight); } catch (e) { /* not allowed */ }
      return plan;
    };
    const fit = () => {
      const plan = place();
      setTimeout(() => { if (Math.abs(window.innerWidth - plan.width) > 1 || Math.abs(window.innerHeight - plan.height) > 1) place(); }, CONFIG.audience.shareSettleMs);   // (the frame can change once the window has its size)
    };
    if (document.fullscreenElement) document.exitFullscreen().then(fit, fit);
    else fit();
  }
  /** Back to an ordinary audience window (it was sent to a screen). */
  function leaveShareLook() {
    if (!deck.classList.contains('is-share-window')) return;
    deck.classList.remove('is-share-window');
    document.title = DEFAULT_TITLE + ' · ' + ui('audience.windowTitle');
  }

  /** Sets up this window as the audience window: its title, look, the Full screen hint and the wait for the presenter. */
  function setUpAudienceWindow() {
    document.title = DEFAULT_TITLE + ' · ' + ui('audience.windowTitle');
    deck.classList.add('is-audience');
    fullscreenHint = document.createElement('button');
    fullscreenHint.className = 'fullscreen-hint';
    const hintKey = isTouchScreen() ? 'audience.fullscreenHintTouch' : 'audience.fullscreenHint';   // (a touch screen has no F key: it says Tap)
    fullscreenHint.dataset.ui = hintKey;   // the text comes from the interface texts
    fullscreenHint.textContent = ui(hintKey);
    markInterface(fullscreenHint);   // (English over slides in their own language)
    fullscreenHint.addEventListener('click', () => { hideFullscreenHint(); toggleFullscreen(); });
    deck.appendChild(fullscreenHint);
    setTimeout(hideFullscreenHint, CONFIG.audience.fullscreenHintMs);
    watchFullscreenHint();
    try { if ((performance.getEntriesByType('navigation')[0] || {}).type === 'reload' && sessionStorage.getItem(SESSION_KEYS.audienceTalking) === '1') hideFullscreenHint(); } catch (e) { /* no navigation timing */ }   // (round 282: a reload of this window mid-talk puts no pill on the projector)
    if (PAGE_PARAMS.get('share') === '1' && !sync.view) { deck.classList.add('is-share-window'); document.title = ui('share.windowTitle'); hideFullscreenHint(); }   // the window for screen sharing (its size comes with the presenter's share message)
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
      readingView.renderedKey = '';
      readingView.update();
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
  /** Keeps the screen on while presenting (a wake lock, asked again when the page is shown). */
  function keepScreenAwake() {
    try {
      if (!navigator.wakeLock || document.visibilityState !== 'visible' || (wakeLock && !wakeLock.released)) return;
      navigator.wakeLock.request('screen').then(lock => { wakeLock = lock; }).catch(() => {});
    } catch (e) { /* not supported */ }
  }

  /** Keeps the slides a picture of the design when the root text size is not 16 px (larger device text): --root-zoom shrinks the live slide (not the editor's) by 16 / root size, so its rem sizes land where they were drawn (css transitions .scene). */
  function rootTextZoom() {
    const root = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16, zoom = !editorIsOpen() && (root > 16.01 || root < 15.99) ? Math.round(16 / root * 1000) / 1000 : 1;
    if (deck.style.getPropertyValue('--root-zoom') !== String(zoom)) { if (zoom === 1) deck.style.removeProperty('--root-zoom'); else deck.style.setProperty('--root-zoom', String(zoom)); }
  }

  /** Scales the 1600 x 900 stage to fit its container (the window, or the presenter's main area). */
  function fitStageToWindow() {
    const size = windowSize();   // (round 256: read once, before the writes below: one layout pass, not five)
    rootTextZoom();
    phoneView.check();   // (a phone held upright: the slide at the top, its words below)
    if (editorIsOpen()) return;   // (the editor draws its own slide: the hidden stage is fitted when the editor closes; two values on the deck made every step of a window drag style the whole page again, 3 s for 40 steps with 150 slides)
    if (!deck.classList.contains('is-presenter')) deck.style.setProperty('--bar-fit', Math.max(.5, 1 - 84 / size.height));   // (a phone lying down: how far the slide shrinks to leave the bar its room)
    if (!deck.classList.contains('is-presenter')) deck.style.setProperty('--strip-fit', Math.max(.4, 1 - 138 / size.height));   // (the same with the answer strip of a quiz or poll above the bar's place; a phone lying down: how far the slide shrinks while the bar shows, css/controls)
    const container = stage.parentElement;
    const width = container === deck ? (deck.classList.contains('has-transcript') ? deck.clientWidth : size.width) * zoomReading.share() : container.clientWidth;   // (the transcript beside the slide takes room; round 250: beside the words, the slide takes its share of the width)
    const height = container === deck ? size.height : container.clientHeight;
    if (container === deck) deck.classList.toggle('is-tall-screen', size.width < size.height * 0.75 && !deck.classList.contains('is-phone-view'));   // (round 270: a lobby screen standing upright, not a phone: the slide fills the width and a calm backdrop fills the rest, css phone-view-3)
    stage.style.setProperty('--stage-scale', sharedStageScale || Math.min(width / CONFIG.stage.width, height / CONFIG.stage.height));   // (a side-by-side window: one scale for both panes)
    if (touchView.zoom > 1) touchView.place(touchView.zoom, touchView.x, touchView.y);   // (a turned phone: a pinched slide stays on the screen)
    if (presenter.panel && presenter.panel.dataset.previewFor) scalePreview();
    if (hasPresenterView()) slidesDrawer.rescale();
  }

  /** True when this window fills the screen (full screen with F, or F11). */
  function isFullscreenWindow() {
    return !!document.fullscreenElement || window.innerHeight >= screen.height - 2;
  }

