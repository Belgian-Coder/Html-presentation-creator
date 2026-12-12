//@ Section 16c: phoneSlideView, the slide of a phone held upright opened full screen by a tap on its picture (pinch to zoom, a swipe down or the Close button closes it).
//@ uses: deck, state, CONFIG, makeStillCopy, fitHeroTitles, runSafely, trapTab, ui, uiIcon, markInterface, announce (from 02-state, 01-config, 10-stills-print, 07-cover-title, 03-helpers, 09-controls-modal, 04-texts, 03b-icons, 03c-interface)
//@ where: shared
  /* ---- Phone slide view ----
     In the phone view a tap on the slide's picture never moves the talk: it opens the slide full screen over everything (a still copy
     at the click the talk is on). Two fingers zoom it (1 to 4 times), one finger moves it when it is zoomed, a double tap fits it again,
     a swipe down (fitted) or the Close button or Esc closes it. A new slide or click of the talk closes it too. Run-time only, never saved. */

  /** Where the full-screen slide sits: { zoom 1 to 4, x and y (px from the middle, kept so the slide never leaves the screen), base (the fitted scale) }; `screen` and `slide` are { w, h }. */
  function slideViewPlace(zoom, x, y, screen, slide) {
    const base = Math.min(screen.w / slide.w, screen.h / slide.h), z = Math.min(4, Math.max(1, zoom));
    const room = (size, view) => Math.max(0, (size * base * z - view) / 2);
    const clampTo = (value, limit) => Math.min(limit, Math.max(-limit, value));
    return { zoom: z, base, x: z > 1 ? clampTo(x, room(slide.w, screen.w)) : 0, y: z > 1 ? clampTo(y, room(slide.h, screen.h)) : 0 };
  }
  /** True for a swipe down (dx, dy px) that closes the fitted slide: far enough, and more down than sideways. */
  function slideViewSwipeDown(dx, dy, zoom) { return zoom <= 1.02 && dy > 70 && dy > Math.abs(dx) * 1.5; }

  const phoneSlideView = {
    layer: null,       // the open layer, or null
    stageBox: null,    // the box (1600 x 900 slide px) that holds the copy
    zoom: 1, x: 0, y: 0,
    gesture: null,     // { kind: 'tap' | 'pan' | 'pinch', ... }
    lastTap: 0,
    returnTo: null,    // the element that had the focus before
    inerted: [],       // the page parts made inert while it is open

    /** True while the slide is open. */
    isOpen() { return !!this.layer; },
    /** Opens the live slide full screen (a still copy at the click the talk is on). */
    open() {
      if (this.layer || state.currentIndex < 0) return;
      const layer = this.layer = document.createElement('div');
      layer.className = 'phone-slide-view still-slide';
      layer.setAttribute('role', 'dialog');
      layer.setAttribute('aria-modal', 'true');
      layer.setAttribute('aria-label', ui('phone.slideView'));
      markInterface(layer);
      this.stageBox = document.createElement('div');
      this.stageBox.className = 'psv-stage';
      this.stageBox.appendChild(makeStillCopy(state.currentIndex, state.step));
      layer.appendChild(this.stageBox);
      runSafely('phone slide view cover title', () => fitHeroTitles(this.stageBox));
      const close = document.createElement('button');
      close.type = 'button';
      close.className = 'psv-close';
      close.setAttribute('aria-label', ui('popout.close'));
      close.innerHTML = uiIcon('close');
      close.addEventListener('click', () => this.close());
      layer.appendChild(close);
      const hint = document.createElement('p');
      hint.className = 'psv-hint';
      hint.textContent = ui('phone.slideViewHint');
      layer.appendChild(hint);
      layer.addEventListener('touchstart', event => this.start(event), { passive: true });
      layer.addEventListener('touchmove', event => this.move(event), { passive: false });
      layer.addEventListener('touchend', event => this.end(event), { passive: true });
      layer.addEventListener('touchcancel', () => { this.gesture = null; }, { passive: true });
      layer.addEventListener('keydown', event => { if (event.key === 'Escape') { event.stopPropagation(); this.close(); } else if (event.key === 'Tab') trapTab(layer, event); });   // (Tab stays on the Close button)
      this.returnTo = document.activeElement;
      this.zoom = 1; this.x = 0; this.y = 0;
      deck.appendChild(layer);
      this.inerted = Array.from(deck.children).filter(part => part !== layer && !part.inert);   // (the page behind is out of reach of Tab and screen readers)
      this.inerted.forEach(part => { part.inert = true; });
      this.paint();
      close.focus({ preventScroll: true });
      announce(ui('phone.slideViewOpened'), true);
    },
    /** Closes it and gives the focus back; true when it was open. */
    close() {
      if (!this.layer) return false;
      this.layer.remove();
      this.inerted.forEach(part => { part.inert = false; });
      this.inerted = [];
      this.layer = this.stageBox = this.gesture = null;
      if (this.returnTo && this.returnTo.isConnected) this.returnTo.focus({ preventScroll: true });
      this.returnTo = null;
      return true;
    },
    /** Writes the zoom and place into the copy's transform (the slide fitted to the screen, then shifted and zoomed round the middle). */
    paint() {
      if (!this.layer) return;
      const screen = { w: this.layer.clientWidth || innerWidth, h: this.layer.clientHeight || innerHeight }, slide = { w: CONFIG.stage.width, h: CONFIG.stage.height };
      const place = slideViewPlace(this.zoom, this.x, this.y, screen, slide);
      this.zoom = place.zoom; this.x = place.x; this.y = place.y;
      const scale = place.base * place.zoom;
      this.stageBox.style.transform = 'translate(' + (screen.w / 2 + place.x - slide.w * scale / 2) + 'px, ' + (screen.h / 2 + place.y - slide.h * scale / 2) + 'px) scale(' + scale + ')';
      this.layer.classList.toggle('is-zoomed', place.zoom > 1);
    },
    /** A finger or two touch the layer. */
    start(event) {
      const touches = event.touches;
      if (event.target.closest('.psv-close')) { this.gesture = null; return; }
      if (touches.length === 2) {
        const [a, b] = touches, view = this.layer.getBoundingClientRect();
        this.gesture = { kind: 'pinch', size: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1, zoom: this.zoom, x: this.x, y: this.y, centre: [(a.clientX + b.clientX) / 2 - view.width / 2, (a.clientY + b.clientY) / 2 - view.height / 2] };
      } else if (touches.length === 1) this.gesture = { kind: 'tap', x: touches[0].clientX, y: touches[0].clientY, lastX: touches[0].clientX, lastY: touches[0].clientY, at: event.timeStamp };
      else this.gesture = null;
    },
    /** A finger moves: two zoom, one moves the zoomed slide. */
    move(event) {
      const g = this.gesture, touches = event.touches;
      if (!g) return;
      if (event.cancelable) event.preventDefault();
      if (g.kind === 'pinch') {
        if (touches.length !== 2) return;
        const [a, b] = touches, view = this.layer.getBoundingClientRect(), zoom = Math.min(4, Math.max(1, g.zoom * (Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || g.size) / g.size));
        const middle = [(a.clientX + b.clientX) / 2 - view.width / 2, (a.clientY + b.clientY) / 2 - view.height / 2];
        this.zoom = zoom; this.x = middle[0] - zoom * (g.centre[0] - g.x) / g.zoom; this.y = middle[1] - zoom * (g.centre[1] - g.y) / g.zoom;   // (the slide point between the fingers stays between them)
        this.paint();
        return;
      }
      if (touches.length !== 1) return;
      const t = touches[0];
      if (g.kind === 'tap' && Math.hypot(t.clientX - g.x, t.clientY - g.y) > 10) g.kind = 'pan';
      if (g.kind === 'pan' && this.zoom > 1) { this.x += t.clientX - g.lastX; this.y += t.clientY - g.lastY; this.paint(); }
      g.lastX = t.clientX; g.lastY = t.clientY;
    },
    /** A finger lifts: a swipe down closes the fitted slide, a double tap zooms in or fits it again. */
    end(event) {
      const g = this.gesture;
      if (!g) return;
      if (event.touches.length) { this.gesture = g.kind === 'pinch' ? { kind: 'pan', lastX: event.touches[0].clientX, lastY: event.touches[0].clientY } : g; return; }
      this.gesture = null;
      const point = event.changedTouches[0];
      if (!point || g.kind === 'pinch') return;
      if (slideViewSwipeDown(point.clientX - g.x, point.clientY - g.y, this.zoom)) { this.close(); return; }
      if (g.kind === 'tap') {
        if (event.timeStamp - this.lastTap < 320) { this.zoom = this.zoom > 1 ? 1 : 2; this.x = this.y = 0; this.paint(); this.lastTap = 0; }
        else this.lastTap = event.timeStamp;
      }
    },
  };
