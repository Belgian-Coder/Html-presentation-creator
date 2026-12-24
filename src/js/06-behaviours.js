//@ Section 6: click steps (data-reveal-step) and applyCueState / cueAccess, the one cue state.
//@ uses: CONFIG, motion, slideTimeout, ink, byId, runSafely, slideDecoration, clamp, chartStoryName, slideText, markSlideText (from 01-config, 05-sync, 03-helpers, 02-state, 07-effects-registry, 07-components-charts-3, 04b-languages, 09-controls-ink)
//@ where: shared
  /* ===========================================================================
     6. CLICK STEPS AND THE CUE STATE
     Every slide moves the same way: elements with data-reveal-step appear one per Next click (revealStepsBehaviour),
     and applyCueState (below) is the one place that says what is shown after each click.
     =========================================================================== */

  /* ---- Elements with data-reveal-step="1", "2", ... appear one per Next click ---- */
  const revealStepsBehaviour = {
    lastStep: new WeakMap(),   // per slide: the step shown last (confetti, below)
    /** Shows click `step` of a live slide: the cue state, then its count-ups, confetti and zoom. */
    showStep(scene, step) {
      // confetti only for one click forward (not for a jump: Resync, a step message that skips several, Back)
      const oneForward = step === (this.lastStep.get(scene) ?? 0) + 1 && !this.quiet && !this.restoring;
      this.lastStep.set(scene, step);
      // the cue state (click items, dimming, marks, effects) is applyCueState's; what follows is only what a live slide does on top of it
      const { changed, newlyShown } = applyCueState(scene, step, { live: true, end: this.showingEnd || this.restoring, enter: true });
      // its count-ups: count on the click, back to their start on Back (section 5)
      // (coming back to the slide: its end, not a count)
      changed.forEach(element => countOnClick(element, newlyShown.has(element), !!(this.showingEnd || this.restoring)));
      // 🎉 on its click (not when it is reached with Back, a Resync or a jump)
      if (oneForward && !this.showingEnd) runSafely('confetti', () => celebrateOnStep(scene, newlyShown));
      zoomOnStep(scene, step);
    },
    labelWhole: false,   // round 303: true while a cue sheet reads the clicks (stepCues): the words are not cut on paper
    /** The words a screen reader says for click `step`: the click item's text, cut at 40 characters (whole while labelWhole). */
    stepLabel(step, scene) {
      const element = scene.querySelector('[data-reveal-step="' + step + '"]');
      // the text pieces: a space within one block, " — " between blocks ("Step one — What happens here", not "Step oneWhat ...")
      let text = '', block = null;
      if (element && element.closest('[data-split]') && element.getAttribute('aria-label')) text = element.getAttribute('aria-label');   // text by word or letter: as written
      else if (element) {
        const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) {
          if (walker.currentNode.parentElement.closest('[data-verdict], [data-fx-runtime]')) continue;   // (words only for a screen reader)
          const piece = walker.currentNode.textContent.replace(/\s+/g, ' ').trim(), own = walker.currentNode.parentElement.closest('p, h1, h2, h3, h4, h5, h6, li, dt, dd, td, th, figcaption, blockquote, div') || element;
          if (piece) { text += text ? (own === block || !element.contains(own) ? ' ' : ' — ') + piece : piece; block = own; }
        }
      }
      if (!text) text = chartStoryName(scene, step) || ui('cue.stepNumber', { step });
      return text.length > 40 && !this.labelWhole ? text.slice(0, 39) + '…' : text;
    },
  };

  /* ---- Click items and assistive technology: what the cue hides, nobody reads or tabs to ----
     A click item that is invisible (opacity 0) before its click, or after the click when it fades or leaves, is also
     taken out of the accessibility tree and the Tab order: `inert` plus aria-hidden="true", derived from the cue state
     (is-revealed, as a click, Back, Q&A or a resync sets it) by one observer, so every way of changing the cue is covered.
     Emphasis effects (highlight, strike, underline, shake, pulse, jump, circled, glow, tick) are visible before their
     click and stay readable. data-cue-hidden remembers what was added ("inert", or "inert aria") so it is taken off
     again exactly, and never reaches a saved file or a still copy (cleanCopy, makeStillCopy). */
  /** Click items whose layout keeps them on screen before their click (their own parts do the moving): the plan cards, the versus screen, the ranking rows, the zoom spots. They stay readable and reachable for everyone. */
  const SHOWN_BY_LAYOUT = '.fx-plans > .plan, .fx-versus, .fx-ranking > .rank-row, .fx-zoom-detail .zd-spot, .fx-marker .mk, .fx-cycle .cy-steps > li, .fx-multiples > ol > li, .fx-code-diff > .fx-hunk, .fx-code .code-line';
  /** Parts held back until their click although the item around them shows before it: the right-answer mark of a quiz card (the CSS hides it the same way), the answer under a scratch card's foil, the cube faces it has not turned to yet. */
  const CUE_HELD_BACK = '.quiz-answers [data-reveal-step]:not(.is-revealed) .quiz-correct, .fx-scratch:not(.is-open) .scratch-answer, .fx-code-diff .fx-hunk:not(.is-revealed) .add, .fx-code-diff .fx-hunk.is-revealed .del, .fx-poll-list:has(> [data-reveal-step]:not(.is-revealed)) .poll-votes, ' +
    '.fx-cube.fx-live > [data-reveal-step]:nth-child(1):not(.is-revealed) ~ .fx-cube-stage .fx-cube-face:nth-child(n+2), .fx-cube.fx-live > [data-reveal-step]:nth-child(2):not(.is-revealed) ~ .fx-cube-stage .fx-cube-face:nth-child(n+3), .fx-cube.fx-live > [data-reveal-step]:nth-child(3):not(.is-revealed) ~ .fx-cube-stage .fx-cube-face:nth-child(n+4), .fx-particles.fx-live:not(.is-second) .fx-particles-second, .fx-particles.fx-live.is-second .fx-particles-line:not(.fx-particles-second)';
  const cueAccess = {
    observer: null,
    /** Whether the cue state keeps an element off the slide now (it, or a click item it sits in, is hidden, or it is held back until its click): the one answer the reading view, the screen reader, the quiz choices, the agenda and the celebration ask. */
    hidden(element) { return !!element.closest(CUE_HELD_BACK) || clickItemsAround(element).some(item => this.hides(item)); },
    /** Whether the cue state of this click item hides it from the eye right now. */
    hides(element) {
      if (!element.hasAttribute('data-reveal-step')) return false;
      if (!element.classList.contains('is-revealed')) return !element.matches(SHOWN_BEFORE_CLICK) && !element.matches(SHOWN_BY_LAYOUT);   // not clicked yet: hidden, unless it is there before its click
      return element.matches('[data-reveal-effect="leave"], [data-reveal-effect="fade-out"]');   // clicked: these two go away
    },
    /** data-cue-early on a click item whose effect shows it before its click (SHOWN_BEFORE_CLICK): the one mark the style sheet reads instead of listing those effects. */
    markEarly(element) { element.toggleAttribute('data-cue-early', element.matches(SHOWN_BEFORE_CLICK)); },
    /** Sets or clears the marks on one click item to match its cue state. */
    apply(element) {
      this.markEarly(element);
      const hide = this.hides(element), mark = element.getAttribute('data-cue-hidden');
      if (hide && mark === null) {
        const aria = !element.hasAttribute('aria-hidden');
        element.inert = true;
        if (aria) element.setAttribute('aria-hidden', 'true');
        element.setAttribute('data-cue-hidden', aria ? 'inert aria' : 'inert');
      } else if (!hide && mark !== null) {
        element.inert = false;
        if (mark.includes('aria')) element.removeAttribute('aria-hidden');
        element.removeAttribute('data-cue-hidden');
      }
    },
    /** Every click item inside `root` (a slide). */
    syncAll(root) { root.querySelectorAll('[data-reveal-step]').forEach(element => this.apply(element)); this.sayVerdicts(root); },
    /** A list of crossed-out myths and their facts: each line starts with words for a screen reader (myth, crossed out / fact), a run-time part never saved. */
    sayVerdicts(root) {
      root.querySelectorAll('ul > li[data-reveal-effect="strike"]').forEach(first => {
        const list = first.parentElement, items = Array.from(list.children);
        if (!items.every(item => item.matches('li[data-reveal-effect="strike"], li[data-reveal-effect="pop"]'))) return;   // (only a list that is all myths and facts)
        items.forEach(item => {
        if (item.querySelector(':scope > [data-verdict]')) return;
        const said = document.createElement('span');
        said.className = 'sr-only';
        said.setAttribute('data-fx-runtime', '');
        said.setAttribute('data-verdict', '');
        said.textContent = '(' + slideText(item.getAttribute('data-reveal-effect') === 'strike' ? 'myth' : 'fact') + ') ';
        markSlideText(said);
        item.insertBefore(said, item.firstChild);
        });
      });
    },
    /** Takes the marks off a copy of a slide (a saved file, a still copy): its own state is set by whoever shows it. */
    strip(copy) {
      copy.querySelectorAll('[data-cue-early]').forEach(element => element.removeAttribute('data-cue-early'));
      copy.querySelectorAll('[data-cue-hidden]').forEach(element => {
        element.removeAttribute('inert');
        if (element.getAttribute('data-cue-hidden').includes('aria')) element.removeAttribute('aria-hidden');
        element.removeAttribute('data-cue-hidden');
      });
    },
    /** Marks every slide now, then follows the cue: a class change on a click item, a slide added to the stage. */
    start() {
      this.syncAll(stage);
      this.observer = new MutationObserver(records => records.forEach(record => {
        if (record.type === 'attributes') { if (record.target.hasAttribute && record.target.hasAttribute('data-reveal-step')) this.apply(record.target); }
        else record.addedNodes.forEach(node => { if (node.nodeType === Node.ELEMENT_NODE) { this.apply(node); this.syncAll(node); } });   // (a slide, or a click item, added while it runs)
      }));
      this.observer.observe(stage, { attributes: true, attributeFilter: ['class', 'data-reveal-effect'], subtree: true, childList: true });
    },
  };

  /** Counts the numbers of a click item on its click (shownNow; straight to their end with atEnd) or puts them back at their start (Back); an item on screen before its click is left alone. */
  function countOnClick(element, shownNow, atEnd) {
    if (element.matches(SHOWN_BEFORE_CLICK) || !(element.matches('.count-up') || element.querySelector('.count-up'))) return;
    runSafely('count-up', () => (shownNow ? animateCountUps(element, atEnd, true) : animateCountUps(element, false)));
  }

  /* ---- 🎉 Confetti ----
     data-confetti on a click item: a burst of little pieces in the theme's colours from its middle, falling and fading in
     about 1.6 s. They live in a layer on the stage beside the slide (never in the slide itself, so the editor never saves
     them); none with reduced motion. */
  /** What flies (data-confetti="stars" | "hearts" | "emoji"; empty: paper confetti in the theme's colours). */
  const CONFETTI_GLYPHS = { stars: ['★', '✦', '✧', '★'], hearts: ['❤', '♥', '❤'], emoji: ['🎉', '🎈', '✨', '🥳', '⭐', '🎊'] };
  /** 🎉 on a click (presenting, and ▶ Play in the editor): every celebrating element this click brings on screen: a click
      item that appears now, or an element inside one (a click item inside another one comes on when the last of them does). */
  function celebrateOnStep(scene, newlyShown) {
    if (!newlyShown.size) return;
    scene.querySelectorAll('[data-confetti]').forEach(element => {
      const opener = clickItemsAround(element).find(item => newlyShown.has(item));
      if (opener && narratedLesson.allowsCelebration(element)) burstConfetti(element, opener);   // (a narrated quiz: only for the right answer)
    });
  }
  /** The click items an element appears with: itself (if it is one), then each one around it, nearest first. */
  function clickItemsAround(element) {
    const items = [];
    for (let item = element.closest('[data-reveal-step]'); item; item = item.parentElement && item.parentElement.closest('[data-reveal-step]')) items.push(item);
    return items;
  }
  /** 🎉 for an element on its click, once it has settled in its place. */
  function burstConfetti(element, opener = element) {
    // measured once it is in its place: after its click effect has moved it in, or after Zoom in on this click has glided there
    // (opener: the click item that brings it on, itself or one it sits in)
    const wait = opener.hasAttribute('data-zoom-in') || (opener.closest('[data-step-zoomed]') && opener.getAttribute('data-zoom-in') !== 'off') ? CONFIG.stepZoomMs : CONFIG.confetti.settleMs;
    const planned = slideDecoration.track(wait + CONFIG.confetti.durationMs * CONFIG.confetti.lingerFactor);   // (a check waits for the burst and its fall)
    setTimeout(() => { slideDecoration.release(planned); runSafely('confetti', () => { if (!cueAccess.hidden(element)) burstConfettiNow(element); }); }, wait);
  }
  /** 🎉 for elements that come in with the slide (data-confetti, no click of their own): once each has risen in, at the
      slide's pace (its place in the order, the time between items, the wait before the first). Not when the slide is
      reached with Back (its end is shown at once), nor in the editor. */
  function celebrateWithSlide(scene, showEndState) {
    if (showEndState || motion.reduced) return;
    scene.querySelectorAll('.reveal[data-confetti]:not([data-reveal-step]):not([data-reveal-step] *)').forEach(element => {   // (only what rises in)
      const stagger = cssTimeMs(element, '--reveal-stagger'), enter = cssTimeMs(element, '--scene-enter-delay');
      const wait = revealOrderOf(element) * (Number.isFinite(stagger) ? stagger : CONFIG.countUp.staggerMs) + (Number.isFinite(enter) ? enter : CONFIG.countUp.enterDelayMs) + CONFIG.confetti.withSlideMs;
      const planned = slideDecoration.track(wait + CONFIG.confetti.durationMs * CONFIG.confetti.lingerFactor);
      slideTimeout(() => { slideDecoration.release(planned); if (scene.classList.contains('is-active') && scene.classList.contains('is-visible') && narratedLesson.allowsCelebration(element)) burstConfettiNow(element); }, wait);   // (cleared when the slide changes: no burst from an earlier visit)
    });
  }
  /** The burst itself: a layer of pieces flying out from the element's middle (none once the slide has gone). */
  function burstConfettiNow(element) {
    const scene = element.closest('.scene'), stageBox = scene && scene.parentElement;
    if (motion.reduced || !stageBox || !stageBox.offsetWidth || scene.classList.contains('is-leaving') || (scene.parentElement === stage && !scene.classList.contains('is-active'))) return;   // (not once the slide has gone)
    if (!element.getClientRects().length) return;   // (hidden: it has no place to burst from)
    const outer = stageBox.getBoundingClientRect(), box = element.getBoundingClientRect(), scale = outer.width / stageBox.offsetWidth || 1;
    const x = (box.left + box.width / 2 - outer.left) / scale, y = (box.top + box.height / 2 - outer.top) / scale;
    const glyphs = CONFETTI_GLYPHS[element.getAttribute('data-confetti')] || null;   // stars, hearts, an emoji party; none: paper confetti
    const layer = document.createElement('div');
    layer.className = 'confetti-layer' + (glyphs ? ' is-glyphs' : '');
    layer.setAttribute('aria-hidden', 'true');
    stageBox.appendChild(layer);
    slideDecoration.track(CONFIG.confetti.durationMs * CONFIG.confetti.lingerFactor, layer);   // (until the layer is gone)
    const colours = ['--color-accent', '--color-teal', '--color-rose', '--color-violet', '--color-text'];
    for (let index = 0; index < CONFIG.confetti.pieces; index++) {
      const piece = document.createElement('span');
      const angle = Math.random() * Math.PI * 2, reach = 140 + Math.random() * 260, turn = (Math.random() - .5) * 1080;
      const dx = Math.cos(angle) * reach, dy = Math.sin(angle) * reach * .7 - 120;   // (more up than down: then they fall)
      piece.style.cssText = 'left:' + x + 'px; top:' + y + 'px; ' + (glyphs ? 'color: var(' + colours[index % colours.length] + '); font-size: ' + Math.round(18 + Math.random() * 20) + 'px;'
        : 'background: var(' + colours[index % colours.length] + ');' + (index % 3 ? '' : ' border-radius: 50%;'));
      if (glyphs) piece.textContent = glyphs[index % glyphs.length];
      layer.appendChild(piece);
      piece.animate([
        { transform: 'translate(-50%, -50%) rotate(0deg)', opacity: 1 },
        { transform: 'translate(calc(-50% + ' + dx + 'px), calc(-50% + ' + dy + 'px)) rotate(' + turn / 2 + 'deg)', opacity: 1, offset: .45 },
        { transform: 'translate(calc(-50% + ' + dx * 1.2 + 'px), calc(-50% + ' + (dy + 260) + 'px)) rotate(' + turn + 'deg)', opacity: 0 },
      ], { duration: CONFIG.confetti.durationMs * (.75 + Math.random() * .5), easing: 'cubic-bezier(.2, .7, .4, 1)', fill: 'forwards' });
    }
    setTimeout(() => layer.remove(), CONFIG.confetti.durationMs * CONFIG.confetti.lingerFactor);
  }

  /** What Dim the rest never dims: the slide's heading and eyebrow (the question stays readable; only the options fade). */
  const FOCUS_KEEPS = 'h1, h2, h3, .eyebrow';
  /** ...and, when it is not beside the focused item but around it, a picture (an image, a placeholder, a video). */
  const FOCUS_KEEPS_AROUND = 'img, video, .image-frame, .image-placeholder, .video-frame';
  /** Dim the rest on this click (data-focus on a click item): while its click is the newest one, everything else on the
      slide dims (.is-dimmed on the other branches from the item up to the slide; the CSS dims them only while the slide
      has .has-focus, so they brighten again smoothly on the next click; the marks go once that is done). Click items not
      shown yet are never marked: their own click effect (a blur, a rise) stays as it is. */
  function focusOnStep(scene, step, changed = new Set()) {
    clearTimeout(scene.focusTimer);
    // not dimmed: click items not shown yet, and those that change now (`changed`: shown or hidden by this step): their own transition plays
    const hidden = element => cueAccess.hides(element) || (changed.has(element) && !element.matches('[data-focus]'));
    scene.querySelectorAll('.is-dimmed').forEach(element => { if (hidden(element)) element.classList.remove('is-dimmed'); });
    const focused = step > 0 ? Array.from(scene.querySelectorAll('[data-focus][data-reveal-step]')).filter(element => revealStepOf(element) === step) : [];
    if (!focused.length) {
      if (!scene.classList.contains('has-focus')) return;
      scene.classList.remove('has-focus');
      if (motion.reduced) clearFocus(scene);   // (no brightening to wait for: the marks go with the click, as they come with it)
      else scene.focusTimer = setTimeout(() => clearFocus(scene), CONFIG.focusFadeMs);   // brightens first (CSS), then the marks go
      return;
    }
    const keep = new Set();
    scene.querySelectorAll('.is-focus-now').forEach(element => { if (!focused.includes(element)) element.classList.remove('is-focus-now'); });
    focused.forEach(element => element.classList.add('is-focus-now'));   // (the marker of the item in the spotlight)
    focused.forEach(element => { for (let node = element; node && node !== scene; node = node.parentElement) keep.add(node); });
    scene.querySelectorAll('.is-dimmed').forEach(element => element.classList.remove('is-dimmed'));
    // the other options (beside a focused item) dim; further out, a picture stays too (the screenshot a walk-through points into)
    keep.forEach(node => Array.from(node.parentElement.children).forEach(other => {
      const kept = '.slide-footer, .speaker-notes, .logo, style, script, template, ' + FOCUS_KEEPS + (focused.includes(node) ? '' : ', ' + FOCUS_KEEPS_AROUND);
      if (!keep.has(other) && !hidden(other) && !other.matches(kept)) other.classList.add('is-dimmed');
    }));
    scene.classList.add('has-focus');
  }
  /** Where an item stands on its slide as laid out (not as a transform shows it now): { x, y, width, height } in slide px. */
  function zoomBox(item, scene) {
    let x = 0, y = 0, node = item;
    while (node && node !== scene) { x += node.offsetLeft; y += node.offsetTop; node = node.offsetParent; }
    if (node !== scene) {   // (a box in between that is not positioned: measured on screen instead)
      const sceneBox = scene.getBoundingClientRect(), box = item.getBoundingClientRect(), k = sceneBox.width / scene.offsetWidth || 1;
      x = (box.left - sceneBox.left) / k; y = (box.top - sceneBox.top) / k;
    }
    return { x, y, width: item.offsetWidth, height: item.offsetHeight };
  }
  /** The zoom that brings `boxes` (slide px) to the middle of a width x height slide: { level, x, y } (x, y: the shift), or null when there is nothing to
      gain. Without `fixed` the level is worked out: the boxes fill at most 85 % of the slide, at most autoZoomMax, and under autoZoomMin is no zoom. */
  function zoomPlan(boxes, width, height, fixed) {
    if (!boxes.length) return null;
    const left = Math.min(...boxes.map(box => box.x)), top = Math.min(...boxes.map(box => box.y));
    const wide = Math.max(...boxes.map(box => box.x + box.width)) - left, tall = Math.max(...boxes.map(box => box.y + box.height)) - top;
    const level = fixed || Math.floor(Math.min(CONFIG.autoZoomMax, .85 * width / wide, .85 * height / tall) * 100) / 100;
    if (!fixed && !(level >= CONFIG.autoZoomMin)) return null;
    // magnified around the middle M, moved by T: a point P lands on M + T + level × (P − M); the middle C on M when
    // T = −level × (C − M), kept within ±(level − 1) × M so the slide still fills the stage
    const shift = (centre, size) => Math.round(clamp(-level * (centre - size / 2), -(level - 1) * size / 2, (level - 1) * size / 2));
    return { level, x: shift(left + wide / 2, width), y: shift(top + tall / 2, height) };
  }
  /** Zoom on each click (data-auto-zoom="on" on the deck): what this click brings, when the slide allows it. An item of a list takes the whole list. */
  function autoZoomItems(scene, step, host) {
    const deckElement = scene.ownerDocument.getElementById('deck');
    const talk = host.dataset?.talkZoom ?? deckElement?.getAttribute('data-auto-zoom');   // (▶ Play: the editor's unsaved setting)
    if (talk !== 'on' || scene.getAttribute('data-auto-zoom') === 'off' || motion.reduced) return [];
    if (scene.querySelector('.fx-webcam, .fx-zoom-detail, .fx-line-draw, .fx-parallax, .fx-cube') || scene.matches('.fx-zoom-detail, .fx-line-draw, .fx-parallax, .fx-cube')) return [];
    if (pointerTools.zoom || host.classList.contains('is-inking') || host.querySelector('.ink-layer path') || scene.querySelector('.ink-kept path')) return [];   // (the Z zoom, or lines that would no longer be on what they mark)
    return Array.from(scene.querySelectorAll('[data-reveal-step]'))
      .filter(element => revealStepOf(element) === step && element.getAttribute('data-zoom-in') !== 'off')
      .map(element => (element.tagName === 'LI' ? element.parentElement : element))
      .filter(element => element.getClientRects().length > 0);
  }
  /** Zoom in on this click (data-zoom-in="1.6" on a click item; or Zoom on each click): while its click is the newest, the slide on the stage is
      magnified around its middle and moved so that the item comes to the middle (as far as the slide's edges allow); the
      next click or Back zooms out (data-step-zoomed stays until that is done, so the zoom-out glides too). */
  function zoomOnStep(scene, step, host = stage) {   // host: the stage, or the editor's canvas while ▶ Play runs (section 19)
    if (!host.contains(scene)) return;
    clearTimeout(host.stepZoomTimer);
    const own = step > 0 ? Array.from(scene.querySelectorAll('[data-zoom-in][data-reveal-step]')).find(element => revealStepOf(element) === step && element.getAttribute('data-zoom-in') !== 'off') : null;
    const item = own && own.getClientRects().length ? own : null;
    scene.classList.toggle('is-step-zoomed', !!item);   // (set by hand only: the eyebrow and heading the camera would cut at the top fade out meanwhile, css)
    const level = item ? clamp(parseFloat(item.getAttribute('data-zoom-in')) || CONFIG.stepZoomLevel, CONFIG.stepZoomMin, CONFIG.stepZoomMax) : 0;
    const items = item ? [item] : step > 0 ? autoZoomItems(scene, step, host) : [];
    const plan = zoomPlan(items.map(element => zoomBox(element, scene)), scene.offsetWidth, scene.offsetHeight, level);
    if (!plan) {
      if (host.hasAttribute('data-step-zoomed')) {
        host.style.setProperty('--step-zoom', 1);
        host.style.setProperty('--step-zoom-shift', '0px 0px');
        host.stepZoomTimer = setTimeout(() => host.removeAttribute('data-step-zoomed'), CONFIG.stepZoomMs + 100);
      }
      return;
    }
    host.setAttribute('data-step-zoomed', '');
    host.style.setProperty('--step-zoom-shift', plan.x + 'px ' + plan.y + 'px');
    host.style.setProperty('--step-zoom', plan.level);
  }
  /** No dimming at all (leaving the slide; still copies). */
  function clearFocus(scene) {
    clearTimeout(scene.focusTimer);
    scene.classList.remove('has-focus');
    scene.querySelectorAll('.is-dimmed').forEach(element => element.classList.remove('is-dimmed'));
    scene.querySelectorAll('.is-focus-now').forEach(element => element.classList.remove('is-focus-now'));
  }

  /* ---- One cue state ----
     Every way of showing a slide at click `step` sets what depends on the click here: the live slide (revealStepsBehaviour.showStep),
     the + New slide preview, ▶ Play on the canvas, still copies (makeStillCopy: thumbnails, print, previews), the picture export and the
     reading view. It sets the click items (is-revealed), the numbers, Dim the rest, the inert / aria-hidden marks (cueAccess) and the
     effects; what only a live slide does (counting, confetti, zoom, video) stays with the caller. cue_parity.mjs checks that they agree.
     Options: live (default true; false: a still copy, settled at once, items not yet shown get is-previewing so the page's own rules hide
     them, nothing dimmed at its end; no step: its end), end (live: came with Back), access (the marks; default live only), effects
     (false: left alone, as on the editor's canvas), enter (live: the effects' enter first). Returns { changed, newlyShown } (click items).
     What is on show at that step is then ONE question, cueAccess.hidden(element): the reading view, the screen reader, the quiz choices, the agenda
     and the celebration ask it instead of looking at classes, styles or special selectors of their own. */
  const CUE_PARTS = '.gate-badge, .missed .missed-word, .chosen-stamp';   // (what a layout's own CSS shows on a click: a still copy before that click leaves them to the page's rules)
  /** Sets everything that depends on the click step of a slide (see the comment above); returns { changed, newlyShown }. */
  function applyCueState(scene, step, options = {}) {
    const live = options.live !== false, total = stepsOf(scene), changed = new Set(), newlyShown = new Set();
    const at = step === undefined ? total : step;   // (a still copy without a step: its end)
    if (!live && options.effects !== false) rebuildEffects(scene);
    if (!live) cueAccess.strip(scene);   // (a copy of a live slide: its marks come off, it is hidden from assistive technology as a whole)
    scene.querySelectorAll('[data-reveal-step]').forEach(element => {
      cueAccess.markEarly(element);
      const was = element.classList.contains('is-revealed'), now = revealStepOf(element) <= at;
      element.classList.toggle('is-revealed', now);
      if (!live) element.classList.toggle('is-previewing', !now);
      if (was !== now) changed.add(element);
      if (now && !was) newlyShown.add(element);
    });
    chartSeriesStep(scene, at, live ? undefined : true);   // (a chart that shows one series per click)
    if (!live) {
      if (at < total) {
        scene.querySelectorAll(CUE_PARTS).forEach(element => element.classList.add('is-previewing'));
        scene.querySelectorAll('[data-split]:not(:has(.split-part))').forEach(element => runSafely('text by word', () => splitText(element)));   // (a copy of the file's markup: its parts, so a click item not shown yet can hide them)
      }
      settleCountUps(scene);
      clearFocus(scene);
    }
    if (live || at < total) runSafely('focus', () => focusOnStep(scene, at, changed));
    if (options.access === undefined ? live : options.access) cueAccess.syncAll(scene);
    if (options.effects !== false) {
      if (!live) stillEffects(scene, step);
      else {
        if (options.enter) slideComponents.enterEffects(scene, !!options.end);
        runEffects(scene, 'step', at, scene, effectInfo(!!options.end));
      }
    }
    return { changed, newlyShown };
  }
  /** The numbers that count on their click, as they read once it is done: the end number, or the start number in a click item not shown yet. */
  function settleCountUps(scene) {
    scene.querySelectorAll('.count-up').forEach(element => {
      const { from, target } = countUpRange(element);
      if (!Number.isFinite(target)) return;
      if (!element.closest('.editor-canvas')) adoptCountUpUnit(element);   // (a unit typed beside it: placed as the language does)
      const waiting = target !== from && cueAccess.hidden(element);
      stopCountUp(element);
      if (!waiting) holdCountUpRoom(element, '');   // (a count stopped half-way gives its room back)
      element.textContent = countUpText(element, waiting ? from : target);
    });
  }

