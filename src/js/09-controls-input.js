//@ Section 9: keyboard and presenter remotes (KEYS, handleKeyDown), clicker set-up, touch (swipe, tap, pinch); key gating by window kind.
//@ uses: presenter, motion, mediaCaptions, editor, ui, escapeHtml, byId, settingsPanel, hasPresenterView, presenterView (from 10-timer, 05-sync, 07-components-media, 17-editor-core, 04-texts, 03-helpers, 02-state, 13-settings-panel, 10b-presenter-more)
//@ where: shared
  /* ---- Keyboard and presenter remotes ----
     Remotes (e.g. Logitech Spotlight) send arrows or PageDown/PageUp. */
  const KEYS = {
    next: ['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter'],
    back: ['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'],
    startShow: ['F5'],                  // F5 / Shift+F5 like PowerPoint: full screen
    blank: ['.', 'b', 'B'],
    white: ['w', 'W'],                   // white screen (round 172); again: the slide
    presenter: ['p', 'P'],
    settings: ['s', 'S'],
    exitPresenter: ['Escape'],
    motion: ['m', 'M'],
    first: ['Home'],
    last: ['End'],
    fullscreen: ['f', 'F'],
    spotlight: ['l', 'L'],
    laser: ['Ctrl', 'Ctrl+L'],           // the laser dot: while Ctrl is held and the mouse moves, or kept on with Ctrl+L (checked by hand: pointerTools.onMouseMove, handleKeyDown)
    stop: ['Escape'],                    // the viewer's list: Esc ends drawing, spotlight, zoom and laser (the presenter's list says it as exitPresenter)
    pen: ['d', 'D'],                     // draw on the slide (pen); again: off
    highlighter: ['h', 'H'],             // draw with a highlighter
    wipeInk: ['x', 'X'],                 // the lines on this slide go
    chapters: ['c', 'C'],                // presenter view: keep the chapter list open
    mediaCaptions: ['c', 'C'],           // captions of a video or sound on or off (on a slide that has them; there C does not open the chapter list)
    chaptersShift: ['Shift+C'],          // presenter view: the chapter list also with Shift+C (the way to it on a slide whose C is captions; checked by hand, not by isKey)
    hold: ['Shift+H'],                   // the audience window shows a hold screen; again: the current slide (checked by hand: H alone is the highlighter)
    mediaPlay: ['k', 'K'],               // pauses or plays the video of the slide on screen (on a slide that has one; there K does not open the key list: use ?)
    keyList: ['k', 'K', '?'],            // presenter view: keep the key list open
    slideGrid: ['g', 'G'],               // presenter view: keep the Slides drawer (all slides as pictures) open
    texts: ['t', 'T'],                   // presenter view: keep the Texts drawer open
    search: ['/'],                       // presenter view: find a slide privately (also Ctrl+F; section 11b)
    notebook: ['n', 'N'],                // a viewer's private note on the slide (view-only copy and reading view, section 16c)
    bookmark: ['r', 'R'],                // bookmark the slide and click (B is the black screen; section 16c)
    editor: ['e', 'E'],                  // the editor (section 17)
    zoom: ['z', 'Z'],
    bigger: ['+', '='],                 // spotlight circle or zoom bigger (also the mouse wheel)
    smaller: ['-', '_'],
    goToNumber: ['0–9', 'Enter'],         // type a slide number, then Enter: that slide (PowerPoint's habit; checked by hand in slideNumberEntry, not by isKey)
  };
  const KEY_NAMES = { ArrowRight: '→', ArrowLeft: '←', ArrowDown: '↓', ArrowUp: '↑', Backspace: '⌫', '-': '−' };
  const KEY_WORDS = { ' ': 'key.space', Escape: 'key.esc', Shift: 'key.shift', Control: 'key.ctrl', PageDown: 'key.pageDown', PageUp: 'key.pageUp', Enter: 'key.enter', Home: 'key.home', End: 'key.end', Tab: 'key.tab', Delete: 'key.delete' };
  /** The name of a key on a keycap: an arrow or sign, a word in the interface language (Space, Enter, Home, Shift: "Maj" in French), or the key itself; "Shift+H" part by part. */
  function keyLabel(key) {
    if (KEY_NAMES[key]) return KEY_NAMES[key];
    if (KEY_WORDS[key]) return ui(KEY_WORDS[key]);
    if (/^(Shift|Control)\+./.test(key)) return key.split('+').map(keyLabel).join('+');
    if (key.startsWith('code:')) return key.slice(5);
    return key.length === 1 ? key.toUpperCase() : key;
  }
  /** One row of a key list (the presenter's Keys drawer, the viewer's list): what the action does, its keys as keycaps. */
  function keyRowHtml(action) {
    // "l" and "L" show as one key; letters in capitals
    const keys = [...new Set(KEYS[action].map(keyLabel))];
    return '<div><span>' + escapeHtml(ui('keys.' + action)) + '</span><span class="keys-list">' + keys.map(key => '<kbd>' + escapeHtml(key) + '</kbd>').join('') + '</span></div>';
  }
  /** True when a key press is one of the keys of `action` in KEYS. */
  const isKey = (event, action) => KEYS[action].includes(event.key) || (!!event.code && KEYS[action].includes('code:' + event.code));   // ('code:KeyX': a button that sends no readable key, kept by its code)

  /* ---- Letter keys (Settings, WCAG 2.1.4, round 169): off, a key of one character without Ctrl, Alt or Meta does nothing
     (speech input types letters). Arrows, Page Up/Down, Space, Enter, Esc, Home, End and a clicker's learned keys still work. */
  const letterKeys = {
    isOn() { return storage.read(CONFIG.storageKeys.letterKeys) !== false; },
    set(on) { storage.write(CONFIG.storageKeys.letterKeys, on ? null : false); },
  };
  /** True for a key that Letter keys off ignores: one character (not Space) without Ctrl, Alt or Meta, not among `learned` (a clicker's keys). */
  function isLetterKey(event, learned) {
    return event.key.length === 1 && event.key !== ' ' && !event.ctrlKey && !event.altKey && !event.metaKey
      && !learned.includes(event.key) && !learned.includes('code:' + event.code);
  }

  /* ---- Clicker set-up (Settings › Set up a clicker; round 17B) ----
     A remote sends whatever keys it was made with. Here the person presses its Next, Back and Black screen buttons once
     each; the keys are kept in this browser (localStorage, one answer for every deck) and used by KEYS in both windows
     (the other window hears of a change through the storage event). A test mode shows which command a press triggers;
     Reset goes back to the keys above. While it listens (a capture handler on the window) no press reaches the talk. */
  const clicker = {
    ACTIONS: ['next', 'back', 'blank'],
    STORE: 'html-presentation.clicker',
    defaults: {},     // the key lists as written in KEYS, to start again from
    learned: {},      // action -> its keys from the set-up
    mode: '',         // '' (not listening), 'learn' or 'test'
    step: 0,          // the button asked for in 'learn' (index in ACTIONS)
    status: '',       // the line under the buttons
    saveFailed: false,

    /** At start-up: remembers the keys as written, then applies what was learned. */
    init() {
      this.ACTIONS.forEach(action => { this.defaults[action] = KEYS[action].slice(); });
      window.addEventListener('keydown', event => this.onKey(event), true);
      window.addEventListener('keyup', event => this.onKey(event), true);
      // (the panel closed any way at all: no listening goes on behind it)
      if (byId('settingsPanel')) new MutationObserver(() => { if (this.mode && !settingsPanel.isOpen()) this.cancel(); }).observe(byId('settingsPanel'), { attributes: true, attributeFilter: ['hidden'] });
      this.load();
    },
    /** The learned keys of this browser (checked: only lists of texts for the three actions). */
    read() {
      try {
        const data = JSON.parse(localStorage.getItem(this.STORE) || 'null');
        const result = {};
        this.ACTIONS.forEach(action => { if (data && Array.isArray(data[action])) result[action] = data[action].filter(key => typeof key === 'string' && key).slice(0, 4); });
        return result;
      } catch (e) { return this.saveFailed ? this.learned : {}; }   // (storage blocked: what was learned in this window stays)
    },
    /** Reads the learned keys of this browser and puts them in KEYS. */
    load() { this.learned = this.read(); this.apply(); },
    /** Keeps the learned keys in this browser (none: the entry is removed). */
    save() {
      this.saveFailed = false;
      try {
        if (Object.keys(this.learned).some(action => this.learned[action].length)) localStorage.setItem(this.STORE, JSON.stringify(this.learned)); else localStorage.removeItem(this.STORE);
      } catch (e) { this.saveFailed = true; }
    },
    /** KEYS = the written keys plus the learned ones; a learned key leaves the other two actions. */
    apply() {
      this.ACTIONS.forEach(action => { KEYS[action] = this.defaults[action].slice(); });
      this.ACTIONS.forEach(action => (this.learned[action] || []).forEach(key => {
        this.ACTIONS.forEach(other => { if (other !== action) KEYS[other] = KEYS[other].filter(known => known !== key); });
        if (!KEYS[action].includes(key)) KEYS[action].push(key);
      }));
      if (hasPresenterView()) presenterView.refreshKeys();
      if (settingsPanel.isOpen()) this.render();
    },
    /** The key of a press, as kept: its name, or its code when the remote sends no name. */
    nameOf(event) { return event.key && event.key !== 'Unidentified' && event.key !== 'Dead' ? event.key : 'code:' + event.code; },
    /** A key as people read it ("PgDn", "Space", "KeyX"). */
    labelOf(key) { return key === '-' ? '-' : keyLabel(key); },
    /** What a press does: the interface texts of the commands that use it ("Next", "Black screen", "Spotlight"), or []. */
    commandsOf(event) {
      return Object.keys(KEYS).filter(action => isKey(event, action)).map(action => (this.ACTIONS.includes(action) ? ui('clicker.name.' + action) : ui('keys.' + action)));
    },
    /** The name of a button asked for. */
    nameOfAction(action) { return ui('clicker.name.' + action); },

    /** Set up: asks for Next, then Back, then Black screen. */
    start() {
      this.mode = 'learn';
      this.step = 0;
      this.ask();
    },
    /** Asks for the next button of the set-up. */
    ask() {
      this.status = ui('clicker.press', { action: this.nameOfAction(this.ACTIONS[this.step]), number: this.step + 1, count: this.ACTIONS.length });
      this.render();
    },
    /** Skip this button (keeps what it had), or Cancel (stops; what was learned stays). */
    skip() { this.step++; this.step < this.ACTIONS.length ? this.ask() : this.finish(); },
    /** Stops the set-up or the test; what was learned stays. */
    cancel() { this.mode = ''; this.status = ''; this.render(); },
    /** The set-up is done: says so. */
    finish() {
      this.mode = '';
      this.status = ui('clicker.done');
      this.render();
    },
    /** Test: shows which command each press triggers; nothing reaches the talk. */
    toggleTest() {
      this.mode = this.mode === 'test' ? '' : 'test';
      this.status = this.mode === 'test' ? ui('clicker.testing') : '';
      this.render();
    },
    /** Forgets the learned keys: the written keys only. */
    reset() {
      this.learned = {};
      this.mode = '';
      this.save();
      this.apply();
      this.status = ui('clicker.resetDone');
      this.render();
    },
    /** The capture handler: while listening, a press is learned or shown and goes no further. */
    onKey(event) {
      if (!this.mode) return;
      if (['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'Dead'].includes(event.key)) return;   // (these do nothing alone: left to the page)
      if (['Tab', 'Enter', 'Escape'].includes(event.key)) {   // (the keys that work the panel: never learned, never swallowed; Esc also stops the listening, as it closes the panel)
        if (event.key === 'Escape' && event.type === 'keydown') this.cancel();
        return;
      }
      event.preventDefault();
      event.stopImmediatePropagation();
      if (event.type !== 'keydown' || event.repeat) return;
      if (event.ctrlKey || event.altKey || event.metaKey) { this.status = ui('clicker.noModifiers'); this.render(); return; }
      const key = this.nameOf(event), label = this.labelOf(key);
      if (this.mode === 'test') {
        const commands = this.commandsOf(event);
        this.status = commands.length ? ui('clicker.testResult', { key: label, action: commands.join(', ') }) : ui('clicker.testNothing', { key: label });
        this.render();
        return;
      }
      const action = this.ACTIONS[this.step];
      const owner = Object.keys(KEYS).find(other => !this.ACTIONS.includes(other) && isKey(event, other));   // (a key of another command is not taken from it)
      if (owner) { this.status = ui('clicker.taken', { key: label, action: ui('keys.' + owner) }); this.render(); return; }
      this.ACTIONS.forEach(other => { if (other !== action && this.learned[other]) this.learned[other] = this.learned[other].filter(known => known !== key); });
      this.learned[action] = [key];
      this.save();
      this.apply();
      this.step++;
      if (this.step < this.ACTIONS.length) { this.status = ui('clicker.got', { key: label, action: this.nameOfAction(action) }) + ' ' + ui('clicker.press', { action: this.nameOfAction(this.ACTIONS[this.step]), number: this.step + 1, count: this.ACTIONS.length }); this.render(); }
      else { this.status = ui('clicker.got', { key: label, action: this.nameOfAction(action) }) + ' ' + ui('clicker.done'); this.mode = ''; this.render(); }
    },

    /** Wires the buttons of the Settings section (once). */
    setUp() {
      byId('btnClickerSetup').addEventListener('click', () => this.start());
      byId('btnClickerTest').addEventListener('click', () => this.toggleTest());
      byId('btnClickerSkip').addEventListener('click', () => this.skip());
      byId('btnClickerCancel').addEventListener('click', () => this.cancel());
      byId('btnClickerReset').addEventListener('click', () => this.reset());
    },
    /** Draws the Settings section: the keys now, the buttons that fit the mode, the status line. */
    render() {
      const rows = this.ACTIONS.map(action => {
        const own = this.learned[action] || [];
        const keys = own.length ? own : this.defaults[action].slice(0, 3);
        return '<div class="clicker-row' + (this.mode === 'learn' && this.ACTIONS[this.step] === action ? ' is-asked' : '') + '"><span>' + escapeHtml(this.nameOfAction(action)) + '</span><span class="clicker-keys-list">' +
          [...new Set(keys.map(key => this.labelOf(key)))].map(label => '<kbd>' + escapeHtml(label) + '</kbd>').join('') + '</span><small>' + escapeHtml(ui(own.length ? 'clicker.fromSetup' : 'clicker.default')) + '</small></div>';
      }).join('');
      byId('clickerKeys').innerHTML = rows;
      const listening = this.mode !== '';
      byId('btnClickerSetup').disabled = listening;
      byId('btnClickerTest').textContent = ui(this.mode === 'test' ? 'clicker.stopTest' : 'settings.clickerTest');
      byId('btnClickerTest').disabled = this.mode === 'learn';
      byId('btnClickerReset').disabled = listening || !Object.keys(this.learned).some(action => this.learned[action].length);
      byId('clickerLearnButtons').hidden = this.mode !== 'learn';
      const status = byId('clickerStatus');
      status.textContent = this.status + (this.saveFailed ? ' ' + ui('clicker.notSaved') : '');
      status.hidden = !status.textContent;
    },
  };

  /* ---- A slide number typed, then Enter (round 157): digits collect for a moment with a small "Go to 9" hint; Enter goes to that
     slide of the talk being presented (its own numbers in a talk version), Backspace takes a digit away, Esc or a pause cancels. ---- */
  /** The digit a key press types, with or without Shift ('' for none): its key, else the digit row or keypad by its code (an AZERTY
      keyboard types & é " ' ( on the digit row without Shift), unless that sign is a key of the talk (- on a French keyboard). Ctrl, Alt and Meta were sorted out before. */
  function typedDigit(event) {
    if (/^[0-9]$/.test(event.key)) return event.key;
    const code = /^(?:Digit|Numpad)([0-9])$/.exec(event.code || '');
    const isTalkKey = Object.values(KEYS).some(keys => keys.includes(event.key));
    return code && event.key.length === 1 && !isTalkKey ? code[1] : '';   // (a keypad without Num Lock sends End, ArrowDown...: those keep their job)
  }
  const slideNumberEntry = {
    digits: '',
    timer: 0,
    hint: null,
    /** True when the key belonged to the number being typed (a digit, or Enter, Backspace or Esc while one is typed). */
    onKey(event) {
      const digit = typedDigit(event);
      if (digit) {
        event.preventDefault();
        if (this.digits.length < 4) this.digits += digit;
        this.show();
        return true;
      }
      if (!this.digits) return false;
      if (event.key === 'Enter') { event.preventDefault(); this.go(); return true; }
      if (event.key === 'Escape') { event.preventDefault(); this.cancel(); return true; }
      if (event.key === 'Backspace') { event.preventDefault(); this.digits = this.digits.slice(0, -1); if (this.digits) this.show(); else this.cancel(); return true; }
      this.cancel();   // (any other key: the number is dropped and the key does its own job)
      return false;
    },
    /** The slide index for talk number `number` (1 = the first slide of the talk), or -1. */
    indexOf(number) {
      if (!(number >= 1 && number <= talkLength())) return -1;
      return talkRoutes.sequence ? talkRoutes.sequence[number - 1] : number - 1;
    },
    /** Shows the number being typed (and whether the talk has such a slide; typed in the audience window, the presenter window shows it); it is dropped after a pause. */
    show() {
      clearTimeout(this.timer);
      this.timer = setTimeout(() => this.cancel(), CONFIG.controls.numberTypingMs);
      const known = this.indexOf(Number(this.digits)) >= 0, text = ui(known ? 'keys.goToHint' : 'keys.goToNone', { number: this.digits });
      if (sync.isAudience) { presenterHint(text); return; }
      if (!this.hint) {
        this.hint = document.createElement('div');
        this.hint.className = 'slide-number-hint';
        this.hint.setAttribute('role', 'status');
        deck.appendChild(this.hint);
      }
      this.hint.textContent = text;
      this.hint.classList.toggle('is-unknown', !known);
      this.hint.hidden = false;
    },
    /** Goes to the slide of the typed number. */
    go() {
      const index = this.indexOf(Number(this.digits));
      this.cancel();
      if (index >= 0 && index !== state.currentIndex) goToSlide(index);
    },
    /** Drops the number being typed and hides its hint. */
    cancel() {
      clearTimeout(this.timer);
      this.digits = '';
      if (this.hint) this.hint.hidden = true;
    },
  };

  /** While the settings panel is open: Esc closes it, Tab stays inside it, clicker keys close it and act, and other keys
      belong to the panel while it has focus. True when the key was the panel's. */
  function settingsPanelKey(event) {
    if (!settingsPanel.isOpen()) return false;
    if (event.key === 'Escape') {
      event.preventDefault();
      if (event.target.id === 'settingsSearch' && event.target.value) settingsPanel.search('');   // (Esc in the search field empties it first)
      else settingsPanel.close();
      return true;
    }
    if (event.key === 'Tab') {
      trapTab(settingsPanel.element, event);   // (Tab cycles through the panel only)
      return true;
    }
    // Clicker keys (arrows, PageDown/PageUp, F5) and B close the panel and do their job, so a
    // forgotten panel never blocks the talk. Exceptions: while you type in a time field, keys
    // edit the field; Space/Enter on a panel button press that button.
    const isClickerKey = ['PageDown', 'PageUp', 'F5'].includes(event.key);
    const isDeckKey = isKey(event, 'next') || isKey(event, 'back') || isKey(event, 'blank');
    const active = document.activeElement;
    // sliders and the checkbox do not count: a remote's arrow keys must still reach the slides
    const isTyping = active && active.matches('.settings-panel input:not([type=color], [type=range], [type=checkbox]), .settings-panel select');
    const isPressingPanelButton = (event.key === ' ' || event.key === 'Enter') && active && active.matches('.settings-panel :is(button, input, summary)');
    if (!isClickerKey && (!isDeckKey || isTyping || isPressingPanelButton)) return true;
    settingsPanel.close(true);
    return false;
  }

  /** Esc while presenting: leaves the closing grid, ends drawing, then spotlight and zoom, closes the More list or a drawer, goes back from a Q&A preview,
      turns the black screen off, keeps a held audience held (a hint says how to end it), closes the presenter view, or closes a Present from here tab; the first that applies. */
  function escapeKey() {
    if (talkEnd.close()) updatePresenterView();   // Esc first leaves the closing grid (back to the last slide)
    else if (ink.stop()) { /* Esc first ends drawing (the lines stay) */ }
    else if (pointerTools.isPinned()) pointerTools.turnOff();   // Esc first ends spotlight and zoom (a follow spotlight does not hold it up)
    else if (closePresenterMore()) { /* Esc first closes the More list or an open drawer (?, G, C, T) of the presenter view */ }
    else if (presenter.panel && qaPreview.returnTo) qaPreview.goBack();   // after Show to audience: back to where the talk was (Esc again leaves the presenter view)
    else if (presenter.panel && isBlank()) { setBlank(false); updatePresenterView(); }   // (the view never closes onto two black screens)
    else if (presenter.panel && escapeKeepsHold()) { /* (closing would release the hold: the audience would see the private slide) */ }
    else if (presenter.panel) closePresenterView();
    else if (deck.hasAttribute('data-preview-copy') && window.opener && !document.fullscreenElement) window.close();   // the tab "Present from here" opened: Esc goes back to the editor
  }

  /** The keys of the tools while presenting: spotlight, pen, zoom, drawers, captions, video, motion, first, last, full screen. */
  function toolKey(event) {
    if (isKey(event, 'spotlight')) pointerTools.toggleSpotlight();
    else if (isKey(event, 'pen')) ink.toggle('pen');
    else if (isKey(event, 'highlighter')) ink.toggle('highlighter');
    else if (isKey(event, 'wipeInk')) ink.wipe();
    else if (event.shiftKey && event.key === 'C' && presenter.panel) chapterDrawer.toggle();   // (Shift+C: the chapters on every slide, also where C is captions)
    else if (isKey(event, 'mediaCaptions') && mediaCaptions.available()) { if (!event.repeat) mediaCaptions.toggle(); }   // (before Chapters: the same key; captions first on a slide that has them)
    else if (isKey(event, 'chapters') && presenter.panel) chapterDrawer.toggle();
    else if (isKey(event, 'mediaPlay') && mediaKey.available()) { if (!event.repeat) mediaKey.toggle(); }   // (before the key list: the same key; the video first on a slide that has one)
    else if (isKey(event, 'keyList')) { if (presenter.panel) keysDrawer.toggle(); else viewerKeys.toggle(); }   // (the presenter view's drawer, else the viewer's list)
    else if (isKey(event, 'slideGrid') && presenter.panel) slidesDrawer.toggle();
    else if (isKey(event, 'texts') && presenter.panel) textsDrawer.toggle();
    else if (isKey(event, 'zoom')) { if (!pointerTools.zoom) ink.stop(); pointerTools.toggleZoom(); }   // (zoomed, lines would not stay on what they mark: drawing stops)
    else if (isKey(event, 'bigger')) pointerTools.resize(1);
    else if (isKey(event, 'smaller')) pointerTools.resize(-1);
    else if (isKey(event, 'motion') && motion.osPrefersReduced) toggleForcedMotion();
    else if (isKey(event, 'first')) goToSlide(firstSlideOfTalk());   // (a skipped slide passed over)
    else if (isKey(event, 'last')) goToSlide(lastSlideOfTalk());   // the last slide of the talk, not a backup
    else if (isKey(event, 'fullscreen')) toggleFullscreen();
  }

  /** Every key press of the page: who takes it first, then the talk's own keys. */
  function handleKeyDown(event) {
    if (projectorCheck.isOpen()) { projectorCheck.onKey(event); return; }   // Settings › Projector check: its keys only (section 13)
    if (techCheckKey(event)) return;   // the Tech check (round 27B): Esc closes it, the other keys do nothing behind it
    if (editorIsOpen()) { editor.onKeyDown(event); return; }   // the editor has keys of its own
    if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === 'p' && !deck.classList.contains('is-reading-view')) { event.preventDefault(); printSlides(false); return; }   // Ctrl+P while presenting: the slides, one a page (not the browser's cut-off screen)
    if (narratedPlay.onKey(event)) return;   // the Start screen of a narrated copy, and Space / Esc / C while it plays (round 24B)
    if (audienceIsHeld() && !isKey(event, 'fullscreen') && !isKey(event, 'startShow')) return;   // (the hold screen: this window takes no keys but full screen, round 23A)
    if (sync.kind.key && sync.kind.key(event)) return;   // (a window kind's own keys: the teleprompter's pause, size and mirror, the reading view's, the operator's Space, Enter and A, the overlay's B, G and A; none moves a slide)
    if (sync.kind.follows && !isKey(event, 'fullscreen') && !isKey(event, 'startShow')) return;   // (an extra window only follows the presenter: no keys but full screen, round 28A)
    if (hasPresenterView()) showLastKey(event);   // (the presenter view shows the last key)
    // Typing in the Texts drawer: keys belong to the text field. Esc leaves the field; a remote's
    // PageDown / PageUp leave it and still change the slide, so the talk never gets stuck.
    // Space or Enter on a focused button in a drawer presses that button, never Next
    const active = document.activeElement;
    if ((event.key === ' ' || event.key === 'Enter') && active && active.matches('.presenter-drawer button, .presenter-phone-nav button, .presenter-checks button, .review-bar button, .review-pin')) return;
    // (the keyboard is back on a button of the bar or the presenter view after Settings: Space or Enter presses it)
    if ((event.key === ' ' || event.key === 'Enter') && active && active.matches('.controls button:focus-visible, .presenter-tools button:focus-visible, .presenter-log button:focus-visible')) return;
    if (textEditor.isTyping()) {
      if (event.key === 'Escape') { event.preventDefault(); textEditor.leaveField(); return; }
      if (!['PageDown', 'PageUp'].includes(event.key)) return;
      textEditor.leaveField();
    }
    if (presenterFieldKey(event)) return;   // the hold message and the log's file type keep their keys (round 23A)
    if (settingsPanelKey(event)) return;
    if (presenterSearchKey(event)) return;   // presenter view: the private search and preview (Ctrl+F or /)
    if (presenterMoreKey(event)) return;     // presenter view: arrows inside the More list move between its items, not the slides
    if (event.ctrlKey && !event.altKey && !event.metaKey && event.code === 'KeyL') { event.preventDefault(); pointerTools.toggleLaser(); return; }   // Ctrl+L: the laser dot stays on (round 172)
    if (event.ctrlKey || event.altKey || event.metaKey) return;
    if (!letterKeys.isOn() && isLetterKey(event, Object.values(clicker.learned).flat())) return;   // (Settings › Letter keys off)
    if (slideNumberEntry.onKey(event)) return;   // 9 then Enter: slide 9 (before Next, which Enter also is, and Esc)
    if (audienceNotebook.onKey(event)) return;   // N: a private note, R: a bookmark (a view-only copy, round 34A)
    if (isKey(event, 'startShow')) {
      event.preventDefault();
      if (!document.fullscreenElement) toggleFullscreen();
      return;
    }
    if (isKey(event, 'blank') || isKey(event, 'white')) {   // (B on a white screen makes it black, W on a black one white)
      event.preventDefault();
      const white = isKey(event, 'white');
      setBlank(!isBlank() || isWhite() !== white, white);
      updatePresenterView();
      return;
    }
    if (event.shiftKey && event.key === 'H' && hasPresenterView()) {   // Shift+H: the hold screen of the audience window (round 23A; H alone is the highlighter; a copy without the presenter view keeps Shift+H for it)
      event.preventDefault();
      if (!event.repeat && !sync.isAudience) holdAudience();   // (in the audience window the key does nothing: not the highlighter either)
      return;
    }
    if (isKey(event, 'presenter') && !sync.isAudience) {
      event.preventDefault();
      openPresenterView();
      return;
    }
    if (isKey(event, 'editor') && !sync.isAudience && !event.repeat) {
      event.preventDefault();
      if (hasEditor()) editor.open();
      return;
    }
    if (isKey(event, 'settings') && !sync.isAudience) {
      event.preventDefault();
      settingsPanel.open();
      return;
    }
    const isNext = isKey(event, 'next');
    const isBack = isKey(event, 'back');
    if ((isNext || isBack) && isBlank()) {    // the first press after a black screen only shows the slide again
      event.preventDefault();
      setBlank(false);
      return;
    }
    if ((isNext || isBack) && event.repeat) {  // a held button never skips slides
      event.preventDefault();
      return;
    }
    if (isNext) { event.preventDefault(); goNext(); }
    else if (isBack) { event.preventDefault(); goBack(); }
    else if (isKey(event, 'exitPresenter')) escapeKey();
    else toolKey(event);
  }

  /* ---- Touch: a finger on the slide (a phone or tablet) ----
     One finger: a swipe changes slides (the slide follows the finger a little, then snaps back); a tap on the left or right third
     goes back or on, a tap in the middle shows or hides the controls. Two fingers pinch the slide bigger; then one finger moves it
     and a double tap fits it again. */
  const touchView = {
    zoom: 1, x: 0, y: 0,   // the pinched slide: its size (1 = fitted) and how far it sits from the middle, in px
    gesture: null,         // what the fingers do now: { kind: 'tap' | 'swipe' | 'pan' | 'pinch', ... }
    lastTap: 0,
    maxZoom: 4,
    own: 'input, select, textarea, video[controls], audio[controls], canvas, iframe, [contenteditable="true"], .ba-divider, .narrated-transcript, [aria-modal="true"], .review-panel',   // (things a finger drags or scrolls: they keep it)
    press: 'a, button, summary, label, [role="button"], [data-goto], [data-href]',   // (things a tap presses: a swipe may start on them, a tap is theirs)

    /** True while a window, the editor or the pen has the finger; an extra window only follows the presenter. */
    busy() { return sync.kind.follows || settingsPanel.isOpen() || editorIsOpen() || ink.mode; },
    /** True when a touch is on the audience slide (not on the presenter view's own). */
    onSlide(target) { return stage.parentElement === deck && (target === deck || stage.contains(target)); },   // (the presenter view's own slide is not it)

    /** A finger touches: works out whether it may become a swipe, a tap, a move or a pinch. */
    start(event) {
      const touches = event.touches;
      if (event.target.closest('.controls, .slide-jump')) { showControlsBriefly(); this.gesture = null; return; }   // (a finger on the controls scrubs the chapter bar: no swipe)
      if (slideJump.isOpen()) { slideJump.close(); this.gesture = null; return; }   // (a touch outside the slide list closes it and does nothing else)
      if (this.busy()) { this.gesture = null; return; }
      const onSlide = this.onSlide(event.target);
      if (touches.length === 2 && onSlide) this.beginPinch(touches);
      else if (touches.length === 1 && !event.target.closest(this.own)) {
        this.gesture = { kind: 'tap', onSlide, press: !!event.target.closest(this.press), x: touches[0].clientX, y: touches[0].clientY, lastX: touches[0].clientX, lastY: touches[0].clientY, at: event.timeStamp };
        if (onSlide) this.hintTurn();
      }
      else this.gesture = null;
    },
    /** A finger moves: the slide follows a swipe, moves when pinched bigger, or grows with a pinch. */
    move(event) {
      const g = this.gesture, touches = event.touches;
      if (!g) return;
      if (g.kind === 'pinch') { if (touches.length === 2) this.pinch(touches); return; }
      if (touches.length !== 1) return;
      const dx = touches[0].clientX - g.x, dy = touches[0].clientY - g.y;
      if (g.kind === 'tap' && Math.hypot(dx, dy) > 10) g.kind = this.zoom > 1 ? 'pan' : Math.abs(dx) > Math.abs(dy) ? 'swipe' : 'other';   // (a finger that moved is no tap)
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
      const point = event.changedTouches[0], dx = point.clientX - g.x, dy = point.clientY - g.y;
      if (g.kind === 'pinch') { if (this.zoom < 1.08) this.fit(); }
      else if (g.kind === 'swipe') {
        this.glide(() => this.paint(0, 0, 1));
        if (event.type === 'touchend' && Math.abs(dx) > CONFIG.swipe.minDistancePx && Math.abs(dx) > Math.abs(dy) * CONFIG.swipe.horizontalRatio) { if (dx < 0) goNext(); else goBack(); }
      }
      else if (g.kind === 'tap' && !g.press && event.type === 'touchend' && g.onSlide && event.timeStamp - g.at < 400 && !reviewMode.isOpen() && this.tapped(g.x, g.y, event.timeStamp)) event.preventDefault();   // (the slide changed: the browser's click must not land on the new one)
    },
    /** A tap: zoomed in, a second tap soon after fits the slide again; else the sides go back and on, the middle shows or hides the controls.
        True when it went to another slide or step. */
    tapped(x, y, time) {
      if (this.zoom > 1) {
        if (time - this.lastTap < 320) this.fit();
        this.lastTap = time;
      }
      else if (isBlank()) setBlank(false);
      else if (y > innerHeight - CONFIG.controls.wakeZonePx && deck.classList.contains('is-idle')) showControlsBriefly();   // (the bar's own place: it comes back)
      else if (x < innerWidth / 3) { goBack(); return true; }
      else if (x > innerWidth * 2 / 3) { goNext(); return true; }
      else toggleControls();
      return false;
    },

    /** Two fingers: the slide grows and shrinks with them, and the point between them stays between them. */
    beginPinch(touches) {
      const [a, b] = touches;
      this.gesture = { kind: 'pinch', onSlide: true, size: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), zoom: this.zoom, x: this.x, y: this.y, centre: [(a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2] };
      this.paint(this.x, this.y, this.zoom);   // (a swipe's shift ends)
      if (!this.hinted && this.zoom === 1) { this.hinted = true; showToast(ui('touch.zoomHint'), 'search'); }
    },
    /** Two fingers: the slide grows or shrinks around the point between them. */
    pinch(touches) {
      const g = this.gesture, [a, b] = touches;
      const zoom = clamp(g.zoom * Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) / g.size, 1, this.maxZoom);
      const middle = [(a.clientX + b.clientX) / 2 - innerWidth / 2, (a.clientY + b.clientY) / 2 - innerHeight / 2];
      const start = [(g.centre[0] - innerWidth / 2 - g.x) / g.zoom, (g.centre[1] - innerHeight / 2 - g.y) / g.zoom];   // (the slide point that was between the fingers)
      this.place(zoom, middle[0] - zoom * start[0], middle[1] - zoom * start[1]);
    },
    /** Sets the zoom and the place; the slide never leaves the screen (a slide smaller than the screen stays in the middle). */
    place(zoom, x, y) {
      const fitted = Number(stage.style.getPropertyValue('--stage-scale')) || 1;
      const room = (size, view) => Math.max(0, (size * fitted * zoom - view) / 2);
      this.zoom = zoom;
      this.x = zoom > 1 ? clamp(x, -room(CONFIG.stage.width, innerWidth), room(CONFIG.stage.width, innerWidth)) : 0;
      this.y = zoom > 1 ? clamp(y, -room(CONFIG.stage.height, innerHeight), room(CONFIG.stage.height, innerHeight)) : 0;
      this.paint(this.x, this.y, zoom);
    },
    /** Writes the place and size into the stage's own transform (css .stage), so the slide zooms around the middle of the screen. */
    paint(x, y, zoom) {
      stage.style.setProperty('--touch-x', x ? x + 'px' : '');
      stage.style.setProperty('--touch-y', y ? y + 'px' : '');
      stage.style.setProperty('--touch-zoom', zoom > 1 ? zoom : '');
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
    /** The first touch on a slide held upright on a phone: a tip, once, that a slide lying down is bigger. */
    hintTurn(tries = 0) {
      if (innerWidth > 600 || innerHeight < innerWidth || storage.read(CONFIG.storageKeys.touchHint) === 'yes') return;
      const covered = Array.from(document.querySelectorAll('[role="dialog"], [aria-modal="true"], dialog[open], .settings-panel:not([hidden])')).some(open => open.getClientRects().length);
      if (covered) {   // (a dialog or panel is open: the tip waits, so it never covers its buttons)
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
