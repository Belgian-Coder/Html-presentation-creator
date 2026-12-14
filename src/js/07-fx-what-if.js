//@ Effects: what-if (a safe formula reader, the slider and presets, linked measures and a small chart).
//@ uses: clamp, hapticTick, motion, parseWrittenNumber, documentDecimalMark, numberGroupMark, formatWrittenNumber, chartText, chartSvg, svgTextMeters, ui, percentText, effects, effectSend, chartInstant, effectTriggers, revealStepOf, chartPart, slideText, markSlideText (from 03-helpers, 05-sync, 05b-numbers, 07-chart-helpers, 07-components-charts, 04-texts, 07-effects-registry, 04b-languages)
//@ where: shared
  /* ---- Layouts what-if and uncertainty chart: a tiny safe formula reader and two chart effects ----
     The what-if reads its model from data-model ("price = 10..50 step 5 base 20; revenue = price * (1000 - 15 * price)"); the formulas are
     read by formulaParse below, a small parser for numbers, names, + - × ÷ and brackets that never runs the text as code.
     Neither effect uses a timer: the motion is CSS, and the one live part, the slider, is a plain input that stops with the slide. */
  /** The pieces of a formula: numbers, names and the signs + − × ÷ ( ); null when anything else is written (or it is over 400 letters). */
  function formulaTokens(text) {
    const source = String(text);
    if (source.length > 400) return null;
    const tokens = [], piece = /\s*(?:(\d+(?:\.\d+)?|\.\d+)|([A-Za-z_][A-Za-z0-9_]*)|([-+*/()−–×÷]))/y;
    let at = 0;
    while (at < source.length && /\S/.test(source.slice(at))) {
      piece.lastIndex = at;
      const found = piece.exec(source);
      if (!found) return null;
      at = piece.lastIndex;
      if (found[1] !== undefined) tokens.push({ type: 'number', value: Number(found[1]) });
      else if (found[2] !== undefined) tokens.push({ type: 'name', name: found[2].toLowerCase() });
      else tokens.push({ type: 'sign', sign: ({ '−': '-', '–': '-', '×': '*', '÷': '/' })[found[3]] || found[3] });
    }
    return tokens;
  }
  /** A formula as { tree, names } (names: the names it uses), or null when it is not a formula (a missing bracket, two signs in a row, too many brackets inside each other). */
  function formulaParse(text) {
    const tokens = formulaTokens(text);
    if (!tokens || !tokens.length) return null;
    const names = new Set();
    let at = 0, depth = 0;
    const isSign = (token, signs) => !!token && token.type === 'sign' && signs.includes(token.sign);
    function sum() {
      let left = product();
      while (left && isSign(tokens[at], ['+', '-'])) {
        const sign = tokens[at++].sign, right = product();
        left = right ? { op: sign, left, right } : null;
      }
      return left;
    }
    function product() {
      let left = signed();
      while (left && isSign(tokens[at], ['*', '/'])) {
        const sign = tokens[at++].sign, right = signed();
        left = right ? { op: sign, left, right } : null;
      }
      return left;
    }
    function signed() {
      if (isSign(tokens[at], ['+', '-'])) {
        const sign = tokens[at++].sign, inner = signed();
        return inner && sign === '-' ? { op: 'neg', left: inner } : inner;
      }
      return atom();
    }
    function atom() {
      const token = tokens[at++];
      if (!token) return null;
      if (token.type === 'number') return { op: 'number', value: token.value };
      if (token.type === 'name') { names.add(token.name); return { op: 'name', name: token.name }; }
      if (isSign(token, ['('])) {
        if (++depth > 30) return null;
        const inner = sum();
        depth--;
        if (!inner || !isSign(tokens[at], [')'])) return null;
        at++;
        return inner;
      }
      return null;
    }
    const tree = sum();
    return tree && at === tokens.length ? { tree, names } : null;
  }
  /** The value of a parsed formula (a Map of name to number); NaN where a name has no value or something divides by zero. */
  function formulaRun(node, values) {
    switch (node.op) {
      case 'number': return node.value;
      case 'name': return values.has(node.name) ? values.get(node.name) : NaN;
      case 'neg': return -formulaRun(node.left, values);
      case '+': return formulaRun(node.left, values) + formulaRun(node.right, values);
      case '-': return formulaRun(node.left, values) - formulaRun(node.right, values);
      case '*': return formulaRun(node.left, values) * formulaRun(node.right, values);
      default: {
        const divisor = formulaRun(node.right, values);
        return divisor === 0 ? NaN : formulaRun(node.left, values) / divisor;
      }
    }
  }

  /* ---- fx-what-if: one slider (or the presets) drives linked measures and a small chart; the baseline stays in view ---- */
  /** The number of decimals a value needs (at most 2): 12.5 gives 1, 700 gives 0. */
  function whatIfDecimals(value) {
    if (!Number.isFinite(value) || Math.abs(value) >= 1e15) return 0;
    const text = String(Math.round(value * 100) / 100), dot = text.indexOf('.');
    return dot < 0 || /e/i.test(text) ? 0 : text.length - dot - 1;
  }
  /** The slider of a model: from lo to hi in `count` equal steps (index 0 to count); the baseline's index. */
  function whatIfSlider(name, lo, hi, step, base) {
    if (lo > hi) [lo, hi] = [hi, lo];
    if (hi === lo) hi = lo + 1;
    const span = hi - lo;
    if (!(step > 0)) {   // (no step written: about twenty places, a round number)
      const raw = span / 20, power = Math.pow(10, Math.floor(Math.log10(raw))), part = raw / power;
      step = (part <= 1 ? 1 : part <= 2 ? 2 : part <= 5 ? 5 : 10) * power;
    }
    if (span / step > 1000) step = span / 1000;   // (never more than a thousand places)
    const count = Math.max(1, Math.ceil(span / step - 1e-9));   // (the last step may be shorter: the range always ends at its end value, never past it)
    const places = value => { const text = String(value), cut = /e-(\d+)$/.exec(text), dot = text.indexOf('.'); return cut ? Number(cut[1]) : dot < 0 ? 0 : text.length - dot - 1; };
    const digits = Math.min(10, Math.max(places(step), places(lo)));   // (a place is lo + n steps, rounded to the decimals they have: -0.3 + 3 x 0.1 is 0, not 5e-17)
    const at = index => (index >= count ? hi : Number((lo + index * step).toFixed(digits)));
    const nearest = value => {   // (the place closest to a value; the short last step makes the guess from the step size a place off)
      const guess = clamp(Math.round((value - lo) / step), 0, count);
      return [guess - 1, guess, guess + 1].filter(index => index >= 0 && index <= count).reduce((best, index) => (Math.abs(at(index) - value) < Math.abs(at(best) - value) ? index : best), guess);
    };
    const baseIndex = base === undefined ? Math.round(count / 2) : nearest(base);
    return { name, lo, step, count, baseIndex, at, hi, indexOf: nearest };
  }
  /** The model of a what-if: { slider, measures: [{ name, tree }], problems: [{ kind: line | slider | unknown, line, name }] } (see the comment above formulaTokens). */
  function whatIfModel(text) {
    const model = { slider: null, measures: [], problems: [] }, known = new Set();
    const NUMBER = '[-\\u2212]?(?:\\d+(?:\\.\\d+)?|\\.\\d+)', number = word => Number(String(word).replace('−', '-'));
    const range = new RegExp('^(' + NUMBER + ')\\s*\\.\\.\\s*(' + NUMBER + ')(?:\\s+step\\s+(' + NUMBER + '))?(?:\\s+base\\s+(' + NUMBER + '))?$', 'i');
    String(text || '').slice(0, 4000).split(/[;\n]+/).forEach(piece => {
      const line = piece.trim();
      if (!line) return;
      const made = /^([A-Za-z_][A-Za-z0-9_]*)\s*=\s*([^]+)$/.exec(line);
      if (!made || known.has(made[1].toLowerCase())) { model.problems.push({ kind: 'line', line }); return; }
      const name = made[1].toLowerCase(), rest = made[2].trim(), ranged = range.exec(rest);
      if (ranged) {
        if (model.slider) { model.problems.push({ kind: 'slider', line }); return; }
        if (ranged.slice(1, 5).some(word => word !== undefined && !(Math.abs(number(word)) <= 1e15))) { model.problems.push({ kind: 'line', line }); return; }   // (numbers beyond a quadrillion are not a slider)
        model.slider = whatIfSlider(name, number(ranged[1]), number(ranged[2]), ranged[3] === undefined ? 0 : number(ranged[3]), ranged[4] === undefined ? undefined : number(ranged[4]));
        known.add(name);
        return;
      }
      const formula = formulaParse(rest);
      if (!formula) { model.problems.push({ kind: 'line', line }); return; }
      const missing = Array.from(formula.names).find(used => !known.has(used));
      if (missing) { model.problems.push({ kind: 'unknown', line, name: missing }); return; }
      model.measures.push({ name, tree: formula.tree });
      known.add(name);
    });
    return model;
  }
  /** Every place of the slider worked through the model: Map(name -> numbers by index, NaN where there is no number). */
  function whatIfSeries(model) {
    const series = new Map(model.measures.map(measure => [measure.name, []]));
    if (!model.slider) return series;
    for (let index = 0; index <= model.slider.count; index++) {
      const values = new Map([[model.slider.name, model.slider.at(index)]]);
      model.measures.forEach(measure => {
        const result = formulaRun(measure.tree, values);
        values.set(measure.name, Number.isFinite(result) ? result : NaN);
        series.get(measure.name).push(Number.isFinite(result) ? result : NaN);
      });
    }
    return series;
  }
  /** How a written number looks ("€12,000", "3.5 %", "700"): { format(value, decimals, plus), decimals, ok } writes other numbers the same way. */
  function whatIfLook(written) {
    const text = String(written || '').trim(), parsed = parseWrittenNumber(text);
    const split = /^([^\d\-‐-–−.,]*)([\s\S]*?\d)([^\d]*)$/.exec(text);
    const prefix = split ? split[1] : '', suffix = split ? split[3] : '';
    let mark = parsed.ok ? parsed.mark : documentDecimalMark(), group = parsed.ok ? parsed.group : '';
    // (a number written the English way in a language with a decimal comma: shown as that language writes it, like the delta beside it)
    if (parsed.ok && mark === '.' && documentDecimalMark() === ',') { mark = ','; group = group ? numberGroupMark() : ''; }
    return {
      ok: parsed.ok, decimals: parsed.ok ? parsed.decimals : 0, value: parsed.value,
      format(value, decimals, plus) {
        if (!Number.isFinite(value)) return '–';
        if (Math.abs(value) >= 1e15) {   // (a quadrillion and more: compact, 1.23e15, so it never runs out of its box)
          const [mantissa, exponent] = Math.abs(value).toExponential(2).split('e');
          return (value < 0 ? '−' : plus ? '+' : '') + prefix + mantissa.replace(/\.?0+$/, '').replace('.', mark) + 'e' + Number(exponent) + suffix;
        }
        const factor = Math.pow(10, decimals), rounded = Math.round(Math.abs(value) * factor) / factor;
        const sign = rounded === 0 ? '' : value < 0 ? '−' : plus ? '+' : '';
        return sign + prefix + formatWrittenNumber(rounded, { decimals, mark, group }) + suffix;
      },
    };
  }
  /** What a what-if holds: its model, the written slider line, the measure items (name, label, written number) and the presets (label, written value). */
  function whatIfParts(el) {
    const model = whatIfModel(el.getAttribute('data-model'));
    const row = el.querySelector(':scope > .wi-input');
    const items = Array.from(el.querySelectorAll(':scope > ul > li')).map((item, index) => ({
      item, label: chartText(item.querySelector('b')), written: item.querySelector(':scope > span:not([data-fx-runtime])'),
      name: String(item.getAttribute('data-var') || (model.measures[index] ? model.measures[index].name : '')).toLowerCase(),
    }));
    const presets = Array.from(el.querySelectorAll(':scope > ol > li')).map(item => ({ item, label: chartText(item.querySelector('b')), text: chartText(item.querySelector('span')) }));
    return { model, row, rowLabel: row ? chartText(row.querySelector('b')) : '', rowWritten: row ? row.querySelector(':scope > span:not([data-fx-runtime])') : null, items, presets };
  }
  /** A new run-time part of a what-if (never saved; unlike chartPart it is not hidden from screen readers: the buttons and numbers are for them too). */
  function whatIfPart(tag, className) {
    const part = document.createElement(tag);
    part.className = className;
    part.setAttribute('data-fx-runtime', '');
    return part;
  }
  /** Measures the words of a chart label in the font of an SVG text of this class inside `el` (the page's own font): { width(words) }; where nothing can be measured, an estimate from the letters. */
  function chartLabelMeasure(el, className) {
    const svg = chartSvg('svg', { width: 1000, height: 40 });
    svg.setAttribute('style', 'position: absolute; visibility: hidden; pointer-events: none');
    svg.setAttribute('data-fx-runtime', '');
    const text = chartSvg('text', { class: className });
    svg.appendChild(text);
    const [measure] = svgTextMeters(el, svg, [text]);
    return { width: words => measure(words) * 1.04 || String(words).length * 11.5 };
  }
  /** The value range of a what-if chart: from `bottom` to `top` with 8% room on each side (a flat line gets 1 above and below first). */
  function whatIfRange(bottom, top) {
    let low = bottom, high = top;
    if (high - low < 1e-9) { low -= 1; high += 1; }
    const room = (high - low) * 0.08;
    return { low: low - room, high: high + room };
  }
  /** The svg path of a what-if curve: `values` at the slider places 0 to `count` (at most about 60 points), placed by `x(index)` and `y(value)`; a place with no number lifts the pen. */
  function whatIfCurvePath(values, count, x, y) {
    const every = Math.max(1, Math.ceil(count / 60)), points = [];
    for (let index = 0; index <= count; index += every) points.push(index);
    if (points[points.length - 1] !== count) points.push(count);
    let path = '', pen = false;
    points.forEach(index => {
      if (!Number.isFinite(values[index])) { pen = false; return; }
      path += (pen ? ' L' : ' M') + x(index).toFixed(1) + ' ' + y(values[index]).toFixed(1);
      pen = true;
    });
    return path.trim();
  }
  /** The chart of a what-if: the chosen measure over the whole slider with the baseline marked, and the moving "now" marker. Returns { figure, move(index, words) }.
      `rows` = { measure: { look, decimals, label, name }, input: { look, decimals, label } }. */
  function whatIfChart(el, model, series, rows) {
    const slider = model.slider, values = series.get(rows.measure.name) || [], finite = values.filter(Number.isFinite);
    const WIDTH = 600, HEIGHT = 310, TOP = 34, BOTTOM = HEIGHT - 66;
    const figure = whatIfPart('figure', 'wi-chart');
    const caption = whatIfPart('figcaption', '');
    caption.textContent = slideText('whatif.chartTitle', { measure: rows.measure.label, input: rows.input.label });   // ("Length of the talk (Seconds per slide)": the same in every language)
    figure.appendChild(markSlideText(caption));
    const svg = chartSvg('svg', { viewBox: '0 0 ' + WIDTH + ' ' + HEIGHT, class: 'wi-svg', 'aria-hidden': 'true' });
    figure.appendChild(svg);
    if (!finite.length) return { figure, move() {} };
    const topValue = Math.max(...finite), bottomValue = Math.min(...finite), { low, high } = whatIfRange(bottomValue, topValue);
    const highText = rows.measure.look.format(topValue, rows.measure.decimals), lowText = rows.measure.look.format(bottomValue, rows.measure.decimals);
    const baseText = slideText('whatif.baseMark') + ' ' + rows.input.look.format(slider.at(slider.baseIndex), rows.input.decimals);
    const measure = chartLabelMeasure(el, 'wi-lab');   // (the left margin and the room of the baseline note are measured, not guessed)
    const left = Math.ceil(Math.max(measure.width(highText), measure.width(lowText))) + 16, baseWidth = measure.width(baseText);
    const x = index => left + 12 + (index / slider.count) * (WIDTH - left - 24);
    const y = value => TOP + (high - value) / (high - low) * (BOTTOM - TOP);
    const line = (cls, x1, y1, x2, y2) => svg.appendChild(chartSvg('line', { class: cls, x1, y1, x2, y2 }));
    const label = (cls, px, py, anchor, words) => svg.appendChild(chartSvg('text', { class: 'wi-lab ' + cls, x: px, y: py, 'text-anchor': anchor }, words));
    line('wi-axis', left, BOTTOM, WIDTH, BOTTOM);
    if (low < 0 && high > 0) line('wi-axis', left, y(0), WIDTH, y(0));
    svg.appendChild(chartSvg('path', { class: 'wi-curve', d: whatIfCurvePath(values, slider.count, x, y) }));
    label('', left - 10, TOP + 6, 'end', highText);
    label('', left - 10, BOTTOM - 4, 'end', lowText);
    label('', x(0), BOTTOM + 26, 'start', rows.input.look.format(slider.at(0), rows.input.decimals));
    label('', x(slider.count), BOTTOM + 26, 'end', rows.input.look.format(slider.at(slider.count), rows.input.decimals));
    const baseX = x(slider.baseIndex), baseValue = values[slider.baseIndex];
    line('wi-base-line', baseX, TOP - 10, baseX, BOTTOM);
    if (Number.isFinite(baseValue)) svg.appendChild(chartSvg('circle', { class: 'wi-base-dot', cx: baseX, cy: y(baseValue), r: 8 }));
    label('', clamp(baseX, left + baseWidth / 2, WIDTH - baseWidth / 2), HEIGHT - 6, 'middle', baseText);
    const nowLine = svg.appendChild(chartSvg('line', { class: 'wi-now-line', x1: baseX, y1: TOP - 10, x2: baseX, y2: BOTTOM }));
    const nowDot = svg.appendChild(chartSvg('circle', { class: 'wi-now-dot', cx: baseX, cy: Number.isFinite(baseValue) ? y(baseValue) : BOTTOM, r: 10 }));
    const nowLab = svg.appendChild(chartSvg('text', { class: 'wi-lab is-strong wi-now-lab', x: baseX, y: TOP - 14, 'text-anchor': 'middle' }, ''));
    return {
      figure,
      /** The marker at slider place `index`; `words` is the number written beside it. */
      move(index, words) {
        const value = values[index], px = x(index), known = Number.isFinite(value), half = String(words).length * 5.8 + 4;
        nowLine.setAttribute('x1', px); nowLine.setAttribute('x2', px);
        nowLine.setAttribute('y1', known ? y(value) : TOP - 10);   // (from the dot down: not through the number above it)
        nowDot.setAttribute('cx', px);
        nowDot.setAttribute('cy', known ? y(value) : BOTTOM);
        nowDot.style.display = known ? '' : 'none';
        const labelX = clamp(px, left + half, WIDTH - half), beside = known && labelX !== px, below = known && !beside && y(value) < TOP + 6;   // (pushed sideways it would sit on the curve: beside the dot instead, away from the edge)
        const toLeft = px > WIDTH / 2;
        nowLab.setAttribute('text-anchor', beside ? (toLeft ? 'end' : 'start') : 'middle');
        nowLab.setAttribute('x', beside ? px + (toLeft ? -20 : 20) : labelX);   // (at the right end: above and left of the dot, clear of the dot and the line that comes in)
        nowLab.setAttribute('y', beside ? (toLeft ? Math.max(18, y(value) - 16) : y(value) + 6) : below ? y(value) + 36 : known ? Math.max(18, y(value) - 18) : TOP - 14);
        nowLab.textContent = words;
      },
    };
  }
  /** What the written numbers of a what-if say against what the model gives, and how each number is written:
      { parts, series, input: { label, look, decimals }, measures: [{ entry, name, label, values, look, decimals }], checks: [{ item, label, look, value, written, fixed }] }.
      A written number that is not the model's baseline value is marked fixed: the slide shows the model's (the Element tab says so). */
  function whatIfChecks(el) {
    const parts = whatIfParts(el), slider = parts.model.slider, series = whatIfSeries(parts.model), checks = [];
    const inputLook = whatIfLook(parts.rowWritten ? chartText(parts.rowWritten) : '');
    const input = { label: parts.rowLabel, look: inputLook, decimals: slider ? Math.max(inputLook.ok ? inputLook.decimals : 0, whatIfDecimals(slider.step), whatIfDecimals(slider.lo), whatIfDecimals(slider.hi)) : 0 };
    const measures = parts.items.filter(entry => series.has(entry.name) && entry.written).map(entry => {
      const values = series.get(entry.name), look = whatIfLook(chartText(entry.written));
      return { entry, name: entry.name, label: entry.label, values, look, decimals: look.ok ? look.decimals : whatIfDecimals(slider ? values[slider.baseIndex] : 0) };
    });
    if (!slider) return { parts, series, input, measures, checks };
    const check = (item, label, written, value) => {
      const look = whatIfLook(written ? chartText(written) : '');
      const fixed = !look.ok || !Number.isFinite(value) || Math.abs(look.value - value) > 0.5 * Math.pow(10, -look.decimals) + 1e-9;
      checks.push({ item, label, look, value, written: written ? chartText(written) : '', fixed });
    };
    if (parts.row) check(parts.row, parts.rowLabel, parts.rowWritten, slider.at(slider.baseIndex));
    parts.items.forEach(entry => { if (series.has(entry.name)) check(entry.item, entry.label, entry.written, series.get(entry.name)[slider.baseIndex]); });
    return { parts, series, input, measures, checks };
  }
  /** A value as it is shown, rounded to `decimals` places (an amount too big to round stays as it is). */
  function whatIfShownValue(value, decimals) {
    if (!Number.isFinite(value) || Math.abs(value) >= 1e15) return value;
    const factor = Math.pow(10, decimals || 0);
    return Math.round(value * factor) / factor;
  }
  /** Shows slider place `index` of a what-if: the numbers, the change from the baseline, the chart's marker, the slider and the buttons. */
  function whatIfShow(el, index) {
    const wi = el._wi;
    if (!wi) return;
    const at = clamp(Math.round(index), 0, wi.slider.count), base = wi.slider.baseIndex;
    wi.index = at;
    wi.liveInput.textContent = wi.inputLook.format(wi.slider.at(at), wi.inputDecimals);
    wi.shown.forEach(entry => {
      const value = whatIfShownValue(entry.values[at], entry.decimals), start = whatIfShownValue(entry.values[base], entry.decimals);   // (the change is the one between the numbers on show: 5 min to 0 min is −5 min, −100%)
      entry.live.textContent = entry.look.format(value, entry.decimals);
      entry.delta.replaceChildren(document.createTextNode(slideText('whatif.base', { value: entry.look.format(start, entry.decimals) })));
      entry.delta.classList.remove('is-up', 'is-down');
      if (at === base || !Number.isFinite(value) || !Number.isFinite(start)) return;
      const change = value - start, percent = start === 0 ? '' : ' (' + (change < 0 ? '−' : '+') + percentText(String(Math.round(Math.abs(change / start) * 1000) / 10).replace('.', documentDecimalMark())) + ')';
      const sign = document.createElement('b');
      sign.textContent = entry.look.format(change, entry.decimals, true) + percent;
      entry.delta.append(' · ', sign);
      entry.delta.classList.add(change < 0 ? 'is-down' : change > 0 ? 'is-up' : 'is-same');
    });
    const text = wi.inputLook.format(wi.slider.at(at), wi.inputDecimals);
    wi.range.value = at;
    wi.range.style.setProperty('--wi-fill', (at / wi.slider.count) * 100 + '%');   // (the filled part of the track, css)
    wi.range.setAttribute('aria-valuetext', text);
    wi.reset.disabled = at === base;
    wi.chips.forEach(chip => { if (!chip.button) return; chip.button.classList.toggle('is-on', chip.index === at); chip.button.setAttribute('aria-pressed', chip.index === at ? 'true' : 'false'); });
    if (wi.chart && wi.chartEntry) wi.chart.move(at, wi.chartEntry.look.format(wi.chartEntry.values[at], wi.chartEntry.decimals));
    el.classList.toggle('is-base', at === base);
  }
  const WHAT_IF_SEND_MS = 50;   // the least time between two messages to the other window while the slider is dragged
  const WHAT_IF_SNAP_PX = 6;   // a finger's slider snaps to a preset within this many screen px of it (never more, so every other place stays in reach)
  /** Slider place `index` as a finger leaves it: the nearest preset place of `presets` when it is at most `radius` places away, else `index` itself. */
  function whatIfSnap(index, presets, radius) {
    let best = index, gap = radius + 1;
    presets.forEach(place => { const away = Math.abs(place - index); if (place >= 0 && away <= radius && away < gap) { best = place; gap = away; } });
    return best;
  }
  /** How many slider places a finger's snap reaches on a track `trackPx` screen px long with `count` steps: those within WHAT_IF_SNAP_PX (0 when one place is wider than that). */
  function whatIfSnapRadius(trackPx, count) { return trackPx > 0 && count > 0 ? Math.floor(WHAT_IF_SNAP_PX * count / trackPx) : 0; }
  /** A short pop of a preset's button as a finger lands on it (none with reduced motion). */
  function whatIfPop(button) {
    if (!button || motion.reduced) return;
    button.classList.remove('is-snap');
    void button.offsetWidth;
    button.classList.add('is-snap');
    setTimeout(() => button.classList.remove('is-snap'), 300);
  }
  /** Adds the what-if controls: the slider with −, + and Reset after the input row, and one chip per preset; gives { controls, less, more, reset, range, chips, chipBox }. */
  function whatIfControls(el, parts) {
    const slider = parts.model.slider;
    // the slider (an input of its own: the arrow keys, Home and End work there, the clicker's other keys still go to the slides), − and +, Reset
    const controls = whatIfPart('div', 'wi-controls');
    const makeButton = (className, words, name) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = className;
      button.textContent = words;
      if (name) button.setAttribute('aria-label', name);
      return button;
    };
    const less = makeButton('wi-step', '−', slideText('whatif.less')), more = makeButton('wi-step', '+', slideText('whatif.more')), reset = makeButton('wi-reset', slideText('whatif.reset'), '');
    reset.title = slideText('whatif.resetTip');
    [less, more, reset].forEach(markSlideText);   // (the words are the slides' language: they say so when the stage keeps the original's)
    const range = document.createElement('input');
    range.type = 'range';
    range.min = '0'; range.max = String(slider.count); range.step = '1'; range.value = String(slider.baseIndex);
    range.setAttribute('aria-label', parts.rowLabel || slider.name);
    controls.append(less, range, more, reset);
    parts.row.after(controls);
    const chips = [];
    const chipBox = parts.presets.length ? whatIfPart('div', 'wi-chips') : null;
    parts.presets.forEach(preset => {
      const button = document.createElement('button'), name = document.createElement('b'), value = document.createElement('span');
      button.type = 'button';
      name.textContent = preset.label;
      value.textContent = preset.text;
      button.append(name, value);
      const parsed = parseWrittenNumber(preset.text);
      if (!parsed.ok) { chips.push({ button: null, index: -1 }); return; }   // (a preset that is not a number, "n/a", gets no button: it would mean 0; the Element tab says so)
      chipBox.appendChild(button);
      chips.push({ button, index: slider.indexOf(parsed.value) });
    });
    if (chipBox) (el.querySelector(':scope > ol') || el.lastElementChild).after(chipBox);
    return { controls, less, more, reset, range, chips, chipBox };
  }
  /** Takes the focus off a control of the what-if `el` (a click gives the keys back to the slides): inside a modal layer (the phone's full-screen slide) the layer keeps it, never the page behind. */
  function whatIfLetGo(el) {
    const active = document.activeElement;
    if (!active || active === el || !el.contains(active)) return;
    const layer = el.closest('[aria-modal="true"]');
    if (layer && layer.hasAttribute('tabindex')) layer.focus({ preventScroll: true, focusVisible: false });
    if (document.activeElement === active && active.blur) active.blur();
  }
  /** A finger on the slider `range` of what-if `wi` (round 245): the slider follows it along its own line, a turned slide's down the screen too (the browser's own drag does
      not follow a turned slider), snapped to a preset close by; `move(index)` shows each place (the slider already stands there), `done()` ends it. A mouse and the keys keep the slider's own way, place by place. */
  function whatIfFinger(wi, range, move, done) {
    const placeAt = touch => {
      const box = range.getBoundingClientRect(), down = box.height > box.width, length = down ? box.height : box.width;
      const part = length ? ((down ? touch.clientY - box.top : touch.clientX - box.left) / length) : 0;
      return wi.snap(Math.round(clamp(part, 0, 1) * wi.slider.count), length);
    };
    const follow = event => {
      if (event.touches.length !== 1 || (event.type === 'touchmove' && !wi.touch)) return;
      if (event.cancelable) event.preventDefault();   // (the finger is the slider's: no pan, no click after it)
      if (event.type === 'touchstart') { wi.touch = true; wi.landed = wi.index; }
      const index = placeAt(event.touches[0]);
      if (index === wi.index && event.type === 'touchmove') return;
      range.value = index;
      move(index);
    };
    range.addEventListener('touchstart', follow, { passive: false });
    range.addEventListener('touchmove', follow, { passive: false });
    ['touchend', 'touchcancel'].forEach(type => range.addEventListener(type, () => { if (!wi.touch) return; wi.touch = false; done(); range.blur(); }));
  }
  /** Keeps the clicks and the keys of the slider and the buttons in `boxes` from moving the slides (PageDown, PageUp and the others still go to the slides). */
  function whatIfKeys(boxes, range) {
    boxes.forEach(box => {
      ['pointerdown', 'mousedown', 'dblclick'].forEach(type => box.addEventListener(type, event => event.stopPropagation()));   // (a drag here is no click of the slide)
      box.addEventListener('keydown', event => {
        const onSlider = event.target === range && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key);
        const onButton = event.target.tagName === 'BUTTON' && (event.key === ' ' || event.key === 'Enter');
        if (onSlider || onButton) event.stopPropagation();   // (these keys are the control's; PageDown, PageUp and the others still go to the slides)
        else if (event.key === 'Escape') event.target.blur();
      });
    });
  }
  effects.push({
    name: 'what-if',
    selector: '.fx-what-if',
    cue: 'cue.fx.whatif',
    canvasDrawing: true,   // the editor's canvas shows its drawing (a still copy's run-time parts: the numbers at the baseline and the chart) around the written texts
    /** Reads the model and adds the run-time parts: the live numbers beside the written ones, the change from the baseline, the slider with −, + and Reset, one button per preset, and the chart. */
    build(el) {
      el._wi = null;
      const { parts, series, input, measures, checks } = whatIfChecks(el), slider = parts.model.slider;
      [parts.row].concat(parts.items.map(entry => entry.item)).forEach(item => { if (item) item.classList.remove('is-fixed', 'has-live'); });
      if (!slider || !parts.row || !parts.rowWritten) return;
      checks.forEach(item => { if (item.fixed) item.item.classList.add('is-fixed'); });
      const inputLook = input.look, inputDecimals = input.decimals;
      const liveInput = whatIfPart('span', 'wi-live');
      parts.rowWritten.after(liveInput);
      parts.row.classList.add('has-live');
      const shown = measures.map(measure => {
        const live = whatIfPart('span', 'wi-live'), delta = markSlideText(whatIfPart('i', 'wi-delta'));
        measure.entry.written.after(live);
        measure.entry.item.classList.add('has-live');
        measure.entry.item.appendChild(delta);
        return Object.assign({ live, delta }, measure);
      });
      const { controls, less, more, reset, range, chips, chipBox } = whatIfControls(el, parts);
      const chartEntry = shown.find(entry => entry.name === String(el.getAttribute('data-chart') || '').toLowerCase()) || shown[0] || null;
      let chart = null;
      if (chartEntry) {
        chart = whatIfChart(el, parts.model, series, { measure: chartEntry, input });
        (el.querySelector(':scope > ul') || parts.row).after(chart.figure);
      }
      const wi = el._wi = { slider, shown, inputLook, inputDecimals, liveInput, range, reset, chips, chart, chartEntry, index: slider.baseIndex, sentAt: 0 };
      /** The slider as words for another view (the phone's): its label, its value text and its limits. */
      wi.describe = () => ({ label: range.getAttribute('aria-label') || '', text: range.getAttribute('aria-valuetext') || '', min: range.min, max: range.max, step: range.step, value: range.value });
      /** Moves the slider to `value` as a finger would (the numbers follow). */
      wi.set = (value, done) => { range.value = value; range.dispatchEvent(new Event('input', { bubbles: true })); if (done) range.dispatchEvent(new Event('change', { bubbles: true })); };
      /** A finger's slider place, snapped to a preset close by (`trackPx`: the length of that slider on screen). */
      wi.snap = (index, trackPx) => whatIfSnap(Number(index), chips.map(chip => (chip.button ? chip.index : -1)), whatIfSnapRadius(trackPx, slider.count));
      /** A finger moved the slider to `index`: landing on a preset ticks and pops its button once; gives that preset's place among presets() (-1 when it landed on none or was there already). */
      wi.land = index => {
        const on = chips.filter(chip => chip.button), at = on.findIndex(chip => chip.index === Number(index));
        if (at < 0 || wi.landed === Number(index)) { if (at < 0) wi.landed = null; return -1; }
        wi.landed = Number(index);
        hapticTick();
        whatIfPop(on[at].button);
        return at;
      };
      /** The preset buttons as plain data for another view: each one's words, whether it is on, and how to press it. */
      wi.presets = () => chips.filter(chip => chip.button).map(chip => ({ text: Array.from(chip.button.children, child => child.textContent).join(' '), on: chip.button.getAttribute('aria-pressed') === 'true', press: () => chip.button.click() }));
      // every change tells the other window (at most every WHAT_IF_SEND_MS while dragging, and always at the end)
      const tell = force => {
        const now = performance.now();
        if (force || now - wi.sentAt >= WHAT_IF_SEND_MS) { wi.sentAt = now; effectSend(el, { i: wi.index }); }
      };
      const go = (index, force) => { whatIfShow(el, index); tell(force); };
      range.addEventListener('input', () => go(Number(range.value), false));
      range.addEventListener('change', () => tell(true));
      whatIfFinger(wi, range, index => { range.dispatchEvent(new Event('input', { bubbles: true })); wi.land(index); }, () => range.dispatchEvent(new Event('change', { bubbles: true })));   // (as the browser's own drag: the words and the other window follow)
      const press = (button, work) => button.addEventListener('click', event => { work(); if (event.detail > 0) button.blur(); });   // (a mouse click gives the keys back to the slides)
      press(less, () => go(wi.index - 1, true));
      press(more, () => go(wi.index + 1, true));
      press(reset, () => go(slider.baseIndex, true));
      chips.forEach(chip => { if (chip.button) press(chip.button, () => go(chip.index, true)); });
      range.addEventListener('pointerup', () => range.blur());
      whatIfKeys([controls, chipBox].filter(Boolean), range);
      whatIfShow(el, slider.baseIndex);
    },
    /** The slide comes on screen: back at the baseline (with Back or less motion nothing travels). */
    enter(el, scene, info) {
      chartInstant(el, info);
      if (el._wi) whatIfShow(el, el._wi.slider.baseIndex);
    },
    /** A click: the slider goes to the preset of that click (the baseline before the first one). */
    step(el, step, scene, info) {
      const wi = el._wi;
      chartInstant(el, info);
      if (!wi) return;
      let last = -1;
      effectTriggers(el).forEach((marker, at) => { if (revealStepOf(marker) <= step) last = at; });
      whatIfShow(el, last >= 0 && wi.chips[last] && wi.chips[last].index >= 0 ? wi.chips[last].index : wi.slider.baseIndex);
      whatIfLetGo(el);   // (the keys belong to the slides again)
    },
    /** A click: the preset it set and the numbers it gives ("With demos. Seconds per slide: 45 s. Length of the talk: 19.5 min."). */
    spoken(el) {
      const wi = el._wi;
      if (!wi) return '';
      const chip = wi.chips.find(item => item.button && item.index === wi.index), label = item => item ? item.textContent.trim() : '';
      const rows = [[el.querySelector('.wi-input > b'), wi.liveInput.textContent]].concat(wi.shown.map(entry => [entry.entry.item.querySelector('b'), entry.live.textContent]));
      return [chip ? label(chip.button.querySelector('b')) + '.' : ''].concat(rows.filter(([name]) => label(name)).map(([name, value]) => labelValue(label(name), value) + '.')).filter(Boolean).join(' ');
    },
    /** The state before the first click for a still copy (Save slides as pictures: At the start): the baseline, with its controls. */
    first(el) {
      el.classList.add('fx-live', 'fx-first');
      if (el._wi) whatIfShow(el, el._wi.slider.baseIndex);
    },
    /** A still copy (print, handout): the slider at the preset of the last click, as the talk ends. */
    still(el) {
      el.classList.add('fx-live');
      this.step(el, Infinity, null, { showEndState: true, reduced: true });
    },
    /** The other window moved the slider. */
    message(el, data) {
      if (el._wi && data && Number.isFinite(data.i)) whatIfShow(el, data.i);
    },
    /** The slide goes: back to the baseline. */
    leave(el) {
      el.classList.remove('is-instant');
      if (el._wi) whatIfShow(el, el._wi.slider.baseIndex);
      whatIfLetGo(el);
    },
  });

