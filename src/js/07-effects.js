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
      return formatWrittenNumber(value, { decimals: fx.decimals, mark: like.mark, group: like.group || (like.mark === ',' ? '.' : ',') });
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
        return { value: parseWrittenNumber(text).value, callout: item.getAttribute('data-callout') || '' };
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
        svg += '<circle class="pt' + (point.callout ? ' is-marked' : '') + '" cx="' + point.x.toFixed(1) + '" cy="' + point.y.toFixed(1) + '" r="' + (point.callout ? 9 : 6) + '" style="--at:' + (lengths[index] / total).toFixed(3) + '"/>';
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

  /* ---- fx-funnel: the conversion badges between the stages (computed from the numbers), shown with the stage below ---- */
  effects.push({
    name: 'funnel',
    selector: '.fx-funnel',
    /** Works out the percentage between each two stages and adds one badge per gap. */
    build(el) {
      const stages = Array.from(el.querySelectorAll(':scope > ol > li'));
      const numbers = stages.map(stage => Math.max(0, parseWrittenNumber((stage.querySelector('span') || stage).textContent).value));
      // bar widths follow the numbers (at least 30 %, and never narrower than their words: CSS), in a run-time style that only reaches this funnel (@scope without a prelude)
      const style = document.createElement('style');
      style.setAttribute('data-fx-runtime', '');
      const first = numbers[0] > 0 ? numbers[0] : 1;
      style.textContent = '@scope { ' + numbers.map((number, index) =>
        ':scope > ol > li:nth-child(' + (index + 1) + ') { width: ' + clamp(number / first * 100, 30, 100).toFixed(1) + '%; }').join(' ') + ' }';
      el.appendChild(style);
      for (let index = 1; index < stages.length; index++) {
        const badge = document.createElement('div');
        badge.className = 'badge';
        badge.setAttribute('data-fx-runtime', '');
        badge.setAttribute('aria-hidden', 'true');
        badge.style.setProperty('--i', index - 1);
        badge.textContent = numbers[index - 1] > 0 ? Math.round(numbers[index] / numbers[index - 1] * 100) + ' %' : '–';
        el.appendChild(badge);
      }
    },
    /** The slide comes on screen: with Back or less motion nothing travels. */
    enter(el, scene, info) {
      el.classList.toggle('is-instant', !!(info.showEndState || info.reduced));
    },
    /** A click: a badge shows once the stage below it is shown. */
    step(el, step, scene, info) {
      el.classList.toggle('is-instant', !!(info.showEndState || info.reduced));
      const stages = Array.from(el.querySelectorAll(':scope > ol > li'));
      el.querySelectorAll(':scope > .badge').forEach((badge, index) => {
        const next = stages[index + 1];
        const nextStep = next ? Number(next.getAttribute('data-reveal-step')) || index + 2 : 0;
        badge.classList.toggle('is-on', nextStep > 0 && nextStep <= step);
      });
    },
    /** The slide goes: back to the start. */
    leave(el) {
      el.classList.remove('is-instant');
      el.querySelectorAll(':scope > .badge').forEach(badge => badge.classList.remove('is-on'));
    },
  });

  /* ---- fx-heatmap: draws the calendar squares from the digit string (0 to 4, one per day) and sweeps them on ---- */
  effects.push({
    name: 'heatmap',
    selector: '.fx-heatmap',
    canvasDrawing: true,   // the editor's canvas shows its drawing (a still copy's run-time parts) around the written texts
    /** Reads data-levels and builds the grid of squares (also shown without the script). */
    build(el) {
      const digits = (el.getAttribute('data-levels') || '').replace(/[^0-4]/g, '');
      const weeks = Math.max(1, Math.ceil(digits.length / 7));
      const grid = document.createElement('div');
      grid.className = 'grid';
      grid.setAttribute('data-fx-runtime', '');
      grid.setAttribute('aria-hidden', 'true');
      grid.style.setProperty('--weeks', weeks);
      for (let index = 0; index < weeks * 7; index++) {
        const cell = document.createElement('div');
        cell.className = 'cell l' + (digits[index] || '0');
        cell.style.cssText = '--w:' + Math.floor(index / 7) + '; --d:' + (index % 7);
        grid.appendChild(cell);
      }
      el.appendChild(grid);
    },
    /** The slide comes on screen: sweep the squares on (or show them all). */
    enter(el, scene, info) {
      el.classList.remove('is-playing', 'is-done');
      void el.offsetWidth;
      el.classList.add(info.showEndState || info.reduced ? 'is-done' : 'is-playing');
    },
    /** The slide goes: back to the empty grid. */
    leave(el) {
      el.classList.remove('is-playing', 'is-done');
    },
  });

  /* ---- fx-map-pins: pins drop one per click (the CSS does the moving; this only starts it and skips it for Back and less motion) ---- */
  effects.push({
    name: 'map-pins',
    selector: '.fx-map-pins',
    /** The slide comes on screen: with Back or less motion the pins just appear. */
    enter(el, scene, info) {
      el.classList.toggle('is-instant', !!(info.showEndState || info.reduced));
    },
    /** A click: the first call after Back stays instant, later clicks animate. */
    step(el, step, scene, info) {
      el.classList.toggle('is-instant', !!(info.showEndState || info.reduced));
    },
    /** The slide goes: back to the start. */
    leave(el) {
      el.classList.remove('is-instant');
    },
  });

  /* ---- fx-equation: adds the + and = signs between the tiles; clicks slide the tiles together and land the result ---- */
  effects.push({
    name: 'equation',
    selector: '.fx-equation',
    /** One sign between each two tiles: + between the parts, = before the last tile. */
    build(el) {
      const tiles = el.querySelectorAll(':scope > li').length;
      for (let index = 1; index < tiles; index++) {
        const sign = document.createElement('span');
        const isEquals = index === tiles - 1;
        sign.className = 'op' + (isEquals ? ' is-equals' : '');
        sign.setAttribute('data-fx-runtime', '');
        sign.setAttribute('aria-hidden', 'true');
        sign.style.gridColumn = String(index * 2);
        sign.textContent = isEquals ? '=' : '+';
        el.appendChild(sign);
      }
    },
    /** The slide comes on screen: with Back or less motion nothing travels. */
    enter(el, scene, info) {
      el.classList.toggle('is-instant', !!(info.showEndState || info.reduced));
      this.measure(el);
    },
    /** Measures how far the row must shift right so the parts before the = are centred; kept in a run-time style (--fx-eq-off). */
    measure(el) {
      const tiles = el.querySelectorAll(':scope > li');
      if (tiles.length < 2) return;
      const lastPart = tiles[tiles.length - 2], result = tiles[tiles.length - 1];
      const tail = (result.offsetLeft + result.offsetWidth) - (lastPart.offsetLeft + lastPart.offsetWidth);
      let style = el.querySelector(':scope > style[data-fx-runtime]');
      if (!style) {
        style = document.createElement('style');
        style.setAttribute('data-fx-runtime', '');
        el.appendChild(style);
      }
      style.textContent = '@scope { :scope { --fx-eq-off: ' + Math.round(tail / 2) + 'px; } }';
    },
    /** Click 1: tiles slide together and the + signs pop. Click 2: the = and the result land. */
    step(el, step, scene, info) {
      el.classList.toggle('is-instant', !!(info.showEndState || info.reduced));
      const result = el.querySelector(':scope > li[data-reveal-step]');
      const resultStep = result ? Number(result.getAttribute('data-reveal-step')) || 2 : 2;
      el.classList.toggle('is-joined', step >= resultStep - 1);
      el.classList.toggle('is-solved', step >= resultStep);
    },
    /** The slide goes: back to the start. */
    leave(el) {
      el.classList.remove('is-instant', 'is-joined', 'is-solved');
    },
  });

  /* ---- fx-mind-map: a centre bubble; one curved branch grows per click and its bubble pops at the end ---- */
  effects.push({
    name: 'mind-map',
    selector: '.fx-mind-map',
    /** Reads the centre text and the topics, and draws the branches and bubbles (all in their end state). */
    build(el) {
      const width = 1280, height = 540, radiusX = 440, radiusY = 185;
      const centerX = width / 2, centerY = height / 2;
      const centerText = (el.querySelector('.mm-center') || {}).textContent || '';
      const items = Array.from(el.querySelectorAll('.mm-topics > li'));
      const stage = document.createElement('div');
      stage.className = 'mm-stage';
      stage.setAttribute('data-fx-runtime', '');
      stage.setAttribute('aria-hidden', 'true');
      const svgNs = 'http://www.w3.org/2000/svg';
      const lines = document.createElementNS(svgNs, 'svg');
      lines.setAttribute('class', 'mm-lines');
      lines.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
      stage.appendChild(lines);
      const bubbles = [];
      items.forEach((item, index) => {
        const angle = -Math.PI / 2 + (index / items.length) * Math.PI * 2;
        const x = centerX + Math.cos(angle) * radiusX;
        const y = centerY + Math.sin(angle) * radiusY;
        const stepNumber = Number(item.getAttribute('data-reveal-step')) || index + 1;
        // a gentle curve: the middle of the line is pushed sideways
        const dx = x - centerX, dy = y - centerY, length = Math.hypot(dx, dy) || 1;
        const bendX = centerX + dx / 2 - (dy / length) * length * 0.2;
        const bendY = centerY + dy / 2 + (dx / length) * length * 0.2;
        const path = document.createElementNS(svgNs, 'path');
        path.setAttribute('d', 'M' + centerX + ' ' + centerY + ' Q' + bendX.toFixed(1) + ' ' + bendY.toFixed(1) + ' ' + x.toFixed(1) + ' ' + y.toFixed(1));
        path.setAttribute('pathLength', '1');
        path.setAttribute('class', 'mm-line mm-c' + (index % 4));
        path.setAttribute('data-mm-step', stepNumber);
        lines.appendChild(path);
        const bubble = document.createElement('div');
        bubble.className = 'mm-bubble mm-c' + (index % 4);
        bubble.setAttribute('data-mm-step', stepNumber);
        bubble.style.left = x.toFixed(1) + 'px';
        bubble.style.top = y.toFixed(1) + 'px';
        bubble.textContent = item.textContent.trim();
        bubbles.push(bubble);
      });
      const core = document.createElement('div');
      core.className = 'mm-bubble mm-core';
      core.style.left = centerX + 'px';
      core.style.top = centerY + 'px';
      core.textContent = centerText.trim();
      stage.appendChild(core);
      bubbles.forEach(bubble => stage.appendChild(bubble));
      el.appendChild(stage);
      el.classList.add('fx-drawn');   // (the CSS hides the plain texts only while the drawing is there; a class, not :has())
      el._fx = { timers: [] };
    },
    /** Makes sure the timer list exists. */
    enter(el) {
      el._fx = el._fx || { timers: [] };
    },
    /** Shows the branches up to this click; a jump (Back, less motion) happens without animation. */
    step(el, step, scene, info) {
      el._fx = el._fx || { timers: [] };
      if (info.showEndState || info.reduced) {
        el.classList.add('mm-instant');
        el._fx.timers.push(setTimeout(() => el.classList.remove('mm-instant'), 80));
      }
      el.querySelectorAll('[data-mm-step]').forEach(part => part.classList.toggle('is-on', Number(part.getAttribute('data-mm-step')) <= step));
    },
    /** Stops timers and goes back to the empty start. */
    leave(el) {
      if (el._fx) el._fx.timers.forEach(clearTimeout);
      el._fx = { timers: [] };
      el.classList.remove('mm-instant');
      el.querySelectorAll('[data-mm-step]').forEach(part => part.classList.remove('is-on'));
    },
  });

  /* ---- fx-cycle: steps on a ring; a comet travels round, one step per click, then keeps circling slowly ---- */
  effects.push({
    name: 'cycle',
    selector: '.fx-cycle',
    /** Reads the steps and draws the ring, the comet and the step bubbles (all lit: the end state). */
    build(el) {
      const centerX = 640, centerY = 270, radius = 200;
      const items = Array.from(el.querySelectorAll('.cy-steps > li'));
      const stage = document.createElement('div');
      stage.className = 'cy-stage';
      stage.setAttribute('data-fx-runtime', '');
      stage.setAttribute('aria-hidden', 'true');
      stage.innerHTML = '<div class="cy-ring"></div><div class="cy-progress"></div><div class="cy-comet"><div class="cy-tail"></div><div class="cy-head"></div></div>';
      // a small arrowhead halfway between two steps, pointing clockwise
      items.forEach((item, index) => {
        const middle = ((index + 0.5) / items.length) * 360;
        const arrow = document.createElement('div');
        arrow.className = 'cy-arrow';
        arrow.style.left = (centerX + Math.sin(middle * Math.PI / 180) * radius).toFixed(1) + 'px';
        arrow.style.top = (centerY - Math.cos(middle * Math.PI / 180) * radius).toFixed(1) + 'px';
        arrow.style.transform = 'rotate(' + middle.toFixed(1) + 'deg)';
        stage.appendChild(arrow);
      });
      items.forEach((item, index) => {
        const angle = (index / items.length) * Math.PI * 2;
        const node = document.createElement('div');
        node.className = 'cy-node';
        node.style.left = (centerX + Math.sin(angle) * radius).toFixed(1) + 'px';
        node.style.top = (centerY - Math.cos(angle) * radius).toFixed(1) + 'px';
        const number = document.createElement('b');
        number.textContent = index + 1;
        const label = document.createElement('span');
        label.textContent = item.textContent.trim();
        node.append(number, label);
        stage.appendChild(node);
      });
      el.appendChild(stage);
      el.classList.add('fx-drawn');   // (the CSS hides the plain texts only while the drawing is there; a class, not :has())
      el._fx = { timers: [], anim: null, angle: 0, count: items.length };
    },
    /** Makes sure the state object exists. */
    enter(el) {
      if (!el._fx) el._fx = { timers: [], anim: null, angle: 0, count: el.querySelectorAll('.cy-node').length };
    },
    /** Lights the steps up to this click and sends the comet to the latest one (the last click starts the slow loop). */
    step(el, step, scene, info) {
      this.enter(el);
      const state = el._fx;
      const comet = el.querySelector('.cy-comet');
      const nodes = Array.from(el.querySelectorAll('.cy-node'));
      if (!comet || !nodes.length) return;
      const count = nodes.length, gap = 360 / count;
      const instant = info.showEndState || info.reduced;
      const from = this.currentAngle(state);
      this.stopMotion(state);
      if (instant) {
        el.classList.add('cy-instant');
        state.timers.push(setTimeout(() => el.classList.remove('cy-instant'), 80));
      }
      nodes.forEach((node, index) => node.classList.toggle('is-lit', index < step));
      // arrowhead i (between step i and i+1) lights when the ring has passed it; the last one when the loop closes
      el.querySelectorAll('.cy-arrow').forEach((arrow, index) => arrow.classList.toggle('is-lit', index < count - 1 ? step >= index + 2 : step >= count));
      const progress = el.querySelector('.cy-progress');
      if (progress) {
        if (step < 1) progress.style.removeProperty('--cy-p');
        else progress.style.setProperty('--cy-p', (step >= count ? 360 : (step - 1) * gap) + 'deg');
      }
      if (step < 1) {
        comet.classList.remove('is-flying');
        comet.style.transform = '';
        state.angle = 0;
        return;
      }
      const target = (Math.min(step, count) - 1) * gap;
      comet.classList.add('is-flying');
      comet.style.transform = 'rotate(' + target + 'deg)';
      state.angle = target;
      const last = step >= count;
      if (instant) {
        if (last && !info.reduced) this.startLoop(el, target);
        return;
      }
      // the first click starts one gap behind the first step; Back rewinds from where the comet is
      const start = step === 1 ? target - gap : Math.max(from, target - 360);
      state.anim = comet.animate([{ transform: 'rotate(' + start + 'deg)' }, { transform: 'rotate(' + target + 'deg)' }], { duration: 900, easing: 'cubic-bezier(.5, 0, .2, 1)', fill: 'forwards' });
      if (last) state.timers.push(setTimeout(() => this.startLoop(el, target), 900));
    },
    /** The comet circles slowly and endlessly, from this angle. */
    startLoop(el, angle) {
      const comet = el.querySelector('.cy-comet');
      if (!comet || !el._fx || isCalmMotion()) return;   // (Settings › Calm motion: the comet stays where it is, round 26B)
      if (el._fx.anim) el._fx.anim.cancel();
      el._fx.loopStart = angle;
      el._fx.anim = comet.animate([{ transform: 'rotate(' + angle + 'deg)' }, { transform: 'rotate(' + (angle + 360) + 'deg)' }], { duration: 9000, iterations: Infinity, easing: 'linear' });
    },
    /** Where the comet is now, in degrees (a running loop is read from its time). */
    currentAngle(state) {
      if (state.anim && state.loopStart !== undefined && state.anim.effect && state.anim.effect.getTiming().iterations === Infinity) {
        return state.loopStart + 360 * ((Number(state.anim.currentTime) % 9000) / 9000);
      }
      return state.angle;
    },
    /** Cancels the running animation and timers of the state. */
    stopMotion(state) {
      state.timers.forEach(clearTimeout);
      state.timers = [];
      if (state.anim) state.anim.cancel();
      state.anim = null;
      state.loopStart = undefined;
    },
    /** Nothing keeps running: back to the dim start. */
    leave(el) {
      if (el._fx) this.stopMotion(el._fx);
      const comet = el.querySelector('.cy-comet');
      if (comet) { comet.style.transform = ''; comet.classList.remove('is-flying'); }
      el.classList.remove('cy-instant');
      el.querySelectorAll('.cy-node, .cy-arrow').forEach(part => part.classList.remove('is-lit'));
      const progress = el.querySelector('.cy-progress');
      if (progress) progress.style.removeProperty('--cy-p');
      if (el._fx) el._fx.angle = 0;
    },
  });

  /* ---- fx-iceberg: click 1 drops the camera below the water line and fades the hidden items in ---- */
  effects.push({
    name: 'iceberg',
    selector: '.fx-iceberg',
    /** Shows the start (step 0) or the dive (step 1 and more); `instant` skips the glide. */
    show(element, step, instant) {
      if (instant) element.classList.add('fx-instant');
      element.classList.toggle('fx-open', step >= 1);
      if (instant) { void element.offsetWidth; element.classList.remove('fx-instant'); }
    },
    /** A click of the slide. */
    step(element, step, scene, info) { this.show(element, step, info.showEndState || info.reduced); },
    /** The slide goes: back to the start. */
    leave(element) { this.show(element, 0, true); },
  });

  /* ---- fx-matrix: the chips fly in with CSS; this only makes Back and less motion jump to the end at once ---- */
  effects.push({
    name: 'matrix',
    selector: '.fx-matrix',
    /** A click of the slide: when it is a jump (Back, less motion) the chips land without flying. */
    step(element, step, scene, info) {
      if (!info.showEndState && !info.reduced) return;
      element.classList.add('fx-instant');
      void element.offsetWidth;
      element.classList.remove('fx-instant');
    },
  });

  /* ---- fx-kanban: each click moves one card to its next lane (from the card's data-path); run-time copies of the cards stack in the lanes ---- */
  effects.push({
    name: 'kanban',
    selector: '.fx-kanban',
    lanes: { todo: 0, doing: 1, done: 2 },
    /** Reads every card's data-path, plans which click moves which card, and adds the click markers and run-time card copies. */
    build(element) {
      if (element._fx) element._fx.timers.forEach(clearTimeout);
      element._fx = { timers: [], plan: [] };
      const ghosts = document.createElement('div');
      ghosts.className = 'fx-ghosts';
      ghosts.setAttribute('data-fx-runtime', '');
      ghosts.setAttribute('aria-hidden', 'true');
      let click = 0;
      element.querySelectorAll('.fx-cards > .fx-card').forEach(card => {
        const path = (card.getAttribute('data-path') || '').toLowerCase().split(/\s+/).filter(word => word in this.lanes).map(word => this.lanes[word]);
        if (!path.length) path.push(0);
        const clicks = [];
        for (let move = 1; move < path.length; move++) clicks.push(++click);
        const ghost = document.createElement('div');
        ghost.className = 'fx-ghost';
        const text = document.createElement('span');
        text.textContent = card.textContent.trim();
        ghost.appendChild(text);
        ghosts.appendChild(ghost);
        element._fx.plan.push({ ghost, path, clicks, lane: -1 });
      });
      element.appendChild(ghosts);
      for (let number = 1; number <= click; number++) {
        const marker = document.createElement('i');
        marker.className = 'fx-step';
        marker.setAttribute('data-fx-runtime', '');
        marker.setAttribute('aria-hidden', 'true');
        marker.setAttribute('data-reveal-step', number);
        element.appendChild(marker);
      }
      this.place(element, 0, true);
    },
    /** Puts every card copy in its lane for click `step`, stacked from the top; a card that changes lane lifts, slides and drops. */
    place(element, step, instant) {
      const state = element._fx;
      if (!state) return;
      if (instant) element.classList.add('fx-instant');
      const filled = [0, 0, 0];
      state.plan.forEach(entry => {
        const moves = entry.clicks.filter(number => number <= step).length;
        const lane = entry.path[moves];
        const row = filled[lane]++;
        entry.ghost.classList.remove('fx-at-0', 'fx-at-1', 'fx-at-2');
        entry.ghost.classList.add('fx-at-' + lane);
        entry.ghost.classList.toggle('fx-moved', moves > 0);
        entry.ghost.style.translate = 'calc(' + lane + ' * var(--pitch)) ' + (row * 70) + 'px';
        if (!instant && entry.lane !== -1 && entry.lane !== lane) this.lift(element, entry.ghost);
        entry.lane = lane;
      });
      if (instant) { void element.offsetWidth; element.classList.remove('fx-instant'); }
    },
    /** Plays the lift-and-drop animation on one card copy for a little over a second. */
    lift(element, ghost) {
      ghost.classList.remove('fx-moving');
      void ghost.offsetWidth;
      ghost.classList.add('fx-moving');
      element._fx.timers.push(setTimeout(() => ghost.classList.remove('fx-moving'), 1250));
    },
    /** A click of the slide. */
    step(element, step, scene, info) { this.place(element, step, info.showEndState || info.reduced); },
    /** A still copy: every card in its last lane, copies shown instead of the written cards. */
    still(element) { this.place(element, 9999, true); element.classList.add('fx-still'); },
    /** A still copy before the first click: every card in the first lane. */
    first(element) { this.place(element, 0, true); element.classList.add('fx-still'); },
    /** The slide goes: timers stopped, every card back in To do. */
    leave(element) {
      if (!element._fx) return;
      element._fx.timers.forEach(clearTimeout);
      element._fx.timers = [];
      element.querySelectorAll('.fx-moving').forEach(ghost => ghost.classList.remove('fx-moving'));
      this.place(element, 0, true);
    },
  });

  /* ---- fx-orbit: items circle (CSS); each click stops on the next item, grows it and shows its description ---- */
  effects.push({
    name: 'orbit',
    selector: '.fx-orbit',
    /** Adds one click marker per item and the caption that shows the chosen item's description. */
    build(element) {
      const count = element.querySelectorAll('.fx-items > li').length;
      for (let number = 1; number <= count; number++) {
        const marker = document.createElement('i');
        marker.className = 'fx-step';
        marker.setAttribute('data-fx-runtime', '');
        marker.setAttribute('aria-hidden', 'true');
        marker.setAttribute('data-reveal-step', number);
        element.appendChild(marker);
      }
      const caption = document.createElement('div');
      caption.className = 'fx-caption';
      caption.setAttribute('data-fx-runtime', '');
      caption.setAttribute('aria-hidden', 'true');
      caption.appendChild(document.createElement('b'));
      caption.appendChild(document.createElement('span'));
      element.appendChild(caption);
    },
    /** Shows click `step`: 0 = orbiting; 1 and more = stopped with that item chosen. */
    show(element, step, instant) {
      if (instant) element.classList.add('fx-instant');
      const items = Array.from(element.querySelectorAll('.fx-items > li'));
      const chosen = step >= 1 ? items[Math.min(step, items.length) - 1] : null;
      items.forEach(item => item.classList.toggle('fx-on', item === chosen));
      element.classList.toggle('fx-paused', !!chosen);
      if (instant || !chosen) element.classList.toggle('fx-frozen', instant && !!chosen);   // a jump to the end stands still in fixed places
      const caption = element.querySelector('.fx-caption');
      if (chosen && caption) {
        const title = chosen.querySelector('b'), text = chosen.querySelector('span');
        caption.firstChild.textContent = title ? title.textContent : '';
        caption.lastChild.textContent = text ? text.textContent : '';
      }
      if (instant) { void element.offsetWidth; element.classList.remove('fx-instant'); }
    },
    /** A click of the slide. */
    step(element, step, scene, info) { this.show(element, step, info.showEndState || info.reduced); },
    /** A still copy: no chosen item, no run-time classes left. */
    still(element) { this.show(element, 0, true); },
    /** The slide goes: orbiting again. */
    leave(element) { this.show(element, 0, true); },
  });

  /* ---- fx-constellation: draws the stars and the shape from data-points; click 1 connects them and lights the name ---- */
  effects.push({
    name: 'constellation',
    selector: '.fx-constellation',
    /** data-points "x,y x,y; x,y x,y" (0 to 100) as a list of lines, each a list of [x, y]; wrong pairs are skipped. */
    readPoints(text) {
      return String(text || '').split(';').map(part => part.trim().split(/\s+/).map(pair => {
        const numbers = pair.split(',').map(Number);
        return numbers.length === 2 && numbers.every(Number.isFinite) ? [clamp(numbers[0], 0, 100), clamp(numbers[1], 0, 100)] : null;
      }).filter(Boolean)).filter(line => line.length > 0);
    },
    /** One SVG element with the given attributes. */
    make(tag, attributes) {
      const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
      Object.keys(attributes).forEach(name => node.setAttribute(name, attributes[name]));
      return node;
    },
    /** Builds the run-time sky: background stars, the lines of the shape and the stars on its corners. */
    build(element) {
      const lines = this.readPoints(element.getAttribute('data-points'));
      const place = point => [Math.round((560 + point[0] * 4.8) * 10) / 10, Math.round((10 + point[1] * 4.8) * 10) / 10];   // a square of 480 on the right of the 1280 x 500 sky
      const sky = this.make('svg', { class: 'fx-sky', viewBox: '0 0 1280 500', 'data-fx-runtime': '', 'aria-hidden': 'true' });
      const stars = this.make('g', {}), strokes = this.make('g', { class: 'fx-lines' }), nodes = this.make('g', {});
      for (let index = 0; index < 90; index++) {
        const random = name => seededRandom('constellation ' + name + index);
        stars.appendChild(this.make('circle', {
          class: 'fx-star', cx: Math.round(random('x') * 1280), cy: Math.round(random('y') * 500), r: (0.8 + random('r') * 1.5).toFixed(1),
          style: '--tw:' + (2.5 + random('t') * 3.5).toFixed(1) + 's;--td:-' + (random('d') * 5).toFixed(1) + 's',
        }));
      }
      let segments = 0;
      lines.forEach(line => { segments += Math.max(0, line.length - 1); });
      const gap = Math.min(0.14, 1.3 / Math.max(1, segments));   // seconds between one line starting and the next
      let drawn = 0;
      const seen = new Set();
      lines.forEach(line => {
        line.forEach((point, index) => {
          const [x, y] = place(point);
          const delay = ((index === 0 ? drawn : drawn + index - 1) * gap).toFixed(2) + 's';   // a star lights when its line starts
          if (index > 0) {
            const [fromX, fromY] = place(line[index - 1]);
            strokes.appendChild(this.make('line', { class: 'fx-line', x1: fromX, y1: fromY, x2: x, y2: y, pathLength: 1, style: '--dl:' + ((drawn + index - 1) * gap).toFixed(2) + 's' }));
          }
          if (seen.has(x + ',' + y)) return;
          seen.add(x + ',' + y);
          nodes.appendChild(this.make('circle', { class: 'fx-halo', cx: x, cy: y, r: 14, style: '--dl:' + delay }));
          nodes.appendChild(this.make('circle', { class: 'fx-node', cx: x, cy: y, r: 4, style: '--dl:' + delay }));
        });
        drawn += Math.max(0, line.length - 1);
      });
      sky.append(stars, strokes, nodes);
      element.appendChild(sky);
    },
    /** Shows the start (step 0) or the connected shape (step 1 and more); `instant` skips the animation. */
    show(element, step, instant) {
      if (instant) element.classList.add('fx-instant');
      element.classList.toggle('fx-open', step >= 1);
      if (instant) { void element.offsetWidth; element.classList.remove('fx-instant'); }
    },
    /** A click of the slide. */
    step(element, step, scene, info) { this.show(element, step, info.showEndState || info.reduced); },
    /** The slide goes: back to loose stars. */
    leave(element) { this.show(element, 0, true); },
  });

  /* ---- fx-kinetic: each word hit shakes the whole line and flashes it; Back shows the finished sentence ---- */
  /** Stops the timers and the shake animations. */
  function kineticStop(el) {
    if (!el._fx) return;
    el._fx.timers.forEach(timer => clearTimeout(timer));
    el._fx.timers = [];
    el._fx.anims.forEach(animation => animation.cancel());
    el._fx.anims = [];
  }
  /** One camera shake and a light flash of the line; `strength` is 1 for a word and 2 for the key word. */
  function kineticHit(el, strength) {
    const move = amount => (amount * strength) + 'px';
    el._fx.anims.push(el.animate([
      { translate: '0 0', rotate: '0deg' },
      { translate: move(-12) + ' ' + move(6), rotate: (-0.5 * strength) + 'deg', offset: .2 },
      { translate: move(10) + ' ' + move(-7), rotate: (0.4 * strength) + 'deg', offset: .45 },
      { translate: move(-5) + ' ' + move(3), rotate: '0deg', offset: .7 },
      { translate: '0 0', rotate: '0deg' },
    ], { duration: 340, easing: 'ease-out' }));
    el._fx.anims.push(el.animate([{ filter: 'brightness(' + (1 + 0.5 * strength) + ')' }, { filter: 'none' }], { duration: 280, easing: 'ease-out' }));
  }
  effects.push({
    name: 'kinetic',
    selector: '.fx-kinetic',
    /** Starts with empty timers (an old run is stopped first). */
    build(el) {
      kineticStop(el);
      el._fx = { timers: [], anims: [] };
    },
    /** The slide comes on: a hit is timed for every word's slam; Back or less motion shows the sentence finished. */
    enter(el, scene, info) {
      const state = el._fx;
      if (!state) return;
      kineticStop(el);
      if (info.showEndState || info.reduced) { el.classList.add('is-end'); return; }
      el.classList.remove('is-end');
      const style = getComputedStyle(el);
      const base = (parseFloat(style.getPropertyValue('--scene-enter-delay')) || 300) + 700;
      const stagger = parseFloat(style.getPropertyValue('--split-stagger')) || 420;
      const hits = new Map();   // word number -> is it the key word
      el.querySelectorAll('.split-part').forEach(part => {
        const number = Number(part.style.getPropertyValue('--i')) || 0;
        hits.set(number, hits.get(number) || !!part.closest('.key'));
      });
      hits.forEach((isKey, number) => {
        state.timers.push(setTimeout(() => kineticHit(el, isKey ? 2 : 1), base + number * stagger + 250));
      });
    },
    /** The slide goes: stop everything and go back to the start state. */
    leave(el) {
      if (!el._fx) return;
      kineticStop(el);
      el.classList.remove('is-end');
    },
  });

  /* ---- fx-decode: a headline of flickering glyphs that resolves left to right into the real text ---- */
  const DECODE_GLYPHS = '#$%&*+<>/=?!0123456789ABCDEFXZ@';
  /** Stops the decode timer. */
  function decodeStop(el) {
    if (!el._fx) return;
    el._fx.timers.forEach(timer => clearInterval(timer));
    el._fx.timers = [];
  }
  /** Draws one frame: the first `done` letters are the real text, the others are glyphs picked from the seed. */
  function decodeDraw(el, done, frame) {
    const state = el._fx;
    state.letters.forEach((letter, index) => {
      const real = index < done;
      const pick = Math.floor(seededRandom(state.text + ':' + frame + ':' + index) * DECODE_GLYPHS.length);
      const glyph = real ? letter.character : DECODE_GLYPHS.charAt(pick);
      const className = real ? 'is-real' : (index === done ? 'is-front' : '');
      setPlainText(letter.span, glyph);
      if (letter.span.className !== className) letter.span.className = className;
    });
  }
  /** Shows the real text and lets the subtitle in. */
  function decodeFinish(el) {
    decodeStop(el);
    decodeDraw(el, el._fx.letters.length, 0);
    el.classList.add('is-decoded');
  }
  effects.push({
    name: 'decode',
    selector: '.fx-decode',
    /** Adds the glyph layer (one span per letter, words kept whole) and shows the scrambled start. */
    build(el) {
      decodeStop(el);
      el._fx = null;
      const title = el.querySelector(':scope > .fx-decode-title');
      if (!title) return;
      const text = title.textContent.replace(/\s+/g, ' ').trim();
      const layer = document.createElement('div');
      layer.className = 'fx-decode-glyphs';
      layer.setAttribute('data-fx-runtime', '');
      layer.setAttribute('aria-hidden', 'true');
      const letters = [];
      text.split(' ').forEach((word, wordIndex) => {
        if (wordIndex > 0) layer.appendChild(document.createTextNode(' '));
        const holder = document.createElement('span');
        holder.className = 'fx-decode-word';
        Array.from(word).forEach(character => {
          const span = document.createElement('span');
          holder.appendChild(span);
          letters.push({ character, span });
        });
        layer.appendChild(holder);
      });
      el.appendChild(layer);
      el._fx = { timers: [], text, letters };
      decodeDraw(el, 0, 0);
    },
    /** The slide comes on: flicker, then resolve one letter after another; the end state at once for Back or less motion. */
    enter(el, scene, info) {
      const state = el._fx;
      if (!state) return;
      decodeStop(el);
      el.classList.remove('is-decoded');
      if (info.showEndState || info.reduced) { decodeFinish(el); return; }
      const total = state.letters.length;
      const startDelay = 800;
      const perLetter = clamp(1600 / Math.max(total, 1), 35, 110);
      const started = performance.now();
      let frame = 0;
      state.timers.push(setInterval(() => {
        frame++;
        const done = Math.floor((performance.now() - started - startDelay) / perLetter);
        if (done >= total) { decodeFinish(el); return; }
        decodeDraw(el, Math.max(0, done), frame);
      }, 45));
    },
    /** The slide goes: stop and go back to the scrambled start. */
    leave(el) {
      if (!el._fx) return;
      decodeStop(el);
      el.classList.remove('is-decoded');
      decodeDraw(el, 0, 0);
    },
    /** Still resolving while its timer runs (render_check waits for the real text: deckSettled). */
    settled(el) { return !el._fx || !el._fx.timers.length; },
  });

  /* ---- fx-split-flap: a departure board; each letter flips through the alphabet and lands on the message ---- */
  const FLAP_LETTERS = " ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,:-/!?&'·";
  const FLAP_STEP_MS = 60;   // one flip; the whole board lands in about 2 s
  /** Builds one flap cell with its four halves (new top, old bottom, falling top flap, rising bottom flap). */
  function flapMakeCell() {
    const element = document.createElement('span');
    element.className = 'fx-flap-cell';
    const make = name => {
      const half = document.createElement('span');
      half.className = 'fx-flap-half ' + name;
      const glyph = document.createElement('i');
      half.appendChild(glyph);
      element.appendChild(half);
      return { element: half, glyph };
    };
    const top = make('top');
    const bottom = make('bottom');
    const flapTop = make('flap-top');
    const flapBottom = make('flap-bottom');
    return { element, top, bottom, flapTop, flapBottom, parts: [top, bottom, flapTop, flapBottom], shown: ' ', anims: [], target: ' ' };
  }
  /** Stops the board's timer and removes every flap animation. */
  function flapStop(el) {
    const state = el._fx;
    if (!state) return;
    state.timers.forEach(timer => clearInterval(timer));
    state.timers = [];
    state.cells.forEach(cell => { cell.anims.forEach(animation => animation.cancel()); cell.anims = []; });
  }
  /** Puts `character` on all four halves of a cell at once, without movement. */
  function flapSet(cell, character) {
    cell.anims.forEach(animation => animation.cancel());
    cell.anims = [];
    cell.parts.forEach(part => setPlainText(part.glyph, character));
    cell.shown = character;
  }
  /** One flap: the top half falls away (showing the old letter) and the bottom half swings down (the new letter). */
  function flapFlip(cell, character) {
    cell.anims.forEach(animation => animation.cancel());
    cell.anims = [];
    setPlainText(cell.top.glyph, character);
    setPlainText(cell.bottom.glyph, cell.shown);
    setPlainText(cell.flapTop.glyph, cell.shown);
    setPlainText(cell.flapBottom.glyph, character);
    const half = FLAP_STEP_MS / 2;
    cell.anims.push(cell.flapTop.element.animate([
      { transform: 'rotateX(0deg)', opacity: 1 },
      { transform: 'rotateX(-90deg)', opacity: 1, offset: .98 },
      { transform: 'rotateX(-90deg)', opacity: 0 },
    ], { duration: half, easing: 'ease-in', fill: 'forwards' }));
    cell.anims.push(cell.flapBottom.element.animate([
      { transform: 'rotateX(90deg)' },
      { transform: 'rotateX(0deg)' },
    ], { duration: half, delay: half, easing: 'ease-out', fill: 'both' }));
    cell.shown = character;
  }
  /** The little clack when a letter lands. */
  function flapLand(cell) {
    cell.anims.push(cell.element.animate([
      { transform: 'translateY(0)' },
      { transform: 'translateY(3px) scaleY(.96)', offset: .4 },
      { transform: 'none' },
    ], { duration: 160, delay: FLAP_STEP_MS, easing: 'ease-out' }));
  }
  /** Ends the run: every cell shows its letter and the timer is gone. */
  function flapFinish(el) {
    flapStop(el);
    el._fx.cells.forEach(cell => flapSet(cell, cell.target));
  }
  effects.push({
    name: 'split-flap',
    selector: '.fx-split-flap',
    /** Reads the lines (capitals, padded to the longest) and adds the board of blank cells. */
    build(el) {
      flapStop(el);
      el._fx = null;
      const lines = Array.from(el.querySelectorAll(':scope > p')).map(line => line.textContent.replace(/\s+/g, ' ').trim().toUpperCase());
      const longest = Math.max(0, ...lines.map(line => Array.from(line).length));
      const columns = clamp(longest, 8, 26);
      const letters = Array.from(new Set(Array.from(FLAP_LETTERS + lines.join(''))));
      const board = document.createElement('div');
      board.className = 'fx-flap-board';
      board.style.setProperty('--cols', columns);
      board.setAttribute('data-fx-runtime', '');
      board.setAttribute('aria-hidden', 'true');
      const cells = [];
      lines.forEach((line, rowIndex) => {
        const row = document.createElement('div');
        row.className = 'fx-flap-row';
        const characters = Array.from(line);
        for (let column = 0; column < columns; column++) {
          const cell = flapMakeCell();
          cell.target = characters[column] || ' ';
          cell.row = rowIndex;
          cell.column = column;
          row.appendChild(cell.element);
          cells.push(cell);
        }
        board.appendChild(row);
      });
      el.appendChild(board);
      el._fx = { timers: [], cells, letters, text: lines.join('|') };
      cells.forEach(cell => flapSet(cell, ' '));
    },
    /** The slide comes on: every letter flips a few times through the alphabet and lands; the end state at once for Back or less motion. */
    enter(el, scene, info) {
      const state = el._fx;
      if (!state) return;
      flapStop(el);
      state.cells.forEach(cell => flapSet(cell, ' '));
      if (info.showEndState || info.reduced) { flapFinish(el); return; }
      const size = state.letters.length;
      const plans = [];
      let lastTick = 0;
      state.cells.forEach(cell => {
        if (cell.target === ' ') return;
        const random = number => seededRandom(state.text + ':' + cell.row + ':' + cell.column + ':' + number);
        const count = 4 + Math.floor(random(1) * 6);   // (4 to 9 flips; rows and columns start a little apart)
        const start = 3 + cell.row * 2 + Math.floor(cell.column * 0.4 + random(2) * 2);
        plans.push({ cell, count, start });
        lastTick = Math.max(lastTick, start + count);
      });
      let tick = 0;
      state.timers.push(setInterval(() => {
        tick++;
        plans.forEach(plan => {
          const flip = tick - plan.start + 1;   // 1 … count while this cell is flipping
          if (flip < 1 || flip > plan.count) return;
          const position = state.letters.indexOf(plan.cell.target) - plan.count + flip;
          flapFlip(plan.cell, state.letters[((position % size) + size) % size]);
          if (flip === plan.count) flapLand(plan.cell);
        });
        if (tick > lastTick + 4) flapFinish(el);
      }, FLAP_STEP_MS));
    },
    /** The slide goes: stop and clear the board. */
    leave(el) {
      if (!el._fx) return;
      flapStop(el);
      el._fx.cells.forEach(cell => flapSet(cell, ' '));
    },
  });

  /* ---- fx-word-cloud: the words fly in from scattered places and settle into the cloud, then float gently ---- */
  /** Stops and removes every animation the effect started. */
  function cloudStop(el) {
    if (!el._fx) return;
    el._fx.anims.forEach(animation => animation.cancel());
    el._fx.anims = [];
  }
  /** The theme's easing curve (a CSS variable), or a plain one. */
  function cloudEasing(name, fallback) {
    const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return value || fallback;
  }
  effects.push({
    name: 'word-cloud',
    selector: '.fx-word-cloud',
    /** Nothing to add: the words are the authored list items. */
    build(el) {
      cloudStop(el);
      el._fx = { anims: [] };
    },
    /** The slide comes on: each word flies in from its own place (the same in both windows), then floats. */
    enter(el, scene, info) {
      if (!el._fx) return;
      cloudStop(el);
      el.classList.add('is-shown');
      const seed = el.textContent.replace(/\s+/g, ' ').trim();
      const ease = cloudEasing('--ease-out', 'ease-out');
      Array.from(el.querySelectorAll(':scope > li')).forEach((word, index) => {
        const random = number => seededRandom(seed + ':' + index + ':' + number);
        const flyMs = 750 + random(1) * 350;
        const delay = 150 + index * 40;
        if (!info.showEndState && !info.reduced) {
          // start somewhere inside the cloud's own box, so the flight never crosses the title
          const startX = random(2) * Math.max(0, el.offsetWidth - word.offsetWidth);
          const startY = random(3) * Math.max(0, el.offsetHeight - word.offsetHeight);
          const from = 'translate(' + Math.round(startX - word.offsetLeft) + 'px, ' + Math.round(startY - word.offsetTop) + 'px) rotate(' + Math.round((random(4) - 0.5) * 160) + 'deg) scale(.3)';
          el._fx.anims.push(word.animate([{ transform: from, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: flyMs, delay, easing: ease, fill: 'backwards' }));
        }
        if (!info.reduced && !isCalmMotion()) {   // (the floating goes on until Settings › Calm motion is on, round 26B)
          const reach = ((random(6) - 0.5) * 14).toFixed(1) + 'px ' + ((random(7) - 0.5) * 18).toFixed(1) + 'px';
          const start = info.showEndState ? 0 : delay + flyMs;
          el._fx.anims.push(word.animate([{ translate: '0 0' }, { translate: reach }], { duration: 3000 + random(5) * 2500, delay: start, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out' }));
        }
      });
    },
    /** The slide goes: remove the animations and hide the words again. */
    leave(el) {
      if (!el._fx) return;
      cloudStop(el);
      el.classList.remove('is-shown');
    },
  });

  /* ---- fx-terminal: a terminal window; one command is typed per click, then its output lines appear ---- */
  /** The authored lines as groups: each command with the output lines that follow it. */
  function terminalGroups(el) {
    const groups = [];
    el.querySelectorAll(':scope > .fx-term-body > p').forEach(line => {
      const text = line.textContent.replace(/\s+/g, ' ').trim();
      if (line.classList.contains('cmd')) groups.push({ command: text, outputs: [] });
      else if (groups.length) groups[groups.length - 1].outputs.push(text);
    });
    return groups;
  }
  /** One line of the live screen: a command (prompt, typed text, cursor) or an output line. */
  function terminalRow(kind, text) {
    const row = document.createElement('div');
    row.className = 'fx-term-line ' + kind;
    if (kind === 'cmd') {
      const prompt = document.createElement('span');
      prompt.className = 'fx-term-prompt';
      row.appendChild(prompt);
    }
    const typed = document.createElement('span');
    typed.textContent = text;
    row.appendChild(typed);
    if (kind === 'cmd') {
      const caret = document.createElement('span');
      caret.className = 'fx-term-caret';
      row.appendChild(caret);
    }
    return { row, typed, text };
  }
  /** Stops every timer of the terminal. */
  function terminalStop(el) {
    if (!el._fx) return;
    el._fx.timers.forEach(timer => clearTimeout(timer));
    el._fx.timers = [];
  }
  /** Shows the first `count` commands with all their output at once; the empty prompt waits below. */
  function terminalShow(el, count) {
    const state = el._fx;
    state.rows.forEach((group, index) => {
      const visible = index < count;
      group.command.row.hidden = !visible;
      group.command.row.classList.remove('is-active');
      group.command.typed.textContent = group.command.text;
      group.outputs.forEach(output => { output.row.hidden = !visible; });
    });
    state.idle.row.hidden = false;
    state.idle.row.classList.add('is-active');
    state.shown = count;
  }
  /** Types the command of group `index` letter by letter, then shows its output lines one by one. */
  function terminalType(el, index) {
    const state = el._fx;
    const group = state.rows[index];
    const characters = Array.from(group.command.text);
    const later = (action, milliseconds) => state.timers.push(setTimeout(action, milliseconds));
    state.idle.row.hidden = true;
    group.command.row.hidden = false;
    group.command.row.classList.add('is-active');
    group.command.typed.textContent = '';
    // each output line, then the waiting prompt
    const showOutput = outputIndex => {
      if (outputIndex === 0) group.command.row.classList.remove('is-active');
      if (outputIndex >= group.outputs.length) {
        state.idle.row.hidden = false;
        state.idle.row.classList.add('is-active');
        return;
      }
      group.outputs[outputIndex].row.hidden = false;
      later(() => showOutput(outputIndex + 1), 170);
    };
    let typedCount = 0;
    const typeNext = () => {
      typedCount++;
      setPlainText(group.command.typed, characters.slice(0, typedCount).join(''));
      if (typedCount < characters.length) later(typeNext, 40 + seededRandom(group.command.text + ':' + typedCount) * 50);
      else later(() => showOutput(0), 420);
    };
    later(typeNext, 250);
  }
  effects.push({
    name: 'terminal',
    selector: '.fx-terminal',
    /** Reads the lines and adds the live screen: one row per line, all hidden, and the empty prompt. */
    build(el) {
      const screen = document.createElement('div');
      screen.className = 'fx-term-screen';
      screen.setAttribute('data-fx-runtime', '');
      screen.setAttribute('aria-hidden', 'true');
      const rows = terminalGroups(el).map(group => ({
        command: terminalRow('cmd', group.command),
        outputs: group.outputs.map(text => terminalRow('out', text)),
      }));
      rows.forEach(group => {
        screen.appendChild(group.command.row);
        group.outputs.forEach(output => screen.appendChild(output.row));
      });
      const idle = terminalRow('cmd', '');
      screen.appendChild(idle.row);
      el.appendChild(screen);
      el._fx = { timers: [], rows, idle, shown: 0 };
      terminalShow(el, 0);
    },
    /** The slide comes on: an empty screen with the blinking prompt. */
    enter(el) {
      if (!el._fx) return;
      terminalStop(el);
      terminalShow(el, 0);
      el.classList.add('is-running');
    },
    /** Click N: command N is typed with its output; Back or less motion shows the screen at once. */
    step(el, step, scene, info) {
      const state = el._fx;
      if (!state) return;
      terminalStop(el);
      const wanted = clamp(step, 0, state.rows.length);
      if (info.showEndState || info.reduced || wanted !== state.shown + 1) { terminalShow(el, wanted); return; }
      terminalShow(el, state.shown);   // a command still being typed is finished first
      terminalType(el, wanted - 1);
      state.shown = wanted;
    },
    /** The slide goes: stop and clear the screen. */
    leave(el) {
      if (!el._fx) return;
      terminalStop(el);
      el.classList.remove('is-running');
      terminalShow(el, 0);
    },
  });

  /* ---- fx-before-after: click 1 sweeps the divider across with a bounce; the divider can be dragged ---- */
  effects.push({
    name: 'before-after',
    selector: '.fx-before-after',
    /** The divider's place (in percent of the width) `seconds` after the sweep began: from the right edge to the left, then a damped bounce to the middle. */
    sweepAt(seconds) {
      if (seconds < 0.9) {
        const u = seconds / 0.9;
        const eased = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
        return 94 - 88 * eased;
      }
      const u = seconds - 0.9;
      return 50 - 44 * Math.exp(-4.5 * u) * Math.cos(9.5 * u);
    },
    /** Listens to the divider: drag with mouse, pen or finger (nothing here reaches the slide's own click and swipe). */
    enter(el, scene, info) {
      this.leave(el);
      const divider = el.querySelector('.ba-divider');
      if (!divider) return;
      const fx = el._fx = { frame: 0, listeners: [], fromEnd: !!info.showEndState };
      let dragging = false;
      const on = (type, handler) => { divider.addEventListener(type, handler); fx.listeners.push([type, handler]); };
      let lastSent = 0;
      // Sets the divider from the pointer and tells the other window (at most every 50 ms, and always on release).
      const moveTo = (event, force) => {
        const box = el.getBoundingClientRect();
        const place = clamp((event.clientX - box.left) / box.width * 100, 0, 100);
        el.style.setProperty('--ba-pos', place.toFixed(2) + '%');
        const now = performance.now();
        if (force || now - lastSent >= 50) { lastSent = now; effectSend(el, { pos: place }); }
      };
      on('pointerdown', event => {
        event.stopPropagation();
        dragging = true;
        cancelAnimationFrame(fx.frame);
        try { divider.setPointerCapture(event.pointerId); } catch (error) { /* the pointer is already gone */ }
        moveTo(event);
      });
      on('pointermove', event => { if (dragging) { event.stopPropagation(); moveTo(event); } });
      ['pointerup', 'pointercancel'].forEach(type => on(type, event => { if (dragging) moveTo(event, true); dragging = false; event.stopPropagation(); }));
      ['click', 'dblclick', 'mousedown', 'touchstart', 'touchend'].forEach(type => on(type, event => event.stopPropagation()));
    },
    /** The other window's divider position (a drag there). */
    message(el, data) {
      const fx = el._fx;
      if (!fx || !data || !Number.isFinite(data.pos)) return;
      cancelAnimationFrame(fx.frame);
      el.style.setProperty('--ba-pos', clamp(data.pos, 0, 100).toFixed(2) + '%');
    },
    /** Click 1: the sweep (at once after Back or with less motion); step 0: the start place. */
    step(el, step, scene, info) {
      const fx = el._fx;
      if (!fx) return;
      cancelAnimationFrame(fx.frame);
      const instant = fx.fromEnd || info.reduced;
      fx.fromEnd = false;
      if (step < 1) { el.style.removeProperty('--ba-pos'); return; }
      if (instant) { el.style.setProperty('--ba-pos', '50%'); return; }
      const begin = performance.now();
      const tick = now => {
        const seconds = (now - begin) / 1000;
        const place = seconds >= 2.2 ? 50 : this.sweepAt(seconds);
        el.style.setProperty('--ba-pos', place.toFixed(2) + '%');
        if (seconds < 2.2) fx.frame = requestAnimationFrame(tick);
      };
      fx.frame = requestAnimationFrame(tick);
    },
    /** Stops the sweep and the listeners; the divider goes back to its start place. */
    leave(el) {
      const fx = el._fx;
      if (!fx) return;
      cancelAnimationFrame(fx.frame);
      const divider = el.querySelector('.ba-divider');
      if (divider) fx.listeners.forEach(([type, handler]) => divider.removeEventListener(type, handler));
      el._fx = null;
      el.style.removeProperty('--ba-pos');
    },
  });

  /* ---- fx-balance: the beam tips with the weight (data-weight) of the items dropped on each pan ---- */
  effects.push({
    name: 'balance',
    selector: '.fx-balance',
    /** Adds the run-time marker that carries how far the beam leans (the CSS reads it). */
    build(el) {
      const marker = document.createElement('i');
      marker.setAttribute('data-fx-runtime', '');
      marker.setAttribute('aria-hidden', 'true');
      marker.setAttribute('data-lean', '0');
      el.appendChild(marker);
    },
    /** How far the beam leans (-4 to 4) with the items shown up to `step`: more weight on the cons tips it right. */
    leanAt(el, step) {
      let pros = 0;
      let cons = 0;
      el.querySelectorAll('.bal-item').forEach(item => {
        if (Number(item.dataset.revealStep) > step) return;
        const weight = Number(item.dataset.weight) || 1;
        if (item.closest('.bal-cons')) cons += weight; else pros += weight;
      });
      return clamp(Math.round(cons - pros), -4, 4);
    },
    /** Writes the lean for `step` into the marker. */
    setLean(el, step) {
      const marker = el.querySelector(':scope > [data-fx-runtime][data-lean]');
      if (marker) marker.setAttribute('data-lean', String(this.leanAt(el, step)));
    },
    /** The slide comes on: coming back with Back or with less motion, the beam jumps to its place. */
    enter(el, scene, info) {
      el._fx = { fresh: !!info.showEndState };
      el.classList.toggle('fx-instant', !!info.showEndState || !!info.reduced);
    },
    /** A click: the beam tips toward the heavier side and settles with a small wobble. */
    step(el, step, scene, info) {
      const fx = el._fx || (el._fx = { fresh: false });
      if (fx.fresh) fx.fresh = false;
      else if (!info.reduced) el.classList.remove('fx-instant');
      this.setLean(el, step);
    },
    /** Back to the start: an empty, level scale. */
    leave(el) {
      el._fx = null;
      el.classList.remove('fx-instant');
      this.setLean(el, 0);
    },
    /** A still copy: the end state. */
    still(el) {
      this.setLean(el, Infinity);
    },
    /** A still copy before the first click: a level scale. */
    first(el) { this.setLean(el, 0); },
  });

  /* ---- fx-versus: the halves slide in and VS slams down on click 1 (CSS plays it; the script only keeps Back instant) ---- */
  effects.push({
    name: 'versus',
    selector: '.fx-versus',
    /** The slide comes on: coming back with Back, everything is in place at once. */
    enter(el, scene, info) {
      el._fx = { fresh: !!info.showEndState };
      el.classList.toggle('fx-instant', !!info.showEndState);
    },
    /** After the first call the animations play normally again. */
    step(el) {
      const fx = el._fx || (el._fx = { fresh: false });
      if (fx.fresh) fx.fresh = false;
      else el.classList.remove('fx-instant');
    },
    /** Back to the start. */
    leave(el) {
      el._fx = null;
      el.classList.remove('fx-instant');
    },
  });

  /* ---- fx-plans: the recommended card lifts and glows on click 1 (CSS plays it; the script keeps Back instant and stops the glow) ---- */
  effects.push({
    name: 'plans',
    selector: '.fx-plans',
    /** The slide comes on: the glow may run; coming back with Back, the card is in place at once. */
    enter(el, scene, info) {
      el._fx = { fresh: !!info.showEndState };
      el.classList.remove('fx-paused');
      el.classList.toggle('fx-instant', !!info.showEndState);
    },
    /** After the first call the transitions play normally again. */
    step(el) {
      const fx = el._fx || (el._fx = { fresh: false });
      if (fx.fresh) fx.fresh = false;
      else el.classList.remove('fx-instant');
    },
    /** The slide goes: the running glow stops. */
    leave(el) {
      el._fx = null;
      el.classList.remove('fx-instant');
      el.classList.add('fx-paused');
    },
  });

  /* ---- fx-ranking: rows glide to their final place with the FLIP technique, their numbers count ---- */
  effects.push({
    name: 'ranking',
    selector: '.fx-ranking',
    /** The place (0 = top) of every row at click `step`: rows clicked so far sit in their final place, the rest fill the other places in their start order. */
    slotsAt(rows, step) {
      const waiting = rows.map((row, index) => index).filter(index => Number(rows[index].dataset.revealStep) > step);
      const freeSlots = waiting.slice();
      waiting.sort((a, b) => (Number(rows[a].dataset.start) || a + 1) - (Number(rows[b].dataset.start) || b + 1) || a - b);
      const slots = rows.map((row, index) => index);
      waiting.forEach((rowIndex, position) => { slots[rowIndex] = freeSlots[position]; });
      return slots;
    },
    /** Puts the rows in their places (CSS order); with `animate`, each row glides from where it was and its number counts. */
    place(el, slots, animate) {
      const fx = el._fx;
      const rows = Array.from(el.querySelectorAll('.rank-row'));
      const first = rows.map(row => row.getBoundingClientRect().top);
      fx.animations.forEach(animation => animation.cancel());
      fx.animations = [];
      rows.forEach((row, index) => {
        row.style.order = slots[index];
        const number = row.querySelector('.rank-num');
        if (number) number.style.setProperty('--rk-num', slots[index] + 1);
      });
      if (animate) {
        const scale = el.getBoundingClientRect().width / el.offsetWidth || 1;
        let moved = 0;
        rows.forEach((row, index) => {
          const shift = (first[index] - row.getBoundingClientRect().top) / scale;
          if (Math.abs(shift) < 1) return;
          const timing = { duration: 750, delay: moved * 70, easing: 'cubic-bezier(.3, 1.25, .5, 1)', fill: 'backwards' };
          moved += 1;
          fx.animations.push(row.animate([{ transform: 'translateY(' + shift + 'px)' }, { transform: 'none' }], timing));
          const number = row.querySelector('.rank-num');
          if (number) fx.animations.push(number.animate([{ '--rk-num': String(fx.slots[index] + 1) }, { '--rk-num': String(slots[index] + 1) }], timing));
        });
      }
      fx.slots = slots;
    },
    /** The slide comes on: nothing placed yet; the first step sets the start order at once. */
    enter(el) {
      this.leave(el);
      el._fx = { slots: null, animations: [] };
    },
    /** A click: rows up to this click glide to their final place. */
    step(el, step, scene, info) {
      const fx = el._fx;
      if (!fx) return;
      const rows = Array.from(el.querySelectorAll('.rank-row'));
      this.place(el, this.slotsAt(rows, step), !!fx.slots && !info.reduced);
    },
    /** Stops the animations and puts the rows back in their written order. */
    leave(el) {
      const fx = el._fx;
      if (fx) fx.animations.forEach(animation => animation.cancel());
      el._fx = null;
      el.querySelectorAll('.rank-row').forEach(row => {
        row.style.removeProperty('order');
        const number = row.querySelector('.rank-num');
        if (number) number.style.removeProperty('--rk-num');
      });
    },
  });

  /* ---- fx-device: only switches the effect on (the CSS does the scrolling, floating and the click-1 move) ---- */
  effects.push({ name: 'device', selector: '.fx-device' });

  /* ---- fx-browser: types the address (a run-time copy of the text), adds a loading bar; click 1 starts the CSS sequence ---- */
  effects.push({
    name: 'browser',
    selector: '.fx-browser',
    /** Adds the typed-address copy and the loading bar after the authored parts. */
    build(el) {
      const url = el.querySelector('.fx-url');
      const text = url ? url.textContent.trim() : '';
      const typed = document.createElement('span');
      typed.className = 'fx-typed';
      typed.setAttribute('data-fx-runtime', '');
      typed.setAttribute('aria-hidden', 'true');
      typed.textContent = text;
      typed.style.setProperty('--n', Math.max(1, text.length));
      const loading = document.createElement('span');
      loading.className = 'fx-loading';
      loading.setAttribute('data-fx-runtime', '');
      loading.setAttribute('aria-hidden', 'true');
      el.appendChild(typed);
      el.appendChild(loading);
    },
    /** The slide comes on screen: wait for click 1. */
    enter(el, scene, info) {
      el.classList.remove('fx-done');
      el._fx = { fresh: true };
    },
    /** Click 1 plays the sequence; arriving already past it (Back, less motion) shows the finished page at once. */
    step(el, step, scene, info) {
      const state = el._fx || (el._fx = { fresh: true });
      const jump = state.fresh || info.showEndState || info.reduced;
      state.fresh = false;
      el.classList.toggle('fx-done', step >= 1 && jump);
    },
    /** The slide goes: back to the waiting state. */
    leave(el) {
      el.classList.remove('fx-done');
      el._fx = null;
    }
  });

  /* ---- fx-chat: one message per click, each after a short "typing..." bubble; the older ones glide up ---- */
  effects.push({
    name: 'chat',
    selector: '.fx-chat',
    /** Adds the "typing..." bubble as the last child. */
    build(el) {
      const typing = document.createElement('div');
      typing.className = 'fx-msg them fx-typing';
      typing.setAttribute('data-fx-runtime', '');
      typing.setAttribute('aria-hidden', 'true');
      typing.innerHTML = '<span class="fx-avatar"></span><span class="fx-bubble"><i></i><i></i><i></i></span>';
      el.appendChild(typing);
    },
    /** The slide comes on screen: no message yet. */
    enter(el) {
      this.stop(el);
      el._fx = { timer: 0, pending: null, anims: [], shown: 0, fresh: true };
      el.querySelectorAll('.fx-msg[data-reveal-step]').forEach(msg => msg.classList.remove('fx-in', 'fx-pop'));
    },
    /** Click n: typing, then message n; arriving at once (Back, less motion, first call) shows messages 1 to n. */
    step(el, step, scene, info) {
      const state = el._fx || (el._fx = { timer: 0, pending: null, anims: [], shown: 0, fresh: true });
      const messages = Array.from(el.querySelectorAll('.fx-msg[data-reveal-step]'));
      const numberOf = msg => Number(msg.getAttribute('data-reveal-step'));
      this.finishPending(el);
      const jump = state.fresh || info.showEndState || info.reduced || step !== state.shown + 1;
      state.fresh = false;
      state.shown = step;
      if (jump) {
        messages.forEach(msg => { msg.classList.toggle('fx-in', numberOf(msg) <= step); msg.classList.remove('fx-pop'); });
        this.typingBubble(el).classList.remove('fx-on');
        return;
      }
      const next = messages.filter(msg => numberOf(msg) === step);
      if (!next.length) return;
      const typing = this.typingBubble(el);
      typing.classList.toggle('me', next[0].classList.contains('me'));
      typing.classList.toggle('them', !next[0].classList.contains('me'));
      const from = next[0].querySelector('.fx-avatar'), to = typing.querySelector('.fx-avatar');
      if (to) to.textContent = from ? from.textContent : '';
      this.glide(el, () => typing.classList.add('fx-on'));
      state.pending = next;
      state.timer = setTimeout(() => this.finishPending(el), 950);
    },
    /** The slide goes: stop everything and hide the messages again. */
    leave(el) {
      this.stop(el);
      el.querySelectorAll('.fx-msg[data-reveal-step]').forEach(msg => msg.classList.remove('fx-in', 'fx-pop'));
      el._fx = null;
    },
    /** The run-time "typing..." bubble of this chat. */
    typingBubble(el) { return el.querySelector('.fx-typing'); },
    /** Shows the waiting message now (the typing bubble goes). */
    finishPending(el) {
      const state = el._fx;
      if (!state || !state.pending) return;
      clearTimeout(state.timer);
      const messages = state.pending;
      state.pending = null;
      const typing = this.typingBubble(el);
      this.glide(el, () => {
        typing.classList.remove('fx-on');
        messages.forEach(msg => msg.classList.add('fx-in', 'fx-pop'));
      });
    },
    /** Runs `change` (which adds or removes something at the bottom) and slides the bubbles that were there to their new place. */
    glide(el, change) {
      const state = el._fx;
      const before = Array.from(el.children).filter(child => child.offsetParent).map(child => [child, child.offsetTop]);
      change();
      if (!state || motion.reduced) return;
      before.forEach(([child, top]) => {
        const delta = top - child.offsetTop;
        if (!delta || !child.offsetParent) return;
        state.anims.push(child.animate({ translate: ['0 ' + delta + 'px', '0 0'] }, { duration: 450, easing: 'cubic-bezier(.2,.75,.2,1)' }));
      });
    },
    /** Clears the timer and any running slide. */
    stop(el) {
      const state = el._fx;
      if (!state) return;
      clearTimeout(state.timer);
      state.anims.forEach(anim => anim.cancel());
      state.anims = [];
      state.pending = null;
      const typing = el.querySelector('.fx-typing');
      if (typing) typing.classList.remove('fx-on');
    }
  });

  /* ---- fx-notifications: only switches the effect on (the CSS stacks the notifications and buzzes at each click) ---- */
  effects.push({ name: 'notifications', selector: '.fx-notifications' });

  /* ---- fx-code-diff: only switches the effect on (the CSS applies one hunk per click) ---- */
  effects.push({ name: 'code-diff', selector: '.fx-code-diff' });

  /* ---- fx-photo-pile: each click drops one photo onto the table (random but seeded angle, a bounce, a shadow that tightens) ---- */
  effects.push({
    name: 'photo-pile',
    selector: '.fx-photo-pile',
    /** The slide comes on screen: an empty table. */
    enter(el) {
      this.clear(el);
      el._fx = { anims: new Map(), shown: 0, fresh: true };
    },
    /** Click n: photo n drops; arriving at once (Back, less motion, first call) puts photos 1 to n down without animation. */
    step(el, step, scene, info) {
      const state = el._fx || (el._fx = { anims: new Map(), shown: 0, fresh: true });
      const jump = state.fresh || info.showEndState || info.reduced || step !== state.shown + 1;
      state.fresh = false;
      state.shown = step;
      el.querySelectorAll('.fx-photo').forEach(photo => {
        const number = Number(photo.getAttribute('data-reveal-step'));
        const playing = state.anims.get(photo);
        if (number > step) {
          if (playing) { playing.cancel(); state.anims.delete(photo); }
          return;
        }
        if (playing) return;
        state.anims.set(photo, this.drop(el, photo, number, !jump && number === step));
      });
    },
    /** The slide goes: the table is empty again. */
    leave(el) {
      this.clear(el);
      el._fx = null;
    },
    /** Stops and removes every photo animation of this pile. */
    clear(el) {
      if (el._fx) el._fx.anims.forEach(anim => anim.cancel());
      if (el._fx) el._fx.anims.clear();
    },
    /** Where photo `number` ends up: its slot from the CSS plus a seeded shift and angle (the same in both windows). */
    pose(photo, number) {
      const style = getComputedStyle(photo);
      const seed = photo.textContent.trim() + '|' + number;
      return {
        x: (parseFloat(style.getPropertyValue('--x')) || 0) + (seededRandom(seed + 'x') - .5) * 24,
        y: (parseFloat(style.getPropertyValue('--y')) || 0) + (seededRandom(seed + 'y') - .5) * 40,
        rot: (seededRandom(seed + 'r') - .5) * 12,
        side: seededRandom(seed + 's') - .5
      };
    },
    /** Puts the photo down; with `animate` it falls from above, lands, bounces twice and settles. */
    drop(el, photo, number, animate) {
      const pose = this.pose(photo, number);
      const at = (x, y, rot, scale) => 'translate(' + x.toFixed(1) + 'px, ' + y.toFixed(1) + 'px) rotate(' + rot.toFixed(2) + 'deg) scale(' + scale + ')';
      const near = '0 8px 16px rgb(0 0 0 / .4)';
      const landed = { transform: at(pose.x, pose.y, pose.rot, 1), boxShadow: near, opacity: 1 };
      if (!animate) return photo.animate([landed, landed], { duration: 0, fill: 'forwards' });
      const startY = -(el.clientHeight / 2 + 320);
      const frames = [
        { transform: at(pose.x + pose.side * 260, startY, pose.rot + pose.side * 24, 1.3), boxShadow: '0 110px 60px rgb(0 0 0 / .12)', opacity: 1, easing: 'cubic-bezier(.55,0,.9,.55)' },
        { offset: .5, transform: at(pose.x, pose.y, pose.rot, 1), boxShadow: near, opacity: 1, easing: 'cubic-bezier(.2,.7,.4,1)' },
        { offset: .68, transform: at(pose.x, pose.y - 30, pose.rot - pose.side * 4, 1.03), boxShadow: '0 30px 28px rgb(0 0 0 / .2)', opacity: 1, easing: 'cubic-bezier(.6,0,.9,.5)' },
        { offset: .82, transform: at(pose.x, pose.y, pose.rot, 1), boxShadow: near, opacity: 1, easing: 'cubic-bezier(.2,.7,.4,1)' },
        { offset: .91, transform: at(pose.x, pose.y - 8, pose.rot, 1), boxShadow: '0 14px 20px rgb(0 0 0 / .3)', opacity: 1, easing: 'cubic-bezier(.6,0,.9,.5)' },
        { offset: 1, ...landed }
      ];
      return photo.animate(frames, { duration: 1150, fill: 'forwards' });
    }
  });

  /* ---- fx-timer: exercise countdown ring; real time from timestamps, rose in the last 10 s, pulse and burst at zero ---- */
  effects.push({
    name: 'timer',
    selector: '.fx-timer',
    cue: 'cue.fx.timer',
    /** A running clock counts real minutes: it is settled as soon as it shows (its pulse and burst are animations). */
    settled() { return true; },
    adjust: {
      /** The minutes written in the ring. */
      read(el) { const node = el.querySelector('.timer-minutes'); return clamp(parseInt(node && node.textContent, 10) || 5, 1, 60); },
      /** Writes new minutes into the ring's number. */
      write(el, value) { const node = el.querySelector('.timer-minutes');
        if (node && node.firstChild) node.firstChild.nodeValue = String(clamp(Math.round(value), 1, 60)); },
      min: 1, max: 60, step: 1, label: 'Minutes',
    },
    /** Adds the live ring, the MM:SS readout and the burst holder. */
    build(el) {
      if (el._fx) this.stop(el);   // an old loop of an earlier build must not survive
      el._fx = { raf: 0, start: 0, anims: [], state: 'idle', still: false };
      const live = document.createElement('div');
      live.className = 'timer-live';
      live.setAttribute('data-fx-runtime', '');
      live.setAttribute('aria-hidden', 'true');
      live.innerHTML = '<svg class="timer-ring" viewBox="0 0 400 400"><circle class="timer-arc-live" cx="200" cy="200" r="180" pathLength="100"></circle></svg><span class="timer-readout"></span><span class="timer-burst"></span>';
      el.appendChild(live);
      this.reset(el);
    },
    /** The total time in milliseconds. */
    total(el) { return this.adjust.read(el) * 60000; },
    /** Draws the ring and the MM:SS text for the time still left. */
    show(el, left, total) {
      const seconds = Math.ceil(left / 1000);
      const text = String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0');
      const readout = el.querySelector('.timer-readout');
      if (readout && readout.textContent !== text) readout.textContent = text;
      const arc = el.querySelector('.timer-arc-live');
      if (arc) {
        arc.style.strokeDashoffset = String(100 * (1 - left / total));
        arc.style.opacity = left > 0 ? '1' : '0';
      }
      el.classList.toggle('is-low', left > 0 && seconds <= 10);
    },
    /** Stops the clock and the burst animations. */
    stop(el) {
      const fx = el._fx;
      if (!fx) return;
      cancelAnimationFrame(fx.raf);
      fx.raf = 0;
      fx.anims.forEach(animation => animation.cancel());
      fx.anims = [];
      const burst = el.querySelector('.timer-burst');
      if (burst) burst.textContent = '';
      fx.state = 'idle';
    },
    /** Back to the start: full ring, full time. */
    reset(el) {
      this.stop(el);
      el.classList.remove('is-low', 'is-done');
      const total = this.total(el);
      this.show(el, total, total);
    },
    /** Starts counting down from now; every frame the time left comes from the clock, not from counting frames. */
    start(el, noMotion) {
      const fx = el._fx;
      this.stop(el);
      const total = this.total(el);
      fx.start = performance.now();
      fx.state = 'running';
      const tick = () => {
        if (el._fx !== fx || fx.state !== 'running') return;
        let left = clamp(total - (performance.now() - fx.start), 0, total);
        if (noMotion) left = Math.min(total, Math.ceil(left / 1000) * 1000);
        if (left <= 0) { this.finish(el, noMotion); return; }
        this.show(el, left, total);
        fx.raf = requestAnimationFrame(tick);
      };
      tick();
    },
    /** Zero: empty ring, rose, pulse and a small burst (no motion: just the end state). */
    finish(el, noMotion) {
      const fx = el._fx;
      cancelAnimationFrame(fx.raf);
      fx.raf = 0;
      fx.state = 'done';
      this.show(el, 0, this.total(el));
      el.classList.add('is-done');
      if (!noMotion) this.burst(el);
    },
    /** Sixteen dots fly out of the ring. */
    burst(el) {
      const holder = el.querySelector('.timer-burst');
      if (!holder) return;
      for (let i = 0; i < 16; i++) {
        const dot = document.createElement('i');
        holder.appendChild(dot);
        const angle = (i / 16) * Math.PI * 2 + Math.random() * 0.3;
        const from = 215, to = 300 + Math.random() * 90;
        const move = distance => 'translate(calc(-50% + ' + Math.cos(angle) * distance + 'px), calc(-50% + ' + Math.sin(angle) * distance + 'px))';
        el._fx.anims.push(dot.animate(
          [{ transform: move(from) + ' scale(1)', opacity: 1 }, { transform: move(to) + ' scale(.2)', opacity: 0 }],
          { duration: 1100 + Math.random() * 400, easing: 'cubic-bezier(.1,.7,.3,1)', fill: 'forwards' }
        ));
      }
    },
    enter(el, scene, info) {
      this.reset(el);
      if (info.showEndState) this.finish(el, true);
    },
    step(el, step, scene, info) {
      if (step < 1) { if (el._fx.state !== 'idle') this.reset(el); return; }
      if (info.showEndState) { this.finish(el, true); return; }
      if (el._fx.state === 'idle') this.start(el, info.reduced);
    },
    leave(el) { this.reset(el); },
  });

  /* ---- fx-wheel: spin the wheel; each click spins once and lands on a name picked with seededRandom (same in both windows) ---- */
  const WHEEL_SPIN_MS = 3000;   // one spin; with the winner's two pulses all is settled in about 5 s
  /** A CSS colour as [r, g, b] (0-255), whatever way it is written (a 1-pixel canvas reads it); null when it is none. */
  function wheelRgbOf(css) {
    const canvas = wheelRgbOf.canvas || (wheelRgbOf.canvas = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }));
    const context = canvas.getContext('2d', { willReadFrequently: true });
    context.clearRect(0, 0, 1, 1);
    context.fillStyle = '#000';
    context.fillStyle = String(css || '').trim() || '#000';
    context.fillRect(0, 0, 1, 1);
    const data = context.getImageData(0, 0, 1, 1).data;
    return data[3] ? [data[0], data[1], data[2]] : null;
  }
  /** The contrast of two colours (WCAG: 1 to 21). */
  function wheelContrast(first, second) {
    const light = rgb => rgb.map(value => { value /= 255; return value <= 0.03928 ? value / 12.92 : Math.pow((value + 0.055) / 1.055, 2.4); }).reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0);
    const [high, low] = [light(first), light(second)].sort((a, b) => b - a);
    return (high + 0.05) / (low + 0.05);
  }
  effects.push({
    name: 'wheel',
    selector: '.fx-wheel',
    canvasDrawing: true,   // the editor's canvas shows its drawing (a still copy's run-time parts) around the written texts
    cue: 'cue.fx.wheel',
    /** The names of the authored list, 6 to 10 of them. */
    names(el) {
      return Array.from(el.querySelectorAll('.wheel-names li')).map(item => item.textContent.trim()).filter(Boolean).slice(0, 10);
    },
    /** Builds the wheel (SVG), the pointer and the result box. */
    build(el) {
      el._fx = { timers: [], angle: 0, shown: 0, spinning: false };
      const names = this.names(el);
      const count = names.length;
      if (!count) return;
      const size = 360 / count;
      const radius = 240;
      const point = degrees => (radius * Math.sin(degrees * Math.PI / 180)).toFixed(2) + ' ' + (-radius * Math.cos(degrees * Math.PI / 180)).toFixed(2);
      let svg = '<div class="wheel-rot"><svg class="wheel-svg" viewBox="-250 -250 500 500"><g>';
      names.forEach((name, i) => {
        let colour = i % 4;
        if (i === count - 1 && colour === 0) colour = 4;   // the last piece must differ from the first
        const mid = (i + 0.5) * size;
        svg += '<g class="seg" data-c="' + colour + '"><path d="M0 0 L' + point(i * size) + ' A' + radius + ' ' + radius + ' 0 0 1 ' + point((i + 1) * size) + ' Z"></path>' +
          '<text transform="rotate(' + (mid - 90) + ')" x="' + (radius - 22) + '" y="0" text-anchor="end" dominant-baseline="central" font-size="' + (name.length > 11 ? 20 : 26) + '"></text></g>';
      });
      svg += '</g></svg></div><span class="wheel-hub"></span>';
      const stage = document.createElement('div');
      stage.className = 'wheel-stage';
      stage.setAttribute('data-fx-runtime', '');
      stage.setAttribute('aria-hidden', 'true');
      stage.innerHTML = svg + '<span class="wheel-pointer"></span>';
      stage.querySelectorAll('.seg text').forEach((text, i) => { text.textContent = names[i].length > 16 ? names[i].slice(0, 15) + '…' : names[i]; });
      // the result: "Spinning…" while it turns (seen, not read out), then the winner, read out once (a live region)
      const result = document.createElement('div');
      result.className = 'wheel-result';
      result.setAttribute('data-fx-runtime', '');
      result.innerHTML = '<span class="wheel-status" aria-hidden="true"></span><span class="wheel-name" aria-live="polite" aria-atomic="true"></span>';
      el.appendChild(stage);
      el.appendChild(result);
      this.clear(el);
      this.inks(el);
    },
    /** Each name in the theme colour (background or text colour) that reads best on its own piece's colour. */
    inks(el) {
      const segs = el.querySelectorAll('.wheel-svg .seg');
      if (!segs.length || !el.isConnected) return;
      const style = getComputedStyle(el);
      const background = wheelRgbOf(style.getPropertyValue('--color-background')), text = wheelRgbOf(style.getPropertyValue('--color-text'));
      if (!background || !text) return;
      segs.forEach(seg => {
        const fill = wheelRgbOf(getComputedStyle(seg.querySelector('path')).fill);
        if (fill && wheelContrast(fill, text) > wheelContrast(fill, background)) seg.dataset.ink = 'text'; else delete seg.dataset.ink;
      });
    },
    /** Turns every name so it reads from left to right with the wheel at `angle` (the ones on the left half are flipped). */
    orient(el, angle) {
      const texts = el.querySelectorAll('.wheel-svg .seg text');
      const size = 360 / (texts.length || 1), inset = 240 - 22;
      texts.forEach((text, i) => {
        const mid = (i + 0.5) * size;
        const flip = ((((mid + angle) % 360) + 360) % 360) > 180;   // (0 is the top, clockwise: over 180 is the left half)
        text.setAttribute('transform', 'rotate(' + (flip ? mid + 90 : mid - 90) + ')');
        text.setAttribute('x', String(flip ? -inset : inset));
        text.setAttribute('text-anchor', flip ? 'start' : 'end');
      });
    },
    /** The text under the wheel's result: "Spinning…" while it turns, or nothing. */
    status(el, spinning) {
      const status = el.querySelector('.wheel-result .wheel-status');
      if (status) status.textContent = spinning ? ui('fx.wheelSpinning') : '';
    },
    /** The angle the wheel ends on after spin number `spin` (the pointer is at the top); and the winner. */
    outcome(el, scene, spin) {
      const names = this.names(el);
      const size = 360 / names.length;
      let angle = 0, winner = 0;
      for (let k = 1; k <= spin; k++) {
        const seed = runSeed.value + ' ' + scene.dataset.name + ' ' + k;   // (another run, other winners)
        winner = Math.floor(seededRandom(seed) * names.length);
        const inside = (seededRandom(seed + ' offset') - 0.5) * 0.7 * size;
        const wanted = (((-(winner + 0.5) * size + inside) % 360) + 360) % 360;
        const delta = (((wanted - angle) % 360) + 360) % 360;
        angle += 360 * 5 + delta;
      }
      return { angle, winner, name: names[winner] };
    },
    /** Puts the wheel back to the start: no winner shown. */
    clear(el) {
      const fx = el._fx;
      if (!fx) return;
      fx.timers.forEach(clearTimeout);
      fx.timers = [];
      fx.spinning = false;
      fx.angle = 0;
      fx.shown = 0;
      this.turn(el, 0, false);
      this.orient(el, 0);
      this.status(el, false);
      el.querySelectorAll('.seg.is-winner').forEach(seg => seg.classList.remove('is-winner'));
      const result = el.querySelector('.wheel-result');
      if (result) {
        result.classList.remove('is-won');
        result.querySelector('.wheel-name').textContent = '';
      }
    },
    /** Turns the wheel to an angle, with the slow ease-out spin or at once. */
    turn(el, angle, animated) {
      const spinner = el.querySelector('.wheel-rot');
      if (!spinner) return;
      spinner.style.transition = animated ? 'transform ' + WHEEL_SPIN_MS + 'ms cubic-bezier(.12,.72,.14,1)' : 'none';
      spinner.style.transform = 'rotate(' + angle + 'deg)';
    },
    /** Shows the winning piece and its name big. */
    showWinner(el, winner, name) {
      el.querySelectorAll('.seg.is-winner').forEach(seg => seg.classList.remove('is-winner'));
      const segs = el.querySelectorAll('.seg');
      if (segs[winner]) segs[winner].classList.add('is-winner');
      this.orient(el, el._fx ? el._fx.angle : 0);   // at rest: every name upright again
      this.status(el, false);
      const result = el.querySelector('.wheel-result');
      if (!result) return;
      result.querySelector('.wheel-name').textContent = name;
      result.classList.remove('is-won');
      void result.offsetWidth;
      result.classList.add('is-won');
    },
    enter(el) { this.clear(el); this.inks(el); },
    step(el, step, scene, info) {
      const fx = el._fx;
      if (!fx || !el.querySelector('.wheel-rot')) return;
      if (step === fx.shown) return;
      fx.timers.forEach(clearTimeout);
      fx.timers = [];
      const spinningBefore = fx.spinning;
      fx.spinning = false;
      if (step < 1) { this.clear(el); return; }
      const result = this.outcome(el, scene, step);
      const instant = info.showEndState || info.reduced || step < fx.shown;
      if (spinningBefore) this.turn(el, fx.angle, false);   // an unfinished spin jumps to where it was going
      void el.offsetWidth;
      fx.shown = step;
      fx.angle = result.angle;
      if (instant) {
        this.turn(el, result.angle, false);
        this.showWinner(el, result.winner, result.name);
        return;
      }
      const resultBox = el.querySelector('.wheel-result');
      el.querySelectorAll('.seg.is-winner').forEach(seg => seg.classList.remove('is-winner'));
      if (resultBox) { resultBox.classList.remove('is-won'); resultBox.querySelector('.wheel-name').textContent = ''; }
      fx.spinning = true;
      this.status(el, true);
      this.turn(el, result.angle, true);
      fx.timers.push(setTimeout(() => {
        fx.spinning = false;
        this.showWinner(el, result.winner, result.name);
      }, WHEEL_SPIN_MS + 100));
    },
    leave(el) { this.clear(el); },
  });

  /* ---- fx-scratch: silver foil over the answer; click 1 scratches it away along a path, the mouse can scratch too ---- */
  effects.push({
    name: 'scratch',
    selector: '.fx-scratch',
    cue: 'cue.fx.scratch',
    /** The answer under the foil (the hint label and the presenter's cue). */
    target(el) { const answer = el.querySelector('.scratch-text'); return answer ? answer.textContent : ''; },
    /** Adds the foil canvas and listens to the mouse on it. */
    build(el) {
      const canvas = document.createElement('canvas');
      canvas.className = 'scratch-foil';
      canvas.setAttribute('data-fx-runtime', '');
      canvas.setAttribute('aria-hidden', 'true');
      el.appendChild(canvas);
      const fx = el._fx = { canvas, raf: 0, auto: false, open: false, down: false, moved: false, last: null, from: null, cells: new Set(), sentAt: 0, remote: false, w: 860, h: 380, scale: 2, brush: 32, cols: 40, rows: 18 };
      const position = event => {
        const rect = canvas.getBoundingClientRect();
        return { x: (event.clientX - rect.left) * (fx.w / rect.width), y: (event.clientY - rect.top) * (fx.h / rect.height) };
      };
      canvas.addEventListener('pointerdown', event => {
        event.stopPropagation();
        if (fx.open) return;
        fx.down = true;
        fx.moved = false;
        fx.from = position(event);
        fx.last = fx.from;
        try { canvas.setPointerCapture(event.pointerId); } catch (error) { /* not needed */ }
        this.scratchTo(el, fx.last.x, fx.last.y);
        this.tell(el, { type: 'down', x: fx.last.x / fx.w, y: fx.last.y / fx.h });
      });
      canvas.addEventListener('pointermove', event => {
        if (!fx.down) return;
        event.stopPropagation();
        const point = position(event);
        if (Math.hypot(point.x - fx.from.x, point.y - fx.from.y) > 6) fx.moved = true;
        this.scratchTo(el, point.x, point.y);
        if (performance.now() - fx.sentAt > 60) { fx.sentAt = performance.now(); this.tell(el, { type: 'move', x: point.x / fx.w, y: point.y / fx.h }); }
      });
      ['pointerup', 'pointercancel'].forEach(type => canvas.addEventListener(type, event => { event.stopPropagation(); fx.down = false; }));
      canvas.addEventListener('touchend', event => event.stopPropagation());
      canvas.addEventListener('click', event => {   // a drag is scratching; a plain click still goes on to the slide
        if (fx.moved) { event.stopPropagation(); fx.moved = false; }
      });
      this.reset(el);
    },
    /** Tells the other window about a mouse scratch (not when this came from the other window). */
    tell(el, data) {
      if (el._fx.remote || typeof effectSend !== 'function') return;
      effectSend(el, data);
    },
    /** The other window scratched: do the same here. */
    message(el, data) {
      const fx = el._fx;
      if (!fx || !data || fx.open) return;
      fx.remote = true;
      if (data.type === 'down') fx.last = { x: data.x * fx.w, y: data.y * fx.h };
      if (data.type === 'down' || data.type === 'move') this.scratchTo(el, data.x * fx.w, data.y * fx.h);
      if (data.type === 'open') this.open(el, false);
      fx.remote = false;
    },
    /** A still copy before the first click: the answer under the foil, with its hint (fx-live shows the hint). */
    first(el) { el.classList.add('fx-live', 'fx-first'); },
    /** Paints the silver foil again and forgets what was scratched. */
    reset(el) {
      const fx = el._fx;
      if (!fx) return;
      cancelAnimationFrame(fx.raf);
      fx.raf = 0;
      fx.auto = false;
      fx.open = false;
      fx.down = false;
      fx.last = null;
      fx.cells.clear();
      el.classList.remove('is-open', 'is-instant', 'is-scratching');
      const canvas = fx.canvas;
      fx.w = el.clientWidth || 860;
      fx.h = el.clientHeight || 380;
      canvas.width = fx.w * fx.scale;
      canvas.height = fx.h * fx.scale;
      const ctx = canvas.getContext('2d');
      ctx.setTransform(fx.scale, 0, 0, fx.scale, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
      const foil = ctx.createLinearGradient(0, 0, fx.w, fx.h);
      ['#b4bac4', '#eef0f3', '#9fa6b1', '#e6e9ed', '#a8afba', '#f3f4f6', '#9aa1ac'].forEach((colour, i, all) => foil.addColorStop(i / (all.length - 1), colour));
      ctx.fillStyle = foil;
      ctx.fillRect(0, 0, fx.w, fx.h);
      for (let i = 0; i < 900; i++) {   // fine speckles, decoration only
        ctx.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,.22)' : 'rgba(60,66,78,.10)';
        ctx.fillRect(Math.random() * fx.w, Math.random() * fx.h, 1 + Math.random() * 2.5, 1 + Math.random() * 2.5);
      }
    },
    /** Scratches a line from the last point to this one and counts the covered cells. */
    scratchTo(el, x, y) {
      const fx = el._fx;
      const ctx = fx.canvas.getContext('2d');
      ctx.globalCompositeOperation = 'destination-out';
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = fx.brush * 2;
      ctx.beginPath();
      ctx.moveTo(fx.last ? fx.last.x : x, fx.last ? fx.last.y : y);
      ctx.lineTo(x + 0.01, y);
      ctx.stroke();
      fx.last = { x, y };
      el.classList.add('is-scratching');
      const cellW = fx.w / fx.cols, cellH = fx.h / fx.rows;
      for (let column = 0; column < fx.cols; column++) {
        for (let row = 0; row < fx.rows; row++) {
          if (Math.hypot((column + 0.5) * cellW - x, (row + 0.5) * cellH - y) < fx.brush) fx.cells.add(row * fx.cols + column);
        }
      }
      if (fx.cells.size > fx.cols * fx.rows * 0.55) this.open(el, false);
    },
    /** The foil fades away (at once when `instant`). */
    open(el, instant) {
      const fx = el._fx;
      if (!fx.open && !instant) this.tell(el, { type: 'open' });
      cancelAnimationFrame(fx.raf);
      fx.raf = 0;
      fx.auto = true;
      fx.open = true;
      fx.down = false;
      el.classList.toggle('is-instant', !!instant);
      el.classList.add('is-open');
    },
    /** Scratches the foil away by itself, in a zig-zag over about 1.8 seconds. */
    autoScratch(el) {
      const fx = el._fx;
      fx.auto = true;
      const points = [];
      const passes = 6;
      for (let i = 0; i < passes; i++) {
        const y = 40 + i * (fx.h - 80) / (passes - 1);
        const ends = i % 2 === 0 ? [30, fx.w - 30] : [fx.w - 30, 30];
        points.push({ x: ends[0], y }, { x: ends[1], y });
      }
      const lengths = [0];
      for (let i = 1; i < points.length; i++) lengths.push(lengths[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y));
      const total = lengths[lengths.length - 1];
      const pointAt = distance => {
        let i = 1;
        while (i < points.length - 1 && lengths[i] < distance) i++;
        const part = clamp((distance - lengths[i - 1]) / (lengths[i] - lengths[i - 1] || 1), 0, 1);
        return { x: points[i - 1].x + (points[i].x - points[i - 1].x) * part, y: points[i - 1].y + (points[i].y - points[i - 1].y) * part };
      };
      const begin = performance.now();
      let done = 0;
      fx.last = points[0];
      const frame = () => {
        if (fx.open) return;
        const reached = clamp((performance.now() - begin) / 1800, 0, 1) * total;
        for (let at = done + 20; at < reached; at += 20) { const p = pointAt(at); this.scratchTo(el, p.x, p.y); }
        const p = pointAt(reached);
        this.scratchTo(el, p.x, p.y);
        done = reached;
        if (fx.open) return;
        if (reached >= total) { this.open(el, false); return; }
        fx.raf = requestAnimationFrame(frame);
      };
      frame();
    },
    enter(el) { this.reset(el); },
    step(el, step, scene, info) {
      const fx = el._fx;
      if (!fx) return;
      if (step < 1) { if (fx.auto || fx.open) this.reset(el); return; }
      if (info.showEndState || info.reduced) { this.open(el, true); return; }
      if (!fx.auto) this.autoScratch(el);
    },
    leave(el) { this.reset(el); },
  });

  /* ---- fx-poll: one answer row; the bar grows to its vote count, percentages and winner follow all rows of the poll ---- */
  effects.push({
    name: 'poll',
    selector: '.fx-poll',
    adjust: {
      /** The vote count written in the row. */
      read(el) { const node = el.querySelector('.poll-votes'); return pollVotes(node && node.textContent); },
      /** Writes a new vote count; the other rows of the poll are refreshed (percent, bar length, winner). */
      write(el, value) {
        const node = el.querySelector('.poll-votes');
        if (node && node.firstChild) node.firstChild.nodeValue = String(Math.max(0, Math.round(value)));
        const effect = effects.find(item => item.name === 'poll');
        if (effect) effect.refreshRows(el);
      },
      min: 0, max: 9999, step: 1, label: 'Votes',
    },
    /** The vote count of a row. */
    votes(row) { return this.adjust.read(row); },
    /** The answer rows next to this one (same parent). */
    rowsOf(el) { return Array.from(el.parentElement.querySelectorAll(':scope > .fx-poll')); },
    /** Adds the bar and the percent to a row. */
    build(el) {
      const track = document.createElement('span');
      track.className = 'poll-track';
      track.setAttribute('data-fx-runtime', '');
      track.setAttribute('aria-hidden', 'true');
      track.innerHTML = '<span class="poll-fill"></span>';
      const percent = document.createElement('span');
      percent.className = 'poll-percent';
      percent.setAttribute('data-fx-runtime', '');
      percent.setAttribute('aria-hidden', 'true');
      el.appendChild(track);
      el.appendChild(percent);
      this.refreshRows(el);
    },
    /** Sets bar length, percent and winner of every row of the poll that is built. */
    refreshRows(el) {
      const rows = this.rowsOf(el);
      const figures = pollFigures(rows.map(row => this.votes(row)));   // (bar length and label share one basis: the share of all votes)
      rows.forEach((row, i) => {
        const track = row.querySelector(':scope > .poll-track');
        const percent = row.querySelector(':scope > .poll-percent');
        if (!track || !percent) return;
        track.style.setProperty('--w', String(figures.shares[i]));
        track.style.setProperty('--i', String(i));
        percent.style.setProperty('--i', String(i));
        percent.textContent = figures.percents[i] + '%';
        track.classList.toggle('is-winner', figures.winners[i]);   // the mark sits on a run-time part, never on the authored row
        percent.classList.toggle('is-winner', figures.winners[i]);
      });
    },
    enter(el, scene, info) {
      el.classList.remove('is-grown');
      el.classList.toggle('is-instant', !!(info.showEndState || info.reduced));
      void el.offsetWidth;   // the empty start is painted first, so the bar can grow from it
    },
    step(el, step) {
      el.classList.toggle('is-grown', step >= 1);
    },
    leave(el) {
      el.classList.remove('is-grown', 'is-instant');
    },
  });

  /* ---- fx-emoji-rain: every click lets a shower of emoji (data-emojis) float up from the bottom; stopped in leave ---- */
  effects.push({
    name: 'emoji-rain',
    selector: '.fx-emoji-rain',
    cue: 'cue.fx.emojiRain',
    /** The emoji it sends (the hint label). */
    target(el) { return this.list(el).join(' '); },
    /** The emoji of the data-emojis list. */
    list(el) {
      const found = (el.getAttribute('data-emojis') || '').split(/\s+/).filter(Boolean);
      return found.length ? found : ['👏', '🎉', '❤️', '😂'];
    },
    /** Adds the row of emoji at the bottom and the layer the showers fall in. */
    build(el) {
      el._fx = { timers: [], anims: [], last: 0 };
      const row = document.createElement('div');
      row.className = 'rain-row';
      row.setAttribute('data-fx-runtime', '');
      row.setAttribute('aria-hidden', 'true');
      this.list(el).forEach(emoji => { const item = document.createElement('span'); item.textContent = emoji; row.appendChild(item); });
      const layer = document.createElement('div');
      layer.className = 'rain-layer';
      layer.setAttribute('data-fx-runtime', '');
      layer.setAttribute('aria-hidden', 'true');
      el.appendChild(row);
      el.appendChild(layer);
    },
    /** Lets `count` emoji rise, each with its own size, place, wobble and delay (or only fade, with less motion). */
    shower(el, count, delay, calm) {
      const layer = el.querySelector('.rain-layer');
      if (!layer) return;
      const emojis = this.list(el);
      const width = el.clientWidth || 1280, height = el.clientHeight || 500;
      for (let i = 0; i < count; i++) {
        if (layer.children.length > 140) return;
        const item = document.createElement('span');
        item.textContent = emojis[Math.floor(Math.random() * emojis.length)];
        const size = 44 + Math.random() * 56;
        const x = 20 + Math.random() * (width - 100);
        const wobble = 30 + Math.random() * 50;
        const turn = (Math.random() - 0.5) * 50;
        const rise = height * (0.75 + Math.random() * 0.45);
        item.style.fontSize = size + 'px';
        item.style.left = x + 'px';
        layer.appendChild(item);
        const keys = calm
          ? [{ opacity: 0 }, { opacity: 1, offset: 0.3 }, { opacity: 0 }]
          : [
            { opacity: 0, transform: 'translate(0, 30px) scale(.5) rotate(0deg)' },
            { opacity: 1, offset: 0.1, transform: 'translate(0, ' + (-rise * 0.1) + 'px) scale(1) rotate(0deg)' },
            { offset: 0.35, transform: 'translate(' + wobble + 'px, ' + (-rise * 0.35) + 'px) scale(1) rotate(' + turn + 'deg)' },
            { offset: 0.65, opacity: 1, transform: 'translate(' + (-wobble) + 'px, ' + (-rise * 0.65) + 'px) scale(1) rotate(' + (-turn) + 'deg)' },
            { opacity: 0, transform: 'translate(' + (wobble * 0.5) + 'px, ' + (-rise) + 'px) scale(.9) rotate(' + (turn * 0.5) + 'deg)' },
          ];
        const animation = item.animate(keys, { duration: calm ? 1800 : 2800 + Math.random() * 1600, delay: delay + Math.random() * 500, easing: 'ease-out', fill: 'both' });
        el._fx.anims.push(animation);
        animation.onfinish = () => {
          item.remove();
          el._fx.anims = el._fx.anims.filter(other => other !== animation);
        };
      }
    },
    /** Stops every shower and clears the layer. */
    clear(el) {
      const fx = el._fx;
      if (!fx) return;
      fx.timers.forEach(clearTimeout);
      fx.timers = [];
      fx.anims.forEach(animation => { animation.onfinish = null; animation.cancel(); });
      fx.anims = [];
      fx.last = 0;
      const layer = el.querySelector('.rain-layer');
      if (layer) layer.textContent = '';
      el.classList.remove('is-used');
    },
    enter(el) { this.clear(el); },
    step(el, step, scene, info) {
      const fx = el._fx;
      if (!fx) return;
      const before = fx.last;
      fx.last = step;
      if (step < 1) { this.clear(el); return; }
      el.classList.add('is-used');
      if (info.showEndState || step <= before) return;
      if (info.reduced) { this.shower(el, 8, 0, true); return; }
      for (let wave = 0; wave < 3; wave++) {   // three small waves make it rain
        fx.timers.push(setTimeout(() => this.shower(el, 10, 0, false), wave * 450));
      }
    },
    leave(el) { this.clear(el); },
  });

  /* ---- fx-checklist: the progress bar on top fills with every tick ---- */
  effects.push({
    name: 'checklist',
    selector: '.fx-checklist',
    /** Adds the progress bar (a run-time part; the CSS shows it above the list). */
    build(el) {
      const meter = document.createElement('div');
      meter.className = 'cl-meter';
      meter.setAttribute('data-fx-runtime', '');
      meter.setAttribute('aria-hidden', 'true');
      meter.innerHTML = '<span class="cl-track"><i class="cl-fill"></i></span><b class="cl-count"></b>';
      el.appendChild(meter);
      this.show(el, 0);
    },
    /** Fills the bar and the count for the items ticked up to `step`. */
    show(el, step) {
      const meter = el.querySelector(':scope > .cl-meter[data-fx-runtime]');
      if (!meter) return;
      const items = Array.from(el.querySelectorAll('.big-list > li[data-reveal-step]'));
      const done = items.filter(item => Number(item.dataset.revealStep) <= step).length;
      meter.querySelector('.cl-fill').style.width = (items.length ? done / items.length * 100 : 0) + '%';
      meter.querySelector('.cl-count').textContent = done + ' / ' + items.length;
      meter.toggleAttribute('data-complete', items.length > 0 && done === items.length);
    },
    /** The slide comes on: coming back with Back, the ticks are in place at once. */
    enter(el, scene, info) {
      el._fx = { fresh: !!info.showEndState };
      el.classList.toggle('fx-instant', !!info.showEndState || !!info.reduced);
    },
    /** A click: the bar follows the ticks. */
    step(el, step, scene, info) {
      const fx = el._fx || (el._fx = { fresh: false });
      if (fx.fresh) fx.fresh = false;
      else if (!info.reduced) el.classList.remove('fx-instant');
      this.show(el, step);
    },
    /** Back to the start: an empty bar. */
    leave(el) {
      el._fx = null;
      el.classList.remove('fx-instant');
      this.show(el, 0);
    },
    /** A still copy: the bar full. */
    still(el) {
      this.show(el, Infinity);
    },
    /** A still copy before the first click: an empty bar. */
    first(el) { this.show(el, 0); },
  });

  /* ---- fx-particles: a headline of about 2000 particles that fly in, burst apart on a click and re-form as a second line ---- */
  const PARTICLE_COUNT = 2200;
  const PARTICLE_PAD = 240;   // (the canvas reaches this far past the box, so a burst can fly out)
  const PARTICLE_PUSH_RADIUS = 110;

  /** Splits a text into lines that fit `maxWidth` (the font is already set on the context). */
  function particlesWrap(context, text, maxWidth) {
    const lines = [];
    let line = '';
    text.split(/\s+/).filter(Boolean).forEach(word => {
      const longer = line ? line + ' ' + word : word;
      if (line && context.measureText(longer).width > maxWidth) {
        lines.push(line);
        line = word;
      } else {
        line = longer;
      }
    });
    if (line) lines.push(line);
    return lines;
  }

  /** Draws a text on a hidden canvas and returns PARTICLE_COUNT resting places inside its letters (canvas pixels). */
  function particlesTargets(lineElement, width, height) {
    const style = getComputedStyle(lineElement);
    const text = style.textTransform === 'uppercase' ? lineElement.textContent.toUpperCase() : lineElement.textContent;
    const mask = document.createElement('canvas');
    mask.width = width;
    mask.height = height;
    const context = mask.getContext('2d', { willReadFrequently: true });
    let size = parseFloat(style.fontSize) || 140;
    let lines = [];
    for (let tries = 0; tries < 12; tries++) {   // smaller until the text fits the box
      context.font = style.fontWeight + ' ' + size + 'px ' + style.fontFamily;
      if ('letterSpacing' in context && style.letterSpacing !== 'normal') context.letterSpacing = style.letterSpacing;
      lines = particlesWrap(context, text, width * 0.94);
      if (lines.length * size * 1.05 <= height * 0.92) break;
      size *= 0.9;
    }
    context.fillStyle = '#000';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    const lineHeight = size * 1.05;
    const firstY = height / 2 - lineHeight * (lines.length - 1) / 2;
    lines.forEach((line, index) => context.fillText(line, width / 2, firstY + index * lineHeight));
    const pixels = context.getImageData(0, 0, width, height).data;
    const inside = [];
    for (let y = 0; y < height; y += 2) {
      for (let x = 0; x < width; x += 2) {
        if (pixels[(y * width + x) * 4 + 3] > 128) inside.push([x, y]);
      }
    }
    if (!inside.length) inside.push([width / 2, height / 2]);
    const targets = [];
    for (let index = 0; index < PARTICLE_COUNT; index++) {   // spread evenly over the letters
      const point = inside[Math.floor((index + Math.random()) * inside.length / PARTICLE_COUNT) % inside.length];
      targets.push([point[0] + PARTICLE_PAD + Math.random() * 2 - 1, point[1] + PARTICLE_PAD + Math.random() * 2 - 1]);
    }
    for (let index = targets.length - 1; index > 0; index--) {   // shuffle, so the particles cross each other's paths
      const other = Math.floor(Math.random() * (index + 1));
      const kept = targets[index];
      targets[index] = targets[other];
      targets[other] = kept;
    }
    return targets;
  }

  /** Sizes the canvas, reads the colours, makes both sets of resting places and the particles, and starts the loop. */
  function particlesStart(el, jump) {
    const fx = el._fx;
    const lines = el.querySelectorAll('.fx-particles-line');
    const width = el.offsetWidth;
    const height = el.offsetHeight;
    if (!lines.length || !width || !height) return;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    fx.cssWidth = width + PARTICLE_PAD * 2;
    fx.cssHeight = height + PARTICLE_PAD * 2;
    fx.canvas.width = Math.round(fx.cssWidth * ratio);
    fx.canvas.height = Math.round(fx.cssHeight * ratio);
    fx.context.setTransform(ratio, 0, 0, ratio, 0, 0);
    const style = getComputedStyle(el);
    fx.colors = [style.getPropertyValue('--color-accent').trim() || '#e8a33d', style.getPropertyValue('--color-text').trim() || '#ffffff'];
    fx.sets = [particlesTargets(lines[0], width, height), particlesTargets(lines[1] || lines[0], width, height)];
    fx.which = fx.wanted;
    const rest = fx.sets[fx.which];
    const now = performance.now();
    fx.particles = [];
    for (let index = 0; index < PARTICLE_COUNT; index++) {
      fx.particles.push({
        x: jump ? rest[index][0] : Math.random() * fx.cssWidth,
        y: jump ? rest[index][1] : Math.random() * fx.cssHeight,
        vx: 0,
        vy: 0,
        k: 0.035 + Math.random() * 0.04,
        wake: jump ? 0 : now + Math.random() * 600,
        tone: Math.random() < 0.18 ? 1 : 0,
        size: 2.6 + Math.random() * 1.4,
      });
    }
    fx.onMove = event => {   // the pointer in canvas pixels (the stage is scaled, so use the ratio)
      const box = fx.canvas.getBoundingClientRect();
      if (!box.width) return;
      fx.pointer = { x: (event.clientX - box.left) * fx.cssWidth / box.width, y: (event.clientY - box.top) * fx.cssHeight / box.height };
    };
    fx.onLeave = () => { fx.pointer = null; };
    el.addEventListener('pointermove', fx.onMove);
    el.addEventListener('pointerleave', fx.onLeave);
    fx.ready = true;
    fx.running = true;
    fx.last = now;
    fx.frame = requestAnimationFrame(time => particlesFrame(el, time));
  }

  /** One frame: every particle springs to its resting place, is pushed by the pointer, then all are drawn. */
  function particlesFrame(el, now) {
    const fx = el._fx;
    if (!fx || !fx.running) return;
    fx.frame = requestAnimationFrame(time => particlesFrame(el, time));
    const speed = Math.min(2.5, (now - fx.last) / 16.67 || 1);
    fx.last = now;
    const settle = Math.pow(0.87, speed);
    const glide = Math.pow(0.975, speed);
    const rest = fx.sets[fx.which];
    const pointer = fx.pointer;
    const context = fx.context;
    for (let index = 0; index < fx.particles.length; index++) {
      const particle = fx.particles[index];
      if (now >= particle.wake) {
        particle.vx += (rest[index][0] - particle.x) * particle.k * speed;
        particle.vy += (rest[index][1] - particle.y) * particle.k * speed;
        particle.vx *= settle;
        particle.vy *= settle;
      } else {
        particle.vx *= glide;
        particle.vy *= glide;
      }
      if (pointer) {
        const dx = particle.x - pointer.x;
        const dy = particle.y - pointer.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        if (distance < PARTICLE_PUSH_RADIUS && distance > 0.1) {
          const push = (1 - distance / PARTICLE_PUSH_RADIUS) * 3 * speed;
          particle.vx += dx / distance * push;
          particle.vy += dy / distance * push;
        }
      }
      particle.x += particle.vx * speed;
      particle.y += particle.vy * speed;
    }
    context.clearRect(0, 0, fx.cssWidth, fx.cssHeight);
    for (let tone = 0; tone < 2; tone++) {
      context.fillStyle = fx.colors[tone];
      fx.particles.forEach(particle => {
        if (particle.tone === tone) context.fillRect(particle.x - particle.size / 2, particle.y - particle.size / 2, particle.size, particle.size);
      });
    }
  }

  /** Sends the particles to the first (0) or second (1) text: a burst outward, then they gather again. */
  function particlesShow(el, which, jump) {
    const fx = el._fx;
    if (!fx || !fx.ready || fx.which === which) return;
    fx.which = which;
    const rest = fx.sets[which];
    const now = performance.now();
    const centerX = fx.cssWidth / 2;
    const centerY = fx.cssHeight / 2;
    fx.particles.forEach((particle, index) => {
      if (jump) {
        particle.x = rest[index][0];
        particle.y = rest[index][1];
        particle.vx = 0;
        particle.vy = 0;
        particle.wake = 0;
        return;
      }
      const angle = Math.atan2(particle.y - centerY, particle.x - centerX) + (Math.random() - 0.5) * 1.2;
      const force = 8 + Math.random() * 16;
      particle.vx = Math.cos(angle) * force;
      particle.vy = Math.sin(angle) * force;
      particle.wake = now + 380 + Math.random() * 420;
    });
  }

  /** Stops the loop and the pointer listeners, clears the canvas and the less-motion classes. */
  function particlesStop(el) {
    const fx = el._fx;
    if (!fx) return;
    fx.running = false;
    fx.ready = false;
    fx.token++;
    cancelAnimationFrame(fx.frame);
    if (fx.onMove) {
      el.removeEventListener('pointermove', fx.onMove);
      el.removeEventListener('pointerleave', fx.onLeave);
      fx.onMove = null;
    }
    fx.pointer = null;
    fx.particles = [];
    if (fx.context) fx.context.clearRect(0, 0, fx.cssWidth || 0, fx.cssHeight || 0);
    el.classList.remove('fx-static', 'is-second');
  }

  effects.push({
    name: 'particles',
    selector: '.fx-particles',
    /** Adds the canvas (a run-time part) and the state kept on the element. */
    build(el) {
      particlesStop(el);
      const canvas = document.createElement('canvas');
      canvas.className = 'fx-particles-canvas';
      canvas.setAttribute('data-fx-runtime', '');
      canvas.setAttribute('aria-hidden', 'true');
      el.appendChild(canvas);
      el._fx = { canvas, context: canvas.getContext('2d'), token: 0, wanted: 0, which: 0, ready: false, running: false, frame: 0, particles: [], sets: [], pointer: null };
    },
    /** The slide comes on: the particles fly in once the fonts are ready (less motion: the plain text). */
    enter(el, scene, info) {
      const fx = el._fx;
      if (!fx) return;
      particlesStop(el);
      fx.wanted = 0;
      if (info.reduced) {
        el.classList.add('fx-static');
        return;
      }
      const token = fx.token;
      const begin = () => {
        if (el._fx === fx && fx.token === token) particlesStart(el, info.showEndState);
      };
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(begin);
      else begin();
    },
    /** Step 0 shows the headline, step 1 (the click) the second line. */
    step(el, step, scene, info) {
      const fx = el._fx;
      if (!fx) return;
      const which = step >= 1 ? 1 : 0;
      fx.wanted = which;
      if (info.reduced) {
        el.classList.toggle('is-second', which === 1);
        return;
      }
      particlesShow(el, which, info.showEndState);
    },
    /** The slide goes: stop everything. */
    leave(el) {
      particlesStop(el);
    },
    /** Settled once every particle has woken and rests on its place (the loop goes on for the pointer: render_check). */
    settled(el) {
      const fx = el._fx;
      if (!fx || !fx.running) return true;
      if (fx.which !== fx.wanted) return false;
      const rest = fx.sets[fx.which], now = performance.now();
      return !!rest && fx.particles.every((particle, index) => now >= particle.wake && Math.abs(particle.x - rest[index][0]) < 1 && Math.abs(particle.y - rest[index][1]) < 1);
    },
  });

  /* ---- fx-parallax: the layers follow the mouse at different depths; click 1 is the dolly move ---- */

  /** Eases the position the layers use toward the pointer, and stops when it has arrived. */
  function parallaxFrame(el) {
    const fx = el._fx;
    if (!fx) return;
    fx.x += (fx.targetX - fx.x) * 0.08;
    fx.y += (fx.targetY - fx.y) * 0.08;
    el.style.setProperty('--mx', fx.x.toFixed(3));
    el.style.setProperty('--my', fx.y.toFixed(3));
    const moving = Math.abs(fx.targetX - fx.x) > 0.002 || Math.abs(fx.targetY - fx.y) > 0.002;
    fx.frame = moving ? requestAnimationFrame(() => parallaxFrame(el)) : 0;
  }

  /** Stops following the pointer and gives the layers back their resting position. */
  function parallaxStop(el) {
    const fx = el._fx;
    if (fx) {
      cancelAnimationFrame(fx.frame);
      el.removeEventListener('pointermove', fx.onMove);
      el.removeEventListener('pointerleave', fx.onLeave);
    }
    el._fx = null;
    el.style.removeProperty('--mx');
    el.style.removeProperty('--my');
    if (!el.getAttribute('style')) el.removeAttribute('style');
  }

  effects.push({
    name: 'parallax',
    selector: '.fx-parallax',
    /** The slide comes on: start following the pointer (not with less motion). */
    enter(el, scene, info) {
      parallaxStop(el);
      el.classList.remove('is-dolly');
      if (info.reduced) return;
      const fx = { x: 0, y: 0, targetX: 0, targetY: 0, frame: 0 };
      const follow = () => { if (!fx.frame) fx.frame = requestAnimationFrame(() => parallaxFrame(el)); };
      fx.onMove = event => {   // the pointer from -1 to 1 over the box (the stage is scaled, so use the ratio)
        const box = el.getBoundingClientRect();
        if (!box.width || !box.height) return;
        fx.targetX = clamp((event.clientX - box.left) / box.width * 2 - 1, -1, 1);
        fx.targetY = clamp((event.clientY - box.top) / box.height * 2 - 1, -1, 1);
        follow();
      };
      fx.onLeave = () => {
        fx.targetX = 0;
        fx.targetY = 0;
        follow();
      };
      el.addEventListener('pointermove', fx.onMove);
      el.addEventListener('pointerleave', fx.onLeave);
      el._fx = fx;
    },
    /** Click 1 is the dolly move (Back undoes it); showing the end at once skips the movement. */
    step(el, step, scene, info) {
      const instant = info.showEndState || info.reduced;
      if (instant) el.classList.add('is-instant');
      el.classList.toggle('is-dolly', step >= 1);
      if (instant) {
        void el.offsetWidth;   // apply the new pose now, then allow the movement again
        el.classList.remove('is-instant');
      }
    },
    /** A still copy: nothing of the pointer following stays. */
    still(el) {
      parallaxStop(el);
      el.classList.remove('is-dolly', 'is-instant');
    },
    /** The slide goes: stop and go back to the start pose. */
    leave(el) {
      parallaxStop(el);
      el.classList.remove('is-dolly', 'is-instant');
    },
  });

  /* ---- fx-cube: registers the cube so it gets fx-live; the turning itself is CSS (the clicked markers set --face) ---- */
  effects.push({ name: 'cube', selector: '.fx-cube' });

  /* ---- fx-zoom-detail: the zoom is the slide's own (data-zoom-in); the script only stops the pulsing rings when the slide goes ---- */
  effects.push({
    name: 'zoom-detail',
    selector: '.fx-zoom-detail',
    /** The slide comes on: the rings may pulse. */
    enter(el) {
      el.classList.remove('fx-paused');
    },
    /** The slide goes: the rings stop. */
    leave(el) {
      el.classList.add('fx-paused');
    },
  });

  /* ---- fx-fireworks: rockets launch from the bottom on enter and on every click and burst into sparks ---- */
  const ROCKET_GRAVITY = 0.12;
  const SPARK_GRAVITY = 0.06;
  const MAX_SPARKS = 1400;

  /** True when a burst at this point would reach the eyebrow, the headline or the title (plus a margin). */
  function fireworksOnText(fx, x, y) {
    return fx.avoid.some(box => x > box.left - 120 && x < box.right + 120 && y > box.top - 120 && y < box.bottom + 120);
  }

  /** One rocket: starts at the bottom and flies so that it slows down at a height of its own. */
  function fireworksLaunch(fx) {
    const width = fx.cssWidth;
    const height = fx.cssHeight;
    let aimX = width * 0.1;
    let aimY = height * 0.12;
    for (let tries = 0; tries < 60; tries++) {   // a burst centre stays clear of the texts
      const left = Math.random() < 0.5;
      aimX = width * (left ? 0.04 + Math.random() * 0.24 : 0.72 + Math.random() * 0.24);
      aimY = height * (0.1 + Math.random() * 0.55);
      if (!fireworksOnText(fx, aimX, aimY)) break;
    }
    const startX = aimX + (Math.random() - 0.5) * 120;
    const climb = Math.sqrt(2 * ROCKET_GRAVITY * (height - aimY));
    const frames = climb / ROCKET_GRAVITY;
    fx.rockets.push({ x: startX, y: height + 8, px: startX, py: height + 8, vx: (aimX - startX) / frames, vy: -climb, aimY });
  }

  /** A burst of sparks at a point, in one colour of the theme (sometimes a ring, sometimes a ball). */
  function fireworksBurst(el, x, y) {
    const fx = el._fx;
    const bright = fx.colors.slice(0, 4);   // the theme's colours (the last one, the text colour, is for the rocket)
    const main = bright[Math.floor(Math.random() * bright.length)];
    const second = bright[Math.floor(Math.random() * bright.length)];
    fx.flashes.push({ x, y, color: main, born: performance.now() });   // a short bright flash at the centre
    const ring = false;
    const count = 160 + Math.floor(Math.random() * 90);
    for (let index = 0; index < count && fx.sparks.length < MAX_SPARKS; index++) {
      const angle = Math.random() * Math.PI * 2;
      const force = ring ? 7 : 1.5 + Math.random() * 6.5;
      const life = 70 + Math.random() * 45;
      fx.sparks.push({ x, y, px: x, py: y, vx: Math.cos(angle) * force, vy: Math.sin(angle) * force, life, maxLife: life, color: Math.random() < 0.3 ? second : main });
    }
    const title = el.querySelector('.fx-fireworks-title');   // a short flash of the title with every burst
    if (title && title.animate) {
      if (fx.flash) fx.flash.cancel();
      fx.flash = title.animate([{ filter: 'brightness(1)', transform: 'scale(1)' }, { filter: 'brightness(1.6)', transform: 'scale(1.025)' }, { filter: 'brightness(1)', transform: 'scale(1)' }], { duration: 800, easing: 'ease-out' });
    }
  }

  /** One frame: launch the rockets that are due, fade the old trails, move and draw rockets and sparks. */
  function fireworksFrame(el, now) {
    const fx = el._fx;
    if (!fx || !fx.running) return;
    fx.frame = requestAnimationFrame(time => fireworksFrame(el, time));
    const speed = Math.min(2.5, (now - fx.last) / 16.67 || 1);
    fx.last = now;
    while (fx.queue.length && fx.queue[0] <= now) {
      fx.queue.shift();
      fireworksLaunch(fx);
    }
    const context = fx.context;
    context.globalCompositeOperation = 'destination-out';   // fade what is there, so the paths leave trails
    context.fillStyle = 'rgba(0, 0, 0, 0.16)';
    context.fillRect(0, 0, fx.cssWidth, fx.cssHeight);
    context.globalCompositeOperation = 'lighter';   // overlapping light adds up, so bursts glow
    context.lineCap = 'round';
    for (let index = fx.flashes.length - 1; index >= 0; index--) {   // flashes: a radial gradient fading in 150 ms
      const flash = fx.flashes[index];
      const age = (now - flash.born) / 150;
      if (age >= 1) {
        fx.flashes.splice(index, 1);
        continue;
      }
      const radius = 70 + 110 * age;
      const gradient = context.createRadialGradient(flash.x, flash.y, 0, flash.x, flash.y, radius);
      gradient.addColorStop(0, 'rgba(255, 255, 255, 1)');
      gradient.addColorStop(0.3, flash.color);
      gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
      context.globalAlpha = 1 - age;
      context.fillStyle = gradient;
      context.fillRect(flash.x - radius, flash.y - radius, radius * 2, radius * 2);
    }
    context.globalAlpha = 1;
    for (let index = fx.rockets.length - 1; index >= 0; index--) {
      const rocket = fx.rockets[index];
      rocket.px = rocket.x;
      rocket.py = rocket.y;
      rocket.vy += ROCKET_GRAVITY * speed;
      rocket.x += rocket.vx * speed;
      rocket.y += rocket.vy * speed;
      context.globalAlpha = 1;
      context.strokeStyle = fx.colors[fx.colors.length - 1];
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(rocket.px, rocket.py);
      context.lineTo(rocket.x, rocket.y);
      context.stroke();
      if (rocket.vy >= -0.3 || rocket.y <= rocket.aimY) {
        fireworksBurst(el, rocket.x, rocket.y);
        fx.rockets.splice(index, 1);
      }
    }
    const drag = Math.pow(0.985, speed);
    for (let index = fx.sparks.length - 1; index >= 0; index--) {
      const spark = fx.sparks[index];
      spark.px = spark.x;
      spark.py = spark.y;
      spark.vx *= drag;
      spark.vy = spark.vy * drag + SPARK_GRAVITY * speed;
      spark.x += spark.vx * speed;
      spark.y += spark.vy * speed;
      spark.life -= speed;
      if (spark.life <= 0) {
        fx.sparks.splice(index, 1);
        continue;
      }
      const fade = Math.min(1, spark.life / 30);
      const thick = 2 + 2 * (spark.life / spark.maxLife);
      context.strokeStyle = spark.color;
      context.beginPath();
      context.moveTo(spark.px, spark.py);
      context.lineTo(spark.x, spark.y);
      context.globalAlpha = fade * 0.18;   // a wider faint stroke is the glow
      context.lineWidth = thick * 2;
      context.stroke();
      context.globalAlpha = fade;   // a thin bright core
      context.lineWidth = thick;
      context.stroke();
    }
    context.globalAlpha = 1;
    context.globalCompositeOperation = 'source-over';
    if (!fx.rockets.length && !fx.sparks.length && !fx.queue.length && !fx.flashes.length) {   // all done: clear the last faint trails and rest
      context.clearRect(0, 0, fx.cssWidth, fx.cssHeight);
      fx.running = false;
      cancelAnimationFrame(fx.frame);
    }
  }

  /** Stops the loop, drops every rocket and spark and clears the canvas. */
  function fireworksStop(el) {
    const fx = el._fx;
    if (!fx) return;
    fx.running = false;
    cancelAnimationFrame(fx.frame);
    fx.rockets = [];
    fx.sparks = [];
    fx.queue = [];
    fx.flashes = [];
    if (fx.flash) fx.flash.cancel();
    fx.flash = null;
    if (fx.context) fx.context.clearRect(0, 0, fx.cssWidth || 0, fx.cssHeight || 0);
  }

  effects.push({
    name: 'fireworks',
    cue: 'cue.fx.fireworks',
    selector: '.fx-fireworks',
    /** Adds the canvas (a run-time part) and the state kept on the element. */
    build(el) {
      fireworksStop(el);
      const canvas = document.createElement('canvas');
      canvas.className = 'fx-fireworks-canvas';
      canvas.setAttribute('data-fx-runtime', '');
      canvas.setAttribute('aria-hidden', 'true');
      el.appendChild(canvas);
      el._fx = { canvas, context: canvas.getContext('2d'), rockets: [], sparks: [], flashes: [], avoid: [], queue: [], colors: [], running: false, frame: 0, last: 0, flash: null, cssWidth: 1600, cssHeight: 900 };
    },
    /** The slide comes on: size the canvas to the slide and read the theme's colours. */
    enter(el) {
      const fx = el._fx;
      if (!fx) return;
      fireworksStop(el);
      fx.cssWidth = fx.canvas.offsetWidth || 1600;
      fx.cssHeight = fx.canvas.offsetHeight || 900;
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      fx.canvas.width = Math.round(fx.cssWidth * ratio);
      fx.canvas.height = Math.round(fx.cssHeight * ratio);
      fx.context.setTransform(ratio, 0, 0, ratio, 0, 0);
      const scene = el.closest('section.scene');   // the boxes of the texts, in canvas pixels
      const canvasBox = fx.canvas.getBoundingClientRect();
      const scale = canvasBox.width ? fx.cssWidth / canvasBox.width : 1;
      fx.avoid = scene ? Array.from(scene.querySelectorAll('.eyebrow, h2, .fx-fireworks-title')).map(item => {
        const box = item.getBoundingClientRect();
        return { left: (box.left - canvasBox.left) * scale, right: (box.right - canvasBox.left) * scale, top: (box.top - canvasBox.top) * scale, bottom: (box.bottom - canvasBox.top) * scale };
      }) : [];
      const style = getComputedStyle(el);
      const read = (name, fallback) => style.getPropertyValue(name).trim() || fallback;
      fx.colors = [read('--color-accent', '#e8a33d'), read('--color-teal', '#2fb8a6'), read('--color-rose', '#e0527a'), read('--color-violet', '#8a6be0'), read('--color-text', '#ffffff')];
    },
    /** Every step (the first right after enter, then each click) launches a volley of three rockets. */
    step(el, step, scene, info) {
      const fx = el._fx;
      if (!fx || info.showEndState || info.reduced) return;
      const now = performance.now();
      fx.queue.push(now + 100, now + 450, now + 850);
      if (!fx.running) {
        fx.running = true;
        fx.last = now;
        fx.frame = requestAnimationFrame(time => fireworksFrame(el, time));
      }
    },
    /** The slide goes: stop the loop. */
    leave(el) {
      fireworksStop(el);
    },
  });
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
  function chartNumber(value) { return String(Math.round(value * 100) / 100); }
  /** A long number shortened to thousands or millions with one decimal at most (12345 gives 12.3k, 2500000 gives 2.5M). */
  function chartCompact(value) {
    const size = Math.abs(value), sign = value < 0 ? '−' : '';
    if (size >= 1e6) return sign + String(Math.round(size / 1e5) / 10) + 'M';
    if (size >= 1e4) return sign + String(Math.round(size / 100) / 10) + 'k';
    return sign + chartNumber(size);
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
  effects.push({
    name: 'waterfall',
    selector: '.fx-waterfall',
    canvasDrawing: true,   // the editor's canvas shows its drawing (a still copy's run-time parts) around the written texts
    /** Draws the bars and the dashed links between them from the list (the end state), and colours the numbers.
        A total line whose written number is not what the bars add up to shows the sum instead (a run-time number beside the written one,
        which is hidden: the written text itself is never changed); the Element tab and Check my slides say it. */
    build(el) {
      const rows = waterfallRows(el);
      rows.forEach(row => row.item.classList.remove('is-total-fixed'));
      const wrong = rows.find(row => row.kind === 'total' && row.differs);
      if (wrong) {
        const written = wrong.item.querySelector('span'), shown = document.createElement('span');
        shown.className = 'fx-waterfall-sum';
        shown.setAttribute('data-fx-runtime', '');
        shown.textContent = chartNumber(wrong.to);
        if (written) written.after(shown);
        wrong.item.classList.add('is-total-fixed');
      }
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
        plot.lastChild.textContent = chartNumber(high);
        plot.appendChild(chartPart('i', 'tick base', ''));
        plot.lastChild.textContent = chartNumber(low);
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
  /** The lines of a sankey text: [{ names: [A, B, C], value }] ("A > B: 40" or "A > B > C: 40"), cut at ; or a line break; bad lines are left out. */
  function sankeyLines(text) {
    const lines = [];
    String(text || '').split(/[;\n]+/).forEach(line => {
      const cut = line.lastIndexOf(':');
      if (cut < 0) return;
      const names = line.slice(0, cut).split(/\s*(?:->|→|>)\s*/).map(name => name.trim());
      const value = parseWrittenNumber(line.slice(cut + 1)).value;
      if (names.length < 2 || names.some(name => !name) || !(value > 0)) return;
      lines.push({ names, value });
    });
    return lines;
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
  /** Measures the words of sankey labels with a hidden copy of the plot inside `el` (the page's own fonts): { name(text), value(text), done() }.
      Where nothing can be measured (the slide is not on a screen) a length is estimated from the letters. */
  function sankeyMeasurer(el) {
    const svg = chartSvg('svg', { class: 'fx-sankey-plot', width: 1280, height: 40 });
    svg.setAttribute('style', 'position: absolute; visibility: hidden; pointer-events: none');
    const text = chartSvg('text', { class: 'lab' });
    svg.appendChild(text);
    el.appendChild(svg);
    const length = (words, className, perLetter) => {
      text.replaceChildren(chartSvg('tspan', className ? { class: className } : {}, words));
      let size = 0;
      try { size = text.getComputedTextLength(); } catch (error) { size = 0; }
      return size > 0 ? size * 1.04 : words.length * perLetter;   // (a little room for a font that was not ready)
    };
    return { name: words => length(words, '', 12.4), value: words => length(words, 'v', 12), done: () => svg.remove() };
  }
  /** The room the labels of a probe layout need: { left, right (the margins), lines: Map(node name -> its name cut into lines) }.
      A name wider than the room (at most 380 each side) is cut at spaces into up to three lines; an extra long one ends with …. */
  function sankeyLabelRoom(el, probe) {
    const measure = sankeyMeasurer(el), last = probe.columns.length - 1;
    const widthOf = node => {
      const tail = node.depth === 0 ? 0 : 10 + 12.5 * ('≈+' + chartNumber(node.total)).length;   // (the amount a click adds after the label)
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
        const size = widthOf(node), limit = Math.max(110, middleRoom - size.extra + 10 + 12.5 * ('≈+' + chartNumber(node.total)).length);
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
    measure.done();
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
          if (amount > 0.0001) { const guess = node.in.some(link => estimated[index].has(link)); const tail = chartSvg('tspan', { class: 'amt ' + colourOf(source) + (guess ? ' is-estimate' : ''), dx: 10 }, (guess ? '≈+' : '+') + chartNumber(amount)); tail.setAttribute('data-s', index + 1); label.appendChild(tail); }
        });
        nodeLayer.appendChild(label);
      });
      svg.appendChild(bandLayer); svg.appendChild(traceLayer); svg.appendChild(nodeLayer);
      el.appendChild(svg);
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
    /** The slide goes: back to the start. */
    leave(el) {
      el.classList.remove('is-instant');
      el.querySelectorAll('.is-chosen, .is-passed, .fx-dec-path').forEach(part => part.classList.remove('is-chosen', 'is-passed', 'fx-dec-path'));
    },
  });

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
  /** Measures the words of a chart label with a hidden SVG text inside `el` (the page's own font): { width(words), done() }; where nothing can be measured, an estimate from the letters. */
  function chartLabelMeasure(el, className) {
    const svg = chartSvg('svg', { width: 1000, height: 40 });
    svg.setAttribute('style', 'position: absolute; visibility: hidden; pointer-events: none');
    svg.setAttribute('data-fx-runtime', '');
    const text = chartSvg('text', { class: className });
    svg.appendChild(text);
    el.appendChild(svg);
    return {
      width(words) {
        text.textContent = words;
        let size = 0;
        try { size = text.getComputedTextLength(); } catch (error) { size = 0; }
        return size > 0 ? size * 1.04 : String(words).length * 11.5;
      },
      done() { svg.remove(); },
    };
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
    measure.done();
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
        nowDot.setAttribute('cx', px);
        nowDot.setAttribute('cy', known ? y(value) : BOTTOM);
        nowDot.style.display = known ? '' : 'none';
        nowLab.setAttribute('x', clamp(px, left + half, WIDTH - half));
        nowLab.setAttribute('y', known && y(value) < TOP + 6 ? y(value) + 36 : known ? Math.max(18, y(value) - 18) : TOP - 14);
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
      const change = value - start, percent = start === 0 ? '' : ' (' + (change < 0 ? '−' : '+') + String(Math.round(Math.abs(change / start) * 1000) / 10).replace('.', documentDecimalMark()) + ' %)';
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
      const chartEntry = shown.find(entry => entry.name === String(el.getAttribute('data-chart') || '').toLowerCase()) || shown[0] || null;
      let chart = null;
      if (chartEntry) {
        chart = whatIfChart(el, parts.model, series, { measure: chartEntry, input });
        (el.querySelector(':scope > ul') || parts.row).after(chart.figure);
      }
      const wi = el._wi = { slider, shown, inputLook, inputDecimals, liveInput, range, reset, chips, chart, chartEntry, index: slider.baseIndex, sentAt: 0 };
      // every change tells the other window (at most every 50 ms while dragging, and always at the end)
      const tell = force => {
        const now = performance.now();
        if (force || now - wi.sentAt >= 50) { wi.sentAt = now; effectSend(el, { i: wi.index }); }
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
      [controls, chipBox].filter(Boolean).forEach(box => {
        ['pointerdown', 'mousedown', 'touchstart', 'touchend', 'dblclick'].forEach(type => box.addEventListener(type, event => event.stopPropagation()));   // (a drag here is no swipe and no click of the slide)
        box.addEventListener('keydown', event => {
          const onSlider = event.target === range && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key);
          const onButton = event.target.tagName === 'BUTTON' && (event.key === ' ' || event.key === 'Enter');
          if (onSlider || onButton) event.stopPropagation();   // (these keys are the control's; PageDown, PageUp and the others still go to the slides)
          else if (event.key === 'Escape') event.target.blur();
        });
      });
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
  function intervalNumber(value) { return chartNumber(value).replace('-', '−'); }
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
      labels.done(); ticksMeasure.done();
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

