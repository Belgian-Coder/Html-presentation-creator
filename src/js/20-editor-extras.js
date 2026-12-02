//@ Section 20: constants and the start of `editorLayers`: buttons and keys, Layers tab, names.
//@ uses: editor, editorCanvas, escapeHtml, editorTools, showToast, runSafely, editorCommands, DECK_ID (from 17-editor-core, 18-editor-canvas, 03-helpers, 19-tools-animations, 20c-commands-menus, 02-state)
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
    ['title', 'editor.styleTitle', { 'font-family': 'var(--font-display)', 'font-size': '200%', 'font-weight': '700', 'font-style': '', 'line-height': '1.1', 'text-transform': '', color: '' }, '1.15em'],
    ['heading', 'editor.styleHeading', { 'font-family': 'var(--font-display)', 'font-size': '150%', 'font-weight': '700', 'font-style': '', 'line-height': '1.15', 'text-transform': '', color: '' }, '1em'],
    ['body', 'editor.styleBody', { 'font-family': 'var(--font-body)', 'font-size': '', 'font-weight': '400', 'font-style': '', 'line-height': '1.5', 'text-transform': '', color: '' }, '.85em'],
    ['caption', 'editor.styleCaption', { 'font-family': 'var(--font-body)', 'font-size': '75%', 'font-weight': '400', 'font-style': '', 'line-height': '1.3', 'text-transform': '', color: 'var(--color-text-muted)' }, '.75em'],
    ['label', 'editor.styleLabel', { 'font-family': 'var(--font-mono)', 'font-size': '75%', 'font-weight': '400', 'font-style': '', 'line-height': '1.3', 'text-transform': 'uppercase', color: 'var(--color-accent)' }, '.72em'],
    ['quote', 'editor.styleQuote', { 'font-family': 'var(--font-display)', 'font-size': '125%', 'font-weight': '400', 'font-style': 'italic', 'line-height': '1.3', 'text-transform': '', color: 'var(--color-accent)' }, '.95em'],
    ['plain', 'editor.stylePlain', { 'font-family': '', 'font-size': '', 'font-weight': '', 'font-style': '', 'line-height': '', 'text-transform': '', color: '' }, '.85em'],
  ];
  /** The properties a text style sets (built-in and your own). */
  const TEXT_STYLE_PROPS = Object.keys(TEXT_STYLES[0][2]);
  /** How fast an element appears (Element tab); '' keeps what the slide's CSS gives it. */
  const APPEAR_SPEEDS = [['', 'editor.speedNormal'], ['0.3s', 'editor.speedFast'], ['1.2s', 'editor.speedSlow'], ['2s', 'editor.speedVerySlow']];
  /** How it moves while it appears; the values are the theme's motion tokens (css/02). */
  /** Where the logo sits (Presentation tab, Logo); '' is the top right corner. */
  const LOGO_CORNERS = [['', 'editor.logoTopRight'], ['top-left', 'editor.logoTopLeft'], ['bottom-right', 'editor.logoBottomRight'], ['bottom-left', 'editor.logoBottomLeft']];
  const APPEAR_EASINGS = [['', 'editor.easeNormal'], ['var(--ease-in-out)', 'editor.easeSmooth'], ['var(--ease-elastic)', 'editor.easeSpringy'], ['linear', 'editor.easeEven']];

  const editorLayers = {
    copiedStyle: null,    // { values: { property: value or '' }, shape: true when copied from a shape }
    copiedAppear: null,   // { mode: 'always' | 'slide' | 'click', step, effect, speed, ease }
    layerFilter: '',      // the letters typed above the Layers list
    spaceHeld: false,
    grid: false,          // the grid on the canvas (Grid under the canvas, G)
    snapping: true,       // free elements snap to the grid, the middle and other elements while dragging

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
        if (event.altKey && (event.key === 'ArrowUp' || event.key === 'ArrowDown') && event.target.matches('.layer-label')) { event.preventDefault(); this.stepRow(event.target, event.key === 'ArrowUp' ? -1 : 1); }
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

    /* ---- Buttons and keys ---- */
    runAction(action, button) {
      const actions = {
        'text-style': () => { this.closeHistory(); this.applyTextStyle(button.dataset.style); },
        'text-style-new': () => {   // "+ Save as style": a name field in the Style section
          this.closeHistory();
          this.namingStyle = true;
          editor.panelTab = 'element';
          editor.renderPanel();
          editorCommands.openDock('right');
          const field = editor.element.querySelector('.editor-panel-body [data-tool-field="newTextStyle"]');
          editor.unfoldAround(field);   // (Style folded: it opens, so the name field can be typed in)
          if (field) field.focus();
        },
        'text-style-cancel': () => { this.namingStyle = false; editor.renderPanel(); },
        'text-style-remove': () => this.removeTextStyle(button.dataset.style),
        'copy-style': () => this.copyStyle(),
        'paste-style': () => this.pasteStyle(),
        'copy-appear': () => this.copyAppear(),
        'preview-appear': () => this.previewAppear(editorCanvas.selected),
        'preview-transition': () => this.previewTransition(),
        'pick-gradient': () => { this.closeHistory(); editorTools.setBackgroundGradient(button.dataset.value); },
        'pick-field': () => { this.closeHistory(); editorGallery.choose(button.dataset.value); },
        'pick-theme': () => { this.closeHistory(); editor.pickTheme(button.dataset.name); },
        'pick-transition': () => { this.closeHistory(); editor.setTransition(button.dataset.value); },
        'paste-appear': () => this.pasteAppear(),
        'view-grid': () => { this.setView({ grid: !this.grid }); showToast(ui(this.grid ? 'editor.gridOn' : 'editor.gridOff')); },   // (the small button says what it did)
        overview: () => this.openOverview(),
        history: () => this.openHistory(button),
        'insert-menu': () => this.openInsertMenu(button),
        'insert-kind': () => { this.closeHistory(); editorCanvas.insertBlock(button.dataset.kind); },
        'history-go': () => {
          const steps = Number(button.dataset.steps) || 0;
          const names = editor.history.slice(-steps).reverse().map(step => step.label || ui('editor.historyChange'));
          this.closeHistory();
          for (let i = 0; i < steps; i++) editor.undo();
          if (steps > 1) showToast(ui('editor.undidMany', { count: steps, what: names.join(', ') }), 'undo');   // (all of them named, not only the last)
        },
        'apply-all-menu': () => {   // Slide tab: the two deck-wide actions in one menu (the same transition, the same timing)
          const picked = editor.pickedSlides();
          const item = (action, key, pickedKey) => '<button role="menuitem" data-action="' + action + '" title="' + escapeHtml(ui(action === 'transition-all' ? 'editor.transitionAllTooltip' : 'editor.advanceAllTooltip')) + '">' + escapeHtml(picked ? ui(pickedKey, { count: picked.length }) : ui(key)) + '</button>';
          this.openList(button, 'editor-apply-menu', item('transition-all', 'editor.sameTransitionAll', 'editor.sameTransitionPicked') + item('advance-all', 'editor.sameTimingAll', 'editor.sameTimingPicked'));
        },
        'transition-all': () => { this.closeHistory(); this.useOnEverySlide(scene => {
          const value = editor.selected.getAttribute('data-transition'), speed = editor.selected.getAttribute('data-transition-speed');
          if (value) scene.setAttribute('data-transition', value); else scene.removeAttribute('data-transition');
          if (speed) scene.setAttribute('data-transition-speed', speed); else scene.removeAttribute('data-transition-speed');   // (its speed too)
        }); },
        'advance-all': () => { this.closeHistory(); this.useOnEverySlide(scene => {   // Moves on by itself after … seconds: the same on every slide (a corner screen)
          const seconds = editor.selected.getAttribute('data-advance');
          if (seconds) scene.setAttribute('data-advance', seconds); else scene.removeAttribute('data-advance');
        }); },
        'background-all': () => this.useOnEverySlide(scene => {
          const source = editor.selected;
          scene.style.backgroundColor = source.style.backgroundColor;
          const dim = source.style.getPropertyValue('--background-dim');
          if (dim) scene.style.setProperty('--background-dim', dim); else scene.style.removeProperty('--background-dim');
          const gradient = source.style.getPropertyValue('--background-gradient');
          if (gradient) scene.style.setProperty('--background-gradient', gradient); else scene.style.removeProperty('--background-gradient');
          if (source.hasAttribute('data-asset-background')) scene.setAttribute('data-asset-background', source.getAttribute('data-asset-background')); else scene.removeAttribute('data-asset-background');
          scene.toggleAttribute('data-background-drift', source.hasAttribute('data-background-drift'));   // (it moves slowly there too, or not)
          if (!scene.getAttribute('style')) scene.removeAttribute('style');
        }),
        'overview-open': () => { const scene = this.sceneNamed(button.dataset.name); this.flyOverviewPicture(button, false); editor.closeDialog(); if (scene) editor.select(scene); },
        'view-snap': () => { this.setView({ snapping: !this.snapping }); showToast(ui(this.snapping ? 'editor.snapOn' : 'editor.snapOff')); },
        'line-up-left': () => this.lineUp('left'), 'line-up-centre': () => this.lineUp('centre'), 'line-up-right': () => this.lineUp('right'),
        'line-up-top': () => this.lineUp('top'), 'line-up-middle': () => this.lineUp('middle'), 'line-up-bottom': () => this.lineUp('bottom'),
      };
      if (actions[action]) { runSafely('editor: ' + action, actions[action]); return true; }
      return false;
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
        editorTools.runAction(event.code === 'BracketRight' ? (event.shiftKey ? 'to-front' : 'layer-forward') : (event.shiftKey ? 'to-back' : 'layer-back'));
        return true;
      }
      if (event.key === ' ' && !withModifier && !event.altKey && this.canPan()) {
        event.preventDefault();
        this.setSpace(true);
        return true;
      }
      return false;
    },

    /* ======== LAYERS ======== */

    /* ---- Layers tab ---- */
    /** True when the element (or a parent of it) is locked in the Layers tab. */
    isLocked(element) { return !!element && !!element.closest && !!element.closest('[data-editor-locked]'); },
    /** True (with a message) when one of the elements is locked: the caller does nothing then. */
    refuses(list) {
      if (!list.some(item => this.isLocked(item))) return false;
      showToast(ui('editor.lockedNote'));
      return true;
    },
    /** Deleting or cutting: also refused when a locked element is inside (moving a container takes it along). */
    refusesRemoval(list) {
      if (!list.some(item => this.isLocked(item) || !!item.querySelector('[data-editor-locked]'))) return false;
      showToast(ui(list.some(item => this.isLocked(item)) ? 'editor.lockedNote' : 'editor.lockedWithin'));
      return true;
    },
    /** True (with a message) when a new block would go into a container locked in the Layers tab (it would be locked too):
        after `anchor`, or (no anchor) on the slide; placeBlock (section 18) decides the place the same way. */
    refusesInto(anchor, free) {
      const scene = editorCanvas.scene;
      if (!scene) return false;
      const parent = anchor ? anchor.parentElement : free ? scene : (scene.querySelector(':scope > .content') || scene);
      if (!parent || parent === scene || !this.isLocked(parent)) return false;
      showToast(ui('editor.lockedInside'));
      return true;
    },
    /** A copy (duplicate, paste) starts unlocked and visible. */
    unmark(node) {
      [node].concat(Array.from(node.querySelectorAll('[data-editor-locked], [data-editor-hidden], [data-anchor], [data-connect]'))).forEach(item => {
        item.removeAttribute('data-editor-locked');
        item.removeAttribute('data-editor-hidden');
        item.removeAttribute('data-anchor');   // a copy is no end of a connected arrow, and a copied arrow follows nothing (section 19)
        item.removeAttribute('data-connect');
      });
    },
    elementOf(button) {
      return button && button.dataset.path ? editorCanvas.elementAtPath(button.dataset.path.split('/').filter(Boolean).map(Number)) : null;
    },
    /** The elements listed: those Tab goes through, and also the ones hidden while editing. */
    layerElements() {
      const scene = editorCanvas.scene;
      if (!scene) return [];
      const shown = element => {   // not see-through on the still slide (e.g. an item that only appears while the script runs)
        for (let node = element; node && node !== scene; node = node.parentElement) {
          const style = getComputedStyle(node);
          if (style.opacity === '0' || style.display === 'none') return false;
          if (style.visibility === 'hidden' && !node.closest('[data-editor-hidden]')) return false;
        }
        return true;
      };
      return Array.from(scene.querySelectorAll('*')).filter(element =>
        !element.closest('svg, .speaker-notes, [hidden]') && !INLINE_TAGS.has(element.tagName) && !element.matches('[data-editor-wrap]') &&
        element.getBoundingClientRect().width > 0 && shown(element));
    },
    /** The icon of a row: what the element is (the first selector that fits; a box when none does). */
    LAYER_ICONS: [['img, .image-frame', 'image'], ['video, .video-frame', 'video'], ['audio, .sound-badge', 'music'], ['h1, h2, h3, h4, h5, h6', 'heading'], ['ul, ol', 'list'], ['table', 'table'], ['.chart', 'chart'],
      ['.shape, .icon-art', 'shapes'], ['a, button', 'link'], ['p, li, span, blockquote, label', 'text']],
    layerIcon(element) {
      const kind = this.LAYER_ICONS.find(([selector]) => element.matches(selector));
      return uiIcon(kind ? kind[1] : 'square', 'layer-kind');
    },
    panelHtml() {
      const scene = editorCanvas.scene;
      if (!scene) return '';
      const list = this.layerElements().filter(element => element.children.length || !element.matches('.content'));   // (an empty slide's bare content box is no layer: the list says so)
      const listed = new Set(list);
      const rows = list.map(element => {
        let depth = 0;
        for (let node = element.parentElement; node && node !== scene; node = node.parentElement) if (listed.has(node)) depth++;
        const path = editorCanvas.pathOf(element).join('/');
        const hidden = element.hasAttribute('data-editor-hidden'), locked = element.hasAttribute('data-editor-locked');
        const button = (action, icon, label, on) => '<button class="layer-' + (on === undefined ? 'act' : 'toggle' + (on ? ' is-on' : '')) + '" data-layer-action="' + action + '" data-path="' + path + '"' + (on === undefined ? '' : ' aria-pressed="' + on + '"') +
          ' title="' + escapeHtml(ui(label)) + '" aria-label="' + escapeHtml(ui(label)) + '">' + uiIcon(icon) + '</button>';   // (a toggle has a state: on or off; an action has none)
        const find = (this.cleanName(element.getAttribute('data-editor-name')) + ' ' + editorTools.textOf(element)).toLowerCase();   // what the find field looks in
        return '<li data-find="' + escapeHtml(find) + '" class="layer-row' + (element === editorCanvas.selected ? ' is-selected' : '') + (editorTools.group.includes(element) ? ' is-grouped' : '') +
          (hidden ? ' is-hidden' : '') + (locked ? ' is-locked' : '') + '" style="--depth: ' + Math.min(depth, 8) + '">' +
          '<span class="layer-grip" aria-hidden="true">' + uiIcon('grip') + '</span>' + this.layerIcon(element) +
          '<button class="layer-label" data-layer-action="select" data-path="' + path + '" title="' + escapeHtml(editorTools.textOf(element).slice(0, 120)) + '">' + escapeHtml(this.layerName(element)) +
          (editorCanvas.isFree(element) ? ' <small>' + escapeHtml(ui('editor.layerFree')) + '</small>' : '') + '</button>' +
          button('rename', 'edit', 'editor.layerRename') +
          button('hide', hidden ? 'eyeOff' : 'eye', hidden ? 'editor.layerShow' : 'editor.layerHide', hidden) +
          button('lock', locked ? 'lock' : 'lockOpen', locked ? 'editor.layerUnlock' : 'editor.layerLock', locked) + '</li>';
      });
      return editor.hintHtml('layers', 'editor.layersHint') +
        '<input type="search" class="layer-filter" value="' + escapeHtml(this.layerFilter) + '" placeholder="' + escapeHtml(ui('editor.layerFilter')) + '" aria-label="' + escapeHtml(ui('editor.layerFilter')) + '">' +
        '<p class="editor-note layer-none" hidden data-ui="editor.layerNone"></p>' +
        (rows.length ? '<ol class="editor-layers">' + rows.join('') + '</ol>' : emptyState('layers', 'editor.noLayers', 'editor.emptyLayersNext', '<button data-action="insert-menu" data-ui="editor.insertMenu"></button>'));
    },
    /** Hides the rows whose label does not have the typed letters (a parent of a match stays, so you see where it is). */
    applyLayerFilter(container) {
      const wanted = this.layerFilter.trim().toLowerCase();
      const rows = Array.from(container.querySelectorAll('.layer-row'));
      const matches = row => !wanted || (row.dataset.find || '').includes(wanted);
      rows.forEach(row => { row.hidden = !matches(row); });
      const none = container.querySelector('.layer-none');
      if (none) none.hidden = !wanted || rows.some(row => !row.hidden);
      if (!wanted) return;
      rows.forEach((row, index) => {   // a match shows the rows above it that hold it (smaller depth)
        if (row.hidden) return;
        let depth = parseFloat(row.style.getPropertyValue('--depth')) || 0;
        for (let i = index - 1; i >= 0 && depth > 0; i--) {
          const above = parseFloat(rows[i].style.getPropertyValue('--depth')) || 0;
          if (above < depth) { rows[i].hidden = false; depth = above; }
        }
      });
    },
    onLayerButton(button, shift) {
      const action = button.dataset.layerAction;
      if (editorTools.playStep >= 0) editorTools.stopPlaying();   // the still slide again (paths stay the same)
      const element = this.elementOf(button);
      if (!element) return;
      if (action === 'rename') { this.startRename(button.closest('.layer-row').querySelector('.layer-label')); return; }   // (the name is typed in the row)
      if (action === 'select') {
        if (shift) editorTools.toggleGroup(element);
        else { editorTools.group = []; editorTools.drawGroup(); editorCanvas.selectElement(element); }   // a plain click in the list: only this one
        editor.panelTab = 'layers';
        editor.renderPanel();
        if (editorCanvas.zoom > 1 && editorCanvas.selected) editorCanvas.scrollToSelection();
        return;
      }
      this.toggle(element, action === 'hide' ? 'data-editor-hidden' : 'data-editor-locked');
    },
    toggle(element, attribute) {
      editorCanvas.change(() => element.toggleAttribute(attribute));
      showToast(ui({ 'data-editor-hidden': element.hasAttribute(attribute) ? 'editor.layerHidden' : 'editor.layerShown',
        'data-editor-locked': element.hasAttribute(attribute) ? 'editor.layerLocked' : 'editor.layerUnlocked' }[attribute]));
    },
    /** Dragging a row: a copy of it follows the pointer, a line shows where the element lands (before another element of the same box, or last).
        A press without moving is a click. Esc cancels. On a touch screen only the grip drags (the rest scrolls). */
    startRowDrag(event) {
      const row = event.target.closest('.layer-row');
      if (!row || event.button !== 0 || event.target.closest('.layer-toggle, .layer-act, .layer-rename') || (event.pointerType !== 'mouse' && !event.target.closest('.layer-grip'))) return;
      const element = this.elementOf(row.querySelector('.layer-label'));
      if (!element) return;
      const list = row.parentElement, rect = row.getBoundingClientRect(), startY = event.clientY;
      let ghost = null, line = null, before = null, valid = false;
      const rows = () => Array.from(list.querySelectorAll('.layer-row:not([hidden])')).map(item => ({ item, element: this.elementOf(item.querySelector('.layer-label')) }));
      const move = e => {
        if (!ghost) {
          if (Math.abs(e.clientY - startY) < 5) return;
          ghost = row.cloneNode(true);
          ghost.className += ' layer-ghost';
          Object.assign(ghost.style, { left: rect.left + 'px', width: rect.width + 'px' });
          line = document.createElement('i');
          line.className = 'layer-drop';
          list.append(line);
          editor.element.append(ghost);
          row.classList.add('is-dragging');
        }
        ghost.style.top = rect.top + (e.clientY - startY) + 'px';
        // the line: before the first other element of the same box whose row middle is below the pointer; else after the last one (and what it holds)
        const all = rows(), same = all.filter(entry => entry.element && entry.element !== element && entry.element.parentElement === element.parentElement);
        const next = same.find(entry => { const box = entry.item.getBoundingClientRect(); return e.clientY < box.top + box.height / 2; });
        before = next ? next.element : null;
        valid = same.length > 0 && element.nextElementSibling !== before;
        const last = same.length ? all.filter(entry => entry.element && same[same.length - 1].element.contains(entry.element)).pop().item : null;
        line.hidden = !valid;
        if (valid) { line.style.top = (next ? next.item.offsetTop : last.offsetTop + last.offsetHeight) - 1 + 'px'; line.style.setProperty('--depth', (next || same[same.length - 1]).item.style.getPropertyValue('--depth')); }
      };
      const finish = apply => {
        ['pointermove', 'pointerup', 'pointercancel'].forEach(type => window.removeEventListener(type, type === 'pointermove' ? move : up, true));
        window.removeEventListener('keydown', cancel, true);
        if (!ghost) return;
        ghost.remove(); line.remove(); row.classList.remove('is-dragging');
        const stop = e => e.stopPropagation();   // (the click that follows the drop is not a selection)
        window.addEventListener('click', stop, { capture: true, once: true });
        setTimeout(() => window.removeEventListener('click', stop, true), 0);
        if (apply && valid) this.moveRow(element, before);
      };
      const up = () => finish(true);
      const cancel = e => { if (e.key === 'Escape') { e.stopPropagation(); finish(false); } };
      window.addEventListener('pointermove', move, true);
      window.addEventListener('pointerup', up, true);
      window.addEventListener('pointercancel', up, true);
      window.addEventListener('keydown', cancel, true);
    },
    /** The element goes before `before` (or last) in its box: one undo step. */
    moveRow(element, before) {
      if (this.refuses([element])) return;
      editor.nextLabel = ui('editor.layerMoved');
      editorCanvas.change(() => element.parentElement.insertBefore(element, before));
      editor.nextLabel = null;
    },
    /** Alt+arrow on a row: the element swaps places with the one above or below it in its box. */
    stepRow(label, direction) {
      const element = this.elementOf(label), other = element && (direction < 0 ? element.previousElementSibling : element.nextElementSibling);
      if (!other) return;
      this.moveRow(element, direction < 0 ? other : other.nextElementSibling);
    },
    /** An outline on the slide around the element whose row the pointer is over. */
    showHover(element) {
      const overlay = editorCanvas.stageElement && editorCanvas.stageElement.querySelector('.editor-overlay');
      if (!overlay) return;
      let box = overlay.querySelector('.editor-hover-box');
      if (!element || !editorCanvas.scene || !editorCanvas.scene.contains(element)) { if (box) box.hidden = true; return; }
      if (!box) { box = document.createElement('div'); box.className = 'editor-hover-box'; overlay.appendChild(box); }
      const rect = editorCanvas.boxInStage(element);
      box.hidden = false;
      Object.assign(box.style, { left: rect.left + 'px', top: rect.top + 'px', width: rect.width + 'px', height: rect.height + 'px' });
    },

    /* ---- Names (only for the editor) ---- */
    startRename(label) {
      const element = this.elementOf(label);
      if (!element) return;
      const field = document.createElement('input');
      field.className = 'layer-rename';
      field.value = element.getAttribute('data-editor-name') || '';
      field.maxLength = 60;
      field.placeholder = editorTools.textOf(element).slice(0, 40) || editorTools.labelOf(element);
      field.setAttribute('aria-label', ui('editor.elementName'));
      label.replaceWith(field);
      field.focus();
      let done = false;
      const finish = keep => {
        if (done) return;
        done = true;
        if (keep) this.setName(element, field.value); else editor.renderPanel();
      };
      field.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === 'Escape') {   // its own Enter and Esc (Esc must not reach the editor: that would keep the name)
          event.preventDefault();
          event.stopPropagation();
          finish(event.key === 'Enter');
        } else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') finish(true);   // the name first, then the editor saves (the key goes on)
      });
      field.addEventListener('blur', () => {
        // a click elsewhere: keep the name without redrawing the panel now (a redraw would swallow that click)
        if (done) return;
        done = true;
        const value = this.cleanName(field.value);
        if (value !== (element.getAttribute('data-editor-name') || '') && editorCanvas.scene && editorCanvas.scene.contains(element)) {
          editorCanvas.finishTyping();
          editor.record();
          this.applyName(element, value);
          editorCanvas.writeBack();
          editor.renderSlideList();
        }
        const refresh = () => { if (field.isConnected) editor.renderPanel(); };   // only if nothing redrew it meanwhile
        document.addEventListener('pointerup', () => setTimeout(refresh, 0), { once: true, capture: true });
        setTimeout(refresh, 600);   // left with the keyboard (Tab): no pointerup comes
      });
    },
    /** '' removes the name. */
    setName(element, name) {
      const value = this.cleanName(name);
      if (value === element.getAttribute('data-editor-name') || (!value && !element.hasAttribute('data-editor-name'))) { editor.renderPanel(); return; }
      editorCanvas.change(() => this.applyName(element, value));
    },
    cleanName(name) { return String(name || '').replace(/\s+/g, ' ').trim().slice(0, 60).replace(/[\uD800-\uDBFF]$/, '').trim(); },   // never half an emoji
    /** Inside a change (Element tab field, or setName above). */
    applyName(element, name) {
      const value = this.cleanName(name);
      if (value) element.setAttribute('data-editor-name', value); else element.removeAttribute('data-editor-name');
    },
    nameFieldHtml(element) {
      return editor.field('editor.elementName', '<input data-element-field="editorName" maxlength="60" value="' + escapeHtml(element.getAttribute('data-editor-name') || '') + '" placeholder="' + escapeHtml(editorTools.textOf(element).slice(0, 40)) + '">', ui('editor.elementNameNote'));
    },

    /* ======== STYLE ======== */

    /* ---- Copy style ---- */
