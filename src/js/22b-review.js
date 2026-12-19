//@ Section 22b: reviewMode, the comment bar of a review copy.
//@ uses: CONFIG, deck, stage, scenes, DEFAULT_TITLE, DECK_ID, currentScene, storage, escapeHtml, showToast, dropToasts, ui, sync, downloadFile, fitStageToWindow, fileSlug, fileStem, outputStem (from 01-config, 02-state, 03-helpers, 03c-interface, 04-texts, 05-sync, 13-files-import, 21-audience-window)
//@ where: shared
  /* ===========================================================================
     22b. REVIEW COPY
     File › Save a copy for review makes a copy that presents as usual (no editor, no presenter view, no speaker notes,
     no data tables) and carries data-review on #deck (data-review-of: the id of the presentation it came from). It adds a
     small bar: Comments (a window to write a short comment on the slide, with a click on the slide to pin it to a spot)
     and Download my comments (a small .json file). The reviewer's name is asked once. The comments stay in this
     browser (localStorage, per copy) until they are downloaded. The editor's Import review comments… reads the file.
     A comment names its place by the words of the element (tag, first words, which one of those): the editor finds it
     again in its own file, whatever the page did to it while it played.
     =========================================================================== */
  const reviewMode = {
    comments: [],        // the comments written in this browser: { id, slide, title, x, y, target, text, reviewer, at } (x, y: percent of the slide, or null)
    reviewer: '',        // the name (optional: a comment without one is Anonymous)
    naming: false,       // the name field is open (the person pressed Add your name)
    sent: new Set(),     // the ids of the comments that were in a downloaded file
    placing: null,       // the spot just clicked while the window is open: { x, y, target }
    draft: '',           // the comment being typed (kept when the window is drawn again)
    bar: null, panel: null, pins: null, tip: null, tipDone: false,

    /** True in a copy for review; storageKey: the key of a part of the review kept in this browser. */
    isOn() { return deck.hasAttribute('data-review'); },
    /** The storage key of one kept part of this review. */
    storageKey(part) { return DECK_ID + '-review.' + part; },
    /** The words that name an element: its picture's name or alt text, else its text, in one line of up to 60 characters. */
    /** A comment's words as typed: line breaks kept (at most one empty line), other runs of spaces made one, at most 300 characters. */
    cleanText(value) { return String(value || '').replace(/\r\n?/g, '\n').replace(/[^\S\n]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, 300); },
    /** The short text that finds an element again: its picture name, alt text or words (60 letters). */
    textOf(element) { return String(element.getAttribute('data-asset') || element.getAttribute('alt') || element.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60); },
    /** The elements of a slide that a place can name: one tag and one text, without the parts the page adds while it plays. */
    candidates(scene, tag, text) { return Array.from(scene.querySelectorAll(tag)).filter(element => !element.closest('[data-fx-runtime], .review-pins') && this.textOf(element) === text); },
    /** The tags of words inside a line (a pin goes to the line that holds them). */
    INLINE: /^(a|abbr|b|cite|code|em|i|kbd|mark|q|s|small|span|strong|sub|sup|u)$/,
    /** { tag, text, nth } for the element under a click (the nearest one with words or a picture name), or null. */
    describe(scene, start) {
      let element = start && start.nodeType === 1 ? start : null;
      const runtime = element && element.closest('[data-fx-runtime]');
      if (runtime && runtime.parentElement) element = runtime.parentElement;
      const ided = !!scene.querySelector('[data-rid]');   // (a copy made with ids: the place is the nearest element that has one)
      const named = node => (ided ? node.hasAttribute('data-rid') : !!this.textOf(node));
      const nearest = node => { while (node && node !== scene && !named(node)) node = node.parentElement; return node; };
      element = nearest(element);
      while (element && element !== scene && this.INLINE.test(element.localName)) {   // (a word in a heading names the heading: the comment is about the line, not about one styled word)
        const block = nearest(element.parentElement);
        if (!block || block === scene) break;
        element = block;
      }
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
      this.loadSaved();
      this.buildBar();
      this.buildPanel();
      this.buildPins();
      this.buildTip();
      deck.append(this.bar, this.tip, this.panel);
      stage.appendChild(this.pins);
      stage.addEventListener('pointerdown', event => this.onStagePointer(event), true);
      stage.addEventListener('keydown', event => this.onPickKey(event), true);
      document.addEventListener('keydown', event => { if (event.key === 'Escape' && this.isOpen() && !this.picking && !event.defaultPrevented) { event.preventDefault(); event.stopPropagation(); this.hide(); } }, true);   // (Esc closes the window also while the focus is on the slide)
      window.addEventListener('resize', () => { if (this.isOpen()) this.placePanel(); this.drawPins(this.onThisSlide()); });   // (the pins only: a new window would take the focus from the field while a phone's keyboard opens)
      new MutationObserver(() => this.slideChanged()).observe(deck, { attributes: true, attributeFilter: ['data-slide'] });
      let idle = deck.classList.contains('is-idle');
      new MutationObserver(() => { const now = deck.classList.contains('is-idle'); if (now !== idle) { idle = now; if (this.isOpen()) this.placePanel(); } }).observe(deck, { attributes: true, attributeFilter: ['class'] });   // (the controls bar hides or returns: the slide's size changes, so the lifted slide is placed again)
      if (window.ResizeObserver) new ResizeObserver(() => this.markBarBottom()).observe(this.bar);   // (a message shows under the bar, however many rows it wraps to)
      this.markBarBottom();
      this.refresh();
    },
    /** Reads the comments, the reviewer name and the ids already sent from this browser. */
    loadSaved() {
      const saved = storage.read(this.storageKey('comments'));
      this.comments = (Array.isArray(saved) ? saved : []).filter(item => item && typeof item.text === 'string' && typeof item.slide === 'string');
      const name = storage.read(this.storageKey('name'));
      this.reviewer = typeof name === 'string' ? name : '';
      const sent = storage.read(this.storageKey('sent'));
      this.sent = new Set(Array.isArray(sent) ? sent.filter(id => typeof id === 'string') : []);
    },
    /** Makes the bar: the badge, the open button and the download button. */
    buildBar() {
      this.bar = document.createElement('div');
      this.bar.className = 'review-bar';
      this.bar.setAttribute('role', 'region');   // (a landmark: the badge and its buttons belong to a named region)
      this.bar.setAttribute('aria-label', ui('review.badge'));
      this.bar.innerHTML = '<span class="review-badge"></span><button type="button" class="review-open" aria-expanded="false" aria-controls="reviewPanel"></button><button type="button" class="review-download"></button>';
      this.bar.querySelector('.review-badge').textContent = ui('review.badge');
      const download = this.bar.querySelector('.review-download');
      download.innerHTML = '<span class="is-long"></span><span class="is-short"></span>';   // (a phone shows the short word, so the bar stays one row)
      download.querySelector('.is-long').textContent = ui('review.download');
      download.querySelector('.is-short').textContent = ui('review.downloadShort');
      download.title = ui('review.downloadTooltip');
      download.addEventListener('click', () => this.download());
      this.bar.querySelector('.review-open').addEventListener('click', () => this.toggle());
    },
    /** Makes the comment panel (hidden until opened). */
    buildPanel() {
      this.panel = document.createElement('div');
      this.panel.className = 'review-panel';
      this.panel.id = 'reviewPanel';
      this.panel.setAttribute('role', 'dialog');
      this.panel.hidden = true;
      this.panel.addEventListener('click', event => this.onPanelClick(event));
      this.panel.addEventListener('keydown', event => this.onPanelKey(event));   // (typing here never turns the slides)
      this.panel.addEventListener('input', event => { if (event.target.matches('textarea')) this.draft = event.target.value; });
    },
    /** Makes the one-time line under the bar that says how to comment (shown until the first comment or the first time the window opens). */
    buildTip() {
      this.tip = document.createElement('p');
      this.tip.className = 'review-tip';
      this.tip.setAttribute('role', 'region');
      this.tip.setAttribute('aria-label', ui('review.tipLabel'));
      this.tip.innerHTML = '<span></span><button type="button" class="review-tip-x"></button>';
      this.tip.querySelector('button').addEventListener('click', () => { this.tipDone = true; this.drawTip(); });   // (the × puts the line away for the rest of the visit)
    },
    /** Shows the tip line only while nothing has been commented and the window has not been opened. */
    drawTip() {
      if (!this.tip) return;
      this.tip.firstChild.textContent = ui(this.touch() ? 'review.tipTouch' : 'review.tip');
      const x = this.tip.querySelector('button');
      x.textContent = '×';
      x.setAttribute('aria-label', ui('review.close'));
      this.tip.hidden = this.tipDone || !!this.comments.length || this.isOpen();
      if (!this.tip.hidden && !this.tipTimer && innerHeight < 500) this.tipTimer = setTimeout(() => { this.tipDone = true; this.drawTip(); }, CONFIG.reviewTipMs);   // (round 306: a phone lying down: the line covers the slide's top, so it goes by itself)
      if (this.isOpen()) this.tipDone = true;
    },
    /** Makes the layer that holds the pins on the slide. */
    buildPins() {
      this.pins = document.createElement('div');
      this.pins.className = 'review-pins';
      this.pins.addEventListener('click', event => { if (event.target.closest('.review-pin')) this.show(); });
    },
    /** Tells the page where the bar ends (--review-bar-bottom on #deck): the messages start under it, never over the count or Download. */
    markBarBottom() {
      if (!this.bar) return;
      const bottom = this.bar.getBoundingClientRect().bottom - deck.getBoundingClientRect().top;
      if (bottom > 0) deck.style.setProperty('--review-bar-bottom', Math.round(bottom + 8) + 'px');
    },
    /** The slide on show, its comments, the comment window. */
    slideName() { const scene = currentScene(); return scene ? scene.dataset.name : ''; },
    /** The comments of the slide on screen. */
    onThisSlide() { const name = this.slideName(); return this.comments.filter(item => item.slide === name); },
    /** True when the comment panel is open. */
    isOpen() { return !!this.panel && !this.panel.hidden; },
    /** Opens the comment panel, or closes it when it is open. */
    toggle() { if (this.isOpen()) this.hide(); else this.show(); },
    /** The window never hides the slide where it can help it: beside the slide when there is room on a side (under the bar, however
        many rows the bar wraps to), else in the room under the slide, else as a sheet at the bottom of the screen. */
    placePanel() {
      if (!this.bar || !this.panel) return;
      deck.style.removeProperty('--review-stage-top');
      deck.style.removeProperty('--review-stage-left');   // (measured where the slide sits when centred)
      deck.style.removeProperty('--review-shrink');
      const box = deck.getBoundingClientRect(), slide = stage.getBoundingClientRect(), gap = 10, least = 280;
      const right = box.right - slide.right, left = slide.left - box.left, below = Math.round(slide.bottom - box.top + 8);
      const set = (name, value) => { if (value === '') this.panel.style.removeProperty(name); else this.panel.style.setProperty(name, value); };
      let top = Math.max(56, Math.round(this.bar.getBoundingClientRect().bottom - box.top + 8)), max = '', side = '', width = '', sheet = false, edge = false, lift = 0, fit = null;
      if (box.width >= 900 && !this.panel.hidden) { side = gap + 'px'; width = 'calc(340px * var(--review-zoom, 1))'; max = 'calc(100% - ' + (top + 76) + 'px)'; }   // (a wide screen: the window floats over the slide's right side; the slide keeps its size and place)
      else if (right >= least + 2 * gap) { side = gap + 'px'; width = Math.min(340, Math.floor(right - 2 * gap)) + 'px'; }
      else if (left >= least + 2 * gap) { side = Math.ceil(box.width - left + gap) + 'px'; width = Math.min(340, Math.floor(left - 2 * gap)) + 'px'; }
      else if (box.height - 8 - below >= 170) {
        top = below; max = (box.height - below) + 'px'; sheet = box.width < 600;
        const barBottom = Math.round(this.bar.getBoundingClientRect().bottom - box.top + 8), centre = Math.round(slide.top - box.top + slide.height / 2);
        if (sheet && barBottom + slide.height / 2 < centre) { fit = { barBottom, height: slide.height, centre }; lift = 2 * (barBottom + Math.round(slide.height / 2)); top = Math.round(barBottom + slide.height + 8); max = (box.height - top) + 'px'; }   // (an upright phone: the slide moves up under the bar, so the comments get the room it leaves)
      }   // (an upright phone: under the slide; narrow: a full-width sheet up to the slide, the controls bar steps aside)
      else if (box.width >= 600 && box.height < 500) { side = gap + 'px'; width = Math.min(380, Math.round(box.width * 0.45)) + 'px'; max = (box.height - top - gap) + 'px'; edge = Math.floor(box.width - parseFloat(width) - 2 * gap); }   // (round 306: a phone lying down: a side sheet as high as the room under the bar, the slide at the left edge beside it)
      else { sheet = true; lift = Math.round(box.height - Math.min(box.height * 0.42, 380)); lift = Math.max(lift, 2 * Math.round(top + slide.height / 2)); }   // (a sheet over the lower part: the slide moves up into the free band above it, never higher than the bar's bottom)
      this.panel.classList.toggle('is-sheet', sheet);
      if (lift && !this.panel.hidden) deck.style.setProperty('--review-stage-top', Math.round(lift / 2) + 'px');
      if (edge && !this.panel.hidden) {   // (the slide shrinks to the room left of the sheet when it is wider, and sits at the left edge: never under the sheet)
        const shrink = Math.min(1, Math.floor(edge / slide.width * 1000) / 1000);
        if (shrink < 1) deck.style.setProperty('--review-shrink', String(shrink));
        deck.style.setProperty('--review-stage-left', (gap + Math.floor(slide.width * shrink) / 2) + 'px');
      }
      deck.classList.toggle('has-review-sheet', (sheet || edge) && !this.panel.hidden);
      set('--review-panel-top', top + 'px');
      set('--review-panel-max', max);
      set('--review-panel-right', side);
      set('--review-panel-width', width);
      if (fit && !this.panel.hidden) {   // (the slide sits in the middle of the band between the bar and the window, as the window is now)
        const bandTop = fit.barBottom, bandBottom = box.height - this.panel.getBoundingClientRect().height, middle = Math.round((bandTop + bandBottom) / 2);
        if (bandBottom - bandTop >= fit.height && middle < fit.centre) deck.style.setProperty('--review-stage-top', middle + 'px');
      }
    },
    /** Opens the comment panel and puts the focus in its field. */
    show() {
      this.panel.hidden = false;
      this.bar.querySelector('.review-open').setAttribute('aria-expanded', 'true');
      this.placePanel();
      this.refresh();
      this.placePanel();   // (again: the window's height is known now)
      const field = this.panel.querySelector('textarea, input');
      if (field && !this.touch()) field.focus();   // (a finger: no keyboard until the field is tapped, it would cover the slide)
    },
    /** Closes the comment panel. */
    hide() {
      this.stopPicking();
      this.panel.hidden = true;
      deck.classList.remove('has-review-sheet');
      deck.style.removeProperty('--review-stage-top');
      deck.style.removeProperty('--review-stage-left');
      deck.style.removeProperty('--review-shrink');
      this.placing = null;
      const open = this.bar.querySelector('.review-open');
      open.setAttribute('aria-expanded', 'false');
      this.refresh();
      open.focus();   // (the keyboard goes back to the button that opened it)
    },
    /** Another slide: stops picking a place and draws its pins. */
    slideChanged() { this.stopPicking(); this.placing = null; dropToasts(); this.refresh(); },   // ("Comment added." is about the slide left: it never stays over the next one's title)
    /* ---- Keyboard placement: an element picker. The elements of the slide that a place can name become tab stops;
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
    /** Lets the reviewer pick the element a comment is about. */
    startPicking() {
      const scene = currentScene(), list = scene ? this.pickable(scene) : [];
      if (!list.length) { showToast(ui('review.pickEmpty')); return; }
      this.stopPicking();
      this.picking = list.map(element => [element, element.getAttribute('tabindex')]);
      list.forEach(element => { element.setAttribute('tabindex', '0'); element.setAttribute('data-review-pick', ''); });
      showToast(ui(this.touch() ? 'review.pickHintTouch' : 'review.pickHint'));
      list[0].focus();
    },
    /** Ends picking an element. */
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
      if (field && !this.touch()) field.focus();
    },
    /** A click on the slide while the window is open: the spot (percent of the slide) and the element there. */
    onStagePointer(event) {
      if (!this.isOpen() || event.target.closest('.review-pin')) return;
      const box = stage.getBoundingClientRect(), scene = currentScene();
      if (!scene || !box.width || !box.height) return;
      const x = Math.round((event.clientX - box.left) / box.width * 1000) / 10, y = Math.round((event.clientY - box.top) / box.height * 1000) / 10;
      if (x < 0 || x > 100 || y < 0 || y > 100) return;
      this.placing = { x, y, target: this.withOffset(scene, this.describe(scene, event.target), event.clientX, event.clientY) };
      event.stopPropagation();   // (pinning on a link, agenda item or quiz answer must not also press it)
      stage.addEventListener('click', click => {   // (only the click of this press: a later one, after a swipe that had none, goes through)
        if (click.timeStamp - event.timeStamp > 1000) return;
        click.stopPropagation(); click.preventDefault();
      }, { capture: true, once: true });
      this.refresh();
      stage.addEventListener('pointerup', () => { const field = this.panel.querySelector('textarea'); if (field && !this.touch()) setTimeout(() => field.focus({ preventScroll: true })); }, { once: true });   // (after the press: the keyboard goes to the comment, so what is typed next is not lost)
    },
    /** Round 298: a place with the spot clicked inside its element (dx, dy: 0 to 1 of the element's box), so the pin sits where the reviewer clicked whatever the window's size; the place itself still names the element (rid first). */
    withOffset(scene, target, clientX, clientY) {
      const element = target && this.findElement(scene, target), rect = element && element.getBoundingClientRect();
      if (!rect || !rect.width || !rect.height) return target;
      const part = (value, from, size) => Math.round(Math.min(1, Math.max(0, (value - from) / size)) * 1000) / 1000;
      return Object.assign({}, target, { dx: part(clientX, rect.left, rect.width), dy: part(clientY, rect.top, rect.height) });
    },
    /** True on a touch screen: the hints say tap, not click or Tab. */
    touch() { return isTouchScreen(); },
    /** Keys inside the comment panel: Esc closes it, Enter in the name field goes on. */
    onPanelKey(event) {
      event.stopPropagation();
      if (event.key === 'Escape') { event.preventDefault(); this.hide(); return; }
      if (event.key === 'Enter' && event.target.matches('.review-name-field')) { event.preventDefault(); this.setName(event.target.value); }
      if (event.key === 'Enter' && event.ctrlKey && event.target.matches('textarea')) { event.preventDefault(); this.add(); }
    },
    /** A press in the panel: close, set or change the name, add a comment, pick a spot or remove a comment. */
    onPanelClick(event) {
      const button = event.target.closest('button');
      if (!button) return;
      if (button.classList.contains('review-close')) this.hide();
      else if (button.classList.contains('review-name-ok')) this.setName(this.panel.querySelector('.review-name-field').value);
      else if (button.classList.contains('review-name-change')) { this.reviewer = ''; this.naming = true; this.refresh(); const field = this.panel.querySelector('.review-name-field'); if (field) { field.value = ''; field.focus(); } }
      else if (button.classList.contains('review-add')) this.add();
      else if (button.classList.contains('review-pick')) this.startPicking();
      else if (button.dataset.remove) this.remove(button.dataset.remove);
    },
    /** Keeps the reviewer's name (one line, at most 40 characters); an empty name keeps the comments anonymous. */
    setName(value) {
      const name = String(value || '').replace(/\s+/g, ' ').trim().slice(0, 40);
      this.reviewer = name;
      this.naming = false;
      storage.write(this.storageKey('name'), name);
      this.refresh();
      const field = this.panel.querySelector('textarea');
      if (field && !this.touch()) field.focus();
    },
    /** A new comment on this slide (pinned where the slide was clicked, if it was). */
    add() {
      const text = this.cleanText(this.draft), scene = currentScene();
      if (!text || !scene) { showToast(ui('review.empty')); return; }
      const place = this.placing;
      this.comments.push({ id: this.newId(), slide: scene.dataset.name, title: scene.getAttribute('data-title') || scene.dataset.name, x: place ? place.x : null, y: place ? place.y : null, target: place ? place.target : null, text, reviewer: this.reviewer, at: new Date().toISOString() });   // (the name goes with each comment: two reviewers on one computer each sign their own)
      this.placing = null;
      this.draft = '';
      this.save();
      this.refresh();
      showToast(ui('review.added'));
      const field = this.panel.querySelector('textarea');
      if (field && !this.touch()) field.focus();
    },
    /** Deletes comment `id`; the message has Undo, which puts it back in its place. */
    remove(id) {
      const at = this.comments.findIndex(item => item.id === id);
      if (at < 0) return;
      const [gone] = this.comments.splice(at, 1);
      this.save();
      this.refresh();
      showToast(ui('review.deleted'), null, { label: ui('review.undo'), run: () => this.restore(gone, at) });
    },
    /** Puts a deleted comment back at place `at` (Undo of Delete). */
    restore(item, at) {
      if (this.comments.some(other => other.id === item.id)) return;
      this.comments.splice(Math.min(at, this.comments.length), 0, item);
      this.save();
      this.refresh();
      showToast(ui('review.restored'));
    },
    /** An id no other comment has (it tells a comment apart when the same file is imported twice). */
    newId() { return 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); },
    /** Keeps the comments in this browser. */
    save() { storage.write(this.storageKey('comments'), this.comments); },
    /** Draws the count, the pins of this slide and (when open) the window. */
    refresh() {
      if (!this.bar) return;
      const here = this.onThisSlide(), count = this.comments.length, unsent = this.comments.filter(item => !this.sent.has(item.id)).length;
      const open = this.bar.querySelector('.review-open'), full = ui(!count ? 'review.open' : unsent ? 'review.openUnsent' : 'review.openSent', { count, unsent });   // (not sent yet until Download)
      open.innerHTML = '<span class="is-long"></span><span class="is-short"></span>';   // (a phone shows "Comments 1" with a dot while some are not sent: the full words stay as the button's name)
      open.querySelector('.is-long').textContent = full;
      open.querySelector('.is-short').textContent = ui(count ? 'review.openShort' : 'review.open', { count });
      open.querySelector('.is-short').classList.toggle('has-unsent', unsent > 0 && count > 0);
      open.setAttribute('aria-label', count ? ui('review.openName', { short: ui('review.openShort', { count }), state: unsent ? ui('review.openNameUnsent', { unsent }) : ui('review.openNameSent') }) : full);   // (the name starts with the visible words: WCAG 2.5.3)
      this.bar.querySelector('.review-open').title = ui('review.openTooltip');
      const download = this.bar.querySelector('.review-download');
      download.classList.toggle('is-primary', unsent > 0 && count > 0);   // (round 265: Download my comments is the main button once there is a comment to save)
      download.setAttribute('aria-disabled', String(!count));   // (round 298: nothing to download yet: greyed, and its tooltip says why; a press still says so)
      download.title = ui(count ? 'review.downloadTooltip' : 'review.downloadFirst');
      this.drawPins(here);
      if (this.isOpen()) this.drawPanel(here);
      this.drawTip();
    },
    /** Where an element's words end on screen: the last line box of its last text, or null (a picture, no words). */
    textEnd(element) {
      const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
      let last = null;
      for (let node = walker.nextNode(); node; node = walker.nextNode()) if (node.nodeValue.trim()) last = node;
      if (!last) return null;
      const range = document.createRange();
      range.selectNodeContents(last);
      const rects = Array.from(range.getClientRects()).filter(rect => rect.width > 0 && rect.height > 0);
      return rects.length ? rects[rects.length - 1] : null;
    },
    /** The pins of this slide: a small marker just after the last word of the element a comment names (beside its words, not over
        them; a picture: its top right corner), else at the spot that was clicked. */
    drawPins(here) {
      if (!this.pins) return;
      const scene = currentScene(), box = stage.getBoundingClientRect();
      const percent = (value, size) => Math.min(100, Math.max(0, Math.round(value / size * 1000) / 10));
      const offset = target => target && typeof target.dx === 'number' && typeof target.dy === 'number' && target.dx >= 0 && target.dx <= 1 && target.dy >= 0 && target.dy <= 1;
      const spot = (target, x, y) => {
        const element = scene && target && box.width && box.height ? this.findElement(scene, target) : null, whole = element && element.getBoundingClientRect();
        if (whole && whole.width && offset(target)) return { x: percent(whole.left + target.dx * whole.width - box.left, box.width), y: percent(whole.top + target.dy * whole.height - box.top, box.height), corner: false, element: whole };   // (round 298: the spot clicked inside the element)
        const rect = element && (this.textEnd(element) || whole);
        return rect && rect.width ? { x: percent(rect.right - box.left, box.width), y: percent(rect.top - box.top, box.height), corner: true, element: whole } : { x: Number(x), y: Number(y), corner: false };
      };
      const outline = at => (at && at.element && at.element.width ? '<span class="review-target" aria-hidden="true" style="left:' + percent(at.element.left - box.left, box.width) + '%;top:' + percent(at.element.top - box.top, box.height) + '%;width:' + percent(at.element.width, box.width) + '%;height:' + percent(at.element.height, box.height) + '%"></span>' : '');   // (round 298: a faint frame round the element the new comment is about)
      const style = at => 'left:' + at.x + '%;top:' + at.y + '%';
      const fresh = this.placing ? spot(this.placing.target, this.placing.x, this.placing.y) : null;
      this.pins.innerHTML = here.map((item, at) => {
        if (item.x === null || item.x === undefined) return '';
        const place = spot(item.target, item.x, item.y);
        return '<button type="button" class="review-pin' + (place.corner ? ' is-corner' : '') + '" style="' + style(place) + '" aria-label="' + escapeHtml(ui('review.pinLabel', { number: at + 1, text: item.text })) + '" title="' + escapeHtml(item.text) + '">' + (at + 1) + '</button>';
      }).join('') + (fresh && this.isOpen() ? outline(fresh) : '') + (fresh ? '<span class="review-pin is-new' + (fresh.corner ? ' is-corner' : '') + '" style="' + style(fresh) + '" aria-hidden="true">+</span>' : '');
    },
    /** Draws the panel: the name or the comment form, and the comments on this slide (`here`). */
    drawPanel(here) {
      const number = Math.max(0, scenes.indexOf(currentScene())) + 1;
      this.panel.setAttribute('aria-label', ui('review.panelTitle', { number }));
      const form =
        '<label>' + escapeHtml(ui('review.commentLabel')) + '<textarea rows="3" maxlength="300" placeholder="' + escapeHtml(ui('review.commentPlaceholder')) + '"></textarea></label>' +
        '<div><button type="button" class="review-add"' + (this.touch() ? '' : ' title="' + escapeHtml(ui('review.addKeys')) + '"') + '>' + escapeHtml(ui('review.add')) + (this.touch() ? '' : ' <kbd>Ctrl+Enter</kbd>') + '</button> <button type="button" class="review-pick" title="' + escapeHtml(ui(this.touch() ? 'review.pickHintTouch' : 'review.pickHint')) + '">' + escapeHtml(ui('review.pick')) + '</button></div>' +
        '<p class="review-hint">' + escapeHtml(ui(this.placing ? (this.touch() ? 'review.pinSetTouch' : 'review.pinSet') : (this.touch() ? 'review.pinHintTouch' : 'review.pinHint'))) + '</p>' +
        (this.naming ? '<label>' + escapeHtml(ui('review.nameLabel')) + '<input class="review-name-field" maxlength="40" autocomplete="name"></label><div><button type="button" class="review-name-ok">' + escapeHtml(ui('review.nameOk')) + '</button></div>' :
          '<p>' + escapeHtml(this.reviewer ? ui('review.reviewer', { name: this.reviewer }) : ui('review.anonymous')) + ' <button type="button" class="review-name-change">' + escapeHtml(ui(this.reviewer ? 'review.changeName' : 'review.addName')) + '</button></p>');   // (the comment and Add first, the name last and optional: on a short phone screen they stay in view)
      this.panel.innerHTML = '<div class="review-panel-head"><b>' + escapeHtml(ui('review.panelTitle', { number })) + '</b><button type="button" class="review-close" aria-label="' + escapeHtml(ui('review.close')) + '">×</button></div>' + form +
        (this.comments.some(item => !this.sent.has(item.id)) ? '<p class="review-hint review-send-hint">' + escapeHtml(ui('review.sendBack')) + '</p>' : '') +   // (round 298: the second half of the round trip)
        '<h4>' + escapeHtml(ui('review.thisSlide')) + '</h4>' +
        (here.length ? '<ul class="review-list">' + here.map((item, at) => '<li><b>' + (at + 1) + '</b><span>' + escapeHtml(item.text) + (item.reviewer && item.reviewer !== this.reviewer ? '<small>' + escapeHtml(ui('review.by', { name: item.reviewer })) + '</small>' : '') + '</span><button type="button" data-remove="' + escapeHtml(item.id) + '">' + escapeHtml(ui('review.delete')) + '</button>' +
          (item.x === null || item.x === undefined ? '<small>' + escapeHtml(ui('review.wholeSlide')) + '</small>' : '') + '</li>').join('') + '</ul>' : '<p class="review-hint">' + escapeHtml(ui('review.none')) + '</p>');
      const field = this.panel.querySelector('textarea');
      if (field) field.value = this.draft;
    },
    /** The comments as a small file: { type, version, deck, title, copy, reviewer, saved, comments } (each comment has its own reviewer; the top one is who downloads). */
    download() {
      if (!this.comments.length) { showToast(ui('review.nothing')); return; }
      const data = { type: 'deck-review-comments', version: 1, deck: deck.getAttribute('data-review-of') || '', title: DEFAULT_TITLE, copy: DECK_ID, reviewer: this.reviewer, saved: new Date().toISOString(), comments: this.comments };
      const fileName = outputStem(fileStem(shownTitle()), 'review', fileStem(this.reviewer, 30)) + '.json';   // (a tag that reads the same in every language)
      downloadFile(fileName, JSON.stringify(data, null, 2), 'application/json');
      this.comments.forEach(item => this.sent.add(item.id));
      storage.write(this.storageKey('sent'), Array.from(this.sent));
      this.refresh();
      showToast(ui('review.downloaded', { file: fileName }));
    },
  };

