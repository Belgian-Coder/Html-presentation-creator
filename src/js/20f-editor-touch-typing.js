//@ Section 20f: editorTouch methods for fingers on the canvas (pinch, tap, hold), typing with the on-screen keyboard and numbers typed in panel fields.
//@ inside: const editorTouch = { ... } (from 20f-editor-touch-start)
//@ uses: editorTools, editor, editorCanvas, runSafely, editorCommands, fadeOut, interfaceTexts, hasOwn, SHORTCUT_HINT (from 19-tools-animations-2, 17-editor-core-editor, 18-editor-canvas, 03-helpers, 20c-commands-menus, 03c-interface, 04-texts)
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
      this.buzz();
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
      const active = this.typedText();
      return !!(this.on && node && active && active.contains(node));
    },
    /** The text of the canvas slide that has the keyboard now, or null. */
    typedText() {
      const active = document.activeElement;
      return active && active.isContentEditable && editorCanvas.scene && editorCanvas.scene.contains(active) ? active : null;
    },
    /** Typing started or ended on a tablet or phone: .is-typing (decorations hidden, ✓ Done shown, native gestures). */
    typingChanged() {
      const element = editor.element;
      if (!element) return;
      const typing = this.on && editor.isOpen() && !!this.typedText();
      element.classList.toggle('is-typing', typing);
      if (typing && editorCommands.tipToast && editorCommands.tipToast.isConnected) { fadeOut(editorCommands.tipToast); editorCommands.tipToast = null; }   // (a tip about the element is no help once the keyboard is up: it would stand over the words being typed)
      requestAnimationFrame(() => this.placeToasts());   // (the strip came back or went: the toasts stand above it)
    },
    /** Typing ended (the text lost the keyboard): the whole slide again, when it was zoomed in for typing. */
    afterTyping() {
      this.typingChanged();
      if (!this.autoZoomed || !editor.isOpen()) return;
      if (this.typedText()) return;   // (another text of the slide)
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
      const fold = keyboard && !element.classList.contains('is-compact') && window.innerWidth > window.innerHeight && !(document.activeElement && document.activeElement.closest('.editor-dock'));   // (a wide tablet lying down, typing in the slide: the docks step aside while the keyboard is up)
      if (fold !== !!editorTouch.keyboardFold) { editorTouch.keyboardFold = fold; editorCommands.applyLayout(); }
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
      const step = editor.stepSeq;
      try { editor.onPanelChange({ target: input, type: 'change' }); } finally { editor.keepPanel = false; if (live) editor.oneStep = null; }
      if (live || editor.stepSeq !== step) this.live = { input, value: input.value };   // (a number that changed nothing records no step: the next one needs its own)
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
