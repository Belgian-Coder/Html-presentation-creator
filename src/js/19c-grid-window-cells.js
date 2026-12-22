//@ Section 19c: the "Edit data" window of editorGrid, second part: undo inside the window, names and focus, writing back, the live preview, drawing the cells.
//@ uses: editorGrid, ui, editor, showToast, runSafely, editorCanvas, scaleThumbnails, documentDecimalMark, escapeHtml, uiIcon, editorTouch (from 19c-grid, 04-texts, 17-editor-core-editor, 03c-interface, 03-helpers, 18-editor-canvas, 17-editor-layouts, 05b-numbers, 03b-icons, 20f-editor-touch-start)
//@ where: editor-only
  /* ---- Undo inside the window ---- */
  Object.assign(editorGrid, {
    /** Keeps the grid as it is before a step, so Ctrl+Z inside the window brings it back. */
    snap(state) {
      state.undo.push(this.copyOf(state));
      if (state.undo.length > 50) state.undo.shift();
      state.redo = [];
      state.typing = null;
      state.typedFrom = null;
    },
    /** The grid's data as a copy that nothing else changes. */
    copyOf(state) { return JSON.parse(JSON.stringify({ spec: state.spec, rows: state.rows, columns: state.columns, heads: state.heads, unitWas: this.unitOf(state), targetWas: null, compareWas: this.comparedWith(state) })); },
    /** The series the selected chart is compared with (data-compare; null: none), or undefined when the grid is not a chart's. */
    comparedWith(state) { const figure = state.spec.chart && (state.chart ? state.chart() : editorCanvas.selected); return figure && figure.matches('.chart') ? (state.compare !== undefined ? state.compare : figure.getAttribute('data-compare')) : undefined; },
    /** Takes a snapshot back into the grid: its data, and the chart's unit (written again, so a pasted unit goes with the paste) and the target line a paste dropped (written back). */
    apply(state, snapshot) {
      const { unitWas, targetWas, compareWas, drop } = snapshot;
      Object.assign(state, JSON.parse(JSON.stringify(snapshot)), { typing: null });
      delete state.unitWas; delete state.targetWas; delete state.compareWas; delete state.drop;
      state.compare = compareWas;   // (a paste may have moved the comparison)
      if (typeof unitWas === 'string') { state.unit = unitWas; state.dirtyUnit = true; }
      state.dropTarget = !!drop;   // (a redo drops the target line again)
      state.restoreTarget = targetWas && targetWas.undo ? targetWas : null;
    },
    /** The grid goes back to `snapshot` (the one a paste took), dropping the steps after it; when it is gone, one step back. */
    restore(state, snapshot) {
      const index = state.undo.indexOf(snapshot);
      if (index < 0) { this.step(state, true); return; }
      state.undo.length = index;
      state.redo = [];
      this.apply(state, snapshot);
    },
    /** Ctrl+Z (`back`) or Ctrl+Y: the grid goes to the step before, or forward again. */
    step(state, back) {
      const from = back ? state.undo : state.redo;
      const active = document.activeElement;
      if (active && state.box.contains(active) && active.matches('[data-c]')) active.blur();   // (its change is written now, not after the grid went back)
      if (!from.length) return;
      const next = from.pop(), now = this.copyOf(state);
      if (next.targetWas && next.targetWas.undo) now.drop = next.targetWas;   // (going back over a dropped target line: going forward drops it again)
      if (next.drop) now.targetWas = next.drop;
      (back ? state.redo : state.undo).push(now);
      this.apply(state, next);
      const at = state.at || { r: 0, c: 0 };
      this.render(state, { row: Math.min(at.r, state.rows.length - 1), column: Math.min(at.c, state.columns - 1) });
      this.later(state);
    },

    /* ---- Showing and writing back ---- */
    /** Says what happened in the window's one status line (a screen reader reads it; no toast, which would say it twice and cover the grid when zoomed in). */
    say(state, text, buttons) {
      const status = state.status;
      status.textContent = text + (this.valueNote(state) ? ' ' + this.valueNote(state) : '');
      (buttons || []).forEach(([label, run]) => { const choice = Object.assign(document.createElement('button'), { type: 'button', textContent: label }); choice.addEventListener('click', run); status.append(' ', choice); });   // (a way to take the decision the other way)
    },
    /** The name of row `r` for a screen reader: its label, else its number (the first row of a table of series: "Series names"). */
    rowName(state, r) { return state.spec.series && !r ? ui('grid.seriesNames') : this.bare(state.rows[r].cells[0]) || String(r + 1); },
    /** The name of column `c`: a series' own name, else the column's. */
    columnName(state, c) { return (state.spec.series && c ? this.bare(state.rows[0].cells[c]) : '') || state.heads[c]; },
    /** Writes the row and series names a screen reader hears in the headers again (after typing a label or a series name). */
    names(state) {
      state.box.querySelectorAll('[data-row-name]').forEach(th => { th.setAttribute('aria-label', this.rowName(state, Number(th.dataset.rowName))); });
      state.box.querySelectorAll('[data-col-name]').forEach(th => { th.setAttribute('aria-label', this.columnName(state, Number(th.dataset.colName))); });
      state.box.querySelectorAll('[data-flag]').forEach(box => { box.setAttribute('aria-label', ui('grid.highlight') + ', ' + this.rowName(state, Number(box.dataset.flag))); });
    },
    /** After the window closed: the keyboard goes to the list field's "Edit data" button (the panel may have been drawn again), when nothing else has it;
        a window opened by Insert › Chart (or a double-click) sends it to the slide, the new element still selected, never back to the menu bar. */
    focusBack(state) {
      const active = document.activeElement, dialog = editor.element && editor.element.querySelector('.editor-dialog');
      if (!dialog || !dialog.hidden) return;
      if (!state.fromField) { if (!active || active === document.body || active.closest('.editor-menubar')) editor.focusRegion(0, true); return; }
      if (active && active !== document.body) return;
      const field = state.locate(), area = field && field.isConnected && field.closest('.editor-field');
      const button = area && area.querySelector('[data-action="edit-grid"], [data-form="grid"]');
      if (button && button.getClientRects().length) button.focus({ preventScroll: true });
    },
    /** What a screen reader says for cell (r, c): its row and its column, "Accuracy, Ours" (a table of series: the names row says "Series names"). */
    cellName(state, r, c) {
      if (state.spec.series && !r) return (c ? this.bare(state.rows[0].cells[c]) || state.heads[c] : state.heads[0]) + ', ' + ui('grid.seriesNames');
      const row = this.bare(state.rows[r].cells[0]) || String(r + 1);
      return c ? row + ', ' + (state.spec.series ? this.bare(state.rows[0].cells[c]) || state.heads[c] : state.heads[c]) : state.heads[0] + ', ' + row;
    },
    /** Marks one cell that cannot be read (a red mark with the reason) and updates the count under the grid. */
    mark(state, input) {
      const reason = this.problem(state, Number(input.dataset.r), Number(input.dataset.c));
      input.classList.toggle('is-bad-number', !!reason);
      input.title = reason;
      if (reason) { input.setAttribute('aria-invalid', 'true'); input.setAttribute('aria-describedby', 'grid-bad-note'); } else { input.removeAttribute('aria-invalid'); input.removeAttribute('aria-describedby'); }
      const bad = state.box.querySelectorAll('.is-bad-number').length, note = state.box.querySelector('.grid-bad');
      note.hidden = !bad;
      note.textContent = bad ? ui(bad === 1 ? 'grid.badCellOne' : 'grid.badCells', { count: bad }) : '';
    },
    /** After a pause in typing the lines are written to the field, so the slide behind shows them. */
    later(state) {
      clearTimeout(state.timer);
      if (state.live) state.timer = setTimeout(() => this.commit(state, false), 500);
    },
    /** Writes the rows back as the lines of the field and lets the field's own change take it. The first write is the one undo step; later ones take its place. Nothing when nothing changed or too few rows are left. */
    commit(state, final) {
      const lines = state.rows.map(row => this.join(row, state.spec)).filter(Boolean).join('\n'), min = state.spec.min || 1;
      const on = state.compare !== undefined && (state.chart ? state.chart() : editorCanvas.selected), figure = on && on.matches('.chart') ? on : null;
      const compare = figure && state.compare !== figure.getAttribute('data-compare');
      if (lines === state.last && !state.dirtyUnit && !state.paste && !state.dropTarget && !state.restoreTarget && !state.setDecimal && !compare) return;
      if (lines.split('\n').length < min || !lines) { if (final) showToast(ui('fx.set.tooFew', { min })); return; }   // (the field keeps its lines)
      const field = state.locate(), top = editor.history[editor.history.length - 1];
      if (state.percentOnly && String(this.unitOf(state) || '').trim() === '%' && this.highest(state) > 100) { state.percentOnly = false; state.unit = ''; const unitInput = state.box.querySelector('[data-grid-unit]'); if (unitInput) unitInput.value = ''; this.say(state, ui('grid.percentReset')); }
      field.value = lines;
      if (state.unit !== undefined) field.dataset.gridUnit = state.unit;   // (the Rows change writes the unit with the rows: one undo step)
      state.dirtyUnit = false;
      if (compare) field.dataset.gridCompare = state.compare === null ? '' : state.compare;   // (written with the rows, in the same undo step)
      state.compare = undefined;
      if (state.dropTarget) { field.dataset.gridDrop = '1'; state.dropTarget = false; }   // (the chart drops its target line in the same undo step)
      if (state.restoreTarget) { field.dataset.gridTarget = JSON.stringify({ value: state.restoreTarget.value, label: state.restoreTarget.label }); state.restoreTarget = null; }   // (Keep: the chart gets its target line back in the same undo step)
      if (state.remark) { field.dataset.gridSamples = '1'; state.remark = false; }   // (the layout's example subtitle is an example again)
      if (state.setDecimal) { field.dataset.gridDecimal = state.setDecimal; state.setDecimal = null; }   // (the deck writes numbers with a decimal comma, in the same undo step)
      if (state.paste) { field.dataset.gridPaste = JSON.stringify(state.paste); state.paste = null; }   // (the setting writes the header names and drops what no longer fits, in the same undo step)
      field.dataset.gridWindow = '1';   // (the form view writes it at once, so the undo steps can be counted here)
      field.dispatchEvent(new Event('change', { bubbles: true }));
      delete field.dataset.gridWindow;
      state.last = lines;
      this.drawPreview(state);
      this.showNote(state);
      if (editor.history[editor.history.length - 1] !== top) { if (state.stepped) editor.takeStepBack(); state.stepped = true; }   // (one undo step for the whole window)
    },
    /** The small picture of the slide in the window, drawn again after each write (the slide itself is behind the window). */
    drawPreview(state) {
      runSafely('grid preview', () => {
        state.preview.querySelector('.editor-thumb-stage').replaceChildren(editorCanvas.stillCopyOf(editorForm.slideOf(state.locate()) || editor.selected, editor.modelAssets()));
        scaleThumbnails(state.preview);
      });
    },
    /** A number cell as the grid shows it: in a decimal-comma deck "1234.5" is "1234,5" (the cell itself stays as stored, with a point). */
    show(state, r, c) { return this.isNumber(state, r, c) ? this.showText(state.rows[r].cells[c], true) : state.rows[r].cells[c]; },
    /** A stored number text with the deck's decimal mark: only a plain "12.5" (no thousands comma in it) changes. */
    showText(text, number) { return number && documentDecimalMark() === ',' && !/,/.test(text) && /^[^\d]*-?\d+\.\d+[^\d.]*$/.test(text) ? text.replace('.', ',') : text; },
    /** The chart's unit as the window shows it (a paste's own unit first); null when the list is no chart. */
    unitOf(state) {
      const on = state.spec.chart && (state.chart ? state.chart() : editorCanvas.selected), figure = on && on.matches('.chart') ? on : null;
      return state.unit !== undefined ? state.unit : figure ? figure.getAttribute('data-unit') || '' : null;
    },
    /** Draws the grid and its tools (the status line between them stays); `at`: the cell to put the typing in. */
    render(state, at) {
      state.quiet = true;   // (the cell that is replaced must not write its late change into the data)
      const { spec, rows, columns } = state, series = !!spec.series, full = rows.length >= (spec.max || 99), tooFew = rows.length < (spec.min || 1);
      const button = (act, label, extra, icon) => '<button type="button" data-grid-act="' + act + '"' + (extra || '') + (icon ? ' tabindex="-1" aria-label="' + escapeHtml(label) + '" title="' + escapeHtml(label) + '">' + uiIcon(icon) + '</button>' : '>' + escapeHtml(label) + '</button>');   // (the tools in a header are no Tab stops: Tab goes from cell to cell; Ctrl+− and Ctrl+Shift+= do their work)
      const cell = (r, c) => '<td aria-selected="false"' + ((rows[r].notes || [])[c] ? ' class="has-note"' : '') + '><input size="1" data-r="' + r + '" data-c="' + c + '" value="' + escapeHtml(this.show(state, r, c)) + '" aria-label="' + escapeHtml(this.cellName(state, r, c)) + '"></td>';
      const sort = c => (rows.length - (series ? 1 : 0) > 1 ? this.sortButtonHtml(state, c) : '');
      const head = (name, c) => '<th scope="col"' + (series && c > 0 ? ' data-col-name="' + c + '" aria-label="' + escapeHtml(this.columnName(state, c)) + '"' : '') + '>' + (series && c > 0 && (spec.colours || [])[c - 1] ? '<i class="data-chip" style="background:' + escapeHtml(spec.colours[c - 1]) + '"></i>' : '') +
        (series && c > 0 ? escapeHtml(name) + sort(c) + '<span class="data-col-tools" aria-hidden="true">' + button('col-left', ui('grid.colLeft'), ' data-c="' + c + '"' + (c < 2 ? ' disabled' : ''), 'back') + button('col-right', ui('grid.colRight'), ' data-c="' + c + '"' + (c >= columns - 1 ? ' disabled' : ''), 'chevron') + button('col-delete', ui('grid.colDelete'), ' data-c="' + c + '"' + (columns <= 3 ? ' disabled' : ''), 'close') + '</span>' : escapeHtml(name) + sort(c)) + '</th>';   // (a series column is named by its series for a screen reader, not by its letter; a row by its label, not its tools)
      state.top.innerHTML = '<p class="editor-note">' + escapeHtml(ui(editorTouch.on ? 'grid.hintTouch' : 'grid.hint')) + '</p>' +
        (editorTouch.on ? '' : '<details class="grid-keys"' + (state.keysOpen ? ' open' : '') + '><summary>' + escapeHtml(ui('grid.keys')) + '</summary><p class="editor-note">' + escapeHtml(ui('grid.keysText')) + '</p></details>') +   // (round 250: the keys on request, the grid in sight at once)
        '<div class="data-top"><div class="data-tools" role="toolbar" aria-label="' + escapeHtml(ui('grid.tools')) + '">' + [['paste', 'grid.paste', 'clipboard'], ['import', 'grid.import', 'upload'], ['export', 'grid.export', 'download'], ['copy-all', 'grid.copyAll', 'copy'], ['clear', 'grid.clear', 'trash']].map(([act, label, icon]) => '<button type="button" data-grid-act="' + act + '">' + uiIcon(icon) + escapeHtml(ui(label)) + '</button>').join('') + this.totalButtonHtml(state) + '</div></div>' +
        '<div class="data-grid-wrap"><table class="data-grid" role="grid" aria-multiselectable="true" aria-label="' + escapeHtml(state.name) + '"><thead><tr><th class="data-corner" tabindex="0" title="' + escapeHtml(ui('grid.cornerTip')) + '" aria-label="' + escapeHtml(ui('grid.cornerTip')) + '"></th>' +
        state.heads.map(head).join('') + (spec.flag ? '<th class="data-flag" scope="col">' + escapeHtml(ui('grid.highlight')) + '</th>' : '') + '</tr></thead><tbody>' +
        rows.map((row, r) => '<tr><th class="data-rownum" scope="row" data-row-name="' + r + '" aria-label="' + escapeHtml(this.rowName(state, r)) + '"><span class="data-row-tools" aria-hidden="true">' + (series && !r ? '' : button('up', ui('grid.rowUp'), ' data-r="' + r + '"' + (r <= (series ? 1 : 0) ? ' disabled' : ''), 'arrowUp') + button('down', ui('grid.rowDown'), ' data-r="' + r + '"' + (r >= rows.length - 1 ? ' disabled' : ''), 'arrowDown')) +
          (series && !r ? '' : button('delete', ui('data.deleteRow') + ': ' + (this.bare(row.cells[0]) || r + 1), ' data-r="' + r + '"', 'close')) + '</span>' + this.sparkHtml(state, r) + '</th>' +
          state.heads.map((x, c) => cell(r, c)).join('') +
          (spec.flag ? '<td class="data-flag"><input type="checkbox" tabindex="-1" data-flag="' + r + '"' + (row.flag ? ' checked' : '') + ' aria-label="' + escapeHtml(ui('grid.highlight') + ', ' + this.rowName(state, r)) + '"></td>' : '') + '</tr>').join('') + '</tbody>' + this.totalHtml(state) + '</table></div>' +
        (tooFew ? '<p class="editor-note is-warning">' + escapeHtml(ui('fx.set.tooFew', { min: spec.min })) + '</p>' : '') +
        '<p class="editor-note is-warning grid-bad" id="grid-bad-note" hidden></p>';
      state.status.textContent = '';   // (what a step says comes after it is drawn)
      state.tail.innerHTML = (this.unitOf(state) === null ? '' : '<label class="grid-unit">' + escapeHtml(ui('grid.unit')) + ' <input data-grid-unit size="6" value="' + escapeHtml(this.unitOf(state)) + '"></label>') +
        '<div class="editor-buttons">' + button('add', ui('data.addRow'), full ? ' disabled' : '') +
          (this.canAddSeries(state) || series ? button('add-series', ui('grid.addSeries'), this.canAddSeries(state) ? '' : ' disabled') : '') + (series ? button('remove-series', ui('grid.removeSeries'), columns <= 3 ? ' disabled' : '') : '') + '</div>';
      const keys = state.top.querySelector('.grid-keys');
      if (keys) keys.addEventListener('toggle', () => { state.keysOpen = keys.open; });   // (open stays open when the grid is drawn again)
      state.tail.appendChild(state.file);
      state.box.querySelector('.data-top').appendChild(state.preview);
      this.drawPreview(state);
      this.showNote(state);
      state.box.querySelectorAll('input[data-r][data-c]').forEach(input => { if (this.problem(state, Number(input.dataset.r), Number(input.dataset.c))) this.mark(state, input); });
      state.sel = null;
      this.closeSortMenu(state);
      this.refreshTools(state);
      if (spec.notes) this.noteFormHtml(state);
      state.quiet = false;
      const target = at && state.box.querySelector('[data-r="' + at.row + '"][data-c="' + at.column + '"]');
      if (target) this.goTo(target);
    },
  });
