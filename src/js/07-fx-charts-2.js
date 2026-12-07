//@ Effects: gauge and line draw (number and chart effects; the line draw has story steps: a focus per click).
//@ uses: effects, clamp, parseWrittenNumber, percentText, setPlainText, revealStepOf, chartText, escapeHtml, countUpRange, countUpText, stopCountUp (from 07-effects-registry, 03-helpers, 05b-numbers, 05c-count-ups, 07-chart-helpers)
//@ where: shared
  /* ---- fx-gauge: a half-circle gauge; the needle swings, overshoots and settles while the colour zones fill ---- */
  effects.push({
    name: 'gauge',
    selector: '.fx-gauge',
    canvasDrawing: true,   // the editor's canvas shows its drawing (a still copy's run-time parts) around the written texts
    adjust: {
      min: 0, max: 100, step: 1,
      /** The written value. */
      read(el) {
        const number = el.querySelector('.fx-gauge-value b');
        return number ? Math.round(clamp(parseWrittenNumber(number.textContent).value, 0, 100)) : 0;
      },
      /** Writes the value into the written text. */
      write(el, value) {
        const number = el.querySelector('.fx-gauge-value b');
        if (!number) return;
        const text = String(Math.round(clamp(Number(value) || 0, 0, 100)));
        if (number.firstChild) number.firstChild.nodeValue = text; else number.appendChild(document.createTextNode(text));
      },
    },
    /** The state kept on the element. */
    state(el) {
      if (!el._fx) el._fx = { value: 0, raf: 0, started: false, needle: null, zones: [], valueNode: null, signature: '' };
      return el._fx;
    },
    /** One half-circle path (length 100, so a dash is a percentage of the dial). */
    arc(className) {
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', 'M 50 300 A 250 250 0 0 1 550 300');
      path.setAttribute('pathLength', '100');
      path.setAttribute('class', className);
      return path;
    },
    /** Builds the dial (three zones, needle, end numbers) and the counting copy of the value (the finished picture). */
    build(el) {
      const fx = this.state(el);
      this.stop(el);
      el.querySelectorAll(':scope > .fx-gauge-dial, :scope > .fx-gauge-readout').forEach(part => part.remove());
      fx.value = this.adjust.read(el);
      const svgNamespace = 'http://www.w3.org/2000/svg';
      const svg = document.createElementNS(svgNamespace, 'svg');
      svg.setAttribute('viewBox', '0 0 600 340');
      fx.zones = [];
      [[0, 33, 1], [34, 66, 2], [67, 100, 3]].forEach(([from, to, number]) => {
        const track = this.arc('fx-gauge-zone fx-gauge-z' + number);
        track.setAttribute('stroke-dasharray', (to - from) + ' 200');
        track.setAttribute('stroke-dashoffset', String(-from));
        svg.appendChild(track);
      });
      [[0, 33, 1], [34, 66, 2], [67, 100, 3]].forEach(([from, to, number]) => {
        const fill = this.arc('fx-gauge-fill fx-gauge-z' + number);
        fill.setAttribute('stroke-dashoffset', String(-from));
        svg.appendChild(fill);
        fx.zones.push({ node: fill, from, to });
      });
      [[50, '0'], [550, '100']].forEach(([x, text]) => {
        const tick = document.createElementNS(svgNamespace, 'text');
        tick.setAttribute('class', 'fx-gauge-tick');
        tick.setAttribute('x', String(x));
        tick.setAttribute('y', '334');
        tick.textContent = text;
        svg.appendChild(tick);
      });
      const needle = document.createElementNS(svgNamespace, 'g');
      needle.setAttribute('class', 'fx-gauge-needle');
      const blade = document.createElementNS(svgNamespace, 'path');
      blade.setAttribute('d', 'M 294 300 L 300 95 L 306 300 Z');
      needle.appendChild(blade);
      svg.appendChild(needle);
      const hub = document.createElementNS(svgNamespace, 'circle');
      hub.setAttribute('class', 'fx-gauge-hub');
      hub.setAttribute('cx', '300'); hub.setAttribute('cy', '300'); hub.setAttribute('r', '20');
      svg.appendChild(hub);
      const pin = document.createElementNS(svgNamespace, 'circle');
      pin.setAttribute('class', 'fx-gauge-pin');
      pin.setAttribute('cx', '300'); pin.setAttribute('cy', '300'); pin.setAttribute('r', '7');
      svg.appendChild(pin);
      const dial = document.createElement('div');
      dial.className = 'fx-gauge-dial';
      dial.setAttribute('data-fx-runtime', '');
      dial.setAttribute('aria-hidden', 'true');
      dial.appendChild(svg);
      el.appendChild(dial);
      fx.needle = needle;
      fx.valueNode = null;
      const written = el.querySelector('.fx-gauge-value');
      if (written) {
        const readout = written.cloneNode(true);
        readout.className = 'fx-gauge-readout';
        readout.setAttribute('data-fx-runtime', '');
        readout.setAttribute('aria-hidden', 'true');
        fx.valueNode = readout.querySelector('b');
        el.appendChild(readout);
      }
      fx.signature = String(fx.value);
      this.draw(el, fx.value, fx.value);
    },
    /** Draws one moment: the needle at `needleValue`, the arc filled up to it (never past the value), the number. */
    draw(el, needleValue, value) {
      const fx = this.state(el);
      if (!fx.needle) return;
      fx.needle.setAttribute('transform', 'rotate(' + (-90 + needleValue * 1.8) + ' 300 300)');
      const shown = Math.max(0, Math.min(needleValue, value));
      fx.zones.forEach(zone => zone.node.setAttribute('stroke-dasharray', clamp(shown - zone.from, 0, zone.to - zone.from) + ' 200'));
      if (fx.valueNode) setPlainText(fx.valueNode, String(Math.round(shown)));
    },
    /** Swings the needle: a smooth run past the value, then a small wobble back to it. */
    play(el, info) {
      const fx = this.state(el);
      fx.started = true;
      const value = fx.value;
      if (info.showEndState || info.reduced) { this.draw(el, value, value); return; }
      const over = Math.max(0, Math.min(8, value * 0.12, 104 - value));   // how far past the value it goes
      const delay = 250, duration = 2200;
      const began = performance.now();
      const tick = now => {
        const progress = (now - began - delay) / duration;
        if (progress >= 1) { this.draw(el, value, value); fx.raf = 0; return; }
        let needleValue = 0;
        if (progress > 0 && progress < 0.6) {
          needleValue = (value + over) * (0.5 - 0.5 * Math.cos(Math.PI * progress / 0.6));
        } else if (progress >= 0.6) {
          const settle = (progress - 0.6) / 0.4;
          needleValue = value + over * Math.pow(1 - settle, 2) * Math.cos(settle * Math.PI * 2);
        }
        this.draw(el, needleValue, value);
        fx.raf = requestAnimationFrame(tick);
      };
      fx.raf = requestAnimationFrame(tick);
    },
    /** Stops the swing. */
    stop(el) {
      const fx = this.state(el);
      if (fx.raf) cancelAnimationFrame(fx.raf);
      fx.raf = 0;
      fx.started = false;
    },
    /** Back to the start: needle at 0, empty arc, number 0. */
    rest(el) {
      this.stop(el);
      this.draw(el, 0, this.state(el).value);
    },
    /** The slide comes on screen: build again if the value was changed, start at 0. */
    enter(el) {
      if (this.state(el).signature !== String(this.adjust.read(el))) this.build(el);
      this.rest(el);
    },
    /** Click 1 swings the needle; step 0 puts it back to 0. */
    step(el, step, scene, info) {
      if (step < 1) { this.rest(el); return; }
      if (!this.state(el).started) this.play(el, info);
    },
    leave(el) { this.rest(el); },
    /** A still copy shows the needle on the value. */
    still(el) {
      if (!el.querySelector(':scope > .fx-gauge-dial')) this.build(el);
      const fx = this.state(el);
      this.stop(el);
      this.draw(el, fx.value, fx.value);
      el.querySelectorAll(':scope > .fx-gauge-readout').forEach(part => part.remove());   // the written number shows
    },
    /** A still copy before the first click: the needle at 0, an empty arc and the readout at 0 (as the live slide starts). */
    first(el) {
      if (!el.querySelector(':scope > .fx-gauge-dial')) this.build(el);
      this.rest(el);
      el.classList.add('fx-first');
    },
  });

  /* ---- fx-line-draw: a line chart that draws itself (glowing dot, the field under it opening with the line, callout bubbles) ----
     Story steps: an empty click item inside it with data-chart-focus="Mar-Jun" (a range of its categories), "Mar" (one point)
     or "all" (the whole chart again). On that click the chart glides (LINE_FOCUS_MS) to the focus with a point of context on
     each side, dims the rest, and a bubble at the focus end gives its value (and the change over a range; data-focus-text
     gives own words). A count-up on the slide with data-focus-number counts to the value at the focus end. step() is the
     one way in (applyCueState calls it): Back, a still copy and less motion set the state at once. */
  const LINE_FOCUS_MS = 600;
  /** A story step's focus on a chart with the category names `labels`: { all: true } for "all" (or nothing), { from, to } (indexes,
      from <= to) for "Mar-Jun" or "Mar", or null when it names no category. A whole name counts first (it may hold a dash:
      "2023-24"), then the text is cut at a dash, "..", "to", "tot", "à" or an arrow; a number from 1 counts when no name matches. */
  function lineFocusRange(text, labels) {
    const clean = value => String(value || '').replace(/\s+/g, ' ').trim().toLowerCase();
    const wanted = clean(text);
    if (!wanted || wanted === 'all') return { all: true };
    const names = labels.map(clean);
    const find = part => {
      const name = clean(part), at = names.indexOf(name);
      if (at >= 0 || !/^\d+$/.test(name)) return at;
      return Number(name) >= 1 && Number(name) <= names.length ? Number(name) - 1 : -1;
    };
    const whole = find(wanted);
    if (whole >= 0) return { from: whole, to: whole };
    const cut = /\s*(?:[-\u2010-\u2015\u2192]|\.\.)\s*|\s+(?:to|tot|à|bis)\s+/g;
    for (let found = cut.exec(wanted); found; found = cut.exec(wanted)) {
      const left = find(wanted.slice(0, found.index)), right = find(wanted.slice(found.index + found[0].length));
      if (left >= 0 && right >= 0) return { from: Math.min(left, right), to: Math.max(left, right) };
    }
    return null;
  }
  /** What the chart shows for a focus (`range` from lineFocusRange) on `count` points: focused, zoomed, the focus (from, to), the points
      in view (lo to hi: one point of context on each side, at least three) and its x range in point units (a, b; the whole chart is -0.5 to count - 0.5). */
  function lineFocusView(count, range) {
    if (!range || range.all || count < 2) return { focused: false, zoomed: false, from: 0, to: Math.max(0, count - 1), lo: 0, hi: Math.max(0, count - 1), a: -0.5, b: count - 0.5 };
    const from = Math.min(Math.max(0, range.from), count - 1), to = Math.min(Math.max(from, range.to), count - 1);
    let lo = Math.max(0, from - 1), hi = Math.min(count - 1, to + 1);
    if (hi - lo < 2) { hi = Math.min(count - 1, lo + 2); lo = Math.max(0, hi - 2); }
    return { focused: true, zoomed: lo > 0 || hi < count - 1, from, to, lo, hi, a: lo - 0.5, b: hi + 0.5 };
  }
  /** The story step on show at click `step`: the one of `steps` ({ step, ... }) with the highest click up to `step`, or null. */
  function lineFocusAt(steps, step) {
    let found = null;
    steps.forEach(entry => { if (entry.step > 0 && entry.step <= step && (!found || entry.step >= found.step)) found = entry; });
    return found;
  }
  /** The words of the focus bubble: the value at the focus end as written ("1,2 M€"), over a range with the change from its start ("58 (+87%)"). */
  function lineFocusNote(points, view) {
    const end = points[view.to], start = points[view.from];
    if (!end) return '';
    if (view.from === view.to || !start || !start.value) return end.text;
    const change = Math.round((end.value - start.value) / Math.abs(start.value) * 100);
    return end.text + ' (' + (change < 0 ? '\u2212' : '+') + percentText(Math.abs(change)) + ')';
  }

  let lineDrawCount = 0;   // makes the gradient name of each chart unique
  effects.push({
    name: 'line-draw',
    selector: '.fx-line-draw',
    cue: 'cue.fx.lineFocus',
    /** The state kept on the element. */
    state(el) {
      if (!el._fx) el._fx = { points: [], parts: null, width: 1280, base: 344, view: null, shown: null, raf: 0, numberRaf: 0, numberAt: null, lastStep: -1 };
      return el._fx;
    },
    /** The story steps: { step, focus, text } of the click items with data-chart-focus inside it. */
    focusSteps(el) {
      return Array.from(el.querySelectorAll('[data-chart-focus][data-reveal-step]')).map(item => ({ step: revealStepOf(item), focus: item.getAttribute('data-chart-focus') || '', text: item.getAttribute('data-focus-text') || '' }));
    },
    /** Reads the list (label, number, data-callout) and draws the chart as run-time SVG and HTML. */
    build(el) {
      const fx = this.state(el);
      this.stopGlide(el);
      fx.view = null; fx.shown = null; fx.numberAt = null; fx.lastStep = -1; fx.parts = null; fx.points = [];
      this.clearLabels(el);
      const width = 1280, height = 360, top = 84, base = height - 16;
      const points = Array.from(el.querySelectorAll(':scope > ul > li')).map(item => {
        const text = (item.querySelector('b') || item).textContent;
        return { value: parseWrittenNumber(text).value, text: text.trim(), label: chartText(item.querySelector('span')), callout: item.getAttribute('data-callout') || '', tip: chartText(item.querySelector('span')) + ': ' + text.trim() };
      });
      if (points.length < 2) return;
      const low = Math.min(0, ...points.map(point => point.value));
      let high = Math.max(...points.map(point => point.value)) * 1.08;
      if (high <= low) high = low + 1;
      const lengths = [0];
      points.forEach((point, index) => {
        point.x = (index + 0.5) * width / points.length;
        point.y = base - (point.value - low) / (high - low) * (base - top);
        if (index > 0) lengths.push(lengths[index - 1] + Math.hypot(point.x - points[index - 1].x, point.y - points[index - 1].y));
      });
      const total = lengths[lengths.length - 1] || 1;
      points.forEach((point, index) => { point.at = lengths[index] / total; });   // (its share of the line's length; the time the line, on the curve of css --ease-in-out, reaches it is cubicBezier(..., true))
      const line = 'M' + points.map(point => point.x.toFixed(1) + ' ' + point.y.toFixed(1)).join(' L');
      const area = line + ' L' + points[points.length - 1].x.toFixed(1) + ' ' + base + ' L' + points[0].x.toFixed(1) + ' ' + base + ' Z';
      const gradient = 'fx-line-draw-fill-' + (lineDrawCount++);
      let svg = '<svg viewBox="0 0 ' + width + ' ' + height + '" preserveAspectRatio="none"><defs><linearGradient id="' + gradient + '" x1="0" y1="0" x2="0" y2="1">'
        + '<stop class="stop-a" offset="0"/><stop class="stop-b" offset="1"/></linearGradient></defs>';
      for (let row = 1; row <= 3; row++) {
        const y = base - row * (base - top) / 3;
        svg += '<line class="grid" x1="0" x2="' + width + '" y1="' + y.toFixed(1) + '" y2="' + y.toFixed(1) + '"/>';
      }
      svg += '<line class="base" x1="0" x2="' + width + '" y1="' + base + '" y2="' + base + '"/>';
      svg += '<path class="area" d="' + area + '" fill="url(#' + gradient + ')"/>';
      svg += '<path class="area-focus" d="" fill="url(#' + gradient + ')"/>';
      svg += '<path class="line" d="' + line + '" pathLength="1"/>';
      svg += '<path class="line-focus" d=""/>';
      points.forEach((point, index) => {
        svg += '<circle class="pt' + (point.callout ? ' is-marked' : '') + '" cx="' + point.x.toFixed(1) + '" cy="' + point.y.toFixed(1) + '" r="' + (point.callout ? 9 : 6) + '" data-tip="' + escapeHtml(point.tip) + '" style="--at:' + cubicBezier(.5, 0, .2, 1, point.at, true).toFixed(3) + '"/>';
      });
      svg += '</svg>';
      const plot = document.createElement('div');
      plot.className = 'fx-line-draw-plot';
      plot.setAttribute('data-fx-runtime', '');
      plot.setAttribute('aria-hidden', 'true');
      plot.innerHTML = svg;
      const dot = document.createElement('div');
      dot.className = 'dot';
      dot.style.offsetPath = 'path("' + line + '")';
      plot.appendChild(dot);
      const callouts = [];
      points.forEach((point, index) => {
        if (!point.callout) return;
        const bubble = document.createElement('div');
        bubble.className = 'callout';
        bubble.style.cssText = 'top:' + (point.y - 4).toFixed(1) + 'px; --at:' + cubicBezier(.5, 0, .2, 1, point.at, true).toFixed(3);
        const label = document.createElement('span');
        label.textContent = point.callout;
        bubble.appendChild(label);
        plot.appendChild(bubble);
        callouts.push({ node: bubble, index, half: point.callout.length * 6.5 + 22 });   // (about half the bubble width: keeps it inside the chart)
      });
      const focusBubble = document.createElement('div');
      focusBubble.className = 'focus-callout';
      focusBubble.appendChild(document.createElement('span'));
      plot.appendChild(focusBubble);
      el.appendChild(plot);
      Object.assign(fx, { points, width, base, parts: { line: plot.querySelector('.line'), area: plot.querySelector('.area'), lineFocus: plot.querySelector('.line-focus'), areaFocus: plot.querySelector('.area-focus'),
        circles: Array.from(plot.querySelectorAll('.pt')), callouts, dot, focusBubble } });
      this.place(el, -0.5, points.length - 0.5);
    },
    /** Puts every part where the x range `a` to `b` (in point units) shows it: the line, area, points, bubbles, the dot's path and the labels under the chart. */
    place(el, a, b) {
      const fx = this.state(el), { points, parts, width, base } = fx;
      if (!parts) return;
      const xs = points.map((point, index) => (index - a) / (b - a) * width);
      const path = (from, to) => 'M' + points.slice(from, to + 1).map((point, k) => xs[from + k].toFixed(1) + ' ' + point.y.toFixed(1)).join(' L');
      const area = (from, to) => path(from, to) + ' L' + xs[to].toFixed(1) + ' ' + base + ' L' + xs[from].toFixed(1) + ' ' + base + ' Z';
      const last = points.length - 1, line = path(0, last);
      const shift = (x, half) => (x < half ? half - x : (x > width - half ? width - half - x : 0));
      parts.line.setAttribute('d', line);
      parts.area.setAttribute('d', area(0, last));
      parts.dot.style.offsetPath = 'path("' + line + '")';
      parts.circles.forEach((circle, index) => circle.setAttribute('cx', xs[index].toFixed(1)));
      parts.callouts.forEach(({ node, index, half }) => {
        node.style.left = xs[index].toFixed(1) + 'px';
        node.style.setProperty('--shift', shift(xs[index], half).toFixed(0) + 'px');
      });
      const view = fx.view;
      if (view && view.focused) {
        parts.lineFocus.setAttribute('d', view.to > view.from ? path(view.from, view.to) : '');
        parts.areaFocus.setAttribute('d', view.to > view.from ? area(view.from, view.to) : '');
        const bubble = parts.focusBubble, words = bubble.firstChild.textContent;
        bubble.style.left = xs[view.to].toFixed(1) + 'px';
        bubble.style.top = (points[view.to].y - 4).toFixed(1) + 'px';
        bubble.style.setProperty('--shift', shift(xs[view.to], words.length * 6.5 + 22).toFixed(0) + 'px');
      }
      const full = Math.abs(a + 0.5) < 1e-3 && Math.abs(b - last - 0.5) < 1e-3;
      el.classList.toggle('is-zoomed', !full);
      Array.from(el.querySelectorAll(':scope > ul > li')).forEach((item, index) => {
        if (full) { item.style.removeProperty('flex-grow'); item.style.removeProperty('opacity'); return; }
        const share = Math.max(0, Math.min(index + 0.5, b) - Math.max(index - 0.5, a));   // (how much of its slot is in view: its width under the chart)
        item.style.flexGrow = share.toFixed(4);
        item.style.opacity = Math.min(1, share).toFixed(3);
      });
    },
    /** The marks of a focus: the chart dims outside it, the bubble gets its words, the labels outside it fade. */
    mark(el, view, words) {
      const fx = this.state(el), parts = fx.parts, on = !!(view && view.focused);
      el.classList.toggle('is-focused', on);
      if (on && !el.classList.contains('is-done')) { el.classList.remove('is-drawing'); el.classList.add('is-done'); }   // (a story step shows the drawn line)
      const outside = index => on && (index < view.from || index > view.to);
      parts.circles.forEach((circle, index) => circle.classList.toggle('is-dim', outside(index)));
      parts.callouts.forEach(({ node, index }) => {
        node.classList.toggle('is-dim', outside(index));
        node.classList.toggle('is-hidden', on && (index === view.to || index < view.lo || index > view.hi));   // (the focus bubble takes its place; one out of view goes)
      });
      parts.focusBubble.firstChild.textContent = on ? words : '';
      if (!on) { parts.lineFocus.setAttribute('d', ''); parts.areaFocus.setAttribute('d', ''); }
      Array.from(el.querySelectorAll(':scope > ul > li')).forEach((item, index) => item.classList.toggle('is-focus-dim', outside(index)));
    },
    /** Takes the run-time marks off the labels under the chart (the written list keeps only what the author wrote). */
    clearLabels(el) {
      el.querySelectorAll(':scope > ul > li').forEach(item => {
        item.classList.remove('is-focus-dim');
        if (!item.classList.length) item.removeAttribute('class');
        item.style.removeProperty('flex-grow');
        item.style.removeProperty('opacity');
        if (!item.getAttribute('style')) item.removeAttribute('style');
      });
    },
    /** Stops a glide and a count that may still run. */
    stopGlide(el) {
      const fx = this.state(el);
      if (fx.raf) cancelAnimationFrame(fx.raf);
      if (fx.numberRaf) cancelAnimationFrame(fx.numberRaf);
      fx.raf = 0; fx.numberRaf = 0;
    },
    /** Shows the focus of click `step`: a glide of LINE_FOCUS_MS, or at once (`instant`). */
    focusTo(el, step, instant) {
      const fx = this.state(el);
      if (!fx.parts) return;
      const count = fx.points.length, at = lineFocusAt(this.focusSteps(el), step);
      const view = lineFocusView(count, at ? lineFocusRange(at.focus, fx.points.map(point => point.label)) : null);
      fx.view = view;
      this.stopGlide(el);
      this.mark(el, view, view.focused ? (at.text || lineFocusNote(fx.points, view)) : '');
      el.classList.toggle('fx-instant', !!instant);
      const from = fx.shown || { a: -0.5, b: count - 0.5 };
      if (instant || (from.a === view.a && from.b === view.b)) {
        fx.shown = { a: view.a, b: view.b };
        this.place(el, view.a, view.b);
      } else {
        const began = performance.now();
        const tick = now => {
          const progress = Math.min(1, (now - began) / LINE_FOCUS_MS);
          const eased = progress < 0.5 ? 4 * progress * progress * progress : 1 - Math.pow(-2 * progress + 2, 3) / 2;   // (ease in and out)
          fx.shown = { a: from.a + (view.a - from.a) * eased, b: from.b + (view.b - from.b) * eased };
          this.place(el, fx.shown.a, fx.shown.b);
          fx.raf = progress < 1 ? requestAnimationFrame(tick) : 0;
        };
        this.place(el, from.a, from.b);
        fx.raf = requestAnimationFrame(tick);
      }
      this.focusNumber(el, view.focused ? fx.points[view.to].value : null, instant);
    },
    /** The big number of the story (a count-up with data-focus-number on the slide) counts to `value`; null: back to its own end, if the story moved it. */
    focusNumber(el, value, instant) {
      const fx = this.state(el), scene = el.closest('section.scene');
      const number = scene && scene.querySelector('.count-up[data-focus-number]');
      if (!number || (value === null && fx.numberAt === null)) return;
      const own = countUpRange(number).target, goal = value === null ? own : value;
      const start = fx.numberAt === null ? own : fx.numberAt;
      fx.numberAt = value;
      if (!Number.isFinite(goal)) return;
      const run = stopCountUp(number);
      if (instant || !Number.isFinite(start) || start === goal) { number.textContent = countUpText(number, goal); return; }
      const began = performance.now();
      const tick = now => {
        if (run !== number.countUpRun) { fx.numberRaf = 0; return; }
        const progress = Math.min(1, (now - began) / LINE_FOCUS_MS);
        setPlainText(number, countUpText(number, start + (goal - start) * (1 - Math.pow(1 - progress, 3))));
        fx.numberRaf = progress < 1 ? requestAnimationFrame(tick) : 0;
      };
      fx.numberRaf = requestAnimationFrame(tick);
    },
    /** The slide comes on screen: draw from the start (or show the finished chart). */
    enter(el, scene, info) {
      el.classList.remove('is-drawing', 'is-done');
      void el.offsetWidth;
      el.classList.add(info.showEndState || info.reduced ? 'is-done' : 'is-drawing');
      this.sweepArea(el, !info.showEndState && !info.reduced);
    },
    /** The field under the line opens with the line's leading edge (`on`; else it stops): a clip at the x of each point when the line reaches it, on the line's own curve and time. */
    sweepArea(el, on) {
      const fx = this.state(el), area = fx.parts && fx.parts.area;
      if (fx.sweep) fx.sweep.cancel();
      fx.sweep = null;
      if (!on || !area) return;
      const style = getComputedStyle(el), first = fx.points[0].x, span = (fx.points[fx.points.length - 1].x - first) || 1;
      const frames = fx.points.map(point => ({ offset: point.at, clipPath: 'inset(0 ' + ((1 - (point.x - first) / span) * 100).toFixed(2) + '% 0 0)' }));
      fx.sweep = area.animate(frames, { duration: parseFloat(style.getPropertyValue('--fx-line-dur')) * 1000 || 2000, delay: parseFloat(style.getPropertyValue('--fx-line-lead')) * 1000 || 0, easing: 'cubic-bezier(.5, 0, .2, 1)', fill: 'backwards' });
    },
    /** A click: the story step on show glides in (Back, a still copy and less motion: at once). A chart without story steps has nothing to do. */
    step(el, step, scene, info) {
      const fx = this.state(el), back = step < fx.lastStep;
      fx.lastStep = step;
      if (!fx.parts || (!fx.shown && !lineFocusAt(this.focusSteps(el), step))) return;
      this.focusTo(el, step, info.showEndState || info.reduced || back);
    },
    /** False while the chart glides or its number counts. */
    settled(el) { const fx = this.state(el); return !fx.raf && !fx.numberRaf; },
    /** The slide goes: back to the empty start and the whole chart. */
    leave(el) {
      el.classList.remove('is-drawing', 'is-done');
      const fx = this.state(el);
      this.stopGlide(el);
      this.sweepArea(el, false);
      if (fx.parts && fx.shown) { fx.view = null; this.mark(el, null, ''); this.place(el, -0.5, fx.points.length - 0.5); }
      el.classList.remove('is-focused', 'fx-instant');
      fx.shown = null; fx.numberAt = null; fx.lastStep = -1;
    },
    /** A still copy shows the drawn chart at its last story step. */
    still(el) {
      if (!this.state(el).parts) this.build(el);
      el.classList.add('is-done');
      this.focusTo(el, Infinity, true);
    },
    /** A still copy before the first click: the whole drawn chart (as the live slide shows it once drawn). */
    first(el) {
      if (!this.state(el).parts) this.build(el);
      el.classList.add('is-done');
      this.focusTo(el, 0, true);
    },
  });
