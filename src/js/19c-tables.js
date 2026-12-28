//@ Section 19c: data table helpers, DATA_KINDS and editorTables (read, write, the Element tab's Data table section).
//@ uses: parseWrittenNumber, chartText, fxSetText, editor, fxWriteItems, fxFirstStep, writeTextItem, fxNumberSteps, dataBlocks, ui, runSafely, escapeHtml, editorBlocks, editorCanvas, editorLayers, showToast (from 05b-numbers, 07-chart-helpers, 07-effect-settings, 17-editor-core-editor, 14-texts, 01b-data-blocks, 04-texts, 03-helpers, 19c-blocks, 18-editor-canvas, 20-editor-extras, 03c-interface)
//@ where: editor-only
  /* ===========================================================================
     19c. DATA TABLES AND REUSABLE BLOCKS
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

  /** True for a cell that is one number in brackets: "(100)" is -100, as in the charts. */
  function numberInBrackets(cell) {
    return /^\([^()a-z]*\d[^()]*\)$/i.test(String(cell).trim());
  }
  /** A number cell's text as the plain number a count-up keeps in data-to ("1,284" is "1284"; no number: "0"). */
  function dataNumberText(text) {
    const parsed = parseWrittenNumber(text);
    return parsed.ok ? String(numberInBrackets(text) ? -Math.abs(parsed.value) : parsed.value) : '0';
  }
  /** Whether a cell is a number an element can show: some digits and no letters ("1,234.5", "-7", "12%"; not "abc", not empty). */
  function dataIsNumber(text) { return !/\p{L}/u.test(String(text)) && parseWrittenNumber(text).ok; }
  /** JSON for a data block: a "<" is written <, so a block can never end its script early. */
  function dataJson(value) { return JSON.stringify(value).replace(/</g, '\\u003c'); }
  /** For each new row name of `labels`, the old row (its index in `oldTexts`) whose translations it keeps: the one with the same
      words, else the one at its place when those words are gone (a renamed row); -1: none. */
  function dataLabelSources(oldTexts, labels) {
    const used = new Set(), take = at => { used.add(at); return at; };
    const same = labels.map(label => { const at = oldTexts.findIndex((text, k) => text === label && !used.has(k)); return at < 0 ? -1 : take(at); });
    return same.map((at, index) => (at >= 0 || index >= oldTexts.length || used.has(index) || labels.includes(oldTexts[index]) ? at : take(index)));
  }
  /** The row names of a linked element, written again from its table with their translations (data-tr-<code>) kept by dataLabelSources.
      `nodes`: the name nodes before the rows change; gives write(node, index) for the rows after. */
  function dataLabelWriter(nodes, labels) {
    const isTranslation = attribute => /^data-tr-(?!orig$|marked$)/.test(attribute.name);
    const old = nodes.map(node => ({ text: node ? node.getAttribute('data-tr-orig') ?? chartText(node) : '', translations: node ? Array.from(node.attributes).filter(isTranslation).map(attribute => [attribute.name, attribute.value]) : [] }));
    const sources = dataLabelSources(old.map(entry => entry.text), labels);
    return (node, index) => {
      if (!node) return;
      fxSetText(node, labels[index]);
      if (node.hasAttribute('data-tr-orig')) {   // (on a canvas showing a translation: the stored form, the canvas shows the language again when drawn)
        node.removeAttribute('data-tr-orig');
        node.classList.remove('is-untranslated');
        if (node.hasAttribute('data-tr-marked')) { node.removeAttribute('data-tr-marked'); node.removeAttribute('lang'); }
      }
      Array.from(node.attributes).filter(isTranslation).forEach(attribute => node.removeAttribute(attribute.name));
      (sources[index] >= 0 ? old[sources[index]].translations : []).forEach(([name, value]) => node.setAttribute(name, value));
    };
  }
  /** What belongs to a linked chart's row besides its name and number (its callout with translations, the highlight), found again for the row's new place as dataLabelSources finds names.
      Call before the rows change; gives write(row, index) for the rows after. */
  function dataRowMarks(rows, labels) {
    const nameOf = node => node ? node.getAttribute('data-tr-orig') ?? chartText(node) : '';
    const marksOf = cell => cell ? Array.from(cell.attributes).filter(attribute => /^data-(note|tr-)/.test(attribute.name)).map(attribute => [attribute.name, attribute.value]) : [];
    const old = rows.map(row => ({ name: nameOf(row.querySelector('th')), marks: marksOf(row.querySelector('td')), lit: row.classList.contains('is-highlight') }));
    const sources = dataLabelSources(old.map(entry => entry.name), labels);
    return (row, index) => {
      const cell = row.querySelector('td'), from = old[sources[index]];
      marksOf(cell).forEach(([name]) => cell.removeAttribute(name));
      (from ? from.marks : []).forEach(([name, value]) => cell.setAttribute(name, value));
      row.classList.toggle('is-highlight', !!from && from.lit);
    };
  }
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
        let rows = Array.from(table.querySelectorAll('tr')).filter(row => !chartHeaderRow(row));
        if (!rows.length) { const row = host.ownerDocument.createElement('tr'); row.innerHTML = '<th></th><td></td>'; table.appendChild(row); rows = [row]; }
        const names = data.rows.map(entry => entry.label), label = dataLabelWriter(rows.map(row => row.querySelector('th')), names), marks = dataRowMarks(rows, names);
        fxWriteItems(rows, data.rows, (row, entry, index) => {
          let cell = row.querySelector('td');
          if (!cell) { cell = row.ownerDocument.createElement('td'); row.appendChild(cell); }
          marks(row, index);   // (a callout and the highlight follow their row; a new row has none)
          label(row.querySelector('th'), index);
          fxSetText(cell, entry.cells[0] || '0');
        });
      } },
    { id: 'stats', selector: '.stats', label: 'data.kindStats', owned: '.stat-label, .count-up', max: 6, positional: true,
      write(host, data) {
        const old = Array.from(host.querySelectorAll(':scope > .stat'));
        if (!old.length) return;
        const order = old[0].style.getPropertyValue('--order') === '' ? null : parseFloat(old[0].style.getPropertyValue('--order'));
        const step = old[0].hasAttribute('data-reveal-step') ? fxFirstStep(old) : 0;
        const lines = data.rows.filter((entry, index) => !entry.bad || index < old.length);   // (a card that has none yet is not made for a row with no number)
        const label = dataLabelWriter(old.map(card => card.querySelector('.stat-label')), lines.map(entry => entry.label));
        const kept = fxWriteItems(old, lines, (card, entry, index) => {
          if (entry.bad) return;   // (no number: the card keeps its label, number and unit)
          if (index >= old.length) card.classList.remove('key-figure');
          label(card.querySelector('.stat-label'), index);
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
        const old = Array.from(host.querySelectorAll('table tr'));
        const rowNames = dataLabelWriter(old.slice(1).map(row => row.children[0]), data.rows.map(entry => entry.label)), heads = dataLabelWriter(old.length ? Array.from(old[0].children) : [], lines[0]);   // (translations follow the names)
        fxWriteItems(old, lines, (row, texts, index) => {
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
          if (index) rowNames(row.children[0], index - 1); else Array.from(row.children).forEach(heads);
        });
      } },
    { id: 'donut', selector: '.fx-donut', label: 'data.kindDonut', owned: '.fx-donut-data > li b, .fx-donut-data > li span', max: 6,
      write(host, data) {
        const items = Array.from(host.querySelectorAll('.fx-donut-data > li')), label = dataLabelWriter(items.map(item => item.querySelector('b')), data.rows.map(entry => entry.label));
        fxWriteItems(items, data.rows, (item, entry, index) => {
          label(item.querySelector('b'), index);
          fxSetText(item.querySelector('span'), entry.cells[0] || '0');
        });
      } },
    { id: 'funnel', selector: '.fx-funnel', label: 'data.kindFunnel', owned: ':scope > ol > li b, :scope > ol > li span', max: 6,
      write(host, data) {
        const old = Array.from(host.querySelectorAll(':scope > ol > li')), first = fxFirstStep(old), label = dataLabelWriter(old.map(item => item.querySelector('b')), data.rows.map(entry => entry.label));
        fxNumberSteps(fxWriteItems(old, data.rows, (item, entry, index) => {
          label(item.querySelector('b'), index);
          fxSetText(item.querySelector('span'), entry.cells[0] || '0');
        }), first);
      } },
    { id: 'poll', selector: '.fx-poll-list', label: 'data.kindPoll', owned: '.fx-poll .poll-label, .fx-poll .poll-votes', max: 5,
      write(host, data) {
        const rows = Array.from(host.querySelectorAll(':scope > .fx-poll')), label = dataLabelWriter(rows.map(row => row.querySelector('.poll-label')), data.rows.map(entry => entry.label));
        fxWriteItems(rows, data.rows, (row, entry, index) => {
          label(row.querySelector('.poll-label'), index);
          fxSetText(row.querySelector('.poll-votes'), String(Math.max(0, Math.round(Number(dataNumberText(entry.cells[0]))))));
        });
      } },
    { id: 'line-draw', selector: '.fx-line-draw', label: 'data.kindLineDraw', owned: ':scope > ul > li span, :scope > ul > li b', max: 16,
      write(host, data) {
        const items = Array.from(host.querySelectorAll(':scope > ul > li')), label = dataLabelWriter(items.map(item => item.querySelector('span')), data.rows.map(entry => entry.label));
        fxWriteItems(items, data.rows, (item, entry, index) => {
          label(item.querySelector('span'), index);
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
      const data = dataBlocks.read('deckTables', {}, documentNode || editor.model);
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
    /** The data kind (chart, list, table, …) of `node`, or null. */
    kindOf(node) { return DATA_KINDS.find(kind => node.matches(kind.selector)) || null; },

    /** What the element `host` takes from its table: { heading, columns, rows, cut } or { problem } (a sentence for the Element tab). */
    read(host, kind, tables) {
      const name = host.getAttribute('data-from-table');
      const table = tables.find(other => other.name === name);
      if (!table) return { problem: ui('data.missingTable', { name }) };
      const wanted = (host.getAttribute('data-from-column') || '').split('|').map(part => part.trim()).filter(Boolean);
      if (kind.id === 'chart' && chartSeriesOf(host, chartRowsOf(host)).length > 1) return { problem: ui('data.chartSeries') };   // (a table column fills one series: the others would keep old numbers)
      const columns = kind.many ? (wanted.length ? wanted : table.columns.slice(1)) : wanted.slice(0, 1);
      if (!columns.length) return { problem: ui('data.noColumn') };
      const indexes = columns.map(column => table.columns.indexOf(column, 1));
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
        '<div class="editor-buttons"><button data-action="data-tables" data-ui="cmd.dataTables"></button><button data-action="reusable-blocks" data-ui="cmd.reusableBlocks"></button></div>';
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
    sectionHtml(element) {
      const found = this.hostOf(element);
      if (!found) return '';
      const { host, kind } = found, tables = this.tables(), linked = host.getAttribute('data-from-table') || '';
      const option = (value, text, current) => '<option value="' + escapeHtml(value) + '"' + (value === current ? ' selected' : '') + '>' + escapeHtml(text) + '</option>';
      const button = (action, label) => '<button data-action="' + action + '" data-ui="' + label + '"></button>';
      let html = '<h4 data-ui="data.section"></h4>';
      if (!linked && !tables.length) return html + '<p class="editor-note is-tip" data-ui="data.noTables"></p><div class="editor-buttons">' + button('data-tables', 'cmd.dataTables') + '</div>';
      const table = tables.find(other => other.name === linked);
      html += editor.field('data.useTable', '<select data-table-field="table">' + option('', ui('data.typedIn'), linked) + tables.map(other => option(other.name, other.name, linked)).join('') +
        (linked && !table ? option(linked, ui('data.missingOption', { name: linked }), linked) : '') + '</select>');
      if (linked && table) {
        const wanted = (host.getAttribute('data-from-column') || '').split('|').filter(Boolean);
        if (kind.many) {
          html += '<div class="editor-field"><span>' + escapeHtml(ui('data.columns')) + '</span>' + table.columns.slice(1).map(column =>
            '<label class="editor-check"><input type="checkbox" data-table-field="columns" value="' + escapeHtml(column) + '"' + (!wanted.length || wanted.includes(column) ? ' checked' : '') + '><span>' + escapeHtml(column) + '</span></label>').join('') + '</div>';
        } else {
          html += editor.field('data.column', '<select data-table-field="column">' + table.columns.slice(1).map(column => option(column, column, wanted[0] || '')).join('') + '</select>');
        }
        if (kind.single) html += editor.field('data.row', '<select data-table-field="row">' + table.rows.map(row => option(row[0], row[0], host.getAttribute('data-from-row') || '')).join('') + '</select>');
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
      if (!found || editorLayers.refuses([found.host])) { editor.renderPanel(); return; }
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
      if (host && !editorLayers.refuses([host])) this.link(host, '', '', '');
    },
    /** The numbers stay in the element; only the link goes. */
    unlink() {
      const found = this.hostOf(editorCanvas.selected);
      if (found && !editorLayers.refuses([found.host])) this.link(found.host, '', '', '');
    },

