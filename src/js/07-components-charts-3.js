//@ Section 7: story charts (one state per click: bars and lines that morph, rows that change places) and click-in callouts (data-note on a cell).
//@ uses: chartSampleText, clamp, chartTextWidth, chartAmount, escapeHtml, chartSeriesStep, chartStepNow, CHART_SIZE, chartLabelLayout, chartGridSvg, chartLabelSvg, chartColumnLabels, chartTicks, chartGroupAdd, chartShown, revealStepOf, chartShow, drawChart, chartUnitOf (from 03-helpers, 07-components-charts, 07-components-charts-2, 07-chart-helpers)
//@ where: shared
  /* ---- Story charts and callouts ----
     A chart with data-story and several value columns shows ONE column at a time: the first at the chart's own click, the next at each click
     after it (the same count as data-reveal-series, see chartSeriesLastStep). A click morphs every bar, point, number and the big state label
     (the column's name) to the next column; with data-sort="value" the horizontal bars also change places. chartStoryAt (called by
     chartSeriesStep, so by applyCueState) is the only way in: a still copy and Back set the state at once. The state is on the figure as
     data-story-at. A table cell with data-note="text" (and data-note-step="click") gets a callout, a pill with a leader line to its mark;
     chartNotesDraw puts it next to the mark, clear of the plot edges and the numbers. A note comes with its click like a series
     (data-series-step, toggled by chartSeriesStep); in a story chart it shows while its column is the state on show. */
  const chartStoryless = new WeakSet();   // (figures chartStoryAt has had drawn)
  const chartStories = new WeakMap();   // (figure: { count, k (the state on show or on its way), frame, run, moving (a morph is under way), svg, target(k), paint(frame), settle(frame) })
  const CHART_STORY_MS = 1100;

  /** A cell's text split into its number and its note: "34 [v2 launch @2]" gives { value: "34", note: "v2 launch", step: 2 }. */
  function chartNoteSplit(text) {
    const found = /^(.*?)\s*\[([^[\]]*?)(?:\s*@\s*(\d+))?\]\s*$/.exec(String(text));
    return found ? { value: found[1], note: found[2].trim(), step: Number(found[3]) || 0 } : { value: String(text).trim(), note: '', step: 0 };
  }
  /** A line of the Rows field cut into its cells at each | that has no \ before it (a cell keeps its "\|": chartWords reads it). */
  function chartCells(line) { return String(line).replace(/\\\|/g, '\u0001').split('|').map(part => part.replace(/\u0001/g, '\\|').trim()); }
  /** A name of the Rows field as meant: "\|" is a |, a leading "\*" a * (neither cuts the line nor highlights). */
  function chartWords(cell) { return String(cell).replace(/\\\|/g, '|').replace(/^\\\*/, '*'); }
  /** A name written for the Rows field (chartWords gives it back); `star`: in a place where a leading * means highlight. */
  function chartEscape(name, star) { const text = String(name).replace(/\|/g, '\\|'); return star ? text.replace(/^\*/, '\\*') : text; }
  /** A value's cell as written in the Rows field: the number, then its note and click in brackets. */
  function chartCellText(value) {
    return value.valueText + (value.note ? ' [' + value.note.replace(/[[\]|]/g, ' ') + (value.noteStep ? ' @' + value.noteStep : '') + ']' : '');
  }
  /** The callouts of a table: { i (row), s (value column), text, step (0: by default) }. */
  function chartNotesOf(rows) {
    return rows.flatMap((row, i) => row.values.map((value, s) => ({ i, s, text: value.note, step: value.noteStep, ...(value.noteLang ? { lang: value.noteLang } : {}) })).filter(item => item.text));
  }
  /** The takeaways of a story highlight: a callout at the largest mark of each series with data-focus-step and data-takeaway, there while its focus is (its click until the next focus). */
  function chartTakeawaysOf(figure, rows) {
    const series = chartSeriesOf(figure, rows);
    if (series.length < 2) return [];
    return series.map((item, s) => ({ item, s })).filter(({ item }) => item.focus !== null && item.takeaway).map(({ item, s }) => {
      const i = rows.reduce((best, row, k) => (row.values[s] && row.values[s].value > rows[best].values[s].value ? k : best), 0);
      const until = chartFocusUntil(series, s);
      return { i, s, text: item.takeaway, step: item.focus, attrs: (until === null ? '' : ' data-until="' + until + '"') + ' style="--sc:' + chartSeriesColours(series)[s] + '"' };
    });
  }
  /** The place of each row in a list sorted by value, largest first (ties keep their order); no sort keeps the order of the table. */
  function chartStoryRanks(values, sort) {
    const order = values.map((value, i) => i);
    if (sort) order.sort((a, b) => values[b] - values[a] || a - b);
    const ranks = [];
    order.forEach((row, place) => { ranks[row] = place; });
    return ranks;
  }
  /** The numbers of `from` a share `t` (0 to 1) of the way to those of `to`. */
  function chartMixed(from, to, t) { return from.map((value, i) => value + (to[i] - value) * t); }
  /** The state (column) a story chart shows at click `at` when its first state comes at click `first`: one per click, never beyond the columns. */
  function chartStoryState(at, first, count) { return clamp(at - first, 0, count - 1); }
  /** A smooth start and stop for a share of the way (0 to 1). */
  function chartEase(t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  /** The box (x, y, w, h) of a number beside a mark: centred above `x` with its baseline at `y` (side "above"), or starting at `x` and centred on `y` ("right"). */
  function chartLabelBox(figure, text, size, x, y, side) {
    const w = chartTextWidth(text, size, figure), h = size + 6;
    return side === 'above' ? { x: x - w / 2, y: y - size, w, h } : { x, y: y - h / 2, w, h };
  }
  /** A number on its way: the written style of `token` (its unit and decimals) for a value in between. */
  function chartStoryAmount(value, token, unit) {
    const decimals = ((/[.,](\d+)/.exec(token) || [])[1] || '').length;
    return chartAmount(Number(value.toFixed(Math.min(decimals, 4))), token, unit);
  }
  /** The place of a callout of `size` (w, h) for the mark at `anchor`: the first spot around it (above right, above left, below right ... then further away, then any free place) that lies inside `bounds`, clear of the `taken` boxes and with a leader line that cuts none of them; else the first one pushed inside. */
  function chartNotePlace(anchor, size, bounds, taken, beside) {
    const spots = beside ? [[1, 0], [1, -1], [1, 1], [-1, 0], [-1, -1], [-1, 1], [0, -1], [0, 1]] : [[1, -1], [-1, -1], [1, 1], [-1, 1], [0, -1], [0, 1], [1, 0], [-1, 0]];   // (beside: a takeaway of bars in rows stands level with its number, in the free column after it)
    const boxes = [54, 110, 170].flatMap(gap => spots.map(([dx, dy]) => ({ x: anchor.x + (dx > 0 ? gap * .5 : dx < 0 ? -gap * .5 - size.w : -size.w / 2), y: anchor.y + (dy > 0 ? gap : dy < 0 ? -gap - size.h : -size.h / 2), w: size.w, h: size.h })));
    const inside = box => box.x >= bounds.x && box.y >= bounds.y && box.x + box.w <= bounds.x + bounds.w && box.y + box.h <= bounds.y + bounds.h;
    const apart = box => taken.every(other => box.x + box.w <= other.x || other.x + other.w <= box.x || box.y + box.h <= other.y || other.y + other.h <= box.y);
    const clear = box => {   // (the leader line from the mark to the box does not cut a number or a bar)
      const x = clamp(anchor.x, box.x, box.x + box.w), y = clamp(anchor.y, box.y, box.y + box.h);
      return [.35, .5, .65, .8].every(t => { const px = anchor.x + (x - anchor.x) * t, py = anchor.y + (y - anchor.y) * t; return taken.every(other => px < other.x || px > other.x + other.w || py < other.y || py > other.y + other.h); });
    };
    const scan = [];   // (then every free place of the plot, the nearest first)
    for (let y = bounds.y; y + size.h <= bounds.y + bounds.h; y += 16) for (let x = bounds.x; x + size.w <= bounds.x + bounds.w; x += 24) scan.push({ x, y, w: size.w, h: size.h });
    const far = box => Math.hypot(box.x + box.w / 2 - anchor.x, box.y + box.h / 2 - anchor.y);
    const all = boxes.concat(scan.sort((a, b) => far(a) - far(b)));
    const found = all.find(box => inside(box) && apart(box) && clear(box)) || all.find(box => inside(box) && apart(box)) || boxes.find(inside);
    if (found) return found;
    return { x: clamp(boxes[0].x, bounds.x, Math.max(bounds.x, bounds.x + bounds.w - size.w)), y: clamp(boxes[0].y, bounds.y, Math.max(bounds.y, bounds.y + bounds.h - size.h)), w: size.w, h: size.h };
  }

  /** The pill of a takeaway on bars in rows (pure): starting at the end of its bar (`anchor`: the bar's end, level with its middle), its bottom edge 30 px above that point (round 308: at 24, 4 px right, the leader grazed the top of its number). */
  function chartTakeawaySpot(anchor, size) { return { x: anchor.x, y: anchor.y - 30 - size.h, w: size.w, h: size.h }; }
  /** True when `box` lies inside `bounds` and overlaps none of the `taken` boxes (pure). */
  function chartBoxFree(box, bounds, taken) {
    return box.x >= bounds.x && box.y >= bounds.y && box.x + box.w <= bounds.x + bounds.w && box.y + box.h <= bounds.y + bounds.h
      && taken.every(other => box.x + box.w <= other.x || other.x + other.w <= box.x || box.y + box.h <= other.y || other.y + other.h <= box.y);
  }
  /** The callouts as SVG groups (empty parts: chartNotesPlace sets their places); each comes at its click, a story chart's by default with its column; a takeaway (`attrs`: its colour and end) at its focus. */
  function chartNotesSvg(items, base, story) {
    return items.map(item => '<g class="chart-note' + (story ? ' is-story' : '') + (item.attrs ? ' is-takeaway' : '') + '"' + (item.attrs || '') + (item.lang ? ' lang="' + escapeHtml(item.lang) + '"' : '') + ' data-series-step="' + (story ? base + item.s : item.attrs ? item.step : item.step || (base < 0 ? 0 : base + item.s)) + '" data-note-row="' + item.i + '" data-note-state="' + item.s + '"><line class="chart-note-line"/><circle class="chart-note-dot" r="6"/><rect class="chart-note-pill"/><text class="chart-note-text">' + escapeHtml(item.text) + '</text></g>').join('');
  }
  /** Puts the callouts that `only` accepts (all by default) next to their marks: `anchors` are { i, s, x, y, box }; a callout avoids the plot's edges, the boxes of the numbers, the `avoid` boxes (a story chart's bars) and the callouts placed before it. */
  function chartNotesPlace(figure, svg, anchors, only, avoid = []) {
    const view = svg.viewBox.baseVal, bounds = { x: 4, y: 4, w: view.width - 8, h: view.height - 8 }, taken = anchors.map(anchor => anchor.box).filter(Boolean).concat(avoid);
    const outside = ({ x, y, box }) => (!box ? { x, y } : y > box.y && y < box.y + box.h ? { x: box.x >= x ? box.x + box.w + 9 : box.x - 9, y } : { x, y: box.y - 4 });   // (the leader starts just outside the mark's own number)
    svg.querySelectorAll('.chart-note').forEach(group => {
      const found = anchors.find(item => item.i === +group.dataset.noteRow && item.s === +group.dataset.noteState);
      if (!found || (only && !only(group))) return;
      const first = outside(found), size = { w: Math.ceil(chartTextWidth(group.textContent, 22, figure)) + 40, h: 44 };
      const rowsTakeaway = group.classList.contains('is-takeaway') && /^h/.test(figure.getAttribute('data-chart') || '');
      const pinned = rowsTakeaway ? chartTakeawaySpot(found, size) : null, pin = pinned && chartBoxFree(pinned, bounds, taken);   // (bars in rows: the takeaway's pill sits just above the end of its bar, so it plainly belongs to that bar)
      const spot = pin ? pinned : chartNotePlace(first, size, bounds, taken, rowsTakeaway);
      const box = found.box, aside = box && spot.y < box.y + box.h && spot.y + spot.h > box.y;   // (after the pill is placed: the leader starts on the side of the number that faces it, never across it)
      const anchor = pin ? { x: found.x, y: found.y } : !box ? first : aside ? { x: spot.x + spot.w / 2 > box.x + box.w / 2 ? box.x + box.w + 9 : box.x - 9, y: box.y + box.h / 2 } : { x: box.x + box.w / 2, y: spot.y + spot.h <= box.y ? box.y - 4 : box.y + box.h + 4 };
      const joint = { x: clamp(anchor.x, spot.x + 20, spot.x + spot.w - 20), y: anchor.y < spot.y ? spot.y : spot.y + spot.h };   // (the leader meets the pill on its top or bottom edge)
      taken.push(spot);
      const set = (selector, values) => Object.entries(values).forEach(([name, value]) => group.querySelector(selector).setAttribute(name, typeof value === 'number' ? value.toFixed(1) : value));
      set('.chart-note-line', { x1: anchor.x, y1: anchor.y, x2: joint.x, y2: joint.y });
      group.querySelector('.chart-note-line').style.setProperty('--note-len', (Math.hypot(joint.x - anchor.x, joint.y - anchor.y) + 1).toFixed(1));   // (the leader's own length in px: the draw-in does not rely on pathLength)
      set('.chart-note-dot', { cx: anchor.x, cy: anchor.y });
      set('.chart-note-pill', { x: spot.x, y: spot.y, width: spot.w, height: spot.h, rx: spot.h / 2 });
      set('.chart-note-text', { x: spot.x + spot.w / 2, y: spot.y + spot.h / 2 + 7 });
    });
  }
  /** The callouts of a drawn chart (not a story chart): added on top of the drawing and placed (clear of the `avoid` boxes: totals, deltas, the target label, bars); `base` is the click of its first series (-1: no series click). */
  function chartNotesDraw(figure, rows, anchors, base, avoid) {
    const svg = figure.querySelector('.chart-drawing'), items = chartNotesOf(rows).concat(chartTakeawaysOf(figure, rows));
    if (!svg || !items.length) return;
    svg.insertAdjacentHTML('beforeend', chartNotesSvg(items, base, false));
    chartNotesPlace(figure, svg, anchors, null, avoid);
    chartSeriesStep(figure, chartStepNow(figure));
  }

  /** The big name of the state (the column's name, such as the year): the old one fades out as the new one fades in. */
  function chartStoryNames(svg, frame, names) {
    const [old, now] = svg.querySelectorAll('.chart-story-state'), same = frame.from === frame.to;
    old.textContent = same ? '' : names[frame.from];
    now.textContent = names[frame.to];
    old.style.opacity = clamp(1 - 2.5 * frame.mix, 0, 1);   // (the old name is gone before the new one shows: never both above a third)
    now.style.opacity = same ? 1 : clamp((frame.mix - 0.55) * 2.3, 0, 1);
  }
  /** How much each row of a moving story chart is covered by a row that climbs past it (0 to 1, by row): its words fade by as much, so two rows that cross never mix their words. */
  function chartStoryCover(frame) {
    const { ranks, rise } = frame;
    return ranks.map((rank, i) => (!rise ? 0 : Math.max(0, ...ranks.map((other, j) => (rise[j] > rise[i] ? clamp(1.6 * (1 - Math.abs(rank - other)), 0, 1) : 0)))));
  }
  /** The two texts of the state label: the old one and the new one, at the right edge, behind the bars. */
  function chartStoryNamesSvg(x, y, size) {
    return [0, 1].map(() => '<text class="chart-story-state" style="font-size:' + size + 'px" x="' + x + '" y="' + y + '"></text>').join('');
  }
  /** Horizontal bars as a story: a row per table row, from the top by rank; { svg, height, paint(svg, frame), anchor(i, frame), avoid(frame) (the bars, for callouts to keep off) }. */
  function chartStoryRows(figure, model) {
    const { rows, low, high, ticks } = model, n = rows.length, width = 1380;   // (round 296: wider than the other charts' 1100, so on a 16:9 slide, where its height is what the heading leaves, the bars reach the right margin: at 1100 they used 70% of the width)
    const nameSize = 72, pad = Math.round(nameSize * .8) + 12, rowHeight = clamp(Math.floor((440 - pad) / n), 40, 92), barHeight = Math.round(rowHeight * .66), height = pad + 8 + n * rowHeight;   // (the big name stands above the rows, at the right, so no bar or number runs over it)
    const valueSize = clamp(Math.round(barHeight * .62), 18, 34), labelSize = clamp(Math.round(barHeight * .55), 18, 30);
    const texts = rows.flatMap((row, i) => row.values.map((x, k) => model.textOf(i, k)));
    const widest = Math.max(...rows.map(row => chartTextWidth(row.label, labelSize, figure)));
    const left = Math.round(Math.min(width * .3, Math.max(150, widest + 30))), right = width - Math.max(...texts.map(text => chartTextWidth(text, valueSize, figure))) - 26, scale = (right - left) / (high - low), zero = left - low * scale;   // (a negative bar goes left from the zero line, its number stands right of the line)
    const labels = chartLabelLayout(figure, rows.map(row => row.label), left - 22, 1), middle = rowHeight / 2;
    let svg = chartStoryNamesSvg(Math.round(right), Math.round(nameSize * .8) + 4, nameSize);   // (round 292: the big name ends where the track ends, over the last grid line, not at the drawing's far edge)
    svg += chartGridSvg(ticks, value => { const x = (zero + value * scale).toFixed(1); return 'x1="' + x + '" x2="' + x + '" y1="' + pad + '" y2="' + (height - 8) + '"'; });
    rows.forEach((row, i) => {
      svg += '<g class="chart-story-row">' + chartLabelSvg('chart-label is-row', left - 14, (middle + labels.size * .35).toFixed(1), labels.size, labels.lines[i], row.label) +
        '<rect class="chart-hbar chart-story-bar" style="--i:' + i + '; fill:' + model.colour(i) + '" x="' + left + '" y="' + ((rowHeight - barHeight) / 2).toFixed(1) + '" width="0" height="' + barHeight + '" rx="9"/>' +
        '<text class="chart-value is-start" style="--i:' + i + '; font-size:' + valueSize + 'px" y="' + (middle + valueSize * .35).toFixed(1) + '"></text></g>';
    });
    return {
      svg, height, width,
      paint(root, frame) {
        const cover = chartStoryCover(frame);
        root.querySelectorAll('.chart-story-row').forEach((group, i) => {
          const end = frame.values[i] * scale, bar = group.querySelector('.chart-story-bar');
          group.setAttribute('transform', 'translate(0 ' + (pad + frame.ranks[i] * rowHeight).toFixed(1) + ')');
          group.querySelectorAll('text').forEach(text => { text.style.fillOpacity = text.style.strokeOpacity = cover[i] ? String(1 - cover[i]) : ''; });   // (not opacity: the number's rise-in animation holds that)
          bar.setAttribute('x', (zero + Math.min(0, end)).toFixed(1));
          bar.setAttribute('width', Math.abs(end).toFixed(1));
          const value = group.querySelector('.chart-value');
          value.setAttribute('x', (zero + Math.max(0, end) + 14).toFixed(1));
          value.textContent = model.shown(frame, i);
        });
      },
      avoid: frame => rows.map((row, i) => ({ x: zero + Math.min(0, frame.values[i]) * scale, y: pad + frame.ranks[i] * rowHeight + (rowHeight - barHeight) / 2, w: Math.abs(frame.values[i]) * scale, h: barHeight })),
      anchor(i, frame) {
        const x = zero + Math.max(0, frame.values[i]) * scale, y = pad + frame.ranks[i] * rowHeight + middle;
        return { x, y, box: chartLabelBox(figure, model.textOf(i, frame.to), valueSize, x + 14, y, 'right') };
      },
    };
  }
  /** Columns or a line as a story: a mark per table row that grows or moves; { svg, height, paint(svg, frame), anchor(i, frame), avoid(frame) (the bars, for callouts to keep off) }. */
  function chartStoryColumns(figure, model) {
    const { rows, low, high, ticks, kind } = model, n = rows.length, isLine = kind === 'line' || kind === 'area', { width, height: baseHeight, labelSpace, valueSpace } = CHART_SIZE;
    const labelSet = chartColumnLabels(figure, rows), height = baseHeight + (labelSet.maxLines - 1) * Math.round(labelSet.size * 1.18), plotHeight = baseHeight - labelSpace - valueSpace;
    const columnWidth = width / n, barWidth = Math.min(110, columnWidth * .62), yOf = value => valueSpace + (high - value) / (high - low) * plotHeight, zeroY = yOf(0), xOf = i => columnWidth * (i + .5);
    const textY = value => yOf(isLine ? value : Math.max(0, value));   // (the number of a negative bar stands above the zero line)
    const texts = rows.flatMap((row, i) => row.values.map((x, k) => model.textOf(i, k)));
    const valueSize = clamp(Math.floor(26 * (columnWidth - 8) / Math.max(1, ...texts.map(text => chartTextWidth(text, 26, figure)))), 16, 26);
    let svg = chartStoryNamesSvg(width - 6, valueSpace + 96, 130);
    svg += chartGridSvg(ticks, value => 'x1="0" x2="' + width + '" y1="' + yOf(value).toFixed(1) + '" y2="' + yOf(value).toFixed(1) + '"');
    if (isLine) svg += (kind === 'area' ? '<path class="chart-area chart-story-area" style="fill:color-mix(in srgb, var(--chart-1) 22%, transparent)"/>' : '') + '<polyline class="chart-line chart-story-line" pathLength="1" style="stroke:var(--chart-1)"/>';
    rows.forEach((row, i) => {
      svg += isLine ? '<circle class="chart-dot chart-story-mark" style="--i:' + i + '; fill:' + model.colour(i) + '" cx="' + xOf(i).toFixed(1) + '" r="9"/>'
        : '<rect class="chart-bar chart-story-mark" style="--i:' + i + '; fill:' + model.colour(i) + '" x="' + (xOf(i) - barWidth / 2).toFixed(1) + '" width="' + barWidth.toFixed(1) + '" rx="7"/>';
      svg += '<text class="chart-value chart-story-value" style="--i:' + i + '; font-size:' + valueSize + 'px" x="' + xOf(i).toFixed(1) + '"></text>' + chartLabelSvg('chart-label', xOf(i).toFixed(1), baseHeight - 12, labelSet.size, labelSet.lines[i], row.label);
    });
    return {
      svg, height,
      paint(root, frame) {
        const ys = frame.values.map(yOf), points = ys.map((y, i) => xOf(i).toFixed(1) + ',' + y.toFixed(1));
        root.querySelectorAll('.chart-story-mark').forEach((mark, i) => {
          if (isLine) mark.setAttribute('cy', ys[i].toFixed(1));
          else { mark.setAttribute('y', Math.min(ys[i], zeroY).toFixed(1)); mark.setAttribute('height', Math.abs(zeroY - ys[i]).toFixed(1)); }
        });
        root.querySelectorAll('.chart-story-value').forEach((text, i) => { text.setAttribute('y', (textY(frame.values[i]) - 14).toFixed(1)); text.textContent = model.shown(frame, i); });
        const line = root.querySelector('.chart-story-line'), area = root.querySelector('.chart-story-area');
        if (line) line.setAttribute('points', points.join(' '));
        if (area) area.setAttribute('d', 'M ' + xOf(0).toFixed(1) + ',' + zeroY.toFixed(1) + ' L ' + points.join(' L ') + ' L ' + xOf(n - 1).toFixed(1) + ',' + zeroY.toFixed(1) + ' Z');
      },
      avoid: frame => (isLine ? [] : rows.map((row, i) => ({ x: xOf(i) - barWidth / 2, y: Math.min(zeroY, yOf(frame.values[i])), w: barWidth, h: Math.abs(zeroY - yOf(frame.values[i])) }))),
      anchor(i, frame) {
        const x = xOf(i), y = yOf(frame.values[i]);
        return { x, y, box: chartLabelBox(figure, model.textOf(i, frame.to), valueSize, x, textY(frame.values[i]) - 14, 'above') };
      },
    };
  }

  /** A story chart: draws it (the state of the slide's click, at once) and keeps what chartStoryAt needs to move it to another state. */
  function chartStoryDraw(figure, rows, series, unit, kind) {
    const old = chartStories.get(figure);
    if (old) cancelAnimationFrame(old.run);
    const sort = kind === 'hbar' && figure.getAttribute('data-sort') === 'value', names = series.map(item => item.name);
    const valuesOf = k => rows.map(row => row.values[k].value), all = series.flatMap((x, k) => valuesOf(k)), ticks = chartTicks(Math.min(0, ...all), Math.max(1, ...all));
    chartGroupAdd([{ value: ticks.high, text: chartSampleText(rows.flatMap(row => row.values).map(value => value.valueText), unit) }]);   // (every column: the first may be empty)
    const target = k => { const values = valuesOf(k); return { values, ranks: chartStoryRanks(values, sort), from: k, to: k, mix: 1 }; };
    const model = {
      rows, ticks, kind, low: ticks.low, high: ticks.high, textOf: (i, k) => chartShown(rows[i].values[k], unit),
      shown: (frame, i) => (frame.mix >= 1 ? chartShown(rows[i].values[frame.to], unit) : chartStoryAmount(frame.values[i], rows[i].values[frame.to].valueText, unit)),
      colour: i => (rows[i].highlight ? 'var(--chart-hi)' : kind === 'hbar' ? 'var(--chart-' + [1, 2, 3, 5, 6, 7, 8][i % 7] + ')' : 'var(--chart-1)'),
    };
    const layout = kind === 'hbar' ? chartStoryRows(figure, model) : chartStoryColumns(figure, model), first = revealStepOf(figure);
    chartShow(figure, '<svg class="chart-drawing is-multi is-story" viewBox="0 0 ' + (layout.width || CHART_SIZE.width) + ' ' + layout.height + '" aria-hidden="true">' + layout.svg + chartNotesSvg(chartNotesOf(rows), first, true) + '</svg>');
    const svg = figure.querySelector('.chart-drawing');
    const story = {
      count: series.length, k: -1, frame: null, run: 0, svg, target, names, rows,
      paint: frame => { layout.paint(svg, frame); chartStoryNames(svg, frame, names); },
      settle(frame) {   // (the state is on show: its callouts are placed and come in)
        this.frame = frame;
        this.moving = false;
        this.paint(frame);
        chartNotesPlace(figure, svg, rows.map((row, i) => Object.assign(layout.anchor(i, frame), { i, s: frame.to })), group => +group.dataset.noteState === frame.to, layout.avoid(frame));
        svg.querySelectorAll('.chart-note').forEach(group => group.classList.toggle('is-here', +group.dataset.noteState === frame.to));
      },
    };
    chartStories.set(figure, story);
    chartStoryGo(figure, story, chartStoryState(chartStepNow(figure), first, story.count), true);
  }
  /** Moves a story chart to state `k`: with motion and one state at a time every number, bar and row glides there; else it is there at once. */
  function chartStoryGo(figure, story, k, instant) {
    if (k === story.k) return;
    cancelAnimationFrame(story.run);
    const was = story.k, goal = story.target(k), from = story.frame;
    story.k = k;
    figure.setAttribute('data-story-at', String(k));
    if (instant || motion.reduced || was < 0 || Math.abs(k - was) !== 1) { story.settle(goal); return; }
    story.svg.querySelectorAll('.chart-note.is-here').forEach(group => group.classList.remove('is-here'));
    story.moving = true;   // (deckSettled waits for it)
    const begin = performance.now();
    const run = now => {
      const mix = chartEase(clamp((now - begin) / CHART_STORY_MS, 0, 1));
      if (mix >= 1) { story.settle(goal); return; }
      story.frame = { values: chartMixed(from.values, goal.values, mix), ranks: chartMixed(from.ranks, goal.ranks, mix), rise: goal.ranks.map((rank, i) => from.ranks[i] - rank), from: from.mix < .5 ? from.from : was, to: k, mix };
      story.paint(story.frame);
      story.run = requestAnimationFrame(run);
    };
    story.run = requestAnimationFrame(run);
  }
  /** A story chart at click `at`: the state of that click (a copy without a drawing is drawn first); `instant`: a still copy, no motion. */
  function chartStoryAt(figure, at, instant) {
    if (!chartStories.has(figure) && !chartStoryless.has(figure)) { chartStoryless.add(figure); drawChart(figure); }   // (asked once: a chart with one series registers no story, and its callouts ask again while it is drawn)
    const story = chartStories.get(figure);
    if (story) chartStoryGo(figure, story, chartStoryState(at, revealStepOf(figure), story.count), instant);
  }
  /** The name of the column a story chart of the slide shows at click `step` (its second state on), or '' when no story chart has one. */
  function chartStoryName(scene, step) {
    for (const figure of scene.querySelectorAll('.chart[data-story]')) {
      const story = chartStories.get(figure), k = step - revealStepOf(figure);
      if (story && k > 0 && k < story.count) return story.names[k];
    }
    return '';
  }
  /** What a screen reader says for the clicks `from` to `to` of a slide: each story chart's new state (its name and rows, largest first) and the callouts that came. */
  function chartStepWords(scene, from, to) {
    const said = [];
    scene.querySelectorAll('.chart[data-story]').forEach(figure => {
      const story = chartStories.get(figure), first = revealStepOf(figure);
      if (!story || chartStoryState(from, first, story.count) === chartStoryState(to, first, story.count)) return;
      const frame = story.target(story.k), order = frame.ranks.map((rank, i) => i).sort((a, b) => frame.ranks[a] - frame.ranks[b]);
      said.push(story.names[story.k] + ': ' + order.map(i => story.rows[i].label + ' ' + chartShown(story.rows[i].values[story.k], chartUnitOf(figure, story.rows))).join(', ') + '.');
    });
    scene.querySelectorAll('.chart-note[data-series-step]').forEach(group => {
      const at = Number(group.getAttribute('data-series-step'));
      if (at > from && at <= to && (!group.classList.contains('is-story') || group.dataset.noteState === group.closest('.chart').getAttribute('data-story-at'))) said.push(group.textContent.trim() + '.');
    });
    return said.join(' ');
  }
