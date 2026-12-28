//@ Section 19c: the text side of the data grid (read pasted cells from Excel, CSV and TSV, numbers with local marks and units, a header row, text back out as TSV and CSV).
//@ uses: nothing (plain functions; tests/data-grid.test.mjs runs them)
//@ where: editor-only
  /* ===========================================================================
     19c. DATA GRID TEXT
       dataParse(text) reads cells: tab (Excel, Google Sheets), semicolon or comma (CSV), "quoted, fields".
       dataNumber(text, decimalComma) reads "1.234,5", "12,5%", "€ 1,200", "4.215 k€" (unit moved), "(4)" as { value, text, moved } (text: the plain form "1234.5").
       dataHasHeader(rows) tells whether the first row names the columns; dataTsv and dataCsv write cells out again.
     =========================================================================== */
  /** The cells of pasted or file text as { rows, mark }: tabs (Excel), else ; (when every line has one) or , (a CSV file; "quoted, text" stays whole).
      `table`: the clipboard held an HTML table (Excel, Sheets), so only tabs separate cells and a decimal comma stays in its cell. */
  function dataParse(text, table) {
    const clean = String(text).replace(/^﻿/, '').replace(/\r\n?/g, '\n').replace(/\n+$/, '');
    if (!clean.trim()) return { rows: [], mark: '\t' };
    const lines = clean.replace(/(^|[,;\t\n])"(?:""|[^"])*"/g, '$1').split('\n').slice(0, 6);   // (a ; or tab inside "quotes" picks no separator; a quote with no end stays)
    const mark = table || lines.some(line => line.includes('\t')) ? '\t' : (lines.filter(line => line.trim()).every(line => line.includes(';')) ? ';' : ',');
    const rows = [];
    let row = [], cell = '', quoted = false;
    const partly = new RegExp('"(?:""|[^"\\n])*"(?= *[^\\s"' + mark + '])', 'y');   // ("Best in class" award: quotes around a part of a cell are its own words)
    for (let at = 0; at < clean.length; at++) {
      const char = clean[at];
      if (quoted) {
        if (char === '"' && clean[at + 1] === '"') { cell += '"'; at++; } else if (char === '"') quoted = false; else cell += char;
      } else if (char === '"' && !cell) {
        partly.lastIndex = at;
        const phrase = partly.exec(clean);
        if (phrase) { cell = phrase[0]; at = partly.lastIndex - 1; }   // (taken whole: a separator inside it is one of its words)
        else quoted = true;
      } else if (char === mark) { row.push(cell.trim()); cell = ''; }
      else if (char === '\n') { row.push(cell.trim()); rows.push(row); row = []; cell = ''; }
      else cell += char;
    }
    row.push(cell.trim());
    rows.push(row);
    return { rows: rows.map(line => line.map(value => (value[0] === "'" && dataFormula(value.slice(1)) ? value.slice(1) : value))), mark };   // (the ' that dataCsv put in front comes off)
  }
  /** The marks of one number cell: its digits with spaces cut off; '' when there is none. */
  function dataBody(cell) { return (/\d[\d.,' ]*/.exec(String(cell)) || [''])[0].replace(/[ ']/g, '').replace(/[.,]+$/, ''); }
  /** True for a lone mark followed by exactly three digits ("1.200", "1,200"): thousands or decimals, the cell cannot tell ("0.125" can: a decimal). */
  function dataLoneMark(cell) { return /^[1-9]\d{0,2}[.,]\d{3}$/.test(dataBody(cell)); }
  /** The decimal mark of a paste, decided once from all its number cells: a cell with both marks says it (the last one), a lone mark not followed by three digits is a decimal mark, a repeated one is thousands; a lone mark before three digits ("1.200") is thousands when no cell says it and the paste also has plain whole numbers; a tie gives `fallback`. */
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
      if (count === 1 && /^[1-9]\d{0,2}[.,]\d{3}$/.test(body)) { lone.push(sign); return; }
      if (sign === ',') { if (count === 1) comma++; else point++; } else if (count === 1) point++; else comma++;
    });
    if (plain && !comma && !point) lone.forEach(sign => { if (sign === ',') point++; else comma++; });   // (thousands: the other mark is the decimal one)
    return comma > point ? ',' : point > comma ? '.' : fallback;
  }
  /** A number as written in a spreadsheet: { value, text, moved } (value: the plain number, "4.215 k€" is 4215; text: the cell as typed, only a decimal comma, a thousands dot and a minus in brackets are rewritten: "12,5%" is "12.5%", "(4)" is "-4", "€1,200" stays; moved: a unit after the number, "k€", "ms", "mln", which belongs in the chart's Unit and is not in text), or null when the cell is no number.
      `decimalComma`: a comma is the decimal mark (the paste's decision, see dataDecimalMark), else a point is. */
  function dataNumber(cell, decimalComma) {
    const raw = String(cell).replace(/[  ]/g, ' ').trim();
    if (/^-?\d+(\.\d+)?%?$/.test(raw) && !(decimalComma && /^-?[1-9]\d{0,2}\.\d{3}%?$/.test(raw))) return { moved: '', value: parseFloat(raw), text: raw };   // (already plain: left as typed, "0.30" stays)
    const match = /^(\(?)\s*([-+−]?)\s*([€$£]?)\s*([-+−]?)\s*(\d[\d.,' ]*|[.,]\d+)\s*(%|bn|mn|mln|mld|mrd|mio|ms|pts?|[kKmMbB]|[sx])?\s*([€$£]?)\)?$/.exec(raw);
    if (!match) return null;
    const [, paren, sign1, before, sign2, body, suffix, after] = match;
    const digits = body.replace(/[ ']/g, '');
    const commas = (digits.match(/,/g) || []).length, dots = (digits.match(/\./g) || []).length;
    const threeDigits = /^[1-9]\d{0,2}[.,]\d{3}$/.test(digits);
    let decimal = '';
    if (commas && dots) decimal = digits.lastIndexOf(',') > digits.lastIndexOf('.') ? ',' : '.';
    else if (commas === 1) decimal = (decimalComma || !threeDigits) ? ',' : '';
    else if (dots === 1) decimal = decimalComma && threeDigits ? '' : '.';
    const plain = decimal ? digits.split(decimal === ',' ? '.' : ',').join('').replace(decimal, '.') : digits.replace(/[.,]/g, '');
    let value = parseFloat(plain);
    if (!Number.isFinite(value)) return null;
    const negative = /[-\u2212]/.test(sign1 + sign2) || !!paren;
    if (negative) value = -value;
    const percent = suffix === '%', moved = suffix && !percent ? (/^[a-z]{2,}$/i.test(suffix) && after ? suffix + ' ' + after : suffix + after) : '';   // (a unit after the number, "ms", "k€", "mln", goes to the chart's unit; the number stays plain)
    const shown = decimal === ',' ? plain : (dots > 1 || (commas === 0 && !decimal) ? digits.replace(/\./g, '') : digits);   // (thousands commas stay)
    return { moved, value, text: before + (negative ? '-' : '') + (moved ? String(+Math.abs(value).toPrecision(12)) : shown) + (percent ? '%' : '') + (moved ? '' : after) };
  }
  /** Cells whose numbers carry units of one family at different sizes ("2M" and "500k", "2 s" and "300 ms"): a function that writes each in the smallest of them ("2000k"), or in `own`, the unit of numbers that stay beside them (then `.own` is true); else null. */
  function dataSameScale(cells, decimalComma, own) {
    const SIZES = [{ k: 1e3, K: 1e3, m: 1e6, M: 1e6, mn: 1e6, mln: 1e6, mio: 1e6, b: 1e9, B: 1e9, bn: 1e9, mld: 1e9, mrd: 1e9 }, { ms: 1e-3, s: 1 }];
    const read = cell => { const number = dataNumber(cell, decimalComma); return number && number.moved ? { number, unit: number.moved.replace(/[€$£\s]/g, ''), money: (/[€$£]/.exec(number.moved) || [''])[0] } : null; };
    const found = cells.map(read).filter(Boolean);
    const sizes = found.length && SIZES.find(family => found.every(item => hasOwn(family, item.unit) && item.money === found[0].money));
    const stays = sizes && own && String(own).trim() ? read('1' + own) : null, target = stays && hasOwn(sizes, stays.unit) && stays.money === found[0].money ? stays : null;
    if (!sizes || new Set(found.concat(target || []).map(item => sizes[item.unit])).size < 2) return null;
    const least = target || found.reduce((low, item) => (sizes[item.unit] < sizes[low.unit] ? item : low));
    return Object.assign(cell => {
      const item = read(cell);
      if (!item) return cell;
      const scaled = String(+Math.abs(item.number.value * sizes[item.unit] / sizes[least.unit]).toPrecision(12));
      return (/^[€$£]?/.exec(item.number.text)[0]) + (item.number.value < 0 ? '-' : '') + (decimalComma ? scaled.replace('.', ',') : scaled) + ' ' + least.number.moved;
    }, { own: !!target });
  }
  /** A number cell with its leading hyphen (after an optional currency sign) written as the real minus sign: "-12" is "\u221212", "\u20ac-3" is "\u20ac\u22123". */
  function dataRealMinus(text) { return String(text).replace(/^([\u20ac$\u00a3\u00a5]?)-(?=\d)/, '$1\u2212'); }
  /** How many times larger `target` is than the largest of `values` (a whole number from 10 up), else 0: a target line that far off the numbers cannot be seen with them. */
  function dataTargetRatio(values, target) {
    const largest = Math.max(0, ...values.filter(Number.isFinite).map(Math.abs));
    return largest > 0 && Number.isFinite(target) && Math.abs(target) >= largest * 10 ? Math.round(Math.abs(target) / largest) : 0;
  }
  /** A unit moved out of a cell ("ms", "x") as the chart's unit text: a word gets a space before it ("ms" gives " ms"), a sign stays close. */
  function dataUnitText(moved) { return (/^[a-z]{2,}(?:\s|$)/i.test(moved) ? ' ' : '') + moved; }
  /** True when the first of `rows` has an empty first cell, names or years in the other cells, and labels in the first column below (the shape the grid's own Export CSV writes for a chart with series). */
  function dataBlankCorner(rows) {
    if (rows.length < 2 || rows[0].length < 2 || rows[0][0] || !rows[0].slice(1).some(Boolean)) return false;
    const comma = rows.some(row => row.some(cell => /^\d{1,3}(\.\d{3})*,\d+$/.test(cell)));
    const labels = rows.slice(1).map(row => row[0]).filter(Boolean);
    return labels.length > 0 && labels.filter(cell => !dataNumber(cell, comma)).length * 2 > labels.length;
  }
  /** True when the first of `rows` names the columns: the columns after the first are mostly numbers below it, and the first row has words there (or an empty first cell over labels, with years, quarters or words after it). */
  function dataHasHeader(rows) {
    if (rows.length < 2 || rows[0].length < 2) return false;
    const comma = rows.some(row => row.some(cell => /^\d{1,3}(\.\d{3})*,\d+$/.test(cell)));
    const isNumber = cell => !!cell && !!dataNumber(cell, comma);
    const numeric = rows[0].map((x, c) => c).filter(c => {
      const cells = rows.slice(1).map(row => row[c]).filter(Boolean);
      return c > 0 && cells.length && cells.filter(isNumber).length * 2 > cells.length;
    });
    if (!numeric.length) return false;
    if (dataBlankCorner(rows)) return true;
    const word = cell => !isNumber(cell) || (/^(?:(?:19|20)\d\d|FY\s?\d{2,4})$/i.test(cell) && !!rows[0][0] && !isNumber(rows[0][0]));   // (a word and years or "FY24" in the first row: the names of the columns)
    const words = numeric.filter(c => rows[0][c] && word(rows[0][c])).length;
    return words * 2 >= numeric.length;
  }
  /** The text of a file's bytes: UTF-8 when they are valid UTF-8, else windows-1252 (a Dutch Excel CSV: "€" is one byte there). */
  function dataDecode(bytes) {
    try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch (e) { return new TextDecoder('windows-1252').decode(bytes); }
  }
  /** Cells as text for the clipboard (Excel pastes it into cells): tabs between cells, lines between rows; a cell with a tab, a line break or a quote is quoted. */
  function dataTsv(rows) {
    const safe = cell => (dataFormula(cell) ? "'" + cell : String(cell));
    return rows.map(row => row.map(safe).map(cell => (/[\t\r\n"]/.test(cell) ? '"' + cell.replace(/"/g, '""') + '"' : cell)).join('\t')).join('\n');
  }
  /** True for text Excel would run as a formula (= + - @ at the start, also after quotes); a signed number or amount is not one. */
  function dataFormula(cell) { return /^["']*[=+\-@\t\r]/.test(cell) && !/^[+\-]\s*[€$£¥]?\s*\d[\d.,\s]*[€$£¥%]?$/.test(cell); }
  /** Cells as the text of a CSV file (with the mark, "," unless told; a cell with the mark, a line break or a quote is quoted). */
  function dataCsv(rows, mark) {
    const sep = mark || ',';
    const safe = cell => (dataFormula(cell) ? "'" + cell : String(cell));
    return rows.map(row => row.map(safe).map(cell => (cell.includes(sep) || /[\r\n"]/.test(cell) ? '"' + cell.replace(/"/g, '""') + '"' : cell)).join(sep)).join('\r\n') + '\r\n';
  }
  /** A file name from words ("Q3 benchmark" and "Rows" make "q3-benchmark-rows.csv"). */
  function dataFileName(words, extension) {
    const slug = fileSlug(words.filter(Boolean).join('-'));
    return (slug || 'data') + '.' + extension;
  }

  /* ---- Fill a series, sort, sparkline, total (the grid's spreadsheet tools) ---- */
  /** Names that run in a cycle, for a filled series: quarters, then months and days (long and short) in English and in `lang` (the browser's own names). */
  function dataNameLists(lang) {
    const lists = [['Q1', 'Q2', 'Q3', 'Q4'],
      'January February March April May June July August September October November December'.split(' '), 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' '),
      'Monday Tuesday Wednesday Thursday Friday Saturday Sunday'.split(' '), 'Mon Tue Wed Thu Fri Sat Sun'.split(' ')];
    if (!lang || /^en\b/i.test(lang) || typeof Intl === 'undefined') return lists;
    try {
      const names = (options, count, day) => Array.from({ length: count }, (x, at) => new Intl.DateTimeFormat(lang, Object.assign({ timeZone: 'UTC' }, options)).format(new Date(Date.UTC(2021, day ? 0 : at, day ? 4 + at : 1))));   // (4 January 2021 was a Monday)
      [names({ month: 'long' }, 12), names({ month: 'short' }, 12), names({ weekday: 'long' }, 7, true), names({ weekday: 'short' }, 7, true)].forEach(list => { if (new Set(list).size === list.length) lists.push(list); });
    } catch (e) { /* (an unknown language: English only) */ }
    return lists;
  }
  /** The next `count` cells after `seeds` (the cells at the top of a column): two or more seeds in a pattern go on (Q1, Q2 · 2023, 2024 · Jan, Feb · 10, 20 · Week 1, Week 2); else the seeds repeat (one seed is copied). */
  function dataSeries(seeds, count, lists) {
    const cells = seeds.map(cell => String(cell).trim()), out = [];
    if (!cells.length || count <= 0) return out;
    if (cells.length > 1) {
      for (const list of lists || dataNameLists()) {
        const places = cells.map(cell => list.findIndex(name => name.toLowerCase() === cell.toLowerCase())), size = list.length;
        if (places.some(place => place < 0)) continue;
        const step = (places[1] - places[0] + size) % size;
        if (!step || places.some((place, at) => at && (place - places[at - 1] + size) % size !== step)) continue;
        const last = cells[cells.length - 1], upper = last === last.toUpperCase() && last !== last.toLowerCase(), lower = last === last.toLowerCase() && last !== last.toUpperCase();
        for (let k = 1; k <= count; k++) { const name = list[(places[places.length - 1] + step * k) % size]; out.push(upper ? name.toUpperCase() : lower ? name.toLowerCase() : name); }
        return out;
      }
      const parts = cells.map(cell => /^(.*?)(-?\d+(?:\.\d+)?)(\D*)$/.exec(cell));
      if (parts.every(part => part && part[1] === parts[0][1] && part[3] === parts[0][3])) {
        const values = parts.map(part => Number(part[2])), step = values[1] - values[0];
        const decimals = Math.max(...parts.map(part => (part[2].split('.')[1] || '').length)), pad = /^-?0\d/.test(parts[0][2]) ? parts[0][2].replace('-', '').split('.')[0].length : 0;
        if (step && values.every((value, at) => !at || Math.abs(value - values[at - 1] - step) < 1e-9)) {
          for (let k = 1; k <= count; k++) {
            const value = values[values.length - 1] + step * k, text = Math.abs(value).toFixed(decimals);
            out.push(parts[0][1] + (value < 0 ? '-' : '') + text.padStart(pad + (decimals ? decimals + 1 : 0), '0') + parts[0][3]);
          }
          return out;
        }
      }
    }
    for (let k = 0; k < count; k++) out.push(cells[k % cells.length]);
    return out;
  }
  /** A cell's text with its numbers in plain digits and a point: "1,200.5", "12,5" (a decimal comma still being typed) and "1.234,5" too. */
  function dataPlainText(cell) {
    return String(cell || '').replace(/\d{1,3}(?:\.\d{3})+,\d+/g, number => number.replace(/\./g, '').replace(',', '.')).replace(/(?<![\d.,])[1-9]\d{0,2}(?:,\d{3})+(?![\d,])/g, number => number.replace(/,/g, '')).replace(/(?<![\d.,])[1-9]\d{0,2}(?:\.\d{3}){2,}(?![\d,]|\.\d)/g, number => number.replace(/\./g, '')).replace(/(\d),(?=\d)/g, '$1.');
  }
  /** The number a cell holds as written in the grid ("12.5%", "€1,200", "−3", "Q4" is 4), or NaN. */
  function dataPlainNumber(cell) {
    const match = /[-−]?\d+(?:\.\d+)?/.exec(dataPlainText(cell));
    if (!match) return NaN;
    const value = Number(match[0].replace('−', '-'));
    return /^\([^()a-z]*\d[^()]*\)$/i.test(String(cell).trim()) ? -Math.abs(value) : value;   // (a number in brackets is negative, as dataNumber reads it)
  }
  /** The order of `values` (their places) sorted `how`: 'az', 'za' (words, numbers in them in number order) or 'asc', 'desc' (numbers); empty cells (and cells without a number for 'asc' and 'desc') go last, ties keep their order. */
  function dataSortOrder(values, how) {
    const numeric = how === 'asc' || how === 'desc', sign = how === 'za' || how === 'desc' ? -1 : 1;
    const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
    return values.map((value, at) => ({ at, text: String(value || '').trim(), number: dataPlainNumber(value) }))
      .sort((a, b) => {
        const emptyA = numeric ? Number.isNaN(a.number) : !a.text, emptyB = numeric ? Number.isNaN(b.number) : !b.text;
        if (emptyA !== emptyB) return emptyA ? 1 : -1;
        if (emptyA) return a.at - b.at;
        return (numeric ? a.number - b.number : collator.compare(a.text, b.text)) * sign || a.at - b.at;
      }).map(item => item.at);
  }
  /** The points of a sparkline `width` by `height` for `values` (NaN is a gap): '' when fewer than two are numbers. */
  function dataSparkPoints(values, width, height) {
    const found = values.map((value, at) => ({ value, at })).filter(point => Number.isFinite(point.value));
    if (found.length < 2) return '';
    const low = Math.min(...found.map(point => point.value)), high = Math.max(...found.map(point => point.value)), span = high - low, last = values.length - 1 || 1;
    const round = number => Math.round(number * 10) / 10;
    return found.map(point => round(point.at / last * width) + ',' + round(span ? height - (point.value - low) / span * height : height / 2)).join(' ');
  }
  /** The sum of the cells that hold a number, written with as many decimals as the most precise one; '' when none does. */
  function dataTotal(cells) {
    let sum = 0, decimals = 0, found = 0;
    cells.forEach(cell => {
      const value = dataPlainNumber(cell);
      if (Number.isNaN(value)) return;
      found++; sum += value;
      decimals = Math.max(decimals, ((/\d\.(\d+)/.exec(dataPlainText(cell)) || ['', ''])[1]).length);
    });
    return found ? sum.toFixed(Math.min(decimals, 6)) : '';
  }
