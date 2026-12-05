//@ Section 7: charts with several series (grouped, stacked and horizontal bars, lines, areas): legend, direct labels, target line, delta label, one series per click.
//@ uses: chartTicks, chartGridSvg, chartShow, chartShown, chartTextWidth, chartLabelLayout, chartLabelSvg, chartColumnLabels, chartUnitOf, formatChartNumber, chartCompact, revealStepOf, state, currentScene, escapeHtml, ui, clamp (from 07-components-charts, 07-fx-analysis, 03-helpers, 02-state)
//@ where: shared
  /* ---- Charts with several series (round 150) ----
     The table has a header row (<tr><th></th><th>Ours</th><th>Rival A</th></tr>) and one value column per series. A header cell with class
     is-highlight is the series that stands out (accent colour, the others muted). Kinds (data-chart): bar = grouped bars, stacked = stacked
     bars with totals, hbar = grouped horizontal bars (one row per test, a bar per product), line (one line per series, named at its end
     when the names fit, else a legend), area = filled lines. Options on the figure: data-labels="all|last|none", data-target="80" with
     data-target-label, data-compare="Rival A" (the highlighted series' difference to it), data-reveal-series (each click adds a series).
     Each series is one <g class="chart-series" style="--sc: colour; --o: its start delay"> so a click can show it (data-series-step, set by
     applyCueState through chartSeriesStep); a mark's own delay inside it is --t. */
  /** The fill of each series: the highlighted one in the accent colour and the rest muted, or one colour each from the theme. */
  function chartSeriesColours(series) {
    const bold = ['var(--color-teal)', 'var(--color-violet)', 'var(--color-rose)', 'var(--color-accent)', 'color-mix(in srgb, var(--color-teal) 55%, var(--color-text))', 'color-mix(in srgb, var(--color-violet) 55%, var(--color-text))', 'var(--color-text-muted)'];
    const muted = ['color-mix(in srgb, var(--color-text-muted) 75%, var(--color-background))', 'color-mix(in srgb, var(--color-teal) 55%, var(--color-background))', 'color-mix(in srgb, var(--color-violet) 60%, var(--color-background))', 'color-mix(in srgb, var(--color-rose) 55%, var(--color-background))'];
    const lead = series.some(item => item.highlight);
    let quiet = 0;
    return series.map((item, s) => (lead ? (item.highlight ? 'var(--color-accent)' : muted[quiet++ % muted.length]) : bold[s % bold.length]));
  }
  /** Label heights `ys` (in order of position) moved apart by at least `gap` and kept between `min` and `max`: one new y for each. */
  function chartSpread(ys, gap, min, max) {
    const order = ys.map((y, i) => i).sort((a, b) => ys[a] - ys[b]), out = ys.slice();
    order.forEach((index, k) => { out[index] = Math.max(ys[index], k ? out[order[k - 1]] + gap : min); });
    for (let k = order.length - 1; k >= 0; k--) out[order[k]] = Math.min(out[order[k]], k < order.length - 1 ? out[order[k + 1]] - gap : max);
    return out;
  }
  /** The difference of `value` to `base` in whole percent as text ("+12%", "−5%"), and whether it is not below. */
  function chartDeltaOf(value, base) {
    if (!base) return null;
    const percent = Math.round((value - base) / Math.abs(base) * 100);
    return { text: (percent > 0 ? '+' : percent < 0 ? '−' : '') + Math.abs(percent) + '%', up: percent >= 0 };
  }
  /** Shows the series of `root` that belong to click `at` (the others wait, and are hidden or, in a still copy, marked as not yet there). */
  function chartSeriesStep(root, at, previewing) {
    root.querySelectorAll('.chart-series[data-series-step]').forEach(group => {
      const shown = Number(group.getAttribute('data-series-step')) <= at;
      group.classList.toggle('is-revealed', shown);
      if (previewing !== undefined) group.classList.toggle('is-previewing', !shown);
    });
  }
  /** Everything the drawings need to know about the figure's options and series. */
  function chartMultiSetup(figure, rows, series, unit, kind) {
    const attr = name => (figure.getAttribute(name) || '').trim();
    const target = parseFloat(attr('data-target')), compare = series.findIndex(item => item.name.toLowerCase() === attr('data-compare').toLowerCase());
    const found = series.findIndex(item => item.highlight);
    const targetLabel = attr('data-target-label');
    return {
      rows, series, unit, kind, compare: attr('data-compare') ? compare : -1, lead: Math.max(0, found), colours: chartSeriesColours(series),
      labels: ['all', 'last', 'none'].includes(attr('data-labels')) ? attr('data-labels') : '',
      target: Number.isFinite(target) ? target : null,
      targetText: (targetLabel ? targetLabel + ' ' : '') + chartShown({ valueText: formatChartNumber(target) }, unit),
      reveal: figure.hasAttribute('data-reveal-series') ? revealStepOf(figure) : -1,   // (the click of the first series; each next one adds a click)
      value: (i, s) => rows[i].values[s].value,
      text: (i, s) => chartShown(rows[i].values[s], unit),
      tip: (i, s) => ' data-tip="' + escapeHtml(series[s].name + ' · ' + rows[i].label + ': ' + chartShown(rows[i].values[s], unit)) + '"',
      delta: i => (compare >= 0 && compare !== Math.max(0, found) ? chartDeltaOf(rows[i].values[Math.max(0, found)].value, rows[i].values[compare].value) : null),
    };
  }
  /** The start of a series' group; `offset` seconds is when it starts after the slide comes (--o). */
  function chartSeriesOpen(setup, s, offset) {
    const step = setup.reveal >= 0 && s > 0 ? ' data-series-step="' + (setup.reveal + s) + '"' : '';
    return '<g class="chart-series' + (setup.series[s].highlight ? ' is-highlight' : '') + '" style="--sc:' + setup.colours[s] + '; --o:' + (offset * s).toFixed(2) + 's"' + step + '>';
  }
  /** The series that carries the delta labels: the later of the two it compares, so they show when both are there. */
  function chartDeltaSeries(setup) { return Math.max(setup.lead, setup.compare); }
  /** The keys of the series in one row at the top (name and colour of each). */
  function chartLegendSvg(setup, figure) {
    let x = 0, svg = '';
    setup.series.forEach((item, s) => {
      svg += '<g class="chart-legend-item"><rect class="chart-key" style="fill:' + setup.colours[s] + '" x="' + x + '" y="12" width="24" height="24" rx="6"/><text class="chart-label chart-legend" x="' + (x + 34) + '" y="32">' + escapeHtml(item.name) + '</text></g>';
      x += 34 + chartTextWidth(item.name, CHART_LABEL.size, figure) + 36;
    });
    return svg;
  }
  /** The target line's label (halo behind it, so it reads over bars). */
  function chartTargetSvg(setup, line, labelAt) {
    return '<g class="chart-target-group"><line class="chart-target" ' + line + '/><text class="chart-target-label" ' + labelAt + '>' + escapeHtml(setup.targetText) + '</text></g>';
  }

  /** Several series drawn as columns (grouped or stacked bars) or as lines. */
  function drawMultiColumns(figure, setup) {
    const { rows, series, kind } = setup, n = rows.length, count = series.length;
    const isLine = kind === 'line' || kind === 'area', stacked = kind === 'stacked';
    const { width, height: baseHeight, labelSpace, valueSpace } = CHART_SIZE;
    const plotHeight = baseHeight - labelSpace - valueSpace;
    const all = rows.flatMap((row, i) => series.map((x, s) => setup.value(i, s)));
    const stacks = rows.map((row, i) => series.reduce((sum, x, s) => ({ pos: sum.pos + Math.max(0, setup.value(i, s)), neg: sum.neg + Math.min(0, setup.value(i, s)) }), { pos: 0, neg: 0 }));
    const extra = setup.target === null ? [] : [setup.target];
    const { low, high, list } = chartTicks(Math.min(0, ...extra, ...(stacked ? stacks.map(sum => sum.neg) : all)), Math.max(0, ...extra, ...(stacked ? stacks.map(sum => sum.pos) : all)));
    // lines are named at their end when the names fit beside the plot; otherwise (and for bars) a legend stands on top
    const endTexts = series.map((item, s) => item.name + (setup.labels === '' || setup.labels === 'last' ? ' ' + setup.text(n - 1, s) : ''));
    const widest = Math.max(...endTexts.map(text => chartTextWidth(text, 22, figure)));
    const direct = isLine && widest <= 300 && count * 30 <= plotHeight;
    const endRoom = direct ? Math.max(0, Math.ceil((widest + 50 - width / (2 * n)) / (1 - 1 / (2 * n)))) : 0;
    const plotRight = width - endRoom, columnWidth = plotRight / n, legendHeight = direct ? 0 : 50;
    const labelSet = chartLabelLayout(figure, rows.map(row => row.label), Math.max(40, columnWidth - CHART_LABEL.gap));
    const height = legendHeight + baseHeight + (labelSet.maxLines - 1) * Math.round(labelSet.size * CHART_LABEL.lineHeight);
    const yOf = value => legendHeight + valueSpace + (high - value) / (high - low) * plotHeight, zeroY = yOf(0);
    // bars: a group of bars side by side, or one stack
    const slot = columnWidth * (stacked ? .62 : .8);
    const barWidth = stacked ? Math.min(150, slot) : Math.min(72, (slot - (count - 1) * 6) / count);
    const cluster = stacked ? barWidth : count * barWidth + (count - 1) * 6;
    const barX = (i, s) => columnWidth * (i + .5) - cluster / 2 + (stacked ? 0 : s * (barWidth + 6));
    const texts = rows.flatMap((row, i) => series.map((x, s) => setup.text(i, s)));
    const fit = Math.floor(24 * (barWidth + 6) / Math.max(1, ...texts.map(text => chartTextWidth(text, 24, figure))));
    const valueSize = clamp(fit, 13, 24);
    const showValues = setup.labels === 'all' || (setup.labels === '' && !isLine && !stacked && fit >= 15);
    const tickTexts = list.map(value => chartCompact(value) + (setup.unit.length <= 2 ? setup.unit : ''));
    const showTicks = Math.max(...tickTexts.map(text => chartTextWidth(text, 20, figure))) <= columnWidth / 2 - (isLine ? 16 : cluster / 2) - 8;
    const endY = direct ? chartSpread(series.map((x, s) => yOf(setup.value(n - 1, s))), 30, legendHeight + 24, legendHeight + baseHeight - labelSpace) : [];
    let svg = '<svg class="chart-drawing is-multi" viewBox="0 0 ' + width + ' ' + height + '" aria-hidden="true">';
    svg += chartGridSvg({ list }, value => 'x1="0" x2="' + plotRight + '" y1="' + yOf(value) + '" y2="' + yOf(value) + '"');
    if (showTicks) svg += list.map((value, i) => '<text class="chart-tick" style="--i:' + i + '" x="2" y="' + (yOf(value) - 8) + '">' + escapeHtml(tickTexts[i]) + '</text>').join('');
    const lines = [];
    series.forEach((item, s) => {
      svg += chartSeriesOpen(setup, s, isLine ? .9 : stacked ? .35 : .06);
      rows.forEach((row, i) => {
        const value = setup.value(i, s), x = columnWidth * (i + .5), y = yOf(value), along = (i / Math.max(1, n - 1) * 1.2).toFixed(2) + 's';
        const label = (text, at, tail) => '<text class="chart-value' + (item.highlight ? ' is-highlight' : '') + '" style="--t:' + tail + '; font-size:' + valueSize + 'px" x="' + at[0] + '" y="' + at[1] + '">' + escapeHtml(text) + '</text>';
        if (isLine) {
          if (i === 0) lines.push([]);
          lines[lines.length - 1].push(x.toFixed(1) + ',' + y.toFixed(1));
          svg += '<circle class="chart-dot" style="--t:' + along + '"' + setup.tip(i, s) + ' cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="8"/>';
          if (setup.labels === 'all' || (!direct && setup.labels !== 'none' && i === n - 1)) svg += label(setup.text(i, s), [x.toFixed(1), (y - 16).toFixed(1)], (+along.slice(0, -1) + .25).toFixed(2) + 's');
          return;
        }
        const t = (i * .14).toFixed(2) + 's';
        if (stacked) {
          const before = series.slice(0, s).reduce((sum, x2, k) => sum + (value < 0 ? Math.min(0, setup.value(i, k)) : Math.max(0, setup.value(i, k))), 0);
          const top = yOf(before + value), bottom = yOf(before);
          svg += '<rect class="chart-bar is-segment" style="--t:' + t + '"' + setup.tip(i, s) + ' x="' + barX(i, s).toFixed(1) + '" y="' + Math.min(top, bottom).toFixed(1) + '" width="' + barWidth.toFixed(1) + '" height="' + Math.abs(bottom - top).toFixed(1) + '" rx="4"/>';
          if (setup.labels !== 'none' && setup.labels !== 'last' && Math.abs(bottom - top) >= 28 && chartTextWidth(setup.text(i, s), 20, figure) <= barWidth - 10) svg += '<text class="chart-seg-label" style="--t:' + t + '" x="' + (x).toFixed(1) + '" y="' + ((top + bottom) / 2 + 7).toFixed(1) + '">' + escapeHtml(setup.text(i, s)) + '</text>';
          if (s === count - 1 && setup.labels !== 'none') svg += '<text class="chart-value chart-total" style="--t:' + t + '" x="' + x.toFixed(1) + '" y="' + (yOf(stacks[i].pos) - 12).toFixed(1) + '">' + escapeHtml(formatChartNumber(stacks[i].pos + stacks[i].neg) + (/[%$€£¥]/.test(rows[i].values[0].valueText) ? '' : setup.unit)) + '</text>';
          return;
        }
        svg += '<rect class="chart-bar' + (value < 0 ? ' is-negative' : '') + '" style="--t:' + t + '"' + setup.tip(i, s) + ' x="' + barX(i, s).toFixed(1) + '" y="' + Math.min(y, zeroY).toFixed(1) + '" width="' + barWidth.toFixed(1) + '" height="' + Math.abs(zeroY - y).toFixed(1) + '" rx="5"/>';
        if (showValues || (setup.labels === 'last' && i === n - 1)) svg += label(setup.text(i, s), [(barX(i, s) + barWidth / 2).toFixed(1), ((value < 0 ? zeroY : y) - 10).toFixed(1)], (i * .14 + .4).toFixed(2) + 's');
        const delta = s === chartDeltaSeries(setup) && setup.delta(i);
        if (delta) svg += '<text class="chart-delta ' + (delta.up ? 'is-up' : 'is-down') + '" style="--t:' + (i * .14 + .7).toFixed(2) + 's" x="' + (barX(i, setup.lead) + barWidth / 2).toFixed(1) + '" y="' + (yOf(setup.value(i, setup.lead)) - (showValues ? valueSize + 22 : 14)).toFixed(1) + '">' + delta.text + '</text>';
      });
      if (isLine) {
        const points = lines[s].join(' '), first = lines[s][0].split(',')[0], last = lines[s][n - 1].split(',')[0];
        if (kind === 'area') svg += '<path class="chart-area" d="M ' + first + ',' + zeroY.toFixed(1) + ' L ' + lines[s].join(' L ') + ' L ' + last + ',' + zeroY.toFixed(1) + ' Z"/>';
        svg += '<polyline class="chart-line is-multi" pathLength="1" points="' + points + '"/>';
        const delta = s === chartDeltaSeries(setup) && setup.delta(n - 1);
        if (delta) svg += '<text class="chart-delta is-end ' + (delta.up ? 'is-up' : 'is-down') + '" style="--t:1.5s" x="' + last + '" y="' + (yOf(setup.value(n - 1, setup.lead)) - 44).toFixed(1) + '">' + delta.text + ' ' + escapeHtml(ui('chart.vs', { name: series[setup.compare].name })) + '</text>';
        if (direct) svg += '<text class="chart-end" style="--t:1.3s" x="' + (+last + 24).toFixed(1) + '" y="' + (endY[s] + 7).toFixed(1) + '"><tspan class="chart-end-key" style="fill:var(--sc)">●</tspan> ' + escapeHtml(endTexts[s]) + '</text>';
      }
      svg += '</g>';
    });
    if (setup.target !== null) svg += chartTargetSvg(setup, 'x1="0" x2="' + plotRight + '" y1="' + yOf(setup.target).toFixed(1) + '" y2="' + yOf(setup.target).toFixed(1) + '"', 'x="' + (plotRight - 4) + '" y="' + (yOf(setup.target) - 12).toFixed(1) + '"');
    rows.forEach((row, i) => { svg += chartLabelSvg('chart-label', (columnWidth * (i + .5)).toFixed(1), legendHeight + baseHeight - 12, labelSet.size, labelSet.lines[i], row.label); });
    if (!direct) svg += chartLegendSvg(setup, figure);
    chartShow(figure, svg + '</svg>');
  }

  /** Several series as horizontal bars: one row per label, a bar per series (the benchmark layout); values at the bar ends, the delta after the highlighted one. */
  function drawMultiHBars(figure, setup) {
    const { rows, series } = setup, n = rows.length, count = series.length, { width } = CHART_SIZE;
    const all = rows.flatMap((row, i) => series.map((x, s) => setup.value(i, s))), extra = setup.target === null ? [] : [setup.target];
    const ticks = chartTicks(Math.min(0, ...extra, ...all), Math.max(0, ...extra, ...all)), { low, high } = ticks;
    const deltaTexts = rows.map((row, i) => { const delta = setup.delta(i); return delta ? delta.text + ' ' + ui('chart.vs', { name: series[setup.compare].name }) : ''; });
    const widthOf = (text, size) => (text ? chartTextWidth(text, size, figure) : 0);
    const valueRoom = Math.min(460, Math.max(60, ...rows.flatMap((row, i) => series.map((x, s) => widthOf(setup.text(i, s), 22) + (s === setup.lead && deltaTexts[i] ? widthOf(deltaTexts[i], 20) + 16 : 0)))) + 22);
    const widest = Math.max(0, ...rows.map(row => chartTextWidth(row.label, CHART_LABEL.size, figure)));
    const labelColumn = Math.round(Math.min(width * .34, Math.max(150, widest + 30)));
    const labels = chartLabelLayout(figure, rows.map(row => row.label), labelColumn - 22, n > 8 ? 1 : CHART_LABEL.lines);
    const left = labelColumn + (low < 0 ? valueRoom : 0), right = width - valueRoom, scale = (right - left) / (high - low), zero = left - low * scale;
    const barHeight = clamp(Math.floor((320 / n - 14 - (count - 1) * 4) / count), 12, 34), rowHeight = count * barHeight + (count - 1) * 4 + 14;
    const top = 56, bottom = top + n * rowHeight, height = bottom + (setup.target === null ? 8 : 44);
    const lineHeight = Math.round(labels.size * CHART_LABEL.lineHeight), valueSize = Math.min(22, barHeight + 2);
    let svg = '<svg class="chart-drawing is-multi" viewBox="0 0 ' + width + ' ' + height + '" aria-hidden="true">';
    svg += chartGridSvg(ticks, value => { const x = (zero + value * scale).toFixed(1); return 'x1="' + x + '" x2="' + x + '" y1="' + (top - 6) + '" y2="' + bottom + '"'; });
    rows.forEach((row, i) => {
      const lines = labels.lines[i], middle = top + rowHeight * (i + .5);
      svg += chartLabelSvg('chart-label is-row', labelColumn - 14, (middle - lines.length * lineHeight / 2 + labels.size * .88).toFixed(1), labels.size, lines, row.label);
    });
    series.forEach((item, s) => {
      svg += chartSeriesOpen(setup, s, .06);
      rows.forEach((row, i) => {
        const value = setup.value(i, s), negative = value < 0, barWidth = Math.abs(value) * scale, x = negative ? zero - barWidth : zero;
        const y = top + i * rowHeight + 7 + s * (barHeight + 4), t = (i * .14).toFixed(2) + 's', end = negative ? x - 10 : x + barWidth + 10;
        svg += '<rect class="chart-hbar' + (negative ? ' is-negative' : '') + '" style="--t:' + t + '"' + setup.tip(i, s) + ' x="' + x.toFixed(1) + '" y="' + y + '" width="' + barWidth.toFixed(1) + '" height="' + barHeight + '" rx="5"/>';
        if (setup.labels !== 'none' && (setup.labels !== 'last' || i === n - 1)) svg += '<text class="chart-value ' + (negative ? 'is-end' : 'is-start') + (item.highlight ? ' is-highlight' : '') + '" style="--t:' + (i * .14 + .4).toFixed(2) + 's; font-size:' + valueSize + 'px" x="' + end.toFixed(1) + '" y="' + (y + barHeight / 2 + valueSize * .35).toFixed(1) + '">' + escapeHtml(setup.text(i, s)) + '</text>';
        if (s === chartDeltaSeries(setup) && deltaTexts[i]) {
          const delta = setup.delta(i), at = setup.labels === 'none' ? end : end + widthOf(setup.text(i, setup.lead), valueSize) + 16;
          svg += '<text class="chart-delta is-start ' + (delta.up ? 'is-up' : 'is-down') + '" style="--t:' + (i * .14 + .7).toFixed(2) + 's" x="' + at.toFixed(1) + '" y="' + (y + barHeight / 2 + 7).toFixed(1) + '">' + escapeHtml(deltaTexts[i]) + '</text>';
        }
      });
      svg += '</g>';
    });
    if (setup.target !== null) {
      const x = zero + setup.target * scale;
      svg += chartTargetSvg(setup, 'x1="' + x.toFixed(1) + '" x2="' + x.toFixed(1) + '" y1="' + (top - 6) + '" y2="' + bottom + '"', 'x="' + Math.min(x, width - 120).toFixed(1) + '" y="' + (bottom + 32) + '" style="text-anchor:' + (x > width - 120 ? 'end' : 'middle') + '"');
    }
    chartShow(figure, svg + chartLegendSvg(setup, figure) + '</svg>');
  }

  /** A chart with several series: draws it, then shows the series that belong to the slide's click now. */
  function drawMultiChart(figure, rows, series, unit, kind) {
    const setup = chartMultiSetup(figure, rows, series, unit, kind);
    if (kind === 'hbar') drawMultiHBars(figure, setup); else drawMultiColumns(figure, setup);
    const scene = figure.closest('.scene');
    chartSeriesStep(figure, scene && scene === currentScene() ? state.step : 0);
  }
