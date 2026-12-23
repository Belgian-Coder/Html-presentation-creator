//@ Section 20: editorComments, the author's side of comments: avatar pins on the canvas and the Comments tab (threads, resolve, reply, jump).
//@ uses: editor, editorCanvas, editorTools, editorReview, escapeHtml, uiIcon, ui, showToast, CONFIG, runSafely (from 17-editor-core-editor, 18-editor-canvas, 19-tools-animations-2, 03-helpers, 03b-icons, 04-texts, 03c-interface, 01-config, 17-editor-review)
//@ where: editor-only
  /* ===========================================================================
     COMMENTS. A comment thread is the editor note of one element (data-editor-note, one comment a line: "[Name] text" or
     "[Name · when] text" from an imported review, any other line is yours). Resolved: data-editor-note-done on the element.
     The canvas shows an avatar pin at the element's corner; the Comments tab lists the threads of this slide or of all,
     each with its element, Resolve / Reopen, a reply field and a jump that selects the element with a pulse.
     =========================================================================== */

  const editorComments = {
    everySlide: false,   // the tab lists this slide's threads (false) or all slides' (true)
    resolved: false,     // the tab lists the open threads (false) or the resolved ones (true)
    items: [],           // the threads the tab shows now: { scene, element, n, lines, done } (model elements)
    fresh: new Set(),    // the elements an import has just written to (marked New until the tab is left)
    boundBody: null,     // the panel body the reply keys are listened on

    /** The comments of a note: "[Name · when] text" is a reviewer's; a line without a name is yours. `gone`: the not-placed mark
        ('element' or 'slide'), `mark` its words; a line break inside one comment is U+2028 (text has it as \n). */
    lines(note) {
      const lost = ui('editor.reviewUnplaced'), [head, tail] = ui('editor.reviewSlideGone', { slide: '\u0001' }).split('\u0001');
      return note.split('\n').map(line => line.trim()).filter(Boolean).map(line => {
        const named = /^\[([^\]·]+?)(?: · ([^\]]+))?\]\s*([\s\S]*)$/.exec(line);   // ([\s\S]: a comment's own line break, U+2028, ends no line here)
        let text = named ? named[3] : line, gone = '', mark = '';
        const slideEnd = text.startsWith(head) ? text.indexOf(tail, head.length) : -1;
        if (text.startsWith(lost)) { gone = 'element'; mark = lost; }
        else if (slideEnd > 0) { gone = 'slide'; mark = text.slice(0, slideEnd + tail.length); }
        if (mark) text = text.slice(mark.length).trim();
        return { who: named ? named[1].trim() : ui('editor.commentYou'), when: named && named[2] || '', text: text.replace(/\u2028/g, '\n'), gone, mark };
      });
    },
    /** A person's colour and initials, the same every time (from the name). */
    avatarHtml(who, small) {
      const hue = Array.from(who).reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) % 360, 7);
      const words = who.split(/\s+/).filter(Boolean);
      const initials = (words.length > 1 ? words[0][0] + words[words.length - 1][0] : who.slice(0, 1)).toUpperCase();
      return '<span class="comment-avatar' + (small ? ' is-small' : '') + '" style="--hue: ' + hue + '" aria-hidden="true">' + escapeHtml(initials) + '</span>';
    },
    /** The threads of the model slides (the selected one, or all), as the tab shows them. */
    threads(everySlide) {
      const scenes = everySlide ? editor.modelScenes() : [editor.selected];
      return scenes.filter(Boolean).flatMap(scene => Array.from(scene.querySelectorAll('[data-editor-note]')).map((element, n) => ({
        scene, element, n, lines: this.lines(element.getAttribute('data-editor-note')), done: element.hasAttribute('data-editor-note-done') })));
    },
    /** How many threads in the whole presentation are still open. */
    openCount() { return editor.model ? editor.model.querySelectorAll('section.scene [data-editor-note]:not([data-editor-note-done])').length : 0; },

    /* ---- The pins on the canvas ---- */
    /** An avatar pin on each commented element of the slide (drawn again on every call). */
    drawPins() {
      const overlay = editorCanvas.stageElement.querySelector('.editor-overlay');
      if (!overlay || !editorCanvas.scene) return;
      const noted = Array.from(editorCanvas.scene.querySelectorAll('[data-editor-note]'));
      overlay.querySelectorAll('.comment-pin').forEach(pin => pin.remove());   // (drawn again each time: a comment added or cleared shows at once)
      noted.forEach((element, n) => {
        const [first] = this.lines(element.getAttribute('data-editor-note'));
        if (!first || !element.getClientRects().length) return;   // (a hidden element, e.g. the speaker notes, has no pin)
        const pin = document.createElement('button');
        pin.type = 'button';
        pin.className = 'comment-pin';
        pin.dataset.n = n;
        pin.innerHTML = this.avatarHtml(first.who) + '<i class="comment-pin-done">' + uiIcon('check') + '</i>';
        pin.title = ui('editor.commentPin', { who: first.who, text: first.text.length > 90 ? first.text.slice(0, 89).replace(/\n/g, ' ') + '…' : first.text.replace(/\n/g, ' ') });
        pin.setAttribute('aria-label', pin.title);
        pin.addEventListener('pointerdown', event => event.stopPropagation());
        pin.addEventListener('click', event => { event.stopPropagation(); this.show(editor.selected, n); });
        overlay.appendChild(pin);
      });
      overlay.querySelectorAll('.comment-pin').forEach(pin => {
        const element = noted[Number(pin.dataset.n)];
        if (!element) return;
        const box = editorCanvas.boxInStage(element), size = 30 / editorCanvas.scale;
        pin.style.left = Math.max(0, Math.min(box.left + box.width - size * .35, CONFIG.stage.width - size)) + 'px';
        pin.style.top = Math.max(0, Math.min(box.top - size * .65, CONFIG.stage.height - size)) + 'px';
        pin.classList.toggle('is-done', element.hasAttribute('data-editor-note-done'));
        pin.classList.toggle('is-active', element === editorCanvas.selected);
      });
    },
    /** A ring that pulses once around an element of the canvas (a thread was opened). */
    pulse(element) {
      const overlay = editorCanvas.stageElement && editorCanvas.stageElement.querySelector('.editor-overlay');
      if (!overlay || !element) return;
      const box = editorCanvas.boxInStage(element), ring = document.createElement('div');
      ring.className = 'editor-comment-pulse';
      Object.assign(ring.style, { left: box.left + 'px', top: box.top + 'px', width: box.width + 'px', height: box.height + 'px' });
      overlay.appendChild(ring);
      setTimeout(() => ring.remove(), 1400);
    },

    /* ---- The Comments tab ---- */
    /** A thread opened (a pin, a card): its slide and element shown with a pulse; the tab on its card. */
    show(scene, n) {
      const thread = this.threads(true).find(item => item.scene === scene && item.n === n);
      if (!thread) return;
      editorTools.goToFinding(scene, thread.element);
      editor.panelTab = 'comments';
      this.resolved = !!thread.done;
      editor.renderPanel();
      editorCommands.openDock('right');
      const card = editor.element.querySelector('.comment-card[data-slide="' + CSS.escape(scene.getAttribute('data-name') || '') + '"][data-n="' + n + '"]');
      if (card) { card.scrollIntoView({ block: 'nearest' }); playAgain(card, 'is-pulsing'); }
      this.pulse(editorCanvas.selected);
    },
    /** The tab: a row of switches, the thread cards, and what to do when there are none. */
    panelHtml() {
      const all = this.threads(this.everySlide);
      const open = all.filter(item => !item.done), done = all.filter(item => item.done);
      this.items = (this.resolved ? done : open);
      const switchHtml = (action, pressed, text) => '<button data-action="' + action + '" aria-pressed="' + pressed + '">' + escapeHtml(text) + '</button>';
      const slides = editor.modelScenes();
      const card = (item, index) => {
        const name = editorTools.labelOf(item.element), number = slides.indexOf(item.scene) + 1;
        const fresh = this.fresh.has(item.element), selected = item.element === editorCanvas.selected;
        return '<article class="comment-card' + (item.done ? ' is-done' : '') + (selected ? ' is-active' : '') + '" data-slide="' + escapeHtml(item.scene.getAttribute('data-name')) + '" data-n="' + item.n + '">' +
          '<button class="comment-target" data-action="comment-go" data-index="' + index + '" title="' + escapeHtml(ui('editor.commentGo')) + '">' + uiIcon('comment') +
            '<b>' + escapeHtml(name) + '</b><small>' + escapeHtml(ui('editor.commentSlide', { number })) + '</small>' + (fresh ? '<em>' + escapeHtml(ui('editor.commentNew')) + '</em>' : '') + '</button>' +
          '<ul class="comment-lines">' + item.lines.map(line => '<li>' + this.avatarHtml(line.who, true) + '<div><span class="comment-who"><b>' + escapeHtml(line.who) + '</b>' +
            (line.when ? '<small>' + escapeHtml(line.when) + '</small>' : '') + '</span><p>' + escapeHtml(line.text) + '</p>' +
            (line.gone ? '<span class="comment-lost" title="' + escapeHtml(ui(line.gone === 'slide' ? 'editor.commentSlideLost' : 'editor.commentLost')) + '">' + escapeHtml(line.mark) + '</span>' : '') + '</div></li>').join('') + '</ul>' +
          '<div class="comment-actions"><input class="comment-reply" data-comment-reply="' + index + '" maxlength="300" placeholder="' + escapeHtml(ui('editor.commentReply')) + '" aria-label="' + escapeHtml(ui('editor.commentReply')) + '">' +
            '<button data-action="comment-done" data-index="' + index + '" title="' + escapeHtml(ui(item.done ? 'editor.commentReopen' : 'editor.commentResolve')) + '">' + uiIcon(item.done ? 'reopen' : 'check') + '<span>' + escapeHtml(ui(item.done ? 'editor.commentReopen' : 'editor.commentResolve')) + '</span></button>' +
            '<button data-action="comment-delete" data-index="' + index + '" title="' + escapeHtml(ui('editor.commentDelete')) + '" aria-label="' + escapeHtml(ui('editor.commentDelete')) + '">' + uiIcon('trash') + '</button></div></article>';
      };
      const list = '<div class="comment-list">' + (this.items.length ? this.items.map(card).join('') : emptyState('comment', !all.length ? 'editor.commentsEmptyTitle' : '', !all.length ? 'editor.commentsEmpty' : this.resolved ? 'editor.commentsNoneResolved' : 'editor.commentsAllDone')) + '</div>';
      return '<div class="comments-top"><div class="ctl-seg" role="group">' + switchHtml('comments-open', !this.resolved, ui('editor.commentsOpen', { count: open.length })) +
        switchHtml('comments-done', this.resolved, ui('editor.commentsResolved', { count: done.length })) + '</div><div class="ctl-seg" role="group">' +
        switchHtml('comments-slide', !this.everySlide, ui('editor.commentsThisSlide')) + switchHtml('comments-every', this.everySlide, ui('editor.commentsAllSlides')) + '</div></div>' + (this.items.length ? '' : list) +   // (round 266: with no comment yet, the empty state comes first, above the form)
        '<div class="editor-buttons"><input class="comment-new" data-comment-new maxlength="300"' + (editorCanvas.selected ? '' : ' disabled') + ' placeholder="' + escapeHtml(ui('editor.commentsPlaceholder')) + '" aria-label="' + escapeHtml(ui('editor.commentsAdd')) + '">' +
        '<button data-action="comment-add"' + (editorCanvas.selected ? '' : ' disabled') + '>' + escapeHtml(ui('editor.commentPost')) + '</button>' +
        '<button data-action="review-import">' + escapeHtml(ui('editor.commentsImport')) + '</button></div>' + (this.items.length ? list : '');
    },
    /** After the tab is drawn: the reply fields send on Enter; the open thread of the selection scrolls into view. */
    afterRender(body) {
      if (this.boundBody !== body) {
        this.boundBody = body;
        body.addEventListener('keydown', event => {   // Enter sends a reply, or a new comment on the selected element
          if (event.key !== 'Enter' || event.isComposing) return;
          if (event.target.matches('.comment-reply')) { event.preventDefault(); this.reply(Number(event.target.dataset.commentReply), event.target.value); }
          else if (event.target.matches('.comment-new')) { event.preventDefault(); this.add(event.target.value); }
        });
      }
      const active = body.querySelector('.comment-card.is-active');
      if (active) active.scrollIntoView({ block: 'nearest' });
    },
    /** The count on the Comments tab (open threads in the whole presentation). */
    markTab(panel) {
      const tab = panel.querySelector('.editor-tabs [data-tab="comments"]'), count = this.openCount();
      if (editor.panelTab !== 'comments') this.fresh.clear();   // (New lasts while the tab is open)
      if (!tab) return;
      let badge = tab.querySelector('.tab-count');
      if (!badge) { badge = document.createElement('span'); badge.className = 'tab-count'; tab.appendChild(badge); }
      badge.textContent = count;
      badge.hidden = !count;
    },
    /** The tab's buttons. True when the action was one of them. */
    runAction(action, button) {
      const item = this.items[Number(button && button.dataset.index)];
      const actions = {
        'comments-open': () => { this.resolved = false; },
        'comments-done': () => { this.resolved = true; },
        'comments-slide': () => { this.everySlide = false; },
        'comments-every': () => { this.everySlide = true; },
        'comment-add': () => { const field = button.parentNode.querySelector('.comment-new'); if (field) this.add(field.value); },
        'review-import': () => editorReview.importFile(),
        'comment-go': () => { const thread = item && this.live(item); if (thread) { this.fresh.delete(item.element); this.show(thread.scene, thread.n); } },
        'comment-done': () => item && this.change(item, item.done ? 'editor.commentReopenHistory' : 'editor.commentResolveHistory', element => { if (item.done) element.removeAttribute('data-editor-note-done'); else element.setAttribute('data-editor-note-done', ''); }),
        'comment-delete': () => item && this.change(item, 'editor.commentDeleteHistory', element => ['data-editor-note', 'data-editor-note-done'].forEach(name => element.removeAttribute(name))),
      };
      if (!actions[action]) return false;
      actions[action]();
      if (action.startsWith('comments-')) editor.renderPanel();
      return true;
    },
    /** A reply: a new line in the thread's note, one undo step. */
    reply(index, text) {
      const item = this.items[index];
      text = String(text).replace(/\s+/g, ' ').trim();
      if (item && text) this.change(item, 'editor.commentReplyHistory', element => { element.setAttribute('data-editor-note', element.getAttribute('data-editor-note').trim() + '\n' + text); element.removeAttribute('data-editor-note-done'); });
    },
    /** A new comment on the selected element: a line in its note (one undo step). */
    add(text) {
      const element = editorCanvas.selected;
      text = String(text).replace(/\s+/g, ' ').trim();
      if (!element || !text) return;
      const note = (element.getAttribute('data-editor-note') || '').trim();
      editor.nextLabel = ui('editor.commentAddHistory');
      try { editorCanvas.change(() => { element.setAttribute('data-editor-note', note ? note + '\n' + text : text); element.removeAttribute('data-editor-note-done'); }); } finally { editor.nextLabel = null; }
    },
    /** The thread of a card as the slides hold it now: typing on the slide is written back first, which makes the slide's elements anew. null when it is gone. */
    live(item) {
      editorCanvas.finishTyping();
      if (item.element.isConnected) return item;
      const slide = item.scene.getAttribute('data-name'), note = item.element.getAttribute('data-editor-note');
      const here = this.threads(true).filter(thread => thread.scene.getAttribute('data-name') === slide && thread.element.getAttribute('data-editor-note') === note);
      return here.find(thread => thread.n === item.n) || here[0] || null;
    },
    /** One change to a thread's element (in the model, so any slide), as one undo step with its name. */
    change(card, label, work) {
      const item = this.live(card);
      if (!item) { editor.renderPanel(); return; }   // (typing took the commented words away)
      editor.nextLabel = ui(label);
      try { editor.edit(() => work(item.element), { node: item.element }); } finally { editor.nextLabel = null; }
    },
    /** After an import: the Comments tab on the slides' threads, the ones just written marked New. */
    showImported(elements) {
      this.fresh = new Set(elements);
      this.everySlide = true;
      this.resolved = false;
      editor.panelTab = 'comments';
      editor.renderPanel();
      editorCommands.openDock('right');
    },
  };
