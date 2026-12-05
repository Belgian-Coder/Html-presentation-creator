//@ Effects: gauge and line draw (number and chart effects).
//@ uses: effects, clamp, parseWrittenNumber, setPlainText, chartText, escapeHtml (from 07-effects-registry, 03-helpers, 05b-numbers, 07-chart-helpers)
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

  /* ---- fx-line-draw: a line chart that draws itself (glowing dot, fading area, callout bubbles) ---- */
  let lineDrawCount = 0;   // makes the gradient name of each chart unique
  effects.push({
    name: 'line-draw',
    selector: '.fx-line-draw',
    /** Reads the list (label, number, data-callout) and draws the chart as run-time SVG and HTML. */
    build(el) {
      const width = 1280, height = 360, top = 84, base = height - 16;
      const points = Array.from(el.querySelectorAll(':scope > ul > li')).map(item => {
        const text = (item.querySelector('b') || item).textContent;
        return { value: parseWrittenNumber(text).value, callout: item.getAttribute('data-callout') || '', tip: chartText(item.querySelector('span')) + ': ' + text.trim() };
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
      svg += '<path class="line" d="' + line + '" pathLength="1"/>';
      points.forEach((point, index) => {
        svg += '<circle class="pt' + (point.callout ? ' is-marked' : '') + '" cx="' + point.x.toFixed(1) + '" cy="' + point.y.toFixed(1) + '" r="' + (point.callout ? 9 : 6) + '" data-tip="' + escapeHtml(point.tip) + '" style="--at:' + (lengths[index] / total).toFixed(3) + '"/>';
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
      points.forEach((point, index) => {
        if (!point.callout) return;
        const half = point.callout.length * 6.5 + 22;   // about half the bubble width: keeps it inside the chart
        const shift = point.x < half ? half - point.x : (point.x > width - half ? width - half - point.x : 0);
        const bubble = document.createElement('div');
        bubble.className = 'callout';
        bubble.style.cssText = 'left:' + point.x.toFixed(1) + 'px; top:' + (point.y - 4).toFixed(1) + 'px; --shift:' + shift.toFixed(0) + 'px; --at:' + (lengths[index] / total).toFixed(3);
        const label = document.createElement('span');
        label.textContent = point.callout;
        bubble.appendChild(label);
        plot.appendChild(bubble);
      });
      el.appendChild(plot);
    },
    /** The slide comes on screen: draw from the start (or show the finished chart). */
    enter(el, scene, info) {
      el.classList.remove('is-drawing', 'is-done');
      void el.offsetWidth;
      el.classList.add(info.showEndState || info.reduced ? 'is-done' : 'is-drawing');
    },
    /** The slide goes: back to the empty start. */
    leave(el) {
      el.classList.remove('is-drawing', 'is-done');
    },
  });

