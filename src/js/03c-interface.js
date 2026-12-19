//@ Section 3c: shared interface parts (keycaps, askToConfirm, gallery tiles and their arrow keys, toast, fadeOut, playAgain, announce, choiceAria, isTabStop, trapTab, the tab keys, the Needs internet mark).
//@ uses: escapeHtml, runSafely, glide, deck, CONFIG, ui, interfaceTexts, uiIcon, root, slidesNotEnglish, shownLanguage (from 03-helpers, 02-state, 01-config, 04-texts, 03b-icons, 04b-languages)
//@ where: shared
  /* ---- Shortcuts for this computer: "Ctrl+Shift+S" shown as keycaps, and as ⌘ ⇧ S on a Mac ---- */
  const IS_MAC = /Mac|iPhone|iPad/.test(navigator.platform || '');
  const MAC_KEYS = { Ctrl: '⌘', Alt: '⌥', Shift: '⇧' };
  const KEY_NAME = 'Ctrl|Shift|Alt|Esc|Enter|Tab|Delete|Space|Page Up|Page Down|F\\d{1,2}|[A-Z]';
  const KEYCAPS = new RegExp('(?<![\\w-])(?:' + KEY_NAME + '|[↑↓←→?])(?:\\+(?:' + KEY_NAME + '|[↑↓←→.,\\[\\]/0-9]))*(?!\\w)', 'g');
  /** Words that name keys, as this computer calls them (a Mac: ⌘ for Ctrl, ⌥ for Alt, ⇧ for Shift). */
  function keyWords(text) {
    return IS_MAC ? text.replace(/\b(Ctrl|Alt|Shift)\b/g, name => MAC_KEYS[name]).replace(/([⌘⌥⇧])\+(?![a-z])/g, '$1') : text;
  }
  /** A shortcut text with each key as a keycap (<kbd>); the words between the keys stay words ("Shift+click"). */
  function keycapsHtml(text) {
    let html = '', end = 0;
    for (const found of text.matchAll(KEYCAPS)) {
      html += escapeHtml(keyWords(text.slice(end, found.index))) + found[0].split('+').map(key => '<kbd>' + escapeHtml(IS_MAC ? MAC_KEYS[key] || key : key) + '</kbd>').join('');
      end = found.index + found[0].length;
    }
    return html + escapeHtml(keyWords(text.slice(end)));
  }

  /** Asks yes/no. Where the browser blocks dialogs (inside some web pages) confirm() returns false
      at once; nobody can answer that fast, so then the action simply goes ahead. */
  function askToConfirm(question) {
    const askedAt = Date.now();
    const answer = window.confirm(question);
    return answer || Date.now() - askedAt < 50;
  }

  /** A tile of a gallery pane (the editor's panes, Settings › Theme): a demo over its name, the current choice marked. attrs:
      the tile's own attributes (already escaped); current null: a command, not a choice; preview: what the pointer on it shows (the caller decides). */
  function galleryTileHtml({ attrs, demo, name, current, disabled, preview }) {
    return '<button class="gallery-tile' + (current ? ' is-current' : '') + '" ' + attrs + ' title="' + escapeHtml(name) + '"' + (current === null ? '' : ' aria-pressed="' + !!current + '"') +
      (preview ? ' data-preview="' + escapeHtml(preview) + '"' : '') + (disabled ? ' disabled' : '') + '>' + demo + '<span class="gallery-name">' + escapeHtml(name) + '</span></button>';
  }
  /** A gallery previews for real: the pointer (or the keyboard) on a tile with data-preview calls start(tile); what start
      returns puts things back when the pointer leaves or another tile is reached. Gives the function that ends a preview now. */
  function watchGalleryPreview(list, start) {
    let hovered = null, putBack = null, restAt = null, moved = false;   // (a list opened under a resting pointer previews nothing until the pointer moves over 4 px)
    const stop = () => {
      hovered = null;
      const end = putBack;
      putBack = null;
      if (end) runSafely('gallery preview end', end);
    };
    const over = event => {
      const tile = event.target.closest && event.target.closest('[data-preview]');
      if (tile === hovered) return;   // (still on the same one: it keeps going)
      stop();
      if (!tile || tile.disabled) return;
      hovered = tile;
      runSafely('gallery preview', () => { putBack = start(tile) || null; });
    };
    const pointer = event => {
      if (!moved && event.pointerType === 'mouse') {
        if (!restAt) { restAt = { x: event.clientX, y: event.clientY }; return; }
        if (Math.hypot(event.clientX - restAt.x, event.clientY - restAt.y) <= 4) return;
      }
      moved = true;
      over(event);
    };
    list.addEventListener('pointerover', pointer);
    list.addEventListener('pointermove', event => { if (!moved) pointer(event); });
    list.addEventListener('focusin', over);
    list.addEventListener('pointerleave', () => { if (!glide.active) stop(); });   // (a fade starting fires a leave: the preview stays until the pick is made)
    return stop;
  }

  /** The arrow keys, Home and End move the keyboard from tile to tile of a gallery (up and down to the tile nearest above or below); the focus is what previews it. */
  function watchGalleryArrows(list) {
    list.addEventListener('keydown', event => {
      if (event.altKey || event.ctrlKey || event.metaKey || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return;
      const tiles = Array.from(list.querySelectorAll('.gallery-tile:not([disabled])')), at = tiles.indexOf(document.activeElement);
      if (at < 0) return;
      const here = tiles[at].getBoundingClientRect();
      const below = event.key === 'ArrowDown', beside = event.key === 'ArrowUp' || below;
      let next = { ArrowLeft: tiles[at - 1], ArrowRight: tiles[at + 1], Home: tiles[0], End: tiles[tiles.length - 1] }[event.key];
      if (beside) {   // (the nearest tile in the next row up or down)
        const rows = tiles.map(tile => tile.getBoundingClientRect()).map((box, index) => ({ index, box })).filter(({ box }) => below ? box.top > here.top + here.height / 2 : box.top < here.top - here.height / 2);
        const row = rows.length ? (below ? Math.min(...rows.map(({ box }) => box.top)) : Math.max(...rows.map(({ box }) => box.top))) : null;
        const same = rows.filter(({ box }) => Math.abs(box.top - row) < here.height / 2);
        next = same.length ? tiles[same.reduce((best, item) => Math.abs(item.box.left - here.left) < Math.abs(best.box.left - here.left) ? item : best).index] : null;
      }
      event.preventDefault();
      if (next) { next.focus(); next.scrollIntoView({ block: 'nearest' }); }
    });
  }

  /** A part of the interface made at run time says which language its texts are in (lang), so a screen reader does not read it in the language
      the slides are shown in (the interface is always English). Nothing when the page itself is English. */
  function markInterface(element) {
    if (!element || element.hasAttribute('lang')) return element;
    if ((document.documentElement.getAttribute('lang') || '').split('-')[0].toLowerCase() !== 'en') element.setAttribute('lang', 'en');
    return element;
  }
  /** "Message. Button: label. Press Alt+T…" from a message and the label of its button. */
  function toastButtonText(message, label) { return ui('toast.withButton', { message, label }); }
  /** Shows a short message at the top of the window. */
  /** A note for the presenter about a key they pressed: here, or in the presenter window when this is the audience window (the projector shows none). */
  function presenterHint(message, action) {
    if (sync.isAudience) { sendToPeer('hint', { text: message }); return null; }
    return showToast(message, null, action);   // (the message's element, so its owner can take just it away)
  }
  /** Takes the messages on screen away at once (a new one, or a phone menu or sheet that opens where they sit). */
  function dropToasts() {
    deck.querySelectorAll('.toast').forEach(dropToast);
  }
  /** Takes one message away at once (its timer and watch end with it); nothing when it is not on screen any more. */
  function dropToast(old) {
    if (!old || !old.isConnected) return;
    if (old.stopToast) old.stopToast();
    old.remove();
  }
  const toastCentre = { at: '', avoid: null, room: null };   // (the editor: where it wants messages centred, e.g. "640px", written on each message and never on the deck; a function that lifts a message off a card it would cover; and one that keeps it off the selection and the chips)
  const toastGate = { quiet: false, last: '' };   // (a caller that says its result itself, in its own panel, sets quiet while it works)
  /** A short message at the bottom of the page (one at a time), with an optional icon and action button; returns its element. */
  function showToast(message, icon, action) {
    if (toastGate.quiet) { toastGate.last = message; return; }   // (kept: a command that changed nothing says why)
    dropToasts();
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = message;
    if (icon) toast.insertAdjacentHTML('afterbegin', uiIcon(icon));   // (a small picture before the words: Undo, Redo)
    let button = null;
    if (action) {   // a button in the message (Make smaller…): the toast takes clicks and stays longer
      button = document.createElement('button');
      button.type = 'button';
      button.textContent = action.label;
      button.addEventListener('click', () => { fadeOut(toast); action.run(); });
      button.addEventListener('keydown', event => {   // Esc closes the message; Space is not taken (it pans a zoomed slide)
        if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); fadeOut(toast); }
        else if (event.key === ' ') button.blur();
      });
      toast.appendChild(button);
      toast.classList.add('has-action');
      if (action.className) toast.classList.add(action.className);   // (round 306: a message's own place, e.g. is-top)
    } else toast.setAttribute('aria-hidden', 'true');   // (a screen reader hears it once, from the live region below)
    markInterface(toast);
    deck.appendChild(toast);
    if (toastCentre.at) toast.style.setProperty('--canvas-mid', toastCentre.at);   // (the editor: over the slide area, css 13)
    const liftOffUpNext = () => {   // (a phone: the message stands above the "Up next" line, never over it; beside the slide at high zoom it is a slim line just above the bar and rises only when it would touch the line (round 295, with 12 px to spare: the words settle after the message comes))
      const upNext = deck.classList.contains('is-phone-view') && !action && toast.isConnected ? deck.querySelector('.phone-text .phone-next') : null;
      if (!upNext) return;
      const at = upNext.getBoundingClientRect(), zoomed = deck.classList.contains('is-zoom-reading'), top = at.top + (zoomed ? parseFloat(getComputedStyle(upNext).paddingTop) || 0 : 0), over = toast.getBoundingClientRect();
      if (at.height && at.top > 0 && at.top < innerHeight && (!zoomed || (over.bottom > top && over.top < at.bottom + 12 && over.right > at.left && over.left < at.right))) toast.style.bottom = Math.ceil(innerHeight - top + 6) + 'px';
    };
    liftOffUpNext();
    if (deck.classList.contains('is-zoom-reading')) setTimeout(liftOffUpNext, 700);
    if (toastCentre.avoid) toastCentre.avoid(toast);
    if (toastCentre.room) toastCentre.room(toast);
    announce(action ? toastButtonText(message, action.label) : message, true);   // (a button is said, and how to reach it: Alt+T)
    // the time it shows counts only while it can be seen: a window (a dialog, Settings) open over the page holds it back, hidden, until it closes;
    // a message with a button also waits while the pointer or the keyboard is on it (its countdown line, css 8, pauses with it)
    let left = action ? action.ms || CONFIG.toastActionMs : deck.classList.contains('is-phone-view') ? Math.min(CONFIG.toastMs, Math.max(CONFIG.toastPhoneMs, 60 * message.length)) : CONFIG.toastMs, started = Date.now(), timer = 0;
    toast.style.setProperty('--toast-ms', left + 'ms');
    const run = () => { if (timer || !toast.isConnected) return; started = Date.now(); timer = setTimeout(() => { done(); fadeOut(toast); }, left); };
    const pause = () => { if (!timer) return; clearTimeout(timer); timer = 0; left = Math.max(left - (Date.now() - started), action ? 2000 : 1000); };
    const resume = () => { if (!toast.classList.contains('is-waiting') && !(action && toast.matches(':hover, :focus-within'))) run(); };
    let frame = 0;
    const hold = () => {   // a window opened over the page after the message: wait under it; closed (or gone): show and go on
      frame = 0;
      if (!toast.isConnected) { done(); return; }
      const wait = toastPlace(false, windowOverPage()) === 'wait';
      if (wait === toast.classList.contains('is-waiting')) return;
      toast.classList.toggle('is-waiting', wait);
      if (wait) pause(); else resume();
    };
    const watch = new MutationObserver(() => { if (!frame) frame = requestAnimationFrame(hold); });   // (one look per frame, however many changes)
    const reach = event => {   // Alt+T: the keyboard goes to the message's button
      if (!toast.isConnected) { done(); return; }
      if (event.altKey && !event.ctrlKey && !event.metaKey && event.key.toLowerCase() === 't') { event.preventDefault(); event.stopPropagation(); button.focus({ preventScroll: true }); }
    };
    let nextAction = null;
    const done = () => { clearTimeout(timer); timer = 0; cancelAnimationFrame(frame); frame = 0; watch.disconnect(); window.removeEventListener('keydown', reach, true); if (nextAction) { document.removeEventListener('keydown', nextAction, true); document.removeEventListener('pointerdown', nextAction, true); nextAction = null; } };
    if (deck.classList.contains('is-presenter')) {   // (in the presenter view a message goes at the next key or press outside it, so it never lingers over Find results or the notes)
      nextAction = event => { if (toast.contains(event.target) || (event.type === 'keydown' && ['Shift', 'Control', 'Alt', 'Meta'].includes(event.key))) return; done(); fadeOut(toast); };
      setTimeout(() => { if (toast.isConnected && nextAction) { document.addEventListener('keydown', nextAction, true); document.addEventListener('pointerdown', nextAction, true); } }, 500);
    }
    if (action) {
      toast.addEventListener('pointerenter', pause);
      toast.addEventListener('focusin', pause);
      toast.addEventListener('pointerleave', () => setTimeout(resume));
      toast.addEventListener('focusout', () => setTimeout(resume));
      window.addEventListener('keydown', reach, true);
    }
    toast.stopToast = done;
    if (!action && deck.classList.contains('is-phone-view')) {   // (a phone: a message over the words goes after a few seconds, and a touch or a short drag on it sends it away)
      let from = null;
      toast.style.touchAction = 'none';
      toast.addEventListener('pointerdown', event => { from = [event.clientX, event.clientY]; });
      toast.addEventListener('pointermove', event => { if (from && Math.hypot(event.clientX - from[0], event.clientY - from[1]) > 20) { from = null; done(); fadeOut(toast); } });
      toast.addEventListener('click', () => { done(); fadeOut(toast); });
    }
    const windows = openWindows();
    if (toastPlace(windows.length > 0, windows.length > 0) === 'over') { placeToastOver(toast, windows[windows.length - 1]); run(); return toast; }   // (raised inside a window: shown above it at once)
    watch.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['hidden', 'aria-modal', 'inert'] });   // (childList: a window that closes by going away; inert: one that fades out)
    run();
    return toast;
  }
  /** Where a message goes: 'over' an open window when it was raised while one was open (it belongs to that window),
      'wait' hidden under a window that opened after it, else 'show'. */
  function toastPlace(openAtStart, openNow) {
    return openAtStart ? 'over' : openNow ? 'wait' : 'show';
  }
  /** The open windows that take the page (an editor dialog, Settings, a modal window), not the ones fading out or closing. */
  function openWindows() {
    return Array.from(document.querySelectorAll('.editor-dialog, .settings-panel, [aria-modal="true"]'))
      .filter(open => !open.inert && !open.closest('[hidden], .is-leaving') && open.getClientRects().length > 0);
  }
  /** Whether a window that takes the page is open: a message shown before it never covers it. */
  function windowOverPage() {
    return openWindows().length > 0;
  }
  /** Puts a message raised inside a window above that window: over its card when there is room, else under it, else inside the card just above its bottom edge
      (Settings filling a 1366 x 768 screen: never astride the edge, nor over its head or buttons in the middle). */
  function placeToastOver(toast, open) {
    toast.classList.add('is-over-window');
    toast.style.bottom = 'auto';   // (the editor's toast rule sets a bottom: with an inline top it would stretch the card)
    const card = open.matches('.editor-dialog, .settings-panel, .draft-ask') && open.firstElementChild ? open.firstElementChild : open;
    const box = card.getBoundingClientRect(), page = deck.getBoundingClientRect(), height = toast.offsetHeight, gap = 10;
    if (box.top - page.top >= height + 2 * gap) toast.style.top = Math.round(box.top - page.top - height - gap) + 'px';
    else if (page.bottom - box.bottom >= height + 2 * gap) toast.style.top = Math.round(box.bottom - page.top + gap) + 'px';
    else if (open.closest('.settings-panel')) toast.style.top = Math.round(Math.max(gap, Math.min(page.height - height - gap, box.bottom - page.top - height - gap - 56))) + 'px';   // (Settings, no room outside: low in the sheet over the cards, never over its title, search, tabs or Close)
    else {
      const head = card.querySelector('.editor-dialog-head, .share-head, header'), below = head ? head.getBoundingClientRect().bottom - page.top + 4 : 0;   // (an editor window: just under its title bar, which keeps its title and its close button)
      toast.style.top = Math.round(Math.max(gap, Math.min(page.height - height - gap, below || box.top - page.top + gap))) + 'px';   // (no room outside: over the window's first lines, never over its title or its last card's switches)
    }
  }
  /** Fades an interface part out, then removes it; nothing waits for it (no clicks, no keyboard meanwhile). */
  function fadeOut(element) {
    element.inert = true;
    element.classList.add('is-leaving');
    setTimeout(() => element.remove(), CONFIG.leaveMs);
  }
  /** Plays a CSS animation again from its start (the class goes off, the styles are worked out once, the class goes on).
      Without the class yet it only goes on: no styles are worked out then (an element just built, e.g. the editor opening, waits for its frame). */
  function playAgain(element, className) {
    if (!element.classList.contains(className)) { element.classList.add(className); return; }
    element.classList.remove(className);
    void getComputedStyle(element).animationName;   // (styles only, no layout: an animation starts and stops with the styles)
    element.classList.add(className);
  }

  /** The visually hidden live region (polite) that screen readers listen to: a message, a new slide, a click step. */
  const announcer = { region: null, timer: 0 };
  /** Says `message` once through the live region (the same words twice in a row are said twice: the region is emptied first).
      `message` is a text (`interfaceText`: English words of the interface) or a list of parts [text, english] (uiParts), each said in its own language. */
  function announce(message, interfaceText) {
    if (!announcer.region) {
      const region = document.createElement('div');
      region.id = 'srAnnouncer';
      region.className = 'sr-only';
      region.setAttribute('role', 'status');
      region.setAttribute('aria-live', 'polite');
      region.setAttribute('aria-atomic', 'true');
      document.body.appendChild(region);
      announcer.region = region;
    }
    clearTimeout(announcer.timer);
    const parts = Array.isArray(message) ? message : [[message, !!interfaceText]];
    announcer.region.removeAttribute('lang');   // (the region speaks the slides' language; an English part of the interface says lang="en" itself)
    announcer.region.textContent = '';
    announcer.timer = setTimeout(() => { announcer.region.replaceChildren(...spokenParts(parts)); }, 80);   // (a quick run of messages: the last one is said)
  }
  /** The nodes of a message made of parts [text, english, lang]: an English part says lang="en" when the slides are in another language; slide words take the page's,
      unless they are in a language of their own (`lang`: a caption or a line in another language, round 251), which a span says, so a screen reader switches voice. */
  function spokenParts(parts) {
    return parts.filter(part => part && part[0]).map(([text, english, lang]) => {
      const own = spokenLang(english, lang, shownLanguage(), slidesNotEnglish());
      if (!own) return document.createTextNode(text);
      const span = document.createElement('span');
      span.setAttribute('lang', own);
      span.textContent = text;
      return span;
    });
  }
  /** The lang a spoken part needs on its own span, or '' when the page's language fits: 'en' for an English interface part on slides in another language; else the part's
      own `lang` when its base language differs from the slides' `shown` one. */
  function spokenLang(english, lang, shown, notEnglish) {
    if (english) return notEnglish ? 'en' : '';
    const base = code => String(code || '').toLowerCase().split('-')[0];
    return lang && base(lang) !== base(shown) ? String(lang) : '';
  }

  /** A control that shows its state with a class only (is-current, is-selected, is-active, is-on) says it to a screen reader too, once for the whole interface:
      aria-selected on a tab, aria-current on a button. A control that keeps one of the aria states itself is left alone. */
  const choiceAria = {
    pattern: /(^| )is-(current|selected|active|on)( |$)/,
    own: ['aria-pressed', 'aria-selected', 'aria-checked', 'aria-expanded', 'aria-current'],
    seen: new WeakSet(),   // the controls this keeps up to date (they showed a choice at least once)
    /** Watches the page for controls and keeps their aria state in step with their classes. */
    start() {
      const scan = root => { if (root.nodeType === 1) [root, ...root.querySelectorAll('button[class], [role="tab"]')].forEach(element => { this.sync(element); this.rove(element); }); };
      new MutationObserver(records => records.forEach(record => {
        if (record.target.closest('#stage, .editor-stage')) return;   // (the slides change classes all the time and hold no controls)
        if (record.type !== 'attributes') record.addedNodes.forEach(scan);
        else if (record.attributeName === 'class') this.sync(record.target);
        else this.rove(record.target);
      }))
        .observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'aria-selected'] });
      scan(document.body);
    },
    /** Sets a control's aria-selected or aria-current from its is-* class. */
    sync(element) {
      if (!element.matches('button, [role="tab"]') || element.closest('.scene')) return;
      const on = this.pattern.test(element.getAttribute('class') || ''), tab = element.getAttribute('role') === 'tab';
      if (!on && !this.seen.has(element)) { if (tab && !element.hasAttribute('aria-selected')) element.setAttribute('aria-selected', 'false'); return; }
      if (!this.seen.has(element) && this.own.some(name => element.hasAttribute(name) && !(tab && name === 'aria-selected'))) return;
      this.seen.add(element);
      if (tab) element.setAttribute('aria-selected', String(on));
      else if (on) element.setAttribute('aria-current', 'true');
      else element.removeAttribute('aria-current');
    },
    /** Roving tabindex: in a row of tabs only the chosen tab is a Tab stop (the arrows go along the row); a row with none chosen keeps them all. */
    rove(element) {
      const list = element.getAttribute('role') === 'tab' && element.closest('[role="tablist"]');
      if (!list) return;
      const tabs = Array.from(list.querySelectorAll('[role="tab"]')), chosen = tabs.some(tab => tab.getAttribute('aria-selected') === 'true');
      tabs.forEach(tab => { tab.tabIndex = !chosen || tab.getAttribute('aria-selected') === 'true' ? 0 : -1; });
    },
  };

  /** Whether a person can Tab to the element: enabled, tabindex 0 or more, shown (not hidden, inert, display none or visibility hidden) and not inside a closed <details> (its own summary is). */
  function isTabStop(element, styleOf = getComputedStyle) {
    if (element.disabled || element.tabIndex < 0 || element.closest('[hidden], [inert]')) return false;
    for (let fold = element.closest('details:not([open])'); fold; fold = fold.parentElement && fold.parentElement.closest('details:not([open])'))
      if (!(element.parentElement === fold && element.matches('summary'))) return false;   // (only the summary of a closed fold, and only when no outer fold is closed)
    if (typeof element.checkVisibility === 'function' && !element.checkVisibility({ visibilityProperty: true })) return false;
    return element.getClientRects().length > 0 && styleOf(element).visibility !== 'hidden';
  }

  /** The order Tab goes round a window's `stops` when some of them (`head`: a header's search, chips and Close) come first, whatever their place in the page: the head, then the rest in page order. */
  function tabCycle(stops, head) {
    const first = (head || []).filter(stop => stops.includes(stop));
    return first.concat(stops.filter(stop => !first.includes(stop)));
  }
  /** Keeps Tab and Shift+Tab inside a window: from its last control on to its first, and back; a keyboard left on the page comes in. `head`: controls Tab meets first (tabCycle). */
  function trapTab(container, event, head) {
    const radioOf = element => element.type === 'radio' && element.name && !element.checked && container.querySelector('input[type="radio"][name="' + CSS.escape(element.name) + '"]:checked');   // (a group is one stop: its chosen one)
    const stops = Array.from(container.querySelectorAll('button, a[href], input, select, textarea, summary, [tabindex]')).filter(element =>
      isTabStop(element) && !radioOf(element));
    if (!stops.length) { event.preventDefault(); return; }
    if (head && head.length) {   // (round 251: Settings: its search, chips and Close, then the page tabs, then the page)
      const order = tabCycle(stops, head), at = order.indexOf(document.activeElement);
      event.preventDefault();
      order[at < 0 ? (event.shiftKey ? order.length - 1 : 0) : (at + (event.shiftKey ? -1 : 1) + order.length) % order.length].focus();
      return;
    }
    const first = stops[0], last = stops[stops.length - 1], active = document.activeElement;
    if (!stops.includes(active) || (event.shiftKey && active === first) || (!event.shiftKey && active === last)) {   // (a keyboard on the page, on the window itself or on a stop-less part like a tabindex -1 card comes back in)
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    }
  }

  /* ---- Tabs: ← → Home End go along the tabs of every role="tablist" and open the tab they reach (one handler for all) ---- */
  document.addEventListener('keydown', event => {
    const tab = event.target.closest && event.target.closest('[role="tab"]'), list = tab && tab.closest('[role="tablist"]');
    if (!list || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key) || event.altKey || event.ctrlKey || event.metaKey) return;
    const tabs = Array.from(list.querySelectorAll('[role="tab"]')).filter(each => !each.hidden && each.getClientRects().length);
    const at = tabs.indexOf(tab);
    if (at < 0) return;
    event.preventDefault();
    event.stopPropagation();   // (the arrows must not also move the selected element or the slide)
    const next = tabs[event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (at + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
    const place = tabs.indexOf(next), kind = list.className;
    next.focus();
    next.click();
    setTimeout(() => {   // (a part that draws its tabs again: the keyboard goes to the same place in the new row)
      if (document.activeElement && document.activeElement.closest('[role="tab"]')) return;
      const again = Array.from(document.querySelectorAll('[role="tablist"]')).find(each => each.className === kind);
      const fresh = again && Array.from(again.querySelectorAll('[role="tab"]')).filter(each => !each.hidden && each.getClientRects().length)[place];
      if (fresh) fresh.focus();
    }, 60);
  }, true);

  /* ---- Needs internet: ONE small mark for every option that goes online ('always': each use; 'first': only the first download).
     Put data-internet="always|first" next to a data-ui on an element (applyInterfaceTexts adds the mark), or call internetBadge(kind).
     While the browser is offline the page root has the class is-offline: 'always' marks turn to the warning colour (css/base.css). */
  /** True when the browser says it has no connection now. */
  function isOffline() { return navigator.onLine === false; }
  /** The mark as HTML: a globe and "Needs internet" (or "Internet for the first download"), its explanation as tooltip; `compact`: the globe only. */
  function internetBadge(kind, compact) {
    if (kind !== 'always' && kind !== 'first') return '';
    const words = ui('net.' + kind), tip = ui('net.' + kind + 'Tip');
    return '<span class="net-badge' + (compact ? ' is-compact' : '') + '" data-net="' + kind + '" title="' + escapeHtml(tip) + '">' + uiIcon('globe') +
      '<span' + (compact ? ' class="sr-only"' : '') + '>' + escapeHtml(words) + '</span><span class="sr-only">: ' + escapeHtml(tip) + '</span></span>';
  }
  /** Puts the mark of `kind` at the end of `element` (or takes it away when `kind` is empty). */
  function setInternetBadge(element, kind) {
    const old = element.querySelector(':scope > .net-badge');
    if (old && old.dataset.net === kind) return;
    if (old) old.remove();
    if (kind) element.insertAdjacentHTML('beforeend', internetBadge(kind));
  }
  /** Before an action that needs the internet: while offline it says why it cannot run (a toast) and returns true. */
  function stopWhenOffline() {
    if (!isOffline()) return false;
    showToast(ui('net.offlineToast'));
    return true;
  }
  /** One GET to another site for an opt-in internet feature: no cookies, no referrer, given up after `ms` (10 s; 0: never, for a big download); { status, ok, data } with the body read as `read` ('json' or 'blob'),
      or the response itself for 'response' (read as a stream). `extra`: { signal (Stop), range ('bytes=N-') }; nothing else is sent. */
  async function fetchOnline(url, read, ms, extra = {}) {
    const controller = new AbortController(), timer = ms === 0 ? 0 : setTimeout(() => controller.abort(), ms || 10000), stop = () => controller.abort();
    if (extra.signal) { if (extra.signal.aborted) stop(); else extra.signal.addEventListener('abort', stop, { once: true }); }
    try {
      const response = await fetch(url, { signal: controller.signal, credentials: 'omit', referrerPolicy: 'no-referrer', cache: extra.range ? 'no-store' : 'default', headers: extra.range ? { Range: extra.range } : {} });   // (a big download skips the HTTP cache: it would be kept twice)
      if (read === 'response') return response;
      return { status: response.status, ok: response.ok, data: response.ok ? await response[read]() : null };
    } finally { clearTimeout(timer); }
  }
  const markOffline = () => document.documentElement.classList.toggle('is-offline', isOffline());
  window.addEventListener('online', markOffline);
  window.addEventListener('offline', markOffline);
  markOffline();
