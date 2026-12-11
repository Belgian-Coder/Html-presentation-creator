//@ Section 17: editor methods for slide actions (runAction), the slide list and moving slides, second half of 17-editor-slides.
//@ inside: const editor = { ... } (from 17-editor-screen)
//@ uses: editor, editorCanvas, editorTools, showToast, editorLanguages, motion, editorCommands, runSafely, slideRefs, setPlainText, editorTouch (from 17-editor-core, 18-editor-canvas, 19-tools-animations-2, 03c-interface, 17-editor-languages, 05-sync, 20c-commands-menus, 03-helpers, 20f-editor-touch)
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
      const command = !this.nextLabel && editorCommands.commandById(id);
      if (command) this.nextLabel = historyLabel(ui(command[1]).replace(/…$/, ''));
      try { work(); } finally { if (command) this.nextLabel = null; }
    },
    /** Runs a button's action by its name: the editor's own actions here, the rest by the part that knows it. */
    runActionNamed(action, button) {
      const actions = {
        undo: () => this.undo(), redo: () => this.redo(), play: () => this.playFromHere(), 'export-pdf': () => this.exportPdf(), 'print-handout': () => this.exportPdf(true), 'print-lines': () => this.exportPdf('lines'),
        settings: () => settingsPanel.open(), 'theme-settings': () => this.openLook(), save: () => this.save(), 'save-as': () => this.saveAs(), new: () => this.openNewDialog(), 'new-start': () => { this.closeDialog(); this.newPresentation(button.dataset.starter); },
        close: () => this.askToClose(), 'add-slide': () => this.openTemplateDialog(), 'duplicate-slide': () => this.duplicateSlide(), 'duplicate-glide': () => this.duplicateSlide(true),
        'delete-slide': () => this.deleteSlide(), 'slide-up': () => this.moveSelectedBy(-1), 'slide-down': () => this.moveSelectedBy(1),
        'close-dialog': () => this.closeDialog(),
        'data-tables': () => editorTables.open(), 'data-unlink': () => editorTables.unlink(), 'block-make': () => editorBlocks.make(), 'block-update': () => editorBlocks.updateAll(), 'block-detach': () => editorBlocks.detach(), 'block-window': () => editorBlocks.open(),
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
        'status-time': () => { editorRoutes.open(); editorRoutes.fit.shown = true; editorRoutes.render(); },   // the status bar's talk time: Talk versions with Fit to a time slot proposed
        'brand-kit': () => brandKit.open(false),   // Theme from a brand… (a logo or a PowerPoint theme)
        'make-it-mine': () => brandKit.open(true),   // Make it mine… (your logo, its theme, your name on the title slide)
      };
      if (actions[action]) runSafely('editor: ' + action, actions[action]);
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
      setPlainText(fileChip.querySelector(':scope > span'), currentFileName());   // (in place: a replaced text makes the browser style the whole editor again, its :has() rules)
      fileChip.title = currentFileName();   // (below 1100 px wide the chip is hidden: the Save button's tooltip and the page title keep the name)
      const status = this.element.querySelector('.editor-status'), statusText = this.saving ? ui('editor.statusSaving') : this.downloadedRevision === (this.revision || 0) ? ui('editor.statusDownloaded', { file: currentFileName() }) : this.dirty ? ui(this.draftFailed ? 'editor.statusDraftFailed' : 'editor.statusUnsaved') : ui(this.draftsOff ? 'editor.statusDraftsOff' : 'editor.statusSaved');
      runSafely('first steps', () => editorFirstRun.update());
      const justSaved = status.classList.contains('is-saving') && !this.saving && !this.dirty;   // (a save just ended well: the dot turns into a check for a moment)
      if (status.textContent !== statusText) { status.textContent = statusText; playAgain(status, 'is-changed'); }   // (Saving, Saved, Unsaved: the words slide in when they change)
      if (justSaved) { status.classList.add('is-saved-now'); setTimeout(() => status.classList.remove('is-saved-now'), 2000); }
      status.classList.toggle('is-unsaved', this.dirty);
      this.element.classList.toggle('is-unsaved', this.dirty);   // (the dot on Save of a phone's bar: css/13, a class instead of a :has() rule)
      status.classList.toggle('is-saving', !!this.saving);   // (the dot before the words: css/13)
      if (this.isOpen()) document.title = (this.dirty ? '● ' : '') + currentFileName() + ' — ' + ui('editor.title');   // as a desktop program's window
      this.element.querySelector('[data-action="undo"]').disabled = !this.history.length;
      this.element.querySelector('[data-action="redo"]').disabled = !this.future.length;
      const lastSlide = this.modelScenes().length <= 1;
      this.element.querySelectorAll('.editor-slide-actions [data-action="delete-slide"]').forEach(button => {   // (the only slide cannot go: the trash looks off, yet a press says why: editor.lastSlideStays)
        if (lastSlide) button.setAttribute('aria-disabled', 'true'); else button.removeAttribute('aria-disabled');
        button.title = ui(lastSlide ? 'editor.lastSlideStays' : 'editor.deleteSlide');
      });
      this.element.dataset.undoSteps = this.history.length;   // (how many undo steps there are: lets a test see whether an action changed the work)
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
    },
    /** With the keyboard in the slide list (F6): ↑ ↓ Home End choose a slide, Enter goes to it, Alt+↑/↓ moves it. */
    onSlideListKey(event, list) {
      if (event.altKey && !event.ctrlKey && !event.metaKey && ['ArrowUp', 'ArrowDown'].includes(event.key) && event.target.matches('li[data-index]')) {   // Alt+↑/↓ moves the slide, the keyboard stays on it
        event.preventDefault();
        event.stopPropagation();
        const before = this.modelScenes().indexOf(this.selected);
        this.moveSelectedBy(event.key === 'ArrowUp' ? -1 : 1);
        const at = this.modelScenes().indexOf(this.selected), item = list.querySelector('li[tabindex="0"]');
        if (item) item.focus();
        if (at !== before) announce(ui('editor.touchMovedTo', { number: at + 1 }), true);
        return;
      }
      if (event.ctrlKey || event.metaKey || event.altKey || !event.target.matches('li[data-index]')) return;
      const scenes = this.modelScenes(), index = scenes.indexOf(this.selected);
      const next = { ArrowDown: index + 1, ArrowUp: index - 1, Home: 0, End: scenes.length - 1 }[event.key];
      if (next !== undefined) {
        event.preventDefault();
        event.stopPropagation();   // (not also: move the selected element)
        if (scenes[next] && next !== index) this.select(scenes[next]);
      } else if (event.key === 'Enter') {
        event.preventDefault();
        event.stopPropagation();
        this.focusRegion(0);
      }
    },
    /** Ctrl+click (or Shift+click, `range`) on a slide in the list: picks it with the open one, for "Use on the selected slides" and Delete. */
    pickSlide(scene, range) {
      editorCanvas.selectElement(null);   // (Delete is for the picked slides now, not an element)
      this.picksInHand = true;   // (Delete now deletes the picks: onCanvasKey, 17-editor-keys)
      this.slidePicks = this.slidePicks || new Set();
      if (!this.slidePicks.size) this.slidePicks.add(this.selected.getAttribute('data-name'));
      const name = scene.getAttribute('data-name'), scenes = this.modelScenes();
      if (range) {   // Shift: every slide from the open one to this one
        const [from, to] = [scenes.indexOf(this.selected), scenes.indexOf(scene)].sort((a, b) => a - b);
        this.slidePicks = new Set(scenes.slice(from, to + 1).map(between => between.getAttribute('data-name')));   // (a second Shift+click makes the range shorter again)
      } else if (this.slidePicks.has(name) && scene !== this.selected) this.slidePicks.delete(name); else this.slidePicks.add(name);
      this.renderSlideList();
      this.renderPanel();
      if (this.slidePicks.size === 2 || range) showToast(ui('editor.slidesPicked', { count: this.slidePicks.size }));   // (said once, not on every Ctrl+click)
    },
    /** Dragging slides in the list: a picture follows the pointer, a line shows where it lands, a drop moves it (picked slides go together). */
    setUpSlideDrag(list) {
      let dragged = null;
      list.addEventListener('dragstart', event => {
        const item = event.target.closest('li[data-index]');
        if (!item) return;
        dragged = this.modelScenes()[Number(item.dataset.index)];
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData('text/plain', item.dataset.index);
        // the picture that follows the pointer: the slide's own small picture with its number (made off screen, gone at once)
        const thumb = item.querySelector('.editor-thumb'), ghost = thumb.cloneNode(true);
        ghost.classList.add('editor-drag-ghost');
        ghost.style.width = thumb.offsetWidth + 'px';
        const group = this.pickedSlides() && this.pickedSlides().includes(dragged) ? this.pickedSlides().length : 0;   // (picked slides go together: the picture says how many)
        ghost.dataset.number = item.querySelector('.editor-slide-number').textContent + (group ? ' +' + (group - 1) : '');
        this.element.appendChild(ghost);
        event.dataTransfer.setDragImage(ghost, 24, 24);
        setTimeout(() => { ghost.remove(); (group ? list.querySelectorAll('.is-picked') : [item]).forEach(each => each.classList.add('is-dragging')); });
      });
      // where the dragged slide would land: before the line the pointer is on, or (its lower half) before the next one
      const landing = event => {
        const item = event.target.closest('li[data-index]');
        if (!item) return null;
        const after = event.clientY > item.getBoundingClientRect().top + item.offsetHeight / 2;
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
      list.addEventListener('dragover', event => { if (dragged && !event.target.closest('li[data-index]')) event.preventDefault(); });   // below the last slide: to the end
      list.addEventListener('drop', event => {
        const spot = landing(event);
        clearMarks();
        if (!dragged) return;
        event.preventDefault();
        const all = this.modelScenes();
        const target = spot ? spot.target : null;
        const group = this.pickedSlides(), moving = group && group.includes(dragged) ? group : null;   // (a picked slide dragged: all the picked slides go, in their order)
        const staysPut = !moving && (target === dragged || all[all.indexOf(dragged) + 1] === target || (!target && all[all.length - 1] === dragged));
        if (!staysPut) this.moveSlide(moving || dragged, target);
        dragged = null;
      });
      list.addEventListener('dragend', () => { dragged = null; clearMarks(); });
    },
    /** Draws the slide list again: a small picture of each slide, its number and marks. */
    renderSlideList() {
      this.redrawParts.delete('list');
      const list = this.element.querySelector('.editor-slide-list');
      const hadKeyboard = list.contains(document.activeElement);   // (drawn again: the keyboard stays on the open slide)
      const assets = this.modelAssets();
      this.keepListPictures(assets);
      this.watchListFit(list);
      const livePictures = new Set(), items = [], freshStages = [], chapters = this.chapterRuns(), scenesNow = this.modelScenes();
      // the pictures of the lines around the open slide are built now, the others in free moments (fillListPictures): opening a big file does not wait for all of them
      const openAt = scenesNow.indexOf(this.selected), nearby = index => Math.abs(index - openAt) <= CONFIG.editor.listPicturesFirst;
      let waiting = false;
      scenesNow.forEach((scene, index) => {
        const selected = scene === this.selected, picked = !!this.slidePicks && this.slidePicks.has(scene.getAttribute('data-name'));
        // (kept by the slide's name, not the slide's element: Undo and Redo make every slide a new element, and no picture has to be built again for them)
        const pictureKey = scene.getAttribute('data-name') || '', repeated = livePictures.has(pictureKey);   // (two slides with one name: the second gets no kept picture)
        let picture = repeated ? null : this.listPictures.get(pictureKey);
        livePictures.add(pictureKey);
        const stamp = this.slideChanged.get(scene);   // (the same slide element, not changed since its line was drawn: its HTML is not written out to compare)
        const markup = picture && picture.node === scene && picture.stamp === stamp ? picture.markup : scene.outerHTML;
        // nothing changed in this slide's line (its slide, its number, selected or picked): the same line stays in the list
        if (picture && picture.item && picture.markup === markup && picture.index === index && picture.selected === selected && picture.picked === picked && picture.chapter === chapters[index].size + chapters[index].text) {
          picture.item.classList.remove('is-drop-before', 'is-drop-after', 'is-dragging', 'is-lifted');   // (marks of a drag that is over)
          Object.assign(picture, { node: scene, stamp });
          items.push(picture.item);
          return;
        }
        const newCopy = !picture || picture.markup !== markup;   // (a line drawn again for another number keeps its picture, already fitted)
        if (newCopy) { picture = { markup, copy: null }; if (!repeated) this.listPictures.set(pictureKey, picture); }
        const item = this.slideLine(scene, index, chapters[index], selected, picked);
        Object.assign(picture, { item, node: scene, stamp, index, selected, picked, chapter: chapters[index].size + chapters[index].text });
        item.listPicture = picture;
        if (picture.copy || nearby(index)) freshStages.push(this.buildListPicture(picture, assets, true)); else waiting = true;
        items.push(item);
      });
      // the list becomes these lines in this order: lines already in place are not touched (no new layout for them)
      items.forEach((item, position) => { if (list.children[position] !== item) list.insertBefore(item, list.children[position] || null); });
      while (list.children.length > items.length) list.lastElementChild.remove();
      this.listPictures.forEach((picture, pictureKey) => { if (!livePictures.has(pictureKey)) this.listPictures.delete(pictureKey); });
      applyInterfaceTexts(list);
      scaleSlideList(list, freshStages);
      this.showOpenLine(list, hadKeyboard);
      if (waiting) this.fillListPictures(list);
    },
    /** Keeps the slide-list pictures while the files and logo stay the same; a new logo or file makes every picture again. */
    keepListPictures(assets) {
      const assetsBlock = this.model.getElementById('deckAssets'), logo = this.modelStage().querySelector(':scope > .logo');
      const assetsText = (assetsBlock ? assetsBlock.textContent : '') + (logo ? logo.outerHTML : '');   // (a new logo or corner: every picture again, the logo is in each)
      if (!this.listPictures || this.listPicturesAssets !== assetsText) { this.listPictures = new Map(); this.listPicturesAssets = assetsText; this.listLogo = this.listLogoOf(logo, assets); }
    },
    /** Once per list: builds the cover title of a line when it comes into view (one listener for all lines, in the capture phase: the event does not bubble). */
    watchListFit(list) {
      if (list.hasFitWatch) return;
      list.hasFitWatch = true;
      list.addEventListener('contentvisibilityautostatechange', event => {   // (each line in a task of its own: lines coming into view together never make one long task; a line is near the view before it shows)
        const item = event.target;
        if (!event.skipped && item.parentElement === list) setTimeout(() => { if (item.parentElement === list) { this.buildListPicture(item.listPicture); fitListPicture(item); } });
      }, true);
    },
    /** One line of the slide list: number, picture box, title and badges (the picture is put in by the caller). */
    slideLine(scene, index, chapter, selected, picked) {
      const item = document.createElement('li');
      item.dataset.index = index;
      item.draggable = true;
      item.setAttribute('role', 'option');
      item.setAttribute('aria-selected', String(selected));
      item.tabIndex = selected ? 0 : -1;   // one stop for Tab: the open slide (the arrows go on from it)
      item.classList.toggle('is-selected', selected);
      item.classList.toggle('is-picked', picked);
      item.classList.toggle('is-skipped', scene.hasAttribute('data-skip'));
      item.classList.toggle('is-in-chapter', chapter.size > 1);
      const badges = (scene.hasAttribute('data-backup') ? '<span class="editor-badge" data-ui="editor.badgeBackup"></span>' : '') +
        (scene.hasAttribute('data-skip') ? '<span class="editor-badge" data-ui="editor.badgeSkipped"></span>' : '') +
        (scene.querySelector('[data-editor-note]:not([data-editor-note-done])') ? '<span class="editor-badge" data-ui="editor.badgeComments" data-ui-title="editor.badgeCommentsTooltip"></span>' : '');
      item.innerHTML = (chapter.text ? '<span class="editor-chapter-label" title="' + escapeHtml(chapter.text) + '">' + escapeHtml(chapter.text) + '</span>' : '') + '<span class="editor-slide-number">' + (index + 1) + '</span><div class="editor-thumb still-slide" aria-hidden="true"><div class="editor-thumb-stage"></div></div>' +
        '<span class="editor-slide-title" title="' + escapeHtml(editorLanguages.headingOf(scene)) + '">' + escapeHtml(editorLanguages.headingOf(scene)) + '</span>' + badges;
      item.setAttribute('aria-label', [(chapter.text ? chapter.text + ' ' : '') + (index + 1) + ' ' + editorLanguages.headingOf(scene)].concat(scene.hasAttribute('data-backup') ? ui('editor.badgeBackup') : [], scene.hasAttribute('data-skip') ? ui('editor.badgeSkipped') : [], badges.includes('badgeComments') ? ui('editor.badgeCommentsTooltip') : []).join(', '));   // (rows out of view draw no text: content-visibility)
      return item;
    },
    /** Puts a slide-list line's picture in its box (built first when it is not yet); gives the box, or nothing when it already
        had it. `fresh`: the line was just made (its picture is scaled with the others; else at once, at the list's width). */
    buildListPicture(picture, assets, fresh) {
      if (!picture || !picture.item) return null;
      const stage = picture.item.querySelector('.editor-thumb-stage');
      if (picture.copy && stage.firstChild === picture.copy) return null;
      if (!picture.copy) picture.copy = editorCanvas.stillCopyOf(picture.node, assets || this.modelAssets());
      stage.appendChild(picture.copy);
      if (this.listLogo && !picture.node.hasAttribute('data-hide-logo')) stage.appendChild(this.listLogo.cloneNode(true));   // (the deck's logo in its corner, as on the slide)
      if (!fresh) scaleSlideList(picture.item.parentElement, [stage]);
      return stage;
    },
    /** The deck's logo for the slide-list pictures (null: none set, hidden, or only the "Your logo" example). */
    listLogoOf(logo, assets) {
      if (!logo || logo.hasAttribute('hidden') || !logo.querySelector('img[data-asset]') || logo.querySelector('img[data-asset="img/logo-placeholder.svg"]')) return null;
      const copy = document.importNode(logo, true);
      copy.setAttribute('aria-hidden', 'true');
      resolveAssets(copy, assets);
      return copy;
    },
    /** Builds the slide-list pictures still waiting, a few at a time in free moments. */
    fillListPictures(list) {
      if (this.listFilling) return;
      this.listFilling = true;
      whenIdle(deadline => {
        this.listFilling = false;
        const until = performance.now() + Math.max(4, deadline ? deadline.timeRemaining() - 2 : 8), assets = this.modelAssets();
        for (const item of list.children) {
          if (!item.listPicture || item.listPicture.copy) continue;
          this.buildListPicture(item.listPicture, assets);
          if (performance.now() > until) { this.fillListPictures(list); return; }
        }
      });
    },
    /** The open slide's line glides into view and keeps the keyboard (Find or the form view went to another slide). */
    showOpenLine(list, hadKeyboard) {
      const selectedItem = list.querySelector('.is-selected');
      cancelAnimationFrame(this.openLineFrame || 0);
      if (selectedItem) this.openLineFrame = requestAnimationFrame(() => {   // (in the next frame, when the page is laid out anyway; a line already in view does not scroll)
        this.openLineFrame = 0;
        if (!selectedItem.isConnected) return;
        const box = selectedItem.getBoundingClientRect(), view = list.getBoundingClientRect();
        if (box.top < view.top || box.bottom > view.bottom || box.left < view.left || box.right > view.right) selectedItem.scrollIntoView({ block: 'nearest', behavior: motion.reduced ? 'auto' : 'smooth' });
      });
      if (hadKeyboard && selectedItem) selectedItem.focus({ preventScroll: true });
      if (editorFilmstrip.active()) runSafely('slide strip', () => editorFilmstrip.render());   // (an upright tablet: the row under the slide follows every change, only the changed slides' pictures are built again)
    },
    /** Another slide was opened (`from`: the one before): the two lines swap their marks, the other lines stay. False when the list
        is not as drawn (a slide added, moved or changed since): it must be drawn again. */
    markOpenLine(from) {
      const list = this.element.querySelector('.editor-slide-list'), scenes = this.modelScenes();
      const line = scene => {
        const index = scenes.indexOf(scene), picture = this.listPictures && this.listPictures.get(scene.getAttribute('data-name') || '');
        return index >= 0 && picture && picture.item === list.children[index] && picture.node === scene && picture.stamp === this.slideChanged.get(scene) && picture.index === index ? picture : null;
      };
      const before = from && line(from), now = this.selected && line(this.selected);
      if (list.children.length !== scenes.length || this.slidePicks || list.querySelector('.is-picked') || (from && !before) || !now) return false;
      const hadKeyboard = list.contains(document.activeElement);
      [[before, false], [now, true]].forEach(([picture, on]) => {
        if (!picture) return;
        Object.assign(picture, { selected: on });
        picture.item.classList.toggle('is-selected', on);
        picture.item.setAttribute('aria-selected', String(on));
        picture.item.tabIndex = on ? 0 : -1;
      });
      this.showOpenLine(list, hadKeyboard);
      return true;
    },
    /** The chapters of the slide list: slides in a row with the same title. Per slide: the length of its chapter and, on the first
        slide of a chapter of two or more, the heading the list shows above it. */
    chapterRuns() {
      const all = this.modelScenes(), key = scene => scene.getAttribute('data-title') || scene.getAttribute('data-name'), runs = [];
      for (let first = 0; first < all.length;) {
        let last = first;
        while (last + 1 < all.length && key(all[last + 1]) === key(all[first])) last++;
        for (let at = first; at <= last; at++) runs[at] = { size: last - first + 1, text: at === first && last > first ? ui('editor.chapterLabel', { title: editorLanguages.titleOf(all[first]) || key(all[first]), count: last - first + 1 }) : '' };
        first = last + 1;
      }
      return runs;
    },
    /** F6 (Shift+F6 back) goes round the editor's parts, as in Office and Windows: 0 the slide, 1 the slide list,
        2 the panel, 3 the menu bar, 4 the What's new card (when it shows). A part that is not on screen (a hidden dock) is skipped. A short note says where the keyboard is. */
    cycleRegion(back) {
      this.keyTravel = true;   // (the slide area may show its frame: focusRegion)
      const active = document.activeElement;
      const now = active && active.closest('.editor-slides') ? 1 : active && active.closest('.editor-panel') ? 2 : active && active.closest('.editor-bar') ? 3 : active && active.closest('.help-new') ? 4 : 0;
      for (let step = 1; step <= 5; step++) {
        const region = (now + (back ? -step : step) + 5) % 5;
        if (this.focusRegion(region)) return;
      }
    },
    /** Puts the keyboard in a part of the editor (F6): 0 the slide, 1 the slide list, 2 the panel, 3 the menu bar, 4 the What's new card; false when that part is not on screen. */
    focusRegion(region, quiet) {
      const target = region === 1 ? this.element.querySelector('.editor-slide-list li[tabindex="0"]')
        : region === 2 ? this.element.querySelector('.editor-tabs button[aria-selected="true"]')
        : region === 3 ? this.element.querySelector('.editor-menubar button')
        : region === 4 ? this.element.querySelector('.help-new .help-new-ok')
        : this.element.querySelector('.editor-canvas');
      if (!target || !target.getClientRects().length) return false;
      const dock = target.closest('.editor-dock');
      const sliding = !!dock && !editorCommands.layout[dock.dataset.dock] && !dock.classList.contains('is-open');
      if (sliding) editorCommands.openDock(dock.dataset.dock);   // a dock that only shows on hover: shown now
      // the slide area takes the keyboard only for F6 (always focusable, a click on the slide would take it: other code expects the page to keep it)
      if (region === 0) {
        target.tabIndex = -1;
        target.classList.toggle('is-key-arrival', !!this.keyTravel);   // (the frame round the slide area: only when Tab or F6 brought the keyboard here since the last click, never after a click and Esc, Enter or Ctrl+Z)
        target.addEventListener('blur', () => { target.removeAttribute('tabindex'); target.classList.remove('is-key-arrival'); }, { once: true });
      }
      target.focus({ preventScroll: region !== 1 });
      if (document.activeElement !== target) {
        if (!sliding) return false;
        setTimeout(() => target.focus({ preventScroll: region !== 1 }), 160);   // (it becomes visible as it slides in: .14 s, css/13)
      }
      if (!quiet) showToast(ui('editor.regionNow', { region: ui(['editor.regionSlide', 'editor.slides', 'editor.dockPanel', 'editor.menubar', 'editor.whatsNewTitle'][region]) }));
      return true;
    },
    /** What has the keyboard in the panel, said so that the same control can be found after the panel is drawn
        again: its kind, its data-* attributes, which of the alike it is, and where it is in the panel. */
    focusSignature(body) {
      const nowhere = document.activeElement === document.body;   // (an edited field was left: its change comes before the keyboard lands)
      const clicked = !this.byKeyboard && this.pointedField && body.contains(this.pointedField) && (nowhere || document.activeElement === this.pointedField);   // (a click on another field)
      const left = nowhere && !clicked && this.leftField && body.contains(this.leftField);   // (Tab out of it)
      const active = clicked ? this.pointedField : left ? this.leftField : document.activeElement;
      if (!active || active === body || !body.contains(active)) return null;
      const all = Array.from(body.querySelectorAll(PANEL_FOCUSABLE));
      const attributes = Array.from(active.attributes).filter(attribute => /^data-(?!ui|unit|kind)/.test(attribute.name)).map(attribute => [attribute.name, attribute.value]);
      const alike = element => element.tagName === active.tagName && attributes.every(([name, value]) => element.getAttribute(name) === value);
      return { tab: this.shownTab, alike, occurrence: all.filter(alike).indexOf(active), hasAttributes: attributes.length > 0, step: left ? this.tabStep : 0, clicked, typing: document.activeElement === active && active.matches('[data-element-field="countUp"]') };   // (typing: the Counts up to field has the cursor, whoever put it there)
    },
    /** After the redraw (the same tab, the last thing done was a key): the same control gets the keyboard back. */
    restoreFocus(body, signature) {
      // (only for keyboard work: after a click the keyboard goes back to the slide's keys, as it always did)
      if (!signature || (!this.byKeyboard && !signature.clicked && !signature.typing) || signature.tab !== this.panelTab || (document.activeElement && document.activeElement !== document.body && !body.contains(document.activeElement))) return;
      const matches = signature.hasAttributes ? Array.from(body.querySelectorAll(PANEL_FOCUSABLE)).filter(signature.alike) : [];
      let target = matches[signature.occurrence] || matches[0];
      if (target && signature.step) {   // (it was left with Tab: the next control, Shift+Tab the one before)
        const all = Array.from(body.querySelectorAll(PANEL_FOCUSABLE)).filter(control => !control.disabled && control.offsetParent);
        target = all[all.indexOf(target) + signature.step] || (signature.step < 0 ? this.element.querySelector('.editor-tabs .is-selected') : target);   // (before the first: the panel's tab)
      }
      if (target && !target.disabled) target.focus({ preventScroll: true });   // (gone: the keyboard goes back to the slide's keys, as before)
    },

