//@ Effects: kinetic, decode, split flap, word cloud, terminal (text effects), and slideClock, the timers of these effects (a take that is paused or counts in holds them).
//@ uses: chartPart, effects, isKey, seededRandom, setPlainText, clamp, isCalmMotion, CONFIG, effectSend, fxRuntimeVars, longestWordLength (from 07-effects-registry, 09-controls-input, 03-helpers, 05-sync, 01-config, 07-chart-helpers)
//@ where: shared
  /* ---- slideClock: the timers of the text effects. While it is held (a take that is paused or counts in: takeHoldTalk) they wait, and afterwards they go on with the time they had left ---- */
  const slideClock = {
    holds: 0,
    heldAt: 0,          // when the hold began
    lost: 0,            // how long it was held in all (ms)
    waits: new Set(),   // the timers that run: { action, every (0: once), left, due, timer }
    /** The time in ms, without the time it was held. */
    now() { return (this.holds ? this.heldAt : performance.now()) - this.lost; },
    /** Runs `action` once after `ms`; gives the timer for clear(). */
    after(action, ms) { return this.add({ action, every: 0, left: ms }); },
    /** Runs `action` every `ms`; gives the timer for clear(). */
    every(action, ms) { return this.add({ action, every: ms, left: ms }); },
    /** Keeps a timer and starts it, unless the clock is held. */
    add(wait) {
      this.waits.add(wait);
      if (!this.holds) this.start(wait);
      return wait;
    },
    /** Starts the browser's timer for the time `wait` has left. */
    start(wait) {
      wait.due = performance.now() + wait.left;
      wait.timer = setTimeout(() => {
        if (wait.every) { wait.left = Math.max(0, wait.every - Math.max(0, performance.now() - wait.due) % wait.every); this.start(wait); } else this.waits.delete(wait);   // (a late turn does not move the next ones)
        wait.action();
      }, wait.left);
    },
    /** Ends a timer. */
    clear(wait) { clearTimeout(wait.timer); this.waits.delete(wait); },
    /** Holds the clock and every timer; each hold() needs its own goOn(). */
    hold() {
      if (this.holds++) return;
      this.heldAt = performance.now();
      this.waits.forEach(wait => { clearTimeout(wait.timer); wait.left = Math.max(0, wait.due - this.heldAt); });
    },
    /** The last hold ends: every timer goes on with the time it had left. */
    goOn() {
      if (!this.holds || --this.holds) return;
      this.lost += performance.now() - this.heldAt;
      this.waits.forEach(wait => this.start(wait));
    },
  };

  /* ---- fx-kinetic: the words rise one at a time out of a mask (css); Back shows the finished sentence ---- */
  /** Stops the timer that ends the rise. */
  function kineticStop(el) {
    if (!el._fx) return;
    el._fx.timers.forEach(timer => slideClock.clear(timer));
    el._fx.timers = [];
    el.classList.remove('fx-kinetic-playing', 'fx-kinetic-landed');
  }
  /** The time between two words of a kinetic sentence (round 243, the punchline): its own stagger, at most 240 ms, and all words together within 900 ms. */
  function kineticStep(stagger, last) { return Math.floor(Math.min(stagger, 240, last > 0 ? 900 / last : stagger)); }
  effects.push({
    name: 'kinetic',
    selector: '.fx-kinetic',
    /** Starts with no timer (an old run is stopped first). */
    build(el) {
      kineticStop(el);
      el._fx = { timers: [] };
      if (el.parentElement) fxRuntimeVars(el.parentElement, { '--kin-word': longestWordLength([el]), '--kin-len': Math.max(1, el.textContent.trim().length) });   // (the CSS makes a long sentence or a long word smaller, so it stays on the slide; on the column: a <style> inside the sentence would be part of its words)
    },
    /** The slide comes on: the words rise (css); Back or less motion shows the sentence finished. */
    enter(el, scene, info) {
      const state = el._fx;
      if (!state) return;
      kineticStop(el);
      if (info.showEndState || info.reduced) { el.classList.add('is-end'); return; }
      el.classList.remove('is-end');
      const delay = cssTimeMs(el, '--scene-enter-delay'), gap = cssTimeMs(el, '--split-stagger');   // ("0.4s" as well as "400ms")
      const base = (Number.isFinite(delay) ? delay : 300) + 350;
      const numberOf = part => Number(part.style.getPropertyValue('--i')) || 0;
      const last = Math.max(0, ...Array.from(el.querySelectorAll('.split-part'), numberOf));
      const step = kineticStep(gap > 0 ? gap : 420, last);
      if (state.step !== step && el.parentElement) { state.step = step; fxRuntimeVars(el.parentElement, { '--kin-step': step + 'ms' }); }   // (css: the words rise this far apart; on the column, as build's sizes)
      el.classList.add('fx-kinetic-playing');   // (the words get layers of their own while they rise; css)
      state.timers.push(slideClock.after(() => el.classList.remove('fx-kinetic-playing'), base + last * step + 800));
      const key = el.querySelector('.key .split-part');
      if (key) state.timers.push(slideClock.after(() => el.classList.add('fx-kinetic-landed'), base + numberOf(key) * step + 380));   // (the key word is up: one soft glow, css)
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
    el._fx.timers.forEach(timer => slideClock.clear(timer));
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
      const layer = chartPart('div', 'fx-decode-glyphs');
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
      const started = slideClock.now();
      let frame = 0;
      state.timers.push(slideClock.every(() => {
        frame++;
        const done = Math.floor((slideClock.now() - started - startDelay) / perLetter);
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
    state.timers.forEach(timer => slideClock.clear(timer));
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
    ], { duration: half, easing: CONFIG.ease.in, fill: 'forwards' }));
    cell.anims.push(cell.flapBottom.element.animate([
      { transform: 'rotateX(90deg)' },
      { transform: 'rotateX(0deg)' },
    ], { duration: half, delay: half, easing: CONFIG.ease.out, fill: 'both' }));
    cell.shown = character;
  }
  /** The little clack when a letter lands. */
  function flapLand(cell) {
    cell.anims.push(cell.element.animate([
      { transform: 'translateY(0)' },
      { transform: 'translateY(3px) scaleY(.96)', offset: .4 },
      { transform: 'none' },
    ], { duration: 160, delay: FLAP_STEP_MS, easing: CONFIG.ease.out }));
  }
  /** Ends the run: every cell shows its letter and the timer is gone. */
  function flapFinish(el) {
    flapStop(el);
    el._fx.cells.forEach(cell => flapSet(cell, cell.target));
  }
  /** The board's lines in capitals; a "·" between two parts becomes an empty tile (a dot on a flap read as ÷), and when every line has one the parts start in the same column, two empty tiles after the longest first part (round 296: one blank tile left a word fused with the next). */
  function flapLines(texts) {
    const parts = texts.map(text => text.replace(/\s+/g, ' ').trim().toUpperCase().split(/\s*·\s*/));
    const width = parts.every(part => part.length === 2) ? Math.max(...parts.map(part => Array.from(part[0]).length)) : 0;
    return parts.map(part => part.length === 2 && width ? part[0] + ' '.repeat(width - Array.from(part[0]).length + 1) + ' ' + part[1] : part.join('  '));
  }
  effects.push({
    name: 'split-flap',
    selector: '.fx-split-flap',
    /** Reads the lines (capitals, padded to the longest) and adds the board of blank cells. */
    build(el) {
      flapStop(el);
      el._fx = null;
      const lines = flapLines(Array.from(el.querySelectorAll(':scope > p')).map(line => line.textContent));
      const longest = Math.max(0, ...lines.map(line => Array.from(line).length));
      const columns = Math.max(longest, 8);   // (a longer line gets smaller tiles, never cut)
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
      state.timers.push(slideClock.every(() => {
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
      const ease = CONFIG.ease.out;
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
        if (!info.reduced && !isCalmMotion()) {   // (the floating goes on until Settings › Calm motion is on)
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
    el._fx.timers.forEach(timer => slideClock.clear(timer));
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
    const later = (action, milliseconds) => state.timers.push(slideClock.after(action, milliseconds));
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
      later(() => showOutput(outputIndex + 1), outputGap);
    };
    // a fixed time per click, however long the command: typing takes half of it, the output lines the rest
    const total = CONFIG.stepMotionMs, start = 40, typeMs = total * .5, pause = 80;
    const perCharacter = typeMs / Math.max(1, characters.length);
    const outputGap = Math.min(170, (total - start - typeMs - pause) / Math.max(1, group.outputs.length));
    characters.forEach((character, index) => {
      const jitter = (seededRandom(group.command.text + ':' + (index + 1)) - .5) * .6 * perCharacter;
      later(() => setPlainText(group.command.typed, characters.slice(0, index + 1).join('')), start + perCharacter * index + jitter);
    });
    later(() => showOutput(0), start + typeMs + pause);
  }
  effects.push({
    name: 'terminal',
    selector: '.fx-terminal',
    /** Reads the lines and adds the live screen: one row per line, all hidden, and the empty prompt. */
    build(el) {
      const screen = chartPart('div', 'fx-term-screen');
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
  /** The divider's place in percent: its own (`own`), else the one the style sheet gives (`shown`), else the middle; 0 is a place too (round 255: it was read as none, and 0% jumped to 55%). */
  function beforeAfterPlace(own, shown) { return [parseFloat(own), parseFloat(shown)].find(Number.isFinite) ?? 50; }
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
      let dragging = false, finger = null;   // (the finger that drags)
      const on = (type, handler) => { divider.addEventListener(type, handler); fx.listeners.push([type, handler]); };
      let lastSent = 0;
      // Sets the divider from the pointer and tells the other window (at most every 50 ms, and always on release).
      const setPlace = (place, force) => {
        el.style.setProperty('--ba-pos', place.toFixed(2) + '%');
        divider.setAttribute('aria-valuenow', String(Math.round(place)));
        const now = performance.now();
        if (force || now - lastSent >= 50) { lastSent = now; effectSend(el, { pos: place }); }
      };
      const moveTo = (event, force) => {
        const box = el.getBoundingClientRect();
        setPlace(clamp((event.clientX - box.left) / box.width * 100, 0, 100), force);
      };
      divider.setAttribute('role', 'slider'); divider.setAttribute('tabindex', '0'); divider.setAttribute('aria-label', ui('fx.beforeAfterDivider'));   // (run time only: the saved file stays as written)
      divider.setAttribute('aria-valuemin', '0'); divider.setAttribute('aria-valuemax', '100'); divider.setAttribute('aria-valuenow', '50');
      on('keydown', event => {   // Left and Right move the divider by 5% (the slides keep the other keys)
        const move = event.key === 'ArrowLeft' ? -5 : event.key === 'ArrowRight' ? 5 : 0;
        if (!move || event.altKey || event.ctrlKey || event.metaKey) return;
        event.preventDefault(); event.stopPropagation();
        cancelAnimationFrame(fx.frame);
        const now = beforeAfterPlace(el.style.getPropertyValue('--ba-pos'), getComputedStyle(el).getPropertyValue('--ba-pos'));
        setPlace(clamp(Math.round(now / 5) * 5 + move, 0, 100), true);
      });
      on('pointerdown', event => {
        event.stopPropagation();
        if (dragging && !event.isPrimary) return;   // (a second finger moves nothing)
        dragging = true;
        finger = event.pointerId;
        cancelAnimationFrame(fx.frame);
        try { divider.setPointerCapture(event.pointerId); } catch (error) { /* the pointer is already gone */ }
        moveTo(event);
      });
      on('pointermove', event => { if (dragging) { event.stopPropagation(); if (event.pointerId === finger) moveTo(event); } });
      ['pointerup', 'pointercancel'].forEach(type => on(type, event => { event.stopPropagation(); if (event.pointerId !== finger) return; if (dragging) { if (type === 'pointerup') moveTo(event, true); else setPlace(beforeAfterPlace(el.style.getPropertyValue('--ba-pos'), ''), true); } dragging = false; }));
      ['click', 'dblclick', 'mousedown'].forEach(type => on(type, event => { event.stopPropagation(); if (type === 'mousedown') event.preventDefault(); }));   // (a mouse drag leaves no focus on the divider: the arrow keys go on changing slides; Tab still reaches it)
      this.announce(el);
    },
    /** The divider's spoken place follows its drawn one (the start place, the sweep's end, Back). */
    announce(el) {
      const divider = el.querySelector('.ba-divider');
      if (divider && el._fx) divider.setAttribute('aria-valuenow', String(Math.round(beforeAfterPlace(el.style.getPropertyValue('--ba-pos'), getComputedStyle(el).getPropertyValue('--ba-pos')))));
    },
    /** The other window's divider position (a drag there). */
    message(el, data) {
      const fx = el._fx;
      if (!fx || !data || !Number.isFinite(data.pos)) return;
      cancelAnimationFrame(fx.frame);
      el.style.setProperty('--ba-pos', clamp(data.pos, 0, 100).toFixed(2) + '%');
      const divider = el.querySelector('.ba-divider');
      if (divider) divider.setAttribute('aria-valuenow', String(Math.round(clamp(data.pos, 0, 100))));
    },
    /** Click 1: the sweep (at once after Back or with less motion); step 0: the start place. */
    step(el, step, scene, info) {
      const fx = el._fx;
      if (!fx) return;
      if (step >= 1 && fx.swept) return;   // (a later click: the divider stays where the presenter put it, or the sweep goes on)
      fx.swept = step >= 1;
      cancelAnimationFrame(fx.frame);
      const instant = fx.fromEnd || info.reduced;
      fx.fromEnd = false;
      if (step < 1) { el.style.removeProperty('--ba-pos'); this.announce(el); return; }
      if (instant) { el.style.setProperty('--ba-pos', '50%'); this.announce(el); return; }
      const begin = performance.now();
      const tick = now => {
        const seconds = (now - begin) / 1000;
        const place = seconds >= 2.2 ? 50 : this.sweepAt(seconds);
        el.style.setProperty('--ba-pos', place.toFixed(2) + '%');
        if (seconds < 2.2) fx.frame = requestAnimationFrame(tick); else this.announce(el);
      };
      fx.frame = requestAnimationFrame(tick);
    },
    /** Stops the sweep and the listeners; the divider goes back to its start place. */
    leave(el) {
      const fx = el._fx;
      if (!fx) return;
      cancelAnimationFrame(fx.frame);
      const divider = el.querySelector('.ba-divider');
      if (divider) { fx.listeners.forEach(([type, handler]) => divider.removeEventListener(type, handler)); ['role', 'tabindex', 'aria-label', 'aria-valuemin', 'aria-valuemax', 'aria-valuenow'].forEach(name => divider.removeAttribute(name)); }
      el._fx = null;
      el.style.removeProperty('--ba-pos');
    },
  });

