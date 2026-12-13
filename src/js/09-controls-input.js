//@ Section 9: keyboard and presenter remotes (KEYS, handleKeyDown), clicker set-up; key gating by window kind. Touch is in 09-controls-touch.js.
//@ uses: CONFIG, IS_MAC, byId, deck, state, storage, escapeHtml, hasEditor, hasPresenterView, editorIsOpen, presenterHint, trapTab, ui, motion, sync, mediaKey, mediaCaptions, goToSlide, goNext, goBack, talkEnd, isBlank, isWhite, setBlank, pointerTools, ink, toggleFullscreen, toggleForcedMotion, presenter, talkRoutes, talkLength, firstSlideOfTalk, lastSlideOfTalk, printSlides, updatePresenterView, openPresenterView, closePresenterView, closePresenterMore, presenterMoreKey, presenterSearchKey, holdAudience, audienceIsHeld, escapeKeepsHold, presenterFieldKey, techCheckKey, refreshPresenterKeys, togglePresenterDrawer, showLastKey, qaPreview, settingsPanel, projectorCheck, textEditor, narratedPlay, audienceNotebook, editor, viewerKeys, init, liveCaptions, rehearsals, markInterface (from 01-config, 02-state, 03-helpers, 03c-interface, 04-texts, 05-sync, 07-components-media, 08-navigation, 08-talk-end, 09-controls-bar, 10-timer, 10-talk-routes, 10-stills-print, 10-presenter-bridges, 10b-presenter-more, 11-presenter-drawers, 11b-private-preview, 13-settings-panel, 13-projector-check, 14-texts, 16-booth-captions, 16c-notebook, 17-editor-core-editor, 21b-viewer-keys, 23-startup)
//@ where: shared
  /* ---- Keyboard and presenter remotes ----
     Remotes (e.g. Logitech Spotlight) send arrows or PageDown/PageUp. */
  const KEYS = {
    next: ['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter'],
    back: ['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'],
    startShow: ['F5'],                  // F5 / Shift+F5 like PowerPoint: full screen
    blank: ['.', 'b', 'B'],
    white: ['w', 'W'],                   // white screen; again: the slide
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
    camera: ['v', 'V'],                  // your camera in a bubble on the slides; again: off (V for video: C is the chapter list and captions)
    chapters: ['c', 'C'],                // presenter view: keep the chapter list open
    mediaCaptions: ['c', 'C'],           // captions of a video or sound on or off (on a slide that has them; there C does not open the chapter list)
    chaptersShift: ['Shift+C'],          // presenter view: the chapter list also with Shift+C (the way to it on a slide whose C is captions; checked by hand, not by isKey)
    describe: ['Alt+D'],                 // a screen reader says the words of the slide on screen (checked by hand in keyTakenFirst: Alt keys are otherwise left to the browser)
    hold: ['Shift+H'],                   // the audience window shows a hold screen; again: the current slide (checked by hand: H alone is the highlighter)
    mediaPlay: ['k', 'K'],               // pauses or plays the video of the slide on screen (on a slide that has one; there K does not open the key list: use ?)
    goTo: ['Ctrl+K'],                    // a viewer's Go to… box: slides and settings in one search (section 21c; checked by hand in goToBox.onGlobalKey, not by isKey)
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
    captionSmaller: ['['],               // the live captions one size smaller (while they show; also the A- button on the caption box)
    captionBigger: [']'],                // the live captions one size bigger (while they show; also the A+ button)
    goToNumber: ['0–9', 'Enter'],         // type a slide number, then Enter: that slide (PowerPoint's habit; checked by hand in slideNumberEntry, not by isKey)
  };
  const KEY_NAMES = { ArrowRight: '→', ArrowLeft: '←', ArrowDown: '↓', ArrowUp: '↑', Backspace: '⌫', '-': '−' };
  const KEY_WORDS = { ' ': 'key.space', Escape: 'key.esc', Shift: 'key.shift', Control: 'key.ctrl', PageDown: 'key.pageDown', PageUp: 'key.pageUp', Enter: 'key.enter', Home: 'key.home', End: 'key.end', Tab: 'key.tab', Delete: 'key.delete' };
  /** The name of a key on a keycap: an arrow or sign, a word (Space, Enter, Home, Shift), or the key itself; "Shift+H" part by part. */
  function keyLabel(key) {
    if (KEY_NAMES[key]) return KEY_NAMES[key];
    if (KEY_WORDS[key]) return ui(KEY_WORDS[key]);
    if (/^Ctrl\+./.test(key)) return IS_MAC ? '\u2318' + key.slice(5) : key;   // (a Mac's Cmd key)
    if (/^(Shift|Control)\+./.test(key)) return key.split('+').map(keyLabel).join('+');
    if (key.startsWith('code:')) return key.slice(5);
    return key.length === 1 ? key.toUpperCase() : key;
  }
  /** One row of a key list (the presenter's Keys drawer, the viewer's list): what the action does, its keys as keycaps. */
  function keyRowHtml(action) {
    // "l" and "L" show as one key; letters in capitals
    const keys = [...new Set(KEYS[action].map(keyLabel))];
    return '<div data-action="' + action + '"><span>' + escapeHtml(ui('keys.' + action)) + '</span><span class="keys-list">' + keys.map(key => '<kbd>' + escapeHtml(key) + '</kbd>').join('') + '</span></div>';
  }
  /** True when a key press is one of the keys of `action` in KEYS. */
  const isKey = (event, action) => KEYS[action].includes(event.key) || (!!event.code && KEYS[action].includes('code:' + event.code));   // ('code:KeyX': a button that sends no readable key, kept by its code)

  /* ---- Letter keys (Settings, WCAG 2.1.4): off, a key of one character without Ctrl, Alt or Meta does nothing
     (speech input types letters). Arrows, Page Up/Down, Space, Enter, Esc, Home, End and a clicker's learned keys still work. */
  const letterKeys = {
    /** True unless Letter keys is switched off in Settings. */
    isOn() { return storage.read(CONFIG.storageKeys.letterKeys) !== false; },
    /** Switches the letter keys on or off in this browser. */
    set(on) { storage.write(CONFIG.storageKeys.letterKeys, on ? null : false); },
  };
  /** True for a key that Letter keys off ignores: one character (not Space) without Ctrl, Alt or Meta, not among `learned` (a clicker's keys). */
  function isLetterKey(event, learned) {
    return event.key.length === 1 && event.key !== ' ' && !event.ctrlKey && !event.altKey && !event.metaKey
      && !learned.includes(event.key) && !learned.includes('code:' + event.code);
  }

  /* ---- Clicker set-up (Settings › Set up a clicker) ----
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
      refreshPresenterKeys();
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

  /* ---- A slide number typed, then Enter: digits collect for a moment with a small "Go to 9" hint; Enter goes to that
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
    droppedAt: 0,   // (when the typed number timed out: a late Enter is swallowed)
    hint: null,
    /** True when the key belonged to the number being typed (a digit, or Enter, Backspace or Esc while one is typed). */
    onKey(event) {
      const digit = typedDigit(event);
      if (digit) {
        event.preventDefault();
        if (!this.digits && adjustableValues.typeInto(digit)) return true;   // (the pointer on a poll row or another adjustable number: the digit is its value)
        if (this.digits.length < 4) this.digits += digit;
        this.show();
        return true;
      }
      if (!this.digits && event.key === 'Enter' && Date.now() - this.droppedAt < 1500) { event.preventDefault(); return true; }   // (an Enter that comes just after the number timed out is the end of that number, not Next)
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
      this.timer = setTimeout(() => { this.droppedAt = Date.now(); this.cancel(); }, CONFIG.controls.numberTypingMs);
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
      if (byId('settingsSearch').value) { settingsPanel.search(''); if (event.target.id === 'settingsSearch' || !isTouchScreen()) byId('settingsSearch').focus({ preventScroll: true }); }   // (Esc with words in the search, whichever part has the keyboard, empties it first; the next Esc closes)
      else if (!settingsPanel.foldFind(true)) settingsPanel.close();   // (a very low window: the first Esc folds the empty search away)
      return true;
    }
    if (event.key === 'Tab') {
      trapTab(settingsPanel.element, event);   // (Tab cycles through the panel only)
      return true;
    }
    if (event.key === '/' && !event.ctrlKey && !event.metaKey && !event.altKey && !document.activeElement.matches('input:not([type=checkbox], [type=range], [type=color]), select, textarea')) {   // ("/" goes to Find a setting, as in the presenter view's slide search; the empty field offers the places most talks start at)
      event.preventDefault();
      byId('settingsSearch').focus();
      settingsPanel.renderShortcuts();
      return true;
    }
    // Clicker keys (arrows, PageDown/PageUp, F5) and B close the panel and do their job, so a
    // forgotten panel never blocks the talk. Exceptions: while you type in a time field, keys
    // edit the field; Space/Enter on a panel button press that button.
    const isClickerKey = ['PageDown', 'PageUp', 'F5'].includes(event.key);
    const isDeckKey = isKey(event, 'next') || isKey(event, 'back') || isKey(event, 'blank');
    const active = document.activeElement;
    // sliders and the checkbox do not count: a remote's arrow keys must still reach the slides
    const isTyping = active && active.matches('.settings-panel input:not([type=color], [type=range], [type=checkbox]), .settings-panel select') && !(active.id === 'settingsSearch' && !active.value && event.key.startsWith('Arrow'));   // (the empty search field, where the panel opens: an arrow still goes to the slides)
    const isPressingPanelButton = (event.key === ' ' || event.key === 'Enter') && active && active.matches('.settings-panel :is(button, input, summary)');
    const isMovingInNav = event.key.startsWith('Arrow') && active && !!active.closest('#settingsNav');   // (the page list: the arrows move between its pages)
    if (!isClickerKey && (!isDeckKey || isTyping || isPressingPanelButton || isMovingInNav)) return true;
    settingsPanel.close(true);
    return false;
  }

  /** True when this Esc closes the presenter view: at once while nothing runs; while the clock or a rehearsal runs, only a second Esc within `windowMs` of the first (at `armedAt`, 0: none). */
  function escapeCloses(running, armedAt, now, windowMs) { return !running || (armedAt > 0 && now - armedAt >= 0 && now - armedAt <= windowMs); }

  /** Talk-safe Esc (round 242): while the clock or a rehearsal runs, the first Esc shows a chip "Press Esc again to leave" over the slide; a second Esc within 2 s closes. */
  const escapeGuard = {
    armedAt: 0,
    timer: 0,
    /** True while the talk's clock runs or a rehearsal is recorded. */
    running() { return (presenterTimer.initialized && !presenterTimer.paused && !presenterTimer.waitingForFirstAdvance) || rehearsals.rehearsing; },
    /** True when this Esc may close the view; otherwise arms the guard and shows the chip (a held key's repeats neither close nor arm again). */
    passes(repeat) {
      const now = performance.now();
      if (repeat) return false;   // (round 242: holding Esc never closes the view)
      if (escapeCloses(this.running(), this.armedAt, now, CONFIG.presenter.escAgainMs)) { this.disarm(); return true; }
      this.armedAt = now;
      this.showChip();
      clearTimeout(this.timer);
      this.timer = setTimeout(() => this.disarm(), CONFIG.presenter.escAgainMs);
      return false;
    },
    /** Forgets the first Esc and takes the chip away. */
    disarm() {
      this.armedAt = 0;
      clearTimeout(this.timer);
      const chip = presenter.panel && presenter.panel.querySelector('.presenter-esc-chip');
      if (chip) chip.hidden = true;
    },
    /** The chip over the slide area of the presenter view (made the first time). */
    showChip() {
      const main = presenter.panel && presenter.panel.querySelector('.presenter-main');
      if (!main) return;
      let chip = main.querySelector('.presenter-esc-chip');
      if (!chip) {
        chip = document.createElement('div');
        chip.className = 'presenter-esc-chip';
        chip.setAttribute('aria-hidden', 'true');   // (the words are said once through the live region: a status made with its words in it is not read)
        markInterface(chip);   // (English over slides in their own language)
        main.appendChild(chip);
      }
      chip.textContent = ui('presenter.escAgain');
      chip.hidden = false;
      announce(ui('presenter.escAgain'), true);
    },
  };
  document.addEventListener('keydown', event => { if (escapeGuard.armedAt && event.key !== 'Escape') escapeGuard.disarm(); }, true);   // (another key between the two: the next Esc asks again)

  /** Esc in the presenter view: it closes at once, or (the clock or a rehearsal runs) at a second Esc; after a running timer, a message offers Undo (the view opens again, the clock never stopped). */
  function closePresenterAfterEsc(repeat) {
    if (!escapeGuard.passes(repeat)) return;
    const timed = presenterTimer.initialized && !presenterTimer.paused && !presenterTimer.waitingForFirstAdvance;
    closePresenterView();
    if (timed) showToast(ui('presenter.closedUndo'), null, { label: ui('editor.undo'), run: () => openPresenterView() });
  }

  /** Esc while presenting: leaves the closing grid, ends drawing, then spotlight and zoom, closes the More list or a drawer, goes back from a Q&A preview,
      keeps a black screen and a held audience as they are (a hint says how to end them), closes the presenter view (while the talk runs: at a second Esc), or closes a Present from here tab; the first that applies. */
  function escapeKey(repeat) {
    if (talkEnd.close()) updatePresenterView();   // Esc first leaves the closing grid (back to the last slide)
    else if (ink.stop()) { /* Esc first ends drawing (the lines stay) */ }
    else if (pointerTools.isPinned()) pointerTools.turnOff();   // Esc first ends spotlight and zoom (a follow spotlight does not hold it up)
    else if (closePresenterMore()) { /* Esc first closes the More list or an open drawer (?, G, C, T) of the presenter view */ }
    else if (presenter.panel && qaPreview.returnTo) qaPreview.goBack();   // after Show to audience: back to where the talk was (Esc again leaves the presenter view)
    else if (presenter.panel && isBlank()) { if (!blankHinted) showToast(ui('blank.escHint')); blankHinted = true; }   // (once for each black screen, not at every Esc; like hold: the black screen stays on purpose, the view never closes onto two black screens; B shows the slide)
    else if (!presenter.panel && !sync.isAudience && isBlank()) setBlank(false);   // (a viewer's window: the first Esc shows the slide again; the audience's window keeps the black screen the presenter chose, B ends it)
    else if (presenter.panel && escapeKeepsHold()) { /* (closing would release the hold: the audience would see the private slide) */ }
    else if (presenter.panel) { closePresenterAfterEsc(repeat); return; }
    else if (deck.hasAttribute('data-preview-copy') && window.opener && !document.fullscreenElement) window.close();   // the tab "Present from here" opened: Esc goes back to the editor
    if (escapeGuard.armedAt) escapeGuard.disarm();   // (this Esc did something else: the next one asks again)
  }

  /** The keys of the tools while presenting: spotlight, pen, zoom, drawers, captions, video, motion, first, last, full screen. */
  function toolKey(event) {
    if (isKey(event, 'spotlight')) pointerTools.toggleSpotlight();
    else if (isKey(event, 'pen')) ink.toggle('pen');
    else if (isKey(event, 'highlighter')) ink.toggle('highlighter');
    else if (isKey(event, 'wipeInk')) ink.wipe();
    else if (isKey(event, 'camera') && !sync.kind.follows) { if (!event.repeat) liveCamera.toggle(); }
    else if (event.shiftKey && event.key === 'C' && presenter.panel) togglePresenterDrawer('chapters');   // (Shift+C: the chapters on every slide, also where C is captions)
    else if (isKey(event, 'mediaCaptions') && mediaCaptions.available()) { if (!event.repeat) mediaCaptions.toggle(); }   // (before Chapters: the same key; captions first on a slide that has them)
    else if (isKey(event, 'chapters') && presenter.panel) togglePresenterDrawer('chapters');
    else if (isKey(event, 'mediaPlay') && mediaKey.available()) { if (!event.repeat) mediaKey.toggle(); }   // (before the key list: the same key; the video first on a slide that has one)
    else if (isKey(event, 'keyList')) { if (!togglePresenterDrawer('keys')) viewerKeys.toggle(true); }   // (the presenter view's drawer, else the viewer's list)
    else if (isKey(event, 'slideGrid') && presenter.panel) togglePresenterDrawer('slides');
    else if (isKey(event, 'texts') && presenter.panel) togglePresenterDrawer('texts');
    else if (isKey(event, 'zoom')) { if (!pointerTools.zoom) ink.stop(); pointerTools.toggleZoom(); }   // (zoomed, lines would not stay on what they mark: drawing stops)
    else if (isKey(event, 'captionBigger') && liveCaptions.showing() && !sync.kind.follows) liveCaptions.stepSize(1);
    else if (isKey(event, 'captionSmaller') && liveCaptions.showing() && !sync.kind.follows) liveCaptions.stepSize(-1);
    else if (isKey(event, 'bigger')) pointerTools.resize(1);
    else if (isKey(event, 'smaller')) pointerTools.resize(-1);
    else if (isKey(event, 'motion') && motion.osPrefersReduced) toggleForcedMotion();
    else if (isKey(event, 'first')) goToSlide(firstSlideOfTalk());   // (a skipped slide passed over)
    else if (isKey(event, 'last')) goToSlide(lastSlideOfTalk());   // the last slide of the talk, not a backup
    else if (isKey(event, 'fullscreen')) toggleFullscreen();
  }

  /** Who takes a key before the talk: the open checks, the editor, Ctrl+P, a narrated copy, the hold screen, a window kind,
      a focused button or field, a drawer, the settings panel, Ctrl+L. True when the key is taken (or must be ignored). */
  function keyTakenFirst(event) {
    if (projectorCheck.isOpen()) { projectorCheck.onKey(event); return true; }   // Settings › Projector check: its keys only (section 13)
    if (techCheckKey(event)) return true;   // the Tech check: Esc closes it, the other keys do nothing behind it
    if (editorIsOpen()) { editor.onKeyDown(event); return true; }   // the editor has keys of its own
    if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === 'p' && !deck.classList.contains('is-reading-view')) { event.preventDefault(); printSlides(false); return true; }   // Ctrl+P while presenting: the slides, one a page (not the browser's cut-off screen)
    if (narratedPlay.onKey(event)) return true;   // the Start screen of a narrated copy, and Space / Esc / C while it plays
    if (audienceIsHeld() && !isKey(event, 'fullscreen') && !isKey(event, 'startShow')) return true;   // (the hold screen: this window takes no keys but full screen)
    if (sync.kind.key && sync.kind.key(event)) return true;   // (a window kind's own keys: the teleprompter's pause, size and mirror, the reading view's, the operator's Space, Enter and A, the overlay's B, G and A; none moves a slide)
    if (sync.kind.follows && !isKey(event, 'fullscreen') && !isKey(event, 'startShow')) return true;   // (an extra window only follows the presenter: no keys but full screen)
    if (hasPresenterView()) showLastKey(event);   // (the presenter view shows the last key)
    if (talkEnd.onKey(event)) return true;   // the closing grid: the arrows move between its slides, Enter opens one (08-talk-end)
    // Typing in the Texts drawer: keys belong to the text field. Esc leaves the field; a remote's
    // PageDown / PageUp leave it and still change the slide, so the talk never gets stuck.
    // Space or Enter on a focused button in a drawer presses that button, never Next
    const active = document.activeElement;
    if ((event.key === ' ' || event.key === 'Enter') && active && active.matches('.presenter-drawer button, .presenter-phone-nav button, .presenter-checks button, .review-bar button, .review-pin, .phone-menu button, .phone-text button, .phone-strip button')) return true;   // (a phone: the ⋯ menu or a quiz answer takes its own key press)
    // (the keyboard is on a control of the bar or the presenter view, by Tab or back after Settings: Space or Enter is that control's, also a switch, a fold, a list or a tile;
    //  a button only clicked with the mouse has no visible focus, and Space goes on to the next slide, as a presenter expects)
    if ((event.key === ' ' || event.key === 'Enter') && active && active.matches(':is(.controls, .presenter-side, .presenter-notes-pane) :is(button, summary, select, input:is([type="checkbox"], [type="radio"]), a[href], [role="button"], [role="tab"], [role="switch"]):focus-visible')) return true;
    if (textEditor.isTyping()) {
      if (event.key === 'Escape') { event.preventDefault(); textEditor.leaveField(); closePresenterMore(); return true; }   // (one Esc leaves the field and closes its drawer)
      if (!['PageDown', 'PageUp'].includes(event.key)) return true;
      textEditor.leaveField();
    }
    if (presenterFieldKey(event)) return true;   // the hold message and the log's file type keep their keys
    if (settingsPanelKey(event)) return true;
    if (presenterSearchKey(event)) return true;   // presenter view: the private search and preview (Ctrl+F or /)
    if (presenterMoreKey(event)) return true;     // presenter view: arrows inside the More list move between its items, not the slides
    if (event.ctrlKey && !event.altKey && !event.metaKey && event.code === 'KeyL') { event.preventDefault(); pointerTools.toggleLaser(); return true; }   // Ctrl+L: the laser dot stays on
    if (event.altKey && !event.ctrlKey && !event.metaKey && event.code === 'KeyD' && !sync.isAudience) { event.preventDefault(); if (!event.repeat) readAloud.describeSlide(); return true; }   // Alt+D: the slide's words through the live region
    if (event.ctrlKey || event.altKey || event.metaKey) return true;
    return false;
  }

  /** The command keys: start the show, black or white screen, hold (Shift+H), presenter view, editor, settings. True when one ran. */
  function commandKey(event) {
    if (isKey(event, 'startShow')) {
      event.preventDefault();
      if (!document.fullscreenElement) toggleFullscreen();
      return true;
    }
    if (isKey(event, 'blank') || isKey(event, 'white')) {   // (B on a white screen makes it black, W on a black one white)
      event.preventDefault();
      const white = isKey(event, 'white');
      setBlank(!isBlank() || isWhite() !== white, white);
      updatePresenterView();
      return true;
    }
    if (event.shiftKey && event.key === 'H' && hasPresenterView()) {   // Shift+H: the hold screen of the audience window (H alone is the highlighter; a copy without the presenter view keeps Shift+H for it)
      event.preventDefault();
      if (!event.repeat && !sync.isAudience) holdAudience();   // (in the audience window the key does nothing: not the highlighter either)
      return true;
    }
    if (isKey(event, 'presenter') && !sync.isAudience) {
      event.preventDefault();
      if (hasPresenterView()) openPresenterView(); else if (!event.repeat) showToast(ui('toast.noPresenter'));   // (a copy without it: say so, never nothing)
      return true;
    }
    if (isKey(event, 'editor') && !sync.isAudience && !event.repeat) {
      event.preventDefault();
      if (hasEditor()) editor.open(); else showToast(ui('toast.noEditor'));
      return true;
    }
    if (isKey(event, 'settings') && !sync.isAudience) {
      event.preventDefault();
      settingsPanel.open();
      return true;
    }
    return false;
  }

  /** Every key press of the page: who takes it first, then the talk's own keys. */
  function handleKeyDown(event) {
    if (keyTakenFirst(event)) return;
    if (picturePopout.onKey(event)) return;   // a picture shown full screen: Esc, Next and Back close it; Enter on a picture opens it (section 8)
    if (!letterKeys.isOn() && isLetterKey(event, Object.values(clicker.learned).flat())) return;   // (Settings › Letter keys off)
    if (slideNumberEntry.onKey(event)) return;   // 9 then Enter: slide 9 (before Next, which Enter also is, and Esc)
    if (audienceNotebook.onKey(event)) return;   // N: a private note, R: a bookmark (a view-only copy)
    if (commandKey(event)) return;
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
    else if (isKey(event, 'exitPresenter')) escapeKey(event.repeat);
    else toolKey(event);
  }

