//@ Section 20c: editorCommands methods for find an action (the command palette: search, run, recent actions).
//@ inside: const editorCommands = { ... } (from 20c-commands-spelling)
//@ uses: editor, editorCanvas, state, escapeHtml, editorTools, editorLayers, editorWelcome, showToast, deck, menuMode, slideHeadingOf, titleOf, MENU_ONLY, COMMAND_INTERNET (from 20c-editor-commands-2, 17-editor-core-editor, 18-editor-canvas, 02-state, 03-helpers, 19-tools-animations-2, 20-editor-extras, 20e-editor-welcome, 03c-interface, 20c-commands-menu-mode, 20c-commands-menu-table)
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
    SHARE_PALETTE_FOLDED: ['export-clean', 'export-no-presenter', 'export-slides-only', 'review-copy', 'show-pack', 'narrated-copy', 'reading-version', 'save-pictures', 'export-carousel', 'print-handout', 'print-lines', 'print-cues', 'export-video', 'record-take'],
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
    openPalette(textFirst) {   // (textFirst: the Find button: the words found in the slides come before the actions)
      if (this.palette) return;
      const fromMenu = this.menu ? this.menu.button : (focusReturn.origin && focusReturn.origin.isConnected ? focusReturn.origin : null);   // (opened from a menu: Esc gives the keyboard back to that menu's button)
      this.closeMenu();   // (an open menu of the menu bar never stays drawn over Find an action)
      editorTools.closeMenu();
      editorLayers.closeHistory();
      if (editorWelcome.layer) editorWelcome.end();   // (the start screen and the palette never stack)
      // where the keyboard and the selected words were: back there when it closes (Backspace then edits that text again,
      // Bold works on those words)
      const selection = window.getSelection(), kept = fromMenu && this.textBeforeMenu && this.textBeforeMenu.length ? this.textBeforeMenu : null;   // (opened from a menu by a press: the words selected before that press, G5)
      this.textBeforeMenu = null;
      this.before = { active: fromMenu || document.activeElement, fromMenu: !!fromMenu, ranges: kept || (selection ? Array.from({ length: selection.rangeCount }, (_, i) => selection.getRangeAt(i).cloneRange()) : []) };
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
      this.palette = { box, input, list: box.querySelector('.palette-list'), rows: [], index: 0, all: this.entries(), textFirst: !!textFirst };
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
        const forSelection = editorCanvas.selected ? state.all.filter(row => row.setting && !row.reason && !recent.some(item => item.id === row.id)).slice(0, 4).map(row => ({ ...row, group: 'selection' })) : [];   // (what can be set on the selected element, a few)
        rows = recent.concat(forSelection, state.all.filter(row => !row.setting && row.group !== 'go' && !recent.some(item => item.id === row.id)).sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group) || (a.full ? 1 : 0) - (b.full ? 1 : 0)));   // (Simple rows first in each group: the All menus chip is for the rest)
      } else {
        rows = this.matchRows(state.all, query);
      }
      if (query.length >= 2) {   // the words typed, looked for in the slides: the last row (the Find bar opens on them) when there is a match; an open Find bar keeps its own matches
        const { text, matches, current } = editorFind;
        editorFind.text = query;
        editorFind.scan(false);
        const count = editorFind.matches.length;
        Object.assign(editorFind, { text, matches, current });
        rows.splice(59);   // (the cut to 60 below keeps this row)
        if (count) rows[state.textFirst ? 'unshift' : 'push']({ id: 'find-words', group: 'find', label: ui('cmd.findWords', { text: query, count }), keys: '', words: '', run: () => { editorFind.text = query; editorFind.open(); }, reason: '' });
      }
      const groups = new Map();
      const shown = rows.slice(0, 60), later = query ? shown.filter((row, at) => row.reason && at > 0) : [];   // (a search: greyed rows come after every row that can run, in groups of their own; a greyed best fit stays first: Enter says what it needs, round 302)
      shown.filter(row => !later.includes(row)).concat(later).forEach(row => { const key = later.includes(row) ? row.group + ' off' : row.group; groups.set(key, (groups.get(key) || []).concat(row)); });
      state.rows = [...groups.values()].flat();
      state.index = query ? 0 : Math.max(0, state.rows.findIndex(row => !row.reason));   // (a greyed first row: Enter says what it needs)
      let at = 0;
      state.list.innerHTML = state.rows.length ? [...groups].map(([group, items]) => {
        const [icon, name] = PALETTE_GROUPS[group.replace(/ off$/, '')], heading = / off$/.test(group) ? ui('cmd.groupOff', { group: ui(name) }) : ui(name);   // (a greyed group says so: the same heading twice read as a repeat)
        return '<div class="palette-group" role="group" aria-label="' + escapeHtml(heading) + '"><p class="palette-heading" aria-hidden="true">' + escapeHtml(heading) + '</p>' + items.map(row => {
          const index = at++;
          return '<div class="palette-row' + (row.reason ? ' is-disabled' : '') + '" role="option" data-index="' + index + '" id="paletteRow' + index + '">' + uiIcon(COMMAND_ICONS[row.id] || icon) +
            '<span class="palette-text"><span class="palette-label">' + escapeHtml(row.label) + (row.full ? ' <span class="palette-chip">' + escapeHtml(ui('cmd.allMenusChip')) + '</span>' : '') + (row.choice ? ' <span class="palette-chip">' + escapeHtml(ui('cmd.selectedChip')) + '</span>' : '') + (row.reason ? ' <small>' + escapeHtml(row.reason) + '</small>' : '') + '</span>' +
            (row.where ? '<small class="palette-where">' + escapeHtml(row.where) + '</small>' : '') + '</span>' +
            (row.keys ? '<span class="palette-keys">' + keycapsHtml(row.keys) + '</span>' : '') + '</div>';
        }).join('') + '</div>';
      }).join('') : emptyState('search', 'cmd.nothingTitle', 'cmd.nothing');
      // nothing selected: the settings of an element can't be found yet; say how
      if (query && !editorCanvas.selected) state.list.insertAdjacentHTML('beforeend', '<p class="palette-hint">' + escapeHtml(ui('cmd.selectForSettings')) + '</p>');
      this.highlight(state.index);
    },
    /** The rows that fit `query`, best first. A setting counts by its own name, its place and everyday words; an action by its name and everyday words.
        One that can run now first (a greyed one says what it needs, and comes after them all); then the best tier, the closer fit, an action before a setting. */
    matchRows(all, query) {
      query = String(query).replace(/\u2026|\.{2,}/g, ' ').replace(/[?!.,;:]+(?=\s|$)/g, ' ').replace(/\s+/g, ' ').trim();   // (round 308: a label typed with its "…" or a question mark still matches)
      if (!query) return [];
      return this.bestFirst(all, query, this.matchedRows(all, query));
    },
    /** Round 308: the command an everyday phrase means goes first when it can run ("shorter version": Fit my talk; "create my talk": New presentation; "add picture": Insert a picture, not the web search), whatever the scores say. */
    bestFirst(all, query, rows) {
      const bets = {
        'talk-length': ['shorter version', 'a shorter version', 'make a shorter version', 'shorten talk', 'shorten my talk', 'shorten the talk', 'shorter talk', 'make my talk shorter', 'leave out chapters', 'leave out a chapter', 'time slot', 'fit my talk', 'fit the talk', 'talk too long', 'cut the talk'],
        translations: ['translate slide', 'translate this slide', 'translate slides', 'translate a slide', 'translate text', 'translation', 'translations'],
        play: ['speaker view', 'presenter view', 'presenter mode', 'speaker mode', 'present with notes'],
        'insert-image': ['picture', 'image', 'photo', 'add picture', 'add a picture', 'add image', 'add an image', 'add photo', 'add a photo', 'insert picture', 'insert image', 'insert photo'],
        new: ['make a talk', 'make my talk', 'create a talk', 'create my talk', 'create talk', 'new talk', 'start a new talk', 'make a presentation', 'create a presentation', 'create presentation'],
      };
      const phrase = query.toLowerCase(), id = Object.keys(bets).find(key => bets[key].includes(phrase)), row = id && all.find(item => item.id === id);
      if (!row || row.reason || rows[0] === row) return rows;
      return [row].concat(rows.filter(item => item !== row));
    },
    /** The rows that fit `query` by their scores, best first (matchRows: the query made plain, then an everyday phrase's command first). */
    matchedRows(all, query) {
      const once = typed => paletteSort(all.map(row => ({ row, score: commandScore(row.label, row.setting ? row.search : row.words, typed) })).filter(item => item.score)
        .map(item => ({ row: item.row, score: this.rankScore(item.row, item.score) })), query);   // (round 302: one pure order, tests/palette-ranking.test.mjs)
      const first = once(query), words = query.toLowerCase().split(/\s+/).filter(Boolean), kept = words.filter(word => !/^(add|new|change|set|make|create|show|open|insert|a|an|the|my|to)$/.test(word));
      if (!kept.length || kept.length === words.length || first.some(row => !row.reason && commandScore(row.label, row.setting ? row.search : row.words, query) >= 300)) return first;   // (a good fit: as typed; else once more without the filler words: "add a picture" is "picture")
      const second = once(kept.join(' '));
      const merged = second.concat(first.filter(row => !second.includes(row)));
      return merged.filter(row => !row.reason).concat(merged.filter(row => row.reason));   // (a greyed row of the second pass never ranks above a row that can run)
    },
    /** True when several elements, or one that is not a text, are selected (Find an action puts Line up before Align text). */
    elementsPicked() {
      const picked = typeof editorTools !== 'undefined' && editorTools.group ? editorTools.group.filter(item => item.isConnected).length : 0;
      const element = typeof editorCanvas !== 'undefined' ? editorCanvas.selected : null;
      return picked > 1 || !!(element && !element.isContentEditable && !element.querySelector('[contenteditable="true"]'));
    },
    /** The score that orders the rows: a match through the everyday words (every typed word is in the name or its words) counts as one tier better, and a match of word starts inside a long name (a sentence) one tier worse, so "new slide" finds Add a slide before a long setting that happens to say it. */
    rankScore(row, score) {
      const tier = Math.floor(score / 100);
      if (/^line-up-/.test(row.id) && (typeof editorCommands !== 'undefined' && editorCommands.elementsPicked())) return (tier === 2 ? score + 100 : score) + 100;   // (round 284: "align left" with elements picked: line them up before aligning words)
      if (tier === 2) return score + 100;
      return (tier === 4 || tier === 6) && row.label.length > 30 ? score - (tier - 3) * 100 : score;   // (round 302: a whole word inside a long sentence counts as a word start there)
    },
    /** Marks the row `index` of Find an action as the one Enter runs. */
    highlight(index) {
      const state = this.palette;
      if (!state) return;
      if (!state.rows.length) { state.input.removeAttribute('aria-activedescendant'); return; }   // (nothing found: no row to point at)
      state.index = clamp(index, 0, state.rows.length - 1);
      state.list.querySelectorAll('.palette-row').forEach(row => { const on = Number(row.dataset.index) === state.index; row.classList.toggle('is-current', on); if (on) row.setAttribute('aria-selected', 'true'); else row.removeAttribute('aria-selected'); });
      const current = state.list.querySelector('#paletteRow' + state.index);
      if (current) { if (state.index) current.scrollIntoView({ block: 'nearest' }); else state.list.scrollTop = 0; state.input.setAttribute('aria-activedescendant', current.id); }   // (the first row: its heading shows too)
    },
    /** Keys in Find an action: up and down move, Enter runs, Esc closes. */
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
    /** The folded copy (an id of SHARE_PALETTE_FOLDED) that `typed` names by its own label and words, or '' when it fits Share and export itself. */
    foldedCard(row, typed) {
      if (!typed || commandScore(row.label, COMMAND_WORDS[row.id] || '', typed) >= 200) return '';
      const best = row.folded.map(item => ({ id: item.id, score: commandScore(item.label, item.words, typed) })).filter(item => item.score).sort((a, b) => b.score - a.score)[0];
      return best ? best.id : '';
    },
    /** Runs the row `index` of Find an action (a greyed one says why instead). */
    runRow(index) {
      const row = this.palette && this.palette.rows[index];
      if (!row) return;
      if (row.reason) { showToast(row.reason); return; }
      const card = row.folded ? this.foldedCard(row, this.palette.input.value.trim()) : '';   // (Share and export typed through a folded copy's name: its card)
      this.closePalette(true, true);   // the keyboard and the selected words where they were (Bold, Accent use them)
      this.remember(row.id);
      if (card && runSafely('editor command: share card ' + card, () => aiAssistant.showCard(card), false)) return;
      if (row.id.startsWith('go-') || row.id === 'find-words' || row.setting) { runSafely('editor command: ' + row.id, row.run); return; }
      this.runCommand(row.id);
    },
    /** True when it was open. restore: the keyboard and the selected words back where they were. ran: an action was chosen (opened
        from a menu, the keyboard goes back to the words in the slide it works on, not to the menu's button: G5, round 291). */
    closePalette(restore, ran) {
      if (!this.palette) return false;
      fadeOut(this.palette.box);
      this.palette = null;
      document.removeEventListener('pointerdown', this.paletteOutside, true);
      const before = this.before;
      this.before = null;
      const ranges = before ? before.ranges.filter(range => range.startContainer.isConnected) : [];
      const start = ranges.length && ranges[0].startContainer, text = start && (start.nodeType === 1 ? start : start.parentElement);
      const typing = ran && before && before.fromMenu && text && editorCanvas.stageElement.contains(text) ? text.closest('[contenteditable="true"]') : null;
      if (restore && typing) {
        typing.focus({ preventScroll: true });
        const selection = window.getSelection();
        if (selection) { selection.removeAllRanges(); ranges.forEach(range => selection.addRange(range)); }
      } else if (restore && before && before.active && before.active.isConnected && before.active !== document.body) {
        focusReturn.restore(before.active);   // (also the slide area after F6: focusable only while it has the keyboard)
        const selection = window.getSelection();
        if (selection && ranges.length && !before.fromMenu) { selection.removeAllRanges(); ranges.forEach(range => selection.addRange(range)); }   // (Esc after a menu: the keyboard stays on its button; the slide's selection would take it away)
      }
      return true;
    },
    /** The actions run last from Find an action (at most 5, newest first). */
    recent() {
      try { return JSON.parse(localStorage.getItem(DECK_ID + '-editor.recent') || '[]').filter(id => typeof id === 'string').slice(0, 5); } catch (e) { return []; }
    },
    /** Puts an action first in the recent ones (not slides and settings). */
    remember(id) {
      if (id.startsWith('go-') || id.startsWith('set:')) return;   // (a setting depends on the selection)
      try { localStorage.setItem(DECK_ID + '-editor.recent', JSON.stringify([id].concat(this.recent().filter(other => other !== id)).slice(0, 5))); } catch (e) { /* no storage: no list */ }
    },

