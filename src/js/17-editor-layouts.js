//@ Section 17: thumbnail scaling, layoutPreview and layoutFinder (+ Slide).
//@ uses: editor, stage, runSafely, scenes, runEffects, root, CONFIG, fitHeroTitles, countOnClick (from 17-editor-core, 02-state, 03-helpers, 07-effects-registry, 01-config, 07-cover-title, 06-behaviours)
//@ where: editor-only
  /** What can have the keyboard in the panel (to find it again after a redraw: renderPanel). */
  const PANEL_FOCUSABLE = 'button, input, select, textarea, summary, a[href], [tabindex]:not([tabindex="-1"])';

  /** Every small slide picture in `container` scaled to the width of its box. */
  /** The categories of the layouts in + Slide, in their order (data-category on a template; none: mine). */
  const TEMPLATE_CATEGORIES = ['basics', 'text', 'numbers', 'diagrams', 'compare', 'media', 'audience', 'special', 'mine'];
  /** + Slide: the layouts that are only words get a sign of what they are on their picture, so they are told apart at a glance (an icon name, or one character). */
  const LAYOUT_GLYPHS = { '': 'plus', 'template-section': 'bookmark', 'template-quote': '“', 'template-question': '?', 'template-break': 'clock', 'template-big-number': '%' };
  /** The sign of a layout as HTML ('' when it has a picture of its own). */
  function layoutGlyphHtml(name) {
    const glyph = LAYOUT_GLYPHS[name];
    if (!glyph) return '';
    return '<i class="layout-glyph" aria-hidden="true">' + (glyph.length === 1 ? '<svg viewBox="0 0 24 24"><text x="12" y="21" text-anchor="middle">' + escapeHtml(glyph) + '</text></svg>' : uiIcon(glyph)) + '</i>';
  }

  /* (the scale is set on the picture's stage itself: a fixed --thumb-scale in the CSS for that stage would win over one
     inherited from its box, and the slide would be cut off on the right instead of shrunk, e.g. in two columns on a phone.
     A list or grid that changes width, a drawer opening, a tab shown, a phone turned, scales its pictures again) */
  const thumbnailResize = typeof ResizeObserver === 'function' ? new ResizeObserver(entries => entries.forEach(entry => { if (entry.target.matches('.editor-slide-list')) scaleSlideList(entry.target, [], true); else scaleThumbnailsNow(entry.target); })) : null;
  const watchedThumbnailLists = new WeakSet();
  function scaleThumbnailsNow(container) {
    const boxes = [];
    (Array.isArray(container) ? container : [container]).forEach(root => root.querySelectorAll('.editor-thumb').forEach(box => {   // (one container, or a list of them: + Slide scales the tiles it just built in one pass, round 30A)
      const stage = box.querySelector(':scope > .editor-thumb-stage');
      if (stage) boxes.push([stage, box]);
    }));
    const layoutWidths = new Map();   // (+ Slide: its layout tiles share one column width, so one shown tile per grid is measured, round 156)
    boxes.forEach(item => {
      const box = item[1], layout = box.closest('button[data-action="add-template"]'), grid = layout && layout.closest('.editor-template-grid');
      if (!grid) { item[1] = box.clientWidth; return; }   // (every width first, then the writes: the page is laid out once, not once a picture)
      if (layout.closest('[hidden]')) { item[1] = 0; return; }   // (a hidden tile is 0 wide: scaled once it shows)
      if (!layoutWidths.get(grid)) layoutWidths.set(grid, box.clientWidth);
      item[1] = layoutWidths.get(grid);
    });
    boxes.forEach(([stage, width]) => { if (width > 0) stage.style.setProperty('--thumb-scale', width / CONFIG.stage.width); });   // (hidden: 0 wide; scaled once it shows)
    boxes.forEach(([stage, width]) => { if (width > 0) fitHeroTitles(stage); });   // (a cover title fits as on the slide)
  }
  function scaleThumbnails(container) {
    if (!container) return;
    scaleThumbnailsNow(container);
    if (thumbnailResize && !watchedThumbnailLists.has(container)) { watchedThumbnailLists.add(container); thumbnailResize.observe(container); }
  }
  /** scaleThumbnails in the next frame, before it is painted: a window just built is laid out once, not once more for its pictures (round 156). */
  function scaleThumbnailsSoon(container) {
    if (!container || container.scaleFrame) return;
    container.scaleFrame = requestAnimationFrame(() => { container.scaleFrame = 0; scaleThumbnails(container); });
  }

  /* ---- The pictures of the slide list (round 30A) ----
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
    if (!width && !measure) {   // (not measured yet, e.g. the editor opening: in the next frame, when the page is laid out anyway, round 169)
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
    if (!laidOut) {   // (measured in the next frame, when the page is laid out anyway: a dialog just built is not laid out twice, round 156)
      if (!row.markFrame) row.markFrame = requestAnimationFrame(() => { row.markFrame = 0; placeSegmentMark(row, true); });
      return;
    }
    const chosen = row.querySelector('[aria-selected="true"]');
    if (!chosen || !chosen.offsetWidth) return;   // (not on screen now: the observer comes back when it is)
    Object.entries({ x: chosen.offsetLeft, y: chosen.offsetTop, w: chosen.offsetWidth, h: chosen.offsetHeight }).forEach(([name, value]) => row.style.setProperty('--seg-' + name, value + 'px'));
    row.classList.add('has-line');
    requestAnimationFrame(() => row.classList.add('is-placed'));   // (the first place is taken without a slide)
  }
  /* ---- + Slide: a live preview of a layout ----
     Only the layout's ▶ Preview button plays it (round 32A: moving over the tiles keeps them still): its thumbnail plays a live copy with the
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
      // ▶ Preview plays the layout (again: stops it); a click anywhere else on the tile adds it (+ Add). Moving the pointer or the keyboard over the tiles plays nothing (round 32A)
      grid.addEventListener('click', event => {
        const pill = event.target.closest && event.target.closest('.layout-preview-pill');
        const button = pill && buttonOf(event);
        if (!button) return;
        event.preventDefault();
        event.stopPropagation();
        if (this.button === button) { this.stop(); return; }
        this.stop();
        runSafely('layout preview', () => this.start(button));
      }, true);
      grid.addEventListener('focusout', event => { const button = buttonOf(event); if (button && !tileOf(button).contains(event.relatedTarget) && this.button === button) this.stop(); });
    },
    /** Starts the live copy in the button's thumbnail. */
    start(button) {
      const scene = this.scenes.get(button);
      const box = button.querySelector('.editor-thumb'), holder = box && box.querySelector('.editor-thumb-stage');
      if (!scene || !holder || !button.isConnected || button.hidden) return;
      const grid = button.closest('.editor-template-grid');
      if (grid && grid.mountPicture) grid.mountPicture(button);   // (+ Slide builds the pictures near the visible part only)
      this.button = button; this.box = box; this.holder = holder; this.still = holder.firstElementChild;
      (button.closest('.layout-tile') || button).classList.add('is-previewing');   // (its ▶ Preview says ■ Stop: css/13)
      const pill = button.parentElement.querySelector('.layout-preview-pill');
      if (pill) pill.setAttribute('aria-pressed', 'true');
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
      this.timer = setTimeout(() => this.advance(), this.total ? 1800 : 3600);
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
      if (this.step >= this.total) { runSafely('layout preview', () => this.play(this.scenes.get(this.button))); return; }
      this.step++;
      runSafely('layout preview', () => this.show(this.step));
      this.timer = setTimeout(() => this.advance(), this.step >= this.total ? 2000 : 1400);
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
  /* ---- + Slide: find a layout (round 8A) ----
     A search box over the category tabs filters the layouts at once by their name, their category and the short task
     words in data-keywords on each template ("show a trend", "compare three options", "quote"). ☆ on a layout (or F on
     it) makes it a favourite; the last six layouts used are Recent. Both lists live in this browser (localStorage),
     never in the file. ↓ from the box goes to the layouts, arrows move between them, Enter adds the first match. */
  /** Arrows, Home and End in a grid of tiles: the tile they lead to from tiles[index] (↑ ↓: the nearest one across in the
      row above or below), or null at an edge. Shared by + Slide and the overview. */
  function gridNeighbour(tiles, index, key) {
    if (key === 'Home') return tiles[0];
    if (key === 'End') return tiles[tiles.length - 1];
    if (key === 'ArrowLeft' || key === 'ArrowRight') return tiles[index + (key === 'ArrowRight' ? 1 : -1)] || null;
    const box = tiles[index].getBoundingClientRect(), middle = box.left + box.width / 2, down = key === 'ArrowDown';
    const rows = tiles.map(tile => [tile, tile.getBoundingClientRect()]).filter(item => (down ? item[1].top > box.top + 4 : item[1].top < box.top - 4));
    if (!rows.length) return null;
    const rowTop = down ? Math.min(...rows.map(item => item[1].top)) : Math.max(...rows.map(item => item[1].top));
    return rows.filter(item => Math.abs(item[1].top - rowTop) <= 4).sort((a, b) => Math.abs(a[1].left + a[1].width / 2 - middle) - Math.abs(b[1].left + b[1].width / 2 - middle))[0][0];
  }
  const layoutFinder = {
    TABS: ['favourites', 'recent'],
    RECENT_MAX: 6,
    STOP_WORDS: new Set(['a', 'an', 'the', 'and', 'or', 'of', 'to', 'for', 'in', 'on', 'with', 'my', 'our', 'your', 'i', 'we', 'want', 'need', 'show', 'make', 'some', 'about', 'this', 'that', 'slide', 'slides', 'layout', 'layouts', 'is', 'are', 'it',
      'een', 'de', 'het', 'van', 'met', 'mijn', 'onze', 'dia', 'le', 'la', 'les', 'un', 'une', 'des', 'du', 'pour', 'avec', 'mon', 'ma', 'nos', 'et', 'en']),
    /** Dutch and French search words (a start, without accents) and the English task words they find: one table for both. */
    FOREIGN_WORDS: {
      grafiek: 'chart graph', diagram: 'chart', tijdlijn: 'timeline', planning: 'roadmap schedule plan', citaat: 'quote', uitspraak: 'quote saying', cijfer: 'numbers figures stat kpi',
      getal: 'number', stemming: 'vote poll', peiling: 'poll survey', vraag: 'question', vragen: 'question', stap: 'steps process', bedankt: 'thank', dank: 'thank',
      hoofdstuk: 'chapter', vergelijk: 'compare versus', afbeelding: 'picture image photo', kaart: 'map card', inleiding: 'intro', welkom: 'welcome', doel: 'goals objectives',
      resultat: 'results', groei: 'growth', omzet: 'revenue sales', taart: 'pie', staaf: 'bars', balk: 'bars', tabel: 'table', overzicht: 'overview summary',
      samenvatting: 'summary', mensen: 'people team', aftellen: 'countdown', lijst: 'list', opsomming: 'bullets list', trechter: 'funnel', woordwolk: 'cloud words',
      prijs: 'price pricing', afsluit: 'closing end', einde: 'end closing', graphique: 'chart graph', chronologie: 'timeline', calendrier: 'schedule calendar',
      citation: 'quote', equipe: 'team', chiffre: 'numbers figures stat kpi', nombre: 'number', sondage: 'poll survey vote', etape: 'steps process', merci: 'thank',
      chapitre: 'chapter', compar: 'compare versus', carte: 'map card', objectif: 'goals objectives', croissance: 'growth', vente: 'sales', tableau: 'table',
      camembert: 'pie', barre: 'bars', bienvenue: 'welcome', resume: 'summary', apercu: 'overview', liste: 'list', entonnoir: 'funnel', rebours: 'countdown',
      minuteur: 'timer', prix: 'price pricing', conclusion: 'closing end', avant: 'before', apres: 'after', personne: 'people', nuage: 'cloud'
    },
    favourites: [], recent: [],
    query: '', tabBeforeSearch: null,
    /** A list kept in this browser ('favourites' or 'recent'): layout names ('' = the empty slide). */
    read(kind) {
      try { const names = JSON.parse(localStorage.getItem('presentation-editor.layout-' + kind) || '[]'); return Array.isArray(names) ? names.filter(name => typeof name === 'string') : []; } catch (e) { return []; }
    },
    write(kind, names) {
      try { localStorage.setItem('presentation-editor.layout-' + kind, JSON.stringify(names)); } catch (e) { /* not remembered */ }
    },
    /** Reads both lists when + Slide opens; the search starts empty. */
    load() {
      this.favourites = this.read('favourites');
      this.recent = this.read('recent');
      this.query = '';
      this.tabBeforeSearch = null;
    },
    /** A layout was used (+ Slide or Change layout): first in Recent. */
    used(name) {
      const names = this.read('recent').filter(other => other !== name);
      names.unshift(name);
      this.recent = names.slice(0, this.RECENT_MAX);
      this.write('recent', this.recent);
    },
    /** True when the layout button belongs in the tab (a category, Favourites or Recent). */
    inTab(button, tab) {
      if (tab === 'favourites') return this.favourites.includes(button.dataset.template);
      if (tab === 'recent') return this.recent.includes(button.dataset.template);
      return button.dataset.category === tab;
    },
    /** The search box, the ☆ on every layout and the keys (after addCategoryTabs built the tabs). */
    setUp(grid) {
      const tabs = grid.querySelector('.editor-template-tabs');
      if (!tabs) return;
      const head = document.createElement('div');
      head.className = 'layout-finder';
      head.innerHTML = '<div class="layout-find-row"><input type="search" class="layout-find" autocomplete="off" spellcheck="false" enterkeyhint="go"><span class="layout-find-count" role="status"></span></div><div class="layout-find-none" role="status" hidden><p></p><span class="layout-find-words"></span></div>';
      const input = head.querySelector('input');
      input.placeholder = ui('editor.layoutSearch');
      input.setAttribute('aria-label', ui('editor.layoutSearchLabel'));
      const none = head.querySelector('.layout-find-none');
      none.querySelector('p').textContent = ui('editor.layoutNoneFound');
      // the task words as buttons: one click searches for it
      none.querySelector('.layout-find-words').innerHTML = ui('editor.layoutTaskWords').split(/,\s*/).map(word => '<button type="button" data-find-word="' + escapeHtml(word) + '">' + escapeHtml(word) + '</button>').join('');
      none.addEventListener('click', event => { const word = event.target.closest('[data-find-word]'); if (word) { input.value = word.dataset.findWord; this.search(grid, input.value); if (event.pointerType !== 'touch') input.focus(); } });   // (back in the box, but a tap brings no phone keyboard over the results)
      tabs.before(head);
      head.appendChild(tabs);
      if (tabs.pick) head.appendChild(tabs.pick);
      head.appendChild(none);   // (under the tabs: they do not move when it shows)
      grid.querySelectorAll('button[data-action="add-template"]').forEach(button => {
        const tools = button.parentElement.querySelector('.layout-tile-tools');
        if (tools) tools.insertAdjacentHTML('beforeend', '<button type="button" class="layout-fav" aria-pressed="false">' + uiIcon('star') + '</button>');
        this.drawStar(button);
      });
      this.rove(grid);   // (the Favourite buttons exist now)
      input.addEventListener('input', () => this.search(grid, input.value));
      input.addEventListener('keydown', event => this.onSearchKey(event, grid, input));
      // a tab clicked: the search ends (before the tab shows its layouts)
      tabs.addEventListener('click', () => { if (this.query) { input.value = ''; this.query = ''; this.tabBeforeSearch = null; } }, true);
      if (grid.layoutFinderWatched) return;
      grid.layoutFinderWatched = true;   // (the window's grid is reused by other windows: these listen once and check)
      grid.addEventListener('click', event => {
        const star = event.target.closest && event.target.closest('.layout-fav');
        const button = star && star.closest('.layout-tile') && star.closest('.layout-tile').querySelector('button[data-action="add-template"]');
        if (!button || !grid.contains(button)) return;
        event.preventDefault();
        event.stopPropagation();   // (the star never adds the layout)
        this.toggle(grid, button);
      }, true);
      grid.addEventListener('keydown', event => this.onTileKey(event, grid));
      grid.addEventListener('focusin', event => {   // a tile (or one of its buttons) took the focus: it is the current one
        const tile = event.target.closest && event.target.closest('.layout-tile');
        const button = tile && tile.querySelector(':scope > button[data-action="add-template"]');
        if (button && grid.contains(button)) this.rove(grid, button);
      });
    },
    /** The star of one layout: filled when it is a favourite. */
    drawStar(button) {
      const star = button.parentElement && button.parentElement.querySelector('.layout-fav');
      if (!star) return;
      const on = this.favourites.includes(button.dataset.template);
      const name = (button.querySelector(':scope > span') || button).textContent;
      star.classList.toggle('is-on', on);
      star.setAttribute('aria-pressed', String(on));
      star.setAttribute('aria-label', ui('editor.layoutFavouriteNamed', { name }));
      star.title = ui('editor.layoutFavourite');
    },
    /** ☆ / F: the layout becomes a favourite, or no longer is; the tabs follow. */
    toggle(grid, button) {
      const name = button.dataset.template;
      this.favourites = this.read('favourites');
      if (this.favourites.includes(name)) this.favourites = this.favourites.filter(other => other !== name);
      else this.favourites.push(name);
      this.write('favourites', this.favourites);
      this.drawStar(button);
      this.countTabs(grid);
      if (editor.templateCategory === 'favourites') this.reshow(grid, 'favourites');
    },
    /** Favourites and Recent: their counts, shown only when they have layouts. */
    countTabs(grid) {
      const buttons = Array.from(grid.querySelectorAll('button[data-action="add-template"]'));
      this.TABS.forEach(kind => {
        const tab = grid.querySelector('.editor-template-tabs [data-tab="' + kind + '"]');
        if (!tab) return;
        const count = buttons.filter(button => this.inTab(button, kind)).length;
        tab.textContent = ui('editor.category.' + kind) + ' ' + count;
        tab.hidden = !count;
      });
      const tabs = grid.querySelector('.editor-template-tabs');
      if (tabs && tabs.drawPick) tabs.drawPick();
    },
    /** Shows a tab again through addCategoryTabs (its `show`). */
    reshow(grid, tab) {
      const tabs = grid.querySelector('.editor-template-tabs');
      if (tabs && tabs.showTab) tabs.showTab(tab);
    },
    /** Typing in the box: all layouts are searched (the tab comes back when the box is emptied). */
    search(grid, value) {
      const query = value.trim();
      if (query && this.tabBeforeSearch === null) this.tabBeforeSearch = editor.templateCategory || 'all';
      this.query = query;
      if (query) this.reshow(grid, 'all');
      else { const back = this.tabBeforeSearch || 'all'; this.tabBeforeSearch = null; this.reshow(grid, back); }
    },
    /** The words of a text, simplified: small letters, no plural s ("charts" finds "chart"). */
    wordsOf(text) {
      return String(text || '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').split(/[^\p{L}\p{N}]+/u).filter(Boolean).map(word => (word.length > 3 && /[^s]s$/.test(word) ? word.slice(0, -1) : word));
    },
    /** A searched word and, for a Dutch or French one, the English task words it stands for. */
    alternatives(word) {
      const forms = this.singulars(word);
      const found = Object.keys(this.FOREIGN_WORDS).filter(key => forms.some(form => (key.startsWith(form) ? form.length >= 4 : form.startsWith(key))));
      return [word, ...found.flatMap(key => this.wordsOf(this.FOREIGN_WORDS[key]))];   // (simplified like the layouts' words: "bars" fits "bar")
    },
    /** A Dutch or French plural and the singulars it may stand for ("citaten" → "citaat", "prijzen" → "prijs", "staven" → "staaf", "tableaux" → "tableau"). */
    singulars(word) {
      const base = word.replace(/(en|x)$/, '');
      if (base === word || base.length < 3) return [word];
      const soft = base.replace(/([^aeiou])\1$/, '$1').replace(/z$/, 's').replace(/v$/, 'f');   // (stappen → stap, prijzen → prijs, staven → staf)
      return [word, base, soft, soft.replace(/([aeou])([^aeiou])$/, '$1$1$2')];   // (citat → citaat, staf → staaf)
    },
    /** True when a searched word fits a word of a layout: its start ("num" → "numbers"), or the same stem ("comparison" → "compare"). */
    fits(word, other) {
      if (other.startsWith(word)) return true;
      if (word.length < 5 || other.length < 5) return false;
      let same = 0;
      while (same < word.length && word[same] === other[same]) same++;
      return same >= 5 && same >= Math.min(word.length, other.length) - 2;
    },
    /** How well a layout fits the searched words: { matched: words found, points: name 3, task word 2 (a bit more early in the list), category 1 }. */
    score(button, words) {
      const scene = layoutPreview.scenes.get(button);
      const label = button.querySelector(':scope > span');
      const name = this.wordsOf((label ? label.textContent : '') + ' ' + (button.dataset.template || '').replace(/^template-/, ''));
      const keywords = this.wordsOf(scene && scene.getAttribute('data-keywords'));
      const category = this.wordsOf(button.dataset.category === 'mine' ? ui('editor.category.mine') : ui('editor.category.' + button.dataset.category) + ' ' + button.dataset.category);
      let matched = 0, points = 0;
      words.forEach(searched => {
        const value = Math.max(...this.alternatives(searched).map(word => {
          const at = keywords.findIndex(other => this.fits(word, other));   // (a task word early in the list is what the layout is most for: a small extra)
          return name.some(other => this.fits(word, other)) ? 3 : at >= 0 ? 2 + 0.5 / (at + 1) : category.some(other => this.fits(word, other)) ? 1 : 0;
        }));
        if (value) { matched++; points += value; }
      });
      return { matched, points };
    },
    /** The layout most likely to come after the chosen slide (+ Slide adds after it): a title → an agenda (or a section once there
        is one), an agenda → a section, a section or a big number → text, the last slide of a talk → Thank you; else text. Null in
        Change layout. */
    suggestion() {
      const scene = editor.selected, scenes = editor.modelScenes();
      if (editor.layoutChange || !scene) return null;
      const has = name => !!editor.templateScenes().find(template => template.getAttribute('data-name') === name);
      const pick = (...names) => names.find(has) || null;
      const index = scenes.indexOf(scene), number = scene.querySelector('.section-number');
      if (scene.querySelector('.closing, .thanks-contact')) return pick('template-backup', 'template-title-bullets');
      if (scene.querySelector('.agenda')) return pick('template-section', 'template-title-bullets');
      if (scene.querySelector('h1.template-title') || (index === 0 && scene.querySelector('h1')))
        return scenes.some(other => other.querySelector('.agenda')) ? pick('template-section', 'template-title-bullets') : pick('template-agenda', 'template-title-bullets');
      if (number && !number.querySelector('.count-up')) return pick('template-title-bullets');
      if (index === scenes.length - 1 && scenes.length >= 4) return pick('template-thanks', 'template-title-bullets');
      return pick('template-title-bullets');
    },
    /** The suggested layout leads its list (All, or its own tab) with a Suggested tag; a search or another tab takes it away. */
    markSuggested(buttons, tab) {
      const name = this.query ? null : this.suggestion();
      buttons.forEach(button => {
        const on = name !== null && button.dataset.template === name && tab !== 'recent' && (tab === 'all' || this.inTab(button, tab));
        const tile = button.parentElement, label = button.querySelector(':scope > span');
        if (tile && tile.matches('.layout-tile')) tile.classList.toggle('is-suggested', on);
        let tag = button.querySelector(':scope > .layout-suggested-tag');
        if (on && !tag) { tag = document.createElement('b'); tag.className = 'layout-suggested-tag'; tag.setAttribute('aria-hidden', 'true'); tag.textContent = ui('editor.layoutSuggested'); button.appendChild(tag); }
        if (tag) tag.hidden = !on;
        if (label) button.setAttribute('aria-label', ui(editor.layoutChange ? 'editor.layoutUseNamed' : on ? 'editor.layoutAddSuggestedNamed' : 'editor.layoutAddNamed', { name: label.textContent }));
        if (on) button.rank = -1;
      });
    },
    /** At the end of addCategoryTabs' show(tab): Recent in the order used; a search shows only the best matches, best first;
        without a search the suggested layout comes first. */
    filter(grid, buttons, tab) {
      buttons.forEach(button => { button.rank = 0; });
      this.markSuggested(buttons, tab);
      if (tab === 'recent') this.recent.forEach((name, index) => { const button = buttons.find(other => other.dataset.template === name); if (button) button.rank = index + 1; });
      const head = grid.querySelector('.layout-finder');
      const count = head && head.querySelector('.layout-find-count'), none = head && head.querySelector('.layout-find-none');
      const words = this.wordsOf(this.query).filter(word => !this.STOP_WORDS.has(word));
      if (!this.query || !words.length) {
        if (count) count.textContent = '';
        if (none) none.hidden = true;
        return;
      }
      const scores = buttons.map(button => this.score(button, words));
      const best = Math.max(0, ...scores.map(score => score.matched));
      let shown = 0;
      buttons.forEach((button, index) => {
        button.hidden = !best || scores[index].matched < best;   // (only the layouts that fit the most words)
        if (!button.hidden) { shown++; button.rank = 100 - scores[index].points; }
      });
      if (count) count.textContent = ui('editor.layoutFound', { count: shown });
      if (none) none.hidden = shown > 0;
      scaleThumbnails(grid);
    },
    /** The layouts shown, in the order on screen (rows, then left to right): the tiles are in that order in the DOM (arrange). */
    shownTiles(grid) {
      return Array.from(grid.querySelectorAll('button[data-action="add-template"]:not([hidden])'));
    },
    /** Puts the tiles in the DOM in the order they are shown (Recent as used, a search best match first, else as listed), so Tab
        and the arrows go the same way; only moves them when that order changed. */
    arrange(grid, buttons) {
      const tiles = buttons.map(button => button.parentElement).filter(tile => tile.matches('.layout-tile'));
      const rankOf = tile => tile.querySelector(':scope > button[data-action="add-template"]').rank || 0;
      const sorted = tiles.slice().sort((a, b) => rankOf(a) - rankOf(b) || a.seq - b.seq);
      const now = Array.from(grid.children).filter(node => node.matches('.layout-tile'));
      if (sorted.length !== now.length || sorted.some((tile, index) => tile !== now[index])) sorted.forEach(tile => grid.appendChild(tile));
      grid.currentTile = null;   // (a new list: the way in is its first tile)
      this.rove(grid);
    },
    /** One way into the tiles with Tab (roving tabindex): the current tile's Add, Preview and Favourite buttons are Tab stops, the
        other tiles' are not (they are reached with the arrows, which move the current tile). */
    rove(grid, preferred) {
      const tiles = this.shownTiles(grid);
      if (!tiles.length) return;
      const current = tiles.includes(preferred) ? preferred : tiles.includes(grid.currentTile) ? grid.currentTile : tiles[0];
      grid.currentTile = current;
      grid.querySelectorAll('.layout-tile').forEach(tile => {
        const on = tile.contains(current);
        tile.querySelectorAll(':scope > button, :scope > .layout-tile-tools > button').forEach(button => { button.tabIndex = on ? 0 : -1; });
      });
    },
    /** In the box: ↓ to the layouts, Enter adds the first one (with nothing typed: the suggested one), Esc empties the box first. */
    onSearchKey(event, grid, input) {
      if (event.key === 'ArrowDown') {
        const first = this.shownTiles(grid)[0] || grid.querySelector('.layout-find-none:not([hidden]) button');   // (nothing found: the task words)
        if (first) { event.preventDefault(); first.focus(); }
      } else if (event.key === 'Enter' && !event.isComposing) {
        const tiles = this.shownTiles(grid);
        const first = input.value.trim() ? tiles[0] : tiles.find(button => button.parentElement.classList.contains('is-suggested')) || tiles[0];   // (an empty box: the suggested layout)
        event.preventDefault();
        if (first) first.click();
      } else if (event.key === 'Escape' && input.value) {
        event.preventDefault();
        event.stopPropagation();   // (the window stays open)
        input.value = '';
        this.search(grid, '');
      }
    },
    /** On a layout: arrows move (↑ from the top row: back to the box), Home/End, F makes it a favourite. */
    onTileKey(event, grid) {
      const tile = event.target.closest && event.target.closest('.layout-tile');
      const button = tile && tile.querySelector(':scope > button[data-action="add-template"]');   // (also from its Preview or Favourite button)
      if (!button || !grid.querySelector('.layout-finder') || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.key.toLowerCase() === 'f' && !event.shiftKey) { event.preventDefault(); this.toggle(grid, button); return; }
      if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return;
      const tiles = this.shownTiles(grid), index = tiles.indexOf(button);
      if (index < 0) return;
      event.preventDefault();
      const next = gridNeighbour(tiles, index, event.key) || (event.key === 'ArrowUp' ? grid.querySelector('.layout-find') : null);   // (↑ from the top row: the search box)
      if (next) { next.focus(); if (next.scrollIntoView) next.scrollIntoView({ block: 'nearest' }); }
    },
  };

