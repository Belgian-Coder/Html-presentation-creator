//@ Section 19c: editorGrid, the spreadsheet grid (keys and pasted cells of both grids, "Edit data" for the lists of a chart or effect, keys and paste in the cells of a slide's table).
//@ uses: editor, escapeHtml, editorTables, editorCanvas, fxParts, fxPair, ui, showToast, editorTouch (from 17-editor-core-editor, 03-helpers, 19c-tables, 18-editor-canvas, 07-effect-settings, 04-texts, 03c-interface, 20f-editor-touch-start)
//@ where: editor-only
  /* ===========================================================================
     19c. SPREADSHEET GRID
       Every cell of a grid is an <input data-r="row" data-c="column"> (the header row of the Data tables window is row -1).
       One set of keys and one paste for both grids: the Data tables window and the "Edit data" window, which shows a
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
    /** Spreadsheet keys in a cell: Enter and ↓ go down, Shift+Enter and ↑ up, ← and → go sideways at the edge of the text, Ctrl+Home and Ctrl+End the first and last cell (Tab goes on as usual).
        Enter after a run of Tabs goes to the column where the Tabs started, one row down (as in Excel). Enter or ↓ below the last row calls `atEnd(input, column)` (a grid that can grow adds a row), else Enter leaves the cell. */
    onKey(event, atEnd) {
      const input = event.target;
      if (!input.matches('[data-r][data-c]') || event.altKey) return;
      const { key, shiftKey } = event, whole = input.selectionStart === 0 && input.selectionEnd === input.value.length;
      if (event.ctrlKey || event.metaKey) {
        if (shiftKey || (key !== 'Home' && key !== 'End')) return;
        const all = input.closest('table').querySelectorAll('input[data-r][data-c]');
        event.preventDefault();
        this.tabRun = null;
        if (all.length) this.goTo(key === 'Home' ? all[0] : all[all.length - 1]);
        return;
      }
      if (key === 'Tab') { if (shiftKey) this.tabRun = null; else this.noteTab(input); return; }
      const run = key === 'Enter' && !shiftKey && this.runOf(input);
      let target;
      if (key === 'Enter') target = this.near(input, shiftKey ? -1 : 1, run ? run.column - Number(input.dataset.c) : 0);
      else if (!shiftKey && (key === 'ArrowDown' || key === 'ArrowUp')) target = this.near(input, key === 'ArrowDown' ? 1 : -1, 0);
      else if (!shiftKey && key === 'ArrowLeft' && (whole || input.selectionEnd === 0)) target = this.near(input, 0, -1);
      else if (!shiftKey && key === 'ArrowRight' && (whole || input.selectionStart === input.value.length)) target = this.near(input, 0, 1);
      else return;
      event.preventDefault();
      this.tabRun = null;
      if (target) this.goTo(target);
      else if ((key === 'Enter' || key === 'ArrowDown') && !shiftKey && atEnd) atEnd(input, run ? run.column : Number(input.dataset.c));
      else if (key === 'Enter') input.blur();   // (the change is written first)
    },
    /** Notes a Tab from `input`: the first Tab of a run keeps the column it started in (Enter goes back to it, one row down). */
    noteTab(input) {
      const home = input.closest('.data-box') || input.closest('table'), row = Number(input.dataset.r);
      if (!this.tabRun || this.tabRun.home !== home || this.tabRun.row !== row) this.tabRun = { home, row, column: Number(input.dataset.c) };
    },
    /** The run of Tabs `input` is in ({ column }), or null. */
    runOf(input) {
      const run = this.tabRun, home = input.closest('.data-box') || input.closest('table');
      return run && run.home === home && run.row === Number(input.dataset.r) && run.column < Number(input.dataset.c) ? run : null;
    },
    /** The text of a paste and whether it came from a spreadsheet (an HTML table comes with it: only tabs separate its cells, a decimal comma stays in its cell). */
    clip(event) {
      const data = event.clipboardData || window.clipboardData;
      return { text: data.getData('text'), table: /<table[\s>]/i.test(data.getData('text/html') || '') };
    },
    /** A name without the "*" that marks it as highlighted. */
    bare(text) { return String(text || '').replace(/^\*\s*/, ''); },
    /** Cells pasted into a cell (several, from Excel or a CSV file): { lines (rows of cells), row, column of the cell pasted into }, and the paste is taken over; null for one value (the cell takes it as usual). */
    pasted(event) {
      const input = event.target.closest('[data-r][data-c]'), { text, table } = this.clip(event);
      if (!input || !/[\t\n]/.test(text.replace(/\n+$/, ''))) return null;
      event.preventDefault();
      const lines = dataParse(text, table).rows;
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
      if (!next && !event.shiftKey) {
        const before = editor.history[editor.history.length - 1];
        editorCanvas.editTable('add-row');
        next = editorCanvas.selected && editorCanvas.selected.closest('tr') && editorCanvas.selected.closest('tr').cells[0];
        const added = editor.history[editor.history.length - 1] !== before ? editor.history[editor.history.length - 1] : null;   // (the step that made the row, to find it again)
        this.freshRow = next ? { path: editorCanvas.pathOf(next), slide: editor.selected && editor.selected.getAttribute('data-name'), step: added } : null;
      }
      if (!next) return;
      editorCanvas.tabbed = null;   // (the new row's cell is not a Tab from outside the slide: the old cell is gone, so the focus has no source to tell)
      next.focus();
      getSelection().selectAllChildren(next);
    },
    /** The keyboard left the table (a moment after the focus went): a row that Tab added and nobody typed in goes again, with the undo step that made it; the author's new selection and caret stay where they were. */
    dropFreshRow() {
      const fresh = this.freshRow, active = document.activeElement;
      if (!fresh) return;
      if (!editor.selected || editor.selected.getAttribute('data-name') !== fresh.slide) { this.freshRow = null; return; }
      const cell = editorCanvas.elementAtPath(fresh.path), row = cell && cell.closest('tr');
      if (!row || !row.isConnected) { this.freshRow = null; return; }
      if (active && row.closest('table').contains(active)) return;   // (still in the table: the row may be typed in)
      this.freshRow = null;
      if (Array.from(row.cells).some(item => item.textContent.trim())) return;
      const rowPath = editorCanvas.pathOf(row), keep = this.focusToKeep(row, rowPath), previous = editor.history[editor.history.length - 1];
      editorCanvas.selected = cell;   // (no selectElement: the panel and the caret are not touched)
      editorCanvas.editTable('remove-row');
      const removed = editor.history[editor.history.length - 1] !== previous;   // (a step was made)
      if (removed && fresh.step && editor.history[editor.history.length - 2] === fresh.step) { editor.takeStepBack(); editor.takeStepBack(); editor.renderStatus(); }   // (the add-row step and the remove just made: the table is as it was before both; a real older step is never dropped)
      this.restoreFocus(keep);
    },
    /** What the author had before the row went: the selected element and the text with the caret (paths on the slide, moved up by the removed row) and the caret's offset. */
    focusToKeep(row, rowPath) {
      const shift = path => {
        if (!path) return null;
        const at = rowPath.length - 1;
        if (path.length >= rowPath.length && rowPath.slice(0, at).every((number, index) => path[index] === number)) {
          if (path[at] === rowPath[at]) return null;   // (inside the removed row)
          if (path[at] > rowPath[at]) { const moved = path.slice(); moved[at]--; return moved; }
        }
        return path;
      };
      const selected = editorCanvas.selected && !row.contains(editorCanvas.selected) ? editorCanvas.pathOf(editorCanvas.selected) : null, active = document.activeElement, selection = getSelection();
      const host = active && active.isContentEditable && editorCanvas.scene && editorCanvas.scene.contains(active) && !row.contains(active) ? active : null;
      let offset = 0;
      if (host && selection.rangeCount && host.contains(selection.anchorNode)) { const range = document.createRange(); range.selectNodeContents(host); range.setEnd(selection.anchorNode, selection.anchorOffset); offset = range.toString().length; }
      return { selected: shift(selected), host: host ? shift(editorCanvas.pathOf(host)) : null, offset };
    },
    /** Selects the same element again and puts the caret back in the same text. */
    restoreFocus(keep) {
      const element = keep.selected && editorCanvas.elementAtPath(keep.selected);
      if (element) editorCanvas.selectElement(element);
      const host = keep.host && editorCanvas.elementAtPath(keep.host);
      if (!host) return;
      host.focus({ preventScroll: true });
      const walker = document.createTreeWalker(host, NodeFilter.SHOW_TEXT), range = document.createRange();
      let left = keep.offset, node = walker.nextNode(), last = null;
      while (node && left > node.nodeValue.length) { left -= node.nodeValue.length; last = node; node = walker.nextNode(); }
      if (node) range.setStart(node, left); else if (last) range.setStart(last, last.nodeValue.length); else range.setStart(host, 0);
      range.collapse(true);
      getSelection().removeAllRanges();
      getSelection().addRange(range);
    },
    /** Cells pasted from Excel (text with tabs) into a cell of a slide's table fill the table from that cell, in one undo step; what falls outside the table is said. True when used. */
    pasteIntoTable(event) {
      const cell = event.target.closest('table.data-table :is(td, th)'), data = event.clipboardData || window.clipboardData, text = data.getData('text');
      const column = !text.includes('\t') && /\n/.test(text.replace(/\r?\n$/, '')) && /<table[\s>]/i.test(data.getData('text/html') || '');   // (one spreadsheet column)
      if (!cell || !(column || text.includes('\t'))) return false;
      this.fillTable(cell, column ? dataParse(text, true).rows : editorTables.parseText(text));
      return true;
    },
    /** Writes `lines` (rows of cell texts) into the table from `cell` on, one undo step; rows are added when they are too few, and what falls outside its columns is said. */
    fillTable(cell, lines) {
      const rows = Array.from(cell.closest('table').rows), row0 = rows.indexOf(cell.parentElement);
      if (editorLayers.refuses(lines.flatMap((line, offset) => line.map((value, step) => rows[row0 + offset] && rows[row0 + offset].cells[cell.cellIndex + step])).filter(Boolean))) return;   // (one locked cell or row in the way: nothing is written)
      let cut = false;
      editorCanvas.change(() => {
        const body = cell.closest('table').tBodies[0], made = new Set();   // (more lines than rows: rows are added like the last one, empty)
        while (body && rows.length < row0 + lines.length && body.rows.length) {
          const copy = body.rows[body.rows.length - 1].cloneNode(true);
          copy.removeAttribute('data-reveal-step'); copy.classList.remove('is-highlight');
          editorCanvas.stripTranslations(copy); editorReview.stripIds(copy);   // (a new row: not the last one's translations and comments)
          copy.querySelectorAll('[data-sample], [data-empty-text]').forEach(each => { each.removeAttribute('data-sample'); each.removeAttribute('data-empty-text'); });
          Array.from(copy.cells).forEach(each => { each.textContent = ''; });
          body.appendChild(copy); rows.push(copy); made.add(copy);
        }
        lines.forEach((line, offset) => line.forEach((value, step) => {
        const target = rows[row0 + offset] && rows[row0 + offset].cells[cell.cellIndex + step];
        if (target) { target.textContent = value; editorTools.unmarkSample(target); target.removeAttribute('data-empty-text'); } else cut = true;   // (pasted words are the person's, no longer the layout's example)
        if (target && made.has(target.parentElement) && !editorLanguages.sameInEveryLanguage(value)) editorCanvas.markShownLanguage(target);   // (round 318: another language shown: the words of a new row are that language's; its numbers are everyone's)
      }));
      });
      if (cut) showToast(ui('grid.cut'));
    },

    /* ---- Edit data ---- */
    /** The button under a list field that opens the grid window (`spec`: see the banner). */
    buttonHtml(spec) {
      return '<button type="button" class="editor-grid-open" data-action="edit-grid" data-grid="' + escapeHtml(JSON.stringify(spec)) + '">' + uiIcon('table') + escapeHtml(ui('grid.open')) + '</button>';
    },
    /** The shape of a chart's Rows field (`colours`: the colour of each series column, shown as a chip in its header): label and value per line, or with several series a table (header line, no highlight mark) whose series columns can be added and taken away. */
    chartSpec(figure) {
      return chartSeriesOf(figure, chartRowsOf(figure)).length > 1 ? { mode: 'pipes', min: 2, max: 13, series: true, chart: true, notes: true, story: figure.hasAttribute('data-story'), heads: ['grid.label'], numbers: [1, 2, 3, 4, 5, 6, 7, 8], colours: figure.hasAttribute('data-story') ? [] : chartSeriesShown(figure) } : this.pairSpec();
    },
    /** The shape of a chart with one series: label and value per line, a highlight mark. */
    pairSpec() { return { mode: 'pair', flag: '*', min: 1, max: 12, notes: true, chart: true, numbers: [1] }; },
    /** One line of the field as { flag, cells }. */
    split(line, spec) {
      const flag = !!spec.flag && line.startsWith(spec.flag), text = flag ? line.slice(spec.flag.length).trim() : line.trim();
      let cells;
      if (spec.digits) cells = text.replace(/[^0-4]/g, '').split('');   // (a heatmap week: one digit per day)
      else if (spec.mode === 'pipes') cells = spec.chart ? chartCells(text).map(cell => cell.replace(/\\\|/g, '|')) : fxParts(text);
      else if (spec.mode === 'values') {   // (the numbers split as the slide splits them, multiplesCells: an empty place between two marks stays a cell)
        const row = chartRowParse(text), values = row.values, dotted = !values.includes(';') && /\d\s+[\u00b7\u2022]\s+[\d\u00b7\u2022]/.test(values);
        const parts = spec.periods ? multiplesCells(values, spec.periods).tokens : values.includes(';') ? values.split(/\s*;\s*/) : dotted ? values.split(/\s*[\u00b7\u2022]\s*/) : commaPieces(values);
        if (!spec.periods) while (parts.length && !parts[parts.length - 1]) parts.pop();
        cells = [row.label].concat(parts);
      }
      else { const parts = spec.chart ? chartCells(text) : fxParts(text), [label, value] = spec.chart ? editorCanvas.chartLineSplit(parts[0]) : fxPair(parts[0]); cells = spec.note ? [label, value, parts.slice(1).join(' | ')] : [spec.chart ? chartWords(label) : label, value]; }
      if (!spec.notes) return { flag, cells };
      const split = cells.map((cell, c) => (c ? chartNoteSplit(cell) : { value: cell, note: '', step: 0 }));   // (a callout of a value cell: "34 [v2 launch @2]")
      return { flag, cells: split.map(part => part.value), notes: split.map((part, c) => { const at = c > 0 && /@\s*\d+\s*\]\s*$/.test(cells[c]); return part.note || at ? { text: part.note, step: part.step, at } : null; }) };
    },
    /** How many cells a row of this shape has (`lengths`: the cells of each line of the field). */
    columnsOf(spec, lengths) { return spec.digits ? 7 : spec.mode === 'values' ? Math.max(2, spec.headTexts.length, ...lengths) : spec.mode === 'pipes' ? Math.min(9, Math.max(2, spec.heads ? spec.heads.length : 0, ...lengths)) : (spec.note ? 3 : 2); },
    /** The cells of one row as a line of the field. */
    join(row, spec) {
      const cells = row.cells.map((typed, c) => {
        const cell = spec.chart ? chartEscape(typed.trim(), spec.mode === 'pair' && !c) : typed;   // (a chart's name may hold a | or begin with a *)
        if (!spec.notes) return cell.trim();
        const note = (row.notes || [])[c] || {};
        if (note.at && (!note.text || !note.step)) return cell.trim() + ' [' + note.text.replace(/[[\]|]/g, ' ') + ' @' + note.step + ']';   // (a click without words, or click 0: a series' story highlight stays)
        return chartCellText({ valueText: cell.trim(), note: note.text || '', noteStep: note.step || 0 });
      });
      if (!spec.chart) (spec.numbers || []).forEach(c => { if (cells[c]) cells[c] = dataRealMinus(cells[c]); });   // (an effect writes a minus as the real sign: its list is the words on the slide)
      while (cells.length > 1 && !cells[cells.length - 1]) cells.pop();
      if (spec.digits) return cells.some(Boolean) ? row.cells.map(cell => (/[0-4]/.exec(cell) || ['0'])[0]).join('') : '';
      let line = spec.mode === 'values' ? cells[0] + (/[:|]/.test(cells[0]) ? ' | ' : ': ') + cells.slice(1).join(spec.periods ? '; ' : ', ') : spec.mode === 'pipes' ? cells.join(' | ') : cells[0] + (cells[1] ? ': ' + cells[1] : spec.chart && cells[0] ? ':' : '') + (cells[2] ? ' | ' + cells[2] : '');
      if (row.flag && spec.flag) line = spec.flag + line;
      return cells.some(Boolean) ? line : '';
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
      (state.tail || state.box).appendChild(form);
      state.form = form;
      this.noteShow(state);
    },
    /** Fills the form from the note of the selected cell (it waits, switched off, while the typing is in a label). */
    noteShow(state) {
      const at = state.at, ok = this.noteCell(state, at) && state.rows[at.r], note = ok && (state.rows[at.r].notes || [])[at.c], form = state.form;
      form.querySelectorAll('input, button').forEach(item => { item.disabled = !ok; });
      form.querySelector('.grid-note-name').textContent = ok ? ui('grid.noteFor', { cell: this.bare(state.rows[at.r].cells[0]) + ' · ' + (state.spec.series ? this.bare(state.rows[0].cells[at.c]) : state.heads[at.c]) }) : ui('grid.noteChoose');
      form.querySelector('[data-note-text]').value = note ? note.text : '';
      form.querySelector('[data-note-step]').value = note && note.step ? String(note.step) : '';
      if (state.spec.story) form.querySelector('[data-note-step]').disabled = true;   // (a story chart's callout comes with its column)
    },
    /** What the form says is written into the note of the selected cell (no text: no note); the grid cell shows a mark. */
    noteEvents(state) {
      const { box } = state;
      box.addEventListener('focusin', event => { const input = event.target.closest('[data-r][data-c]'); if (input) { state.at = { r: Number(input.dataset.r), c: Number(input.dataset.c) }; this.noteShow(state); } });
      box.addEventListener('contextmenu', event => { const input = event.target.closest('[data-r][data-c]'); if (!input) return; event.preventDefault(); input.focus(); state.form.querySelector('[data-note-text]').focus(); });
      box.addEventListener('input', event => {
        if (!event.target.closest('.grid-note') || !this.noteCell(state, state.at)) return;
        if (state.typing !== event.target) { this.snap(state); state.typing = event.target; }   // (typing in the note form is one undo step, as in a cell)
        const row = state.rows[state.at.r], text = state.form.querySelector('[data-note-text]').value.replace(/[[\]|]/g, ' ').trim(), step = clamp(parseInt(state.form.querySelector('[data-note-step]').value, 10) || 0, 0, 30);
        row.notes = row.notes || [];
        row.notes[state.at.c] = text ? { text, step } : null;
        box.querySelector('[data-r="' + state.at.r + '"][data-c="' + state.at.c + '"]').closest('td').classList.toggle('has-note', !!text);
        this.later(state);
      });
      box.addEventListener('click', event => {
        if (!event.target.closest('[data-note-clear]') || !this.noteCell(state, state.at)) return;
        if ((state.rows[state.at.r].notes || [])[state.at.c]) { this.snap(state); state.rows[state.at.r].notes[state.at.c] = null; }
        box.querySelector('[data-r="' + state.at.r + '"][data-c="' + state.at.c + '"]').closest('td').classList.remove('has-note');
        this.noteShow(state);
        this.later(state);
      });
    },
  };
