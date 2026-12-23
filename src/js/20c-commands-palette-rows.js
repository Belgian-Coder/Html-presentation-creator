//@ Section 20c: editorCommands methods for find an action continued: the palette opened, its rows drawn, matched and ranked, the keys, a row run, the palette closed, the recent actions.
//@ inside: const editorCommands = { ... } (from 20c-commands-palette)
//@ uses: editor, editorCanvas, state, escapeHtml, editorTools, editorLayers, editorWelcome, showToast (from 17-editor-core-editor, 19-tools-animations-2, 20-editor-extras, 20e-editor-welcome)
//@ where: editor-only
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
        const { text, matches, current, thisSlide, matchCase, wholeWord } = editorFind, all = { thisSlide: false, matchCase: false, wholeWord: false };   // (every slide, however the Find bar was left)
        Object.assign(editorFind, all, { text: query });
        editorFind.scan(false);
        const count = editorFind.matches.length;
        Object.assign(editorFind, { text, matches, current, thisSlide, matchCase, wholeWord });
        rows.splice(59);   // (the cut to 60 below keeps this row)
        if (count) rows[state.textFirst ? 'unshift' : 'push']({ id: 'find-words', group: 'find', label: ui('cmd.findWords', { text: query, count }), keys: '', words: '', run: () => { Object.assign(editorFind, all); editorFind.open(query); }, reason: '' });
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
      const first = once(query), words = query.toLowerCase().split(/\s+/).filter(Boolean), kept = words.filter(word => !/^(add|new|change|set|make|create|show|open|insert|a|an|the|my|to|as)$/.test(word));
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

