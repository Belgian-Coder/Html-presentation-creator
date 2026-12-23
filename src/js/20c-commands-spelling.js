//@ Section 20c: editorCommands methods for spelling, docks, status bar, second half of 20c-commands-menubar.
//@ inside: const editorCommands = { ... } (from 20c-commands-menubar)
//@ uses: announce, editor, editorCanvas, deck, escapeHtml, state, scenes, editorTouch, editorTools, showToast, toastCentre, internetBadge, COMMAND_INTERNET, setPlainText, menuRowsHtml, MENUS, MENU_SHORT_LABELS, editorLayers, editorNotesPane, listRoomOf, editorTalkView (from 17-editor-core-editor, 18-editor-canvas, 02-state, 03-helpers, 19-tools-animations-2, 03c-interface, 20c-commands-menus, 20c-commands-menu-table, 20f-editor-touch-start, 20c-editor-commands-2, 20-editor-extras, 17-editor-routes-view)
//@ where: editor-only
    /* ======== SPELLING (F7, Edit › Check spelling) ========
       Offline there is no dictionary this page can read; the browser's own checker underlines the words of the text that
       has the keyboard. So Check spelling walks through every text of every slide, one at a time, with the keyboard in it:
       a misspelled word shows its red line, and a right-click on it offers the browser's corrections. */
    startSpelling() {
      const scenes = editor.modelScenes();
      if (!scenes.length) return;
      editor.closeDialog();
      const opener = document.activeElement;   // (round 307: where the keyboard was; Esc and Done give it back)
      const from = Math.max(0, editor.selectedIndex());   // (round 302: from the slide you are on; past the last slide it goes on at the first, up to this one)
      this.spell = { slide: from, text: -1, start: from, wrapped: from === 0, opener };
      editor.select(scenes[from]);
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
        let slide = state.slide + direction;
        if (direction > 0 && slide >= scenes.length && !state.wrapped) { slide = 0; state.wrapped = true; }
        if (direction > 0 && state.wrapped && state.start > 0 && slide === state.start) slide = scenes.length;   // (back at the slide it began on: every slide was checked)
        if (direction < 0 && slide < 0 && state.wrapped && state.start > 0) { slide = scenes.length - 1; state.wrapped = false; }   // (back over the wrap made going forward)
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
      const said = ui('editor.spellWhere', { slide: state.slide + 1, slides: scenes.length, text: next + 1, texts: texts.length });
      if (where) where.textContent = said;
      announce(said + '. ' + (live.textContent.trim().slice(0, 80)));   // (round 307: a screen reader hears where the check is and the words of the text)
    },
    /** Stops the spelling check and says `message` (or that it is done). */
    stopSpelling(message) {
      if (!this.spell) return;
      const opener = this.spell.opener;
      this.spell = null;
      this.spellBar(false);
      editorCanvas.finishTyping();
      if (document.activeElement && document.activeElement.isContentEditable) document.activeElement.blur();
      const back = opener && opener.isConnected && opener !== document.body && !opener.isContentEditable && !opener.matches('.editor-canvas') && opener.getClientRects().length && !opener.closest('[inert]') ? opener : null;
      if (back) back.focus({ preventScroll: true }); else editor.focusRegion(0, true);   // (round 307: the keyboard goes back to where the check began, else to the slide area)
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
      runSafely('tray', () => editorTray.apply());   // (round 246: a small window with a mouse: one row under the top bar holds the chips, the bar and the messages)
      const roomBefore = element.className.includes('is-thin-list') + '|' + element.style.getPropertyValue('--list-left') + '|' + element.style.getPropertyValue('--list-right');
      this.applyListRoom(!element.classList.contains('left-unpinned') && !editorTouch.compact ? this.listRoom() : { thin: false, left: null, right: null });   // (the slide list thin, between or wide by the slide it leaves, round 255)
      if (roomBefore !== element.className.includes('is-thin-list') + '|' + element.style.getPropertyValue('--list-left') + '|' + element.style.getPropertyValue('--list-right') && editorNotesPane.open) runSafely('notes pane', () => editorNotesPane.apply(false));   // (the room under the slide changed)
      requestAnimationFrame(() => {
        const box = element.querySelector('.editor-canvas').getBoundingClientRect();
        const mid = box.left + box.width / 2 + 'px';   // (messages are centred over the slide area: written on the messages, never on the deck, where it made the whole page lay out its styles again at every step of a resize)
        toastCentre.at = mid;
        deck.querySelectorAll(':scope > .toast').forEach(toast => toast.style.setProperty('--canvas-mid', mid));
        if (editorCanvas.stageElement) editorCanvas.refitIfResized();   // the slide gets the room (not again while the canvas area keeps its size)
        if (focused) requestAnimationFrame(() => this.keepFocus(focused));
      });
    },
    /** The slide list's room (listRoomOf, round 255): the canvas and the docks are measured with the thin list and with the wide one, the notes row at its own height; the answer is
        kept per window size and layout, so a layout applied again lays the page out no extra times. */
    listRoom() {
      const element = editor.element, canvas = element.querySelector('.editor-canvas');
      if (!canvas) return { thin: false, left: null, right: null };
      const notes = editorNotesPane.baseHeight(), key = window.innerWidth + 'x' + window.innerHeight + '|' + notes + '|' + element.className.replace(/\b(is-thin-list|is-list-room)\b/g, '').replace(/\s+/g, ' ').trim();
      const kept = this.thinKept || (this.thinKept = new Map());
      if (kept.has(key)) return kept.get(key);
      const room = element.classList.contains('is-list-room');
      element.classList.remove('is-list-room');
      const measure = thin => {
        element.classList.toggle('is-thin-list', thin);
        const [left, , right] = getComputedStyle(element).gridTemplateColumns.split(' ').map(parseFloat);
        return { width: canvas.clientWidth, height: canvas.clientHeight, left: left || 0, right: right || 0 };
      };
      const thin = measure(true), wide = measure(false);
      element.classList.toggle('is-list-room', room);
      if (!thin.width || !wide.width) return { thin: window.innerWidth < 1600, left: null, right: null };   // (not laid out yet: the rule of round 253, not kept)
      const answer = listRoomOf(thin, wide, notes);
      if (kept.size > 40) kept.clear();
      kept.set(key, answer);
      return answer;
    },
    /** Puts the slide list's room `room` ({ thin, left, right }, listRoom) on the editor: the class of the thin list and, between thin and wide, the docks' widths. */
    applyListRoom(room) {
      const element = editor.element, between = room.left !== null;
      element.classList.toggle('is-thin-list', room.thin);
      element.classList.toggle('is-list-room', between);
      if (between) { element.style.setProperty('--list-left', room.left + 'px'); element.style.setProperty('--list-right', room.right + 'px'); }
      else { element.style.removeProperty('--list-left'); element.style.removeProperty('--list-right'); }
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
      if (this.layout[side] && window.innerWidth < (side === 'left' ? 1100 : 760)) showToast(ui(editorTouch.compact ? 'editor.pinNoRoomButton' : 'editor.pinNoRoom'));   // (folded for now: say why; a compact screen has no tab at the edge)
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

    /** The talk-time chip after the slide's words ("≈ 14:20 of 15:00", amber past the limit): only when the talk's minutes are set; a press opens Talk versions › Fit my talk. */
    updateTalkTime(element, slide) {
      const version = editorTalkView.statusTime();   // (round 304: working in a talk version: its planned time against its length; a press opens it in Talk versions)
      const limit = version ? version.limit : parseInt(editor.model.getElementById('deck').getAttribute('data-talk-minutes'), 10) || 0;
      let chip = element.querySelector('.status-time');
      if (!limit && !version) { if (chip) chip.hidden = true; return; }
      const used = version ? version.used : editor.presentedScenes().reduce((sum, scene) => sum + plannedSeconds(scene), 0);
      if (!chip) {
        chip = document.createElement('button');
        chip.className = 'status-time';
        chip.dataset.action = 'status-time';
        chip.title = ui('editor.statusTimeTooltip');
        chip.setAttribute('aria-haspopup', 'dialog');   // (round 252: it opens Fit my talk)
        if (slide) slide.after(chip); else element.querySelector('.editor-statusbar').prepend(chip);
      }
      chip.hidden = false;
      chip.dataset.action = version ? 'version-time' : 'status-time';
      const over = !!limit && used > limit * 60;
      chip.classList.toggle('is-over', over);
      chip.classList.toggle('is-version', !!version);
      const text = version ? ui(limit ? 'editor.statusVersionTime' : 'editor.statusVersionTimeFree', { name: version.name, used: formatMinutesSeconds(used), limit: formatMinutesSeconds(limit * 60) }) : ui('editor.statusTime', { used: formatMinutesSeconds(used), limit: limit + ':00' }), fix = over && !version ? ui('editor.statusTimeFix') : '';   // (round 292: past the limit the chip names its next step, Fit my talk, and its tooltip says what that offers)
      if (chip.textContent !== text + (fix ? ' ' + fix : '')) { chip.textContent = fix ? text + ' ' : text; if (fix) chip.insertAdjacentHTML('beforeend', '<span class="status-time-fix">' + escapeHtml(fix) + '</span>'); }
      chip.title = version ? ui('editor.statusVersionTooltip', { name: version.name }) : over ? ui('editor.statusTimeOverTooltip', { over: formatMinutesSeconds(used - limit * 60), minutes: limit }) : ui('editor.statusTimeTooltip');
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
      const several = editorTools.group.filter(item => item.isConnected);
      if (several.length > 1) {   // (round 302: several selected: how many, and the box round them all when they are placed freely)
        const boxes = several.every(item => editorCanvas.isFree(item)) ? several.map(item => { const value = key => editorCanvas.freeValue(item, key); const x = value('--x'), y = value('--y'); return [x, y, x + (value('--w') || item.offsetWidth), y + (value('--h') || item.offsetHeight)]; }) : null;
        const edge = (at, pick) => Math.round(pick(...boxes.map(box => box[at])));
        show(ui('editor.statusSeveral', { count: several.length }) + (boxes ? ' · X ' + edge(0, Math.min) + '  Y ' + edge(1, Math.min) + '  ' + (edge(2, Math.max) - edge(0, Math.min)) + ' × ' + (edge(3, Math.max) - edge(1, Math.min)) : ''));
        return;
      }
      const kind = this.statusKindOf(selected);   // (a table or a chart: its size, never its cells; the cells are in the tooltip)
      const name = kind ? kind.text : editorTools.labelOf(selected);
      if (status.title !== (kind ? kind.title : '')) status.title = kind ? kind.title : '';
      if (editorCanvas.isFree(selected)) {
        const value = key => Math.round(editorCanvas.freeValue(selected, key));
        const angle = Math.round(parseFloat(selected.style.rotate) || 0);
        show(name + ' · X ' + value('--x') + '  Y ' + value('--y') + '  ' + (value('--w') || Math.round(selected.offsetWidth)) + ' × ' + (value('--h') || Math.round(selected.offsetHeight)) + (angle ? '  ' + angle + '°' : ''));
      } else show(name);
    },

