//@ Section 4: ui(key), the interface texts read from the INTERFACE TEXTS block.
//@ uses: dataBlocks, hasOwn, storage, CONFIG, byId, parseJsonOr, stage, root, scenes, markInterface, setInternetBadge (from 01b-data-blocks, 03-helpers, 01-config, 02-state, 03c-interface)
//@ where: shared
  /* ===========================================================================
     4. INTERFACE TEXTS
     Every text of the presenter view, the settings panel, the drawers and the
     messages is in one table: src/interface-texts.json (in the built file the
     block <script id="deckUiTexts">). Translate that table to translate the
     presentation's interface; the slides themselves are not in it.
       ui('presenter.pause')                    -> "Pause"
       ui('toast.themeSaved', { name: 'Blue' }) -> fills {name} in the text
     HTML elements get their text from data-ui="key". data-ui-title,
     data-ui-aria-label and data-ui-placeholder set those attributes.
     Texts changed in the Texts drawer (presenter view, T) are saved in this
     browser and win over the table; "Save a copy" writes them into the file.
     The texts an audience sees also come in Dutch and French (the block
     <script id="deckUiTextsLang">): they are used when the slides are shown in
     that language (<html lang>, set by section 4b); a key without one is English.
     =========================================================================== */
  /** The keys of the editor's own words: English while the editor is open. */
  const EDITOR_TEXT_KEY = /^(?:(?:cmd|menu)\.|editor\.(?!pack\.))/;
  const interfaceTexts = {
    fromFile: null,         // the table in the file
    changed: null,          // texts changed in this browser (key -> text), read once and kept
    warnedKeys: new Set(),  // keys missing from the table, warned once each
    adapt: null,            // null, or a function (key -> text) that words the texts for this device (set by the editor on a touch screen)
    fromLanguages: null,    // the translated audience texts in the file: language -> key -> text
    english: 0,             // above 0 while inEnglish runs: the editor's texts, English whatever language the slides are in

    /** The table in the file; a broken table gives a message instead of failing silently. */
    file() {
      if (this.fromFile) return this.fromFile;
      this.fromFile = dataBlocks.read('deckUiTexts', null);   // (a block that cannot be read: the lines that can; dataBlocks.warn says so)
      if (!this.fromFile) {
        console.warn('The interface texts block (deckUiTexts) is missing: keys are shown instead of texts.');
        this.fromFile = {};
      }
      return this.fromFile;
    },
    /** The translated texts of the language the slides are shown in (base code of <html lang>: nl, fr), or null. */
    translated() {
      if (this.english) return null;
      if (!this.fromLanguages) {
        this.fromLanguages = dataBlocks.read('deckUiTextsLang', {});
      }
      const table = this.fromLanguages[(root.getAttribute('lang') || '').split('-')[0].toLowerCase()];
      return table && typeof table === 'object' ? table : null;
    },
    /** A key's texts in every language of the file (English, Dutch, French), one after the other: the settings search takes words of any of them. */
    everyLanguage(key) {
      if (!this.fromLanguages) this.fromLanguages = dataBlocks.read('deckUiTextsLang', {});
      return [this.file(), ...Object.values(this.fromLanguages)].map(table => (table && hasOwn(table, key) && typeof table[key] === 'string' ? table[key] : '')).join(' ');
    },
    /** The texts changed in this browser (key -> text), read once from storage. */
    overrides() {
      if (!this.changed) {
        const saved = storage.read(CONFIG.storageKeys.interfaceTexts);
        this.changed = saved && typeof saved === 'object' ? saved : {};
      }
      return this.changed;
    },
    /** All keys of the table, in the order of the file. */
    keys() { return Object.keys(this.file()); },
    /** The text of a key without its {placeholders} filled in. */
    template(key) {
      const changed = this.overrides();
      if (hasOwn(changed, key) && typeof changed[key] === 'string') return changed[key];
      const own = EDITOR_TEXT_KEY.test(key) && editorIsOpen() ? null : this.translated();   // (the editor is English: its own texts are never the slides' language, even where the table has one)
      if (own && hasOwn(own, key) && typeof own[key] === 'string') return own[key];
      const table = this.file();
      if (hasOwn(table, key)) return table[key];
      if (!this.warnedKeys.has(key)) {
        this.warnedKeys.add(key);
        console.warn('Interface text missing in interface-texts.json: ' + key);
      }
      return key;
    },
    /** True when this interface text was changed in this browser. */
    isChanged(key) { return hasOwn(this.overrides(), key); },
    /** Saves a changed text in this browser; the text of the file removes the change. */
    set(key, text) {
      const changed = Object.assign({}, this.overrides());
      if (text === this.file()[key]) delete changed[key];
      else changed[key] = text;
      this.save(changed);
    },
    /** Removes every changed interface text. */
    resetAll() { this.save({}); },
    /** Keeps the changed texts (key to text) and stores them in this browser. */
    save(changed) {
      this.changed = changed;
      storage.write(CONFIG.storageKeys.interfaceTexts, Object.keys(changed).length ? changed : null);
    },
    /** Another window changed the texts: read them again. */
    reload() { this.changed = null; },
    /** The table with the changes of this browser in it (for "Save a copy" and the export). */
    merged() { return Object.assign({}, this.file(), this.overrides()); },
  };


  /** A keyboard shortcut in brackets, such as " (Esc)", " (Ctrl+Z)" or the French " (Échap)", " (Maj+H)": dropped on a touch screen or a narrow window. */
  const SHORTCUT_HINT = /\s*\((?:(?:Ctrl|Shift|Esc|Del|Échap|Suppr|Maj|Entrée|Enter|F\d+)(?:[+:]| [a-z−+]|(?=\)))[^()]*|[A-Z])\)/g;
  const KEYLESS_SCREEN = matchMedia('(hover: none) and (pointer: coarse), (max-width: 600px)');   // (a touch screen or a phone-wide window; asked once: ui() runs hundreds of times for one panel)

  /** The interface text for `key`, with {name} parts filled in from `values`. */
  function ui(key, values) {
    let text = interfaceTexts.adapt ? interfaceTexts.adapt(key) : interfaceTexts.template(key);   // (adapt: the wording for this device, e.g. a touch screen)
    if (!interfaceTexts.adapt && KEYLESS_SCREEN.matches) text = text.replace(SHORTCUT_HINT, '');   // ("Close (Esc)" → "Close" on a phone)
    if (!values) return text;
    return text.replace(/\{(\w+)\}/g, (whole, name) => (hasOwn(values, name) ? String(values[name]) : whole));
  }

  /** Runs `fn` with the English interface texts (the editor is English by design, also in a Dutch or French deck) and gives its result. */
  function inEnglish(fn) {
    interfaceTexts.english++;
    try { return fn(); } finally { interfaceTexts.english--; }
  }
  /** ui(key, values) in English: for the editor's panels and dialogs that read a text the audience also sees (chart kinds, theme names). */
  function editorUi(key, values) { return inEnglish(() => ui(key, values)); }
  /** ui(key, values) for the person at the keyboard (a toast, a mark, a window): English while the editor is open (the author's tool), else the slides' language. */
  function authorUi(key, values) { return editorIsOpen() ? editorUi(key, values) : ui(key, values); }
  /** applyInterfaceTexts in English, for a part of the editor. */
  function applyEditorTexts(container) { inEnglish(() => applyInterfaceTexts(container)); }

  /** The presentation's title on a viewer's screen: the page title, else the first slide's main heading, else "Presentation" in the slides' language. */
  function shownTitle() {
    const heading = scenes[0] && scenes[0].querySelector('h1');
    return outputTitle(DEFAULT_TITLE, heading ? heading.getAttribute('aria-label') || heading.textContent : '', ui('deck.untitled'));
  }
  /** At start-up, once the slides show their language: the browser tab (and DEFAULT_TITLE, which the other windows' titles use) gets the shown title, so every output and window names the talk alike. */
  function settleTitle() {
    DEFAULT_TITLE = document.title;   // (the <title> as the language shows it)
    DEFAULT_TITLE = document.title = shownTitle();
  }

  /** A runtime text inside a slide (the stage says the slides' language) says the language of the interface texts when that differs, so a screen reader speaks it with the right voice. */
  function markInterfaceInSlide(element) {
    if (element.hasAttribute('lang') || interfaceTexts.english || editorIsOpen()) return;
    const code = interfaceLanguage(), around = element.parentElement && element.parentElement.closest('[lang]');
    const have = (around && around.getAttribute('lang')) || document.documentElement.getAttribute('lang') || '';
    if (code.split('-')[0].toLowerCase() !== have.split('-')[0].toLowerCase()) element.setAttribute('lang', code);
  }

  /** Fills every element with data-ui (and data-ui-title, -aria-label, -placeholder) inside `container`. */
  function applyInterfaceTexts(container) {
    const attributes = { uiTitle: 'title', uiAriaLabel: 'aria-label', uiPlaceholder: 'placeholder' };
    container.querySelectorAll('[data-ui], [data-ui-title], [data-ui-aria-label], [data-ui-placeholder]').forEach(element => {
      if (element.dataset.ui) element.textContent = ui(element.dataset.ui);
      if (element.dataset.internet) setInternetBadge(element, element.dataset.internet);   // the Needs internet mark (03c-interface)
      if (!element.closest('#stage, .scene')) markInterface(element);   // (the interface is English whatever language the slides show)
      else markInterfaceInSlide(element);
      Object.keys(attributes).forEach(name => {
        if (element.dataset[name]) element.setAttribute(attributes[name], ui(element.dataset[name]));
      });
    });
  }
