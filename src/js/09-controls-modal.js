//@ Section 9: where focus returns to, modalWindow (the one lifecycle of windows that take the keyboard), buttons that drop focus, the slide list.
//@ uses: presenterGuarded, fullscreenGuarded, deck, state, scenes, byId, sync, goToSlide, isTouchScreen, controlTips, markInterface, slidesNotEnglish, shownLanguage (from 02-state, 05-sync, 08-navigation, 09-controls-tips, 03c-interface, 04b-languages, 03-helpers)
//@ where: shared
  /* ---- Where the keyboard goes back to when Settings or the editor closes ----
     Buttons drop focus after a click (below), so the control is noted first. Pressed with the keyboard (Tab, then
     Enter), it gets the focus back; else (a mouse click, or a key such as S or E) the slides get it (the deck: it
     takes no Space or Enter of its own, so a clicker goes on as before). */
  const focusReturn = {
    byPointer: false,   // the last input was a pointer, not a key
    pressed: null,   // the control just pressed with the keyboard
    pressedAt: 0,    // when (only a press of the last second counts: an old one would send Space to that button later)
    origin: null,    // a control the keyboard goes back to when none had it (a window opened from a menu item: its menu button)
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
      if (target && this.byPointer && target.closest('.controls') && !editorIsOpen()) {   // (a window closed by a pointer: the bar and its tip go away again, they must not stay over the slide's bottom row)
        target = null;
        controlTips.hide();
        deck.classList.add('is-idle');
      }
      if (target && target.isConnected && target.getClientRects().length && !target.closest('[hidden], [inert]') && !target.disabled) {
        target.focus({ preventScroll: true });
        if (document.activeElement !== target) {   // (focusable only while it had the keyboard, like the editor's slide area after F6)
          target.tabIndex = -1;
          target.addEventListener('blur', () => target.removeAttribute('tabindex'), { once: true });
          target.focus({ preventScroll: true });
        }
        return;
      }
      if (editorIsOpen()) { if (document.activeElement) document.activeElement.blur(); return; }   // (the editor's keys need no focus)
      if (!deck.hasAttribute('tabindex')) deck.tabIndex = -1;   // (focusable from the script only, never by Tab)
      deck.focus({ preventScroll: true });
    },
  };

  document.addEventListener('pointerdown', () => { focusReturn.byPointer = true; }, true);
  document.addEventListener('keydown', () => { focusReturn.byPointer = false; }, true);

  /* ---- One lifecycle for every window that takes the keyboard ----
     The second-audience window, the notebook, the check windows and the editor's window all use it. `wire` once, when the
     window is made: Tab stays inside it and, with `onEscape`, the window owns the keys (Esc closes it, no slide key fires).
     `show` opens it: the rest of the page goes inert, the keyboard goes in (`focus`). `hide` gives the page and the
     keyboard back, to where it was when the window opened. */
  const modalWindow = {
    returns: new WeakMap(),   // window -> the control the keyboard goes back to
    behind: new WeakMap(),    // window -> what it made inert
    after: new WeakMap(),     // window -> what runs when it closes, instead of the keyboard going back (the Connect window opens again)
    escapes: new WeakMap(),   // window -> its onEscape (the document-level keys use it when the keyboard is not inside)
    open: [],                 // the windows shown now, the newest last
    pending: null,            // { run, at }: given to the next window that opens within 2 s (thenReturn)
    /** Makes an element a modal window: Tab stays inside, Esc calls onEscape. */
    wire(element, onEscape) {
      element.setAttribute('role', 'dialog');
      element.setAttribute('aria-modal', 'true');
      if (onEscape) this.escapes.set(element, onEscape);
      element.addEventListener('keydown', event => {
        if (event.key === 'Tab') trapTab(element, event);
        if (!onEscape) return;
        event.stopPropagation();
        if (event.key === 'Escape') { event.preventDefault(); onEscape(); }
      });
    },
    /** Opens a modal window: the rest of the page goes inert and the keyboard goes in. */
    show(element, focus) {
      if (element.hidden) {
        const after = this.claim();
        if (after) this.after.set(element, after);
        this.returns.set(element, focusReturn.take(element));
        element.hidden = false;
        if (element.inert) { element.inert = false; element.style.zIndex = String((Number(getComputedStyle(this.open[this.open.length - 1]).zIndex) || 90) + 1); }   // (opened before, now behind another window: it comes on top, or nothing can be pressed)
        const behind = Array.from(element.parentNode.children).filter(node => node !== element && !node.inert && !/^(SCRIPT|STYLE|TEMPLATE)$/.test(node.tagName));
        behind.forEach(node => { node.inert = true; });
        this.behind.set(element, behind);
        this.open.push(element);
      }
      if (focus) focus.focus({ preventScroll: true });
    },
    /** Keys pressed while the keyboard is outside the newest window (on the page): Tab comes back in, Esc closes it, the slides' keys wait. */
    onDocumentKey(event) {
      this.open = this.open.filter(element => element.isConnected && !element.hidden);
      const top = this.open[this.open.length - 1];
      const target = event.target instanceof Element ? event.target : event.target && event.target.parentElement;   // (a key sent to the document or a text node)
      if (!top || (target && top.contains(target)) || (target && target.closest('[aria-modal="true"], .settings-panel, .editor-tour, dialog[open]'))) return;
      if (event.key === 'Tab') { trapTab(top, event); return; }
      const onEscape = this.escapes.get(top);
      if (!onEscape) return;
      event.stopPropagation();
      if (event.key === 'Escape') { event.preventDefault(); onEscape(); }
    },
    /** Closes a modal window and gives the page and the keyboard back. */
    hide(element) {
      const active = document.activeElement, lost = !active || active === document.body || element.contains(active);   // (a keyboard that moved on stays there)
      element.hidden = true;
      (this.behind.get(element) || []).forEach(node => { node.inert = false; });
      this.behind.delete(element);
      this.open = this.open.filter(item => item !== element);
      const back = this.returns.get(element), after = this.after.get(element);
      this.returns.delete(element);
      this.after.delete(element);
      if (after) after();
      else if (lost) focusReturn.restore(back);
    },
    /** The next window that opens (a modal window or Settings) runs `run` when it closes, in place of giving the keyboard back. */
    thenReturn(run) { this.pending = { run, at: performance.now() }; },
    /** Takes what thenReturn left for the window opening now (nothing when it is older than 2 s). */
    claim() {
      const pending = this.pending;
      this.pending = null;
      return pending && performance.now() - pending.at < 2000 ? pending.run : null;
    },
  };

  document.addEventListener('keydown', event => modalWindow.onDocumentKey(event), true);

  /** Settings, Tech check, Phone as remote and Connect: runs `show` (the window's opening), then fills the window's fixed texts (once). */
  function openWithTexts(owner, show) {
    show();
    const element = owner.element || owner.dialog;
    if (element && !element.textsMade) { applyInterfaceTexts(element); element.textsMade = true; }
  }

  /* ---- Buttons: they drop focus after a click, so a clicker's Space/Enter never fires them twice ---- */
  function setUpButtons() {
    Object.entries({ btnPrevious: 'back', btnNext: 'chevron', btnPen: 'pen', btnPresenter: 'present', btnEditor: 'edit', btnSettings: 'settings', btnFullscreen: 'fullscreen' })
      .forEach(([id, icon]) => byId(id).insertAdjacentHTML('afterbegin', uiIcon(icon)));   // (the bar's icons are the interface's one set, UI_ICONS)
    byId('btnNarrated').innerHTML = uiIcon('pause', 'ic-pause') + uiIcon('play', 'ic-play');   // (a narration's play / pause: CSS shows the one that fits)
    const onClick = (id, action) => byId(id).addEventListener('click', event => { focusReturn.note(event.currentTarget); if (event.detail) event.currentTarget.blur(); action(); });   // (a key press keeps the keyboard on the button)
    onClick('btnNext', () => moveUnlessBlank(goNext));
    onClick('btnPrevious', () => moveUnlessBlank(goBack));
    onClick('btnFullscreen', fullscreenGuarded);   // (round 301: the shared guard, as F and F5)
    if (!document.fullscreenEnabled) byId('btnFullscreen').hidden = true;   // (an iPhone has no full screen for a page: no button that does nothing)
    onClick('btnPresenter', presenterGuarded);   // (round 301: the shared guard, as P)
    onClick('btnPen', () => ink.toggle('pen'));
    onClick('btnNarrated', () => narratedPlay.pressButton());
    onClick('btnCaptions', () => mediaCaptions.toggle());
    byId('btnSettings').setAttribute('aria-haspopup', 'dialog');   // (round 271: Settings is a dialog; aria-expanded says when it is open)
    onClick('btnSettings', () => settingsPanel.open());
    onClick('btnEditor', () => { if (hasEditor()) editor.open(); });
    byId('slideCounter').addEventListener('click', event => slideJump.toggle(event.currentTarget));   // the list of all slides (below)
  }

  /* ---- Sheets on a phone: Settings and the slide list come up from the bottom with a handle (the editor's menus too) ---- */
  const phoneWidth = matchMedia('(max-width: 600px)');
  /** A finger on `handle` pulls `sheet` along; on release finish(dy, far) decides (far: a long pull or a quick flick), and the sheet springs back first.
      allowed() says whether a pull may start now. */
  function pullSheet(handle, sheet, finish, allowed = () => true) {
    let stop = null, pointer = null;   // (one finger pulls at a time)
    handle.addEventListener('pointerdown', event => {
      if (pointer !== null && !event.isPrimary) return;
      if (!allowed() || event.target.closest('button, input, select') || (event.pointerType === 'mouse' && event.button)) return;
      if (stop) stop.abort();   // (a new first finger: the old one's end was lost)
      const startY = event.clientY, startTime = event.timeStamp;
      stop = new AbortController();
      pointer = event.pointerId;
      let dy = 0;
      try { handle.setPointerCapture(event.pointerId); } catch (error) { /* a pointer that is gone already */ }
      sheet.classList.add('is-dragging');
      handle.addEventListener('pointermove', moved => { if (moved.pointerId !== pointer) return; dy = moved.clientY - startY; sheet.style.translate = '0 ' + (dy < 0 ? dy / 3 : dy) + 'px'; }, { signal: stop.signal });
      const end = ended => {
        if (ended.pointerId !== pointer) return;
        pointer = null;
        stop.abort();
        sheet.classList.remove('is-dragging');
        if (ended.type === 'pointercancel') dy = 0;
        finish(dy, Math.abs(dy) > 70 || (Math.abs(dy) > 24 && Math.abs(dy) / Math.max(1, ended.timeStamp - startTime) > 0.5));
        if (!sheet.classList.contains('is-leaving')) sheet.style.translate = '';   // (a closing menu keeps going down from where the finger left it)
      };
      handle.addEventListener('pointerup', end, { signal: stop.signal });
      handle.addEventListener('pointercancel', end, { signal: stop.signal });
    });
  }

  /** The head of a small window or sheet: its title and a Close button that runs `close` (the slide list, the key list). */
  function sheetHead(close) {
    const head = document.createElement('div');
    head.className = 'sheet-head';
    head.innerHTML = '<h2></h2><button type="button" class="sheet-close close-x"></button>';
    head.querySelector('button').addEventListener('click', () => close());
    return head;
  }

  /** A text folded for matching: lower case, without accents. */
  function foldSlideText(text) { return foldAccents(text).toLowerCase(); }
  /** True when every word typed in the filter is somewhere in the slide's text (its number, heading and chapter). */
  function slideListMatches(text, query) { const hay = foldSlideText(text); return foldSlideText(query).split(/\s+/).filter(Boolean).every(word => hay.includes(word)); }
  /** The index of the title that starts with what was typed (from the current one on, round the end; one letter typed again steps to the next title with it); -1 when none. */
  function typeAheadIndex(titles, from, typed) {
    const wanted = foldSlideText(typed);
    if (!wanted || !titles.length) return -1;
    const repeat = wanted.length > 1 && wanted.split('').every(char => char === wanted[0]), key = repeat ? wanted[0] : wanted, begin = repeat || wanted.length === 1 ? from + 1 : Math.max(from, 0);
    for (let step = 0; step < titles.length; step++) { const at = (begin + step) % titles.length; if (foldSlideText(titles[at]).startsWith(key)) return at; }
    return -1;
  }
  /** The button above or below `from` in the grid: the nearest row that way, and in it the one whose middle is closest. */
  function slideGridNeighbour(buttons, from, down) {
    const box = from.getBoundingClientRect(), middle = box.left + box.width / 2;
    const rows = buttons.map(button => ({ button, rect: button.getBoundingClientRect() })).filter(({ rect }) => down ? rect.top > box.top + 4 : rect.top < box.top - 4);
    if (!rows.length) return null;
    const top = down ? Math.min(...rows.map(item => item.rect.top)) : Math.max(...rows.map(item => item.rect.top));
    const row = rows.filter(({ rect }) => Math.abs(rect.top - top) < 4), away = item => Math.abs(item.rect.left + item.rect.width / 2 - middle);
    return row.reduce((best, item) => away(item) < away(best) ? item : best).button;
  }

  /* ---- The slide list: the counter ("4 / 16") opens a list of every slide, large rows to click or to pick with the
     arrow keys and Enter (the chapter bar's segments get narrow with many slides). Esc closes it. ---- */
  const slideJump = {
    element: null,
    opener: null,
    /** True while the list is open. */
    isOpen() { return !!this.element && !this.element.hidden; },
    /** Opens or closes the list. */
    toggle(opener) { if (this.isOpen()) this.close(); else this.open(opener); },
    /** Builds the list again (titles may have changed) and puts the keyboard on the slide on screen; `returnTo`: where the keyboard goes when it closes, when not the opener (the phone's ⋯, whose menu item opened it). */
    open(opener, returnTo) {
      this.opener = opener;
      this.returnTo = returnTo || null;
      this.byKeyboard = !!opener && opener.matches(':focus-visible');   // (closing gives the keyboard back to it then)
      if (!this.element) {
        this.element = document.createElement('div');
        this.element.className = 'slide-jump';
        markInterface(this.element);   // (the page's chrome stays English in a Dutch or French deck: only the slide titles below carry the slide language)
        this.element.setAttribute('role', 'dialog');
        this.element.setAttribute('aria-modal', 'true');   // (Tab stays inside: trapTab)
        this.element.tabIndex = -1;   // (a click between the slides keeps the focus inside, so the list stays open)
        this.grip = document.createElement('div');   // (a phone: the list is a sheet; the handle pulls it down to close it)
        this.grip.className = 'sheet-handle';
        this.grip.tabIndex = -1;   // (a touch on it keeps the focus inside the list, which would close at once otherwise)
        this.grip.setAttribute('aria-hidden', 'true');
        pullSheet(this.grip, this.element, (dy, far) => { if (far && dy > 0) this.close(true); }, () => phoneWidth.matches);
        this.head = sheetHead(() => this.close());   // (a phone: the sheet's title and Close, as in Settings)
        this.search = document.createElement('button');   // (a phone has no Ctrl+K: a magnifier before Close opens the Go to… box)
        this.search.type = 'button';
        this.search.className = 'sheet-search close-x';
        this.search.addEventListener('click', () => { this.close(true); goToBox.open(byId('slideCounter')); });
        this.head.insertBefore(this.search, this.head.querySelector('.sheet-close'));
        pullSheet(this.head, this.element, (dy, far) => { if (far && dy > 0) this.close(true); }, () => phoneWidth.matches);
        this.element.addEventListener('keydown', event => this.onKey(event));
        this.element.addEventListener('focusout', event => { if (this.isOpen() && !this.element.contains(event.relatedTarget) && event.relatedTarget !== this.opener) this.close(true); });
        deck.appendChild(this.element);
      }
      this.element.setAttribute('aria-label', ui('controls.slideList'));
      this.head.querySelector('h2').textContent = ui('phone.allSlides');
      this.search.title = ui('phone.searchSlides'); this.search.setAttribute('aria-label', this.search.title);
      this.search.hidden = !goToBox.available();   // (not in the editor, the presenter view or an extra window)
      const close = this.head.querySelector('.sheet-close');   // (a quiet ×: its name in the tooltip and for screen readers)
      close.title = ui('dialog.close'); close.setAttribute('aria-label', close.title);
      const sheet = phoneWidth.matches && isTouchScreen();   // (a phone: a picture of each slide, under its chapter's title)
      const grid = !sheet && !!this.grid, pictures = sheet || grid, list = document.createElement('ol');
      this.element.classList.toggle('has-pictures', pictures);
      this.element.classList.toggle('is-grid', grid);
      const order = talkRoutes.listOrder(), title = at => order[at] === undefined ? null : titleOf(scenes[order[at]]);
      order.forEach((index, at) => {   // (a route: its slides first, then the ones it leaves out, faint)
        const scene = scenes[index], grouped = sheet && (title(at - 1) === titleOf(scene) || title(at + 1) === titleOf(scene));   // (a chapter of several slides: its title once above their pictures)
        const header = (grouped || grid) && title(at - 1) !== titleOf(scene);   // (the grid has a header for every chapter)
        const slideCode = slidesNotEnglish() ? shownLanguage() : '';   // (titles are slide words: the slide language, not the English chrome)
        if (header) { const chapter = addNode(list, 'li', 'slide-jump-chapter', titleOf(scene)); chapter.setAttribute('aria-hidden', 'true'); if (slideCode) chapter.lang = slideCode; }   // (each button says its title already)
        const item = document.createElement('li');
        const button = document.createElement('button');
        button.type = 'button';
        button.classList.toggle('is-off-route', talkRoutes.isLeftOut(index));
        button.classList.toggle('is-grouped', grouped);
        button.innerHTML = '<b></b><span></span>';
        button.querySelector('b').textContent = slideCounterText(index).split(' / ')[0];
        button.querySelector('span').textContent = slideHeadingOf(scene);
        if (slideCode) button.querySelector('span').lang = slideCode;
        item.dataset.search = button.querySelector('b').textContent + ' ' + slideHeadingOf(scene) + ' ' + titleOf(scene);
        if (index === state.currentIndex) button.setAttribute('aria-current', 'true');
        if (pictures) addNode(button, 'span', 'slide-jump-picture').dataset.index = index;
        // (then the keyboard is on the slides, as after the bar's other buttons: a clicker's Space or Enter goes on)
        button.addEventListener('click', () => { this.close(true); goToSlide(index); focusReturn.restore(null); });
        item.appendChild(button);
        list.appendChild(item);
      });
      this.list = list;
      this.empty = Object.assign(document.createElement('p'), { className: 'slide-jump-empty', hidden: true, textContent: ui('slideList.noMatch') });
      this.empty.setAttribute('role', 'status');
      this.element.replaceChildren(this.grip, this.head, ...(sheet ? [] : [this.toolsRow(grid)]), list, this.empty);
      if (grid && this.filterText) this.applyFilter();
      if (pictures) this.drawPictures(list);
      this.element.hidden = false;
      if (phoneWidth.matches) dropToasts();   // (a sheet from the bottom: a tip above the bar would cover it)
      if (opener) opener.setAttribute('aria-expanded', 'true');
      this.showCurrent();
    },
    /** The current slide's button comes into view and gets the keyboard. */
    showCurrent(keepFocus) {
      const current = this.list.querySelector('li:not([hidden]) > [aria-current]') || this.list.querySelector('li:not([hidden]) > button');
      if (current) { current.scrollIntoView({ block: 'center' }); if (!keepFocus) current.focus({ preventScroll: true }); }   // (emptying the filter box scrolls only: the caret stays where the person types)
    },
    /** The desktop list's tool row: the grid / list switch and, in the grid, the filter box. */
    toolsRow(grid) {
      const row = document.createElement('div');
      row.className = 'slide-jump-tools';
      const mode = addNode(row, 'button', 'slide-jump-mode', ui(grid ? 'slideList.toList' : 'slideList.toGrid'));
      mode.type = 'button';
      mode.addEventListener('click', () => this.setGrid(!this.grid));
      if (grid) {
        const filter = this.filterBox = document.createElement('input');
        filter.type = 'search';
        filter.className = 'slide-jump-filter';
        filter.value = this.filterText || '';
        filter.placeholder = ui('slideList.filterPlaceholder');
        filter.setAttribute('aria-label', ui('slideList.filter'));
        filter.autocomplete = 'off';
        filter.addEventListener('input', () => { this.filterText = filter.value; this.applyFilter(); if (!filter.value.trim()) this.showCurrent(true); else filter.focus(); });
        row.appendChild(filter);
      }
      return row;
    },
    /** Switches between the list and the grid (the desktop list only); the keyboard stays on the switch. */
    setGrid(on) {
      this.grid = on;
      this.filterText = '';
      const by = this.byKeyboard;
      this.open(this.opener);
      this.byKeyboard = by;
      const mode = this.element.querySelector('.slide-jump-mode');
      if (mode) mode.focus({ preventScroll: true });
    },
    /** Shows only the slides that match the filter, each chapter header only above a slide that shows; a note when none do. */
    applyFilter() {
      let header = null, headerUsed = false, shown = 0;
      const query = this.filterText || '';
      Array.from(this.list.children).forEach(item => {
        if (item.classList.contains('slide-jump-chapter')) { if (header) header.hidden = !headerUsed; header = item; headerUsed = false; return; }
        const match = slideListMatches(item.dataset.search, query);
        item.hidden = !match;
        if (match) { headerUsed = true; shown++; }
      });
      if (header) header.hidden = !headerUsed;
      this.empty.hidden = shown > 0;
    },
    /** The buttons of the slides that show (the filter hides some). */
    visibleButtons() { return Array.from(this.element.querySelectorAll('ol > li:not([hidden]) > button')); },
    /** Letters typed on the list: the keyboard goes to the next slide whose heading starts with them (the grid takes them into its filter instead). */
    typeAhead(char, buttons) {
      const now = performance.now();
      this.typed = now - (this.typedAt || 0) < 800 ? this.typed + char : char;
      this.typedAt = now;
      const at = typeAheadIndex(buttons.map(button => button.querySelector('span').textContent), buttons.indexOf(document.activeElement), this.typed);
      if (at >= 0) buttons[at].focus();
    },
    /** The pictures of the slides, each drawn when it scrolls into sight (a still copy per slide costs time). */
    drawPictures(list) {
      if (this.pictureWatch) this.pictureWatch.disconnect();
      this.pictureWatch = new IntersectionObserver(entries => entries.forEach(entry => {
        if (!entry.isIntersecting || entry.target.firstChild) return;
        const stage = addNode(entry.target, 'div', 'slide-jump-stage');
        stage.appendChild(makeStillCopy(Number(entry.target.dataset.index)));
        stage.style.transform = 'scale(' + entry.target.clientWidth / CONFIG.stage.width + ')';
        this.pictureWatch.unobserve(entry.target);
      }), { root: this.element, rootMargin: '300px 0px' });
      list.querySelectorAll('.slide-jump-picture').forEach(picture => this.pictureWatch.observe(picture));
    },
    /** Closes the list; the keyboard goes back to the counter (not when it already went elsewhere). */
    close(focusMoved) {
      if (!this.isOpen()) return;
      this.element.hidden = true;
      this.filterText = '';
      if (this.opener) this.opener.setAttribute('aria-expanded', 'false');
      if (!focusMoved && this.returnTo && this.returnTo.isConnected) this.returnTo.focus({ preventScroll: true });
      else if (!focusMoved && this.opener && this.byKeyboard) this.opener.focus({ preventScroll: true });
      else if (!focusMoved) focusReturn.restore(null);
    },
    /** Up, Down, Home, End move along the list (the grid also by rows); Enter or Space go; letters type ahead (the grid: filter); Esc closes, Tab stays inside. The slides' keys wait meanwhile. */
    onKey(event) {
      const buttons = this.visibleButtons(), grid = this.element.classList.contains('is-grid'), active = document.activeElement;
      const from = active === this.element ? buttons.find(button => button.hasAttribute('aria-current')) || buttons[0] : active;   // (after a click between the slides: the keys go on from the current one)
      const at = buttons.indexOf(from);
      if (event.key === 'PageDown' || event.key === 'PageUp') { this.close(); return; }   // a remote: the list goes, the talk goes on
      if (active && active.matches('input')) {   // (the grid's filter box: typing stays in it)
        if (event.key === 'Tab') trapTab(this.element, event);
        else if (event.key === 'Escape') { event.preventDefault(); if (active.value) { active.value = ''; this.filterText = ''; this.applyFilter(); this.showCurrent(true); } else this.close(); }
        else if (event.key === 'ArrowDown' && buttons.length) { event.preventDefault(); buttons[0].focus(); }
        else if (event.key === 'Enter' && buttons.length) { event.preventDefault(); buttons[0].click(); }
        event.stopPropagation();
        return;
      }
      const printable = event.key.length === 1 && event.key !== ' ' && !event.ctrlKey && !event.altKey && !event.metaKey;
      if (printable) {
        event.preventDefault();
        event.stopPropagation();
        if (grid && this.filterBox) { this.filterBox.value += event.key; this.filterBox.dispatchEvent(new Event('input')); }
        else this.typeAhead(event.key, buttons);
        return;
      }
      const down = grid && at >= 0 && (event.key === 'ArrowDown' || event.key === 'ArrowUp') ? slideGridNeighbour(buttons, from, event.key === 'ArrowDown') : null;
      const target = { ArrowDown: at + 1, ArrowRight: at + 1, ArrowUp: at - 1, ArrowLeft: at - 1, Home: 0, End: buttons.length - 1 }[event.key];
      if (event.key === 'Escape') { event.preventDefault(); this.close(); }
      else if (event.key === 'Tab') trapTab(this.element, event);
      else if (down) { event.preventDefault(); down.focus(); }
      else if (grid && at >= 0 && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) event.preventDefault();   // (no row that way: stay, the sheet does not scroll)
      else if (target !== undefined && buttons.length) { event.preventDefault(); buttons[clamp(target, 0, buttons.length - 1)].focus(); }
      else if (event.key !== 'Enter' && event.key !== ' ') return;   // (Enter and Space press the button)
      event.stopPropagation();
    },
  };

