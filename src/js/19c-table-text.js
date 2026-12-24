//@ Section 19c: rows of cells typed or pasted as text (Markdown | rows, tabs, CSV) found in an outline or a paste, and pastedTables: the chart or table slide they make, a named data table, and the paste question on the canvas (round 252).
//@ uses: dataParse, dataNumber, dataDecimalMark, dataHasHeader, documentDecimalMark, editor, editorCanvas, editorTables, editorTools, overlayRoom, chipKeys, chipWords, countText, escapeHtml, ui, uiIcon, announce, runSafely (from 19c-grid-data, 05b-numbers, 17-editor-core-editor, 18-editor-canvas, 19c-tables, 19-tools-animations-2, 20e-editor-layout-chip, 04-texts, 03-helpers, 03b-icons, 03c-interface)
//@ where: editor-only
  /* ---- Paste a table, get a chart (round 252) ----
     Two or more lines in a row with the same number of cells (2 or more) are a table: "| North | 12 |" (a |---| line under the first row makes it the
     header), cells split by tabs (Excel, Google Sheets), or by ; or , (CSV, only when a column after the first holds numbers in every row). A table
     whose columns after the first are mostly numbers becomes a chart (bars across for long labels), else a table slide. Slides from an outline lists it
     as "Chart · Sales by region · 2 rows × 1 series" with Chart and Table buttons; a paste on the canvas with nothing selected asks first. A chart's rows
     also become a data table of the file (named after the slide), so All slides › Data tables… and Edit data… show them. */
  /** The mark that splits `line` into cells: '|' (a Markdown row), '\t' (a spreadsheet), ';' or ',' (CSV); '' for a line that is no row (a point, a heading, a quote). */
  function tableMarkOf(line) {
    const text = String(line).trim();
    if (!text || /^([-*+•·●○◦▪■§–]\s|o\t|\d{1,3}[.)]\s|[a-z][.)]\t|#|>)/.test(text)) return '';   // (round 256: a point of a Word or Outlook list, "1.<tab>One" or "·<tab>One", is no row of cells)
    const bare = text.replace(/(^|[,;\t])"(?:""|[^"])*"/g, '$1');   // (marks inside "quotes" do not count)
    if (/^\|.+\|$/.test(text) || / \| /.test(bare)) return '|';
    if (/\S\t+\S/.test(text) && bare.includes('\t')) return '\t';
    return bare.includes(';') ? ';' : bare.includes(',') ? ',' : '';
  }
  /** True for a Markdown line under the header: |---|:--:|. */
  function tableRuleLine(line) { const text = String(line).trim(); return text.includes('|') && /^\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?$/.test(text); }
  /** The cells of one row of `line` split by `mark` (a Markdown row's outer pipes left out, "\|" kept as a |; CSV quotes as in dataParse). */
  function tableCellsOf(line, mark) {
    const text = String(line).trim();
    if (mark !== '|') return dataParse(text).rows[0] || [];
    return text.replace(/^\|/, '').replace(/(^|[^\\])\|$/, '$1').split(/(?<!\\)\|/).map(cell => cell.replace(/\\\|/g, '|').trim());
  }
  /** A table from rows of cells: { columns, rows, header (the rows above it, 0 or 1), comma (a decimal comma), numeric (per column: every cell under the header is a number) }.
      The header is the row above a |---| line (`rule`, the number of rows above it), else the first row when it names the columns (dataHasHeader). */
  function tableOfCells(cells, rule) {
    const header = rule > 0 ? rule : dataHasHeader(cells) ? 1 : 0, rows = cells.slice(header), width = cells[0].length;
    const comma = dataDecimalMark(rows.flatMap(row => row.slice(1)), typeof documentDecimalMark === 'function' ? documentDecimalMark() : '.') === ',';
    const numeric = Array.from({ length: width }, (unused, column) => column > 0 && rows.length > 0 && rows.every(row => !!row[column] && !!dataNumber(row[column], comma)));
    return { columns: header ? cells[header - 1] : [], rows, header: header ? 1 : 0, comma, numeric };
  }
  /** The tables in `lines` (an outline or a paste): [{ start, end (the line after it), mark, columns, rows, header, comma, numeric }], each a run of 2 or more lines with the same mark and number of cells. */
  function tableRunsOf(lines) {
    const runs = [];
    for (let at = 0; at < lines.length;) {
      const mark = tableMarkOf(lines[at]);
      if (!mark) { at++; continue; }
      const cells = [];
      let end = at, rule = -1;
      while (end < lines.length) {
        if (mark === '|' && rule < 0 && cells.length && tableRuleLine(lines[end])) { rule = cells.length; end++; continue; }
        const row = tableMarkOf(lines[end]) === mark ? tableCellsOf(lines[end], mark) : [];
        if (row.length < 2 || (cells.length && row.length !== cells[0].length)) break;
        cells.push(row);
        end++;
      }
      const table = cells.length - (rule > 0 ? rule : 0) >= 1 && cells.length >= 2 ? tableOfCells(cells, rule) : null;
      if (table && table.rows.length && (mark === '|' || mark === '\t' || table.numeric.some(Boolean))) { runs.push(Object.assign(table, { start: at, end, mark })); at = end; }
      else at = Math.max(end, at + 1);
    }
    return runs;
  }
  /** How a table shows best: { kind: 'chart' or 'table', chart: 'bar' or 'hbar' (a label longer than 12 letters), series (the number columns) }: a chart when at least half of the
      columns after the first hold numbers and it has 1 to 12 rows. */
  function tableShowAs(table) {
    const series = table.numeric.map((on, column) => (on ? column : -1)).filter(column => column > 0), width = table.numeric.length - 1;
    const kind = series.length && series.length * 2 >= width && table.rows.length <= 12 ? 'chart' : 'table';
    return { kind, chart: table.rows.some(row => String(row[0]).length > 12) ? 'hbar' : 'bar', series };
  }
  /** A number read with a decimal point, for a deck that writes a decimal comma: its thousands commas go (a "1,200" left there would be read as 1.2). */
  function dataDeckText(text, decimalComma, mark) { return !decimalComma && mark === ',' ? String(text).replace(/(\d),(?=\d{3}(?!\d))/g, '$1') : text; }
  /** The chart columns of `table` as Edit data writes them: one scale for "2M" and "500k", and the one unit they share ('' none). */
  function tableChartNumbers(table, series) {
    const scale = dataSameScale(table.rows.flatMap(row => series.map(column => row[column])), table.comma);
    const rows = scale ? table.rows.map(row => row.map((cell, column) => (series.includes(column) ? scale(cell) : cell))) : table.rows;
    const units = new Set(rows.flatMap(row => series.map(column => (dataNumber(row[column], table.comma) || {}).moved)).filter(Boolean));
    return { table: Object.assign({}, table, { rows }), unit: units.size === 1 ? dataUnitText([...units][0]) : '' };
  }
  /** The chart rows of `table` for editorCanvas.writeChartRows: "Label: 12" lines for one series, else a "| A | B" line and "Label | 1 | 2" lines (numbers in their plain form). */
  function tableChartText(table, series) {
    const value = cell => { const number = dataNumber(cell, table.comma); return number ? dataDeckText(number.text, table.comma, documentDecimalMark()) : '0'; }, label = row => String(row[0] || '–');
    if (series.length === 1) return table.rows.map(row => chartEscape(label(row), true) + ': ' + value(row[series[0]])).join('\n');
    return '| ' + series.map((column, n) => chartEscape(table.columns[column] || ui('chart.seriesName', { n: n + 1 }), true)).join(' | ') + '\n' + table.rows.map(row => chartEscape(label(row)) + ' | ' + series.map(column => value(row[column])).join(' | ')).join('\n');
  }

  const pastedTables = {
    pending: null,        // while Slides from an outline inserts (else null): charts made by Slides from an outline whose data table is kept at Insert: [{ table, series, title }], the chart marked data-pending-table="index"
    choices: new Map(),   // a table's first line -> 'chart' or 'table' (the outline's Chart and Table buttons)
    chip: null,           // the paste question on the canvas
    /** What a choice for `table` is kept under: its header (or first row) and its number of columns. */
    keyOf(table) { return (table.columns.length ? table.columns : table.rows[0]).join('|') + '#' + table.numeric.length; },
    /** The outline's Chart or Table button for the slide's table. */
    choose(slide, as) { if (slide && slide.table) this.choices.set(this.keyOf(slide.table), as); },
    /** The kind of an outline slide with a table: what the person chose, else what tableShowAs finds (no number column: a table). */
    decide(slide) {
      const plan = tableShowAs(slide.table), chosen = this.choices.get(this.keyOf(slide.table));
      slide.plan = plan;
      slide.kind = plan.series.length && (chosen === 'chart' || (!chosen && plan.kind === 'chart')) ? 'chart' : 'table';
      if (!slide.title) slide.title = slide.chapter;
    },
    /** "2 rows × 1 series" (a chart) or "2 rows × 3 columns" (a table). */
    sizeText(slide) {
      const table = slide.table, rows = countText(table.rows.length, 'editor.outlineRowsOne', 'editor.outlineRows');
      return rows + ' × ' + (slide.kind === 'chart' ? countText(slide.plan.series.length, 'editor.outlineSeriesOne', 'editor.outlineSeries') : countText(table.numeric.length, 'editor.outlineColumnsOne', 'editor.outlineColumns'));
    },
    /** The words of the outline's line under the slide: the first rows' labels and the column names. */
    contentOf(slide) {
      const table = slide.table;
      return (table.columns.length ? table.columns.filter(Boolean).join(' · ') + ': ' : '') + table.rows.slice(0, 4).map(row => row[0]).join(', ') + (table.rows.length > 4 ? ', …' : '');
    },
    /** The Chart and Table buttons of an outline line (Chart is off without a column of numbers). */
    choiceHtml(slide) {
      const button = (as, icon, key) => '<button type="button" data-table-as="' + as + '" aria-pressed="' + (slide.kind === as) + '"' + (as === 'chart' && !slide.plan.series.length ? ' disabled' : '') + '>' + uiIcon(icon) + escapeHtml(ui(key)) + '</button>';
      return '<span class="outline-table-as" role="group" aria-label="' + escapeHtml(ui('editor.outlineTableAs')) + '">' + button('chart', 'chart', 'editor.outlineAsChart') + button('table', 'table', 'editor.outlineAsTable') + '</span>';
    },
    /** Fills a copy of the chart or table layout for an outline slide with a table; false when the layout lacks its part. */
    fill(kind, scene, slide, tools) {
      const part = kind === 'chart' ? tools.one('figure.chart') : kind === 'table' ? tools.one('table.data-table') : null;
      if (!part) return false;
      tools.eyebrow();
      if (tools.heading) tools.heading.textContent = slide.title || '';
      if (kind === 'table') { this.fillTable(part, slide.table); return true; }
      this.fillChart(part, slide.table, slide.plan);
      if (this.pending) part.setAttribute('data-pending-table', String(this.pending.push({ table: slide.table, series: slide.plan.series, title: slide.title }) - 1));   // (Insert: the mark finds it again after insertSlide)
      return true;
    },
    /** Writes the rows of `table` into the chart `figure` (its sample words and caption gone, bars across for long labels, % when every number has one). */
    fillChart(figure, table, plan) {
      figure.querySelectorAll('figcaption').forEach(caption => caption.remove());
      figure.setAttribute('data-chart', plan.chart);
      const percent = table.rows.every(row => plan.series.every(column => /%\s*$/.test(row[column])));
      const made = tableChartNumbers(table, plan.series), unit = percent ? '%' : made.unit;   // ("2M" beside "500k" is one scale; a unit after the numbers, "ms", stays as the chart's unit)
      if (unit) figure.setAttribute('data-unit', unit); else figure.removeAttribute('data-unit');
      editorCanvas.writeChartRows(figure, tableChartText(made.table, plan.series));
      figure.querySelectorAll('[data-sample]').forEach(node => node.removeAttribute('data-sample'));
    },
    /** Writes the cells of `table` into the table element `element` (a header row when the table has one; numbers to the right when a column holds them). */
    fillTable(element, table) {
      const doc = element.ownerDocument, row = (cells, tag) => { const line = doc.createElement('tr'); cells.forEach(text => { const cell = doc.createElement(tag); cell.textContent = text; line.appendChild(cell); }); return line; };
      const head = doc.createElement('thead'), body = doc.createElement('tbody');
      if (table.columns.length) head.appendChild(row(table.columns, 'th'));
      table.rows.forEach(cells => body.appendChild(row(cells, 'td')));
      element.replaceChildren(...(table.columns.length ? [head] : []), body);
      element.toggleAttribute('data-table-header', !!table.columns.length);
      element.toggleAttribute('data-table-numbers', table.numeric.some(Boolean));
      element.querySelectorAll('[data-sample]').forEach(node => node.removeAttribute('data-sample'));
    },
    /** The rows of a chart as a data table of the file (named after `title`), the chart linked to it when it shows one series; adds it to `tables` and gives its name. */
    keep(figure, table, series, title, tables) {
      const made = editorTables.fromLines([table.columns.length ? table.columns : table.rows[0].map((cell, column) => (column ? ui('chart.seriesName', { n: column }) : ''))]
        .concat(tableChartNumbers(table, series).table.rows.map(row => row.map((cell, column) => { const number = column && table.numeric[column] && dataNumber(cell, table.comma); return number ? dataDeckText(number.text, table.comma, documentDecimalMark()) : cell; }))));
      if (!made) return '';
      made.name = editorTables.freshName(editorTables.cleanName(title) || ui('data.pastedName'), tables.map(other => other.name));
      tables.push(made);
      if (series.length === 1) {
        figure.setAttribute('data-from-table', made.name);
        figure.setAttribute('data-from-column', made.columns[series[0]]);
      }
      return made.name;
    },
    /** Insert of Slides from an outline (inside its undo step): the charts' rows become data tables of the file. */
    keepPending(inserted) {
      const pending = this.pending || [], tables = editorTables.tables();
      this.pending = null;
      let kept = 0;
      inserted.forEach(scene => scene.querySelectorAll('[data-pending-table]').forEach(figure => {
        const item = pending[Number(figure.getAttribute('data-pending-table'))];
        figure.removeAttribute('data-pending-table');
        if (item && this.keep(figure, item.table, item.series, item.title, tables)) kept++;
      }));
      if (kept) editorTables.save(tables);
    },

    /* ---- A paste on the canvas with nothing selected ---- */
    /** The table that the whole of `text` is (every line with words in it), with numbers to chart, or null. */
    tableOfPaste(text) {
      const lines = String(text).replace(/\r\n?/g, '\n').split('\n').filter(line => line.trim());
      const run = lines.length >= 2 ? tableRunsOf(lines)[0] : null;
      return run && run.start === 0 && run.end === lines.length && tableShowAs(run).series.length ? run : null;
    },
    /** Asks "Make a chart from these 3 rows?" with Chart, Table and Close (Esc: nothing is pasted); true when the paste waits for the answer. */
    offer(text) {
      const table = this.tableOfPaste(text), canvas = editor.element && editor.element.querySelector('.editor-canvas');
      if (!table || !canvas || !canvas.getClientRects().length) return false;
      this.hide();
      const question = countText(table.rows.length, 'editor.pasteChartAskOne', 'editor.pasteChartAsk');
      const chip = this.chip = document.createElement('div');
      chip.className = 'editor-drop-choice editor-paste-ask';
      chip.setAttribute('role', 'group');
      chip.setAttribute('aria-label', question);
      chip.innerHTML = '<span>' + escapeHtml(question) + '</span><button type="button" data-paste-as="chart">' + chipWords('chart', ui('editor.outlineAsChart')) + '</button><button type="button" data-paste-as="table">' + chipWords('table', ui('editor.outlineAsTable')) + '</button>' +
        '<button type="button" class="is-icon" data-paste-close title="' + escapeHtml(ui('editor.pasteChartNo')) + '" aria-label="' + escapeHtml(ui('editor.pasteChartNo')) + '">' + uiIcon('close') + '</button>';
      const slide = editor.selected;
      chip.addEventListener('click', event => {
        const button = event.target.closest('button');
        if (!button) return;
        const as = button.dataset.pasteAs;
        this.hide(true);
        if (as && editor.selected === slide) runSafely('paste table', () => (as === 'chart' ? this.pasteChart(table) : editorTools.pasteText([table.columns].concat(table.rows).filter(row => row.length).map(row => row.join('\t')).join('\n'), true)));
      });
      chip.addEventListener('keydown', event => chipKeys(event, Array.from(chip.querySelectorAll('button')), () => this.hide(true)));
      this.watch = () => { if (editor.selected !== slide || editorCanvas.selected) this.hide(); };
      ['editor-changed', 'editor-selection'].forEach(kind => document.addEventListener(kind, this.watch));
      canvas.appendChild(chip);
      runSafely('overlay room', () => overlayRoom.settle());
      chip.querySelector('[data-paste-as="chart"]').focus({ preventScroll: true });
      announce(question, true);
      return true;
    },
    /** Takes the question away (`back`: the keyboard goes back to the slide). */
    hide(back) {
      if (this.watch) ['editor-changed', 'editor-selection'].forEach(kind => document.removeEventListener(kind, this.watch));
      this.watch = null;
      const had = this.chip && this.chip.contains(document.activeElement);
      if (this.chip) this.chip.remove();
      this.chip = null;
      if (back && had && editor.isOpen()) editor.focusRegion(0, true);
      if (editor.isOpen()) runSafely('overlay room', () => overlayRoom.settle());
    },
    /** The pasted rows as a chart in the slide's layout, with a data table of the file named after the slide: ONE undo step. */
    pasteChart(table) {
      const plan = tableShowAs(table), scene = editorCanvas.scene;
      if (!scene) return;
      editorTools.pasteChange(() => {
        const holder = document.createElement('template');
        holder.innerHTML = editorCanvas.blockHtml('chart');
        const chart = holder.content.querySelector('.chart');
        if (!chart) return;
        this.fillChart(chart, table, plan);
        editorCanvas.placeBlock(chart, editorCanvas.insertAnchor());
        const heading = scene.querySelector('h1, h2'), tables = editorTables.tables();
        if (this.keep(chart, table, plan.series, (heading && heading.textContent.trim()) || editor.selected.getAttribute('data-title') || '', tables)) editorTables.save(tables);
        editorCanvas.selected = chart;
        editorTools.group = [];
      }, ui('editor.pasteChartLabel'));
    },
  };
