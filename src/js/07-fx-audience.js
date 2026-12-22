//@ Effects: exercise timer and prize wheel (audience interaction; scratch, poll, emoji rain and checklist are in 07-fx-audience-poll.js).
//@ uses: chartPart, stage, state, clamp, ui, effects, effectSend, runSeed, seededRandom, burstConfettiNow, slideText, markSlideText, writeNumberText (from 06-behaviours, 02-state, 03-helpers, 04-texts, 07-effects-registry, 07-chart-helpers, 04b-languages)
//@ where: shared
  /* ---- fx-timer: exercise countdown ring; real time from timestamps, rose in the last 10 s, pulse and burst at zero ---- */
  effects.push({
    name: 'timer',
    selector: '.fx-timer',
    cue: 'cue.fx.timer',
    /** The screen reader at its click: its time. */
    spoken(el) { return slideText('said.timer', { minutes: this.adjust.read(el) }); },
    /** A running clock counts real minutes: it is settled as soon as it shows (its pulse and burst are animations). */
    settled() { return true; },
    adjust: {
      /** The minutes written in the ring. */
      read(el) { const node = el.querySelector('.timer-minutes'); return clamp(parseInt(node && node.textContent, 10) || 5, 1, 60); },
      /** Writes new minutes into the ring's number. */
      write(el, value) { const node = el.querySelector('.timer-minutes');
        if (node) writeNumberText(node, String(clamp(Math.round(value), 1, 60))); },
      min: 1, max: 60, step: 1, label: 'fx.adjustMinutes',
    },
    runs: new WeakMap(),   // live timer element -> { start, total }: when it started this run (the clock's time; never saved in the file), so Back resumes it
    /** The run of a started clock, for a window that joins later and a reload (effectRuns). */
    kept(el) { return this.runs.get(el) || null; },
    /** Takes a kept run back. */
    keep(el, run) { if (Number.isFinite(run.start) && Number.isFinite(run.total)) this.runs.set(el, { start: run.start, total: run.total }); },
    /** Adds the live ring, the MM:SS readout and the burst holder. */
    build(el) {
      if (el._fx) this.stop(el);   // an old loop of an earlier build must not survive
      el._fx = { raf: 0, start: 0, anims: [], state: 'idle', still: false };
      const live = chartPart('div', 'timer-live');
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
      if (!run || run.total !== total) { run = { start: Date.now(), total }; this.runs.set(el, run); }
      fx.start = run.start;
      fx.state = 'running';
      let first = true;
      const tick = () => {
        if (el._fx !== fx || fx.state !== 'running') return;
        let left = clamp(total - (Date.now() - fx.start), 0, total);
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
    measures: true,   // (a still copy is laid out while it is built, whileLaidOut)
    selector: '.fx-wheel',
    canvasDrawing: true,   // the editor's canvas shows its drawing (a still copy's run-time parts) around the written texts
    cue: 'cue.fx.wheel',
    /** The names of the authored list, 6 to 10 of them. */
    names(el) {
      return Array.from(el.querySelectorAll('.wheel-names li')).map(item => item.textContent.trim()).filter(Boolean).slice(0, 10);
    },
    /** Its rounds after a New round, for a window that joins later and a reload (effectRuns): the same winners there. */
    kept(el) { return el._fx && el._fx.rounds && el._fx.rounds.length > 1 ? el._fx.rounds : null; },
    /** Takes kept rounds back, at the next enter (the wheel may still have to be built). */
    keep(el, rounds) { if (Array.isArray(rounds) && rounds.length && rounds.every(round => round && ['round', 'base', 'angle'].every(key => Number.isFinite(round[key])))) el._keptRounds = rounds; },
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
        const arc = degrees => ' A' + radius + ' ' + radius + ' 0 0 1 ' + point(degrees);
        const shape = count === 1 ? 'M' + point(0) + arc(180) + arc(360) : 'M0 0 L' + point(i * size) + arc((i + 1) * size);   // (one name: the whole disc in two halves, an arc that ends where it starts is not drawn)
        svg += '<g class="seg" data-c="' + colour + '"><path d="' + shape + ' Z"></path>' +
          '<text transform="rotate(' + (mid - 90) + ')" x="' + (radius - 22) + '" y="0" text-anchor="end" dominant-baseline="central" font-size="' + (name.length > 11 ? 20 : 26) + '"></text></g>';
      });
      svg += '</g></svg></div><span class="wheel-hub"></span>';
      const stage = chartPart('div', 'wheel-stage');
      stage.innerHTML = svg + '<span class="wheel-pointer"></span>';
      stage.querySelectorAll('.seg text').forEach((text, i) => { text.textContent = names[i].length > 16 ? names[i].slice(0, 15) + '…' : names[i]; });
      // the result: "Spinning…" while it turns (seen, not read out), then the winner, read out once (a live region)
      const result = document.createElement('div');
      result.className = 'wheel-result';
      result.setAttribute('data-fx-runtime', '');
      result.innerHTML = '<span class="wheel-status" aria-hidden="true"></span><span class="wheel-name" aria-live="polite" aria-atomic="true"></span><button type="button" class="wheel-reset"></button>';
      const reset = result.querySelector('.wheel-reset');
      reset.textContent = slideText('wheel.reset');
      markSlideText(reset); markSlideText(result.querySelector('.wheel-status'));   // (the slides' language, said when the stage keeps the original's)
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
        const path = seg.querySelector('path');
        path.style.transition = 'none';   // (a piece of a slide that was hidden still fades from the old theme's colour: read the colour it ends on)
        const fill = wheelRgbOf(getComputedStyle(path).fill);
        path.style.transition = '';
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
      if (status) status.textContent = spinning ? slideText('wheel.spinning') : '';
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
      result.style.setProperty('--wheel-word', Math.max(8, ...name.split(/\s+/).map(word => word.length)));   // (a long word: the name gets smaller, so no word breaks)
      result.classList.remove('is-won');
      void result.offsetWidth;
      result.classList.add('is-won');
    },
    /** The slide comes on: from its start every name is open again; with Back the rounds of this visit stay. */
    enter(el, scene, info) {
      if (el._fx && !(info && info.showEndState)) el._fx.rounds = [{ round: 0, base: 0, angle: 0 }];
      else if (el._fx && el._keptRounds) el._fx.rounds = el._keptRounds.map(round => Object.assign({}, round));
      el._keptRounds = null;
      this.clear(el);
      this.inks(el);
    },
    /** Click `step`: the wheel at rest at a New round, else it spins to the name of that click (Back undoes the spins after it). */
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
        burstConfettiNow(el.querySelector('.wheel-result') || el);   // (a short burst for the winner; none with less motion)
      }, WHEEL_SPIN_MS + 100));
    },
    leave(el) { this.clear(el); },
  });

