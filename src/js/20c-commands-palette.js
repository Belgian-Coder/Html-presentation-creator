//@ Section 20c: editorCommands methods for find an action, selection bar, number labels, empty slide. Closes `editorCommands`.
//@ inside: const editorCommands = { ... } (from 20c-commands-menus; the object ends here)
//@ uses: editor, editorCanvas, state, escapeHtml, editorTools, editorLayers, showToast, deck (from 17-editor-core, 18-editor-canvas, 02-state, 03-helpers, 19-tools-animations, 20-editor-extras)
//@ where: editor-only
    /* ======== FIND AN ACTION ======== */

    /** Keys for this section (called first by the editor's keys). True when handled. */
    onKey(event, typing) {
      if (this.palette) return this.onPaletteKey(event);
      const key = event.key.toLowerCase();
      if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && (key === 'h' || key === 'f')) {   // Find and replace (as in Word, PowerPoint; Ctrl+F too, the first key people try)
        event.preventDefault();
        this.runCommand('find-replace');
        return true;
      }
      if (typing && (event.ctrlKey || event.metaKey) && !event.altKey && this.wordsSelected()) {   // words selected: Ctrl+K puts a link on them, Ctrl+Shift+> / < make them bigger / smaller (as in Word)
        const step = event.shiftKey && (event.code === 'Period' ? 1 : event.code === 'Comma' ? -1 : 0);
        if (!event.shiftKey && key === 'k') { event.preventDefault(); this.openLinkField(); return true; }
        if (step) { event.preventDefault(); this.runAction(step > 0 ? 'text-bigger' : 'text-smaller'); return true; }
      }
      if (((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && key === 'k') || (!typing && event.key === '/' && !event.ctrlKey && !event.metaKey && !event.altKey)) {
        event.preventDefault();
        this.openPalette();
        return true;
      }
      return false;
    },
    /** What the selection allows: why a command cannot run now, or '' when it can. */
    /** True for a command this copy cannot do at all: no menu row, no entry in "find an action" (the cue sheet needs the presenter view). */
    isLeftOut(id) { return id === 'print-cues' && !hasPresenterView(); },
    blockedReason(needs) {
      const element = editorCanvas.selected;
      if (!needs) return '';
      if (needs === 'clipboard') return editorTools.clipboardItem() ? '' : ui('cmd.needsClipboard');
      if (needs === 'undo') return editor.history.length ? '' : ui('cmd.needsUndo');
      if (needs === 'redo') return editor.future.length ? '' : ui('cmd.needsRedo');
      if (needs === 'several') return editorTools.group.filter(item => item.isConnected).length >= 2 ? '' : ui('cmd.needsSeveral');   // (Shift+click)
      if (!element) return ui('cmd.needsElement');
      if (needs === 'free' && !editorCanvas.isFree(element)) return ui('cmd.needsFree');
      if (needs === 'text' && !(element.isContentEditable || element.querySelector('[contenteditable="true"]'))) return ui('cmd.needsText');
      if (needs === 'list' && !element.closest('.big-list')) return ui('cmd.needsList');
      if (needs === 'media' && !editorCaptions.mediaOf(element)) return ui('cmd.needsMedia');
      if (needs === 'captioned' && !(editorCaptions.mediaOf(element) && editorCaptions.mediaOf(element).querySelector(':scope > track[data-asset]'))) return ui('cmd.needsCaptions');   // (round 23A)
      if (needs === 'image' && !element.matches('img, .image-frame') && !element.querySelector(':scope > img')) return ui('cmd.needsImage');
      return '';
    },
    /** All rows: the actions, then "Go to" every slide. */
    entries() {
      const rows = COMMANDS.filter(command => !this.isLeftOut(command[0])).map(([id, label, keys, run, needs]) => ({ id, group: MENU_OF[id] || 'edit', label: ui(label), words: COMMAND_WORDS[id] || '', keys, run, reason: this.blockedReason(needs) }));
      editor.modelScenes().forEach((scene, index) => rows.push({ id: 'go-' + scene.getAttribute('data-name'), group: 'go', label: ui('cmd.goTo', { number: index + 1, title: scene.getAttribute('data-title') || scene.getAttribute('data-name') }), keys: '', run: () => editor.select(scene), reason: '' }));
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
    settingRow(tab, label, where, words, target, reason) {
      const lower = (label + ' ' + where).toLowerCase();
      const extra = Object.keys(SEARCH_WORDS).filter(word => lower.includes(word)).map(word => SEARCH_WORDS[word]).join(' ');
      return { id: 'set:' + tab + ':' + target.attribute + '=' + target.value + ':' + target.nth + (target.choose !== undefined ? ':' + target.choose : ''), group: 'settings', setting: true,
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
      if (target.choose !== undefined && control.value === target.choose && target.quiet) showToast(ui('cmd.alreadySo'));
      if (target.choose !== undefined && control.value !== target.choose) {
        control.value = target.choose;
        control.dispatchEvent(new Event('change', { bubbles: true }));   // as a choice made by hand: one undo step
      }
      // (a change can draw the panel again: point at the field as it is now)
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
        const stand = now.hidden ? now.nextElementSibling : null;   // (a select shown as icons, swatches or a gallery button: the keyboard goes to what replaces it)
        const focused = stand && (stand.matches('button') ? stand : stand.querySelector('button')) || now;
        focused.focus({ preventScroll: true });
        if (focused.matches('textarea, input[type="text"]')) focused.setSelectionRange(focused.value.length, focused.value.length);   // (the caret after the words: typing adds to them)
        setTimeout(() => field.classList.remove('is-found'), 2200);
      });
    },
    openPalette() {
      if (this.palette) return;
      editorTools.closeMenu();
      editorLayers.closeHistory();
      // where the keyboard and the selected words were: back there when it closes (Backspace then edits that text again,
      // Bold works on those words)
      const selection = window.getSelection();
      this.before = { active: document.activeElement, ranges: selection ? Array.from({ length: selection.rangeCount }, (_, i) => selection.getRangeAt(i).cloneRange()) : [] };
      const box = document.createElement('div');
      box.className = 'editor-palette';
      box.setAttribute('role', 'dialog');
      box.setAttribute('aria-modal', 'true');   // (Tab stays in it)
      box.setAttribute('aria-label', ui('cmd.title'));
      box.innerHTML = '<div class="palette-search">' + uiIcon('search') + '<input class="palette-input" role="combobox" aria-expanded="true" aria-controls="editorPaletteList" aria-label="' + escapeHtml(ui('cmd.title')) + '" spellcheck="false" autocomplete="off" placeholder="' + escapeHtml(ui('cmd.placeholder')) + '"></div>' +
        '<div class="palette-list" id="editorPaletteList" role="listbox"></div>' +
        '<p class="palette-foot"><span><kbd>↑</kbd><kbd>↓</kbd> ' + escapeHtml(ui('cmd.footMove')) + '</span><span><kbd>Enter</kbd> ' + escapeHtml(ui('cmd.footRun')) + '</span><span><kbd>Esc</kbd> ' + escapeHtml(ui('cmd.footClose')) + '</span></p>';
      editor.element.appendChild(box);
      const input = box.querySelector('.palette-input');
      this.palette = { box, input, list: box.querySelector('.palette-list'), rows: [], index: 0, all: this.entries() };
      input.addEventListener('input', () => this.showRows());
      box.addEventListener('click', event => { const row = event.target.closest('.palette-row'); if (row) this.runRow(Number(row.dataset.index)); });
      box.addEventListener('pointermove', event => { const row = event.target.closest('.palette-row'); if (row) this.highlight(Number(row.dataset.index)); });
      this.paletteOutside = event => { if (!box.contains(event.target)) this.closePalette(!editorCanvas.stageElement.contains(event.target)); };   // a click on the slide goes there
      document.addEventListener('pointerdown', this.paletteOutside, true);
      this.showRows();
      input.focus();
    },
    /** The rows that fit what is typed, best first, in groups (the group of the best row first). Nothing typed: the last used
        actions, then every action by menu. */
    showRows() {
      const state = this.palette;
      const query = state.input.value.trim();
      let rows;
      if (!query) {
        const recent = this.recent().map(id => state.all.find(row => row.id === id)).filter(Boolean).map(row => ({ ...row, group: 'recent' }));
        const order = Object.keys(PALETTE_GROUPS);
        rows = recent.concat(state.all.filter(row => !row.setting && row.group !== 'go' && !recent.some(item => item.id === row.id)).sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group)));
      } else {
        // a setting counts by its own name, its place and everyday words; an action by its name and everyday words
        rows = state.all.map(row => ({ row, score: commandScore(row.label, row.setting ? row.search : row.words, query) })).filter(item => item.score)
          // best tier first; then one that can run now (a greyed one says what it needs), an action before a setting, the closer fit
          .sort((a, b) => Math.floor(b.score / 100) - Math.floor(a.score / 100) || (a.row.reason ? 1 : 0) - (b.row.reason ? 1 : 0) || (a.row.setting ? 1 : 0) - (b.row.setting ? 1 : 0) || b.score - a.score).map(item => item.row);
      }
      if (query.length >= 2) {   // the words typed, looked for in the slides: the last row (the Find bar opens on them); an open Find bar keeps its own matches
        const { text, matches, current } = editorFind;
        editorFind.text = query;
        editorFind.scan(false);
        const count = editorFind.matches.length;
        Object.assign(editorFind, { text, matches, current });
        rows.splice(59);   // (the cut to 60 below keeps this row)
        rows.push({ id: 'find-words', group: 'find', label: ui('cmd.findWords', { text: query, count }), keys: '', words: '', run: () => { editorFind.text = query; editorFind.open(); }, reason: '' });
      }
      const groups = new Map();
      rows.slice(0, 60).forEach(row => groups.set(row.group, (groups.get(row.group) || []).concat(row)));
      state.rows = [...groups.values()].flat();
      state.index = query ? 0 : Math.max(0, state.rows.findIndex(row => !row.reason));   // (a greyed first row: Enter says what it needs)
      let at = 0;
      state.list.innerHTML = state.rows.length ? [...groups].map(([group, items]) => {
        const [icon, heading] = PALETTE_GROUPS[group];
        return '<div class="palette-group" role="group" aria-label="' + escapeHtml(ui(heading)) + '"><p class="palette-heading" aria-hidden="true">' + escapeHtml(ui(heading)) + '</p>' + items.map(row => {
          const index = at++;
          return '<div class="palette-row' + (row.reason ? ' is-disabled' : '') + '" role="option" data-index="' + index + '" id="paletteRow' + index + '">' + uiIcon(COMMAND_ICONS[row.id] || icon) +
            '<span class="palette-text"><span class="palette-label">' + escapeHtml(row.label) + (row.reason ? ' <small>' + escapeHtml(row.reason) + '</small>' : '') + '</span>' +
            (row.where ? '<small class="palette-where">' + escapeHtml(row.where) + '</small>' : '') + '</span>' +
            (row.keys ? '<span class="palette-keys">' + keycapsHtml(row.keys) + '</span>' : '') + '</div>';
        }).join('') + '</div>';
      }).join('') : emptyState('search', 'cmd.nothingTitle', 'cmd.nothing');
      // nothing selected: the settings of an element can't be found yet; say how
      if (query && !editorCanvas.selected) state.list.insertAdjacentHTML('beforeend', '<p class="palette-hint">' + escapeHtml(ui('cmd.selectForSettings')) + '</p>');
      this.highlight(state.index);
    },
    highlight(index) {
      const state = this.palette;
      if (!state) return;
      if (!state.rows.length) { state.input.removeAttribute('aria-activedescendant'); return; }   // (nothing found: no row to point at)
      state.index = clamp(index, 0, state.rows.length - 1);
      state.list.querySelectorAll('.palette-row').forEach(row => { const on = Number(row.dataset.index) === state.index; row.classList.toggle('is-current', on); if (on) row.setAttribute('aria-selected', 'true'); else row.removeAttribute('aria-selected'); });
      const current = state.list.querySelector('#paletteRow' + state.index);
      if (current) { if (state.index) current.scrollIntoView({ block: 'nearest' }); else state.list.scrollTop = 0; state.input.setAttribute('aria-activedescendant', current.id); }   // (the first row: its heading shows too)
    },
    onPaletteKey(event) {
      const state = this.palette;
      if ((event.ctrlKey || event.metaKey) && !event.altKey) {
        const key = event.key.toLowerCase();
        if (key === 'k') { event.preventDefault(); this.closePalette(true); return true; }   // Ctrl+K again closes it
        if (key === 's') { this.closePalette(true); return false; }   // Ctrl+S saves, as always
        return true;   // Ctrl+A, C, V, Z edit the typing field
      }
      if (event.key === 'Escape') { event.preventDefault(); this.closePalette(true); return true; }
      const step = event.key === 'ArrowDown' || (event.key === 'Tab' && !event.shiftKey) ? 1 : event.key === 'ArrowUp' || event.key === 'Tab' ? -1 : 0;   // (Tab stays in the window: the next row)
      if (step) { event.preventDefault(); this.highlight((state.index + step + state.rows.length) % (state.rows.length || 1)); return true; }   // (the last row is followed by the first)
      if (event.key === 'Enter') { event.preventDefault(); this.runRow(state.index); return true; }
      return true;   // typing in the field: nothing reaches the slide
    },
    runRow(index) {
      const row = this.palette && this.palette.rows[index];
      if (!row) return;
      if (row.reason) { showToast(row.reason); return; }
      this.closePalette(true);   // the keyboard and the selected words where they were (Bold, Accent use them)
      this.remember(row.id);
      if (row.id.startsWith('go-') || row.id === 'find-words' || row.setting) { runSafely('editor command: ' + row.id, row.run); return; }
      this.runCommand(row.id);
    },
    /** True when it was open. restore: the keyboard and the selected words back where they were. */
    closePalette(restore) {
      if (!this.palette) return false;
      fadeOut(this.palette.box);
      this.palette = null;
      document.removeEventListener('pointerdown', this.paletteOutside, true);
      const before = this.before;
      this.before = null;
      if (restore && before && before.active && before.active.isConnected && before.active !== document.body) {
        before.active.focus({ preventScroll: true });
        const selection = window.getSelection();
        const ranges = before.ranges.filter(range => range.startContainer.isConnected);
        if (selection && ranges.length) { selection.removeAllRanges(); ranges.forEach(range => selection.addRange(range)); }
      }
      return true;
    },
    recent() {
      try { return JSON.parse(localStorage.getItem(DECK_ID + '-editor.recent') || '[]').filter(id => typeof id === 'string').slice(0, 5); } catch (e) { return []; }
    },
    remember(id) {
      if (id.startsWith('go-') || id.startsWith('set:')) return;   // (a setting depends on the selection)
      try { localStorage.setItem(DECK_ID + '-editor.recent', JSON.stringify([id].concat(this.recent().filter(other => other !== id)).slice(0, 5))); } catch (e) { /* no storage: no list */ }
    },

    /* ======== SELECTION BAR ======== */

    /** The bar above the selection (screen coordinates; it lives outside the canvas, so a click on it never selects). */
    placeBar() {
      if (!editor.element) return;
      runSafely('tips', () => this.tipFor(editorCanvas.selected));
      this.updateStatus();
      let bar = editor.element.querySelector('.editor-quickbar');
      const element = editorCanvas.selected;
      const outline = editorCanvas.stageElement && editorCanvas.stageElement.querySelector('.editor-selection');
      const members = editorTools.group.length > 1 ? editorTools.group.filter(item => item.isConnected) : null;   // several selected: a bar for all of them
      const hidden = !element || !outline || (outline.hidden && !members) || (editorTools.playStep >= 0 && !editorMotion.recording) ||
        editor.element.classList.contains('is-moving') || editor.element.classList.contains('is-dragging-handle') || !editorCanvas.scene || !editorCanvas.scene.contains(element);
      if (hidden) { if (bar) bar.hidden = true; this.barFor = null; return; }
      if (!bar) {
        bar = document.createElement('div');
        bar.className = 'editor-quickbar';
        bar.setAttribute('role', 'toolbar');
        bar.setAttribute('aria-label', ui('cmd.barLabel'));
        bar.addEventListener('pointerdown', event => event.preventDefault());   // a text keeps its selected words (Bold, Accent)
        editor.element.appendChild(bar);
      }
      // an upright tablet: the bar sits in the room under the slide, not on it; a phone lying down: in the status bar's row
      const lying = !editorFilmstrip.active() && editorTouch.on && window.innerHeight < 500, docked = editorFilmstrip.active() || lying;
      const slot = editor.element.querySelector(lying ? '.editor-statusbar' : '.editor-bottom-bar');
      if (slot && bar.parentElement !== (docked ? slot : editor.element)) (docked ? slot : editor.element).appendChild(bar);
      const textOf = item => item.isContentEditable || !!item.querySelector('[contenteditable="true"]');
      const isText = textOf(element);
      const isImage = element.matches('img, .image-frame') || !!element.querySelector(':scope > img');
      const locked = (!members && editorLayers.isLocked(element));
      const memberLocked = !!members && members.some(item => editorLayers.isLocked(item));   // several: a locked one stays where it is (Align, Appear), but it is not deleted or restyled
      // a button: a small picture when it has one (its name is the tooltip and the screen reader's label), else its short text
      const button = (action, label, title, icon) => '<button data-action="' + action + '"' + (icon ? ' class="is-icon" aria-label="' + escapeHtml(ui(title || label)) + '"' : '') + ((locked && action !== 'command-palette') || (memberLocked && ['group-delete', 'bar-styles'].includes(action)) ? ' disabled' : '') + ' title="' + escapeHtml(ui(title || label)) + '">' + (icon ? uiIcon(icon) : escapeHtml(ui(label))) + '</button>';
      const gap = '<span class="quickbar-gap"></span>';
      const html = members ? '<span class="quickbar-count">' + escapeHtml(ui('cmd.barCount', { count: members.length })) + '</span>' +
          (members.some(textOf) ? button('bar-styles', 'cmd.barStyles', 'cmd.styles') + gap : '') +
          button('bar-align', 'cmd.barAlign', 'cmd.align') + button('bar-appear', 'cmd.barAppear', 'cmd.appearTogether') + gap +
          button('group-make', 'cmd.barGroup', 'cmd.group') + button('duplicate', 'cmd.barDuplicate', 'cmd.duplicate', 'copy') + button('group-delete', 'cmd.barDelete', 'cmd.delete', 'trash')
        : (editorTouch.on && (element.matches('.chart, .count-up, .stat, table') || editorEffects.hasGrid(element)) ? button('touch-numbers', 'editor.touchNumbers', 'editor.touchNumbersTooltip') : '') + (isText && editorTouch.on ? button('touch-edit-text', 'editor.touchEditText', 'editor.touchEditTextTooltip') : '') + (isText ? button('bar-styles', 'cmd.barStyles', 'cmd.styles') + button('bold', 'cmd.barBold', 'cmd.bold') + button('accent', 'cmd.barAccent', 'cmd.accent', 'highlighter') + button('plain', 'cmd.barPlain', 'cmd.plain', 'plainText') +
          button('bar-smaller', 'cmd.barSmaller', 'cmd.smaller') + button('bar-bigger', 'cmd.barBigger', 'cmd.bigger') + gap : '') +
        (isImage ? button('replace-image', 'cmd.barReplace', 'cmd.replaceImage', 'image') + gap : '') +
        (editorCanvas.isFree(element) ? button('bar-align', 'cmd.barAlign', 'cmd.alignOnSlide') + button('to-front', 'cmd.barFront', 'cmd.toFront', 'toFront') + button('to-back', 'cmd.barBack', 'cmd.toBack', 'toBack') + gap : '') +
        button('bar-animate', 'cmd.barAnimate', 'cmd.animate', 'animations') + button('duplicate', 'cmd.barDuplicate', 'cmd.duplicate', 'copy') + button('delete', 'cmd.barDelete', 'cmd.delete', 'trash') +
        '<button data-action="bar-more" class="is-icon" title="' + escapeHtml(ui('cmd.more')) + '" aria-label="' + escapeHtml(ui('cmd.more')) + '">' + uiIcon('more') + '<span class="quickbar-more-word">' + escapeHtml(ui('editor.touchMoreWord')) + '</span></button>';   // ("⋯ More" on a small screen: css/13)
      if (bar.dataset.html !== html) { bar.innerHTML = html; bar.dataset.html = html; }
      const glides = !bar.hidden && this.barFor !== element;   // (shown already, now for another element: it glides there)
      bar.hidden = false;
      if (docked) { bar.style.left = bar.style.top = bar.style.maxWidth = ''; editorTouch.updateCues(bar); return; }
      const area = editorCanvas.stageElement.closest('.editor-canvas').getBoundingClientRect();
      bar.style.maxWidth = Math.max(160, area.width - 8) + 'px';   // (it wraps to a second row rather than leave the canvas)
      const box = members ? members.map(item => item.getBoundingClientRect()).reduce((all, one) => {   // all of them together
        const left = Math.min(all.left, one.left), top = Math.min(all.top, one.top), right = Math.max(all.right, one.right), bottom = Math.max(all.bottom, one.bottom);
        return { left, top, right, bottom, width: right - left, height: bottom - top };
      }) : outline.getBoundingClientRect();
      const ours = members || [element];   // what the bar may lie next to, not on
      // above it (clear of the turn handle) or below it (clear of the move grip): the first that fits in the canvas and
      // covers no other element; neither: at the top of the canvas
      const free = editorCanvas.isFree(element), handle = CONFIG.editor.handlePx;
      const grip = free || outline.classList.contains('can-reorder') || !!members;   // a layout block's move grip sits below it
      const width = bar.offsetWidth, height = bar.offsetHeight;
      const left = clamp(box.left + box.width / 2 - width / 2, area.left + 4, area.right - width - 4);
      const coversOthers = top => [[0.1, 0.5], [0.5, 0.5], [0.9, 0.5]].some(([x, y]) => document.elementsFromPoint(left + width * x, top + height * y).some(node =>
          editorCanvas.scene.contains(node) && node !== editorCanvas.scene && !node.matches('.content') && !ours.some(item => node.contains(item) || item.contains(node))));
      const fits = top => top >= area.top + 4 && top + height <= area.bottom - 4;
      const candidates = [box.top - height - (free ? handle * 3.6 : 10), box.bottom + (grip ? handle * 3 : 10)].filter(fits);
      // (never over another element: it would take the clicks meant for that one, e.g. a right-click; tried in v186)
      bar.style.visibility = 'hidden';   // what lies under the bar's place, not the bar itself (hidden once for all the places tried: round 30A)
      const top = candidates.find(candidate => !coversOthers(candidate)) ?? area.top + 4;
      bar.style.visibility = '';
      bar.classList.toggle('is-gliding', glides);
      this.barFor = element;
      bar.style.left = left + 'px';
      bar.style.top = top + 'px';
      this.fadeBar();
      editorTouch.updateCues(bar);   // (it scrolls sideways on a phone: an arrow where more is hidden)
    },
    /** The farther the pointer from the bar, the fainter it is; far away it lets clicks through (it never stays in the way). */
    fadeBar() {
      const bar = editor.element && editor.element.querySelector('.editor-quickbar');
      if (!bar || bar.hidden || !this.pointerAt) return;
      if (editorTouch.on) { bar.style.opacity = ''; bar.classList.remove('is-faded'); return; }   // (a finger is not near it between taps)
      const box = bar.getBoundingClientRect();
      const distance = Math.hypot(Math.max(box.left - this.pointerAt.x, 0, this.pointerAt.x - box.right), Math.max(box.top - this.pointerAt.y, 0, this.pointerAt.y - box.bottom));
      const opacity = this.pointerAt.onSlide ? clamp(1 - (distance - CONFIG.editor.barNearPx) / CONFIG.editor.barFadePx, 0, 1) : 1;   // (only a pointer on the slide fades it; one in a panel or gallery does not)
      bar.style.opacity = opacity;
      bar.classList.toggle('is-faded', opacity < 0.35);
    },
    /** The bar's own buttons (Animate, ⋯, text size) and the docks' 📌. True when handled. */
    runAction(action, button) {
      if (editorTouch.runAction(action, button)) return true;   // the compact top bar, ✎ Edit text (20f)
      if (action === 'media-inventory') { mediaInventory.open(); return true; }   // All slides › Pictures and media… (round 12A)
      if (action === 'link-map') { linkMap.open(); return true; }   // All slides › Links between slides… (round 19A)
      if (action === 'pin-left' || action === 'pin-right') { this.pin(action.slice(4)); return true; }   // 📌 on a dock
      if (action === 'toggle-tips') { this.showTips(!this.tipsShown()); showToast(ui(this.tipsShown() ? 'editor.tipsOn' : 'editor.tipsOff')); return true; }
      if (action === 'text-italic') { editorCanvas.formatSelection('i'); this.hideTextBar(); return true; }
      if (action === 'text-link') { this.openLinkField(); return true; }
      if (action === 'text-marker') { editorCanvas.formatSelection('marker'); this.hideTextBar(); return true; }
      if (action === 'text-strike') { editorCanvas.formatSelection('s'); this.hideTextBar(); return true; }
      if (action === 'text-underline' || action === 'text-sup' || action === 'text-sub') { editorCanvas.formatSelection(action.slice(5).replace('underline', 'u')); this.hideTextBar(); return true; }
      if (action === 'text-smaller' || action === 'text-bigger') { editorCanvas.formatSelection('size', action === 'text-bigger' ? CONFIG.editor.textSizeStep : 1 / CONFIG.editor.textSizeStep); return true; }   // the words stay selected: click again
      if (action === 'text-colours') { const row = editor.element.querySelector('.editor-textbar-colours'); row.hidden = !row.hidden; this.placeTextBar(); return true; }
      if (action === 'text-colour') { editorCanvas.formatSelection('colour', button.getAttribute('data-colour')); return true; }
      if (action === 'view-timeline') { editorTimeline.toggle(); return true; }
      if (action === 'bar-smaller' || action === 'bar-bigger') { editorLayers.stepTextSize(action === 'bar-bigger' ? 1 : -1); return true; }
      if (action === 'bar-align') {   // line them up, spread them (several selected); one: on the slide
        const item = (run, label) => '<button data-action="bar-run" data-run="' + run + '">' + escapeHtml(ui(label)) + '</button>';
        const several = editorTools.group.length > 1;
        editorLayers.openList(button, 'editor-align-menu', (several ? '' : '<p class="editor-note">' + escapeHtml(ui('editor.alignOnSlide')) + '</p>') + item('align-left', 'editor.alignLefts') + item('align-centre', 'editor.alignCentres') + item('align-right', 'editor.alignRights') + '<hr>' +
          item('align-top', 'editor.alignTops') + item('align-middle', 'editor.alignMiddles') + item('align-bottom', 'editor.alignBottoms') +
          (several ? '<hr>' + item('spread-across', 'editor.spreadAcross') + item('spread-down', 'editor.spreadDown') + '<hr>' + item('same-width', 'editor.matchWidth') + item('same-height', 'editor.matchHeight') + '<hr>' + item('arrange-grid', 'editor.arrangeGrid') + (editorTools.group.length === 2 ? item('swap-places', 'editor.swapPlaces') : '') : ''));
        return true;
      }
      if (action === 'bar-appear') {   // how they appear together
        const item = (run, label) => '<button data-action="bar-run" data-run="' + run + '">' + escapeHtml(ui(label)) + '</button>';
        editorLayers.openList(button, 'editor-align-menu', '<p class="editor-note">' + escapeHtml(ui('editor.groupAppearNote')) + '</p>' +
          item('group-appear-sequence', 'editor.groupAppearSequence') + item('group-appear-clicks', 'editor.groupAppearClicks') + item('group-appear-together', 'editor.groupAppearTogether') + '<hr>' +
          '<p class="editor-note">' + escapeHtml(ui('editor.staggerList', { ms: editorTools.staggerStep ?? CONFIG.editor.staggerMs })) + '</p>' +
          item('stagger-forward', 'editor.staggerForward') + item('stagger-reverse', 'editor.staggerReverse') + item('stagger-middle', 'editor.staggerMiddle') + item('stagger-random', 'editor.staggerRandom'));
        return true;
      }
      if (action === 'bar-run') {   // an item of those lists: the panel's own button does it
        editorLayers.closeHistory();
        editor.runAction(button.dataset.run, button);
        return true;
      }
      if (action === 'bar-styles') {   // the text styles under the button
        editorGallery.open(button, 'editor-styles-menu', editorLayers.textStylesHtml(editorCanvas.selected, true));
        return true;
      }
      if (action === 'bar-transition') {   // the slide's transitions (the pointer on one plays it on the canvas)
        editorGallery.open(button, 'editor-transition-menu', editor.transitionGalleryHtml(), tile => {
          editorLayers.previewTransition(tile.dataset.preview.slice(2));
          return () => editorLayers.stopPreview();
        });
        return true;
      }
      if (action === 'language-menu') { editorLanguages.openMenu(button); return true; }
      if (action === 'bar-pick') {   // a panel field with pictured choices (font, border, space inside, shadow, speed)
        editorGallery.openField(button);
        return true;
      }
      if (action === 'bar-gradient') {   // the slide's background: colours, gradients, pictures
        editorGallery.open(button, 'editor-gradient-menu', editorTools.backgroundGalleryHtml(), tile => editorTools.previewBackground(tile));
        if (editorLayers.historyList) editorTools.fillBackgroundPictures(editorLayers.historyList);
        return true;
      }
      if (action === 'bar-theme') {   // the themes (the pointer on one shows it on the slides until it leaves)
        editorGallery.open(button, 'editor-theme-menu', editor.themePaneHtml(), tile => colorSettings.tryOut(tile.dataset.preview));
        return true;
      }
      if (action === 'bar-animate') {   // the quick animations under the button (the pointer over one plays it)
        editorGallery.open(button, 'editor-quick-menu', editorMotion.quickHtml(), tile => editorMotion.previewQuick(tile));
        return true;
      }
      if (action === 'bar-more') {   // the full right-click menu, at the bar
        const box = button.getBoundingClientRect();
        if (document.activeElement && document.activeElement.isContentEditable) document.activeElement.blur();
        editorTools.focusBeforePointer = null;
        editorTools.openMenu({ target: editorCanvas.selected, clientX: box.left, clientY: box.bottom + 4, preventDefault() {} });
        return true;
      }
      return false;
    },

    /* ======== NUMBER LABELS ======== */

    /** Drag on the name of a number field: its value follows (Shift: ×10, Alt: ×0.1); the change is written once, at the end. */
    startScrub(event) {
      const name = event.target.closest('.editor-field > span');
      const input = name && name.parentElement.querySelector(':scope > input[type="number"]');
      if (!input || input.disabled || event.button !== 0) return false;
      event.preventDefault();
      let start = Number(input.value) || 0;
      const startX = event.clientX;
      const size = { '--w': 'width', '--h': 'height' }[input.dataset.elementField];
      if (size && !start && editorCanvas.selected) start = Math.round(parseFloat(getComputedStyle(editorCanvas.selected)[size]) || 0);   // 0: as big as its content; start from what it is
      const step = Number(input.step) > 0 ? Number(input.step) : 1;
      const min = input.min === '' ? -Infinity : Number(input.min), max = input.max === '' ? Infinity : Number(input.max);
      let moved = false;
      document.body.classList.add('is-scrubbing');
      const onMove = moveEvent => {
        const dx = moveEvent.clientX - startX;
        if (!moved && Math.abs(dx) < 3) return;
        moved = true;
        const factor = moveEvent.shiftKey ? 10 : moveEvent.altKey ? 0.1 : 1;
        const value = clamp(start + Math.round(dx / 2) * step * factor, min, max);
        input.value = Math.round(value * 100) / 100;
      };
      const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        document.body.classList.remove('is-scrubbing');
        if (!moved) { input.focus(); input.select(); return; }   // a click: type a value
        if (Number(input.value) !== start) input.dispatchEvent(new Event('change', { bubbles: true }));   // one undo step
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      return true;
    },

    /* ======== EMPTY SLIDE ======== */

    /** The hint in the middle of an empty slide (nothing on it yet). */
    /** Pictures dragged from the desktop or a folder onto the slide become image blocks (as a pasted screenshot does,
        one undo step each); the slide shows a frame while they are over it. A picture, video or sound under the pointer takes
        a file of its own kind in place of its own (Replace). */
    setUpDropping(canvas) {
      if (!canvas) return;
      const hasFiles = event => Array.from((event.dataTransfer && event.dataTransfer.types) || []).includes('Files');
      if (!this.windowGuarded) {   // a file dropped beside the slide (the list, the panel, the bar) never opens in place of the editor
        this.windowGuarded = true;
        ['dragover', 'drop'].forEach(type => window.addEventListener(type, event => { if (hasFiles(event)) event.preventDefault(); }));
      }
      // the kind of media under the pointer: its picture, video or sound element, the file type it takes and its drop label
      const KINDS = [['img', /^image\//, 'editor.dropReplace'], ['video', /^video\/(mp4|webm)$/, 'editor.dropReplaceVideo'], ['audio', /^audio\//, 'editor.dropReplaceSound']];
      const mediaOf = target => {
        const block = target && target.closest && editorCanvas.scene && editorCanvas.scene.contains(target) ? target.closest('img, video, .video-frame, .sound-badge') : null;   // (on the slide only, not the logo drawn beside it)
        const media = block && (block.matches('img, video') ? block : block.querySelector('video, audio'));
        return media ? { block, media, kind: KINDS.find(([tag]) => media.matches(tag)) } : null;
      };
      let marked = null;
      const mark = (event, over) => {
        const target = over ? mediaOf(event.target) : null;
        if (marked && marked !== (target && target.block)) marked.classList.remove('is-drop-target');
        marked = target && target.block;
        if (marked) marked.classList.add('is-drop-target');
        canvas.classList.toggle('is-dropping', !!over);
        canvas.dataset.dropLabel = over ? ui(target ? target.kind[2] : 'editor.dropAdd') : '';
      };
      canvas.addEventListener('dragover', event => {
        if (!hasFiles(event)) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = 'copy';
        mark(event, true);
      });
      canvas.addEventListener('dragleave', event => { if (!canvas.contains(event.relatedTarget)) mark(event, false); });
      canvas.addEventListener('drop', event => {
        if (!hasFiles(event)) return;
        event.preventDefault();
        const target = mediaOf(marked);
        mark(event, false);
        if (editorTools.playStep >= 0) editorTools.stopPlaying();
        const files = Array.from(event.dataTransfer.files);
        if (target) {   // the block under the pointer takes the first file that fits it
          const file = files.find(item => target.kind[1].test(item.type));
          if (file) editorCanvas.replaceMedia(target.media, file); else showToast(ui('editor.dropWrongKind'));
          return;
        }
        const page = files.find(file => /\.html?$/i.test(file.name));   // (another presentation: the import window)
        const media = files.find(file => /^video\/(mp4|webm)$/.test(file.type) || /^audio\//.test(file.type));
        const images = files.filter(file => /^image\//.test(file.type)).slice(0, 8);
        if (page) { page.text().then(html => editor.openImportDialog(html, page.name)).catch(() => showToast(ui('editor.importUnreadable'))); return; }
        if (!images.length && !media) { showToast(ui('cmd.dropOnlyImages')); return; }
        if (!images.length) {   // a video or sound: a new block holding it
          const kind = media.type.startsWith('video') ? 'video' : 'sound';
          editorCanvas.readFile(media, dataUrl => editorCanvas.insertMediaFile(kind, media, dataUrl, () => editorCanvas.newBlock(kind)), { kind: 'insert-media', slide: editor.selected.getAttribute('data-name'), media: kind });
          return;
        }
        const holder = event.target.closest && event.target.closest('.image-placeholder');   // ("Your image here": the first picture fills it)
        if (holder) editorCanvas.fillPlaceholder(holder, images.shift());
        images.forEach(file => editorTools.pasteImage(file));
      });
    },
    /** Selects the first block of the slide's content that reaches below its bottom edge, and says what to do with it. */
    selectOverflowing() {
      const block = editorCanvas.contentOverflows();
      if (!block) return;
      editorCanvas.selectElement(block);
      showToast(ui('cmd.overflowPicked'));
    },
    /** A slide whose content runs off its bottom edge (a new block pushed it down): a warning in the status bar. */
    checkOverflow() {
      const flag = editor.element && editor.element.querySelector('.status-overflow');
      if (!flag) return;
      const scene = editorCanvas.scene;
      const over = editorCanvas.contentOverflows();   // (a block of the slide's content below its bottom edge)
      const name = scene ? scene.dataset.name : '';
      if (over && this.overflowSeen !== name + ':over' && this.overflowSeen === name + ':ok') showToast(ui('cmd.overflowNow'));   // (this change made it too full)
      this.overflowSeen = name + (over ? ':over' : ':ok');
      flag.hidden = !over;
      flag.textContent = over ? ui('cmd.overflow') : '';
      flag.title = over ? ui('cmd.overflowTooltip') : '';
    },
    /** The tip for this kind of element, the first time one is selected in this browser (TIPS). */
    tipFor(element) {
      if (!element || element === this.tippedElement || editorTools.playStep >= 0) return;
      this.tippedElement = element;
      const tip = TIPS.find(([selector]) => element.matches(selector));
      if (!tip || document.querySelector('.editor-dialog:not([hidden]) .data-grid')) return;   // (not over the grid window: the toast would cover its buttons)
      let seen = [];
      try { seen = JSON.parse(localStorage.getItem(TIPS_KEY) || '[]'); } catch (e) { return; }   // (no storage: no tips, never the same one again and again)
      if (!Array.isArray(seen) || seen.includes(tip[1])) return;
      seen.push(tip[1]);
      try { localStorage.setItem(TIPS_KEY, JSON.stringify(seen)); } catch (e) { return; }
      showToast(keyWords(ui(tip[1])), 'info');
    },
    resetTips() {
      try { localStorage.removeItem(TIPS_KEY); } catch (e) { /* no storage */ }
      this.tippedElement = null;
      showToast(ui('cmd.tipsReset'));
    },
    showHint() {
      const box = editorCanvas.stageElement && editorCanvas.stageElement.closest('.editor-canvas');
      if (!box) return;
      let hint = box.querySelector('.editor-empty-hint');
      const scene = editorCanvas.scene;
      const empty = !!scene && !Array.from(scene.querySelectorAll('.content > *, :scope > .is-free')).some(node => !node.matches('.speaker-notes'));
      if (!empty) { if (hint) hint.hidden = true; return; }
      if (!hint) {
        hint = document.createElement('div');
        hint.className = 'editor-empty-hint';
        hint.innerHTML = emptyState('slide', 'cmd.hintTitle', 'cmd.hintDoubleClick') + '<ul><li>' + escapeHtml(ui('cmd.hintInsert')) + '</li><li>' + escapeHtml(ui('cmd.hintFind')) + '</li><li>' + escapeHtml(ui('cmd.hintDrop')) + '</li></ul>';
        box.appendChild(hint);
      }
      hint.hidden = false;
    },
  };
