//@ Section 21b: viewerKeys, the keys for a viewer: a hint that fades at the first visit, and ? for the list of keys.
//@ uses: byId, sheetHead, trapTab, deck, sync, state, mainSlideCount, keyLabel, presenter, CONFIG, storage, keyRowHtml, audienceNotebook, hasEditor, hasPresenterView, goToBox, isTouchScreen, focusReturn, fadeOut, escapeHtml, ui, markInterface, speech, readAloudKeyWorks, slideIndexFromHash (from 21c-goto, 02-state, 05-sync, 10-timer, 01-config, 03-helpers, 09-controls-input, 16c-notebook, 09-controls-modal, 03c-interface, 04-texts, 16c-read-aloud, 09-controls-keys, 08-navigation-2)
//@ where: shared
  /* ===========================================================================
     21b. KEYS FOR A VIEWER
     Someone who opens a copy without the editor sees a small hint at the bottom once (the arrows, F, ?): it fades by itself
     after a few seconds, or at the first key or click, and is not shown again for this deck in this browser. A file with the
     editor shows "E edit · → present" instead, for 3 seconds or until the first key or click. A slide that names the keys itself (or whose words
     the hint would cover) passes it on to the next slide. ? (or K)
     opens the list of the keys that work for a viewer, a small glass panel like the slide list; Esc closes it.
     =========================================================================== */

  /** True when the first-visit key hint is not wanted on `scene`: the slide already names the keys (an arrow in its words), or the hint would stand over its words. */
  function hintNotNeeded(hint, scene) {
    if (!scene) return false;
    const parts = Array.from(scene.querySelectorAll('.content > *')).filter(part => !part.matches('.speaker-notes'));
    if (parts.some(part => /[→←]/.test(part.textContent))) return true;
    const box = hint.getBoundingClientRect(), range = document.createRange();
    const hits = rect => rect.width > 0 && rect.left < box.right && rect.right > box.left && rect.top < box.bottom && rect.bottom > box.top;
    const drawn = element => {   // a card, picture or boxed part: its edge counts like words
      if (/^(IMG|SVG|CANVAS|VIDEO)$/i.test(element.tagName)) return true;
      const style = getComputedStyle(element);
      return parseFloat(style.borderBottomWidth) > 0 || (style.backgroundColor !== 'rgba(0, 0, 0, 0)' && style.backgroundColor !== 'transparent');
    };
    return parts.some(part => {
      range.selectNodeContents(part);
      if (hits(range.getBoundingClientRect())) return true;
      return Array.from(part.querySelectorAll('*')).some(element => hits(element.getBoundingClientRect()) && drawn(element));
    });
  }
  const viewerKeys = {
    ROWS: [['next', 'back', 'first', 'last', 'goToNumber', 'fullscreen', 'blank', 'white', 'presenter', 'editor', 'settings', 'goTo', 'keyList'], ['pen', 'highlighter', 'wipeInk', 'spotlight', 'laser', 'zoom', 'bigger', 'smaller', 'stop', 'describe', 'readAloud', 'notebook', 'bookmark']],   // (two groups by task: getting around and the windows; then marking, showing and reading out; a wide screen puts them side by side, so the two stay near in length: final review 252, the key list fits 1366 x 768 with Alt+R)
    element: null,
    back: null,   // the control the keyboard goes back to when the list closes
    hintElement: null,
    hintTries: 0,   // looks for a message on screen to go before the hint shows (at most 4 a slide)
    hintWaits: false,   // the first-visit hint was not shown on its slide (the slide names the keys, or the hint would cover its words): the next slide tries again

    /** True when the key list is on screen. */
    isOpen() { return !!this.element && !this.element.hidden; },
    /** Opens or closes the key list (not in the audience window). */
    toggle(byKey) {
      if (sync.isAudience) return;   // (the audience window shows the slides only)
      if (this.isOpen()) this.close(); else this.open(byKey);
    },
    /** Does the key list show this action here? (a viewer's copy has no editor or presenter view; N and R are the notebook's) */
    shows(action) {
      if (action === 'notebook' || action === 'bookmark') return audienceNotebook.available();
      if (action === 'goTo') return goToBox.available();
      if (action === 'readAloud') return speech.supported() && readAloudKeyWorks();   // (Alt+R reads the words under or beside the slide, round 251, else the slide itself, round 252)
      return action === 'presenter' ? hasPresenterView() : action === 'editor' ? hasEditor() : true;
    },
    /** Opens the key list (built once). */
    open(byKey) {
      this.dismissHint();
      if (!this.isOpen()) this.back = focusReturn.take(this.element);   // (Esc gives the keyboard back to the control that opened the list)
      if (!this.element) {
        this.element = document.createElement('div');
        this.element.className = 'slide-jump viewer-keys';
        this.element.tabIndex = -1;
        this.element.setAttribute('role', 'dialog');
        this.element.setAttribute('aria-modal', 'true');   // (Tab stays inside: trapTab)
        this.element.addEventListener('keydown', event => this.onKey(event));
        this.element.addEventListener('focusout', event => { if (this.isOpen() && !this.element.contains(event.relatedTarget)) this.close(true); });
        deck.appendChild(this.element);
      }
      const touch = !byKey && isTouchScreen();   // (opened by touch on a touch screen: the gestures show as small chips; the ? key shows the keycaps)
      const title = ui(touch ? 'phone.gestures' : 'keys.title');   // (round 260: the sheet is named like the item that opened it)
      this.element.setAttribute('aria-label', title);
      markInterface(this.element);   // (the key list is English whatever language the slides are in)
      const head = sheetHead(() => this.close());   // (its title and a Close button: Tab stays between it and the list)
      head.querySelector('h2').textContent = title;
      const close = head.querySelector('button');   // (a quiet ×: its name in the tooltip and for screen readers)
      close.title = ui('dialog.close'); close.setAttribute('aria-label', close.title);
      this.element.classList.toggle('is-gestures', touch);
      this.element.innerHTML = '<div class="keys-drawer-list">' + (touch ? '<div class="keys-group">' + this.gestureRows().map(this.gestureRowHtml).join('') + '</div>' : this.ROWS.map(group => '<div class="keys-group">' + group.filter(action => this.shows(action)).map(keyRowHtml).join('') + '</div>').join('')) + '</div>';
      head.querySelector('h2').after(Object.assign(document.createElement('span'), { className: 'keys-try', textContent: ui('keys.tryHint') }));   // (a keyboard only: a touch screen has no keys to press, css hides it)
      this.element.prepend(head);
      this.element.hidden = false;
      this.element.focus({ preventScroll: true });
    },
    /** The gestures a touch screen knows: [direction, gesture text, what it does]; All slides only where the phone view has it. */
    gestureRows() {
      return [['left', 'keys.gestureSwipeLeft', 'keys.gestureNext'], ['right', 'keys.gestureSwipeRight', 'keys.gestureBack'], ...(deck.classList.contains('is-phone-view') ? [['up', 'keys.gestureSwipeUp', 'keys.gestureList']] : []), ...(deck.classList.contains('is-phone-view') ? [['tap', 'keys.gestureTap', 'keys.gesturePhoneTap'], ['edge', 'keys.gestureEdge', 'keys.gestureEdgeDoes']] : [['tap', 'keys.gestureTap', 'keys.gestureBar']]), ['drag', 'keys.gestureDrag', 'keys.gestureScrub']];
    },
    /** One gesture row: a chip with a small arrow that nudges once the way the finger moves, and what the gesture does. */
    gestureRowHtml([way, gesture, does]) {
      const arrow = { left: '←', right: '→', up: '↑', tap: '●', edge: '⇤', drag: '↔' }[way];
      return '<div class="gesture-row"><span class="gesture-chip" data-way="' + way + '"><i aria-hidden="true">' + arrow + '</i>' + escapeHtml(ui(gesture)) + '</span><span>' + escapeHtml(ui(does)) + '</span></div>';
    },
    /** Closes the key list; the focus goes back unless it moved on. */
    close(focusMoved) {
      if (!this.isOpen()) return;
      this.element.hidden = true;
      const back = this.back;
      this.back = null;
      if (!focusMoved) focusReturn.restore(back);
    },
    /** Esc, ?, K and a clicker's page keys close the list; Tab stays inside; no slide key fires meanwhile (except the clicker's). */
    onKey(event) {
      this.light(event);
      const list = this.element, more = list.scrollHeight > list.clientHeight + 1;
      const edge = { PageDown: list.scrollTop + list.clientHeight >= list.scrollHeight - 1, PageUp: list.scrollTop <= 0 }[event.key];
      if (more && (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'Home' || event.key === 'End' || ((event.key === 'PageDown' || event.key === 'PageUp') && !edge))) {   // (a long list on a small screen: the keys scroll it; a clicker's page key leaves only at the end)
        event.preventDefault(); event.stopPropagation();
        const page = list.clientHeight * 0.85;
        const to = { ArrowDown: list.scrollTop + 48, ArrowUp: list.scrollTop - 48, PageDown: list.scrollTop + page, PageUp: list.scrollTop - page, Home: 0, End: list.scrollHeight }[event.key];
        list.scrollTo({ top: to, behavior: 'instant' });
        return;
      }
      if (event.key === 'PageDown' || event.key === 'PageUp') { this.close(); return; }
      if (event.key === 'Tab') trapTab(this.element, event);
      else if (event.key === 'Escape' || isKey(event, 'keyList')) { event.preventDefault(); this.close(); }
      event.stopPropagation();
    },

    /** "Press to try": the row of the pressed key, and its keycap, light up a moment (no slide key fires while the list is open). */
    light(event) {
      if (['Shift', 'Control', 'Alt', 'Meta', 'Tab', 'Escape'].includes(event.key)) return;
      const label = keyLabel(event.key);
      this.element.querySelectorAll('.keys-drawer-list > .keys-group > div[data-action]').forEach(row => {
        const caps = Array.from(row.querySelectorAll('kbd')).filter(cap => cap.textContent === label);
        if (!(isKey(event, row.dataset.action) || caps.length)) return;
        [row, ...caps].forEach(part => { part.classList.add('is-pressed'); clearTimeout(part.pressTimer); part.pressTimer = setTimeout(() => part.classList.remove('is-pressed'), 700); });
      });
    },

    /** At start-up: the first-visit hint (a viewer's keys, or with the editor: E to edit, → to present). */
    start() {
      this.startLit = !storage.read(CONFIG.storageKeys.keyHint) && !storage.read(CONFIG.storageKeys.startNext) && !sync.isAudience && !new URLSearchParams(location.search).has('booth') && slideIndexFromHash(true) === 0;   // (round 310: a returning visitor (the key hint was shown before) or a page opened on a link to another slide: Next stays plain)
      this.markStart();
      if (sync.isAudience || storage.read(CONFIG.storageKeys.keyHint) || new URLSearchParams(location.search).has('booth')) return;   // (a kiosk: no key hint)
      this.startTimer = setTimeout(() => { this.startTimer = null; this.showHint(); }, CONFIG.viewerHint.delayMs);
    },
    /** Shows a short key hint to a viewer that fades by itself. */
    showHint() {
      if (presenter.panel || settingsPanel.isOpen() || document.fullscreenElement) return;   // (not in the way of a talk that has begun)
      if (this.isOpen()) { this.hintWaits = true; return; }   // (the key list is open: the pill would show through it)
      const touch = isTouchScreen();
      if (touch && deck.querySelector(':scope > .toast:not(.is-waiting)')) {   // (round 306: one hint at a time: a message on screen ("Playing with narration") goes first; after 4 looks the next slide shows it)
        clearTimeout(this.startTimer);
        this.hintTries = (this.hintTries || 0) + 1;
        if (this.hintTries > 4) { this.startTimer = null; this.hintWaits = true; return; }
        this.startTimer = setTimeout(() => { this.startTimer = null; this.showHint(); }, 1500);
        return;
      }
      if (touch && deck.querySelector('.phone-text .phone-start')) { storage.write(CONFIG.storageKeys.keyHint, true); return; }   // (the words under the slide already say "Swipe left to start": one hint, not two)
      if (touch && [...(currentScene() || deck).querySelectorAll('.hero .on-touch')].some(line => line.getClientRects().length && line.textContent.trim())) { this.hintWaits = true; return; }   // (round 249: a phone lying down, the title's own line says "Swipe left to start": no pill under it saying it again; the next slide shows it)
      const part = (caps, text) => '<span>' + caps.map(key => '<kbd>' + key + '</kbd>').join('') + ' ' + escapeHtml(ui(text)) + '</span>';   // (one piece: a narrow screen wraps between the parts, never inside one)
      const hint = this.hintElement = document.createElement('button');
      hint.className = 'fullscreen-hint is-keys';
      hint.tabIndex = -1;
      hint.setAttribute('aria-hidden', 'true');   // (a screen reader has the controls and the keys; this only reminds)
      const atEnd = state.currentIndex >= mainSlideCount - 1;   // (the last slide: → does nothing there, Home starts over)
      const parts = hasEditor() ? [part(['E'], 'hint.edit'), atEnd ? part([keyLabel('Home')], 'hint.startOver') : part(['→'], 'hint.present')] : [part(['←', '→'], 'hint.move'), part(['F'], 'hint.fullscreen'), part(['?'], 'hint.allKeys')];
      hint.innerHTML = touch ? escapeHtml(ui(Math.min(innerWidth, innerHeight) >= 700 && !deck.classList.contains('is-phone-view') ? 'hint.swipeZones' : 'hint.swipe')) : parts.join('<i></i>');
      hint.addEventListener('click', () => { if (touch || hasEditor()) this.dismissHint(); else this.open(); });
      deck.appendChild(hint);
      if (touch) this.liftAboveBar(hint);
      if (touch && (this.coveredByTouch() || this.isOpen() || this.liftAboveWords(hint))) { hint.remove(); this.hintElement = null; this.hintWaits = true; return; }   // (a slide played by touch, an answer strip or an open list: the pill would sit on them; the next slide tries again)
      if (!touch && hintNotNeeded(hint, currentScene())) { hint.remove(); this.hintElement = null; this.hintWaits = true; return; }   // (the slide says the keys itself, or the hint would cover its words: the next slide tries again)
      storage.write(CONFIG.storageKeys.keyHint, true);
      deck.classList.add('has-key-hint');   // (a phone's words leave room under the pill: css/phone-view)
      const dismiss = () => this.dismissHint();
      setTimeout(() => {   // (the slide's parts were still rising when the first check ran: look again once they rest)
        if (touch || this.hintElement !== hint || !hint.isConnected || !hintNotNeeded(hint, currentScene())) return;
        hint.remove(); this.hintElement = null; this.hintWaits = true; storage.write(CONFIG.storageKeys.keyHint, false);
      }, 1100);
      if (hasEditor()) document.addEventListener('pointerdown', dismiss, { once: true });   // (the editor's hint also goes at the first click)
      setTimeout(dismiss, CONFIG.viewerHint.shownMs);
      document.addEventListener('fullscreenchange', dismiss, { once: true });   // (never over a talk in full screen)
      document.addEventListener('keydown', dismiss, { once: true });
      document.addEventListener('touchstart', dismiss, { once: true, passive: true });   // (a finger on the page: the swipe hint has done its work)
    },
    /** Lifts the swipe pill above the words under the picture when it would lie over a line of them ("Tap or swipe for more.", "Up next", the start line); true only when no words are left under it, so it waits for another slide (round 257). */
    liftAboveWords(hint) {
      const lines = () => Array.from(deck.querySelectorAll('.phone-text *')).filter(line => !line.firstElementChild && line.getClientRects().length && line.textContent.trim()).map(line => line.getBoundingClientRect());
      const over = (box, r) => r.left < box.right && r.right > box.left && r.top < box.bottom && r.bottom > box.top;
      const first = hint.getBoundingClientRect(), hit = lines().filter(r => over(first, r));
      if (!hit.length) return false;
      const top = Math.min(...lines().map(r => r.top)), room = deck.getBoundingClientRect().bottom - top + 8;
      hint.style.bottom = room + 'px';   // (above the words, over the picture)
      const moved = hint.getBoundingClientRect();
      return lines().some(r => over(moved, r)) || moved.top < deck.getBoundingClientRect().top;
    },
    /** Lifts the swipe pill above the controls bar when it would lie on it (round 306: a narrated copy's two-row bar and its progress strip). */
    liftAboveBar(hint) {
      const bar = deck.querySelector(':scope > .controls'), box = bar && bar.getClientRects().length && getComputedStyle(bar).visibility !== 'hidden' ? bar.getBoundingClientRect() : null, at = hint.getBoundingClientRect();
      if (box && box.height && at.bottom > box.top - 4 && at.top < box.bottom) hint.style.bottom = Math.ceil(deck.getBoundingClientRect().bottom - box.top + 8) + 'px';
    },
    /** True when the swipe pill would sit on the slide's touch controls: a part played by touch, or the lying screen's answer strip. */
    coveredByTouch() { return deck.classList.contains('has-answer-strip') || !!(currentScene() && currentScene().querySelector(PHONE_PLAY)); },
    /** Another slide is shown: a hint that waited tries again once the slide has come in. */
    onSlide() {
      this.markStart();
      if (this.startTimer && isTouchScreen() && !this.firstSlideShown) this.firstSlideShown = true;   // (the slide start-up shows is no swipe)
      else if (this.startTimer && isTouchScreen()) { clearTimeout(this.startTimer); this.startTimer = null; storage.write(CONFIG.storageKeys.keyHint, true); return; }   // (the first swipe came before the swipe hint: the viewer knows how to move)
      if (this.hintElement && isTouchScreen() && this.coveredByTouch()) { this.hintElement.remove(); this.hintElement = null; this.hintWaits = true; deck.classList.remove('has-key-hint'); }   // (a slide played by touch: the pill would sit on its controls)
      if (!this.hintWaits) return;
      this.hintWaits = false;
      this.hintTries = 0;
      setTimeout(() => { if (!storage.read(CONFIG.storageKeys.keyHint)) this.showHint(); }, CONFIG.viewerHint.delayMs);
    },
    /** Round 310: the first visit in this browser, on the first slide: Next carries the accent, the one clear next step of the controls bar (a colour only: nothing moves); it goes for good once the first slide is left. */
    markStart() {
      const next = byId('btnNext');
      if (!next) return;
      const first = state.currentIndex === 0;
      if (!first && next.classList.contains('is-start-here')) { storage.write(CONFIG.storageKeys.startNext, true); this.startLit = false; }
      next.classList.toggle('is-start-here', first && !!this.startLit);
    },
    /** The hint goes (it fades); a hint not on screen: nothing. */
    dismissHint() {
      if (this.hintElement && this.hintElement.isConnected) fadeOut(this.hintElement);
      this.hintElement = null;
      deck.classList.remove('has-key-hint');
    },
  };
