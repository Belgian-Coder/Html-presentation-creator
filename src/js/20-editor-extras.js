//@ Section 20: constants and the start of `editorLayers`: set-up, buttons and keys. Continues in 20-extras-layers.
//@ uses: editor, runSafely, editorCommands, editorCanvas, DECK_ID, editorTools, editorGallery, editorLanguages, showToast, ui, editorInsert, editorIcons, editorBlocks, smartPlace (from 17-editor-core-editor, 03-helpers, 20c-commands-menus, 18-editor-canvas, 02-state, 19-tools-animations-2, 20-editor-gallery, 17-editor-languages, 03c-interface, 04-texts, 20-insert-gallery, 19b-icon-library, 19c-blocks, 20e-editor-smart-place)
//@ where: editor-only
  /* ===========================================================================
     20. EDITOR EXTRAS: layers, style and appearance tools, canvas helpers,
         slides, undo history (the object editorLayers)
     LAYERS
       Layers tab       every element of the slide as a tree, in the order of
                        the file (a later one lies on top; freely placed ones
                        lie above the rest). Click selects, Shift+click adds or
                        removes, the pointer over a row outlines the element,
                        the field above the list finds elements by name or text.
                        👁 hides an element while you edit; 🔒 locks it (no
                        clicking, dragging, moving, cutting or deleting). Kept in
                        the file as data-editor-hidden / data-editor-locked;
                        presenting ignores them.
       Names            double-click a row, or Name in the Element tab:
                        data-editor-name="Logo box" (only the editor shows it).
     STYLE
       Copy style       Ctrl+Alt+C / Ctrl+Alt+V (also in the Style section and
                        the right-click menu): size, colour, alignment, font,
                        weight, italic, line height, capitals; a shape's fill
                        and outline only go from a shape to a shape.
       Text size keys   Ctrl+Shift+. / Ctrl+Shift+, (> / < on a US keyboard).
       Front / back     Ctrl+Shift+] / Ctrl+Shift+[ for a freely placed element; Ctrl+] / Ctrl+[ one layer.
     APPEARANCE (Element tab, How it appears)
       Speed, Easing    style="animation-duration: 1.2s; animation-timing-function:
                        var(--ease-elastic)" (with the slide) or the transition-…
                        properties (on a click).
       Copy appearance  the way it appears, its effect, speed and easing, to the
                        selected element(s).
       ▶ Preview        plays how one element appears with the slide's own CSS
                        (also by itself when one of those changes).
     CANVAS
       Grid, Snap       switches under the canvas (G): a 40 px grid from the
                        slide's corner; free elements snap to it in 8 px steps,
                        to guides and to equal gaps (short bars show them).
                        Snap off places freely (as Alt while dragging).
       Line up          left … bottom of the slide (or of the card it is in).
       Pan              Space + drag, or the middle mouse button (zoomed in).
       Ctrl+drag        a copy stays where the element was.
       Distances        hold Alt with the pointer over another element: the gaps
                        to it (over the selection or the slide: to the edges).
       (The corner and rotate handles are in section 18, startDrag.)
     SLIDES
       Every slide      (Slide tab) this slide's transition or background on
                        every slide, one undo step.
       Overview         (O) every slide large: click to open, drag to move.
       ▶ Preview        (Slide tab) how this slide comes on after the one
                        before it, with the presentation's own CSS.
     LOGO (Presentation tab; a click on the logo on the canvas opens it)
       Replace, show, corner, size in the corner, large on the first and last
       slide: attributes of <div class="logo"> (see css/03). Slide tab: "No
       logo on this slide" (data-hide-logo on the <section>).
     UNDO HISTORY
       ▾ next to Undo   the last changes by name; a click goes back to just
                        before that change (Redo comes back).
       + Insert         (bar) the same list as Insert in the Element tab, at any
                        time: after the selected element, or at the end of the
                        slide; text boxes and shapes in the middle. It uses the
                        same pop-up list as the history (historyList).
     =========================================================================== */

  /** What Copy style takes (inline CSS); the shape ones only go from a shape to a shape. */
  const COPIED_STYLE = ['font-size', 'color', 'text-align', 'font-family', 'font-weight', 'font-style', 'line-height', 'text-transform', 'letter-spacing', 'border-radius', '--element-shadow', '--element-opacity', '--text-gradient', '--text-outline'];
  const COPIED_SHAPE_STYLE = ['--shape-fill', '--shape-stroke'];
  const COPIED_BOX_STYLE = ['align-content', 'padding', 'background-color', 'backdrop-filter', 'border', 'column-count'];   // (Text in its box, Room inside, Box: not to shapes or icons)
  /** Text styles (Style, Styles; the selection bar's Aa; Format menu): a whole look in one click. Each sets all of these
      properties ('' removes one: the slide design's own); the alignment stays. [id, interface text, values, size of its chip]. */
  const TEXT_STYLES = [
    ['title', 'editor.styleTitle', { 'font-family': 'var(--font-display)', 'font-size': '330%', 'font-weight': '700', 'font-style': '', 'line-height': '1.1', 'text-transform': '', color: '' }, '1.15em'],
    ['heading', 'editor.styleHeading', { 'font-family': 'var(--font-display)', 'font-size': '240%', 'font-weight': '700', 'font-style': '', 'line-height': '1.15', 'text-transform': '', color: '' }, '1em'],
    ['body', 'editor.styleBody', { 'font-family': 'var(--font-body)', 'font-size': '100%', 'font-weight': '400', 'font-style': '', 'line-height': '1.5', 'text-transform': '', color: '' }, '.85em'],
    ['caption', 'editor.styleCaption', { 'font-family': 'var(--font-body)', 'font-size': '75%', 'font-weight': '400', 'font-style': '', 'line-height': '1.3', 'text-transform': '', color: 'var(--color-text-muted)' }, '.75em'],
    ['label', 'editor.styleLabel', { 'font-family': 'var(--font-mono)', 'font-size': '75%', 'font-weight': '400', 'font-style': '', 'line-height': '1.3', 'text-transform': 'uppercase', color: 'var(--color-accent)' }, '.72em'],
    ['quote', 'editor.styleQuote', { 'font-family': 'var(--font-display)', 'font-size': '150%', 'font-weight': '400', 'font-style': 'italic', 'line-height': '1.3', 'text-transform': '', color: 'var(--color-accent)' }, '.95em'],
    ['plain', 'editor.stylePlain', { 'font-family': '', 'font-size': '', 'font-weight': '', 'font-style': '', 'line-height': '', 'text-transform': '', color: '' }, '.85em'],
  ];
  /** The properties a text style sets (built-in and your own). */
  const TEXT_STYLE_PROPS = Object.keys(TEXT_STYLES[0][2]);
  /** How fast an element appears (Element tab); '' keeps what the slide's CSS gives it. */
  const APPEAR_SPEEDS = [['', 'editor.speedNormal'], ['0.3s', 'editor.speedFast'], ['1.2s', 'editor.speedSlow'], ['2s', 'editor.speedVerySlow']];
  /** Where the logo sits (Presentation tab, Logo); '' is the top right corner. */
  const LOGO_CORNERS = [['', 'editor.logoTopRight'], ['top-left', 'editor.logoTopLeft'], ['bottom-right', 'editor.logoBottomRight'], ['bottom-left', 'editor.logoBottomLeft']];
  /** How it moves while it appears; the values are the theme's motion tokens (css/02). */
  const APPEAR_EASINGS = [['', 'editor.easeNormal'], ['var(--ease-in-out)', 'editor.easeSmooth'], ['var(--ease-elastic)', 'editor.easeSpringy'], ['linear', 'editor.easeEven']];

  /** Gives `target` the attribute `name` of `source`, or removes it when `source` has none (or an empty one). */
  function copyAttribute(source, target, name) {
    const value = source.getAttribute(name);
    if (value) target.setAttribute(name, value); else target.removeAttribute(name);
  }
  /** Gives `scene` the background of the slide `source`: colour, dim, gradient, picture and its slow drift. */
  function copySlideBackground(source, scene) {
    scene.style.backgroundColor = source.style.backgroundColor;
    ['--background-dim', '--background-gradient'].forEach(property => {
      const value = source.style.getPropertyValue(property);
      if (value) scene.style.setProperty(property, value); else scene.style.removeProperty(property);
    });
    if (source.hasAttribute('data-asset-background')) scene.setAttribute('data-asset-background', source.getAttribute('data-asset-background')); else scene.removeAttribute('data-asset-background');
    scene.toggleAttribute('data-background-drift', source.hasAttribute('data-background-drift'));
    if (!scene.getAttribute('style')) scene.removeAttribute('style');
  }
  /** The duration and delay (ms) and easing of each property of `known` from the lists of a computed transition, at its place in the lists
      (shorter lists repeat, as in CSS; 'all' stands for every known property): { property: { duration, easing, delay } }. */
  function transitionTimings({ properties, durations, easings, delays }, known) {
    const timings = {};
    properties.forEach((property, i) => (property === 'all' ? known : [property]).forEach(name => {
      timings[name] = { duration: durations[i % durations.length] ?? 0, easing: easings[i % easings.length], delay: delays[i % delays.length] ?? 0 };
    }));
    return timings;
  }

  const editorLayers = {
    copiedStyle: null,    // { values: { property: value or '' }, shape: true when copied from a shape }
    copiedAppear: null,   // { mode: 'always' | 'slide' | 'click', step, effect, speed, ease }
    layerFilter: '',      // the letters typed above the Layers list
    spaceHeld: false,
    grid: false,          // the grid on the canvas (Grid under the canvas, G)
    snapping: true,       // free elements snap to the grid, the middle and other elements while dragging

    /** Once, when the editor is built: the Layers tab's clicks (a double click renames) and row drags. */
    setUp() {
      if (this.setUpDone) return;
      this.setUpDone = true;
      const body = editor.element.querySelector('.editor-panel-body');
      body.addEventListener('click', event => {
        const button = event.target.closest('button[data-layer-action]');
        if (!button || button.disabled) return;
        button.blur();   // the element keys work right away
        const path = button.dataset.path;
        const rename = button.dataset.layerAction === 'select' && event.detail === 2 && !event.shiftKey;   // a double-click
        runSafely('editor layers: ' + button.dataset.layerAction, () => this.onLayerButton(button, event.shiftKey));
        const label = rename && body.querySelector('.layer-label[data-path="' + path + '"]');   // the redrawn row
        if (label) runSafely('editor layers: rename', () => this.startRename(label));
      });
      body.addEventListener('pointerdown', event => this.startRowDrag(event));
      body.addEventListener('keydown', event => {   // Alt+↑ / Alt+↓ on a row: one place up or down (the keyboard's way to drag)
        if (event.altKey && (event.key === 'ArrowUp' || event.key === 'ArrowDown') && event.target.matches('.layer-label')) { event.preventDefault(); event.stopPropagation(); this.stepRow(this.elementOf(event.target), event.key === 'ArrowUp' ? -1 : 1); }
      });
      body.addEventListener('pointerover', event => {
        const row = event.target.closest('.layer-row');
        this.showHover(row ? this.elementOf(row.querySelector('.layer-label')) : null);
      });
      body.addEventListener('pointerleave', () => this.showHover(null));
      body.addEventListener('input', event => {
        if (!event.target.matches('.layer-filter')) return;
        this.layerFilter = event.target.value;
        this.applyLayerFilter(body);
      });
      this.setUpOverview();
      const area = editor.element.querySelector('.editor-canvas-scroll');
      area.addEventListener('pointerdown', event => this.startPan(event), true);   // before the canvas selects or drags
      area.addEventListener('scroll', () => editorCommands.placeBar(), { passive: true });   // the selection bar follows a scrolled canvas
      area.addEventListener('mousedown', event => { if (event.button === 1) event.preventDefault(); });   // no auto-scroll circle
      window.addEventListener('keyup', event => { if (event.key === ' ') this.setSpace(false); if (event.key === 'Alt') this.showDistances(null); });
      // Alt with the pointer over another element: the distances between it and the selection
      area.addEventListener('pointermove', event => { this.lastPointer = event; this.showDistances(event.altKey && !event.buttons ? event : null); });
      area.addEventListener('pointerleave', () => this.showDistances(null));
      window.addEventListener('keydown', event => {
        if (event.key !== 'Alt' || !this.lastPointer || !editor.element || !editor.element.contains(this.lastPointer.target)) return;
        this.showDistances(this.lastPointer);
        if (editorCanvas.stageElement && editorCanvas.stageElement.querySelector('.editor-distance')) editorCommands.altAlone = false;   // Alt for the distances: not the menu bar's Alt (section 20c)
      });
      window.addEventListener('blur', () => this.setSpace(false));
      try { const view = JSON.parse(localStorage.getItem(DECK_ID + '-editor.view') || '{}'); this.grid = view.grid === true; this.snapping = view.snapping !== false; }
      catch (e) { /* no storage: the defaults */ }
      this.showView();
    },

    /* ======== KEYS AND BUTTONS ======== */

    /** Runs the button action `action` of this object (the editor asks here first); true when it was one of these. */
    runAction(action, button) {
      const actions = {
        'text-style': () => { this.closeHistory(); this.applyTextStyle(button.dataset.style); },
        'text-style-new': () => this.startNamingStyle(),
        'text-style-cancel': () => { this.namingStyle = false; editor.renderPanel(); },
        'text-style-remove': () => this.removeTextStyle(button.dataset.style),
        'copy-style': () => this.copyStyle(),
        'paste-style': () => this.pasteStyle(),
        'copy-appear': () => this.copyAppear(),
        'preview-appear': () => this.previewAppear(editorCanvas.selected),
        'preview-transition': () => this.previewTransition(),
        'pick-gradient': () => { this.closeHistory(); editorTools.setBackgroundGradient(button.dataset.value); },
        'set-background': () => { this.closeHistory(); editorTools.setBackground({ colour: button.dataset.colour, asset: button.dataset.asset }); },
        'pick-field': () => { this.closeHistory(); editorGallery.choose(button.dataset.value); },
        'pick-language': () => { this.closeHistory(); editorLanguages.choose(button.dataset.value); },
        // (pick-theme stays: it is the action name that the theme tiles of the sheet and the checks share, not a word shown to anyone)
        'pick-theme': () => editor.pickTheme(button.dataset.name, () => this.closeHistory()),
        'pick-transition': () => { this.closeHistory(); editor.setTransition(button.dataset.value); },
        'paste-appear': () => this.pasteAppear(),
        'view-grid': () => { this.setView({ grid: !this.grid }); showToast(ui(this.grid ? 'editor.gridOn' : 'editor.gridOff')); },   // (the small button says what it did)
        overview: () => this.openOverview(),
        history: () => this.openHistory(button),
        'insert-menu': () => editorInsert.open(button),
        'select-first': () => { const first = this.listedLayers()[0]; if (first) editorCanvas.selectElement(first); else editorInsert.open(button); },   // (the Element tab with nothing selected)
        'insert-tab': () => editorInsert.showTab(button.dataset.tab),
        'insert-new-slide': () => { this.closeHistory(); editor.openTemplateDialog(); },
        'insert-icon': () => { this.closeHistory(); editorIcons.insertNamed(button.dataset.icon); },
        'insert-block': () => { this.closeHistory(); editorBlocks.insert(button.dataset.name); },
        'insert-kind': () => { this.closeHistory(); smartPlace.remember(button); editorCanvas.insertBlock(button.dataset.kind); },
        'history-go': () => this.undoSteps(Number(button.dataset.steps) || 0),
        'transition-all': () => { this.closeHistory(); this.useOnEverySlide(scene => ['data-transition', 'data-transition-speed'].forEach(name => copyAttribute(editor.selected, scene, name))); },
        'clear-picks': () => { editor.slidePicks = null; editor.renderSlideList(); editor.renderPanel(); },   // (round 296: the picked slides let go, as Esc does)
        'advance-all': () => { this.closeHistory(); this.useOnEverySlide(scene => copyAttribute(editor.selected, scene, 'data-advance')); },   // moves on by itself after the same seconds on every slide (a corner screen)
        'background-all': () => this.useOnEverySlide(scene => copySlideBackground(editor.selected, scene)),
        'overview-open': () => { const scene = this.sceneNamed(button.dataset.name); this.flyOverviewPicture(button, false); editor.closeDialog(); if (scene) editor.select(scene); },
        'view-snap': () => { this.setView({ snapping: !this.snapping }); showToast(ui(this.snapping ? 'editor.snapOn' : 'editor.snapOff')); },
      };
      ['left', 'centre', 'right', 'top', 'middle', 'bottom'].forEach(side => { actions['line-up-' + side] = () => this.lineUp(side); });
      if (actions[action]) { runSafely('editor: ' + action, actions[action]); return true; }
      return false;
    },
    /** "+ Save as style": the Element tab with a name field for the new style in its Style section. */
    startNamingStyle() {
      this.closeHistory();
      this.namingStyle = true;
      editor.panelTab = 'element';
      editor.renderPanel();
      editorCommands.openDock('right');
      const field = editor.element.querySelector('.editor-panel-body [data-tool-field="newTextStyle"]');
      editor.unfoldAround(field);   // (Style folded: it opens, so the name field can be typed in)
      if (field) field.focus();
    },
    /** Undoes the last `steps` changes at once (the History list); more than one: a message names them all. */
    undoSteps(steps) {
      const names = editor.history.slice(-steps).reverse().map(step => step.label || ui('editor.historyChange'));
      this.closeHistory();
      for (let i = 0; i < steps; i++) editor.undo();
      if (steps > 1) showToast(ui('editor.undidMany', { count: steps, what: names.join(', ') }), 'undo');
    },
    /** Ctrl+Alt+C / Ctrl+Alt+V and Space (pan); only while no text or field has the keyboard. True when used. */
    onKey(event) {
      const withModifier = event.ctrlKey || event.metaKey;
      const key = event.key.toLowerCase();
      if (withModifier && event.altKey && !event.shiftKey && (key === 'c' || key === 'v')) {
        if (!editorCanvas.selected) return false;
        event.preventDefault();
        if (key === 'c') this.copyStyle(); else this.pasteStyle();
        return true;
      }
      if (key === 'g' && !withModifier && !event.altKey && !event.shiftKey) { event.preventDefault(); this.setView({ grid: !this.grid }); return true; }
      if (withModifier && event.shiftKey && !event.altKey && (event.code === 'Period' || event.code === 'Comma') && editorCanvas.selected) {
        event.preventDefault();
        this.stepTextSize(event.code === 'Period' ? 1 : -1);
        return true;
      }
      if (key === 'o' && !withModifier && !event.altKey && !event.shiftKey) { event.preventDefault(); this.openOverview(); return true; }
      if (withModifier && !event.altKey && (event.code === 'BracketRight' || event.code === 'BracketLeft') && editorCanvas.selected && editorCanvas.isFree(editorCanvas.selected)) {
        event.preventDefault();   // with Shift: to the front / back; without: one layer (section 19)
        editor.runAction(event.code === 'BracketRight' ? (event.shiftKey ? 'to-front' : 'layer-forward') : (event.shiftKey ? 'to-back' : 'layer-back'));
        return true;
      }
      if (event.key === ' ' && !withModifier && !event.altKey && this.canPan()) {
        event.preventDefault();
        this.setSpace(true);
        return true;
      }
      return false;
    },
