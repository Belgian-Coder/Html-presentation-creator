//@ Section 7: custom keyframe animations, text split, footer, shape draw, progress line.
//@ uses: dataBlocks, hasOwn, clamp, byId, parseJsonOr, init, scenes, isBackupSlide, talkRoutes, talkPosition, talkLength (from 01b-data-blocks, 03-helpers, 02-state, 23-startup, 10-talk-routes)
//@ where: shared
  /* ---- Custom animations with keyframes (made in the editor, or by hand) ----
     The ANIMATIONS block (<script type="application/json" id="deckAnimations">) holds named animations:
       "pulse": { "trigger": "slide", "duration": 1200, "delay": 300, "easing": "ease-out",
                  "repeat": 1, "alternate": false,
                  "keyframes": [ { "at": 0, "opacity": 0, "x": -80 }, { "at": 100, "opacity": 1, "x": 0 } ] }
     trigger "slide": plays when the slide comes on; "click": plays at the element's data-reveal-step.
     repeat: a number of times, or "infinite". Keyframe values (each optional): at (0-100 %), opacity
     (0-1), x and y (px), scale (1 = normal), rotate (degrees), blur (px), and "ease": how it moves from this
     keyframe to the next (see segmentEasing; without it, the animation's easing); scaleX / scaleY (stretch), skew
     (degrees), brightness (1 = as it is) and hue (degrees: a colour shift). "origin" (optional): the point it turns and grows around, e.g. "left top" or "center bottom"
     (without it: the middle); only the animation turns there, the element's own rotation keeps its middle.
     An element uses one with data-animation="pulse". The script turns the block into CSS @keyframes
     when the page opens (a <style id="deckAnimationStyles">), so the animations are plain CSS. */
  const EASINGS = { linear: 'linear', ease: 'ease', 'ease-in': 'var(--ease-in)', 'ease-out': 'var(--ease-out)', 'ease-in-out': 'var(--ease-in-out)', elastic: 'var(--ease-elastic)' };   // (the deck's own curves, css/base)
  /** The easing of an animation (its name in EASINGS) as a value element.animate takes (no var()). */
  function animationEasing(name) {
    const css = EASINGS[name] || EASINGS['ease-out'], token = css.match(/^var\((--[\w-]+)\)$/);
    return token ? getComputedStyle(document.documentElement).getPropertyValue(token[1]).trim() || 'ease-out' : css;
  }
  const KEYFRAME_DEFAULTS = { opacity: 1, x: 0, y: 0, scale: 1, rotate: 0, blur: 0, scaleX: 1, scaleY: 1, skew: 0, brightness: 1, hue: 0 };   // brightness: × (1 = as it is), hue: a colour shift in degrees   // scaleX / scaleY: stretched (× the scale), skew: slanted (degrees)
  /** Easing of one segment (a keyframe's "ease"): named curves; springs (by how much they bounce); hold (jumps at the end). */
  const SEGMENT_EASINGS = { smooth: 'cubic-bezier(.4, 0, .2, 1)', 'ease-out': 'cubic-bezier(0, 0, .2, 1)', 'ease-in': 'cubic-bezier(.4, 0, 1, 1)', linear: 'linear',
    'back-out': 'cubic-bezier(.34, 1.56, .64, 1)', 'back-in': 'cubic-bezier(.36, 0, .66, -.56)', 'back-in-out': 'cubic-bezier(.68, -.6, .32, 1.6)', hold: 'steps(1, end)' };
  const SPRING_DAMPING = { 'spring-soft': .7, 'spring-bouncy': .4, 'spring-wobbly': .22 };

  /** A spring as a CSS linear() easing: it settles by the end of the segment (damping 1 = no bounce, lower = more). */
  function springEasing(damping) {
    const omega = 6.2 / damping, bounce = omega * Math.sqrt(1 - damping * damping), values = [];
    for (let i = 0; i <= 48; i++) {
      const t = i / 48;
      values.push(1 - Math.exp(-damping * omega * t) * (Math.cos(bounce * t) + damping * omega / bounce * Math.sin(bounce * t)));
    }
    values[48] = 1;
    return 'linear(' + values.map(value => Math.round(value * 1000) / 1000).join(', ') + ')';
  }
  /** The CSS easing of a keyframe's "ease": a name above, "steps-4" ("hold-start" / "steps-4-start": the jump at the start), or "cubic-bezier(x1, y1, x2, y2)" (x between 0 and 1); null when unknown. */
  function segmentEasing(value) {
    const text = String(value || '').trim();
    if (!text) return null;
    if (hasOwn(SEGMENT_EASINGS, text)) return SEGMENT_EASINGS[text];
    if (hasOwn(SPRING_DAMPING, text)) return springEasing(SPRING_DAMPING[text]);
    if (text === 'hold-start') return 'steps(1, start)';   // jumps at once (a hold played backwards, ⇄ Reverse)
    const steps = text.match(/^steps-(\d{1,2})(-start)?$/);
    if (steps) return 'steps(' + Math.max(1, Number(steps[1])) + (steps[2] ? ', start)' : ', end)');
    const bezier = text.match(/^cubic-bezier\(\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*\)$/);
    if (bezier && [1, 3].every(i => Number(bezier[i]) >= 0 && Number(bezier[i]) <= 1) && bezier.slice(1).every(part => Number.isFinite(Number(part)))) return 'cubic-bezier(' + bezier.slice(1).map(Number).join(', ') + ')';
    return null;
  }

  /** A safe animation name: lower-case letters, digits and dashes. */
  function animationName(text) { return String(text || '').toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40); }

  /** Which CSS properties an animation's keyframes use: an animation that only moves leaves the
      element's own opacity alone, and one that only fades leaves its transform alone. */
  function usedProperties(frames) {
    const uses = name => frames.some(frame => frame[name] !== undefined && frame[name] !== '');
    return { stretch: uses('scaleX') || uses('scaleY'), slant: uses('skew'), opacity: uses('opacity'), transform: ['x', 'y', 'scale', 'rotate', 'scaleX', 'scaleY', 'skew'].some(uses),
      blur: ['blur', 'brightness', 'hue'].some(uses), blurOwn: uses('blur'), brightness: uses('brightness'), hue: uses('hue') };   // blur: the filter is used (blur, brightness or hue)
  }

  const negate = percent => (percent === '0%' ? percent : percent.startsWith('-') ? percent.slice(1) : '-' + percent);
  /** An animation's turning point ("left top", "center bottom" …) as the shift from the middle, in % of the element; null: the middle. */
  function originShift(origin) {
    const words = String(origin || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length || words.length > 2) return null;
    const across = { left: '-50%', right: '50%' }, down = { top: '-50%', bottom: '50%' };
    let x = '0%', y = '0%';
    for (const word of words) {
      if (hasOwn(across, word)) x = across[word];
      else if (hasOwn(down, word)) y = down[word];
      else if (word !== 'center') return null;
    }
    return x === '0%' && y === '0%' ? null : [x, y];
  }
  /** The CSS of one keyframe ("opacity: 0; transform: ...; filter: ..."), only the properties in `used`. */
  function keyframeCss(frame, used) {
    const value = name => Number.isFinite(Number(frame[name])) && frame[name] !== '' ? Number(frame[name]) : KEYFRAME_DEFAULTS[name];
    const parts = [];
    if (used.opacity) parts.push('opacity: calc(' + value('opacity') + ' * var(--element-opacity, 1));');   // (times its own opacity, Style)
    if (used.transform) {
      const stretch = used.stretch ? ' scale(' + value('scaleX') + ', ' + value('scaleY') + ')' : '', slant = used.slant ? ' skewX(' + value('skew') + 'deg)' : '';   // (only when used: older animations keep their exact CSS)
      // its turning point (used.origin): there, then back (translate % is of the element itself), so it turns and grows around it
      const toOrigin = used.origin ? ' translate(' + used.origin[0] + ', ' + used.origin[1] + ')' : '', back = used.origin ? ' translate(' + negate(used.origin[0]) + ', ' + negate(used.origin[1]) + ')' : '';
      parts.push('transform: translate(' + value('x') + 'px, ' + value('y') + 'px)' + toOrigin + ' scale(' + value('scale') + ')' + stretch + ' rotate(' + value('rotate') + 'deg)' + slant + back + ';');
    }
    if (used.blur) {   // the filter: only the parts the animation uses (an older animation keeps its exact CSS); its shadow stays (Style)
      const filters = [];
      filters.push('var(--reveal-blur, )');   // (the Blur click effect, css/05: an animation's filter never switches it off)
      if (used.blurOwn !== false) filters.push('blur(' + Math.max(0, value('blur')) + 'px)');   // (below 0 the whole filter would be invalid)
      if (used.brightness) filters.push('brightness(' + Math.max(0, value('brightness')) + ')');
      if (used.hue) filters.push('hue-rotate(' + value('hue') + 'deg)');
      parts.push('filter: ' + filters.join(' ') + ' var(--image-look, ) var(--element-shadow, );');   // (an image's look stays too)
    }
    return parts.join(' ');
  }

  /** The keyframes of a definition, sorted, with a frame at 0 % and at 100 %. */
  function sortedKeyframes(definition) {
    const frames = (Array.isArray(definition.keyframes) ? definition.keyframes : []).filter(frame => frame && typeof frame === 'object')
      .map(frame => Object.assign({}, frame, { at: clamp(Number(frame.at) || 0, 0, 100) })).sort((a, b) => a.at - b.at);
    if (!frames.length || frames[0].at > 0) frames.unshift(Object.assign({}, frames[0] || {}, { at: 0 }));
    if (frames[frames.length - 1].at < 100) frames.push(Object.assign({}, frames[frames.length - 1], { at: 100 }));
    return frames;
  }

  /** All animations of the block as CSS. */
  function animationCss(definitions) {
    let css = '';
    Object.keys(definitions || {}).forEach((rawName, index) => {
      const name = animationName(rawName) + '-' + index;   // a unique keyframes name, also for names that only differ in case
      const definition = definitions[rawName];
      if (!name || !definition || typeof definition !== 'object') return;
      const frames = sortedKeyframes(definition);
      const used = Object.assign(usedProperties(frames), { origin: originShift(definition.origin) });
      const repeat = definition.repeat === 'infinite' ? 'infinite' : Math.max(1, Math.round(Number(definition.repeat) || 1));
      const timing = Math.max(0, Number(definition.duration) || 800) + 'ms ' + (EASINGS[definition.easing] || EASINGS['ease-out']) + ' ' +
        Math.max(0, Number(definition.delay) || 0) + 'ms ' + repeat + ' ' + (definition.alternate ? 'alternate' : 'normal') + ' both';
      const selector = '[data-animation="' + String(rawName).replace(/["\\\n]/g, character => '\\' + character.charCodeAt(0).toString(16) + ' ') + '"]';   // the name exactly as the elements write it
      if (used.origin) css += '.scene ' + selector + ' { transform-origin: 50% 50% !important; }\n';   // its turning point counts from the middle (never a flip effect's or the slide's own)
      const easeOf = frame => { const easing = segmentEasing(frame.ease); return easing ? ' animation-timing-function: ' + easing + ';' : ''; };   // from this keyframe to the next
      css += '@keyframes deck-' + name + ' {' + frames.map(frame => ' ' + frame.at + '% { ' + keyframeCss(frame, used) + easeOf(frame) + ' }').join('') + ' }\n';
      if (definition.trigger === 'click') {
        // before its click the element looks like the first keyframe; the click plays the animation
        // before its click the element looks like the first keyframe, in full (also an animation that only moves stays visible)
        css += '.scene ' + selector + '[data-reveal-step] { transition: none; ' + keyframeCss(frames[0], Object.assign({}, used, { opacity: true, transform: true })) + ' }\n';
        css += '.scene ' + selector + '[data-reveal-step].is-revealed { animation: deck-' + name + ' ' + timing + '; }\n';
      } else {
        css += '.scene.is-visible ' + selector + ' { animation: deck-' + name + ' ' + timing + '; }\n';
      }
      // still copies (preview, Slides drawer, print, editor) show the last keyframe
      const finalFrame = frames[frames.length - 1];
      const endsHidden = definition.trigger === 'click' && used.opacity && Number(finalFrame.opacity) < 0.12;
      const lastFrame = keyframeCss(endsHidden ? Object.assign({}, finalFrame, { opacity: 0.12 }) : finalFrame, used);   // an Out on a click: faint in still copies
      if (lastFrame) css += '.still-slide ' + selector + ':not(.is-previewing) { ' + lastFrame.replace(/;/g, ' !important;') + ' }\n';
    });
    return css;
  }

  const customAnimations = {
    /** The definitions in the file. */
    definitions() {
      return dataBlocks.read('deckAnimations', {});
    },
    /** Puts the CSS of the animations on the page (at start-up). */
    apply(definitions) {
      let style = byId('deckAnimationStyles');
      if (!style) {
        style = document.createElement('style');
        style.id = 'deckAnimationStyles';
        document.body.appendChild(style);   // after the main CSS, so these rules win a tie
      }
      style.textContent = animationCss(definitions || this.definitions());
    },
  };

  /* ---- Text by word, letter or line (data-split="word" | "letter" | "line") ----
     Each word (or letter) gets a span of its own with its number (--i), so the CSS (section 6) lets them rise in one
     after another, --split-stagger apart. By line: the words of one line share their number (numberLines; again
     when the slide comes on, as the lines may have changed). data-split-effect: how each part comes in (CSS);
     data-split-order: which part first (reverse, middle, edges or random: see splitOrder). Done when the page opens (and on the editor's playing copy); the file keeps
     the plain text. Screen readers read the whole text (aria-label). */
  function splitText(element) {
    if (!element || element.splitParts) return;
    const byLetter = element.getAttribute('data-split') === 'letter';
    // letters as a reader sees them: an accent or an emoji with its skin tone or flag stays one letter
    const letters = typeof Intl !== 'undefined' && Intl.Segmenter ? (word => Array.from(new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(word), piece => piece.segment)) : (word => Array.from(word));
    const part = (text, index) => {
      const span = document.createElement('span');
      span.className = 'split-part';
      span.textContent = text;
      span.style.setProperty('--i', index);
      span.setAttribute('aria-hidden', 'true');
      return span;
    };
    if (!element.hasAttribute('aria-label')) { element.setAttribute('aria-label', element.textContent.replace(/\s+/g, ' ').trim()); element.setAttribute('data-split-label', ''); }   // our own label (marked, so a copy knows it too): removed again by unsplitText
    // the text pieces, and a counted number as one piece (it counts inside its part, so it rises with its words)
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, { acceptNode: node =>
      (node.nodeType === Node.ELEMENT_NODE ? (node.matches('.count-up') ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP) : node.parentElement.closest('.count-up') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) });
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    let index = 0;
    element.splitParts = [];   // per text node: the node itself (kept, so whoever holds it can still change it) and its parts
    nodes.forEach(node => {
      if (node.nodeType === Node.ELEMENT_NODE) {   // a counted number: wrapped whole in a part of its own
        const holder = part('', index++);
        node.replaceWith(holder);
        holder.appendChild(node);
        element.splitParts.push({ node, parts: [holder] });
        return;
      }
      const parts = [];
      node.nodeValue.split(/(\s+)/).forEach(piece => {
        if (!piece) return;
        if (/^\s+$/.test(piece)) { parts.push(document.createTextNode(piece)); return; }
        if (!byLetter) { parts.push(part(piece, index++)); return; }
        const word = document.createElement('span');   // a word never breaks between its letters
        word.className = 'split-word';
        word.setAttribute('aria-hidden', 'true');
        letters(piece).forEach(letter => word.appendChild(part(letter, index++)));
        parts.push(word);
      });
      node.splitHost = element;
      node.replaceWith(...parts);
      element.splitParts.push({ node, parts });
    });
    if (element.getAttribute('data-split') === 'line') numberLines(element);
    else if (element.hasAttribute('data-split-order')) {
      const parts = Array.from(element.querySelectorAll('.split-part'));
      splitOrder(element, parts.map((part, index) => index)).forEach((number, index) => parts[index].style.setProperty('--i', number));
    }
    if (element.getAttribute('data-split') !== 'line') markCaretParts(Array.from(element.querySelectorAll('.split-part')));
  }
  /** Typed with a cursor: of the parts that come in together (one line, or two from the middle), only the last one shows the cursor. */
  function markCaretParts(parts) {
    const last = new Map();
    parts.forEach(part => { part.classList.remove('split-caret-part'); last.set(part.style.getPropertyValue('--i'), part); });
    last.forEach(part => part.classList.add('split-caret-part'));
  }
  /** data-split-order: the numbers 0, 1, 2 … (in reading order) as the order the parts come in.
      reverse: the last one first; middle: from the middle out (two at a time); edges: from both ends in;
      random: shuffled, the same way every time (from the text itself: the audience and the presenter's preview agree). */
  function splitOrder(element, numbers) {
    const how = element.getAttribute('data-split-order');
    const count = numbers.length ? Math.max(...numbers) + 1 : 0;
    if (!how || count < 2) return numbers;
    const fromMiddle = number => Math.floor(Math.abs(2 * number - (count - 1)) / 2);   // 0 in the middle
    let map;
    if (how === 'reverse') map = number => count - 1 - number;
    else if (how === 'middle') map = fromMiddle;
    else if (how === 'edges') map = number => fromMiddle(0) - fromMiddle(number);
    else if (how === 'random') {
      let seed = 0;
      for (const character of element.textContent.replace(/\s+/g, ' ').trim()) seed = (seed * 31 + character.charCodeAt(0)) >>> 0;
      const next = () => { seed = (seed + 0x6D2B79F5) >>> 0; let value = Math.imul(seed ^ (seed >>> 15), 1 | seed); value ^= value + Math.imul(value ^ (value >>> 7), 61 | value); return ((value ^ (value >>> 14)) >>> 0) / 4294967296; };
      const shuffled = Array.from({ length: count }, (unused, index) => index);
      for (let index = count - 1; index > 0; index--) { const other = Math.floor(next() * (index + 1)); [shuffled[index], shuffled[other]] = [shuffled[other], shuffled[index]]; }
      map = number => shuffled[number];
    } else return numbers;
    return numbers.map(map);
  }
  /** By line: each word gets the number of its line (a word lower than the bottom of the line so far starts the next one). */
  function numberLines(element) {
    const parts = Array.from(element.querySelectorAll('.split-part'));
    if (!parts.length || !element.getClientRects().length) return;   // not laid out (yet): numbered when its slide comes on
    // the top of a word in the text's own frame (a word inside a positioned span counts from that span: added up)
    const ends = new Set([element, element.offsetParent]);
    const topOf = part => { let top = 0; for (let node = part; node && !ends.has(node); node = node.offsetParent) top += node.offsetTop; return top; };
    let line = -1, bottom = -Infinity, lineTop = Infinity;
    const lines = parts.map(part => {
      const top = topOf(part);
      // lower than the line so far: the next line; higher than its top: the next column (Text columns) starts
      if (top >= bottom - 1 || top < lineTop - part.offsetHeight / 2) { line++; bottom = top + part.offsetHeight; lineTop = top; }
      else bottom = Math.max(bottom, top + part.offsetHeight);
      return line;
    });
    splitOrder(element, lines).forEach((number, index) => parts[index].style.setProperty('--i', number));
    markCaretParts(parts);
  }
  /** Puts the original text back (before a change of the text, and in every copy the editor saves). */
  function unsplitText(element) {
    if (element && element.splitParts) {
      element.splitParts.forEach(({ node, parts }) => {
        if (!parts.length || !parts[0].parentNode) return;
        parts[0].before(node);
        parts.forEach(piece => piece.remove());
      });
      element.splitParts = null;
      dropSplitLabel(element);
      return;
    }
    // a copy (cloned: without the kept nodes): its parts become plain text again
    if (!element || !element.querySelector('.split-part')) return;
    element.querySelectorAll('.split-word').forEach(word => word.replaceWith(word.textContent));
    element.querySelectorAll('.split-part').forEach(piece => piece.replaceWith(...piece.childNodes));   // (a counted number in a part stays itself)
    element.normalize();
    dropSplitLabel(element);
  }
  /** Takes away the aria-label the split put there itself (marked data-split-label); a label the author wrote stays. */
  function dropSplitLabel(element) {
    if (!element.hasAttribute('data-split-label')) return;
    element.removeAttribute('aria-label');
    element.removeAttribute('data-split-label');
  }

  /* ---- A footer on every slide (data-footer on the deck: "number", "text" or "both"; data-footer-text) ----
     Written into each slide when the page opens (and on the editor's canvas), never into the file: a slide with
     data-no-footer has none. Still copies (print, the next-slide preview) are copies of these slides, so they have it too. */
  const slideFooter = {
    /** Writes the footer (number, text or both) into a slide, as the deck's data-footer says. */
    apply(scene, numberText, deckElement) {
      scene.querySelectorAll(':scope > .slide-footer').forEach(old => old.remove());
      const mode = deckElement.getAttribute('data-footer') || '';
      if (!['number', 'text', 'both'].includes(mode) || scene.hasAttribute('data-no-footer')) return;
      const text = (deckElement.getAttribute('data-footer-text') || '').trim();
      const footer = document.createElement('div');
      footer.className = 'slide-footer';
      footer.setAttribute('aria-hidden', 'true');
      footer.setAttribute('data-no-edit', '');
      footer.textContent = (mode === 'number' ? [numberText] : mode === 'text' ? [text] : [text, numberText]).filter(Boolean).join('  ·  ');
      scene.appendChild(footer);
    },
  };

  /* ---- A shape that draws itself in (data-draw, css/05): each line's length on the slide in --draw-length ----
     Its lines keep their thickness when the shape stretches (non-scaling stroke), so the dashes count in slide pixels:
     the length is worked out from points along the line, stretched like the shape. */
  function measureShapeDraw(shape) {
    const svg = shape.querySelector('svg');
    if (!svg) return;
    const flat = shape.classList.contains('icon-art');   // (an icon's lines scale with its drawing: their lengths count in its own units)
    const width = flat ? 1 : svg.clientWidth / 100, height = flat ? 1 : svg.clientHeight / 100;   // a shape's 100 x 100 drawing, stretched (the stage's own scale does not count)
    svg.querySelectorAll('rect, ellipse, circle, line, polyline, polygon, path').forEach(part => {
      if (typeof part.getTotalLength !== 'function') return;
      const total = part.getTotalLength(), steps = 64;
      let length = 0, before = part.getPointAtLength(0);
      for (let i = 1; i <= steps; i++) {
        const point = part.getPointAtLength(total * i / steps);
        length += Math.hypot((point.x - before.x) * width, (point.y - before.y) * height);
        before = point;
      }
      part.style.setProperty('--draw-length', Math.ceil(length + 2));
    });
  }

  /* ---- A progress line (data-progress-line="top" or "bottom" on the deck) ----
     A thin bar along the stage that grows with every slide of the talk (none on the backup slides). It is made when the page
     opens, never written into the file. */
  const progressLine = {
    bar: null,
    /** Makes the progress line when the deck asks for one. */
    init() {
      if (!['top', 'bottom'].includes(deck.getAttribute('data-progress-line'))) return;
      this.bar = document.createElement('div');
      this.bar.className = 'deck-progress';
      this.bar.setAttribute('aria-hidden', 'true');
      stage.insertBefore(this.bar, stage.querySelector(':scope > .spotlight'));   // (under the spotlight: it dims with the slide)
    },
    /** Sets the length of the progress line for this slide (hidden on a backup slide or one the talk version leaves out). */
    show(scene) {
      if (!this.bar) return;
      const index = scenes.indexOf(scene);
      this.bar.hidden = index < 0 || isBackupSlide(index) || talkRoutes.isLeftOut(index);
      if (!this.bar.hidden) this.bar.style.setProperty('--deck-progress', String((talkPosition(index) + 1) / talkLength()));   // (along the route when one is chosen)
    },
  };

