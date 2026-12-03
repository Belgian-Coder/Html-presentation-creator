//@ Section 22b: reviewMode, the comment bar of a review copy.
//@ uses: escapeHtml, deck, showToast, stage, currentScene, storage, DECK_ID, DEFAULT_TITLE (from 03-helpers, 02-state, 05-sync, 13-settings)
//@ where: shared
  /* ===========================================================================
     22b. REVIEW COPY (round 23B)
     File › Save a copy for review makes a copy that presents as usual (no editor, no presenter view, no speaker notes,
     no data tables) and carries data-review on #deck (data-review-of: the id of the presentation it came from). It adds a
     small bar: Comments (a window to write a short comment on the slide, with a click on the slide to pin it to a spot)
     and Download my comments (a small .json file). The reviewer's name is asked once. The comments stay in this
     browser (localStorage, per copy) until they are downloaded. The editor's Import review comments… reads the file.
     A comment names its place by the words of the element (tag, first words, which one of those): the editor finds it
     again in its own file, whatever the page did to it while it played.
     =========================================================================== */
  const reviewMode = {
    comments: [],        // this reviewer's comments: { id, slide, title, x, y, target, text, at } (x, y: percent of the slide, or null)
    reviewer: '',        // the name, asked once
    placing: null,       // the spot just clicked while the window is open: { x, y, target }
    draft: '',           // the comment being typed (kept when the window is drawn again)
    bar: null, panel: null, pins: null,

    isOn() { return deck.hasAttribute('data-review'); },
    storageKey(part) { return DECK_ID + '-review.' + part; },
    /** The words that name an element: its picture's name or alt text, else its text, in one line of up to 60 characters. */
    textOf(element) { return String(element.getAttribute('data-asset') || element.getAttribute('alt') || element.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60); },
    /** The elements of a slide that a place can name: one tag and one text, without the parts the page adds while it plays. */
    candidates(scene, tag, text) { return Array.from(scene.querySelectorAll(tag)).filter(element => !element.closest('[data-fx-runtime], .review-pins') && this.textOf(element) === text); },
    /** { tag, text, nth } for the element under a click (the nearest one with words or a picture name), or null. */
    describe(scene, start) {
      let element = start && start.nodeType === 1 ? start : null;
      const runtime = element && element.closest('[data-fx-runtime]');
      if (runtime && runtime.parentElement) element = runtime.parentElement;
      const ided = !!scene.querySelector('[data-rid]');   // (a copy made with ids: the place is the nearest element that has one)
      while (element && element !== scene && !(ided ? element.hasAttribute('data-rid') : this.textOf(element))) element = element.parentElement;
      if (!element || element === scene || !scene.contains(element)) return null;
      const tag = element.localName, text = this.textOf(element), rid = element.getAttribute('data-rid');
      const place = { tag, text, nth: Math.max(0, this.candidates(scene, tag, text).indexOf(element)) };
      if (rid) place.rid = rid;   // (stable: the same element whatever was moved, renamed or reworded since)
      return place;
    },
    /** The element a place names in `scene` (this page's or the editor's file), or null. A place with an id is found by the id alone
        (a deleted element is not guessed from its words); a place from an older copy, or in a file without ids, is found by its tag, words and number. */
    findElement(scene, target) {
      if (target && typeof target.rid === 'string' && scene.querySelector('[data-rid]')) return /^[\w-]{1,20}$/.test(target.rid) ? Array.from(scene.querySelectorAll('[data-rid="' + target.rid + '"]')).find(element => !element.closest('[data-fx-runtime], .review-pins')) || null : null;
      if (!target || typeof target.tag !== 'string' || typeof target.text !== 'string' || !/^[a-z][a-z0-9-]*$/i.test(target.tag)) return null;
      const found = this.candidates(scene, target.tag, target.text);
      return found[Math.min(Math.max(0, Number(target.nth) || 0), found.length - 1)] || null;
    },

    /** Starts the review bar in a review copy (and nothing else in other files). */
    start() {
      if (!this.isOn() || sync.isAudience) return;
      const saved = storage.read(this.storageKey('comments'));
      this.comments = (Array.isArray(saved) ? saved : []).filter(item => item && typeof item.text === 'string' && typeof item.slide === 'string');
      const name = storage.read(this.storageKey('name'));
      this.reviewer = typeof name === 'string' ? name : '';
      this.bar = document.createElement('div');
      this.bar.className = 'review-bar';
      this.bar.setAttribute('role', 'toolbar');
      this.bar.innerHTML = '<span class="review-badge"></span><button type="button" class="review-open" aria-expanded="false" aria-controls="reviewPanel"></button><button type="button" class="review-download"></button>';
      this.bar.querySelector('.review-badge').textContent = ui('review.badge');
      const download = this.bar.querySelector('.review-download');
      download.textContent = ui('review.download');
      download.title = ui('review.downloadTooltip');
      download.addEventListener('click', () => this.download());
      this.bar.querySelector('.review-open').addEventListener('click', () => this.toggle());
      this.panel = document.createElement('div');
      this.panel.className = 'review-panel';
      this.panel.id = 'reviewPanel';
      this.panel.setAttribute('role', 'dialog');
      this.panel.hidden = true;
      this.panel.addEventListener('click', event => this.onPanelClick(event));
      this.panel.addEventListener('keydown', event => this.onPanelKey(event));   // (typing here never turns the slides)
      this.panel.addEventListener('input', event => { if (event.target.matches('textarea')) this.draft = event.target.value; });
      this.pins = document.createElement('div');
      this.pins.className = 'review-pins';
      this.pins.addEventListener('click', event => { if (event.target.closest('.review-pin')) this.show(); });
      deck.append(this.bar, this.panel);
      stage.appendChild(this.pins);
      stage.addEventListener('pointerdown', event => this.onStagePointer(event), true);
      stage.addEventListener('keydown', event => this.onPickKey(event), true);
      document.addEventListener('keydown', event => { if (event.key === 'Escape' && this.isOpen() && !this.picking && !event.defaultPrevented) { event.preventDefault(); event.stopPropagation(); this.hide(); } }, true);   // (Esc closes the window also while the focus is on the slide)
      window.addEventListener('resize', () => { if (this.isOpen()) this.placePanel(); });
      new MutationObserver(() => this.slideChanged()).observe(deck, { attributes: true, attributeFilter: ['data-slide'] });
      this.refresh();
    },
    slideName() { const scene = currentScene(); return scene ? scene.dataset.name : ''; },
    onThisSlide() { const name = this.slideName(); return this.comments.filter(item => item.slide === name); },
    isOpen() { return !!this.panel && !this.panel.hidden; },
    toggle() { if (this.isOpen()) this.hide(); else this.show(); },
    /** The window sits just under the bar, however many rows the bar wraps to (on a phone the Download button is on the second row). */
    placePanel() {
      if (!this.bar || !this.panel) return;
      const box = deck.getBoundingClientRect();
      let top = Math.max(56, Math.round(this.bar.getBoundingClientRect().bottom - box.top + 8)), max = '';
      const below = Math.round(stage.getBoundingClientRect().bottom - box.top + 8);   // (an upright phone: the room under the slide, so the slide stays free to click)
      if (window.innerWidth < 600 && box.height - 8 - below >= 170) { top = below; max = (box.height - 8 - below) + 'px'; }   // (a phone: under the slide, over the controls bar while it is open)
      this.panel.style.setProperty('--review-panel-top', top + 'px');
      if (max) this.panel.style.setProperty('--review-panel-max', max); else this.panel.style.removeProperty('--review-panel-max');
    },
    show() {
      this.panel.hidden = false;
      this.bar.querySelector('.review-open').setAttribute('aria-expanded', 'true');
      this.placePanel();
      this.refresh();
      const field = this.panel.querySelector('textarea, input');
      if (field) field.focus();
    },
    hide() {
      this.stopPicking();
      this.panel.hidden = true;
      this.placing = null;
      this.bar.querySelector('.review-open').setAttribute('aria-expanded', 'false');
      this.refresh();
      deck.focus();
    },
    slideChanged() { this.stopPicking(); this.placing = null; this.refresh(); },
    /* ---- Keyboard placement (round 26B): an element picker. The elements of the slide that a place can name become tab stops;
       Tab (or the arrow keys) moves between them, Enter pins the comment to the one in focus, Esc stops. ---- */
    picking: null,       // while picking: [[element, its tabindex before]]
    /** The elements of this slide a place can name, as the slide shows them now: the innermost ones with words, and pictures. */
    pickable(scene) {
      return Array.from(scene.querySelectorAll('*')).filter(element => {
        if (element.closest('[data-fx-runtime], .review-pins, aside, script, style, template, svg') || !this.textOf(element)) return false;
        if (Array.from(element.children).some(child => !child.closest('svg') && this.textOf(child))) return false;
        const rect = element.getBoundingClientRect(), style = getComputedStyle(element);
        return rect.width >= 2 && rect.height >= 2 && style.visibility !== 'hidden' && Number(style.opacity) > 0;
      });
    },
    startPicking() {
      const scene = currentScene(), list = scene ? this.pickable(scene) : [];
      if (!list.length) { showToast(ui('review.pickEmpty')); return; }
      this.stopPicking();
      this.picking = list.map(element => [element, element.getAttribute('tabindex')]);
      list.forEach(element => { element.setAttribute('tabindex', '0'); element.setAttribute('data-review-pick', ''); });
      showToast(ui('review.pickHint'));
      list[0].focus();
    },
    stopPicking() {
      if (!this.picking) return;
      this.picking.forEach(([element, before]) => { element.removeAttribute('data-review-pick'); if (before === null) element.removeAttribute('tabindex'); else element.setAttribute('tabindex', before); });
      this.picking = null;
    },
    /** Keys while picking (the stage, capture): arrows and Tab move, Enter pins, Esc stops; nothing turns the slide. */
    onPickKey(event) {
      if (!this.picking || !event.target.closest || !event.target.closest('[data-review-pick]')) return;
      const list = this.picking.map(entry => entry[0]), at = list.indexOf(event.target.closest('[data-review-pick]'));
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); this.stopPicking(); const open = this.bar.querySelector('.review-open'); if (open) open.focus(); }
      else if (event.key === 'Enter' && at >= 0) { event.preventDefault(); event.stopPropagation(); this.pinElement(list[at]); }
      else if (step && at >= 0) { event.preventDefault(); event.stopPropagation(); list[(at + step + list.length) % list.length].focus(); }
      else if (event.key !== 'Tab') event.stopPropagation();   // (any other key: the slide does not turn while a place is chosen)
    },
    /** Pins the comment to the middle of an element (the same place as a click on it). */
    pinElement(element) {
      const box = stage.getBoundingClientRect(), rect = element.getBoundingClientRect(), scene = currentScene();
      if (!scene || !box.width || !box.height) return;
      const percent = (value, size) => Math.min(100, Math.max(0, Math.round(value / size * 1000) / 10));
      this.placing = { x: percent(rect.left + rect.width / 2 - box.left, box.width), y: percent(rect.top + rect.height / 2 - box.top, box.height), target: this.describe(scene, element) };
      this.stopPicking();
      this.refresh();
      const field = this.panel.querySelector('textarea');
      if (field) field.focus();
    },
    /** A click on the slide while the window is open: the spot (percent of the slide) and the element there. */
    onStagePointer(event) {
      if (!this.isOpen() || !this.reviewer || event.target.closest('.review-pin')) return;
      const box = stage.getBoundingClientRect(), scene = currentScene();
      if (!scene || !box.width || !box.height) return;
      const x = Math.round((event.clientX - box.left) / box.width * 1000) / 10, y = Math.round((event.clientY - box.top) / box.height * 1000) / 10;
      if (x < 0 || x > 100 || y < 0 || y > 100) return;
      this.placing = { x, y, target: this.describe(scene, event.target) };
      event.stopPropagation();   // (pinning on a link, agenda item or quiz answer must not also press it)
      stage.addEventListener('click', click => {   // (only the click of this press: a later one, after a swipe that had none, goes through)
        if (click.timeStamp - event.timeStamp > 1000) return;
        click.stopPropagation(); click.preventDefault();
      }, { capture: true, once: true });
      this.refresh();
    },
    onPanelKey(event) {
      event.stopPropagation();
      if (event.key === 'Escape') { event.preventDefault(); this.hide(); return; }
      if (event.key === 'Enter' && event.target.matches('.review-name-field')) { event.preventDefault(); this.setName(event.target.value); }
      if (event.key === 'Enter' && event.ctrlKey && event.target.matches('textarea')) { event.preventDefault(); this.add(); }
    },
    onPanelClick(event) {
      const button = event.target.closest('button');
      if (!button) return;
      if (button.classList.contains('review-close')) this.hide();
      else if (button.classList.contains('review-name-ok')) this.setName(this.panel.querySelector('.review-name-field').value);
      else if (button.classList.contains('review-name-change')) { this.reviewer = ''; this.refresh(); const field = this.panel.querySelector('.review-name-field'); if (field) { field.value = ''; field.focus(); } }
      else if (button.classList.contains('review-add')) this.add();
      else if (button.classList.contains('review-pick')) this.startPicking();
      else if (button.dataset.remove) this.remove(button.dataset.remove);
    },
    setName(value) {
      const name = String(value || '').replace(/\s+/g, ' ').trim().slice(0, 40);
      if (!name) { showToast(ui('review.noName')); return; }
      this.reviewer = name;
      storage.write(this.storageKey('name'), name);
      this.refresh();
      const field = this.panel.querySelector('textarea');
      if (field) field.focus();
    },
    /** A new comment on this slide (pinned where the slide was clicked, if it was). */
    add() {
      const text = this.draft.replace(/\s+/g, ' ').trim().slice(0, 300), scene = currentScene();
      if (!this.reviewer) { showToast(ui('review.noName')); return; }
      if (!text || !scene) { showToast(ui('review.empty')); return; }
      const place = this.placing;
      this.comments.push({ id: this.newId(), slide: scene.dataset.name, title: scene.getAttribute('data-title') || scene.dataset.name, x: place ? place.x : null, y: place ? place.y : null, target: place ? place.target : null, text, at: new Date().toISOString() });
      this.placing = null;
      this.draft = '';
      this.save();
      this.refresh();
      showToast(ui('review.added'));
      const field = this.panel.querySelector('textarea');
      if (field) field.focus();
    },
    remove(id) {
      this.comments = this.comments.filter(item => item.id !== id);
      this.save();
      this.refresh();
    },
    /** An id no other comment has (it tells a comment apart when the same file is imported twice). */
    newId() { return 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); },
    save() { storage.write(this.storageKey('comments'), this.comments); },
    /** Draws the count, the pins of this slide and (when open) the window. */
    refresh() {
      if (!this.bar) return;
      const here = this.onThisSlide();
      this.bar.querySelector('.review-open').textContent = ui('review.open', { count: this.comments.length });
      this.bar.querySelector('.review-open').title = ui('review.openTooltip');
      this.pins.innerHTML = here.map((item, at) => item.x === null || item.x === undefined ? '' :
        '<button type="button" class="review-pin" style="left:' + Number(item.x) + '%;top:' + Number(item.y) + '%" aria-label="' + escapeHtml(ui('review.pinLabel', { number: at + 1, text: item.text })) + '" title="' + escapeHtml(item.text) + '">' + (at + 1) + '</button>').join('') +
        (this.placing ? '<span class="review-pin is-new" style="left:' + this.placing.x + '%;top:' + this.placing.y + '%" aria-hidden="true">+</span>' : '');
      if (this.isOpen()) this.drawPanel(here);
    },
    drawPanel(here) {
      const number = Math.max(0, scenes.indexOf(currentScene())) + 1;
      this.panel.setAttribute('aria-label', ui('review.panelTitle', { number }));
      const form = this.reviewer ?
        '<label>' + escapeHtml(ui('review.commentLabel')) + '<textarea rows="3" maxlength="300" placeholder="' + escapeHtml(ui('review.commentPlaceholder')) + '"></textarea></label>' +
        '<div><button type="button" class="review-add">' + escapeHtml(ui('review.add')) + '</button> <button type="button" class="review-pick" title="' + escapeHtml(ui('review.pickHint')) + '">' + escapeHtml(ui('review.pick')) + '</button></div>' +
        '<p class="review-hint">' + escapeHtml(ui(this.placing ? 'review.pinSet' : 'review.pinHint')) + '</p>' +
        '<p>' + escapeHtml(ui('review.reviewer', { name: this.reviewer })) + ' <button type="button" class="review-name-change">' + escapeHtml(ui('review.changeName')) + '</button></p>' :   // (the field and Add first: on a short phone screen both stay in view)
        '<label>' + escapeHtml(ui('review.nameLabel')) + '<input class="review-name-field" maxlength="40" autocomplete="name"></label><p class="review-hint">' + escapeHtml(ui('review.nameHint')) + '</p>' +
        '<div><button type="button" class="review-name-ok">' + escapeHtml(ui('review.nameOk')) + '</button></div>';
      this.panel.innerHTML = '<div class="review-panel-head"><b>' + escapeHtml(ui('review.panelTitle', { number })) + '</b><button type="button" class="review-close" aria-label="' + escapeHtml(ui('review.close')) + '">×</button></div>' + form +
        '<h4>' + escapeHtml(ui('review.thisSlide')) + '</h4>' +
        (here.length ? '<ul class="review-list">' + here.map((item, at) => '<li><b>' + (at + 1) + '</b><span>' + escapeHtml(item.text) + '</span><button type="button" data-remove="' + escapeHtml(item.id) + '">' + escapeHtml(ui('review.delete')) + '</button>' +
          (item.x === null || item.x === undefined ? '<small>' + escapeHtml(ui('review.wholeSlide')) + '</small>' : '') + '</li>').join('') + '</ul>' : '<p class="review-hint">' + escapeHtml(ui('review.none')) + '</p>');
      const field = this.panel.querySelector('textarea');
      if (field) field.value = this.draft;
    },
    /** The comments as a small file: { type, version, deck, title, copy, reviewer, saved, comments }. */
    download() {
      if (!this.comments.length) { showToast(ui('review.nothing')); return; }
      const slug = text => String(text || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
      const data = { type: 'deck-review-comments', version: 1, deck: deck.getAttribute('data-review-of') || '', title: DEFAULT_TITLE, copy: DECK_ID, reviewer: this.reviewer, saved: new Date().toISOString(), comments: this.comments };
      const fileName = (slug(DEFAULT_TITLE) || 'presentation') + '-comments' + (slug(this.reviewer) ? '-' + slug(this.reviewer) : '') + '.json';
      downloadFile(fileName, JSON.stringify(data, null, 2), 'application/json');
      showToast(ui('review.downloaded', { file: fileName }));
    },
  };

