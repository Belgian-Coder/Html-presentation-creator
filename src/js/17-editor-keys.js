//@ Section 17: editor.onKeyDown, the keys while the editor is open (section 9 sends every key here), and which Ctrl+Z belongs to a field.
//@ inside: const editor = { ... } (from 17-editor-panel-picks; the object ends here)
//@ uses: isTouchScreen, editor, CONFIG, stage, deck, fadeOut, ui, showToast, trapTab, settingsPanel, editorCanvas, editorCommands, editorHelp, editorLayers, editorMotion, editorTimeline, editorTools, editorTouch, editorForm (from 17-editor-core-editor, 01-config, 02-state, 04-texts, 03c-interface, 13-settings-panel, 18-editor-canvas, 20c-commands-menus, 20e-editor-help, 20-editor-extras, 20b-editor-motion, 20d-editor-timeline, 19-tools-animations-2, 03-helpers, 20f-editor-touch-start, 20g-editor-form)
//@ where: editor-only
    fieldsTyped: new WeakSet(),   // panel fields typed in whose value has not gone in yet (a change event)
    /** True when Ctrl+Z / Ctrl+Y belong to the field that has the keyboard (its own typing), not to the editor's history:
        a text field typed in and not yet applied. Anything else (a field whose change went in, a list, a tick box, a slide text)
        undoes the editor's last change: a slide text's typing is ended first and kept whole, so Ctrl+Z and Ctrl+Y only go
        between texts that were really there (the browser's own undo mixed old and new words after the editor's writes). */
    fieldUndoesItself(active, typing) {
      if (!typing || !active) return false;
      if (active.closest('.editor-form') && active.matches('.editor-form-input')) return false;
      if (active.closest('.editor-notes-pane')) return false;   // (round 250: the notes under the slide are typed as slide texts: one undo step per pause)   // (round 247: the Form view's fields are slide texts: one undo step per typing, as on the slide)
      if (active.isContentEditable) return !active.closest('.editor-stage');
      if (!active.matches('textarea, input:not([type]), input[type="text"], input[type="search"], input[type="number"], input[type="url"], input[type="email"]')) return false;
      return this.fieldsTyped.has(active) || !this.element || !this.element.contains(active);
    },
    /** True when Ctrl+Z / Ctrl+Y may change the talk: no window open, one that applies as you go (it has Done), or the Translate window, which says so. */
    windowAllowsUndo() {
      const dialog = this.element.querySelector('.editor-dialog');
      const done = dialog.querySelector('[data-action="close-dialog"]:not(.editor-dialog-x)');   // (a × without words when the window has no Done)
      return dialog.hidden || !done.classList.contains('is-close') || !!dialog.querySelector('.ai-deck-to');
    },
    /* ---- Keys while the editor is open (section 9 sends every key here) ---- */
    /** A key while the editor is open: the settings panel, the windows and menus that have the keyboard, the app keys (save, undo), then Esc or the slide's own keys. */
    onKeyDown(event) {
      this.byKeyboard = true;   // (renderPanel keeps the keyboard's place only for keyboard work)
      this.keysBackToSlide();   // (round 302: whatever this key does, the keyboard is never left on the page behind the editor)
      const active = document.activeElement;
      const typing = !!active && (active.isContentEditable || active.matches('input, textarea, select'));
      const withModifier = event.ctrlKey || event.metaKey;
      const key = event.key.toLowerCase();
      if (settingsPanel.isOpen()) {
        if (event.key === 'Escape') { event.preventDefault(); settingsPanel.close(); }
        else if (event.key === 'Tab') trapTab(settingsPanel.element, event);
        else if (withModifier && key === 's') { event.preventDefault(); settingsPanel.close(); if (event.shiftKey) this.saveAs(); else this.save(); }
        else if (withModifier && !event.altKey && (key === 'z' || key === 'y') && settingsPanel.element.classList.contains('is-side-sheet') && !(typing && active.matches('input, textarea'))) { event.preventDefault(); if (key === 'y' || event.shiftKey) this.redo(); else this.undo(); }   // (round 296: the theme picked in the open sheet goes back at once)
        return;
      }
      if (editorTimeline.onKey(event)) return;   // the animation panel: Delete removes the selected keyframe (section 20d)
      if (event.key === 'Enter' && active && active.matches('[data-tool-field="newTextStyle"]')) { event.preventDefault(); editorLayers.saveTextStyle(active.value); return; }   // the style's name: saved
      if (editorCommands.onKey(event, typing)) return;   // Ctrl+K or /: find an action; its window has the keyboard (section 20c)
      if (event.key === 'F6' && !withModifier && !event.altKey && this.element.querySelector('.editor-dialog').hidden) {   // F6: the next part of the editor
        event.preventDefault();
        if (typing && active.isContentEditable) editorCanvas.finishTyping();
        this.cycleRegion(event.shiftKey);
        return;
      }
      if (editorCommands.onAppKey(event, typing)) return;   // F5, F10, Ctrl+M, Ctrl+Shift+D (section 20c)
      if (editorTools.onMenuKey(event)) return;   // the right-click menu has the keyboard
      if (editorLayers.onHistoryKey(event)) return;   // so has the History list (section 20)
      if (editorOutline.on && editorOutline.onKey(event)) return;   // the Outline view: Esc, undo and its own keys (17-editor-outline-view)
      if (this.element.querySelector('.editor-dialog').hidden && editorTools.onZoomKey(event)) return;
      if (withModifier && key === 'f' && event.shiftKey && !event.altKey && this.element.querySelector('.editor-dialog').hidden) { event.preventDefault(); editorFocus.toggle(); return; }   // Ctrl+Shift+F: Focus mode (section 20f)
      if (withModifier && key === 'p' && !event.altKey && !event.shiftKey) { event.preventDefault(); this.exportPdf(); return; }   // Ctrl+P: the slides, not the editor screen
      if (withModifier && key === 's') {
        event.preventDefault();
        if (typing && active.closest('.editor-panel-body')) active.blur();   // what you just typed goes in first
        else if (typing && active.closest('.editor-form') && active.matches('[data-form-chart], [data-fx-setting], [data-fx-row]')) { active.blur(); editorForm.flushPending(); }   // (a Form view field that is written when left)
        if (event.shiftKey) this.saveAs(); else this.save();
        return;
      }
      if (withModifier && !event.altKey && (key === 'z' || key === 'y') && !this.fieldUndoesItself(active, typing)) {
        event.preventDefault();
        if (!this.windowAllowsUndo()) return;
        const formPlace = typing && !!active.closest('.editor-form') && !!active.dataset.formKey ? { form: active.dataset.formKey, offset: (editorForm.caretOf(active) || [0])[0] } : null;   // (round 247: a Form view field, as a slide text)
        const onSlide = typing && !!active.closest('.editor-canvas') && editorCanvas.scene && editorCanvas.scene.contains(active);   // (asked first: the undo draws the slide again, and the old text box leaves the page)
        const place = onSlide ? { slide: this.selected && this.selected.getAttribute('data-name'), path: editorCanvas.pathOf(active), offset: textCaretOffset(active) } : null;
        if (key === 'y' || event.shiftKey) this.redo(); else this.undo();
        if (onSlide) this.keepFocusAfterUndo(place);   // (an undo while typing on the slide: the caret goes back into the restored text, else the keyboard stays on the slide area)
        else if (formPlace) this.keepFocusAfterUndo(formPlace);
        return;
      }
      // (the "press Esc again" question only holds for the very next key: any other key, or an Esc used for something else, ends it)
      const escapeArmed = event.key === 'Escape' && this.escapeAt && Date.now() - this.escapeAt < CONFIG.editor.escapeAgainMs;
      this.escapeAt = 0;
      if (event.key === 'Escape') { event.preventDefault(); this.onEscapeKey(active, typing, escapeArmed); return; }
      if (typing || event.defaultPrevented) return;   // (defaultPrevented: the canvas already used the key, e.g. Tab out of a text)
      if (!this.element.querySelector('.editor-dialog').hidden) return;
      this.onCanvasKey(event, active, withModifier, key);
    },
    /** After a key, or a part that had the keyboard went away while the keys were used: when nothing has the keyboard (it is on the page
        behind the editor), the slide area takes it, so the next key (Tab, Esc, an arrow) does what it does after a click on the slide (round 302).
        Never while a window, the settings or Find an action are open, and never after a pointer (a click on the slide keeps its own rule). */
    keysBackToSlide() {
      if (this.focusCheckQueued) return;
      this.focusCheckQueued = true;
      requestAnimationFrame(() => requestAnimationFrame(() => {
        this.focusCheckQueued = false;
        const active = document.activeElement;
        if (!this.isOpen() || focusReturn.byPointer || (active && active !== document.body && active.isConnected)) return;
        if (editorCommands.palette || settingsPanel.isOpen() || modalWindow.open.some(element => element.isConnected && !element.hidden) || !this.element.querySelector('.editor-dialog').hidden || Array.from(document.querySelectorAll('[aria-modal="true"]:not(.is-leaving)')).some(element => element.getClientRects().length)) return;
        const inHand = this.picksInHand;
        this.focusRegion(0, true);
        this.picksInHand = inHand;   // (nobody clicked or typed elsewhere: the slide clicked in the list stays in hand, also while Ctrl is held before its letter)
      }));
    },
    /** Round 306: Esc takes a message on screen away (true), so the same Esc never also asks to close the editor. */
    dropShownToast() {
      const toast = Array.from(deck.querySelectorAll('.toast')).find(item => !item.classList.contains('is-leaving') && !item.classList.contains('is-waiting') && item.getClientRects().length);
      if (!toast) return false;
      if (toast.stopToast) toast.stopToast();
      fadeOut(toast);
      return true;
    },
    /** Esc: closes the innermost thing open (a menu, a window, a drawer, the playing, the typing, the selection); with nothing left, Esc closes an editor with no changes, else a second Esc does. */
    onEscapeKey(active, typing, escapeArmed) {
      if (editorTools.pickingColour) return;   // it cancelled the colour picker
      if (typing && active.closest('.editor-panel-body') && (editorTools.playStep >= 0 || editorMotion.playhead !== null)) active.blur();   // its value goes in before the panel is drawn again
      if (editorMotion.closeEase(true)) return;   // the easing window (section 20b)
      if (editorLayers.closeHistory()) return;   // the History list
      if (editorLayers.transitionPreview) { editorLayers.stopPreview(); return; }   // Esc ends the transition preview first
      if (editorMotion.drawing) { editorMotion.setDrawing(false); this.renderPanel(); }   // ✎ Draw a path off again
      else if (editorCommands.closeMenu()) { /* a menu of the menu bar closed */ }
      else if (editorTools.closeMenu()) { /* the right-click menu closed */ }
      else if (!this.element.querySelector('.editor-dialog').hidden) this.closeDialog();
      else if (editorTouch.closeOnEscape()) { /* the Menu sheet or a drawer closed (narrow windows) */ }
      else if (editorMotion.recording || editorMotion.playhead !== null) editorTools.stopPlaying();   // Record and the paused slide (section 20b)
      else if (editorTools.playStep >= 0) editorTools.stopPlaying();
      else if (typing) { if (active.matches('[data-tool-field="newTextStyle"]')) active.value = ''; active.blur(); this.focusRegion(0, true); }   // Esc in the style name: no style
      else if (this.keysAwayFromSlide(active, false)) { if (!this.focusCheckOpener(active)) this.focusRegion(0, true); }   // a button of the panel, a results list, the menu bar: the keyboard goes back to the slide first
      else if (editorFocus.isOn()) editorFocus.set(false);   // Focus mode: Esc brings the panels back (also with a selection, as the hint says; before Esc closes the editor)
      else if (editorForm.on) editorForm.setView(false);   // the Form view: Esc goes back to the Slide view first (a step before the one that closes the editor)
      else if (editorTools.keyPicks.length && editorTools.group.length < 2) { editorTools.keyPicks = []; editorTools.drawGroup(); }   // (round 302: the elements kept with Ctrl+Space are let go first)
      else if (editorCanvas.selected) editorCanvas.selectElement(editorTools.group.length > 1 ? null : editorCanvas.outerLevelOf(editorCanvas.selected));   // one level out: the part, then the block around it, then nothing
      else if (this.slidePicks) { this.slidePicks = null; this.renderSlideList(); this.renderPanel(); }   // (picked slides: Esc ends the picking first)
      else if (editorHelp.closeNew()) { /* the What's new card (last: a dialog, typing or a menu go first) */ }
      else if (this.picksInHand) { this.picksInHand = false; this.focusRegion(0, true); }   // (a slide just clicked in the list: the first Esc lets go of it, never closes the editor at once; round 253)
      else if (this.keysAwayFromSlide(active, true)) this.focusRegion(0, true);   // (the slide list: the keyboard goes to the slide; only Esc on the slide closes the editor)
      else if (!escapeArmed && this.dropShownToast()) { /* round 306: a message on screen goes first, quietly (it never counts toward closing the editor) */ }
      else if (escapeArmed || (!this.dirty && !isTouchScreen() && performance.now() - (this.openedAt || 0) > CONFIG.editor.escapeAgainMs)) this.askToClose();   // (round 302: in the first moments after E, before the start screen could show, Esc asks again; nothing changed yet: there is nothing to lose, so the first Esc closes it)
      else if (!isTouchScreen()) { this.escapeAt = Date.now(); const note = showToast(ui('editor.escapeAgain')); if (note) setTimeout(() => { if (note.isConnected && !note.classList.contains('is-leaving')) fadeOut(note); }, CONFIG.editor.escapeAgainMs); }   // (the note goes when the second Esc would no longer close: a later Esc never only drops it)   // (one Esc too many never closes the editor by surprise; a touch screen has no Esc to ask for: nothing is shown, nothing is armed)
    },
    /** Esc in the Check my slides results, opened from a menu: the keyboard goes back to that menu's button (once); false when there is none to go back to. */
    focusCheckOpener(active) {
      const opener = editorTools.checkOpener;
      editorTools.checkOpener = null;
      if (!opener || !opener.isConnected || !opener.getClientRects().length || !active.closest('.editor-panel-body') || !editorTools.checkOpen) return false;
      opener.focus({ preventScroll: true });
      return document.activeElement === opener;
    },
    /** True when the keyboard is in a part of the editor other than the slide (the panel, a results list, the menu bar; the slide list only when `withList`). */
    keysAwayFromSlide(active, withList) {
      if (!active || active === document.body || active === this.element || !this.element.contains(active)) return false;
      if (this.element.querySelector('.editor-canvas').contains(active)) return false;
      if (editorForm.on && active.matches('.editor-form-card.is-current')) return false;   // (the form view's current card stands for the slide)
      return withList || !active.closest('.editor-slides');
    },
    /** The keys for the slide and its elements, when no field has the keyboard and no window is open: the right-click menu, typing in a text, delete, turn, nudge, Page Up and Down. */
    onCanvasKey(event, active, withModifier, key) {
      if (editorTools.playStep >= 0 && !['Shift', 'Control', 'Alt', 'Meta', 'PageUp', 'PageDown', '?'].includes(event.key) && !(event.key === ' ' && editorLayers.canPan()) && !(key === 'g' && !withModifier && !event.altKey && !event.shiftKey) && !((event.key === 'Enter' || event.key === ' ') && active && active.matches('button'))) editorTools.stopPlaying();   // see runAction (Space: pans; G: the grid)
      const onSlide = !active || active === document.body || active === this.element || this.element.querySelector('.editor-canvas').contains(active);
      if (onSlide && this.picksInHand && ['a', 'A', 'F10', 'ContextMenu'].includes(event.key) && this.listKeyAfterClick(event)) return;   // (a slide just clicked: Ctrl+A and the menu key are the list's)
      // Shift+F10 or the menu key: the right-click menu of the selected element (nothing selected: of the slide), at its middle
      if ((event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey && !withModifier)) && editorCanvas.scene) {
        event.preventDefault();
        const target = editorCanvas.selected || editorCanvas.scene, box = target.getBoundingClientRect();
        editorTools.focusBeforePointer = null;
        editorTools.pointerDownAt = 0;
        editorTools.openMenu({ target, clientX: Math.round(box.left + Math.min(box.width / 2, 120)), clientY: Math.round(box.top + Math.min(box.height / 2, 80)), preventDefault() {} });
        return;
      }
      if (this.typeByKey(event, onSlide, withModifier)) return;
      if (editorTools.onKey(event)) return;
      if (editorLayers.onKey(event)) return;
      const inList = this.element.querySelector('.editor-slide-list').contains(active) && !active.matches('input, textarea, select, [contenteditable="true"]');
      if ((event.key === 'Delete' || event.key === 'Backspace') && !event.repeat && (inList || (onSlide && this.picksInHand && !editorCanvas.selected))) { event.preventDefault(); this.deleteSlide(); return; }   // (a slide clicked or picked in the list: it goes, with Undo in the toast)
      if ((event.key === 'Delete' || event.key === 'Backspace') && editorCanvas.selected) {
        event.preventDefault();
        if (editorTools.group.length > 1) editorTools.deleteGroup(); else editor.withCommandLabel('delete', () => editorCanvas.runAction('delete'));
        return;
      }
      if (onSlide && this.picksInHand && this.listKeyAfterClick(event)) return;
      if (this.arrowKey(event, onSlide, withModifier)) return;
      if (event.key === 'PageDown' || event.key === 'PageUp') {
        event.preventDefault();
        const list = this.modelScenes();
        const index = list.indexOf(this.selected) + (event.key === 'PageDown' ? 1 : -1);
        if (list[index]) this.select(list[index]);
      }
    },
    /** Round 255: a slide just clicked in the list (no element selected): ↑ ↓ Home End go to another slide, ← → fold and open its chapter, F2 renames the chapter, Ctrl+D copies the slide, as with the
        keyboard in the list, which gets it now; so do Ctrl+A, Shift+↑/↓, Alt+Shift+↑/↓ and the menu key. True when the key was one of them. */
    listKeyAfterClick(event) {
      const ctrl = !!(event.ctrlKey || event.metaKey), arrow = ['ArrowUp', 'ArrowDown'].includes(event.key);
      const moves = event.altKey && arrow;   // (Alt+↑ / Alt+↓ right after a click moves the slide, with Shift its chapter)
      const copies = ctrl && !event.altKey && !event.shiftKey && event.key.toLowerCase() === 'd';
      const all = ctrl && !event.altKey && !event.shiftKey && event.key.toLowerCase() === 'a';
      const picks = event.shiftKey && !ctrl && arrow, menu = !ctrl && !event.altKey && (event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey));
      const plain = !ctrl && !event.altKey && !event.shiftKey && ['ArrowUp', 'ArrowDown', 'Home', 'End', 'ArrowLeft', 'ArrowRight', 'F2'].includes(event.key);
      if (editorCanvas.selected || !(plain || moves && !ctrl || copies || all || picks || menu)) return false;
      const list = this.element.querySelector('.editor-slide-list'), line = list && list.querySelector(':scope > li[tabindex="0"]');
      if (!line || !line.getClientRects().length) return false;
      line.focus({ preventScroll: true });
      this.onSlideListKey({ key: event.key, target: line, shiftKey: !!(picks || (moves && event.shiftKey) || (menu && event.shiftKey)), ctrlKey: copies || all, metaKey: false, altKey: !!moves, preventDefault: () => event.preventDefault(), stopPropagation: () => event.stopPropagation() }, list);
      event.preventDefault();
      return true;
    },
    /** Typing on the selected element by key (onCanvasKey): Enter or F2 starts typing in its text, a letter on a selected item goes into its first text, a letter on a selected table cell replaces its words; true when it took the key. */
    typeByKey(event, onSlide, withModifier) {
      const picked = editorCanvas.selected;
      const altGr = event.ctrlKey && event.altKey && !event.metaKey && event.key.length === 1 && (!!(event.getModifierState && event.getModifierState('AltGraph')) || !/[a-z0-9]/i.test(event.key)), dead = event.key === 'Dead';   // (AltGr types a character on many layouts: not a shortcut; a dead key starts an accent)
      if (!onSlide || !picked || event.defaultPrevented || event.isComposing || event.keyCode === 229 || ((withModifier || event.altKey) && !altGr) || editorTools.group.length > 1) return false;
      // Enter or F2 on a selected text: typing in it, the caret at the end (as F2 in Excel, Enter in PowerPoint)
      // (not the Enter that just finished a text: section 18 took it and gave the keyboard back)
      if ((event.key === 'Enter' || event.key === 'F2') && !event.repeat && !event.shiftKey) {
        const host = picked.isContentEditable ? picked : picked.querySelector('[contenteditable="true"]');
        if (host) {
          event.preventDefault();
          if (editorLayers.refuses([host])) return true;   // (locked in the Layers tab: as a click on it)
          host.focus();
          const range = document.createRange();
          range.selectNodeContents(host);
          range.collapse(false);
          const selection = window.getSelection();
          selection.removeAllRanges();
          selection.addRange(range);
          return true;
        }
        if (picked.matches('.count-up') && !event.defaultPrevented) { event.preventDefault(); editorCanvas.focusNumberField(picked); return true; }   // (a counting number: Enter puts the cursor in Counts up to)
      }
      // a letter typed on a selected table cell (as in a spreadsheet): the cell is typed in, and the letter replaces what it held
      const typed = (event.key.length === 1 && event.key !== ' ') || dead;
      if (typed && picked.matches('table.data-table :is(td, th)') && picked.isContentEditable && document.activeElement !== picked) {
        if (editorLayers.refuses([picked])) { event.preventDefault(); return true; }
        const letter = dead ? '' : event.key;
        if (!dead) event.preventDefault();   // (a dead key goes on to the focused cell, which starts the accent)
        picked.focus();
        const place = () => {
          if (document.activeElement !== picked) return;
          const range = document.createRange();
          range.selectNodeContents(picked);
          window.getSelection().removeAllRanges();
          window.getSelection().addRange(range);
          if (letter) document.execCommand('insertText', false, letter);
        };
        if (dead) place(); else setTimeout(place);
        return true;
      }
      // round 301: a character typed on a selected counted number: the number is typed over on the slide (its "%" or unit beside it is kept)
      if (typed && !dead && editorCanvas.isTypableNumber(picked) && document.activeElement !== picked) {
        event.preventDefault();
        if (editorLayers.refuses([picked])) return true;
        editorCanvas.editNumberInPlace(picked);
        document.execCommand('insertText', false, event.key);
        return true;
      }
      // a letter typed on a selected item (a card, a step: editorCanvas.itemOf): it goes into the item's first text, at its end (example words: it replaces them)
      if (typed && !picked.isContentEditable) {
        const first = picked.querySelector('[contenteditable="true"]');
        if (first && editorCanvas.itemOf(first) === picked) {
          if (editorLayers.refuses([first])) { event.preventDefault(); return true; }
          const letter = dead ? '' : event.key, sample = first.matches('[data-sample], .is-sample-text');
          if (!dead) event.preventDefault();
          first.focus();
          const place = () => {   // (after the focus's own work: example words get selected then, section 18)
            if (document.activeElement !== first) return;
            const range = document.createRange();
            range.selectNodeContents(first);
            if (!sample) range.collapse(false);
            window.getSelection().removeAllRanges();
            window.getSelection().addRange(range);
            if (letter) document.execCommand('insertText', false, letter);
          };
          if (dead) place(); else setTimeout(place);
          return true;
        }
      }
      return false;
    },
    /** How far an arrow key moves a free element, in slide pixels [dx, dy]: 1 % of the slide's width or height, with Shift 5 %, with Ctrl+Shift (fine) 1 px. */
    nudgeDelta(key, shift, fine) {
      const share = shift ? .05 : .01;
      const x = fine ? 1 : Math.round(CONFIG.stage.width * share), y = fine ? 1 : Math.round(CONFIG.stage.height * share);
      return { ArrowLeft: [-x, 0], ArrowRight: [x, 0], ArrowUp: [0, -y], ArrowDown: [0, y] }[key];
    },
    /** The arrow keys on the selected element (onCanvasKey): Alt turns a freely placed one, the arrows nudge it (or the group; Ctrl+Shift by 1 px); an element of the layout gets a hint once. True when the key was used. */
    arrowKey(event, onSlide, withModifier) {
      const selected = editorCanvas.frameOf(editorCanvas.selected), grouped = editorTools.group.length > 1;
      if (!selected || !event.key.startsWith('Arrow')) return false;
      // Alt+← / →: turn a freely placed element 15° (Alt+Shift: 1°)
      if (event.altKey && !withModifier && (event.key === 'ArrowLeft' || event.key === 'ArrowRight') && !grouped && editorCanvas.isFree(selected)) {
        event.preventDefault();
        editorCanvas.turnBy((event.key === 'ArrowLeft' ? -1 : 1) * (event.shiftKey ? 1 : 15));
        return true;
      }
      if (grouped ? editorTools.frames().some(item => editorCanvas.isFree(item)) || editorCanvas.groupLayoutMembers().length > 0 : editorCanvas.isFree(selected)) {
        event.preventDefault();
        const delta = this.nudgeDelta(event.key, event.shiftKey, withModifier && event.shiftKey);   // (Ctrl+Shift+arrows: 1 px)
        if (grouped) editorTools.nudgeGroup(delta); else editorCanvas.nudge(delta);
        return true;
      }
      if (onSlide && !selected.closest('table') && !grouped && !event.ctrlKey && !event.metaKey && !event.altKey && this.arrowHintFor !== selected) {   // (an element of the layout: the arrows do not move it; said once)
        this.arrowHintFor = selected;
        showToast(ui('editor.arrowsLayoutHint'));
      }
      return false;
    },
  };


  /** Round 247: before a letter is typed in a slide text or a Form view field that starts a new typing step (the first letter, or the first after a pause or in another text),
      remembers where its caret was: Ctrl+Z puts it back there, not at the end of the words it took away. */
  function noteTypingStart(target) {
    const host = target && (target.matches('input, textarea') ? target : target.isContentEditable ? target : null);
    if (!host || !(host.closest('.editor-stage') || host.closest('.editor-form'))) return;
    const open = editorCanvas.typingRecorded && Date.now() - editorCanvas.typedAt <= editorCanvas.typingPauseMs;
    if (open && editorCanvas.typingCaret && editorCanvas.typingCaret.host === host) return;
    editorCanvas.typingCaret = { host, offset: host.matches('input, textarea') ? (host.selectionStart || 0) : textCaretOffset(host) };
  }
  /** Where the typing that an undo is about to take back began in `active` (letters before the caret then), or null when it is not that text's typing (editor.undo asks it); a step recorded on top of the typing (Translate everything) is what goes back then. */
  function typingStartIn(active) {
    const started = editorCanvas.typingCaret, typed = editorCanvas.typingStep;
    return editorCanvas.typingRecorded && started && started.host === active && !!typed && typed.step === editor.history[editor.history.length - 1] ? started.offset : null;
  }
  /** How many letters come before the caret in the text `host` (0 when the caret is elsewhere). */
  function textCaretOffset(host) {
    const selection = window.getSelection();
    if (!selection.rangeCount || !host.contains(selection.anchorNode)) return 0;
    const range = document.createRange();
    range.selectNodeContents(host);
    range.setEnd(selection.getRangeAt(0).startContainer, selection.getRangeAt(0).startOffset);
    return range.toString().length;
  }
  /** The keyboard into the text `host` with the caret after `offset` letters (its end when the text is shorter now). */
  function placeTextCaret(host, offset) {
    host.focus({ preventScroll: true });
    const walker = document.createTreeWalker(host, NodeFilter.SHOW_TEXT), range = document.createRange();
    let left = offset, node, placed = false;
    while ((node = walker.nextNode())) {
      if (left <= node.nodeValue.length) { range.setStart(node, left); placed = true; break; }
      left -= node.nodeValue.length;
    }
    if (!placed) range.selectNodeContents(host);
    range.collapse(placed);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
  }
