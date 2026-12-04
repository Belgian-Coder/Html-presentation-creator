//@ Section 20f: editorTouch, tablets and phones.
//@ uses: editor, editorCanvas, editorCommands, scenes, runSafely, stage, interfaceTexts, escapeHtml (from 17-editor-core, 18-editor-canvas, 20c-commands-menus, 02-state, 03-helpers, 04-texts)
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
  /* ---- Tablet (round 16C): the room under the slide holds the row of slides and, above it, the selection's bar ----
     can-bottom: the screen is a tablet (a finger, compact, 600 px or more wide, held upright or lying down with 700 px of height); has-bottom:
     and the person has not switched it off (the Strip button in the status bar; remembered in this browser). The row shows a
     small picture of every slide, the open one marked; a tap opens it. The selection bar (the same one that floats over the slide
     elsewhere) lies in the strip above it with the most used controls. The drawers stay for everything else. */
  const editorFilmstrip = {
    key: 'presentation-editor.strip',
    kept: new Map(),   // the slide's name -> { markup, index, item, cell } (a cell stays with its slide: round 26B)
    pending: new Map(),   // a picture's button -> its model slide, until the picture is built
    watch: null,
    wanted() { try { return localStorage.getItem(this.key) !== 'off'; } catch (error) { return true; } },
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
        // a slide keeps its cell (found by its name): a moved slide only gets its new number, an edited one only a new picture (round 26B)
        const markup = scene.outerHTML, name = scene.getAttribute('data-name') || '', title = scene.getAttribute('data-title') || name;
        let line = this.kept.get(name);
        live.add(name);
        if (!line) {
          // a list item holds a native button (no role changed): the number and a short title under the picture
          const cell = document.createElement('li');
          cell.className = 'film-cell';
          const item = document.createElement('button');
          item.type = 'button';
          item.className = 'film-item';
          item.innerHTML = '<span class="editor-thumb still-slide"><span class="editor-thumb-stage"></span></span><span class="film-caption"><span class="film-number" aria-hidden="true"></span><span class="film-title" aria-hidden="true"></span></span>';
          cell.appendChild(item);
          line = { markup, index: -1, item, cell, title: null };
          this.kept.set(name, line);
        }
        if (line.index !== index || line.title !== title) {
          line.index = index;
          line.title = title;
          line.item.dataset.index = index;
          line.item.setAttribute('aria-label', ui('editor.filmSlideLabel', { number: index + 1, title }));
          line.item.querySelector('.film-number').textContent = index + 1;
          line.item.querySelector('.film-title').textContent = title;
        }
        if (line.markup !== markup) {   // the slide changed: its picture is built again (the cell and the button stay)
          line.markup = markup;
          line.item.querySelector('.editor-thumb-stage').replaceChildren();
        }
        cells.push(line.cell);
        line.item.classList.toggle('is-selected', scene === editor.selected);
        line.item.classList.toggle('is-skipped', scene.hasAttribute('data-skip'));
        if (scene === editor.selected) line.item.setAttribute('aria-current', 'true'); else line.item.removeAttribute('aria-current');
        this.pending.set(line.item, scene);
        items.push(line.item);
      });
      this.kept.forEach((line, name) => { if (!live.has(name)) { this.kept.delete(name); this.pending.delete(line.item); } });   // (a slide that is gone: its entry goes at once)
      cells.push(this.addCell || (this.addCell = this.makeAddCell()));
      cells.forEach((cell, position) => { if (strip.children[position] !== cell) strip.insertBefore(cell, strip.children[position] || null); });
      while (strip.children.length > cells.length) strip.lastElementChild.remove();
      items.forEach(item => { if (item.querySelector('.editor-thumb-stage > *')) this.pending.delete(item); else if (this.watch) this.watch.observe(item); else this.mount(item); });
      scaleThumbnails(strip);
      if (!this.clicks) {   // (once: a tap opens that slide; the arrows, Home and End move between the slides)
        this.clicks = true;
        strip.addEventListener('click', event => {
          const item = event.target.closest('.film-item');
          const scene = item && editor.modelScenes()[Number(item.dataset.index)];
          if (scene && scene !== editor.selected) editor.select(scene);
        });
        strip.addEventListener('keydown', event => this.onKey(event, strip));
        editorTouch.setUpSlideList(strip, 'x', item => editorTouch.openSlideMenu(item));
        strip.addEventListener('focusin', event => { const item = event.target.closest && event.target.closest('.film-item'); if (item) this.rove(strip, item); });
      }
      this.rove(strip, strip.contains(document.activeElement) ? document.activeElement.closest('.film-item') : null);
      const open = strip.querySelector('.is-selected');
      if (open) strip.scrollLeft = Math.max(0, open.offsetLeft - (strip.clientWidth - open.offsetWidth) / 2);   // (the open slide in the middle)
    },
    /** The last cell of the row: a button that adds a slide (the same look as the others). */
    makeAddCell() {
      const cell = document.createElement('li');
      cell.className = 'film-cell';
      cell.innerHTML = '<button type="button" class="film-add" data-action="add-slide" data-ui-aria-label="cmd.addSlide" data-ui-title="cmd.addSlide">' + uiIcon('plus') + '<span data-ui="editor.addSlideNew"></span></button>';
      applyInterfaceTexts(cell);
      return cell;
    },
    /** One Tab stop for the whole row (roving tabindex): the slide with the focus, else the open slide, else the first. */
    rove(strip, preferred) {
      const items = Array.from(strip.querySelectorAll('.film-item'));
      const current = items.includes(preferred) ? preferred : strip.querySelector('.film-item.is-selected') || items[0];
      items.forEach(item => { item.tabIndex = item === current ? 0 : -1; });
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
      if (next && next !== items[index]) { next.focus(); next.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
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
  const SCROLL_CUE_ROWS = '.editor-template-tabs, .editor-textbar, .editor-quickbar';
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
      element.querySelectorAll('.editor-dock').forEach(dock => this.watchSwipe(dock));
      this.setUpSlideList(element.querySelector('.editor-slide-list'));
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
      this.on = !!(this.coarse && this.coarse.matches);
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
      const open = side => this.isFolded(side) && editorCommands.dockOf(side).classList.contains('is-open');
      const insertMenu = this.compact && element.querySelector(':scope > .editor-insert-menu:not(.is-leaving)');   // (+ Insert: the slide stays in view above its gallery)
      const sheetOpen = (this.sheet && open('right')) || !!insertMenu;
      const properties = editorCommands.dockOf('right'), normal = Math.round(clamp(element.clientHeight * 0.55, 240, 640));
      if (!open('right')) properties.classList.remove('is-tall');
      const height = properties.classList.contains('is-tall') ? element.clientHeight : normal;   // (tall: pulled up by its handle; the slide keeps the room of a short sheet)
      element.style.setProperty('--sheet-height', height + 'px');
      element.style.setProperty('--editor-bar-height', element.querySelector('.editor-bar').offsetHeight + 'px');   // (the drawers open under the top bar: its buttons stay in reach)
      let cover = 0;
      if (sheetOpen) {
        const canvas = element.querySelector('.editor-canvas').getBoundingClientRect(), box = element.getBoundingClientRect();
        cover = Math.max(0, Math.round(canvas.bottom - (box.bottom - (insertMenu ? insertMenu.offsetHeight : Math.min(normal, box.height - 48)))));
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
      element.classList.toggle('has-drawer', this.compact && (open('left') || (!this.sheet && !beside && open('right'))));
      const slides = element.querySelector('.editor-compact-slides'), panel = element.querySelector('.editor-compact-panel');
      if (slides) slides.setAttribute('aria-pressed', String(open('left') || !this.isFolded('left')));
      if (panel) panel.setAttribute('aria-pressed', String(open('right') || !this.isFolded('right')));
      if ((changed || besideChanged) && editorCanvas.stageElement) requestAnimationFrame(() => editorCanvas.fit());   // the slide gets the room above the sheet (or beside the drawer)
      if (this.compact) this.updateCues();   // (the rows of a drawer that scroll sideways: their fades)
      this.sheetsChanged();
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
      const element = editor.element;
      const rows = [];
      if (element.classList.contains('is-narrow')) rows.push(['redo', ui('editor.redo'), !editor.future.length]);
      if (element.classList.contains('hides-menubar')) MENUS.forEach(([id, label]) => rows.push(['menu:' + id, ui(label), false, '›']));
      rows.push(['find', ui('cmd.find'), false], ['close', ui('editor.touchClose'), false]);
      if (this.downloads()) rows.unshift(['download', ui('editor.touchDownloadRow'), false]);   // a phone or tablet: Save downloads the file
      const box = document.createElement('div');
      box.className = 'editor-menu editor-more-menu';
      box.setAttribute('role', 'menu');
      box.innerHTML = this.fileInfoHtml() + rows.map(([id, label, disabled, sign]) => (id === 'find' ? '<hr>' : '') + '<button role="menuitem" data-more="' + id + '"' + (disabled ? ' disabled' : '') + '>' +
        uiIcon(id.startsWith('menu:') ? PALETTE_GROUPS[id.slice(5)][0] : MORE_ICONS[id]) + '<span>' + escapeHtml(label) + '</span>' + (sign ? '<small>' + sign + '</small>' : '') + '</button>').join('');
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
    onTouchMove(event) {
      if (!this.on) return;
      if (this.pinch && event.touches.length >= 2) {
        event.preventDefault();
        const [a, b] = event.touches;
        this.pinch.next = { distance: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 };
        if (!this.pinch.frame) this.pinch.frame = requestAnimationFrame(() => this.applyPinch());
        return;
      }
      const touch = event.touches[0];
      if (touch) this.onFingerMove(touch.clientX, touch.clientY);
    },
    /** The finger moved more than a little: no hold, no tap (a drag, a box drawn). */
    onFingerMove(x, y) {
      const press = this.press;
      if (press && !press.moved && Math.hypot(x - press.x, y - press.y) > 8) { press.moved = true; clearTimeout(press.timer); this.ring.className = 'editor-hold-ring'; }
    },
    /** Two fingers apart or together: the zoom (the slide point between them stays under them); moved: the slide pans. */
    applyPinch() {
      const pinch = this.pinch;
      if (!pinch || !pinch.next) return;
      pinch.frame = 0;
      const { distance, x, y } = pinch.next;
      editorTools.setZoom(pinch.zoom * distance / pinch.distance, { x, y });
      const area = editor.element.querySelector('.editor-canvas-scroll');
      area.scrollLeft -= x - pinch.x;
      area.scrollTop -= y - pinch.y;
      pinch.x = x; pinch.y = y;
      this.chip.textContent = Math.round(editorCanvas.scale * 100) + '%';
      this.chip.classList.add('is-shown');
      clearTimeout(this.chipTimer);
      this.chipTimer = setTimeout(() => this.chip.classList.remove('is-shown'), 700);
    },
    onTouchEnd(event) {
      if (!this.on) return;
      if (this.pinch) {   // (until every finger is up: no tap)
        if (!event.touches.length) { cancelAnimationFrame(this.pinch.frame); this.pinch = null; }
        event.preventDefault();
        return;
      }
      const press = this.press;
      if (!press || event.touches.length) return;
      this.endPress();
      if (press.long) { event.preventDefault(); this.swallowClicksUntil = Date.now() + 400; return; }   // the menu is open (the lift picks nothing in it)
      if (event.type === 'touchcancel') return;
      if (press.moved || event.timeStamp - press.time > this.holdMs) return;   // a drag: it moved or drew a box
      const target = press.target, scene = editorCanvas.scene;
      if (!scene || !target.isConnected || !(scene.contains(target) || target.matches('.editor-canvas, .editor-canvas-scroll, .editor-stage-box'))) return;
      const active = document.activeElement;
      if (active && active.isContentEditable && active.contains(target)) return;   // typing in it: the tap places the cursor
      event.preventDefault();   // a tap selects (done on pointerdown): no cursor, no keyboard yet
      if (active && active.isContentEditable && scene.contains(active)) active.blur();   // typing elsewhere: that text is done
      const last = this.lastTap;
      const double = last && event.timeStamp - last.time < this.doubleTapMs && Math.hypot(press.x - last.x, press.y - last.y) < 30;
      this.lastTap = double ? null : { time: event.timeStamp, x: press.x, y: press.y };
      if (!double) return;
      const editable = target.closest('[contenteditable="true"]');
      if (editable && scene.contains(editable) && !editable.closest('.image-placeholder')) { this.startTyping(editable, press.x, press.y); return; }   // (a picture place: a double-tap chooses a picture)
      runSafely('touch: double-tap', () => editorCanvas.onDoubleClick({ button: 0, shiftKey: false, target, clientX: press.x, clientY: press.y, preventDefault() {} }));   // a picture: another one; empty: a text box; a number or chart: its value
    },
    /** A finger held still: the element's menu (as a right-click), or "add here" on an empty spot. */
    onHold(press) {
      if (press !== this.press || press.moved || this.pinch) return;
      const onHandles = press.target.closest && press.target.closest('.editor-selection') && editorCanvas.selected;   // (a handle or the grip: the selected element's menu)
      if (!onHandles && editor.element.matches('.is-moving, .is-dragging-handle')) return;   // a slow drag already under way: it goes on
      press.long = true;
      this.ring.className = 'editor-hold-ring is-done';
      this.longAt = Date.now();
      this.swallowClicksUntil = Date.now() + 10000;   // (until the finger lifts: onTouchEnd; at most 10 s)
      this.cancelPointer();   // (a handle's drag that has not moved ends where it began)
      if (navigator.vibrate) { try { navigator.vibrate(10); } catch (e) { /* no vibration */ } }
      const target = onHandles ? editorCanvas.selected : press.target;
      runSafely('touch: hold', () => editorTools.openMenu({ target, clientX: press.x, clientY: press.y, preventDefault() {} }));
    },
    recentLong() { return Date.now() - (this.longAt || 0) < 1500; },
    endPress() {
      if (this.press) clearTimeout(this.press.timer);
      if (this.ring && !this.ring.classList.contains('is-done')) this.ring.className = 'editor-hold-ring';
      this.press = null;
    },
    /** Ends what a finger started on the canvas (a waiting drag, a box being drawn, a drag) where it is. */
    cancelPointer() {
      if (editorCanvas.stopBodyDrag) editorCanvas.stopBodyDrag();
      try { document.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true, pointerType: 'touch', isPrimary: true })); } catch (e) { /* old browser */ }
    },

    /* ---- Typing with the on-screen keyboard ---- */
    /** ✎ Edit text: the cursor at the end of the selected text (or its first text), the keyboard comes up. */
    editSelectedText() {
      const selected = editorCanvas.selected;
      const editable = selected && (selected.isContentEditable ? selected : selected.querySelector('[contenteditable="true"]'));
      if (!editable) return;
      this.startTyping(editable);
    },
    /** The cursor in a text (at the point tapped, or at its end); on a phone the slide zooms in on it. */
    startTyping(editable, x, y) {
      this.closeDrawers();
      editable.focus({ preventScroll: true });
      const selection = window.getSelection();
      let range = null;
      if (x !== undefined) {
        if (document.caretRangeFromPoint) range = document.caretRangeFromPoint(x, y);
        else if (document.caretPositionFromPoint) { const spot = document.caretPositionFromPoint(x, y); if (spot) { range = document.createRange(); range.setStart(spot.offsetNode, spot.offset); } }
      }
      if (!range || !editable.contains(range.startContainer)) { range = document.createRange(); range.selectNodeContents(editable); range.collapse(false); }
      if (selection) { selection.removeAllRanges(); selection.addRange(range); }
      this.zoomForTyping(editable);
    },
    /** A text too small to read on a phone: the canvas zooms in on it (back to the whole slide when typing ends). */
    zoomForTyping(editable) {
      if (!this.compact || (editorCanvas.scale || 1) >= 0.55) { this.keepInView(); return; }
      const area = editor.element.querySelector('.editor-canvas-scroll');
      const box = editable.getBoundingClientRect(), base = editorCanvas.scale / (editorCanvas.zoom || 1);
      const width = Math.max(80, box.width / editorCanvas.scale), height = Math.max(30, box.height / editorCanvas.scale);   // in slide px
      const zoom = Math.min((area.clientWidth - 24) / (width * base), (area.clientHeight * 0.6) / (height * base), 0.9 / base);   // (never larger than the real size: 0.9)
      if (zoom <= editorCanvas.zoom * 1.05) { this.keepInView(); return; }
      editorTools.setZoom(zoom, { x: box.left + box.width / 2, y: box.top + box.height / 2 });
      this.autoZoomed = true;
      this.keepInView(true);
    },
    /** The text being typed (or the field) inside the visible part of the canvas (or the panel), above the keyboard. */
    keepInView(centre) {
      const active = document.activeElement;
      if (!active || !editor.element.contains(active)) return;
      if (active.closest('.editor-panel-body')) { this.showField(active); return; }
      if (!active.isContentEditable || !editorCanvas.scene || !editorCanvas.scene.contains(active)) return;
      const area = editor.element.querySelector('.editor-canvas-scroll');
      const view = area.getBoundingClientRect(), box = active.getBoundingClientRect();
      const caret = this.caretBox(active);   // (the cursor itself: a long text can be wider or taller than the screen)
      if (centre) {
        const across = box.width > area.clientWidth - 16 && caret ? caret : box;
        area.scrollLeft += across.left + across.width / 2 - (view.left + area.clientWidth / 2); area.scrollTop += box.top - (view.top + area.clientHeight / 4);
        return;
      }
      const target = caret || box;
      if (target.bottom > view.top + area.clientHeight - 8) area.scrollTop += target.bottom - (view.top + area.clientHeight - 8);
      if (target.top < view.top + 8) area.scrollTop -= view.top + 8 - target.top;
      if (target.left < view.left + 8 || target.right > view.left + area.clientWidth - 8) area.scrollLeft += target.left + target.width / 2 - (view.left + area.clientWidth / 2);
    },
    /** Where the cursor is on screen (the end of the selected words), or null. */
    caretBox(active) {
      const selection = window.getSelection();
      if (!selection || !selection.rangeCount || !active.contains(selection.focusNode)) return null;
      const range = selection.getRangeAt(0).cloneRange();
      range.collapse(false);
      const rects = range.getClientRects();
      const box = rects.length ? rects[rects.length - 1] : range.getBoundingClientRect();
      return box && (box.width || box.height) ? box : null;
    },
    /** True when `node` lies in the text of the slide being typed in now (a finger there: the browser's own gestures). */
    inTypedText(node) {
      const active = document.activeElement;
      return !!(this.on && node && active && active.isContentEditable && editorCanvas.scene && editorCanvas.scene.contains(active) && active.contains(node));
    },
    /** Typing started or ended on a tablet or phone: .is-typing (decorations hidden, ✓ Done shown, native gestures). */
    typingChanged() {
      const element = editor.element;
      if (!element) return;
      const active = document.activeElement;
      const typing = this.on && editor.isOpen() && !!(active && active.isContentEditable && editorCanvas.scene && editorCanvas.scene.contains(active));
      element.classList.toggle('is-typing', typing);
    },
    /** Typing ended (the text lost the keyboard): the whole slide again, when it was zoomed in for typing. */
    afterTyping() {
      this.typingChanged();
      if (!this.autoZoomed || !editor.isOpen()) return;
      const active = document.activeElement;
      if (active && active.isContentEditable && editorCanvas.scene && editorCanvas.scene.contains(active)) return;   // (another text of the slide)
      this.autoZoomed = false;
      editorTools.setZoom(1);
    },
    /** The on-screen keyboard came or went (`view`: the visual viewport; a test may pass its own). */
    onViewport(view = window.visualViewport) {
      const element = editor.element;
      if (!element || !editor.isOpen() || !view) return;
      const covered = window.innerHeight - view.height;
      const keyboard = this.on && covered > 120 && (view.scale || 1) < 1.05;   // (not a page zoomed with two fingers)
      element.classList.toggle('has-keyboard', keyboard);
      element.classList.toggle('is-field-focus', keyboard && view.height < 480 && this.inPanelField());   // a short screen: the drawer fills the room above the keyboard (css/13)
      element.classList.toggle('is-search-focus', keyboard && view.height < 480 && this.inLayoutSearch());   // a short screen: the + Slide search keeps only the search box, the category tabs step aside (css/13)
      element.style.setProperty('--vv-top', keyboard ? Math.round(view.pageTop !== undefined ? view.pageTop : view.offsetTop) + 'px' : '');
      element.style.setProperty('--vv-height', keyboard ? Math.round(view.height) + 'px' : '');
      requestAnimationFrame(() => {
        if (!editor.isOpen()) return;
        editorCanvas.fit();
        this.docksChanged();
        this.keepInView(this.autoZoomed);
      });
      setTimeout(() => editor.isOpen() && this.keepInView(), 400);   // (again once the sheet has its new size: .36 s)
    },

    /** True when the keyboard is in the search box of the + Slide window. */
    inLayoutSearch() {
      const active = document.activeElement;
      return !!(active && active.matches('.layout-find'));
    },
    /** True when the keyboard is in a field of the properties drawer (not docked beside the slide). */
    inPanelField() {
      const active = document.activeElement;
      return !!(active && active.matches('input, textarea, select') && active.closest('.editor-panel-body') && this.isFolded('right'));
    },
    /** The panel field being typed in, with its name above it, inside the visible part of the panel (above the keyboard). */
    showField(active) {
      const body = active.closest('.editor-panel-body');
      const row = active.closest('.editor-field, .editor-check, label') || active;
      const view = body.getBoundingClientRect(), box = row.getBoundingClientRect(), field = active.getBoundingClientRect();
      if (box.height > view.height - 8) { body.scrollTop += field.bottom - (view.bottom - 8); return; }   // (taller than the room: the field itself at the bottom)
      if (box.top < view.top + 4) body.scrollTop -= view.top + 4 - box.top;
      else if (box.bottom > view.bottom - 4) body.scrollTop += box.bottom - (view.bottom - 4);
    },
    /** The text of `key` worded for a finger: its touch version (key + "Touch") when there is one, no shortcuts in
        brackets, and the swaps of "editor.touchWords" ("Ctrl+Z → ↶ Undo | Double-click → Double-tap | …"). */
    touchWording(key) {
      const variant = key + 'Touch';
      let text = interfaceTexts.template(hasOwn(interfaceTexts.file(), variant) || interfaceTexts.isChanged(variant) ? variant : key);
      text = text.replace(SHORTCUT_HINT, '');
      const rules = interfaceTexts.template('editor.touchWords');
      if (this.wordRules !== rules) { this.wordRules = rules; this.wordSwaps = rules.split(' | ').map(rule => rule.split(' → ')).filter(pair => pair.length === 2 && pair[0]); }
      this.wordSwaps.forEach(([from, to]) => { if (text.includes(from)) text = text.split(from).join(to); });
      return text;
    },
    /** A number typed in a panel field: it goes in after a short pause, while the field keeps the keyboard. */
    onNumberTyped(input) {
      if (!this.on || !input.matches('input[type="number"]') || input.matches('[data-keyframe]')) return;
      clearTimeout(this.liveTimer);
      this.liveTimer = setTimeout(() => this.applyNumber(input), this.liveMs);
    },
    /** Puts the typed number in (the slide follows; the panel is drawn again only when the field is left). The first
        one records the undo step; later ones and the final change join it: one step for the whole number. */
    applyNumber(input) {
      if (!input.isConnected || document.activeElement !== input || input.value === '' || !input.validity.valid) return;
      const live = this.live && this.live.input === input ? this.live : null;
      if (live && live.value === input.value) return;
      editor.keepPanel = true;
      if (live) editor.oneStep = { recorded: true };
      try { editor.onPanelChange({ target: input, type: 'change' }); } finally { editor.keepPanel = false; if (live) editor.oneStep = null; }
      this.live = { input, value: input.value };
    },
    /** The change event of a field applied while typing (it was left, or Enter): the last digits join the same undo step. */
    onNumberChange(event) {
      const live = this.live;
      if (!live || live.input !== event.target) return;
      clearTimeout(this.liveTimer);
      event.stopPropagation();   // (the panel's own change handler does not apply it a second time)
      this.live = null;
      const body = editor.element.querySelector('.editor-panel-body');
      if (live.value !== event.target.value) {
        editor.oneStep = { recorded: true };
        try { editor.onPanelChange({ target: event.target, type: 'change' }); } finally { editor.oneStep = null; }
      } else if (!body.contains(document.activeElement) || document.activeElement === event.target) editor.renderPanel();   // (the fields that follow it; not under another field being typed in)
    },

    /* ---- ✓ Done, pan mode, Move to…, Download and the file name, scroll cues ---- */
    /** Once: ✓ Done above the keyboard, ✋ Pan in the status bar, Move to… under the slide list, the cues of rows that scroll. */
    setUpExtras(element, canvas) {
      const make = (action, label, title, className) => {
        const button = document.createElement('button');
        button.dataset.action = action;
        button.dataset.ui = label;
        button.dataset.uiTitle = title;
        if (className) button.className = className;
        return button;
      };
      this.ring = document.createElement('div');   // the ring under a held finger, and the zoom in % while two fingers pinch (css/13)
      this.ring.className = 'editor-hold-ring';
      this.ring.style.setProperty('--hold-ms', this.holdMs + 'ms');
      this.chip = document.createElement('div');
      this.chip.className = 'editor-zoom-chip';
      this.chip.setAttribute('aria-hidden', 'true');
      element.append(this.ring, this.chip);
      const done = make('touch-done', 'editor.touchDone', 'editor.touchDoneTooltip', 'editor-typing-done');
      ['pointerdown', 'mousedown'].forEach(type => done.addEventListener(type, event => event.preventDefault()));   // (the text keeps the keyboard until the click)
      element.appendChild(done);
      const pan = make('touch-pan', 'editor.touchPan', 'editor.touchPanTooltip', 'editor-pan-button');
      pan.setAttribute('aria-pressed', 'false');
      const zoom = element.querySelector('.editor-statusbar .editor-zoom');
      if (zoom) zoom.prepend(pan);
      [done, pan].forEach(button => { if (button.parentElement) applyInterfaceTexts(button.parentElement); });
      // pan mode: a finger on the slide only scrolls it (no selecting, no box drawn)
      canvas.addEventListener('pointerdown', event => { if (this.panning && event.pointerType === 'touch') event.stopImmediatePropagation(); }, true);
      // typing: the cursor stays in view while it moves (typing, arrow keys, the browser's selection handles)
      document.addEventListener('selectionchange', () => {
        if (!this.on || !element.classList.contains('is-typing')) return;
        cancelAnimationFrame(this.caretFrame);
        this.caretFrame = requestAnimationFrame(() => this.keepInView());
      });
      // a row that scrolls sideways (the layouts' categories, the text bar) fades at the side where more is hidden
      element.addEventListener('scroll', event => { if (event.target.matches && event.target.matches(SCROLL_CUE_ROWS)) this.updateCues(event.target); }, true);
      window.addEventListener('resize', () => { if (editor.isOpen()) this.updateCues(); });
      // a number typed in a panel field goes in while typing (one undo step); a field of the drawer above the keyboard shows
      const body = element.querySelector('.editor-panel-body');
      body.addEventListener('input', event => this.onNumberTyped(event.target));
      body.addEventListener('change', event => this.onNumberChange(event), true);
      body.addEventListener('focusin', event => { if (this.live && this.live.input !== event.target) this.live = null; if (this.on) this.onViewport(); });
      body.addEventListener('focusout', () => { if (this.on) setTimeout(() => this.onViewport(), 0); });
      // the + Slide search box takes or gives back the keyboard: its category tabs step aside on a short screen (css/13)
      element.addEventListener('focusin', event => { if (this.on && event.target.matches('.layout-find')) this.onViewport(); });
      element.addEventListener('focusout', event => { if (this.on && event.target.matches('.layout-find')) setTimeout(() => this.onViewport(), 0); });
    },
    /** .is-cut-left / .is-cut-right on the rows that scroll sideways (all of them, or `row`): a fade where more is hidden. */
    updateCues(row) {
      const rows = row ? [row] : Array.from(editor.element ? editor.element.querySelectorAll(SCROLL_CUE_ROWS) : []);
      rows.forEach(item => {
        const more = item.scrollWidth - item.clientWidth;
        item.classList.toggle('is-cut-left', more > 12 && item.scrollLeft > 2);   // (a few pixels too many: no arrow over the last button)
        item.classList.toggle('is-cut-right', more > 12 && item.scrollLeft < more - 2);
      });
    },
    /** ✓ Done: the text is finished, the keyboard goes down (the whole slide shows again). */
    doneTyping() {
      const active = document.activeElement;
      if (active && active.isContentEditable) { editorCanvas.finishTyping(); active.blur(); }
      window.getSelection()?.removeAllRanges();
      this.typingChanged();
    },
    /** ✋ Pan on or off: one finger scrolls the slide instead of selecting; turned on with the whole slide in view, it zooms in to 200 %. */
    setPanning(on) {
      this.panning = !!on;
      const element = editor.element;
      if (!element) return;
      element.classList.toggle('is-panning', this.panning);
      const button = element.querySelector('.editor-pan-button');
      if (button) button.setAttribute('aria-pressed', String(this.panning));
      if (this.panning && (editorCanvas.zoom || 1) <= 1.01 && editorCanvas.stageElement) editorTools.setZoom(2);
      if (on !== undefined && this.on) showToast(ui(this.panning ? 'editor.touchPanOn' : 'editor.touchPanOff'));
    },
    /** Move to…: the slide's new place picked from the list of places (1 to the number of slides), for long presentations. */
    openMoveTo(button) {
      const scenes = editor.modelScenes(), index = scenes.indexOf(editor.selected);
      if (index < 0) return;
      const anchor = button && button.isConnected && button.getClientRects().length ? button
        : [editor.element.querySelector('.editor-slide-actions [data-action="touch-move-to"]'), editor.element.querySelector('.editor-menubar'), editor.element.querySelector('.editor-bar')].find(item => item && item.getClientRects().length);
      editorLayers.openList(anchor, 'editor-move-menu', '<p class="editor-note">' + escapeHtml(ui('editor.touchMoveToNote', { number: index + 1 })) + '</p>' +
        scenes.map((scene, place) => '<button data-action="touch-move-go" data-to="' + (place + 1) + '"' + (place === index ? ' disabled aria-current="true"' : '') + '><b>' + (place + 1) + '</b> ' +
          escapeHtml(scene.getAttribute('data-title') || scene.getAttribute('data-name')) + '</button>').join(''));
      const list = editorLayers.historyList;
      const current = list && list.querySelector('[aria-current]');
      if (current) current.scrollIntoView({ block: 'center' });
      const next = current && (current.nextElementSibling || current.previousElementSibling);
      if (next && next.matches('button')) next.focus({ preventScroll: true });
    },
    /** The selected slide goes to place `number` (1 is the first), one undo step. */
    moveTo(number) {
      editorLayers.closeHistory();
      const scenes = editor.modelScenes(), scene = editor.selected, from = scenes.indexOf(scene), to = number - 1;
      if (from < 0 || !Number.isInteger(to) || to < 0 || to >= scenes.length || to === from) return;
      editor.nextLabel = ui('editor.touchMoveTo');
      editor.moveSlide(scene, to < from ? scenes[to] : scenes[to + 1] || null);
      showToast(ui('editor.touchMovedTo', { number }));
    },
    /** True where Save downloads the file (a phone or tablet: no saving into the file itself). */
    downloads() { return this.isMobile() && !editor.canWriteFiles(); },
    /** The Save button says what it does on this device: "Download" (the updated file) on a phone or tablet. */
    labelSave() {
      const button = editor.element && editor.element.querySelector('.editor-bar [data-action="save"]');
      if (!button) return;
      const download = this.downloads();
      button.querySelector('.bar-label').dataset.ui = download ? 'editor.touchDownload' : 'editor.save';
      button.dataset.uiTitle = download ? 'editor.touchDownloadRow' : 'editor.saveTooltip';
      applyInterfaceTexts(button.parentElement);
      if (download) button.title = ui('editor.touchDownloadTooltip', { file: currentFileName() });
    },
    /** The head of the ⋯ menu: the file being edited and, apart from it, where the changes are (draft or downloaded). */
    fileInfoHtml() {
      const draft = editor.dirty ? ui(this.downloads() ? 'editor.touchDraftPending' : 'editor.statusUnsaved') : ui(this.downloads() ? 'editor.touchDraftNone' : 'editor.statusSaved');
      return '<div class="editor-more-file" role="presentation"><b>' + escapeHtml(currentFileName()) + '</b><span>' + escapeHtml(draft) + '</span></div>';
    },

    /** The menu of a held slide in the tablet's row: duplicate, skip or delete (the slide opens first; the actions work on the open slide). */
    openSlideMenu(item) {
      const scene = editor.modelScenes()[Number(item.dataset.index)];
      if (!scene) return;
      if (scene !== editor.selected) editor.select(scene);
      const menu = editorTools.contextMenu(), row = (action, label) => editorTools.menuItemHtml(action, label);
      menu.innerHTML = row('duplicate-slide', 'editor.duplicateSlide') + row('skip-slide', scene.hasAttribute('data-skip') ? 'editor.menuUnskipSlide' : 'editor.menuSkipSlide') + row('delete-slide', 'editor.deleteSlide');
      editor.element.appendChild(menu);
      menu.hidden = false;
      const box = item.getBoundingClientRect();
      menu.style.left = clamp(box.left, 8, window.innerWidth - menu.offsetWidth - 8) + 'px';
      menu.style.top = Math.max(8, box.top - menu.offsetHeight - 6) + 'px';
      const first = menu.querySelector('button:not([disabled])');
      if (first) first.focus();
    },
    /* ---- The slide list and the slide row: hold a slide, then drag it to another place ---- */
    /** Hold-lift-drop for a list of slides: axis 'y' (the drawer's list) or 'x' (the tablet's row, where a hold without moving opens openMenu(item)). */
    setUpSlideList(list, axis = 'y', openMenu = null) {
      const across = axis === 'x', point = event => (across ? event.clientX : event.clientY), start = box => (across ? box.left : box.top), end = box => (across ? box.right : box.bottom), slideItem = across ? '.film-item' : 'li[data-index]';   // (a slide's picture can hold data-index of its own)
      let hold = null, skipClick = false;
      const clear = () => {
        if (!hold) return;
        clearTimeout(hold.timer);
        clearInterval(hold.scroller);
        hold.item.classList.remove('is-lifted');
        list.querySelectorAll('.is-drop-before').forEach(item => item.classList.remove('is-drop-before'));
        hold = null;
      };
      list.addEventListener('pointerdown', event => {
        const item = event.pointerType === 'touch' && event.target.closest(slideItem);
        clear();
        if (!item) return;
        const current = hold = { item, x: event.clientX, y: event.clientY, pos: point(event), lifted: false, moved: false, before: undefined };
        current.timer = setTimeout(() => {
          if (hold !== current) return;
          current.lifted = true;
          item.classList.add('is-lifted');
          if (navigator.vibrate) { try { navigator.vibrate(10); } catch (e) { /* no vibration */ } }
        }, this.holdMs);
      });
      list.addEventListener('pointermove', event => {
        if (!hold) return;
        const far = Math.hypot(event.clientX - hold.x, event.clientY - hold.y) > 10;
        if (!hold.lifted) { if (far) clear(); return; }   // (a swipe: the list scrolls)
        if (far) hold.moved = true;
        const box = list.getBoundingClientRect(), edge = 56;
        hold.pos = point(event);
        // near an edge the list scrolls along, the faster the closer, while the finger stays there (a timer, not only on moves)
        hold.speed = hold.pos < start(box) + edge ? -Math.ceil((start(box) + edge - hold.pos) / 4) : hold.pos > end(box) - edge ? Math.ceil((hold.pos - end(box) + edge) / 4) : 0;
        if (hold.speed && !hold.scroller) {
          const current = hold;
          current.scroller = setInterval(() => {
            if (hold !== current || !current.speed) { clearInterval(current.scroller); current.scroller = 0; return; }
            list[across ? 'scrollLeft' : 'scrollTop'] += current.speed;
            markDrop(current);
          }, 30);
        }
        markDrop(hold);
      });
      /** The slide the lifted one goes before, under the finger (marked with a line). */
      const markDrop = current => {
        const box = list.getBoundingClientRect();
        const along = clamp(current.pos, start(box) + 1, end(box) - 1), middle = across ? (box.top + box.bottom) / 2 : (box.left + box.right) / 2;
        const over = document.elementFromPoint(across ? along : middle, across ? middle : along);
        const item = over && over.closest && over.closest(slideItem);
        list.querySelectorAll('.is-drop-before').forEach(other => other.classList.remove('is-drop-before'));
        if (item && list.contains(item)) item.classList.add('is-drop-before');
        current.before = item && list.contains(item) ? Number(item.dataset.index) : (current.pos > start(box) + 40 ? null : undefined);   // past the last: to the end
      };
      list.addEventListener('touchmove', event => { if (hold && hold.lifted) event.preventDefault(); }, { passive: false });   // (the list does not scroll under a lifted slide)
      list.addEventListener('pointerup', () => {
        if (!hold) return;
        const { lifted, moved, item, before } = hold;
        clear();
        if (!lifted) return;
        skipClick = true;
        setTimeout(() => { skipClick = false; }, 400);
        if (!moved && openMenu) { this.swallowClicksUntil = Date.now() + 400; openMenu(item); return; }   // (held without moving: the slide's menu; the lift is no click on the scrim that comes up)
        const all = editor.modelScenes(), scene = all[Number(item.dataset.index)];
        const target = before === null ? null : before === undefined ? undefined : all[before];
        if (!scene || target === undefined || target === scene || all[all.indexOf(scene) + 1] === target || (target === null && all[all.length - 1] === scene)) return;   // stays where it is
        editor.moveSlide(scene, target);
      });
      list.addEventListener('pointercancel', clear);
      if (openMenu) list.addEventListener('contextmenu', event => event.preventDefault());   // (a long press is the editor's menu, not the browser's)
      list.addEventListener('click', event => {
        if (skipClick) { event.preventDefault(); event.stopImmediatePropagation(); return; }   // (the drop is no click)
        if (this.compact && this.isFolded('left') && event.target.closest('li[data-index]') && !(event.ctrlKey || event.metaKey || event.shiftKey)) setTimeout(() => this.closeDock('left'), 120);   // a slide picked on a phone: the drawer goes, the slide shows
      }, true);
      list.addEventListener('dragstart', event => { if (this.on) event.preventDefault(); }, true);   // (a finger reorders with a hold, not the browser's drag)
    },
  };
