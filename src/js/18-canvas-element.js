//@ Section 18: editorCanvas methods for your own guides, moves by keys, and the top of the Element tab (kind, path, panel builders).
//@ inside: const editorCanvas = { ... } (from 18-canvas-drag)
//@ uses: editor, deck, CONFIG, ui, showToast, announce, editorLayers, agenda, emptyState, editorTools, editorEffects, editorBlocks, editorTables, aiWriting, escapeHtml, uiIcon (from 17-editor-core-editor, 02-state, 01-config, 04-texts, 03c-interface, 20-editor-extras, 20-editor-gallery, 19-tools-animations-2, 18-canvas-effects, 19c-blocks, 19c-tables, 17-editor-ai-writing, 03-helpers, 03b-icons, 07-components-agenda-morph)
//@ where: editor-only
    /* ---- Your own guides (data-editor-guides="x640 y360" on the deck, in slide px; on every slide; the editor's only) ---- */
    userGuides() {
      const deckElement = editor.model && editor.model.getElementById('deck');
      return (deckElement && deckElement.getAttribute('data-editor-guides') || '').split(/\s+/).map(item => item.match(/^([xy])(\d+(?:\.\d+)?)$/)).filter(Boolean)
        .map(([, axis, at]) => ({ axis, at: Number(at) })).filter(guide => guide.at >= 0 && guide.at <= (guide.axis === 'x' ? CONFIG.stage.width : CONFIG.stage.height));
    },
    /** Writes your own guides on the deck in one undo step, with history label `label`. */
    setUserGuides(guides, label) {
      const deckElement = editor.model.getElementById('deck');
      editor.nextLabel = ui(label);
      try {
        editor.edit(() => {
          const text = guides.map(guide => guide.axis + Math.round(guide.at)).join(' ');
          if (text) deckElement.setAttribute('data-editor-guides', text); else deckElement.removeAttribute('data-editor-guides');
        });
      } finally { editor.nextLabel = null; }
    },
    /** ┃ / ━ under the canvas: a new guide across the middle (the next one a little further). */
    addUserGuide(axis) {
      const guides = this.userGuides(), size = axis === 'x' ? CONFIG.stage.width : CONFIG.stage.height;
      let at = size / 2;
      while (guides.some(guide => guide.axis === axis && Math.abs(guide.at - at) < 1) && at < size - CONFIG.editor.gridPx) at += CONFIG.editor.gridPx;
      this.setUserGuides(guides.concat({ axis, at }), 'editor.historyGuide');
      showToast(ui('editor.guideAdded'));
    },
    /** Draws your own guides on the canvas overlay, each one draggable. */
    drawUserGuides(overlay) {
      this.userGuides().forEach((guide, index) => {
        const line = document.createElement('div');
        line.className = 'editor-user-guide is-' + guide.axis;
        line.style[guide.axis === 'x' ? 'left' : 'top'] = guide.at + 'px';
        line.title = ui('editor.guideTooltip');
        line.addEventListener('pointerdown', event => this.dragUserGuide(event, index));
        line.addEventListener('dblclick', event => { event.stopPropagation(); this.setUserGuides(this.userGuides().filter((other, n) => n !== index), 'editor.historyGuideRemove'); });
        overlay.insertBefore(line, overlay.firstChild);   // under the selection: its handles stay on top
      });
    },
    /** Drag a guide: on the grid or the slide's middle (Alt: anywhere); let go outside the slide and it is gone. */
    dragUserGuide(event, index) {
      if (event.button !== 0) return;
      event.preventDefault();
      event.stopPropagation();
      const line = event.currentTarget, guides = this.userGuides(), guide = guides[index];
      if (!guide) return;
      const size = guide.axis === 'x' ? CONFIG.stage.width : CONFIG.stage.height;
      let at = guide.at;
      const place = moveEvent => {
        if (moveEvent.pointerType === 'mouse' && !(moveEvent.buttons & 1)) { cancel(); return; }   // its release was lost (outside the window)
        const box = this.stageElement.getBoundingClientRect();
        const raw = guide.axis === 'x' ? (moveEvent.clientX - box.left) / this.scale : (moveEvent.clientY - box.top) / this.scale;
        at = moveEvent.altKey ? raw : Math.abs(raw - size / 2) < CONFIG.editor.snapPx ? size / 2 : Math.round(raw / CONFIG.editor.gridPx) * CONFIG.editor.gridPx;
        line.style[guide.axis === 'x' ? 'left' : 'top'] = at + 'px';
        line.classList.toggle('is-leaving', at < 0 || at > size);
      };
      const letGo = () => {
        window.removeEventListener('pointermove', place);
        window.removeEventListener('pointerup', end);
        window.removeEventListener('pointercancel', cancel);
      };
      const cancel = () => { letGo(); line.style[guide.axis === 'x' ? 'left' : 'top'] = guide.at + 'px'; line.classList.remove('is-leaving'); };   // (a second finger, or the browser took the gesture: the guide stays where it was)
      const end = () => {
        letGo();
        if (Math.round(at) === Math.round(guide.at)) return;   // a click, no move
        if (at < 0 || at > size) this.setUserGuides(guides.filter((other, n) => n !== index), 'editor.historyGuideRemove');
        else this.setUserGuides(guides.map((other, n) => (n === index ? { axis: other.axis, at } : other)), 'editor.historyGuide');
      };
      window.addEventListener('pointermove', place);
      window.addEventListener('pointerup', end);
      window.addEventListener('pointercancel', cancel);
    },
    /** Shows the snap lines at x and y and the equal-gap marks while an element is dragged (null hides a line). */
    showGuides(x, y, gaps) {
      const vertical = this.stageElement.querySelector('.editor-guide.is-vertical');
      const horizontal = this.stageElement.querySelector('.editor-guide.is-horizontal');
      if (!vertical) return;
      vertical.hidden = x === null;
      horizontal.hidden = y === null;
      if (x !== null) vertical.style.left = x + 'px';
      if (y !== null) horizontal.style.top = y + 'px';
      const overlay = this.stageElement.querySelector('.editor-overlay');
      if (overlay) {
        overlay.querySelectorAll('.editor-gap').forEach(mark => mark.remove());
        (gaps || []).forEach(gap => {   // a short bar across each equal gap
          const mark = document.createElement('div');
          mark.className = 'editor-gap is-' + gap.axis;
          const from = Math.min(gap.from, gap.to), length = Math.abs(gap.to - gap.from);
          Object.assign(mark.style, gap.axis === 'x' ? { left: from + 'px', width: length + 'px', top: gap.middle + 'px' } : { top: from + 'px', height: length + 'px', left: gap.middle + 'px' });
          overlay.appendChild(mark);
        });
      }
    },
    /** A connected arrow moved or turned by hand (keys, the panel, a drag): an ordinary arrow from now on (section 19). */
    unlinkConnector(element) {
      if (!element || !element.hasAttribute('data-connect')) return;
      element.removeAttribute('data-connect');
      showToast(ui('editor.connectUnlinked'));
    },
    /** Moves the selected element by [dx, dy] slide pixels (the arrow keys), one undo step for a run of presses. */
    nudge(delta) {
      const element = this.frameOf(this.selected);
      if (editorLayers.refuses([element])) return;
      const [dx, dy] = this.nudgeOnSlide([this.boxInStage(element)], delta);
      if (!dx && !dy) { if (this.nudgeStopped !== element) announce(ui('editor.nudgeAtEdge'), true); this.nudgeStopped = element; return; }   // (at the slide's edge already: said once, not at every press)
      this.nudgeStopped = null;
      this.changeByKeys('editor.historyNudge', () => {
        this.unlinkConnector(element);
        const [x, y] = this.alongGroup(element, dx, dy);
        element.style.setProperty('--x', this.freeValue(element, '--x') + x + 'px');
        element.style.setProperty('--y', this.freeValue(element, '--y') + y + 'px');
      });
    },
    /** A move by keys [dx, dy] made smaller so the boxes (stage pixels) do not go further off the slide than they are (they stop at its edge). */
    nudgeOnSlide(boxes, [dx, dy]) {
      const slide = this.boxInStage(this.scene);
      const left = Math.min(...boxes.map(box => box.left)), top = Math.min(...boxes.map(box => box.top));
      const right = Math.max(...boxes.map(box => box.left + box.width)), bottom = Math.max(...boxes.map(box => box.top + box.height));
      return [this.nudgeWithin(left - slide.left, right - slide.left, dx, slide.width), this.nudgeWithin(top - slide.top, bottom - slide.top, dy, slide.height)];
    },
    /** One axis of nudgeOnSlide: the step from a box at start..end on a slide of `size`, no further out than the edge (a box already beyond it does not move further out; a box as wide as the slide or wider moves freely). */
    nudgeWithin(start, end, step, size) {
      if (end - start >= size - 1) return step;   // (round 242: a full-bleed picture always reaches past an edge; it must still move)
      return step > 0 ? Math.min(step, Math.max(0, Math.round(size - end))) : step < 0 ? Math.max(step, Math.min(0, 0 - Math.round(start))) : 0;   // (whole pixels)
    },
    /** Alt+← / → turns a freely placed element (15°; with Shift 1°). */
    turnBy(degrees) {
      const element = this.frameOf(this.selected);
      if (!this.isFree(element) || editorLayers.refuses([element])) return;
      this.changeByKeys('editor.historyTurn', () => {
        this.unlinkConnector(element);
        let angle = (parseFloat(element.style.rotate) || 0) + degrees;
        angle = ((angle % 360) + 540) % 360 - 180;
        if (angle === -180) angle = 180;
        element.style.rotate = angle ? angle + 'deg' : '';
        if (!element.getAttribute('style')) element.removeAttribute('style');
      });
    },
    /** A change by a key that you press several times in a row (arrows): one undo step for the whole run (`runKey`: what the run belongs to; the selected element if not given). */
    changeByKeys(label, changeFunction, runKey) {
      const last = editor.history[editor.history.length - 1];
      const target = (editor.selected ? editor.selected.getAttribute('data-name') : '') + ':' + (runKey || (this.selected ? this.pathOf(this.selected).join('/') : ''));   // the same element on the same slide
      const sameRun = last && last.label === ui(label) && Date.now() - (this.lastKeyChangeAt || 0) < CONFIG.editor.keyRunMs && !editor.future.length && this.lastKeyTarget === target;
      this.lastKeyChangeAt = Date.now();
      this.lastKeyTarget = target;
      if (!sameRun) { editor.nextLabel = ui(label); this.change(changeFunction); editor.nextLabel = null; }
      else {
        this.finishTyping();
        changeFunction();
        this.writeBack();
        this.selectedPath = this.selected ? this.pathOf(this.selected) : null;
        this.drawSelection();
      }
      this.showPlaceFields();
      editor.redrawSoon(['list', 'panel'], CONFIG.editor.keyRedrawMs);   // (the rest when the run of presses ends)
    },
    /** The Element tab's X and Y fields follow a move at once (while the rest of the panel waits). */
    showPlaceFields() {
      if (!this.selected) return;
      ['--x', '--y'].forEach(name => {
        const input = editor.element.querySelector('.editor-panel-body input[data-element-field="' + name + '"]');
        if (input && input !== document.activeElement) input.value = Math.round(this.freeValue(this.selected, name));
      });
    },

    /* ---- The Element tab ---- */
    kindOf(element) {
      if (element.matches('.sound-badge')) return 'sound';
      if (element.matches('img')) return 'image';
      if (element.querySelector(':scope > img') && element.children.length === 1) return 'image';
      if (element.matches('video') || (element.querySelector(':scope > video') && element.children.length === 1)) return 'video';
      if (element.matches('.chart')) return 'chart';
      if (element.matches('.qr-code')) return 'qr';
      if (element.matches('.break-timer') || element.closest('.break-timer')) return 'break';
      if (element.matches('.agenda-item')) return 'agenda';
      if (element.matches('.count-up') || element.querySelectorAll('.count-up').length === 1) return 'number';
      if (element.matches('.progress, .progress-ring')) return 'progress';
      return 'block';
    },
    /** What an element is, in plain words, for the path at the top of the Element tab (its own name first, Layers tab). */
    partNameOf(node) {
      const own = editorLayers.cleanName(node.getAttribute('data-editor-name'));
      if (own) return own;
      const kinds = [['h1', 'editor.partTitle'], ['h2, h3, h4, h5', 'editor.partHeading'], ['img, .image-frame, .image-placeholder', 'editor.blockImage'], ['.sound-badge', 'editor.sectionSound'], ['video, .video-frame', 'editor.sectionVideo'],
        ['.icon-art', 'editor.iconArtName'], ['.formula', 'editor.formulaName'], ['.shape', 'editor.blockShape'], ['.count-up, .stat', 'editor.partNumber'], ['.stats', 'editor.partNumbers'], ['.card', 'editor.partCard'], ['.compare-column, .two-columns > *, .columns > *', 'editor.partColumn'], ['.process-steps > *, .roadmap > *', 'editor.partStep'], ['.quiz-answers', 'editor.partAnswers'], ['.cards', 'editor.partCards'],
        ['.progress-ring', 'editor.blockRing'], ['.progress', 'editor.blockProgress'], ['.agenda', 'editor.blockAgenda'], ['.quote', 'editor.blockQuote'], ['.break-timer', 'editor.blockBreak'], ['.qr-block, .qr-code', 'editor.blockQr'], ['.fx-webcam', 'editor.blockCamera'],
        ['.columns', 'editor.blockColumns'], ['.process-steps', 'editor.blockSteps'], ['.roadmap', 'editor.blockRoadmap'], ['ul, ol', 'editor.partList'], ['li', 'editor.partPoint'], ['table', 'editor.partTable'], ['tr', 'editor.partRow'], ['td, th', 'editor.partCell'], ['.chart', 'editor.sectionChart'],
        ['p, span, b, strong, i, em, small, label, a', 'editor.partText']];
      const kind = kinds.find(([selector]) => node.matches(selector));
      if (!kind && !node.children.length && node.textContent.trim()) return ui('editor.partText');   // (a plain line of words in a card, a stat or a column: text, not a box)
      return ui(kind ? kind[1] : 'editor.partBox');
    },
    /** Insert › Today's date: typed at the cursor when you are typing in a text, else as a new text box. */
    insertDate() {
      const today = new Date().toLocaleDateString(document.documentElement.lang || undefined, { day: 'numeric', month: 'long', year: 'numeric' });
      const selection = window.getSelection();
      const node = selection.rangeCount ? selection.getRangeAt(0).startContainer : null;
      const host = node && (node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement).closest('[contenteditable="true"]');
      if (host && this.scene && this.scene.contains(host)) { document.execCommand('insertText', false, today); return; }
      this.insertBlock('textbox', undefined, today);
    },
    /** The Element tab: every section for the selected element, from where it sits to the advanced fields (or what to do when nothing is selected). */
    elementPanelHtml() {
      const element = this.selected;
      if (!element) return emptyState('pointer', 'editor.elementEmptyTitle', 'editor.elementEmptyNext', '<div class="editor-buttons"><button data-action="select-first" data-ui="editor.selectFirst"></button><button data-action="insert-menu" data-ui="editor.insertMenu"></button></div>');   // (nothing selected: what to do next)
      const placeDisabled = editorLayers.isLocked(element) ? ' disabled' : '';   // locked in the Layers tab: it stays where it is
      const appear = element.hasAttribute('data-reveal-step') ? 'click' : element.classList.contains('reveal') ? 'slide' : 'always';
      let html = this.elementPathHtml(element);
      html += editorTools.groupSectionHtml();
      if (element.matches('.image-placeholder')) html += '<div class="editor-buttons"><button data-action="fill-placeholder" data-ui="editor.fillPlaceholder"></button></div>';   // (a place for a picture: choose one)
      // a text: Bold / Accent / Plain first (they work on the words selected on the slide)
      const textSection = '<h4 data-ui="editor.sectionText"></h4><div class="editor-buttons"><button data-action="bold" data-ui="editor.bold"></button><button data-action="accent" data-ui="editor.accent"></button><button data-action="plain" data-ui="editor.plain"></button></div>' +
        '<p class="editor-note is-tip" data-ui="editor.textNote"></p>';
      const isText = !element.matches('.image-placeholder') && (element.hasAttribute('contenteditable') || !!element.querySelector('[contenteditable]'));   // (a place for a picture is no text; also while the slide plays, contenteditable false)
      // the element's own section first (Chart, Number, Table, an effect…; a plain text: Text), then Layout and Style, then Reusable block, Data table and On-device AI (folded at first when the element is no text itself)
      const own = this.kindSectionHtml(element) + this.lessonSectionHtml(element) + editorEffects.sectionHtml(element) + this.tableSectionHtml(element);
      const foldFirst = section => (own && !element.hasAttribute('contenteditable') ? section.replace(/<h4 /g, '<h4 data-fold-first ') : section);
      const foldUnlessText = section => (isText ? foldFirst(section) : section.replace(/<h4 /g, '<h4 data-fold-first '));
      html += own;
      const inCode = !!element.closest(editorTools.CODE_WINDOWS);   // (code keeps its own colours: no Bold or Accent for it)
      if (isText) html += (inCode ? '' : foldFirst(textSection)) + editorTools.fitWarningHtml(element);   // Text does not fit: Shrink to fit, Split slide
      const linkHtml = this.linkSectionHtml(element);   // (made here, shown at the end)
      const perRowHtml = this.perRowFieldHtml(element);
      html += this.listSectionHtml(element);
      // its name and a note for the editor (only for the editor, section 20): in More at the end, folded at first (rarely needed)
      const moreHtml = '<h5 class="editor-subhead" data-ui="editor.sectionMore"></h5>' + editorLayers.nameFieldHtml(element);
      html += this.layoutSectionHtml(element, placeDisabled) + editorTools.arrangeHtml(element) + perRowHtml;   // (rotation, mirror and layers stay under Layout)
      html += editorTools.styleSectionHtml(element);
      html += foldUnlessText(editorBlocks.sectionHtml(element) + editorTables.sectionHtml(element) + aiWriting.sectionHtml(element));   // (Data table and Reusable block; On-device AI: nothing when the browser has none)
      html += this.appearSectionHtml(element, appear);
      html += this.appearDetailsHtml(element, appear, isText);
      // advanced, folded at first: its own movement, gliding to another slide, a new block after this one, a link, a name and a note
      html += (isText || inCode || element.matches('img, video, .image-frame, .video-frame, .qr-code') ? '' : textSection) +   // (a picture has no words to make bold)
        '<h4 data-ui="editor.sectionAdvanced"></h4>' + this.advancedSectionHtml(element) + linkHtml + moreHtml;
      return html;
    },
    /** The two small builders of the Element tab: a labelled field (editor.field) and an <option> marked selected when it is the current value. */
    panelBuilders() {
      return {
        field: (label, input, note, internet) => editor.field(label, input, note, internet),
        option: (value, label, current) => '<option value="' + escapeHtml(value) + '"' + (value === current ? ' selected' : '') + '>' + escapeHtml(label) + '</option>',
      };
    },
    /** Where the element sits, in plain words (Slide › Cards › Card › Heading) with each part a button, and its own action icons. */
    elementPathHtml(element) {
      // where it sits, in plain words (Slide › Cards › Card › Heading); a click on a part selects that one, its code shows on hover
      const path = [], box = ui('editor.partBox');
      for (let node = element, depth = 0; node && node !== this.scene; node = node.parentElement, depth++) if (!depth || this.partNameOf(node) !== box) path.unshift({ node, depth });   // (boxes without a name or a role are left out: Slide › Column › List › Point)
      return '<p class="editor-path"><span>' + escapeHtml(ui('editor.partSlide')) + '</span>' + path.map(({ node, depth }) => ' › ' + (depth
        ? '<button type="button" data-action="select-part" data-depth="' + depth + '" title="' + escapeHtml(ui('editor.pathTooltip', { name: this.partNameOf(node).toLowerCase() })) + '">' + escapeHtml(this.partNameOf(node)) + '</button>'
        : '<b>' + escapeHtml(this.partNameOf(node)) + '</b>')).join('') + '</p>' +
        '<div class="editor-buttons ctl-actions">' +   // the element's own actions, as icons
          [['parent', 'editor.selectParent', 'parent'], ['up', 'editor.moveUp', 'arrowUp'], ['down', 'editor.moveDown', 'arrowDown'], ['duplicate', 'editor.duplicate', 'copy'], ['delete', 'editor.delete', 'trash']].map(([action, key, icon]) =>
            '<button class="is-icon" data-action="' + action + '" data-ui-title="' + key + '" data-ui-aria-label="' + key + '">' + uiIcon(icon) + '</button>').join('') +
        '</div>';
    },
