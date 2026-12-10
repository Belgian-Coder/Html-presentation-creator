//@ Section 18: editorCanvas methods for selecting, numbers typed in place, picture placeholders, double-click, marquee and body drag.
//@ inside: const editorCanvas = { ... } (from 18-editor-canvas-3)
//@ uses: editor, INLINE_TAGS, editorMotion, editorTools, announce, editorTouch, editorCommands, motion, editorLayers, stage, editorEffects, chartRows, splitCountUpTyped, showToast, writeTextItem, ui, documentDecimalMark, mediaShrink, addAsset, writeAssetsOf, runSafely (from 17-editor-core, 18-editor-canvas, 20b-editor-motion, 19-tools-animations-2, 03c-interface, 20f-editor-touch, 20c-commands-menus, 05-sync, 20-editor-extras, 02-state, 18-canvas-effects, 07-fx-charts-3, 14-texts, 04-texts, 05b-numbers, 17-editor-shrink, 15-images, 03-helpers)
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
    /** `quiet`: the panel and the selection are not drawn now (the caller draws everything right after). */
    selectElement(element, quiet) {
      if (this.previewRun && element !== this.selected) this.stopPreview();   // a preview belongs to the element it plays on
      if (editorMotion.drawing && element !== this.selected) editorMotion.setDrawing(false);   // Draw a path was for the element before
      if (!editorTools.group.includes(element)) { editorTools.group = []; editorTools.drawGroup(); }   // a plain click ends a group
      if (this.selected) this.selected.classList.remove('is-editor-selected');
      if (element !== this.selected) this.dropStaleCaret(element);
      if (element && element !== this.selected && editor.byKeyboard) announce(editorTools.labelOf(element), true);   // (a screen reader hears what is chosen)
      this.selected = element || null;
      if (element) editor.picksInHand = false;   // (working on the slide now: Delete is for elements, not the picked slides)
      this.selectedPath = element ? this.pathOf(element) : null;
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
        if (handle.classList.contains('editor-move') && !this.isFree(this.selected) && !this.canMoveAsGroup()) { this.startReorder(event); return; }   // a block in the layout: to another place in it, or out (several selected: they all move)
        this.startDrag(event, handle.classList.contains('editor-handle') ? 'resize' : handle.classList.contains('editor-rotate') ? 'rotate' : 'move', handle.dataset.dir);
        return;
      }
      if (this.selected && event.button === 0 && event.pointerType !== 'touch' && !event.shiftKey && this.onSelectionEdge(event) && !this.typingInPress(event)) {   // the selected box's own edge: a drag moves it (free: where you pull; in a layout: to another place in it, or out of it to place it freely)
        const node = this.selected;
        if (!editorLayers.isLocked(node) && !editorLayers.refuses([node])) {
          if (this.isFree(node) || this.canMoveAsGroup()) { event.preventDefault(); this.armBodyDrag(event, node); return; }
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
    /** What Duplicate, Delete, Move up and Move down act on: a text or counting number that is the only content of a repeated row, tile or card
        (a point's words, a stat's number) stands for that row; a text in an item with several texts stands for the item; anything else is itself. */
    repeatUnitOf(element) {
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
    /** The element whose numbers sit under `target`: a counting number, a chart, or an effect with a list that opens as a grid; null elsewhere. */
    dataOf(target, doubleClick) {
      const plain = target.closest('.count-up, .chart');
      if (plain) return plain;
      if (doubleClick && target.closest('[contenteditable]:not([contenteditable="false"])')) return null;   // (a double-click in a text of an effect selects a word; the right-click and the touch bar's Edit data… still open the grid)
      const found = editorEffects.hasGrid(target) && editorEffects.find(target);
      return found ? found.element : null;
    },
    /** The numbers of a chart, a counting number or a table: its fields in the Element tab, ready to type (a chart: its grid). A double-click, or the touch bar's Numbers button. */
    openNumbers(block) {
      if (block !== this.selected) this.selectElement(block);
      editor.panelTab = 'element';
      editor.renderPanel();
      editorCommands.openDock('right');
      if (block.matches('table')) return;
      const field = editor.element.querySelector('.editor-panel-body [data-element-field="' + (block.matches('.chart') ? 'chartRows' : 'countUp') + '"]');
      const grid = (field ? field.closest('.editor-field') : editor.element.querySelector('.editor-panel-body')).querySelector('.editor-grid-open');
      if (grid) { grid.click(); return; }   // (a chart or an effect with a list: its numbers in the grid, not the raw rows)
      if (field) { editor.unfoldAround(field); field.scrollIntoView({ block: 'center' }); field.focus(); if (field.select) field.select(); }
    },
    /** A counted number typed in on the slide (a double-click on it): Enter, Tab, Esc or a click elsewhere sets its end value (as Esc keeps typed words).
        Only the number itself is editable, so the words beside it (a "%", a unit) are never typed in by accident. */
    editNumberInPlace(number) {
      const block = number.closest('.stat') || number;
      if (block !== this.selected) this.selectElement(block);
      const was = number.textContent, editable = number.getAttribute('contenteditable');
      let done = false;
      const finish = keep => {
        if (done) return;
        done = true;
        number.removeEventListener('keydown', onKey);
        number.removeEventListener('blur', onBlur);
        number.removeEventListener('input', onInput);
        number.removeEventListener('paste', onPaste);
        const typed = number.textContent;
        if (editable === null) number.removeAttribute('contenteditable'); else number.setAttribute('contenteditable', editable);
        number.removeAttribute('spellcheck');
        number.textContent = was;
        if (!keep || typed.trim() === was.trim()) return;
        const parts = splitCountUpTyped(typed);
        if (!parts) { showToast(this.badNumberText()); return; }
        this.change(() => { writeTextItem({ kind: 'number', element: number }, parts.value); this.placeCountUpWords(number, parts); });
      };
      const onKey = event => {
        if (!['Enter', 'Tab', 'Escape'].includes(event.key)) return;
        event.preventDefault();
        event.stopPropagation();
        finish(true);
      };
      const onBlur = () => finish(true);
      const onInput = event => event.stopPropagation();   // (not the canvas's typing: one change when it is done)
      const onPaste = event => { event.preventDefault(); event.stopPropagation(); document.execCommand('insertText', false, (event.clipboardData.getData('text/plain') || '').replace(/\s+/g, ' ').trim()); };
      number.setAttribute('contenteditable', 'true');
      number.setAttribute('spellcheck', 'false');
      number.addEventListener('keydown', onKey);
      number.addEventListener('blur', onBlur);
      number.addEventListener('input', onInput);
      number.addEventListener('paste', onPaste);
      number.focus({ preventScroll: true });
      const range = document.createRange(), selection = window.getSelection();
      range.selectNodeContents(number);
      selection.removeAllRanges();
      selection.addRange(range);
    },
    /** Words typed with a count-up's number (splitCountUpTyped: "€ " before, " Md €" after) go into the text beside it, unless that text already starts (or ends) with them;
        a "%" or a currency sign alone is its data-unit (adoptCountUpUnit), written the way the shown language writes it. */
    placeCountUpWords(number, parts) {
      const unit = [parts.after.trim(), parts.before.trim()].find(word => /^[%$\u20ac\u00a3\u00a5]$/.test(word));
      if (unit) { adoptCountUpUnit(number); number.setAttribute('data-unit', unit); number.textContent = countUpText(number, parseFloat(number.dataset.to)); }
      const after = parts.after.trim() === unit ? '' : parts.after.trim(), before = parts.before.trim() === unit ? '' : parts.before.trim();
      const unitOnly = node => !!node && /^[^\s\d]{1,5}$/.test(node.textContent.trim());   // ("%", "M", "k", "€": a unit alone, which a typed unit replaces: "1,2 mln", not "1,2 mln%")
      const place = (neighbour, typed, words, side) => {
        if (!words) return;
        const text = neighbour ? neighbour.textContent : '';
        if (side === 'after' ? text.trimStart().startsWith(words) : text.trimEnd().endsWith(words)) return;
        const past = neighbour && neighbour.nodeType === 3 && !text.trim() ? neighbour[side === 'after' ? 'nextSibling' : 'previousSibling'] : null;   // (a space between them: the unit after it)
        if (unitOnly(neighbour)) neighbour.textContent = typed;
        else if (unitOnly(past)) { past.textContent = typed.trim(); }
        else if (side === 'after') number.after(typed); else number.before(typed);
      };
      place(number.nextSibling, parts.after, after, 'after');
      place(number.previousSibling, parts.before, before, 'before');
    },
    /** "That is not a number", with the decimal sign of this presentation (as the Number field's note). */
    badNumberText() { return ui(documentDecimalMark() === ',' ? 'editor.badNumberComma' : 'editor.badNumber'); },
    /** A double-click on an empty spot of the slide: a text box there, ready to type in. */
    /** A picture placeholder (the "image and text" layout): a picture chosen for it takes its place (same place in the
        layout, same way of appearing), one undo step. `file`: one already given (dropped or pasted on it), no file chooser. */
    fillPlaceholder(placeholder, file) {
      if (!placeholder) return;
      const replay = { kind: 'placeholder', slide: editor.selected.getAttribute('data-name'), tag: '.image-placeholder', index: Array.from(this.scene.querySelectorAll('.image-placeholder')).indexOf(placeholder) };
      const use = chosen => this.readFile(chosen, dataUrl => this.useForPlaceholder(placeholder, chosen, dataUrl, replay.index), replay);
      if (file) use(file); else this.pickFile('image/*', use);
    },
    /** The chosen picture takes the placeholder's place (one undo step). */
    useForPlaceholder(placeholder, file, dataUrl, index) {
      this.decodePicture(dataUrl).then(shown => {   // (decoded first: its height is known when it is fitted on the slide; one it cannot show leaves the placeholder)
        if (!shown) return;
        const target = placeholder.isConnected ? placeholder : this.scene && index >= 0 ? this.scene.querySelectorAll('.image-placeholder')[index] : null;   // (the slide was redrawn meanwhile: the same placeholder by its place)
        if (target) { this.placeholderPicture(target, file, dataUrl); mediaShrink.offerFor(dataUrl); }   // (a phone photo: Make smaller is offered)
      });
    },
    /** The chosen picture replaces the placeholder (same place and size), as one undo step. */
    placeholderPicture(placeholder, file, dataUrl) {
      editor.nextLabel = ui('editor.historyPicture');
      this.change(() => {
        const assets = editor.modelAssets();
        const name = addAsset(assets, dataUrl, editor.selected.getAttribute('data-name') + '-' + file.name.replace(/\.[^.]+$/, ''));
        writeAssetsOf(editor.model, assets);
        const frame = document.createElement('div');
        frame.className = Array.from(placeholder.classList).filter(name => name !== 'image-placeholder').concat('image-frame').join(' ');
        if (placeholder.getAttribute('style')) frame.setAttribute('style', placeholder.getAttribute('style'));
        Array.from(placeholder.attributes).forEach(attribute => { if (/^data-/.test(attribute.name) && attribute.name !== 'data-sample') frame.setAttribute(attribute.name, attribute.value); });   // (your own picture: no longer the layout's example)
        frame.innerHTML = '<img alt="">';
        frame.firstChild.setAttribute('alt', this.altOfFile(file));
        frame.firstChild.setAttribute('data-asset', name);
        frame.firstChild.setAttribute('src', dataUrl);
        placeholder.replaceWith(frame);
        this.selected = frame;
        runSafely('picture size', () => this.fitNewPicture(frame));   // (a tall photo would run off the slide)
      }, { rerender: true });
      editor.nextLabel = null;
    },
    /** One click on a picture placeholder opens the picture chooser (a press that moved, or with a key held, only selects). */
    onPlaceholderClick(event) {
      const placeholder = event.button === 0 && event.detail === 1 && !event.shiftKey && !event.ctrlKey && !event.metaKey && editorTools.playStep < 0 && this.scene && this.scene.contains(event.target) && event.target.closest('.image-placeholder');
      if (!placeholder || (this.downAt && Math.hypot(event.clientX - this.downAt[0], event.clientY - this.downAt[1]) > 4)) return;
      if (placeholder !== this.selected) this.selectElement(placeholder);
      this.fillPlaceholder(placeholder);
    },
    /** A double-click: fills a picture placeholder or an empty video, opens Crop or the numbers, or puts a text box on an empty spot. */
    onDoubleClick(event) {
      const counting = event.button === 0 && this.scene && this.scene.contains(event.target) && event.target.closest('.count-up');
      if (counting && !editorLayers.isLocked(counting)) { event.preventDefault(); if (counting !== this.selected) this.selectElement(counting); this.focusNumberField(counting); return; }   // (the Counts up to field gets the cursor)
      const placeholder = event.button === 0 && this.scene && this.scene.contains(event.target) && event.target.closest('.image-placeholder');
      if (placeholder) { event.preventDefault(); if (placeholder !== this.selected) this.selectElement(placeholder); this.fillPlaceholder(placeholder); return; }
      const formula = event.button === 0 && this.scene && this.scene.contains(event.target) && event.target.closest('.formula');
      if (formula && !editorLayers.isLocked(formula)) { event.preventDefault(); if (formula !== this.selected) this.selectElement(formula); editorFormula.open(formula); return; }   // a formula: the Formula window (section 19e)
      const emptyVideo = event.button === 0 && this.scene && this.scene.contains(event.target) && event.target.closest('.video-frame');
      if (emptyVideo && !(emptyVideo.querySelector('video').getAttribute('data-asset') || '').trim()) {   // an empty video asks for a file
        event.preventDefault(); if (emptyVideo !== this.selected) this.selectElement(emptyVideo); this.runAction('replace-video'); return;
      }
      // a picture: crop it on the slide (the placeholder picture asks for a file instead)
      const picture = event.button === 0 && editorTools.playStep < 0 && this.scene && this.scene.contains(event.target) && !this.stageElement.querySelector('.editor-motion-path') && event.target.closest('img');
      if (picture && !editorLayers.isLocked(picture)) {
        event.preventDefault();
        const block = this.blockOf(picture) || picture;
        if (block !== this.selected) this.selectElement(block);
        if (picture.getAttribute('data-asset') === 'img/placeholder.svg') this.pickFile('image/*', file => this.replaceMedia(picture, file));
        else editorTools.openCrop(picture);
        return;
      }
      // a number that counts up or a chart: its value (its rows) in the Element tab, ready to type (as a double-click on a
      // chart in PowerPoint opens its data)
      const data = event.button === 0 && !event.target.closest('figcaption, .chart-caption') && editorTools.playStep < 0 && this.scene && this.scene.contains(event.target) && !this.stageElement.querySelector('.editor-motion-path') && this.dataOf(event.target, true);   // (not while a motion path shows: a double-click there adds a point)   // (its caption: a text to type in, not its rows)
      if (data) {
        event.preventDefault();
        if (data.matches('.count-up') && !data.children.length && !editorLayers.isLocked(data)) { this.editNumberInPlace(data); return; }   // (a number: typed in on the slide)
        this.openNumbers(data.matches('.chart') ? data : (data.closest('.stat') || data));
        return;
      }
      if (event.button !== 0 || event.shiftKey || editorTools.playStep >= 0 || !this.isEmptySpot(event.target)) return;
      event.preventDefault();
      this.selectElement(null);
      this.insertBlock('textbox', this.stagePoint(event));
    },
    /** The slide itself, or its layout column, where no element lies (a click there selects nothing in particular). */
    isEmptySpot(target) {
      return !!this.scene && (target === this.scene || (target.parentElement === this.scene && target.classList.contains('content')));
    },
    /** Where the pointer is, in slide pixels (the canvas is scaled and may be zoomed and scrolled). */
    stagePoint(event) {
      const box = this.stageElement.getBoundingClientRect();
      return { x: (event.clientX - box.left) / this.scale, y: (event.clientY - box.top) / this.scale };
    },
    /** A drag from an empty spot: a dashed box; let go and everything that lies wholly inside it is selected (Shift: added). Esc cancels. */
    armMarquee(downEvent) {
      const overlay = this.stageElement.querySelector('.editor-overlay');
      if (!overlay) return;
      const from = this.stagePoint(downEvent);
      let box = null, mark = null;
      const onMove = moveEvent => {
        if (moveEvent.pointerType === 'mouse' && !(moveEvent.buttons & 1)) { box = null; stop(); return; }   // its release was lost (outside the window)
        if (!box && Math.abs(moveEvent.clientX - downEvent.clientX) + Math.abs(moveEvent.clientY - downEvent.clientY) < 6) return;
        if (window.getSelection() && !window.getSelection().isCollapsed) window.getSelection().removeAllRanges();
        if (!mark) {
          mark = document.createElement('div');
          mark.className = 'editor-marquee';
          overlay.appendChild(mark);
          editor.element.classList.add('is-moving');   // no text gets selected on the way (css/13)
          if (window.getSelection()) window.getSelection().removeAllRanges();
        }
        const to = this.stagePoint(moveEvent);
        box = { left: Math.min(from.x, to.x), top: Math.min(from.y, to.y), width: Math.abs(to.x - from.x), height: Math.abs(to.y - from.y) };
        Object.assign(mark.style, { left: box.left + 'px', top: box.top + 'px', width: box.width + 'px', height: box.height + 'px' });
      };
      const stop = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', stop);
        window.removeEventListener('keydown', onKey, true);
        if (mark) mark.remove();
        editor.element.classList.remove('is-moving');
      };
      const onUp = () => { stop(); if (box) editorTools.selectInBox(box, downEvent.shiftKey); };
      const onKey = keyEvent => { if (keyEvent.key === 'Escape') { keyEvent.preventDefault(); keyEvent.stopPropagation(); box = null; stop(); } };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', stop);
      window.addEventListener('keydown', onKey, true);
    },
    /** Waits for the pointer to really move (a click still places the cursor in a text), then drags like the move handle. */
    armBodyDrag(downEvent, block, onClick, onStart) {
      if (this.stopBodyDrag) this.stopBodyDrag();   // only one at a time
      const stop = this.stopBodyDrag = () => {
        this.stopBodyDrag = null;
        document.removeEventListener('pointermove', onMove, true);
        document.removeEventListener('pointerup', onUp, true);
        document.removeEventListener('pointercancel', stop, true);
        document.removeEventListener('dragstart', noNativeDrag, true);
      };
      const onUp = () => { stop(); if (onClick) onClick(); };   // let go without moving: a click
      const noNativeDrag = event => event.preventDefault();   // an image would start the browser's own drag (and no pointerup would come)
      const onMove = moveEvent => {
        if (moveEvent.pointerType === 'mouse' && !(moveEvent.buttons & 1)) { stop(); return; }   // the mouse moves with no button held: its release was lost (outside the window), no drag
        if (Math.abs(moveEvent.clientX - downEvent.clientX) + Math.abs(moveEvent.clientY - downEvent.clientY) < 5) return;
        stop();
        if (downEvent.pointerType === 'touch' && this.touchFresh) return;   // a finger: tap first, then drag (20f)
        if (this.selected !== block || !block.isConnected) return;
        const active = document.activeElement;
        if (active && active !== document.body && block.contains(active)) active.blur();   // no typing in it while it moves
        const selection = window.getSelection();
        if (selection) selection.removeAllRanges();
        editor.element.classList.add('is-moving');   // no text gets selected on the way (css/13); startDrag's end removes it
        const started = onStart ? onStart() : this.startDrag(downEvent, 'move');   // from where the press started
        if (!started) editor.element.classList.remove('is-moving');   // it could not start (e.g. locked)
      };
      document.addEventListener('pointermove', onMove, true);
      document.addEventListener('pointerup', onUp, true);
      document.addEventListener('pointercancel', stop, true);
      document.addEventListener('dragstart', noNativeDrag, true);
    },
