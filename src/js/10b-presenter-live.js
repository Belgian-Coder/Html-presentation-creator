//@ Section 10b: the presenter view's live break control (breakControl), the small picture of what the audience sees (audienceView) and the ready light (readyLight, round 256).
//@ uses: presenter, presenterStates, breakTimers, currentScene, state, audienceHold, audienceFlag, pointerTools, ink, makeStillCopy, CONFIG, ui, qaPreview, formatClockTime, motion, storage, byId (from 10b-presenter-states, 10-timer, 07-components-media, 02-state, 12b-hold-log, 12c-confidence-prompter, 10-stills-print, 01-config, 04-texts, 11b-private-preview, 03-helpers, 09-controls-pointer, 09-controls-ink)
//@ where: presenter-only
  /* ---- Live break control ----
     On a slide with a break timer the presenter view shows −1, +1 and +5 min and End break now: the countdown changes in every
     window (breakTimers.shift sends the new end time). Nothing is saved in the file. */
  const breakControl = {
    /** The row's markup (in presenterPanelHtml). */
    html() {
      const minutes = [-1, 1, 5].map(n => '<button type="button" data-break-minutes="' + n + '">' + ui('presenter.breakMinutes', { n: (n < 0 ? '−' : '+') + Math.abs(n) }) + '</button>').join('');
      return '<div class="presenter-stage-row presenter-break-row" role="group" hidden data-ui-aria-label="presenter.breakLabel"><span class="presenter-prompter-label" data-ui="presenter.breakLabel"></span>' +
        minutes + '<button type="button" data-break-minutes="end" data-ui="presenter.breakEnd"></button></div>';
    },
    /** Wires the buttons of a new presenter view. */
    setUp(panel) {
      panel.querySelector('.presenter-break-row').addEventListener('click', event => {
        const button = event.target.closest('[data-break-minutes]');
        if (!button) return;
        button.blur();   // (G10, round 291: also after Enter or Space: the keys go to the slides again, so Space never adds another 5 minutes)
        const minutes = button.dataset.breakMinutes;
        breakTimers.shift(currentScene(), minutes === 'end' ? null : Number(minutes) * 60000);
      });
    },
    /** The row shows only on a slide with a break timer. */
    render(panel) {
      const scene = currentScene();
      panel.querySelector('.presenter-break-row').hidden = !(scene && scene.querySelector('.break-timer'));
    },
  };

  /* ---- What the audience sees ----
     A small picture in the corner of the presenter's slide of what the projector shows now, only while that differs from the slide
     here (the hold screen, the private Q&A search or preview; black and white cover the slide here too): the slide at its click (a
     still copy), zoomed as it is there, with the drawn lines; or the hold screen in words. It is drawn again only when one of those changed. */
  const audienceView = {
    key: '',
    copies: new Map(),   // 'index:step' -> still copy of the slide on screen (one slide's clicks; a new slide starts again)

    /** The small picture's markup (round 246: at the end of the status strip, presenterRoomHtml). */
    html() {
      return '<div class="presenter-audience-inset" hidden><span data-ui="presenter.audienceSees"></span><div class="presenter-audience still-slide" aria-hidden="true"></div></div>';
    },
    /** A still copy of the slide on screen at its click (kept while the slide stays). */
    copyOf(index, step) {
      const key = index + ':' + step;
      if (!this.copies.has(key)) {
        if (![...this.copies.keys()].some(known => known.startsWith(index + ':'))) this.copies.clear();
        this.copies.set(key, makeStillCopy(index, step));
      }
      return this.copies.get(key);
    },
    /** The live frame round the presenter's slide (round 243): a red ring while the room sees this slide, an amber one while it shows the hold screen (round 245: the words LIVE / HELD and the hold message are in the status strip above the slide, nothing lies over it). */
    frameHtml() {
      return '<div class="presenter-live-frame" aria-hidden="true" hidden></div>';
    },
    /** Rings the presenter's slide in the colour of what the room sees (presenterStates.room); only touches the page when that changed. */
    renderFrame(panel) {
      const frame = panel.querySelector('.presenter-live-frame');
      if (!frame) return;
      const room = presenterStates.room();
      readyLight.paint(panel, room);
      if (room === frame.dataset.room && frame.hidden === !room) return;
      frame.hidden = !room;
      frame.dataset.room = room;
    },
    /** Draws the picture again when what the projector shows changed. */
    render(panel) {
      this.renderFrame(panel);
      const box = panel.querySelector('.presenter-audience-inset > .presenter-audience'), inset = box.parentElement;
      inset.hidden = !audienceHold.on && !qaPreview.isOpen();
      if (inset.hidden) { this.key = ''; return; }
      const index = state.currentIndex, step = state.step, shows = audienceFlag.state(audienceHold.on);
      const lines = ink.layer && !shows ? ink.layer.innerHTML : '';
      const zoom = pointerTools.zoom && !shows ? [pointerTools.zoomLevel, Math.round(pointerTools.x), Math.round(pointerTools.y)].join(',') : '';
      const key = [index, step, shows, zoom, lines.length, box.clientWidth, shows === 'held' ? audienceHold.message + formatClockTime(new Date()) : ''].join('|');
      if (key === this.key || index < 0) return;
      this.key = key;
      box.dataset.shows = shows;
      inset.dataset.shows = shows || 'slide';
      if (shows === 'held') { box.innerHTML = '<div class="hold-screen">' + audienceHold.screenHtml(audienceHold.message) + '</div>'; return; }   // (the hold screen as the audience sees it, small)
      if (shows) { box.textContent = ui(audienceFlag.TEXTS[shows]); return; }
      const holder = document.createElement('div');
      holder.className = 'presenter-preview-stage';
      holder.style.transform = 'scale(' + box.clientWidth / CONFIG.stage.width + ')';
      const zoomed = document.createElement('div');
      zoomed.className = 'presenter-audience-zoom';
      if (zoom) { zoomed.style.transformOrigin = pointerTools.x + 'px ' + pointerTools.y + 'px'; zoomed.style.scale = pointerTools.zoomLevel; }
      zoomed.appendChild(this.copyOf(index, step));
      holder.appendChild(zoomed);
      if (lines) holder.appendChild(ink.layer.cloneNode(true));
      box.replaceChildren(holder);
    },
  };

  /* ---- Ready to advance (round 256) ----
     While the audience screen shows the slide (LIVE), a change of slide or click lights the LIVE frame's inner line and a ring round Next amber,
     with a small "Building…" by the LIVE tag, until the audience window says its animations ended (slideSettle, section 21; at most
     CONFIG.presenter.readyMaxMs); then teal. Colour only: nothing moves, the word's room is kept. Off without an audience window, on hold and
     during the private preview; less motion is ready at once. A screen reader hears the state as Next's description. Settings › Talk ›
     Ignore Next while a slide builds (off by default): a second Next within CONFIG.presenter.readyDoubleMs of the last is ignored until ready. */
  const readyLight = {
    phase: '',   // '' (off), 'building' or 'ready'
    timer: 0,
    lastNextAt: -Infinity,
    /** The presenting window's slide or click changed. */
    building() {
      clearTimeout(this.timer);
      if (!presenter.panel || presenterStates.room() !== 'live') { this.set(''); return; }
      if (motion.reduced) { this.set('ready'); return; }
      this.set('building');
      this.timer = setTimeout(() => this.set('ready'), CONFIG.presenter.readyMaxMs + 1000);   // (an answer that never came: the audience window caps its own wait at readyMaxMs)
    },
    /** The audience window's answer: ready when it names the slide and click on show here. */
    settled(payload) {
      const scene = currentScene();
      if (this.phase !== 'building' || !scene || payload.name !== scene.dataset.name || payload.step !== state.step) return;
      clearTimeout(this.timer);
      this.set('ready');
    },
    /** Keeps the phase and paints it. */
    set(phase) {
      this.phase = phase;
      if (presenter.panel) this.paint(presenter.panel, presenterStates.room());
    },
    /** The frame, Next and the word in the colour of the phase (only while the room sees this slide); touches the page only when it changed. */
    paint(panel, room) {
      const phase = room === 'live' ? this.phase : '';
      if (panel.readyPainted === phase) return;
      panel.readyPainted = phase;
      panel.querySelectorAll('.presenter-live-frame, .presenter-nav-next, .presenter-ready').forEach(element => { if (phase) element.dataset.ready = phase; else delete element.dataset.ready; });
      const words = panel.querySelector('.presenter-ready-said'), next = panel.querySelector('.presenter-nav-next');
      if (words) words.textContent = phase ? ui(phase === 'building' ? 'ready.buildingSaid' : 'ready.readySaid') : '';
      if (next && words) { if (phase) next.setAttribute('aria-describedby', words.id); else next.removeAttribute('aria-describedby'); }
    },
    /** The word's room by the LIVE tag (presenterRoomHtml): "Building…" shows in it, the state for a screen reader is Next's description. */
    html() {
      return '<span class="presenter-ready" aria-hidden="true"><span class="presenter-ready-word" data-ui="ready.building"></span></span><span class="presenter-ready-said" id="presenterReadySaid" hidden></span>';
    },
    /** True when Ignore Next while a slide builds is on (Settings › Talk). */
    ignores() { return storage.read(CONFIG.storageKeys.ignoreNextBuilding) === true; },
    /** True when this Next press is ignored: the option is on, the slide still builds and the last Next was within readyDoubleMs. */
    holdsNext() {
      const now = performance.now();
      if (this.phase === 'building' && this.ignores() && now - this.lastNextAt < CONFIG.presenter.readyDoubleMs) return true;
      this.lastNextAt = now;
      return false;
    },
    /** Wires the switch in Settings (once, at start-up). */
    setUp() {
      const box = byId('ignoreNextBuilding');
      if (!box) return;
      box.checked = this.ignores();
      box.addEventListener('change', () => storage.write(CONFIG.storageKeys.ignoreNextBuilding, box.checked));
    },
  };
  readyLight.setUp();
