//@ Effects: waterfall and small multiples.
//@ uses: chartText, parseWrittenNumber, revealStepOf, wheelRgbOf, wheelContrast, effects, chartNumberText, chartPart, chartScopedStyle, chartInstant, chartNiceMax, chartSvg, formatChartNumber, chartLocal, chartCompactLocal (from 07-chart-helpers, 05b-numbers, 03-helpers, 07-fx-audience, 07-effects-registry)
//@ where: shared
  /* ---- Four chart layouts (waterfall, small multiples, sankey, decision tree) ----
     Each one draws its run-time parts (data-fx-runtime) from the written list, in its end state (a still copy and the editor's
     canvas show that); the live slide hides what a click shows and reveals it one click at a time (step). Nothing runs on a timer:
     the motion is CSS, started by classes, so nothing is left to stop when the slide goes. */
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
  /** The number of a waterfall bar counts up in step with its bar's growth: a run-time copy stands in for the written one, which stays as typed. */
  function waterfallCount(item, bar) {
    const shown = item.querySelector('.fx-waterfall-sum') || item.querySelector('span');
    const growth = bar.getAnimations().find(animation => animation.transitionProperty === 'transform');
    if (!shown || !growth) return;
    const copy = chartPart('span', 'fx-waterfall-count'), text = shown.textContent;
    shown.after(copy);
    item.classList.add('is-counting');
    chartCounter.run(copy, text, growth, writtenDecimalSign(text.replace(/[^\d.,]/g, '')), () => { copy.remove(); item.classList.remove('is-counting'); });
  }
  effects.push({
    name: 'waterfall',
    measures: true,   // (a still copy is laid out while it is built, whileLaidOut)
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
        const money = wrong && /^\s*[-+\u2010-\u2013\u2212\uFE63\uFF0D]?\s*([€$£¥]\s?)?[-+\u2010-\u2013\u2212]?\d[\d.,\s\u00a0\u202f]*?(\s?(?:k|K|M|bn|mn|mln|mld|Md)?\.?\s?[€$£¥%]?)\s*$/.exec(written.textContent) || [];   // (its €, k€ or % stays)
        shown.textContent = wrong ? (row.to < 0 ? '\u2212' : '') + (money[1] || '') + chartNumberText(Math.abs(row.to), grouped ? 4 : 5) + (money[2] || '') : written.textContent.replace(/^(\s*)[-\u2010\u2011\u2013\uFE63\uFF0D]/, '$1\u2212');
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
    /** A click: the bars up to this step stand, the newest one glows (its number counts up as it grows) and its explanation shows. */
    step(el, step, scene, info) {
      chartInstant(el, info);
      const rows = waterfallRows(el);
      const shown = rows.filter(row => row.step <= step);
      const now = shown.length ? shown[shown.length - 1] : null;
      const nowBar = now && el.querySelector('.bar[data-i="' + rows.indexOf(now) + '"]'), counts = nowBar && !nowBar.classList.contains('is-on') && !el.classList.contains('is-instant') && !isCalmMotion();
      rows.forEach((row, index) => {
        const on = row.step <= step;
        if (!on || (counts && row === now)) row.item.querySelectorAll('.fx-waterfall-count').forEach(copy => chartCounter.stop(copy));   // (Back during a count, then Next: never two numbers)
        el.querySelectorAll('[data-i="' + index + '"]').forEach(part => {
          part.classList.toggle('is-on', on);
          if (part.classList.contains('bar')) part.classList.toggle('is-now', row === now);
        });
        row.item.classList.toggle('is-now', row === now);
      });
      if (counts) waterfallCount(now.item, nowBar);
    },
    /** A still copy before the first click (Save slides as pictures: At the start): only the start bar. */
    first(el) {
      el.classList.add('fx-live', 'fx-first');
      this.step(el, 0, null, { showEndState: true, reduced: true });
    },
    /** The slide goes: back to the empty start. */
    leave(el) {
      el.classList.remove('is-instant');
      el.querySelectorAll('.fx-waterfall-count').forEach(copy => chartCounter.stop(copy));
      el.querySelectorAll('.is-on, .is-now').forEach(part => part.classList.remove('is-on', 'is-now'));
    },
  });

  /* ---- fx-multiples: small multiples (4 to 6 mini line or bar charts on one shared scale); each click lights up the same period in all ---- */
  /** The values of a list written with ", ": "1 200" and "42 %" stay whole, "15 18" are two; without a comma every space separates. */
  function commaPieces(raw) {
    if (!/,\s+/.test(raw)) return raw.split(/\s+/);
    const list = raw.replace(/(?:\s*,)+$/, '');   // (closing commas are no values)
    return (list ? list.split(/\s*,\s+/) : []).flatMap(piece => (/^[^\s:=][^:=]*[:=]\s*(?:[-\u2010-\u2015\u2212\u00b7\u2022?_]+|n\/?a|null|none|gap)$/i.test(piece) || /^(?:[^:=]*[:=]\s*)?(?:[$\u20ac\u00a3\u00a5~\u2248<>(]\s?|[^\d\s:=+\-\u2212]+)?[-+\u2212]?(?:\d{1,3}(?:\s\d{3})+|\d+)(?:[.,]\d+)?(?:\s?(?!(?:n\/?a|null|none|gap)$)[^\d\s\-\u2010-\u2015\u2212\u00b7\u2022?_]+)?$/.test(piece) ? [piece] : piece.split(/\s+/)));
  }
  /** One panel's numbers by period: { tokens, values } with one place for every period; a blank period stays a gap ('' and null) and never
      shifts the numbers after it. Written as "12 15 18", "12; 15; 18", "12, 15, 18", with a dash or an empty place for a gap ("12 – 18",
      "12; ; 18"), or keyed by the period ("Jan: 12; Mar: 18" leaves February blank). Words with no number in them (a unit) are left out. */
  function multiplesCells(text, labels) {
    const raw = String(text || '').trim(), tokens = [], values = [];
    const dotted = !raw.includes(';') && /\d\s+[\u00b7\u2022]\s+[\d\u00b7\u2022]/.test(raw);   // ("30 · 28 · 31": the dots between the numbers separate them)
    const parts = raw ? (raw.includes(';') ? raw.split(/\s*;\s*/) : dotted ? raw.split(/\s*[\u00b7\u2022]\s*/) : commaPieces(raw)) : [];   // (a list with ", " keeps "1 200" and "42 %" whole)
    if (raw.includes(';') || dotted) while (parts.length && !parts[parts.length - 1]) parts.pop();   // (a closing semicolon is no gap: "12; 15;" is two periods)
    const known = (labels || []).map(label => label.toLowerCase());
    let at = 0;
    parts.forEach(part => {
      let word = part.trim(), place = at;
      const keyed = /^([^:=]+?)\s*[:=]\s*(.*)$/.exec(word), found = keyed ? known.indexOf(keyed[1].trim().toLowerCase()) : -1;
      if (keyed && found >= 0) { place = found; word = keyed[2].trim(); }
      else if (/^[^\s:=][^:=]*[:=]\s*(?:[-\u2010-\u2015\u2212\u00b7\u2022?_]+|n\/?a|null|none|gap)$/i.test(word)) word = keyed[2].trim();   // ("Feb: -" is a gap in its turn, whatever its name)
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
    canvasFlags: ['fx-mul-many', 'fx-mul-two', 'fx-mul-four'],   // the classes its build puts on the element itself (the canvas copies them too, see editorFxDrawings)
    /** Draws a plot inside every panel (lines or bars on the same scale for all), plus a band, a dot and a value for each period. */
    build(el) {
      const panels = multiplesPanels(el);
      const periods = el.querySelectorAll(':scope > ol > li').length;
      const panelList = el.querySelector(':scope > ul');
      el.classList.toggle('fx-mul-many', periods >= 9);   // (the CSS makes everything smaller for nine periods or more; no :has())
      el.classList.toggle('fx-mul-two', !!panelList && (panelList.children.length === 2 || panelList.children.length === 4));   // (two columns)
      el.classList.toggle('fx-mul-four', !!panelList && panelList.children.length > 6);   // (seven panels or more: four columns of lower panels)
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
        plot.lastChild.textContent = chartLocal(formatChartNumber(high));
        plot.appendChild(chartPart('i', 'tick base', ''));
        plot.lastChild.textContent = chartLocal(formatChartNumber(low));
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
          value.textContent = count > 8 && panel.tokens[index] && panel.tokens[index].length > 5 ? chartCompactLocal(panel.values[index]) : panel.tokens[index];   // (many periods: a long number is shortened, 12.3k)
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

