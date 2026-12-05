//@ Section 19c: editorGrid, the spreadsheet grid (keys and pasted cells of both grids, "Edit as a grid" for the lists of a chart or effect, keys and paste in the cells of a slide's table).
//@ uses: editor, escapeHtml, editorTables, editorCanvas, fxParts, fxPair, ui, showToast, editorTouch (from 17-editor-core, 03-helpers, 19c-tables-blocks, 18-editor-canvas, 07-effect-settings, 20f-editor-touch)
//@ where: editor-only
  /* ===========================================================================
     19c. SPREADSHEET GRID (round 49E)
       Every cell of a grid is an <input data-r="row" data-c="column"> (the header row of the Data tables window is row -1).
       One set of keys and one paste for both grids: the Data tables window and the "Edit as a grid" window, which shows a
       list field of the Element tab (chart rows, donut slices, funnel stages, ...) as cells and writes it back as the same lines.
       A list field's button holds its shape in data-grid: { mode: 'pair' (label: value, then | note) or 'pipes' (cells split by |),
       note (pair: a note column), flag (a mark in front of the line that a check box switches, "*" = highlighted), heads (ui keys
       of the column names), min, max (rows) }.
     =========================================================================== */
  const editorGrid = {
    /** The cell input one step from `input` (`down` rows, `across` columns), or null. */
    near(input, down, across) {
      const row = Number(input.dataset.r) + down, column = Number(input.dataset.c) + across;
      return input.closest('table').querySelector('[data-r="' + row + '"][data-c="' + column + '"]');
    },
    /** Moves the typing to a cell and selects its text, so typing replaces it. */
    goTo(input) { input.focus(); input.select(); },
    /** Spreadsheet keys in a cell: Enter and ↓ go down, Shift+Enter and ↑ up, ← and → go sideways at the edge of the text (Tab goes on as usual).
        Enter below the last row calls `atEnd` (a grid that can grow adds a row), else the cell is left. */
    onKey(event, atEnd) {
      const input = event.target;
      if (!input.matches('[data-r][data-c]') || event.altKey || event.ctrlKey || event.metaKey) return;
      const { key, shiftKey } = event, whole = input.selectionStart === 0 && input.selectionEnd === input.value.length;
      let target;
      if (key === 'Enter') target = this.near(input, shiftKey ? -1 : 1, 0);
      else if (!shiftKey && (key === 'ArrowDown' || key === 'ArrowUp')) target = this.near(input, key === 'ArrowDown' ? 1 : -1, 0);
      else if (!shiftKey && key === 'ArrowLeft' && (whole || input.selectionEnd === 0)) target = this.near(input, 0, -1);
      else if (!shiftKey && key === 'ArrowRight' && (whole || input.selectionStart === input.value.length)) target = this.near(input, 0, 1);
      else return;
      event.preventDefault();
      if (target) this.goTo(target);
      else if (key === 'Enter' && !shiftKey && atEnd) atEnd(input);
      else if (key === 'Enter') input.blur();   // (the change is written first)
    },
    /** Cells pasted into a cell (several, from Excel or a CSV file): { lines (rows of cells), row, column of the cell pasted into }, and the paste is taken over; null for one value (the cell takes it as usual). */
    pasted(event) {
      const input = event.target.closest('[data-r][data-c]');
      const text = (event.clipboardData || window.clipboardData).getData('text');
      if (!input || !/[\t\n]/.test(text.replace(/\n+$/, ''))) return null;
      event.preventDefault();
      const lines = editorTables.parseText(text);
      return lines.length ? { lines, row: Number(input.dataset.r), column: Number(input.dataset.c) } : null;
    },

    /* ---- The table of a slide (its cells are typed in on the canvas) ---- */
    /** The cell of a slide's table `step` rows from `cell` (and the same column), or null. */
    tableCell(cell, step) {
      const rows = Array.from(cell.closest('table').rows), row = rows[rows.indexOf(cell.parentElement) + step];
      return row && row.cells[cell.cellIndex] || null;
    },
    /** Keys in a cell of a slide's table: Tab / Shift+Tab the next / previous cell (Tab in the last one adds a row), Enter and ↓ (at the end of the text) go to the cell below, ↑ (at the start) to the cell above, Shift+Enter is a new line; true when the key was used. */
    onTableKey(event) {
      const cell = event.target.closest('table.data-table :is(td, th)');
      if (cell && event.key === 'Tab' && !event.altKey && !event.ctrlKey && !event.metaKey) { this.tabInTable(event, cell); return true; }
      if (!cell || event.shiftKey || event.altKey || event.ctrlKey || event.metaKey || !['Enter', 'ArrowDown', 'ArrowUp'].includes(event.key)) return false;
      const range = getSelection().rangeCount ? getSelection().getRangeAt(0) : null, rest = document.createRange();
      rest.selectNodeContents(cell);
      if (event.key === 'ArrowUp') { if (range) rest.setEnd(range.startContainer, range.startOffset); }   // (the text before the caret)
      else if (range) rest.setStart(range.endContainer, range.endOffset);   // (the text after it)
      if (event.key !== 'Enter' && (!range || rest.toString() !== '')) return false;   // (the caret is not at the edge: the key moves it inside the cell)
      const next = this.tableCell(cell, event.key === 'ArrowUp' ? -1 : 1);
      event.preventDefault();
      if (!next) { if (event.key === 'Enter') cell.blur(); return true; }
      next.focus();
      getSelection().selectAllChildren(next);
      return true;
    },
    /** Tab / Shift+Tab in a cell: on to the next / previous cell in reading order; Tab in the last cell adds a row (one undo step) and goes to its first cell. */
    tabInTable(event, cell) {
      event.preventDefault();
      const cells = Array.from(cell.closest('table').querySelectorAll('td, th')), at = cells.indexOf(cell) + (event.shiftKey ? -1 : 1);
      let next = cells[at];
      if (!next && !event.shiftKey) { editorCanvas.editTable('add-row'); next = editorCanvas.selected && editorCanvas.selected.closest('tr') && editorCanvas.selected.closest('tr').cells[0]; }
      if (!next) return;
      next.focus();
      getSelection().selectAllChildren(next);
    },
    /** Cells pasted from Excel (text with tabs) into a cell of a slide's table fill the table from that cell, in one undo step; what falls outside the table is said. True when used. */
    pasteIntoTable(event) {
      const cell = event.target.closest('table.data-table :is(td, th)'), text = (event.clipboardData || window.clipboardData).getData('text');
      if (!cell || !text.includes('\t')) return false;
      const lines = editorTables.parseText(text), rows = Array.from(cell.closest('table').rows), row0 = rows.indexOf(cell.parentElement);
      let cut = false;
      editorCanvas.change(() => {
        const body = cell.closest('table').tBodies[0];   // (more lines than rows: rows are added like the last one, empty)
        while (body && rows.length < row0 + lines.length && body.rows.length) {
          const copy = body.rows[body.rows.length - 1].cloneNode(true);
          copy.removeAttribute('data-reveal-step'); copy.classList.remove('is-highlight');
          Array.from(copy.cells).forEach(each => { each.textContent = ''; });
          body.appendChild(copy); rows.push(copy);
        }
        lines.forEach((line, offset) => line.forEach((value, step) => {
        const target = rows[row0 + offset] && rows[row0 + offset].cells[cell.cellIndex + step];
        if (target) target.textContent = value; else cut = true;
      }));
      });
      if (cut) showToast(ui('grid.cut'));
      return true;
    },

    /* ---- Edit as a grid ---- */
    /** The button under a list field that opens the grid window (`spec`: see the banner). */
    buttonHtml(spec) {
      return '<button type="button" class="editor-grid-open" data-action="edit-grid" data-grid="' + escapeHtml(JSON.stringify(spec)) + '">' + uiIcon('table') + escapeHtml(ui('grid.open')) + '</button>';
    },
    /** The shape of a chart's Rows field: label and value per line, or with several series a table (header line, no highlight mark) whose series columns can be added and taken away. */
    chartSpec(figure) {
      return chartSeriesOf(figure, chartRowsOf(figure)).length > 1 ? { mode: 'pipes', min: 2, max: 13, series: true, notes: true, heads: ['grid.label'] } : { mode: 'pair', flag: '*', min: 1, max: 12, notes: true };
    },
    /** One line of the field as { flag, cells }. */
    split(line, spec) {
      const flag = !!spec.flag && line.startsWith(spec.flag), text = flag ? line.slice(spec.flag.length).trim() : line.trim();
      let cells;
      if (spec.mode === 'pipes') cells = fxParts(text);
      else { const parts = fxParts(text), [label, value] = fxPair(parts[0]); cells = spec.note ? [label, value, parts.slice(1).join(' | ')] : [label, value]; }
      if (!spec.notes) return { flag, cells };
      const split = cells.map((cell, c) => (c ? chartNoteSplit(cell) : { value: cell, note: '', step: 0 }));   // (a callout of a value cell: "34 [v2 launch @2]")
      return { flag, cells: split.map(part => part.value), notes: split.map(part => (part.note ? { text: part.note, step: part.step } : null)) };
    },
    /** How many cells a row of this shape has (`lengths`: the cells of each line of the field). */
    columnsOf(spec, lengths) { return spec.mode === 'pipes' ? Math.min(8, Math.max(2, spec.heads ? spec.heads.length : 0, ...lengths)) : (spec.note ? 3 : 2); },
    /** The cells of one row as a line of the field. */
    join(row, spec) {
      const cells = row.cells.map((cell, c) => (spec.notes ? chartCellText({ valueText: cell.trim(), note: ((row.notes || [])[c] || {}).text || '', noteStep: ((row.notes || [])[c] || {}).step || 0 }) : cell.trim()));
      while (cells.length > 1 && !cells[cells.length - 1]) cells.pop();
      let line = spec.mode === 'pipes' ? cells.join(' | ') : cells[0] + (cells[1] ? ': ' + cells[1] : '') + (cells[2] ? ' | ' + cells[2] : '');
      if (row.flag && spec.flag) line = spec.flag + line;
      return cells.some(Boolean) ? line : '';
    },
    /** Opens the window for a list field (its textarea): the lines as a grid; closing it (Done, Esc, Ctrl+Enter) writes the lines back through the field's own change. */
    open(button) {
      const field = button.closest('.editor-field').querySelector('textarea'), spec = JSON.parse(button.dataset.grid);
      const rows = field.value.split('\n').map(line => line.trim()).filter(Boolean).map(line => this.split(line, spec));
      const columns = this.columnsOf(spec, rows.map(row => row.cells.length));
      const name = field.closest('.editor-field').querySelector('span').textContent;
      rows.forEach(row => { while (row.cells.length < columns) row.cells.push(''); row.cells.length = columns; });
      const before = rows.map(row => this.join(row, spec)).filter(Boolean).join('\n');
      const dialog = editor.openDialog(ui('grid.title', { name }), { icon: 'grid', done: true });
      const box = document.createElement('div');
      box.className = 'data-box';
      dialog.querySelector('.editor-template-grid').replaceChildren(box);
      const state = { spec, rows, columns, field, box, before, heads: Array.from({ length: columns }, (x, at) => spec.heads && spec.heads[at] ? ui(spec.heads[at]) : (spec.mode === 'pipes' ? String.fromCharCode(65 + at) : ui(['grid.label', 'grid.value', 'grid.note'][at]))) };
      box.addEventListener('input', event => { const input = event.target; if (input.matches('[data-c]')) state.rows[input.dataset.r].cells[input.dataset.c] = input.value; });
      box.addEventListener('change', event => { if (event.target.matches('[data-flag]')) state.rows[event.target.dataset.flag].flag = event.target.checked; });
      if (spec.notes) this.noteEvents(state);
      box.addEventListener('keydown', event => {
        if ((event.ctrlKey || event.metaKey) && /^[zy]$/i.test(event.key)) { event.stopPropagation(); return; }   // (Ctrl+Z here is the cell's own typing; the slide's undo waits until the window closes)
        if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) { event.preventDefault(); editor.closeDialog(); return; }
        this.onKey(event, () => { this.addRow(state, true); });
      });
      box.addEventListener('paste', event => {
        const paste = this.pasted(event);
        if (!paste) return;
        paste.lines.forEach((line, offset) => {
          const at = paste.row + offset;
          while (state.rows.length <= at && state.rows.length < (spec.max || 99)) state.rows.push({ flag: false, cells: new Array(state.columns).fill('') });
          if (state.rows[at]) line.forEach((value, step) => { if (paste.column + step < state.columns) state.rows[at].cells[paste.column + step] = value; });
        });
        this.render(state, { row: paste.row, column: paste.column });
      });
      box.addEventListener('click', event => {
        const act = event.target.closest('[data-grid-act]');
        if (!act) return;
        if (act.dataset.gridAct === 'add') this.addRow(state, true);
        else if (act.dataset.gridAct === 'add-series') this.changeSeries(state, 1);
        else if (act.dataset.gridAct === 'remove-series') this.changeSeries(state, -1);
        else { state.rows.splice(Number(act.dataset.r), 1); this.render(state, { row: Math.min(Number(act.dataset.r), state.rows.length - 1), column: 0 }); }
      });
      dialog.querySelector('.editor-template-grid').whenClosed = () => this.apply(state);   // (as the Data tables window: the changes stay, Undo takes them back)
      this.render(state, editorTouch.on ? null : { row: 0, column: 0 });   // (a tablet: no keyboard coming up by itself)
    },
    /** A series column more or less (a chart with several series): the header cell of a new one is named, the cells of the rows start empty. */
    changeSeries(state, step) {
      const columns = clamp(state.columns + step, 3, 8);
      if (columns === state.columns) return;
      state.rows.forEach((row, at) => { row.cells.length = columns; for (let c = state.columns; c < columns; c++) row.cells[c] = at === 0 ? ui('chart.seriesName', { n: c }) : '0'; });
      state.columns = columns;
      state.heads = Array.from({ length: columns }, (x, at) => state.heads[at] || String.fromCharCode(65 + at));
      this.render(state, { row: 0, column: columns - 1 });
    },
    /** A new empty row at the end (when the field allows one more), its first cell ready to type in. */
    addRow(state, focus) {
      if (state.rows.length >= (state.spec.max || 99)) { showToast(ui('grid.tooMany', { max: state.spec.max })); return; }
      state.rows.push({ flag: false, cells: new Array(state.columns).fill('') });
      this.render(state, focus ? { row: state.rows.length - 1, column: 0 } : null);
    },
    /** Draws the grid and the buttons; `at`: the cell to put the typing in. */
    render(state, at) {
      const { spec, rows } = state, columns = state.columns, full = rows.length >= (spec.max || 99), tooFew = rows.length < (spec.min || 1);
      const cell = (row, column) => '<td' + (((rows[row].notes || [])[column]) ? ' class="has-note"' : '') + '><input size="1" data-r="' + row + '" data-c="' + column + '" value="' + escapeHtml(rows[row].cells[column]) + '" aria-label="' + escapeHtml(state.heads[column] + ', ' + (row + 1)) + '"></td>';
      state.box.innerHTML = '<p class="editor-note">' + escapeHtml(ui('grid.hint')) + '</p><div class="data-grid-wrap"><table class="data-grid"><thead><tr><th class="data-corner" aria-hidden="true"></th>' +
        state.heads.map(head => '<th>' + escapeHtml(head) + '</th>').join('') + (spec.flag ? '<th class="data-flag">' + escapeHtml(ui('grid.highlight')) + '</th>' : '') + '</tr></thead><tbody>' +
        rows.map((row, r) => '<tr><th class="data-rownum"><button type="button" data-grid-act="delete" data-r="' + r + '" title="' + escapeHtml(ui('data.deleteRow')) + '" aria-label="' + escapeHtml(ui('data.deleteRow') + ': ' + (row.cells[0] || r + 1)) + '">×</button></th>' +
          state.heads.map((head, c) => cell(r, c)).join('') +
          (spec.flag ? '<td class="data-flag"><input type="checkbox" data-flag="' + r + '"' + (row.flag ? ' checked' : '') + ' aria-label="' + escapeHtml(ui('grid.highlight') + ', ' + (r + 1)) + '"></td>' : '') + '</tr>').join('') + '</tbody></table></div>' +
        (tooFew ? '<p class="editor-note is-warning">' + escapeHtml(ui('fx.set.tooFew', { min: spec.min })) + '</p>' : '') +
        '<div class="editor-buttons"><button type="button" data-grid-act="add"' + (full ? ' disabled' : '') + '>' + escapeHtml(ui('data.addRow')) + '</button>' +
          (spec.series ? '<button type="button" data-grid-act="add-series"' + (columns >= 8 ? ' disabled' : '') + '>' + escapeHtml(ui('grid.addSeries')) + '</button><button type="button" data-grid-act="remove-series"' + (columns <= 3 ? ' disabled' : '') + '>' + escapeHtml(ui('grid.removeSeries')) + '</button>' : '') + '</div>';
      if (spec.notes) this.noteFormHtml(state);
      const target = at && state.box.querySelector('[data-r="' + at.row + '"][data-c="' + at.column + '"]');
      if (target) this.goTo(target);
    },
    /* ---- Callouts (a chart's cell may carry a note and the click it comes with: data-note, data-note-step) ---- */
    /** True when the cell at `at` ({ r, c }) is a value cell (not a label, not a series name in the header line). */
    noteCell(state, at) { return !!at && at.c >= 1 && !(state.spec.series && at.r === 0); },
    /** The form under the grid: the note of the cell the typing is in (right-click a cell, or just type in the form). */
    noteFormHtml(state) {
      const form = document.createElement('div');
      form.className = 'grid-note';
      form.innerHTML = '<span class="grid-note-name"></span><input data-note-text maxlength="80" aria-label="' + escapeHtml(ui('grid.noteText')) + '" placeholder="' + escapeHtml(ui('grid.noteText')) + '">' +
        '<label>' + escapeHtml(ui('grid.noteClick')) + ' <input type="number" min="0" max="30" data-note-step aria-label="' + escapeHtml(ui('grid.noteClick')) + '" placeholder="' + escapeHtml(ui('grid.noteAuto')) + '"></label>' +
        '<button type="button" data-note-clear>' + escapeHtml(ui('grid.noteRemove')) + '</button>';
      state.box.appendChild(form);
      state.form = form;
      this.noteShow(state);
    },
    /** Fills the form from the note of the selected cell (it waits, switched off, while the typing is in a label). */
    noteShow(state) {
      const at = state.at, ok = this.noteCell(state, at) && state.rows[at.r], note = ok && (state.rows[at.r].notes || [])[at.c], form = state.form;
      form.querySelectorAll('input, button').forEach(item => { item.disabled = !ok; });
      form.querySelector('.grid-note-name').textContent = ok ? ui('grid.noteFor', { cell: state.rows[at.r].cells[0] + ' · ' + state.heads[at.c] }) : ui('grid.noteChoose');
      form.querySelector('[data-note-text]').value = note ? note.text : '';
      form.querySelector('[data-note-step]').value = note && note.step ? String(note.step) : '';
    },
    /** What the form says is written into the note of the selected cell (no text: no note); the grid cell shows a mark. */
    noteEvents(state) {
      const { box } = state;
      box.addEventListener('focusin', event => { const input = event.target.closest('[data-r][data-c]'); if (input) { state.at = { r: Number(input.dataset.r), c: Number(input.dataset.c) }; this.noteShow(state); } });
      box.addEventListener('contextmenu', event => { const input = event.target.closest('[data-r][data-c]'); if (!input) return; event.preventDefault(); input.focus(); state.form.querySelector('[data-note-text]').focus(); });
      box.addEventListener('input', event => {
        if (!event.target.closest('.grid-note') || !this.noteCell(state, state.at)) return;
        const row = state.rows[state.at.r], text = state.form.querySelector('[data-note-text]').value.replace(/[[\]|]/g, ' ').trim(), step = clamp(parseInt(state.form.querySelector('[data-note-step]').value, 10) || 0, 0, 30);
        row.notes = row.notes || [];
        row.notes[state.at.c] = text ? { text, step } : null;
        box.querySelector('[data-r="' + state.at.r + '"][data-c="' + state.at.c + '"]').closest('td').classList.toggle('has-note', !!text);
      });
      box.addEventListener('click', event => {
        if (!event.target.closest('[data-note-clear]') || !this.noteCell(state, state.at)) return;
        (state.rows[state.at.r].notes || [])[state.at.c] = null;
        box.querySelector('[data-r="' + state.at.r + '"][data-c="' + state.at.c + '"]').closest('td').classList.remove('has-note');
        this.noteShow(state);
      });
    },
    /** The window closed: writes the rows back as the lines of the field and lets the field's own change take it (one undo step); nothing when nothing changed or too few rows are left. */
    apply(state) {
      const lines = state.rows.map(row => this.join(row, state.spec)).filter(Boolean);
      if (lines.join('\n') === state.before) return;
      if (lines.length < (state.spec.min || 1)) { showToast(ui('fx.set.tooFew', { min: state.spec.min || 1 })); return; }   // (the field keeps its lines)
      state.field.value = lines.join('\n');
      state.field.dispatchEvent(new Event('change', { bubbles: true }));
    },
  };
