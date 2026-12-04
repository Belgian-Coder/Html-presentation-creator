//@ Section 20g: editorForm, the form view: all slides as a scrolling document of cards. Closes the EDITOR-ONLY block.
//@ uses: editor, editorCanvas, editorGrid, chartRowsOf, editorFind, editorEffects, editorControls, editorHelp, editorLanguages, escapeHtml, scenes, editorTables, editorTouch, stage (from 17-editor-core, 18-editor-canvas, 20-editor-find, 18-canvas-buttons, 18-canvas-controls, 20e-editor-help, 17-editor-languages, 03-helpers, 02-state, 19c-tables-blocks, 20f-editor-touch)
//@ where: editor-only
  /* ===========================================================================
     20g. FORM VIEW (editorForm; css/13 "Form view")
     The slides as a simple form, for a phone (the view the editor opens in there) and handy on a desktop (View ›
     Form view, or ☰ Form view in the status bar): a scrolling document with one card per slide: a small live picture, the
     slide's name, then one field per text in reading order: the texts the canvas lets you type in
     (editorCanvas.makeTextsEditable), numbers that count up and words kept in an attribute (as the Texts drawer finds
     them), the points of a list (move, add, remove), the cells of a table as a grid, an effect's settings (editorEffects:
     the same controls as the Element tab) and the speaker notes. Example texts show as the field's hint.
       Cards                  every slide has one. Its fields are drawn when it comes near the screen (IntersectionObserver), so
                              a long deck stays fast: from a copy of the slide in the file (formScene) until it is the current slide.
       The current card       follows the canvas selection (the slide list, Find, undo, a tap or a field in a card chooses a slide) and
                              is drawn from the canvas copy. Touching a field or a tool of another card makes its slide the current
                              one first (activate); the card then keeps its fields (adoptKeys) so the caret and the tap stay.
       How a change goes in   a field writes into the canvas copy of the current slide, which goes the canvas's own way into the
                              file (editorCanvas.noteTyping: one undo step per field, written back after a short pause);
                              adding, moving or removing a point is one undo step (editorCanvas.change). The form keeps
                              no state of its own: it is drawn from the slides after every change, so Slide view,
                              undo and the saved file always show the same.
       Moving around          scroll; the slide list drawer works as ever; a tap on a picture: Slide view of that slide. On a phone
                              the field being typed in stays above the keyboard (the editor shrinks to the room above it, js 20f).
     =========================================================================== */
  const FORM_FIELDS = '.editor-form-input, [data-fx-setting], [data-fx-row]';   // (what Enter and the keyboard move between)
  const FORM_KEYS = ['data-form-key', 'data-form-list', 'data-form-row', 'data-form-host', 'data-form-fx'];   // (the attributes that say where a field lives in the canvas copy)
  const editorForm = {
    on: false,          // the form shows instead of the slide
    chosen: false,      // a view was picked in this page (the phone's default is only for the first opening)
    element: null,
    doc: null,          // the document inside it: the cards
    cards: [],          // one per slide, in order: { name, id, index, element, model, scene, drawn, visible, signature, shape, where }
    names: '',          // the slides' names now: the cards are made again when this changes
    lang: '',           // the language the slides show (another one: the cards are drawn anew)
    currentName: '',    // the slide that was current at the last drawing (another one: the form scrolls to it)
    watcher: null,      // IntersectionObserver: a card near the screen draws its fields
    activating: false,  // a card makes its own slide the current one (no scrolling then)
    focusKey: null,     // the field that gets the keyboard after the next drawing (a new point)
    thumbTimer: null,
    labelNumber: 0,
    cardNumber: 0,      // (the ids of the cards: one counter of their own, labelNumber restarts with every card's fields)
    cardId: '',

    /** Once, when the editor is built: the form's box and what it listens to. */
    setUp() {
      const element = this.element = document.createElement('section');
      element.className = 'editor-form';
      element.hidden = true;
      element.setAttribute('aria-label', ui('editor.formView'));
      this.doc = element.appendChild(document.createElement('div'));
      this.doc.className = 'editor-form-doc';
      this.addButton = document.createElement('button');   // (+ New slide, after the last card: the same window as the slide list's)
      this.addButton.className = 'editor-form-new-slide';
      this.addButton.dataset.action = 'add-slide';
      this.addButton.addEventListener('click', () => { const list = editor.modelScenes(); if (list.length) editor.select(list[list.length - 1]); });   // (it sits after the last card: the new slide goes at the end)
      this.addButton.innerHTML = uiIcon('plus') + '<span data-ui="editor.addSlideNew"></span>';
      applyInterfaceTexts(this.addButton);
      Object.assign(this, { cards: [], names: '', currentName: '' });
      this.watcher = typeof IntersectionObserver === 'function' ? new IntersectionObserver(entries => entries.forEach(entry => this.onSeen(entry)), { root: element, rootMargin: '600px 0px' }) : null;
      editor.element.querySelector('.editor-canvas').after(element);
      try { const probe = document.createElement('div'); probe.contentEditable = 'plaintext-only'; this.plainEditing = probe.contentEditable === 'plaintext-only'; } catch (error) { this.plainEditing = false; }
      editor.element.addEventListener('click', event => {
        const button = event.target.closest('[data-form]');
        if (button && editor.element.contains(button) && !button.disabled) this.onButton(button);
      });
      element.addEventListener('input', event => this.onInput(event.target));
      element.addEventListener('change', event => {
        if (event.target.matches('[data-fx-setting]')) this.onEffectChange(event.target);
        else if (event.target.matches('[data-form-chart]')) this.onChartRows(event.target);
      });
      element.addEventListener('focusout', event => { if (event.target.matches('.editor-form-input')) this.onLeave(); });
      element.addEventListener('pointerdown', event => this.activate(event.target.closest('.editor-form-card')));   // (a card touched: its slide is the current one)
      element.addEventListener('focusin', event => {
        this.activate(event.target.closest('.editor-form-card'));
        if (event.target.matches(FORM_FIELDS)) setTimeout(() => this.keepInView(event.target), 320);   // (after the keyboard came up)
      });
      element.addEventListener('keydown', event => this.onKeyDown(event));
      element.addEventListener('paste', event => {   // only plain text comes in; its lines stay lines (a point of a list: one line)
        const input = event.target.closest && event.target.closest('.editor-form-input');
        if (!input || !input.isContentEditable) return;
        event.preventDefault();
        const lines = (event.clipboardData || window.clipboardData).getData('text/plain').split(/\r\n?|\n/).map(line => line.replace(/\s+/g, ' ').trim()).filter(Boolean);
        if (input.closest('.editor-form-row') || lines.length < 2) { document.execCommand('insertText', false, lines.join(' ')); return; }
        lines.forEach((line, index) => {
          if (index) this.insertLineBreak(input);
          document.execCommand('insertText', false, line);
        });
      });
      element.addEventListener('drop', event => { if (event.target.closest && event.target.closest('.editor-form-input')) event.preventDefault(); });
      const keepLater = () => { if (this.on) requestAnimationFrame(() => requestAnimationFrame(() => this.keepInView(document.activeElement))); };
      if (window.visualViewport) window.visualViewport.addEventListener('resize', keepLater);   // the on-screen keyboard came or went
      window.addEventListener('resize', keepLater);
      scaleThumbnails(element);   // (the pictures scale again when the form changes width)
      this.drawSwitch();
    },
    /** The editor opens: on a phone in the form view, unless a view was picked in this page already. */
    onOpen() {
      if (!this.chosen) {
        const finger = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
        const phone = finger && (window.innerWidth < 600 || window.innerHeight < 500);
        if (phone !== this.on) this.setView(phone, false);
      }
      this.drawSwitch();
    },
    toggle() { this.setView(!this.on); },
    /** Form view (true) or Slide view (false); `chosen` false: the editor's default, not a pick. */
    setView(form, chosen = true) {
      if (chosen) this.chosen = true;
      if (!editor.element || form === this.on) { this.drawSwitch(); return; }
      const active = document.activeElement;
      if (active && this.element.contains(active)) active.blur();   // (its words go in first)
      editorCanvas.finishTyping();
      this.on = form;
      this.currentName = '';   // (opening: the form scrolls to the current slide)
      this.element.hidden = !form;
      editor.element.classList.toggle('is-form-view', form);
      if (form) {
        if (editorTouch.compact) editorTouch.closeDrawers();
        this.render();
        playAgain(this.doc, 'is-entering');   // (the cards come in softly)
      } else {
        requestAnimationFrame(() => { if (editor.isOpen()) editorCanvas.fit(); });
        playAgain(editor.element.querySelector('.editor-canvas'), 'is-entering');   // (the slide fades back in)
      }
      this.drawSwitch();
      runSafely('languages', () => editorLanguages.renderBar());   // (the language note moves to the view on top)
    },
    /** The switch in the status bar says what it switches to. */
    drawSwitch() {
      const button = editor.element && editor.element.querySelector('.editor-form-switch');
      if (!button) return;
      const label = ui(this.on ? 'editor.formToSlide' : 'editor.formToForm');
      button.innerHTML = uiIcon(this.on ? 'square' : 'text') + '<span class="is-long">' + escapeHtml(label) + '</span><span class="is-short">' + escapeHtml(label.replace(/\s+\S+$/, '')) + '</span>';   // (a phone: "Form")
      button.setAttribute('aria-pressed', String(this.on));
    },

    /* ---- The cards ---- */
    currentCard() { return this.cards.find(card => card.element.classList.contains('is-current')) || null; },
    /** The slide of the file that a card shows. */
    modelOf(card) { return editor.modelScenes().find(scene => scene.getAttribute('data-name') === card.name) || null; },
    /** A card of another slide was touched (a field, a tool, its picture): that slide becomes the current one. */
    activate(element) {
      const card = element && this.cards.find(item => item.element === element), model = card && this.modelOf(card);
      if (!model || model === editor.selected) return;
      this.activating = true;
      try { editor.select(model); } finally { this.activating = false; }
    },
    /** An empty card (its picture and fields come when it is near the screen). */
    newCard(name) {
      const element = document.createElement('article'), id = 'form-card-' + (++this.cardNumber);
      element.className = 'editor-form-card';
      element.dataset.formSlide = name;
      element.setAttribute('aria-labelledby', id);
      element.innerHTML = '<header class="editor-form-head"><div class="editor-form-thumb editor-thumb still-slide" role="button" tabindex="0" data-form="slide-view" data-ui-title="editor.formThumbTooltip" data-ui-aria-label="editor.formThumbTooltip"><div class="editor-thumb-stage"></div></div>' +
        '<p class="editor-form-where"><span id="' + id + '"></span><button class="editor-form-to-slide" data-form="slide-view" data-ui="editor.formToSlide"></button></p></header><div class="editor-form-body"></div>';
      applyInterfaceTexts(element);
      return { name, id, element, drawn: false, visible: false };
    },
    /** The cards for the slides now: those that are there keep their fields; a new slide gets a card. */
    buildCards(scenes) {
      const old = new Map(this.cards.map(card => [card.name, card]));
      this.cards = scenes.map(model => old.get(model.getAttribute('data-name')) || this.newCard(model.getAttribute('data-name')));
      this.doc.replaceChildren(...this.cards.map(card => card.element), this.addButton);
      if (!this.watcher) return;
      this.watcher.disconnect();   // (watched again: each card says at once whether it is near the screen)
      this.cards.forEach(card => this.watcher.observe(card.element));
    },
    /** A card came near the screen or left it: it draws its fields the first time. */
    onSeen(entry) {
      const card = this.cards.find(item => item.element === entry.target);
      if (!card) return;
      card.visible = entry.isIntersecting;
      if (card.visible && !card.drawn) this.drawCard(card);
    },
    /** A card of the form follows its slide: its name, whether it is the current one, its fields. */
    syncCard(card, model, index, count) {
      const title = model.getAttribute('data-title') || card.name, where = '<b>' + escapeHtml(ui('editor.formWhere', { number: index + 1, count })) + '</b> · ' + escapeHtml(title);
      card.index = index;
      if (card.where !== where) { card.where = where; card.element.querySelector('.editor-form-where > span').innerHTML = where; }
      const current = model === editor.selected;
      card.element.classList.toggle('is-current', current);
      if (current) card.element.setAttribute('aria-current', 'true'); else card.element.removeAttribute('aria-current');
      if (current) {
        Object.assign(card, { model, lang: this.lang });
        if (editorCanvas.scene && editorCanvas.scene.getAttribute('data-name') === card.name) this.fillCard(card, editorCanvas.scene);   // (the canvas shows the slide: while it is being chosen it still shows the one before, and the form is drawn again after)
        this.thumbLater(0);
      } else if (card.model !== model || card.lang !== this.lang || card.revision !== editor.slideChanged.get(model)) {   // (changed in the file, by undo, Find or Replace all, or the language shown changed: drawn anew when it is near the screen)
        Object.assign(card, { model, lang: this.lang, revision: editor.slideChanged.get(model) });
        card.drawn = false;
        if (card.visible || !this.watcher) this.drawCard(card); else card.element.querySelector('.editor-form-body').replaceChildren();
      }
    },
    /** A card that is not the current one: its fields and picture from a copy of the file's slide. */
    drawCard(card) {
      const model = this.modelOf(card);
      if (!model) return;
      const height = card.element.offsetHeight, above = card.element.offsetTop + height <= this.element.scrollTop;
      card.model = model;
      this.fillCard(card, this.formScene(model));
      card.element.querySelector('.editor-thumb-stage').replaceChildren(editorCanvas.stillCopyOf(model, editor.modelAssets()));
      scaleThumbnailsNow(card.element);
      if (above) this.element.scrollTop += card.element.offsetHeight - height;   // (a card above the screen grew: what is read stays where it is)
      if (editorFind.isOpen()) editorFind.paint(true);   // (the matches light in the new fields)
    },
    /** A copy of a slide of the file made the way the canvas makes its copy (language, editable texts), so its fields are the same. */
    formScene(model) {
      const scene = document.importNode(model, true);
      runSafely('language', () => editorLanguages.showOnCanvas(scene));
      editorCanvas.makeTextsEditable(scene);
      return scene;
    },
    /** The current card is drawn from the canvas copy: the form follows the slide as it is now. */
    render() {
      if (!this.on || !this.element || !editor.element) return;
      const scenes = editor.modelScenes(), names = scenes.map(scene => scene.getAttribute('data-name')).join('|');
      this.lang = editorLanguages.code() || '';
      if (names !== this.names) { this.names = names; this.buildCards(scenes); }
      scenes.forEach((model, index) => this.syncCard(this.cards[index], model, index, scenes.length));
      const name = editor.selected ? editor.selected.getAttribute('data-name') : '';
      if (name !== this.currentName) {   // (another slide, not by a touch in the form: the form goes there)
        const first = !this.currentName;
        this.currentName = name;
        if (!this.activating) this.scrollToCurrent(first);
      }
    },
    /** The current card to the top (a short way: smoothly). */
    scrollToCurrent(instant) {
      const card = this.currentCard();
      if (!card) return;
      const at = this.cards.indexOf(card);   // (the cards just above draw their fields first: drawn later, they would grow and push this one down)
      this.cards.slice(Math.max(0, at - 2), at + 1).forEach(one => { if (!one.drawn) this.drawCard(one); });
      const near = Math.abs(card.element.offsetTop - this.element.scrollTop) < this.element.clientHeight * 2;
      card.element.scrollIntoView({ block: 'start', behavior: instant || !near || motion.reduced ? 'auto' : 'smooth' });
    },

    /* ---- What a card shows ---- */
    /** A path of child numbers from `scene` to `element`, as text ("0/2/1"). */
    pathText(element, scene) {
      const path = [];
      for (let node = element; node && node !== scene; node = node.parentElement) path.unshift(Array.prototype.indexOf.call(node.parentElement.children, node));
      return path.join('/');
    },
    /** The element of `scene` (the canvas copy unless said) at a path text, or null. */
    atPath(text, scene = editorCanvas.scene) {
      if (!text || !scene) return null;
      let element = scene;
      String(text).split('/').map(Number).forEach(index => { element = element && element.children[index]; });
      return element && element !== scene ? element : null;
    },
    /** The texts of a slide copy in reading order, grouped: lone fields, items (a card, a column: repeated boxes
        with more than one text), lists (one row per point), tables (a grid of cells), effects with settings. */
    plan(scene) {
      const at = node => this.pathText(node, scene), parts = [];
      scene.querySelectorAll('*').forEach(element => {
        if (element.closest('.slide-footer, .speaker-notes, [data-editor-drawing], [data-fx-runtime], svg, [hidden], script, style, .image-placeholder')) return;   // (a picture place is not a text)
        if (element.getAttribute('contenteditable') === 'true' && !(element.parentElement && element.parentElement.closest('[contenteditable="true"]'))) parts.push({ kind: 't', element });
        else if (element.matches('.count-up') && !element.closest('[data-no-edit]')) parts.push({ kind: 'n', element });
        else if (element.hasAttribute('data-edit-attr') && !element.closest('[data-no-edit]')) parts.push({ kind: 'a', element });
      });
      parts.forEach(part => { part.key = part.kind + ':' + at(part.element); });
      const groups = [], byNode = new Map();
      const groupOf = (node, make) => {
        if (!byNode.has(node)) { const group = make(); group.path = at(node); byNode.set(node, group); groups.push(group); }
        return byNode.get(node);
      };
      const partCount = node => parts.filter(part => node.contains(part.element)).length;
      parts.forEach(part => {
        const element = part.element;
        const cell = element.closest('table td, table th');
        if (cell && scene.contains(cell)) {
          const table = cell.closest('table');
          groupOf(table, () => ({ type: 'table', node: table, parts: [] })).parts.push(part);
          return;
        }
        const item = element.closest('li');
        if (item && scene.contains(item) && item.parentElement.matches('ul, ol')) {
          const group = groupOf(item.parentElement, () => ({ type: 'list', node: item.parentElement, rows: new Map() }));
          if (!group.rows.has(item)) group.rows.set(item, []);
          group.rows.get(item).push(part);
          return;
        }
        // a repeated box (a card, a column, a number with its words): its parent has another child like it
        let box = null;
        for (let node = element.parentElement; node && node !== scene && !box; node = node.parentElement) {
          const twin = Array.from(node.parentElement.children).some(other => other !== node && other.tagName === node.tagName && (other.classList[0] || '') === (node.classList[0] || ''));
          if (twin && !node.matches('.content') && partCount(node) > 1) box = node;
        }
        if (box) { groupOf(box, () => ({ type: 'item', node: box, parts: [] })).parts.push(part); return; }
        groups.push({ type: 'field', part });
      });
      // a picture place (a button) and a chart (its rows) stand where they are in the slide, among the fields
      const placeOf = group => group.type === 'field' ? group.part.element : group.node;
      scene.querySelectorAll('.image-placeholder, figure.chart').forEach(node => {
        if (node.closest('[hidden], [data-editor-drawing]') || (node.matches('.chart') && editorTables.writtenBy(node))) return;
        const group = node.matches('.chart') ? { type: 'chart', node, rows: this.chartRowsText(node), path: at(node) } : { type: 'picture', node, path: at(node) };
        const later = groups.findIndex(other => node.compareDocumentPosition(placeOf(other)) & Node.DOCUMENT_POSITION_FOLLOWING);
        groups.splice(later < 0 ? groups.length : later, 0, group);
      });
      const hosts = [];
      effects.filter(effect => effect.settings && effect.settings.length).forEach(effect => {
        [scene].concat(Array.from(scene.querySelectorAll(effect.selector))).forEach(host => { if (host.matches(effect.selector) && !hosts.includes(host)) hosts.push(host); });
      });
      hosts.sort((one, other) => (one.compareDocumentPosition(other) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
      hosts.forEach(host => {
        const html = runSafely('form view: effect settings', () => editorEffects.sectionHtml(host, true), '');
        if (html) groups.push({ type: 'effect', node: host, html, path: at(host) });
      });
      // what the card shows: drawn anew when any of this changes (a point added, an effect's value)
      const keys = groups.map(group => group.type === 'field' ? group.part.key
        : group.type === 'list' ? 'L:' + group.path + '(' + Array.from(group.rows.entries()).map(([item, row]) => at(item) + '=' + row.map(part => part.key).join('+')).join(';') + ')'
          : group.type === 'effect' ? 'F:' + group.path + '=' + group.html
            : group.type === 'picture' ? 'P:' + group.path
            : group.type === 'chart' ? 'C:' + group.path + '=' + group.rows
            : group.type.charAt(0) + ':' + group.path + '(' + group.parts.map(part => part.key).join('+') + ')');
      keys.push('~' + parts.filter(part => editorTables.writtenBy(part.element)).map(part => part.key).join('+'));   // (which fields a table writes: read-only; drawn anew when a link goes)
      return { groups, keys, at };
    },
    /** What a text is called in the form ("Title", "Eyebrow", "Point 2"). */
    labelOf(part, inItem, first) {
      const element = part.element.matches('[data-editor-wrap]') ? part.element.parentElement : part.element;
      if (part.kind === 'n') return ui('editor.partNumber');
      if (part.kind === 'a' && element.getAttribute('data-edit-attr') === 'data-minutes') return ui('editor.breakMinutes');
      if (element.closest('.eyebrow')) return ui('editor.formEyebrow');
      if (element.closest('cite, .quote-source, .source, .source-note')) return ui('editor.formSource');
      if (element.closest('blockquote, .quote')) return ui('editor.formQuote');
      if (element.closest('.subtitle, .lead, .tagline')) return ui('editor.formSubtitle');
      if (element.closest('figcaption')) return ui('editor.formCaption');
      if (element.matches('time')) return ui('editor.formWhen');
      if (element.matches('h1') || (element.matches('h2') && !inItem)) return ui('editor.partTitle');
      if (inItem) {
        if (element.matches('small')) return ui('editor.formSmall');
        if (element.matches('[class*="label"]')) return ui('editor.formLabel');
        if (element.matches('b, strong, h2, h3, h4, h5, h6') || first) return ui('editor.formCardTitle');
        return ui('editor.formLine');
      }
      if (element.matches('h3, h4, h5, h6')) return ui('editor.partHeading');
      return editorCanvas.partNameOf(element);
    },
    /** The name of an item box ("Card", "Number", else "Item"). */
    itemName(node) {
      if (node.matches('blockquote, .quote')) return ui('editor.formQuote');
      const name = editorCanvas.partNameOf(node);
      return name === ui('editor.partBox') || name === ui('editor.partText') ? ui('editor.formItem') : name;
    },
    /** One field: a text (typed in place, its bold or accent words kept), a number, or an attribute's words. */
    fieldHtml(part, label, options) {
      const shown = !(options && options.hideLabel);
      const id = this.cardId + '-' + (++this.labelNumber);
      const head = shown ? '<span class="editor-form-label" id="' + id + '">' + escapeHtml(label) + '</span>' : '';
      const named = shown ? ' aria-labelledby="' + id + '"' : ' aria-label="' + escapeHtml(label) + '"';
      const key = ' data-form-key="' + escapeHtml(part.key) + '"';
      const fed = !!editorTables.writtenBy(part.element);   // (a table writes it: shown, not typed)
      if (part.kind === 'n') return '<div class="editor-form-field">' + head + '<input class="editor-form-input is-number' + (fed ? ' is-linked' : '') + '" type="text" inputmode="decimal" autocomplete="off" enterkeyhint="next"' + (fed ? ' readonly aria-readonly="true"' : '') + named + key + '></div>';
      if (part.kind === 'a') return '<div class="editor-form-field">' + head + '<input class="editor-form-input" type="text" autocomplete="off" enterkeyhint="next"' + named + key + '></div>';
      return '<div class="editor-form-field">' + head + '<div class="editor-form-input' + (options && options.extraClass ? ' ' + options.extraClass : '') + (fed ? ' is-linked' : '') + '" contenteditable="' + (fed ? 'false' : this.plainEditing ? 'plaintext-only' : 'true') + '"' + (fed ? ' aria-readonly="true"' : '') + ' role="textbox" spellcheck="true" enterkeyhint="' + (options && options.enter || 'next') + '"' + named + key + '></div></div>';
    },
    /** The fields of a card: one group per plan group, then the speaker notes. */
    bodyHtml(plan, card) {
      this.cardId = card.id;
      this.labelNumber = 0;
      let html = '';
      const itemCounts = {}, labelCounts = {}, announced = new Set();
      // "from table X" with Unlink, once above the first group that holds numbers a table writes
      const linkNote = parts => parts.reduce((text, part) => {
        const host = editorTables.writtenBy(part.element);
        if (!host || announced.has(host)) return text;
        announced.add(host);
        return text + '<p class="editor-note editor-form-linked">' + escapeHtml(ui('data.linkedField', { name: host.getAttribute('data-from-table') })) + ' <button type="button" data-form="unlink-table" data-form-host="' + escapeHtml(plan.at(host)) + '"' + ' data-ui="data.unlink"></button></p>';
      }, '');
      plan.groups.forEach(group => {
        html += group.type === 'field' ? linkNote([group.part]) : ['effect', 'picture', 'chart'].includes(group.type) ? '' : linkNote(group.type === 'list' ? Array.from(group.rows.values()).flat() : group.parts);
        if (group.type === 'field') { const label = this.labelOf(group.part, false, false); labelCounts[label] = (labelCounts[label] || 0) + 1; html += this.fieldHtml(group.part, labelCounts[label] > 1 ? label + ' ' + labelCounts[label] : label); return; }   // (a second Subtitle: "Subtitle 2")
        if (group.type === 'item') {
          const name = this.itemName(group.node);
          itemCounts[name] = (itemCounts[name] || 0) + 1;
          const firstText = group.parts.find(part => part.kind === 't');
          html += '<section class="editor-form-group"><h4>' + escapeHtml(name + ' ' + itemCounts[name]) + '</h4>' +
            group.parts.map(part => this.fieldHtml(part, this.labelOf(part, true, part === firstText))).join('') + '</section>';
          return;
        }
        if (group.type === 'list') {
          const rows = Array.from(group.rows.entries());
          html += '<section class="editor-form-group is-list" data-form-list="' + escapeHtml(group.path) + '"><h4 data-ui="editor.formPoints"></h4>';
          rows.forEach(([item, row], rowIndex) => {
            const name = ui('editor.formPoint', { number: rowIndex + 1 });
            const single = row.length === 1 && row[0].kind === 't';
            const firstText = row.find(part => part.kind === 't');
            html += '<div class="editor-form-row" data-form-row="' + escapeHtml(plan.at(item)) + '"><span class="editor-form-row-number" aria-hidden="true">' + (rowIndex + 1) + '</span><div class="editor-form-row-fields">' +
              row.map(part => this.fieldHtml(part, single ? name : this.labelOf(part, true, part === firstText), single ? { hideLabel: true, enter: 'enter' } : null)).join('') + '</div>' +
              '<div class="editor-form-row-tools">' +
              '<button data-form="up" data-ui-title="editor.formMoveUp" data-ui-aria-label="editor.formMoveUp"' + (rowIndex === 0 ? ' disabled' : '') + '>↑</button>' +
              '<button data-form="down" data-ui-title="editor.formMoveDown" data-ui-aria-label="editor.formMoveDown"' + (rowIndex === rows.length - 1 ? ' disabled' : '') + '>↓</button>' +
              '<button data-form="remove" data-ui-title="editor.formRemovePoint" data-ui-aria-label="editor.formRemovePoint"' + '>×</button></div></div>';
          });
          html += '<button class="editor-form-add" data-form="add"' + ' data-ui="editor.formAddPoint"></button></section>';
          return;
        }
        if (group.type === 'table') {
          const rows = Array.from(group.node.rows);
          const columns = Math.max(1, ...rows.map(row => row.cells.length));
          html += '<section class="editor-form-group"><h4 data-ui="editor.partTable"></h4><div class="editor-form-table" style="--columns:' + columns + '">';
          rows.forEach((row, rowIndex) => {
            for (let column = 0; column < columns; column++) {
              const cell = row.cells[column];
              const part = cell && group.parts.find(candidate => cell.contains(candidate.element));
              html += part ? this.fieldHtml(part, ui('editor.formCell', { row: rowIndex + 1, column: column + 1 }), { hideLabel: true, extraClass: cell.tagName === 'TH' ? 'is-cell is-head' : 'is-cell' }) : '<span class="editor-form-cell-empty"></span>';
            }
          });
          html += '</div>';
          // a text of the table outside its cells (its caption): below the grid
          group.parts.filter(part => !rows.some(row => Array.from(row.cells).some(cell => cell.contains(part.element)))).forEach(part => { html += this.fieldHtml(part, this.labelOf(part, false, false)); });
          html += '</section>';
          return;
        }
        if (group.type === 'picture') {   // a place for a picture: the button fills it (the Element tab's "Add a picture here…")
          html += '<button type="button" class="editor-form-add editor-form-picture" data-form="fill-picture" data-form-host="' + escapeHtml(group.path) + '" data-ui="editor.fillPlaceholder"></button>';
          return;
        }
        if (group.type === 'chart') {   // the numbers of a chart: "label: value" per line, or as a grid
          html += '<section class="editor-form-group"><h4 data-ui="editor.sectionChart"></h4><div class="editor-field"><span data-ui="editor.chartRows"></span><textarea rows="5" data-form-chart="' + escapeHtml(group.path) + '">' + escapeHtml(group.rows) +
            '</textarea>' + editorGrid.buttonHtml({ mode: 'pair', flag: '*', min: 1, max: 12 }).replace('data-action="edit-grid"', 'data-form="grid"') + '</div></section>';   // (no element is selected here: the form opens the window itself)
          return;
        }
        html += '<section class="editor-form-group is-effect" data-form-fx="' + escapeHtml(group.path) + '">' + group.html + '</section>';
      });
      if (!plan.groups.length) html += '<p class="editor-note">' + escapeHtml(ui('editor.formNoTexts')) + '</p>';
      return html + '<div class="editor-form-field"><span class="editor-form-label" id="' + card.id + '-notes" data-ui="editor.slideNotes"></span>' +
        '<textarea class="editor-form-input is-notes" rows="5" aria-labelledby="' + card.id + '-notes" data-form-key="notes"></textarea></div>';
    },
    /** The card shows the fields of `scene` (the canvas copy for the current slide, else a copy of the file's): anew when its
        fields changed, else only their values. The field that had the keyboard keeps it (with its caret). */
    fillCard(card, scene) {
      card.scene = scene;
      const plan = this.plan(scene), signature = plan.keys.join(',');
      if (card.drawn && card.signature === signature) { this.refreshValues(card); return; }
      const body = card.element.querySelector('.editor-form-body'), html = this.bodyHtml(plan, card);
      const shape = html.replace(/ data-form-(?:key|list|row|host|fx)="[^"]*"/g, '');   // (the same fields, wherever they sit in the slide)
      const adopt = card.drawn && card.shape === shape;
      const active = document.activeElement;
      const key = adopt ? null : this.focusKey || (active && body.contains(active) && active.dataset.formKey) || null;
      const caret = key && !this.focusKey ? this.caretOf(active) : null;
      if (adopt) this.adoptKeys(body, html);
      else {
        body.innerHTML = html;
        applyInterfaceTexts(body);
        body.querySelectorAll('.is-effect').forEach(group => { editorHelp.markHelp(group); runSafely('form view: effect controls', () => editorControls.upgrade(group)); });   // (the Element tab's controls)
      }
      card.drawn = true;
      card.signature = signature;
      card.shape = shape;
      this.keyEffects(body);
      this.refreshValues(card, true);
      const again = key && body.querySelector('[data-form-key="' + CSS.escape(key) + '"]');
      if (again) {
        again.focus({ preventScroll: true });
        this.setCaret(again, this.focusKey ? null : caret);
        this.keepInView(again);
      }
      this.focusKey = null;
    },
    /** The card keeps its fields but the slide's copy changed (a slide made current): each field takes its new place (the canvas path). */
    adoptKeys(body, html) {
      const fresh = document.createElement('div');
      fresh.innerHTML = html;
      const marked = root => Array.from(root.querySelectorAll('[data-form-key]:not([data-fx-setting], [data-fx-row], [data-form-key^="F:"]), [data-form-list], [data-form-row], [data-form-host], [data-form-fx]'));
      const now = marked(body);
      marked(fresh).forEach((source, at) => FORM_KEYS.forEach(name => { if (source.hasAttribute(name)) now[at].setAttribute(name, source.getAttribute(name)); }));
    },
    /** An effect's fields are found again after a drawing: each setting and each cell of a row by its place (effect, setting, row, cell). */
    keyEffects(body) {
      body.querySelectorAll('[data-form-fx]').forEach(section => {
        section.querySelectorAll('[data-fx-setting]').forEach(input => { input.dataset.formKey = 'F:' + section.dataset.formFx + ':' + input.dataset.fxSetting; });
        section.querySelectorAll('[data-fx-row]').forEach(input => {
          const setting = input.closest('.editor-field').querySelector('[data-fx-setting]').dataset.fxSetting;
          input.dataset.formKey = 'F:' + section.dataset.formFx + ':' + setting + '#' + input.dataset.fxRow + '.' + input.dataset.fxCell;
        });
        section.querySelectorAll('input, select, button, textarea, [tabindex="0"]').forEach((control, at) => { if (!control.dataset.formKey) control.dataset.formKey = 'F:' + section.dataset.formFx + ':control' + at; });   // (sliders, stepper buttons, help dots: the keyboard stays on them after a drawing)
      });
    },
    /** Each field shows what the card's slide holds now (not the one being typed in). `all`: also that one. */
    refreshValues(card, all) {
      const active = document.activeElement;
      card.element.querySelectorAll('[data-form-key]').forEach(input => {
        const key = input.dataset.formKey;
        if (key.startsWith('F:')) return;   // (an effect's fields: drawn anew with the card when a value changes)
        if (!all && input === active && editorCanvas.typingRecorded) return;
        if (key === 'notes') {
          const text = editor.notesToText(card.scene);
          if (input.value.split('\n').map(line => line.trim()).filter(Boolean).join('\n') !== text) input.value = text;
          return;
        }
        const target = this.atPath(key.slice(2), card.scene);
        if (!target) return;
        if (key[0] === 'n') { const value = target.getAttribute('data-to') || '0'; if (input.value !== value) input.value = value; input.removeAttribute('aria-invalid'); return; }
        if (key[0] === 'a') { const value = target.getAttribute(target.getAttribute('data-edit-attr')) || ''; if (input.value !== value) input.value = value; return; }
        const words = target.textContent.replace(/\s+/g, ' ').trim();
        const sample = !!words && editorTools.isSampleElement(target);
        input.setAttribute('data-placeholder', sample ? words : ui('editor.typeHere'));
        input.sampleHtml = sample ? target.innerHTML : null;   // (a field emptied again: the example text comes back)
        const html = words && !sample ? this.shownHtml(target) : '';
        if (this.fieldHtmlOf(input) !== html) input.innerHTML = this.ownMarked(html);
      });
    },
    /** The words of a canvas text for its field: its own markup (bold, accent words), without the canvas's marks. */
    shownHtml(target) {
      const copy = target.cloneNode(true);
      copy.querySelectorAll('[contenteditable="true"], [spellcheck]').forEach(element => { element.removeAttribute('contenteditable'); element.removeAttribute('spellcheck'); });
      copy.querySelectorAll('.is-editor-selected').forEach(element => element.classList.remove('is-editor-selected'));
      return copy.innerHTML;
    },
    /** The same markup with each element marked as the text's own (data-form-own): what the browser adds while you
        type (a font tag, a span with the style of deleted words) has no mark, and fieldHtmlOf leaves it out. */
    ownMarked(html) {
      const template = document.createElement('template');
      template.innerHTML = html;
      template.content.querySelectorAll('*').forEach(element => element.setAttribute('data-form-own', ''));
      return template.innerHTML;
    },
    /** What a text field holds, tidied: only the text's own markup (and line breaks), no line break at the very end. */
    fieldHtmlOf(input) {
      const copy = input.cloneNode(true);
      Array.from(copy.querySelectorAll('*')).reverse().forEach(element => {   // (inner ones first)
        if (element.tagName === 'DIV' || element.tagName === 'P') element.replaceWith(document.createElement('br'), ...element.childNodes);
        else if (element.tagName !== 'BR' && !element.hasAttribute('data-form-own')) element.replaceWith(...element.childNodes);
      });
      copy.querySelectorAll('[data-form-own]').forEach(element => element.removeAttribute('data-form-own'));
      while (copy.lastChild && ((copy.lastChild.nodeType === Node.ELEMENT_NODE && copy.lastChild.tagName === 'BR') || (copy.lastChild.nodeType === Node.TEXT_NODE && !copy.lastChild.nodeValue))) copy.lastChild.remove();
      while (copy.firstChild && copy.firstChild.nodeType === Node.ELEMENT_NODE && copy.firstChild.tagName === 'BR') copy.firstChild.remove();
      return copy.textContent.trim() ? copy.innerHTML : '';
    },
    /** The small picture of the current slide: a still copy of the canvas slide as it is now (soon: `ms` later). */
    thumbLater(ms = 150) {
      clearTimeout(this.thumbTimer);
      this.thumbTimer = setTimeout(() => this.drawThumb(), ms);
    },
    drawThumb() {
      clearTimeout(this.thumbTimer);
      const card = this.currentCard();
      if (!card || !editorCanvas.scene) return;
      const copy = editorCanvas.scene.cloneNode(true);
      copy.querySelectorAll('[contenteditable]').forEach(element => element.removeAttribute('contenteditable'));
      copy.querySelectorAll('[data-editor-empty]').forEach(element => element.removeAttribute('data-editor-empty'));
      copy.querySelectorAll('.is-editor-selected').forEach(element => element.classList.remove('is-editor-selected'));
      copy.querySelectorAll('[id]').forEach(element => element.removeAttribute('id'));
      copy.querySelectorAll('video').forEach(video => { video.removeAttribute('autoplay'); video.muted = true; });
      copy.inert = true;
      card.element.querySelector('.editor-thumb-stage').replaceChildren(copy);
      scaleThumbnailsNow(card.element);
    },

    /* ---- Typing in the form ---- */
    /** A field changed: its value goes into the canvas slide (the canvas's typing path takes it to the file). */
    onInput(input) {
      const key = input.dataset && input.dataset.formKey;
      if (!key || key.startsWith('F:') || !editorCanvas.scene || !input.closest('.editor-form-card.is-current')) return;
      if (key === 'notes') {
        editor.textToNotes(editorCanvas.scene, input.value);
        editorCanvas.noteTyping(editorCanvas.scene.querySelector(':scope > .speaker-notes'));
        return;
      }
      const target = this.atPath(key.slice(2));
      if (!target) return;
      if (key[0] === 'n') {
        const value = parseCountUpValue(input.value);
        input.setAttribute('aria-invalid', String(value === null));
        input.title = value === null ? ui('editor.formBadNumber') : '';
        if (value === null) return;
        writeTextItem({ kind: 'number', element: target }, value);
      } else if (key[0] === 'a') {
        writeTextItem({ kind: 'attribute', attribute: target.getAttribute('data-edit-attr'), element: target }, input.value.trim());
      } else {
        const html = this.fieldHtmlOf(input);
        target.innerHTML = html || input.sampleHtml || '';   // (emptied: an example text comes back, a real text is gone)
        target.classList.remove('is-sample-text');
        target.removeAttribute('data-editor-sample');
        if (!html && input.innerHTML) input.innerHTML = '';   // (only a line break left: the hint shows again)
      }
      editorCanvas.noteTyping(target);
      if (key[0] === 't' && !this.fieldHtmlOf(input) && input.sampleHtml) target.setAttribute('data-sample', '');   // (the example came back: an example again)
      this.thumbLater();
    },
    /** A field gave up the keyboard: its typing is one undo step, written into the file now. */
    onLeave() {
      editorCanvas.finishTyping();
      // the panel and the form show the slide as it is now (a number that was no number: the slide's again; the panel's
      // speaker notes); after the keyboard moved on, so the field it went to keeps it when the form is drawn anew
      setTimeout(() => { if (this.on && editor.isOpen()) editor.renderPanel(); }, 0);
      this.thumbLater(0);
    },
    /** Enter: the next field (in a point of a list: a new point after it); Shift+Enter: a new line in the text. */
    onKeyDown(event) {
      const input = event.target;
      if (input.matches('.editor-form-thumb') && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); this.setView(false); return; }
      if (!input.matches('.editor-form-input') || event.isComposing || event.keyCode === 229) return;   // (typing with an input method: left alone)
      if (input.isContentEditable && (event.ctrlKey || event.metaKey) && ['b', 'i', 'u'].includes(event.key.toLowerCase())) { event.preventDefault(); return; }   // (bold and the like: Slide view)
      if (event.key !== 'Enter' || input.matches('textarea')) return;
      event.preventDefault();
      if (event.shiftKey && input.isContentEditable) { this.insertLineBreak(input); return; }
      const row = input.closest('.editor-form-row');
      if (row && input.isContentEditable && row.querySelectorAll('.editor-form-input').length === 1) {
        this.addPoint(row.closest('[data-form-list]').dataset.formList, row.dataset.formRow);
        return;
      }
      const usable = field => !field.disabled && !field.hidden;
      const fields = Array.from(this.element.querySelectorAll(FORM_FIELDS)).filter(usable);
      let next = fields[fields.indexOf(input) + 1];
      const after = !next && this.cards[this.cards.indexOf(this.cards.find(card => card.element.contains(input))) + 1];   // (the end of a card: the first field of the next one)
      if (after) { if (!after.drawn) this.drawCard(after); next = Array.from(after.element.querySelectorAll(FORM_FIELDS)).find(usable); }
      if (next) next.focus(); else input.blur();
    },
    /** A line break at the caret (a second one at the very end, so the new line shows). */
    insertLineBreak(input) {
      const selection = window.getSelection();
      if (!selection.rangeCount || !input.contains(selection.anchorNode)) return;
      const range = selection.getRangeAt(0);
      range.deleteContents();
      const lineBreak = document.createElement('br');
      range.insertNode(lineBreak);
      let after = lineBreak.nextSibling;
      while (after && after.nodeType === Node.TEXT_NODE && !after.nodeValue) after = after.nextSibling;
      if (!after) lineBreak.after(document.createElement('br'));
      range.setStartAfter(lineBreak);
      range.collapse(true);
      selection.removeAllRanges();
      selection.addRange(range);
      this.onInput(input);
    },
    /** An effect's field changed: written by its setting once the keyboard has moved on (the form is then drawn anew). */
    onEffectChange(input) {
      const hostPath = input.closest('[data-form-fx]') && input.closest('[data-form-fx]').dataset.formFx;
      const label = input.closest('.editor-field');
      setTimeout(() => {
        const host = this.on && this.atPath(hostPath);
        if (!host) return;
        editor.nextLabel = label ? historyLabel((label.querySelector('span') || label).textContent) : null;
        try { editorEffects.apply(input, host); } finally { editor.nextLabel = null; }
      }, 0);
    },

    /** A chart's rows as the text of the Element tab's Rows field ("label: value" per line, "*" before a highlighted one). */
    chartRowsText(figure) { return chartRowsOf(figure).map(row => (row.highlight ? '*' : '') + row.label + ': ' + row.valueText).join('\n'); },
    /** The rows field of a chart was changed (typed, or by the grid window): the chart is redrawn, one undo step. */
    onChartRows(input) {
      this.activate(input.closest('.editor-form-card'));   // its own slide first (a touch on another card made that one current)
      const figure = this.on && this.atPath(input.dataset.formChart);
      if (figure && figure.matches('figure.chart')) this.pointChange(historyLabel(ui('editor.chartRows')), () => editorCanvas.writeChartRows(figure, input.value));
    },

    /* ---- The points of a list ---- */
    /** A button of the form (its card is the current one: touching it made it so). */
    onButton(button) {
      const what = button.dataset.form;
      if (what === 'toggle') this.toggle();
      else if (what === 'slide-view') this.setView(false);
      else if (what === 'unlink-table') {   // the element that follows a table: its link goes, its numbers stay
        const path = button.dataset.formHost || (button.closest('[data-form-fx]') || { dataset: {} }).dataset.formFx;
        const target = path ? this.atPath(path) : null;
        editorTables.unlinkHost(target && target.closest ? target.closest('[data-from-table]') : null);
      }
      else if (what === 'grid') editorGrid.open(button);
      else if (what === 'fill-picture') editorCanvas.fillPlaceholder(this.atPath(button.dataset.formHost));
      else if (what === 'add') this.addPoint(button.closest('[data-form-list]').dataset.formList, null);
      else if (what === 'up' || what === 'down' || what === 'remove') this.changePoint(what, button.closest('[data-form-list]').dataset.formList, button.closest('.editor-form-row').dataset.formRow);
    },
    /** After Insert: the keyboard goes to the first field of the new element (its words selected), shown above the keyboard. */
    focusInserted(element) {
      if (!this.on || !element) return;
      this.render();
      const card = this.currentCard(), field = card && Array.from(card.element.querySelectorAll('[data-form-key]')).find(input => {
        const key = input.dataset.formKey;
        if (key === 'notes' || key.startsWith('F:')) return false;
        const target = this.atPath(key.slice(2));
        return !!target && (target === element || element.contains(target));
      });
      if (!field) return;   // (the field of the new element: in the current card)
      field.focus({ preventScroll: true });
      if (field.isContentEditable) { const range = document.createRange(); range.selectNodeContents(field); const selection = window.getSelection(); selection.removeAllRanges(); selection.addRange(range); }
      else if (field.select) field.select();
      this.keepInView(field);
    },
    /** The points of a list on the canvas. */
    pointsOf(list) { return Array.from(list.children).filter(child => child.matches('li')); },
    /** When each place in the list appears (its click step, its order): a point that moves takes the place's. */
    placesOf(list) { return this.pointsOf(list).map(item => ({ step: item.getAttribute('data-reveal-step'), order: item.style.getPropertyValue('--order') })); },
    givePlaces(list, places) {
      this.pointsOf(list).forEach((item, index) => {
        const place = places[index];
        if (!place) return;
        if (place.step === null) item.removeAttribute('data-reveal-step'); else item.setAttribute('data-reveal-step', place.step);
        if (place.order === '') item.style.removeProperty('--order'); else item.style.setProperty('--order', place.order);
        if (item.getAttribute('style') === '') item.removeAttribute('style');
      });
    },
    /** The blank text before a node (its line break and indent), or null. */
    gapBefore(node) {
      const gap = node.previousSibling;
      return gap && gap.nodeType === Node.TEXT_NODE && !gap.nodeValue.trim() ? gap : null;
    },
    /** One undo step named `label` that changes the canvas slide; the form is drawn anew. */
    pointChange(label, work) {
      editor.nextLabel = label;
      try { editorCanvas.change(work, { rerender: true }); } finally { editor.nextLabel = null; }
    },
    /** + Add point (or Enter in a point): a copy of the point after it, its first text only "Point n" (an example text:
        the field shows it as its hint, typing replaces it); the places keep when they appear (the new last place one
        click or one step later); the keyboard goes to it. */
    addPoint(listPath, afterPath) {
      const list = this.atPath(listPath);
      if (!list) return;
      const points = this.pointsOf(list);
      const after = (afterPath && this.atPath(afterPath)) || points[points.length - 1];
      if (!after) return;
      this.pointChange(ui('editor.formHistoryAdd'), () => {
        const places = this.placesOf(list), last = places[places.length - 1];
        const copy = editorCanvas.freshCopy(after);   // (no comment, review ids or glide name of the point it copies)
        editorLanguages.restoreFromCanvas(copy);   // (a translation shown: the copy holds the original words, not the shown ones)
        [copy, ...copy.querySelectorAll('*')].forEach(node => Array.from(node.attributes).filter(attribute => /^data-tr-/.test(attribute.name)).forEach(attribute => node.removeAttribute(attribute.name)));   // (a new point has no translation yet)
        const gap = this.gapBefore(after);
        after.after(copy);
        if (gap) copy.before(document.createTextNode(gap.nodeValue));
        const words = ui('editor.newPoint', { number: points.indexOf(after) + 2 });
        const first = copy.matches('[contenteditable="true"]') ? copy : copy.querySelector('[contenteditable="true"]');
        if (first) first.textContent = words;   // (its small print or bold words go: a new point starts plain)
        const step = parseInt(last.step, 10), order = parseFloat(last.order);
        places.push({ step: Number.isFinite(step) ? String(step + 1) : null, order: Number.isFinite(order) ? String(order + 1) : '' });
        this.givePlaces(list, places);
        this.focusKey = first ? 't:' + this.pathText(first, editorCanvas.scene) : null;
      });
    },
    /** ↑ ↓ × of a point: moved one place (the places keep when they appear), or removed (never the last one). */
    changePoint(what, listPath, itemPath) {
      const list = this.atPath(listPath), item = this.atPath(itemPath);
      if (!list || !item) return;
      const points = this.pointsOf(list), index = points.indexOf(item);
      if (what === 'remove' && points.length < 2) { showToast(ui('editor.formLastPoint')); return; }
      const other = what === 'up' ? points[index - 1] : what === 'down' ? points[index + 1] : null;
      if (what !== 'remove' && !other) return;
      this.pointChange(ui(what === 'remove' ? 'editor.formHistoryRemove' : 'editor.formHistoryMove'), () => {
        const places = this.placesOf(list);
        if (what === 'remove') {
          const gap = this.gapBefore(item);
          if (gap) gap.remove();
          item.remove();
        } else {
          const [upper, lower] = what === 'up' ? [other, item] : [item, other];   // the lower one goes before the upper one
          const gap = this.gapBefore(lower);
          upper.before(lower);
          if (gap) lower.after(gap);
        }
        this.givePlaces(list, places);
      });
    },

    /* ---- Keyboard and caret ---- */
    /** Where the caret is in a field: [start, end] in characters (null: not in it). */
    caretOf(input) {
      if (!input) return null;
      if (input.matches('input, textarea')) { try { return [input.selectionStart, input.selectionEnd]; } catch (error) { return null; } }
      const selection = window.getSelection();
      if (!selection.rangeCount || !input.contains(selection.anchorNode)) return null;
      const range = selection.getRangeAt(0), before = document.createRange();
      before.selectNodeContents(input);
      before.setEnd(range.startContainer, range.startOffset);
      const start = before.toString().length;
      return [start, start + range.toString().length];
    },
    /** Puts the caret back ([start, end]; null: at the end). */
    setCaret(input, caret) {
      if (input.matches('input, textarea')) {
        const end = input.value.length;
        try { input.setSelectionRange(caret ? Math.min(caret[0], end) : end, caret ? Math.min(caret[1], end) : end); } catch (error) { /* (a field without a caret) */ }
        return;
      }
      if (!input.isContentEditable) return;
      const pointAt = offset => {
        const walker = document.createTreeWalker(input, NodeFilter.SHOW_TEXT);
        let left = offset;
        while (walker.nextNode()) {
          const length = walker.currentNode.nodeValue.length;
          if (left <= length) return [walker.currentNode, left];
          left -= length;
        }
        return [input, input.childNodes.length];
      };
      const total = input.textContent.length;
      const [startNode, startOffset] = pointAt(caret ? Math.min(caret[0], total) : total);
      const [endNode, endOffset] = pointAt(caret ? Math.min(caret[1], total) : total);
      const range = document.createRange();
      range.setStart(startNode, startOffset);
      range.setEnd(endNode, endOffset);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
    },
    /** The field with the keyboard (and its name above it) inside the visible part of the form, above the keyboard. */
    keepInView(input) {
      if (!this.on || !input || !input.closest || !this.element.contains(input) || document.activeElement !== input) return;
      const view = this.element.getBoundingClientRect(), top = view.top + 8, bottom = view.bottom - 8;
      const row = (input.closest('.editor-form-field, .editor-field') || input).getBoundingClientRect(), box = input.getBoundingClientRect();
      if (row.height > bottom - top) { this.element.scrollTop += box.top - top; return; }   // (taller than the room: the field's top)
      if (row.top < top) this.element.scrollTop -= top - row.top;
      else if (row.bottom > bottom) this.element.scrollTop += row.bottom - bottom;
    },
  };
/* EDITOR-ONLY-END */
