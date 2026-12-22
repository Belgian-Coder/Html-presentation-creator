//@ Effects: interval chart (dots with interval bars on one scale and a reference line). Ends the EFFECTS block.
//@ uses: clamp, parseWrittenNumber, chartText, ui, effects, chartInstant, revealStepOf, formatChartNumber, chartLocal, chartPart, chartLabelMeasure (from 03-helpers, 05b-numbers, 07-chart-helpers, 04-texts, 07-effects-registry, 07-fx-what-if)
//@ where: shared
  /* ---- fx-interval: dots with interval bars (estimate, low, high) on one scale and a reference line; one group of rows per click ---- */
  /** The rows of an interval chart: { item, group (a heading line), label, step, estimate, low, high } with each number as { text, value, ok }. */
  function intervalRows(el) {
    const cell = span => {
      const text = span ? chartText(span) : '', parsed = parseWrittenNumber(text);
      return { text, value: parsed.value, ok: parsed.ok };
    };
    return Array.from(el.querySelectorAll(':scope > ul > li:not([data-fx-runtime])')).map(item => {
      const spans = Array.from(item.querySelectorAll(':scope > span:not([data-fx-runtime])'));
      return { item, group: item.classList.contains('group'), label: chartText(item.querySelector(':scope > b')), step: revealStepOf(item), estimate: cell(spans[0]), low: cell(spans[1]), high: cell(spans[2]) };
    });
  }
  /** The reference line of an interval chart: { value, label } or null (none written, or not a number). */
  function intervalReference(el) {
    const written = String(el.getAttribute('data-reference') || '').trim(), parsed = parseWrittenNumber(written);
    return written && parsed.ok ? { value: parsed.value, label: String(el.getAttribute('data-reference-label') || '').trim() } : null;
  }
  /** The ends of a row's bar ({ from, to }): the interval, stretched to the estimate when that lies outside it; null with no interval. */
  function intervalSpan(row) {
    if (row.group || !row.low.ok || !row.high.ok) return null;
    const ends = [row.low.value, row.high.value].concat(row.estimate.ok ? [row.estimate.value] : []);
    return { from: Math.min(...ends), to: Math.max(...ends) };
  }
  /** What is wrong with the rows, as ui messages: an estimate outside its interval, a number missing or unreadable. */
  function intervalProblems(el) {
    const found = [];
    intervalRows(el).forEach(row => {
      if (row.group) return;
      if (!row.estimate.ok && !(row.low.ok && row.high.ok)) { found.push(ui('fx.set.intervalNoNumber', { label: row.label })); return; }
      if (row.estimate.ok && row.low.ok && row.high.ok && (row.estimate.value < Math.min(row.low.value, row.high.value) || row.estimate.value > Math.max(row.low.value, row.high.value))) {
        found.push(ui('fx.set.intervalOutside', { label: row.label, estimate: row.estimate.text, low: row.low.text, high: row.high.text }));
      }
    });
    return found;
  }
  /** A shared axis for `values`: { lo, hi, ticks } at round numbers, about `target` of them. */
  function intervalAxis(values, target) {
    values = values.filter(Number.isFinite);
    if (!values.length) return { lo: 0, hi: 1, ticks: [0, 1] };
    let min = Math.min(...values), max = Math.max(...values);
    if (!(max > min)) { const pad = Math.max(1, Math.abs(min) * 1e-6); min -= pad; max += pad; }   // (equal values: room around them, in proportion for huge numbers)
    const raw = (max - min) / Math.max(2, target - 1), power = Math.pow(10, Math.floor(Math.log10(raw))), part = raw / power;
    const step = (part <= 1 ? 1 : part <= 2 ? 2 : part <= 2.5 ? 2.5 : part <= 5 ? 5 : 10) * power;
    if (!(step > 0) || !Number.isFinite(step) || !Number.isSafeInteger(Math.floor(min / step)) || !Number.isSafeInteger(Math.ceil(max / step)) || Math.ceil(max / step) - Math.floor(min / step) > 200) return { lo: min, hi: max, ticks: [min, max] };   // (never a loop that does not end)
    const ticks = [];
    for (let at = Math.floor(min / step + 1e-9); at <= Math.ceil(max / step - 1e-9); at++) ticks.push(Number((at * step).toPrecision(12)));
    return { lo: ticks[0], hi: ticks[ticks.length - 1], ticks };
  }
  /** A number for an axis or a row: at most two decimals, the deck's decimal mark, a real minus sign. */
  function intervalNumber(value) { return chartLocal(formatChartNumber(value)).replace('-', '−'); }
  effects.push({
    name: 'interval',
    selector: '.fx-interval',
    cue: 'cue.fx.interval',
    canvasDrawing: true,   // the editor's canvas shows the dots, bars, reference line and axis (a still copy's run-time parts) next to the written numbers
    canvasFlags: ['fx-iv-dense', 'fx-iv-tight'],   // (the classes its build puts on the element itself: smaller rows for many rows)
    /** Draws a track in every row (the reference line, the interval bar and the dot) on one axis, and the axis with its numbers under the rows. */
    build(el) {
      const rows = intervalRows(el), list = el.querySelector(':scope > ul'), reference = intervalReference(el);
      el.classList.toggle('fx-iv-dense', rows.length >= 8);
      el.classList.toggle('fx-iv-tight', rows.length >= 11);
      const values = [];
      rows.forEach(row => {
        if (row.group) return;
        const span = intervalSpan(row);
        if (span) values.push(span.from, span.to);
        if (row.estimate.ok) values.push(row.estimate.value);
      });
      if (reference) values.push(reference.value);
      if (!list || !values.length) return;
      // the room the axis numbers need, measured: about as many ticks as fit the track beside the labels and numbers
      const labels = chartLabelMeasure(el, 'iv-measure'), ticksMeasure = chartLabelMeasure(el, 'iv-tick');
      const widestLabel = Math.min(380, Math.max(80, ...rows.map(row => labels.width(row.label)))) + 26;
      const widestNumbers = Math.max(...rows.map(row => row.group ? 0 : (row.estimate.text.length * 17 + 22) + ((row.low.text.length + row.high.text.length) * 14 + 56)));
      const trackWidth = Math.max(300, 1280 - widestLabel - widestNumbers - 48);
      const tickWidth = Math.max(ticksMeasure.width(intervalNumber(Math.min(...values))), ticksMeasure.width(intervalNumber(Math.max(...values)))) + 36;
      const axis = intervalAxis(values, clamp(Math.floor(trackWidth / tickWidth), 2, 7));
      const at = value => (value - axis.lo) / (axis.hi - axis.lo);
      const tones = ['accent', 'teal', 'rose', 'violet'], steps = [];
      let inGroup = 0, lastStep = null;
      rows.forEach(row => {
        if (!steps.includes(row.step)) steps.push(row.step);
        inGroup = row.step === lastStep ? inGroup + 1 : 0;
        lastStep = row.step;
        const refStyle = reference ? '--r:' + at(reference.value).toFixed(4) + ';' : '';
        const track = chartPart('div', 'iv-track', '--iv-tone: var(--color-' + tones[steps.indexOf(row.step) % tones.length] + '); --j:' + inGroup + ';' + refStyle);
        if (reference) track.appendChild(chartPart('i', 'iv-ref'));
        const span = intervalSpan(row);
        if (span) {
          const from = at(span.from), width = at(span.to) - from;
          const bar = chartPart('i', 'iv-bar', '--a:' + from.toFixed(4) + '; --w:' + width.toFixed(4) + '; --org:' + (width > 0 && row.estimate.ok ? ((at(row.estimate.value) - from) / width * 100).toFixed(1) : 50) + '%');
          track.appendChild(bar);
        }
        if (row.estimate.ok) track.appendChild(chartPart('i', 'iv-dot', '--e:' + at(row.estimate.value).toFixed(4)));
        row.item.appendChild(track);
      });
      const axisItem = chartPart('li', 'iv-axis'), axisTrack = chartPart('div', 'iv-track', reference ? '--r:' + at(reference.value).toFixed(4) : '');
      if (reference) {
        axisTrack.appendChild(chartPart('i', 'iv-ref'));
        if (reference.label) {
          const name = chartPart('i', 'iv-ref-name');
          const place = at(reference.value);
          name.textContent = reference.label;
          name.style.setProperty('--shift', place < 0.12 ? '0%' : place > 0.88 ? '-100%' : '-50%');
          axisTrack.appendChild(name);
        }
      }
      axis.ticks.forEach(tick => {
        const mark = chartPart('i', 'iv-tick', '--t:' + at(tick).toFixed(4));
        mark.textContent = intervalNumber(tick);
        axisTrack.appendChild(mark);
      });
      axisItem.appendChild(axisTrack);
      list.appendChild(axisItem);
    },
    /** The slide comes on screen: with Back or less motion nothing travels. */
    enter(el, scene, info) { chartInstant(el, info); },
    /** A click: the group of that click is the one lit (its rows get a soft background). */
    step(el, step, scene, info) {
      chartInstant(el, info);
      intervalRows(el).forEach(row => row.item.classList.toggle('is-now', step > 0 && row.step === step));
    },
    /** A still copy before the first click (Save slides as pictures: At the start): only the axis and the reference line. */
    first(el) {
      el.classList.add('fx-live', 'fx-first');
      this.step(el, 0, null, { showEndState: true, reduced: true });
    },
    /** The slide goes: nothing lit. */
    leave(el) {
      el.classList.remove('is-instant');
      el.querySelectorAll('.is-now').forEach(item => item.classList.remove('is-now'));
    },
  });

  /* ==== EFFECTS END ==== */

