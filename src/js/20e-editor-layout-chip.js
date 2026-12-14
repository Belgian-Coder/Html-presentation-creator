//@ Section 20e: editorLayoutChip, the one-line tip under a slide just made from a layout with repeated items (what Enter, Ctrl+D, a drag and a click on a number do there); galleryChoice, where dropped photos go.
//@ uses: editor, editorCanvas, editorTools, ui, escapeHtml, uiIcon, INLINE_TAGS, isTouchScreen, announce, runSafely (from 17-editor-core-editor, 18-editor-canvas, 19-tools-animations-2, 03c-interface, 03-helpers, 03b-icons)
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
      if (rows.some(node => node.matches('li'))) actions.push(ui('editor.chipEnter'));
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
      chip.innerHTML = '<span>' + escapeHtml(words) + '</span><button type="button" class="is-icon" title="' + escapeHtml(ui('editor.chipHide')) + '" aria-label="' + escapeHtml(ui('editor.chipHide')) + '">' + uiIcon('close') + '</button>';
      chip.querySelector('button').addEventListener('click', () => this.hide());
      canvas.appendChild(chip);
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
  const GALLERY_PLACES = [['here', 'editor.dropHere'], ['slide', 'editor.dropNewSlide'], ['each', 'editor.dropEachSlide']];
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
      const placed = editorTools.placePhotos(state.pictures, state.slide, state.where, state.at, plan);
      state.names = [state.slide].concat(editor.modelScenes().map(scene => scene.getAttribute('data-name')).filter(name => !before.has(name)));   // (the slides the drop made: the chooser stays while one of them is open)
      const top = editor.history[editor.history.length - 1];
      state.step = top && top.id;   // (the step the placing records at once; the landing on new slides joins it)
      placed.then(() => {
        state.busy = false;
        if (this.state !== state) return;
        if ((editor.history[editor.history.length - 1] || {}).id !== state.step) { this.hide(); return; }   // (Ctrl+Z or another change during the landing: a later choice must never take that step back)
        this.draw();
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
      chip.innerHTML = '<span aria-hidden="true">' + escapeHtml(ui('editor.dropChoiceLabel')) + '</span>' + GALLERY_PLACES.map(([where, key]) => '<button type="button" data-place="' + where + '">' + escapeHtml(ui(key)) + '</button>').join('') +
        '<button type="button" class="is-icon" data-place-close title="' + escapeHtml(ui('editor.chipHide')) + '" aria-label="' + escapeHtml(ui('editor.chipHide')) + '">' + uiIcon('close') + '</button>';
      chip.addEventListener('click', event => {
        const button = event.target.closest('button');
        if (!button) return;
        if (button.hasAttribute('data-place-close')) { this.hide(true); return; }
        this.choose(button.dataset.place);
      });
      chip.addEventListener('keydown', event => {
        const places = Array.from(chip.querySelectorAll('[data-place]')), at = places.indexOf(document.activeElement);
        if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); this.hide(true); }
        else if ((event.key === 'ArrowRight' || event.key === 'ArrowLeft') && at >= 0) { event.preventDefault(); event.stopPropagation(); places[(at + (event.key === 'ArrowRight' ? 1 : places.length - 1)) % places.length].focus(); }
        else if (event.key === 'Enter' || event.key === ' ' || event.key === 'Tab') event.stopPropagation();   // (the button's own keys: never the slide's)
      });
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
      this.draw();
      editor.history.pop();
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
      const had = this.chip && this.chip.contains(document.activeElement);
      if (this.chip) this.chip.remove();
      this.chip = null;
      this.state = null;
      if (this.reach) window.removeEventListener('keydown', this.reach, true);
      if (this.watch) ['editor-changed', 'editor-selection'].forEach(kind => document.removeEventListener(kind, this.watch));
      this.reach = this.watch = null;
      if (byHand && had && editor.isOpen()) editor.focusRegion(0, true);
    },
  };
