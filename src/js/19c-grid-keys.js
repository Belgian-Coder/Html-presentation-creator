//@ Section 19c: the keys and events of the grid window (typing, arrows, Tab, Enter, ranges, Delete, Insert, copy, paste, drop of a file).
//@ uses: editorGrid, ui, dataParse, dataNumber, dataUnitText, dataTsv, documentDecimalMark (from 19c-grid, 04-texts, 19c-grid-data, 05b-numbers)
//@ where: editor-only
  /* ---- The keys and events of the grid window ---- */
  Object.assign(editorGrid, {
    /** The events of the window, once: typing, keys, paste, copy, ranges, buttons, drop of a file. */
    listen(state) {
      this.listenTyping(state);
      if (state.spec.notes) this.noteEvents(state);
      this.listenRanges(state);
      this.listenClipboard(state);
      state.box.addEventListener('click', event => {
        const act = event.target.closest('[data-grid-act]');
        if (act) this.gridButton(state, act);
      });
    },
    /** Typing in a cell, the unit and the highlight ticks: one undo step per cell typed, a typed number read like a pasted one. */
    listenTyping(state) {
      const { box } = state;
      box.addEventListener('input', event => {
        const input = event.target;
        if (!input.matches('[data-c]')) return;
        state.rows[input.dataset.r].cells[input.dataset.c] = input.value;
        this.mark(state, input);
        if (input.dataset.c === '0' || input.dataset.r === '0') this.names(state);
        this.refreshTools(state, Number(input.dataset.r));
        this.later(state);
      });
      box.addEventListener('input', event => { if (event.target.matches('[data-grid-unit]')) { state.unit = event.target.value; state.dirtyUnit = true; state.percentOnly = false; this.later(state); } });
      box.addEventListener('beforeinput', event => {   // (typing in one cell is one step; Esc takes it back while the cell has the keyboard)
        const input = event.target;
        if (!input.matches('[data-r][data-c]') || state.typing === input) return;
        this.snap(state);
        state.typing = input;
        state.typedFrom = { input, value: state.rows[input.dataset.r].cells[input.dataset.c], snap: state.undo[state.undo.length - 1] };
      });
      box.addEventListener('focusout', event => { if (state.typedFrom && state.typedFrom.input === event.target) state.typedFrom = null; });
      box.addEventListener('change', event => {   // (a number typed in a cell is read like a pasted one: "12,5%" is "12.5%")
        const input = event.target;
        if (!input.matches('[data-c]') || state.quiet || !input.isConnected || !this.isNumber(state, Number(input.dataset.r), Number(input.dataset.c))) return;
        const number = input.value.trim() && dataNumber(input.value, documentDecimalMark() === ',');
        if (number && this.showText(number.text, true) !== input.value) {
          if (number.moved && this.unitOf(state) !== null) { if (state.typing !== input) this.snap(state); state.unit = dataUnitText(number.moved); state.dirtyUnit = true; const unitInput = state.box.querySelector('[data-grid-unit]'); if (unitInput) unitInput.value = state.unit; this.say(state, ui('grid.unitSet', { unit: number.moved })); }
          input.value = this.showText(number.text, true); state.rows[input.dataset.r].cells[input.dataset.c] = number.text; this.later(state);
        }
      });
      box.addEventListener('change', event => { if (event.target.matches('[data-flag]')) { this.snap(state); state.rows[event.target.dataset.flag].flag = event.target.checked; this.later(state); } });
    },
    /** The cell with the keyboard, ranges picked by Shift+click or a drag, the keys and the fill handle. */
    listenRanges(state) {
      const { box } = state;
      box.addEventListener('focusin', event => {
        const input = event.target.closest('[data-r][data-c]');
        if (!input) return;
        state.at = { r: Number(input.dataset.r), c: Number(input.dataset.c) };
        if (!state.keepAnchor) { state.anchor = state.at; this.pick(state, null); }
      });
      box.addEventListener('mousedown', event => {
        const input = event.target.closest('[data-r][data-c]');
        editorGrid.tabRun = null;
        if (!input || !event.shiftKey || !state.anchor) return;
        event.preventDefault();
        this.extend(state, input);
      });
      box.addEventListener('mouseover', event => {
        const input = event.buttons === 1 && state.anchor && event.target.closest('[data-r][data-c]');
        if (input && (Number(input.dataset.r) !== state.anchor.r || Number(input.dataset.c) !== state.anchor.c)) this.extend(state, input);
      });
      box.addEventListener('keydown', event => this.onWindowKey(state, event));
      box.addEventListener('pointerdown', event => { if (event.target.closest('.grid-fill')) this.dragFill(state, event); });
    },
    /** Copy and paste of a range, and a file dropped on the window. */
    listenClipboard(state) {
      const { box } = state;
      box.addEventListener('copy', event => {
        if (!state.sel) return;
        const rows = this.range(state).map(row => row.map(cell => cell.text));
        event.clipboardData.setData('text/plain', dataTsv(rows));
        event.preventDefault();
        this.say(state, ui('grid.copied', { rows: this.rowsOf(rows.length), columns: this.colsOf(rows[0].length) }));
      });
      box.addEventListener('paste', event => {
        const { text, table } = this.clip(event), input = event.target.closest('[data-r][data-c]');
        if (input && !/[\t\n]/.test(text.replace(/\n+$/, ''))) return;   // (one value: the cell takes it as usual)
        if (!input && event.target.closest('input, textarea')) return;   // (the unit, a callout's words: their own field)
        event.preventDefault();
        if (!input) { this.replaceAll(state, text, table); return; }
        const parsed = dataParse(text, table), at = state.sel ? { row: state.sel.r0, column: state.sel.c0 } : { row: Number(input.dataset.r), column: Number(input.dataset.c) };
        const whole = !state.sel && !at.row && !at.column && parsed.rows.length > 1 && parsed.rows.some(row => row.length > 1);   // (a whole table in the first cell replaces everything, like the Paste button)
        this.fill(state, parsed, at, whole);
      });
      box.addEventListener('dragover', event => { if (event.dataTransfer && Array.from(event.dataTransfer.types).includes('Files')) { event.preventDefault(); box.classList.add('is-drop'); } });
      box.addEventListener('dragleave', event => { if (!box.contains(event.relatedTarget)) box.classList.remove('is-drop'); });
      box.addEventListener('drop', event => {
        box.classList.remove('is-drop');
        const file = event.dataTransfer && event.dataTransfer.files[0];
        if (!file) return;
        event.preventDefault();
        this.importFile(state, file);
      });
    },
    /** A button of the window (data-grid-act): rows, series, columns, file, clipboard, sort and total. */
    gridButton(state, act) {
      const at = Number(act.dataset.r), column = Number(act.dataset.c), what = act.dataset.gridAct;
      if (what === 'add') this.addRow(state, true);
      else if (what === 'add-series') this.changeSeries(state, 1);
      else if (what === 'remove-series') this.changeSeries(state, -1);
      else if (what === 'delete') this.removeRow(state, at);
      else if (what === 'up' || what === 'down') this.moveRow(state, at, what === 'up' ? -1 : 1);
      else if (what === 'col-left' || what === 'col-right') this.moveColumn(state, column, what === 'col-left' ? -1 : 1);
      else if (what === 'col-delete') this.removeColumn(state, column);
      else if (what === 'import') state.file.click();
      else if (what === 'export') this.exportFile(state);
      else if (what === 'copy-all') this.copyAll(state);
      else if (what === 'clear') this.clear(state);
      else if (what === 'paste') this.pasteButton(state);
      else if (what === 'sort') this.sortMenu(state, column, act);
      else if (what === 'total') this.switchTotal(state);
    },
    /** Keys of the window: Ctrl+Z stays in the cell, Ctrl+Enter closes, Esc first takes back the typing in a cell, Alt+arrows move a row or series, Shift+arrows pick a range,
        Shift+Space a row, Ctrl+Space a column, Space on a picked row switches its highlight, Ctrl+− deletes and Ctrl+Shift+= inserts a row (a series when a column is picked),
        Tab or → after typing in the last column adds a series, Delete clears a range, F2 selects or ends the text; else the spreadsheet keys. */
    onWindowKey(state, event) {
      const { key } = event, input = event.target.closest('[data-r][data-c]'), ctrl = event.ctrlKey || event.metaKey;
      if (ctrl && /^[zy]$/i.test(key)) {   // (Ctrl+Z here undoes the window's own steps; the slide's undo waits until the window closes)
        event.stopPropagation();
        if (input) { event.preventDefault(); this.step(state, key.toLowerCase() === 'z' && !event.shiftKey); }
        return;
      }
      if (key === 'Enter' && ctrl) { event.preventDefault(); editor.closeDialog(); return; }
      if (!input) return;
      const row = Number(input.dataset.r), column = Number(input.dataset.c), plain = !ctrl && !event.altKey;
      if (key === 'Escape' && plain && !event.shiftKey && this.undoTyping(state, input)) { event.preventDefault(); event.stopPropagation(); return; }
      if (ctrl && !event.altKey && (key === '-' || event.code === 'Minus' || event.code === 'NumpadSubtract')) { event.preventDefault(); this.deleteKey(state, row, column); return; }
      if (ctrl && !event.altKey && (key === '+' || event.code === 'NumpadAdd' || (event.code === 'Equal' && event.shiftKey))) { event.preventDefault(); this.insertKey(state, row, column); return; }
      if (ctrl && !event.altKey && !event.shiftKey && key.toLowerCase() === 'd') { event.preventDefault(); this.fillDownKey(state, row, column); return; }
      if (event.altKey && event.shiftKey && !ctrl && (key === 'ArrowUp' || key === 'ArrowDown')) { event.preventDefault(); this.sortKey(state, column, key === 'ArrowUp'); return; }
      if (key === ' ' && !event.altKey && (event.shiftKey !== ctrl)) { event.preventDefault(); this.pickWhole(state, ctrl ? 'column' : 'row', row, column); return; }
      if (key === ' ' && plain && !event.shiftKey && state.spec.flag && state.sel && state.sel.whole === 'row' && state.sel.r0 === state.sel.r1) { event.preventDefault(); this.switchFlag(state, state.sel.r0); return; }
      if (plain && !event.shiftKey && column === state.columns - 1 && input.value.trim() && state.typedFrom && state.typedFrom.input === input && !(state.spec.series && !row) && this.canAddSeries(state) && (key === 'Tab' || (key === 'ArrowRight' && input.selectionStart === input.value.length))) {
        event.preventDefault();
        if (key === 'Tab') this.noteTab(input); else this.tabRun = null;
        this.changeSeries(state, 1, row);
        return;
      }
      if (event.altKey && (key === 'ArrowUp' || key === 'ArrowDown')) { event.preventDefault(); this.moveRow(state, row, key === 'ArrowUp' ? -1 : 1, column); return; }
      if (event.altKey && (key === 'ArrowLeft' || key === 'ArrowRight') && state.spec.series) { event.preventDefault(); this.moveColumn(state, column, key === 'ArrowLeft' ? -1 : 1, row); return; }
      if (event.shiftKey && !event.altKey && !ctrl && ['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight'].includes(key)) {
        const sideways = key === 'ArrowLeft' || key === 'ArrowRight', whole = input.selectionStart === 0 && input.selectionEnd === input.value.length;
        const atEdge = key === 'ArrowLeft' ? input.selectionStart === 0 : input.selectionEnd === input.value.length;
        if (!sideways || state.sel || whole || atEdge) {   // (inside the text, Shift+← → still picks letters)
          const target = this.near(input, key === 'ArrowDown' ? 1 : key === 'ArrowUp' ? -1 : 0, key === 'ArrowRight' ? 1 : key === 'ArrowLeft' ? -1 : 0);
          event.preventDefault();
          if (target) this.extend(state, target);
          return;
        }
      }
      if ((key === 'Delete' || key === 'Backspace') && state.sel) {
        event.preventDefault();
        this.snap(state);
        const cells = this.range(state).flat();
        cells.forEach(cell => { state.rows[cell.r].cells[cell.c] = ''; });
        this.render(state, { row, column });
        this.say(state, ui(cells.length === 1 ? 'grid.clearedOne' : 'grid.clearedCells', { count: cells.length }));
        this.later(state);
        return;
      }
      if (key === 'F2') { event.preventDefault(); if (input.selectionStart === 0 && input.selectionEnd === input.value.length) input.setSelectionRange(input.value.length, input.value.length); else input.select(); return; }
      this.onKey(event, (x, at) => { this.addRow(state, true, at); });
    },

    /* ---- A range of cells (Shift+arrows, Shift+click, drag): copied as tab text, cleared with Delete ---- */
    /** Picks the cells from the anchor to `input` and keeps the typing in `input`. */
    extend(state, input) {
      state.keepAnchor = true;
      input.focus({ preventScroll: true });
      state.keepAnchor = false;
      const a = state.anchor, b = { r: Number(input.dataset.r), c: Number(input.dataset.c) };
      this.pick(state, { r0: Math.min(a.r, b.r), c0: Math.min(a.c, b.c), r1: Math.max(a.r, b.r), c1: Math.max(a.c, b.c) });
      this.saySelected(state);
    },
    /** Says the size of the picked range ("2 × 2 selected"). */
    saySelected(state) {
      const sel = state.sel;
      if (sel) this.say(state, ui('grid.selected', { rows: sel.r1 - sel.r0 + 1, columns: sel.c1 - sel.c0 + 1 }));
    },
    /** Shift+Space (`what` 'row') or Ctrl+Space ('column'): picks the whole row or column of the cell, as in Excel. */
    pickWhole(state, what, row, column) {
      const sel = what === 'row' ? { r0: row, r1: row, c0: 0, c1: state.columns - 1 } : { r0: 0, r1: state.rows.length - 1, c0: column, c1: column };
      state.anchor = { r: sel.r0, c: sel.c0 };
      this.pick(state, Object.assign(sel, { whole: what }));
      const name = what === 'row' ? this.rowName(state, row) : this.columnName(state, column);
      this.say(state, ui(what === 'row' ? 'grid.rowPicked' : 'grid.columnPicked', { name }) + (what === 'row' && state.spec.flag ? ' ' + ui('grid.spaceHighlight') : ''));
    },
    /** Switches the highlight of row `at` (Space on a picked row: the check box is no Tab stop) and says it. */
    switchFlag(state, at) {
      this.snap(state);
      const row = state.rows[at];
      row.flag = !row.flag;
      const box = state.box.querySelector('[data-flag="' + at + '"]');
      if (box) box.checked = row.flag;
      this.say(state, ui(row.flag ? 'grid.highlightOn' : 'grid.highlightOff', { name: this.rowName(state, at) }));
      this.later(state);
    },
    /** Ctrl+−: deletes the picked series (a whole column picked in a table of series), else the picked rows or the row of the cell; says it. */
    deleteKey(state, row, column) {
      const sel = state.sel;
      if (sel && sel.whole === 'column' && state.spec.series && sel.c0 >= 1) {
        const name = this.columnName(state, sel.c0);
        if (state.columns <= 3) { this.say(state, ui('grid.keepTwo')); return; }
        this.removeColumn(state, sel.c0, row);
        this.say(state, ui('grid.seriesDeleted', { name }));
        return;
      }
      const at = sel && sel.whole === 'row' ? sel.r0 : row;
      if (state.spec.series && !at) { this.say(state, ui('grid.namesStay')); return; }
      const name = this.rowName(state, at);
      this.removeRow(state, at, column);
      this.say(state, ui('grid.rowDeleted', { name }));
    },
    /** Ctrl+Shift+= (Ctrl++): inserts an empty series before the picked column (a whole column picked in a table of series), else an empty row above the cell's row; says it. */
    insertKey(state, row, column) {
      const sel = state.sel;
      if (sel && sel.whole === 'column' && state.spec.series && sel.c0 >= 1) { this.insertColumn(state, sel.c0, row); return; }
      this.insertRow(state, sel && sel.whole === 'row' ? sel.r0 : row, column);
    },
    /** Esc in a cell while its typing is fresh: the cell gets back what it held before (one Esc); true when there was something to take back (a second Esc closes). */
    undoTyping(state, input) {
      const typed = state.typedFrom, r = Number(input.dataset.r), c = Number(input.dataset.c);
      if (!typed || typed.input !== input || state.rows[r].cells[c] === typed.value) { state.typedFrom = null; return false; }
      state.rows[r].cells[c] = typed.value;
      input.value = this.show(state, r, c);
      input.select();
      if (state.undo[state.undo.length - 1] === typed.snap) state.undo.pop();   // (no empty step left behind)
      state.typing = null;
      state.typedFrom = null;
      this.mark(state, input);
      if (!c || !r) this.names(state);
      this.say(state, ui('grid.typingUndone'));
      this.later(state);
      return true;
    },
    /** Marks the cells of `sel` (or none). */
    pick(state, sel) {
      state.sel = sel;
      state.box.querySelectorAll('td.is-picked').forEach(cell => cell.classList.remove('is-picked'));
      state.box.querySelectorAll('td[aria-selected="true"]').forEach(cell => cell.setAttribute('aria-selected', 'false'));
      if (!sel) { this.placeHandle(state); return; }
      state.box.querySelectorAll('input[data-r][data-c]').forEach(input => {
        const r = Number(input.dataset.r), c = Number(input.dataset.c);
        if (r >= sel.r0 && r <= sel.r1 && c >= sel.c0 && c <= sel.c1) { input.closest('td').classList.add('is-picked'); input.closest('td').setAttribute('aria-selected', 'true'); }
      });
      this.placeHandle(state);
    },
    /** The picked cells as rows of { r, c, text }. */
    range(state) {
      const { r0, c0, r1, c1 } = state.sel, out = [];
      for (let r = r0; r <= r1; r++) { const line = []; for (let c = c0; c <= c1; c++) line.push({ r, c, text: state.rows[r].cells[c] }); out.push(line); }
      return out;
    },
  });
