//@ Section 7: stacked bars (upright, in rows, or as shares of 100%): a colour for each section, names for thin sections outside the bar, totals, gaps, one section per click.
//@ uses: chartSeriesColours, chartSeriesOf, chartRowsOf, chartGroupAdd, chartAmount, chartGroupFrom, CHART_SIZE, chartRowLabels, chartTextWidth, clamp, chartLabelLayout, CHART_LABEL, chartTicks, chartAxisTop, chartZeroTicks, percentText, chartLegendSvg, chartStagger, chartGridSvg, escapeHtml, chartLabelBox, chartSpread, chartTargetSvg, chartSeriesLayers, chartLabelSvg, ui, chartCrowded, chartShow, chartNotesDraw, slideText, slideTextLang (from 07-components-charts-2, 07-components-charts, 07-chart-helpers, 03-helpers, 05b-numbers, 07-components-charts-3, 04-texts, 04b-languages, 07-components-charts-multi)
//@ where: shared
  /* ---- Stacked bars ----
     data-chart="stacked" (upright), "hstacked" or "hbar" with data-stack (in rows, a benchmark): one bar per row, one section per value column. A section's colour is on
     its header cell (<th data-colour="var(--color-teal)"> or a hex colour), else the theme's --chart-1 to --chart-8 (chartSeriesColours). Options on the figure:
     data-stack="percent" (each bar as shares of 100%, the axis 0 to 100%), data-stack-gap="4" (px between sections, the ends rounded), data-totals="show|none" (the sum
     at the bar's end; shown for absolute bars, left out for shares), data-reveal-series (each click adds the next section to every bar, the totals follow).
     A section too small for its number gets it beside the bar (upright) or above it (rows), with a short leader, when there is room; else only the hover tip names it. */
  /** A colour written on a header cell: a theme token ("var(--color-teal)") or a hex colour, nothing else (it lands in a style attribute); '' when it is neither. */
  function chartCleanColour(text) {
    const colour = String(text || '').trim();
    return /^(#[0-9a-f]{3,8}|var\(--[a-z0-9-]+\))$/i.test(colour) ? colour : '';
  }
  /** A colour as the browser draws it ("#2dd4bf" becomes "rgb(45, 212, 191)", a theme token its value on this figure): outside the slide a token has no meaning. */
  function chartResolve(figure, colour) {
    const probe = figure.appendChild(document.createElement('i'));
    probe.style.color = colour;
    const shown = getComputedStyle(probe).color;
    probe.remove();
    return shown;
  }
  /** The colour of every series of the figure as drawn, resolved (the editor's swatches and the grid's chips). */
  function chartSeriesShown(figure) {
    return chartSeriesColours(chartSeriesOf(figure, chartRowsOf(figure))).map(colour => chartResolve(figure, colour));
  }
  /** The sections of one bar along the value axis: { spans: [{ from, to }] (positive values stack up from 0, negative ones down), low, high }; `percent` turns every value into its share of the bar (0 to 100). */
  function chartStackSpans(values, percent) {
    const size = percent ? values.reduce((sum, value) => sum + Math.max(0, value), 0) || 1 : 1;
    let up = 0, down = 0;
    const spans = values.map(raw => {
      const value = percent ? Math.max(0, raw) / size * 100 : raw;
      if (value >= 0) { up += value; return { from: up - value, to: up }; }
      down += value;
      return { from: down - value, to: down };
    });
    return { spans, low: down, high: up };
  }
  /** The path of a box with the corners named in `corners` ("tl tr br bl", any of them) rounded by `radius`. */
  function chartRoundedBox(x, y, w, h, radius, corners) {
    const r = Math.min(radius, w / 2, h / 2), f = number => +number.toFixed(1);
    const [tl, tr, br, bl] = ['tl', 'tr', 'br', 'bl'].map(key => (corners.includes(key) ? r : 0));
    const arc = (size, x2, y2) => (size ? 'A' + f(size) + ',' + f(size) + ' 0 0 1 ' + f(x2) + ',' + f(y2) : '');
    return 'M' + f(x + tl) + ',' + f(y) + 'H' + f(x + w - tr) + arc(tr, x + w, y + tr) + 'V' + f(y + h - br) + arc(br, x + w - br, y + h) + 'H' + f(x + bl) + arc(bl, x, y + h - bl) + 'V' + f(y + tl) + arc(tl, x + tl, y) + 'Z';
  }
  /** The height in drawing units (of a drawing `width` wide) that the slide leaves a chart below its caption, 0 when the page cannot say (a copy that is not laid out). */
  function chartRoomBelow(figure, width) {
    const scene = figure.closest('.scene'), box = figure.getBoundingClientRect(), caption = figure.querySelector('figcaption');
    if (!scene || !box.width) return 0;
    const sceneBox = scene.getBoundingClientRect(), scale = box.width / width, taken = caption ? caption.getBoundingClientRect().height : 0;
    const room = (sceneBox.bottom - box.top - taken - sceneBox.height * .07) / scale;
    return room > 120 ? Math.floor(room) : 0;
  }
  /** The most decimals the data of `setup` has: a total never shows more, so whole data gives whole totals. */
  function chartStackDecimals(setup) { return Math.max(0, ...setup.rows.flatMap((row, i) => setup.series.map((x, s) => ((/[.,](\d{1,2})\D*$/.exec(setup.token(i, s)) || [])[1] || '').length))); }
  /** The sum of each stacked bar of `setup` as the end of the bar writes it (the reading view's Total column): one text a row. */
  function chartStackTotals(setup) {
    const sums = setup.rows.map((row, i) => setup.series.reduce((sum, x, s) => sum + setup.value(i, s), 0)), decimals = chartStackDecimals(setup);
    const sample = i => (setup.sample ? setup.sample(i) : setup.token(i, 0));
    chartGroupAdd(sums.map((value, i) => ({ value, text: sample(i) })));
    return sums.map((value, i) => chartAmount(value, sample(i), setup.unit, { decimals, group: chartGroupFrom }));
  }
  /** The frame of stacked bars: where a value stands (place), where bar i is centred (centre), the bar thickness, the drawing's height, the label layout (upright bars)
      and the plot's edges (frame); `sizes` holds the axis (ticks, span), the legend, the room kept for a target label and the axis numbers, totalOf and hidden. */
  function chartStackFrame(figure, setup, horizontal, sizes) {
    const { rows } = setup, n = rows.length, count = setup.series.length, { width, height: baseHeight, labelSpace, valueSpace } = CHART_SIZE;
    const { ticks, span, legend, targetRoom, tickRoom, totalOf, hidden } = sizes;
    if (horizontal) {
      const side = chartRowLabels(figure, rows), totalRoom = setup.totals && !hidden ? Math.max(...rows.map((row, i) => chartTextWidth(totalOf(i, count - 1), 24, figure))) + 26 : 26;
      const left = side.column + (ticks.low < 0 ? totalRoom : 0), scale = (width - totalRoom - left) / span, zero = left - ticks.low * scale;
      const room = chartRoomBelow(figure, width), budget = Math.max(n * 14, Math.min(room || 440, 520) - legend.height - 24 - 64), rowHeight = Math.min(84, Math.floor(budget / n)), top = legend.height + 24, bottom = top + n * rowHeight;
      return {
        thick: clamp(Math.round(rowHeight * .58), 10, 48),
        place: value => zero + value * scale,
        centre: i => top + rowHeight * (i + .5),
        height: bottom + 64,
        frame: { top, bottom, rowHeight, labels: side.labels, column: side.column, left, right: width - totalRoom },
      };
    }
    const plotHeight = baseHeight - labelSpace - valueSpace, columnWidth = (width - targetRoom - tickRoom) / n;   // (a target's label stands right of its line)
    const labelSet = chartLabelLayout(figure, rows.map(row => row.label), Math.max(40, columnWidth - CHART_LABEL.gap));
    const place = value => legend.height + valueSpace + (ticks.high - value) / span * plotHeight;
    return {
      thick: Math.min(150, columnWidth * .56),
      place,
      centre: i => tickRoom + columnWidth * (i + .5),
      height: legend.height + baseHeight + (labelSet.maxLines - 1) * Math.round(labelSet.size * CHART_LABEL.lineHeight),
      labelSet,
      frame: { columnWidth, top: place(ticks.high), bottom: place(ticks.low) },
    };
  }
  /** Stacked bars, step 1: the axis, the room around the plot and the sizes and texts the other steps share. */
  function stackedScale(figure, setup, horizontal) {
    const { rows, series } = setup, n = rows.length, count = series.length, { width, height: baseHeight } = CHART_SIZE;
    const stacks = rows.map((row, i) => chartStackSpans(series.map((x, s) => setup.value(i, s)), setup.percent));
    const extra = (setup.target === null ? [] : [setup.target]).concat(chartAxisTop(figure)), hidden = setup.labels === 'none';
    const ticks = setup.percent ? { low: 0, high: 100, list: [0, 25, 50, 75, 100] } : chartTicks(Math.min(0, ...extra, ...stacks.map(stack => stack.low)), Math.max(0, ...extra, ...stacks.map(stack => stack.high)));
    if (!setup.percent) chartGroupAdd([{ value: ticks.high, text: setup.sample() }]);   // (the axis top and the totals: five digits there make thousands marks start at four digits in the whole chart)
    const tickTexts = chartZeroTicks(ticks.list.map(value => (setup.percent ? percentText(value) : chartAmount(value, setup.sample(), setup.unit, { compact: true, post: 2, step: ticks.list.length > 1 ? ticks.list[1] - ticks.list[0] : 0 }))), ticks.list);
    const tickText = value => tickTexts[ticks.list.indexOf(value)];
    const textOf = (i, s) => (setup.percent ? percentText(Math.round(stacks[i].spans[s].to - stacks[i].spans[s].from)) : setup.text(i, s));
    const cumulative = (i, s) => series.slice(0, s + 1).reduce((sum, x, k) => sum + (setup.percent ? Math.max(0, setup.value(i, k)) : setup.value(i, k)), 0);
    const decimals = chartStackDecimals(setup);
    if (setup.totals && !setup.percent) chartGroupAdd(rows.map((row, i) => ({ value: cumulative(i, count - 1), text: setup.sample(i) })));   // (a total of five digits: the cells' thousands marks start at four digits too, so cells and totals look alike)
    const group = chartGroupFrom, totalOf = (i, s) => chartAmount(cumulative(i, s), setup.sample(i), setup.unit, { decimals, group });
    const headOf = (i, s) => Math.max(0, ...stacks[i].spans.slice(0, s + 1).map(span => span.to));   // (where the bar ends when sections 0 to s are there)
    const legend = chartLegendSvg(setup, figure), span = ticks.high - ticks.low;
    const dropped = setup.percent ? rows.flatMap((row, i) => series.filter((x, s) => setup.value(i, s) < 0).map(item => row.label + ' \u00b7 ' + item.name)) : [], droppedRoom = dropped.length ? 36 : 0;
    const targetRoom = setup.target !== null && !horizontal ? Math.ceil(chartTextWidth(setup.targetText, 22, figure)) + 24 : 0, plotRight = width - targetRoom;
    const tickWidth = Math.max(...ticks.list.map(value => chartTextWidth(tickText(value), 20, figure)));
    const halfTotal = setup.totals && !hidden && !horizontal ? Math.max(...rows.map((row, i) => chartTextWidth(totalOf(i, count - 1), 36, figure))) / 2 + 8 : 0;   // (an upright total stands over its bar: the axis numbers keep clear of half of it)
    const room0 = Math.min((width - targetRoom) / n / 2 - Math.min(150, (width - targetRoom) / n * .56) / 2 - 8, (width - targetRoom) / n / 2 - halfTotal), tickRoom = horizontal || tickWidth <= room0 ? 0 : Math.ceil(tickWidth) + 10;   // (upright: when the numbers would not fit before the first bar, the plot starts right of a margin for them)
    const stackFrame = chartStackFrame(figure, setup, horizontal, { ticks, span, legend, targetRoom, tickRoom, totalOf, hidden });
    const { place, centre, thick, labelSet, frame } = stackFrame, height = stackFrame.height + droppedRoom;
    const box = (i, lo, hi) => (horizontal ? [lo, centre(i) - thick / 2, hi - lo, thick] : [centre(i) - thick / 2, lo, thick, hi - lo]);
    const nearTarget = value => setup.target !== null && Math.abs(place(value) - place(setup.target)) < (horizontal ? 60 : 30);
    const stagger = chartStagger(n, .04, .6), size = horizontal ? clamp(thick - 10, 12, 23) : 23, outSize = 22;   // (round 302: 23 and 22 design px, at least 24 px on a 1920 screen)
    return { stacks, hidden, ticks, tickText, tickWidth, tickRoom, textOf, cumulative, decimals, group, totalOf, headOf, legend, dropped, plotRight, place, centre, thick, labelSet, frame, height, box, nearTarget, stagger, size, outSize };
  }
  /** Stacked bars, step 2: the sections of every bar, with the numbers that fit inside and the totals; the others are kept in `outside`. */
  function stackedSections(figure, setup, horizontal, g) {
    const { rows, series } = setup, count = series.length;
    const { stacks, hidden, textOf, cumulative, decimals, group, totalOf, headOf, place, centre, thick, box, stagger, size, outSize } = g;
    const marks = [], words = series.map(() => ''), anchors = [], avoid = [], outside = rows.map(() => []);
    series.forEach((item, s) => {
      let mark = '';
      rows.forEach((row, i) => {
        const { from, to } = stacks[i].spans[s], c = centre(i), t = (i * stagger).toFixed(2) + 's';
        const start = setup.gap && Math.abs(from) > 1e-9 ? place(from) + Math.sign(place(to) - place(from)) * setup.gap : place(from);
        const lo = Math.min(start, place(to)), hi = Math.max(start, place(to));
        if (hi - lo >= .5) {
          const ends = to > 0 && to === stacks[i].high ? (horizontal ? 'tr br' : 'tl tr') : to < 0 && to === stacks[i].low ? (horizontal ? 'tl bl' : 'bl br') : '';   // (only the end of the whole bar is round)
          mark += '<path class="chart-' + (horizontal ? 'hbar' : 'bar') + ' is-segment" style="--t:' + t + '"' + setup.tip(i, s) + ' d="' + chartRoundedBox(...box(i, lo, hi), 10, ends) + '"/>';
          anchors.push({ i, s, x: horizontal ? hi : c, y: horizontal ? c : lo });
          const text = textOf(i, s), wide = chartTextWidth(text, size, figure);
          if (!hidden && setup.labels !== 'last') {
            if (horizontal ? thick >= 22 && hi - lo >= wide + 14 : hi - lo >= 28 && wide <= thick - 10) {
              words[s] += '<text class="chart-seg-label" style="--t:' + t + '; font-size:' + size + 'px" x="' + ((horizontal ? (lo + hi) / 2 : c)).toFixed(1) + '" y="' + (horizontal ? c + size * .35 : (lo + hi) / 2 + 7).toFixed(1) + '">' + escapeHtml(text) + '</text>';
            } else outside[i].push({ s, text, mid: (lo + hi) / 2, wide: chartTextWidth(text, outSize, figure), t });
          }
        }
        if (setup.totals && !hidden && ((setup.reveal >= 0 && !(s === 0 && count > 1)) || s === count - 1)) {   // (with a section per click the total grows with each one: a click hides the one before it)
          const text = totalOf(i, s), at = horizontal ? [place(headOf(i, s)) + 12, c + 8] : [c, place(headOf(i, s)) - 12];
          if (setup.target !== null && s === count - 1) {   // (the total stays on its bar; a plate of the background breaks the target line behind it, so 170 never reads as over a budget of 200)
            const line = place(setup.target), wide = chartTextWidth(text, 30, figure);
            if (horizontal ? line > at[0] - 4 && line < at[0] + wide + 4 : line > at[1] - 30 && line < at[1] + 6) words[s] += '<rect class="chart-total-plate" style="--t:' + t + '" x="' + (horizontal ? at[0] - 6 : at[0] - wide / 2 - 8).toFixed(1) + '" y="' + (at[1] - 28).toFixed(1) + '" width="' + (wide + (horizontal ? 12 : 16)).toFixed(1) + '" height="36" rx="8"/>';
          }
          if (s === count - 1) avoid.push(chartLabelBox(figure, text, 36, at[0], horizontal ? c : at[1], horizontal ? 'right' : 'above'));
          const rise = place(headOf(i, s)) - place(s ? headOf(i, s - 1) : 0), ride = setup.reveal < 0 ? ' is-riding' : '';   // (all at once: the total rides the last section's end and counts up; one per click counts itself, chartTotalCount)
          words[s] += '<text class="chart-value chart-total' + ride + (horizontal ? ' is-start' : '') + '" style="--t:' + t + (ride ? '; --ride-' + (horizontal ? 'x:' : 'y:') + (-rise).toFixed(1) + 'px' : '') + '"' + (setup.reveal >= 0 && s < count - 1 ? ' data-until="' + (setup.reveal + s + 1) + '"' : '') + (setup.reveal >= 0 && s > 0 ? ' data-count-from="' + cumulative(i, s - 1) + '" data-count-to="' + cumulative(i, s) + '" data-count-token="' + escapeHtml(setup.sample(i)) + '" data-count-decimals="' + decimals + '" data-count-group="' + group + '" data-count-unit="' + escapeHtml(setup.unit || '') + '"' : '') + ' x="' + at[0].toFixed(1) + '" y="' + at[1].toFixed(1) + '">' + escapeHtml(text) + '</text>';
        }
      });
      marks.push(mark);
    });
    return { marks, words, anchors, avoid, outside };
  }
  /** Stacked bars, step 3: the numbers of thin sections beside the bar (or above it) with a leader, spread so none touch; none when there is no room. */
  function stackedOutsideLabels(figure, setup, horizontal, g, { words, avoid, outside }) {
    const { rows } = setup, n = rows.length, { width } = CHART_SIZE;
    const { place, centre, thick, frame, outSize } = g;
    rows.forEach((row, i) => {
      const c = centre(i), edge = c + thick / 2, textX = edge + 30, room = i === n - 1 ? width - textX : frame.columnWidth - thick - 36;
      const list = outside[i].filter(item => (horizontal ? frame.rowHeight - thick >= 30 : item.wide <= room && !(i === n - 1 && setup.target !== null && Math.abs(item.mid - place(setup.target)) < 20)));   // (the last bar's number may stand where the target's label does)
      if (!list.length) return;
      const gap = horizontal ? Math.max(...list.map(item => item.wide)) + 12 : 24;
      const spread = chartSpread(list.map(item => item.mid), gap, horizontal ? frame.left : frame.top, horizontal ? frame.right : frame.bottom);
      list.forEach((item, k) => {
        const at = spread[k], edgeY = c - thick / 2;
        words[item.s] += '<line class="chart-leader" x1="' + (horizontal ? item.mid : edge + 4).toFixed(1) + '" y1="' + (horizontal ? edgeY - 2 : item.mid).toFixed(1) + '" x2="' + (horizontal ? at : edge + 22).toFixed(1) + '" y2="' + (horizontal ? edgeY - 10 : at).toFixed(1) + '"/>' +
          '<text class="chart-seg-label is-outside" style="--t:' + item.t + '; font-size:' + outSize + 'px; text-anchor:' + (horizontal ? 'middle' : 'start') + '" x="' + (horizontal ? at : textX).toFixed(1) + '" y="' + (horizontal ? edgeY - 14 : at + 6).toFixed(1) + '">' + escapeHtml(item.text) + '</text>';
        avoid.push(horizontal ? { x: at - item.wide / 2, y: edgeY - 32, w: item.wide, h: 24 } : { x: textX, y: at - 14, w: item.wide, h: 24 });
      });
    });
  }
  /** Stacked bars, step 4: the target line and its label (its box goes into `avoid`). */
  function stackedTarget(figure, setup, horizontal, g, avoid) {
    const { width } = CHART_SIZE, { place, frame, plotRight } = g;
    if (setup.target === null) return { line: '', label: '' };
    const at = place(setup.target), label = chartTextWidth(setup.targetText, 22, figure) + 12;
    if (horizontal) {
      const x = Math.min(at, width - 120);
      avoid.push({ x: x - label / 2, y: frame.bottom + 40, w: label, h: 30 });
      return chartTargetSvg(setup, 'x1="' + at.toFixed(1) + '" x2="' + at.toFixed(1) + '" y1="' + (frame.top - 6) + '" y2="' + frame.bottom + '"', 'x="' + x.toFixed(1) + '" y="' + (frame.bottom + 60) + '" style="text-anchor:middle"');
    }
    avoid.push({ x: plotRight + 8, y: at - 18, w: label, h: 30 });
    return chartTargetSvg(setup, 'x1="0" x2="' + plotRight + '" y1="' + at.toFixed(1) + '" y2="' + at.toFixed(1) + '"', 'x="' + (plotRight + 10) + '" y="' + (at + 7).toFixed(1) + '" style="text-anchor:start"');
  }
  /** Stacked bars of the series of `setup`: upright or, with `horizontal`, in rows; draws them with their legend, target, totals and callouts. */
  function drawStackedBars(figure, setup, horizontal) {
    const { rows } = setup, { width, height: baseHeight } = CHART_SIZE, g = stackedScale(figure, setup, horizontal);
    const { ticks, tickText, tickWidth, tickRoom, legend, dropped, plotRight, place, centre, thick, labelSet, frame, height, nearTarget } = g;
    let svg = '<svg class="chart-drawing is-multi is-stacked' + (setup.gap ? ' is-gapped' : '') + '" viewBox="0 0 ' + width + ' ' + height + '" aria-hidden="true">';
    svg += chartGridSvg(ticks, value => { const at = place(value).toFixed(1); return horizontal ? 'x1="' + at + '" x2="' + at + '" y1="' + (frame.top - 6) + '" y2="' + frame.bottom + '"' : 'x1="0" x2="' + plotRight + '" y1="' + at + '" y2="' + at + '"'; });
    if (horizontal || tickRoom || tickWidth <= frame.columnWidth / 2 - thick / 2 - 8) {   // (upright: the numbers stand left of the first bar, in a margin of their own when the bars are many)
      svg += ticks.list.map((value, i) => (nearTarget(value) ? '' : '<text class="chart-tick' + (horizontal ? ' is-below' : '') + '" style="--i:' + i + '" x="' + (horizontal ? place(value).toFixed(1) : 2) + '" y="' + (horizontal ? frame.bottom + 26 : (place(value) - 8).toFixed(1)) + '">' + escapeHtml(tickText(value)) + '</text>')).join('');
    }
    const parts = stackedSections(figure, setup, horizontal, g), { marks, words, anchors, avoid } = parts;
    stackedOutsideLabels(figure, setup, horizontal, g, parts);
    const target = stackedTarget(figure, setup, horizontal, g, avoid);
    svg += chartSeriesLayers(setup, marks, words, .35, target);
    if (horizontal) {
      rows.forEach((row, i) => {
        const lines = frame.labels.lines[i], lineHeight = Math.round(frame.labels.size * CHART_LABEL.lineHeight);
        svg += chartLabelSvg('chart-label is-row', frame.column - 14, (centre(i) - lines.length * lineHeight / 2 + frame.labels.size * .88).toFixed(1), frame.labels.size, lines, row.label);
      });
    } else rows.forEach((row, i) => { svg += chartLabelSvg('chart-label', centre(i).toFixed(1), legend.height + baseHeight - 12, labelSet.size, labelSet.lines[i], row.label); });
    if (dropped.length) svg += '<text class="chart-label is-negative-note" x="' + (width / 2) + '" y="' + (height - 10) + '"' + (slideTextLang() ? ' lang="' + slideTextLang() + '"' : '') + ' style="text-anchor:middle; font-size:20px">' + escapeHtml(dropped.slice(0, 3).join(', ') + (dropped.length > 3 ? ', \u2026' : '') + ' (' + slideText('chart.negativeNotShown') + ')') + '</text>';
    chartCrowded[legend.rows > 1 ? 'add' : 'delete'](figure);
    chartShow(figure, svg + legend.svg + '</svg>');
    chartNotesDraw(figure, rows, anchors, setup.reveal, avoid);
  }
