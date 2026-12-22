//@ Effects: funnel, heatmap, map pins, equation, mind map, cycle, iceberg, matrix, kanban, orbit, constellation.
//@ uses: chartPart, effects, fxRuntimeVars, longestWordLength, parseWrittenNumber, clamp, percentText, isCalmMotion, chartSvg, seededRandom (from 07-effects-registry, 05b-numbers, 03-helpers, 05-sync, 07-chart-helpers)
//@ where: shared
  /* ---- fx-funnel: the conversion badges between the stages (computed from the numbers), shown with the stage below ---- */
  effects.push({
    name: 'funnel',
    selector: '.fx-funnel',
    /** Works out the percentage between each two stages and adds one badge per gap. */
    build(el) {
      const stages = Array.from(el.querySelectorAll(':scope > ol > li'));
      const numbers = stages.map(stage => Math.max(0, parseWrittenNumber((stage.querySelector('span') || stage).textContent).value));
      // bar widths follow the numbers (at least 30 %, and never narrower than their words: CSS), in a run-time style that only reaches this funnel (fxScopedCss)
      const style = document.createElement('style');
      style.setAttribute('data-fx-runtime', '');
      const first = numbers[0] > 0 ? numbers[0] : 1;
      style.textContent = fxScopedCss(el, numbers.map((number, index) =>
        ':scope > ol > li:nth-child(' + (index + 1) + ') { width: ' + clamp(number / first * 100, 30, 100).toFixed(1) + '%; }').join(' ') +
        (stages.length > 5 ? ' :scope { --fx-funnel-row: ' + Math.floor(540 / (stages.length * 1.46 - 0.46)) + 'px; --fx-funnel-gap: ' + Math.floor(540 / (stages.length * 1.46 - 0.46) * 0.46) + 'px; }' : ''));   // (six stages or more: lower rows, so the funnel stays on the slide)
      el.appendChild(style);
      for (let index = 1; index < stages.length; index++) {
        const badge = chartPart('div', 'badge');
        badge.style.setProperty('--i', index - 1);
        badge.textContent = numbers[index - 1] > 0 ? percentText(Math.round(numbers[index] / numbers[index - 1] * 100)) : '–';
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
      const grid = chartPart('div', 'grid');
      el.style.setProperty('--weeks', weeks);
      for (let index = 0; index < weeks * 7; index++) {
        const cell = document.createElement('div');
        cell.className = 'cell l' + (digits[index] || '0');
        cell.style.cssText = '--w:' + Math.floor(index / 7) + '; --d:' + (index % 7);
        grid.appendChild(cell);
      }
      // the days beside the rows (Monday first, in the slides' language) and a week number every 4 weeks above the columns
      const days = chartPart('div', 'days'), ticks = chartPart('div', 'weeks');
      let dayName = index => ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][index];
      try { const format = new Intl.DateTimeFormat(document.documentElement.lang || 'en', { weekday: 'short' }); dayName = index => format.format(new Date(2024, 0, 1 + index)); } catch (e) { /* an unknown language: English */ }
      for (let index = 0; index < 7; index++) days.appendChild(document.createElement('span')).textContent = dayName(index);
      for (let week = 0; week < weeks; week += 4) { const tick = ticks.appendChild(document.createElement('span')); tick.textContent = String(week + 1); tick.style.gridColumn = String(week + 1); }
      el.append(ticks, days, grid);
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
    measures: true,   // (a still copy is laid out while it is built, whileLaidOut)
    selector: '.fx-equation',
    /** One sign between each two tiles: + between the parts, = before the last tile. */
    build(el) {
      const tiles = el.querySelectorAll(':scope > li').length;
      fxRuntimeVars(el, { '--eq-word': longestWordLength(el.querySelectorAll(':scope > li')) });   // (the CSS makes the tiles' text smaller for a long word)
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
      fxRuntimeVars(el, { '--fx-eq-off': Math.round(tail / 2) + 'px' });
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
      const stage = chartPart('div', 'mm-stage');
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
  const COMET_STEP_MS = 900;   // the comet's flight to the next step
  const COMET_LOOP_MS = 9000;   // one slow round of the comet after the last step
  /** Gives a cycle the length of its centre text's longest word (or a third of the text, if more) as --cy-word: the CSS sizes the text so no word breaks. */
  function cycleCentreFit(el) {
    const centre = el.querySelector('.cy-center');
    if (centre) fxRuntimeVars(el, { '--cy-word': Math.max(longestWordLength([centre]), Math.ceil(centre.textContent.trim().length / 3)) });
  }
  effects.push({
    name: 'cycle',
    selector: '.fx-cycle',
    /** Reads the steps and draws the ring, the comet and the step bubbles (all lit: the end state). */
    build(el) {
      const centerX = 640, centerY = 270, radius = 200;
      const items = Array.from(el.querySelectorAll('.cy-steps > li'));
      const stage = chartPart('div', 'cy-stage');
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
      cycleCentreFit(el);
      el.classList.toggle('cy-many', items.length > 5);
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
      // the first click starts one gap behind the first step; Back winds back at most one gap
      const start = step === 1 ? target - gap : (from > target ? Math.min(from, target + gap) : Math.max(from, target - 360));
      state.anim = comet.animate([{ transform: 'rotate(' + start + 'deg)' }, { transform: 'rotate(' + target + 'deg)' }], { duration: COMET_STEP_MS, easing: 'cubic-bezier(.5, 0, .2, 1)', fill: 'forwards' });
      if (last) state.timers.push(setTimeout(() => this.startLoop(el, target), COMET_STEP_MS));
    },
    /** The comet circles slowly and endlessly, from this angle. */
    startLoop(el, angle) {
      const comet = el.querySelector('.cy-comet');
      if (!comet || !el._fx || isCalmMotion()) return;   // (Settings › Calm motion: the comet stays where it is)
      if (el._fx.anim) el._fx.anim.cancel();
      el._fx.loopStart = angle;
      el._fx.anim = comet.animate([{ transform: 'rotate(' + angle + 'deg)' }, { transform: 'rotate(' + (angle + 360) + 'deg)' }], { duration: COMET_LOOP_MS, iterations: Infinity, easing: 'linear' });
    },
    /** Where the comet is now, in degrees (a running loop is read from its time). */
    currentAngle(state) {
      if (state.anim && state.loopStart !== undefined && state.anim.effect && state.anim.effect.getTiming().iterations === Infinity) {
        return state.loopStart + 360 * ((Number(state.anim.currentTime) % COMET_LOOP_MS) / COMET_LOOP_MS);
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
    /** Marks an iceberg with four or more items above the water (fx-ice-many: they stand in the sky on both sides of the tip) or below it (fx-ice-deep: wider rows). */
    build(element) {
      element.classList.toggle('fx-ice-many', element.querySelectorAll('.fx-above > li').length > 3);
      element.classList.toggle('fx-ice-deep', element.querySelectorAll('.fx-below > li').length > 4);
    },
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
    buildMakesClicks: true,   // (its build adds click items: built at start-up, so stepsOf counts them; slideComponents.build)
    selector: '.fx-kanban',
    lanes: { todo: 0, doing: 1, done: 2 },
    /** Reads every card's data-path, plans which click moves which card, and adds the click markers and run-time card copies. */
    build(element) {
      if (element._fx) element._fx.timers.forEach(clearTimeout);
      element._fx = { timers: [], plan: [] };
      const ghosts = chartPart('div', 'fx-ghosts');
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
        const marker = chartPart('i', 'fx-step');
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
        entry.ghost.style.translate = 'calc(' + lane + ' * var(--pitch)) calc(' + row + ' * var(--row-pitch))';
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

  /** Turns the orbit's rings (--fx-orbit-turn, glided by css) the shortest way so `chosen` stands at the front (angle 0: the outer ring turns with it, the inner one against it); none: back to their own places. */
  function orbitTurnTo(element, items, chosen) {
    let turn = 0;
    if (chosen) {
      const index = items.indexOf(chosen), slots = [4, 5, 7, 8].includes(items.length) ? items.length : 6;   // (the places of css --n and --k)
      const wanted = -(index < slots ? index : 0) * 360 / slots * (index % 2 ? -1 : 1), now = element._orbitTurn || 0;
      turn = now + ((((wanted - now) % 360) + 540) % 360 - 180);
    }
    element._orbitTurn = turn;
    if (turn) element.style.setProperty('--fx-orbit-turn', turn.toFixed(1) + 'deg');
    else element.style.removeProperty('--fx-orbit-turn');
    if (!element.getAttribute('style')) element.removeAttribute('style');
  }
  /* ---- fx-orbit: items make one turn (CSS); each click turns the rings so the next item comes to the front, grows it and shows its description ---- */
  effects.push({
    name: 'orbit',
    buildMakesClicks: true,   // (its build adds click items: built at start-up, so stepsOf counts them; slideComponents.build)
    selector: '.fx-orbit',
    /** Adds one click marker per item and the caption that shows the chosen item's description. */
    build(element) {
      const count = element.querySelectorAll('.fx-items > li').length;
      fxRuntimeVars(element, { '--orbit-word': longestWordLength(element.querySelectorAll('.fx-items > li > b')), '--orbit-core-word': longestWordLength(element.querySelectorAll('.fx-core')) });   // (the CSS makes the names smaller for a long word, so none breaks)
      for (let number = 1; number <= count; number++) {
        const marker = chartPart('i', 'fx-step');
        marker.setAttribute('data-reveal-step', number);
        element.appendChild(marker);
      }
      const caption = chartPart('div', 'fx-caption');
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
      orbitTurnTo(element, items, chosen);
      element.classList.toggle('fx-paused', !!chosen);
      element.classList.toggle('is-done', step >= items.length);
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
    /** Builds the run-time sky: background stars, the lines of the shape and the stars on its corners. */
    build(element) {
      const lines = this.readPoints(element.getAttribute('data-points'));
      const place = point => [Math.round((560 + point[0] * 4.8) * 10) / 10, Math.round((10 + point[1] * 4.8) * 10) / 10];   // a square of 480 on the right of the 1280 x 500 sky
      const sky = chartSvg('svg', { class: 'fx-sky', viewBox: '0 0 1280 500', 'data-fx-runtime': '', 'aria-hidden': 'true' });
      const stars = chartSvg('g', {}), strokes = chartSvg('g', { class: 'fx-lines' }), nodes = chartSvg('g', {});
      for (let index = 0; index < 90; index++) {
        const random = name => seededRandom('constellation ' + name + index);
        stars.appendChild(chartSvg('circle', {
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
            strokes.appendChild(chartSvg('line', { class: 'fx-line', x1: fromX, y1: fromY, x2: x, y2: y, pathLength: 1, style: '--dl:' + ((drawn + index - 1) * gap).toFixed(2) + 's' }));
          }
          if (seen.has(x + ',' + y)) return;
          seen.add(x + ',' + y);
          nodes.appendChild(chartSvg('circle', { class: 'fx-halo', cx: x, cy: y, r: 14, style: '--dl:' + delay }));
          nodes.appendChild(chartSvg('circle', { class: 'fx-node', cx: x, cy: y, r: 4, style: '--dl:' + delay }));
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

