//@ Section 5c: count-ups (animateCountUps, countUpText, rollCountUp, flashKeyFigure).
//@ uses: motion, CONFIG, cueAccess, clamp, setPlainText, colorWithAlpha, documentDecimalMark (from 05b-numbers, 05-sync, 01-config, 06-behaviours, 03-helpers)
//@ where: shared
  /* ---- Count-ups --------------------------------------------------------------
     <span class="count-up" data-to="92.2" data-decimals="1"> counts from 0 to
     data-to once its card has risen in. Optional: data-from (where it starts), data-duration (ms),
     data-separator="," / " " / "." (thousands: 12,500 · 12 500 · 12.500 with a decimal comma),
     data-count-style="roll" (the digits roll up like an odometer instead of counting: rollCountUp).
     In a click item it counts on its click (onClick: called by the click, section 6). */
  /** A count-up's number as text: its decimals, its thousands separator and its decimal sign. */
  function countUpText(element, value) {
    const decimals = parseInt(element.dataset.decimals || '0', 10);
    const separator = element.dataset.separator || '';
    const fixed = (Number(Number(value).toFixed(decimals)) === 0 ? 0 : Number(value)).toFixed(decimals);   // (never "-0")
    const mark = element.dataset.decimal || (separator === '.' ? ',' : separator === ',' ? '.' : documentDecimalMark());   // data-decimal="," : a decimal comma; none: the deck's
    const [whole, fraction] = fixed.split('.');
    const grouped = separator ? whole.replace(/\B(?=(\d{3})+(?!\d))/g, separator === ' ' ? '\u202f' : separator) : whole;   // (a narrow space never breaks the number)
    return fraction === undefined ? grouped : grouped + mark + fraction;
  }
  /** Where a count-up starts and ends: { from (data-from, else 0), target (data-to) }. */
  function countUpRange(element) {
    const from = parseFloat(element.dataset.from);
    return { from: Number.isFinite(from) ? from : 0, target: parseFloat(element.dataset.to) };
  }
  /** Keeps the room of the end number `text` while a count-up counts (its real width, measured once), so the number never jiggles or jumps at the end; '' gives it back. */
  function holdCountUpRoom(element, text) {
    element.style.removeProperty('min-width');
    if (text) {
      const shown = element.textContent;
      element.textContent = text;
      const width = parseFloat(getComputedStyle(element).width);   // (the laid-out width, not scaled with the stage)
      element.textContent = shown;
      if (width > 0) element.style.minWidth = width + 'px';
    }
    if (!element.getAttribute('style')) element.removeAttribute('style');   // (nothing of it stays in the slide)
  }
  /** Starts a new run of a count-up, which stops a count that may still run; returns the run's number. */
  function stopCountUp(element) { return (element.countUpRun = (element.countUpRun || 0) + 1); }

  /** Starts the count-ups of a slide (or of one click item); at once at their end with reduced motion or the end state. */
  function animateCountUps(scene, showEndState, onClick) {
    const items = scene.matches && scene.matches('.count-up') ? [scene] : Array.from(scene.querySelectorAll('.count-up'));   // (a click item that is a number itself too)
    // the pace its cards rise in with: the slide's own (or the presentation's) time between items and wait before the first;
    // read once, before any number is written (a read after each write makes the browser work out the styles again: a stutter)
    const counting = items.length && !motion.reduced && !showEndState;
    const stagger = counting ? cssTimeMs(items[0], '--reveal-stagger') : NaN, enter = counting ? cssTimeMs(items[0], '--scene-enter-delay') : NaN;
    items.forEach(element => {
      const { from, target } = countUpRange(element);
      const waiting = !showEndState && !onClick && cueAccess.hidden(element);   // it counts on its click (not an item on screen before it)
      if (motion.reduced || showEndState || target === from) {
        stopCountUp(element);
        holdCountUpRoom(element, '');
        element.textContent = countUpText(element, target);
        return;
      }
      // the room of the end number is kept before the start number is written, and a shorter number is padded with figure spaces (as wide
      // as a digit): neither the number nor anything beside it moves while it counts, nor while it waits for its click
      const endText = countUpText(element, target), padded = value => countUpText(element, value).padStart(endText.length, '\u2007');
      holdCountUpRoom(element, endText);
      element.textContent = padded(from);
      if (waiting) { stopCountUp(element); return; }
      const run = stopCountUp(element);
      const duration = parseFloat(element.dataset.duration) > 0 ? parseFloat(element.dataset.duration) : CONFIG.countUp.durationMs;
      const delay = onClick ? CONFIG.countUp.riseMs : revealOrderOf(element) * (Number.isFinite(stagger) ? stagger : CONFIG.countUp.staggerMs) + (Number.isFinite(enter) ? enter + CONFIG.countUp.riseMs : CONFIG.countUp.startDelayMs);
      // an odometer (data-count-style="roll"), not in a gradient text (its rolling digits would lose the gradient)
      if (element.dataset.countStyle === 'roll' && !clipsTextBackground(element)) { rollCountUp(element, from, target, delay, duration, run); return; }
      let startTime = null;

      function tick(now) {
        if (startTime === null) startTime = now;
        const progress = clamp((now - startTime - delay) / duration, 0, 1);
        const easedProgress = 1 - Math.pow(1 - progress, 3);   // ease out: fast first, slow at the end
        if (run !== element.countUpRun) return;                // a newer visit (or a changed number) owns this number
        setPlainText(element, padded(from + (target - from) * easedProgress));
        if (progress < 1 && (element.closest('.scene') || scene).classList.contains('is-visible')) requestAnimationFrame(tick);
        else {
          holdCountUpRoom(element, '');
          element.textContent = endText;
          if (progress >= 1) flashKeyFigure(element);
        }
      }
      requestAnimationFrame(tick);
    });
  }

  /** True when the element or a parent (up to its slide) paints its text with its background (a gradient text):
      text in strips laid over it would not be painted. */
  function clipsTextBackground(element) {
    for (let node = element; node && node.nodeType === 1 && !node.classList.contains('scene'); node = node.parentElement) {
      const style = getComputedStyle(node);
      if (/text/.test(style.backgroundClip || '') || /text/.test(style.webkitBackgroundClip || '')) return true;
    }
    return false;
  }
  /** data-count-style="roll": every digit of the end number is a window over a strip of digits 0–9 that rolls up to
      it, like an odometer; the digits further right turn more often (up to 3 extra turns). The separators and the
      decimal mark stay still. When all strips have stopped, the plain number is back (the element holds text only). */
  function rollCountUp(element, from, target, delay, duration, run) {
    const endText = countUpText(element, target);
    const endDigits = endText.replace(/\D/g, '');
    const startDigits = countUpText(element, from).replace(/\D/g, '').padStart(endDigits.length, '0').slice(-endDigits.length);
    element.textContent = '';
    const rolls = [];
    let index = 0;
    Array.from(endText).forEach(character => {
      if (!/\d/.test(character)) { element.appendChild(document.createTextNode(character)); return; }
      const first = Number(startDigits[index]) || 0, turns = Math.min(index, 3);
      let last = turns * 10 + Number(character);
      if (last < first) last += 10;   // it always rolls forward
      // the window: the end digit itself (hidden) keeps the number's width and baseline; the strip rolls over it
      const column = document.createElement('span');
      column.className = 'count-roll';
      const space = document.createElement('span');
      space.className = 'count-roll-space';
      space.textContent = character;
      const strip = document.createElement('span');
      strip.className = 'count-roll-strip';
      for (let digit = 0; digit <= last; digit += 1) {
        const cell = document.createElement('span');
        cell.textContent = String(digit % 10);
        strip.appendChild(cell);
      }
      column.append(space, strip);
      element.appendChild(column);
      rolls.push({ strip, first, last, cells: last + 1, index });
      index += 1;
    });
    const count = Math.max(1, rolls.length - 1);
    const animations = rolls.map(({ strip, first, last, cells, index: position }) => strip.animate(
      [{ transform: 'translateY(' + (-first / cells * 100) + '%)' }, { transform: 'translateY(' + (-last / cells * 100) + '%)' }],
      { duration: duration * (.7 + .3 * position / count), delay, easing: 'cubic-bezier(.22, .8, .3, 1)', fill: 'both' }));
    Promise.all(animations.map(animation => animation.finished)).then(() => {
      if (run !== element.countUpRun) return;   // a newer visit (or a changed number) owns this number
      holdCountUpRoom(element, '');
      element.textContent = endText;
      flashKeyFigure(element);
    }).catch(() => {});   // (cancelled: the element was rewritten)
  }

  /** The --order of the nearest revealed parent (0 when there is none). */
  function revealOrderOf(element) {
    const host = element.closest('[style*="--order"]');
    return host ? parseFloat(getComputedStyle(host).getPropertyValue('--order')) || 0 : 0;
  }

  /** A short amber flash on a key-figure card when its number is done. */
  function flashKeyFigure(element) {
    const card = element.closest('.stat.key-figure');
    if (!card || motion.reduced) return;
    const amber = alpha => colorWithAlpha('--color-accent', alpha);
    card.animate([
      { transform: 'none', boxShadow: `0 0 0 0 ${amber(0)}` },
      { transform: 'scale(1.045)', boxShadow: `0 0 0 3px ${amber(.65)}`, offset: .35 },
      { transform: 'none', boxShadow: `0 0 0 0 ${amber(0)}` },
    ], { duration: 650, easing: CONFIG.ease.out });
  }

