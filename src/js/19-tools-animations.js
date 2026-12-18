//@ Section 19: style and shape tables, and the start of `editorTools`: Animations tab and Play the slide.
//@ uses: editor, editorCanvas, escapeHtml, editorMotion, runSafely, duotone, revealStepOf, playStepOf (from 17-editor-core-editor, 18-editor-canvas, 03-helpers, 20b-editor-motion, 13-themes, 07-components-media)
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
                        as template (the slide becomes a layout in + New slide).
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
  /** Writes a text size choice ("120%" or empty) on `element`, as its own size or as the largest size a shrinking box takes. */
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
  /** Whether every text of a list or table is one of Insert's place-holders and the numbered ones count 1, 2, 3 ... in order ("Row 0" to "Row 199" are real names). */
  function numberedPlaceholdersOnly(texts, patterns) {
    if (!texts.length || !texts.every(text => patterns.some(pattern => pattern.test(text)))) return false;
    const runs = {};
    texts.forEach(text => { const found = /^(.*?)(\d+)$/.exec(text); if (found) (runs[found[1]] = runs[found[1]] || []).push(Number(found[2])); });
    const lists = Object.values(runs);
    return lists.length > 0 && lists.every(list => list.every((number, at) => number === at + 1));
  }
  /** An image's look in two parts: the chosen look (a list value) and the three adjustments (1 = as it is). */
  function lookParts(image) {
    const look = image.style.getPropertyValue('--image-look').trim();
    const match = look.match(ADJUST_PATTERN);
    return { preset: match ? look.slice(0, match.index).trim() : look, adjust: match ? match.slice(1, 4).map(Number) : [1, 1, 1] };
  }
  /** Writes a picture's look: its preset filter plus brightness, contrast and colour (all 1: nothing extra). */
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
  /** Blocks of the layout that are one text (Insert › Heading, Line of text…): inserted, they get the caret with their words selected. */
  const TYPED_BLOCKS = ['heading', 'text', 'eyebrow', 'quote'];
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

