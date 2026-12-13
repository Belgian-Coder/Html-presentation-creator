//@ Section 20b: easingFunction and the start of `editorMotion`: my animations, quick animations, Record state.
//@ uses: editor, motion, escapeHtml, editorCanvas, hasOwn, showToast, editorLayers, editorTools (from 17-editor-core-editor, 05-sync, 03-helpers, 18-editor-canvas, 03c-interface, 20-editor-extras, 19-tools-animations-2)
//@ where: editor-only
  /* ===========================================================================
     20b. EDITOR MOTION: the timeline, easing and recording (the object editorMotion)
     TIMELINE (Animations tab)
       Ruler            above "With the slide": click or drag it to see the slide at
                        that moment (the playhead); the slide stays paused there.
       Keys             an element with its own animation shows its keyframes as
                        diamonds on its bar: drag one to another moment; click the
                        line between two to choose how it moves there (easing).
       ● Record         with the playhead on a moment, move or turn a freely placed
                        element on the slide: that becomes a keyframe at that moment
                        (its own animation is made or changed; the first one starts
                        where the element was). Undo takes it back.
     EASING (per segment: from a keyframe to the next one)
       A keyframe's "ease" in the ANIMATIONS block: a preset name (smooth, ease-out,
       ease-in, linear, back-out, back-in, back-in-out, spring-soft, spring-bouncy,
       spring-wobbly, hold, steps-4) or "cubic-bezier(x1, y1, x2, y2)". Without
       one, the animation's own easing. Section 7 turns it into CSS
       (animation-timing-function inside the keyframe; springs as linear()).
       The easing window: presets with their curves, a curve to drag (two
       handles), the cubic-bezier as text, a moving dot, copy / paste.
     QUICK ANIMATIONS (Animations tab, top)
       For the selected element: In (fade, rise, pop, zoom, from left / right, blur,
       bounce), Emphasis (pulse, float, shake, wobble) and Out (fade out, sink, zoom
       out); the pointer over one plays it on the element, a click gives it that
       animation (a ready-made one, which you can change: keyframes, easing).
     MOTION PATH (canvas)
       The selected element's way over the slide: a dotted line through its
       keyframes, a dot per keyframe; drag a dot to move that keyframe.
     DRAW A PATH (quick animations, Path; the Animate menu; Ctrl+K)
       ✎ Draw a path, then drag on the slide along the way it should go: the
       element gets its own animation with a keyframe per bend (simplified,
       at most 24), at the same speed all the way (easing linear; each
       segment can get its own easing afterwards). The way starts at the
       element's place. "⏱ Your speed" keeps the speed you drew it with (slow
       where you went slowly; its length is the time you took; drawn with the
       red line on a moment, it starts there). "Turn along" also turns it with the way (an arrow
       points where it goes). Esc stops. One undo step. An animation of its
       own keeps its trigger, delay and duration; its keyframes become the path.
     MY ANIMATIONS (quick animations, Mine; ★ in the keyframe editor)
       Your own animations kept in this browser for every presentation:
       ★ To my animations saves the selected element's animation (keyframes,
       duration, easing, repeat; not its delay). Mine shows them: the pointer
       over one plays it on the element, a click gives it that animation (a copy
       in this file's ANIMATIONS block), × removes it from the library. Export
       writes them to a .json file; Import reads such a file (from another
       browser or person) and adds them.
     MORPH PAIRING (Element tab, Morph)
       "Pair with the next slide…" lists the elements of the next slide: a
       click gives both the same data-morph name (the one this element or that
       one already has, else one made from its text). The tab shows where it
       glides to and comes from.
     =========================================================================== */

  /** The easing presets of the easing window: [value, interface text]. '' = the animation's own easing. */
  const EASE_CHOICES = [['', 'editor.easeAsAnimation'], ['smooth', 'editor.easeSmoothPreset'], ['ease-out', 'editor.easeOutPreset'], ['ease-in', 'editor.easeInPreset'],
    ['linear', 'editor.easeLinearPreset'], ['back-out', 'editor.easeBackOut'], ['back-in', 'editor.easeBackIn'], ['back-in-out', 'editor.easeBackInOut'],
    ['spring-soft', 'editor.easeSpringSoft'], ['spring-bouncy', 'editor.easeSpringBouncy'], ['spring-wobbly', 'editor.easeSpringWobbly'], ['hold', 'editor.easeHold'], ['steps-4', 'editor.easeSteps']];

  /** f(t) for a CSS easing (to draw it): cubic-bezier, linear(), steps(), linear and the keywords. */
  function easingFunction(css) {
    const text = String(css || '').trim();
    const keyword = { linear: [0, 0, 1, 1], ease: [.25, .1, .25, 1], 'ease-in': [.42, 0, 1, 1], 'ease-out': [0, 0, .58, 1], 'ease-in-out': [.42, 0, .58, 1] }[text];
    const bezier = keyword || ((text.match(/^cubic-bezier\(([^)]*)\)$/) || [])[1] || '').split(',').map(Number);
    if (bezier.length === 4 && bezier.every(Number.isFinite)) {
      const [x1, y1, x2, y2] = bezier;
      const curve = (a, b, s) => 3 * a * s * (1 - s) * (1 - s) + 3 * b * s * s * (1 - s) + s * s * s;
      return t => {   // find s with x(s) = t (bisection: steady), then y(s)
        let low = 0, high = 1, s = t;
        for (let i = 0; i < 30; i++) { s = (low + high) / 2; if (curve(x1, x2, s) < t) low = s; else high = s; }
        return curve(y1, y2, s);
      };
    }
    const linear = text.match(/^linear\((.*)\)$/);
    if (linear) {
      // stops "value [from%] [to%]": a stop without a place lies evenly between the ones around it (the first at 0, the last at 100%)
      const stops = [];
      linear[1].split(',').forEach(part => {
        const [value, ...places] = part.trim().split(/\s+/);
        if (!Number.isFinite(Number(value))) return;
        if (!places.length) stops.push({ value: Number(value), at: null });
        places.slice(0, 2).forEach(place => stops.push({ value: Number(value), at: parseFloat(place) / 100 }));
      });
      if (stops.length < 2) return t => t;
      if (stops[0].at === null) stops[0].at = 0;
      if (stops[stops.length - 1].at === null) stops[stops.length - 1].at = 1;
      for (let i = 1; i < stops.length; i++) if (stops[i].at !== null && stops[i].at < stops[i - 1].at) stops[i].at = stops[i - 1].at;   // never back in time
      for (let i = 1; i < stops.length - 1; i++) {
        if (stops[i].at !== null) continue;
        let j = i; while (stops[j].at === null) j++;
        for (let k = i; k < j; k++) stops[k].at = stops[i - 1].at + (stops[j].at - stops[i - 1].at) * (k - i + 1) / (j - i + 1);
      }
      return t => {
        if (t <= stops[0].at) return stops[0].value;
        for (let i = 1; i < stops.length; i++) if (t <= stops[i].at) { const span = stops[i].at - stops[i - 1].at; return span > 0 ? stops[i - 1].value + (stops[i].value - stops[i - 1].value) * (t - stops[i - 1].at) / span : stops[i].value; }
        return stops[stops.length - 1].value;
      };
    }
    const steps = text.match(/^steps\((\d+)(\s*,\s*(?:start|jump-start))?/);
    if (steps) { const n = Number(steps[1]); return steps[2] ? (t => Math.min(1, (Math.floor(t * n) + 1) / n)) : (t => (t >= 1 ? 1 : Math.floor(t * n) / n)); }
    return t => t;
  }

  /** A small drawing of an easing: the curve in a box (overshoot fits too). */
  function easeCurveSvg(css, size = 44) {
    const f = easingFunction(css), points = [];
    for (let i = 0; i <= 40; i++) { const t = i / 40; points.push((t * size).toFixed(1) + ',' + ((1.2 - f(t)) / 1.6 * size).toFixed(1)); }
    return '<svg viewBox="0 0 ' + size + ' ' + size + '" width="' + size + '" height="' + size + '" aria-hidden="true"><path d="M0 ' + (1.2 / 1.6 * size).toFixed(1) + 'H' + size + 'M0 ' + (.2 / 1.6 * size).toFixed(1) + 'H' + size + '" class="ease-grid"/><polyline points="' + points.join(' ') + '"/></svg>';
  }

  /** A drawn line with fewer points: the points further than `tolerance` from the line between their neighbours stay (Douglas-Peucker). */
  function simplifyLine(points, tolerance) {
    if (points.length < 3) return points.slice();
    const first = points[0], last = points[points.length - 1];
    const dx = last.x - first.x, dy = last.y - first.y, length = Math.hypot(dx, dy);
    let index = -1, far = 0;
    for (let i = 1; i < points.length - 1; i++) {
      const point = points[i];
      const distance = length ? Math.abs(dy * point.x - dx * point.y + last.x * first.y - last.y * first.x) / length : Math.hypot(point.x - first.x, point.y - first.y);
      if (distance > far) { far = distance; index = i; }
    }
    if (far <= tolerance) return [first, last];
    return simplifyLine(points.slice(0, index + 1), tolerance).slice(0, -1).concat(simplifyLine(points.slice(index), tolerance));
  }
  /** The same in three directions: x, y and the time (t × weight, in px). */
  function simplifyLine3(points, tolerance, weight) {
    if (points.length < 3) return points.slice();
    const z = point => point.t * weight;
    const first = points[0], last = points[points.length - 1];
    const ab = [last.x - first.x, last.y - first.y, z(last) - z(first)];
    const length = Math.hypot(...ab);
    let index = -1, far = 0;
    for (let i = 1; i < points.length - 1; i++) {
      const ap = [points[i].x - first.x, points[i].y - first.y, z(points[i]) - z(first)];
      const cross = [ap[1] * ab[2] - ap[2] * ab[1], ap[2] * ab[0] - ap[0] * ab[2], ap[0] * ab[1] - ap[1] * ab[0]];
      const distance = length ? Math.hypot(...cross) / length : Math.hypot(...ap);
      if (distance > far) { far = distance; index = i; }
    }
    if (far <= tolerance) return [first, last];
    return simplifyLine3(points.slice(0, index + 1), tolerance, weight).slice(0, -1).concat(simplifyLine3(points.slice(index), tolerance, weight));
  }
  /** The elements of a slide that can be a Morph partner (in the model: no layout to measure). */
  const MORPH_CANDIDATES = 'h1, h2, h3, h4, p, li, blockquote, img, .image-frame, .video-frame, .shape, .card, .stat, [data-morph], [data-editor-name]';

  /** Your own animations, for every presentation in this browser: { name: definition }. */
  const MY_ANIMATIONS_KEY = 'presentation-editor.myAnimations';
  /** Recent: the quick animations you gave last (in this browser, for every presentation), first the newest. */
  const RECENT_QUICK_KEY = 'presentation-editor.recentQuick';
  const RECENT_QUICK_COUNT = 6;

  /** Ready ways for an element (Animations tab, Shape): see editorMotion.pathShape. */
  const PATH_SHAPES = ['circle', 'arc', 'wave', 'eight'];
  /** The same easing played backwards: in ↔ out, a curve turned round; one that looks the same both ways (or a spring) stays. */
  function reversedEasing(value) {
    const swap = { 'ease-in': 'ease-out', 'ease-out': 'ease-in', 'back-in': 'back-out', 'back-out': 'back-in', hold: 'hold-start', 'hold-start': 'hold', smooth: 'cubic-bezier(.8, 0, .6, 1)' };
    if (hasOwn(swap, value)) return swap[value];
    const steps = String(value).match(/^steps-(\d{1,2})(-start)?$/);   // a jump at the end of each step: backwards at its start
    if (steps) return 'steps-' + steps[1] + (steps[2] ? '' : '-start');
    const bezier = String(value).match(/^cubic-bezier\(\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*\)$/);
    if (!bezier) return value;
    const [x1, y1, x2, y2] = bezier.slice(1).map(Number);
    const round = number => Math.round(number * 1000) / 1000;
    return 'cubic-bezier(' + [1 - x2, 1 - y2, 1 - x1, 1 - y1].map(round).join(', ') + ')';
  }
  /** The quick animations: [group interface text, [preset name, interface text] …]. Presets: section 18. */
  const QUICK_ANIMATIONS = [
    ['editor.quickIn', [['fade-in', 'editor.quickFade'], ['rise', 'editor.quickRise'], ['pop-in', 'editor.quickPop'], ['zoom-in', 'editor.quickZoom'], ['slide-from-left', 'editor.quickFromLeft'], ['slide-from-right', 'editor.quickFromRight'], ['blur-in', 'editor.quickBlur'], ['bounce-in', 'editor.quickBounce'], ['drop-in', 'editor.quickDropIn'], ['roll-in', 'editor.quickRollIn'], ['stretch-in', 'editor.quickStretchIn'], ['land-in', 'editor.quickLandIn'], ['grow-right', 'editor.quickGrow'], ['unfold', 'editor.quickUnfold'], ['swing-in', 'editor.quickSwingIn']]],
    ['editor.quickEmphasis', [['pulse', 'editor.quickPulse'], ['float', 'editor.quickFloat'], ['shake', 'editor.quickShake'], ['wobble', 'editor.quickWobble'], ['jelly', 'editor.quickJelly'], ['swing', 'editor.quickSwing'], ['flash', 'editor.quickFlash'], ['heartbeat', 'editor.quickHeartbeat'], ['tada', 'editor.quickTada'], ['glow', 'editor.quickGlow'], ['nod', 'editor.quickNod'], ['spin', 'editor.quickSpin'], ['spin-forever', 'editor.quickSpinForever'], ['bounce', 'editor.quickBounceClick'], ['orbit', 'editor.quickOrbit'], ['rock', 'editor.quickRock'], ['blink', 'editor.quickBlink']]],
    ['editor.quickOut', [['fade-out', 'editor.quickFadeOut'], ['sink-out', 'editor.quickSink'], ['zoom-out', 'editor.quickZoomOut'], ['slide-out-left', 'editor.quickOutLeft'], ['slide-out-right', 'editor.quickOutRight'], ['blur-out', 'editor.quickBlurOut'], ['shrink-out', 'editor.quickShrinkOut'], ['rise-out', 'editor.quickRiseOut'], ['spin-out', 'editor.quickSpinOut'], ['fall-out', 'editor.quickFallOut'], ['pop-out', 'editor.quickPopOut']]],
  ];

  const editorMotion = {
    playhead: null,        // ms from the slide's start, or null (the canvas is still)
    recording: false,
    easeWindow: null,      // the open easing window: { element, name, index, value }
    copiedEase: null,
    drawing: false,        // ✎ Draw a path is on: the next drag on the canvas is the way
    orientPath: false,     // a drawn path also turns the element with the way
    timedPath: false,      // a drawn path keeps the speed it was drawn with

    /** Once, when the editor is built. */
    setUp() {
      // Draw a path: a press anywhere on the canvas starts the line, before anything else gets the press
      editor.element.querySelector('.editor-canvas').addEventListener('pointerdown', event => { if (this.drawing) this.startPathDraw(event); }, true);
    },

    /** The Animations tab's line for the selected element: its animation and one button that opens the list. */
    summaryHtml() {
      const element = editorCanvas.selected;
      if (!element || !editorCanvas.scene || !editorCanvas.scene.contains(element)) return '<p class="editor-note">' + escapeHtml(ui('editor.quickPick')) + '</p>';
      const current = element.getAttribute('data-animation') || '', action = editorTools.actionOf(element);   // (no own animation: how it comes in with the slide, e.g. "Rises in")
      return editorGallery.summary(escapeHtml(current ? animationLabel(current) : element.matches('.reveal, [data-reveal-step]') || action !== ui('editor.effectNone') ? action.charAt(0).toUpperCase() + action.slice(1) : ui('editor.quickNoneYet')), 'bar-animate', 'editor.chooseAnimation', editorLayers.isLocked(element));
    },
    /** The list of animations for the selected element (the Animate list; the pointer over one plays it). */
    quickHtml() {
      const element = editorCanvas.selected;
      if (!element || !editorCanvas.scene || !editorCanvas.scene.contains(element)) return '<p class="editor-note">' + escapeHtml(ui('editor.quickPick')) + '</p>';
      const current = element.getAttribute('data-animation') || '';
      const locked = editorLayers.isLocked(element) ? ' disabled' : '';
      const oneOnly = locked || (editorTools.group.length > 1 ? ' disabled' : '');   // (a path is for one element)
      const labels = new Map(QUICK_ANIMATIONS.flatMap(([, presets]) => presets));
      const recent = this.recentQuick().filter(name => labels.has(name));
      // When it plays, right where the animation is chosen (a first-time user looked for "on a click" here, not in the panel)
      const onClick = current && hasOwn(editor.animations(), current) ? editor.animations()[current].trigger === 'click' : element.hasAttribute('data-reveal-step');
      const when = '<div class="gallery-group anim-quick-when"><span>' + escapeHtml(ui('editor.quickWhen')) + '</span>' +
        [['slide', 'editor.animWithSlide', !onClick], ['click', 'editor.animOnClick', onClick]].map(([value, label, on]) => '<button data-action="motion-quick-when" data-when="' + value + '"' + locked + ' aria-pressed="' + on + '"' + (on ? ' class="is-current"' : '') + '>' + escapeHtml(ui(label)) + '</button>').join('') + '</div>';
      return '<div class="anim-quick">' + when + (recent.length ? [['editor.quickRecent', recent.map(name => [name, labels.get(name)])]] : []).concat(QUICK_ANIMATIONS).map(([group, presets]) => editorGallery.group(ui(group),
        presets.map(([name, label]) => editorGallery.tile({ attrs: 'data-action="motion-quick" data-preset="' + name + '"', demo: '<span class="gallery-demo" aria-hidden="true"><b><i>Aa</i></b></span>', name: ui(label), current: name === current, disabled: locked, preview: name })).join(''))).join('') +
        this.mineHtml(locked) +
        '<div class="gallery-group"><span>' + escapeHtml(ui('editor.quickPath')) + '</span><button data-action="motion-draw"' + oneOnly + (this.drawing ? ' class="is-current"' : '') + ' title="' + escapeHtml(ui('editor.drawPathTooltip')) + '">' + escapeHtml(ui('editor.drawPath')) + '</button>' +
          '<button data-action="motion-orient" aria-pressed="' + this.orientPath + '"' + (this.orientPath ? ' class="is-current"' : '') + ' title="' + escapeHtml(ui('editor.orientPathTooltip')) + '">' + escapeHtml(ui('editor.orientPath')) + '</button>' +
          '<button data-action="motion-timed" aria-pressed="' + this.timedPath + '"' + (this.timedPath ? ' class="is-current"' : '') + ' title="' + escapeHtml(ui('editor.timedPathTooltip')) + '">' + escapeHtml(ui('editor.timedPath')) + '</button></div>' +
        '<div class="gallery-group"><span>' + escapeHtml(ui('editor.quickShape')) + '</span>' + PATH_SHAPES.map(shape => '<button data-action="motion-shape" data-shape="' + shape + '"' + oneOnly + ' title="' + escapeHtml(ui('editor.shape_' + shape + 'Tooltip')) + '">' + escapeHtml(ui('editor.shape_' + shape)) + '</button>').join('') +
          (current ? '<button data-action="motion-reverse"' + locked + ' title="' + escapeHtml(ui('editor.reverseTooltip')) + '">' + escapeHtml(ui('editor.reverse')) + '</button>' : '') +
          (this.hasPath(element) ? '<button data-action="motion-smooth"' + oneOnly + ' title="' + escapeHtml(ui('editor.pathSmoothTooltip')) + '">' + escapeHtml(ui('editor.pathSmooth')) + '</button>' : '') + '</div>' +
        (current ? '<button class="anim-quick-none" data-action="motion-quick" data-preset=""' + locked + '>' + escapeHtml(ui('editor.quickNone')) + '</button>' : '') + '</div>';
    },
    /* ======== MY ANIMATIONS ======== */

    /** Your own animations, saved in this browser: { name: definition } (empty when none or unreadable). */
    myAnimations() {
      try {
        const data = JSON.parse(localStorage.getItem(MY_ANIMATIONS_KEY) || '{}');
        return data && typeof data === 'object' && !Array.isArray(data) ? data : {};
      } catch (e) { return {}; }
    },
    /** Saves your own animations in this browser; false (and a message) when that is not possible. */
    saveMyAnimations(list) {
      try { localStorage.setItem(MY_ANIMATIONS_KEY, JSON.stringify(list)); return true; } catch (e) { showToast(ui('editor.mineNoStorage')); return false; }
    },
    /** Only what an animation is made of (a file from someone else may hold anything). Null when it is no animation. */
    cleanDefinition(definition) {
      if (!definition || typeof definition !== 'object' || !Array.isArray(definition.keyframes)) return null;
      const number = (value, low, high, fallback) => (Number.isFinite(Number(value)) ? clamp(Number(value), low, high) : fallback);
      const frames = definition.keyframes.filter(frame => frame && typeof frame === 'object').slice(0, 60).map(frame => {
        const copy = { at: number(frame.at, 0, 100, 0) };
        KEYFRAME_FIELDS.filter(key => key !== 'at').forEach(key => { if (frame[key] !== undefined && frame[key] !== '' && Number.isFinite(Number(frame[key]))) copy[key] = Number(frame[key]); });
        if (typeof frame.ease === 'string' && segmentEasing(frame.ease)) copy.ease = frame.ease;
        return copy;
      });
      if (frames.length < 2) return null;
      return {
        trigger: definition.trigger === 'click' ? 'click' : 'slide',
        duration: number(definition.duration, 1, 20000, 800),
        delay: 0,
        easing: hasOwn(EASINGS, definition.easing) ? definition.easing : 'ease-out',
        repeat: definition.repeat === 'infinite' ? 'infinite' : number(definition.repeat, 1, 100, 1),
        alternate: !!definition.alternate,
        keyframes: frames,
        ...(originShift(definition.origin) ? { origin: definition.origin } : {}),
      };
    },
    /** ★ To my animations: the selected element's animation, under its name (the same name again: replaced, after asking). */
    saveToMine() {
      const element = editorCanvas.selected;
      const name = element && element.getAttribute('data-animation');
      const definition = name && this.cleanDefinition(editor.animations()[name]);
      if (!definition) { showToast(ui('editor.mineNothing')); return; }
      const list = this.myAnimations();
      if (hasOwn(list, name) && JSON.stringify(list[name]) !== JSON.stringify(definition) && !askToConfirm(ui('editor.mineReplace', { name }))) return;
      list[name] = definition;
      if (this.saveMyAnimations(list)) showToast(ui('editor.mineSaved', { name }));
      editor.renderPanel();
    },
    /** A click on one of Mine: the element gets it (copied into this file's ANIMATIONS; one undo step). */
    applyMine(name) {
      const element = editorCanvas.selected;
      const definition = this.cleanDefinition(this.myAnimations()[name]);
      if (!element || !definition || editorLayers.refuses([element])) return;
      editor.nextLabel = ui('editor.historyMine', { name });
      editorCanvas.change(() => {
        const definitions = editor.animations();
        let use = animationName(name) || 'mine';
        // the same name in this file but another animation: a name of its own (the file's one stays as it is)
        const same = key => JSON.stringify(this.cleanDefinition(definitions[key])) === JSON.stringify(definition);
        if (hasOwn(definitions, use) && !same(use)) {
          let n = 2;
          while (hasOwn(definitions, use + '-' + n) && !same(use + '-' + n)) n++;   // its copy from an earlier click is used again
          use = use + '-' + n;
        }
        if (!hasOwn(definitions, use)) { definitions[use] = definition; editor.saveAnimations(definitions); }
        editorCanvas.chooseAnimation(element, use);
        if (definition.trigger === 'click' && !element.hasAttribute('data-reveal-step')) { element.setAttribute('data-reveal-step', 1); element.setAttribute('data-editor-step-added', ''); }
      }, { rerender: true });
      editor.nextLabel = null;
      runSafely('mine preview', () => editorCanvas.previewAnimation());
    },
    /** Removes one of your own animations (after asking). */
    removeMine(name) {
      const list = this.myAnimations();
      if (!hasOwn(list, name) || !askToConfirm(ui('editor.mineRemove', { name }))) return;
      delete list[name];
      this.saveMyAnimations(list);
      if (editorLayers.historyList && editorLayers.historyList.classList.contains('editor-quick-menu')) { editorLayers.historyList.innerHTML = this.quickHtml(); editorGallery.playDemos(editorLayers.historyList); }   // the Animate popover too
      editor.renderPanel();
    },
    /** Saves your own animations as a JSON file to share. */
    exportMine() {
      const list = this.myAnimations();
      if (!Object.keys(list).length) { showToast(ui('editor.mineEmpty')); return; }
      downloadFile(exportStem() + '-animations.json', JSON.stringify({ format: 'presentation-animations', animations: list }, null, 2), 'application/json');
    },
    /** Adds the animations of a chosen JSON file to your own. */
    importMine() {
      editorCanvas.pickFile('.json,application/json', file => file.text().then(text => {
        const data = parseJsonOr(text, null);
        const source = data && typeof data === 'object' ? (data.animations && typeof data.animations === 'object' ? data.animations : data) : null;
        const list = this.myAnimations(), incoming = {};
        if (source) Object.keys(source).slice(0, 200).forEach(key => {
          const name = animationName(key), definition = this.cleanDefinition(source[key]);
          if (name && definition) incoming[name] = definition;   // (two keys with the same name: one)
        });
        const names = Object.keys(incoming);
        if (!names.length) { showToast(ui('editor.mineImportNone')); return; }
        const clashing = names.filter(name => hasOwn(list, name) && JSON.stringify(list[name]) !== JSON.stringify(incoming[name]));
        const replace = !clashing.length || askToConfirm(ui('editor.mineImportReplace', { count: clashing.length, names: clashing.slice(0, 5).join(', ') }));
        let added = 0;
        names.forEach(name => {
          if (hasOwn(list, name) && !replace && clashing.includes(name)) return;   // yours stays
          if (!hasOwn(list, name) || clashing.includes(name)) added++;
          list[name] = incoming[name];
        });
        if (!added) { showToast(ui('editor.mineImportNothingNew')); return; }
        if (this.saveMyAnimations(list)) showToast(ui('editor.mineImported', { count: added }));
        editor.renderPanel();
      }));
    },
    /** The quick animations given last, newest first. */
    recentQuick() {
      try { const list = JSON.parse(localStorage.getItem(RECENT_QUICK_KEY) || '[]'); return Array.isArray(list) ? list.filter(name => typeof name === 'string').slice(0, RECENT_QUICK_COUNT) : []; } catch (e) { return []; }
    },
    /** Puts a quick animation first in the recent ones. */
    rememberQuick(name) {
      try { localStorage.setItem(RECENT_QUICK_KEY, JSON.stringify([name].concat(this.recentQuick().filter(other => other !== name)).slice(0, RECENT_QUICK_COUNT))); } catch (e) { /* no storage: no Recent row */ }
    },
    /** The Mine row of the quick animations. */
    mineHtml(locked) {
      const names = Object.keys(this.myAnimations()).sort();
      const current = editorCanvas.selected ? editorCanvas.selected.getAttribute('data-animation') || '' : '';
      return '<div class="gallery-group anim-mine"><span>' + escapeHtml(ui('editor.quickMine')) + '</span>' +
        (names.length ? names.map(name => '<span class="anim-mine-item"><button data-action="motion-mine" data-mine="' + escapeHtml(name) + '"' + locked + (current === name || new RegExp('^' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '-\\d+$').test(current) ? ' class="is-current"' : '') + '>' + escapeHtml(name) + '</button>' +
          '<button class="anim-mine-remove" data-action="motion-mine-remove" data-mine="' + escapeHtml(name) + '" title="' + escapeHtml(ui('editor.mineRemoveTooltip', { name })) + '" aria-label="' + escapeHtml(ui('editor.mineRemoveTooltip', { name })) + '">×</button></span>').join('')
          : '<em class="editor-note">' + escapeHtml(ui('editor.mineNone')) + '</em>') +
        '<button data-action="motion-mine-export"' + (names.length ? '' : ' disabled') + ' title="' + escapeHtml(ui('editor.mineExportTooltip')) + '">' + escapeHtml(ui('editor.mineExport')) + '</button>' +
        '<button data-action="motion-mine-import" title="' + escapeHtml(ui('editor.mineImportTooltip')) + '">' + escapeHtml(ui('editor.mineImport')) + '</button></div>';
    },

    /** The pointer on a quick animation or one of Mine (the Animate list): it plays on the selected element again and again.
        Returns what stops it (the file does not change). */
    previewQuick(tile) {
      if (editorTools.playStep >= 0) return;
      const key = tile.dataset.preview;
      const definition = key.startsWith('mine:') ? this.cleanDefinition(this.myAnimations()[key.slice(5)]) : ANIMATION_PRESETS[key];
      if (!definition) return;
      editorCanvas.previewAnimation(definition, { loop: true });
      return () => { if (editorCanvas.previewRun && editorCanvas.previewRun.loop) editorCanvas.stopPreview(); };
    },
    /** A quick animation (or none) for the selected element: one undo step. */
    applyQuick(name) {
      const element = editorCanvas.selected;
      if (!element || editorLayers.refuses([element])) return;
      const before = element.getAttribute('data-animation') || '';   // (one animation per element: say which one it replaces)
      const wasClick = element.hasAttribute('data-reveal-step') && !element.hasAttribute('data-editor-step-added');   // (an item on a click keeps its click: the new animation plays then; a click an earlier pick added does not count)
      if (name) this.rememberQuick(name);   // (the Recent row, at the top: before the panel is drawn again)
      editor.nextLabel = ui('editor.historyQuick');
      editorCanvas.change(() => {
        // an animation of that name that is already in the file (perhaps changed, perhaps used by others) stays as it is
        if (name) { editorCanvas.chooseAnimation(element, hasOwn(editor.animations(), name) ? name : 'preset:' + name); const when = wasClick ? 'click' : (ANIMATION_PRESETS[name] || {}).trigger; if (when) editorCanvas.setAnimationTrigger(element, when); }
        else {
          editorCanvas.chooseAnimation(element, '');
          if (element.hasAttribute('data-editor-step-added')) { element.removeAttribute('data-reveal-step'); element.removeAttribute('data-editor-step-added'); }   // the click it got with the animation
          if (!element.hasAttribute('data-reveal-step')) element.classList.add('reveal');   // back to the usual rise-in
        }
      }, { rerender: true });
      editor.nextLabel = null;
      if (name) runSafely('quick preview', () => editorCanvas.previewAnimation());
      const replaced = name && before && before !== name && before !== 'preset:' + name ? ' ' + ui('editor.quickReplaced', { old: animationLabel(before.replace(/^preset:/, '')) }) : '';
      showToast(name ? ui('editor.quickApplied', { what: editorTools.labelOf(element), name: animationLabel(name) }) + replaced : ui('editor.quickRemoved'));   // (it played once on the canvas; ▶ Play slide shows it again)
    },

    /** The quick animations' When row: with the slide or on a click. Its own animation: when that plays (animTrigger);
        no animation of its own: when it appears (appear). The same settings as in the Element tab, so one undo step. */
    setQuickWhen(when) {
      const element = editorCanvas.selected;
      if (!element || !['slide', 'click'].includes(when)) return;
      const own = element.getAttribute('data-animation');
      const tab = editor.panelTab;
      if (own && hasOwn(editor.animations(), own)) editorCommands.applySetting('element', 'data-element-field', 'animTrigger', when);
      else editorCommands.applySetting('element', 'data-element-field', 'appear', when);
      editor.panelTab = tab;   // (applySetting opens the Element tab)
      editor.renderPanel();
      // the list stays open (next: pick how it comes in); its When row shows the choice
      const list = editorLayers.historyList;
      if (list) list.querySelectorAll('[data-action="motion-quick-when"]').forEach(button => { const on = button.dataset.when === when; button.setAttribute('aria-pressed', String(on)); button.classList.toggle('is-current', on); });
      showToast(ui(when === 'click' ? 'editor.quickWhenClick' : 'editor.quickWhenSlide', { what: editorTools.labelOf(element) }));
    },
    /** Buttons of the motion tools (Animations tab, keyframe table). True when handled. */
    runAction(action, button) {
      if (action === 'motion-quick') { this.applyQuick(button.dataset.preset); return true; }
      if (action === 'motion-quick-when') { this.setQuickWhen(button.dataset.when); return true; }
      if (action === 'motion-mine') { editorLayers.closeHistory(); this.applyMine(button.dataset.mine); return true; }
      if (action === 'motion-mine-remove') { this.removeMine(button.dataset.mine); return true; }
      if (action === 'motion-mine-save') { this.saveToMine(); return true; }
      if (action === 'motion-mine-export') { this.exportMine(); return true; }
      if (action === 'motion-mine-import') { this.importMine(); return true; }
      if (action === 'motion-record') { this.toggleRecording(); return true; }
      if (action === 'motion-draw') { editorLayers.closeHistory(); this.toggleDrawing(); return true; }
      if (action === 'motion-shape') { this.pathShape(button.dataset.shape); return true; }
      if (action === 'motion-reverse') { this.reverseAnimation(); return true; }
      if (action === 'motion-smooth') { this.smoothPath(); return true; }
      if (action === 'motion-timed') {
        this.timedPath = !this.timedPath;
        editor.element.querySelectorAll('[data-action="motion-timed"]').forEach(toggle => { toggle.setAttribute('aria-pressed', String(this.timedPath)); toggle.classList.toggle('is-current', this.timedPath); });
        return true;
      }
      if (action === 'motion-orient') {
        this.orientPath = !this.orientPath;
        editor.element.querySelectorAll('[data-action="motion-orient"]').forEach(toggle => { toggle.setAttribute('aria-pressed', String(this.orientPath)); toggle.classList.toggle('is-current', this.orientPath); });
        return true;
      }
      if (action === 'morph-pair') { this.openMorphPicker(button); return true; }
      if (action === 'morph-choose') { this.pairMorph(Number(button.dataset.index)); return true; }
      if (action === 'motion-ease') {
        if (this.suppressClick) { this.suppressClick = false; return true; }   // it was a drag of the bar
        const element = editorCanvas.elementAtPath(button.dataset.path.split('/').map(Number));
        if (element) this.openEase(button, element, Number(button.dataset.index));
        return true;
      }
      if (action === 'motion-ease-row') { this.openEase(button, editorCanvas.selected, Number(button.dataset.index)); return true; }
      return false;
    },
    /** True after a drag in Record that becomes a keyframe (only moving and turning a freely placed element). */
    records(mode) { return this.recording && this.playhead !== null && (mode === 'move' || mode === 'rotate'); },

