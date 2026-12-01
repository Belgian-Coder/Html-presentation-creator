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

  function chartRowsOf(figure) {
    return Array.from(figure.querySelectorAll('table tr')).map(row => {
      const cells = row.querySelectorAll('th, td');
      const valueText = cells[1] ? cells[1].textContent.trim() : '0';
      return { label: cells[0] ? cells[0].textContent.trim() : '', valueText, value: chartNumber(valueText), highlight: row.classList.contains('is-highlight') };
    }).filter(row => row.label || row.valueText);
  }

  /** The number in a table cell: "1,234.5", "1.234,5", "1,200" and "42%" all work (other characters are ignored).
      A comma is the decimal sign only when it comes after the last point and is not followed by exactly 3 digits. */
  function chartNumber(text) {
    let clean = String(text).replace(/\u2212/g, '-').replace(/[^\d.,-]/g, '');   // (the minus sign − is a minus)
    const commaIsDecimal = clean.lastIndexOf(',') > clean.lastIndexOf('.') && !/,\d{3}$/.test(clean);
    clean = commaIsDecimal ? clean.replace(/\./g, '').replace(',', '.') : clean.replace(/,/g, '');
    return parseFloat(clean) || 0;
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
  /** The width of a text in chart units at a font size (the figure's body font; 5% wider than measured, as a font that loads later can differ). */
  function chartTextWidth(text, size, figure) {
    if (!chartMeasureContext) chartMeasureContext = document.createElement('canvas').getContext('2d');
    const family = (figure && getComputedStyle(figure).getPropertyValue('--font-body').trim()) || 'sans-serif';
    chartMeasureContext.font = size + 'px ' + family;
    return chartMeasureContext.measureText(text).width * CHART_LABEL.margin;
  }
  /** The most of `text` (with an ellipsis) that fits `room` at this size. */
  function chartEllipsis(text, size, room, figure) {
    let cut = text;
    while (cut.length > 1 && chartTextWidth(cut + '…', size, figure) > room) cut = cut.slice(0, -1);
    return cut.trim() + '…';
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
      if (sets.every(Boolean)) return { size, lines: sets, maxLines: Math.max(1, ...sets.map(set => set.length)), tight: size <= CHART_LABEL.floor + 2 && size < CHART_LABEL.size };
    }
    const size = CHART_LABEL.floor;   // not even there: each label as far as it goes, then …
    const lines = lineSets(size).map((set, index) => {
      if (set) return set;
      const words = labels[index].split(/\s+/).filter(Boolean);
      let first = '';
      while (words.length && chartTextWidth(first ? first + ' ' + words[0] : words[0], size, figure) <= room) first = first ? first + ' ' + words.shift() : words.shift();
      if (maxLines < 2 || !first && !words.length) return [chartEllipsis(first ? first + ' ' + words.join(' ') : words.join(' '), size, room, figure)];
      return first ? [first, chartEllipsis(words.join(' '), size, room, figure)] : [chartEllipsis(words.join(' '), size, room, figure)];
    });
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
  /** Horizontal bars (data-chart="hbar"): a label column, bars from the zero line (negative ones go left), values at the bar ends. */
  function drawHorizontalBars(figure, rows, unit) {
    const { width } = CHART_SIZE;
    const shown = rows.map(row => unit && row.valueText.endsWith(unit) ? row.valueText : row.valueText + unit);
    const valueSize = 30;
    const valueRoom = Math.min(280, Math.max(60, ...shown.map(text => chartTextWidth(text, valueSize, figure))) + 22);
    const widest = Math.max(0, ...rows.map(row => chartTextWidth(row.label, CHART_LABEL.size, figure)));
    const labelColumn = Math.round(Math.min(width * .36, Math.max(150, widest + 30)));
    const labels = chartLabelLayout(figure, rows.map(row => row.label), labelColumn - 22, rows.length > 8 ? 1 : CHART_LABEL.lines);
    const values = rows.map(row => row.value);
    const low = Math.min(0, ...values), high = Math.max(1, ...values);
    const left = labelColumn + (low < 0 ? valueRoom : 0), right = width - valueRoom;
    const scale = (right - left) / (high - low), zero = left - low * scale;
    const lineHeight = Math.round(labels.size * CHART_LABEL.lineHeight);
    const rowHeight = Math.max(labels.maxLines * lineHeight + 12, Math.min(64, 440 / Math.max(1, rows.length)));
    const top = 6, height = Math.round(top * 2 + rows.length * rowHeight), barHeight = Math.min(38, rowHeight - 14);
    let svg = '<svg class="chart-drawing" viewBox="0 0 ' + width + ' ' + height + '" aria-hidden="true">';
    svg += '<line class="chart-axis" x1="' + zero.toFixed(1) + '" x2="' + zero.toFixed(1) + '" y1="' + top + '" y2="' + (height - top) + '"/>';
    rows.forEach((row, i) => {
      const middle = top + rowHeight * (i + .5), negative = row.value < 0, highlight = row.highlight ? ' is-highlight' : '';
      const barWidth = Math.abs(row.value) * scale, barX = negative ? zero - barWidth : zero;
      const lines = labels.lines[i];
      svg += chartLabelSvg('chart-label is-row', labelColumn - 14, (middle - lines.length * lineHeight / 2 + labels.size * .88).toFixed(1), labels.size, lines, row.label);
      svg += '<rect class="chart-hbar' + highlight + (negative ? ' is-negative' : '') + '" style="--i:' + i + '" x="' + barX.toFixed(1) + '" y="' + (middle - barHeight / 2).toFixed(1) + '" width="' + barWidth.toFixed(1) + '" height="' + barHeight + '" rx="6"/>';
      svg += '<text class="chart-value ' + (negative ? 'is-end' : 'is-start') + highlight + '" style="--i:' + i + '" x="' + (negative ? barX - 12 : barX + barWidth + 12).toFixed(1) + '" y="' + (middle + 10).toFixed(1) + '">' + escapeHtml(shown[i]) + '</text>';
    });
    svg += '</svg>';
    const old = figure.querySelector('.chart-drawing');
    if (old) old.remove();
    figure.insertAdjacentHTML('beforeend', svg);
  }

  function drawChart(figure) {
    const rows = chartRowsOf(figure);
    const unit = figure.getAttribute('data-unit') || '';
    if (figure.getAttribute('data-chart') === 'hbar') { drawHorizontalBars(figure, rows, unit); return; }   // (horizontal bars: their own layout)
    const isLine = figure.getAttribute('data-chart') === 'line';
    const { width, height: baseHeight, labelSpace, valueSpace } = CHART_SIZE;
    const labelSet = figure.getAttribute('data-chart') === 'pie' ? null : chartColumnLabels(figure, rows);   // (the labels' lines and size; more lines make the picture taller)
    const height = baseHeight + (labelSet ? (labelSet.maxLines - 1) * Math.round(labelSet.size * CHART_LABEL.lineHeight) : 0);
    const plotHeight = baseHeight - labelSpace - valueSpace;
    // bars and lines: a signed domain, the zero line drawn where 0 is (the bottom when nothing is negative)
    const values = rows.map(row => row.value);
    const low = Math.min(0, ...values), high = low < 0 ? Math.max(0, ...values) : Math.max(1, ...values);
    const columnWidth = width / Math.max(1, rows.length);
    const yOf = value => valueSpace + (high - value) / (high - low) * plotHeight;
    const zeroY = yOf(0);
    let svg = '<svg class="chart-drawing" viewBox="0 0 ' + width + ' ' + height + '" aria-hidden="true">';
    if (figure.getAttribute('data-chart') === 'pie') {   // a ring of parts, each a share of the whole, its label and value beside it
      const total = rows.reduce((sum, row) => sum + Math.max(0, row.value), 0) || 1;
      const centre = { x: height / 2, y: height / 2 }, outer = height / 2 - 14, inner = outer * .56;
      const colours = ['var(--color-teal)', 'var(--color-violet)', 'var(--color-rose)', 'var(--color-text-muted)', 'var(--color-line)'];
      const at = (radius, angle) => (centre.x + radius * Math.sin(angle)).toFixed(1) + ' ' + (centre.y - radius * Math.cos(angle)).toFixed(1);
      let angle = 0;
      rows.forEach((row, i) => {
        const negative = row.value < 0;   // (a negative number is no part of a whole: not drawn, said in the legend)
        const share = Math.max(0, row.value) / total, end = angle + Math.min(share, .9999) * Math.PI * 2, large = share > .5 ? 1 : 0;
        const fill = row.highlight ? 'var(--color-accent)' : colours[i % colours.length];
        if (share > 0) svg += '<path class="chart-slice' + (row.highlight ? ' is-highlight' : '') + '" style="--i:' + i + '; fill:' + fill + '" d="M ' + at(outer, angle) + ' A ' + outer + ' ' + outer + ' 0 ' + large + ' 1 ' + at(outer, end) + ' L ' + at(inner, end) + ' A ' + inner + ' ' + inner + ' 0 ' + large + ' 0 ' + at(inner, angle) + ' Z"/>';
        const y = 40 + i * Math.min(64, (height - 60) / Math.max(1, rows.length));
        const shown = unit && row.valueText.endsWith(unit) ? row.valueText : row.valueText + unit;
        svg += '<rect class="chart-key" x="' + (height + 40) + '" y="' + (y - 22) + '" width="26" height="26" rx="6" style="fill:' + (negative ? 'none; stroke:var(--color-rose); stroke-width:2' : fill) + '"/>' +
          '<text class="chart-label chart-legend' + (negative ? ' is-negative' : '') + '" x="' + (height + 82) + '" y="' + y + '">' + escapeHtml(row.label) + ' · ' + escapeHtml(shown) + (negative ? ' (' + escapeHtml(ui('chart.negativeNotShown')) + ')' : ' (' + Math.round(share * 100) + ' %)') + '</text>';
        angle = end;
      });
      svg += '</svg>';
      const previous = figure.querySelector('.chart-drawing');
      if (previous) previous.remove();
      figure.insertAdjacentHTML('beforeend', svg);
      return;
    }
    svg += '<line class="chart-axis" x1="0" x2="' + width + '" y1="' + zeroY + '" y2="' + zeroY + '"/>';
    if (low < 0) svg += '<text class="chart-label chart-zero" x="4" y="' + (zeroY - 8) + '">0</text>';
    if (isLine) {
      const points = rows.map((row, i) => (columnWidth * (i + .5)) + ',' + yOf(row.value)).join(' ');
      svg += '<polyline class="chart-line" pathLength="1" points="' + points + '"/>';
    }
    const valueSize = Math.max(20, Math.min(30, Math.floor(30 * (columnWidth - 8) / Math.max(1, ...rows.map(row => chartTextWidth(unit && row.valueText.endsWith(unit) ? row.valueText : row.valueText + unit, 30, figure))))));   // (the values shrink to their column too)
    rows.forEach((row, i) => {
      const centerX = columnWidth * (i + .5);
      const top = yOf(row.value);
      const highlight = row.highlight ? ' is-highlight' : '';
      if (isLine) {
        svg += '<circle class="chart-dot' + highlight + '" style="--i:' + i + '" cx="' + centerX + '" cy="' + top + '" r="9"/>';
      } else {
        const barWidth = Math.min(140, columnWidth * .6);
        svg += '<rect class="chart-bar' + highlight + (row.value < 0 ? ' is-negative' : '') + '" style="--i:' + i + '" x="' + (centerX - barWidth / 2) + '" y="' + Math.min(top, zeroY) + '" width="' + barWidth + '" height="' + Math.abs(zeroY - top) + '" rx="6"/>';
      }
      const shown = unit && row.valueText.endsWith(unit) ? row.valueText : row.valueText + unit;   // "42%" with data-unit="%" stays "42%"
      svg += '<text class="chart-value' + highlight + '" style="--i:' + i + (valueSize < 30 ? '; font-size:' + valueSize + 'px' : '') + '" x="' + centerX + '" y="' + ((row.value < 0 && !isLine ? zeroY : top) - 12) + '">' + escapeHtml(shown) + '</text>';
      svg += chartLabelSvg('chart-label', centerX, baseHeight - 12, labelSet.size, labelSet.lines[i], row.label);
    });
    svg += '</svg>';
    const old = figure.querySelector('.chart-drawing');
    if (old) old.remove();
    figure.insertAdjacentHTML('beforeend', svg);
  }

  /* ---- Break timer: "Back at 14:30" and a countdown ----
     <div class="break-timer"> with <time class="break-time" data-minutes="10">; the minutes can be
     changed in the Texts drawer. The end time is set when the slide first comes on and kept while it
     lies ahead, so going back and forth does not restart the break. */
  function breakTimerParts(timer) {
    const time = timer.querySelector('.break-time');
    return { time, countdown: timer.querySelector('.break-countdown'), minutes: Math.max(0, parseFloat(time && time.getAttribute('data-minutes')) || 0) };
  }

  function startBreakTimer(timer, scene) {
    const { time, countdown, minutes } = breakTimerParts(timer);
    if (!time || !countdown) return;
    clearTimeout(timer.breakTick);   // one countdown per timer, also when it is started again
    if (!timer.breakEndsAt || timer.breakEndsAt <= Date.now() || timer.breakMinutes !== minutes) {
      // whole seconds, so both windows (which start the slide together) count the same
      timer.breakEndsAt = Math.ceil((Date.now() + minutes * 60000) / 1000) * 1000;
      timer.breakMinutes = minutes;
    }
    // the window you present from decides: an audience window opened later gets the same end time
    if (!sync.isAudience) sendToPeer('break', { slideName: scene.dataset.name, endsAt: timer.breakEndsAt, minutes });
    // "Back at" rounds up to the next whole minute: never earlier than the end of the countdown
    time.textContent = formatClockTime(new Date(Math.ceil(timer.breakEndsAt / 60000) * 60000));
    const tick = () => {
      const leftMs = Math.max(0, timer.breakEndsAt - Date.now());
      countdown.textContent = formatDuration(Math.ceil(leftMs / 1000) * 1000);
      timer.classList.toggle('is-over', leftMs === 0);
      if (leftMs > 0 && scene.classList.contains('is-active')) timer.breakTick = slideTimeout(tick, 1000 - (Date.now() % 1000) + 5);
    };
    tick();
  }

  const breakTimers = {
    /** The end times of the break timers that still run, for a new audience window ({ slideName, endsAt }, in the snapshot). */
    endTimes() {
      const ends = [];
      scenes.forEach(scene => {
        const timer = Array.from(scene.querySelectorAll('.break-timer')).find(item => item.breakEndsAt > Date.now());
        if (timer) ends.push({ slideName: scene.dataset.name, endsAt: timer.breakEndsAt });
      });
      return ends;
    },
    /** The presenter window's end time for a break slide (message "break"). */
    apply(payload) {
      const scene = scenes.find(candidate => candidate.dataset.name === payload.slideName);
      if (!scene || !Number.isFinite(payload.endsAt)) return;
      scene.querySelectorAll('.break-timer').forEach(timer => {
        timer.breakEndsAt = payload.endsAt;
        timer.breakMinutes = breakTimerParts(timer).minutes;
        if (scene.classList.contains('is-active')) startBreakTimer(timer, scene);
      });
    },
  };

  /** In a still copy (preview, Slides drawer, print) the timer shows its full length. */
  function stillBreakTimer(timer) {
    const { time, countdown, minutes } = breakTimerParts(timer);
    if (time) time.textContent = ui('components.breakMinutes', { minutes });
    if (countdown) countdown.textContent = formatDuration(minutes * 60000);
  }

  /* ---- Video: plays when the slide comes on, or at its click (data-play-step="1") ----
     The presenter view plays it without sound: the sound comes from the audience window. */
  const MEDIA_PLAYED = 'video.slide-video, audio.slide-audio';
  function playStepOf(element) { return Math.max(0, parseInt(element.getAttribute('data-play-step'), 10) || 0); }

  function updateVideos(scene, step) {
    scene.querySelectorAll(MEDIA_PLAYED).forEach(video => {   // (a sound the same way: the same calls)
      // the presenter view stays quiet while an audience window plays the sound
      video.muted = video.defaultMuted || !!(presenter.panel && peerWindow()) || !!sync.view;   // (an extra window is always quiet: the audience window plays the sound)
      const shouldPlay = scene.classList.contains('is-active') && step >= playStepOf(video);
      const resume = video.resumeAt;   // back to a cue left earlier (Q&A): where it was, playing or paused (slideComponents.resumeMedia)
      video.resumeAt = null;
      if (resume && shouldPlay) {
        try { video.currentTime = resume.time; } catch (e) { /* not loaded yet: from the start */ }
        video.playRequested = true;   // (started before: a pause made then stays, the next click does not start it again)
        if (!resume.playing) { video.pause(); return; }
        video.playRequested = false;
      }
      if (shouldPlay && video.paused && !video.ended && !video.playRequested) {
        video.playRequested = true;
        // a video plays also with "less motion": the presenter chose to show it, it is content, not decoration
        const playing = video.play();
        // a browser may refuse to play sound before anyone clicked in this window: play it without sound then
        if (playing && playing.catch) playing.catch(() => {
          if (video.muted) { video.playRequested = false; return; }
          // a sound without sound is nothing: say how to allow it (it tries again at the next click or on the slide again)
          if (video.tagName === 'AUDIO') { video.playRequested = false; showToast(ui('toast.soundBlocked')); return; }
          video.muted = true;
          video.play().catch(() => { video.playRequested = false; });
        });
      } else if (!shouldPlay && (!video.paused || video.playRequested)) {
        resetVideo(video);
      }
    });
    runSafely('captions', () => mediaCaptions.refresh(scene, step));   // (the CC button and the caption box follow the slide on screen, section 7)
  }

  function resetVideo(video) {
    video.pause();
    video.playRequested = false;
    try { video.currentTime = 0; } catch (e) { /* not loaded yet */ }
  }

  /* ---- Video and sound follow the presenter live ----
     A video or sound played, paused or moved in the presenter window (its own controls, a script) says so (message "media");
     the audience window then plays, pauses or moves its copy the same way. Only the presenter window speaks. */
  const mediaSync = {
    /** Listens for play, pause and seek of the slides' videos and sounds (media events do not bubble: listened for on the way down). */
    start() {
      ['play', 'pause', 'seeked'].forEach(type => stage.addEventListener(type, event => this.changed(event.target), true));
    },
    /** The presenter window: tells the audience where this video or sound is and whether it plays (one message after a quick series of events). */
    changed(video) {
      if (sync.isAudience || !(video instanceof HTMLMediaElement) || !video.matches(MEDIA_PLAYED)) return;
      const scene = video.closest('.scene');
      if (!scene || !scene.classList.contains('is-active') || scene.classList.contains('is-leaving')) return;   // (only the slide on screen)
      clearTimeout(video.mediaSyncTimer);
      video.mediaSyncTimer = setTimeout(() => {
        const index = Array.from(scene.querySelectorAll(MEDIA_PLAYED)).indexOf(video);
        if (index >= 0 && scene.classList.contains('is-active')) sendToPeer('media', { slideName: scene.dataset.name, index, playing: !video.paused && !video.ended, time: video.currentTime || 0 });
      }, 100);
    },
    /** The audience window: the same video or sound does what the presenter's did (a place off by under a second while it plays is left alone). */
    apply(payload) {
      const scene = currentScene();
      if (!scene || scene.dataset.name !== payload.slideName || !Number.isFinite(payload.time)) return;
      const video = scene.querySelectorAll(MEDIA_PLAYED)[payload.index];
      if (!video) return;
      const off = Math.abs((video.currentTime || 0) - payload.time);
      if (off > (payload.playing ? 0.75 : 0.1)) { try { video.currentTime = Math.max(0, payload.time); } catch (e) { /* not loaded yet */ } }
      video.playRequested = true;   // (a pause made in the presenter window stays: the next click does not start it again, updateVideos)
      if (payload.playing && video.paused) {
        const playing = video.play();
        if (playing && playing.catch) playing.catch(() => { video.playRequested = false; });
      } else if (!payload.playing && !video.paused) video.pause();
    },
  };

  /* ---- The voice of Play narrated and the clips of the audience window (round 31B) ----
     The presenter window plays the voice, the audience window (when open) plays the sound of the slide's own videos and sounds. So the
     "goes quiet while the voice speaks" policy is applied there too: the presenter says "narrationmix" with a volume (or none: back to normal). */
  const narrationMix = {
    ducked: new Map(),   // clip -> its volume before
    timer: 0,            // lets go by itself when the presenter stops saying it (its window closed, a stop that was lost)
    apply(payload) {
      if (!sync.isAudience || sync.view) return;   // (only the audience window plays clip sound; an extra window is always quiet)
      clearTimeout(this.timer);
      const scene = currentScene();
      if (Number.isFinite(payload.level) && scene && scene.dataset.name === payload.slideName) {
        scene.querySelectorAll(MEDIA_PLAYED).forEach(media => {
          if (!this.ducked.has(media)) this.ducked.set(media, media.volume);
          media.volume = Math.min(this.ducked.get(media), Math.max(0, Math.min(1, payload.level)));
        });
        this.timer = setTimeout(() => this.release(), 3000);
      } else this.release();
    },
    /** The clips get their own volume back. */
    release() {
      clearTimeout(this.timer);
      this.ducked.forEach((volume, media) => { media.volume = volume; });
      this.ducked.clear();
    },
  };

  /* ---- Captions of a video or sound (round 19A) ----
     A video or sound can hold one <track kind="captions" data-asset="img/name.vtt"> (editor: Element tab › Captions…). The
     WebVTT file is kept in the ASSETS block like a picture, so it is saved, copied and exported with the slide and needs
     no network. The script reads the cues itself (parse) and shows them as plain text in a box of the stage, never the
     browser's own caption display, so a sound has them too. Both windows show them, each following its own copy of the
     video (the presenter's keeps the audience's in step, mediaSync). C, or the CC button of the controls bar, shows and
     hides them on a slide that has captions; the choice is kept in this browser (and follows the other window). */
  const mediaCaptions = {
    MAX_CUES: 20000,          // more cues than this in one file are left out
    MAX_CHARS: 600,           // the longest text of one cue
    MAX_BYTES: 2097152,       // the biggest caption file the editor takes (2 MB)
    on: false,                // shown on the slides that have captions
    scene: null,              // the slide on screen
    step: 0,                  // the click the slide on screen is at (updateVideos)
    timer: 0,                 // the interval that follows the video while the captions are shown
    shown: '',                // the words in the box now
    placedKey: '',            // what the box was last placed for (its place, words and the media's box)
    cache: new Map(),         // data: URL -> its cues (a file is read once)
    extra: '',                // the words of the narration (Play narrated): they share this one box with the words of the clips
    clipWords: '',            // the words of the clips in the box now

    /** At start-up: the choice of this browser. */
    start() { this.load(); },
    /** Reads the saved choice (also when the other window changed it). */
    load() {
      this.on = storage.read(CONFIG.storageKeys.mediaCaptions) === true;
      this.update();
    },

    /** "01:02:03.500", "02:03.5" or "00:00:02,500" in seconds; NaN for anything else. */
    seconds(text) {
      const found = /^(?:(\d+):)?(\d{1,2}):(\d{2})[.,](\d{1,3})$/.exec(String(text).trim());
      return found ? Number(found[1] || 0) * 3600 + Number(found[2]) * 60 + Number(found[3]) + Number(found[4].padEnd(3, '0')) / 1000 : NaN;
    },
    /** The words of a cue as plain text: tags (<b>, <v Name>, <00:01.000>, {\an8}) removed, the few entities read, lines kept. Never HTML. */
    plain(raw) {
      const entities = { amp: '&', lt: '<', gt: '>', nbsp: ' ', lrm: '', rlm: '', quot: '"', apos: "'" };
      return String(raw).replace(/\{\\[^}]*\}/g, '').replace(/<\/?[a-z0-9][^<>]*>/gi, '')
        .replace(/&(amp|lt|gt|nbsp|lrm|rlm|quot|apos);/g, (all, name) => entities[name])
        .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '')
        .split('\n').map(line => line.replace(/[ \t]+/g, ' ').trim()).filter(Boolean).join('\n').slice(0, this.MAX_CHARS);
    },
    /** The text of a WebVTT or SubRip (.srt) file as [{ start, end, text }] in seconds, by start time. A block with no
        usable times, an end that is not after the start, or no words is left out; headers, NOTE, STYLE and REGION blocks too. */
    parse(source) {
      const time = '((?:\\d+:)?\\d{1,2}:\\d{2}[.,]\\d{1,3})';
      const arrow = new RegExp('^\\s*' + time + '\\s+-->\\s+' + time + '(?:\\s.*)?$');
      const cues = [];
      let block = [];
      const finish = cue => {
        if (!cue || cues.length >= this.MAX_CUES) return;
        const start = this.seconds(cue.start), end = this.seconds(cue.end), text = this.plain(cue.lines.join('\n'));
        if (Number.isFinite(start) && Number.isFinite(end) && end > start && text) cues.push({ start, end, text });
      };
      const flush = () => {
        if (block.length && !/^(NOTE|STYLE|REGION)(\s|$)/.test(block[0])) {
          let cue = null;
          block.forEach(line => {
            const found = arrow.exec(line);
            if (found) {
              if (cue && /^\d+$/.test((cue.lines[cue.lines.length - 1] || '').trim())) cue.lines.pop();   // (the number of the next SRT cue)
              finish(cue);
              cue = { start: found[1], end: found[2], lines: [] };
            } else if (cue) cue.lines.push(line);
          });
          finish(cue);
        }
        block = [];
      };
      String(source).replace(/^﻿/, '').replace(/\r\n?/g, '\n').split('\n').forEach(line => { if (line.trim() === '') flush(); else block.push(line); });
      flush();
      return cues.sort((a, b) => a.start - b.start);
    },
    /** "00:01:02.500" for a time in seconds. */
    stamp(time) {
      const total = Math.round(time * 1000), two = number => String(number).padStart(2, '0');
      return two(Math.floor(total / 3600000)) + ':' + two(Math.floor(total / 60000) % 60) + ':' + two(Math.floor(total / 1000) % 60) + '.' + String(total % 1000).padStart(3, '0');
    },
    /** The cues as the text of a clean WebVTT file (plain words only: what is kept in the presentation). */
    toVtt(cues) {
      const escape = text => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      return 'WEBVTT\n\n' + cues.map(cue => this.stamp(cue.start) + ' --> ' + this.stamp(cue.end) + '\n' + escape(cue.text)).join('\n\n') + '\n';
    },
    /** A data: URL holding the text (UTF-8). */
    dataUrlOf(text) {
      const bytes = new TextEncoder().encode(text);
      let binary = '';
      for (let at = 0; at < bytes.length; at += 8192) binary += String.fromCharCode.apply(null, bytes.subarray(at, at + 8192));
      return 'data:text/vtt;charset=utf-8;base64,' + btoa(binary);
    },
    /** The text inside a data: URL ('' when it is none). */
    textOfUrl(url) {
      const text = String(url || '');
      const comma = text.indexOf(',');
      if (!/^data:/i.test(text) || comma < 0) return '';
      try {
        if (/;base64$/i.test(text.slice(0, comma))) return new TextDecoder('utf-8').decode(Uint8Array.from(atob(text.slice(comma + 1)), char => char.charCodeAt(0)));
        return decodeURIComponent(text.slice(comma + 1));
      } catch (error) { return ''; }
    },

    /** The cues of a <track data-asset="…"> (its file is in `assets`, or already its src). */
    cuesOfTrack(track, assets) {
      const own = track.getAttribute('src') || '';
      const url = /^data:/i.test(own) ? own : String(assetUrl(track.getAttribute('data-asset') || '', assets));
      if (!/^data:/i.test(url)) return [];
      if (!this.cache.has(url)) { if (this.cache.size > 40) this.cache.clear(); this.cache.set(url, this.parse(this.textOfUrl(url))); }
      return this.cache.get(url);
    },
    /** The cues of a video or sound element (none without a track). */
    cuesOf(media) {
      const track = media.querySelector(':scope > track[data-asset]');
      if (!track) return [];
      if (media.captionTrack !== track) { media.captionTrack = track; media.captionCues = this.cuesOfTrack(track); }   // (read once per element)
      return media.captionCues;
    },
    /** The videos and sounds of a slide that have captions. */
    captioned(scene) { return scene ? Array.from(scene.querySelectorAll(MEDIA_PLAYED)).filter(media => this.cuesOf(media).length) : []; },
    /** The captioned videos and sounds that are on screen now: not the ones that wait for a later click. Words and place both come from these. */
    eligible(scene) { return this.captioned(scene).filter(media => this.step >= playStepOf(media)); },
    /** True on a slide that has captions to show or hide. */
    available() { return !!this.scene && this.captioned(this.scene).length > 0; },

    toggle() { this.setOn(!this.on); },
    /** Shows or hides the captions and remembers it (fromPeer: the other window said so). */
    setOn(on, fromPeer) {
      if (this.on !== !!on) logPresenterEvent('captions', !!on);   // (the presenter view's log, round 23A)
      this.on = !!on;
      storage.write(CONFIG.storageKeys.mediaCaptions, this.on);
      if (!fromPeer) sendToPeer('mediacaptions', { on: this.on });
      this.update();
    },
    /** A slide came on or took a click: this is the slide the captions follow now. */
    refresh(scene, step) {
      if (Number.isFinite(step)) this.step = step;   // (the click the slide is at: a clip waiting for a later click shows no words yet)
      if (scene && scene.classList.contains('is-active') && !scene.classList.contains('is-leaving')) this.scene = scene;
      else if (scene === this.scene) this.scene = null;
      this.update();
    },
    /** The CC button, the box and the timer follow what the slide on screen has. */
    update() {
      const available = this.available(), button = byId('btnCaptions');
      if (button) { button.hidden = !available; button.setAttribute('aria-pressed', String(this.on)); }
      const run = this.on && available;
      if (run && !this.timer) this.timer = setInterval(() => this.tick(), 120);
      if (!run && this.timer) { clearInterval(this.timer); this.timer = 0; }
      if (run) this.tick(); else this.display('');
    },
    /** The words to show at the place the videos and sounds of the slide are now. */
    tick() {
      if (!this.scene || !this.scene.isConnected) { this.update(); return; }
      const words = [];
      this.eligible(this.scene).forEach(media => {   // (a clip that waits for a later click shows no words, as its picture does; a started clip that is paused keeps its words)
        const now = media.currentTime || 0;
        this.cuesOf(media).forEach(cue => { if (now >= cue.start && now < cue.end && !words.includes(cue.text)) words.push(cue.text); });
      });
      this.display(words.join('\n'));
    },
    /** Where the caption box goes, in the stage's own pixels (round 22B). `place` is the media's data-caption-place: "top" or "bottom"
        of the slide, or "below" the media; none: below the media when it fits there, else the top, else the bottom of the slide, so
        the words never cover the picture while there is room. `media` is the media's box { left, top, width, height } (null: no
        picture to keep clear), `area` the slide's { width, height }, `measure(width)` the box { width, height } when it may be that wide.
        Returns { mode, left (the middle), top, width (the widest it may be) }. */
    spot(place, media, area, measure) {
      const gap = 18, edge = 24, wide = Math.min(1400, area.width * .9), middle = area.width / 2;
      const atTop = () => ({ mode: 'top', left: middle, top: 48, width: wide });
      const atBottom = () => ({ mode: 'bottom', left: middle, top: Math.max(edge, area.height - 96 - measure(wide).height), width: wide });
      if (place === 'top') return atTop();
      if (place === 'bottom') return atBottom();
      if (media && media.width > 0 && media.height > 0) {
        const width = Math.min(wide, Math.max(media.width, 760)), size = measure(width), top = media.top + media.height + gap;
        if (top + size.height <= area.height - edge) {
          const half = Math.min(size.width, width) / 2;
          return { mode: 'below', left: Math.min(Math.max(media.left + media.width / 2, edge + half), area.width - edge - half), top, width };
        }
        if (48 + measure(wide).height + gap <= media.top) return atTop();   // (no room below: above the picture, when it starts low enough)
      }
      return atBottom();
    },
    /** Gives a caption box the place `spot` says (the CSS reads --cap-left, --cap-top and --cap-w). */
    setSpot(box, spot) {
      box.setAttribute('data-spot', spot.mode);
      box.style.setProperty('--cap-left', Math.round(spot.left) + 'px');
      box.style.setProperty('--cap-top', Math.round(spot.top) + 'px');
      box.style.setProperty('--cap-w', Math.round(spot.width) + 'px');
    },
    /** The video or sound whose words are in the box: the first one with a cue now (else the first one with captions). */
    anchor() {
      const list = this.eligible(this.scene);
      return list.find(media => { const now = media.currentTime || 0; return this.cuesOf(media).some(cue => now >= cue.start && now < cue.end); }) || list[0] || null;
    },
    /** Puts the box where its media's caption place says (below the media, or the top or bottom of the slide). */
    place() {
      const box = this.box;
      if (!box || !this.scene || !stage.offsetWidth) return;
      const media = this.clipWords ? this.anchor() : null, frame = media && (media.closest('.video-frame, .sound-badge') || media);   // (only the narration's words: no clip to keep clear)
      const outer = stage.getBoundingClientRect(), scale = outer.width / stage.offsetWidth || 1;
      let picture = null;
      if (frame && frame.getClientRects().length) {
        const rect = frame.getBoundingClientRect();
        picture = { left: (rect.left - outer.left) / scale, top: (rect.top - outer.top) / scale, width: rect.width / scale, height: rect.height / scale };
      }
      const place = media ? media.getAttribute('data-caption-place') || '' : '';
      const key = [place, box.getAttribute('data-long') || '', this.shown, picture ? [picture.left, picture.top, picture.width, picture.height].map(Math.round).join() : ''].join('|');
      if (key === this.placedKey) return;   // (nothing moved since the last look)
      this.placedKey = key;
      const measure = width => { box.style.setProperty('--cap-w', Math.round(width) + 'px'); return { width: box.offsetWidth, height: box.offsetHeight }; };
      this.setSpot(box, this.spot(place, picture, { width: stage.offsetWidth, height: stage.offsetHeight }, measure));
    },
    /** The narration's words for the shared box ('' none). */
    setExtra(text) {
      if (text === this.extra) return;
      this.extra = text;
      this.display(this.clipWords);
    },
    /** Puts the words of the clips (plain text, lines apart), with the narration's, in the one box of the stage. */
    display(clipText) {
      this.clipWords = clipText;
      const text = [this.extra, clipText].filter(Boolean).join('\n');
      if (!this.box && !text) return;
      if (!this.box) {
        this.box = document.createElement('div');
        this.box.className = 'media-captions';
        this.box.setAttribute('aria-live', 'polite');
        stage.appendChild(this.box);
      }
      if (text !== this.shown) {
        this.shown = text;
        this.box.replaceChildren(...text.split('\n').filter(Boolean).map(line => { const part = document.createElement('span'); part.textContent = line; return part; }));
        this.box.toggleAttribute('data-long', text.length > 180);   // (a long cue is set smaller)
        this.box.classList.toggle('is-shown', !!text);
      }
      if (text) runSafely('caption place', () => this.place());
    },
  };

  /* ---- Agenda: buttons that jump to a chapter; Next at its end comes back to the agenda ----
     <button class="agenda-item" data-goto="slide name" data-until="last slide of the chapter">.
     data-until is optional (default: the chapter is one slide). A visited chapter is marked.
     Any element with data-href="https://…" (or mailto:) opens that address in a new tab on a click.
     Any other element with data-goto="slide name" goes there on a click too (a link); with data-goto-back, Next on that
     slide comes back (like a chapter of the agenda). */
  const agenda = {
    returnTo: null,   // { agendaIndex, firstIndex, untilIndex } while a chapter opened from the agenda is shown

    setUp() {
      stage.addEventListener('click', event => {
        const item = event.target.closest('.agenda-item, [data-goto], [data-href]');
        if (!item || !stage.contains(item) || event.target.closest('a[href]')) return;   // (a text link inside goes where it says)
        // not while it waits for its click, nor once a click took it away (it is invisible there)
        if (item.closest('[data-reveal-step]:not(.is-revealed), [data-reveal-step].is-revealed:is([data-reveal-effect="leave"], [data-reveal-effect="fade-out"])')) return;
        event.stopPropagation();
        item.blur();
        if (!item.hasAttribute('data-goto') && !item.matches('.agenda-item')) {   // a web address: in a new tab (only web and mail)
          const href = (item.getAttribute('data-href') || '').trim();
          if (/^(https?:|mailto:)/i.test(href)) window.open(href, '_blank', 'noopener');
          return;
        }
        if (item.matches('.agenda-item') || item.hasAttribute('data-goto-back')) { this.open(item); return; }
        const target = scenes.findIndex(scene => scene.dataset.name === item.getAttribute('data-goto'));
        if (target < 0) showToast(ui('components.agendaMissing', { name: item.getAttribute('data-goto') }));
        else if (target !== state.currentIndex) goToSlide(target);
      });
    },
    open(item) {
      const target = scenes.findIndex(scene => scene.dataset.name === item.getAttribute('data-goto'));
      if (target < 0) { showToast(ui('components.agendaMissing', { name: item.getAttribute('data-goto') })); return; }
      if (target === state.currentIndex) return;   // (already there: no way back to keep)
      const until = scenes.findIndex(scene => scene.dataset.name === item.getAttribute('data-until'));
      // the chapter runs from its first slide to its last in the talk being presented (a version's own order: talkPosition); an end before the start is a chapter of one slide
      // a way back inside another one (a link in a chapter): the outer one is kept, for after this one
      this.returnTo = { agendaIndex: state.currentIndex, firstIndex: target, untilIndex: until >= 0 && talkPosition(until) >= talkPosition(target) ? until : target, outer: this.returnTo };
      goToSlide(target);
    },
    /** A slide outside the chapter (Back, Home, the chapter list ...) forgets the way back. */
    followSlide(index) {
      if (this.returnTo && !this.inChapter(index)) this.returnTo = null;
    },
    /** Next on the last slide of a chapter opened from the agenda: back to the agenda (true when it did). */
    takeNext() {
      if (!this.atChapterEnd()) return false;
      const agendaIndex = this.returnTo.agendaIndex, outer = this.returnTo.outer || null;
      this.returnTo = null;
      goToSlide(agendaIndex, true);
      this.returnTo = outer;   // (after goToSlide: it would forget a way back that does not hold this slide)
      return true;
    },
    /** Back on the first slide of such a chapter: back to the agenda (true when it did). */
    takeBack() {
      if (!this.returnTo || state.currentIndex !== this.returnTo.firstIndex || state.step > 0) return false;
      const agendaIndex = this.returnTo.agendaIndex, outer = this.returnTo.outer || null;
      this.returnTo = null;
      goToSlide(agendaIndex, true);
      this.returnTo = outer;
      return true;
    },
    /** Where Next goes from the end of such a chapter (for the presenter view's preview), or -1. */
    nextIndex() {
      return this.atChapterEnd() ? this.returnTo.agendaIndex : -1;
    },
    /** Whether slide `index` lies in the chapter, from its first slide to its last in the order of the talk being presented (the chosen version's, else the file's). */
    inChapter(index) {
      const { firstIndex, untilIndex } = this.returnTo;
      return index === firstIndex || index === untilIndex || (talkPosition(index) >= talkPosition(firstIndex) && talkPosition(index) <= talkPosition(untilIndex));
    },
    /** On the last slide of such a chapter, or on the last one Next reaches in it (its later slides skipped). */
    atChapterEnd() {
      if (!this.returnTo) return false;
      const index = state.currentIndex, { untilIndex } = this.returnTo;
      if (index === untilIndex) return true;
      if (!this.inChapter(index)) return false;
      const next = nextSlideIndex(index);
      return next < 0 || !this.inChapter(next);
    },
    /** The presenter view's cue on the last slide of such a chapter. */
    cue() {
      return this.atChapterEnd() ? ui('cue.backToAgenda') : null;
    },
    /** Marks the agenda items whose chapter is on screen now (both windows do this themselves). */
    markVisited(scene) {
      stage.querySelectorAll('.agenda-item[data-goto="' + CSS.escape(scene.dataset.name) + '"]').forEach(item => item.classList.add('is-visited'));
    },
  };

  /* ---- Morph: an element with the same data-morph name on the old and the new slide glides ----
     The positions are measured with offsetLeft/offsetTop (the layout without the slide's own
     animations), so they mean the same in every window and at every window size. */
  const slideMorph = {
    durationMs: 700,

    /** Where every data-morph element of the slide we leave is, in stage pixels. */
    capture(scene) {
      const places = new Map();
      if (!scene || motion.reduced) return places;
      scene.querySelectorAll('[data-morph]').forEach(element => places.set(element.getAttribute('data-morph'), { element, box: stageBoxOf(element) }));
      return places;
    },
    /** After the new slide came on: its matching elements start at the old place and glide to their own. */
    play(scene, places) {
      scene.querySelectorAll('.is-morphed').forEach(element => element.classList.remove('is-morphed'));   // from an earlier visit
      if (!places.size) return;
      const pairs = Array.from(scene.querySelectorAll('[data-morph]')).filter(element => places.has(element.getAttribute('data-morph')));
      if (!pairs.length) return;
      stage.classList.add('is-morphing');
      pairs.forEach(element => {
        const from = places.get(element.getAttribute('data-morph'));
        const to = stageBoxOf(element);
        from.element.classList.add('is-morph-source');   // the old one hides, so there is only one
        element.classList.add('is-morph-target');
        let scaleX = to.width ? from.box.width / to.width : 1;
        let scaleY = to.height ? from.box.height / to.height : 1;
        // a box keeps its own shape change; text of another length scales evenly (by its height) so it is not squeezed
        if (Math.abs(scaleX - scaleY) > .25) scaleX = scaleY;
        const animation = element.animate([
          { transformOrigin: '0 0', transform: 'translate(' + (from.box.left - to.left) + 'px,' + (from.box.top - to.top) + 'px) scale(' + scaleX + ',' + scaleY + ')' },
          { transformOrigin: '0 0', transform: 'none' },
        ], { duration: this.durationMs, easing: 'cubic-bezier(.45,0,.2,1)' });
        element.classList.add('is-morphed');   // stays until the next visit: its own entrance animation never plays afterwards
        runSafely('count-up', () => animateCountUps(element, true));   // its numbers glide as they were: their end, not counted again
        const done = () => {
          element.classList.remove('is-morph-target');
          from.element.classList.remove('is-morph-source');
          if (!stage.querySelector('.is-morph-target')) stage.classList.remove('is-morphing');
        };
        animation.onfinish = done;
        animation.oncancel = done;
      });
    },
  };

  /** The box of an element in stage pixels, from the layout (not the animations). */
  function stageBoxOf(element) {
    let left = 0, top = 0, current = element;
    while (current && current !== stage) {
      left += current.offsetLeft;
      top += current.offsetTop;
      current = current.offsetParent;
    }
    return { left, top, width: element.offsetWidth, height: element.offsetHeight };
  }

  /* ---- Custom animations with keyframes (made in the editor, or by hand) ----
     The ANIMATIONS block (<script type="application/json" id="deckAnimations">) holds named animations:
       "pulse": { "trigger": "slide", "duration": 1200, "delay": 300, "easing": "ease-out",
                  "repeat": 1, "alternate": false,
                  "keyframes": [ { "at": 0, "opacity": 0, "x": -80 }, { "at": 100, "opacity": 1, "x": 0 } ] }
     trigger "slide": plays when the slide comes on; "click": plays at the element's data-reveal-step.
     repeat: a number of times, or "infinite". Keyframe values (each optional): at (0-100 %), opacity
     (0-1), x and y (px), scale (1 = normal), rotate (degrees), blur (px), and "ease": how it moves from this
     keyframe to the next (see segmentEasing; without it, the animation's easing); scaleX / scaleY (stretch), skew
     (degrees), brightness (1 = as it is) and hue (degrees: a colour shift). "origin" (optional): the point it turns and grows around, e.g. "left top" or "center bottom"
     (without it: the middle); only the animation turns there, the element's own rotation keeps its middle.
     An element uses one with data-animation="pulse". The script turns the block into CSS @keyframes
     when the page opens (a <style id="deckAnimationStyles">), so the animations are plain CSS. */
  const EASINGS = { linear: 'linear', ease: 'ease', 'ease-in': 'ease-in', 'ease-out': 'var(--ease-out)', 'ease-in-out': 'ease-in-out', elastic: 'var(--ease-elastic)' };
  const KEYFRAME_DEFAULTS = { opacity: 1, x: 0, y: 0, scale: 1, rotate: 0, blur: 0, scaleX: 1, scaleY: 1, skew: 0, brightness: 1, hue: 0 };   // brightness: × (1 = as it is), hue: a colour shift in degrees   // scaleX / scaleY: stretched (× the scale), skew: slanted (degrees)
  /** Easing of one segment (a keyframe's "ease"): named curves; springs (by how much they bounce); hold (jumps at the end). */
  const SEGMENT_EASINGS = { smooth: 'cubic-bezier(.4, 0, .2, 1)', 'ease-out': 'cubic-bezier(0, 0, .2, 1)', 'ease-in': 'cubic-bezier(.4, 0, 1, 1)', linear: 'linear',
    'back-out': 'cubic-bezier(.34, 1.56, .64, 1)', 'back-in': 'cubic-bezier(.36, 0, .66, -.56)', 'back-in-out': 'cubic-bezier(.68, -.6, .32, 1.6)', hold: 'steps(1, end)' };
  const SPRING_DAMPING = { 'spring-soft': .7, 'spring-bouncy': .4, 'spring-wobbly': .22 };

  /** A spring as a CSS linear() easing: it settles by the end of the segment (damping 1 = no bounce, lower = more). */
  function springEasing(damping) {
    const omega = 6.2 / damping, bounce = omega * Math.sqrt(1 - damping * damping), values = [];
    for (let i = 0; i <= 48; i++) {
      const t = i / 48;
      values.push(1 - Math.exp(-damping * omega * t) * (Math.cos(bounce * t) + damping * omega / bounce * Math.sin(bounce * t)));
    }
    values[48] = 1;
    return 'linear(' + values.map(value => Math.round(value * 1000) / 1000).join(', ') + ')';
  }
  /** The CSS easing of a keyframe's "ease": a name above, "steps-4" ("hold-start" / "steps-4-start": the jump at the start), or "cubic-bezier(x1, y1, x2, y2)" (x between 0 and 1); null when unknown. */
  function segmentEasing(value) {
    const text = String(value || '').trim();
    if (!text) return null;
    if (hasOwn(SEGMENT_EASINGS, text)) return SEGMENT_EASINGS[text];
    if (hasOwn(SPRING_DAMPING, text)) return springEasing(SPRING_DAMPING[text]);
    if (text === 'hold-start') return 'steps(1, start)';   // jumps at once (a hold played backwards, ⇄ Reverse)
    const steps = text.match(/^steps-(\d{1,2})(-start)?$/);
    if (steps) return 'steps(' + Math.max(1, Number(steps[1])) + (steps[2] ? ', start)' : ', end)');
    const bezier = text.match(/^cubic-bezier\(\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*\)$/);
    if (bezier && [1, 3].every(i => Number(bezier[i]) >= 0 && Number(bezier[i]) <= 1) && bezier.slice(1).every(part => Number.isFinite(Number(part)))) return 'cubic-bezier(' + bezier.slice(1).map(Number).join(', ') + ')';
    return null;
  }

  /** A safe animation name: lower-case letters, digits and dashes. */
  function animationName(text) { return String(text || '').toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40); }

  /** Which CSS properties an animation's keyframes use: an animation that only moves leaves the
      element's own opacity alone, and one that only fades leaves its transform alone. */
  function usedProperties(frames) {
    const uses = name => frames.some(frame => frame[name] !== undefined && frame[name] !== '');
    return { stretch: uses('scaleX') || uses('scaleY'), slant: uses('skew'), opacity: uses('opacity'), transform: ['x', 'y', 'scale', 'rotate', 'scaleX', 'scaleY', 'skew'].some(uses),
      blur: ['blur', 'brightness', 'hue'].some(uses), blurOwn: uses('blur'), brightness: uses('brightness'), hue: uses('hue') };   // blur: the filter is used (blur, brightness or hue)
  }

  const negate = percent => (percent === '0%' ? percent : percent.startsWith('-') ? percent.slice(1) : '-' + percent);
  /** An animation's turning point ("left top", "center bottom" …) as the shift from the middle, in % of the element; null: the middle. */
  function originShift(origin) {
    const words = String(origin || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length || words.length > 2) return null;
    const across = { left: '-50%', right: '50%' }, down = { top: '-50%', bottom: '50%' };
    let x = '0%', y = '0%';
    for (const word of words) {
      if (hasOwn(across, word)) x = across[word];
      else if (hasOwn(down, word)) y = down[word];
      else if (word !== 'center') return null;
    }
    return x === '0%' && y === '0%' ? null : [x, y];
  }
  /** The CSS of one keyframe ("opacity: 0; transform: ...; filter: ..."), only the properties in `used`. */
  function keyframeCss(frame, used) {
    const value = name => Number.isFinite(Number(frame[name])) && frame[name] !== '' ? Number(frame[name]) : KEYFRAME_DEFAULTS[name];
    const parts = [];
    if (used.opacity) parts.push('opacity: calc(' + value('opacity') + ' * var(--element-opacity, 1));');   // (times its own opacity, Style)
    if (used.transform) {
      const stretch = used.stretch ? ' scale(' + value('scaleX') + ', ' + value('scaleY') + ')' : '', slant = used.slant ? ' skewX(' + value('skew') + 'deg)' : '';   // (only when used: older animations keep their exact CSS)
      // its turning point (used.origin): there, then back (translate % is of the element itself), so it turns and grows around it
      const toOrigin = used.origin ? ' translate(' + used.origin[0] + ', ' + used.origin[1] + ')' : '', back = used.origin ? ' translate(' + negate(used.origin[0]) + ', ' + negate(used.origin[1]) + ')' : '';
      parts.push('transform: translate(' + value('x') + 'px, ' + value('y') + 'px)' + toOrigin + ' scale(' + value('scale') + ')' + stretch + ' rotate(' + value('rotate') + 'deg)' + slant + back + ';');
    }
    if (used.blur) {   // the filter: only the parts the animation uses (an older animation keeps its exact CSS); its shadow stays (Style)
      const filters = [];
      filters.push('var(--reveal-blur, )');   // (the Blur click effect, css/05: an animation's filter never switches it off)
      if (used.blurOwn !== false) filters.push('blur(' + Math.max(0, value('blur')) + 'px)');   // (below 0 the whole filter would be invalid)
      if (used.brightness) filters.push('brightness(' + Math.max(0, value('brightness')) + ')');
      if (used.hue) filters.push('hue-rotate(' + value('hue') + 'deg)');
      parts.push('filter: ' + filters.join(' ') + ' var(--image-look, ) var(--element-shadow, );');   // (an image's look stays too)
    }
    return parts.join(' ');
  }

  /** The keyframes of a definition, sorted, with a frame at 0 % and at 100 %. */
  function sortedKeyframes(definition) {
    const frames = (Array.isArray(definition.keyframes) ? definition.keyframes : []).filter(frame => frame && typeof frame === 'object')
      .map(frame => Object.assign({}, frame, { at: clamp(Number(frame.at) || 0, 0, 100) })).sort((a, b) => a.at - b.at);
    if (!frames.length || frames[0].at > 0) frames.unshift(Object.assign({}, frames[0] || {}, { at: 0 }));
    if (frames[frames.length - 1].at < 100) frames.push(Object.assign({}, frames[frames.length - 1], { at: 100 }));
    return frames;
  }

  /** All animations of the block as CSS. */
  function animationCss(definitions) {
    let css = '';
    Object.keys(definitions || {}).forEach((rawName, index) => {
      const name = animationName(rawName) + '-' + index;   // a unique keyframes name, also for names that only differ in case
      const definition = definitions[rawName];
      if (!name || !definition || typeof definition !== 'object') return;
      const frames = sortedKeyframes(definition);
      const used = Object.assign(usedProperties(frames), { origin: originShift(definition.origin) });
      const repeat = definition.repeat === 'infinite' ? 'infinite' : Math.max(1, Math.round(Number(definition.repeat) || 1));
      const timing = Math.max(0, Number(definition.duration) || 800) + 'ms ' + (EASINGS[definition.easing] || EASINGS['ease-out']) + ' ' +
        Math.max(0, Number(definition.delay) || 0) + 'ms ' + repeat + ' ' + (definition.alternate ? 'alternate' : 'normal') + ' both';
      const selector = '[data-animation="' + String(rawName).replace(/["\\\n]/g, character => '\\' + character.charCodeAt(0).toString(16) + ' ') + '"]';   // the name exactly as the elements write it
      if (used.origin) css += '.scene ' + selector + ' { transform-origin: 50% 50% !important; }\n';   // its turning point counts from the middle (never a flip effect's or the slide's own)
      const easeOf = frame => { const easing = segmentEasing(frame.ease); return easing ? ' animation-timing-function: ' + easing + ';' : ''; };   // from this keyframe to the next
      css += '@keyframes deck-' + name + ' {' + frames.map(frame => ' ' + frame.at + '% { ' + keyframeCss(frame, used) + easeOf(frame) + ' }').join('') + ' }\n';
      if (definition.trigger === 'click') {
        // before its click the element looks like the first keyframe; the click plays the animation
        // before its click the element looks like the first keyframe, in full (also an animation that only moves stays visible)
        css += '.scene ' + selector + '[data-reveal-step] { transition: none; ' + keyframeCss(frames[0], Object.assign({}, used, { opacity: true, transform: true })) + ' }\n';
        css += '.scene ' + selector + '[data-reveal-step].is-revealed { animation: deck-' + name + ' ' + timing + '; }\n';
      } else {
        css += '.scene.is-visible ' + selector + ' { animation: deck-' + name + ' ' + timing + '; }\n';
      }
      // still copies (preview, Slides drawer, print, editor) show the last keyframe
      const finalFrame = frames[frames.length - 1];
      const endsHidden = definition.trigger === 'click' && used.opacity && Number(finalFrame.opacity) < 0.12;
      const lastFrame = keyframeCss(endsHidden ? Object.assign({}, finalFrame, { opacity: 0.12 }) : finalFrame, used);   // an Out on a click: faint in still copies
      if (lastFrame) css += '.still-slide ' + selector + ':not(.is-previewing) { ' + lastFrame.replace(/;/g, ' !important;') + ' }\n';
    });
    return css;
  }

  const customAnimations = {
    /** The definitions in the file. */
    definitions() {
      const block = byId('deckAnimations');
      const data = parseJsonOr(block && block.textContent, {});
      return data && typeof data === 'object' ? data : {};
    },
    /** Puts the CSS of the animations on the page (at start-up). */
    apply(definitions) {
      let style = byId('deckAnimationStyles');
      if (!style) {
        style = document.createElement('style');
        style.id = 'deckAnimationStyles';
        document.body.appendChild(style);   // after the main CSS, so these rules win a tie
      }
      style.textContent = animationCss(definitions || this.definitions());
    },
  };

  /* ---- Text by word, letter or line (data-split="word" | "letter" | "line") ----
     Each word (or letter) gets a span of its own with its number (--i), so the CSS (section 6) lets them rise in one
     after another, --split-stagger apart. By line: the words of one line share their number (numberLines; again
     when the slide comes on, as the lines may have changed). data-split-effect: how each part comes in (CSS);
     data-split-order: which part first (reverse, middle, edges or random: see splitOrder). Done when the page opens (and on the editor's playing copy); the file keeps
     the plain text. Screen readers read the whole text (aria-label). */
  function splitText(element) {
    if (!element || element.splitParts) return;
    const byLetter = element.getAttribute('data-split') === 'letter';
    // letters as a reader sees them: an accent or an emoji with its skin tone or flag stays one letter
    const letters = typeof Intl !== 'undefined' && Intl.Segmenter ? (word => Array.from(new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(word), piece => piece.segment)) : (word => Array.from(word));
    const part = (text, index) => {
      const span = document.createElement('span');
      span.className = 'split-part';
      span.textContent = text;
      span.style.setProperty('--i', index);
      span.setAttribute('aria-hidden', 'true');
      return span;
    };
    element.splitLabel = !element.hasAttribute('aria-label');   // our own label: removed again by unsplitText
    if (element.splitLabel) element.setAttribute('aria-label', element.textContent.replace(/\s+/g, ' ').trim());
    // the text pieces, and a counted number as one piece (it counts inside its part, so it rises with its words)
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, { acceptNode: node =>
      (node.nodeType === Node.ELEMENT_NODE ? (node.matches('.count-up') ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP) : node.parentElement.closest('.count-up') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) });
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    let index = 0;
    element.splitParts = [];   // per text node: the node itself (kept, so whoever holds it can still change it) and its parts
    nodes.forEach(node => {
      if (node.nodeType === Node.ELEMENT_NODE) {   // a counted number: wrapped whole in a part of its own
        const holder = part('', index++);
        node.replaceWith(holder);
        holder.appendChild(node);
        element.splitParts.push({ node, parts: [holder] });
        return;
      }
      const parts = [];
      node.nodeValue.split(/(\s+)/).forEach(piece => {
        if (!piece) return;
        if (/^\s+$/.test(piece)) { parts.push(document.createTextNode(piece)); return; }
        if (!byLetter) { parts.push(part(piece, index++)); return; }
        const word = document.createElement('span');   // a word never breaks between its letters
        word.className = 'split-word';
        word.setAttribute('aria-hidden', 'true');
        letters(piece).forEach(letter => word.appendChild(part(letter, index++)));
        parts.push(word);
      });
      node.splitHost = element;
      node.replaceWith(...parts);
      element.splitParts.push({ node, parts });
    });
    if (element.getAttribute('data-split') === 'line') numberLines(element);
    else if (element.hasAttribute('data-split-order')) {
      const parts = Array.from(element.querySelectorAll('.split-part'));
      splitOrder(element, parts.map((part, index) => index)).forEach((number, index) => parts[index].style.setProperty('--i', number));
    }
    if (element.getAttribute('data-split') !== 'line') markCaretParts(Array.from(element.querySelectorAll('.split-part')));
  }
  /** Typed with a cursor: of the parts that come in together (one line, or two from the middle), only the last one shows the cursor. */
  function markCaretParts(parts) {
    const last = new Map();
    parts.forEach(part => { part.classList.remove('split-caret-part'); last.set(part.style.getPropertyValue('--i'), part); });
    last.forEach(part => part.classList.add('split-caret-part'));
  }
  /** data-split-order: the numbers 0, 1, 2 … (in reading order) as the order the parts come in.
      reverse: the last one first; middle: from the middle out (two at a time); edges: from both ends in;
      random: shuffled, the same way every time (from the text itself: the audience and the presenter's preview agree). */
  function splitOrder(element, numbers) {
    const how = element.getAttribute('data-split-order');
    const count = numbers.length ? Math.max(...numbers) + 1 : 0;
    if (!how || count < 2) return numbers;
    const fromMiddle = number => Math.floor(Math.abs(2 * number - (count - 1)) / 2);   // 0 in the middle
    let map;
    if (how === 'reverse') map = number => count - 1 - number;
    else if (how === 'middle') map = fromMiddle;
    else if (how === 'edges') map = number => fromMiddle(0) - fromMiddle(number);
    else if (how === 'random') {
      let seed = 0;
      for (const character of element.textContent.replace(/\s+/g, ' ').trim()) seed = (seed * 31 + character.charCodeAt(0)) >>> 0;
      const next = () => { seed = (seed + 0x6D2B79F5) >>> 0; let value = Math.imul(seed ^ (seed >>> 15), 1 | seed); value ^= value + Math.imul(value ^ (value >>> 7), 61 | value); return ((value ^ (value >>> 14)) >>> 0) / 4294967296; };
      const shuffled = Array.from({ length: count }, (unused, index) => index);
      for (let index = count - 1; index > 0; index--) { const other = Math.floor(next() * (index + 1)); [shuffled[index], shuffled[other]] = [shuffled[other], shuffled[index]]; }
      map = number => shuffled[number];
    } else return numbers;
    return numbers.map(map);
  }
  /** By line: each word gets the number of its line (a word lower than the bottom of the line so far starts the next one). */
  function numberLines(element) {
    const parts = Array.from(element.querySelectorAll('.split-part'));
    if (!parts.length || !element.getClientRects().length) return;   // not laid out (yet): numbered when its slide comes on
    // the top of a word in the text's own frame (a word inside a positioned span counts from that span: added up)
    const ends = new Set([element, element.offsetParent]);
    const topOf = part => { let top = 0; for (let node = part; node && !ends.has(node); node = node.offsetParent) top += node.offsetTop; return top; };
    let line = -1, bottom = -Infinity, lineTop = Infinity;
    const lines = parts.map(part => {
      const top = topOf(part);
      // lower than the line so far: the next line; higher than its top: the next column (Text columns) starts
      if (top >= bottom - 1 || top < lineTop - part.offsetHeight / 2) { line++; bottom = top + part.offsetHeight; lineTop = top; }
      else bottom = Math.max(bottom, top + part.offsetHeight);
      return line;
    });
    splitOrder(element, lines).forEach((number, index) => parts[index].style.setProperty('--i', number));
    markCaretParts(parts);
  }
  /** Puts the original text back (before a change of the text, and in every copy the editor saves). */
  function unsplitText(element) {
    if (element && element.splitParts) {
      element.splitParts.forEach(({ node, parts }) => {
        if (!parts.length || !parts[0].parentNode) return;
        parts[0].before(node);
        parts.forEach(piece => piece.remove());
      });
      element.splitParts = null;
      if (element.splitLabel) element.removeAttribute('aria-label');
      return;
    }
    // a copy (cloned: without the kept nodes): its parts become plain text again
    if (!element || !element.querySelector('.split-part')) return;
    element.querySelectorAll('.split-word').forEach(word => word.replaceWith(word.textContent));
    element.querySelectorAll('.split-part').forEach(piece => piece.replaceWith(...piece.childNodes));   // (a counted number in a part stays itself)
    element.normalize();
    if (element.hasAttribute('data-split')) element.removeAttribute('aria-label');
  }

  /* ---- A footer on every slide (data-footer on the deck: "number", "text" or "both"; data-footer-text) ----
     Written into each slide when the page opens (and on the editor's canvas), never into the file: a slide with
     data-no-footer has none. Still copies (print, the next-slide preview) are copies of these slides, so they have it too. */
  const slideFooter = {
    apply(scene, numberText, deckElement) {
      scene.querySelectorAll(':scope > .slide-footer').forEach(old => old.remove());
      const mode = deckElement.getAttribute('data-footer') || '';
      if (!['number', 'text', 'both'].includes(mode) || scene.hasAttribute('data-no-footer')) return;
      const text = (deckElement.getAttribute('data-footer-text') || '').trim();
      const footer = document.createElement('div');
      footer.className = 'slide-footer';
      footer.setAttribute('aria-hidden', 'true');
      footer.setAttribute('data-no-edit', '');
      footer.textContent = (mode === 'number' ? [numberText] : mode === 'text' ? [text] : [text, numberText]).filter(Boolean).join('  ·  ');
      scene.appendChild(footer);
    },
  };

  /* ---- A shape that draws itself in (data-draw, css/05): each line's length on the slide in --draw-length ----
     Its lines keep their thickness when the shape stretches (non-scaling stroke), so the dashes count in slide pixels:
     the length is worked out from points along the line, stretched like the shape. */
  function measureShapeDraw(shape) {
    const svg = shape.querySelector('svg');
    if (!svg) return;
    const flat = shape.classList.contains('icon-art');   // (an icon's lines scale with its drawing: their lengths count in its own units)
    const width = flat ? 1 : svg.clientWidth / 100, height = flat ? 1 : svg.clientHeight / 100;   // a shape's 100 x 100 drawing, stretched (the stage's own scale does not count)
    svg.querySelectorAll('rect, ellipse, circle, line, polyline, polygon, path').forEach(part => {
      if (typeof part.getTotalLength !== 'function') return;
      const total = part.getTotalLength(), steps = 64;
      let length = 0, before = part.getPointAtLength(0);
      for (let i = 1; i <= steps; i++) {
        const point = part.getPointAtLength(total * i / steps);
        length += Math.hypot((point.x - before.x) * width, (point.y - before.y) * height);
        before = point;
      }
      part.style.setProperty('--draw-length', Math.ceil(length + 2));
    });
  }

  /* ---- A progress line (data-progress-line="top" or "bottom" on the deck) ----
     A thin bar along the stage that grows with every slide of the talk (none on the backup slides). It is made when the page
     opens, never written into the file. */
  const progressLine = {
    bar: null,
    init() {
      if (!['top', 'bottom'].includes(deck.getAttribute('data-progress-line'))) return;
      this.bar = document.createElement('div');
      this.bar.className = 'deck-progress';
      this.bar.setAttribute('aria-hidden', 'true');
      stage.insertBefore(this.bar, stage.querySelector(':scope > .spotlight'));   // (under the spotlight: it dims with the slide)
    },
    show(scene) {
      if (!this.bar) return;
      const index = scenes.indexOf(scene);
      this.bar.hidden = index < 0 || isBackupSlide(index) || talkRoutes.isLeftOut(index);
      if (!this.bar.hidden) this.bar.style.setProperty('--deck-progress', String((talkPosition(index) + 1) / talkLength()));   // (along the route when one is chosen)
    },
  };

  /* ---- The list the navigation uses ---- */
  /* ---- Effects (.fx-*): components with a small script of their own ------------------------------
     Each effect is one object in the list `effects`, found by its CSS selector. Every method is optional:
       build(element)                    at start-up and after a text change: read the texts, add the run-time parts
                                         (each marked data-fx-runtime: never saved, removed before the next build)
       enter(element, scene, info)       the slide comes on screen; info = { showEndState, reduced }
       step(element, step, scene, info)  a click of the slide (also right after enter: step 0, or its last after Back)
       leave(element, scene)             the slide goes: stop timers, back to the start
       still(element)                    a still copy (preview, Slides drawer, print, editor thumbnails): the end state
       first(element)                    optional: the same copy at its start, before the first click (Save slides as pictures › At the start).
                                         Without it, an effect that has step shows what the live slide shows after enter and click 0.
                                         A still copy at a click in between (applyCueState) runs enter and step as Back does, no leave.
                                         still, first and step must show what the live effect shows once settled (cue_parity.mjs)
       message(element, data)            data the same element sent with effectSend(element, data) in the other window
                                         (a drag, a scratch: what only one window saw)
       canvasDrawing: true               the editor's canvas shows the drawing its build makes (as in the thumbnails), never
                                         saved, so the place on the slide can be judged (gauge, donut, heatmap, wheel, waffle)
       canvasFlags: ['fx-name']          with canvasDrawing: classes its build puts on the effect element itself (a layout count such
                                         as "nine periods or more", for CSS that would else need :has()); the canvas copies them
                                         from the still copy and cleanCopy removes them
       settled(element)                  false while it still plays (render_check waits; see deckSettled)
       adjust: { read(element), write(element, value), min, max, step, label }
                                         a number the presenter can change on the slide while presenting (− and + or
                                         typing): not saved; the other window follows
       settings, hint                    fields for the editor's Element tab (Effect section): see EFFECT SETTINGS
                                         after EFFECTS END
       target(element), cue              what it shows in a few words ("1,284") and the ui key of what its click does
                                         ("rolls the number to {target}"), for an effect that waits for a click: an
                                         empty click item inside it starts it (see effectWaitingFor)
     The live element gets class fx-live: its CSS plays only under .fx-live. A still copy is built again from scratch,
     then loses fx-live and the − + bar. The editor's canvas never runs effects: it shows the HTML as written (with the
     still drawing of a canvasDrawing effect).
     enter comes before the first step; info.showEndState is true when the slide came with Back.
     Rules: the HTML as written (no script) already shows the end state, so the editor and thumbnails look right; the
     script never changes or removes the texts the author wrote (the editor and the Texts drawer still find them). */
  const effects = [];

  /** Every [effect, element] pair inside `container`. */
  function effectsIn(container) {
    const found = [];
    effects.forEach(effect => container.querySelectorAll(effect.selector).forEach(element => found.push([effect, element])));
    return found;
  }
  /** Calls `method` of every effect inside `container` with (element, ...args); an error is reported, the rest runs. */
  function runEffects(container, method, ...args) {
    effectsIn(container).forEach(([effect, element]) => {
      if (method === 'build') {   // (the live slides only; still copies: stillEffects)
        element.querySelectorAll('[data-fx-runtime]').forEach(part => part.remove());
        element.classList.add('fx-live');   // the CSS plays the effect only on .fx-live: without it, the end state
        if (effect.adjust) runSafely('effect ' + effect.name + ' (adjust)', () => adjustableValues.attach(effect, element));
      }
      if (typeof effect[method] === 'function') runSafely('effect ' + effect.name + ' (' + method + ')', () => effect[method](element, ...args));
    });
  }
  /* ---- Effects that wait for a click: an empty click item inside the effect (a data-reveal-step with no text, e.g. the
     odometer's fx-odometer-start, the wheel's wheel-spin) is the click that starts it. The presenter view's next-click hint
     says so ("waits for your click"), and the editor's hint label names the click; the audience sees nothing of it. ---- */
  /** The empty click items of an effect element (its triggers). */
  function effectTriggers(element) {
    return Array.from(element.querySelectorAll('[data-reveal-step]')).filter(item => !item.children.length && !item.textContent.trim());
  }
  /** The effect that click `step` of the slide starts, as [effect, element], or null. */
  function effectWaitingFor(scene, step) {
    return effectsIn(scene).find(([effect, element]) => effect.step && effectTriggers(element).some(item => revealStepOf(item) === step)) || null;
  }
  /** The first click an effect element waits for, or 0 when it plays by itself. */
  function effectFirstClick(effect, element) {
    const steps = effect.step ? effectTriggers(element).map(revealStepOf).filter(step => step > 0) : [];
    return steps.length ? Math.min(...steps) : 0;
  }
  /** An effect's name as people read it ("Split flap"). */
  function effectTitle(effect) { return effect.name.replace(/-/g, ' ').replace(/^./, letter => letter.toUpperCase()); }
  /** What an effect shows, in a few words (its target(), e.g. the odometer's "1,284"), or ''. */
  function effectTarget(effect, element) {
    const text = effect.target ? runSafely('effect ' + effect.name + ' (target)', () => effect.target(element), '') : '';
    const clean = String(text || '').replace(/\s+/g, ' ').trim();
    return clean.length > 24 ? clean.slice(0, 23) + '…' : clean;
  }

  /** A still copy: each effect built again from scratch, before the click items it makes get their state (a copy of a live slide has the run-time parts of its live build). */
  function rebuildEffects(copy) {
    effectsIn(copy).forEach(([effect, element]) => {
      element.querySelectorAll('[data-fx-runtime]').forEach(part => part.remove());
      element.classList.remove('fx-live');
      if (effect.build) runSafely('effect ' + effect.name + ' (build)', () => effect.build(element));
      element.removeAttribute('data-fx-adjustable');
      element.querySelectorAll('.fx-adjust').forEach(bar => bar.remove());
    });
  }
  /** A still copy's effects (built by rebuildEffects), in their state at click `step`
      (applyCueState calls this). No step: the end state (effect.still). Step 0 or less: the start (effect.first, else the live start: enter and click 0,
      without motion; leave() then stops what it started). A click in between: the state Back shows at that click (enter, step), else the end state. */
  function stillEffects(copy, step) {
    const total = stepsOf(copy), start = step !== undefined && step <= 0, atEnd = step === undefined || step >= total;
    effectsIn(copy).forEach(([effect, element]) => {
      if (!atEnd) element.classList.add('fx-live');   // (a click still to come: the CSS that keeps its items back plays only under it)
      if (start && effect.first) runSafely('effect ' + effect.name + ' (first)', () => effect.first(element));
      else if ((start || !atEnd) && effect.step) {
        element.classList.add('fx-live');
        const mid = !start;   // (a click in between: arrives at once, as with Back, and stays; the start is played without motion, then left)
        runSafely('effect ' + effect.name + ' (step)', () => { if (effect.enter) effect.enter(element, copy, effectInfo(mid)); effect.step(element, Math.max(0, step), copy, { showEndState: mid, reduced: mid }); });
        if (effect.leave && !mid) runSafely('effect ' + effect.name + ' (start, leave)', () => effect.leave(element, copy));
      }
      else if (effect.still) runSafely('effect ' + effect.name + ' (still)', () => effect.still(element));
    });
  }
  /** Sends `data` to the same effect element in the other window (its effect's message() gets it). */
  function effectSend(element, data) {
    const scene = element.closest('section.scene');
    if (!scene) return;
    const index = effectsIn(scene).findIndex(([, other]) => other === element);
    sendToPeer('fx-message', { slideName: scene.dataset.name, index, data });
  }
  /** A message for an effect from the other window. */
  function receiveEffectMessage(payload) {
    const scene = scenes.find(item => item.dataset.name === payload.slideName);
    const pair = scene && effectsIn(scene)[payload.index];
    if (pair && pair[0].message) runSafely('effect ' + pair[0].name + ' (message)', () => pair[0].message(pair[1], payload.data));
  }
  /** The info every enter and step gets. */
  function effectInfo(showEndState) { return { showEndState: !!showEndState, reduced: motion.reduced }; }

  /* ---- Settled: has the shown slide stopped moving? (for checking tools: render_check waits for it before its picture) ----
     window.__deckSettled() is true when no finite animation or transition runs on the shown slide (endless ones do not
     count), every number has counted up, no effect still plays, no decoration beside the slide (confetti, slideDecoration)
     is planned or on screen for this visit and the slide's own script is not busy. An effect tells
     with its settled(el) when it has one; otherwise it is still playing while its el._fx has a frame loop (raf), a spin,
     a message on its way (pending) or a run (running). window.__deckBusy() is true when the slide's own script still
     plays and takes the next Next (the flow): a check presses Next there, as a presenter would. */
  function deckBusy() {
    const scene = currentScene();
    const behaviour = scene && behaviourOf(scene);
    return !!(behaviour && typeof behaviour.busy === 'function' && runSafely(slideLabel(scene, 'busy'), () => behaviour.busy(scene), false));
  }
  /** Decoration that lives beside the slide, not in it (the confetti layer on the stage), tracked per slide visit for
      deckSettled. Policy: a burst that is planned (pending) or on screen (a layer) counts as moving until it has run its
      course, but never longer than CAP_MS past its own length (a stuck one cannot hold a check up); a decoration that
      loops without end (continuous: true) never counts, like an endless animation in the slide; a new visit of the
      slide (enterScene) forgets what the earlier one planned. */
  const slideDecoration = {
    CAP_MS: 4000,
    visit: 0,
    entries: new Set(),   // { visit, until, layer }
    /** A slide comes on: what an earlier visit planned no longer counts. */
    newVisit() { this.visit++; this.entries.clear(); },
    /** Something is planned or shown for `ms` (a burst waiting for its moment, or a layer on screen); returns its entry. */
    track(ms, layer, continuous) {
      if (continuous) return null;
      const entry = { visit: this.visit, until: performance.now() + ms + this.CAP_MS, layer: layer || null };
      this.entries.add(entry);
      return entry;
    },
    /** It has started, or it was cancelled: no longer waited for. */
    release(entry) { if (entry) this.entries.delete(entry); },
    /** True while a decoration of this visit is planned or still on screen (and inside its cap). */
    busy() {
      const now = performance.now();
      let busy = false;
      this.entries.forEach(entry => {
        if (entry.visit !== this.visit || now > entry.until || (entry.layer && !entry.layer.isConnected)) this.entries.delete(entry);
        else busy = true;
      });
      return busy;
    },
  };
  /** True when this effect element has finished playing (see above). */
  function effectSettled(effect, element) {
    if (typeof effect.settled === 'function') return runSafely('effect ' + effect.name + ' (settled)', () => effect.settled(element), true) !== false;
    const fx = element._fx;
    return !fx || !(fx.raf || fx.spinning || fx.pending || fx.running);
  }
  const SLOW_DRIFT_MS = 12000;
  function deckSettled() {
    const scene = currentScene();
    if (!scene) return true;
    if (deckBusy() || slideDecoration.busy()) return false;   // (a slide script still plays, or decoration beside the slide: confetti)
    // (a slow drift that ends more than SLOW_DRIFT_MS after it starts, such as a picture's slow zoom or a mock page that
    // scrolls slowly, is the slide as people see it: not counted)
    const moving = document.getAnimations().some(animation => animation.playState === 'running' && animation.effect && animation.effect.target &&
      scene.contains(animation.effect.target) && Number.isFinite(animation.effect.getComputedTiming().endTime) && animation.effect.getComputedTiming().endTime <= SLOW_DRIFT_MS);
    if (moving) return false;
    const counting = Array.from(scene.querySelectorAll('.count-up:not([data-count-style="roll"])')).some(number => {
      if (!number.getClientRects().length || number.closest('[data-reveal-step]:not(.is-revealed)')) return false;   // (out of sight, or waiting for its click)
      const target = parseFloat(number.dataset.to);
      return Number.isFinite(target) && number.textContent !== countUpText(number, target);
    });
    return !counting && effectsIn(scene).every(([effect, element]) => effectSettled(effect, element));
  }
  window.__deckSettled = deckSettled;
  window.__deckBusy = deckBusy;
  /** This run of the presentation: a word of its own (each time the file opens), which the audience window takes over
      from the presenter's snapshot (section 5), so a wheel lands on other names next time and on the same in both windows. */
  const runSeed = { value: Math.random().toString(36).slice(2, 10) };
  /** A random number from 0 to 1 that is the same in both windows for the same seed (a text and a count). */
  function seededRandom(seed) {
    let hash = 2166136261;
    for (const character of String(seed)) { hash ^= character.charCodeAt(0); hash = Math.imul(hash, 16777619); }
    hash += 0x6D2B79F5;
    let mixed = Math.imul(hash ^ (hash >>> 15), 1 | hash);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  }

  /* ---- Adjustable values: − and + on a number while presenting (the effect's adjust) ---------------------------
     Hover the number: a small bar shows − value +. Click the value to type one. The change is not saved in the file;
     the other window gets it as the message fx-value. */
  const adjustableValues = {
    changed: new Map(),   // 'slide|index' -> value: every number changed in this window, sent again to a new audience window
    /** Adds the bar to an element of an effect with `adjust`. */
    attach(effect, element) {
      const adjust = effect.adjust;
      element.setAttribute('data-fx-adjustable', '');
      const bar = document.createElement('span');
      bar.className = 'fx-adjust';
      bar.setAttribute('data-fx-runtime', '');
      bar.innerHTML = '<button type="button" data-fx-change="-1">−</button><input type="number" inputmode="numeric"><button type="button" data-fx-change="1">+</button>';
      const input = bar.querySelector('input');
      input.min = adjust.min; input.max = adjust.max; input.step = adjust.step || 1;
      input.setAttribute('aria-label', adjust.label || ui('fx.adjust'));
      input.value = adjust.read(element);
      const apply = value => {
        const clean = clamp(Number(value), adjust.min, adjust.max);
        if (!Number.isFinite(clean)) { input.value = adjust.read(element); return; }
        this.set(effect, element, clean, true);
      };
      bar.addEventListener('click', event => {
        event.stopPropagation();
        const button = event.target.closest('[data-fx-change]');
        if (button) apply(Number(adjust.read(element)) + Number(button.dataset.fxChange) * (adjust.step || 1));
      });
      ['pointerdown', 'touchend', 'dblclick'].forEach(type => bar.addEventListener(type, event => event.stopPropagation()));
      input.addEventListener('keydown', event => {   // typing here never changes slides
        event.stopPropagation();
        if (event.key === 'Enter' || event.key === 'Escape') { if (event.key === 'Enter') apply(input.value); input.blur(); }
      });
      input.addEventListener('change', () => apply(input.value));
      element.appendChild(bar);
    },
    /** Sets the value, starts the effect again from the beginning of the slide's clicks, and tells the other window. */
    set(effect, element, value, fromHere) {
      effect.adjust.write(element, value);
      const input = element.querySelector(':scope > .fx-adjust input');
      if (input) input.value = effect.adjust.read(element);
      const scene = element.closest('section.scene');
      if (scene && scene.classList.contains('is-active')) {
        if (effect.leave) runSafely('effect ' + effect.name + ' (leave)', () => effect.leave(element, scene));
        if (effect.enter) runSafely('effect ' + effect.name + ' (enter)', () => effect.enter(element, scene, effectInfo(false)));
        if (effect.step) runSafely('effect ' + effect.name + ' (step)', () => effect.step(element, state.step, scene, effectInfo(false)));
      }
      if (!scene) return;
      const index = effectsIn(scene).filter(([other]) => other.adjust).findIndex(([, other]) => other === element);
      this.changed.set(scene.dataset.name + '|' + index, value);
      if (fromHere) sendToPeer('fx-value', { slideName: scene.dataset.name, index, value });
    },
    /** The other window changed a value. */
    receive(payload) {
      const scene = scenes.find(item => item.dataset.name === payload.slideName);
      if (!scene) return;
      const pair = effectsIn(scene).filter(([effect]) => effect.adjust)[payload.index];
      if (pair) this.set(pair[0], pair[1], payload.value, false);
    },
    /** Every number changed in this window ({ slideName, index, value }), for a new audience window (the snapshot). */
    changedList() {
      return Array.from(this.changed, ([key, value]) => {
        const cut = key.lastIndexOf('|');
        return { slideName: key.slice(0, cut), index: Number(key.slice(cut + 1)), value };
      });
    },
  };

