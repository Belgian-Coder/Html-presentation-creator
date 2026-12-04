//@ Section 19: style and shape tables, and the start of `editorTools`: Animations tab and Play the slide.
//@ uses: editor, editorCanvas, escapeHtml, editorMotion, runSafely, duotone, revealStepOf, playStepOf (from 17-editor-core, 18-editor-canvas, 03-helpers, 20b-editor-motion, 13-settings, 07-components-media)
//@ where: editor-only
  /* ===========================================================================
     19. EDITOR TOOLS: animations overview, style, shapes, clipboard, shortcuts
       Animations tab   every element of the slide that appears or moves, in
                        playing order: "with the slide" (by order) and per
                        click. Change the order or the click, select an item,
                        and play the slide on the canvas (▶ Play slide, then
                        Next click ▶ for each click).
       Style            (Element tab) text size, colour, alignment, rotation and
                        layer (front / back). Written as plain inline CSS, e.g.
                        style="font-size: 125%; color: var(--color-accent)".
       Shapes, text box (Insert) placed freely on the slide; a shape is a small
                        SVG coloured with the element's colour.
       Clipboard        Ctrl+C / Ctrl+X / Ctrl+V copy, cut and paste elements,
                        also to another slide; Ctrl+D duplicates; an image from
                        the system clipboard pastes as a new image block.
       Shortcuts        Tab / Shift+Tab next / previous element, Alt+↑ parent,
                        Ctrl+↑ / Ctrl+↓ move it, ? shows all editor keys.
       Slide tab        background colour or image (with darkening), and Save
                        as template (the slide becomes a layout in + Slide).
       Several elements Shift+click adds or removes an element: align (left,
                        centre, right, top, middle, bottom), spread them out,
                        move them together (arrows, or drag one), delete them.
       Right-click      a menu with copy, cut, paste, duplicate, delete, parent,
                        place freely, front and back.
       Find and replace (Presentation tab) in every slide's texts, titles and
                        image descriptions, optionally in the speaker notes.
       Zoom             − / + under the canvas, Ctrl+wheel, Ctrl+plus / minus,
                        Ctrl+0 fits the slide again; a zoomed slide scrolls.
       Timeline drag    (Animations tab) drag a bar "with the slide" left or
                        right: it comes earlier or later (its order, or the
                        delay of its own animation).
       Layers tab, Copy style, pan, Ctrl+drag, speed: section 20.
     =========================================================================== */

  /** Colours an element can take (Style, Colour); the values are the theme's colour tokens. */
  const STYLE_COLOURS = { '': 'editor.colourDefault', 'var(--color-accent)': 'editor.colourAccent', 'var(--color-teal)': 'editor.colourTeal',
    'var(--color-rose)': 'editor.colourRose', 'var(--color-violet)': 'editor.colourViolet', 'var(--color-text-muted)': 'editor.colourMuted', 'var(--color-text)': 'editor.colourText' };
  const STYLE_SIZES = ['', '75%', '90%', '110%', '125%', '150%', '200%', '300%'];
  /** Text size (Style, A+ / A−): a % is of the element's OWN designed size (its slide's CSS), not of the text around it
      (as CSS % would be): a big title made "150%" gets bigger, never smaller. When the two differ, the % for CSS is
      worked out and the chosen one is kept in data-text-size (shown in the list, the next step of A+ / A− starts there). */
  function designedFontPx(element) {
    const inline = element.style.getPropertyValue('font-size'), priority = element.style.getPropertyPriority('font-size');
    element.style.removeProperty('font-size');
    const px = parseFloat(getComputedStyle(element).fontSize) || 16;
    if (inline) element.style.setProperty('font-size', inline, priority);
    return px;
  }
  function writeTextSize(element, choice) {
    // a text box that shrinks to fit (data-fit-text="shrink"): the size chosen here is the largest it takes (refitShrinking)
    if (/^shrink/.test(element.getAttribute('data-fit-text') || '')) element.setAttribute('data-fit-text', /^[\d.]+%$/.test(choice || '') && choice !== '100%' ? 'shrink ' + choice : 'shrink');
    element.removeAttribute('data-text-size');
    if (!choice) { element.style.removeProperty('font-size'); keepInnerSizes(element); return; }
    if (!/^[\d.]+%$/.test(choice)) { element.style.fontSize = choice; return; }   // (a size of its own, e.g. from Fit)
    const parentPx = parseFloat(getComputedStyle(element.parentElement || element).fontSize) || 16;
    const factor = designedFontPx(element) / parentPx;
    if (Math.abs(factor - 1) < 0.02) { element.style.fontSize = choice; keepInnerSizes(element); return; }
    element.style.fontSize = (Math.round(parseFloat(choice) * factor * 100) / 100) + '%';
    element.setAttribute('data-text-size', choice + ' ' + element.style.fontSize);   // (the chosen % and the % written for CSS)
    keepInnerSizes(element);
  }
  /** A size given another way (Fit): remembered as a % of its own size too, so the list and A+ / A− start from it. */
  function rememberTextSize(element) {
    element.removeAttribute('data-text-size');
    const written = element.style.fontSize;
    if (!/%$/.test(written)) return;
    const chosen = textSizeOf(element);
    if (chosen !== written) element.setAttribute('data-text-size', chosen + ' ' + written);
  }
  /** Texts inside with a size chosen of their own (a point of a list made bigger): written again for their new surroundings. */
  function keepInnerSizes(element) {
    element.querySelectorAll('[data-text-size]').forEach(inner => {
      const [chosen, written] = inner.getAttribute('data-text-size').split(' ');
      if (chosen && written === inner.style.fontSize) writeTextSize(inner, chosen);
    });
  }
  /** The text size as chosen (Style, A+ / A−); a size written another way since (Code tab, Fit) is shown as it is. */
  function textSizeOf(element) {
    const [chosen, written] = (element.getAttribute('data-text-size') || '').split(' ');
    if (chosen && written === element.style.fontSize) return chosen;
    if (!element.style.fontSize) return '';
    // (set another way: Fit, a corner, the Code tab, a file from before v183): how big it really is, in % of its own size
    return Math.round((parseFloat(getComputedStyle(element).fontSize) || 16) / designedFontPx(element) * 100) + '%';
  }
  /** Image focus (Element tab, Image): which part stays in view; '' = the middle. */
  const IMAGE_FOCUS = [['', 'editor.focusMiddle'], ['50% 0%', 'editor.focusTop'], ['50% 100%', 'editor.focusBottom'], ['0% 50%', 'editor.focusLeft'], ['100% 50%', 'editor.focusRight'],
    ['0% 0%', 'editor.focusTopLeft'], ['100% 0%', 'editor.focusTopRight'], ['0% 100%', 'editor.focusBottomLeft'], ['100% 100%', 'editor.focusBottomRight']];
  /** Image zoom (Element tab, Image), in %: a part of the image shown larger in the same box ('' = the whole image). */
  const IMAGE_ZOOMS = ['', '125', '150', '200', '300', '400'];
  /** A slide's background gradient (Slide tab): over its colour (and image), in the theme's colours; --background-gradient (css/05). */
  const BACKGROUND_GRADIENTS = [['', 'editor.gradientNone'],
    ['radial-gradient(ellipse at 15% 10%, color-mix(in srgb, var(--color-accent) 26%, transparent), transparent 60%)', 'editor.gradientWarm'],
    ['radial-gradient(ellipse at 85% 90%, color-mix(in srgb, var(--color-teal) 24%, transparent), transparent 60%)', 'editor.gradientTeal'],
    ['linear-gradient(135deg, color-mix(in srgb, var(--color-violet) 22%, transparent), transparent 55%, color-mix(in srgb, var(--color-accent) 18%, transparent))', 'editor.gradientDiagonal'],
    ['radial-gradient(ellipse at center, transparent 45%, rgb(0 0 0 / .55))', 'editor.gradientVignette'],
    // patterns: thin lines in the text colour, faint (they need no size of their own, so Moves slowly can still shift them)
    ['repeating-linear-gradient(0deg, color-mix(in srgb, var(--color-text) 7%, transparent) 0 1px, transparent 1px 56px), repeating-linear-gradient(90deg, color-mix(in srgb, var(--color-text) 7%, transparent) 0 1px, transparent 1px 56px)', 'editor.gradientGrid'],
    ['repeating-linear-gradient(135deg, color-mix(in srgb, var(--color-text) 4%, transparent) 0 18px, transparent 18px 36px)', 'editor.gradientStripes']];
  /** An image's look (Image section): a filter on the picture itself, in --image-look (css/05). */
  const IMAGE_LOOKS = [['', 'editor.lookNormal'], ['grayscale(1)', 'editor.lookGray'], ['sepia(.8)', 'editor.lookSepia'], ['brightness(.55)', 'editor.lookDim'],
    ['saturate(1.5) contrast(1.08)', 'editor.lookVivid'], ['blur(4px)', 'editor.lookSoft'],
    // tints in the deck's colours: black and white, coloured (one colour, so photos of different kinds look like one set)
    ['grayscale(1) sepia(.7) hue-rotate(130deg) saturate(1.7) brightness(.95)', 'editor.lookTeal'], ['grayscale(1) sepia(.9) saturate(1.8) brightness(1.02)', 'editor.lookAmber'],
    // duotone: dark parts in the theme's darkest colour, light parts in a theme colour (SVG filters, duotone in js/13)
    ['url(#duotone-teal)', 'editor.lookDuotoneTeal'], ['url(#duotone-amber)', 'editor.lookDuotoneAmber'], ['url(#duotone-violet)', 'editor.lookDuotoneViolet']];
  /** Image › Brightness, Contrast and Colour (sliders, in %): written after the look's own filter in --image-look, all three
      together ("… brightness(1.1) contrast(1) saturate(1.3)"), so every rule that uses the look keeps them too. */
  const ADJUST_PATTERN = /\s*brightness\(([\d.]+)\) contrast\(([\d.]+)\) saturate\(([\d.]+)\)$/;
  const ADJUSTS = [['brightness', 'editor.adjustBrightness', 30, 170], ['contrast', 'editor.adjustContrast', 30, 170], ['saturate', 'editor.adjustSaturation', 0, 200]];
  /** An image's look in two parts: the chosen look (a list value) and the three adjustments (1 = as it is). */
  function lookParts(image) {
    const look = image.style.getPropertyValue('--image-look').trim();
    const match = look.match(ADJUST_PATTERN);
    return { preset: match ? look.slice(0, match.index).trim() : look, adjust: match ? match.slice(1, 4).map(Number) : [1, 1, 1] };
  }
  function setLook(image, preset, adjust) {
    const value = (preset + (adjust.every(part => part === 1) ? '' : ' brightness(' + adjust[0] + ') contrast(' + adjust[1] + ') saturate(' + adjust[2] + ')')).trim();
    if (value) image.style.setProperty('--image-look', value);
    else image.style.removeProperty('--image-look');
  }
  /** More text style (Style): [value, interface text]; '' leaves it as the slide's CSS has it. */
  const STYLE_CHOICES = {
    fontFamily: [['', 'editor.asItIs'], ['var(--font-display)', 'editor.fontDisplay'], ['var(--font-body)', 'editor.fontBody'], ['var(--font-mono)', 'editor.fontMono']],
    fontWeight: [['', 'editor.asItIs'], ['400', 'editor.weightNormal'], ['700', 'editor.weightBold']],
    fontStyle: [['', 'editor.asItIs'], ['italic', 'editor.styleItalic'], ['normal', 'editor.styleUpright']],
    lineHeight: [['', 'editor.asItIs'], ['1', '1'], ['1.15', '1.15'], ['1.3', '1.3'], ['1.5', '1.5'], ['1.8', '1.8']],
    textTransform: [['', 'editor.asItIs'], ['uppercase', 'editor.caseUpper'], ['none', 'editor.caseAsTyped']],
    letterSpacing: [['', 'editor.asItIs'], ['-0.02em', 'editor.spacingTight'], ['0.05em', 'editor.spacingWide'], ['0.15em', 'editor.spacingWider']],
    alignContent: [['', 'editor.asItIs'], ['start', 'editor.valignTop'], ['center', 'editor.valignMiddle'], ['end', 'editor.valignBottom']],   // its text in a box with a height of its own
    border: [['', 'editor.asItIs'], ['2px solid var(--color-accent)', 'editor.edgeThin'], ['5px solid var(--color-accent)', 'editor.edgeThick'], ['2px dashed var(--color-accent)', 'editor.edgeDashed'],
      ['2px solid color-mix(in srgb, currentColor 35%, transparent)', 'editor.edgeSoft'], ['0px none', 'editor.edgeNone']],   // Edge: a border (theme colours)
    columnCount: [['', 'editor.asItIs'], ['2', '2'], ['3', '3']],   // Text columns: a long text or a list over 2 or 3 columns
    padding: [['', 'editor.asItIs'], ['0px', 'editor.paddingNone'], ['0.5em', 'editor.paddingSmall'], ['1em', 'editor.paddingMedium'], ['1.6em', 'editor.paddingLarge']],
    borderRadius: [['', 'editor.asItIs'], ['0', 'editor.cornersSquare'], ['8px', 'editor.cornersSmall'], ['18px', 'editor.cornersRound'], ['32px', 'editor.cornersRounder'], ['50%', 'editor.cornersCircle']],
  };
  /** Box (Style): a background behind a text or block, in the theme's colours (a theme change follows). */
  const BOX_FILLS = [['', 'editor.asItIs'], ['color-mix(in srgb, var(--color-accent) 16%, transparent)', 'editor.boxAccent'], ['color-mix(in srgb, var(--color-teal) 16%, transparent)', 'editor.boxTeal'],
    ['var(--color-surface)', 'editor.boxSurface'], ['var(--color-accent)', 'editor.boxSolid'], ['frosted', 'editor.boxFrosted'], ['transparent', 'editor.boxNone']];
  /** Box › Frosted glass: a see-through card colour that blurs what lies behind it (backdrop-filter). */
  const FROSTED = { background: 'color-mix(in srgb, var(--color-surface) 45%, transparent)', blur: 'blur(14px)' };
  /** A shadow (Style): a drop shadow that follows the element's shape (a text's letters, a shape's outline), in --element-shadow;
      its filter keeps it (a blur in a keyframe adds the shadow too, section 7). */
  const SHADOWS = [['', 'editor.shadowNone'], ['drop-shadow(0 6px 14px rgb(0 0 0 / .35))', 'editor.shadowSoft'], ['drop-shadow(0 14px 30px rgb(0 0 0 / .6))', 'editor.shadowStrong'],
    ['drop-shadow(0 0 18px color-mix(in srgb, var(--color-accent) 65%, transparent))', 'editor.shadowGlow']];
  /** A shape's fill (--shape-fill, 0 to 1) and outline (--shape-stroke). */
  /** Text fill (Style): a gradient through the letters, in --text-gradient (css/05); theme colours, so a theme change follows. */
  const TEXT_GRADIENTS = [['', 'editor.textFillPlain'], ['linear-gradient(90deg, var(--color-accent), var(--color-rose))', 'editor.textFillSunset'],
    ['linear-gradient(90deg, var(--color-accent), var(--color-teal))', 'editor.textFillAccentTeal'], ['linear-gradient(90deg, var(--color-teal), var(--color-violet))', 'editor.textFillTealViolet'], ['outline', 'editor.textFillOutline']];   // (Outline: only the letters' edges, --text-outline)
  const SHAPE_FILLS = [['', 'editor.fillLight'], ['.5', 'editor.fillHalf'], ['1', 'editor.fillSolid'], ['0', 'editor.fillNone']];
  const SHAPE_STROKES = [['', 'editor.strokeNormal'], ['1.5px', 'editor.strokeThin'], ['6px', 'editor.strokeThick'], ['0px', 'editor.strokeNone']];

  /** The shapes that can be inserted: an SVG drawn in a 100 x 100 box that stretches with the element. */
  const SHAPES = {
    rect: '<rect x="2" y="2" width="96" height="96" rx="6" fill="currentColor" fill-opacity=".16" stroke="currentColor" stroke-width="3" vector-effect="non-scaling-stroke"/>',
    circle: '<ellipse cx="50" cy="50" rx="48" ry="48" fill="currentColor" fill-opacity=".16" stroke="currentColor" stroke-width="3" vector-effect="non-scaling-stroke"/>',
    line: '<line x1="0" y1="50" x2="100" y2="50" stroke="currentColor" stroke-width="4" stroke-linecap="round" vector-effect="non-scaling-stroke"/>',
    arrow: '<line x1="0" y1="50" x2="92" y2="50" stroke="currentColor" stroke-width="4" stroke-linecap="round" vector-effect="non-scaling-stroke"/><path d="M80 36 L100 50 L80 64" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>',
    triangle: '<polygon points="50,2 98,98 2,98" fill="currentColor" fill-opacity=".16" stroke="currentColor" stroke-width="3" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>',
    star: '<polygon points="50,4 61.8,35.8 95.7,37.2 69,58.2 78.2,90.8 50,72 21.8,90.8 31,58.2 4.3,37.2 38.2,35.8" fill="currentColor" fill-opacity=".16" stroke="currentColor" stroke-width="3" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>',
    callout: '<path d="M6 3 H94 Q98 3 98 7 V65 Q98 69 94 69 H42 L20 96 L26 69 H6 Q2 69 2 65 V7 Q2 3 6 3 Z" fill="currentColor" fill-opacity=".16" stroke="currentColor" stroke-width="3" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>',
    diamond: '<polygon points="50,2 98,50 50,98 2,50" fill="currentColor" fill-opacity=".16" stroke="currentColor" stroke-width="3" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>',
    hexagon: '<polygon points="25,4 75,4 98,50 75,96 25,96 2,50" fill="currentColor" fill-opacity=".16" stroke="currentColor" stroke-width="3" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>',
    heart: '<path d="M50 92 C22 72 2 54 2 31 C2 14 14 3 28 3 C38 3 46 9 50 19 C54 9 62 3 72 3 C86 3 98 14 98 31 C98 54 78 72 50 92 Z" fill="currentColor" fill-opacity=".16" stroke="currentColor" stroke-width="3" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>',
    chevron: '<polygon points="2,8 72,8 98,50 72,92 2,92 28,50" fill="currentColor" fill-opacity=".16" stroke="currentColor" stroke-width="3" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>',
    check: '<path d="M8 54 L38 84 L94 14" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>',
    plus: '<polygon points="35,2 65,2 65,35 98,35 98,65 65,65 65,98 35,98 35,65 2,65 2,35 35,35" fill="currentColor" fill-opacity=".16" stroke="currentColor" stroke-width="3" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>',
    pentagon: '<polygon points="50,2 98,38 80,98 20,98 2,38" fill="currentColor" fill-opacity=".16" stroke="currentColor" stroke-width="3" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>',
    octagon: '<polygon points="30,2 70,2 98,30 98,70 70,98 30,98 2,70 2,30" fill="currentColor" fill-opacity=".16" stroke="currentColor" stroke-width="3" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>',
    cloud: '<path d="M26 88 C10 88 2 76 4 64 C6 53 14 47 24 47 C24 30 37 18 53 20 C65 21 73 30 75 40 C89 38 98 49 97 61 C96 78 86 88 72 88 Z" fill="currentColor" fill-opacity=".16" stroke="currentColor" stroke-width="3" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>',
    curve: '<path d="M2 84 Q48 -8 92 50" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/><path d="M78.4 45.3 L93.2 51.6 L91.1 35.6" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>',
    twoway: '<line x1="6" y1="50" x2="94" y2="50" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/><path d="M20 36 L0 50 L20 64 M80 36 L100 50 L80 64" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>',
    cross: '<path d="M12 12 L88 88 M88 12 L12 88" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>',
  };
  /** Texts placed freely (Insert, the menu of an empty spot): a text box, a label (a text in a badge). */
  const FREE_TEXTS = ['textbox', 'label', 'note', 'icon'];
  /** + Insert (section 20, Blocks tab): its groups, in this order ([interface text, kinds]). */
  const INSERT_GROUPS = [
    ['editor.insertGroupText', ['heading', 'text', 'eyebrow', 'list', 'columns', 'quote', 'textbox', 'label', 'note']],
    ['editor.insertGroupMedia', ['image', 'video', 'sound', 'icon', 'qr']],
    ['editor.insertGroupData', ['cards', 'numbers', 'chart', 'table', 'progress', 'ring', 'steps', 'roadmap', 'agenda', 'break']],
  ];
  /** + Insert, Shapes tab: the shapes in categories. */
  const SHAPE_GROUPS = [
    ['editor.shapeGroupBasic', ['rect', 'circle', 'triangle', 'diamond', 'pentagon', 'hexagon', 'octagon']],
    ['editor.shapeGroupLines', ['line', 'arrow', 'twoway', 'curve', 'chevron']],
    ['editor.shapeGroupSymbols', ['star', 'heart', 'check', 'cross', 'plus', 'cloud', 'callout']],
  ];
  /** Icon: the symbols offered (any other can be typed in it: an emoji, a letter). */
  const ICONS = ['💡', '🚀', '🎯', '📈', '⚡', '✓', '★', '🔒', '⏱', '👥', '⚙', '💬', '📦', '🧭', '🛠', '❤'];
  /** The size a new shape gets (px): [width, height]. */
  const SHAPE_SIZES = { line: [360, 40], arrow: [360, 40], star: [220, 220], triangle: [260, 220], callout: [340, 220],
    diamond: [220, 220], hexagon: [240, 210], heart: [220, 200], chevron: [260, 160], check: [180, 160], cross: [160, 160],
    plus: [200, 200], pentagon: [230, 220], octagon: [220, 220], cloud: [300, 200], curve: [240, 240], twoway: [360, 40] };
  /** Shapes that are lines (nothing to fill; their outline is the line itself). */
  /** Fill (one freely placed element): edge to edge over these parts of the slide. */
  const FILL_AREAS = ['slide', 'left', 'right', 'top', 'bottom'];
  const LINE_SHAPES = '.shape[data-shape="line"], .shape[data-shape="arrow"], .shape[data-shape="check"], .shape[data-shape="cross"], .shape[data-shape="curve"], .shape[data-shape="twoway"]';
  /** What can be flipped (mirrored): its picture is (the shape's drawing, the image, the video), not the element: its
      motion, morph and handles stay as they are. No texts (they would read backwards), no groups; a picture in its frame
      flips through the frame (a picture without one keeps its own transform for effects and still copies: not flipped). */
  const FLIPPABLE = '.shape, .icon-art, .image-frame, .video-frame';
  const flipTargetOf = item => (item.matches(FLIPPABLE) ? item : item.matches('img, video') && item.parentElement && item.parentElement.matches('.image-frame, .video-frame') ? item.parentElement : null);

  /** What "Copy" puts on the system clipboard for an element, so Paste knows it is the editor's own. */
  const CLIPBOARD_MARK = '[Presentation editor element] ';

  /** What an element is, by selector, for its small picture in the lists (editorTools.iconOf). */
  const ELEMENT_ICONS = [['img, .image-frame', 'image'], ['video, .video-frame', 'video'], ['audio, .sound-badge', 'music'], ['h1, h2, h3, h4, h5, h6', 'heading'], ['ul, ol', 'list'], ['table', 'table'], ['.chart', 'chart'],
    ['.shape, .icon-art', 'shapes'], ['a, button', 'link'], ['p, li, span, blockquote, label', 'text']];

  const editorTools = {
    clipboard: null,      // the last copied element(s): { html, files, label } (the label ends in a unique "#id")
    copyCount: 0,
    group: [],
    copyToTicked: new Set(),   // Copy to other slides: the slides ticked (names)            // elements chosen with Shift+click (canvas copies), for align and spread
    playStep: -1,         // -1: the canvas is still; 0, 1, ...: the slide plays, this many clicks shown

    /* ---- Animations tab ---- */
    /** The animated elements of the canvas slide: { slide: [...], clicks: Map(step -> [...]) }. */
    animatedElements() {
      const scene = editorCanvas.scene;
      const definitions = editor.animations();
      const slide = [], clicks = new Map();
      if (!scene) return { slide, clicks };
      scene.querySelectorAll('.reveal, [data-reveal-step], [data-animation], [data-play-step]').forEach(element => {
        if (element.closest('svg, .speaker-notes')) return;
        const step = revealStepOf(element) || playStepOf(element);
        const animation = definitions[element.getAttribute('data-animation')];
        if (step > 0 && !(animation && animation.trigger === 'slide')) {
          if (!clicks.has(step)) clicks.set(step, []);
          clicks.get(step).push(element);
        } else {
          slide.push(element);
        }
      });
      const starts = new Map(slide.map(element => [element, this.timingOf(element, 'slide').start]));   // (the start its bar shows, at the slide's own pace)
      slide.sort((a, b) => starts.get(a) - starts.get(b));
      return { slide, clicks: new Map(Array.from(clicks.entries()).sort((a, b) => a[0] - b[0])) };
    },
    /** The elements that rise in with the slide and have no animation of their own, in order: the ones whose order can change. */
    reorderable() { return this.animatedElements().slide.filter(item => !item.hasAttribute('data-animation')); },
    /** ▲ / ▼ in the Animations tab: an element that comes in with the slide changes places with its neighbour in the order. */
    moveInOrder(path, direction) {
      const element = editorCanvas.elementAtPath(String(path).split('/').filter(Boolean).map(Number));
      if (!element) return;
      const list = this.reorderable();
      const index = list.indexOf(element), other = index + direction;
      if (index < 0 || other < 0 || other >= list.length) { showToast(ui(direction < 0 ? 'editor.alreadyFirst' : 'editor.alreadyLast')); return; }
      [list[index], list[other]] = [list[other], list[index]];
      this.writeOrder(list);
    },
    /** These elements in this order: their order numbers become 0, 1, 2, … in one undo step (▲ ▼ and the grip's drag). */
    writeOrder(list) {
      editor.nextLabel = ui('editor.historyOrder');
      editorCanvas.change(() => list.forEach((item, order) => item.style.setProperty('--order', order)), { rerender: true });
      editor.nextLabel = null;
    },
    /** A short name for an element in the list: its text, or what it is. */
    labelOf(element) {
      if (element.matches('audio') && element.closest('.sound-badge')) return this.labelOf(element.closest('.sound-badge'));   // (a sound: the badge it plays from)
      const name = editorLayers.cleanName(element.getAttribute('data-editor-name'));
      if (name) return '“' + name + '”';   // its name (Layers tab, section 20)
      if (element.matches('.quiz-answers')) return editorCanvas.partNameOf(element);   // ("Answers", not all their words)
      const text = this.textOf(element);
      if (text) return text.length > 34 ? text.slice(0, 33) + '…' : text;
      if (element.matches('img, .image-frame')) return ui('editor.blockImage');
      if (element.matches('video, .video-frame')) return ui('editor.sectionVideo');
      if (element.matches('.shape')) return ui('editor.blockShape');
      if (element.matches('.icon-art')) return ui('editor.iconArtName');
      const part = editorCanvas.partNameOf(element);   // (never the tag name: "div"; a QR code is a QR code)
      return part === editorCanvas.partNameOf(document.createElement('div')) && element.querySelector('svg') ? ui('editor.iconArtName') : part;
    },
    /** The small picture before an element's name in the lists (Layers, the animation list, the timeline): what it is (the first selector that fits; a box when none does). */
    iconOf(element) {
      const kind = ELEMENT_ICONS.find(([selector]) => element.matches(selector));
      if (kind) return kind[1];
      return !element.children.length && this.textOf(element) ? 'text' : 'frame';   // (an empty square looks like a tick box)
    },
    /** Its text with a space between the texts of different elements ("49 stories delivered", not "49stories delivered"). */
    textOf(element) {
      let text = '', lastParent = null;
      const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const parent = walker.currentNode.parentElement;
        if (lastParent && parent !== lastParent) text += ' ';
        text += walker.currentNode.nodeValue;
        lastParent = parent;
      }
      return text.replace(/\s+/g, ' ').trim();
    },
    /** What the element does: "rises in", a click effect, or its animation's name. */
    actionOf(element) {
      if (element.hasAttribute('data-animation')) return '★ ' + animationLabel(element.getAttribute('data-animation'));
      if (element.matches(':is(video, audio)[data-play-step]')) return ui(element.matches('audio') ? 'cue.playsSound' : 'cue.playsVideo');
      const effect = element.getAttribute('data-reveal-effect');
      if (effect) return ui('editor.effect' + effect.replace(/(^|-)(.)/g, (whole, dash, letter) => letter.toUpperCase()));
      return ui('editor.effectNone');
    },
    animationsPanelHtml() {
      this.makeTimingProbe();
      const { slide, clicks } = this.animatedElements();
      const row = (element, kind) => {
        const path = editorCanvas.pathOf(element).join('/');
        const value = kind === 'slide' ? (parseFloat(element.style.getPropertyValue('--order')) || 0) : (revealStepOf(element) || playStepOf(element));
        const editable = !(kind === 'slide' && element.hasAttribute('data-animation'));
        const timing = this.timingOf(element, kind);
        const total = kind === 'slide' ? slideTotal : clickTotal(revealStepOf(element) || playStepOf(element));
        const bar = 'left:' + (100 * timing.start / total).toFixed(1) + '%; width:' + Math.max(1.5, 100 * Math.min(timing.length, total - timing.start) / total).toFixed(1) + '%';
        // drag the bar: "with the slide" changes its order; its own animation (used only here) changes its delay
        const name = element.getAttribute('data-animation');
        const ownAnimation = !!name && editor.model.querySelectorAll('[data-animation="' + CSS.escape(name) + '"]').length === 1;
        const drag = kind === 'slide' && !name ? 'order' : ownAnimation ? 'delay' : '';
        const dragData = drag ? ' data-drag="' + drag + '" data-path="' + path + '" data-total="' + Math.round(total) + '" data-start="' + Math.round(timing.start) + '"' +
          (drag === 'order' ? ' data-order="' + value + '" data-stagger="' + Math.round(stagger) + '"' : '') : '';
        return '<div class="anim-row' + (element === editorCanvas.selected ? ' is-selected' : '') + '" data-path="' + path + '" data-kind="' + editorMotion.kindOf(element) + '">' +
          (kind === 'slide' && editable ? '<span class="anim-grip" aria-hidden="true" title="' + escapeHtml(ui('editor.dragReorder')) + '">' + uiIcon('grip') + '</span>' : '') +   // (the ▲ ▼ buttons are the keyboard's way)
          '<button class="anim-label" data-action="select-path" data-path="' + path + '" title="' + escapeHtml(this.labelOf(element) + ' · ' + this.actionOf(element)) + '">' + uiIcon(this.iconOf(element)) + '<span>' + escapeHtml(this.labelOf(element)) + '</span></button>' +
          '<span class="anim-action">' + escapeHtml(this.actionOf(element)) + '</span>' +
          // (with the slide: ▲ comes in before the one above it, ▼ after the one below it, in one undo step)
          (kind === 'slide' && editable ? '<span class="anim-move"><button data-action="anim-earlier" data-path="' + path + '" title="' + escapeHtml(ui('editor.appearEarlier')) + '" aria-label="' + escapeHtml(ui('editor.appearEarlier')) + '">' + uiIcon('chevron', 'is-up') + '</button>' +
            '<button data-action="anim-later" data-path="' + path + '" title="' + escapeHtml(ui('editor.appearLater')) + '" aria-label="' + escapeHtml(ui('editor.appearLater')) + '">' + uiIcon('chevron', 'is-down') + '</button></span>' : '') +
          (editable ? '<label class="anim-num"><small>' + escapeHtml(ui(kind === 'slide' ? 'editor.orderShort' : 'editor.clickShort')) + '</small><input type="number" min="' + (kind === 'slide' ? 0 : 1) + '" max="40" data-tool-field="' + (kind === 'slide' ? 'order' : 'step') + '" data-path="' + path + '" value="' + value + '" title="' + escapeHtml(ui(kind === 'slide' ? 'editor.order' : 'editor.clickNumber')) + '"></label>' : '<span></span>') +
          '<div class="anim-track' + (drag ? ' is-draggable' : '') + '"' + dragData + ' data-from="' + Math.round(timing.start) + '" data-length="' + (timing.length === Infinity ? '' : Math.round(timing.length)) + '" data-ktotal="' + Math.round(total) + '" title="' + escapeHtml(ui('editor.timing', { start: Math.round(timing.start), length: timing.length === Infinity ? '∞' : Math.round(timing.length) }) + (drag ? ' · ' + ui('editor.dragTiming') : '')) + '">' +
            '<span class="anim-bar' + (timing.length === Infinity ? ' is-loop' : '') + '" style="' + bar + '"></span>' + editorMotion.keysHtml(element, timing, total) + '</div>' +
        '</div>';
      };
      // the timeline under each row: one scale for "with the slide", one per click
      const endOf = elements => Math.max(1000, ...elements.map(element => { const t = this.timingOf(element, 'slide'); return t.start + (t.length === Infinity ? 1500 : t.length); }));
      const slideTotal = endOf(slide);
      const clickTotals = new Map(Array.from(clicks.entries()).map(([step, elements]) => [step, Math.max(1000, ...elements.map(element => { const t = this.timingOf(element, 'click'); return t.start + (t.length === Infinity ? 1500 : t.length); }))]));
      const clickTotal = step => clickTotals.get(step) || 1000;
      const stagger = this.staggerMs();
      let html = '<p class="editor-note is-tip">' + escapeHtml(ui('editor.animationsNote')) + '</p>' +
        '<div class="anim-transport">' + this.transportHtml() + '</div>';
      // each part of the show is a card: its heading with the number of items, then its rows
      const card = (kind, icon, heading, body, count) => '<section class="anim-card" data-card="' + kind + '"><h4>' + uiIcon(icon) + '<span>' + heading + '</span>' + (count ? '<b class="anim-count">' + count + '</b>' : '') + '</h4>' + body + '</section>';
      html += card('slide', 'slide', escapeHtml(ui('editor.withSlide')), editorMotion.rulerHtml(slideTotal) + (slide.length ? slide.map(element => row(element, 'slide')).join('') : clicks.size ? '<p class="editor-note" data-ui="editor.nothingHere"></p>' : emptyState('animations', 'editor.emptyAnimTitle', 'editor.emptyAnimNext')), slide.length);
      clicks.forEach((elements, step) => { html += card('click', 'element', escapeHtml(ui('editor.onClick', { number: step })), elements.map(element => row(element, 'click')).join(''), elements.length); });
      if (!clicks.size) html += card('click', 'element', escapeHtml(ui('editor.clicksHeading')), '<p class="editor-note" data-ui="editor.noClicks"></p>', 0);
      // (folded unless this slide has a pace of its own; the Animations tab has no folding headings)
      html += '<details class="anim-pace"' + (this.slidePace() || this.paceOpen ? ' open' : '') + '><summary data-ui="editor.paceHeading"></summary>' + this.timingPresetsHtml(slide) + '</details>';
      // (then the quick animations for the selected element: the slide's steps come first, as a beginner looks for them)
      html += '<h4 data-ui="editor.quickHeading"></h4>' + editorMotion.summaryHtml();
      return html;
    },

    /** The compact transport: Play slide, Next click, Pause / Resume and Stop (icons; the names are their labels). */
    transportHtml() {
      const idle = this.playStep < 0;
      const button = (action, icon, key, extra) => '<button data-action="' + action + '" data-ui-title="' + key + '" data-ui-aria-label="' + key + '"' + (extra || '') + '>' + uiIcon(icon) + '</button>';
      return '<button class="is-primary" data-action="play-slide" data-ui-aria-label="editor.playSlide">' + uiIcon('play') + '<span data-ui="editor.playSlide"></span></button>' +
        button('play-click', 'next', 'editor.playClick', idle || this.playStep >= stepsOf(editorCanvas.scene) ? ' disabled' : '') +
        button('play-pause', this.paused ? 'play' : 'pause', this.paused ? 'editor.playResume' : 'editor.playPause', (idle ? ' disabled' : '') + ' aria-pressed="' + !!this.paused + '"') +
        button('play-stop', 'stop', 'editor.playStopTooltip', idle ? ' disabled' : '');
    },
    /** Timing presets for this slide: its pace (time between items; the presentation's, calm, brisk, all at once, or a
        number) and the order (as you read it, or the other way round). The pace is the slide's own --reveal-stagger. */
    timingPresetsHtml(slide) {
      const own = this.slidePace();
      const chip = (value, label) => '<button data-action="slide-pace" data-pace="' + value + '"' + (own === value ? ' class="is-current"' : '') + '>' + escapeHtml(ui(label)) + '</button>';
      const ordered = slide.filter(element => !element.hasAttribute('data-animation')).length > 1;
      return '<div class="anim-quick anim-timing"><div class="anim-quick-group"><span>' + escapeHtml(ui('editor.pace')) + '</span>' +
        chip('', 'editor.paceDeck') + chip('240', 'editor.paceCalm') + chip('70', 'editor.paceBrisk') + chip('0', 'editor.paceTogether') +
        '<input type="number" min="0" max="2000" step="10" data-tool-field="slidePace" value="' + escapeHtml(own) + '" placeholder="' + Math.round(this.deckStaggerMs()) + '" title="' + escapeHtml(ui('editor.paceTooltip')) + '" aria-label="' + escapeHtml(ui('editor.paceTooltip')) + '"></div>' +
        (ordered ? '<div class="anim-quick-group"><span>' + escapeHtml(ui('editor.orderPresets')) + '</span>' +
          '<button data-action="slide-order" data-order="reading" title="' + escapeHtml(ui('editor.orderReadingTooltip')) + '">' + escapeHtml(ui('editor.orderReading')) + '</button>' +
          '<button data-action="slide-order" data-order="reverse" title="' + escapeHtml(ui('editor.orderReverseTooltip')) + '">' + escapeHtml(ui('editor.orderReverse')) + '</button></div>' : '') + '</div>';
    },
    /** This slide's own time between items in ms as text ('' = the presentation's). */
    slidePace() {
      const scene = editor.selected;
      const match = scene && (scene.getAttribute('style') || '').match(/--reveal-stagger:\s*(\d+)ms/);
      return match ? match[1] : '';
    },
    /** The presentation's time between items (Presentation tab), in ms. */
    deckStaggerMs() {
      const match = (editor.model.getElementById('deck').getAttribute('style') || '').match(/--reveal-stagger:\s*(\d+)ms/);
      if (match) return Number(match[1]);
      const value = getComputedStyle(root).getPropertyValue('--reveal-stagger').trim();
      return (/ms$/.test(value) ? parseFloat(value) : (parseFloat(value) || 0) * 1000) || 130;
    },
    /** The slide's pace: '' (the presentation's) or a number of ms. One undo step. */
    setSlidePace(value) {
      const scene = editor.selected;
      if (!scene) return;
      const ms = value === '' || value === null ? '' : String(clamp(Math.round(Number(value) || 0), 0, 2000));
      if (ms === this.slidePace()) return;
      editor.nextLabel = ui('editor.historyPace');
      editor.edit(() => {
        if (ms === '') scene.style.removeProperty('--reveal-stagger'); else scene.style.setProperty('--reveal-stagger', ms + 'ms');
        if (!scene.getAttribute('style')) scene.removeAttribute('style');
      }, { node: scene });
      editor.nextLabel = null;
      runSafely('pace preview', () => this.playSlide());   // you see the new pace at once
    },
    /** "With the slide" in reading order (top to bottom, left to right on a line) or the other way round: orders 0, 1, 2 … */
    setSlideOrder(how) {
      if (this.playStep >= 0 || editorMotion.playhead !== null) this.stopPlaying();   // measured on the still slide (not while items rise in)
      const all = this.animatedElements().slide.filter(element => !element.hasAttribute('data-animation'));
      const items = all.filter(element => element.getClientRects().length);   // (one that is not shown keeps its order; a locked one takes part: locking is about its place)
      if (items.length < 2) return;
      const taken = new Set(all.filter(element => !items.includes(element)).map(element => parseFloat(element.style.getPropertyValue('--order')) || 0));
      const place = new Map(items.map(element => [element, element.getBoundingClientRect()]));
      // lines first (by top: a new line where the next top is clearly lower), then each line left to right
      const gap = 24 * editorCanvas.scale, lines = [];
      items.slice().sort((a, b) => place.get(a).top - place.get(b).top).forEach(element => {
        const last = lines[lines.length - 1];
        if (last && place.get(element).top - place.get(last[last.length - 1]).top < gap) last.push(element); else lines.push([element]);
      });
      const sorted = lines.flatMap(line => line.sort((a, b) => place.get(a).left - place.get(b).left));
      if (how === 'reverse') sorted.reverse();
      const numbers = [];
      for (let n = 0; numbers.length < sorted.length; n++) if (!taken.has(n)) numbers.push(n);   // never the number of one left as it is
      editor.nextLabel = ui(how === 'reverse' ? 'editor.orderReverse' : 'editor.orderReading');
      editorCanvas.change(() => sorted.forEach((element, index) => element.style.setProperty('--order', numbers[index])), { rerender: true });
      editor.nextLabel = null;
      runSafely('order preview', () => this.playSlide());
    },

    /** When an element starts and how long it moves, in ms (from the slide's start, or from its click). */
    timingOf(element, kind) {
      const animation = editor.animations()[element.getAttribute('data-animation')];
      if (animation && typeof animation === 'object') {
        const repeat = animation.repeat === 'infinite' ? Infinity : Math.max(1, Number(animation.repeat) || 1);
        return { start: Math.max(0, Number(animation.delay) || 0), length: Math.max(1, Number(animation.duration) || 800) * repeat };
      }
      const real = this.realTiming(element, kind);   // the slide's own CSS (some slides have their own pace)
      if (real) return real;
      const token = name => { const value = getComputedStyle(root).getPropertyValue(name).trim(); return /ms$/.test(value) ? parseFloat(value) : (parseFloat(value) || 0) * 1000; };
      const deckStyle = editor.model.getElementById('deck').getAttribute('style') || '';
      const sceneStyle = (editor.selected && editor.selected.getAttribute('style')) || '';   // this slide's own pace comes first
      const deckMs = (name, fallback) => { const match = sceneStyle.match(new RegExp(name + ':\\s*(\\d+)ms')) || deckStyle.match(new RegExp(name + ':\\s*(\\d+)ms')); return match ? Number(match[1]) : fallback; };
      if (element.matches(':is(video, audio)[data-play-step]')) return { start: 0, length: Infinity };
      const speed = editorLayers.speedOf(element);   // Speed (section 20), e.g. "1.2s"
      const ownLength = speed ? (/ms$/.test(speed) ? parseFloat(speed) : parseFloat(speed) * 1000) || 0 : 0;
      if (kind === 'slide') {
        const order = parseFloat(element.style.getPropertyValue('--order')) || 0;
        return { start: order * deckMs('--reveal-stagger', token('--reveal-stagger') || 130) + deckMs('--scene-enter-delay', token('--scene-enter-delay') || 300), length: ownLength || token('--duration-slow') || 800 };
      }
      return { start: 0, length: ownLength || token('--duration-medium') || 450 };
    },

    /** The timing the slide's CSS gives an element, read from an invisible playing copy of the slide
        (made once per redraw of the panel). Null when the CSS gives it no animation or transition. */
    realTiming(element, kind) {
      const probe = this.timingProbe;
      if (!probe || probe.source !== editorCanvas.scene) return null;
      // with motion reduced in this browser, the CSS shortens everything: the designed timings are shown instead
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches && !root.classList.contains('force-motion')) return null;
      const copy = probe.scene && (() => { let node = probe.scene; for (const index of editorCanvas.pathOf(element)) node = node && node.children[index]; return node; })();
      if (!copy) return null;
      const style = getComputedStyle(copy);
      const list = value => String(value).split(',').map(part => { part = part.trim(); return /ms$/.test(part) ? parseFloat(part) : (parseFloat(part) || 0) * 1000; });
      // several properties (e.g. "Pops in": opacity .26s, transform .7s): from the first start to the last end
      const span = (delays, durations) => {
        const starts = durations.map((duration, i) => delays[i % delays.length] || 0);
        const start = Math.min(...starts);
        return { start, length: Math.max(1, Math.max(...durations.map((duration, i) => starts[i] + duration)) - start) };
      };
      if (kind === 'slide' && style.animationName && style.animationName !== 'none') return span(list(style.animationDelay), list(style.animationDuration));
      if (kind === 'click' && Math.max(...list(style.transitionDuration)) > 0) return span(list(style.transitionDelay), list(style.transitionDuration));
      return null;
    },
    makeTimingProbe() {
      if (this.timingProbe && this.timingProbe.holder) this.timingProbe.holder.remove();
      this.timingProbe = null;
      if (!editorCanvas.scene) return;
      const holder = document.createElement('div');
      holder.className = 'editor-timing-probe';
      holder.setAttribute('style', editor.model.getElementById('deck').getAttribute('style') || '');   // the pace set in the Presentation tab (not saved yet)
      holder.setAttribute('aria-hidden', 'true');
      const scene = editorCanvas.scene.cloneNode(true);
      scene.classList.add('is-visible');
      scene.querySelectorAll('.is-editor-selected').forEach(node => node.classList.remove('is-editor-selected'));
      scene.querySelectorAll('video, audio').forEach(video => { video.removeAttribute('autoplay'); video.removeAttribute('src'); });   // never plays (nor loads its file)
      scene.querySelectorAll('[id]').forEach(node => node.removeAttribute('id'));
      scene.inert = true;
      holder.appendChild(scene);
      editor.element.appendChild(holder);
      this.timingProbe = { holder, scene, source: editorCanvas.scene };
    },

    /* ---- Play the slide on the canvas ---- */
    playSlide() {
      if (editorForm.on) editorForm.setView(false);   // (the form view hides the slide: it plays where you can see it)
      if (editorMotion.drawing) editorMotion.setDrawing(false);   // no path drawn on the playing copy (section 20b)
      if (!editorMotion.scrubbing) editorMotion.stopScrub();   // playing is not paused: no playhead, no Record (section 20b)
      editorLayers.stopPreview();   // the whole slide plays now
      const holder = editorCanvas.stageElement;
      const scene = editorCanvas.scene;
      if (!scene) return;
      editorCanvas.finishTyping();
      this.applyModelAnimations();
      scene.querySelectorAll('[data-split]').forEach(element => runSafely('text by word', () => splitText(element)));   // as in the presentation
      scene.querySelectorAll(':is(.shape, .icon-art)[data-draw]').forEach(shape => runSafely('shape draw', () => measureShapeDraw(shape)));
      holder.classList.remove('still-slide');
      holder.classList.add('is-playing-preview');
      scene.querySelectorAll('[contenteditable]').forEach(element => element.setAttribute('contenteditable', 'false'));
      scene.querySelectorAll('.is-revealed').forEach(element => element.classList.remove('is-revealed'));
      scene.classList.remove('has-focus');   // Dim the rest on this click: not yet
      this.clearCanvasZoom();   // Zoom in on this click: not yet
      scene.classList.remove('is-visible');
      forceReflow(scene);
      scene.classList.add('is-visible');   // the entrance animations start, as on the real slide
      animateCountUps(scene, false);
      this.playStep = 0;
      this.setPaused(false);
      runSafely('video', () => updateVideos(scene, 0));
      editor.renderPanel();
      editorTimeline.followPlay();   // the timeline's red line glides with the time
    },
    /** Zoom in on this click, on the canvas (▶ Play): back to the whole slide at once (a new Play, the timeline, Record:
        their positions count on the slide as it is). */
    clearCanvasZoom() {
      const holder = editorCanvas.stageElement;
      if (!holder) return;
      clearTimeout(holder.stepZoomTimer);
      ['--step-zoom', '--step-zoom-shift'].forEach(name => holder.style.removeProperty(name));
      holder.removeAttribute('data-step-zoomed');
    },
    playNextClick() {
      const scene = editorCanvas.scene;
      if (!scene || this.playStep < 0) return;
      this.playStep++;
      const { newlyShown } = applyCueState(scene, this.playStep, { access: false, effects: false });   // (the canvas runs no effects and keeps no cue marks; Dim the rest on this click is part of it)
      newlyShown.forEach(element => { if (!element.matches(SHOWN_BEFORE_CLICK)) runSafely('count-up', () => animateCountUps(element, false, true)); });   // its numbers count on this click
      runSafely('confetti', () => celebrateOnStep(scene, newlyShown));   // 🎉 also in ▶ Play, as when presenting (section 6)
      runSafely('video', () => updateVideos(scene, this.playStep));
      runSafely('zoom', () => zoomOnStep(scene, this.playStep, editorCanvas.stageElement));   // Zoom in on this click (css/13)
      editorCode.stepOnCanvas(this.playStep);   // ▶ with scripts: their onStep (section 20e)
      editor.renderPanel();
      const next = editor.element.querySelector('[data-action="play-click"]');
      if (next && next.disabled && document.activeElement === document.body) { const stop = editor.element.querySelector('[data-action="play-stop"]'); if (stop) stop.focus({ preventScroll: true }); }   // (Next click is off at the end: the keyboard goes to Stop)
    },
    stopPlaying() {
      editorMotion.stopScrub();   // a still canvas again: no playhead, no Record
      if (this.playStep < 0) return;
      editorCanvas.render(editor.selected);   // render leaves play mode
      editor.renderPanel();
    },
    /** ❚❚ Pause / ▶ Resume while the slide plays on the canvas (the panel's button, or the timeline's Play button):
        every animation on the slide holds where it is, then goes on from there. */
    togglePause() {
      if (this.playStep < 0 || !editorCanvas.scene) return;
      this.setPaused(!this.paused);
      editorCanvas.scene.getAnimations({ subtree: true }).forEach(animation => {
        if (this.paused && animation.playState === 'running') animation.pause();
        else if (!this.paused && animation.playState === 'paused') animation.play();   // (a finished one stays finished)
      });
      editor.renderPanel();
    },
    setPaused(paused) {
      this.paused = paused;
      const head = editor.element && editor.element.querySelector('.timeline-head');   // the timeline's Play: Pause while it plays; Stop only while it does
      if (!head) return;
      const running = this.playStep >= 0 && !paused, play = head.querySelector('[data-tl="play"]'), key = this.playStep < 0 ? 'editor.playSlide' : paused ? 'editor.playResume' : 'editor.playPause';
      play.innerHTML = uiIcon(running ? 'pause' : 'play');
      play.setAttribute('title', ui(key));
      play.setAttribute('aria-label', ui(key));
      play.classList.toggle('is-playing', running);
      head.querySelector('[data-tl="stop"]').disabled = this.playStep < 0;
    },
    /** Back to the still canvas (called by every redraw of the canvas). */
    leavePlaying() {
      editorCode.stopOnCanvas();   // scripts that ran on the playing copy end with it (section 20e)
      this.playStep = -1;
      this.setPaused(false);
      const holder = editorCanvas.stageElement;
      if (holder) { holder.classList.add('still-slide'); holder.classList.remove('is-playing-preview'); }
      const style = byId('editorAnimationStyles');
      if (style) style.remove();
    },
    /** The animations as they are in the editor (not yet in the file), for playing them on the canvas. */
    applyModelAnimations() {
      let style = byId('editorAnimationStyles');
      if (!style) {
        style = document.createElement('style');
        style.id = 'editorAnimationStyles';
        document.body.appendChild(style);
      }
      style.textContent = animationCss(editor.animations());
    },

