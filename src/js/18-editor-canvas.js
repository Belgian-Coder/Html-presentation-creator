//@ Section 18: ANIMATION_PRESETS, editorFxDrawings, and the start of `editorCanvas`: showing the slide, writing the canvas back.
//@ uses: editor, editorTools, runSafely, stage, CONFIG, editorLanguages, resolveAssets, editorLayers (from 17-editor-core, 19-tools-animations, 03-helpers, 02-state, 01-config, 17-editor-languages)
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

  /** Ready-made animations; choosing one copies it into the ANIMATIONS block, where it can be changed. */
  const ANIMATION_PRESETS = {
    'pop-in': { trigger: 'slide', duration: 650, delay: 300, easing: 'elastic', repeat: 1, alternate: false, keyframes: [{ at: 0, opacity: 0, scale: 0.6 }, { at: 100, opacity: 1, scale: 1 }] },
    'fade-out': { trigger: 'click', duration: 600, delay: 0, easing: 'ease-in', repeat: 1, alternate: false, keyframes: [{ at: 0, opacity: 1 }, { at: 100, opacity: 0 }] },
    'sink-out': { trigger: 'click', duration: 700, delay: 0, easing: 'ease-in', repeat: 1, alternate: false, keyframes: [{ at: 0, opacity: 1, y: 0 }, { at: 100, opacity: 0, y: 60 }] },
    'zoom-out': { trigger: 'click', duration: 600, delay: 0, easing: 'ease-in', repeat: 1, alternate: false, keyframes: [{ at: 0, opacity: 1, scale: 1 }, { at: 100, opacity: 0, scale: 0.6 }] },
    'wobble': { trigger: 'click', duration: 800, delay: 0, easing: 'ease-in-out', repeat: 1, alternate: false, keyframes: [{ at: 0, rotate: 0 }, { at: 25, rotate: -6 }, { at: 50, rotate: 5 }, { at: 75, rotate: -3 }, { at: 100, rotate: 0 }] },
    'fade-in': { trigger: 'slide', duration: 800, delay: 300, easing: 'ease-out', repeat: 1, alternate: false, keyframes: [{ at: 0, opacity: 0 }, { at: 100, opacity: 1 }] },
    'rise': { trigger: 'slide', duration: 800, delay: 300, easing: 'ease-out', repeat: 1, alternate: false, keyframes: [{ at: 0, opacity: 0, y: 40 }, { at: 100, opacity: 1, y: 0 }] },
    'zoom-in': { trigger: 'slide', duration: 900, delay: 300, easing: 'elastic', repeat: 1, alternate: false, keyframes: [{ at: 0, opacity: 0, scale: 0.5 }, { at: 100, opacity: 1, scale: 1 }] },
    'slide-from-left': { trigger: 'slide', duration: 800, delay: 300, easing: 'ease-out', repeat: 1, alternate: false, keyframes: [{ at: 0, opacity: 0, x: -240 }, { at: 100, opacity: 1, x: 0 }] },
    'slide-from-right': { trigger: 'slide', duration: 800, delay: 300, easing: 'ease-out', repeat: 1, alternate: false, keyframes: [{ at: 0, opacity: 0, x: 240 }, { at: 100, opacity: 1, x: 0 }] },
    'spin-in': { trigger: 'slide', duration: 1000, delay: 300, easing: 'ease-out', repeat: 1, alternate: false, keyframes: [{ at: 0, opacity: 0, scale: 0.3, rotate: -180 }, { at: 100, opacity: 1, scale: 1, rotate: 0 }] },
    'bounce-in': { trigger: 'slide', duration: 1100, delay: 300, easing: 'ease-out', repeat: 1, alternate: false, keyframes: [{ at: 0, opacity: 0, y: -160 }, { at: 60, opacity: 1, y: 14 }, { at: 80, y: -6 }, { at: 100, y: 0 }] },
    'blur-in': { trigger: 'slide', duration: 900, delay: 300, easing: 'ease-out', repeat: 1, alternate: false, keyframes: [{ at: 0, opacity: 0, blur: 18 }, { at: 100, opacity: 1, blur: 0 }] },
    'pulse': { trigger: 'slide', duration: 1400, delay: 0, easing: 'ease-in-out', repeat: 'infinite', alternate: false, keyframes: [{ at: 0, scale: 1 }, { at: 50, scale: 1.06 }, { at: 100, scale: 1 }] },
    // orbit: a small circle around where it is, over and over · rock: tilts to and fro · blink: fades out a little and back
    'orbit': { trigger: 'slide', duration: 3200, delay: 0, easing: 'linear', repeat: 'infinite', alternate: false, keyframes: [{ at: 0, x: 0, y: 0 }, { at: 13, x: 17, y: 7 }, { at: 25, x: 24, y: 24 }, { at: 38, x: 17, y: 41 }, { at: 50, x: 0, y: 48 }, { at: 63, x: -17, y: 41 }, { at: 75, x: -24, y: 24 }, { at: 88, x: -17, y: 7 }, { at: 100, x: 0, y: 0 }] },
    'rock': { trigger: 'slide', duration: 2400, delay: 0, easing: 'ease-in-out', repeat: 'infinite', alternate: false, keyframes: [{ at: 0, rotate: 0 }, { at: 25, rotate: -6 }, { at: 75, rotate: 6 }, { at: 100, rotate: 0 }] },
    'blink': { trigger: 'slide', duration: 1600, delay: 0, easing: 'ease-in-out', repeat: 'infinite', alternate: false, keyframes: [{ at: 0, opacity: 1 }, { at: 50, opacity: 0.25 }, { at: 100, opacity: 1 }] },
    'float': { trigger: 'slide', duration: 3000, delay: 0, easing: 'ease-in-out', repeat: 'infinite', alternate: false, keyframes: [{ at: 0, y: 0 }, { at: 50, y: -14 }, { at: 100, y: 0 }] },
    'grow-right': { trigger: 'slide', duration: 900, delay: 300, easing: 'ease-out', repeat: 1, alternate: false, origin: 'left center', keyframes: [{ at: 0, opacity: 0, scaleX: 0 }, { at: 30, opacity: 1, scaleX: 0.3 }, { at: 100, opacity: 1, scaleX: 1 }] },   // out of its left side
    'swing': { trigger: 'slide', duration: 1400, delay: 300, easing: 'ease-in-out', repeat: 1, alternate: false, origin: 'center top', keyframes: [{ at: 0, rotate: 0 }, { at: 20, rotate: 14 }, { at: 40, rotate: -10 }, { at: 60, rotate: 6 }, { at: 80, rotate: -3 }, { at: 100, rotate: 0 }] },   // hanging from its top
    'flash': { trigger: 'slide', duration: 900, delay: 300, easing: 'ease-in-out', repeat: 1, alternate: false, keyframes: [{ at: 0, brightness: 1 }, { at: 25, brightness: 2.2 }, { at: 50, brightness: 1 }, { at: 75, brightness: 2.2 }, { at: 100, brightness: 1 }] },   // lights up twice
    'unfold': { trigger: 'slide', duration: 800, delay: 300, easing: 'ease-out', repeat: 1, alternate: false, origin: 'center top', keyframes: [{ at: 0, opacity: 0, scaleY: 0 }, { at: 40, opacity: 1, scaleY: 0.4 }, { at: 100, opacity: 1, scaleY: 1 }] },   // folds open from its top
    'swing-in': { trigger: 'slide', duration: 1100, delay: 300, easing: 'ease-out', repeat: 1, alternate: false, origin: 'center top', keyframes: [{ at: 0, opacity: 0, rotate: -40 }, { at: 40, opacity: 1, rotate: 18 }, { at: 65, rotate: -8 }, { at: 85, rotate: 3 }, { at: 100, opacity: 1, rotate: 0 }] },
    'heartbeat': { trigger: 'slide', duration: 1300, delay: 0, easing: 'ease-in-out', repeat: 'infinite', alternate: false, keyframes: [{ at: 0, scale: 1 }, { at: 14, scale: 1.14 }, { at: 28, scale: 1 }, { at: 42, scale: 1.1 }, { at: 70, scale: 1 }, { at: 100, scale: 1 }] },
    'tada': { trigger: 'click', duration: 1000, delay: 0, easing: 'ease-in-out', repeat: 1, alternate: false, keyframes: [{ at: 0, scale: 1, rotate: 0 }, { at: 10, scale: 0.9, rotate: -3 }, { at: 30, scale: 1.1, rotate: 3 }, { at: 50, scale: 1.1, rotate: -3 }, { at: 70, scale: 1.1, rotate: 3 }, { at: 90, scale: 1.1, rotate: -3 }, { at: 100, scale: 1, rotate: 0 }] },
    'glow': { trigger: 'slide', duration: 2200, delay: 0, easing: 'ease-in-out', repeat: 'infinite', alternate: false, keyframes: [{ at: 0, brightness: 1 }, { at: 50, brightness: 1.6 }, { at: 100, brightness: 1 }] },
    'slide-out-left': { trigger: 'click', duration: 700, delay: 0, easing: 'ease-in', repeat: 1, alternate: false, keyframes: [{ at: 0, opacity: 1, x: 0 }, { at: 100, opacity: 0, x: -240 }] },
    'slide-out-right': { trigger: 'click', duration: 700, delay: 0, easing: 'ease-in', repeat: 1, alternate: false, keyframes: [{ at: 0, opacity: 1, x: 0 }, { at: 100, opacity: 0, x: 240 }] },
    'blur-out': { trigger: 'click', duration: 800, delay: 0, easing: 'ease-in', repeat: 1, alternate: false, keyframes: [{ at: 0, opacity: 1, blur: 0 }, { at: 100, opacity: 0, blur: 18 }] },
    'shrink-out': { trigger: 'click', duration: 700, delay: 0, easing: 'ease-in', repeat: 1, alternate: false, keyframes: [{ at: 0, opacity: 1, scale: 1, rotate: 0 }, { at: 100, opacity: 0, scale: 0.1, rotate: 90 }] },
    'jelly': { trigger: 'slide', duration: 900, delay: 300, easing: 'ease-out', repeat: 1, alternate: false, keyframes: [{ at: 0, scaleX: 1, scaleY: 1 }, { at: 30, scaleX: 1.25, scaleY: 0.75 }, { at: 45, scaleX: 0.78, scaleY: 1.22 }, { at: 60, scaleX: 1.12, scaleY: 0.88 }, { at: 78, scaleX: 0.96, scaleY: 1.04 }, { at: 100, scaleX: 1, scaleY: 1 }] },   // squash and stretch
    'drop-in': { trigger: 'slide', duration: 800, delay: 300, easing: 'ease-out', repeat: 1, alternate: false, keyframes: [{ at: 0, opacity: 0, y: -60 }, { at: 100, opacity: 1, y: 0 }] },
    'roll-in': { trigger: 'slide', duration: 900, delay: 300, easing: 'ease-out', repeat: 1, alternate: false, keyframes: [{ at: 0, opacity: 0, x: -240, rotate: -120 }, { at: 100, opacity: 1, x: 0, rotate: 0 }] },
    'stretch-in': { trigger: 'slide', duration: 700, delay: 300, easing: 'ease-out', repeat: 1, alternate: false, keyframes: [{ at: 0, opacity: 0, scaleX: 0 }, { at: 60, opacity: 1, scaleX: 1.08 }, { at: 100, opacity: 1, scaleX: 1 }] },
    'nod': { trigger: 'click', duration: 700, delay: 0, easing: 'ease-in-out', repeat: 1, alternate: false, keyframes: [{ at: 0, rotate: 0 }, { at: 25, rotate: -7 }, { at: 50, rotate: 6 }, { at: 75, rotate: -3 }, { at: 100, rotate: 0 }] },
    'spin-forever': { trigger: 'slide', duration: 2400, delay: 0, easing: 'linear', repeat: 'infinite', alternate: false, keyframes: [{ at: 0, rotate: 0 }, { at: 100, rotate: 360 }] },   // a loader: turns slowly, again and again
    'spin': { trigger: 'click', duration: 900, delay: 0, easing: 'ease-in-out', repeat: 1, alternate: false, keyframes: [{ at: 0, rotate: 0 }, { at: 100, rotate: 360 }] },
    'rise-out': { trigger: 'click', duration: 700, delay: 0, easing: 'ease-in', repeat: 1, alternate: false, keyframes: [{ at: 0, opacity: 1, y: 0 }, { at: 100, opacity: 0, y: -60 }] },
    'spin-out': { trigger: 'click', duration: 800, delay: 0, easing: 'ease-in', repeat: 1, alternate: false, keyframes: [{ at: 0, opacity: 1, scale: 1, rotate: 0 }, { at: 100, opacity: 0, scale: 0.4, rotate: 270 }] },
    'land-in': { trigger: 'slide', duration: 650, delay: 300, easing: 'ease-out', repeat: 1, alternate: false, keyframes: [{ at: 0, opacity: 0, scale: 1.8 }, { at: 70, opacity: 1, scale: 0.96 }, { at: 100, opacity: 1, scale: 1 }] },   // comes down onto the slide from big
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
  function cssToken(name, fallback) { return getComputedStyle(root).getPropertyValue(name).trim() || fallback; }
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
      easing: { elastic: cssToken('--ease-elastic', 'ease-out'), 'ease-out': cssToken('--ease-out', 'ease-out') }[definition.easing] || definition.easing || 'ease-out',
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

    setUp(editorElement) {
      this.stageElement = editorElement.querySelector('.editor-stage');
      const canvas = editorElement.querySelector('.editor-canvas');
      canvas.addEventListener('pointerdown', event => this.onPointerDown(event));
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
      canvas.addEventListener('focusin', event => {   // Tab to the next cell of a table: that cell is selected too (the Table buttons act there)
        const cell = event.target.closest && event.target.closest('table.data-table :is(td, th)');
        if (cell && cell.isContentEditable && cell !== this.selected && this.scene && this.scene.contains(cell)) this.selectElement(cell);
        const text = event.target;   // example text: all of it is selected, so the first typing replaces it (a second click puts a normal caret)
        if (text.isContentEditable && text.matches('[data-sample], .is-sample-text')) setTimeout(() => { if (document.activeElement === text) document.getSelection().selectAllChildren(text); });
      });
      canvas.addEventListener('paste', event => {   // only plain text comes in
        if (!event.target.closest || !event.target.closest('[contenteditable="true"]')) return;
        event.preventDefault();
        if (editorGrid.pasteIntoTable(event)) return;   // (cells from Excel into a table: the grid fills from this cell)
        const text = (event.clipboardData || window.clipboardData).getData('text/plain').replace(/\s*\r?\n\s*/g, ' ');   // one line: a new paragraph would break the layout
        if (text.length > 2000) showToast(ui('editor.pasteCut'));   // (as for a slide: the first 2,000 characters)
        document.execCommand('insertText', false, text.slice(0, 2000));
      });
      canvas.addEventListener('keydown', event => {   // Enter finishes the text; Shift+Enter makes a new line
        if (!event.target.isContentEditable || event.isComposing || event.keyCode === 229) return;   // typing with an input method: leave it alone
        if (editorGrid.onTableKey(event)) return;   // (a table cell: Enter and the arrows go to the next cell)
        if (event.key === 'Tab' && !event.target.closest('table.data-table') && editorTools.onKey(event)) return;   // (Tab in a slide text: on to the next element)
        if (event.key === 'Backspace' && event.target.closest('li') && !event.target.closest('li').textContent.trim() && !event.target.closest('table') && !event.target.closest('li').querySelector('li')) {   // (Backspace in an empty point: it goes, the cursor is at the end of the point above)
          event.preventDefault();
          const point = event.target.closest('li'), hadAbove = !!point.previousElementSibling;
          event.target.blur();
          if (point.isConnected) this.removePoint(point);   // (a fresh point already went when the focus left)
          const above = hadAbove && this.selected;   // (the point above, selected by removePoint; the slide was drawn again)
          const text = above && above.matches('li') && (above.matches('[contenteditable="true"]') ? above : above.querySelector('[contenteditable="true"]'));
          if (text) { text.focus(); document.getSelection().selectAllChildren(text); document.getSelection().collapseToEnd(); }
          return;
        }
        if (event.key === 'Enter' && !event.shiftKey) {
          event.preventDefault();
          const point = event.target.closest('li'), text = event.target;
          event.target.blur();
          if (!point || point.closest('table') || !point.isConnected || point.querySelector('li') || (text !== point && text.parentElement !== point)) return;   // (a chart of nested points: Enter just ends the typing)
          if (!point.textContent.trim()) { this.removePoint(point); return; }   // (Enter on an empty point ends the list, as in any writing app)
          this.newPointAfter(point, text.tagName);   // (a list: Enter makes the next point)
          return;
        }
        const key = event.key.toLowerCase();
        if ((event.ctrlKey || event.metaKey) && ['b', 'i', 'u'].includes(key)) {   // the browser's own formatting would add tags the editor does not know
          event.preventDefault();
          if (key === 'b') this.formatSelection('b');
          if (key === 'i') this.formatSelection('i');
          if (key === 'u') this.formatSelection('u');
        }
      });
      // the format buttons must not take the text selection away when they are pressed
      editorElement.querySelector('.editor-panel-body').addEventListener('mousedown', event => {
        if (event.target.closest('[data-action="bold"], [data-action="accent"], [data-action="plain"]')) event.preventDefault();
      });
      editorElement.querySelector('.editor-panel-body').addEventListener('focusin', () => { this.recordedInput = null; });   // a new field: a new undo step
      window.addEventListener('resize', () => {
        if (!editor.isOpen()) return;
        this.fit();
        if (!editor.element.querySelector('.editor-dialog').hidden) scaleThumbnails(editor.element.querySelector('.editor-template-grid'));
      });
      editorElement.querySelector('.editor-panel-body').addEventListener('input', event => {
        // keyframe values change while you type; "at %" only when you leave the field (it re-sorts the rows)
        if (event.target.matches('[data-keyframe]') && event.target.dataset.key !== 'at') this.onPanelChange(event);
      });
    },

    /* ---- Showing the slide ---- */
    /** A still copy of a model slide for this page: files put in place, QR codes and charts drawn. */
    stillCopyOf(modelScene, assets, step) {
      const copy = document.importNode(modelScene, true);
      copy.classList.add('is-active');
      editorLanguages.showInCopy(copy);   // (the language shown in the editor, round 25A)
      copy.querySelectorAll('[id]').forEach(element => element.removeAttribute('id'));
      resolveAssets(copy, assets);
      copy.querySelectorAll('.qr-code').forEach(element => runSafely('QR code', () => drawQrCode(element)));
      copy.querySelectorAll('.chart').forEach(figure => runSafely('chart', () => drawChart(figure)));
      slideComponents.prepareStill(copy, step);   // (videos still, break timers filled in, the state at click `step` — 0 before the first click, none: the end state)
      copy.inert = true;
      return copy;
    },
    render(modelScene) {
      const stageElement = this.stageElement;
      // a Shift+click group survives a redraw of the same slide (e.g. after "Place freely"): kept by its paths
      const sameSlide = this.scene && modelScene && this.scene.getAttribute('data-name') === modelScene.getAttribute('data-name');
      const groupPaths = sameSlide ? editorTools.group.filter(item => this.scene.contains(item)).map(item => this.pathOf(item)) : [];
      stageElement.innerHTML = '';
      this.scene = null;
      editorTools.leavePlaying();   // a redraw shows the still slide again
      editorTools.cancelCrop();   // (crop mode ends with the slide it was on)
      editorLayers.stopPreview();
      if (!modelScene) return;
      const assets = editor.modelAssets();
      const logo = editor.modelStage().querySelector(':scope > .logo');
      if (logo) { const logoCopy = document.importNode(logo, true); resolveAssets(logoCopy, assets); stageElement.appendChild(logoCopy); }
      stageElement.dataset.slide = modelScene.getAttribute('data-name');
      const scene = this.scene = document.importNode(modelScene, true);
      scene.classList.add('is-active');
      runSafely('language', () => editorLanguages.showOnCanvas(scene));   // another language shown: its texts, each original kept until cleanCopy (round 25A)
      // (canvas only: cleanCopy takes it away) its number as when presenting: main slides 1, 2, 3 …, backup slides B1, B2 …
      const before = editor.modelScenes().slice(0, editor.modelScenes().indexOf(modelScene) + 1).filter(other => other.hasAttribute('data-backup') === modelScene.hasAttribute('data-backup')).length;
      slideFooter.apply(scene, modelScene.hasAttribute('data-backup') ? ui('slides.backupNumber', { number: before }) : String(before), editor.model.getElementById('deck'));
      resolveAssets(scene, assets);
      scene.querySelectorAll('.qr-code').forEach(element => runSafely('QR code', () => drawQrCode(element)));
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
      editorTools.group = groupPaths.map(path => this.elementAtPath(path)).filter(Boolean);
      if (editorTools.group.length < 2) editorTools.group = [];
      const overlay = document.createElement('div');
      overlay.className = 'editor-overlay';
      // the selection: 8 resize handles (the right one and the bottom right one keep their old class names), a round turn
      // handle above it, a move grip below it; a readout (x, y / width × height) while dragging; the line where a dragged
      // block will go in the layout, and the dashed box where it lands when it is pulled out (placed freely)
      const handles = RESIZE_HANDLES.map(dir => '<span class="editor-handle' + (dir === 'e' ? ' editor-resize' : dir === 'se' ? ' editor-resize-corner' : '') + '" data-dir="' + dir + '" data-ui-title="' + (dir.length === 2 ? 'editor.dragToResizeCorner' : 'editor.dragToResize') + '"></span>').join('');
      overlay.innerHTML = '<div class="editor-selection" hidden><span class="editor-move" data-ui-title="editor.dragToMove"></span>' + handles + '<span class="editor-rotate" data-ui-title="editor.dragToRotate"></span></div>' +
        '<div class="editor-guide is-vertical" hidden></div><div class="editor-guide is-horizontal" hidden></div>' +
        '<div class="editor-readout" hidden></div><div class="editor-insert-line" hidden></div><div class="editor-drop-box" hidden></div>';
      applyInterfaceTexts(overlay);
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
    /** Scrolls the zoomed canvas (only the canvas, never the slide inside it) so the selection is in view. */
    scrollToSelection() {
      const area = this.stageElement.closest('.editor-canvas-scroll');
      const view = area.getBoundingClientRect(), box = this.selected.getBoundingClientRect();
      const margin = 16;
      const along = (start, end, viewStart, viewSize) => {   // how far to scroll: 0 when it is in view already
        if (start < viewStart + margin) return start - viewStart - margin;
        if (end > viewStart + viewSize - margin) return Math.min(end - viewStart - viewSize + margin, start - viewStart - margin);
        return 0;
      };
      area.scrollLeft += along(box.left, box.right, view.left, area.clientWidth);
      area.scrollTop += along(box.top, box.bottom, view.top, area.clientHeight);
    },
    fit() {
      const box = this.stageElement.parentElement;
      const area = this.stageElement.closest('.editor-canvas-scroll');   // its outer size: the scroll bars of a zoomed slide do not count
      const scale = Math.min((area.offsetWidth - 32) / CONFIG.stage.width, (area.offsetHeight - 32) / CONFIG.stage.height);
      this.scale = Math.max(.1, scale) * this.zoom;
      box.style.width = CONFIG.stage.width * this.scale + 'px';
      box.style.height = CONFIG.stage.height * this.scale + 'px';
      this.stageElement.style.transform = 'scale(' + this.scale + ')';
      this.stageElement.style.setProperty('--editor-scale', this.scale);   // handles and readouts keep their size on screen (css/13)
      if (editorLayers.transitionPreview) editorLayers.transitionPreview.stage.style.transform = this.stageElement.style.transform;   // section 20
      editorTools.showZoom();
      this.drawSelection();
      editorCommands.placeTextBar();   // zoomed: the text bar stays above its words
    },
    /** Texts you can type in: elements with their own text and only inline formatting inside. */
    /** ⏭ After the one before: its own animation starts when the last one before it (on the slide, coming with the slide)
        has ended, as "After previous" in PowerPoint. Its Delay field gets that time (one undo step). */
    startAfterPrevious(element) {
      if (!element || !this.scene) return;
      let end = 0;
      Array.from(this.scene.querySelectorAll('.reveal, [data-animation]')).forEach(other => {
        if (other === element || other.contains(element) || element.contains(other)) return;
        if (!(other.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING)) return;   // only what comes before it
        if (other.hasAttribute('data-reveal-step') || other.closest('[data-reveal-step]')) return;   // (on a click: not with the slide)
        const own = editor.animations()[other.getAttribute('data-animation')];
        if (own && own.trigger === 'click') return;
        const timing = editorTools.timingOf(other, 'slide');
        if (Number.isFinite(timing.start + timing.length)) end = Math.max(end, timing.start + timing.length);
      });
      if (!end) { showToast(ui('editor.animNothingBefore')); return; }
      editorCommands.applySetting('element', 'data-anim-field', 'delay', String(Math.round(end / 50) * 50));
      showToast(ui('editor.animAfterPreviousDone', { seconds: (Math.round(end / 50) * 50 / 1000).toFixed(2).replace(/0$/, '') }));
    },
    /** The picture's alt text: its file name without the ending (the person can describe it better later). */
    altOfFile(file) {
      const name = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim();
      return /^(?:(?:image|images|img|dsc|dscn|pxl|photo|picture|scan|untitled|unnamed|download)[\s\d()]*|(?:img \d+ wa\d+|whatsapp image|image from \w+|untitled design|screen ?shot|schermafbeelding|bildschirmfoto|capture d.?écran|captura de pantalla)\b.*|[\s\d()]*)$/i.test(name) ? '' : name;   // (a camera or screenshot name says nothing: empty, so the check asks for a description)
    },
    /** A new block (a picture, a chart ...) or a newly chosen picture in the layout: its width, or smaller until the slide's content
        fits again (a big one pushed the texts below it off the slide). Never under a fifth: a slide with no room even then gets a
        picture placed freely, a third wide, lifted onto the slide (it can be dragged where it should go). */
    fitNewPicture(frame) {
      if (!this.scene || !frame.isConnected) return;
      if (this.isFree(frame)) { if (frame.matches('.image-frame')) this.liftFreePicture(frame); return; }
      if (!frame.matches('.image-frame, .video-frame, .qr-block, .progress-ring, .chart, svg, :has(> svg)')) return;   // (a text block only grows taller when narrower)
      const before = frame.style.width;
      for (let width = parseFloat(frame.style.width) || 50; width > 20 && this.contentOverflows(); width -= 5) frame.style.width = (width - 5) + '%';
      if (!frame.matches('.image-frame')) { if (this.contentOverflows()) frame.style.width = before; return; }
      if (!this.contentOverflows()) return;
      frame.style.width = '30%';
      this.setFree(frame, true);
      this.liftFreePicture(frame);
    },
    /** A freely placed picture: at most half the slide's height (a tall photo gets narrower), fully on the slide; over the slide's text,
        a message says how to get it out of the way. */
    liftFreePicture(frame) {
      const slide = this.boxInStage(this.scene);
      let box = this.boxInStage(frame);
      if (box.height > slide.height / 2) { frame.style.setProperty('--w', Math.round(this.freeValue(frame, '--w') * slide.height / 2 / box.height) + 'px'); box = this.boxInStage(frame); }
      const over = box.top + box.height - (slide.top + slide.height) + 40;
      if (over > 0) frame.style.setProperty('--y', Math.max(0, Math.round(this.freeValue(frame, '--y') - over)) + 'px');
      if (this.coversText(frame)) showToast(ui(editorForm.on ? 'editor.coversTextForm' : 'editor.freeCoversText'));
    },
    /** True when the element lies over one of the slide's content blocks. */
    coversText(element) {
      const box = element.getBoundingClientRect(), content = this.scene && this.scene.querySelector(':scope > .content');
      return !!content && Array.from(content.children).some(block => { const r = block.getBoundingClientRect(); return block !== element && !block.contains(element) && block.getClientRects().length && r.left < box.right && r.right > box.left && r.top < box.bottom && r.bottom > box.top; });
    },
    /** The first block of the slide's content that runs off its bottom edge (null: it fits). */
    contentOverflows() {
      const content = this.scene && this.scene.querySelector(':scope > .content');
      if (!content) return false;
      const blocks = Array.from(content.children).filter(child => child.getClientRects().length && !child.matches('.speaker-notes'));
      return blocks.find(child => child.getBoundingClientRect().bottom > this.scene.getBoundingClientRect().bottom + 2) || null;   // (2 px of rounding allowed)
    },
    /** Example text on the canvas (a layout's "Topic", Insert's "Point 3"): a dotted line under it and a tooltip, until
        you type over it (cleanCopy takes both away again: they never reach the file). */
    markSampleTexts(scene) {
      scene.querySelectorAll('*').forEach(element => {
        if (element.children.length || element.closest('.speaker-notes, svg, script, style, .editor-overlay')) return;
        if (!editorTools.isSampleElement(element)) return;
        element.classList.add('is-sample-text');
        element.setAttribute('data-editor-sample', ui('editor.sampleTextTooltip'));
      });
    },
    makeTextsEditable(scene) {
      const editable = element => { element.setAttribute('contenteditable', 'true'); element.setAttribute('spellcheck', 'true'); };
      scene.querySelectorAll('*').forEach(element => {
        // (a slide's own CSS is no text; a chart is drawn from its rows, but its caption is a text)
        if (element.closest('svg, style, script, .speaker-notes, [hidden], [data-no-edit], .chart, .count-up, [data-edit-attr], .break-timer time, .qr-code') && !element.matches('.chart > figcaption')) return;
        if (element.parentElement && element.parentElement.closest('[contenteditable="true"]')) return;   // already inside an editable text
        const textNodes = Array.from(element.childNodes).filter(node => node.nodeType === Node.TEXT_NODE && node.textContent.trim());
        const onlyInline = Array.from(element.children).every(child => INLINE_TAGS.has(child.tagName) && !child.matches('.count-up, [data-edit-attr], [data-no-edit]'));
        // an emptied text stays editable: one marked as emptied (data-empty-text: by typing, or by Check my slides), a table's
        // cell, or an empty heading, paragraph, point or caption; it shows "Type here" on the canvas
        const emptied = !textNodes.length && (element.matches('[data-empty-text], table.data-table :is(td, th), p, h1, h2, h3, h4, h5, h6, li, figcaption, blockquote')) && Array.from(element.children).every(child => child.tagName === 'BR');
        if (emptied) element.setAttribute('data-editor-empty', ui('editor.typeHere'));
        // all of its text in one formatting tag (bold, underlined, …): the text itself is typed in, so its handles and Plain stay
        const formattedWhole = !textNodes.length && !INLINE_TAGS.has(element.tagName) && element.children.length === 1 && element.children[0].matches('b, strong, i, em, u, s, sup, sub, mark') && !element.children[0].hasAttribute('class') && element.textContent.trim() !== '';
        if ((textNodes.length && onlyInline) || emptied || (formattedWhole && onlyInline)) {
          editable(element);
          element.querySelectorAll('.count-up').forEach(number => number.setAttribute('contenteditable', 'false'));   // (a counted number deeper in, e.g. in <b>: its value is set under Number)
          return;
        }
        // text next to a number or another special part (e.g. "92.2" + "%"): each loose piece of text gets its
        // own editable span on the canvas only (cleanCopy takes the spans away again)
        textNodes.forEach(node => {
          const wrap = document.createElement('span');
          wrap.setAttribute('data-editor-wrap', '');
          node.replaceWith(wrap);
          wrap.appendChild(node);
          editable(wrap);
        });
      });
    },

    /* ---- Writing the canvas back into the model ---- */
    /** The canvas copy without the editor's own marks and the drawings the script makes when it runs. */
    cleanCopy() {
      const copy = this.scene.cloneNode(true);
      copy.classList.remove('is-active');
      copy.removeAttribute('inert');
      cueAccess.strip(copy);   // (click items out of the accessibility tree while presenting: not part of the slide)
      copy.querySelectorAll('[data-editor-wrap]').forEach(wrap => wrap.replaceWith(...wrap.childNodes));   // canvas-only spans
      copy.querySelectorAll(':scope > .slide-footer').forEach(footer => footer.remove());   // the footer is written when the page opens
      // an emptied text keeps a mark in the file (data-empty-text), so it stays editable after an undo, a save or a reload; typed in: the mark goes
      copy.querySelectorAll('[contenteditable="true"]:not([data-editor-wrap]), [data-empty-text]').forEach(element => { if (element.textContent.trim()) element.removeAttribute('data-empty-text'); else element.setAttribute('data-empty-text', ''); });
      copy.querySelectorAll('[contenteditable]').forEach(element => { element.removeAttribute('contenteditable'); element.removeAttribute('spellcheck'); });
      copy.querySelectorAll('[data-editor-empty]').forEach(element => element.removeAttribute('data-editor-empty'));   // (canvas-only: "Type here")
      copy.querySelectorAll('.is-sample-text, [data-editor-sample]').forEach(element => { element.classList.remove('is-sample-text'); element.removeAttribute('data-editor-sample'); if (!element.getAttribute('class')) element.removeAttribute('class'); });   // (canvas-only marks)
      copy.querySelectorAll('br').forEach(lineBreak => { if (!lineBreak.parentElement.textContent.trim()) lineBreak.remove(); });   // left by an emptied text
      copy.classList.remove('is-visible');   // play-through classes (section 19), in case they are still there
      copy.querySelectorAll('.is-editor-selected, .is-editor-dragged, .is-revealed, .is-previewing, .is-dimmed, .is-focus-now').forEach(element => element.classList.remove('is-editor-selected', 'is-editor-dragged', 'is-revealed', 'is-previewing', 'is-dimmed', 'is-focus-now'));   // also a running ▶ Preview, Dim the rest
      copy.classList.remove('has-focus');
      copy.querySelectorAll('.chart-drawing').forEach(drawing => drawing.remove());
      copy.querySelectorAll('[data-fx-runtime]').forEach(part => part.remove());   // effects: what their script added (section 7)
      copy.querySelectorAll('.fx-live, [data-fx-adjustable]').forEach(element => { element.classList.remove('fx-live'); element.removeAttribute('data-fx-adjustable'); });
      effects.forEach(effect => (effect.canvasFlags || []).forEach(flag => copy.querySelectorAll('.' + flag).forEach(element => element.classList.remove(flag))));   // (the layout classes of canvasDrawing effects: run-time only)
      // a count-up as its end number: not one that is counting or rolling (odometer strips) while the canvas plays or is paused
      copy.querySelectorAll('.count-up').forEach(number => { const end = parseFloat(number.dataset.to); if (Number.isFinite(end)) number.textContent = countUpText(number, end); });
      copy.querySelectorAll('[data-split]').forEach(element => unsplitText(element));   // text by word: the plain text (section 7)
      copy.querySelectorAll('.qr-code').forEach(element => { element.innerHTML = ''; });
      copy.querySelectorAll(':scope > style[data-element-css]').forEach(block => { if (!copy.querySelector('[data-css="' + CSS.escape(block.getAttribute('data-element-css')) + '"]')) block.remove(); });   // its element is gone (section 20e)
      copy.querySelectorAll('[data-asset]').forEach(element => element.removeAttribute('src'));
      copy.querySelectorAll('[data-asset-poster]').forEach(element => element.removeAttribute('poster'));
      [copy].concat(Array.from(copy.querySelectorAll('[data-asset-background]'))).forEach(element => {
        element.style.removeProperty('--asset-background');   // put in by resolveAssets; the file names the asset
        if (element.getAttribute('style') === '') element.removeAttribute('style');
      });
      copy.querySelectorAll('.hero h1').forEach(title => {   // a cover title's fitted size: worked out where it shows (fitHeroTitle)
        title.style.removeProperty('--title-fit');
        title.style.removeProperty('--title-wrap');
        if (title.getAttribute('style') === '') title.removeAttribute('style');
      });
      copy.querySelectorAll('[class=""]').forEach(element => element.removeAttribute('class'));
      // Chrome types a non-breaking space at the end of a word; a normal space reads better in the file
      const walker = document.createTreeWalker(copy, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) if (walker.currentNode.nodeValue.includes('\u00a0')) walker.currentNode.nodeValue = walker.currentNode.nodeValue.replace(/\u00a0/g, ' ');
      // a title read out as one word ("IDEA", "Thank you") follows its edited letters
      copy.querySelectorAll('h1[aria-label], h2[aria-label]').forEach(title => {
        if (!title.hasAttribute('data-edit-attr') && title.textContent.trim()) title.setAttribute('aria-label', title.textContent.replace(/\s+/g, ' ').trim());
      });
      editorLanguages.restoreFromCanvas(copy);   // another language shown: what was typed is its translation, the words as written come back (round 25A)
      return copy;
    },
    writeBack() {
      clearTimeout(this.writeTimer);
      if (this.typingHero) { const hero = this.typingHero; this.typingHero = null; if (hero.isConnected) fitHeroTitle(hero); }   // (the full fit of a cover title, also when a click saves before the pause)
      if (!this.scene || !editor.selected) return;
      if (editorCode.running) { editorTools.stopPlaying(); return; }   // the canvas holds what scripts made (▶ in the Code tab): never written
      runSafely('connectors', () => editorTools.updateConnectors(this.scene));   // connected arrows follow their elements (section 19)
      const fresh = editor.model.importNode(this.cleanCopy(), true);
      editor.selected.replaceWith(fresh);
      editor.selected = fresh;
      editor.changed(fresh);
      runSafely('effect drawings', () => editorFxDrawings.show(this.scene, fresh));   // a typed value: the dial or ring follows it
    },
    /** A change made on the canvas: undo step, change, write back, redraw. */
    change(changeFunction, options) {
      this.finishTyping();
      editor.record();
      this.duplicateFrom = null;
      changeFunction();
      if (this.scene && !(options && options.keepClicks)) editorTools.closeClickGaps(this.scene);   // (a click that lost its last item goes; the later ones move up)
      this.writeBack();
      this.selectedPath = this.selected && this.scene && this.scene.contains(this.selected) ? this.pathOf(this.selected) : null;   // (an element no longer on the slide: none)
      // a duplicate remembers where its original was (smart duplicate); any other change on another element forgets it
      if (this.duplicateFrom) this.lastDuplicate = Object.assign({ slide: editor.selected && editor.selected.getAttribute('data-name'), path: String(this.selectedPath) }, this.duplicateFrom);
      else if (!this.lastDuplicate || this.lastDuplicate.path !== String(this.selectedPath)) this.lastDuplicate = null;
      if (options && options.rerender) editor.renderAll();
      else { this.drawSelection(); editor.renderSlideList(); editor.renderPanel(); }
      if (options && options.appear) this.appear(editorTools.group.length > 1 ? editorTools.group : [this.selected]);
    },
    /** A new element (Duplicate) pops in instead of jumping into place. */
    appear(elements) {
      if (!motion.reduced) elements.forEach(element => element && element.animate([{ opacity: 0, scale: .9 }, { opacity: 1, scale: 1 }], { duration: 260, easing: 'cubic-bezier(.3,1.5,.5,1)' }));
    },
    /** Delete: call before the change; the function it gives back, after the redraw, shows each element leaving as a faded copy of itself
        (made in the parent it had, so the slide's styles reach it; a copy only on the canvas: cleanCopy drops data-fx-runtime). */
    leaving(elements) {
      if (motion.reduced) return () => {};
      const ghosts = elements.map(element => {
        const ghost = element.cloneNode(true);
        if (!this.isFree(element)) Object.assign(ghost.style, { position: 'absolute', margin: '0', left: element.offsetLeft + 'px', top: element.offsetTop + 'px', width: element.offsetWidth + 'px', height: element.offsetHeight + 'px' });
        ghost.classList.remove('is-editor-selected');
        ghost.setAttribute('data-fx-runtime', '');
        ghost.setAttribute('aria-hidden', 'true');
        ghost.inert = true;
        return { ghost, parentPath: this.pathOf(element.parentElement) };
      });
      return () => ghosts.forEach(({ ghost, parentPath }) => {
        const parent = parentPath.length ? this.elementAtPath(parentPath) : this.scene;
        if (!parent) return;
        parent.appendChild(ghost);
        ghost.animate([{ opacity: 1, scale: 1 }, { opacity: 0, scale: .9 }], { duration: 180, easing: 'cubic-bezier(.5,0,.75,0)' }).onfinish = () => ghost.remove();
      });
    },
    onInput(event) {
      if (!event.target.isContentEditable) return;
      this.noteTyping(event.target);
    },
    /** Words typed into `target` of the canvas copy (on the canvas, or through a field of the form view, section 20g; null:
        the speaker notes went): one undo step until typing ends, written into the file after a short pause. */
    noteTyping(target) {
      if (!this.typingRecorded) {
        const future = editor.future;   // (record() empties it: kept for the case that nothing was typed after all)
        editor.nextLabel = ui('editor.historyTyping'); editor.record(); editor.nextLabel = null; this.typingRecorded = true;
        this.typingStep = { step: editor.history[editor.history.length - 1], future };
        // typing in the slide's heading: the slide list's name may follow it (finishTyping), when that name is still the
        // layout's or the heading's own (a name chosen in the Slide tab stays)
        const heading = this.scene && this.scene.querySelector('h1, h2'), modelHeading = editor.selected && editor.selected.querySelector('h1, h2');
        this.titleWatch = target && target !== this.scene && heading && modelHeading && (heading.contains(target) || target.contains(heading))
          ? { title: (editor.selected.getAttribute('data-title') || '').trim(), heading: modelHeading.textContent.replace(/\s+/g, ' ').trim() } : null;
      }
      editorTools.unmarkSample(target);   // (typed in: no longer the layout's example)
      this.typingHero = target && target.closest ? target.closest('.hero h1') : null;
      if (this.typingHero && !heroTitleFits(this.typingHero)) fitHeroTitle(this.typingHero);   // (a cover title gets smaller as you type when it must; the full fit comes with the pause)
      this.typingIn = (target && target.closest('[data-fit-text]')) || this.typingIn;   // Keep fitting: the text typed in (a click on another element selects that one first)
      clearTimeout(this.writeTimer);
      this.writeTimer = setTimeout(() => { this.writeBack(); editor.renderSlideList(); this.drawSelection(); }, CONFIG.editor.writeBackAfterMs);
      if (!this.typingFrame) this.typingFrame = requestAnimationFrame(() => { this.typingFrame = 0; this.drawSelection(true); editorCommands.updateStatus(true); });   // (once a frame at most; the bar and the status bar are not placed again while the box stays the same)
    },
    /** After typing in the heading: the slide's name (the slide list, the chapter bar) becomes the new heading, if the name
        was the layout's ("Title and bullet points") or the old heading itself. Part of the same undo step. */
    followHeading() {
      const watch = this.titleWatch, scene = editor.selected;
      this.titleWatch = null;
      if (editorLanguages.code()) return;   // (another language shown: the slide's name stays the original's, round 25A)
      // a new presentation (blank or a starter) is named after its first slide's title, in the same undo step
      if (watch && scene && scene === editor.modelScenes()[0] && (editor.model.title || '').trim() === ui('editor.newTitle')) {
        const first = scene.querySelector('h1, h2'), copy = first ? first.cloneNode(true) : null;
        if (copy) copy.querySelectorAll('br').forEach(lineBreak => lineBreak.replaceWith(' '));
        const name = copy ? copy.textContent.replace(/\s+/g, ' ').trim().slice(0, 80) : '';
        if (name) { editor.model.title = name; editor.changed(scene); }
      }
      if (!watch || !scene || (scene.getAttribute('data-title') || '').trim() !== watch.title) return;
      const layoutNames = editor.templateScenes().map(template => (template.getAttribute('data-title') || '').replace(/^Template: /, '').trim().toLowerCase());
      if (watch.title && watch.title !== watch.heading && !layoutNames.includes(watch.title.toLowerCase()) && watch.title !== ui('editor.blankTitle') && watch.title !== ui('editor.newTitle')) return;   // (also the first slide of a blank start)
      const heading = scene.querySelector('h1, h2'), words = heading ? heading.cloneNode(true) : null;
      if (words) words.querySelectorAll('br').forEach(lineBreak => lineBreak.replaceWith(' '));   // (a title on two lines: a space between them)
      const text = words ? words.textContent.replace(/\s+/g, ' ').trim().slice(0, 80) : '';
      if (text && text !== watch.title) {
        scene.setAttribute('data-title', text);
        if (this.scene) this.scene.setAttribute('data-title', text);   // (the canvas copy too: the next typing writes it back whole)
        editor.changed(scene);
      }
    },
    /** Enter in a point of a list: a copy of it below (Duplicate: one undo step takes it away), its text emptied and the
        cursor in it. `tag`: what was typed in, the point itself (LI) or its one wrapper (a SPAN). */
    newPointAfter(point, tag) {
      this.selectElement(point);
      editor.nextLabel = ui('editor.historyNewPoint');
      try { this.runAction('duplicate'); } finally { editor.nextLabel = null; }
      const copy = this.selected;
      if (!copy || copy === point || !copy.matches('li') || !copy.isConnected) return;
      const text = tag === 'LI' ? copy : copy.querySelector(':scope > ' + tag) || copy;
      [text, ...copy.querySelectorAll('[contenteditable="true"]')].forEach(part => { part.textContent = ''; part.setAttribute('data-editor-empty', ui('editor.typeHere')); });   // (a step's description too)
      const step = revealStepOf(point), alone = Array.from(point.parentElement.children).filter(item => revealStepOf(item) === step).length <= 2;   // (points that come together on one click: the new one comes with them)
      if (step && alone && revealStepOf(copy) === step) { this.makeRoomForClick(step + 1); copy.setAttribute('data-reveal-step', step + 1); }   // (it comes on the next click, not with the point above)
      if (!text.isContentEditable) text.setAttribute('contenteditable', 'true');
      this.writeBack();   // (the emptied copy, in the Duplicate's undo step)
      this.freshPoint = copy;
      text.focus();
    },
    /** A fresh point left empty goes. When the last undo step is the one that made it, that step goes too (Ctrl+Z would show an empty point). */
    dropFreshPoint(point) {
      const last = editor.history[editor.history.length - 1], madeIt = last && last.label === ui('editor.historyNewPoint');
      this.removePoint(point);
      if (madeIt && editor.history.length > 1) editor.history.splice(-2);   // (the new-point step and the Delete just made: the slide is as it was before both)
    },
    /** An empty point goes; the point above it (if any) is selected, so the keyboard keeps its place. */
    removePoint(point) {
      const before = point.previousElementSibling, path = before && this.pathOf(before);
      this.selectElement(point);
      this.runAction('delete');
      const above = path && this.elementAtPath(path);
      if (above) this.selectElement(above);
    },
    finishTyping() {
      if (this.typingRecorded) {
        this.writeBack();
        const typedIn = this.typingIn && this.typingIn.isConnected ? this.typingIn : this.selected;
        if (typedIn && editorTools.refit(typedIn)) this.writeBack();   // Keep fitting: the new text gets its best size (the same undo step)
        this.typingIn = null;
        this.typingRecorded = false;
        runSafely('slide name', () => this.followHeading());
        runSafely('typing step', () => this.dropIdleTypingStep());
        if (editor.element) editor.renderSlideList();
      }
      // a click number typed on the slide that left a gap closes now (after the typing is written back, which would bring it back;
      // the canvas copy too, so the next typing does not either); no undo step of its own
      if (editor.selected && editorTools.closeClickGaps(editor.selected)) { if (this.scene) editorTools.closeClickGaps(this.scene); editor.changed(editor.selected); }
    },
    /** A Typing step of a text that is back to what it was (typed and deleted, or undone by the browser's own Ctrl+Z) is
        not kept: Ctrl+Z would spend a step on nothing. Redo steps from before the typing come back with it. */
    dropIdleTypingStep() {
      const typed = this.typingStep;
      this.typingStep = null;
      if (!typed || editor.history[editor.history.length - 1] !== typed.step) return;
      const before = typed.step.children, now = editor.snapshot().children;
      if (before.length !== now.length || before.some((html, index) => html !== now[index])) return;
      editor.history.pop();
      editor.future = typed.future;
    },

