//@ Effects: odometer, donut, bar race, waffle, gauge, line draw (number and chart effects). Starts the EFFECTS block.
//@ uses: chartGroupFor, chartGroupFrom, state, clamp, parseWrittenNumber, effects, setPlainText, formatWrittenNumber, chartText, escapeHtml (from 02-state, 03-helpers, 05-sync, 07-components-motion, 07-fx-analysis)
//@ where: shared
  /* ==== EFFECTS START (one block per effect; see the list above) ==== */
  /* ---- fx-odometer: one big number whose digits roll like a slot machine and land left to right ---- */
  effects.push({
    name: 'odometer',
    selector: '.fx-odometer',
    cue: 'cue.fx.odometer',
    /** The number it rolls to, as written (the hint label and the presenter's cue). */
    target(el) { const value = el.querySelector('.fx-odometer-value'); return value ? value.textContent : ''; },
    adjust: {
      min: 0, max: 99999999, step: 1,
      /** The written number as a plain number. */
      read(el) {
        const valueText = el.querySelector('.fx-odometer-value');
        return valueText ? Math.max(0, parseWrittenNumber(valueText.textContent).value) : 0;
      },
      /** Writes a number into the written value, keeping its commas and decimals. */
      write(el, value) {
        const valueText = el.querySelector('.fx-odometer-value');
        if (!valueText) return;
        const text = formatWrittenNumber(Math.max(0, Number(value) || 0), parseWrittenNumber(valueText.textContent));   // (its decimals, decimal sign and thousands sign)
        if (valueText.firstChild) valueText.firstChild.nodeValue = text; else valueText.appendChild(document.createTextNode(text));
      },
    },
    /** The state kept on the element: running animations and the digit columns. */
    state(el) {
      if (!el._fx) el._fx = { anims: [], columns: [], started: false, signature: '' };
      return el._fx;
    },
    /** The written prefix, value and suffix as one text, to see when the number was changed. */
    signature(el) {
      return ['.fx-odometer-prefix', '.fx-odometer-value', '.fx-odometer-suffix']
        .map(selector => { const node = el.querySelector(selector); return node ? node.textContent : ''; }).join('|');
    },
    /** A small copy of the prefix or suffix text for the rolling number (null when there is none). */
    affix(el, selector) {
      const source = el.querySelector(selector);
      if (!source || !source.textContent.trim()) return null;
      const copy = document.createElement('span');
      copy.className = 'fx-od-affix';
      copy.textContent = source.textContent;
      return copy;
    },
    /** Builds the rolling number: a window with a strip of digits for each digit of the written value. */
    build(el) {
      const fx = this.state(el);
      this.stop(el);
      el.querySelectorAll(':scope > .fx-od-roll').forEach(part => part.remove());
      fx.columns = [];
      const valueText = el.querySelector('.fx-odometer-value');
      if (!valueText) return;
      const roll = document.createElement('div');
      roll.className = 'fx-od-roll';
      roll.setAttribute('data-fx-runtime', '');
      roll.setAttribute('aria-hidden', 'true');
      const prefix = this.affix(el, '.fx-odometer-prefix');
      if (prefix) roll.appendChild(prefix);
      Array.from(valueText.textContent.trim()).forEach(character => {
        if (!/[0-9]/.test(character)) {
          const separator = document.createElement('span');
          separator.className = 'fx-od-sep';
          separator.textContent = character;
          roll.appendChild(separator);
          return;
        }
        const rounds = 2 + Math.min(fx.columns.length, 3);   // digits further right spin longer
        const cells = (rounds + 1) * 10 + 2;                  // (two spare cells for the overshoot)
        const strip = document.createElement('span');
        strip.className = 'fx-od-strip';
        strip.textContent = Array.from({ length: cells }, (unused, number) => number % 10).join('\n');
        const frame = document.createElement('span');
        frame.className = 'fx-od-col';
        frame.appendChild(strip);
        roll.appendChild(frame);
        fx.columns.push({ frame, strip, index: rounds * 10 + Number(character), cells });
      });
      const suffix = this.affix(el, '.fx-odometer-suffix');
      if (suffix) roll.appendChild(suffix);
      const written = el.querySelector(':scope > .fx-odometer-number');   // (the rolling number stands where the written one does, above the label as in a still copy)
      el.insertBefore(roll, written);
      fx.signature = this.signature(el);
    },
    /** Spins every digit: the left ones land first, each goes a little too far and settles back. */
    play(el, info) {
      const fx = this.state(el);
      fx.started = true;
      el.classList.add('is-rolled');
      fx.columns.forEach((column, position) => {
        const end = -column.index / column.cells * 100;
        column.strip.style.transform = 'translateY(' + end + '%)';   // where it rests when the animation ends
        if (info.showEndState || info.reduced) return;
        column.strip.style.willChange = 'transform';   // (only while it spins)
        const over = -(column.index + 0.35) / column.cells * 100;
        const duration = 1100 + position * 260;
        const spin = column.strip.animate([
          { transform: 'translateY(0%)', easing: 'cubic-bezier(.3,.15,.2,1)' },
          { transform: 'translateY(' + over + '%)', offset: 0.8, easing: 'ease-in-out' },
          { transform: 'translateY(' + end + '%)' },
        ], { duration });
        spin.onfinish = () => { column.strip.style.willChange = ''; };
        fx.anims.push(spin);
        fx.anims.push(column.frame.animate([   // motion blur while it spins fast
          { filter: 'blur(0px)' },
          { filter: 'blur(3.5px)', offset: 0.12 },
          { filter: 'blur(3.5px)', offset: 0.55 },
          { filter: 'blur(0px)', offset: 0.85 },
          { filter: 'blur(0px)' },
        ], { duration }));
      });
    },
    /** Stops everything and puts every digit back to 0. */
    stop(el) {
      const fx = this.state(el);
      fx.anims.forEach(animation => animation.cancel());
      fx.anims = [];
      fx.started = false;
      el.classList.remove('is-rolled');
      fx.columns.forEach(column => { column.strip.style.transform = ''; column.strip.style.willChange = ''; });
    },
    /** The slide comes on screen: build again if the number was changed, start from zeros. */
    enter(el) {
      if (this.state(el).signature !== this.signature(el)) this.build(el);
      this.stop(el);
    },
    /** Click 1 rolls the digits; going back to step 0 puts them to zero again. */
    step(el, step, scene, info) {
      if (step < 1) { this.stop(el); return; }
      if (!this.state(el).started) this.play(el, info);
    },
    leave(el) { this.stop(el); },
    still(el) { this.stop(el); },
    /** A still copy before the first click: every digit at 0. */
    first(el) { this.stop(el); el.classList.add('fx-first'); },
  });

  /* ---- fx-donut: a ring chart whose segments sweep in one after another, the total counting up in the middle ---- */
  effects.push({
    name: 'donut',
    selector: '.fx-donut',
    canvasDrawing: true,   // the editor's canvas shows its drawing (a still copy's run-time parts) around the written texts
    /** The state kept on the element. */
    state(el) {
      if (!el._fx) el._fx = { anims: [], segments: [], raf: 0, started: false, signature: '', total: 0, decimals: 0, totalNode: null, over: null, out: null };
      return el._fx;
    },
    /** The legend items: label, number and the list item. */
    items(el) {
      return Array.from(el.querySelectorAll('.fx-donut-data > li')).map(item => {
        const label = item.querySelector('b');
        const number = item.querySelector('span');
        const parsed = parseWrittenNumber(number ? number.textContent : '');
        return {
          item,
          label: label ? label.textContent.trim() : '',
          value: Math.max(0, parsed.value),   // a negative share has no place in a ring: left out (the Effect settings say so)
          parsed,
          decimals: parsed.decimals,
        };
      });
    },
    /** The labels and numbers as one text, to see when the list was changed. */
    signature(el) { return this.items(el).map(entry => entry.label + ':' + entry.value).join('|'); },
    /** A number written the way the list writes them (the most decimals, its decimal sign and thousands sign). */
    format(el, value) {
      const fx = this.state(el);
      const like = fx.like || { mark: '.', group: '' };
      const digits = String(Math.floor(Math.abs(value))).length;   // (thousands marks by the chart rule: from five digits, from four when a number of the ring has five)
      const group = like.group === '\u202f' ? '\u00a0' : like.group;   // (a space typed as thousands mark: a full no-break space, a narrow one nearly vanishes in the big total)
      return formatWrittenNumber(value, { decimals: fx.decimals, mark: like.mark, group: digits >= (fx.groupFrom || 5) ? group || (like.mark === ',' ? '.' : ',') : '' });
    },
    /** One circle of the ring (a full circle of length 100, so a dash is a percentage). */
    circle(className) {
      const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      circle.setAttribute('cx', '200');
      circle.setAttribute('cy', '200');
      circle.setAttribute('r', '150');
      circle.setAttribute('pathLength', '100');
      circle.setAttribute('class', className);
      return circle;
    },
    /** Builds the ring with one segment per item and the total in the middle (the finished picture). */
    build(el) {
      const fx = this.state(el);
      this.stop(el);
      el.querySelectorAll(':scope > .fx-donut-ring').forEach(part => part.remove());
      const items = this.items(el);
      fx.total = items.reduce((sum, entry) => sum + entry.value, 0);
      fx.decimals = Math.max(0, ...items.map(entry => entry.decimals));
      fx.like = (items.find(entry => entry.parsed.ok && (entry.parsed.decimals || entry.parsed.group)) || items[0] || {}).parsed;   // (how the list writes numbers)
      chartGroupFor(items.map(entry => ({ value: entry.value, text: '' })).concat([{ value: fx.total, text: '' }]));
      fx.groupFrom = chartGroupFrom;
      fx.segments = [];
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 400 400');
      const group = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      group.setAttribute('transform', 'rotate(-90 200 200)');   // the first segment starts at twelve o'clock
      group.appendChild(this.circle('fx-donut-track'));
      let start = 0;
      items.forEach((entry, index) => {
        if (!(entry.value > 0)) return;
        const share = entry.value / fx.total * 100;
        const length = Math.max(share - 0.8, 0.2);   // (a small gap between segments)
        const dash = length + ' ' + (100 - length);
        const middle = (start + share / 2) / 100 * 2 * Math.PI;
        const circle = this.circle('fx-donut-seg fx-donut-seg-' + (index % 6 + 1));
        circle.setAttribute('stroke-dashoffset', String(-start));
        circle.setAttribute('data-index', String(index));
        circle.setAttribute('data-tip', entry.label + ': ' + this.format(el, entry.value) + ' (' + Math.round(share) + ' %)');   // (the hover tip, section 7)
        circle.style.setProperty('--dash', dash);
        circle.style.setProperty('--dx', Math.cos(middle) * 16 + 'px');   // where it moves when lifted
        circle.style.setProperty('--dy', Math.sin(middle) * 16 + 'px');
        group.appendChild(circle);
        fx.segments.push({ index, node: circle, dash, value: entry.value });
        start += share;
      });
      svg.appendChild(group);
      const total = document.createElement('div');
      total.className = 'fx-donut-total';
      total.textContent = this.format(el, fx.total);
      const width = Array.from(total.textContent).reduce((sum, char) => sum + (/[0-9A-Za-z%€$£]/.test(char) ? 1 : 0.45), 0);
      if (width > 4.5) total.style.setProperty('--fx-total-size', Math.max(2.4, 5.4 * 4.5 / width).toFixed(2) + 'rem');   // (a long total shrinks to fit the hole, never below 2.4rem)
      fx.totalNode = total;
      const ring = document.createElement('div');
      ring.className = 'fx-donut-ring';
      ring.setAttribute('data-fx-runtime', '');
      ring.setAttribute('aria-hidden', 'true');
      ring.appendChild(svg);
      ring.appendChild(total);
      el.appendChild(ring);
      fx.signature = this.signature(el);
    },
    /** Lifts the segment of legend item `index` (-1: none lifted). */
    lift(el, index) {
      const ring = el.querySelector(':scope > .fx-donut-ring');
      if (ring) ring.classList.toggle('has-lift', index >= 0);
      this.state(el).segments.forEach(segment => segment.node.classList.toggle('is-lift', segment.index === index));
    },
    /** Sweeps the segments in one after another while the total counts up with them. */
    play(el, info) {
      const fx = this.state(el);
      fx.started = true;
      if (info.showEndState || info.reduced) {
        el.classList.add('is-done');
        fx.totalNode.textContent = this.format(el, fx.total);
        return;
      }
      const first = 400, sweep = 900, stagger = 420;
      const easing = 'cubic-bezier(.33,1,.68,1)';   // (ease-out cubic: the counting below uses the same curve)
      fx.segments.forEach((segment, order) => {
        fx.anims.push(segment.node.animate(
          [{ strokeDasharray: '0 100' }, { strokeDasharray: segment.dash }],
          { duration: sweep, delay: first + order * stagger, easing, fill: 'both' }
        ));
      });
      const began = performance.now();
      const last = first + Math.max(fx.segments.length - 1, 0) * stagger + sweep;
      const tick = now => {
        const elapsed = now - began;
        let shown = 0;
        fx.segments.forEach((segment, order) => {
          const progress = clamp((elapsed - first - order * stagger) / sweep, 0, 1);
          shown += segment.value * (1 - Math.pow(1 - progress, 3));
        });
        const finished = elapsed >= last;
        setPlainText(fx.totalNode, this.format(el, finished ? fx.total : shown));
        fx.raf = finished ? 0 : requestAnimationFrame(tick);
      };
      fx.raf = requestAnimationFrame(tick);
    },
    /** Stops the sweep and the counting. */
    stop(el) {
      const fx = this.state(el);
      fx.anims.forEach(animation => animation.cancel());
      fx.anims = [];
      if (fx.raf) cancelAnimationFrame(fx.raf);
      fx.raf = 0;
      fx.started = false;
      el.classList.remove('is-done');
      this.lift(el, -1);
    },
    /** Back to the start: empty ring, total 0. */
    rest(el) {
      const fx = this.state(el);
      this.stop(el);
      if (fx.totalNode) fx.totalNode.textContent = this.format(el, 0);
    },
    /** Takes the hover listeners off. */
    unbind(el) {
      const fx = this.state(el);
      if (fx.over) el.removeEventListener('pointerover', fx.over);
      if (fx.out) el.removeEventListener('pointerleave', fx.out);
      fx.over = null;
      fx.out = null;
    },
    /** The slide comes on screen: start empty and listen for the pointer on the legend and the ring. */
    enter(el) {
      const fx = this.state(el);
      if (fx.signature !== this.signature(el)) this.build(el);
      this.rest(el);
      this.unbind(el);
      fx.over = event => {
        const line = event.target.closest('.fx-donut-data > li');
        const segment = event.target.closest('.fx-donut-seg');
        let index = -1;
        if (line) index = Array.from(line.parentNode.children).indexOf(line);
        else if (segment) index = Number(segment.getAttribute('data-index'));
        this.lift(el, index);
      };
      fx.out = () => this.lift(el, -1);
      el.addEventListener('pointerover', fx.over);
      el.addEventListener('pointerleave', fx.out);
    },
    /** Starts the sweep right after enter (the donut needs no click). */
    step(el, step, scene, info) {
      if (!this.state(el).started) this.play(el, info);
    },
    leave(el) { this.unbind(el); this.rest(el); },
    /** A still copy shows the finished ring and the full total. */
    still(el) {
      if (!el.querySelector(':scope > .fx-donut-ring')) this.build(el);
      const fx = this.state(el);
      this.stop(el);
      if (fx.totalNode) fx.totalNode.textContent = this.format(el, fx.total);
    },
    /** A still copy before the ring sweeps in: empty ring, total 0. */
    first(el) {
      if (!el.querySelector(':scope > .fx-donut-ring')) this.build(el);
      this.rest(el);
      el.classList.add('fx-first');
    },
  });

  /* ---- fx-bar-race: a bar chart race; each click moves to the next period, the bars grow, shrink and swap places ---- */
  effects.push({
    name: 'bar-race',
    selector: '.fx-bar-race',
    /** The state kept on the element. */
    state(el) {
      if (!el._fx) el._fx = { data: null, rows: [], max: 1, period: 0, shown: [], raf: 0, labelNode: null, labelAnim: null, signature: '' };
      return el._fx;
    },
    /** The table as { periods, items: [{ label, values }], decimals } (first row: the period names). */
    read(el) {
      const rows = Array.from(el.querySelectorAll('table tr')).map(row => Array.from(row.children).map(cell => cell.textContent.trim()));
      const periods = (rows[0] || []).slice(1);
      let decimals = 0, like = null;   // (like: the first number, for the decimal sign and thousands sign)
      const items = rows.slice(1).filter(cells => cells.length > 1).map(cells => ({
        label: cells[0],
        values: periods.map((name, index) => {
          const parsed = parseWrittenNumber(cells[index + 1] || '');
          decimals = Math.max(decimals, parsed.decimals);
          if (!like && parsed.ok) like = parsed;
          return parsed.value;
        }),
      }));
      const mark = like ? like.mark : '.';
      return { periods, items, decimals, mark, group: like && like.group ? like.group : mark === ',' ? '.' : ',' };
    },
    signature(el) { return JSON.stringify(this.read(el)); },
    /** A number written with the decimals of the table. */
    format(el, value) {
      const data = this.state(el).data;
      return formatWrittenNumber(value, { decimals: data.decimals, mark: data.mark, group: data.group });
    },
    /** Builds the chart (one row per item), the period label and one invisible click marker per period after the first. */
    build(el) {
      const fx = this.state(el);
      this.stop(el);
      el.querySelectorAll(':scope > .fx-br-chart, :scope > .fx-br-click').forEach(part => part.remove());
      const data = this.read(el);
      fx.data = data;
      fx.signature = JSON.stringify(data);
      const everyValue = data.items.reduce((all, item) => all.concat(item.values), []);
      fx.max = Math.max(1e-9, ...everyValue);   // one scale for all periods, so bars really grow
      fx.period = Math.max(data.periods.length - 1, 0);
      const chart = document.createElement('div');
      chart.className = 'fx-br-chart';
      chart.setAttribute('data-fx-runtime', '');
      chart.setAttribute('aria-hidden', 'true');
      chart.style.setProperty('--rows', String(Math.max(data.items.length, 1)));
      fx.rows = data.items.map((item, index) => {
        const row = document.createElement('div');
        row.className = 'fx-br-row fx-br-c' + (index % 6 + 1);
        const name = document.createElement('span');
        name.className = 'fx-br-name';
        name.textContent = item.label;
        const track = document.createElement('span');
        track.className = 'fx-br-track';
        const bar = document.createElement('span');
        bar.className = 'fx-br-bar';
        track.appendChild(bar);
        const number = document.createElement('span');
        number.className = 'fx-br-num';
        row.append(name, track, number);
        chart.appendChild(row);
        return { node: row, number };
      });
      const period = document.createElement('div');
      period.className = 'fx-br-period';
      fx.labelNode = document.createElement('span');
      period.appendChild(fx.labelNode);
      chart.appendChild(period);
      el.appendChild(chart);
      for (let click = 1; click < data.periods.length; click++) {
        const marker = document.createElement('span');
        marker.className = 'fx-br-click';
        marker.setAttribute('data-reveal-step', String(click));
        marker.setAttribute('data-fx-runtime', '');
        marker.setAttribute('aria-hidden', 'true');
        el.appendChild(marker);
      }
      this.apply(el, fx.period, true);
    },
    /** Shows one period: sets every row's place and bar length; instant jumps, otherwise CSS moves them and the numbers count. */
    apply(el, periodIndex, instant) {
      const fx = this.state(el);
      const chart = el.querySelector(':scope > .fx-br-chart');
      if (!chart || !fx.data) return;
      const values = fx.data.items.map(item => item.values[periodIndex] || 0);
      const order = values.map((value, index) => index).sort((a, b) => values[b] - values[a] || a - b);
      const rank = [];
      order.forEach((itemIndex, place) => { rank[itemIndex] = place; });
      if (instant) chart.classList.add('is-instant');
      fx.rows.forEach((row, index) => {
        row.node.style.setProperty('--rank', String(rank[index]));
        row.node.style.setProperty('--v', String(values[index] / fx.max));
      });
      this.showPeriod(el, fx.data.periods[periodIndex] || '', !instant);
      if (instant) {
        if (fx.raf) cancelAnimationFrame(fx.raf);
        fx.raf = 0;
        fx.shown = values.slice();
        this.showNumbers(el);
        void chart.offsetWidth;   // the jump happens without the movement
        chart.classList.remove('is-instant');
      } else {
        this.tween(el, values);
      }
    },
    /** Writes the numbers of the bars. */
    showNumbers(el) {
      const fx = this.state(el);
      fx.rows.forEach((row, index) => setPlainText(row.number, this.format(el, fx.shown[index] || 0)));
    },
    /** Counts the numbers from where they are to the new values while the bars move. */
    tween(el, targets) {
      const fx = this.state(el);
      if (fx.raf) cancelAnimationFrame(fx.raf);
      const from = fx.shown.slice();
      const began = performance.now();
      const tick = now => {
        const progress = clamp((now - began) / 900, 0, 1);
        const eased = progress < 0.5 ? 2 * progress * progress : 1 - Math.pow(-2 * progress + 2, 2) / 2;
        fx.shown = targets.map((target, index) => (from[index] || 0) + (target - (from[index] || 0)) * eased);
        this.showNumbers(el);
        fx.raf = progress < 1 ? requestAnimationFrame(tick) : 0;
      };
      fx.raf = requestAnimationFrame(tick);
    },
    /** Changes the big period label; with `animate` the new one rises in. */
    showPeriod(el, text, animate) {
      const fx = this.state(el);
      if (!fx || !fx.labelNode) return;
      if (fx.labelAnim) fx.labelAnim.cancel();
      fx.labelAnim = null;
      fx.labelNode.textContent = text;
      if (animate) {
        fx.labelAnim = fx.labelNode.animate(
          [{ opacity: 0, transform: 'translateY(28px)' }, { opacity: 1, transform: 'none' }],
          { duration: 650, easing: 'cubic-bezier(.2,.75,.2,1)' }
        );
      }
    },
    /** Stops the counting and the label animation. */
    stop(el) {
      const fx = this.state(el);
      if (fx.raf) cancelAnimationFrame(fx.raf);
      fx.raf = 0;
      if (fx.labelAnim) fx.labelAnim.cancel();
      fx.labelAnim = null;
    },
    /** The slide comes on screen: build again if the table was changed, show the first period. */
    enter(el) {
      const fx = this.state(el);
      if (fx.signature !== this.signature(el)) this.build(el);
      this.stop(el);
      fx.period = 0;
      this.apply(el, 0, true);
    },
    /** Click k shows period k (step 0: the first). */
    step(el, step, scene, info) {
      const fx = this.state(el);
      if (!fx.data || !fx.data.periods.length) return;
      const target = clamp(step, 0, fx.data.periods.length - 1);
      if (target === fx.period) return;
      fx.period = target;
      this.apply(el, target, !!(info.showEndState || info.reduced));
    },
    /** Back to the first period. */
    leave(el) {
      const fx = this.state(el);
      this.stop(el);
      fx.period = 0;
      this.apply(el, 0, true);
    },
    /** A still copy shows the last period. */
    still(el) {
      if (!el.querySelector(':scope > .fx-br-chart')) this.build(el);
      const fx = this.state(el);
      this.stop(el);
      el.classList.add('fx-still');   // the chart shows instead of the table
      if (!fx.data) return;
      fx.period = Math.max(fx.data.periods.length - 1, 0);
      this.apply(el, fx.period, true);
    },
    /** A still copy before the first click: the first period. */
    first(el) {
      if (!el.querySelector(':scope > .fx-br-chart')) this.build(el);
      const fx = this.state(el);
      this.stop(el);
      el.classList.add('fx-still');
      if (!fx.data) return;
      fx.period = 0;
      this.apply(el, 0, true);
    },
  });

  /* ---- fx-waffle: N of 100 squares fill with the accent colour in a wave while the big number counts up ---- */
  effects.push({
    name: 'waffle',
    selector: '.fx-waffle',
    canvasDrawing: true,   // the editor's canvas shows its drawing (a still copy's run-time parts) around the written texts
    adjust: {
      min: 0, max: 100, step: 1,
      /** The written number (the one in front of "of 100"). */
      read(el) {
        const number = el.querySelector('.fx-waffle-big b');
        return number ? Math.round(clamp(parseWrittenNumber(number.textContent).value, 0, 100)) : 0;
      },
      /** Writes the number into the written text. */
      write(el, value) {
        const number = el.querySelector('.fx-waffle-big b');
        if (!number) return;
        const text = String(Math.round(clamp(Number(value) || 0, 0, 100)));
        if (number.firstChild) number.firstChild.nodeValue = text; else number.appendChild(document.createTextNode(text));
      },
    },
    /** The state kept on the element. */
    state(el) {
      if (!el._fx) el._fx = { value: 0, gap: 20, raf: 0, started: false, countNode: null, signature: '' };
      return el._fx;
    },
    /** How many squares the written number asks for. */
    valueOf(el) { return this.adjust.read(el); },
    /** Builds the 100 squares (the first N are marked to fill) and the counting copy of the big number. */
    build(el) {
      const fx = this.state(el);
      this.stop(el);
      el.querySelectorAll(':scope > .fx-waffle-grid, :scope > .fx-waffle-count').forEach(part => part.remove());
      fx.value = this.valueOf(el);
      fx.gap = Math.min(24, 2000 / Math.max(fx.value, 1));   // ms between two squares (a full grid still takes about 2 s)
      const grid = document.createElement('div');
      grid.className = 'fx-waffle-grid';
      grid.setAttribute('data-fx-runtime', '');
      grid.setAttribute('aria-hidden', 'true');
      for (let row = 0; row < 10; row++) {
        for (let column = 0; column < 10; column++) {
          const order = (9 - row) * 10 + column;   // fills from the bottom row up, left to right
          const dot = document.createElement('span');
          dot.className = 'fx-waffle-dot' + (order < fx.value ? ' is-fill' : '');
          dot.style.setProperty('--d', Math.round(order * fx.gap) + 'ms');
          grid.appendChild(dot);
        }
      }
      el.appendChild(grid);
      fx.countNode = null;
      const big = el.querySelector('.fx-waffle-big');
      if (big) {
        const count = big.cloneNode(true);
        count.className = 'fx-waffle-count';
        count.setAttribute('data-fx-runtime', '');
        count.setAttribute('aria-hidden', 'true');
        fx.countNode = count.querySelector('b');
        el.appendChild(count);
      }
      fx.signature = String(fx.value);
    },
    /** Writes the counting number. */
    showCount(el, value) {
      const fx = this.state(el);
      if (fx.countNode) setPlainText(fx.countNode, String(value));
    },
    /** Fills the squares in a wave and counts the number up with them. */
    play(el, info) {
      const fx = this.state(el);
      fx.started = true;
      if (info.showEndState || info.reduced || fx.value === 0) {
        el.classList.add('is-done');
        this.showCount(el, fx.value);
        return;
      }
      void el.offsetWidth;   // so the pop plays again when it is restarted
      el.classList.add('is-filled');
      const began = performance.now();
      const tick = now => {
        const filled = Math.floor((now - began - 280) / fx.gap) + 1;   // (a square is full a little after its delay)
        this.showCount(el, clamp(filled, 0, fx.value));
        fx.raf = filled < fx.value ? requestAnimationFrame(tick) : 0;
      };
      fx.raf = requestAnimationFrame(tick);
    },
    /** Stops the counting and empties the grid. */
    stop(el) {
      const fx = this.state(el);
      if (fx.raf) cancelAnimationFrame(fx.raf);
      fx.raf = 0;
      fx.started = false;
      el.classList.remove('is-filled', 'is-done');
    },
    /** Back to the start: empty grid, number 0. */
    rest(el) {
      this.stop(el);
      this.showCount(el, 0);
    },
    /** The slide comes on screen: build again if the number was changed, start empty. */
    enter(el) {
      if (this.state(el).signature !== String(this.valueOf(el))) this.build(el);
      this.rest(el);
    },
    /** Click 1 fills the grid; step 0 empties it. */
    step(el, step, scene, info) {
      if (step < 1) { this.rest(el); return; }
      if (!this.state(el).started) this.play(el, info);
    },
    leave(el) { this.rest(el); },
    /** A still copy shows the finished grid and the number. */
    still(el) {
      if (!el.querySelector(':scope > .fx-waffle-grid')) this.build(el);
      this.stop(el);
      el.querySelectorAll(':scope > .fx-waffle-count').forEach(part => part.remove());   // the written number shows
    },
    /** A still copy before the first click: an empty grid and the counting number at 0 (as the live slide starts). */
    first(el) {
      if (!el.querySelector(':scope > .fx-waffle-grid')) this.build(el);
      this.rest(el);
      el.classList.add('fx-first');
    },
  });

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

