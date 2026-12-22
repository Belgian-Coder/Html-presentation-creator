//@ Section 20f: editorTouch, tablets and phones, last part (✓ Done, pan mode, Move to…, Download, the slide menu and holding slides in the slide list). Closes `editorTouch`.
//@ inside: const editorTouch = { ... } (from 20f-editor-touch-typing; the object ends here)
//@ uses: slideChapters, editorLanguages, slideWordsHtml, applyInterfaceTexts, SCROLL_CUE_ROWS, editor, editorCanvas, editorTools, showToast, ui, editorLayers, escapeHtml, currentFileName, clamp, focusMenuRow, editorTalkView (from 04-texts, 17-editor-languages, 04b-languages, 20f-editor-touch-start, 17-editor-core-editor, 18-editor-canvas, 19-tools-animations-2, 03c-interface, 20-editor-extras, 03-helpers, 17-editor-core, 17-editor-routes-view)
//@ where: editor-only
    /* ---- ✓ Done, pan mode, Move to…, Download and the file name, scroll cues ---- */
    /** Once: ✓ Done above the keyboard, ✋ Pan in the status bar, Move to… under the slide list, the cues of rows that scroll. */
    setUpExtras(element, canvas) {
      const make = (action, label, title, className) => {
        const button = document.createElement('button');
        button.dataset.action = action;
        button.dataset.ui = label;
        button.dataset.uiTitle = title;
        if (className) button.className = className;
        return button;
      };
      this.ring = document.createElement('div');   // the ring under a held finger, and the zoom in % while two fingers pinch (css/13)
      this.ring.className = 'editor-hold-ring';
      this.ring.style.setProperty('--hold-ms', this.holdMs + 'ms');
      this.chip = document.createElement('div');
      this.chip.className = 'editor-zoom-chip';
      this.chip.setAttribute('aria-hidden', 'true');
      element.append(this.ring, this.chip);
      const done = make('touch-done', 'editor.touchDone', 'editor.touchDoneTooltip', 'editor-typing-done');
      ['pointerdown', 'mousedown'].forEach(type => done.addEventListener(type, event => event.preventDefault()));   // (the text keeps the keyboard until the click)
      element.appendChild(done);
      const pan = make('touch-pan', 'editor.touchPan', 'editor.touchPanTooltip', 'editor-pan-button');
      pan.setAttribute('aria-pressed', 'false');
      const zoom = element.querySelector('.editor-statusbar .editor-zoom');
      if (zoom) zoom.prepend(pan);
      [done, pan].forEach(button => { if (button.parentElement) applyInterfaceTexts(button.parentElement); });
      // pan mode: a finger on the slide only scrolls it (no selecting, no box drawn)
      canvas.addEventListener('pointerdown', event => { if (this.panning && event.pointerType === 'touch') event.stopImmediatePropagation(); }, true);
      // typing: the cursor stays in view while it moves (typing, arrow keys, the browser's selection handles)
      document.addEventListener('selectionchange', () => {
        if (!this.on || !element.classList.contains('is-typing')) return;
        cancelAnimationFrame(this.caretFrame);
        this.caretFrame = requestAnimationFrame(() => this.keepInView());
      });
      // a row that scrolls sideways (the layouts' categories, the text bar) fades at the side where more is hidden
      element.addEventListener('scroll', event => { if (event.target.matches && event.target.matches(SCROLL_CUE_ROWS)) this.updateCues(event.target); }, true);
      window.addEventListener('resize', () => { if (editor.isOpen()) this.updateCues(); });
      // a number typed in a panel field goes in while typing (one undo step); a field of the drawer above the keyboard shows
      const body = element.querySelector('.editor-panel-body');
      body.addEventListener('input', event => this.onNumberTyped(event.target));
      body.addEventListener('change', event => this.onNumberChange(event), true);
      body.addEventListener('focusin', event => { if (this.live && this.live.input !== event.target) this.live = null; if (this.on) this.onViewport(); });
      body.addEventListener('focusout', () => { if (this.on) setTimeout(() => this.onViewport(), 0); });
      // the + New slide search box takes or gives back the keyboard: its category tabs step aside on a short screen (css/13)
      element.addEventListener('focusin', event => { if (this.on && event.target.matches('.layout-find')) this.onViewport(); });
      element.addEventListener('focusout', event => { if (this.on && event.target.matches('.layout-find')) setTimeout(() => this.onViewport(), 0); });
    },
    /** .is-cut-left / .is-cut-right on the rows that scroll sideways (all of them, or `row`): a fade where more is hidden. */
    updateCues(row) {
      const rows = row ? [row] : Array.from(editor.element ? editor.element.querySelectorAll(SCROLL_CUE_ROWS) : []);
      rows.forEach(item => {
        const more = item.scrollWidth - item.clientWidth;
        item.classList.toggle('is-cut-left', more > 12 && item.scrollLeft > 2);   // (a few pixels too many: no arrow over the last button)
        item.classList.toggle('is-cut-right', more > 12 && item.scrollLeft < more - 2);
      });
    },
    /** ✓ Done: the text is finished, the keyboard goes down (the whole slide shows again). */
    doneTyping() {
      const active = document.activeElement;
      if (active && active.isContentEditable) { editorCanvas.finishTyping(); active.blur(); }
      window.getSelection()?.removeAllRanges();
      this.typingChanged();
    },
    /** ✋ Pan on or off: one finger scrolls the slide instead of selecting; turned on with the whole slide in view, it zooms in to 200 %. */
    setPanning(on) {
      this.panning = !!on;
      const element = editor.element;
      if (!element) return;
      element.classList.toggle('is-panning', this.panning);
      const button = element.querySelector('.editor-pan-button');
      if (button) button.setAttribute('aria-pressed', String(this.panning));
      if (this.panning && (editorCanvas.zoom || 1) <= 1.01 && editorCanvas.stageElement) editorTools.setZoom(2);
      if (on !== undefined && this.on) showToast(ui(this.panning ? 'editor.touchPanOn' : 'editor.touchPanOff'));
    },
    /** Move to…: the slide's new place picked from the list of places (1 to the number of slides), for long presentations. */
    openMoveTo(button) {
      const scenes = editor.modelScenes(), index = scenes.indexOf(editor.selected);
      if (index < 0) return;
      const anchor = button && button.isConnected && button.getClientRects().length ? button
        : [editor.element.querySelector('.editor-slide-actions [data-action="touch-move-to"]'), editor.element.querySelector('.editor-menubar'), editor.element.querySelector('.editor-bar')].find(item => item && item.getClientRects().length);
      editorLayers.openList(anchor, 'editor-move-menu', '<p class="editor-note">' + escapeHtml(ui('editor.touchMoveToNote', { number: index + 1 })) + '</p>' +
        scenes.map((scene, place) => {   // (round 255: each slide by its own heading, its chapter muted after it; the chapter's name alone made a chapter's slides look the same)
          const heading = editorLanguages.headingOf(scene), chapter = editorLanguages.titleOf(scene), words = editorLanguages.code() || editorLanguages.originalCode();
          return '<button data-action="touch-move-go" data-to="' + (place + 1) + '"' + (place === index ? ' disabled aria-current="true"' : '') + '><b>' + (place + 1) + '</b> ' + slideWordsHtml(heading, words) +
            (chapter && chapter !== heading ? ' <span class="move-chapter">' + slideWordsHtml(chapter, words) + '</span>' : '') + '</button>';
        }).join(''));
      const list = editorLayers.historyList;
      const current = list && list.querySelector('[aria-current]');
      if (current) current.scrollIntoView({ block: 'center' });
      const next = current && (current.nextElementSibling || current.previousElementSibling);
      if (next && next.matches('button')) next.focus({ preventScroll: true });
    },
    /** The selected slide goes to place `number` (1 is the first), one undo step. */
    moveTo(number) {
      editorLayers.closeHistory();
      const scenes = editor.modelScenes(), scene = editor.selected, from = scenes.indexOf(scene), to = number - 1;
      if (from < 0 || !Number.isInteger(to) || to < 0 || to >= scenes.length || to === from) return;
      editor.nextLabel = ui('editor.touchMoveTo');
      editor.moveSlide(scene, to < from ? scenes[to] : scenes[to + 1] || null);
      showToast(ui('editor.touchMovedTo', { number }));
    },
    /** True where Save downloads the file (a phone or tablet: no saving into the file itself). */
    downloads() { return this.isMobile() && !editor.canWriteFiles(); },
    /** The Save button says what it does on this device: "Download" (the updated file) on a phone or tablet. */
    labelSave() {
      const button = editor.element && editor.element.querySelector('.editor-bar [data-action="save"]');
      if (!button) return;
      const download = this.downloads();
      button.querySelector('.bar-label').dataset.ui = download ? 'editor.touchDownload' : 'editor.save';
      button.dataset.uiTitle = download ? 'editor.touchDownloadRow' : 'editor.saveTooltip';
      applyInterfaceTexts(button.parentElement);
      if (download) button.title = ui('editor.touchDownloadTooltip', { file: currentFileName() });
    },
    /** The head of the ⋯ menu: the file being edited and, apart from it, where the changes are (draft or downloaded). */
    fileInfoHtml() {
      const draft = editor.dirty ? ui(this.downloads() ? 'editor.touchDraftPending' : 'editor.statusUnsaved') : ui(this.downloads() ? 'editor.touchDraftNone' : 'editor.statusSaved');
      return '<div class="editor-more-file" role="presentation"><b>' + escapeHtml(currentFileName()) + '</b><span>' + escapeHtml(draft) + '</span></div>';
    },

    /** The menu of a held slide in the tablet's row: duplicate, skip or delete (the slide opens first; the actions work on the open slide). */
    openSlideMenu(item, x, y) {
      const scene = editor.modelScenes()[Number(item.dataset.index)];
      if (!scene) return;
      const opener = document.activeElement, fromList = !!opener && !!opener.closest && !!opener.closest('.editor-slides, .editor-filmstrip');   // (the keyboard's place: Esc takes it back there, round 254)
      if (scene !== editor.selected) editor.select(scene);
      const menu = editorTools.contextMenu(), row = (action, label) => editorTools.menuItemHtml(action, label);
      // round 296: in groups (make, arrange, chapter), Delete apart at the end
      menu.innerHTML = row('add-slide', 'editor.menuNewSlideAfter') + row('duplicate-slide', 'editor.duplicateSlide') + row('duplicate-glide', 'editor.glideName') + row('change-layout', 'editor.changeLayout') + '<hr>' +
        row('slide-up', 'editor.slideUp') + row('slide-down', 'editor.slideDown') + row('slide-move-to', 'editor.touchMoveTo') + row('overview', 'editor.overview') + row('skip-slide', scene.hasAttribute('data-skip') ? 'editor.menuUnskipSlide' : 'editor.menuSkipSlide') + '<hr>' +
        (slideChapters.canStartAt(Number(item.dataset.index)) ? row('chapter-start', 'editor.menuStartChapter') : '') +
        (slideChapters.runScenes(Number(item.dataset.index)).length > 1 ? row('chapter-fold', item.classList.contains('is-folded') ? 'editor.menuOpenChapter' : 'editor.menuFoldChapter') + row('chapter-rename', 'editor.menuRenameChapter') : '') +   // (round 254: the chapter of a thin list, where its head is a tick)
        editorTalkView.versionRowsHtml(scene) +   // (round 304: Versions, a checkable row per talk version)
        '<hr>' + row('delete-slide', 'editor.deleteSlide');
      menu.querySelectorAll('hr + hr').forEach(line => line.remove());   // (no chapter rows: one line before Delete)
      const glide = menu.querySelector('[data-menu="duplicate-glide"]');
      if (glide) glide.title = ui('editor.glideNameTip');   // (what the motion copy does, on the pointer)
      editor.element.appendChild(menu);
      menu.hidden = false;
      const box = item.getBoundingClientRect(), atPointer = Number.isFinite(y);   // (a right-click: at the pointer; a long press: above the slide)
      menu.style.left = clamp(atPointer ? x : box.left, 8, window.innerWidth - menu.offsetWidth - 8) + 'px';
      const above = box.top - menu.offsetHeight - 6;   // (above the slide; where there is no room above, below it)
      menu.style.top = (atPointer ? clamp(y, 8, window.innerHeight - menu.offsetHeight - 8) : above >= 8 ? above : clamp(box.bottom + 6, 8, window.innerHeight - menu.offsetHeight - 8)) + 'px';
      editorTools.menuReturn = fromList ? () => this.backToList(opener) : null;
      const first = menu.querySelector('button:not([disabled])');
      if (first) focusMenuRow(first);
    },
    /** After a slide's menu closed: the keyboard goes back to `opener` (the ⋯ that opened it), or to the open slide in the list (its line may be drawn again); false when neither shows. */
    backToList(opener) {
      const usable = element => !!element && element.isConnected && !!element.getClientRects().length;
      const target = opener && opener.matches && !opener.matches('li[data-index], .film-item') && usable(opener) ? opener
        : [editor.element.querySelector('.editor-slide-list > li[tabindex="0"]'), editor.element.querySelector('.editor-filmstrip [tabindex="0"]')].find(usable);
      if (!target) return false;
      target.focus({ preventScroll: true });
      return true;
    },
    /** The labelled More of the slide drawer: the open slide's menu, up from the button. */
    slideMore(button) {
      const item = editor.element.querySelector('.editor-slide-list > li.is-selected') || editor.element.querySelector('.editor-slide-list > li');
      const box = button && button.getBoundingClientRect();
      if (item) this.openSlideMenu(item, box ? box.left : undefined, box ? (button.closest('.editor-dock-head') ? box.bottom + 2 : box.top) : undefined);   // (the list's ⋯ at its top: the menu hangs under it)
    },
    /* ---- The slide list and the slide row: hold a slide, then drag it to another place ---- */
    /** The direction of a slide list: 'x' (the tablet's row) or 'y' (the drawer's list): the pointer's place along it, a box's start and end, and its slides. */
    slideListAxis(axis) {
      const across = axis === 'x';
      return { across, point: event => (across ? event.clientX : event.clientY), start: box => (across ? box.left : box.top), end: box => (across ? box.right : box.bottom),
        slideItem: across ? '.film-item' : 'li[data-index]' };   // (a slide's picture can hold data-index of its own)
    },
    /** Where the lifted slide `current` goes, under the finger: before the slide there, or after it past its middle (marked with a line); sets current.before. */
    markSlideDrop(list, current, { across, start, end, slideItem }) {
      const box = list.getBoundingClientRect();
      const along = clamp(current.pos, start(box) + 1, end(box) - 1), middle = across ? (box.top + box.bottom) / 2 : (box.left + box.right) / 2;
      const item = document.elementsFromPoint(across ? along : middle, across ? middle : along).map(over => over.closest && over.closest(slideItem)).find(found => found && found !== current.item && list.contains(found)) || null;
      this.clearDropMarks(list);
      if (!item) {   // a gap or the slide's own slot: before the next slide (the nearest edge); only past the last: to the end
        const others = Array.from(list.querySelectorAll(slideItem)).filter(other => other !== current.item && other.getClientRects().length);
        const next = others.find(other => { const itemBox = other.getBoundingClientRect(); return (start(itemBox) + end(itemBox)) / 2 > current.pos; });
        if (next) next.classList.add('is-drop-before'); else if (others.length) others[others.length - 1].classList.add('is-drop-after');
        current.before = next ? Number(next.dataset.index) : null;
        return;
      }
      const itemBox = item.getBoundingClientRect(), after = current.pos > (start(itemBox) + end(itemBox)) / 2;
      const items = Array.from(list.querySelectorAll(slideItem)).filter(other => !other.classList.contains('is-folded-away')), next = after ? items[items.indexOf(item) + 1] : null;
      if (!after) { item.classList.add('is-drop-before'); current.before = Number(item.dataset.index); }
      else if (next && next !== current.item) { next.classList.add('is-drop-before'); current.before = Number(next.dataset.index); }
      else if (next) { item.classList.add('is-drop-after'); current.before = Number(next.dataset.index); }
      else { item.classList.add('is-drop-after'); current.before = null; }
    },
    /** Where the slide at `from` of `scenes` goes when dropped before the slide at index `before` (null: past the last; undefined: nowhere):
        the slide it goes before, null for the end, or undefined when it stays where it is. */
    dropPlace(scenes, from, before) {
      const scene = scenes[from];
      const target = before === null ? null : before === undefined ? undefined : scenes[before];
      if (!scene || target === undefined || target === scene || scenes[from + 1] === target || (target === null && scenes[scenes.length - 1] === scene)) return undefined;
      return target;
    },
    /** Drops the lifted slide of line `item` before slide index `before` (null: past the last); a folded chapter goes whole, as with the mouse. */
    dropLifted(item, before) {
      const all = editor.modelScenes(), from = Number(item.dataset.index);
      const run = item.classList.contains('is-folded') ? slideChapters.runScenes(from) : [];
      if (run.length > 1) {
        if (before === undefined) return;
        const goesBefore = slideChapters.dropTarget(before === null ? all.length : before, run);
        if (!(goesBefore === all[all.indexOf(run[run.length - 1]) + 1] || (!goesBefore && all[all.length - 1] === run[run.length - 1]))) slideChapters.moveRun(run, goesBefore);
        return;
      }
      const target = this.dropPlace(all, from, before);
      if (target !== undefined) editor.moveSlide(all[from], target);
    },
    /** Hold-lift-drop for a list of slides: axis 'y' (the drawer's list) or 'x' (the tablet's row, where a hold without moving opens openMenu(item)). */
    setUpSlideList(list, axis = 'y', openMenu = null) {
      const along = this.slideListAxis(axis), { across, point, start, end, slideItem } = along;
      let hold = null, skipClick = false;
      const clear = () => { if (hold) { this.releaseHold(list, hold); hold = null; } };
      // the lifted slide follows the finger along the list (a transform: no layout read), and the drop line follows it
      const follow = current => { current.item.style.transform = (across ? 'translateX(' : 'translateY(') + (current.pos - current.from + current.scrolled) + 'px)'; };
      const markDrop = current => this.markSlideDrop(list, current, along);
      list.addEventListener('pointerdown', event => {
        const item = event.pointerType === 'touch' && event.target.closest(slideItem);
        clear();
        if (!item) return;
        const current = hold = { item, x: event.clientX, y: event.clientY, at: event.timeStamp, pos: point(event), lifted: false, moved: false, before: undefined, from: point(event), scrolled: 0 };
        current.timer = setTimeout(() => {
          if (hold !== current) return;
          current.lifted = true;
          current.from = current.pos;
          this.liftSlide(item);
        }, this.holdMs);
      });
      list.addEventListener('pointermove', event => {
        if (!hold) return;
        const far = Math.hypot(event.clientX - hold.x, event.clientY - hold.y) > 10;
        if (!hold.lifted) { if (far) clear(); return; }   // (a swipe: the list scrolls)
        if (far) hold.moved = true;
        const box = list.getBoundingClientRect(), edge = 56;
        hold.pos = point(event);
        // near an edge the list scrolls along, the faster the closer, while the finger stays there (a timer, not only on moves)
        hold.speed = this.edgeScrollSpeed(hold.pos, start(box), end(box), edge);
        if (hold.speed && !hold.scroller) {
          const current = hold;
          this.scrollListWhileHeld(list, current, across, () => hold === current, () => { follow(current); markDrop(current); });
        }
        follow(hold);
        markDrop(hold);
      });
      list.addEventListener('touchmove', event => { if (hold && hold.lifted) event.preventDefault(); }, { passive: false });   // (the list does not scroll under a lifted slide)
      list.addEventListener('pointerup', event => {
        if (!hold) return;
        if (!hold.lifted && openMenu && event.timeStamp - hold.at >= this.holdMs) { hold.lifted = true; hold.from = hold.pos; }   // (held long enough but the lift's timer has not run yet, on a busy page: still a hold, so still the menu)
        const { lifted, moved, item, before } = hold;
        clear();
        if (!lifted) return;
        skipClick = true;
        setTimeout(() => { skipClick = false; }, 400);
        if (!moved && openMenu) { this.swallowClicksUntil = Date.now() + 400; openMenu(item); return; }   // (held without moving: the slide's menu; the lift is no click on the scrim that comes up)
        this.dropLifted(item, before);
      });
      list.addEventListener('pointercancel', clear);
      if (openMenu) list.addEventListener('contextmenu', event => event.preventDefault());   // (a long press is the editor's menu, not the browser's)
      list.addEventListener('click', event => {
        if (skipClick) { event.preventDefault(); event.stopImmediatePropagation(); return; }   // (the drop is no click)
        if (this.compact && this.isFolded('left') && event.target.closest('li[data-index]') && !(event.ctrlKey || event.metaKey || event.shiftKey)) setTimeout(() => this.closeDock('left'), 120);   // a slide picked on a phone: the drawer goes, the slide shows
      }, true);
      list.addEventListener('dragstart', event => { if (this.on) event.preventDefault(); }, true);   // (a finger reorders with a hold, not the browser's drag)
    },
    /** A held slide of the list is lifted: it shows lifted, and the phone gives a short buzz. */
    liftSlide(item) {
      item.classList.add('is-lifted');
      this.buzz();
    },
    /** A short buzz of the phone (a hold was felt), where the device can. */
    buzz() {
      if (navigator.vibrate) { try { navigator.vibrate(10); } catch (e) { /* no vibration */ } }
    },
    /** A hold on the slide list ends: its timers stop, the slide drops back and the drop marks go. */
    releaseHold(list, hold) {
      clearTimeout(hold.timer);
      clearInterval(hold.scroller);
      hold.item.classList.remove('is-lifted');
      hold.item.style.transform = '';
      this.clearDropMarks(list);
    },
    /** Takes the drop line off every slide of `list`. */
    clearDropMarks(list) {
      list.querySelectorAll('.is-drop-before, .is-drop-after').forEach(item => item.classList.remove('is-drop-before', 'is-drop-after'));
    },
    /** How fast a list scrolls under a finger at `pos` (between `low` and `high`): within `edge` of an end, the faster the closer (minus: back); 0 elsewhere. */
    edgeScrollSpeed(pos, low, high, edge) {
      if (pos < low + edge) return -Math.ceil((low + edge - pos) / 4);
      if (pos > high - edge) return Math.ceil((pos - high + edge) / 4);
      return 0;
    },
    /** Scrolls `list` by `current.speed` every 30 ms while the hold is live and has a speed; `step` runs after each scroll. */
    scrollListWhileHeld(list, current, across, isLive, step) {
      current.scroller = setInterval(() => {
        if (!isLive() || !current.speed) { clearInterval(current.scroller); current.scroller = 0; return; }
        const side = across ? 'scrollLeft' : 'scrollTop', was = list[side];
        list[side] += current.speed;
        current.scrolled += list[side] - was;
        step();
      }, 30);
    },
  };
