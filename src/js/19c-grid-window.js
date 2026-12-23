//@ Section 19c: the "Edit data" window of editorGrid, first part: opening it, filling cells from a paste or a file, the notes on kept and dropped values.
//@ uses: editorGrid, ui, dataNumberText, dataHasHeader, editor, editorTouch, editorCanvas, clamp, dataDecimalMark, documentDecimalMark, dataLoneMark, dataUnitText, deck, dataNumber, dataBlankCorner, dataTargetRatio, editorForm (from 20g-editor-form-fields, 19c-grid, 04-texts, 05b-numbers, 19c-grid-data, 17-editor-core-editor, 20f-editor-touch-start, 18-editor-canvas, 03-helpers, 02-state)
//@ where: editor-only
  /* ===========================================================================
     19c. THE GRID WINDOW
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
    /** The highest number in the number cells (-Infinity when there is none). */
    highest(state) { return Math.max(-Infinity, ...state.rows.flatMap((row, r) => row.cells.map((cell, c) => (cell && this.isNumber(state, r, c) ? Number(dataNumberText(cell)) : NaN)).filter(Number.isFinite))); },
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

    /** Where the window finds its list field again after a drawing: in its own card of the form view, else in the panel, never the same field of another slide ('' when the field has no name to be found by). */
    fieldPlace(field) {
      const { fxSetting, elementField, formChart } = field.dataset, section = field.closest('[data-form-fx]'), card = field.closest('.editor-form-card');
      const key = fxSetting ? 'textarea[data-fx-setting="' + fxSetting + '"]' : elementField ? 'textarea[data-element-field="' + elementField + '"]' : formChart ? 'textarea[data-form-chart="' + formChart + '"]' : '';
      if (!key) return '';
      return (card ? '.editor-form-card[data-form-slide="' + card.dataset.formSlide + '"] ' + (section ? '[data-form-fx="' + section.dataset.formFx + '"] ' : '') : '.editor-panel-body ') + key;
    },

    /** Opens the window for a list field (its textarea): the lines as a grid; changes show on the slide after a pause; closing it (Done, Esc, Ctrl+Enter; Esc in a cell just typed in first takes the typing back) writes the last ones. */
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
      const place = this.fieldPlace(field), formChart = field.dataset.formChart;
      const state = { spec, rows, columns, field, box, before, last: before, name, stepped: false, fromField: button === document.activeElement, sel: null, chart: formChart ? () => editorForm.chartOf(state.locate()) : null, live: !!place && !formChart, undo: [], redo: [], typing: null, typedFrom: null,
        top: box.firstElementChild, status: box.querySelector('.grid-status'), tail: box.lastElementChild,
        locate: () => (place && editor.element.querySelector(place)) || field, heads: Array.from({ length: columns }, (x, at) => this.headOf(spec, at) || String.fromCharCode(65 + at)) };
      state.preview = Object.assign(document.createElement('div'), { className: 'grid-preview', innerHTML: '<div class="editor-thumb still-slide"><div class="editor-thumb-stage"></div></div>' });
      state.preview.setAttribute('aria-hidden', 'true');
      state.file = Object.assign(document.createElement('input'), { type: 'file', hidden: true, accept: '.csv,.tsv,.txt,text/csv,text/plain,text/tab-separated-values' });
      state.file.addEventListener('change', () => { const file = state.file.files[0]; state.file.value = ''; if (file) this.importFile(state, file); });
      state.percentOnly = String(this.unitOf(state) || '').trim() === '%' && this.highest(state) <= 100;   // (a layout's "%": cleared once the numbers clearly are no percentages)
      this.listen(state);
      dialog.querySelector('.editor-template-grid').whenClosed = () => { clearTimeout(state.timer); this.commit(state, true); return () => this.focusBack(state); };   // (the changes stay, Undo takes them all back in one step)
      this.render(state, editorTouch.on ? null : { row: 0, column: 0 });   // (a tablet: no keyboard coming up by itself)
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
      const on = spec.chart && (state.chart ? state.chart() : editorCanvas.selected), figure = on && on.matches('.chart') ? on : null;   // (the form view's chart, else the selected one)
      const oldNames = replace && spec.series && state.rows.length ? state.rows[0].cells.map(cell => this.bare(cell)) : [], oldLead = replace && spec.series && state.rows.length ? state.rows[0].cells.map(cell => /^\*/.test(cell)) : [];   // (the highlighted series and the one compared with stay in their columns)
      const compareBefore = force && 'compareBefore' in force ? force.compareBefore : (figure ? this.comparedWith(state) : null);
      const oldCompare = figure ? oldNames.indexOf((compareBefore || '').trim()) : -1;
      let { row, column } = at;
      if (replace) {   // (a table of series takes as many series as the paste has; two columns are one series)
        state.rows = []; row = 0; column = 0;
        if (spec.series && spec.chart && width < 3) { this.toSingle(state); spec = state.spec; if (figure) state.compare = null; }   // (one series has nothing to compare with)
        else if (spec.series) { state.columns = clamp(width, 3, 9); state.heads = Array.from({ length: state.columns }, (x, c) => (c ? String.fromCharCode(65 + c) : state.heads[0])); }
      }
      const highlight = spec.flag && column + width > 2 && this.isFlagColumn(matrix, 2 - column, header, spec.chart);   // (a third column is the highlight column only when it looks like one)
      if (spec.chart && !spec.series && column + width > (highlight ? 3 : 2)) { this.toSeries(state); spec = state.spec; if (!replace && row > 0) row++; }   // (more than one column of numbers: a chart with series)
      if (spec.series && !state.rows.length) state.rows.push({ flag: false, cells: Array.from({ length: state.columns }, (x, c) => (c ? ui('chart.seriesName', { n: c }) : '')) });
      if (spec.series && row === 0 && !header) row = 1;   // (the names stay unless the paste brings its own)
      const names = spec.header && header && !row && !column ? matrix[0].slice(1).map(cell => cell.trim()) : null;   // (a header pasted in the first cell names the columns on the slide too)
      if (names && replace && spec.header.resize) { state.columns = clamp(width, 1 + spec.header.min, 1 + spec.header.max); state.heads = Array.from({ length: state.columns }, (x, c) => state.heads[c] || String.fromCharCode(65 + c)); }
      if (names) state.heads = state.heads.map((head, c) => (c && names[c - 1]) || head);
      if (spec.header && (names || replace)) state.paste = { names: names ? names.filter(Boolean) : null, replace: !!replace };
      if (header && !(spec.series && row === 0)) { matrix = matrix.slice(1); notes.push(ui('grid.usedHeader')); }
      const wanted = spec.series ? clamp(column + width, 3, 9) : state.columns;
      if (wanted > state.columns) this.growColumns(state, wanted);
      const numbers = [];
      matrix.forEach((line, offset) => line.forEach((value, step) => { if (this.isNumber(state, row + offset, column + step)) numbers.push(value); }));
      const comma = force && force.comma ? force.comma === ',' : dataDecimalMark(numbers, parsed.mark === ';' ? ',' : documentDecimalMark()) === ',';   // (one decision for the whole paste)
      const lone = numbers.find(dataLoneMark), units = new Set();   // (units: the short units read after the numbers, "ms")
      const max = spec.max || 99;
      const beside = !replace && state.rows.some((each, r) => each.cells.some((text, c) => String(text || '').trim() && this.isNumber(state, r, c) && !(r >= row && r < row + matrix.length && c >= column && c < column + width)));   // (numbers that stay as they are: the pasted ones come in their unit)
      const scale = figure && dataSameScale(numbers, comma, beside ? this.unitOf(state) : '');
      if (scale) matrix = matrix.map((line, offset) => line.map((value, step) => (this.isNumber(state, row + offset, column + step) ? scale(value) : value)));   // ("2M" beside "500k": one scale, "2000k")
      const { cutRows, cutColumns } = this.writeCells(state, spec, matrix, { row, column }, comma, units);
      if (kept && kept.size) state.rows.forEach((each, r) => each.cells.forEach((x, c) => { const note = c && (r || !state.spec.series) && kept.get(this.noteKey(state, r, c)); if (note) (each.notes = each.notes || [])[c] = note; }));   // (callouts stay with their row and series)
      if (replace && spec.series) this.keepSeriesMarks(state, figure, oldNames, oldLead, oldCompare);
      if (figure && units.size === 1 && !(scale && scale.own)) {   // (a short unit after the numbers, "72,4 ms", becomes the chart's unit)
        const unit = dataUnitText([...units][0]);
        if (unit !== this.unitOf(state)) { state.unit = unit; state.dirtyUnit = true; notes.push(ui('grid.unitSet', { unit: unit.trim() })); }
      }
      if (replace && figure) state.remark = true;
      const dropped = replace && figure ? this.dropStale(state, figure, units, notes) : null;
      if (dropped) mine.targetWas = Object.assign({ undo: true }, dropped);   // (undoing the paste writes the target line back)
      if (cutRows) notes.push(ui('grid.cutRows', { count: this.rowsOf(cutRows), max: this.rowsOf(max) }));
      if (cutColumns) notes.push(ui('grid.cutColumns', { count: this.colsOf(cutColumns) }));
      this.render(state, { row: Math.min(Math.max(row, 0), state.rows.length - 1), column });
      const redo = (change) => { this.restore(state, mine); this.fill(state, parsed, at, replace, Object.assign({}, force, { compareBefore }, change)); };   // (the decision is taken back, the paste is read again the other way)
      const buttons = [];
      if (dropped) buttons.push([ui('grid.keepTarget'), () => { state.dropTarget = false; state.restoreTarget = dropped; delete mine.targetWas; this.commit(state, false); this.keptNote(state, dropped, mine); }]);
      if ((figure || (spec.numbers && !spec.chart)) && comma && !document.getElementById('deck').hasAttribute('data-decimal') && documentDecimalMark() !== ',' && numbers.some(value => /\d,\d{1,2}(?!\d)/.test(value) && !dataLoneMark(value))) buttons.push([ui('grid.writeComma'), () => { state.setDecimal = ','; this.commit(state, false); editorCanvas.syncDecimal(); this.render(state, state.at ? { row: state.at.r, column: state.at.c } : undefined); this.say(state, ui('grid.decimalSet')); }]);
      if (lone) { const value = dataNumber(lone, comma); notes.push(ui('grid.readAs', { cell: lone, value: value ? value.value : lone })); buttons.push([ui('grid.switch'), () => redo({ comma: comma ? '.' : ',' })]); }
      if (count > 1 && !header && (matrix[0].some((cell, c) => c && cell && !dataNumber(cell, comma)) || dataBlankCorner(matrix))) buttons.push([ui('grid.useHeader'), () => redo({ header: true })]);
      else if (count > 1 && header) buttons.push([ui('grid.useData'), () => redo({ header: false })]);
      this.say(state, [ui('grid.pasted', { rows: this.rowsOf(count), columns: this.colsOf(width) })].concat(notes).join(' '), buttons);
      this.later(state);
    },
    /** Writes the rows of `matrix` into the grid from `at` ({ row, column }): rows grow as needed, numbers are written plainly (their units go into `units`),
        the highlight column sets a row's flag. Returns how many rows and columns did not fit ({ cutRows, cutColumns }). */
    writeCells(state, spec, matrix, { row, column }, comma, units) {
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
          state.rows[r].cells[c] = number ? dataDeckText(number.text, comma, documentDecimalMark()) : value;
        });
      });
      return { cutRows, cutColumns };
    },
    /** After a paste that replaced a table of series: the highlighted series (* before its name) and the one compared with go with their names; one that got another name stays in its column. */
    keepSeriesMarks(state, figure, oldNames, oldLead, oldCompare) {
      const head = state.rows[0].cells, names = head.map(cell => this.bare(cell));
      const placeOf = c => { const at = names.indexOf(oldNames[c], 1); return at > 0 ? at : names[c] && !oldNames.includes(names[c]) ? c : -1; };   // (-1: it is gone)
      const lead = oldLead.findIndex((on, c) => on && c), leadAt = lead > 0 && !head.some(cell => /^\*/.test(cell)) ? placeOf(lead) : -1;
      if (leadAt > 0) head[leadAt] = '*' + head[leadAt];
      const compareAt = oldCompare > 0 ? placeOf(oldCompare) : -1;
      if (figure) state.compare = compareAt > 0 ? names[compareAt] : null;   // (the chart gets it when the rows are written)
    },
    /** What the status line says after Keep: the target line is back; a target far off the numbers (10 times the largest or more) is said, with a button to drop it again (`before`: the paste's undo step, which then writes the line back). */
    keptNote(state, kept, before) {
      const values = [];
      state.rows.forEach((row, r) => row.cells.forEach((cell, c) => { if (this.isNumber(state, r, c) && cell) values.push(Number(dataNumberText(cell))); }));
      const ratio = dataTargetRatio(values, kept.value), back = ui('grid.targetKept', { target: kept.text });
      if (!ratio) { this.say(state, back); return; }
      this.say(state, back + ' ' + ui('grid.targetFar', { ratio }), [[ui('grid.dropTarget'), () => { state.dropTarget = true; before.targetWas = Object.assign({ undo: true }, kept); this.commit(state, false); this.say(state, ui('grid.targetDropped', { target: kept.value })); }]]);
    },
    /** A note on numbers the drawing cannot use (the grid's `bad`: "negative" for parts, stages and flows; "levels" for a heatmap's 0 to 4): the cells as words, '' when all is fine. */
    valueNote(state) {
      const kind = state.spec.bad;
      if (!kind) return '';
      const names = [];
      state.rows.forEach((row, r) => row.cells.forEach((cell, c) => {
        if (!cell || !this.isNumber(state, r, c)) return;
        const wrong = kind === 'levels' ? !/^[0-4]$/.test(cell.trim()) : Number(dataNumberText(cell)) < 0;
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
    /** True when column `step` of the pasted rows is a highlight column: it is the column pasted into (a negative step), its header says Highlight, or its cells are all empty or "x" and "yes" (`numbers`: a chart, where a column of 1s is a series). */
    isFlagColumn(rows, step, header, numbers) {
      if (step < 0) return true;
      const cells = rows.map(line => line[step] || '');
      return (header && cells[0].toLowerCase() === ui('grid.highlight').toLowerCase()) || cells.slice(header ? 1 : 0).every(cell => !cell || (GRID_YES.test(cell) && !(numbers && cell === '1')));
    },
    /** The callouts of the grid by row label and series (or column): kept when a paste replaces everything. */
    notesByName(state) {
      const found = new Map();
      state.rows.forEach((row, r) => (row.notes || []).forEach((note, c) => { if (note && (r || !state.spec.series)) found.set(this.noteKey(state, r, c), note); }));
      return found;
    },
    /** What names the callout of cell (r, c): its row label and its series name (a one-series chart: the column). */
    noteKey(state, r, c) { return state.rows[r].cells[0] + '\u0001' + (state.spec.series ? this.bare(state.rows[0].cells[c]) : c); },
  });
