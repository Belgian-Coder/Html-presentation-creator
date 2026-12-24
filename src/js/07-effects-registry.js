//@ Section 7: the effects registry (`effects`), still effects, adjustable values.
//@ uses: runSafely, revealStepOf, stepsOf, sendToPeer, scenes, currentScene, chartStories, cueAccess, countUpText, ui, clamp, phoneView (from 03-helpers, 05-sync, 02-state, 07-components-charts-3, 06-behaviours, 05c-count-ups, 04-texts, 16c-phone-view)
//@ where: shared
  /* ---- The list the navigation uses ---- */
  /* ---- Effects (.fx-*): components with a small script of their own ------------------------------
     Each effect is one object in the list `effects`, found by its CSS selector. Every method is optional:
       build(element)                    at start-up and after a text change: read the texts, add the run-time parts
                                         (each marked data-fx-runtime: never saved, removed before the next build)
       enter(element, scene, info)       the slide comes on screen; info = { showEndState, reduced }
       step(element, step, scene, info)  a click of the slide (also right after enter: step 0, or its last after Back)
       leave(element, scene)             the slide goes: stop timers, back to the start
       still(element)                    a still copy (preview, Slides drawer, print, editor thumbnails): the end state
       first(element)                    optional: the same copy at its start, before the first click (Save slides as pictures › At the start); only for an element that waits for a click (effectFirstClick).
                                         Without it, an effect that has step shows what the live slide shows after enter and click 0.
                                         A still copy at a click in between (applyCueState) runs enter and step as Back does, no leave.
                                         still, first and step must show what the live effect shows once settled (cue_parity.mjs)
       message(element, data)            data the same element sent with effectSend(element, data) in the other window
                                         (a drag, a scratch: what only one window saw)
       canvasDrawing: true               the editor's canvas shows the drawing its build makes (as in the thumbnails), never
                                         saved, so the place on the slide can be judged (gauge, donut, heatmap, wheel, waffle)
       canvasFlags: ['fx-name']          with canvasDrawing: classes its build puts on the effect element itself (a layout count such
                                         as "nine periods or more", for CSS that would else need :has()); the canvas copies them
                                         from the still copy and cleanCopy removes them
       settled(element)                  false while it still plays (render_check waits; see deckSettled)
       adjust: { read(element), write(element, value), min, max, step, label }   (label: the ui key of the number's name)
                                         a number the presenter can change on the slide while presenting (− and + or
                                         typing): not saved; the other window follows
       settings, hint                    fields for the editor's Element tab (Effect section): see EFFECT SETTINGS
                                         after EFFECTS END
       target(element), cue              what it shows in a few words ("1,284") and the ui key of what its click does
                                         ("rolls the number to {target}"), for an effect that waits for a click: an
                                         empty click item inside it starts it (see effectWaitingFor)
       triggers(element)                 optional: its starting click items when they are not inside it (the poll's poll-go beside its rows)
       spoken(element, step)             optional: a short line the screen reader says when a click starts it (the poll's result,
                                         the scratch card's answer): its click item has no words of its own
     The live element gets class fx-live: its CSS plays only under .fx-live. A still copy is built again from scratch,
     then loses fx-live and the − + bar. The editor's canvas never runs effects: it shows the HTML as written (with the
     still drawing of a canvasDrawing effect).
     enter comes before the first step; info.showEndState is true when the slide came with Back.
     Rules: the HTML as written (no script) already shows the end state, so the editor and thumbnails look right; the
     script never changes or removes the texts the author wrote (the editor and the Texts drawer still find them). */
  const effects = [];

  /** Sets CSS custom properties (a fit size, a shift) on an effect element through a run-time <style> inside it, never saved: the authored element keeps its own style attribute. */
  function fxRuntimeVars(el, vars) {
    const kept = el._fxVars = Object.assign(el._fxVars || {}, vars);
    let style = el.querySelector(':scope > style[data-fx-vars]');
    if (!style) {
      style = document.createElement('style');
      style.setAttribute('data-fx-runtime', '');
      style.setAttribute('data-fx-vars', '');
      el.appendChild(style);
    }
    style.textContent = fxScopedCss(el, ':scope { ' + Object.entries(kept).map(([name, value]) => name + ': ' + value + ';').join(' ') + ' }');
  }
  /** The text of a run-time <style> inside `el` whose rules reach only `el`: @scope where the browser has it (Chrome 118, Safari 17.4), else an attribute of
      the element's own in front of every selector (:scope is the element). */
  function fxScopedCss(el, rules) {
    if (typeof CSSScopeRule === 'function') return '@scope { ' + rules + ' }';
    const id = el._fxScope || (el._fxScope = 'fx' + (fxScopedCss.count = (fxScopedCss.count || 0) + 1)), own = '[data-fx-scope="' + id + '"]';
    el.setAttribute('data-fx-scope', id);
    return rules.replace(/([^{}]+)\{/g, (whole, selectors) => selectors.split(',').map(one => one.trim()).map(one => one.startsWith(':scope') ? own + one.slice(6) : own + ' ' + one).join(', ') + ' {');
  }
  /** The length in letters of the longest word in these elements' texts (at least 1): CSS sizes text by it so a long word fits instead of breaking. */
  function longestWordLength(elements) {
    return Math.max(1, ...Array.from(elements, element => Math.max(0, ...element.textContent.trim().split(/\s+/).map(word => word.length))));
  }
  /** Every [effect, element] pair inside `container`. */
  function effectsIn(container) {
    const found = [];
    effects.forEach(effect => container.querySelectorAll(effect.selector).forEach(element => found.push([effect, element])));
    return found;
  }
  /** Builds one live effect element: its old run-time parts go, it gets fx-live (and its − + bar), then its build runs. */
  function buildEffect(effect, element) {
    element.querySelectorAll('[data-fx-runtime]').forEach(part => part.remove());
    element.classList.add('fx-live');   // the CSS plays the effect only on .fx-live: without it, the end state
    if (effect.adjust) runSafely('effect ' + effect.name + ' (adjust)', () => adjustableValues.attach(effect, element));
    if (typeof effect.build === 'function') runSafely('effect ' + effect.name + ' (build)', () => effect.build(element));
  }
  /** Calls `method` of every effect inside `container` with (element, ...args); an error is reported, the rest runs. */
  function runEffects(container, method, ...args) {
    if (method === 'build') listColumns(container);   // (the live slides only; still copies: rebuildEffects)
    effectsIn(container).forEach(([effect, element]) => {
      if (method === 'build') buildEffect(effect, element);
      else if (typeof effect[method] === 'function') runSafely('effect ' + effect.name + ' (' + method + ')', () => effect[method](element, ...args));
    });
  }
  /** Long lists in columns: a .big-list of many short lines gets class list-cols-2 or list-cols-3 (css/components-2), set here because
      CSS would need :has() on the list (AGENTS.md, Speed). Live slides, still copies and the editor's canvas all call it; cleanCopy
      takes the classes off, so the file never keeps them. Only a list across the whole slide (in .content), without columns of its own. */
  function listColumns(container) {
    container.querySelectorAll('.big-list').forEach(list => {
      const lines = list.querySelectorAll(':scope > li'), parent = list.parentElement;
      const free = !!parent && parent.matches('.content') && !/column-count/.test(list.getAttribute('style') || '');
      const letters = lines.length ? Array.from(lines, line => line.textContent.trim().length).reduce((sum, length) => sum + length, 0) / lines.length : 0;   // (the length of a line, on average)
      const columns = !free ? 1 : lines.length >= LIST_COLUMNS.three && letters <= LIST_COLUMNS.threeLetters ? 3 : lines.length >= LIST_COLUMNS.two && letters <= LIST_COLUMNS.twoLetters ? 2 : 1;
      list.classList.toggle('list-cols-2', columns === 2);
      list.classList.toggle('list-cols-3', columns === 3);
    });
  }
  /** From how many lines a long list takes two or three columns, and the longest line (on average, in letters) each still suits. */
  const LIST_COLUMNS = { two: 7, twoLetters: 70, three: 11, threeLetters: 32 };
  /* ---- Effects that wait for a click: an empty click item inside the effect (a data-reveal-step with no text, e.g. the
     odometer's fx-odometer-start, the wheel's wheel-spin) is the click that starts it. The presenter view's next-click hint
     says so ("waits for your click"), and the editor's hint label names the click; the audience sees nothing of it. ---- */
  /** The empty click items of an effect element (its triggers). */
  function effectTriggers(element) {
    return Array.from(element.querySelectorAll('[data-reveal-step]')).filter(item => !item.children.length && !item.textContent.trim());
  }
  /** The click items that start an effect element: its own triggers(), else the empty ones inside it. */
  function effectStarters(effect, element) { return effect.triggers ? effect.triggers(element) : effectTriggers(element); }
  /** The effect that click `step` of the slide starts, as [effect, element], or null. */
  function effectWaitingFor(scene, step) {
    return effectsIn(scene).find(([effect, element]) => effect.step && effectStarters(effect, element).some(item => revealStepOf(item) === step)) || null;
  }
  /** The first click an effect element waits for, or 0 when it plays by itself. */
  function effectFirstClick(effect, element) {
    const steps = effect.step ? effectStarters(effect, element).map(revealStepOf).filter(step => step > 0) : [];
    return steps.length ? Math.min(...steps) : 0;
  }
  /** The screen reader's lines of the effects that the clicks after `from` up to `to` start (their spoken()), or ''. */
  function effectSpokenWords(scene, from, to) {
    return effectsIn(scene).filter(([effect, element]) => effectStarters(effect, element).some(item => revealStepOf(item) > from && revealStepOf(item) <= to))
      .map(([effect, element]) => effect.spoken ? runSafely('effect ' + effect.name + ' (spoken)', () => effect.spoken(element, to), '') : effectTarget(effect, element)).filter(Boolean).join(' ');
  }
  /** The words of an element's parts as sentences ("Notes. And a timer: press P."), for an effect's spoken(). */
  function spokenSentences(element) {
    return Array.from(element.children).map(part => part.textContent.replace(/\s+/g, ' ').trim()).filter(Boolean).map(text => /[.!?…:]$/.test(text) ? text : text + '.').join(' ');
  }
  /** An effect's name as people read it ("Split flap"). */
  function effectTitle(effect) { return effect.name.replace(/-/g, ' ').replace(/^./, letter => letter.toUpperCase()); }
  /** What an effect shows, in a few words (its target(), e.g. the odometer's "1,284"), or ''. */
  function effectTarget(effect, element) {
    const text = effect.target ? runSafely('effect ' + effect.name + ' (target)', () => effect.target(element), '') : '';
    const clean = String(text || '').replace(/\s+/g, ' ').trim();
    return clean.length > 24 ? clean.slice(0, 23) + '…' : clean;
  }

  /** A still copy: each effect built again from scratch, before the click items it makes get their state (a copy of a live slide has the run-time parts of its live build). */
  function rebuildEffects(copy) {
    listColumns(copy);
    effectsIn(copy).forEach(([effect, element]) => {
      element.querySelectorAll('[data-fx-runtime]').forEach(part => part.remove());
      element.classList.remove('fx-live');
      if (effect.build) runSafely('effect ' + effect.name + ' (build)', () => effect.build(element));
      element.removeAttribute('data-fx-adjustable');
      element.querySelectorAll('.fx-adjust').forEach(bar => bar.remove());
    });
  }
  /** A still copy's effects (built by rebuildEffects), in their state at click `step`
      (applyCueState calls this). No step: the end state (effect.still). Step 0 or less: the start (effect.first for an effect that waits for a click; one that
      plays by itself shows its settled start as Back does; else the live start: enter and click 0, without motion, then leave()). A click in between, or the last click asked for by number (the presenter's Next picture):
      the state Back shows at that click (enter, step), as the live slide shows it; an effect with only a still() keeps its end state there. */
  function stillEffects(copy, step) {
    const total = stepsOf(copy), start = step !== undefined && step <= 0, atEnd = step === undefined || step >= total;
    const lastClick = step !== undefined && total > 0 && step >= total;   // (the live slide after its last click: still the turning cube, not its laid-out end)
    effectsIn(copy).forEach(([effect, element]) => {
      const asLive = !atEnd || (lastClick && (!!effect.step || !effect.still));
      if (asLive) element.classList.add('fx-live');   // (a click still to come: the CSS that keeps its items back plays only under it)
      const waits = start && effect.step && effectFirstClick(effect, element) > 0;   // (round 242: an effect that plays by itself shows at click 0 what the audience sees once it has settled, never its empty start)
      if (start && effect.first && (waits || !effect.step)) runSafely('effect ' + effect.name + ' (first)', () => effect.first(element));
      else if ((start || asLive) && effect.step) {
        element.classList.add('fx-live');
        const mid = !start || !!effect.first;   // (a click in between, or the settled start of an effect that plays by itself: arrives at once, as with Back, and stays; else the start is played without motion, then left)
        runSafely('effect ' + effect.name + ' (step)', () => { if (effect.enter) effect.enter(element, copy, effectInfo(mid)); effect.step(element, Math.max(0, step), copy, { showEndState: mid, reduced: mid }); });
        if (effect.leave && !mid) runSafely('effect ' + effect.name + ' (start, leave)', () => effect.leave(element, copy));
      }
      else if (effect.still) runSafely('effect ' + effect.name + ' (still)', () => effect.still(element));
    });
  }
  /** Runs `work` with a still copy laid out out of sight when an effect in it measures itself (`measures`): a detached copy has no sizes and no colours. */
  function whileLaidOut(copy, work) {
    if (copy.isConnected !== false || !effectsIn(copy).some(([effect]) => effect.measures)) { work(); return; }
    const host = offscreenBox(), box = stillDeckBox(copy.dataset.name), room = document.createElement('div');
    room.className = 'stage still-slide';
    room.appendChild(copy);
    box.appendChild(room);
    host.appendChild(box);
    try { work(); } finally { copy.remove(); host.remove(); }
  }
  /** Sends `data` to the same effect element in the other window (its effect's message() gets it). */
  function effectSend(element, data) {
    const scene = element.closest('section.scene');
    if (!scene) return;
    const index = effectsIn(scene).findIndex(([, other]) => other === element);
    sendToPeer('fx-message', { slideName: scene.dataset.name, index, data });
  }
  /** A message for an effect from the other window. */
  function receiveEffectMessage(payload) {
    const scene = scenes.find(item => item.dataset.name === payload.slideName);
    const pair = scene && effectsIn(scene)[payload.index];
    if (pair && pair[0].message) runSafely('effect ' + pair[0].name + ' (message)', () => pair[0].message(pair[1], payload.data));
  }
  /* What an effect must not lose when a window joins later or the page reloads (the exercise timer's start, the wheel's rounds): effect.kept(element) gives it as plain
     data (null: nothing to keep), effect.keep(element, data) takes it back before the slide comes on. It travels in the snapshot and in talkResume. */
  const effectRuns = {
    /** Every effect element that has something to keep: { name, slideName, index (among that slide's elements of the effect), data }. */
    list() {
      const runs = [];
      effects.filter(effect => effect.kept).forEach(effect => scenes.forEach(scene => scene.querySelectorAll(effect.selector).forEach((element, index) => {
        const data = runSafely('effect ' + effect.name + ' (kept)', () => effect.kept(element), null);
        if (data) runs.push({ name: effect.name, slideName: scene.dataset.name, index, data });
      })));
      return runs;
    },
    /** Puts a kept list back. */
    apply(list) {
      (Array.isArray(list) ? list : []).forEach(run => {
        const effect = run && effects.find(item => item.name === run.name && item.keep), scene = run && scenes.find(item => item.dataset.name === run.slideName);
        const element = effect && scene && scene.querySelectorAll(effect.selector)[run.index];
        if (element) runSafely('effect ' + effect.name + ' (keep)', () => effect.keep(element, run.data));
      });
    },
  };
  /** The info every enter and step gets. */
  function effectInfo(showEndState) { return { showEndState: !!showEndState, reduced: motion.reduced }; }

  /* ---- Settled: has the shown slide stopped moving? (for checking tools: render_check waits for it before its picture) ----
     window.__deckSettled() is true when no finite animation or transition runs on the shown slide (endless ones do not
     count), every number has counted up, no effect still plays, no decoration beside the slide (confetti, slideDecoration)
     is planned or on screen for this visit. An effect tells
     with its settled(el) when it has one; otherwise it is still playing while its el._fx has a frame loop (raf), a spin,
     a message on its way (pending) or a run (running). */
  /** Decoration that lives beside the slide, not in it (the confetti layer on the stage), tracked per slide visit for
      deckSettled. Policy: a burst that is planned (pending) or on screen (a layer) counts as moving until it has run its
      course, but never longer than CAP_MS past its own length (a stuck one cannot hold a check up); a decoration that
      loops without end (continuous: true) never counts, like an endless animation in the slide; a new visit of the
      slide (enterScene) forgets what the earlier one planned. */
  const slideDecoration = {
    CAP_MS: 4000,
    visit: 0,
    entries: new Set(),   // { visit, until, layer }
    /** A slide comes on: what an earlier visit planned no longer counts. */
    newVisit() { this.visit++; this.entries.clear(); },
    /** Something is planned or shown for `ms` (a burst waiting for its moment, or a layer on screen); returns its entry. */
    track(ms, layer, continuous) {
      if (continuous) return null;
      const entry = { visit: this.visit, until: performance.now() + ms + this.CAP_MS, layer: layer || null };
      this.entries.add(entry);
      return entry;
    },
    /** It has started, or it was cancelled: no longer waited for. */
    release(entry) { if (entry) this.entries.delete(entry); },
    /** True while a decoration of this visit is planned or still on screen (and inside its cap). */
    busy() {
      const now = performance.now();
      let busy = false;
      this.entries.forEach(entry => {
        if (entry.visit !== this.visit || now > entry.until || (entry.layer && !entry.layer.isConnected)) this.entries.delete(entry);
        else busy = true;
      });
      return busy;
    },
  };
  /** True when this effect element has finished playing (see above). */
  function effectSettled(effect, element) {
    if (typeof effect.settled === 'function') return runSafely('effect ' + effect.name + ' (settled)', () => effect.settled(element), true) !== false;
    const fx = element._fx;
    return !fx || !(fx.raf || fx.spinning || fx.pending || fx.running);
  }
  const SLOW_DRIFT_MS = 12000;
  /** True when the current slide has stopped moving: no running animation, count-up or effect. */
  function deckSettled() {
    const scene = currentScene();
    if (!scene) return true;
    if (slideDecoration.busy()) return false;   // (decoration beside the slide: confetti)
    // (a slow drift that ends more than SLOW_DRIFT_MS after it starts, such as a picture's slow zoom or a mock page that
    // scrolls slowly, is the slide as people see it: not counted)
    const moving = document.getAnimations().some(animation => animation.playState === 'running' && animation.effect && animation.effect.target &&
      scene.contains(animation.effect.target) && Number.isFinite(animation.effect.getComputedTiming().endTime) && animation.effect.getComputedTiming().endTime <= SLOW_DRIFT_MS);
    if (moving || Array.from(scene.querySelectorAll('.chart[data-story]')).some(figure => (chartStories.get(figure) || {}).moving)) return false;   // (a story chart's morph is a script, not an animation)
    const counting = Array.from(scene.querySelectorAll('.count-up:not([data-count-style="roll"])')).some(number => {
      if (!number.getClientRects().length || cueAccess.hidden(number)) return false;   // (out of sight, or waiting for its click)
      const target = parseFloat(number.dataset.to);
      return Number.isFinite(target) && number.textContent !== countUpText(number, target);
    });
    return !counting && effectsIn(scene).every(([effect, element]) => effectSettled(effect, element));
  }
  window.__deckSettled = deckSettled;
  /** This run of the presentation: a word of its own (each time the file opens), which the audience window takes over
      from the presenter's snapshot (section 5), so a wheel lands on other names next time and on the same in both windows. */
  const runSeed = { value: Math.random().toString(36).slice(2, 10) };
  /** A random number from 0 to 1 that is the same in both windows for the same seed (a text and a count). */
  function seededRandom(seed) {
    let hash = 2166136261;
    for (const character of String(seed)) { hash ^= character.charCodeAt(0); hash = Math.imul(hash, 16777619); }
    hash += 0x6D2B79F5;
    let mixed = Math.imul(hash ^ (hash >>> 15), 1 | hash);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  }

  /* ---- Adjustable values: − and + on a number while presenting (the effect's adjust) ---------------------------
     Hover the number: a small bar shows − value +. Click the value to type one. The change is not saved in the file;
     the other window gets it as the message fx-value. */
  const adjustableValues = {
    changed: new Map(),   // 'slide|index' -> value: every number changed in this window, sent again to a new audience window
    tappable: new WeakSet(),   // elements that have their tap listener (a rebuild attaches again)
    /** Adds the bar to an element of an effect with `adjust`. */
    attach(effect, element) {
      const adjust = effect.adjust;
      element.setAttribute('data-fx-adjustable', '');
      const bar = document.createElement('span');
      bar.className = 'fx-adjust';
      bar.setAttribute('data-fx-runtime', '');
      bar.innerHTML = '<button type="button" data-fx-change="-1">−</button><input type="number" inputmode="numeric"><button type="button" data-fx-change="1">+</button>';
      const input = bar.querySelector('input');
      input.min = adjust.min; input.max = adjust.max; input.step = adjust.step || 1;
      const name = adjust.named && adjust.named(element), spoken = name ? ui('fx.adjustNamed', { label: ui(adjust.label || 'fx.adjust'), name }) : ui(adjust.label || 'fx.adjust');   // (a row of a poll: "Votes: PowerPoint", so five fields are not all just "Votes")
      input.setAttribute('aria-label', spoken);
      const votes = name && adjust.label === 'fx.adjustVotes';   // ("One less vote for Slides" on a poll row, "One less: Minutes" elsewhere: five rows never share one name)
      bar.querySelector('[data-fx-change="-1"]').setAttribute('aria-label', votes ? ui('fx.adjustLessVote', { name }) : ui('fx.adjustLessOf', { what: spoken }));
      bar.querySelector('[data-fx-change="1"]').setAttribute('aria-label', votes ? ui('fx.adjustMoreVote', { name }) : ui('fx.adjustMoreOf', { what: spoken }));
      input.value = adjust.read(element);
      const apply = value => {
        const clean = String(value).trim() === '' ? NaN : clamp(Number(value), adjust.min, adjust.max);   // (an emptied field is not 0)
        if (!Number.isFinite(clean)) { input.value = adjust.read(element); return; }
        this.set(effect, element, clean, true);
      };
      bar.addEventListener('click', event => {
        event.stopPropagation();
        const button = event.target.closest('[data-fx-change]');
        if (button) apply(Number(adjust.read(element)) + Number(button.dataset.fxChange) * (adjust.step || 1));
      });
      ['pointerdown', 'dblclick'].forEach(type => bar.addEventListener(type, event => event.stopPropagation()));
      input.addEventListener('keydown', event => {   // typing here never changes slides
        event.stopPropagation();
        if (event.key === 'Enter' || event.key === 'Escape') { if (event.key === 'Enter') apply(input.value); else input.value = adjust.read(element); input.blur(); if (event.key === 'Escape') toDeck(); }
      });
      input.addEventListener('change', () => apply(input.value));
      const toDeck = () => { if (!deck.hasAttribute('tabindex')) deck.tabIndex = -1; deck.focus({ preventScroll: true }); };   // (the bar hands the keys back to the slides: the next arrow goes on)
      bar.title = ui('fx.adjustHint');
      const stops = Array.from(bar.querySelectorAll('button, input'));   // one tab stop per bar: Tab lands on the value, the arrow keys move between −, value and +
      const rove = current => stops.forEach(stop => { stop.tabIndex = stop === current ? 0 : -1; });
      rove(input);
      bar.setAttribute('role', 'group');
      bar.setAttribute('aria-label', spoken);
      bar.addEventListener('focusin', event => rove(event.target));
      bar.addEventListener('keydown', event => {
        if (event.key === 'Escape' && stops.includes(event.target)) { event.preventDefault(); event.stopPropagation(); input.value = adjust.read(element); toDeck(); return; }   // (Esc: the typed number is not taken)
        const at = stops.indexOf(event.target), move = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
        if (!move || at < 0 || event.altKey || event.ctrlKey || event.metaKey) return;
        const field = event.target;
        if (field === input && field.selectionStart != null && !(move < 0 ? field.selectionStart === 0 && field.selectionEnd === 0 : field.selectionStart === field.value.length && field.selectionEnd === field.value.length)) return;   // (the caret moves inside the value; at its start or end the arrow moves on)
        event.preventDefault(); event.stopPropagation();
        if (at + move < 0 || at + move >= stops.length) { toDeck(); return; }   // (past the last button, or before the first: the keys go back to the slides)
        stops[at + move].focus();
      }, true);   // (the capture phase: the number field keeps its other keys, and the arrows reach this first)
      element.appendChild(bar);
      const tapNew = adjust.tapAdds && !this.tappable.has(element);
      if (tapNew) this.tappable.add(element);
      if (tapNew) element.addEventListener('click', event => {   // (a finger cannot hover or aim at a small +: outside the phone view a tap anywhere on a grown row adds one; the phone view keeps taps for the slide)
        if (!(matchMedia('(hover: none)').matches || event.pointerType === 'touch') || deck.classList.contains('is-audience') || deck.classList.contains('is-phone-view') || event.target.closest('.fx-adjust, a, button') || !element.classList.contains('is-grown')) return;
        if (element.matches('.fx-poll') && phoneView.lying()) phoneView.tapFeedback(element);   // (a phone lying down: the tapped row says its vote was added; a tablet counting hands adds without a word)
        apply(Number(adjust.read(element)) + (adjust.step || 1));
      });
    },
    /** Sets the value, starts the effect again from the beginning of the slide's clicks, and tells the other window. */
    set(effect, element, value, fromHere) {
      const mine = element.classList.contains('is-mine');   // (this device's vote mark survives the restart below)
      effect.adjust.write(element, value);
      const input = element.querySelector(':scope > .fx-adjust input');
      if (input) input.value = effect.adjust.read(element);
      const scene = element.closest('section.scene');
      if (scene && scene.classList.contains('is-active') && !effect.adjust.smooth) {
        if (effect.leave) runSafely('effect ' + effect.name + ' (leave)', () => effect.leave(element, scene));
        if (effect.enter) runSafely('effect ' + effect.name + ' (enter)', () => effect.enter(element, scene, effectInfo(false)));
        if (effect.step) runSafely('effect ' + effect.name + ' (step)', () => effect.step(element, state.step, scene, effectInfo(false)));
      }
      if (mine) element.classList.add('is-mine');
      if (!scene) return;
      const index = effectsIn(scene).filter(([other]) => other.adjust).findIndex(([, other]) => other === element);
      this.changed.set(scene.dataset.name + '|' + index, value);
      if (fromHere) sendToPeer('fx-value', { slideName: scene.dataset.name, index, value });
    },
    /** The other window changed a value. */
    receive(payload) {
      const scene = scenes.find(item => item.dataset.name === payload.slideName);
      if (!scene) return;
      const pair = effectsIn(scene).filter(([effect]) => effect.adjust)[payload.index];
      if (!pair) return;
      this.set(pair[0], pair[1], payload.value, false);
      if (typeof readingView !== 'undefined') readingView.renderedKey = '';   // (the reading view draws again: the same click, another number)
    },
    /** A digit typed while the pointer is on an adjustable number of the live slide: it starts that number's field (the notes say
        "point at a row and type"), never the slide number. True when it took the digit. */
    typeInto(digit) {
      const element = Array.from(document.querySelectorAll('section.scene.is-active [data-fx-adjustable]')).find(item => item.matches(':hover'));
      const input = element && element.querySelector(':scope > .fx-adjust input');
      if (!input) return false;
      input.value = digit;
      input.focus({ preventScroll: true });
      return true;
    },
    /** Every number changed in this window ({ slideName, index, value }), for a new audience window (the snapshot). */
    changedList() {
      return Array.from(this.changed, ([key, value]) => {
        const cut = key.lastIndexOf('|');
        return { slideName: key.slice(0, cut), index: Number(key.slice(cut + 1)), value };
      });
    },
  };

