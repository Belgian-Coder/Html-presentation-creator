//@ Section 20: editorLayers methods for the Layers tab (locks, hidden elements, rows, drags) and element names.
//@ inside: const editorLayers = { ... } (from 20-editor-extras)
//@ uses: showToast, ui, editorCanvas, INLINE_TAGS, escapeHtml, uiIcon, editorTools, emptyState, editor (from 03c-interface, 04-texts, 18-editor-canvas, 03-helpers, 03b-icons, 19-tools-animations-2, 20-editor-gallery, 17-editor-core-editor)
//@ where: editor-only
    /* ======== LAYERS ======== */

    /* ---- Layers tab ---- */
    /** True when the element (or a parent of it) is locked in the Layers tab. */
    isLocked(element) { return !!element && !!element.closest && !!element.closest('[data-editor-locked]'); },
    /** True (with a message) when one of the elements is locked: the caller does nothing then. */
    refuses(list) {
      if (!list.some(item => this.isLocked(item))) return false;
      this.lockedToast(list, 'editor.lockedNote');
      return true;
    },
    /** The message of a locked element, with Unlock in it (round 302: no trip to the Layers tab; Ctrl+Alt+L does the same). */
    lockedToast(list, key) {
      const held = list.map(item => (item.closest && item.closest('[data-editor-locked]')) || (item.querySelector && item.querySelector('[data-editor-locked]'))).find(Boolean);
      showToast(ui(key), 'lock', held ? { label: ui('editor.layerUnlock'), run: () => { if (held.isConnected && held.hasAttribute('data-editor-locked')) this.toggle(held, 'data-editor-locked'); } } : undefined);
    },
    /** Ctrl+Alt+L: locks the selected element, or unlocks it (or the locked box it is in), one undo step. */
    toggleLockKey(element) {
      const held = element.closest('[data-editor-locked]');
      this.toggle(held || element, 'data-editor-locked');
    },
    /** Deleting or cutting: also refused when a locked element is inside (moving a container takes it along). */
    refusesRemoval(list) {
      if (!list.some(item => this.isLocked(item) || !!item.querySelector('[data-editor-locked]'))) return false;
      this.lockedToast(list, list.some(item => this.isLocked(item)) ? 'editor.lockedNote' : 'editor.lockedWithin');
      return true;
    },
    /** True (with a message) when a new block would go into a container locked in the Layers tab (it would be locked too):
        after `anchor`, or (no anchor) on the slide; placeBlock (section 18) decides the place the same way. */
    refusesInto(anchor, free) {
      const scene = editorCanvas.scene;
      if (!scene) return false;
      const parent = anchor ? anchor.parentElement : free ? scene : (scene.querySelector(':scope > .content') || scene);
      if (!parent || parent === scene || !this.isLocked(parent)) return false;
      showToast(ui('editor.lockedInside'));
      return true;
    },
    /** A copy (duplicate, paste) starts unlocked and visible. */
    unmark(node) {
      [node].concat(Array.from(node.querySelectorAll('[data-editor-locked], [data-editor-hidden], [data-anchor], [data-connect]'))).forEach(item => {
        item.removeAttribute('data-editor-locked');
        item.removeAttribute('data-editor-hidden');
        item.removeAttribute('data-anchor');   // a copy is no end of a connected arrow, and a copied arrow follows nothing (section 19)
        item.removeAttribute('data-connect');
      });
    },
    /** The element a Layers row stands for (its data-path), or null. */
    elementOf(button) {
      return button && button.dataset.path ? editorCanvas.elementAtPath(button.dataset.path.split('/').filter(Boolean).map(Number)) : null;
    },
    /** The elements listed: those Tab goes through, and also the ones hidden while editing. */
    layerElements() {
      const scene = editorCanvas.scene;
      if (!scene) return [];
      const shown = element => {   // not see-through on the still slide (e.g. an item that only appears while the script runs)
        for (let node = element; node && node !== scene; node = node.parentElement) {
          const style = getComputedStyle(node);
          if (style.opacity === '0' || style.display === 'none') return false;
          if (style.visibility === 'hidden' && !node.closest('[data-editor-hidden]')) return false;
        }
        return true;
      };
      return Array.from(scene.querySelectorAll('*')).filter(element =>
        !element.closest('svg, .speaker-notes, [hidden]') && !INLINE_TAGS.has(element.tagName) && !element.matches('[data-editor-wrap]') && !(element.matches('table, tbody, tr, td, th') && element.closest('.chart')) &&
        element.getBoundingClientRect().width > 0 && shown(element));
    },
    /** The layers listed (an empty slide's bare content box is no layer: the list says so). */
    listedLayers() { return this.layerElements().filter(element => element.children.length || !element.matches('.content')); },
    /** The Layers tab: a row per element of the slide, with its name, hide and lock buttons. */
    panelHtml() {
      const scene = editorCanvas.scene;
      if (!scene) return '';
      const list = this.listedLayers();
      const listed = new Set(list);
      const rows = list.map(element => {
        let depth = 0;
        for (let node = element.parentElement; node && node !== scene; node = node.parentElement) if (listed.has(node)) depth++;
        const path = editorCanvas.pathOf(element).join('/');
        const hidden = element.hasAttribute('data-editor-hidden'), locked = element.hasAttribute('data-editor-locked');
        const parentHidden = !hidden && !!element.closest('[data-editor-hidden]'), parentLocked = !locked && !!element.closest('[data-editor-locked]');   // (a box around it has the state)
        const button = (action, icon, label, on, inherited) => inherited
          ? '<button class="layer-toggle is-inherited" disabled title="' + escapeHtml(ui(label)) + '" aria-label="' + escapeHtml(ui(label)) + '">' + uiIcon(icon) + '</button>'
          : '<button class="layer-' + (on === undefined ? 'act' : 'toggle' + (on ? ' is-on' : '')) + '" data-layer-action="' + action + '" data-path="' + path + '"' + (on === undefined ? '' : ' aria-pressed="' + on + '"') +
          ' title="' + escapeHtml(ui(label)) + '" aria-label="' + escapeHtml(ui(label)) + '">' + uiIcon(icon) + '</button>';   // (a toggle has a state: on or off; an action has none)
        const find = (this.cleanName(element.getAttribute('data-editor-name')) + ' ' + editorTools.textOf(element)).toLowerCase();   // what the find field looks in
        return '<li data-find="' + escapeHtml(find) + '" class="layer-row' + (element === editorCanvas.selected ? ' is-selected' : '') + (editorTools.group.includes(element) ? ' is-grouped' : '') +
          (hidden || parentHidden ? ' is-hidden' : '') + (locked ? ' is-locked' : '') + '" style="--depth: ' + Math.min(depth, 8) + '">' +
          '<span class="layer-grip" aria-hidden="true">' + uiIcon('grip') + '</span>' + uiIcon(editorTools.iconOf(element), 'layer-kind') +
          '<button class="layer-label" data-layer-action="select" data-path="' + path + '" title="' + escapeHtml(editorTools.textOf(element).slice(0, 120)) + '">' + escapeHtml(this.layerName(element)) +
          (editorCanvas.isFree(element) ? ' <small>' + escapeHtml(ui('editor.layerFree')) + '</small>' : '') + '</button>' +
          button('rename', 'edit', 'editor.layerRename') +
          button('hide', hidden || parentHidden ? 'eyeOff' : 'eye', parentHidden ? 'editor.layerHiddenByBox' : hidden ? 'editor.layerShow' : 'editor.layerHide', hidden, parentHidden) +
          button('lock', locked || parentLocked ? 'lock' : 'lockOpen', parentLocked ? 'editor.layerLockedByBox' : locked ? 'editor.layerUnlock' : 'editor.layerLock', locked, parentLocked) + '</li>';
      });
      return '<p class="editor-note is-tip" data-ui="editor.layersHint"></p>' +
        '<input type="search" class="layer-filter" value="' + escapeHtml(this.layerFilter) + '" placeholder="' + escapeHtml(ui('editor.layerFilter')) + '" aria-label="' + escapeHtml(ui('editor.layerFilter')) + '">' +
        '<p class="editor-note layer-none" hidden data-ui="editor.layerNone"></p>' +
        (rows.length ? '<ol class="editor-layers">' + rows.join('') + '</ol>' : emptyState('layers', 'editor.noLayers', 'editor.emptyLayersNext', '<button data-action="insert-menu" data-ui="editor.insertMenu"></button>'));
    },
    /** Hides the rows whose label does not have the typed letters (a parent of a match stays, so you see where it is). */
    applyLayerFilter(container) {
      const wanted = this.layerFilter.trim().toLowerCase();
      const rows = Array.from(container.querySelectorAll('.layer-row'));
      const matches = row => !wanted || (row.dataset.find || '').includes(wanted);
      rows.forEach(row => { row.hidden = !matches(row); });
      const none = container.querySelector('.layer-none');
      if (none) none.hidden = !wanted || rows.some(row => !row.hidden);
      if (!wanted) return;
      rows.forEach((row, index) => {   // a match shows the rows above it that hold it (smaller depth)
        if (row.hidden) return;
        let depth = parseFloat(row.style.getPropertyValue('--depth')) || 0;
        for (let i = index - 1; i >= 0 && depth > 0; i--) {
          const above = parseFloat(rows[i].style.getPropertyValue('--depth')) || 0;
          if (above < depth) { rows[i].hidden = false; depth = above; }
        }
      });
    },
    /** A press on a Layers row or its buttons: select (Shift: add), rename, hide or show, lock or unlock. */
    onLayerButton(button, shift) {
      const action = button.dataset.layerAction;
      if (editorTools.playStep >= 0) editorTools.stopPlaying();   // the still slide again (paths stay the same)
      const element = this.elementOf(button);
      if (!element) return;
      if (action === 'rename') { this.startRename(button.closest('.layer-row').querySelector('.layer-label')); return; }   // (the name is typed in the row)
      if (action === 'select') {
        if (shift) editorTools.toggleGroup(element);
        else { editorTools.group = []; editorTools.drawGroup(); editorCanvas.selectElement(element); }   // a plain click in the list: only this one
        editor.renderPanel();
        if (editorCanvas.zoom > 1 && editorCanvas.selected) editorCanvas.scrollToSelection();
        return;
      }
      this.toggle(element, action === 'hide' ? 'data-editor-hidden' : 'data-editor-locked');
    },
    /** Turns `attribute` (hidden while editing, or locked) on or off on `element`, as one undo step. */
    toggle(element, attribute) {
      const on = element.hasAttribute(attribute);   // (before the change)
      editor.nextLabel = ui('editor.history' + (attribute === 'data-editor-hidden' ? (on ? 'Show' : 'Hide') : (on ? 'Unlock' : 'Lock')), { name: editorTools.labelOf(element) });
      editorCanvas.change(() => element.toggleAttribute(attribute));
      editor.nextLabel = null;
      showToast(ui({ 'data-editor-hidden': element.hasAttribute(attribute) ? 'editor.layerHidden' : 'editor.layerShown',
        'data-editor-locked': element.hasAttribute(attribute) ? 'editor.layerLocked' : 'editor.layerUnlocked' }[attribute]));
    },
    /** Dragging a row (editorTools.dragRow): the line shows where the element lands (before another element of the same box, or last).
        On a touch screen only the grip drags (the rest scrolls). */
    startRowDrag(event) {
      const row = event.target.closest('.layer-row');
      if (!row || event.button !== 0 || event.target.closest('.layer-toggle, .layer-act, .layer-rename') || (event.pointerType !== 'mouse' && !event.target.closest('.layer-grip'))) return;
      const element = this.elementOf(row.querySelector('.layer-label'));
      if (!element || (element.matches && element.matches('table.data-table :is(thead, tbody, tfoot, td, th), thead tr'))) return;   // (a table keeps its shape: only body rows change places)
      const rows = () => Array.from(row.parentElement.querySelectorAll('.layer-row:not([hidden])')).map(item => ({ item, element: this.elementOf(item.querySelector('.layer-label')) }));
      editorTools.dragRow(event, row, y => {
        // the line: before the first other element of the same box whose row middle is below the pointer; else after the last one (and what it holds)
        const all = rows(), same = all.filter(entry => entry.element && entry.element !== element && entry.element.parentElement === element.parentElement);
        const next = same.find(entry => { const box = entry.item.getBoundingClientRect(); return y < box.top + box.height / 2; });
        const before = next ? next.element : (same.length && same[same.length - 1].element.nextElementSibling) || null;   // (last of the listed: before the notes and code after them)
        if (!same.length || element === before || element.nextElementSibling === before) return null;
        const last = all.filter(entry => entry.element && same[same.length - 1].element.contains(entry.element)).pop().item;
        return { top: next ? next.item.offsetTop : last.offsetTop + last.offsetHeight, depth: (next || same[same.length - 1]).item.style.getPropertyValue('--depth'), apply: () => {
          // (Undo or another slide while the row settled: nothing moves)
          if (editorCanvas.scene && editorCanvas.scene.contains(element) && (!before || before.parentElement === element.parentElement)) this.moveRow(element, before);
        } };
      });
    },
    /** The element goes before `before` (or last) in its box: one undo step. */
    moveRow(element, before) {
      if ((element.matches && element.matches('table.data-table :is(thead, tbody, tfoot, td, th), thead tr')) || this.refuses([element])) return;
      editor.nextLabel = ui('editor.layerMoved');
      editorCanvas.change(() => element.parentElement.insertBefore(element, before));
      editor.nextLabel = null;
    },
    /** Alt+arrow: the element swaps places with the one above or below it in its box; its new row keeps the keyboard. */
    stepRow(element, direction) {
      if (!element) return;
      const rows = this.listedLayers().filter(node => node.parentElement === element.parentElement);   // (never past notes or code, which have no row)
      const at = rows.indexOf(element), other = at < 0 ? null : rows[at + direction];   // (an element with no row stays)
      if (!other) return;
      this.moveRow(element, direction < 0 ? other : other.nextElementSibling);
      this.focusRow(element);
    },
    /** An outline on the slide around the element whose row the pointer is over. */
    showHover(element) {
      const overlay = editorCanvas.stageElement && editorCanvas.stageElement.querySelector('.editor-overlay');
      if (!overlay) return;
      let box = overlay.querySelector('.editor-hover-box');
      if (!element || !editorCanvas.scene || !editorCanvas.scene.contains(element)) { if (box) box.hidden = true; return; }
      if (!box) { box = document.createElement('div'); box.className = 'editor-hover-box'; overlay.appendChild(box); }
      const rect = editorCanvas.boxInStage(element);
      box.hidden = false;
      Object.assign(box.style, { left: rect.left + 'px', top: rect.top + 'px', width: rect.width + 'px', height: rect.height + 'px' });
    },

    /* ---- Names (only for the editor) ---- */
    /** Turns a Layers row's label into a name field: Enter or a click elsewhere keeps the name, Esc does not. */
    startRename(label) {
      const element = this.elementOf(label);
      if (!element) return;
      const field = document.createElement('input');
      field.className = 'layer-rename';
      field.value = element.getAttribute('data-editor-name') || '';
      field.maxLength = 60;
      field.placeholder = editorTools.textOf(element).slice(0, 40) || editorTools.labelOf(element);
      field.setAttribute('aria-label', ui('editor.elementName'));
      label.replaceWith(field);
      field.focus();
      let done = false;
      const finish = keep => {
        if (done) return;
        done = true;
        if (keep) this.setName(element, field.value); else editor.renderPanel();
        this.focusRow(element);
      };
      field.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === 'Escape') {   // its own Enter and Esc (Esc must not reach the editor: that would keep the name)
          event.preventDefault();
          event.stopPropagation();
          finish(event.key === 'Enter');
        } else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') finish(true);   // the name first, then the editor saves (the key goes on)
      });
      field.addEventListener('blur', () => {
        // a click elsewhere: keep the name without redrawing the panel now (a redraw would swallow that click)
        if (done) return;
        done = true;
        const value = this.cleanName(field.value);
        if (value !== (element.getAttribute('data-editor-name') || '') && editorCanvas.scene && editorCanvas.scene.contains(element)) {
          editorCanvas.finishTyping();
          editor.nextLabel = ui('editor.historyRename', { name: editorTools.labelOf(element) });
          editor.record();
          editor.nextLabel = null;
          this.applyName(element, value);
          editorCanvas.writeBack();
          editor.renderSlideList();
        }
        const refresh = () => { if (field.isConnected) editor.renderPanel(); };   // only if nothing redrew it meanwhile
        document.addEventListener('pointerup', () => setTimeout(refresh, 0), { once: true, capture: true });
        setTimeout(refresh, 600);   // left with the keyboard (Tab): no pointerup comes
      });
    },
    /** The row's name button gets the keyboard back after a redraw. */
    focusRow(element) {
      editor.flushRedraw();   // (the row as it is now: a move just asked for a redraw)
      const label = editor.element.querySelector('.editor-panel-body .layer-label[data-path="' + editorCanvas.pathOf(element).join('/') + '"]');
      if (label) label.focus();
    },
    /** Gives `element` the name `name` as one undo step ('' removes the name). */
    setName(element, name) {
      const value = this.cleanName(name);
      if (value === element.getAttribute('data-editor-name') || (!value && !element.hasAttribute('data-editor-name'))) { editor.renderPanel(); return; }
      editor.nextLabel = ui('editor.historyRename', { name: editorTools.labelOf(element) });
      editorCanvas.change(() => this.applyName(element, value));
      editor.nextLabel = null;
    },
    /** An element's name as kept: one line, at most 60 characters. */
    cleanName(name) { return String(name || '').replace(/\s+/g, ' ').trim().slice(0, 60).replace(/[\uD800-\uDBFF]$/, '').trim(); },   // never half an emoji
    /** Writes the cleaned name on `element`, inside a change (the Element tab's field, or setName). */
    applyName(element, name) {
      const value = this.cleanName(name);
      if (value) element.setAttribute('data-editor-name', value); else element.removeAttribute('data-editor-name');
    },
    /** The Element tab's Name field for `element`. */
    nameFieldHtml(element) {
      return editor.field('editor.elementName', '<input data-element-field="editorName" maxlength="60" value="' + escapeHtml(element.getAttribute('data-editor-name') || '') + '" placeholder="' + escapeHtml(editorTools.textOf(element).slice(0, 40)) + '">', ui('editor.elementNameNote'));
    },

    /* ======== STYLE ======== */

    /* ---- Copy style ---- */
