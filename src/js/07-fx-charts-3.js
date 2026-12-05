//@ Effects: radar, slope chart, dumbbell, bubble chart (comparison charts drawn from a written list).
//@ uses: effects, chartText, chartSvg, chartNiceMax, chartTicks, chartInstant, formatChartNumber, multiplesCells, revealStepOf (from 07-fx-analysis, 07-components-charts, 07-components-motion, 03-helpers)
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
  /** The unit around a written number ("72%" gives { pre: '', post: '%' }, "€1.2k" gives { pre: '€', post: 'k' }). */
  function chartUnits(token) {
    const text = String(token || '').trim();
    return { pre: (/^[^\d\-+\u2212.]*/.exec(text) || [''])[0], post: (/[^\d.,]*$/.exec(text) || [''])[0] };
  }
  /** Moves label heights apart so neighbours are at least `gap` apart, inside [low, high] when they fit; keeps the order of `ys` in the result. */
  function chartSpread(ys, gap, low, high) {
    const order = ys.map((y, index) => index).sort((a, b) => ys[a] - ys[b]), out = ys.slice();
    let last = low - gap;
    order.forEach(index => { out[index] = Math.max(ys[index], last + gap); last = out[index]; });
    let next = high + gap;
    for (let k = order.length - 1; k >= 0; k--) { out[order[k]] = Math.min(out[order[k]], next - gap); next = out[order[k]]; }
    return out;
  }
  /** The delay in seconds of each row (by index) in the order `order`: rows that come on with the same click follow each other. */
  function chartDelays(rows, order) {
    const seen = {}, delays = [];
    order.forEach(index => { const step = rows[index].step; delays[index] = (seen[step] = (seen[step] || 0) + 1) * 0.26 - 0.26; });
    return delays;
  }
  /** Starts a drawing: the old one is gone, a new SVG `class` of this size is the last child of `el` and the written list is hidden from the eye. */
  function chartPlot(el, width, height, className) {
    el.classList.remove('fx-drawn');
    const svg = chartSvg('svg', { viewBox: '0 0 ' + width + ' ' + height, width, height, class: 'fx-c3-plot ' + className });
    svg.setAttribute('data-fx-runtime', '');
    svg.setAttribute('aria-hidden', 'true');
    el.appendChild(svg);
    el.classList.add('fx-drawn');
    return svg;
  }
  /** A new SVG node with `attrs`, added to `parent` (the node is given back). */
  function chartAdd(parent, tag, attrs, text) { return parent.appendChild(chartSvg(tag, attrs, text)); }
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
    leave(el) { el.classList.remove('is-instant'); el.querySelectorAll('.is-on').forEach(part => part.classList.remove('is-on')); },
  };
  /** The colour class of the n-th row that is not the highlighted one (c1 teal, c2 violet, c3 rose). */
  function chartColour(row, others) { return row.highlight ? 'c0' : 'c' + (1 + (others % 3)); }

  /* ---- fx-radar: 2 to 3 items on 3 to 8 qualities; each item's polygon grows from the centre ---- */
  effects.push(Object.assign({
    name: 'radar',
    selector: '.fx-radar',
    canvasDrawing: true,
    canvasFlags: ['fx-drawn'],
    /** Draws the rings, the axes with their names, one polygon per item and a legend. */
    build(el) {
      const axes = Array.from(el.querySelectorAll(':scope > ol > li')).map(chartText), count = axes.length;
      el.classList.remove('fx-drawn');
      const rows = chartRows(el, count), good = rows.filter(row => row.ok);
      if (count < 3 || !good.length) return;
      if (!good.some(row => row.highlight)) good[0].highlight = true;
      const top = parseFloat(el.getAttribute('data-max')) || Math.max(...good.map(row => Math.max(...row.values.slice(0, count))));
      const ticks = chartTicks(0, top), high = ticks.high, cx = 470, cy = 266, radius = 200;
      const svg = chartPlot(el, 1280, 540, 'fx-radar-plot');
      const at = (index, size) => { const angle = -Math.PI / 2 + index * 2 * Math.PI / count; return [cx + Math.cos(angle) * size, cy + Math.sin(angle) * size]; };
      const ring = size => Array.from({ length: count }, (value, index) => at(index, size).map(number => number.toFixed(1)).join(',')).join(' ');
      ticks.list.filter(value => value > 0).forEach(value => chartAdd(svg, 'polygon', { class: 'ring', points: ring(value / high * radius) }));
      axes.forEach((name, index) => {
        const [x, y] = at(index, radius), [lx, ly] = at(index, radius + 30), side = Math.cos(-Math.PI / 2 + index * 2 * Math.PI / count);
        chartAdd(svg, 'line', { class: 'axis', x1: cx, y1: cy, x2: x.toFixed(1), y2: y.toFixed(1) });
        chartAdd(svg, 'text', { class: 'lab', x: lx.toFixed(1), y: (ly + 8).toFixed(1), 'text-anchor': side > 0.3 ? 'start' : side < -0.3 ? 'end' : 'middle' }, name);
      });
      ticks.list.filter(value => value > 0).forEach(value => { const [x, y] = at(0.5, value / high * radius); chartAdd(svg, 'text', { class: 'tick halo', x: x.toFixed(1), y: (y - 4).toFixed(1), 'text-anchor': 'middle' }, formatChartNumber(value)); });   // (between the first two axes, clear of their names)
      const delays = chartDelays(rows, rows.map((row, index) => index));
      let others = 0;
      const colours = rows.map(row => row.ok ? chartColour(row, row.highlight ? 0 : others++) : '');
      rows.map((row, index) => index).filter(index => rows[index].ok).sort((a, b) => rows[a].highlight - rows[b].highlight).forEach(index => {
        const row = rows[index], group = chartGroup(svg, 'shape ' + colours[index], index, delays[index], '--ox:' + cx + 'px; --oy:' + cy + 'px');
        const points = row.values.slice(0, count).map((value, k) => at(k, Math.max(0, value) / high * radius));
        chartAdd(group, 'polygon', { class: 'area', points: points.map(point => point.map(number => number.toFixed(1)).join(',')).join(' ') });
        points.forEach(point => chartAdd(group, 'circle', { class: 'dot', cx: point[0].toFixed(1), cy: point[1].toFixed(1), r: row.highlight ? 8 : 6 }));
      });
      good.forEach((row, place) => {
        const index = rows.indexOf(row), key = chartGroup(svg, 'key ' + colours[index], index, delays[index] + 0.2);
        const y = cy - (good.length - 1) * 34 + place * 68;
        chartAdd(key, 'rect', { class: 'swatch', x: 960, y: y - 13, width: 26, height: 26, rx: 6 });
        chartAdd(key, 'text', { class: 'name' + (row.highlight ? ' is-hi' : ''), x: 1004, y: y + 10 }, row.label);
      });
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
      const spreadLeft = chartSpread(good.map(row => at(row.values[0])), 32, top - 8, base + 8), spreadRight = chartSpread(good.map(row => at(row.values[1])), 32, top - 8, base + 8);
      const svg = chartPlot(el, 1280, CHART3_HEIGHT, 'fx-slope-plot');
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
        chartAdd(lt, 'tspan', { class: 'num' }, row.tokens[0]);
        const rt = chartAdd(group, 'text', { class: 'lab r', x: right + 24, y: (spreadRight[place] + 8).toFixed(1) });
        chartAdd(rt, 'tspan', { class: 'num' }, row.tokens[1]);
        chartAdd(rt, 'tspan', { class: 'name' }, '  ' + row.label);
      });
    },
  }, chartMotion));

  /* ---- fx-dumbbell: per row two dots joined by a bar that stretches from the first to the second, sorted by the gap, the gap written at the end ---- */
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
      const step = ticks.list.length > 1 ? ticks.list[1] - ticks.list[0] : 1;
      if (Math.min(...all) > 0) {   // (all above zero: the axis starts below the smallest value, on a round mark, so the dots use the room)
        ticks.low = Math.max(0, Math.floor((Math.min(...all) - (Math.max(...all) - Math.min(...all)) * 0.5) / step) * step);
        ticks.list = ticks.list.filter(value => value >= ticks.low);
        if (ticks.list[0] !== ticks.low) ticks.list.unshift(ticks.low);
      }
      const x0 = 330, x1 = 1130, rowHeight = Math.min(64, Math.floor(340 / good.length)), first = 78, height = first + good.length * rowHeight + 46;
      const at = value => x0 + (value - ticks.low) / (ticks.high - ticks.low) * (x1 - x0);
      const svg = chartPlot(el, 1280, height, 'fx-dumbbell-plot');
      const units = chartUnits(good[0].tokens[0]);
      const names = [el.getAttribute('data-a'), el.getAttribute('data-b')];
      names.forEach((name, k) => {
        if (!name) return;
        const x = k ? 330 + 48 + String(names[0] || '').length * 13 : 330;   // (the second entry follows the first name)
        chartAdd(svg, 'circle', { class: 'dot ' + (k ? 'b' : 'a'), cx: x + 11, cy: 22, r: 11 });
        chartAdd(svg, 'text', { class: 'name', x: x + 32, y: 30 }, name);
      });
      ticks.list.forEach(value => {
        chartAdd(svg, 'line', { class: value === 0 ? 'axis' : 'grid', x1: at(value).toFixed(1), y1: first - 14, x2: at(value).toFixed(1), y2: first + good.length * rowHeight });
        chartAdd(svg, 'text', { class: 'tick', x: at(value).toFixed(1), y: first + good.length * rowHeight + 30, 'text-anchor': 'middle' }, units.pre + formatChartNumber(value) + units.post);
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
        chartAdd(group, 'text', { class: 'num', x: (xa + (a1 ? -26 : 26)).toFixed(1), y: (y + 7).toFixed(1), 'text-anchor': a1 ? 'end' : 'start' }, row.tokens[0]);
        chartAdd(group, 'text', { class: 'num', x: (xb + (a1 ? 26 : -26)).toFixed(1), y: (y + 7).toFixed(1), 'text-anchor': a1 ? 'start' : 'end' }, row.tokens[1]);
        const gap = a - b, sign = gap > 0 ? '+' : gap < 0 ? '\u2212' : '';
        chartAdd(group, 'text', { class: 'gap', x: 1268, y: (y + 9).toFixed(1), 'text-anchor': 'end' }, sign + chartUnits(row.tokens[0]).pre + formatChartNumber(Math.abs(gap)) + chartUnits(row.tokens[0]).post);
      });
    },
  }, chartMotion));

  /* ---- fx-bubble: x, y and size per item; axes with round marks; the bubbles pop in one after another; an optional quadrant line ---- */
  effects.push(Object.assign({
    name: 'bubble',
    selector: '.fx-bubble',
    canvasDrawing: true,
    canvasFlags: ['fx-drawn'],
    /** Draws the axes, the quadrant lines (data-quadrant="x, y") and a bubble with its name beside it for every item. */
    build(el) {
      el.classList.remove('fx-drawn');
      const rows = chartRows(el, 3), good = rows.filter(row => row.ok);
      if (!good.length) return;
      const xs = good.map(row => row.values[0]), ys = good.map(row => row.values[1]), sizes = good.map(row => Math.max(0, row.values[2]));
      const xt = chartTicks(Math.min(0, ...xs), Math.max(...xs) * 1.05), yt = chartTicks(Math.min(0, ...ys), Math.max(...ys) * 1.05), biggest = Math.max(...sizes, 1e-9);
      const left = 110, right = 1240, top = 20, base = 392;
      const px = value => left + (value - xt.low) / (xt.high - xt.low) * (right - left), py = value => base - (value - yt.low) / (yt.high - yt.low) * (base - top);
      const svg = chartPlot(el, 1280, CHART3_HEIGHT, 'fx-bubble-plot');
      yt.list.forEach(value => {
        chartAdd(svg, 'line', { class: value === 0 ? 'axis' : 'grid', x1: left, y1: py(value).toFixed(1), x2: right, y2: py(value).toFixed(1) });
        chartAdd(svg, 'text', { class: 'tick', x: left - 14, y: (py(value) + 7).toFixed(1), 'text-anchor': 'end' }, formatChartNumber(value));
      });
      xt.list.forEach(value => {
        chartAdd(svg, 'line', { class: value === 0 ? 'axis' : 'grid', x1: px(value).toFixed(1), y1: top, x2: px(value).toFixed(1), y2: base });
        chartAdd(svg, 'text', { class: 'tick', x: px(value).toFixed(1), y: base + 30, 'text-anchor': 'middle' }, formatChartNumber(value));
      });
      chartAdd(svg, 'text', { class: 'head', x: (left + right) / 2, y: base + 66, 'text-anchor': 'middle' }, el.getAttribute('data-x') || '');
      chartAdd(svg, 'text', { class: 'head', x: 0, y: 0, 'text-anchor': 'middle', transform: 'translate(26 ' + ((top + base) / 2) + ') rotate(-90)' }, el.getAttribute('data-y') || '');
      const quadrant = (el.getAttribute('data-quadrant') || '').split(/[,;]\s*/).map(Number);
      if (quadrant.length === 2 && quadrant.every(Number.isFinite)) {
        chartAdd(svg, 'line', { class: 'quad', x1: px(quadrant[0]).toFixed(1), y1: top, x2: px(quadrant[0]).toFixed(1), y2: base });
        chartAdd(svg, 'line', { class: 'quad', x1: left, y1: py(quadrant[1]).toFixed(1), x2: right, y2: py(quadrant[1]).toFixed(1) });
      }
      const delays = chartDelays(rows, good.map(row => rows.indexOf(row)));
      let others = 0;
      const labels = [];
      good.map((row, place) => ({ row, place })).sort((a, b) => b.row.values[2] - a.row.values[2]).forEach(({ row, place }) => {
        const index = rows.indexOf(row), r = 10 + 40 * Math.sqrt(sizes[place] / biggest), x = px(row.values[0]), y = py(row.values[1]);
        const group = chartGroup(svg, 'bub ' + chartColour(row, row.highlight ? 0 : others++), index, delays[index], '--ox:' + x.toFixed(1) + 'px; --oy:' + y.toFixed(1) + 'px');
        chartAdd(group, 'circle', { class: 'disc', cx: x.toFixed(1), cy: y.toFixed(1), r: r.toFixed(1) });
        const flip = x + r + 12 + row.label.length * 12 > right + 30;
        labels.push(() => chartAdd(chartGroup(svg, 'bublab', index, delays[index]), 'text', { class: 'lab halo' + (row.highlight ? ' is-hi' : ''), x: (x + (flip ? -r - 12 : r + 12)).toFixed(1), y: (y + 8).toFixed(1), 'text-anchor': flip ? 'end' : 'start' }, row.label));
      });
      labels.forEach(draw => draw());   // (the names last, so no bubble covers one)
    },
  }, chartMotion));
