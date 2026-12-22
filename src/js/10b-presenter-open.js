//@ Section 10b: opening the presenter view: the audience window's address, Present from a preview tab, showPresenterView and the small-screen hint (continues the PRESENTER-ONLY block).
//@ uses: presentGuarded, ui, sync, SYNC_ORIGIN, deck, state, scenes, motion, editor, presenter, soloScreen, showToast, markInterface, isTouchScreen, goToSlide, updatePresenterView, goToBox, CONFIG (from 04-texts, 05-sync, 02-state, 01-config, 03c-interface, 03-helpers, 08-navigation, 10b-presenter-view-2, 21c-goto)
//@ where: presenter-only
  /** URL of the audience window: this file with ?audience=1 (and ?motion=1 when forced). */
  function audienceUrl() {
    const url = new URL(location.href);
    url.searchParams.set('audience', '1');
    if (isMotionForced()) url.searchParams.set('motion', '1');
    else url.searchParams.delete('motion');
    if (SHOW_TEMPLATES) url.searchParams.set('templates', '1');   // same slides in both windows
    url.searchParams.set('t', Date.now());   // always a fresh load, so it says hello
    url.hash = location.hash;
    return url.href;
  }

  /** Preview tab: asks the presentation's own tab to close its editor and open the presenter view on this slide; this tab closes when that tab answers that it does (present-from-preview-go, handlePeerMessage). */
  function presentFromPreviewTab() {
    const name = scenes[state.currentIndex] ? scenes[state.currentIndex].getAttribute('data-name') : '';
    try { window.opener.postMessage({ source: MESSAGE_SOURCE, type: 'present-from-preview', slide: name }, SYNC_ORIGIN); window.opener.focus(); } catch (e) { /* the opener is gone */ }
  }
  /** The presentation's own tab: closes the editor and opens the presenter view on the slide the preview (`source`) was on, then tells the preview to close (round 301: through presentGuarded, without its "Preview in a new tab"). */
  function presentFromPreviewMessage(name, source) {
    presentGuarded(() => {
      try { source.postMessage({ source: MESSAGE_SOURCE, type: 'present-from-preview-go' }, SYNC_ORIGIN); } catch (e) { /* the preview is gone */ }
      if (editorIsOpen()) editor.close();
      settingsPanel.close(true);
      const at = scenes.findIndex(scene => scene.getAttribute('data-name') === name);
      if (at >= 0) goToSlide(at);
      showPresenterView();
    }, 'present', { fromPreview: true });
  }

  /** Opens (or re-syncs) the audience window, then shows the presenter view here. */
  function showPresenterView(forceAudience) {
    if (sync.isAudience) return;
    if (!/^(https?|file):$/.test(location.protocol)) {
      if (deck.hasAttribute('data-preview-copy') && window.opener && !window.opener.closed) {   // the preview tab of Present from this slide: the presentation's own tab can do it
        showToast(ui('toast.presenterInPreview'), null, { label: ui('toast.presenterInPreviewButton'), run: presentFromPreviewTab });
        return;
      }
      showToast(ui('toast.presenterNeedsFile'));
      return;
    }
    goToBox.close();   // (round 255: opened by a message, such as Present from this slide, while Go to… is open: the box goes, so the page is not left inert under the presenter view)
    const solo = forceAudience !== true && soloScreen();   // (a phone or small tablet presents from its own screen: no second window, More › Open audience window forces one)
    const audience = solo ? null : peerWindow();
    if (solo) {
      if (!peerWindow()) {
        sync.helloReceived = false;   // (an audience window that is still linked goes on being followed)
        if (forceAudience !== true && !soloToastShown && window.matchMedia('(hover: hover) and (pointer: fine)').matches) { soloToastShown = true; soloHintWanted = true; }   // (a laptop with a mouse and a small or scaled screen: one press opens the audience window)
      }
    } else if (audience) {
      try { audience.focus(); } catch (e) { /* not allowed */ }
      audienceConnection.onOpened();   // the check row waits for its next answer
      audienceConnection.lastPingAt = 0;
      sendSnapshot();                  // already open: bring it forward and resync (this window's slide goes on)
    } else {
      sync.helloReceived = false;
      screenPlacement.shareOnHello = false;
      sync.audienceWindow = window.open(audienceUrl(), 'presentation-audience', screenPlacement.features(''));   // (on the projector when the screens can be read, section 12c)
      audienceConnection.onOpened();
      if (sync.audienceWindow) screenPlacement.afterOpen();
      if (!sync.audienceWindow) {   // blocked (no click of the person, e.g. P in the preview tab): the presenter view opens anyway, a button opens the window with a real click
        showToast(ui('toast.popupBlocked'), null, { label: ui('presenter.openAudienceButton'), run: () => showPresenterView(true) });
      } else {
        const waiting = setTimeout(() => {
          if (!sync.helloReceived) showToast(ui('toast.audienceDidNotConnect'));
        }, CONFIG.presenter.connectTimeoutMs);
        presenter.cleanups.push(() => clearTimeout(waiting));   // (round 319: a closed presenter view says nothing about its audience window)
      }
    }
    if (presenter.panel) { updatePresenterView(); showSoloHint(); return; }
    buildPresenterPanel();
    const panel = presenter.panel;
    showSoloHint();
    requestAnimationFrame(() => requestAnimationFrame(() => {   // (after the first drawn frame: asking whether a button shows would lay the page out inside the click, 30 ms)
      if (presenter.panel !== panel) return;
      const active = document.activeElement;   // (the button or key that opened it is gone: the keyboard lands on Next, whose Space and Enter still go on, WCAG 2.4.3)
      if (!active || active === document.body || !active.getClientRects().length) {
        const next = Array.from(panel.querySelectorAll('.presenter-nav-next, .presenter-phone-next')).find(button => button.getClientRects().length);
        if (next) next.focus({ preventScroll: true });
      }
    }));
  }

  /** The audience window connected: the hint that none was opened (a laptop with a small screen) goes away. */
  function closeSoloHint() { soloHintWanted = false; document.querySelectorAll('.presenter-solo-hint').forEach(endSoloHint); }

  /** The hint goes, and the Set up box it covered takes presses and the keyboard again (round 251 S4). */
  function endSoloHint(line) {
    const setup = line.parentElement && line.parentElement.querySelector(':scope > .presenter-setup');
    if (setup) setup.inert = false;
    fadeOut(line);
  }

  /** Shows the small-screen hint as one quiet line in the kept row under the time card (never a message over the slide or the Find field), once, for 12 seconds. */
  function showSoloHint() {
    const panel = soloHintWanted ? presenter.panel : null, slot = panel && panel.querySelector('.presenter-setup-slot');
    const rows = slot && getComputedStyle(slot).display !== 'contents' ? slot : panel && panel.querySelector('.presenter-rows');   // (the kept Set up row when there is one, as the cue light: no row of its own)
    if (!rows) return;
    soloHintWanted = false;
    const line = document.createElement('div'), words = document.createElement('span'), button = document.createElement('button');
    line.className = 'presenter-solo-hint';
    line.setAttribute('role', 'status');
    words.textContent = words.title = ui('toast.soloAudience');   // (the title says all of it when the line is cut)
    button.type = 'button';
    button.textContent = ui('presenter.openAudienceButton');
    button.addEventListener('click', () => { endSoloHint(line); showPresenterView(true); });
    line.append(words, button);
    markInterface(line);
    rows.appendChild(line);
    const setup = rows.querySelector(':scope > .presenter-setup');   // (round 251 S4: the hint covers the Set up box: it takes no press or key until the hint goes; the keyboard moves to the hint's button)
    if (setup) { const hadFocus = setup.contains(document.activeElement); setup.inert = true; if (hadFocus) button.focus({ preventScroll: true }); }
    const timer = setTimeout(() => { if (line.isConnected && !line.classList.contains('is-leaving')) endSoloHint(line); }, 12000);
    presenter.cleanups.push(() => clearTimeout(timer));   // (round 252: the waiting timer held the closed panel alive for 12 s)
  }

  /** True on a phone or small tablet while no audience window was ever opened: the screen itself is what the audience sees (mirrored or shared). */
  function soloMirror() { return soloScreen() && audienceConnection.status() === 'closed' && !audienceConnection.openedAt; }

  /** True on a phone or a small touch tablet: the presenter view is the speaker's own screen there, no audience window is opened.
      The screen counts, not the window (a narrow, half-snapped window on a desktop monitor still gets an audience window): a screen under 700 px
      on its short side, or a touch screen without hover under 1100 px. A touch laptop or whiteboard does not count. */
  function soloScreen() {
    const short = Math.min(screen.width, screen.height), long = Math.max(screen.width, screen.height);
    if (short < 700) return true;
    return isTouchScreen() && window.matchMedia('(hover: none)').matches && long < 1100;
  }

