//@ Section 7: QR code encoder, the chart component (bars, lines, ring, gridlines, labels) and the hover tooltip.
//@ uses: escapeHtml, root, parseWrittenNumber, documentDecimalMark, chartCompact, formatChartNumber, chartAmount, chartTargetSvg, chartTargetText, writtenDecimalSign, numberLanguage, percentText (from 03-helpers, 02-state, 05-sync, 07-fx-analysis, 07-components-charts-2)
//@ where: shared
  /* ===========================================================================
     7. SLIDE COMPONENTS
     Building blocks that work on any slide, without a behaviour of their own.
     Put the HTML on a slide (see the slide templates) and they work:
       .break-timer   a countdown to the end of a break ("Back at 14:30")
       .qr-code       a QR code drawn from data-qr (a link), offline
       video.slide-video  plays when the slide comes on (or on click data-play-step="1"); audio.slide-audio (a sound) too
       .chart         a bar or line chart drawn from the <table> inside it
       .agenda        buttons that jump to a chapter and come back afterwards
       data-animation an animation with keyframes from the ANIMATIONS block
       data-morph     an element with the same data-morph name on the slide you
                      leave and the slide you go to glides from its old place to
                      the new one (like Keynote's Magic Move / PowerPoint's Morph)
     The navigation (section 8) calls slideComponents.enter / step / leave,
     the Texts drawer calls textChanged and the still copies call
     prepareStill; every call runs through runSafely().
     =========================================================================== */

  /* ---- QR code: a small QR encoder (byte mode, error correction level M, versions 1 to 10).
     Up to 213 characters. It follows the QR standard (ISO/IEC 18004); a junior never needs to
     change it: put <div class="qr-code" data-qr="https://..."> on a slide. */
  const qrEncoder = (() => {
    // per version: [total codewords, error-correction codewords per block, blocks]
    const LEVEL_M = [null, [26, 10, 1], [44, 16, 1], [70, 26, 1], [100, 18, 2], [134, 24, 2], [172, 16, 4], [196, 18, 4], [242, 22, 4], [292, 22, 5], [346, 26, 5]];
    const ALIGNMENT = [null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];

    function gfMultiply(x, y) {
      let z = 0;
      for (let i = 7; i >= 0; i--) {
        z = (z << 1) ^ ((z >>> 7) * 0x11D);
        z ^= ((y >>> i) & 1) * x;
      }
      return z & 0xFF;
    }
    function reedSolomonDivisor(degree) {
      const result = new Array(degree).fill(0);
      result[degree - 1] = 1;
      let root = 1;
      for (let i = 0; i < degree; i++) {
        for (let j = 0; j < degree; j++) {
          result[j] = gfMultiply(result[j], root);
          if (j + 1 < degree) result[j] ^= result[j + 1];
        }
        root = gfMultiply(root, 0x02);
      }
      return result;
    }
    function reedSolomonRemainder(data, divisor) {
      const result = divisor.map(() => 0);
      data.forEach(byte => {
        const factor = byte ^ result.shift();
        result.push(0);
        divisor.forEach((coefficient, i) => { result[i] ^= gfMultiply(coefficient, factor); });
      });
      return result;
    }

    /** The data codewords and error correction, interleaved as the standard says. */
    function codewordsFor(bytes, version) {
      const [total, eccPerBlock, blockCount] = LEVEL_M[version];
      const dataCapacity = total - eccPerBlock * blockCount;
      const bits = [];
      const push = (value, length) => { for (let i = length - 1; i >= 0; i--) bits.push((value >>> i) & 1); };
      push(0b0100, 4);                                  // byte mode
      push(bytes.length, version < 10 ? 8 : 16);        // character count
      bytes.forEach(byte => push(byte, 8));
      push(0, Math.min(4, dataCapacity * 8 - bits.length));   // terminator
      while (bits.length % 8) bits.push(0);
      const data = [];
      for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2));
      for (let pad = 0xEC; data.length < dataCapacity; pad ^= 0xEC ^ 0x11) data.push(pad);
      // split into blocks: the first blocks are one codeword shorter when it does not divide evenly
      const shortLength = Math.floor(dataCapacity / blockCount);
      const longBlocks = dataCapacity % blockCount;
      const divisor = reedSolomonDivisor(eccPerBlock);
      const blocks = [];
      let offset = 0;
      for (let b = 0; b < blockCount; b++) {
        const length = shortLength + (b >= blockCount - longBlocks ? 1 : 0);
        const blockData = data.slice(offset, offset + length);
        offset += length;
        blocks.push({ data: blockData, ecc: reedSolomonRemainder(blockData, divisor) });
      }
      const result = [];
      for (let i = 0; i <= shortLength; i++) blocks.forEach(block => { if (i < block.data.length) result.push(block.data[i]); });
      for (let i = 0; i < eccPerBlock; i++) blocks.forEach(block => result.push(block.ecc[i]));
      return result;
    }

    function maskBit(mask, x, y) {
      switch (mask) {
        case 0: return (x + y) % 2 === 0;
        case 1: return y % 2 === 0;
        case 2: return x % 3 === 0;
        case 3: return (x + y) % 3 === 0;
        case 4: return (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0;
        case 5: return (x * y) % 2 + (x * y) % 3 === 0;
        case 6: return ((x * y) % 2 + (x * y) % 3) % 2 === 0;
        default: return ((x + y) % 2 + (x * y) % 3) % 2 === 0;
      }
    }

    /** Builds the module grid for one mask: true = dark. */
    function buildMatrix(codewords, version, mask) {
      const size = version * 4 + 17;
      const modules = Array.from({ length: size }, () => new Array(size).fill(false));
      const isFunction = Array.from({ length: size }, () => new Array(size).fill(false));
      const set = (x, y, dark) => { modules[y][x] = dark; isFunction[y][x] = true; };
      // finder patterns with their separators
      [[3, 3], [size - 4, 3], [3, size - 4]].forEach(([cx, cy]) => {
        for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
          const x = cx + dx, y = cy + dy;
          if (x < 0 || y < 0 || x >= size || y >= size) continue;
          const distance = Math.max(Math.abs(dx), Math.abs(dy));
          set(x, y, distance !== 2 && distance !== 4);
        }
      });
      // timing patterns
      for (let i = 0; i < size; i++) {
        if (!isFunction[6][i]) set(i, 6, i % 2 === 0);
        if (!isFunction[i][6]) set(6, i, i % 2 === 0);
      }
      // alignment patterns
      const positions = ALIGNMENT[version];
      positions.forEach((cy, i) => positions.forEach((cx, j) => {
        const last = positions.length - 1;
        if ((i === 0 && j === 0) || (i === 0 && j === last) || (i === last && j === 0)) return;
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
      }));
      // format information (level M = 00) with its error correction
      const formatData = (0b00 << 3) | mask;
      let remainder = formatData;
      for (let i = 0; i < 10; i++) remainder = (remainder << 1) ^ ((remainder >>> 9) * 0x537);
      const format = ((formatData << 10) | remainder) ^ 0x5412;
      const formatBit = i => ((format >>> i) & 1) === 1;
      for (let i = 0; i <= 5; i++) set(8, i, formatBit(i));
      set(8, 7, formatBit(6));
      set(8, 8, formatBit(7));
      set(7, 8, formatBit(8));
      for (let i = 9; i < 15; i++) set(14 - i, 8, formatBit(i));
      for (let i = 0; i < 8; i++) set(size - 1 - i, 8, formatBit(i));
      for (let i = 8; i < 15; i++) set(8, size - 15 + i, formatBit(i));
      set(8, size - 8, true);   // always dark
      // version information (versions 7 and up)
      if (version >= 7) {
        let versionRemainder = version;
        for (let i = 0; i < 12; i++) versionRemainder = (versionRemainder << 1) ^ ((versionRemainder >>> 11) * 0x1F25);
        const versionBits = (version << 12) | versionRemainder;
        for (let i = 0; i < 18; i++) {
          const dark = ((versionBits >>> i) & 1) === 1;
          const a = size - 11 + (i % 3), b = Math.floor(i / 3);
          set(a, b, dark);
          set(b, a, dark);
        }
      }
      // the data, in the zigzag order of the standard, with the mask
      let bitIndex = 0;
      for (let right = size - 1; right >= 1; right -= 2) {
        if (right === 6) right = 5;
        for (let vertical = 0; vertical < size; vertical++) {
          for (let j = 0; j < 2; j++) {
            const x = right - j;
            const upward = ((right + 1) & 2) === 0;
            const y = upward ? size - 1 - vertical : vertical;
            if (isFunction[y][x]) continue;
            let dark = false;
            if (bitIndex < codewords.length * 8) dark = ((codewords[bitIndex >>> 3] >>> (7 - (bitIndex & 7))) & 1) === 1;
            bitIndex++;
            modules[y][x] = dark !== maskBit(mask, x, y);
          }
        }
      }
      return modules;
    }

    /** How hard a mask makes the code to read (rules 1, 2 and 4 of the standard; lower is better). */
    function penalty(modules) {
      const size = modules.length;
      let score = 0, dark = 0;
      for (let y = 0; y < size; y++) {
        let runRow = 1, runColumn = 1;
        for (let x = 0; x < size; x++) {
          if (modules[y][x]) dark++;
          if (x > 0) {
            if (modules[y][x] === modules[y][x - 1]) { runRow++; if (runRow === 5) score += 3; else if (runRow > 5) score++; } else runRow = 1;
            if (modules[x][y] === modules[x - 1][y]) { runColumn++; if (runColumn === 5) score += 3; else if (runColumn > 5) score++; } else runColumn = 1;
          }
          if (x > 0 && y > 0) {
            const colour = modules[y][x];
            if (colour === modules[y][x - 1] && colour === modules[y - 1][x] && colour === modules[y - 1][x - 1]) score += 3;
          }
        }
      }
      score += Math.floor(Math.abs(dark * 20 - size * size * 10) / (size * size)) * 10;
      return score;
    }

    return {
      /** The module grid for `text` (true = dark), or null when it is too long. */
      encode(text) {
        const bytes = Array.from(new TextEncoder().encode(String(text)));
        let version = 1;
        for (; version <= 10; version++) {
          const [total, eccPerBlock, blockCount] = LEVEL_M[version];
          const capacityBits = (total - eccPerBlock * blockCount) * 8;
          if (4 + (version < 10 ? 8 : 16) + bytes.length * 8 <= capacityBits) break;
        }
        if (version > 10) return null;
        const codewords = codewordsFor(bytes, version);
        let best = null, bestScore = Infinity;
        for (let mask = 0; mask < 8; mask++) {
          const modules = buildMatrix(codewords, version, mask);
          const score = penalty(modules);
          if (score < bestScore) { best = modules; bestScore = score; }
        }
        return best;
      },
    };
  })();

  /** A short, typeable form of a QR address: no scheme, no www., no query or trailing slash ("https://www.example.com/feedback/?x=1" gives "example.com/feedback"). */
  function qrShortLink(link) {
    return String(link || '').trim().replace(/^(?:[a-z][a-z0-9+.-]*:\/\/|mailto:)/i, '').replace(/^www\./i, '').replace(/[?#].*$/, '').replace(/\/+$/, '');
  }

  /** The link written beside a QR code follows a new address (the editor's field and the Texts drawer): only while it still shows what the old address gave, so words typed on purpose stay. */
  function followQrLink(element, oldAddress, newAddress) {
    const group = element.closest('.thanks-qr, .qr-block'), written = group && group.querySelector('.qr-link');
    if (!written) return;
    const shown = written.textContent.trim(), old = String(oldAddress || '');
    if (shown !== '' && shown !== qrShortLink(old) && shown !== old.trim()) return;
    const node = written.firstChild;
    if (node && node.nodeType === Node.TEXT_NODE && written.childNodes.length === 1) node.nodeValue = qrShortLink(newAddress);   // (the same text node: the Texts drawer's item keeps it)
    else written.textContent = qrShortLink(newAddress);
  }

  /** Draws the QR code of data-qr into the element, as an SVG (dark modules on a white square). */
  function drawQrCode(element) {
    const link = (element.getAttribute('data-qr') || '').trim();
    if (!link) {
      element.innerHTML = '<p class="qr-too-long">' + escapeHtml(ui('components.qrEmpty')) + '</p>';
      return;
    }
    const modules = qrEncoder.encode(link);
    if (!modules) {
      element.innerHTML = '<p class="qr-too-long">' + escapeHtml(ui('components.qrTooLong')) + '</p>';
      return;
    }
    const quiet = 4, size = modules.length + quiet * 2;
    let path = '';
    modules.forEach((row, y) => row.forEach((dark, x) => { if (dark) path += 'M' + (x + quiet) + ' ' + (y + quiet) + 'h1v1h-1z'; }));
    element.innerHTML = '<svg viewBox="0 0 ' + size + ' ' + size + '" role="img" aria-label="' + escapeHtml(ui('components.qrLabel', { link })) +
      '" shape-rendering="crispEdges"><rect width="' + size + '" height="' + size + '" fill="#fff"/><path d="' + path + '" fill="#000"/></svg>';
  }

  /* ---- Chart: a bar or line chart from the table inside .chart ----
     <figure class="chart" data-chart="bar" data-unit="%"> with <table><tr><th>Label</th><td>42</td></tr>...</table>.
     A row with class "is-highlight" is drawn in amber. The table stays in the page for screen
     readers and for the Texts drawer: change a number there and the chart is drawn again. */
  const CHART_SIZE = { width: 1100, height: 400, labelSpace: 46, valueSpace: 40 };

  /** A row of the table with only header cells (and more than one of them): the names of the series, not a data row. */
  function chartHeaderRow(row) { return !row.querySelector('td') && row.querySelectorAll('th').length > 1; }
  /** The rows of the table: label, the first value (valueText, value) and every value of the row in `values` (one per series). */
  function chartRowsOf(figure) {
    const rows = Array.from(figure.querySelectorAll('table tr')).filter(row => !chartHeaderRow(row)).map(row => {
      const cells = row.querySelectorAll('th, td');
      const values = Array.from(cells).slice(1).map(cell => ({ valueText: cell.textContent.trim(), value: parseChartNumber(cell.textContent), note: cell.getAttribute('data-note') || '', noteStep: Math.max(0, parseInt(cell.getAttribute('data-note-step'), 10) || 0) }));
      if (!values.length) values.push({ valueText: '0', value: 0 });
      return { label: cells[0] ? cells[0].textContent.trim() : '', valueText: values[0].valueText, value: values[0].value, values, highlight: row.classList.contains('is-highlight') };
    }).filter(row => row.label || row.valueText);
    chartGroupFor([].concat(...rows.map(row => row.values)).map(item => ({ value: item.value, text: item.valueText })));
    return rows;
  }
  /** The series of a table (one per value column): { name, highlight, colour } from the header row (class is-highlight and data-colour on a header cell), "Series 2" when there is none. */
  function chartSeriesOf(figure, rows) {
    const head = Array.from(figure.querySelectorAll('table tr')).find(chartHeaderRow);
    const cells = head ? Array.from(head.querySelectorAll('th')) : [];
    const count = Math.max(1, ...rows.map(row => row.values.length));
    return Array.from({ length: count }, (x, s) => ({ name: cells[s + 1] ? cells[s + 1].textContent.trim() : ui('chart.seriesName', { n: s + 1 }), highlight: !!cells[s + 1] && cells[s + 1].classList.contains('is-highlight'), colour: cells[s + 1] ? chartCleanColour(cells[s + 1].getAttribute('data-colour')) : '' }));
  }
  /** The text of the editor's Rows field: "label: value" per line (a * before a highlighted row); with several series a header line "| Ours | *Rival" (a * highlights a series) and "label | 12 | 9" per row. */
  function chartRowsText(figure) {
    const rows = chartRowsOf(figure), series = chartSeriesOf(figure, rows);
    if (series.length < 2) return rows.map(row => (row.highlight ? '*' : '') + row.label + ': ' + chartCellText(row.values[0])).join('\n');
    const head = Array.from(figure.querySelectorAll('table tr')).find(chartHeaderRow), corner = head ? head.querySelector('th').textContent.trim() : '';
    return [[corner].concat(series.map(item => (item.highlight ? '*' : '') + item.name)).join(' | ').trim()].concat(rows.map(row => [row.label].concat(row.values.map(chartCellText)).join(' | '))).join('\n');
  }
  /** The last click a chart uses: its series or story states (one per click, from its own click), or a callout that comes later. */
  function chartSeriesLastStep(figure) {
    const cells = Math.max(0, ...Array.from(figure.querySelectorAll('table tr')).map(row => row.cells.length));
    const grows = figure.hasAttribute('data-reveal-series') || figure.hasAttribute('data-story');
    const notes = Array.from(figure.querySelectorAll('[data-note-step]')).map(cell => parseInt(cell.getAttribute('data-note-step'), 10) || 0);
    return Math.max(revealStepOf(figure) + (grows ? Math.max(0, cells - 2) : 0), ...notes);
  }

  /** The number in a table cell: "1,234.5", "1.234,5", "1,200" and "42%" all work (other characters are ignored).
      Which sign is the decimal one is decided as the effects decide it (writtenDecimalSign): "1.200" is 1200 in a Dutch deck, 1.2 in an English one. */
  function parseChartNumber(text) {
    const scale = { k: 1e3, K: 1e3, M: 1e6, bn: 1e9 }[(String(text).trim().match(/\d\s*(k|K|M|bn)\s*[$€£¥]?$/) || [])[1]] || 1;   // ("34k", "1.2M", "3bn": thousands, millions, billions)
    let clean = String(text).replace(/\u2212/g, '-').replace(/[^\d.,-]/g, '');   // (the minus sign − is a minus)
    const decimal = writtenDecimalSign(clean);
    clean = clean.replace(decimal === ',' ? /\./g : decimal === '.' ? /,/g : /[.,]/g, '').replace(',', '.');
    return (parseFloat(clean) || 0) * scale;
  }

  /** A number written in an effect's text, the way the live effects read it (first number, never below 0); the reading version reads it the same way. */
  function effectNumber(text) { return Math.max(0, parseWrittenNumber(text).value); }
  /** The vote count written in a poll row (a whole number, never below 0). */
  function pollVotes(text) { return Math.max(0, Math.round(parseWrittenNumber(text).value)); }
  /** The figures of a poll from its vote counts: share of all votes (0 to 1, bar and label alike), whole percent, and which rows win. */
  function pollFigures(counts) {
    const total = counts.reduce((sum, count) => sum + count, 0);
    const best = Math.max(0, ...counts);
    return { total, best, shares: counts.map(count => (total ? count / total : 0)), percents: counts.map(count => (total ? Math.round(count / total * 100) : 0)), winners: counts.map(count => best > 0 && count === best) };
  }

  /* ---- Chart labels (round 22B) ----
     A label is measured against its column (canvas text measuring, in chart units), wrapped onto at most 2 lines, and all
     labels shrink together from 24 down to a floor of 18 when that is not enough; at the floor what still does not fit ends
     with an ellipsis (the table keeps the whole word, a tooltip shows it). Horizontal bars (data-chart="hbar") give labels a column of
     their own and are the answer for many or long categories. */
  const CHART_LABEL = { size: 24, floor: 18, lines: 2, gap: 14, lineHeight: 1.18, margin: 1.05 };
  let chartMeasureContext = null;
  const chartBodyFonts = new WeakMap();
  /** One measuring function (words -> width) for each of `nodes` (SVG text parts inside `svg`): canvas measuring in the font the
      page's style gives them. `svg` is put into `el` only to read the fonts once, so nothing is laid out; a part with no font
      (the slide is not on a screen) measures 0, and the caller estimates. */
  function svgTextMeters(el, svg, nodes) {
    el.appendChild(svg);
    const fonts = nodes.map(node => getComputedStyle(node));
    const settings = fonts.map(style => style.fontSize ? { font: [style.fontStyle, style.fontWeight, style.fontSize, style.fontFamily].join(' '), spacing: style.letterSpacing === 'normal' ? '0px' : style.letterSpacing } : null);
    svg.remove();
    if (!chartMeasureContext) chartMeasureContext = document.createElement('canvas').getContext('2d');
    return settings.map(setting => words => {
      if (!setting) return 0;
      chartMeasureContext.font = setting.font;
      chartMeasureContext.letterSpacing = setting.spacing;
      return chartMeasureContext.measureText(words).width;
    });
  }
  /** The width of a text in chart units at a font size (the figure's body font; 5% wider than measured, as a font that loads later can differ). */
  function chartTextWidth(text, size, figure) {
    if (!chartMeasureContext) chartMeasureContext = document.createElement('canvas').getContext('2d');
    if (figure && chartBodyFonts.get(figure) === undefined) chartBodyFonts.set(figure, getComputedStyle(figure).getPropertyValue('--font-body').trim());   // (read once per figure: reading a style again and again costs time)
    const family = (figure && chartBodyFonts.get(figure)) || 'sans-serif';
    chartMeasureContext.font = size + 'px ' + family;
    return chartMeasureContext.measureText(text).width * CHART_LABEL.margin;
  }
  /** The most of `text` (with an ellipsis) that fits `room` at this size. */
  function chartEllipsis(text, size, room, figure) {
    let cut = text;
    while (cut.length > 1 && chartTextWidth(cut + '…', size, figure) > room) cut = cut.slice(0, -1);
    return cut.trim() + '…';
  }
  /** A label on at most `most` lines of `room`: broken between words, a word too wide for a line hyphenated (the part that fits, before a consonant that starts a syllable),
      and only what is still left after the last line cut with an ellipsis. */
  function chartWrapLabel(figure, text, size, room, most) {
    const fits = words => chartTextWidth(words, size, figure) <= room;
    const pieces = [];
    text.split(/\s+/).filter(Boolean).forEach(word => {
      while (!fits(word) && word.length > 5) {
        let cut = word.length - 3;
        while (cut > 3 && !fits(word.slice(0, cut) + '-')) cut--;
        if (cut <= 3) break;
        const vowel = char => /[aeiouyàâäéèêëîïôöùûüœæ]/i.test(char || '');
        for (let back = cut; back > Math.max(3, cut - 6); back--) {
          if (!vowel(word[back]) && vowel(word[back + 1]) && word.length - back >= 3) { cut = back; break; }   // (before a consonant and its vowel: "dévelop-pement", "Investisse-ments")
        }
        pieces.push(word.slice(0, cut) + '-');
        word = word.slice(cut);
      }
      pieces.push(word);
    });
    const lines = [];
    let line = '';
    pieces.forEach(piece => {
      const glue = line && !line.endsWith('-') ? ' ' : '';
      if (line && !fits(line + glue + piece)) { lines.push(line); line = piece; } else line = line + glue + piece;
    });
    if (line) lines.push(line);
    if (lines.length <= most) return lines;
    const kept = lines.slice(0, most - 1), rest = lines.slice(most - 1).join(' ').replace(/- /g, '');
    return kept.concat([chartEllipsis(rest.replace(/-$/, ''), size, room, figure)]);
  }
  /** Labels that fit on one line broken like the wrapped ones when any label wraps (one wraps: all of two or more words wrap at the same word), else unchanged. */
  function chartWrapEqually(sets, labels) {
    const wrapped = sets.findIndex(set => set.length === 2);
    if (wrapped < 0 || sets.some(set => set.length > 2)) return sets;
    const first = sets[wrapped][0].split(/\s+/).filter(Boolean).length;
    return sets.map((set, index) => {
      const words = labels[index].split(/\s+/).filter(Boolean);
      return set.length === 1 && words.length > 1 ? [words.slice(0, Math.min(first, words.length - 1)).join(' '), words.slice(Math.min(first, words.length - 1)).join(' ')] : set;
    });
  }
  /** How the labels are set within `room` each: { size, lines (one list per label), maxLines, tight (shortened, or at the smallest size) }. */
  function chartLabelLayout(figure, labels, room, maxLines = CHART_LABEL.lines) {
    const fit = (text, size) => {   // the label on 1 to maxLines lines at this size (by words), or null
      if (chartTextWidth(text, size, figure) <= room) return [text];
      const lines = [];
      let line = '';
      text.split(/\s+/).filter(Boolean).forEach(word => {
        const next = line ? line + ' ' + word : word;
        if (!line || chartTextWidth(next, size, figure) <= room) line = next; else { lines.push(line); line = word; }
      });
      lines.push(line);
      return lines.length <= maxLines && lines.every(item => chartTextWidth(item, size, figure) <= room) ? lines : null;
    };
    const lineSets = size => labels.map(label => fit(label, size));
    for (let size = CHART_LABEL.size; size >= CHART_LABEL.floor; size -= 2) {
      const sets = lineSets(size);
      if (sets.every(Boolean)) return { size, lines: chartWrapEqually(sets, labels), maxLines: Math.max(1, ...chartWrapEqually(sets, labels).map(set => set.length)), tight: size <= CHART_LABEL.floor + 2 && size < CHART_LABEL.size };
    }
    const size = CHART_LABEL.floor;   // not even there: each label wrapped between words (one line more), a long word hyphenated, and only then …
    const most = maxLines < 2 ? 1 : maxLines + 1;
    const lines = lineSets(size).map((set, index) => set || (most < 2 ? [chartEllipsis(labels[index], size, room, figure)] : chartWrapLabel(figure, labels[index], size, room, most)));
    return { size, lines, maxLines: Math.max(1, ...lines.map(set => set.length)), tight: true };
  }
  /** The labels of a column chart, laid out for its width (the editor asks whether they are tight). */
  function chartColumnLabels(figure, rows) {
    const columnWidth = CHART_SIZE.width / Math.max(1, rows.length);
    return chartLabelLayout(figure, rows.map(row => row.label), Math.max(40, columnWidth - CHART_LABEL.gap));
  }
  /** Text as SVG: one <tspan> a line, the first at y, the next ones a line height lower; the whole label as a tooltip when it was cut. */
  function chartLabelSvg(className, x, y, size, lines, full) {
    const lineHeight = Math.round(size * CHART_LABEL.lineHeight);
    const cut = lines.some(line => line.endsWith('…')) && lines.join(' ') !== full;
    return '<text class="' + className + '"' + (size !== CHART_LABEL.size ? ' style="font-size:' + size + 'px"' : '') + ' x="' + x + '" y="' + y + '">' + (cut ? '<title>' + escapeHtml(full) + '</title>' : '') +
      lines.map((line, index) => '<tspan x="' + x + '"' + (index ? ' dy="' + lineHeight + '"' : '') + '>' + escapeHtml(line) + '</tspan>').join('') + '</text>';
  }
  /** Puts a new drawing into the figure in place of the old one. */
  function chartShow(figure, svg) {
    const old = figure.querySelector('.chart-drawing');
    if (old) old.remove();
    figure.insertAdjacentHTML('beforeend', svg);
  }
  /** A row's value as written, with the figure's unit ("42%" with data-unit="%" stays "42%"). */
  function chartShown(row, unit) { const text = chartNiceText(row.valueText); return unit && text.endsWith(unit) ? text : text + (unit === '%' ? percentText('') : unit); }   // (data-unit="%": "25 %" in French)
  /** A value label in the word of its axis: a number counted in k, k€ or M (in its cell or by data-unit) under an axis that steps up to a bigger word (`top`, the axis' highest number) is written in that word, two decimals at most ("1,2 mln." under "1 mln.", never "1.200k"); else chartShown. */
  function chartAxisWord(row, unit, top) {
    const post = chartUnits(row.valueText).post, scaled = chartUnitScale(post) || /^\s?(k|K|M|bn)$/.test(post) || (!post.trim() && (chartUnitScale(unit) || /^\s?(k|K|M|bn)$/.test(unit || '')));
    if (!scaled || !(top > 0)) return chartShown(row, unit);
    const words = text => chartUnits(text).post.trim(), axis = chartAmount(top, row.valueText, unit, { compact: true }), plain = chartAmount(top, row.valueText, unit, {});
    return words(axis) === words(plain) ? chartShown(row, unit) : chartAmount(row.value, row.valueText, unit, { compact: true, top });
  }
  /** Axis numbers with a bare "0" when the number above it is written in a bigger word ("0" under "1M€", never "0k€"); `list` the values of `texts`. */
  function chartZeroTicks(texts, list) {
    const zero = list.indexOf(0), next = texts[zero + 1], word = text => chartUnits(text).post.trim();
    return zero < 0 || next === undefined || word(texts[zero]) === word(next) ? texts : texts.map((text, i) => (i === zero ? '0' : text));
  }
  let chartGroupFrom = 5;   // (the digits from which a number gets thousands marks: 5, or 4 in a chart that has a number of five digits, so "9.710" and "10.205" match)
  /** Sets the thousands marks of the chart being drawn from its numbers (`values`: { value, text }): from four digits when any number has five or more (a unit such as k€ counts the number as written), else from five. */
  function chartGroupFor(values) { chartGroupFrom = 5; chartGroupAdd(values); }
  /** Also counts more numbers of the chart (its axis top, the totals of stacked bars): `values` as { value, text }; from five digits in any of them the marks start at four. */
  function chartGroupAdd(values) {
    if (values.some(item => chartTypedGroup(item.text))) chartGroupFrom = 4;
    if (values.some(item => { const counted = chartUnitScale(chartUnits(item.text).post), size = Math.abs(item.value) / (counted ? counted.divide : 1); return Number.isFinite(size) && Math.floor(size).toString().length >= 5; })) chartGroupFrom = 4;
  }
  /** Whether a written number uses a thousands mark ("1.200" in a Dutch deck, "12,500" in an English one): then the chart's numbers all get them from four digits. */
  function chartTypedGroup(text) {
    const body = (/\d[\d.,\s\u00a0\u202f]*\d/.exec(String(text || '')) || [''])[0];
    if (/\d[\s\u00a0\u202f]\d{3}(?!\d)/.test(body)) return true;   // (a space as thousands mark, as French writes "1 150,5")
    const digits = body.replace(/[\s\u00a0\u202f][\s\S]*$/, '');
    return /[.,]\d{3}/.test(digits) && /[.,]/.test(digits.replace(writtenDecimalSign(digits) || '\u0000', ''));
  }
  /** A value's text with one look in every chart: the deck's decimal mark, thousands marks from five digits ("52310" is "52,310"), and no run of zero decimals ("52310.00"); a lone mark before three digits is decimals or thousands as writtenDecimalSign says ("1.200" in a Dutch deck stays "1.200"), and text it does not understand stays as typed. */
  function chartNiceText(text) {
    const match = /^([€$£¥]?\s?)(-?)(\d+)(?:([.,])(\d+))?(\s?(?:%|k|K|M|bn|mn)?)(\s?[€$£¥]?)$/.exec(String(text).trim());
    if (!match) return text;
    const [, before, minus, whole, mark, fraction = '', suffix, after] = match;
    const decimal = documentDecimalMark(), group = chartGroupMark(), thousands = !!mark && !writtenDecimalSign(whole + mark + fraction);
    const digits = thousands ? whole + fraction : whole, kept = thousands || /^0{2,}$/.test(fraction) ? '' : fraction;
    return (minus ? '\u2212' : '') + before + (digits.length >= (thousands ? 4 : chartGroupFrom) ? digits.replace(/\B(?=(\d{3})+$)/g, group) : digits) + (kept ? decimal + kept : '') + suffix + after;
  }
  /** The deck's thousands mark: the language's own when it is not the decimal mark (a narrow no-break space in French), else a point beside a decimal comma and a comma beside a point. */
  function chartGroupMark() {
    const decimal = documentDecimalMark(), lang = numberLanguage();
    if (chartGroupMark.key !== lang + decimal) {
      let mark = '';
      try { mark = (/\d(\D+)\d{3}$/.exec(new Intl.NumberFormat(lang).format(1234567)) || [])[1] || ''; } catch (error) { /* an unknown language: by the decimal mark */ }
      chartGroupMark.key = lang + decimal;
      chartGroupMark.mark = /^\s$/.test(mark) ? '\u202f' : mark.length === 1 && mark !== decimal && /[.,']/.test(mark) ? mark : decimal === ',' ? '.' : ',';
    }
    return chartGroupMark.mark;
  }
  /** A number as the deck writes it: at most two decimals, the deck's decimal mark, and thousands marks from five digits ("1245300" is "1,245,300", or "1.245.300" in a decimal-comma deck). */
  function chartNumberText(value, groupFrom = chartGroupFrom) {
    const [whole, fraction = ''] = formatChartNumber(Math.abs(value)).split('.'), decimal = documentDecimalMark(), group = chartGroupMark();
    return (whole.length >= groupFrom ? whole.replace(/\B(?=(\d{3})+$)/g, group) : whole) + (fraction ? decimal + fraction : '');
  }
  /** A text made with a decimal point ("1.5k") written with the deck's decimal mark. */
  function chartLocal(text) { return String(text).replace('.', documentDecimalMark()); }
  /** The words for thousands, millions and billions after a shortened number in the language of the slides: k M B in English, "1,5 mln." and "1,5 mld." in Dutch, "1,5 M" and "1,5 Md" in French; another language as Intl writes it (else k M B). */
  function chartCompactWords(lang = numberLanguage()) {
    const known = { en: ['k', 'M', 'B'], nl: ['k', '\u00a0mln.', '\u00a0mld.'], fr: ['\u00a0k', '\u00a0M', '\u00a0Md'] }[lang];
    if (known) return known;
    if (!chartCompactWords.cache) chartCompactWords.cache = {};
    if (!chartCompactWords.cache[lang]) {
      chartCompactWords.cache[lang] = [1500, 1.5e6, 1.5e9].map((value, k) => {
        try { const word = new Intl.NumberFormat(lang, { notation: 'compact', maximumFractionDigits: 1 }).formatToParts(value).filter(part => part.type === 'compact' || part.type === 'literal').map(part => part.value).join(''); return /\S/.test(word) ? word.replace(/\s/g, '\u00a0') : ['k', 'M', 'B'][k]; } catch (error) { return ['k', 'M', 'B'][k]; }
      });
    }
    return chartCompactWords.cache[lang];
  }
  /** A long number shortened as the slides' language writes it, with the deck's decimal mark (12345 is "12.3k" in English, "12,3k" in Dutch, 2500000 "2,5 mln."); `step` and `div` as chartCompact;
      `after` (a unit such as "€") follows it, after a no-break space when the word ends in a point ("5 mln. €", never "5 mln.€"). */
  function chartCompactLocal(value, step, after = '', div = 0) {
    const words = chartCompactWords(), text = chartLocal(chartCompact(value, step, div)).replace(/(k|M|bn)$/, found => words[{ k: 0, M: 1, bn: 2 }[found]]);
    return text + (after && /\.$/.test(text) && !/^\s/.test(after) ? '\u00a0' : '') + after;
  }
  /** The fixed word size (1e3, 1e6, 1e9) for a number `real` (an axis top) in chartCompact. */
  function chartCompactDiv(real) { const size = Math.abs(real); return size >= 1e9 ? 1e9 : size >= 1e6 ? 1e6 : 1e3; }
  /** The unit a number is already counted in: "k€", "M€", "mln" give { divide }, the size a written value was multiplied by when it was read (1000 for k€, 1 for mln); a plain "k", "M", "bn" or any other unit gives null. */
  function chartUnitScale(post) {
    const money = /^\s?(k|K|M|bn)\s*[$\u20ac\u00a3\u00a5]$/.exec(post);
    if (money) return { divide: { k: 1e3, K: 1e3, M: 1e6, bn: 1e9 }[money[1]] };
    return /^\s?(mln|mn|mld|mrd|Mio|Mrd|mio|bln|tsd)\.?$/.test(post) ? { divide: 1 } : null;
  }
  /** The text of a bar's hover tooltip ("Q4: 92%"). */
  function chartTip(row, unit, extra) { return ' data-tip="' + escapeHtml(row.label + ': ' + chartShown(row, unit) + (extra || '')) + '"'; }
  /** Round marks for a value axis from `min` (0 or less) to `max`: { low, high, list }, steps of 1, 2, 2.5 or 5 times a power of ten (about four of them); the axis always holds 0. */
  function chartTicks(min, max) {
    const top = Math.max(max, 0) > min ? Math.max(max, 0) : min + 1, step = chartNiceMax((top - min) / 4);
    const tiny = min < 0 && -min < step * .3 && top > step, low = tiny ? 0 : Math.floor(min / step + 1e-9), high = Math.ceil(top / step - 1e-9), list = [];
    for (let k = low; k <= high; k++) list.push(k * step);
    return { low: tiny ? -step * .3 : low * step, high: high * step, list };
  }
  /** Where the value axis of a chart starts: 0, as bars need; a line or an area of positive numbers in a narrow range (the lowest above half the highest) starts at a rounded value near the lowest instead, so the changes show. */
  function chartAxisStart(values, line) {
    const low = Math.min(...values), high = Math.max(...values);
    return line && low > 0 && high > low && low > high / 2 ? low : Math.min(0, low);
  }
  /** The gridlines of a value axis, dashed and fading in one after another (the zero line is the axis); `place(value)` gives a line's x1 x2 y1 y2. */
  function chartGridSvg(ticks, place) {
    return ticks.list.map((value, i) => '<line class="' + (value === 0 ? 'chart-axis' : 'chart-grid') + '" style="--i:' + i + '" ' + place(value) + '/>').join('');
  }
  /** Horizontal bars (data-chart="hbar"): a label column, bars from the zero line (negative ones go left), values at the bar ends. */
  function drawHorizontalBars(figure, rows, unit) {
    const { width } = CHART_SIZE;
    const shown = rows.map(row => chartShown(row, unit));
    const valueSize = 30;
    const valueRoom = Math.min(280, Math.max(60, ...shown.map(text => chartTextWidth(text, valueSize, figure))) + 22);
    const widest = Math.max(0, ...rows.map(row => chartTextWidth(row.label, CHART_LABEL.size, figure)));
    const labelColumn = Math.round(Math.min(width * .36, Math.max(150, widest + 30)));
    const labels = chartLabelLayout(figure, rows.map(row => row.label), labelColumn - 22, rows.length > 8 ? 1 : CHART_LABEL.lines);
    const goal = chartOneTarget(figure, unit), reach = goal ? [goal.value] : [];
    const ticks = chartTicks(Math.min(0, ...rows.map(row => row.value), ...reach), Math.max(...rows.map(row => row.value), ...reach));
    const { low, high } = ticks;
    const left = labelColumn + (low < 0 ? valueRoom : 0), right = width - valueRoom;
    const scale = (right - left) / (high - low), zero = left - low * scale;
    const lineHeight = Math.round(labels.size * CHART_LABEL.lineHeight);
    const rowHeight = Math.max(labels.maxLines * lineHeight + 12, Math.min(64, 440 / Math.max(1, rows.length)));
    const top = 6, height = Math.round(top * 2 + rows.length * rowHeight + (goal ? 36 : 0)), barHeight = Math.min(38, rowHeight - 14);
    let svg = '<svg class="chart-drawing" viewBox="0 0 ' + width + ' ' + height + '" aria-hidden="true">';
    svg += chartGridSvg(ticks, value => { const x = (zero + value * scale).toFixed(1); return 'x1="' + x + '" x2="' + x + '" y1="' + top + '" y2="' + (height - top) + '"'; });
    const anchors = [], avoid = [];
    if (goal) { const x = (zero + goal.value * scale).toFixed(1), at = chartTargetSvg({ targetText: goal.text }, 'x1="' + x + '" x2="' + x + '" y1="' + top + '" y2="' + (height - 36) + '"', 'x="' + Math.min(+x, width - 120).toFixed(1) + '" y="' + (height - 8) + '" style="text-anchor:' + (+x > width - 120 ? 'end' : 'middle') + '"'); svg += at.line + at.label; }
    rows.forEach((row, i) => {
      const middle = top + rowHeight * (i + .5), negative = row.value < 0, highlight = row.highlight ? ' is-highlight' : '';
      const barWidth = Math.abs(row.value) * scale, barX = negative ? zero - barWidth : zero;
      const lines = labels.lines[i];
      svg += chartLabelSvg('chart-label is-row', labelColumn - 14, (middle - lines.length * lineHeight / 2 + labels.size * .88).toFixed(1), labels.size, lines, row.label);
      svg += '<rect class="chart-hbar' + highlight + (negative ? ' is-negative' : '') + '" style="--i:' + i + '"' + chartTip(row, unit) + ' x="' + barX.toFixed(1) + '" y="' + (middle - barHeight / 2).toFixed(1) + '" width="' + barWidth.toFixed(1) + '" height="' + barHeight + '" rx="6"/>';
      svg += '<text class="chart-value ' + (negative ? 'is-end' : 'is-start') + highlight + '" style="--i:' + i + '" x="' + (negative ? barX - 12 : barX + barWidth + 12).toFixed(1) + '" y="' + (middle + 10).toFixed(1) + '">' + escapeHtml(shown[i]) + '</text>';
      avoid.push({ x: barX, y: middle - barHeight / 2, w: barWidth, h: barHeight });
      anchors.push({ i, s: 0, x: barX + (negative ? 0 : barWidth), y: middle, box: chartLabelBox(figure, shown[i], valueSize, barX + barWidth + 12, middle, 'right') });
    });
    chartShow(figure, svg + '</svg>');
    chartNotesDraw(figure, rows, anchors, -1, avoid);
  }

  /** A ring of parts (data-chart="pie"), each a share of the whole, its label and value beside it. */
  function drawRing(figure, rows, unit) {
    const svgHeight = CHART_SIZE.height;
    const total = rows.reduce((sum, row) => sum + Math.max(0, row.value), 0) || 1;
    const centre = { x: svgHeight / 2, y: svgHeight / 2 }, outer = svgHeight / 2 - 14, inner = outer * .56;
    const colours = ['var(--seg-2, var(--color-teal))', 'var(--seg-3, var(--color-violet))', 'var(--seg-4, var(--color-rose))', 'var(--seg-5, var(--color-text-muted))', 'var(--seg-6, var(--color-line))'];   // (on a colour slide the --seg tokens are shades of its ink: the theme colours are all one colour there)
    const at = (radius, angle) => (centre.x + radius * Math.sin(angle)).toFixed(1) + ' ' + (centre.y - radius * Math.cos(angle)).toFixed(1);
    let svg = '<svg class="chart-drawing" viewBox="0 0 ' + CHART_SIZE.width + ' ' + svgHeight + '" aria-hidden="true">';
    let angle = 0;
    rows.forEach((row, i) => {
      const negative = row.value < 0;   // (a negative number is no part of a whole: not drawn, said in the legend)
      const share = Math.max(0, row.value) / total, end = angle + Math.min(share, .9999) * Math.PI * 2, large = share > .5 ? 1 : 0;
      const last = i > 0 && i === rows.length - 1 && i % colours.length === 0;   // (the last slice touches the first: never the same colour)
      const fill = row.highlight ? 'var(--color-accent)' : colours[last ? 2 : i % colours.length];
      const shown = chartShown(row, unit), percent = percentText(Math.round(share * 100));
      if (share > 0) svg += '<path class="chart-slice' + (row.highlight ? ' is-highlight' : '') + '" style="--i:' + i + '; fill:' + fill + '"' + chartTip(row, unit, ' (' + percent + ')') + ' d="M ' + at(outer, angle) + ' A ' + outer + ' ' + outer + ' 0 ' + large + ' 1 ' + at(outer, end) + ' L ' + at(inner, end) + ' A ' + inner + ' ' + inner + ' 0 ' + large + ' 0 ' + at(inner, angle) + ' Z"/>';
      const y = 40 + i * Math.min(64, (svgHeight - 60) / Math.max(1, rows.length));
      svg += '<rect class="chart-key" x="' + (svgHeight + 40) + '" y="' + (y - 22) + '" width="26" height="26" rx="6" style="fill:' + (negative ? 'none; stroke:var(--color-rose); stroke-width:2' : fill) + '"/>' +
        '<text class="chart-label chart-legend' + (negative ? ' is-negative' : '') + '" x="' + (svgHeight + 82) + '" y="' + y + '">' + escapeHtml(row.label) + ' · ' + escapeHtml(shown) + (negative ? ' (' + escapeHtml(ui('chart.negativeNotShown')) + ')' : shown.trim().endsWith('%') ? '' : ' (' + percent + ')') + '</text>';
      angle = end;
    });
    chartShow(figure, svg + '</svg>');
  }

  /** Bars or a line from the table: dashed gridlines with their numbers at the left edge (left out when a number would meet the first bar), a zero line where 0 is, values above the marks. */
  /** The chart's unit (data-unit), left out when the values carry their own sign ("34 €", "$34", "60%"). */
  function chartUnitOf(figure, rows) { return rows.some(row => row.values.some(value => /[%$€£¥]/.test(value.valueText))) ? '' : figure.getAttribute('data-unit') || ''; }
  /** The target of a one-series chart (data-target, data-target-label) as { value, text }, or null. */
  function chartOneTarget(figure, unit) {
    const value = parseFloat(figure.getAttribute('data-target')), label = (figure.getAttribute('data-target-label') || '').trim();
    if (!Number.isFinite(value) || figure.getAttribute('data-chart') === 'pie') return null;
    return { value, text: chartTargetText(label, value, ((chartRowsOf(figure)[0] || {}).valueText) || '', unit) };
  }
  function drawChart(figure) {
    const rows = chartRowsOf(figure);
    const unit = chartUnitOf(figure, rows);
    const series = chartSeriesOf(figure, rows);
    if (series.length > 1 && figure.getAttribute('data-chart') !== 'pie') { drawMultiChart(figure, rows, series, unit, figure.getAttribute('data-chart') || 'bar'); return; }   // (several series: js 07 charts 2)
    const kind = { stacked: 'bar', hstacked: 'hbar', area: 'line' }[figure.getAttribute('data-chart')] || figure.getAttribute('data-chart');   // (one series: stacked is a bar chart, an area a line)
    if (kind === 'hbar') { drawHorizontalBars(figure, rows, unit); return; }   // (horizontal bars and the ring: their own layouts)
    if (kind === 'pie') { drawRing(figure, rows, unit); return; }
    const isLine = kind === 'line';
    const { width, height: baseHeight, labelSpace, valueSpace } = CHART_SIZE;
    const plotHeight = baseHeight - labelSpace - valueSpace;
    const goal = chartOneTarget(figure, unit), reach = goal ? [goal.value] : [];
    const ticks = chartTicks(chartAxisStart(rows.map(row => row.value).concat(reach), isLine), Math.max(...rows.map(row => row.value), ...reach));   // (a signed domain, the zero line where 0 is; a narrow line starts near its lowest)
    const { low, high } = ticks;
    chartGroupAdd([{ value: high, text: rows[0].valueText }]);
    const step = ticks.list.length > 1 ? ticks.list[1] - ticks.list[0] : 0;
    const valueTexts = rows.map(row => chartAxisWord(row, unit, high));   // (a value counted in k under an axis in millions says millions too)
    const tickTexts = chartZeroTicks(ticks.list.map(value => chartAmount(value, rows[0].valueText, unit, { post: 2, compact: true, step })), ticks.list);   // (the cells' own sign stays: "€ 1.2k", "40%"; k€ and mln are not shortened again, k€ steps up to M€)
    const tickWidth = Math.max(...tickTexts.map(text => chartTextWidth(text, 20, figure))), firstColumn = width / Math.max(1, rows.length);
    const fits = tickWidth <= firstColumn / 2 - (isLine ? 16 : Math.min(140, firstColumn * .6) / 2) - 8;
    const plotLeft = fits ? 0 : Math.ceil(tickWidth) + 12;   // (numbers that would not fit before the first column get a margin of their own: the plot starts right of it)
    const columnWidth = (width - plotLeft) / Math.max(1, rows.length), barWidth = Math.min(140, columnWidth * .6), xOf = i => plotLeft + columnWidth * (i + .5);
    const labelSet = chartLabelLayout(figure, rows.map(row => row.label), Math.max(40, columnWidth - CHART_LABEL.gap));   // (the labels' lines and size; more lines make the picture taller)
    const height = baseHeight + (labelSet.maxLines - 1) * Math.round(labelSet.size * CHART_LABEL.lineHeight);
    const yOf = value => valueSpace + (high - value) / (high - low) * plotHeight;
    const zeroY = yOf(Math.max(0, low));   // (an axis that starts above 0: the area's base is its bottom)
    let svg = '<svg class="chart-drawing" viewBox="0 0 ' + width + ' ' + height + '" aria-hidden="true">';
    svg += chartGridSvg(ticks, value => 'x1="0" x2="' + width + '" y1="' + yOf(value) + '" y2="' + yOf(value) + '"');
    svg += ticks.list.map((value, i) => '<text class="chart-tick" style="--i:' + i + '" x="2" y="' + (yOf(value) - 8) + '">' + escapeHtml(tickTexts[i]) + '</text>').join('');
    if (isLine) {
      const points = rows.map((row, i) => xOf(i) + ',' + yOf(row.value));
      svg += '<path class="chart-area" d="M ' + xOf(0) + ',' + zeroY + ' L ' + points.join(' L ') + ' L ' + xOf(rows.length - 1) + ',' + zeroY + ' Z"/>';
      svg += '<polyline class="chart-line" pathLength="1" points="' + points.join(' ') + '"/>';
    }
    if (goal) { const ty = yOf(goal.value), at = chartTargetSvg({ targetText: goal.text }, 'x1="0" x2="' + width + '" y1="' + ty.toFixed(1) + '" y2="' + ty.toFixed(1) + '"', 'x="6" y="' + (ty - 12).toFixed(1) + '" style="text-anchor:start"'); svg += at.line + at.label; }
    const valueSize = Math.max(20, Math.min(30, Math.floor(30 * (columnWidth - 8) / Math.max(1, ...valueTexts.map(text => chartTextWidth(text, 30, figure))))));   // (the values shrink to their column too)
    const anchors = [], avoid = [];
    rows.forEach((row, i) => {
      const centerX = xOf(i);
      const top = yOf(row.value);
      const highlight = row.highlight ? ' is-highlight' : '';
      if (isLine) {
        svg += '<circle class="chart-dot' + highlight + '" style="--i:' + i + '"' + chartTip(row, unit) + ' cx="' + centerX + '" cy="' + top + '" r="9"/>';
      } else {
        svg += '<rect class="chart-bar' + highlight + (row.value < 0 ? ' is-negative' : '') + '" style="--i:' + i + '"' + chartTip(row, unit) + ' x="' + (centerX - barWidth / 2) + '" y="' + Math.min(top, zeroY) + '" width="' + barWidth + '" height="' + Math.abs(zeroY - top) + '" rx="6"/>';
      }
      svg += '<text class="chart-value' + highlight + '" style="--i:' + i + (valueSize < 30 ? '; font-size:' + valueSize + 'px' : '') + '" x="' + centerX + '" y="' + ((row.value < 0 && !isLine ? zeroY : top) - 12) + '">' + escapeHtml(valueTexts[i]) + '</text>';
      svg += chartLabelSvg('chart-label', centerX, baseHeight - 12, labelSet.size, labelSet.lines[i], row.label);
      if (!isLine) avoid.push({ x: centerX - barWidth / 2, y: Math.min(top, zeroY), w: barWidth, h: Math.abs(zeroY - top) });
      anchors.push({ i, s: 0, x: centerX, y: top, box: chartLabelBox(figure, valueTexts[i], valueSize, centerX, top - 12, 'above') });
    });
    chartShow(figure, svg + '</svg>');
    chartNotesDraw(figure, rows, anchors, -1, avoid);
  }

  /* ---- Hover tooltip: an element with data-tip (a bar, a dot, a part of a ring) names itself beside the mouse while presenting ---- */
  const hoverTip = {
    node: null,
    /** Shows `text` beside the pointer (no text: hides the tip). */
    show(text, x, y) {
      if (!this.node && text) {
        this.node = document.createElement('div');
        this.node.className = 'chart-tip';
        this.node.setAttribute('aria-hidden', 'true');
        document.body.appendChild(this.node);
      }
      if (!this.node) return;
      this.node.classList.toggle('is-shown', !!text);
      if (!text) return;
      this.node.textContent = text;
      const box = this.node.getBoundingClientRect();
      this.node.style.left = Math.max(8, Math.min(x + 16, innerWidth - box.width - 8)) + 'px';
      this.node.style.top = Math.max(8, y - box.height - 14) + 'px';
    },
  };
  document.addEventListener('pointermove', event => {
    const target = event.pointerType === 'touch' ? null : event.target.closest('.deck:not(.is-editing) [data-tip]');
    hoverTip.show(target ? target.getAttribute('data-tip') : '', event.clientX, event.clientY);
  });
  ['keydown', 'pointerdown'].forEach(type => document.addEventListener(type, () => hoverTip.show('')));   // (a key or a click may change the slide: the tip comes back with the next move)
