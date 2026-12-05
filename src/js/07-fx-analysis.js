//@ Effects: waterfall, small multiples, sankey, decision tree (shared chart helpers first).
//@ uses: revealStepOf, effects, parseWrittenNumber, chartNumberText (from 03-helpers, 07-components-motion, 05-sync, 07-components-charts)
//@ where: shared
  /* ---- Four chart layouts (waterfall, small multiples, sankey, decision tree): shared helpers ----
     Each one draws its run-time parts (data-fx-runtime) from the written list, in its end state (a still copy and the editor's
     canvas show that); the live slide hides what a click shows and reveals it one click at a time (step). Nothing runs on a timer:
     the motion is CSS, started by classes, so nothing is left to stop when the slide goes. */
  /** The text of a node with its spaces tidied ('' for none). */
  function chartText(node) { return node ? node.textContent.replace(/\s+/g, ' ').trim() : ''; }
  /** A new SVG element with the attributes `attrs` and the text `text` (when given). */
  function chartSvg(tag, attrs, text) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    Object.keys(attrs || {}).forEach(name => node.setAttribute(name, attrs[name]));
    if (text !== undefined) node.textContent = text;
    return node;
  }
  /** A new run-time HTML element (never saved, hidden from screen readers). */
  function chartPart(tag, className, css) {
    const part = document.createElement(tag);
    if (className) part.className = className;
    if (css) part.style.cssText = css;
    part.setAttribute('data-fx-runtime', '');
    part.setAttribute('aria-hidden', 'true');
    return part;
  }
  /** A run-time style that reaches only this effect element (@scope without a prelude), added to `el`. */
  function chartScopedStyle(el, rules) {
    const style = document.createElement('style');
    style.setAttribute('data-fx-runtime', '');
    style.textContent = '@scope { ' + rules + ' }';
    el.appendChild(style);
  }
  /** A number rounded up to a round figure (38 gives 40, 120 gives 150): the top of a shared axis. */
  function chartNiceMax(value) {
    if (!(value > 0)) return 1;
    const power = Math.pow(10, Math.floor(Math.log10(value))), part = value / power;
    return (part <= 1 ? 1 : part <= 2 ? 2 : part <= 2.5 ? 2.5 : part <= 5 ? 5 : 10) * power;
  }
  /** A number as people write it, at most two decimals. */
  function formatChartNumber(value) { return String(Math.round(value * 100) / 100); }
  /** A long number shortened to thousands or millions with one decimal at most (12345 gives 12.3k, 2500000 gives 2.5M); with an axis `step`, as many decimals as the step needs, so neighbouring marks differ (1.3M, 1.32M); `div` (1e3, 1e6, 1e9) fixes the word, two decimals at most without a step (800000 with 1e6 gives 0.8M). */
  function chartCompact(value, step, div) {
    const size = Math.abs(value), sign = value < 0 ? '−' : '';
    if (div) return sign + String(Number((size / div).toFixed(step > 0 ? Math.min(4, Math.max(1, Math.ceil(-Math.log10(step / div) - 1e-9))) : 2))) + (div === 1e9 ? 'bn' : div === 1e6 ? 'M' : 'k');
    if (step > 0 && size >= 1e3) {
      const div = size >= 1e9 ? 1e9 : size >= 1e6 ? 1e6 : 1e3, decimals = Math.min(4, Math.max(1, Math.ceil(-Math.log10(step / div) - 1e-9)));
      return sign + String(Number((size / div).toFixed(decimals))) + (div === 1e9 ? 'bn' : div === 1e6 ? 'M' : 'k');
    }
    if (size >= 1e9) return sign + String(Math.round(size / 1e8) / 10) + 'bn';
    if (size >= 1e6) return sign + String(Math.round(size / 1e5) / 10) + 'M';
    if (size >= 1e3) return sign + String(Math.round(size / 100) / 10) + 'k';
    return sign + formatChartNumber(size);
  }
  /** Turns the "instant" mode of an effect on or off (Back, or less motion: nothing travels). */
  function chartInstant(el, info) { el.classList.toggle('is-instant', !!(info && (info.showEndState || info.reduced))); }

  /* ---- fx-waterfall: start value, signed changes (green up, rose down), final total; one change and its explanation per click ---- */
  /** The rows of a waterfall list: { item, kind: start | up | down | total, from, to, step } (the last line is the total when it is marked data-total, or has no sign). */
  function waterfallRows(el) {
    const items = Array.from(el.querySelectorAll(':scope > ol > li'));
    let running = 0;
    return items.map((item, index) => {
      const text = chartText(item.querySelector('span'));
      const parsed = parseWrittenNumber(text), value = parsed.value;
      let kind, from, to;
      if (index === 0) { kind = 'start'; from = 0; to = value; running = value; }
      else if (index === items.length - 1 && (item.hasAttribute('data-total') || !/^[+\u2010-\u2013\u2212\uFE63\uFF0D-]/.test(text))) { kind = 'total'; from = 0; to = running; return { item, kind, from, to, step: revealStepOf(item), written: value, differs: Math.abs(value - running) > 0.005 && Math.abs(value - Number(running.toFixed(Math.min(parsed.decimals, 8)))) > 1e-9 }; }   // (marked data-total by the Bars field, so a negative total stays one; else the last line without a sign)
      else { kind = value < 0 ? 'down' : 'up'; from = running; running += value; to = running; }
      return { item, kind, from, to, step: revealStepOf(item) };
    });
  }
  /** The one total of a waterfall: what the bars add up to (the chart, the printed total, the previews, the exports and the reading version all use it).
      { sum, written (the number typed on the total line), differs, label } or null (no total line). */
  function waterfallTotal(el) {
    const total = waterfallRows(el).find(row => row.kind === 'total');
    return total ? { sum: total.to, written: total.written, differs: total.differs, label: chartText(total.item.querySelector('b')), item: total.item } : null;
  }
  /** The colour behind an element: the first background that is not see-through, from the element up ([r, g, b]; white when none is found). */
  function backdropRgbOf(element) {
    for (let node = element; node && node.nodeType === 1; node = node.parentElement) {
      const rgb = wheelRgbOf(getComputedStyle(node).backgroundColor);
      if (rgb) return rgb;
    }
    return [255, 255, 255];
  }
  /** Up and down bars that read on the slide's colour (3:1, the rule for graphics): a bar too close to the background is mixed with the text colour, or takes it. */
  function waterfallInk(el, plot) {
    const back = backdropRgbOf(el);
    ['up', 'down'].forEach(kind => {
      const bar = plot.querySelector('.bar.' + kind);
      if (!bar) return;
      const own = wheelRgbOf(getComputedStyle(bar).backgroundColor);
      if (!own || wheelContrast(own, back) >= 3) return;
      const base = kind === 'up' ? 'var(--color-teal)' : 'var(--color-rose)';
      const tries = [40, 0].map(share => share ? 'color-mix(in srgb, ' + base + ' ' + share + '%, var(--color-text))' : 'var(--color-text)');
      for (const colour of tries) {
        plot.style.setProperty('--wf-' + kind, colour);
        const mixed = wheelRgbOf(getComputedStyle(bar).backgroundColor);
        if (mixed && wheelContrast(mixed, back) >= 3) return;
      }
    });
  }
  effects.push({
    name: 'waterfall',
    selector: '.fx-waterfall',
    canvasDrawing: true,   // the editor's canvas shows its drawing (a still copy's run-time parts) around the written texts
    /** Draws the bars and the dashed links between them from the list (the end state), and colours the numbers.
        A total line whose written number is not what the bars add up to shows the sum instead (a run-time number beside the written one,
        which is hidden: the written text itself is never changed); the Element tab and Check my slides say it. A number typed with a hyphen
        ("-1 180") shows a real minus the same way ("−1 180"). */
    build(el) {
      const rows = waterfallRows(el), grouped = rows.some(row => parseWrittenNumber(chartText(row.item.querySelector('span'))).group);
      rows.forEach(row => row.item.classList.remove('is-total-fixed'));
      rows.forEach(row => {
        const written = row.item.querySelector('span:not(.fx-waterfall-sum)'), wrong = row.kind === 'total' && row.differs;
        const hyphen = written && /^\s*[-\u2010\u2011\u2013\uFE63\uFF0D]\s?(?=\d)/.test(written.textContent);
        if (!written || (!wrong && !hyphen)) return;
        const shown = document.createElement('span');
        shown.className = 'fx-waterfall-sum';
        shown.setAttribute('data-fx-runtime', '');
        shown.textContent = wrong ? (row.to < 0 ? '\u2212' : '') + chartNumberText(Math.abs(row.to), grouped ? 4 : 5) : written.textContent.replace(/^(\s*)[-\u2010\u2011\u2013\uFE63\uFF0D]/, '$1\u2212');
        written.after(shown);
        row.item.classList.add('is-total-fixed');
      });
      if (rows.length < 2) return;
      let low = 0, high = 0;
      rows.forEach(row => { low = Math.min(low, row.from, row.to); high = Math.max(high, row.from, row.to); });
      if (high <= low) high = low + 1;
      const room = (high - low) * 0.06;
      high += room;
      if (low < 0) low -= room;
      const at = value => (high - value) / (high - low) * 100;   // per cent from the top of the plot
      const plot = chartPart('div', 'fx-waterfall-plot');
      if (low < 0) plot.appendChild(chartPart('i', 'zero', '--y:' + at(0).toFixed(2) + '%'));
      rows.forEach((row, index) => {
        const x = (index + 0.5) / rows.length * 100;
        const top = at(Math.max(row.from, row.to)), bottom = at(Math.min(row.from, row.to));
        const bar = chartPart('i', 'bar ' + (row.kind === 'start' || row.kind === 'total' ? 'end' : row.kind),
          '--x:' + x.toFixed(2) + '%; --t:' + top.toFixed(2) + '%; --h:' + (bottom - top).toFixed(2) + '%; --w:' + (62 / rows.length).toFixed(2) + '%');
        bar.setAttribute('data-i', index);
        plot.appendChild(bar);
        if (index > 0) {
          const before = (index - 0.5) / rows.length * 100;
          const link = chartPart('i', 'link', '--x:' + before.toFixed(2) + '%; --y:' + at(rows[index - 1].to).toFixed(2) + '%; --w2:' + (x - before).toFixed(2) + '%');
          link.setAttribute('data-i', index);
          plot.appendChild(link);
        }
      });
      el.insertBefore(plot, el.firstChild);
      waterfallInk(el, plot);
      chartScopedStyle(el, rows.map((row, index) => row.kind === 'up' || row.kind === 'down'
        ? ':scope > ol > li:nth-child(' + (index + 1) + ') > span { color: color-mix(in srgb, var(--color-' + (row.kind === 'up' ? 'teal' : 'rose') + ') 72%, var(--color-text)); }' : '').join(' '));
    },
    /** The slide comes on screen: with Back or less motion nothing travels. */
    enter(el, scene, info) { chartInstant(el, info); },
    /** A click: the bars up to this step stand, the newest one glows and its explanation shows. */
    step(el, step, scene, info) {
      chartInstant(el, info);
      const rows = waterfallRows(el);
      const shown = rows.filter(row => row.step <= step);
      const now = shown.length ? shown[shown.length - 1] : null;
      rows.forEach((row, index) => {
        const on = row.step <= step;
        el.querySelectorAll('[data-i="' + index + '"]').forEach(part => {
          part.classList.toggle('is-on', on);
          if (part.classList.contains('bar')) part.classList.toggle('is-now', row === now);
        });
        row.item.classList.toggle('is-now', row === now);
      });
    },
    /** A still copy before the first click (Save slides as pictures: At the start): only the start bar. */
    first(el) {
      el.classList.add('fx-live', 'fx-first');
      this.step(el, 0, null, { showEndState: true, reduced: true });
    },
    /** The slide goes: back to the empty start. */
    leave(el) {
      el.classList.remove('is-instant');
      el.querySelectorAll('.is-on, .is-now').forEach(part => part.classList.remove('is-on', 'is-now'));
    },
  });

  /* ---- fx-multiples: small multiples (4 to 6 mini line or bar charts on one shared scale); each click lights up the same period in all ---- */
  /** One panel's numbers by period: { tokens, values } with one place for every period; a blank period stays a gap ('' and null) and never
      shifts the numbers after it. Written as "12 15 18", "12; 15; 18", "12, 15, 18", with a dash or an empty place for a gap ("12 – 18",
      "12; ; 18"), or keyed by the period ("Jan: 12; Mar: 18" leaves February blank). Words with no number in them (a unit) are left out. */
  function multiplesCells(text, labels) {
    const raw = String(text || '').trim(), tokens = [], values = [];
    const dotted = !raw.includes(';') && /\d\s+[\u00b7\u2022]\s+[\d\u00b7\u2022]/.test(raw);   // ("30 · 28 · 31": the dots between the numbers separate them)
    const parts = raw ? (raw.includes(';') ? raw.split(/\s*;\s*/) : dotted ? raw.split(/\s*[\u00b7\u2022]\s*/) : raw.split(/\s*,\s+|\s+/)) : [];
    if (raw.includes(';') || dotted) while (parts.length && !parts[parts.length - 1]) parts.pop();   // (a closing semicolon is no gap: "12; 15;" is two periods)
    const known = (labels || []).map(label => label.toLowerCase());
    let at = 0;
    parts.forEach(part => {
      let word = part.trim(), place = at;
      const keyed = /^([^:=]+?)\s*[:=]\s*(.*)$/.exec(word), found = keyed ? known.indexOf(keyed[1].trim().toLowerCase()) : -1;
      if (keyed && found >= 0) { place = found; word = keyed[2].trim(); }
      else if (keyed && /\d/.test(keyed[2]) && !/\d/.test(keyed[1])) word = keyed[2].trim();   // ("Q1: 12" with a name that is not a period: the number counts, in its turn)
      const gap = !word || /^(?:[-\u2010-\u2015\u2212\u00b7\u2022?_]+|n\/?a|null|none|gap)$/i.test(word);
      if (!gap && !/\d/.test(word)) return;   // (a unit or a word: not a place)
      while (tokens.length < place) { tokens.push(''); values.push(null); }
      tokens[place] = gap ? '' : word;
      values[place] = gap ? null : parseWrittenNumber(word).value;
      at = place + 1;
    });
    return { tokens, values };
  }
  /** The labels of the periods of a small-multiples list (the strip below the panels). */
  function multiplesLabels(el) { return Array.from(el.querySelectorAll(':scope > ol > li')).map(item => chartText(item)); }
  /** The panels of a small-multiples list: [{ item, title, tokens (the numbers as written, '' for a gap), values (null for a gap) }]. */
  function multiplesPanels(el) {
    const labels = multiplesLabels(el);
    return Array.from(el.querySelectorAll(':scope > ul > li')).map(item => {
      const cells = multiplesCells(chartText(item.querySelector('span')), labels);
      return { item, title: chartText(item.querySelector('b')), tokens: cells.tokens, values: cells.values };
    });
  }
  effects.push({
    name: 'multiples',
    selector: '.fx-multiples',
    canvasDrawing: true,   // the editor's canvas shows its drawing (a still copy's run-time parts) around the written texts
    /** Draws a plot inside every panel (lines or bars on the same scale for all), plus a band, a dot and a value for each period. */
    canvasFlags: ['fx-mul-many', 'fx-mul-two'],   // the classes its build puts on the element itself (the canvas copies them too, see editorFxDrawings)
    build(el) {
      const panels = multiplesPanels(el);
      const periods = el.querySelectorAll(':scope > ol > li').length;
      const panelList = el.querySelector(':scope > ul');
      el.classList.toggle('fx-mul-many', periods >= 9);   // (the CSS makes everything smaller for nine periods or more; no :has())
      el.classList.toggle('fx-mul-two', !!panelList && (panelList.children.length === 2 || panelList.children.length === 4));   // (two columns)
      const count = Math.max(periods, ...panels.map(panel => panel.values.length));
      if (!panels.length || count < 2) return;
      const every = [].concat(...panels.map(panel => panel.values)).filter(value => value !== null);
      const low = Math.min(0, ...every), high = Math.max(low + 1, chartNiceMax(Math.max(...every, 1)));
      const at = value => (high - value) / (high - low) * 100;   // per cent from the top, the same in every panel
      const bars = el.getAttribute('data-kind') === 'bar';
      panels.forEach((panel, panelIndex) => {
        const plot = chartPart('div', 'fx-mul-plot', '--i:' + panelIndex);
        const svg = chartSvg('svg', { viewBox: '0 0 100 100', preserveAspectRatio: 'none' });
        [0, 50, 100].forEach(y => svg.appendChild(chartSvg('line', { class: 'grid', x1: 0, x2: 100, y1: y, y2: y })));
        const xs = Array.from({ length: count }, (value, index) => (index + 0.5) / count * 100);
        if (!bars) {   // (a line is cut at a gap: a blank period is not joined over)
          const runs = [];
          let run = [];
          panel.values.slice(0, count).forEach((value, index) => { if (value === null) { if (run.length) runs.push(run); run = []; } else run.push(index); });
          if (run.length) runs.push(run);
          runs.filter(part => part.length > 1).forEach(part => {
            const line = 'M' + part.map(index => xs[index].toFixed(2) + ' ' + at(panel.values[index]).toFixed(2)).join(' L');
            svg.appendChild(chartSvg('path', { class: 'area', d: line + ' L' + xs[part[part.length - 1]].toFixed(2) + ' ' + at(Math.max(0, low)).toFixed(2) + ' L' + xs[part[0]].toFixed(2) + ' ' + at(Math.max(0, low)).toFixed(2) + ' Z' }));
            svg.appendChild(chartSvg('path', { class: 'line', d: line }));
          });
        }
        svg.classList.add('curve');
        plot.appendChild(svg);
        plot.appendChild(chartPart('i', 'tick top', ''));
        plot.lastChild.textContent = formatChartNumber(high);
        plot.appendChild(chartPart('i', 'tick base', ''));
        plot.lastChild.textContent = formatChartNumber(low);
        xs.forEach((x, index) => {
          const y = at(panel.values[index] === undefined || panel.values[index] === null ? 0 : panel.values[index]);
          const gap = panel.values[index] === undefined || panel.values[index] === null;
          const band = chartPart('i', 'mband', 'left:' + (index / count * 100).toFixed(2) + '%; width:' + (100 / count).toFixed(2) + '%');
          band.setAttribute('data-p', index);
          plot.appendChild(band);
          if (gap) return;   // (a blank period: its band lights, nothing else)
          if (bars) {
            const bar = chartPart('i', 'mbar', 'left:' + x.toFixed(2) + '%; width:' + Math.min(60 / count, 9).toFixed(2) + '%; top:' + Math.min(y, at(0)).toFixed(2) + '%; bottom:' + (100 - Math.max(y, at(0))).toFixed(2) + '%; --j:' + index);
            bar.setAttribute('data-p', index);
            plot.appendChild(bar);
          } else {
            const dot = chartPart('i', 'mdot', 'left:' + x.toFixed(2) + '%; top:' + y.toFixed(2) + '%');
            dot.setAttribute('data-p', index);
            plot.appendChild(dot);
          }
          const value = chartPart('i', 'mval', 'left:' + x.toFixed(2) + '%; top:' + y.toFixed(2) + '%');
          value.textContent = count > 8 && panel.tokens[index] && panel.tokens[index].length > 5 ? chartCompact(panel.values[index]) : panel.tokens[index];   // (many periods: a long number is shortened, 12.3k)
          value.setAttribute('data-p', index);
          plot.appendChild(value);
        });
        panel.item.insertBefore(plot, panel.item.querySelector('span'));
      });
    },
    /** The slide comes on screen: the lines wipe in and the bars grow (or stand finished with Back or less motion). */
    enter(el, scene, info) {
      chartInstant(el, info);
      el.classList.remove('is-drawing', 'is-done');
      void el.offsetWidth;
      el.classList.add(info.showEndState || info.reduced ? 'is-done' : 'is-drawing');
    },
    /** A click: the period of that click is lit in every panel (its band, dot and value) and in the strip below. */
    step(el, step, scene, info) {
      chartInstant(el, info);
      const periods = Array.from(el.querySelectorAll(':scope > ol > li'));
      let now = -1;
      periods.forEach((item, index) => { if (step > 0 && revealStepOf(item) <= step) now = index; });
      periods.forEach((item, index) => item.classList.toggle('is-now', index === now));
      el.querySelectorAll('[data-p]').forEach(part => part.classList.toggle('is-on', Number(part.getAttribute('data-p')) === now));
    },
    /** A still copy before the first click: the charts are drawn, no period is lit. */
    first(el) {
      el.classList.add('fx-live', 'fx-first');
      this.enter(el, null, { showEndState: true, reduced: true });
      this.step(el, 0, null, { showEndState: true, reduced: true });
    },
    /** The slide goes: back to the start. */
    leave(el) {
      el.classList.remove('is-drawing', 'is-done', 'is-instant');
      el.querySelectorAll('.is-on, .is-now').forEach(part => part.classList.remove('is-on', 'is-now'));
    },
  });

  /* ---- fx-sankey: proportional bands from sources through stages to outcomes; each click traces one source's share to the end ---- */
  /** The lines of a sankey text: [{ names: [A, B, C], value, written }] ("A > B: 40" or "A > B > C: 40"), cut at ; or a line break; bad lines are left out, and so are amounts of 0 or less unless `keepAll` (the Element tab keeps them as typed). */
  function sankeyLines(text, keepAll) {
    const lines = [];
    String(text || '').split(/[;\n]+/).forEach(line => {
      const cut = line.lastIndexOf(':');
      if (cut < 0) return;
      const names = line.slice(0, cut).split(/\s*(?:->|→|>)\s*/).map(name => name.trim());
      const written = line.slice(cut + 1).trim(), value = parseWrittenNumber(written).value;
      if (names.length < 2 || names.some(name => !name)) return;
      if (!(value > 0) && !(keepAll && written)) return;
      lines.push({ names, value, written });
    });
    return lines;
  }
  /** One sankey line as the Element tab writes it: the amount tidied when it is drawn, as typed when it is not. */
  function sankeyLineText(line) {
    return line.names.join(' > ') + ': ' + (line.value > 0 ? formatChartNumber(line.value) : line.written);
  }
  /** The Element tab's note on sankey lines that are kept but not drawn (an amount of 0, below 0 or not a number); [] when every line is drawn. */
  function sankeySkippedNote(el) {
    const skipped = sankeyLines(el.getAttribute('data-flows'), true).filter(line => !(line.value > 0));
    return skipped.length ? [ui(skipped.length === 1 ? 'fx.set.sankeySkippedOne' : 'fx.set.sankeySkipped', { items: skipped.map(sankeyLineText).join('; ') })] : [];
  }
  /** The flows of a sankey text: [{ from, to, value }]. A chain (A > B > C: 40) counts for each of its steps; the same step twice adds up. */
  function sankeyFlows(text) {
    const merged = new Map();
    sankeyLines(text).forEach(({ names, value }) => {
      for (let i = 0; i + 1 < names.length; i++) {
        const key = names[i] + '\u0000' + names[i + 1];
        if (merged.has(key)) merged.get(key).value += value; else merged.set(key, { from: names[i], to: names[i + 1], value });
      }
    });
    return Array.from(merged.values());
  }
  /** The explicit paths of a sankey text (lines with three names or more): [{ names, value }]. Only these say where a customer really went. */
  function sankeyPaths(text) {
    return sankeyLines(text).filter(line => line.names.length > 2);
  }
  /** How much of every band belongs to each source: { share: [Map(link -> amount) per source], estimated: [Set(link) per source] }.
      An explicit path (A > B > C: 12) is followed exactly. What the paths do not cover of a band is shared in proportion to what came in
      (an estimate, kept apart so the slide can say so); a band out of a stage fed by one source only is exact too. */
  function sankeyShares(sources, links, paths) {
    const share = [], estimated = [];
    const reached = sources.map(source => {   // the nodes each source can reach
      const seen = new Set([source]);
      for (let pass = 0; pass < links.length; pass++) links.forEach(link => { if (seen.has(link.a)) seen.add(link.b); });
      return seen;
    });
    const feeding = node => reached.filter(seen => seen.has(node)).length;
    sources.forEach(source => {
      const amounts = new Map(), guessed = new Set();
      const follows = paths.filter(path => path.names[0] === source.name);
      links.slice().sort((p, q) => p.a.depth - q.a.depth).forEach(link => {
        if (link.a === source) { amounts.set(link, link.value); return; }
        const walked = follows.reduce((sum, path) => sum + (path.names.some((name, at) => name === link.a.name && path.names[at + 1] === link.b.name) ? path.value : 0), 0);
        const walkedByAll = paths.reduce((sum, path) => sum + (path.names.some((name, at) => name === link.a.name && path.names[at + 1] === link.b.name) ? path.value : 0), 0);
        const rest = Math.max(0, link.value - walkedByAll);
        let part = 0;
        if (rest > 0.0001) {
          const total = link.a.in.reduce((sum, incoming) => sum + incoming.value, 0);
          const came = link.a.in.reduce((sum, incoming) => sum + (amounts.get(incoming) || 0), 0);
          const open = total - walkedByAll;   // (what came in and is not walked by a path: this source's own part of it is shared in proportion)
          part = open > 0 ? rest * Math.max(0, came - walked) / open : 0;
          if (part > 0.0001 && feeding(link.a) > 1) guessed.add(link);   // (more than one source feeds this stage: a guess)
        }
        amounts.set(link, Math.min(link.value, walked + part));
      });
      share.push(amounts); estimated.push(guessed);
    });
    return { share, estimated };
  }
  /** The sources of a sankey (names that nothing flows into), in the order they are written. */
  function sankeySources(flows) {
    const targets = new Set(flows.map(flow => flow.to));
    return Array.from(new Set(flows.map(flow => flow.from))).filter(name => !targets.has(name));
  }
  /** Places the nodes in columns and the bands between them: { nodes, links, columns } or null (fewer than two columns).
      `options`: left and right (the room kept for the labels outside the first and last column, 260 each), as sankeyLabelRoom works them out. */
  function sankeyLayout(flows, width, height, options) {
    const nodes = [], links = [], byName = new Map();
    const nodeOf = name => {
      if (!byName.has(name)) { const made = { name, out: [], in: [], depth: 0 }; byName.set(name, made); nodes.push(made); }
      return byName.get(name);
    };
    flows.forEach(flow => {
      const link = { a: nodeOf(flow.from), b: nodeOf(flow.to), value: flow.value };
      link.a.out.push(link); link.b.in.push(link); links.push(link);
    });
    for (let pass = 0; pass < nodes.length; pass++) links.forEach(link => { if (link.b.depth < link.a.depth + 1) link.b.depth = Math.min(4, link.a.depth + 1); });
    const maxDepth = Math.max(...nodes.map(node => node.depth));
    if (maxDepth < 1) return null;
    nodes.forEach(node => { if (!node.out.length) node.depth = maxDepth; });   // (outcomes line up on the right)
    const columns = [];
    for (let depth = 0; depth <= maxDepth; depth++) columns.push(nodes.filter(node => node.depth === depth));
    nodes.forEach(node => {
      node.total = Math.max(node.out.reduce((sum, link) => sum + link.value, 0), node.in.reduce((sum, link) => sum + link.value, 0));
      node.row = columns[node.depth].indexOf(node);
    });
    const settings = options || {}, marginLeft = settings.left || 260, marginRight = settings.right || 260, nodeWidth = 26;
    const crowd = Math.max(...columns.map(column => column.length));
    const gap = Math.max(5, Math.min(30, 0.22 * height / Math.max(1, crowd - 1)));   // (many nodes in a column: a smaller gap, so the bands keep their room)
    const pitch = Math.min(26, height / crowd);   // (the least distance between two node labels in a column: they never print over each other)
    const slotOf = (column, at, scale) => at === column.length - 1 ? column[at].total * scale : Math.max(column[at].total * scale + gap, pitch);
    const usedBy = (column, scale) => column.reduce((sum, node, at) => sum + slotOf(column, at, scale), 0);
    const scaleOf = column => {   // the biggest scale at which the column fits the height (found by halving)
      let low = 0, high = height / Math.max(1, column.reduce((sum, node) => sum + node.total, 0));
      for (let round = 0; round < 40; round++) { const mid = (low + high) / 2; if (usedBy(column, mid) <= height) low = mid; else high = mid; }
      return low;
    };
    const scale = Math.min(...columns.filter(column => column.length).map(scaleOf));
    columns.forEach((column, depth) => {
      let y = (height - usedBy(column, scale)) / 2;
      column.forEach((node, at) => {
        node.x = marginLeft + depth * (width - marginLeft - marginRight - nodeWidth) / maxDepth;
        node.y = y; node.h = node.total * scale; node.w = nodeWidth;
        y += slotOf(column, at, scale);
        node.outAt = 0; node.inAt = 0;
      });
    });
    nodes.forEach(node => { node.out.sort((p, q) => p.b.row - q.b.row); node.in.sort((p, q) => p.a.row - q.a.row); });
    nodes.forEach(node => node.out.forEach(link => { link.y0 = node.y + node.outAt; node.outAt += link.value * scale; }));
    nodes.forEach(node => node.in.forEach(link => { link.y1 = node.y + node.inAt; node.inAt += link.value * scale; }));
    links.forEach(link => { link.thick = link.value * scale; });
    return { nodes, links, columns, scale };
  }
  /** Measures the words of sankey labels with a hidden copy of the plot inside `el` (the page's own fonts): { name(text), value(text) }.
      Where nothing can be measured (the slide is not on a screen) a length is estimated from the letters. */
  function sankeyMeasurer(el) {
    const svg = chartSvg('svg', { class: 'fx-sankey-plot', width: 1280, height: 40 });
    svg.setAttribute('style', 'position: absolute; visibility: hidden; pointer-events: none');
    const text = chartSvg('text', { class: 'lab' }), number = chartSvg('tspan', { class: 'v' });
    text.appendChild(number);
    svg.appendChild(text);
    const [nameWidth, valueWidth] = svgTextMeters(el, svg, [text, number]);
    const length = (words, width, perLetter) => width(words) * 1.04 || words.length * perLetter;   // (a little room for a font that was not ready)
    return { name: words => length(words, nameWidth, 12.4), value: words => length(words, valueWidth, 12) };
  }
  /** The room the labels of a probe layout need: { left, right (the margins), lines: Map(node name -> its name cut into lines) }.
      A name wider than the room (at most 380 each side) is cut at spaces into up to three lines; an extra long one ends with …. */
  function sankeyLabelRoom(el, probe) {
    const measure = sankeyMeasurer(el), last = probe.columns.length - 1;
    const widthOf = node => {
      const tail = node.depth === 0 ? 0 : 10 + 12.5 * ('≈+' + formatChartNumber(node.total)).length;   // (the amount a click adds after the label)
      const value = measure.value(String(Math.round(node.total * 100) / 100));
      return { name: measure.name(node.name), extra: 8 + value + tail };
    };
    let needLeft = 0, needRight = 0;
    probe.nodes.forEach(node => {
      const size = widthOf(node), all = size.name + size.extra;
      if (node.depth === 0) needLeft = Math.max(needLeft, all); else if (node.depth === last) needRight = Math.max(needRight, all);
    });
    const left = Math.max(260, Math.min(380, Math.ceil(needLeft + 14))), right = Math.max(260, Math.min(380, Math.ceil(needRight + 14)));
    const columnStep = (1280 - left - right - 26) / Math.max(1, last);
    const middleRoom = Math.max(130, Math.floor(columnStep - 26 - 8 - 24 - 24));   // (a middle label sits in a pill between its node and the next column)
    const lines = new Map(), middleWidth = new Map();
    probe.nodes.forEach(node => {
      if (node.depth !== 0 && node.depth !== last) {   // a middle node: the width its pill needs (round 30B)
        const size = widthOf(node), limit = Math.max(110, middleRoom - size.extra + 10 + 12.5 * ('≈+' + formatChartNumber(node.total)).length);
        if (size.name + size.extra > middleRoom) {
          const words = node.name.split(/\s+/), rows = [];
          let row = '';
          words.forEach(word => {
            const tryRow = row ? row + ' ' + word : word;
            if (row && measure.name(tryRow) > limit) { rows.push(row); row = word; } else row = tryRow;
          });
          rows.push(row);
          if (rows.length > 3) {
            let rest = rows.slice(2).join(' ');
            while (rest.length > 1 && measure.name(rest + '…') > limit) rest = rest.slice(0, -1);
            rows.splice(2, rows.length - 2, rest.trimEnd() + '…');
          }
          lines.set(node.name, rows);
        }
        const rows = lines.get(node.name) || [node.name], valueWidth = measure.value(String(Math.round(node.total * 100) / 100));
        middleWidth.set(node.name, Math.max(...rows.map((row, at) => measure.name(row) + (at === rows.length - 1 ? 8 + valueWidth : 0))));
        return;
      }
      const size = widthOf(node), room = (node.depth === 0 ? left : right) - 14;
      if (size.name + size.extra <= room) return;
      const limit = Math.max(140, room - size.extra), words = node.name.split(/\s+/), rows = [];
      let row = '';
      words.forEach(word => {
        const tryRow = row ? row + ' ' + word : word;
        if (row && measure.name(tryRow) > limit) { rows.push(row); row = word; } else row = tryRow;
      });
      rows.push(row);
      if (rows.length > 3) {
        let rest = rows.slice(2).join(' ');
        while (rest.length > 1 && measure.name(rest + '…') > limit) rest = rest.slice(0, -1);
        rows.splice(2, rows.length - 2, rest.trimEnd() + '…');
      }
      lines.set(node.name, rows);
    });
    return { left, right, lines, middleWidth };
  }
  /** The Element tab's note for a sankey whose traced shares are partly estimated ([] when every share is counted). */
  function sankeyEstimateNote(el) {
    const flows = sankeyFlows(el.getAttribute('data-flows')), layout = flows.length ? sankeyLayout(flows, 1280, 440) : null;
    if (!layout) return [];
    const { estimated } = sankeyShares(layout.columns[0], layout.links, sankeyPaths(el.getAttribute('data-flows')));
    return estimated.some(set => set.size) ? [ui('fx.set.sankeyEstimate')] : [];
  }
  /** A ribbon from (x0, y0) to (x1, y1), `thick` tall, as an SVG path. */
  function sankeyRibbon(x0, y0, x1, y1, thick) {
    const mid = (x0 + x1) / 2, n = value => value.toFixed(1);
    return 'M' + n(x0) + ' ' + n(y0) + ' C' + n(mid) + ' ' + n(y0) + ' ' + n(mid) + ' ' + n(y1) + ' ' + n(x1) + ' ' + n(y1)
      + ' L' + n(x1) + ' ' + n(y1 + thick) + ' C' + n(mid) + ' ' + n(y1 + thick) + ' ' + n(mid) + ' ' + n(y0 + thick) + ' ' + n(x0) + ' ' + n(y0 + thick) + ' Z';
  }
  effects.push({
    name: 'sankey',
    selector: '.fx-sankey',
    cue: 'cue.fx.sankey',
    canvasDrawing: true,   // the editor's canvas shows its drawing (a still copy's run-time parts) around the written texts
    /** Draws the bands, the nodes and their labels from data-flows, and one traced ribbon per source and band (hidden until its click). */
    build(el) {
      const flows = sankeyFlows(el.getAttribute('data-flows'));
      const width = 1280;
      const probe = flows.length ? sankeyLayout(flows, width, 440) : null;
      if (!probe) return;
      const crowd = Math.max(...probe.columns.map(column => column.length));
      const height = Math.max(440, Math.min(500, 440 + (crowd - 6) * 20));   // (many nodes in a column: a little taller)
      const room = sankeyLabelRoom(el, probe);   // (the label columns: as wide as the longest names need, long names in lines)
      const layout = sankeyLayout(flows, width, height, { left: room.left, right: room.right });
      if (height / crowd < 24) chartScopedStyle(el, '.lab { font-size: 17px; } .lab .v, .lab .amt { font-size: 16px; }');   // (a very crowded column: smaller labels, so they do not touch)
      if (room.left !== 260 || room.right !== 260) chartScopedStyle(el, ':scope > .fx-sankey-heads { padding: 0 ' + (room.right - 26) + 'px 0 ' + room.left + 'px; }');   // (the column heads stay over their columns)
      const { nodes, links, columns, scale } = layout;
      const sources = columns[0];
      const colourOf = node => 'c' + (node.row % 5);
      const svg = chartSvg('svg', { viewBox: '0 0 ' + width + ' ' + (height + 6), width, height: height + 6, class: 'fx-sankey-plot' });
      svg.setAttribute('data-fx-runtime', '');
      svg.setAttribute('aria-hidden', 'true');
      const bandLayer = chartSvg('g', { class: 'bands' }), traceLayer = chartSvg('g', { class: 'traces' });
      // how much of every band belongs to each source: explicit paths are followed, the rest is shared in proportion (an estimate)
      const { share, estimated } = sankeyShares(sources, links, sankeyPaths(el.getAttribute('data-flows')));
      links.forEach(link => {
        const x0 = link.a.x + link.a.w, x1 = link.b.x;
        bandLayer.appendChild(chartSvg('path', { class: 'band ' + colourOf(link.a.depth === 0 ? link.a : link.b), d: sankeyRibbon(x0, link.y0, x1, link.y1, Math.max(3, link.thick)) }));   // (a thin flow keeps a visible band)
        let offset = 0;
        sources.forEach((source, index) => {
          const amount = share[index].get(link) || 0;
          if (amount <= 0) return;
          const trace = chartSvg('path', { class: 'trace ' + colourOf(source) + (estimated[index].has(link) ? ' is-estimate' : ''), d: sankeyRibbon(x0, link.y0 + offset, x1, link.y1 + offset, Math.max(2, amount * scale)) });
          trace.setAttribute('data-s', index + 1);
          trace.setAttribute('style', '--hop:' + link.a.depth);
          traceLayer.appendChild(trace);
          offset += amount * scale;
        });
      });
      const nodeLayer = chartSvg('g', { class: 'nodes' });
      nodes.forEach(node => {
        const hit = sources.map((source, index) => (source === node || share[index] && node.in.some(link => (share[index].get(link) || 0) > 0)) ? index + 1 : 0).filter(Boolean);
        const rect = chartSvg('rect', { class: 'nd ' + colourOf(node), x: node.x, y: node.y, width: node.w, height: Math.max(3, node.h), rx: 4 });
        rect.setAttribute('data-hit', hit.join(' '));
        nodeLayer.appendChild(rect);
        const isSource = node.depth === 0, isOutcome = !node.out.length;
        const rows = room.lines.get(node.name) || [node.name];
        // a middle node (round 30B): its words sit in a pill beside the node, so no band runs under them; the other labels stand on the page
        const inPill = !isSource && !isOutcome;
        const labelX = isSource ? node.x - 14 : node.x + node.w + (inPill ? 20 : 14);
        if (inPill) {
          const pillHeight = rows.length * 26 + 6, pillWidth = Math.ceil((room.middleWidth.get(node.name) || 120) + 24);
          const pill = chartSvg('rect', { class: 'pill', x: node.x + node.w + 8, y: node.y + node.h / 2 - pillHeight / 2, width: pillWidth, height: pillHeight, rx: Math.min(16, pillHeight / 2) });
          pill.setAttribute('data-w', pillWidth);
          nodeLayer.appendChild(pill);
        }
        const label = chartSvg('text', {
          class: 'lab' + (isSource || inPill ? '' : ' halo'), 'text-anchor': isSource ? 'end' : 'start',
          x: labelX, y: node.y + node.h / 2,
        });
        if (rows.length === 1) label.setAttribute('dy', '.35em');
        rows.forEach((row, at) => label.appendChild(chartSvg('tspan', rows.length === 1 ? {} : { x: labelX, dy: at === 0 ? (0.35 - 0.6 * (rows.length - 1)) + 'em' : '1.2em' }, row)));   // (a long name in lines, centred on the node)
        label.appendChild(chartSvg('tspan', { class: 'v', dx: 8 }, Math.round(node.total * 100) / 100 + ''));
        if (!isSource) sources.forEach((source, index) => {
          const amount = node.in.reduce((sum, link) => sum + (share[index].get(link) || 0), 0);
          if (amount > 0.0001) { const guess = node.in.some(link => estimated[index].has(link)); const tail = chartSvg('tspan', { class: 'amt ' + colourOf(source) + (guess ? ' is-estimate' : ''), dx: 10 }, (guess ? '≈+' : '+') + formatChartNumber(amount)); tail.setAttribute('data-s', index + 1); label.appendChild(tail); }
        });
        nodeLayer.appendChild(label);
      });
      svg.appendChild(bandLayer); svg.appendChild(traceLayer); svg.appendChild(nodeLayer);
      el.appendChild(svg);
      const said = document.createElement('ul');   // (the flows as words for screen readers; the drawing is hidden from them)
      said.className = 'sr-only';
      said.setAttribute('data-fx-runtime', '');
      flows.forEach(flow => { const item = document.createElement('li'); item.textContent = flow.from + ' to ' + flow.to + ': ' + flow.value; said.appendChild(item); });
      el.appendChild(said);
    },
    /** The slide comes on screen: the bands wipe in from the left (or stand finished with Back or less motion). */
    enter(el, scene, info) {
      chartInstant(el, info);
      el.classList.remove('is-drawing', 'is-done');
      void el.offsetWidth;
      el.classList.add(info.showEndState || info.reduced ? 'is-done' : 'is-drawing');
    },
    /** A click: the share of the next source is traced from its node to the outcomes; the others fade back, the totals stay. */
    step(el, step, scene, info) {
      chartInstant(el, info);
      const count = sankeySources(sankeyFlows(el.getAttribute('data-flows'))).length;
      const now = step <= 0 ? 0 : Math.min(step, count);
      el.classList.toggle('is-tracing', now > 0);
      el.querySelectorAll('.trace, .amt').forEach(part => part.classList.toggle('is-on', Number(part.getAttribute('data-s')) === now));
      el.querySelectorAll('.nd').forEach(rect => rect.classList.toggle('is-hit', (rect.getAttribute('data-hit') || '').split(' ').includes(String(now))));
      el.querySelectorAll('.pill').forEach(pill => {   // a label pill grows to hold the amount a click adds after the words (round 30B)
        let wide = 0;
        try { const label = pill.nextElementSibling, box = label.getBBox(), pillX = Number(pill.getAttribute('x')); wide = box.width > 0 ? box.x + box.width + 12 - pillX : 0; } catch (error) { wide = 0; }
        pill.setAttribute('width', Math.max(Number(pill.getAttribute('data-w')), Math.ceil(wide)));
      });
    },
    /** A still copy before the first click: all bands, nothing traced. */
    first(el) {
      el.classList.add('fx-live', 'fx-first');
      this.enter(el, null, { showEndState: true, reduced: true });
      this.step(el, 0, null, { showEndState: true, reduced: true });
    },
    /** A still copy (print, handout): the bands drawn and the last source traced, as the talk ends. */
    still(el) {
      el.classList.add('fx-live');
      this.enter(el, null, { showEndState: true, reduced: true });
      this.step(el, Infinity, null, { showEndState: true, reduced: true });
    },
    /** The slide goes: back to the start. */
    leave(el) {
      el.classList.remove('is-drawing', 'is-done', 'is-instant', 'is-tracing');
      el.querySelectorAll('.is-on, .is-hit').forEach(part => part.classList.remove('is-on', 'is-hit'));
    },
  });

  /* ---- fx-decision: a question, its alternatives one per click, then the chosen branch opens; a breadcrumb shows the path ---- */
  /** The branch li that follows the node `li`: the one marked data-chosen, or its only child; with the click that picks it (and lets it open). */
  function decisionNext(li) {
    const kids = Array.from(li.querySelectorAll(':scope > ul > li'));
    const chosen = kids.find(kid => kid.hasAttribute('data-chosen')) || (kids.length === 1 ? kids[0] : null);
    if (!chosen) return null;
    const marker = Array.from(li.children).find(child => child.matches('[data-reveal-step]') && child.tagName !== 'UL');
    return { chosen, kids, pick: marker && chosen.hasAttribute('data-chosen') ? revealStepOf(marker) : revealStepOf(chosen) };
  }
  /** The nodes on the path at click `step` (Infinity: the whole path to the end). */
  function decisionPath(el, step) {
    const path = [];
    let li = el.querySelector('.fx-decision-tree > li');
    while (li) {
      path.push(chartText(li.querySelector(':scope > .node')));
      const next = decisionNext(li);
      if (!next || next.pick > step || revealStepOf(next.chosen) > step) break;
      li = next.chosen;
    }
    return path;
  }
  effects.push({
    name: 'decision',
    selector: '.fx-decision',
    cue: 'cue.fx.decision',
    canvasDrawing: true,   // the editor's canvas shows its drawing (a still copy's run-time parts) around the written texts
    canvasFlags: ['fx-dec-tight'],   // the class its build puts on the element itself (the canvas copies it too, see editorFxDrawings)
    /** Makes the breadcrumb: the whole path to the end (the end state). */
    build(el) {
      el.classList.toggle('fx-dec-tight', !!el.querySelector('.fx-decision-tree > li > ul > li:nth-child(4)'));   // (four alternatives or more: tighter; no :has())
      el.querySelectorAll('.fx-decision-tree ul').forEach(list => {
        list.classList.toggle('fx-dec-picked', !!list.querySelector(':scope > li[data-chosen]'));   // (the alternatives not taken lose their outcomes while presenting)
        list.classList.add('fx-dec-open');   // (a copy that never gets a click, such as the outgoing slide of a transition preview, shows every line)
      });
      const crumbs = chartPart('ol', 'fx-decision-path');
      decisionPath(el, Infinity).forEach(text => { const crumb = document.createElement('li'); crumb.textContent = text; crumbs.appendChild(crumb); });
      el.insertBefore(crumbs, el.firstChild);
    },
    /** The slide comes on screen: with Back or less motion nothing travels. */
    enter(el, scene, info) { chartInstant(el, info); },
    /** A click: the alternatives appear one by one (the slide's own click items); the click that picks lets the chosen one open, the others step back. */
    step(el, step, scene, info) {
      chartInstant(el, info);
      el.querySelectorAll('.fx-decision-tree ul').forEach(list => {   // (the short line before a list shows once one of its alternatives has come)
        list.classList.toggle('fx-dec-open', Array.from(list.children).some(item => item.hasAttribute('data-reveal-step') && revealStepOf(item) <= step));
      });
      el.querySelectorAll('.fx-decision-tree li').forEach(li => {
        const next = decisionNext(li);
        if (!next) return;
        const picked = next.pick <= step;
        next.kids.forEach(kid => {
          kid.classList.toggle('is-chosen', picked && kid === next.chosen && kid.hasAttribute('data-chosen'));
          kid.classList.toggle('is-passed', picked && kid !== next.chosen && next.kids.length > 1);
        });
        if (next.kids.length) next.kids[0].parentElement.classList.toggle('fx-dec-path', picked && next.chosen.hasAttribute('data-chosen'));   // (its line out of the question is part of the chosen path)
      });
      const crumbs = el.querySelector(':scope > .fx-decision-path');
      if (!crumbs) return;
      const path = decisionPath(el, step);
      while (crumbs.children.length > path.length) crumbs.lastChild.remove();
      path.forEach((text, index) => {
        let crumb = crumbs.children[index];
        if (!crumb) { crumb = document.createElement('li'); crumbs.appendChild(crumb); }
        if (crumb.textContent !== text) crumb.textContent = text;
      });
      Array.from(crumbs.children).forEach((crumb, index) => crumb.classList.toggle('is-last', index === path.length - 1));
    },
    /** A still copy before the first click: the question alone. */
    first(el) {
      el.classList.add('fx-live', 'fx-first');
      this.step(el, 0, null, { showEndState: true, reduced: true });
    },
    /** A still copy (print, handout): the chosen path open and the others stepped back, as the talk ends. */
    still(el) {
      el.classList.add('fx-live');
      this.step(el, Infinity, null, { showEndState: true, reduced: true });
    },
    /** The slide goes: back to the start. */
    leave(el) {
      el.classList.remove('is-instant');
      el.querySelectorAll('.is-chosen, .is-passed, .fx-dec-path').forEach(part => part.classList.remove('is-chosen', 'is-passed', 'fx-dec-path'));
    },
  });

