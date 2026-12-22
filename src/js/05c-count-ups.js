//@ Section 5c: count-ups (animateCountUps, countUpText, rollCountUp, flashKeyFigure).
//@ uses: motion, isCalmMotion, CONFIG, cueAccess, clamp, setPlainText, colorWithAlpha, documentDecimalMark, numberText, numberGroupMark, numberGroupFrom, writtenLanguage (from 05b-numbers, 05-sync, 01-config, 06-behaviours, 03-helpers)
//@ where: shared
  /* ---- Count-ups --------------------------------------------------------------
     <span class="count-up" data-to="92.2" data-decimals="1"> counts from 0 to
     data-to once its card has risen in, written as the shown language writes numbers (countUpText). Optional: data-from (where it starts), data-duration (ms),
     data-unit="%" or "€" (placed as the language does: "38,4 %", "€1,245,300"), data-separator="," / " " / "." / "" (a choice: 12,500 · 12 500 · 12.500 with a decimal comma · none),
     data-count-style="roll" (the digits roll up like an odometer instead of counting: rollCountUp).
     In a click item it counts on its click (onClick: called by the click, section 6). */
  /** A count-up's number as text, in the language the slides are shown in (numberText): its decimals, thousands marks when its biggest number has five digits or more (four in French: numberGroupFrom),
      its data-unit ("%" or a currency sign) placed as the language does; a separator chosen in its Separator field (countUpMarks) is kept. */
  function countUpText(element, value) {
    if (!Number.isFinite(Number(value))) return element.textContent;   // (no number to count to: its words stay, never "NaN")
    const data = element.dataset, own = countUpMarks(element);
    const biggest = Math.max(Math.abs(parseFloat(data.to)) || 0, Math.abs(parseFloat(data.from)) || 0, Math.abs(value));
    const group = own.group !== undefined ? own.group : Math.trunc(biggest).toString().length >= numberGroupFrom() ? numberGroupMark() : '';
    return numberText(Number(value), { decimals: Math.min(20, Math.max(0, parseInt(data.decimals, 10) || 0)), groupFrom: 4, group, decimal: own.decimal || documentDecimalMark(), unit: data.unit || '' });
  }
  /** The marks chosen in a count-up's Separator field: { group, decimal } (one missing: the shown language's). data-separator "" is None; a mark that is
      the own of `written` (the language the slides are written in; older files stored it so) is no choice, so that number follows the language it is shown in too. */
  function countUpMarks(element, written = writtenLanguage()) {
    const { separator, decimal } = element.dataset;
    const chosen = (separator !== undefined && separator !== numberGroupMark(written).replace('\u202f', ' ')) || (!!decimal && decimal !== documentDecimalMark(written));
    if (!chosen) return {};
    return { group: separator === undefined ? undefined : separator === ' ' ? '\u202f' : separator, decimal: decimal || (separator === '.' ? ',' : separator === ',' ? '.' : undefined) };
  }
  /** A count-up in a card (.stat-value) shrinks to fit the card when its end number `text` would be wider (its measured width); '' gives it its own size back. */
  function fitCountUp(element, text) {
    const block = element.closest('.stat-value');
    if (!block) return;
    block.style.removeProperty('font-size');
    if (text) {
      const shown = element.textContent;
      element.textContent = text;
      const room = block.clientWidth, wide = block.scrollWidth;
      if (wide > room) block.style.fontSize = fittedFontPx(parseFloat(getComputedStyle(block).fontSize), room, wide) + 'px';
      element.textContent = shown;
    }
    if (!block.getAttribute('style')) block.removeAttribute('style');
  }
  /** A "%" or currency sign written right beside a count-up (in the text or the small element next to it, "38,4 %", "€ 40") moves into its data-unit, so the number and its unit are written as the shown language writes them.
      Also at draw time (animateCountUps, settleCountUps) on the running slides, never on the editor's canvas: the saved file keeps what was typed. */
  function adoptCountUpUnit(number) {
    const take = (node, pattern) => {
      if (node && node.nodeType === 1 && /^[%$\u20ac\u00a3\u00a5]$/.test(node.textContent.trim())) { const sign = node.textContent.trim(); node.remove(); return sign; }   // (a <small>%</small>)
      const found = node && node.nodeType === 3 && pattern.exec(node.nodeValue);
      if (found) node.nodeValue = node.nodeValue.replace(pattern, '');
      return found ? found[1] : '';
    };
    const unit = take(number.nextSibling, /^[\s\u00a0\u202f]*([%$\u20ac\u00a3\u00a5])/) || take(number.previousSibling, /([$\u20ac\u00a3\u00a5])[\s\u00a0\u202f]*$/);
    if (unit) number.setAttribute('data-unit', unit);
  }

  /** The font size (px, 0.1 px steps, rounded down) that makes a text `wide` px wide fit in `room` px, with 2 px to spare (widths are whole pixels: scaled exactly it still overflowed 1-5 px). */
  function fittedFontPx(fontPx, room, wide) { return Math.floor(fontPx * (room - 2) / wide * 10) / 10; }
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

  /** Starts the count-ups of a slide (or of one click item); at once at their end with reduced or calm motion or the end state. */
  function animateCountUps(scene, showEndState, onClick) {
    const items = scene.matches && scene.matches('.count-up') ? [scene] : Array.from(scene.querySelectorAll('.count-up'));   // (a click item that is a number itself too)
    // the pace its cards rise in with: the slide's own (or the presentation's) time between items and wait before the first;
    // read once, before any number is written (a read after each write makes the browser work out the styles again: a stutter)
    const still = motion.reduced || isCalmMotion();   // (reduced motion, and calm motion too (Settings): the final number at once, no count-up)
    const counting = items.length && !still && !showEndState;
    const stagger = counting ? cssTimeMs(items[0], '--reveal-stagger') : NaN, enter = counting ? cssTimeMs(items[0], '--scene-enter-delay') : NaN;
    items.forEach(element => {
      const { from, target } = countUpRange(element);
      if (!Number.isFinite(target)) return;   // (no number to count to: its words stay as written)
      if (!element.closest('.editor-canvas')) adoptCountUpUnit(element);   // ("95<small>%</small>": "95 %" in French)
      fitCountUp(element, countUpText(element, target));   // (a big end number in a card: smaller, never past the card's edge)
      const waiting = !showEndState && !onClick && cueAccess.hidden(element);   // it counts on its click (not an item on screen before it)
      if (still || showEndState || target === from) {
        stopCountUp(element);
        holdCountUpRoom(element, '');
        element.textContent = countUpText(element, target);
        return;
      }
      // the room of the end number is kept before the start number is written, and a shorter number is padded with figure spaces (as wide
      // as a digit) unless it sits at the start edge: neither the number nor anything beside it moves while it counts, nor while it waits for its click
      const endText = countUpText(element, target), startAligned = /^(left|start)$/.test(getComputedStyle(element).textAlign), padded = value => (startAligned ? countUpText(element, value) : countUpText(element, value).padStart(endText.length, '\u2007'));   // (a number at the start edge needs no padding: the held room keeps it still)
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

