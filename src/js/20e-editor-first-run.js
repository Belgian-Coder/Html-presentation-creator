//@ Section 20e: editorFirstRun, the checklist pill beside the save state for a new talk: Write the title, Add a picture, Add slides, Save the file (each a button that does it), then Share it.
//@ uses: editor, editorCanvas, editorCommands, editorShare, escapeHtml, runSafely, ui, uiIcon (from 17-editor-core-editor, 18-editor-canvas, 20c-commands-menus, 20e-editor-share, 03-helpers, 03b-icons, 04-texts)
//@ where: editor-only
  /* ---- First steps ----
     After "Start fresh" (editor.newHere) a small pill in the status bar, beside the save state, lists four steps and ticks each off by itself: a title of your own,
     one picture, three slides, saved. A step not done yet is a button that starts it; under 1500 px the count opens the list. When all four are done it becomes a Share it button; pressing it, or the × (Hide), ends the
     list for good in this browser. It lives in the editor's status bar, so no copy of the talk ever holds it. */
  const FIRST_RUN_KEY = 'presentation-editor.firstrun';
  const FIRST_RUN_SLIDES = 3;   // (a short talk is three slides: title, a point, thanks)
  /** The steps: [id, interface text key, whether it is done now, what a press on it does]. */
  const FIRST_RUN_STEPS = [
    ['title', 'editor.firstTitle', () => { const heading = editor.modelScenes()[0] && editor.modelScenes()[0].querySelector('h1, h2'); return !!heading && !editor.isSampleHeading(heading); },
      () => { const first = editor.modelScenes()[0]; if (first) editor.select(first); const heading = editorCanvas.scene && editorCanvas.scene.querySelector('h1, h2'); if (heading) editorCanvas.selectElement(heading); if (heading) editor.welcomeNewSlide(first); }],   // (the cursor goes into the title, its words selected: typing replaces them; without a title no other words are selected)
    ['picture', 'editor.firstPicture', () => editor.modelScenes().some(scene => scene.querySelector('img[data-asset], img[src]:not([src^="data:image/svg"])')), () => editorCommands.runCommand('insert-image')],
    ['slides', 'editor.firstSlides', () => editor.modelScenes().length >= FIRST_RUN_SLIDES, () => editorCommands.runCommand('add-slide')],
    ['saved', 'editor.firstSaved', () => editorFirstRun.savedSince(), () => editorCommands.runCommand('save')],
  ];
  const editorFirstRun = {
    active: false,   // a new talk was started in this session and the list is not ended
    startedAt: '',   // the moment the list began (an ISO time): a file stamped later was saved after it
    savedSeen: false,   // a save was seen: the step stays ticked

    /** True once the talk was saved after the list began: downloaded in this page, or written into the file (the page reloads then, so the file's own stamp is read). */
    savedSince() {
      if (this.savedSeen) return true;
      const stamp = deck.getAttribute('data-saved-at') || '';
      if (editor.downloadedRevision !== undefined && editor.downloadedRevision === (editor.revision || 0) && (editor.revision || 0) > 0) this.savedSeen = true;
      else if (stamp && this.startedAt && stamp > this.startedAt) this.savedSeen = true;
      return this.savedSeen;
    },

    /** True once the list was ended in this browser (Share it pressed, or Hide). */
    ended() { try { return localStorage.getItem(FIRST_RUN_KEY) === '1'; } catch (e) { return false; } },
    /** Starts the list for the talk just started. */
    start() { if (this.ended()) return; this.active = true; this.savedSeen = false; this.startedAt = new Date().toISOString(); try { sessionStorage.setItem(FIRST_RUN_KEY, this.startedAt); } catch (e) { /* not kept over a reload */ } this.update(); },
    /** Ends the list for good and takes the pill away. */
    end() { this.active = false; try { sessionStorage.removeItem(FIRST_RUN_KEY); localStorage.setItem(FIRST_RUN_KEY, '1'); } catch (e) { /* ends for this session only */ } this.update(); },
    /** Once per page: the folded list closes on Esc and on a press outside (the pill of now; an ended one is gone). */
    listen() {
      if (this.listening) return;
      this.listening = true;
      const fold = event => {
        const pill = editor.element && editor.element.querySelector('.editor-firstrun');
        if (!pill || !pill.classList.contains('is-open') || (event.type === 'keydown' ? event.key !== 'Escape' : pill.contains(event.target))) return;
        pill.classList.remove('is-open');
        const count = pill.querySelector('.firstrun-count');
        if (count) count.setAttribute('aria-expanded', 'false');
      };
      document.addEventListener('pointerdown', fold, true);
      document.addEventListener('keydown', fold, true);
    },
    /** The pill: drawn again from the steps (a step's mark, the Share it button); removed when the list is over. */
    update() {
      if (!editor.element) return;
      if (!this.active && !this.ended()) { try { const kept = sessionStorage.getItem(FIRST_RUN_KEY); this.active = !!kept; this.startedAt = kept && kept !== '1' ? kept : ''; } catch (e) { /* no session storage */ } }   // (a save reloads the page: the list goes on)
      let pill = editor.element.querySelector('.editor-firstrun');
      if (!this.active) { if (pill) pill.remove(); return; }
      const done = FIRST_RUN_STEPS.map(step => !!runSafely('first run step', step[2], false)), all = done.every(Boolean);
      if (!pill) {
        pill = document.createElement('div');
        pill.className = 'editor-firstrun';
        pill.setAttribute('role', 'group');
        pill.setAttribute('aria-label', ui('editor.firstLabel'));
        pill.addEventListener('click', event => {
          const button = event.target.closest('button');
          if (!button) return;
          const kind = button.dataset.firstrun, step = FIRST_RUN_STEPS.find(row => row[0] === kind);
          if (kind === 'share') { this.end(); editorShare.open(); }
          else if (kind === 'count') { const open = !pill.classList.contains('is-open'); pill.classList.toggle('is-open', open); button.setAttribute('aria-expanded', String(open)); }
          else if (step) { pill.classList.remove('is-open'); runSafely('first step', step[3]); }
          else this.end();
        });
        this.listen();
        const anchor = editor.element.querySelector('.editor-statusbar .status-slide');   // (the status bar, beside the save state: the top bar has no room for it)
        if (anchor) anchor.after(pill);
      }
      const slides = editor.modelScenes().length;
      const label = n => ui(FIRST_RUN_STEPS[n][1], { count: Math.min(slides, FIRST_RUN_SLIDES), total: FIRST_RUN_SLIDES });
      const html = all
        ? '<button type="button" class="is-primary" data-firstrun="share">' + escapeHtml(ui('editor.firstShare')) + '</button>'
        : '<span class="firstrun-list">' + FIRST_RUN_STEPS.map((step, n) => done[n]
          ? '<span class="firstrun-step is-done">' + uiIcon('check') + escapeHtml(label(n)) + '</span>'
          : '<button type="button" class="firstrun-step" data-firstrun="' + step[0] + '"><i class="firstrun-dot" aria-hidden="true"></i>' + escapeHtml(label(n)) + '</button>').join('') + '</span>';   // (a step not done yet is a button that starts it)
      const count = '<button type="button" class="firstrun-count" data-firstrun="count" aria-expanded="' + pill.classList.contains('is-open') + '" title="' + escapeHtml(FIRST_RUN_STEPS.map((step, n) => (done[n] ? '\u2713 ' : '\u25cb ') + label(n)).join('  ')) + '">' + escapeHtml(ui('editor.firstCount', { done: done.filter(Boolean).length, total: done.length })) + '</button>';   // (a window under 1500 px wide: the count, a press shows the steps above it)
      const full = (all ? '' : count) + html + '<button type="button" class="firstrun-hide is-icon" data-firstrun="hide" title="' + escapeHtml(ui('editor.firstHide')) + '" aria-label="' + escapeHtml(ui('editor.firstHide')) + '">' + uiIcon('close') + '</button>';
      if (pill.dataset.html !== full) { pill.innerHTML = full; pill.dataset.html = full; }
    },
  };
