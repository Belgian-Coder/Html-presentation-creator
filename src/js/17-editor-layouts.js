//@ Section 17: thumbnail scaling, slide banners, layoutPreview (the + New slide window's moving preview; its search is layoutFinder in 17-editor-layout-finder).
//@ uses: editor, stage, runSafely, scenes, runEffects, root, CONFIG, fitHeroTitles, countOnClick, escapeHtml (from 17-editor-core-editor, 02-state, 03-helpers, 07-effects-registry, 01-config, 07-cover-title, 06-behaviours)
//@ where: editor-only
  /** What can have the keyboard in the panel (to find it again after a redraw: renderPanel). */
  const PANEL_FOCUSABLE = 'button, input, select, textarea, summary, a[href], [tabindex]:not([tabindex="-1"])';

  /** Every small slide picture in `container` scaled to the width of its box. */
  /** The categories of the layouts in + New slide, in their order (data-category on a template; none: mine). */
  const TEMPLATE_CATEGORIES = ['basics', 'text', 'bignumbers', 'charts', 'diagrams', 'compare', 'media', 'audience', 'special', 'mine'];
  /** A layout saved before round 223 with the old category: the tab it belongs to now. */
  const LEGACY_CATEGORY = { numbers: 'bignumbers' };
  /** The layouts whose example words are made-up data (names, figures, places): their tile says Sample data, so nobody takes it for a template of words. */
  const SAMPLE_DATA_LAYOUTS = new Set('team org-tree thanks chart table benchmark trends race-years stacked performance-breakdown score-breakdown map-pins waterfall radar slope dumbbell bubble small-multiples sankey heatmap line-draw funnel donut poll plans ranking chat notifications code-diff terminal what-if uncertainty'.split(' '));
  /** + New slide: the layouts that are only words get a sign of what they are on their picture, so they are told apart at a glance (an icon name, or one character). */
  const LAYOUT_GLYPHS = { '': 'plus', 'template-section': 'bookmark', 'template-quote': '“', 'template-question': '?', 'template-break': 'clock', 'template-big-number': '%' };
  /** The sign of a layout as HTML ('' when it has a picture of its own; the empty slide's + stands in the middle of its empty room, round 305). */
  function layoutGlyphHtml(name) {
    const glyph = LAYOUT_GLYPHS[name];
    if (!glyph) return '';
    return '<i class="layout-glyph' + (name ? '' : ' is-blank') + '" aria-hidden="true">' + (glyph.length === 1 ? '<svg viewBox="0 0 24 24"><text x="12" y="21" text-anchor="middle">' + escapeHtml(glyph) + '</text></svg>' : uiIcon(glyph)) + '</i>';
  }

  /* (the scale is set on the picture's stage itself: a fixed --thumb-scale in the CSS for that stage would win over one
     inherited from its box, and the slide would be cut off on the right instead of shrunk, e.g. in two columns on a phone.
     A list or grid that changes width, a drawer opening, a tab shown, a phone turned, scales its pictures again) */
  const thumbnailResize = typeof ResizeObserver === 'function' ? new ResizeObserver(entries => entries.forEach(entry => { if (entry.target.matches('.editor-slide-list')) scaleSlideList(entry.target, [], true); else scaleThumbnailsNow(entry.target); })) : null;
  const watchedThumbnailLists = new WeakSet();
  /** Scales every small slide picture in `container` to its box, now (and fits their cover titles, unless `fitLater`: the caller does that in a task of its own). */
  function scaleThumbnailsNow(container, fitLater) {
    const boxes = [];
    (Array.isArray(container) ? container : [container]).forEach(root => root.querySelectorAll('.editor-thumb').forEach(box => {   // (one container, or a list of them: + New slide scales the tiles it just built in one pass)
      const stage = box.querySelector(':scope > .editor-thumb-stage');
      if (stage) boxes.push([stage, box]);
    }));
    const layoutWidths = new Map();   // (+ New slide: its layout tiles share one column width, so one shown tile per grid is measured)
    boxes.forEach(item => {
      const box = item[1], layout = box.closest('button[data-action="add-template"]'), grid = layout && layout.closest('.editor-template-grid');
      if (!grid) { item[1] = box.clientWidth; return; }   // (every width first, then the writes: the page is laid out once, not once a picture)
      if (layout.closest('[hidden]')) { item[1] = 0; return; }   // (a hidden tile is 0 wide: scaled once it shows)
      if (!layoutWidths.get(grid)) layoutWidths.set(grid, box.clientWidth);
      item[1] = layoutWidths.get(grid);
    });
    boxes.forEach(([stage, width]) => { if (width > 0) stage.style.setProperty('--thumb-scale', width / CONFIG.stage.width); });   // (hidden: 0 wide; scaled once it shows)
    if (!fitLater) boxes.forEach(([stage, width]) => { if (width > 0) fitHeroTitles(stage); });   // (a cover title fits as on the slide)
  }
  /** Scales the small slide pictures in `container`, and again whenever it changes size. */
  function scaleThumbnails(container) {
    if (!container) return;
    scaleThumbnailsNow(container);
    if (thumbnailResize && !watchedThumbnailLists.has(container)) { watchedThumbnailLists.add(container); thumbnailResize.observe(container); }
  }
  /** scaleThumbnails in the next frame, before it is painted: a window just built is laid out once, not once more for its pictures. */
  function scaleThumbnailsSoon(container) {
    if (!container || container.scaleFrame) return;
    container.scaleFrame = requestAnimationFrame(() => { container.scaleFrame = 0; scaleThumbnails(container); });
  }

  /* ---- The pictures of the slide list ----
     All boxes of the list have one width, so ONE box is measured (reading every box would make the browser lay out the lines it
     skips while they are out of view: content-visibility in the editor CSS). Only the pictures built now are scaled; a changed
     width scales all again. A cover title is fitted when its line is first shown (contentvisibilityautostatechange). */
  const slideListWidths = new WeakMap();   // the list -> the box width its pictures were scaled for
  const fittedPictures = new WeakSet();   // the pictures (their copy of the slide) whose cover title is fitted; the mark sits on the picture, so a line drawn again for it (insert, delete, move, Undo) keeps it
  /** Scales the pictures in the slide list: `freshStages` are the ones built just now. The width is measured when it is not
      known yet or when `measure` is set (the list was resized: all pictures are scaled again); else the known width is used. */
  function scaleSlideList(list, freshStages, measure) {
    if (!list) return;
    let width = slideListWidths.get(list) || 0;
    if (!width && !measure) {   // (not measured yet, e.g. the editor opening: in the next frame, when the page is laid out anyway)
      if (!list.scaleFrame) list.scaleFrame = requestAnimationFrame(() => { list.scaleFrame = 0; scaleSlideList(list, [], true); });
      return;
    }
    if (measure || !width) {
      const box = list.querySelector('li.is-selected .editor-thumb') || list.querySelector('.editor-thumb');
      const measured = box ? box.clientWidth : 0;   // (hidden: 0 wide; scaled once it shows)
      if (measured > 0 && measured !== width) { width = measured; freshStages = list.querySelectorAll('.editor-thumb-stage'); slideListWidths.set(list, width); }
    }
    if (width > 0) freshStages.forEach(stage => stage.style.setProperty('--thumb-scale', width / CONFIG.stage.width));
    if (thumbnailResize && !watchedThumbnailLists.has(list)) { watchedThumbnailLists.add(list); thumbnailResize.observe(list); }
  }
  /** Fits the cover title of a slide-list line's picture, once, when the line is on screen. */
  function fitListPicture(item) {
    const stage = item.querySelector('.editor-thumb-stage'), picture = stage && stage.firstElementChild;
    if (picture && !fittedPictures.has(picture) && item.querySelector('.editor-thumb').clientWidth > 0) {
      fittedPictures.add(picture);
      fitHeroTitles(stage);
    }
  }

  /** Writes "SLIDE 03 · name" in the banner comment before every slide, so the numbers match the order. */
  /** A short name for an undo step ("Undone: …"): only the name of what was clicked (not its explanation after " · "),
      at most 48 characters, cut at a word. */
  function historyLabel(text) {
    let label = String(text || '').split(/ · | — |\n/)[0].replace(/\s+/g, ' ').trim();
    if (label.length > 48) label = label.slice(0, 48).replace(/\s+\S*$/, '') + '…';
    return label;
  }

  /** Writes the numbers of the slide banner comments again, in slide order. */
  function renumberSlideBanners(documentNode) {
    const stageElement = documentNode.getElementById('stage');
    if (!stageElement) return;
    let number = 0;
    Array.from(stageElement.querySelectorAll(':scope > section.scene')).forEach(scene => {
      number++;
      let node = scene.previousSibling;
      while (node && node.nodeType === Node.TEXT_NODE && !node.textContent.trim()) node = node.previousSibling;
      if (!node || node.nodeType !== Node.COMMENT_NODE || !/SLIDE/.test(node.data)) return;
      // keep any explanation lines after the first line of the banner
      const lines = node.data.split('\n');
      lines[0] = ' ==================== SLIDE ' + String(number).padStart(2, '0') + ' · ' + scene.getAttribute('data-name') + ' ====================' + (lines.length === 1 ? ' ' : '');
      node.data = lines.join('\n');
    });
  }
  /** The sliding mark of a segmented row (css .editor-segments::before) goes to its chosen button; a row that changes size puts it right again. */
  function placeSegmentMark(row, laidOut) {
    if (!row.markWatch && typeof ResizeObserver === 'function') { row.markWatch = new ResizeObserver(() => placeSegmentMark(row, true)); row.markWatch.observe(row); }
    if (!laidOut) {   // (measured in the next frame, when the page is laid out anyway: a dialog just built is not laid out twice)
      if (!row.markFrame) row.markFrame = requestAnimationFrame(() => { row.markFrame = 0; placeSegmentMark(row, true); });
      return;
    }
    const chosen = row.querySelector('[aria-selected="true"]');
    if (!chosen || !chosen.offsetWidth) return;   // (not on screen now: the observer comes back when it is)
    Object.entries({ x: chosen.offsetLeft, y: chosen.offsetTop, w: chosen.offsetWidth, h: chosen.offsetHeight }).forEach(([name, value]) => row.style.setProperty('--seg-' + name, value + 'px'));
    row.classList.add('has-line');
    requestAnimationFrame(() => row.classList.add('is-placed'));   // (the first place is taken without a slide)
  }
  /* ---- + New slide: a live preview of a layout ----
     The layout's ▶ Preview button plays it; the pointer or keyboard resting on a tile for half a second plays its click steps once (peek, about 1.5 s, none with reduced motion): its thumbnail plays a live copy with the
     entrance animations, the effects (build, enter, step) and the slide's clicks, one every 1.4 s; after the last one it
     holds 2 s and starts again. ■ Stop (or leaving the tile with the keyboard) puts the still thumbnail back. One at a time. The copy is a clone of
     the layout: the deck's own slides, the editor's model and the saved file are never touched. With reduced motion ▶ Preview shows the
     end state (every click shown) and does not play. */
  const layoutPreview = {
    scenes: new WeakMap(),   // layout button -> its slide in the editor's model
    button: null, box: null, holder: null, still: null, copy: null,
    waiting: null, timer: 0, step: 0, total: 0,
    assets: null,   // the presentation's pictures, read once when the window opens
    /** Remembers the model slide of a layout button. */
    remember(button, scene) { this.scenes.set(button, scene); },
    /** Listens (once per grid) to the pointer and the keyboard on the layout buttons; `assets`: the pictures for the copies. */
    watch(grid, assets) {
      this.assets = assets || null;
      if (grid.layoutPreviewWatched) return;
      grid.layoutPreviewWatched = true;
      const tileOf = node => node && node.closest && (node.closest('.layout-tile') || node.closest('button[data-action="add-template"]'));
      const buttonOf = event => { const tile = tileOf(event.target), button = tile && (tile.matches('button') ? tile : tile.querySelector('button[data-action="add-template"]')); return button && grid.contains(button) ? button : null; };
      // ▶ Preview plays the layout (again: stops it); a click anywhere else on the tile adds it (+ Add). The pointer or the keyboard resting on a tile for half a second plays its click steps once (peek)
      grid.addEventListener('click', event => {
        const pill = event.target.closest && event.target.closest('.layout-preview-pill');
        const button = pill && buttonOf(event);
        if (!button) return;
        event.preventDefault();
        event.stopPropagation();
        if (this.button === button && !this.peeking) { this.stop(); return; }
        this.stop();
        runSafely('layout preview', () => this.start(button));
      }, true);
      let peekTimer = 0, peekTile = null;
      const peekAway = () => { clearTimeout(peekTimer); peekTile = null; if (this.peeking) this.stop(); };
      const peekSoon = (event, tile) => {
        const button = buttonOf(event);
        if (!button || peekTile === tile) return;
        peekAway();
        peekTile = tile;
        peekTimer = setTimeout(() => { if (!this.button && !motion.reduced) runSafely('layout peek', () => this.peek(button)); }, 500);
      };
      grid.addEventListener('pointerover', event => { const tile = tileOf(event.target); if (tile && event.pointerType !== 'touch') peekSoon(event, tile); });
      grid.addEventListener('pointerout', event => { const tile = tileOf(event.target); if (tile && peekTile === tile && !tile.contains(event.relatedTarget)) peekAway(); });
      grid.addEventListener('focusin', event => { const tile = tileOf(event.target); if (tile && event.target.matches(':focus-visible')) peekSoon(event, tile); });
      grid.addEventListener('focusout', event => { const tile = tileOf(event.target); if (tile && peekTile === tile && !tile.contains(event.relatedTarget)) peekAway(); });
      grid.addEventListener('focusout', event => { const button = buttonOf(event); if (button && !tileOf(button).contains(event.relatedTarget) && this.button === button) this.stop(); });
    },
    /** The peek: the tile's click steps play once (about 1.5 s) in its thumbnail, then the end state is back; a layout without click steps stays still. */
    peek(button) {
      const scene = this.scenes.get(button);
      if (!scene || this.button || !stepsOf(scene)) return;
      this.peeking = true;
      this.start(button);
      if (!this.button) this.peeking = false;
    },
    /** Starts the live copy in the button's thumbnail. */
    start(button) {
      const scene = this.scenes.get(button);
      const box = button.querySelector('.editor-thumb'), holder = box && box.querySelector('.editor-thumb-stage');
      if (!scene || !holder || !button.isConnected || button.hidden) return;
      const grid = button.closest('.editor-template-grid');
      if (grid && grid.mountPicture) grid.mountPicture(button);   // (+ New slide builds the pictures near the visible part only)
      this.button = button; this.box = box; this.holder = holder; this.still = holder.firstElementChild;
      if (!this.peeking) {   // (a peek leaves the ▶ Preview button as it is)
        (button.closest('.layout-tile') || button).classList.add('is-previewing');   // (its ▶ Preview says ■ Stop: css/13)
        const pill = button.parentElement.querySelector('.layout-preview-pill');
        if (pill) pill.setAttribute('aria-pressed', 'true');
      }
      this.play(scene);
    },
    /** One round: a fresh live copy, its entrance and effects, then the clicks on their own. */
    play(scene) {
      this.endCopy();
      const copy = this.copy = this.liveCopyOf(scene);
      this.holder.replaceChildren(copy);
      this.box.classList.remove('still-slide');
      runEffects(copy, 'build');
      copy.querySelectorAll('[data-split]').forEach(element => runSafely('text by word', () => splitText(element)));
      copy.classList.add('is-active');
      forceReflow(copy);
      copy.classList.add('is-visible');   // the entrance animations start, as on the real slide
      copy.querySelectorAll('.shape[data-draw]').forEach(shape => runSafely('shape draw', () => measureShapeDraw(shape)));
      copy.querySelectorAll('[data-split="line"]').forEach(element => runSafely('text by line', () => numberLines(element)));
      animateCountUps(copy, false);
      runEffects(copy, 'enter', copy, effectInfo(false));
      this.step = 0;
      this.total = stepsOf(copy);
      if (motion.reduced) { this.show(this.total); return; }   // (reduced motion: the end state, all clicks shown, and nothing moves; ■ Stop puts the still back)
      this.show(0);
      this.gap = this.peeking ? Math.min(600, Math.max(250, Math.round(1000 / this.total))) : 1400;
      this.timer = setTimeout(() => this.advance(), this.peeking ? this.gap : this.total ? 1800 : 3600);
    },
    /** A copy of the layout that plays: files in place, QR codes and charts drawn, no video playing, nothing to click. */
    liveCopyOf(scene) {
      const copy = document.importNode(scene, true);
      copy.querySelectorAll('[id]').forEach(element => element.removeAttribute('id'));
      resolveAssets(copy, this.assets || editor.modelAssets());
      copy.querySelectorAll('.qr-code').forEach(element => runSafely('QR code', () => drawQrCode(element)));
      copy.querySelectorAll('.chart').forEach(figure => runSafely('chart', () => drawChart(figure)));
      copy.querySelectorAll('video').forEach(video => { video.removeAttribute('autoplay'); video.muted = true; });
      copy.inert = true;
      copy.setAttribute('aria-hidden', 'true');
      return copy;
    },
    /** Shows click `step`: the cue state (applyCueState: click items, dimming, effects' step), then its numbers counting up. */
    show(step) {
      const copy = this.copy;
      const { newlyShown } = applyCueState(copy, step, { live: true });   // (its effects had their enter in play())
      newlyShown.forEach(element => countOnClick(element, true, false));
    },
    /** The next click every 1.4 s; after the last one a hold of 2 s, then from the start. */
    advance() {
      if (!this.box || !this.box.isConnected) { this.stop(); return; }
      if (this.step >= this.total) { if (this.peeking) this.stop(); else runSafely('layout preview', () => this.play(this.scenes.get(this.button))); return; }
      this.step++;
      runSafely('layout preview', () => this.show(this.step));
      this.timer = setTimeout(() => this.advance(), this.peeking ? (this.step >= this.total ? 500 : this.gap) : this.step >= this.total ? 2000 : 1400);
    },
    /** The live copy ends: its effects leave (timers, animation frames and canvases stop), its count-ups stop. */
    endCopy() {
      clearTimeout(this.timer);
      const copy = this.copy;
      this.copy = null;
      if (!copy) return;
      runEffects(copy, 'leave', copy);
      clearFocus(copy);
      copy.classList.remove('is-visible');   // (a running count-up stops with it)
    },
    /** Back to the still thumbnail; nothing keeps running. */
    stop() {
      clearTimeout(this.timer);
      this.waiting = null;
      this.peeking = false;
      if (!this.button) return;
      this.endCopy();
      if (this.holder && this.still) this.holder.replaceChildren(this.still);
      if (this.box) this.box.classList.add('still-slide');
      (this.button.closest('.layout-tile') || this.button).classList.remove('is-previewing');
      const pill = this.button.parentElement && this.button.parentElement.querySelector('.layout-preview-pill');
      if (pill) pill.setAttribute('aria-pressed', 'false');
      this.button = this.box = this.holder = this.still = null;
    },
  };
