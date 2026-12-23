//@ Section 16c: phoneSlideView, the slide of a phone held upright opened full screen by a tap on its picture (turned to fill the screen, pinch to zoom, a tap at an end (a chevron shows it) or a swipe sideways goes back or on, upright, a swipe down closes it; turned, swipes along the slide move and the Close button, Esc or turning the phone close it).
//@ uses: deck, stage, state, CONFIG, hapticTick, goNext, goBack, currentScene, stepsOf, finishQuietly, shownLanguage, readingText, makeStillCopy, fitHeroTitles, runSafely, trapTab, ui, uiIcon, markInterface, announce, phoneClickText, phoneView, byId, PHONE_LIVE (from 16c-phone-view, 02-state, 01-config, 10-stills-print, 07-cover-title, 03-helpers, 04-texts, 03b-icons, 03c-interface, 08-navigation-2, 04b-languages, 16c-reading-text)
//@ where: shared
  /* ---- Phone slide view ----
     In the phone view a tap on the slide's picture never moves the talk: it opens the slide full screen over everything (a still copy
     at the click the talk is on). On a screen taller than wide it opens turned a quarter (the 16:9 slide then fills the screen's whole height and
     width: 1.78 times bigger than upright, nothing cropped; the Turn button puts it upright). Two fingers zoom it (1 to 4 times), one finger moves it when it is zoomed,
     a double tap fits it again, a tap at the slide's left or right quarter (or in the margin beyond it, a chevron shows each) or a swipe sideways goes back or on (the view follows),
     the Close button or Esc closes it, and so does a swipe down (fitted) on an upright slide; on a turned slide every swipe goes along the slide (the screen's up and down are on and back),
     so there it never closes (round 242: turning the phone closes it too, as the phone view ends).
     A slide or click the talk moves to by other means closes it. Run-time only, never saved.
     Round 243: a slide played by touch (PHONE_LIVE, 16c-phone-view: a what-if, a poll, a wheel, and since round 245 a kanban and an applause meter; not a webcam) opens LIVE: the slide itself moves into the view (no copy), so a finger drags the
     what-if's slider and taps a poll's answers on the big slide, and its click state is the talk's own; it goes back into the stage when the view closes or the talk leaves it. */

  /** Which edge a tap at `x` (px) on a `width` px wide screen is on: -1 the left (back), 1 the right (on), 0 neither; the one rule of the phone view's picture, words and full-screen slide. */
  function phoneEdgeSide(x, width) { return x < 24 ? -1 : x > width - 24 ? 1 : 0; }

  /** Where the full-screen slide sits: { zoom 1 to 4, x and y (px from the middle, kept so the slide never leaves the screen), base (the fitted scale) }; `screen` and `slide` are { w, h }. */
  function slideViewPlace(zoom, x, y, screen, slide) {
    const base = Math.min(screen.w / slide.w, screen.h / slide.h), z = Math.min(4, Math.max(1, zoom));
    const room = (size, view) => Math.max(0, (size * base * z - view) / 2);
    const clampTo = (value, limit) => Math.min(limit, Math.max(-limit, value));
    return { zoom: z, base, x: z > 1 ? clampTo(x, room(slide.w, screen.w)) : 0, y: z > 1 ? clampTo(y, room(slide.h, screen.h)) : 0 };
  }
  /** Which end of the fitted full-screen slide a tap is on: -1 back, 1 on, 0 neither. `along`: the tap's place on the slide's own left-to-right line (px from where that line
      enters the screen), `from` and `to`: where the slide begins and ends on it, `length`: the screen on it. A quarter of the slide (at least 64 px) at each end, through the
      margin beyond it, but never the outer `guard` px of the screen (the system's own edge gestures). */
  function slideViewSide(along, from, to, length, guard) {
    if (along < guard || along > length - guard) return 0;
    const zone = Math.max(64, (to - from) / 4);
    return along < from + zone ? -1 : along > to - zone ? 1 : 0;
  }
  /** A swipe sideways on the screen (dx, dy px) of a fitted slide: 1 on (to the left), -1 back (to the right), 0 none (short, mostly up or down, or zoomed in). */
  function slideViewSwipeSide(dx, dy, zoom) { return zoom <= 1.02 && Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5 ? (dx < 0 ? 1 : -1) : 0; }
  /** True for a swipe down (dx, dy px) that closes the fitted slide: far enough, and more down than sideways. */
  function slideViewSwipeDown(dx, dy, zoom) { return zoom <= 1.02 && dy > 70 && dy > Math.abs(dx) * 1.5; }

  /** Where a chevron sits on the fitted slide's own line (px from where that line enters the screen): centred in the margin beyond the slide's end when the margins are at least
      48 px (`stop`: where the room past the on end stops, the hint's top while the hint sits there; 40 px are needed), else in the middle of the end zone. `ends` is phoneSlideView.ends(). */
  function slideViewArrowAlong(back, ends, stop) {
    const end = Math.min(ends.length, stop);
    if (ends.from >= 48 && (back || end - ends.to >= 40)) return back ? ends.from / 2 : (ends.to + end) / 2;
    const inner = back ? ends.from + ends.zone : ends.to - ends.zone, outer = back ? Math.max(ends.guard, ends.from) : Math.min(ends.length - ends.guard, ends.to);
    return (inner + outer) / 2;
  }
  /** The element to give the focus back to when the full-screen slide closes: the first of `candidates` that is on the page and seen (not hidden, not inert), else null. */
  function slideViewFocusBack(candidates) {
    return candidates.find(element => !!element && element.isConnected && element !== document.body && element.getClientRects().length > 0 && !element.closest('[inert]')) || null;
  }

  const SLIDE_VIEW_GUARD = 24;   // px at each side of the screen where a tap does nothing (the system's back, home and notification gestures start there)

  const phoneSlideView = {
    layer: null,       // the open layer, or null
    stageBox: null,    // the box (1600 x 900 slide px) that holds the copy
    zoom: 1, x: 0, y: 0,
    gesture: null,     // { kind: 'tap' | 'pan' | 'pinch', ... }
    lastTap: 0,
    returnTo: null,    // the element that had the focus before
    inerted: [],       // the page parts made inert while it is open
    turned: false,     // the slide is turned a quarter to fill an upright screen
    movedAt: -1e4,     // when an edge tap last moved the talk (the view follows it for a moment instead of closing)
    keys: null,        // the keyboard listener of the document while it is open
    quietTimer: 0,     // the timer that fades the chevrons
    touchedAt: -1e4,   // when a finger last lifted from it (the click the browser makes after a tap is not a second press)
    lifted: null,      // the live slide moved into the view (PHONE_LIVE), or null (a still copy shows)
    liftMark: null,    // the comment that keeps the lifted slide's place in the stage
    liftFreed: [],     // the slide's controls that were inert in the phone view's miniature, freed while it is lifted

    /** True while the slide is open. */
    isOpen() { return !!this.layer; },
    /** The phone view's keyboard way in (round 243): a button over the slide's picture, seen only as a ring round the picture when Tab reaches it; Enter or Space opens the slide full screen (a finger taps the picture itself, which the button lets through). */
    pictureButton() {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'phone-open-slide';
      button.textContent = ui('phone.openSlideFull');
      markInterface(button);
      button.addEventListener('click', () => this.open());
      button.addEventListener('keydown', event => { if ((event.key === 'Enter' || event.key === ' ') && !event.altKey && !event.ctrlKey && !event.metaKey) event.stopPropagation(); });   // (the button's own press, never Next)
      return button;
    },
    /** Opens the live slide full screen (a still copy at the click the talk is on). */
    open() {
      if (this.layer || state.currentIndex < 0) return;
      const layer = this.layer = document.createElement('div');
      layer.className = 'phone-slide-view still-slide';
      layer.setAttribute('role', 'dialog');
      layer.setAttribute('aria-modal', 'true');
      layer.setAttribute('aria-label', ui('phone.slideView'));
      layer.setAttribute('aria-describedby', 'psvWords');
      layer.tabIndex = -1;   // (round 244: a tap on a part of the slide that takes no focus, a poll row, leaves the focus in the layer, never on the page behind it)
      if (performance.now() - (hapticTick.touchedAt || -1e4) < 800) layer.classList.add('is-touch-opened');   // (round 244: only when a finger opened it, the picture or the ⋯ item: the Close button then shows no focus ring until a key is pressed; Enter shows it at once)
      markInterface(layer);
      this.stageBox = document.createElement('div');
      this.stageBox.className = 'psv-stage';
      this.stageBox.lang = shownLanguage();   // (the slide's words are in the slides' language, whatever the interface says)
      layer.appendChild(this.stageBox);
      const words = document.createElement('p');
      words.id = 'psvWords';
      words.className = 'sr-only';
      words.lang = shownLanguage();
      layer.appendChild(words);
      this.fill();
      const turn = document.createElement('button');   // (Turn before Close: the Tab order follows the screen, top left then top right)
      turn.type = 'button';
      turn.className = 'psv-turn';
      turn.setAttribute('aria-label', ui('phone.slideViewTurn'));
      turn.setAttribute('aria-pressed', 'false');   // (a switch: the slide is turned or not; paint() keeps it)
      turn.innerHTML = uiIcon('rotateCcw');
      turn.addEventListener('click', () => { this.turned = !this.turned; this.zoom = 1; this.x = this.y = 0; this.paint(); });
      layer.appendChild(turn);
      const close = document.createElement('button');
      close.type = 'button';
      close.className = 'psv-close';
      close.setAttribute('aria-label', ui('phone.slideViewClose'));
      close.innerHTML = uiIcon('close');
      close.addEventListener('click', () => this.close());
      layer.appendChild(close);
      [[-1, 'controls.previous'], [1, 'controls.next']].forEach(([side, label]) => {   // (a chevron in each end zone: where a tap goes back or on)
        const chevron = document.createElement('button');
        chevron.type = 'button';
        chevron.className = 'psv-chevron ' + (side < 0 ? 'is-back' : 'is-on');
        chevron.setAttribute('aria-label', ui(label));
        chevron.innerHTML = uiIcon('chevron');
        chevron.addEventListener('click', () => { if (performance.now() - this.touchedAt > 700) this.step(side); });   // (a finger's tap is a zone tap, read in end(): the click the browser makes after it is not a second one)
        layer.appendChild(chevron);
      });
      const hint = document.createElement('p');
      hint.className = 'psv-hint';
      layer.appendChild(hint);   // (its words follow the turn: paint())
      layer.addEventListener('touchstart', event => { this.wake(); this.start(event); }, { passive: true });
      layer.addEventListener('touchmove', event => this.move(event), { passive: false });
      layer.addEventListener('touchend', event => this.end(event), { passive: false });   // (a tap that moved the talk keeps the browser's click off the new slide: a live slide's control may sit there)
      layer.addEventListener('touchcancel', () => { this.gesture = null; }, { passive: true });
      layer.addEventListener('click', event => this.pressLive(event));
      layer.addEventListener('input', () => { if (this.lifted) this.redrawWords(); });
      this.keys = event => {   // (on the document, so Esc and Tab work after a tap on the slide moved the focus away from the buttons)
        layer.classList.remove('is-touch-opened');
        const arrow = { ArrowLeft: -1, ArrowRight: 1, PageUp: -1, PageDown: 1 }[event.key];
        if (arrow && this.lifted && event.target.closest && event.target.closest('input, select') && this.lifted.contains(event.target)) { if (event.key.startsWith('Page')) event.stopPropagation(); return; }   // (the live what-if's slider takes its own arrows, PageUp and PageDown: none moves the talk or closes the view, round 244)
        if (arrow && !event.altKey && !event.ctrlKey && !event.metaKey) { event.stopPropagation(); event.preventDefault(); this.wake(); this.step(arrow); }   // (the keys of the view: they move the talk and the view follows, never close it)
        else if (event.key === 'Escape') { event.stopPropagation(); event.preventDefault(); this.close(); }
        else if (event.key === 'Tab') trapTab(layer, event);   // (Tab stays in the view: a live slide's own controls, then Turn, Close and the chevrons)
      };
      document.addEventListener('keydown', this.keys, true);
      this.returnTo = document.activeElement;
      this.zoom = 1; this.x = 0; this.y = 0;
      this.turned = innerHeight > innerWidth * 1.2;
      deck.appendChild(layer);
      this.inerted = Array.from(deck.children).filter(part => part !== layer && !part.inert);   // (the page behind is out of reach of Tab and screen readers)
      this.inerted.forEach(part => { part.inert = true; });
      this.paint();
      if (this.lifted) finishQuietly(this.lifted);   // (moving a slide starts its entrances anew: what it showed is finished at once; it is on the page only now)
      close.focus({ preventScroll: true });
      this.wake();
      announce(ui(this.turned ? 'phone.slideViewOpenedTurned' : 'phone.slideViewOpened'), true);
    },
    /** Shows the chevrons and lets them fade again after 2 s (a finger or a move brings them back). */
    wake() {
      if (!this.layer) return;
      this.layer.classList.remove('is-quiet');
      clearTimeout(this.quietTimer);
      this.quietTimer = setTimeout(() => { if (this.layer) this.layer.classList.add('is-quiet'); }, 2000);
    },
    /** Puts the live slide's still copy (at the click the talk is on) and its words for a screen reader into the open view. */
    fill() {
      const scene = currentScene();
      if (this.lifted && this.lifted !== scene) this.putBack();   // (the talk left the live slide: it goes home before anything else is shown)
      const live = !!scene && !!scene.querySelector(PHONE_LIVE);
      this.layer.classList.toggle('is-live', live);
      this.layer.classList.toggle('still-slide', !live);   // (a live slide keeps its own motion: the what-if's bars and the wheel move as on the stage)
      if (live) this.lift(scene);
      else {
        this.stageBox.replaceChildren(makeStillCopy(state.currentIndex, state.step));
        runSafely('phone slide view cover title', () => fitHeroTitles(this.stageBox));
      }
      runSafely('phone slide view words', () => {
        const reading = readingText.read(currentScene(), true), box = document.createElement('div');
        box.innerHTML = reading.html;
        const text = (reading.title ? reading.title + '. ' : '') + box.textContent.replace(/\s+/g, ' ').trim();
        const words = this.layer.querySelector('#psvWords'), place = document.createElement('span');
        words.textContent = text;
        place.lang = 'en';   // (the click's place is an interface text, in English; the words before it are the slide's)
        const total = stepsOf(currentScene());
        place.textContent = total ? ' (' + phoneClickText(state.step, total) + ')' : '';   // (the same words as the bar's counter; a slide without clicks says none)
        words.appendChild(place);
      });
      this.shownKey = state.currentIndex + ':' + state.step;   // (what the view shows now: a second refresh for the same place does nothing)
    },
    /** Moves the live slide `scene` into the view (once; a comment keeps its place in the stage) and frees the controls the phone view's miniature keeps out of reach. */
    lift(scene) {
      if (this.lifted === scene) return;
      this.liftMark = document.createComment('phone slide view');
      scene.before(this.liftMark);
      this.stageBox.replaceChildren(scene);
      this.lifted = scene;
      this.liftFreed = [...scene.querySelectorAll('.fx-what-if :is(.wi-controls, .wi-chips)[inert]')];   // (only the miniature's controls: a click part held back by its cue stays inert)
      this.liftFreed.forEach(part => { part.inert = false; });
      phoneView.showStageWords(scene);   // (round 244: the phone view's aria-hidden and tabindex marks come off: here the slide itself is read and its controls are Tab stops)
    },
    /** Puts the lifted live slide back in its place in the stage (the phone view's miniature keeps its controls out of reach again). */
    putBack() {
      const scene = this.lifted;
      if (!scene) return;
      if (this.liftMark && this.liftMark.parentNode) this.liftMark.replaceWith(scene); else stage.appendChild(scene);
      if (deck.classList.contains('is-phone-view')) this.liftFreed.forEach(part => { part.inert = true; });   // (a phone turned to lie down has no miniature: the controls stay free)
      this.lifted = this.liftMark = null;
      this.liftFreed = [];
      if (phoneView.on) phoneView.hideStageWords(currentScene());   // (back in the miniature: the words stand in for it again)
    },
    /** What a finger on `target` meets on the lifted live slide: 'drag' (a what-if's slider: the finger is its own, no tap or swipe of the view), 'tap' (a button or a poll's row:
        a tap is its own, a swipe still moves the talk) or '' (the rest of the slide). */
    liveControl(target) {
      if (!this.lifted || !target || !target.closest || !this.lifted.contains(target)) return '';
      const control = target.closest('button, input, label, select, [role="button"], [role="slider"], .fx-poll');
      if (!control || !control.closest(PHONE_LIVE)) return '';
      return control.matches('input, select, [role="slider"]') ? 'drag' : 'tap';
    },
    /** A click on the lifted live slide: a poll row is this device's vote (the same one vote as the answer buttons of the words; a tap on another row moves it). */
    pressLive(event) {
      if (this.lifted && event.target.closest && event.target.closest('.fx-what-if button') && this.lifted.contains(event.target)) this.redrawWords();   // (a preset of the what-if)
      const row = this.lifted && event.target.closest && event.target.closest('.fx-poll');
      if (!row || !this.lifted.contains(row) || event.target.closest('.fx-adjust') || performance.now() - this.movedAt < 700) return;   // (the click that follows a tap which moved the talk is not a vote)
      const label = row.querySelector('.poll-label');
      if (!label || !phoneView.castVote(this.lifted, readingText.text(label))) return;
      phoneView.tapFeedback(row, true, event.clientX || event.clientY ? [event.clientX, event.clientY] : null);
      this.redrawWords();
    },
    /** The words under the slide follow a change made on the lifted live slide (a vote, a slider): the stage, which listens for that, does not hold it now. */
    redrawWords() { clearTimeout(phoneView.drawTimer); phoneView.drawTimer = setTimeout(() => phoneView.draw(), 120); },
    /** The talk moved on by this view's own edge tap: the view shows the new slide (fitted) instead of closing. */
    refresh() {
      if (this.shownKey === state.currentIndex + ':' + state.step) return;   // (already drawn for this place: update() and step() both ask)
      this.zoom = 1; this.x = this.y = 0;
      this.fill();
      this.paint();   // (the screen reader words of the move are the talk's own: the new slide's title and place, or the words a click brings in, in the slides' language)
    },
    /** True when the talk's move is the one an edge tap asked for just now (update() then refreshes the view instead of closing it). */
    follows() { return !!this.layer && performance.now() - this.movedAt < 1500; },
    /** An edge tap: goes back (-1) or on (1) in the talk, and the view shows where it landed. */
    step(side) {
      this.movedAt = performance.now();
      this.wake();
      if (this.layer) this.layer.classList.add('is-moved');   // (the hint has done its work: it goes, and its place is an end zone again)
      if (side < 0) goBack(); else goNext();
      if (this.layer) this.refresh();
    },
    /** Closes it and gives the focus back; true when it was open. */
    close() {
      if (!this.layer) return false;
      document.removeEventListener('keydown', this.keys, true);
      this.keys = null;
      const touchOpened = this.layer.classList.contains('is-touch-opened');   // (round 245: a finger opened it and no key was pressed since; a turn of the phone that closes it is no key either)
      const lifted = this.lifted;
      this.putBack();   // (a live slide goes home first)
      if (lifted) finishQuietly(lifted);   // (moved back: no entrance plays again)
      this.layer.remove();
      this.inerted.forEach(part => { part.inert = false; });
      this.inerted = [];
      this.layer = this.stageBox = this.gesture = null;
      clearTimeout(this.quietTimer);
      const region = byId('srAnnouncer');   // (the live region still says the view is open: it says it closed, unless the talk has said something since)
      if (region && [ui('phone.slideViewOpened'), ui('phone.slideViewOpenedTurned')].includes(region.textContent)) announce(ui('phone.slideViewClosed'), true);
      const back = slideViewFocusBack([this.returnTo, document.querySelector('.phone-text'), stage, byId('btnNext')]);   // (opened by a tap, the focus was on the page: it goes to the words; after a turn of the phone they are hidden, so the stage)
      const byTouch = touchOpened || performance.now() - this.touchedAt < 1000;   // (a finger opened or closed it: the focus moves without a ring)
      if (back) { if (back.tabIndex < 0 && !back.hasAttribute('tabindex')) back.tabIndex = -1; back.focus(byTouch ? { preventScroll: true, focusVisible: false } : { preventScroll: true }); }
      this.returnTo = null;
      return true;
    },
    /** Writes the zoom and place into the copy's transform (the slide fitted to the screen, then shifted and zoomed round the middle). */
    paint() {
      if (!this.layer) return;
      const real = { w: this.layer.clientWidth || innerWidth, h: this.layer.clientHeight || innerHeight }, screen = this.turned ? { w: real.h, h: real.w } : real, slide = { w: CONFIG.stage.width, h: CONFIG.stage.height };
      const place = slideViewPlace(this.zoom, this.x, this.y, screen, slide);
      this.zoom = place.zoom; this.x = place.x; this.y = place.y;
      const scale = place.base * place.zoom;
      this.stageBox.style.setProperty('--stage-scale', String(scale));   // (round 244: the slide's own finger pads, 44 screen px at any scale, css .fx-what-if and phone-view.css, read the scale it is shown at here)
      this.stageBox.style.transform = this.turned
        ? 'translate(' + real.w / 2 + 'px, ' + real.h / 2 + 'px) rotate(90deg) translate(' + (place.x - slide.w * scale / 2) + 'px, ' + (place.y - slide.h * scale / 2) + 'px) scale(' + scale + ')'   // (the screen's middle, a quarter turn clockwise, then the same place as upright)
        : 'translate(' + (screen.w / 2 + place.x - slide.w * scale / 2) + 'px, ' + (screen.h / 2 + place.y - slide.h * scale / 2) + 'px) scale(' + scale + ')';
      this.layer.classList.toggle('is-zoomed', place.zoom > 1);
      this.layer.classList.toggle('is-turned', this.turned);
      const turn = this.layer.querySelector('.psv-turn'), hint = this.layer.querySelector('.psv-hint'), hintKey = this.turned ? 'phone.slideViewHintTurned' : 'phone.slideViewHint';
      if (turn) turn.setAttribute('aria-pressed', String(this.turned));
      const ends = this.ends(), across = this.turned ? real.w : real.h;
      const hintShown = !!hint && !this.layer.classList.contains('is-moved') && place.zoom <= 1;
      const arrowOut = this.turned && ends.from >= 48;   // (turned with room: the on chevron shares the margin at the foot with the hint, which keeps to one short line at the very foot)
      if (hintShown) {
        this.fitHint(hint, hintKey, arrowOut ? ends.length - ends.to - 44 : this.turned ? ends.length - ends.to : (ends.across - (ends.to - ends.from) * slide.h / slide.w) / 2, real);
        hint.classList.toggle('is-foot', arrowOut);
      }
      const stop = hintShown && arrowOut ? hint.offsetTop - 2 : Infinity;   // (its place in the layout: the layer may still be scaling in)
      this.layer.querySelectorAll('.psv-chevron').forEach(chevron => {   // (in the margin beyond the slide when there is room, else in the middle of its zone; pointing the slide's own way)
        const back = chevron.classList.contains('is-back'), along = slideViewArrowAlong(back, ends, stop), turnBy = (this.turned ? 90 : 0) + (back ? 180 : 0);
        chevron.style.left = (this.turned ? across / 2 : along) + 'px';
        chevron.style.top = (this.turned ? along : across / 2) + 'px';
        chevron.style.transform = 'translate(-50%, -50%) rotate(' + turnBy + 'deg)';
      });
    },
    /** The hint's words for the way the slide sits: the full lines when they fit in the room `below` the slide (px), else one short line (a dark pill either way, legible on any theme). */
    fitHint(hint, key, below, real) {
      const fitKey = key + ':' + real.w + 'x' + real.h;
      if (hint.dataset.fit === fitKey) return;   // (measured once per turn and size: a pinch or a pan paints often)
      hint.dataset.fit = fitKey;
      hint.textContent = ui(key);
      hint.classList.remove('is-short');
      if (hint.offsetHeight + 8 <= below) return;
      hint.textContent = ui(key === 'phone.slideViewHintTurned' ? 'phone.slideViewHintShortTurned' : 'phone.slideViewHintShort');
      hint.classList.add('is-short');
    },
    /** The fitted slide on its own left-to-right line of the screen: { length, from, to, zone, guard } in px (a turned slide's line runs down the screen). */
    ends() {
      const length = this.turned ? this.layer.clientHeight : this.layer.clientWidth, across = this.turned ? this.layer.clientWidth : this.layer.clientHeight;
      const size = CONFIG.stage.width * Math.min(length / CONFIG.stage.width, across / CONFIG.stage.height);
      const from = (length - size) / 2, to = from + size;
      return { length, across, from, to, zone: Math.max(64, size / 4), guard: SLIDE_VIEW_GUARD };
    },
    /** The end a fitted tap at the screen point (x, y) is on: -1 back, 1 on, 0 none (the middle, the system's edge strips, the hint). */
    sideAt(x, y) {
      if (this.zoom > 1.02) return 0;
      const hint = this.layer.querySelector('.psv-hint'), words = hint && hint.firstChild && getComputedStyle(hint).display !== 'none' ? document.createRange() : null;
      if (words) words.selectNodeContents(hint);
      const box = words && words.getBoundingClientRect();
      if (box && box.width && x >= box.left - 8 && x <= box.right + 8 && y >= box.top - 8 && y <= box.bottom + 8) return 0;   // (a tap on the hint's words does nothing; it goes after the first move)
      const ends = this.ends(), [alongRel, acrossRel] = this.rel(x, y), across = acrossRel + ends.across / 2;
      if (across < ends.guard || across > ends.across - ends.guard) return 0;
      return slideViewSide(alongRel + ends.length / 2, ends.from, ends.to, ends.length, ends.guard);
    },
    /** A point of the screen as the slide sees it: [x, y] from the screen's middle, along the slide's own sides (a turned slide has them turned a quarter). */
    rel(x, y) {
      const view = this.layer.getBoundingClientRect(), dx = x - view.width / 2, dy = y - view.height / 2;
      return this.turned ? [dy, -dx] : [dx, dy];
    },
    /** A finger or two touch the layer. */
    start(event) {
      const touches = event.touches;
      if (this.sliderHeld()) { this.gesture = null; return; }   // (round 246: a finger drags a live slider: another finger starts no pinch and no tap, the slider stays the first finger's)
      const own = touches.length === 1 ? this.liveControl(event.target) : '';
      if (event.target.closest('.psv-close, .psv-turn') || own === 'drag') { this.gesture = null; return; }   // (a live slide's slider keeps its finger)
      if (touches.length === 2) {
        const [a, b] = touches;
        this.gesture = { kind: 'pinch', size: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1, zoom: this.zoom, x: this.x, y: this.y, centre: this.rel((a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2) };
      } else if (touches.length === 1) this.gesture = { kind: 'tap', own: own === 'tap', x: touches[0].clientX, y: touches[0].clientY, lastX: touches[0].clientX, lastY: touches[0].clientY, at: event.timeStamp };
      else this.gesture = null;
    },
    /** True while a finger drags a what-if slider of the lifted live slide (whatIfFinger). */
    sliderHeld() { return !!this.lifted && Array.from(this.lifted.querySelectorAll('.fx-what-if'), el => el._wi).some(wi => !!wi && wi.touch); },
    /** A finger moves: two zoom, one moves the zoomed slide. */
    move(event) {
      const g = this.gesture, touches = event.touches;
      if (!g) { if (event.cancelable && this.sliderHeld()) event.preventDefault(); return; }   // (a second finger beside the slider's: no zoom of the page either)
      if (event.cancelable) event.preventDefault();
      if (g.kind === 'pinch') {
        if (touches.length !== 2) return;
        const [a, b] = touches, zoom = Math.min(4, Math.max(1, g.zoom * (Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || g.size) / g.size));
        const middle = this.rel((a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2);
        this.zoom = zoom; this.x = middle[0] - zoom * (g.centre[0] - g.x) / g.zoom; this.y = middle[1] - zoom * (g.centre[1] - g.y) / g.zoom;   // (the slide point between the fingers stays between them)
        this.paint();
        return;
      }
      if (touches.length !== 1) return;
      const t = touches[0];
      if (g.kind === 'tap' && Math.hypot(t.clientX - g.x, t.clientY - g.y) > 10) g.kind = 'pan';
      if (g.kind === 'pan' && this.zoom > 1) { const [fromX, fromY] = this.rel(g.lastX, g.lastY), [toX, toY] = this.rel(t.clientX, t.clientY); this.x += toX - fromX; this.y += toY - fromY; this.paint(); }
      g.lastX = t.clientX; g.lastY = t.clientY;
    },
    /** A finger lifts: a swipe down closes the fitted upright slide (turned, it goes along the slide like any swipe), a double tap zooms in or fits it again. */
    end(event) {
      this.touchedAt = performance.now();
      const g = this.gesture;
      if (!g) return;
      if (event.touches.length) { this.gesture = g.kind === 'pinch' ? { kind: 'pan', pinched: true, lastX: event.touches[0].clientX, lastY: event.touches[0].clientY } : g; return; }
      this.gesture = null;
      const point = event.changedTouches[0];
      if ((g.kind === 'pinch' || g.pinched) && this.zoom < 1.08 && this.zoom > 1) { this.zoom = 1; this.x = this.y = 0; this.paint(); }   // (a small pinch snaps back, also when one finger lifted first)
      if (!point || g.kind === 'pinch') return;
      const [rx, ry] = this.turned ? [point.clientY - g.y, g.x - point.clientX] : [point.clientX - g.x, point.clientY - g.y];   // (a swipe as the slide's reader makes it: a turned slide has its own left, right and down)
      if (!this.turned && slideViewSwipeDown(rx, ry, this.zoom)) { this.close(); return; }
      const swiped = g.kind === 'pan' ? slideViewSwipeSide(rx, ry, this.zoom) : 0;
      if (swiped) { this.lastTap = 0; this.step(swiped); return; }
      if (g.kind === 'tap') {
        if (g.own) return;   // (a tap on a live slide's button or poll row is its own: its click votes or presses it)
        const chevron = Array.from(this.layer.querySelectorAll('.psv-chevron')).find(each => {   // (a chevron may reach into the guard at the screen's edge, and lets a finger through on a live slide: a tap on its place is its tap)
          const box = each.getBoundingClientRect();
          return box.width && point.clientX >= box.left && point.clientX <= box.right && point.clientY >= box.top && point.clientY <= box.bottom;
        });
        if (chevron) { if (event.cancelable) event.preventDefault(); this.lastTap = 0; this.step(chevron.classList.contains('is-back') ? -1 : 1); return; }
        const side = this.sideAt(point.clientX, point.clientY);   // (fitted: a tap at the slide's own left or right quarter goes back or on)
        if (side) { if (event.cancelable) event.preventDefault(); this.lastTap = 0; this.step(side); return; }   // (no click after it: it would land on the new slide)
        if (event.timeStamp - this.lastTap < 320) { this.zoom = this.zoom > 1 ? 1 : 2; this.x = this.y = 0; this.paint(); this.lastTap = 0; }
        else this.lastTap = event.timeStamp;
      }
    },
  };
