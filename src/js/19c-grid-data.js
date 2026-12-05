//@ Section 19c: the text side of the data grid (read pasted cells from Excel, CSV and TSV, numbers with local marks and units, a header row, text back out as TSV and CSV).
//@ uses: nothing (plain functions; tests/data-grid.test.mjs runs them)
//@ where: editor-only
  /* ===========================================================================
     19c. DATA GRID TEXT (round 150)
       dataParse(text) reads cells: tab (Excel, Google Sheets), semicolon or comma (CSV), "quoted, fields".
       dataNumber(text, decimalComma) reads "1.234,5", "12,5%", "€ 1,200", "2k", "(4)" as { value, text } (text: the plain form "1234.5").
       dataHasHeader(rows) tells whether the first row names the columns; dataTsv and dataCsv write cells out again.
     =========================================================================== */
  /** The cells of pasted or file text as { rows, mark }: tabs (Excel), else ; (when every line has one) or , (a CSV file; "quoted, text" stays whole).
      `table`: the clipboard held an HTML table (Excel, Sheets), so only tabs separate cells and a decimal comma stays in its cell. */
  function dataParse(text, table) {
    const clean = String(text).replace(/^﻿/, '').replace(/\r\n?/g, '\n').replace(/\n+$/, '');
    if (!clean.trim()) return { rows: [], mark: '\t' };
    const lines = clean.split('\n').slice(0, 6);
    const mark = table || lines.some(line => line.includes('\t')) ? '\t' : (lines.every(line => line.includes(';')) ? ';' : ',');
    const rows = [];
    let row = [], cell = '', quoted = false;
    for (let at = 0; at < clean.length; at++) {
      const char = clean[at];
      if (quoted) {
        if (char === '"' && clean[at + 1] === '"') { cell += '"'; at++; } else if (char === '"') quoted = false; else cell += char;
      } else if (char === '"' && !cell) quoted = true;
      else if (char === mark) { row.push(cell.trim()); cell = ''; }
      else if (char === '\n') { row.push(cell.trim()); rows.push(row); row = []; cell = ''; }
      else cell += char;
    }
    row.push(cell.trim());
    rows.push(row);
    return { rows, mark };
  }
  /** The marks of one number cell: its digits with spaces cut off; '' when there is none. */
  function dataBody(cell) { return (/\d[\d.,' ]*/.exec(String(cell)) || [''])[0].replace(/[ ']/g, '').replace(/[.,]+$/, ''); }
  /** True for a lone mark followed by exactly three digits ("1.200", "1,200"): thousands or decimals, the cell cannot tell. */
  function dataLoneMark(cell) { return /^\d{1,3}[.,]\d{3}$/.test(dataBody(cell)); }
  /** The decimal mark of a paste, decided once from all its number cells: a cell with both marks says it (the last one), a lone mark not followed by three digits is a decimal mark, a repeated one is thousands; a lone mark before three digits ("1.200") is thousands when the paste also has plain whole numbers; a tie gives `fallback`. */
  function dataDecimalMark(cells, fallback) {
    let comma = 0, point = 0, plain = 0;
    const lone = [];
    cells.forEach(cell => {
      const body = dataBody(cell);
      if (/^\d+$/.test(body)) plain++;
      const lastComma = body.lastIndexOf(','), lastPoint = body.lastIndexOf('.');
      if (lastComma >= 0 && lastPoint >= 0) { if (lastComma > lastPoint) comma++; else point++; return; }
      const sign = lastComma >= 0 ? ',' : '.', count = body.split(sign).length - 1;
      if (!count) return;
      if (count === 1 && /^\d{1,3}[.,]\d{3}$/.test(body)) { lone.push(sign); return; }
      if (sign === ',') { if (count === 1) comma++; else point++; } else if (count === 1) point++; else comma++;
    });
    if (plain) lone.forEach(sign => { if (sign === ',') point++; else comma++; });   // (thousands: the other mark is the decimal one)
    return comma > point ? ',' : point > comma ? '.' : fallback;
  }
  /** A number as written in a spreadsheet: { value, text } (value: the number, "2M" is 2000000; text: the cell as typed, only a decimal comma, a thousands dot and a minus in brackets are rewritten: "12,5%" is "12.5%", "(4)" is "-4", "2M" and "€1,200" stay), or null when the cell is no number.
      `decimalComma`: a comma is the decimal mark (the paste's decision, see dataDecimalMark), else a point is. */
  function dataNumber(cell, decimalComma) {
    const raw = String(cell).replace(/[  ]/g, ' ').trim();
    if (/^-?\d+(\.\d+)?%?$/.test(raw) && !(decimalComma && /^\d{1,3}\.\d{3}$/.test(raw))) return { value: parseFloat(raw), text: raw };   // (already plain: left as typed, "0.30" stays)
    const match = /^(\(?)\s*([-+−]?)\s*([€$£]?)\s*([-+−]?)\s*(\d[\d.,' ]*|[.,]\d+)\s*(%|bn|mn|ms|pts?|[kKmMbB]|[sx])?\s*([€$£]?)\)?$/.exec(raw);
    if (!match) return null;
    const [, paren, sign1, before, sign2, body, suffix, after] = match;
    const digits = body.replace(/[ ']/g, '');
    const commas = (digits.match(/,/g) || []).length, dots = (digits.match(/\./g) || []).length;
    const threeDigits = /^\d{1,3}[.,]\d{3}$/.test(digits);
    let decimal = '';
    if (commas && dots) decimal = digits.lastIndexOf(',') > digits.lastIndexOf('.') ? ',' : '.';
    else if (commas === 1) decimal = (decimalComma || !threeDigits) ? ',' : '';
    else if (dots === 1) decimal = decimalComma && threeDigits ? '' : '.';
    const plain = decimal ? digits.split(decimal === ',' ? '.' : ',').join('').replace(decimal, '.') : digits.replace(/[.,]/g, '');
    let value = parseFloat(plain);
    if (!Number.isFinite(value)) return null;
    const times = { k: 1e3, m: 1e6, b: 1e9, mn: 1e6, bn: 1e9 }[String(suffix || '').toLowerCase()];
    if (times && suffix !== '%') value *= times;
    const negative = /[-\u2212]/.test(sign1 + sign2) || !!paren;
    if (negative) value = -value;
    const kept = !suffix || ['%', 'k', 'K', 'M', 'bn'].includes(suffix), shown = decimal === ',' ? plain : (dots > 1 || (commas === 0 && !decimal) ? digits.replace(/\./g, '') : digits);   // (a unit the chart reads stays; thousands commas stay)
    const unit = kept ? suffix || '' : '', moved = /^(ms|pts?|s|x)$/.test(suffix || '') ? suffix : '';   // (a short unit after the number goes to the chart's unit)
    return { moved, value, text: before + (negative ? '-' : '') + (kept ? shown : String(+Math.abs(value).toPrecision(12))) + unit + after };
  }
  /** A unit moved out of a cell ("ms", "x") as the chart's unit text: a word gets a space before it ("ms" gives " ms"), a sign stays close. */
  function dataUnitText(moved) { return (/^[a-z]{2,}$/i.test(moved) ? ' ' : '') + moved; }
  /** True when the first of `rows` names the columns: the columns after the first are mostly numbers below it, and the first row has words there. */
  function dataHasHeader(rows) {
    if (rows.length < 2 || rows[0].length < 2) return false;
    const comma = rows.some(row => row.some(cell => /^\d{1,3}(\.\d{3})*,\d+$/.test(cell)));
    const isNumber = cell => !!cell && !!dataNumber(cell, comma);
    const numeric = rows[0].map((x, c) => c).filter(c => {
      const cells = rows.slice(1).map(row => row[c]).filter(Boolean);
      return c > 0 && cells.length && cells.filter(isNumber).length * 2 > cells.length;
    });
    if (!numeric.length) return false;
    const word = cell => !isNumber(cell) || (/^(?:(?:19|20)\d\d|FY\s?\d{2,4})$/i.test(cell) && !!rows[0][0] && !isNumber(rows[0][0]));   // (a word and years or "FY24" in the first row: the names of the columns)
    const words = numeric.filter(c => rows[0][c] && word(rows[0][c])).length;
    return words * 2 >= numeric.length;
  }
  /** Cells as text for the clipboard (Excel pastes it into cells): tabs between cells, lines between rows; a cell with a tab, a line break or a quote is quoted. */
  function dataTsv(rows) {
    return rows.map(row => row.map(cell => (/[\t\n"]/.test(cell) ? '"' + String(cell).replace(/"/g, '""') + '"' : cell)).join('\t')).join('\n');
  }
  /** Cells as the text of a CSV file (with the mark, "," unless told; a cell with the mark, a line break or a quote is quoted). */
  function dataCsv(rows, mark) {
    const sep = mark || ',';
    return rows.map(row => row.map(cell => (cell.includes(sep) || /[\n"]/.test(cell) ? '"' + String(cell).replace(/"/g, '""') + '"' : cell)).join(sep)).join('\r\n') + '\r\n';
  }
  /** A file name from words ("Q3 benchmark" and "Rows" make "q3-benchmark-rows.csv"). */
  function dataFileName(words, extension) {
    const slug = words.filter(Boolean).join('-').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    return (slug || 'data') + '.' + extension;
  }
