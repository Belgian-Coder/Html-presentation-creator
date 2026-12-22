//@ Section 19c: the spreadsheet tools of the grid window (fill down and the fill handle, sort by a column, a sparkline per row, the Total row; row, column and series tools; Paste, import and export).
//@ uses: editorGrid, ui, escapeHtml, uiIcon, askToConfirm, downloadFile, clamp, dataParse, dataDecode, dataTsv, dataCsv, dataFileName, documentDecimalMark, dataSeries, dataNameLists, dataSortOrder, dataPlainNumber, dataSparkPoints, dataTotal (from 19c-grid, 04-texts, 03-helpers, 03b-icons, 03c-interface, 13-files-import, 19c-grid-data, 05b-numbers)
//@ where: editor-only
  /* ===========================================================================
     19c. GRID TOOLS
       Fill down (Ctrl+D, or drag the small square at the corner of the selection): the top cells of each column go on as a
       series when they make one (Q1, Q2 · 2023, 2024 · Jan, Feb · 10, 20), else they are copied. Sort (the button in a column
       header, or Alt+Shift+↑ ↓): whole rows move, with their label, highlight and callouts; series keep their colours.
       A sparkline per row (several numbers in a row) and a Total row (Σ per column, greyed, never saved). Each is one step of the window's undo.
     =========================================================================== */
  Object.assign(editorGrid, {
    /** The first row a fill or a sort may change (a table of series keeps its names row). */
    firstDataRow(state) { return state.spec.series ? 1 : 0; },
    /** Ctrl+D: fills the selection down from its top cells; with one row picked (or none) the cell above is copied into it, as in Excel. */
    fillDownKey(state, row, column) {
      const sel = state.sel || { r0: row, r1: row, c0: column, c1: column };
      const area = sel.r0 === sel.r1 ? Object.assign({}, sel, { r0: sel.r0 - 1 }) : sel;
      if (area.r0 < this.firstDataRow(state)) { this.say(state, ui('grid.fillNothing')); return; }
      this.fillRange(state, area, sel.r0 === sel.r1 ? 1 : null);
    },
    /** Fills the rows of `area` ({ r0, r1, c0, c1 }) column by column: the first `seedRows` cells (else the run of filled cells at the top; all filled: the first) seed the rest. One undo step; says how many cells were filled. */
    fillRange(state, area, seedRows) {
      const first = Math.max(area.r0, this.firstDataRow(state)), lists = dataNameLists(document.documentElement.lang), changes = [];
      for (let c = area.c0; c <= Math.min(area.c1, state.columns - 1); c++) {
        const cells = [];
        for (let r = first; r <= area.r1; r++) cells.push(state.rows[r].cells[c] || '');
        let seeds = seedRows ? seedRows - (first - area.r0) : cells.findIndex(cell => !cell.trim());
        if (!seedRows && seeds < 0) seeds = 1;
        if (seeds <= 0 || seeds >= cells.length) continue;
        dataSeries(cells.slice(0, seeds), cells.length - seeds, lists).forEach((value, at) => changes.push({ r: first + seeds + at, c, value }));
      }
      if (!changes.length) { this.say(state, ui('grid.fillNothing')); return; }
      this.snap(state);
      changes.forEach(({ r, c, value }) => { state.rows[r].cells[c] = value; });
      const at = state.at || { r: area.r0, c: area.c0 };
      this.render(state, { row: Math.min(at.r, state.rows.length - 1), column: Math.min(at.c, state.columns - 1) });
      state.anchor = { r: area.r0, c: area.c0 };
      this.pick(state, area);
      this.say(state, ui(changes.length === 1 ? 'grid.filledOne' : 'grid.filled', { count: changes.length }));
      this.later(state);
    },
    /** Puts the fill handle (a small square) at the bottom right corner of the selection, or of the cell with the typing; not while it is dragged. */
    placeHandle(state) {
      if (state.dragging) return;
      state.box.querySelectorAll('.grid-fill').forEach(handle => handle.remove());
      const at = state.sel ? { r: state.sel.r1, c: state.sel.c1 } : state.at;
      const input = at && state.box.querySelector('input[data-r="' + at.r + '"][data-c="' + at.c + '"]');
      if (!input || (state.spec.series && !at.r)) return;
      const handle = document.createElement('span');
      handle.className = 'grid-fill';
      handle.title = ui('grid.fillTip');
      handle.setAttribute('aria-hidden', 'true');   // (Ctrl+D does the same with the keyboard)
      input.closest('td').appendChild(handle);
    },
    /** Drag of the fill handle (mouse, pen or touch): the selection grows down as the pointer moves; letting go fills the new rows from the selection's cells. */
    dragFill(state, event) {
      const handle = event.target, at = state.at;
      if (!at) return;
      event.preventDefault();
      const base = state.sel ? Object.assign({}, state.sel) : { r0: at.r, r1: at.r, c0: at.c, c1: at.c };
      let to = base.r1;
      state.dragging = true;
      handle.setPointerCapture(event.pointerId);
      const move = moved => {
        const under = document.elementFromPoint(moved.clientX, moved.clientY), row = under && under.closest && under.closest('tr');
        const input = row && (under.closest('input[data-r][data-c]') || row.querySelector('input[data-r][data-c]'));
        if (!input || !state.box.contains(input)) return;
        to = Math.max(base.r1, Number(input.dataset.r));
        this.pick(state, Object.assign({}, base, { r1: to }));
      };
      const end = ended => {
        handle.removeEventListener('pointermove', move);
        handle.removeEventListener('pointerup', end);
        handle.removeEventListener('pointercancel', end);
        state.dragging = false;
        if (ended.type === 'pointerup' && to > base.r1) this.fillRange(state, Object.assign({}, base, { r1: to }), base.r1 - base.r0 + 1);
        else this.pick(state, base.r0 === base.r1 && base.c0 === base.c1 ? null : base);
      };
      handle.addEventListener('pointermove', move);
      handle.addEventListener('pointerup', end);
      handle.addEventListener('pointercancel', end);
    },

    /* ---- Sort ---- */
    /** The sort button of a column header (no Tab stop: Alt+Shift+↑ ↓ sorts from a cell). */
    sortButtonHtml(state, c) {
      const label = ui('grid.sortBy', { name: this.columnName(state, c) });
      return '<button type="button" class="grid-sort" data-grid-act="sort" data-c="' + c + '" tabindex="-1" aria-haspopup="menu" aria-label="' + escapeHtml(label) + '" title="' + escapeHtml(label + ' (' + ui('grid.sortKeys') + ')') + '">' + uiIcon('sort') + '</button>';
    },
    /** True when column `c` holds numbers (it sorts largest or smallest first from the keyboard). */
    numberColumn(state, c) { return (state.spec.numbers || []).includes(c); },
    /** Opens the sort menu of column `c` under its button: A–Z, Z–A, largest first, smallest first; arrows move, Enter picks, Esc closes. */
    sortMenu(state, c, button) {
      this.closeSortMenu(state);
      const menu = document.createElement('div');
      menu.className = 'grid-sort-menu';
      menu.setAttribute('role', 'menu');
      menu.setAttribute('aria-label', ui('grid.sortBy', { name: this.columnName(state, c) }));
      menu.innerHTML = ['az', 'za', 'desc', 'asc'].map(how => '<button type="button" role="menuitem" tabindex="-1" data-sort="' + how + '">' + escapeHtml(ui('grid.sort.' + how)) + '</button>').join('');
      state.box.appendChild(menu);
      const place = button.getBoundingClientRect(), home = state.box.getBoundingClientRect();
      menu.style.left = Math.max(0, place.left - home.left) + 'px';
      menu.style.top = (place.bottom - home.top + 2) + 'px';
      state.sortMenu = { menu, column: c, button };
      const items = Array.from(menu.querySelectorAll('[role="menuitem"]'));
      items[this.numberColumn(state, c) ? 2 : 0].focus();
      menu.addEventListener('keydown', event => {
        const now = items.indexOf(document.activeElement);
        event.stopPropagation();
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { event.preventDefault(); items[(now + (event.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length].focus(); }
        else if (event.key === 'Home' || event.key === 'End') { event.preventDefault(); items[event.key === 'Home' ? 0 : items.length - 1].focus(); }
        else if (event.key === 'Escape' || event.key === 'Tab') { event.preventDefault(); this.closeSortMenu(state, true); }
      });
      menu.addEventListener('click', event => { const item = event.target.closest('[data-sort]'); if (item) { this.closeSortMenu(state); this.sortBy(state, c, item.dataset.sort); } });
      menu.addEventListener('focusout', event => { if (!menu.contains(event.relatedTarget)) setTimeout(() => { if (state.sortMenu && state.sortMenu.menu === menu && !menu.contains(document.activeElement)) this.closeSortMenu(state); }); });
    },
    /** Closes the sort menu (`back`: the typing goes back to a cell of its column). */
    closeSortMenu(state, back) {
      const open = state.sortMenu;
      if (!open) return;
      state.sortMenu = null;
      open.menu.remove();
      if (back) { const input = state.box.querySelector('input[data-r="' + Math.max(state.at ? state.at.r : 0, this.firstDataRow(state)) + '"][data-c="' + open.column + '"]'); if (input) this.goTo(input); }
    },
    /** Alt+Shift+↑ (A–Z, smallest first) or ↓ (Z–A, largest first) in a cell: sorts by its column. */
    sortKey(state, column, up) {
      const numbers = this.numberColumn(state, column);
      this.sortBy(state, column, numbers ? (up ? 'asc' : 'desc') : (up ? 'az' : 'za'));
    },
    /** Sorts the rows by column `c` (`how`: az, za, asc, desc): whole rows move with their label, highlight and callouts; the names row of a table of series stays on top. One undo step; says it. */
    sortBy(state, c, how) {
      const first = this.firstDataRow(state), rows = state.rows.slice(first);
      if (rows.length < 2) return;
      const order = dataSortOrder(rows.map(row => row.cells[c]), how);
      const keep = state.at ? state.at : { r: first, c };
      if (order.every((place, at) => place === at)) { this.say(state, ui('grid.sortedAlready', { name: this.columnName(state, c), how: ui('grid.sort.' + how) })); return; }
      this.snap(state);
      state.rows = state.rows.slice(0, first).concat(order.map(place => rows[place]));
      this.render(state, { row: Math.min(Math.max(keep.r, first), state.rows.length - 1), column: c });
      this.say(state, ui('grid.sorted', { name: this.columnName(state, c), how: ui('grid.sort.' + how) }));
      this.later(state);
    },

    /* ---- Sparkline and Total ---- */
    /** The numbers of row `r` across its value columns (NaN for a cell without one). */
    rowNumbers(state, r) {
      const out = [];
      for (let c = 1; c < state.columns; c++) if (this.numberColumn(state, c)) out.push(state.rows[r].cells[c] ? dataPlainNumber(state.rows[r].cells[c]) : NaN);
      return out;
    },
    /** True when the rows have several numbers each (a table of series, a list of values): they get a sparkline. */
    hasSparks(state) { return (state.spec.series || state.spec.mode === 'values') && (state.spec.numbers || []).filter(c => c < state.columns).length > 1; },
    /** The sparkline of row `r` (a tiny line of its numbers, for the eye only), or ''. */
    sparkHtml(state, r) {
      if (!this.hasSparks(state) || (state.spec.series && !r)) return '';
      return '<svg class="grid-spark" data-spark="' + r + '" viewBox="-1 -1 38 14" aria-hidden="true" focusable="false"><polyline points="' + dataSparkPoints(this.rowNumbers(state, r), 36, 12) + '"/></svg>';
    },
    /** True when the grid shows the Total row (a list with numbers, and the Total button on). */
    showsTotal(state) { return !!editorGrid.totalOn && !state.spec.digits && (state.spec.numbers || []).some(c => c < state.columns); },
    /** The Total button of the toolbar (only for a list with numbers). */
    totalButtonHtml(state) {
      if (state.spec.digits || !(state.spec.numbers || []).length) return '';
      return '<button type="button" data-grid-act="total" aria-pressed="' + !!editorGrid.totalOn + '" title="' + escapeHtml(ui('grid.totalTip')) + '">' + uiIcon('plus') + escapeHtml(ui('grid.total')) + '</button>';
    },
    /** The Total row under the cells: the sum of each number column, greyed (it is not part of the data). */
    totalHtml(state) {
      if (!this.showsTotal(state)) return '';
      const cells = state.heads.map((x, c) => '<td' + (this.numberColumn(state, c) ? ' data-total="' + c + '"' : '') + '></td>').join('');
      return '<tfoot><tr class="grid-total"><th scope="row">' + escapeHtml(ui('grid.total')) + '</th>' + cells + (state.spec.flag ? '<td></td>' : '') + '</tr></tfoot>';
    },
    /** Writes the sparkline of row `r` (or of every row) and the totals again, after typing. */
    refreshTools(state, r) {
      if (this.hasSparks(state)) state.box.querySelectorAll(typeof r === 'number' ? '[data-spark="' + r + '"]' : '[data-spark]').forEach(svg => { svg.firstElementChild.setAttribute('points', dataSparkPoints(this.rowNumbers(state, Number(svg.dataset.spark)), 36, 12)); });
      state.box.querySelectorAll('[data-total]').forEach(cell => {
        const c = Number(cell.dataset.total), total = dataTotal(state.rows.slice(this.firstDataRow(state)).map(row => row.cells[c]));
        cell.textContent = this.showText(total, true);
      });
    },
    /** The Total button: the Total row on or off (kept while the editor is open, never written into the slide). */
    switchTotal(state) {
      editorGrid.totalOn = !editorGrid.totalOn;
      this.render(state, null);
      const button = state.box.querySelector('[data-grid-act="total"]');
      if (button) button.focus();
      this.say(state, ui(editorGrid.totalOn ? 'grid.totalShown' : 'grid.totalHidden'));
    },

    /* ---- Row, column and series tools; Paste, import and export ---- */
    /** "1 row", "3 rows" (and the columns and cells): the count with its word. */
    rowsOf(count) { return ui(count === 1 ? 'grid.rowOne' : 'grid.rowMany', { count }); },
    /** "1 column" or "N columns" in the interface language. */
    colsOf(count) { return ui(count === 1 ? 'grid.columnOne' : 'grid.columnMany', { count }); },
    /** Everything replaced by `text` (the corner cell, the Paste button, a file); asks first when the grid holds something. */
    replaceAll(state, text, table) {
      const parsed = dataParse(text, table);
      if (!parsed.rows.length) { this.say(state, ui('data.pasteEmpty')); return; }
      if (state.rows.some(row => row.cells.some(Boolean)) && !askToConfirm(ui('grid.confirmReplace'))) return;
      this.fill(state, parsed, { row: 0, column: 0 }, true);
    },
    /** The Paste button: the clipboard's text replaces all (the browser may ask first); where it cannot be read, the corner takes Ctrl+V. */
    pasteButton(state) {
      const fail = () => { const corner = state.box.querySelector('.data-corner'); if (corner) corner.focus(); this.say(state, ui('grid.pasteKeys')); };
      try { navigator.clipboard.readText().then(text => this.replaceAll(state, text), fail); } catch (e) { fail(); }
    },
    /** A CSV or text file chosen or dropped on the grid replaces all. */
    importFile(state, file) {
      file.arrayBuffer().then(bytes => this.replaceAll(state, dataDecode(bytes)), () => this.say(state, ui('grid.fileFailed')));
    },
    /** A chart of one series becomes a chart with series: a first row holds the names, the rows keep their label and value. */
    toSeries(state) {
      state.spec = Object.assign({}, state.spec, { mode: 'pipes', series: true, flag: '', min: 2, max: 13, heads: ['grid.label'], numbers: [1, 2, 3, 4, 5, 6, 7, 8] });
      state.rows.forEach(row => { row.cells.length = 2; });
      state.rows.unshift({ flag: false, cells: ['', ui('chart.seriesName', { n: 1 })] });
      state.columns = 2;
      state.heads = [this.headOf(state.spec, 0), 'B'];
    },
    /** A chart of several series that is given two columns becomes a chart of one series again (no empty "Series 2"). */
    toSingle(state) {
      state.spec = Object.assign(this.pairSpec(), { story: false });
      state.columns = 2;
      state.heads = [this.headOf(state.spec, 0), this.headOf(state.spec, 1)];
    },
    /** More series columns: the header cell of a new one is named, the cells of the rows start empty. */
    growColumns(state, columns) {
      state.rows.forEach((row, at) => { for (let c = state.columns; c < columns; c++) row.cells[c] = at === 0 ? ui('chart.seriesName', { n: c }) : ''; });
      state.heads = Array.from({ length: columns }, (x, at) => state.heads[at] || String.fromCharCode(65 + at));
      state.columns = columns;
    },

    /* ---- What goes out ---- */
    /** Export CSV: a file named after the slide and the list ("benchmark-rows.csv"), with a mark Excel reads as UTF-8. */
    exportFile(state) {
      const slide = editor.selected ? editor.selected.getAttribute('data-name') : '';
      const comma = documentDecimalMark() === ',';   // (a country with a decimal comma: Excel opens a file with ; between cells and a comma in its numbers)
      const rows = this.matrix(state).map(row => row.map(cell => (comma && /^-?\d+\.\d+%?$/.test(cell) ? cell.replace('.', ',') : cell)));
      downloadFile(dataFileName([slide, state.name], 'csv'), '﻿' + dataCsv(rows, comma ? ';' : ','), 'text/csv;charset=utf-8');
      this.say(state, ui('grid.exported'));
    },
    /** Copy all: the grid as tab text, ready to paste into Excel or Sheets (and back here). */
    copyAll(state) {
      const rows = this.matrix(state), text = dataTsv(rows), done = () => this.say(state, ui('grid.copied', { rows: this.rowsOf(rows.length), columns: this.colsOf(rows[0].length) }));
      const old = () => {   // (no clipboard permission: the old way, a hidden text box)
        const area = Object.assign(document.createElement('textarea'), { value: text });
        state.box.appendChild(area);
        area.select();
        const ok = document.execCommand('copy');
        area.remove();
        if (ok) done(); else this.say(state, ui('operator.copyFailed'));
      };
      try { navigator.clipboard.writeText(text).then(done, old); } catch (e) { old(); }
    },
    /** Clear: every cell empty (asks first; the list keeps its place in the slide until something is typed). */
    clear(state) {
      if (!askToConfirm(ui('grid.confirmClear'))) return;
      this.snap(state);
      state.rows.forEach((row, at) => { if (!(state.spec.series && !at)) { row.cells = row.cells.map(() => ''); row.flag = false; row.notes = null; } });
      this.render(state, { row: Math.min(1, state.rows.length - 1), column: 0 });
      this.say(state, ui('grid.cleared'));
      this.later(state);
    },

    /* ---- Rows and series ---- */
    /** A new empty row at the end (when the field allows one more), its cell in `column` (else the first) ready to type in. */
    addRow(state, focus, column) {
      if (state.rows.length >= (state.spec.max || 99)) { this.say(state, ui('grid.tooMany', { max: state.spec.max })); return; }
      this.snap(state);
      state.rows.push({ flag: false, cells: new Array(state.columns).fill('') });
      this.render(state, focus ? { row: state.rows.length - 1, column: column || 0 } : null);
      this.say(state, ui('grid.rowAdded', { n: state.rows.length - (state.spec.series ? 1 : 0) }));
    },
    /** An empty row put in at place `at` (not above the names of a table of series); the typing goes to its cell in `column`. */
    insertRow(state, at, column) {
      if (state.rows.length >= (state.spec.max || 99)) { this.say(state, ui('grid.tooMany', { max: state.spec.max })); return; }
      at = Math.max(at, state.spec.series ? 1 : 0);
      this.snap(state);
      state.rows.splice(at, 0, { flag: false, cells: new Array(state.columns).fill('') });
      this.render(state, { row: at, column: column || 0 });
      this.say(state, ui('grid.rowInserted', { n: at + (state.spec.series ? 0 : 1) }));
      this.later(state);
    },
    /** An empty series put in at column `at` of a table of series (up to 8); the typing goes to its name. */
    insertColumn(state, at, row) {
      if (state.columns >= 9) { this.say(state, ui('grid.seriesMax')); return; }
      this.snap(state);
      const name = this.freeSeriesName(state);
      state.rows.forEach((each, r) => { each.cells.splice(at, 0, r ? '' : name); if (each.notes) each.notes.splice(at, 0, null); });
      if (state.spec.colours && state.spec.colours.length >= at - 1) state.spec.colours.splice(at - 1, 0, null);
      state.columns++;
      state.heads = Array.from({ length: state.columns }, (x, c) => (c ? String.fromCharCode(65 + c) : state.heads[0]));
      this.render(state, { row: row || 0, column: at });
      this.say(state, ui('grid.seriesAdded', { name }));
      this.later(state);
    },
    /** "Series 3": the first such name no series has yet. */
    freeSeriesName(state) {
      const taken = state.rows[0].cells.map(cell => this.bare(cell));
      let n = 1;
      while (taken.includes(ui('chart.seriesName', { n }))) n++;
      return ui('chart.seriesName', { n });
    },
    /** Row `at` taken out; the typing stays in `column`. */
    removeRow(state, at, column) {
      if (state.spec.series && !at) return;   // (the series names are no row)
      this.snap(state);
      state.rows.splice(at, 1);
      if (!state.rows.length) state.rows.push({ flag: false, cells: new Array(state.columns).fill('') });   // (a grid keeps one row to type in)
      this.render(state, { row: Math.min(at, state.rows.length - 1), column: column || 0 });
      this.later(state);
    },
    /** Row `at` one place up or down (not past the first row; the names of a table of series stay on top); the typing stays in `column`. */
    moveRow(state, at, step, column) {
      const to = at + step, first = state.spec.series ? 1 : 0;
      if (at < first || to < first || to >= state.rows.length) return;
      this.snap(state);
      state.rows.splice(to, 0, state.rows.splice(at, 1)[0]);
      this.render(state, { row: to, column: column || 0 });
      this.say(state, ui('grid.moved', { from: at + 1, to: to + 1 }));
      this.later(state);
    },
    /** True when a series can be added: a chart with series under 7 of them, or a chart of one series (it gets a second). */
    canAddSeries(state) { return !!state.spec.chart && (state.spec.series ? state.columns < 8 : state.spec.mode === 'pair'); },
    /** A series column more or less: the header cell of a new one is named, the cells of the rows start empty; a chart of one series becomes one with series first.
        The typing goes to the new series in `row` (Tab past the last column), else to its name. */
    changeSeries(state, step, row) {
      let shift = 0;
      if (step > 0 && !state.spec.series) {
        if (!this.canAddSeries(state)) return;
        this.snap(state);
        this.toSeries(state);
        shift = 1;   // (the names row comes on top)
        if (this.tabRun && this.tabRun.home === state.box) this.tabRun.row++;
      }
      const columns = clamp(state.columns + step, 3, 9);
      if (columns === state.columns) { if (step > 0) this.say(state, ui('grid.seriesMax')); return; }
      if (!shift) this.snap(state);
      if (step > 0) this.growColumns(state, columns);
      else { if (state.spec.colours) state.spec.colours.length = Math.min(state.spec.colours.length, columns - 1); state.rows.forEach(each => { each.cells.length = columns; if (each.notes) each.notes.length = Math.min(each.notes.length, columns); }); state.heads.length = columns; state.columns = columns; }
      this.render(state, { row: typeof row === 'number' ? Math.min(row + shift, state.rows.length - 1) : 0, column: columns - 1 });
      this.say(state, step > 0 ? ui('grid.seriesAdded', { name: this.bare(state.rows[0].cells[columns - 1]) }) : ui('grid.seriesRemoved'));
      this.later(state);
    },
    /** Series column `column` one place left or right; the typing stays in `row`. */
    moveColumn(state, column, step, row) {
      const to = column + step;
      if (column < 1 || to < 1 || to >= state.columns) return;
      this.snap(state);
      const colours = state.spec.colours;
      if (colours && colours.length) while (colours.length < state.columns - 1) colours.push('');
      state.rows.forEach(each => { if (each.notes) while (each.notes.length < state.columns) each.notes.push(null); });   // (a short list would put the moved callout back where it was)
      if (colours && colours.length) colours.splice(to - 1, 0, colours.splice(column - 1, 1)[0]);   // (the colour chip moves with its column)
      state.rows.forEach(each => { each.cells.splice(to, 0, each.cells.splice(column, 1)[0]); if (each.notes) each.notes.splice(to, 0, each.notes.splice(column, 1)[0]); });   // (a callout moves with its value)
      this.render(state, { row: row || 0, column: to });
      this.say(state, ui('grid.movedColumn', { from: column, to }));
      this.later(state);
    },
    /** Series column `column` taken out (two series stay); the typing stays in `row`. */
    removeColumn(state, column, row) {
      if (state.columns <= 3 || column < 1) return;
      this.snap(state);
      state.rows.forEach(each => { each.cells.splice(column, 1); if (each.notes) each.notes.splice(column, 1); });
      if (state.spec.colours && state.spec.colours.length) state.spec.colours.splice(column - 1, 1);
      state.heads.pop();
      state.columns--;
      this.render(state, { row: row || 0, column: Math.min(column, state.columns - 1) });
      this.later(state);
    },
  });
