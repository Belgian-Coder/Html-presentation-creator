//@ Effects: what-if (slider and formula) and interval chart. Ends the EFFECTS block.
//@ uses: clamp, parseWrittenNumber, documentDecimalMark, formatWrittenNumber, chartText, chartSvg, svgTextMeters, ui, percentText, effects, effectSend, chartInstant, effectTriggers, revealStepOf, formatChartNumber, chartPart (from 03-helpers, 05b-numbers, 07-chart-helpers, 07-components-charts, 04-texts, 07-effects-registry)
//@ where: shared
  /* ---- Layouts what-if and uncertainty chart (round 33A): a tiny safe formula reader and two chart effects ----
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
    const mark = parsed.ok ? parsed.mark : documentDecimalMark(), group = parsed.ok ? parsed.group : '';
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
  /** The chart of a what-if: the chosen measure over the whole slider with the baseline marked, and the moving "now" marker. Returns { figure, move(index, words) }.
      `rows` = { measure: { look, decimals, label, name }, input: { look, decimals, label } }. */
  function whatIfChart(el, model, series, rows) {
    const slider = model.slider, values = series.get(rows.measure.name) || [], finite = values.filter(Number.isFinite);
    const WIDTH = 600, HEIGHT = 310, TOP = 34, BOTTOM = HEIGHT - 66;
    const figure = whatIfPart('figure', 'wi-chart');
    const caption = whatIfPart('figcaption', '');
    caption.textContent = ui('fx.whatif.chartTitle', { measure: rows.measure.label, input: rows.input.label });
    figure.appendChild(caption);
    const svg = chartSvg('svg', { viewBox: '0 0 ' + WIDTH + ' ' + HEIGHT, class: 'wi-svg', 'aria-hidden': 'true' });
    figure.appendChild(svg);
    if (!finite.length) return { figure, move() {} };
    const topValue = Math.max(...finite), bottomValue = Math.min(...finite);
    let low = bottomValue, high = topValue;
    if (high - low < 1e-9) { low -= 1; high += 1; }
    const room = (high - low) * 0.08;
    low -= room; high += room;
    const highText = rows.measure.look.format(topValue, rows.measure.decimals), lowText = rows.measure.look.format(bottomValue, rows.measure.decimals);
    const baseText = ui('fx.whatif.baseMark') + ' ' + rows.input.look.format(slider.at(slider.baseIndex), rows.input.decimals);
    const measure = chartLabelMeasure(el, 'wi-lab');   // (the left margin and the room of the baseline note are measured, not guessed)
    const left = Math.ceil(Math.max(measure.width(highText), measure.width(lowText))) + 16, baseWidth = measure.width(baseText);
    const x = index => left + 12 + (index / slider.count) * (WIDTH - left - 24);
    const y = value => TOP + (high - value) / (high - low) * (BOTTOM - TOP);
    const line = (cls, x1, y1, x2, y2) => svg.appendChild(chartSvg('line', { class: cls, x1, y1, x2, y2 }));
    const label = (cls, px, py, anchor, words) => svg.appendChild(chartSvg('text', { class: 'wi-lab ' + cls, x: px, y: py, 'text-anchor': anchor }, words));
    line('wi-axis', left, BOTTOM, WIDTH, BOTTOM);
    if (low < 0 && high > 0) line('wi-axis', left, y(0), WIDTH, y(0));
    const every = Math.max(1, Math.ceil(slider.count / 60)), points = [];
    for (let index = 0; index <= slider.count; index += every) points.push(index);
    if (points[points.length - 1] !== slider.count) points.push(slider.count);
    let path = '', pen = false;
    points.forEach(index => {   // (a place with no number lifts the pen)
      if (!Number.isFinite(values[index])) { pen = false; return; }
      path += (pen ? ' L' : ' M') + x(index).toFixed(1) + ' ' + y(values[index]).toFixed(1);
      pen = true;
    });
    svg.appendChild(chartSvg('path', { class: 'wi-curve', d: path.trim() }));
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
        nowLab.setAttribute('x', beside ? px + (toLeft ? -14 : 14) : labelX);
        nowLab.setAttribute('y', beside ? y(value) + 6 : below ? y(value) + 36 : known ? Math.max(18, y(value) - 18) : TOP - 14);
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
  /** Shows slider place `index` of a what-if: the numbers, the change from the baseline, the chart's marker, the slider and the buttons. */
  function whatIfShow(el, index) {
    const wi = el._wi;
    if (!wi) return;
    const at = clamp(Math.round(index), 0, wi.slider.count), base = wi.slider.baseIndex;
    wi.index = at;
    wi.liveInput.textContent = wi.inputLook.format(wi.slider.at(at), wi.inputDecimals);
    wi.shown.forEach(entry => {
      const value = entry.values[at], start = entry.values[base];
      entry.live.textContent = entry.look.format(value, entry.decimals);
      entry.delta.replaceChildren(document.createTextNode(ui('fx.whatif.base', { value: entry.look.format(start, entry.decimals) })));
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
    wi.range.setAttribute('aria-valuetext', text);
    wi.reset.disabled = at === base;
    wi.chips.forEach(chip => { if (!chip.button) return; chip.button.classList.toggle('is-on', chip.index === at); chip.button.setAttribute('aria-pressed', chip.index === at ? 'true' : 'false'); });
    if (wi.chart && wi.chartEntry) wi.chart.move(at, wi.chartEntry.look.format(wi.chartEntry.values[at], wi.chartEntry.decimals));
    el.classList.toggle('is-base', at === base);
  }
  const WHAT_IF_SEND_MS = 50;   // the least time between two messages to the other window while the slider is dragged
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
    const less = makeButton('wi-step', '−', ui('fx.whatif.less')), more = makeButton('wi-step', '+', ui('fx.whatif.more')), reset = makeButton('wi-reset', ui('fx.whatif.reset'), '');
    reset.title = ui('fx.whatif.resetTip');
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
        const live = whatIfPart('span', 'wi-live'), delta = whatIfPart('i', 'wi-delta');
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
      // every change tells the other window (at most every WHAT_IF_SEND_MS while dragging, and always at the end)
      const tell = force => {
        const now = performance.now();
        if (force || now - wi.sentAt >= WHAT_IF_SEND_MS) { wi.sentAt = now; effectSend(el, { i: wi.index }); }
      };
      const go = (index, force) => { whatIfShow(el, index); tell(force); };
      range.addEventListener('input', () => go(Number(range.value), false));
      range.addEventListener('change', () => tell(true));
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
      if (el.contains(document.activeElement) && document.activeElement.blur) document.activeElement.blur();   // (the keys belong to the slides again)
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
      if (el.contains(document.activeElement) && document.activeElement.blur) document.activeElement.blur();
    },
  });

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
    if (!(step > 0) || !Number.isFinite(step) || Math.ceil(max / step) - Math.floor(min / step) > 200) return { lo: min, hi: max, ticks: [min, max] };   // (never a loop that does not end)
    const ticks = [];
    for (let at = Math.floor(min / step + 1e-9); at <= Math.ceil(max / step - 1e-9); at++) ticks.push(Number((at * step).toPrecision(12)));
    return { lo: ticks[0], hi: ticks[ticks.length - 1], ticks };
  }
  /** A number for an axis or a row: at most two decimals, a real minus sign. */
  function intervalNumber(value) { return formatChartNumber(value).replace('-', '−'); }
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

