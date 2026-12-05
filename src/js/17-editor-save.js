//@ Section 17: editor methods for saving (buildCopy, serialize, write, locks, Save as, exports), new presentation, PDF, cue sheet.
//@ inside: const editor = { ... } (from 17-editor-core)
//@ uses: editor, showToast, currentFileName, deck, editorCanvas, scenes, textFingerprint, editorRoutes, editorTools (from 17-editor-core, 03-helpers, 02-state, 18-editor-canvas, 17-editor-routes, 17-editor-storage, 19-tools-style)
//@ where: editor-only
    /* ---- Saving ---- */
    /** A copy of the model made for the destination `options` name (see COPY_POLICY), up to the point where unused files are dropped:
        this browser's settings written in, only the slides chosen, everything private to other destinations taken out. Returns { copy, held, parts }. */
    buildCopy(options) {
      const { scope, narrated, notesTranscript, reshape } = options || {};
      // the big texts (fonts, icons, the program, the style sheet, the files) stay out of the copy: it holds short markers
      // (not the ones the copy is read from: the themes, interface texts and block masters, whose files pruning must see)
      // that are put back in the written text, so a draft does not clone, write and join megabytes on every change
      const held = [], parts = [];
      this.model.querySelectorAll('script, style').forEach(element => {
        const text = element.firstChild;
        if (!text || element.childNodes.length !== 1 || text.nodeType !== Node.TEXT_NODE || text.data.length < 100000 || /^(deckThemes|deckUiTexts|deckBlocks)$/.test(element.id)) return;
        held.push({ element, text, data: text.data, marker: '@@deck-part-' + held.length + '@@' });
      });
      held.forEach(item => { item.text.data = item.marker; });
      let copy;
      try { copy = this.model.cloneNode(true); } finally { held.forEach(item => { item.text.data = item.data; }); }
      held.forEach(item => { if (item.element.id !== 'deckAssets') parts.push([item.marker, item.data]); });
      if (reshape) reshape(copy);   // (New presentation: the clone becomes a fresh deck, then goes through the same policy and pruning as every copy)
      applyGlobalSettingsTo(copy, options && options.theme);
      if (scope) narrowToSlides(copy, scope.names, !!scope.version);   // only the slides chosen (Save a copy with the slides only…); their pictures stay, the others' go with the pruning
      if (narrated && notesTranscript) editorNarration.bakeTranscripts(copy);   // (a slide with a narration but no captions keeps its notes as its transcript, before the notes go: round 28B)
      const destinations = copyDestinations(options);
      applyCopyPolicy(copy, destinations);
      editorRoutes.writeIds(copy.getElementById('deck'));   // talk versions from before ids get theirs
      renumberSlideBanners(copy);
      return { copy, held, parts, destinations };
    },
    /** The model as an HTML file for a destination (buildCopy), unused files dropped. */
    serialize(options) {
      const { newFile, savedAt, previewCopy, review, narrated, showPack } = options || {};
      const { copy, held, parts, destinations } = this.buildCopy(options);
      const bakedLanguage = options && options.language !== undefined ? options.language : previewCopy ? editorLanguages.code() : '';   // (Save one language…, and a preview, a PDF or a cue sheet in the language shown: round 25A)
      const copyDeck = copy.getElementById('deck'), view = destinations.has('view'), noPresenter = destinations.has('noPresenter');
      if (savedAt) copyDeck.setAttribute('data-saved-at', savedAt);   // to check after the reload
      if (previewCopy) copyDeck.setAttribute('data-preview-copy', '');   // "Play from here": no editor there
      const assetsBlock = copy.getElementById('deckAssets');
      if (assetsBlock && held.some(item => item.element.id === 'deckAssets')) {   // (unused files dropped; the text is built from the saved lines)
        const marker = held.find(item => item.element.id === 'deckAssets').marker;
        parts.push([marker, assetsBlockText(pruneAssetsOf(copy, readAssetsOf(this.model)))]);
      } else writeAssetsOf(copy, pruneAssetsOf(copy, readAssetsOf(copy)));
      if (newFile || previewCopy || view || noPresenter || destinations.has('new')) giveNewDeckId(copy);
      if (narrated) {   // (a narrated copy plays by itself after a Start click: round 24B)
        copyDeck.setAttribute('data-narrated', '');
        copyDeck.setAttribute('data-narrated-id', Math.random().toString(36).slice(2, 10) + Date.now().toString(36));   // (its lesson progress is kept under this id, so two narrated copies never share it)
      }
      if (review) { copyDeck.setAttribute('data-review', ''); copyDeck.setAttribute('data-review-of', DECK_ID.replace(/-copy-[a-z0-9]+$/, '')); }   // (a copy for review: round 23B)
      // a copy to share without the editor and/or the presenter view: the code between their marks goes (EDITOR-ONLY,
      // PRESENTER-ONLY; build.py --without does the same)
      if (view) copyDeck.setAttribute('data-no-editor', '');
      if (view && showPack) copyDeck.setAttribute('data-show-pack', '');   // (the audience copy of a show pack: only this copy prints itself at #print-pdf)
      if (noPresenter) copyDeck.setAttribute('data-no-presenter', '');
      if (bakedLanguage) editorLanguages.bake(copy, bakedLanguage);   // one language written into the slides, the others and the list taken out (round 25A)
      let html = serializeDocument(copy);
      if (view) parts.forEach(part => { if (held.some(item => item.marker === part[0] && item.element.id === 'deckFonts')) part[1] = usedFontFaces(part[1], copy); });   // (only the fonts it uses; the icons go with the editor)
      if (parts.length) {   // the big texts go back in (one pass, joined as they are used)
        let joined = '', from = 0;
        parts.map(([marker, text]) => [html.indexOf(marker), marker, text]).filter(item => item[0] >= 0).sort((a, b) => a[0] - b[0]).forEach(([at, marker, text]) => { joined += html.slice(from, at) + text; from = at + marker.length; });
        html = joined + html.slice(from);
      }
      if (view) html = html.replace(markedPart('EDITOR'), '');
      if (noPresenter) html = html.replace(markedPart('PRESENTER'), '');
      return html;
    },
    canWriteFiles() { return window.top === window && typeof window.showSaveFilePicker === 'function'; },
    async pickFile(suggestedName) {
      try {
        return await window.showSaveFilePicker({ suggestedName, types: [{ description: ui('editor.fileType'), accept: { 'text/html': ['.html'] } }] });
      } catch (error) {
        if (error && error.name !== 'AbortError') showToast(ui('editor.saveFailed', { error: error.message }));   // AbortError: the window was closed
        return null;
      }
    },
    /** Whether a remembered file is this page's file, by what is in it now: 'same' (the version this page shows),
        'changed' (same name, other content: changed outside the editor, or another copy of the file) or 'none'
        (another name, no permission, or gone). A name and a time are not enough: two copies can share both. */
    async fileCheck(handle) {
      if (!handle || handle.name !== currentFileName()) return 'none';
      if (!(await this.allowWriting(handle))) return 'none';   // a new session asks permission first (one click)
      const file = await this.readHandle(handle);
      if (!file) return 'none';
      return (await this.isThisPage(file)) ? 'same' : 'changed';
    },
    /** The file behind a handle (its text is read only when needed), or null when it cannot be read. */
    async readHandle(handle) {
      try {
        return await handle.getFile();
      } catch (error) {
        return null;
      }
    },
    /** Whether `file` (a File: the content on disk) is the version this page shows. Cheap first: the file this tab's last Save
        wrote, with the size and time it had, is not read at all. */
    async isThisPage(file) {
      const record = await editorFiles.get('fileSaved');
      const stamp = deck.getAttribute('data-saved-at');
      const mine = !!record && !!stamp && record.savedAt === stamp;   // (this page is that save)
      if (mine && record.size === file.size && record.modified === file.lastModified) return true;
      const text = await file.text();
      if (mine || saves.maybeLanded.size) {   // (a fingerprint of megabytes only when it can match something)
        const print = textFingerprint(text);
        if (saves.maybeLanded.has(print) || (mine && record.print === print)) return true;   // (a write that was cancelled and may have landed anyway is this page's own work)
      }
      return this.sameAsLoaded(text);
    },
    /** Whether `text` is the file this page was loaded from: the page as it was parsed, but the big blocks (pictures, fonts) are
        compared as they are and left out of the parsing: parsing and printing megabytes of pictures is what makes this slow. */
    sameAsLoaded(text) {
      if (text.includes('\r')) text = text.replace(/\r\n?/g, '\n');   // (the parser reads line ends this way)
      const clone = originalTree.cloneNode(true);
      for (const id of ['deckAssets', 'deckFonts']) {
        const mine = clone.querySelector('#' + id), at = text.indexOf('id="' + id + '"');
        const from = at < 0 ? -1 : text.indexOf('>', at) + 1, to = from > 0 && mine ? text.indexOf('</' + mine.localName + '>', from) : -1;   // (a script or a style)
        if (!mine || to < 0) { if (mine || at >= 0) return false; continue; }
        if (text.slice(from, to) !== mine.textContent) return false;
        mine.textContent = '';
        text = text.slice(0, from) + text.slice(to);
      }
      return pageText(new DOMParser().parseFromString(text, 'text/html').documentElement.outerHTML) === pageText(clone.outerHTML);
    },
    async allowWriting(handle) {
      try {
        if (await handle.queryPermission({ mode: 'readwrite' }) === 'granted') return true;
        return await handle.requestPermission({ mode: 'readwrite' }) === 'granted';
      } catch (error) {
        return false;
      }
    },
    /** "Still saving… [Cancel]": outside the editor (which is inert while saving); Cancel or Escape calls `cancel`. */
    showSaveStalled(cancel) {
      this.hideSaveStalled();
      const notice = document.createElement('div');
      notice.className = 'save-stalled';
      markInterface(notice);
      notice.setAttribute('role', 'alert');
      const text = document.createElement('span');
      text.textContent = ui('editor.saveStalled');
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = ui('editor.cancel');
      button.addEventListener('click', cancel);
      notice.addEventListener('keydown', event => { if (event.key === 'Escape') { event.preventDefault(); cancel(); } });
      notice.append(text, button);
      deck.appendChild(notice);
      button.focus();
    },
    hideSaveStalled() { deck.querySelectorAll('.save-stalled').forEach(notice => notice.remove()); },
    /** Save (Ctrl+S): one at a time (runSave), into this file (Chrome / Edge), or as a download where the browser cannot write files. */
    save() { return this.runSave(() => this.saveNow()); },
    /** Runs one save after the one before has finished. While it runs, the work cannot change (blockEdits): what is
        written is all there is, so nothing done meanwhile can be lost when the page reopens the saved file. */
    runSave(work) {
      const run = async () => {
        if (this.reloading) return;   // (the save before is reopening the page)
        this.blockEdits(true);
        // a first Check my slides still measuring in steps stops: Save comes first (the page reloads after it; otherwise it goes on below)
        const checking = !!editorTools.checkRun && editorTools.checkOpen && !editorTools.checkedOnce;
        if (checking) editorTools.checkRun = null;
        try {
          await work();
        } catch (error) {
          showToast(ui('editor.saveFailed', { error: String(error.message || error).replace(/\.$/, '') }), null, { label: ui('cmd.saveAs'), run: () => editor.saveAs() });   // (Save as: another way out, and the message stays)
        } finally {
          if (!this.reloading) {
            this.blockEdits(false);
            if (checking && editorTools.checkOpen && !editorTools.checkedOnce) runSafely('check', () => this.renderPanel());
          }
        }
      };
      this.saveQueue = (this.saveQueue || Promise.resolve()).then(run);
      return this.saveQueue;
    },
    /** Resolves true when the work may change (no save runs); false when the page is reloading after a save. Media that finished
        loading during a save waits here, so nothing changes between what is written and what the reloaded page shows. */
    async whenModelFree() {
      while (this.saving) { await (this.saveQueue || Promise.resolve()); if (this.reloading) return false; }
      return !this.reloading;
    },
    /** While a save runs: no key, click, paste or drop reaches the editor (the page reloads after it, or it is back at once). */
    blockEdits(on) {
      this.saving = on;
      const types = ['keydown', 'keypress', 'beforeinput', 'paste', 'cut', 'drop', 'dragstart', 'pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'dblclick', 'contextmenu'];
      if (on && !this.blockEvent) {
        this.blockEvent = event => { if (event.target instanceof Element && event.target.closest('.save-stalled')) return; event.preventDefault(); event.stopImmediatePropagation(); };   // (the Cancel of a save that hangs works)
        types.forEach(type => window.addEventListener(type, this.blockEvent, true));
      } else if (!on && this.blockEvent) {
        types.forEach(type => window.removeEventListener(type, this.blockEvent, true));
        this.blockEvent = null;
      }
      if (this.element) {
        this.element.classList.toggle('is-saving', on);
        this.element.inert = on;   // (nothing in it takes a click, the keyboard or typed text meanwhile)
      }
      this.renderStatus();
    },
    async saveNow() {
      editorCanvas.finishTyping();
      this.takeBrowserSettings();   // also what changed in Settings while the editor was open
      if (!this.canWriteFiles()) {
        const savedAt = new Date().toISOString();   // (the stamp: Earlier versions knows the downloaded file's line)
        const html = this.serialize({ savedAt });
        downloadFile(currentFileName(), html, 'text/html');
        showToast(ui(editorTouch.isMobile() ? 'editor.downloadedMobile' : 'editor.downloaded', { file: currentFileName() }));
        editorVersions.keepSaved(html, savedAt);   // Earlier versions: after the download has started
        return;
      }
      await saveTransaction(async save => {   // (the check and the write are one step: no other tab saves this file in between)
        let handle = this.fileHandle || await editorFiles.get('file');
        const check = handle ? await this.fileCheck(handle) : 'none';
        if (check === 'changed') { this.askWhereToSave(handle); return; }   // not the version this page shows: you choose
        if (check === 'none') handle = null;   // remembered for another file, or gone
        if (handle && !this.handleBound(handle)) { this.askWhereToSave(handle, true); return; }   // same content is not proof: which copy is it? you say so once per tab
        if (!handle) {
          // the save window opens straight from the click (a question first would use up the browser's permission)
          showToast(ui('editor.pickThisFile', { file: currentFileName() }));
          await this.pickAndSave(save);
          return;
        }
        await this.saveInto(handle, save);
      }, true);
    },
    /** Another tab is saving this file right now: nothing was written; Save a copy keeps your work, Try again waits for the other tab's save. */
    askSaveConflict() {
      const dialog = this.openDialog(ui('editor.saveBusyTitle'), { icon: 'alert' });
      const grid = dialog.querySelector('.editor-template-grid');
      grid.innerHTML = '';
      const note = document.createElement('p');
      note.className = 'editor-note';
      note.style.gridColumn = '1 / -1';
      note.textContent = ui('editor.saveBusyNote', { file: currentFileName() });
      const buttons = document.createElement('div');
      buttons.className = 'editor-buttons';
      buttons.style.gridColumn = '1 / -1';
      [['copy', 'editor.saveBusyCopy', () => this.saveAs()], ['retry', 'editor.saveBusyRetry', () => this.save()]].forEach(([choice, key, action]) => {
        const button = document.createElement('button');
        button.dataset.saveBusyChoice = choice;
        button.classList.toggle('is-primary', choice === 'copy');   // (the safe choice)
        button.textContent = ui(key);
        button.addEventListener('click', () => { this.closeDialog(); runSafely('editor: save', action); });   // (the click itself opens the save window)
        buttons.appendChild(button);
      });
      grid.append(note, buttons);
    },
    /** The save window, then Save into the chosen file. Another name: a new, empty file gets the work as a separate
        presentation; one with something in it is replaced only when you say so. The same name is not enough (another
        folder, another copy): its content decides. This file: saved. A new, empty file: a separate copy there, this page's
        file unchanged. A file with other content (changed outside, or another presentation): replaced only when you say so
        (askToReplace, in the editor: no browser question). */
    async pickAndSave(save) {
      const handle = await this.pickFile(currentFileName());
      if (!handle) return;
      if (handle.name !== currentFileName()) {
        const file = await this.readHandle(handle);
        if (!file || file.size) { this.askToReplace(handle, ui('editor.otherFileName', { file: handle.name, current: currentFileName() })); return; }   // (its content would be lost, or cannot be read)
        await this.saveInto(handle, save);
        return;
      }
      const intoFile = async inSave => {
        const file = await this.readHandle(handle);
        if (!file || !file.size) { await this.saveCopyInto(handle, inSave); return; }
        // replacing a file is explicit, also when it holds the same text (it can be another copy): only the file Save already writes into goes without asking
        const identical = await this.isThisPage(file);   // (the same text: nothing to lose, the system already asked to replace it)
        if (!identical) { this.askToReplace(handle, ui('editor.pickedOtherContent', { file: handle.name })); return; }
        await this.saveInto(handle, inSave);
      };
      await (save ? intoFile(save) : saveTransaction(intoFile, true));
    },
    /** The chosen file holds something else than this page (`question` says what): nothing is written until you choose Replace it with my work (a save of its own) or Cancel. */
    askToReplace(handle, question) {
      const dialog = this.openDialog(ui('editor.fileChangedTitle'), { icon: 'alert' });
      const grid = dialog.querySelector('.editor-template-grid');
      grid.innerHTML = '';
      const note = document.createElement('p');
      note.className = 'editor-note';
      note.style.gridColumn = '1 / -1';
      note.textContent = question;
      const buttons = document.createElement('div');
      buttons.className = 'editor-buttons';
      buttons.style.gridColumn = '1 / -1';
      [['cancel', 'editor.cancel', () => {}], ['overwrite', 'editor.fileChangedOverwrite', () => this.runSave(() => this.saveInto(handle))]].forEach(([choice, key, action]) => {
        const button = document.createElement('button');
        button.dataset.fileChoice = choice;
        button.classList.toggle('is-primary', choice === 'cancel');   // (the safe choice: nothing is replaced)
        button.textContent = ui(key);
        button.addEventListener('click', () => { this.closeDialog(); runSafely('editor: save', action); });
        buttons.appendChild(button);
      });
      grid.append(note, buttons);
    },
    /** Whether Save may write into `handle` without asking: it was written in this session, or this page is the file
        that a save of this tab wrote (the reload carried its stamp, finishSaveAfterReload). A fresh tab asks once. */
    handleBound(handle) {
      if (this.fileHandle === handle) return true;
      try { const stamp = deck.getAttribute('data-saved-at'); return !!stamp && sessionStorage.getItem(DECK_ID + '-deck.fileBound') === stamp; } catch (error) { return false; }
    },
    /** A new file with this file's name in another place: the work goes there as a separate presentation (its own deck
        id); this page's file stays as it is and is still the one Save writes to. */
    async saveCopyInto(handle, save) {
      try {
        await save.write(handle, this.serialize({ newFile: true }));
      } catch (error) {
        showToast(ui('editor.saveFailed', { error: error.message }));
        return;
      }
      showToast(ui('editor.savedCopyNewPlace', { file: handle.name }));
    },
    /** The remembered file holds something else than this page (changed outside the editor, or another copy with the
        same name): nothing is written until you choose: pick the file, replace it anyway, or save a new file. */
    askWhereToSave(handle, unconfirmed) {
      const dialog = this.openDialog(ui(unconfirmed ? 'editor.fileUnconfirmedTitle' : 'editor.fileChangedTitle'), { icon: 'alert' });
      const grid = dialog.querySelector('.editor-template-grid');
      grid.innerHTML = '';
      const note = document.createElement('p');
      note.className = 'editor-note';
      note.style.gridColumn = '1 / -1';
      note.textContent = ui(unconfirmed ? 'editor.fileUnconfirmedNote' : 'editor.fileChangedNote', { file: currentFileName() });
      const buttons = document.createElement('div');
      buttons.className = 'editor-buttons';
      buttons.style.gridColumn = '1 / -1';
      [['pick', 'editor.fileChangedPick', () => this.runSave(() => this.pickAndSave())], ['overwrite', unconfirmed ? 'editor.fileSaveIntoIt' : 'editor.fileChangedOverwrite', () => this.runSave(() => this.saveInto(handle))],
        ['save-as', 'editor.fileChangedSaveAs', () => this.saveAs()]].forEach(([choice, key, action]) => {
        const button = document.createElement('button');
        button.dataset.fileChoice = choice;
        button.classList.toggle('is-primary', choice === 'pick');   // (the safe choice: nothing is replaced)
        button.textContent = ui(key);
        // (the click itself opens the save window: the browser allows that only straight from a click)
        button.addEventListener('click', () => { this.closeDialog(); runSafely('editor: save', action); });
        buttons.appendChild(button);
      });
      grid.append(note, buttons);
    },
    /** Writes the work into `handle` as part of `save` (one is made here when the caller has none: locked for this file); this file: the page then opens it again (reloadAfterSave). */
    async saveInto(handle, save) {
      if (save) await this.writeInto(handle, save);
      else await saveTransaction(inSave => this.writeInto(handle, inSave), handle.name === currentFileName());
    },
    /** The write itself, inside `save`: nothing is reloaded unless the write is confirmed. */
    async writeInto(handle, save) {
      if (!(await this.allowWriting(handle))) { showToast(ui('editor.notAllowed')); return; }
      const savedAt = new Date().toISOString();
      let savedHtml = '';
      try {
        // a file with another name is a separate presentation: it gets a deck id of its own
        savedHtml = handle.name === currentFileName() ? this.serialize({ savedAt }) : this.serialize({ newFile: true });
        await save.write(handle, savedHtml);
      } catch (error) {
        showToast(ui('editor.saveFailed', { error: error.message }));
        return;
      }
      if (handle.name !== currentFileName()) { showToast(ui('editor.savedElsewhere', { file: handle.name })); return; }
      this.fileHandle = handle;
      await editorFiles.set('file', handle);
      const written = await this.readHandle(handle);   // (its size and time: the next Save knows the file is untouched without reading it)
      await editorFiles.set('fileSaved', { savedAt, print: textFingerprint(savedHtml), size: written && written.size, modified: written && written.lastModified });   // (the next Save checks the file against this)
      await this.reloadAfterSave(savedAt, save.revision);   // (only after the write is confirmed; Earlier versions keeps the file once the page is back: finishSaveAfterReload)
    },
    /** The page opens the saved file again (the editor comes back on the same slide). Only when the reloaded
        page carries this save's stamp are the browser's own copies of settings and the draft cleared
        (finishSaveAfterReload, at start-up): if Save wrote into another file of the same name, nothing is lost. */
    async reloadAfterSave(savedAt, savedRevision) {
      // the draft is kept until the reloaded page proves it is the saved file, then removed (only the work it holds); a draft that
      // already holds all the work is not written again (for a big file that is a long write)
      if (this.draftPending || this.draftFailed || !this.wroteDraft) await this.flushDraft(); else await this.lastDraftWrite;
      this.dirty = false;
      this.reloading = true;   // (no other save starts now; edits stay blocked until the page is gone)
      try {
        sessionStorage.setItem(DECK_ID + '-deck.reopenEditor', JSON.stringify({ slide: this.selected ? this.selected.getAttribute('data-name') : '', path: editorCanvas.selectedPath ? editorCanvas.selectedPath.slice() : null, tab: this.panelTab, language: editorLanguages.code(), savedAt, draftKey: draftKey(), savedRevision, parent: fileLineage() }));
      } catch (e) { /* no session storage */ }
      this.savedPulse();   // ("Saved" shows at once; the reloaded page shows it again, so the blink has a face)
      await new Promise(resolve => setTimeout(resolve, 120));
      location.reload();
    },
    /** A short "Saved" pill at the bottom of the page (before the reload and after it); it fades by itself. */
    savedPulse() {
      deck.querySelectorAll('.editor-saved-pulse').forEach(old => old.remove());
      const pulse = document.createElement('div');
      pulse.className = 'editor-saved-pulse';
      pulse.setAttribute('aria-hidden', 'true');
      pulse.innerHTML = uiIcon('check');
      pulse.append(ui('editor.savedPulse'));
      markInterface(pulse);
      deck.appendChild(pulse);
      setTimeout(() => pulse.remove(), 1700);
    },
    /** Export without editor: a copy to share or send; only this file keeps the editor. */
    async exportWithoutEditor() {
      editorCanvas.finishTyping();
      const name = currentFileName().replace(/\.html?$/i, '') + '-presentation.html';
      await this.writeNewFile(name, this.serialize({ withoutEditor: true }), true);
    },
    /** Export without presenter view (keeps the editor), or slides only (neither): a copy for one screen.
        parts.scope: { names, version, label } narrows it to those slides (exportScope); label goes into the file name. */
    async exportWithout(parts) {
      editorCanvas.finishTyping();
      const slidesOnly = parts.editor && parts.presenter;
      const name = currentFileName().replace(/\.html?$/i, '') + (parts.scope && parts.scope.label ? '-' + parts.scope.label : '') + (slidesOnly ? '-slides.html' : '-without-presenter.html');
      await this.writeNewFile(name, this.serialize({ withoutEditor: !!parts.editor, withoutPresenter: !!parts.presenter, withoutNotes: slidesOnly, scope: parts.scope }), !!parts.editor);
    },
    /** Save as new file: a separate presentation with its own deck id. */
    async saveAs() {
      editorCanvas.finishTyping();
      const name = (editor.sharedName || currentFileName()).replace(/\.html?$/i, '') + '-copy.html';
      editor.sharedName = null;
      await this.writeNewFile(name, this.serialize({ newFile: true }));
    },
    /** Writes a copy (a download where the browser cannot save into files). noEditor: the copy has no editor, so the toast must not say to keep working on it. */
    async writeNewFile(suggestedName, html, noEditor) {
      if (!this.canWriteFiles()) {
        downloadFile(suggestedName, html, 'text/html');
        showToast(noEditor ? ui('editor.downloadedCopy', { file: suggestedName }) : ui(editorTouch.isMobile() ? 'editor.downloadedMobile' : 'editor.downloaded', { file: suggestedName }));
        return true;
      }
      const handle = await this.pickFile(suggestedName);
      if (!handle) return false;
      try {
        await saveTransaction(save => save.write(handle, html), false);
        showToast(ui('editor.savedElsewhere', { file: handle.name }));
        return true;
      } catch (error) {
        showToast(ui('editor.saveFailed', { error: error.message }));
        return false;
      }
    },
    /** New presentation, step 1: the choice window, Blank or one of the starters (the STARTERS block); its button calls newPresentation.
        Each starter is a small stack of its own slides: the pointer (or the keyboard) on it pages through them (watchGalleryPreview). */
    openNewDialog() {
      const dialog = this.openDialog(ui('editor.chooseStarter'), { icon: 'filePlus' });
      this.starterTheme = '';
      const grid = dialog.querySelector('.editor-template-grid');
      const assets = this.modelAssets(), decks = grid.starterDecks = new Map();   // (starter id -> its slides)
      grid.innerHTML = '';
      grid.classList.add('is-starters');
      const show = (button, scene) => {   // the picture on a tile: this slide, faded in
        const stage = button.querySelector('.editor-thumb-stage');
        stage.replaceChildren(editorCanvas.stillCopyOf(scene, assets));
        fitHeroTitles(stage);
        if (!motion.reduced) stage.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220 });
      };
      const add = (id, scenes, label, info) => {
        const button = document.createElement('button');
        button.dataset.action = 'new-start';
        button.dataset.starter = id;
        button.className = 'starter-tile' + (id ? '' : ' is-blank');
        button.style.setProperty('--n', grid.children.length);   // (the tiles come in one after another)
        if (scenes.length > 1) { button.dataset.preview = id; decks.set(id, scenes); }
        button.innerHTML = '<div class="editor-thumb still-slide"><div class="editor-thumb-stage"></div></div><span class="starter-name"></span><span class="editor-starter-info"></span>';
        button.querySelector('.starter-name').textContent = label;
        button.querySelector('.editor-starter-info').textContent = info;
        button.setAttribute('aria-label', ui('editor.starterTileLabel', { name: label, info }));
        grid.appendChild(button);
        show(button, scenes[0]);
      };
      let chosenTheme = '', undoTrial = null;   // (the theme tried on the pictures; put back when this window closes)
      const strip = document.createElement('div');
      strip.className = 'starter-themes';
      strip.setAttribute('role', 'radiogroup');   // (one Tab stop; the arrows choose: a roving tabindex)
      strip.setAttribute('aria-label', ui('editor.starterThemes'));
      strip.innerHTML = '<span class="starter-themes-label"></span>';
      strip.firstChild.textContent = ui('editor.starterThemes');
      const names = themeLibrary.usableNames();
      names.forEach(name => {
        const colors = Object.assign({}, colorSettings.cssDefaults, themeLibrary.colorsOf(name));
        const swatch = document.createElement('button');
        swatch.type = 'button';
        swatch.className = 'starter-swatch';
        swatch.dataset.theme = name;
        swatch.title = name;
        swatch.setAttribute('aria-label', ui('editor.starterThemeLabel', { name }));
        swatch.setAttribute('role', 'radio');
        swatch.setAttribute('aria-checked', 'false');
        swatch.tabIndex = strip.children.length === 1 ? 0 : -1;
        swatch.style.setProperty('--sw-back', isHexColor(colors['--color-background']) ? colors['--color-background'] : '#222');
        swatch.style.setProperty('--sw-accent', isHexColor(colors['--color-accent']) ? colors['--color-accent'] : '#2bb');
        swatch.style.setProperty('--sw-text', isHexColor(colors['--color-text']) ? colors['--color-text'] : '#eee');
        strip.appendChild(swatch);
      });
      if (names.length > 1) grid.appendChild(strip);
      strip.addEventListener('click', event => {   // a swatch: the pictures redraw in that theme (a second press goes back to the file's own)
        const swatch = event.target.closest('.starter-swatch');
        if (!swatch) return;
        event.stopPropagation();
        if (undoTrial) { undoTrial(); undoTrial = null; }
        chosenTheme = chosenTheme === swatch.dataset.theme ? '' : swatch.dataset.theme;
        if (chosenTheme) undoTrial = colorSettings.tryOut(chosenTheme);
        strip.querySelectorAll('.starter-swatch').forEach(other => { other.setAttribute('aria-checked', String(other.dataset.theme === chosenTheme)); other.tabIndex = other === swatch ? 0 : -1; });
        grid.querySelectorAll('.starter-tile').forEach(tile => { const deckOf = grid.starterDecks.get(tile.dataset.starter); show(tile, deckOf ? deckOf[0] : title); });
        this.starterTheme = chosenTheme;   // (the tile's own handler, section 17, calls newPresentation(starter): it reads this)
      });
      strip.addEventListener('keydown', event => {   // ← → ↑ ↓ Home End: the next theme is chosen (as radio buttons do)
        const swatches = Array.from(strip.querySelectorAll('.starter-swatch')), at = swatches.indexOf(event.target);
        const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
        if (at < 0 || (!step && event.key !== 'Home' && event.key !== 'End')) return;
        event.preventDefault();
        event.stopPropagation();
        const next = swatches[event.key === 'Home' ? 0 : event.key === 'End' ? swatches.length - 1 : (at + step + swatches.length) % swatches.length];
        next.focus();
        if (next.getAttribute('aria-checked') !== 'true') next.click();
      });
      grid.whenClosed = () => { if (undoTrial) { undoTrial(); undoTrial = null; } };
      const title = this.templateScenes().find(scene => scene.getAttribute('data-name') === 'template-title');
      if (title) add('', [title], ui('editor.starterBlank'), ui('editor.starterBlankInfo'));
      Object.keys(this.starters()).forEach(id => runSafely('starter ' + id, () => {
        const scenes = this.starterScenes(this.model, id);
        if (!scenes.length) return;
        const seconds = scenes.reduce((sum, scene) => sum + (Number(scene.getAttribute('data-estimate')) || 0), 0);
        add(id, scenes, ui('editor.starter.' + id), ui('editor.starterInfo', { count: scenes.length, minutes: Math.round(seconds / 60) }));
      }));
      scaleThumbnails(grid);
      const first = grid.querySelector('.starter-tile');
      if (first && !editorTouch.on) first.focus({ preventScroll: true });   // (the keyboard starts on the starter, not on the window's close button)
      if (!grid.hasPaging) {   // (one watch for the grid; the grid itself stays when another window fills it)
        grid.hasPaging = true;
        grid.stopPaging = watchGalleryPreview(grid, tile => {
          if (motion.reduced || !grid.classList.contains('is-starters')) return null;
          const scenes = grid.starterDecks.get(tile.dataset.starter);
          let at = 0;
          const timer = setInterval(() => { at = (at + 1) % scenes.length; show(tile, scenes[at]); }, 1100);
          return () => { clearInterval(timer); if (at) show(tile, scenes[0]); };
        });
      }
    },
    /** The starters of the STARTERS block: { name: [ { layout, title, secs, texts, tip } ] }. */
    starters() {
      const block = this.model.getElementById('deckStarters');
      const data = parseJsonOr(block && block.textContent, {});
      if (!data || typeof data !== 'object' || Array.isArray(data)) return {};
      return Object.fromEntries(Object.entries(data).filter(([, slides]) => Array.isArray(slides)));   // (a starter that is not a list of slides is left out)
    },
    /** The slides of one starter, made in the document doc from its layouts: texts replaced, notes, chapter title and time set. */
    starterScenes(doc, id) {
      const templates = doc.getElementById('slideTemplates');
      const used = new Set();
      const scenes = [];
      (this.starters()[id] || []).forEach(spec => runSafely('starter ' + id, () => {   // (a slide that cannot be made is reported and left out)
        const source = templates && templates.content.querySelector('section[data-name="template-' + spec.layout + '"]');
        if (!source) { console.error('Starter ' + id + ': no layout named ' + spec.layout); return; }
        const scene = doc.importNode(source, true);
        let name = String(spec.title).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'slide';
        for (let n = 2; used.has(name); n++) name = name.replace(/-\d+$/, '') + '-' + n;
        used.add(name);
        scene.setAttribute('data-name', name);
        scene.setAttribute('data-title', spec.title);
        scene.setAttribute('data-estimate', String(spec.secs));
        scene.removeAttribute('data-category');
        scene.removeAttribute('data-keywords');
        scene.querySelectorAll('[id]').forEach(element => element.removeAttribute('id'));
        scene.querySelectorAll('[data-goto^="template-"]').forEach(link => link.removeAttribute('data-goto'));
        scene.querySelectorAll(':scope > .speaker-notes').forEach(notes => notes.remove());
        const notes = doc.createElement('aside');
        notes.className = 'speaker-notes';
        const tip = doc.createElement('p');
        tip.textContent = spec.tip;
        notes.appendChild(tip);
        scene.appendChild(doc.createTextNode('  '));
        scene.appendChild(notes);
        scene.appendChild(doc.createTextNode('\n    '));
        const walker = doc.createTreeWalker(scene, NodeFilter.SHOW_TEXT);   // templates sit 2 spaces deeper in the file than slides
        while (walker.nextNode()) if (walker.currentNode.nodeValue.includes('\n    ')) walker.currentNode.nodeValue = walker.currentNode.nodeValue.replace(/\n {2}/g, '\n');
        this.replaceStarterTexts(scene, Array.isArray(spec.texts) ? spec.texts : []).forEach(missing => console.error('Starter ' + id + ', slide ' + spec.title + ': text not found in the layout: ' + missing));
        editorTools.markLayoutSamples(scene);   // (the layout's texts it kept: examples until typed over)
        scenes.push(scene);
      }));
      return scenes;
    },
    /** Replaces texts of a slide by the pairs [text now, new text] (see the STARTERS comment); returns the texts not found. */
    replaceStarterTexts(scene, pairs) {
      const nodes = [];
      const walker = scene.ownerDocument.createTreeWalker(scene, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) if (!walker.currentNode.parentElement.closest('.speaker-notes, style, script')) nodes.push(walker.currentNode);
      const done = new Set();
      const missing = [];
      pairs.forEach(pair => {
        if (!Array.isArray(pair) || typeof pair[0] !== 'string' || typeof pair[1] !== 'string') { missing.push(JSON.stringify(pair)); return; }   // (not a pair of texts)
        const [find, text] = pair;
        const node = nodes.find(candidate => !done.has(candidate) && candidate.nodeValue.trim() === find);
        if (!node) { missing.push(find); return; }
        done.add(node);
        node.nodeValue = node.nodeValue.replace(find, () => text);
        const counter = node.parentElement;
        if (counter.hasAttribute('data-to')) {   // a number that counts up: its end value follows the text
          const number = text.replace(/,/g, '');
          counter.setAttribute('data-to', number);
          const decimals = (number.split('.')[1] || '').length;
          if (decimals) counter.setAttribute('data-decimals', String(decimals)); else counter.removeAttribute('data-decimals');
        }
      });
      return missing;
    },
    /** The slides of a starter made in the document doc; Blank (or a starter that gives none) is one title slide. */
    startSlides(doc, starterId) {
      let slides = starterId ? this.starterScenes(doc, starterId) : [];
      if (!slides.length) {
        const title = doc.getElementById('slideTemplates') && doc.getElementById('slideTemplates').content.querySelector('section[data-name="template-title"]');
        const first = title ? doc.importNode(title, true) : doc.createElement('section');
        first.setAttribute('data-name', 'title');
        first.setAttribute('data-title', ui('editor.newTitle'));
        first.classList.add('scene');
        editorTools.markLayoutSamples(first);
        slides = [first];
      }
      return slides;
    },
    /** New presentation, step 2: how to start, in this file (the slides are replaced, one undo step) or in a new file. themeName: the theme chosen in step 1 ('' keeps the file's own). */
    newPresentation(starterId, themeName) {
      if (themeName === undefined) themeName = this.starterTheme || '';
      const dialog = this.openDialog(ui('editor.newHowTitle'), { icon: 'filePlus' });
      const grid = dialog.querySelector('.editor-template-grid');
      const count = this.modelScenes().length;
      grid.innerHTML = '<div class="reading-box"><p class="editor-note is-tip" id="newHereNote"></p><div class="editor-buttons"><button type="button" class="is-primary new-here" aria-describedby="newHereNote"></button><button type="button" class="new-file"></button></div><p class="editor-note new-file-note"></p></div>';
      grid.querySelector('.editor-note').textContent = ui(count === 1 ? 'editor.newHowIntroOne' : 'editor.newHowIntro', { count });
      grid.querySelector('.new-here').textContent = ui('editor.newHere');
      grid.querySelector('.new-file').textContent = ui('editor.newAsFile');
      grid.querySelector('.new-file-note').textContent = ui('editor.newAsFileInfo');
      grid.querySelector('.new-here').addEventListener('click', () => this.newHere(starterId, themeName));
      grid.querySelector('.new-file').addEventListener('click', () => { this.closeDialog(); this.newPresentationFile(starterId, themeName); });
      dialog.setAttribute('aria-describedby', 'newHereNote');   // (the warning is read with the window's title)
      grid.querySelector('.new-here').focus();
    },
    /** Start fresh in this file: every slide is replaced by the starter's (and the theme chosen is used); one undo step. */
    newHere(starterId, themeName) {
      this.closeDialog();
      editorCanvas.finishTyping();
      const slides = this.startSlides(this.model, starterId);
      const stageModel = this.model.getElementById('stage');
      const end = Array.from(stageModel.childNodes).find(node => node.nodeType === Node.COMMENT_NODE && /END OF THE SLIDES/.test(node.data)) || null;
      this.nextLabel = ui('editor.historyNewHere');
      this.nextThemeChange = !!(themeName && themeLibrary.colorsOf(themeName));   // (Undo takes the theme back with the slides)
      try {
        this.edit(() => {
          this.modelScenes().forEach(scene => this.detachSlide(scene));
          slides.forEach(slide => { placeSlide(stageModel, slide, end); });
          ['data-routes', 'data-talk-minutes', 'data-optional-chapters', 'data-cues', 'data-speaker-roles'].forEach(name => this.model.getElementById('deck').removeAttribute(name));   // (they belong to the old slides)
          if (themeName && themeLibrary.colorsOf(themeName)) colorSettings.useTheme(themeName);
        }, { render: false });
      } finally { this.nextLabel = null; this.nextThemeChange = false; }
      this.select(this.modelScenes()[0]);
      showToast(ui('editor.newHereDone'), null, { label: ui('editor.undo'), run: () => this.undo() });
    },
    /** New presentation as a new file: the theme, templates and texts of this file with one title slide, or with the slides of a starter (a copy like any other: serialize with the `new` destination). */
    async newPresentationFile(starterId, themeName) {
      showToast(ui('editor.newInfo'));   // the save window opens straight from the click; this file stays as it is
      const reshape = copy => {
        const copyStage = copy.getElementById('stage');
        copyStage.querySelectorAll(':scope > section.scene').forEach(scene => scene.remove());
        copyStage.querySelectorAll(':scope > *').forEach(node => { if (!node.matches('.logo, .spotlight')) node.remove(); });
        Array.from(copyStage.childNodes).forEach(node => {
          if ((node.nodeType === Node.COMMENT_NODE && /SLIDE/.test(node.data)) || (node.nodeType === Node.TEXT_NODE && !node.textContent.trim())) node.remove();
        });
        const slides = this.startSlides(copy, starterId);
        const end = Array.from(copyStage.childNodes).find(node => node.nodeType === Node.COMMENT_NODE && /END OF THE SLIDES/.test(node.data)) || null;
        slides.forEach(slide => { placeSlide(copyStage, slide, end); copyStage.insertBefore(copy.createTextNode('\n\n  '), end); });
        copy.title = ui('editor.newTitle');
      };
      await this.writeNewFile('new-presentation.html', this.serialize({ newDeck: true, reshape, theme: themeName || '' }));   // this presentation and its edits stay as they are
    },
    /** Play from here: the edited presentation in a new tab, on the chosen slide. */
    playFromHere() {
      editorCanvas.finishTyping();
      const url = URL.createObjectURL(new Blob([this.serialize({ previewCopy: true })], { type: 'text/html' }));
      const opened = window.open(url + '#' + (this.selected ? this.selected.getAttribute('data-name') : ''), '_blank');
      this.lastPreview = opened;   // (the preview may ask this tab for the presenter view: handlePeerMessage)
      // texts emptied by Check my slides show as nothing: said once, for the slide it starts on
      const empty = this.selected ? editorTools.emptyTextsOf(this.selected).length : 0;
      if (!opened) showToast(ui('toast.popupBlockedTab'));
      else if (empty) showToast(ui(empty === 1 ? 'editor.playEmptyText' : 'editor.playEmptyTexts', { count: empty }));
      else showToast(ui('editor.playOpened'));   // (nothing changes here: say where it went and how to come back)
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    },

    /** File › Export as PDF: the work as it is now (also unsaved) in a new tab that opens the browser's print window
        by itself (#print-pdf, section 23): there, choose "Save as PDF" as the printer. One slide per page. */
    exportPdf(handout) {   // handout: two slides a page with their speaker notes (File › Print a handout)
      editorCanvas.finishTyping();
      const url = URL.createObjectURL(new Blob([this.serialize({ previewCopy: true })], { type: 'text/html' }));
      const opened = window.open(url + (handout ? '#print-handout' : '#print-pdf'), '_blank');
      if (!opened) showToast(ui('toast.popupBlockedTab'));
      else showToast(ui('editor.exportPdfNote'));
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    },

    /** File › Print a cue sheet… (round 17B): the talk version, an optional start time and the picture column; then the cue sheet of
        the work as it is now (also unsaved) opens in a new tab that prints it (#print-cues, section 23). It follows the version chosen. */
    printCueSheet() {
      editorCanvas.finishTyping();
      if (!hasPresenterView()) { showToast(ui('cuesheet.noPresenterView')); return; }
      const dialog = this.openDialog(ui('cuesheet.title'), { icon: 'clipboardList' });
      const grid = dialog.querySelector('.editor-template-grid');
      const saved = presenterView.cueOptions();
      grid.innerHTML = '<div class="reading-box"><p class="editor-note is-tip"></p>' +
        '<label class="editor-field"><span class="cue-version-label"></span><select class="cue-version"></select></label>' +
        '<label class="editor-field"><span class="cue-start-label"></span><input type="time" class="cue-start"></label>' +
        '<label class="editor-check"><input type="checkbox" class="cue-thumbs"><span></span></label>' +
        '<div class="editor-buttons"><button type="button" class="is-primary cue-go"></button></div></div>';
      const box = grid.querySelector('.reading-box'), version = box.querySelector('.cue-version'), start = box.querySelector('.cue-start'), thumbs = box.querySelector('.cue-thumbs');
      box.querySelector('.editor-note').textContent = ui('cuesheet.intro');
      box.querySelector('.cue-version-label').textContent = ui('cuesheet.version');
      box.querySelector('.cue-start-label').textContent = ui('cuesheet.startLabel');
      thumbs.nextElementSibling.textContent = ui('cuesheet.withPictures');
      version.replaceChildren(new Option(ui('route.fullTalk'), ''), ...editorRoutes.routes().map(route => new Option(route.name, route.id)));
      if (editorRoutes.selected && Array.from(version.options).some(option => option.value === editorRoutes.selected)) version.value = editorRoutes.selected;
      start.value = saved.start;
      thumbs.checked = saved.thumbs;
      const go = box.querySelector('.cue-go');
      go.textContent = ui('cuesheet.print');
      go.addEventListener('click', () => {
        const options = { start: start.value, thumbs: thumbs.checked };
        presenterView.saveCueOptions(options);
        const url = URL.createObjectURL(new Blob([this.serialize({ previewCopy: true })], { type: 'text/html' }));
        const address = '#print-cues?route=' + encodeURIComponent(version.value) + '&start=' + encodeURIComponent(options.start) + '&thumbs=' + (options.thumbs ? '1' : '0');
        const opened = window.open(url + address, '_blank');
        this.closeDialog();
        showToast(ui(opened ? 'editor.exportPdfNote' : 'toast.popupBlockedTab'));
        setTimeout(() => URL.revokeObjectURL(url), 60000);
      });
      version.focus();
    },

