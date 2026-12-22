//@ Section 18: editorCanvas methods for numbers typed in place, picture placeholders, double-click, marquee and body drag, second half of 18-canvas-select.
//@ inside: const editorCanvas = { ... } (from 18-canvas-select)
//@ uses: editor, INLINE_TAGS, editorMotion, editorTools, announce, editorTouch, editorCommands, motion, editorLayers, stage, editorEffects, chartRows, splitCountUpTyped, showToast, writeTextItem, ui, documentDecimalMark, mediaShrink, addAsset, writeAssetsOf, runSafely (from 17-editor-core-editor, 18-editor-canvas, 20b-editor-motion, 19-tools-animations-2, 03c-interface, 20c-commands-menus, 05-sync, 20-editor-extras, 02-state, 18-canvas-effects, 07-fx-charts-3, 14-texts, 04-texts, 05b-numbers, 17-editor-shrink, 15-images, 03-helpers, 20f-editor-touch-start)
//@ where: editor-only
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
        this.numberEdit = null;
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
      this.numberEdit = finish;   // (Save, Undo and another slide take it along: finishTyping; a redraw drops it)
      number.focus({ preventScroll: true });
      const range = document.createRange(), selection = window.getSelection();
      range.selectNodeContents(number);
      selection.removeAllRanges();
      selection.addRange(range);
    },
    /** Round 301: true for a counted number that can be typed over on the slide (no parts inside, not locked, the canvas not playing). */
    isTypableNumber(element) { return !!element && element.matches('.count-up') && !element.children.length && !editorLayers.isLocked(element) && editorTools.playStep < 0; },
    /** Words typed with a count-up's number (splitCountUpTyped: "€ " before, " Md €" after) go into the text beside it, unless that text already starts (or ends) with them;
        a "%" or a currency sign alone is its data-unit (adoptCountUpUnit), written the way the shown language writes it. */
    placeCountUpWords(number, parts) {
      const unit = [parts.after.trim(), parts.before.trim()].find(word => /^[%$\u20ac\u00a3\u00a5]$/.test(word));
      if (unit) { adoptCountUpUnit(number); number.setAttribute('data-unit', unit); number.textContent = countUpText(number, parseFloat(number.dataset.to)); }
      const after = parts.after.trim() === unit ? '' : parts.after.trim(), before = parts.before.trim() === unit ? '' : parts.before.trim();
      // ("%", "M", "k", "€", "mln": a unit alone, which a typed unit replaces: "1,2 mln", not "1,2 mln%"; a word such as "users" stays)
      const unitOnly = node => !!node && /^(?:[%‰+×x]|°[CF]?|pp|EUR|USD|GBP|CHF|kr|ms|s|h|min|[mk]?g|[kcdm]?m[²³]?|[mcdh]?[lL]|px|pt|(?:km|m)\/[hs]|mph|[kMGT]Wh?|[kMGT]B|(?=.)[$€£¥]?(?:[kKmMbBT]|bn|Md|(?:[mM]ln|[mM]ld|[mM]io|[mM]rd)\.?)?[$€£¥]?)$/.test(node.textContent.trim());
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
      const replay = this.placeMark('placeholder', '.image-placeholder', placeholder);
      const use = chosen => this.readFile(chosen, dataUrl => this.useForPlaceholder(placeholder, chosen, dataUrl, replay), replay);
      if (file) use(file); else this.pickFile('image/*', use);
    },
    /** The chosen picture takes the placeholder's place (one undo step). */
    useForPlaceholder(placeholder, file, dataUrl, replay) {
      if (editorLayers.refuses([placeholder])) return;
      this.decodePicture(dataUrl).then(shown => {   // (decoded first: its height is known when it is fitted on the slide; one it cannot show leaves the placeholder)
        if (!shown) return;
        const target = this.importTarget(placeholder, replay, file.name);   // (another slide opened or a redraw meanwhile: the same placeholder on its own slide)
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
        frame.firstChild.setAttribute('data-popout', 'off');   // (round 306: alt empty, never the file name; not full screen until ticked)
        frame.firstChild.setAttribute('data-asset', name);
        frame.firstChild.setAttribute('src', dataUrl);
        placeholder.replaceWith(frame);
        this.selected = frame;
        runSafely('picture size', () => this.fitNewPicture(frame, true));   // (a tall photo would run off the slide; it stays in the layout's place)
      }, { rerender: true });
      editor.nextLabel = null;
      this.askForAlt(this.selected && this.selected.querySelector('img'));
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
      if (counting && !editorLayers.isLocked(counting)) { event.preventDefault(); if (editorTools.playStep < 0 && !counting.children.length) { this.editNumberInPlace(counting); return; } if (counting !== this.selected) this.selectElement(counting); this.focusNumberField(counting); return; }   // (round 301: typed over on the slide, as its field's note says; a number with parts inside: the Counts up to field gets the cursor)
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
