//@ Section 20e: editorLayoutChip, the one-line tip under a slide just made from a layout with repeated items (what Enter, Ctrl+D, a drag and a click on a number do there); galleryChoice, where dropped photos go; overlayRoom, the floating parts never on each other; dupFill, Fill the row / Make a grid from the Ctrl+D ghost.
//@ uses: editor, editorCanvas, editorTools, editorCommands, editorLayers, ui, escapeHtml, uiIcon, INLINE_TAGS, isTouchScreen, announce, runSafely, deck, toastCentre, CONFIG, clamp, countText (from 17-editor-core-editor, 17-editor-core, 18-editor-canvas, 19-tools-animations-2, 20c-commands-menus, 03c-interface, 03-helpers, 03b-icons, 01-config, 02-state, 20-editor-extras, 04-texts)
//@ where: editor-only
  /* ---- Layout tip ----
     After + New slide with a layout that has repeated items (points, cards, numbers, steps) a chip at the top of the canvas says what works there: Enter adds a point,
     Ctrl+D adds a card or number, a drag reorders, a click on a number changes it. Only the actions the new slide really has are listed. It shows once for each layout
     (kept in this browser), goes by itself after a while, on the first change of the slide or with its × button. It lives in the editor's canvas, so no copy of the talk holds it. */
  const LAYOUT_CHIP_KEY = 'presentation-editor.layoutTips';
  const editorLayoutChip = {
    timer: 0,
    /** The layouts whose tip was shown already (their names), from this browser. */
    seen() { try { return JSON.parse(localStorage.getItem(LAYOUT_CHIP_KEY) || '[]'); } catch (e) { return []; } },
    /** Remembers that the tip of the layout `name` was shown. */
    remember(name) { try { localStorage.setItem(LAYOUT_CHIP_KEY, JSON.stringify(this.seen().concat(name).slice(-200))); } catch (e) { /* shown again next time */ } },
    /** The words for what works on `scene` (a slide of the file): the actions it really has, joined by dots; '' when it has no repeated items. */
    wordsFor(scene) {
      const rows = Array.from(scene.querySelectorAll('.content *')).filter(node => !INLINE_TAGS.has(node.tagName) && !/^(P|H[1-6])$/.test(node.tagName) && !node.closest('table, svg, .speaker-notes') && node.textContent.trim() && editorCanvas.hasAlikeSibling(node));
      if (!rows.length) return '';
      const actions = [], touch = isTouchScreen();
      if (rows.some(node => node.matches('li'))) actions.push(ui('editor.chipEnter'), ui('editor.chipTab'));
      if (rows.some(node => !node.matches('li'))) actions.push(touch ? ui('editor.chipDuplicateTouch') : ui('editor.chipDuplicate', { key: ui('editor.key_ctrlD') }));
      actions.push(ui('editor.chipReorder'));
      if (scene.querySelector('.count-up')) actions.push(ui(touch ? 'editor.chipNumberTouch' : 'editor.chipNumber'));
      return actions.join(' · ');
    },
    /** The tip for the slide just made from the layout `name`, once for each layout. */
    show(scene, name) {
      this.hide();
      if (!editor.element || !scene || !name || this.seen().includes(name)) return;
      const words = this.wordsFor(scene);
      if (!words) return;
      const canvas = editor.element.querySelector('.editor-canvas');
      if (!canvas || !canvas.getClientRects().length) return;   // (the form view of a phone has no slide to point at)
      this.remember(name);
      const chip = document.createElement('div');
      chip.className = 'editor-layout-chip';
      chip.setAttribute('role', 'status');
      chip.innerHTML = '<span title="' + escapeHtml(words) + '">' + escapeHtml(words) + '</span><button type="button" class="is-icon" title="' + escapeHtml(ui('editor.chipHide')) + '" aria-label="' + escapeHtml(ui('editor.chipHide')) + '">' + uiIcon('close') + '</button>';
      chip.querySelector('button').addEventListener('click', () => this.hide());
      canvas.appendChild(chip);
      overlayRoom.settle();   // (off the selection; the bar and messages off the tip)
      this.timer = setTimeout(() => this.hide(), 14000);
    },
    /** Takes the tip away (its button, its time, the first change, another slide). */
    hide() {
      clearTimeout(this.timer);
      if (editor.element) editor.element.querySelectorAll('.editor-layout-chip').forEach(chip => chip.remove());
    },
  };

  /* ---- Where dropped photos go ----
     After several photos are dropped, a small chooser at the top of the slide: On this slide, New slide, One slide per photo, the place used pressed.
     The default (placeFor): on this slide when a gallery fits off its words, else a new slide right after it. Another choice takes the drop's undo
     step back and places them that way, so each choice is one undo step. Alt+T reaches it (← → move between the choices), Esc or × closes it; the next
     change, or a slide the drop did not make, takes it away. It lives in the editor's canvas, so no copy of the talk holds it. */
  const GALLERY_PLACES = [['here', 'editor.dropHere', 'image'], ['slide', 'editor.dropNewSlide', 'filePlus'], ['each', 'editor.dropEachSlide', 'images']];   // (round 247: the icon each choice shows in a narrow tray)
  /** Round 247: a chip button's inside: an icon (shown only in a narrow tray, css/13 .editor-tray.is-tight) and its words (then said, not shown). */
  function chipWords(icon, words) { return uiIcon(icon, 'chip-icon') + '<span class="chip-words">' + escapeHtml(words) + '</span>'; }
  /** Round 245: the keys on a chip of buttons (the photo chooser, the Ctrl+D fill chip) stay on it: ← → ↑ ↓ go between `buttons`, Esc runs `close`, and no plain key
      (Delete, Backspace, the arrows, Enter) reaches the slide and its selected element; Ctrl, Cmd and Alt shortcuts still go on. */
  function chipKeys(event, buttons, close) {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const at = buttons.indexOf(document.activeElement), back = event.key === 'ArrowLeft' || event.key === 'ArrowUp';
    event.stopPropagation();
    if (event.key === 'Escape') { event.preventDefault(); close(); }
    else if ((back || event.key === 'ArrowRight' || event.key === 'ArrowDown') && at >= 0) { event.preventDefault(); buttons[(at + (back ? buttons.length - 1 : 1)) % buttons.length].focus(); }
  }
  const galleryChoice = {
    chip: null,
    /** The default place for a drop whose gallery plan is `plan`: on this slide when it fits off the words, else a slide of its own. */
    placeFor(plan) { return plan.crowded ? 'slide' : 'here'; },
    /** Places the read `pictures` dropped on the slide `slide` (near `at`) at the default place for `plan`, then shows the chooser. */
    start(pictures, slide, at, plan) {
      this.hide();
      this.state = { pictures, slide, at, where: this.placeFor(plan), names: [slide] };
      this.place(plan);
      this.show();
    },
    /** Places the photos as the state says (`plan`: the gallery plan already worked out on this slide); the chooser waits until they are all in. */
    place(plan) {
      const state = this.state, before = new Set(editor.modelScenes().map(scene => scene.getAttribute('data-name')));
      state.busy = true;
      const placed = editorTools.placePhotos(state.pictures, state.slide, state.where, state.at, plan, !!state.chosen);
      state.names = [state.slide].concat(editor.modelScenes().map(scene => scene.getAttribute('data-name')).filter(name => !before.has(name)));   // (the slides the drop made: the chooser stays while one of them is open)
      const top = editor.history[editor.history.length - 1];
      state.step = top && top.id;   // (the step the placing records at once; the landing on new slides joins it)
      placed.then(() => {
        state.busy = false;
        if (this.state !== state) return;
        if ((editor.history[editor.history.length - 1] || {}).id !== state.step) { this.hide(); return; }   // (Ctrl+Z or another change during the landing: a later choice must never take that step back)
        this.draw();
        runSafely('overlay room', () => overlayRoom.settle());   // (the photos are in: the chooser, the messages and the bar find their places again)
        if (!state.said) { state.said = true; this.say(); }
      });
    },
    /** Says where the photos went; Alt+T only when no message with a button of its own (Make smaller) takes Alt+T first. */
    say() {
      const where = ui(GALLERY_PLACES.find(([place]) => place === this.state.where)[1]);
      announce(ui(document.querySelector('.toast.has-action') ? 'editor.dropChoiceSaidPlain' : 'editor.dropChoiceSaid', { where }), true);
    },
    /** The chooser at the top of the slide. */
    show() {
      const canvas = editor.element && editor.element.querySelector('.editor-canvas');
      if (!canvas || !canvas.getClientRects().length || !this.state) return;
      const chip = this.chip = document.createElement('div');
      chip.className = 'editor-drop-choice';
      chip.setAttribute('role', 'group');
      chip.setAttribute('aria-label', ui('editor.dropChoiceGroup'));
      chip.innerHTML = '<span aria-hidden="true">' + escapeHtml(ui('editor.dropChoiceLabel')) + '</span>' + GALLERY_PLACES.map(([where, key, icon]) => '<button type="button" data-place="' + where + '" title="' + escapeHtml(ui(key)) + '">' + chipWords(icon, ui(key)) + '</button>').join('') +
        '<button type="button" class="is-icon" data-place-close title="' + escapeHtml(ui('editor.dropChoiceClose')) + '" aria-label="' + escapeHtml(ui('editor.dropChoiceClose')) + '">' + uiIcon('close') + '</button>';
      chip.addEventListener('click', event => {
        const button = event.target.closest('button');
        if (!button) return;
        if (button.hasAttribute('data-place-close')) { this.hide(true); return; }
        this.choose(button.dataset.place);
      });
      chip.addEventListener('keydown', event => chipKeys(event, Array.from(chip.querySelectorAll('[data-place]')), () => this.hide(true)));
      this.reach = event => {   // Alt+T: the keyboard goes to the chooser (a message with a button of its own takes Alt+T first)
        if (!editor.isOpen()) { this.hide(); return; }
        if (!event.altKey || event.ctrlKey || event.metaKey || event.key.toLowerCase() !== 't' || !this.chip || document.querySelector('.toast.has-action')) return;
        event.preventDefault(); event.stopPropagation();
        (this.chip.querySelector('[aria-pressed="true"]') || this.chip.querySelector('[data-place]')).focus({ preventScroll: true });
      };
      window.addEventListener('keydown', this.reach, true);
      this.watch = () => {   // the next change, or another slide: the chooser goes
        const state = this.state;
        if (!state || state.busy) return;
        const top = editor.history[editor.history.length - 1];
        if (!top || top.id !== state.step || !editor.selected || !state.names.includes(editor.selected.getAttribute('data-name'))) this.hide();
      };
      ['editor-changed', 'editor-selection'].forEach(kind => document.addEventListener(kind, this.watch));
      canvas.appendChild(chip);
      this.draw();
      overlayRoom.settle();   // (off the selection; the bar and messages off the chooser)
    },
    /** The pressed choice and, while the photos are being placed, no clicks. */
    draw() {
      if (!this.chip || !this.state) return;
      this.chip.querySelectorAll('[data-place]').forEach(button => {
        button.setAttribute('aria-pressed', String(button.dataset.place === this.state.where));
        button.disabled = !!this.state.busy && button.dataset.place !== this.state.where;
      });
    },
    /** Another place for the photos: the drop's undo step goes back, and they are placed again that way (one undo step). */
    choose(where) {
      const state = this.state;
      if (!state || state.busy || where === state.where) return;
      const top = editor.history[editor.history.length - 1];
      if (!top || top.id !== state.step) { this.hide(); return; }   // (something else changed since: never undo that)
      const focused = !!this.chip && this.chip.contains(document.activeElement);
      state.busy = true;
      state.where = where;
      state.chosen = true;   // (picked by hand: the message says where they went, never that the slide had no room)
      this.draw();
      editor.takeStepBack();
      editor.future.push(Object.assign(editor.snapshot(), { id: top.id, label: top.label, time: top.time, where: top.where, themeChange: top.themeChange }));   // (as Undo keeps it: when the new place stops, Ctrl+Y brings the photos back; a new place clears it)
      editor.restore(top);   // (back to before the drop, on its slide)
      requestAnimationFrame(() => requestAnimationFrame(() => {
        if (!editorCanvas.scene || editorCanvas.scene.dataset.name !== state.slide || this.state !== state) { state.busy = false; this.hide(); return; }
        runSafely('photos again', () => this.place(where === 'here' ? editorTools.galleryHere(state.pictures.length, state.at) : null));
        if (this.chip && !this.chip.isConnected) { const canvas = editor.element.querySelector('.editor-canvas'); if (canvas) canvas.appendChild(this.chip); }
        this.draw();
        if (focused && this.chip) this.chip.querySelector('[data-place="' + where + '"]').focus({ preventScroll: true });
      }));
    },
    /** Takes the chooser away (`byHand`: × or Esc, the keyboard goes back to the slide). */
    hide(byHand) {
      const had = this.chip && this.chip.contains(document.activeElement), describe = this.state && this.state.describe;
      if (this.chip) this.chip.remove();
      this.chip = null;
      this.state = null;
      if (this.reach) window.removeEventListener('keydown', this.reach, true);
      if (this.watch) ['editor-changed', 'editor-selection'].forEach(kind => document.removeEventListener(kind, this.watch));
      this.reach = this.watch = null;
      if (byHand && had && editor.isOpen()) editor.focusRegion(0, true);
      if (describe && editor.isOpen() && editorCanvas.scene && editor.selected && editor.selected.getAttribute('data-name') === describe.slide) {   // (round 306: the photos' Describe it, held while the chooser was up; not when they were undone or another slide is open)
        const image = Array.from(editorCanvas.scene.querySelectorAll('img[data-asset]')).find(other => other.getAttribute('data-asset') === describe.asset);
        if (image) editorCanvas.askForAlt(image);
      }
    },
  };

  /* ---- Room for the floating parts (round 245) ----
     The photo chooser and the layout tip (at the top of the slide area), the selection bar and the messages never cover each other or the selection:
     a chip goes to the foot of the slide area while the selection lies under it, a message moves above (else below) what it would cover, and the
     selection bar counts the chips and the message among what it must not lie on (editorCommands.quickbarSpot). One rule for all of them, at any size. */
  const overlayRoom = {
    /** Screen boxes of the shown floating parts (the chips, the Ctrl+D fill chip, the messages), all but `except`. */
    floating(except) {
      if (!editor.isOpen()) return [];
      return Array.from(editor.element.querySelectorAll('.editor-drop-choice, .editor-layout-chip, .editor-dup-fill:not([hidden])')).concat(Array.from(deck.querySelectorAll(':scope > .toast:not(.is-waiting)')))
        .filter(node => node !== except).map(node => node.getBoundingClientRect()).filter(box => box.width > 0 && box.height > 0);
    },
    /** Screen boxes of the selection: its outline and every element selected with it. */
    selection() {
      const outline = editorCanvas.stageElement && editorCanvas.stageElement.querySelector('.editor-selection');
      const boxes = editorTools.group.length > 1 ? editorTools.group.filter(item => item.isConnected).map(item => item.getBoundingClientRect()) : [];
      if (outline && !outline.hidden) boxes.push(outline.getBoundingClientRect());
      return boxes.filter(box => box.width > 0 && box.height > 0);
    },
    /** The boxes of `boxes` that the box from `top` to `top + height`, `left` to `right` (screen pixels) lies on. */
    hits(left, right, top, height, boxes) { return boxes.filter(box => box.left < right && box.right > left && box.top < top + height && box.bottom > top); },
    /** A chip at the top of the slide area goes to its foot while the selection lies under it (and back when that is free again). */
    placeChip(chip) {
      chip.classList.remove('is-low');
      const bar = editor.element.querySelector('.editor-textbar:not([hidden])');   // (round 259 E6: the text bar over the words counts as taken too: the tip never hides under it)
      const box = chip.getBoundingClientRect(), taken = this.selection().concat(bar ? [bar.getBoundingClientRect()] : []);
      if (!this.hits(box.left, box.right, box.top, box.height, taken).length) return;
      chip.classList.add('is-low');
      const low = chip.getBoundingClientRect();
      if (this.hits(low.left, low.right, low.top, low.height, taken).length) chip.classList.remove('is-low');   // (covered both ways: the top, where it is looked for)
    },
    /** A message in the editor that would lie on the selection, a chip or the bar: above them, else under the top of the slide area, else where it was. */
    placeToast(toast) {
      if (!editor.isOpen() || !toast.isConnected) return;
      if (editorTray.on) { editorTray.placeMessage(); return; }   // (round 246: a small window: at the end of the tray's row)
      const canvas = editor.element.querySelector('.editor-canvas');
      if (!canvas || !canvas.getClientRects().length) return;
      const scroll = canvas.querySelector('.editor-canvas-scroll'), lowest = (scroll || canvas).getBoundingClientRect().bottom - 8;   // (the Animations timeline or the notes open under the slide: a message stands above them, never over their rows)
      const notesRoom = this.notesRoom(toast);   // (round 296: the notes' empty foot holds the message, so the slide's own bottom lines stay in sight)
      if (notesRoom !== null) { toast.style.top = notesRoom + 'px'; toast.style.bottom = 'auto'; }
      else if ((editor.element.classList.contains('timeline-open') || editor.element.classList.contains('has-notes-pane')) && toast.getBoundingClientRect().bottom > lowest) toast.style.bottom = Math.ceil(innerHeight - lowest) + 'px';
      const bar = editor.element.querySelector('.editor-quickbar:not([hidden])');
      const said = Array.from(editor.element.querySelectorAll('.editor-statusbar :is(.editor-status, .editor-file)')).filter(part => part.getClientRects().length).map(part => part.getBoundingClientRect());   // (round 306: "Not saved yet" and the file name stay readable: a message over them stands above the status bar)
      const taken = this.selection().concat(this.floating(toast), bar ? [bar.getBoundingClientRect()] : [], said);
      const box = toast.getBoundingClientRect(), area = canvas.getBoundingClientRect(), height = box.height;
      if (!this.hits(box.left, box.right, box.top, height, taken).length) return;
      const free = top => top >= area.top + 4 && top + height <= area.bottom - 4 && !this.hits(box.left, box.right, top, height, taken).length;
      let top = box.top;
      for (let tries = 0; tries < 4 && !free(top); tries++) { const hit = this.hits(box.left, box.right, top, height, taken); if (!hit.length) break; top = Math.min(...hit.map(one => one.top)) - height - 8; }
      if (!free(top)) { top = area.top + 4; for (let tries = 0; tries < 4 && !free(top); tries++) { const hit = this.hits(box.left, box.right, top, height, taken); if (!hit.length) break; top = Math.max(...hit.map(one => one.bottom)) + 8; } }
      if (!free(top)) return;
      toast.style.top = Math.round(top) + 'px';
      toast.style.bottom = 'auto';
    },
    /** Where a message may stand in the notes under the slide (a screen top in px): under their last line and above the window's foot, or null when the notes are closed or full. */
    notesRoom(toast) {
      const pane = editor.element.querySelector('.editor-notes-pane');
      if (!pane || editor.element.classList.contains('timeline-open') || !pane.getClientRects().length) return null;
      const box = pane.getBoundingClientRect(), height = toast.offsetHeight;
      const used = Array.from(pane.querySelectorAll('.notes-pane-head, .notes-text, .notes-pane-lines > *')).map(node => node.getBoundingClientRect()).filter(rect => rect.height > 0).reduce((low, rect) => Math.max(low, rect.bottom), box.top);
      return notesSpot(used, box.bottom, innerHeight, height);
    },
    /** After a chip came or went: the chips, then the messages, then the selection bar find their places again. */
    settle() {
      if (!editor.isOpen()) return;
      if (editorTray.on) { editorTray.sync(); editorCommands.placeBar(); editorTray.placeMessage(); return; }   // (round 246: a small window: all of them in the tray's row, none over the slide)
      editor.element.querySelectorAll('.editor-drop-choice, .editor-layout-chip').forEach(chip => this.placeChip(chip));
      deck.querySelectorAll(':scope > .toast:not(.is-waiting)').forEach(toast => this.placeToast(toast));
      editorCommands.placeBar();
    },
  };
  /** The top of a message of `height` px in the notes under the slide: at their foot (`paneBottom`), else 8 px under their last line (`used`), its own foot inside the window; null when it does not fit there. */
  function notesSpot(used, paneBottom, windowHeight, height) {
    const top = Math.ceil(Math.max(used + 8, paneBottom - height - 4));
    return top + height <= windowHeight - 4 ? top : null;
  }
  toastCentre.room = toast => runSafely('message room', () => overlayRoom.placeToast(toast));

  /* ---- Fill from the Ctrl+D ghost (round 245) ----
     While the ghost of the next Ctrl+D shows, a small chip beside it offers Fill the row (copies at the same step, as far as the slide goes) and, for a straight
     step, a grid (the whole row again under it, or beside a column, at the same spacing), each saying what it makes ("+3", "4 × 2"). Each is one undo step and
     no copy ever leaves the slide (editorCanvas.duplicateFillPlan). Alt+T reaches it (← → between its buttons), Esc or × hides it until the next copy.
     It lives in the canvas overlay (never saved); the copies are selected together afterwards. */
  const dupFill = {
    chip: null,
    hiddenFor: null,
    said: false,
    inGhost: false,
    /** The copies before `element` in its row, nearest first: elements of its parent alike (tag and class) at one step, two steps… back (`step`: { dx, dy }). */
    rowBefore(element, step) {
      const kind = node => Array.from(node.classList).filter(name => !name.startsWith('is-editor')).sort().join(' ');   // (the selected one wears the editor's marks)
      const alike = Array.from(element.parentElement.children).filter(node => node !== element && node.tagName === element.tagName && kind(node) === kind(element));
      const x = editorCanvas.freeValue(element, '--x'), y = editorCanvas.freeValue(element, '--y'), row = [];
      for (let back = 1; back <= CONFIG.editor.fillMax; back++) {
        const found = alike.find(node => Math.abs(editorCanvas.freeValue(node, '--x') - (x - back * Math.round(step.dx))) <= 1 && Math.abs(editorCanvas.freeValue(node, '--y') - (y - back * Math.round(step.dy))) <= 1);
        if (!found) break;
        row.push(found);
      }
      return row;
    },
    /** The chip for the ghost of `info` ({ element, box, step }: the copy, its box in slide pixels, the Ctrl+D step), or none (null). */
    draw(info) {
      const last = editorCanvas.lastDuplicate;
      if (!info || !last || this.hiddenFor === last || editorTools.playStep >= 0) { this.hide(); return; }
      const before = this.rowBefore(info.element, info.step).length;
      const row = editorCanvas.duplicateFillPlan(info.box, info.step, before, false), grid = editorCanvas.duplicateFillPlan(info.box, info.step, before, true);
      if (!row.places.length && !grid.places.length) { this.hide(); return; }
      const overlay = editorCanvas.stageElement.querySelector('.editor-overlay');
      let chip = this.chip;
      if (!chip || !chip.isConnected) {
        chip = this.chip = document.createElement('div');
        chip.className = 'editor-dup-fill';
        chip.setAttribute('role', 'group');
        chip.setAttribute('aria-label', ui('editor.fillGroup'));
        chip.innerHTML = '<button type="button" data-fill="row"></button><button type="button" data-fill="grid"></button><button type="button" class="is-icon" data-fill-close title="' + escapeHtml(ui('editor.fillClose')) + '" aria-label="' + escapeHtml(ui('editor.fillClose')) + '">' + uiIcon('close') + '</button>';
        chip.addEventListener('pointerdown', event => event.stopPropagation());   // (a press on the chip is not a press on the slide: the copy stays selected)
        chip.addEventListener('click', event => {
          event.stopPropagation();
          const button = event.target.closest('button');
          if (!button) return;
          if (button.hasAttribute('data-fill-close')) { this.dismiss(); return; }
          this.run(button.dataset.fill === 'grid');
        });
        chip.addEventListener('keydown', event => chipKeys(event, Array.from(chip.querySelectorAll('button:not([hidden])')), () => this.dismiss()));
        overlay.appendChild(chip);
      }
      if (editorTray.on) editorTray.dock(chip);   // (round 246: a small window: in the tray's row, never over the slide)
      chip.hidden = false;
      const [rowButton, gridButton] = chip.querySelectorAll('[data-fill]');
      const line = row.down ? 'Column' : 'Row', size = this.gridSize(grid);   // (round 245: a vertical step fills the column, and its grid is as wide as its rows go)
      rowButton.hidden = !row.places.length;
      rowButton.innerHTML = chipWords('repeat', ui('editor.fill' + line, { count: row.places.length }));
      rowButton.title = countText(row.places.length, 'editor.fill' + line + 'TipOne', 'editor.fill' + line + 'Tip');
      gridButton.hidden = !grid.places.length;
      gridButton.innerHTML = chipWords('grid', ui('editor.fillGrid', size));
      gridButton.title = ui('editor.fillGridTip', Object.assign({ count: grid.places.length }, size));
      this.place(chip, info);
      if (!this.said) { this.said = true; announce(ui('editor.fillSaid'), true); }
    },
    /** A grid plan's size as a person sees it: { columns, rows } across and down (a column's plan counts down its step first). */
    gridSize(plan) { return plan.down ? { columns: plan.rows, rows: plan.columns } : { columns: plan.columns, rows: plan.rows }; },
    /** The copy's box with its handles, turn dot and move grip (slide pixels): the chip keeps off all of it, so a press on the grip never lands on the chip. */
    selectionBox(box) {
      const outline = editorCanvas.stageElement.querySelector('.editor-selection'), stageBox = editorCanvas.stageElement.getBoundingClientRect(), scale = editorCanvas.scale;
      if (!outline || outline.hidden) return box;
      let left = box.left, top = box.top, right = box.left + box.width, bottom = box.top + box.height;
      [outline, ...outline.children].map(part => part.getBoundingClientRect()).filter(rect => rect.width > 0 && rect.height > 0).forEach(rect => {
        left = Math.min(left, (rect.left - stageBox.left) / scale); top = Math.min(top, (rect.top - stageBox.top) / scale);
        right = Math.max(right, (rect.right - stageBox.left) / scale); bottom = Math.max(bottom, (rect.bottom - stageBox.top) / scale);
      });
      return { left, top, width: right - left, height: bottom - top };
    },
    /** Puts the chip beside the ghost: under it, above it, right or left of it, the first place wholly on the slide and off the copy (with its handles and grip); else inside the ghost (`inGhost`: its words make way). */
    place(chip, info) {
      if (editorTray.on) { this.inGhost = false; chip.style.left = chip.style.top = ''; return; }   // (in the tray's row: no place on the slide)
      const scale = editorCanvas.scale, width = chip.offsetWidth / scale, height = chip.offsetHeight / scale, gap = 8 / scale;
      const ghost = { left: info.box.left + info.step.dx, top: info.box.top + info.step.dy, width: info.box.width, height: info.box.height }, own = this.selectionBox(info.box);
      const middle = { x: ghost.left + ghost.width / 2 - width / 2, y: ghost.top + ghost.height / 2 - height / 2 };
      const x = clamp(middle.x, 0, Math.max(0, CONFIG.stage.width - width)), y = clamp(middle.y, 0, Math.max(0, CONFIG.stage.height - height));   // (round 245: a ghost at an edge: the chip slides along it, never over the copy)
      const spots = [[x, ghost.top + ghost.height + gap], [x, ghost.top - height - gap], [ghost.left + ghost.width + gap, y], [ghost.left - width - gap, y]];
      const onSlide = ([left, top]) => left >= 0 && top >= 0 && left + width <= CONFIG.stage.width && top + height <= CONFIG.stage.height;
      const offCopy = ([left, top]) => left >= own.left + own.width || left + width <= own.left || top >= own.top + own.height || top + height <= own.top;
      const found = spots.find(one => onSlide(one) && offCopy(one)), spot = found || [x, y];
      this.inGhost = !found;
      chip.style.left = Math.round(spot[0]) + 'px';
      chip.style.top = Math.round(spot[1]) + 'px';
    },
    /** Fill the row (`grid` false) or Make a grid (true) from the selected copy: one undo step; the row and its copies are selected together. */
    run(grid) {
      const element = editorCanvas.selected, last = editorCanvas.lastDuplicate;
      if (!element || !last || !editorCanvas.scene || !editorCanvas.scene.contains(element)) { this.hide(); return; }
      const here = { x: editorCanvas.freeValue(element, '--x'), y: editorCanvas.freeValue(element, '--y') }, box = editorCanvas.boxInStage(element);
      const step = editorCanvas.duplicateGhostStep(last, here, box);
      if (!step) { this.hide(); return; }
      const row = this.rowBefore(element, step), plan = editorCanvas.duplicateFillPlan(box, step, row.length, grid);
      if (!plan.places.length || editorLayers.refusesInto(element)) return;
      const focused = !!this.chip && this.chip.contains(document.activeElement);
      editor.nextLabel = grid ? ui('editor.historyFillGrid', this.gridSize(plan)) : countText(plan.places.length, 'editor.historyFill' + (plan.down ? 'Column' : 'Row') + 'One', 'editor.historyFill' + (plan.down ? 'Column' : 'Row'));
      try {
        editorCanvas.change(() => {
          const made = [];
          let after = element;
          plan.places.forEach(({ dx, dy, column }) => {
            const source = column < 0 ? row[-column - 1] : element, copy = editorCanvas.freshCopyWithRules(source);
            editorCanvas.placeBlock(copy, after);
            after = copy;
            copy.style.setProperty('--x', Math.round(here.x + dx) + 'px');
            copy.style.setProperty('--y', Math.round(here.y + dy) + 'px');
            made.push(copy);
          });
          editorTools.group = row.slice().reverse().concat(element, made);
          editorCanvas.selected = element;
        }, { rerender: true, appear: true });
      } finally { editor.nextLabel = null; }
      editorCanvas.lastDuplicate = null;
      this.hide();
      editor.undoToast(countText(plan.places.length, 'editor.fillDoneOne', 'editor.fillDone'));
      if (focused && editor.isOpen()) editor.focusRegion(0, true);   // (the chip is gone: the keyboard goes back to the slide)
    },
    /** × or Esc: the chip goes until the next copy (the ghost stays). */
    dismiss() {
      const had = !!this.chip && this.chip.contains(document.activeElement);
      this.hiddenFor = editorCanvas.lastDuplicate;
      this.hide();
      if (had && editor.isOpen()) editor.focusRegion(0, true);
    },
    /** Takes the chip away. */
    hide() {
      if (this.chip) this.chip.remove();
      this.chip = null;
      this.inGhost = false;
    },
    /** Alt+T: the keyboard goes to the chip (the photo chooser and a message with a button of its own take Alt+T first). */
    reach(event) {
      if (!event.altKey || event.ctrlKey || event.metaKey || event.key.toLowerCase() !== 't' || !this.chip || !this.chip.isConnected || !editor.isOpen() || galleryChoice.chip || document.querySelector('.toast.has-action')) return;
      event.preventDefault(); event.stopPropagation();
      this.chip.querySelector('button:not([hidden])').focus({ preventScroll: true });
    },
  };
  window.addEventListener('keydown', event => dupFill.reach(event), true);
  document.addEventListener('editor-closed', () => { galleryChoice.hide(); editorLayoutChip.hide(); dupFill.hide(); });   // (nothing of them waits for the next key once the editor is closed)
