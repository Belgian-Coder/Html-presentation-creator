//@ Section 20c: editorCommands methods for set-up, text bar, tips, menu bar, spelling, docks, status bar.
//@ uses: editor, editorCanvas, deck, escapeHtml, state, scenes, editorTouch, editorTools, showToast, internetBadge, COMMAND_INTERNET, setPlainText (from 17-editor-core, 18-editor-canvas, 02-state, 03-helpers, 20f-editor-touch, 19-tools-animations-2, 03c-interface)
//@ where: editor-only
  /** The rows of a menu as HTML (`htmlOf` draws one, '' when it is left out); a heading with no rows under it, and a line with none before or after it, are left out. */
  function menuRowsHtml(rows, htmlOf) {
    const isRow = part => !!part && part.row !== '-' && !part.row.heading;
    const parts = rows.map(row => ({ row, html: htmlOf(row) })).filter(part => part.html)
      .filter((part, at, all) => !part.row.heading || isRow(all[at + 1]));
    return parts.filter((part, at) => part.row !== '-' || (parts.slice(0, at).some(isRow) && !!parts[at + 1] && parts[at + 1].row !== '-'))
      .map(part => part.html).join('');
  }

  const editorCommands = {
    palette: null,     // the open "find an action" window: { box, input, list, rows, index }
    menu: null,        // the open menu of the menu bar: { id, box, button }
    // pinned docks: shown at first for a new user (the slides and the settings), as far as the window leaves the slide room:
    // the settings from 1100 px wide, the slide list too from 1200 px (a narrow list from 1400 px down, css/13); 📌 shows or hides one (remembered)
    layout: { left: window.innerWidth >= 1200, right: window.innerWidth >= 1100 },

    /** Once, when the editor is built: the menu bar, the docks, the keys of a desktop program. */
    setUp() {
      const element = editor.element;
      editorTip.watch(element);   // (the quick label of the bars' buttons and the tabs, 20c-editor-commands.js)
      editorA11y.watch(element);   // (names for the fields the panels and windows draw, round 29B)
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
      try { const stored = localStorage.getItem(LAYOUT_KEY); if (stored !== null) Object.assign(this.layout, { left: false, right: false }, JSON.parse(stored || '{}')); } catch (e) { /* no storage: both shown */ }
      element.querySelectorAll('.editor-edge-tab').forEach(tab => {
        const side = tab.dataset.dock;
        tab.addEventListener('pointerenter', event => { if (event.pointerType === 'touch') return; clearTimeout(this.dockClose && this.dockClose[side]); this.dockOpenTimer = setTimeout(() => this.openDock(side), CONFIG.editor.dockOpenMs); });
        tab.addEventListener('pointerleave', event => { clearTimeout(this.dockOpenTimer); if (event.pointerType !== 'touch') this.closeDockSoon(side); });   // (a finger leaves at every tap)
        tab.addEventListener('click', () => { clearTimeout(this.dockOpenTimer); this.openDock(side); });
      });
      element.querySelectorAll('.editor-dock').forEach(dock => {
        const side = dock.dataset.dock;
        dock.addEventListener('pointerenter', () => clearTimeout(this.dockClose && this.dockClose[side]));
        dock.addEventListener('pointerleave', event => { if (event.pointerType !== 'touch') this.closeDockSoon(side); });
      });
      element.querySelector('.editor-canvas').addEventListener('pointerdown', () => ['left', 'right'].forEach(side => {   // a click on the slide closes an open dock
        if (editorTouch.keepsOpen(side)) return;   // (the sheet under an upright slide stays: tap, and its properties show)
        const dock = this.dockOf(side);
        if (dock && !this.layout[side] && dock.contains(document.activeElement)) document.activeElement.blur();   // its field gives up the keyboard (its change is kept)
        this.closeDock(side);
      }), true);
      // the browser's own right-click menu only in text fields (this is a program, not a page)
      element.addEventListener('contextmenu', event => { if (!event.target.closest('input, textarea, [contenteditable="true"]') && !event.defaultPrevented) event.preventDefault(); });
      window.addEventListener('pointermove', event => { this.pointerAt = { x: event.clientX, y: event.clientY, onSlide: !!(event.target.closest && event.target.closest('.editor-canvas, .editor-quickbar')) }; this.fadeBar(); }, { passive: true });
      document.addEventListener('selectionchange', () => this.onSelectionChange());   // the text bar above selected words
      document.addEventListener('scroll', event => { if (event.target.matches && event.target.matches('.editor-canvas-scroll')) this.placeTextBar(); }, true);
      this.applyLayout();
      this.showTips(this.tipsShown());
      let resizeFrame = 0;
      window.addEventListener('resize', () => { cancelAnimationFrame(resizeFrame); resizeFrame = requestAnimationFrame(() => { if (editor.isOpen()) this.applyLayout(); }); });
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
      if (!range || selection.isCollapsed || !host || !editorCanvas.scene || !editorCanvas.scene.contains(host) || editorTools.playStep >= 0) { this.hideTextBar(); return; }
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
      const top = box.top - bar.offsetHeight - 10 >= 8 ? box.top - bar.offsetHeight - 10 : box.bottom + 10;   // above the words (no room: under them)
      // within the slide's area (not over the slide list or the panel), unless that area is narrower than the bar
      const low = view && view.width > bar.offsetWidth + 16 ? view.left + 8 : 8, high = view && view.width > bar.offsetWidth + 16 ? view.right - bar.offsetWidth - 8 : window.innerWidth - bar.offsetWidth - 8;
      bar.style.left = clamp(box.left + box.width / 2 - bar.offsetWidth / 2, low, high) + 'px';
      bar.style.top = top + 'px';
      editorTouch.updateCues(bar);   // (a row that scrolls sideways on a phone: a fade where more is hidden)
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
      if (!/^(https?:|mailto:|#)/i.test(address)) {
        if (/^[a-z][a-z0-9+.-]*:(?!\d+(\/|$))/i.test(address)) { showToast(ui('editor.linkRefused')); return; }   // javascript:, data: … never
        address = 'https://' + address;   // "example.com"
      }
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

    /* ======== MENU BAR ======== */

    /** The menu bar's buttons: the menus of MENUS that show (a menu's 4th item, a function, may hide it); drawn again only when that changes. */
    drawMenubar() {
      const bar = editor.element.querySelector('.editor-menubar');
      const shown = MENUS.filter(menu => !menu[3] || menu[3]());
      if (bar.dataset.menus === shown.map(menu => menu[0]).join()) return;
      bar.dataset.menus = shown.map(menu => menu[0]).join();
      bar.innerHTML = shown.map(([id, label]) => '<button role="menuitem" aria-haspopup="true" aria-expanded="false" data-menu-id="' + id + '">' + escapeHtml(ui(label)) + '</button>').join('');
      bar.querySelectorAll('[data-menu-id]').forEach((button, at) => { button.tabIndex = at ? -1 : 0; });   // (one Tab stop for the whole bar)
    },
    /** A command by its id: [id, label key, keys, run, needs, hint key], from the menus' COMMANDS or the few extra ones (find, pin, timeline). */
    commandById(id) {
      const extra = {
        find: ['find', 'cmd.find', 'Ctrl+K', () => this.openPalette()],
        'pin-left': ['pin-left', 'cmd.pinLeft', '', () => this.pin('left')],
        'pin-right': ['pin-right', 'cmd.pinRight', '', () => this.pin('right')],
        timeline: ['timeline', 'cmd.timeline', 'T', () => editorTimeline.toggle()],
        fullscreen: ['fullscreen', 'cmd.fullscreen', 'F11', () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {})],
      };
      return extra[id] || COMMANDS.find(command => command[0] === id) || MENU_ONLY.find(command => command[0] === id);
    },
    /** A switch's state (✓ in the menu), or undefined for an action. */
    checked(id) {
      return { tips: this.tipsShown(), timeline: editorTimeline.open, grid: editorLayers.grid, snap: editorLayers.snapping, 'pin-left': this.layout.left, 'pin-right': this.layout.right, fullscreen: !!document.fullscreenElement, 'view-form': editorForm.on }[id];
    },
    /** One row of a menu (the MENUS table): '-' a line, { heading: key } a heading, [key, rows] a submenu that folds open under its row, else a command id. */
    menuRowHtml(row) {
      if (row === '-') return '<hr>';
      if (row.heading) return '<p class="editor-menu-heading" role="presentation">' + escapeHtml(ui(row.heading)) + '</p>';
      if (Array.isArray(row)) {
        const rows = menuRowsHtml(row[1], inner => this.menuRowHtml(inner));
        return rows ? '<div class="menu-sub"><button role="menuitem" class="menu-sub-head" aria-haspopup="true" aria-expanded="false">' + uiIcon(SUBMENU_ICONS[row[0]] || 'chevron') + '<span class="menu-label">' + escapeHtml(ui(row[0])) + '</span>' + uiIcon('chevron') + '</button>' +
          '<div class="menu-sub-rows" role="group" hidden>' + rows + '</div></div>' : '';
      }
      const command = this.commandById(row);
      if (!command || this.isLeftOut(row)) return '';
      const [, label, keys, , needs, hint] = command;   // (hint: a key for what the label leaves out, as a tooltip and aria-description)
      const reason = this.blockedReason(needs);
      const state = this.checked(row);
      return '<button role="' + (state === undefined ? 'menuitem' : 'menuitemcheckbox') + '" data-command="' + row + '"' + (state !== undefined ? ' aria-checked="' + state + '"' : '') + (reason ? ' aria-disabled="true" title="' + escapeHtml(reason) + '"' : hint ? ' title="' + escapeHtml(ui(hint)) + '"' : '') + (hint ? ' aria-description="' + escapeHtml(ui(hint)) + '"' : '') + '>' +
        (COMMAND_ICONS[row] ? uiIcon(COMMAND_ICONS[row]) : '<span class="menu-check">' + (state ? '✓' : '') + '</span>') + '<span class="menu-label">' + escapeHtml(ui(label)) + internetBadge(typeof COMMAND_INTERNET[row] === 'function' ? COMMAND_INTERNET[row]() : COMMAND_INTERNET[row], true) + '</span><kbd>' + escapeHtml(keyWords(keys || '')) + '</kbd></button>';
    },
    /** A submenu row opens or folds its rows (the other submenus fold). */
    toggleSubmenu(head, open = head.getAttribute('aria-expanded') !== 'true') {
      const menu = head.closest('.editor-menu');
      menu.querySelectorAll('.menu-sub-head').forEach(each => {
        const show = each === head && open;
        each.setAttribute('aria-expanded', String(show));
        each.nextElementSibling.hidden = !show;
      });
      fitMenuOnScreen(menu, true);   // (a longer menu scrolls inside the window)
      if (open) head.parentElement.scrollIntoView({ block: 'nearest' });
    },
    /** The rows of the open menu the keyboard can reach: commands and submenu heads, not those inside a folded submenu. */
    menuRows() { return Array.from(this.menu.box.querySelectorAll('[data-command], .menu-sub-head')).filter(row => !row.closest('[hidden]')); },
    /** Opens the menu `id` of the menu bar under its button. */
    openMenu(id) {
      this.closeMenu();
      const entry = MENUS.find(menu => menu[0] === id);
      const button = editor.element.querySelector('.editor-menubar [data-menu-id="' + id + '"]');
      if (!entry || !button) return;
      const box = document.createElement('div');
      box.className = 'editor-menu editor-menubar-menu';
      box.setAttribute('role', 'menu');
      box.innerHTML = menuRowsHtml(entry[2], row => this.menuRowHtml(row));
      editor.element.appendChild(box);
      const place = button.getBoundingClientRect();
      // taller than the room under its button: two columns side by side (all of Insert at a glance, no long scroll)
      if (box.scrollHeight > window.innerHeight - place.bottom - 16 && window.innerWidth >= 560) box.classList.add('is-columns');
      box.style.left = Math.min(place.left, window.innerWidth - box.offsetWidth - 8) + 'px';
      box.style.top = place.bottom + 2 + 'px';
      fitMenuOnScreen(box, true);   // (a long menu scrolls, under its button)
      editorTouch.makeWayFor(box);   // (the slide drawer closes only when the menu lies over it)
      button.setAttribute('aria-expanded', 'true');
      button.classList.add('is-open');
      box.addEventListener('click', event => {
        const head = event.target.closest('.menu-sub-head'), item = event.target.closest('[data-command]');
        if (head) this.toggleSubmenu(head); else if (item) this.runFromMenu(item);
      });
      box.addEventListener('keydown', event => this.onMenuKey(event));
      this.menuOutside = event => { if (!box.contains(event.target) && !event.target.closest('.editor-menubar')) this.closeMenu(); };
      document.addEventListener('pointerdown', this.menuOutside, true);
      this.menu = { id, box, button };
      return box;
    },
    /** Closes the open menu (with a fade); `focusButton`: the keyboard goes back to its button. False when none was open. */
    closeMenu(focusButton) {
      if (!this.menu) return false;
      const { box, button } = this.menu;
      fadeOut(box);
      button.setAttribute('aria-expanded', 'false');
      button.classList.remove('is-open');
      document.removeEventListener('pointerdown', this.menuOutside, true);
      this.menu = null;
      if (focusButton) button.focus();
      return true;
    },
    /** Runs the command of a menu row (a greyed one says why instead). */
    runFromMenu(item) {
      if (item.getAttribute('aria-disabled') === 'true') { showToast(item.title); return; }
      const id = item.dataset.command;
      focusReturn.origin = this.menu ? this.menu.button : null;   // (a window the command opens gives the keyboard back to this button, round 29B)
      this.closeMenu();
      this.runCommand(id);
      setTimeout(() => { focusReturn.origin = null; }, 400);   // (a window that opens a moment later still finds it)
    },
    /** Runs a command by its id (the menus and "find an action" share this). */
    runCommand(id) {
      const command = this.commandById(id);
      if (!command) return;
      const run = command[3];
      // like the buttons: a change first brings the still slide back (the playing copy is never written); looking does not
      if (editorTools.playStep >= 0 && !/^(zoom-|grid$|snap$|play-slide$|record$|tab-|history$|shortcuts$|go-|find$|pin-|fullscreen$|timeline$|animate-quick$|morph-pair$)/.test(id)) editorTools.stopPlaying();
      const reason = this.blockedReason(command[4]);   // (a key for a command that needs a selection: says what it needs, as the greyed menu row does)
      if (reason) { showToast(reason); return; }
      editor.withCommandLabel(id, () => runSafely('editor command: ' + id, () => {
        if (typeof run === 'function') run();
        else if (run.insert) editorCanvas.insertBlock(run.insert);
        else if (run.menu) editorTools.runMenu(run.menu);
        else editor.runAction(run.action, editor.element.querySelector('[data-action="' + run.action + '"]'));
      }));
      if (/^tab-|^record$/.test(id)) this.openDock('right');   // a tab of the panel: show the panel
    },
    /** Puts the keyboard on the first button of the menu bar. */
    focusMenubar() {
      const first = editor.element.querySelector('.editor-menubar [data-menu-id]');
      if (first) first.focus();
    },
    /** Keys on the menu bar: ← → Home End move between the menus, ↓ Enter Space open one, Tab and Esc close it. */
    onMenubarKey(event) {
      const buttons = Array.from(editor.element.querySelectorAll('.editor-menubar [data-menu-id]'));
      const index = buttons.indexOf(document.activeElement);
      if (index < 0) return;
      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') { event.preventDefault(); buttons[(index + (event.key === 'ArrowRight' ? 1 : -1) + buttons.length) % buttons.length].focus(); }
      else if (event.key === 'Home' || event.key === 'End') { event.preventDefault(); buttons[event.key === 'Home' ? 0 : buttons.length - 1].focus(); }
      else if (event.key === 'Tab') this.closeMenu();   // (the open menu closes; the keyboard moves on past the bar)
      else if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        const box = this.openMenu(buttons[index].dataset.menuId);
        const first = box && box.querySelector('[data-command], .menu-sub-head');
        if (first) first.focus();
      } else if (event.key === 'Escape') { event.preventDefault(); if (this.menu) this.closeMenu(true); else buttons[index].blur(); }   // first the open menu, then leave the bar
    },
    /** Keys in an open menu: move between the rows, → ← open and fold a submenu or go to the next menu, Enter and Space run, Esc and Tab close. */
    onMenuKey(event) {
      const items = this.menuRows();
      const index = items.indexOf(document.activeElement);
      const head = items[index] && items[index].classList.contains('menu-sub-head') ? items[index] : null;   // (a submenu row)
      const inside = items[index] && items[index].closest('.menu-sub-rows');   // (a row inside an open submenu)
      event.stopPropagation();   // the slide never gets these keys
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { event.preventDefault(); items[(index + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length].focus(); }
      else if (event.key === 'Home' || event.key === 'End') { event.preventDefault(); items[event.key === 'Home' ? 0 : items.length - 1].focus(); }   // the first / last row
      else if (event.key === 'Escape') { event.preventDefault(); this.closeMenu(true); }
      else if (event.key === 'Tab') this.closeMenu(true);   // (back on its bar button, then the Tab moves on)
      else if (event.key.length === 1 && event.key !== ' ' && !event.ctrlKey && !event.metaKey && !event.altKey) {   // typeahead: the next row that starts with this letter
        event.preventDefault();
        const starts = row => (row.querySelector('.menu-label') || row).textContent.trim().toLowerCase().startsWith(event.key.toLowerCase());
        const next = items.slice(index + 1).concat(items.slice(0, index + 1)).find(starts);
        if (next) next.focus();
      }
      else if (event.key === 'ArrowRight' && head) { event.preventDefault(); this.toggleSubmenu(head, true); head.nextElementSibling.querySelector('[data-command]').focus(); }   // (→ opens a submenu)
      else if (event.key === 'ArrowLeft' && inside) { event.preventDefault(); this.toggleSubmenu(inside.previousElementSibling, false); inside.previousElementSibling.focus(); }   // (← folds it)
      else if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
        event.preventDefault();
        const ids = Array.from(editor.element.querySelectorAll('.editor-menubar [data-menu-id]'), button => button.dataset.menuId);
        const next = ids[(ids.indexOf(this.menu.id) + (event.key === 'ArrowRight' ? 1 : -1) + ids.length) % ids.length];
        const box = this.openMenu(next);
        const first = box && box.querySelector('[data-command], .menu-sub-head');
        if (first) first.focus();
      } else if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        if (head) this.toggleSubmenu(head); else if (items[index]) this.runFromMenu(items[index]);
      }
    },
    /** Keys of a desktop program (called by the editor's keys). True when handled. */
    onAppKey(event, typing) {
      const ctrl = event.ctrlKey || event.metaKey;
      if (event.defaultPrevented && event.target.closest && event.target.closest('.editor-menubar')) return true;   // the menu bar took the key (Esc there never closes the editor)
      if (event.key === 'F10' && !ctrl && !event.shiftKey) { event.preventDefault(); this.focusMenubar(); return true; }   // (Shift+F10: the right-click menu)
      if (event.key === 'F7' && !ctrl && !event.altKey) { event.preventDefault(); if (this.spell) this.spellStep(event.shiftKey ? -1 : 1); else this.startSpelling(); return true; }   // spelling, as in Word and PowerPoint (again: the next text)
      if (event.key === 'Escape' && this.spell) { event.preventDefault(); this.stopSpelling(); return true; }
      if (event.key === 'F5' && !ctrl) { event.preventDefault(); editor.runAction('play', editor.element.querySelector('[data-action="play"]')); return true; }
      // Ctrl+Shift+L / E / R: the text left, centred, right (as in Google Slides). Always taken: in a field of the panel
      // they do nothing (Ctrl+Shift+R would reload the page in the browser)
      const align = { l: 'align-left', e: 'align-centre', r: 'align-right' }[event.key.toLowerCase()];
      if (ctrl && event.shiftKey && !event.altKey && align) {
        event.preventDefault();
        const active = document.activeElement;
        if (!typing || (active.isContentEditable && editorCanvas.scene && editorCanvas.scene.contains(active))) this.runCommand(align);
        return true;
      }
      if (typing) return false;
      const menuOpen = (editorTools.menu && !editorTools.menu.hidden) || !!editorLayers.historyList;   // (those take every key themselves)
      if (!ctrl && !event.altKey && !event.shiftKey && !menuOpen && event.key.toLowerCase() === 't') { event.preventDefault(); editorTimeline.toggle(); return true; }   // the animation panel
      if (ctrl && !event.shiftKey && !event.altKey && event.key.toLowerCase() === 'm') { event.preventDefault(); this.runCommand('add-slide'); return true; }
      if (ctrl && event.shiftKey && !event.altKey && event.key.toLowerCase() === 'd') { event.preventDefault(); this.runCommand('duplicate-slide'); return true; }
      const canGroup = event.shiftKey ? !!(editorCanvas.selected && editorCanvas.selected.closest('[data-group]')) : editorTools.group.length > 1;
      if (ctrl && !event.altKey && event.key.toLowerCase() === 'g' && canGroup) { event.preventDefault(); this.runCommand(event.shiftKey ? 'ungroup' : 'group'); return true; }   // group, ungroup (nothing to do: the browser's own key)
      return false;
    },

    /** True when words of a slide text are selected (the text bar shows for them). */
    wordsSelected() {
      const selection = window.getSelection();
      const anchor = selection && selection.anchorNode && (selection.anchorNode.nodeType === Node.ELEMENT_NODE ? selection.anchorNode : selection.anchorNode.parentElement);
      return !!selection && !selection.isCollapsed && !!anchor && !!anchor.closest('[contenteditable="true"]') && !!editorCanvas.scene && editorCanvas.scene.contains(anchor);
    },
    /** Insert › Link…: on the selected words, the link box of the text bar; else the selected element's Link (on a click
        while presenting) in the Element tab; nothing selected: how. */
    insertLink() {
      if (this.wordsSelected()) { this.openLinkField(); return; }
      if (editorCanvas.selected) { this.revealSetting('element', { attribute: 'data-element-field', value: 'linkUrl', nth: 0 }); return; }
      showToast(ui('cmd.linkHow'));
    },

    /* ======== SPELLING (F7, Edit › Check spelling) ========
       Offline there is no dictionary this page can read; the browser's own checker underlines the words of the text that
       has the keyboard. So Check spelling walks through every text of every slide, one at a time, with the keyboard in it:
       a misspelled word shows its red line, and a right-click on it offers the browser's corrections. */
    startSpelling() {
      const scenes = editor.modelScenes();
      if (!scenes.length) return;
      editor.closeDialog();
      this.spell = { slide: 0, text: -1 };
      editor.select(scenes[0]);
      this.spellBar(true);
      this.spellStep(1);
    },
    /** The texts of the slide on the canvas that have words (a text inside another text counts once). */
    spellTexts() {
      if (!editorCanvas.scene) return [];
      return Array.from(editorCanvas.scene.querySelectorAll('[contenteditable="true"]')).filter(host => host.textContent.trim() && !host.parentElement.closest('[contenteditable="true"]'));
    },
    /** The next (1) or previous (-1) text; past the last one of a slide: the next slide; past the last slide: done. */
    spellStep(direction) {
      const state = this.spell;
      if (!state) return;
      const scenes = editor.modelScenes();
      if (editor.selectedIndex() !== state.slide) { state.slide = Math.max(0, editor.selectedIndex()); state.text = direction > 0 ? -1 : this.spellTexts().length; }   // (another slide chosen meanwhile: go on from there)
      editorCanvas.finishTyping();
      let texts = this.spellTexts();
      let next = state.text + direction;
      while (next < 0 || next >= texts.length) {
        const slide = state.slide + direction;
        if (slide < 0 || slide >= scenes.length) { this.stopSpelling(ui(direction > 0 ? 'editor.spellEnd' : 'editor.spellFirst')); return; }
        state.slide = slide;
        editor.select(scenes[slide]);
        texts = this.spellTexts();
        next = direction > 0 ? 0 : texts.length - 1;
      }
      state.text = next;
      const host = texts[next];
      editorCanvas.selectElement(editorCanvas.blockOf(host) || host);
      const live = this.spellTexts()[next] || host;   // (selecting can draw the slide again)
      live.focus({ preventScroll: true });
      const range = document.createRange();
      range.selectNodeContents(live);
      range.collapse(true);
      window.getSelection().removeAllRanges();
      window.getSelection().addRange(range);
      live.scrollIntoView({ block: 'nearest' });
      const where = editor.element.querySelector('.editor-spellbar .spell-where');
      if (where) where.textContent = ui('editor.spellWhere', { slide: state.slide + 1, slides: scenes.length, text: next + 1, texts: texts.length });
    },
    /** Stops the spelling check and says `message` (or that it is done). */
    stopSpelling(message) {
      if (!this.spell) return;
      this.spell = null;
      this.spellBar(false);
      editorCanvas.finishTyping();
      if (document.activeElement && document.activeElement.isContentEditable) document.activeElement.blur();
      showToast(message || ui('editor.spellDone'));
    },
    /** The bar while checking: where you are, ◂ ▸, Done, and how the red lines work. */
    spellBar(show) {
      let bar = editor.element.querySelector('.editor-spellbar');
      if (!show) { if (bar) bar.hidden = true; return; }
      if (!bar) {
        bar = document.createElement('div');
        bar.className = 'editor-spellbar';
        bar.setAttribute('role', 'toolbar');
        bar.innerHTML = '<b data-ui="editor.spellTitle"></b><span class="spell-where"></span><button data-spell="-1" data-ui="editor.spellPrevious"></button><button data-spell="1" data-ui="editor.spellNext"></button><button data-spell="done" data-ui="editor.spellStop"></button><small data-ui="editor.spellHow"></small>';
        applyEditorTexts(bar);
        bar.addEventListener('mousedown', event => { if (event.target.closest('button')) event.preventDefault(); });   // (the text keeps the keyboard)
        bar.addEventListener('click', event => {
          const button = event.target.closest('[data-spell]');
          if (!button) return;
          if (button.dataset.spell === 'done') this.stopSpelling(); else this.spellStep(Number(button.dataset.spell));
        });
        editor.element.appendChild(bar);
      }
      bar.hidden = false;
    },

    /* ======== DOCKS ======== */

    /** Shows the slide list and the panel pinned beside the slide or folded to their tabs (also when the window is too narrow or on a tablet). */
    applyLayout() {
      const element = editor.element;
      // (pinned, but the window is too narrow for it now: folded to its tab, without changing the choice; v215)
      const drawers = editorTouch.update();   // tablets and phones (20f): drawers instead of docks
      element.classList.toggle('left-unpinned', !this.layout.left || window.innerWidth < 1100 || drawers.left);
      element.classList.toggle('right-unpinned', !this.layout.right || window.innerWidth < 760 || drawers.right);
      element.querySelectorAll('.editor-pin').forEach(pin => {
        const on = !!this.layout[pin.dataset.action === 'pin-left' ? 'left' : 'right'];
        pin.setAttribute('aria-pressed', String(on));
        pin.classList.toggle('is-pinned', on);
      });
      editorTouch.docksChanged();
      requestAnimationFrame(() => {
        const box = element.querySelector('.editor-canvas').getBoundingClientRect();
        deck.style.setProperty('--canvas-mid', box.left + box.width / 2 + 'px');   // (messages are centred over the slide area)
        if (editorCanvas.stageElement) editorCanvas.fit();   // the slide gets the room
      });
    },
    /** Pins or unpins the slide list (left) or the panel (right), remembered in this browser. */
    pin(side) {
      this.layout[side] = !this.layout[side];
      try { localStorage.setItem(LAYOUT_KEY, JSON.stringify(this.layout)); } catch (e) { /* not remembered */ }
      this.closeDock(side);
      this.applyLayout();
      if (this.layout[side] && window.innerWidth < (side === 'left' ? 1100 : 760)) showToast(ui('editor.pinNoRoom'));   // (folded for now: say why)
    },
    /** The dock of `side` ('left' or 'right'). */
    dockOf(side) { return editor.element.querySelector('.editor-dock[data-dock="' + side + '"]'); },
    /** Opens the folded dock of `side` over the slide. */
    openDock(side) {
      if (!editor.element.classList.contains(side + '-unpinned')) return;   // shown beside the slide (pinned, and there is room)
      const dock = this.dockOf(side);
      if (dock) dock.classList.add('is-open');
      if (editor.panelStale && side === 'right') editor.renderPanel();   // (a selection made while it was closed: touch, js 18)
      editorTouch.docksChanged();
    },
    /** Closes the folded dock of `side` (not while you type in it). */
    closeDock(side) {
      const dock = this.dockOf(side);
      if (!dock || !editor.element.classList.contains(side + '-unpinned')) return;
      if (dock.contains(document.activeElement) && document.activeElement.matches('input, textarea, select, [contenteditable="true"]')) return;   // you type in it
      dock.classList.remove('is-open');
      editorTouch.docksChanged();
    },
    /** Closes the folded dock of `side` after a short pause, unless the pointer or an open menu is still on it. */
    closeDockSoon(side) {
      this.dockClose = this.dockClose || {};
      clearTimeout(this.dockClose[side]);
      this.dockClose[side] = setTimeout(() => {
        const dock = this.dockOf(side);
        if (dock && (dock.matches(':hover') || editor.element.querySelector('.editor-edge-tab[data-dock="' + side + '"]:hover') || document.querySelector('.editor-menu:not([hidden]):not(.editor-menubar-menu:not(.is-context))'))) return;   // back over it, or a menu of it is open
        this.closeDock(side);
      }, CONFIG.editor.dockCloseMs);
    },

    /* ======== STATUS BAR ======== */

    /** The status bar: slide number, words and what is selected (its place and size). */
    updateStatus(typing) {   // `typing`: words were typed; whether they overflow the slide is looked at with the pause (drawSelection)
      const element = editor.element;
      if (!element) return;
      if (!typing && !this.overflowFrame) this.overflowFrame = requestAnimationFrame(() => { this.overflowFrame = 0; runSafely('overflow', () => this.checkOverflow()); });   // (looked at in the next frame, when the page is laid out anyway: a selection lays it out once less, round 156)
      const scenes = editor.modelScenes();
      const index = scenes.indexOf(editor.selected);
      const slide = element.querySelector('.status-slide');
      if (slide) {
        const html = index >= 0 ? '<b class="status-position">' + escapeHtml(ui('editor.statusSlide', { number: index + 1, count: scenes.length })) + '</b><span>' + escapeHtml(ui('editor.statusWords', { count: wordCount(editor.selected) })) + '</span>' : '';
        if (slide.dataset.html !== html) { slide.innerHTML = html; slide.dataset.html = html; }   // (written only when the words differ)
        if (!slide.dataset.wordsReady) {   // the words on all slides: counted when the pointer comes over it (its tooltip), not at every change
          slide.dataset.wordsReady = '1';
          slide.addEventListener('pointerenter', () => { slide.title = ui('editor.statusWordsAll', { count: editor.modelScenes().reduce((sum, scene) => sum + wordCount(scene), 0) }); });
        }
      }
      const status = element.querySelector('.status-selection');
      const selected = editorCanvas.selected;
      if (!status) return;
      const show = text => setPlainText(status, text);   // (in place: X and Y change at every arrow press, and a replaced text restyles the whole editor)
      if (!selected || !editorCanvas.scene || !editorCanvas.scene.contains(selected)) { show(''); return; }
      const name = editorTools.labelOf(selected);
      if (editorCanvas.isFree(selected)) {
        const value = key => Math.round(editorCanvas.freeValue(selected, key));
        const angle = Math.round(parseFloat(selected.style.rotate) || 0);
        show(name + ' · X ' + value('--x') + '  Y ' + value('--y') + '  ' + (value('--w') || Math.round(selected.offsetWidth)) + ' × ' + (value('--h') || Math.round(selected.offsetHeight)) + (angle ? '  ' + angle + '°' : ''));
      } else show(name);
    },

