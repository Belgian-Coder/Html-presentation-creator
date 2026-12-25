//@ Section 9: controls bar (chapter bar and its progress scrub, auto-hide of the bar and cursor), black and white screen.
//@ uses: chapterBar, scenes, mainSlideCount, goToSlide, whenIdle, stage, makeStillCopy, talkRoutes, clamp, slideNumberText, titleOf, slideHeadingOf, slideSpokenName, isTouchScreen, shownLanguage, slidesNotEnglish, announce, ui, presenterBlankChanged (from 02-state, 08-navigation, 10-stills-print, 10-talk-routes, 03-helpers, 04b-languages, 03c-interface, 04-texts, 10-presenter-bridges)
//@ where: shared
  /* ===========================================================================
     9. CONTROLS BAR AND INPUT
     =========================================================================== */

  /** One segment per slide in the bottom bar, with the chapter title on hover.
      In the presenter view a marker shows where the time plan says we should be. */
  const paceMarker = document.createElement('span');

  /** The chapter bar's segments, one per slide of the talk. */
  function chapterBarButtons() { return Array.from(chapterBar.querySelectorAll(':scope > .chapter-item > button')); }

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
      const item = document.createElement('div'); item.className = 'chapter-item'; item.setAttribute('role', 'listitem');   // (a list of plain buttons, the current one aria-current="step")
      item.appendChild(button);
      chapterBar.appendChild(item);
    });
    paceMarker.className = 'pace-marker';
    paceMarker.setAttribute('aria-hidden', 'true');
    chapterBar.appendChild(paceMarker);
    chapterBar.addEventListener('keydown', onChapterBarKey);
    chapterBar.addEventListener('pointerdown', event => {
      if (event.pointerType === 'touch' && (deck.classList.contains('is-phone-view') || chapterBar.classList.contains('is-dense'))) phoneScrub.begin(event);   // (the phone view's bar, and any dense strip under a finger: one scrub area with a bubble)
      else if (event.pointerType === 'mouse' && event.button === 0 && chapterBar.classList.contains('is-dense')) { try { chapterBar.setPointerCapture(event.pointerId); } catch (problem) { /* (no capture: a click still goes to the nearest segment) */ } }   // (a long talk: the mouse drags along the bar, the card follows, the release goes there)
    });
    chapterBar.addEventListener('pointermove', event => {   // a finger dragged along the bar goes slide by slide (a segment alone is narrower than a finger)
      if (phoneScrub.active) { phoneScrub.move(event); return; }
      if (event.isPrimary === false) return;   // (a second finger never moves the slide)
      const segment = segmentAt(event.clientX);
      if (chapterBar.classList.contains('is-dense') || event.pointerType === 'mouse') pointSegment(segment);   // (a mouse points at the nearest segment, also between two: css/controls)
      if (event.pointerType === 'touch' && segment && !segment.classList.contains('is-current')) segment.click();
    });
    chapterBar.addEventListener('pointerup', event => { if (phoneScrub.active) phoneScrub.end(event, false); });
    chapterBar.addEventListener('pointercancel', event => { if (phoneScrub.active) phoneScrub.end(event, true); });
    chapterBar.addEventListener('pointerleave', () => pointSegment(null));
    chapterBar.addEventListener('click', event => { if (phoneScrub.justEnded()) return; if (event.target === chapterBar && segmentAt(event.clientX)) segmentAt(event.clientX).click(); });   // (a dense bar: the bar itself is the target; a phone's finger was handled by phoneScrub at its lift)
    new ResizeObserver(() => { markDenseChapterBar(); syncChapterBarSlider(); }).observe(chapterBar);   // (round 298: a dense bar under a finger becomes the one slider)
    new MutationObserver(syncChapterBarSlider).observe(deck, { attributes: true, attributeFilter: ['class'] });   // (the phone view starts or ends: the dots become one slider, or dots again)
    chapterBar.addEventListener('focusout', event => { if (!chapterBar.contains(event.relatedTarget)) chapterBar.classList.remove('is-arrowed'); });
    ['pointerover', 'focusin'].forEach(type => chapterBar.addEventListener(type, drawChapterThumb));
    ['pointerover', 'focusin'].forEach(type => chapterBar.addEventListener(type, event => keepTipInView(event.target.closest && event.target.closest('button'))));   // (round 251: a tip near the window's edge moves in)
    updateChapterBarTitles();
  }

  /** The phone's progress bar under a finger: the bubble "14 · title" shows as the finger lands and follows a drag; the slide changes when the finger lifts.
      A jump of more than one slide offers "Back to 1" in a message. The keyboard and a mouse keep the segments' own behaviour. */
  const phoneScrub = {
    active: false, moved: false, vertical: false, startX: 0, startY: 0, endedAt: 0, target: null, bubble: null,
    /** True for a moment after a scrub ended, so the tap that follows it is ignored. */
    justEnded() { return performance.now() - this.endedAt < 700; },
    /** A finger lands on the progress bar: remembers where it started. */
    begin(event) { if (this.active && !event.isPrimary) return; this.pointerId = event.pointerId; this.active = true; this.moved = false; this.vertical = false; this.startX = event.clientX; this.startY = event.clientY; this.target = segmentAt(event.clientX); this.showBubble(event.clientX); },   // (round 306: the bubble names the slide under the finger at once: a slide is narrower than a finger, so the viewer sees it before the lift and can slide to the one wanted)
    /** The finger moves: a mostly sideways drag becomes a scrub and shows the bubble. */
    move(event) {
      if (event.pointerId !== this.pointerId) return;
      if (Math.abs(event.clientY - this.startY) - Math.abs(event.clientX - this.startX) > 16) { this.vertical = true; this.dropBubble(); }   // (a swipe up or down: the page's gesture, not a tap and not a scrub)
      if (this.vertical) return;
      if (!this.moved && Math.abs(event.clientX - this.startX) < 6) return;
      this.moved = true;
      this.target = segmentAt(event.clientX);
      this.showBubble(event.clientX);
    },
    /** Takes the bubble away, and with it the mark that hides "Up next". */
    dropBubble() { if (this.bubble) { this.bubble.remove(); this.bubble = null; } deck.classList.remove('is-scrubbing'); },
    /** Shows the bubble "14 · title" for the slide under the finger at x. */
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
    /** The finger lifts (or is cancelled): goes to the slide the bubble named. */
    end(event, cancelled) {
      if (event.pointerId !== this.pointerId) return;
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
    const shown = chapterBar.querySelectorAll(':scope > .chapter-item > button:not(.is-off-route)').length, width = chapterBar.clientWidth;   // (a route hides the others: css/controls; counted without asking each segment for its box)
    chapterBar.classList.toggle('is-dense', shown > 0 && width > 0 && width / shown < 24);
    chapterBar.classList.toggle('is-long', shown > 0 && width > 0 && width / shown < 8);   // (a long talk: one line with a knob; a short deck keeps its dashes)
  }
  /** On a dense bar: the segment under the pointer shows its card (is-pointed). */
  function pointSegment(segment) {
    if (segment && segment.classList.contains('is-pointed')) return;   // (a move over the same segment: no layout work)
    chapterBarButtons().forEach(button => button.classList.toggle('is-pointed', button === segment));
    if (segment) { drawChapterThumb({ target: segment }); keepTipInView(segment); }
  }

  /** How far a tip from `left` to `right` must move to stay `gap` px inside a window `width` px wide (+ to the right, − to the left, 0 when it fits; the left edge wins in a window too narrow). */
  function chapterTipShift(left, right, width, gap = 8) {
    if (left < gap) return gap - left;
    if (right > width - gap) return Math.max(gap - left, width - gap - right);
    return 0;
  }
  /** The tip of a segment stays inside the window (a narrow window, the second or third segment: round 251 P11): it moves sideways by its margin. */
  function keepTipInView(button) {
    const tip = button && button.querySelector(':scope > .chapter-tip');
    if (!tip) return;
    tip.style.marginLeft = '';
    const box = tip.getBoundingClientRect(), shift = box.width ? chapterTipShift(box.left, box.right, innerWidth) : 0;
    if (shift) tip.style.marginLeft = Math.round(shift) + 'px';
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
    if (chapterBar.dataset.slider && event.target === chapterBar) { onChapterSliderKey(event); return; }   // (a phone: the bar is one slider)
    const buttons = talkRoutes.sequence ? talkRoutes.sequence.map(index => chapterBarButtons()[index]) : chapterBarButtons();   // (a route: its segments, in its order)
    const at = buttons.indexOf(document.activeElement);
    if (at < 0 || event.ctrlKey || event.altKey || event.metaKey) return;
    if (event.key === 'Escape') { event.stopPropagation(); document.activeElement.blur(); return; }   // (Esc: the keys go back to the slides)
    const target = { ArrowRight: at + 1, ArrowDown: at + 1, ArrowLeft: at - 1, ArrowUp: at - 1, Home: 0, End: buttons.length - 1 }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    event.stopPropagation();   // (not Next or Back: the keys belong to the bar while it has the keyboard)
    chapterBar.classList.add('is-arrowed');   // (round 289: from the first arrow key the focused segment shows its card)
    focusChapterSegment(buttons, clamp(target, 0, buttons.length - 1));
  }
  /** A phone's progress bar as a slider: arrows, Home and End go to the slide before, after, first and last (PageUp and PageDown stay the remote's). */
  function onChapterSliderKey(event) {
    if (event.ctrlKey || event.altKey || event.metaKey) return;
    if (event.key === 'Escape') { event.stopPropagation(); chapterBar.blur(); return; }
    const order = talkRoutes.sequence || chapterBarButtons().map((button, index) => index), at = Math.max(0, order.indexOf(state.currentIndex));
    const target = { ArrowRight: at + 1, ArrowUp: at + 1, ArrowLeft: at - 1, ArrowDown: at - 1, Home: 0, End: order.length - 1 }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    event.stopPropagation();
    goToSlide(order[clamp(target, 0, order.length - 1)]);
  }
  /** On a phone (and a narrated copy under a finger, round 252) the dots leave the Tab order and the accessibility tree: the bar is one 44 px slider with its value text (a mouse and the desktop keep the dots). */
  function syncChapterBarSlider() {
    const on = deck.classList.contains('is-phone-view') || (deck.hasAttribute('data-narrated') && isTouchScreen()) || (chapterBar.classList.contains('is-dense') && isTouchScreen());   // (round 298: a phone lying down with a dense bar too: its 6 px segments are no buttons, the bar is one slider)
    if (on !== !!chapterBar.dataset.slider) {
      if (on) { chapterBar.dataset.slider = '1'; chapterBar.setAttribute('role', 'slider'); chapterBar.tabIndex = 0; }
      else { delete chapterBar.dataset.slider; chapterBar.setAttribute('role', 'list'); ['tabindex', 'aria-valuemin', 'aria-valuemax', 'aria-valuenow', 'aria-valuetext'].forEach(name => chapterBar.removeAttribute(name)); }
      chapterBar.querySelectorAll(':scope > .chapter-item').forEach(item => { item.inert = on; });
    }
    if (!on) return;
    const order = talkRoutes.sequence || chapterBarButtons().map((button, index) => index), at = Math.max(0, order.indexOf(state.currentIndex)), index = order[at];
    const set = (name, value) => { if (chapterBar.getAttribute(name) !== value) chapterBar.setAttribute(name, value); };   // (an attribute that already has its value is left alone)
    set('aria-valuemin', '1');
    set('aria-valuemax', String(order.length));
    set('aria-valuenow', String(at + 1));
    if (scenes[index]) set('aria-valuetext', slideNumberText(index) + '. ' + slideSpokenName(scenes[index]));
  }
  /** Makes segment `index` the bar's one Tab stop and gives it the keyboard. */
  function focusChapterSegment(buttons, index) {
    buttons.forEach((button, number) => { button.tabIndex = number === index ? 0 : -1; });
    buttons[index].focus();
  }

  const chapterTitles = { later: false, run: 0 };   // (later: the names wait for the first slide to show; run: the start-up's pass in free moments, a newer one stops an older one)
  /** The chapter titles in the bar (again after a title was changed in the Texts drawer); round 249: at start-up, once the first slide is on screen;
      round 250: then a few slides per free moment (reading a waiting slide's heading styles that slide: all at once held a slow device for seconds). */
  function updateChapterBarTitles() {
    if (root.hasAttribute('data-ready')) { chapterTitles.run++; writeChapterBarTitles(); return; }
    if (chapterTitles.later) return;
    chapterTitles.later = true;
    afterFirstSlide(() => { chapterTitles.later = false; writeChapterBarTitlesSoon(); });
  }
  /** Writes the chapter bar's names in free moments, as many slides as each moment allows (at least one). */
  function writeChapterBarTitlesSoon() {
    const run = ++chapterTitles.run, buttons = chapterBarButtons();
    let at = 0;
    const next = deadline => {
      if (run !== chapterTitles.run || !buttons.length || !buttons[0].isConnected) return;   // (the bar was made again, or every name was written since)
      const from = at;
      do { writeChapterBarTitles(buttons, at, at + 1); at++; } while (at < buttons.length && (deadline && deadline.timeRemaining ? deadline.timeRemaining() > 6 : at - from < 4));   // (one slide at a time: the first heading read styles its waiting slide, which is what takes the time)
      if (at < buttons.length) whenIdle(next, 1000);
    };
    whenIdle(next, 1000);
  }
  /** Writes the chapter bar's names, tips and languages now (`from` to `to`: those segments only). */
  function writeChapterBarTitles(buttons = chapterBarButtons(), from = 0, to = buttons.length) {
    const part = buttons.slice(from, to), names = part.map((button, at) => slideNumberText(from + at) + '. ' + slideSpokenName(scenes[from + at]));   // (its heading: the slides of one chapter differ; round 249: every name read before any write, so the page is styled once, not once per slide)
    const language = slidesNotEnglish() ? shownLanguage() : '';
    part.forEach((button, at) => {
      const index = from + at;
      button.setAttribute('aria-label', names[at]);
      if (language) button.setAttribute('lang', language);   // (its name and tip are the slide's words: the bar around it is English)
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
    syncChapterBarSlider();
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
  /** Runs `move` (Next, Back), but on a black or white screen it only shows the slide again: the first press, swipe or tap never passes a slide nobody saw. */
  function moveUnlessBlank(move) { if (!isBlank()) { move(); return; } setBlank(false); updatePresenterView(); }
  /** True while the blank screen is white (W) rather than black. */
  function isWhite() { return deck.classList.contains('is-white'); }

  /** Black screen (white with `white`) on or off, in every window (and in the presenter's log). */
  function setBlank(on, white) {
    if (isBlank() !== !!on && !sync.isAudience) logPresenterEvent('blank', !!on);   // (the presenter view's log)
    if ((isBlank() !== !!on || (on && isWhite() !== !!white)) && !sync.isAudience) announce(ui(on ? (white ? 'announce.whiteOn' : 'announce.blackOn') : 'announce.blankOff'), true);   // (a screen reader hears the change, as it does for the pen)
    showBlank(on, white);
    sendToPeer('blank', { on: !!on, white: !!on && !!white });
  }
  /** Shows the black or white screen here (a message, a snapshot, a resumed talk). */
  let blankHinted = false;   // (Esc on a black screen of the presenter view said how to end it)
  function showBlank(on, white) {
    if (!on) blankHinted = false;
    deck.classList.toggle('is-blank', !!on);
    deck.classList.toggle('is-white', !!on && !!white);
    presenterBlankChanged();
    ink.render();   // (the slide's lines or its board's)
    refreshBarColour();
  }

