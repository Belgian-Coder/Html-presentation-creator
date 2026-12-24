//@ Section 20c: editorCommands methods for find an action (the command palette): the editor's keys, which commands are left out or greyed and why, the entries, the setting rows and how a setting is shown; the palette itself is in 20c-commands-palette-rows.
//@ inside: const editorCommands = { ... } (from 20c-commands-spelling)
//@ uses: editor, editorCanvas, editorTools, editorLayers, showToast, deck, menuMode, slideHeadingOf, titleOf, MENU_ONLY, COMMAND_INTERNET (from 20c-editor-commands-2, 17-editor-core-editor, 02-state, 19-tools-animations-2, 20-editor-extras, 20c-commands-menu-mode, 20c-commands-menu-table)
//@ where: editor-only
    /* ======== FIND AN ACTION ======== */

    /** Keys for this section (called first by the editor's keys). True when handled. */
    onKey(event, typing) {
      if (this.palette) return this.onPaletteKey(event);
      if (!editor.element.querySelector('.editor-dialog').hidden) return false;   // (an open window keeps its work: no command opens over it)
      const key = event.key.toLowerCase();
      if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && (key === 'h' || key === 'f')) {   // Find and replace (as in Word, PowerPoint; Ctrl+F too, the first key people try)
        event.preventDefault();
        this.runCommand('find-replace');
        return true;
      }
      if (typing && (event.ctrlKey || event.metaKey) && !event.altKey && this.wordsSelected() && !this.textBarQuietFor) {   // words selected: Ctrl+K puts a link on them, Ctrl+Shift+> / < make them bigger / smaller (as in Word); a new slide's title only waiting to be typed over is not a selection of the person's own: Ctrl+K finds an action
        const step = event.shiftKey && (event.code === 'Period' ? 1 : event.code === 'Comma' ? -1 : 0);
        if (!event.shiftKey && key === 'k') { event.preventDefault(); this.openLinkField(); return true; }
        if (step) { event.preventDefault(); this.runAction(step > 0 ? 'text-bigger' : 'text-smaller'); return true; }
      }
      if (((event.ctrlKey || event.metaKey) && !event.altKey && ((!event.shiftKey && key === 'k') || (event.shiftKey && key === 'p'))) || (!typing && event.key === '/' && !event.ctrlKey && !event.metaKey && !event.altKey)) {
        event.preventDefault();
        this.openPalette();
        return true;
      }
      return false;
    },
    /** What the selection allows: why a command cannot run now, or '' when it can. */
    /** True for a command this copy cannot do at all: no menu row, no entry in "find an action" (the cue sheet needs the presenter view). */
    isLeftOut(id) { return (id === 'timeline' && editorTouch.compact) || ((id === 'print-cues' || id === 'connect' || id === 'rehearse') && !hasPresenterView()) || aiWriting.leftOut(id); },   // (an on-device AI tool this browser cannot do)
    /** Why a command cannot run now ('' when it can): it needs a selection, a picture, the clipboard … */
    blockedReason(needs) {
      const element = editorCanvas.selected;
      if (!needs) return '';
      if (needs === 'clipboard') return editorTools.clipboardItem() ? '' : ui('cmd.needsClipboard');
      if (needs === 'undo') return editor.history.length ? '' : ui('cmd.needsUndo');
      if (needs === 'redo') return editor.future.length ? '' : ui('cmd.needsRedo');
      if (needs === 'several') return editorTools.group.filter(item => item.isConnected).length >= 2 ? '' : ui('cmd.needsSeveral');   // (Shift+click)
      if (needs === 'splitlist') return element && editorTools.splitListOf(element) ? '' : ui('cmd.needsSplitList');   // (Split the slide: the slide needs a list or a table)
      if (needs === 'align') { if (editorTools.group.filter(item => item.isConnected).length >= 2) return editorTools.alignReason(); needs = 'free'; }   // (several picked: they line up with each other, so two must be placed freely)
      if (!element) return ui('cmd.needsElement');
      if (needs === 'grouped' && !element.closest('[data-group]')) return ui('cmd.needsGroup');
      if (needs === 'free' && !editorCanvas.isFree(element)) return ui('cmd.needsFree');
      if (needs === 'room' && !smartPlace.overText(element)) return ui('cmd.needsRoom');   // (round 250: Make room: a shape or icon over the slide's words)
      if (needs === 'text' && !(element.isContentEditable || element.querySelector('[contenteditable="true"]'))) return ui('cmd.needsText');
      if (needs === 'list' && !element.closest('.big-list')) return ui('cmd.needsList');
      if (needs === 'media' && !editorCaptions.mediaOf(element)) return ui('cmd.needsMedia');
      if (needs === 'captioned' && !(editorCaptions.mediaOf(element) && editorCaptions.mediaOf(element).querySelector(':scope > track[data-asset]'))) return ui('cmd.needsCaptions');   //
      if (needs === 'image' && !element.matches('img, .image-frame') && !element.querySelector(':scope > img')) return ui('cmd.needsImage');
      return '';
    },
    /** Round 287: the copies Share and export already offers as choices: not palette rows of their own; their names and words find Share and export instead (the commands stay for the cards, Show me and the menus; Save one language… stays a row: its window is not on a card). */
    SHARE_PALETTE_FOLDED: ['export-clean', 'export-no-presenter', 'export-slides-only', 'review-copy', 'show-pack', 'narrated-copy', 'reading-version', 'save-pictures', 'export-carousel', 'export-thumbnail', 'print-handout', 'print-lines', 'print-cues', 'export-video', 'record-take'],
    /** Round 308: true for a command that goes on the internet (Picture from the web, the icon search) or must first download a model: Find an action puts it after an offline one. */
    needsInternet(id) {
      const kind = typeof COMMAND_INTERNET[id] === 'function' ? runSafely('editor: internet mark', () => COMMAND_INTERNET[id]()) : COMMAND_INTERNET[id];
      return id === 'insert-web-picture' || kind === 'always' || kind === 'first';
    },
    /** All rows: the actions, then "Go to" every slide. */
    entries() {
      const extras = this.extraCommands();
      const folded = this.SHARE_PALETTE_FOLDED, foldedTexts = folded.map(id => { const command = this.commandById(id); return { id, label: command ? ui(command[1]) : '', words: COMMAND_WORDS[id] || '' }; }), foldedWords = foldedTexts.map(item => item.label).join(' ');   // (only the labels widen the match: round 287 final)
      const rows = COMMANDS.concat(MENU_ONLY.filter(command => /^line-up-/.test(command[0])), ['pin-left', 'pin-right', 'focus', 'timeline', 'fullscreen'].map(id => extras[id])).filter(command => !this.isLeftOut(command[0]) && !folded.includes(command[0])).map(([id, label, keys, run, needs]) => ({ id, group: MENU_OF[id] || 'edit', label: ui(id === 'menu-mode' && menuMode.isFull() ? 'cmd.menuModeSimple' : label), words: (COMMAND_WORDS[id] || '') + (id === 'share-export' ? ' ' + foldedWords : ''), folded: id === 'share-export' ? foldedTexts : null, keys, run, reason: this.blockedReason(needs), internet: this.needsInternet(id), full: menuMode.fullOnly(id), where: menuMode.fullOnly(id) ? menuPathOf(id) : '' }));   // (round 298: a row the Simple menus hide says where it is in all menus)   // (full: Simple menus leave it out; its row says All menus)
      editor.modelScenes().forEach((scene, index) => rows.push({ id: 'go-' + scene.getAttribute('data-name'), group: 'go', label: ui('cmd.goTo', { number: index + 1, title: slideHeadingOf(scene) || titleOf(scene) }), words: titleOf(scene) + ' ' + scene.getAttribute('data-name').replace(/-/g, ' '), keys: '', run: () => { editor.select(scene); editor.focusRegion(0, true); }, reason: '' }));   // (round 302: the slide's own heading, as the slide list shows it; its chapter is found too)
      return rows.concat(this.settingRows());
    },
    /** Every setting of the Element (with a selection), Slide and Presentation tabs as rows: a field (it opens its tab and
        points at it), each choice of a list (applied at once) and each button. Read from the panels' HTML, built in a
        box that is never shown, so whatever a panel offers for this selection is found, and nothing else. */
    settingRows() {
      const rows = [];
      const tabs = [['element', () => (editorCanvas.selected ? editorCanvas.elementPanelHtml() : '')], ['slide', () => editor.slidePanelHtml()], ['deck', () => editor.deckPanelHtml()]];
      tabs.forEach(([tab, panelHtml]) => runSafely('editor: find settings', () => {
        const box = document.createElement('div');
        box.innerHTML = panelHtml();
        applyInterfaceTexts(box);
        const tabButton = editor.element.querySelector('.editor-tabs button[data-tab="' + tab + '"]');
        const tabName = tabButton ? tabButton.textContent.trim() : tab;
        // why a control is greyed: its own tooltip, a locked element (Layers tab), else "not now"
        const selected = editorCanvas.selected;
        const reasonOf = control => !control.disabled ? '' : control.getAttribute('title') ||
          (tab === 'element' && selected && editorLayers.isLocked(selected) ? ui('cmd.settingLocked') : ui('cmd.settingNotNow'));
        let section = '';
        const seen = {};
        box.querySelectorAll('h4, .editor-field, .editor-check, button[data-action]').forEach(node => {
          if (node.matches('h4')) { section = node.textContent.trim(); return; }
          const where = tabName + (section ? ' › ' + section : '');
          if (node.matches('button')) {   // a button of the panel (▶ Preview, Use on every slide, …)
            const name = (node.textContent.trim().length > 2 ? node.textContent : node.getAttribute('title') || node.textContent).trim();
            if (!name || node.closest('.editor-field, .editor-check')) return;
            const action = node.getAttribute('data-action'), nth = seen['action=' + action] = (seen['action=' + action] ?? -1) + 1;
            if (COMMANDS.some(command => command[0] === action)) return;   // (an action of its own already, as Check my slides: not twice)
            rows.push(this.settingRow(tab, name, where, action, { attribute: 'data-action', value: action, nth, press: true }, reasonOf(node)));
            return;
          }
          const control = node.querySelector('input, select, textarea');
          const attribute = control && Array.from(control.attributes).find(candidate => /^data-[a-z]+-field$/.test(candidate.name));
          if (!attribute) return;
          const key = attribute.name + '=' + attribute.value, nth = seen[key] = (seen[key] ?? -1) + 1;
          const name = ((node.querySelector('span') || node).textContent || '').trim();
          if (!name) return;
          const target = { attribute: attribute.name, value: attribute.value, nth };
          const words = attribute.value.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
          rows.push(this.settingRow(tab, name, where, words, target, reasonOf(control)));
          // each choice of a list: applied at once ("Look: Duotone, teal")
          if (control.matches('select') && !control.disabled) Array.from(control.options).slice(0, 40).forEach(option => {
            const text = option.textContent.trim();
            if (!text || option.disabled) return;
            rows.push(this.settingRow(tab, name + ': ' + text + (option.selected ? ' ✓' : ''), where, words, Object.assign({ choose: option.value }, target), ''));
          });
        });
      }));
      runSafely('editor: find other settings', () => rows.push(...this.otherKindRows(rows)));
      return rows;
    },
    /** The main settings of the kinds of element that are not selected now (OTHER_KIND_SETTINGS), as rows of their own. */
    otherKindRows(rows) {
      const listed = new Set(rows.map(row => String(row.id).split(':')[2]));
      const scene = editorCanvas.scene;
      const firstOf = selector => {
        const node = scene && Array.from(scene.querySelectorAll(selector)).find(candidate => !candidate.closest('.speaker-notes, [hidden]'));
        if (!node) return null;
        return node.matches('img') ? (node.closest('.image-frame') || node) : node.matches('.count-up') ? (node.closest('.stat') || node) : node;
      };
      const found = [];
      OTHER_KIND_SETTINGS.forEach(([kindKey, selector, settings]) => {
        const kind = ui(kindKey), element = firstOf(selector);
        settings.forEach(([label, attribute, value, press]) => {
          if (listed.has(attribute + '=' + value)) return;   // (the selected element has it: its own row is there)
          const name = ui(label), where = ui('cmd.otherKindWhere', { kind });
          const lower = (name + ' ' + where).toLowerCase();
          const extra = Object.keys(SEARCH_WORDS).filter(word => lower.includes(word)).map(word => SEARCH_WORDS[word]).join(' ');
          found.push({ id: 'other:' + attribute + '=' + value, group: 'settings', setting: true, label: name, where, keys: '',
            search: name + ' · ' + kind + ' · ' + value.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/-/g, ' ').toLowerCase() + ' ' + extra,
            reason: element ? '' : ui('cmd.otherKindNone', { kind }),
            run: () => { editorCanvas.selectElement(element); this.revealSetting('element', { attribute, value, nth: 0, press }); } });
        });
      });
      return found;
    },
    /** A row of Find an action that goes to a setting of a panel tab. */
    settingRow(tab, label, where, words, target, reason) {
      const lower = (label + ' ' + where).toLowerCase();
      const extra = Object.keys(SEARCH_WORDS).filter(word => lower.includes(word)).map(word => SEARCH_WORDS[word]).join(' ');
      return { id: 'set:' + tab + ':' + target.attribute + '=' + target.value + ':' + target.nth + (target.choose !== undefined ? ':' + target.choose : ''), group: 'settings', setting: true, choice: target.choose !== undefined && tab === 'element',
        label, where, search: label + ' · ' + where + ' · ' + words + ' ' + extra, keys: '', reason,
        run: () => this.revealSetting(tab, target) };
    },
    /** A command that is a panel setting (Format › Align, the list's bullets): the setting is chosen there, as by
        hand (one undo step), and glows, without taking the keyboard (the text you type in keeps it). */
    applySetting(tab, attribute, value, choose) {
      this.revealSetting(tab, { attribute, value, nth: 0, choose, quiet: true });
    },
    /** Insert › Slide number and Footer: the footer setting of the Presentation tab (on every slide); the number and
        a text go together ("both"). For a text, the keyboard goes to its field. */
    showFooter(kind) {
      editor.panelTab = 'deck';
      editor.renderPanel();
      const select = editor.element.querySelector('.editor-panel-body [data-deck-field="footer"]');
      const now = select ? select.value : '';
      const other = kind === 'number' ? 'text' : 'number';
      const choose = now === other ? 'both' : now || kind;
      this.revealSetting('deck', { attribute: 'data-deck-field', value: 'footer', nth: 0, choose });
      if (kind === 'text') setTimeout(() => this.revealSetting('deck', { attribute: 'data-deck-field', value: 'footerText', nth: 0 }), 60);
    },
    /** Opens the tab of a setting found with "find an action", applies a chosen value or presses a button, and points at it.
        quiet: the panel is not brought out and the keyboard stays where it is (a key or menu command that just applies it). */
    revealSetting(tab, target) {
      editor.panelTab = tab;
      editor.renderPanel();
      if (!target.quiet) this.openDock('right');
      const find = () => Array.from(editor.element.querySelectorAll('.editor-panel-body [' + target.attribute + ']')).filter(control => control.getAttribute(target.attribute) === target.value)[target.nth] || null;
      const control = find();
      if (!control) { showToast(ui('cmd.settingGone')); return; }
      if (target.quiet && control.disabled) return;
      editor.unfoldAround(control);   // (in a folded section: it opens)
      if (target.press) { control.click(); return; }   // (its own action shows what it does)
      if (control.type === 'checkbox' && target.choose === undefined && !target.quiet && tab !== 'element') { control.click(); this.focusSlideAfterToggle = true; }   // (round 284: a checkbox setting is switched, not only shown; the keyboard stays with the slide)
      if (target.choose !== undefined && control.value === target.choose && target.quiet) showToast(ui('cmd.alreadySo'));
      if (target.choose !== undefined && control.value !== target.choose) {
        control.value = target.choose;
        control.dispatchEvent(new Event('change', { bubbles: true }));   // as a choice made by hand: one undo step
      }
      // (a change can draw the panel again: point at the field as it is now)
      const keepFocus = this.focusSlideAfterToggle; this.focusSlideAfterToggle = false;   // (the flag is read once, even when the frame returns early)
      requestAnimationFrame(() => {
        const now = find() || control;
        if (!now.isConnected) return;
        editor.unfoldAround(now);
        const field = now.closest('.editor-field, .editor-check') || now;
        if (target.quiet) { field.classList.remove('is-found'); void field.offsetWidth; field.classList.add('is-found'); setTimeout(() => field.classList.remove('is-found'), 2200); return; }
        field.scrollIntoView({ block: 'center', behavior: motion.reduced ? 'auto' : 'smooth' });
        field.classList.remove('is-found');
        void field.offsetWidth;   // (restarts the glow when it is found again)
        field.classList.add('is-found');
        if (keepFocus) { setTimeout(() => field.classList.remove('is-found'), 2200); editorCanvas.selected && editor.focusRegion(0, true); return; }
        const stand = now.hidden ? now.nextElementSibling : null;   // (a select shown as icons, swatches or a gallery button: the keyboard goes to what replaces it)
        const focused = stand && (stand.matches('button') ? stand : stand.querySelector('button')) || now;
        focused.focus({ preventScroll: true });
        if (focused.matches('textarea, input[type="text"]')) focused.setSelectionRange(focused.value.length, focused.value.length);   // (the caret after the words: typing adds to them)
        setTimeout(() => field.classList.remove('is-found'), 2200);
      });
    },
    /** Opens Find an action (Ctrl+K): a search field and the actions that match. */
