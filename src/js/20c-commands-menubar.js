//@ Section 20c: editorCommands methods for the menu bar (menus, submenus, their keys), spelling, docks, status bar.
//@ inside: const editorCommands = { ... } (from 20c-commands-menus)
//@ uses: editor, editorCanvas, deck, escapeHtml, state, scenes, editorTouch, editorTools, showToast, toastCentre, internetBadge, COMMAND_INTERNET, setPlainText, menuRowsHtml, MENUS, MENU_SHORT_LABELS, editorLayers (from 17-editor-core, 18-editor-canvas, 02-state, 03-helpers, 20f-editor-touch, 19-tools-animations-2, 03c-interface, 20c-commands-menus, 20c-editor-commands, 20c-commands-menu-table)
//@ where: editor-only
    /* ======== MENU BAR ======== */

    /** The menu bar's buttons: the menus of MENUS that show (a menu's 4th item, a function, may hide it; null: not known yet, so hidden); drawn again only when that changes. */
    drawMenubar() {
      const bar = editor.element.querySelector('.editor-menubar');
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
        fullscreen: ['fullscreen', 'cmd.fullscreen', 'F11', () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {})],
      };
    },
    /** The label of a row that names what it does now (Place freely or Back into the layout, Lock or Unlock), or '' for any other row. */
    liveLabel(id) {
      const element = editorCanvas.selected;
      if (id !== 'free' && id !== 'lock') return '';
      if (!element) return id === 'free' ? 'editor.menuFree' : 'editor.menuLock';
      return id === 'free' ? (editorCanvas.isFree(element) ? 'editor.menuFixed' : 'editor.menuFree') : (editorLayers.isLocked(element) ? 'editor.menuUnlock' : 'editor.menuLock');
    },
    /** A switch's state (✓ in the menu), or undefined for an action. */
    checked(id) {
      return { tips: this.tipsShown(), timeline: editorTimeline.open, grid: editorLayers.grid, snap: editorLayers.snapping, 'pin-left': this.layout.left, 'pin-right': this.layout.right, fullscreen: !!document.fullscreenElement, focus: editorFocus.isOn(), 'view-form': editorForm.on, 'view-outline': editorOutline.on }[id];
    },
    /** One row of a menu (the MENUS table): '-' a line, { heading: key } a heading, [key, rows] a submenu that folds open under its row, else a command id. */
    menuRowHtml(row) {
      if (row === '-') return '<hr>';
      if (row.heading) {   // (a heading with a note: one small grey line says what its greyed rows wait for, instead of a tooltip on each)
        const why = row.note ? this.blockedReason(row.note) : '';
        return '<p class="editor-menu-heading" role="presentation">' + escapeHtml(ui(row.heading)) + '</p>' + (why ? '<p class="editor-menu-note" role="presentation">' + escapeHtml(ui(row.note === 'text' ? 'menu.noteSelectText' : 'menu.noteSelectElement')) + '</p>' : '');
      }
      if (Array.isArray(row)) {
        const rows = menuRowsHtml(row[1], inner => this.menuRowHtml(inner));
        return rows ? '<div class="menu-sub"><button role="menuitem" class="menu-sub-head" aria-haspopup="true" aria-expanded="false">' + uiIcon(SUBMENU_ICONS[row[0]] || 'chevron') + '<span class="menu-label">' + escapeHtml(ui(row[0] === 'menu.subAlign' && editorTools.group.filter(item => item.isConnected).length < 2 ? 'menu.subAlignSlide' : row[0])) + '</span>' + uiIcon('chevron') + '</button>' +
          '<div class="menu-sub-rows" role="group" hidden>' + rows + '</div></div>' : '';
      }
      const command = this.commandById(row);
      if (!command || this.isLeftOut(row)) return '';
      const [, label, keys, , needs, hint] = command, short = this.liveLabel(row) || MENU_SHORT_LABELS[row] || label;   // (short: the row's own word; the full sentence is its tooltip)   // (hint: a key for what the label leaves out, as a tooltip and aria-description)
      const reason = this.blockedReason(needs);
      const state = this.checked(row), line = hint && MENU_HINT_LINES.includes(row);   // (a copy's hint says who it is for: a second line, not a tooltip)
      return '<button role="' + (state === undefined ? 'menuitem' : 'menuitemcheckbox') + '" data-command="' + row + '"' + (state !== undefined ? ' aria-checked="' + state + '"' : '') + (reason ? ' aria-disabled="true" title="' + escapeHtml(reason) + '"' : hint && !line ? ' title="' + escapeHtml(ui(hint)) + '"' : short !== label ? ' title="' + escapeHtml(ui(label)) + '"' : '') + (hint ? ' aria-description="' + escapeHtml(ui(hint)) + '"' : '') + '>' +
        (COMMAND_ICONS[row] && !this.aiRows ? uiIcon(COMMAND_ICONS[row]) : '<span class="menu-check">' + (state ? '✓' : '') + '</span>') + '<span class="menu-label">' + escapeHtml(ui(short)) + this.netBadgeOf(row) +
        (line ? '<small class="menu-hint" aria-hidden="true">' + escapeHtml(ui(hint)) + '</small>' : '') + '</span><kbd>' + escapeHtml(keyWords(keys || '')) + '</kbd></button>';
    },
    /** The Internet mark at the end of a row's label; in the AI menu none: it only notes that some row needs it. */
    netBadgeOf(row) {
      const kind = typeof COMMAND_INTERNET[row] === 'function' ? COMMAND_INTERNET[row]() : COMMAND_INTERNET[row];
      if (this.aiRows) { if (kind === 'always' || kind === 'first') this.aiRows.net = true; return ''; }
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
      this.aiRows = id === 'ai' ? { net: false } : null;   // (the AI menu: no star and no globe on every row; one note line says it once)
      const rowsHtml = menuRowsHtml(entry[2], row => this.menuRowHtml(row));
      const aiNote = this.aiRows && this.aiRows.net ? '<p class="editor-menu-note is-top" role="presentation">' + escapeHtml(ui('menu.aiNetNote')) + '</p>' : '';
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
        applyInterfaceTexts(bar);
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
      const element = editor.element, had = document.activeElement;
      const focused = had && had !== document.body && element.contains(had) ? had : null;   // (a part the new layout hides drops the keyboard: given back below)
      // (pinned, but the window is too narrow for it now: folded to its tab, without changing the choice)
      const docks = defaultDocks(window.innerWidth);
      ['left', 'right'].forEach(side => { if (!(side in this.chosen)) this.layout[side] = docks[side]; });   // (a side nobody pinned by hand follows the window width, also after a resize)
      const drawers = editorTouch.update();   // tablets and phones (20f): drawers instead of docks
      if (this.menu && this.menu.sheet !== this.menuSheetKind()) { const id = this.menu.id; this.closeMenu(); this.openMenu(id); }   // (a menu open while the window became a sheet's size, or back: drawn again as that, with its header and close)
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
        const mid = box.left + box.width / 2 + 'px';   // (messages are centred over the slide area: written on the messages, never on the deck, where it made the whole page lay out its styles again at every step of a resize)
        toastCentre.at = mid;
        deck.querySelectorAll(':scope > .toast').forEach(toast => toast.style.setProperty('--canvas-mid', mid));
        if (editorCanvas.stageElement) editorCanvas.refitIfResized();   // the slide gets the room (not again while the canvas area keeps its size)
        if (focused) requestAnimationFrame(() => this.keepFocus(focused));
      });
    },
    /** After a change of layout: the keyboard lost by `had` goes back to it, or to the button of the side it was in (Slides, Properties), or to the open slide in a list. */
    keepFocus(had) {
      const now = document.activeElement;
      if (now && now !== document.body && now !== document.documentElement) return;
      const usable = item => !!item && item.isConnected && !item.closest('[inert]') && (!item.checkVisibility || item.checkVisibility());
      const dock = had.closest('.editor-dock'), side = dock && dock.dataset.dock;
      const button = side ? editor.element.querySelector(side === 'left' ? '[data-action="touch-slides"]' : '[data-action="touch-panel"]') : null;
      const target = [had, button, editor.element.querySelector('.editor-slide-list > li.is-selected'), editor.element.querySelector('.editor-filmstrip [tabindex="0"]')].find(usable);
      if (target) target.focus({ preventScroll: true });
    },
    /** Pins or unpins the slide list (left) or the panel (right), remembered in this browser. */
    pin(side) {
      this.layout[side] = this.chosen[side] = !this.layout[side];
      try { localStorage.setItem(LAYOUT_KEY, JSON.stringify(this.chosen)); } catch (e) { /* not remembered */ }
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
    /** True when `target` is an element of the slide that a press would select (not the empty slide, and not the room beside it). */
    onSlideElement(target) { const scene = editorCanvas.scene; return !!(scene && target && scene.contains(target) && !editorCanvas.isEmptySpot(target)); },
    /** Closes the folded dock of `side` after a short pause, unless the pointer or an open menu is still on it. */
    closeDockSoon(side) {
      this.dockClose = this.dockClose || {};
      clearTimeout(this.dockClose[side]);
      this.dockClose[side] = setTimeout(() => {
        const dock = this.dockOf(side);
        if (dock && (dock.matches(':hover') || editor.element.querySelector('.editor-edge-tab[data-dock="' + side + '"]:hover') || document.querySelector('.editor-menu:not([hidden]):not(.editor-menubar-menu:not(.is-context))'))) return;   // back over it, or a menu of it is open
        if (side === 'right' && editorTouch.overlayOn && this.pointerAt && this.onSlideElement(document.elementFromPoint(this.pointerAt.x, this.pointerAt.y))) return;   // (the pointer went from the drawer onto an element of the slide: the drawer stays, to select it or to go on with the selected one; Esc, the edge tab or the empty slide close it)
        this.closeDock(side);
      }, CONFIG.editor.dockCloseMs);
    },

    /* ======== STATUS BAR ======== */

    /** The talk-time chip after the slide's words ("≈ 14:20 of 15:00", amber past the limit): only when the talk's minutes are set; a press opens Talk versions › Fit to a time slot. */
    updateTalkTime(element, slide) {
      const limit = parseInt(editor.model.getElementById('deck').getAttribute('data-talk-minutes'), 10) || 0;
      let chip = element.querySelector('.status-time');
      if (!limit) { if (chip) chip.hidden = true; return; }
      const used = editor.modelScenes().filter(scene => !scene.hasAttribute('data-backup') && !scene.hasAttribute('data-skip')).reduce((sum, scene) => sum + plannedSeconds(scene), 0);
      if (!chip) {
        chip = document.createElement('button');
        chip.className = 'status-time';
        chip.dataset.action = 'status-time';
        chip.title = ui('editor.statusTimeTooltip');
        if (slide) slide.after(chip); else element.querySelector('.editor-statusbar').prepend(chip);
      }
      chip.hidden = false;
      chip.classList.toggle('is-over', used > limit * 60);
      const text = ui('editor.statusTime', { used: formatMinutesSeconds(used), limit: limit + ':00' });
      if (chip.textContent !== text) chip.textContent = text;
    },
    /** A selected table or chart as "Table · 31 rows" or "Chart · 12 bars" (its cells go in the tooltip); null for anything else. */
    statusKindOf(element) {
      const isChart = element.matches('.chart');
      if (!isChart && !element.matches('table')) return null;
      const rows = Array.from(element.querySelectorAll('tr')), cells = rows.map(row => Array.from(row.cells).map(cell => cell.textContent.replace(/\s+/g, ' ').trim()).join(' ')).filter(Boolean);
      const head = rows[0] && rows[0].querySelector('th') && !rows[0].querySelector('td') ? 1 : 0;   // (a heading row is no row of data)
      const count = Math.max(0, rows.length - head), bars = /^(bar|hbar|stacked|hstacked)$/.test(element.getAttribute('data-chart') || 'bar');
      const noun = isChart ? (bars ? (count === 1 ? 'editor.statusBarOne' : 'editor.statusBars') : (count === 1 ? 'editor.statusValueOne' : 'editor.statusValues')) : (count === 1 ? 'editor.statusRowOne' : 'editor.statusRows');
      return { text: ui(isChart ? 'editor.statusChart' : 'editor.statusTable', { what: ui(noun, { count }) }), title: cells.join(' / ').slice(0, 300) };
    },
    /** The status bar: slide number, words and what is selected (its place and size). */
    updateStatus(typing) {   // `typing`: words were typed; whether they overflow the slide is looked at with the pause (drawSelection)
      const element = editor.element;
      if (!element) return;
      if (!typing && !this.overflowFrame) this.overflowFrame = requestAnimationFrame(() => { this.overflowFrame = 0; runSafely('overflow', () => this.checkOverflow()); });   // (looked at in the next frame, when the page is laid out anyway: a selection lays it out once less)
      const scenes = editor.modelScenes();
      const index = scenes.indexOf(editor.selected);
      const slide = element.querySelector('.status-slide');
      if (slide) {
        const html = index >= 0 ? '<b class="status-position">' + escapeHtml(ui('editor.statusSlide', { number: index + 1, count: scenes.length })) + '</b><span>' + escapeHtml(wordsText(wordCount(editor.selected))) + '</span>' : '';
        if (slide.dataset.html !== html) { slide.innerHTML = html; slide.dataset.html = html; }   // (written only when the words differ)
        if (!slide.dataset.wordsReady) {   // the words on all slides: counted when the pointer comes over it (its tooltip), not at every change
          slide.dataset.wordsReady = '1';
          slide.addEventListener('pointerenter', () => { slide.title = ui('editor.statusWordsAll', { count: editor.modelScenes().reduce((sum, scene) => sum + wordCount(scene), 0) }); });
        }
      }
      this.updateTalkTime(element, slide);
      const status = element.querySelector('.status-selection');
      const selected = editorCanvas.selected;
      if (!status) return;
      const show = text => setPlainText(status, text);   // (in place: X and Y change at every arrow press, and a replaced text restyles the whole editor)
      if (!selected || !editorCanvas.scene || !editorCanvas.scene.contains(selected)) { show(''); return; }
      const kind = this.statusKindOf(selected);   // (a table or a chart: its size, never its cells; the cells are in the tooltip)
      const name = kind ? kind.text : editorTools.labelOf(selected);
      if (status.title !== (kind ? kind.title : '')) status.title = kind ? kind.title : '';
      if (editorCanvas.isFree(selected)) {
        const value = key => Math.round(editorCanvas.freeValue(selected, key));
        const angle = Math.round(parseFloat(selected.style.rotate) || 0);
        show(name + ' · X ' + value('--x') + '  Y ' + value('--y') + '  ' + (value('--w') || Math.round(selected.offsetWidth)) + ' × ' + (value('--h') || Math.round(selected.offsetHeight)) + (angle ? '  ' + angle + '°' : ''));
      } else show(name);
    },

