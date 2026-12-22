//@ Section 17: editor methods for slide actions (runAction), redrawing and the status; continues in 17-editor-slide-list, second half of 17-editor-slides.
//@ inside: const editor = { ... } (from 17-editor-screen)
//@ uses: notesStart, editor, editorCanvas, editorTools, showToast, announce, uiParts, editorLanguages, slideChapters, motion, editorCommands, runSafely, slideRefs, setPlainText, editorTouch, slideGaps, freshFileName, editorTalkView, editorOutline (from 17-editor-outline-view, 17-editor-outline-notes, 17-editor-core-editor, 18-editor-canvas, 19-tools-animations-2, 03c-interface, 17-editor-languages, 05-sync, 20c-commands-menus, 03-helpers, 03-helpers-slide-refs, 20f-editor-touch-start, 17-editor-core, 17-editor-routes-view)
//@ where: editor-only
    runAction(action, button) {
      // while the slide plays on the canvas, a change first brings the still slide back (the playing copy is never written)
      if (editorTools.playStep >= 0 && !/^(play-|zoom-|view-|motion-|bar-animate$|bar-more$|bar-styles$|bar-align$|bar-appear$|slide-pace$|view-timeline$|code-run$|code-stop$|motion-mine-save$|motion-mine-export$|motion-mine-import$|motion-mine-remove$|morph-pair$|motion-orient$|select-path$|shortcuts$|close-dialog$|command-palette$|pin-)/.test(action)) editorTools.stopPlaying();
      // the name of the undo step this button makes (History list): its text, or its title when the text is only a sign (↑, +)
      const caption = button && (button.querySelector(':scope > span') || button);
      const text = caption ? caption.textContent.replace(/[▶■↑↓]/g, '').replace(/\s+/g, ' ').trim() : '';
      this.nextLabel = button ? (historyLabel(text.length >= 3 ? text : String(button.getAttribute('title') || text).replace(/\s*\(.*?\)\s*$/, '')) || null) : null;
      try { this.withCommandLabel(action, () => this.runActionNamed(action, button)); } finally { this.nextLabel = null; }
    },
    /** Runs `work` with the undo step named after the command `id` (its name in the menus: "Delete", "Duplicate", never just "Change"), unless a caller already named it. */
    withCommandLabel(id, work) {
      runSafely('outline view', () => editorOutline.flush());   // (before the action looks at the slides)
      const command = !this.nextLabel && editorCommands.commandById(id);
      if (command) this.nextLabel = historyLabel(ui(command[1]).replace(/…$/, ''));
      try { work(); } finally { if (command) this.nextLabel = null; }
    },
    /** Runs a button's action by its name: the editor's own actions here, the rest by the part that knows it. */
    runActionNamed(action, button) {
      const actions = {
        undo: () => this.undo(), redo: () => this.redo(), play: () => this.playFromHere(), 'export-pdf': () => this.exportPdf(), 'print-handout': () => this.exportPdf(true), 'print-lines': () => this.exportPdf('lines'),
        settings: () => { settingsPanel.page = 'look'; settingsPanel.open(); },   // (File › Settings…: the themes first, on Look)
        'theme-settings': () => this.openLook(), save: () => this.save(), 'save-as': () => this.saveAs(), new: () => this.openNewDialog(), 'new-start': () => this.pickStarter(button, true),
        'new-notes': () => notesStart.open({ theme: this.starterTheme, lang: this.starterLang, langChosen: this.starterLangChosen }),   // (round 256: New presentation › From my notes)
        close: () => this.askToClose(), 'add-slide': () => this.openTemplateDialog(), 'bar-new-slide': () => this.openTemplateDialog(), 'duplicate-slide': () => this.duplicateSlide(), 'duplicate-glide': () => this.duplicateSlide(true),
        'delete-slide': () => this.deleteSlide(), 'slide-up': () => this.moveSelectedBy(-1), 'slide-down': () => this.moveSelectedBy(1),
        'close-dialog': () => this.closeDialog(),
        'data-tables': () => editorTables.open(), 'data-unlink': () => editorTables.unlink(), 'block-make': () => editorBlocks.make(), 'block-update': () => editorBlocks.updateAll(), 'block-detach': () => editorBlocks.detach(), 'reusable-blocks': () => editorBlocks.open(),
        'command-palette': () => editorCommands.openPalette(true),
        'export-clean': () => this.exportWithoutEditor(),
        'export-no-presenter': () => this.exportWithout({ presenter: true }),
        'export-slides-only': () => exportScope.open(),   // Save a copy with the slides only…: which slides first
        'add-template': () => {
          const source = button.dataset.template === '' ? this.blankSlide(true) : this.templateScenes().find(scene => scene.getAttribute('data-name') === button.dataset.template);
          if (source) layoutFinder.used(button.dataset.template);   // (+ New slide › Recent)
          if (source && this.layoutChange) glide(() => this.changeLayout(source));   // Change layout…: this slide in that layout
          else if (source) this.addSlide(source, this.templateScenes().find(scene => scene.getAttribute('data-name') === source.getAttribute('data-then')));
        },
        'change-layout': () => this.openTemplateDialog(true),
        'outline-slides': () => outlineSlides.open(),   // Slide › Slides from an outline…
        'replace-logo': () => editorCanvas.pickFile('image/*', file => editorCanvas.replaceLogo(file)),
        'talk-versions': () => editorRoutes.open(),   // All slides › Talk versions…
        'status-time': () => fitTalk.open(button),   // the status bar's talk time: Fit my talk (round 252, 17-editor-fit-talk; its More options… opens Talk versions with Fit my talk)
        'brand-kit': () => brandKit.open(false),   // Theme from a brand… (a logo or a PowerPoint theme)
        'make-it-mine': () => brandKit.open(true),   // Make it mine… (your logo, its theme, your name on the title slide)
      };
      if (actions[action]) runSafely('editor: ' + action, actions[action]);
      else if (editorTalkView.runAction(action, button)) { /* (round 304: the version switcher, its menu, the Slide tab's version pills) */ }
      else if (!aiWriting.runAction(action, button) && !editorTools.runAction(action, button) && !editorComments.runAction(action, button) && !editorLayers.runAction(action, button) && !editorMotion.runAction(action, button) && !editorCommands.runAction(action, button) && !editorCode.runAction(action)) editorCanvas.runAction(action, button);
    },
    /** `opened`: the slide that was open until now, when only another slide was opened (the slide list then moves two marks, nothing more). */
    /** `soon`: the slide list and the panel are drawn after the slide shows (redrawSoon; a number: not before that many ms after the last request); 'open': they are only marked to draw (editor.open draws them, one task each). */
    renderAll(opened, soon) {
      if (!this.element || !this.model) return;
      // (the slides on the canvas show the fonts chosen for all slides: the live deck gets the model's two marks)
      ['data-font-headings', 'data-font-text', 'data-text-scale'].forEach(name => { const value = this.model.getElementById('deck').getAttribute(name); if (value) deck.setAttribute(name, value); else deck.removeAttribute(name); });
      this.renderStatus();
      runSafely('languages', () => editorLanguages.renderBar());   // the language switcher, and the Translations window
      runSafely('talk version', () => editorTalkView.renderBar());   // (round 304: the version you work in; an undo may take it away)
      if (soon === 'open') ['list', 'panel'].forEach(part => this.redrawParts.add(part));
      else if (soon) this.redrawSoon(['list', 'panel'], typeof soon === 'number' ? soon : 0);
      else if (!opened || !this.markOpenLine(opened)) this.renderSlideList();
      editorCanvas.render(this.selected);
      if (!soon) this.renderPanel();
      editorMotion.restoreScrub();   // a redraw after a change keeps the slide at the playhead (section 20b)
      editorCommands.showHint();   // an empty slide says how to start (section 20c)
      if (this.overviewOpen()) editorLayers.openOverview({ redraw: true });   // after a move, undo or redo: the overview shows the new order
      if (editorRoutes.isOpen()) editorRoutes.render();   // the Talk versions window too
      if (mediaInventory.isShown()) mediaInventory.render();   // and the Pictures and media window (after an undo or redo it shows the files as they are now)
      if (editorTables.isOpen()) editorTables.render();   // the Data tables window and the Reusable blocks window
      if (editorBlocks.isOpen()) editorBlocks.render();
    },
    /** Draws the panel and/or the slide list ('panel', 'list') soon instead of now: just after the next paint, so what was clicked,
        moved or undone shows first; once however often it is asked in a frame, with the state of then. `wait`: not before that
        many ms after the last request (a run of arrow presses: one redraw when it ends). renderPanel and renderSlideList draw
        at once and drop their request; code that reads the panel right after a change calls flushRedraw. */
    redrawSoon(parts, wait = 0) {
      parts.forEach(part => this.redrawParts.add(part));
      if (!wait && this.redrawQueued) return;   // (the one already asked for draws the latest state)
      const ticket = this.redrawTicket = (this.redrawTicket || 0) + 1;   // (a later request with a wait takes over)
      this.redrawQueued = !wait;
      setTimeout(() => requestAnimationFrame(() => setTimeout(() => { if (ticket === this.redrawTicket) this.flushRedraw(); })), wait);
    },
    /** Draws now what redrawSoon was asked for. */
    flushRedraw() {
      this.redrawTicket = (this.redrawTicket || 0) + 1;
      this.redrawQueued = false;
      const parts = this.redrawParts;
      this.redrawParts = new Set();
      if (!this.isOpen() || !this.model) return;
      if (parts.has('list')) this.renderSlideList();
      if (parts.has('panel')) this.renderPanel();
    },
    /** The status bar: the file name, saved or not, and the open slide. */
    renderStatus() {
      if (!this.element) return;
      const fileChip = this.element.querySelector('.editor-file');
      const bound = boundFreshFile(), fresh = bound ? '' : freshFileName(), shownName = bound ? bound.name : fresh || currentFileName();   // (round 291: a fresh talk shows the name its first save suggests, then the file it was saved into)
      setPlainText(fileChip.querySelector(':scope > span'), shownName);   // (in place: a replaced text makes the browser style the whole editor again, its :has() rules)
      fileChip.title = fresh ? ui('editor.fileFresh', { file: fresh, current: currentFileName() }) : shownName;   // (below 1100 px wide the chip is hidden: the Save button's tooltip and the page title keep the name)
      fileChip.classList.toggle('is-fresh', !!fresh);
      const saveButton = this.element.querySelector('.editor-bar [data-action="save"]'), saveTip = fresh ? 'editor.saveTooltipFresh' : 'editor.saveTooltip';   // (round 306: a talk never saved gets a file of its own on its first Save)
      if (saveButton && saveButton.dataset.uiTitle !== saveTip) { saveButton.dataset.uiTitle = saveTip; saveButton.title = ui(saveTip); }
      const status = this.element.querySelector('.editor-status'), statusText = this.saving ? ui('editor.statusSaving') : this.downloadedRevision === (this.revision || 0) ? ui('editor.statusDownloaded', { file: this.downloadedName || currentFileName() }) : this.dirty ? ui(this.draftFailed ? 'editor.statusDraftFailed' : 'editor.statusUnsaved') : ui(this.draftsOff ? 'editor.statusDraftsOff' : 'editor.statusSaved');
      runSafely('first steps', () => editorFirstRun.update());
      const justSaved = status.classList.contains('is-saving') && !this.saving && !this.dirty;   // (a save just ended well: the dot turns into a check for a moment)
      const shortText = this.saving ? statusText : this.downloadedRevision === (this.revision || 0) ? ui('editor.statusShortDownloaded') : this.dirty ? ui(this.draftFailed ? 'editor.statusShortDraftFailed' : 'editor.statusShortUnsaved') : ui(this.draftsOff ? 'editor.statusShortDraftsOff' : 'editor.statusShortSaved');   // (round 250: "Saved, no drafts" when this browser keeps none)
      if (status.title !== statusText) { setPlainText(status.querySelector('.status-long'), statusText); setPlainText(status.querySelector('.status-short'), shortText); status.title = statusText; playAgain(status, 'is-changed'); }   // (Saving, Saved, Unsaved: the words slide in when they change; a window under 800 px shows the short words, the tooltip the whole)
      if (justSaved) { status.classList.add('is-saved-now'); setTimeout(() => status.classList.remove('is-saved-now'), 2000); }
      status.classList.toggle('is-unsaved', this.dirty);
      this.element.classList.toggle('is-unsaved', this.dirty);   // (the dot on Save of a phone's bar: css/13, a class instead of a :has() rule)
      status.classList.toggle('is-saving', !!this.saving);   // (the dot before the words: css/13)
      if (this.isOpen()) document.title = (this.dirty ? '● ' : '') + shownName + ' — ' + ui('editor.title');   // as a desktop program's window
      this.element.querySelector('[data-action="undo"]').disabled = !this.history.length;
      this.element.querySelector('[data-action="redo"]').disabled = !this.future.length;
      const lastSlide = this.modelScenes().length <= 1;
      this.element.querySelectorAll('.editor-slide-actions [data-action="delete-slide"]').forEach(button => {   // (the only slide cannot go: the trash looks off, yet a press says why: editor.lastSlideStays)
        if (lastSlide) button.setAttribute('aria-disabled', 'true'); else button.removeAttribute('aria-disabled');
        button.title = ui(lastSlide ? 'editor.lastSlideStays' : 'editor.deleteSlide');
      });
      this.element.dataset.undoSteps = this.history.length;   // (how many undo steps there are: lets a test see whether an action changed the work)
      runSafely('tray', () => editorTray.idle());   // (round 250: a small window's empty row names the open slide)
      runSafely('notes pane', () => editorNotesPane.render());   // (round 250: the notes under the slide follow the open slide and Undo)
    },

    /* ---- The slide list (left) ---- */
    setUpSlideList() {
      const list = this.element.querySelector('.editor-slide-list');
      // a click on a slide gives the keyboard back to the editor's keys (as before); only F6 puts it in the list
      list.addEventListener('click', event => { if (event.detail && list.contains(document.activeElement)) document.activeElement.blur(); }, true);
      // picked slides are "in hand" (Delete deletes them) until you click or type anywhere outside the list
      ['pointerdown', 'focusin'].forEach(type => this.element.addEventListener(type, event => { if (!list.contains(event.target)) this.picksInHand = false; }, true));
      // with the keyboard in the list (F6): ↑ ↓ Home End choose a slide, Enter goes to that slide
      list.addEventListener('keydown', event => this.onSlideListKey(event, list));
      list.addEventListener('click', event => {
        const item = event.target.closest('li[data-index]');
        if (!item) return;
        const scene = this.modelScenes()[Number(item.dataset.index)];
        // Ctrl+click or Shift+click: several slides picked (with the open one), for "Use on the selected slides"
        if ((event.ctrlKey || event.metaKey || event.shiftKey) && scene && this.selected) { this.pickSlide(scene, event.shiftKey); return; }
        this.slidePicks = null;
        this.select(scene);
        this.picksInHand = true;   // (Delete now deletes this slide, until you click or type elsewhere: onCanvasKey)
      });
      // right-click on a slide: its menu (Duplicate, Skip, Delete), as a long press on a touch screen
      list.addEventListener('contextmenu', event => {
        const item = event.target.closest('li[data-index]');
        if (!item) return;
        event.preventDefault();
        editorTouch.openSlideMenu(item, event.clientX, event.clientY);
      });
      this.setUpSlideDrag(list);
      slideGaps.attach(list, list.parentElement, 'y', ':scope > li[data-index]');   // (round 253: + between slides, and the ⋯ of the slide under the pointer)
      slideGaps.attachMore(list, list.parentElement);
      slideChapters.attach(list);   // (round 254: a chapter's head folds, renames and drags the chapter)
    },
    /** With the keyboard in the slide list (F6): ↑ ↓ Home End choose a slide, Enter goes to it, Alt+↑/↓ moves it; Shift+↑/↓ and Ctrl+Space pick slides; ← → F2 Alt+Shift+↑/↓ for its chapter. */
    onSlideListKey(event, list) {
      const onSlide = event.target.matches('li[data-index]'), at = onSlide ? Number(event.target.dataset.index) : -1;
      if (onSlide && slideGaps.onKey(event, at)) return;   // Insert or Ctrl+M: a new slide after this one, Shift+Ctrl+M before it (round 253)
      if (onSlide && slideChapters.onKey(event, at)) return;   // (round 254: ← folds the chapter, → opens it, F2 renames it, Alt+Shift+↑/↓ moves it)
      if (onSlide && this.selected && ((event.shiftKey && !event.ctrlKey && !event.metaKey && !event.altKey && ['ArrowUp', 'ArrowDown'].includes(event.key)) || ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.key === ' '))) {
        event.preventDefault();   // (round 254: the list is multi-select: Shift+↑/↓ picks from the open slide to the next line, Ctrl+Space picks or drops the focused one)
        event.stopPropagation();
        const to = event.key === ' ' ? at : this.lineStep(at, event.key === 'ArrowUp' ? -1 : 1), scene = this.modelScenes()[to];
        if (!scene) return;
        this.pickSlide(scene, event.key !== ' ');
        const line = list.children[to];
        if (line) line.focus({ preventScroll: false });
        return;
      }
      if (onSlide && (event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey && !event.ctrlKey && !event.altKey))) { event.preventDefault(); event.stopPropagation(); editorTouch.openSlideMenu(event.target); return; }   // (the slide's menu, above it)
      if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === 'd' && onSlide) {   // Ctrl+D copies the picked slides (or the open one), as in the slide's menu
        event.preventDefault();
        event.stopPropagation();
        this.duplicateSlide();
        return;
      }
      const clip = (event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && onSlide ? { a: 'all', c: 'copy', x: 'cut', v: 'paste' }[event.key.toLowerCase()] : '';
      if (clip) {   // (round 302: Ctrl+A picks every slide, Ctrl+C / Ctrl+X / Ctrl+V copy, cut and paste slides, each one undo step)
        event.preventDefault();
        event.stopPropagation();
        if (clip === 'all') this.pickAllSlides(); else if (clip === 'paste') this.pasteSlides(); else if (this.copySlides(clip === 'cut')) editorTools.markSystemClipboard(this.slideClipboardMark);
        const line = list.querySelector('li[tabindex="0"]');
        if (line) line.focus({ preventScroll: false });
        return;
      }
      if (event.altKey && !event.ctrlKey && !event.metaKey && ['ArrowUp', 'ArrowDown'].includes(event.key) && event.target.matches('li[data-index]')) {   // Alt+↑/↓ moves the slide, the keyboard stays on it
        event.preventDefault();
        event.stopPropagation();
        const before = this.modelScenes().indexOf(this.selected);
        this.moveSelectedBy(event.key === 'ArrowUp' ? -1 : 1);
        const at = this.modelScenes().indexOf(this.selected), item = list.querySelector('li[tabindex="0"]');
        if (item) item.focus();
        const total = this.modelScenes().length;
        if (at !== before) announce(uiParts('editor.slideMovedTo', { title: editorLanguages.headingOf(this.selected), number: at + 1, total }, ['title']));
        else announce(ui(event.key === 'ArrowUp' ? 'editor.alreadyFirst' : 'editor.alreadyLast'), true);   // (a move that cannot happen says so)
        return;
      }
      if (event.ctrlKey || event.metaKey || event.altKey || !event.target.matches('li[data-index]')) return;
      const scenes = this.modelScenes(), index = at >= 0 ? at : scenes.indexOf(this.selected);   // (from the focused line: after Shift+↑/↓ it may be another than the open one)
      const next = { ArrowDown: this.lineStep(index, 1), ArrowUp: this.lineStep(index, -1), Home: this.lineStep(-1, 1), End: this.lineStep(scenes.length, -1) }[event.key];   // (folded-away and hidden slides are passed)
      if (next !== undefined) {
        event.preventDefault();
        event.stopPropagation();   // (not also: move the selected element)
        if (scenes[next] && (next !== index || scenes[next] !== this.selected)) { this.slidePicks = null; this.select(scenes[next]); }
      } else if (event.key === 'Enter') {
        event.preventDefault();
        event.stopPropagation();
        this.focusRegion(0);
      }
    },
    /** The next line of the slide list on show from `index` one step along (folded-away and hidden left-out slides are passed); -1 when there is none. */
    lineStep(index, step) {
      const list = this.element.querySelector('.editor-slide-list'), hides = list.classList.contains('hides-off-version');
      let at = slideChapters.shownStep(index, step);
      while (at >= 0 && hides && list.children[at].classList.contains('is-off-version') && !list.children[at].classList.contains('is-selected')) at = slideChapters.shownStep(at, step);
      return at;
    },
    /** Ctrl+click (or Shift+click, `range`) on a slide in the list: picks it with the open one, for "Use on the selected slides" and Delete. */
    pickSlide(scene, range) {
      editorCanvas.selectElement(null);   // (Delete is for the picked slides now, not an element)
      this.picksInHand = true;   // (Delete now deletes the picks: onCanvasKey, 17-editor-keys)
      this.slidePicks = this.slidePicks || new Set();
      if (!this.slidePicks.size) this.slidePicks.add(this.selected.getAttribute('data-name'));
      const name = scene.getAttribute('data-name'), scenes = this.modelScenes(), before = this.slidePicks.size;
      if (range) {   // Shift: every slide from the open one to this one
        const [from, to] = [scenes.indexOf(this.selected), scenes.indexOf(scene)].sort((a, b) => a - b), lines = this.element.querySelector('.editor-slide-list').children;
        this.slidePicks = new Set(scenes.slice(from, to + 1).filter((between, at) => between === this.selected || between === scene || !(lines[from + at] && lines[from + at].classList.contains('is-folded-away'))).map(between => between.getAttribute('data-name')));   // (a second Shift+click makes the range shorter again; round 254: slides folded away in a chapter are not picked unseen)
      } else if (this.slidePicks.has(name) && scene !== this.selected) this.slidePicks.delete(name); else this.slidePicks.add(name);
      this.renderSlideList();
      this.renderPanel();
      const said = ui('editor.slidesPicked', { count: this.slidePicks.size });
      const shown = this.pickToast && this.pickToast.isConnected && !this.pickToast.classList.contains('is-leaving') ? this.pickToast : null;
      if (before < 2 && this.slidePicks.size >= 2 && !shown) { showToast(said); this.pickToast = Array.from(deck.querySelectorAll(':scope > .toast')).pop() || null; }
      else { if (shown) shown.textContent = said; announce(said, true); }   // (rounds 254 and 302: the message shows once, when slides are first picked, and a message still on screen follows the count in place; each next pick is said quietly to a screen reader)
    },
    /** Dragging slides in the list: a picture follows the pointer, a line shows where it lands, a drop moves it (picked slides go together). */
    setUpSlideDrag(list) {
      let dragged = null, chapter = null;   // (chapter: the slides of a chapter dragged by its head, or by the line of a folded chapter, round 254)
      list.addEventListener('dragstart', event => {
        const item = event.target.closest('li[data-index]');
        if (!item) return;
        dragged = this.modelScenes()[Number(item.dataset.index)];
        const byHead = !!list.pressedHead && item.contains(list.pressedHead);
        chapter = byHead || item.classList.contains('is-folded') ? slideChapters.runScenes(Number(item.dataset.index)) : null;
        if (chapter && chapter.length < 2) chapter = null;
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData('text/plain', item.dataset.index);
        // the picture that follows the pointer: the slide's own small picture with its number (made off screen, gone at once)
        const thumb = item.querySelector('.editor-thumb'), ghost = thumb.cloneNode(true);
        ghost.classList.add('editor-drag-ghost');
        ghost.style.width = thumb.offsetWidth + 'px';
        const group = chapter ? chapter.length : this.pickedSlides() && this.pickedSlides().includes(dragged) ? this.pickedSlides().length : 0;   // (picked slides, or a chapter, go together: the picture says how many)
        ghost.dataset.number = (Number(item.dataset.index) + 1) + (group ? ' +' + (group - 1) : '');
        this.element.appendChild(ghost);
        event.dataTransfer.setDragImage(ghost, 24, 24);
        setTimeout(() => { ghost.remove(); (chapter ? chapter.map(scene => list.children[this.modelScenes().indexOf(scene)]).filter(Boolean) : group ? list.querySelectorAll('.is-picked') : [item]).forEach(each => each.classList.add('is-dragging')); });
      });
      // where the dragged slide would land: before the line the pointer is on, or (its lower half) before the next one
      const landing = event => {
        let item = event.target.closest('li[data-index]'), after = false;
        if (item) after = event.clientY > item.getBoundingClientRect().top + item.offsetHeight / 2;
        else {   // (a gap or a chapter's padding: before the next line, the nearest edge; only past the last line: to the end)
          const lines = Array.from(list.querySelectorAll('li[data-index]'));
          item = lines.find(line => { const box = line.getBoundingClientRect(); return box.height && box.top + box.height / 2 > event.clientY; }) || null;
          if (!item) { item = lines[lines.length - 1]; after = true; }
          if (!item) return null;
        }
        return { item, after, target: this.modelScenes()[Number(item.dataset.index) + (after ? 1 : 0)] || null };
      };
      const clearMarks = () => list.querySelectorAll('.is-drop-before, .is-drop-after, .is-dragging').forEach(other => other.classList.remove('is-drop-before', 'is-drop-after', 'is-dragging'));
      list.addEventListener('dragover', event => {
        const spot = landing(event);
        if (!dragged || !spot) return;
        event.preventDefault();
        list.querySelectorAll('.is-drop-before, .is-drop-after').forEach(other => other.classList.remove('is-drop-before', 'is-drop-after'));
        spot.item.classList.add(spot.after ? 'is-drop-after' : 'is-drop-before');
      });
      list.addEventListener('drop', event => {
        const spot = landing(event);
        clearMarks();
        if (!dragged) return;
        event.preventDefault();
        const all = this.modelScenes();
        if (chapter) {   // (a chapter: dropped at the nearest chapter boundary, one undo step "Move chapter")
          const index = spot ? Number(spot.item.dataset.index) + (spot.after ? 1 : 0) : all.length, run = chapter;
          dragged = chapter = null;
          const goesBefore = slideChapters.dropTarget(index, run), staysPut = goesBefore === all[all.indexOf(run[run.length - 1]) + 1] || (!goesBefore && all[all.length - 1] === run[run.length - 1]);
          if (!staysPut) slideChapters.moveRun(run, goesBefore);
          return;
        }
        const target = spot ? spot.target : null;
        const group = this.pickedSlides(), moving = group && group.includes(dragged) ? group : null;   // (a picked slide dragged: all the picked slides go, in their order)
        const moved = moving || [dragged], anchor = moved.includes(target) ? all.slice(all.indexOf(target)).find(other => !moved.includes(other)) || null : target;
        const rest = all.filter(scene => !moved.includes(scene)), at = anchor ? rest.indexOf(anchor) : rest.length;
        const staysPut = [...rest.slice(0, at), ...moved, ...rest.slice(at)].every((scene, index) => scene === all[index]);   // (the same order: no undo step)
        if (!staysPut) this.moveSlide(moving || dragged, target);
        dragged = null;
      });
      list.addEventListener('dragend', () => { dragged = chapter = null; clearMarks(); });
    },
