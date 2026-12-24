//@ Section 14: the Texts drawer, change wording without touching the HTML.
//@ uses: CONFIG, byId, scenes, state, runSafely, titleOf, storage, escapeHtml, askToConfirm, interfaceTexts, ui, applyInterfaceTexts, sync, countUpText, stopCountUp, splitHost, updatePresenterView, downloadFile, downloadJson, importFile, buildPresentationCopy, settingsPanel, imageSwaps, parseWrittenNumber, documentDecimalMark, deckLanguages, asLanguage, streamDeck (from 05b-numbers, 01-config, 02-state, 03-helpers, 04-texts, 05-sync, 10-timer-rehearsals, 12c-extra-windows, 13-files-import, 13-copy-policy, 13-settings-panel, 15-images, 03c-interface, 05c-count-ups, 10-presenter-bridges)
//@ where: shared
  /* ===========================================================================
     14. TEXTS: CHANGE THE WORDING WITHOUT TOUCHING THE HTML
     The Texts drawer (presenter view, left edge, T) lists every text of the
     slides and every interface text, and lets you change them:
       This slide   the texts of the slide on screen (titles, cards, notes ...)
       All slides   every slide text in one list, slide by slide
       Interface    the interface texts table (section 4), e.g. to translate it
     A change shows at once, also in the audience window, and is saved in this
     browser. "Save a copy" writes the changes into a new presentation file;
     "Export texts" saves all texts as one JSON file, "Import" reads it back.

     How slide texts are found (slideTexts.collect): every piece of text inside
     a slide, in HTML order, becomes an item named "<slide name>#<number>";
     "<slide name>#title" is its chapter title (data-title). Numbers that count
     up (class count-up) are one item; an element with data-edit-attr="x" is
     edited through its attribute x (a QR code's link); svg and elements
     with data-no-edit are skipped. A saved change remembers the text it
     replaced: when the HTML of that text was changed since, the old change is
     ignored instead of landing on the wrong text. In another slide language a
     change of a translated text is kept as "<slide name>#<number>@<code>" (its
     number in that language) and is written into the copy's data-tr-<code>.
     =========================================================================== */

  /** The role of a text on its slide, in words: "Eyebrow", "Title", "Highlight", "Card 2 · Title" (a card: its number among its like siblings). */
  function textRoleOf(element) {
    const classes = element.getAttribute('class') || '', tag = element.tagName.toLowerCase();
    const key = /eyebrow|kicker|overline/.test(classes) ? 'eyebrow' : /highlight|accent|marker/.test(classes) || tag === 'mark' ? 'highlight'
      : /^h[12]$/.test(tag) ? 'title' : /^h[3-6]$/.test(tag) || tag === 'b' || tag === 'strong' ? 'heading' : /sub|lead|tagline/.test(classes) ? 'subtitle'
      : tag === 'li' ? 'listItem' : tag === 'blockquote' || tag === 'q' || /quote/.test(classes) ? 'quote' : tag === 'figcaption' || /caption/.test(classes) ? 'caption'
      : tag === 'button' || tag === 'a' || /label|chip|tag|badge/.test(classes) ? 'label' : 'text';
    const role = ui('texts.role.' + key);
    const card = element.parentElement && element.parentElement.closest('[class*="card"], [class*="-face"], [class*="-step"], [class*="-item"]');
    if (!card || card.matches('section.scene') || !card.parentElement) return role;
    const kind = card.tagName + '.' + ((card.getAttribute('class') || '').split(/\s+/)[0] || '');
    const like = Array.from(card.parentElement.children).filter(other => other.tagName + '.' + ((other.getAttribute('class') || '').split(/\s+/)[0] || '') === kind);
    return like.length > 1 ? ui('texts.role.card', { n: like.indexOf(card) + 1, role }) : role;
  }

  const emptiedTexts = new WeakSet();   // the text nodes a change emptied: they keep their number while this page is open
  /** A copy of a slide or the whole file in which the emptied texts keep their number too. */
  function cloneWithEmptied(source) {
    const copy = source.cloneNode(true), pair = (from, to) => { if (emptiedTexts.has(from)) emptiedTexts.add(to); from.childNodes.forEach((child, index) => pair(child, to.childNodes[index])); };
    pair(source, copy);
    return copy;
  }

  /** Every text item of the given slides (in this page, or in the copy that "Save a copy" builds). */
  function collectTextItems(sceneElements) {
    const items = [];
    sceneElements.forEach(scene => {
      const name = scene.getAttribute('data-name');
      items.push({ key: name + '#title', slideName: name, kind: 'title', element: scene, original: scene.getAttribute('data-title') || '' });
      let number = 0;
      const addItem = item => items.push(Object.assign({ key: name + '#' + (++number), slideName: name }, item));
      const visit = node => {
        if (node.nodeType === Node.TEXT_NODE) {
          if (node.nodeValue.trim() || emptiedTexts.has(node)) addItem({ kind: 'text', node, element: node.parentElement, original: node.nodeValue });
          return;
        }
        if (node.nodeType !== Node.ELEMENT_NODE || node.matches('svg, script, style, template, [data-no-edit]')) return;
        if (node.classList.contains('count-up')) {
          addItem({ kind: 'number', element: node, original: node.getAttribute('data-to') || '0' });
          return;
        }
        if (node.hasAttribute('data-edit-attr')) {
          const attribute = node.getAttribute('data-edit-attr');
          addItem({ kind: 'attribute', attribute, element: node, original: node.getAttribute(attribute) || '' });
          return;
        }
        node.childNodes.forEach(visit);
      };
      scene.childNodes.forEach(visit);
    });
    return items;
  }

  const BLANK_TEXT = '\u200b';   // stands for an emptied translation while the texts of a slide are counted (never saved)
  /** The translated part of a slide that a text belongs to in language `code`, or null (a slide's own data-tr is its title, a cell's or a picture's is not its words). */
  function translatedUnit(element, code) {
    const unit = element.closest('[data-tr-' + code + ']');
    return unit && !unit.matches('section.scene, td[data-note], img') ? unit : null;
  }
  /** The items of slides that show language `code`; `before`: the items of the same slides before it was put in. Each gets its place (name#n as shown) and its storage key:
      name#n@code for a translated text, else the original's; `legacy` is the plain key a released version used for a translated one, `moved` for an untranslated one at another place. */
  function itemsShownIn(sceneElements, code, before) {
    sceneElements.forEach(scene => scene.querySelectorAll('[data-tr-' + code + ']').forEach(unit => {
      if (!unit.matches('section.scene, img, td[data-note], .count-up, [data-edit-attr]') && !unit.closest('svg, script, style, template, [data-no-edit]') && !unit.textContent.trim() && !unit.querySelector('*')) unit.textContent = BLANK_TEXT;   // (a translation emptied earlier keeps its place in the count, on the page and in a copy alike)
    }));
    const same = new Map(before.map(item => [item.node || item.element, item.key])), originals = new Map(before.map(item => [item.key, item.original]));
    return collectTextItems(sceneElements).map(item => {
      if (item.original === BLANK_TEXT) item.node.nodeValue = item.original = '';
      const translated = item.kind === 'title' ? item.element.hasAttribute('data-tr-' + code) : !!translatedUnit(item.element, code);
      const key = translated ? item.key + '@' + code : same.get(item.node || item.element) || item.key;
      return Object.assign(item, { place: item.key, key, legacy: translated ? item.key : '', moved: translated || item.key === key ? '' : item.key, legacyNot: originals.get(item.key) });
    });
  }

  /** The text as it shows in the editor: a text without the spaces around it. */
  function editableValueOf(item) {
    if (item.kind === 'title') return item.element.getAttribute('data-title') || '';
    if (item.kind === 'number') return item.element.getAttribute('data-to') || '0';
    if (item.kind === 'attribute') return item.element.getAttribute(item.attribute) || '';
    return item.node.nodeValue.trim();
  }

  /** The original text in the same form as editableValueOf. */
  function originalValueOf(item) { return item.kind === 'text' ? item.original.trim() : item.original; }

  /** A number typed for a count-up, read the way people write it ("1,2" in a decimal-comma deck or after one digit, "12 500"): data-to's form ("49", "0.47", "-3", "1.2"), or null when it is not a number. */
  function parseCountUpValue(text) {
    const clean = String(text).trim().replace(/^\u2212/, '-');
    if (!/^-?(?:\d[\d.,\s\u00a0\u202f]*)?\d$/.test(clean)) return null;
    const read = parseWrittenNumber(clean);
    const value = read.ok ? read.value.toFixed(read.decimals) : '';
    return read.ok && clean.replace(/\D/g, '').replace(/^0+/, '') === value.replace(/\D/g, '').replace(/^0+/, '') ? value : null;   // (every digit typed is in it: "1 2" is no number)
  }
  /** A number typed for a count-up with words around it ("1,2 Md €", "€ 40", "50 %"): { before, number, value, after } (value in data-to's form), or null when there is no one number in it. */
  function splitCountUpTyped(text) {
    const match = String(text).trim().match(/^(\D*?)([-\u2212]?\d(?:[\d.,\s\u00a0\u202f]*\d)?)(\D*)$/);
    const value = match ? parseCountUpValue(match[2]) : null;
    return value === null ? null : { before: match[1], number: match[2], value, after: match[3] };
  }
  /** A count-up's end value becomes `value` (data-to's form: it is shown as the shown language writes numbers, countUpText); its text is left alone. */
  function setCountUpValue(element, value) {
    const decimals = (value.split('.')[1] || '').length;
    element.setAttribute('data-to', value);
    if (decimals || element.hasAttribute('data-decimals')) element.setAttribute('data-decimals', decimals);
    stopCountUp(element);   // a count that is still running stops (section 5)
  }

  /** Puts `value` into the page (or the copy) for one item. Only changes the DOM, nothing else. */
  function writeTextItem(item, value) {
    if (item.kind === 'title') {
      item.element.setAttribute('data-title', value);
    } else if (item.kind === 'number') {
      const sample = value !== item.element.getAttribute('data-to') && item.element.closest('[data-sample]');
      if (sample) sample.removeAttribute('data-sample');
      setCountUpValue(item.element, value);
      item.element.textContent = countUpText(item.element, Number(value));
    } else if (item.kind === 'attribute') {
      const oldValue = item.element.getAttribute(item.attribute);
      item.element.setAttribute(item.attribute, value);
      if (item.attribute === 'data-qr') followQrLink(item.element, oldValue, value);   // (the link written beside the code follows, unless it was typed over)
    } else {
      const spacesBefore = item.original.match(/^\s*/)[0];
      const spacesAfter = item.original.match(/\s*$/)[0];
      const splitHost = item.node.splitHost;   // a text shown word by word (section 7): its plain text first, then split again
      if (splitHost) unsplitText(splitHost);
      item.node.nodeValue = spacesBefore + value + spacesAfter;
      const sample = value.trim() !== item.original.trim() && item.element.closest('[data-sample]');
      if (sample) sample.removeAttribute('data-sample');   // (changed words are the person's words, no example any more)
      if (!value.trim()) emptiedTexts.add(item.node);
      if (splitHost) splitText(splitHost);
      // an element that reads its letters out as one word (aria-label on "IDEA", "Thank you") follows the change
      const labelled = item.element.closest('[aria-label]:not([role="img"]):not([data-edit-attr]):not(section)');
      if (labelled) labelled.setAttribute('aria-label', labelled.textContent.replace(/\s+/g, ' ').trim());
    }
  }

  /* ---- Slide texts: the items of this page and the changes saved in this browser ---- */
  const slideTexts = {
    items: [],
    before: [],   // the items in the original language, when the page shows another one

    /** Before the slides get another language (section 4b): the items as the file has them. */
    rememberOriginals(sceneElements) { this.before = collectTextItems(sceneElements); },
    /** At start-up: the items of this page, in the language shown. */
    collect() { this.items = deckLanguages.code ? itemsShownIn(scenes, deckLanguages.code, this.before) : collectTextItems(scenes); },
    /** Saved changes: { key: { original, text } }. */
    saved() {
      const saved = storage.read(CONFIG.storageKeys.slideTexts);
      return saved && typeof saved === 'object' ? saved : {};
    },
    /** The saved change of an item, when it still belongs to the same original text. */
    changeOf(item, saved) {
      const all = saved || this.saved(), key = this.changeKeyOf(item, all);
      return key ? all[key].text : null;
    },
    /** The key under which `saved` holds the change of an item, or ''. `taken`: per key the change the file already took (JSON): the text may read as that one left it. */
    changeKeyOf(item, saved, taken = {}) {
      const older = item.legacyNot !== item.original ? item.legacy || item.moved : '';   // (where a released version kept it: a translation by its plain key, another text by its place in the language shown)
      const follows = key => { const mark = taken[key] || (older && taken[older]), before = mark ? parseJsonOr(mark, null) : null; return !!before && before.original === saved[key].original && String(before.text).trim() === originalValueOf(item).trim(); };
      const fits = key => { const change = saved[key]; return !!change && typeof change.text === 'string' && (change.original === item.original || follows(key)); };
      if (fits(item.key)) return item.key;
      return older && fits(older) ? older : '';
    },
    hasChanges() { return this.changeCount() > 0; },
    /** How many slide texts this browser keeps a change of, in every language. */
    changeCount() { return Object.values(this.saved()).filter(change => !!change && typeof change.text === 'string').length; },
    /** At start-up: puts the saved changes into the slides. */
    applySaved() {
      const saved = this.saved();
      this.items.forEach(item => {
        const text = this.changeOf(item, saved);
        if (text !== null) runSafely('text ' + item.key, () => writeTextItem(item, text));
      });
    },
    /** Another window changed the texts: every item shows its saved text or its original again. */
    reload() {
      const saved = this.saved();
      const changedSlides = new Set();
      this.items.forEach(item => {
        const text = this.changeOf(item, saved);
        const value = text !== null ? text : originalValueOf(item);
        if (value === editableValueOf(item)) return;   // only what really changed, so running animations go on
        changedSlides.add(item.slideName);
        runSafely('text ' + item.key, () => writeTextItem(item, value));
      });
      if (!changedSlides.size) return;
      afterTextsChanged(Array.from(changedSlides));
      textEditor.markOutOfDate();
    },
    /** Saves and shows a new text for one item; its original text removes the change. */
    set(item, value) { this.setMany([[item, value]]); },
    /** Saves and shows many new texts ([item, value] pairs): the store is written and the page redrawn once. */
    setMany(changes) {
      if (!changes.length) return;
      const saved = this.saved();
      changes.forEach(([item, value]) => {
        delete saved[this.changeKeyOf(item, saved) || item.key];
        if (value === originalValueOf(item)) { delete saved[item.key]; [item.key, item.legacy || item.moved].forEach(key => { if (key) this.putBack.set(key, item.original); }); }
        else saved[item.key] = { original: item.original, text: value };
      });
      storage.write(CONFIG.storageKeys.slideTexts, Object.keys(saved).length ? saved : null);
      changes.forEach(([item, value]) => writeTextItem(item, value));
      this.tell();
      afterTextsChanged(Array.from(new Set(changes.map(([item]) => item.slideName))));
    },
    /** Puts every slide text back to its original. */
    resetAll() {
      Object.entries(this.saved()).forEach(([key, change]) => { if (change) this.putBack.set(key, change.original); });
      storage.write(CONFIG.storageKeys.slideTexts, null);
      this.items.forEach(item => writeTextItem(item, originalValueOf(item)));
      this.tell();
      afterTextsChanged();
    },
    /** Sends the changed texts to the other window (as colorSettings.tell). */
    tell() { sendToPeer('texts', { saved: storage.read(CONFIG.storageKeys.slideTexts) }); },
    /** The changed texts the other window sent. */
    take(saved) { storage.write(CONFIG.storageKeys.slideTexts, saved || null); this.reload(); },
    putBack: new Map(),   // key -> original: the texts put back to their original on this page, never by another tab: its Save empties the browser's copy too (the editor may have taken the change before)
    /** The saved changes, and for a change the editor `taken` earlier that was put back since: its original, to be written back. */
    savedFor(taken = {}) {
      const saved = this.saved();
      this.putBack.forEach((original, key) => { if (!saved[key] && taken[key] && (parseJsonOr(taken[key], null) || {}).original === original) saved[key] = { original, text: String(original).trim() }; });
      return saved;
    },
    /** "Save a copy": the saved changes written into the slides of the copy. */
    writeInto(copyDocument, onlyKeys, taken) {   // onlyKeys: just these items (the editor takes each change once); taken: what it took before (changeKeyOf)
      const saved = this.savedFor(taken);
      const copyStage = copyDocument.getElementById('stage');
      if (!copyStage) return;
      const sceneList = Array.from(copyStage.querySelectorAll('section.scene'));
      const wanted = key => !!key && (!onlyKeys || onlyKeys.includes(key));
      const items = collectTextItems(sceneList);
      const moved = new Map();   // the original's key -> the key a released version kept its change under (each such key goes to one text only)
      if (Object.keys(saved).length) this.writeTranslations(copyDocument, sceneList, saved, wanted, moved, taken);
      items.forEach(item => { const key = this.changeKeyOf(item, saved, taken) || moved.get(item.key); if (wanted(key)) writeTextItem(item, saved[key].text); });
    },
    /** The changes of translated texts, written into data-tr-<code>: each slide is shown in that language on a clone, changed there and read back. */
    writeTranslations(copyDocument, sceneList, saved, wanted, moved, taken) {
      deckLanguages.parse(copyDocument.getElementById('deck')).filter(entry => entry.code !== deckLanguages.originalCode).forEach(({ code }) => {
        const attribute = 'data-tr-' + code, selector = '[' + attribute + ']';
        const units = scene => (scene.matches(selector) ? [scene] : []).concat(Array.from(scene.querySelectorAll(selector)));
        sceneList.forEach(scene => {
          const real = units(scene);
          if (!real.length || !Object.keys(saved).some(key => key.startsWith(scene.getAttribute('data-name') + '#'))) return;
          const shown = cloneWithEmptied(scene), copies = units(shown), before = collectTextItems([shown]), changed = new Set();
          deckLanguages.showIn(shown, code);
          itemsShownIn([shown], code, before).forEach(item => {
            const key = item.legacy || item.moved ? this.changeKeyOf(item, saved, taken) : '';
            if (!item.legacy) { if (key && (!deckLanguages.code || deckLanguages.code === code) && !Array.from(moved.values()).includes(key)) moved.set(item.key, key); return; }   // (a text without a translation is the original's: written there)
            if (!wanted(key)) return;
            changed.add(item.kind === 'title' ? shown : translatedUnit(item.element, code));   // (before the write: it may replace the node)
            asLanguage(code, () => writeTextItem(item, saved[key].text));
          });
          copies.forEach((unit, index) => {
            if (!changed.has(unit)) return;
            real[index].setAttribute(attribute, deckLanguages.readUnit(unit) || ' ');   // (emptied on purpose: an empty translation counts as none and would show the original)
            const mark = real[index].closest('[data-sample]');
            if (mark && !unit.closest('[data-sample]')) mark.removeAttribute('data-sample');   // (typed words in a translation: no longer the layout's example)
          });
        });
      });
    },
    /** Every text in one file: the slide texts (with their original) and the interface texts. */
    buildExport() {
      return {
        type: 'presentation-texts',
        version: 1,
        presentation: DEFAULT_TITLE,
        exportedAt: new Date().toISOString(),
        slides: this.items.map(item => ({ key: item.place || item.key, slide: item.slideName, kind: item.kind, original: originalValueOf(item), text: editableValueOf(item) })),
        interface: interfaceTexts.merged(),
      };
    },
  };

  /** Import of a texts file: slide texts whose original still matches, and the interface texts. */
  function importTexts(data) {
    let changed = 0, skipped = 0;
    if (Array.isArray(data.slides)) {
      const items = new Map(), changes = new Map();   // (looked up once, saved once: a big file must not freeze the page)
      slideTexts.items.forEach(item => { const key = item.place || item.key; if (!items.has(key)) items.set(key, item); });
      data.slides.forEach(entry => {
        if (!entry || typeof entry.key !== 'string' || typeof entry.text !== 'string') return;
        const item = items.get(entry.key);
        if (!item || entry.original !== originalValueOf(item) || (item.kind === 'number' && parseCountUpValue(entry.text) === null)) { skipped++; return; }
        if (entry.text !== (changes.has(item) ? String(changes.get(item)) : editableValueOf(item))) { changes.set(item, item.kind === 'number' ? parseCountUpValue(entry.text) : entry.text); changed++; }
      });
      slideTexts.setMany(Array.from(changes));
    }
    if (data.interface && typeof data.interface === 'object') {
      const known = interfaceTexts.file();
      Object.keys(data.interface).forEach(key => {
        if (!hasOwn(known, key) || typeof data.interface[key] !== 'string') return;
        if (data.interface[key] !== interfaceTexts.template(key)) { interfaceTexts.set(key, data.interface[key]); changed++; }
      });
      refreshInterfaceTexts();
    }
    textEditor.markOutOfDate();
    textEditor.render();
    return ui('import.texts', { count: changed }) + (skipped ? ' ' + ui('import.textsSkipped', { count: skipped }) : '');
  }

  /** After a slide text changed: titles, the presenter view's preview and notes, and the scripts of the
      slides in `slideNames` (all slides when it is left out). */
  function afterTextsChanged(slideNames) {
    updateChapterBarTitles();
    if (presenter.panel) {
      updateChapterListTitles();
      presenter.panel.dataset.previewFor = '';   // draws the next-slide preview and the notes again
    }
    if (hasPresenterView()) { slidesDrawer.markOutOfDate(); streamDeck.textsSeen++; }   // (the Stream Deck's slide pictures show these texts)
    slideComponents.textChanged(scenes.filter(scene => !slideNames || slideNames.includes(scene.dataset.name)));
    readingView.renderedKey = '';   // (the reading view draws the slide again: its words changed)
    if (settingsPanel.isOpen()) settingsPanel.render();
    updatePresenterView();
  }

  /** After an interface text changed: every place that shows interface texts. */
  function refreshInterfaceTexts() {
    applyInterfaceTexts(deck);
    if (sync.isAudience) document.title = DEFAULT_TITLE + ' · ' + ui('audience.windowTitle');
    if (state.currentIndex >= 0) slideCounter.textContent = slideCounterText(state.currentIndex);
    applyPresenterTexts();
    if (hasPresenterView()) slidesDrawer.markOutOfDate();
    if (settingsPanel.isOpen()) settingsPanel.render();
    updatePresenterView();
  }

  const textEditor = {
    container: null,
    tab: 'slide',             // 'slide', 'all' or 'interface'
    renderedFor: '',          // what the list shows now, so it is only drawn again when needed
    saveTimers: new Map(),    // row -> timer: a change is saved shortly after the last key

    /** Draws the panel's tabs, list and buttons into `container` once and wires them. */
    build(container) {
      this.container = container;
      this.renderedFor = '';
      container.innerHTML =
        '<div class="presenter-label"><span data-ui="texts.title"></span> <small data-ui="texts.hint"></small></div>' +
        '<div class="texts-tabs" role="tablist" data-ui-aria-label="texts.tabsLabel">' +
          '<button role="tab" data-tab="slide" data-ui="texts.tabThisSlide"></button>' +
          '<button role="tab" data-tab="all" data-ui="texts.tabAllSlides"></button>' +
          '<button role="tab" data-tab="interface" data-ui="texts.tabInterface"></button>' +
          '<button role="tab" data-tab="images" data-ui="texts.tabImages"></button>' +
        '</div>' +
        '<input class="texts-search" type="search" data-ui-placeholder="texts.search" data-ui-aria-label="texts.search">' +
        '<div class="texts-list"></div>' +
        '<p class="texts-note" data-ui="texts.note"></p>' +
        '<div class="texts-actions">' +
          '<button data-action="save-copy" data-ui="texts.saveCopy"></button>' +
          '<button data-action="export" data-ui="texts.export"></button>' +
          '<button data-action="import" data-ui="texts.import"></button>' +
          '<button data-action="reset" data-ui="texts.resetAll"></button>' +
        '</div>';
      applyInterfaceTexts(container);
      if (window.top !== window) container.querySelector('[data-action="save-copy"]').hidden = true;   // downloads are blocked inside a web page
      container.querySelector('.texts-tabs').addEventListener('click', event => {
        const button = event.target.closest('button[data-tab]');
        if (!button) return;
        button.blur();
        this.tab = button.dataset.tab;
        this.render();
      });
      container.querySelector('.texts-search').addEventListener('input', () => this.render());
      container.closest('.presenter-drawer').addEventListener('pointerenter', () => { if (this.isOutOfDate()) this.render(); });
      container.querySelector('.texts-actions').addEventListener('click', event => {
        const button = event.target.closest('button[data-action]');
        if (button) { button.blur(); this.runAction(button.dataset.action); }
      });
      const list = container.querySelector('.texts-list');
      list.addEventListener('input', event => this.onInput(event.target));
      list.addEventListener('focusin', event => this.highlight(event.target, true));
      list.addEventListener('focusout', event => {
        this.highlight(event.target, false);
        this.saveNow(event.target);
      });
      list.addEventListener('click', event => {
        if (imageSwaps.onListClick(event)) return;
        const reset = event.target.closest('.text-row-reset');
        if (reset) { reset.blur(); this.resetRow(reset.closest('.text-row')); }
      });
    },

    /** Runs a button of the panel: save a copy, export, import or reset the texts. */
    runAction(action) {
      if (action === 'save-copy') {
        try { downloadFile(CONFIG.copyFileName, buildPresentationCopy(), 'text/html'); }
        catch (error) { showToast(ui('toast.saveCopyFailed', { error: error.message })); }
      } else if (action === 'export') {
        downloadJson('texts', slideTexts.buildExport());
      } else if (action === 'import') {
        byId('importFile').click();
      } else if (action === 'reset') {
        if (!slideTexts.hasChanges() && !Object.keys(interfaceTexts.overrides()).length) return;
        if (askToConfirm(ui('confirm.resetTexts'))) this.resetAll();
      }
    },
    /** Puts every slide text and interface text back to its original. */
    resetAll() {
      slideTexts.resetAll();
      interfaceTexts.resetAll();
      refreshInterfaceTexts();
      this.renderedFor = '';
      this.render();
    },

    /** True while a text field of the drawer has the keyboard. */
    isTyping() {
      const active = document.activeElement;
      return !!active && !!this.container && this.container.contains(active) && active.matches('textarea, input');
    },
    leaveField() { if (document.activeElement) document.activeElement.blur(); },

    /** True while the drawer is on screen (hovered, open with T, or a field in it has the keyboard). */
    isShown() {
      const drawer = this.container && this.container.closest('.presenter-drawer');
      return !!drawer && drawer.matches(':hover, :focus-within, .is-open');
    },
    /** Called on every presenter refresh: "This slide" follows the slide on screen. A closed drawer
        is not drawn (that would cost time on every slide change); it is drawn when it opens. */
    refreshIfNeeded() {
      if (this.container && this.isShown() && this.isOutOfDate()) this.render();
    },
    /** True when the list shows another tab, slide or search than now. */
    isOutOfDate() {
      const search = this.container.querySelector('.texts-search').value.trim().toLowerCase();
      return this.renderedFor !== this.tab + '|' + (this.tab === 'slide' ? state.currentIndex : '') + '|' + search;
    },
    /** Lets go of the drawer when the presenter view closes (a new view builds it again). */
    release() { this.container = null; this.renderedFor = ''; },
    /** A text was changed elsewhere (another window, import, undo): draw again when next shown. */
    markOutOfDate() { this.renderedFor = ''; },

    /** Draws the list of the chosen tab (never while you type in one of its texts; the search field may have the keyboard). */
    render() {
      if (!this.container || this.container.querySelector('.texts-list').contains(document.activeElement)) return;
      const search = this.container.querySelector('.texts-search').value.trim().toLowerCase();
      this.renderedFor = this.tab + '|' + (this.tab === 'slide' ? state.currentIndex : '') + '|' + search;
      this.container.querySelectorAll('.texts-tabs button').forEach(button => {
        button.classList.toggle('is-selected', button.dataset.tab === this.tab);
        button.setAttribute('aria-selected', button.dataset.tab === this.tab ? 'true' : 'false');
      });
      const matches = (where, text) => !search || where.toLowerCase().includes(search) || text.toLowerCase().includes(search);
      let html = '';
      if (this.tab === 'images') {
        html = '<p class="texts-note">' + escapeHtml(ui('images.note')) + '</p>' + imageSwaps.rowsHtml(search);
      } else if (this.tab === 'interface') {
        interfaceTexts.keys().forEach(key => {
          const text = interfaceTexts.template(key);
          if (matches(key, text)) html += this.rowHtml('ui:' + key, key, text, interfaceTexts.isChanged(key));
        });
      } else {
        const saved = slideTexts.saved();
        const sceneIndexes = this.tab === 'slide' ? [state.currentIndex] : scenes.map((scene, index) => index);
        const bySlide = new Map();   // slide name -> [item, its place in the list]: the items are gone through once, not once per slide
        slideTexts.items.forEach((item, itemIndex) => { if (!bySlide.has(item.slideName)) bySlide.set(item.slideName, []); bySlide.get(item.slideName).push([item, itemIndex]); });
        sceneIndexes.forEach(index => {
          const scene = scenes[index];
          if (!scene) return;
          let rows = '';
          (bySlide.get(scene.dataset.name) || []).forEach(([item, itemIndex]) => {
            const where = this.describe(item);
            const text = editableValueOf(item);
            if (matches(where, text)) rows += this.rowHtml('slide:' + itemIndex, where, text, slideTexts.changeOf(item, saved) !== null);
          });
          if (rows && this.tab === 'all') html += '<h4 class="texts-slide-heading"><b>' + escapeHtml(slideNumberText(index)) + '</b>' + escapeHtml(titleOf(scene)) + '</h4>';
          html += rows;
        });
      }
      const list = this.container.querySelector('.texts-list');
      list.innerHTML = html || '<p class="texts-empty">' + escapeHtml(ui('texts.nothingFound')) + '</p>';
      this.fitAllHeights(list);
    },

    /** Every field as high as its text: first all reads, then all writes (one layout instead of one per field). */
    fitAllHeights(list) {
      const fields = Array.from(list.querySelectorAll('textarea'));
      fields.forEach(field => { field.style.height = 'auto'; });
      const heights = fields.map(field => field.scrollHeight);
      fields.forEach((field, index) => { field.style.height = heights[index] + 2 + 'px'; });
    },

    /** One row of the Texts drawer: where the text is, a reset button and its field. */
    rowHtml(id, where, text, isChanged) {
      return '<div class="text-row' + (isChanged ? ' is-changed' : '') + '" data-id="' + escapeHtml(id) + '">' +
        '<div class="text-row-head"><span class="text-row-where">' + escapeHtml(where) + '</span>' +
        '<button class="text-row-reset" title="' + escapeHtml(ui('texts.resetOne')) + '" aria-label="' + escapeHtml(ui('texts.resetOne')) + '">↺</button></div>' +
        '<textarea rows="1" spellcheck="true" aria-label="' + escapeHtml(where) + '">' + escapeHtml(text) + '</textarea></div>';
    },

    /** Where a text is: "Chapter title", "Notes", "Number", or its role on the slide ("Eyebrow", "Title", "Card 2 · Title"). */
    describe(item) {
      if (item.kind === 'title') return ui('texts.kindTitle');
      if (item.kind === 'number') return ui('texts.kindNumber');
      if (item.kind === 'attribute') {
        const kinds = { 'aria-label': 'texts.kindAnimated', 'data-qr': 'texts.kindQrLink', 'data-minutes': 'texts.kindBreakMinutes' };
        return ui(kinds[item.attribute] || 'texts.kindAttribute', { attribute: item.attribute });
      }
      if (item.element.closest('.speaker-notes')) return ui('texts.kindNotes');
      if (item.element.closest('[hidden]')) return ui('texts.kindStepText');
      return textRoleOf(item.element);
    },

    /** The text a row of the drawer edits: an interface key or a slide text item. */
    itemOfRow(row) {
      const [type, id] = row.dataset.id.split(/:(.*)/s);
      return type === 'ui' ? { interfaceKey: id } : { slideItem: slideTexts.items[Number(id)] };
    },

    /** Makes a text field as high as its text. */
    fitHeight(field) {
      field.style.height = 'auto';
      field.style.height = field.scrollHeight + 2 + 'px';
    },

    /** Typing in a field: fits its height and saves it a moment after the last key. */
    onInput(field) {
      if (!field.matches('textarea')) return;
      this.fitHeight(field);
      const row = field.closest('.text-row');
      clearTimeout(this.saveTimers.get(row));
      this.saveTimers.set(row, setTimeout(() => this.saveNow(field), CONFIG.textEditor.saveAfterMs));
    },

    /** Applies and saves what is in the field (a number must be a number). */
    saveNow(field) {
      if (!field || !field.matches || !field.matches('.text-row textarea')) return;
      const row = field.closest('.text-row');
      clearTimeout(this.saveTimers.get(row));
      this.saveTimers.delete(row);
      const target = this.itemOfRow(row);
      runSafely('Texts drawer', () => {
        if (target.interfaceKey) {
          if (field.value === interfaceTexts.template(target.interfaceKey)) return;
          interfaceTexts.set(target.interfaceKey, field.value);
          row.classList.toggle('is-changed', interfaceTexts.isChanged(target.interfaceKey));
          refreshInterfaceTexts();
          return;
        }
        const item = target.slideItem;
        let value = item.kind === 'text' ? field.value.trim() : field.value;
        if (item.kind === 'number') {
          value = parseCountUpValue(value);
          row.classList.toggle('is-invalid', value === null);
          if (value === null) return;
        }
        if (value === editableValueOf(item)) return;
        slideTexts.set(item, value);
        row.classList.toggle('is-changed', value !== originalValueOf(item));
      });
    },

    /** Puts one row's text back to what the file says. */
    resetRow(row) {
      const target = this.itemOfRow(row);
      const field = row.querySelector('textarea');
      if (target.interfaceKey) {
        interfaceTexts.set(target.interfaceKey, interfaceTexts.file()[target.interfaceKey]);
        field.value = interfaceTexts.template(target.interfaceKey);
        refreshInterfaceTexts();
      } else {
        slideTexts.set(target.slideItem, originalValueOf(target.slideItem));
        field.value = originalValueOf(target.slideItem);
      }
      row.classList.remove('is-changed', 'is-invalid');
      this.fitHeight(field);
    },

    /** While a slide text's field has the keyboard, its place on the slide gets a dashed outline (this window only). */
    highlight(field, on) {
      if (!field.matches || !field.matches('.text-row textarea')) return;
      const target = this.itemOfRow(field.closest('.text-row'));
      const item = target.slideItem;
      if (!item || item.kind === 'title' || !item.element) return;
      if (!on) item.element.classList.remove('is-text-target');
      else if (item.element.closest('.scene') === currentScene()) item.element.classList.add('is-text-target');
    },
  };
