//@ Section 19c: the spreadsheet tools of the grid window (fill down and the fill handle, sort by a column, a sparkline per row, the Total row).
//@ uses: editorGrid, ui, escapeHtml, uiIcon, dataSeries, dataNameLists, dataSortOrder, dataPlainNumber, dataSparkPoints, dataTotal (from 19c-grid, 03-helpers, 19c-grid-data)
//@ where: editor-only
  /* ===========================================================================
     19c. GRID TOOLS (round 158)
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
        const under = document.elementFromPoint(moved.clientX, moved.clientY), input = under && under.closest && under.closest('input[data-r][data-c]');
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
  });
