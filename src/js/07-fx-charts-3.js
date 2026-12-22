//@ Effects: radar, slope chart, dumbbell, bubble chart (comparison charts drawn from a written list).
//@ uses: chartSampleText, multiplesCells, chartText, chartLocal, revealStepOf, chartStagger, chartSvg, chartNumberText, chartNiceText, chartInstant, effects, chartTicks, ui, chartSpread, chartUnits, chartPointsText, chartTextWidth, slideText, markSlideText (from 07-fx-analysis, 07-chart-helpers, 03-helpers, 07-components-charts-2, 07-effects-registry, 07-components-charts, 04-texts, 04b-languages)
//@ where: shared
  /* ---- Four comparison charts (radar, slope, dumbbell, bubble): shared helpers ----
     The HTML as written is the list `<ul><li><b>Name</b><span>numbers</span></li></ul>` (a data-highlight on an item marks the one in the accent
     colour). The script draws an SVG from it (run-time, aria-hidden) and the CSS hides the written list from the eye only (class fx-drawn), so a
     screen reader still reads it. The motion is CSS: a part with class is-on stands, the others wait; step() turns on the items whose click has come
     (an item without data-reveal-step is on from the start, one after another by a short delay). */
  const CHART3_HEIGHT = 480;
  /** The rows of a list: { item, label, highlight, tokens (the numbers as written), values (numbers, NaN for a blank), step, ok (has `count` numbers) }. */
  function chartRows(el, count) {
    return Array.from(el.querySelectorAll(':scope > ul > li')).map(item => {
      const cells = multiplesCells(chartText(item.querySelector('span')), []);
      const values = cells.values.map(value => value === null ? NaN : value);
      return { item, label: chartText(item.querySelector('b')), highlight: item.hasAttribute('data-highlight'), tokens: cells.tokens, values, step: revealStepOf(item),
        ok: values.length >= count && values.slice(0, count).every(Number.isFinite) };
    });
  }
  /** The words of a radar for a reader who cannot see it: one line per axis with every item's value ("Speed: Us 9, Rival A 6"); an item whose numbers do not read is left out. */
  function radarWords(axes, rows) {
    const good = rows.filter(row => row.ok);
    return axes.map((axis, index) => axis + ': ' + good.map(row => row.label + ' ' + chartLocal(formatChartNumber(row.values[index]))).join(', '));
  }
  /** The delay in seconds of each row (by index) in the order `order`: rows that come on with the same click follow each other, all of them within 0.6 s. */
  function chartDelays(rows, order) {
    const seen = {}, delays = [], groups = {};
    order.forEach(index => { groups[rows[index].step] = (groups[rows[index].step] || 0) + 1; });
    const gap = chartStagger(Math.max(1, ...Object.values(groups)), 0.26, 0.6);
    order.forEach(index => { const step = rows[index].step; delays[index] = (seen[step] = (seen[step] || 0) + 1) * gap - gap; });
    return delays;
  }
  /** Lifts the start of an axis whose values are all above 0 to a round mark just below the smallest value (the spread's own power of ten, a little room under the lowest), so the marks use the room. */
  function chartLiftAxis(ticks, values) {
    const low = Math.min(...values), span = Math.max(...values) - low;
    if (low <= 0 || span < low * 0.05) return ticks;   // (all values equal or nearly: a lifted axis would blow a tiny gap up to the full width)
    const unit = span > 0 ? Math.pow(10, Math.floor(Math.log10(span))) : (ticks.list.length > 1 ? ticks.list[1] - ticks.list[0] : 1), start = Math.max(0, Math.floor((low - span * 0.15) / unit) * unit);
    if (start <= ticks.low) return ticks;
    const fresh = chartTicks(start, ticks.high);
    ticks.low = fresh.low; ticks.high = fresh.high; ticks.list = fresh.list;
    return ticks;
  }
  /** The first of the `options` (rectangles { x, y, w, h }, best first) that overlaps the `taken` rectangles least (nothing: at once). */
  function chartLeastOverlap(options, taken) {
    const area = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
    const cost = option => taken.reduce((sum, rect) => sum + area(option, rect), 0) + (option.x < 0 || option.x + option.w > 1280 || option.y < 0 ? 1e6 : 0);
    return options.reduce((best, option) => (cost(option) < cost(best) ? option : best), options[0]);
  }
  /** Starts a drawing: the old one is gone, a new SVG `class` of this size is the last child of `el` and the written list is hidden from the eye; `caption` is the words a screen reader hears first. */
  function chartPlot(el, width, height, className, caption) {
    el.classList.remove('fx-drawn');
    const words = el.appendChild(document.createElement('p'));   // (a caption for screen readers: the drawing is hidden from them, the written list is not)
    words.className = 'fx-c3-caption';
    words.setAttribute('data-fx-runtime', '');
    words.textContent = caption || '';
    markSlideText(words);   // (its words are the slides' language)
    const svg = chartSvg('svg', { viewBox: '0 0 ' + width + ' ' + height, width, height, class: 'fx-c3-plot ' + className });
    svg.setAttribute('data-fx-runtime', '');
    svg.setAttribute('aria-hidden', 'true');
    el.appendChild(svg);
    el.classList.add('fx-drawn');
    return svg;
  }
  /** `text` cut at spaces into lines no wider than `width` at `size` px (a word longer than a line stays whole). */
  function chartWrap(text, width, size, el) {
    const lines = [];
    String(text).split(/\s+/).filter(Boolean).forEach(word => {
      const line = lines.length ? lines[lines.length - 1] + ' ' + word : word;
      if (lines.length && chartTextWidth(line, size, el) <= width) lines[lines.length - 1] = line; else lines.push(word);
    });
    return lines;
  }
  /** A new SVG node with `attrs`, added to `parent` (the node is given back). */
  function chartAdd(parent, tag, attrs, text) { return parent.appendChild(chartSvg(tag, attrs, text)); }
  /** A number as the deck writes it, with a real minus sign ("−3,5" in a decimal-comma deck). */
  function chartSigned(value) { return (value < 0 ? '\u2212' : '') + chartNumberText(value); }
  /** A number as written in a list ("98.2%", "-5") in the deck's decimal mark and thousands marks, with a real minus sign. */
  function chartTokenText(token) { return chartNiceText(String(token).replace(/\u2212/g, '-')).replace(/^([^\d-]*)-/, '$1\u2212'); }
  /** An axis title in the plot: its units (in brackets, "k€", "%") keep their capitals when the style writes the title in capitals. */
  function chartHeadAdd(svg, attrs, name) {
    const node = chartAdd(svg, 'text', attrs);
    String(name).split(/(\([^)]*\)|\[[^\]]*\]|\b(?:k|K|M|bn|mln)?[\u20ac$\u00a3\u00a5]|%)/).forEach((part, index) => { if (part) chartAdd(node, 'tspan', index % 2 ? { class: 'unit' } : {}, part); });
    return node;
  }
  /** A group of the plot for list row `index`, on from its click (data-i), coming after `delay` seconds. */
  function chartGroup(parent, className, index, delay, extra) {
    const group = chartAdd(parent, 'g', { class: className, 'data-i': index });
    group.setAttribute('style', '--d:' + delay.toFixed(2) + 's' + (extra ? '; ' + extra : ''));
    return group;
  }
  /** Turns on the parts of the rows whose click has come (the items of the list, one `data-i` each). */
  function chartStepper(el, step) {
    Array.from(el.querySelectorAll(':scope > ul > li')).forEach((item, index) => {
      const on = revealStepOf(item) <= step;
      el.querySelectorAll('[data-i="' + index + '"]').forEach(part => part.classList.toggle('is-on', on));
    });
  }
  /** What the four charts share: nothing travels on Back or with less motion; a click turns on its rows; leaving puts the start back. */
  const chartMotion = {
    enter(el, scene, info) { chartInstant(el, info); },
    step(el, step, scene, info) { chartInstant(el, info); chartStepper(el, step); },
    first(el) { el.classList.add('is-instant'); chartStepper(el, 0); },   // (a still copy at the start: the rows of no click are there, the rest wait)
    leave(el) { el.classList.remove('is-instant'); el.querySelectorAll('.is-on').forEach(part => part.classList.remove('is-on')); },
  };
  /** The colour class of the n-th row that is not the highlighted one (c1 teal, c2 violet, c3 rose). */
  function chartColour(row, others) { return row.highlight ? 'c0' : 'c' + (1 + (others % 3)); }
  /** The quadrant lines of a bubble chart (data-quadrant="x, y", or "2,5; 3,5" with decimal commas): { words (as written), values }, or null. */
  function quadrantOf(el) {
    const text = el.getAttribute('data-quadrant') || '';
    const words = text.split(text.includes(';') ? ';' : ',').map(word => word.trim());
    const values = words.map(word => (word ? Number(word.replace(',', '.')) : NaN));
    return values.length === 2 && values.every(Number.isFinite) ? { words, values } : null;
  }

  /** Where the radar sits left of its side panel (x 0 to 780): { cx, radius }, as big as the names of the qualities allow (radius 150 to 200). */
  function radarFit(axes, el) {
    const widths = axes.map(name => chartTextWidth(name, 26, el) * 1.08), count = axes.length;
    for (let radius = 200; ; radius -= 10) {
      let left = 0, right = 0;
      axes.forEach((name, index) => {
        const cos = Math.cos(-Math.PI / 2 + index * 2 * Math.PI / count), x = cos * (radius + 30);
        const from = cos > 0.3 ? x : cos < -0.3 ? x - widths[index] : x - widths[index] / 2;
        left = Math.max(left, radius, -from); right = Math.max(right, radius, from + widths[index]);
      });
      if (left + right <= 770 || radius <= 150) return { cx: Math.round(Math.max(left, Math.min(780 - right, 430))), radius };
    }
  }

  /* ---- fx-radar: 2 to 3 items on 3 to 8 qualities; each item's polygon grows from the centre ---- */
  effects.push(Object.assign({
    name: 'radar',
    selector: '.fx-radar',
    canvasDrawing: true,
    canvasFlags: ['fx-drawn'],
    /** Draws the rings, the axes with their names, one polygon per item, and a side panel with the legend and the takeaway ("Ahead on 4 of 6"). */
    build(el) {
      const axes = Array.from(el.querySelectorAll(':scope > ol > li')).map(chartText), count = axes.length;
      el.classList.remove('fx-drawn');
      const rows = chartRows(el, count), good = rows.filter(row => row.ok);
      if (count < 3 || !good.length) return;
      if (!good.some(row => row.highlight)) good[0].highlight = true;
      const top = parseFloat(el.getAttribute('data-max')) || Math.max(...good.map(row => Math.max(...row.values.slice(0, count))));
      const ticks = chartTicks(0, top), high = ticks.high, cy = 250, { cx, radius } = radarFit(axes, el);
      const svg = chartPlot(el, 1280, 500, 'fx-radar-plot', slideText('chart.captionRadar', { count, items: good.map(row => row.label).join(', ') }));
      const at = (index, size) => { const angle = -Math.PI / 2 + index * 2 * Math.PI / count; return [cx + Math.cos(angle) * size, cy + Math.sin(angle) * size]; };
      const ring = size => Array.from({ length: count }, (value, index) => at(index, size).map(number => number.toFixed(1)).join(',')).join(' ');
      ticks.list.filter(value => value > 0).forEach(value => chartAdd(svg, 'polygon', { class: 'ring', points: ring(value / high * radius) }));
      axes.forEach((name, index) => {
        const [x, y] = at(index, radius), [lx, ly] = at(index, radius + 30), side = Math.cos(-Math.PI / 2 + index * 2 * Math.PI / count);
        chartAdd(svg, 'line', { class: 'axis', x1: cx, y1: cy, x2: x.toFixed(1), y2: y.toFixed(1) });
        chartAdd(svg, 'text', { class: 'lab', x: lx.toFixed(1), y: (ly + 8).toFixed(1), 'text-anchor': side > 0.3 ? 'start' : side < -0.3 ? 'end' : 'middle' }, name);
      });
      const delays = chartDelays(rows, rows.map((row, index) => index));
      let others = 0;
      const colours = rows.map(row => row.ok ? chartColour(row, row.highlight ? 0 : others++) : '');
      const order = rows.map((row, index) => index).filter(index => rows[index].ok).sort((a, b) => rows[a].highlight - rows[b].highlight);   // (the highlighted one last, on top)
      const outline = index => rows[index].values.slice(0, count).map((value, k) => at(k, Math.max(0, value) / high * radius));
      ['fills', 'lines'].forEach(layer => order.forEach(index => {   // (all fills first, then the outlines and dots, so no fill covers a line)
        const row = rows[index], group = chartGroup(svg, 'shape ' + layer + ' ' + colours[index], index, delays[index], '--ox:' + cx + 'px; --oy:' + cy + 'px');
        const points = outline(index);
        chartAdd(group, 'polygon', { class: 'area', points: points.map(point => point.map(number => number.toFixed(1)).join(',')).join(' ') });
        if (layer === 'lines') points.forEach(point => chartAdd(group, 'circle', { class: 'dot', cx: point[0].toFixed(1), cy: point[1].toFixed(1), r: row.highlight ? 8 : 6 }));
      }));
      const side = chartAdd(svg, 'g', { class: 'side' }), panel = chartAdd(side, 'rect', { class: 'panel', x: 800, y: 30, width: 480, height: good.length * 60 + 72, rx: 20 });   // (the side panel: legend, then the takeaway; as tall as what it holds)
      good.forEach((row, place) => {
        const index = rows.indexOf(row), key = chartGroup(side, 'key ' + colours[index], index, delays[index] + 0.2);
        const y = 96 + place * 60;
        chartAdd(key, 'rect', { class: 'swatch', x: 840, y: y - 13, width: 26, height: 26, rx: 6 });
        chartAdd(key, 'text', { class: 'name' + (row.highlight ? ' is-hi' : ''), x: 884, y: y + 10 }, row.label);
      });
      if (good.length > 1) panel.setAttribute('height', this.takeaway(el, side, axes, good, rows, delays, 96 + good.length * 60) - 30 + 44);
      side.setAttribute('transform', 'translate(0 ' + Math.max(0, Math.round(cy - 30 - Number(panel.getAttribute('height')) / 2)) + ')');   // (the panel centred on the radar)
    },
    /** The takeaway in the panel: on how many qualities the highlighted item beats every other, and which; it comes with the last item. Gives back where it ends. */
    takeaway(el, svg, axes, good, rows, delays, top) {
      const hi = good.find(row => row.highlight), others = good.filter(row => row !== hi);
      const ahead = axes.filter((name, k) => others.every(row => hi.values[k] > row.values[k]));
      const last = rows.indexOf(good.reduce((late, row) => (row.step > late.step ? row : late), good[0]));
      const group = chartGroup(svg, 'key take', last, delays[last] + 0.5);
      const words = ahead.length === axes.length ? slideText('chart.radarAheadAll', { count: axes.length }) : ahead.length ? slideText('chart.radarAhead', { n: ahead.length, count: axes.length }) : slideText('chart.radarAheadNone', { count: axes.length });
      chartAdd(group, 'line', { class: 'divider', x1: 840, y1: top, x2: 1240, y2: top });
      const big = chartWrap(words, 340, 44, el).slice(0, 2);   // (measured in the body face: the heavier title face gets the spare room)
      big.forEach((line, at) => chartAdd(group, 'text', { class: 'take-big', x: 840, y: top + 62 + at * 50 }, line));
      const names = chartWrap(ahead.join(', '), 400, 24, el).slice(0, 5 - big.length);
      names.forEach((line, at) => chartAdd(group, 'text', { class: 'take-names', x: 840, y: top + 58 + big.length * 50 + at * 34 }, line));
      return top + 62 + (big.length - 1) * 50 + (names.length ? names.length * 34 + 4 : 0);
    },
  }, chartMotion));

  /* ---- fx-slope: a line per item from its left value to its right value (rising teal, falling rose, the highlighted one accent) ---- */
  effects.push(Object.assign({
    name: 'slope',
    selector: '.fx-slope',
    canvasDrawing: true,
    canvasFlags: ['fx-drawn'],
    /** Draws the two columns, a line per item and the labels at both ends (their heights kept apart). */
    build(el) {
      el.classList.remove('fx-drawn');
      const rows = chartRows(el, 2), good = rows.filter(row => row.ok);
      if (!good.length) return;
      const all = [].concat(...good.map(row => row.values.slice(0, 2))), low = Math.min(...all), high = Math.max(...all);
      const left = 440, right = 840, top = 84, base = CHART3_HEIGHT - 28, span = high > low ? high - low : 1;
      const at = value => base - (value - low) / span * (base - top);
      const spreadLeft = chartSpread(good.map(row => at(row.values[0])), 44, top - 8, base + 8), spreadRight = chartSpread(good.map(row => at(row.values[1])), 44, top - 8, base + 8);
      const svg = chartPlot(el, 1280, CHART3_HEIGHT, 'fx-slope-plot', slideText('chart.captionSlope', { from: el.getAttribute('data-from') || '', to: el.getAttribute('data-to') || '', items: good.map(row => row.label).join(', ') }));
      [[left, el.getAttribute('data-from')], [right, el.getAttribute('data-to')]].forEach(([x, text]) => {
        chartAdd(svg, 'line', { class: 'axis', x1: x, y1: top - 30, x2: x, y2: base + 14 });
        if (text) chartAdd(svg, 'text', { class: 'head', x, y: 36, 'text-anchor': 'middle' }, text);
      });
      const delays = chartDelays(rows, rows.map((row, index) => index));
      good.forEach((row, place) => {
        const index = rows.indexOf(row), [a, b] = row.values, change = b > a ? 'up' : b < a ? 'down' : 'flat';
        const group = chartGroup(svg, 'row ' + change + (row.highlight ? ' hi' : ''), index, delays[index]);
        const y0 = at(a), y1 = at(b);
        chartAdd(group, 'path', { class: 'line', d: 'M' + left + ' ' + y0.toFixed(1) + ' L' + right + ' ' + y1.toFixed(1), pathLength: 1 });
        chartAdd(group, 'circle', { class: 'dot l', cx: left, cy: y0.toFixed(1), r: row.highlight ? 11 : 8 });
        chartAdd(group, 'circle', { class: 'dot r', cx: right, cy: y1.toFixed(1), r: row.highlight ? 11 : 8 });
        const lt = chartAdd(group, 'text', { class: 'lab l', x: left - 24, y: (spreadLeft[place] + 8).toFixed(1), 'text-anchor': 'end' });
        chartAdd(lt, 'tspan', { class: 'name' }, row.label + '  ');
        chartAdd(lt, 'tspan', { class: 'num' }, chartTokenText(row.tokens[0]));
        const rt = chartAdd(group, 'text', { class: 'lab r', x: right + 24, y: (spreadRight[place] + 8).toFixed(1) });
        chartAdd(rt, 'tspan', { class: 'num' }, chartTokenText(row.tokens[1]));
        chartAdd(rt, 'tspan', { class: 'name' }, '  ' + row.label);
      });
    },
  }, chartMotion));

  /* ---- fx-dumbbell: per row two dots joined by a bar that stretches from the first to the second, sorted by the gap, the gap written just after the row's last number ---- */
  effects.push(Object.assign({
    name: 'dumbbell',
    selector: '.fx-dumbbell',
    canvasDrawing: true,
    canvasFlags: ['fx-drawn'],
    /** Draws the grid, a legend, and one row per item (the biggest lead first): dot, stretching bar, dot, their values and the gap. */
    build(el) {
      el.classList.remove('fx-drawn');
      const rows = chartRows(el, 2), good = rows.filter(row => row.ok);
      if (!good.length) return;
      good.sort((a, b) => (b.values[0] - b.values[1]) - (a.values[0] - a.values[1]));
      const all = [].concat(...good.map(row => row.values.slice(0, 2))), ticks = chartTicks(Math.min(0, ...all), Math.max(...all));
      chartLiftAxis(ticks, all);
      const units = chartUnits(chartSampleText(good.flatMap(row => row.tokens.slice(0, 2)))), gapText = row => { const gap = row.values[0] - row.values[1], own = chartUnits(chartSampleText(row.tokens.slice(0, 2))); return (gap > 0 ? '+' : gap < 0 ? '\u2212' : '') + (own.post.trim() === '%' ? chartPointsText(gap) : own.pre + chartNumberText(gap) + own.post); };
      const numberWidth = token => chartTextWidth(chartTokenText(token), 24, el) * 1.25;   // (the numbers are set in a heavy face: measured wider than the body face)
      const widestNumber = Math.max(...good.map(row => Math.max(...row.tokens.slice(0, 2).map(numberWidth)))), widestGap = Math.max(...good.map(row => chartTextWidth(gapText(row), 28, el) * 1.25));
      const widestLabel = Math.max(...good.map(row => chartTextWidth(row.label, 26, el) * 1.1));   // (the names: as much room on the left as the longest needs, within limits)
      const x0 = Math.min(470, Math.max(220, Math.ceil(widestLabel) + 40)), x1 = Math.max(x0 + 360, Math.min(1130, Math.floor(1268 - widestGap - 20 - widestNumber - 26 - 12))), rowHeight = Math.min(64, Math.floor(340 / good.length)), first = 78, height = first + good.length * rowHeight + 46;
      const at = value => x0 + (value - ticks.low) / (ticks.high - ticks.low) * (x1 - x0);
      const svg = chartPlot(el, 1280, height, 'fx-dumbbell-plot', slideText('chart.captionDumbbell', { a: el.getAttribute('data-a') || '', b: el.getAttribute('data-b') || '', items: good.map(row => row.label).join(', ') }));
      const names = [el.getAttribute('data-a'), el.getAttribute('data-b')];
      names.forEach((name, k) => {
        if (!name) return;
        const x = k ? x0 + 56 + chartTextWidth(String(names[0] || ''), 24, el) : x0;   // (the second entry follows the first name)
        chartAdd(svg, 'circle', { class: 'dot ' + (k ? 'b' : 'a'), cx: x + 11, cy: 22, r: 11 });
        chartAdd(svg, 'text', { class: 'name', x: x + 32, y: 30 }, name);
      });
      ticks.list.forEach(value => {
        chartAdd(svg, 'line', { class: value === 0 ? 'axis' : 'grid', x1: at(value).toFixed(1), y1: first - 14, x2: at(value).toFixed(1), y2: first + good.length * rowHeight });
        chartAdd(svg, 'text', { class: 'tick', x: at(value).toFixed(1), y: first + good.length * rowHeight + 30, 'text-anchor': 'middle' }, units.pre + chartSigned(value) + units.post);
      });
      const delays = chartDelays(rows, good.map(row => rows.indexOf(row)));
      good.forEach((row, place) => {
        const index = rows.indexOf(row), [a, b] = row.values, y = first + place * rowHeight + rowHeight / 2, lead = a > b ? 'up' : a < b ? 'down' : 'flat';
        const group = chartGroup(svg, 'row ' + lead + (row.highlight ? ' hi' : ''), index, delays[index]);
        const xa = at(a), xb = at(b), small = Math.min(xa, xb), big = Math.max(xa, xb), a1 = Math.min(a, b) === a;
        chartAdd(group, 'text', { class: 'lab', x: x0 - 40, y: (y + 8).toFixed(1), 'text-anchor': 'end' }, row.label);
        chartAdd(group, 'rect', { class: 'bar', x: small.toFixed(1), y: y - 5, width: Math.max(2, big - small).toFixed(1), height: 10, rx: 5, style: '--from:' + (a1 ? '0%' : '100%') });
        chartAdd(group, 'circle', { class: 'dot a', cx: xa.toFixed(1), cy: y, r: 13 });
        const mover = chartAdd(group, 'circle', { class: 'dot b', cx: xb.toFixed(1), cy: y, r: 13 });
        mover.setAttribute('style', '--dx:' + (xa - xb).toFixed(1) + 'px');
        chartAdd(group, 'text', { class: 'num', x: (xa + (a1 ? -26 : 26)).toFixed(1), y: (y + 7).toFixed(1), 'text-anchor': a1 ? 'end' : 'start' }, chartTokenText(row.tokens[0]));
        chartAdd(group, 'text', { class: 'num', x: (xb + (a1 ? 26 : -26)).toFixed(1), y: (y + 7).toFixed(1), 'text-anchor': a1 ? 'start' : 'end' }, chartTokenText(row.tokens[1]));
        chartAdd(group, 'text', { class: 'gap', x: (big + 26 + numberWidth(row.tokens[a1 ? 1 : 0]) + 20).toFixed(1), y: (y + 9).toFixed(1) }, gapText(row));   // (next to the row's last number, where the eye already is)
      });
    },
  }, chartMotion));

  /* ---- fx-bubble-chart: x, y and size per item; axes with round marks; the bubbles pop in one after another; an optional quadrant line ---- */
  effects.push(Object.assign({
    name: 'bubble',
    selector: '.fx-bubble-chart',
    canvasDrawing: true,
    canvasFlags: ['fx-drawn'],
    /** Draws the axes, the quadrant lines (data-quadrant="x, y") and a bubble with its name beside it for every item. */
    build(el) {
      el.classList.remove('fx-drawn');
      const rows = chartRows(el, 3), good = rows.filter(row => row.ok);
      if (!good.length) return;
      const xs = good.map(row => row.values[0]), ys = good.map(row => row.values[1]), sizes = good.map(row => Math.max(0, row.values[2]));
      const xt = chartLiftAxis(chartTicks(Math.min(0, ...xs), Math.max(0, ...xs) * 1.05), xs), yt = chartLiftAxis(chartTicks(Math.min(0, ...ys), Math.max(0, ...ys) * 1.05), ys), biggest = Math.max(...sizes, 1e-9);
      const xu = chartUnits(chartSampleText(good.map(row => row.tokens[0]))), yu = chartUnits(chartSampleText(good.map(row => row.tokens[1]))), left = 110, right = 1240, top = 20, base = 392;
      const px = value => left + (value - xt.low) / (xt.high - xt.low) * (right - left), py = value => base - (value - yt.low) / (yt.high - yt.low) * (base - top);
      const svg = chartPlot(el, 1280, CHART3_HEIGHT, 'fx-bubble-plot', slideText('chart.captionBubble', { x: el.getAttribute('data-x') || '', y: el.getAttribute('data-y') || '', items: good.map(row => row.label).join(', ') }));
      yt.list.forEach(value => {
        chartAdd(svg, 'line', { class: value === yt.low ? 'axis' : 'grid', x1: left, y1: py(value).toFixed(1), x2: right, y2: py(value).toFixed(1) });
        chartAdd(svg, 'text', { class: 'tick', x: left - 14, y: (py(value) + 7).toFixed(1), 'text-anchor': 'end' }, yu.pre + chartSigned(value) + yu.post);
      });
      xt.list.forEach(value => {
        chartAdd(svg, 'line', { class: value === xt.low ? 'axis' : 'grid', x1: px(value).toFixed(1), y1: top, x2: px(value).toFixed(1), y2: base });
        chartAdd(svg, 'text', { class: 'tick', x: px(value).toFixed(1), y: base + 30, 'text-anchor': 'middle' }, xu.pre + chartSigned(value) + xu.post);
      });
      chartHeadAdd(svg, { class: 'head', x: (left + right) / 2, y: base + 66, 'text-anchor': 'middle' }, el.getAttribute('data-x') || '');
      chartHeadAdd(svg, { class: 'head', x: 0, y: 0, 'text-anchor': 'middle', transform: 'translate(26 ' + ((top + base) / 2) + ') rotate(-90)' }, el.getAttribute('data-y') || '');
      const quadrant = (quadrantOf(el) || {}).values;
      if (quadrant) {
        chartAdd(svg, 'line', { class: 'quad', x1: px(quadrant[0]).toFixed(1), y1: top, x2: px(quadrant[0]).toFixed(1), y2: base });
        chartAdd(svg, 'line', { class: 'quad', x1: left, y1: py(quadrant[1]).toFixed(1), x2: right, y2: py(quadrant[1]).toFixed(1) });
      }
      const biggestFirst = good.map((row, place) => ({ row, place, index: rows.indexOf(row) })).sort((a, b) => b.row.values[2] - a.row.values[2]);
      const delays = chartDelays(rows, biggestFirst.map(item => item.index));
      const discs = biggestFirst.map(({ row, place }) => { const r = Math.max(8, 50 * Math.sqrt(sizes[place] / biggest)); return { x: px(row.values[0]), y: py(row.values[1]), r }; });
      const taken = discs.map(({ x, y, r }) => ({ x: x - r, y: y - r, w: 2 * r, h: 2 * r }));   // (the bubbles first: a name never sits on one)
      let others = 0;
      const labels = [];
      biggestFirst.forEach(({ row, index }, k) => {
        const { x, y, r } = discs[k], w = chartTextWidth(row.label, 24, el) + 8, h = 30;
        const group = chartGroup(svg, 'bub ' + chartColour(row, row.highlight ? 0 : others++), index, delays[index], '--ox:' + x.toFixed(1) + 'px; --oy:' + y.toFixed(1) + 'px');
        chartAdd(group, 'circle', { class: 'disc', cx: x.toFixed(1), cy: y.toFixed(1), r: r.toFixed(1) });
        const place = chartLeastOverlap([   // (right, left, above, below: the first spot that is free)
          { x: x + r + 8, y: y - h / 2, w, h, at: 'start', tx: x + r + 12, ty: y + 8 }, { x: x - r - 8 - w, y: y - h / 2, w, h, at: 'end', tx: x - r - 12, ty: y + 8 },
          { x: x - w / 2, y: y - r - 6 - h, w, h, at: 'middle', tx: x, ty: y - r - 14 }, { x: x - w / 2, y: y + r + 6, w, h, at: 'middle', tx: x, ty: y + r + 30 }], taken);
        taken.push(place);
        labels.push(() => chartAdd(chartGroup(svg, 'bublab', index, delays[index]), 'text', { class: 'lab halo' + (row.highlight ? ' is-hi' : ''), x: place.tx.toFixed(1), y: place.ty.toFixed(1), 'text-anchor': place.at }, row.label));
      });
      labels.forEach(draw => draw());   // (the names last, so no bubble covers one)
    },
  }, chartMotion));
