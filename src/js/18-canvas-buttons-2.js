//@ Section 18: editorCanvas methods for tables and inserting blocks; editorEffects (Effect fields). Closes `editorCanvas`, second half of 18-canvas-buttons.
//@ inside: const editorCanvas = { ... } (from 18-canvas-buttons; the object ends here)
//@ uses: editor, escapeHtml, showToast, editorTools, editorLayers, clamp, agenda, editorCanvas, mediaInventory, mediaShrink (from 17-editor-core, 03-helpers, 03c-interface, 19-tools-animations-2, 20-editor-extras, 07-components-media, 18-editor-canvas, 17-editor-links-media, 17-editor-shrink, 07-components-agenda-morph)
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
        name the slide already has (one per slide). Used by Duplicate, Repeat, group Duplicate and Paste. */
    freshCopy(element) {
      const copy = element.cloneNode(true);
      copy.classList.remove('is-editor-selected');
      [copy, ...copy.querySelectorAll('[id], [data-morph]')].forEach(node => {
        node.removeAttribute('id');
        if (node.hasAttribute('data-morph') && this.scene.querySelector('[data-morph="' + CSS.escape(node.getAttribute('data-morph')) + '"]')) node.removeAttribute('data-morph');
      });
      editorReview.stripIds(copy);
      editorLayers.unmark(copy);
      return copy;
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
    /** That number becomes <span class="count-up" data-to="…"> (its thousands separator and decimals kept), so it counts up when it appears. */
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
      const grouping = (whole.match(/[.,\u202f ](?=\d{3})/) || [''])[0];
      const value = parseFloat(whole.replace(/[.,\u202f ]/g, '') + (decimals ? '.' + last[2] : ''));
      if (!Number.isFinite(value)) return;
      this.change(() => {
        const after = node.splitText(match.index);
        after.splitText(token.length);
        const span = document.createElement('span');
        span.className = 'count-up';
        span.setAttribute('data-to', String(value));
        if (decimals) span.setAttribute('data-decimals', String(decimals));
        if (grouping) span.setAttribute('data-separator', grouping === '\u202f' ? ' ' : grouping);
        if (decimals && last[1] === ',') span.setAttribute('data-decimal', ',');   // (a decimal comma stays one)
        span.textContent = token;
        after.replaceWith(span);
      }, { rerender: true });
      showToast(ui('editor.countUpDone', { number: token }));
    },
    /** Stop counting: the number is plain text again. */
    countUpOff() {
      const element = this.selected, number = element && (element.matches('.count-up') ? element : element.querySelector('.count-up'));
      if (!number || editorLayers.refuses([element])) return;
      this.change(() => { number.replaceWith(document.createTextNode(number.textContent)); element.normalize(); });
    },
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
    itemsAppearHtml(element) {
      if (this.itemsOf(element).length < 2) return '';
      const button = (action, label) => '<button data-action="' + action + '" data-ui="' + label + '"></button>';
      return '<p class="editor-note">' + escapeHtml(ui('editor.itemsAppear', { count: this.itemsOf(element).length })) + '</p><div class="editor-buttons">' +
        button('items-sequence', 'editor.tableRowsSequence') + button('items-clicks', 'editor.tableRowsClicks') + button('items-together', 'editor.itemsTogether') + button('items-plain', 'editor.itemsPlain') + '</div>';
    },
    /** Its items one after another (with the slide), each on a click, together on one click, or with the block itself. */
    itemsAppear(mode) {
      const element = this.selected, items = this.itemsOf(element);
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
      [block, ...block.querySelectorAll('*')].forEach(element => { if (!element.children.length && !element.closest('svg') && editorTools.isSampleText(element.textContent)) element.setAttribute('data-sample', ''); });   // (its place-holders: examples, also once in the slide language)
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
      }, { rerender: true });
    },
    /** Inserts a block; `at` (slide pixels) places a text box or shape there; `words` is its text (in the same undo step).
        A new text box gets the keyboard, its text selected. */
    insertBlock(kind, at, words) {
      if (kind === 'icon-art' && !editorIcons.pending) { editorIcons.open('insert'); return; }   // the library window first (section 19b); it comes back here with its pick
      if (kind === 'image' && this.selected && this.selected.matches('.image-placeholder')) { this.fillPlaceholder(this.selected); return; }   // (a placeholder selected: the picture goes there)
      const free = FREE_TEXTS.includes(kind) || hasOwn(SHAPES, kind) || kind === 'icon-art';   // placed freely: on the slide itself
      if (!free && editorLayers.refusesInto(this.insertAnchor(), false)) return;
      const place = () => this.newBlock(kind, at);
      if (kind === 'video' || kind === 'sound') {
        showToast(ui(kind === 'video' ? 'editor.chooseVideo' : 'editor.chooseSound'));   // (the file chooser comes next: say what to choose)
        this.pickFile(kind === 'video' ? 'video/mp4,video/webm' : 'audio/*', file => this.readFile(file, dataUrl => this.insertMediaFile(kind, file, dataUrl, place),
          { kind: 'insert-media', slide: editor.selected.getAttribute('data-name'), media: kind }));
        return;
      }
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
        }
      }, { rerender: true });
      this.placeholderStep = kind === 'image' ? editor.history[editor.history.length - 1] : null;   // (the chosen file joins this step: applyReplacement)
      if (this.selected && editor.panelTab !== 'element') { editor.panelTab = 'element'; editor.renderPanel(); }   // the new element's settings
      // a new shape (in the middle of the slide) over the slide's texts: say how to get it out of the way
      if (kind !== 'image' && (hasOwn(SHAPES, kind) || (this.selected && this.isFree(this.selected))) && this.selected && this.scene && runSafely('covers', () => this.coversText(this.selected), false)) showToast(ui(editorForm.on ? 'editor.coversTextForm' : hasOwn(SHAPES, kind) ? 'editor.shapeCoversText' : 'editor.freeCoversText'));
      // a picture: the file chooser opens at once (cancelled: the placeholder stays, ✂ Replace… later)
      if (kind === 'image' && this.selected && this.selected.querySelector('img')) this.runAction('replace-image');
      this.lastInsert = this.selected;   // (made the slide too full: the message offers Put it on a new slide, js 20c checkOverflow)
      if (editorForm.on) { runSafely('form view', () => editorForm.focusInserted(this.selected)); return; }   // (the form shows, not the slide: its new field gets the keyboard)
      const text = FREE_TEXTS.includes(kind) && this.selected;
      if (text && text.isContentEditable) {   // type at once: the first key replaces "New text"
        text.focus();
        const range = document.createRange();
        range.selectNodeContents(text);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
      }
    },
  };

  /* ---- Effect settings (Element tab › Effect): the fields an effect declares in `settings` (section 7, EFFECT SETTINGS) ----
     Shown when the selected element is an effect, is inside one, or holds one as a direct child (a poll's list). A change
     runs the setting's write on the canvas in one undo step; the slide is then drawn again from the file. */
  /** The short explanation (ui key, shown behind the ⓘ) of a field that has no note of its own, by its key. */
  const FX_NOTES = { value: 'fx.note.value', clicks: 'fx.note.clicks', weeks: 'fx.note.weeks', zoom: 'fx.note.zoom', stagger: 'fx.note.stagger', best: 'fx.note.best', kind: 'fx.note.kind', chart: 'fx.note.chart', prefix: 'fx.note.affix', suffix: 'fx.note.affix', unit: 'fx.note.affix' };
  const editorEffects = {
    /** The effect with settings and its element for `element`: itself or the nearest one around it, else a direct child.
        `element` may be on the canvas or on a slide copy of the form view (section 20g): the slide is the section around it. */
    /** True when the element is an effect with a list that opens as a grid (its numbers: a double-click, the right-click menu and the touch bar's Numbers button open it). */
    hasGrid(element) {
      const found = this.find(element);
      return !!found && found.element.contains(element) && found.effect.settings.some(setting => setting.type === 'list' && setting.grid && !(setting.fromTable && this.linkedTable(found.element)));
    },
    find(element) {
      const scene = element && element.closest && element.closest('section.scene');
      if (!scene) return null;
      const withSettings = effects.filter(effect => effect.settings && effect.settings.length);
      for (let node = element; node && node !== scene; node = node.parentElement) {
        const effect = withSettings.find(item => node.matches(item.selector));
        if (effect) return { effect, element: node };
      }
      for (const child of element.children) {
        const effect = withSettings.find(item => child.matches(item.selector));
        if (effect) return { effect, element: child };
      }
      return null;
    },
    /** The Effect section of the Element tab ('' when the selection is no effect with settings): a Preview, then the fields in two groups
        (Content: texts and lists; Options: numbers, clicks, choices), each headed when both exist. The form view (`inForm`) has no Preview. */
    sectionHtml(element, inForm) {
      const found = this.find(element);
      if (!found) return '';
      const { effect, element: host } = found;
      const linked = this.linkedTable(host);   // (the table the numbers of this element come from: '' for none)
      let said = false;
      const groups = { content: '', options: '' };
      effect.settings.forEach(setting => {
        const value = runSafely('effect ' + effect.name + ' (setting ' + setting.key + ')', () => setting.read(host), null);
        if (value === null || value === undefined) return;
        const fed = !!(linked && setting.fromTable);   // (written from the table: shown, not typed)
        const attributes = ' data-fx-setting="' + escapeHtml(setting.key) + '"' + (fed ? ' readonly aria-readonly="true"' : '');
        let input;
        if (setting.type === 'list') {
          const grid = setting.grid && Object.assign({ min: setting.min, max: setting.max }, typeof setting.grid === 'function' ? setting.grid(host) : setting.grid);   // (the cells of a row; rows() reads it)
          input = '<textarea rows="' + clamp(value.length + 1, 3, 10) + '" spellcheck="false"' + attributes + ' data-fx-min="' + setting.min + '" data-fx-max="' + setting.max + '"' + (grid ? ' data-grid="' + escapeHtml(JSON.stringify(grid)) + '"' : '') + '>' + escapeHtml(value.join('\n')) + '</textarea>' +
            (grid && !fed ? editorGrid.buttonHtml(grid) : '');   // (Edit as a grid…)
        } else if (setting.type === 'choice') {
          input = '<select' + attributes + '>' + setting.options(host).map(([optionValue, text]) =>
            '<option value="' + escapeHtml(optionValue) + '"' + (optionValue === String(value) ? ' selected' : '') + '>' + escapeHtml(text) + '</option>').join('') + '</select>';
        } else if (setting.type === 'number' || setting.type === 'clicks') {
          const step = setting.step || 1, slides = setting.type === 'number' && (setting.max - setting.min) / step <= 200;   // (a short range: a slider; else a stepper)
          input = '<input type="number" min="' + setting.min + '" max="' + setting.max + '" step="' + step + '" value="' + escapeHtml(String(value)) + '"' + attributes +
            (slides ? ' data-slider="' + setting.min + ',' + setting.max + ',' + setting.min + '"' : ' data-step-by="' + step + '"') + '>';
        } else {
          input = '<input type="text" value="' + escapeHtml(String(value)) + '"' + attributes + '>';
        }
        const note = setting.note || FX_NOTES[setting.key];
        let html = editor.field(setting.label, input, note ? ui(note) : '');
        if (fed && !said) {   // from table X, read-only, with Unlink (in the form view: its own button)
          said = true;
          html += '<p class="editor-note">' + escapeHtml(ui('data.linkedField', { name: linked })) + '</p><div class="editor-buttons"><button type="button" ' + (inForm ? 'data-form="unlink-table"' : 'data-action="data-unlink"') + ' data-ui="data.unlink"></button></div>';
        }
        // what the effect cannot use of the values (a negative slice of a donut): said under the field, never silently dropped
        const problems = setting.problems ? runSafely('effect ' + effect.name + ' (setting ' + setting.key + ')', () => setting.problems(host), []) : [];
        (problems || []).forEach(text => { html += '<p class="editor-note is-warning" data-fx-problem>' + escapeHtml(text) + '</p>'; });
        groups[setting.type === 'list' || setting.type === 'text' ? 'content' : 'options'] += html;
      });
      const head = key => '<h5 class="editor-subhead">' + escapeHtml(ui(key)) + '</h5>';
      const both = groups.content && groups.options;
      return '<h4 data-ui="fx.set.section"></h4>' + (effect.hint ? '<p class="editor-note is-tip">' + escapeHtml(ui(effect.hint)) + '</p>' : '') + (inForm ? '' : this.previewHtml()) +
        (both ? head('fx.group.content') : '') + groups.content + (both ? head('fx.group.options') : '') + groups.options +
        (effect.actions && !inForm ? '<div class="editor-buttons">' + effect.actions.map(([action, label, tip]) => '<button data-action="' + escapeHtml(action) + '" data-ui="' + escapeHtml(label) + '"' + (tip ? ' data-ui-title="' + escapeHtml(tip) + '"' : '') + '></button>').join('') + '</div>' : '');   // (an effect's own buttons: the device's Screen picture or video…)
    },
    /** The Preview field: the Play effect button and, while it plays, the slide in a small box (layoutPreview, section 17, plays it). */
    previewHtml() {
      const on = this.playing;
      return '<div class="editor-field fx-preview"><span>' + escapeHtml(ui('fx.previewLabel')) + '</span>' +
        '<div class="fx-preview-box"' + (on ? '' : ' hidden') + '><div class="editor-thumb still-slide"><div class="editor-thumb-stage"></div></div></div>' +
        '<button type="button" class="fx-play" data-action="fx-play" aria-pressed="' + on + '">' + uiIcon('play') + '<span class="fx-when-off">' + escapeHtml(ui('fx.play')) + '</span>' + uiIcon('stop') + '<span class="fx-when-on">' + escapeHtml(ui('fx.stop')) + '</span></button>' +
        '<small>' + escapeHtml(ui('fx.previewNote')) + '</small></div>';
    },
    playing: false,   // the Preview is on: it starts again after every redraw of the panel, so it follows the changes made
    /** After the panel (or the form view's effect fields) is drawn (editorControls.upgrade): the Preview goes on or ends, and each list field becomes rows. */
    upgrade(body) {
      const preview = body.querySelector('.fx-preview');
      if (preview && this.playing) this.startPreview(preview);
      else if (!body.closest('.editor-form')) this.endPreview();   // (the form has no Preview: the one of the panel goes on)
      body.querySelectorAll('textarea[data-fx-setting]').forEach(area => this.rows(area));
    },
    /** The Play effect button: the slide plays in the box (pressed again: stops). */
    togglePlay(button) {
      this.playing = !this.playing;
      if (this.playing) this.startPreview(button.closest('.fx-preview')); else this.endPreview();
    },
    /** Plays the selected slide (as edited so far) in the Preview box: its effects and its clicks, round after round. */
    startPreview(preview) {
      const box = preview.querySelector('.fx-preview-box'), stage = box.querySelector('.editor-thumb-stage');
      layoutPreview.stop();
      box.hidden = false;
      stage.replaceChildren(editorCanvas.stillCopyOf(editor.selected, editor.modelAssets()));
      scaleThumbnailsNow(box);
      layoutPreview.remember(box, editor.selected);
      layoutPreview.start(box);
      preview.querySelector('.fx-play').setAttribute('aria-pressed', 'true');
    },
    /** The Preview stops and its box closes (nothing runs any more). */
    endPreview() {
      this.playing = false;
      const box = layoutPreview.button;
      if (!box || !box.classList.contains('fx-preview-box')) return;
      layoutPreview.stop();
      box.hidden = true;
      const play = box.parentElement.querySelector('.fx-play');
      if (play) play.setAttribute('aria-pressed', 'false');
    },
    /** A list field as rows: a grip (drag, or Alt+↑ ↓ in a row), the line, a remove button, and Add row under them. A list with a shape
        (data-grid: label and value, name | note | place, ...) shows each row as separate cells, a number cell as a number field.
        The textarea stays, hidden: it holds the lines and takes the change, so undo, the grid window and the limits work as before. */
    rows(area) {
      const field = area.closest('.editor-field'), name = field.firstElementChild.textContent, lines = area.value.split('\n');
      const spec = area.dataset.grid ? JSON.parse(area.dataset.grid) : null;
      const cells = lines.map(line => (spec ? editorGrid.split(line, spec).cells : [line])), columns = spec ? editorGrid.columnsOf(spec, cells.map(row => row.length)) : 1;
      const locked = area.readOnly, min = Number(area.dataset.fxMin), max = Number(area.dataset.fxMax);
      const headOf = column => (spec ? editorGrid.headOf(spec, column) : '');
      const cell = (value, at, column) => {   // (a number cell only while it holds a plain number: "12%" stays text, nothing is lost)
        const number = spec && (spec.numbers || []).includes(column) && /^(-?\d+(\.\d+)?)?$/.test(value), head = headOf(column);
        const choices = spec && spec.choices && spec.choices[column];   // (a cell picked from a list: [value, text] pairs; a value not in it is kept as its own choice)
        if (choices) {
          const list = choices.some(([option]) => option === value) ? choices : choices.concat([[value, value]]);
          return '<select data-fx-row="' + at + '" data-fx-cell="' + column + '" aria-label="' + escapeHtml(head ? ui('fx.row.cell', { name, n: at + 1, head }) : ui('fx.row.label', { name, n: at + 1 })) + '"' + (locked ? ' disabled' : '') + '>' +
            list.map(([option, text]) => '<option value="' + escapeHtml(option) + '"' + (option === value ? ' selected' : '') + '>' + escapeHtml(text) + '</option>').join('') + '</select>';
        }
        return '<input type="' + (number ? 'number" step="any" inputmode="decimal' : 'text" spellcheck="false') + '" data-fx-row="' + at + '" data-fx-cell="' + column + '" value="' + escapeHtml(value) + '"' + (head ? ' placeholder="' + escapeHtml(head) + '"' : '') +
          ' aria-label="' + escapeHtml(head ? ui('fx.row.cell', { name, n: at + 1, head }) : ui('fx.row.label', { name, n: at + 1 })) + '"' + (locked ? ' readonly' : '') + '>';
      };
      const widths = columns > 1 ? 'minmax(0, 1.6fr) repeat(' + (columns - 1) + ', minmax(0, 1fr))' : 'minmax(0, 1fr)';
      const names = columns > 1 ? Array.from({ length: columns }, (x, column) => headOf(column)) : [];   // (the column names, once above the rows)
      const heads = names.some(Boolean) ? '<div class="fx-heads" aria-hidden="true">' + (locked ? '' : '<span class="fx-grip" style="visibility: hidden"></span>') + '<span class="fx-cells" style="grid-template-columns: ' + widths + '">' + names.map(head => '<span>' + escapeHtml(head) + '</span>').join('') + '</span>' +
        (locked ? '' : '<button type="button" class="is-icon" tabindex="-1" disabled style="visibility: hidden"></button>') + '</div>' : '';
      const row = (line, at) => '<div class="fx-row" role="listitem">' + (locked ? '' : '<span class="fx-grip" title="' + escapeHtml(ui('editor.dragReorder')) + '">' + uiIcon('grip') + '</span>') +
        '<span class="fx-cells" style="grid-template-columns: ' + widths + '">' + Array.from({ length: columns }, (x, column) => cell(line[column] || '', at, column)).join('') + '</span>' +
        (locked ? '' : '<button type="button" class="is-icon" data-fx-remove="' + at + '" aria-label="' + escapeHtml(ui('fx.row.remove', { n: at + 1 })) + '" title="' + escapeHtml(ui('fx.row.removeTip')) + '"' + (lines.length <= min ? ' disabled' : '') + '>' + uiIcon('close') + '</button>') + '</div>';
      const box = document.createElement('div');
      box.className = 'fx-rows';
      box.setAttribute('role', 'list');
      box.setAttribute('aria-label', name);
      box.innerHTML = heads + cells.map(row).join('') + (locked ? '' : '<button type="button" class="fx-add"' + (lines.length >= max ? ' disabled' : '') + '>' + uiIcon('plus') + '<span>' + escapeHtml(ui('fx.row.add')) + '</span></button>');
      area.hidden = true;
      area.after(box);
      const values = () => Array.from(box.querySelectorAll('.fx-row')).map(item => {   // (the lines the rows make: the same text format as before)
        const inputs = Array.from(item.querySelectorAll('input, select')).map(input => input.value);
        return spec ? editorGrid.join({ cells: inputs }, spec) : inputs[0];
      });
      const commit = list => { area.value = list.join('\n'); area.dispatchEvent(new Event('change', { bubbles: true })); };
      const move = (from, to) => { const list = values(); list.splice(to, 0, list.splice(from, 1)[0]); commit(list); };
      box.addEventListener('input', event => { area.value = values().join('\n'); event.stopPropagation(); });
      box.addEventListener('change', event => { event.stopPropagation(); commit(values()); });
      box.addEventListener('click', event => {
        const remove = event.target.closest('[data-fx-remove]');
        if (remove) commit(values().filter((value, at) => at !== Number(remove.dataset.fxRemove)));
        else if (event.target.closest('.fx-add')) { const list = values(); commit(list.concat(list[list.length - 1])); }   // (a copy of the last line: it shows how a line is written)
      });
      box.addEventListener('keydown', event => {
        const at = Number(event.target.dataset.fxRow);
        if (!event.altKey || !['ArrowUp', 'ArrowDown'].includes(event.key) || Number.isNaN(at)) return;
        event.preventDefault();
        const to = at + (event.key === 'ArrowUp' ? -1 : 1);
        if (to >= 0 && to < lines.length) move(at, to);
      });
      box.addEventListener('pointerdown', event => {   // the grip: the row lifts and drops where the line shows (editorTools.dragRow, one helper for every list row)
        const grip = event.target.closest('.fx-grip');
        if (!grip || event.button !== 0) return;
        event.preventDefault();
        editorTools.dragRow(event, grip.closest('.fx-row'), Array.from(box.querySelectorAll('.fx-row')), move);
      });
    },
    /** The name of the data table whose numbers the effect's element shows ('' when it is not linked). */
    linkedTable(host) {
      const linked = host && host.closest ? host.closest('[data-from-table]') : null;
      return linked ? linked.getAttribute('data-from-table') : '';
    },
    /** A field changed: the value is checked, then written by its setting (one undo step) and the slide drawn again.
        `element`: the effect's element on the canvas (the form view, section 20g); else the selection's. */
    apply(input, element) {
      const found = this.find(element || editorCanvas.selected);
      const setting = found && found.effect.settings.find(item => item.key === input.dataset.fxSetting);
      const paste = input.dataset.gridPaste ? JSON.parse(input.dataset.gridPaste) : null;   // (a grid paste: its header names go with the rows, in the same undo step)
      delete input.dataset.gridPaste;
      const decimal = input.dataset.gridDecimal || '';   // (a grid's Write numbers as 1.234,5: the deck setting, in the same undo step)
      delete input.dataset.gridDecimal;
      if (!setting) return;
      if (setting.fromTable && this.linkedTable(found.element)) { showToast(ui('data.linkedField', { name: this.linkedTable(found.element) })); editor.renderPanel(); return; }   // (the table writes these lines)
      let value = input.value;
      if (setting.type === 'number' || setting.type === 'clicks') {
        const number = parseFloat(value);
        if (!Number.isFinite(number)) { showToast(editorCanvas.badNumberText()); editor.renderPanel(); return; }
        value = clamp((setting.step || 1) < 1 ? Math.round(number * 100) / 100 : Math.round(number), setting.min, setting.max);
      } else if (setting.type === 'list') {
        value = String(value).split('\n').map(line => line.trim()).filter(Boolean);
        if (value.length < setting.min) { showToast(ui('fx.set.tooFew', { min: setting.min })); editor.renderPanel(); return; }
        if (value.length > setting.max) { showToast(ui('fx.set.tooMany', { max: setting.max })); value = value.slice(0, setting.max); }
      } else {
        value = String(value).trim();
      }
      const before = runSafely('effect ' + found.effect.name + ' (setting ' + setting.key + ')', () => setting.read(found.element), null);
      if (!paste && !decimal && JSON.stringify(before) === JSON.stringify(value)) { editor.renderPanel(); return; }   // nothing changed: no undo step
      editorCanvas.change(() => runSafely('effect ' + found.effect.name + ' (setting ' + setting.key + ')', () => { setting.write(found.element, value); if (decimal) editor.model.getElementById('deck').setAttribute('data-decimal', decimal); if (paste && setting.afterPaste) setting.afterPaste(found.element, paste); }), { rerender: true });
    },
  };
