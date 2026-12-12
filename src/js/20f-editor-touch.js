//@ Section 20f: editorTouch, tablets and phones.
//@ uses: isTouchScreen, editor, editorCanvas, editorCommands, scenes, runSafely, stage, interfaceTexts, escapeHtml, slideHeadingOf, titleOf, slideSpokenName (from 17-editor-core, 18-editor-canvas, 20c-commands-menus, 02-state, 03-helpers, 04-texts)
//@ where: editor-only
  /* ===========================================================================
     20f. TABLETS AND PHONES (editorTouch; css/13 "Tablets and phones")
     A finger as the main pointer (.is-touch): big tap targets and handles; a tap selects, a double-tap (or ✎ Edit
     text in the bar above the selection) types with the on-screen keyboard, holding a finger opens the element's menu,
     two fingers zoom and pan the slide. A narrow window or a tablet (.is-compact): a compact top bar (the menus under
     ⋯ when there is no room for them), the slide list and the properties as drawers (upright: a sheet from the
     bottom) that a swipe, × or a tap beside them closes; the timeline hidden. The keyboard: the editor shrinks to the
     part of the screen above it (visualViewport) and the text being typed stays in view.
     =========================================================================== */
  /* ---- Tablet: the room under the slide holds the row of slides and, above it, the selection's bar ----
     can-bottom: the screen is a tablet (a finger, compact, 600 px or more wide, held upright or lying down with 700 px of height); has-bottom:
     and the person has not switched it off (the Strip button in the status bar; remembered in this browser). The row shows a
     small picture of every slide, the open one marked; a tap opens it. The selection bar (the same one that floats over the slide
     elsewhere) lies in the strip above it with the most used controls. The drawers stay for everything else. */
  const editorFilmstrip = {
    key: 'presentation-editor.strip',
    kept: new Map(),   // the slide's name -> { markup, index, item, cell } (a cell stays with its slide)
    pending: new Map(),   // a picture's button -> its model slide, until the picture is built
    watch: null,
    /** True unless the row of slides was turned off (remembered in this browser). */
    wanted() {
      let kept = null;
      try { kept = localStorage.getItem(this.key); } catch (error) { kept = null; }
      if (kept) return kept !== 'off';
      return !(window.innerWidth > window.innerHeight && window.innerHeight < 820);   // (nothing chosen yet: a tablet lying down keeps the room for the slide, the Strip button brings the row)
    },
    /** True while the row of slides shows under the slide. */
    active() { return !!editor.element && editor.element.classList.contains('has-bottom'); },
    /** Called with the layout: the classes, and the slide, the row and the bar find their places when they change. */
    applyLayout(element, can) {
      const was = element.classList.contains('has-bottom');
      const now = can && this.wanted();
      element.classList.toggle('can-bottom', can);
      element.classList.toggle('has-bottom', now);
      const toggle = element.querySelector('.editor-strip-toggle');
      if (toggle) toggle.setAttribute('aria-pressed', String(now));
      if (was === now) return;
      requestAnimationFrame(() => runSafely('slide strip', () => { if (!editor.isOpen()) return; if (now) this.render(); editorCanvas.fit(); editorCommands.placeBar(); }));
    },
    /** The Strip button: the row and the bar under the slide, or not. */
    toggle() {
      try { localStorage.setItem(this.key, this.wanted() ? 'off' : 'on'); } catch (error) { /* not remembered */ }
      editorCommands.applyLayout();
    },
    /** The row of slides: a line per slide that did not change stays; the open one is marked and scrolled into view. */
    render() {
      const strip = editor.element.querySelector('.editor-filmstrip');
      if (!strip) return;
      const scenes = editor.modelScenes(), items = [], live = new Set();
      if (this.watch) this.watch.disconnect();
      this.watch = typeof IntersectionObserver === 'function' ? new IntersectionObserver(entries => entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        this.watch.unobserve(entry.target);
        this.mount(entry.target);
      }), { root: strip, rootMargin: '0px 240px' }) : null;
      const cells = [];
      scenes.forEach((scene, index) => {
        const line = this.filmLine(scene, index, scenes[index - 1]);
        live.add(scene.getAttribute('data-name') || '');
        cells.push(line.cell);
        items.push(line.item);
      });
      this.kept.forEach((line, name) => { if (!live.has(name)) { this.kept.delete(name); this.pending.delete(line.item); } });   // (a slide that is gone: its entry goes at once)
      cells.push(this.addCell || (this.addCell = this.makeAddCell()));
      cells.forEach((cell, position) => { if (strip.children[position] !== cell) strip.insertBefore(cell, strip.children[position] || null); });
      while (strip.children.length > cells.length) strip.lastElementChild.remove();
      items.forEach(item => { if (item.querySelector('.editor-thumb-stage > *')) this.pending.delete(item); else if (this.watch) this.watch.observe(item); else this.mount(item); });
      scaleThumbnails(strip);
      if (!this.clicks) { this.clicks = true; this.listenToStrip(strip); }
      this.rove(strip, strip.contains(document.activeElement) ? document.activeElement.closest('.film-item') : null);
      const open = strip.querySelector('.is-selected');
      if (open) strip.scrollLeft = Math.max(0, open.offsetLeft - (strip.clientWidth - open.offsetWidth) / 2);   // (the open slide in the middle)
    },
    /** The kept line of the slide `scene` at `index` in the row ({ markup, index, item, cell, title }): made the first time,
        its number and heading (and the chapter's name over the first slide of a chapter, after `previous`) and its picture renewed only when they changed, its marks (open, skipped) set. */
    filmLine(scene, index, previous) {
      // a slide keeps its cell (found by its name): a moved slide only gets its new number, an edited one only a new picture
      const markup = scene.outerHTML, name = scene.getAttribute('data-name') || '', title = slideHeadingOf(scene), chapter = titleOf(scene);
      const opens = !previous || titleOf(previous) !== chapter ? chapter : '';   // (the slides of one chapter differ by their own headings)
      let line = this.kept.get(name);
      if (!line) {
        // a list item holds a box with the picture and the short title (read by no screen reader) and, over all of it, the slide's own empty button: its name is the label, never the mini slide's words
        const cell = document.createElement('li');
        cell.className = 'film-cell';
        const item = document.createElement('div');
        item.className = 'film-item';
        item.innerHTML = '<span class="editor-thumb still-slide" aria-hidden="true"><span class="editor-thumb-stage"></span></span><span class="film-caption" aria-hidden="true"><span class="film-number"></span><span class="film-title"></span></span><button type="button" class="film-hit"></button>';
        cell.appendChild(item);
        line = { markup, index: -1, item, cell, title: null, opens: null };
        this.kept.set(name, line);
      }
      if (line.index !== index || line.title !== title || line.opens !== opens) {
        line.index = index;
        line.title = title;
        line.opens = opens;
        line.cell.dataset.chapter = opens;
        line.cell.classList.toggle('opens-chapter', !!opens && index > 0);
        line.item.dataset.index = index;
        line.item.querySelector('.film-hit').setAttribute('aria-label', ui('editor.filmSlideLabel', { number: index + 1, title: slideSpokenName(scene) }));
        line.item.querySelector('.film-number').textContent = index + 1;
        line.item.querySelector('.film-title').textContent = title;
      }
      if (line.markup !== markup) {   // the slide changed: its picture is built again (the cell and the button stay)
        line.markup = markup;
        line.item.querySelector('.editor-thumb-stage').replaceChildren();
      }
      line.item.classList.toggle('is-selected', scene === editor.selected);
      line.item.classList.toggle('is-skipped', scene.hasAttribute('data-skip'));
      const hit = line.item.querySelector('.film-hit');
      if (scene === editor.selected) hit.setAttribute('aria-current', 'true'); else hit.removeAttribute('aria-current');
      this.pending.set(line.item, scene);
      return line;
    },
    /** Once: a tap on the row opens that slide; the arrows, Home and End move between the slides; a hold lifts one or opens its menu. */
    listenToStrip(strip) {
      strip.addEventListener('click', event => {
        const item = event.target.closest('.film-item');
        const scene = item && editor.modelScenes()[Number(item.dataset.index)];
        if (scene && scene !== editor.selected) editor.select(scene);
      });
      strip.addEventListener('keydown', event => this.onKey(event, strip));
      editorTouch.setUpSlideList(strip, 'x', item => editorTouch.openSlideMenu(item));
      strip.addEventListener('focusin', event => { const item = event.target.closest && event.target.closest('.film-item'); if (item) this.rove(strip, item); });
    },
    /** The last cell of the row: a button that adds a slide (the same look as the others). */
    makeAddCell() {
      const cell = document.createElement('li');
      cell.className = 'film-cell';
      cell.innerHTML = '<button type="button" class="film-add" data-action="add-slide" data-ui-title="cmd.addSlide">' + uiIcon('plus') + '<span data-ui="editor.addSlideNew"></span></button>';
      applyInterfaceTexts(cell);
      return cell;
    },
    /** One Tab stop for the whole row (roving tabindex): the slide with the focus, else the open slide, else the first. */
    rove(strip, preferred) {
      const items = Array.from(strip.querySelectorAll('.film-item'));
      const current = items.includes(preferred) ? preferred : strip.querySelector('.film-item.is-selected') || items[0];
      items.forEach(item => { item.querySelector('.film-hit').tabIndex = item === current ? 0 : -1; });
    },
    /** ← → move to the neighbouring slide, Home and End to the first and the last (Enter or Space opens the one in focus: it is a button). */
    onKey(event, strip) {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const items = Array.from(strip.querySelectorAll('.film-item')), index = items.indexOf(event.target.closest('.film-item'));
      if (index < 0) return;
      const keys = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: items.length - 1 };
      if (!(event.key in keys)) return;
      event.preventDefault();
      const next = items[Math.max(0, Math.min(items.length - 1, keys[event.key]))];
      if (next && next !== items[index]) { next.querySelector('.film-hit').focus(); next.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
    },
    /** A slide's picture is built when its place in the row comes near the screen (a long talk builds a few, not all). */
    mount(item) {
      const scene = this.pending.get(item);
      if (!scene) return;
      this.pending.delete(item);
      item.querySelector('.editor-thumb-stage').appendChild(editorCanvas.stillCopyOf(scene, editor.modelAssets()));
      scaleThumbnailsNow(item);
    },
  };
  /** The rows that scroll sideways on a small screen and show a fade where more is hidden (editorTouch.updateCues). */
  const SCROLL_CUE_ROWS = '.editor-template-tabs, .editor-template-tabs > .editor-segments, .editor-textbar, .editor-quickbar';
  const editorTouch = {
    on: false,          // a finger is the main pointer (pointer: coarse)
    panning: false,     // ✋ Pan: one finger scrolls the slide
    compact: false,     // compact top bar, drawers
    sheet: false,       // upright: the properties come up from the bottom
    drawers: { left: false, right: false },   // the sides that are drawers because of the screen (not because of 📌)
    press: null,        // one finger on the canvas: { x, y, time, target, moved, long, timer }
    lastTap: null,      // the tap before (a double-tap): { time, x, y }
    pinch: null,        // two fingers on the canvas: { distance, zoom, x, y, frame }
    autoZoomed: false,  // the canvas zoomed in on a text to type in it (back to the whole slide when typing ends)
    more: null,         // the open ⋯ menu
    holdMs: 500,        // a finger held this long: the menu (canvas) or the slide lifted to move (slide list)
    liveMs: 500,        // a number typed in a panel field goes in after this pause (applyNumber)
    live: null,         // the number field applied while typing: { input, value } (one undo step until it is left)
    doubleTapMs: 400,   // two taps within this time on one spot: a double-tap

    /** Once, when the editor is built: the gestures on the canvas, the drawers, the slide list, the keyboard. */
    setUp() {
      const element = editor.element;
      this.handlePx = CONFIG.editor.handlePx;
      this.coarse = window.matchMedia ? window.matchMedia('(pointer: coarse)') : null;
      if (this.coarse && this.coarse.addEventListener) this.coarse.addEventListener('change', () => { if (editor.isOpen()) editorCommands.applyLayout(); });
      const canvas = element.querySelector('.editor-canvas');
      canvas.addEventListener('touchstart', event => this.onTouchStart(event), { passive: false });
      canvas.addEventListener('touchmove', event => this.onTouchMove(event), { passive: false });
      canvas.addEventListener('touchend', event => this.onTouchEnd(event), { passive: false });
      canvas.addEventListener('touchcancel', event => this.onTouchEnd(event), { passive: false });
      document.addEventListener('pointermove', event => { if (event.pointerType === 'touch') this.onFingerMove(event.clientX, event.clientY); }, true);   // (the browser holds back touchmove for the first pixels; pointermove comes at once)
      // a held finger opens the editor's own menu (js 20f onTouchStart); the browser's long-press menu never does (but in the
      // text being typed it does: select, copy, paste as everywhere else)
      canvas.addEventListener('contextmenu', event => { if (this.on && !this.inTypedText(event.target) && (event.pointerType === 'touch' || this.press || this.recentLong())) { event.preventDefault(); event.stopPropagation(); } }, true);
      canvas.addEventListener('focusout', event => { if (event.target.isContentEditable) setTimeout(() => this.afterTyping(), 0); });
      canvas.addEventListener('focusin', event => { if (event.target.isContentEditable) this.typingChanged(); });
      runSafely('touch extras', () => this.setUpExtras(element, canvas));
      // the finger that held an element lifts over the menu that opened under it: that lift is no click on a menu row
      document.addEventListener('click', event => { if (Date.now() < (this.swallowClicksUntil || 0)) { event.preventDefault(); event.stopImmediatePropagation(); } }, true);
      const scrim = document.createElement('div');
      scrim.className = 'editor-scrim';
      scrim.addEventListener('pointerdown', event => { event.preventDefault(); this.closeDrawers(); });
      element.appendChild(scrim);
      // (the scrim's rules read three classes of the editor, set here when a menu sheet or the tall panel opens or closes: no :has() rule that styles the page again at every change)
      const scrimState = () => {
        element.classList.toggle('has-menu-sheet', !!element.querySelector(':scope > .editor-menu:not([hidden], .is-leaving)'));
        element.classList.toggle('has-insert-sheet', !!element.querySelector(':scope > .editor-insert-menu:not(.is-leaving)'));
        element.classList.toggle('has-tall-panel', !!element.querySelector('.editor-panel.is-open.is-tall'));
      };
      new MutationObserver(records => { if (records.some(record => record.type === 'childList' ? record.target === element : record.target.matches('.editor-menu, .editor-insert-menu, .editor-panel'))) scrimState(); })
        .observe(element, { childList: true, attributes: true, attributeFilter: ['hidden', 'class'], subtree: true });
      element.querySelectorAll('.editor-dock').forEach(dock => this.watchSwipe(dock));
      this.setUpSlideList(element.querySelector('.editor-slide-list'), 'y', item => this.openSlideMenu(item));   // (a slide held and let go without moving: its menu, as in the strip)
      this.setUpSheets(element);
      if (window.visualViewport) {
        const later = () => { cancelAnimationFrame(this.viewFrame); this.viewFrame = requestAnimationFrame(() => this.onViewport()); };
        window.visualViewport.addEventListener('resize', later);
        window.visualViewport.addEventListener('scroll', later);
      }
    },
    /** The screen and the pointer decide the layout (called by applyLayout, js 20c); returns the sides that must be drawers. */
    update() {
      const element = editor.element, width = window.innerWidth, height = window.innerHeight;
      this.on = isTouchScreen();
      this.compact = width < 1000 || height < 560 || (this.on && width < 1300);
      this.sheet = this.compact && height > width;
      element.classList.toggle('is-touch', this.on);
      element.classList.toggle('is-compact', this.compact);
      element.classList.toggle('is-sheet', this.sheet);
      element.classList.toggle('is-phone', width < 600 || height < 500);
      element.classList.toggle('is-narrow', width < 600);
      element.classList.toggle('hides-menubar', this.compact && width < 1000);
      runSafely('slide strip', () => editorFilmstrip.applyLayout(element, this.on && this.compact && width >= 600 && (height > width || height >= 700)));   // (a tablet upright, or lying down with room under the slide)
      CONFIG.editor.handlePx = this.on ? this.handlePx * 2 : this.handlePx;   // (the handles' size on screen, css/13)
      interfaceTexts.adapt = this.on ? key => this.touchWording(key) : null;   // "Tap", "↶ Undo": no keyboard shortcuts or clicks in the texts
      if (this.titlesTouch !== this.on) this.wordTitles(element);   // (the tooltips built with the editor were worded before the pointer was known)
      this.drawers = { left: this.compact, right: this.compact && (this.sheet || width < 1100) };
      if (!this.on) { this.endPress(); this.setPanning(false); }
      this.labelSave();
      return this.drawers;
    },
    /** The tooltips written in the editor's page (data-ui-title) worded for this device: no "(Ctrl+Z)" on a touch screen. */
    wordTitles(element) {
      this.titlesTouch = this.on;
      element.querySelectorAll('[data-ui-title]').forEach(item => item.setAttribute('title', ui(item.dataset.uiTitle)));
    },
    /** True on a phone or tablet (no File System Access there: Save downloads the file). */
    isMobile() {
      return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) || this.on;
    },

    /* ---- Drawers ---- */
    /** True when this side shows as a drawer now (folded to the edge, opened over the slide). */
    /** The properties drawer is folded and closed: a selection does not draw the panel now (it is drawn when the drawer opens). */
    panelHidden() { return this.on && this.isFolded('right') && !editorCommands.dockOf('right').classList.contains('is-open'); },
    /** True when the dock of `side` is folded to its tab (a drawer). */
    isFolded(side) { return editor.element.classList.contains(side + '-unpinned'); },
    /** ▤ Slides / ⚙ Properties: a drawer opens or closes; a side docked beside the slide hides or comes back (📌). */
    toggleDock(side) {
      if (!this.drawers[side]) { editorCommands.pin(side); return; }   // room to dock it: shown beside the slide or hidden
      const dock = editorCommands.dockOf(side);
      if (dock.classList.contains('is-open')) { this.closeDock(side); return; }
      this.closeDock(side === 'left' ? 'right' : 'left');   // one drawer at a time
      editorCommands.openDock(side);
      const first = dock.querySelector('button:not(:disabled), input, select, [tabindex="0"]');
      if (first) first.focus({ preventScroll: true });   // (the keyboard is in the drawer: Esc closes it)
    },
    /** Esc: the Menu sheet or an open drawer closes first. True when one did. */
    closeOnEscape() {
      if (this.closeMore()) return true;
      const side = ['left', 'right'].find(each => this.isFolded(each) && editorCommands.dockOf(each).classList.contains('is-open'));
      if (side) this.closeDock(side);
      return !!side;
    },
    /** Closes a drawer (its field gives up the keyboard first, its change is kept). */
    closeDock(side) {
      const dock = editorCommands.dockOf(side);
      if (!dock || !this.isFolded(side)) return;
      const hadFocus = dock.contains(document.activeElement);
      if (hadFocus) document.activeElement.blur();
      editorCommands.closeDock(side);
      const opener = hadFocus && editor.element.querySelector('[data-action="touch-' + (side === 'left' ? 'slides' : 'panel') + '"]');
      if (opener && opener.getClientRects().length) opener.focus({ preventScroll: true });   // (the keyboard goes back to the button that opened it)
    },
    /** × in a drawer's head: that side hides. */
    hideDock(side) {
      if (this.isFolded(side)) this.closeDock(side);
      else editorCommands.pin(side);
    },
    /** Closes both drawers. */
    closeDrawers() { ['left', 'right'].forEach(side => this.closeDock(side)); },
    /** A menu (a sheet from the bottom, css/13) opened with the slide drawer open: where the screen has room it lies beside the
        drawer and the drawer stays; where it would lie over the drawer (a phone) the drawer closes, as for the Insert menu. */
    makeWayFor(box) {
      if (!this.compact || !box || !this.isFolded('left')) return;
      const dock = editorCommands.dockOf('left');
      if (!dock || !dock.classList.contains('is-open')) return;
      const drawerWidth = dock.offsetWidth;
      if (window.innerWidth - drawerWidth >= 560) box.style.setProperty('--menu-left', drawerWidth + 'px');
      else this.closeDock('left');
    },
    /** True when a tap on the slide keeps this drawer open: the sheet under an upright slide, or the properties beside the
        slide of a phone lying down (you pick, it shows). */
    keepsOpen(side) { return this.compact && side === 'right' && (this.sheet || this.on); },
    /** After a drawer opened or closed: the shade beside it, the slide above the sheet, the buttons' state. */
    docksChanged() {
      const element = editor.element;
      if (!element) return;
      if (editor.panelStale && !this.panelHidden()) editor.renderPanel();   // (docked or opened after a selection made while it was hidden)
      const open = side => this.isFolded(side) && editorCommands.dockOf(side).classList.contains('is-open');
      element.querySelectorAll('.editor-edge-tab').forEach(tab => tab.setAttribute('aria-expanded', String(open(tab.dataset.dock))));   // (the folded list's tab says whether its list is out)
      const sheetOpen = this.sheet && open('right');   // (only the properties sheet makes the slide room: + Insert and the menus lie over it, the slide never changes its zoom under a menu)
      const properties = editorCommands.dockOf('right'), normal = this.compact ? Math.round(clamp(element.clientHeight * 0.55, 240, 640)) : 0;   // (a desktop window has no sheet and no drawers: nothing is measured)
      if (!open('right')) properties.classList.remove('is-tall');
      if (this.compact) {
        const height = properties.classList.contains('is-tall') ? element.clientHeight : normal;   // (tall: pulled up by its handle; the slide keeps the room of a short sheet)
        element.style.setProperty('--sheet-height', height + 'px');
      }
      if (this.compact || this.on) element.style.setProperty('--editor-bar-height', element.querySelector('.editor-bar').offsetHeight + 'px');   // (the drawers open under the top bar: its buttons stay in reach; the touch zoom chip sits under it)
      const statusBar = element.querySelector('.editor-statusbar');
      element.style.setProperty('--editor-status-height', (statusBar && statusBar.offsetHeight ? statusBar.offsetHeight : 0) + 'px');   // (a side drawer ends above the status bar: its time, Strip and zoom stay in reach)
      let cover = 0;
      if (sheetOpen) {
        const canvas = element.querySelector('.editor-canvas').getBoundingClientRect(), box = element.getBoundingClientRect();
        cover = Math.max(0, Math.round(canvas.bottom - (box.bottom - Math.min(normal, box.height - 48))));
      }
      const changed = element.classList.contains('sheet-open') !== sheetOpen || element.style.getPropertyValue('--sheet-cover') !== cover + 'px';
      // a phone lying down: the properties drawer lies beside the slide, which moves left of it (no shade over it)
      const beside = this.on && this.compact && !this.sheet && open('right');
      const besideCover = beside ? Math.round(editorCommands.dockOf('right').offsetWidth) + 'px' : '0px';
      const besideChanged = element.classList.contains('drawer-right-open') !== beside || element.style.getPropertyValue('--drawer-cover') !== besideCover;
      element.style.setProperty('--drawer-cover', besideCover);
      element.classList.toggle('drawer-right-open', beside);
      element.style.setProperty('--sheet-cover', cover + 'px');
      element.classList.toggle('sheet-open', sheetOpen);
      element.classList.toggle('drawer-left-open', this.compact && open('left'));   // (the slide list open: the row of slides under the slide would show them twice)
      element.classList.toggle('has-drawer', this.compact && (open('left') || (!this.sheet && !beside && open('right'))));
      ['left', 'right'].forEach(side => { const dock = editorCommands.dockOf(side); if (dock) dock.inert = this.isFolded(side) && !open(side); });   // (a closed drawer off the screen: no Tab stops, nothing for a screen reader)
      const slides = element.querySelector('.editor-compact-slides'), panel = element.querySelector('.editor-compact-panel');
      if (slides) slides.setAttribute('aria-pressed', String(open('left') || !this.isFolded('left')));
      if (panel) panel.setAttribute('aria-pressed', String(open('right') || !this.isFolded('right')));
      if ((changed || besideChanged) && editorCanvas.stageElement) requestAnimationFrame(() => editorCanvas.fit());   // the slide gets the room above the sheet (or beside the drawer)
      if (this.compact) this.updateCues();   // (the rows of a drawer that scroll sideways: their fades)
      this.keepSelectionClear(open('right') && !beside && !sheetOpen);
      this.placeToasts();
      this.sheetsChanged();
    },
    /** The Properties drawer lies over the right of the slide: the selected element moves left (the stage shifts) until it is clear of the drawer; back when the drawer closes. */
    keepSelectionClear(overlay) {
      this.overlayOn = !!overlay;   // (kept for refreshClear: a new selection or slide measures again)
      const stage = editor.element.querySelector('.editor-stage-box'), selected = editorCanvas.selected;
      if (!stage) return;
      stage.style.removeProperty('translate');
      if (overlay && editorCommands.tipToast && editorCommands.tipToast.isConnected) { fadeOut(editorCommands.tipToast); editorCommands.tipToast = null; }   // (a tip given before the drawer opened would lie over it)
      if (!overlay || !selected || !editor.element.contains(selected) || !selected.getClientRects().length) return;
      const dock = editorCommands.dockOf('right'), drawerLeft = editor.element.getBoundingClientRect().right - dock.offsetWidth - 12;
      const box = selected.getBoundingClientRect(), canvasLeft = editor.element.querySelector('.editor-canvas').getBoundingClientRect().left;
      const shift = Math.min(box.right - drawerLeft, box.left - canvasLeft - 8);
      if (shift > 0) stage.style.setProperty('translate', -Math.round(shift) + 'px 0');
    },
    /** The selection or the slide changed while the Properties drawer lies over the slide: measure again (one frame later, once per change). */
    refreshClear() {
      if (!this.overlayOn || this.clearFrame) return;
      this.clearFrame = requestAnimationFrame(() => { this.clearFrame = 0; this.keepSelectionClear(true); });
    },
    /** The toasts stand above what lies along the bottom (the selection's bar, the slide strip, the status bar, an open sheet), never over it (--toast-room on #deck, css/13). */
    placeToasts() {
      const element = editor.element, deckElement = document.getElementById('deck');
      if (!element || !deckElement) return;
      let room = 0;
      if (this.compact) {
        const bottom = element.getBoundingClientRect().bottom;
        const lift = node => { if (node && !node.hidden && node.getClientRects().length) room = Math.max(room, Math.round(bottom - node.getBoundingClientRect().top)); };
        lift(element.querySelector('.editor-bottom'));
        lift(element.querySelector('.editor-statusbar'));
        const menu = element.querySelector(':scope > .editor-menu:not([hidden], .is-leaving)'), properties = editorCommands.dockOf('right');
        if (menu) room = Math.max(room, menu.offsetHeight);   // (a sheet slides up: its height, not where it is right now)
        if (this.sheet && properties && properties.classList.contains('is-open')) room = Math.max(room, properties.offsetHeight);
      }
      if (room) deckElement.style.setProperty('--toast-room', room + 8 + 'px'); else deckElement.style.removeProperty('--toast-room');
    },
    /** A swipe towards its edge closes a side drawer (the sheet under a slide has its handle: dragSheet). Touch events: they keep coming when the
        browser takes the finger over to scroll (pointer events stop with pointercancel); a cancel judges the last spot. */
    watchSwipe(dock) {
      let start = null;
      const judge = () => {
        if (!start) return;
        const dx = start.lastX - start.x, dy = start.lastY - start.y, side = dock.dataset.dock;
        const closes = Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5 && (side === 'left' ? dx < 0 : dx > 0);
        start = null;
        if (closes) this.closeDock(side);
      };
      dock.addEventListener('touchstart', event => {
        const touch = event.touches.length === 1 && event.touches[0];
        start = touch && this.isFolded(dock.dataset.dock) && !(this.sheet && dock.dataset.dock === 'right') && !this.swipeStaysIn(event.target, dock) ? { x: touch.clientX, y: touch.clientY, lastX: touch.clientX, lastY: touch.clientY } : null;
      }, { passive: true });
      dock.addEventListener('touchmove', event => {
        if (!start) return;
        if (event.touches.length > 1 || dock.querySelector('.is-lifted')) { start = null; return; }   // (two fingers, or a slide lifted to move)
        start.lastX = event.touches[0].clientX; start.lastY = event.touches[0].clientY;
      }, { passive: true });
      dock.addEventListener('touchend', event => {
        if (!start || event.touches.length) return;
        const touch = event.changedTouches[0];
        if (touch) { start.lastX = touch.clientX; start.lastY = touch.clientY; }
        judge();
      });
      dock.addEventListener('touchcancel', judge);
    },
    /** True when a finger on `target` works the control under it (a field, a slider, a row that scrolls sideways): no swipe. */
    swipeStaysIn(target, dock) {
      if (target.closest('input, textarea, select, [contenteditable="true"]')) return true;
      for (let node = target; node && node !== dock; node = node.parentElement) {
        if (node.scrollWidth > node.clientWidth + 2 && /(auto|scroll)/.test(getComputedStyle(node).overflowX)) return true;
      }
      return false;
    },

    /* ---- Sheets: a handle that drags, the back button, a backdrop (css/13 "Sheets") ---- */
    /** Once: a handle on every menu that is a sheet, and the back button and Esc close what is open. */
    setUpSheets(element) {
      new MutationObserver(records => {
        records.forEach(record => record.addedNodes.forEach(node => { if (this.compact && node.matches && node.matches('.editor-menu')) this.addGrip(node); }));
        this.docksChanged();   // (it calls sheetsChanged)
      }).observe(element, { childList: true });
      new MutationObserver(() => this.sheetsChanged()).observe(element.querySelector('.editor-dialog'), { attributes: true, attributeFilter: ['hidden'] });
      this.dragSheet(editorCommands.dockOf('right').querySelector('.editor-dock-head'), editorCommands.dockOf('right'), () => this.closeDock('right'));
      window.addEventListener('popstate', () => {
        if (this.ownBack) { this.ownBack = false; return; }   // (the step this page took back itself when a sheet closed: a window opened meanwhile stays)
        if (this.backEntry) { this.backEntry = false; this.closeSheets(); }
      });
    },
    /** Gives a sheet its grip on top: drag it up to make it taller, down to close it. */
    addGrip(menu) {
      const grip = document.createElement('div');
      grip.className = 'sheet-handle';
      grip.setAttribute('aria-hidden', 'true');
      menu.prepend(grip);
      this.dragSheet(grip, menu, () => this.closeSheets());
    },
    /** A finger on a sheet's handle pulls the sheet along (pullSheet, js 9): down closes it (a tall one gets short first), up makes it tall;
        a short pull springs back. */
    dragSheet(handle, sheet, close) {
      pullSheet(handle, sheet, (dy, far) => {
        if (far && dy < 0) this.setTall(sheet, true);
        else if (far && sheet.classList.contains('is-tall')) this.setTall(sheet, false);
        else if (far) close();
      }, () => this.compact);   // (a docked panel beside the slide is no sheet)
    },
    /** Makes a sheet tall or back to its normal height. */
    setTall(sheet, tall) {
      sheet.classList.toggle('is-tall', tall);
      this.docksChanged();
    },
    /** True when a menu sheet, a drawer or a window is open (what the back button closes). */
    sheetOpen() {
      const element = editor.element;
      return !!(element && editor.isOpen() && (element.querySelector(':scope > .editor-menu:not([hidden], .is-leaving)') || !element.querySelector('.editor-dialog').hidden ||
        ['left', 'right'].some(side => this.isFolded(side) && editorCommands.dockOf(side).classList.contains('is-open'))));
    },
    /** Closes the sheet or window on top (Esc, the backdrop, the back button). True when one closed. */
    closeSheets() {
      if (editorLayers.closeHistory() || editorCommands.closeMenu() || editorTools.closeMenu() || this.closeOnEscape()) return true;
      if (editor.element.querySelector('.editor-dialog').hidden) return false;
      editor.closeDialog();
      return true;
    },
    /** The editor closed: the touch wording of the texts, the toast room and the sheet's history step end with it. */
    onClose() {
      interfaceTexts.adapt = null;
      const deckElement = document.getElementById('deck');
      if (deckElement) deckElement.style.removeProperty('--toast-room');
      if (this.backEntry) { this.backEntry = false; if (history.state && history.state.sheet) { this.ownBack = true; history.back(); } }
    },
    /** A sheet opened or closed: while one is open the page has one history step of its own, so the back button closes the sheet. */
    sheetsChanged() {
      const open = this.compact && this.sheetOpen();
      if (open && !this.backEntry) { history.pushState({ sheet: true }, ''); this.backEntry = true; }
      else if (!open && this.backEntry) { this.backEntry = false; if (history.state && history.state.sheet) { this.ownBack = true; history.back(); } }
    },

    /* ---- ⋯: the menus and what does not fit in the compact top bar ---- */
    openMore() {
      const MORE_ICONS = { redo: 'redo', find: 'search', close: 'close', download: 'download' };
      if (this.closeMore()) return;
      editorCommands.closeMenu();
      editorHelp.closeNew();   // (the What's new card makes room for the sheet)
      const element = editor.element;
      const rows = [];
      if (element.classList.contains('is-narrow') && !element.classList.contains('hides-menubar')) rows.push(['redo', ui('editor.redo'), !editor.future.length]);
      if (element.classList.contains('hides-menubar')) MENUS.filter(menu => !menu[3] || menu[3]()).forEach(([id, label]) => rows.push(['menu:' + id, ui(label), false, '›']));   // (a menu the bar leaves out, as AI without an on-device API, is not listed either)
      rows.push(['find', ui('cmd.find'), false], ['close', ui('editor.touchClose'), false]);
      if (this.downloads()) rows.unshift(['download', ui('editor.touchDownloadRow'), false]);   // a phone or tablet: Save downloads the file
      const box = document.createElement('div');
      box.className = 'editor-menu editor-more-menu';
      box.innerHTML = this.fileInfoHtml() + '<div class="editor-more-items" role="menu">' + rows.map(([id, label, disabled, sign]) => (id === 'find' ? '<hr>' : '') + '<button role="menuitem" data-more="' + id + '"' + (disabled ? ' disabled' : '') + '>' +
        uiIcon(id.startsWith('menu:') ? PALETTE_GROUPS[id.slice(5)][0] : MORE_ICONS[id]) + '<span>' + escapeHtml(label) + '</span>' + (sign ? '<small>' + sign + '</small>' : '') + '</button>').join('') + '</div>';   // (the language row sits beside the menu, not inside it: a menu holds only items)
      this.addLanguageRow(box);
      element.appendChild(box);
      const anchor = element.querySelector('.editor-more-button').getBoundingClientRect();
      box.style.left = Math.max(8, anchor.right - box.offsetWidth) + 'px';
      box.style.top = anchor.bottom + 2 + 'px';
      fitMenuOnScreen(box, true);
      this.makeWayFor(box);   // (the slide drawer closes when this sheet lies over it, as for the Insert menu)
      box.addEventListener('click', event => {
        const item = event.target.closest('[data-more]');
        if (!item) return;
        const id = item.dataset.more;
        this.closeMore();
        if (id.startsWith('menu:')) editorCommands.openMenu(id.slice(5));
        else if (id === 'redo') editor.runAction('redo', element.querySelector('.editor-bar [data-action="redo"]'));
        else if (id === 'find') editorCommands.openPalette();
        else if (id === 'download') editor.runAction('save', element.querySelector('.editor-bar [data-action="save"]'));
        else if (id === 'close') editor.runAction('close', element.querySelector('.editor-bar [data-action="close"]'));
      });
      this.moreOutside = event => { if (!box.contains(event.target) && !event.target.closest('.editor-more-button')) this.closeMore(); };
      document.addEventListener('pointerdown', this.moreOutside, true);
      this.more = box;
    },
    /** The compact top bar has no room for the language: its switcher is a row of the Menu sheet (the same list, the same change). */
    addLanguageRow(box) {
      if (!this.compact) return;
      const row = document.createElement('label'), copy = document.createElement('select');
      row.className = 'editor-more-lang';
      row.innerHTML = '<span>' + escapeHtml(ui('editor.langSwitchLabel')) + '</span>';
      copy.className = 'editor-lang-select';
      copy.replaceChildren(...editorLanguages.choices().map(([value, name]) => new Option(name, value)));
      copy.value = editorLanguages.code();
      copy.addEventListener('change', () => { this.closeMore(); editorLanguages.choose(copy.value); });
      row.append(copy);
      box.querySelector('.editor-more-file').after(row);
    },
    /** True when the ⋯ menu was open. */
    closeMore() {
      if (!this.more) return false;
      this.more.remove();
      this.more = null;
      document.removeEventListener('pointerdown', this.moreOutside, true);
      return true;
    },
    /** The compact bar's buttons, ✎ Edit text and × on a drawer. True when handled. */
    runAction(action, button) {
      if (action === 'touch-slides') this.toggleDock('left');
      else if (action === 'touch-panel') this.toggleDock('right');
      else if (action === 'touch-more') this.openMore();
      else if (action === 'touch-close-dock') this.hideDock(button && button.closest('.editor-dock') ? button.closest('.editor-dock').dataset.dock : 'left');
      else if (action === 'touch-edit-text') this.editSelectedText();
      else if (action === 'touch-numbers') editorCanvas.openNumbers(editorCanvas.selected);
      else if (action === 'touch-done') this.doneTyping();
      else if (action === 'touch-pan') this.setPanning(!this.panning);
      else if (action === 'toggle-filmstrip') editorFilmstrip.toggle();
      else if (action === 'touch-move-to') this.openMoveTo(button);
      else if (action === 'touch-slide-more') this.slideMore(button);
      else if (action === 'touch-move-go') this.moveTo(Number(button && button.dataset.to));
      else return false;
      return true;
    },

    /* ---- The canvas: tap, double-tap, hold, two fingers ---- */
    onTouchStart(event) {
      if (!this.on) return;
      if (event.touches.length >= 2) {   // two fingers: zoom and pan; what the first finger started ends
        this.endPress();
        this.cancelPointer();
        const [a, b] = event.touches;
        this.pinch = { distance: Math.max(20, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)), zoom: editorCanvas.zoom, x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 };
        this.lastTap = null;
        event.preventDefault();
        return;
      }
      if (this.pinch) return;
      if (this.panning) { this.endPress(); return; }   // pan mode: one finger scrolls the slide (the browser does it)
      if (this.inTypedText(event.target)) { this.endPress(); return; }   // in the text being typed: the browser's own gestures (cursor, select, paste)
      const touch = event.touches[0];
      this.endPress();
      const press = this.press = { x: touch.clientX, y: touch.clientY, time: event.timeStamp, target: event.target, moved: false, long: false };
      press.timer = setTimeout(() => this.onHold(press), this.holdMs);
      this.ring.style.left = touch.clientX + 'px';
      this.ring.style.top = touch.clientY + 'px';
      this.ring.className = 'editor-hold-ring is-holding';
    },
