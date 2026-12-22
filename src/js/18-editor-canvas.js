//@ Section 18: ANIMATION_PRESETS, the animation and layout constants and helpers; continues in 18-editor-canvas-fx.
//@ uses: editor, deck, cssTimeMs, ui, agenda, animationEasing, segmentEasing, usedProperties, originShift, keyframeCss, sortedKeyframes (from 17-editor-core-editor, 02-state, 03-helpers, 04-texts, 07-components-agenda-morph, 07-components-motion)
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

  const INLINE_TAGS = new Set(['SPAN', 'B', 'I', 'EM', 'STRONG', 'SMALL', 'BR', 'SUP', 'SUB', 'MARK', 'CODE', 'A', 'S', 'U', 'ABBR', 'BDI', 'BDO', 'CITE', 'DEL', 'DFN', 'INS', 'KBD', 'Q', 'SAMP', 'VAR']);   // (not TIME and DATA: in the agenda layouts they are cells of their own; not WBR: it stands in web addresses, which are no text to translate)
  const INK_WHOLE_BOXES = '.image-placeholder, .image-frame, .video-frame, .card, table, figure, img, svg, video, canvas, math, .chart, .fx-webcam';   // what a free picture keeps away from as a whole box, not by its words (inkBoxesOf)
  /** The opacity (0 to 1) of a computed CSS colour `colour` ("rgba(0, 0, 0, 0)", "color(srgb 1 0 0 / 0.5)", "transparent"); 1 when it names none. */
  function cssAlpha(colour) {
    const text = String(colour || '').trim();
    if (!text || text === 'transparent') return 0;
    const slash = /\/\s*([\d.]+)(%?)\s*\)$/.exec(text);
    if (slash) return parseFloat(slash[1]) / (slash[2] ? 100 : 1);
    const legacy = /^rgba\(([^)]*)\)$/.exec(text), parts = legacy ? legacy[1].split(',') : [];
    return parts.length === 4 ? parseFloat(parts[3]) : 1;
  }
  /** True when a computed style `style` paints a box of its own (round 253): a background colour or picture, a shadow, or a frame of three or four visible sides (a card, a quiz answer, a step). One rule line or an inline mark is no box. */
  function paintsBox(style) {
    if (!style || style.display === 'inline' || style.display === 'contents' || style.visibility === 'hidden') return false;
    if ((style.backgroundImage && style.backgroundImage !== 'none') || cssAlpha(style.backgroundColor) > 0.05 || (style.boxShadow && style.boxShadow !== 'none')) return true;
    return ['Top', 'Right', 'Bottom', 'Left'].filter(side => parseFloat(style['border' + side + 'Width']) > 0 && style['border' + side + 'Style'] !== 'none' && cssAlpha(style['border' + side + 'Color']) > 0.05).length >= 3;
  }

  /** The deck's --scene-enter-delay in ms (a preset with the slide starts with the slide's own items), read once on first use: reading it at load forced a style pass before the first frame (round 250). */
  function presetEnterDelay() { if (presetEnterDelay.ms === undefined) presetEnterDelay.ms = Math.round(cssTimeMs(deck, '--scene-enter-delay')) || 0; return presetEnterDelay.ms; }
  /** Ready-made animations; choosing one copies it into the ANIMATIONS block, where it can be changed. Their easings are the deck's own (EASINGS). */
  const ANIMATION_PRESETS = {
    'pop-in': { trigger: 'slide', duration: 650, get delay() { return presetEnterDelay(); }, easing: 'elastic', repeat: 1, alternate: false, keyframes: [{ at: 0, opacity: 0, scale: 0.6 }, { at: 100, opacity: 1, scale: 1 }] },
    'fade-out': { trigger: 'click', duration: 600, delay: 0, easing: 'ease-in', repeat: 1, alternate: false, keyframes: [{ at: 0, opacity: 1 }, { at: 100, opacity: 0 }] },
    'sink-out': { trigger: 'click', duration: 700, delay: 0, easing: 'ease-in', repeat: 1, alternate: false, keyframes: [{ at: 0, opacity: 1, y: 0 }, { at: 100, opacity: 0, y: 60 }] },
    'zoom-out': { trigger: 'click', duration: 600, delay: 0, easing: 'ease-in', repeat: 1, alternate: false, keyframes: [{ at: 0, opacity: 1, scale: 1 }, { at: 100, opacity: 0, scale: 0.6 }] },
    'wobble': { trigger: 'click', duration: 800, delay: 0, easing: 'ease-in-out', repeat: 1, alternate: false, keyframes: [{ at: 0, rotate: 0 }, { at: 25, rotate: -6 }, { at: 50, rotate: 5 }, { at: 75, rotate: -3 }, { at: 100, rotate: 0 }] },
    'fade-in': { trigger: 'slide', duration: 800, get delay() { return presetEnterDelay(); }, easing: 'ease-out', repeat: 1, alternate: false, keyframes: [{ at: 0, opacity: 0 }, { at: 100, opacity: 1 }] },
    'rise': { trigger: 'slide', duration: 800, get delay() { return presetEnterDelay(); }, easing: 'ease-out', repeat: 1, alternate: false, keyframes: [{ at: 0, opacity: 0, y: 40 }, { at: 100, opacity: 1, y: 0 }] },
    'zoom-in': { trigger: 'slide', duration: 900, get delay() { return presetEnterDelay(); }, easing: 'elastic', repeat: 1, alternate: false, keyframes: [{ at: 0, opacity: 0, scale: 0.5 }, { at: 100, opacity: 1, scale: 1 }] },
    'slide-from-left': { trigger: 'slide', duration: 800, get delay() { return presetEnterDelay(); }, easing: 'ease-out', repeat: 1, alternate: false, keyframes: [{ at: 0, opacity: 0, x: -240 }, { at: 100, opacity: 1, x: 0 }] },
    'slide-from-right': { trigger: 'slide', duration: 800, get delay() { return presetEnterDelay(); }, easing: 'ease-out', repeat: 1, alternate: false, keyframes: [{ at: 0, opacity: 0, x: 240 }, { at: 100, opacity: 1, x: 0 }] },
    'spin-in': { trigger: 'slide', duration: 1000, get delay() { return presetEnterDelay(); }, easing: 'ease-out', repeat: 1, alternate: false, keyframes: [{ at: 0, opacity: 0, scale: 0.3, rotate: -180 }, { at: 100, opacity: 1, scale: 1, rotate: 0 }] },
    'bounce-in': { trigger: 'slide', duration: 1100, get delay() { return presetEnterDelay(); }, easing: 'ease-out', repeat: 1, alternate: false, keyframes: [{ at: 0, opacity: 0, y: -160 }, { at: 60, opacity: 1, y: 14 }, { at: 80, y: -6 }, { at: 100, y: 0 }] },
    'blur-in': { trigger: 'slide', duration: 900, get delay() { return presetEnterDelay(); }, easing: 'ease-out', repeat: 1, alternate: false, keyframes: [{ at: 0, opacity: 0, blur: 18 }, { at: 100, opacity: 1, blur: 0 }] },
    'pulse': { trigger: 'slide', duration: 1400, delay: 0, easing: 'ease-in-out', repeat: 'infinite', alternate: false, keyframes: [{ at: 0, scale: 1 }, { at: 50, scale: 1.06 }, { at: 100, scale: 1 }] },
    // orbit: a small circle around where it is, over and over · rock: tilts to and fro · blink: fades out a little and back
    'orbit': { trigger: 'slide', duration: 3200, delay: 0, easing: 'linear', repeat: 'infinite', alternate: false, keyframes: [{ at: 0, x: 0, y: 0 }, { at: 13, x: 17, y: 7 }, { at: 25, x: 24, y: 24 }, { at: 38, x: 17, y: 41 }, { at: 50, x: 0, y: 48 }, { at: 63, x: -17, y: 41 }, { at: 75, x: -24, y: 24 }, { at: 88, x: -17, y: 7 }, { at: 100, x: 0, y: 0 }] },
    'rock': { trigger: 'slide', duration: 2400, delay: 0, easing: 'ease-in-out', repeat: 'infinite', alternate: false, keyframes: [{ at: 0, rotate: 0 }, { at: 25, rotate: -6 }, { at: 75, rotate: 6 }, { at: 100, rotate: 0 }] },
    'blink': { trigger: 'slide', duration: 1600, delay: 0, easing: 'ease-in-out', repeat: 'infinite', alternate: false, keyframes: [{ at: 0, opacity: 1 }, { at: 50, opacity: 0.25 }, { at: 100, opacity: 1 }] },
    'float': { trigger: 'slide', duration: 3000, delay: 0, easing: 'ease-in-out', repeat: 'infinite', alternate: false, keyframes: [{ at: 0, y: 0 }, { at: 50, y: -14 }, { at: 100, y: 0 }] },
    'grow-right': { trigger: 'slide', duration: 900, get delay() { return presetEnterDelay(); }, easing: 'ease-out', repeat: 1, alternate: false, origin: 'left center', keyframes: [{ at: 0, opacity: 0, scaleX: 0 }, { at: 30, opacity: 1, scaleX: 0.3 }, { at: 100, opacity: 1, scaleX: 1 }] },   // out of its left side
    'swing': { trigger: 'slide', duration: 1400, get delay() { return presetEnterDelay(); }, easing: 'ease-in-out', repeat: 1, alternate: false, origin: 'center top', keyframes: [{ at: 0, rotate: 0 }, { at: 20, rotate: 14 }, { at: 40, rotate: -10 }, { at: 60, rotate: 6 }, { at: 80, rotate: -3 }, { at: 100, rotate: 0 }] },   // hanging from its top
    'flash': { trigger: 'slide', duration: 900, get delay() { return presetEnterDelay(); }, easing: 'ease-in-out', repeat: 1, alternate: false, keyframes: [{ at: 0, brightness: 1 }, { at: 25, brightness: 2.2 }, { at: 50, brightness: 1 }, { at: 75, brightness: 2.2 }, { at: 100, brightness: 1 }] },   // lights up twice
    'unfold': { trigger: 'slide', duration: 800, get delay() { return presetEnterDelay(); }, easing: 'ease-out', repeat: 1, alternate: false, origin: 'center top', keyframes: [{ at: 0, opacity: 0, scaleY: 0 }, { at: 40, opacity: 1, scaleY: 0.4 }, { at: 100, opacity: 1, scaleY: 1 }] },   // folds open from its top
    'swing-in': { trigger: 'slide', duration: 1100, get delay() { return presetEnterDelay(); }, easing: 'ease-out', repeat: 1, alternate: false, origin: 'center top', keyframes: [{ at: 0, opacity: 0, rotate: -40 }, { at: 40, opacity: 1, rotate: 18 }, { at: 65, rotate: -8 }, { at: 85, rotate: 3 }, { at: 100, opacity: 1, rotate: 0 }] },
    'heartbeat': { trigger: 'slide', duration: 1300, delay: 0, easing: 'ease-in-out', repeat: 'infinite', alternate: false, keyframes: [{ at: 0, scale: 1 }, { at: 14, scale: 1.14 }, { at: 28, scale: 1 }, { at: 42, scale: 1.1 }, { at: 70, scale: 1 }, { at: 100, scale: 1 }] },
    'tada': { trigger: 'click', duration: 1000, delay: 0, easing: 'ease-in-out', repeat: 1, alternate: false, keyframes: [{ at: 0, scale: 1, rotate: 0 }, { at: 10, scale: 0.9, rotate: -3 }, { at: 30, scale: 1.1, rotate: 3 }, { at: 50, scale: 1.1, rotate: -3 }, { at: 70, scale: 1.1, rotate: 3 }, { at: 90, scale: 1.1, rotate: -3 }, { at: 100, scale: 1, rotate: 0 }] },
    'glow': { trigger: 'slide', duration: 2200, delay: 0, easing: 'ease-in-out', repeat: 'infinite', alternate: false, keyframes: [{ at: 0, brightness: 1 }, { at: 50, brightness: 1.6 }, { at: 100, brightness: 1 }] },
    'slide-out-left': { trigger: 'click', duration: 700, delay: 0, easing: 'ease-in', repeat: 1, alternate: false, keyframes: [{ at: 0, opacity: 1, x: 0 }, { at: 100, opacity: 0, x: -240 }] },
    'slide-out-right': { trigger: 'click', duration: 700, delay: 0, easing: 'ease-in', repeat: 1, alternate: false, keyframes: [{ at: 0, opacity: 1, x: 0 }, { at: 100, opacity: 0, x: 240 }] },
    'blur-out': { trigger: 'click', duration: 800, delay: 0, easing: 'ease-in', repeat: 1, alternate: false, keyframes: [{ at: 0, opacity: 1, blur: 0 }, { at: 100, opacity: 0, blur: 18 }] },
    'shrink-out': { trigger: 'click', duration: 700, delay: 0, easing: 'ease-in', repeat: 1, alternate: false, keyframes: [{ at: 0, opacity: 1, scale: 1, rotate: 0 }, { at: 100, opacity: 0, scale: 0.1, rotate: 90 }] },
    'jelly': { trigger: 'slide', duration: 900, get delay() { return presetEnterDelay(); }, easing: 'ease-out', repeat: 1, alternate: false, keyframes: [{ at: 0, scaleX: 1, scaleY: 1 }, { at: 30, scaleX: 1.25, scaleY: 0.75 }, { at: 45, scaleX: 0.78, scaleY: 1.22 }, { at: 60, scaleX: 1.12, scaleY: 0.88 }, { at: 78, scaleX: 0.96, scaleY: 1.04 }, { at: 100, scaleX: 1, scaleY: 1 }] },   // squash and stretch
    'drop-in': { trigger: 'slide', duration: 800, get delay() { return presetEnterDelay(); }, easing: 'ease-out', repeat: 1, alternate: false, keyframes: [{ at: 0, opacity: 0, y: -60 }, { at: 100, opacity: 1, y: 0 }] },
    'roll-in': { trigger: 'slide', duration: 900, get delay() { return presetEnterDelay(); }, easing: 'ease-out', repeat: 1, alternate: false, keyframes: [{ at: 0, opacity: 0, x: -240, rotate: -120 }, { at: 100, opacity: 1, x: 0, rotate: 0 }] },
    'stretch-in': { trigger: 'slide', duration: 700, get delay() { return presetEnterDelay(); }, easing: 'ease-out', repeat: 1, alternate: false, keyframes: [{ at: 0, opacity: 0, scaleX: 0 }, { at: 60, opacity: 1, scaleX: 1.08 }, { at: 100, opacity: 1, scaleX: 1 }] },
    'nod': { trigger: 'click', duration: 700, delay: 0, easing: 'ease-in-out', repeat: 1, alternate: false, keyframes: [{ at: 0, rotate: 0 }, { at: 25, rotate: -7 }, { at: 50, rotate: 6 }, { at: 75, rotate: -3 }, { at: 100, rotate: 0 }] },
    'spin-forever': { trigger: 'slide', duration: 2400, delay: 0, easing: 'linear', repeat: 'infinite', alternate: false, keyframes: [{ at: 0, rotate: 0 }, { at: 100, rotate: 360 }] },   // a loader: turns slowly, again and again
    'spin': { trigger: 'click', duration: 900, delay: 0, easing: 'ease-in-out', repeat: 1, alternate: false, keyframes: [{ at: 0, rotate: 0 }, { at: 100, rotate: 360 }] },
    'rise-out': { trigger: 'click', duration: 700, delay: 0, easing: 'ease-in', repeat: 1, alternate: false, keyframes: [{ at: 0, opacity: 1, y: 0 }, { at: 100, opacity: 0, y: -60 }] },
    'spin-out': { trigger: 'click', duration: 800, delay: 0, easing: 'ease-in', repeat: 1, alternate: false, keyframes: [{ at: 0, opacity: 1, scale: 1, rotate: 0 }, { at: 100, opacity: 0, scale: 0.4, rotate: 270 }] },
    'land-in': { trigger: 'slide', duration: 650, get delay() { return presetEnterDelay(); }, easing: 'ease-out', repeat: 1, alternate: false, keyframes: [{ at: 0, opacity: 0, scale: 1.8 }, { at: 70, opacity: 1, scale: 0.96 }, { at: 100, opacity: 1, scale: 1 }] },   // comes down onto the slide from big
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
  /** Round 301: the animation an element names, without the "preset:" mark and the editor's own copy suffix: "-copy", "-copy-2" (copyAnimation) or a small "-2"
      (a copy with another trigger), only when what is left is an animation `known` names ("bounce-in-copy-2" and "rise-2" are "bounce-in" and "rise"; "spin-360" stays). Pure. */
  function animationBaseName(name, known = () => false) {
    const whole = String(name || '').replace(/^preset:/, '');
    let found = whole;
    for (let rest = whole, shorter = rest.replace(/-copy(-\d+)?$|-\d{1,2}$/, ''); shorter !== rest; rest = shorter, shorter = rest.replace(/-copy(-\d+)?$|-\d{1,2}$/, '')) if (known(shorter)) found = shorter;
    return found;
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

