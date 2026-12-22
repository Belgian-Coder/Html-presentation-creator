//@ Section 9: spotlight, laser and zoom (pointerTools), after the blank screen of 09-controls-bar.
//@ uses: stage, clamp, announce, ui
//@ where: shared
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
    toggleSpotlight() { this.spotlight = !this.spotlight; this.changed(true); announce(ui(this.spotlight ? 'announce.spotlightOn' : 'announce.spotlightOff'), true); },
    /** The zoom on or off (Z). */
    toggleZoom() { this.zoom = !this.zoom; this.changed(true); announce(ui(this.zoom ? 'announce.zoomOn' : 'announce.zoomOff'), true); },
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
      if (this.spotlight) announce(ui('announce.spotlightOff'), true);   // (Esc ends them like the keys do: said)
      if (this.zoom) announce(ui('announce.zoomOff'), true);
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
          spotlightRadius: this.spotlightRadius, dimPercent: this.dimPercent, zoomLevel: this.zoomLevel, version: this.version || 0, session: this.session || (this.session = Math.random().toString(36).slice(2, 8)) });
      };
      requestAnimationFrame(flush);
      setTimeout(flush, 50);
    },
    /** The state from the other window (never sent back). */
    apply(payload) {
      // two windows that change it at the same moment: the latest deliberate change (on/off, size, darkness) wins in both.
      // Each one counts up (version); an older state that crossed it does not change those; the same count: the presenter's
      // wins (no clock: windows may differ). Where the pointer is always follows.
      if (sync.isAudience && payload.session && payload.session !== this.peerSession) { this.peerSession = payload.session; this.version = 0; }   // (a reloaded presenter counts from 0 again)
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

