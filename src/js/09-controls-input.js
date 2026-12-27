//@ Section 9: keyboard and presenter remotes, first part: the key table KEYS, keycap names, Letter keys off and the clicker set-up (clicker). The key handling is in 09-controls-keys.js
//@ uses: CONFIG, IS_MAC, byId, deck, storage, escapeHtml, ui, motion, mediaCaptions, pointerTools, presenter, refreshPresenterKeys, settingsPanel, editor, init (from 01-config, 02-state, 03-helpers, 03c-interface, 04-texts, 05-sync, 10-presenter-bridges, 13-settings-panel, 07-components-media, 09-controls-pointer, 10-timer, 17-editor-core-editor, 23-startup)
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
    laser: ['Ctrl', 'Control+L'],        // the laser dot: while Ctrl is held and the mouse moves, or kept on with Ctrl+L (not Cmd+L on a Mac; checked by hand: pointerTools.onMouseMove, handleKeyDown)
    stop: ['Escape'],                    // the viewer's list: Esc ends drawing, spotlight, zoom and laser (the presenter's list says it as exitPresenter)
    pen: ['d', 'D'],                     // draw on the slide (pen); again: off
    highlighter: ['Shift+D'],            // draw with a highlighter (round 307: H is Hold; checked by hand in toolKey, before the pen's D)
    wipeInk: ['x', 'X'],                 // the lines on this slide go
    camera: ['v', 'V'],                  // your camera in a bubble on the slides; again: off (V for video: C is the chapter list and captions)
    chapters: ['c', 'C'],                // presenter view: keep the chapter list open
    mediaCaptions: ['c', 'C'],           // captions of a video or sound on or off (on a slide that has them; there C does not open the chapter list)
    chaptersShift: ['Shift+C'],          // presenter view: the chapter list also with Shift+C (the way to it on a slide whose C is captions; checked by hand, not by isKey)
    describe: ['Alt+D'],                 // a screen reader says the words of the slide on screen (checked by hand in keyTakenFirst: Alt keys are otherwise left to the browser)
    readAloud: ['Alt+R'],                // reads the words under or beside the slide aloud, the word being said underlined; Space pauses while it reads (round 251; checked by hand in keyTakenFirst)
    listen: ['Alt+L'],                   // presenter view: reads this slide aloud in your ears (title, words, notes); again or Esc: stop (round 271; checked by hand in keyTakenFirst)
    hold: ['h', 'H'],                    // the audience window shows a hold screen; again: the current slide (round 307: H, also Shift+H; only with the presenter view, checked by hand in commandKey)
    demo: ['o', 'O'],                    // Demo mode: the chosen window or screen over the slide; again: the slide (12c-demo, only with the presenter view)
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
  const isKey = (event, action) => (action === 'hold' || action === 'demo' ? hasPresenterView() : true) && (KEYS[action].includes(event.key) || (!!event.code && KEYS[action].includes('code:' + event.code)) || (!!event.shiftKey && /^.$/.test(event.key || '') && KEYS[action].includes('Shift+' + event.key.toUpperCase())) || (action === 'highlighter' && !hasPresenterView() && /^h$/i.test(event.key || '')));   // ('code:KeyX': a button that sends no readable key, kept by its code; round 307: Hold is the presenter view's, so a copy without it keeps H and Shift+H as the highlighter, as before)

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
      const actions = Object.keys(KEYS).filter(action => isKey(event, action));
      return actions.filter(action => action !== 'pen' || !actions.includes('highlighter')).map(action => (this.ACTIONS.includes(action) ? ui('clicker.name.' + action) : ui('keys.' + action)));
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

