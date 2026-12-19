//@ Section 18: editorCanvas methods for selecting an element, the counting-number and chart fields; continues in 18-canvas-select-numbers.
//@ inside: const editorCanvas = { ... } (from 18-editor-canvas-4)
//@ uses: editor, INLINE_TAGS, editorMotion, editorTools, announce, editorTouch, editorCommands, editorLayers, stage, editorNotify (from 17-editor-core-editor, 18-editor-canvas, 20b-editor-motion, 19-tools-animations-2, 03c-interface, 20f-editor-touch-start, 20c-commands-menus, 20-editor-extras, 02-state, 17-editor-core)
//@ where: editor-only
    /* ---- Selecting ---- */
    /** The element a click selects: the clicked element, or the nearest that is not inline text formatting. */
    blockOf(target) {
      const host = target.closest && target.closest('[contenteditable="true"]');
      if (host && this.scene.contains(host)) return host.matches('[data-editor-wrap]') ? host.parentElement : host;   // the text you type in, not its container
      let element = target.closest('svg, math') ? target.closest('svg, math').parentElement : target;   // (a drawing or a formula: its element)
      while (element && element !== this.scene && INLINE_TAGS.has(element.tagName) && !element.matches('.count-up, img')) element = element.parentElement;
      return element && element !== this.scene && this.scene.contains(element) ? element : null;
    },
    /** A path of child numbers from the slide down to an element, so the selection survives a redraw. */
    pathOf(element) {
      const path = [];
      while (element && element !== this.scene) { path.unshift(Array.prototype.indexOf.call(element.parentElement.children, element)); element = element.parentElement; }
      return path;
    },
    /** The element at a path of child numbers from the slide (pathOf), or null. */
    elementAtPath(path) {
      let element = this.scene;
      for (const index of path || []) { element = element && element.children[index]; }
      return element && element !== this.scene ? element : null;
    },
    /** What a screen reader hears for a chosen element: its name; a heading says so ("Heading: Key numbers"). */
    spokenName(element) {
      const name = editorTools.labelOf(element);
      if (!element.matches('h1, h2, h3, h4, h5, h6') || element.hasAttribute('data-editor-name')) return name;
      return element.textContent.trim() ? ui('editor.announceHeading', { text: name }) : ui('editor.announceHeadingEmpty');   // (an empty heading: "Heading (empty)", never "Heading: Heading")
    },
    /** `quiet`: the panel and the selection are not drawn now (the caller draws everything right after). */
    selectElement(element, quiet) {
      if (this.previewRun && element !== this.selected) this.stopPreview();   // a preview belongs to the element it plays on
      if (editorMotion.drawing && element !== this.selected) editorMotion.setDrawing(false);   // Draw a path was for the element before
      if (!element || !editor.byKeyboard) editorTools.keyPicks = [];   // (round 302: the elements kept with Ctrl+Space stay while Tab moves on; a click or Esc lets them go)
      if (!editorTools.group.includes(element)) { editorTools.group = []; editorTools.drawGroup(); }   // a plain click ends a group
      if (this.selected) this.selected.classList.remove('is-editor-selected');
      if (element !== this.selected) this.dropStaleCaret(element);
      if (element && element !== this.selected && editor.byKeyboard) { announce(this.spokenName(element), true); this.spokenAt = Date.now(); }   // (a screen reader hears what is chosen: a heading says so, "Heading: Key numbers")
      this.selected = element || null;
      if (element) editor.picksInHand = false;   // (working on the slide now: Delete is for elements, not the picked slides)
      this.selectedPath = element ? this.pathOf(element) : null;
      editorNotify('editor-selection');
      if (element) element.classList.add('is-editor-selected');
      if (editor.element) {
        editor.panelTab = editorMotion.recording ? 'animations' : ['code', 'comments', 'animations', 'layers'].includes(editor.panelTab) ? editor.panelTab : element ? 'element' : 'slide';   // in Record the timeline stays; those tabs stay
        editorTouch.refreshClear();
        if (!quiet) { if (editorTouch.panelHidden()) editor.panelStale = true; else editor.redrawSoon(['panel']); this.drawSelection(); }   // (a closed drawer: drawn when it opens, editorCommands.openDock)
      }
    },
    /** Removes a text cursor left in a text of the slide outside `element` (after Esc): typed words never land in the text chosen before. */
    dropStaleCaret(element) {
      const selection = window.getSelection(), anchor = selection.rangeCount ? selection.anchorNode : null;
      if (!anchor || !this.scene || !this.scene.contains(anchor) || (element && element.contains(anchor))) return;
      const active = document.activeElement;
      if (active && active.isContentEditable && active.contains(anchor)) {
        if (!element || element.isContentEditable || element.contains(active)) return;   // (still typing there: the press itself moves the cursor)
        active.blur();   // (a picture, chart or shape chosen: the title edit ends and its B/I/U bar goes)
      }
      selection.removeAllRanges();
      editorCommands.hideTextBar();
    },
    /** After a press on the selection's grip or handles (which take no focus): when the keyboard is on the page, at once and when the press ends, it goes to the slide area (Delete, the arrows and Ctrl+D act on the selection). */
    keepKeysOnSlide() {
      const keep = () => { const active = document.activeElement; if (editor.isOpen() && (!active || active === document.body || !active.isConnected)) editor.focusRegion(0, true); };
      keep();
      window.addEventListener('pointerup', () => setTimeout(keep, 0), { once: true });
    },
    /** A press on the canvas: selects, starts a drag, a resize, a marquee or a body drag, or leaves the press to typing. */
    onPointerDown(event) {
      this.downAt = [event.clientX, event.clientY];   // (a click that moved is a drag, not a choice: onPlaceholderClick)
      if (this.stopBodyDrag) this.stopBodyDrag();   // a new press: an earlier one that never got its pointerup waits no longer
      this.touchFresh = false;   // (a finger on an element that was not selected: it selects, it does not move; 20f)
      if (!this.scene) return;
      if (this.leavePanelField(event)) return;   // that change redrew the slide: click again
      if (editorTools.playStep >= 0 && this.stageElement.contains(event.target) && !editorMotion.recording) { editorTools.stopPlaying(); return; }   // a click on the playing slide stops it (in Record it stays, to move things)
      const handle = event.target.closest('.editor-move, .editor-handle, .editor-rotate');
      if (handle && this.selected) {
        this.keepKeysOnSlide();   // (round 246: a press on a grip or a handle takes no focus itself: the keyboard goes to the slide area, never the page)
        if (handle.classList.contains('editor-move') && !this.isFree(this.selected) && !this.canMoveAsGroup() && !this.canFreeMove(this.selected)) { this.startReorder(event); return; }   // a block in the layout: to another place in it, or out (several selected: they all move)
        this.startDrag(event, handle.classList.contains('editor-handle') ? 'resize' : handle.classList.contains('editor-rotate') ? 'rotate' : 'move', handle.dataset.dir);
        return;
      }
      if (this.selected && event.button === 0 && event.pointerType !== 'touch' && !event.shiftKey && this.onSelectionEdge(event) && !this.typingInPress(event)) {   // the selected box's own edge: a drag moves it (free: where you pull; in a layout: to another place in it, or out of it to place it freely)
        const node = this.selected;
        if (!editorLayers.isLocked(node) && !editorLayers.refuses([node])) {
          if (this.isFree(node) || this.canMoveAsGroup() || this.canFreeMove(node)) { event.preventDefault(); this.armBodyDrag(event, node); return; }
          if (this.canReorder(node)) { event.preventDefault(); this.armBodyDrag(event, node, null, () => this.startReorder(event)); return; }
        }
      }
      if (this.selected && event.button === 0 && editorMotion.nearPath(event)) { event.preventDefault(); return; }   // on its motion path: it stays selected (a double-click adds a keyframe there, section 20b)
      if (!this.scene.contains(event.target)) { this.pressBesideSlide(event); return; }
      // an element sent "To the back" lies under the slide's content: a click on it (not on a text) still selects it
      const behindAt = () => document.elementsFromPoint(event.clientX, event.clientY).map(node => node.closest && node.closest('.is-free'))
        .find(node => node && this.scene.contains(node) && parseInt(getComputedStyle(node).zIndex, 10) < 0);
      if (event.button === 0 && this.isEmptySpot(event.target) && !behindAt()) { this.pressEmptySpot(event); return; }
      const { block, part, holder, typingHere } = this.pressedBlock(event, behindAt);
      this.typingNode = typingHere && block && block === this.selected ? document.activeElement : null;   // (a second press in the selected text: you are typing in it)
      const canDrag = node => event.button === 0 && !editorLayers.isLocked(node) && !editorLayers.refuses([node]);
      if (event.shiftKey && block && !typingHere) { event.preventDefault(); editorTools.toggleGroup(block); return; }   // several elements (in the text you type: Shift+click selects words)
      if (holder && holder === this.selected && block === part) {
        if (canDrag(holder)) { this.armBodyDrag(event, holder, () => this.selectElement(part)); return; }
      }
      if (this.pressInsideSelected(event, block, typingHere) && canDrag(this.selected)) {   // a press inside the selected block (a card's number or title): a drag moves the whole block, a click without moving takes the part
        const whole = this.selected, takePart = () => { if (this.selected === whole && block.isConnected) this.selectElement(block); };
        if (this.isFree(whole) || this.canMoveAsGroup()) { this.armBodyDrag(event, whole, takePart); return; }
        if (this.canReorder(whole)) { this.armBodyDrag(event, whole, takePart, () => this.startReorder(event)); return; }
      }
      if (this.pressOnOwnArea(event, block, typingHere) && canDrag(block) && !this.isFree(block) && !this.canMoveAsGroup() && this.canReorder(block)) {   // the selected block's own empty inside (a card's padding): grab anywhere, as on its edge
        if (block.querySelectorAll('[contenteditable="true"]').length !== 1) { event.preventDefault(); this.blurTypingIn(this.scene); }   // (a click on it with one text still puts the cursor there)
        this.armBodyDrag(event, block, null, () => this.startReorder(event));
        return;
      }
      this.touchFresh = event.pointerType === 'touch' && block !== this.selected;
      if (block !== this.selected) this.selectElement(block);
      if (block && !typingHere && !event.target.closest('[contenteditable="true"]') && block.querySelectorAll('[contenteditable="true"]').length !== 1) {   // a press beside the texts of a block with several (the gap between cards): no cursor in a text next to it (beside a point's one text: the cursor goes to it)
        event.preventDefault();
        this.blurTypingIn(this.scene);
      }
      // a freely placed element moves when you drag it anywhere (not only by its handle); a text you are typing in selects words instead
      if (block && !typingHere && (this.isFree(block) || this.canMoveAsGroup()) && canDrag(block)) this.armBodyDrag(event, block);   // (several selected: all of them)
      // a block in the layout that is no text (an image, a chart; a finger also on a text that is already selected): a drag moves it to another place in the layout, or out of it
      else if (block && !typingHere && (!this.hasText(block) || (event.pointerType === 'touch' && !this.touchFresh)) && this.canReorder(block) && canDrag(block)) this.armBodyDrag(event, block, null, () => this.startReorder(event));
      // a picture or chart in the slide's own column (no layout box around it): a drag places it freely and moves it, one undo step
      else if (block && !typingHere && !this.hasText(block) && this.canFreeMove(block) && canDrag(block)) this.armBodyDrag(event, block);
    },
    /** A counting number double-clicked (or Enter on it): its "Counts up to" field in the Element tab gets the cursor, its words selected, so typing a new number applies with Enter (the panel draws it, then takeNumberFocus runs; a closed panel keeps the focus on the slide; one click only selects it, so Delete, the arrows and Ctrl+D keep acting on the number). */
    focusNumberField(number) {
      this.numberFocus = { number, until: Date.now() + 1500 };
      editor.redrawSoon(['panel']);
    },
    /** Called when the panel was drawn: the field a click on a number asked the cursor for gets it (once). */
    takeNumberFocus(body) {
      const wanted = this.numberFocus;
      if (!wanted) return;
      if (Date.now() > wanted.until || this.selected !== wanted.number) { this.numberFocus = null; return; }
      const field = editorTouch.panelHidden() ? null : body.querySelector('[data-element-field="countUp"]');
      if (!field) return;
      this.numberFocus = null;
      field.focus({ preventScroll: true });
      field.select();
    },
    /** True when a mouse or pen press lands on a part inside the selected block (not a text being typed in): a drag then moves the block, as in Keynote or Figma (a finger keeps its own rules, 20f). */
    pressInsideSelected(event, block, typingHere) {
      const whole = this.selected;
      return !!(whole && block && block !== whole && whole.contains(block) && !whole.isContentEditable && !typingHere && event.button === 0 && !event.shiftKey && event.pointerType !== 'touch');
    },
    /** True when a mouse or pen press lands on the selected block itself, beside its texts (its padding, the gap between its parts): a drag there moves it. */
    pressOnOwnArea(event, block, typingHere) {
      return !!(block && block === this.selected && !block.isContentEditable && !typingHere && event.button === 0 && !event.shiftKey && event.pointerType !== 'touch' &&
        !(event.target.closest && event.target.closest('[contenteditable="true"]')));
    },
    /** True when the press lands in the text being typed in (its caret and word selection win over the edge drag). */
    typingInPress(event) {
      const active = document.activeElement;
      return !!(active && active === this.typingNode && active.contains(event.target));
    },
    /** True when the press lies on the frame of the selected element: within 6 screen pixels of its border, inside or out (a box too small for a middle has only frame). */
    onSelectionEdge(event) {
      const box = this.selected.getBoundingClientRect(), band = 6;
      const x = event.clientX, y = event.clientY;
      const near = x >= box.left - band && x <= box.right + band && y >= box.top - band && y <= box.bottom + band;
      const inside = x > box.left + band && x < box.right - band && y > box.top + band && y < box.bottom - band;
      return near && !inside;
    },
    /** A panel field typed in, then a press on the slide: the field is left now, so its change goes to its own element. True when that redrew the slide. */
    leavePanelField(event) {
      // (later, the new selection would already be there: the value, or a shared animation's timing, would land on the wrong one)
      const field = document.activeElement;
      if (!field || !field.closest('.editor-panel-body') || !field.matches('input:not([type="checkbox"]), textarea')) return false;
      field.blur();
      return !event.target.isConnected;
    },
    /** A press beside the slide: the logo opens its settings, the space around the slide clears the selection and draws a box that selects. */
    pressBesideSlide(event) {
      const logo = event.target.closest('.logo');
      if (logo && logo.parentElement === this.stageElement) { editorLayers.openLogoSettings(); return; }   // the logo: its settings (Presentation tab; not the one of a transition preview)
      const area = event.target.matches('.editor-canvas-scroll') ? event.target : null;
      if (area && (event.offsetX >= area.clientWidth || event.offsetY >= area.clientHeight)) return;   // its scroll bar (zoomed in)
      if (event.target.closest('.editor-stage-box') || event.target.matches('.editor-canvas, .editor-canvas-scroll')) {
        const active = document.activeElement;
        if (active && active.isContentEditable && this.scene.contains(active)) { this.finishTyping(); active.blur(); }   // the press ends typing (a number typed in place is kept)
        if (!event.shiftKey) this.selectElement(null);
        if (event.button === 0) { event.preventDefault(); this.armMarquee(event); }   // drawn from around the slide: a box that selects what is in it
      }
    },
    /** A press on an empty spot of the slide: typing stops, a drag draws a box that selects, a click (without Shift) selects nothing. */
    pressEmptySpot(event) {
      event.preventDefault();   // no text cursor, no words selected on the way
      const active = document.activeElement;
      if (active && active.isContentEditable && this.scene.contains(active)) { this.finishTyping(); active.blur(); }
      this.armMarquee(event);
      if (!event.shiftKey) this.selectElement(null);   // (a click on empty space: nothing chosen; the slide's box is reached by Alt+↑, Tab or Layers; Shift adds to the selection)
    },
    /** The level Esc steps out to from `element`: the item, picture frame, free element or group around it (what a first click takes), or null. */
    outerLevelOf(element) {
      const item = element && (element.isContentEditable || element.matches('.count-up')) ? this.itemOf(element) : null;
      for (let node = element && element.parentElement; node && node !== this.scene; node = node.parentElement) {
        if (node === item || node.matches('[data-group], .is-free, .image-frame, .video-frame')) return node;
      }
      return null;
    },
    /** True when `node` is a text or holds one. */
    hasText(node) { return node.isContentEditable || !!node.querySelector('[contenteditable="true"]'); },
    /** Stops typing in a text inside `container` (the cursor leaves it). */
    blurTypingIn(container) {
      const active = document.activeElement;
      if (active && active.isContentEditable && container.contains(active)) active.blur();
    },
    /** What a press on the slide takes, one level per click: an element behind the content, the free element a part belongs to, a picture's frame,
        the group around it, the item (card, step) around a text. Returns { block, part (the pressed block itself), holder (its free element), typingHere }. */
    pressedBlock(event, behindAt) {
      let block = this.blockOf(event.target);
      const typingHere = document.activeElement && document.activeElement.isContentEditable && document.activeElement.contains(event.target);
      if (!block || !block.isContentEditable) {
        const behind = behindAt();
        if (behind && (!block || !this.isFree(block))) block = behind;
      }
      // a part of a freely placed element that is no text (the image in its frame) stands for that element, so a drag moves it;
      // once the element is selected, a click (without moving) reaches the part
      // (a shape's text counts as a part too: the first press takes the shape, a click on the selected shape types in it)
      const holder = block && !this.isFree(block) && (!this.hasText(block) || block.matches('.shape > .shape-text')) && block.parentElement ? block.parentElement.closest('.is-free') : null;
      const part = block;
      const inShapeText = part && part.matches('.shape > .shape-text');
      if (holder && this.scene.contains(holder) && (event.shiftKey || holder !== this.selected) && !(inShapeText && typingHere)) {   // (typing in a shape's text: a click stays in it)
        block = holder;
        if (inShapeText && !event.shiftKey) {   // the press takes the shape: no cursor in its text yet (keys then move or delete the shape)
          event.preventDefault();
          this.blurTypingIn(this.scene);
        }
      }
      const frame = block && block.matches('img, video') && block.parentElement.matches('.image-frame, .video-frame') ? block.parentElement : null;
      if (frame && frame !== this.selected && this.canFreeResize(frame)) block = frame;   // a picture in the layout: the first click takes its frame (corners show), the next one the picture
      const codeBox = block && !typingHere && !event.shiftKey && block.closest('.fx-code');   // (round 290: a code window: the first click takes the window, the next one a line)
      if (codeBox && codeBox !== block && this.scene.contains(codeBox) && !(this.selected && codeBox.contains(this.selected))) { block = codeBox; event.preventDefault(); this.blurTypingIn(codeBox); }
      // in a group (Ctrl+G): the first click takes the whole group, the next one what lies in it (nested: one level per click)
      const groups = [];
      for (let node = block && block.parentElement; node && node !== this.scene; node = node.parentElement) if (node.hasAttribute('data-group')) groups.unshift(node);
      const outside = groups.find(groupBox => !(this.selected && groupBox.contains(this.selected)));
      if (outside && !typingHere) {
        block = outside;
        event.preventDefault();   // the press takes the group: no cursor in a text of it (keys move or ungroup the group)
        this.blurTypingIn(outside);
      }
      // a text in an item with several texts (a card, a step): the first click takes the item (its bar, Animate), the next one types in the text
      const item = block === part && block && block.isContentEditable && !typingHere && !event.shiftKey && event.button === 0 ? this.itemOf(block) : null;
      if (item && !(this.selected && item.contains(this.selected))) {
        block = item;
        event.preventDefault();
        this.blurTypingIn(this.scene);
        this.typeHintFor = item;   // (drawSelection says "Click again to type" under it)
      }
      return { block, part, holder, typingHere };
    },
    /** The item a text belongs to: a card, step or list line that holds several texts and has siblings like it (null for a lone text, a table cell or a slide column). */
    itemOf(text) {
      for (let node = text.parentElement; node && node !== this.scene && node.parentElement && node.parentElement !== this.scene; node = node.parentElement) {
        if (node.matches('table, thead, tbody, tfoot, tr, .content, [data-group], .is-free, .speaker-notes')) return null;
        if (node.querySelectorAll(this.textParts).length < 2) continue;
        return this.hasAlikeSibling(node) ? node : null;
      }
      return null;
    },
    /** What counts as a text of an item: a text you type in, or a counting number. */
    textParts: '[contenteditable="true"], .count-up',
    /** True when `node` has a sibling of the same tag and first class (a row, tile or card of a repeated set). */
    hasAlikeSibling(node) {
      return !!node.parentElement && Array.from(node.parentElement.children).some(other => other !== node && other.tagName === node.tagName && other.classList[0] === node.classList[0]);
    },
    /** The block a picture or video stands for: its frame (the click selects the img or video inside it); anything else is itself. */
    frameOf(element) {
      return element && element.matches && element.matches('.image-frame > img, .video-frame > video') ? element.parentElement : element;
    },
    /** What Duplicate, Delete, Move up and Move down act on: a text or counting number that is the only content of a repeated row, tile or card
        (a point's words, a stat's number) stands for that row; a text in an item with several texts stands for the item; anything else is itself. */
    repeatUnitOf(element) {
      element = this.frameOf(element);
      if (!element || !element.matches || !(element.isContentEditable || element.matches('.count-up'))) return element;
      const item = this.itemOf(element);
      if (item) return item;
      if (this.hasAlikeSibling(element)) return element;
      const own = element.querySelectorAll(this.textParts).length + (element.matches(this.textParts) ? 1 : 0);
      for (let node = element.parentElement; node && node !== this.scene && node.parentElement && node.parentElement !== this.scene; node = node.parentElement) {
        if (node.matches('table, thead, tbody, tfoot, tr, td, th, .content, [data-group], .is-free, .speaker-notes') || node.querySelectorAll(this.textParts).length > own) return element;
        if (this.hasAlikeSibling(node)) return node;
      }
      return element;
    },
