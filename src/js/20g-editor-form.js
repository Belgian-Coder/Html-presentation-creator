//@ Section 20g: editorForm, the form view: the start of the object (set-up, views, the cards). Continues in 20g-editor-form-fields.
//@ uses: ui, editor, uiIcon, applyInterfaceTexts, scaleThumbnails, isTouchScreen, editorOutline, plainTextEditable, editorCanvas, editorTouch, playAgain, runSafely, editorLanguages, escapeHtml, scaleThumbnailsNow, editorFind, motion (from 04-texts, 17-editor-core-editor, 03b-icons, 17-editor-layouts, 03-helpers, 17-editor-outline-view, 18-editor-canvas, 20f-editor-touch-start, 03c-interface, 17-editor-languages, 20-editor-find, 05-sync)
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
  const FORM_PRESS = 'button, [role="button"], input[type="checkbox"]';   // (what a press works on by the browser's click)
  const FORM_KEYS = ['data-form-key', 'data-form-list', 'data-form-row', 'data-form-host', 'data-form-fx'];   // (the attributes that say where a field lives in the canvas copy)
  const editorForm = {
    on: false,          // the form shows instead of the slide
    pickedWide: false,  // the form view was picked by hand (it then stays at any size, also when the tablet turns to landscape)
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
    pending: null,      // the write of an effect's changed field that waits for the keyboard to move on (flushPending)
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
      this.plainEditing = plainTextEditable() === 'plaintext-only';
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
      element.addEventListener('pointerdown', event => { this.pressed = event.button === 0 ? this.pressOf(event.target) : null; this.activate(event.target.closest('.editor-form-card')); });   // (a card touched: its slide is the current one)
      element.addEventListener('pointerup', event => this.keepPress(event.target));
      element.addEventListener('pointercancel', () => { this.pressed = null; });
      element.addEventListener('click', event => { if (event.target.closest(FORM_PRESS)) this.pressed = null; }, true);   // (the browser's own click came)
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
      let seenWidth = window.innerWidth;
      window.addEventListener('resize', () => {   // (a turn of the phone: the form goes back to the open slide's card, not to the one the old scroll position now shows)
        if (this.on && !this.pickedWide && window.innerWidth >= 900 && window.innerHeight >= 500 && editor.isOpen()) { seenWidth = window.innerWidth; this.setView(false, false); return; }   // (the form was the phone's: the window grew to desktop size, the slide comes back unless the form was picked there by hand)
        if (!this.on || window.innerWidth === seenWidth) return;
        seenWidth = window.innerWidth;
        if (!this.element.contains(document.activeElement)) requestAnimationFrame(() => requestAnimationFrame(() => this.scrollToCurrent(true)));
      });
      scaleThumbnails(element);   // (the pictures scale again when the form changes width)
      this.drawSwitch();
    },
    /** The editor opens: on a phone in the form view, unless a view was picked in this page already. */
    onOpen() {
      if (!this.chosen) {
        const finger = isTouchScreen();
        const phone = finger && (window.innerWidth < 600 || window.innerHeight < 500);
        if (phone !== this.on) this.setView(phone, false);
      }
      this.drawSwitch();
    },
    /** Switches between the Form view and the Slide view. */
    toggle() { this.setView(!this.on); },
    /** Form view (true) or Slide view (false); `chosen` false: the editor's default, not a pick. */
    setView(form, chosen = true) {
      if (chosen) this.chosen = true;
      if (chosen) this.pickedWide = form;   // (picked by hand, at any size, also on a tablet held upright: it stays when the window turns or changes)
      if (form && editorOutline.on) editorOutline.setView(false);   // (one view in the place of the slide at a time)
      if (!editor.element || form === this.on) { this.drawSwitch(); return; }
      const active = document.activeElement;
      if (active && this.element.contains(active)) active.blur();   // (its words go in first)
      this.flushPending();
      editorCanvas.finishTyping();
      this.on = form;
      this.currentName = '';   // (opening: the form scrolls to the current slide)
      this.element.hidden = !form;
      editor.element.classList.toggle('is-form-view', form);
      if (form) {
        if (editorTouch.compact) editorTouch.closeDrawers();
        this.render();
        playAgain(this.doc, 'is-entering');   // (the cards come in softly)
        if (chosen) this.focusCurrent(!isTouchScreen());   // (the keyboard goes along; a finger gets no screen keyboard by surprise)
      } else {
        requestAnimationFrame(() => { if (editor.isOpen()) editorCanvas.fit(); });
        playAgain(editor.element.querySelector('.editor-canvas'), 'is-entering');   // (the slide fades back in)
        if (chosen) editor.focusRegion(0, true);
      }
      this.drawSwitch();
      runSafely('languages', () => editorLanguages.renderBar());   // (the language note moves to the view on top)
    },
    /** The switch in the status bar says what it switches to. */
    drawSwitch() {
      const button = editor.element && editor.element.querySelector('.editor-form-switch');
      if (!button) return;
      const label = ui(this.on ? 'editor.formEditOnSlide' : 'editor.formEditAsForm');
      button.innerHTML = uiIcon(this.on ? 'square' : 'text') + '<span class="is-long">' + escapeHtml(label) + '</span><span class="is-short">' + escapeHtml(this.on ? ui('editor.formSeeSlide') : label.split(' ').pop().replace(/^./, letter => letter.toUpperCase())) + '</span>';   // (a phone: "See slide" or "Form")
      button.setAttribute('aria-pressed', String(this.on));
    },

    /** The keyboard to the current slide's card: its first field (`field`), else the card itself. True when it went there. */
    focusCurrent(field) {
      const card = this.on && this.currentCard();
      if (!card) return false;
      const first = field && card.element.querySelector('.editor-form-input');
      if (first) { first.focus({ preventScroll: true }); return document.activeElement === first; }
      card.element.tabIndex = -1;
      card.element.focus({ preventScroll: true });
      return document.activeElement === card.element;
    },

    /* ---- The cards ---- */
    /** The card of the current slide, or null. */
    currentCard() { return this.cards.find(card => card.element.classList.contains('is-current')) || null; },
    /** The slide of the file that a card shows. */
    modelOf(card) {
      const scenes = editor.modelScenes(), here = scenes[this.cards.indexOf(card)];   // (by its place first: two slides of a hand-made file can have one name)
      return here && here.getAttribute('data-name') === card.name ? here : scenes.find(scene => scene.getAttribute('data-name') === card.name) || null;
    },
    /** The button of a card at `target` as { control, card, at }: its card and its place among that card's buttons; null: none. */
    pressOf(target) {
      const control = target.closest(FORM_PRESS), card = control && control.closest('.editor-form-card');
      return card ? { control, card, at: Array.from(card.querySelectorAll(FORM_PRESS)).indexOf(control) } : null;
    },
    /** A mouse button let go: when the card was drawn anew under the press (a field left, another slide made current), the browser sends no click; the same button gets it here. */
    keepPress(target) {
      const same = (one, other) => one.textContent === other.textContent && ['data-form', 'data-action', 'data-step', 'data-fx-setting', 'aria-label', 'title'].every(name => one.getAttribute(name) === other.getAttribute(name));
      const pressed = this.pressed, now = pressed && !pressed.control.isConnected && this.pressOf(target);
      if (!now || now.card !== pressed.card || now.at !== pressed.at || !same(now.control, pressed.control)) { if (pressed && !pressed.control.isConnected) this.pressed = null; return; }
      setTimeout(() => { if (this.pressed !== pressed) return; this.pressed = null; if (now.control.isConnected && !now.control.disabled) now.control.click(); }, CONFIG.editor.lostClickMs);   // (a finger: the browser's click still comes)
    },
    /** A card of another slide was touched (a field, a tool, its picture): that slide becomes the current one. */
    activate(element) {
      if (this.activating) return;   // (the keyboard put back in a card that is drawn anew opens no other slide)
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
      element.innerHTML = '<header class="editor-form-head"><div class="editor-form-thumb editor-thumb still-slide" aria-hidden="true" data-form="slide-view" data-ui-title="editor.formThumbTooltip"><div class="editor-thumb-stage"></div></div>' +
        '<p class="editor-form-where"><span id="' + id + '"></span><button class="editor-form-to-slide" data-form="slide-view" data-ui="editor.formToSlide"></button></p></header><div class="editor-form-body"></div>';
      applyInterfaceTexts(element);
      return { name, id, element, drawn: false, visible: false };
    },
    /** The cards for the slides now: those that are there keep their fields; a new slide gets a card. */
    buildCards(scenes) {
      const old = new Map();   // name -> its cards in order (a name used twice has a card for each slide)
      this.cards.forEach(card => old.set(card.name, (old.get(card.name) || []).concat(card)));
      this.cards = scenes.map(model => (old.get(model.getAttribute('data-name')) || []).shift() || this.newCard(model.getAttribute('data-name')));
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
      const title = editorLanguages.titleOf(model) || card.name, where = '<b>' + escapeHtml(ui('editor.formWhere', { number: index + 1, count })) + '</b> · ' + escapeHtml(title);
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
