//@ Section 17: designIdeas, the Design ideas panel (finished versions of the open slide's own words in other layouts: rankDesignIdeas picks them, still copies show them, one click applies one) and its pure rules (designNumberOf, designShapeOf, rankDesignIdeas).
//@ uses: editor, editorCanvas, editorTools, motion, ui, uiIcon, escapeHtml, applyInterfaceTexts, runSafely, announce, playAgain, showToast, scaleThumbnails, gridNeighbour, isTabStop, fitHeroTitles, heroTitleTooBig (from 17-editor-core-editor, 18-editor-canvas, 19-tools-check-fit, 05-sync, 04-texts, 03b-icons, 03-helpers, 03c-interface, 17-editor-layouts, 17-editor-layout-finder, 07-cover-title, 19-tools-animations-2)
//@ where: editor-only
  /* ===========================================================================
     DESIGN IDEAS (designIdeas; css "Design ideas panel")
     A side panel over the right panel shows up to six finished versions of the open slide: its own title, points, numbers and
     pictures in other layouts (cards, steps, numbers, one big number, picture and text, ...). The rules are plain and work on
     the computer alone: designShapeOf reads the shape of the words (how many points, how long, a number, a picture),
     rankDesignIdeas scores the layouts of DESIGN_IDEAS for it. Each idea is made by Change layout's own work (editor.remakeSlide)
     on a copy that never goes into the file, shown as a still copy, and dropped when Check my slides' fit measure finds a text that
     does not fit. The previews are built one at a time after the panel shows. A click applies one through editor.changeLayout:
     one undo step; the slide keeps its name, notes and translations.
     =========================================================================== */
  /** The layouts Design ideas may offer, one per family; `marker` tells that a slide already has that layout. */
  const DESIGN_IDEAS = [
    { name: 'template-cards', family: 'cards', marker: '.cards' },
    { name: 'template-process', family: 'steps', marker: '.process-steps' },
    { name: 'template-stats', family: 'numbers', marker: '.stats' },
    { name: 'template-big-number', family: 'bigNumber', marker: '.section-number .count-up' },
    { name: 'template-image', family: 'picture', marker: '.two-columns' },
    { name: 'template-title-bullets', family: 'list', marker: ':scope > .content > ul.big-list' },
    { name: 'template-checklist', family: 'checklist', marker: '.fx-checklist' },
    { name: 'template-pyramid', family: 'pyramid', marker: '.fx-pyramid' },
    { name: 'template-title', family: 'cover', marker: ':scope > .content > h1' },
  ];
  /** Words (stems, in English, Dutch and French) that hint at a family: steps, a checklist, levels. */
  const DESIGN_HINT_WORDS = {
    sequence: ['step', 'stap', 'étape', 'etape', 'process', 'proces', 'how', 'hoe', 'comment', 'first', 'eerst', 'then', 'daarna', 'ensuite', 'phase', 'fase', 'stage'],
    tasks: ['todo', 'checklist', 'check', 'ready', 'klaar', 'prêt', 'done', 'gedaan', 'task', 'taak', 'taken', 'tâche', 'before', 'voordat', 'avant'],
    levels: ['level', 'niveau', 'layer', 'laag', 'lagen', 'couche', 'hierarch', 'hiërarch', 'hiérarch', 'pyramid', 'piramide', 'foundation', 'fundament', 'basis'],
  };

  /** The first number in a text that a big number can show ("87%", "€1,200", "3,5"), as { value, decimals, unit, text }; a year (2026) or a
      number glued to letters ("Q1", "3x") is none. Null when there is none. */
  function designNumberOf(text) {
    const pattern = /(^|[^\p{L}\p{N}])([-−–](?=[€$£\d]))?([€$£])?\s?([-−–](?=\d))?(\d+(?:[.,   ]\d{3})*(?:[.,]\d+)?)(\s?(?:%|€|\$|£))?(?![\p{L}\p{N}])/gu;
    for (let found; (found = pattern.exec(String(text || ''))); ) {
      const digits = found[5].replace(/[\u00a0\u202f ]/g, ''), unit = found[3] || (found[6] || '').trim(), sign = found[2] || found[4] || '';
      if (!unit && /^(19|20)\d\d$/.test(digits)) continue;   // (a year is a date, not a figure)
      const kinds = Array.from(new Set(digits.match(/[.,]/g) || []));
      let decimal = -1;   // (where the decimal mark is: the last of two kinds of mark; one mark used once, unless it is followed by three digits as in 1,200 or 1.200)
      if (kinds.length === 2) decimal = Math.max(digits.lastIndexOf('.'), digits.lastIndexOf(','));
      else if (kinds.length === 1 && digits.split(kinds[0]).length === 2 && !/^[1-9]\d{0,2}[.,]\d{3}$/.test(digits)) decimal = digits.indexOf(kinds[0]);
      const whole = (decimal >= 0 ? digits.slice(0, decimal) : digits).replace(/\D/g, ''), fraction = decimal >= 0 ? digits.slice(decimal + 1) : '';
      return { value: (sign ? -1 : 1) * parseFloat(whole + (fraction ? '.' + fraction : '')), decimals: fraction.length, unit, text: (found[2] || '') + (found[3] || '') + (found[4] || '') + found[5] + (found[6] || '') };
    }
    return null;
  }
  /** The shape of a slide's words for the ranking: from { heading, points: [[parts of a point]], pictures, media (tables, charts, videos), counted (counting numbers), clicks, current }. */
  function designShapeOf(slide) {
    const count = text => (String(text).match(/[\p{L}\p{N}]+/gu) || []).length;
    const points = (slide.points || []).map(parts => parts.join(' ').replace(/\s+/g, ' ').trim());
    const numbers = points.map(designNumberOf), heading = String(slide.heading || '').replace(/\s+/g, ' ').trim();
    const tokens = (heading + ' ' + points.join(' ')).toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
    const hints = kind => tokens.some(token => DESIGN_HINT_WORDS[kind].some(stem => (stem.length >= 4 ? token.startsWith(stem) : token === stem)));
    return {
      points: points.length,
      parts: Math.max(0, ...(slide.points || []).map(parts => parts.length)),
      longest: Math.max(0, ...points.map(count)),
      words: count(heading) + points.reduce((sum, point) => sum + count(point), 0),
      heading: heading.length,
      numbers: numbers.filter(Boolean).length,
      lead: !!(designNumberOf(heading) || numbers[0]),
      pictures: slide.pictures || 0,
      media: slide.media || 0,
      counted: slide.counted || 0,
      clicks: !!slide.clicks,
      current: slide.current || '',
      sequence: hints('sequence') || (points.length > 1 && points.every(point => /^\d+[.)]\s/.test(point))),
      tasks: hints('tasks'),
      levels: hints('levels'),
    };
  }
  /** The design ideas for a slide's shape, best first, one per family, at most `limit`: [{ name, family, score }]. `candidates`:
      [{ name, family, slots (points it has room for), extendable (a list that takes more points) }]; a layout the slide has already,
      or one that would send points to the notes, is left out. A title slide, or one with counting numbers (no layout here carries them), gets none. */
  function rankDesignIdeas(shape, candidates, limit = 6) {
    if (shape.counted || shape.current === 'cover') return [];
    const p = shape.points, short = shape.longest <= 12;
    const rules = {
      list: () => (p >= 2 ? 3 + (short ? 0 : 2) + (p >= 6 ? 2 : 0) : 0),
      cards: () => (p >= 2 && p <= 4 && shape.longest <= 18 ? 5 + (p === 3 ? 1 : 0) + (shape.parts >= 2 ? 1 : 0) - (short ? 0 : 2) : 0),
      steps: () => (p >= 3 && p <= 5 && shape.longest <= 16 ? 3 + (shape.sequence ? 4 : 0) + (shape.clicks ? 1 : 0) : 0),
      numbers: () => (p >= 2 && p <= 4 && shape.numbers === p ? 7 + p : 0),
      bigNumber: () => (shape.lead && p <= 2 ? 8 + (p === 0 ? 1 : 0) : 0),
      picture: () => (shape.pictures >= 1 && p <= 5 ? 9 : 0),
      checklist: () => (p >= 2 && p <= 6 && shape.longest <= 10 ? 2 + (shape.tasks ? 5 : 0) : 0),
      pyramid: () => (p >= 3 && p <= 5 && shape.longest <= 8 ? 1 + (shape.levels ? 6 : 0) : 0),
      cover: () => (p <= 1 && !shape.pictures && !shape.media && shape.heading > 0 && shape.heading <= 90 && shape.words <= 30 ? 3 + (p === 0 ? 2 : 0) : 0),
    };
    const seen = new Set();
    return candidates
      .filter(item => rules[item.family] && item.family !== shape.current && (p <= item.slots || item.extendable))
      .map((item, order) => ({ name: item.name, family: item.family, score: rules[item.family](), order }))
      .filter(item => item.score > 0)
      .sort((a, b) => b.score - a.score || a.order - b.order)
      .filter(item => !seen.has(item.family) && seen.add(item.family))
      .slice(0, limit)
      .map(({ name, family, score }) => ({ name, family, score }));
  }

  const designIdeas = {
    element: null,
    key: '',          // the open slide's HTML the shown ideas were made for
    job: 0,           // the build that is running (a newer one stops the older)
    timer: 0,         // the wait after a change (followSoon)
    buildTimer: 0,    // the next picture of a running build
    room: new WeakMap(),   // layout -> { slots, extendable }
    MAX: 6,
    opener: null,     // what had the keyboard before the panel opened (it gets it back on close)

    /** True while the panel shows. */
    isOpen() { return !!this.element && this.element.isConnected && !this.element.hidden; },
    /** Design ideas (Ctrl+K "design ideas"): opens the panel, or closes it when it is open. */
    toggle() { if (this.isOpen()) this.close(); else this.open(); },
    /** Shows the panel with ideas for the open slide; the keyboard goes into it. */
    open() {
      if (!editor.isOpen()) return;
      if (!this.element || !this.element.isConnected) this.build();
      const wasOpen = this.isOpen();
      if (!wasOpen) this.opener = document.activeElement !== document.body && !this.element.contains(document.activeElement) ? document.activeElement : null;
      this.element.hidden = false;
      if (!wasOpen && !motion.reduced) playAgain(this.element, 'is-entering');
      this.refresh(true);
      this.element.focus({ preventScroll: true });
    },
    /** Hides the panel; a build still running stops; the keyboard goes back to what had it before (the slide when that is gone). */
    close() {
      if (!this.isOpen()) return;
      this.element.hidden = true;
      this.job++;
      clearTimeout(this.timer);
      clearTimeout(this.buildTimer);
      this.element.querySelector('.design-ideas-grid').replaceChildren();
      this.key = '';
      const opener = this.opener;
      this.opener = null;
      if (opener && opener.isConnected && isTabStop(opener)) opener.focus({ preventScroll: true });
      else editor.focusRegion(0, true);
    },
    /** Once: the panel's box and what it listens to. */
    build() {
      const element = this.element = document.createElement('aside');
      element.className = 'design-ideas';
      element.hidden = true;
      element.tabIndex = -1;
      element.setAttribute('data-ui-aria-label', 'editor.designIdeasTitle');
      element.innerHTML = '<header class="design-ideas-head"><b data-ui="editor.designIdeasTitle"></b>' +
        '<button type="button" data-design="close" data-ui-title="editor.designIdeasClose" data-ui-aria-label="editor.designIdeasClose">' + uiIcon('close') + '</button></header>' +
        '<p class="design-ideas-hint" data-ui="editor.designIdeasHint"></p><div class="design-ideas-grid" role="list"></div><p class="design-ideas-status" role="status" aria-live="polite"></p>';
      applyInterfaceTexts(element);
      editor.element.append(element);
      element.addEventListener('click', event => {
        if (event.target.closest('[data-design="close"]')) { this.close(); return; }
        const tile = event.target.closest('.design-idea[data-template]');
        if (tile && !tile.disabled) this.apply(tile);
      });
      element.addEventListener('keydown', event => this.onKey(event));
    },
    /** Esc closes; arrows, Home and End move between the ideas. */
    onKey(event) {
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); this.close(); return; }
      if (event.key === 'Tab' && !event.shiftKey) {   // (the panel is last on the page: Tab past its last control goes to the slide, not off the page)
        const stops = Array.from(this.element.querySelectorAll('button, a[href], input, select, textarea, [tabindex]')).filter(element => isTabStop(element));
        if (!stops.length || document.activeElement === stops[stops.length - 1]) { event.preventDefault(); editor.focusRegion(0, true); }
        return;
      }
      const tiles = Array.from(this.element.querySelectorAll('.design-idea[data-template]')), at = tiles.indexOf(document.activeElement);
      if (at < 0 || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return;
      const next = gridNeighbour(tiles, at, event.key);
      event.preventDefault();
      event.stopPropagation();
      if (next) next.focus();
    },
    /** After the panel of the editor is drawn (a change, another slide, Undo): the ideas follow the open slide a moment later. */
    followSoon() {
      if (!this.isOpen()) return;
      clearTimeout(this.timer);
      this.timer = setTimeout(() => runSafely('design ideas', () => this.refresh()), 450);
    },
    /** Ranks the ideas for the open slide and builds their pictures (again only when the slide changed, or `force`). */
    refresh(force) {
      const scene = editor.selected, key = scene ? scene.outerHTML : '';
      if (!this.isOpen() || (!force && key === this.key)) return;
      this.key = key;
      const job = ++this.job, grid = this.element.querySelector('.design-ideas-grid'), status = this.element.querySelector('.design-ideas-status');
      grid.replaceChildren();
      if (!scene) { status.textContent = ui('editor.designIdeasNoSlide'); return; }
      const ideas = this.ideasFor(scene);
      grid.innerHTML = ideas.slice(0, this.MAX).map(() => '<div class="design-idea is-pending" role="listitem" aria-hidden="true"><span class="editor-thumb"></span><span class="design-idea-name"></span></div>').join('');
      status.textContent = ideas.length ? ui('editor.designIdeasLooking') : ui('editor.designIdeasNone');
      const shown = [], assets = editor.modelAssets(), numbers = this.numbersOf(scene);
      const step = index => {
        if (job !== this.job || !this.isOpen()) return;
        if (index >= ideas.length || shown.length >= this.MAX) { this.done(grid, status, shown.length); return; }
        runSafely('design idea', () => { const tile = this.tileFor(scene, ideas[index], assets, numbers); if (tile) { shown.push(tile); this.place(grid, tile, shown.length - 1); } });
        this.buildTimer = setTimeout(() => requestAnimationFrame(() => step(index + 1)), 0);   // (one picture a frame: the editor stays quick)
      };
      requestAnimationFrame(() => step(0));
    },
    /** The ranked ideas for a model slide: its shape against the layouts the presentation has. */
    ideasFor(scene) {
      const templates = new Map(editor.templateScenes().map(template => [template.getAttribute('data-name'), template]));
      const candidates = DESIGN_IDEAS.filter(item => templates.has(item.name)).map(item => Object.assign({ template: templates.get(item.name) }, item, this.roomOf(templates.get(item.name))));
      const ranked = rankDesignIdeas(designShapeOf(this.slideInput(scene)), candidates, this.MAX + 3);   // (a few more: some may not fit)
      return ranked.map(idea => Object.assign({ template: templates.get(idea.name) }, idea));
    },
    /** How many points a layout has room for, and whether its list takes more (measured once per layout). */
    roomOf(template) {
      if (!this.room.has(template)) this.room.set(template, { slots: editor.layoutGroups(editor.layoutPieces(template)).length, extendable: !!editor.layoutContent(template).querySelector('ul, ol') });
      return this.room.get(template);
    },
    /** What designShapeOf reads from a model slide: its heading, its points (their texts in parts), pictures, clicks and present layout. */
    slideInput(scene) {
      const heading = editor.layoutContent(scene).querySelector('h1, h2'), current = DESIGN_IDEAS.find(item => scene.querySelector(item.marker));
      return {
        heading: heading ? heading.textContent : '',
        points: editor.layoutGroups(editor.layoutPieces(scene)).map(group => group.parts.map(node => node.textContent)),
        pictures: editor.layoutPictures(scene).length,
        media: scene.querySelectorAll('table, figure.chart, .video-frame, .sound-badge').length,
        counted: editor.layoutContent(scene).querySelectorAll('.count-up').length,
        clicks: !!scene.querySelector(':scope > .content [data-reveal-step]'),
        current: current ? current.family : '',
      };
    },
    /** The numbers a design idea fills in: `lead` (the heading's, else the first point's) and `each` (one per point, or null). */
    numbersOf(scene) {
      const heading = editor.layoutContent(scene).querySelector('h1, h2');
      const each = editor.layoutGroups(editor.layoutPieces(scene)).map(group => designNumberOf(group.parts.map(node => node.textContent).join(' ')));
      return { lead: designNumberOf(heading ? heading.textContent : '') || each[0] || null, each };
    },
    /** One idea's tile, or null when its words do not fit: the slide made again in the idea's layout (never put in the file), measured, then shown small. */
    tileFor(scene, idea, assets, numbers) {
      const { made } = editor.remakeSlide(scene, idea.template, numbers);
      const box = editorTools.measureBox();
      try {
        const copy = editorCanvas.stillCopyOf(made, assets);
        box.firstChild.replaceChildren(copy);
        fitHeroTitles(copy);
        if (!this.fits(copy)) return null;
        const label = ui('editor.designIdea.' + idea.family);
        const item = document.createElement('div');
        item.className = 'design-idea-item';
        item.setAttribute('role', 'listitem');   // (a list item holds the button: a button keeps its own role)
        item.innerHTML = '<button type="button" class="design-idea"><span class="editor-thumb still-slide"><span class="editor-thumb-stage"></span></span><span class="design-idea-name">' + escapeHtml(label) + '</span></button>';
        const tile = item.firstElementChild;
        tile.dataset.template = idea.name;
        tile.setAttribute('aria-label', ui('editor.designIdeaUse', { name: label }));
        tile.querySelector('.editor-thumb-stage').appendChild(copy);   // (the measured copy itself: made once)
        return item;
      } finally { box.remove(); }
    },
    /** True when Check my slides would find nothing that does not fit: no text past its box or the slide, no cover title too big, no block off the slide. */
    fits(copy) {
      if (Array.from(copy.querySelectorAll(':scope > .is-free, :scope > .content > *')).some(block => editorTools.misfitOf(block))) return false;
      if (Array.from(copy.querySelectorAll('.hero h1')).some(title => heroTitleTooBig(title))) return false;
      return !editorTools.blockOffSlide(copy);
    },
    /** Puts a finished tile in the place of the `at`-th waiting one. */
    place(grid, tile, at) {
      const waiting = grid.querySelector('.design-idea.is-pending');
      if (waiting) waiting.replaceWith(tile); else grid.appendChild(tile);
      if (!motion.reduced) { tile.style.setProperty('--at', at); tile.classList.add('is-new'); }
      scaleThumbnails(grid);
    },
    /** The build is over: waiting tiles that got no idea go, and the status says how many there are. */
    done(grid, status, count) {
      grid.querySelectorAll('.design-idea.is-pending').forEach(tile => tile.remove());
      status.textContent = count ? ui('editor.designIdeasCount', { count }) : ui('editor.designIdeasNone');
    },
    /** Applies an idea: Change layout to its layout with the same finishing (one undo step); the panel then shows ideas for the new look. */
    apply(tile) {
      const template = editor.templateScenes().find(scene => scene.getAttribute('data-name') === tile.dataset.template);
      if (!template || !editor.selected) return;
      const label = tile.querySelector('.design-idea-name').textContent;
      editor.nextLabel = ui('editor.designIdeaUndo', { name: label });
      try { editor.changeLayout(template, this.numbersOf(editor.selected)); } finally { editor.nextLabel = null; }
      announce(ui('editor.designIdeaUndo', { name: label }), true);
      this.refresh(true);
      this.element.focus({ preventScroll: true });   // (the keyboard stays in the panel)
    },
    /** Change layout for a design idea: example words that got none of the slide's words go (a point or card left empty with them), and the numbers of the slide fill the layout's count-ups. */
    finish(made, to, used, numbers) {
      const content = editor.layoutContent(made);
      to.forEach(group => {
        if (group.parts.some(part => used.has(part))) group.parts.filter(part => !used.has(part) && part.isConnected).forEach(part => part.remove());
        else { const holder = group.key.closest('li, .card, .stat, .agenda-item') || group.key; if (content.contains(holder)) holder.remove(); }
      });
      content.querySelectorAll('[data-sample]:not(h1, h2)').forEach(element => element.remove());   // (any other example words of the layout)
      const big = content.querySelector('.section-number .count-up');
      if (big && numbers.lead) this.fillNumber(big, numbers.lead);
      const stats = Array.from(content.querySelectorAll('.stat .count-up'));
      if (stats.length && numbers.each.filter(Boolean).length >= stats.length) numbers.each.filter(Boolean).forEach((number, at) => { if (stats[at]) this.fillNumber(stats[at], number); });
    },
    /** Writes a number ({ value, decimals, unit, text }) into a layout's count-up; the layout's own unit beside it goes. */
    fillNumber(element, number) {
      element.setAttribute('data-to', String(number.value));
      if (number.decimals) element.setAttribute('data-decimals', String(number.decimals)); else element.removeAttribute('data-decimals');
      if (number.unit) element.setAttribute('data-unit', number.unit); else element.removeAttribute('data-unit');
      element.removeAttribute('data-from');
      element.textContent = number.text;
      const beside = element.parentElement && element.parentElement.matches('.stat-value') ? element.parentElement.querySelector(':scope > small') : null;
      if (beside) beside.remove();
    },
  };
