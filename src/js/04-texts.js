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
     The interface is English only, whatever language the slides are shown in:
     ui() always answers from this table. Only the slides come in other languages (section 4b).
     =========================================================================== */
  const interfaceTexts = {
    fromFile: null,         // the table in the file
    changed: null,          // texts changed in this browser (key -> text), read once and kept
    warnedKeys: new Set(),  // keys missing from the table, warned once each
    adapt: null,            // null, or a function (key -> text) that words the texts for this device (set by the editor on a touch screen)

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
      const table = this.file();
      if (hasOwn(table, key) && typeof table[key] === 'string') return table[key];   // (a damaged value counts as missing)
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


  /** A keyboard shortcut in brackets, such as " (Esc)" or " (Ctrl+Z)": dropped on a touch screen or a narrow window. */
  const SHORTCUT_HINT = /\s*\((?:(?:Ctrl|Shift|Esc|Del|Enter|F\d+)(?:[+:]| [a-z−+]|(?=\)))[^()]*|[A-Z])\)/g;
  const KEYLESS_SCREEN = matchMedia('(hover: none) and (pointer: coarse), (max-width: 600px)');   // (a touch screen or a phone-wide window; asked once: ui() runs hundreds of times for one panel)

  /** "1 slides have" → "1 slide has" (round 319): a text that counts things and has no version of its own for one. Only the noun right after a number that is 1, and the verb right after that. */
  const COUNTED_NOUNS = 'slide|text|click|file|picture|image|photo|chapter|change|note|comment|caption|row|column|cell|bar|value|number|word|character|minute|second|element|item|point|link|video|run|result|use|problem|tip|icon|colour|step|quiz(?=zes)|answer|cue|line|pause|translation|animation|version|narration|place|page|copy|cop(?=ies)|code|piece|part|question|recording|sound|moment|effect|title|waterfall|week|family|famil(?=ies)|voice';
  const COUNTED = new RegExp('\\{(\\w+)\\}((?: (?!(?:a|an|the|to|in|of|by|and|or|for|on|is|was|its|this|that|all|over|once|while|with|has|have|no)\\b)[a-z-]+){0,3}?) (' + COUNTED_NOUNS + ')(?:s|zes|ies)\\b(?!-| (?:or|and) )( have| are| do| were| use| share| need)?', 'g');
  const ONE_VERBS = { have: 'has', are: 'is', do: 'does', were: 'was', use: 'uses', share: 'shares', need: 'needs' };
  function singular(text, values) {
    const isOne = name => hasOwn(values, name) && String(values[name]) === '1';
    if (!Object.keys(values).some(isOne)) return text;
    return text.replace(COUNTED, (whole, name, between, noun, verb) => (isOne(name) ? '{' + name + '}' + between + ' ' + noun.replace(/^(cop|famil)$/, '$1y') + (verb ? ' ' + ONE_VERBS[verb.trim()] : '') : whole));
  }
  /** The interface text for `key`, with {name} parts filled in from `values`. */
  function ui(key, values) {
    let text = interfaceTexts.adapt ? interfaceTexts.adapt(key) : interfaceTexts.template(key);   // (adapt: the wording for this device, e.g. a touch screen)
    if (!interfaceTexts.adapt && KEYLESS_SCREEN.matches) text = text.replace(SHORTCUT_HINT, '');   // ("Close (Esc)" → "Close" on a phone)
    if (!values) return text;
    return singular(text, values).replace(/\{(\w+)\}/g, (whole, name) => (hasOwn(values, name) ? String(values[name]) : whole));
  }

  /** The presentation's title on a viewer's screen: the page title, else the first slide's main heading, else "Presentation" in the slides' language. */
  function shownTitle() {
    const heading = scenes[0] && scenes[0].querySelector('h1');
    return outputTitle(DEFAULT_TITLE, heading ? heading.getAttribute('aria-label') || heading.textContent : '', ui('deck.untitled'));
  }
  /** At start-up, once the slides show their language: the browser tab (and DEFAULT_TITLE, which the other windows' titles use) gets the shown title, so every output and window names the talk alike. */
  function settleTitle() {
    DEFAULT_TITLE = shownPageTitle(DEFAULT_TITLE, document.title);   // (the <title> as the language shows it; DEFAULT_TITLE was read before the language was written in)
    DEFAULT_TITLE = document.title = shownTitle();
  }

  const INTERFACE_CONTROLS = 'button, input, select, textarea, summary, a, label';   // (a control named from here: its name is the interface's, never slide words)
  /** Fills every element with data-ui (and data-ui-title, -aria-label, -placeholder) inside `container`. */
  function applyInterfaceTexts(container) {
    const attributes = { uiTitle: 'title', uiAriaLabel: 'aria-label', uiPlaceholder: 'placeholder' };
    const noTools = !hasPresenterView();   // (a copy without the presenter view drops the presenter tools' texts: their hidden cards need none)
    container.querySelectorAll('[data-ui], [data-ui-title], [data-ui-aria-label], [data-ui-placeholder]').forEach(element => {
      if (noTools && element.closest('[data-presenter-tool]')) return;
      if (element.dataset.ui) element.textContent = ui(element.dataset.ui);
      if (element.dataset.internet) setInternetBadge(element, element.dataset.internet);   // the Needs internet mark (03c-interface)
      if (element.dataset.ui || element.matches(INTERFACE_CONTROLS)) markInterface(element);   // (its own text or a control's name is English whatever language the slides show; a box that only takes a label from here may hold slide words: its window's root says lang="en")
      Object.keys(attributes).forEach(name => {
        if (element.dataset[name]) element.setAttribute(attributes[name], ui(element.dataset[name]));
      });
    });
  }
