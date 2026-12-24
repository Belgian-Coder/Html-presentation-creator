//@ Section 7: the chart component (bars, lines, ring, gridlines, labels) and the hover tooltip.
//@ uses: parseChartNumber, chartGroupFor, ui, chartCleanColour, chartCellText, revealStepOf, escapeHtml, chartShown, chartNiceMax, chartTargetSvg, chartLabelBox, chartNotesDraw, percentText, chartTargetText, drawMultiChart, chartGroupAdd, chartAxisWord, chartZeroTicks, chartAmount, slideText (from 07-chart-helpers, 04-texts, 07-components-charts-4, 07-components-charts-3, 03-helpers, 07-components-charts-2, 05b-numbers, 04b-languages, 07-components-charts-multi)
//@ where: shared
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
      const values = Array.from(cells).slice(1).map(cell => ({ valueText: cell.textContent.trim(), value: parseChartNumber(cell.textContent), note: cell.getAttribute('data-note') || '', noteStep: Math.max(0, parseInt(cell.getAttribute('data-note-step'), 10) || 0), ...(cell.hasAttribute('lang') ? { noteLang: cell.getAttribute('lang') } : {}) }));
      if (!values.length) values.push({ valueText: '0', value: 0 });
      return { label: cells[0] ? cells[0].textContent.trim() : '', valueText: values[0].valueText, value: values[0].value, values, highlight: row.classList.contains('is-highlight') };
    }).filter(row => row.label || row.valueText);
    const count = Math.max(1, ...rows.map(row => row.values.length));
    rows.forEach(row => { while (row.values.length < count) row.values.push({ valueText: '', value: 0, note: '', noteStep: 0 }); });   // (a short row: its missing cells are empty ones)
    const decimals = [];   // (one series: its labels with the same decimals, "12,0" beside "12,5")
    rows.forEach(row => row.values.forEach((item, s) => { decimals[s] = Math.max(decimals[s] || 0, chartTextDecimals(item.valueText)); }));
    rows.forEach(row => { row.values.forEach((item, s) => { item.decimals = decimals[s]; }); row.decimals = decimals[0]; });
    chartGroupFor([].concat(...rows.map(row => row.values)).map(item => ({ value: item.value, text: item.valueText })));
    return rows;
  }
  /** The series of a table (one per value column): { name, highlight, colour, focus, takeaway } from the header row (class is-highlight, data-colour, data-focus-step and data-takeaway on a header cell), "Series 2" when there is none. */
  function chartSeriesOf(figure, rows) {
    const head = Array.from(figure.querySelectorAll('table tr')).find(chartHeaderRow);
    const cells = head ? Array.from(head.querySelectorAll('th')) : [];
    const count = Math.max(1, ...rows.map(row => row.values.length));
    return Array.from({ length: count }, (x, s) => ({ name: cells[s + 1] ? cells[s + 1].textContent.trim() : slideText('chart.seriesName', { n: s + 1 }), highlight: !!cells[s + 1] && cells[s + 1].classList.contains('is-highlight'), colour: cells[s + 1] ? chartCleanColour(cells[s + 1].getAttribute('data-colour')) : '', ...chartFocusOf(cells[s + 1]) }));
  }
  /** A series' story highlight: { focus (the click that brings it forward, null for none), takeaway (the words of its callout) } from data-focus-step and data-takeaway on its header cell. */
  function chartFocusOf(cell) {
    const step = cell ? parseInt(cell.getAttribute('data-focus-step'), 10) : NaN;
    return { focus: Number.isFinite(step) && step >= 0 ? step : null, takeaway: Number.isFinite(step) ? (cell.getAttribute('data-takeaway') || '').trim() : '' };
  }
  /** The text of the editor's Rows field: "label: value" per line (a * before a highlighted row); with several series a header line "| Ours | *Rival" (a * highlights a series) and "label | 12 | 9" per row. */
  function chartRowsText(figure) {
    const rows = chartRowsOf(figure), series = chartSeriesOf(figure, rows);
    if (series.length < 2) return rows.map(row => (row.highlight ? '*' : '') + chartEscape(row.label, true) + ': ' + chartCellText(row.values[0])).join('\n');
    const head = Array.from(figure.querySelectorAll('table tr')).find(chartHeaderRow), corner = head ? head.querySelector('th').textContent.trim() : '';
    const focus = item => (item.focus === null ? '' : ' [' + item.takeaway.replace(/[[\]|@]/g, ' ').trim() + ' @' + item.focus + ']');   // (a story highlight: "Ours [Ahead on every test @2]")
    return [[chartEscape(corner)].concat(series.map(item => (item.highlight ? '*' : '') + chartEscape(item.name, true) + focus(item))).join(' | ').trim()].concat(rows.map(row => [chartEscape(row.label)].concat(row.values.map(chartCellText)).join(' | '))).join('\n');
  }
  /** The last click a chart uses: its series or story states (one per click, from its own click), or a callout that comes later. */
  function chartSeriesLastStep(figure) {
    const cells = Math.max(0, ...Array.from(figure.querySelectorAll('table tr')).map(row => row.cells.length));
    const grows = figure.hasAttribute('data-reveal-series') || figure.hasAttribute('data-story');
    const notes = Array.from(figure.querySelectorAll('[data-note-step], [data-focus-step]')).map(cell => parseInt(cell.getAttribute('data-note-step') || cell.getAttribute('data-focus-step'), 10) || 0);
    return Math.max(revealStepOf(figure) + (grows ? Math.max(0, cells - 2) : 0), ...notes);
  }


  /* ---- Chart labels ----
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
    figure.lastElementChild.setAttribute('preserveAspectRatio', 'xMinYMin meet');   // (squeezed by a long title: it keeps the left edge of the column)
  }
  /** The text of a bar's hover tooltip ("Q4: 92%"). */
  function chartTip(row, unit, extra) { return ' data-tip="' + escapeHtml(labelValue(row.label, chartShown(row, unit) + (extra || ''))) + '"'; }
  /** Round marks for a value axis from `min` (0 or less) to `max`: { low, high, list }, steps of 1, 2, 2.5 or 5 times a power of ten (about four of them); the axis always holds 0. */
  function chartTicks(min, max) {
    const top = Math.max(max, 0) > min ? Math.max(max, 0) : min + 1, step = chartNiceMax((top - min) / 4);
    const tiny = min < 0 && -min < step * .3 && top > step, low = tiny ? 0 : Math.floor(min / step + 1e-9), high = Math.ceil(top / step - 1e-9), list = [];
    if (!Number.isSafeInteger(low) || !Number.isSafeInteger(high) || high - low > 100) return { low: min, high: top, list: [min, top] };   // (values a hair apart: never a loop that does not end)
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
    const goal = chartOneTarget(figure, unit), reach = (goal ? [goal.value] : []).concat(chartAxisTop(figure));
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
      svg += '<text class="chart-value is-riding ' + (negative ? 'is-end' : 'is-start') + highlight + '" style="--i:' + i + '; --ride-x:' + (negative ? barWidth : -barWidth).toFixed(1) + 'px" x="' + (negative ? barX - 12 : barX + barWidth + 12).toFixed(1) + '" y="' + (middle + 10).toFixed(1) + '">' + escapeHtml(shown[i]) + '</text>';
      avoid.push({ x: barX, y: middle - barHeight / 2, w: barWidth, h: barHeight });
      anchors.push({ i, s: 0, x: barX + (negative ? 0 : barWidth), y: middle, box: chartLabelBox(figure, shown[i], valueSize, negative ? barX - 12 - chartTextWidth(shown[i], valueSize, figure) : barX + barWidth + 12, middle, 'right') });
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
        '<text class="chart-label chart-legend' + (negative ? ' is-negative' : '') + '" x="' + (svgHeight + 82) + '" y="' + y + '">' + escapeHtml(row.label) + ' · ' + escapeHtml(shown) + (negative ? ' (' + escapeHtml(slideText('chart.negativeNotShown')) + ')' : shown.trim().endsWith('%') ? '' : ' (' + percent + ')') + '</text>';
      angle = end;
    });
    chartShow(figure, svg + '</svg>');
  }

  /** Bars or a line from the table: dashed gridlines with their numbers at the left edge (left out when a number would meet the first bar), a zero line where 0 is, values above the marks. */
  /** The chart's unit (data-unit), left out when the values carry their own sign ("34 €", "$34", "60%"). */
  function chartUnitOf(figure, rows) { return rows.some(row => row.values.some(value => /[%$€£¥]/.test(value.valueText))) ? '' : figure.getAttribute('data-unit') || ''; }
  /** The written number that shows what unit a chart counts in: without a data-unit the first one with a sign ("€120" after an empty or "0" cell), else the first that is not zero ("approx 60" further on changes nothing). */
  function chartSampleText(texts, unit) {
    const written = texts.filter(Boolean);
    return (!unit && written.find(text => /\d/.test(text) && /[%$\u20ac\u00a3\u00a5]/.test(text))) || written.find(text => /[1-9]/.test(text)) || written.find(text => /\d/.test(text)) || written[0] || '';
  }
  /** The axis end the author asked for (data-max, e.g. 20 for marks out of 20) as a list of one number, or none: the axis reaches at least that far. */
  function chartAxisTop(figure) {
    const top = parseFloat(figure.getAttribute('data-max'));
    return Number.isFinite(top) && top > 0 && figure.getAttribute('data-stack') !== 'percent' ? [top] : [];
  }
  /** The target of a one-series chart (data-target, data-target-label) as { value, text }, or null. */
  function chartOneTarget(figure, unit) {
    const value = parseFloat(figure.getAttribute('data-target')), label = (figure.getAttribute('data-target-label') || '').trim();
    if (!Number.isFinite(value) || figure.getAttribute('data-chart') === 'pie') return null;
    return { value, text: chartTargetText(label, value, chartSampleText(chartRowsOf(figure).map(row => row.valueText), unit), unit) };
  }
  /** Draws a chart from its table: the kind of data-chart (bars, horizontal bars, lines, a ring, several series or stacked), its labels and the hover tips. */
  function drawChart(figure) {
    const rows = chartRowsOf(figure);
    if (!rows.length) { const old = figure.querySelector('.chart-drawing'); if (old) old.remove(); return; }   // (a table without numbers: nothing to draw)
    const unit = chartUnitOf(figure, rows);
    const series = chartSeriesOf(figure, rows);
    if (series.length > 1 && figure.getAttribute('data-chart') !== 'pie') { drawMultiChart(figure, rows, series, unit, figure.getAttribute('data-chart') || 'bar'); return; }   // (several series: js 07 charts 2)
    const kind = { stacked: 'bar', hstacked: 'hbar', area: 'line' }[figure.getAttribute('data-chart')] || figure.getAttribute('data-chart');   // (one series: stacked is a bar chart, an area a line)
    if (kind === 'hbar') { drawHorizontalBars(figure, rows, unit); return; }   // (horizontal bars and the ring: their own layouts)
    if (kind === 'pie') { drawRing(figure, rows, unit); return; }
    const isLine = kind === 'line';
    const { width, height: baseHeight, labelSpace, valueSpace } = CHART_SIZE;
    const plotHeight = baseHeight - labelSpace - valueSpace;
    const goal = chartOneTarget(figure, unit), reach = (goal ? [goal.value] : []).concat(chartAxisTop(figure));
    const ticks = chartTicks(chartAxisStart(rows.map(row => row.value).concat(reach), isLine), Math.max(...rows.map(row => row.value), ...reach));   // (a signed domain, the zero line where 0 is; a narrow line starts near its lowest)
    const { low, high } = ticks;
    const sample = chartSampleText(rows.map(row => row.valueText), unit);
    chartGroupAdd([{ value: high, text: sample }]);
    const step = ticks.list.length > 1 ? ticks.list[1] - ticks.list[0] : 0;
    const valueTexts = rows.map(row => chartAxisWord(row, unit, high));   // (a value counted in k under an axis in millions says millions too)
    const tickTexts = chartZeroTicks(ticks.list.map(value => chartAmount(value, sample, unit, { post: 2, compact: true, step })), ticks.list);   // (the cells' own sign stays: "€ 1.2k", "40%"; k€ and mln are not shortened again, k€ steps up to M€)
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
      const ride = isLine ? '' : '; --ride-y:' + (row.value < 0 ? 0 : zeroY - top).toFixed(1) + 'px';   // (a bar's number rides its end up as it grows: css chart-ride)
      svg += '<text class="chart-value' + highlight + (isLine ? '' : ' is-riding') + '" style="--i:' + i + ride + (valueSize < 30 ? '; font-size:' + valueSize + 'px' : '') + '" x="' + centerX + '" y="' + ((row.value < 0 && !isLine ? zeroY : top) - 12) + '">' + escapeHtml(valueTexts[i]) + '</text>';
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
    drawing: null,   // (the chart drawing the pointer is on a tip element of: it dims the other bars through the class is-tip-hover)
    /** Marks the chart drawing `drawing` (or none) as the one whose bars dim except the one under the pointer. */
    dim(drawing) {
      if (drawing === this.drawing) return;
      if (this.drawing) this.drawing.classList.remove('is-tip-hover');
      this.drawing = drawing;
      if (drawing) drawing.classList.add('is-tip-hover');
    },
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
    hoverTip.dim(target ? target.closest('.chart-drawing') : null);
  });
  ['keydown', 'pointerdown'].forEach(type => document.addEventListener(type, () => { hoverTip.show(''); hoverTip.dim(null); }));   // (a key or a click may change the slide: the tip comes back with the next move)
