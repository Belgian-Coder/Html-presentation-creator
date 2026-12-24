//@ Section 20c: editorCommands methods for number labels (drag to change), the empty slide (drop a file), overflow and tips. Closes `editorCommands`.
//@ inside: const editorCommands = { ... } (from 20c-commands-bar; the object ends here)
//@ uses: editor, officeImport, editorCanvas, editorTools, editorLayers, editorTouch, editorFocus, TIPS, clamp, ui, smartPlace, deck, escapeHtml, uiIcon, keyWords, showToast, fadeOut, announce, applyInterfaceTexts, emptyState, TIPS_KEY, editorCommands, helpSurface (from 17-editor-core-editor, 17-editor-office-import, 18-editor-canvas-fx, 19-tools-animations-2, 20-editor-extras, 20f-editor-touch-start, 20f-editor-focus, 20c-editor-commands-2, 03-helpers, 04-texts, 20e-editor-smart-place, 02-state, 03b-icons, 03c-interface, 20-editor-gallery, 20c-commands-menus)
//@ where: editor-only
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
      const before = input.value;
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
      const onUp = upEvent => {
        window.removeEventListener('pointermove', onMove);
        ['pointerup', 'pointercancel'].forEach(type => window.removeEventListener(type, onUp));
        document.body.classList.remove('is-scrubbing');
        if (upEvent.type === 'pointercancel') { input.value = before; return; }   // (taken over by the browser: the value stays)
        if (!moved) { input.focus(); input.select(); return; }   // a click: type a value
        if (Number(input.value) !== start) input.dispatchEvent(new Event('change', { bubbles: true }));   // one undo step
      };
      window.addEventListener('pointermove', onMove);
      ['pointerup', 'pointercancel'].forEach(type => window.addEventListener(type, onUp));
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
          const fits = files.filter(item => target.kind[1].test(item.type)), file = fits[0];
          if (fits.length > 1) showToast(ui('editor.dropOneUsed', { name: file.name }));
          if (file) editorCanvas.replaceMedia(target.media, file); else showToast(ui('editor.dropWrongKind'));
          return;
        }
        const office = files.find(file => officeImport.isOfficeFile(file));   // (a PowerPoint or Word file: its import window)
        if (office) { officeImport.read(office); return; }
        const page = files.find(file => /\.html?$/i.test(file.name));   // (another presentation: the import window)
        const media = files.find(file => /^video\/(mp4|webm)$/.test(file.type) || /^audio\//.test(file.type));
        const photos = files.filter(file => /^image\//.test(file.type)), images = photos.slice(0, 48);   // (any number of photos: a gallery; a sane limit for one drop)
        if (page) { page.text().then(html => editor.openImportDialog(html, page.name)).catch(() => showToast(ui('editor.importUnreadable'))); return; }
        if (!images.length && !media) { showToast(ui('cmd.dropOnlyImages')); return; }
        const left = files.length - (images.length || 1);   // (what this drop does not add is said, never dropped silently)
        if (left > 0) showToast(ui('editor.dropSomeLeft', { count: left }));
        if (!images.length) {   // a video or sound: a new block holding it
          const kind = media.type.startsWith('video') ? 'video' : 'sound';
          editorCanvas.readFile(media, dataUrl => editorCanvas.insertMediaFile(kind, media, dataUrl, () => editorCanvas.newBlock(kind)), { kind: 'insert-media', slide: editor.selected.getAttribute('data-name'), media: kind });
          return;
        }
        const holder = event.target.closest && event.target.closest('.image-placeholder');   // ("Your image here": the first picture fills it)
        if (holder) editorCanvas.fillPlaceholder(holder, images.shift());
        const box = editorCanvas.scene && editorCanvas.scene.getBoundingClientRect(), scale = editorCanvas.scale || 1;
        const at = box && event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom ? { x: (event.clientX - box.left) / scale, y: (event.clientY - box.top) / scale } : null;   // (the drop point in slide pixels; off the slide: none)
        if (images.length > 1) editorTools.pasteGallery(images, at); else images.forEach(file => editorTools.pasteImage(file, at, true));   // (2 or more together: a tidy gallery, one undo step, and a chooser of where they go; one: "Add picture")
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
      const inserted = editorCanvas.lastInsert;
      editorCanvas.lastInsert = null;
      if (over && this.overflowSeen !== name + ':over' && this.overflowSeen === name + ':ok') {   // (this change made it too full; a block just inserted can go to a slide of its own)
        const path = inserted && scene.contains(inserted) && inserted.closest('.content > *') ? editorCanvas.pathOf(inserted) : null;   // (found again at the click: the canvas may be drawn anew by then)
        const move = () => { const block = editorCanvas.scene && editorCanvas.scene.dataset.name === name && editorCanvas.elementAtPath(path); if (block) editorTools.moveToNewSlide(block); };
        const pasted = editorTools.pastedTable && scene.contains(editorTools.pastedTable) ? editorTools.pastedTable : null;   // (a table just pasted: Show as chart stays on offer, a chart is smaller)
        const total = pasted ? editorTools.pastedTotals.get(pasted) : 0;   // (a table with more rows than it kept: this message would cover the paste message that said so)
        const codeCut = Date.now() - (editorCanvas.codeCutAt || 0) < 3000;   // (a code paste cut at 20,000 characters a moment ago: said again here, or this message would cover it)
        editorCanvas.codeCutAt = 0;
        showToast((codeCut ? ui('editor.codePasteCut') + ' ' : '') + (total ? ui('editor.pastedRowsCut', { shown: pasted.querySelectorAll('tbody tr').length, total }) + ' ' : '') + ui('cmd.overflowNow'), null, path ? { label: ui('cmd.overflowNewSlide'), run: move } : pasted ? { label: ui('editor.pastedTableChart'), run: () => editorTools.tableAsChart(pasted) } : null);
      }
      this.overflowSeen = name + (over ? ':over' : ':ok');
      flag.hidden = !over;
      flag.textContent = over ? ui('cmd.overflow') : '';
      flag.title = over ? ui('cmd.overflowTooltip') : '';
    },
    /** Round 250: ▾ beside Present from this slide: the other ways to present and the tools for the room (Connect, Tech check, the operator and overlay windows), as menu rows. */
    openPresentMenu(button) {
      const rows = ['ready', '-', 'play', 'rehearse', '-', 'play-narrated', '-', 'connect', 'tech-check', 'operator-window', 'obs-window', 'overlay-window'].map(row => this.menuRowHtml(row)).join('').replace(/^(<hr>)+|(<hr>)+$/g, '').replace(/(<hr>){2,}/g, '<hr>');
      editorLayers.openList(button, 'editor-menubar-menu editor-present-menu', rows);   // (the menu bar's rows and look)
      const list = editorLayers.historyList;
      if (list) list.addEventListener('click', event => { const row = event.target.closest('[data-command]'); if (row && row.getAttribute('aria-disabled') !== 'true') { editorLayers.closeHistory(); this.runCommand(row.dataset.command); } });
    },
    /** What a screen reader hears for a tip: the words; by the keyboard, the chosen element's name first when its own message was only just said (a message that comes at once takes the place of the one before). */
    tipSaid(element, words) { return editor.byKeyboard && Date.now() - (editorCanvas.spokenAt || 0) < 400 ? [[editorCanvas.spokenName(element), true], [words, true]] : words; },
    /** The tip for this kind of element, the first time one is selected in this browser (TIPS). */
    tipFor(element) {
      const where = (editor.selected ? editor.selected.getAttribute('data-name') : '') + ':' + (element && editorCanvas.selectedPath ? editorCanvas.selectedPath.join('.') : '');
      if (this.tipToast && this.tipWhere !== where) { if (this.tipToast.isConnected) fadeOut(this.tipToast); this.tipToast = null; }   // (a tip belongs to its selection: one held under a window never shows later on another slide)
      if (!element || element === this.tippedElement || editorTools.playStep >= 0 || editorFocus.isOn()) return;   // (Focus mode: no toast over the quiet screen; the tip waits for the next selection)
      if (smartPlace.holdTip || (editor.element && editor.element.querySelector('.editor-layout-chip'))) return;   // (one tip at a time: the new slide's layout tip or the Make room chip is showing; this one waits for a later selection)
      if (!helpSurface.claim('tip')) return;   // (round 287: never over the tour, a window, Find an action or Settings; it waits for a later selection)
      this.tippedElement = element;
      const tip = TIPS.find(([selector]) => element.matches(selector));
      if (!tip || document.querySelector('.editor-dialog:not([hidden]) .data-grid')) return;   // (not over the grid window: the toast would cover its buttons)
      if (['left', 'right'].some(side => editorTouch.isFolded(side) && editorCommands.dockOf(side).classList.contains('is-open'))) return;   // (not over an open panel: the toast would hide its rows)
      let seen = [];
      try { seen = JSON.parse(localStorage.getItem(TIPS_KEY) || '[]'); } catch (e) { return; }   // (no storage: no tips, never the same one again and again)
      if (!Array.isArray(seen) || seen.includes(tip[1])) return;
      seen.push(tip[1]);
      try { localStorage.setItem(TIPS_KEY, JSON.stringify(seen)); } catch (e) { return; }
      const words = keyWords(ui(tip[1])), short = this.shortTip(words, window.innerWidth, window.innerHeight);
      this.tipWhere = where;
      if (editor.panelTab === 'element' && !editorTouch.isFolded('right')) { this.panelTip = { element, words, steps: editor.history.length }; editor.renderPanel(); announce(this.tipSaid(element, words), true); return; }   // (round 287: the Element tab is in view: the tip is its first line, never a toast too)
      showToast(short, 'info');
      this.tipToast = deck.querySelector('.toast');
      if (short !== words && this.tipToast) this.tipToast.classList.add('is-tip');
      if (short !== words || editor.byKeyboard) announce(this.tipSaid(element, words), true);   // (a short window: one line over the slide; a screen reader hears it all)
    },
    /** The tip shown as the Element tab's first line (HTML), while its element stays selected and nothing was changed; '' otherwise. */
    panelTipHtml() {
      const tip = this.panelTip;
      if (!tip || tip.element !== editorCanvas.selected || editor.history.length !== tip.steps) { this.panelTip = null; return ''; }
      return '<p class="editor-note editor-tip-line" role="status">' + uiIcon('info') + '<span>' + escapeHtml(tip.words) + '</span></p>';
    },
    /** The tip `words` for a window of `width` x `height`: on a short or narrow one (200 % zoom, a tablet held upright) only its first sentence, so it stays one line and leaves the slide free;
        a first sentence too long for one line ends at its first ";" (about 7 px a letter of the small tip type; round 245: the editor's tip box is at most 560 px wide, so never past 72 letters),
        and one still too long is cut after a whole word with "…" (round 246). */
    shortTip(words, width, height) {
      if (width >= 1000 && height >= 600) return words;
      const most = Math.min(72, (Math.min(width, 1000) - 100) / 7);
      const first = /^.*?[.!?](?=\s|$)/.exec(words), sentence = first ? first[0] : words;
      if (sentence.length <= most) return sentence;
      const part = /^.*?;(?=\s)/.exec(sentence), cut = part ? part[0].slice(0, -1) + '.' : sentence;
      if (cut.length <= most) return cut;
      const room = cut.slice(0, Math.floor(most) - 1), space = room.lastIndexOf(' ');
      return (space > 0 ? room.slice(0, space) : room).replace(/[\s,;:(\u2013\u2014-]+$/, '') + '\u2026';
    },
    /** Shows the tips that were already seen again. */
    resetTips() {
      try { localStorage.removeItem(TIPS_KEY); } catch (e) { /* no storage */ }
      this.tippedElement = null;
      showToast(ui('cmd.tipsReset'));
    },
    /** The hint on an empty slide (how to start), shown only while the slide is empty. */
    showHint() {
      const box = editorCanvas.stageElement && editorCanvas.stageElement.closest('.editor-canvas');
      if (!box) return;
      let hint = box.querySelector('.editor-empty-hint');
      const scene = editorCanvas.scene;
      const noSlides = !scene && editor.modelScenes().length === 0;   // (a deck without slides: the canvas says so and offers + New slide, never a blank rectangle)
      let none = box.querySelector('.editor-no-slides');
      if (noSlides && !none) {
        none = document.createElement('div');
        none.className = 'editor-no-slides';
        none.innerHTML = emptyState('slide', 'editor.noSlidesTitle', 'editor.noSlidesNext', '<button type="button" class="is-primary editor-add-slide" data-action="add-slide">' + uiIcon('plus') + '<span data-ui="editor.addSlideNew"></span></button>');
        applyInterfaceTexts(none);
        box.appendChild(none);
      }
      if (none) none.hidden = !noSlides;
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
