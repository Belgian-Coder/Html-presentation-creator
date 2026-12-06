//@ Effects: timer, wheel, scratch, poll, emoji rain, checklist (audience interaction).
//@ uses: effects, clamp, ui, runSeed, seededRandom, effectSend, pollVotes, pollFigures, percentText (from 07-effects-registry, 03-helpers, 04-texts, 07-chart-helpers, 05b-numbers)
//@ where: shared
  /* ---- fx-timer: exercise countdown ring; real time from timestamps, rose in the last 10 s, pulse and burst at zero ---- */
  effects.push({
    name: 'timer',
    selector: '.fx-timer',
    cue: 'cue.fx.timer',
    /** The screen reader at its click: its time. */
    spoken(el) { return ui('sr.timer', { minutes: this.adjust.read(el) }); },
    /** A running clock counts real minutes: it is settled as soon as it shows (its pulse and burst are animations). */
    settled() { return true; },
    adjust: {
      /** The minutes written in the ring. */
      read(el) { const node = el.querySelector('.timer-minutes'); return clamp(parseInt(node && node.textContent, 10) || 5, 1, 60); },
      /** Writes new minutes into the ring's number. */
      write(el, value) { const node = el.querySelector('.timer-minutes');
        if (node && node.firstChild) node.firstChild.nodeValue = String(clamp(Math.round(value), 1, 60)); },
      min: 1, max: 60, step: 1, label: 'fx.adjustMinutes',
    },
    runs: new WeakMap(),   // live timer element -> { start, total }: when it started this run (memory only, never saved), so Back resumes it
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
    /** Starts counting down (or goes on from the start time of this run); every frame the time left comes from the clock, not from counting frames. */
    start(el, noMotion) {
      const fx = el._fx;
      this.stop(el);
      const total = this.total(el);
      let run = this.runs.get(el);
      if (!run || run.total !== total) { run = { start: performance.now(), total }; this.runs.set(el, run); }
      fx.start = run.start;
      fx.state = 'running';
      let first = true;
      const tick = () => {
        if (el._fx !== fx || fx.state !== 'running') return;
        let left = clamp(total - (performance.now() - fx.start), 0, total);
        if (noMotion) left = Math.min(total, Math.ceil(left / 1000) * 1000);
        if (left <= 0) { this.finish(el, noMotion || first); return; }   // (ran out while the slide was away: the end state, no burst)
        first = false;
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
    /** The slide comes on: from the start it forgets this run's clock; with Back it keeps it (step resumes it). */
    enter(el, scene, info) {
      this.reset(el);
      if (!info.showEndState) this.runs.delete(el);
    },
    /** Click 1 starts the clock; Back onto the slide goes on with the time left (a clock never started, or a still copy: the end state). */
    step(el, step, scene, info) {
      if (step < 1) { if (el._fx.state !== 'idle') { this.runs.delete(el); this.reset(el); } return; }
      if (el._fx.state !== 'idle') return;
      const run = this.runs.get(el);
      if (info.showEndState && !(run && run.total === this.total(el))) { this.finish(el, true); return; }
      this.start(el, info.reduced);
    },
    leave(el) { this.reset(el); },
  });

  /* ---- fx-wheel: spin the wheel; each click spins once and lands on a name picked with seededRandom (same in both windows).
     A name wins once a round (past winners greyed) until every name has won; New round (or the slide again from its start) opens all names again. ---- */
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
      el._fx = { timers: [], angle: 0, shown: 0, spinning: false, rounds: [{ round: 0, base: 0, angle: 0 }] };   // (rounds: memory only; each starts at click `base` and wheel angle `angle`)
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
      result.innerHTML = '<span class="wheel-status" aria-hidden="true"></span><span class="wheel-name" aria-live="polite" aria-atomic="true"></span><button type="button" class="wheel-reset"></button>';
      const reset = result.querySelector('.wheel-reset');
      reset.textContent = ui('fx.wheelReset');
      reset.addEventListener('click', event => { event.stopPropagation(); this.newRound(el, true); });
      ['pointerdown', 'dblclick', 'keydown'].forEach(type => reset.addEventListener(type, event => event.stopPropagation()));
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
    /** The angle the wheel ends on after spin number `spin` of a round (the pointer is at the top), the winner, and the names won before it in this round (`past`).
        A name wins once until every name has won; then all are open again (but the last winner). */
    outcome(el, scene, spin, round) {
      const names = this.names(el);
      const size = 360 / names.length;
      let angle = round ? round.angle : 0, winner = -1, won = [];
      for (let k = 1; k <= spin; k++) {
        const seed = runSeed.value + ' ' + scene.dataset.name + (round && round.round ? ' r' + round.round : '') + ' ' + k;   // (another run, other winners)
        if (won.length >= names.length) won = [];
        const open = names.map((name, i) => i).filter(i => !won.includes(i) && (won.length || i !== winner || names.length < 2));
        winner = open[Math.floor(seededRandom(seed) * open.length)];
        won.push(winner);
        const inside = (seededRandom(seed + ' offset') - 0.5) * 0.7 * size;
        const wanted = (((-(winner + 0.5) * size + inside) % 360) + 360) % 360;
        const delta = (((wanted - angle) % 360) + 360) % 360;
        angle += 360 * 5 + delta;
      }
      return { angle, winner, name: names[winner], past: won.slice(0, -1) };
    },
    /** Greys the pieces of the names that won before in this round. */
    markPast(el, past) {
      el.querySelectorAll('.wheel-svg .seg').forEach((seg, i) => seg.classList.toggle('is-past', past.includes(i)));
    },
    /** New round: every name can win again, from where the wheel stands (the other window does the same). */
    newRound(el, fromHere) {
      const fx = el._fx;
      if (!fx || !el.querySelector('.wheel-rot')) return;
      fx.timers.forEach(clearTimeout);
      fx.timers = [];
      if (fx.spinning) this.turn(el, fx.angle, false);
      fx.spinning = false;
      const last = fx.rounds[fx.rounds.length - 1];
      if (fx.shown > last.base) fx.rounds.push({ round: last.round + 1, base: fx.shown, angle: fx.angle });
      this.markPast(el, []);
      this.showEmpty(el);
      if (fromHere) this.tell(el, { type: 'round' });
    },
    /** Tells the other window about a new round (not when this came from the other window). */
    tell(el, data) { if (typeof effectSend === 'function') effectSend(el, data); },
    /** The other window started a new round. */
    message(el, data) { if (data && data.type === 'round') this.newRound(el, false); },
    /** No winner shown: the wheel at rest, no name. */
    showEmpty(el) {
      el.querySelectorAll('.seg.is-winner').forEach(seg => seg.classList.remove('is-winner'));
      this.orient(el, el._fx ? el._fx.angle : 0);
      this.status(el, false);
      const result = el.querySelector('.wheel-result');
      if (result) { result.classList.remove('is-won'); result.querySelector('.wheel-name').textContent = ''; }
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
      this.markPast(el, []);
      this.showEmpty(el);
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
    /** The slide comes on: from its start every name is open again; with Back the rounds of this visit stay. */
    enter(el, scene, info) {
      if (el._fx && !(info && info.showEndState)) el._fx.rounds = [{ round: 0, base: 0, angle: 0 }];
      this.clear(el);
      this.inks(el);
    },
    step(el, step, scene, info) {
      const fx = el._fx;
      if (!fx || !el.querySelector('.wheel-rot')) return;
      while (fx.rounds.length > 1 && step < fx.rounds[fx.rounds.length - 1].base) fx.rounds.pop();   // (Back before a New round: that round is undone)
      if (step === fx.shown) return;
      fx.timers.forEach(clearTimeout);
      fx.timers = [];
      const spinningBefore = fx.spinning;
      fx.spinning = false;
      if (step < 1) { this.clear(el); return; }
      const round = fx.rounds[fx.rounds.length - 1];
      if (step <= round.base) {   // (the click a New round came at: the wheel at rest, all names open)
        fx.shown = step;
        fx.angle = round.angle;
        this.turn(el, round.angle, false);
        this.markPast(el, []);
        this.showEmpty(el);
        return;
      }
      const result = this.outcome(el, scene, step - round.base, round);
      const instant = info.showEndState || info.reduced || step < fx.shown;
      if (spinningBefore) this.turn(el, fx.angle, false);   // an unfinished spin jumps to where it was going
      void el.offsetWidth;
      fx.shown = step;
      fx.angle = result.angle;
      this.markPast(el, result.past);
      if (instant) {
        this.turn(el, result.angle, false);
        this.showWinner(el, result.winner, result.name);
        return;
      }
      this.showEmpty(el);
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
    /** The screen reader at its click: the answer. */
    spoken(el) { return ui('sr.scratch', { answer: this.target(el).trim() }); },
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
        const node = el.querySelector('.poll-votes');
        if (node && node.firstChild) node.firstChild.nodeValue = String(Math.max(0, Math.round(value)));
        const effect = effects.find(item => item.name === 'poll');
        if (effect) effect.refreshRows(el);
      },
      min: 0, max: 9999, step: 1, label: 'fx.adjustVotes',
    },
    /** The vote count of a row. */
    votes(row) { return this.adjust.read(row); },
    /** The screen reader at its click (said by the first row for the whole poll): every answer's percent, and the winner. */
    spoken(el, step) {
      const rows = this.rowsOf(el);
      if (rows[0] !== el || step < 1) return '';
      const figures = pollFigures(rows.map(row => this.votes(row))), label = row => (row.querySelector('.poll-label') || row).textContent.trim();
      return ui('sr.poll', { list: rows.map((row, i) => label(row) + ' ' + percentText(figures.percents[i])).join(', '), winner: rows.filter((row, i) => figures.winners[i]).map(label).join(', ') || '—' });
    },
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
      });
    },
    /** Counts the row's percent up from 0 while its bar grows (same delay and length as the bar's CSS). */
    countUp(el) {
      const percent = el.querySelector(':scope > .poll-percent');
      if (!percent) return;
      const fx = el._fx || (el._fx = { raf: 0 });
      cancelAnimationFrame(fx.raf);
      const target = Number(percent.dataset.value) || 0, delay = (Number(percent.style.getPropertyValue('--i')) || 0) * 140, begin = performance.now();
      const frame = now => {
        const part = clamp((now - begin - delay) / 1300, 0, 1);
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
    enter(el, scene, info) {
      this.stopCount(el);
      el.classList.remove('is-grown');
      el.classList.toggle('is-instant', !!(info.showEndState || info.reduced));
      void el.offsetWidth;   // the empty start is painted first, so the bar can grow from it
    },
    /** Click 1 grows the bars; the percents count up with them (at once with Back or less motion). */
    step(el, step) {
      const grown = el.classList.contains('is-grown');
      el.classList.toggle('is-grown', step >= 1);
      if (step >= 1 && !grown && !el.classList.contains('is-instant')) this.countUp(el);
      else if (step < 1) this.stopCount(el);
    },
    leave(el) {
      this.stopCount(el);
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
        const size = calm ? 64 : 44 + Math.random() * 56;
        const x = calm ? (width * (i + 1) / (count + 1)) - size / 2 : 20 + Math.random() * (width - 100);   // (less motion: a tidy row across the box)
        const wobble = 30 + Math.random() * 50;
        const turn = (Math.random() - 0.5) * 50;
        const rise = height * (0.75 + Math.random() * 0.45);
        item.style.fontSize = size + 'px';
        item.style.left = x + 'px';
        if (calm) { item.textContent = emojis[i % emojis.length]; item.style.bottom = (height - size) / 2 + 'px'; }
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

