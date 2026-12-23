//@ Section 22b: reviewMode continued: placing a comment by keyboard (the element picker) or by a click on the slide, the panel's keys and clicks, adding, removing and restoring comments, the pins and the panel's list, Download my comments.
//@ inside: const reviewMode = { ... } (from 22b-review; the object ends here)
//@ uses: deck, stage, scenes, DEFAULT_TITLE, DECK_ID, currentScene, storage, escapeHtml, showToast, ui, downloadFile, fileStem, outputStem (from 02-state, 03-helpers, 04-texts, 13-files-import)
//@ where: shared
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
      else if (event.key === 'Tab') { event.preventDefault(); event.stopPropagation(); list[(at + (event.shiftKey ? -1 : 1) + list.length) % list.length].focus(); }   // (the keyboard stays among the places)
      else event.stopPropagation();   // (any other key: the slide does not turn while a place is chosen)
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
      const released = up => {
        ['pointerup', 'pointercancel'].forEach(type => window.removeEventListener(type, released));
        const field = this.panel.querySelector('textarea');
        if (up.type === 'pointerup' && field && !this.touch()) setTimeout(() => field.focus({ preventScroll: true }));
      };
      ['pointerup', 'pointercancel'].forEach(type => window.addEventListener(type, released));   // (also when it ends beside the slide; after the press: the keyboard goes to the comment, so what is typed next is not lost)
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
      else if (button.classList.contains('review-name-change')) { this.naming = true; this.refresh(); const field = this.panel.querySelector('.review-name-field'); if (field) { field.value = this.reviewer; field.focus(); field.select(); } }   // (the name stays until OK)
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
      const kept = this.save();
      this.refresh();
      showToast(ui(kept ? 'review.added' : 'review.notKept'));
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
    /** Keeps the comments in this browser; false when it could not. */
    save() { const key = this.storageKey('comments'); storage.write(key, this.comments); return !(storage.unsaved && storage.unsaved.has(key)); },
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
      const typed = this.panel.querySelector('.review-name-field');   // (a name not confirmed yet stays)
      this.panel.innerHTML = '<div class="review-panel-head"><b>' + escapeHtml(ui('review.panelTitle', { number })) + '</b><button type="button" class="review-close" aria-label="' + escapeHtml(ui('review.close')) + '">×</button></div>' + form +
        (this.comments.some(item => !this.sent.has(item.id)) ? '<p class="review-hint review-send-hint">' + escapeHtml(ui('review.sendBack')) + '</p>' : '') +   // (round 298: the second half of the round trip)
        '<h4>' + escapeHtml(ui('review.thisSlide')) + '</h4>' +
        (here.length ? '<ul class="review-list">' + here.map((item, at) => '<li><b>' + (at + 1) + '</b><span>' + escapeHtml(item.text) + (item.reviewer && item.reviewer !== this.reviewer ? '<small>' + escapeHtml(ui('review.by', { name: item.reviewer })) + '</small>' : '') + '</span><button type="button" data-remove="' + escapeHtml(item.id) + '">' + escapeHtml(ui('review.delete')) + '</button>' +
          (item.x === null || item.x === undefined ? '<small>' + escapeHtml(ui('review.wholeSlide')) + '</small>' : '') + '</li>').join('') + '</ul>' : '<p class="review-hint">' + escapeHtml(ui('review.none')) + '</p>');
      const field = this.panel.querySelector('textarea');
      if (field) field.value = this.draft;
      const name = typed && this.panel.querySelector('.review-name-field');
      if (name) name.value = typed.value;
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

