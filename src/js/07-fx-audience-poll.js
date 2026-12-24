//@ Effects: scratch card, poll, emoji rain, checklist (audience interaction; timer and wheel are in 07-fx-audience.js).
//@ uses: chartPart, clamp, ui, percentText, pollVotes, pollFigures, effects, adjustableValues, effectSend, fxRuntimeVars, longestWordLength, motion, slideText, writeNumberText (from 05-sync, 03-helpers, 04-texts, 05b-numbers, 07-chart-helpers, 07-effects-registry, 04b-languages)
//@ where: shared
  /* ---- fx-scratch: silver foil over the answer; click 1 scratches it away along a path, the mouse can scratch too ---- */
  effects.push({
    name: 'scratch',
    selector: '.fx-scratch',
    cue: 'cue.fx.scratch',
    /** The answer under the foil (the hint label and the presenter's cue). */
    target(el) { const answer = el.querySelector('.scratch-text'); return answer ? answer.textContent : ''; },
    /** The screen reader at its click: the answer. */
    spoken(el) { return slideText('said.scratch', { answer: this.target(el).trim() }); },
    /** Adds the foil canvas and listens to the mouse on it. */
    build(el) {
      const canvas = chartPart('canvas', 'scratch-foil');
      el.appendChild(canvas);
      const fx = el._fx = { canvas, raf: 0, auto: false, open: false, down: false, moved: false, last: null, from: null, cells: new Set(), sentAt: 0, remote: false, w: 860, h: 380, scale: 2, brush: 32, cols: 40, rows: 18 };
      const position = event => {
        const rect = canvas.getBoundingClientRect();
        return { x: (event.clientX - rect.left) * (fx.w / rect.width), y: (event.clientY - rect.top) * (fx.h / rect.height) };
      };
      canvas.addEventListener('pointerdown', event => {
        event.stopPropagation();
        if (fx.open || (fx.down && !event.isPrimary)) return;   // (one finger scratches: a second one would draw a line between them)
        fx.down = true;
        fx.finger = event.pointerId;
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
        if (event.pointerId !== fx.finger) return;
        const point = position(event);
        if (Math.hypot(point.x - fx.from.x, point.y - fx.from.y) > 6) fx.moved = true;
        this.scratchTo(el, point.x, point.y);
        if (performance.now() - fx.sentAt > 60) { fx.sentAt = performance.now(); this.tell(el, { type: 'move', x: point.x / fx.w, y: point.y / fx.h }); }
      });
      ['pointerup', 'pointercancel'].forEach(type => canvas.addEventListener(type, event => { event.stopPropagation(); if (event.pointerId === fx.finger) fx.down = false; }));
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
      this.hideAnswer(el, true);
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
      this.hideAnswer(el, false);
    },
    /** A screen reader does not find the answer under the foil (data-cue-hidden: taken off again in saved and still copies). */
    hideAnswer(el, hidden) {
      const answer = el.querySelector('.scratch-answer');
      if (!answer) return;
      if (hidden && !answer.hasAttribute('aria-hidden')) { answer.setAttribute('aria-hidden', 'true'); answer.setAttribute('data-cue-hidden', 'aria'); }
      else if (!hidden && answer.hasAttribute('data-cue-hidden')) { answer.removeAttribute('aria-hidden'); answer.removeAttribute('data-cue-hidden'); }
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
      const kept = el._keptOpen;
      el._keptOpen = false;
      if (step < (effectFirstClick(this, el) || 1)) { if (kept && info.showEndState) this.open(el, true); else if (fx.auto || fx.open) this.reset(el); return; }
      if (info.showEndState || info.reduced) { this.open(el, true); return; }
      if (!fx.auto) this.autoScratch(el);
    },
    leave(el) { this.reset(el); },
    /** A card scratched open, for a window that joins later and a reload (effectRuns). */
    kept(el) { return el._fx && el._fx.open ? { open: true } : null; },
    /** Takes it back, at the next step. */
    keep(el, data) { el._keptOpen = data.open === true; },
  });

  /* ---- fx-poll: one answer row; the bar grows to its vote count, percentages and winner follow all rows of the poll ---- */
  effects.push({
    name: 'poll',
    selector: '.fx-poll',
    cue: 'cue.fx.poll',
    /** The click that grows the bars: an empty click item beside the rows (poll-go), not inside one. */
    triggers(el) {
      return el.parentElement ? Array.from(el.parentElement.children).filter(item => item.hasAttribute('data-reveal-step') && !item.children.length && !item.textContent.trim()) : [];
    },
    adjust: {
      /** The vote count written in the row. */
      read(el) { const node = el.querySelector('.poll-votes'); return pollVotes(node && node.textContent); },
      /** Writes a new vote count; the other rows of the poll are refreshed (percent, bar length, winner). */
      write(el, value) {
        const node = el.querySelector('.poll-votes'), before = pollVotes(node && node.textContent);
        const count = String(Math.max(0, Math.round(value)));
        el._voted = true;   // (kept over a reload, effectRuns)
        if (node && node.firstChild) writeNumberText(node, count); else if (node) node.textContent = count;   // (an empty count gets its first text)
        const effect = effects.find(item => item.name === 'poll');
        if (effect) effect.refreshRows(el);
        if (effect && Math.round(value) > before) effect.bump(el, Math.round(value) - before);
      },
      min: 0, max: 9999, step: 1, label: 'fx.adjustVotes', tapAdds: true,
      smooth: true,   // (write() refreshes the rows in place)
      /** The answer's own words (for the screen reader's name of the field). */
      named(el) { const node = el.querySelector('.poll-label'); return node ? node.textContent.trim() : ''; },
    },
    /** A vote added on the live slide: a "+1" rises from the row's count and its percent pops (not with less motion, not in a still copy). */
    bump(el, added) {
      if (!el.classList.contains('fx-live') || !el.classList.contains('is-grown') || motion.reduced || !el.animate) return;
      const votes = el.querySelector('.poll-votes'), percent = el.querySelector(':scope > .poll-percent');
      if (percent) percent.animate([{ transform: 'scale(1.3)' }, { transform: 'scale(1)' }], { duration: 380, easing: 'cubic-bezier(.2,1.4,.4,1)' });
      if (!votes) return;
      const plus = chartPart('span', 'poll-plus');
      plus.textContent = '+' + added;
      el.appendChild(plus);
      const run = plus.animate([{ opacity: 1, transform: 'translateY(0)' }, { opacity: 0, transform: 'translateY(-34px)' }], { duration: 750, easing: 'ease-out' });
      run.onfinish = () => plus.remove();
    },
    /** A vote count changed while presenting, for a window that joins later and a reload (effectRuns). */
    kept(el) { return el._voted ? { votes: this.adjust.read(el) } : null; },
    /** Takes it back. */
    keep(el, data) { if (Number.isFinite(data.votes)) adjustableValues.set(this, el, data.votes, false); },
    /** The vote count of a row. */
    votes(row) { return this.adjust.read(row); },
    /** The screen reader at its click (said by the first row for the whole poll): every answer's percent, and the winner. */
    spoken(el, step) {
      const rows = this.rowsOf(el);
      if (rows[0] !== el || step < 1) return '';
      const figures = pollFigures(rows.map(row => this.votes(row))), label = row => (row.querySelector('.poll-label') || row).textContent.trim();
      return slideText('said.poll', { list: rows.map((row, i) => label(row) + ' ' + percentText(figures.percents[i])).join(', '), winner: rows.filter((row, i) => figures.winners[i]).map(label).join(', ') || '—' });
    },
    /** The answer rows next to this one (same parent). */
    rowsOf(el) { return Array.from(el.parentElement.querySelectorAll(':scope > .fx-poll')); },
    /** Adds the bar and the percent to a row. */
    build(el) {
      const track = chartPart('span', 'poll-track');
      track.innerHTML = '<span class="poll-fill"></span>';
      const percent = chartPart('span', 'poll-percent');
      el.appendChild(track);
      el.appendChild(percent);
      if (el.parentElement) fxRuntimeVars(el.parentElement, { '--poll-word': longestWordLength(this.rowsOf(el).map(row => row.querySelector('.poll-label') || row)) });   // (the CSS makes every answer smaller for a long word, so it does not break)
      this.refreshRows(el);
    },
    /** Sets bar length, percent and winner of every row of the poll that is built. */
    refreshRows(el) {
      const rows = this.rowsOf(el);
      const figures = pollFigures(rows.map(row => this.votes(row)));   // (the bars against the largest count, the labels the share of all votes)
      rows.forEach((row, i) => {
        const track = row.querySelector(':scope > .poll-track');
        const percent = row.querySelector(':scope > .poll-percent');
        if (!track || !percent) return;
        track.style.setProperty('--w', String(figures.lengths[i]));
        track.style.setProperty('--i', String(i));
        percent.style.setProperty('--i', String(i));
        percent.dataset.value = String(figures.percents[i]);
        if (!(row._fx && row._fx.raf)) percent.textContent = percentText(figures.percents[i]);   // (a count running: it ends on this number itself)
        track.classList.toggle('is-winner', figures.winners[i]);   // the mark sits on a run-time part, never on the authored row
        percent.classList.toggle('is-winner', figures.winners[i]);
        row.classList.toggle('fx-poll-won', figures.winners[i]);   // (the CSS colours the label of a winning row; a class, not :has())
      });
    },
    /** Counts the row's percent up from 0 while its bar grows (same delay and length as the bar's CSS). */
    countUp(el) {
      const percent = el.querySelector(':scope > .poll-percent');
      if (!percent) return;
      const fx = el._fx || (el._fx = { raf: 0 });
      cancelAnimationFrame(fx.raf);
      const delay = (Number(percent.style.getPropertyValue('--i')) || 0) * CONFIG.poll.staggerMs, begin = performance.now();
      const frame = now => {
        const part = clamp((now - begin - delay) / CONFIG.poll.growMs, 0, 1), target = Number(percent.dataset.value) || 0;   // (read each time: a vote added meanwhile changes every row)
        percent.textContent = percentText(part < 1 ? Math.round(target * (1 - Math.pow(1 - part, 3))) : target);
        fx.raf = part < 1 ? requestAnimationFrame(frame) : 0;
      };
      frame(begin);
    },
    /** Stops a count and writes the final percent. */
    stopCount(el) {
      if (el._fx) { cancelAnimationFrame(el._fx.raf); el._fx.raf = 0; }
      const percent = el.querySelector(':scope > .poll-percent');
      if (percent && percent.dataset.value !== undefined) percent.textContent = percentText(Number(percent.dataset.value) || 0);
    },
    /** The slide comes: the bars start empty (or finished at once with Back or less motion). */
    enter(el, scene, info) {
      this.stopCount(el);
      el.classList.remove('is-grown');
      el.classList.toggle('is-instant', !!(info.showEndState || info.reduced));
      void el.offsetWidth;   // the empty start is painted first, so the bar can grow from it
    },
    /** Click 1 grows the bars; the percents count up with them (at once with Back or less motion). */
    step(el, step) {
      const grown = el.classList.contains('is-grown'), reached = step >= (effectFirstClick(this, el) || 1);   // (its own click, which need not be the first)
      el.classList.toggle('is-grown', reached);
      if (reached && !grown && !el.classList.contains('is-instant')) this.countUp(el);
      else if (!reached) this.stopCount(el);
    },
    /** The slide goes: the counting stops and the bars are empty again. */
    leave(el) {
      this.stopCount(el);
      el.classList.remove('is-grown', 'is-instant', 'is-mine');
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
      const row = chartPart('div', 'rain-row');
      this.list(el).forEach(emoji => { const item = document.createElement('span'); item.textContent = emoji; row.appendChild(item); });
      const layer = chartPart('div', 'rain-layer');
      el.appendChild(row);
      el.appendChild(layer);
    },
    /** The free room beside the prompt and its row of emoji, in px of the box: { left, right } (the edges of the text block) and its bottom. */
    textBlock(el) {
      const box = el.getBoundingClientRect(), scale = box.width / (el.offsetWidth || 1) || 1;
      const parts = Array.from(el.querySelectorAll('.rain-caption, .rain-row')).map(part => part.getBoundingClientRect()).filter(rect => rect.width);
      if (!parts.length) return { left: 0, right: 0, bottom: 0 };
      return { left: (Math.min(...parts.map(rect => rect.left)) - box.left) / scale, right: (Math.max(...parts.map(rect => rect.right)) - box.left) / scale, bottom: (Math.max(...parts.map(rect => rect.bottom)) - box.top) / scale };
    },
    /** Lets `count` emoji rise from the bottom edge beside the text (never over it), each with its own size, place, wobble and delay (or only fade, with less motion; `settled`: with reduced motion they just stand in a row, no animation). */
    shower(el, count, delay, calm, settled) {
      const layer = el.querySelector('.rain-layer');
      if (!layer) return;
      const emojis = this.list(el);
      const width = el.offsetWidth || 1280, height = el.offsetHeight || 500;
      const text = this.textBlock(el);
      const sides = text.left > 170 && width - text.right > 170;   // (room on both sides: they rise past the text; else they stay under it)
      for (let i = 0; i < count; i++) {
        if (layer.children.length > 80) return;
        const item = document.createElement('span');
        item.textContent = emojis[Math.floor(Math.random() * emojis.length)];
        const size = calm ? 64 : 40 + Math.random() * 44;
        const band = i % 2 ? [text.right + 40, width - size] : [0, text.left - size - 40];
        const x = calm ? (width * (i + 1) / (count + 1)) - size / 2 : sides ? band[0] + Math.random() * Math.max(0, band[1] - band[0]) : Math.random() * (width - size);   // (less motion: a tidy row along the bottom)
        const wobble = 20 + Math.random() * 30;
        const turn = (Math.random() - 0.5) * 50;
        const rise = sides ? height * (0.6 + Math.random() * 0.35) : Math.max(size, height - text.bottom - size);
        item.style.fontSize = size + 'px';
        item.style.left = x + 'px';
        if (calm) item.textContent = emojis[i % emojis.length];
        layer.appendChild(item);
        if (settled) { item.style.opacity = '1'; continue; }   // (reduced motion: the row stands still until the next step or the slide's end)
        const keys = calm
          ? [{ opacity: 0 }, { opacity: 1, offset: 0.3 }, { opacity: 0 }]
          : [
            { opacity: 0, transform: 'translate(0, 30px) scale(.5) rotate(0deg)' },
            { opacity: 1, offset: 0.1, transform: 'translate(0, ' + (-rise * 0.1) + 'px) scale(1) rotate(0deg)' },
            { offset: 0.35, transform: 'translate(' + wobble + 'px, ' + (-rise * 0.35) + 'px) scale(1) rotate(' + turn + 'deg)' },
            { offset: 0.65, opacity: 1, transform: 'translate(' + (-wobble) + 'px, ' + (-rise * 0.65) + 'px) scale(1) rotate(' + (-turn) + 'deg)' },
            { opacity: 0, transform: 'translate(' + (wobble * 0.5) + 'px, ' + (-rise) + 'px) scale(.9) rotate(' + (turn * 0.5) + 'deg)' },
          ];
        const animation = item.animate(keys, { duration: calm ? 1800 : 2800 + Math.random() * 1600, delay: calm ? delay : delay + Math.random() * 500, easing: 'ease-out', fill: 'both' });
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
    },
    enter(el) { this.clear(el); },
    step(el, step, scene, info) {
      const fx = el._fx;
      if (!fx) return;
      const before = fx.last;
      fx.last = step;
      if (step < 1) { this.clear(el); return; }
      if (step < before) { fx.timers.forEach(clearTimeout); fx.timers = []; }   // (a click back: the waves still to come stay away)
      if (info.showEndState || step <= before) return;
      if (info.reduced) { const layer = el.querySelector('.rain-layer'); if (layer) layer.textContent = ''; this.shower(el, 8, 0, true, true); return; }
      for (let wave = 0; wave < 3; wave++) {   // three small waves make it rain
        fx.timers.push(setTimeout(() => this.shower(el, 6, 0, false), wave * 450));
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
      const meter = chartPart('div', 'cl-meter');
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

