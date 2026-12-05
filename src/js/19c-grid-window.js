//@ Section 19c: the "Edit as a grid" window of editorGrid (cells, paste from Excel and CSV, import and export, row and column tools, ranges, checks, live preview).
//@ uses: editorGrid, editorCanvas, scaleThumbnails, runSafely, editor, escapeHtml, ui, uiIcon, showToast, askToConfirm, downloadFile, clamp, dataParse, dataNumber, dataUnitText, dataDecimalMark, dataHasHeader, dataBlankCorner, dataDecode, dataTsv, dataCsv, dataFileName, multiplesCells, documentDecimalMark (from 19c-grid, 17-editor-core, 03-helpers, 13-settings, 19c-grid-data, 07-fx-analysis, 05-sync)
//@ where: editor-only
  /* ===========================================================================
     19c. THE GRID WINDOW (round 150)
       One window for every list field of a chart or effect (the field's `data-grid` shape, see editorGrid above). The cells are the
       field's lines; every edit is written back after a short pause (so the slide behind shows it) and the whole window is ONE undo
       step. Paste (a cell: fills from there and grows; the corner or the Paste button: replaces all), Import and Export CSV, Copy all
       (tab text: Excel takes it), Clear, row tools (Alt+↑ ↓), series tools (Alt+← →), a range (Shift+arrows, drag) that copies as tab text. Ctrl+Z and Ctrl+Y inside the window undo and redo its steps (a paste, a clear, a move, typing in one cell).
       state: { spec, rows [{ flag, cells, notes }], columns, heads, field, locate, live, box, before, last, stepped, timer, at, anchor, sel, undo, redo, typing }.
     =========================================================================== */
  const GRID_YES = /^(x|y|yes|true|1|\*|✓|✔|ja|oui)$/i;   // (a cell that switches a highlight on)
  Object.assign(editorGrid, {
    /** The name of column `column` of a shape: its own text, or the ui key it names; '' when it has none. */
    headOf(spec, column) {
      if (spec.headTexts && spec.headTexts[column]) return spec.headTexts[column];
      if (spec.heads && spec.heads[column]) return ui(spec.heads[column]);
      return spec.mode === 'pair' ? ui(['grid.label', 'grid.value', 'grid.note'][column]) : (spec.mode === 'values' && !column ? ui('grid.name') : '');
    },
    /** The shape of a list of lines "* Name: 9, 8, 7": a name, then one number per column in `names` (the texts above the numbers). */
    valuesSpec(names, min, max, header) {
      return { mode: 'values', flag: '*', min, max, headTexts: [ui('grid.name')].concat(names), numbers: names.map((x, at) => at + 1), header: header || undefined };   // (header: a pasted header row names the columns on the slide; { resize, min, max } lets the columns grow)
    },
    /** True when cell (row, column) of the grid holds a number (the header line of a table of series does not). */
    isNumber(state, row, column) { return (state.spec.numbers || []).includes(column) && !(state.spec.series && row === 0); },
    /** What is wrong with a cell, as words ('' when it is fine): a number cell that holds no digit. */
    problem(state, row, column) {
      const text = state.rows[row].cells[column];
      return text && this.isNumber(state, row, column) && !/\d/.test(text) ? ui('grid.notNumber', { text }) : '';
    },
    /** The grid as cells of text: the column names first (a table of series has its names in its first row), a highlight column last ("x"). */
    matrix(state) {
      const { spec } = state, flag = spec.flag ? [ui('grid.highlight')] : [];
      const body = state.rows.filter(row => row.cells.some(Boolean)).map(row => (spec.series && row === state.rows[0] ? row.cells.map(this.bare) : row.cells).concat(spec.flag ? [row.flag ? 'x' : ''] : []));   // (the names of series are written without their highlight mark)
      return (spec.series ? [] : [state.heads.concat(flag)]).concat(body);
    },
    /** True when the first of `rows` is the names of the columns: numbers below words, or the names this grid has. */
    isHeader(state, rows) {
      const names = state.heads.concat([ui('grid.highlight')]).map(name => name.toLowerCase());
      return dataHasHeader(rows) || rows[0].filter(cell => names.includes(cell.toLowerCase())).length * 2 >= rows[0].length;
    },

    /** Opens the window for a list field (its textarea): the lines as a grid; changes show on the slide after a pause; closing it (Done, Esc, Ctrl+Enter) writes the last ones. */
    open(button) {
      const area = button.closest('.editor-field'), field = area.querySelector('textarea'), spec = JSON.parse(button.dataset.grid);
      const rows = field.value.split('\n').map(line => line.trim()).filter(Boolean).map(line => this.split(line, spec));
      const columns = this.columnsOf(spec, rows.map(row => row.cells.length)), name = area.querySelector('span').textContent;
      rows.forEach(row => { while (row.cells.length < columns) row.cells.push(''); row.cells.length = columns; });
      const before = rows.map(row => this.join(row, spec)).filter(Boolean).join('\n');
      const dialog = editor.openDialog(ui('grid.title', { name }), { icon: 'grid', done: true });
      const box = document.createElement('div');
      box.className = 'data-box is-grid-window';
      box.innerHTML = '<div class="grid-part"></div><p class="grid-status" role="status" aria-live="polite"></p><div class="grid-part"></div>';   // (the status line stays the same element: a screen reader keeps hearing it)
      dialog.querySelector('.editor-template-grid').replaceChildren(box);
      const key = field.dataset.fxSetting ? '[data-fx-setting="' + field.dataset.fxSetting + '"]' : field.dataset.elementField ? '[data-element-field="' + field.dataset.elementField + '"]' : '';
      const state = { spec, rows, columns, field, box, before, last: before, name, stepped: false, sel: null, live: !!key, undo: [], redo: [], typing: null, typedFrom: null,
        top: box.firstElementChild, status: box.querySelector('.grid-status'), tail: box.lastElementChild,
        locate: () => (key && document.querySelector('textarea' + key)) || field, heads: Array.from({ length: columns }, (x, at) => this.headOf(spec, at) || String.fromCharCode(65 + at)) };
      state.preview = Object.assign(document.createElement('div'), { className: 'grid-preview', innerHTML: '<div class="editor-thumb still-slide"><div class="editor-thumb-stage"></div></div>' });
      state.preview.setAttribute('aria-hidden', 'true');
      state.file = Object.assign(document.createElement('input'), { type: 'file', hidden: true, accept: '.csv,.tsv,.txt,text/csv,text/plain,text/tab-separated-values' });
      state.file.addEventListener('change', () => { const file = state.file.files[0]; state.file.value = ''; if (file) this.importFile(state, file); });
      this.listen(state);
      dialog.querySelector('.editor-template-grid').whenClosed = () => { clearTimeout(state.timer); this.commit(state, true); return () => this.focusBack(state); };   // (the changes stay, Undo takes them all back in one step)
      this.render(state, editorTouch.on ? null : { row: 0, column: 0 });   // (a tablet: no keyboard coming up by itself)
    },
    /** The events of the window, once: typing, keys, paste, copy, ranges, buttons, drop of a file. */
    listen(state) {
      const { box, spec } = state;
      box.addEventListener('input', event => {
        const input = event.target;
        if (!input.matches('[data-c]')) return;
        state.rows[input.dataset.r].cells[input.dataset.c] = input.value;
        this.mark(state, input);
        if (input.dataset.c === '0' || input.dataset.r === '0') this.names(state);
        this.refreshTools(state, Number(input.dataset.r));
        this.later(state);
      });
      box.addEventListener('input', event => { if (event.target.matches('[data-grid-unit]')) { state.unit = event.target.value; state.dirtyUnit = true; this.later(state); } });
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
          if (number.moved && this.unitOf(state) !== null) { this.snap(state); state.unit = dataUnitText(number.moved); state.dirtyUnit = true; const unitInput = state.box.querySelector('[data-grid-unit]'); if (unitInput) unitInput.value = state.unit; this.say(state, ui('grid.unitSet', { unit: number.moved })); }
          input.value = this.showText(number.text, true); state.rows[input.dataset.r].cells[input.dataset.c] = number.text; this.later(state);
        }
      });
      box.addEventListener('change', event => { if (event.target.matches('[data-flag]')) { this.snap(state); state.rows[event.target.dataset.flag].flag = event.target.checked; this.later(state); } });
      if (spec.notes) this.noteEvents(state);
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
      box.addEventListener('click', event => {
        const act = event.target.closest('[data-grid-act]');
        if (!act) return;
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
      });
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

    /* ---- What goes in: paste, a file, the Paste button ---- */
    /** Puts the cells of `parsed` ({ rows, mark }) in the grid from `at` ({ row, column }; `replace`: all of it). A header row names the series (or is left out); rows and series grow to fit, numbers are written plainly; says what happened. */
    fill(state, parsed, at, replace, force) {
      let matrix = parsed.rows.filter(row => row.some(Boolean));
      if (!matrix.length) { this.say(state, ui('data.pasteEmpty')); return; }
      this.snap(state);
      const mine = state.undo[state.undo.length - 1];
      let { spec } = state;
      if (!state.dirtyUnit) state.unit = undefined;
      state.dropTarget = false;
      const width = Math.max(...matrix.map(row => row.length)), notes = [], count = matrix.length;
      const looksHeader = count > 1 && this.isHeader(state, matrix), header = force && force.header !== undefined ? force.header && count > 1 : looksHeader, kept = replace ? this.notesByName(state) : null;
      const figure = spec.chart && editorCanvas.selected && editorCanvas.selected.matches('.chart') ? editorCanvas.selected : null;
      const oldNames = replace && spec.series && state.rows.length ? state.rows[0].cells.map(cell => this.bare(cell)) : [], oldLead = replace && spec.series && state.rows.length ? state.rows[0].cells.map(cell => /^\*/.test(cell)) : [];   // (the highlighted series and the one compared with stay in their columns)
      const compareBefore = force && 'compareBefore' in force ? force.compareBefore : (figure ? figure.getAttribute('data-compare') : null);
      const oldCompare = figure ? oldNames.indexOf((compareBefore || '').trim()) : -1;
      let { row, column } = at;
      if (replace) {   // (a table of series takes as many series as the paste has; two columns are one series)
        state.rows = []; row = 0; column = 0;
        if (spec.series && spec.chart && width < 3) { this.toSingle(state); spec = state.spec; }
        else if (spec.series) { state.columns = clamp(width, 3, 8); state.heads = Array.from({ length: state.columns }, (x, c) => (c ? String.fromCharCode(65 + c) : state.heads[0])); }
      }
      const highlight = spec.flag && column + width > 2 && this.isFlagColumn(matrix, 2 - column, header);   // (a third column is the highlight column only when it looks like one)
      if (spec.chart && !spec.series && column + width > (highlight ? 3 : 2)) { this.toSeries(state); spec = state.spec; }   // (more than one column of numbers: a chart with series)
      if (spec.series && !state.rows.length) state.rows.push({ flag: false, cells: Array.from({ length: state.columns }, (x, c) => (c ? ui('chart.seriesName', { n: c }) : '')) });
      if (spec.series && row === 0 && !header) row = 1;   // (the names stay unless the paste brings its own)
      const names = spec.header && header && !row && !column ? matrix[0].slice(1).map(cell => cell.trim()) : null;   // (a header pasted in the first cell names the columns on the slide too)
      if (names && replace && spec.header.resize) { state.columns = clamp(width, 1 + spec.header.min, 1 + spec.header.max); state.heads = Array.from({ length: state.columns }, (x, c) => state.heads[c] || String.fromCharCode(65 + c)); }
      if (names) state.heads = state.heads.map((head, c) => (c && names[c - 1]) || head);
      if (spec.header && (names || replace)) state.paste = { names: names ? names.filter(Boolean) : null, replace: !!replace };
      if (header && !(spec.series && row === 0)) { matrix = matrix.slice(1); notes.push(ui('grid.usedHeader')); }
      const wanted = spec.series ? clamp(column + width, 3, 8) : state.columns;
      if (wanted > state.columns) this.growColumns(state, wanted);
      const numbers = [];
      matrix.forEach((line, offset) => line.forEach((value, step) => { if (this.isNumber(state, row + offset, column + step)) numbers.push(value); }));
      const comma = force && force.comma ? force.comma === ',' : dataDecimalMark(numbers, parsed.mark === ';' ? ',' : documentDecimalMark()) === ',';   // (one decision for the whole paste)
      const lone = numbers.find(dataLoneMark), units = new Set();
      const flagAt = spec.flag ? state.columns : -1, max = spec.max || 99;
      let cutRows = 0, cutColumns = 0;
      matrix.forEach((line, offset) => {
        const r = row + offset;
        if (r >= max) { cutRows++; return; }
        while (state.rows.length <= r) state.rows.push({ flag: false, cells: new Array(state.columns).fill('') });
        line.forEach((value, step) => {
          const c = column + step;
          if (c === flagAt) { state.rows[r].flag = GRID_YES.test(value); return; }
          if (c >= state.columns) { if (value) cutColumns = Math.max(cutColumns, c - state.columns + 1); return; }
          const number = this.isNumber(state, r, c) ? dataNumber(value, comma) : null;
          if (number && number.moved) units.add(number.moved);
          state.rows[r].cells[c] = number ? number.text : value;
        });
      });
      if (kept && kept.size) state.rows.forEach((each, r) => each.cells.forEach((x, c) => { const note = c && (r || !state.spec.series) && kept.get(this.noteKey(state, r, c)); if (note) (each.notes = each.notes || [])[c] = note; }));   // (callouts stay with their row and series)
      if (replace && spec.series) {
        const head = state.rows[0].cells;
        oldLead.forEach((lead, c) => { if (lead && c && head[c] && !/^\*/.test(head[c]) && !head.some(cell => /^\*/.test(cell))) head[c] = '*' + head[c]; });
        if (figure && oldCompare > 0 && head[oldCompare]) figure.setAttribute('data-compare', this.bare(head[oldCompare])); else if (figure && oldCompare < 0) figure.removeAttribute('data-compare');
      }
      if (figure && units.size === 1) {   // (a short unit after the numbers, "72,4 ms", becomes the chart's unit)
        const unit = dataUnitText([...units][0]);
        if (unit !== this.unitOf(state)) { state.unit = unit; state.dirtyUnit = true; notes.push(ui('grid.unitSet', { unit: unit.trim() })); }
      }
      if (replace && figure) state.remark = true;
      const dropped = replace && figure ? this.dropStale(state, figure, units, notes) : null;
      if (dropped) mine.targetWas = Object.assign({ undo: true }, dropped);   // (undoing the paste writes the target line back)
      if (cutRows) notes.push(ui('grid.cutRows', { count: this.rowsOf(cutRows), max: this.rowsOf(max) }));
      if (cutColumns) notes.push(ui('grid.cutColumns', { count: this.colsOf(cutColumns) }));
      this.render(state, { row: Math.min(Math.max(row, 0), state.rows.length - 1), column });
      const redo = (change) => { this.restore(state, mine); if (figure) { if (compareBefore === null) figure.removeAttribute('data-compare'); else figure.setAttribute('data-compare', compareBefore); } this.fill(state, parsed, at, replace, Object.assign({}, force, { compareBefore }, change)); };   // (the decision is taken back, the paste is read again the other way)
      const buttons = [];
      if (dropped) buttons.push([ui('grid.keepTarget'), () => { state.dropTarget = false; state.restoreTarget = dropped; delete mine.targetWas; this.commit(state, false); this.keptNote(state, dropped); }]);
      if ((figure || (spec.numbers && !spec.chart)) && comma && !document.getElementById('deck').hasAttribute('data-decimal') && documentDecimalMark() !== ',' && numbers.some(value => /\d,\d{1,2}(?!\d)/.test(value) && !dataLoneMark(value))) buttons.push([ui('grid.writeComma'), () => { state.setDecimal = ','; this.commit(state, false); editorCanvas.syncDecimal(); this.render(state, state.at ? { row: state.at.r, column: state.at.c } : undefined); this.say(state, ui('grid.decimalSet')); }]);
      if (lone) { const value = dataNumber(lone, comma); notes.push(ui('grid.readAs', { cell: lone, value: value ? value.value : lone })); buttons.push([ui('grid.switch'), () => redo({ comma: comma ? '.' : ',' })]); }
      if (count > 1 && !header && (matrix[0].some((cell, c) => c && cell && !dataNumber(cell, comma)) || dataBlankCorner(matrix))) buttons.push([ui('grid.useHeader'), () => redo({ header: true })]);
      else if (count > 1 && header) buttons.push([ui('grid.useData'), () => redo({ header: false })]);
      this.say(state, [ui('grid.pasted', { rows: this.rowsOf(count), columns: this.colsOf(width) })].concat(notes).join(' '), buttons);
      this.later(state);
    },
    /** What the status line says after Keep: the target line is back; a target far off the numbers (10 times the largest or more) is said, with a button to drop it again. */
    keptNote(state, kept) {
      const values = [];
      state.rows.forEach((row, r) => row.cells.forEach((cell, c) => { if (this.isNumber(state, r, c) && cell) values.push(parseWrittenNumber(cell).value); }));
      const ratio = dataTargetRatio(values, kept.value), back = ui('grid.targetKept', { target: kept.text });
      if (!ratio) { this.say(state, back); return; }
      this.say(state, back + ' ' + ui('grid.targetFar', { ratio }), [[ui('grid.dropTarget'), () => { state.dropTarget = true; this.commit(state, false); this.say(state, ui('grid.targetDropped', { target: kept.value })); }]]);
    },
    /** A note on numbers the drawing cannot use (the grid's `bad`: "negative" for parts, stages and flows; "levels" for a heatmap's 0 to 4): the cells as words, '' when all is fine. */
    valueNote(state) {
      const kind = state.spec.bad;
      if (!kind) return '';
      const names = [];
      state.rows.forEach((row, r) => row.cells.forEach((cell, c) => {
        if (!cell || !this.isNumber(state, r, c)) return;
        const wrong = kind === 'levels' ? !/^[0-4]$/.test(cell.trim()) : parseWrittenNumber(cell).value < 0;
        if (wrong) names.push(kind === 'levels' ? cell.trim() : (row.cells[0] ? row.cells[0] + ': ' : '') + cell.trim());
      }));
      if (!names.length) return '';
      return ui(kind === 'levels' ? (names.length === 1 ? 'grid.noteLevelOne' : 'grid.noteLevels') : 'grid.noteNegative', { count: names.length, items: names.slice(0, 4).join(', ') + (names.length > 4 ? ', \u2026' : '') });
    },
    /** Shows the value note in the status line after a change (and takes it away again when the numbers are fine). */
    showNote(state) {
      const status = state.status;
      const note = this.valueNote(state);
      if (note) { status.textContent = note; state.noted = note; } else if (state.noted && status.textContent === state.noted) { status.textContent = ''; state.noted = ''; }
    },
    /** After a full replace: the target line is dropped when the rows are written (the old numbers' goal does not fit new data) and returned as { value, label, text } so the status line can offer Keep; a unit that the cells now carry themselves ("€ 4", "12%") is reset; each is said. */
    dropStale(state, figure, units, notes) {
      const held = state.restoreTarget, value = held ? held.value : parseFloat(figure.getAttribute('data-target')), label = held ? held.label : figure.getAttribute('data-target-label') || '';
      let dropped = null;
      state.restoreTarget = null;
      if (Number.isFinite(value)) { dropped = { value, label, text: String(value) }; state.dropTarget = true; notes.push(ui('grid.targetDropped', { target: value })); }
      const unit = this.unitOf(state);
      if (unit && !units.size && !state.dirtyUnit && state.rows.some((row, r) => row.cells.some((cell, c) => this.isNumber(state, r, c) && /[%€$£]/.test(cell)))) { state.unit = ''; state.dirtyUnit = true; notes.push(ui('grid.unitReset', { unit: unit.trim() })); }
      return dropped;
    },
    /** True when column `step` of the pasted rows is a highlight column: it is the column pasted into (a negative step), its header says Highlight, or its cells are all empty or "x" and "yes". */
    isFlagColumn(rows, step, header) {
      if (step < 0) return true;
      const cells = rows.map(line => line[step] || '');
      return (header && cells[0].toLowerCase() === ui('grid.highlight').toLowerCase()) || cells.slice(header ? 1 : 0).every(cell => !cell || GRID_YES.test(cell));
    },
    /** The callouts of the grid by row label and series (or column): kept when a paste replaces everything. */
    notesByName(state) {
      const found = new Map();
      state.rows.forEach((row, r) => (row.notes || []).forEach((note, c) => { if (note && (r || !state.spec.series)) found.set(this.noteKey(state, r, c), note); }));
      return found;
    },
    /** What names the callout of cell (r, c): its row label and its series name (a one-series chart: the column). */
    noteKey(state, r, c) { return state.rows[r].cells[0] + '\u0001' + (state.spec.series ? this.bare(state.rows[0].cells[c]) : c); },
    /** "1 row", "3 rows" (and the columns and cells): the count with its word. */
    rowsOf(count) { return ui(count === 1 ? 'grid.rowOne' : 'grid.rowMany', { count }); },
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
      state.spec = Object.assign({}, state.spec, { mode: 'pipes', series: true, flag: '', min: 2, max: 13, heads: ['grid.label'], numbers: [1, 2, 3, 4, 5, 6, 7] });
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
    /** An empty series put in at column `at` of a table of series (up to 7); the typing goes to its name. */
    insertColumn(state, at, row) {
      if (state.columns >= 8) { this.say(state, ui('grid.seriesMax')); return; }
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
      const columns = clamp(state.columns + step, 3, 8);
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

    /* ---- Undo inside the window ---- */
    /** Keeps the grid as it is before a step, so Ctrl+Z inside the window brings it back. */
    snap(state) {
      state.undo.push(this.copyOf(state));
      if (state.undo.length > 50) state.undo.shift();
      state.redo = [];
      state.typing = null;
      state.typedFrom = null;
    },
    /** The grid's data as a copy that nothing else changes. */
    copyOf(state) { return JSON.parse(JSON.stringify({ spec: state.spec, rows: state.rows, columns: state.columns, heads: state.heads, unitWas: this.unitOf(state), targetWas: null })); },
    /** Takes a snapshot back into the grid: its data, and the chart's unit (written again, so a pasted unit goes with the paste) and the target line a paste dropped (written back). */
    apply(state, snapshot) {
      const { unitWas, targetWas } = snapshot;
      Object.assign(state, JSON.parse(JSON.stringify(snapshot)), { typing: null });
      delete state.unitWas; delete state.targetWas;
      if (typeof unitWas === 'string') { state.unit = unitWas; state.dirtyUnit = true; }
      state.dropTarget = false;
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
      (back ? state.redo : state.undo).push(this.copyOf(state));
      this.apply(state, from.pop());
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
    /** After the window closed: the keyboard goes to the list field's "Edit as a grid" button (the panel may have been drawn again), when nothing else has it. */
    focusBack(state) {
      const active = document.activeElement, dialog = editor.element && editor.element.querySelector('.editor-dialog');
      if ((active && active !== document.body) || !dialog || !dialog.hidden) return;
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
      if (lines === state.last && !state.dirtyUnit && !state.paste && !state.dropTarget && !state.restoreTarget && !state.setDecimal) return;
      if (lines.split('\n').length < min || !lines) { if (final) showToast(ui('fx.set.tooFew', { min })); return; }   // (the field keeps its lines)
      const field = state.locate(), top = editor.history[editor.history.length - 1];
      field.value = lines;
      if (state.unit !== undefined) field.dataset.gridUnit = state.unit;   // (the Rows change writes the unit with the rows: one undo step)
      state.dirtyUnit = false;
      if (state.dropTarget) { field.dataset.gridDrop = '1'; state.dropTarget = false; }   // (the chart drops its target line in the same undo step)
      if (state.restoreTarget) { field.dataset.gridTarget = JSON.stringify({ value: state.restoreTarget.value, label: state.restoreTarget.label }); state.restoreTarget = null; }   // (Keep: the chart gets its target line back in the same undo step)
      if (state.remark) { field.dataset.gridSamples = '1'; state.remark = false; }   // (the layout's example subtitle is an example again)
      if (state.setDecimal) { field.dataset.gridDecimal = state.setDecimal; state.setDecimal = null; }   // (the deck writes numbers with a decimal comma, in the same undo step)
      if (state.paste) { field.dataset.gridPaste = JSON.stringify(state.paste); state.paste = null; }   // (the setting writes the header names and drops what no longer fits, in the same undo step)
      field.dispatchEvent(new Event('change', { bubbles: true }));
      state.last = lines;
      this.drawPreview(state);
      this.showNote(state);
      if (editor.history[editor.history.length - 1] !== top) { if (state.stepped) editor.history.pop(); state.stepped = true; }   // (one undo step for the whole window)
    },
    /** The small picture of the slide in the window, drawn again after each write (the slide itself is behind the window). */
    drawPreview(state) {
      runSafely('grid preview', () => {
        state.preview.querySelector('.editor-thumb-stage').replaceChildren(editorCanvas.stillCopyOf(editor.selected, editor.modelAssets()));
        scaleThumbnails(state.preview);
      });
    },
    /** A number cell as the grid shows it: in a decimal-comma deck "1234.5" is "1234,5" (the cell itself stays as stored, with a point). */
    show(state, r, c) { return this.isNumber(state, r, c) ? this.showText(state.rows[r].cells[c], true) : state.rows[r].cells[c]; },
    /** A stored number text with the deck's decimal mark: only a plain "12.5" (no thousands comma in it) changes. */
    showText(text, number) { return number && documentDecimalMark() === ',' && !/,/.test(text) && /^[^\d]*-?\d+\.\d+[^\d.]*$/.test(text) ? text.replace('.', ',') : text; },
    /** The chart's unit as the window shows it (a paste's own unit first); null when the list is no chart. */
    unitOf(state) {
      const figure = state.spec.chart && editorCanvas.selected && editorCanvas.selected.matches('.chart') ? editorCanvas.selected : null;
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
