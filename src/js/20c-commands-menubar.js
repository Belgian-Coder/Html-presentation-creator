//@ Section 20c: editorCommands methods for the menu bar (menus, submenus, their keys); continues in 20c-commands-spelling.
//@ inside: const editorCommands = { ... } (from 20c-commands-menus)
//@ uses: editor, editorCanvas, deck, escapeHtml, state, scenes, editorTouch, editorTools, showToast, announce, toastCentre, internetBadge, COMMAND_INTERNET, setPlainText, menuRowsHtml, MENUS, MENU_SHORT_LABELS, AI_ROW_ICONS, editorLayers, smartPlace, menuMode (from 17-editor-core-editor, 18-editor-canvas, 02-state, 03-helpers, 19-tools-animations-2, 03c-interface, 20c-commands-menus, 20c-commands-menu-table, 20f-editor-touch-start, 20c-editor-commands-2, 20-editor-extras, 20e-editor-smart-place, 20c-commands-ai, 20c-commands-menu-mode)
//@ where: editor-only
    /* ======== MENU BAR ======== */

    /** The menu bar's buttons: the menus of MENUS that show (a menu's 4th item, a function, may hide it; null: not known yet, so hidden); drawn again only when that changes. */
    drawMenubar() {
      const bar = editor.element.querySelector('.editor-menubar');
      if (this.menubarWired !== bar) {   // (round 291 G5: a press on a menu takes the selection away from the slide's words: where it was is kept first, for Find an action)
        this.menubarWired = bar;
        bar.addEventListener('pointerdown', () => {
          const selection = window.getSelection(), stage = editorCanvas.stageElement;
          this.textBeforeMenu = selection && stage ? Array.from({ length: selection.rangeCount }, (_, i) => selection.getRangeAt(i).cloneRange()).filter(range => stage.contains(range.startContainer)) : [];
        }, true);
      }
      const shown = MENUS.map(menu => [menu, menu[3] ? menu[3]() : true]).filter(([, show]) => show), key = shown.map(([menu]) => menu[0]).join();
      if (bar.dataset.menus === key) return;
      bar.dataset.menus = key;
      bar.innerHTML = shown.map(([[id, label]]) => ('<button role="menuitem" aria-haspopup="true" aria-expanded="false" id="editorMenu-' + id + '" data-menu-id="' + id + '">' + escapeHtml(ui(label)) + '</button>')).join('');
      bar.querySelectorAll('[data-menu-id]').forEach((button, at) => { button.tabIndex = at ? -1 : 0; });   // (one Tab stop for the whole bar)
    },
    /** A command by its id: [id, label key, keys, run, needs, hint key], from the menus' COMMANDS or the few extra ones (find, pin, timeline). */
    commandById(id) {
      return this.extraCommands()[id] || COMMANDS.find(command => command[0] === id) || MENU_ONLY.find(command => command[0] === id);
    },
    /** The few commands that are in no table but the menus and Find an action: find, pin the docks, focus mode, timeline, full screen. */
    extraCommands() {
      return {
        find: ['find', 'cmd.find', 'Ctrl+K', () => this.openPalette()],
        'pin-left': ['pin-left', 'cmd.pinLeft', '', () => this.pin('left')],
        'pin-right': ['pin-right', 'cmd.pinRight', '', () => this.pin('right')],
        focus: ['focus', 'cmd.focus', 'Ctrl+Shift+F', () => editorFocus.toggle()],
        timeline: ['timeline', 'cmd.timeline', 'T', () => editorTimeline.toggle()],
        fullscreen: ['fullscreen', 'cmd.fullscreen', 'F11', () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen ? document.documentElement.requestFullscreen() : Promise.resolve(showToast(ui('toast.noFullscreen')))).catch(() => {})],
      };
    },
    /** The label of a row that names what it does now (Place freely or Back into the layout, Lock or Unlock), or '' for any other row. */
    liveLabel(id) {
      const element = editorCanvas.selected;
      if ((id === 'slide-skip' || id === 'slide-backup') && editor.pickedSlides()) return id === 'slide-skip' ? (editor.selected && editor.selected.hasAttribute('data-skip') ? 'editor.menuShowPicked' : 'editor.menuHidePicked') : 'editor.menuBackupPicked';   // (several slides picked: the row says how many it takes)
      if (id !== 'free' && id !== 'lock') return '';
      if (id === 'free' && editorTools.group.length > 1 && editorCanvas.groupLayoutMembers().length) return 'editor.menuFreeAll';   // (several picked: it places all of them)
      if (!element) return id === 'free' ? 'editor.menuFree' : 'editor.menuLock';
      return id === 'free' ? (editorCanvas.isFree(element) ? 'editor.menuFixed' : 'editor.menuFree') : (editorLayers.isLocked(element) ? 'editor.menuUnlock' : 'editor.menuLock');
    },
    /** A switch's state (✓ in the menu), or undefined for an action. */
    checked(id) {
      return { 'menu-mode': menuMode.isFull(), tips: this.tipsShown(), timeline: editorTimeline.open, 'notes-pane': editorNotesPane.open, grid: editorLayers.grid, snap: editorLayers.snapping, 'pin-left': this.layout.left, 'pin-right': this.layout.right, fullscreen: !!document.fullscreenElement, focus: editorFocus.isOn(), 'view-form': editorForm.on, 'view-outline': editorOutline.on }[id];
    },
    /** One row of a menu (the MENUS table): '-' a line, { heading: key } a heading, [key, rows] a submenu that folds open under its row, else a command id. */
    menuRowHtml(row) {
      if (row === '-') return '<hr>';
      if (row.heading) {   // (a heading with a note: one small grey line says what its greyed rows wait for, instead of a tooltip on each)
        const why = row.note ? this.blockedReason(row.note) : '';
        if (this.aiRows) this.aiRows.note = row.note || '';   // (round 255: a greyed AI row under another heading says its own reason)
        return '<p class="editor-menu-heading" role="presentation">' + escapeHtml(ui(row.heading)) + '</p>' + (why ? '<p class="editor-menu-note" role="presentation">' + escapeHtml(ui(row.note === 'text' ? 'menu.noteSelectText' : 'menu.noteSelectElement')) + '</p>' : '');
      }
      if (Array.isArray(row)) {
        const outer = this.wholeSub;
        this.wholeSub = outer || menuMode.shows(this.drawingMenu, row[0]);   // (Simple: a listed submenu shows whole; another only its rows the file uses)
        const rows = menuRowsHtml(row[1], inner => this.menuRowHtml(inner));
        this.wholeSub = outer;
        return rows ? '<div class="menu-sub"><button role="menuitem" class="menu-sub-head" aria-haspopup="true" aria-expanded="false">' + uiIcon(SUBMENU_ICONS[row[0]] || 'chevron') + '<span class="menu-label">' + escapeHtml(ui(row[0] === 'menu.subAlign' && editorTools.group.filter(item => item.isConnected).length < 2 ? 'menu.subAlignSlide' : row[0])) + '</span>' + uiIcon('chevron') + '</button>' +
          '<div class="menu-sub-rows" role="group" hidden>' + rows + '</div></div>' : '';
      }
      const command = this.commandById(row);
      if (!command || this.isLeftOut(row)) return '';
      if (!(this.wholeSub || menuMode.shows(this.drawingMenu, row))) { this.hiddenRows++; return ''; }   // (Simple menus: counted, so the menu can say more exists)
      const [, label, keys, , needs, hint] = command, short = this.liveLabel(row) || MENU_SHORT_LABELS[row] || label;   // (short: the row's own word; the full sentence is its tooltip)   // (hint: a key for what the label leaves out, as a tooltip and aria-description)
      const reason = this.blockedReason(needs);
      const state = this.checked(row), line = hint && MENU_HINT_LINES.includes(row);   // (a copy's hint says who it is for: a second line, not a tooltip)
      const own = !reason ? '' : this.aiRows ? (needs !== this.aiRows.note ? ui(needs === 'text' ? 'menu.noteSelectText' : needs === 'image' ? 'menu.noteSelectImage' : 'menu.noteSelectElement') : '') : this.drawingMenu === 'animate' ? (needs === 'element' && !editorCanvas.selected ? ui('menu.noteAnimateElement') : reason.charAt(0).toUpperCase() + reason.slice(1)) : '';   // (round 255: the AI menu: a greyed row the heading's note does not cover says why on a second line; round 290: so does a greyed row of the Animate menu)
      const described = own && hint ? own.replace(/([^.!?])$/, '$1.') + ' ' + ui(hint) : own || (hint ? ui(hint) : '');   // (one aria-description: why the row waits, then its hint)
      return '<button role="' + (state === undefined ? 'menuitem' : 'menuitemcheckbox') + '" data-command="' + row + '"' + (state !== undefined ? ' aria-checked="' + state + '"' : '') + (reason ? ' aria-disabled="true" title="' + escapeHtml(own || reason) + '"' : hint && !line ? ' title="' + escapeHtml(ui(hint)) + '"' : short !== label ? ' title="' + escapeHtml(ui(label)) + '"' : '') + (described ? ' aria-description="' + escapeHtml(described) + '"' : '') + '>' +
        (this.aiRows && AI_ROW_ICONS[row] ? uiIcon(AI_ROW_ICONS[row]) : COMMAND_ICONS[row] && !this.aiRows ? uiIcon(COMMAND_ICONS[row]) : '<span class="menu-check">' + (state ? '✓' : '') + '</span>') + '<span class="menu-label">' + escapeHtml(ui(short, { count: (editor.pickedSlides() || []).length })) + this.netBadgeOf(row) +
        (line ? '<small class="menu-hint" aria-hidden="true">' + escapeHtml(ui(hint)) + '</small>' : own ? '<small class="menu-hint" aria-hidden="true">' + escapeHtml(own) + '</small>' : '') + '</span><kbd>' + escapeHtml(keyWords(keys || '')) + '</kbd></button>';
    },
    /** The "More…" row at the foot of a Simple menu that left rows out: it shows all menus (the View menu has its own row for that). */
    moreRowHtml(id) {
      if (!this.hiddenRows || id === 'view' || menuMode.isFull()) return '';
      return '<hr><button role="menuitem" data-command="menu-mode" data-more title="' + escapeHtml(ui('menu.moreTitle')) + '">' + uiIcon('chevron') + '<span class="menu-label">' + escapeHtml(ui('menu.more')) + '</span><kbd></kbd></button>';
    },
    /** The Internet mark at the end of a row's label; in the AI menu none: it only notes that some row needs it. */
    netBadgeOf(row) {
      const kind = typeof COMMAND_INTERNET[row] === 'function' ? COMMAND_INTERNET[row]() : COMMAND_INTERNET[row];
      if (this.aiRows) { this.aiRows.rows++; if (kind === 'always' || kind === 'first') this.aiRows.net = true; return ''; }   // (round 289: the rows are counted, so a menu of one row says it of that row)
      return internetBadge(kind, true);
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
      if (open) {   // (as many rows of the opened submenu as fit come into view, the row you pressed staying in view; the rest scrolls by hand)
        const box = menu.getBoundingClientRect(), rows = head.nextElementSibling.querySelectorAll('button'), last = rows[rows.length - 1];
        if (last) {
          const wanted = Math.max(0, last.getBoundingClientRect().bottom - box.bottom + 8), room = Math.max(0, head.getBoundingClientRect().top - box.top - 4);
          menu.scrollTop += Math.min(wanted, room);
        }
      }
    },
    /** The rows of the open menu the keyboard can reach: commands and submenu heads, not those inside a folded submenu. */
    menuRows() { return Array.from(this.menu.box.querySelectorAll('[data-command], .menu-sub-head')).filter(row => !row.closest('[hidden]')); },
    /** A menu in two columns: each section (from a heading or a line to the next) goes in a box of its own, so no column cuts one in two. */
    groupMenuSections(box) {
      let group = null;
      Array.from(box.children).forEach(child => {
        if (!group || child.matches('.editor-menu-heading, hr')) { group = document.createElement('div'); group.setAttribute('role', 'presentation'); box.insertBefore(group, child); }
        group.appendChild(child);
      });
    },
    /** Opens the menu `id` of the menu bar under its button. */
    openMenu(id) {
      this.closeMenu();
      editorHelp.closeNew();   // (the What's new card makes room for a menu)
      const entry = MENUS.find(menu => menu[0] === id);
      const button = editor.element.querySelector('.editor-menubar [data-menu-id="' + id + '"]');
      if (!entry || !button) return;
      const box = document.createElement('div');
      box.className = 'editor-menu editor-menubar-menu';
      box.setAttribute('role', 'menu');
      box.setAttribute('aria-labelledby', button.id);   // (the menu is named after its button: File, Edit, …)
      const sheet = this.menuSheetKind();
      const back = sheet === 'back' ? '<button type="button" role="menuitem" class="menu-sheet-back"><span aria-hidden="true">\u2039</span> ' + escapeHtml(ui(entry[1])) + '</button>' : '';   // (the phone's Menu sheet: a header row that goes back to the list of menus)
      const title = sheet === 'title' ? '<span class="menu-sheet-title">' + escapeHtml(ui(entry[1])) + '</span>' : '';   // (a sheet under the menu bar's own menus: its name on top, nothing to go back to)
      const head = sheet ? '<div class="menu-sheet-head" role="presentation">' + back + title + '<button type="button" role="menuitem" class="close-x menu-sheet-close" aria-label="' + escapeHtml(ui('editor.closeButton')) + '"></button></div>' : '';   // (a sheet at every size: its name and a close)
      this.aiRows = id === 'ai' ? { net: false, rows: 0 } : null;   // (the AI menu: no star and no globe on every row; one note line says it once)
      this.drawingMenu = id;   // (Simple menus: menuMode.shows filters the rows of this menu)
      this.hiddenRows = 0;
      const rowsHtml = menuRowsHtml(entry[2], row => this.menuRowHtml(row)) + this.moreRowHtml(id);
      this.drawingMenu = null;
      const aiNote = this.aiRows && this.aiRows.net ? '<p class="editor-menu-note is-top" role="presentation">' + escapeHtml(ui(this.aiRows.rows > 1 ? 'menu.aiNetNote' : 'menu.aiNetNoteOne')) + '</p>' : '';   // (round 289: "Some of these" only over more than one row)
      this.aiRows = null;
      box.innerHTML = head + aiNote + rowsHtml;
      editor.element.appendChild(box);
      const place = button.getBoundingClientRect();
      // taller than the room under its button: two columns side by side (all of Insert at a glance, no long scroll)
      if (box.scrollHeight > window.innerHeight - place.bottom - 16 && window.innerWidth >= 560) { box.classList.add('is-columns'); this.groupMenuSections(box); }
      box.style.left = Math.min(place.left, window.innerWidth - box.offsetWidth - 8) + 'px';
      box.style.top = place.bottom + 2 + 'px';
      fitMenuOnScreen(box, true);   // (a long menu scrolls, under its button)
      editorTouch.makeWayFor(box);   // (the slide drawer closes only when the menu lies over it)
      button.setAttribute('aria-expanded', 'true');
      button.classList.add('is-open');
      editor.element.classList.add('has-menu-open');
      box.addEventListener('click', event => {
        if (event.target.closest('.menu-sheet-back')) { this.closeMenu(); editorTouch.openMore(); return; }
        if (event.target.closest('.menu-sheet-close')) { this.closeMenu(); return; }
        const head = event.target.closest('.menu-sub-head'), item = event.target.closest('[data-command]');
        if (head) this.toggleSubmenu(head); else if (item) this.runFromMenu(item);
      });
      box.addEventListener('keydown', event => this.onMenuKey(event));
      this.menuOutside = event => { if (!box.contains(event.target) && !event.target.closest('.editor-menubar')) this.closeMenu(); };
      document.addEventListener('pointerdown', this.menuOutside, true);
      this.menu = { id, box, button, sheet };
      return box;
    },
    /** How a menu of the bar shows now: 'back' (a sheet opened from the Menu sheet: "‹ File" goes back), 'title' (a sheet under the bar's own button), '' (a dropdown). */
    menuSheetKind() {
      const classes = editor.element.classList;
      return classes.contains('hides-menubar') ? 'back' : classes.contains('is-compact') ? 'title' : '';
    },
    /** Closes the open menu (with a fade); `focusButton`: the keyboard goes back to its button. False when none was open. */
    closeMenu(focusButton) {
      if (!this.menu) return false;
      const { box, button } = this.menu;
      fadeOut(box);
      button.setAttribute('aria-expanded', 'false');
      button.classList.remove('is-open');
      if (editor.element) editor.element.classList.remove('has-menu-open');
      document.removeEventListener('pointerdown', this.menuOutside, true);
      this.menu = null;
      if (focusButton) button.focus();
      return true;
    },
    /** Runs the command of a menu row (a greyed one says why instead). */
    runFromMenu(item) {
      if (item.getAttribute('aria-disabled') === 'true') { showToast(item.title); return; }
      const id = item.dataset.command;
      focusReturn.origin = this.menu ? this.menu.button : null;   // (a window the command opens gives the keyboard back to this button)
      if (/^insert-/.test(id)) smartPlace.remember(item);   // (round 249: the new block's ghost flies from this row)
      const again = item.hasAttribute('data-more') && this.menu ? this.menu.id : '';   // (More…: the same menu opens again with every row)
      this.closeMenu();
      if (again) menuMode.showAll(); else this.runCommand(id);   // (More…: every row for this session only; the Menus command and Settings keep the lasting choice)
      if (again) this.openMenu(again);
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
      if (first && first.getClientRects().length) first.focus();
      else if (editor.element.querySelector('.editor-more-button')) { editorTouch.openMore(); announce(ui('editor.menubar'), true); }   // (a hidden bar: the ⋯ menu is the menu)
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
      } else if (event.key === 'Escape') { event.preventDefault(); if (this.menu) this.closeMenu(true); else editor.focusRegion(0, true); }   // first the open menu, then back to the slide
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
      if (!editor.element.querySelector('.editor-dialog').hidden) {   // (an open window: no command closes or covers it, and F5 does not reload the page)
        if (!['F5', 'F7', 'F10'].includes(event.key)) return false;
        event.preventDefault();
        return true;
      }
      if (event.key === 'F10' && !ctrl && !event.shiftKey) { event.preventDefault(); this.focusMenubar(); return true; }   // (Shift+F10: the right-click menu)
      if (event.key === 'F7' && !ctrl && !event.altKey) { event.preventDefault(); if (this.spell) this.spellStep(event.shiftKey ? -1 : 1); else this.startSpelling(); return true; }   // spelling, as in Word and PowerPoint (again: the next text)
      if (event.key === 'Escape' && this.spell) { event.preventDefault(); this.stopSpelling(); return true; }
      if (ctrl && event.altKey && !event.shiftKey && event.key.toLowerCase() === 'n' && !(event.getModifierState && event.getModifierState('AltGraph'))) { event.preventDefault(); editorNotesPane.toggle(undefined, true); return true; }   // (round 250: the notes under the slide; never AltGr, which types letters)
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
      const slideKey = ctrl && !event.altKey && ((!event.shiftKey && event.key.toLowerCase() === 'm') || (event.shiftKey && event.key.toLowerCase() === 'd'));
      if (typing && slideKey && editor.element.querySelector('.editor-dialog').hidden && document.activeElement.isContentEditable && editor.element.contains(document.activeElement)) {   // (round 286: Ctrl+M and Ctrl+Shift+D also while typing in a slide text: the words go in as their own step first)
        event.preventDefault();
        runSafely('outline view', () => editorOutline.commit());   // (words typed in the Outline view are written first)
        editorCanvas.finishTyping();
        document.activeElement.blur();
        this.runCommand(event.shiftKey ? 'duplicate-slide' : 'add-slide');
        return true;
      }
      if (typing) return false;
      if (!editor.element.querySelector('.editor-dialog').hidden) return false;   // (round 250: an open window keeps T, Ctrl+M, Ctrl+Shift+D, Ctrl+B and Ctrl+G from the slide behind it)
      const menuOpen = (editorTools.menu && !editorTools.menu.hidden) || !!editorLayers.historyList;   // (those take every key themselves)
      if (!ctrl && !event.altKey && !event.shiftKey && !menuOpen && event.key.toLowerCase() === 't' && !this.isLeftOut('timeline')) { event.preventDefault(); editorTimeline.toggle(); return true; }   // the animation panel
      if (ctrl && !event.shiftKey && !event.altKey && event.key.toLowerCase() === 'm') { event.preventDefault(); this.runCommand('add-slide'); return true; }
      if (ctrl && event.shiftKey && !event.altKey && event.key.toLowerCase() === 'd') { event.preventDefault(); this.runCommand('duplicate-slide'); return true; }
      if (ctrl && !event.shiftKey && !event.altKey && event.key.toLowerCase() === 'b' && editorCanvas.selected && !this.blockedReason('text')) { event.preventDefault(); this.runCommand('bold'); return true; }   // (a text selected, not typed in: the whole text bold, as Format › Bold says)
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

