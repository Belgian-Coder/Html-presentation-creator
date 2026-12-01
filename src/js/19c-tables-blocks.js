  /* ===========================================================================
     19c. DATA TABLES AND REUSABLE BLOCKS (round 19B)
       Two deck-level JSON blocks (script type application/json), kept in the editor's model and in its undo snapshot:
       The deckTables block:  {"tables": [{"name": "sales 2026", "columns": ["Region", "Q1", "Q2"], "rows": [["North", "12", "15"]]}]}
         The first column names the rows, the others hold the numbers (every cell is the text typed). A chart (.chart), numbers
         (.stats, or one .count-up), bar race, donut, funnel, poll (.fx-poll-list) or line-draw is linked to a table with
         data-from-table="sales 2026" and data-from-column="Q1" (a bar race: columns joined with |, none: all of them;
         one .count-up also data-from-row="North"). The slide's HTML always holds the numbers (it is the end state and the
         running page never reads the table); the editor writes them again when the table changes: ONE undo step.
       The deckBlocks block:  {"blocks": [{"name": "Logo corner", "html": "<div data-block=…>", "own": {"--x": "40px"}}]}
         A reusable block is the master HTML of an element. An instance is that element with data-block="Logo corner". It keeps
         its own place (--x, --y), its order of appearing (--order, data-reveal-step) and its layer marks; everything else is
         shared and written again by Update all. Detach takes data-block away.
     =========================================================================== */

  /** A number cell's text as the plain number a count-up keeps in data-to ("1,284" is "1284"; no number: "0"). */
  function dataNumberText(text) {
    const parsed = parseWrittenNumber(text);
    return parsed.ok ? String(parsed.value) : '0';
  }
  /** Whether a cell is a number an element can show: some digits and no letters ("1,234.5", "-7", "12%"; not "abc", not empty). */
  function dataIsNumber(text) { return !/\p{L}/u.test(String(text)) && parseWrittenNumber(text).ok; }
  /** JSON for a data block: a "<" is written <, so a block can never end its script early. */
  function dataJson(value) { return JSON.stringify(value).replace(/</g, '\\u003c'); }
  /** Writes the text of a deck-level data block of the model (made right after the TEXT STYLES block when it is not there yet). */
  function writeDataBlock(id, text) {
    let block = editor.model.getElementById(id);
    if (!block) {
      const anchor = [id === 'deckBlocks' ? 'deckTables' : '', 'deckTextStyles', 'deckAnimations'].map(name => name && editor.model.getElementById(name)).find(Boolean);
      if (!anchor) return;
      block = editor.model.createElement('script');
      block.setAttribute('type', 'application/json');
      block.id = id;
      anchor.after(editor.model.createTextNode('\n'), block);
    }
    block.textContent = text;
  }

  /** What each kind of element reads from a table: `selector` finds it, `owned` finds the texts inside it that the table writes
      (the form view shows them read-only; '' = the element itself), `positional` (cards with a unit each: a row with no number leaves its card as it is, others are left out), `write(host, data)` writes the authored values
      (data: { heading, columns, rows: [{ label, cells }] }); `max` rows are used; `many`: several columns; `single`: one cell. */
  const DATA_KINDS = [
    { id: 'chart', selector: '.chart', label: 'data.kindChart', owned: 'th, td', max: 12,
      write(host, data) {
        let table = host.querySelector('table');
        if (!table) { table = host.ownerDocument.createElement('table'); host.appendChild(table); }
        let rows = Array.from(table.querySelectorAll('tr'));
        if (!rows.length) { const row = host.ownerDocument.createElement('tr'); row.innerHTML = '<th></th><td></td>'; table.appendChild(row); rows = [row]; }
        const before = rows.length;
        fxWriteItems(rows, data.rows, (row, entry, index) => {
          if (index >= before) row.classList.remove('is-highlight');   // (a new row is not the highlighted one)
          fxSetText(row.querySelector('th'), entry.label);
          fxSetText(row.querySelector('td'), entry.cells[0] || '0');
        });
      } },
    { id: 'stats', selector: '.stats', label: 'data.kindStats', owned: '.stat-label, .count-up', max: 6, positional: true,
      write(host, data) {
        const old = Array.from(host.querySelectorAll(':scope > .stat'));
        if (!old.length) return;
        const order = old[0].style.getPropertyValue('--order') === '' ? null : parseFloat(old[0].style.getPropertyValue('--order'));
        const step = old[0].hasAttribute('data-reveal-step') ? fxFirstStep(old) : 0;
        const lines = data.rows.filter((entry, index) => !entry.bad || index < old.length);   // (a card that has none yet is not made for a row with no number)
        const kept = fxWriteItems(old, lines, (card, entry, index) => {
          if (entry.bad) return;   // (no number: the card keeps its label, number and unit)
          if (index >= old.length) card.classList.remove('key-figure');
          fxSetText(card.querySelector('.stat-label'), entry.label);
          const number = card.querySelector('.count-up');
          if (number) writeTextItem({ kind: 'number', element: number }, dataNumberText(entry.cells[0]));
        });
        if (order !== null && Number.isFinite(order)) kept.forEach((card, index) => card.style.setProperty('--order', String(order + index)));
        if (step) fxNumberSteps(kept, step);
      } },
    { id: 'number', selector: '.count-up', label: 'data.kindNumber', single: true, owned: '',
      write(host, data) { if (data.rows[0]) writeTextItem({ kind: 'number', element: host }, dataNumberText(data.rows[0].cells[0])); } },
    { id: 'bar-race', selector: '.fx-bar-race', label: 'data.kindBarRace', owned: 'th, td', max: 12, many: true,
      write(host, data) {
        const lines = [[data.heading].concat(data.columns)].concat(data.rows.map(entry => [entry.label].concat(entry.cells)));
        fxWriteItems(Array.from(host.querySelectorAll('table tr')), lines, (row, texts, index) => {
          const cells = Array.from(row.children);
          texts.forEach((text, column) => {
            const tag = index === 0 || column === 0 ? 'th' : 'td';   // the first row and the first column are names
            let cell = cells[column];
            if (!cell || cell.tagName.toLowerCase() !== tag) {
              const fresh = row.ownerDocument.createElement(tag);
              if (cell) cell.replaceWith(fresh); else row.appendChild(fresh);
              cell = fresh;
            }
            fxSetText(cell, text);
          });
          cells.slice(texts.length).forEach(cell => cell.remove());
        });
      } },
    { id: 'donut', selector: '.fx-donut', label: 'data.kindDonut', owned: '.fx-donut-data > li b, .fx-donut-data > li span', max: 6,
      write(host, data) {
        fxWriteItems(Array.from(host.querySelectorAll('.fx-donut-data > li')), data.rows, (item, entry) => {
          fxSetText(item.querySelector('b'), entry.label);
          fxSetText(item.querySelector('span'), entry.cells[0] || '0');
        });
      } },
    { id: 'funnel', selector: '.fx-funnel', label: 'data.kindFunnel', owned: ':scope > ol > li b, :scope > ol > li span', max: 6,
      write(host, data) {
        const old = Array.from(host.querySelectorAll(':scope > ol > li')), first = fxFirstStep(old);
        fxNumberSteps(fxWriteItems(old, data.rows, (item, entry) => {
          fxSetText(item.querySelector('b'), entry.label);
          fxSetText(item.querySelector('span'), entry.cells[0] || '0');
        }), first);
      } },
    { id: 'poll', selector: '.fx-poll-list', label: 'data.kindPoll', owned: '.fx-poll .poll-label, .fx-poll .poll-votes', max: 5,
      write(host, data) {
        fxWriteItems(Array.from(host.querySelectorAll(':scope > .fx-poll')), data.rows, (row, entry) => {
          fxSetText(row.querySelector('.poll-label'), entry.label);
          fxSetText(row.querySelector('.poll-votes'), String(Math.max(0, Math.round(parseWrittenNumber(entry.cells[0]).value))));
        });
      } },
    { id: 'line-draw', selector: '.fx-line-draw', label: 'data.kindLineDraw', owned: ':scope > ul > li span, :scope > ul > li b', max: 16,
      write(host, data) {
        fxWriteItems(Array.from(host.querySelectorAll(':scope > ul > li')), data.rows, (item, entry) => {
          fxSetText(item.querySelector('span'), entry.label);
          fxSetText(item.querySelector('b'), entry.cells[0] || '0');
        });
      } },
  ];

  /* ---- Data tables (All slides › Data tables…; the Element tab's "Data table" section) ----
     The window: a tab per table, a spreadsheet-like grid (type, Tab and Enter move, paste from Excel or a CSV file fills
     from the cell), rename, delete, and the elements that use the table. Every change in it is one undo step that also
     writes the numbers of every linked element again. */
  const editorTables = {
    MAX_ROWS: 200, MAX_COLUMNS: 20,
    selected: '',      // the name of the table shown in the window
    focus: null,       // { row, column }: the cell that gets the keyboard after the window is drawn again (row -1: the header)
    quiet: false,      // a cell was typed in: the window is not drawn again (the keyboard stays in it)

    /** The tables of the file: [{ name, columns, rows }], every row as long as the columns (a damaged block gives none). */
    tables(documentNode) {
      const block = (documentNode || editor.model).getElementById('deckTables');
      const data = parseJsonOr(block && block.textContent, {});
      const list = data && Array.isArray(data.tables) ? data.tables : [];
      return list.filter(table => table && typeof table.name === 'string' && Array.isArray(table.columns) && Array.isArray(table.rows)).map(table => {
        const columns = table.columns.map(String);
        return { name: table.name, columns, rows: table.rows.map(row => columns.map((column, at) => (Array.isArray(row) && row[at] !== null && row[at] !== undefined ? String(row[at]) : ''))) };
      });
    },
    /** Writes the tables into the model (the caller makes the undo step). */
    save(tables) {
      const lines = tables.map(table => '  {"name": ' + dataJson(table.name) + ', "columns": ' + dataJson(table.columns) + ', "rows": [' +
        (table.rows.length ? '\n' + table.rows.map(row => '    ' + dataJson(row)).join(',\n') + '\n  ' : '') + ']}');
      writeDataBlock('deckTables', '\n{"tables": [' + (lines.length ? '\n' + lines.join(',\n') + '\n' : '') + ']}\n');
    },
    /** The elements of the slides linked to the table `name`. */
    usersOf(name) { return Array.from(editor.modelStage().querySelectorAll('[data-from-table]')).filter(element => element.getAttribute('data-from-table') === name); },
    kindOf(node) { return DATA_KINDS.find(kind => node.matches(kind.selector)) || null; },

    /** What the element `host` takes from its table: { heading, columns, rows, cut } or { problem } (a sentence for the Element tab). */
    read(host, kind, tables) {
      const name = host.getAttribute('data-from-table');
      const table = tables.find(other => other.name === name);
      if (!table) return { problem: ui('data.missingTable', { name }) };
      const wanted = (host.getAttribute('data-from-column') || '').split('|').map(part => part.trim()).filter(Boolean);
      const columns = kind.many ? (wanted.length ? wanted : table.columns.slice(1)) : wanted.slice(0, 1);
      if (!columns.length) return { problem: ui('data.noColumn') };
      const indexes = columns.map(column => table.columns.indexOf(column));
      const gone = columns.find((column, at) => indexes[at] < 1);
      if (gone !== undefined) return { problem: ui('data.missingColumn', { name: gone, table: name }) };
      let rows = table.rows;
      if (kind.single) {
        const label = host.getAttribute('data-from-row') || '';
        const row = rows.find(other => other[0] === label);
        if (!row) return { problem: ui('data.missingRow', { name: label, table: name }) };
        rows = [row];
      }
      if (!rows.length) return { problem: ui('data.noRows', { table: name }) };
      // a row with a cell that is no number is left out (no "abc%", no 0); in cards that each have their own unit (positional) its card stays as it is
      const isNumeric = row => indexes.every(at => dataIsNumber(row[at]));
      const numeric = rows.filter(isNumeric);
      if (!numeric.length) return { problem: ui('data.noNumber', { table: name }) };
      const used = (kind.positional ? rows : numeric).slice(0, kind.max || rows.length);
      return { heading: table.columns[0], columns, rows: used.map(row => ({ label: row[0], cells: indexes.map(at => row[at]), bad: !isNumeric(row) })), cut: (kind.positional ? rows : numeric).length - used.length, skipped: rows.length - numeric.length };
    },
    /** Writes the numbers of the linked element `host` from its table; gives what was read (with `problem` when it could not). */
    apply(host, tables) {
      const kind = this.kindOf(host);
      if (!kind) return { problem: '' };
      const result = this.read(host, kind, tables);
      if (!result.problem) runSafely('data table: ' + kind.id, () => kind.write(host, result));
      return result;
    },

    /** The lines in All slides: how many tables and blocks there are, and the buttons of their two windows. */
    panelHtml() {
      return '<h4 data-ui="data.panelSection"></h4><p class="editor-note">' + escapeHtml(ui('data.panelNote', { tables: this.tables().length, blocks: editorBlocks.list().length })) + '</p>' +
        '<div class="editor-buttons"><button data-action="data-tables" data-ui="cmd.dataTables"></button><button data-action="block-window" data-ui="cmd.reusableBlocks"></button></div>';
    },

    /* ---- The Element tab ---- */
    /** The linkable element for the selection (itself, the nearest one around it, or the one it holds): { host, kind } or null. */
    hostOf(element) {
      const scene = editorCanvas.scene;
      if (!element || !scene || !scene.contains(element)) return null;
      for (let node = element; node && node !== scene; node = node.parentElement) {
        const kind = this.kindOf(node);
        if (kind && !(kind.single && node.closest('.stats[data-from-table]'))) return { host: node, kind };   // (a number in numbers that follow a table has no table of its own)
      }
      for (const child of element.children) {
        const kind = this.kindOf(child);
        if (kind && !kind.single) return { host: child, kind };
      }
      return null;
    },
    /** The linked element whose table writes `element` (a number, a label or a cell inside a linked chart, list or number), else null. */
    writtenBy(element) {
      const host = element && element.closest ? element.closest('[data-from-table]') : null;
      const kind = host && this.kindOf(host);
      if (!kind || typeof kind.owned !== 'string') return null;
      if (!kind.owned) return host === element ? host : null;
      return Array.from(host.querySelectorAll(kind.owned)).some(node => node === element || node.contains(element) || element.contains(node)) ? host : null;
    },
    /** The "Data table" section: which table and column (or columns, or row) the element reads, Unlink, and the window's button. */
    sectionHtml(element, disabled) {
      const found = this.hostOf(element);
      if (!found) return '';
      const { host, kind } = found, tables = this.tables(), linked = host.getAttribute('data-from-table') || '';
      const option = (value, text, current) => '<option value="' + escapeHtml(value) + '"' + (value === current ? ' selected' : '') + '>' + escapeHtml(text) + '</option>';
      const button = (action, label) => '<button data-action="' + action + '"' + (action === 'data-unlink' ? disabled : '') + ' data-ui="' + label + '"></button>';
      let html = '<h4 data-ui="data.section"></h4>';
      if (!linked && !tables.length) return html + '<p class="editor-note is-tip" data-ui="data.noTables"></p><div class="editor-buttons">' + button('data-tables', 'cmd.dataTables') + '</div>';
      const table = tables.find(other => other.name === linked);
      html += editor.field('data.useTable', '<select data-table-field="table"' + disabled + '>' + option('', ui('data.typedIn'), linked) + tables.map(other => option(other.name, other.name, linked)).join('') +
        (linked && !table ? option(linked, ui('data.missingOption', { name: linked }), linked) : '') + '</select>');
      if (linked && table) {
        const wanted = (host.getAttribute('data-from-column') || '').split('|').filter(Boolean);
        if (kind.many) {
          html += '<div class="editor-field"><span>' + escapeHtml(ui('data.columns')) + '</span>' + table.columns.slice(1).map(column =>
            '<label class="editor-check"><input type="checkbox" data-table-field="columns" value="' + escapeHtml(column) + '"' + disabled + (!wanted.length || wanted.includes(column) ? ' checked' : '') + '><span>' + escapeHtml(column) + '</span></label>').join('') + '</div>';
        } else {
          html += editor.field('data.column', '<select data-table-field="column"' + disabled + '>' + table.columns.slice(1).map(column => option(column, column, wanted[0] || '')).join('') + '</select>');
        }
        if (kind.single) html += editor.field('data.row', '<select data-table-field="row"' + disabled + '>' + table.rows.map(row => option(row[0], row[0], host.getAttribute('data-from-row') || '')).join('') + '</select>');
      }
      if (linked) {
        const result = table ? this.read(host, kind, tables) : { problem: ui('data.missingTable', { name: linked }) };
        if (result.problem) html += '<p class="editor-note is-warning">' + escapeHtml(result.problem) + '</p>';
        else if (result.cut > 0) html += '<p class="editor-note">' + escapeHtml(ui('data.cutRows', { count: result.rows.length })) + '</p>';
        if (!result.problem && result.skipped > 0) html += '<p class="editor-note is-warning">' + escapeHtml(ui('data.skippedRows', { count: result.skipped })) + '</p>';
        html += '<p class="editor-note is-tip">' + escapeHtml(ui('data.fromTable', { name: linked, count: this.usersOf(linked).length })) + '</p>';
      }
      return html + '<div class="editor-buttons">' + button('data-tables', 'data.editTable') + (linked ? button('data-unlink', 'data.unlink') : '') + '</div>';
    },
    /** A field of the section changed: the element is linked (or linked again, or unlinked) and its numbers written, in one undo step. */
    onField(input) {
      const found = this.hostOf(editorCanvas.selected);
      if (!found || editorCanvas.locked() || editorLayers.refuses([found.host])) { editor.renderPanel(); return; }
      const { host, kind } = found, tables = this.tables(), field = input.dataset.tableField;
      let name = host.getAttribute('data-from-table') || '', column = host.getAttribute('data-from-column') || '', row = host.getAttribute('data-from-row') || '';
      if (field === 'table') {
        const previous = name;
        name = input.value;
        const table = tables.find(other => other.name === name);
        if (!table) name = '';
        else if (name !== previous) {
          column = kind.many ? '' : (table.columns.slice(1).includes(column) ? column : table.columns[1] || '');
          row = kind.single ? (table.rows.some(other => other[0] === row) ? row : (table.rows[0] || [''])[0]) : '';
        }
      } else if (field === 'column') column = input.value;
      else if (field === 'row') row = input.value;
      else if (field === 'columns') {
        const boxes = Array.from(editor.element.querySelectorAll('[data-table-field="columns"]'));
        const ticked = boxes.filter(box => box.checked).map(box => box.value);
        if (!ticked.length) { showToast(ui('data.needColumn')); editor.renderPanel(); return; }
        column = ticked.length === boxes.length ? '' : ticked.join('|');
      }
      this.link(host, name, column, row);
    },
    /** Links `host` to a table (or unlinks it: no name) and writes its numbers, as ONE undo step. */
    link(host, name, column, row) {
      editor.nextLabel = ui(name ? 'data.historyLink' : 'data.historyUnlink', { name });
      try {
        editorCanvas.change(() => {
          ['data-from-table', 'data-from-column', 'data-from-row'].forEach(attribute => host.removeAttribute(attribute));
          if (name) {
            host.setAttribute('data-from-table', name);
            if (column) host.setAttribute('data-from-column', column);
            if (row) host.setAttribute('data-from-row', row);
            this.apply(host, this.tables());
          }
          editorCanvas.selected = host;
        }, { rerender: true });
      } finally { editor.nextLabel = null; }
    },
    /** The numbers stay in the element; only the link goes (the form view: the element is named, not selected). */
    unlinkHost(host) {
      if (host && !editorCanvas.locked() && !editorLayers.refuses([host])) this.link(host, '', '', '');
    },
    /** The numbers stay in the element; only the link goes. */
    unlink() {
      const found = this.hostOf(editorCanvas.selected);
      if (found && !editorCanvas.locked() && !editorLayers.refuses([found.host])) this.link(found.host, '', '', '');
    },

    /* ---- Changes to a table: one undo step for the table and every slide that uses it ---- */
    /** One change to the table `name` ('' for none: a new table): `change(table, tables)` edits the copies and may return what it
        renamed or took out ({ columnRenames, rowRenames, removedColumns, removedRows, deleted, created }). The block and every linked
        element are written again inside ONE undo step. False when nothing changed. */
    edit(name, labelKey, vars, change, options) {
      editorCanvas.finishTyping();
      const tables = this.tables(), before = JSON.stringify(tables);
      const table = tables.find(other => other.name === name);
      const info = change(table, tables) || {};
      if (JSON.stringify(tables) === before) return false;
      info.was = name;
      info.table = info.created || (table ? table.name : name);
      const old = JSON.parse(before).find(other => other.name === name);
      if (old && table && !info.deleted && !info.created) this.addLost(info, old, table);   // (a pasted table, typed headers: what is gone is found by comparing)
      editor.nextLabel = ui(labelKey, vars);
      this.quiet = !!(options && options.quiet);
      let unlinked = 0;
      try { editor.edit(() => { this.save(tables); unlinked = this.follow(tables, info); }); } finally { editor.nextLabel = null; this.quiet = false; }
      if (unlinked) showToast(ui('data.unlinkedSome', { count: unlinked }));
      return true;
    },
    /** The linked elements follow a change of their table (renamed, columns or rows renamed or taken out, deleted), then take its numbers.
        The masters of reusable blocks that hold linked elements follow too. Gives how many elements of the slides were unlinked. */
    follow(tables, info) {
      let unlinked = 0;
      const table = tables.find(other => other.name === info.table);
      const mapped = (text, renames, removed) => (text.split('|').map(part => part.trim()).filter(Boolean)
        .map(part => (renames && hasOwn(renames, part) ? renames[part] : part)).filter(part => !(removed || []).includes(part)));
      // one linked element follows the change; false when it was unlinked
      const adjust = (element, onSlides) => {
        const unlink = () => { ['data-from-table', 'data-from-column', 'data-from-row'].forEach(attribute => element.removeAttribute(attribute)); if (onSlides) unlinked++; };
        if (info.deleted || !table) { unlink(); return false; }
        if (info.table !== info.was) element.setAttribute('data-from-table', info.table);
        if (element.hasAttribute('data-from-column')) {
          const names = mapped(element.getAttribute('data-from-column'), info.columnRenames, info.removedColumns);
          if (!names.length) { unlink(); return false; }
          element.setAttribute('data-from-column', names.join('|'));
        }
        if (element.hasAttribute('data-from-row')) {
          const label = element.getAttribute('data-from-row');
          if ((info.removedRows || []).includes(label)) { unlink(); return false; }
          if (info.rowRenames && hasOwn(info.rowRenames, label)) element.setAttribute('data-from-row', info.rowRenames[label]);
        }
        return true;
      };
      const hosts = this.usersOf(info.was);
      hosts.forEach(element => {
        const scene = element.closest('section.scene');
        adjust(element, true);
        if (scene) editor.changedNodes.add(scene);
      });
      hosts.filter(element => element.hasAttribute('data-from-table')).forEach(element => this.apply(element, tables));
      const blocks = editorBlocks.list();
      let masters = false;
      blocks.forEach(entry => {
        if (!entry.html.includes('data-from-table')) return;
        entry.html = editorBlocks.markupEdit(entry.html, content => {
          const inside = Array.from(content.querySelectorAll('[data-from-table]')).filter(element => element.getAttribute('data-from-table') === info.was);
          if (!inside.length) return false;
          inside.filter(element => adjust(element, false)).forEach(element => this.apply(element, tables));
          masters = true;
          return true;
        });
      });
      if (masters) editorBlocks.save(blocks);
      return unlinked;
    },
    /** Adds to `info` the columns and rows of `old` that `now` does not have any more (and that were not renamed): their links go. */
    addLost(info, old, now) {
      const columns = (info.removedColumns || []).slice(), rows = (info.removedRows || []).slice();
      old.columns.slice(1).forEach(column => { if (!now.columns.includes(column) && !hasOwn(info.columnRenames || {}, column) && !columns.includes(column)) columns.push(column); });
      old.rows.forEach(row => { if (row[0] && !now.rows.some(other => other[0] === row[0]) && !hasOwn(info.rowRenames || {}, row[0]) && !rows.includes(row[0])) rows.push(row[0]); });
      if (columns.length) info.removedColumns = columns;
      if (rows.length) info.removedRows = rows;
    },
    /** Which columns and row names got other names between two copies of a table (only when the number of columns or rows is the same). */
    diffRenames(old, now) {
      const info = {};
      if (old.columns.length === now.columns.length) {
        const renames = {};
        old.columns.forEach((column, at) => { if (at && column !== now.columns[at]) renames[column] = now.columns[at]; });
        if (Object.keys(renames).length) info.columnRenames = renames;
      }
      if (old.rows.length === now.rows.length) {
        const renames = {};
        old.rows.forEach((row, at) => { if (row[0] !== now.rows[at][0] && row[0]) renames[row[0]] = now.rows[at][0]; });
        if (Object.keys(renames).length) info.rowRenames = renames;
      }
      return info;
    },
    /** A table or column name: one line, no | (it separates columns in the file), at most 40 letters. */
    cleanName(text) { return String(text || '').replace(/[|\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40); },
    /** A table name nobody has: `wanted`, then "wanted 2", "wanted 3" … */
    freshName(wanted, taken) {
      const base = this.cleanName(wanted) || ui('data.newName');
      let name = base;
      for (let n = 2; taken.some(other => other.toLowerCase() === name.toLowerCase()); n++) name = base + ' ' + n;
      return name;
    },
    /** Every column of the table has its own name (a second "Q1" becomes "Q1 2"), none is empty. */
    uniqueColumns(table) {
      const seen = [];
      table.columns = table.columns.map((column, at) => {
        const name = this.freshName(this.cleanName(column) || ui('data.columnName', { number: at + 1 }), seen);
        seen.push(name);
        return name;
      });
    },
    /** The cells of pasted or typed text as lines of cells: tabs (from Excel), else ; or , (a CSV file; "quoted, text" stays whole). */
    parseText(text) {
      const clean = String(text).replace(/\r\n?/g, '\n').replace(/\n+$/, '');
      if (!clean.trim()) return [];
      const first = clean.split('\n')[0];
      const mark = first.includes('\t') ? '\t' : (first.split(';').length > first.split(',').length ? ';' : ',');
      const rows = [];
      let row = [], cell = '', quoted = false;
      for (let at = 0; at < clean.length; at++) {
        const char = clean[at];
        if (quoted) {
          if (char === '"' && clean[at + 1] === '"') { cell += '"'; at++; } else if (char === '"') quoted = false; else cell += char;
        } else if (char === '"' && !cell) quoted = true;
        else if (char === mark) { row.push(cell.trim()); cell = ''; }
        else if (char === '\n') { row.push(cell.trim()); rows.push(row); row = []; cell = ''; }
        else cell += char;
      }
      row.push(cell.trim());
      rows.push(row);
      return rows;
    },
    /** A table from lines of cells (the first line names the columns), cut to the sizes the window allows; null for nothing. */
    fromLines(lines) {
      const width = Math.min(this.MAX_COLUMNS, Math.max(0, ...lines.map(line => line.length)));
      if (!lines.length || !width) return null;
      const table = { columns: lines[0].concat(new Array(width).fill('')).slice(0, width), rows: lines.slice(1, this.MAX_ROWS + 1).map(line => line.concat(new Array(width).fill('')).slice(0, width)) };
      this.uniqueColumns(table);
      return table;
    },

    /** Slides imported from another file (`other`, its document): the tables and reusable blocks they use come along (also the ones
        their blocks use). A name this file already has for other content gets a new name ("sales (imported)"); the slides and the
        imported masters follow (through the DOM: a name may hold $ or quotes). Inside the import's undo step. */
    bringAlong(slides, other) {
      if (!other) return;
      const holders = (nodes, attribute) => nodes.flatMap(node => [node].concat(Array.from(node.querySelectorAll('[' + attribute + ']')))).filter(node => node.hasAttribute && node.hasAttribute(attribute));
      const ours = this.tables(), theirs = this.tables(other);
      const kept = editorBlocks.list(), foreign = editorBlocks.list(other);
      const tableNames = new Map(), blockNames = new Map();   // the names in the other file -> what they are called here
      // the table `name` of the other file: the same numbers here under any name, or its own name, or a new name; null when the other file has none
      const tableHere = name => {
        if (tableNames.has(name)) return tableNames.get(name);
        const source = theirs.find(table => table.name === name);
        if (!source) { tableNames.set(name, null); return null; }
        const same = table => JSON.stringify([table.columns, table.rows]) === JSON.stringify([source.columns, source.rows]);
        let target = ours.find(same) || null;   // (the same numbers under another name here: use that)
        if (!target && !ours.some(table => table.name === name)) { target = Object.assign({}, source); ours.push(target); }
        if (!target) { target = Object.assign({}, source, { name: this.freshName(name + ' (' + ui('data.imported') + ')', ours.map(table => table.name)) }); ours.push(target); }
        tableNames.set(name, target.name);
        return target.name;
      };
      // the block `name` of the other file: here under the same name (same master), its own name, or a new name; its master follows the names of here
      const blockHere = name => {
        if (blockNames.has(name)) return blockNames.get(name);
        const source = foreign.find(entry => entry.name === name);
        if (!source) { blockNames.set(name, null); return null; }
        blockNames.set(name, name);   // (a block that holds itself stops here)
        const markupFor = wanted => editorBlocks.markupEdit(source.html, content => {
          holders(Array.from(content.children), 'data-from-table').forEach(node => { const target = tableHere(node.getAttribute('data-from-table')); if (target !== null) node.setAttribute('data-from-table', target); });
          holders(Array.from(content.children), 'data-block').forEach(node => {
            if (node === content.firstElementChild) { node.setAttribute('data-block', wanted); return; }
            const target = blockHere(node.getAttribute('data-block'));
            if (target !== null) node.setAttribute('data-block', target);
          });
          return true;
        });
        let target = kept.find(entry => entry.name === name && entry.html === markupFor(name));
        if (!target && !kept.some(entry => entry.name === name)) { target = Object.assign({}, source, { html: markupFor(name) }); kept.push(target); }
        if (!target) {
          const fresh = this.freshName(name + ' (' + ui('data.imported') + ')', kept.map(entry => entry.name));
          target = Object.assign({}, source, { name: fresh, html: markupFor(fresh) });
          kept.push(target);
        }
        blockNames.set(name, target.name);
        return target.name;
      };
      holders(slides, 'data-from-table').forEach(node => { const target = tableHere(node.getAttribute('data-from-table')); if (target !== null) node.setAttribute('data-from-table', target); });
      holders(slides, 'data-block').forEach(node => { const target = blockHere(node.getAttribute('data-block')); if (target !== null) node.setAttribute('data-block', target); });
      this.save(ours);
      editorBlocks.save(kept);
    },

    /* ---- The window ---- */
    isOpen() { return !!editor.element && !editor.element.querySelector('.editor-dialog').hidden && !!editor.element.querySelector('.editor-dialog .data-box'); },
    open(name) {
      editorCanvas.finishTyping();
      if (name) this.selected = name;
      editor.openDialog(ui('data.title'), { done: true });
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
      let html = '<p class="editor-note">' + escapeHtml(ui('data.windowNote')) + '</p><div class="data-tabs" role="tablist">' +
        tables.map(other => '<button type="button" role="tab" data-dt-pick="' + escapeHtml(other.name) + '" aria-selected="' + (other === table) + '"><b>' + escapeHtml(other.name) + '</b><small>' +
          escapeHtml(ui('data.size', { rows: other.rows.length, columns: other.columns.length - 1 })) + '</small></button>').join('') + button('new', 'data.newTable') + '</div>';
      if (table) {
        const cellInput = (row, column, value) => '<input data-dt-cell data-r="' + row + '" data-c="' + column + '" value="' + escapeHtml(value) + '" aria-label="' + escapeHtml(table.columns[column] + ' ' + (row + 1)) + '">';
        html += '<div class="data-head"><label class="editor-field"><span>' + escapeHtml(ui('data.name')) + '</span><input data-dt-name maxlength="40" value="' + escapeHtml(table.name) + '"></label>' +
          '<span class="editor-buttons">' + button('add-row', 'data.addRow') + button('add-column', 'data.addColumn') + button('delete', 'data.deleteTable') + '</span></div>' +
          '<div class="data-grid-wrap"><table class="data-grid"><thead><tr><th class="data-corner" aria-hidden="true"></th>' +
          table.columns.map((column, at) => '<th><div class="data-colhead"><input data-dt-col="' + at + '" value="' + escapeHtml(column) + '" aria-label="' + escapeHtml(ui('data.columnLabel', { number: at + 1 })) + '">' +
            (at > 0 ? '<button type="button" data-dt-act="delete-column" data-c="' + at + '" title="' + escapeHtml(ui('data.deleteColumn')) + '" aria-label="' + escapeHtml(ui('data.deleteColumn') + ': ' + column) + '">×</button>' : '') + '</div></th>').join('') + '</tr></thead><tbody>' +
          table.rows.map((row, at) => '<tr><th class="data-rownum"><button type="button" data-dt-act="delete-row" data-r="' + at + '" title="' + escapeHtml(ui('data.deleteRow')) + '" aria-label="' + escapeHtml(ui('data.deleteRow') + ': ' + (row[0] || at + 1)) + '">×</button></th>' +
            row.map((value, column) => '<td>' + cellInput(at, column, value) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>' +
          '<div class="data-uses-box">' + this.usesHtml(table) + '</div>';
      } else html += '<p class="editor-note is-tip">' + escapeHtml(ui('data.empty')) + '</p>';
      html += '<details class="data-paste"' + (table ? '' : ' open') + '><summary>' + escapeHtml(ui('data.pasteTitle')) + '</summary><p class="editor-note">' + escapeHtml(ui('data.pasteNote')) + '</p>' +
        '<textarea rows="5" data-dt-paste spellcheck="false" aria-label="' + escapeHtml(ui('data.pasteTitle')) + '"></textarea><div class="editor-buttons">' +
        (table ? button('paste-replace', 'data.pasteReplace') : '') + button('paste-new', 'data.pasteNew') + '</div></details>';
      const box = document.createElement('div');
      box.className = 'data-box';
      box.innerHTML = html;
      box.addEventListener('click', event => runSafely('data tables', () => this.onClick(event)));
      box.addEventListener('change', event => runSafely('data tables', () => this.onChange(event)));
      box.addEventListener('paste', event => runSafely('data tables', () => this.onPaste(event)));
      box.addEventListener('keydown', event => runSafely('data tables', () => this.onKey(event)));
      grid.replaceChildren(box);
      this.flagCells();
      const at = this.focus;
      this.focus = null;
      const target = at && box.querySelector(at.row < 0 ? '[data-dt-col="' + at.column + '"]' : '[data-dt-cell][data-r="' + at.row + '"][data-c="' + at.column + '"]');
      if (target) { target.focus({ preventScroll: false }); target.select(); }
    },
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
      if (kind === 'new') {
        const created = this.freshName(ui('data.newName'), this.tables().map(table => table.name));
        this.edit('', 'data.historyNew', { name: created }, (table, tables) => {
          tables.push({ name: created, columns: [ui('data.labelColumn'), ui('data.valueColumn')], rows: [['A', '10'], ['B', '20'], ['C', '30']] });
          return { created };
        });
        this.selected = created;
        this.focus = { row: 0, column: 0 };
        this.render();
      } else if (kind === 'delete') {
        const uses = this.usersOf(name).length;
        if (!askToConfirm(ui(uses ? 'data.confirmDeleteUsed' : 'data.confirmDelete', { name, count: uses }))) return;
        this.edit(name, 'data.historyDelete', { name }, (table, tables) => { tables.splice(tables.indexOf(table), 1); return { deleted: true }; });
        this.selected = '';
        this.render();
      } else if (kind === 'add-row') {
        const rows = (this.current() || { rows: [] }).rows.length;
        if (rows >= this.MAX_ROWS) { showToast(ui('data.tooManyRows', { max: this.MAX_ROWS })); return; }
        this.focus = { row: rows, column: 0 };
        this.edit(name, 'data.historyAddRow', { name }, table => { table.rows.push(table.columns.map(() => '')); });
      } else if (kind === 'add-column') {
        const columns = (this.current() || { columns: [] }).columns.length;
        if (columns >= this.MAX_COLUMNS) { showToast(ui('data.tooManyColumns', { max: this.MAX_COLUMNS })); return; }
        this.focus = { row: -1, column: columns };
        this.edit(name, 'data.historyAddColumn', { name }, table => {
          table.columns.push(this.freshName(ui('data.columnName', { number: table.columns.length + 1 }), table.columns));
          table.rows.forEach(row => row.push(''));
        });
      } else if (kind === 'delete-row') {
        this.edit(name, 'data.historyDeleteRow', { name }, table => { const label = table.rows[at][0]; table.rows.splice(at, 1); return { removedRows: [label] }; });
      } else if (kind === 'delete-column') {
        const table = this.current();
        if (!table || table.columns.length <= 2) { showToast(ui('data.keepColumn')); return; }
        this.edit(name, 'data.historyDeleteColumn', { name }, table2 => { const removed = table2.columns[column]; table2.columns.splice(column, 1); table2.rows.forEach(row => row.splice(column, 1)); return { removedColumns: [removed] }; });
      } else if (kind === 'paste-replace' || kind === 'paste-new') {
        const lines = this.parseText(editor.element.querySelector('[data-dt-paste]').value);
        const made = this.fromLines(lines);
        if (!made) { showToast(ui('data.pasteEmpty')); return; }
        if (kind === 'paste-replace') this.edit(name, 'data.historyPaste', { name }, table => { Object.assign(table, made); return {}; });
        else {
          const created = this.freshName(ui('data.pastedName'), this.tables().map(table => table.name));
          this.edit('', 'data.historyNew', { name: created }, (table, tables) => { tables.push(Object.assign({ name: created }, made)); return { created }; });
          this.selected = created;
        }
        this.render();
      }
    },
    onChange(event) {
      const input = event.target;
      const name = this.selected, table = this.current();
      if (!table) return;
      if (input.matches('[data-dt-name]')) {
        const wanted = this.cleanName(input.value);
        const taken = this.tables().filter(other => other.name !== name).map(other => other.name);
        if (!wanted || taken.some(other => other.toLowerCase() === wanted.toLowerCase())) { showToast(ui(wanted ? 'data.nameTaken' : 'data.nameEmpty', { name: wanted })); input.value = name; return; }
        this.selected = wanted;
        this.edit(name, 'data.historyRename', { name, to: wanted }, current => { current.name = wanted; });
        this.render();
      } else if (input.matches('[data-dt-col]')) {
        const at = Number(input.dataset.dtCol);
        this.edit(name, 'data.historyColumn', { name }, (current, tables) => {
          const old = JSON.parse(JSON.stringify(current));
          current.columns[at] = input.value;
          this.uniqueColumns(current);
          input.value = current.columns[at];
          return this.diffRenames(old, current);
        }, { quiet: true });
      } else if (input.matches('[data-dt-cell]')) {
        const row = Number(input.dataset.r), column = Number(input.dataset.c);
        this.edit(name, 'data.historyCell', { name }, current => {
          const old = JSON.parse(JSON.stringify(current));
          current.rows[row][column] = input.value.trim();
          return column === 0 ? this.diffRenames(old, current) : {};
        }, { quiet: true });
      }
    },
    onKey(event) {
      if (event.key !== 'Enter' || !event.target.matches('[data-dt-cell], [data-dt-col]')) return;
      event.preventDefault();
      const header = event.target.matches('[data-dt-col]');
      const row = header ? -1 : Number(event.target.dataset.r), column = Number(header ? event.target.dataset.dtCol : event.target.dataset.c);
      const next = editor.element.querySelector('.data-box [data-dt-cell][data-r="' + (row + 1) + '"][data-c="' + column + '"]');
      if (next) next.focus(); else event.target.blur();   // (the one below, written first by its change; the last row stays)
      if (next) next.select();
    },
    /** Pasted cells (several, from Excel or a CSV file) fill the grid from the cell they are pasted into (one undo step). */
    onPaste(event) {
      const input = event.target.closest('[data-dt-cell], [data-dt-col]');
      if (!input) return;
      const text = (event.clipboardData || window.clipboardData).getData('text');
      if (!/[\t\n]/.test(text.replace(/\n+$/, ''))) return;   // (one value: the field takes it as usual)
      event.preventDefault();
      const lines = this.parseText(text);
      if (!lines.length) return;
      const header = input.matches('[data-dt-col]');
      const row0 = header ? -1 : Number(input.dataset.r), column0 = Number(header ? input.dataset.dtCol : input.dataset.c);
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
        return this.diffRenames(old, current);
      });
      this.focus = { row: Math.max(row0, 0), column: column0 };
      this.render();
    },
  };

  /* ---- Reusable blocks (Make reusable, Insert › Reusable block…, the Element tab's "Reusable block" section) ----
     The master of a block is stored in the BLOCKS block; the instances are elements with data-block="name" on the slides.
     Update all writes the selected instance over the others (one undo step), Detach makes one independent. */
  const editorBlocks = {
    OWN_STYLE: ['--x', '--y', '--order'],   // what an instance keeps for itself (its place and its order of appearing) …
    OWN_ATTRIBUTES: ['id', 'data-morph', 'data-reveal-effect', 'data-reveal-step', 'data-editor-locked', 'data-editor-hidden', 'data-editor-name'],   // … its id, glide name, click effect and step, and layer marks
    opened: '',        // the block whose master is being edited in the window ('' none)

    /** The blocks of the file: [{ name, html, own }]. */
    list(documentNode) {
      const block = (documentNode || editor.model).getElementById('deckBlocks');
      const data = parseJsonOr(block && block.textContent, {});
      const list = data && Array.isArray(data.blocks) ? data.blocks : [];
      return list.filter(entry => entry && typeof entry.name === 'string' && typeof entry.html === 'string').map(entry => ({ name: entry.name, html: entry.html, own: entry.own && typeof entry.own === 'object' ? entry.own : {} }));
    },
    /** Writes the blocks into the model (the caller makes the undo step). */
    save(list) {
      writeDataBlock('deckBlocks', '\n{"blocks": [' + (list.length ? '\n' + list.map(entry => '  ' + dataJson({ name: entry.name, own: entry.own, html: entry.html })).join(',\n') + '\n' : '') + ']}\n');
    },
    /** The instances of the block `name` on the slides. */
    usesOf(name) { return Array.from(editor.modelStage().querySelectorAll('[data-block]')).filter(element => element.getAttribute('data-block') === name); },
    /** The instance for the selection: the selected element or the one around it that has data-block. */
    instanceOf(element) {
      const scene = editorCanvas.scene;
      const node = element && scene && scene.contains(element) ? element.closest('[data-block]') : null;
      return node && node !== scene ? node : null;
    },
    /** A model-ready copy of a canvas element (the editor's marks and what the script draws taken out). */
    cleanOf(element) {
      element.setAttribute('data-editor-pick', '');
      let copy = null;
      try { copy = editorCanvas.cleanCopy().querySelector('[data-editor-pick]'); } finally { element.removeAttribute('data-editor-pick'); }
      if (copy) copy.removeAttribute('data-editor-pick');
      return copy;
    },
    /** The master of an element: { html, own } with no ids, no glide name and nothing of its own place. */
    masterOf(element, name) {
      const copy = this.cleanOf(element);
      if (!copy) return null;
      copy.classList.remove('is-editor-selected');
      editorCode.carryRules(copy);   // the element's own rules (Code tab) ride along in the master as <style data-carried-css>
      editorLayers.unmark(copy);
      const own = {};
      ['--x', '--y'].forEach(property => { if (copy.style.getPropertyValue(property)) own[property] = copy.style.getPropertyValue(property); });
      this.stripOwn(copy);
      if (!copy.getAttribute('style')) copy.removeAttribute('style');
      if (!copy.getAttribute('class')) copy.removeAttribute('class');
      copy.setAttribute('data-block', name);
      return { html: copy.outerHTML, own };
    },
    /** Takes out of a master what belongs to each use: ids and glide names (inside too), and on the element itself its place,
        order, click and layer marks (the master keeps no id: two uses on one slide would share it). */
    stripOwn(copy) {
      [copy].concat(Array.from(copy.querySelectorAll('[id]'))).forEach(node => node.removeAttribute('id'));
      [copy].concat(Array.from(copy.querySelectorAll('[data-morph]'))).forEach(node => node.removeAttribute('data-morph'));
      editorReview.stripIds(copy);   // (a master carries no review ids)
      this.OWN_STYLE.forEach(property => copy.style.removeProperty(property));
      this.OWN_ATTRIBUTES.forEach(attribute => copy.removeAttribute(attribute));
    },
    /** The markup of a master changed through the DOM (never by text replacing: a name may hold $ or quotes). `work(content)` gets
        the parsed markup and says whether it changed anything; gives the new markup (the same text when nothing changed). */
    markupEdit(html, work) {
      const holder = editor.model.createElement('template');
      holder.innerHTML = html;
      return work(holder.content) ? holder.innerHTML : html;
    },
    /** A new element from a block's master. `old`: the instance it takes the place of (its own place, order and marks carry over);
        none: a new instance (the place of the original, the order after the others). */
    instantiate(entry, old) {
      const holder = (old ? old.ownerDocument : document).createElement('template');
      holder.innerHTML = entry.html;
      const element = holder.content.firstElementChild;
      if (!element) return null;
      element.setAttribute('data-block', entry.name);
      editorReview.stripIds(element);   // (a use written from the master gets new review ids)
      if (old) {
        this.OWN_STYLE.forEach(property => { if (old.style.getPropertyValue(property)) element.style.setProperty(property, old.style.getPropertyValue(property)); else element.style.removeProperty(property); });
        this.OWN_ATTRIBUTES.forEach(attribute => { if (old.hasAttribute(attribute)) element.setAttribute(attribute, old.getAttribute(attribute)); else element.removeAttribute(attribute); });
        element.classList.toggle('reveal', old.classList.contains('reveal'));   // (each use keeps its own way of appearing: with the slide, on a click, or always)
        if (element.hasAttribute('data-reveal-step')) { element.classList.remove('reveal'); element.style.removeProperty('--order'); }   // (a click and the rise-in never both)
        if (!element.getAttribute('class')) element.removeAttribute('class');
        if (!element.getAttribute('style')) element.removeAttribute('style');
      } else {
        Object.keys(entry.own).forEach(property => element.style.setProperty(property, entry.own[property]));
      }
      return element;
    },
    /** Every instance of the block is written again from its master (in the model); gives how many. */
    rewrite(entry) {
      let count = 0;
      const scenes = new Set();
      this.usesOf(entry.name).forEach(old => {
        if (!old.isConnected) return;   // (inside an instance that was replaced just before)
        const fresh = this.instantiate(entry, old);
        if (!fresh) return;
        old.replaceWith(fresh);
        const scene = fresh.closest('section.scene');
        if (scene) { editor.changedNodes.add(scene); scenes.add(scene); this.adoptRules(fresh, scene, entry.name); }   // (its rules become the slide's own)
        this.keepInnerMarks(old, fresh);
        count++;
      });
      scenes.forEach(scene => this.dropUnusedRules(scene));
      return count;
    },
    /** The ids and glide names inside a use stay with it: the same place in the new element takes them (when its parts are the same tags). */
    keepInnerMarks(old, fresh) {
      const was = Array.from(old.querySelectorAll('*')), now = Array.from(fresh.querySelectorAll('*'));
      this.keepReviewIds(old, fresh, was, now);
      if (was.length !== now.length || was.some((node, at) => node.tagName !== now[at].tagName)) return;
      was.forEach((node, at) => ['id', 'data-morph'].forEach(attribute => { if (node.hasAttribute(attribute)) now[at].setAttribute(attribute, node.getAttribute(attribute)); }));
    },
    /** The review ids (data-rid) of a use stay with it (round 31B): the element itself, and each part that is still there: the same place when the
        parts are the same tags, else the same tag with the same words, in order (a part the master added or dropped does not shift the others). */
    keepReviewIds(old, fresh, was, now) {
      if (old.hasAttribute('data-rid')) fresh.setAttribute('data-rid', old.getAttribute('data-rid'));
      const words = node => (node.textContent || '').replace(/\s+/g, ' ').trim() + '|' + (node.getAttribute('data-asset') || node.getAttribute('src') || '');
      const same = was.length === now.length && was.every((node, at) => node.tagName === now[at].tagName);
      let from = 0;
      now.forEach((node, at) => {
        let found = -1;
        if (same) found = at;
        else for (let index = from; index < was.length; index++) if (was[index].tagName === node.tagName && words(was[index]) === words(node)) { found = index; break; }
        if (found < 0) return;
        from = found + 1;
        if (was[found].hasAttribute('data-rid')) node.setAttribute('data-rid', was[found].getAttribute('data-rid'));
      });
    },
    /** The rules a master carries (<style data-carried-css>) become the slide's own rules block under the same name (the uses of a block
        on one slide share it); a name the slide already uses for something else gets a new one. */
    adoptRules(node, scene, blockName) {
      Array.from(node.querySelectorAll('style[data-carried-css]')).forEach(carried => {
        const id = carried.getAttribute('data-carried-css');
        const sameBlock = '[data-block="' + CSS.escape(blockName) + '"]';
        const taken = Array.from(scene.querySelectorAll('[data-css]')).some(element => element.getAttribute('data-css') === id && !node.contains(element) && !element.closest(sameBlock));
        let name = id, text = carried.textContent;
        if (taken) {
          name = editorCode.newCssId();
          [node].concat(Array.from(node.querySelectorAll('[data-css]'))).forEach(element => { if (element.getAttribute('data-css') === id) element.setAttribute('data-css', name); });
          text = text.split('[data-css="' + id + '"]').join('[data-css="' + name + '"]');
        }
        carried.remove();
        let block = Array.from(scene.querySelectorAll(':scope > style[data-element-css]')).find(item => item.getAttribute('data-element-css') === name);
        if (!block) { block = scene.ownerDocument.createElement('style'); block.setAttribute('data-element-css', name); scene.appendChild(block); }
        block.textContent = text;
      });
    },
    /** The rules blocks of a slide whose element is gone (the use was written again under a new name) go too. */
    dropUnusedRules(scene) {
      scene.querySelectorAll(':scope > style[data-element-css]').forEach(block => { if (!scene.querySelector('[data-css="' + CSS.escape(block.getAttribute('data-element-css')) + '"]')) block.remove(); });
    },
    /** Masters that hold a use of the block `entry` (a block inside a block) are written again from it. */
    rewriteMasters(entry, list) {
      list.forEach(other => {
        if (other === entry || !other.html.includes('data-block')) return;
        other.html = this.markupEdit(other.html, content => {
          let changed = false;
          content.querySelectorAll('[data-block]').forEach(node => {
            if (node.getAttribute('data-block') !== entry.name || node === content.firstElementChild) return;
            const fresh = this.instantiate(entry, node);
            if (!fresh) return;
            node.replaceWith(fresh);
            this.keepInnerMarks(node, fresh);
            changed = true;
          });
          if (changed) this.dropCarriedRules(content.firstElementChild);
          return changed;
        });
      });
    },
    /** In a master: the carried rules of an element that is not in it any more go. */
    dropCarriedRules(root) {
      if (!root) return;
      root.querySelectorAll('style[data-carried-css]').forEach(block => {
        const id = block.getAttribute('data-carried-css');
        const holder = [root].concat(Array.from(root.querySelectorAll('[data-css]'))).some(node => node.getAttribute('data-css') === id);
        if (!holder) block.remove();
      });
    },
    /** A picture the masters use is now under another name (Pictures and media: merge, replace everywhere); gives how many masters changed. */
    repointAssets(from, to) {
      if (from === to) return 0;
      const list = this.list();
      let count = 0;
      list.forEach(entry => {
        if (!entry.html.includes(from)) return;
        entry.html = this.markupEdit(entry.html, content => {
          let changed = false;
          content.querySelectorAll('[data-asset], [data-asset-poster], [data-asset-background]').forEach(node => ['data-asset', 'data-asset-poster', 'data-asset-background'].forEach(attribute => {
            if (node.getAttribute(attribute) === from) { node.setAttribute(attribute, to); changed = true; }
          }));
          if (changed) count++;
          return changed;
        });
      });
      if (count) this.save(list);
      return count;
    },
    /** ONE undo step on the model named `labelKey`: `work` changes the blocks and the slides; the slide is drawn again with the same element selected. */
    edit(labelKey, vars, work) {
      editorCanvas.finishTyping();
      const instance = this.instanceOf(editorCanvas.selected);
      editorCanvas.selectedPath = instance ? editorCanvas.pathOf(instance) : (editorCanvas.selected ? editorCanvas.pathOf(editorCanvas.selected) : null);
      editor.nextLabel = ui(labelKey, vars);
      try { editor.edit(work); } finally { editor.nextLabel = null; }
    },

    /* ---- The commands ---- */
    /** Make reusable: the selected element becomes the master of a new block and its first instance. */
    make() {
      const element = editorCanvas.selected;
      if (!element || editorCanvas.locked() || editorLayers.refuses([element])) return;
      if (this.instanceOf(element)) { showToast(ui('block.alreadyOne')); return; }
      if (editorTools.group.length > 1) { showToast(ui('block.groupFirst')); return; }
      editorCanvas.finishTyping();
      const list = this.list();
      const own = editorLayers.cleanName(element.getAttribute('data-editor-name')) || editorTools.labelOf(element).replace(/[“”]/g, '');
      const name = editorTables.freshName(own.length > 24 ? own.slice(0, 24) : own || ui('block.newName'), list.map(entry => entry.name));
      const master = this.masterOf(element, name);
      if (!master) return;
      editor.nextLabel = ui('block.historyMake', { name });
      try {
        editorCanvas.change(() => {
          list.push({ name, html: master.html, own: master.own });
          this.save(list);
          element.setAttribute('data-block', name);
          editorCanvas.selected = element;
        }, { rerender: true });
      } finally { editor.nextLabel = null; }
      editor.panelTab = 'element';
      editor.renderPanel();
      showToast(ui('block.made', { name }));
    },
    /** Update all: the selected instance (with the changes made to it) becomes the master; every other instance follows. */
    updateAll() {
      editorCanvas.finishTyping();
      const instance = this.instanceOf(editorCanvas.selected);
      if (!instance) { showToast(ui('block.notOne')); return; }
      if (editorCanvas.locked()) return;
      const name = instance.getAttribute('data-block'), list = this.list(), entry = list.find(other => other.name === name);
      const master = this.masterOf(instance, name);
      if (!master) return;
      if (entry) { entry.html = master.html; } else list.push({ name, html: master.html, own: master.own });
      const target = entry || list[list.length - 1];
      let count = 0;
      this.edit('block.historyUpdate', { name }, () => { this.rewriteMasters(target, list); this.save(list); count = this.rewrite(target); });
      showToast(ui('block.updated', { name, count }));
    },
    /** Detach: the selected instance is an ordinary element again. */
    detach() {
      const instance = this.instanceOf(editorCanvas.selected);
      if (!instance) { showToast(ui('block.notOne')); return; }
      if (editorCanvas.locked() || editorLayers.refuses([instance])) return;
      const name = instance.getAttribute('data-block');
      editor.nextLabel = ui('block.historyDetach', { name });
      try { editorCanvas.change(() => { instance.removeAttribute('data-block'); editorCanvas.selected = instance; }, { rerender: true }); } finally { editor.nextLabel = null; }
    },
    /** Insert: a new instance of the block `name` on the slide (after the selected element, or free where the master was). */
    insert(name) {
      const entry = this.list().find(other => other.name === name);
      if (!entry || editorCanvas.locked()) return;
      const probe = this.instantiate(entry, null);
      if (!probe) return;
      const free = probe.classList.contains('is-free');
      const anchor = free ? null : editorCanvas.insertAnchor();
      if (!free && editorLayers.refusesInto(anchor, false)) return;
      editor.closeDialog();
      editor.nextLabel = ui('block.historyInsert', { name });
      try {
        editorCanvas.change(() => {
          const block = this.instantiate(entry, null);
          if (block.classList.contains('reveal')) block.style.setProperty('--order', String(editorCanvas.nextOrder()));
          editorCanvas.placeBlock(block, free ? null : editorCanvas.insertAnchor());
          this.adoptRules(block, editorCanvas.scene, entry.name);   // (the master's own rules become this slide's)
          resolveAssets(block, editor.modelAssets());
          if (free) editorTools.moveOffOthers(block);
          editorCanvas.selected = block;
        }, { rerender: true });
      } finally { editor.nextLabel = null; }
      editor.panelTab = 'element';
      editor.renderPanel();
    },

    /* ---- The Element tab ---- */
    /** The "Reusable block" section: the block's name and uses, Update all and Detach; or the Make reusable button. */
    sectionHtml(element, disabled) {
      if (!element || element === editorCanvas.scene) return '';
      const instance = this.instanceOf(element);
      const button = (action, label, tip) => '<button data-action="' + action + '"' + disabled + ' data-ui="' + label + '"' + (tip ? ' data-ui-title="' + tip + '"' : '') + '></button>';
      if (!instance) return '<h4 data-ui="block.section"></h4><div class="editor-buttons">' + button('block-make', 'block.make', 'block.makeTip') + '</div>';
      const name = instance.getAttribute('data-block'), known = this.list().some(entry => entry.name === name);
      return '<h4 data-ui="block.section"></h4><p class="editor-note">' + escapeHtml(ui(known ? 'block.reusable' : 'block.unknown', { name, count: this.usesOf(name).length })) + '</p>' +
        (instance !== element ? '<p class="editor-note is-tip">' + escapeHtml(ui('block.partOf')) + '</p>' : '') +
        '<div class="editor-buttons">' + button('block-update', 'block.update', 'block.updateTip') + button('block-detach', 'block.detach', 'block.detachTip') + button('block-window', 'block.manage') + '</div>';
    },

    /* ---- The window ---- */
    isOpen() { return !!editor.element && !editor.element.querySelector('.editor-dialog').hidden && !!editor.element.querySelector('.editor-dialog .block-box'); },
    open() {
      editorCanvas.finishTyping();
      this.opened = '';
      editor.openDialog(ui('block.title'), { done: true });
      this.render();
    },
    /** The words of a master, for its line in the window. */
    excerptOf(entry) {
      const holder = document.createElement('template');
      holder.innerHTML = entry.html;
      holder.content.querySelectorAll('style').forEach(rules => rules.remove());   // (carried rules are no words)
      const text = (holder.content.textContent || '').replace(/\s+/g, ' ').trim();
      return text.length > 70 ? text.slice(0, 69) + '…' : text;
    },
    /** Draws the window: a line per block (uses, Insert here, Edit master, Rename, Delete), and the master's HTML when it is being edited. */
    render() {
      const grid = editor.element.querySelector('.editor-dialog .editor-template-grid');
      const list = this.list();
      const row = entry => {
        const uses = this.usesOf(entry.name).length, nameAttribute = escapeHtml(entry.name);
        return '<li class="block-row" data-block-name="' + nameAttribute + '"><label class="editor-field"><span>' + escapeHtml(ui('block.name')) + '</span><input data-bl-name maxlength="40" value="' + nameAttribute + '"></label>' +
          '<small>' + escapeHtml(ui(uses === 1 ? 'block.useOne' : 'block.useMany', { count: uses })) + (this.excerptOf(entry) ? ' · ' + escapeHtml(this.excerptOf(entry)) : '') + '</small>' +
          '<span class="editor-buttons"><button type="button" data-bl-act="insert">' + escapeHtml(ui('block.insertHere')) + '</button><button type="button" data-bl-act="master">' + escapeHtml(ui('block.editMaster')) + '</button>' +
          '<button type="button" data-bl-act="delete">' + escapeHtml(ui('block.delete')) + '</button></span>' +
          (this.opened === entry.name ? '<div class="block-master"><p class="editor-note">' + escapeHtml(ui('block.masterNote')) + '</p><textarea rows="8" spellcheck="false" data-bl-html aria-label="' + escapeHtml(ui('block.editMaster')) + '">' + escapeHtml(entry.html) + '</textarea>' +
            '<div class="editor-buttons"><button type="button" data-bl-act="apply" class="is-primary">' + escapeHtml(ui('block.applyMaster')) + '</button><button type="button" data-bl-act="cancel">' + escapeHtml(ui('editor.cancel')) + '</button></div></div>' : '') + '</li>';
      };
      const box = document.createElement('div');
      box.className = 'block-box';
      box.innerHTML = '<p class="editor-note">' + escapeHtml(ui('block.windowNote')) + '</p>' + (list.length ? '<ul class="block-list">' + list.map(row).join('') + '</ul>' : '<p class="editor-note is-tip">' + escapeHtml(ui('block.empty')) + '</p>');
      box.addEventListener('click', event => runSafely('reusable blocks', () => this.onClick(event)));
      box.addEventListener('change', event => runSafely('reusable blocks', () => this.onChange(event)));
      grid.replaceChildren(box);
    },
    onClick(event) {
      const act = event.target.closest('[data-bl-act]');
      if (!act) return;
      const name = act.closest('[data-block-name]').getAttribute('data-block-name'), kind = act.dataset.blAct;
      if (kind === 'insert') this.insert(name);
      else if (kind === 'master') { this.opened = this.opened === name ? '' : name; this.render(); }
      else if (kind === 'cancel') { this.opened = ''; this.render(); }
      else if (kind === 'apply') this.applyMaster(name, act.closest('.block-row').querySelector('[data-bl-html]').value);
      else if (kind === 'delete') {
        const uses = this.usesOf(name).length;
        if (!askToConfirm(ui('block.confirmDelete', { name, count: uses }))) return;
        this.edit('block.historyDelete', { name }, () => {
          this.usesOf(name).forEach(element => { element.removeAttribute('data-block'); const scene = element.closest('section.scene'); if (scene) editor.changedNodes.add(scene); });
          this.save(this.list().filter(entry => entry.name !== name).map(entry => Object.assign(entry, { html: this.markupEdit(entry.html, content => {   // (a block inside another master is an ordinary element now)
            const inside = Array.from(content.querySelectorAll('[data-block]')).filter(node => node.getAttribute('data-block') === name);
            inside.forEach(node => node.removeAttribute('data-block'));
            return inside.length > 0;
          }) })));
        });
        this.render();
      }
    },
    onChange(event) {
      const input = event.target;
      if (!input.matches('[data-bl-name]')) return;
      const name = input.closest('[data-block-name]').getAttribute('data-block-name');
      const wanted = editorTables.cleanName(input.value);
      const list = this.list();
      if (!wanted || list.some(entry => entry.name !== name && entry.name.toLowerCase() === wanted.toLowerCase())) { showToast(ui(wanted ? 'data.nameTaken' : 'data.nameEmpty', { name: wanted })); input.value = name; return; }
      if (wanted === name) return;
      this.edit('block.historyRename', { name, to: wanted }, () => {
        const all = this.list();
        all.forEach(other => {   // (the master's own name, and the name of a block inside another master: through the DOM, so a $ or quote in a name is safe)
          if (other.name === name) other.name = wanted;
          other.html = this.markupEdit(other.html, content => {
            const named = Array.from(content.querySelectorAll('[data-block]')).filter(node => node.getAttribute('data-block') === name);
            named.forEach(node => node.setAttribute('data-block', wanted));
            return named.length > 0;
          });
        });
        this.usesOf(name).forEach(element => { element.setAttribute('data-block', wanted); const scene = element.closest('section.scene'); if (scene) editor.changedNodes.add(scene); });
        this.save(all);
      });
      this.render();
    },
    /** The master's HTML from the window: one element; every instance is written again from it (one undo step). */
    applyMaster(name, html) {
      const holder = editor.model.createElement('template');
      holder.innerHTML = html;
      if (holder.content.children.length !== 1 || holder.content.firstElementChild.matches('section, script, style')) { showToast(ui('block.masterOne')); return; }
      const element = holder.content.firstElementChild;
      element.setAttribute('data-block', name);
      const own = {};
      ['--x', '--y'].forEach(property => { if (element.style.getPropertyValue(property)) own[property] = element.style.getPropertyValue(property); });
      this.stripOwn(element);   // (no ids or glide names in a master, as in Make reusable)
      if (!element.getAttribute('style')) element.removeAttribute('style');
      let count = 0;
      this.edit('block.historyMaster', { name }, () => {
        const list = this.list();
        const entry = list.find(other => other.name === name);
        if (!entry) return;
        entry.html = element.outerHTML;
        if (Object.keys(own).length) entry.own = own;
        this.rewriteMasters(entry, list);
        this.save(list);
        count = this.rewrite(entry);
      });
      this.opened = '';
      this.render();
      showToast(ui('block.updated', { name, count }));
    },
  };

