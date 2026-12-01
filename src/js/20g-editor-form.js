//@ Section 20g: editorForm, the form view of a slide. Closes the EDITOR-ONLY block.
//@ uses: editor, editorCanvas, escapeHtml, scenes, editorTables, editorTouch, editorEffects, stage (from 17-editor-core, 18-editor-canvas, 03-helpers, 02-state, 19c-tables-blocks, 20f-editor-touch)
//@ where: editor-only
  /* ===========================================================================
     20g. FORM VIEW (editorForm; css/13 "Form view")
     The chosen slide as a simple form, for a phone (the view the editor opens in there) and handy on a desktop (View ›
     Form view, or ☰ Form view in the status bar): a small live picture of the slide at the top, then one field per text
     in reading order: the texts the canvas lets you type in (editorCanvas.makeTextsEditable), numbers that count up and
     words kept in an attribute (as the Texts drawer finds them), the points of a list (move, add, remove), the cells of
     a table as a grid, an effect's settings (editorEffects) and the speaker notes. Example texts show as the field's hint.
       How a change goes in   a field writes into the canvas copy of the slide, which goes the canvas's own way into the
                              file (editorCanvas.noteTyping: one undo step per field, written back after a short pause);
                              adding, moving or removing a point is one undo step (editorCanvas.change). The form keeps
                              no state of its own: it is drawn from the canvas copy after every change, so Slide view,
                              undo and the saved file always show the same.
       Moving around          ‹ › or a sideways swipe: the slide before or after; the slide list drawer works as ever;
                              a tap on the picture: Slide view. On a phone the field being typed in stays above the
                              keyboard (the editor shrinks to the room above it, js 20f onViewport).
     =========================================================================== */
  const editorForm = {
    on: false,          // the form shows instead of the slide
    chosen: false,      // a view was picked in this page (the phone's default is only for the first opening)
    element: null,
    signature: '',      // the slide and the fields the form shows now: it is drawn anew only when this changes
    focusKey: null,     // the field that gets the keyboard after the next drawing (a new point)
    thumbTimer: null,
    swipe: null,        // a finger on the form: { x, y, time } (a sideways swipe changes the slide)
    labelNumber: 0,

    /** Once, when the editor is built: the form's box and what it listens to. */
    setUp() {
      const element = this.element = document.createElement('section');
      element.className = 'editor-form';
      element.hidden = true;
      element.setAttribute('aria-label', ui('editor.formView'));
      editor.element.querySelector('.editor-canvas').after(element);
      try { const probe = document.createElement('div'); probe.contentEditable = 'plaintext-only'; this.plainEditing = probe.contentEditable === 'plaintext-only'; } catch (error) { this.plainEditing = false; }
      editor.element.addEventListener('click', event => {
        const button = event.target.closest('[data-form]');
        if (button && editor.element.contains(button) && !button.disabled) this.onButton(button);
      });
      element.addEventListener('input', event => this.onInput(event.target));
      element.addEventListener('change', event => { if (event.target.matches('[data-fx-setting]')) this.onEffectChange(event.target); });
      element.addEventListener('focusout', event => { if (event.target.matches('.editor-form-input')) this.onLeave(); });
      element.addEventListener('focusin', event => { if (event.target.matches('.editor-form-input, [data-fx-setting]')) setTimeout(() => this.keepInView(event.target), 320); });   // (after the keyboard came up)
      element.addEventListener('keydown', event => this.onKeyDown(event));
      element.addEventListener('scroll', () => this.updateMini(), { passive: true });
      element.addEventListener('paste', event => {   // only plain text comes in; its lines stay lines (a point of a list: one line)
        const input = event.target.closest && event.target.closest('.editor-form-input');
        if (!input || !input.isContentEditable) return;
        event.preventDefault();
        const lines = (event.clipboardData || window.clipboardData).getData('text/plain').split(/\r\n?|\n/).map(line => line.replace(/\s+/g, ' ').trim()).filter(Boolean);
        if (input.closest('.editor-form-row') || lines.length < 2) { document.execCommand('insertText', false, lines.join(' ')); return; }
        lines.forEach((line, index) => {
          if (index) this.insertLineBreak(input);
          document.execCommand('insertText', false, line);
        });
      });
      element.addEventListener('drop', event => { if (event.target.closest && event.target.closest('.editor-form-input')) event.preventDefault(); });
      element.addEventListener('touchstart', event => {
        const field = event.target.closest && event.target.closest('.editor-form-input');
        const inField = (field && field === document.activeElement) || (event.target.closest && event.target.closest('input, textarea, select, .editor-form-table'));   // (a finger in the text being typed: the caret)
        const touch = event.touches[0];
        this.swipe = event.touches.length === 1 && !inField ? { x: touch.clientX, y: touch.clientY, time: Date.now() } : null;
      }, { passive: true });
      element.addEventListener('touchend', event => {
        const start = this.swipe, touch = event.changedTouches[0];
        this.swipe = null;
        if (!start || !touch) return;
        const dx = touch.clientX - start.x, dy = touch.clientY - start.y;
        if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 2 && Date.now() - start.time < 800) this.go(dx < 0 ? 1 : -1);
      });
      element.addEventListener('touchcancel', () => { this.swipe = null; });
      const keepLater = () => { if (this.on) requestAnimationFrame(() => requestAnimationFrame(() => this.keepInView(document.activeElement))); };
      if (window.visualViewport) window.visualViewport.addEventListener('resize', keepLater);   // the on-screen keyboard came or went
      window.addEventListener('resize', keepLater);
      this.drawSwitch();
    },
    /** The editor opens: on a phone in the form view, unless a view was picked in this page already. */
    onOpen() {
      if (!this.chosen) {
        const finger = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
        const phone = finger && (window.innerWidth < 600 || window.innerHeight < 500);
        if (phone !== this.on) this.setView(phone, false);
      }
      this.drawSwitch();
    },
    toggle() { this.setView(!this.on); },
    /** Form view (true) or Slide view (false); `chosen` false: the editor's default, not a pick. */
    setView(form, chosen = true) {
      if (chosen) this.chosen = true;
      if (!editor.element || form === this.on) { this.drawSwitch(); return; }
      const active = document.activeElement;
      if (active && this.element.contains(active)) active.blur();   // (its words go in first)
      editorCanvas.finishTyping();
      this.on = form;
      this.element.hidden = !form;
      editor.element.classList.toggle('is-form-view', form);
      this.signature = '';
      if (form) {
        if (editorTouch.compact) editorTouch.closeDrawers();
        this.render();
        this.element.scrollTop = 0;
      } else {
        requestAnimationFrame(() => { if (editor.isOpen()) editorCanvas.fit(); });
      }
      this.drawSwitch();
    },
    /** The switch in the status bar says what it switches to. */
    drawSwitch() {
      const button = editor.element && editor.element.querySelector('.editor-form-switch');
      if (!button) return;
      const label = ui(this.on ? 'editor.formToSlide' : 'editor.formToForm');
      button.innerHTML = '<span class="is-long">' + escapeHtml(label) + '</span><span class="is-short">' + escapeHtml(label.replace(/\s+\S+$/, '')) + '</span>';   // (a phone: "☰ Form")
      button.setAttribute('aria-pressed', String(this.on));
    },
    /** The slide before (-1) or after (1). */
    go(step) {
      const scenes = editor.modelScenes(), next = scenes[editor.selectedIndex() + step];
      if (!next) return;
      const active = document.activeElement;
      if (active && this.element.contains(active)) active.blur();
      editor.select(next);
    },

    /* ---- What the form shows ---- */
    /** A path of child numbers from the canvas slide to `element`, as text ("0/2/1"). */
    pathText(element) { return editorCanvas.pathOf(element).join('/'); },
    /** The element of the canvas slide at a path text, or null. */
    atPath(text) { return text ? editorCanvas.elementAtPath(String(text).split('/').map(Number)) : null; },
    /** The texts of the canvas slide in reading order, grouped: lone fields, items (a card, a column: repeated boxes
        with more than one text), lists (one row per point), tables (a grid of cells), effects with settings. */
    plan(scene) {
      const parts = [];
      scene.querySelectorAll('*').forEach(element => {
        if (element.closest('.slide-footer, .speaker-notes, [data-editor-drawing], [data-fx-runtime], svg, [hidden], script, style')) return;
        if (element.getAttribute('contenteditable') === 'true' && !(element.parentElement && element.parentElement.closest('[contenteditable="true"]'))) parts.push({ kind: 't', element });
        else if (element.matches('.count-up') && !element.closest('[data-no-edit]')) parts.push({ kind: 'n', element });
        else if (element.hasAttribute('data-edit-attr') && !element.closest('[data-no-edit]')) parts.push({ kind: 'a', element });
      });
      parts.forEach(part => { part.key = part.kind + ':' + this.pathText(part.element); });
      const groups = [], byNode = new Map();
      const groupOf = (node, make) => {
        if (!byNode.has(node)) { const group = make(); byNode.set(node, group); groups.push(group); }
        return byNode.get(node);
      };
      const partCount = node => parts.filter(part => node.contains(part.element)).length;
      parts.forEach(part => {
        const element = part.element;
        const cell = element.closest('table td, table th');
        if (cell && scene.contains(cell)) {
          const table = cell.closest('table');
          groupOf(table, () => ({ type: 'table', node: table, parts: [] })).parts.push(part);
          return;
        }
        const item = element.closest('li');
        if (item && scene.contains(item) && item.parentElement.matches('ul, ol')) {
          const group = groupOf(item.parentElement, () => ({ type: 'list', node: item.parentElement, rows: new Map() }));
          if (!group.rows.has(item)) group.rows.set(item, []);
          group.rows.get(item).push(part);
          return;
        }
        // a repeated box (a card, a column, a number with its words): its parent has another child like it
        let box = null;
        for (let node = element.parentElement; node && node !== scene && !box; node = node.parentElement) {
          const twin = Array.from(node.parentElement.children).some(other => other !== node && other.tagName === node.tagName && (other.classList[0] || '') === (node.classList[0] || ''));
          if (twin && !node.matches('.content') && partCount(node) > 1) box = node;
        }
        if (box) { groupOf(box, () => ({ type: 'item', node: box, parts: [] })).parts.push(part); return; }
        groups.push({ type: 'field', part });
      });
      const hosts = [];
      effects.filter(effect => effect.settings && effect.settings.length).forEach(effect => {
        [scene].concat(Array.from(scene.querySelectorAll(effect.selector))).forEach(host => { if (host.matches(effect.selector) && !hosts.includes(host)) hosts.push(host); });
      });
      hosts.sort((one, other) => (one.compareDocumentPosition(other) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
      const locked = editorCanvas.locked();
      hosts.forEach(host => {
        const html = runSafely('form view: effect settings', () => editorEffects.sectionHtml(host, locked ? ' disabled' : '', true), '');
        if (html) groups.push({ type: 'effect', node: host, html, key: 'F:' + this.pathText(host) });
      });
      // what the form shows: drawn anew when any of this changes (a point added, an effect's value, another slide)
      const keys = groups.map(group => group.type === 'field' ? group.part.key
        : group.type === 'list' ? 'L:' + this.pathText(group.node) + '(' + Array.from(group.rows.entries()).map(([item, row]) => this.pathText(item) + '=' + row.map(part => part.key).join('+')).join(';') + ')'
          : group.type === 'effect' ? group.key + '=' + group.html
            : group.type.charAt(0) + ':' + this.pathText(group.node) + '(' + group.parts.map(part => part.key).join('+') + ')');
      keys.push('~' + parts.filter(part => editorTables.writtenBy(part.element)).map(part => part.key).join('+'));   // (which fields a table writes: read-only; drawn anew when a link goes)
      return { groups, keys };
    },
    /** What a text is called in the form ("Title", "Eyebrow", "Point 2"). */
    labelOf(part, inItem, first) {
      const element = part.element.matches('[data-editor-wrap]') ? part.element.parentElement : part.element;
      if (part.kind === 'n') return ui('editor.partNumber');
      if (part.kind === 'a' && element.getAttribute('data-edit-attr') === 'data-minutes') return ui('editor.breakMinutes');
      if (element.closest('.eyebrow')) return ui('editor.formEyebrow');
      if (element.closest('cite, .quote-source, .source, .source-note')) return ui('editor.formSource');
      if (element.closest('blockquote, .quote')) return ui('editor.formQuote');
      if (element.closest('.subtitle, .lead, .tagline')) return ui('editor.formSubtitle');
      if (element.closest('figcaption')) return ui('editor.formCaption');
      if (element.matches('time')) return ui('editor.formWhen');
      if (element.matches('h1') || (element.matches('h2') && !inItem)) return ui('editor.partTitle');
      if (inItem) {
        if (element.matches('small')) return ui('editor.formSmall');
        if (element.matches('[class*="label"]')) return ui('editor.formLabel');
        if (element.matches('b, strong, h2, h3, h4, h5, h6') || first) return ui('editor.formCardTitle');
        return ui('editor.formLine');
      }
      if (element.matches('h3, h4, h5, h6')) return ui('editor.partHeading');
      return editorCanvas.partNameOf(element);
    },
    /** The name of an item box ("Card", "Number", else "Item"). */
    itemName(node) {
      if (node.matches('blockquote, .quote')) return ui('editor.formQuote');
      const name = editorCanvas.partNameOf(node);
      return name === ui('editor.partBox') || name === ui('editor.partText') ? ui('editor.formItem') : name;
    },
    /** One field: a text (typed in place, its bold or accent words kept), a number, or an attribute's words. */
    fieldHtml(part, label, options) {
      const shown = !(options && options.hideLabel);
      const id = 'form-label-' + (++this.labelNumber);
      const head = shown ? '<span class="editor-form-label" id="' + id + '">' + escapeHtml(label) + '</span>' : '';
      const named = shown ? ' aria-labelledby="' + id + '"' : ' aria-label="' + escapeHtml(label) + '"';
      const key = ' data-form-key="' + escapeHtml(part.key) + '"';
      const fed = !!editorTables.writtenBy(part.element);   // (a table writes it: shown, not typed)
      if (part.kind === 'n') return '<div class="editor-form-field">' + head + '<input class="editor-form-input is-number' + (fed ? ' is-linked' : '') + '" type="text" inputmode="decimal" autocomplete="off" enterkeyhint="next"' + (fed ? ' readonly aria-readonly="true"' : '') + named + key + '></div>';
      if (part.kind === 'a') return '<div class="editor-form-field">' + head + '<input class="editor-form-input" type="text" autocomplete="off" enterkeyhint="next"' + named + key + '></div>';
      return '<div class="editor-form-field">' + head + '<div class="editor-form-input' + (options && options.extraClass ? ' ' + options.extraClass : '') + (fed ? ' is-linked' : '') + '" contenteditable="' + (fed ? 'false' : this.plainEditing ? 'plaintext-only' : 'true') + '"' + (fed ? ' aria-readonly="true"' : '') + ' role="textbox" spellcheck="true" enterkeyhint="' + (options && options.enter || 'next') + '"' + named + key + '></div></div>';
    },
    /** The whole form: the head (picture, ‹ ›, where), the fields, the speaker notes. */
    formHtml(plan) {
      const scenes = editor.modelScenes(), index = scenes.indexOf(editor.selected);
      const locked = editorCanvas.locked();
      const off = locked ? ' disabled' : '';
      const where = escapeHtml(ui('editor.formWhere', { number: index + 1, count: scenes.length }));
      const slideTitle = escapeHtml(editor.selected ? editor.selected.getAttribute('data-title') || editor.selected.getAttribute('data-name') || '' : '');
      let html = '<div class="editor-form-layout"><div class="editor-form-mini"><div class="editor-form-mini-bar">' +
        '<button class="editor-form-step" data-form="prev" data-ui-title="editor.formPrev" data-ui-aria-label="editor.formPrev"' + (index > 0 ? '' : ' disabled') + '>‹</button>' +
        '<button class="editor-form-peek" data-form="peek" data-ui-title="editor.formPeek"><span class="editor-form-peek-text"><b>' + where + '</b> · ' + slideTitle + '</span><span aria-hidden="true">▾</span></button>' +
        '<button class="editor-form-step" data-form="next" data-ui-title="editor.formNext" data-ui-aria-label="editor.formNext"' + (index < scenes.length - 1 ? '' : ' disabled') + '>›</button>' +
        '</div></div><header class="editor-form-head">' +
        '<button class="editor-form-step" data-form="prev" data-ui-title="editor.formPrev" data-ui-aria-label="editor.formPrev"' + (index > 0 ? '' : ' disabled') + '>‹</button>' +
        '<div class="editor-form-thumb editor-thumb still-slide" role="button" tabindex="0" data-form="slide-view" data-ui-title="editor.formThumbTooltip" data-ui-aria-label="editor.formThumbTooltip"><div class="editor-thumb-stage"></div></div>' +
        '<button class="editor-form-step" data-form="next" data-ui-title="editor.formNext" data-ui-aria-label="editor.formNext"' + (index < scenes.length - 1 ? '' : ' disabled') + '>›</button>' +
        '<p class="editor-form-where"><span><b>' + escapeHtml(ui('editor.formWhere', { number: index + 1, count: scenes.length })) + '</b> · ' + escapeHtml(editor.selected ? editor.selected.getAttribute('data-title') || editor.selected.getAttribute('data-name') || '' : '') + '</span>' +
        '<button class="editor-form-to-slide" data-form="slide-view" data-ui="editor.formToSlide"></button></p>' +
        '</header><div class="editor-form-body">';
      if (locked) html += '<p class="editor-note">' + escapeHtml(ui('editor.formLocked')) + '</p>';
      const itemCounts = {}, announced = new Set();
      // "from table X" with Unlink, once above the first group that holds numbers a table writes
      const linkNote = parts => parts.reduce((text, part) => {
        const host = editorTables.writtenBy(part.element);
        if (!host || announced.has(host)) return text;
        announced.add(host);
        return text + '<p class="editor-note editor-form-linked">' + escapeHtml(ui('data.linkedField', { name: host.getAttribute('data-from-table') })) + ' <button type="button" data-form="unlink-table" data-form-host="' + escapeHtml(this.pathText(host)) + '"' + off + ' data-ui="data.unlink"></button></p>';
      }, '');
      plan.groups.forEach(group => {
        html += group.type === 'field' ? linkNote([group.part]) : group.type === 'effect' ? '' : linkNote(group.type === 'list' ? Array.from(group.rows.values()).flat() : group.parts);
        if (group.type === 'field') { html += this.fieldHtml(group.part, this.labelOf(group.part, false, false)); return; }
        if (group.type === 'item') {
          const name = this.itemName(group.node);
          itemCounts[name] = (itemCounts[name] || 0) + 1;
          const firstText = group.parts.find(part => part.kind === 't');
          html += '<section class="editor-form-group"><h4>' + escapeHtml(name + ' ' + itemCounts[name]) + '</h4>' +
            group.parts.map(part => this.fieldHtml(part, this.labelOf(part, true, part === firstText))).join('') + '</section>';
          return;
        }
        if (group.type === 'list') {
          const rows = Array.from(group.rows.entries());
          html += '<section class="editor-form-group is-list" data-form-list="' + escapeHtml(this.pathText(group.node)) + '"><h4 data-ui="editor.formPoints"></h4>';
          rows.forEach(([item, row], rowIndex) => {
            const name = ui('editor.formPoint', { number: rowIndex + 1 });
            const single = row.length === 1 && row[0].kind === 't';
            const firstText = row.find(part => part.kind === 't');
            html += '<div class="editor-form-row" data-form-row="' + escapeHtml(this.pathText(item)) + '"><span class="editor-form-row-number" aria-hidden="true">' + (rowIndex + 1) + '</span><div class="editor-form-row-fields">' +
              row.map(part => this.fieldHtml(part, single ? name : this.labelOf(part, true, part === firstText), single ? { hideLabel: true, enter: 'enter' } : null)).join('') + '</div>' +
              '<div class="editor-form-row-tools">' +
              '<button data-form="up" data-ui-title="editor.formMoveUp" data-ui-aria-label="editor.formMoveUp"' + (rowIndex === 0 ? ' disabled' : off) + '>↑</button>' +
              '<button data-form="down" data-ui-title="editor.formMoveDown" data-ui-aria-label="editor.formMoveDown"' + (rowIndex === rows.length - 1 ? ' disabled' : off) + '>↓</button>' +
              '<button data-form="remove" data-ui-title="editor.formRemovePoint" data-ui-aria-label="editor.formRemovePoint"' + off + '>×</button></div></div>';
          });
          html += '<button class="editor-form-add" data-form="add"' + off + ' data-ui="editor.formAddPoint"></button></section>';
          return;
        }
        if (group.type === 'table') {
          const rows = Array.from(group.node.rows);
          const columns = Math.max(1, ...rows.map(row => row.cells.length));
          html += '<section class="editor-form-group"><h4 data-ui="editor.partTable"></h4><div class="editor-form-table" style="--columns:' + columns + '">';
          rows.forEach((row, rowIndex) => {
            for (let column = 0; column < columns; column++) {
              const cell = row.cells[column];
              const part = cell && group.parts.find(candidate => cell.contains(candidate.element));
              html += part ? this.fieldHtml(part, ui('editor.formCell', { row: rowIndex + 1, column: column + 1 }), { hideLabel: true, extraClass: cell.tagName === 'TH' ? 'is-cell is-head' : 'is-cell' }) : '<span class="editor-form-cell-empty"></span>';
            }
          });
          html += '</div>';
          // a text of the table outside its cells (its caption): below the grid
          group.parts.filter(part => !rows.some(row => Array.from(row.cells).some(cell => cell.contains(part.element)))).forEach(part => { html += this.fieldHtml(part, this.labelOf(part, false, false)); });
          html += '</section>';
          return;
        }
        if (group.type === 'effect') html += '<section class="editor-form-group is-effect" data-form-fx="' + escapeHtml(this.pathText(group.node)) + '">' + group.html + '</section>';
      });
      if (!plan.groups.length) html += '<p class="editor-note">' + escapeHtml(ui('editor.formNoTexts')) + '</p>';
      html += '<div class="editor-form-field"><span class="editor-form-label" id="form-label-notes" data-ui="editor.slideNotes"></span>' +
        '<textarea class="editor-form-input is-notes" rows="5" aria-labelledby="form-label-notes" data-form-key="notes"></textarea></div>';
      return html + '</div></div>';
    },
    /** Draws the form for the slide on the canvas: anew when its fields changed, else only their values. The field that
        had the keyboard keeps it (with its caret), and so does the scroll position on the same slide. */
    render() {
      if (!this.on || !this.element || !editor.element) return;
      const scene = editorCanvas.scene;
      const plan = scene ? this.plan(scene) : { groups: [], keys: [] };
      const name = editor.selected ? editor.selected.getAttribute('data-name') : '';
      const scenes = editor.modelScenes();
      const signature = name + '|' + scenes.indexOf(editor.selected) + '/' + scenes.length + '|' + (editor.selected ? editor.selected.getAttribute('data-title') : '') + '|' + editorCanvas.locked() + '|' + plan.keys.join(',');
      if (signature === this.signature && this.element.querySelector('.editor-form-body')) { this.refreshValues(); this.thumbLater(0); return; }
      const sameSlide = this.signature.split('|')[0] === name && !!name;
      const active = document.activeElement;
      const key = this.focusKey || (active && this.element.contains(active) && active.dataset.formKey) || null;
      const caret = !this.focusKey && key ? this.caretOf(active) : null;
      const scrollTop = sameSlide ? this.element.scrollTop : 0;
      this.signature = signature;
      this.labelNumber = 0;
      this.element.innerHTML = this.formHtml(plan);
      applyInterfaceTexts(this.element);
      this.element.querySelectorAll('[data-form-fx] [data-fx-setting]').forEach(input => {   // (found again after a drawing)
        input.dataset.formKey = 'F:' + input.closest('[data-form-fx]').dataset.formFx + ':' + input.dataset.fxSetting;
      });
      this.refreshValues(true);
      this.drawThumb();
      this.element.scrollTop = scrollTop;
      this.updateMini();
      const again = key && this.element.querySelector('[data-form-key="' + CSS.escape(key) + '"]');
      if (again) {
        again.focus({ preventScroll: true });
        this.setCaret(again, this.focusKey ? null : caret);
        this.keepInView(again);
      }
      this.focusKey = null;
    },
    /** Each field shows what the canvas slide holds now (not the one being typed in). `all`: also that one. */
    refreshValues(all) {
      const active = document.activeElement;
      this.element.querySelectorAll('[data-form-key]').forEach(input => {
        const key = input.dataset.formKey;
        if (key.startsWith('F:')) return;   // (an effect's fields: drawn anew with the form when a value changes)
        if (!all && input === active && editorCanvas.typingRecorded) return;
        if (key === 'notes') {
          const text = editorCanvas.scene ? editor.notesToText(editorCanvas.scene) : '';
          if (input.value.split('\n').map(line => line.trim()).filter(Boolean).join('\n') !== text) input.value = text;
          return;
        }
        const target = this.atPath(key.slice(2));
        if (!target) return;
        if (key[0] === 'n') { const value = target.getAttribute('data-to') || '0'; if (input.value !== value) input.value = value; input.removeAttribute('aria-invalid'); return; }
        if (key[0] === 'a') { const value = target.getAttribute(target.getAttribute('data-edit-attr')) || ''; if (input.value !== value) input.value = value; return; }
        const words = target.textContent.replace(/\s+/g, ' ').trim();
        const sample = !!words && editorTools.isSampleElement(target);
        input.setAttribute('data-placeholder', sample ? words : ui('editor.typeHere'));
        input.sampleHtml = sample ? target.innerHTML : null;   // (a field emptied again: the example text comes back)
        const html = words && !sample ? this.shownHtml(target) : '';
        if (this.fieldHtmlOf(input) !== html) input.innerHTML = this.ownMarked(html);
      });
    },
    /** The words of a canvas text for its field: its own markup (bold, accent words), without the canvas's marks. */
    shownHtml(target) {
      const copy = target.cloneNode(true);
      copy.querySelectorAll('[contenteditable="true"], [spellcheck]').forEach(element => { element.removeAttribute('contenteditable'); element.removeAttribute('spellcheck'); });
      copy.querySelectorAll('.is-editor-selected').forEach(element => element.classList.remove('is-editor-selected'));
      return copy.innerHTML;
    },
    /** The same markup with each element marked as the text's own (data-form-own): what the browser adds while you
        type (a font tag, a span with the style of deleted words) has no mark, and fieldHtmlOf leaves it out. */
    ownMarked(html) {
      const template = document.createElement('template');
      template.innerHTML = html;
      template.content.querySelectorAll('*').forEach(element => element.setAttribute('data-form-own', ''));
      return template.innerHTML;
    },
    /** What a text field holds, tidied: only the text's own markup (and line breaks), no line break at the very end. */
    fieldHtmlOf(input) {
      const copy = input.cloneNode(true);
      Array.from(copy.querySelectorAll('*')).reverse().forEach(element => {   // (inner ones first)
        if (element.tagName === 'DIV' || element.tagName === 'P') element.replaceWith(document.createElement('br'), ...element.childNodes);
        else if (element.tagName !== 'BR' && !element.hasAttribute('data-form-own')) element.replaceWith(...element.childNodes);
      });
      copy.querySelectorAll('[data-form-own]').forEach(element => element.removeAttribute('data-form-own'));
      while (copy.lastChild && ((copy.lastChild.nodeType === Node.ELEMENT_NODE && copy.lastChild.tagName === 'BR') || (copy.lastChild.nodeType === Node.TEXT_NODE && !copy.lastChild.nodeValue))) copy.lastChild.remove();
      while (copy.firstChild && copy.firstChild.nodeType === Node.ELEMENT_NODE && copy.firstChild.tagName === 'BR') copy.firstChild.remove();
      return copy.textContent.trim() ? copy.innerHTML : '';
    },
    /** The small picture of the slide: a still copy of the canvas slide as it is now (soon: `ms` later). */
    thumbLater(ms = 150) {
      clearTimeout(this.thumbTimer);
      this.thumbTimer = setTimeout(() => this.drawThumb(), ms);
    },
    drawThumb() {
      clearTimeout(this.thumbTimer);
      const box = this.element && this.element.querySelector('.editor-form-thumb');
      if (!box || !editorCanvas.scene) return;
      const copy = editorCanvas.scene.cloneNode(true);
      copy.querySelectorAll('[contenteditable]').forEach(element => element.removeAttribute('contenteditable'));
      copy.querySelectorAll('[data-editor-empty]').forEach(element => element.removeAttribute('data-editor-empty'));
      copy.querySelectorAll('.is-editor-selected').forEach(element => element.classList.remove('is-editor-selected'));
      copy.querySelectorAll('[id]').forEach(element => element.removeAttribute('id'));
      copy.querySelectorAll('video').forEach(video => { video.removeAttribute('autoplay'); video.muted = true; });
      copy.inert = true;
      box.querySelector('.editor-thumb-stage').replaceChildren(copy);
      scaleThumbnails(this.element.querySelector('.editor-form-head'));
    },

    /* ---- Typing in the form ---- */
    /** A field changed: its value goes into the canvas slide (the canvas's typing path takes it to the file). */
    onInput(input) {
      const key = input.dataset && input.dataset.formKey;
      if (!key || key.startsWith('F:') || !editorCanvas.scene) return;
      if (key === 'notes') {
        editor.textToNotes(editorCanvas.scene, input.value);
        editorCanvas.noteTyping(editorCanvas.scene.querySelector(':scope > .speaker-notes'));
        return;
      }
      const target = this.atPath(key.slice(2));
      if (!target) return;
      if (key[0] === 'n') {
        const value = parseCountUpValue(input.value);
        input.setAttribute('aria-invalid', String(value === null));
        input.title = value === null ? ui('editor.formBadNumber') : '';
        if (value === null) return;
        writeTextItem({ kind: 'number', element: target }, value);
      } else if (key[0] === 'a') {
        writeTextItem({ kind: 'attribute', attribute: target.getAttribute('data-edit-attr'), element: target }, input.value.trim());
      } else {
        const html = this.fieldHtmlOf(input);
        target.innerHTML = html || input.sampleHtml || '';   // (emptied: an example text comes back, a real text is gone)
        target.classList.remove('is-sample-text');
        target.removeAttribute('data-editor-sample');
        if (!html && input.innerHTML) input.innerHTML = '';   // (only a line break left: the hint shows again)
      }
      editorCanvas.noteTyping(target);
      if (key[0] === 't' && !this.fieldHtmlOf(input) && input.sampleHtml) target.setAttribute('data-sample', '');   // (the example came back: an example again)
      this.thumbLater();
    },
    /** A field gave up the keyboard: its typing is one undo step, written into the file now. */
    onLeave() {
      editorCanvas.finishTyping();
      // the panel and the form show the slide as it is now (a number that was no number: the slide's again; the panel's
      // speaker notes); after the keyboard moved on, so the field it went to keeps it when the form is drawn anew
      setTimeout(() => { if (this.on && editor.isOpen()) editor.renderPanel(); }, 0);
      this.thumbLater(0);
    },
    /** Enter: the next field (in a point of a list: a new point after it); Shift+Enter: a new line in the text. */
    onKeyDown(event) {
      const input = event.target;
      if (input.matches('.editor-form-thumb') && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); this.setView(false); return; }
      if (!input.matches('.editor-form-input') || event.isComposing || event.keyCode === 229) return;   // (typing with an input method: left alone)
      if (input.isContentEditable && (event.ctrlKey || event.metaKey) && ['b', 'i', 'u'].includes(event.key.toLowerCase())) { event.preventDefault(); return; }   // (bold and the like: Slide view)
      if (event.key !== 'Enter' || input.matches('textarea')) return;
      event.preventDefault();
      if (event.shiftKey && input.isContentEditable) { this.insertLineBreak(input); return; }
      const row = input.closest('.editor-form-row');
      if (row && input.isContentEditable && row.querySelectorAll('.editor-form-input').length === 1 && !editorCanvas.locked()) {
        this.addPoint(row.closest('[data-form-list]').dataset.formList, row.dataset.formRow);
        return;
      }
      const fields = Array.from(this.element.querySelectorAll('.editor-form-input, [data-fx-setting]')).filter(field => !field.disabled);
      const next = fields[fields.indexOf(input) + 1];
      if (next) next.focus(); else input.blur();
    },
    /** A line break at the caret (a second one at the very end, so the new line shows). */
    insertLineBreak(input) {
      const selection = window.getSelection();
      if (!selection.rangeCount || !input.contains(selection.anchorNode)) return;
      const range = selection.getRangeAt(0);
      range.deleteContents();
      const lineBreak = document.createElement('br');
      range.insertNode(lineBreak);
      let after = lineBreak.nextSibling;
      while (after && after.nodeType === Node.TEXT_NODE && !after.nodeValue) after = after.nextSibling;
      if (!after) lineBreak.after(document.createElement('br'));
      range.setStartAfter(lineBreak);
      range.collapse(true);
      selection.removeAllRanges();
      selection.addRange(range);
      this.onInput(input);
    },
    /** An effect's field changed: written by its setting once the keyboard has moved on (the form is then drawn anew). */
    onEffectChange(input) {
      const hostPath = input.closest('[data-form-fx]') && input.closest('[data-form-fx]').dataset.formFx;
      const label = input.closest('.editor-field');
      setTimeout(() => {
        const host = this.on && this.atPath(hostPath);
        if (!host) return;
        editor.nextLabel = label ? historyLabel((label.querySelector('span') || label).textContent) : null;
        try { editorEffects.apply(input, host); } finally { editor.nextLabel = null; }
      }, 0);
    },

    /* ---- The points of a list ---- */
    /** A button of the form. */
    onButton(button) {
      const what = button.dataset.form;
      if (what === 'toggle') this.toggle();
      else if (what === 'slide-view') this.setView(false);
      else if (what === 'peek') this.showPicture();
      else if (what === 'prev' || what === 'next') this.go(what === 'next' ? 1 : -1);
      else if (what === 'unlink-table') {   // the element that follows a table: its link goes, its numbers stay
        const path = button.dataset.formHost || (button.closest('[data-form-fx]') || { dataset: {} }).dataset.formFx;
        const target = path ? this.atPath(path) : null;
        editorTables.unlinkHost(target && target.closest ? target.closest('[data-from-table]') : null);
      }
      else if (what === 'add') this.addPoint(button.closest('[data-form-list]').dataset.formList, null);
      else if (what === 'up' || what === 'down' || what === 'remove') this.changePoint(what, button.closest('[data-form-list]').dataset.formList, button.closest('.editor-form-row').dataset.formRow);
    },
    /** After Insert: the keyboard goes to the first field of the new element (its words selected), shown above the keyboard. */
    focusInserted(element) {
      if (!this.on || !element) return;
      this.render();
      const field = Array.from(this.element.querySelectorAll('[data-form-key]')).find(input => {
        const key = input.dataset.formKey;
        if (key === 'notes' || key.startsWith('F:')) return false;
        const target = this.atPath(key.slice(2));
        return !!target && (target === element || element.contains(target));
      });
      if (!field) return;
      field.focus({ preventScroll: true });
      if (field.isContentEditable) { const range = document.createRange(); range.selectNodeContents(field); const selection = window.getSelection(); selection.removeAllRanges(); selection.addRange(range); }
      else if (field.select) field.select();
      this.keepInView(field);
    },
    /** The slim bar's tap: back to the top, where the picture is (the keyboard goes to the picture). */
    showPicture() {
      const thumb = this.element.querySelector('.editor-form-thumb');
      this.element.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      if (thumb) thumb.focus({ preventScroll: true });
    },
    /** The slim bar shows once the head (picture, ‹ ›) has scrolled away. */
    updateMini() {
      const head = this.element && this.element.querySelector('.editor-form-head'), mini = head && this.element.querySelector('.editor-form-mini');
      const shown = !!mini && getComputedStyle(mini).display !== 'none' && this.element.scrollTop > head.offsetHeight - 48;
      this.element.classList.toggle('is-scrolled', shown);
    },
    /** The points of a list on the canvas. */
    pointsOf(list) { return Array.from(list.children).filter(child => child.matches('li')); },
    /** When each place in the list appears (its click step, its order): a point that moves takes the place's. */
    placesOf(list) { return this.pointsOf(list).map(item => ({ step: item.getAttribute('data-reveal-step'), order: item.style.getPropertyValue('--order') })); },
    givePlaces(list, places) {
      this.pointsOf(list).forEach((item, index) => {
        const place = places[index];
        if (!place) return;
        if (place.step === null) item.removeAttribute('data-reveal-step'); else item.setAttribute('data-reveal-step', place.step);
        if (place.order === '') item.style.removeProperty('--order'); else item.style.setProperty('--order', place.order);
        if (item.getAttribute('style') === '') item.removeAttribute('style');
      });
    },
    /** The blank text before a node (its line break and indent), or null. */
    gapBefore(node) {
      const gap = node.previousSibling;
      return gap && gap.nodeType === Node.TEXT_NODE && !gap.nodeValue.trim() ? gap : null;
    },
    /** One undo step named `label` that changes the canvas slide; the form is drawn anew. */
    pointChange(label, work) {
      if (editorCanvas.locked()) { showToast(ui('editor.formLocked')); return; }
      editor.nextLabel = label;
      try { editorCanvas.change(work, { rerender: true }); } finally { editor.nextLabel = null; }
    },
    /** + Add point (or Enter in a point): a copy of the point after it, its first text only "Point n" (an example text:
        the field shows it as its hint, typing replaces it); the places keep when they appear (the new last place one
        click or one step later); the keyboard goes to it. */
    addPoint(listPath, afterPath) {
      const list = this.atPath(listPath);
      if (!list) return;
      const points = this.pointsOf(list);
      const after = (afterPath && this.atPath(afterPath)) || points[points.length - 1];
      if (!after) return;
      this.pointChange(ui('editor.formHistoryAdd'), () => {
        const places = this.placesOf(list), last = places[places.length - 1];
        const copy = after.cloneNode(true);
        const gap = this.gapBefore(after);
        after.after(copy);
        if (gap) copy.before(document.createTextNode(gap.nodeValue));
        const words = ui('editor.newPoint', { number: points.indexOf(after) + 2 });
        const first = copy.matches('[contenteditable="true"]') ? copy : copy.querySelector('[contenteditable="true"]');
        if (first) first.textContent = words;   // (its small print or bold words go: a new point starts plain)
        const step = parseInt(last.step, 10), order = parseFloat(last.order);
        places.push({ step: Number.isFinite(step) ? String(step + 1) : null, order: Number.isFinite(order) ? String(order + 1) : '' });
        this.givePlaces(list, places);
        this.focusKey = first ? 't:' + this.pathText(first) : null;
      });
    },
    /** ↑ ↓ × of a point: moved one place (the places keep when they appear), or removed (never the last one). */
    changePoint(what, listPath, itemPath) {
      const list = this.atPath(listPath), item = this.atPath(itemPath);
      if (!list || !item) return;
      const points = this.pointsOf(list), index = points.indexOf(item);
      if (what === 'remove' && points.length < 2) { showToast(ui('editor.formLastPoint')); return; }
      const other = what === 'up' ? points[index - 1] : what === 'down' ? points[index + 1] : null;
      if (what !== 'remove' && !other) return;
      this.pointChange(ui(what === 'remove' ? 'editor.formHistoryRemove' : 'editor.formHistoryMove'), () => {
        const places = this.placesOf(list);
        if (what === 'remove') {
          const gap = this.gapBefore(item);
          if (gap) gap.remove();
          item.remove();
        } else {
          const [upper, lower] = what === 'up' ? [other, item] : [item, other];   // the lower one goes before the upper one
          const gap = this.gapBefore(lower);
          upper.before(lower);
          if (gap) lower.after(gap);
        }
        this.givePlaces(list, places);
      });
    },

    /* ---- Keyboard and caret ---- */
    /** Where the caret is in a field: [start, end] in characters (null: not in it). */
    caretOf(input) {
      if (!input) return null;
      if (input.matches('input, textarea')) { try { return [input.selectionStart, input.selectionEnd]; } catch (error) { return null; } }
      const selection = window.getSelection();
      if (!selection.rangeCount || !input.contains(selection.anchorNode)) return null;
      const range = selection.getRangeAt(0), before = document.createRange();
      before.selectNodeContents(input);
      before.setEnd(range.startContainer, range.startOffset);
      const start = before.toString().length;
      return [start, start + range.toString().length];
    },
    /** Puts the caret back ([start, end]; null: at the end). */
    setCaret(input, caret) {
      if (input.matches('input, textarea')) {
        const end = input.value.length;
        try { input.setSelectionRange(caret ? Math.min(caret[0], end) : end, caret ? Math.min(caret[1], end) : end); } catch (error) { /* (a field without a caret) */ }
        return;
      }
      if (!input.isContentEditable) return;
      const pointAt = offset => {
        const walker = document.createTreeWalker(input, NodeFilter.SHOW_TEXT);
        let left = offset;
        while (walker.nextNode()) {
          const length = walker.currentNode.nodeValue.length;
          if (left <= length) return [walker.currentNode, left];
          left -= length;
        }
        return [input, input.childNodes.length];
      };
      const total = input.textContent.length;
      const [startNode, startOffset] = pointAt(caret ? Math.min(caret[0], total) : total);
      const [endNode, endOffset] = pointAt(caret ? Math.min(caret[1], total) : total);
      const range = document.createRange();
      range.setStart(startNode, startOffset);
      range.setEnd(endNode, endOffset);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
    },
    /** The field with the keyboard (and its name above it) inside the visible part of the form, above the keyboard. */
    keepInView(input) {
      if (!this.on || !input || !input.closest || !this.element.contains(input) || document.activeElement !== input) return;
      const view = this.element.getBoundingClientRect();
      const head = this.element.querySelector('.editor-form-head');
      const headBox = head && getComputedStyle(head).position === 'sticky' ? head.getBoundingClientRect() : null;
      const mini = this.element.querySelector('.editor-form-mini');
      const miniBar = mini && getComputedStyle(mini).display !== 'none' ? mini.firstElementChild.getBoundingClientRect().height : 0;   // (the slim bar, once the head scrolled away)
      const covered = Math.max(miniBar, headBox && headBox.width > view.width * .6 && headBox.bottom > view.top + 4 ? headBox.bottom - view.top : 0);   // (a head across the top; beside the fields it covers none)
      const top = view.top + covered + 8, bottom = view.bottom - 8;
      const row = (input.closest('.editor-form-field, .editor-field') || input).getBoundingClientRect(), box = input.getBoundingClientRect();
      if (row.height > bottom - top) { this.element.scrollTop += box.top - top; return; }   // (taller than the room: the field's top)
      if (row.top < top) this.element.scrollTop -= top - row.top;
      else if (row.bottom > bottom) this.element.scrollTop += row.bottom - bottom;
    },
  };
/* EDITOR-ONLY-END */
