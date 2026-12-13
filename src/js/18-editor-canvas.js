//@ Section 18: ANIMATION_PRESETS, editorFxDrawings, and the start of `editorCanvas`: showing the slide, writing the canvas back.
//@ uses: editor, editorTools, runSafely, stage, CONFIG, editorLanguages, resolveAssets, editorLayers (from 17-editor-core-editor, 19-tools-animations-2, 03-helpers, 02-state, 01-config, 17-editor-languages, 20-editor-extras)
//@ where: editor-only
  /* ===========================================================================
     18. EDITOR CANVAS: the slide in the middle of the editor and the Element tab
     The chosen slide is shown as a copy (in its end state). Click on anything
     to select it; its settings show in the Element tab:
       - move it up or down, duplicate or delete it, select its parent;
       - how it appears: with the slide (and in which order), on a click (with
         a click effect), or always;
       - an animation with keyframes (presets, or your own), a morph name;
       - "place freely": drag it anywhere on the slide (with guides) and set
         its width; arrow keys move it by 1 px (Shift: 10 px);
       - what belongs to its kind: image or video file, number, chart rows,
         QR link, break minutes, agenda target;
       - insert a new block after it (heading, text, list, cards, numbers,
         chart, image, video, quote, QR code, break timer, agenda).
     Texts are typed straight on the slide; B and Accent format the selected
     words. Every change is written back into the editor's model at once.
     =========================================================================== */

  const INLINE_TAGS = new Set(['SPAN', 'B', 'I', 'EM', 'STRONG', 'SMALL', 'BR', 'SUP', 'SUB', 'MARK', 'CODE', 'A', 'S', 'U']);
  const INK_WHOLE_BOXES = '.image-placeholder, .image-frame, .video-frame, .card, table, figure, img, svg, video, canvas, math, .chart, .fx-webcam';   // what a free picture keeps away from as a whole box, not by its words (inkBoxesOf)

  const ENTER_DELAY = Math.round(cssTimeMs(deck, '--scene-enter-delay')) || 0;   // (a preset with the slide starts with the slide's own items: the deck's --scene-enter-delay)
  /** Ready-made animations; choosing one copies it into the ANIMATIONS block, where it can be changed. Their easings are the deck's own (EASINGS). */
  const ANIMATION_PRESETS = {
    'pop-in': { trigger: 'slide', duration: 650, delay: ENTER_DELAY, easing: 'elastic', repeat: 1, alternate: false, keyframes: [{ at: 0, opacity: 0, scale: 0.6 }, { at: 100, opacity: 1, scale: 1 }] },
    'fade-out': { trigger: 'click', duration: 600, delay: 0, easing: 'ease-in', repeat: 1, alternate: false, keyframes: [{ at: 0, opacity: 1 }, { at: 100, opacity: 0 }] },
    'sink-out': { trigger: 'click', duration: 700, delay: 0, easing: 'ease-in', repeat: 1, alternate: false, keyframes: [{ at: 0, opacity: 1, y: 0 }, { at: 100, opacity: 0, y: 60 }] },
    'zoom-out': { trigger: 'click', duration: 600, delay: 0, easing: 'ease-in', repeat: 1, alternate: false, keyframes: [{ at: 0, opacity: 1, scale: 1 }, { at: 100, opacity: 0, scale: 0.6 }] },
    'wobble': { trigger: 'click', duration: 800, delay: 0, easing: 'ease-in-out', repeat: 1, alternate: false, keyframes: [{ at: 0, rotate: 0 }, { at: 25, rotate: -6 }, { at: 50, rotate: 5 }, { at: 75, rotate: -3 }, { at: 100, rotate: 0 }] },
    'fade-in': { trigger: 'slide', duration: 800, delay: ENTER_DELAY, easing: 'ease-out', repeat: 1, alternate: false, keyframes: [{ at: 0, opacity: 0 }, { at: 100, opacity: 1 }] },
    'rise': { trigger: 'slide', duration: 800, delay: ENTER_DELAY, easing: 'ease-out', repeat: 1, alternate: false, keyframes: [{ at: 0, opacity: 0, y: 40 }, { at: 100, opacity: 1, y: 0 }] },
    'zoom-in': { trigger: 'slide', duration: 900, delay: ENTER_DELAY, easing: 'elastic', repeat: 1, alternate: false, keyframes: [{ at: 0, opacity: 0, scale: 0.5 }, { at: 100, opacity: 1, scale: 1 }] },
    'slide-from-left': { trigger: 'slide', duration: 800, delay: ENTER_DELAY, easing: 'ease-out', repeat: 1, alternate: false, keyframes: [{ at: 0, opacity: 0, x: -240 }, { at: 100, opacity: 1, x: 0 }] },
    'slide-from-right': { trigger: 'slide', duration: 800, delay: ENTER_DELAY, easing: 'ease-out', repeat: 1, alternate: false, keyframes: [{ at: 0, opacity: 0, x: 240 }, { at: 100, opacity: 1, x: 0 }] },
    'spin-in': { trigger: 'slide', duration: 1000, delay: ENTER_DELAY, easing: 'ease-out', repeat: 1, alternate: false, keyframes: [{ at: 0, opacity: 0, scale: 0.3, rotate: -180 }, { at: 100, opacity: 1, scale: 1, rotate: 0 }] },
    'bounce-in': { trigger: 'slide', duration: 1100, delay: ENTER_DELAY, easing: 'ease-out', repeat: 1, alternate: false, keyframes: [{ at: 0, opacity: 0, y: -160 }, { at: 60, opacity: 1, y: 14 }, { at: 80, y: -6 }, { at: 100, y: 0 }] },
    'blur-in': { trigger: 'slide', duration: 900, delay: ENTER_DELAY, easing: 'ease-out', repeat: 1, alternate: false, keyframes: [{ at: 0, opacity: 0, blur: 18 }, { at: 100, opacity: 1, blur: 0 }] },
    'pulse': { trigger: 'slide', duration: 1400, delay: 0, easing: 'ease-in-out', repeat: 'infinite', alternate: false, keyframes: [{ at: 0, scale: 1 }, { at: 50, scale: 1.06 }, { at: 100, scale: 1 }] },
    // orbit: a small circle around where it is, over and over · rock: tilts to and fro · blink: fades out a little and back
    'orbit': { trigger: 'slide', duration: 3200, delay: 0, easing: 'linear', repeat: 'infinite', alternate: false, keyframes: [{ at: 0, x: 0, y: 0 }, { at: 13, x: 17, y: 7 }, { at: 25, x: 24, y: 24 }, { at: 38, x: 17, y: 41 }, { at: 50, x: 0, y: 48 }, { at: 63, x: -17, y: 41 }, { at: 75, x: -24, y: 24 }, { at: 88, x: -17, y: 7 }, { at: 100, x: 0, y: 0 }] },
    'rock': { trigger: 'slide', duration: 2400, delay: 0, easing: 'ease-in-out', repeat: 'infinite', alternate: false, keyframes: [{ at: 0, rotate: 0 }, { at: 25, rotate: -6 }, { at: 75, rotate: 6 }, { at: 100, rotate: 0 }] },
    'blink': { trigger: 'slide', duration: 1600, delay: 0, easing: 'ease-in-out', repeat: 'infinite', alternate: false, keyframes: [{ at: 0, opacity: 1 }, { at: 50, opacity: 0.25 }, { at: 100, opacity: 1 }] },
    'float': { trigger: 'slide', duration: 3000, delay: 0, easing: 'ease-in-out', repeat: 'infinite', alternate: false, keyframes: [{ at: 0, y: 0 }, { at: 50, y: -14 }, { at: 100, y: 0 }] },
    'grow-right': { trigger: 'slide', duration: 900, delay: ENTER_DELAY, easing: 'ease-out', repeat: 1, alternate: false, origin: 'left center', keyframes: [{ at: 0, opacity: 0, scaleX: 0 }, { at: 30, opacity: 1, scaleX: 0.3 }, { at: 100, opacity: 1, scaleX: 1 }] },   // out of its left side
    'swing': { trigger: 'slide', duration: 1400, delay: ENTER_DELAY, easing: 'ease-in-out', repeat: 1, alternate: false, origin: 'center top', keyframes: [{ at: 0, rotate: 0 }, { at: 20, rotate: 14 }, { at: 40, rotate: -10 }, { at: 60, rotate: 6 }, { at: 80, rotate: -3 }, { at: 100, rotate: 0 }] },   // hanging from its top
    'flash': { trigger: 'slide', duration: 900, delay: ENTER_DELAY, easing: 'ease-in-out', repeat: 1, alternate: false, keyframes: [{ at: 0, brightness: 1 }, { at: 25, brightness: 2.2 }, { at: 50, brightness: 1 }, { at: 75, brightness: 2.2 }, { at: 100, brightness: 1 }] },   // lights up twice
    'unfold': { trigger: 'slide', duration: 800, delay: ENTER_DELAY, easing: 'ease-out', repeat: 1, alternate: false, origin: 'center top', keyframes: [{ at: 0, opacity: 0, scaleY: 0 }, { at: 40, opacity: 1, scaleY: 0.4 }, { at: 100, opacity: 1, scaleY: 1 }] },   // folds open from its top
    'swing-in': { trigger: 'slide', duration: 1100, delay: ENTER_DELAY, easing: 'ease-out', repeat: 1, alternate: false, origin: 'center top', keyframes: [{ at: 0, opacity: 0, rotate: -40 }, { at: 40, opacity: 1, rotate: 18 }, { at: 65, rotate: -8 }, { at: 85, rotate: 3 }, { at: 100, opacity: 1, rotate: 0 }] },
    'heartbeat': { trigger: 'slide', duration: 1300, delay: 0, easing: 'ease-in-out', repeat: 'infinite', alternate: false, keyframes: [{ at: 0, scale: 1 }, { at: 14, scale: 1.14 }, { at: 28, scale: 1 }, { at: 42, scale: 1.1 }, { at: 70, scale: 1 }, { at: 100, scale: 1 }] },
    'tada': { trigger: 'click', duration: 1000, delay: 0, easing: 'ease-in-out', repeat: 1, alternate: false, keyframes: [{ at: 0, scale: 1, rotate: 0 }, { at: 10, scale: 0.9, rotate: -3 }, { at: 30, scale: 1.1, rotate: 3 }, { at: 50, scale: 1.1, rotate: -3 }, { at: 70, scale: 1.1, rotate: 3 }, { at: 90, scale: 1.1, rotate: -3 }, { at: 100, scale: 1, rotate: 0 }] },
    'glow': { trigger: 'slide', duration: 2200, delay: 0, easing: 'ease-in-out', repeat: 'infinite', alternate: false, keyframes: [{ at: 0, brightness: 1 }, { at: 50, brightness: 1.6 }, { at: 100, brightness: 1 }] },
    'slide-out-left': { trigger: 'click', duration: 700, delay: 0, easing: 'ease-in', repeat: 1, alternate: false, keyframes: [{ at: 0, opacity: 1, x: 0 }, { at: 100, opacity: 0, x: -240 }] },
    'slide-out-right': { trigger: 'click', duration: 700, delay: 0, easing: 'ease-in', repeat: 1, alternate: false, keyframes: [{ at: 0, opacity: 1, x: 0 }, { at: 100, opacity: 0, x: 240 }] },
    'blur-out': { trigger: 'click', duration: 800, delay: 0, easing: 'ease-in', repeat: 1, alternate: false, keyframes: [{ at: 0, opacity: 1, blur: 0 }, { at: 100, opacity: 0, blur: 18 }] },
    'shrink-out': { trigger: 'click', duration: 700, delay: 0, easing: 'ease-in', repeat: 1, alternate: false, keyframes: [{ at: 0, opacity: 1, scale: 1, rotate: 0 }, { at: 100, opacity: 0, scale: 0.1, rotate: 90 }] },
    'jelly': { trigger: 'slide', duration: 900, delay: ENTER_DELAY, easing: 'ease-out', repeat: 1, alternate: false, keyframes: [{ at: 0, scaleX: 1, scaleY: 1 }, { at: 30, scaleX: 1.25, scaleY: 0.75 }, { at: 45, scaleX: 0.78, scaleY: 1.22 }, { at: 60, scaleX: 1.12, scaleY: 0.88 }, { at: 78, scaleX: 0.96, scaleY: 1.04 }, { at: 100, scaleX: 1, scaleY: 1 }] },   // squash and stretch
    'drop-in': { trigger: 'slide', duration: 800, delay: ENTER_DELAY, easing: 'ease-out', repeat: 1, alternate: false, keyframes: [{ at: 0, opacity: 0, y: -60 }, { at: 100, opacity: 1, y: 0 }] },
    'roll-in': { trigger: 'slide', duration: 900, delay: ENTER_DELAY, easing: 'ease-out', repeat: 1, alternate: false, keyframes: [{ at: 0, opacity: 0, x: -240, rotate: -120 }, { at: 100, opacity: 1, x: 0, rotate: 0 }] },
    'stretch-in': { trigger: 'slide', duration: 700, delay: ENTER_DELAY, easing: 'ease-out', repeat: 1, alternate: false, keyframes: [{ at: 0, opacity: 0, scaleX: 0 }, { at: 60, opacity: 1, scaleX: 1.08 }, { at: 100, opacity: 1, scaleX: 1 }] },
    'nod': { trigger: 'click', duration: 700, delay: 0, easing: 'ease-in-out', repeat: 1, alternate: false, keyframes: [{ at: 0, rotate: 0 }, { at: 25, rotate: -7 }, { at: 50, rotate: 6 }, { at: 75, rotate: -3 }, { at: 100, rotate: 0 }] },
    'spin-forever': { trigger: 'slide', duration: 2400, delay: 0, easing: 'linear', repeat: 'infinite', alternate: false, keyframes: [{ at: 0, rotate: 0 }, { at: 100, rotate: 360 }] },   // a loader: turns slowly, again and again
    'spin': { trigger: 'click', duration: 900, delay: 0, easing: 'ease-in-out', repeat: 1, alternate: false, keyframes: [{ at: 0, rotate: 0 }, { at: 100, rotate: 360 }] },
    'rise-out': { trigger: 'click', duration: 700, delay: 0, easing: 'ease-in', repeat: 1, alternate: false, keyframes: [{ at: 0, opacity: 1, y: 0 }, { at: 100, opacity: 0, y: -60 }] },
    'spin-out': { trigger: 'click', duration: 800, delay: 0, easing: 'ease-in', repeat: 1, alternate: false, keyframes: [{ at: 0, opacity: 1, scale: 1, rotate: 0 }, { at: 100, opacity: 0, scale: 0.4, rotate: 270 }] },
    'land-in': { trigger: 'slide', duration: 650, delay: ENTER_DELAY, easing: 'ease-out', repeat: 1, alternate: false, keyframes: [{ at: 0, opacity: 0, scale: 1.8 }, { at: 70, opacity: 1, scale: 0.96 }, { at: 100, opacity: 1, scale: 1 }] },   // comes down onto the slide from big
    'bounce': { trigger: 'click', duration: 900, delay: 0, easing: 'ease-out', repeat: 1, alternate: false, keyframes: [{ at: 0, y: 0 }, { at: 25, y: -40 }, { at: 50, y: 0 }, { at: 68, y: -16 }, { at: 84, y: 0 }, { at: 93, y: -5 }, { at: 100, y: 0 }] },
    'fall-out': { trigger: 'click', duration: 800, delay: 0, easing: 'ease-in', repeat: 1, alternate: false, keyframes: [{ at: 0, opacity: 1, y: 0, rotate: 0 }, { at: 100, opacity: 0, y: 140, rotate: 14 }] },   // drops off the slide, tipping over
    'pop-out': { trigger: 'click', duration: 500, delay: 0, easing: 'ease-in', repeat: 1, alternate: false, keyframes: [{ at: 0, opacity: 1, scale: 1 }, { at: 35, opacity: 1, scale: 1.15 }, { at: 100, opacity: 0, scale: 0 }] },
    'shake': { trigger: 'click', duration: 600, delay: 0, easing: 'linear', repeat: 1, alternate: false, keyframes: [{ at: 0, x: 0 }, { at: 20, x: -14 }, { at: 40, x: 14 }, { at: 60, x: -10 }, { at: 80, x: 10 }, { at: 100, x: 0 }] },
  };
  const KEYFRAME_FIELDS = ['at', 'opacity', 'x', 'y', 'scale', 'rotate', 'blur', 'scaleX', 'scaleY', 'skew', 'brightness', 'hue'];
  const EXTRA_KEYFRAME_FIELDS = ['scaleX', 'scaleY', 'skew', 'brightness', 'hue'];
  const SPLIT_STAGGER_MS = { word: 60, letter: 25, line: 180 };   // text by word, letter or line: the time between two parts, unless set
  const SPLIT_EFFECTS = ['', 'fade', 'pop', 'drop', 'blur', 'flip', 'scatter', 'type', 'typewriter'];
  const SPLIT_ORDERS = ['', 'reverse', 'middle', 'edges', 'random'];   // data-split-order (section 7)
  const LIST_BULLETS = ['', 'number', 'check', 'box', 'arrow', 'dash', 'none'];   // a list's bullets (data-bullets; '': the accent squares, css/05)   // how each part comes in ('': it rises; css/06)
  /** Where an animation turns and grows from (its "origin"): the 3 x 3 points of the element's box; '' is the middle. */
  const ANIMATION_ORIGINS = [['', 'editor.originMiddle'], ['left top', 'editor.originTopLeft'], ['center top', 'editor.originTop'], ['right top', 'editor.originTopRight'], ['left center', 'editor.originLeft'],
    ['right center', 'editor.originRight'], ['left bottom', 'editor.originBottomLeft'], ['center bottom', 'editor.originBottom'], ['right bottom', 'editor.originBottomRight']];   // in the keyframe table only once an animation uses them (+ property)
  const EFFECTS = ['', 'grow', 'from-left', 'from-right', 'rise', 'drop', 'zoom', 'wipe', 'wipe-down', 'iris', 'spin', 'pop', 'blur', 'flip', 'highlight', 'strike', 'underline', 'circled', 'tick', 'shake', 'pulse', 'jump', 'glow', 'fade-out', 'leave'];
  /** A click effect's name as people read it, from its interface text ("wipe-down" → editor.effectWipeDown; '' → editor.effectNone). */
  function effectLabel(effect) { return ui('editor.effect' + (effect || 'none').replace(/(^|-)(.)/g, (whole, dash, letter) => letter.toUpperCase())); }
  /** Click effects that point at an element already on screen by moving it once (not with an animation of its own on it: it would stop it). */
  const EMPHASIS_EFFECTS = ['shake', 'pulse', 'jump', 'glow'];

  /** A grey picture for a new image block, until a file is chosen. */
  /** What Insert offers (the Element tab and + Insert in the bar): blocks in the layout, then the freely placed ones (with SHAPES, section 19). */
  /** An animation's name as people read it: "slide-from-left" → "Slide from left" (its value in the file stays the same). */
  function animationLabel(name) {
    return String(name || '').replace(/[-_]+/g, ' ').trim().replace(/^./, letter => letter.toUpperCase());
  }
  const INSERT_BLOCKS = ['heading', 'text', 'eyebrow', 'list', 'columns', 'cards', 'numbers', 'progress', 'ring', 'table', 'steps', 'roadmap', 'chart', 'image', 'video', 'sound', 'quote', 'qr', 'break', 'agenda', 'icon-art'];
  /** The resize handles around a selection: corners and sides, by compass direction. */
  const RESIZE_HANDLES = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
  const PLACEHOLDER_IMAGE = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1000" viewBox="0 0 1600 1000"><rect width="1600" height="1000" fill="#24424b"/><path d="M560 640l180-220 140 160 100-110 180 170z" fill="#9bb5b8"/><circle cx="1010" cy="380" r="60" fill="#9bb5b8"/><text x="800" y="820" text-anchor="middle" font-family="Segoe UI, sans-serif" font-size="60" fill="#cfe0e2">Double-click to choose a picture</text></svg>');   // (what to do, on the picture itself)

  /** A design token's value ("--ease-out"), for the animation preview; `fallback` when it is not set. */
  /** An animation as Web Animations keyframes and timing (the canvas preview and the demos in the animation list).
      `opacity` is the element's own opacity, which every keyframe's opacity is multiplied by. */
  function webAnimation(definition, opacity = 1) {
    const frames = sortedKeyframes(definition);
    const used = Object.assign(usedProperties(frames), { origin: originShift(definition.origin) });
    const keyframes = frames.map(frame => {
      const css = keyframeCss(frame, used);
      const read = property => (css.match(new RegExp(property + ': ([^;]+);')) || [])[1];
      const result = { offset: frame.at / 100 };
      if (segmentEasing(frame.ease)) result.easing = segmentEasing(frame.ease);   // from this keyframe to the next
      if (used.opacity) result.opacity = String((Number.isFinite(Number(frame.opacity)) && frame.opacity !== '' ? Number(frame.opacity) : 1) * opacity);
      if (used.transform) result.transform = read('transform');
      if (used.blur) result.filter = read('filter');
      return result;
    });
    const timing = {
      duration: Math.max(1, Number(definition.duration) || 800),
      easing: animationEasing(definition.easing),
      direction: definition.alternate ? 'alternate' : 'normal',
    };
    return { keyframes, timing };
  }

  /* ---- Effects drawn at run time, on the canvas (the gauge's dial, the donut's ring, the heatmap's squares, the wheel, the waffle) ----
     The canvas shows a slide as written and never runs effects, so these would show only their texts and their place on
     the slide could not be judged. For an effect marked canvasDrawing, the run-time parts of a still copy (its end state,
     as in the thumbnails) go into the canvas copy at the same places: the slide lays out as when presenting. They take no
     clicks, are hidden from screen readers and are never saved (data-fx-runtime: cleanCopy removes them); the texts the
     author wrote stay editable where they are. */
  const editorFxDrawings = {
    /** Puts the drawings into `scene` (the canvas copy of the model slide `modelScene`); old ones go first. */
    show(scene, modelScene, assets) {
      if (!scene || !modelScene) return;
      scene.querySelectorAll('[data-editor-drawing]').forEach(part => part.remove());
      const pairs = effectsIn(scene);
      if (!pairs.some(([effect]) => effect.canvasDrawing)) return;
      const stillPairs = effectsIn(editorCanvas.stillCopyOf(modelScene, assets || editor.modelAssets()));
      pairs.forEach(([effect, element], index) => {
        const [stillEffect, stillElement] = stillPairs[index] || [];
        if (effect.canvasDrawing && stillEffect === effect) {
          this.moveParts(stillElement, element);
          (effect.canvasFlags || []).forEach(flag => element.classList.toggle(flag, stillElement.classList.contains(flag)));   // (the classes its build puts on the element: the layout counts, see cleanCopy)
        }
      });
    },
    /** The written (not run-time) element children of `parent`. */
    written(parent) { return Array.from(parent.children).filter(child => !child.hasAttribute('data-fx-runtime')); },
    /** Moves the outermost run-time parts of `from` (an effect element of the still copy) to the same places in `to`. */
    moveParts(from, to) {
      const parts = Array.from(from.querySelectorAll('[data-fx-runtime]')).filter(part => part.parentElement === from || !part.parentElement.closest('[data-fx-runtime]'));
      parts.forEach(part => {
        const path = [];   // its parent, by its place among the written children at each level
        for (let node = part.parentElement; node !== from; node = node.parentElement) path.unshift(this.written(node.parentElement).indexOf(node));
        let parent = to;
        for (const index of path) parent = parent && this.written(parent)[index];
        if (!parent) return;
        let next = part.nextElementSibling;   // the written element after it: the same one in the canvas copy
        while (next && next.hasAttribute('data-fx-runtime')) next = next.nextElementSibling;
        const before = next ? this.written(parent)[this.written(part.parentElement).indexOf(next)] || null : null;
        part.setAttribute('data-editor-drawing', '');
        part.setAttribute('aria-hidden', 'true');
        part.setAttribute('contenteditable', 'false');
        part.inert = true;
        parent.insertBefore(part, before);
      });
    },
  };

  const editorCanvas = {
    stageElement: null,
    scene: null,             // the copy of the slide on the canvas
    selected: null,          // the selected element in that copy
    typingRecorded: false,
    writeTimer: null,
    drag: null,
    stopBodyDrag: null,      // ends a press on a free element that is waiting to become a drag (armBodyDrag)
    zoom: 1,                 // 1: the slide fits the canvas; up to 4 (section 19, Zoom)
    placeNear: null,         // a drop point {x, y} (slide pixels) while a dropped picture is placed (placeFree)

    /** Wires the canvas once: presses, double-clicks, typing, drops and the panel's fields. */
    setUp(editorElement) {
      this.stageElement = editorElement.querySelector('.editor-stage');
      const canvas = editorElement.querySelector('.editor-canvas');
      canvas.addEventListener('pointerdown', event => this.onPointerDown(event));
      canvas.addEventListener('click', event => this.onPlaceholderClick(event));
      canvas.addEventListener('dblclick', event => this.onDoubleClick(event));
      canvas.addEventListener('input', event => this.onInput(event));
      canvas.addEventListener('focusout', event => {
        if (!event.target.isContentEditable) return;
        this.finishTyping();
        if (!document.hasFocus()) return;   // (another window or tab: the new point waits)
        const fresh = this.freshPoint;   // (a point made with Enter and left empty: it goes again, no empty click in the talk)
        this.freshPoint = null;
        if (fresh && fresh.isConnected && fresh.contains(event.target) && !fresh.textContent.trim()) this.dropFreshPoint(fresh);
      });
      editorElement.addEventListener('keydown', event => { if (event.key === 'Tab') this.tabbed = { at: performance.now(), back: event.shiftKey }; }, true);
      canvas.addEventListener('focusin', event => {   // Tab to the next cell of a table: that cell is selected too (the Table buttons act there)
        if (this.tabbedIntoText(event)) return;
        const cell = event.target.closest && event.target.closest('table.data-table :is(td, th)');
        if (cell && cell.isContentEditable && cell !== this.selected && this.scene && this.scene.contains(cell)) this.selectElement(cell);
        const text = event.target;   // example text: all of it is selected, so the first typing replaces it (a second click puts a normal caret)
        if (text.isContentEditable && text.matches('[data-sample], .is-sample-text')) { const was = text.textContent; setTimeout(() => { if (document.activeElement === text && text.textContent === was) document.getSelection().selectAllChildren(text); }); }   // (not once typing began)
      });
      canvas.addEventListener('paste', event => {   // only plain text comes in
        if (!event.target.closest || !event.target.closest('[contenteditable="true"]')) return;
        event.preventDefault();
        if (this.pasteFileInText(event)) return;   // (a screenshot: a picture placed freely, not into the text)
        if (editorGrid.pasteIntoTable(event)) return;   // (cells from Excel into a table: the grid fills from this cell)
        const text = (event.clipboardData || window.clipboardData).getData('text/plain').replace(/\s*\r?\n\s*/g, ' ');   // one line: a new paragraph would break the layout
        if (text.length > 2000) showToast(ui('editor.pasteCut'));   // (as for a slide: the first 2,000 characters)
        document.execCommand('insertText', false, text.slice(0, 2000));
      });
      canvas.addEventListener('keydown', event => this.onTypingKey(event));
      // the format buttons must not take the text selection away when they are pressed
      editorElement.querySelector('.editor-panel-body').addEventListener('mousedown', event => {
        if (event.target.closest('[data-action="bold"], [data-action="accent"], [data-action="plain"]')) event.preventDefault();
      });
      editorElement.querySelector('.editor-panel-body').addEventListener('focusin', () => { this.recordedInput = null; });   // a new field: a new undo step
      let fitAt = 0, fitTimer = 0;   // (a drag of the window edge: the slide is fitted at once, then at most every 100 ms, and not at all while the canvas area keeps its size)
      const refit = () => {
        fitTimer = 0;
        if (!editor.isOpen() || !this.stageElement) return;
        if (!this.refitIfResized()) return;
        fitAt = performance.now();
        if (!editor.element.querySelector('.editor-dialog').hidden) scaleThumbnails(editor.element.querySelector('.editor-template-grid'));
      };
      window.addEventListener('resize', () => {
        if (!editor.isOpen() || fitTimer) return;
        fitTimer = setTimeout(refit, Math.max(0, 100 - (performance.now() - fitAt)));   // (the last size always gets its turn)
      });
      editorElement.querySelector('.editor-panel-body').addEventListener('input', event => {
        // keyframe values change while you type; "at %" only when you leave the field (it re-sorts the rows)
        if (event.target.matches('[data-keyframe]') && event.target.dataset.key !== 'at') this.onPanelChange(event);
      });
    },
    /** A paste into a slide text that brings a picture file (a screenshot) or only another file (a PDF): the typing ends and the picture is placed freely,
        or nothing is pasted; the editor's own paste does not run again. True when it took the paste. */
    pasteFileInText(event) {
      const data = event.clipboardData;
      const { image, otherFiles } = editorTools.pasteKinds(data ? Array.from(data.files || []) : [], data ? data.getData('text/plain') : '');
      if (!image && !otherFiles) return false;
      event.stopPropagation();
      if (otherFiles) { showToast(ui('editor.pasteFileKind')); return true; }
      const active = document.activeElement;
      if (active && active.isContentEditable && this.scene && this.scene.contains(active)) { this.finishTyping(); active.blur(); }
      editorTools.pastePicture(image);
      return true;
    },
    /** Tab from outside the slide landed in one of its texts: the slide is one stop, its first element (Shift+Tab: its last) is selected
        and no typing starts (Enter or a double-click does that). True when it did. */
    tabbedIntoText(event) {
      const text = event.target, tab = this.tabbed;
      if (!tab || performance.now() - tab.at > 300 || !text.isContentEditable || !this.scene || !this.scene.contains(text) || editor.element.querySelector('.editor-canvas').contains(event.relatedTarget)) return false;
      this.tabbed = null;
      const list = editorTools.selectableElements(), pick = tab.back ? list[list.length - 1] : list[0];
      text.blur();
      if (pick) this.selectElement(pick);
      editor.keyTravel = true;
      editor.focusRegion(0, true);
      return true;
    },
    /** A key in a text of the slide: Enter finishes the text (or makes the next point), Shift+Enter a new line, Tab and Backspace act on points, Ctrl+B/I/U format. */
    onTypingKey(event) {
      if (!event.target.isContentEditable || event.isComposing || event.keyCode === 229) return;   // typing with an input method: leave it alone
      if (editorGrid.onTableKey(event)) return;   // (a table cell: Enter and the arrows go to the next cell)
      if (event.key === 'Tab' && !event.ctrlKey && !event.altKey && !event.metaKey && this.indentPoint(event)) return;   // (a point of a list: Tab makes it a sub-point, Shift+Tab takes it out)
      if (event.key === 'Tab' && !event.target.closest('table.data-table') && editorTools.onKey(event)) return;   // (Tab in a slide text: on to the next element)
      if (event.key === 'Backspace' && event.target.closest('li') && !event.target.closest('li').textContent.trim() && !event.target.closest('table') && !event.target.closest('li').querySelector('li')) { this.removeEmptyPoint(event); return; }
      if (event.key === 'Enter' && !event.shiftKey) { this.enterInText(event); return; }
      const key = event.key.toLowerCase();
      if ((event.ctrlKey || event.metaKey) && ['b', 'i', 'u'].includes(key)) {   // the browser's own formatting would add tags the editor does not know
        event.preventDefault();
        this.formatSelection(key);
      }
    },
    /** Backspace in an empty point: it goes, and the cursor is at the end of the point above. */
    removeEmptyPoint(event) {
      event.preventDefault();
      const point = event.target.closest('li'), hadAbove = !!point.previousElementSibling;
      event.target.blur();
      if (point.isConnected) this.removePoint(point);   // (a fresh point already went when the focus left)
      const above = hadAbove && this.selected;   // (the point above, selected by removePoint; the slide was drawn again)
      const text = above && above.matches('li') && (above.matches('[contenteditable="true"]') ? above : above.querySelector('[contenteditable="true"]'));
      if (text) { text.focus(); document.getSelection().selectAllChildren(text); document.getSelection().collapseToEnd(); }
    },
    /** Enter in a text: the typing ends; in a point of a list the next point is made (on an empty point the list ends, as in any writing app). */
    enterInText(event) {
      event.preventDefault();
      const point = event.target.closest('li'), text = event.target;
      event.target.blur();
      if (!point || point.closest('table') || !point.isConnected || point.querySelector('li') || (text !== point && text.parentElement !== point)) return;   // (a chart of nested points: Enter just ends the typing)
      if (!point.textContent.trim()) { this.removePoint(point); return; }
      const next = point.nextElementSibling, sample = next && next.matches('li') ? [next, ...next.querySelectorAll('[contenteditable="true"]')].find(part => part.isContentEditable && part.matches('[data-sample], .is-sample-text')) : null;
      if (sample) { sample.focus(); return; }   // (an example line still waits below: Enter goes into it, and typing replaces it, instead of adding a point)
      this.newPointAfter(point, text.tagName);
    },

    /* ---- Showing the slide ---- */
    /** The page's decimal and thousands marks (data-decimal, data-thousands on #deck) and language follow the editor's copy of the deck, so charts are drawn the way the file says (also after Undo). */
    syncDecimal() {
      if (!editor.model) return;   // (the editor was never opened: the page already shows the file's own marks; Settings' projector check makes still copies then)
      const live = document.getElementById('deck');
      ['data-decimal', 'data-thousands'].forEach(name => {   // (and the thousands mark of "1 234,5")
        const own = editor.model.getElementById('deck').getAttribute(name);
        if (live && (live.getAttribute(name) || '') !== (own || '')) { if (own) live.setAttribute(name, own); else live.removeAttribute(name); }
      });
      const lang = editor.model.documentElement.getAttribute('lang');   // the language of the slides too (numbers, hyphens), when the page shows the original
      if (lang && !deckLanguages.code && root.getAttribute('lang') !== lang) { root.setAttribute('lang', lang); deckLanguages.originalCode = lang.toLowerCase(); }
    },
    /** The example logo's "Your logo" in the slide language (only the canvas copy: the file keeps the stock picture). */
    translateLogoHint(logo) {
      const image = logo.querySelector('img[data-asset="img/logo-placeholder.svg"]'), word = image && editor.sampleWord('Your logo', editorLanguages.originalCode());
      const src = image && image.getAttribute('src') || '', svg = word && /^data:image\/svg\+xml;base64,/.test(src) ? new TextDecoder().decode(Uint8Array.from(atob(src.split(',')[1]), c => c.charCodeAt(0))) : '';
      if (svg.includes('>Your logo<')) image.setAttribute('src', 'data:image/svg+xml,' + encodeURIComponent(svg.replace('>Your logo<', '>' + escapeHtml(word) + '<')));
    },
    /** A still copy of a model slide for this page: files put in place, QR codes and charts drawn. */
    stillCopyOf(modelScene, assets, step) {
      this.syncDecimal();
      const copy = document.importNode(modelScene, true);
      copy.classList.add('is-active');
      editorLanguages.showInCopy(copy);   // (the language shown in the editor)
      copy.querySelectorAll('[id]').forEach(element => element.removeAttribute('id'));
      resolveAssets(copy, assets);
      copy.querySelectorAll('.qr-code').forEach(element => runSafely('QR code', () => drawQrCode(element)));
      copy.querySelectorAll('.chart').forEach(figure => runSafely('chart', () => drawChart(figure)));
      slideComponents.prepareStill(copy, step);   // (videos still, break timers filled in, the state at click `step` — 0 before the first click, none: the end state)
      copy.inert = true;
      return copy;
    },
    /** A slide's number as when presenting: main slides 1, 2, 3 …, backup slides B1, B2 …; counted in the model. */
    numberTextOf(modelScene) {
      const backup = modelScene.hasAttribute('data-backup');
      const before = editor.modelScenes().slice(0, editor.modelScenes().indexOf(modelScene) + 1).filter(other => other.hasAttribute('data-backup') === backup).length;
      return backup ? ui('slides.backupNumber', { number: before }) : String(before);
    },
    /** The layer over the slide: the selection (8 resize handles, a turn handle, a move grip), the guides, a readout while dragging,
        the line where a dragged block will go in the layout, and the dashed box where it lands when it is pulled out (placed freely). */
    makeOverlay() {
      const overlay = document.createElement('div');
      overlay.className = 'editor-overlay';
      const handles = RESIZE_HANDLES.map(dir => '<span class="editor-handle' + (dir === 'e' ? ' editor-resize' : dir === 'se' ? ' editor-resize-corner' : '') + '" data-dir="' + dir + '" data-ui-title="' + (dir.length === 2 ? 'editor.dragToResizeCorner' : 'editor.dragToResize') + '"></span>').join('');
      overlay.innerHTML = '<div class="editor-selection" hidden><span class="editor-move" data-ui-title="editor.dragToMove"></span>' + handles + '<span class="editor-rotate" data-ui-title="editor.dragToRotate"></span></div>' +
        '<div class="editor-guide is-vertical" hidden></div><div class="editor-guide is-horizontal" hidden></div>' +
        '<div class="editor-readout" hidden></div><div class="editor-insert-line" hidden></div><div class="editor-drop-box" hidden></div>';
      applyInterfaceTexts(overlay);
      return overlay;
    },
    /** Draws `modelScene` on the canvas as an editable copy, keeping the selection and a Shift+click group when it is the same slide. */
    render(modelScene) {
      const stageElement = this.stageElement;
      // a Shift+click group survives a redraw of the same slide (e.g. after "Place freely"): kept by its paths
      const sameSlide = this.scene && modelScene && this.scene.getAttribute('data-name') === modelScene.getAttribute('data-name');
      const groupPaths = this.groupPathsToRestore || (sameSlide ? editorTools.group.filter(item => this.scene.contains(item)).map(item => this.pathOf(item)) : []);   // (Undo hands back its own)
      this.groupPathsToRestore = null;
      stageElement.innerHTML = '';
      stageElement.setAttribute('lang', editorLanguages.code() || editorLanguages.originalCode());   // (the slide in the deck's language, not the editor's English: hyphenation and spell check)
      this.scene = null;
      editorTools.leavePlaying();   // a redraw shows the still slide again
      editorTools.cancelCrop();   // (crop mode ends with the slide it was on)
      editorLayers.stopPreview();
      if (!modelScene) return;
      const assets = editor.modelAssets();
      const logo = editor.modelStage().querySelector(':scope > .logo');
      if (logo) { const logoCopy = document.importNode(logo, true); resolveAssets(logoCopy, assets); this.translateLogoHint(logoCopy); stageElement.appendChild(logoCopy); }
      stageElement.dataset.slide = modelScene.getAttribute('data-name');
      markHideLogo(stageElement, modelScene);
      const scene = this.scene = document.importNode(modelScene, true);
      scene.classList.add('is-active');
      runSafely('language', () => editorLanguages.showOnCanvas(scene));   // another language shown: its texts, each original kept until cleanCopy
      slideFooter.apply(scene, this.numberTextOf(modelScene), editor.model.getElementById('deck'));   // (canvas only: cleanCopy takes it away)
      resolveAssets(scene, assets);
      scene.querySelectorAll('.qr-code').forEach(element => runSafely('QR code', () => drawQrCode(element)));
      this.syncDecimal();
      scene.querySelectorAll('.chart').forEach(figure => runSafely('chart', () => drawChart(figure)));
      scene.querySelectorAll('video').forEach(video => {   // the property only: the file keeps its attributes
        video.muted = true; video.pause();
        if (!video.hasAttribute('poster')) video.addEventListener('loadeddata', () => { video.currentTime = .1; }, { once: true });   // a poster: its first picture, not a black start
      });
      stageElement.appendChild(scene);
      fitHeroTitles(scene);   // (a cover title at the size it shows when presenting)
      this.makeTextsEditable(scene);
      runSafely('example text', () => this.markSampleTexts(scene));
      runSafely('effect drawings', () => editorFxDrawings.show(scene, modelScene, assets));   // (before the paths below are looked up: they count the drawings)
      runSafely('list columns', () => listColumns(scene));   // (a long list in columns, as when presenting)
      editorTools.group = groupPaths.map(path => this.elementAtPath(path)).filter(Boolean);
      if (editorTools.group.length < 2) editorTools.group = [];
      const overlay = this.makeOverlay();
      stageElement.appendChild(overlay);
      this.drawUserGuides(overlay);
      if (this.selectedPath) {
        this.selected = this.elementAtPath(this.selectedPath);
        if (this.selected) this.selected.classList.add('is-editor-selected');
      }
      // a new selection outside the group (a duplicate, a paste) ends it: Delete and the arrows then act on what you see selected
      if (editorTools.group.length && !editorTools.group.includes(this.selected)) editorTools.group = [];
      this.fit();
      this.drawSelection();
      if (this.zoom > 1 && this.selected) this.scrollToSelection();   // zoomed in: never out of sight
    },
