//@ Section 20c: the start of `editorCommands`: set-up, the text bar (bold, size, colours, link) and tips.
//@ uses: editor, editorCanvas, deck, escapeHtml, editorTouch, editorTools, showToast, overlayRoom (from 20e-editor-layout-chip, 17-editor-core-editor, 18-editor-canvas, 02-state, 03-helpers, 19-tools-animations-2, 03c-interface, 20f-editor-touch-start)
//@ where: editor-only
  /** Round 251: what the link field's words `text` link to: { href } (a web address, mail, a slide "#name"; words that are a slide's title link to it), or { refused: 'scheme' | 'words' }.
      `slides`: [{ name, title }] of this file. Words with a space, or without a dot, are no web address ("Add a language" never became https://Add a language). */
  function linkAddressOf(text, slides) {
    const address = String(text || '').trim(), lower = address.toLowerCase();
    if (/^(https?:|mailto:|#)/i.test(address)) return { href: address };
    if (/^[^\s@/:]+@[^\s@/]+\.[^\s@/.]+$/.test(address)) return { href: 'mailto:' + address };
    if (/^[a-z][a-z0-9+.-]*:(?!\d+(\/|$))/i.test(address)) return { refused: 'scheme' };   // javascript:, data: … never
    const slide = slides.find(each => String(each.title || '').trim().toLowerCase() === lower) || slides.find(each => each.name === lower);
    if (slide) return { href: '#' + slide.name };
    if (/\s/.test(address) || (!/^[^./]+\.[^.]/.test(address) && !/^localhost(:\d+)?(\/|$)/i.test(address))) return { refused: 'words' };
    return { href: 'https://' + address };   // "example.com"
  }
  /** The rows of a menu as HTML (`htmlOf` draws one, '' when it is left out); a heading with no rows under it, and a line with none before or after it, are left out. */
  function menuRowsHtml(rows, htmlOf) {
    const isRow = part => !!part && part.row !== '-' && !part.row.heading;
    const parts = rows.map(row => ({ row, html: htmlOf(row) })).filter(part => part.html)
      .filter((part, at, all) => !part.row.heading || isRow(all[at + 1]));
    return parts.filter((part, at) => part.row !== '-' || (parts.slice(0, at).some(isRow) && !!parts[at + 1] && parts[at + 1].row !== '-'))
      .map(part => part.html).join('');
  }

  /** Which docks are pinned at first for a window `width` px wide: the settings and the slide list from 1100 px. How wide the list is (thin: numbers and pictures, no names,
      beside a 300 px panel; or wide, with names and chapters) is decided by the slide it leaves (listRoomOf, round 255; round 254 kept it thin for any larger slide, so a 1920 px
      window never showed the chapters). */
  function defaultDocks(width) { return { left: width >= 1100, right: width >= 1100 }; }
  /** The slide's scale in a canvas `width` x `height` px with `below` px of the notes row under it (editorCanvas.fit at zoom 1: 16 px around the slide). */
  function slideScaleIn(width, height, below = 0) { return Math.max(.1, Math.min((width - 32) / CONFIG.stage.width, (height - below - 32) / CONFIG.stage.height)); }
  /** Round 255: a slide this large (0.8: 1280 px wide) is large enough to work on; the window's width past it goes to the slide list's names and chapters, then to the panel. */
  const LIST_ROOM_SCALE = 0.8;
  /** The narrowest slide list that shows the names (the wide list of a window under 1400 px); a list narrower than this stays thin. */
  const LIST_NAMES_WIDTH = 184;
  /** The docks for a window, from its canvas with the thin list `thin` and with the wide one `wide` ({ width, height, left, right }: the canvas and the two docks' widths, px) and the notes
      row's height `below`: { thin, left, right }, thin true for numbers and pictures, left and right the docks' widths between the two lists (null: the style sheet's own).
      The thin list keeps the room while the slide is smaller than LIST_ROOM_SCALE (or than the height allows); past that, the slide stays that large and the extra width widens
      the list, then the panel, until both are wide; then the slide grows again. So the slide never gets smaller when the window grows, and a large window shows the chapters. */
  function listRoomOf(thin, wide, below = 0) {
    const asWide = { thin: false, left: null, right: null };
    if (!thin.width || !wide.width || wide.width >= thin.width) return asWide;
    const needed = Math.ceil(Math.min(LIST_ROOM_SCALE, slideScaleIn(Infinity, thin.height, below)) * CONFIG.stage.width + 32);   // (the canvas width that gives the slide that scale)
    if (wide.width >= needed) return asWide;
    if (thin.width <= needed) return { thin: true, left: null, right: null };
    const extra = thin.width - needed, list = Math.min(extra, Math.max(0, wide.left - thin.left));
    const left = thin.left + list, right = thin.right + Math.min(extra - list, Math.max(0, wide.right - thin.right));
    return { thin: left < LIST_NAMES_WIDTH, left: Math.round(left), right: Math.round(right) };
  }

  const editorCommands = {
    palette: null,     // the open "find an action" window: { box, input, list, rows, index }
    menu: null,        // the open menu of the menu bar: { id, box, button }
    // pinned docks: shown at first for a new user (the slides and the settings), as far as the window leaves the slide room:
    // the settings and the slide list from 1100 px wide, the list thin, between or wide by the slide it leaves (listRoomOf); 📌 shows or hides one (remembered: only the side you chose, the other follows the window width)
    layout: null,      // (round 256: made when the editor is built, setUp: a window size read while the script starts made the browser style the whole page before the start-up wrote to it)
    chosen: {},        // the sides pinned or unpinned by hand: { left, right } (a side not in it follows the window width)

    /** Once, when the editor is built: the menu bar, the docks, the keys of a desktop program. */
    setUp() {
      const element = editor.element;
      if (!this.layout) this.layout = defaultDocks(window.innerWidth);
      editorTip.watch(element);   // (the quick label of the bars' buttons and the tabs, 20c-editor-commands.js)
      editorA11y.watch(element);   // (names for the fields the panels and windows draw)
      editorHelp.setUp(element);   // (the pop-ups of the ⓘ in the panel, section 20e)
      this.setUpDropping(element.querySelector('.editor-canvas'));
      // ⚠ Content runs off the slide: a click selects the block that does it
      element.querySelector('.status-overflow').addEventListener('click', () => this.selectOverflowing());
      element.querySelector('.status-overflow').addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); this.selectOverflowing(); } });
      const bar = element.querySelector('.editor-menubar');
      this.drawMenubar();
      bar.addEventListener('click', event => { const button = event.target.closest('[data-menu-id]'); if (button) { if (this.menu && this.menu.id === button.dataset.menuId) this.closeMenu(); else this.openMenu(button.dataset.menuId); } });
      bar.addEventListener('pointerover', event => { const button = event.target.closest('[data-menu-id]'); if (button && event.pointerType !== 'touch' && this.menu && this.menu.id !== button.dataset.menuId) this.openMenu(button.dataset.menuId); });   // one open: the pointer moves between them
      bar.addEventListener('keydown', event => this.onMenubarKey(event));
      // one Tab stop for the whole bar (the arrow keys go along it): the button that had the keyboard last
      bar.addEventListener('focusin', event => { const now = event.target.closest('[data-menu-id]'); if (now) bar.querySelectorAll('[data-menu-id]').forEach(button => { button.tabIndex = button === now ? 0 : -1; }); });
      // Alt alone (pressed and let go, nothing else in between) or F10: the keyboard on the menu bar
      window.addEventListener('keydown', event => { this.altAlone = event.key === 'Alt' && !event.repeat; }, true);
      window.addEventListener('pointermove', () => { this.altAlone = false; }, true);
      window.addEventListener('keyup', event => {
        if (event.key === 'Alt' && this.altAlone && editor.isOpen() && !this.palette) { event.preventDefault(); this.focusMenubar(); }
        this.altAlone = false;
      }, true);
      // a layout chosen before keeps its meaning (a side not in it is hidden); nothing chosen yet (a new user): both shown
      try { const stored = JSON.parse(localStorage.getItem(LAYOUT_KEY) || '{}'); ['left', 'right'].forEach(side => { if (typeof stored[side] === 'boolean') this.chosen[side] = this.layout[side] = stored[side]; }); } catch (e) { /* no storage: both follow the window */ }
      element.querySelectorAll('.editor-edge-tab').forEach(tab => {
        const side = tab.dataset.dock;
        tab.addEventListener('pointerenter', event => { if (event.pointerType === 'touch') return; clearTimeout(this.dockClose && this.dockClose[side]); this.dockOpenTimer = setTimeout(() => this.openDock(side), CONFIG.editor.dockOpenMs); });
        tab.addEventListener('pointerleave', event => { clearTimeout(this.dockOpenTimer); if (event.pointerType !== 'touch') this.closeDockSoon(side); });   // (a finger leaves at every tap)
        tab.addEventListener('click', () => {
          clearTimeout(this.dockOpenTimer);
          this.openDock(side);
          if (side === 'left') setTimeout(() => { const open = element.querySelector('.editor-slide-list > li.is-selected'); if (open && this.dockOf('left').classList.contains('is-open')) open.focus({ preventScroll: false }); }, 120);   // (after the slide-in has made the list visible; the keyboard goes into the list, to the slide on show)
        });
      });
      element.querySelectorAll('.editor-dock').forEach(dock => {
        const side = dock.dataset.dock;
        dock.addEventListener('pointerenter', () => clearTimeout(this.dockClose && this.dockClose[side]));
        dock.addEventListener('pointerleave', event => { if (event.pointerType !== 'touch') this.closeDockSoon(side); });
      });
      element.querySelector('.editor-canvas').addEventListener('pointerdown', event => ['left', 'right'].forEach(side => {   // a click on the slide closes an open dock
        if (editorTouch.keepsOpen(side)) return;
        if (side === 'right' && editorTouch.overlayOn && (this.onSlideElement(event.target) || (editorCanvas.selected && editorCanvas.selected.contains(event.target)) || event.target.closest('.editor-selection, .editor-handle, .editor-move, .editor-rotate'))) return;   // (a press on the selected element: the drawer stays, the slide does not jump)   // (the sheet under an upright slide stays: tap, and its properties show)
        const dock = this.dockOf(side);
        if (dock && !this.layout[side] && dock.contains(document.activeElement)) document.activeElement.blur();   // its field gives up the keyboard (its change is kept)
        this.closeDock(side);
      }), true);
      // the browser's own right-click menu only in text fields (this is a program, not a page)
      element.addEventListener('contextmenu', event => { if (!event.target.closest('input, textarea, [contenteditable="true"]') && !event.defaultPrevented) event.preventDefault(); });
      window.addEventListener('pointermove', event => { this.pointerAt = { x: event.clientX, y: event.clientY, onSlide: !!(event.target.closest && event.target.closest('.editor-canvas, .editor-quickbar')) }; this.fadeBar(); if (this.dockClose && editorTouch.overlayOn && event.pointerType !== 'touch' && !this.onSlideElement(event.target) && event.target.closest && event.target.closest('.editor-canvas')) { const dock = this.dockOf('right'); if (dock && dock.classList.contains('is-open')) this.closeDockSoon('right'); } }, { passive: true });   // (the pointer is on the empty slide again: a drawer that stayed open over an element closes)
      document.addEventListener('selectionchange', () => this.onSelectionChange());   // the text bar above selected words
      document.addEventListener('scroll', event => { if (event.target.matches && event.target.matches('.editor-canvas-scroll')) this.placeTextBar(); }, true);
      this.applyLayout();
      this.showTips(this.tipsShown());
      // (a resize runs applyLayout in editorCanvas's one resize listener, before the slide is fitted)
    },

    /* ======== TEXT BAR ======== */

    /** Words selected in a text on the slide: the bar above them (it never takes the selection away). */
    onSelectionChange() {
      if (!editor.isOpen()) return;
      const bar = editor.element.querySelector('.editor-textbar');
      if (bar && bar.contains(document.activeElement)) return;   // typing an address in it
      const selection = window.getSelection();
      const range = selection && selection.rangeCount ? selection.getRangeAt(0) : null;
      const node = range && (range.commonAncestorContainer.nodeType === Node.ELEMENT_NODE ? range.commonAncestorContainer : range.commonAncestorContainer.parentElement);
      const host = node && node.closest('[contenteditable="true"]');
      if (this.textBarQuietFor && (!this.textBarQuietFor.isConnected || (selection && selection.isCollapsed && host === this.textBarQuietFor))) this.textBarQuietFor = null;   // (the caret in the new title, or typed over: a later selection of it is the person's own)
      if (!range || selection.isCollapsed || !host || !editorCanvas.scene || !editorCanvas.scene.contains(host) || editorTools.playStep >= 0 || !host.contains(document.activeElement)) { this.hideTextBar(); return; }   // (words selected in a text that lost the keyboard, a chart tapped meanwhile: no bar)
      if (this.textBarQuietFor === host && selection.toString().trim() === host.textContent.trim()) { this.hideTextBar(); return; }   // (round 306: a new slide's title selected to be typed over: no bar yet)
      this.textBarQuietFor = null;
      this.showTextBar(range);
    },
    /** Hides or shows the text bar; the editor's has-textbar class (it hides the selection bar) changes with it, at once: a :has() would cost a style pass over the editor on every key. */
    setTextBarHidden(bar, hidden) { bar.hidden = hidden; editor.element.classList.toggle('has-textbar', !hidden); },
    /** Shows the text bar (bold, italic, size, colours, link) at the selected words `range`; made the first time. */
    showTextBar(range) {
      let bar = editor.element.querySelector('.editor-textbar');
      if (!bar) {
        bar = document.createElement('div');
        bar.className = 'editor-textbar';
        bar.setAttribute('role', 'toolbar');
        bar.setAttribute('aria-label', ui('cmd.textBarLabel'));
        const button = (action, label, title, cls, icon) => '<button data-action="' + action + '"' + (cls ? ' class="' + cls + '"' : '') + ' title="' + escapeHtml(ui(title)) + '" aria-label="' + escapeHtml(ui(title)) + '">' + (icon ? uiIcon(icon) : '') + (label ? escapeHtml(ui(label)) : '') + '</button>';
        const swatch = (colour, title) => '<button data-action="text-colour" data-colour="' + colour + '" title="' + escapeHtml(ui(title)) + '" aria-label="' + escapeHtml(ui(title)) + '" style="--swatch: ' + String(colour || 'var(--color-text)').replace(/var\(--color-(accent-text|accent|text-muted|text|background|surface)\)/g, 'var(--deck-$1)') + '">' + (colour ? '' : '×') + '</button>';
        bar.innerHTML = button('bold', 'cmd.textB', 'cmd.textBTooltip', 'is-bold') + button('text-italic', 'cmd.textI', 'cmd.textITooltip', 'is-italic') + button('text-strike', 'cmd.textS', 'cmd.textSTooltip', 'is-strike') + button('text-underline', 'cmd.textU', 'cmd.textUTooltip', 'is-underline') +
          button('text-sup', 'cmd.textSup', 'cmd.textSupTooltip') + button('text-sub', 'cmd.textSub', 'cmd.textSubTooltip') +
          button('text-smaller', 'cmd.textSmaller', 'cmd.textSmallerTooltip') + button('text-bigger', 'cmd.textBigger', 'cmd.textBiggerTooltip') + button('text-colours', '', 'cmd.textColourTooltip', '', 'palette') +
          button('text-marker', '', 'cmd.textMarkerTooltip', '', 'highlighter') + button('accent', 'cmd.barAccent', 'cmd.accent') + button('plain', 'cmd.barPlain', 'cmd.plain') +
          button('text-link', 'cmd.textLink', 'cmd.textLinkTooltip', '', 'link') +
          '<span class="editor-textbar-colours" hidden>' + TEXT_COLOURS.map(([colour, title]) => swatch(colour, title)).join('') + '</span>' + '<input class="editor-textbar-link" type="text" hidden placeholder="' + escapeHtml(ui('cmd.textLinkPlaceholder')) + '" aria-label="' + escapeHtml(ui('cmd.textLinkTooltip')) + '">' +
          '<select class="editor-textbar-slide" hidden aria-label="' + escapeHtml(ui('cmd.textLinkSlide')) + '"></select>';   // (or a slide of this presentation, from a list)
        bar.addEventListener('mousedown', event => { if (!event.target.matches('input, select, option')) event.preventDefault(); });   // the words stay selected
        // a slide chosen from the list with the mouse: the link is made; with the keyboard (↓ changes the choice at once):
        // only Enter makes it, Esc goes back to the words
        const slides = bar.querySelector('.editor-textbar-slide');
        slides.addEventListener('pointerdown', () => { slides.dataset.keys = ''; });
        slides.addEventListener('keydown', event => {
          event.stopPropagation();   // (the slide never gets these keys)
          slides.dataset.keys = '1';
          if (event.key === 'Enter' && slides.value) { event.preventDefault(); this.addLink(slides.value); }
          else if (event.key === 'Escape') { event.preventDefault(); this.closeLinkField(true); }
        });
        slides.addEventListener('change', () => { if (slides.value && !slides.dataset.keys) this.addLink(slides.value); });
        bar.querySelector('input').addEventListener('keydown', event => {
          event.stopPropagation();   // (the slide never gets these keys)
          if (event.key === 'Enter') { event.preventDefault(); this.addLink(event.target.value); }
          else if (event.key === 'Escape') { event.preventDefault(); this.closeLinkField(true); }
        });
        editor.element.appendChild(bar);
      }
      const box = range.getBoundingClientRect();
      const area = editor.element.querySelector('.editor-canvas-scroll');
      const view = area && area.getBoundingClientRect();
      if (view && (box.bottom < view.top || box.top > view.bottom || box.right < view.left || box.left > view.right)) { this.setTextBarHidden(bar, true); return; }   // the words scrolled out of sight
      this.setTextBarHidden(bar, false);
      bar.style.maxWidth = view ? Math.max(200, view.width - 16) + 'px' : '';   // (a narrow slide area: two rows, never over the slide list)
      // within the slide's area (not over the slide list or the panel), unless that area is narrower than the bar
      const low = view && view.width > bar.offsetWidth + 16 ? view.left + 8 : 8, high = view && view.width > bar.offsetWidth + 16 ? view.right - bar.offsetWidth - 8 : window.innerWidth - bar.offsetWidth - 8;
      const left = clamp(box.left + box.width / 2 - bar.offsetWidth / 2, low, high);
      bar.style.left = left + 'px';
      bar.style.top = this.textBarTop(bar, range, box, left, view) + 'px';
      editorTouch.updateCues(bar);   // (a row that scrolls sideways on a phone: a fade where more is hidden)
      if (editor.element.querySelector('.editor-layout-chip, .editor-drop-choice')) overlayRoom.settle();   // (a tip at the top of the slide area steps off the bar)
    },
    /** Where the text bar goes (screen pixels): above the words, else under them, moved past any other text, picture or number in the way
        (the kicker over a title, a card's big number), a few steps at most; no clear room: above the words (no room there: under them). */
    textBarTop(bar, range, box, left, view) {
      const height = bar.offsetHeight, width = bar.offsetWidth;
      const node = range.commonAncestorContainer.nodeType === Node.ELEMENT_NODE ? range.commonAncestorContainer : range.commonAncestorContainer.parentElement;
      const host = node.closest('[contenteditable="true"]');
      const others = runSafely('text bar room', () => this.barObstacles([host])) || [];
      const under = top => others.filter(rect => rect.left < left + width && rect.right > left && rect.top < top + height && rect.bottom > top);
      const inSight = top => top >= Math.max(8, view ? view.top + 4 : 8) && top + height <= (view ? view.bottom - 4 : window.innerHeight - 8);
      const clear = (top, up) => { for (let tries = 0; tries < 4 && inSight(top); tries++) { const hit = under(top); if (!hit.length) return top; top = up ? Math.min(...hit.map(rect => rect.top)) - height - 8 : Math.max(...hit.map(rect => rect.bottom)) + 8; } return null; };
      return clear(box.top - height - 10, true) ?? clear(box.bottom + 10, false) ?? (box.top - height - 10 >= 8 ? box.top - height - 10 : box.bottom + 10);
    },
    /** The canvas scrolled or zoomed: the bar goes with its words (or hides while they are out of sight). */
    placeTextBar() {
      const bar = editor.element && editor.element.querySelector('.editor-textbar');
      if (!bar) return;
      if (bar.contains(document.activeElement) && this.linkRange) this.showTextBar(this.linkRange);   // typing an address
      else this.onSelectionChange();
    },
    /** Hides the text bar and its colours (the selection bar comes back). */
    hideTextBar() {
      const bar = editor.element && editor.element.querySelector('.editor-textbar');
      if (bar && !bar.hidden) { this.closeLinkField(false); this.setTextBarHidden(bar, true); bar.querySelector('.editor-textbar-colours').hidden = true; this.placeBar(); }   // (the selection bar shows again: placed now, off the words)
    },
    /** 🔗: the address field in the bar (the selected words are kept to put the link on). */
    openLinkField() {
      const selection = window.getSelection();
      if (!selection.rangeCount || selection.isCollapsed) { showToast(ui('editor.selectWordsFirst')); return; }
      this.linkRange = selection.getRangeAt(0).cloneRange();
      this.textBarQuietFor = null;   // (a link asked for: the selection is the person's own now)
      if (!editor.element.querySelector('.editor-textbar')) this.showTextBar(this.linkRange);   // (the bar and its link field are made the first time it shows: a new slide's title selected before any bar showed has none yet)
      const field = editor.element.querySelector('.editor-textbar-link');
      const existing = selection.anchorNode && (selection.anchorNode.nodeType === Node.ELEMENT_NODE ? selection.anchorNode : selection.anchorNode.parentElement).closest('a');
      field.value = existing ? existing.getAttribute('href') || '' : '';
      field.hidden = false;
      // a slide of this presentation from a list (no #name to remember)
      const slides = editor.element.querySelector('.editor-textbar-slide');
      slides.innerHTML = '<option value="">' + escapeHtml(ui('cmd.textLinkSlide')) + '</option>' + editor.modelScenes().map((scene, index) =>
        '<option value="#' + escapeHtml(scene.getAttribute('data-name')) + '">' + escapeHtml((index + 1) + '. ' + (scene.getAttribute('data-title') || scene.getAttribute('data-name'))) + '</option>').join('');
      slides.hidden = false;
      slides.value = Array.from(slides.options).some(option => option.value === field.value) ? field.value : '';   // (a link to a slide: that slide chosen)
      this.showTextBar(this.linkRange);   // (the bar is taller now: placed again, off the words)
      field.focus();
    },
    /** Closes the link field of the text bar; `backToText`: the words are selected again. */
    closeLinkField(backToText) {
      const field = editor.element && editor.element.querySelector('.editor-textbar-link');
      if (!field || field.hidden) return;
      field.hidden = true;
      editor.element.querySelector('.editor-textbar-slide').hidden = true;
      if (backToText && this.linkRange) {   // the words selected again
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(this.linkRange);
      }
      this.linkRange = null;
    },
    /** Puts a link to `text` (a slide name or a web address) on the kept words; an empty address takes the link away. */
    addLink(text) {
      let address = String(text || '').trim();
      if (!address) {   // an empty address on a link: the link goes
        const range = this.linkRange, link = range && (range.commonAncestorContainer.nodeType === Node.ELEMENT_NODE ? range.commonAncestorContainer : range.commonAncestorContainer.parentElement).closest('a');
        this.closeLinkField(true);
        if (link) editorCanvas.change(() => { link.replaceWith(...link.childNodes); });
        return;
      }
      if (address.startsWith('#') && !editor.modelScenes().some(scene => scene.getAttribute('data-name') === address.slice(1))) { showToast(ui('editor.linkNoSlide', { name: address.slice(1) })); return; }   // a slide of this file that exists
      const found = linkAddressOf(address, editor.modelScenes().map(scene => ({ name: scene.getAttribute('data-name') || '', title: scene.getAttribute('data-title') })).filter(slide => slide.name));
      if (found.refused) { showToast(ui(found.refused === 'words' ? 'editor.linkNotAddress' : 'editor.linkRefused')); return; }
      address = found.href;
      const range = this.linkRange;
      this.closeLinkField(false);
      if (!range) return;
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      editorCanvas.formatSelection('link', address);
      this.hideTextBar();
    },

    /* ======== TIPS ======== */
    /** The panel's explanations (notes marked is-tip, the hint under a field) show only with Tips on: the options stay,
        the reading goes (a field's hint is also its tooltip). Off at first; remembered in this browser. */
    tipsShown() {
      try { return localStorage.getItem('presentation-editor.tips') === 'on'; } catch (e) { return false; }
    },
    /** Shows or hides the tips in the editor (remembered in this browser). */
    showTips(on) {
      try { localStorage.setItem('presentation-editor.tips', on ? 'on' : 'off'); } catch (e) { /* not remembered */ }
      editor.element.classList.toggle('show-tips', !!on);
      editor.element.querySelector('.editor-tips-toggle').setAttribute('aria-pressed', String(!!on));
    },

