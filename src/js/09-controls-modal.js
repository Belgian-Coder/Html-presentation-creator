//@ Section 9: where focus returns to, modalWindow (the one lifecycle of windows that take the keyboard), buttons that drop focus, the slide list.
//@ uses: deck, state, scenes, byId, sync, goToSlide, isTouchScreen, controlTips (from 02-state, 05-sync, 08-navigation, 09-controls-tips)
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
      if (!top || top.contains(event.target) || event.target.closest('[aria-modal="true"], .settings-panel, .editor-tour, dialog[open]')) return;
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

  /* ---- Settings, Tech check and Connect opened from the editor are the author's tools: English while open, like the
     editor; opened while presenting, they speak the slides' language. ---- */
  const authorWindow = {
    english: new Set(),   // the windows open in English now
    /** Runs `show` (the window's opening); from the editor its texts are English until close(owner). */
    open(owner, show) {
      if (editorIsOpen() && !this.english.has(owner)) { this.english.add(owner); interfaceTexts.english++; }
      show();
      const element = owner.element || owner.dialog, english = this.english.has(owner);
      if (element && element.textsEnglish !== english) { applyInterfaceTexts(element); element.textsEnglish = english; }   // (its fixed texts, made once)
    },
    /** The window closed: its texts follow the interface language again. */
    close(owner) { if (this.english.delete(owner)) interfaceTexts.english--; },
  };

  /* ---- Buttons: they drop focus after a click, so a clicker's Space/Enter never fires them twice ---- */
  function setUpButtons() {
    Object.entries({ btnPrevious: 'back', btnNext: 'chevron', btnPen: 'pen', btnPresenter: 'present', btnEditor: 'edit', btnSettings: 'settings', btnFullscreen: 'fullscreen' })
      .forEach(([id, icon]) => byId(id).insertAdjacentHTML('afterbegin', uiIcon(icon)));   // (the bar's icons are the interface's one set, UI_ICONS)
    byId('btnNarrated').innerHTML = uiIcon('pause', 'ic-pause') + uiIcon('play', 'ic-play');   // (a narration's play / pause: CSS shows the one that fits)
    const onClick = (id, action) => byId(id).addEventListener('click', event => { focusReturn.note(event.currentTarget); if (event.detail) event.currentTarget.blur(); action(); });   // (a key press keeps the keyboard on the button)
    onClick('btnNext', goNext);
    onClick('btnPrevious', goBack);
    onClick('btnFullscreen', toggleFullscreen);
    if (!document.fullscreenEnabled) byId('btnFullscreen').hidden = true;   // (an iPhone has no full screen for a page: no button that does nothing)
    onClick('btnPresenter', openPresenterView);
    onClick('btnPen', () => ink.toggle('pen'));
    onClick('btnNarrated', () => narratedPlay.pressButton());
    onClick('btnCaptions', () => mediaCaptions.toggle());
    onClick('btnSettings', () => settingsPanel.open());
    onClick('btnEditor', () => { if (hasEditor()) editor.open(); });
    byId('slideCounter').addEventListener('click', event => slideJump.toggle(event.currentTarget));   // the list of all slides (below)
  }

  /* ---- Sheets on a phone: Settings and the slide list come up from the bottom with a handle (the editor's menus too) ---- */
  const phoneWidth = matchMedia('(max-width: 600px)');
  /** A finger on `handle` pulls `sheet` along; on release finish(dy, far) decides (far: a long pull or a quick flick), and the sheet springs back first.
      allowed() says whether a pull may start now. */
  function pullSheet(handle, sheet, finish, allowed = () => true) {
    handle.addEventListener('pointerdown', event => {
      if (!allowed() || event.target.closest('button, input, select') || (event.pointerType === 'mouse' && event.button)) return;
      const startY = event.clientY, startTime = event.timeStamp, stop = new AbortController();
      let dy = 0;
      handle.setPointerCapture(event.pointerId);
      sheet.classList.add('is-dragging');
      handle.addEventListener('pointermove', moved => { dy = moved.clientY - startY; sheet.style.translate = '0 ' + (dy < 0 ? dy / 3 : dy) + 'px'; }, { signal: stop.signal });
      const end = ended => {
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

  /* ---- The slide list: the counter ("4 / 16") opens a list of every slide, large rows to click or to pick with the
     arrow keys and Enter (the chapter bar's segments get narrow with many slides). Esc closes it. ---- */
  const slideJump = {
    element: null,
    opener: null,
    /** True while the list is open. */
    isOpen() { return !!this.element && !this.element.hidden; },
    /** Opens or closes the list. */
    toggle(opener) { if (this.isOpen()) this.close(); else this.open(opener); },
    /** Builds the list again (titles may have changed) and puts the keyboard on the slide on screen. */
    open(opener) {
      this.opener = opener;
      this.byKeyboard = !!opener && opener.matches(':focus-visible');   // (closing gives the keyboard back to it then)
      if (!this.element) {
        this.element = document.createElement('div');
        this.element.className = 'slide-jump';
        this.element.setAttribute('role', 'dialog');
        this.grip = document.createElement('div');   // (a phone: the list is a sheet; the handle pulls it down to close it)
        this.grip.className = 'sheet-handle';
        this.grip.tabIndex = -1;   // (a touch on it keeps the focus inside the list, which would close at once otherwise)
        this.grip.setAttribute('aria-hidden', 'true');
        pullSheet(this.grip, this.element, (dy, far) => { if (far && dy > 0) this.close(true); }, () => phoneWidth.matches);
        this.head = sheetHead(() => this.close());   // (a phone: the sheet's title and Close, as in Settings)
        pullSheet(this.head, this.element, (dy, far) => { if (far && dy > 0) this.close(true); }, () => phoneWidth.matches);
        this.element.addEventListener('keydown', event => this.onKey(event));
        this.element.addEventListener('focusout', event => { if (this.isOpen() && !this.element.contains(event.relatedTarget) && event.relatedTarget !== this.opener) this.close(true); });
        deck.appendChild(this.element);
      }
      this.element.setAttribute('aria-label', ui('controls.slideList'));
      this.head.querySelector('h2').textContent = ui('phone.allSlides');
      const close = this.head.querySelector('button');   // (a quiet ×: its name in the tooltip and for screen readers)
      close.title = ui('dialog.close'); close.setAttribute('aria-label', close.title);
      const list = document.createElement('ol'), pictures = phoneWidth.matches && isTouchScreen();   // (a phone: a picture of each slide, under its chapter's title)
      this.element.classList.toggle('has-pictures', pictures);
      const order = talkRoutes.listOrder(), title = at => order[at] === undefined ? null : titleOf(scenes[order[at]]);
      order.forEach((index, at) => {   // (a route: its slides first, then the ones it leaves out, faint)
        const scene = scenes[index], grouped = pictures && (title(at - 1) === titleOf(scene) || title(at + 1) === titleOf(scene));   // (a chapter of several slides: its title once above their pictures)
        if (grouped && title(at - 1) !== titleOf(scene)) addNode(list, 'li', 'slide-jump-chapter', titleOf(scene)).setAttribute('aria-hidden', 'true');   // (each button says its title already)
        const item = document.createElement('li');
        const button = document.createElement('button');
        button.type = 'button';
        button.classList.toggle('is-off-route', talkRoutes.isLeftOut(index));
        button.classList.toggle('is-grouped', grouped);
        button.innerHTML = '<b></b><span></span>';
        button.querySelector('b').textContent = slideCounterText(index).split(' / ')[0];
        button.querySelector('span').textContent = slideHeadingOf(scene);
        if (index === state.currentIndex) button.setAttribute('aria-current', 'true');
        if (pictures) addNode(button, 'span', 'slide-jump-picture').dataset.index = index;
        // (then the keyboard is on the slides, as after the bar's other buttons: a clicker's Space or Enter goes on)
        button.addEventListener('click', () => { this.close(true); goToSlide(index); focusReturn.restore(null); });
        item.appendChild(button);
        list.appendChild(item);
      });
      this.element.replaceChildren(this.grip, this.head, list);
      if (pictures) this.drawPictures(list);
      this.element.hidden = false;
      if (phoneWidth.matches) dropToasts();   // (a sheet from the bottom: a tip above the bar would cover it)
      if (opener) opener.setAttribute('aria-expanded', 'true');
      const current = list.querySelector('[aria-current]') || list.querySelector('button');
      if (current) { current.scrollIntoView({ block: 'center' }); current.focus({ preventScroll: true }); }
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
      if (this.opener) this.opener.setAttribute('aria-expanded', 'false');
      if (!focusMoved && this.opener && this.byKeyboard) this.opener.focus({ preventScroll: true });
      else if (!focusMoved) focusReturn.restore(null);
    },
    /** Up, Down, Home, End move along the list; Enter or Space go; Esc closes, Tab stays inside. The slides' keys wait meanwhile. */
    onKey(event) {
      const buttons = Array.from(this.element.querySelectorAll('ol button'));
      const at = buttons.indexOf(document.activeElement);
      const target = { ArrowDown: at + 1, ArrowRight: at + 1, ArrowUp: at - 1, ArrowLeft: at - 1, Home: 0, End: buttons.length - 1 }[event.key];
      if (event.key === 'PageDown' || event.key === 'PageUp') { this.close(); return; }   // a remote: the list goes, the talk goes on
      if (event.key === 'Escape') { event.preventDefault(); this.close(); }
      else if (event.key === 'Tab') trapTab(this.element, event);
      else if (target !== undefined && buttons.length) { event.preventDefault(); buttons[clamp(target, 0, buttons.length - 1)].focus(); }
      else if (event.key !== 'Enter' && event.key !== ' ') return;   // (Enter and Space press the button)
      event.stopPropagation();
    },
  };

