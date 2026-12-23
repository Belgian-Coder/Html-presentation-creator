//@ Section 9: touch on the slide (swipe, tap, pinch and move), set up by setUpTouch.
//@ uses: phoneEdgeSide, CONFIG, deck, stage, state, clamp, glide, storage, editorIsOpen, showToast, markInterface, ui, sync, goNext, goBack, showControlsBriefly, toggleControls, isBlank, setBlank, ink, slideJump, phoneSlideView, settingsPanel, reviewMode, presenter, pointerTools, hapticTick, currentScene, PHONE_PLAY, phoneView (from 01-config, 02-state, 03-helpers, 03c-interface, 04-texts, 05-sync, 09-controls-bar, 09-controls-modal, 13-settings-panel, 22b-review, 10-timer, 16c-phone-view, 16c-phone-slide-view, 08-navigation-2, 09-controls-ink, 09-controls-pointer)
//@ where: shared
  /* ---- Touch: a finger on the slide (a phone or tablet) ----
     One finger: a swipe changes slides (the slide follows the finger a little, then snaps back); a tap on the left or right third
     goes back or on, a tap in the middle shows or hides the controls. Two fingers pinch the slide bigger; then one finger moves it
     and a double tap fits it again. */
  const touchView = {
    zoom: 1, x: 0, y: 0,   // the pinched slide: its size (1 = fitted) and how far it sits from the middle, in px
    gesture: null,         // what the fingers do now: { kind: 'tap' | 'swipe' | 'pan' | 'pinch', ... }
    lastTap: 0,
    maxZoom: 4,
    own: 'input, select, textarea, video[controls], audio[controls], canvas, iframe, [contenteditable="true"], .ba-divider, .narrated-transcript, [aria-modal="true"], .review-panel, .phone-slide-view, .phone-menu, .phone-scrim',   // (things a finger drags or scrolls: they keep it; round 247: a swipe on the ⋯ sheet or its scrim moves no slide)
    press: 'a, button, summary, label, [role="button"], [data-goto], [data-href], .live-captions',   // (things a tap presses: a swipe may start on them, a tap is theirs)

    /** True while a window, the editor or the pen has the finger; an extra window only follows the presenter. */
    busy() { return sync.kind.follows || settingsPanel.isOpen() || editorIsOpen() || ink.mode; },
    /** True when a touch is on the audience slide (not on the presenter view's own). */
    onSlide(target) { return stage.parentElement === deck && (target === deck || stage.contains(target)); },   // (the presenter view's own slide is not it)
    /** True when a touch is on the presenter view's own slide (not on its private search). */
    onOwnSlide(target) { return !!presenter.panel && !!target.closest('.presenter-main') && !target.closest('.qa-layer'); },

    /** A finger touches: works out whether it may become a swipe, a tap, a move or a pinch. */
    start(event) {
      const touches = event.touches;
      if (event.target.closest('.controls, .slide-jump')) { showControlsBriefly(true); this.gesture = null; return; }   // (a finger on the controls scrubs the chapter bar: no swipe)
      if (slideJump.isOpen()) { slideJump.close(); this.gesture = { kind: 'dismiss', x: touches[0].clientX, y: touches[0].clientY }; return; }   // (a touch outside the slide list closes it and does nothing else: see end)
      if (this.busy()) { this.gesture = null; return; }
      const onSlide = this.onSlide(event.target);
      if (touches.length === 2 && onSlide) this.beginPinch(touches);
      else if (touches.length === 2 && !onSlide && pointerTools.isOn() && this.onOwnSlide(event.target)) {   // (two fingers on the presenter's preview: the spotlight circle grows and shrinks)
        const [a, b] = touches;
        this.gesture = { kind: 'spotpinch', size: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1 };
      }
      else if (touches.length === 1 && !onSlide && pointerTools.isOn() && this.onOwnSlide(event.target)) {   // (the presenter's slide with the spotlight or zoom on: a finger places it and drags it, no swipe)
        this.gesture = { kind: 'spot' };
        if (!this.spotHinted) { this.spotHinted = true; showToast(ui('touch.spotHint'), 'search'); }
        pointerTools.moveTo(touches[0].clientX, touches[0].clientY);
      }
      else if (touches.length === 1 && !event.target.closest(this.own)) {
        this.gesture = { kind: 'tap', edge: touches[0].clientX < 24, onSlide, own: !onSlide && this.onOwnSlide(event.target), press: !!event.target.closest(this.press) || (!deck.classList.contains('is-phone-view') && (!!event.target.closest('.fx-poll.is-grown .poll-votes') || (onSlide && !!event.target.closest('.quiz-answers > *')))), x: touches[0].clientX, y: touches[0].clientY, lastX: touches[0].clientX, lastY: touches[0].clientY, at: event.timeStamp };
      }
      else this.gesture = null;
    },
    /** A finger moves: the slide follows a swipe, moves when pinched bigger, or grows with a pinch. */
    move(event) {
      const g = this.gesture, touches = event.touches;
      if (!g) return;
      if (g.kind === 'pinch') { if (touches.length === 2) this.pinch(touches); return; }
      if (g.kind === 'spotpinch') {
        if (touches.length !== 2) return;
        const size = Math.hypot(touches[0].clientX - touches[1].clientX, touches[0].clientY - touches[1].clientY) || g.size;
        pointerTools.resize(Math.log(size / g.size) / Math.log(CONFIG.pointer.wheelFactor));
        g.size = size;
        return;
      }
      if (g.kind === 'spot') { if (touches.length === 1) pointerTools.moveTo(touches[0].clientX, touches[0].clientY); return; }
      if (touches.length !== 1) return;
      const dx = touches[0].clientX - g.x, dy = touches[0].clientY - g.y;
      if (g.kind === 'tap' && Math.hypot(dx, dy) > 10) g.kind = this.zoom > 1 && g.onSlide ? 'pan' : Math.abs(dx) > Math.abs(dy) ? 'swipe' : 'other';   // (a finger that moved is no tap; only a finger on the zoomed slide moves it)
      if (g.kind === 'pan') this.place(this.zoom, this.x + touches[0].clientX - g.lastX, this.y + touches[0].clientY - g.lastY);
      else if (g.kind === 'swipe' && g.onSlide) this.paint(clamp(dx * .35, -70, 70), 0, 1);   // (the slide follows a little)
      g.lastX = touches[0].clientX;
      g.lastY = touches[0].clientY;
    },
    /** A finger lifts: a swipe or tap does its job, a pinch goes on as a move with the other finger. */
    end(event) {
      const g = this.gesture;
      if (!g) return;
      if (event.touches.length) {   // (one finger of a pinch lifted: the other one moves the slide)
        this.gesture = g.kind === 'pinch' ? { kind: 'pan', onSlide: true, lastX: event.touches[0].clientX, lastY: event.touches[0].clientY } : g;
        return;
      }
      this.gesture = null;
      if (g.kind === 'spot' || g.kind === 'spotpinch') { event.preventDefault(); return; }   // (lifting leaves the spotlight where it is; no click follows)
      const point = event.changedTouches[0], dx = point.clientX - g.x, dy = point.clientY - g.y;
      if (g.kind === 'dismiss') { if (event.type === 'touchend' && Math.hypot(dx, dy) <= 10) event.preventDefault(); return; }   // (the tap that closed the list makes no click; a swipe or scroll is left alone)
      if (g.kind === 'pinch' || g.kind === 'pan') { if (this.zoom < 1.08) this.fit(); }   // (a pinch ends as a one-finger move when one finger lifts first)
      else if (g.kind === 'swipe') {
        this.glide(() => this.paint(0, 0, 1));
        if (event.type === 'touchend' && !g.edge && Math.abs(dx) > CONFIG.swipe.minDistancePx && Math.abs(dx) > Math.abs(dy) * CONFIG.swipe.horizontalRatio) { hapticTick(); moveUnlessBlank(dx < 0 ? goNext : goBack); this.swipes = (this.swipes || 0) + 1; if (this.swipes >= CONFIG.swipe.turnHintAfter) this.hintTurn(); }
      }
      else if (g.kind === 'other' && g.onSlide && event.type === 'touchend' && deck.classList.contains('is-phone-view') && -dy > CONFIG.swipe.minDistancePx && -dy > Math.abs(dx) * CONFIG.swipe.horizontalRatio) slideJump.open(byId('slideCounter'));   // (a phone upright: a swipe up brings the sheet of all slides; a pull down on its head closes it)
      else if (g.kind === 'tap' && !g.press && event.type === 'touchend' && g.onSlide && event.timeStamp - g.at < 400 && !reviewMode.isOpen() && !this.playedByTouch(event.target) && this.tapped(g.x, g.y, event.timeStamp, event.target)) event.preventDefault();   // (the slide changed: the browser's click must not land on the new one)
      else if (g.kind === 'tap' && g.own && !g.press && event.type === 'touchend' && event.timeStamp - g.at < 400 && !pointerTools.isOn() && (!this.playedByTouch(event.target) || event.target?.closest?.('.fx-poll:not(.is-grown)')) && this.tappedOwn(g.x)) event.preventDefault();
    },
    /** True for a tap on a part played by touch (a poll row, a what-if chip) on a phone lying down: the tap is that part's own, so no Back, Next or bar change moves the slide under the finger before its click lands. */
    playedByTouch(target) {
      return !deck.classList.contains('is-phone-view') && !!(target && target.closest && (target.closest('.fx-live.fx-wheel, .fx-live.fx-before-after') || (control => control && !!control.closest(PHONE_PLAY))(target.closest('button, input, label, li, select, [role="button"], .fx-poll'))));   // (a control of the effect, not its empty part: a tap there still wakes the bar or turns the slide; the wheel and the before-after slider answer a tap anywhere on them)
    },
    /** A tap: zoomed in, a second tap soon after fits the slide again; else the sides go back and on, the middle shows or hides the controls.
        True when the browser's click must not follow (another slide or step, or the bar woke up). */
    tapped(x, y, time, target) {
      if (isBlank()) { setBlank(false); return true; }   // (the first tap only shows the slide again: its click must not press what was under the black screen)
      if (picturePopout.takesTap(x, y)) return false;   // (a picture that opens, or the open one: its click does it, section 8)
      if (this.zoom > 1) {
        const again = time - this.lastTap < 320;
        this.lastTap = time;
        if (again) { this.fit(); return true; }   // (the second tap only fits: no click on what comes under the finger)
      }
      else if (deck.classList.contains('is-phone-view') && phoneEdgeSide(x, innerWidth)) { if (x < 24) goBack(); else goNext(); return true; }   // (a phone held upright: the screen's edge still goes back and on)
      else if (deck.classList.contains('is-phone-view')) {   // (a phone held upright: a tap on the picture never moves the talk)
        const control = target && target.closest ? target.closest('button, input, label, li, select, [role="button"], .fx-poll') : null;
        if (control && !control.closest('.fx-poll') && control.closest(PHONE_PLAY)) return false;   // (another control played by touch keeps its own tap; a poll's picture only opens the slide, its answers are the buttons below: round 257)
        phoneSlideView.open(); return true;   // (the rest of the picture opens the slide full screen, live for a slide played by touch)
      }
      else if (this.onStartHint(x, y)) { goNext(); return true; }
      else if (y > innerHeight - CONFIG.controls.wakeZonePx && deck.classList.contains('is-idle')) { showControlsBriefly(true); return true; }   // (the bar's own place: it comes back, and the same tap's click must not press a bar button)
      else if (x < innerWidth / 3) { goBack(); return true; }
      else if (x > innerWidth * 2 / 3) { goNext(); return true; }
      else toggleControls();
      return false;
    },
    /** True for a tap on (or a finger's width around) the first slide's "Swipe left to start" line: a tap there starts the talk, as a swipe does. */
    onStartHint(x, y) {
      const line = state.currentIndex === 0 && currentScene() && currentScene().querySelector('.on-touch');
      const box = line && line.getClientRects().length ? line.getBoundingClientRect() : null;
      return !!box && x > box.left - 16 && x < box.right + 16 && y > box.top - 16 && y < box.bottom + 16;
    },
    /** A tap on the presenter's own slide: its left third goes back, its right third on. True when it did. */
    tappedOwn(x) {
      const box = presenter.panel.querySelector('.presenter-main').getBoundingClientRect();
      if (x < box.left + box.width / 3) { moveUnlessBlank(goBack); return true; }
      if (x > box.right - box.width / 3) { moveUnlessBlank(goNext); return true; }
      return false;
    },

    /** Two fingers: the slide grows and shrinks with them, and the point between them stays between them. */
    beginPinch(touches) {
      const [a, b] = touches;
      this.gesture = { kind: 'pinch', onSlide: true, size: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1, zoom: this.zoom, x: this.x, y: this.y, centre: [(a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2] };
      this.paint(this.x, this.y, this.zoom);   // (a swipe's shift ends)
      if (!this.hinted && this.zoom === 1) { this.hinted = true; showToast(ui('touch.zoomHint'), 'search'); }
    },
    /** Two fingers: the slide grows or shrinks around the point between them. */
    pinch(touches) {
      const g = this.gesture, [a, b] = touches;
      const zoom = clamp(g.zoom * Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) / g.size, 1, this.maxZoom);
      const view = this.view(), middle = [(a.clientX + b.clientX) / 2 - view.cx, (a.clientY + b.clientY) / 2 - view.cy];
      const start = [(g.centre[0] - view.cx - g.x) / g.zoom, (g.centre[1] - view.cy - g.y) / g.zoom];   // (the slide point that was between the fingers)
      this.place(zoom, middle[0] - zoom * start[0], middle[1] - zoom * start[1]);
    },
    /** Sets the zoom and the place; the slide never leaves the screen (a slide smaller than the screen stays in the middle). */
    place(zoom, x, y) {
      const fitted = Number(stage.style.getPropertyValue('--stage-scale')) || 1;
      const room = (size, view) => Math.max(0, (size * fitted * zoom - view) / 2), view = this.view();
      this.zoom = zoom;
      this.x = zoom > 1 ? clamp(x, -room(CONFIG.stage.width, view.w), room(CONFIG.stage.width, view.w)) : 0;
      this.y = zoom > 1 ? clamp(y, -room(CONFIG.stage.height, view.h), room(CONFIG.stage.height, view.h)) : 0;
      this.paint(this.x, this.y, zoom);
    },
    /** The part of the screen the slide may fill and its middle: the whole window, or on a phone held upright only the strip over the words. */
    view() {
      const phone = deck.classList.contains('is-phone-view'), top = parseFloat(getComputedStyle(stage).top) || innerHeight / 2;
      return { w: innerWidth, h: phone ? parseFloat(deck.style.getPropertyValue('--phone-slide-height')) || innerHeight : innerHeight, cx: innerWidth / 2, cy: top };
    },
    /** Shows a Reset zoom chip over the slide while it is pinched bigger (a finger lifts and the zoom stays: the chip and a double tap fit it again). */
    zoomChip(on) {
      if (!this.chip && on) {
        this.chip = document.createElement('button');
        this.chip.type = 'button';
        this.chip.className = 'touch-zoom-reset';
        this.chip.textContent = ui('touch.resetZoom');
        markInterface(this.chip);
        this.chip.addEventListener('click', () => this.fit());
        deck.appendChild(this.chip);
      }
      if (this.chip) this.chip.hidden = !on;
      deck.classList.toggle('is-touch-zoomed', on);
    },
    /** Writes the place and size into the stage's own transform (css .stage), so the slide zooms around the middle of the screen. */
    paint(x, y, zoom) {
      stage.style.setProperty('--touch-x', x ? x + 'px' : '');
      stage.style.setProperty('--touch-y', y ? y + 'px' : '');
      stage.style.setProperty('--touch-zoom', zoom > 1 ? zoom : '');
      this.zoomChip(zoom > 1);
    },
    /** The slide fits the screen again (a new slide does this too). */
    fit() { if (this.zoom > 1) this.glide(() => this.place(1, 0, 0)); },
    /** Runs `change` with a short glide (css .is-gliding). */
    glide(change) {
      stage.classList.add('is-gliding');
      change();
      clearTimeout(this.glideTimer);
      this.glideTimer = setTimeout(() => stage.classList.remove('is-gliding'), 260);
    },
    /** A few swipes on a phone held upright (never in its first seconds, so the swipe tip and the words come first): a tip, once, that a slide lying down is bigger. */
    hintTurn(tries = 0) {
      if (innerWidth > 600 || innerHeight < innerWidth || performance.now() < CONFIG.swipe.turnHintNotBeforeMs || storage.read(CONFIG.storageKeys.touchHint) === 'yes') return;
      if (deck.classList.contains('is-talk-end')) return;   // (the end screen of the talk: its list and Back button are the way on; no tip over the tiles)
      if (deck.classList.contains('is-presenter')) return;   // (the presenter view on a phone: its notes and buttons fill the screen, and an upright phone is meant; no tip over them)
      const scene = currentScene();
      if (scene && scene.querySelector(PHONE_PLAY)) return;   // (a slide played by touch already shows the Turn your screen chip under its words: one hint is enough; the tip waits for another slide)
      const covered = Array.from(document.querySelectorAll('[role="dialog"], .phone-menu:not([hidden]), [aria-modal="true"], dialog[open], .settings-panel:not([hidden]), .fullscreen-hint')).some(open => open.getClientRects().length);
      if (covered) {   // (a dialog, a panel or the swipe tip is open: the tip waits, so it never covers its buttons or the other tip)
        clearTimeout(this.turnTimer);
        if (tries < 40) this.turnTimer = setTimeout(() => this.hintTurn(tries + 1), 1500);
        return;
      }
      storage.write(CONFIG.storageKeys.touchHint, 'yes');
      showToast(ui('touch.turnHint'), 'phone');
    },
  };

  /** Listens to the touches of the page (in the capture phase). */
  function setUpTouch() {
    // (the capture phase: touchView sees every touch first, and what it does not take, the slide's own parts get as usual)
    document.addEventListener('touchstart', event => touchView.start(event), { passive: true, capture: true });
    document.addEventListener('touchmove', event => touchView.move(event), { passive: true, capture: true });
    document.addEventListener('touchend', event => touchView.end(event), { capture: true });
    document.addEventListener('touchcancel', event => touchView.end(event), { capture: true });
  }
