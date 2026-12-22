//@ Section 19: editorTools methods for the right-click menu on the slide and the Find and replace button.
//@ inside: const editorTools = { ... } (from 19-tools-groups; the object ends here)
//@ uses: slideChapters, editor, ui, SHAPES, uiIcon, COMMAND_ICONS, escapeHtml, editorCanvas, editorLayers, editorCommands, editorTouch, aiWriting, placeMenuAt, CLIPBOARD_MARK, FREE_TEXTS, runSafely, showToast, editorFind, editorTalkView (from 17-editor-core-editor, 17-editor-core, 04-texts, 19-tools-animations, 03b-icons, 20c-editor-commands-2, 03-helpers, 18-editor-canvas, 20-editor-extras, 20c-commands-menus, 17-editor-ai-writing, 03c-interface, 20-editor-find, 20f-editor-touch-start, 17-editor-routes-view)
//@ where: editor-only
    /* ---- Right-click menu on the slide ---- */
    /** The one box of the right-click menus, looking like the menus of the menu bar. */
    contextMenu() {
      const menu = this.menu || (this.menu = Object.assign(document.createElement('div'), { className: 'editor-menu editor-menubar-menu is-context' }));
      menu.setAttribute('role', 'menu');
      this.menuReturn = null;   // (a menu that knows where the keyboard came from sets it after this: openSlideMenu)
      return menu;
    },
    /** One row of a right-click menu: its icon (or a drawn shape), the name and its key, if the text ends in one in brackets, in a <kbd>. */
    menuItemHtml(action, label, enabled) {
      const [, name, keys] = /^(.*?) \(((?:Ctrl|Del|Alt)[^)]*|F\d+|[←→])\)$/.exec(ui(label)) || [, ui(label), ''];
      const kind = action.startsWith('here-') ? action.slice(5) : '';
      const icons = { front: 'toFront', back: 'toBack', animations: 'animations', layers: 'layers', crop: 'image', 'edit-data': 'table', 'here-textbox': 'type', 'here-label': 'text', 'here-note': 'file', 'here-icon': 'diamond' };
      const icon = SHAPES[kind] ? '<svg class="ic is-shape" viewBox="0 0 100 100" aria-hidden="true" focusable="false">' + SHAPES[kind] + '</svg>' : uiIcon(icons[action] || COMMAND_ICONS[action] || 'square');
      return '<button role="menuitem" data-menu="' + action + '"' + (enabled === false ? ' disabled' : '') + '>' + icon + '<span class="menu-label">' + escapeHtml(name) + '</span><kbd>' + escapeHtml(keys) + '</kbd></button>';
    },
    /** Opens the right-click menu for what is under the pointer (or the selection, from the keyboard). */
    openMenu(event) {
      if (!editorCanvas.scene || !editorCanvas.scene.contains(event.target)) return;
      // the text that had the keyboard before this right-click (a right-click focuses the text first); from the keyboard (menu key, Shift+F10): the text that has it now
      const fromPointer = Date.now() - (this.pointerDownAt || 0) < 2000;   // on Windows the menu event comes at the button's release
      const typing = fromPointer ? this.focusBeforePointer : document.activeElement;
      this.pointerDownAt = 0;
      if (typing && typing.isContentEditable && typing.contains(event.target) && !typing.closest('table.data-table')) return;   // in the text you type: spelling suggestions, paste text (a table cell: the row and column menu)
      event.preventDefault();
      if (this.playStep >= 0) { this.stopPlaying(); return; }
      if (editorCanvas.isEmptySpot(event.target)) { this.openAddHereMenu(event, fromPointer); return; }
      const block = editorCanvas.blockOf(event.target);
      if (!block) return;
      if (!this.group.includes(block)) { this.group = []; this.drawGroup(); if (block !== editorCanvas.selected) editorCanvas.selectElement(block); }
      const free = editorCanvas.isFree(block), locked = editorLayers.isLocked(block);
      const item = (action, label, enabled) => this.menuItemHtml(action, label, enabled);
      const menu = this.contextMenu(), dataHost = editorCanvas.dataOf(event.target);
      this.menuData = dataHost;
      menu.innerHTML = item('cut', 'editor.menuCut') + item('copy', 'editor.menuCopy') + item('paste', 'editor.menuPaste', !!this.clipboardItem()) +
        item('duplicate', 'editor.menuDuplicate') + item('delete', 'editor.menuDelete') + '<hr>' +
        (this.group.length > 1 ? item('group-make', 'editor.groupMake') + editorCommands.menuRowHtml(['menu.subAlign', ['line-up-left', 'line-up-centre', 'line-up-right', 'line-up-top', 'line-up-middle', 'line-up-bottom']]) + '<hr>' : '') +
        (block.closest('[data-group]') ? item('group-break', 'cmd.ungroup') + '<hr>' : '') +
        (block.closest('table.data-table') ? item('table-add-row', 'editor.tableAddRow') + item('table-add-column', 'editor.tableAddColumn') + item('table-remove-row', 'editor.tableRemoveRow') + item('table-remove-column', 'editor.tableRemoveColumn') + '<hr>' : '') +
        item('select-like', 'editor.menuSelectLike', editorCanvas.isFree(block) && !block.parentElement.closest('.is-free')) + item('parent', 'editor.menuParent', block.parentElement !== editorCanvas.scene) + item('free', this.group.length > 1 && editorCanvas.groupLayoutMembers().length ? 'editor.menuFreeAll' : free ? 'editor.menuFixed' : 'editor.menuFree', !locked && !(free && this.group.length < 2 && block.closest('[data-group]'))) +
        (free ? item('front', 'editor.menuFront') + item('back', 'editor.menuBack') : '') + '<hr>' +
        item('copy-style', 'editor.menuCopyStyle') + item('paste-style', 'editor.menuPasteStyle', !!editorLayers.copiedStyle) + item('lock', locked ? 'editor.menuUnlock' : 'editor.menuLock') + '<hr>' +
        (dataHost ? item('edit-data', 'editor.menuEditData') : '') + item('animations', 'editor.menuAnimations') + item('layers', 'editor.menuLayers') + '<hr>' + item('comment', 'editor.menuComment') +
        (editorCanvas.kindOf(block) === 'image' ? item('crop', 'editor.menuCrop') : '') + aiWriting.contextRowsHtml();
      editor.element.appendChild(menu);
      menu.hidden = false;
      placeMenuAt(menu, event.clientX, event.clientY);
      const first = menu.querySelector('button:not([disabled])');
      if (first) focusMenuRow(first);
    },
    /** Copy from the menu: the system clipboard gets the same marker as with Ctrl+C, so a later Ctrl+V pastes
        this element and not whatever was copied before in another app. */
    markSystemClipboard(label) {
      const item = this.clipboardItem();
      const text = CLIPBOARD_MARK + (label || (item && item.label) || '');
      const helper = document.createElement('textarea');   // a copy command needs a selection: a hidden field with the marker
      helper.value = text;
      helper.setAttribute('readonly', '');
      helper.style.cssText = 'position: fixed; left: -9999px; top: 0; opacity: 0;';
      editor.element.appendChild(helper);
      helper.select();
      try { document.execCommand('copy'); } catch (e) { /* the clipboard cannot be written here */ }
      helper.remove();
    },
    /** Keys while the menu is open: arrows, Home and End move through it, Esc and Tab close it, Enter and Space
        press the button; nothing reaches the slide. True when the menu was open. */
    onMenuKey(event) {
      if (!this.menu || this.menu.hidden) return false;
      const items = Array.from(this.menu.querySelectorAll('button:not([disabled])')).filter(button => !button.closest('[hidden]'));   // (not the rows of a folded submenu)
      const index = items.indexOf(document.activeElement);
      if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
        event.preventDefault();
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1 : (index + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
        if (items[next]) items[next].focus();
      } else if (event.key === 'Enter' || event.key === ' ') {
        // the focused button does it (its click)
      } else {
        event.preventDefault();
        this.closeMenu();
      }
      return true;
    },
    /** True when the menu was open. */
    closeMenu() {
      if (!this.menu || this.menu.hidden) return false;
      const hadFocus = this.menu.contains(document.activeElement);
      this.menu.hidden = true;
      const back = this.menuReturn;
      this.menuReturn = null;
      if (hadFocus && !(back && back())) editor.focusRegion(0, true);   // (the keyboard goes back where the menu came from (a slide's menu: the slide in the list, round 254), else it stays on the slide)
      return true;
    },
    /** Right-click on an empty spot: a text box or shape there, or paste. */
    openAddHereMenu(event, fromPointer) {
      this.group = []; this.drawGroup();
      editorCanvas.selectElement(null);
      this.menuPoint = fromPointer ? editorCanvas.stagePoint(event) : null;   // from the keyboard: in the middle
      const menu = this.contextMenu();
      const item = (action, label, enabled) => this.menuItemHtml(action, label, enabled);
      menu.innerHTML = '<p class="editor-menu-heading">' + escapeHtml(ui('editor.addHere')) + '</p>' +
        FREE_TEXTS.concat(Object.keys(SHAPES)).map(kind => item('here-' + kind, 'editor.block' + kind.replace(/^./, c => c.toUpperCase()))).join('') + '<hr>' +
        item('paste', 'editor.menuPaste', !!this.clipboardItem()) + item('select-all', 'editor.menuSelectAll');
      editor.element.appendChild(menu);
      menu.hidden = false;
      placeMenuAt(menu, event.clientX, event.clientY);
      const first = menu.querySelector('button:not([disabled])');
      if (first) focusMenuRow(first);
    },
    /** Runs the right-click menu's choice `action`. */
    runMenu(action) {
      this.closeMenu();
      if (action.startsWith('here-')) { runSafely('editor menu: ' + action, () => editorCanvas.insertBlock(action.slice(5), this.menuPoint)); return; }
      if (/^route-\d+$/.test(action)) { runSafely('editor menu: ' + action, () => editorTalkView.toggleSlides(Number(action.slice(6)))); return; }   // (round 304: a slide menu's Versions row)
      const element = editorCanvas.selected;
      const actions = {
        copy: () => { this.copy(false); this.markSystemClipboard(this.lastCopyLabel); }, cut: () => { this.copy(true); this.markSystemClipboard(this.lastCopyLabel); },
        paste: () => this.paste(),
        duplicate: () => editorCanvas.runAction('duplicate'),
        delete: () => (this.group.length > 1 ? this.deleteGroup() : editorCanvas.runAction('delete')),
        parent: () => editorCanvas.runAction('parent'),
        'select-all': () => this.selectAll(), 'select-like': () => { if (element) this.selectAll(element); },
        free: () => { if (this.group.length > 1) { this.freeSelection(); return; } if (element && !editorLayers.refuses([element])) { const freeing = !editorCanvas.isFree(element); if (!freeing && element.closest('[data-group]')) return; editorCanvas.change(() => editorCanvas.setFree(element, freeing), { rerender: true }); if (freeing && element.parentElement !== editorCanvas.scene) showToast(ui('editor.freeLeavesLayout')); } },
        front: () => this.runAction('to-front'), back: () => this.runAction('to-back'),
        'edit-data': () => { if (this.menuData) editorCanvas.openNumbers(this.menuData); },
        animations: () => { editor.panelTab = 'animations'; editor.renderPanel(); },
        layers: () => { editor.panelTab = 'layers'; editor.renderPanel(); },
        comment: () => this.openComment(element),
        crop: () => this.runAction('crop-image'),
        'copy-style': () => editorLayers.copyStyle(), 'paste-style': () => editorLayers.pasteStyle(),
        'duplicate-slide': () => editor.duplicateSlide(), 'delete-slide': () => editor.deleteSlide(), 'duplicate-glide': () => editor.withCommandLabel('duplicate-glide', () => editor.duplicateSlide(true)),
        'slide-up': () => editor.withCommandLabel('slide-up', () => editor.moveSelectedBy(-1)), 'slide-down': () => editor.withCommandLabel('slide-down', () => editor.moveSelectedBy(1)), overview: () => editorLayers.openOverview(),   // (round 253: the slide list's ⋯ holds what its row of icons held)
        'add-slide': () => editor.openTemplateDialog(), 'change-layout': () => editor.openTemplateDialog(true), 'slide-move-to': () => editorTouch.openMoveTo(),   // (the slide list's right-click menu: the slide is the open one)
        'skip-slide': () => { editor.edit(() => editor.selected.toggleAttribute('data-skip'), { node: editor.selected }); editor.renderAll(); },
        'chapter-fold': () => { const at = editor.modelScenes().indexOf(editor.selected), line = editor.element.querySelector('.editor-slide-list').children[at]; slideChapters.fold(at, !!line && line.classList.contains('is-folded')); },   // (round 254)
        'chapter-rename': () => slideChapters.rename(editor.modelScenes().indexOf(editor.selected)),
        'chapter-start': () => slideChapters.startHere(editor.modelScenes().indexOf(editor.selected)),   // (round 256: Start a new chapter here)
        'group-make': () => this.groupSelection(), 'group-break': () => this.ungroupSelection(),
        'table-add-row': () => editorCanvas.editTable('add-row'), 'table-add-column': () => editorCanvas.editTable('add-column'),
        'table-remove-row': () => editorCanvas.editTable('remove-row'), 'table-remove-column': () => editorCanvas.editTable('remove-column'),
        lock: () => { if (element) editorLayers.toggleLockKey(element); },   // (inside a locked container: the container is unlocked, as Ctrl+Alt+L does)
      };
      if (actions[action]) runSafely('editor menu: ' + action, actions[action]);
    },

    /* ---- Find and replace (Presentation tab: one button; the bar is editorFind, section 20) ---- */
    findReplaceHtml() {
      return '<h4 data-ui="editor.sectionFind"></h4><div class="editor-buttons"><button data-action="find-open" data-ui="editor.findOpen"></button></div>';
    },
  };
