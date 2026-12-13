//@ Section 20f: editorTouch, tablets and phones, second half (touch moves, hold, drawers, sheets). Closes `editorTouch`.
//@ inside: const editorTouch = { ... } (from 20f-editor-touch-start; the object ends here)
//@ uses: editor, editorCanvas, editorCommands, scenes, runSafely, stage, interfaceTexts, escapeHtml (from 17-editor-core-editor, 18-editor-canvas, 20c-commands-menus, 02-state, 03-helpers, 04-texts)
//@ where: editor-only
    /** Fingers moving on the canvas: a pinch zooms, one finger moves a held element. */
    onTouchMove(event) {
      if (!this.on) return;
      if (this.pinch && event.touches.length >= 2) {
        event.preventDefault();
        const [a, b] = event.touches;
        this.pinch.next = { distance: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 };
        if (!this.pinch.frame) this.pinch.frame = requestAnimationFrame(() => this.applyPinch());
        return;
      }
      const touch = event.touches[0];
      if (touch) this.onFingerMove(touch.clientX, touch.clientY);
    },
    /** The finger moved more than a little: no hold, no tap (a drag, a box drawn). */
    onFingerMove(x, y) {
      const press = this.press;
      if (press && !press.moved && Math.hypot(x - press.x, y - press.y) > 8) { press.moved = true; clearTimeout(press.timer); this.ring.className = 'editor-hold-ring'; }
    },
    /** Two fingers apart or together: the zoom (the slide point between them stays under them); moved: the slide pans. */
    applyPinch() {
      const pinch = this.pinch;
      if (!pinch || !pinch.next) return;
      pinch.frame = 0;
      const { distance, x, y } = pinch.next;
      editorTools.setZoom(pinch.zoom * distance / pinch.distance, { x, y });
      const area = editor.element.querySelector('.editor-canvas-scroll');
      area.scrollLeft -= x - pinch.x;
      area.scrollTop -= y - pinch.y;
      pinch.x = x; pinch.y = y;
      this.chip.textContent = Math.round(editorCanvas.scale * 100) + '%';
      this.chip.classList.add('is-shown');
      clearTimeout(this.chipTimer);
      this.chipTimer = setTimeout(() => this.chip.classList.remove('is-shown'), 700);
    },
    /** Fingers lifted: a pinch ends, a tap selects, a hold that moved is dropped. */
    onTouchEnd(event) {
      if (!this.on) return;
      if (this.pinch) {   // (until every finger is up: no tap)
        if (!event.touches.length) { cancelAnimationFrame(this.pinch.frame); this.pinch = null; }
        event.preventDefault();
        return;
      }
      const press = this.press;
      if (!press || event.touches.length) return;
      this.endPress();
      if (press.long) { event.preventDefault(); this.swallowClicksUntil = Date.now() + 400; return; }   // the menu is open (the lift picks nothing in it)
      if (event.type === 'touchcancel') return;
      if (press.moved) return;   // a drag: it moved or drew a box (a long hold is press.long above; the time is not measured, a busy page can delay the lift and a late tap is still a tap)
      const target = press.target, scene = editorCanvas.scene;
      if (!scene || !target.isConnected || !(scene.contains(target) || target.matches('.editor-canvas, .editor-canvas-scroll, .editor-stage-box'))) return;
      const active = document.activeElement;
      if (active && active.isContentEditable && active.contains(target)) return;   // typing in it: the tap places the cursor
      event.preventDefault();   // a tap selects (done on pointerdown): no cursor, no keyboard yet
      if (active && active.isContentEditable && scene.contains(active)) active.blur();   // typing elsewhere: that text is done
      const last = this.lastTap;
      const double = last && event.timeStamp - last.time < this.doubleTapMs && Math.hypot(press.x - last.x, press.y - last.y) < 30;
      this.lastTap = double ? null : { time: event.timeStamp, x: press.x, y: press.y };
      if (!double) return;
      const editable = target.closest('[contenteditable="true"]');
      if (editable && scene.contains(editable) && !editable.closest('.image-placeholder')) { this.startTyping(editable, press.x, press.y); return; }   // (a picture place: a double-tap chooses a picture)
      runSafely('touch: double-tap', () => editorCanvas.onDoubleClick({ button: 0, shiftKey: false, target, clientX: press.x, clientY: press.y, preventDefault() {} }));   // a picture: another one; empty: a text box; a number or chart: its value
    },
    /** A finger held still: the element's menu (as a right-click), or "add here" on an empty spot. */
    onHold(press) {
      if (press !== this.press || press.moved || this.pinch) return;
      const onHandles = press.target.closest && press.target.closest('.editor-selection') && editorCanvas.selected;   // (a handle or the grip: the selected element's menu)
      if (!onHandles && editor.element.matches('.is-moving, .is-dragging-handle')) return;   // a slow drag already under way: it goes on
      press.long = true;
      this.ring.className = 'editor-hold-ring is-done';
      this.longAt = Date.now();
      this.swallowClicksUntil = Date.now() + 10000;   // (until the finger lifts: onTouchEnd; at most 10 s)
      this.cancelPointer();   // (a handle's drag that has not moved ends where it began)
      if (navigator.vibrate) { try { navigator.vibrate(10); } catch (e) { /* no vibration */ } }
      const target = onHandles ? editorCanvas.selected : press.target;
      runSafely('touch: hold', () => editorTools.openMenu({ target, clientX: press.x, clientY: press.y, preventDefault() {} }));
    },
    /** True for a moment after a long press (its click is no tap). */
    recentLong() { return Date.now() - (this.longAt || 0) < 1500; },
    /** Stops a long press that is under way (the ring goes). */
    endPress() {
      if (this.press) clearTimeout(this.press.timer);
      if (this.ring && !this.ring.classList.contains('is-done')) this.ring.className = 'editor-hold-ring';
      this.press = null;
    },
    /** Ends what a finger started on the canvas (a waiting drag, a box being drawn, a drag) where it is. */
    cancelPointer() {
      if (editorCanvas.stopBodyDrag) editorCanvas.stopBodyDrag();
      try { document.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true, pointerType: 'touch', isPrimary: true })); } catch (e) { /* old browser */ }
    },

    /* ---- Typing with the on-screen keyboard ---- */
    /** ✎ Edit text: the cursor at the end of the selected text (or its first text), the keyboard comes up. */
    editSelectedText() {
      const selected = editorCanvas.selected;
      const editable = selected && (selected.isContentEditable ? selected : selected.querySelector('[contenteditable="true"]'));
      if (!editable) return;
      this.startTyping(editable);
    },
    /** The cursor in a text (at the point tapped, or at its end); on a phone the slide zooms in on it. */
    startTyping(editable, x, y) {
      this.closeDrawers();
      editable.focus({ preventScroll: true });
      const selection = window.getSelection();
      let range = null;
      if (x !== undefined) {
        if (document.caretRangeFromPoint) range = document.caretRangeFromPoint(x, y);
        else if (document.caretPositionFromPoint) { const spot = document.caretPositionFromPoint(x, y); if (spot) { range = document.createRange(); range.setStart(spot.offsetNode, spot.offset); } }
      }
      if (!range || !editable.contains(range.startContainer)) { range = document.createRange(); range.selectNodeContents(editable); range.collapse(false); }
      if (selection) { selection.removeAllRanges(); selection.addRange(range); }
      this.zoomForTyping(editable);
    },
    /** A text too small to read on a phone: the canvas zooms in on it (back to the whole slide when typing ends). */
    zoomForTyping(editable) {
      if (!this.compact || (editorCanvas.scale || 1) >= 0.55) { this.keepInView(); return; }
      const area = editor.element.querySelector('.editor-canvas-scroll');
      const box = editable.getBoundingClientRect(), base = editorCanvas.scale / (editorCanvas.zoom || 1);
      const width = Math.max(80, box.width / editorCanvas.scale), height = Math.max(30, box.height / editorCanvas.scale);   // in slide px
      const zoom = Math.min((area.clientWidth - 24) / (width * base), (area.clientHeight * 0.6) / (height * base), 0.9 / base);   // (never larger than the real size: 0.9)
      if (zoom <= editorCanvas.zoom * 1.05) { this.keepInView(); return; }
      editorTools.setZoom(zoom, { x: box.left + box.width / 2, y: box.top + box.height / 2 });
      this.autoZoomed = true;
      this.keepInView(true);
    },
    /** The text being typed (or the field) inside the visible part of the canvas (or the panel), above the keyboard. */
    keepInView(centre) {
      const active = document.activeElement;
      if (!active || !editor.element.contains(active)) return;
      if (active.closest('.editor-panel-body')) { this.showField(active); return; }
      if (!active.isContentEditable || !editorCanvas.scene || !editorCanvas.scene.contains(active)) return;
      const area = editor.element.querySelector('.editor-canvas-scroll');
      const view = area.getBoundingClientRect(), box = active.getBoundingClientRect();
      const caret = this.caretBox(active);   // (the cursor itself: a long text can be wider or taller than the screen)
      if (centre) {
        const across = box.width > area.clientWidth - 16 && caret ? caret : box;
        area.scrollLeft += across.left + across.width / 2 - (view.left + area.clientWidth / 2); area.scrollTop += box.top - (view.top + area.clientHeight / 4);
        return;
      }
      const target = caret || box;
      if (target.bottom > view.top + area.clientHeight - 8) area.scrollTop += target.bottom - (view.top + area.clientHeight - 8);
      if (target.top < view.top + 8) area.scrollTop -= view.top + 8 - target.top;
      if (target.left < view.left + 8 || target.right > view.left + area.clientWidth - 8) area.scrollLeft += target.left + target.width / 2 - (view.left + area.clientWidth / 2);
    },
    /** Where the cursor is on screen (the end of the selected words), or null. */
    caretBox(active) {
      const selection = window.getSelection();
      if (!selection || !selection.rangeCount || !active.contains(selection.focusNode)) return null;
      const range = selection.getRangeAt(0).cloneRange();
      range.collapse(false);
      const rects = range.getClientRects();
      const box = rects.length ? rects[rects.length - 1] : range.getBoundingClientRect();
      return box && (box.width || box.height) ? box : null;
    },
    /** True when `node` lies in the text of the slide being typed in now (a finger there: the browser's own gestures). */
    inTypedText(node) {
      const active = document.activeElement;
      return !!(this.on && node && active && active.isContentEditable && editorCanvas.scene && editorCanvas.scene.contains(active) && active.contains(node));
    },
    /** Typing started or ended on a tablet or phone: .is-typing (decorations hidden, ✓ Done shown, native gestures). */
    typingChanged() {
      const element = editor.element;
      if (!element) return;
      const active = document.activeElement;
      const typing = this.on && editor.isOpen() && !!(active && active.isContentEditable && editorCanvas.scene && editorCanvas.scene.contains(active));
      element.classList.toggle('is-typing', typing);
      if (typing && editorCommands.tipToast && editorCommands.tipToast.isConnected) { fadeOut(editorCommands.tipToast); editorCommands.tipToast = null; }   // (a tip about the element is no help once the keyboard is up: it would stand over the words being typed)
      requestAnimationFrame(() => this.placeToasts());   // (the strip came back or went: the toasts stand above it)
    },
    /** Typing ended (the text lost the keyboard): the whole slide again, when it was zoomed in for typing. */
    afterTyping() {
      this.typingChanged();
      if (!this.autoZoomed || !editor.isOpen()) return;
      const active = document.activeElement;
      if (active && active.isContentEditable && editorCanvas.scene && editorCanvas.scene.contains(active)) return;   // (another text of the slide)
      this.autoZoomed = false;
      editorTools.setZoom(1);
    },
    /** The on-screen keyboard came or went (`view`: the visual viewport; a test may pass its own). */
    onViewport(view = window.visualViewport) {
      const element = editor.element;
      if (!element || !editor.isOpen() || !view) return;
      const covered = window.innerHeight - view.height;
      const keyboard = this.on && covered > 120 && (view.scale || 1) < 1.05;   // (not a page zoomed with two fingers)
      element.classList.toggle('has-keyboard', keyboard);
      element.classList.toggle('is-field-focus', keyboard && view.height < 480 && this.inPanelField());   // a short screen: the drawer fills the room above the keyboard (css/13)
      element.classList.toggle('is-search-focus', keyboard && view.height < 480 && this.inLayoutSearch());   // a short screen: the + New slide search keeps only the search box, the category tabs step aside (css/13)
      element.style.setProperty('--vv-top', keyboard ? Math.round(view.pageTop !== undefined ? view.pageTop : view.offsetTop) + 'px' : '');
      element.style.setProperty('--vv-height', keyboard ? Math.round(view.height) + 'px' : '');
      requestAnimationFrame(() => {
        if (!editor.isOpen()) return;
        editorCanvas.fit();
        this.docksChanged();
        this.keepInView(this.autoZoomed);
      });
      setTimeout(() => editor.isOpen() && this.keepInView(), 400);   // (again once the sheet has its new size: .36 s)
    },

    /** True when the keyboard is in the search box of the + New slide window. */
    inLayoutSearch() {
      const active = document.activeElement;
      return !!(active && active.matches('.layout-find'));
    },
    /** True when the keyboard is in a field of the properties drawer (not docked beside the slide). */
    inPanelField() {
      const active = document.activeElement;
      return !!(active && active.matches('input, textarea, select') && active.closest('.editor-panel-body') && this.isFolded('right'));
    },
    /** The panel field being typed in, with its name above it, inside the visible part of the panel (above the keyboard). */
    showField(active) {
      const body = active.closest('.editor-panel-body');
      const row = active.closest('.editor-field, .editor-check, label') || active;
      const view = body.getBoundingClientRect(), box = row.getBoundingClientRect(), field = active.getBoundingClientRect();
      if (box.height > view.height - 8) { body.scrollTop += field.bottom - (view.bottom - 8); return; }   // (taller than the room: the field itself at the bottom)
      if (box.top < view.top + 4) body.scrollTop -= view.top + 4 - box.top;
      else if (box.bottom > view.bottom - 4) body.scrollTop += box.bottom - (view.bottom - 4);
    },
    /** The text of `key` worded for a finger: its touch version (key + "Touch") when there is one, no shortcuts in
        brackets, and the swaps of "editor.touchWords" ("Ctrl+Z → ↶ Undo | Double-click → Double-tap | …"). */
    touchWording(key) {
      const variant = key + 'Touch';
      let text = interfaceTexts.template(hasOwn(interfaceTexts.file(), variant) || interfaceTexts.isChanged(variant) ? variant : key);
      text = text.replace(SHORTCUT_HINT, '');
      const rules = interfaceTexts.template('editor.touchWords');
      if (this.wordRules !== rules) { this.wordRules = rules; this.wordSwaps = rules.split(' | ').map(rule => rule.split(' → ')).filter(pair => pair.length === 2 && pair[0]); }
      this.wordSwaps.forEach(([from, to]) => { if (text.includes(from)) text = text.split(from).join(to); });
      return text;
    },
    /** A number typed in a panel field: it goes in after a short pause, while the field keeps the keyboard. */
    onNumberTyped(input) {
      if (!this.on || !input.matches('input[type="number"]') || input.matches('[data-keyframe]')) return;
      clearTimeout(this.liveTimer);
      this.liveTimer = setTimeout(() => this.applyNumber(input), this.liveMs);
    },
    /** Puts the typed number in (the slide follows; the panel is drawn again only when the field is left). The first
        one records the undo step; later ones and the final change join it: one step for the whole number. */
    applyNumber(input) {
      if (!input.isConnected || document.activeElement !== input || input.value === '' || !input.validity.valid) return;
      const live = this.live && this.live.input === input ? this.live : null;
      if (live && live.value === input.value) return;
      editor.keepPanel = true;
      if (live) editor.oneStep = { recorded: true };
      try { editor.onPanelChange({ target: input, type: 'change' }); } finally { editor.keepPanel = false; if (live) editor.oneStep = null; }
      this.live = { input, value: input.value };
    },
    /** The change event of a field applied while typing (it was left, or Enter): the last digits join the same undo step. */
    onNumberChange(event) {
      const live = this.live;
      if (!live || live.input !== event.target) return;
      clearTimeout(this.liveTimer);
      event.stopPropagation();   // (the panel's own change handler does not apply it a second time)
      this.live = null;
      const body = editor.element.querySelector('.editor-panel-body');
      if (live.value !== event.target.value) {
        editor.oneStep = { recorded: true };
        try { editor.onPanelChange({ target: event.target, type: 'change' }); } finally { editor.oneStep = null; }
      } else if (!body.contains(document.activeElement) || document.activeElement === event.target) editor.renderPanel();   // (the fields that follow it; not under another field being typed in)
    },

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
        scenes.map((scene, place) => '<button data-action="touch-move-go" data-to="' + (place + 1) + '"' + (place === index ? ' disabled aria-current="true"' : '') + '><b>' + (place + 1) + '</b> ' +
          escapeHtml(scene.getAttribute('data-title') || scene.getAttribute('data-name')) + '</button>').join(''));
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
      if (scene !== editor.selected) editor.select(scene);
      const menu = editorTools.contextMenu(), row = (action, label) => editorTools.menuItemHtml(action, label);
      menu.innerHTML = row('add-slide', 'editor.menuNewSlideAfter') + row('duplicate-slide', 'editor.duplicateSlide') + row('change-layout', 'editor.changeLayout') + row('slide-up', 'editor.slideUp') + row('slide-down', 'editor.slideDown') + row('slide-move-to', 'editor.touchMoveTo') + row('skip-slide', scene.hasAttribute('data-skip') ? 'editor.menuUnskipSlide' : 'editor.menuSkipSlide') + row('delete-slide', 'editor.deleteSlide');
      editor.element.appendChild(menu);
      menu.hidden = false;
      const box = item.getBoundingClientRect(), atPointer = Number.isFinite(y);   // (a right-click: at the pointer; a long press: above the slide)
      menu.style.left = clamp(atPointer ? x : box.left, 8, window.innerWidth - menu.offsetWidth - 8) + 'px';
      const above = box.top - menu.offsetHeight - 6;   // (above the slide; where there is no room above, below it)
      menu.style.top = (atPointer ? clamp(y, 8, window.innerHeight - menu.offsetHeight - 8) : above >= 8 ? above : clamp(box.bottom + 6, 8, window.innerHeight - menu.offsetHeight - 8)) + 'px';
      const first = menu.querySelector('button:not([disabled])');
      if (first) focusMenuRow(first);
    },
    /** The labelled More of the slide drawer: the open slide's menu, up from the button. */
    slideMore(button) {
      const item = editor.element.querySelector('.editor-slide-list > li.is-selected') || editor.element.querySelector('.editor-slide-list > li');
      const box = button && button.getBoundingClientRect();
      if (item) this.openSlideMenu(item, box ? box.left : undefined, box ? box.top : undefined);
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
      list.querySelectorAll('.is-drop-before, .is-drop-after').forEach(other => other.classList.remove('is-drop-before', 'is-drop-after'));
      if (!item) { current.before = current.pos > start(box) + 40 ? null : undefined; return; }   // past the last: to the end
      const itemBox = item.getBoundingClientRect(), after = current.pos > (start(itemBox) + end(itemBox)) / 2;
      const items = Array.from(list.querySelectorAll(slideItem)), next = after ? items[items.indexOf(item) + 1] : null;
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
    /** Hold-lift-drop for a list of slides: axis 'y' (the drawer's list) or 'x' (the tablet's row, where a hold without moving opens openMenu(item)). */
    setUpSlideList(list, axis = 'y', openMenu = null) {
      const along = this.slideListAxis(axis), { across, point, start, end, slideItem } = along;
      let hold = null, skipClick = false;
      const clear = () => { if (hold) { this.releaseHold(list, hold); hold = null; } };
      list.addEventListener('pointerdown', event => {
        const item = event.pointerType === 'touch' && event.target.closest(slideItem);
        clear();
        if (!item) return;
        const current = hold = { item, x: event.clientX, y: event.clientY, pos: point(event), lifted: false, moved: false, before: undefined, from: point(event), scrolled: 0 };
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
      /** The lifted slide follows the finger along the list (a transform: no layout read). */
      const follow = current => { current.item.style.transform = (across ? 'translateX(' : 'translateY(') + (current.pos - current.from + current.scrolled) + 'px)'; };
      const markDrop = current => this.markSlideDrop(list, current, along);
      list.addEventListener('touchmove', event => { if (hold && hold.lifted) event.preventDefault(); }, { passive: false });   // (the list does not scroll under a lifted slide)
      list.addEventListener('pointerup', () => {
        if (!hold) return;
        const { lifted, moved, item, before } = hold;
        clear();
        if (!lifted) return;
        skipClick = true;
        setTimeout(() => { skipClick = false; }, 400);
        if (!moved && openMenu) { this.swallowClicksUntil = Date.now() + 400; openMenu(item); return; }   // (held without moving: the slide's menu; the lift is no click on the scrim that comes up)
        const all = editor.modelScenes(), target = this.dropPlace(all, Number(item.dataset.index), before);
        if (target !== undefined) editor.moveSlide(all[Number(item.dataset.index)], target);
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
      if (navigator.vibrate) { try { navigator.vibrate(10); } catch (e) { /* no vibration */ } }
    },
    /** A hold on the slide list ends: its timers stop, the slide drops back and the drop marks go. */
    releaseHold(list, hold) {
      clearTimeout(hold.timer);
      clearInterval(hold.scroller);
      hold.item.classList.remove('is-lifted');
      hold.item.style.transform = '';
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
