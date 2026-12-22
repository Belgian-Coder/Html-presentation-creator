//@ Section 20g: editorForm methods for what a card shows: the plan of a slide's texts in reading order and the fields' HTML (lists, tables, items, notes).
//@ inside: const editorForm = { ... } (from 20g-editor-form)
//@ uses: editorCanvas, editorTables, chartRowsText, effects, runSafely, editorEffects, ui, editor, escapeHtml, editorGrid, editorLayers (from 20-editor-extras, 18-editor-canvas, 19c-tables, 07-components-charts, 07-effects-registry, 03-helpers, 18-canvas-effects, 04-texts, 17-editor-core-editor, 19c-grid)
//@ where: editor-only
    /* ---- What a card shows ---- */
    /** A path of child numbers from `scene` to `element`, as text ("0/2/1"). */
    pathText(element, scene) {
      const path = [];
      for (let node = element; node && node !== scene; node = node.parentElement) path.unshift(Array.prototype.indexOf.call(node.parentElement.children, node));
      return path.join('/');
    },
    /** The element of `scene` (the canvas copy unless said) at a path text, or null. */
    atPath(text, scene = editorCanvas.scene) {
      if (!text || !scene) return null;
      let element = scene;
      String(text).split('/').map(Number).forEach(index => { element = element && element.children[index]; });
      return element && element !== scene ? element : null;
    },
    /** The texts of a slide copy in reading order, grouped: lone fields, items (a card, a column: repeated boxes
        with more than one text), lists (one row per point), tables (a grid of cells), effects with settings. */
    plan(scene) {
      const at = node => this.pathText(node, scene), parts = [];
      scene.querySelectorAll('*').forEach(element => {
        if (element.closest('.slide-footer, .speaker-notes, [data-editor-drawing], [data-fx-runtime], svg, [hidden], script, style, .image-placeholder')) return;   // (a picture place is not a text)
        if (element.getAttribute('contenteditable') === 'true' && !(element.parentElement && element.parentElement.closest('[contenteditable="true"]'))) parts.push({ kind: 't', element });
        else if (element.matches('.count-up') && !element.closest('[data-no-edit]')) parts.push({ kind: 'n', element });
        else if (element.hasAttribute('data-edit-attr') && !element.closest('[data-no-edit]')) parts.push({ kind: 'a', element });
      });
      parts.forEach(part => { part.key = part.kind + ':' + at(part.element); });
      const groups = [], byNode = new Map();
      const groupOf = (node, make) => {
        if (!byNode.has(node)) { const group = make(); group.path = at(node); byNode.set(node, group); groups.push(group); }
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
      // a picture place (a button) and a chart (its rows) stand where they are in the slide, among the fields
      const placeOf = group => group.type === 'field' ? group.part.element : group.node;
      scene.querySelectorAll('.image-placeholder, figure.chart').forEach(node => {
        if (node.closest('[hidden], [data-editor-drawing]') || (node.matches('.chart') && editorTables.writtenBy(node))) return;
        const group = node.matches('.chart') ? { type: 'chart', node, rows: chartRowsText(node), path: at(node) } : { type: 'picture', node, path: at(node) };
        const later = groups.findIndex(other => node.compareDocumentPosition(placeOf(other)) & Node.DOCUMENT_POSITION_FOLLOWING);
        groups.splice(later < 0 ? groups.length : later, 0, group);
      });
      groups.push(...this.effectGroups(scene, at));
      // what the card shows: drawn anew when any of this changes (a point added, an effect's value)
      const keys = groups.map(group => this.groupKey(group, at));
      keys.push('~' + parts.filter(part => editorTables.writtenBy(part.element)).map(part => part.key).join('+'));   // (which fields a table writes: read-only; drawn anew when a link goes)
      keys.push('^' + Array.from(scene.querySelectorAll('[data-editor-locked]'), at).join('+'));   // (locked ones: read-only; drawn anew on lock and unlock)
      return { groups, keys, at };
    },
    /** The effects with settings on a slide (the slide itself too), in slide order, as plan groups with their settings' HTML. */
    effectGroups(scene, at) {
      const hosts = [];
      effects.filter(effect => effect.settings && effect.settings.length).forEach(effect => {
        [scene].concat(Array.from(scene.querySelectorAll(effect.selector))).forEach(host => { if (host.matches(effect.selector) && !hosts.includes(host)) hosts.push(host); });
      });
      hosts.sort((one, other) => (one.compareDocumentPosition(other) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
      return hosts.map(host => {
        const html = runSafely('form view: effect settings', () => editorEffects.sectionHtml(host, true), '');
        return html ? { type: 'effect', node: host, html, path: at(host) } : null;
      }).filter(Boolean);
    },
    /** Settings' HTML without the numbers of its notes' ids: they count on at every drawing, and are no change (a card drawn anew under a press loses that press). */
    plainIds(html) { return html.replace(/fieldNote\d+/g, 'fieldNote'); },
    /** What a plan group shows, as one text: the card is drawn anew when it changes. */
    groupKey(group, at) {
      if (group.type === 'field') return group.part.key;
      if (group.type === 'list') return 'L:' + group.path + '(' + Array.from(group.rows.entries()).map(([item, row]) => at(item) + '=' + row.map(part => part.key).join('+')).join(';') + ')';
      if (group.type === 'effect') return 'F:' + group.path + '=' + this.plainIds(group.html);
      if (group.type === 'picture') return 'P:' + group.path;
      if (group.type === 'chart') return 'C:' + group.path + '=' + group.rows;
      return group.type.charAt(0) + ':' + group.path + '(' + group.parts.map(part => part.key).join('+') + ')';
    },
    /** What a text is called in the form ("Title", "Eyebrow", "Point 2"). */
    labelOf(part, inItem, first) {
      const element = part.element.matches('[data-editor-wrap]') ? part.element.parentElement : part.element;
      if (part.kind === 'n') return ui('editor.partNumber');
      if (part.kind === 'a' && element.getAttribute('data-edit-attr') === 'data-minutes') return ui('editor.breakMinutes');
      if (element.closest('.eyebrow')) return ui('editor.formEyebrow');
      if (element.closest('cite, .quote-source, .source, .source-note')) return ui('editor.formSource');
      if (element.closest('blockquote, .quote')) return ui('editor.formQuote');
      if (element.closest('.on-keys')) return ui('editor.formKeysLine');   // (the two lines of a title slide, one for each kind of device)
      if (element.closest('.on-touch')) return ui('editor.formTouchLine');
      if (element.closest('.subtitle, .lead, .tagline')) return ui('editor.formSubtitle');
      if (element.closest('figcaption')) return ui('editor.formCaption');
      if (element.matches('time')) return ui('editor.formWhen');
      if (element.matches('h1') || (element.matches('h2') && !inItem)) return ui('editor.partTitle');
      if (inItem) {
        if (element.matches('[class*="number"], .num, .step-num') || /^\s*\d{1,3}[.)]?\s*$/.test(element.textContent)) return ui('editor.partNumber');   // (an agenda's "01": a number, not a second title)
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
    /** The lang attribute of a field: the language the slides are shown in (spelling and a screen reader follow it; the labels around it stay English). */
    langAttribute() {
      const code = this.lang || (editor.model && editor.model.documentElement.getAttribute('lang')) || '';
      return code ? ' lang="' + escapeHtml(code) + '"' : '';
    },
    /** One field: a text (typed in place, its bold or accent words kept), a number, or an attribute's words. */
    fieldHtml(part, label, options) {
      const { hideLabel, extraClass, enter } = options || {};
      const shown = !hideLabel;
      const id = this.cardId + '-' + (++this.labelNumber);
      const head = shown ? '<span class="editor-form-label" id="' + id + '">' + escapeHtml(label) + '</span>' : '';
      const named = shown ? ' aria-labelledby="' + id + '"' : ' aria-label="' + escapeHtml(label) + '"';
      const locked = editorLayers.isLocked(part.element);
      const key = ' data-form-key="' + escapeHtml(part.key) + '"' + this.langAttribute() + (locked ? ' title="' + escapeHtml(ui('editor.layerLocked')) + '"' : '');
      const fed = locked || !!editorTables.writtenBy(part.element);   // (a table writes it, or locked in the Layers tab: shown, not typed)
      const wrap = input => '<div class="editor-form-field">' + head + input + '</div>';
      if (part.kind === 'n') return wrap('<input class="editor-form-input is-number' + (fed ? ' is-linked' : '') + '" type="text" inputmode="decimal" autocomplete="off" enterkeyhint="next"' + (fed ? ' readonly aria-readonly="true"' : '') + named + key + '>');
      if (part.kind === 'a') return wrap('<input class="editor-form-input" type="text" autocomplete="off" enterkeyhint="next"' + (locked ? ' readonly aria-readonly="true"' : '') + named + key + '>');
      return wrap('<div class="editor-form-input' + (extraClass ? ' ' + extraClass : '') + (fed ? ' is-linked' : '') + '" contenteditable="' + (fed ? 'false' : this.plainEditing ? 'plaintext-only' : 'true') + '"' + (fed ? ' aria-readonly="true"' : '') + ' role="textbox" spellcheck="true" enterkeyhint="' + (enter || 'next') + '"' + named + key + '></div>');
    },
    /** The fields of a card: one group per plan group, then the speaker notes. */
    bodyHtml(plan, card) {
      this.cardId = card.id;
      this.labelNumber = 0;
      let html = '';
      const itemCounts = {}, labelCounts = {}, announced = new Set();
      // "from table X" with Unlink, once above the first group that holds numbers a table writes
      const linkNote = parts => parts.reduce((text, part) => {
        const host = editorTables.writtenBy(part.element);
        if (!host || announced.has(host)) return text;
        announced.add(host);
        return text + '<p class="editor-note editor-form-linked">' + escapeHtml(ui('data.linkedField', { name: host.getAttribute('data-from-table') })) + ' <button type="button" data-form="unlink-table" data-form-host="' + escapeHtml(plan.at(host)) + '" data-ui="data.unlink"></button></p>';
      }, '');
      plan.groups.forEach(group => {
        html += group.type === 'field' ? linkNote([group.part]) : ['effect', 'picture', 'chart'].includes(group.type) ? '' : linkNote(group.type === 'list' ? Array.from(group.rows.values()).flat() : group.parts);
        if (group.type === 'field') { const label = this.labelOf(group.part, false, false); labelCounts[label] = (labelCounts[label] || 0) + 1; html += this.fieldHtml(group.part, labelCounts[label] > 1 ? label + ' ' + labelCounts[label] : label); return; }   // (a second Subtitle: "Subtitle 2")
        if (group.type === 'item') {
          const name = this.itemName(group.node);
          itemCounts[name] = (itemCounts[name] || 0) + 1;
          const firstText = group.parts.find(part => part.kind === 't');
          html += '<section class="editor-form-group"><h4>' + escapeHtml(name + ' ' + itemCounts[name]) + '</h4>' +
            group.parts.map(part => this.fieldHtml(part, this.labelOf(part, true, part === firstText))).join('') + '</section>';
          return;
        }
        if (group.type === 'list') { html += this.listGroupHtml(group, plan); return; }
        if (group.type === 'table') { html += this.tableGroupHtml(group); return; }
        if (group.type === 'picture') {   // a place for a picture: the button fills it (the Element tab's "Add a picture here…")
          html += '<button type="button" class="editor-form-add editor-form-picture" data-form="fill-picture" data-form-host="' + escapeHtml(group.path) + '" data-ui="editor.fillPlaceholder"' + (editorLayers.isLocked(group.node) ? ' disabled' : '') + '></button>';
          return;
        }
        if (group.type === 'chart') {   // the numbers of a chart: "label: value" per line, or as a grid
          const held = editorLayers.isLocked(group.node);
          html += '<section class="editor-form-group"><h4 data-ui="editor.sectionChart"></h4><div class="editor-field"><span data-ui="editor.chartRows"></span><textarea rows="5"' + (held ? ' readonly' : '') + ' data-form-chart="' + escapeHtml(group.path) + '">' + escapeHtml(group.rows) +
            '</textarea>' + editorGrid.buttonHtml(editorGrid.chartSpec(group.node)).replace('data-action="edit-grid"', 'data-form="grid"' + (held ? ' disabled' : '')) + '</div></section>';   // (no element is selected here: the form opens the window itself)
          return;
        }
        const held = editorLayers.isLocked(group.node);   // (locked in the Layers tab: its settings are shown, not used)
        html += '<section class="editor-form-group is-effect" data-form-fx="' + escapeHtml(group.path) + '"' + (held ? ' inert' : '') + '>' + group.html.replaceAll('data-action="edit-grid"', 'data-form="grid"') + '</section>' + (held ? '<p class="editor-note">' + escapeHtml(ui('editor.layerLocked')) + '</p>' : '');
      });
      if (!plan.groups.length) html += '<p class="editor-note">' + escapeHtml(ui('editor.formNoTexts')) + '</p>';
      return html + '<div class="editor-form-field"><span class="editor-form-label" id="' + card.id + '-notes" data-ui="editor.slideNotes"></span>' +
        '<textarea class="editor-form-input is-notes" rows="5" aria-labelledby="' + card.id + '-notes" data-form-key="notes"' + this.langAttribute() + '></textarea></div>';
    },
    /** The card's section for a list: a row per point with its fields, ↑ ↓ × to move or remove it, and + to add one. */
    listGroupHtml(group, plan) {
      const rows = Array.from(group.rows.entries());
      let html = '<section class="editor-form-group is-list" data-form-list="' + escapeHtml(group.path) + '"><h4 data-ui="editor.formPoints"></h4>';
      rows.forEach(([item, row], rowIndex) => {
        const name = ui('editor.formPoint', { number: rowIndex + 1 });
        const single = row.length === 1 && row[0].kind === 't';
        const firstText = row.find(part => part.kind === 't');
        html += '<div class="editor-form-row" data-form-row="' + escapeHtml(plan.at(item)) + '"><span class="editor-form-row-number" aria-hidden="true">' + (rowIndex + 1) + '</span><div class="editor-form-row-fields">' +
          row.map(part => this.fieldHtml(part, single ? name : this.labelOf(part, true, part === firstText), single ? { hideLabel: true, enter: 'enter' } : null)).join('') + '</div>' +
          '<button class="editor-form-row-more" data-form="row-more" aria-expanded="false" data-ui-title="editor.formRowMore" data-ui-aria-label="editor.formRowMore">⋯</button>' +   // (a narrow card: one button; its tools open under the text)
          '<div class="editor-form-row-tools">' +
          '<button data-form="up" data-ui-title="editor.formMoveUp" data-ui-aria-label="editor.formMoveUp"' + (rowIndex === 0 ? ' disabled' : '') + '>↑</button>' +
          '<button data-form="down" data-ui-title="editor.formMoveDown" data-ui-aria-label="editor.formMoveDown"' + (rowIndex === rows.length - 1 ? ' disabled' : '') + '>↓</button>' +
          '<button data-form="remove" data-ui-title="editor.formRemovePoint" data-ui-aria-label="editor.formRemovePoint">×</button></div></div>';
      });
      return html + '<button class="editor-form-add" data-form="add" data-ui="editor.formAddPoint"></button></section>';
    },
    /** The card's section for a table: its cells as a grid of fields, then a text outside the cells (its caption). */
    tableGroupHtml(group) {
      const rows = Array.from(group.node.rows);
      const columns = Math.max(1, ...rows.map(row => row.cells.length));
      let html = '<section class="editor-form-group"><h4 data-ui="editor.partTable"></h4><div class="editor-form-table" style="--columns:' + columns + '">';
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
      return html;
    },
