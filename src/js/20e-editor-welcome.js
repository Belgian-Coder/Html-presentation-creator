//@ Section 20e: editorWelcome, the first minute: a start screen (an animated hero and four tiles), then up to three coach marks.
//@ uses: editor, editorCommands, notesStart, brandKit, editorTour, editorTouch, TOUR_KEY, TOUR_ART, modalWindow, uiIcon, fadeOut, clamp, escapeHtml (from 17-editor-core-editor, 20c-commands-menus, 17-editor-outline-notes, 20h-brand-kit-window, 20f-editor-touch-start, 20c-editor-commands-2, 09-controls-modal, 03b-icons, 03c-interface, 03-helpers)
//@ where: editor-only
  /* ===========================================================================
     20e. WELCOME (editorWelcome; css/13 "Welcome")
     The first time the editor opens in this browser (the flag TOUR_KEY, set at once so it never repeats): a start screen with
     four tiles (start from a template, from my notes, open a file, keep working on this one), then up to three small coach marks, one after
     another: where to add a slide, where to change an element, where to present. Help › Welcome brings the start screen back.
     =========================================================================== */
  /** The start tiles: [id, picture, interface text key of the title]; the hint comes from "welcome.<id>Hint". */
  const WELCOME_TILES = [['template', 'layoutTemplate', 'welcome.templateTitle'], ['notes', 'list', 'welcome.notesTitle'], ['import', 'upload', 'welcome.importTitle'], ['continue', 'edit', 'welcome.continueTitle']];   // (round 256: From my notes)
  /** The coach marks: [what to point at (the first of these that is on screen), interface text]. */
  const COACH_MARKS = [['.editor [data-action="add-slide"], .editor-compact-slides, .editor-edge-tab.is-left', 'welcome.coachAdd'], ['.editor-tabs, .editor-edge-tab.is-right, .editor-compact-panel', 'welcome.coachChange'],
    ['.editor [data-action="play"]', 'welcome.coachPlay']];

  const editorWelcome = {
    layer: null,   // the start screen on screen, or null
    coach: null,   // the coach mark on screen: { ring, bubble, onResize }, or null

    /** The editor is opening: from now until the start screen would show, an Esc, a click or a change counts as "started already" (the screen then stays away). */
    expect() {
      this.stopExpecting();
      const started = () => { this.started = true; this.stopExpecting(); };
      this.started = false;
      this.expecting = { started, keys: ['keydown', 'pointerdown'] };
      this.expecting.keys.forEach(type => window.addEventListener(type, started, true));
    },
    /** Something else has opened before the start screen showed (a window, a menu): the screen stays away. */
    stayAway() { if (this.expecting) this.started = true; },
    /** Stops listening for the first key or click. */
    stopExpecting() {
      if (!this.expecting) return;
      this.expecting.keys.forEach(type => window.removeEventListener(type, this.expecting.started, true));
      this.expecting = null;
    },
    /** The editor has opened: the start screen, only the first time in this browser (no storage: never by itself) and not when the person has already begun (a key, a click, a change). */
    onOpen() {
      const begun = this.started || editor.dirty || editor.element.classList.contains('has-dialog') || Array.from(document.querySelectorAll('[role="dialog"], dialog[open]')).some(box => box.getClientRects().length > 0 && !box.closest('.editor-welcome')) || Array.from(editor.element.querySelectorAll('[role="menu"]')).some(menu => menu.getClientRects().length > 0);   // (a window or menu on screen counts as started too)
      this.stopExpecting();
      this.started = false;
      let seen = true;
      try { seen = !!localStorage.getItem(TOUR_KEY); if (!seen) localStorage.setItem(TOUR_KEY, '1'); } catch (e) { /* no storage */ }
      if (!seen && !begun) this.open();
    },
    /** The start screen (also Help › Welcome). */
    open() {
      this.onClose();
      if (editor.element) editorCommands.closeMenu();   // (round 293: an open menu never stays drawn over the start screen)
      this.opener = focusReturn.origin && focusReturn.origin.isConnected ? focusReturn.origin : null;   // (opened from a menu: Esc gives the keyboard back to that menu's button)
      const layer = this.layer = document.createElement('div');
      layer.className = 'editor-tour editor-welcome';
      const title = editor.model && editor.model.title || '', sample = !!editor.model && editor.model.getElementById('deck').hasAttribute('data-sample-deck');
      const own = editor.dirty ? 'draft' : sample ? 'example' : 'continue';   // (the third tile: unsaved changes, the example as it came (data-sample-deck, which every written file drops), or your own file)
      layer.innerHTML = '<div class="editor-tour-hole is-none"></div><section class="editor-tour-card is-welcome editor-welcome-card" role="dialog" aria-modal="true" aria-labelledby="welcomeTitle">' + TOUR_ART +
        '<button type="button" class="welcome-close" data-welcome-close aria-label="' + escapeHtml(ui('dialog.close')) + '" title="' + escapeHtml(ui('dialog.close')) + '">' + uiIcon('close') + '</button><h2 id="welcomeTitle">' + escapeHtml(ui('welcome.title')) + '</h2><p>' + escapeHtml(ui('welcome.intro')) + '</p><div class="welcome-tiles">' +
        WELCOME_TILES.map(([id, icon, key], n) => '<button type="button" class="welcome-tile" data-welcome="' + id + '" style="--n:' + n + '">' + uiIcon(icon) + '<b>' + escapeHtml(ui(id === 'continue' ? 'welcome.' + own + 'Title' : key)) + '</b><small>' +
          escapeHtml(ui('welcome.' + (id === 'continue' ? own : id) + 'Hint', { title })) + '</small></button>').join('') + '</div>' +
        // Make it mine: a logo dropped here (or picked) gives the theme, the corner logo and your name on the title slide (brandKit, js 20h)
        '<button type="button" class="welcome-mine" data-welcome="mine">' + uiIcon('star') + '<b>' + escapeHtml(ui('welcome.mineTitle')) + '</b><small>' + escapeHtml(ui('welcome.mineHint')) + '</small></button>' +
        '<div class="editor-tour-foot"><button type="button" class="welcome-tour">' + escapeHtml(ui('welcome.tour')) + '</button></div></section>';
      const choose = name => {
        this.opener = null;   // (a choice goes on from the slide area: only Esc, Close or the backdrop give the keyboard back to the menu's button, G6)
        this.end();
        if (name === 'template') editor.openNewDialog(true);
        else if (name === 'notes') notesStart.open();
        else if (name === 'import') editor.importAny();
        else if (name === 'tour') editorTour.start();
        else if (name === 'mine') brandKit.open(true);
        else this.showCoach(0);
      };
      layer.addEventListener('click', event => { if (event.target.closest('[data-welcome-close]') || !event.target.closest('.editor-tour-card')) { this.end(); return; }   // (a click on the dimmed backdrop closes it too)
        const button = event.target.closest('[data-welcome], .welcome-tour'); if (button) choose(button.dataset.welcome || 'tour'); });
      layer.addEventListener('pointerdown', event => { if (!event.target.closest('.editor-tour-card')) event.preventDefault(); });
      // a picture dropped anywhere on the start screen: Make it mine with it
      const mine = layer.querySelector('.welcome-mine'), carriesFile = event => Array.from((event.dataTransfer || {}).types || []).includes('Files');
      ['dragenter', 'dragover'].forEach(type => layer.addEventListener(type, event => { if (!carriesFile(event)) return; event.preventDefault(); event.stopPropagation(); mine.classList.add('is-over'); }));
      layer.addEventListener('dragleave', event => { if (!layer.contains(event.relatedTarget)) mine.classList.remove('is-over'); });
      layer.addEventListener('drop', event => {
        if (!carriesFile(event)) return;
        event.preventDefault();
        event.stopPropagation();
        const file = event.dataTransfer.files[0];
        this.end();
        brandKit.open(true, file);
      });
      modalWindow.wire(layer.querySelector('.editor-tour-card'), () => this.end());
      editor.element.appendChild(layer);
      this.behind = Array.from(editor.element.children).filter(node => node !== layer && !node.inert);   // (a modal card: the editor behind it takes no keys, clicks or screen reader)
      this.behind.forEach(node => { node.inert = true; });
      if (editor.element.classList.contains('is-touch')) { layer.classList.add('no-ring'); layer.addEventListener('keydown', () => layer.classList.remove('no-ring'), { once: true }); }   // (a finger: the first tile has the focus but no ring until a key is pressed)
      layer.querySelector('.welcome-tile[data-welcome="template"]').focus({ preventScroll: true });   // (the first choice, with the editor's usual ring)
    },
    /** Gives the editor behind the start screen its keys and clicks back (called once the screen is gone). */
    freeBehind() {
      if (!this.behind) return;
      this.behind.forEach(node => { node.inert = false; });
      this.behind = null;
      if (editor.isOpen()) editorTouch.docksChanged();   // (a folded drawer is inert again)
    },
    /** Takes the start screen away. */
    end() {
      const hadFocus = this.layer && this.layer.contains(document.activeElement);
      if (this.layer) fadeOut(this.layer);
      this.layer = null;   // (before freeBehind: the docks ask it)
      this.freeBehind();
      if (hadFocus) this.focusSlide();
    },

    /** Coach mark `index`: a ring on the part and a small bubble beside it, with an arrow to it, step dots, Skip and Next; a part that is not on screen is skipped. */
    showCoach(index) {
      this.endCoach();
      if (index >= COACH_MARKS.length || !editor.isOpen()) return;
      if (!index && !editorCommands.dockOf('left')?.classList.contains('is-open')) { editorCommands.openDock('left'); this.openedDock = true; }   // (a folded slide list: opened, so the ring sits on the real "+ New slide" button)
      const target = editorTour.firstVisible(COACH_MARKS[index][0]);
      if (!target) {
        if (this.openedDock) { this.openedDock = false; editorCommands.closeDock('left'); }   // (the list was opened for this mark only: the next one does not watch it)
        this.showCoach(index + 1);
        return;
      }
      const ring = document.createElement('div'), bubble = document.createElement('div');
      ring.className = 'editor-coach-ring';
      bubble.className = 'editor-coach';
      bubble.setAttribute('role', 'dialog');
      bubble.setAttribute('aria-label', ui('welcome.coachLabel'));
      const last = index === COACH_MARKS.length - 1;
      const dots = COACH_MARKS.map((mark, at) => '<i' + (at === index ? ' class="is-on"' : '') + '></i>').join('');
      bubble.innerHTML = '<p>' + escapeHtml(ui(COACH_MARKS[index][1], { count: editor.layoutCount() })) + '</p><div><span class="coach-dots" role="img" aria-label="' + escapeHtml(ui('welcome.coachCount', { step: index + 1, total: COACH_MARKS.length })) + '">' + dots + '</span>' +
        (last ? '' : '<button type="button" class="coach-hide">' + escapeHtml(ui('welcome.coachHide')) + '</button>') + '<button type="button" class="coach-next">' + escapeHtml(ui(last ? 'welcome.coachDone' : 'welcome.coachNext')) + '</button></div>';
      bubble.addEventListener('click', event => { const button = event.target.closest('button'); if (button) this.showCoach(button.classList.contains('coach-next') ? index + 1 : COACH_MARKS.length); });
      bubble.addEventListener('keydown', event => { if (event.key === 'Escape') { event.stopPropagation(); this.endCoach(); } });
      editor.element.append(ring, bubble);
      const place = () => this.placeCoach(editorTour.firstVisible(COACH_MARKS[index][0]) || target, ring, bubble);   // (the part is looked up again: the slide list is open a moment later)
      let frame = 0;
      const onResize = () => { if (!frame) frame = requestAnimationFrame(() => { frame = 0; if (this.coach && this.coach.ring === ring) place(); }); };   // (a drag of the window edge: one placement a frame, not one a resize event)
      window.addEventListener('resize', onResize);
      if (!index) setTimeout(place, 400);   // (the slide list slides open first)
      this.coach = { ring, bubble, onResize };
      if (this.openedDock && editorTouch.drawers.left) {   // (a drawer on a touch screen: a tap beside it goes to what is under the finger and closes the drawer, never a first tap lost on the dimming layer)
        editor.element.classList.add('has-coach-dock');
        this.coach.outside = event => { if (!event.target.closest('.editor-slides, .editor-coach')) editorTouch.closeDock('left'); };
        window.addEventListener('pointerdown', this.coach.outside, true);
      }
      if (this.openedDock) {   // (the slide list it opened is closed by hand: on to the next mark, never a bubble pointing at nothing)
        const dock = editorCommands.dockOf('left');
        this.coach.watch = new MutationObserver(() => { if (!dock.classList.contains('is-open')) { this.openedDock = false; this.showCoach(index + 1); } });
        this.coach.watch.observe(dock, { attributes: true, attributeFilter: ['class'] });
      }
      place();
      bubble.querySelector('.coach-next').focus({ preventScroll: true });
    },
    /** The ring on the part, the bubble beside it (below a part in the top half, else above; to the right of one taller than half the window), inside the window; its arrow points at the part's middle. */
    placeCoach(target, ring, bubble) {
      const area = editor.element.getBoundingClientRect(), box = target.getBoundingClientRect(), gap = 12;
      const edge = 3, ringLeft = Math.max(edge, box.left - area.left - 4), ringTop = Math.max(edge, box.top - area.top - 4);   // (a part at the window's edge: the ring stays inside, never cut off)
      const ringRight = Math.min(area.width - edge, box.right - area.left + 4), ringBottom = Math.min(area.height - edge, box.bottom - area.top + 4);
      Object.assign(ring.style, { left: ringLeft + 'px', top: ringTop + 'px', width: ringRight - ringLeft + 'px', height: ringBottom - ringTop + 'px' });
      const dock = editorCommands.dockOf('left');   // a part in the slide list: the bubble stays in that column (a small window: never over the timeline beside it)
      const column = dock && dock.contains(target) ? dock.getBoundingClientRect().width - 16 : 0;
      // a narrow slide list would squeeze the words into a thin strip: the bubble goes beside it, unless the timeline is there
      const beside = column > 0 && column < 220 && area.right - box.right > 290 + gap + 12 && !editor.element.querySelector('.editor-timeline')?.getClientRects().length;   // (checkVisibility is missing in Safari before 17.4)
      bubble.style.width = column && !beside ? Math.min(290, column) + 'px' : '';
      if (beside || box.height > area.height / 2) {   // (a tall part, such as a folded list: the bubble goes to its right, centred)
        const top = clamp(box.top - area.top + (box.height - bubble.offsetHeight) / 2, 12, Math.max(12, area.height - bubble.offsetHeight - 12));
        bubble.style.left = clamp(box.right - area.left + gap, 12, Math.max(12, area.width - bubble.offsetWidth - 12)) + 'px';
        bubble.style.top = top + 'px';
        bubble.classList.remove('is-above');
        bubble.classList.add('is-right');
        bubble.style.setProperty('--arrow', clamp(box.top + box.height / 2 - area.top - top, 16, bubble.offsetHeight - 16) + 'px');
        return;
      }
      const below = box.top + box.height / 2 < area.top + area.height / 2;   // (a part in the top half: the bubble goes under it)
      const left = clamp(box.left - area.left, 12, Math.max(12, area.width - bubble.offsetWidth - 12));
      bubble.style.left = left + 'px';
      bubble.style.top = (below ? box.bottom - area.top + gap : Math.max(12, box.top - area.top - bubble.offsetHeight - gap)) + 'px';
      bubble.classList.toggle('is-above', !below);
      bubble.classList.remove('is-right');
      bubble.style.setProperty('--arrow', clamp(box.left + box.width / 2 - area.left - left, 16, bubble.offsetWidth - 16) + 'px');
    },
    /** Esc or a choice: the keyboard goes on from the slide area (its frame only when Tab or F6 brought the keyboard there: focusRegion), never from a
        button such as the folded slide list's edge tab, which would keep a ring after the start screen went. */
    focusSlide() {
      const opener = this.opener;
      this.opener = null;
      if (opener && opener.isConnected && opener.getClientRects().length) { opener.focus({ preventScroll: true }); return; }
      if (editor.isOpen()) { if (editor.byKeyboard) editor.keyTravel = true; editor.focusRegion(0, true); }   // (round 298: the keyboard closed it (Esc, Enter): the slide area shows its frame, a click does not)
    },
    /** Takes the coach mark away. */
    endCoach() {
      if (!this.coach) return;
      if (this.coach.watch) this.coach.watch.disconnect();
      if (this.openedDock) { this.openedDock = false; editorCommands.closeDock('left'); }
      if (this.coach.bubble.contains(document.activeElement)) setTimeout(() => { if (!this.coach && !this.layer) this.focusSlide(); });
      window.removeEventListener('resize', this.coach.onResize);
      if (this.coach.outside) window.removeEventListener('pointerdown', this.coach.outside, true);
      editor.element.classList.remove('has-coach-dock');
      this.coach.ring.remove();
      this.coach.bubble.remove();
      this.coach = null;
    },
    /** The editor closes: nothing of the first minute stays. */
    onClose() {
      this.stopExpecting();
      if (this.layer) this.layer.remove();
      this.layer = null;
      this.freeBehind();
      this.endCoach();
    },
  };
