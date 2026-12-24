//@ Section 20c: COMMAND_ICONS, COMMAND_INTERNET, SUBMENU_ICONS, PALETTE_GROUPS, commandScore, paletteSort, TIPS, editorTour (guided tour), editorA11y, editorTip, second half of 20c-editor-commands.
//@ uses: editor, editorCommands, deck, root, editorLayers, clamp, agenda, editorBlocks, modalWindow, markInterface (from 17-editor-core-editor, 20c-commands-menus, 02-state, 20-editor-extras, 03-helpers, 19c-blocks, 09-controls-modal, 07-components-agenda-morph, 03c-interface)
//@ where: editor-only
  /** One icon per command (UI_ICONS name) for the menus and "find an action"; a command without one gets the icon of its group. */
  const COMMAND_ICONS = {
    'share-export': 'send', save: 'save', 'save-as': 'download', new: 'plus', versions: 'history', 'review-copy': 'users', 'export-clean': 'send', 'export-no-presenter': 'package', 'export-slides-only': 'slide', 'show-pack': 'package', 'narrated-copy': 'mic', 'save-one-language': 'globe',
    'export-pdf': 'printer', 'print-handout': 'printer', 'print-lines': 'printer', 'print-cues': 'printer', 'reading-version': 'book', 'save-pictures': 'image', 'export-pptx': 'image', 'export-carousel': 'image', 'export-thumbnail': 'image', 'export-video': 'video', 'record-take': 'video', 'review-import': 'comment', 'import-slides': 'upload', 'import-office': 'file', 'export-transcript': 'text', transcripts: 'type', 'open-shared-copy': 'file', 'media-inventory': 'image', 'shrink-file': 'minimize', play: 'present', 'play-narrated': 'mic',
    settings: 'settings', 'tech-check': 'check', connect: 'panel', 'operator-window': 'panel', 'overlay-window': 'panel', 'obs-window': 'video', close: 'close',
    undo: 'undo', redo: 'redo', history: 'history', cut: 'cut', copy: 'copy', paste: 'clipboard', duplicate: 'copy', delete: 'trash', 'select-all': 'square', 'select-like': 'pointer', parent: 'parent',
    find: 'search', 'find-replace': 'search', 'check-spelling': 'type', 'check-deck': 'check', comment: 'comment', 'shrink-to-fit': 'fullscreen', 'split-slide': 'layoutTemplate',
    'insert-heading': 'heading', 'insert-text': 'text', 'insert-list': 'list', 'insert-columns': 'panel', 'insert-quote': 'quote', 'insert-code': 'code', 'insert-textbox': 'type', 'insert-link': 'link', 'insert-image': 'image', 'insert-video': 'video', 'insert-sound': 'music', 'insert-camera': 'camera', 'insert-icon-library': 'diamond', 'insert-web-picture': 'image',
    'insert-chart': 'chart', 'insert-table': 'table', 'insert-cards': 'deck', 'insert-numbers': 'lineChart', 'insert-steps': 'list', 'insert-roadmap': 'timeline', 'insert-agenda': 'list', 'insert-break': 'timer', 'insert-progress': 'sliders', 'insert-ring': 'loader', 'insert-reusable': 'blocks', 'insert-footer': 'footer',
    'style-title': 'heading', 'style-heading': 'heading', 'style-body': 'text', bold: 'bold', accent: 'highlighter', strikethrough: 'strikethrough', superscript: 'superscript', subscript: 'subscript', 'align-left': 'alignLeft', 'align-centre': 'alignCenter', 'align-right': 'alignRight', 'list-bullets': 'list', 'list-numbers': 'list',
    'theme-colours': 'palette', 'brand-kit': 'palette', 'make-it-mine': 'star', 'box-border': 'square', 'copy-style': 'palette', 'paste-style': 'clipboard',
    'add-slide': 'plus', 'outline-slides': 'list', 'duplicate-glide': 'repeat', 'talk-length': 'clock', 'chapter-start': 'bookmark', 'chapter-fold': 'chevron', 'chapter-rename': 'edit', 'skip-slide': 'eyeOff', 'duplicate-slide': 'copy', 'delete-slide': 'trash', 'change-layout': 'layoutTemplate', 'design-ideas': 'palette', 'reset-layout': 'rotateCcw', 'slide-background': 'image', 'slide-notes': 'pen', 'slide-transition': 'next', 'preview-transition': 'play',
    'slide-up': 'arrowUp', 'slide-down': 'arrowDown', 'slide-move-to': 'move', overview: 'deck', 'slide-time': 'clock', narration: 'mic', rehearsals: 'timer', rehearse: 'timer', ready: 'check', 'slide-skip': 'eyeOff', 'slide-advance': 'repeat', 'slide-backup': 'package', 'slide-speaker': 'users', 'slide-name': 'link', 'slide-cues': 'clipboardList', 'talk-versions': 'route', 'talk-version-switch': 'route', translations: 'globe', 'language-add': 'globe', 'tab-slide': 'slide',
    'animate-quick': 'animations', 'draw-path': 'spline', 'morph-pair': 'repeat', 'copy-appear': 'copy', 'paste-appear': 'clipboard', 'play-slide': 'play', record: 'mic', 'tab-animations': 'animations',
    group: 'layers', ungroup: 'layers', 'to-front': 'toFront', 'layer-forward': 'forward', 'layer-back': 'backward', 'to-back': 'toBack', 'flip-x': 'flipX', 'flip-y': 'flipY', free: 'move', 'make-room': 'panelRight', lock: 'lock',
    'zoom-in': 'plus', 'zoom-out': 'minus', 'zoom-fit': 'fullscreen', 'view-form': 'text', 'view-outline': 'list', 'notes-pane': 'mic', grid: 'grid', snap: 'snap', 'guide-x': 'guideV', 'guide-y': 'guideH', timeline: 'timeline', 'pin-left': 'panel', 'pin-right': 'panelRight', tips: 'info', focus: 'eye', 'tab-layers': 'layers', 'tab-deck': 'deck', 'tab-code': 'code', fullscreen: 'fullscreen',
    shortcuts: 'keyboard', 'pen-help': 'pen', welcome: 'info', 'whats-new': 'star', 'ai-skill': 'package', 'tips-again': 'info',
  };
  /** The commands that need the internet (a Needs internet mark in the menus, js 03c): id -> 'always' or 'first' (only the first download). */
  const COMMAND_INTERNET = {};
  /** One icon per submenu row of the menus (key of its heading → UI_ICONS name). */
  const SUBMENU_ICONS = {
    'menu.subImport': 'upload', 'menu.subWindows': 'panel', 'menu.subFit': 'fullscreen', 'menu.subMoreText': 'text', 'menu.subMoreMedia': 'image', 'menu.subBlocks': 'deck', 'menu.subShapes': 'shapes',
    'menu.subMoreStyles': 'heading', 'menu.subAlignText': 'alignLeft', 'menu.subLists': 'list', 'menu.subAddMore': 'plus', 'menu.subOrder': 'arrowUp', 'menu.subTalk': 'mic', 'menu.subLanguages': 'globe', 'menu.subLinksData': 'link', 'menu.subInk': 'pen', 'menu.subReusable': 'package',
    'menu.subLayer': 'layers', 'menu.subAlign': 'alignCenter', 'menu.subSpread': 'move', 'menu.subMoreView': 'eye', 'menu.subAI': 'star', 'menu.subGuides': 'guideV', 'menu.subTabs': 'layers',
  };
  /** The groups of "find an action" in the order of the empty box: [icon of UI_ICONS, interface text of the heading]. */
  const PALETTE_GROUPS = {
    recent: ['clock', 'cmd.groupRecent'], selection: ['settings', 'cmd.groupSelection'], file: ['file', 'menu.file'], edit: ['edit', 'menu.edit'], insert: ['plus', 'menu.insert'], format: ['palette', 'menu.format'],
    slide: ['slide', 'menu.slide'], animate: ['animations', 'menu.animate'], arrange: ['layers', 'menu.arrange'], view: ['eye', 'menu.view'], ai: ['star', 'menu.ai'], help: ['info', 'menu.help'],
    go: ['chevron', 'cmd.groupGo'], find: ['search', 'editor.find'], settings: ['settings', 'cmd.groupSettings'],
  };
  /** How well `query` fits a command (0: not at all). `name` counts most, `extra` (everyday words, a setting's place) less. The tiers, best first:
      the whole name, the name starts with the typed words as whole words, every typed word is a whole word of the name, the start of the name,
      every typed word starts a word of the name, every word is in the name, every word is in the name or the extra words, the letters in order.
      A shorter name wins within a tier (round 302: "star" finds Insert a star before Start a new chapter). */
  function commandScore(name, extra, query) {
    const text = name.toLowerCase().replace(/…$/, ''), words = query.toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return 0;
    const phrase = words.join(' '), spaced = ' ' + text.replace(/[(:·./,-]/g, ' '), around = text + ' ' + String(extra || '').toLowerCase();
    const whole = ' ' + text.replace(/\([^)]*\)/g, ' ').replace(/[(:·./,…?!)-]/g, ' ').replace(/\s+/g, ' ').trim() + ' ';   // (the words of the name; a note in brackets, "(animation panel)", only counts as word starts)
    const inOrder = word => { const start = text.indexOf(word[0]); let at = start; return start >= 0 && [...word].slice(1).every(letter => (at = text.indexOf(letter, at + 1)) >= 0) && at - start < word.length * 2; };   // (close together: a typo, not letters spread over a long name)
    const tier = text === phrase ? 8 : whole.startsWith(' ' + phrase + ' ') ? 7 : words.every(word => whole.includes(' ' + word + ' ')) ? 6 : text.startsWith(phrase) ? 5
      : words.every(word => spaced.includes(' ' + word)) ? 4 : words.every(word => text.includes(word)) ? 3 : words.every(word => around.includes(word)) ? 2 : words.every(inOrder) ? 1 : 0;
    const first = (spaced.match(/ (\d+) /) || [])[1], number = first && words.includes(first) ? 40 : 0;   // ("go to 3": slide 3 before slide 32; the first number is the slide's)
    return tier ? tier * 100 + Math.min(99, Math.max(0, 60 - text.length) + number) : 0;
  }
  /** The order of the rows of Find an action for `query` (round 302): `items` are { row, score } (score: commandScore, then the row's own
      rank). Rows that can run come first, unless a greyed row fits the name far better (Enter then says what it needs, it never runs
      something else); then the tier; rows of all menus after; an Insert before a choice that retypes the selected element ("circle"
      inserts one; "change to circle" retypes it); then the closer fit, an action before a setting. A slide-wide action that removes or
      restructures (Delete this slide, Start a new chapter here) is never first for a one-word search. A row that needs the internet (row.internet) counts two tiers lower. */
  function paletteSort(items, query) {
    const tierOf = item => Math.floor(item.score / 100);
    const changing = /\b(change|turn|switch|into|make it|convert)\b/i.test(query);
    const prefer = row => (row.choice ? (changing ? 1 : -1) : 0);
    const bestRunnable = Math.max(0, ...items.filter(item => !item.row.reason).map(tierOf));
    const held = item => item.row.reason && !(tierOf(item) >= 6 && tierOf(item) > bestRunnable) ? 1 : 0;
    const sortTier = item => tierOf(item) - (item.row.internet ? 2 : 0);   // (round 308: a row that needs the internet, Picture from the web, comes after an offline one of a near fit: "picture" is Insert a picture)
    const sorted = items.slice().sort((a, b) => held(a) - held(b) || sortTier(b) - sortTier(a) || (a.row.full ? 1 : 0) - (b.row.full ? 1 : 0) || prefer(b.row) - prefer(a.row) || b.score - a.score || (a.row.setting ? 1 : 0) - (b.row.setting ? 1 : 0)).map(item => item.row);
    const sweeping = row => /^(delete-slide|chapter-start|remove-kept-ink|remove-kept-ink-slide|reset-layout|new)$/.test(row.id);
    if (query.trim().split(/\s+/).length < 2 && sorted.length > 1 && sweeping(sorted[0])) {
      const safe = sorted.findIndex(row => !sweeping(row));
      if (safe > 0) sorted.unshift(sorted.splice(safe, 1)[0]);
    }
    return sorted;
  }
  /** Settings of other kinds of element, so "find an action" finds them when such an element is not selected: [the kind
      (interface text), where it is on the slide (selector), its settings: [label, attribute, value, press (a button)]].
      Chosen: the first such element on the slide is selected and the setting opens; none on the slide: it says to insert one. */
  const OTHER_KIND_SETTINGS = [
    ['cmd.kindPicture', 'img', [['editor.imageLook', 'data-tool-field', 'imageLook'], ['editor.imageFrame', 'data-tool-field', 'imageFrame'], ['editor.adjustBrightness', 'data-tool-field', 'adjust-brightness'],
      ['editor.kenBurns', 'data-tool-field', 'kenBurns'], ['editor.cropButton', 'data-action', 'crop-image', true], ['editor.pictureShape', 'data-tool-field', 'pictureMask'], ['editor.cutoutButton', 'data-action', 'cutout-open', true]]],
    ['cmd.kindChart', '.chart', [['editor.chartRows', 'data-element-field', 'chartRows'], ['editor.chartType', 'data-element-field', 'chartType'], ['editor.chartUnit', 'data-element-field', 'chartUnit']]],
    ['cmd.kindNumber', '.count-up', [['editor.numberValue', 'data-element-field', 'countUp'], ['editor.countStyle', 'data-element-field', 'countStyle']]],
    ['cmd.kindShape', '.shape', [['editor.shapeFill', 'data-tool-field', 'shapeFill'], ['editor.shapeStroke', 'data-tool-field', 'shapeStroke']]],
    ['cmd.kindText', '.content h1, .content h2, .content p', [['editor.textSize', 'data-tool-field', 'fontSize'], ['editor.colour', 'data-tool-field', 'color'], ['editor.shadow', 'data-tool-field', 'shadow'],
      ['editor.edge', 'data-tool-field', 'border'], ['editor.padding', 'data-tool-field', 'padding'], ['editor.align', 'data-tool-field', 'textAlign'],
      ['editor.opacity', 'data-tool-field', 'opacity'], ['editor.lineHeight', 'data-tool-field', 'lineHeight'], ['editor.corners', 'data-tool-field', 'borderRadius'], ['editor.rotate', 'data-tool-field', 'rotate']]],   // (round 284: found with nothing selected)
  ];
  /** Tips at the moment of use: the first time an element of a kind is selected (in this browser), one line names the
      most useful thing to do with it; each tip once (Help › Show the tips again). [selector, interface text]. */
  const TIPS = [['img, .image-frame', 'cmd.tipPicture'], ['.chart', 'cmd.tipChart'], ['.count-up, .stat', 'cmd.tipNumber'], ['.shape', 'cmd.tipShape'],
    ['.video-frame:has(> video[data-asset=""]), video[data-asset=""], .image-placeholder', 'cmd.tipEmptyMedia'], ['.big-list, .big-list li', 'cmd.tipList'], ['h1, h2, h3, p, .text-box', 'cmd.tipText']];
  const TIPS_KEY = 'presentation-editor.tips-seen';   // (not the Tips switch's own key)
  /** Layout of the editor (docks pinned or not): one choice for every presentation in this browser. */
  const LAYOUT_KEY = 'presentation-editor.layout';

  /** 🎨 in the text bar: the theme's colours as variables (a new theme recolours the words too); '' is the text's own colour. */
  const TEXT_COLOURS = [['', 'cmd.colourOwn'], ['var(--color-accent)', 'cmd.colourAccent'], ['var(--color-teal)', 'cmd.colourTeal'], ['var(--color-rose)', 'cmd.colourRose'],
    ['var(--color-violet)', 'cmd.colourViolet'], ['var(--color-text-muted)', 'cmd.colourMuted']];

  /* ---- The guided tour (Help › Welcome screen and tour, then Take the 1-minute tour): one part of the editor at a time, lit, with a short text ----
     It starts by itself the first time the editor opens in this browser. Next, Back and Skip; the arrow keys and Esc
     work too. Each step: [what to light (CSS selectors, the first one that is visible), its title, its text]. */
  const TOUR_STEPS = [
    [null, 'cmd.tourWelcomeTitle', 'cmd.tourWelcome'],
    ['.editor-slides, .editor-edge-tab.is-left, .editor-compact-slides', 'cmd.tourSlidesTitle', 'cmd.tourSlides'],
    ['.editor [data-action="add-slide"], .editor-compact-slides', 'cmd.tourAddTitle', 'cmd.tourAdd'],
    ['.editor-stage', 'cmd.tourCanvasTitle', 'cmd.tourCanvas'],
    ['.editor-insert-button', 'cmd.tourInsertTitle', 'cmd.tourInsert'],
    ['.editor-panel, .editor-edge-tab.is-right, .editor-compact-panel', 'cmd.tourPanelTitle', 'cmd.tourPanel'],
    ['.editor-tabs [data-tab="animations"], .editor-edge-tab.is-right, .editor-compact-panel', 'cmd.tourAnimateTitle', 'cmd.tourAnimate'],
    ['.editor-find-button, .editor-more-button', 'cmd.tourFindTitle', 'cmd.tourFind'],
    ['.editor [data-action="play"]', 'cmd.tourPlayTitle', 'cmd.tourPlay'],
    ['.editor [data-action="save"]', 'cmd.tourSaveTitle', 'cmd.tourSave'],
  ];
  const TOUR_KEY = 'presentation-editor.toured';   // (set once the start screen was shown: editorWelcome, section 20e)
  /** The three slides and the spark of the welcome picture (the tour's first step and the start screen). */
  const TOUR_ART = '<svg class="editor-tour-art" viewBox="0 0 104 78" aria-hidden="true"><rect class="t" x="30" y="4" width="68" height="44" rx="8"/><rect class="v" x="18" y="14" width="68" height="44" rx="8"/><rect class="a" x="6" y="24" width="68" height="46" rx="8"/>' +
    '<path d="M18 40h28M18 50h42M18 59h20"/><path class="spark" d="M90 8l2.4 6 6 2.4-6 2.4L90 25l-2.4-6.2-6-2.4 6-2.4z"/></svg>';

  const editorTour = {
    layer: null,   // the tour on screen (.editor-tour), or null
    index: 0,

    steps: TOUR_STEPS,   // the steps of this tour (stepsNow)
    /** The steps as the editor shows now: in the form view the form takes the slide's step (nothing of the slide shows). */
    stepsNow() {
      const form = editorForm.on;   // (section 20g)
      return TOUR_STEPS.map(step => (form && step[1] === 'cmd.tourCanvasTitle' ? ['.editor-form-body, .editor-form', 'cmd.tourFormTitle', 'cmd.tourForm'] : step));
    },
    /** Starts the tour (Help, or a tile of the start screen). */
    start() {
      if (!editor.element) return;
      editorWelcome.endCoach();   // (a coach mark sits above every window)
      helpSurface.claim('tour');   // (a tip toast goes: one help at a time)
      if (editor.element.classList.contains('has-dialog')) editor.closeDialog();   // (a window and the tour never stack)
      this.end();
      const layer = this.layer = document.createElement('div');
      layer.className = 'editor-tour';
      layer.innerHTML = '<div class="editor-tour-hole"></div><section class="editor-tour-card" aria-labelledby="editorTourTitle">' +
        TOUR_ART +
        '<h3 id="editorTourTitle"></h3><p></p><div class="editor-tour-foot"><span class="editor-tour-dots" role="img"></span>' +
        '<button type="button" class="editor-tour-skip"></button><button type="button" class="editor-tour-back"></button>' +
        '<button type="button" class="editor-tour-next"></button></div></section>';
      layer.querySelector('.editor-tour-skip').textContent = ui('cmd.tourSkip');
      layer.querySelector('.editor-tour-back').textContent = ui('cmd.tourBack');
      layer.querySelector('.editor-tour-skip').addEventListener('click', () => this.end());
      layer.querySelector('.editor-tour-back').addEventListener('click', () => this.show(this.index - 1));
      layer.querySelector('.editor-tour-next').addEventListener('click', () => this.show(this.index + 1));
      layer.addEventListener('pointerdown', event => { if (!event.target.closest('.editor-tour-card')) event.preventDefault(); });   // (the editor behind takes no clicks)
      layer.addEventListener('keydown', event => this.onKey(event));
      modalWindow.wire(layer.querySelector('.editor-tour-card'));   // (Tab stays inside the card)
      let frame = 0;
      this.onResize = () => { if (!frame) frame = requestAnimationFrame(() => { frame = 0; if (this.layer) this.place(); }); };   // (one placement a frame while the window edge is dragged)
      window.addEventListener('resize', this.onResize);
      editor.element.appendChild(layer);
      this.show(0);
    },
    /** Shows step `index`; past the last one the tour ends. */
    show(index) {
      if (!this.layer) return;
      this.steps = this.stepsNow();   // (the view may have changed meanwhile)
      if (index >= this.steps.length) { this.end(); return; }
      this.index = Math.max(0, index);
      const [, title, body] = this.steps[this.index];
      const card = this.layer.querySelector('.editor-tour-card');
      card.querySelector('h3').textContent = keyWords(ui(title));
      card.querySelector('p').textContent = keyWords(ui(body, { count: editor.layoutCount() }));
      const dots = card.querySelector('.editor-tour-dots');
      dots.setAttribute('aria-label', ui('cmd.tourCount', { step: this.index + 1, total: this.steps.length }));
      dots.innerHTML = this.steps.map((step, i) => '<i' + (i === this.index ? ' class="is-on"' : i < this.index ? ' class="is-done"' : '') + '></i>').join('');
      card.classList.toggle('is-welcome', this.index === 0);
      playAgain(card, 'is-stepping');
      card.querySelector('.editor-tour-back').hidden = this.index === 0;
      card.querySelector('.editor-tour-skip').hidden = this.index === this.steps.length - 1;   // (the last step ends it anyway)
      card.querySelector('.editor-tour-next').textContent = ui(this.index === this.steps.length - 1 ? 'cmd.tourDone' : 'cmd.tourNext');
      this.place();
      card.querySelector('.editor-tour-next').focus({ preventScroll: true });
    },
    /** The first part of the step's selectors that is on screen, or null (then the card stands in the middle). */
    target() { return this.steps[this.index][0] ? this.firstVisible(this.steps[this.index][0]) : null; },
    /** The first of the comma-separated `selectors` that is on screen, or null. */
    firstVisible(selectors) {
      for (const selector of selectors.split(',')) {
        const element = editor.element.querySelector(selector.trim());
        const box = element && element.getBoundingClientRect();
        if (box && box.width > 4 && box.height > 4 && box.right > 0 && box.left < window.innerWidth && getComputedStyle(element).visibility !== 'hidden') return element;   // (a drawer folded away: the next one)
      }
      return null;
    },
    /** Puts the lit hole on the step's part and the card beside it, inside the window. */
    place() {
      if (!this.layer) return;
      const hole = this.layer.querySelector('.editor-tour-hole');
      const card = this.layer.querySelector('.editor-tour-card');
      const area = this.layer.getBoundingClientRect();
      const target = this.target();
      const gap = 14;
      if (!target) {
        hole.classList.add('is-none');
        card.style.left = Math.max(16, (area.width - card.offsetWidth) / 2) + 'px';
        card.style.top = Math.max(16, (area.height - card.offsetHeight) / 2) + 'px';
        return;
      }
      hole.classList.remove('is-none');
      const box = target.getBoundingClientRect();
      const left = clamp(box.left - area.left - 6, 0, area.width), top = clamp(box.top - area.top - 6, 0, area.height);
      const right = clamp(box.right - area.left + 6, 0, area.width), bottom = clamp(box.bottom - area.top + 6, 0, area.height);
      Object.assign(hole.style, { left: left + 'px', top: top + 'px', width: (right - left) + 'px', height: (bottom - top) + 'px' });
      const width = card.offsetWidth, height = card.offsetHeight;
      // beside the part where there is room: right, left, below, above; else over its middle
      let x, y;
      if (area.width - right >= width + gap * 2) { x = right + gap; y = top; }
      else if (left >= width + gap * 2) { x = left - gap - width; y = top; }
      else if (area.height - bottom >= height + gap * 2) { x = left; y = bottom + gap; }
      else if (top >= height + gap * 2) { x = left; y = top - gap - height; }
      else { x = (left + right - width) / 2; y = (top + bottom - height) / 2; }
      card.style.left = clamp(x, 16, Math.max(16, area.width - width - 16)) + 'px';
      card.style.top = clamp(y, 16, Math.max(16, area.height - height - 16)) + 'px';
    },
    /** Arrow keys and Enter move on, Esc skips; no key reaches the editor meanwhile. */
    onKey(event) {
      event.stopPropagation();
      if (event.key === 'Escape') { event.preventDefault(); this.end(); }
      else if (event.key === 'ArrowRight') { event.preventDefault(); this.show(this.index + 1); }
      else if (event.key === 'ArrowLeft') { event.preventDefault(); this.show(this.index - 1); }
    },
    /** Ends the tour. */
    end() {
      if (this.onResize) window.removeEventListener('resize', this.onResize);
      this.onResize = null;
      if (this.layer) this.layer.remove();
      this.layer = null;
    },
  };

  /* ---- Names for the editor's fields: a field a panel or window draws without a label gets one ----
     The panels and windows are built as HTML text, so one observer names what they draw: from its placeholder or title, the
     first choice of a list ("Add a snippet…"), the summary of its section, the text just before it, else the heading above. */
  const editorA11y = {
    frame: 0,
    /** Once per editor: names the fields now and again whenever something is drawn. */
    watch(root) {
      this.nameFields(root);
      // (typing and the selection outline redraw the canvas, the bar and the status line on every key: they hold no fields to name, so they do not start a pass; the slide list does: its new pictures are taken out of the Tab order)
      const quiet = node => { const place = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement; return !!place && !!place.closest('.editor-stage, .editor-quickbar, .status-slide, .status-selection'); };
      new MutationObserver(records => { if (records.every(record => quiet(record.target))) return; cancelAnimationFrame(this.frame); this.frame = requestAnimationFrame(() => this.nameFields(root)); }).observe(root, { childList: true, subtree: true });
    },
    /** Gives every field without a name an aria-label; takes the pictures of slides (thumbnails, layout tiles) out of the Tab order and out of the reading. */
    nameFields(root) {
      root.querySelectorAll('input:not([type="hidden"]):not([aria-label]):not([aria-labelledby]), select:not([aria-label]):not([aria-labelledby]), textarea:not([aria-label]):not([aria-labelledby])').forEach(field => {
        if ((field.labels && field.labels.length) || field.closest('.editor-stage, .editor-thumb, [contenteditable]')) return;
        const name = this.nameOf(field);
        if (name) field.setAttribute('aria-label', name);
      });
      root.querySelectorAll(':is(.editor-thumb, .editor button) :is(button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"]))').forEach(element => { element.tabIndex = -1; });   // (a slide's picture, in a thumbnail or a layout tile, is not a control)
      const dialog = root.querySelector('.editor-dialog');
      if (dialog) this.fixHeadingLevels(dialog);
      root.querySelectorAll('.editor-thumb section.scene:not([aria-hidden]), .editor-template-grid button section.scene:not([aria-hidden])').forEach(element => element.setAttribute('aria-hidden', 'true'));   // (the tile's own words name it)
    },
    /** The headings of the editor's window follow its title (level 2) without a gap: an h4 under the title reads as level 3. */
    fixHeadingLevels(dialog) {
      let previous = 2;
      dialog.querySelectorAll('h1, h2, h3, h4, h5, h6').forEach(heading => {
        if (heading.id === 'editorDialogTitle' || heading.closest('[aria-hidden="true"]')) return;
        const natural = Number(heading.tagName[1]), level = Math.min(Math.max(natural, 3), previous + 1);
        if (level !== natural && heading.getAttribute('aria-level') !== String(level)) heading.setAttribute('aria-level', String(level));
        previous = level;
      });
    },
    /** The words naming a field, '' when nothing near it does. */
    nameOf(field) {
      const words = element => (element && element.textContent || '').replace(/\s+/g, ' ').trim();
      const short = text => (text && text.length <= 80 ? text : '');
      let name = field.getAttribute('placeholder') || field.getAttribute('title') || '';
      if (!name && field.matches('select') && field.options.length && !field.options[0].value) name = words(field.options[0]);
      if (!name) { const details = field.closest('details'); name = details ? short(words(details.querySelector(':scope > summary'))) : ''; }
      if (!name) { const before = field.previousElementSibling; name = before && !before.matches('input, select, textarea, button, textarea') ? short(words(before)) : ''; }
      if (!name && field.parentElement) name = short(words(field.parentElement.querySelector(':scope > :is(span, b, strong, label, small, h4, h5)')));
      if (!name) {
        for (let node = field; node && !name && node !== editor.element; node = node.parentElement) {
          for (let before = node.previousElementSibling; before && !name; before = before.previousElementSibling) {
            const heading = before.matches('h3, h4, h5, summary, legend') ? before : before.querySelector('h3, h4, h5');
            if (heading) name = short(words(heading));
          }
        }
      }
      return name;
    },
  };

  /* ---- The quick label: one styled tooltip for the top bar's buttons, the panel's tabs, the status bar's buttons and the selection bar's ----
     The pointer (after a moment) or the keyboard on one shows its title text under it (above it at the screen's bottom); the browser's own
     slow tooltip is not wanted beside it, so the title moves to data-tip. A screen reader gets the text as the button's description. */
  const editorTip = {
    selector: '.editor-bar button, .editor-tabs button, .editor-statusbar button, .editor-quickbar button',
    box: null, timer: 0, target: null, hiddenAt: 0,
    /** Once, when the editor is built. */
    watch(element) {
      this.box = Object.assign(document.createElement('div'), { id: 'editorTip', className: 'editor-tip', hidden: true });
      this.box.setAttribute('role', 'tooltip');
      markInterface(this.box);
      element.appendChild(this.box);
      element.addEventListener('pointerover', event => { if (event.pointerType !== 'touch') this.start(event, 350); });
      element.addEventListener('focusin', event => { if (event.target.matches(':focus-visible')) this.start(event, 0); });
      ['pointerout', 'focusout', 'pointerdown', 'keydown'].forEach(type => element.addEventListener(type, event => { if (this.target && event.pointerType !== 'touch' && !(event.relatedTarget && this.target.contains(event.relatedTarget))) this.hide(); }, true));
      // a finger has no hover: holding a button for half a second shows its label above the finger; lifting leaves it a moment, and that lift is no tap
      element.addEventListener('pointerdown', event => {
        if (event.pointerType !== 'touch') return;
        clearTimeout(this.fadeTimer); this.finger = false; this.hide();
        this.holdTimer = setTimeout(() => { this.finger = true; this.start(event, 0); if (!this.target) this.finger = false; }, 500);   // (not on a labelled button: the slow tap stays a tap)
      });
      ['pointerup', 'pointercancel'].forEach(type => element.addEventListener(type, event => {
        if (event.pointerType !== 'touch') return;
        clearTimeout(this.holdTimer);
        if (!this.finger) return;
        this.swallow = true;
        setTimeout(() => { this.swallow = false; }, 400);
        this.fadeTimer = setTimeout(() => { this.finger = false; this.hide(); }, 1600);
      }));
      element.addEventListener('click', event => { if (this.swallow) { event.preventDefault(); event.stopImmediatePropagation(); this.swallow = false; } }, true);
    },
    /** A button of the lists above is reached: its label shows after `delay` ms, at once when another one was showing a moment ago. */
    start(event, delay) {
      const button = event.target.closest && event.target.closest(this.selector);
      if (!button || button === this.target || button.contains(event.relatedTarget)) return;
      const text = button.getAttribute('title') || button.dataset.tip;
      if (!text) return;
      button.dataset.tip = text;
      button.removeAttribute('title');
      this.hide();
      this.target = button;
      if (delay && Date.now() - this.hiddenAt > 500) this.timer = setTimeout(() => this.show(button, text), delay); else this.show(button, text);
    },
    /** Shows the quick label `text` under or above `button`. */
    show(button, text) {
      const box = this.box, place = button.getBoundingClientRect();
      box.textContent = text;
      box.hidden = false;
      box.style.left = clamp(place.left + place.width / 2 - box.offsetWidth / 2, 8, window.innerWidth - box.offsetWidth - 8) + 'px';
      const above = place.top - 8 - box.offsetHeight, below = place.bottom + 8;
      box.style.top = (this.finger ? above >= 8 : below + box.offsetHeight > window.innerHeight) ? above + 'px' : below + 'px';   // (a finger covers what is under the button: above it when there is room)
      button.setAttribute('aria-describedby', 'editorTip');
    },
    /** Hides the quick label. */
    hide() {
      clearTimeout(this.timer);
      if (!this.target) return;
      if (!this.box.hidden) this.hiddenAt = Date.now();
      this.target.removeAttribute('aria-describedby');
      this.target = null;
      this.box.hidden = true;
    },
  };
