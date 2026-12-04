//@ Section 18: editorCanvas methods for selecting and free placement (drag, resize, guides).
//@ inside: const editorCanvas = { ... } (from 18-editor-canvas)
//@ uses: editor, editorTools, editorLayers, CONFIG, editorMotion, stage, showToast, editorCommands (from 17-editor-core, 19-tools-animations, 20-editor-extras, 01-config, 20b-editor-motion, 02-state)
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
        if (!quiet) { if (editorTouch.panelHidden()) editor.panelStale = true; else editor.renderPanel(); this.drawSelection(); }   // (a closed drawer: drawn when it opens, editorCommands.openDock)
      }
    },
    onPointerDown(event) {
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
      // a freely placed element moves when you drag it anywhere (not only by its handle); a text you are typing in selects words instead
      if (block && !typingHere && (this.isFree(block) || this.canMoveAsGroup()) && canDrag(block)) this.armBodyDrag(event, block);   // (several selected: all of them)
      // a block in the layout that is no text (an image, a chart; a finger also on a text that is already selected): a drag moves it to another place in the layout, or out of it
      else if (block && !typingHere && (!isText(block) || (event.pointerType === 'touch' && !this.touchFresh)) && this.canReorder(block) && canDrag(block)) this.armBodyDrag(event, block, null, () => this.startReorder(event));
    },
    /** The numbers of a chart, a counting number or a table: its fields in the Element tab, ready to type (a chart: its grid). A double-click, or the touch bar's Numbers button. */
    openNumbers(block) {
      if (block !== this.selected) this.selectElement(block);
      editor.panelTab = 'element';
      editor.renderPanel();
      editorCommands.openDock('right');
      if (block.matches('table')) return;
      const field = editor.element.querySelector('.editor-panel-body [data-element-field="' + (block.matches('.chart') ? 'chartRows' : 'countUp') + '"]');
      const grid = block.matches('.chart') && field && field.closest('.editor-field') && field.closest('.editor-field').querySelector('.editor-grid-open');
      if (grid) { grid.click(); return; }   // (a chart: its numbers in the grid, not the raw rows)
      if (field) { editor.unfoldAround(field); field.scrollIntoView({ block: 'center' }); field.focus(); if (field.select) field.select(); }
    },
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
      const probe = new Image();   // (decoded first: its height is known when it is fitted on the slide)
      probe.src = dataUrl;
      probe.decode().catch(() => {}).then(() => {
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
      const data = event.button === 0 && !event.target.closest('figcaption, .chart-caption') && editorTools.playStep < 0 && this.scene && this.scene.contains(event.target) && !this.stageElement.querySelector('.editor-motion-path') && event.target.closest('.count-up, .chart');   // (not while a motion path shows: a double-click there adds a point)   // (its caption: a text to type in, not its rows)
      if (data) {
        event.preventDefault();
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
    /** Places several layout items freely at once, each exactly where it is now: all measured first (one leaving the
        layout moves the others up), then placed, then put right once more. */
    freeTogether(items) {
      const measure = item => { const rotation = item.style.rotate; item.style.rotate = ''; const box = this.boxInStage(item); const contentWidth = parseFloat(getComputedStyle(item).width) || box.width; item.style.rotate = rotation; return { item, box, contentWidth }; };
      const measured = items.map(measure);
      measured.forEach(entry => this.setFree(entry.item, true, entry));
      measured.forEach(({ item, box }) => {
        const now = measure(item).box;
        if (Math.abs(now.left - box.left) >= .5) item.style.setProperty('--x', Math.round(this.freeValue(item, '--x') + box.left - now.left) + 'px');
        if (Math.abs(now.top - box.top) >= .5) item.style.setProperty('--y', Math.round(this.freeValue(item, '--y') + box.top - now.top) + 'px');
      });
    },
    /** A picture or video in the layout: its four corners show, and a corner drag places it freely first (startDrag), so a
        basic user can size it as in any slide program without knowing Place freely. */
    canFreeResize(element) {
      return !!element && !this.isFree(element) && !editorLayers.isLocked(element) && !element.closest('[data-group]') &&
        element.parentElement !== this.scene && (element.matches('.image-frame, .video-frame') || (element.matches('img, video') && !element.parentElement.matches('.image-frame, .video-frame')));
    },
    /** A block that lies in a layout (not the slide's own column, not the slide itself): it can move to another place there. */
    canReorder(element) {
      return !!element && !!element.parentElement && element.parentElement !== this.scene && this.scene.contains(element.parentElement) && !element.matches('.speaker-notes, td, th');
    },
    /** Drags a block in the layout: a line shows where it goes among the blocks next to it; pulled out of the box that holds
        it (or with Alt) a dashed box shows where it lands, placed freely. Esc cancels; a click (no move) does nothing. */
    startReorder(downEvent) {
      downEvent.preventDefault();
      const element = this.selected;
      if (!element || this.isFree(element) || !this.canReorder(element) || editorLayers.refuses([element])) return false;
      this.finishTyping();
      const parent = element.parentElement;
      const overlay = this.stageElement.querySelector('.editor-overlay');
      const line = overlay.querySelector('.editor-insert-line'), dropBox = overlay.querySelector('.editor-drop-box');
      const startBox = this.boxInStage(element), parentBox = this.boxInStage(parent);
      const others = Array.from(parent.children).filter(node => node !== element && !this.isFree(node) && !node.matches('.speaker-notes, [data-editor-hidden], [aria-hidden="true"]') && node.getClientRects().length)   // (a layout's drawn decoration is no place to drop)
        .map(node => ({ node, box: this.boxInStage(node) }));
      const sameRow = (a, b) => Math.min(a.top + a.height, b.top + b.height) - Math.max(a.top, b.top) > Math.min(a.height, b.height) / 2;
      const thickness = 4 / this.scale, reach = CONFIG.editor.detachPx;
      let moved = false, drop = null;   // drop: { node, before } or { free: true }
      element.classList.add('is-editor-dragged');
      const show = (node, style) => { node.hidden = false; Object.assign(node.style, style); };
      const onMove = moveEvent => {
        if (!moved && Math.abs(moveEvent.clientX - downEvent.clientX) + Math.abs(moveEvent.clientY - downEvent.clientY) < 5) return;
        if (!moved) { moved = true; editor.element.classList.add('is-moving'); }
        const point = this.stagePoint(moveEvent);
        const dx = (moveEvent.clientX - downEvent.clientX) / this.scale, dy = (moveEvent.clientY - downEvent.clientY) / this.scale;
        const outside = point.x < parentBox.left - reach || point.x > parentBox.left + parentBox.width + reach || point.y < parentBox.top - reach || point.y > parentBox.top + parentBox.height + reach;
        if (outside || moveEvent.altKey || !others.length) {
          drop = { free: true };
          line.hidden = true;
          show(dropBox, { left: startBox.left + dx + 'px', top: startBox.top + dy + 'px', width: startBox.width + 'px', height: startBox.height + 'px' });
          dropBox.dataset.label = ui('editor.dropPlaceFreely');
          return;
        }
        dropBox.hidden = true;
        // the nearest block; before or after it (across for blocks side by side, else up and down)
        const distance = box => Math.hypot(Math.max(box.left - point.x, 0, point.x - box.left - box.width), Math.max(box.top - point.y, 0, point.y - box.top - box.height));
        const nearest = others.reduce((best, other) => (distance(other.box) < distance(best.box) ? other : best));
        const across = others.some(other => other !== nearest && sameRow(other.box, nearest.box)) || sameRow(startBox, nearest.box);
        const box = nearest.box;
        const before = across ? point.x < box.left + box.width / 2 : point.y < box.top + box.height / 2;
        drop = { node: nearest.node, before };
        if (across) show(line, { left: (before ? box.left - thickness * 2 : box.left + box.width + thickness) + 'px', top: box.top + 'px', width: thickness + 'px', height: box.height + 'px' });
        else show(line, { left: box.left + 'px', top: (before ? box.top - thickness * 2 : box.top + box.height + thickness) + 'px', width: box.width + 'px', height: thickness + 'px' });
      };
      const finish = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', cancel);
        window.removeEventListener('keydown', onKey, true);
        element.classList.remove('is-editor-dragged');
        if (editor.element) editor.element.classList.remove('is-moving');
        requestAnimationFrame(() => editorCommands.placeBar());
        line.hidden = true;
        dropBox.hidden = true;
      };
      const cancel = () => { drop = null; finish(); };
      const onKey = keyEvent => { if (keyEvent.key === 'Escape') { keyEvent.preventDefault(); keyEvent.stopPropagation(); cancel(); } };
      const onUp = upEvent => {
        const target = drop;
        finish();
        if (!moved || !target) return;
        if (target.free) {
          const dx = (upEvent.clientX - downEvent.clientX) / this.scale, dy = (upEvent.clientY - downEvent.clientY) / this.scale;
          editor.nextLabel = ui('editor.historyPlaceFreely');
          const unit = element.matches('.image-frame > img, .video-frame > video') ? element.parentElement : element;   // (a framed picture: its frame goes, or the frame would cut it away)
          this.change(() => {
            this.setFree(unit, true);   // where it was, then moved by the drag
            unit.style.setProperty('--x', Math.round(this.freeValue(unit, '--x') + dx) + 'px');
            unit.style.setProperty('--y', Math.round(this.freeValue(unit, '--y') + dy) + 'px');
          }, { rerender: true });
          editor.nextLabel = null;
          showToast(ui('editor.placedFreelyToast'));
          return;
        }
        if ((target.before ? target.node.previousElementSibling : target.node.nextElementSibling) === element) return;   // where it already was
        editor.nextLabel = ui('editor.historyReorder');
        this.change(() => {
          // the first move in this row or column: each part notes its place in the layout, so Reset the layout can put the order back
          const parent = element.parentElement;
          if (!Array.from(parent.children).some(child => child.hasAttribute('data-editor-home'))) Array.from(parent.children).forEach((child, index) => child.setAttribute('data-editor-home', index));
          if (target.before) target.node.before(element); else target.node.after(element);
        });
        editor.nextLabel = null;
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', cancel);
      window.addEventListener('keydown', onKey, true);
      return true;
    },
    /** Drags a freely placed element: 'move', 'rotate', or 'resize' by a handle (dir: n, ne, e, se, s, sw, w, nw). */
    startDrag(event, mode, dir) {
      event.preventDefault();
      const together = mode === 'move' && this.movesAsGroup() && !editorMotion.records(mode) ? this.groupLayoutMembers() : [];   // several selected: the layout ones are placed freely first
      const freeFirst = mode === 'resize' && dir && dir.length === 2 && this.canFreeResize(this.selected);   // a picture in the layout, by a corner
      if ((!this.isFree(this.selected) && !together.includes(this.selected) && !freeFirst) || editorLayers.refuses([this.selected])) return false;
      if (editorMotion.records(mode) && editorTools.group.length > 1) { showToast(ui('editor.recordOneElement')); return false; }   // Record: one element at a time
      editor.element.classList.add('is-dragging-handle');   // the selection bar hides meanwhile (section 20c)
      const connected = this.selected.getAttribute('data-connect');   // a connected arrow moved by hand: an ordinary arrow from now on (not on a click without a move)
      if (connected) this.selected.removeAttribute('data-connect');
      this.finishTyping();
      editor.nextLabel = ui({ move: 'editor.historyMove', resize: 'editor.historyResize', rotate: 'editor.historyTurn' }[mode]);
      editor.record();
      editor.nextLabel = null;
      if (together.length) this.freeTogether(together);   // (in this undo step)
      if (freeFirst) { this.freeTogether([this.selected]); this.drawSelection(); }   // (in this undo step too; the message comes with the first move)
      const element = this.selected;
      // Ctrl+drag: a copy stays where it was (of the group's free elements too); removed again when nothing moved
      const copies = mode === 'move' && (event.ctrlKey || event.metaKey) && !editorMotion.records(mode) ? editorLayers.leaveCopies([element].concat(editorTools.group.filter(other => other !== element && this.isFree(other) && !editorLayers.isLocked(other)))) : [];
      let moved = false;
      const start = { x: event.clientX, y: event.clientY, left: this.freeValue(element, '--x'), top: this.freeValue(element, '--y'), width: this.freeValue(element, '--w') || parseFloat(getComputedStyle(element).width) || element.offsetWidth, height: this.freeValue(element, '--h'),
        boxHeight: parseFloat(getComputedStyle(element).height) || element.offsetHeight,   // the CSS sizes (inside padding and border), as --w / --h set them
        outerWidth: element.offsetWidth, outerHeight: element.offsetHeight,   // the whole box (with padding and border): what --x / --y place
        keepsRatio: element.matches('img, video, .image-frame, .video-frame, .icon-badge, .icon-art, [data-keep-ratio]') || !!element.querySelector(':scope > img, :scope > video') };   // a picture keeps its proportions (Shift frees them)
      start.fullHeight = start.height || start.boxHeight || 1;
      // a text box (not a shape, picture or group; not Keep fitting, which sizes its text itself): a corner scales its text
      // with it, like a picture, and its lines stay as they are (Alt: only the box, as before)
      start.scalesText = mode === 'resize' && !!editorTools.textOf(element) && !element.matches('.shape, .icon-badge, .icon-art, .group, [data-group], img, video, .image-frame, .video-frame') && !element.querySelector('img, video, svg') &&
        !(element.hasAttribute('data-fit-text') && editorTools.canFitText(element));   // (Keep fitting sizes its text itself, while it can: with a height of its own)
      if (start.scalesText) {
        start.fontPx = parseFloat(getComputedStyle(element).fontSize) || 16;
        start.parentFontPx = parseFloat(getComputedStyle(element.parentElement).fontSize) || 16;
        start.inline = { font: element.style.fontSize, fontPriority: element.style.getPropertyPriority('font-size'), w: element.style.getPropertyValue('--w'), h: element.style.getPropertyValue('--h') };
        const styleAttribute = element.getAttribute('style');
        // only when all of its text follows its size: a card or stat whose parts have sizes of their own (rem) would not scale
        const parts = Array.from(element.querySelectorAll('*')).filter(part => Array.from(part.childNodes).some(node => node.nodeType === Node.TEXT_NODE && node.nodeValue.trim()));
        const sizes = parts.map(part => parseFloat(getComputedStyle(part).fontSize));
        element.style.fontSize = start.fontPx * 2 + 'px';
        start.scalesText = parts.every((part, index) => Math.abs(parseFloat(getComputedStyle(part).fontSize) / sizes[index] - 2) < .05);
        if (styleAttribute === null) element.removeAttribute('style'); else element.setAttribute('style', styleAttribute);   // exactly as it was (also an !important)
      }
      // a text box back to its own size, width and height (each move starts from these: Alt pressed or let go mid-drag)
      const restoreText = () => {
        element.style.setProperty('font-size', start.inline.font, start.inline.fontPriority);
        if (start.inline.w) element.style.setProperty('--w', start.inline.w); else element.style.removeProperty('--w');
        if (start.inline.h) element.style.setProperty('--h', start.inline.h); else element.style.removeProperty('--h');
      };
      const turned = (parseFloat(element.style.rotate) || 0) * Math.PI / 180;
      const turn = { cos: Math.cos(turned), sin: Math.sin(turned) };   // a resize follows the element's own (turned) sides
      const readout = this.stageElement.querySelector('.editor-readout');
      const showReadout = (moveEvent, text) => {
        if (!readout) return;
        const point = this.stagePoint(moveEvent), gap = 18 / this.scale;
        readout.hidden = false;
        readout.textContent = text;
        Object.assign(readout.style, { left: Math.min(point.x + gap, CONFIG.stage.width - 220 / this.scale) + 'px', top: Math.min(point.y + gap, CONFIG.stage.height - 40 / this.scale) + 'px' });
      };
      const styleBefore = element.getAttribute('style') || '';
      let heightTouched = false;   // corner handle: an element without a height of its own gets one only when it is dragged downwards (or Shift)
      // rotate handle: the angle from the element's middle to the pointer, added to the rotation it had
      const middle = (() => { const box = element.getBoundingClientRect(); return { x: box.left + box.width / 2, y: box.top + box.height / 2 }; })();
      const rotation = { start: Math.atan2(event.clientY - middle.y, event.clientX - middle.x), from: parseFloat(element.style.rotate) || 0 };
      const rotateLabel = mode === 'rotate' && this.stageElement.querySelector('.editor-rotate');

      const movesAlong = other => other === element || element.contains(other) || (mode === 'move' && editorTools.group.some(member => member === other || member.contains(other)));
      const freeOthers = Array.from(this.scene.querySelectorAll('.is-free')).filter(other => !movesAlong(other) && !other.closest('[data-editor-hidden]'));   // not the ones that move along, not hidden ones
      const others = freeOthers.map(other => this.boxInStage(other));
      // the slide's own blocks (a heading, a card, an image in the layout): their edges and middles are guides too, and
      // their sizes are sizes to match while resizing (not the blocks that hold the element)
      const blocks = mode === 'move' || mode === 'resize' ? editorLayers.layerElements().filter(other => !this.isFree(other) && !movesAlong(other) && !other.contains(element) && !other.closest('[data-editor-hidden], .is-free')).slice(0, CONFIG.editor.guideBlocks) : [];
      const anchors = blocks.map(other => this.boxInStage(other));
      const sizeTargets = freeOthers.concat(blocks).map(other => ({ width: other.offsetWidth, height: other.offsetHeight, label: editorTools.labelOf(other) }));   // whole boxes, as laid out (not turned)
      // a group: its members scale with it (their places and sizes; a text gets a width, its height follows its text)
      const collect = box => Array.from(box.children).filter(child => this.isFree(child)).flatMap(child => [{
        child, x: this.freeValue(child, '--x'), y: this.freeValue(child, '--y'), w: this.freeValue(child, '--w') || child.offsetWidth, h: this.freeValue(child, '--h') }].concat(child.hasAttribute('data-group') ? collect(child) : []));   // a group inside: its elements too (their places count from it: the same scale)
      const members = mode === 'resize' && element.hasAttribute('data-group') ? collect(element) : null;
      const groupStart = members ? { w: this.freeValue(element, '--w') || element.offsetWidth, h: this.freeValue(element, '--h') || element.offsetHeight } : null;
      const sceneBox = this.freeOrigin(element);   // coordinates are relative to this box
      const followers = mode === 'move' ? editorTools.group.filter(other => other !== element && this.isFree(other) && !editorLayers.isLocked(other)).map(other => ({ other, x: this.freeValue(other, '--x'), y: this.freeValue(other, '--y') })) : [];
      // the others a drag changes (a resized group's members, the selected ones that move along): as they were, so a drag
      // that changes nothing at all leaves no empty undo step (onUp)
      const alsoChanged = (members || []).map(({ child }) => child).concat(followers.map(({ other }) => other));
      const othersBefore = alsoChanged.map(other => other.getAttribute('style') || '');
      const onMove = moveEvent => {
        const dx = (moveEvent.clientX - start.x) / this.scale, dy = (moveEvent.clientY - start.y) / this.scale;
        if (!moved && Math.abs(moveEvent.clientX - start.x) + Math.abs(moveEvent.clientY - start.y) > 3) {
          moved = true;
          if (freeFirst) showToast(ui('editor.placedFreelyToSize'));   // (a picture taken out of the layout to size it: said once it really moves)
        }
        const free = moveEvent.altKey || !editorLayers.snapping;   // Alt, or Snap switched off under the canvas: no snapping
        const onGrid = value => free ? Math.round(value) : Math.round(value / CONFIG.editor.gridPx) * CONFIG.editor.gridPx;
        if (mode === 'resize') {
          if (!moved) return;   // a press without a real move changes nothing (no height from a 1 px jitter)
          // the side or corner you drag moves; the opposite one stays (Ctrl: the middle stays). A corner of a picture keeps
          // its proportions (Shift frees them); of anything else Shift keeps them. A text without a height of its own keeps
          // growing with its text, until you drag its top or bottom (or a corner downwards)
          const sx = dir.includes('e') ? 1 : dir.includes('w') ? -1 : 0, sy = dir.includes('s') ? 1 : dir.includes('n') ? -1 : 0;
          const local = { x: dx * turn.cos + dy * turn.sin, y: -dx * turn.sin + dy * turn.cos };
          const fromMiddle = moveEvent.ctrlKey || moveEvent.metaKey, factor = fromMiddle ? 2 : 1;
          const corner = sx !== 0 && sy !== 0;
          const keepRatio = corner && (start.keepsRatio ? !moveEvent.shiftKey : moveEvent.shiftKey);
          const scaleText = corner && start.scalesText && !moveEvent.altKey;
          const matched = [];
          if (start.scalesText) restoreText();   // (Alt may have changed since the last move)
          if (scaleText) {   // the whole text grows or shrinks: its box, its own height (if any) and its letters by the same factor
            // the corner follows the pointer, as a picture's does: across or down, whichever reaches further (so a drag
            // straight down scales it too)
            const across = start.outerWidth || start.width, down = start.outerHeight || start.fullHeight;
            const scale = clamp(Math.abs(local.x) * down >= Math.abs(local.y) * across ? 1 + factor * sx * local.x / across : 1 + factor * sy * local.y / down, .2, 8);
            if (Math.abs(scale - 1) >= .005) {   // (back where it started: nothing changes, so no undo step either)
              // the size in % with decimals (as Text size writes it); the box follows the size the letters really got, rounded up,
              // so a full line never wraps; a box without a width of its own (a label) keeps fitting its words
              const percent = Math.max(10, Math.round(start.fontPx * scale / start.parentFontPx * 10000) / 100);
              element.style.fontSize = percent + '%';
              element.removeAttribute('data-text-size');   // (scaled by a corner: a size of its own)
              const ratio = (percent / 100 * start.parentFontPx) / start.fontPx;
              if (start.inline.w) element.style.setProperty('--w', Math.max(40, Math.ceil(start.width * ratio)) + 'px');
              if (start.height) element.style.setProperty('--h', Math.max(4, Math.ceil(start.height * ratio)) + 'px');
            }
          } else {
          if (corner && Math.abs(local.y) > 4) heightTouched = true;
          let width = start.width + sx * local.x * factor, height = start.fullHeight + sy * local.y * factor;
          if (keepRatio) {
            const ratio = start.width / start.fullHeight;
            if (Math.abs(local.x) >= Math.abs(local.y) * ratio) height = width / ratio; else width = height * ratio;
            if (width < 40) { width = 40; height = 40 / ratio; }
          } else {
            width = onGrid(width);
            height = onGrid(height);
          }
          // the same width or height as another element (Alt or Snap off: not); the size readout says which
          if (!free && !keepRatio) {
            // --w / --h are the sizes inside padding and border: the whole box is that plus this element's own padding and border
            const extra = { width: start.outerWidth - start.width, height: start.outerHeight - start.boxHeight };
            const same = (value, key) => sizeTargets.find(target => Math.abs(target[key] - (value + extra[key])) < CONFIG.editor.snapPx);
            const getsHeight = sy !== 0 && (start.height || !corner || heightTouched);   // (a text that grows with its text gets no height from this)
            const sameWidth = sx && same(width, 'width'), sameHeight = getsHeight && same(height, 'height');
            if (sameWidth) { width = sameWidth.width - extra.width; matched.push(ui('editor.sameWidth', { label: sameWidth.label })); }
            if (sameHeight) { height = sameHeight.height - extra.height; matched.push(ui('editor.sameHeight', { label: sameHeight.label })); }
          }
          if (sx) element.style.setProperty('--w', Math.max(40, Math.round(width)) + 'px');
          const ownHeight = sy !== 0 && (start.height || !corner || (keepRatio ? !start.keepsRatio || element.hasAttribute('data-keep-ratio') : heightTouched));   // (a picture's height follows its width; Keeps its proportions sets both)
          if (ownHeight) element.style.setProperty('--h', Math.max(4, Math.round(height)) + 'px');
          else if (!start.height) element.style.removeProperty('--h');
          }   // (the end of: the box only)
          // keep the opposite side in place (for a turned element: along its own sides)
          const newWidth = element.offsetWidth, newHeight = element.offsetHeight;
          const shiftX = fromMiddle ? 0 : (sx || 1) * (newWidth - start.outerWidth) / 2, shiftY = fromMiddle ? 0 : (sy || 1) * (newHeight - start.outerHeight) / 2;
          const middleX = start.left + start.outerWidth / 2 + shiftX * turn.cos - shiftY * turn.sin;
          const middleY = start.top + start.outerHeight / 2 + shiftX * turn.sin + shiftY * turn.cos;
          element.style.setProperty('--x', Math.round(middleX - newWidth / 2) + 'px');
          element.style.setProperty('--y', Math.round(middleY - newHeight / 2) + 'px');
          if (members) {
            const scaleX = (this.freeValue(element, '--w') || groupStart.w) / groupStart.w, scaleY = (this.freeValue(element, '--h') || groupStart.h) / groupStart.h;
            members.forEach(({ child, x, y, w, h }) => {
              child.style.setProperty('--x', Math.round(x * scaleX) + 'px');
              child.style.setProperty('--y', Math.round(y * scaleY) + 'px');
              child.style.setProperty('--w', Math.max(4, Math.round(w * scaleX)) + 'px');
              if (h) child.style.setProperty('--h', Math.max(4, Math.round(h * scaleY)) + 'px');
            });
          }
          showReadout(moveEvent, Math.round(this.freeValue(element, '--w') || newWidth) + ' × ' + Math.round(this.freeValue(element, '--h') || parseFloat(getComputedStyle(element).height) || newHeight) + (matched.length ? '   = ' + matched.join(', ') : ''));
        } else if (mode === 'rotate') {   // whole degrees; Shift: steps of 15° (not before the pointer really moves: a typed 12.5° stays)
          if (!moved) return;
          let angle = rotation.from + (Math.atan2(moveEvent.clientY - middle.y, moveEvent.clientX - middle.x) - rotation.start) * 180 / Math.PI;
          angle = ((angle % 360) + 540) % 360 - 180;   // -180 … 180
          angle = moveEvent.shiftKey ? Math.round(angle / 15) * 15 : Math.round(angle);
          const straight = Math.round(angle / 45) * 45;   // close to 0°, 45°, 90° …: there (Alt: not)
          if (!moveEvent.shiftKey && !moveEvent.altKey && Math.abs(angle - straight) <= CONFIG.editor.rotateSnapDegrees) angle = straight;
          if (angle === -180) angle = 180;
          element.style.rotate = angle ? angle + 'deg' : '';
          if (rotateLabel) rotateLabel.dataset.angle = angle + '°';
        } else {
          // Alt: no snapping (to the grid, the middle or other elements); Shift: only across or only up and down
          const along = moveEvent.shiftKey ? (Math.abs(dx) >= Math.abs(dy) ? { x: dx, y: 0 } : { x: 0, y: dy }) : { x: dx, y: dy };
          const snapped = free ? (this.showGuides(null, null), { x: start.left + along.x, y: start.top + along.y }) : this.snap(start.left + along.x, start.top + along.y, element.offsetWidth, element.offsetHeight, others, sceneBox, anchors);
          if (moveEvent.shiftKey) { if (!along.x) snapped.x = start.left; if (!along.y) snapped.y = start.top; }
          element.style.setProperty('--x', Math.round(snapped.x) + 'px');
          element.style.setProperty('--y', Math.round(snapped.y) + 'px');
          // the other elements of a Shift+click group move along
          const movedX = Math.round(snapped.x) - start.left, movedY = Math.round(snapped.y) - start.top;
          followers.forEach(({ other, x, y }) => { other.style.setProperty('--x', Math.round(x + movedX) + 'px'); other.style.setProperty('--y', Math.round(y + movedY) + 'px'); });
          if (moved) showReadout(moveEvent, 'X ' + Math.round(snapped.x) + '   Y ' + Math.round(snapped.y));
        }
        this.drawSelection();
      };
      const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
        if (editor.element) editor.element.classList.remove('is-moving', 'is-dragging-handle');   // a body drag (armBodyDrag), any drag
        requestAnimationFrame(() => editorCommands.placeBar());   // the selection bar comes back where the element is now
        if (readout) readout.hidden = true;
        this.showGuides(null, null);
        if (rotateLabel) delete rotateLabel.dataset.angle;
        if (!element.getAttribute('style')) element.removeAttribute('style');
        if (moved && editorMotion.records(mode)) {   // Record (section 20b): the move becomes a keyframe at the playhead
          editor.history.pop();   // that keyframe is the undo step
          editorMotion.recordDrag(element, mode, { left: start.left, top: start.top, rotate: rotation.from, styleRotate: rotation.from }, styleBefore);
          return;
        }
        const stayed = this.freeValue(element, '--x') === start.left && this.freeValue(element, '--y') === start.top;
        if (!moved || stayed) copies.forEach(copy => copy.remove());   // the copies and their line breaks
        if (!moved && connected) element.setAttribute('data-connect', connected);
        if (moved && connected) showToast(ui('editor.connectUnlinked'));
        if (!moved && (together.length || freeFirst)) { editor.history.pop(); editor.renderAll(); return; }   // pressed and let go: they stay in the layout
        if (moved && together.length) showToast(ui('editor.groupFreedToMove'));
        // a click on a handle, or back where it started with nothing else changed (no copies, no blocks placed freely, no arrow
        // unlinked): no empty undo step
        const othersUnchanged = alsoChanged.every((other, index) => (other.getAttribute('style') || '') === othersBefore[index]);
        const copiesKept = copies.some(copy => copy.isConnected);
        if ((element.getAttribute('style') || '') === styleBefore && othersUnchanged && (!moved || (!copiesKept && !together.length && !connected))) { editor.history.pop(); this.drawSelection(); return; }
        this.selectedPath = this.pathOf(element);   // a copy in front of it changes its place in the file
        if (mode === 'resize') editorTools.refit(element);   // Keep fitting: its text fills the new size
        if (mode === 'resize' && members) members.forEach(({ child }) => editorTools.refit(child));   // (and the texts of a group that was resized)
        this.writeBack();
        editor.renderSlideList();
        editor.renderPanel();
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);   // touch: the browser may take the gesture over; the drag ends there
      return true;
    },
    /** Snaps to the grid, to the middle of the slide and to the edges and middles of other free elements and of the
        slide's own blocks (`anchors`); equal gaps only between free elements. */
    snap(x, y, width, height, others, sceneBox, anchors = []) {
      const grid = CONFIG.editor.gridPx, reach = CONFIG.editor.snapPx / (this.scale || 1);   // (the reach is in screen pixels: the same feel at any zoom)
      // on the slide's grid (the one Grid shows), also for an element whose --x / --y count from a card or the layout column
      const onGrid = (value, offset) => Math.round((value + offset) / grid) * grid - offset;
      let result = { x: onGrid(x, sceneBox.left), y: onGrid(y, sceneBox.top) };
      let guideX = null, guideY = null;
      const boxes = others.concat(anchors);
      const own = this.userGuides();   // your own guides (under the canvas: ┃ ━)
      const linesX = [CONFIG.stage.width / 2 - sceneBox.left].concat(own.filter(guide => guide.axis === 'x').map(guide => guide.at - sceneBox.left), ...boxes.map(o => [o.left - sceneBox.left, o.left - sceneBox.left + o.width / 2, o.left - sceneBox.left + o.width]));
      const linesY = [CONFIG.stage.height / 2 - sceneBox.top].concat(own.filter(guide => guide.axis === 'y').map(guide => guide.at - sceneBox.top), ...boxes.map(o => [o.top - sceneBox.top, o.top - sceneBox.top + o.height / 2, o.top - sceneBox.top + o.height]));
      // the closest line wins (an edge, the middle or the far edge of the element on it)
      const nearest = (lines, value, size) => { let best = null; [0, size / 2, size].forEach(offset => lines.forEach(line => { const gap = Math.abs(value + offset - line); if (gap < reach && (!best || gap < best.gap)) best = { gap, line, offset }; })); return best; };
      const bx = nearest(linesX, x, width), by = nearest(linesY, y, height);
      if (bx) { result.x = bx.line - bx.offset; guideX = bx.line; }
      if (by) { result.y = by.line - by.offset; guideY = by.line; }
      // equal spacing: between its two neighbours, or the same gap as the neighbour has to the next one (also shown)
      const gaps = [];
      if (guideX === null) this.snapSpacing(result, 'x', x, width, height, others, sceneBox, reach, gaps);
      if (guideY === null) this.snapSpacing(result, 'y', y, width, height, others, sceneBox, reach, gaps);
      this.showGuides(guideX === null ? null : guideX + sceneBox.left, guideY === null ? null : guideY + sceneBox.top, gaps);
      return result;
    },
    /** Equal gaps along one axis ('x' or 'y') with the free elements on the same line; changes `result`, adds the gaps to show. */
    snapSpacing(result, axis, raw, width, height, others, sceneBox, reach, gaps) {
      const x = axis === 'x';
      const size = x ? width : height;
      const start = raw + (x ? sceneBox.left : sceneBox.top);   // where the pointer puts it (not grid-rounded), in stage pixels like the others' boxes
      const crossStart = x ? result.y + sceneBox.top : result.x + sceneBox.left, crossSize = x ? height : width;
      const box = o => ({ from: x ? o.left : o.top, to: x ? o.left + o.width : o.top + o.height, crossFrom: x ? o.top : o.left, crossTo: x ? o.top + o.height : o.left + o.width });
      const line = others.map(box).filter(o => o.crossFrom < crossStart + crossSize && o.crossTo > crossStart);   // on the same row (or column)
      const before = line.filter(o => o.to <= start + reach).sort((a, b) => b.to - a.to);
      const after = line.filter(o => o.from >= start + size - reach).sort((a, b) => a.from - b.from);
      const candidates = [];
      if (before[0] && after[0] && after[0].from - before[0].to - size > 0) candidates.push({ at: (before[0].to + after[0].from - size) / 2, show: [[before[0].to, null], [null, after[0].from]] });   // in the middle
      if (before[0] && before[1]) { const gap = before[0].from - before[1].to; if (gap > 0) candidates.push({ at: before[0].to + gap, show: [[before[1].to, before[0].from], [before[0].to, null]] }); }
      if (after[0] && after[1]) { const gap = after[1].from - after[0].to; if (gap > 0) candidates.push({ at: after[0].from - gap - size, show: [[after[0].to, after[1].from], [null, after[0].from]] }); }
      const best = candidates.filter(c => Math.abs(c.at - start) < reach).sort((a, b) => Math.abs(a.at - start) - Math.abs(b.at - start))[0];
      if (!best) return;
      const at = Math.round(best.at);
      if (x) result.x = at - sceneBox.left; else result.y = at - sceneBox.top;
      const middle = crossStart + crossSize / 2;
      best.show.forEach(([from, to]) => gaps.push({ axis, from: from === null ? at + size : from, to: to === null ? at : to, middle }));
    },
