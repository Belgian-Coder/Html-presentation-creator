  /* ===========================================================================
     9. CONTROLS BAR AND INPUT
     =========================================================================== */

  /** One segment per slide in the bottom bar, with the chapter title on hover.
      In the presenter view a marker shows where the time plan says we should be. */
  const paceMarker = document.createElement('span');

  function chapterBarButtons() { return Array.from(chapterBar.querySelectorAll('button')); }

  function buildChapterBar() {
    scenes.slice(0, mainSlideCount).forEach((scene, index) => {   // backup slides get no segment
      const button = document.createElement('button');
      const tip = document.createElement('span');
      const number = document.createElement('b');
      button.setAttribute('role', 'tab');
      button.tabIndex = -1;   // one Tab stop for the whole bar (the current slide's segment); the arrow keys move along it
      tip.className = 'chapter-tip';
      number.textContent = index + 1;
      tip.append(number, document.createElement('span'));
      button.appendChild(tip);
      button.addEventListener('click', () => { button.blur(); goToSlide(index); });
      chapterBar.appendChild(button);
    });
    paceMarker.className = 'pace-marker';
    paceMarker.setAttribute('aria-hidden', 'true');
    chapterBar.appendChild(paceMarker);
    chapterBar.addEventListener('keydown', onChapterBarKey);
    updateChapterBarTitles();
  }

  /** The keyboard on the chapter bar: arrows, Home and End move along the segments (Enter or Space goes there).
      PageDown / PageUp (a remote) still change the slide. */
  function onChapterBarKey(event) {
    const buttons = talkRoutes.sequence ? talkRoutes.sequence.map(index => chapterBarButtons()[index]) : chapterBarButtons();   // (a route: its segments, in its order)
    const at = buttons.indexOf(document.activeElement);
    if (at < 0 || event.ctrlKey || event.altKey || event.metaKey) return;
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
      button.setAttribute('aria-label', slideNumberText(index) + '. ' + titleOf(scenes[index]));
      button.querySelector('.chapter-tip span').textContent = titleOf(scenes[index]);
    });
  }

  function updateChapterBar() {
    chapterBarButtons().forEach((button, index) => {
      button.classList.toggle('is-current', index === state.currentIndex);
      button.classList.toggle('is-past', talkPosition(index) < talkPosition(state.currentIndex));   // (along the route when one is chosen)
      button.setAttribute('aria-selected', index === state.currentIndex ? 'true' : 'false');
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

  function showControlsBriefly() {
    deck.classList.remove('is-idle');
    clearTimeout(hideControlsTimer);
    hideControlsTimer = setTimeout(() => deck.classList.add('is-idle'), CONFIG.controls.hideAfterMs);
  }

  function showCursorBriefly() {
    deck.classList.remove('is-cursor-hidden');
    clearTimeout(hideCursorTimer);
    hideCursorTimer = setTimeout(() => deck.classList.add('is-cursor-hidden'), CONFIG.cursorHideAfterMs);
  }

  function setUpAutoHide() {
    document.addEventListener('mousemove', event => {
      showCursorBriefly();
      if (event.clientY > window.innerHeight - CONFIG.controls.wakeZonePx) showControlsBriefly();
    }, { passive: true });
    document.addEventListener('touchstart', showControlsBriefly, { passive: true });
    showControlsBriefly();
    showCursorBriefly();
  }

  /* ---- Black screen and full screen ---- */
  function isBlank() { return deck.classList.contains('is-blank'); }

  function setBlank(on) {
    if (isBlank() !== !!on && !sync.isAudience) logPresenterEvent('blank', !!on);   // (the presenter view's log, round 23A)
    deck.classList.toggle('is-blank', on);
    sendToPeer('blank', { on });
  }

  /** Smallest and largest spotlight radius in stage pixels, from the % limits in CONFIG.pointer. */
  function spotlightRadiusMinPx() { return CONFIG.pointer.minSpotlightSizePercent / 100 * CONFIG.stage.height; }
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
    save(changes) { storage.write(CONFIG.storageKeys.spotlight, Object.assign(this.current(), changes)); },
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

    /** Spotlight or zoom turned on with L / Z (what Esc turns off first). */
    isPinned() { return this.spotlight || this.zoom; },
    /** Anything showing, including a follow spotlight (what the wheel and + / − resize). */
    isOn() { return this.isPinned() || this.followVisible; },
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
    hideFollow() {
      clearTimeout(this.followTimer);
      this.followVisible = false;
    },
    toggleSpotlight() { this.spotlight = !this.spotlight; this.changed(true); },
    toggleZoom() { this.zoom = !this.zoom; this.changed(true); },
    /** Esc: both off, in both windows. */
    turnOff() {
      this.spotlight = false;
      this.zoom = false;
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
        sendToPeer('pointer', { spotlight: this.spotlight, followVisible: this.followVisible, zoom: this.zoom, x: this.x, y: this.y,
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
      if (!(this.isOn() || this.followEnabled) || !isOverSlide(event)) return;
      if (this.followEnabled && !this.isPinned()) this.showFollow();   // never over a pinned spotlight or a zoom
      const box = stage.getBoundingClientRect();
      this.x = clamp((event.clientX - box.left) / box.width * CONFIG.stage.width, 0, CONFIG.stage.width);
      this.y = clamp((event.clientY - box.top) / box.height * CONFIG.stage.height, 0, CONFIG.stage.height);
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

  /* ---- Pen and highlighter while presenting (D, H; X wipes the slide; Esc stops drawing) ----
     Lines drawn on the slide with the mouse, a pen or a finger, as in PowerPoint's slide show. They belong to the slide
     they were drawn on (back on that slide: they are there again) and to this talk only: never saved. Both windows show
     them (the 'ink' message: the lines of one slide). */
  const INK_KINDS = ['pen', 'highlighter'];
  const INK_MAX_POINTS = 4000;   // per line (a very long scribble stops growing)
  const ink = {
    mode: '',               // 'pen', 'highlighter' or '' (not drawing)
    strokes: new Map(),     // slide index -> [{ kind, points: [[x, y], …] }] in stage pixels
    layer: null,
    drawing: null,          // the line being drawn now
    sendPending: false,

    setUp() {
      const layer = this.layer = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      layer.setAttribute('class', 'ink-layer');
      layer.setAttribute('viewBox', '0 0 ' + CONFIG.stage.width + ' ' + CONFIG.stage.height);
      layer.setAttribute('aria-hidden', 'true');
      stage.appendChild(layer);
      layer.addEventListener('pointerdown', event => this.start(event));
      layer.addEventListener('pointermove', event => this.move(event));
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(type => layer.addEventListener(type, () => this.end()));
    },
    /** D / H or the ✎ button: that tool on, or off again. The zoom ends, in both windows (lines go where the slide is). */
    toggle(mode) {
      this.mode = this.mode === mode ? '' : mode;
      if (this.mode && pointerTools.zoom) { pointerTools.zoom = false; pointerTools.changed(true); }
      this.render();
      showToast(this.mode ? ui(this.mode === 'pen' ? 'toast.penOn' : 'toast.highlighterOn') : ui('toast.inkOff'));
    },
    /** Esc: drawing stops (the lines stay). True when it was on. */
    stop() {
      if (!this.mode) return false;
      this.mode = '';
      this.end();
      this.render();
      showToast(ui('toast.inkOff'));
      return true;
    },
    /** X: the lines on this slide go. */
    wipe() {
      if (!(this.strokes.get(state.currentIndex) || []).length) return;
      this.strokes.delete(state.currentIndex);
      this.render();
      this.send();
      showToast(ui('toast.inkWiped'));
    },
    point(event) {
      const box = stage.getBoundingClientRect();
      return [clamp(Math.round((event.clientX - box.left) / box.width * CONFIG.stage.width * 10) / 10, 0, CONFIG.stage.width),
        clamp(Math.round((event.clientY - box.top) / box.height * CONFIG.stage.height * 10) / 10, 0, CONFIG.stage.height)];
    },
    start(event) {
      if (!this.mode || event.button > 0) return;
      event.preventDefault();
      try { this.layer.setPointerCapture(event.pointerId); } catch (error) { /* a pointer that is gone already */ }
      this.drawing = { kind: this.mode, points: [this.point(event)] };
      if (!this.strokes.has(state.currentIndex)) this.strokes.set(state.currentIndex, []);
      this.strokes.get(state.currentIndex).push(this.drawing);
      this.render();
      this.send();
    },
    move(event) {
      if (!this.drawing || this.drawing.points.length >= INK_MAX_POINTS) return;
      const next = this.point(event), last = this.drawing.points[this.drawing.points.length - 1];
      if (Math.hypot(next[0] - last[0], next[1] - last[1]) < 2) return;   // (a line, not thousands of dots)
      this.drawing.points.push(next);
      this.render();
      this.send();
    },
    end() {
      if (!this.drawing) return;
      this.drawing = null;
      this.send();
    },
    /** Draws the lines of the slide that is on; the layer takes the mouse only while a tool is on. */
    render() {
      if (!this.layer) return;
      stage.classList.toggle('is-inking', !!this.mode);
      stage.dataset.ink = this.mode;
      const button = byId('btnPen');
      if (button) button.setAttribute('aria-pressed', String(!!this.mode));
      const lines = this.strokes.get(state.currentIndex) || [];
      this.layer.innerHTML = lines.map(line => '<polyline class="ink-' + line.kind + '" points="' + line.points.map(point => point.join(',')).join(' ') + '"/>').join('');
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
    /** The lines of a slide from the other window (checked: only lines of the two kinds, numbers on the slide). */
    apply(payload) {
      const index = Number(payload.slideIndex);
      if (!Number.isInteger(index) || index < 0 || index >= scenes.length) return;
      const lines = (Array.isArray(payload.strokes) ? payload.strokes : []).filter(line => line && INK_KINDS.includes(line.kind) && Array.isArray(line.points))
        .map(line => ({ kind: line.kind, points: line.points.slice(0, INK_MAX_POINTS).filter(point => Array.isArray(point) && Number.isFinite(point[0]) && Number.isFinite(point[1]))
          .map(([x, y]) => [clamp(x, 0, CONFIG.stage.width), clamp(y, 0, CONFIG.stage.height)]) }));
      if (this.drawing && index === state.currentIndex) return;   // (drawing here now: this window's lines win)
      if (lines.length) this.strokes.set(index, lines); else this.strokes.delete(index);
      if (index === state.currentIndex) this.render();
    },
  };

  /** True when the mouse is over the slide. Without the presenter view the whole window counts;
      in the presenter view only the large slide on the left. */
  function isOverSlide(event) {
    if (settingsPanel.isOpen() || editorIsOpen()) return false;
    if (!presenter.panel) return true;
    return presenter.panel.querySelector('.presenter-main').contains(event.target) && !event.target.closest('.qa-layer');   // (not over the private search)
  }

  function setUpPointerTools() {
    ink.setUp();
    document.addEventListener('mousemove', event => pointerTools.onMouseMove(event), { passive: true });
    document.addEventListener('wheel', event => pointerTools.onWheel(event), { passive: false });
  }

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

  function toggleForcedMotion() {
    setForceMotion(!isMotionForced());
    sendToPeer('motion', { on: isMotionForced() });
    if (!sync.isAudience) showToast(motion.reduced ? ui('toast.animationsOff') : ui('toast.animationsOn'));
  }

  /* ---- Where the keyboard goes back to when Settings or the editor closes ----
     Buttons drop focus after a click (below), so the control is noted first. Pressed with the keyboard (Tab, then
     Enter), it gets the focus back; else (a mouse click, or a key such as S or E) the slides get it (the deck: it
     takes no Space or Enter of its own, so a clicker goes on as before). */
  const focusReturn = {
    pressed: null,   // the control just pressed with the keyboard
    pressedAt: 0,    // when (only a press of the last second counts: an old one would send Space to that button later)
    origin: null,    // a control the keyboard goes back to when none had it (a window opened from a menu item: its menu button; round 29B)
    /** Notes a pressed control, when the keyboard pressed it (a mouse click shows no focus ring). */
    note(button) { this.pressed = button && button.matches(':focus-visible') ? button : null; this.pressedAt = performance.now(); },
    /** The control to go back to later: the focused one (outside `inside`), else the one just noted. */
    take(inside) {
      const active = document.activeElement;
      const origin = this.origin && this.origin.isConnected && this.origin.getClientRects().length ? this.origin : null;   // (a menu item ran: its menu button, whatever still holds the focus)
      const recent = performance.now() - this.pressedAt < 1000 ? this.pressed : null;   // (the press that opened it, not one from earlier)
      const target = origin || (active && active !== document.body && !(inside && inside.contains(active)) ? active : recent);
      this.pressed = null;
      return target;
    },
    /** Puts the keyboard back on `target`; when it is gone, hidden or disabled, on the slides (in the editor: nowhere). */
    restore(target) {
      if (target && target.isConnected && target.getClientRects().length && !target.closest('[hidden], [inert]') && !target.disabled) {
        target.focus({ preventScroll: true });
        return;
      }
      if (editorIsOpen()) { if (document.activeElement) document.activeElement.blur(); return; }   // (the editor's keys need no focus)
      if (!deck.hasAttribute('tabindex')) deck.tabIndex = -1;   // (focusable from the script only, never by Tab)
      deck.focus({ preventScroll: true });
    },
  };

  /* ---- One lifecycle for every window that takes the keyboard (round 37B) ----
     The second-audience window, the notebook, the check windows and the editor's window all use it. `wire` once, when the
     window is made: Tab stays inside it and, with `onEscape`, the window owns the keys (Esc closes it, no slide key fires).
     `show` opens it: the rest of the page goes inert, the keyboard goes in (`focus`). `hide` gives the page and the
     keyboard back, to where it was when the window opened. */
  const modalWindow = {
    returns: new WeakMap(),   // window -> the control the keyboard goes back to
    behind: new WeakMap(),    // window -> what it made inert
    wire(element, onEscape) {
      element.setAttribute('role', 'dialog');
      element.setAttribute('aria-modal', 'true');
      element.addEventListener('keydown', event => {
        if (event.key === 'Tab') trapTab(element, event);
        if (!onEscape) return;
        event.stopPropagation();
        if (event.key === 'Escape') { event.preventDefault(); onEscape(); }
      });
    },
    show(element, focus) {
      if (element.hidden) {
        this.returns.set(element, focusReturn.take(element));
        element.hidden = false;
        const behind = Array.from(element.parentNode.children).filter(node => node !== element && !node.inert && !/^(SCRIPT|STYLE|TEMPLATE)$/.test(node.tagName));
        behind.forEach(node => { node.inert = true; });
        this.behind.set(element, behind);
      }
      if (focus) focus.focus({ preventScroll: true });
    },
    hide(element) {
      const active = document.activeElement, lost = !active || active === document.body || element.contains(active);   // (a keyboard that moved on stays there)
      element.hidden = true;
      (this.behind.get(element) || []).forEach(node => { node.inert = false; });
      this.behind.delete(element);
      const back = this.returns.get(element);
      this.returns.delete(element);
      if (lost) focusReturn.restore(back);
    },
  };

  /* ---- Buttons: they drop focus after a click, so a clicker's Space/Enter never fires them twice ---- */
  function setUpButtons() {
    const onClick = (id, action) => byId(id).addEventListener('click', event => { focusReturn.note(event.currentTarget); event.currentTarget.blur(); action(); });
    onClick('btnNext', goNext);
    onClick('btnPrevious', goBack);
    onClick('btnFullscreen', toggleFullscreen);
    onClick('btnPresenter', openPresenterView);
    onClick('btnPen', () => ink.toggle('pen'));
    onClick('btnCaptions', () => mediaCaptions.toggle());
    onClick('btnSettings', () => settingsPanel.open());
    onClick('btnEditor', () => { if (hasEditor()) editor.open(); });
    byId('slideCounter').addEventListener('click', event => slideJump.toggle(event.currentTarget));   // the list of all slides (below)
  }

  /* ---- The slide list: the counter ("4 / 16") opens a list of every slide, large rows to click or to pick with the
     arrow keys and Enter (the chapter bar's segments get narrow with many slides). Esc closes it. ---- */
  const slideJump = {
    element: null,
    opener: null,
    isOpen() { return !!this.element && !this.element.hidden; },
    toggle(opener) { if (this.isOpen()) this.close(); else this.open(opener); },
    /** Builds the list again (titles may have changed) and puts the keyboard on the slide on screen. */
    open(opener) {
      this.opener = opener;
      this.byKeyboard = !!opener && opener.matches(':focus-visible');   // (closing gives the keyboard back to it then)
      if (!this.element) {
        this.element = document.createElement('div');
        this.element.className = 'slide-jump';
        this.element.setAttribute('role', 'dialog');
        this.element.addEventListener('keydown', event => this.onKey(event));
        this.element.addEventListener('focusout', event => { if (this.isOpen() && !this.element.contains(event.relatedTarget) && event.relatedTarget !== this.opener) this.close(true); });
        deck.appendChild(this.element);
      }
      this.element.setAttribute('aria-label', ui('controls.slideList'));
      const list = document.createElement('ol');
      talkRoutes.listOrder().forEach(index => {   // (a route: its slides first, then the ones it leaves out, faint)
        const scene = scenes[index];
        const item = document.createElement('li');
        const button = document.createElement('button');
        button.type = 'button';
        button.classList.toggle('is-off-route', talkRoutes.isLeftOut(index));
        button.innerHTML = '<b></b><span></span>';
        button.querySelector('b').textContent = slideCounterText(index).split(' / ')[0];
        button.querySelector('span').textContent = titleOf(scene);
        if (index === state.currentIndex) button.setAttribute('aria-current', 'true');
        // (then the keyboard is on the slides, as after the bar's other buttons: a clicker's Space or Enter goes on)
        button.addEventListener('click', () => { this.close(true); goToSlide(index); focusReturn.restore(null); });
        item.appendChild(button);
        list.appendChild(item);
      });
      this.element.replaceChildren(list);
      this.element.hidden = false;
      if (opener) opener.setAttribute('aria-expanded', 'true');
      const current = list.querySelector('[aria-current]') || list.querySelector('button');
      if (current) { current.scrollIntoView({ block: 'center' }); current.focus({ preventScroll: true }); }
    },
    /** Closes the list; the keyboard goes back to the counter (not when it already went elsewhere). */
    close(focusMoved) {
      if (!this.isOpen()) return;
      this.element.hidden = true;
      if (this.opener) this.opener.setAttribute('aria-expanded', 'false');
      if (!focusMoved && this.opener && this.byKeyboard) this.opener.focus({ preventScroll: true });
      else if (!focusMoved) focusReturn.restore(null);
    },
    /** Up, Down, Home, End move along the list; Enter or Space go; Esc and Tab close. The slides' keys wait meanwhile. */
    onKey(event) {
      const buttons = Array.from(this.element.querySelectorAll('button'));
      const at = buttons.indexOf(document.activeElement);
      const target = { ArrowDown: at + 1, ArrowRight: at + 1, ArrowUp: at - 1, ArrowLeft: at - 1, Home: 0, End: buttons.length - 1 }[event.key];
      if (event.key === 'PageDown' || event.key === 'PageUp') { this.close(); return; }   // a remote: the list goes, the talk goes on
      if (event.key === 'Escape' || event.key === 'Tab') { event.preventDefault(); this.close(); }
      else if (target !== undefined && buttons.length) { event.preventDefault(); buttons[clamp(target, 0, buttons.length - 1)].focus(); }
      else if (event.key !== 'Enter' && event.key !== ' ') return;   // (Enter and Space press the button)
      event.stopPropagation();
    },
  };

  /* ---- Keyboard and presenter remotes ----
     Remotes (e.g. Logitech Spotlight) send arrows or PageDown/PageUp. */
  const KEYS = {
    next: ['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter'],
    back: ['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'],
    startShow: ['F5'],                  // F5 / Shift+F5 like PowerPoint: full screen
    blank: ['.', 'b', 'B'],
    presenter: ['p', 'P'],
    settings: ['s', 'S'],
    exitPresenter: ['Escape'],
    motion: ['m', 'M'],
    first: ['Home'],
    last: ['End'],
    fullscreen: ['f', 'F'],
    spotlight: ['l', 'L'],
    pen: ['d', 'D'],                     // draw on the slide (pen); again: off
    highlighter: ['h', 'H'],             // draw with a highlighter
    wipeInk: ['x', 'X'],                 // the lines on this slide go
    chapters: ['c', 'C'],                // presenter view: keep the chapter list open
    mediaCaptions: ['c', 'C'],           // captions of a video or sound on or off (on a slide that has them; there C does not open the chapter list)
    chaptersShift: ['Shift+C'],          // presenter view: the chapter list also with Shift+C (the way to it on a slide whose C is captions; checked by hand, not by isKey)
    hold: ['Shift+H'],                   // the audience window shows a hold screen; again: the current slide (checked by hand: H alone is the highlighter)
    keyList: ['k', 'K', '?'],            // presenter view: keep the key list open
    slideGrid: ['g', 'G'],               // presenter view: keep the Slides drawer (all slides as pictures) open
    texts: ['t', 'T'],                   // presenter view: keep the Texts drawer open
    search: ['/'],                       // presenter view: find a slide privately (also Ctrl+F; section 11b)
    notebook: ['n', 'N'],                // a viewer's private note on the slide (view-only copy and reading view, section 16c)
    bookmark: ['r', 'R'],                // bookmark the slide and click (B is the black screen; section 16c)
    editor: ['e', 'E'],                  // the editor (section 17)
    zoom: ['z', 'Z'],
    bigger: ['+', '='],                 // spotlight circle or zoom bigger (also the mouse wheel)
    smaller: ['-', '_'],
  };
  const isKey = (event, action) => KEYS[action].includes(event.key) || (!!event.code && KEYS[action].includes('code:' + event.code));   // ('code:KeyX': a button that sends no readable key, kept by its code)

  /* ---- Clicker set-up (Settings › Set up a clicker; round 17B) ----
     A remote sends whatever keys it was made with. Here the person presses its Next, Back and Black screen buttons once
     each; the keys are kept in this browser (localStorage, one answer for every deck) and used by KEYS in both windows
     (the other window hears of a change through the storage event). A test mode shows which command a press triggers;
     Reset goes back to the keys above. While it listens (a capture handler on the window) no press reaches the talk. */
  const clicker = {
    ACTIONS: ['next', 'back', 'blank'],
    STORE: 'html-presentation.clicker',
    SPECIAL_NAMES: { ArrowRight: '→', ArrowLeft: '←', ArrowDown: '↓', ArrowUp: '↑', ' ': 'Space', Escape: 'Esc', PageDown: 'PgDn', PageUp: 'PgUp', Backspace: '⌫' },
    defaults: {},     // the key lists as written in KEYS, to start again from
    learned: {},      // action -> its keys from the set-up
    mode: '',         // '' (not listening), 'learn' or 'test'
    step: 0,          // the button asked for in 'learn' (index in ACTIONS)
    status: '',       // the line under the buttons
    saveFailed: false,

    /** At start-up: remembers the keys as written, then applies what was learned. */
    init() {
      this.ACTIONS.forEach(action => { this.defaults[action] = KEYS[action].slice(); });
      window.addEventListener('keydown', event => this.onKey(event), true);
      window.addEventListener('keyup', event => this.onKey(event), true);
      // (the panel closed any way at all: no listening goes on behind it)
      if (byId('settingsPanel')) new MutationObserver(() => { if (this.mode && !settingsPanel.isOpen()) this.cancel(); }).observe(byId('settingsPanel'), { attributes: true, attributeFilter: ['hidden'] });
      this.load();
    },
    /** The learned keys of this browser (checked: only lists of texts for the three actions). */
    read() {
      try {
        const data = JSON.parse(localStorage.getItem(this.STORE) || 'null');
        const result = {};
        this.ACTIONS.forEach(action => { if (data && Array.isArray(data[action])) result[action] = data[action].filter(key => typeof key === 'string' && key).slice(0, 4); });
        return result;
      } catch (e) { return this.saveFailed ? this.learned : {}; }   // (storage blocked: what was learned in this window stays)
    },
    load() { this.learned = this.read(); this.apply(); },
    save() {
      this.saveFailed = false;
      try {
        if (Object.keys(this.learned).some(action => this.learned[action].length)) localStorage.setItem(this.STORE, JSON.stringify(this.learned)); else localStorage.removeItem(this.STORE);
      } catch (e) { this.saveFailed = true; }
    },
    /** KEYS = the written keys plus the learned ones; a learned key leaves the other two actions. */
    apply() {
      this.ACTIONS.forEach(action => { KEYS[action] = this.defaults[action].slice(); });
      this.ACTIONS.forEach(action => (this.learned[action] || []).forEach(key => {
        this.ACTIONS.forEach(other => { if (other !== action) KEYS[other] = KEYS[other].filter(known => known !== key); });
        if (!KEYS[action].includes(key)) KEYS[action].push(key);
      }));
      if (hasPresenterView()) presenterView.refreshKeys();
      if (settingsPanel.isOpen()) this.render();
    },
    /** The key of a press, as kept: its name, or its code when the remote sends no name. */
    nameOf(event) { return event.key && event.key !== 'Unidentified' && event.key !== 'Dead' ? event.key : 'code:' + event.code; },
    /** A key as people read it ("PgDn", "Space", "KeyX"). */
    labelOf(key) { return this.SPECIAL_NAMES[key] || (key.startsWith('code:') ? key.slice(5) : (key.length === 1 ? key.toUpperCase() : key)); },
    /** What a press does: the interface texts of the commands that use it ("Next", "Black screen", "Spotlight"), or []. */
    commandsOf(event) {
      return Object.keys(KEYS).filter(action => isKey(event, action)).map(action => (this.ACTIONS.includes(action) ? ui('clicker.name.' + action) : ui('keys.' + action)));
    },
    /** The name of a button asked for. */
    nameOfAction(action) { return ui('clicker.name.' + action); },

    /** Set up: asks for Next, then Back, then Black screen. */
    start() {
      this.mode = 'learn';
      this.step = 0;
      this.ask();
    },
    ask() {
      this.status = ui('clicker.press', { action: this.nameOfAction(this.ACTIONS[this.step]), number: this.step + 1, count: this.ACTIONS.length });
      this.render();
    },
    /** Skip this button (keeps what it had), or Cancel (stops; what was learned stays). */
    skip() { this.step++; this.step < this.ACTIONS.length ? this.ask() : this.finish(); },
    cancel() { this.mode = ''; this.status = ''; this.render(); },
    finish() {
      this.mode = '';
      this.status = ui('clicker.done');
      this.render();
    },
    /** Test: shows which command each press triggers; nothing reaches the talk. */
    toggleTest() {
      this.mode = this.mode === 'test' ? '' : 'test';
      this.status = this.mode === 'test' ? ui('clicker.testing') : '';
      this.render();
    },
    reset() {
      this.learned = {};
      this.mode = '';
      this.save();
      this.apply();
      this.status = ui('clicker.resetDone');
      this.render();
    },
    /** The capture handler: while listening, a press is learned or shown and goes no further. */
    onKey(event) {
      if (!this.mode) return;
      if (['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'Dead'].includes(event.key)) return;   // (these do nothing alone: left to the page)
      if (['Tab', 'Enter', 'Escape'].includes(event.key)) {   // (the keys that work the panel: never learned, never swallowed; Esc also stops the listening, as it closes the panel)
        if (event.key === 'Escape' && event.type === 'keydown') this.cancel();
        return;
      }
      event.preventDefault();
      event.stopImmediatePropagation();
      if (event.type !== 'keydown' || event.repeat) return;
      if (event.ctrlKey || event.altKey || event.metaKey) { this.status = ui('clicker.noModifiers'); this.render(); return; }
      const key = this.nameOf(event), label = this.labelOf(key);
      if (this.mode === 'test') {
        const commands = this.commandsOf(event);
        this.status = commands.length ? ui('clicker.testResult', { key: label, action: commands.join(', ') }) : ui('clicker.testNothing', { key: label });
        this.render();
        return;
      }
      const action = this.ACTIONS[this.step];
      const owner = Object.keys(KEYS).find(other => !this.ACTIONS.includes(other) && isKey(event, other));   // (a key of another command is not taken from it)
      if (owner) { this.status = ui('clicker.taken', { key: label, action: ui('keys.' + owner) }); this.render(); return; }
      this.ACTIONS.forEach(other => { if (other !== action && this.learned[other]) this.learned[other] = this.learned[other].filter(known => known !== key); });
      this.learned[action] = [key];
      this.save();
      this.apply();
      this.step++;
      if (this.step < this.ACTIONS.length) { this.status = ui('clicker.got', { key: label, action: this.nameOfAction(action) }) + ' ' + ui('clicker.press', { action: this.nameOfAction(this.ACTIONS[this.step]), number: this.step + 1, count: this.ACTIONS.length }); this.render(); }
      else { this.status = ui('clicker.got', { key: label, action: this.nameOfAction(action) }) + ' ' + ui('clicker.done'); this.mode = ''; this.render(); }
    },

    /** Wires the buttons of the Settings section (once). */
    setUp() {
      byId('btnClickerSetup').addEventListener('click', () => this.start());
      byId('btnClickerTest').addEventListener('click', () => this.toggleTest());
      byId('btnClickerSkip').addEventListener('click', () => this.skip());
      byId('btnClickerCancel').addEventListener('click', () => this.cancel());
      byId('btnClickerReset').addEventListener('click', () => this.reset());
    },
    /** Draws the Settings section: the keys now, the buttons that fit the mode, the status line. */
    render() {
      const rows = this.ACTIONS.map(action => {
        const own = this.learned[action] || [];
        const keys = own.length ? own : this.defaults[action].slice(0, 3);
        return '<div class="clicker-row' + (this.mode === 'learn' && this.ACTIONS[this.step] === action ? ' is-asked' : '') + '"><span>' + escapeHtml(this.nameOfAction(action)) + '</span><span class="clicker-keys-list">' +
          [...new Set(keys.map(key => this.labelOf(key)))].map(label => '<kbd>' + escapeHtml(label) + '</kbd>').join('') + '</span><small>' + escapeHtml(ui(own.length ? 'clicker.fromSetup' : 'clicker.default')) + '</small></div>';
      }).join('');
      byId('clickerKeys').innerHTML = rows;
      const listening = this.mode !== '';
      byId('btnClickerSetup').disabled = listening;
      byId('btnClickerTest').textContent = ui(this.mode === 'test' ? 'clicker.stopTest' : 'settings.clickerTest');
      byId('btnClickerTest').disabled = this.mode === 'learn';
      byId('btnClickerReset').disabled = listening || !Object.keys(this.learned).some(action => this.learned[action].length);
      byId('clickerLearnButtons').hidden = this.mode !== 'learn';
      const status = byId('clickerStatus');
      status.textContent = this.status + (this.saveFailed ? ' ' + ui('clicker.notSaved') : '');
      status.hidden = !status.textContent;
    },
  };

  function handleKeyDown(event) {
    if (projectorCheck.isOpen()) { projectorCheck.onKey(event); return; }   // Settings › Projector check: its keys only (section 13)
    if (techCheckKey(event)) return;   // the Tech check (round 27B): Esc closes it, the other keys do nothing behind it
    if (editorIsOpen()) { editor.onKeyDown(event); return; }   // the editor has keys of its own
    if (narratedPlay.onKey(event)) return;   // the Start screen of a narrated copy, and Space / Esc / C while it plays (round 24B)
    if (audienceIsHeld() && !isKey(event, 'fullscreen') && !isKey(event, 'startShow')) return;   // (the hold screen: this window takes no keys but full screen, round 23A)
    if (sync.view === 'prompter' && prompterKey(event)) return;   // (the teleprompter keeps its own keys: pause, size, mirror; none moves a slide, round 32B)
    if (sync.view === 'reading' && readingView.onKey(event)) return;   // (the reading view's own keys, round 34A)
    if (sync.view === 'operator' && operatorKey(event)) return;   // (the operator window: Space, Enter or A answer the cue that needs it, round 34B)
    if (sync.view === 'overlay' && overlayKey(event)) return;   // (the broadcast overlay: B, G and A change its look, round 34B)
    if (sync.view && !isKey(event, 'fullscreen') && !isKey(event, 'startShow')) return;   // (an extra window only follows the presenter: no keys but full screen, round 28A)
    if (hasPresenterView()) showLastKey(event);   // (the presenter view shows the last key)
    // Typing in the Texts drawer: keys belong to the text field. Esc leaves the field; a remote's
    // PageDown / PageUp leave it and still change the slide, so the talk never gets stuck.
    // Space or Enter on a focused button in a drawer presses that button, never Next
    const active = document.activeElement;
    if ((event.key === ' ' || event.key === 'Enter') && active && active.matches('.presenter-drawer button, .presenter-phone-nav button, .presenter-checks button, .review-bar button, .review-pin')) return;
    // (the keyboard is back on a button of the bar or the presenter view after Settings: Space or Enter presses it)
    if ((event.key === ' ' || event.key === 'Enter') && active && active.matches('.controls button:focus-visible, .presenter-tools button:focus-visible, .presenter-log button:focus-visible')) return;
    if (textEditor.isTyping()) {
      if (event.key === 'Escape') { event.preventDefault(); textEditor.leaveField(); return; }
      if (!['PageDown', 'PageUp'].includes(event.key)) return;
      textEditor.leaveField();
    }
    if (presenterFieldKey(event)) return;   // the hold message and the log's file type keep their keys (round 23A)
    // While the panel is open: Esc closes it, Tab stays inside it, clicker keys close it and act,
    // and other keys belong to the panel while it has focus.
    if (settingsPanel.isOpen()) {
      if (event.key === 'Escape') {
        event.preventDefault();
        settingsPanel.close();
        return;
      }
      if (event.key === 'Tab') {
        trapTab(settingsPanel.element, event);   // (Tab cycles through the panel only)
        return;
      }
      // Clicker keys (arrows, PageDown/PageUp, F5) and B close the panel and do their job, so a
      // forgotten panel never blocks the talk. Exceptions: while you type in a time field, keys
      // edit the field; Space/Enter on a panel button press that button.
      const isClickerKey = ['PageDown', 'PageUp', 'F5'].includes(event.key);
      const isDeckKey = isKey(event, 'next') || isKey(event, 'back') || isKey(event, 'blank');
      const active = document.activeElement;
      // sliders and the checkbox do not count: a remote's arrow keys must still reach the slides
      const isTyping = active && active.matches('.settings-panel input:not([type=color], [type=range], [type=checkbox]), .settings-panel select');
      const isPressingPanelButton = (event.key === ' ' || event.key === 'Enter') && active && active.matches('.settings-panel button, .settings-panel input');
      if (!isClickerKey && (!isDeckKey || isTyping || isPressingPanelButton)) return;
      settingsPanel.close(true);
    }
    if (presenterSearchKey(event)) return;   // presenter view: the private search and preview (Ctrl+F or /)
    if (presenterMoreKey(event)) return;     // presenter view: arrows inside the More list move between its items, not the slides
    if (event.ctrlKey || event.altKey || event.metaKey) return;
    if (audienceNotebook.onKey(event)) return;   // N: a private note, R: a bookmark (a view-only copy, round 34A)
    if (isKey(event, 'startShow')) {
      event.preventDefault();
      if (!document.fullscreenElement) toggleFullscreen();
      return;
    }
    if (isKey(event, 'blank')) {
      event.preventDefault();
      setBlank(!isBlank());
      updatePresenterView();
      return;
    }
    if (event.shiftKey && event.key === 'H' && !sync.isAudience && hasPresenterView()) {   /* (a copy without the presenter view keeps Shift+H for the highlighter) */   // Shift+H: the hold screen of the audience window (round 23A; H alone is the highlighter)
      event.preventDefault();
      if (!event.repeat) holdAudience();
      return;
    }
    if (isKey(event, 'presenter') && !sync.isAudience) {
      event.preventDefault();
      openPresenterView();
      return;
    }
    if (isKey(event, 'editor') && !sync.isAudience && !event.repeat) {
      event.preventDefault();
      if (hasEditor()) editor.open();
      return;
    }
    if (isKey(event, 'settings') && !sync.isAudience) {
      event.preventDefault();
      settingsPanel.open();
      return;
    }
    const isNext = isKey(event, 'next');
    const isBack = isKey(event, 'back');
    if ((isNext || isBack) && isBlank()) {    // the first press after a black screen only shows the slide again
      event.preventDefault();
      setBlank(false);
      return;
    }
    if ((isNext || isBack) && event.repeat) {  // a held button never skips slides
      event.preventDefault();
      return;
    }
    if (isNext) { event.preventDefault(); goNext(); }
    else if (isBack) { event.preventDefault(); goBack(); }
    else if (isKey(event, 'exitPresenter')) {
      if (ink.stop()) { /* Esc first ends drawing (the lines stay) */ }
      else if (pointerTools.isPinned()) pointerTools.turnOff();   // Esc first ends spotlight and zoom (a follow spotlight does not hold it up)
      else if (closePresenterMore()) { /* Esc first closes the More list of the presenter toolbar */ }
      else if (presenter.panel) closePresenterView();
      else if (deck.hasAttribute('data-preview-copy') && window.opener && !document.fullscreenElement) window.close();   // the tab "Present from here" opened: Esc goes back to the editor
    }
    else if (isKey(event, 'spotlight')) pointerTools.toggleSpotlight();
    else if (isKey(event, 'pen')) ink.toggle('pen');
    else if (isKey(event, 'highlighter')) ink.toggle('highlighter');
    else if (isKey(event, 'wipeInk')) ink.wipe();
    else if (event.shiftKey && event.key === 'C' && presenter.panel) chapterDrawer.toggle();   // (Shift+C: the chapters on every slide, also where C is captions)
    else if (isKey(event, 'mediaCaptions') && mediaCaptions.available()) { if (!event.repeat) mediaCaptions.toggle(); }   // (before Chapters: the same key; captions first on a slide that has them)
    else if (isKey(event, 'chapters') && presenter.panel) chapterDrawer.toggle();
    else if (isKey(event, 'keyList') && presenter.panel) keysDrawer.toggle();
    else if (isKey(event, 'slideGrid') && presenter.panel) slidesDrawer.toggle();
    else if (isKey(event, 'texts') && presenter.panel) textsDrawer.toggle();
    else if (isKey(event, 'zoom')) { if (!pointerTools.zoom) ink.stop(); pointerTools.toggleZoom(); }   // (zoomed, lines would not stay on what they mark: drawing stops)
    else if (isKey(event, 'bigger')) pointerTools.resize(1);
    else if (isKey(event, 'smaller')) pointerTools.resize(-1);
    else if (isKey(event, 'motion') && motion.osPrefersReduced) toggleForcedMotion();
    else if (isKey(event, 'first')) goToSlide(firstSlideOfTalk());   // (a skipped slide passed over)
    else if (isKey(event, 'last')) goToSlide(lastSlideOfTalk());   // the last slide of the talk, not a backup
    else if (isKey(event, 'fullscreen')) toggleFullscreen();
  }

  /* ---- Touch: swipe left for Next, right for Back ---- */
  function setUpSwipe() {
    let startX = null, startY = null;
    document.addEventListener('touchstart', event => {
      startX = event.touches[0].clientX;
      startY = event.touches[0].clientY;
    }, { passive: true });
    document.addEventListener('touchend', event => {
      if (sync.view) return;   // (an extra window only follows the presenter)
      if (startX === null || settingsPanel.isOpen() || editorIsOpen() || ink.mode) return;   // (a line drawn with a finger is no swipe)   // a drag inside the settings panel never changes slides
      const deltaX = event.changedTouches[0].clientX - startX;
      const deltaY = event.changedTouches[0].clientY - startY;
      const isHorizontalSwipe = Math.abs(deltaX) > CONFIG.swipe.minDistancePx && Math.abs(deltaX) > Math.abs(deltaY) * CONFIG.swipe.horizontalRatio;
      if (isHorizontalSwipe) {
        if (deltaX < 0) goNext();
        else goBack();
      }
      startX = startY = null;
    });
  }

