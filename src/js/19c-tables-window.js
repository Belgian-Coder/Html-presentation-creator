//@ Section 19c: editorTables methods for the Data tables window (draw, click, change, paste).
//@ inside: const editorTables = { ... } (from 19c-tables-changes; the object ends here)
//@ uses: editor, editorCanvas, ui, escapeHtml, emptyState, runSafely, editorGrid, dataIsNumber, askToConfirm, showToast (from 17-editor-core-editor, 18-editor-canvas, 04-texts, 03-helpers, 20-editor-gallery, 19c-grid, 19c-tables, 03c-interface)
//@ where: editor-only
    isOpen() { return !!editor.element && !editor.element.querySelector('.editor-dialog').hidden && !!editor.element.querySelector('.editor-dialog .data-box:not(.is-grid-window)'); },   // (the Edit data window has the same look but is not this one)
    /** Opens the Data tables window (on table `name`). */
    open(name) {
      editorCanvas.finishTyping();
      if (name) this.selected = name;
      editor.openDialog(ui('data.title'), { done: true, icon: 'table' });
      this.render();
    },
    /** The elements that use the table: how many, and where (a click goes to the slide). */
    usesHtml(table) {
      const uses = this.usersOf(table.name);
      if (!uses.length) return '<p class="editor-note">' + escapeHtml(ui('data.usedNone')) + '</p>';
      return '<p class="editor-note">' + escapeHtml(ui(uses.length === 1 ? 'data.usedOne' : 'data.usedMany', { count: uses.length })) + '</p><ul class="data-uses">' + uses.map(element => {
        const scene = element.closest('section.scene'), kind = this.kindOf(element);
        return '<li><button type="button" data-dt-go="' + escapeHtml(scene.getAttribute('data-name')) + '">' + escapeHtml(scene.getAttribute('data-title') || scene.getAttribute('data-name')) + '</button> <small>' +
          escapeHtml((kind ? ui(kind.label) : '') + (element.getAttribute('data-from-column') ? ' · ' + element.getAttribute('data-from-column').replace(/\|/g, ', ') : '')) + '</small></li>';
      }).join('') + '</ul>';
    },
    /** Draws the window: the tabs, the name, the grid, the elements that use the table, and the paste area. */
    render() {
      if (this.quiet) {   // (a cell was typed in: only the list of uses changes)
        const uses = editor.element.querySelector('.data-box .data-uses-box'), table = this.tables().find(other => other.name === this.selected);
        if (uses && table) uses.innerHTML = this.usesHtml(table);
        this.flagCells();
        return;
      }
      const grid = editor.element.querySelector('.editor-dialog .editor-template-grid');
      const tables = this.tables();
      const table = tables.find(other => other.name === this.selected) || tables[0] || null;
      this.selected = table ? table.name : '';
      const button = (act, label, extra) => '<button type="button" data-dt-act="' + act + '"' + (extra || '') + '>' + escapeHtml(ui(label)) + '</button>';
      let html = '<p class="editor-note">' + escapeHtml(ui('data.windowNote')) + '</p><div class="data-tabs" role="tablist" aria-label="' + escapeHtml(ui('data.tabsLabel')) + '">' +
        tables.map(other => '<button type="button" role="tab" data-dt-pick="' + escapeHtml(other.name) + '" aria-selected="' + (other === table) + '"><b>' + escapeHtml(other.name) + '</b><small>' +
          escapeHtml(ui('data.size', { rows: other.rows.length, columns: other.columns.length })) + '</small></button>').join('') + button('new', 'data.newTable') + '</div>';
      if (table) {
        const cellInput = (row, column, value) => '<input size="1" data-dt-cell data-r="' + row + '" data-c="' + column + '" value="' + escapeHtml(value) + '" aria-label="' + escapeHtml(table.columns[column] + ' ' + (row + 1)) + '">';
        html += '<div class="data-head"><label class="editor-field"><span>' + escapeHtml(ui('data.name')) + '</span><input data-dt-name maxlength="40" value="' + escapeHtml(table.name) + '"></label>' +
          '<span class="editor-buttons">' + button('add-row', 'data.addRow') + button('add-column', 'data.addColumn') + button('delete', 'data.deleteTable') + '</span></div>' +
          '<div class="data-grid-wrap"><table class="data-grid"><thead><tr><th class="data-corner" aria-hidden="true"></th>' +
          table.columns.map((column, at) => '<th><div class="data-colhead"><input size="1" data-dt-col="' + at + '" data-r="-1" data-c="' + at + '" value="' + escapeHtml(column) + '" aria-label="' + escapeHtml(ui('data.columnLabel', { number: at + 1 })) + '">' +
            (at > 0 ? '<button type="button" data-dt-act="delete-column" data-c="' + at + '" title="' + escapeHtml(ui('data.deleteColumn')) + '" aria-label="' + escapeHtml(ui('data.deleteColumn') + ': ' + column) + '">×</button>' : '') + '</div></th>').join('') + '</tr></thead><tbody>' +
          table.rows.map((row, at) => '<tr><th class="data-rownum"><button type="button" data-dt-act="delete-row" data-r="' + at + '" title="' + escapeHtml(ui('data.deleteRow')) + '" aria-label="' + escapeHtml(ui('data.deleteRow') + ': ' + (row[0] || at + 1)) + '">×</button></th>' +
            row.map((value, column) => '<td>' + cellInput(at, column, value) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>' +
          '<div class="data-uses-box">' + this.usesHtml(table) + '</div>';
      } else html += emptyState('table', 'data.emptyTitle', 'data.empty');
      html += '<details class="data-paste"' + (table ? '' : ' open') + '><summary>' + escapeHtml(ui('data.pasteTitle')) + '</summary><p class="editor-note">' + escapeHtml(ui('data.pasteNote')) + '</p>' +
        '<textarea rows="5" data-dt-paste spellcheck="false" aria-label="' + escapeHtml(ui('data.pasteTitle')) + '" placeholder="' + escapeHtml(ui('data.pastePlaceholder')) + '"></textarea><div class="editor-buttons">' +
        (table ? button('paste-replace', 'data.pasteReplace') : '') + button('paste-new', 'data.pasteNew') + '</div></details>';
      const box = document.createElement('div');
      box.className = 'data-box';
      box.innerHTML = html;
      box.addEventListener('click', event => runSafely('data tables', () => this.onClick(event)));
      box.addEventListener('change', event => runSafely('data tables', () => this.onChange(event)));
      box.addEventListener('paste', event => runSafely('data tables', () => this.onPaste(event)));
      box.addEventListener('keydown', event => editorGrid.onKey(event));
      grid.replaceChildren(box);
      this.flagCells();
      const at = this.focus;
      this.focus = null;
      const target = at && box.querySelector(at.row < 0 ? '[data-dt-col="' + at.column + '"]' : '[data-dt-cell][data-r="' + at.row + '"][data-c="' + at.column + '"]');
      if (target) { target.focus({ preventScroll: false }); target.select(); }
    },
    /** The table shown in the window, or null. */
    current() { return this.tables().find(table => table.name === this.selected) || null; },
    /** The names of the columns that linked elements read as numbers. */
    numericColumns(table) {
      const names = new Set();
      this.usersOf(table.name).forEach(host => {
        const kind = this.kindOf(host);
        if (!kind) return;
        const wanted = (host.getAttribute('data-from-column') || '').split('|').map(part => part.trim()).filter(Boolean);
        (kind.many ? (wanted.length ? wanted : table.columns.slice(1)) : wanted.slice(0, 1)).forEach(column => names.add(column));
      });
      return names;
    },
    /** Marks the cells that are no number in a column a linked element reads as numbers (a red outline and a tooltip): that row is left out there. */
    flagCells() {
      const box = editor.element && editor.element.querySelector('.data-box'), table = this.current();
      if (!box || !table) return;
      const used = this.numericColumns(table);
      box.querySelectorAll('[data-dt-cell]').forEach(input => {
        const column = Number(input.dataset.c);
        const bad = column > 0 && used.has(table.columns[column]) && input.value.trim() !== '' && !dataIsNumber(input.value);
        input.classList.toggle('is-bad-number', bad);
        if (bad) { input.title = ui('data.badNumber'); input.setAttribute('aria-invalid', 'true'); } else { input.removeAttribute('title'); input.removeAttribute('aria-invalid'); }
      });
    },
    /** A press in the Data tables window: go to a slide that uses the table, pick a table, add or delete a table, rows and columns, paste. */
    onClick(event) {
      const go = event.target.closest('[data-dt-go]');
      if (go) {
        const scene = editor.modelScenes().find(other => other.getAttribute('data-name') === go.dataset.dtGo);
        if (scene) { editor.closeDialog(); editor.select(scene); }
        return;
      }
      const pick = event.target.closest('[data-dt-pick]');
      if (pick) { this.selected = pick.dataset.dtPick; this.render(); return; }
      const act = event.target.closest('[data-dt-act]');
      if (!act) return;
      const name = this.selected, at = Number(act.dataset.r), column = Number(act.dataset.c);
      const kind = act.dataset.dtAct;
      if (kind === 'new') this.newTable();
      else if (kind === 'delete') this.deleteTable(name);
      else if (kind === 'add-row') this.addRow(name);
      else if (kind === 'add-column') this.addColumn(name);
      else if (kind === 'delete-row') this.edit(name, 'data.historyDeleteRow', { name }, table => { const label = table.rows[at][0]; table.rows.splice(at, 1); return table.rows.some(row => row[0] === label) ? {} : { removedRows: [label] }; });
      else if (kind === 'delete-column') this.deleteColumn(name, column);
      else if (kind === 'paste-replace' || kind === 'paste-new') this.pasteTable(kind, name);
    },
    /** A new table with three example rows, selected. */
    newTable() {
      const created = this.freshName(ui('data.newName'), this.tables().map(table => table.name));
      this.edit('', 'data.historyNew', { name: created }, (table, tables) => {
        tables.push({ name: created, columns: [ui('data.labelColumn'), ui('data.valueColumn')], rows: [['A', '10'], ['B', '20'], ['C', '30']] });
        return { created };
      });
      this.selected = created;
      this.focus = { row: 0, column: 0 };
      this.render();
    },
    /** Deletes a table after a question (it says how many slides use it). */
    deleteTable(name) {
      const uses = this.usersOf(name).length;
      if (!askToConfirm(ui(uses ? 'data.confirmDeleteUsed' : 'data.confirmDelete', { name, count: uses }))) return;
      this.edit(name, 'data.historyDelete', { name }, (table, tables) => { tables.splice(tables.indexOf(table), 1); return { deleted: true }; });
      this.selected = '';
      this.render();
    },
    /** Adds an empty row to the table (up to the most rows). */
    addRow(name) {
      const rows = (this.current() || { rows: [] }).rows.length;
      if (rows >= this.MAX_ROWS) { showToast(ui('data.tooManyRows', { max: this.MAX_ROWS })); return; }
      this.focus = { row: rows, column: 0 };
      this.edit(name, 'data.historyAddRow', { name }, table => { table.rows.push(table.columns.map(() => '')); });
    },
    /** Adds a column to the table (up to the most columns). */
    addColumn(name) {
      const columns = (this.current() || { columns: [] }).columns.length;
      if (columns >= this.MAX_COLUMNS) { showToast(ui('data.tooManyColumns', { max: this.MAX_COLUMNS })); return; }
      this.focus = { row: -1, column: columns };
      this.edit(name, 'data.historyAddColumn', { name }, table => {
        table.columns.push(this.freshName(ui('data.columnName', { number: table.columns.length + 1 }), table.columns));
        table.rows.forEach(row => row.push(''));
      });
    },
    /** Deletes one column; a table keeps at least two. */
    deleteColumn(name, column) {
      const table = this.current();
      if (!table || table.columns.length <= 2) { showToast(ui('data.keepColumn')); return; }
      this.edit(name, 'data.historyDeleteColumn', { name }, table2 => { const removed = table2.columns[column]; table2.columns.splice(column, 1); table2.rows.forEach(row => row.splice(column, 1)); return { removedColumns: [removed] }; });
    },
    /** Makes a table from the pasted text: it replaces the table (paste-replace) or becomes a new one. */
    pasteTable(kind, name) {
      const lines = this.parseText(editor.element.querySelector('[data-dt-paste]').value);
      const made = this.fromLines(lines);
      if (!made) { showToast(ui('data.pasteEmpty')); return; }
      if (kind === 'paste-replace') this.edit(name, 'data.historyPaste', { name }, table => { const old = JSON.parse(JSON.stringify(table)); Object.assign(table, made); return this.diffRenames(old, table, true); });
      else {
        const created = this.freshName(ui('data.pastedName'), this.tables().map(table => table.name));
        this.edit('', 'data.historyNew', { name: created }, (table, tables) => { tables.push(Object.assign({ name: created }, made)); return { created }; });
        this.selected = created;
      }
      this.render();
    },
    /** A cell or a name typed in the Data tables window: the table changes in one undo step. */
    onChange(event) {
      const input = event.target;
      const name = this.selected, table = this.current();
      if (!table) return;
      if (input.matches('[data-dt-name]')) {
        const wanted = this.cleanName(input.value);
        const taken = this.tables().filter(other => other.name !== name).map(other => other.name);
        if (!wanted || taken.some(other => other.toLowerCase() === wanted.toLowerCase())) { showToast(ui(wanted ? 'data.nameTaken' : 'data.nameEmpty', { name: wanted })); input.value = name; return; }
        this.selected = wanted;
        this.edit(name, 'data.historyRename', { name, to: wanted }, current => { current.name = wanted; }, { quiet: true });   // (the window is not drawn again: the click that left the field would be lost)
        const tab = Array.from(input.closest('.data-box').querySelectorAll('[data-dt-pick]')).find(button => button.getAttribute('data-dt-pick') === name);
        if (tab) { tab.setAttribute('data-dt-pick', wanted); tab.querySelector('b').textContent = wanted; }
        input.value = wanted;
      } else if (input.matches('[data-dt-col]')) {
        const at = Number(input.dataset.dtCol);
        this.edit(name, 'data.historyColumn', { name }, (current, tables) => {
          const old = JSON.parse(JSON.stringify(current));
          current.columns[at] = input.value;
          this.uniqueColumns(current);
          input.closest('table').querySelectorAll('[data-dt-col]').forEach(field => { field.value = current.columns[Number(field.dataset.dtCol)]; });   // (a name another column had: that column got a number)
          return this.diffRenames(old, current);
        }, { quiet: true });
      } else if (input.matches('[data-dt-cell]')) {
        const row = Number(input.dataset.r), column = Number(input.dataset.c);
        const wanted = input.value.trim(), table = this.tables().find(other => other.name === name);
        if (column === 0 && wanted && table && table.rows.some((other, at) => at !== row && other[0] === wanted)) { showToast(ui('data.nameTaken', { name: wanted })); input.value = table.rows[row][0]; return; }   // (two rows of one name: a link would read the first)
        this.edit(name, 'data.historyCell', { name }, current => {
          const old = JSON.parse(JSON.stringify(current));
          current.rows[row][column] = input.value.trim();
          return column === 0 ? this.diffRenames(old, current) : {};
        }, { quiet: true });
      }
    },
    /** Pasted cells (several, from Excel or a CSV file) fill the grid from the cell they are pasted into (one undo step). */
    onPaste(event) {
      const paste = editorGrid.pasted(event);
      if (!paste) return;
      const { lines, row: row0, column: column0 } = paste;
      this.sayCut(row0 + lines.length, column0 + Math.max(...lines.map(line => line.length)));
      this.edit(this.selected, 'data.historyPaste', { name: this.selected }, current => {
        const old = JSON.parse(JSON.stringify(current));
        const width = Math.min(this.MAX_COLUMNS, column0 + Math.max(...lines.map(line => line.length)));
        while (current.columns.length < width) { current.columns.push(ui('data.columnName', { number: current.columns.length + 1 })); current.rows.forEach(row => row.push('')); }
        lines.forEach((line, offset) => {
          const at = row0 + offset;
          if (at >= this.MAX_ROWS) return;
          while (at >= 0 && current.rows.length <= at) current.rows.push(current.columns.map(() => ''));
          line.forEach((value, step) => {
            const column = column0 + step;
            if (column >= current.columns.length) return;
            if (at < 0) current.columns[column] = value; else current.rows[at][column] = value;
          });
        });
        this.uniqueColumns(current);
        return this.diffRenames(old, current, true);
      });
      this.focus = { row: Math.max(row0, 0), column: column0 };
      this.render();
    },
  };
