//@ Section 7: drawing charts with several series: grouped columns and lines (multiColumnScale, multiColumnSeries, multiColumnTarget), horizontal bars (drawMultiHBars) and drawMultiChart, which draws and shows the series of the click.
//@ uses: ui, clamp, escapeHtml, chartTextWidth, CHART_LABEL, CHART_SIZE, chartTicks, chartAxisTop, chartAxisStart, chartAxisWord, chartGroupAdd, chartZeroTicks, chartLabelLayout, chartGridSvg, chartLabelBox, chartLabelSvg, chartShow, chartNotesDraw, chartTakeawaysOf, chartStoryDraw, drawStackedBars, chartAmount, chartCrowded, chartDeltaSeries, chartHBarSize, chartLegendSvg, chartMultiSetup, chartSeriesLayers, chartSeriesStep, chartSpread, chartStagger, chartStepNow, chartTargetSvg, slideText (from 04-texts, 03-helpers, 07-components-charts, 07-chart-helpers, 07-components-charts-3, 07-components-charts-4, 07-components-charts-2, 04b-languages)
//@ where: shared
  /** The room of columns or lines with several series: the names at the line ends (`direct`, with their texts `endTexts`) or a legend, a margin for the axis numbers
      (`tickRoom`) and the right edge of the plot (`plotRight`, left of the end names and a bar chart's target label). */
  function chartColumnRooms(figure, setup, isLine, tickWidth, axisText) {
    const { rows, series } = setup, n = rows.length, count = series.length;
    const { width, height: baseHeight, labelSpace, valueSpace } = CHART_SIZE;
    const plotHeight = baseHeight - labelSpace - valueSpace;
    // lines are named at their end when the names fit beside the plot; otherwise (and for bars) a legend stands on top
    const endTexts = series.map((item, s) => item.name + (setup.labels === '' || setup.labels === 'last' ? ' ' + axisText(n - 1, s) : ''));
    const widest = Math.max(...endTexts.map(text => chartTextWidth(text, 22, figure)));
    const direct = isLine && widest <= 300 && count * 30 <= plotHeight;
    const endRoom0 = direct ? Math.max(0, Math.ceil((widest + 50 - width / (2 * n)) / (1 - 1 / (2 * n)))) : 0;   // (the names at the line ends take their room first; the axis numbers get what is left)
    const slot0 = (width - endRoom0) / n, cluster0 = Math.min(count * 72 + (count - 1) * 6, slot0 * .8), tickRoom = tickWidth <= slot0 / 2 - (isLine ? 16 : cluster0 / 2) - 8 ? 0 : Math.ceil(tickWidth) + 12;   // (the numbers of the axis that would not fit before the first column get a margin of their own: the plot starts right of it)
    const endRoom = direct ? Math.max(0, Math.ceil((widest + 50 - (width - tickRoom) / (2 * n)) / (1 - 1 / (2 * n)))) : 0;
    const targetRoom = setup.target !== null && !isLine ? Math.ceil(chartTextWidth(setup.targetText, 22, figure)) + 24 : 0;   // (bars: the target's label stands right of its line, never over the first bars)
    return { endTexts, direct, tickRoom, plotRight: width - tickRoom - endRoom - targetRoom };
  }
  /** Several series as columns or lines, step 1: the axis, the room around the plot, the sizes and which numbers show. */
  function multiColumnScale(figure, setup) {
    const { rows, series, kind } = setup, n = rows.length, count = series.length;
    const isLine = kind === 'line' || kind === 'area';
    const { width, height: baseHeight, labelSpace, valueSpace } = CHART_SIZE;
    const plotHeight = baseHeight - labelSpace - valueSpace;
    const all = rows.flatMap((row, i) => series.map((x, s) => setup.value(i, s)));
    const extra = (setup.target === null ? [] : [setup.target]).concat(chartAxisTop(figure));
    const { low, high, list } = chartTicks(chartAxisStart(extra.concat(all), isLine), Math.max(0, ...extra, ...all));
    const axisText = (i, s) => chartAxisWord(rows[i].values[s], setup.unit, high);   // (a value counted in k under an axis in millions says millions too)
    chartGroupAdd([{ value: high, text: setup.sample() }]);   // (an axis top of five digits: thousands marks from four digits everywhere in the chart)
    const tickTexts = chartZeroTicks(list.map(value => chartAmount(value, setup.sample(), setup.unit, { compact: true, post: 2, step: list.length > 1 ? list[1] - list[0] : 0 })), list), tickWidth = Math.max(...tickTexts.map(text => chartTextWidth(text, 20, figure)));
    const { endTexts, direct, tickRoom, plotRight } = chartColumnRooms(figure, setup, isLine, tickWidth, axisText);
    const columnWidth = plotRight / n, legend = chartLegendSvg(setup, figure), legendHeight = direct ? 0 : legend.height;
    const labelSet = chartLabelLayout(figure, rows.map(row => row.label), Math.max(40, columnWidth - CHART_LABEL.gap));
    const height = legendHeight + baseHeight + (labelSet.maxLines - 1) * Math.round(labelSet.size * CHART_LABEL.lineHeight);
    const yOf = value => legendHeight + valueSpace + (high - value) / (high - low) * plotHeight, zeroY = yOf(Math.max(0, low));
    // bars: a group of bars side by side
    const slot = columnWidth * .8, barWidth = Math.min(72, (slot - (count - 1) * 6) / count), cluster = count * barWidth + (count - 1) * 6;
    const barX = (i, s) => columnWidth * (i + .5) - cluster / 2 + s * (barWidth + 6);
    const texts = rows.flatMap((row, i) => series.map((x, s) => axisText(i, s)));
    const fit = Math.floor(24 * (barWidth + 6) / Math.max(1, ...texts.map(text => chartTextWidth(text, 24, figure))));
    const valueSize = clamp(fit, 14, 24);
    const wanted = setup.labels === 'all' || (setup.labels === '' && !isLine);
    const showValues = wanted && fit >= (setup.labels === 'all' ? 14 : 15);   // (a number under 14 px is left out, not squeezed)
    chartCrowded[wanted && !showValues || (!direct && legend.rows > 1) ? 'add' : 'delete'](figure);
    const showTicks = !!tickRoom || tickWidth <= columnWidth / 2 - (isLine ? 16 : cluster / 2) - 8;
    const endY = direct ? chartSpread(series.map((x, s) => yOf(setup.value(n - 1, s))), 30, legendHeight + 24, legendHeight + baseHeight - labelSpace) : [];
    const stagger = chartStagger(n, count * .04, .6);   // (the bars of a group 40 ms apart, the groups one after another: css --chart-stagger)
    const nearTarget = value => setup.target !== null && Math.abs(yOf(value) - yOf(setup.target)) < 30;
    return { isLine, list, axisText, tickTexts, tickRoom, plotRight, endTexts, direct, columnWidth, legend, legendHeight, labelSet, height, yOf, zeroY, barWidth, barX, valueSize, showValues, showTicks, endY, stagger, nearTarget };
  }
  /** Several series as lines, the end of series `s` (its points `line`): the area, the line, the difference to the compared series and the name at its end. */
  function multiLineEnd(figure, setup, g, s, line, avoid) {
    const { rows, series, kind } = setup, n = rows.length;
    const { endTexts, direct, yOf, zeroY, endY } = g;
    let mark = '', word = '';
    const points = line.join(' '), first = line[0].split(',')[0], last = line[n - 1].split(',')[0];
    if (kind === 'area') mark += '<path class="chart-area" d="M ' + first + ',' + zeroY.toFixed(1) + ' L ' + line.join(' L ') + ' L ' + last + ',' + zeroY.toFixed(1) + ' Z"/>';
    mark += '<polyline class="chart-line is-multi" pathLength="1" points="' + points + '"/>';
    const delta = s === chartDeltaSeries(setup) && setup.delta(n - 1);
    if (delta) {
      const text = delta.text + ' ' + slideText('chart.vs', { name: series[setup.compare].name }), y = yOf(setup.value(n - 1, setup.lead)) - 44;
      avoid.push(Object.assign(chartLabelBox(figure, text, 22, +last, y, 'above'), { x: +last - chartTextWidth(text, 22, figure) }));
      word += '<text class="chart-delta is-end ' + (delta.up ? 'is-up' : 'is-down') + '" style="--t:1.5s" x="' + last + '" y="' + y.toFixed(1) + '">' + escapeHtml(delta.text) + ' ' + escapeHtml(slideText('chart.vs', { name: series[setup.compare].name })) + '</text>';
    }
    if (direct) word += '<text class="chart-end" style="--t:1.3s" x="' + (+last + 24).toFixed(1) + '" y="' + (endY[s] + 7).toFixed(1) + '"><tspan class="chart-end-key" style="fill:var(--sc)">●</tspan> ' + escapeHtml(endTexts[s]) + '</text>';
    return { mark, word };
  }
  /** Several series as columns or lines, step 2: the bars or dots of each series with their numbers and differences: { marks, words, anchors, avoid }. */
  function multiColumnSeries(figure, setup, g) {
    const { rows, series } = setup, n = rows.length;
    const { isLine, axisText, direct, columnWidth, yOf, zeroY, barWidth, barX, valueSize, showValues, stagger } = g;
    const lines = [], marks = [], words = [], anchors = [], avoid = [];   // (avoid: the boxes of totals, deltas, the target label and bars that a callout keeps off)
    series.forEach((item, s) => {
      let mark = '', word = '';
      rows.forEach((row, i) => {
        const value = setup.value(i, s), x = columnWidth * (i + .5), y = yOf(value), along = (i / Math.max(1, n - 1) * 1.2).toFixed(2) + 's';
        const label = (text, at, tail, ride) => '<text class="chart-value' + (item.highlight ? ' is-highlight' : '') + (ride === undefined ? '' : ' is-riding') + '" style="--t:' + tail + (ride ? '; --ride-y:' + ride.toFixed(1) + 'px' : '') + '; font-size:' + valueSize + 'px" x="' + at[0] + '" y="' + at[1] + '">' + escapeHtml(text) + '</text>';
        if (isLine) {
          if (i === 0) lines.push([]);
          lines[lines.length - 1].push(x.toFixed(1) + ',' + y.toFixed(1));
          mark += '<circle class="chart-dot" style="--t:' + along + '"' + setup.tip(i, s) + ' cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="8"/>';
          anchors.push({ i, s, x, y, box: setup.labels === 'all' ? chartLabelBox(figure, axisText(i, s), valueSize, x, y - 16, 'above') : null });
          if (setup.labels === 'all' || (!direct && setup.labels !== 'none' && i === n - 1)) word += label(axisText(i, s), [x.toFixed(1), (y - 16).toFixed(1)], (+along.slice(0, -1) + .25).toFixed(2) + 's');
          return;
        }
        const t = (i * stagger).toFixed(2) + 's';
        avoid.push({ x: barX(i, s), y: Math.min(y, zeroY), w: barWidth, h: Math.abs(zeroY - y) });
        mark += '<rect class="chart-bar' + (value < 0 ? ' is-negative' : '') + '" style="--t:' + t + '"' + setup.tip(i, s) + ' x="' + barX(i, s).toFixed(1) + '" y="' + Math.min(y, zeroY).toFixed(1) + '" width="' + barWidth.toFixed(1) + '" height="' + Math.abs(zeroY - y).toFixed(1) + '" rx="5"/>';
        anchors.push({ i, s, x: barX(i, s) + barWidth / 2, y: value < 0 ? zeroY : y, box: showValues ? chartLabelBox(figure, axisText(i, s), valueSize, barX(i, s) + barWidth / 2, y - 10, 'above') : null });
        if (showValues || (setup.labels === 'last' && i === n - 1)) word += label(axisText(i, s), [(barX(i, s) + barWidth / 2).toFixed(1), ((value < 0 ? zeroY : y) - 10).toFixed(1)], t, value < 0 ? 0 : zeroY - y);   // (its number rides the bar's end up and counts)
        const delta = s === chartDeltaSeries(setup) && setup.delta(i);
        if (delta) {
          const at = [barX(i, setup.lead) + barWidth / 2, yOf(setup.value(i, setup.lead)) - (showValues ? valueSize + 22 : 14)];
          avoid.push(chartLabelBox(figure, delta.text, 22, at[0], at[1], 'above'));
          word += '<text class="chart-delta ' + (delta.up ? 'is-up' : 'is-down') + '" style="--t:' + (i * stagger + .7).toFixed(2) + 's" x="' + at[0].toFixed(1) + '" y="' + at[1].toFixed(1) + '">' + escapeHtml(delta.text) + '</text>';
        }
      });
      if (isLine) {
        const end = multiLineEnd(figure, setup, g, s, lines[s], avoid);
        mark += end.mark;
        word += end.word;
      }
      marks.push(mark);
      words.push(word);
    });
    return { marks, words, anchors, avoid };
  }
  /** Several series as columns or lines, step 3: the target line; its label sits above the line at the left, or below it when a number of the first column is there. */
  function multiColumnTarget(figure, setup, g, anchors, avoid) {
    const { isLine, plotRight, yOf } = g;
    if (setup.target === null) return { line: '', label: '' };
    const ty = yOf(setup.target), room = { x: 0, w: chartTextWidth(setup.targetText, 22, figure) + 12, h: 30 };
    const clash = baseline => anchors.some(a => a.box && a.box.x < room.x + room.w + 6 && a.box.x + a.box.w > room.x && a.box.y < baseline && a.box.y + a.box.h > baseline - room.h);
    const labelY = clash(ty - 12) ? ty + 30 : ty - 12;
    if (!isLine) avoid.push({ x: plotRight + 8, y: ty - 18, w: room.w, h: 30 });
    else avoid.push({ x: 0, y: labelY - 24, w: room.w, h: room.h });
    return chartTargetSvg(setup, 'x1="0" x2="' + plotRight + '" y1="' + ty.toFixed(1) + '" y2="' + ty.toFixed(1) + '"', isLine ? 'x="6" y="' + labelY.toFixed(1) + '" style="text-anchor:start"' : 'x="' + (plotRight + 10) + '" y="' + (ty + 7).toFixed(1) + '" style="text-anchor:start"');
  }
  /** Several series drawn as columns (grouped bars) or as lines. */
  function drawMultiColumns(figure, setup) {
    const { rows } = setup, { width, height: baseHeight } = CHART_SIZE, g = multiColumnScale(figure, setup);
    const { isLine, list, tickTexts, tickRoom, plotRight, direct, columnWidth, legend, legendHeight, labelSet, height, yOf, showTicks, nearTarget } = g;
    let svg = '<svg class="chart-drawing is-multi" viewBox="0 0 ' + width + ' ' + height + '" aria-hidden="true">';
    svg += chartGridSvg({ list }, value => 'x1="0" x2="' + (plotRight + tickRoom) + '" y1="' + yOf(value) + '" y2="' + yOf(value) + '"');
    if (showTicks) svg += list.map((value, i) => nearTarget(value) ? '' : '<text class="chart-tick" style="--i:' + i + '" x="2" y="' + (yOf(value) - 8) + '">' + escapeHtml(tickTexts[i]) + '</text>').join('');
    const { marks, words, anchors, avoid } = multiColumnSeries(figure, setup, g);
    const target = multiColumnTarget(figure, setup, g, anchors, avoid);
    svg += '<g' + (tickRoom ? ' transform="translate(' + tickRoom + ' 0)"' : '') + '>' + chartSeriesLayers(setup, marks, words, isLine ? .9 : .04, target);
    rows.forEach((row, i) => { svg += chartLabelSvg('chart-label', (columnWidth * (i + .5)).toFixed(1), legendHeight + baseHeight - 12, labelSet.size, labelSet.lines[i], row.label); });
    svg += '</g>';
    if (tickRoom) {   // (the callouts are drawn outside that shifted group: their places move with it)
      anchors.forEach(a => { a.x += tickRoom; if (a.box) a.box = Object.assign({}, a.box, { x: a.box.x + tickRoom }); });
      avoid.forEach(a => { a.x += tickRoom; });
    }
    if (!direct) svg += legend.svg;
    chartShow(figure, svg + '</svg>');
    chartNotesDraw(figure, rows, anchors, setup.reveal, avoid);
  }

  /** The label column of a chart in rows: { column (its width), labels (their layout) }. */
  function chartRowLabels(figure, rows) {
    const widest = Math.max(0, ...rows.map(row => chartTextWidth(row.label, CHART_LABEL.size, figure)));
    const column = Math.round(Math.min(CHART_SIZE.width * .34, Math.max(150, widest + 30)));
    return { column, labels: chartLabelLayout(figure, rows.map(row => row.label), column - 22, rows.length > 8 ? 1 : CHART_LABEL.lines) };
  }
  /** Several series as horizontal bars: one row per label, a bar per series (the benchmark layout); values at the bar ends, the delta after the highlighted series' value. */
  function drawMultiHBars(figure, setup) {
    const { rows, series } = setup, n = rows.length, count = series.length, { width } = CHART_SIZE;
    const all = rows.flatMap((row, i) => series.map((x, s) => setup.value(i, s))), extra = (setup.target === null ? [] : [setup.target]).concat(chartAxisTop(figure));
    const ticks = chartTicks(Math.min(0, ...extra, ...all), Math.max(0, ...extra, ...all)), { low, high } = ticks;
    chartGroupAdd([{ value: high, text: setup.sample() }]);
    const deltaTexts = rows.map((row, i) => { const delta = setup.delta(i); return delta ? delta.text + ' ' + slideText('chart.vs', { name: series[setup.compare].name }) : ''; });
    const widthOf = (text, size) => (text ? chartTextWidth(text, size, figure) : 0);
    const valueRoom = Math.min(460, Math.max(60, ...rows.flatMap((row, i) => series.map((x, s) => widthOf(setup.text(i, s), 22) + (s === setup.lead && deltaTexts[i] ? widthOf(deltaTexts[i], 20) + 16 : 0)))) + 22);
    const { column: labelColumn, labels } = chartRowLabels(figure, rows);
    const left = labelColumn + (low < 0 ? valueRoom : 0), roomFor = chartTakeawaysOf(figure, rows).reduce((room, note) => Math.min(room, low < 0 || !(setup.value(note.i, note.s) > 0) ? width : left + (width - 16 - Math.ceil(chartTextWidth(note.text, 22, figure)) - 40 - left) * high / setup.value(note.i, note.s)), width);   // (a takeaway's pill stands right of its bar's end: the bars stop short enough for it to fit)
    const right = Math.max(left + 200, Math.min(width - valueRoom, roomFor)), scale = (right - left) / (high - low), zero = left - low * scale;
    const barHeight = chartHBarSize(n, count), rowHeight = count * barHeight + (count - 1) * 4 + (n > 6 ? 8 : 14), legend = chartLegendSvg(setup, figure);
    const top = legend.height + 6, bottom = top + n * rowHeight, height = bottom + (setup.target === null ? 8 : 44);
    const lineHeight = Math.round(labels.size * CHART_LABEL.lineHeight), valueSize = Math.min(22, barHeight + 2), showValues = valueSize >= 14 && setup.labels !== 'none';
    chartCrowded[(valueSize < 14 && setup.labels !== 'none') || legend.rows > 1 ? 'add' : 'delete'](figure);
    const stagger = chartStagger(n, count * .04, .6), rowOf = (i, s) => top + i * rowHeight + (rowHeight - count * barHeight - (count - 1) * 4) / 2 + s * (barHeight + 4);
    const targetX = setup.target === null ? null : zero + setup.target * scale;
    const endOf = (i, s) => {   // (a number the target line would cut moves to the line's far side)
      const value = setup.value(i, s), bar = Math.abs(value) * scale, end = value < 0 ? zero - bar - 10 : zero + bar + 10;
      if (targetX === null || !showValues) return end;
      const w = widthOf(setup.text(i, s), valueSize), from = value < 0 ? end - w : end, to = value < 0 ? end : end + w;
      return targetX > from - 6 && targetX < to + 14 ? targetX + (value < 0 ? -10 : 10) : end;
    };
    let svg = '<svg class="chart-drawing is-multi" viewBox="0 0 ' + width + ' ' + height + '" aria-hidden="true">';
    svg += chartGridSvg(ticks, value => { const x = (zero + value * scale).toFixed(1); return 'x1="' + x + '" x2="' + x + '" y1="' + (top - 6) + '" y2="' + bottom + '"'; });
    rows.forEach((row, i) => {
      const lines = labels.lines[i], middle = top + rowHeight * (i + .5);
      svg += chartLabelSvg('chart-label is-row', labelColumn - 14, (middle - lines.length * lineHeight / 2 + labels.size * .88).toFixed(1), labels.size, lines, row.label);
    });
    const marks = [], words = [], anchors = [], avoid = [];
    series.forEach((item, s) => {
      let mark = '', word = '';
      rows.forEach((row, i) => {
        const value = setup.value(i, s), negative = value < 0, barWidth = Math.abs(value) * scale, x = negative ? zero - barWidth : zero;
        const y = rowOf(i, s), t = (i * stagger).toFixed(2) + 's', end = endOf(i, s);
        avoid.push({ x, y, w: barWidth, h: barHeight });
        mark += '<rect class="chart-hbar' + (negative ? ' is-negative' : '') + '" style="--t:' + t + '"' + setup.tip(i, s) + ' x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + barWidth.toFixed(1) + '" height="' + barHeight + '" rx="5"/>';
        anchors.push({ i, s, x: negative ? x : x + barWidth, y: y + barHeight / 2, box: showValues ? chartLabelBox(figure, setup.text(i, s), valueSize, end - (negative ? widthOf(setup.text(i, s), valueSize) : 0), y + barHeight / 2, 'right') : null });
        if (showValues && (setup.labels !== 'last' || i === n - 1)) word += '<text class="chart-value is-riding ' + (negative ? 'is-end' : 'is-start') + (item.highlight ? ' is-highlight' : '') + '" style="--t:' + t + '; --ride-x:' + ((negative ? zero - 10 : zero + 10) - end).toFixed(1) + 'px; font-size:' + valueSize + 'px" x="' + end.toFixed(1) + '" y="' + (y + barHeight / 2 + valueSize * .35).toFixed(1) + '">' + escapeHtml(setup.text(i, s)) + '</text>';
        if (s === chartDeltaSeries(setup) && deltaTexts[i]) {   // (on the highlighted series' bar, drawn with the later series so it shows when both are there)
          const delta = setup.delta(i), lead = setup.value(i, setup.lead) < 0, room = (showValues ? widthOf(setup.text(i, setup.lead), valueSize) + 16 : 0) * (lead ? -1 : 1);
          const box = chartLabelBox(figure, deltaTexts[i], 20, endOf(i, setup.lead) + room, rowOf(i, setup.lead) + barHeight / 2, 'right');
          avoid.push(lead ? Object.assign(box, { x: box.x - box.w }) : box);
          word += '<text class="chart-delta ' + (lead ? 'is-end ' : 'is-start ') + (delta.up ? 'is-up' : 'is-down') + '" style="--t:' + (i * stagger + .7).toFixed(2) + 's" x="' + (endOf(i, setup.lead) + room).toFixed(1) + '" y="' + (rowOf(i, setup.lead) + barHeight / 2 + 7).toFixed(1) + '">' + escapeHtml(deltaTexts[i]) + '</text>';
        }
      });
      marks.push(mark);
      words.push(word);
    });
    let target = { line: '', label: '' };
    if (setup.target !== null) {
      const x = zero + setup.target * scale, labelWidth = chartTextWidth(setup.targetText, 22, figure) + 12;
      avoid.push({ x: x > width - 120 ? x - labelWidth : Math.min(x, width - 120) - labelWidth / 2, y: bottom + 8, w: labelWidth, h: 30 });
      target = chartTargetSvg(setup, 'x1="' + x.toFixed(1) + '" x2="' + x.toFixed(1) + '" y1="' + (top - 6) + '" y2="' + bottom + '"', 'x="' + Math.min(x, width - 120).toFixed(1) + '" y="' + (bottom + 32) + '" style="text-anchor:' + (x > width - 120 ? 'end' : 'middle') + '"');
    }
    svg += chartSeriesLayers(setup, marks, words, .04, target);
    chartShow(figure, svg + legend.svg + '</svg>');
    chartNotesDraw(figure, rows, anchors, setup.reveal, avoid);
  }

  /** A chart with several series: draws it, then shows the series that belong to the slide's click now (a story chart: the state of that click). */
  function drawMultiChart(figure, rows, series, unit, kind) {
    if (figure.hasAttribute('data-story') && kind !== 'pie') chartStoryDraw(figure, rows, series, unit, kind);
    else {
      const setup = chartMultiSetup(figure, rows, series, unit, kind);
      if (kind === 'stacked' || kind === 'hstacked' || (kind === 'hbar' && figure.hasAttribute('data-stack'))) drawStackedBars(figure, setup, kind !== 'stacked');
      else if (kind === 'hbar') drawMultiHBars(figure, setup);
      else drawMultiColumns(figure, setup);
    }
    chartSeriesStep(figure, chartStepNow(figure));
  }
