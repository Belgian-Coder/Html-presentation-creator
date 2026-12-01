//@ Section 17: editor methods for saving (buildCopy, serialize, write, locks, Save as, exports), new presentation, PDF, cue sheet.
//@ inside: const editor = { ... } (from 17-editor-core)
//@ uses: editor, showToast, currentFileName, deck, editorCanvas, scenes, textFingerprint, editorRoutes (from 17-editor-core, 03-helpers, 02-state, 18-editor-canvas, 17-editor-routes, 17-editor-storage)
//@ where: editor-only
    /* ---- Saving ---- */
    /** A copy of the model made for the destination `options` name (see COPY_POLICY), up to the point where unused files are dropped:
        this browser's settings written in, only the slides chosen, everything private to other destinations taken out. Returns { copy, held, parts }. */
    buildCopy(options) {
      const { scope, narrated, notesTranscript } = options || {};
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
      applyGlobalSettingsTo(copy);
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
      if (newFile || previewCopy || view || noPresenter) giveNewDeckId(copy);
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
      const text = await this.readHandle(handle);
      if (text === null) return 'none';
      return (await this.isThisPage(text)) ? 'same' : 'changed';
    },
    /** The text in a file, or null when it cannot be read. */
    async readHandle(handle) {
      try {
        return await (await handle.getFile()).text();
      } catch (error) {
        return null;
      }
    },
    /** Whether `text` (a file's content) is the version this page shows. */
    async isThisPage(text) {
      // a write that was cancelled and may have landed anyway: that text is this page's own work
      if (this.cancelledWrites && this.cancelledWrites.size) { const print = textFingerprint(text); if (Array.from(this.cancelledWrites).some(mark => mark.print === print)) return true; }
      // what Save wrote there last time, when this page is that save (its stamp): the exact text
      const record = await editorFiles.get('fileSaved');
      const stamp = deck.getAttribute('data-saved-at');
      if (record && stamp && record.savedAt === stamp && record.print === textFingerprint(text)) return true;
      // else: the file read the way this page was read (parsed), against the page as it was loaded
      const parsed = new DOMParser().parseFromString(text, 'text/html').documentElement.outerHTML;
      return textFingerprint(pageText(parsed)) === textFingerprint(pageText(ORIGINAL_HTML));
    },
    async allowWriting(handle) {
      try {
        if (await handle.queryPermission({ mode: 'readwrite' }) === 'granted') return true;
        return await handle.requestPermission({ mode: 'readwrite' }) === 'granted';
      } catch (error) {
        return false;
      }
    },
    /** Writes `html` into the file. A write that does not finish (a locked or offline drive) shows "Still saving… Cancel" after
        CONFIG.editor.saveStallMs; Cancel gives the editor back and the save counts as not done (the draft keeps the work). */
    async writeFile(handle, html) {
      let writable = null, gaveUp = false;
      const mark = { print: textFingerprint(html) };   // (what the file would hold if a cancelled write lands after all)
      const write = (async () => {
        writable = await handle.createWritable();
        if (gaveUp) { await this.abortWrite(writable, mark); return; }   // (the file opened only after Cancel: nothing is written)
        await writable.write(new Blob([html], { type: 'text/html' }));
        await writable.close();
      })();
      write.catch(() => {});   // (a write that fails after Cancel is of no interest)
      const settled = write.then(() => {}, () => {});
      let cancel;
      const cancelled = new Promise((resolve, reject) => {
        cancel = () => {
          gaveUp = true;
          (this.cancelledWrites || (this.cancelledWrites = new Set())).add(mark);   // (it may still land: until the browser says it was dropped, that file text is ours)
          // the file stays locked until close() has finished or abort() is confirmed: the next save waits for that (runSave) and so does the cross-tab lock (withSaveLock)
          const aborted = writable ? this.abortWrite(writable, mark) : null;
          let giveUpTimer = 0;
          const patience = new Promise(resolve => { giveUpTimer = setTimeout(() => resolve(false), CONFIG.editor.saveLockGiveUpMs); });   // (close() and abort() may both hang: the lock is not held for ever)
          const settledInTime = (aborted ? Promise.race([settled, aborted.then(done => done || settled)]) : settled).then(() => true);
          const over = Promise.race([settledInTime, patience]).then(inTime => {
            clearTimeout(giveUpTimer);
            if (!inTime) showToast(ui('editor.saveLockGaveUp'));
          });
          this.lateWrite = over;
          over.then(() => { if (this.lateWrite === over) this.lateWrite = null; });
          reject(new Error(ui('editor.saveCancelled')));
        };
      });
      cancelled.catch(() => {});
      const timer = setTimeout(() => this.showSaveStalled(cancel), CONFIG.editor.saveStallMs);
      try {
        await Promise.race([write, cancelled]);
      } finally {
        clearTimeout(timer);
        this.hideSaveStalled();
      }
    },
    /** The next save waits for a write that was cancelled but is not over (it can still land); "Still saving… Cancel" if that takes long. */
    async waitForLateWrite() {
      if (!this.lateWrite) return;
      let giveUp;
      const gave = new Promise((resolve, reject) => { giveUp = () => reject(new Error(ui('editor.saveStillWriting'))); });
      gave.catch(() => {});
      const timer = setTimeout(() => this.showSaveStalled(giveUp), CONFIG.editor.saveStallMs);
      try {
        await Promise.race([this.lateWrite, gave]);
      } finally {
        clearTimeout(timer);
        this.hideSaveStalled();
      }
    },
    /** Drops a write that was cancelled (writable.abort()): when the browser confirms it, the file is untouched. */
    async abortWrite(writable, mark) {
      try {
        await writable.abort();
        if (this.cancelledWrites) this.cancelledWrites.delete(mark);
        return true;
      } catch (error) { return false; /* it cannot be aborted: the write may land, and its text stays marked as ours */ }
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
        try {
          await this.waitForLateWrite();
          await work();
        } catch (error) {
          showToast(ui('editor.saveFailed', { error: error.message }));
        } finally {
          if (!this.reloading) this.blockEdits(false);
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
      await this.withSaveLock(async () => {   // (the check and the write are one step: no other tab saves this file in between)
        let handle = this.fileHandle || await editorFiles.get('file');
        const check = handle ? await this.fileCheck(handle) : 'none';
        if (check === 'changed') { this.askWhereToSave(handle); return; }   // not the version this page shows: you choose
        if (check === 'none') handle = null;   // remembered for another file, or gone
        if (handle && !this.handleBound(handle)) { this.askWhereToSave(handle, true); return; }   // same content is not proof: which copy is it? you say so once per tab
        if (!handle) {
          // the save window opens straight from the click (a question first would use up the browser's permission)
          showToast(ui('editor.pickThisFile', { file: currentFileName() }));
          await this.pickAndSave();
          return;
        }
        await this.saveInto(handle);
      });
    },
    /** Runs `work` while this tab holds the write lock of this file (navigator.locks, shared by every tab of the browser): two tabs
        cannot both pass the check and then write. The lock is held through the check, the write and the reload. When another
        tab holds it right now, nothing is written and you choose: save a copy, or try again. Without locks: runs at once. */
    async withSaveLock(work) {
      if (this.lockHeld || !navigator.locks || typeof navigator.locks.request !== 'function') return work();
      if (this.lockHolding) await this.lockHolding;   // (the lock of a cancelled save is still held until its write is over)
      const busy = Symbol('busy');
      let outcome = null, started = false;
      let finish;
      const finished = new Promise(resolve => { finish = resolve; });   // (the save itself is over: the editor comes back, even when the lock is held a little longer)
      const holding = navigator.locks.request(this.saveLockName(), { mode: 'exclusive', ifAvailable: true }, async lock => {
        if (!lock) { finish({ busy }); return; }
        started = true;
        this.lockHeld = true;
        try { outcome = { value: await work() }; } catch (error) { outcome = { error }; }
        this.lockHeld = false;
        finish(outcome);
        if (this.lateWrite) await this.lateWrite;   // a cancelled write is not over: keep the lock until close() / abort() has settled
      }).then(() => {}, error => { if (!started) finish({ refused: error }); });
      this.lockHolding = holding.then(() => { if (this.lockHolding === tracked) this.lockHolding = null; });
      const tracked = this.lockHolding;
      const result = await finished;
      if (result.refused) return work();   // (the browser refuses locks here: as before; an error of the save itself is not retried)
      if (result.busy === busy) { this.askSaveConflict(); return busy; }
      if (result.error) throw result.error;
      return result.value;
    },
    /** The name of the write lock: this presentation's id and file name (every tab with this file shares it). */
    saveLockName() { return 'presentation-save:' + DECK_ID + ':' + currentFileName(); },
    /** Another tab is saving this file right now: nothing was written; Save a copy keeps your work, Try again waits for the other tab's save. */
    askSaveConflict() {
      const dialog = this.openDialog(ui('editor.saveBusyTitle'));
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
        button.textContent = ui(key);
        button.addEventListener('click', () => { this.closeDialog(); runSafely('editor: save', action); });   // (the click itself opens the save window)
        buttons.appendChild(button);
      });
      grid.append(note, buttons);
    },
    /** The save window, then Save into the chosen file. Another name: asked first. The same name is not enough (another
        folder, another copy): its content decides. This file: saved. A new, empty file: a separate copy there, this page's
        file unchanged. A file with other content (changed outside, or another presentation): replaced only when you say so. */
    async pickAndSave() {
      const handle = await this.pickFile(currentFileName());
      if (!handle) return;
      if (handle.name !== currentFileName()) {
        if (askToConfirm(ui('editor.otherFileName', { file: handle.name, current: currentFileName() }))) await this.saveInto(handle);
        return;
      }
      await this.withSaveLock(async () => {
        const text = await this.readHandle(handle);
        if (text === null || !text.trim()) { await this.saveCopyInto(handle); return; }
        // replacing a file is explicit, also when it holds the same text (it can be another copy): only the file Save already writes into goes without asking
        const identical = await this.isThisPage(text);
        const remembered = this.fileHandle || await editorFiles.get('file');
        const known = identical && !!remembered && await this.isSameEntry(handle, remembered);
        if (!known && !askToConfirm(ui(identical ? 'editor.pickedSameContent' : 'editor.pickedOtherContent', { file: handle.name }))) return;
        await this.saveInto(handle);
      });
    },
    /** Whether two file handles are the same file on disk (identity by handle, not by content). */
    async isSameEntry(handle, other) {
      try { return !!(await handle.isSameEntry(other)); } catch (error) { return false; }
    },
    /** Whether Save may write into `handle` without asking: it was written in this session, or this page is the file
        that a save of this tab wrote (the reload carried its stamp, finishSaveAfterReload). A fresh tab asks once. */
    handleBound(handle) {
      if (this.fileHandle === handle) return true;
      try { const stamp = deck.getAttribute('data-saved-at'); return !!stamp && sessionStorage.getItem(DECK_ID + '-deck.fileBound') === stamp; } catch (error) { return false; }
    },
    /** A new file with this file's name in another place: the work goes there as a separate presentation (its own deck
        id); this page's file stays as it is and is still the one Save writes to. */
    async saveCopyInto(handle) {
      try {
        await this.writeFile(handle, this.serialize({ newFile: true }));
      } catch (error) {
        showToast(ui('editor.saveFailed', { error: error.message }));
        return;
      }
      showToast(ui('editor.savedCopyNewPlace', { file: handle.name }));
    },
    /** The remembered file holds something else than this page (changed outside the editor, or another copy with the
        same name): nothing is written until you choose: pick the file, replace it anyway, or save a new file. */
    askWhereToSave(handle, unconfirmed) {
      const dialog = this.openDialog(ui(unconfirmed ? 'editor.fileUnconfirmedTitle' : 'editor.fileChangedTitle'));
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
        button.textContent = ui(key);
        // (the click itself opens the save window: the browser allows that only straight from a click)
        button.addEventListener('click', () => { this.closeDialog(); runSafely('editor: save', action); });
        buttons.appendChild(button);
      });
      grid.append(note, buttons);
    },
    /** Writes the work into `handle`; this file: the page then opens it again (reloadAfterSave). */
    async saveInto(handle) {
      if (handle.name === currentFileName() && !this.lockHeld) { await this.withSaveLock(() => this.writeInto(handle)); return; }   // (this file: one tab writes at a time)
      await this.writeInto(handle);
    },
    /** The write itself, without taking the lock (saveInto, or a caller that holds it, takes care of that; without Web Locks nobody holds it). */
    async writeInto(handle) {
      if (!(await this.allowWriting(handle))) { showToast(ui('editor.notAllowed')); return; }
      const savedAt = new Date().toISOString();
      const savedRevision = this.revision || 0;   // (the work as written: edits are blocked meanwhile, see runSave)
      let savedHtml = '';
      try {
        // a file with another name is a separate presentation: it gets a deck id of its own
        savedHtml = handle.name === currentFileName() ? this.serialize({ savedAt }) : this.serialize({ newFile: true });
        await this.writeFile(handle, savedHtml);
      } catch (error) {
        showToast(ui('editor.saveFailed', { error: error.message }));
        return;
      }
      if (handle.name !== currentFileName()) { showToast(ui('editor.savedElsewhere', { file: handle.name })); return; }
      this.fileHandle = handle;
      await editorFiles.set('file', handle);
      await editorFiles.set('fileSaved', { savedAt, print: textFingerprint(savedHtml) });   // (the next Save checks the file against this)
      await editorVersions.keepSaved(savedHtml, savedAt);   // Earlier versions: once the file is written (before the page reloads)
      await this.reloadAfterSave(savedAt, savedRevision);
    },
    /** The page opens the saved file again (the editor comes back on the same slide). Only when the reloaded
        page carries this save's stamp are the browser's own copies of settings and the draft cleared
        (finishSaveAfterReload, at start-up): if Save wrote into another file of the same name, nothing is lost. */
    async reloadAfterSave(savedAt, savedRevision) {
      await this.flushDraft();   // kept until the reloaded page proves it is the saved file, then removed (only the work it holds)
      this.dirty = false;
      this.reloading = true;   // (no other save starts now; edits stay blocked until the page is gone)
      try {
        sessionStorage.setItem(DECK_ID + '-deck.reopenEditor', JSON.stringify({ slide: this.selected ? this.selected.getAttribute('data-name') : '', savedAt, draftKey: draftKey(), savedRevision }));
      } catch (e) { /* no session storage */ }
      location.reload();
    },
    /** Export without editor: a copy to share or send; only this file keeps the editor. */
    async exportWithoutEditor() {
      editorCanvas.finishTyping();
      const name = currentFileName().replace(/\.html?$/i, '') + '-presentation.html';
      await this.writeNewFile(name, this.serialize({ withoutEditor: true }));
    },
    /** Export without presenter view (keeps the editor), or slides only (neither): a copy for one screen.
        parts.scope: { names, version, label } narrows it to those slides (exportScope); label goes into the file name. */
    async exportWithout(parts) {
      editorCanvas.finishTyping();
      const slidesOnly = parts.editor && parts.presenter;
      const name = currentFileName().replace(/\.html?$/i, '') + (parts.scope && parts.scope.label ? '-' + parts.scope.label : '') + (slidesOnly ? '-slides.html' : '-without-presenter.html');
      await this.writeNewFile(name, this.serialize({ withoutEditor: !!parts.editor, withoutPresenter: !!parts.presenter, withoutNotes: slidesOnly, scope: parts.scope }));
    },
    /** Save as new file: a separate presentation with its own deck id. */
    async saveAs() {
      editorCanvas.finishTyping();
      const name = currentFileName().replace(/\.html?$/i, '') + '-copy.html';
      await this.writeNewFile(name, this.serialize({ newFile: true }));
    },
    async writeNewFile(suggestedName, html) {
      if (!this.canWriteFiles()) {
        downloadFile(suggestedName, html, 'text/html');
        showToast(ui(editorTouch.isMobile() ? 'editor.downloadedMobile' : 'editor.downloaded', { file: suggestedName }));
        return true;
      }
      const handle = await this.pickFile(suggestedName);
      if (!handle) return false;
      try {
        await this.writeFile(handle, html);
        showToast(ui('editor.savedElsewhere', { file: handle.name }));
        return true;
      } catch (error) {
        showToast(ui('editor.saveFailed', { error: error.message }));
        return false;
      }
    },
    /** New presentation, step 1: the choice window, Blank or one of the starters (the STARTERS block); its button calls newPresentation. */
    openNewDialog() {
      const dialog = this.openDialog(ui('editor.chooseStarter'));
      const grid = dialog.querySelector('.editor-template-grid');
      const assets = this.modelAssets();
      grid.innerHTML = '';
      const add = (id, scene, label, info) => {
        const button = document.createElement('button');
        button.dataset.action = 'new-start';
        button.dataset.starter = id;
        button.innerHTML = '<div class="editor-thumb still-slide"><div class="editor-thumb-stage"></div></div><span></span><span class="editor-starter-info"></span>';
        button.querySelector('span').textContent = label;
        button.querySelector('.editor-starter-info').textContent = info;
        button.querySelector('.editor-thumb-stage').appendChild(editorCanvas.stillCopyOf(scene, assets));
        grid.appendChild(button);
      };
      const title = this.templateScenes().find(scene => scene.getAttribute('data-name') === 'template-title');
      if (title) add('', title, ui('editor.starterBlank'), ui('editor.starterBlankInfo'));
      Object.keys(this.starters()).forEach(id => runSafely('starter ' + id, () => {
        const scenes = this.starterScenes(this.model, id);
        if (!scenes.length) return;
        const seconds = scenes.reduce((sum, scene) => sum + (Number(scene.getAttribute('data-estimate')) || 0), 0);
        add(id, scenes[0], ui('editor.starter.' + id), ui('editor.starterInfo', { count: scenes.length, minutes: Math.round(seconds / 60) }));
      }));
      scaleThumbnails(grid);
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
    /** New presentation, step 2: the theme, templates and texts of this file with one title slide, or with the slides of a starter. */
    async newPresentation(starterId) {
      showToast(ui('editor.newInfo'));   // the save window opens straight from the click; this file stays as it is
      const copy = this.model.cloneNode(true);
      const copyStage = copy.getElementById('stage');
      copyStage.querySelectorAll(':scope > section.scene').forEach(scene => scene.remove());
      copyStage.querySelectorAll(':scope > *').forEach(node => { if (!node.matches('.logo, .spotlight')) node.remove(); });
      Array.from(copyStage.childNodes).forEach(node => {
        if ((node.nodeType === Node.COMMENT_NODE && /SLIDE/.test(node.data)) || (node.nodeType === Node.TEXT_NODE && !node.textContent.trim())) node.remove();
      });
      let slides = starterId ? this.starterScenes(copy, starterId) : [];
      if (!slides.length) {   // Blank: one title slide
        const title = copy.getElementById('slideTemplates') && copy.getElementById('slideTemplates').content.querySelector('section[data-name="template-title"]');
        const first = title ? copy.importNode(title, true) : copy.createElement('section');
        first.setAttribute('data-name', 'title');
        first.setAttribute('data-title', ui('editor.newTitle'));
        first.classList.add('scene');
        editorTools.markLayoutSamples(first);
        slides = [first];
      }
      const end = Array.from(copyStage.childNodes).find(node => node.nodeType === Node.COMMENT_NODE && /END OF THE SLIDES/.test(node.data)) || null;
      slides.forEach((slide, index) => {
        [copy.createTextNode('\n\n  '), copy.createComment(' ==================== SLIDE ' + String(index + 1).padStart(2, '0') + ' · ' + slide.getAttribute('data-name') + ' ==================== '), copy.createTextNode('\n  '), slide, copy.createTextNode('\n\n  ')]
          .forEach(node => copyStage.insertBefore(node, end));
      });
      copy.title = ui('editor.newTitle');
      applyCopyPolicy(copy, copyDestinations({ newDeck: true }));   // (what belongs to this presentation stays with it: its recordings, tables, blocks, animations, talk versions and speakers)
      applyGlobalSettingsTo(copy);
      writeAssetsOf(copy, pruneAssetsOf(copy, readAssetsOf(copy)));
      giveNewDeckId(copy);
      await this.writeNewFile('new-presentation.html', serializeDocument(copy));   // this presentation and its edits stay as they are
    },
    /** Play from here: the edited presentation in a new tab, on the chosen slide. */
    playFromHere() {
      editorCanvas.finishTyping();
      const url = URL.createObjectURL(new Blob([this.serialize({ previewCopy: true })], { type: 'text/html' }));
      const opened = window.open(url + '#' + (this.selected ? this.selected.getAttribute('data-name') : ''), '_blank');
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
      const dialog = this.openDialog(ui('cuesheet.title'));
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

