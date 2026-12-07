//@ Section 7: charts with several series (grouped and horizontal bars, lines, areas; stacked bars are in charts-4): legend, direct labels, target line, delta label, one series per click.
//@ uses: chartUnitScale, moneyText, chartNumberText, documentDecimalMark, chartCompactDiv, chartLocal, chartCompact, CHART_SCALE, chartCompactLocal, percentText, ui, chartStoryAt, isCalmMotion, currentScene, stepsOf, clamp, revealStepOf, chartShown, escapeHtml, chartTextWidth, CHART_LABEL, CHART_SIZE, chartTicks, chartAxisTop, chartAxisStart, chartAxisWord, chartGroupAdd, chartZeroTicks, chartLabelLayout, chartGridSvg, chartLabelBox, chartLabelSvg, chartShow, chartNotesDraw, chartStoryDraw, drawStackedBars (from 07-chart-helpers, 05b-numbers, 04-texts, 07-components-charts-3, 05-sync, 03-helpers, 07-components-charts, 07-components-charts-4)
//@ where: shared
  /* ---- Charts with several series ----
     The table has a header row (<tr><th></th><th>Ours</th><th>Rival A</th></tr>) and one value column per series. A header cell with class
     is-highlight is the series that stands out (accent colour, the others muted). Kinds (data-chart): bar = grouped bars, stacked/hstacked = stacked
     bars (07-components-charts-4), hbar = grouped horizontal bars (one row per test, a bar per product), line (one line per series, named at its end
     when the names fit, else a legend), area = filled lines. Options on the figure: data-labels="all|last|none", data-target="80" with
     data-target-label, data-compare="Rival A" (the highlighted series' difference to it, in points for percents; data-better="lower" makes a drop the good news), data-reveal-series (each click adds a series).
     Each series is one <g class="chart-series" style="--sc: colour; --o: its start delay"> so a click can show it (data-series-step, set by
     applyCueState through chartSeriesStep); a mark's own delay inside it is --t. The bars, lines and dots of a series are one group and its numbers
     and names a second group after the target line (so the line never cuts a number); both carry the same click. A series' delays are capped so a chart is drawn in about 3 s. */
  const chartCrowded = new WeakSet();   // (the charts whose value labels did not fit and were left out, or whose legend wraps: the editor says so)
  /** The unit around a written number ("72%" gives { pre: '', post: '%' }, "€1.2k" gives { pre: '€', post: 'k' }). */
  function chartUnits(token) {
    const text = String(token || '').trim();
    return { pre: (/^[^\d\-+\u2212.]*/.exec(text) || [''])[0], post: (/[^\d.,]*$/.exec(text) || [''])[0] };
  }
  /** A number in the unit of the written `token` (or the figure's `unit`): "€12", "34%", "−5k"; `post` is the longest suffix to keep, `compact` shortens thousands
      (in the words of the slides' language: "1,5 mln."), `group` the digits from which thousands marks start (else the chart being drawn decides), `top` (with `compact`) an axis top whose word every number takes
      ("0,8 mln." under "3 mln."). A unit with a space before it (" k€") counts as the unit itself and keeps the space when it steps up ("1 M€"); a data-unit of "%" is written as the language writes it ("25 %" in French). */
  function chartAmount(value, token, unit, options = {}) { return moneyText(chartAmountText(value, token, unit, options)); }
  /** chartAmount before its money is placed the language's way. */
  function chartAmountText(value, token, unit, options = {}) {
    const units = chartUnits(token), sign = value < 0 ? '\u2212' : '', counted = chartUnitScale(units.post), byUnit = !counted && chartUnitScale(unit), bare = String(unit || '').trim(), group = options.group || undefined;
    const size = options.decimals === undefined ? Math.abs(value) : Number(Math.abs(value).toFixed(options.decimals));   // (a sum of whole numbers stays whole: no lone .5 from rounding)
    const money = /[$\u20ac\u00a3\u00a5]/.test(units.pre), written = number => { const text = chartNumberText(number, group), mark = documentDecimalMark(), at = text.lastIndexOf(mark), have = at < 0 ? 0 : text.length - at - 1; return money && options.decimals > have ? text + (at < 0 ? mark : '') + '0'.repeat(options.decimals - have) : text; };   // (money with cents keeps its cents: "€2,040,170.50", never a lone ".5")
    const reach = Math.max(size, Math.abs(options.top || 0));   // (the size that decides the word: the number, or the axis top it follows)
    const stepUp = options.compact && (counted ? reach / counted.divide >= 1e3 : byUnit && reach >= 1e3) ? /^(\s?)(k|K|M)\s*([$\u20ac\u00a3\u00a5])$/.exec(counted ? units.post : unit) : null;
    if (stepUp) {   // (1,500 k€ on an axis becomes 1.5M€: the scale steps up, never "1,500k€"; " k€" keeps its space: "1 M€")
      const times = counted ? 1 : byUnit.divide, real = size * times, step = options.step ? options.step * times : 0, div = options.top ? chartCompactDiv(Math.abs(options.top) * times) : 0;
      return sign + units.pre + chartLocal(chartCompact(real, step, div)).replace(/(k|M|bn)$/, found => (stepUp[1] ? '\u00a0' : '') + found) + stepUp[3];
    }
    if (counted) return sign + units.pre + written(size / counted.divide) + units.post;
    if (byUnit) return sign + units.pre + chartNumberText(size, group) + (bare.length <= (options.post || 99) ? unit : '');   // (the unit says the numbers are already counted in it, so no second "k")
    const scaled = /^(k|K|M|bn)$/.test(units.post.trim()), post = scaled ? '' : [units.post, unit].find(text => text && text.trim().length <= (options.post || 99)) || '';
    const factor = !scaled && options.compact && /^(k|K|M|bn)$/.test(post.trim()) ? CHART_SCALE[post.trim()] : 0;
    if (factor) return sign + units.pre + chartCompactLocal(size * factor, options.step ? options.step * factor : 0, '', options.top ? chartCompactDiv(Math.abs(options.top) * factor) : 0);   // (a unit of k or M with big numbers steps up: 1,500 k is "1.5M", never "1.5kk")
    const ending = post === '%' && !units.post.trim() ? percentText('') : post;   // (data-unit="%": the language's percent, "25 %" in French)
    if (options.compact && post.trim() === '%') return sign + units.pre + written(size) + ending;   // (a percent is never shortened: "1,500%", never "1.5k%")
    return sign + units.pre + (scaled || options.compact ? chartCompactLocal(size, options.step, ending) : written(size) + ending);
  }
  /** A step fine enough to write `value` shortened without rounding it (2450 gives 10: "2.45k"; 2000 gives 1000: "2k"). */
  function chartExactStep(value) {
    let step = 1;
    while (step < 1e12 && Math.abs(value) % (step * 10) === 0 && value !== 0) step *= 10;
    return step;
  }
  /** The text of a target line: its label and the value shortened and grouped like the axis numbers ("Goal 2M" beside "1M" and "3M"), never rounded. */
  function chartTargetText(label, value, token, unit) {
    return (label ? label + ' ' : '') + chartAmount(value, token, unit, { compact: true, step: chartExactStep(value) });
  }
  /** The seconds between two marks that follow each other: `per` each, but all `count` of them within `total`. */
  function chartStagger(count, per, total) { return Math.min(per, total / Math.max(1, count - 1)); }
  /** The fill of each series: its own colour (data-colour on its header cell), else the tokens --chart-1 to --chart-8 and --chart-hi of the slide: the highlighted one stands out and the rest are muted, or one colour each. */
  function chartSeriesColours(series) {
    const bold = Array.from({ length: 8 }, (x, k) => 'var(--chart-' + (k + 1) + ')');
    const muted = ['color-mix(in srgb, var(--color-text-muted) 75%, var(--color-background))'].concat(Array.from({ length: 6 }, (x, k) => 'color-mix(in srgb, var(--chart-' + (k + 1) + ') 58%, var(--color-background))'));
    const lead = series.some(item => item.highlight);
    let quiet = 0;
    return series.map((item, s) => item.colour || (lead ? (item.highlight ? 'var(--chart-hi)' : muted[quiet++ % muted.length]) : bold[s % bold.length]));
  }
  /** Label heights `ys` (in order of position) moved apart by at least `gap` and kept between `min` and `max`: one new y for each. */
  function chartSpread(ys, gap, min, max) {
    const order = ys.map((y, i) => i).sort((a, b) => ys[a] - ys[b]), out = ys.slice();
    order.forEach((index, k) => { out[index] = Math.max(ys[index], k ? out[order[k - 1]] + gap : min); });
    for (let k = order.length - 1; k >= 0; k--) out[order[k]] = Math.min(out[order[k]], k < order.length - 1 ? out[order[k + 1]] - gap : max);
    return out;
  }
  /** A difference in percentage points as words: "1 pt", "22 pts". */
  function chartPointsText(diff) { return ui(Math.abs(diff) === 1 ? 'chart.point' : 'chart.points', { n: chartNumberText(Math.abs(diff)) }); }
  /** The difference of `value` to `base` as text and whether it is good news: percents in points ("+10 pts"), a base above 0 in whole percent ("+12%", "−5%"),
      else the plain difference in the unit of `token`; `better` "lower" makes a drop the good news. */
  function chartDeltaOf(value, base, token, unit, better) {
    const diff = value - base, sign = diff > 0 ? '+' : diff < 0 ? '\u2212' : '', percent = Math.round(diff / Math.abs(base || 1) * 100);
    const good = (better === 'lower' ? -1 : 1) * (base > 0 && chartUnits(token).post !== '%' && unit !== '%' ? percent : diff) >= 0;
    if (chartUnits(token).post === '%' || unit === '%') return { text: sign + chartPointsText(diff), up: good };
    if (base > 0) return { text: (percent > 0 ? '+' : percent < 0 ? '\u2212' : '') + percentText(Math.abs(percent)), up: good };
    return { text: sign + chartAmount(Math.abs(diff), token, unit), up: good };
  }
  /** The target as a sentence for the reading view: "Target: 80%.", or "Goal: 80%." for a label "Goal" (the label is not said twice). */
  function chartTargetWords(figure, setup) {
    const label = (figure.getAttribute('data-target-label') || '').trim();
    return label ? setup.targetText.replace(label + ' ', label + ': ') + '.' : ui('reading.chartTarget', { value: setup.targetText });
  }
  /** Shows what belongs to click `at` in the charts of `root`: the series and callouts that are there by now (the others wait, hidden or, in a still copy, marked as not yet there) and the state of a story chart. */
  function chartSeriesStep(root, at, previewing) {
    (root.matches('.chart[data-story]') ? [root] : Array.from(root.querySelectorAll('.chart[data-story]'))).forEach(figure => chartStoryAt(figure, at, previewing !== undefined));   // (first: a copy without a drawing is drawn here)
    root.querySelectorAll('.chart-drawing [data-series-step]').forEach(group => {
      const shown = Number(group.getAttribute('data-series-step')) <= at, comes = shown && !group.classList.contains('is-revealed') && previewing === undefined;
      group.querySelectorAll('.chart-total[data-count-to]').forEach(total => chartTotalCount(total, comes && !motion.reduced && !isCalmMotion()));   // (a running total counts up to the new section's sum; a still copy, Back and calm motion show it at once)
      group.classList.toggle('is-revealed', shown);
      if (previewing !== undefined) group.classList.toggle('is-previewing', !shown);
    });
    root.querySelectorAll('.chart-drawing [data-until]').forEach(part => part.classList.toggle('is-superseded', Number(part.getAttribute('data-until')) <= at));   // (a stacked chart's running total: the next section's click replaces it; a takeaway: the next focus replaces it)
    chartFocusStep(root, at);
  }
  /** A stacked chart's running total (data-count-from, data-count-to, data-count-token, data-count-decimals, data-count-group): counted up from the sum before this section when `animate`, else its final text at once. */
  function chartTotalCount(total, animate) {
    cancelAnimationFrame(total._count || 0);
    const from = Number(total.getAttribute('data-count-from')), to = Number(total.getAttribute('data-count-to')), token = total.getAttribute('data-count-token'), decimals = Number(total.getAttribute('data-count-decimals')) || 0;
    const unit = total.getAttribute('data-count-unit') || '', group = Number(total.getAttribute('data-count-group')) || 5, write = value => { total.textContent = chartAmount(value, token, unit, { decimals, group }); };   // (the thousands marks of its own chart, as drawn)
    if (!animate || !Number.isFinite(from) || !Number.isFinite(to)) { write(to); return; }
    const began = performance.now(), length = 700;
    const tick = now => { const progress = Math.min(1, (now - began) / length); write(from + (to - from) * (1 - Math.pow(1 - progress, 3))); if (progress < 1) total._count = requestAnimationFrame(tick); };
    total._count = requestAnimationFrame(tick);
  }
  /** The click the chart is at now: the slide's, when it is the one on show; a slide that is not on show (the editor's canvas, a copy) is at its end. */
  function chartStepNow(figure) {
    const scene = figure.closest('.scene');
    if (!scene) return 0;
    return scene === currentScene() ? state.step : stepsOf(scene);
  }
  /** Everything the drawings need to know about the figure's options and series. */
  function chartMultiSetup(figure, rows, series, unit, kind) {
    const attr = name => (figure.getAttribute(name) || '').trim();
    const target = parseFloat(attr('data-target')), compare = series.findIndex(item => item.name.toLowerCase() === attr('data-compare').toLowerCase());
    const found = series.findIndex(item => item.highlight), lead = Math.max(0, found);
    const targetLabel = attr('data-target-label');
    return {
      rows, series, unit, kind, compare: attr('data-compare') ? compare : -1, lead, colours: chartSeriesColours(series),
      labels: ['all', 'last', 'none'].includes(attr('data-labels')) ? attr('data-labels') : '',
      target: Number.isFinite(target) && attr('data-stack') !== 'percent' ? target : null,   // (shares of 100% have no absolute target)
      targetText: chartTargetText(targetLabel, target, rows[0].values[0].valueText, unit),
      percent: attr('data-stack') === 'percent', gap: clamp(parseFloat(attr('data-stack-gap')) || 0, 0, 12), totals: attr('data-totals') ? attr('data-totals') !== 'none' : attr('data-stack') !== 'percent',   // (stacked bars: shares of 100%, px between sections, the sum at the bar's end)
      reveal: figure.hasAttribute('data-reveal-series') ? revealStepOf(figure) : -1,   // (the click of the first series; each next one adds a click)
      value: (i, s) => rows[i].values[s].value,
      text: (i, s) => chartShown(rows[i].values[s], unit),
      token: (i, s) => rows[i].values[s].valueText,
      tip: (i, s) => ' data-tip="' + escapeHtml(series[s].name + ' · ' + rows[i].label + ': ' + chartShown(rows[i].values[s], unit)) + '"',
      delta: i => (compare >= 0 && compare !== lead ? chartDeltaOf(rows[i].values[lead].value, rows[i].values[compare].value, rows[i].values[lead].valueText, unit, attr('data-better')) : null),
    };
  }
  /** The start of a series' group; `offset` seconds is when it starts after the slide comes (--o), the series together within 1 s. */
  function chartSeriesOpen(setup, s, offset) {
    const step = setup.reveal >= 0 && s > 0 ? ' data-series-step="' + (setup.reveal + s) + '"' : '';
    return '<g class="chart-series' + (setup.series[s].highlight ? ' is-highlight' : '') + '"' + chartFocusAttrs(setup.series, s) + ' style="--sc:' + setup.colours[s] + '; --o:' + (chartStagger(setup.series.length, offset, 1) * s).toFixed(2) + 's"' + step + '>';
  }
  /** A series' story highlight as attributes of its parts: data-series (its number), and with a focus data-focus-step (its click) and data-focus-until (the next focus' click, when the focus moves on). */
  function chartFocusAttrs(series, s) {
    const own = series[s].focus, until = chartFocusUntil(series, s);
    if (own === null) return ' data-series="' + s + '"';
    return ' data-series="' + s + '" data-focus-step="' + own + '"' + (until === null ? '' : ' data-focus-until="' + until + '"');
  }
  /** The click that ends the focus of series `s`: the next focus after it, or null (it stays). */
  function chartFocusUntil(series, s) {
    const own = series[s].focus, next = Math.min(...series.map(item => item.focus).filter(step => step !== null && step > own));
    return own !== null && Number.isFinite(next) ? next : null;
  }
  /** Which series of each drawing in `root` are in focus at click `at` (a story highlight): the drawing gets is-focusing and those series is-focus; the others fade to a quarter of their own colour (css). */
  function chartFocusStep(root, at) {
    root.querySelectorAll('.chart-drawing').forEach(svg => {
      const lit = new Set(Array.from(svg.querySelectorAll('.chart-series[data-focus-step]')).filter(group => Number(group.dataset.focusStep) <= at && !(Number(group.dataset.focusUntil) <= at)).map(group => group.dataset.series));
      svg.classList.toggle('is-focusing', lit.size > 0);
      svg.querySelectorAll('[data-series]').forEach(part => part.classList.toggle('is-focus', lit.has(part.dataset.series)));
    });
  }
  /** The series that carries the delta labels: the later of the two it compares, so they show when both are there. */
  function chartDeltaSeries(setup) { return Math.max(setup.lead, setup.compare); }
  /** The keys of the series (name and colour of each) in rows at the top, a new row when the next one would run past the chart: { svg, height }. */
  function chartLegendSvg(setup, figure) {
    let x = 0, row = 0, svg = '';
    setup.series.forEach((item, s) => {
      const width = 34 + chartTextWidth(item.name, CHART_LABEL.size, figure);
      if (x > 0 && x + width > CHART_SIZE.width) { x = 0; row++; }
      svg += '<g class="chart-legend-item" data-series="' + s + '"><rect class="chart-key" style="fill:' + setup.colours[s] + '" x="' + x + '" y="' + (12 + row * 34) + '" width="24" height="24" rx="6"/><text class="chart-label chart-legend" x="' + (x + 34) + '" y="' + (32 + row * 34) + '">' + escapeHtml(item.name) + '</text></g>';
      x += width + 36;
    });
    return { svg, height: 50 + row * 34, rows: row + 1 };
  }
  /** The target line and its label as { line, label } (the label has a halo behind it, so it reads over bars). */
  function chartTargetSvg(setup, line, labelAt) {
    return { line: '<g class="chart-target-group"><line class="chart-target" ' + line + '/></g>', label: '<g class="chart-target-group"><text class="chart-target-label" ' + labelAt + '>' + escapeHtml(setup.targetText) + '</text></g>' };
  }
  /** Draws the marks of every series, then the target line, then the numbers of every series (`marks[s]`, `texts[s]`: their svg), so the line never cuts a number, and the target's label last, so no number covers it. */
  function chartSeriesLayers(setup, marks, texts, offset, target) {
    const layer = parts => parts.map((part, s) => chartSeriesOpen(setup, s, offset) + part + '</g>').join('');
    return layer(marks) + target.line + layer(texts) + target.label;
  }
  /** The height of a bar in the horizontal chart: rows of `count` bars fit in about 360 px, never above 34. */
  function chartHBarSize(n, count) { return clamp(Math.floor((360 / n - (n > 6 ? 8 : 14) - (count - 1) * 4) / count), 6, 34); }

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
    chartGroupAdd([{ value: high, text: setup.token(0, 0) }]);   // (an axis top of five digits: thousands marks from four digits everywhere in the chart)
    const tickTexts = chartZeroTicks(list.map(value => chartAmount(value, setup.token(0, 0), setup.unit, { compact: true, post: 2, step: list.length > 1 ? list[1] - list[0] : 0 })), list), tickWidth = Math.max(...tickTexts.map(text => chartTextWidth(text, 20, figure)));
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
      const text = delta.text + ' ' + ui('chart.vs', { name: series[setup.compare].name }), y = yOf(setup.value(n - 1, setup.lead)) - 44;
      avoid.push(Object.assign(chartLabelBox(figure, text, 22, +last, y, 'above'), { x: +last - chartTextWidth(text, 22, figure) }));
      word += '<text class="chart-delta is-end ' + (delta.up ? 'is-up' : 'is-down') + '" style="--t:1.5s" x="' + last + '" y="' + y.toFixed(1) + '">' + delta.text + ' ' + escapeHtml(ui('chart.vs', { name: series[setup.compare].name })) + '</text>';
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
          word += '<text class="chart-delta ' + (delta.up ? 'is-up' : 'is-down') + '" style="--t:' + (i * stagger + .7).toFixed(2) + 's" x="' + at[0].toFixed(1) + '" y="' + at[1].toFixed(1) + '">' + delta.text + '</text>';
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
    chartGroupAdd([{ value: high, text: setup.token(0, 0) }]);
    const deltaTexts = rows.map((row, i) => { const delta = setup.delta(i); return delta ? delta.text + ' ' + ui('chart.vs', { name: series[setup.compare].name }) : ''; });
    const widthOf = (text, size) => (text ? chartTextWidth(text, size, figure) : 0);
    const valueRoom = Math.min(460, Math.max(60, ...rows.flatMap((row, i) => series.map((x, s) => widthOf(setup.text(i, s), 22) + (s === setup.lead && deltaTexts[i] ? widthOf(deltaTexts[i], 20) + 16 : 0)))) + 22);
    const { column: labelColumn, labels } = chartRowLabels(figure, rows);
    const left = labelColumn + (low < 0 ? valueRoom : 0), right = width - valueRoom, scale = (right - left) / (high - low), zero = left - low * scale;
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
        anchors.push({ i, s, x: negative ? x : x + barWidth, y: y + barHeight / 2, box: showValues ? chartLabelBox(figure, setup.text(i, s), valueSize, end, y + barHeight / 2, 'right') : null });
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
