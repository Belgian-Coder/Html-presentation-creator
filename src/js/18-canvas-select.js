//@ Section 18: editorCanvas methods for selecting and free placement (drag, resize, guides).
//@ inside: const editorCanvas = { ... } (from 18-editor-canvas-2)
//@ uses: editor, editorTools, editorLayers, CONFIG, editorMotion, stage, showToast, editorCommands, splitCountUpTyped, writeTextItem, documentDecimalMark (from 14-texts, 05b-numbers, 17-editor-core, 19-tools-animations-2, 20-editor-extras, 01-config, 20b-editor-motion, 02-state, 03c-interface, 20c-commands-menus)
//@ where: editor-only
    /* ---- Selecting ---- */
    /** The element a click selects: the clicked element, or the nearest that is not inline text formatting. */
    blockOf(target) {
      const host = target.closest && target.closest('[contenteditable="true"]');
      if (host && this.scene.contains(host)) return host.matches('[data-editor-wrap]') ? host.parentElement : host;   // the text you type in, not its container
      let element = target.closest('svg') ? target.closest('svg').parentElement : target;
      while (element && element !== this.scene && INLINE_TAGS.has(element.tagName) && !element.matches('.count-up, img')) element = element.parentElement;
      return element && element !== this.scene && this.scene.contains(element) ? element : null;
    },
    /** A path of child numbers from the slide down to an element, so the selection survives a redraw. */
    pathOf(element) {
      const path = [];
      while (element && element !== this.scene) { path.unshift(Array.prototype.indexOf.call(element.parentElement.children, element)); element = element.parentElement; }
      return path;
    },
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
      if (element && element !== this.selected && editor.byKeyboard) announce(editorTools.labelOf(element), true);   // (a screen reader hears what is chosen)
      this.selected = element || null;
      if (element) editor.picksInHand = false;   // (working on the slide now: Delete is for elements, not the picked slides)
      this.selectedPath = element ? this.pathOf(element) : null;
      if (element) element.classList.add('is-editor-selected');
      if (editor.element) {
        editor.panelTab = editorMotion.recording ? 'animations' : ['code', 'comments', 'animations', 'layers'].includes(editor.panelTab) ? editor.panelTab : element ? 'element' : 'slide';   // in Record the timeline stays; those tabs stay
        if (!quiet) { if (editorTouch.panelHidden()) editor.panelStale = true; else editor.redrawSoon(['panel']); this.drawSelection(); }   // (a closed drawer: drawn when it opens, editorCommands.openDock)
      }
    },
    onPointerDown(event) {
      this.downAt = [event.clientX, event.clientY];   // (a click that moved is a drag, not a choice: onPlaceholderClick)
      if (this.stopBodyDrag) this.stopBodyDrag();   // a new press: an earlier one that never got its pointerup waits no longer
      this.touchFresh = false;   // (a finger on an element that was not selected: it selects, it does not move; 20f)
      if (!this.scene) return;
      // a panel field you typed in, then clicked the slide: leave it now, so its change goes to the element it belongs to
      // (later, the new selection would already be there: the value, or a shared animation's timing, would land on the wrong one)
      const field = document.activeElement;
      if (field && field.closest('.editor-panel-body') && field.matches('input:not([type="checkbox"]), textarea')) {
        field.blur();
        if (!event.target.isConnected) return;   // that change redrew the slide: click again
      }
      if (editorTools.playStep >= 0 && this.stageElement.contains(event.target) && !editorMotion.recording) { editorTools.stopPlaying(); return; }   // a click on the playing slide stops it (in Record it stays, to move things)
      const handle = event.target.closest('.editor-move, .editor-handle, .editor-rotate');
      if (handle && this.selected) {
        if (handle.classList.contains('editor-move') && !this.isFree(this.selected) && !this.canMoveAsGroup()) { this.startReorder(event); return; }   // a block in the layout: to another place in it, or out (several selected: they all move)
        this.startDrag(event, handle.classList.contains('editor-handle') ? 'resize' : handle.classList.contains('editor-rotate') ? 'rotate' : 'move', handle.dataset.dir);
        return;
      }
      if (this.selected && event.button === 0 && editorMotion.nearPath(event)) { event.preventDefault(); return; }   // on its motion path: it stays selected (a double-click adds a keyframe there, section 20b)
      if (!this.scene.contains(event.target)) {
        const logo = event.target.closest('.logo');
        if (logo && logo.parentElement === this.stageElement) { editorLayers.openLogoSettings(); return; }   // the logo: its settings (Presentation tab; not the one of a transition preview)
        const area = event.target.matches('.editor-canvas-scroll') ? event.target : null;
        if (area && (event.offsetX >= area.clientWidth || event.offsetY >= area.clientHeight)) return;   // its scroll bar (zoomed in)
        if (event.target.closest('.editor-stage-box') || event.target.matches('.editor-canvas, .editor-canvas-scroll')) {
          if (!event.shiftKey) this.selectElement(null);
          if (event.button === 0) { event.preventDefault(); this.armMarquee(event); }   // drawn from around the slide: a box that selects what is in it
        }
        return;
      }
      // an element sent "To the back" lies under the slide's content: a click on it (not on a text) still selects it
      const behindAt = () => document.elementsFromPoint(event.clientX, event.clientY).map(node => node.closest && node.closest('.is-free'))
        .find(node => node && this.scene.contains(node) && parseInt(getComputedStyle(node).zIndex, 10) < 0);
      if (event.button === 0 && this.isEmptySpot(event.target) && !behindAt()) {   // an empty spot: a drag draws a box that selects (a click: as before)
        event.preventDefault();   // no text cursor, no words selected on the way
        const active = document.activeElement;
        if (active && active.isContentEditable && this.scene.contains(active)) { this.finishTyping(); active.blur(); }
        this.armMarquee(event);
        if (!event.shiftKey) this.selectElement(null);   // (a click on empty space: nothing chosen; the slide's box is reached by Alt+↑, Tab or Layers)
        return;   // (Shift: adds to the selection; the empty spot itself is not one)
      }
      let block = this.blockOf(event.target);
      const typingHere = document.activeElement && document.activeElement.isContentEditable && document.activeElement.contains(event.target);
      if (!block || !block.isContentEditable) {
        const behind = behindAt();
        if (behind && (!block || !this.isFree(block))) block = behind;
      }
      // a part of a freely placed element that is no text (the image in its frame) stands for that element, so a drag moves it;
      // once the element is selected, a click (without moving) reaches the part
      const isText = node => node.isContentEditable || !!node.querySelector('[contenteditable="true"]');
      // (a shape's text counts as a part too: the first press takes the shape, a click on the selected shape types in it)
      const holder = block && !this.isFree(block) && (!isText(block) || block.matches('.shape > .shape-text')) && block.parentElement ? block.parentElement.closest('.is-free') : null;
      const canDrag = node => event.button === 0 && !editorLayers.isLocked(node) && !editorLayers.refuses([node]);
      const part = block;
      const inShapeText = part && part.matches('.shape > .shape-text');
      if (holder && this.scene.contains(holder) && (event.shiftKey || holder !== this.selected) && !(inShapeText && typingHere)) {   // (typing in a shape's text: a click stays in it)
        block = holder;
        if (inShapeText && !event.shiftKey) {   // the press takes the shape: no cursor in its text yet (keys then move or delete the shape)
          event.preventDefault();
          if (document.activeElement && document.activeElement.isContentEditable && this.scene.contains(document.activeElement)) document.activeElement.blur();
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
        if (document.activeElement && document.activeElement.isContentEditable && outside.contains(document.activeElement)) document.activeElement.blur();
      }
      if (event.shiftKey && block && !typingHere) { event.preventDefault(); editorTools.toggleGroup(block); return; }   // several elements (in the text you type: Shift+click selects words)
      if (holder && holder === this.selected && block === part) {
        if (canDrag(holder)) { this.armBodyDrag(event, holder, () => this.selectElement(part)); return; }
      }
      this.touchFresh = event.pointerType === 'touch' && block !== this.selected;
      if (block !== this.selected) this.selectElement(block);
      if (block && !typingHere && !event.target.closest('[contenteditable="true"]') && block.querySelectorAll('[contenteditable="true"]').length !== 1) {   // a press beside the texts of a block with several (the gap between cards): no cursor in a text next to it (beside a point's one text: the cursor goes to it)
        event.preventDefault();
        if (document.activeElement && document.activeElement.isContentEditable && this.scene.contains(document.activeElement)) document.activeElement.blur();
      }
      // a freely placed element moves when you drag it anywhere (not only by its handle); a text you are typing in selects words instead
      if (block && !typingHere && (this.isFree(block) || this.canMoveAsGroup()) && canDrag(block)) this.armBodyDrag(event, block);   // (several selected: all of them)
      // a block in the layout that is no text (an image, a chart; a finger also on a text that is already selected): a drag moves it to another place in the layout, or out of it
      else if (block && !typingHere && (!isText(block) || (event.pointerType === 'touch' && !this.touchFresh)) && this.canReorder(block) && canDrag(block)) this.armBodyDrag(event, block, null, () => this.startReorder(event));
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
    /** A counted number typed in on the slide (a double-click on it): Enter, Tab or a click elsewhere sets its end value, Esc leaves it as it was.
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
        this.change(() => { writeTextItem({ kind: 'number', element: number, typed: parts.number }, parts.value); this.placeCountUpWords(number, parts); });
      };
      const onKey = event => {
        if (!['Enter', 'Tab', 'Escape'].includes(event.key)) return;
        event.preventDefault();
        event.stopPropagation();
        finish(event.key !== 'Escape');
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
    /** Words typed with a count-up's number (splitCountUpTyped: "€ " before, " Md €" after) go into the text beside it, unless that text already starts (or ends) with them. */
    placeCountUpWords(number, parts) {
      const after = parts.after.trim(), before = parts.before.trim();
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
    placeholderPicture(placeholder, file, dataUrl) {
      editor.nextLabel = ui('editor.historyPicture');
      this.change(() => {
        const assets = editor.modelAssets();
        const name = addAsset(assets, dataUrl, editor.selected.getAttribute('data-name') + '-' + file.name.replace(/\.[^.]+$/, ''));
        writeAssetsOf(editor.model, assets);
        const frame = document.createElement('div');
        frame.className = Array.from(placeholder.classList).filter(name => name !== 'image-placeholder').concat('image-frame').join(' ');
        if (placeholder.getAttribute('style')) frame.setAttribute('style', placeholder.getAttribute('style'));
        Array.from(placeholder.attributes).forEach(attribute => { if (/^data-/.test(attribute.name)) frame.setAttribute(attribute.name, attribute.value); });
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
    onDoubleClick(event) {
      const placeholder = event.button === 0 && this.scene && this.scene.contains(event.target) && event.target.closest('.image-placeholder');
      if (placeholder) { event.preventDefault(); if (placeholder !== this.selected) this.selectElement(placeholder); this.fillPlaceholder(placeholder); return; }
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
    /** The outline of the selection and its drag handles (free elements only). */
    drawSelection(typing) {   // `typing`: words were typed; the rest is drawn again only when the box changed
      const outline = this.stageElement && this.stageElement.querySelector('.editor-selection');
      if (!outline) return;
      const drawHints = () => {
        runSafely('effect hints', () => this.drawEffectHints());
        runSafely('comment pins', () => editorComments.drawPins());
        runSafely('caption preview', () => editorCaptions.drawPreview());   // a long caption at its place (round 22B)
      };
      if (!this.selected || !this.scene || !this.scene.contains(this.selected)) { drawHints(); this.typedBox = null; outline.hidden = true; this.arrivedAt = null; editorMotion.drawPath(); editorCommands.placeBar(); return; }
      let box = this.boxInStage(this.selected);
      // a turned element: the outline is its own box, turned the same way (the handles turn with it)
      const angle = parseFloat(this.selected.style.rotate) || 0;
      if (angle) {
        const width = this.selected.offsetWidth, height = this.selected.offsetHeight;
        box = { left: box.left + box.width / 2 - width / 2, top: box.top + box.height / 2 - height / 2, width, height };
      }
      const boxKey = [this.selected, box.left, box.top, box.width, box.height, angle].join();
      if (typing && boxKey === this.typedBox) return;
      this.typedBox = boxKey;
      drawHints();
      outline.hidden = false;
      if (this.arrivedAt !== this.selected) { this.arrivedAt = this.selected; playAgain(outline, 'is-arriving'); }   // (the outline and handles ease in once per selected element, not at every drag step)
      Object.assign(outline.style, { left: box.left + 'px', top: box.top + 'px', width: box.width + 'px', height: box.height + 'px', rotate: angle ? angle + 'deg' : '' });
      outline.style.setProperty('--outline-turn', angle + 'deg');   // the angle label stays upright (css/13)
      outline.classList.toggle('is-free', this.isFree(this.selected));
      outline.classList.toggle('can-reorder', !this.isFree(this.selected) && this.canReorder(this.selected));
      outline.classList.toggle('can-free-resize', this.canFreeResize(this.selected));   // a picture in the layout: its corners size it (css/13)
      outline.classList.toggle('is-group', this.selected.hasAttribute('data-group'));   // a group: its members scale with it when it is resized   // a block in the layout: the move grip
      outline.classList.toggle('is-locked', editorLayers.isLocked(this.selected));   // no drag handles (section 20)
      const onScreen = { width: box.width * this.scale, height: box.height * this.scale };
      outline.classList.toggle('is-small', editorTouch.on && ((onScreen.width < 80 && onScreen.height < 80) || Math.min(onScreen.width, onScreen.height) < 32));   // (a finger: a small element keeps one corner and the grip, css/13)
      // near an edge of the slide the handles move inside, where they can be reached (the slide cuts off what is outside)
      const handle = CONFIG.editor.handlePx / this.scale;   // a handle's size in slide pixels (the same size on screen at any zoom)
      outline.classList.toggle('is-near-top', box.top < handle * 3.2);
      outline.classList.toggle('is-near-left', box.left < handle / 2);
      outline.classList.toggle('is-near-right', CONFIG.stage.width - (box.left + box.width) < handle * 1.5);
      outline.classList.toggle('is-near-bottom', CONFIG.stage.height - (box.top + box.height) < handle * 2.2);
      outline.style.setProperty('--off-left', Math.max(0, -box.left) + 'px');   // how far the outline sticks out of the slide (e.g. turned)
      outline.style.setProperty('--off-top', Math.max(0, -box.top) + 'px');
      outline.style.setProperty('--off-right', Math.max(0, box.left + box.width - CONFIG.stage.width) + 'px');
      outline.style.setProperty('--off-bottom', Math.max(0, box.top + box.height - CONFIG.stage.height) + 'px');
      editorMotion.drawPath();   // its way over the slide (section 20b)
      editorTools.drawGroup();   // the boxes of several selected elements, then the bar above the selection (drawGroup places it, section 20c; once: round 30A)
    },
    /** Effects never run on the editable canvas, so it shows only their texts as written (a gauge: "72%"). Each effect
        that plays gets a faint outline and a small label ("Gauge · plays when presenting", or for one that waits for a
        click "Odometer · 1,284 · starts on click 1") in the overlay: aria-hidden,
        no clicks, never saved (the overlay is not part of the slide). */
    drawEffectHints() {
      const overlay = this.stageElement.querySelector('.editor-overlay');
      if (!overlay || !this.scene) return;
      const seen = new Set();   // (a poll: one hint over its list, not one per bar)
      const found = effectsIn(this.scene).filter(([effect, element]) => (effect.build || effect.enter || effect.step) && element.getClientRects().length)
        .map(([effect, element]) => [effect, element.closest('.fx-poll-list') || element]).filter(([, element]) => !seen.has(element) && seen.add(element));
      const hints = Array.from(overlay.querySelectorAll(':scope > .editor-fx-hint'));
      while (hints.length > found.length) hints.pop().remove();
      found.forEach(([effect, element], index) => {
        let hint = hints[index];
        if (!hint) {
          hint = document.createElement('div');
          hint.className = 'editor-fx-hint';
          hint.setAttribute('aria-hidden', 'true');
          hint.appendChild(document.createElement('span'));
          overlay.insertBefore(hint, overlay.firstChild);   // (under the selection outline)
          hints[index] = hint;
        }
        // one that waits for a click names it and what it shows: "Odometer · 1,284 · starts on click 1"
        const name = effectTitle(effect), click = effectFirstClick(effect, element), target = effectTarget(effect, element);
        const label = !click ? ui('editor.fxHint', { name }) : ui(target ? 'editor.fxHintClickTarget' : 'editor.fxHintClick', { name, target, step: click });
        if (hint.firstChild.textContent !== label) hint.firstChild.textContent = label;
        const box = this.boxInStage(element);
        Object.assign(hint.style, { left: box.left + 'px', top: box.top + 'px', width: box.width + 'px', height: box.height + 'px' });
        hint.classList.toggle('is-low', box.top < 28 / this.scale);
      });
      this.drawStepTags();
    },
    /** While the Animations tab is open: a small tag with its click number ("1", "2") at the corner of every element that appears on a click (overlay, never saved). */
    drawStepTags() {
      const overlay = this.stageElement && this.stageElement.querySelector('.editor-overlay');
      if (!overlay) return;
      const found = editor.panelTab === 'animations' && this.scene ? Array.from(this.scene.querySelectorAll('[data-reveal-step]')).filter(element => revealStepOf(element) > 0 && element.getClientRects().length) : [];
      const tags = Array.from(overlay.querySelectorAll(':scope > .editor-step-tag'));
      while (tags.length > found.length) tags.pop().remove();
      found.forEach((element, index) => {
        const tag = tags[index] || overlay.appendChild(Object.assign(document.createElement('span'), { className: 'editor-step-tag' }));
        tag.setAttribute('aria-hidden', 'true');
        tag.textContent = revealStepOf(element);
        const box = this.boxInStage(element);
        Object.assign(tag.style, { left: box.left + 'px', top: box.top + 'px' });
      });
    },
    /** An element's box in stage pixels (the canvas is scaled). */
    boxInStage(element) {
      const stageBox = this.stageElement.getBoundingClientRect();
      const box = element.getBoundingClientRect();
      return { left: (box.left - stageBox.left) / this.scale, top: (box.top - stageBox.top) / this.scale, width: box.width / this.scale, height: box.height / this.scale };
    },

    /* ---- Free placement: drag, resize, guides ---- */
    isFree(element) { return !!element && element.classList.contains('is-free'); },
    /** The box a free element is placed in: its nearest positioned parent (the slide, or e.g. a card). */
    freeParentOf(element) { return element.parentElement && this.scene.contains(element.parentElement) ? element.parentElement : this.scene; },
    /** The box --x / --y count from: the padding box of the free element's parent, in stage pixels. */
    freeOrigin(element) {
      const parent = this.freeParentOf(element);
      const box = this.boxInStage(parent);
      return { left: box.left + parent.clientLeft, top: box.top + parent.clientTop, width: parent.clientWidth, height: parent.clientHeight };
    },
    setFree(element, on, measured) {
      if (on) {
        const rotation = element.style.rotate;
        element.style.rotate = '';   // measure the element itself, not the box around its rotated shape
        const box = measured ? measured.box : this.boxInStage(element);   // (measured: before others left the layout, freeTogether)
        const contentWidth = measured ? measured.contentWidth : parseFloat(getComputedStyle(element).width) || box.width;
        const parentBox = this.freeOrigin(element);
        element.classList.add('is-free');
        element.style.setProperty('--x', Math.round(box.left - parentBox.left) + 'px');
        element.style.setProperty('--y', Math.round(box.top - parentBox.top) + 'px');
        element.style.setProperty('--w', Math.round(contentWidth) + 'px');   // the CSS width (inside padding and border), as --w sets it
        // taking it out of the layout can move its box (e.g. a card that centres its content): correct once
        const moved = this.boxInStage(element);
        element.style.setProperty('--x', Math.round(this.freeValue(element, '--x') + box.left - moved.left) + 'px');
        element.style.setProperty('--y', Math.round(this.freeValue(element, '--y') + box.top - moved.top) + 'px');
        element.style.rotate = rotation;
      } else {
        element.classList.remove('is-free');
        ['--x', '--y', '--w', '--h'].forEach(name => element.style.removeProperty(name));
      }
      if (!element.getAttribute('style')) element.removeAttribute('style');
    },
    freeValue(element, name) { return parseFloat(element.style.getPropertyValue(name)) || 0; },
    /** Slide › Reset the layout (as PowerPoint's Reset): every part of the layout that was dragged out of its place, sized
        or turned goes back into the layout. What was put on the slide itself (a text box, a shape) stays where it is. */
    resetLayout() {
      if (!this.scene) return;
      const moved = Array.from(this.scene.querySelectorAll('.is-free')).filter(element => element.parentElement !== this.scene && !element.closest('[data-group]') && !element.parentElement.closest('.is-free') && !editorLayers.isLocked(element));   // (a locked layer stays as it is)
      // rows and columns whose order was changed by dragging (data-editor-home: each part's first place)
      const homes = Array.from(this.scene.querySelectorAll('[data-editor-home]')).filter(element => !editorLayers.isLocked(element));
      if (!moved.length && !homes.length) { showToast(ui('editor.resetNothing')); return; }
      this.selectElement(null);
      editor.nextLabel = ui('editor.historyResetLayout');
      try {
        // (its turn and its place in front of or behind the others go too: back in the layout, a z-index could hide it behind the slide)
        this.change(() => {
          moved.forEach(element => { this.setFree(element, false); ['rotate', 'z-index'].forEach(name => element.style.removeProperty(name)); if (!element.getAttribute('style')) element.removeAttribute('style'); });
          new Set(homes.map(element => element.parentElement)).forEach(parent => {
            const children = Array.from(parent.children);
            if (children.every(child => child.hasAttribute('data-editor-home'))) children.sort((a, b) => Number(a.getAttribute('data-editor-home')) - Number(b.getAttribute('data-editor-home'))).forEach(child => parent.appendChild(child));
          });
          homes.forEach(element => element.removeAttribute('data-editor-home'));
        }, { rerender: true });
      } finally { editor.nextLabel = null; }
      showToast(ui('editor.resetDone', { count: moved.length + new Set(homes.map(element => element.parentElement)).size }));
    },
    /** Where a text's size and line height go: a shape's text takes them from its shape (so they scale from its 28 px). */
    /** Gets circled draws its ring as the element's ::after, outside its box: not on a picture, a frame that cuts what
        sticks out (overflow), or an element whose ::after is already its own (a roadmap line, a quote mark, a date's stroke). */
    /** A click effect that only some elements can have: Gets ticked (a point of a list), Gets circled (see below). */
    effectFits(element, effect) {
      if (effect === 'tick') return element.matches('.big-list > li');
      if (effect === 'circled') return this.canBeCircled(element);
      // a duotone image (an SVG filter in its look): Chrome cannot animate a filter list with one in it (kept if it has it already)
      if (['blur', 'glow'].includes(effect) && effect !== element.getAttribute('data-reveal-effect') && element.style.getPropertyValue('--image-look').trim().startsWith('url(')) return false;
      return true;
    },
    canBeCircled(element) {
      if (element.getAttribute('data-reveal-effect') === 'circled') return true;
      if (element.matches('img, video, .quote, .image-frame, .video-frame, .qr-code')) return false;
      return getComputedStyle(element).overflow === 'visible' && getComputedStyle(element, '::after').content === 'none';
    },
    sizeHolderOf(element) { return element && element.matches('.shape > .shape-text') ? element.parentElement : element; },
    /** Several selected (Shift+click) and one of them is dragged or nudged: they all move together. */
    movesAsGroup() { return editorTools.group.length > 1 && editorTools.group.includes(this.selected); },
    /** …and the selected one can move with them (free, or a layout item that can be placed freely; a table cell cannot). */
    canMoveAsGroup() { return this.movesAsGroup() && (this.isFree(this.selected) || this.groupLayoutMembers().includes(this.selected)); },
    /** The selection's items that are still in the layout and can be placed freely (not locked, not inside another
        selected one, not a table's rows or cells): placed freely where they are first, so the whole selection moves. */
    groupLayoutMembers() {
      const group = editorTools.group;
      if (group.some(item => editorLayers.isLocked(item) && !this.isFree(item))) return [];   // a locked one in the layout would slide into the others' places: none leave it
      return group.filter(item => this.scene && item !== this.scene && this.scene.contains(item) && !this.isFree(item) && !editorLayers.isLocked(item) &&
        !group.some(other => other !== item && other.contains(item)) && !item.matches('.speaker-notes, .slide-footer, table.data-table :is(thead, tbody, tr, td, th)'));
    },
