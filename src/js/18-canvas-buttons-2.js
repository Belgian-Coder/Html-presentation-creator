//@ Section 18: editorCanvas methods for tables, count-up, items that appear and inserting blocks. Closes `editorCanvas`.
//@ inside: const editorCanvas = { ... } (from 18-canvas-files; the object ends here)
//@ uses: editorLayers, showToast, ui, editor, revealStepOf, clamp, glide, editorReview, INLINE_TAGS, escapeHtml, editorTools, editorLanguages, addAsset, writeAssetsOf, editorIcons, FREE_TEXTS, hasOwn, SHAPES, PLACEHOLDER_IMAGE, resolveAssets, runSafely, editorForm, smartPlace (from 20-editor-extras, 03c-interface, 04-texts, 17-editor-core-editor, 03-helpers, 18-editor-canvas, 19-tools-animations-2, 17-editor-languages, 15-images, 19b-icon-library, 19-tools-animations, 02-state, 20g-editor-form, 17-editor-review, 20e-editor-smart-place)
//@ where: editor-only
    /** + / − row or column of the table the selection is in (after / at the selected cell; else at the end). One undo step;
        a table keeps its heading row, one row and one column. */
    editTable(what) {
      const element = this.selected;
      const table = element && element.closest('table.data-table');
      if (!table || editorLayers.refuses([table])) return;
      const cell = element.closest('td, th'), row = element.closest('tr');   // a cell, a row (Alt+↑), or the table: at its end
      const rows = Array.from(table.rows), bodyRows = Array.from(table.tBodies[0] ? table.tBodies[0].rows : []);
      const rowIndex = row ? rows.indexOf(row) : rows.length - 1, columnIndex = cell ? cell.cellIndex : rows[0].cells.length - 1;
      const columns = rows[0] ? rows[0].cells.length : 0;
      if (what === 'remove-row' && (bodyRows.length < 2 || rowIndex < 1)) { showToast(ui('editor.tableKeepRow')); return; }
      if (what === 'remove-column' && columns < 2) { showToast(ui('editor.tableKeepColumn')); return; }
      if (what === 'remove-row' && editorLayers.refusesRemoval([rows[rowIndex]])) return;
      if (what === 'remove-column' && editorLayers.refusesRemoval(rows.map(line => line.cells[columnIndex]).filter(Boolean))) return;
      editor.nextLabel = ui({ 'add-row': 'editor.tableAddRow', 'add-column': 'editor.tableAddColumn', 'remove-row': 'editor.tableRemoveRow', 'remove-column': 'editor.tableRemoveColumn' }[what]);
      this.change(() => {
        let next = null;   // the cell selected afterwards
        if (what === 'add-row') {
          const after = rowIndex < 1 ? bodyRows[0] && bodyRows[0].previousElementSibling : rows[rowIndex];
          const row = document.createElement('tr');
          for (let i = 0; i < columns; i++) { const td = document.createElement('td'); row.appendChild(td); }
          if (after && after.parentElement === table.tBodies[0]) after.after(row); else table.tBodies[0].prepend(row);
          // it appears like the row before it (or the first one): on the next click (the later clicks move up), or rising in after it
          const like = row.previousElementSibling || row.nextElementSibling;
          const step = like ? revealStepOf(like) : 0;
          if (step) {
            const next = row.previousElementSibling ? step + 1 : step;
            this.makeRoomForClick(next);
            this.setAppear(row, 'click');
            row.setAttribute('data-reveal-step', next);
          } else if (like && like.classList.contains('reveal')) {
            this.setAppear(row, 'slide');
            row.style.setProperty('--order', clamp((parseFloat(like.style.getPropertyValue('--order')) || 0) + (row.previousElementSibling ? 1 : 0), 0, 40));
          }
          next = row.cells[Math.max(0, columnIndex)];
        } else if (what === 'add-column') {
          rows.forEach(row => {
            const fresh = document.createElement(row.parentElement.tagName === 'THEAD' ? 'th' : 'td');
            fresh.textContent = row.parentElement.tagName === 'THEAD' ? ui('editor.newColumn', { number: columns + 1 }) : '';
            const at = row.cells[Math.min(columnIndex, row.cells.length - 1)];
            if (at) at.after(fresh); else row.appendChild(fresh);
            if (row === rows[rowIndex]) next = fresh;
          });
        } else if (what === 'remove-row') {
          const row = rows[rowIndex];
          const neighbour = row.nextElementSibling || row.previousElementSibling;
          row.remove();
          next = neighbour && neighbour.cells[Math.min(columnIndex, neighbour.cells.length - 1)];
        } else {
          rows.forEach(row => { if (row.cells[columnIndex]) row.cells[columnIndex].remove(); });
          const row = rows[rowIndex];
          next = row && row.cells[Math.min(columnIndex, row.cells.length - 1)];
        }
        this.selected = next || table;
      }, { rerender: true });
      editor.nextLabel = null;
    },
    /** A copy of an element that is a new one: no selection mark, ids, layer marks, comments or review ids, and no glide
        name the slide already has (one per slide; `scope`: where the copy goes, the slide on the canvas without it). Used by Duplicate, Repeat, group Duplicate and Paste. */
    freshCopy(element, scope = this.scene) {
      const copy = element.cloneNode(true);
      copy.classList.remove('is-editor-selected');
      [copy, ...copy.querySelectorAll('[id], [data-morph]')].forEach(node => {
        node.removeAttribute('id');
        if (node.hasAttribute('data-morph') && scope && scope.querySelector('[data-morph="' + CSS.escape(node.getAttribute('data-morph')) + '"]')) node.removeAttribute('data-morph');
      });
      editorReview.stripIds(copy);
      editorLayers.unmark(copy);
      return copy;
    },
    /** freshCopy for Duplicate and a copying drag: the element's own rules (Code tab) go along under a name of their own, so the two never share them (round 319). */
    freshCopyWithRules(element) {
      const copy = this.freshCopy(element);
      editorCode.carryRules(copy);
      editorCode.adoptRules(copy, this.scene);
      return copy;
    },
    /** Takes the translations (data-tr-*) and their state off an element and everything in it: a new point with other words does not keep the old point's translations. */
    stripTranslations(root) {
      [root, ...root.querySelectorAll('[data-tr-marked]')].forEach(node => { if (node.hasAttribute('data-tr-marked')) node.removeAttribute('lang'); });   // (round 318: the canvas-only language mark goes with its sign, or it would be saved)
      [root, ...root.querySelectorAll('*')].forEach(node => Array.from(node.attributes).forEach(attribute => { if (/^data-tr-|^data-trans-state$/.test(attribute.name)) node.removeAttribute(attribute.name); }));
    },
    /** Marks a new point's text as typed in the language shown (canvas only): its words are saved as that language's translation, not as the original. */
    markShownLanguage(part) {
      if (!editorLanguages.code() || !part) return;
      part.setAttribute('data-tr-orig', '');
      part.classList.remove('is-untranslated');
    },
    /** Puts a new block after `anchor`, or at the end of the slide's content (a free block: of the slide itself,
        before the speaker notes), on a line of its own with the right indentation, so the file stays readable. */
    placeBlock(block, anchor) {
      const parent = anchor ? anchor.parentElement : block.classList.contains('is-free') ? this.scene : (this.scene.querySelector(':scope > .content') || this.scene);
      let depth = 0;
      for (let node = parent; node && node !== this.scene; node = node.parentElement) depth++;
      const newline = () => document.createTextNode('\n' + ' '.repeat(4 + depth * 2));
      if (anchor) { anchor.after(newline(), block); return block; }
      const notes = parent === this.scene ? parent.querySelector(':scope > .speaker-notes, :scope > .slide-footer') : null;   // (before the notes and the canvas-only footer)
      let before = notes || (parent.lastChild && parent.lastChild.nodeType === Node.TEXT_NODE && !parent.lastChild.textContent.trim() ? parent.lastChild : null);
      if (notes && notes.previousSibling && notes.previousSibling.nodeType === Node.TEXT_NODE && !notes.previousSibling.textContent.trim()) before = notes.previousSibling;
      parent.insertBefore(newline(), before);
      parent.insertBefore(block, before);
      return block;
    },
    /** Where a new block goes: after the selected element, or (null) at the end of the slide. Not after an element placed
        on the slide itself, and not inside a freely placed one (after the image in its frame). */
    insertAnchor(element = this.selected) {
      let selected = this.layoutAnchorOf(element);
      selected = (selected && selected.closest('.image-frame, .video-frame')) || selected;   // (a picture in its frame: after the frame)
      if (selected && selected.matches('li') && selected.parentElement) selected = selected.parentElement;   // (a point of a list: after the list)
      if (!selected || selected.parentElement === this.scene) return null;
      return selected.parentElement.closest('.is-free') ? null : selected;
    },
    /** The items of a block that holds several of the same kind (a list's points, cards, numbers, steps, milestones,
        columns): the children of the most common tag, two or more. Not the slide's own column, not a text
        made of pieces, not a number with its unit, not a table (its rows have their own buttons), not a group (it appears as one). */
    /** Count up: the first number in a text of its own (not in a number block already), as [text node, match]. */
    countableNumberOf(element) {
      if (!element || !(element.isContentEditable || element.querySelector(':scope > [contenteditable="true"]')) || element.querySelector('.count-up') || element.closest('.count-up')) return null;
      const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        // groups of 3 after 1 to 3 digits ("1,200", "12 345", "1.234,56"), or a plain number with decimals ("2026", "0.125", "1,5")
        const match = /\d{1,3}(?:[.,\u202f ]\d{3})+(?:[.,]\d+)?(?!\d)|\d+(?:[.,]\d+)?/.exec(walker.currentNode.nodeValue);
        if (match) return [walker.currentNode, match];
      }
      return null;
    },
    /** That number becomes <span class="count-up" data-to="…"> (its decimals kept, a "%" or currency sign beside it as its data-unit), so it counts up when it appears. */
    countUpNumber() {
      const element = this.selected, found = this.countableNumberOf(element);
      if (!found || editorLayers.refuses([element])) return;
      const [node, match] = found, token = match[0];
      // the decimal mark: the last separator when it differs from the one before it ("1.234,56"), when it is the only one and
      // not followed by exactly 3 digits ("1,5"), or after a lone 0 ("0.125"); the separators before it group the thousands
      const marks = token.match(/[.,\u202f ]/g) || [];
      const last = token.match(/([.,])(\d+)$/);
      const isDecimal = !!last && (marks.length > 1 ? marks[marks.length - 1] !== marks[0] : last[2].length !== 3 || /^0[.,]/.test(token));
      const decimals = isDecimal ? last[2].length : 0;
      const whole = decimals ? token.slice(0, -(decimals + 1)) : token;
      const value = parseFloat(whole.replace(/[.,\u202f ]/g, '') + (decimals ? '.' + last[2] : ''));
      if (!Number.isFinite(value)) return;
      this.change(() => {
        const after = node.splitText(match.index);
        after.splitText(token.length);
        const span = document.createElement('span');
        span.className = 'count-up';
        span.setAttribute('data-to', String(value));
        if (decimals) span.setAttribute('data-decimals', String(decimals));
        after.replaceWith(span);
        adoptCountUpUnit(span);
        span.textContent = countUpText(span, value);   // (as the shown language writes it: its marks and its unit)
      }, { rerender: true });
      showToast(ui('editor.countUpDone', { number: token }));
    },
    /** Stop counting: the number is plain text again. */
    countUpOff() {
      const element = this.selected, number = element && (element.matches('.count-up') ? element : element.querySelector('.count-up'));
      if (!number || editorLayers.refuses([element])) return;
      this.change(() => { number.replaceWith(document.createTextNode(number.textContent)); element.normalize(); });
    },
    /** The items of `element` that can appear one by one (its own parts; none for a text being typed, a table or a group). */
    itemsOf(element) {
      if (!element || element.isContentEditable || element.parentElement === this.scene || element.matches('table, thead, tbody, tr, td, th, [data-group], .speaker-notes, svg, svg *') ||
        element.querySelector(':scope > .count-up')) return [];
      const children = Array.from(element.children).filter(child => !child.matches('style, script, template, br, svg, .speaker-notes, .slide-footer, [data-editor-hidden]') && child.getClientRects().length);
      if (children.every(child => INLINE_TAGS.has(child.tagName))) return [];   // a text in pieces (a heading with a highlighted word)
      const kindOf = child => child.tagName;   // (by tag: one stat with a class of its own still belongs to its row)
      const counts = new Map();
      children.forEach(child => counts.set(kindOf(child), (counts.get(kindOf(child)) || 0) + 1));
      const [kind, count] = Array.from(counts).sort((a, b) => b[1] - a[1])[0] || [];
      return count >= 2 ? children.filter(child => kindOf(child) === kind) : [];
    },
    /** The list whose points can come one per click: the selected point's list, or the selected list itself (null: none). */
    listOfPoint(element) {
      const point = element && element.closest('li'), list = point ? point.parentElement : element;
      if (!list || (!point && !list.matches('ul, ol'))) return null;   // (a card grid or a stats row is not a list of points)
      return this.itemsOf(list).length >= 2 ? list : null;
    },
    /** The whole list, one point per click (from a selected point or the list): one undo step. */
    listOnePerClick() {
      const list = this.listOfPoint(this.selected);
      if (list) this.itemsAppear('clicks', list);
    },
    /** Round 306: the whole list with the slide again, all points at once (one undo step). */
    listAllAtOnce() {
      const list = this.listOfPoint(this.selected);
      if (list) this.itemsAppear('plain', list);
    },
    /** The Items appear buttons of the Element tab (one after another, on clicks, together, plain), for two items or more. */
    itemsAppearHtml(element) {
      if (this.itemsOf(element).length < 2) return '';
      const button = (action, label) => '<button data-action="' + action + '" data-ui="' + label + '"></button>';
      return '<p class="editor-note">' + escapeHtml(ui('editor.itemsAppear', { count: this.itemsOf(element).length })) + '</p><div class="editor-buttons">' +
        button('items-sequence', 'editor.tableRowsSequence') + button('items-clicks', 'editor.tableRowsClicks') + button('items-together', 'editor.itemsTogether') + button('items-plain', 'editor.itemsPlain') + '</div>';
    },
    /** Its items one after another (with the slide), each on a click, together on one click, or with the block itself. */
    itemsAppear(mode, block) {
      const element = block || this.selected, items = this.itemsOf(element);
      if (items.length < 2 || editorLayers.refuses([element].concat(items))) return;
      if (items.some(item => item.querySelector('[data-reveal-step]'))) { showToast(ui('editor.itemsHaveClicks')); return; }   // (their own clicks would be lost in theirs)
      if (mode === 'plain') {
        const plain = items.filter(item => !item.hasAttribute('data-animation'));   // an animation of its own keeps its click (it plays on it)
        if (plain.length < items.length) showToast(ui('editor.groupAppearSkipped', { count: items.length - plain.length }));
        if (plain.length) this.change(() => { plain.forEach(item => this.setAppear(item, 'always')); });
        return;
      }
      const clickBlock = element.closest('[data-reveal-step]');
      if (mode === 'sequence' && clickBlock) { showToast(ui('editor.itemsClickBlock')); return; }   // (they would rise in while the block still waits for its click)
      // the block appears on a click: its items start on that click (the first one, or all together, appears with it)
      if (clickBlock && !items.some(item => item.hasAttribute('data-reveal-step'))) items.filter(item => !item.hasAttribute('data-animation')).forEach(item => item.setAttribute('data-reveal-step', revealStepOf(clickBlock)));
      editorTools.group = items;
      editorTools.appearGroup(mode);
      editorTools.group = [];
      editorTools.drawGroup();
    },
    /** How the rows of the selected table appear: one after another with the slide, one per click (as for several selected
        elements, section 19), or with the table itself (plain). */
    tableRowsAppear(mode) {
      const table = this.selected && this.selected.closest('table.data-table');
      if (!table) return;
      const rows = Array.from(table.tBodies[0] ? table.tBodies[0].rows : []);
      if (mode === 'plain') {
        if (editorLayers.refuses(rows)) return;
        this.change(() => { rows.forEach(row => this.setAppear(row, 'always')); });
        return;
      }
      if (rows.length < 2) { showToast(ui('editor.tableRowsNeedTwo')); return; }
      if (mode === 'sequence' && table.hasAttribute('data-reveal-step')) { showToast(ui('editor.tableRowsClickTable')); return; }   // (they would rise in while the table still waits for its click)
      editorTools.group = rows;
      editorTools.appearGroup(mode);
      editorTools.group = [];
      editorTools.drawGroup();
    },
    /** Where a new or pasted block goes after: a cell or row of a table means the table (a block never goes inside it). */
    layoutAnchorOf(element) { return (element && element.closest('table.data-table')) || element; },
    /** A new block of `kind` in the model, placed after the selected element (or freely at `at`); null when there is no such block. */
    newBlock(kind, at) {
      const html = this.blockHtml(kind, at);
      if (!html) return null;
      const template = document.createElement('template');
      template.innerHTML = html;
      const block = template.content.firstElementChild;
      [block, ...block.querySelectorAll('*')].forEach(element => { if (!element.children.length && !element.closest('svg, math') && editorTools.isSampleText(element.textContent)) element.setAttribute('data-sample', ''); });   // (its place-holders: examples, also once in the slide language)
      editor.translateSamples(template.content, editorLanguages.originalCode());
      const isFree = block.classList.contains('is-free');   // --x / --y count from the slide itself
      const anchor = isFree ? null : this.insertAnchor();
      return this.placeBlock(block, anchor);
    },
    /** A new video or sound block holding the chosen file (one undo step). */
    insertMediaFile(kind, file, dataUrl, place) {
      this.change(() => {
        const block = place();
        const assets = editor.modelAssets();
        const name = addAsset(assets, dataUrl, editor.selected.getAttribute('data-name') + '-' + kind);
        writeAssetsOf(editor.model, assets);
        if (kind === 'sound') { const label = block.querySelector('.sound-name'); if (label) { label.textContent = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' '); label.removeAttribute('data-sample'); } }
        const video = block.querySelector('video, audio');
        video.setAttribute('data-asset', name);
        video.setAttribute('src', dataUrl);
        this.selected = block;
        if (kind === 'video') runSafely('block size', () => this.fitNewPicture(block));   // (a full slide would squeeze it to a line)
      }, { rerender: true });
    },
    /** Inserts a block; `at` (slide pixels) places a text box or shape there; `words` is its text (in the same undo step).
        A new text box gets the keyboard, its text selected. */
    insertBlock(kind, at, words) {
      if (kind === 'icon-art' && !editorIcons.pending) { editorIcons.open('insert'); return; }   // the library window first (section 19b); it comes back here with its pick
      if (kind === 'formula' && !editorFormula.pending) { editorFormula.open(null); return; }   // the Formula window first (section 19e); it comes back here with the formula
      if (kind === 'image' && this.selected && this.selected.matches('.image-placeholder')) { this.fillPlaceholder(this.selected); return; }   // (a placeholder selected: the picture goes there)
      if (kind === 'image' && !this.pictureChosen) { this.choosePictureFirst(at); return; }   // (round 306: the file chooser first; the place for a picture only when it is cancelled)
      const free = FREE_TEXTS.includes(kind) || hasOwn(SHAPES, kind) || kind === 'icon-art' || kind === 'formula';   // placed freely: on the slide itself
      if (!free && editorLayers.refusesInto(this.insertAnchor(), false)) return;
      const place = () => this.newBlock(kind, at);
      if (kind === 'video' || kind === 'sound') {
        showToast(ui(kind === 'video' ? 'editor.chooseVideo' : 'editor.chooseSound'));   // (the file chooser comes next: say what to choose)
        const slide = editor.selected.getAttribute('data-name');
        this.pickFile(kind === 'video' ? 'video/mp4,video/webm' : 'audio/*', file => this.readFile(file, dataUrl => this.insertMediaFile(kind, file, dataUrl, place),
          { kind: 'insert-media', slide, media: kind }));
        return;
      }
      let room = true, smart = false;   // (round 249: a shape or icon goes to the biggest free part of the slide; no room: Make room is offered, js 20e smartPlace)
      this.change(() => {
        if (kind === 'image') {
          const assets = editor.modelAssets();
          if (!hasOwn(assets, 'img/placeholder.svg')) { assets['img/placeholder.svg'] = PLACEHOLDER_IMAGE; writeAssetsOf(editor.model, assets); }
        }
        const block = place();
        if (block) {
          resolveAssets(block, editor.modelAssets());
          this.selected = block;
          if (words) { block.textContent = words; block.removeAttribute('data-sample'); }
          runSafely('block size', () => this.fitNewPicture(block));
          if (free && !at) runSafely('block place', () => { smart = smartPlace.takes(block); if (smart) room = smartPlace.place(block); else this.placeFree(block); });   // (the empty part of the slide, or below its last text: never over the title)
        }
      }, { rerender: true });
      this.placeholderStep = kind === 'image' ? editor.history[editor.history.length - 1] : null;   // (the chosen file joins this step: applyReplacement)
      if (this.selected && editor.panelTab !== 'element') { editor.panelTab = 'element'; editor.renderPanel(); }   // the new element's settings
      // a new shape (in the middle of the slide) over the slide's texts: say how to get it out of the way
      if (!smart && kind !== 'image' && (hasOwn(SHAPES, kind) || (this.selected && this.isFree(this.selected))) && this.selected && this.scene && runSafely('covers', () => this.coversText(this.selected), false)) showToast(ui(editorForm.on ? 'editor.coversTextForm' : hasOwn(SHAPES, kind) ? 'editor.shapeCoversText' : 'editor.freeCoversText'));
      // a picture: the file chooser opens at once (cancelled: the placeholder stays, ✂ Replace… later)
      if (kind === 'image' && this.selected && this.selected.querySelector('img') && this.pictureChosen.file) this.replaceMedia(this.selected.querySelector('img'), this.pictureChosen.file);
      const made = this.selected;
      if (!at) runSafely('smart place', () => smartPlace.after(made, room));   // (from a menu: a ghost flies to it; a full slide: the Make room chip)
      const typed = TYPED_BLOCKS.includes(kind);
      requestAnimationFrame(() => requestAnimationFrame(() => { runSafely('room', () => this.offerRoom(made)); if (typed && !editorForm.on && made.isConnected && this.selected === made) this.typeInNew(made); }));   // (a block squeezed to a strip: the message offers a slide of its own; round 296: a line of text or a heading still here then gets the caret, as on a new slide)
      this.lastInsert = this.selected;   // (made the slide too full: the message offers Put it on a new slide, js 20c checkOverflow)
      if (editorForm.on) { runSafely('form view', () => editorForm.focusInserted(this.selected)); return; }   // (the form shows, not the slide: its new field gets the keyboard)
      if (FREE_TEXTS.includes(kind) && this.selected) this.typeInNew(this.selected);   // type at once: the first key replaces "New text"
    },
    /** Round 306: Insert › Picture: the file chooser opens at once; a chosen file is inserted as a picture (one undo step), a cancelled one leaves the place for a picture and says how to fill it. */
    choosePictureFirst(at) {
      const label = editor.nextLabel;
      const place = file => {
        this.pictureChosen = { file };
        editor.nextLabel = label;
        try { this.insertBlock('image', at); } finally { this.pictureChosen = null; editor.nextLabel = null; }
      };
      if (navigator.userActivation && !navigator.userActivation.isActive) { place(null); showToast(ui('editor.pictureNotChosen')); return; }   // (no click or key just now, e.g. a slow drag from the gallery: the browser would block the chooser without a word, so the place for a picture comes at once)
      this.pickFile('image/*', file => place(file), () => { place(null); showToast(ui('editor.pictureNotChosen')); });
    },
    /** A text just inserted gets the keyboard with all its words selected, so the first key replaces them. */
    typeInNew(text) {
      if (!text.isContentEditable) return;
      text.focus();
      const range = document.createRange();
      range.selectNodeContents(text);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
    },
  };

