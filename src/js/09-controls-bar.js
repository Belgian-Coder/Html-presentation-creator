//@ Section 9: controls bar (chapter bar, auto-hide), black screen, spotlight and zoom, pen and highlighter, full screen.
//@ uses: chapterBar, scenes, mainSlideCount, goToSlide, stage, makeStillCopy, talkRoutes, clamp, slideNumberText, titleOf, slideHeadingOf, slideSpokenName, openIdb, idbRun, askToConfirm, printSlides, isTouchScreen (from 02-state, 08-navigation, 10-stills-print, 10-talk-routes, 03-helpers, 03c-interface)
//@ where: shared
  /* ===========================================================================
     9. CONTROLS BAR AND INPUT
     =========================================================================== */

  /** One segment per slide in the bottom bar, with the chapter title on hover.
      In the presenter view a marker shows where the time plan says we should be. */
  const paceMarker = document.createElement('span');

  /** The chapter bar's segments, one per slide of the talk. */
  function chapterBarButtons() { return Array.from(chapterBar.querySelectorAll('button')); }

  /** Builds the chapter bar: a segment per slide of the talk, with its tip, that goes there. */
  function buildChapterBar() {
    scenes.slice(0, mainSlideCount).forEach((scene, index) => {   // backup slides get no segment
      const button = document.createElement('button');
      const tip = document.createElement('span');
      const number = document.createElement('b');
      button.tabIndex = -1;   // one Tab stop for the whole bar (the current slide's segment); the arrow keys move along it
      tip.className = 'chapter-tip';
      number.textContent = index + 1;
      tip.append(number, document.createElement('span'));
      tip.insertAdjacentHTML('afterbegin', '<div class="chapter-thumb still-slide"></div>');   // (the slide's picture: drawn when the pointer first comes, drawChapterThumb)
      button.appendChild(tip);
      button.addEventListener('click', event => { if (event.detail) button.blur(); goToSlide(index); });
      const item = document.createElement('li');   // (a list of plain buttons, the current one aria-current="step")
      item.appendChild(button);
      chapterBar.appendChild(item);
    });
    paceMarker.className = 'pace-marker';
    paceMarker.setAttribute('aria-hidden', 'true');
    chapterBar.appendChild(paceMarker);
    chapterBar.addEventListener('keydown', onChapterBarKey);
    chapterBar.addEventListener('pointerdown', event => { if (event.pointerType === 'touch' && deck.classList.contains('is-phone-view')) phoneScrub.begin(event); });
    chapterBar.addEventListener('pointermove', event => {   // a finger dragged along the bar goes slide by slide (a segment alone is narrower than a finger)
      if (phoneScrub.active) { phoneScrub.move(event); return; }
      const segment = segmentAt(event.clientX);
      if (chapterBar.classList.contains('is-dense')) pointSegment(segment);
      if (event.pointerType === 'touch' && segment && !segment.classList.contains('is-current')) segment.click();
    });
    chapterBar.addEventListener('pointerup', event => { if (phoneScrub.active) phoneScrub.end(event, false); });
    chapterBar.addEventListener('pointercancel', event => { if (phoneScrub.active) phoneScrub.end(event, true); });
    chapterBar.addEventListener('pointerleave', () => pointSegment(null));
    chapterBar.addEventListener('click', event => { if (phoneScrub.justEnded()) return; if (event.target === chapterBar && segmentAt(event.clientX)) segmentAt(event.clientX).click(); });   // (a dense bar: the bar itself is the target; a phone's finger was handled by phoneScrub at its lift)
    new ResizeObserver(markDenseChapterBar).observe(chapterBar);
    ['pointerover', 'focusin'].forEach(type => chapterBar.addEventListener(type, drawChapterThumb));
    updateChapterBarTitles();
  }

  /** The phone's progress bar under a finger (round 213): a drag shows a bubble "14 · title" and the slide changes when the finger lifts; a tap goes to the tapped slide at once.
      A jump of more than one slide offers "Back to 1" in a message. The keyboard and a mouse keep the segments' own behaviour. */
  const phoneScrub = {
    active: false, moved: false, vertical: false, startX: 0, startY: 0, endedAt: 0, target: null, bubble: null,
    justEnded() { return performance.now() - this.endedAt < 700; },
    begin(event) { this.active = true; this.moved = false; this.vertical = false; this.startX = event.clientX; this.startY = event.clientY; this.target = segmentAt(event.clientX); },
    move(event) {
      if (Math.abs(event.clientY - this.startY) - Math.abs(event.clientX - this.startX) > 16) { this.vertical = true; this.dropBubble(); }   // (a swipe up or down: the page's gesture, not a tap and not a scrub)
      if (this.vertical) return;
      if (!this.moved && Math.abs(event.clientX - this.startX) < 6) return;
      this.moved = true;
      this.target = segmentAt(event.clientX);
      this.showBubble(event.clientX);
    },
    /** Takes the bubble away, and with it the mark that hides "Up next". */
    dropBubble() { if (this.bubble) { this.bubble.remove(); this.bubble = null; } deck.classList.remove('is-scrubbing'); },
    showBubble(x) {
      const index = chapterBarButtons().indexOf(this.target);
      if (index < 0) return;
      if (!this.bubble) {
        this.bubble = document.createElement('div');
        this.bubble.className = 'chapter-scrub';
        this.bubble.setAttribute('aria-hidden', 'true');
        this.bubble.append(document.createElement('b'), document.createElement('span'));
        chapterBar.appendChild(this.bubble);
        deck.classList.add('is-scrubbing');   // (the words' "Up next" line gives way: the bubble stands over it)
      }
      this.bubble.firstChild.textContent = slideNumberText(index);
      this.bubble.lastChild.textContent = slideHeadingOf(scenes[index]) || titleOf(scenes[index]);
      const bar = chapterBar.getBoundingClientRect(), half = this.bubble.offsetWidth / 2;
      this.bubble.style.left = clamp(x - bar.left, half - 14, bar.width - half + 14) + 'px';
    },
    end(event, cancelled) {
      this.active = false;
      this.endedAt = performance.now();
      this.dropBubble();
      const buttons = chapterBarButtons(), target = cancelled || this.vertical ? null : (this.moved ? this.target : segmentAt(event.clientX)), index = buttons.indexOf(target), before = state.currentIndex;
      if (index < 0 || index === before) return;
      goToSlide(index);
      if (Math.abs(index - before) > 1) showToast(ui('phone.scrubJumped', { n: slideNumberText(index) }), null, { label: ui('phone.scrubBack', { n: slideNumberText(before) }), run: () => goToSlide(before) });
    },
  };

  /** The segment under x (the nearest shown one; a talk version may show them in another order). */
  function segmentAt(x) {
    let nearest = null, distance = Infinity;
    chapterBarButtons().filter(button => button.getClientRects().length).forEach(button => {
      const box = button.getBoundingClientRect(), away = Math.max(box.left - x, x - box.right, 0);
      if (away < distance) { distance = away; nearest = button; }
    });
    return nearest;
  }
  /** Segments closer than 24 px (WCAG 2.5.8): the whole bar is one target for the pointer (class is-dense), the segment under it shows its card. */
  function markDenseChapterBar() {
    const shown = chapterBar.querySelectorAll('button:not(.is-off-route)').length, width = chapterBar.clientWidth;   // (a route hides the others: css/controls; counted without asking each segment for its box)
    chapterBar.classList.toggle('is-dense', shown > 0 && width > 0 && width / shown < 24);
  }
  /** On a dense bar: the segment under the pointer shows its card (is-pointed). */
  function pointSegment(segment) {
    chapterBarButtons().forEach(button => button.classList.toggle('is-pointed', button === segment));
    if (segment) drawChapterThumb({ target: segment });
  }

  /** The card over a segment shows its slide: the picture is made the first time the pointer or the keyboard comes to the segment (not on a touch screen: there is no card). */
  function drawChapterThumb(event) {
    const button = event.target.closest && event.target.closest('button');
    if (!button || button.thumbDrawn || !matchMedia('(hover: hover)').matches) return;
    button.thumbDrawn = true;
    const stage = document.createElement('div');
    stage.className = 'chapter-thumb-stage';
    stage.appendChild(makeStillCopy(chapterBarButtons().indexOf(button)));
    button.querySelector('.chapter-thumb').replaceChildren(stage);
  }

  /** The keyboard on the chapter bar: arrows, Home and End move along the segments (Enter or Space goes there).
      PageDown / PageUp (a remote) still change the slide. */
  function onChapterBarKey(event) {
    const buttons = talkRoutes.sequence ? talkRoutes.sequence.map(index => chapterBarButtons()[index]) : chapterBarButtons();   // (a route: its segments, in its order)
    const at = buttons.indexOf(document.activeElement);
    if (at < 0 || event.ctrlKey || event.altKey || event.metaKey) return;
    if (event.key === 'Escape') { event.stopPropagation(); document.activeElement.blur(); return; }   // (Esc: the keys go back to the slides)
    const target = { ArrowRight: at + 1, ArrowDown: at + 1, ArrowLeft: at - 1, ArrowUp: at - 1, Home: 0, End: buttons.length - 1 }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    event.stopPropagation();   // (not Next or Back: the keys belong to the bar while it has the keyboard)
    focusChapterSegment(buttons, clamp(target, 0, buttons.length - 1));
  }
  /** Makes segment `index` the bar's one Tab stop and gives it the keyboard. */
  function focusChapterSegment(buttons, index) {
    buttons.forEach((button, number) => { button.tabIndex = number === index ? 0 : -1; });
    buttons[index].focus();
  }

  /** The chapter titles in the bar (again after a title was changed in the Texts drawer). */
  function updateChapterBarTitles() {
    chapterBarButtons().forEach((button, index) => {
      button.setAttribute('aria-label', slideNumberText(index) + '. ' + slideSpokenName(scenes[index]));   // (its heading: the slides of one chapter differ)
      button.querySelector('.chapter-tip > span').textContent = titleOf(scenes[index]);
      button.thumbDrawn = false;   // (the picture is made again when the pointer next comes: a text may have changed)
      button.querySelector('.chapter-thumb').replaceChildren();
    });
  }

  /** Marks the current and the past segments of the chapter bar. */
  function updateChapterBar() {
    chapterBarButtons().forEach((button, index) => {
      button.classList.toggle('is-current', index === state.currentIndex);
      button.classList.toggle('is-past', talkPosition(index) < talkPosition(state.currentIndex));   // (along the route when one is chosen)
      if (index === state.currentIndex) button.setAttribute('aria-current', 'step'); else button.removeAttribute('aria-current');
    });
    // the Tab stop follows the slide (a backup slide has no segment: the last one), unless the keyboard is on the bar
    const buttons = chapterBarButtons();
    if (buttons.length && !chapterBar.contains(document.activeElement)) {
      const sequence = talkRoutes.sequence, stop = sequence ? (talkRoutes.positions.has(state.currentIndex) ? state.currentIndex : sequence[clamp(Math.floor(talkPosition(state.currentIndex)), 0, sequence.length - 1)]) : Math.min(Math.max(state.currentIndex, 0), buttons.length - 1);
      buttons.forEach((button, index) => { button.tabIndex = index === stop ? 0 : -1; });
    }
  }

  /* ---- Auto-hide: the bar and the mouse cursor disappear when not used ---- */
  let hideControlsTimer = null;
  let hideCursorTimer = null;

  /** True on a phone lying down, on a slide played by touch (a poll, a what-if...): the bar would cover its bottom rows, so it comes only when the finger asks. */
  function barWaitsForTap() {
    const scene = currentScene();
    return isTouchScreen() && innerWidth > innerHeight && innerHeight <= 500 && !!scene && !!scene.querySelector(PHONE_PLAY);
  }
  /** Shows the controls bar and hides it again after a while without use (`asked`: a finger or key asked for it; else a slide on which the bar waits for a tap keeps it hidden). */
  function showControlsBriefly(asked) {
    if (!asked && deck.classList.contains('is-idle') && barWaitsForTap()) return;
    deck.classList.remove('is-idle');
    clearTimeout(hideControlsTimer);
    hideControlsTimer = setTimeout(() => deck.classList.add('is-idle'), isTouchScreen() ? CONFIG.controls.touchHideAfterMs : CONFIG.controls.hideAfterMs);   // (a finger needs longer to reach them)
  }

  /** A tap on the middle of the slide (a phone or tablet): the bar goes away when it shows, and comes back when it is hidden. */
  function toggleControls() {
    if (deck.classList.contains('is-idle')) { showControlsBriefly(true); return; }
    clearTimeout(hideControlsTimer);
    deck.classList.add('is-idle');
  }

  /** Shows the mouse pointer and hides it again once it stops. */
  function showCursorBriefly() {
    deck.classList.remove('is-cursor-hidden');
    clearTimeout(hideCursorTimer);
    hideCursorTimer = setTimeout(() => deck.classList.add('is-cursor-hidden'), CONFIG.cursorHideAfterMs);
  }

  /** A moving mouse shows the pointer, and the controls bar near the bottom or after a deliberate move (not while pointing with the spotlight, laser or pen); both hide again after a while. */
  function setUpAutoHide() {
    let moved = 0, lastMove = 0;
    document.addEventListener('mousemove', event => {
      showCursorBriefly();
      moved = (event.timeStamp - lastMove > 300 ? 0 : moved) + Math.abs(event.movementX) + Math.abs(event.movementY);
      lastMove = event.timeStamp;
      const pointing = stage.classList.contains('is-spotlight') || stage.classList.contains('is-laser') || stage.classList.contains('is-inking');
      if (event.clientY > window.innerHeight - CONFIG.controls.wakeZonePx || (moved > CONFIG.controls.wakeMovePx && !pointing)) showControlsBriefly();
    }, { passive: true });
    showControlsBriefly();
    showCursorBriefly();
  }

  /* ---- Black (or white) screen and full screen ---- */
  function isBlank() { return deck.classList.contains('is-blank'); }
  /** True while the blank screen is white (W) rather than black. */
  function isWhite() { return deck.classList.contains('is-white'); }

  /** Black screen (white with `white`) on or off, in every window (and in the presenter's log). */
  function setBlank(on, white) {
    if (isBlank() !== !!on && !sync.isAudience) logPresenterEvent('blank', !!on);   // (the presenter view's log)
    showBlank(on, white);
    sendToPeer('blank', { on: !!on, white: !!on && !!white });
  }
  /** Shows the black or white screen here (a message, a snapshot, a resumed talk). */
  function showBlank(on, white) {
    deck.classList.toggle('is-blank', !!on);
    deck.classList.toggle('is-white', !!on && !!white);
  }

  /** Smallest and largest spotlight radius in stage pixels, from the % limits in CONFIG.pointer. */
  function spotlightRadiusMinPx() { return CONFIG.pointer.minSpotlightSizePercent / 100 * CONFIG.stage.height; }
  /** The largest spotlight radius, in stage pixels. */
  function spotlightRadiusMaxPx() { return CONFIG.pointer.maxSpotlightSizePercent / 100 * CONFIG.stage.height; }

  /* ---- Spotlight settings (Settings panel), saved in this browser ---- */
  const spotlightSettings = {
    /** The values written in the file (data-spotlight on the deck, see "Save a copy"), else CONFIG. */
    defaults() {
      const fromConfig = { sizePercent: CONFIG.pointer.spotlightSizePercent, dimPercent: CONFIG.pointer.spotlightDimPercent, followEnabled: false };
      return this.checked(parseJsonOr(deck.dataset.spotlight, {}), fromConfig);
    },
    /** The values saved in this browser, else the file's values. */
    current() { return this.checked(storage.read(CONFIG.storageKeys.spotlight) || {}, this.defaults()); },
    /** True when this browser keeps its own spotlight values. */
    hasBrowserValues() { return storage.read(CONFIG.storageKeys.spotlight) !== null; },
    /** Each value checked and kept within its limits; anything missing or wrong becomes the fallback's value. */
    checked(saved, defaults) {
      const { pointer } = CONFIG;
      const numberIn = (value, min, max, fallback) => Number.isFinite(value) ? clamp(Math.round(value), min, max) : fallback;
      return {
        sizePercent: numberIn(saved.sizePercent, pointer.minSpotlightSizePercent, pointer.maxSpotlightSizePercent, defaults.sizePercent),
        dimPercent: numberIn(saved.dimPercent, 0, pointer.maxSpotlightDimPercent, defaults.dimPercent),
        followEnabled: typeof saved.followEnabled === 'boolean' ? saved.followEnabled : defaults.followEnabled,
      };
    },
    /** Keeps changed spotlight values in this browser. */
    save(changes) { storage.write(CONFIG.storageKeys.spotlight, Object.assign(this.current(), changes)); },
    /** Forgets this browser's spotlight values: the file's apply again. */
    reset() { storage.write(CONFIG.storageKeys.spotlight, null); },
  };

  /* ---- Spotlight (L) and zoom (Z) ----
     Both follow the mouse over the slide; the mouse wheel or + / − make the circle or the
     zoom bigger or smaller. Esc turns them off, a new slide ends the zoom.
     Follow mode (a Settings option) shows the spotlight by itself while the mouse moves and
     hides it again when the mouse stops; only the window where you work (not the audience
     window) runs that timer, and it tells the audience window with followVisible. The
     position is kept in stage pixels (0-1600, 0-900), so it means the same spot in
     both windows: moving the mouse over the presenter view moves it on the projector. */
  const pointerTools = {
    spotlight: false,
    zoom: false,
    laser: false,                // the red laser dot, kept on with Ctrl+L
    laserHeld: false,            // ...or shown while Ctrl is held and the mouse moves over the slide
    x: CONFIG.stage.width / 2,
    y: CONFIG.stage.height / 2,
    spotlightRadius: 0,          // set from the settings by applySpotlightSettings()
    sizePercent: null,           // the start size it was set from, to notice when the setting changes
    dimPercent: CONFIG.pointer.spotlightDimPercent,
    followEnabled: false,        // setting: show the spotlight by itself while the mouse moves
    followVisible: false,          // ...and it is showing right now
    followTimer: null,
    zoomLevel: CONFIG.pointer.zoomLevel,
    sendPending: false,

    /** Spotlight, zoom or laser turned on with L / Z / Ctrl+L (what Esc turns off first). */
    isPinned() { return this.spotlight || this.zoom || this.laser; },
    /** Anything showing, including a follow spotlight (what the wheel and + / − resize). */
    isOn() { return this.spotlight || this.zoom || this.followVisible; },
    /** True while the spotlight is on or follows the moving mouse. */
    isSpotlightShown() { return this.spotlight || this.followVisible; },
    /** Reads the start size, darkness and "follow" setting (at start and when Settings change them). */
    applySpotlightSettings() {
      const settings = spotlightSettings.current();
      if (settings.sizePercent !== this.sizePercent) {   // keep a size made with the wheel or + / − unless the start size changed
        this.sizePercent = settings.sizePercent;
        this.spotlightRadius = settings.sizePercent / 100 * CONFIG.stage.height;
      }
      this.dimPercent = settings.dimPercent;
      this.followEnabled = settings.followEnabled && !sync.isAudience;
      if (!this.followEnabled) this.hideFollow();
      this.render();
      if (!sync.isAudience) { this.version = (this.version || 0) + 1; this.send(); }   // the audience window never decides the pointer state
    },
    /** "Show while the mouse moves": show it now and hide it again once the mouse stops. */
    showFollow() {
      this.followVisible = true;
      clearTimeout(this.followTimer);
      this.followTimer = setTimeout(() => { this.hideFollow(); this.changed(); }, CONFIG.pointer.followHideMs);
    },
    /** Hides the following spotlight. */
    hideFollow() {
      clearTimeout(this.followTimer);
      this.followVisible = false;
    },
    /** The spotlight on or off (L). */
    toggleSpotlight() { this.spotlight = !this.spotlight; this.changed(true); },
    /** The zoom on or off (Z). */
    toggleZoom() { this.zoom = !this.zoom; this.changed(true); },
    /** The laser dot kept on or off (Ctrl+L). */
    toggleLaser() { this.laser = !this.laser; this.changed(true); },
    /** Ctrl held (or let go) while the mouse moves: the laser dot shows only meanwhile. */
    holdLaser(held) {
      if (this.laserHeld === held) return;
      this.laserHeld = held;
      this.changed();
    },
    /** Esc: all off, in every window. */
    turnOff() {
      this.spotlight = false;
      this.zoom = false;
      this.laser = false;
      this.hideFollow();
      this.changed(true);
    },
    /** A new slide starts unzoomed (each window does this itself). */
    endZoom() {
      if (!this.zoom) return;
      this.zoom = false;
      this.render();
    },
    /** Draws it, tells the other window. deliberate: on/off or size (counts as a change that wins: apply), not the follow timer. */
    changed(deliberate) {
      if (deliberate) this.version = (this.version || 0) + 1;
      this.render();
      this.send();
      updatePresenterView();
    },
    /** Writes the state into CSS variables and classes on the stage (zoom: CSS section 4, spotlight: section 8). */
    render() {
      stage.classList.toggle('is-spotlight', this.isSpotlightShown());
      stage.style.setProperty('--spotlight-dim', this.dimPercent / 100);
      stage.classList.toggle('is-zoomed', this.zoom);
      stage.classList.toggle('is-laser', this.laser || this.laserHeld);
      if (this.laser || this.laserHeld) laserDot();
      stage.style.setProperty('--pointer-x', this.x + 'px');
      stage.style.setProperty('--pointer-y', this.y + 'px');
      stage.style.setProperty('--spotlight-radius', this.spotlightRadius + 'px');
      stage.style.setProperty('--zoom-level', this.zoom ? this.zoomLevel : 1);
      stage.style.setProperty('--zoom-x', this.x + 'px');
      stage.style.setProperty('--zoom-y', this.y + 'px');
    },
    /** Sends the state to the other window, at most once per screen frame. */
    send() {
      if (this.sendPending || sync.applyingRemoteMessage) return;
      this.sendPending = true;
      // at most once per frame; a window in the background gets no frames (or late ones): then after 50 ms
      const flush = () => {
        if (!this.sendPending) return;
        this.sendPending = false;
        sendToPeer('pointer', { spotlight: this.spotlight, followVisible: this.followVisible, zoom: this.zoom, laser: this.laser || this.laserHeld, x: this.x, y: this.y,
          spotlightRadius: this.spotlightRadius, dimPercent: this.dimPercent, zoomLevel: this.zoomLevel, version: this.version || 0 });
      };
      requestAnimationFrame(flush);
      setTimeout(flush, 50);
    },
    /** The state from the other window (never sent back). */
    apply(payload) {
      // two windows that change it at the same moment: the latest deliberate change (on/off, size, darkness) wins in both.
      // Each one counts up (version); an older state that crossed it does not change those; the same count: the presenter's
      // wins (no clock: windows may differ). Where the pointer is always follows.
      const version = Number(payload.version) || 0, mine = this.version || 0;
      const older = version < mine || (version === mine && !sync.isAudience && version > 0);
      const clampedOrFallback = (value, min, max, fallback) => Number.isFinite(value) ? clamp(value, min, max) : fallback;
      const { pointer } = CONFIG;
      if (!older) {
        this.version = version;
        this.spotlight = !!payload.spotlight;
        this.zoom = !!payload.zoom;
        this.laser = !!payload.laser;
        this.spotlightRadius = clampedOrFallback(payload.spotlightRadius, spotlightRadiusMinPx(), spotlightRadiusMaxPx(), this.spotlightRadius);
        this.dimPercent = clampedOrFallback(payload.dimPercent, 0, pointer.maxSpotlightDimPercent, this.dimPercent);
        this.zoomLevel = clampedOrFallback(payload.zoomLevel, pointer.minZoomLevel, pointer.maxZoomLevel, this.zoomLevel);
      }
      if (sync.isAudience) this.followVisible = !!payload.followVisible;   // only the presenter's follow timer counts
      this.x = clampedOrFallback(payload.x, 0, CONFIG.stage.width, this.x);
      this.y = clampedOrFallback(payload.y, 0, CONFIG.stage.height, this.y);
      this.render();
    },
    /** The mouse moved: follow it while it is over the slide. */
    onMouseMove(event) {
      if (!isOverSlide(event)) return;
      this.holdLaser(event.ctrlKey && !ink.mode);   // (Ctrl held: the laser dot while the mouse moves)
      if (!(this.isOn() || this.followEnabled || this.laser || this.laserHeld)) return;
      if (this.followEnabled && !this.isPinned()) this.showFollow();   // never over a pinned spotlight or a zoom
      this.moveTo(event.clientX, event.clientY);
    },
    /** Puts the spotlight, zoom or laser at a point of the window (the mouse's place, or a finger's) and tells the other window. */
    moveTo(clientX, clientY) {
      const box = stage.getBoundingClientRect();
      this.x = clamp((clientX - box.left) / box.width * CONFIG.stage.width, 0, CONFIG.stage.width);
      this.y = clamp((clientY - box.top) / box.height * CONFIG.stage.height, 0, CONFIG.stage.height);
      this.render();
      this.send();
    },
    /** Mouse wheel over the slide: bigger or smaller zoom (or spotlight circle when not zoomed). */
    onWheel(event) {
      if (!this.isOn() || !isOverSlide(event)) return;
      if (event.ctrlKey || event.deltaY === 0) return;   // browser zoom (Ctrl+wheel, pinch) and sideways scrolling stay as they are
      event.preventDefault();
      // one wheel click (deltaY 100) is one wheelFactor step; a trackpad sends many small steps
      this.resize(clamp(-event.deltaY / 100, -1, 1));
    },
    /** Bigger (steps > 0) or smaller: the zoom when zoomed, otherwise the spotlight circle. */
    resize(steps) {
      if (!this.isOn()) return;
      const { pointer } = CONFIG;
      const factor = Math.pow(pointer.wheelFactor, steps);
      if (this.followVisible) this.showFollow();   // keep a "follow" spotlight visible while resizing
      if (this.zoom) this.zoomLevel = clamp(this.zoomLevel * factor, pointer.minZoomLevel, pointer.maxZoomLevel);
      else this.spotlightRadius = clamp(this.spotlightRadius * factor, spotlightRadiusMinPx(), spotlightRadiusMaxPx());
      this.version = (this.version || 0) + 1;   // a deliberate change (apply)
      this.render();
      this.send();
    },
  };

  /** The red laser dot on the stage (made once; the mouse's laser and a Logitech Spotlight's share it). */
  function laserDot() {
    let dot = stage.querySelector(':scope > .device-laser');
    if (!dot) { dot = document.createElement('div'); dot.className = 'device-laser'; dot.setAttribute('aria-hidden', 'true'); stage.appendChild(dot); }
    return dot;
  }

  /* ---- Pen and highlighter while presenting (D, H; X wipes the slide; Esc stops drawing) ----
     Lines drawn on the slide with the mouse, a pen or a finger, as in PowerPoint's slide show. They belong to the slide
     and the click they were drawn on (back there: they are there again; a click before it hides them). The presenting window
     keeps them in this browser (IndexedDB `<deck id>-deck-ink`, one record per slide name), so a reload keeps them until
     More › Clear all drawings. Both windows show them (the 'ink' message: the lines of one slide). They are not in the file
     unless the editor's Keep drawings in the file writes them there (an `svg.ink-kept[data-ink]` layer in the slide). */
  const INK_KINDS = ['pen', 'highlighter'];
  const INK_MAX_POINTS = 4000;   // per line (a very long scribble stops growing)
  const INK_PEN_REST_MS = 1500;   // after the pen was on the glass this long ago, a finger draws again (a palm rests there while writing)

  /** The drawn lines of a message or of this browser's store, checked: only lines of the two kinds, points on the slide, a click step. */
  function inkLines(list) {
    return (Array.isArray(list) ? list : []).filter(line => line && INK_KINDS.includes(line.kind) && Array.isArray(line.points))
      .map(line => ({ kind: line.kind, step: Math.max(0, Math.round(Number(line.step)) || 0),
        points: line.points.slice(0, INK_MAX_POINTS).filter(point => Array.isArray(point) && Number.isFinite(point[0]) && Number.isFinite(point[1]))
          .map(([x, y]) => [clamp(x, 0, CONFIG.stage.width), clamp(y, 0, CONFIG.stage.height)]) }));
  }
  /** True when a pointer event belongs to the line: the pointer drawing it, else a first finger, mouse or pen (no second finger, no palm while the pen writes). */
  function inkTakes(event, drawingPointer, penAt) {
    if (drawingPointer !== null) return event.pointerId === drawingPointer;
    return event.isPrimary !== false && !(event.button > 0) && !(event.pointerType === 'touch' && event.timeStamp - penAt < INK_PEN_REST_MS);
  }
  /** The SVG path of one drawn line: "M x y L x y …" (one point: a line of no length, so its round end shows as a dot). */
  function inkPathData(points) {
    if (!points.length) return '';
    return 'M' + points[0].join(' ') + (points.length > 1 ? points.slice(1).map(point => ' L' + point.join(' ')).join('') : ' l0 0');
  }
  /** Drawn lines as SVG paths, each with the class of its kind. */
  function inkPathsHtml(lines) { return lines.map(line => '<path class="ink-' + line.kind + '" d="' + inkPathData(line.points) + '"/>').join(''); }
  /** A slide's drawn lines as one SVG layer over the slide (`attributes`: its class and marks). */
  function inkSvgHtml(lines, attributes) {
    return '<svg ' + attributes + ' viewBox="0 0 ' + CONFIG.stage.width + ' ' + CONFIG.stage.height + '" aria-hidden="true">' + inkPathsHtml(lines) + '</svg>';
  }

  const ink = {
    mode: '',               // 'pen', 'highlighter' or '' (not drawing)
    strokes: new Map(),     // slide index -> [{ kind, step, points: [[x, y], …] }] in stage pixels
    layer: null,
    drawing: null,          // the line being drawn now
    pointer: null,          // the pointer id that draws it (a second finger or a palm is left out)
    penAt: -Infinity,       // when a pen last touched (event time): fingers wait a moment after it
    sendPending: false,
    db: null,               // the promise of this browser's store (null: not opened yet)

    /** Makes the pen layer over the slide and its pointer events, and brings back the lines kept in this browser. */
    setUp() {
      const layer = this.layer = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      layer.setAttribute('class', 'ink-layer');
      layer.setAttribute('viewBox', '0 0 ' + CONFIG.stage.width + ' ' + CONFIG.stage.height);
      layer.setAttribute('aria-hidden', 'true');
      stage.appendChild(layer);
      layer.addEventListener('pointerdown', event => this.start(event));
      layer.addEventListener('pointermove', event => this.move(event));
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(type => layer.addEventListener(type, event => this.end(event)));
      this.restore();
    },
    /** D / H or the ✎ button: that tool on, or off again. The zoom ends, in both windows (lines go where the slide is). */
    toggle(mode) {
      this.mode = this.mode === mode ? '' : mode;
      if (this.mode && pointerTools.zoom) { pointerTools.zoom = false; pointerTools.changed(true); }
      this.render();
      const highlighter = this.mode === 'pen' && isTouchScreen() ? { label: ui('keys.highlighter'), run: () => this.toggle('highlighter') } : null;   // (a finger has no H key)
      if (this.chipShows()) return;   // (the presenter view's chip says it, over the slide)
      if (this.mode) presenterHint(ui(this.mode === 'pen' ? 'toast.penOn' : 'toast.highlighterOn'), highlighter);
      else this.offToast();
    },
    /** True in the presenter view's own window with a keyboard: its chip over the slide names the drawing tool, so no message is shown (a finger keeps the message: its Highlighter and Wipe buttons). */
    chipShows() { return !!presenter.panel && !sync.isAudience && !isTouchScreen(); },
    /** "Drawing off", with a Wipe button when this slide has lines (a finger has no X key). */
    offToast() {
      presenterHint(ui('toast.inkOff'), this.shown().length ? { label: ui('toast.inkWipeAction'), run: () => this.wipe() } : null);
    },
    /** Esc: drawing stops (the lines stay). True when it was on. */
    stop() {
      if (!this.mode) return false;
      this.mode = '';
      this.end();
      this.render();
      if (this.shown().length && !this.chipShows()) this.offToast();   // (Esc says it only when lines are on the slide, with their Wipe button: with nothing drawn the pen button already shows it, and the toast would sit on the notes while sheets close)
      return true;
    },
    /** X: the lines on this slide go. */
    wipe() {
      if (!(this.strokes.get(state.currentIndex) || []).length) return;
      this.strokes.delete(state.currentIndex);
      this.render();
      this.send();
      this.keep(state.currentIndex);
      presenterHint(ui('toast.inkWiped'));
    },
    /** True when some slide has lines. */
    any() { return this.strokes.size > 0; },
    /** The lines of the slide on screen that its click shows (a line drawn on a later click waits for it). */
    shown() { return (this.strokes.get(state.currentIndex) || []).filter(line => line.step <= state.step); },
    /** The lines of every slide by slide name (the editor's Keep drawings in the file). */
    byName() { return new Map(Array.from(this.strokes, ([index, lines]) => [scenes[index].dataset.name, lines])); },
    /** Where a pointer event is on the stage, in stage pixels (to a tenth). */
    point(event) {
      const box = stage.getBoundingClientRect();
      return [clamp(Math.round((event.clientX - box.left) / box.width * CONFIG.stage.width * 10) / 10, 0, CONFIG.stage.width),
        clamp(Math.round((event.clientY - box.top) / box.height * CONFIG.stage.height * 10) / 10, 0, CONFIG.stage.height)];
    },
    /** Starts a line where the pen or highlighter touches. */
    start(event) {
      if (event.pointerType === 'pen') this.penAt = event.timeStamp;
      if (!this.mode) return;
      event.preventDefault();
      if (!inkTakes(event, this.pointer, this.penAt)) return;
      this.pointer = event.pointerId;
      try { this.layer.setPointerCapture(event.pointerId); } catch (error) { /* a pointer that is gone already */ }
      this.drawing = { kind: this.mode, step: state.step, points: [this.point(event)] };
      if (!this.strokes.has(state.currentIndex)) this.strokes.set(state.currentIndex, []);
      this.strokes.get(state.currentIndex).push(this.drawing);
      this.render();
      this.send();
    },
    /** Adds a point to the line being drawn. */
    move(event) {
      if (event.pointerType === 'pen') this.penAt = event.timeStamp;
      if (!this.drawing || this.drawing.points.length >= INK_MAX_POINTS || !inkTakes(event, this.pointer, this.penAt)) return;
      const next = this.point(event), last = this.drawing.points[this.drawing.points.length - 1];
      if (Math.hypot(next[0] - last[0], next[1] - last[1]) < 2) return;   // (a line, not thousands of dots)
      this.drawing.points.push(next);
      this.render();
      this.send();
    },
    /** Ends the line being drawn (by its own pointer, or Esc without one), sends the lines to the other window and keeps them in this browser. */
    end(event) {
      if (!this.drawing || (event && !inkTakes(event, this.pointer, this.penAt))) return;
      this.drawing = null;
      this.pointer = null;
      this.send();
      this.keep(state.currentIndex);
    },
    /** Draws the lines of the slide and click that are on; the layer takes the mouse only while a tool is on. */
    render() {
      if (!this.layer) return;
      stage.classList.toggle('is-inking', !!this.mode);
      stage.dataset.ink = this.mode;
      const button = byId('btnPen');
      if (button) button.setAttribute('aria-pressed', String(!!this.mode));
      this.layer.innerHTML = inkPathsHtml(this.shown());
    },
    /** The lines of this slide to the other window, at most once a frame. */
    send() {
      if (this.sendPending || sync.applyingRemoteMessage) return;
      this.sendPending = true;
      const flush = () => {
        if (!this.sendPending) return;
        this.sendPending = false;
        sendToPeer('ink', { slideIndex: state.currentIndex, strokes: this.strokes.get(state.currentIndex) || [] });
      };
      requestAnimationFrame(flush);
      setTimeout(flush, 50);
    },
    /** A new audience window: the lines of every slide (it starts without any). */
    sendAll() { this.strokes.forEach((strokes, slideIndex) => sendToPeer('ink', { slideIndex, strokes })); },
    /** The lines of a slide from the other window. */
    apply(payload) {
      const index = Number(payload.slideIndex);
      if (!Number.isInteger(index) || index < 0 || index >= scenes.length) return;
      if (this.drawing && index === state.currentIndex) return;   // (drawing here now: this window's lines win)
      const lines = inkLines(payload.strokes);
      if (lines.length) this.strokes.set(index, lines); else this.strokes.delete(index);
      if (index === state.currentIndex) this.render();
      this.keep(index);
    },
    /** This browser's store of the drawings, opened once (resolves to null where the browser has none). */
    store() {
      if (!this.db) this.db = openIdb('deck-ink', 1, { slides: {} }).catch(() => null);
      return this.db;
    },
    /** Keeps the lines of slide `index` in this browser (the presenting window only: the audience window gets them from it). */
    keep(index) {
      if (sync.isAudience) return;
      const name = scenes[index].dataset.name, lines = this.strokes.get(index);
      this.store().then(db => db && idbRun(db, 'slides', 'readwrite', store => (lines ? store.put(lines, name) : store.delete(name)))).catch(() => {});
    },
    /** After a reload: the lines kept in this browser come back, in both windows. */
    async restore() {
      if (sync.isAudience) return;
      const db = await this.store();
      if (!db) return;
      try {
        const names = await idbRun(db, 'slides', 'readonly', store => store.getAllKeys()), lists = await idbRun(db, 'slides', 'readonly', store => store.getAll());
        names.forEach((name, at) => {
          const index = scenes.findIndex(scene => scene.dataset.name === name), lines = inkLines(lists[at]);
          if (index >= 0 && lines.length && !this.strokes.has(index)) this.strokes.set(index, lines);
        });
      } catch (error) { return; }   // (a store this browser cannot read: the talk starts without them)
      this.render();
      this.sendAll();
    },
    /** A copy of the lines of every slide, by slide name (what Keep drawings in the file took: its Undo gives them back). */
    taken() { return Array.from(this.strokes, ([index, lines]) => [scenes[index].dataset.name, lines.map(line => ({ kind: line.kind, step: line.step, points: line.points.slice() }))]); },
    /** Lines taken before (taken()) come back on their slides, in both windows and in this browser. */
    bringBack(list) {
      list.forEach(([name, lines]) => {
        const index = scenes.findIndex(scene => scene.dataset.name === name);
        if (index < 0) return;
        this.strokes.set(index, inkLines(lines));
        sendToPeer('ink', { slideIndex: index, strokes: this.strokes.get(index) });
        this.keep(index);
      });
      this.render();
    },
    /** The lines of every slide go, in both windows and in this browser. */
    forget() {
      const indexes = Array.from(this.strokes.keys());
      this.strokes.clear();
      indexes.forEach(slideIndex => sendToPeer('ink', { slideIndex, strokes: [] }));
      this.store().then(db => db && idbRun(db, 'slides', 'readwrite', store => store.clear())).catch(() => {});
      this.render();
    },
    /** More › Clear all drawings (asked first). */
    clearAll() {
      if (!this.any()) { presenterHint(ui('toast.inkNone')); return; }
      if (!askToConfirm(ui('confirm.inkClearAll'))) return;
      this.forget();
      presenterHint(ui('toast.inkCleared'));
    },
    /** More › Save drawings as a PDF: every slide in its end state with its lines, through the print window. */
    printPdf() {
      if (!this.any()) { presenterHint(ui('toast.inkNone')); return; }
      printSlides(false, undefined, true);
    },
  };

  /** True when the mouse is over the slide. Without the presenter view the whole window counts;
      in the presenter view only the large slide on the left. */
  function isOverSlide(event) {
    if (settingsPanel.isOpen() || editorIsOpen()) return false;
    if (!presenter.panel) return true;
    return presenter.panel.querySelector('.presenter-main').contains(event.target) && !event.target.closest('.qa-layer');   // (not over the private search)
  }

  /** Sets up the pen layer and the mouse and wheel of the spotlight and zoom. */
  function setUpPointerTools() {
    ink.setUp();
    document.addEventListener('mousemove', event => pointerTools.onMouseMove(event), { passive: true });
    document.addEventListener('wheel', event => pointerTools.onWheel(event), { passive: false });
    document.addEventListener('keyup', event => { if (event.key === 'Control') pointerTools.holdLaser(false); });   // (Ctrl let go: the held laser dot goes)
    window.addEventListener('blur', () => pointerTools.holdLaser(false));
  }

  /** Full screen on or off. */
  function toggleFullscreen() {
    try {
      if (document.fullscreenElement) {
        const leaving = document.exitFullscreen();
        if (leaving && leaving.catch) leaving.catch(() => {});
      }
      else if (root.requestFullscreen) {
        const request = root.requestFullscreen();
        if (request && request.catch) request.catch(() => {});
      }
    } catch (e) { /* not allowed here */ }
  }

  /** Animations on or off when the computer asks for reduced motion, in both windows. */
  function toggleForcedMotion() {
    setForceMotion(!isMotionForced());
    sendToPeer('motion', { on: isMotionForced() });
    if (!sync.isAudience) showToast(motion.reduced ? ui('toast.animationsOff') : ui('toast.animationsOn'));
  }

