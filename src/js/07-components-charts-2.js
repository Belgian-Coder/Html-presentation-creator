//@ Section 7: charts with several series, the shared parts (stacked bars are in charts-4, the drawings in charts-multi): units and amounts, legend, target line, delta label, series colours, one series per click.
//@ uses: chartSampleText, chartUnitScale, moneyText, chartNumberText, documentDecimalMark, chartCompactDiv, chartLocal, chartCompact, CHART_SCALE, chartCompactLocal, percentText, ui, chartStoryAt, isCalmMotion, currentScene, stepsOf, clamp, revealStepOf, chartShown, escapeHtml, chartTextWidth, CHART_LABEL, CHART_SIZE, slideText (from 07-chart-helpers, 05b-numbers, 04-texts, 07-components-charts-3, 05-sync, 03-helpers, 07-components-charts, 04b-languages)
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
    const muted = ['color-mix(in srgb, var(--color-text-muted) 75%, var(--color-background))'].concat(Array.from({ length: 6 }, (x, k) => 'color-mix(in srgb, var(--chart-' + (k + 1) + ') 74%, var(--color-background))'));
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
  function chartPointsText(diff) { return slideText(Math.abs(diff) === 1 ? 'chart.point' : 'chart.points', { n: chartNumberText(Math.abs(diff)) }); }
  /** The difference of `value` to `base` as text and whether it is good news: percents in points ("+10 pts"), a base above 0 in whole percent ("+12%", "−5%"),
      else the plain difference in the unit of `token`; `better` "lower" makes a drop the good news. */
  function chartDeltaOf(value, base, token, unit, better) {
    const diff = value - base, sign = diff > 0 ? '+' : diff < 0 ? '\u2212' : '', percent = Math.round(diff / Math.abs(base || 1) * 100);
    const points = chartUnits(token).post.trim() === '%' || String(unit || '').trim() === '%';   // ("42 %" too)
    const good = (better === 'lower' ? -1 : 1) * (base > 0 && !points ? percent : diff) >= 0;
    if (points) return { text: sign + chartPointsText(diff), up: good };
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
    if (previewing === undefined) (root.matches('.chart') ? [root] : Array.from(root.querySelectorAll('.chart'))).forEach(figure => chartTableCue(figure, at));
  }
  /** The chart's table is read aloud though not seen: its columns whose click has not come are not (data-cue-hidden: taken off again in saved and still copies). */
  function chartTableCue(figure, at) {
    const story = figure.hasAttribute('data-story'), series = figure.hasAttribute('data-reveal-series') && figure.getAttribute('data-chart') !== 'pie';
    if (!story && !series) return;
    const storyAt = parseInt(figure.getAttribute('data-story-at'), 10);
    const shown = story ? (Number.isFinite(storyAt) ? storyAt + 1 : Infinity) : Math.max(1, at - revealStepOf(figure) + 1);
    figure.querySelectorAll('table tr').forEach(row => Array.from(row.children).forEach((cell, column) => {
      if (column > shown && !cell.hasAttribute('aria-hidden')) { cell.setAttribute('aria-hidden', 'true'); cell.setAttribute('data-cue-hidden', 'aria'); }
      else if (column <= shown && cell.hasAttribute('data-cue-hidden')) { cell.removeAttribute('aria-hidden'); cell.removeAttribute('data-cue-hidden'); }
    }));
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
    const sample = i => chartSampleText((i === undefined ? [] : rows[i].values).concat(rows.flatMap(row => row.values)).map(value => value.valueText), unit);   // (the unit of row i's sums, or of the axis)
    return {
      rows, series, unit, kind, sample, compare: attr('data-compare') ? compare : -1, lead, colours: chartSeriesColours(series),
      labels: ['all', 'last', 'none'].includes(attr('data-labels')) ? attr('data-labels') : '',
      target: Number.isFinite(target) && attr('data-stack') !== 'percent' ? target : null,   // (shares of 100% have no absolute target)
      targetText: chartTargetText(targetLabel, target, sample(), unit),
      percent: attr('data-stack') === 'percent', gap: clamp(parseFloat(attr('data-stack-gap')) || 0, 0, 12), totals: attr('data-totals') ? attr('data-totals') !== 'none' : attr('data-stack') !== 'percent',   // (stacked bars: shares of 100%, px between sections, the sum at the bar's end)
      reveal: figure.hasAttribute('data-reveal-series') ? revealStepOf(figure) : -1,   // (the click of the first series; each next one adds a click)
      value: (i, s) => rows[i].values[s].value,
      text: (i, s) => chartShown(rows[i].values[s], unit),
      token: (i, s) => rows[i].values[s].valueText,
      tip: (i, s) => ' data-tip="' + escapeHtml(series[s].name + ' · ' + rows[i].label + ': ' + chartShown(rows[i].values[s], unit)) + '"',
      delta: i => (compare >= 0 && compare !== lead ? chartDeltaOf(rows[i].values[lead].value, rows[i].values[compare].value, chartSampleText([rows[i].values[lead].valueText, rows[i].values[compare].valueText], unit), unit, attr('data-better')) : null),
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
  /** Which series of each drawing in `root` are in focus at click `at` (a story highlight): the drawing gets is-focusing and those series is-focus; the others fade to 45% of their own colour (css). */
  function chartFocusStep(root, at) {
    root.querySelectorAll('.chart-drawing').forEach(svg => {
      const lit = new Set(Array.from(svg.querySelectorAll('.chart-series[data-focus-step]')).filter(group => Number(group.dataset.focusStep) <= at && !(Number(group.dataset.focusUntil) <= at)).map(group => group.dataset.series));
      svg.classList.toggle('is-focusing', lit.size > 0);
      svg.classList.toggle('has-takeaway', lit.size > 0 && !!svg.querySelector('.chart-note.is-takeaway'));   // (the takeaway says it: the per-row differences step back, css)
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

